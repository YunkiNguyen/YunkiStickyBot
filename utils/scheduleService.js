import { PermissionFlagsBits } from "discord.js";
import { buildContainerPayload } from "./componentsV2.js";
import { getPanel } from "./panelStore.js";
import {
  getSchedule,
  loadSchedules,
  removeSchedule
} from "./scheduleStore.js";

const MAX_TIMEOUT_MS = 2_147_483_647;
const timers = new Map();
const executing = new Set();

export function clearScheduleTimer(id) {
  const timer = timers.get(id);
  if (timer) {
    clearTimeout(timer);
    timers.delete(id);
  }
}

export function clearAllScheduleTimers() {
  for (const timer of timers.values()) {
    clearTimeout(timer);
  }
  timers.clear();
}

export async function dispatchScheduledMessage(client, id) {
  if (executing.has(id)) return false;
  const item = getSchedule(id);
  if (!item) return false;

  if (Number(item.sendAt) > Date.now()) {
    scheduleDispatch(client, id, item.sendAt);
    return false;
  }

  executing.add(id);
  try {
    const channel = await client.channels.fetch(item.channelId).catch(() => null);
    if (!channel || !channel.isTextBased()) {
      removeSchedule(id);
      clearScheduleTimer(id);
      return false;
    }

    const me = channel.guild?.members?.me;
    const perms = me ? channel.permissionsFor(me) : null;
    const sendPerm = channel.isThread?.()
      ? PermissionFlagsBits.SendMessagesInThreads
      : PermissionFlagsBits.SendMessages;

    if (!perms?.has([PermissionFlagsBits.ViewChannel, sendPerm])) {
      removeSchedule(id);
      clearScheduleTimer(id);
      return false;
    }

    let spec = item.spec;
    let panelId = "schedule";

    if (item.panelId) {
      const panel = getPanel(item.guildId, item.panelId);
      if (panel) {
        spec = panel;
        panelId = panel.id;
      }
    }

    if (!spec) {
      removeSchedule(id);
      clearScheduleTimer(id);
      return false;
    }

    const payload = buildContainerPayload(spec, {
      guildId: item.guildId,
      panelId,
      allowPing: Boolean(item.allowPing)
    });

    await channel.send(payload);
    removeSchedule(id);
    clearScheduleTimer(id);
    console.log(`SCHEDULE SENT: ${id} -> #${channel.name || item.channelId}`);
    return true;
  } catch (error) {
    console.error(`[SCHEDULE ERROR] ${id}:`, error);
    removeSchedule(id);
    clearScheduleTimer(id);
    return false;
  } finally {
    executing.delete(id);
  }
}

export function scheduleDispatch(client, id, sendAt) {
  clearScheduleTimer(id);

  const remaining = Number(sendAt) - Date.now();
  if (!Number.isFinite(remaining)) return;

  if (remaining <= 0) {
    dispatchScheduledMessage(client, id).catch(() => {});
    return;
  }

  const timer = setTimeout(() => {
    timers.delete(id);
    scheduleDispatch(client, id, sendAt);
  }, Math.min(remaining, MAX_TIMEOUT_MS));

  timer.unref?.();
  timers.set(id, timer);
}

export async function resumeSchedules(client) {
  try {
    const entries = Object.entries(loadSchedules());
    console.log(`CHECKING SCHEDULES: ${entries.length}`);

    for (const [id, item] of entries) {
      if (!item || item.sent) continue;
      scheduleDispatch(client, id, item.sendAt);
    }
  } catch (error) {
    console.error("FAILED TO RESUME SCHEDULES", error);
  }
}
