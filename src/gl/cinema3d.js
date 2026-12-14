import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";

import { ALL_PHOTOS, CHAPTERS, HERO_PHOTO, VIDEO_CLIP } from "../config.js";
import { CHAPTER_PALETTES, createPaletteBlender } from "./palettes.js";
import { BG_SKY_VERT, BG_SKY_FRAG, CinemaPostShader } from "./shaders.js";
import { createMediaPool } from "./polaroidFactory.js";
import {
  createAmbientParticles,
  createDenseHeartCollageProp,
  createEnvelopeProp,
  createNightLightsAndSnowProp,
  createPetalRainProp,
  createPhotoDustConvergence,
  createSkyLanternsAscent,
  createStringLightsProp,
  createVideoPolaroidProp,
} from "./sceneProps.js";

/** 100-Second Beat-Aligned Timeline (1 second = 1 day, monotonic 0 -> 100) */
export const FILM_TIMELINE = [
  { id: "opening", palette: "intro", start: 0.0, end: 1.393 },
  { id: "scene1_sep9", palette: "intro", start: 1.393, end: 6.966 },
  { id: "scene2_sep", palette: "ch1", start: 6.966, end: 27.899 },
  { id: "scene3_oct", palette: "ch2", start: 27.899, end: 49.528 },
  { id: "scene4_nov", palette: "ch3", start: 49.528, end: 64.18 },
  { id: "scene5_video", palette: "ch4_video", start: 64.18, end: 76.382 },
  { id: "scene6_best", palette: "ch5_best", start: 76.382, end: 94.18 },
  { id: "scene7_climax", palette: "climax", start: 94.18, end: 100.0 },
];

export const MOVIE_DURATION_SEC = 100.0;

export function mapMovieSecToFrame(sec) {
  return Math.max(0, Math.min(100, sec));
}

const CH1_SLOTS = [
  { pid: "p08", start: 6.966, end: 10.112, featured: false },
  { pid: "p11", start: 10.112, end: 13.247, featured: false },
  { pid: "p12", start: 13.247, end: 16.382, featured: false },
  { pid: "p13", start: 16.382, end: 19.528, featured: false },
  { pid: "p03", start: 19.528, end: 22.663, featured: false },
  { pid: "p14", start: 22.663, end: 27.899, featured: true },
];

const CH2_SLOTS = [
  { pid: "p15", start: 27.899, end: 31.742, featured: false },
  { pid: "p10", start: 31.742, end: 34.876, featured: false },
  { pid: "p17", start: 34.876, end: 38.023, featured: false },
  { pid: "p19", start: 38.023, end: 41.157, featured: false },
  { pid: "p20", start: 41.157, end: 44.304, featured: false },
  { pid: "p18", start: 44.304, end: 49.528, featured: true },
];

const CH3_SLOTS = [
  { pid: "p05", start: 49.528, end: 52.663, featured: false },
  { pid: "p06", start: 52.663, end: 55.832, featured: false },
  { pid: "p09", start: 55.832, end: 61.045, featured: true },
  { pid: "p04", start: 61.045, end: 64.18, featured: false },
];

const CH4_SLOTS = [
  { kind: "video", start: 64.18, end: 68.023, featured: false },
  { pid: "p21", start: 68.023, end: 71.158, featured: false },
  { pid: "p22", start: 71.158, end: 76.382, featured: true },
];

const CH5_SLOTS = [
  { pid: "p02", start: 76.382, end: 79.528, featured: false },
  { pid: "p07", start: 79.528, end: 82.663, featured: false },
  { pid: "p24", start: 82.663, end: 87.899, featured: true },
  { pid: "p25", start: 87.899, end: 91.034, featured: false },
  { pid: "p26", start: 91.034, end: 94.18, featured: false },
];

const VIDEO_CAPTION_OBJ = {
  id: "v01",
  displayDate: VIDEO_CLIP.displayDate || "2026.11.19",
  titleZh: "一起吃飯的日常",
  titleVi: VIDEO_CLIP.titleVi || "Bữa cơm ấm áp bên nhau",
};

export function getSceneAtTime(sec) {
  for (let i = 0; i < FILM_TIMELINE.length; i++) {
    const s = FILM_TIMELINE[i];
    if (sec < s.end || i === FILM_TIMELINE.length - 1) return s;
  }
  return FILM_TIMELINE[FILM_TIMELINE.length - 1];
}

function clamp01(v) {
  return Math.max(0, Math.min(1, v));
}

function sineInOut(t) {
  const x = clamp01(t);
  return 0.5 - 0.5 * Math.cos(Math.PI * x);
}

function power2Out(t) {
  const x = clamp01(t);
  return 1 - (1 - x) * (1 - x);
}

/** Smooth fade-in and fade-out envelope for a photo slot with generous cross-dissolve overlap */
function slotOpacityEnvelope(localT, slotStart, slotEnd, overlap = 0.45) {
  if (localT < slotStart - overlap * 0.5 || localT > slotEnd + overlap * 0.5) return 0;
  const fadeIn = clamp01((localT - (slotStart - overlap * 0.35)) / (overlap * 0.85));
  const fadeOut = clamp01(((slotEnd + overlap * 0.35) - localT) / (overlap * 0.85));
  return Math.min(sineInOut(fadeIn), sineInOut(fadeOut));
}

/**
 * Romantic Ballad MV WebGL Engine:
 * - Soft, unhurried easing (sine.inOut & power2.out), subtle <=10% bass breath, zero camera shake
 * - Aspect-aware Polaroid sizing (~70% screen width) keeping all faces safely inside 25%-85% height
 * - Strictly 3 gentle transitions: Warm Light Leak cross-dissolve, Dreamy glow dissolve, Warm Cream Bloom
 */
export function initCinematicWebGL({
  canvas,
  videoEl,
  audio,
  filmstrip,
  onChapterEnter,
  onPhotoCaption,
  onClimaxUi,
  onFinaleUi,
  onFrameModeUi,
  onMovieFinished,
  onFinaleDone,
  onFrameCycleDone,
  onLowFpsFallback,
}) {
  const mediaPool = createMediaPool();

  let renderer = null;
  let scene = null;
  let camera = null;
  let composer = null;
  let hdrTarget = null;
  let bloomPass = null;
  let postPass = null;

  let initialized = false;
  let destroyed = false;
  let qualityTier = "high";
  let mode = "idle";

  const palette = createPaletteBlender("intro");
  let skyMat = null;
  let mainLight = null;
  let accentLight = null;
  let particles = null;

  // Groups for Scenes 0..8 & Digital Frame
  let grp0 = null;
  let envProp = null;

  let grp1 = null;
  let introCard = null;
  let introDust = null;

  let grp2 = null;
  let ch1MainCards = [];
  let ch1BgCards = [];

  let grp3 = null;
  let stringProp = null;
  let stringCards = [];

  let grp4 = null;
  let nightProp = null;
  let nightCards = [];

  let grp5 = null;
  let videoProp = null;
  let ch4PhotoCards = [];

  let grp6 = null;
  let bestCards = [];
  let bestPetals = null;

  let grp7 = null;
  let heartCollage = null;
  let skyLanterns = null;

  let grp8 = null;
  let heroFinaleCard = null;
  let heroDust = null;
  let finalePetals = null;
  let finaleLanternsRef = null;
  let finaleElapsedSec = 0;

  let grpFrame = null;
  let frameSpotCard = null;
  let frameRingCards = [];

  let allGroups = [];

  function photoById(id) {
    return ALL_PHOTOS.find((p) => p.id === id) || ALL_PHOTOS[0];
  }

  /** Compute safe camera Z so any object of width W & height H stays within comfortable viewport ratios */
  function safeDistFor(worldW = 1.45, worldH = 1.9, maxWRatio = 0.72, maxHRatio = 0.56) {
    const vFovRad = (45 * Math.PI) / 180;
    const tanHalf = Math.tan(vFovRad * 0.5);
    const aspect = camera ? camera.aspect : 390 / 844;
    const zForH = worldH / (2 * tanHalf * maxHRatio);
    const zForW = worldW / (2 * tanHalf * aspect * maxWRatio);
    return Math.max(4.0, zForH, zForW);
  }

  function initThree() {
    if (initialized) return true;
    try {
      renderer = new THREE.WebGLRenderer({
        canvas,
        antialias: true,
        powerPreference: "high-performance",
        alpha: false,
      });
    } catch {
      return false;
    }

    const w = window.innerWidth;
    const h = window.innerHeight;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w, h, false);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.02;

    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(45, w / Math.max(1, h), 0.1, 60);
    camera.position.set(0, 0, safeDistFor(1.45, 1.9, 0.72, 0.54));

    skyMat = new THREE.ShaderMaterial({
      uniforms: {
        uTopColor: { value: new THREE.Color("#241014") },
        uBotColor: { value: new THREE.Color("#15090b") },
        uAccentColor: { value: new THREE.Color("#d9b26f") },
        uSpotGlow: { value: 0.35 },
        uSpotPos: { value: new THREE.Vector2(0.5, 0.52) },
        uTime: { value: 0 },
      },
      vertexShader: BG_SKY_VERT,
      fragmentShader: BG_SKY_FRAG,
      depthWrite: false,
      depthTest: false,
    });
    const skyQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), skyMat);
    skyQuad.frustumCulled = false;
    skyQuad.renderOrder = -100;
    scene.add(skyQuad);

    const hemi = new THREE.HemisphereLight("#ffe8d2", "#1a0d10", 1.15);
    scene.add(hemi);
    mainLight = new THREE.DirectionalLight("#ffe2b8", 1.25);
    mainLight.position.set(1.2, 2.2, 4.2);
    scene.add(mainLight);
    accentLight = new THREE.PointLight("#f4b6c2", 1.2, 16);
    accentLight.position.set(0, 0.3, 3.2);
    scene.add(accentLight);

    particles = createAmbientParticles(160);
    scene.add(particles.points);

    buildScenes();

    const pr = Math.min(window.devicePixelRatio || 1, 2);
    hdrTarget = new THREE.WebGLRenderTarget(Math.round(w * pr), Math.round(h * pr), {
      type: THREE.HalfFloatType,
    });
    composer = new EffectComposer(renderer, hdrTarget);
    composer.addPass(new RenderPass(scene, camera));
    bloomPass = new UnrealBloomPass(new THREE.Vector2(w, h), 0.32, 0.44, 1.04);
    composer.addPass(bloomPass);
    postPass = new ShaderPass(CinemaPostShader);
    composer.addPass(postPass);
    composer.setSize(w, h);

    window.addEventListener("resize", handleResize, { passive: true });
    initialized = true;
    return true;
  }

  function buildScenes() {
    // SCENE 0: Opening 3D Envelope + Soft Melting Seal
    grp0 = new THREE.Group();
    envProp = createEnvelopeProp();
    grp0.add(envProp.group);

    // SCENE 1: 9/9 — GPU Golden Dust -> p23
    grp1 = new THREE.Group();
    const introPhoto = photoById("p23");
    introCard = mediaPool.createPolaroidCard(introPhoto, { enableBack: false });
    introCard.group.scale.setScalar(1.36);
    introCard.group.position.set(0, 0.04, 0.0);
    grp1.add(introCard.group);

    introDust = createPhotoDustConvergence(introPhoto, 1.0, 1.28, introCard.winAspect, { scatterMode: "swirl" });
    introDust.points.scale.setScalar(1.36);
    introDust.points.position.set(0, 0.04, 0.04);
    grp1.add(introDust.points);

    // SCENE 2: 九月 — Centered Main Polaroids (p08, p11, p12, p13, p03, p14) + Distant Blurred Bokeh Cards
    grp2 = new THREE.Group();
    ch1MainCards = CH1_SLOTS.map((slot) => {
      const card = mediaPool.createPolaroidCard(photoById(slot.pid), { enableBack: false });
      card.group.scale.setScalar(1.2);
      card.group.position.set(0, 0.04, 0.15);
      card.group.visible = false;
      grp2.add(card.group);
      return card;
    });
    const bgSlots = [
      { pid: "p11", x: -0.92, y: 0.42, z: -2.8, r: -0.14 },
      { pid: "p03", x: 0.95, y: -0.34, z: -3.2, r: 0.12 },
      { pid: "p14", x: -0.58, y: -0.92, z: -3.6, r: -0.09 },
    ];
    ch1BgCards = bgSlots.map((slot) => {
      const card = mediaPool.createPolaroidCard(photoById(slot.pid), { enableBack: false, enableShadow: false });
      card.frontMat.uniforms.uDofMix.value = 1.0;
      card.frontMat.uniforms.uDarkTint.value = 0.88;
      card.group.scale.setScalar(0.92);
      card.group.position.set(slot.x, slot.y, slot.z);
      card.group.rotation.z = slot.r;
      card.group.userData.baseX = slot.x;
      card.group.userData.baseY = slot.y;
      card.setOpacity(0.42);
      grp2.add(card.group);
      return card;
    });

    // SCENE 3: 十月 — Warm Fairy String + 6 Clothespin Photos (camera pans slowly across all 6 slots)
    grp3 = new THREE.Group();
    stringProp = createStringLightsProp(15, 6);
    grp3.add(stringProp.group);
    stringCards = CH2_SLOTS.map((slot, idx) => {
      const card = mediaPool.createPolaroidCard(photoById(slot.pid), { enableBack: false });
      const anchor = stringProp.clips[idx].anchor;
      card.group.position.copy(anchor).add(new THREE.Vector3(0, -0.78, 0.02));
      card.group.scale.setScalar(1.16);
      card.group.userData.anchor = anchor.clone();
      card.group.userData.swayOffset = idx * 1.1;
      grp3.add(card.group);
      return card;
    });

    // SCENE 4: 十一月的夜 — Warm Night Streetlamp Bokeh + Slow Light Snow + 4 Fading Cards
    grp4 = new THREE.Group();
    nightProp = createNightLightsAndSnowProp();
    grp4.add(nightProp.group);
    nightCards = CH3_SLOTS.map((slot) => {
      const card = mediaPool.createPolaroidCard(photoById(slot.pid), { enableBack: false });
      card.group.scale.setScalar(1.22);
      card.group.position.set(0, 0.04, 0.12);
      card.frontMat.uniforms.uGlowColor.value.set("#ffe2b8");
      card.frontMat.uniforms.uRimGlow.value = 0.72;
      card.group.visible = false;
      grp4.add(card.group);
      return card;
    });

    // SCENE 5: 19/11 Video + p21 + p22
    grp5 = new THREE.Group();
    videoProp = createVideoPolaroidProp(videoEl);
    videoProp.group.scale.setScalar(1.28);
    videoProp.group.position.set(0, 0.04, 0.1);
    grp5.add(videoProp.group);
    ch4PhotoCards = CH4_SLOTS.filter((s) => s.pid).map((slot) => {
      const card = mediaPool.createPolaroidCard(photoById(slot.pid), { enableBack: false });
      card.group.scale.setScalar(1.2);
      card.group.position.set(0, 0.04, 0.12);
      card.group.visible = false;
      grp5.add(card.group);
      return card;
    });

    // SCENE 6: 最美的時刻 — Borderless 2.5D Slow Zoom + Falling Petals (p02, p07, p24, p25, p26)
    grp6 = new THREE.Group();
    bestCards = CH5_SLOTS.map((slot) => {
      const photo = photoById(slot.pid);
      const card = mediaPool.createPolaroidCard(photo, { enableBack: false, enableShadow: false, borderless: true });
      card.group.scale.setScalar(1.48);
      card.group.position.set(0, 0.06, 0.0);
      card.group.visible = false;
      grp6.add(card.group);
      return card;
    });
    bestPetals = createPetalRainProp(42);
    grp6.add(bestPetals.group);

    // SCENE 7: Climax 100 天 — 66 Real Photos Heart w/ Soft Edge Glow -> 100 Rising Sky Lanterns
    grp7 = new THREE.Group();
    heartCollage = createDenseHeartCollageProp(ALL_PHOTOS, mediaPool);
    grp7.add(heartCollage.group);
    skyLanterns = createSkyLanternsAscent(100);
    grp7.add(skyLanterns.group);

    // SCENE 8: Finale — Lanterns Become Stars + Dust Converges into Hero p16 + Falling Petals
    grp8 = new THREE.Group();
    heroFinaleCard = mediaPool.createPolaroidCard(HERO_PHOTO, { enableBack: false });
    heroFinaleCard.group.scale.setScalar(1.22);
    heroFinaleCard.group.position.set(0, 0.14, 0.05);
    grp8.add(heroFinaleCard.group);

    heroDust = createPhotoDustConvergence(HERO_PHOTO, 1.18, 1.14, heroFinaleCard.winAspect, {
      scatterMode: "fromSky",
    });
    heroDust.points.scale.setScalar(1.22);
    heroDust.points.position.set(0, 0.14, 0.08);
    grp8.add(heroDust.points);

    finaleLanternsRef = createSkyLanternsAscent(48);
    grp8.add(finaleLanternsRef.group);

    finalePetals = createPetalRainProp(32);
    grp8.add(finalePetals.group);

    // DIGITAL PHOTO FRAME (after movie finishes)
    grpFrame = new THREE.Group();
    frameSpotCard = mediaPool.createPolaroidCard(ALL_PHOTOS[0], { enableBack: true });
    frameSpotCard.group.scale.setScalar(1.28);
    grpFrame.add(frameSpotCard.group);

    frameRingCards = ALL_PHOTOS.map((p, idx) => {
      const card = mediaPool.createPolaroidCard(p, { enableBack: false, enableShadow: false });
      card.frontMat.uniforms.uDofMix.value = 0.85;
      card.frontMat.uniforms.uDarkTint.value = 0.45;
      card.group.scale.setScalar(0.72);
      card.group.userData.orbitIdx = idx;
      grpFrame.add(card.group);
      return card;
    });

    allGroups = [grp0, grp1, grp2, grp3, grp4, grp5, grp6, grp7, grp8, grpFrame];
    allGroups.forEach((g) => {
      g.visible = false;
      scene.add(g);
    });
  }

  function showOnlyGroup(target) {
    for (let i = 0; i < allGroups.length; i++) {
      allGroups[i].visible = allGroups[i] === target;
    }
  }

  function refreshAllCardTextures() {
    const refresh = (card) => {
      if (!card?.photo) return;
      card.syncUniforms(mediaPool.getEntry(card.photo.id));
    };
    refresh(introCard);
    introDust?.sampleFromImage(mediaPool.getEntry("p23")?.thumbImg);
    ch1MainCards.forEach(refresh);
    ch1BgCards.forEach(refresh);
    stringCards.forEach(refresh);
    nightCards.forEach(refresh);
    ch4PhotoCards.forEach(refresh);
    bestCards.forEach(refresh);
    refresh(heroFinaleCard);
    heroDust?.sampleFromImage(mediaPool.getEntry(HERO_PHOTO.id)?.thumbImg);
    refresh(frameSpotCard);
    frameRingCards.forEach(refresh);

    if (heartCollage) {
      const nonHero = ALL_PHOTOS.filter((p) => !p.isHero);
      heartCollage.tiles.forEach((tile, i) => {
        const p = nonHero[(i * 7) % nonHero.length];
        const e = mediaPool.getEntry(p.id);
        if (e?.fullTex) {
          tile.material.map = e.fullTex;
          tile.material.needsUpdate = true;
        }
      });
      const heroE = mediaPool.getEntry(HERO_PHOTO.id);
      if (heroE?.fullTex) {
        heartCollage.heroFront.material.map = heroE.fullTex;
        heartCollage.heroFront.material.needsUpdate = true;
      }
    }
  }

  function handleResize() {
    if (!renderer || !camera || !composer) return;
    const w = window.innerWidth;
    const h = window.innerHeight;
    camera.aspect = w / Math.max(1, h);
    camera.updateProjectionMatrix();
    const pr = qualityTier === "high" ? Math.min(window.devicePixelRatio || 1, 2) : 1;
    renderer.setPixelRatio(pr);
    renderer.setSize(w, h, false);
    hdrTarget?.setSize(Math.round(w * pr), Math.round(h * pr));
    composer.setSize(w, h);
    bloomPass?.setSize(w, h);
  }

  // Runtime State
  let rafId = 0;
  let movieClockStart = 0;
  let movieElapsedSec = 0;
  let climaxLoopElapsed = 0;
  let lastTickMs = performance.now();
  let currentSceneId = "";
  let fpsWindowStart = 0;
  let fpsWindowFrames = 0;
  let lowFpsStreakSec = 0;
  const sceneFpsAccumulator = {};

  let frameElapsedMs = 0;
  let framePausedMs = 0;
  let frameCurrentIdx = 0;
  let frameOrbitAngle = 0;
  let frameCardTime = 0;
  let frameIsFlipped = false;
  let pointerDragRotY = 0;
  let draggingFrame = false;
  let dragPrevX = 0;

  const onCanvasPointerDown = (e) => {
    if (mode !== "frame") return;
    draggingFrame = true;
    dragPrevX = e.clientX;
    framePausedMs = 10000;
  };
  const onCanvasPointerMove = (e) => {
    if (!draggingFrame || mode !== "frame") return;
    const dx = e.clientX - dragPrevX;
    dragPrevX = e.clientX;
    pointerDragRotY += dx * 0.012;
  };
  const onCanvasPointerUp = () => {
    draggingFrame = false;
  };
  canvas?.addEventListener("pointerdown", onCanvasPointerDown);
  window.addEventListener("pointermove", onCanvasPointerMove, { passive: true });
  window.addEventListener("pointerup", onCanvasPointerUp);

  function resetPostFX() {
    if (!postPass) return;
    postPass.uniforms.uLeak.value = 0;
    postPass.uniforms.uDreamy.value = 0;
    postPass.uniforms.uWarmBloom.value = 0;
    postPass.uniforms.uFadeOut.value = 0;
  }

  function updateMovieScene(t, dt, pulse) {
    const gentleBass = Math.min(1, pulse.bass || 0) * 0.1;
    const beatEnergy = pulse.energy || 0.2;

    const sc = getSceneAtTime(t);
    if (sc.id !== currentSceneId) {
      currentSceneId = sc.id;
      palette.setTarget(sc.palette);
      onChapterEnter?.(sc.id, CHAPTER_PALETTES[sc.palette]);
      if (sc.id === "opening" || sc.id === "scene7_climax") {
        onPhotoCaption?.(null);
      }

      if (sc.id === "scene5_video" && videoEl) {
        videoEl.muted = true;
        videoEl.playsInline = true;
        videoEl.currentTime = 0;
        videoEl.play().catch(() => {});
      } else if (videoEl && !videoEl.paused) {
        try {
          videoEl.pause();
        } catch {}
      }
    }

    filmstrip?.setProgress(mapMovieSecToFrame(t), sc.id);

    resetPostFX();
    skyMat.uniforms.uSpotGlow.value = 0.28 + gentleBass * 0.6;
    skyMat.uniforms.uSpotPos.value.set(0.5, 0.5);

    const baseZ = safeDistFor(1.45, 1.85, 0.72, 0.54);
    const camDriftX = Math.sin(t * 0.42) * 0.03;
    const camDriftY = Math.cos(t * 0.35) * 0.02;

    // ==== SCENE 0: Opening Envelope + Soft Wax Melt -> Glowing Light Portal (0.0 -> 1.393s) ====
    if (sc.id === "opening") {
      showOnlyGroup(grp0);
      const local = t;
      const meltT = sineInOut(local / 0.7);
      const flapT = power2Out((local - 0.1) / 0.9);
      const glideT = sineInOut((local - 0.4) / 0.99);

      envProp.sealMesh.scale.set(1 + meltT * 0.18, Math.max(0.42, 1 - meltT * 0.42), 1);
      envProp.sealMesh.position.y = -0.04 - meltT * 0.08;
      envProp.sealMat.opacity = Math.max(0, 1 - meltT * 1.1);

      envProp.flapPivot.rotation.x = -flapT * 2.45;
      envProp.innerGlowMat.opacity = 0.16 + flapT * 0.46;
      envProp.innerGlow.scale.setScalar(0.8 + glideT * 0.48);
      envProp.updateSparks(local / 1.39);

      const paperFade = local > 0.95 ? 1 - sineInOut((local - 0.95) / 0.44) : 1;
      envProp.body.material.transparent = true;
      envProp.body.material.opacity = paperFade;
      envProp.flapMat.transparent = true;
      envProp.flapMat.opacity = paperFade;

      camera.position.set(0, 0.04 * (1 - glideT), baseZ * (1.02 - glideT * 0.34));
      camera.rotation.set(0, 0, 0);

      postPass.uniforms.uWarmBloom.value = local > 0.8 ? clamp01((local - 0.8) / 0.59) : 0;
    }

    // ==== SCENE 1: 9/9 — GPU Golden Dust -> p23 (>=5s Ken Burns) + "2026.09.09 · 我們在一起的第一天" (1.393 -> 6.966s) ====
    else if (sc.id === "scene1_sep9") {
      showOnlyGroup(grp1);
      const dur = 6.966 - 1.393; // 5.573s featured
      const local = t - 1.393;
      camera.position.set(camDriftX * 0.5, camDriftY * 0.5, baseZ);
      camera.rotation.set(0, 0, 0);

      if (local < 0.65) {
        postPass.uniforms.uWarmBloom.value = 1.0 - local / 0.65;
      }

      const dustGather = clamp01(0.12 + (local / 2.6) * 0.88);
      introDust.mat.uniforms.uProgress.value = dustGather;
      introDust.mat.uniforms.uTime.value = t;
      introDust.mat.uniforms.uPointSize.value = 34.0;
      const dustOp = local < 1.9 ? 1.0 : Math.max(0.0, 1.0 - (local - 1.9) / 0.8);
      introDust.mat.uniforms.uOpacity.value = dustOp;
      introDust.points.visible = dustOp > 0.01;

      const cardReveal = sineInOut((local - 0.55) / 1.5);
      const kbAge = clamp01(local / dur);
      introCard.setOpacity(cardReveal);
      introCard.frontMat.uniforms.uDevelop.value = 1.0;
      introCard.frontMat.uniforms.uParallax.value.set(Math.sin(t * 0.6) * 0.012, Math.cos(t * 0.48) * 0.01);
      // Featured >= 5s slow Ken Burns expansion
      introCard.group.scale.setScalar(1.26 + sineInOut(kbAge) * 0.08);
      introCard.group.position.set(0, 0.14, 0);
      introCard.group.rotation.set(0, Math.sin(t * 0.4) * 0.025, 0);

      // Handwritten "2026.09.09 · 我們在一起的第一天" (0.2 -> 2.4s, fades out before photo subtitle enters cleanly)
      const strokeP = sineInOut((local - 0.2) / 1.7);
      const fadeDate = local > 2.3 ? sineInOut((local - 2.3) / 0.45) : 0;
      onChapterEnter?.("scene1_stroke", { strokeProgress: strokeP, fadeOut: fadeDate });

      if (local > 2.65) {
        const capOp = clamp01((local - 2.65) / 0.45) * (local > dur - 0.45 ? clamp01((dur - local) / 0.45) : 1);
        onPhotoCaption?.({ photo: introCard.photo, opacity: capOp, beatEnergy });
      } else {
        onPhotoCaption?.(null);
      }

      if (local > dur - 0.8) {
        postPass.uniforms.uLeak.value = clamp01((local - (dur - 0.8)) / 0.8);
        postPass.uniforms.uLeakSide.value = 1;
      }
    }

    // ==== SCENE 2: 九月 — Centered Polaroids p08..p14 (p14 >=5s Ken Burns) (6.966 -> 27.899s) ====
    else if (sc.id === "scene2_sep") {
      showOnlyGroup(grp2);
      const local = t - 6.966;
      camera.position.set(camDriftX * 0.6, camDriftY * 0.6, baseZ);
      camera.rotation.set(0, 0, 0);

      if (local < 0.45) {
        postPass.uniforms.uLeak.value = 1.0 - local / 0.45;
        postPass.uniforms.uLeakSide.value = 1;
      }

      ch1BgCards.forEach((bg, idx) => {
        const sign = idx % 2 === 0 ? 1 : -1;
        bg.group.position.x = bg.group.userData.baseX + Math.sin(t * 0.25 + idx * 1.4) * 0.14 * sign;
        bg.group.position.y = bg.group.userData.baseY + Math.cos(t * 0.22 + idx) * 0.10;
      });

      let activeCap = null;
      let peakLeak = local > 20.1 ? clamp01((local - 20.1) / 0.83) : 0;

      CH1_SLOTS.forEach((slot, idx) => {
        const c = ch1MainCards[idx];
        const sStart = slot.start - 6.966;
        const sEnd = slot.end - 6.966;
        const slotDur = sEnd - sStart;
        const op = slotOpacityEnvelope(local, sStart, sEnd, 0.62);
        c.group.visible = op > 0.01;
        if (!c.group.visible) return;
        const age = clamp01((local - sStart) / slotDur);
        if (t >= slot.start && t < slot.end + 0.12) {
          activeCap = { photo: c.photo, opacity: op, beatEnergy };
        }
        c.setOpacity(op);
        c.group.position.set(0, 0.08, 0.15 + idx * 0.01);
        c.group.rotation.set(0, Math.sin(t * 0.42 + idx) * 0.03, ((idx % 3) - 1) * 0.018);
        const kbGrow = slot.featured ? 0.085 : 0.04;
        c.group.scale.setScalar(1.18 + (slot.featured ? sineInOut(age) : power2Out(age)) * kbGrow);
        c.frontMat.uniforms.uParallax.value.set(Math.sin(t * 0.58 + idx) * 0.014, Math.cos(t * 0.45 + idx) * 0.01);
        if (idx > 0) {
          peakLeak = Math.max(peakLeak, Math.max(0, 1 - Math.abs(local - sStart) / 0.42) * 0.65);
        }
      });
      onPhotoCaption?.(activeCap);

      if (peakLeak > 0.01) {
        postPass.uniforms.uLeak.value = Math.max(postPass.uniforms.uLeak.value, peakLeak);
        postPass.uniforms.uLeakSide.value = local > 10 ? -1 : 1;
      }
    }

    // ==== SCENE 3: 十月 — Warm Fairy String & Smooth Pan Across All 6 Clips (27.899 -> 49.528s) ====
    else if (sc.id === "scene3_oct") {
      showOnlyGroup(grp3);
      const local = t - 27.899;
      let activeIdx = 0;
      for (let i = 0; i < CH2_SLOTS.length; i++) {
        if (t >= CH2_SLOTS[i].start) activeIdx = i;
      }
      const curSlot = CH2_SLOTS[activeIdx];
      const nextSlot = CH2_SLOTS[Math.min(CH2_SLOTS.length - 1, activeIdx + 1)];
      const curX = stringCards[activeIdx].group.userData.anchor.x;
      const nextX = stringCards[Math.min(stringCards.length - 1, activeIdx + 1)].group.userData.anchor.x;

      // Glide smoothly in the last 0.85s of each card toward the next card
      const timeUntilNext = curSlot.end - t;
      const glideSpan = 0.85;
      const glideRatio = timeUntilNext < glideSpan && activeIdx < CH2_SLOTS.length - 1 ? sineInOut(1 - timeUntilNext / glideSpan) : 0;
      const camX = curX + (nextX - curX) * glideRatio;

      const curCardAge = clamp01((t - curSlot.start) / (curSlot.end - curSlot.start));
      const zoomFactor = curSlot.featured ? 1 - sineInOut(curCardAge) * 0.075 : 0.99;
      camera.position.set(camX, 0.04 + camDriftY * 0.35, baseZ * zoomFactor);
      camera.rotation.set(0, 0, 0);

      stringProp.bulbs.forEach((b) => {
        const nearCam = Math.max(0, 1 - Math.abs(b.basePos.x - camX) * 0.42);
        const gain = 0.85 + nearCam * (0.28 + gentleBass * 0.8);
        b.mat.color.setRGB(1.0 * gain, 0.86 * gain, 0.68 * gain);
        b.haloMat.opacity = 0.22 + nearCam * 0.34;
      });

      const durTotal = 49.528 - 27.899;
      const glowOut = local > durTotal - 0.85 ? sineInOut((local - (durTotal - 0.85)) / 0.85) : 0;
      stringCards.forEach((c, idx) => {
        const dist = Math.abs(c.group.userData.anchor.x - camX);
        const focus = Math.max(0, 1 - dist * 0.58);
        const sway = Math.sin(t * 1.15 + c.group.userData.swayOffset) * 0.028;
        c.group.position.copy(c.group.userData.anchor).add(new THREE.Vector3(0, -0.82, focus * 0.14));
        c.group.rotation.set(0, Math.sin(t * 0.6 + c.group.userData.swayOffset) * 0.03, sway);
        c.group.scale.setScalar(1.10 + focus * 0.10);
        c.frontMat.uniforms.uRimGlow.value = focus * 0.32;
        c.frontMat.uniforms.uMelt.value = 0;
        c.frontMat.uniforms.uParallax.value.set(Math.sin(t * 0.52) * 0.01, Math.cos(t * 0.42) * 0.008);
        c.setOpacity(Math.max(0.7, (idx === activeIdx || focus > 0.4 ? 1 : 0.78) * (1 - glowOut * 0.35)));
      });

      const capOp = (1 - glowOut) * clamp01((t - curSlot.start + 0.35) / 0.45);
      onPhotoCaption?.({ photo: stringCards[activeIdx].photo, opacity: capOp, beatEnergy });

      if (glowOut > 0.01) {
        postPass.uniforms.uDreamy.value = glowOut;
      }
    }

    // ==== SCENE 4: 十一月的夜 — Night Lights + Snow + Brightened Night Cards (49.528 -> 64.180s) ====
    else if (sc.id === "scene4_nov") {
      showOnlyGroup(grp4);
      const local = t - 49.528;
      camera.position.set(camDriftX * 0.5, camDriftY * 0.5, baseZ);
      camera.rotation.set(0, 0, 0);

      if (local < 0.6) {
        postPass.uniforms.uDreamy.value = 1.0 - local / 0.6;
      }

      nightProp.update(dt, t, pulse.bass || 0);

      let activeCap = null;
      CH3_SLOTS.forEach((slot, idx) => {
        const c = nightCards[idx];
        const sStart = slot.start - 49.528;
        const sEnd = slot.end - 49.528;
        const slotDur = sEnd - sStart;
        const op = slotOpacityEnvelope(local, sStart, sEnd, 0.62);
        c.group.visible = op > 0.01;
        if (!c.group.visible) return;
        const age = clamp01((local - sStart) / slotDur);
        if (t >= slot.start && t < slot.end + 0.12) {
          activeCap = { photo: c.photo, opacity: op, beatEnergy };
        }
        c.setOpacity(op);
        c.group.position.set(0, 0.08, 0.12 + idx * 0.01);
        const kbGrow = slot.featured ? 0.085 : 0.042;
        c.group.scale.setScalar(1.18 + (slot.featured ? sineInOut(age) : power2Out(age)) * kbGrow);
        c.frontMat.uniforms.uRimGlow.value = (0.52 + gentleBass * 0.85) * op;
        c.frontMat.uniforms.uParallax.value.set(Math.sin(t * 0.56 + idx) * 0.012, Math.cos(t * 0.42 + idx) * 0.009);
      });
      onPhotoCaption?.(activeCap);

      const durTotal = 64.18 - 49.528;
      if (local > durTotal - 0.85) {
        postPass.uniforms.uWarmBloom.value = clamp01((local - (durTotal - 0.85)) / 0.85);
      }
    }

    // ==== SCENE 5: 19/11 Video + p21 + p22 (64.180 -> 76.382s) ====
    else if (sc.id === "scene5_video") {
      showOnlyGroup(grp5);
      const local = t - 64.18;
      camera.position.set(camDriftX * 0.35, camDriftY * 0.35, baseZ);
      camera.rotation.set(0, 0, 0);

      if (local < 0.55) {
        postPass.uniforms.uWarmBloom.value = 1.0 - local / 0.55;
      }

      // Slot 0: Video v01 (64.180 -> 68.023s)
      const vDur = 68.023 - 64.18;
      const vOp = slotOpacityEnvelope(local, 0, vDur, 0.55);
      videoProp.group.visible = vOp > 0.01;
      let activeCap = null;
      if (videoProp.group.visible) {
        if (videoEl?.readyState >= 2) videoProp.videoTex.needsUpdate = true;
        videoProp.videoMat.uniforms.uOpacity.value = vOp;
        videoProp.videoMat.uniforms.uMelt.value = 0;
        videoProp.videoMat.uniforms.uParallax.value.set(Math.sin(t * 0.5) * 0.008, Math.cos(t * 0.4) * 0.006);
        videoProp.group.position.set(0, 0.08, 0.1);
        videoProp.group.scale.setScalar(1.24 + power2Out(clamp01(local / vDur)) * 0.04);
        if (t < 68.023) {
          activeCap = { photo: VIDEO_CAPTION_OBJ, opacity: vOp, beatEnergy };
        }
      }

      // Slots 1 & 2: p21 & featured p22 (Ken Burns >=5s)
      const photoSlots = CH4_SLOTS.filter((s) => s.pid);
      photoSlots.forEach((slot, idx) => {
        const c = ch4PhotoCards[idx];
        const sStart = slot.start - 64.18;
        const sEnd = slot.end - 64.18;
        const slotDur = sEnd - sStart;
        const op = slotOpacityEnvelope(local, sStart, sEnd, 0.62);
        c.group.visible = op > 0.01;
        if (!c.group.visible) return;
        const age = clamp01((local - sStart) / slotDur);
        if (t >= slot.start) activeCap = { photo: c.photo, opacity: op, beatEnergy };
        c.setOpacity(op);
        c.group.position.set(0, 0.08, 0.12 + idx * 0.01);
        const kbGrow = slot.featured ? 0.085 : 0.04;
        c.group.scale.setScalar(1.18 + (slot.featured ? sineInOut(age) : power2Out(age)) * kbGrow);
        c.frontMat.uniforms.uParallax.value.set(Math.sin(t * 0.55 + idx) * 0.012, Math.cos(t * 0.44 + idx) * 0.009);
      });
      onPhotoCaption?.(activeCap);

      const durTotal = 76.382 - 64.18;
      if (local > durTotal - 0.9) {
        postPass.uniforms.uDreamy.value = clamp01((local - (durTotal - 0.9)) / 0.9);
      }
    }

    // ==== SCENE 6: 最美的時刻 — Full-Frame 2.5D Slow Zoom + Falling Petals (p02, p07, p24, p25, p26) (76.382 -> 94.180s) ====
    else if (sc.id === "scene6_best") {
      showOnlyGroup(grp6);
      const local = t - 76.382;
      const zoomDist = safeDistFor(1.62, 1.9, 0.86, 0.54);
      camera.position.set(camDriftX * 0.4, camDriftY * 0.4, zoomDist);
      camera.rotation.set(0, 0, 0);

      if (local < 0.55) {
        postPass.uniforms.uDreamy.value = 1.0 - local / 0.55;
      }

      bestPetals.update(dt, t, 1.0);

      let activeCap = null;
      CH5_SLOTS.forEach((slot, idx) => {
        const c = bestCards[idx];
        const sStart = slot.start - 76.382;
        const sEnd = slot.end - 76.382;
        const slotDur = sEnd - sStart;
        const op = slotOpacityEnvelope(local, sStart, sEnd, 0.65);
        c.group.visible = op > 0.01;
        if (!c.group.visible) return;
        const age = clamp01((local - sStart) / slotDur);
        if (t >= slot.start && t < slot.end + 0.15) {
          activeCap = { photo: c.photo, opacity: op, beatEnergy };
        }
        c.setOpacity(op);
        c.group.position.set(0, 0.1, 0.05 + idx * 0.02);
        const kbGrow = slot.featured ? 0.11 : 0.065;
        c.group.scale.setScalar(1.36 + sineInOut(age) * kbGrow);
        c.frontMat.uniforms.uParallax.value.set(Math.sin(t * 0.7 + idx) * 0.018, Math.cos(t * 0.55 + idx) * 0.012);
      });
      onPhotoCaption?.(activeCap);

      const durTotal = 94.18 - 76.382;
      if (local > durTotal - 0.85) {
        postPass.uniforms.uLeak.value = clamp01((local - (durTotal - 0.85)) / 0.85);
        postPass.uniforms.uLeakSide.value = -1;
      }
    }

    // ==== SCENE 7: Climax — Heart Collage (第 95–99 天) -> 100 Brush Calligraphy + Sky Lanterns (第 100 天) (94.180 -> 100.0s) ====
    else if (sc.id === "scene7_climax") {
      showOnlyGroup(grp7);
      const local = t - 94.18;
      const heartEnd = 98.371 - 94.18; // 4.191s (days 95..99)
      const climaxDist = safeDistFor(3.2, 3.2, 0.88, 0.60);
      camera.position.set(camDriftX * 0.35, camDriftY * 0.35, climaxDist);
      camera.rotation.set(0, 0, 0);

      if (local < 0.45) {
        postPass.uniforms.uLeak.value = 1.0 - local / 0.45;
        postPass.uniforms.uLeakSide.value = -1;
      }

      const breathScale = 1 + gentleBass * 0.55;

      if (local < heartEnd) {
        // Strictly monotonic 95 -> 99 synchronized 1s/day with t = 94.18..98.37s
        const dayCount = Math.min(99, Math.max(95, Math.floor(t) + 1));
        const assembleT = clamp01(0.32 + 0.68 * sineInOut(local / 1.25));
        heartCollage.group.visible = true;
        heartCollage.group.scale.setScalar(breathScale);
        heartCollage.tiles.forEach((tile) => {
          tile.position.lerpVectors(tile.userData.scatter, tile.userData.target, assembleT);
          tile.material.opacity = clamp01(assembleT * 1.25);
        });
        heartCollage.heroFront.material.opacity = clamp01(assembleT * 1.25);
        heartCollage.rimHaloMat.opacity = clamp01(assembleT) * (0.78 + gentleBass * 2.2);

        skyLanterns.group.visible = false;
        onClimaxUi?.({ count: dayCount, showHandwriting: false, writeProgress: 0, showSubtitles: false });
      } else {
        // Phase B (98.371 -> 100.0s): Counter hits 100 + "100" calligraphy + Sky Lanterns burst up
        const riseDur = 100.0 - 98.371; // 1.629s
        const riseT = clamp01((local - heartEnd) / riseDur);
        const fadeHeart = 1 - sineInOut(riseT / 0.55);
        heartCollage.group.visible = fadeHeart > 0.01;
        if (heartCollage.group.visible) {
          heartCollage.tiles.forEach((tile) => (tile.material.opacity = fadeHeart));
          heartCollage.heroFront.material.opacity = fadeHeart;
          heartCollage.rimHaloMat.opacity = fadeHeart * 0.82;
        }

        skyLanterns.group.visible = true;
        skyLanterns.lanterns.forEach((sp) => {
          const u = sp.userData;
          const p = clamp01((riseT - u.delay * 0.55) / 0.72);
          const ease = power2Out(p);
          sp.position.set(
            u.startPos.x + u.driftX * ease + Math.sin(t * 1.2 + u.swayPhase) * 0.08 * ease,
            u.startPos.y + ease * u.riseSpeed * 0.9,
            u.startPos.z + ease * u.depthDrift
          );
          sp.material.opacity = Math.min(0.96, p * 2.5);
          const scFac = u.baseScale * (1 - ease * 0.22);
          sp.scale.set(scFac, scFac * 1.32, 1);
        });

        const write100Progress = sineInOut(riseT / 0.72);
        onClimaxUi?.({
          count: 100,
          showHandwriting: true,
          writeProgress: write100Progress,
          showSubtitles: riseT > 0.35,
        });
      }
    }
  }

  /** Soft lantern sky backdrop shown during Letter / Interactive Coupons / Next100 screens */
  function updateBackdropMode(dt, pulse) {
    showOnlyGroup(grp7);
    resetPostFX();
    heartCollage.group.visible = false;
    skyLanterns.group.visible = true;
    const climaxDist = safeDistFor(3.2, 3.2, 0.88, 0.62);
    camera.position.set(0, 0, climaxDist);
    camera.rotation.set(0, 0, 0);
    const timeSec = performance.now() * 0.001;
    skyLanterns.lanterns.forEach((sp, i) => {
      const u = sp.userData;
      const cycle = ((timeSec * 0.14 + u.delay) % 1);
      sp.position.set(
        u.startPos.x * 1.15 + Math.sin(timeSec * 0.7 + i) * 0.18,
        -1.6 + cycle * 4.2,
        u.startPos.z - 0.8
      );
      sp.material.opacity = Math.sin(cycle * Math.PI) * 0.58;
      const sc = u.baseScale * 0.75;
      sp.scale.set(sc, sc * 1.32, 1);
    });
  }

  /** Climax 100 WebGL Loop for Story Screen 11: Dense 3D Heart Collage + 100 Sky Lanterns */
  function updateClimaxLoop(dt, pulse) {
    showOnlyGroup(grp7);
    resetPostFX();
    climaxLoopElapsed += dt;
    const gentleBass = Math.min(1, pulse.bass || 0) * 0.1;
    const climaxDist = safeDistFor(3.2, 3.2, 0.88, 0.62);
    const timeSec = climaxLoopElapsed;
    camera.position.set(Math.sin(timeSec * 0.35) * 0.05, Math.cos(timeSec * 0.28) * 0.04, climaxDist);
    camera.rotation.set(0, 0, 0);

    const assembleT = clamp01(0.28 + 0.72 * sineInOut(timeSec / 1.4));
    heartCollage.group.visible = true;
    heartCollage.group.scale.setScalar(1 + gentleBass * 0.6);
    heartCollage.tiles.forEach((tile) => {
      tile.position.lerpVectors(tile.userData.scatter, tile.userData.target, assembleT);
      tile.material.opacity = clamp01(assembleT * 1.15);
    });
    heartCollage.heroFront.material.opacity = clamp01(assembleT * 1.15);
    heartCollage.rimHaloMat.opacity = clamp01(assembleT) * (0.8 + gentleBass * 2.2);

    skyLanterns.group.visible = timeSec > 1.2;
    if (skyLanterns.group.visible) {
      skyLanterns.lanterns.forEach((sp, i) => {
        const u = sp.userData;
        const cycle = (Math.max(0, timeSec - 1.2) * 0.18 + u.delay) % 1;
        sp.position.set(
          u.startPos.x * 1.1 + u.driftX * cycle + Math.sin(timeSec * 0.85 + i) * 0.14,
          -1.45 + cycle * 4.1,
          u.startPos.z - 0.65
        );
        sp.material.opacity = Math.sin(cycle * Math.PI) * 0.78;
        const sc = u.baseScale * (0.85 - cycle * 0.18);
        sp.scale.set(sc, sc * 1.32, 1);
      });
    }
  }

  /** Scene 8: "我愛你" Finale Screen (Shown AFTER Handwritten Letter, BEFORE Coupons) */
  function updateFinaleOnly(dt, pulse) {
    showOnlyGroup(grp8);
    resetPostFX();
    finaleElapsedSec += dt;
    const local = finaleElapsedSec;
    const t = performance.now() * 0.001;
    const gentleBass = Math.min(1, pulse.bass || 0) * 0.1;
    const baseZ = safeDistFor(1.45, 1.85, 0.72, 0.54);
    camera.position.set(Math.sin(t * 0.4) * 0.025, Math.cos(t * 0.34) * 0.018, baseZ);
    camera.rotation.set(0, 0, 0);

    finaleLanternsRef.lanterns.forEach((sp, i) => {
      const u = sp.userData;
      const starLift = 1.6 + local * 0.45;
      sp.position.set(u.startPos.x * 1.25 + u.driftX * 1.15, u.startPos.y + starLift, -2.4 - (i % 5) * 0.45);
      sp.material.opacity = Math.max(0.14, 0.72 - local * 0.08);
      const tiny = u.baseScale * 0.42;
      sp.scale.set(tiny, tiny * 1.32, 1);
    });

    finalePetals.update(dt, t, 0.9);

    const dustConverge = clamp01(0.22 + 0.78 * sineInOut(local / 1.45));
    heroDust.mat.uniforms.uProgress.value = dustConverge;
    heroDust.mat.uniforms.uTime.value = t;
    heroDust.mat.uniforms.uPointSize.value = 36.0;
    const hDustOp = local < 1.1 ? 1.0 : Math.max(0.0, 1.0 - (local - 1.1) / 0.85);
    heroDust.mat.uniforms.uOpacity.value = hDustOp;
    heroDust.points.visible = hDustOp > 0.01;

    const heroReveal = sineInOut((local - 0.2) / 1.35);
    heroFinaleCard.setOpacity(heroReveal);
    heroFinaleCard.frontMat.uniforms.uDevelop.value = 1.0;
    heroFinaleCard.frontMat.uniforms.uParallax.value.set(Math.sin(t * 0.45) * 0.01, Math.cos(t * 0.4) * 0.008);
    heroFinaleCard.frontMat.uniforms.uRimGlow.value = (0.42 + gentleBass * 3.2) * heroReveal;
    skyMat.uniforms.uSpotGlow.value = 0.25 + gentleBass * 2.5;

    heroFinaleCard.group.position.set(0, 0.18, 0.05);
    heroFinaleCard.group.scale.setScalar(1.22 + Math.min(0.06, local * 0.012));
    heroFinaleCard.group.rotation.set(0, Math.sin(t * 0.35) * 0.02, 0.01);

    onFinaleUi?.({
      show: true,
      writeProgress: sineInOut((local - 0.6) / 2.0),
      heartBeatScale: 1 + gentleBass * 0.85,
    });
  }

  /** Autonomous WebGL Digital Photo Frame Mode */
  function updateFrameMode(dtMs, pulse) {
    showOnlyGroup(grpFrame);
    resetPostFX();
    const dt = dtMs / 1000;
    const gentleBass = Math.min(1, pulse.bass || 0) * 0.1;

    if (framePausedMs > 0) {
      framePausedMs = Math.max(0, framePausedMs - dtMs);
    } else {
      frameElapsedMs += dtMs;
      frameCardTime += dt;
      frameOrbitAngle += dt * ((Math.PI * 2) / 48);

      if (frameCardTime >= 7.0) {
        frameCardTime = 0;
        frameCurrentIdx = (frameCurrentIdx + 1) % ALL_PHOTOS.length;
        frameIsFlipped = false;
      } else {
        frameIsFlipped = frameCardTime >= 3.5;
      }
    }

    const activePhoto = ALL_PHOTOS[frameCurrentIdx];
    const activeEntry = mediaPool.getEntry(activePhoto.id);
    if (activeEntry) frameSpotCard.syncUniforms(activeEntry);
    palette.setTarget(activePhoto.chapter || "climax");

    const targetRotY = (frameIsFlipped ? Math.PI : 0) + pointerDragRotY;
    frameSpotCard.group.rotation.y += (targetRotY - frameSpotCard.group.rotation.y) * Math.min(1, dt * 5.0);
    const kenBurnsZoom = frameIsFlipped ? 1.0 : 1.0 + Math.min(0.06, frameCardTime * 0.016);
    frameSpotCard.group.scale.setScalar(1.26 * kenBurnsZoom);
    frameSpotCard.group.position.set(0, 0.04, 0.35);
    frameSpotCard.frontMat.uniforms.uDofMix.value = 0.0;
    frameSpotCard.frontMat.uniforms.uDevelop.value = 1.0;

    const total = frameRingCards.length;
    for (let i = 0; i < total; i++) {
      const c = frameRingCards[i];
      const theta = (i / total) * Math.PI * 2 + frameOrbitAngle;
      const rx = Math.sin(theta) * 1.9;
      const rz = -3.4 + Math.cos(theta) * 1.8;
      const ry = Math.sin(theta * 2.0) * 1.5 + (i % 2 === 0 ? 0.55 : -0.55);
      c.group.position.set(rx, ry, rz);
      c.group.rotation.y = Math.sin(theta + frameOrbitAngle) * 0.28;
      c.frontMat.uniforms.uDofMix.value = 0.9;
      c.setOpacity(rz < -3.8 ? 0.34 : 0.56);
    }

    camera.position.set(Math.sin(frameOrbitAngle * 0.5) * 0.12, 0, safeDistFor(1.45, 1.85, 0.72, 0.54) * (1 - gentleBass * 0.12));
    camera.rotation.set(0, 0, 0);

    onFrameModeUi?.({
      photo: activePhoto,
      flipped: frameIsFlipped,
      pausedSec: Math.ceil(framePausedMs / 1000),
      cycleSecLeft: Math.max(0, Math.ceil((60000 - frameElapsedMs) / 1000)),
    });

    if (frameElapsedMs >= 60000) {
      onFrameCycleDone?.();
    }
  }

  let overrideTime = null;
  function renderFrame(now) {
    if (destroyed || mode === "idle") {
      rafId = 0;
      return;
    }

    // Never count hidden/background frames toward FPS fallback; wait softly until visible
    if (document.visibilityState !== "visible") {
      fpsWindowStart = 0;
      fpsWindowFrames = 0;
      lowFpsStreakSec = 0;
      lastTickMs = now;
      rafId = requestAnimationFrame(renderFrame);
      return;
    }

    const dtMs = Math.min(80, Math.max(1, now - lastTickMs));
    const dt = dtMs / 1000;
    lastTickMs = now;

    // Continuous visibility-safe FPS monitor: fallback ONLY when FPS < 20 for 3 consecutive visible seconds
    if (overrideTime === null && mode === "movie" && !navigator.webdriver) {
      if (!fpsWindowStart) fpsWindowStart = now;
      fpsWindowFrames++;
      const winSec = (now - fpsWindowStart) / 1000;
      if (winSec >= 1.0) {
        const measuredFps = fpsWindowFrames / winSec;
        if (measuredFps < 20) {
          lowFpsStreakSec += winSec;
          if (lowFpsStreakSec >= 3.0) {
            stop();
            onLowFpsFallback?.(measuredFps);
            return;
          }
        } else {
          lowFpsStreakSec = 0;
          if (measuredFps < 40 && qualityTier === "high") {
            qualityTier = "medium";
            particles.setActiveFraction(0.5);
            if (bloomPass) bloomPass.strength *= 0.6;
            handleResize();
          }
        }
        fpsWindowStart = now;
        fpsWindowFrames = 0;
      }
    }

    if (mode === "movie") {
      movieElapsedSec = overrideTime !== null ? overrideTime : (now - movieClockStart) / 1000;
    }
    const pulse = audio.getBeatPulse(now, overrideTime !== null ? overrideTime : movieElapsedSec);
    const gentleBass = Math.min(1, pulse.bass || 0) * 0.1;

    const fpsBucketKey = mode === "frame" ? "frame_mode" : mode === "finale" ? "scene8_finale" : currentSceneId || "opening";
    if (!sceneFpsAccumulator[fpsBucketKey]) {
      sceneFpsAccumulator[fpsBucketKey] = { frames: 0, sec: 0 };
    }
    sceneFpsAccumulator[fpsBucketKey].frames += 1;
    sceneFpsAccumulator[fpsBucketKey].sec += dt;

    const col = palette.update(dt);
    skyMat.uniforms.uTopColor.value.copy(col.bgTop);
    skyMat.uniforms.uBotColor.value.copy(col.bgBot);
    skyMat.uniforms.uAccentColor.value.copy(col.accent);
    skyMat.uniforms.uTime.value = now * 0.001;

    mainLight.color.copy(col.light);
    accentLight.color.copy(col.accent);
    accentLight.intensity = 1.05 + gentleBass * 0.9;

    if (bloomPass) {
      const tierMult = qualityTier === "high" ? 1.0 : 0.6;
      bloomPass.strength = (col.bloomStrength + gentleBass * 0.35) * tierMult;
    }

    particles.update(dt, pulse.bass || 0, col.particle, 0.025, 0.16);

    if (mode === "movie") {
      updateMovieScene(movieElapsedSec, dt, pulse);
      if (overrideTime === null && movieElapsedSec >= MOVIE_DURATION_SEC) {
        onMovieFinished?.();
        return;
      }
    } else if (mode === "backdrop") {
      updateBackdropMode(dt, pulse);
    } else if (mode === "climax_loop") {
      updateClimaxLoop(dt, pulse);
    } else if (mode === "finale") {
      updateFinaleOnly(dt, pulse);
      if (overrideTime === null && finaleElapsedSec >= 5.6) {
        onFinaleDone?.();
        return;
      }
    } else if (mode === "frame") {
      updateFrameMode(dtMs, pulse);
    }

    if (postPass) postPass.uniforms.uTime.value = now * 0.001;
    composer.render();

    rafId = requestAnimationFrame(renderFrame);
  }

  async function startMovie(startAtSec = 0, { deterministic = false } = {}) {
    if (!initThree()) {
      onLowFpsFallback?.(0);
      return false;
    }
    await mediaPool.preloadAll();
    refreshAllCardTextures();

    mode = "movie";
    overrideTime = deterministic ? startAtSec : null;
    movieElapsedSec = startAtSec;
    movieClockStart = performance.now() - startAtSec * 1000;
    lastTickMs = performance.now();
    currentSceneId = "";
    fpsWindowStart = 0;
    fpsWindowFrames = 0;
    lowFpsStreakSec = 0;

    onPhotoCaption?.(null);
    onFinaleUi?.({ show: false });
    onClimaxUi?.({ count: 0, showHandwriting: false });

    if (rafId) cancelAnimationFrame(rafId);
    renderFrame(performance.now());
    return true;
  }

  async function startBackdropMode() {
    if (!initThree()) return false;
    await mediaPool.preloadAll();
    mode = "backdrop";
    overrideTime = null;
    palette.setTarget("finale");
    lastTickMs = performance.now();
    if (rafId) cancelAnimationFrame(rafId);
    renderFrame(performance.now());
    return true;
  }

  async function startClimaxLoop() {
    if (!initThree()) return false;
    await mediaPool.preloadAll();
    refreshAllCardTextures();
    mode = "climax_loop";
    overrideTime = null;
    climaxLoopElapsed = 0;
    palette.setTarget("climax");
    lastTickMs = performance.now();
    if (rafId) cancelAnimationFrame(rafId);
    renderFrame(performance.now());
    return true;
  }

  async function startFinaleOnly({ deterministicSec = null } = {}) {
    if (!initThree()) return false;
    await mediaPool.preloadAll();
    refreshAllCardTextures();
    mode = "finale";
    overrideTime = deterministicSec;
    finaleElapsedSec = deterministicSec || 0;
    palette.setTarget("finale");
    onPhotoCaption?.(null);
    onClimaxUi?.({ count: 0, showHandwriting: false });
    lastTickMs = performance.now();
    if (rafId) cancelAnimationFrame(rafId);
    renderFrame(performance.now());
    return true;
  }

  async function startFrameMode({ photoIdx = 0, flipped = false } = {}) {
    if (!initThree()) {
      onLowFpsFallback?.(0);
      return false;
    }
    await mediaPool.preloadAll();
    refreshAllCardTextures();

    mode = "frame";
    overrideTime = null;
    fpsWindowStart = 0;
    lowFpsStreakSec = 0;
    frameElapsedMs = 0;
    framePausedMs = flipped ? 10000 : 0;
    frameCurrentIdx = photoIdx % ALL_PHOTOS.length;
    frameCardTime = flipped ? 4.2 : 0.4;
    frameIsFlipped = flipped;
    pointerDragRotY = 0;
    onPhotoCaption?.(null);
    onFinaleUi?.({ show: false });
    onClimaxUi?.({ count: 0, showHandwriting: false });

    if (rafId) cancelAnimationFrame(rafId);
    lastTickMs = performance.now();
    renderFrame(performance.now());
    return true;
  }

  function stop() {
    mode = "idle";
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
  }

  function getFpsReport() {
    const out = {};
    for (const [k, v] of Object.entries(sceneFpsAccumulator)) {
      out[k] = v.sec > 0 ? Number((v.frames / v.sec).toFixed(1)) : 0;
    }
    return { qualityTier, perSceneFps: out };
  }

  return {
    preloadAll: () => mediaPool.preloadAll(),
    startMovie,
    startBackdropMode,
    startClimaxLoop,
    startFinaleOnly,
    startFrameMode,
    pauseFrameMode10s: () => {
      if (mode === "frame") framePausedMs = 10000;
    },
    stop,
    getFpsReport,
    getState: () => ({
      mode,
      qualityTier,
      movieElapsedSec,
      currentSceneId,
      frameIsFlipped,
      framePhotoId: ALL_PHOTOS[frameCurrentIdx]?.id,
    }),
    destroy() {
      destroyed = true;
      stop();
      window.removeEventListener("resize", handleResize);
      canvas?.removeEventListener("pointerdown", onCanvasPointerDown);
      window.removeEventListener("pointermove", onCanvasPointerMove);
      window.removeEventListener("pointerup", onCanvasPointerUp);
      renderer?.dispose();
    },
  };
}
