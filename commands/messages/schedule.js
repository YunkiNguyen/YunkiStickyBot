import crypto from "crypto";
import {
  ChannelType,
  MessageFlags,
  PermissionFlagsBits,
  SlashCommandBuilder
} from "discord.js";
import { isValidMediaUrl, parseColorInput } from "../../utils/componentsV2.js";
import { parseDuration } from "../../utils/duration.js";
import { getPanel, listPanels } from "../../utils/panelStore.js";
import {
  clearScheduleTimer,
  scheduleDispatch
} from "../../utils/scheduleService.js";
import {
  getSchedule,
  listGuildSchedules,
  removeSchedule,
  setSchedule
} from "../../utils/scheduleStore.js";
import {
  buildTextContentModal,
  checkChannelSendPermissions,
  checkPingPermissions,
  createModalSession
} from "../../handlers/messageStudio.js";

const MIN_DELAY_MS = 30_000;
const MAX_DELAY_MS = 90 * 24 * 60 * 60 * 1000;

const TEXT_CHANNEL_TYPES = [
  ChannelType.GuildText,
  ChannelType.GuildAnnouncement,
  ChannelType.PublicThread,
  ChannelType.PrivateThread
];

export default {
  data: new SlashCommandBuilder()
    .setName("schedule")
    .setDescription("Hẹn giờ tự động đăng thông báo / Panel lên kênh.")
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)

    .addSubcommand(sub =>
      sub
        .setName("create")
        .setDescription("Lên lịch gửi tin nhắn Components V2 hoặc Panel sau một khoảng thời gian.")
        .addStringOption(option =>
          option
            .setName("delay")
            .setDescription("Thời gian chờ (vd: 10m, 2h, 1d, 1h30m — từ 30s đến 90d)")
            .setRequired(true)
        )
        .addChannelOption(option =>
          option
            .setName("channel")
            .setDescription("Kênh sẽ gửi thông báo (mặc định là kênh hiện tại)")
            .addChannelTypes(...TEXT_CHANNEL_TYPES)
            .setRequired(false)
        )
        .addStringOption(option =>
          option
            .setName("panel")
            .setDescription("Chọn Panel có sẵn (để trống nếu muốn mở form nhập chữ mới)")
            .setAutocomplete(true)
            .setRequired(false)
        )
        .addStringOption(option =>
          option
            .setName("color")
            .setDescription("Màu viền trái (#FFFFFF, #5865F2... - khi soạn mới)")
            .setRequired(false)
        )
        .addStringOption(option =>
          option
            .setName("image")
            .setDescription("URL ảnh / GIF trực tiếp (khi soạn mới)")
            .setRequired(false)
        )
        .addStringOption(option =>
          option
            .setName("image_position")
            .setDescription("Vị trí ảnh (khi soạn mới)")
            .addChoices(
              { name: "Trên cùng", value: "top" },
              { name: "Ở giữa", value: "middle" },
              { name: "Dưới cùng", value: "bottom" }
            )
            .setRequired(false)
        )
        .addBooleanOption(option =>
          option
            .setName("ping")
            .setDescription("Cho phép @everyone / @here / @Role nổ chuông thật")
            .setRequired(false)
        )
    )

    .addSubcommand(sub =>
      sub
        .setName("list")
        .setDescription("Xem danh sách thông báo đang chờ gửi.")
    )

    .addSubcommand(sub =>
      sub
        .setName("cancel")
        .setDescription("Hủy một lịch gửi thông báo.")
        .addStringOption(option =>
          option
            .setName("id")
            .setDescription("Mã lịch cần hủy")
            .setAutocomplete(true)
            .setRequired(true)
        )
    ),

  async autocomplete(interaction) {
    const focused = interaction.options.getFocused(true);
    const q = String(focused.value || "").toLowerCase();

    if (focused.name === "panel") {
      const panels = listPanels(interaction.guildId)
        .filter(p => p.id.includes(q) || String(p.title || "").toLowerCase().includes(q))
        .slice(0, 25)
        .map(p => ({
          name: `${p.id}${p.title ? ` — ${String(p.title).replace(/[#*_`]/g, "").slice(0, 50)}` : ""}`,
          value: p.id
        }));
      return interaction.respond(panels);
    }

    if (focused.name === "id") {
      const items = listGuildSchedules(interaction.guildId)
        .filter(s => s.id.toLowerCase().includes(q))
        .slice(0, 25)
        .map(s => ({
          name: `${s.id} — <#${s.channelId}> (${s.panelId ? `Panel ${s.panelId}` : "Custom"})`.slice(0, 100),
          value: s.id
        }));
      return interaction.respond(items);
    }

    return interaction.respond([]);
  },

  async execute(interaction, client) {
    if (!interaction.memberPermissions?.has(PermissionFlagsBits.ManageGuild)) {
      return interaction.reply({
        content: "❌ Bạn cần quyền **Manage Server** để dùng lệnh này.",
        flags: MessageFlags.Ephemeral
      });
    }

    const sub = interaction.options.getSubcommand();

    if (sub === "create") {
      const delayStr = interaction.options.getString("delay");
      const delayMs = parseDuration(delayStr);

      if (!delayMs || delayMs < MIN_DELAY_MS || delayMs > MAX_DELAY_MS) {
        return interaction.reply({
          content: "❌ Thời gian chờ không hợp lệ (từ `30s` đến `90d`, vd: `10m`, `2h`, `1d`).",
          flags: MessageFlags.Ephemeral
        });
      }

      const channel = interaction.options.getChannel("channel") || interaction.channel;
      const permError = checkChannelSendPermissions(channel, interaction.guild.members.me);
      if (permError) {
        return interaction.reply({ content: permError, flags: MessageFlags.Ephemeral });
      }

      const allowPing = interaction.options.getBoolean("ping") ?? false;
      if (allowPing) {
        const pingError = checkPingPermissions(interaction, channel);
        if (pingError) {
          return interaction.reply({ content: pingError, flags: MessageFlags.Ephemeral });
        }
      }

      const panelId = interaction.options.getString("panel");
      const sendAt = Date.now() + delayMs;

      if (panelId) {
        const panel = getPanel(interaction.guildId, panelId);
        if (!panel) {
          return interaction.reply({
            content: `❌ Không tìm thấy Panel \`${panelId}\`.`,
            flags: MessageFlags.Ephemeral
          });
        }

        const scheduleId = crypto.randomBytes(4).toString("hex");
        setSchedule(scheduleId, {
          guildId: interaction.guildId,
          channelId: channel.id,
          panelId: panel.id,
          allowPing,
          sendAt,
          createdBy: interaction.user.id
        });
        scheduleDispatch(client, scheduleId, sendAt);

        return interaction.reply({
          content:
            `⏰ Đã lên lịch gửi Panel \`${panel.id}\` tại ${channel}.\n` +
            `> Thời gian gửi: <t:${Math.floor(sendAt / 1000)}:F> (<t:${Math.floor(sendAt / 1000)}:R>)\n` +
            `> Mã lịch: \`${scheduleId}\``,
          flags: MessageFlags.Ephemeral
        });
      }

      const color = interaction.options.getString("color");
      const image = interaction.options.getString("image");
      const imagePosition = interaction.options.getString("image_position") || "top";

      try {
        if (color) parseColorInput(color);
        if (image && !isValidMediaUrl(image)) {
          throw new Error("URL `image` phải bắt đầu bằng `https://` hoặc `http://`.");
        }
      } catch (error) {
        return interaction.reply({
          content: `❌ ${error.message}`,
          flags: MessageFlags.Ephemeral
        });
      }

      const token = createModalSession(interaction.user.id, {
        guildId: interaction.guildId,
        channelId: channel.id,
        sendAt,
        allowPing,
        spec: {
          color: color || null,
          image: image || null,
          imagePosition,
          divider: true
        }
      });

      const modal = buildTextContentModal({
        customId: `yunki:modal:schedule:${token}`,
        modalTitle: `Hẹn giờ -> #${channel.name}`.slice(0, 45)
      });

      return interaction.showModal(modal);
    }

    if (sub === "list") {
      const list = listGuildSchedules(interaction.guildId);
      if (list.length === 0) {
        return interaction.reply({
          content: "📭 Không có lịch thông báo nào đang chờ.",
          flags: MessageFlags.Ephemeral
        });
      }

      const lines = list.slice(0, 20).map((item, idx) => {
        const source = item.panelId
          ? `Panel \`${item.panelId}\``
          : item.spec?.title?.slice(0, 40) || "Tin nhắn tùy chỉnh";
        const ts = Math.floor(Number(item.sendAt) / 1000);
        return (
          `**${idx + 1}. \`${item.id}\`** — <#${item.channelId}>\n` +
          `> ${source} • Gửi lúc <t:${ts}:F> (<t:${ts}:R>)`
        );
      });

      return interaction.reply({
        content: `⏰ **LỊCH THÔNG BÁO (${list.length})**\n\n${lines.join("\n\n")}`.slice(0, 2000),
        flags: MessageFlags.Ephemeral
      });
    }

    if (sub === "cancel") {
      const id = interaction.options.getString("id");
      const item = getSchedule(id);

      if (!item || item.guildId !== interaction.guildId) {
        return interaction.reply({
          content: `❌ Không tìm thấy lịch \`${id}\`.`,
          flags: MessageFlags.Ephemeral
        });
      }

      clearScheduleTimer(id);
      removeSchedule(id);

      return interaction.reply({
        content: `🗑️ Đã hủy lịch thông báo \`${id}\`.`,
        flags: MessageFlags.Ephemeral
      });
    }
  }
};
