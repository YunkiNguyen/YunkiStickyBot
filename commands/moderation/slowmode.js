import {
  SlashCommandBuilder,
  PermissionFlagsBits, MessageFlags
} from "discord.js";
import { sendModLog } from "../../utils/modLog.js";

export default {
  data: new SlashCommandBuilder()
    .setName("slowmode")
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageChannels)
    .setDescription("Thiết lập slowmode cho kênh.")
    .addIntegerOption(option =>
      option
        .setName("seconds")
        .setDescription("Thời gian slowmode, từ 0 đến 21600 giây.")
        .setMinValue(0)
        .setMaxValue(21600)
        .setRequired(true)
    ),

  async execute(interaction) {
    if (!interaction.memberPermissions.has(PermissionFlagsBits.ManageChannels)) {
      return interaction.reply({
        content: "❌ Bạn không có quyền **Manage Channels**.",
        flags: MessageFlags.Ephemeral
      });
    }

    const botMember = interaction.guild.members.me;

    if (!botMember?.permissions.has(PermissionFlagsBits.ManageChannels)) {
      return interaction.reply({
        content: "❌ Yunki Bot không có quyền **Manage Channels**.",
        flags: MessageFlags.Ephemeral
      });
    }

    const seconds =
      interaction.options.getInteger("seconds");

    try {
      await interaction.channel.setRateLimitPerUser(seconds);

      sendModLog(interaction.guild, {
        action: "Slowmode",
        moderator: interaction.user,
        target: `${interaction.channel}`,
        extra: seconds === 0 ? "Đã tắt slowmode" : `Đặt thành **${seconds} giây**`,
        color: "#5865F2"
      });

      return interaction.reply({
        content:
          seconds === 0
            ? "🐢 Slowmode đã được tắt."
            : `🐢 Slowmode đã được đặt thành **${seconds} giây**.`
      });
    } catch (error) {
      console.error("[SLOWMODE ERROR]", error);

      return interaction.reply({
        content: "❌ Không thể thay đổi slowmode.",
        flags: MessageFlags.Ephemeral
      });
    }
  }
};
