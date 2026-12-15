const UNIT_MS = {
  s: 1000,
  m: 60 * 1000,
  h: 60 * 60 * 1000,
  d: 24 * 60 * 60 * 1000
};

// Hỗ trợ "90s", "10m", "1h", "7d" và dạng ghép như "1h30m".
export function parseDuration(value) {
  if (!value) return null;

  const text = String(value).trim().toLowerCase();
  if (!/^(\d+[smhd])+$/.test(text)) return null;

  let total = 0;
  for (const match of text.matchAll(/(\d+)([smhd])/g)) {
    total += Number(match[1]) * UNIT_MS[match[2]];
  }

  return Number.isSafeInteger(total) && total > 0 ? total : null;
}

/**
 * Định dạng thời gian hoạt động (giây) thành chuỗi ngắn gọn, vd: "2d 4h 12m 5s".
 */
export function formatUptime(totalSeconds) {
  let seconds = Math.max(0, Math.floor(Number(totalSeconds) || 0));
  const d = Math.floor(seconds / 86400);
  seconds %= 86400;
  const h = Math.floor(seconds / 3600);
  seconds %= 3600;
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;

  const parts = [];
  if (d) parts.push(`${d}d`);
  if (h) parts.push(`${h}h`);
  if (m) parts.push(`${m}m`);
  if (s || parts.length === 0) parts.push(`${s}s`);

  return parts.join(" ");
}
