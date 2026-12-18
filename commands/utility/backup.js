import {
  ChannelType,
  MessageFlags,
  PermissionFlagsBits,
  SlashCommandBuilder
} from "discord.js";
import {
  buildBackupAttachment,
  createBackupBundle,
  getBackupConfig,
  restoreBackupBundle,
  runAutoBackupCheck,
  setBackupConfig
} from "../../utils/backupService.js";
import { parseDuration } from "../../utils/duration.js";
import { resumeGiveaways } from "../../utils/giveawayService.js";
import { resumeSchedules } from "../../utils/scheduleService.js";
import { verifyStickiesOnStartup } from "../../utils/stickyService.js";

const MIN_INTERVAL_MS = 60 * 60 * 1000; // 1 giờ
const MAX_INTERVAL_MS = 30 * 24 * 60 * 60 * 1000; // 30 ngày

export default {
  data: new SlashCommandBuilder()
    .setName("backup")
    .setDescription("Sao lưu, tự động backup định kỳ và khôi phục dữ liệu JSON (chỉ Bot Owner).")
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)

    .addSubcommand(sub =>
      sub
        .setName("now")
        .setDescription("Xuất ngay file backup tổng hợp toàn bộ dữ liệu JSON.")
    )

    .addSubcommand(sub =>
      sub
        .setName("auto")
        .setDescription("Bật hoặc tắt Auto-Backup định kỳ.")
        .addBooleanOption(option =>
          option
            .setName("enabled")
            .setDescription("true = bật tự động backup, false = tắt")
            .setRequired(true)
        )
        .addStringOption(option =>
          option
            .setName("interval")
            .setDescription("Chu kỳ backup (vd: 12h, 24h, 7d — mặc định 24h)")
            .setRequired(false)
        )
        .addChannelOption(option =>
          option
            .setName("channel")
            .setDescription("Kênh nhận file backup (để trống = gửi DM cho Bot Owner)")
            .addChannelTypes(
              ChannelType.GuildText,
              ChannelType.GuildAnnouncement,
              ChannelType.PrivateThread,
              ChannelType.PublicThread
            )
            .setRequired(false)
        )
    )

    .addSubcommand(sub =>
      sub
        .setName("status")
        .setDescription("Xem trạng thái cấu hình Auto-Backup hiện tại.")
    )

    .addSubcommand(sub =>
      sub
        .setName("restore")
        .setDescription("Khôi phục dữ liệu từ file yunki-backup-*.json.")
        .addAttachmentOption(option =>
          option
            .setName("backup_file")
            .setDescription("File .json đã xuất từ /backup now hoặc Auto-Backup")
            .setRequired(true)
        )
    ),

  async execute(interaction, client) {
    const ownerId = process.env.BOT_OWNER_ID;
    if (!ownerId || interaction.user.id !== ownerId) {
      return interaction.reply({
        content: "❌ Chỉ Bot Owner (`BOT_OWNER_ID`) mới có thể sử dụng lệnh này.",
        flags: MessageFlags.Ephemeral
      });
    }

    const sub = interaction.options.getSubcommand();
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });

    if (sub === "now") {
      const bundle = createBackupBundle();
      if (bundle.fileCount === 0) {
        return interaction.editReply({ content: "📭 Không có file dữ liệu `.json` nào để sao lưu." });
      }

      const attachment = buildBackupAttachment(bundle);
      return interaction.editReply({
        content:
          `💾 Đã xuất bản sao lưu tổng hợp (**${bundle.fileCount}** file: ` +
          `${Object.keys(bundle.files).map(n => `\`${n}\``).join(", ")}).`,
        files: [attachment]
      });
    }

    if (sub === "auto") {
      const enabled = interaction.options.getBoolean("enabled");
      const intervalStr = interaction.options.getString("interval");
      const channel = interaction.options.getChannel("channel");

      let intervalMs = getBackupConfig().intervalMs;
      if (intervalStr) {
        const parsed = parseDuration(intervalStr);
        if (!parsed || parsed < MIN_INTERVAL_MS || parsed > MAX_INTERVAL_MS) {
          return interaction.editReply({
            content: "❌ Chu kỳ không hợp lệ (từ `1h` đến `30d`, vd: `12h`, `24h`, `7d`)."
          });
        }
        intervalMs = parsed;
      }

      if (channel) {
        const me = interaction.guild?.members?.me;
        const perms = me ? channel.permissionsFor(me) : null;
        const sendPerm = channel.isThread?.()
          ? PermissionFlagsBits.SendMessagesInThreads
          : PermissionFlagsBits.SendMessages;

        if (!perms?.has([PermissionFlagsBits.ViewChannel, sendPerm, PermissionFlagsBits.AttachFiles])) {
          return interaction.editReply({
            content: "❌ Bot cần quyền **View Channel, Send Messages, Attach Files** ở kênh đó."
          });
        }
      }

      const saved = setBackupConfig({
        enabled,
        intervalMs,
        channelId: channel ? channel.id : enabled ? getBackupConfig().channelId : null
      });

      if (enabled) {
        // Nếu chưa từng backup lần nào thì chạy 1 bản ngay để xác nhận kênh/DM nhận được
        if (!saved.lastBackupAt) {
          await runAutoBackupCheck(client);
        }
        const hours = Math.round(saved.intervalMs / 3600_000);
        return interaction.editReply({
          content:
            `✅ Đã bật **Auto-Backup** mỗi **${hours} giờ**.\n` +
            `> Nơi nhận: ${saved.channelId ? `<#${saved.channelId}>` : `DM Bot Owner (<@${ownerId}>)`}`
        });
      }

      return interaction.editReply({ content: "🔕 Đã tắt Auto-Backup định kỳ." });
    }

    if (sub === "status") {
      const cfg = getBackupConfig();
      const hours = Math.round(cfg.intervalMs / 3600_000);
      const last = cfg.lastBackupAt
        ? `<t:${Math.floor(cfg.lastBackupAt / 1000)}:F> (<t:${Math.floor(cfg.lastBackupAt / 1000)}:R>)`
        : "Chưa chạy lần nào";

      return interaction.editReply({
        content:
          `💾 **TRẠNG THÁI AUTO-BACKUP**\n` +
          `> Trạng thái: ${cfg.enabled ? "🟢 Đang bật" : "🔴 Đang tắt"}\n` +
          `> Chu kỳ: **${hours} giờ**\n` +
          `> Nơi nhận: ${cfg.channelId ? `<#${cfg.channelId}>` : `DM Bot Owner`}\n` +
          `> Lần gần nhất: ${last}`
      });
    }

    if (sub === "restore") {
      const file = interaction.options.getAttachment("backup_file");
      if (!file) {
        return interaction.editReply({ content: "❌ Vui lòng đính kèm file backup `.json`." });
      }
      if (file.size > 4 * 1024 * 1024) {
        return interaction.editReply({ content: "❌ File backup quá lớn (tối đa 4 MB)." });
      }

      try {
        const res = await fetch(file.url);
        if (!res.ok) {
          return interaction.editReply({ content: "❌ Không tải được file backup đính kèm." });
        }

        const raw = await res.text();
        const result = restoreBackupBundle(raw);

        await resumeGiveaways(client);
        await resumeSchedules(client);
        await verifyStickiesOnStartup(client);

        return interaction.editReply({
          content:
            `✅ Đã khôi phục **${result.restored.length}** file dữ liệu:\n` +
            `${result.restored.map(f => `• \`${f}\``).join("\n")}\n\n` +
            `🔄 Đã đồng bộ lại Giveaway, Lịch hẹn và Sticky.`
        });
      } catch (error) {
        return interaction.editReply({
          content: `❌ Khôi phục thất bại: ${error.message}`
        });
      }
    }
  }
};
