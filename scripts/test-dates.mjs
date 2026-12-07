import assert from "node:assert/strict";
import {
  ANNIVERSARY_DATE,
  DATE_RANGE_DOT,
  START_DATE,
  TOTAL_MILESTONE_DAYS,
  addDaysIso,
  getTaipeiDayNumber,
  toTaipeiIsoDate,
} from "../src/dates.js";

// 1. Core milestone constants check
assert.equal(START_DATE, "2026-09-09");
assert.equal(ANNIVERSARY_DATE, "2026-12-18");
assert.equal(DATE_RANGE_DOT, "2026.09.09 — 2026.12.18");

// 2. Exact boundary specs requested by user:
// 2026-09-09 => 0, 2026-12-18 => 100 in Asia/Taipei
assert.equal(getTaipeiDayNumber("2026-09-09"), 0, "Start date must map to day 0");
assert.equal(
  getTaipeiDayNumber(new Date("2026-09-09T00:05:00+08:00")),
  0,
  "Taipei early morning of 2026-09-09 must be day 0"
);
assert.equal(getTaipeiDayNumber("2026-12-18"), TOTAL_MILESTONE_DAYS, "100-day date must equal 100");
assert.equal(
  getTaipeiDayNumber(new Date("2026-12-18T23:59:00+08:00")),
  100,
  "Late night 2026-12-18 Taipei must remain day 100"
);
assert.equal(
  toTaipeiIsoDate(new Date("2026-12-17T16:30:00Z")),
  "2026-12-18",
  "UTC+8 conversion crosses midnight to 2026-12-18"
);
assert.equal(
  getTaipeiDayNumber(new Date("2026-12-17T16:30:00Z")),
  100,
  "UTC instant corresponding to 2026-12-18 00:30 Taipei must yield 100"
);

// 3. Filmstrip date -> frame index alignment verification
const expectedFrames = [
  [addDaysIso(START_DATE, 6), 6],
  ["2026-09-17", 8],
  ["2026-09-25", 16],
  ["2026-10-19", 40],
  ["2026-10-26", 47],
  ["2026-11-10", 62],
  ["2026-11-16", 68],
  ["2026-11-19", 71],
  ["2026-11-20", 72],
  ["2026-11-28", 80],
  [ANNIVERSARY_DATE, 100],
];

for (const [iso, expectedK] of expectedFrames) {
  assert.equal(getTaipeiDayNumber(iso), expectedK, `Frame mismatch for ${iso}`);
}

console.log("All Asia/Taipei 100-day counter & filmstrip date tests PASSED:", {
  start: START_DATE,
  startN: getTaipeiDayNumber(START_DATE),
  anniversary: ANNIVERSARY_DATE,
  anniversaryN: getTaipeiDayNumber(ANNIVERSARY_DATE),
  rangeLabel: DATE_RANGE_DOT,
  filmFramesVerified: expectedFrames.length,
});
