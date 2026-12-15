import { dataFile, readJsonObject, writeJsonObject } from "./jsonStore.js";

const FILE = dataFile("stickies.json");

export function loadStickies() {
  return readJsonObject(FILE, "STICKY STORE");
}

export function saveStickies(data) {
  writeJsonObject(FILE, data);
}

export function getSticky(channelId) {
  if (!channelId) return null;
  const data = loadStickies();
  return Object.hasOwn(data, channelId) ? data[channelId] : null;
}

export function setSticky(channelId, stickyData) {
  if (!channelId) throw new Error("Thiếu Channel ID.");
  const data = loadStickies();
  data[channelId] = {
    ...stickyData,
    channelId,
    updatedAt: Date.now()
  };
  saveStickies(data);
  return data[channelId];
}

export function removeSticky(channelId) {
  if (!channelId) return false;
  const data = loadStickies();
  if (!Object.hasOwn(data, channelId)) return false;

  delete data[channelId];
  saveStickies(data);
  return true;
}

export function listGuildStickies(guildId) {
  if (!guildId) return [];
  const data = loadStickies();
  return Object.values(data).filter(item => item && item.guildId === guildId);
}
