import fs from "fs";
import path from "path";
import { pathToFileURL } from "url";

/**
 * Duyệt đệ quy thư mục commands/ và nạp toàn bộ file lệnh hợp lệ (*.js, bỏ qua _*).
 * Dùng chung cho cả bot runtime (index.js) và deploy-commands.js.
 */
export async function collectCommandModules(directory) {
  const loaded = [];
  if (!fs.existsSync(directory)) return loaded;

  const entries = fs.readdirSync(directory, { withFileTypes: true });
  entries.sort((a, b) => a.name.localeCompare(b.name));

  for (const entry of entries) {
    const fullPath = path.join(directory, entry.name);

    if (entry.isDirectory()) {
      const nested = await collectCommandModules(fullPath);
      loaded.push(...nested);
      continue;
    }

    if (!entry.name.endsWith(".js") || entry.name.startsWith("_")) {
      continue;
    }

    const commandModule = await import(pathToFileURL(fullPath).href);
    const command = commandModule.default;
    loaded.push({ fullPath, command });
  }

  return loaded;
}
