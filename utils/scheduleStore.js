import { dataFile, readJsonObject, writeJsonObject } from "./jsonStore.js";

const FILE = dataFile("schedules.json");

export function loadSchedules() {
  return readJsonObject(FILE, "SCHEDULE STORE");
}

export function saveSchedules(data) {
  writeJsonObject(FILE, data);
}

export function getSchedule(id) {
  if (!id) return null;
  const data = loadSchedules();
  return Object.hasOwn(data, id) ? data[id] : null;
}

export function setSchedule(id, item) {
  if (!id) throw new Error("Thiếu Schedule ID.");
  const data = loadSchedules();
  data[id] = {
    ...item,
    id,
    updatedAt: Date.now()
  };
  saveSchedules(data);
  return data[id];
}

export function removeSchedule(id) {
  if (!id) return false;
  const data = loadSchedules();
  if (!Object.hasOwn(data, id)) return false;

  delete data[id];
  saveSchedules(data);
  return true;
}

export function listGuildSchedules(guildId) {
  if (!guildId) return [];
  return Object.values(loadSchedules())
    .filter(item => item && item.guildId === guildId && !item.sent)
    .sort((a, b) => (a.sendAt ?? 0) - (b.sendAt ?? 0));
}
