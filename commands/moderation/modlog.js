import {
  ChannelType,
  EmbedBuilder,
  MessageFlags,
  PermissionFlagsBits,
  SlashCommandBuilder
} from "discord.js";
import { brandFooter } from "../../config.js";
import {
  getModLogChannelId,
  setModLogChannelId
} from "../../utils/guildSettingsStore.js";

export default {
  data: new SlashCommandBuilder()
    .setName("modlog")
    .setDescription("Cấu hình kênh lưu lịch sử kiểm duyệt (ban, kick, warn, lock...).")
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)

    .addSubcommand(sub =>
      sub
        .setName("set")
        .setDescription("Chọn kênh nhận log kiểm duyệt.")
        .addChannelOption(option =>
          option
            .setName("channel")
            .setDescription("Kênh văn bản dùng làm Mod-Log")
            .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)
            .setRequired(true)
        )
    )

    .addSubcommand(sub =>
      sub
        .setName("off")
        .setDescription("Tắt ghi Mod-Log cho server này.")
    )

    .addSubcommand(sub =>
      sub
        .setName("status")
        .setDescription("Xem kênh Mod-Log hiện tại.")
    ),

  async execute(interaction) {
    if (!interaction.memberPermissions?.has(PermissionFlagsBits.ManageGuild)) {
      return interaction.reply({
        content: "❌ Bạn cần quyền **Manage Server** để cấu hình Mod-Log.",
        flags: MessageFlags.Ephemeral
      });
    }

    const sub = interaction.options.getSubcommand();

    if (sub === "set") {
      const channel = interaction.options.getChannel("channel");
      const me = interaction.guild.members.me;
      const perms = me ? channel.permissionsFor(me) : null;

      if (
        !perms?.has([
          PermissionFlagsBits.ViewChannel,
          PermissionFlagsBits.SendMessages,
          PermissionFlagsBits.EmbedLinks
        ])
      ) {
        return interaction.reply({
          content:
            "❌ Bot cần quyền **View Channel, Send Messages, Embed Links** ở kênh đó.",
          flags: MessageFlags.Ephemeral
        });
      }

      setModLogChannelId(interaction.guildId, channel.id);

      const embed = new EmbedBuilder()
        .setTitle("🛡️ Đã bật Mod-Log")
        .setDescription(`Mọi thao tác kiểm duyệt sẽ được ghi lại tại ${channel}.`)
        .setColor("#57F287")
        .setFooter({ text: brandFooter() })
        .setTimestamp();

      return interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
    }

    if (sub === "off") {
      setModLogChannelId(interaction.guildId, null);
      return interaction.reply({
        content: "🔕 Đã tắt Mod-Log cho server này.",
        flags: MessageFlags.Ephemeral
      });
    }

    const currentId = getModLogChannelId(interaction.guildId);
    return interaction.reply({
      content: currentId
        ? `🛡️ Kênh Mod-Log hiện tại: <#${currentId}>.`
        : "ℹ️ Server chưa cấu hình Mod-Log. Dùng `/modlog set` để bật.",
      flags: MessageFlags.Ephemeral
    });
  }
};
