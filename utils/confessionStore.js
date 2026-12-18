import { dataFile, readJsonObject, writeJsonObject } from "./jsonStore.js";

const FILE = dataFile("confessions.json");

export function loadConfessions() {
  return readJsonObject(FILE, "CONFESSION STORE");
}

export function saveConfessions(data) {
  writeJsonObject(FILE, data);
}

export function getConfessionConfig(guildId) {
  if (!guildId) return { enabled: false, channelId: null, logChannelId: null, counter: 0, entries: {} };
  const data = loadConfessions();
  const g = data[guildId];
  if (!g || typeof g !== "object") {
    return { enabled: false, channelId: null, logChannelId: null, counter: 0, entries: {} };
  }
  return {
    enabled: Boolean(g.enabled),
    channelId: g.channelId || null,
    logChannelId: g.logChannelId || null,
    counter: Number(g.counter) || 0,
    entries: g.entries && typeof g.entries === "object" ? g.entries : {}
  };
}

export function setConfessionConfig(guildId, patch) {
  if (!guildId) throw new Error("Thiếu Guild ID.");
  const data = loadConfessions();
  const current = getConfessionConfig(guildId);
  data[guildId] = {
    ...current,
    ...patch,
    updatedAt: Date.now()
  };
  saveConfessions(data);
  return data[guildId];
}

export function addConfessionEntry(guildId, { authorId, messageId, topic }) {
  const data = loadConfessions();
  const current = getConfessionConfig(guildId);
  const nextNumber = current.counter + 1;

  const entries = { ...current.entries };
  // Giữ tối đa 200 entry gần nhất trong JSON để file không phình to
  const keys = Object.keys(entries);
  if (keys.length >= 200) {
    keys.sort((a, b) => Number(a) - Number(b));
    for (const oldKey of keys.slice(0, keys.length - 199)) {
      delete entries[oldKey];
    }
  }

  entries[String(nextNumber)] = {
    number: nextNumber,
    authorId,
    messageId,
    topic: topic || null,
    likes: [],
    createdAt: Date.now()
  };

  data[guildId] = {
    ...current,
    counter: nextNumber,
    entries,
    updatedAt: Date.now()
  };
  saveConfessions(data);
  return entries[String(nextNumber)];
}

export function toggleConfessionLike(guildId, number, userId) {
  const data = loadConfessions();
  const current = getConfessionConfig(guildId);
  const key = String(number);
  const entry = current.entries[key];
  if (!entry) return null;

  const likes = Array.isArray(entry.likes) ? [...entry.likes] : [];
  const idx = likes.indexOf(userId);
  let liked;
  if (idx >= 0) {
    likes.splice(idx, 1);
    liked = false;
  } else {
    likes.push(userId);
    liked = true;
  }

  current.entries[key] = { ...entry, likes };
  data[guildId] = current;
  saveConfessions(data);
  return { liked, count: likes.length, entry: current.entries[key] };
}
