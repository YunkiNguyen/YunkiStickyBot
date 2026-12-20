import fs from "fs";
import path from "path";
import { AttachmentBuilder, PermissionFlagsBits } from "discord.js";
import { dataFile, DATA_DIR, readJsonObject, writeJsonObject } from "./jsonStore.js";

const CONFIG_FILE = dataFile("backupConfig.json");
const CHECK_INTERVAL_MS = 15 * 60 * 1000;
const INITIAL_CHECK_DELAY_MS = 30_000;

export const ALLOWED_BACKUP_FILES = new Set([
  "warnings.json",
  "giveaways.json",
  "voice.json",
  "locks.json",
  "panels.json",
  "stickies.json",
  "schedules.json",
  "guildSettings.json",
  "confessions.json",
  "tickets.json",
  "suggestions.json",
  "afk.json"
]);

let startupTimer = null;
let loopTimer = null;
let runningBackup = false;

export function getBackupConfig() {
  const raw = readJsonObject(CONFIG_FILE, "BACKUP CONFIG");
  return {
    enabled: Boolean(raw.enabled),
    intervalMs: Math.max(60 * 60 * 1000, Number(raw.intervalMs) || 24 * 60 * 60 * 1000),
    channelId: raw.channelId || null,
    lastBackupAt: Number(raw.lastBackupAt) || 0
  };
}

export function setBackupConfig(patch) {
  const current = getBackupConfig();
  const next = {
    ...current,
    ...patch,
    updatedAt: Date.now()
  };
  writeJsonObject(CONFIG_FILE, next);
  return next;
}

export function createBackupBundle() {
  const files = {};

  if (fs.existsSync(DATA_DIR)) {
    const entries = fs.readdirSync(DATA_DIR).sort();
    for (const name of entries) {
      if (!ALLOWED_BACKUP_FILES.has(name)) continue;
      files[name] = readJsonObject(path.join(DATA_DIR, name), "BACKUP");
    }
  }

  return {
    exportedAt: new Date().toISOString(),
    fileCount: Object.keys(files).length,
    files
  };
}

export function buildBackupAttachment(bundle = createBackupBundle()) {
  const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
  const buffer = Buffer.from(JSON.stringify(bundle, null, 2), "utf8");
  return new AttachmentBuilder(buffer, {
    name: `yunki-backup-${stamp}.json`
  });
}

export function restoreBackupBundle(rawInput) {
  let parsed = rawInput;
  if (typeof rawInput === "string") {
    parsed = JSON.parse(rawInput);
  }

  if (!parsed || typeof parsed !== "object" || !parsed.files || typeof parsed.files !== "object") {
    throw new Error("File backup không hợp lệ (thiếu trường `files`).");
  }

  const restored = [];
  for (const [name, content] of Object.entries(parsed.files)) {
    if (!ALLOWED_BACKUP_FILES.has(name)) continue;
    if (!content || typeof content !== "object" || Array.isArray(content)) {
      throw new Error(`Dữ liệu của \`${name}\` không hợp lệ.`);
    }
    writeJsonObject(dataFile(name), content);
    restored.push(name);
  }

  if (restored.length === 0) {
    throw new Error("Không tìm thấy dữ liệu hợp lệ nào trong file backup.");
  }

  return {
    exportedAt: parsed.exportedAt || null,
    restored
  };
}

export async function runAutoBackupCheck(client) {
  if (runningBackup || !client?.isReady?.()) return false;

  const cfg = getBackupConfig();
  if (!cfg.enabled) return false;

  const elapsed = Date.now() - cfg.lastBackupAt;
  if (cfg.lastBackupAt > 0 && elapsed < cfg.intervalMs) {
    return false;
  }

  runningBackup = true;
  try {
    const bundle = createBackupBundle();
    if (bundle.fileCount === 0) return false;

    const attachment = buildBackupAttachment(bundle);
    const content = `💾 **Auto-Backup định kỳ** (${bundle.fileCount} file dữ liệu • ${bundle.exportedAt})`;

    let delivered = false;

    if (cfg.channelId) {
      const channel = await client.channels.fetch(cfg.channelId).catch(() => null);
      if (channel && channel.isTextBased()) {
        const me = channel.guild?.members?.me;
        const perms = me ? channel.permissionsFor(me) : null;
        const sendPerm = channel.isThread?.()
          ? PermissionFlagsBits.SendMessagesInThreads
          : PermissionFlagsBits.SendMessages;

        if (perms?.has([PermissionFlagsBits.ViewChannel, sendPerm, PermissionFlagsBits.AttachFiles])) {
          await channel.send({ content, files: [attachment] });
          delivered = true;
        }
      }
    }

    if (!delivered && process.env.BOT_OWNER_ID) {
      const owner = await client.users.fetch(process.env.BOT_OWNER_ID).catch(() => null);
      if (owner) {
        await owner.send({ content, files: [attachment] }).catch(() => {});
        delivered = true;
      }
    }

    if (delivered) {
      setBackupConfig({ lastBackupAt: Date.now() });
      console.log(`AUTO BACKUP COMPLETED: ${bundle.fileCount} file(s)`);
    }

    return delivered;
  } catch (error) {
    console.error("[AUTO BACKUP ERROR]", error);
    return false;
  } finally {
    runningBackup = false;
  }
}

export function stopAutoBackupLoop() {
  if (startupTimer) {
    clearTimeout(startupTimer);
    startupTimer = null;
  }
  if (loopTimer) {
    clearInterval(loopTimer);
    loopTimer = null;
  }
}

export function startAutoBackupLoop(client) {
  stopAutoBackupLoop();

  startupTimer = setTimeout(() => {
    startupTimer = null;
    runAutoBackupCheck(client).catch(() => {});
  }, INITIAL_CHECK_DELAY_MS);
  startupTimer.unref?.();

  loopTimer = setInterval(() => {
    runAutoBackupCheck(client).catch(() => {});
  }, CHECK_INTERVAL_MS);
  loopTimer.unref?.();
}
