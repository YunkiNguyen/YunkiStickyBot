import {
  ChannelType,
  MessageFlags,
  PermissionFlagsBits,
  SlashCommandBuilder
} from "discord.js";
import {
  buildConfessionModal,
  buildConfessionPanelPayload
} from "../../handlers/confessionHandler.js";
import {
  getConfessionConfig,
  setConfessionConfig
} from "../../utils/confessionStore.js";

export default {
  data: new SlashCommandBuilder()
    .setName("confession")
    .setDescription("Gửi & quản lý Confession / Góp ý ẩn danh cho cộng đồng.")

    .addSubcommand(sub =>
      sub
        .setName("send")
        .setDescription("Mở biểu mẫu gửi Confession / Góp ý ẩn danh.")
    )

    .addSubcommand(sub =>
      sub
        .setName("setup")
        .setDescription("Cài đặt kênh nhận Confession (chỉ Admin/Manage Server).")
        .addChannelOption(option =>
          option
            .setName("channel")
            .setDescription("Kênh công khai đăng Confession")
            .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)
            .setRequired(true)
        )
        .addChannelOption(option =>
          option
            .setName("log_channel")
            .setDescription("Kênh ẩn lưu người gửi thật cho Staff kiểm soát (tùy chọn)")
            .addChannelTypes(ChannelType.GuildText)
            .setRequired(false)
        )
    )

    .addSubcommand(sub =>
      sub
        .setName("panel")
        .setDescription("Đăng bảng nút bấm 'Gửi Confession / Góp ý' lên kênh (chỉ Admin/Manage Server).")
        .addChannelOption(option =>
          option
            .setName("channel")
            .setDescription("Kênh đăng bảng nút bấm (mặc định là kênh hiện tại)")
            .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)
            .setRequired(false)
        )
        .addStringOption(option =>
          option
            .setName("title")
            .setDescription("Tiêu đề tùy chỉnh cho bảng (tùy chọn)")
            .setMaxLength(150)
            .setRequired(false)
        )
    )

    .addSubcommand(sub =>
      sub
        .setName("off")
        .setDescription("Tắt tính năng Confession ở server này (chỉ Admin/Manage Server).")
    )

    .addSubcommand(sub =>
      sub
        .setName("status")
        .setDescription("Xem trạng thái cấu hình Confession.")
    ),

  async execute(interaction) {
    const sub = interaction.options.getSubcommand();

    if (sub === "send") {
      const cfg = getConfessionConfig(interaction.guildId);
      if (!cfg.enabled || !cfg.channelId) {
        return interaction.reply({
          content: "❌ Hệ thống Confession chưa được bật. Admin hãy dùng `/confession setup` trước.",
          flags: MessageFlags.Ephemeral
        });
      }
      return interaction.showModal(buildConfessionModal(interaction.guildId));
    }

    if (sub === "status") {
      const cfg = getConfessionConfig(interaction.guildId);
      return interaction.reply({
        content:
          `💌 **TRẠNG THÁI CONFESSION**\n` +
          `> Trạng thái: ${cfg.enabled ? "🟢 Đang bật" : "🔴 Đang tắt"}\n` +
          `> Kênh đăng: ${cfg.channelId ? `<#${cfg.channelId}>` : "Chưa cài"}\n` +
          `> Kênh log Staff: ${cfg.logChannelId ? `<#${cfg.logChannelId}>` : "Không bật"}\n` +
          `> Tổng bài đã đăng: **${cfg.counter}**`,
        flags: MessageFlags.Ephemeral
      });
    }

    if (!interaction.memberPermissions?.has(PermissionFlagsBits.ManageGuild)) {
      return interaction.reply({
        content: "❌ Bạn cần quyền **Manage Server** để cấu hình Confession.",
        flags: MessageFlags.Ephemeral
      });
    }

    if (sub === "setup") {
      const channel = interaction.options.getChannel("channel");
      const logChannel = interaction.options.getChannel("log_channel");

      const me = interaction.guild.members.me;
      const perms = me ? channel.permissionsFor(me) : null;
      if (!perms?.has([PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages])) {
        return interaction.reply({
          content: "❌ Bot cần quyền **View Channel** và **Send Messages** ở kênh Confession.",
          flags: MessageFlags.Ephemeral
        });
      }

      setConfessionConfig(interaction.guildId, {
        enabled: true,
        channelId: channel.id,
        logChannelId: logChannel ? logChannel.id : null
      });

      return interaction.reply({
        content:
          `✅ Đã bật Confession tại ${channel}.\n` +
          (logChannel ? `> Kênh log Staff: ${logChannel}\n` : "") +
          "👉 Dùng `/confession panel` để đăng bảng nút bấm hoặc `/confession send` để gửi ngay.",
        flags: MessageFlags.Ephemeral
      });
    }

    if (sub === "panel") {
      const cfg = getConfessionConfig(interaction.guildId);
      if (!cfg.enabled || !cfg.channelId) {
        return interaction.reply({
          content: "❌ Hãy chạy `/confession setup` trước khi đăng bảng nút bấm.",
          flags: MessageFlags.Ephemeral
        });
      }

      const targetChannel = interaction.options.getChannel("channel") || interaction.channel;
      const customTitle = interaction.options.getString("title");

      const me = interaction.guild.members.me;
      const perms = me ? targetChannel.permissionsFor(me) : null;
      if (!perms?.has([PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages])) {
        return interaction.reply({
          content: "❌ Bot cần quyền **View Channel** và **Send Messages** ở kênh đó.",
          flags: MessageFlags.Ephemeral
        });
      }

      const sent = await targetChannel.send(
        buildConfessionPanelPayload(interaction.guildId, customTitle)
      );

      return interaction.reply({
        content: `✅ Đã đăng bảng Confession tại ${targetChannel}.\n🔗 ${sent.url}`,
        flags: MessageFlags.Ephemeral
      });
    }

    if (sub === "off") {
      setConfessionConfig(interaction.guildId, { enabled: false });
      return interaction.reply({
        content: "🔕 Đã tắt hệ thống Confession cho server này.",
        flags: MessageFlags.Ephemeral
      });
    }
  }
};
