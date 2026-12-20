import { dataFile, readJsonObject, writeJsonObject } from "./jsonStore.js";

const FILE = dataFile("tickets.json");

export function loadTickets() {
  return readJsonObject(FILE, "TICKET STORE");
}

export function saveTickets(data) {
  writeJsonObject(FILE, data);
}

export function getTicketConfig(guildId) {
  if (!guildId) {
    return {
      enabled: false,
      categoryId: null,
      staffRoleId: null,
      logChannelId: null,
      counter: 0,
      openTickets: {}
    };
  }
  const data = loadTickets();
  const g = data[guildId];
  if (!g || typeof g !== "object") {
    return {
      enabled: false,
      categoryId: null,
      staffRoleId: null,
      logChannelId: null,
      counter: 0,
      openTickets: {}
    };
  }
  return {
    enabled: Boolean(g.enabled),
    categoryId: g.categoryId || null,
    staffRoleId: g.staffRoleId || null,
    logChannelId: g.logChannelId || null,
    counter: Number(g.counter) || 0,
    openTickets: g.openTickets && typeof g.openTickets === "object" ? g.openTickets : {}
  };
}

export function setTicketConfig(guildId, patch) {
  if (!guildId) throw new Error("Thiếu Guild ID.");
  const data = loadTickets();
  const current = getTicketConfig(guildId);
  data[guildId] = {
    ...current,
    ...patch,
    updatedAt: Date.now()
  };
  saveTickets(data);
  return data[guildId];
}

export function getUserOpenTicket(guildId, userId) {
  const cfg = getTicketConfig(guildId);
  return Object.values(cfg.openTickets).find(t => t && t.ownerId === userId) || null;
}

export function getTicketByChannel(guildId, channelId) {
  const cfg = getTicketConfig(guildId);
  return cfg.openTickets[channelId] || null;
}

export function registerOpenTicket(guildId, { channelId, ownerId }) {
  const data = loadTickets();
  const current = getTicketConfig(guildId);
  const number = current.counter + 1;

  const entry = {
    number,
    channelId,
    ownerId,
    createdAt: Date.now()
  };

  data[guildId] = {
    ...current,
    counter: number,
    openTickets: {
      ...current.openTickets,
      [channelId]: entry
    },
    updatedAt: Date.now()
  };
  saveTickets(data);
  return entry;
}

export function removeOpenTicket(guildId, channelId) {
  const data = loadTickets();
  const current = getTicketConfig(guildId);
  const existing = current.openTickets[channelId];
  if (!existing) return null;

  const nextOpen = { ...current.openTickets };
  delete nextOpen[channelId];

  data[guildId] = {
    ...current,
    openTickets: nextOpen,
    updatedAt: Date.now()
  };
  saveTickets(data);
  return existing;
}
