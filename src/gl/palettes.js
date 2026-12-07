import * as THREE from "three";

/**
 * 7-Chapter Color Palette Story (Sec C spec) interpolated smoothly over 1.0s
 * across background sky gradient, scene lights, particles & Digital Frame backdrop.
 */
export const CHAPTER_PALETTES = {
  intro: {
    id: "intro",
    zh: "初見 · 第一天",
    vi: "Ngày đầu tiên",
    bgTop: "#090407",
    bgBot: "#040203",
    light: "#ffd8a8",
    accent: "#ffb570",
    particle: "#ffe0b2",
    bloomStrength: 0.55,
  },
  ch1: {
    id: "ch1",
    zh: "九月",
    vi: "Những ngày đầu bên nhau",
    bgTop: "#5c2432",
    bgBot: "#240d15",
    light: "#ff9a76",
    accent: "#ff6f91",
    particle: "#ffb3a7",
    bloomStrength: 0.62,
  },
  ch2: {
    id: "ch2",
    zh: "十月",
    vi: "Giờ vàng & dây đèn ấm",
    bgTop: "#4d2f14",
    bgBot: "#1c1008",
    light: "#ffc371",
    accent: "#ffd580",
    particle: "#ffe39f",
    bloomStrength: 0.72,
  },
  ch3: {
    id: "ch3",
    zh: "十一月的夜",
    vi: "Ánh đèn đêm thành phố",
    bgTop: "#3a2a6b",
    bgBot: "#1b1035",
    light: "#ff5cb8",
    accent: "#9f87ff",
    particle: "#ff8fd4",
    bloomStrength: 0.78,
  },
  ch4_video: {
    id: "ch4_video",
    zh: "十一月十九",
    vi: "Thước phim ký ức",
    bgTop: "#1f1218",
    bgBot: "#0b0508",
    light: "#ffe0b8",
    accent: "#ff9eb5",
    particle: "#ffd6a8",
    bloomStrength: 0.68,
  },
  ch5_best: {
    id: "ch5_best",
    zh: "最美的時刻",
    vi: "Khoảnh khắc đẹp nhất",
    bgTop: "#6d3b4d",
    bgBot: "#311622",
    light: "#fff0f5",
    accent: "#ffb3c6",
    particle: "#ffe4ec",
    bloomStrength: 0.66,
  },
  climax: {
    id: "climax",
    zh: "100 天快樂",
    vi: "Một trăm ngày yêu thương",
    bgTop: "#3b101d",
    bgBot: "#120509",
    light: "#f6d365",
    accent: "#e75480",
    particle: "#ffe596",
    bloomStrength: 0.85,
  },
  finale: {
    id: "finale",
    zh: "我們的記憶",
    vi: "Cảm ơn em đã đến",
    bgTop: "#14070b",
    bgBot: "#050203",
    light: "#ffd98e",
    accent: "#ff9bb5",
    particle: "#ffe099",
    bloomStrength: 0.64,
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
  const BLEND_SEC = 1.0;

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
    const smooth = t * t * (3 - 2 * t);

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
