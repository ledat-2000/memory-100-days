import * as THREE from "three";
import { ALL_PHOTOS, CHAPTERS, HERO_PHOTO, SITE_META } from "../config.js";
import { POLAROID_FRONT_VERT, POLAROID_FRONT_FRAG, POSTCARD_BACK_FRAG } from "./shaders.js";

const FEATURED_SET = new Set(CHAPTERS.map((ch) => ch.featuredPhoto?.id).filter(Boolean));
FEATURED_SET.add(HERO_PHOTO?.id);

function loadHtmlImage(src) {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function makeThreeTexture(source, { srgb = true } = {}) {
  const tex = new THREE.Texture(source);
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

/** Paint soft cream drop-shadow canvas behind Polaroid card */
function createDropShadowTexture() {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 160;
  const ctx = c.getContext("2d");
  const g = ctx.createRadialGradient(64, 80, 12, 64, 80, 68);
  g.addColorStop(0, "rgba(0, 0, 0, 0.52)");
  g.addColorStop(0.65, "rgba(0, 0, 0, 0.2)");
  g.addColorStop(1, "rgba(0, 0, 0, 0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 160);
  return makeThreeTexture(c, { srgb: false });
}

/**
 * Render handwritten bottom chin overlay on crisp canvas (transparent above aperture,
 * handwritten date only on regular cards; subtle bilingual caption on chapter featured cards).
 */
function buildFrontChinTexture(photo, isFeatured) {
  const W = 512;
  const H = 640;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const ctx = c.getContext("2d");
  ctx.clearRect(0, 0, W, H);

  // Subtle hairline around Polaroid photo window
  ctx.strokeStyle = "rgba(120, 72, 85, 0.22)";
  ctx.lineWidth = 2;
  ctx.strokeRect(W * 0.068, H * (1 - 0.932), W * (0.932 - 0.068), H * (0.932 - 0.22));

  // Chin occupies bottom ~21% (y = 505..640)
  const dateLabel = photo.displayDate || "我們的記憶";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  if (isFeatured) {
    ctx.fillStyle = "#5b1e2f";
    ctx.font = "italic 600 22px 'Cormorant Garamond', Georgia, serif";
    ctx.fillText(dateLabel, W / 2, 535);

    ctx.fillStyle = "#4d1927";
    ctx.font = "600 24px 'Noto Serif TC', 'PingFang TC', serif";
    ctx.fillText(photo.titleZh || "", W / 2, 570);

    ctx.fillStyle = "#7a4452";
    ctx.font = "500 18px 'Be Vietnam Pro', sans-serif";
    ctx.fillText(photo.titleVi || "", W / 2, 604);
  } else {
    ctx.fillStyle = "#5f2334";
    ctx.font = "italic 600 28px 'Cormorant Garamond', Georgia, serif";
    ctx.fillText(dateLabel, W / 2, 572);
  }

  return makeThreeTexture(c, { srgb: true });
}

/**
 * Render realistic Postcard Back Texture (Sec F spec):
 * - Textured cream paper fiber gradient
 * - Diagonal striped pink washi tape top-left
 * - Serrated postage stamp top-right with miniature photo of THIS memory
 * - Circular red-wine postmark stamping the exact photo date
 * - Bilingual message rendered in warm handwritten ink
 */
function buildPostcardBackTexture(photo, thumbImg) {
  const W = 512;
  const H = 640;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const ctx = c.getContext("2d");

  // Cream vintage paper
  const grad = ctx.createLinearGradient(0, 0, W, H);
  grad.addColorStop(0, "#fbf5ec");
  grad.addColorStop(1, "#efe1ce");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // Fine paper speckle fibers
  ctx.fillStyle = "rgba(120, 82, 56, 0.04)";
  for (let i = 0; i < 650; i++) {
    const x = ((i * 73) % W) + (i % 7);
    const y = ((i * 137) % H) + (i % 5);
    ctx.fillRect(x, y, 2, 2);
  }

  // Subtle postcard outer border frame
  ctx.strokeStyle = "rgba(142, 27, 62, 0.2)";
  ctx.lineWidth = 2;
  ctx.strokeRect(20, 20, W - 40, H - 40);

  // Striped rose washi tape top-left (-22 deg)
  ctx.save();
  ctx.translate(78, 44);
  ctx.rotate(-0.38);
  ctx.fillStyle = "rgba(247, 169, 193, 0.88)";
  ctx.fillRect(-62, -16, 124, 32);
  ctx.fillStyle = "rgba(218, 86, 128, 0.45)";
  for (let sx = -58; sx < 62; sx += 18) {
    ctx.fillRect(sx, -16, 7, 32);
  }
  ctx.restore();

  // Miniature Postage Stamp (top-right) containing small thumbnail of the SAME photo
  const stX = W - 152;
  const stY = 38;
  const stW = 108;
  const stH = 128;

  // Stamp serrated white outer border
  ctx.save();
  ctx.fillStyle = "#ffffff";
  ctx.shadowColor = "rgba(0,0,0,0.16)";
  ctx.shadowBlur = 8;
  ctx.shadowOffsetY = 3;
  ctx.fillRect(stX, stY, stW, stH);
  ctx.restore();

  // Postage perforations (tiny notches around border)
  ctx.fillStyle = "#f4e8d7";
  for (let px = stX + 6; px < stX + stW - 4; px += 12) {
    ctx.beginPath();
    ctx.arc(px, stY, 3, 0, Math.PI * 2);
    ctx.arc(px, stY + stH, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let py = stY + 8; py < stY + stH - 4; py += 12) {
    ctx.beginPath();
    ctx.arc(stX, py, 3, 0, Math.PI * 2);
    ctx.arc(stX + stW, py, 3, 0, Math.PI * 2);
    ctx.fill();
  }

  if (thumbImg) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(stX + 9, stY + 9, stW - 18, stH - 30);
    ctx.clip();
    const sRatio = thumbImg.width / thumbImg.height;
    const boxRatio = (stW - 18) / (stH - 30);
    let dw = stW - 18;
    let dh = stH - 30;
    let dx = stX + 9;
    let dy = stY + 9;
    if (sRatio > boxRatio) {
      dw = dh * sRatio;
      dx -= (dw - (stW - 18)) / 2;
    } else {
      dh = dw / sRatio;
      dy -= (dh - (stH - 30)) / 2;
    }
    ctx.drawImage(thumbImg, dx, dy, dw, dh);
    ctx.restore();
  }

  ctx.fillStyle = "#8e1b3e";
  ctx.font = "600 10px 'Be Vietnam Pro', sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("MEMORIES · 100¢", stX + stW / 2, stY + stH - 10);

  // Circular Red Postmark overlapping stamp bottom-left corner with date
  const pmX = stX - 18;
  const pmY = stY + stH - 14;
  ctx.save();
  ctx.translate(pmX, pmY);
  ctx.rotate(-0.18);
  ctx.strokeStyle = "rgba(142, 27, 62, 0.72)";
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(0, 0, 42, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(0, 0, 34, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = "rgba(142, 27, 62, 0.85)";
  ctx.font = "600 10px 'Be Vietnam Pro', sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("TAIPEI · MEMORY", 0, -16);
  ctx.font = "700 13px 'Cormorant Garamond', Georgia, serif";
  ctx.fillText(photo.displayDate || "100 天", 0, 1);
  ctx.font = "500 9px 'Be Vietnam Pro', sans-serif";
  ctx.fillText("光達 ❤ 美蘭", 0, 16);
  ctx.restore();

  // Horizontal postcard lines + Handwritten Bilingual Message
  ctx.strokeStyle = "rgba(142, 27, 62, 0.14)";
  ctx.lineWidth = 1.2;
  for (let ly = 264; ly <= 476; ly += 52) {
    ctx.beginPath();
    ctx.moveTo(56, ly);
    ctx.lineTo(W - 56, ly);
    ctx.stroke();
  }

  ctx.textAlign = "center";
  ctx.fillStyle = "#8e1b3e";
  ctx.font = "600 16px 'Cormorant Garamond', Georgia, serif";
  ctx.fillText(`POSTCARD · ${photo.displayDate || "100 DAYS"}`, W / 2, 224);

  // Chinese handwritten title
  ctx.fillStyle = "#4d1526";
  ctx.font = "italic 600 32px 'Noto Serif TC', 'PingFang TC', serif";
  ctx.fillText(photo.titleZh || "我們的記憶", W / 2, 304);

  // Vietnamese handwritten message wrapped cleanly if long
  ctx.fillStyle = "#5f2334";
  ctx.font = "italic 600 24px 'Cormorant Garamond', 'Be Vietnam Pro', Georgia, serif";
  const words = (photo.titleVi || "Một khoảnh khắc đáng nhớ").split(" ");
  const lines = [];
  let line = "";
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > W - 130 && line) {
      lines.push(line);
      line = w;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  lines.slice(0, 3).forEach((ln, idx) => {
    ctx.fillText(ln, W / 2, 356 + idx * 52);
  });

  // Signature & heart wax signoff
  ctx.fillStyle = "#b0224f";
  ctx.font = "italic 600 22px 'Cormorant Garamond', serif";
  ctx.fillText(`— ${SITE_META.coupleZh} · 100 天紀念 —`, W / 2, 558);

  return makeThreeTexture(c, { srgb: true });
}

/** Gold foil stamped medallion texture for back of 66-tile Heart Collage (Scene 7) */
export function buildHeartGoldFoilTexture() {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext("2d");

  const bg = ctx.createLinearGradient(0, 0, 512, 512);
  bg.addColorStop(0, "#b87a18");
  bg.addColorStop(0.28, "#ffeca6");
  bg.addColorStop(0.55, "#dfa034");
  bg.addColorStop(0.8, "#fff4c9");
  bg.addColorStop(1, "#9c600d");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle brushed metal lines
  ctx.strokeStyle = "rgba(120, 68, 8, 0.14)";
  ctx.lineWidth = 1;
  for (let i = 0; i < 512; i += 4) {
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(512, i + 12);
    ctx.stroke();
  }

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#4d1422";
  ctx.font = "700 165px 'Cormorant Garamond', Georgia, serif";
  ctx.fillText("100", 256, 236);
  ctx.font = "600 40px 'Noto Serif TC', serif";
  ctx.fillText("天 · 我們的記憶", 256, 338);

  return makeThreeTexture(c, { srgb: true });
}

/** Shared canvas texture generator for glowing "100" 3D Gold Foil Emblem */
export function buildGold100EmblemTexture() {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext("2d");
  ctx.clearRect(0, 0, 512, 256);

  const g = ctx.createLinearGradient(70, 30, 442, 226);
  g.addColorStop(0, "#d49328");
  g.addColorStop(0.25, "#fff4c2");
  g.addColorStop(0.52, "#ebb044");
  g.addColorStop(0.78, "#fffbe8");
  g.addColorStop(1, "#b87616");

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.shadowColor = "rgba(255, 215, 130, 0.85)";
  ctx.shadowBlur = 22;
  ctx.fillStyle = g;
  ctx.font = "700 184px 'Cormorant Garamond', Georgia, serif";
  ctx.fillText("100", 256, 132);

  return makeThreeTexture(c, { srgb: true });
}

/** Smooth round bokeh dot glow sprite texture for sparkling particle clouds */
export function buildSparkleSpriteTexture() {
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext("2d");
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, "rgba(255, 255, 255, 1)");
  g.addColorStop(0.26, "rgba(255, 244, 210, 0.92)");
  g.addColorStop(0.6, "rgba(255, 190, 210, 0.32)");
  g.addColorStop(1, "rgba(255, 190, 210, 0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  return makeThreeTexture(c, { srgb: true });
}

/** Tiny glowing heart particle sprite texture */
export function buildHeartSpriteTexture() {
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext("2d");
  ctx.clearRect(0, 0, 64, 64);
  ctx.save();
  ctx.translate(32, 34);
  ctx.shadowColor = "rgba(255, 120, 165, 0.9)";
  ctx.shadowBlur = 8;
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.moveTo(0, 18);
  ctx.bezierCurveTo(-24, 4, -22, -20, -9, -20);
  ctx.bezierCurveTo(-3, -20, 0, -12, 0, -12);
  ctx.bezierCurveTo(0, -12, 3, -20, 9, -20);
  ctx.bezierCurveTo(22, -20, 24, 4, 0, 18);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  return makeThreeTexture(c, { srgb: true });
}

/**
 * Shared Asset & Texture Pool loaded silently while user is on the Envelope screen
 * so all 26 full <=1024px WebPs, blurred DOF versions, chin overlays & postcard backs
 * are GPU-ready with zero hitches at playback time.
 */
export function createMediaPool() {
  const cache = new Map(); // id -> { fullTex, thumbTex, blurTex, frontChinTex, backTex, photo }
  let preloadPromise = null;
  const sharedShadowTex = createDropShadowTexture();
  const sharedPlaneGeo = new THREE.PlaneGeometry(1, 1.24, 16, 20);
  const sharedShadowGeo = new THREE.PlaneGeometry(1.18, 1.44);

  async function loadPhotoEntry(photo) {
    if (cache.has(photo.id)) return cache.get(photo.id);
    const [fullImg, blurImg, thumbImg] = await Promise.all([
      loadHtmlImage(photo.fullSrc),
      loadHtmlImage(photo.blurSrc || photo.thumbSrc),
      loadHtmlImage(photo.thumbSrc),
    ]);

    const mainImg = fullImg || thumbImg;
    const fullTex = mainImg ? makeThreeTexture(mainImg, { srgb: true }) : null;
    const blurTex = blurImg ? makeThreeTexture(blurImg, { srgb: true }) : fullTex;
    const frontChinTex = buildFrontChinTexture(photo, FEATURED_SET.has(photo.id));
    const backTex = buildPostcardBackTexture(photo, thumbImg || mainImg);

    const entry = { photo, fullTex, blurTex, frontChinTex, backTex };
    cache.set(photo.id, entry);
    return entry;
  }

  function preloadAll() {
    if (preloadPromise) return preloadPromise;
    preloadPromise = (async () => {
      // Load in gentle parallel batches of 6 so envelope thread stays butter smooth
      for (let i = 0; i < ALL_PHOTOS.length; i += 6) {
        const batch = ALL_PHOTOS.slice(i, i + 6);
        await Promise.all(batch.map((p) => loadPhotoEntry(p)));
      }
      return cache;
    })();
    return preloadPromise;
  }

  function createPolaroidCard(photo, { enableBack = true, enableShadow = true } = {}) {
    const data = cache.get(photo.id) || {};
    const group = new THREE.Group();

    const frontMat = new THREE.ShaderMaterial({
      uniforms: {
        uPhotoTex: { value: data.fullTex },
        uBlurTex: { value: data.blurTex },
        uChinTex: { value: data.frontChinTex },
        uBend: { value: 0 },
        uFlutter: { value: 0 },
        uCurl: { value: 0 },
        uTime: { value: 0 },
        uDofMix: { value: 0 },
        uDevelop: { value: 1 },
        uDissolve: { value: 0 },
        uOpacity: { value: 1 },
        uRimGlow: { value: 0 },
        uGlowColor: { value: new THREE.Color("#ffd580") },
      },
      vertexShader: POLAROID_FRONT_VERT,
      fragmentShader: POLAROID_FRONT_FRAG,
      transparent: true,
      side: enableBack ? THREE.FrontSide : THREE.DoubleSide,
    });

    const frontMesh = new THREE.Mesh(sharedPlaneGeo, frontMat);
    group.add(frontMesh);

    let backMat = null;
    if (enableBack) {
      backMat = new THREE.ShaderMaterial({
        uniforms: {
          uBackTex: { value: data.backTex },
          uBend: frontMat.uniforms.uBend,
          uFlutter: frontMat.uniforms.uFlutter,
          uCurl: frontMat.uniforms.uCurl,
          uTime: frontMat.uniforms.uTime,
          uOpacity: frontMat.uniforms.uOpacity,
          uDissolve: frontMat.uniforms.uDissolve,
          uIsGoldFoil: { value: 0 },
        },
        vertexShader: POLAROID_FRONT_VERT,
        fragmentShader: POSTCARD_BACK_FRAG,
        transparent: true,
        side: THREE.BackSide,
      });
      const backMesh = new THREE.Mesh(sharedPlaneGeo, backMat);
      backMesh.position.z = -0.002;
      group.add(backMesh);
    }

    let shadowMesh = null;
    if (enableShadow) {
      const sMat = new THREE.MeshBasicMaterial({
        map: sharedShadowTex,
        transparent: true,
        opacity: 0.45,
        depthWrite: false,
      });
      shadowMesh = new THREE.Mesh(sharedShadowGeo, sMat);
      shadowMesh.position.set(0.05, -0.06, -0.04);
      group.add(shadowMesh);
    }

    return {
      group,
      frontMesh,
      frontMat,
      backMat,
      shadowMesh,
      photo,
      setOpacity(val) {
        frontMat.uniforms.uOpacity.value = val;
        if (shadowMesh) shadowMesh.material.opacity = val * 0.45;
      },
      syncUniforms(entry) {
        if (!entry) return;
        frontMat.uniforms.uPhotoTex.value = entry.fullTex;
        frontMat.uniforms.uBlurTex.value = entry.blurTex;
        frontMat.uniforms.uChinTex.value = entry.frontChinTex;
        if (backMat) backMat.uniforms.uBackTex.value = entry.backTex;
      },
    };
  }

  return {
    preloadAll,
    getEntry: (id) => cache.get(id),
    createPolaroidCard,
    isFeatured: (id) => FEATURED_SET.has(id),
  };
}
