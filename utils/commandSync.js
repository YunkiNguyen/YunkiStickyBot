import crypto from "crypto";
import fs from "fs";
import path from "path";
import { REST, Routes } from "discord.js";
import config from "../config.js";
import { DATA_DIR } from "./jsonStore.js";

// Những lệnh dùng được trong DM với bot. Mọi lệnh khác chỉ dùng trong server.
export const DM_OK_COMMANDS = new Set(["ping", "status", "help", "config"]);

export function serializeCommandsForDeploy(commandsIterable) {
  const list = [];
  for (const command of commandsIterable) {
    if (!command?.data) continue;
    const json = command.data.toJSON();
    if (!DM_OK_COMMANDS.has(json.name)) {
      json.contexts = [0]; // 0 = Guild
    }
    list.push(json);
  }
  list.sort((a, b) => a.name.localeCompare(b.name));
  return list;
}

export function computeCommandsHash(serializedCommands) {
  return crypto
    .createHash("sha256")
    .update(JSON.stringify(serializedCommands))
    .digest("hex");
}

export async function clearAllGuildCommands(rest, botId) {
  const guilds = await rest.get(Routes.userGuilds());
  if (!Array.isArray(guilds)) return 0;

  let cleared = 0;
  for (const g of guilds) {
    console.log(`🧹 Đang xóa Guild Commands cũ của ${g.name || g.id} (${g.id})...`);
    await rest.put(Routes.applicationGuildCommands(botId, g.id), { body: [] });
    cleared++;
  }
  return cleared;
}

/**
 * Tự động đồng bộ Slash Commands lên Discord khi danh sách lệnh thay đổi (dựa trên SHA-256 hash)
 * và tự dọn Guild Commands cũ bị trùng một lần duy nhất.
 */
export async function syncCommandsIfNeeded({
  token,
  commandsIterable,
  force = false,
  clearAllGuilds = false
}) {
  if (!token || !config.botId) return { synced: false, reason: "missing_credentials" };

  const commands = serializeCommandsForDeploy(commandsIterable);
  const hash = computeCommandsHash(commands);
  const hashFile = path.join(DATA_DIR, ".commands-hash");
  const clearedMarker = path.join(DATA_DIR, ".guilds-cleared");

  const needsGuildClear =
    !config.guildId && (clearAllGuilds || !fs.existsSync(clearedMarker));

  const previousHash = fs.existsSync(hashFile)
    ? fs.readFileSync(hashFile, "utf8").trim()
    : "";

  if (!force && !needsGuildClear && previousHash === hash) {
    return { synced: false, reason: "unchanged", count: commands.length };
  }

  const rest = new REST({ version: "10" }).setToken(token);

  if (needsGuildClear) {
    await clearAllGuildCommands(rest, config.botId);
    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(clearedMarker, new Date().toISOString(), "utf8");
  }

  if (config.guildId) {
    await rest.put(
      Routes.applicationGuildCommands(config.botId, config.guildId),
      { body: commands }
    );
  } else {
    await rest.put(Routes.applicationCommands(config.botId), { body: commands });
  }

  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(hashFile, hash, "utf8");

  return { synced: true, count: commands.length, clearedGuilds: needsGuildClear };
}
