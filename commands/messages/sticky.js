import {
  ChannelType,
  MessageFlags,
  PermissionFlagsBits,
  SlashCommandBuilder
} from "discord.js";
import { isValidMediaUrl, parseColorInput } from "../../utils/componentsV2.js";
import { getPanel, listPanels } from "../../utils/panelStore.js";
import { clearStickyRuntime, repostStickyInChannel } from "../../utils/stickyService.js";
import { getSticky, listGuildStickies, removeSticky, setSticky } from "../../utils/stickyStore.js";
import {
  buildTextContentModal,
  checkChannelSendPermissions,
  createModalSession
} from "../../handlers/messageStudio.js";

const TEXT_CHANNEL_TYPES = [
  ChannelType.GuildText,
  ChannelType.GuildAnnouncement,
  ChannelType.PublicThread,
  ChannelType.PrivateThread
];

export default {
  data: new SlashCommandBuilder()
    .setName("sticky")
    .setDescription("Ghim tin nhắn Components V2 / Panel luôn nằm ở cuối kênh.")
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages)

    .addSubcommand(sub =>
      sub
        .setName("set")
        .setDescription("Bật Sticky Message cho một kênh (dùng Panel có sẵn hoặc soạn mới).")
        .addChannelOption(option =>
          option
            .setName("channel")
            .setDescription("Kênh áp dụng Sticky (mặc định là kênh hiện tại)")
            .addChannelTypes(...TEXT_CHANNEL_TYPES)
            .setRequired(false)
        )
        .addStringOption(option =>
          option
            .setName("panel")
            .setDescription("Dùng một Panel đã lưu (để trống nếu muốn mở form nhập chữ mới)")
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
            .setDescription("URL ảnh banner (https://... - khi soạn mới)")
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
        .addIntegerOption(option =>
          option
            .setName("cooldown")
            .setDescription("Độ trễ tối thiểu trước khi gửi lại (3 - 300 giây, mặc định 8s)")
            .setMinValue(3)
            .setMaxValue(300)
            .setRequired(false)
        )
        .addIntegerOption(option =>
          option
            .setName("min_messages")
            .setDescription("Sau bao nhiêu tin nhắn mới thì ghim lại (1 - 50, mặc định 1)")
            .setMinValue(1)
            .setMaxValue(50)
            .setRequired(false)
        )
    )

    .addSubcommand(sub =>
      sub
        .setName("remove")
        .setDescription("Tắt Sticky Message ở một kênh.")
        .addChannelOption(option =>
          option
            .setName("channel")
            .setDescription("Kênh cần tắt Sticky (mặc định là kênh hiện tại)")
            .addChannelTypes(...TEXT_CHANNEL_TYPES)
            .setRequired(false)
        )
    )

    .addSubcommand(sub =>
      sub
        .setName("pause")
        .setDescription("Tạm dừng hoặc tiếp tục Sticky Message ở kênh.")
        .addBooleanOption(option =>
          option
            .setName("paused")
            .setDescription("true = tạm dừng, false = tiếp tục")
            .setRequired(true)
        )
        .addChannelOption(option =>
          option
            .setName("channel")
            .setDescription("Kênh áp dụng (mặc định là kênh hiện tại)")
            .addChannelTypes(...TEXT_CHANNEL_TYPES)
            .setRequired(false)
        )
    )

    .addSubcommand(sub =>
      sub
        .setName("list")
        .setDescription("Xem danh sách kênh đang bật Sticky Message trong server.")
    ),

  async autocomplete(interaction) {
    const focused = interaction.options.getFocused(true);
    if (focused.name !== "panel") return interaction.respond([]);

    const q = String(focused.value || "").toLowerCase();
    const panels = listPanels(interaction.guildId)
      .filter(p => p.id.includes(q) || String(p.title || "").toLowerCase().includes(q))
      .slice(0, 25)
      .map(p => ({
        name: `${p.id}${p.title ? ` — ${String(p.title).replace(/[#*_`]/g, "").slice(0, 50)}` : ""}`,
        value: p.id
      }));

    return interaction.respond(panels);
  },

  async execute(interaction, client) {
    if (!interaction.memberPermissions?.has(PermissionFlagsBits.ManageMessages)) {
      return interaction.reply({
        content: "❌ Bạn cần quyền **Manage Messages** để dùng lệnh này.",
        flags: MessageFlags.Ephemeral
      });
    }

    const sub = interaction.options.getSubcommand();

    if (sub === "set") {
      const channel = interaction.options.getChannel("channel") || interaction.channel;
      const permError = checkChannelSendPermissions(channel, interaction.guild.members.me);
      if (permError) {
        return interaction.reply({ content: permError, flags: MessageFlags.Ephemeral });
      }

      const panelId = interaction.options.getString("panel");
      const cooldownSec = interaction.options.getInteger("cooldown") ?? 8;
      const minMessages = interaction.options.getInteger("min_messages") ?? 1;
      const existingSticky = getSticky(channel.id);

      if (panelId) {
        const panel = getPanel(interaction.guildId, panelId);
        if (!panel) {
          return interaction.reply({
            content: `❌ Không tìm thấy Panel \`${panelId}\`.`,
            flags: MessageFlags.Ephemeral
          });
        }

        await interaction.deferReply({ flags: MessageFlags.Ephemeral });

        clearStickyRuntime(channel.id);
        setSticky(channel.id, {
          guildId: interaction.guildId,
          channelId: channel.id,
          panelId: panel.id,
          cooldownMs: cooldownSec * 1000,
          minMessages,
          lastMessageId: existingSticky?.lastMessageId || null,
          paused: false
        });

        const sent = await repostStickyInChannel(channel, client);
        return interaction.editReply({
          content: sent
            ? `✅ Đã bật Sticky dùng Panel \`${panel.id}\` tại ${channel}.\n🔗 ${sent.url}`
            : `⚠️ Đã lưu Sticky cho ${channel} nhưng chưa gửi được tin nhắn ngay.`
        });
      }

      const color = interaction.options.getString("color");
      const image = interaction.options.getString("image");
      const imagePosition = interaction.options.getString("image_position") || "middle";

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
        cooldownMs: cooldownSec * 1000,
        minMessages,
        previousStickyMessageId: existingSticky?.lastMessageId || null,
        spec: {
          color: color ?? existingSticky?.spec?.color ?? null,
          image: image ?? existingSticky?.spec?.image ?? null,
          imagePosition: imagePosition || existingSticky?.spec?.imagePosition || "middle",
          divider: true
        }
      });

      const modal = buildTextContentModal({
        customId: `yunki:modal:sticky:${token}`,
        modalTitle: `Sticky -> #${channel.name}`.slice(0, 45),
        titleValue: existingSticky?.spec?.title || "",
        contentValue: existingSticky?.spec?.content || "",
        footerValue: existingSticky?.spec?.footer || ""
      });

      return interaction.showModal(modal);
    }

    await interaction.deferReply({ flags: MessageFlags.Ephemeral });

    if (sub === "remove") {
      const channel = interaction.options.getChannel("channel") || interaction.channel;
      const existing = getSticky(channel.id);

      if (!existing) {
        return interaction.editReply({
          content: `ℹ️ Kênh ${channel} hiện không bật Sticky Message.`
        });
      }

      clearStickyRuntime(channel.id);
      removeSticky(channel.id);

      if (existing.lastMessageId) {
        await channel.messages.delete(existing.lastMessageId).catch(() => {});
      }

      return interaction.editReply({
        content: `🗑️ Đã tắt Sticky Message tại ${channel}.`
      });
    }

    if (sub === "pause") {
      const paused = interaction.options.getBoolean("paused");
      const channel = interaction.options.getChannel("channel") || interaction.channel;
      const existing = getSticky(channel.id);

      if (!existing) {
        return interaction.editReply({
          content: `ℹ️ Kênh ${channel} hiện không bật Sticky Message.`
        });
      }

      clearStickyRuntime(channel.id);
      setSticky(channel.id, { ...existing, paused });

      return interaction.editReply({
        content: paused
          ? `⏸️ Đã tạm dừng Sticky Message tại ${channel}.`
          : `▶️ Đã tiếp tục Sticky Message tại ${channel}.`
      });
    }

    if (sub === "list") {
      const list = listGuildStickies(interaction.guildId);
      if (list.length === 0) {
        return interaction.editReply({
          content: "📭 Server chưa có kênh nào bật Sticky Message."
        });
      }

      const lines = list.slice(0, 20).map((item, idx) => {
        const source = item.panelId ? `Panel \`${item.panelId}\`` : "Tin nhắn tùy chỉnh";
        const status = item.paused ? "⏸️ Tạm dừng" : "🟢 Đang chạy";
        const sec = Math.round((Number(item.cooldownMs) || 8000) / 1000);
        return (
          `**${idx + 1}.** <#${item.channelId}> — ${status}\n` +
          `> Nguồn: ${source} • Cooldown: **${sec}s** • Sau **${item.minMessages || 1}** tin nhắn`
        );
      });

      return interaction.editReply({
        content: `📌 **STICKY MESSAGE (${list.length})**\n\n${lines.join("\n\n")}`.slice(0, 2000)
      });
    }
  }
};
