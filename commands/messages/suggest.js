import {
  ChannelType,
  MessageFlags,
  PermissionFlagsBits,
  SlashCommandBuilder
} from "discord.js";
import { buildSuggestModal } from "../../handlers/suggestHandler.js";
import {
  getSuggestConfig,
  setSuggestConfig
} from "../../utils/suggestStore.js";

export default {
  data: new SlashCommandBuilder()
    .setName("suggest")
    .setDescription("Gửi đề xuất / góp ý để cộng đồng bình chọn.")

    .addSubcommand(sub =>
      sub
        .setName("send")
        .setDescription("Mở biểu mẫu gửi góp ý mới.")
    )

    .addSubcommand(sub =>
      sub
        .setName("setup")
        .setDescription("Chọn kênh nhận góp ý (chỉ Manage Server).")
        .addChannelOption(option =>
          option
            .setName("channel")
            .setDescription("Kênh đăng góp ý & bình chọn")
            .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)
            .setRequired(true)
        )
    )

    .addSubcommand(sub =>
      sub
        .setName("off")
        .setDescription("Tắt tính năng Góp ý cho server này.")
    )

    .addSubcommand(sub =>
      sub
        .setName("status")
        .setDescription("Xem trạng thái cấu hình Góp ý.")
    ),

  async execute(interaction) {
    const sub = interaction.options.getSubcommand();

    if (sub === "send") {
      const cfg = getSuggestConfig(interaction.guildId);
      if (!cfg.enabled || !cfg.channelId) {
        return interaction.reply({
          content: "❌ Hệ thống Góp ý chưa được bật. Admin hãy dùng `/suggest setup` trước.",
          flags: MessageFlags.Ephemeral
        });
      }
      return interaction.showModal(buildSuggestModal(interaction.guildId));
    }

    if (sub === "status") {
      const cfg = getSuggestConfig(interaction.guildId);
      return interaction.reply({
        content:
          `💡 **TRẠNG THÁI GÓP Ý**\n` +
          `> Trạng thái: ${cfg.enabled ? "🟢 Đang bật" : "🔴 Đang tắt"}\n` +
          `> Kênh góp ý: ${cfg.channelId ? `<#${cfg.channelId}>` : "Chưa cài"}\n` +
          `> Tổng góp ý đã gửi: **${cfg.counter}**`,
        flags: MessageFlags.Ephemeral
      });
    }

    if (!interaction.memberPermissions?.has(PermissionFlagsBits.ManageGuild)) {
      return interaction.reply({
        content: "❌ Bạn cần quyền **Manage Server** để cấu hình Góp ý.",
        flags: MessageFlags.Ephemeral
      });
    }

    if (sub === "setup") {
      const channel = interaction.options.getChannel("channel");
      const me = interaction.guild.members.me;
      const perms = me ? channel.permissionsFor(me) : null;
      if (!perms?.has([PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages])) {
        return interaction.reply({
          content: "❌ Bot cần quyền **View Channel** và **Send Messages** ở kênh đó.",
          flags: MessageFlags.Ephemeral
        });
      }

      setSuggestConfig(interaction.guildId, {
        enabled: true,
        channelId: channel.id
      });

      return interaction.reply({
        content: `✅ Đã bật Góp ý tại ${channel}. Mọi thành viên có thể dùng \`/suggest send\` ngay!`,
        flags: MessageFlags.Ephemeral
      });
    }

    if (sub === "off") {
      setSuggestConfig(interaction.guildId, { enabled: false });
      return interaction.reply({
        content: "🔕 Đã tắt tính năng Góp ý cho server này.",
        flags: MessageFlags.Ephemeral
      });
    }
  }
};
