import {
  REST,
  Routes
} from "discord.js";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import config from "./config.js";
import { collectCommandModules } from "./utils/commandLoader.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const envFile = path.join(__dirname, ".env");
if (typeof process.loadEnvFile === "function" && fs.existsSync(envFile)) {
  try {
    process.loadEnvFile(envFile);
  } catch {}
}

const token = process.env.DISCORD_TOKEN;

if (!token) {
  console.error("❌ Thiếu DISCORD_TOKEN trong biến môi trường hoặc file .env.");
  process.exit(1);
}

if (!config.botId) {
  console.error("❌ Hãy điền botId trong config.js hoặc CLIENT_ID trong biến môi trường.");
  process.exit(1);
}

// Những lệnh dùng được trong DM với bot. Mọi lệnh khác chỉ dùng trong server
// (các lệnh đó đọc interaction.guild nên sẽ lỗi nếu gọi từ DM).
const DM_OK = new Set(["ping", "status", "help", "config"]);

const commands = [];
const loadedModules = await collectCommandModules(path.join(__dirname, "commands"));

for (const { fullPath, command } of loadedModules) {
  if (!command?.data) {
    console.warn(`⚠️ Bỏ qua file không phải command hợp lệ: ${fullPath}`);
    continue;
  }

  const json = command.data.toJSON();

  if (!DM_OK.has(json.name)) {
    json.contexts = [0]; // 0 = Guild
  }

  commands.push(json);
}

const rest = new REST({ version: "10" }).setToken(token);

console.log(`📦 Tổng số commands: ${commands.length}`);
console.log("🚀 Đang đăng ký Slash Commands...");

try {
  // Dọn lệnh cũ của một guild (ví dụ server test cũ) để không bị trùng lệnh
  // với Global Commands. Đặt CLEAR_GUILD_ID=<id> khi chạy deploy một lần.
  const clearGuildId = process.env.CLEAR_GUILD_ID;

  if (clearGuildId && clearGuildId !== config.guildId) {
    console.log(`🧹 Đang xóa Guild Commands cũ của ${clearGuildId}...`);
    await rest.put(
      Routes.applicationGuildCommands(config.botId, clearGuildId),
      { body: [] }
    );
  }

  if (config.guildId) {
    // Chế độ TEST: chỉ đăng ký cho một server.
    await rest.put(
      Routes.applicationGuildCommands(config.botId, config.guildId),
      { body: commands }
    );

    console.log(`✅ Đăng ký Guild Commands thành công (Guild ID: ${config.guildId}).`);
    console.log("⚠️ Các server khác sẽ KHÔNG có lệnh. Bỏ GUILD_ID để deploy Global.");

    // Chỉ xóa Global khi được yêu cầu rõ ràng (CLEAR_GLOBAL_COMMANDS=1).
    if (process.env.CLEAR_GLOBAL_COMMANDS === "1") {
      await rest.put(Routes.applicationCommands(config.botId), { body: [] });
      console.log("🧹 Đã xóa Global Commands.");
    }
  } else {
    if (process.env.CLEAR_ALL_GUILDS === "1") {
      const guilds = await rest.get(Routes.userGuilds());
      if (Array.isArray(guilds)) {
        for (const g of guilds) {
          console.log(`🧹 Đang xóa Guild Commands cũ của ${g.name || g.id} (${g.id})...`);
          await rest.put(
            Routes.applicationGuildCommands(config.botId, g.id),
            { body: [] }
          );
        }
      }
    }

    await rest.put(
      Routes.applicationCommands(config.botId),
      { body: commands }
    );

    console.log("✅ Đăng ký Global Commands thành công (mọi server).");
    console.log("ℹ️ Global Commands có thể mất vài phút để cập nhật.");
  }
} catch (error) {
  console.error("❌ Đăng ký command thất bại:", error);
  process.exit(1);
}
