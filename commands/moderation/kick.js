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
    .setName("kick")
    .setDefaultMemberPermissions(PermissionFlagsBits.KickMembers)
    .setDescription("Kick một thành viên khỏi server.")
    .addUserOption(option =>
      option
        .setName("user")
        .setDescription("Thành viên cần kick.")
        .setRequired(true)
    )
    .addStringOption(option =>
      option
        .setName("reason")
        .setMaxLength(400)
        .setDescription("Lý do kick.")
        .setRequired(false)
    ),

  async execute(interaction) {
    const permCheck = requirePermission(
      interaction,
      PermissionFlagsBits.KickMembers,
      "Kick Members"
    );
    if (!permCheck.ok) {
      return interaction.reply({
        content: permCheck.message,
        flags: MessageFlags.Ephemeral
      });
    }

    const reason =
      interaction.options.getString("reason") ||
      "Không có lý do.";

    const target = await getTargetMember(interaction);

    if (target?.id === interaction.guild.ownerId) {
      return interaction.reply({
        content: "❌ Không thể kick Server Owner.",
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
      await target.kick(
        `${reason} | By ${interaction.user.tag}`
      );

      sendModLog(interaction.guild, {
        action: "Kick",
        moderator: interaction.user,
        target: `${target.user.tag} (\`${target.id}\`)`,
        reason,
        color: "#F97316"
      });

      return interaction.reply({
        content:
          `👢 Đã kick **${target.user.tag}**.\n` +
          `> Lý do: ${reason}`
      });
    } catch (error) {
      console.error("[KICK ERROR]", error);

      return interaction.reply({
        content: "❌ Không thể kick thành viên này.",
        flags: MessageFlags.Ephemeral
      });
    }
  }
};