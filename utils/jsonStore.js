import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Có thể trỏ DATA_DIR tới một thư mục bền (volume / persistent storage).
export const DATA_DIR = process.env.DATA_DIR
  ? path.resolve(process.env.DATA_DIR)
  : path.join(__dirname, "../data");

export function dataFile(name) {
  return path.join(DATA_DIR, name);
}

const storeCache = new Map();

export function clearJsonCache(file) {
  if (file) {
    storeCache.delete(path.resolve(file));
    return;
  }
  storeCache.clear();
}

/**
 * Đọc một file JSON có root là object (có cache RAM để tránh đọc đĩa lặp lại).
 * - File chưa có -> tạo mới "{}".
 * - File hỏng (JSON lỗi) -> đổi tên thành <file>.corrupt-<timestamp> để KHÔNG bị
 *   ghi đè mất dữ liệu ở lần lưu kế tiếp, rồi trả về {}.
 * - Lỗi đọc khác (quyền, I/O) -> ném lỗi, tránh ghi đè bằng dữ liệu rỗng.
 */
export function readJsonObject(file, label = "STORE") {
  const key = path.resolve(file);
  if (storeCache.has(key)) {
    return structuredClone(storeCache.get(key));
  }

  fs.mkdirSync(path.dirname(key), { recursive: true });

  if (!fs.existsSync(key)) {
    fs.writeFileSync(key, "{}", "utf8");
    storeCache.set(key, {});
    return {};
  }

  const raw = fs.readFileSync(key, "utf8").trim();
  if (!raw) {
    storeCache.set(key, {});
    return {};
  }

  try {
    const data = JSON.parse(raw);
    if (data && typeof data === "object" && !Array.isArray(data)) {
      storeCache.set(key, structuredClone(data));
      return data;
    }
    throw new Error("Root của JSON không phải object");
  } catch (error) {
    const backup = `${key}.corrupt-${Date.now()}`;
    console.error(`[${label}] File JSON hỏng, đã sao lưu sang: ${backup}`);
    console.error(error);

    try {
      fs.renameSync(key, backup);
    } catch (renameError) {
      console.error(`[${label}] Không thể sao lưu file hỏng:`, renameError);
    }

    return {};
  }
}

export function writeJsonObject(file, data) {
  const key = path.resolve(file);
  fs.mkdirSync(path.dirname(key), { recursive: true });

  const tempFile = `${key}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tempFile, JSON.stringify(data, null, 2), "utf8");
  fs.renameSync(tempFile, key);
  storeCache.set(key, structuredClone(data));
}
