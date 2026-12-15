import { MessageFlags } from "discord.js";

/**
 * Phản hồi ephemeral an toàn cho interaction (tự chọn editReply / followUp / reply).
 */
export async function replyEphemeral(interaction, payload) {
  const options =
    typeof payload === "string"
      ? { content: payload, flags: MessageFlags.Ephemeral }
      : { ...payload, flags: (payload.flags ?? 0) | MessageFlags.Ephemeral };

  if (interaction.deferred && !interaction.replied) {
    return interaction.editReply(options);
  }

  if (interaction.replied) {
    return interaction.followUp(options);
  }

  return interaction.reply(options);
}

/**
 * Cache chống xử lý trùng interaction ID (giữ tối đa maxEntries phần tử).
 */
export function createInteractionDeduper(maxEntries = 5000) {
  const seen = new Set();

  return function markInteraction(id) {
    if (!id || seen.has(id)) return false;

    seen.add(id);
    if (seen.size > maxEntries) {
      const oldest = seen.values().next().value;
      if (oldest) seen.delete(oldest);
    }

    return true;
  };
}
