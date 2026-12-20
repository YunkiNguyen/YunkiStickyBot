import { dataFile, readJsonObject, writeJsonObject } from "./jsonStore.js";

const FILE = dataFile("afk.json");

export function loadAfk() {
  return readJsonObject(FILE, "AFK STORE");
}

export function saveAfk(data) {
  writeJsonObject(FILE, data);
}

export function getAfk(guildId, userId) {
  if (!guildId || !userId) return null;
  const data = loadAfk();
  const g = data[guildId];
  return g && typeof g === "object" && Object.hasOwn(g, userId) ? g[userId] : null;
}

export function setAfk(guildId, userId, reason = "Đang bận") {
  if (!guildId || !userId) throw new Error("Thiếu Guild ID hoặc User ID.");
  const data = loadAfk();
  if (!data[guildId] || typeof data[guildId] !== "object") {
    data[guildId] = {};
  }
  data[guildId][userId] = {
    reason: String(reason || "Đang bận").slice(0, 200),
    since: Date.now()
  };
  saveAfk(data);
  return data[guildId][userId];
}

export function clearAfk(guildId, userId) {
  if (!guildId || !userId) return null;
  const data = loadAfk();
  const g = data[guildId];
  if (!g || typeof g !== "object" || !Object.hasOwn(g, userId)) return null;

  const entry = g[userId];
  delete g[userId];
  if (Object.keys(g).length === 0) {
    delete data[guildId];
  }
  saveAfk(data);
  return entry;
}

export async function handleAfkMessageCreate(message, client) {
  if (!message?.guildId || !message?.author || message.author.bot) return;

  // 1. Nếu người gửi đang AFK -> gỡ trạng thái AFK (bỏ qua nếu vừa bật trong vòng 3 giây)
  const selfAfk = getAfk(message.guildId, message.author.id);
  if (selfAfk && Date.now() - Number(selfAfk.since) > 3_000) {
    clearAfk(message.guildId, message.author.id);
    const replyMsg = await message
      .reply({
        content: `👋 Chào mừng **${message.author.username}** quay lại! Đã tắt trạng thái AFK.`,
        allowedMentions: { repliedUser: false }
      })
      .catch(() => null);

    if (replyMsg) {
      const t = setTimeout(() => {
        replyMsg.delete().catch(() => {});
      }, 6_000);
      t.unref?.();
    }
  }

  // 2. Nếu tin nhắn tag người đang AFK -> nhắc nhẹ
  const mentioned = message.mentions?.users;
  if (!mentioned || mentioned.size === 0) return;

  const notices = [];
  for (const user of mentioned.values()) {
    if (user.id === message.author.id || user.id === client.user?.id || user.bot) continue;
    const entry = getAfk(message.guildId, user.id);
    if (!entry) continue;
    const ts = Math.floor(Number(entry.since) / 1000);
    notices.push(`💤 **${user.username}** đang AFK (<t:${ts}:R>): ${entry.reason}`);
    if (notices.length >= 3) break;
  }

  if (notices.length > 0) {
    const infoMsg = await message
      .reply({
        content: notices.join("\n"),
        allowedMentions: { parse: [], repliedUser: false }
      })
      .catch(() => null);

    if (infoMsg) {
      const t = setTimeout(() => {
        infoMsg.delete().catch(() => {});
      }, 8_000);
      t.unref?.();
    }
  }
}
