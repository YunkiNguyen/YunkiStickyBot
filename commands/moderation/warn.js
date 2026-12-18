import {
  SlashCommandBuilder,
  PermissionFlagsBits, MessageFlags
} from "discord.js";

import { addWarning } from "../../utils/warningsStore.js";
import { applyAutoPunish } from "../../utils/autoPunish.js";
import { sendModLog } from "../../utils/modLog.js";
import {
  canModerateTarget,
  getTargetMember,
  PermissionFlagsBits as ModPerm,
  requirePermission
} from "../../handlers/moderation.js";

export default {
  data: new SlashCommandBuilder()
    .setName("warn")
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
    .setDescription("Cảnh cáo một thành viên.")
    .addUserOption(option =>
      option
        .setName("user")
        .setDescription("Thành viên cần cảnh cáo.")
        .setRequired(true)
    )
    .addStringOption(option =>
      option
        .setName("reason")
        .setMaxLength(200)
        .setDescription("Lý do cảnh cáo.")
        .setRequired(true)
    ),

  async execute(interaction) {
    const permCheck = requirePermission(
      interaction,
      ModPerm.ModerateMembers,
      "Moderate Members"
    );
    if (!permCheck.ok) {
      return interaction.reply({
        content: permCheck.message,
        flags: MessageFlags.Ephemeral
      });
    }

    const reason = interaction.options.getString("reason");
    const target = await getTargetMember(interaction);

    if (target?.id === interaction.guild.ownerId) {
      return interaction.reply({
        content: "❌ Không thể cảnh cáo Server Owner.",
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
      const warnings = addWarning(
        interaction.guild.id,
        target.id,
        {
          reason,
          moderator: interaction.user.id,
          timestamp: Date.now()
        }
      );

      sendModLog(interaction.guild, {
        action: "Warn",
        moderator: interaction.user,
        target: `${target.user.tag} (\`${target.id}\`)`,
        reason,
        extra: `Tổng cảnh cáo: **${warnings.length}**`,
        color: "#FEE75C"
      });

      const punishResult = await applyAutoPunish(
        interaction.guild,
        target,
        warnings.length,
        interaction.user
      );

      const punishLine = punishResult
        ? punishResult.executed
          ? `\n> ⚖️ **Auto-Punish:** ${punishResult.label}`
          : `\n> ⚠️ **Auto-Punish bỏ qua:** ${punishResult.reason}`
        : "";

      return interaction.reply({
        content:
          `⚠️ Đã cảnh cáo **${target.user.tag}**.\n` +
          `> Lý do: ${reason}\n` +
          `> Tổng cảnh cáo: **${warnings.length}**` +
          punishLine
      });
    } catch (error) {
      console.error("[WARN ERROR]", error);

      return interaction.reply({
        content: "❌ Không thể lưu cảnh cáo cho thành viên này.",
        flags: MessageFlags.Ephemeral
      });
    }
  }
};
