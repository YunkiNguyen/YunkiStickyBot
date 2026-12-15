import { dataFile, readJsonObject, writeJsonObject } from "./jsonStore.js";

const FILE = dataFile("panels.json");
const PANEL_ID_REGEX = /^[a-z0-9_-]{1,32}$/;

export function normalizePanelId(raw) {
  if (!raw || typeof raw !== "string") return "";
  return raw
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "-")
    .replace(/[^a-z0-9_-]/g, "")
    .slice(0, 32);
}

export function isValidPanelId(id) {
  return typeof id === "string" && PANEL_ID_REGEX.test(id);
}

export function loadPanels() {
  return readJsonObject(FILE, "PANEL STORE");
}

export function savePanels(data) {
  writeJsonObject(FILE, data);
}

export function getGuildPanels(guildId) {
  if (!guildId) return {};
  const data = loadPanels();
  const guildData = data[guildId];
  return guildData && typeof guildData === "object" ? guildData : {};
}

export function getPanel(guildId, panelId) {
  if (!guildId || !panelId) return null;
  const guildPanels = getGuildPanels(guildId);
  return Object.hasOwn(guildPanels, panelId) ? guildPanels[panelId] : null;
}

export function savePanel(guildId, panelId, panelData) {
  if (!guildId) throw new Error("Thiếu Guild ID.");
  if (!isValidPanelId(panelId)) {
    throw new Error("Panel ID chỉ gồm chữ thường, số, `-` hoặc `_` (1-32 ký tự).");
  }

  const data = loadPanels();
  if (!Object.hasOwn(data, guildId) || typeof data[guildId] !== "object") {
    data[guildId] = {};
  }

  data[guildId][panelId] = {
    ...panelData,
    id: panelId,
    guildId,
    updatedAt: Date.now()
  };

  savePanels(data);
  return data[guildId][panelId];
}

export function deletePanel(guildId, panelId) {
  if (!guildId || !panelId) return false;
  const data = loadPanels();
  const guildPanels = data[guildId];
  if (!guildPanels || !Object.hasOwn(guildPanels, panelId)) {
    return false;
  }

  delete guildPanels[panelId];
  if (Object.keys(guildPanels).length === 0) {
    delete data[guildId];
  }

  savePanels(data);
  return true;
}

export function listPanels(guildId) {
  return Object.values(getGuildPanels(guildId)).sort(
    (a, b) => (b.updatedAt ?? 0) - (a.updatedAt ?? 0)
  );
}
