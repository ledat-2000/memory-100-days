import { LETTER_CONTENT, LETTER_SENTENCES } from "./content/letter.js";

const LETTER_CAMERAS = ["pushIn", "tiltUp", "panRight", "pullOut", "gentleRotate", "panLeft", "dollyZoom"];

// Beat-locked Story screens matching audio/bgm.m4a (100.000s, beats.json)
const RAW_TIMED_SCREENS = [
  {
    id: "day1",
    index: 1,
    theme: "theme-noir",
    gradeClass: "grade-noir",
    cameraMotion: "pushIn",
    transitionOut: "flash_leak",
    durationMs: 5921, // 0.000s -> 5.921s (burst at 1.741s beat, out on 5.921s bass 0.55)
    beatCutsMs: [1741],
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
    durationMs: 4191, // 5.921s -> 10.112s
    beatCutsMs: [1393, 2798],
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
    durationMs: 4191, // 10.112s -> 14.303s
    beatCutsMs: [1393],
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
    durationMs: 11158, // 14.303s -> 25.461s (every 8 beats exact -> out on 25.461s bass 0.66)
    beatCutsMs: [0, 2775, 5562, 8360],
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
    durationMs: 5584, // 25.461s -> 31.045s (4 beats per frame -> out on 31.045s bass 0.71)
    beatCutsMs: [0, 1404, 2786, 4191],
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
    durationMs: 5584, // 31.045s -> 36.629s (v01 dinner -> beat swap at +2786ms = 33.831s bass 0.66 -> v02 soft-serve)
    beatCutsMs: [0, 2786],
    dayStart: 68,
    dayEnd: 74,
    preloadIds: ["p22", "p07", "p27", "p28"],
  },
  {
    id: "tamsui_mountain",
    index: 7,
    theme: "theme-night",
    gradeClass: "grade-nov",
    cameraMotion: "panLeft",
    transitionOut: "blossom_drift",
    durationMs: 5562, // 36.629s -> 42.191s (mountain -> beat swap +2787ms = 39.416s bass 0.64 -> p07)
    beatCutsMs: [0, 2787],
    dayStart: 75,
    dayEnd: 94,
    preloadIds: ["p22", "p07", "p27", "p28"],
  },
  {
    id: "dec_moment",
    index: 8,
    theme: "theme-blossom",
    gradeClass: "grade-blossom",
    cameraMotion: "pushIn",
    transitionOut: "prism_flip",
    durationMs: 5596, // 42.191s -> 47.787s (p27 -> beat swap +2809ms = 45.000s bass 0.67 -> p28)
    beatCutsMs: [0, 2809],
    dayStart: 95,
    dayEnd: 97,
    preloadIds: ["p27", "p28", "p29", "p30", "p31", "p32", "p33", "p34"],
  },
  {
    id: "harbor_dec",
    index: 9,
    theme: "theme-sea",
    gradeClass: "grade-harbor",
    cameraMotion: "panRight",
    transitionOut: "dive_sky",
    durationMs: 8394, // 47.787s -> 56.181s (p29 hero -> chorus bass 0.81 drop at +2798ms cascades p30..p34 on beats!)
    beatCutsMs: [0, 2798, 3831, 4876, 5932, 6977],
    dayStart: 97,
    dayEnd: 99,
    preloadIds: ["p29", "p30", "p31", "p32", "p33", "p34", "p16"],
  },
  {
    id: "climax_100",
    index: 10,
    theme: "theme-climax",
    gradeClass: "grade-climax",
    cameraMotion: "pullOut",
    transitionOut: "dust_dissolve",
    durationMs: 6942, // 56.181s -> 63.123s (33 photos swirl -> 100 + lanterns ignite at +2763ms = 58.944s bass 0.74!)
    beatCutsMs: [0, 2763],
    dayStart: 99,
    dayEnd: 100,
    preloadIds: [LETTER_SENTENCES[0].bgId, LETTER_SENTENCES[1].bgId],
  },
  ...LETTER_SENTENCES.map((item, idx) => ({
    id: `letter_${idx + 1}`,
    kind: "letter_sentence",
    sentenceIndex: idx,
    totalSentences: LETTER_SENTENCES.length,
    sentence: item,
    index: 11 + idx,
    theme: "theme-wine",
    gradeClass: "grade-wine",
    cameraMotion: LETTER_CAMERAS[idx % LETTER_CAMERAS.length],
    transitionOut: idx === LETTER_SENTENCES.length - 1 ? "heart_iris" : "dust_dissolve",
    durationMs: item.durationMs,
    dayStart: 100,
    dayEnd: 100,
    dayLabel: "100",
    preloadIds: [item.bgId, LETTER_SENTENCES[idx + 1]?.bgId || "p18"].filter(Boolean),
  })),
  {
    id: "love_you",
    index: 11 + LETTER_SENTENCES.length,
    theme: "theme-wine",
    gradeClass: "grade-wine",
    cameraMotion: "dollyZoom",
    transitionOut: "soft_bloom",
    durationMs: 4775, // 95.225s -> 100.000s (resolves cleanly on audio fade-out!)
    dayStart: 100,
    dayEnd: 100,
    preloadIds: ["p18", "p16", "p27", "p29"],
  },
];

// Compute exact startMs / endMs cumulative timeline (verifiably sums 100,000 ms)
let cursorMs = 0;
const TIMED_SCREENS_WITH_CLOCK = RAW_TIMED_SCREENS.map((scr) => {
  const startMs = cursorMs;
  cursorMs += scr.durationMs;
  return { ...scr, startMs, endMs: cursorMs };
});

export const LETTER_SCREENS = TIMED_SCREENS_WITH_CLOCK.filter((s) => s.kind === "letter_sentence");

export const STORY_SCREENS = [
  ...TIMED_SCREENS_WITH_CLOCK,
  {
    id: "finale_save",
    index: 12 + LETTER_SENTENCES.length,
    theme: "theme-wine",
    gradeClass: "grade-wine",
    cameraMotion: "gentleRotate",
    transitionOut: "soft_bloom",
    durationMs: null,
    startMs: cursorMs,
    endMs: cursorMs,
    dayStart: 100,
    dayEnd: 100,
    preloadIds: [],
  },
];

export const TOTAL_STORY_TIMED_MS = TIMED_SCREENS_WITH_CLOCK.reduce((acc, s) => acc + s.durationMs, 0);

export { LETTER_CONTENT };
