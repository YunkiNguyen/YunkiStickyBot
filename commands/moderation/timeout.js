import {
  SlashCommandBuilder,
  PermissionFlagsBits, MessageFlags
} from "discord.js";
import { sendModLog } from "../../utils/modLog.js";
import {
  canModerateTarget,
  getTargetMember,
  requirePermission
} from "../../handlers/moderation.js";

export default {
  data: new SlashCommandBuilder()
    .setName("timeout")
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
    .setDescription("Timeout một thành viên.")
    .addUserOption(option =>
      option
        .setName("user")
        .setDescription("Thành viên cần timeout.")
        .setRequired(true)
    )
    .addIntegerOption(option =>
      option
        .setName("duration")
        .setDescription("Thời gian timeout tính bằng phút.")
        .setMinValue(1)
        .setMaxValue(40320)
        .setRequired(true)
    )
    .addStringOption(option =>
      option
        .setName("reason")
        .setMaxLength(400)
        .setDescription("Lý do timeout.")
        .setRequired(false)
    ),

  async execute(interaction) {
    const permCheck = requirePermission(
      interaction,
      PermissionFlagsBits.ModerateMembers,
      "Moderate Members"
    );
    if (!permCheck.ok) {
      return interaction.reply({
        content: permCheck.message,
        flags: MessageFlags.Ephemeral
      });
    }

    const duration = interaction.options.getInteger("duration");
    const reason =
      interaction.options.getString("reason") ||
      "Không có lý do.";

    const target = await getTargetMember(interaction);

    if (target?.id === interaction.guild.ownerId) {
      return interaction.reply({
        content: "❌ Không thể timeout Server Owner.",
        flags: MessageFlags.Ephemeral
      });
    }

    const targetCheck = canModerateTarget(interaction, target);
    if (!targetCheck.ok) {
      return interaction.reply({
        content: targetCheck.message,
        flags: MessageFlags.Ephemeral
      });
    }

    try {
      await target.timeout(
        duration * 60 * 1000,
        `${reason} | By ${interaction.user.tag}`
      );

      sendModLog(interaction.guild, {
        action: "Timeout",
        moderator: interaction.user,
        target: `${target.user.tag} (\`${target.id}\`)`,
        reason,
        extra: `Thời lượng: **${duration} phút**`,
        color: "#FEE75C"
      });

      return interaction.reply({
        content:
          `⏱️ Đã timeout **${target.user.tag}** trong **${duration} phút**.\n` +
          `> Lý do: ${reason}`
      });
    } catch (error) {
      console.error("[TIMEOUT ERROR]", error);

      return interaction.reply({
        content: "❌ Không thể timeout thành viên này.",
        flags: MessageFlags.Ephemeral
      });
    }
  }
};