/**
 * Pure UTC ISO date helpers (YYYY-MM-DD) — immune to local timezone / DST drift.
 */

const DAY_MS = 86_400_000;

export function parseIsoDate(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) throw new Error(`Invalid ISO date: ${iso}`);
  return Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
}

export function formatIsoDate(utcMs) {
  const d = new Date(utcMs);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function addDays(iso, delta) {
  return formatIsoDate(parseIsoDate(iso) + delta * DAY_MS);
}

export function diffDays(fromIso, toIso) {
  return Math.round((parseIsoDate(toIso) - parseIsoDate(fromIso)) / DAY_MS);
}

export function listDatesInclusive(startIso, endIso) {
  const count = diffDays(startIso, endIso);
  if (count < 0) return [];
  const out = [];
  const startMs = parseIsoDate(startIso);
  for (let i = 0; i <= count; i++) {
    out.push(formatIsoDate(startMs + i * DAY_MS));
  }
  return out;
}
