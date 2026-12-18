import { PermissionFlagsBits } from "discord.js";
import { buildContainerPayload } from "./componentsV2.js";
import { getPanel } from "./panelStore.js";
import { getSticky, listGuildStickies, loadStickies, removeSticky, setSticky } from "./stickyStore.js";

const DEFAULT_COOLDOWN_MS = 8_000;
const MIN_COOLDOWN_MS = 3_000;
const MAX_COOLDOWN_MS = 300_000;
const DELETE_REPOST_DELAY_MS = 1_500;

const messageCounts = new Map();
const pendingTimers = new Map();
const activeLocks = new Set();
const recentlyDeletedByBot = new Set();

function markBotDeletedMessage(messageId) {
  if (!messageId) return;
  recentlyDeletedByBot.add(messageId);
  const timer = setTimeout(() => {
    recentlyDeletedByBot.delete(messageId);
  }, 30_000);
  timer.unref?.();
}

function clearChannelTimer(channelId) {
  const timer = pendingTimers.get(channelId);
  if (timer) {
    clearTimeout(timer);
    pendingTimers.delete(channelId);
  }
}

export function clearStickyRuntime(channelId) {
  if (channelId) {
    clearChannelTimer(channelId);
    messageCounts.delete(channelId);
    return;
  }

  for (const timer of pendingTimers.values()) {
    clearTimeout(timer);
  }
  pendingTimers.clear();
  messageCounts.clear();
}

export function resolveStickyPayload(sticky) {
  if (sticky.panelId) {
    const panel = getPanel(sticky.guildId, sticky.panelId);
    if (panel) {
      return buildContainerPayload(panel, {
        guildId: sticky.guildId,
        panelId: panel.id
      });
    }
  }

  if (sticky.spec) {
    return buildContainerPayload(sticky.spec, {
      guildId: sticky.guildId,
      panelId: "sticky"
    });
  }

  return null;
}

export async function repostStickyInChannel(channel, client) {
  const channelId = channel?.id;
  if (!channelId || activeLocks.has(channelId)) return null;

  const sticky = getSticky(channelId);
  if (!sticky || sticky.paused) return null;

  const payload = resolveStickyPayload(sticky);
  if (!payload) return null;

  const me = channel.guild?.members?.me;
  const perms = me ? channel.permissionsFor(me) : null;
  if (
    !perms?.has([
      PermissionFlagsBits.ViewChannel,
      channel.isThread?.()
        ? PermissionFlagsBits.SendMessagesInThreads
        : PermissionFlagsBits.SendMessages
    ])
  ) {
    return null;
  }

  activeLocks.add(channelId);
  try {
    if (sticky.lastMessageId) {
      markBotDeletedMessage(sticky.lastMessageId);
      await channel.messages.delete(sticky.lastMessageId).catch(() => {});
    }

    const sent = await channel.send(payload);
    setSticky(channelId, {
      ...sticky,
      lastMessageId: sent.id
    });
    messageCounts.set(channelId, 0);
    return sent;
  } catch (error) {
    if (error?.code === 10003 || error?.code === 50001) {
      removeSticky(channelId);
      clearStickyRuntime(channelId);
    } else {
      console.error(`[STICKY ERROR] Channel ${channelId}:`, error);
    }
    return null;
  } finally {
    activeLocks.delete(channelId);
  }
}

export function handleStickyMessageCreate(message, client) {
  if (!message?.guildId || !message?.channelId) return;
  if (message.author?.id === client.user?.id) return;
  if (message.author?.bot && !message.webhookId) return;

  const sticky = getSticky(message.channelId);
  if (!sticky || sticky.paused) return;
  if (message.id === sticky.lastMessageId) return;

  const minMessages = Math.max(1, Number(sticky.minMessages) || 1);
  const nextCount = (messageCounts.get(message.channelId) ?? 0) + 1;
  messageCounts.set(message.channelId, nextCount);

  if (nextCount < minMessages) return;
  if (pendingTimers.has(message.channelId)) return;

  const cooldownMs = Math.min(
    MAX_COOLDOWN_MS,
    Math.max(MIN_COOLDOWN_MS, Number(sticky.cooldownMs) || DEFAULT_COOLDOWN_MS)
  );

  const timer = setTimeout(() => {
    pendingTimers.delete(message.channelId);
    repostStickyInChannel(message.channel, client).catch(error => {
      console.error(`[STICKY TIMER ERROR] Channel ${message.channelId}:`, error);
    });
  }, cooldownMs);

  timer.unref?.();
  pendingTimers.set(message.channelId, timer);
}

/**
 * Tự động ghim lại ngay nếu tin nhắn Sticky bị xóa nhầm (không phải do bot tự xoay vòng).
 */
export function handleStickyMessageDelete(message, client) {
  const channelId = message?.channelId;
  if (!channelId || !message?.id) return;
  if (recentlyDeletedByBot.has(message.id)) return;
  if (activeLocks.has(channelId)) return;

  const sticky = getSticky(channelId);
  if (!sticky || sticky.paused) return;
  if (sticky.lastMessageId !== message.id) return;

  if (pendingTimers.has(channelId)) return;

  const timer = setTimeout(() => {
    pendingTimers.delete(channelId);
    repostStickyInChannel(message.channel, client).catch(error => {
      console.error(`[STICKY DELETE RECOVER ERROR] Channel ${channelId}:`, error);
    });
  }, DELETE_REPOST_DELAY_MS);

  timer.unref?.();
  pendingTimers.set(channelId, timer);
}

/**
 * Khi bot khởi động lại, kiểm tra các kênh đang bật Sticky:
 * nếu tin nhắn Sticky bị mất hoặc bị trôi khỏi cuối kênh thì tự ghim lại.
 */
export async function verifyStickiesOnStartup(client) {
  try {
    const entries = Object.entries(loadStickies());
    console.log(`CHECKING STICKIES: ${entries.length}`);

    for (const [channelId, sticky] of entries) {
      if (!sticky || sticky.paused) continue;

      try {
        const channel = await client.channels.fetch(channelId).catch(() => null);
        if (!channel || !channel.isTextBased()) continue;

        const latest = await channel.messages.fetch({ limit: 1 }).catch(() => null);
        const latestMsg = latest?.first();

        if (!sticky.lastMessageId || !latestMsg || latestMsg.id !== sticky.lastMessageId) {
          await repostStickyInChannel(channel, client);
        }
      } catch (error) {
        console.warn(`[STICKY STARTUP] Channel ${channelId}:`, error?.message || error);
      }
    }
  } catch (error) {
    console.error("FAILED TO VERIFY STICKIES ON STARTUP", error);
  }
}

/**
 * Tự động đăng lại các Sticky đang dùng panelId sau khi Panel được chỉnh sửa.
 */
export async function syncStickiesForPanel(client, guildId, panelId) {
  if (!client || !guildId || !panelId) return 0;

  const matching = listGuildStickies(guildId).filter(
    item => item && !item.paused && item.panelId === panelId
  );

  let updatedCount = 0;
  for (const sticky of matching) {
    try {
      const channel = await client.channels.fetch(sticky.channelId).catch(() => null);
      if (!channel || !channel.isTextBased()) continue;
      clearStickyRuntime(sticky.channelId);
      const sent = await repostStickyInChannel(channel, client);
      if (sent) updatedCount++;
    } catch (error) {
      console.warn(`[STICKY SYNC] Channel ${sticky.channelId}:`, error?.message || error);
    }
  }

  return updatedCount;
}
