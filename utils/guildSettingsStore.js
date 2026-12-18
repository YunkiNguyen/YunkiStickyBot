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

export const DEFAULT_AUTO_PUNISH_RULES = [
  { count: 3, action: "timeout", durationMinutes: 10 },
  { count: 5, action: "timeout", durationMinutes: 1440 }
];

export function getAutoPunishConfig(guildId) {
  const settings = getGuildSettings(guildId);
  const raw = settings.autoPunish;
  if (!raw || typeof raw !== "object") {
    return { enabled: false, rules: [] };
  }

  const rules = Array.isArray(raw.rules)
    ? raw.rules
        .filter(r => r && Number.isInteger(r.count) && r.count >= 1 && r.action)
        .sort((a, b) => a.count - b.count)
    : [];

  return {
    enabled: Boolean(raw.enabled),
    rules
  };
}

export function setAutoPunishConfig(guildId, config) {
  const rules = Array.isArray(config?.rules)
    ? [...config.rules]
        .filter(r => r && Number.isInteger(r.count) && r.count >= 1 && r.action)
        .sort((a, b) => a.count - b.count)
    : [];

  return updateGuildSettings(guildId, {
    autoPunish: {
      enabled: Boolean(config?.enabled),
      rules
    }
  });
}
