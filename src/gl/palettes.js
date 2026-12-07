import * as THREE from "three";

/**
 * Single Unified Romantic Ballad Palette (NO blue, NO violet, NO neon):
 * - Deep burgundy-espresso backdrop: #1a0d10 -> #2b1418
 * - Warm cream gold glow: #ffe2b8
 * - Soft blush rose: #f4b6c2
 * - Champagne gold trim: #d9b26f
 */
export const BALLAD_COLORS = {
  bgDark: "#1a0d10",
  bgWarm: "#2b1418",
  creamGold: "#ffe2b8",
  blushPink: "#f4b6c2",
  champagne: "#d9b26f",
};

export const CHAPTER_PALETTES = {
  intro: {
    id: "intro",
    zh: "初見 · 第一天",
    vi: "Ngày đầu tiên",
    bgTop: "#241014",
    bgBot: "#15090b",
    light: "#ffe2b8",
    accent: "#d9b26f",
    particle: "#ffe2b8",
    bloomStrength: 0.34,
  },
  ch1: {
    id: "ch1",
    zh: "九月",
    vi: "Những ngày đầu bên nhau",
    bgTop: "#2b1418",
    bgBot: "#1a0d10",
    light: "#ffe2b8",
    accent: "#f4b6c2",
    particle: "#ffe2b8",
    bloomStrength: 0.36,
  },
  ch2: {
    id: "ch2",
    zh: "十月",
    vi: "Dây đèn ấm & hoàng hôn",
    bgTop: "#2d1619",
    bgBot: "#190c0e",
    light: "#ffe2b8",
    accent: "#d9b26f",
    particle: "#ffe2b8",
    bloomStrength: 0.38,
  },
  ch3: {
    id: "ch3",
    zh: "十一月的夜",
    vi: "Đêm ấm bên nhau",
    bgTop: "#211013",
    bgBot: "#14090b",
    light: "#ffe2b8",
    accent: "#d9b26f",
    particle: "#ffe2b8",
    bloomStrength: 0.35,
  },
  ch4_video: {
    id: "ch4_video",
    zh: "十一月十九",
    vi: "Bình yên thường ngày",
    bgTop: "#261215",
    bgBot: "#170a0d",
    light: "#ffe2b8",
    accent: "#f4b6c2",
    particle: "#ffe2b8",
    bloomStrength: 0.33,
  },
  ch5_best: {
    id: "ch5_best",
    zh: "最美的時刻",
    vi: "Khoảnh khắc đẹp nhất",
    bgTop: "#2b1418",
    bgBot: "#1a0d10",
    light: "#ffe2b8",
    accent: "#f4b6c2",
    particle: "#f4b6c2",
    bloomStrength: 0.34,
  },
  climax: {
    id: "climax",
    zh: "100 天快樂",
    vi: "Một trăm ngày yêu thương",
    bgTop: "#2b1318",
    bgBot: "#160a0d",
    light: "#ffe2b8",
    accent: "#d9b26f",
    particle: "#ffe2b8",
    bloomStrength: 0.4,
  },
  finale: {
    id: "finale",
    zh: "我們的記憶",
    vi: "Cảm ơn em đã đến",
    bgTop: "#220f13",
    bgBot: "#120709",
    light: "#ffe2b8",
    accent: "#f4b6c2",
    particle: "#ffe2b8",
    bloomStrength: 0.34,
  },
};

export function createPaletteBlender(initialKey = "intro") {
  const start = CHAPTER_PALETTES[initialKey] || CHAPTER_PALETTES.intro;
  const cur = {
    bgTop: new THREE.Color(start.bgTop),
    bgBot: new THREE.Color(start.bgBot),
    light: new THREE.Color(start.light),
    accent: new THREE.Color(start.accent),
    particle: new THREE.Color(start.particle),
    bloomStrength: start.bloomStrength,
  };
  let from = null;
  let targetKey = initialKey;
  let elapsed = 1;
  const BLEND_SEC = 1.4;

  function setTarget(key) {
    if (key === targetKey) return;
    targetKey = key;
    from = {
      bgTop: cur.bgTop.clone(),
      bgBot: cur.bgBot.clone(),
      light: cur.light.clone(),
      accent: cur.accent.clone(),
      particle: cur.particle.clone(),
      bloomStrength: cur.bloomStrength,
    };
    elapsed = 0;
  }

  const tmpTop = new THREE.Color();
  const tmpBot = new THREE.Color();
  const tmpLight = new THREE.Color();
  const tmpAccent = new THREE.Color();
  const tmpPart = new THREE.Color();

  function update(dt) {
    const dest = CHAPTER_PALETTES[targetKey] || CHAPTER_PALETTES.intro;
    if (!from || elapsed >= BLEND_SEC) {
      cur.bgTop.set(dest.bgTop);
      cur.bgBot.set(dest.bgBot);
      cur.light.set(dest.light);
      cur.accent.set(dest.accent);
      cur.particle.set(dest.particle);
      cur.bloomStrength = dest.bloomStrength;
      return cur;
    }

    elapsed = Math.min(BLEND_SEC, elapsed + dt);
    const t = elapsed / BLEND_SEC;
    // Soft sinusoidal easing
    const smooth = 0.5 - 0.5 * Math.cos(Math.PI * t);

    tmpTop.set(dest.bgTop);
    tmpBot.set(dest.bgBot);
    tmpLight.set(dest.light);
    tmpAccent.set(dest.accent);
    tmpPart.set(dest.particle);

    cur.bgTop.copy(from.bgTop).lerp(tmpTop, smooth);
    cur.bgBot.copy(from.bgBot).lerp(tmpBot, smooth);
    cur.light.copy(from.light).lerp(tmpLight, smooth);
    cur.accent.copy(from.accent).lerp(tmpAccent, smooth);
    cur.particle.copy(from.particle).lerp(tmpPart, smooth);
    cur.bloomStrength = from.bloomStrength + (dest.bloomStrength - from.bloomStrength) * smooth;
    return cur;
  }

  return { setTarget, update, getCurrent: () => cur, getTargetKey: () => targetKey };
}
