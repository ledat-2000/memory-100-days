import { LETTER_CONTENT, LETTER_SENTENCES } from "./content/letter.js";

const LETTER_CAMERAS = ["pushIn", "tiltUp", "panRight", "pullOut", "gentleRotate", "panLeft", "dollyZoom"];

export const LETTER_SCREENS = LETTER_SENTENCES.map((item, idx) => ({
  id: `letter_${idx + 1}`,
  kind: "letter_sentence",
  sentenceIndex: idx,
  totalSentences: LETTER_SENTENCES.length,
  sentence: item,
  index: 10 + idx,
  theme: "theme-wine",
  gradeClass: "grade-wine",
  cameraMotion: LETTER_CAMERAS[idx % LETTER_CAMERAS.length],
  transitionOut: idx === LETTER_SENTENCES.length - 1 ? "heart_iris" : "dust_dissolve",
  // Tight, single-read cinema pacing summing exactly 34,500ms
  durationMs: item.durationMs,
  dayStart: 100,
  dayEnd: 100,
  dayLabel: "100",
  preloadIds: [item.bgId, LETTER_SENTENCES[idx + 1]?.bgId || "p18"].filter(Boolean),
}));

// Sum of timed screens (day1 through love_you) == EXACTLY 100,000 ms === audio/bgm.m4a duration (100.0s)!
export const STORY_SCREENS = [
  {
    id: "day1",
    index: 1,
    theme: "theme-noir",
    gradeClass: "grade-noir",
    cameraMotion: "pushIn",
    transitionOut: "flash_leak",
    durationMs: 5200,
    dayStart: 1,
    dayEnd: 12,
    preloadIds: ["p23", "p11", "p13"],
  },
  {
    id: "sep_beach",
    index: 2,
    theme: "theme-sea",
    gradeClass: "grade-sep",
    cameraMotion: "panRight",
    transitionOut: "whip_pan",
    durationMs: 5400,
    dayStart: 13,
    dayEnd: 20,
    preloadIds: ["p11", "p13", "p12"],
  },
  {
    id: "sep_hug",
    index: 3,
    theme: "theme-sea",
    gradeClass: "grade-sep",
    cameraMotion: "pullOut",
    transitionOut: "iris_circle",
    durationMs: 4800,
    dayStart: 21,
    dayEnd: 32,
    preloadIds: ["p12", "p17", "p18", "p20", "p26"],
  },
  {
    id: "oct_sunset",
    index: 4,
    theme: "theme-sunset",
    gradeClass: "grade-oct",
    cameraMotion: "dollyZoom",
    transitionOut: "film_burn",
    durationMs: 11400, // 4 sunset & lighthouse photos (~2.85s each double-exposed)
    dayStart: 33,
    dayEnd: 55,
    preloadIds: ["p17", "p18", "p20", "p26", "p05", "p06"],
  },
  {
    id: "nov_photobooth",
    index: 5,
    theme: "theme-night",
    gradeClass: "grade-nov",
    cameraMotion: "gentleRotate",
    transitionOut: "paper_tear",
    durationMs: 5600,
    dayStart: 56,
    dayEnd: 67,
    preloadIds: ["p05", "p06", "p08", "p09"],
  },
  {
    id: "meal_video",
    index: 6,
    theme: "theme-night",
    gradeClass: "grade-nov",
    cameraMotion: "tiltUp",
    transitionOut: "ink_bleed",
    durationMs: 5200,
    dayStart: 68,
    dayEnd: 71,
    preloadIds: ["p22", "p07", "p27", "p28"],
  },
  {
    id: "tamsui_mountain",
    index: 7,
    theme: "theme-night",
    gradeClass: "grade-nov",
    cameraMotion: "panLeft",
    transitionOut: "blossom_drift",
    durationMs: 6700, // Double-exp Tamsui mountain (3.5s) + self-dev 11.28 polaroid (3.2s)
    dayStart: 72,
    dayEnd: 95,
    preloadIds: ["p22", "p07", "p27", "p28"],
  },
  {
    id: "dec_moment",
    index: 8,
    theme: "theme-blossom",
    gradeClass: "grade-blossom",
    cameraMotion: "pushIn",
    transitionOut: "dive_sky",
    durationMs: 7200, // Day 96 pink blossom dual moment (p27 3.6s -> p28 3.6s)
    dayStart: 96,
    dayEnd: 98,
    preloadIds: ["p27", "p28", "p16"],
  },
  {
    id: "climax_100",
    index: 9,
    theme: "theme-climax",
    gradeClass: "grade-climax",
    cameraMotion: "pullOut",
    transitionOut: "dust_dissolve",
    durationMs: 7500, // 27 photos swirl to heart + giant 100 shimmer + parallax lanterns
    dayStart: 98,
    dayEnd: 100,
    preloadIds: [LETTER_SENTENCES[0].bgId, LETTER_SENTENCES[1].bgId],
  },
  ...LETTER_SCREENS,
  {
    id: "love_you",
    index: 10 + LETTER_SCREENS.length,
    theme: "theme-wine",
    gradeClass: "grade-wine",
    cameraMotion: "dollyZoom",
    transitionOut: "soft_bloom",
    durationMs: 6500, // Resolves cleanly at t = 100.00s as audio fade-out completes
    dayStart: 100,
    dayEnd: 100,
    preloadIds: ["p18", "p16", "p27", "p28"],
  },
  {
    id: "finale_save",
    index: 11 + LETTER_SCREENS.length,
    theme: "theme-wine",
    gradeClass: "grade-wine",
    cameraMotion: "gentleRotate",
    transitionOut: "soft_bloom",
    durationMs: null,
    dayStart: 100,
    dayEnd: 100,
    preloadIds: [],
  },
];

export const TOTAL_STORY_TIMED_MS = STORY_SCREENS.reduce(
  (acc, scr) => acc + (typeof scr.durationMs === "number" ? scr.durationMs : 0),
  0
);

export { LETTER_CONTENT };
