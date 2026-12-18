import { PermissionFlagsBits } from "discord.js";
import { getAutoPunishConfig } from "./guildSettingsStore.js";
import { sendModLog } from "./modLog.js";

export function formatAutoPunishRule(rule) {
  if (!rule) return "";
  if (rule.action === "timeout") {
    const mins = Math.max(1, Number(rule.durationMinutes) || 10);
    return `Timeout **${mins} phút**`;
  }
  if (rule.action === "kick") return "Kick khỏi server";
  if (rule.action === "ban") return "Ban khỏi server";
  return rule.action;
}

export function findMatchingAutoPunishRule(guildId, warningCount) {
  const cfg = getAutoPunishConfig(guildId);
  if (!cfg.enabled || cfg.rules.length === 0) return null;
  return cfg.rules.find(rule => rule.count === warningCount) || null;
}

/**
 * Thực thi hình phạt tự động khi số cảnh cáo chạm mốc đã cấu hình.
 */
export async function applyAutoPunish(guild, target, warningCount, moderator) {
  const rule = findMatchingAutoPunishRule(guild?.id, warningCount);
  if (!rule || !target) return null;

  if (target.id === guild.ownerId) {
    return { executed: false, rule, reason: "Không thể phạt Server Owner." };
  }

  const botMember = guild.members.me;
  if (!botMember) {
    return { executed: false, rule, reason: "Không xác định được quyền của bot." };
  }

  if (target.roles.highest.position >= botMember.roles.highest.position) {
    return { executed: false, rule, reason: "Role thành viên cao hơn hoặc bằng role của bot." };
  }

  const auditReason = `Auto-Punish (${warningCount} cảnh cáo) | Triggered by ${moderator?.tag || "Moderator"}`;

  try {
    if (rule.action === "timeout") {
      if (!botMember.permissions.has(PermissionFlagsBits.ModerateMembers)) {
        return { executed: false, rule, reason: "Bot thiếu quyền **Moderate Members**." };
      }
      const mins = Math.min(40320, Math.max(1, Number(rule.durationMinutes) || 10));
      await target.timeout(mins * 60_000, auditReason);
    } else if (rule.action === "kick") {
      if (!botMember.permissions.has(PermissionFlagsBits.KickMembers)) {
        return { executed: false, rule, reason: "Bot thiếu quyền **Kick Members**." };
      }
      await target.kick(auditReason);
    } else if (rule.action === "ban") {
      if (!botMember.permissions.has(PermissionFlagsBits.BanMembers)) {
        return { executed: false, rule, reason: "Bot thiếu quyền **Ban Members**." };
      }
      await guild.members.ban(target.id, { reason: auditReason });
    } else {
      return null;
    }

    const label = formatAutoPunishRule(rule);
    await sendModLog(guild, {
      action: `Auto-Punish (${rule.action.toUpperCase()})`,
      moderator,
      target: `${target.user.tag} (\`${target.id}\`)`,
      reason: `Đạt mốc **${warningCount}** cảnh cáo`,
      extra: `Hình phạt: ${label}`,
      color: rule.action === "ban" ? "#ED4245" : "#F97316"
    });

    return { executed: true, rule, label };
  } catch (error) {
    console.error("[AUTO PUNISH ERROR]", error);
    return { executed: false, rule, reason: error?.message || "Lỗi thực thi hình phạt." };
  }
}
