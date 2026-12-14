import * as THREE from "three";
import { ALL_PHOTOS, SITE_META } from "../config.js";
import { POLAROID_FRONT_VERT, POLAROID_FRONT_FRAG, POSTCARD_BACK_FRAG } from "./shaders.js";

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

/**
 * Compute exact aspect-preserving `cover` UV window anchored on `photo.objectPosition`
 * so faces stay centered and are NEVER stretched or cropped off-edge.
 */
export function computeCoverUv(photo, winAspect) {
  const imgW = photo?.width || 1024;
  const imgH = photo?.height || 1024;
  const imgAspect = imgW / Math.max(1, imgH);

  let fx = 0.5;
  let fy = 0.44;
  if (photo?.objectPosition) {
    const matches = String(photo.objectPosition).match(/([\d.]+)%\s+([\d.]+)%/);
    if (matches) {
      fx = Math.max(0.05, Math.min(0.95, Number(matches[1]) / 100));
      fy = Math.max(0.05, Math.min(0.95, Number(matches[2]) / 100));
    }
  }
  // Convert top-down CSS Y% to bottom-up OpenGL V coordinate
  const focusU = fx;
  const focusV = 1.0 - fy;

  let scaleX = 1.0;
  let scaleY = 1.0;
  if (imgAspect > winAspect) {
    scaleX = winAspect / imgAspect;
  } else {
    scaleY = imgAspect / winAspect;
  }

  const offsetX = Math.max(0, Math.min(1 - scaleX, focusU - scaleX * 0.5));
  const offsetY = Math.max(0, Math.min(1 - scaleY, focusV - scaleY * 0.5));

  return {
    scale: new THREE.Vector2(scaleX, scaleY),
    offset: new THREE.Vector2(offsetX, offsetY),
    focus: new THREE.Vector2(focusU, focusV),
  };
}

/** Soft warm drop-shadow canvas behind Polaroid card */
function createDropShadowTexture() {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 160;
  const ctx = c.getContext("2d");
  const g = ctx.createRadialGradient(64, 80, 12, 64, 80, 68);
  g.addColorStop(0, "rgba(18, 6, 8, 0.48)");
  g.addColorStop(0.65, "rgba(18, 6, 8, 0.16)");
  g.addColorStop(1, "rgba(18, 6, 8, 0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 160);
  return makeThreeTexture(c, { srgb: false });
}

/** Crisp handwritten date on Polaroid bottom chin (clear and uncluttered) */
function buildFrontChinTexture(photo) {
  const W = 512;
  const H = 640;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const ctx = c.getContext("2d");
  ctx.clearRect(0, 0, W, H);

  ctx.strokeStyle = "rgba(128, 78, 62, 0.22)";
  ctx.lineWidth = 2;
  ctx.strokeRect(W * 0.068, H * (1 - 0.932), W * (0.932 - 0.068), H * (0.932 - 0.22));

  const dateLabel = photo.displayDate || "我們的記憶";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#5c242c";
  ctx.font = "italic 600 30px 'Cormorant Garamond', Georgia, serif";
  ctx.fillText(dateLabel, W / 2, 572);

  return makeThreeTexture(c, { srgb: true });
}

/** Postcard Back Texture (Digital Photo Frame Mode) in warm cream & rose-gold palette */
function buildPostcardBackTexture(photo, thumbImg) {
  const W = 512;
  const H = 640;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const ctx = c.getContext("2d");

  const grad = ctx.createLinearGradient(0, 0, W, H);
  grad.addColorStop(0, "#fbf5ec");
  grad.addColorStop(1, "#efe1ce");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = "rgba(120, 82, 56, 0.04)";
  for (let i = 0; i < 600; i++) {
    ctx.fillRect(((i * 73) % W) + (i % 7), ((i * 137) % H) + (i % 5), 2, 2);
  }

  ctx.strokeStyle = "rgba(142, 42, 62, 0.18)";
  ctx.lineWidth = 2;
  ctx.strokeRect(20, 20, W - 40, H - 40);

  // Soft blush striped washi tape top-left
  ctx.save();
  ctx.translate(78, 44);
  ctx.rotate(-0.38);
  ctx.fillStyle = "rgba(244, 182, 194, 0.88)";
  ctx.fillRect(-62, -16, 124, 32);
  ctx.fillStyle = "rgba(217, 178, 111, 0.42)";
  for (let sx = -58; sx < 62; sx += 18) ctx.fillRect(sx, -16, 7, 32);
  ctx.restore();

  // Miniature Postage Stamp top-right
  const stX = W - 152;
  const stY = 38;
  const stW = 108;
  const stH = 128;

  ctx.save();
  ctx.fillStyle = "#ffffff";
  ctx.shadowColor = "rgba(0,0,0,0.14)";
  ctx.shadowBlur = 8;
  ctx.shadowOffsetY = 3;
  ctx.fillRect(stX, stY, stW, stH);
  ctx.restore();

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

  ctx.fillStyle = "#7a2c3a";
  ctx.font = "600 10px 'Be Vietnam Pro', sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("MEMORIES · 100¢", stX + stW / 2, stY + stH - 10);

  // Circular Postmark
  ctx.save();
  ctx.translate(stX - 18, stY + stH - 14);
  ctx.rotate(-0.18);
  ctx.strokeStyle = "rgba(138, 42, 58, 0.68)";
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(0, 0, 42, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(0, 0, 34, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = "rgba(138, 42, 58, 0.82)";
  ctx.font = "600 10px 'Be Vietnam Pro', sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("TAIPEI · MEMORY", 0, -16);
  ctx.font = "700 13px 'Cormorant Garamond', Georgia, serif";
  ctx.fillText(photo.displayDate || "100 天", 0, 1);
  ctx.font = "500 9px 'Be Vietnam Pro', sans-serif";
  ctx.fillText("光達 ❤ 美蘭", 0, 16);
  ctx.restore();

  ctx.strokeStyle = "rgba(138, 42, 58, 0.14)";
  ctx.lineWidth = 1.2;
  for (let ly = 264; ly <= 476; ly += 52) {
    ctx.beginPath();
    ctx.moveTo(56, ly);
    ctx.lineTo(W - 56, ly);
    ctx.stroke();
  }

  ctx.textAlign = "center";
  ctx.fillStyle = "#7a2c3a";
  ctx.font = "600 16px 'Cormorant Garamond', Georgia, serif";
  ctx.fillText(`POSTCARD · ${photo.displayDate || "100 DAYS"}`, W / 2, 224);

  ctx.fillStyle = "#4d1b24";
  ctx.font = "italic 600 32px 'Noto Serif TC', 'PingFang TC', serif";
  ctx.fillText(photo.titleZh || "我們的記憶", W / 2, 304);

  ctx.fillStyle = "#5f2832";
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
  lines.slice(0, 3).forEach((ln, idx) => ctx.fillText(ln, W / 2, 356 + idx * 52));

  ctx.fillStyle = "#92394a";
  ctx.font = "italic 600 22px 'Cormorant Garamond', serif";
  ctx.fillText(`— ${SITE_META.coupleZh} · 100 天紀念 —`, W / 2, 558);

  return makeThreeTexture(c, { srgb: true });
}

/** Warm cream-gold soft bokeh sprite texture (for dust, streetlamp glow & light-snow) */
export function buildSparkleSpriteTexture() {
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext("2d");
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, "rgba(255, 250, 240, 1)");
  g.addColorStop(0.28, "rgba(255, 226, 184, 0.88)");
  g.addColorStop(0.62, "rgba(217, 178, 111, 0.24)");
  g.addColorStop(1, "rgba(217, 178, 111, 0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  return makeThreeTexture(c, { srgb: true });
}

/** Soft blush sakura/rose petal sprite for slow romantic petal fall */
export function buildPetalSpriteTexture() {
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext("2d");
  ctx.clearRect(0, 0, 64, 64);
  ctx.save();
  ctx.translate(32, 32);
  ctx.rotate(-0.3);
  const g = ctx.createLinearGradient(0, -24, 0, 24);
  g.addColorStop(0, "rgba(255, 232, 236, 0.96)");
  g.addColorStop(0.6, "rgba(244, 182, 194, 0.92)");
  g.addColorStop(1, "rgba(217, 146, 162, 0.78)");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(0, -22);
  ctx.bezierCurveTo(18, -14, 20, 12, 0, 22);
  ctx.bezierCurveTo(-18, 12, -16, -14, 0, -22);
  ctx.fill();
  ctx.restore();
  return makeThreeTexture(c, { srgb: true });
}

/** Warm paper sky lantern sprite texture (`đèn trời` / Khổng Minh lantern) */
export function buildLanternSpriteTexture() {
  const c = document.createElement("canvas");
  c.width = 96;
  c.height = 128;
  const ctx = c.getContext("2d");
  ctx.clearRect(0, 0, 96, 128);

  // Outer warm lantern halo
  const halo = ctx.createRadialGradient(48, 66, 8, 48, 66, 48);
  halo.addColorStop(0, "rgba(255, 236, 196, 0.85)");
  halo.addColorStop(0.45, "rgba(255, 190, 108, 0.35)");
  halo.addColorStop(1, "rgba(217, 150, 72, 0)");
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, 96, 128);

  // Paper lantern tapered body
  const bodyG = ctx.createLinearGradient(48, 22, 48, 96);
  bodyG.addColorStop(0, "#c85b3a");
  bodyG.addColorStop(0.45, "#f49d56");
  bodyG.addColorStop(0.85, "#ffe4ad");
  bodyG.addColorStop(1, "#fff6df");
  ctx.fillStyle = bodyG;
  ctx.beginPath();
  ctx.moveTo(30, 26);
  ctx.quadraticCurveTo(48, 20, 66, 26);
  ctx.quadraticCurveTo(72, 54, 62, 92);
  ctx.lineTo(34, 92);
  ctx.quadraticCurveTo(24, 54, 30, 26);
  ctx.closePath();
  ctx.fill();

  // Subtle horizontal bamboo rib lines
  ctx.strokeStyle = "rgba(140, 48, 24, 0.28)";
  ctx.lineWidth = 1.2;
  for (const ry of [44, 62, 78]) {
    ctx.beginPath();
    ctx.moveTo(29, ry);
    ctx.lineTo(67, ry);
    ctx.stroke();
  }

  // Warm inner candle flame at base
  const flame = ctx.createRadialGradient(48, 92, 1, 48, 92, 14);
  flame.addColorStop(0, "rgba(255, 255, 245, 1)");
  flame.addColorStop(0.5, "rgba(255, 220, 140, 0.8)");
  flame.addColorStop(1, "rgba(255, 180, 90, 0)");
  ctx.fillStyle = flame;
  ctx.fillRect(30, 76, 36, 34);

  return makeThreeTexture(c, { srgb: true });
}

/** Subtle wax seal coin texture ("100 天" embossed burgundy/gold medallion) */
export function buildWaxEmblemTexture() {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext("2d");
  ctx.clearRect(0, 0, 256, 256);

  const g = ctx.createRadialGradient(112, 108, 12, 128, 128, 122);
  g.addColorStop(0, "#a83348");
  g.addColorStop(0.65, "#7d1d30");
  g.addColorStop(1, "#52101d");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(128, 128, 118, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = "rgba(255, 226, 184, 0.65)";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(128, 128, 98, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = "#ffe2b8";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "700 68px 'Cormorant Garamond', Georgia, serif";
  ctx.fillText("100", 128, 118);
  ctx.font = "600 26px 'Noto Serif TC', serif";
  ctx.fillText("天", 128, 166);

  return makeThreeTexture(c, { srgb: true });
}

/**
 * Shared Photo & Texture Pool preloaded silently during Envelope screen.
 * Caches full textures, blur textures, sampled HTMLImage elements (for GPU dust),
 * and aspect-matched Polaroid geometries so zero faces are clipped or squished.
 */
export function createMediaPool() {
  const cache = new Map();
  let preloadPromise = null;
  const sharedShadowTex = createDropShadowTexture();

  // Two Polaroid aspect ratios + two Borderless 2.5D ratios
  const geos = {
    portrait: new THREE.PlaneGeometry(1.0, 1.28, 12, 16),
    landscape: new THREE.PlaneGeometry(1.18, 1.14, 14, 14),
    fullPortrait: new THREE.PlaneGeometry(1.0, 1.46, 12, 16),
    fullLandscape: new THREE.PlaneGeometry(1.16, 1.04, 14, 12),
    shadowPortrait: new THREE.PlaneGeometry(1.16, 1.46),
    shadowLandscape: new THREE.PlaneGeometry(1.34, 1.32),
  };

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
    const frontChinTex = buildFrontChinTexture(photo);
    // Defer heavy 512x640 Postcard Back canvas generation until Digital Photo Frame Mode needs it
    const backTex = null;

    const entry = {
      photo,
      mainImg,
      thumbImg: thumbImg || mainImg,
      fullTex,
      blurTex,
      frontChinTex,
      backTex,
      getBackTex() {
        if (!this.backTex) this.backTex = buildPostcardBackTexture(photo, thumbImg || mainImg);
        return this.backTex;
      },
    };
    cache.set(photo.id, entry);
    return entry;
  }

  function preloadAll() {
    if (preloadPromise) return preloadPromise;
    preloadPromise = (async () => {
      for (let i = 0; i < ALL_PHOTOS.length; i += 6) {
        await Promise.all(ALL_PHOTOS.slice(i, i + 6).map((p) => loadPhotoEntry(p)));
      }
      return cache;
    })();
    return preloadPromise;
  }

  function getWindowAspect(isLandscape, borderless) {
    if (borderless) {
      return isLandscape ? 1.16 / 1.04 : 1.0 / 1.46;
    }
    const cardW = isLandscape ? 1.18 : 1.0;
    const cardH = isLandscape ? 1.14 : 1.28;
    return (cardW * 0.864) / (cardH * 0.712);
  }

  function createPolaroidCard(photo, { enableBack = true, enableShadow = true, borderless = false } = {}) {
    const data = cache.get(photo.id) || {};
    const group = new THREE.Group();
    const isLandscape = photo.orientation === "landscape";
    const planeGeo = borderless
      ? isLandscape
        ? geos.fullLandscape
        : geos.fullPortrait
      : isLandscape
        ? geos.landscape
        : geos.portrait;
    const winAspect = getWindowAspect(isLandscape, borderless);
    const cover = computeCoverUv(photo, winAspect);

    const frontMat = new THREE.ShaderMaterial({
      uniforms: {
        uPhotoTex: { value: data.fullTex },
        uBlurTex: { value: data.blurTex },
        uChinTex: { value: data.frontChinTex },
        uUvScale: { value: cover.scale },
        uUvOffset: { value: cover.offset },
        uFocus: { value: cover.focus },
        uParallax: { value: new THREE.Vector2(0, 0) },
        uBorderless: { value: borderless ? 1.0 : 0.0 },
        uBend: { value: 0 },
        uFlutter: { value: 0 },
        uCurl: { value: 0 },
        uTime: { value: 0 },
        uDofMix: { value: 0 },
        uDevelop: { value: 1 },
        uMelt: { value: 0 },
        uOpacity: { value: 1 },
        uRimGlow: { value: 0 },
        uGlowColor: { value: new THREE.Color("#ffe2b8") },
        uDarkTint: { value: 0 },
      },
      vertexShader: POLAROID_FRONT_VERT,
      fragmentShader: POLAROID_FRONT_FRAG,
      transparent: true,
      depthWrite: !borderless,
      side: enableBack ? THREE.FrontSide : THREE.DoubleSide,
    });

    const frontMesh = new THREE.Mesh(planeGeo, frontMat);
    group.add(frontMesh);

    let backMat = null;
    if (enableBack) {
      backMat = new THREE.ShaderMaterial({
        uniforms: {
          uBackTex: { value: enableBack && data.getBackTex ? data.getBackTex() : data.backTex },
          uBend: frontMat.uniforms.uBend,
          uFlutter: frontMat.uniforms.uFlutter,
          uCurl: frontMat.uniforms.uCurl,
          uTime: frontMat.uniforms.uTime,
          uOpacity: frontMat.uniforms.uOpacity,
        },
        vertexShader: POLAROID_FRONT_VERT,
        fragmentShader: POSTCARD_BACK_FRAG,
        transparent: true,
        side: THREE.BackSide,
      });
      const backMesh = new THREE.Mesh(planeGeo, backMat);
      backMesh.position.z = -0.002;
      group.add(backMesh);
    }

    let shadowMesh = null;
    if (enableShadow && !borderless) {
      const sGeo = isLandscape ? geos.shadowLandscape : geos.shadowPortrait;
      const sMat = new THREE.MeshBasicMaterial({
        map: sharedShadowTex,
        transparent: true,
        opacity: 0.42,
        depthWrite: false,
      });
      shadowMesh = new THREE.Mesh(sGeo, sMat);
      shadowMesh.position.set(0.04, -0.05, -0.03);
      group.add(shadowMesh);
    }

    return {
      group,
      frontMesh,
      frontMat,
      backMat,
      shadowMesh,
      photo,
      borderless,
      winAspect,
      setOpacity(val) {
        frontMat.uniforms.uOpacity.value = val;
        if (shadowMesh) shadowMesh.material.opacity = val * 0.42;
      },
      syncUniforms(entry) {
        if (!entry) return;
        const p = entry.photo;
        const land = p.orientation === "landscape";
        const newGeo = borderless
          ? land
            ? geos.fullLandscape
            : geos.fullPortrait
          : land
            ? geos.landscape
            : geos.portrait;
        if (frontMesh.geometry !== newGeo) frontMesh.geometry = newGeo;
        const wAspect = getWindowAspect(land, borderless);
        const uvInfo = computeCoverUv(p, wAspect);
        frontMat.uniforms.uPhotoTex.value = entry.fullTex;
        frontMat.uniforms.uBlurTex.value = entry.blurTex;
        frontMat.uniforms.uChinTex.value = entry.frontChinTex;
        frontMat.uniforms.uUvScale.value.copy(uvInfo.scale);
        frontMat.uniforms.uUvOffset.value.copy(uvInfo.offset);
        frontMat.uniforms.uFocus.value.copy(uvInfo.focus);
        if (backMat && entry.getBackTex) backMat.uniforms.uBackTex.value = entry.getBackTex();
      },
    };
  }

  return {
    preloadAll,
    getEntry: (id) => cache.get(id),
    createPolaroidCard,
    getWindowAspect,
  };
}
