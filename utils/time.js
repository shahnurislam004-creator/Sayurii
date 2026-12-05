const UNITS = { s: 1000, m: 60_000, h: 3_600_000, d: 86_400_000, w: 604_800_000 };
const MAX_TIMEOUT = 28 * UNITS.d; // Discord's limit

/** "30m", "2h", "1d", "1w" -> milliseconds (or null if invalid). */
function parseDuration(input) {
  const match = /^(\d+)\s*([smhdw])$/i.exec(input.trim());
  if (!match) return null;
  return Number(match[1]) * UNITS[match[2].toLowerCase()];
}

/** milliseconds -> "1d 2h 5m" */
function formatDuration(ms) {
  const parts = [];
  for (const [label, size] of [['d', UNITS.d], ['h', UNITS.h], ['m', UNITS.m], ['s', UNITS.s]]) {
    if (ms >= size) {
      const n = Math.floor(ms / size);
      parts.push(`${n}${label}`);
      ms -= n * size;
    }
  }
  return parts.join(' ') || '0s';
}

module.exports = { parseDuration, formatDuration, MAX_TIMEOUT };
