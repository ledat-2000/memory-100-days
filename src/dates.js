export const START_DATE = "2026-09-09";
export const ANNIVERSARY_DATE = "2026-12-18";
export const TOTAL_MILESTONE_DAYS = 100;
export const TAIPEI_TIMEZONE = "Asia/Taipei";

const DAY_MS = 86_400_000;

function parseIsoUtcMidnight(isoDate) {
  const [y, m, d] = isoDate.split("-").map(Number);
  return Date.UTC(y, m - 1, d);
}

/**
 * Format YYYY-MM-DD as YYYY.MM.DD cleanly.
 */
export function formatDotDate(isoDate) {
  return String(isoDate).replace(/-/g, ".");
}

/**
 * Format YYYY-MM-DD as MM/DD (e.g. for compact 35mm film frames).
 */
export function formatShortMonthDay(isoDate) {
  const [, m, d] = String(isoDate).split("-");
  return `${m}/${d}`;
}

/**
 * Add integer days to a YYYY-MM-DD date string without local timezone drift.
 */
export function addDaysIso(isoDate, offsetDays) {
  const baseMs = parseIsoUtcMidnight(isoDate);
  const dt = new Date(baseMs + offsetDays * DAY_MS);
  const y = dt.getUTCFullYear();
  const m = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const d = String(dt.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/**
 * Compute Asia/Taipei calendar YYYY-MM-DD string from a Date, timestamp, or ISO string.
 */
export function toTaipeiIsoDate(input = new Date()) {
  if (typeof input === "string" && /^\d{4}-\d{2}-\d{2}$/.test(input.trim())) {
    return input.trim();
  }
  const dateObj = input instanceof Date ? input : new Date(input);
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: TAIPEI_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(dateObj);

  const lookup = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  return `${lookup.year}-${lookup.month}-${lookup.day}`;
}

/**
 * Compute day count N from START_DATE (2026-09-09 => 0, ANNIVERSARY_DATE 2026-12-18 => 100)
 * using Asia/Taipei local calendar date.
 */
export function getTaipeiDayNumber(dateInput = new Date()) {
  const targetIso = toTaipeiIsoDate(dateInput);
  return Math.round(
    (parseIsoUtcMidnight(targetIso) - parseIsoUtcMidnight(START_DATE)) / DAY_MS
  );
}

export const DATE_RANGE_DOT = `${formatDotDate(START_DATE)} — ${formatDotDate(ANNIVERSARY_DATE)}`;

/**
 * Compute bilingual live together status & optional countdown before 2026-12-18
 * strictly using Asia/Taipei calendar day.
 */
export function formatLiveTogetherStatus(dateInput = new Date()) {
  const n = Math.max(0, getTaipeiDayNumber(dateInput));
  const main = `今天是我們在一起的第 ${n} 天 · Hôm nay là ngày thứ ${n}`;
  let countdown = "";
  if (n < TOTAL_MILESTONE_DAYS) {
    const remain = TOTAL_MILESTONE_DAYS - n;
    countdown = `距離100天還有 ${remain} 天 · Còn ${remain} ngày nữa là tròn 100 ngày`;
  }
  return { days: n, main, countdown };
}
