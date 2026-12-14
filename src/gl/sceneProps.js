import * as THREE from "three";
import { PHOTO_DUST_FRAG, PHOTO_DUST_VERT, VIDEO_PORTRA_FRAG } from "./shaders.js";
import {
  buildLanternSpriteTexture,
  buildPetalSpriteTexture,
  buildSparkleSpriteTexture,
  buildWaxEmblemTexture,
  computeCoverUv,
} from "./polaroidFactory.js";

export function sampleHeartPoint(t, scaleX = 1, scaleY = 1) {
  const x = 16 * Math.pow(Math.sin(t), 3);
  const y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
  return { x: (x / 16) * scaleX, y: (y / 16) * scaleY };
}

/**
 * Scene 0: Warm Cream Envelope with Softly Melting Burgundy-Gold Wax Seal
 * and Luminous Golden Inner Opening (NO opaque flat beige wall!)
 */
export function createEnvelopeProp() {
  const group = new THREE.Group();

  // Warm cream linen envelope body
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(2.45, 1.68, 0.05),
    new THREE.MeshStandardMaterial({
      color: "#ede0d0",
      roughness: 0.78,
      metalness: 0.04,
    })
  );
  group.add(body);

  // Soft warm radial inner glow portal (transparent edges, luminous golden center)
  const glowCanvas = document.createElement("canvas");
  glowCanvas.width = 256;
  glowCanvas.height = 256;
  const gctx = glowCanvas.getContext("2d");
  const rg = gctx.createRadialGradient(128, 128, 8, 128, 128, 124);
  rg.addColorStop(0, "rgba(255, 244, 218, 0.96)");
  rg.addColorStop(0.38, "rgba(255, 220, 168, 0.78)");
  rg.addColorStop(0.75, "rgba(217, 158, 108, 0.28)");
  rg.addColorStop(1, "rgba(26, 13, 16, 0)");
  gctx.fillStyle = rg;
  gctx.fillRect(0, 0, 256, 256);
  const innerGlowTex = new THREE.Texture(glowCanvas);
  innerGlowTex.colorSpace = THREE.SRGBColorSpace;
  innerGlowTex.needsUpdate = true;

  const innerGlowMat = new THREE.MeshBasicMaterial({
    map: innerGlowTex,
    transparent: true,
    opacity: 0.25,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const innerGlow = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 1.45), innerGlowMat);
  innerGlow.position.set(0, 0.14, 0.04);
  group.add(innerGlow);

  // Hinged Triangular Envelope Flap
  const flapPivot = new THREE.Group();
  flapPivot.position.set(0, 0.84, 0.032);
  const flapShape = new THREE.Shape();
  flapShape.moveTo(-1.225, 0);
  flapShape.lineTo(1.225, 0);
  flapShape.lineTo(0, -0.96);
  flapShape.closePath();
  const flapMat = new THREE.MeshStandardMaterial({
    color: "#e6d5c1",
    roughness: 0.76,
    side: THREE.DoubleSide,
  });
  const flap = new THREE.Mesh(new THREE.ShapeGeometry(flapShape), flapMat);
  flapPivot.add(flap);
  group.add(flapPivot);

  // Single Soft-Melting Wax Seal Medallion (NO shattering!)
  const sealMat = new THREE.MeshBasicMaterial({
    map: buildWaxEmblemTexture(),
    transparent: true,
    opacity: 1,
  });
  const sealMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.56), sealMat);
  sealMesh.position.set(0, -0.04, 0.065);
  group.add(sealMesh);

  // Rising golden light sparks drifting up when envelope opens
  const sparkCount = 48;
  const sPos = new Float32Array(sparkCount * 3);
  const sSeeds = new Float32Array(sparkCount);
  for (let i = 0; i < sparkCount; i++) {
    sPos[i * 3] = (Math.random() - 0.5) * 1.4;
    sPos[i * 3 + 1] = -0.2 + Math.random() * 0.4;
    sPos[i * 3 + 2] = 0.08 + Math.random() * 0.4;
    sSeeds[i] = Math.random();
  }
  const sGeo = new THREE.BufferGeometry();
  sGeo.setAttribute("position", new THREE.BufferAttribute(sPos, 3));
  const sMat = new THREE.PointsMaterial({
    size: 0.09,
    map: buildSparkleSpriteTexture(),
    color: new THREE.Color("#ffe2b8"),
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const risingSparks = new THREE.Points(sGeo, sMat);
  group.add(risingSparks);

  function updateSparks(openProgress) {
    const pos = sGeo.attributes.position.array;
    for (let i = 0; i < sparkCount; i++) {
      const seed = sSeeds[i];
      const travel = Math.max(0, openProgress - seed * 0.25);
      pos[i * 3] = (seed - 0.5) * 1.65 + Math.sin(openProgress * 3.0 + seed * 10.0) * 0.14;
      pos[i * 3 + 1] = -0.1 + travel * (1.8 + seed * 1.4);
      pos[i * 3 + 2] = 0.08 + travel * 0.9;
    }
    sGeo.attributes.position.needsUpdate = true;
    sMat.opacity = Math.sin(Math.min(1, openProgress) * Math.PI) * 0.92;
  }

  return {
    group,
    body,
    flapPivot,
    flapMat,
    sealMesh,
    sealMat,
    innerGlowMat,
    innerGlow,
    updateSparks,
  };
}

/**
 * GPU Golden Dust Cloud that swirls gently and converges 1:1 onto a photo card's window
 * (Used exclusively in Scene 1 & Scene 8 per spec!)
 */
export function createPhotoDustConvergence(photo, cardWidth, cardHeight, winAspect, { scatterMode = "swirl" } = {}) {
  const cols = 44;
  const rows = 54;
  const count = cols * rows;

  const startPos = new Float32Array(count * 3);
  const targets = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const seeds = new Float32Array(count);

  const winLeft = (0.068 - 0.5) * cardWidth;
  const winW = (0.932 - 0.068) * cardWidth;
  const winBottom = (0.22 - 0.5) * cardHeight;
  const winH = (0.932 - 0.22) * cardHeight;

  const cellW = winW / cols;
  const cellH = winH / rows;
  let i = 0;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const jitterX = (Math.random() - 0.5) * cellW * 0.85;
      const jitterY = (Math.random() - 0.5) * cellH * 0.85;
      const u = (c + 0.5) / cols;
      const v = (r + 0.5) / rows;
      targets[i * 3] = winLeft + u * winW + jitterX;
      targets[i * 3 + 1] = winBottom + v * winH + jitterY;
      targets[i * 3 + 2] = 0.015 + ((c + r) % 3) * 0.004;

      if (scatterMode === "fromSky") {
        // Scene 8: Stardust descends gently from upper starry lantern sky
        startPos[i * 3] = (Math.random() - 0.5) * 3.4;
        startPos[i * 3 + 1] = 0.6 + Math.random() * 3.2;
        startPos[i * 3 + 2] = (Math.random() - 0.5) * 2.2 + 0.3;
      } else {
        // Scene 1: Emerges from warm golden stream floating outward
        const theta = Math.random() * Math.PI * 2;
        const rad = 0.6 + Math.random() * 1.95;
        startPos[i * 3] = Math.cos(theta) * rad;
        startPos[i * 3 + 1] = Math.sin(theta) * rad * 1.15;
        startPos[i * 3 + 2] = 0.4 + Math.random() * 1.6;
      }

      colors[i * 3] = 0.98;
      colors[i * 3 + 1] = 0.85;
      colors[i * 3 + 2] = 0.68;
      seeds[i] = Math.random();
      i++;
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(startPos, 3));
  geo.setAttribute("aTarget", new THREE.BufferAttribute(targets, 3));
  const colorAttr = new THREE.BufferAttribute(colors, 3);
  geo.setAttribute("aColor", colorAttr);
  geo.setAttribute("aSeed", new THREE.BufferAttribute(seeds, 1));

  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uProgress: { value: 0 },
      uTime: { value: 0 },
      uPointSize: { value: 18.0 },
      uSpriteTex: { value: buildSparkleSpriteTexture() },
      uOpacity: { value: 1.0 },
    },
    vertexShader: PHOTO_DUST_VERT,
    fragmentShader: PHOTO_DUST_FRAG,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const points = new THREE.Points(geo, mat);

  function sampleFromImage(img) {
    if (!img) return;
    const sc = document.createElement("canvas");
    sc.width = cols;
    sc.height = rows;
    const sctx = sc.getContext("2d", { willReadFrequently: true });
    sctx.drawImage(img, 0, 0, cols, rows);
    const pxData = sctx.getImageData(0, 0, cols, rows).data;
    const cover = computeCoverUv(photo, winAspect);

    let k = 0;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const winU = (c + 0.5) / cols;
        const winV = (r + 0.5) / rows;
        const texU = cover.offset.x + winU * cover.scale.x;
        const texV = cover.offset.y + winV * cover.scale.y;
        const sx = Math.max(0, Math.min(cols - 1, Math.floor(texU * (cols - 1))));
        const sy = Math.max(0, Math.min(rows - 1, Math.floor((1 - texV) * (rows - 1))));
        const idx = (sy * cols + sx) * 4;
        colors[k * 3] = pxData[idx] / 255;
        colors[k * 3 + 1] = pxData[idx + 1] / 255;
        colors[k * 3 + 2] = pxData[idx + 2] / 255;
        k++;
      }
    }
    colorAttr.needsUpdate = true;
  }

  return { points, mat, sampleFromImage };
}

/** Scene 3: Warm Tungsten Fairy String Wire + Bulbs + Wooden Clothespins */
export function createStringLightsProp(bulbCount = 15, cardSlots = 6) {
  const group = new THREE.Group();
  const points = [];
  const halfSpan = cardSlots >= 6 ? 6.6 : 5.4;
  for (let i = 0; i <= 28; i++) {
    const t = i / 28;
    const x = -halfSpan + t * halfSpan * 2;
    const sag = -Math.sin(t * Math.PI) * 0.42;
    points.push(new THREE.Vector3(x, 1.24 + sag, 0));
  }
  const curve = new THREE.CatmullRomCurve3(points);
  const wireGeo = new THREE.TubeGeometry(curve, 44, 0.014, 6, false);
  const wireMat = new THREE.MeshBasicMaterial({ color: "#4b2e22" });
  group.add(new THREE.Mesh(wireGeo, wireMat));

  const haloTex = buildSparkleSpriteTexture();
  const bulbs = [];
  const bulbGeo = new THREE.SphereGeometry(0.068, 12, 12);
  for (let i = 0; i < bulbCount; i++) {
    const t = 0.05 + (i / (bulbCount - 1)) * 0.9;
    const pt = curve.getPointAt(t);
    const mat = new THREE.MeshBasicMaterial({ color: "#ffe2b8" });
    const bulb = new THREE.Mesh(bulbGeo, mat);
    bulb.position.copy(pt).add(new THREE.Vector3(0, -0.06, 0));

    const haloMat = new THREE.SpriteMaterial({
      map: haloTex,
      color: "#ffe2b8",
      transparent: true,
      opacity: 0.45,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const halo = new THREE.Sprite(haloMat);
    halo.scale.setScalar(0.56);
    bulb.add(halo);

    bulbs.push({ mesh: bulb, mat, haloMat, basePos: pt.clone() });
    group.add(bulb);
  }

  const clips = [];
  const clipGeo = new THREE.BoxGeometry(0.065, 0.2, 0.055);
  const clipMat = new THREE.MeshStandardMaterial({ color: "#b67e52", roughness: 0.82 });
  for (let i = 0; i < cardSlots; i++) {
    const t = cardSlots >= 6 ? 0.1 + (i / (cardSlots - 1)) * 0.8 : 0.14 + (i / Math.max(1, cardSlots - 1)) * 0.72;
    const pt = curve.getPointAt(t);
    const clip = new THREE.Mesh(clipGeo, clipMat);
    clip.position.copy(pt).add(new THREE.Vector3(0, -0.05, 0.02));
    clips.push({ mesh: clip, t, anchor: pt.clone() });
    group.add(clip);
  }

  return { group, curve, bulbs, clips };
}

/**
 * Scene 4 (十一月的夜): Warm Night Streetlamp Bokeh + Slow Falling Warm Light-Snow
 * (ZERO neon wheel, ZERO purple/blue!)
 */
export function createNightLightsAndSnowProp() {
  const group = new THREE.Group();
  const bokehTex = buildSparkleSpriteTexture();

  // Distant warm amber streetlamp bokeh globes
  const bokehs = [];
  const bokehPalette = ["#ffe2b8", "#d9b26f", "#f4b6c2"];
  for (let i = 0; i < 16; i++) {
    const mat = new THREE.SpriteMaterial({
      map: bokehTex,
      color: bokehPalette[i % bokehPalette.length],
      transparent: true,
      opacity: 0.18 + (i % 3) * 0.08,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const sp = new THREE.Sprite(mat);
    const bx = (Math.sin(i * 2.13) * 0.5) * 3.4;
    const by = (Math.cos(i * 1.67) * 0.5) * 4.2;
    const bz = -2.2 - (i % 5) * 0.55;
    const size = 0.65 + (i % 4) * 0.36;
    sp.position.set(bx, by, bz);
    sp.scale.setScalar(size);
    sp.userData = { bx, by, phase: i * 0.9, baseOp: mat.opacity };
    bokehs.push(sp);
    group.add(sp);
  }

  // Slow drifting warm light-snow particles
  const snowCount = 100;
  const pos = new Float32Array(snowCount * 3);
  const seeds = new Float32Array(snowCount);
  for (let i = 0; i < snowCount; i++) {
    pos[i * 3] = (Math.random() - 0.5) * 4.6;
    pos[i * 3 + 1] = (Math.random() - 0.5) * 6.5;
    pos[i * 3 + 2] = (Math.random() - 0.5) * 3.0 - 0.4;
    seeds[i] = Math.random();
  }
  const snowGeo = new THREE.BufferGeometry();
  snowGeo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  const snowMat = new THREE.PointsMaterial({
    size: 0.085,
    map: bokehTex,
    color: new THREE.Color("#ffe8cc"),
    transparent: true,
    opacity: 0.72,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const snowPoints = new THREE.Points(snowGeo, snowMat);
  group.add(snowPoints);

  function update(dt, timeSec, bass) {
    const breath = 1 + Math.min(0.1, bass * 0.1);
    bokehs.forEach((sp) => {
      sp.position.y = sp.userData.by + Math.sin(timeSec * 0.45 + sp.userData.phase) * 0.14;
      sp.material.opacity = sp.userData.baseOp * (0.85 + 0.15 * Math.sin(timeSec * 0.9 + sp.userData.phase)) * breath;
    });

    const pArr = snowGeo.attributes.position.array;
    for (let i = 0; i < snowCount; i++) {
      const idx = i * 3;
      const sway = Math.sin(timeSec * 0.8 + seeds[i] * 6.28) * 0.16;
      pArr[idx] += sway * dt;
      pArr[idx + 1] -= (0.38 + seeds[i] * 0.25) * dt;
      if (pArr[idx + 1] < -3.3) pArr[idx + 1] = 3.3;
      if (pArr[idx] > 2.4) pArr[idx] = -2.4;
      if (pArr[idx] < -2.4) pArr[idx] = 2.4;
    }
    snowGeo.attributes.position.needsUpdate = true;
  }

  return { group, update };
}

/** Scene 5: Warm Centered Polaroid Video Player with Kodak Portra Grading (No burn/scratches!) */
export function createVideoPolaroidProp(videoEl) {
  const group = new THREE.Group();

  const videoTex = new THREE.VideoTexture(videoEl);
  videoTex.colorSpace = THREE.SRGBColorSpace;
  videoTex.minFilter = THREE.LinearFilter;
  videoTex.magFilter = THREE.LinearFilter;

  const videoMat = new THREE.ShaderMaterial({
    uniforms: {
      uVideoTex: { value: videoTex },
      uParallax: { value: new THREE.Vector2(0, 0) },
      uOpacity: { value: 1 },
      uMelt: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: VIDEO_PORTRA_FRAG,
    transparent: true,
  });

  // Portrait-balanced Polaroid frame cleanly scaled for 406x720 clip
  const frameMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.06, 1.38), videoMat);
  group.add(frameMesh);

  // Soft warm ambient shadow behind Polaroid
  const shadowGeo = new THREE.PlaneGeometry(1.24, 1.56);
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext("2d");
  const g = ctx.createRadialGradient(32, 32, 4, 32, 32, 32);
  g.addColorStop(0, "rgba(12, 4, 6, 0.5)");
  g.addColorStop(1, "rgba(12, 4, 6, 0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const shTex = new THREE.Texture(c);
  shTex.needsUpdate = true;
  const shadow = new THREE.Mesh(
    shadowGeo,
    new THREE.MeshBasicMaterial({ map: shTex, transparent: true, depthWrite: false })
  );
  shadow.position.set(0.04, -0.05, -0.03);
  group.add(shadow);

  return { group, videoTex, videoMat, frameMesh };
}

/** Multi-Depth Slow Falling Rose/Blush Petals (Scene 6 & Scene 8) */
export function createPetalRainProp(count = 42) {
  const group = new THREE.Group();
  const petalTex = buildPetalSpriteTexture();
  const petals = [];

  for (let i = 0; i < count; i++) {
    // 3 depth bands: near (large soft faded), mid (crisp), far (small delicate)
    const layer = i % 3;
    const zPos = layer === 0 ? 1.5 + Math.random() * 0.7 : layer === 1 ? 0.3 + Math.random() * 0.6 : -1.4 + Math.random() * 0.8;
    const size = layer === 0 ? 0.22 + Math.random() * 0.08 : layer === 1 ? 0.13 + Math.random() * 0.05 : 0.08 + Math.random() * 0.03;
    const baseOpacity = layer === 0 ? 0.42 : layer === 1 ? 0.82 : 0.56;

    const mat = new THREE.SpriteMaterial({
      map: petalTex,
      color: i % 4 === 0 ? "#ffe2d8" : "#f4b6c2",
      transparent: true,
      opacity: baseOpacity,
      depthWrite: false,
    });
    const sp = new THREE.Sprite(mat);
    sp.position.set((Math.random() - 0.5) * 3.8, (Math.random() - 0.5) * 5.6, zPos);
    sp.scale.setScalar(size);
    sp.userData = {
      speedY: layer === 0 ? 0.52 : layer === 1 ? 0.36 : 0.24,
      swayAmp: 0.22 + Math.random() * 0.25,
      phase: Math.random() * Math.PI * 2,
      rotSpeed: (Math.random() - 0.5) * 1.4,
      baseOpacity,
    };
    petals.push(sp);
    group.add(sp);
  }

  function update(dt, timeSec, fadeAlpha = 1) {
    for (const sp of petals) {
      const u = sp.userData;
      sp.position.y -= u.speedY * dt;
      sp.position.x += Math.sin(timeSec * 0.9 + u.phase) * u.swayAmp * dt;
      sp.material.rotation += u.rotSpeed * dt;
      sp.material.opacity = u.baseOpacity * fadeAlpha;
      if (sp.position.y < -3.0) {
        sp.position.y = 3.0;
        sp.position.x = (Math.random() - 0.5) * 3.8;
      }
    }
  }

  return { group, update };
}

/**
 * Scene 7a: 66-Tile Dense Real-Photo Heart with Soft Glowing Edge Halo
 * (NO flat solid clipart gold heart backing!)
 */
export function createDenseHeartCollageProp(photos, mediaPool) {
  const group = new THREE.Group();
  const tiles = [];

  // Build 70 tile coordinates densely packed across 3 concentric bands
  const slots = [];
  const rings = [
    { count: 36, sx: 1.50, sy: 1.42, z: 0.0 },
    { count: 22, sx: 1.02, sy: 0.96, z: 0.03 },
    { count: 12, sx: 0.56, sy: 0.52, z: 0.06 },
  ];
  rings.forEach((ring, rIdx) => {
    for (let i = 0; i < ring.count; i++) {
      const t = ((i + rIdx * 0.37) / ring.count) * Math.PI * 2;
      const p = sampleHeartPoint(t, ring.sx, ring.sy);
      slots.push({ x: p.x, y: p.y + 0.14, z: ring.z + (i % 2) * 0.012 });
    }
  });

  const nonHero = photos.filter((p) => !p.isHero);
  const miniGeo = new THREE.PlaneGeometry(0.30, 0.34);

  for (let i = 0; i < slots.length; i++) {
    const p = nonHero[(i * 7) % nonHero.length];
    const entry = mediaPool.getEntry(p.id);
    const mat = new THREE.MeshBasicMaterial({
      map: entry?.fullTex || null,
      color: new THREE.Color("#ffffff"),
      transparent: true,
      opacity: 1,
      side: THREE.FrontSide,
    });
    const tile = new THREE.Mesh(miniGeo, mat);
    const slot = slots[i];
    tile.userData.target = new THREE.Vector3(slot.x, slot.y, slot.z);
    tile.userData.scatter = new THREE.Vector3(
      Math.cos(i * 1.7) * (2.2 + (i % 3) * 0.5),
      Math.sin(i * 1.3) * (2.6 + (i % 4) * 0.4),
      1.2 + (i % 5) * 0.35
    );
    tile.position.copy(tile.userData.target);
    tiles.push(tile);
    group.add(tile);
  }

  // Center Hero p16 card embedded in front of heart (bright crisp diffuse)
  const heroEntry = mediaPool.getEntry(photos.find((p) => p.isHero)?.id || photos[0].id);
  const heroFront = new THREE.Mesh(
    new THREE.PlaneGeometry(0.86, 0.72),
    new THREE.MeshBasicMaterial({
      map: heroEntry?.fullTex || null,
      color: new THREE.Color("#ffffff"),
      transparent: true,
      side: THREE.FrontSide,
    })
  );
  heroFront.position.set(0, 0.12, 0.11);
  group.add(heroFront);

  // Soft Glowing Pink Heart Outline Halo around edges
  const haloCanvas = document.createElement("canvas");
  haloCanvas.width = 512;
  haloCanvas.height = 512;
  const hctx = haloCanvas.getContext("2d");
  hctx.clearRect(0, 0, 512, 512);
  hctx.save();
  hctx.translate(256, 268);
  hctx.beginPath();
  for (let s = 0; s <= 90; s++) {
    const t = (s / 90) * Math.PI * 2;
    const pt = sampleHeartPoint(t, 182, -172);
    if (s === 0) hctx.moveTo(pt.x, pt.y);
    else hctx.lineTo(pt.x, pt.y);
  }
  hctx.closePath();
  hctx.shadowColor = "rgba(255, 164, 202, 0.98)";
  hctx.shadowBlur = 46;
  hctx.strokeStyle = "rgba(244, 182, 194, 0.85)";
  hctx.lineWidth = 12;
  hctx.stroke();
  hctx.restore();

  const haloTex = new THREE.Texture(haloCanvas);
  haloTex.colorSpace = THREE.SRGBColorSpace;
  haloTex.needsUpdate = true;

  const rimHaloMat = new THREE.MeshBasicMaterial({
    map: haloTex,
    transparent: true,
    opacity: 0.88,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const rimHalo = new THREE.Mesh(new THREE.PlaneGeometry(4.3, 4.3), rimHaloMat);
  rimHalo.position.set(0, 0.08, -0.06);
  group.add(rimHalo);

  return { group, tiles, heroFront, rimHaloMat };
}

/**
 * Scene 7b -> Scene 8: 100 Warm Paper Sky Lanterns (`100 đèn trời`) floating slowly skyward
 * into distant stars (replaces flat gold heart / 100 pink heart clipart!).
 */
export function createSkyLanternsAscent(count = 100) {
  const group = new THREE.Group();
  const lanternTex = buildLanternSpriteTexture();
  const lanterns = [];

  for (let i = 0; i < count; i++) {
    const mat = new THREE.SpriteMaterial({
      map: lanternTex,
      color: i % 3 === 0 ? "#fff1d2" : "#ffdba6",
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const sp = new THREE.Sprite(mat);

    // Originate distributed across heart silhouette!
    const t = ((i + 0.5) / count) * Math.PI * 2;
    const band = 0.28 + ((i * 37) % 100) / 135;
    const hPt = sampleHeartPoint(t, 1.48 * band, 1.40 * band);
    const startX = hPt.x;
    const startY = hPt.y + 0.14;
    const startZ = ((i % 7) - 3) * 0.14;

    const scale = 0.24 + (i % 4) * 0.065;
    sp.scale.set(scale, scale * 1.32, 1);
    sp.userData = {
      startPos: new THREE.Vector3(startX, startY, startZ),
      driftX: (Math.sin(i * 2.71) * 0.5) * 1.9,
      riseSpeed: 2.1 + (i % 6) * 0.38,
      depthDrift: -1.8 - (i % 5) * 0.65,
      delay: (i / count) * 0.38,
      swayPhase: i * 0.77,
      baseScale: scale,
    };
    sp.position.copy(sp.userData.startPos);
    lanterns.push(sp);
    group.add(sp);
  }

  return { group, lanterns };
}

/** Gentle Calm Warm Dust Particles (<= 10% breathing amplitude to music) */
export function createAmbientParticles(maxCount = 160) {
  const geo = new THREE.BufferGeometry();
  const positions = new Float32Array(maxCount * 3);
  const seeds = new Float32Array(maxCount);

  for (let i = 0; i < maxCount; i++) {
    positions[i * 3] = (Math.random() - 0.5) * 7.5;
    positions[i * 3 + 1] = (Math.random() - 0.5) * 9.5;
    positions[i * 3 + 2] = (Math.random() - 0.5) * 8.0 - 1.2;
    seeds[i] = Math.random();
  }

  geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  const mat = new THREE.PointsMaterial({
    size: 0.075,
    map: buildSparkleSpriteTexture(),
    color: new THREE.Color("#ffe2b8"),
    transparent: true,
    opacity: 0.52,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const points = new THREE.Points(geo, mat);
  let activeCount = maxCount;

  function setActiveFraction(fraction) {
    activeCount = Math.max(20, Math.round(maxCount * fraction));
    geo.setDrawRange(0, activeCount);
  }

  function update(dt, bass, color, vx = 0.03, vy = 0.18) {
    const subtleBreath = 1 + Math.min(0.1, bass * 0.1);
    mat.color.copy(color).multiplyScalar(1.06);
    mat.size = 0.068 * subtleBreath;
    const pos = geo.attributes.position.array;
    for (let i = 0; i < activeCount; i++) {
      const idx = i * 3;
      const sway = Math.sin(performance.now() * 0.0007 + seeds[i] * 6.28) * 0.09;
      pos[idx] += (vx + sway) * dt;
      pos[idx + 1] += vy * dt;
      if (pos[idx + 1] > 4.8) pos[idx + 1] = -4.8;
      if (pos[idx + 1] < -4.8) pos[idx + 1] = 4.8;
      if (pos[idx] > 3.8) pos[idx] = -3.8;
      if (pos[idx] < -3.8) pos[idx] = 3.8;
    }
    geo.attributes.position.needsUpdate = true;
  }

  return { points, mat, setActiveFraction, update };
}
