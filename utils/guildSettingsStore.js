import { dataFile, readJsonObject, writeJsonObject } from "./jsonStore.js";

const FILE = dataFile("guildSettings.json");

export function loadGuildSettings() {
  return readJsonObject(FILE, "GUILD SETTINGS");
}

export function getGuildSettings(guildId) {
  if (!guildId) return {};
  const data = loadGuildSettings();
  const entry = data[guildId];
  return entry && typeof entry === "object" ? entry : {};
}

export function updateGuildSettings(guildId, patch) {
  if (!guildId) throw new Error("Thiếu Guild ID.");
  const data = loadGuildSettings();
  const current =
    data[guildId] && typeof data[guildId] === "object" ? data[guildId] : {};

  data[guildId] = {
    ...current,
    ...patch,
    updatedAt: Date.now()
  };

  writeJsonObject(FILE, data);
  return data[guildId];
}

export function getModLogChannelId(guildId) {
  return getGuildSettings(guildId).modLogChannelId || null;
}

export function setModLogChannelId(guildId, channelId) {
  return updateGuildSettings(guildId, { modLogChannelId: channelId || null });
}
