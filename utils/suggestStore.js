import { dataFile, readJsonObject, writeJsonObject } from "./jsonStore.js";

const FILE = dataFile("suggestions.json");

export function loadSuggestions() {
  return readJsonObject(FILE, "SUGGEST STORE");
}

export function saveSuggestions(data) {
  writeJsonObject(FILE, data);
}

export function getSuggestConfig(guildId) {
  if (!guildId) return { enabled: false, channelId: null, counter: 0, entries: {} };
  const data = loadSuggestions();
  const g = data[guildId];
  if (!g || typeof g !== "object") {
    return { enabled: false, channelId: null, counter: 0, entries: {} };
  }
  return {
    enabled: Boolean(g.enabled),
    channelId: g.channelId || null,
    counter: Number(g.counter) || 0,
    entries: g.entries && typeof g.entries === "object" ? g.entries : {}
  };
}

export function setSuggestConfig(guildId, patch) {
  if (!guildId) throw new Error("Thiếu Guild ID.");
  const data = loadSuggestions();
  const current = getSuggestConfig(guildId);
  data[guildId] = {
    ...current,
    ...patch,
    updatedAt: Date.now()
  };
  saveSuggestions(data);
  return data[guildId];
}

export function addSuggestionEntry(guildId, { authorId, messageId, title, content }) {
  const data = loadSuggestions();
  const current = getSuggestConfig(guildId);
  const number = current.counter + 1;

  const entries = { ...current.entries };
  const keys = Object.keys(entries);
  if (keys.length >= 250) {
    keys.sort((a, b) => Number(a) - Number(b));
    for (const oldKey of keys.slice(0, keys.length - 249)) {
      delete entries[oldKey];
    }
  }

  entries[String(number)] = {
    number,
    authorId,
    messageId,
    title,
    content,
    status: "pending",
    upvotes: [],
    downvotes: [],
    reviewedBy: null,
    createdAt: Date.now()
  };

  data[guildId] = {
    ...current,
    counter: number,
    entries,
    updatedAt: Date.now()
  };
  saveSuggestions(data);
  return entries[String(number)];
}

export function getSuggestionEntry(guildId, number) {
  const cfg = getSuggestConfig(guildId);
  return cfg.entries[String(number)] || null;
}

export function voteSuggestion(guildId, number, userId, voteType) {
  const data = loadSuggestions();
  const current = getSuggestConfig(guildId);
  const key = String(number);
  const entry = current.entries[key];
  if (!entry) return null;

  const up = new Set(Array.isArray(entry.upvotes) ? entry.upvotes : []);
  const down = new Set(Array.isArray(entry.downvotes) ? entry.downvotes : []);

  let action;
  if (voteType === "up") {
    if (up.has(userId)) {
      up.delete(userId);
      action = "removed";
    } else {
      up.add(userId);
      down.delete(userId);
      action = "up";
    }
  } else {
    if (down.has(userId)) {
      down.delete(userId);
      action = "removed";
    } else {
      down.add(userId);
      up.delete(userId);
      action = "down";
    }
  }

  current.entries[key] = {
    ...entry,
    upvotes: [...up],
    downvotes: [...down]
  };
  data[guildId] = current;
  saveSuggestions(data);

  return {
    action,
    upCount: up.size,
    downCount: down.size,
    entry: current.entries[key]
  };
}

export function setSuggestionStatus(guildId, number, status, reviewerId) {
  const data = loadSuggestions();
  const current = getSuggestConfig(guildId);
  const key = String(number);
  const entry = current.entries[key];
  if (!entry) return null;

  current.entries[key] = {
    ...entry,
    status,
    reviewedBy: reviewerId || null,
    reviewedAt: Date.now()
  };
  data[guildId] = current;
  saveSuggestions(data);
  return current.entries[key];
}
