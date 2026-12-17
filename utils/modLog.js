import { EmbedBuilder, PermissionFlagsBits } from "discord.js";
import { brandFooter } from "../config.js";
import { getModLogChannelId } from "./guildSettingsStore.js";

/**
 * Gửi log kiểm duyệt về kênh mod-log đã cấu hình của server (không ném lỗi ra ngoài).
 */
export async function sendModLog(
  guild,
  { action, moderator, target, reason, extra, color = "#5865F2" }
) {
  if (!guild) return false;

  const channelId = getModLogChannelId(guild.id);
  if (!channelId) return false;

  try {
    const channel =
      guild.channels.cache.get(channelId) ||
      (await guild.channels.fetch(channelId).catch(() => null));

    if (!channel || !channel.isTextBased()) return false;

    const me = guild.members.me;
    const perms = me ? channel.permissionsFor(me) : null;
    const sendPerm = channel.isThread?.()
      ? PermissionFlagsBits.SendMessagesInThreads
      : PermissionFlagsBits.SendMessages;

    if (
      !perms?.has([
        PermissionFlagsBits.ViewChannel,
        sendPerm,
        PermissionFlagsBits.EmbedLinks
      ])
    ) {
      return false;
    }

    const embed = new EmbedBuilder()
      .setTitle(`🛡️ Mod Log — ${action}`)
      .setColor(color)
      .addFields(
        {
          name: "👮 Moderator",
          value: moderator ? `${moderator} (\`${moderator.id}\`)` : "Không rõ",
          inline: true
        },
        {
          name: "🎯 Đối tượng / Kênh",
          value: target || "Không rõ",
          inline: true
        }
      )
      .setFooter({ text: brandFooter() })
      .setTimestamp();

    if (reason) {
      embed.addFields({ name: "📝 Lý do", value: String(reason).slice(0, 1024) });
    }

    if (extra) {
      embed.addFields({ name: "ℹ️ Chi tiết", value: String(extra).slice(0, 1024) });
    }

    await channel.send({ embeds: [embed], allowedMentions: { parse: [] } });
    return true;
  } catch (error) {
    console.warn(`[MODLOG ERROR] Guild ${guild.id}:`, error?.message || error);
    return false;
  }
}
