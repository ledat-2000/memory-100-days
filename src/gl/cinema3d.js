import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";

import { ALL_PHOTOS, CHAPTERS, HERO_PHOTO, VOICE_ENABLED } from "../config.js";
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

/** Ballad Phrase-Aligned Timeline (~39.8s total; every featured photo stays >= 1.85s) */
export const FILM_TIMELINE = [
  { id: "opening", palette: "intro", start: 0.0, end: 1.9, frameStart: 0, frameEnd: 1 },
  { id: "scene1_sep9", palette: "intro", start: 1.9, end: 5.7, frameStart: 1, frameEnd: 8 },
  { id: "scene2_sep", palette: "ch1", start: 5.7, end: 11.4, frameStart: 8, frameEnd: 21 },
  { id: "scene3_oct", palette: "ch2", start: 11.4, end: 17.1, frameStart: 22, frameEnd: 52 },
  { id: "scene4_nov", palette: "ch3", start: 17.1, end: 24.5, frameStart: 53, frameEnd: 70 },
  { id: "scene5_video", palette: "ch4_video", start: 24.5, end: 28.3, frameStart: 71, frameEnd: 72 },
  { id: "scene6_best", palette: "ch5_best", start: 28.3, end: 32.1, frameStart: 73, frameEnd: 90 },
  { id: "scene7_climax", palette: "climax", start: 32.1, end: 36.1, frameStart: 91, frameEnd: 100 },
  { id: "scene8_finale", palette: "finale", start: 36.1, end: 39.8, frameStart: 100, frameEnd: 100 },
];

export const MOVIE_DURATION_SEC = FILM_TIMELINE[FILM_TIMELINE.length - 1].end;

export function mapMovieSecToFrame(sec) {
  for (let i = 0; i < FILM_TIMELINE.length; i++) {
    const s = FILM_TIMELINE[i];
    if (sec <= s.end || i === FILM_TIMELINE.length - 1) {
      const span = Math.max(0.01, s.end - s.start);
      const t = Math.max(0, Math.min(1, (sec - s.start) / span));
      return s.frameStart + (s.frameEnd - s.frameStart) * t;
    }
  }
  return 100;
}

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
  onScene6Caption,
  onClimaxUi,
  onFinaleUi,
  onFrameModeUi,
  onMovieFinished,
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
  let voiceStartedInFinale = false;
  let voicePlayingNow = false;
  let voiceRmsSmooth = 0;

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

    // SCENE 2: 九月 — Centered Main Polaroid (~70% screen) + 3 Distant Dark Blurred Background Cards
    grp2 = new THREE.Group();
    ch1MainCards = ["p14", "p12", "p13"].map((pid) => {
      const card = mediaPool.createPolaroidCard(photoById(pid), { enableBack: false });
      card.group.scale.setScalar(1.24);
      card.group.position.set(0, -0.06, 0.15);
      card.group.visible = false;
      grp2.add(card.group);
      return card;
    });
    const bgSlots = [
      { pid: "p08", x: -0.92, y: 0.42, z: -2.8, r: -0.14 },
      { pid: "p03", x: 0.95, y: -0.34, z: -3.2, r: 0.12 },
      { pid: "p11", x: -0.58, y: -0.92, z: -3.6, r: -0.09 },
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

    // SCENE 3: 十月 — Warm Fairy String + Clothespin Photos (camera pans slowly between 3 hero slots)
    grp3 = new THREE.Group();
    stringProp = createStringLightsProp(13, 5);
    grp3.add(stringProp.group);
    const ch2Seq = ["p15", "p16", "p18", "p20", "p19"];
    stringCards = ch2Seq.map((pid, idx) => {
      const card = mediaPool.createPolaroidCard(photoById(pid), { enableBack: false });
      const anchor = stringProp.clips[idx].anchor;
      card.group.position.copy(anchor).add(new THREE.Vector3(0, -0.78, 0.02));
      card.group.scale.setScalar(1.18);
      card.group.userData.anchor = anchor.clone();
      card.group.userData.swayOffset = idx * 1.1;
      grp3.add(card.group);
      return card;
    });

    // SCENE 4: 十一月的夜 — Warm Night Streetlamp Bokeh + Slow Light Snow + 4 Fading Cards
    grp4 = new THREE.Group();
    nightProp = createNightLightsAndSnowProp();
    grp4.add(nightProp.group);
    nightCards = ["p05", "p06", "p09", "p04"].map((pid) => {
      const card = mediaPool.createPolaroidCard(photoById(pid), { enableBack: false });
      card.group.scale.setScalar(1.26);
      card.group.position.set(0, -0.06, 0.12);
      card.frontMat.uniforms.uGlowColor.value.set("#ffe2b8");
      card.frontMat.uniforms.uRimGlow.value = 0.72;
      card.group.visible = false;
      grp4.add(card.group);
      return card;
    });

    // SCENE 5: 19/11 Video — Centered Clean Warm Polaroid
    grp5 = new THREE.Group();
    videoProp = createVideoPolaroidProp(videoEl);
    videoProp.group.scale.setScalar(1.36);
    videoProp.group.position.set(0, -0.05, 0.1);
    grp5.add(videoProp.group);

    // SCENE 6: 最美的時刻 — Near-Fullscreen 2.5D Slow Zoom + Falling Petals
    grp6 = new THREE.Group();
    bestCards = ["p07", "p24"].map((pid) => {
      const photo = photoById(pid);
      const card = mediaPool.createPolaroidCard(photo, { enableBack: false, enableShadow: false, borderless: true });
      card.group.scale.setScalar(1.56);
      card.group.position.set(0, -0.02, 0.0);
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
  let lastTickMs = performance.now();
  let currentSceneId = "";
  let fpsMonitorActive = false;
  let fpsStartMs = 0;
  let fpsFrames = 0;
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
    // Strictly subtle <= 10% bass breath (zero shake, zero rapid strobing!)
    const gentleBass = Math.min(1, pulse.bass || 0) * 0.1;

    const sc = getSceneAtTime(t);
    if (sc.id !== currentSceneId) {
      currentSceneId = sc.id;
      palette.setTarget(sc.palette);
      onChapterEnter?.(sc.id, CHAPTER_PALETTES[sc.palette]);
      if (sc.id !== "scene6_best") onScene6Caption?.(null);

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

      if (sc.id === "scene8_finale" && VOICE_ENABLED && !voiceStartedInFinale && audio?.playVoiceTrack) {
        voiceStartedInFinale = true;
        voicePlayingNow = true;
        audio.playVoiceTrack("voice.mp3", {
          onRms: (rms) => {
            voiceRmsSmooth += (rms - voiceRmsSmooth) * 0.25;
          },
          onEnded: () => {
            voicePlayingNow = false;
            voiceRmsSmooth = 0;
          },
        });
      }
    }

    filmstrip?.setProgress(mapMovieSecToFrame(t), sc.id);

    resetPostFX();
    skyMat.uniforms.uSpotGlow.value = 0.28 + gentleBass * 0.6;
    skyMat.uniforms.uSpotPos.value.set(0.5, 0.5);

    const baseZ = safeDistFor(1.45, 1.85, 0.72, 0.54);

    // Subtle 2.5D camera breathing drift (slow, smooth, zero jitter)
    const camDriftX = Math.sin(t * 0.45) * 0.032;
    const camDriftY = Math.cos(t * 0.38) * 0.022;

    // ==== SCENE 0: Opening Envelope + Soft Wax Melt -> Glowing Light Portal (0.0 -> 1.9s) ====
    if (sc.id === "opening") {
      showOnlyGroup(grp0);
      const local = t; // 0 -> 1.9s
      const meltT = sineInOut(local / 0.85);
      const flapT = power2Out((local - 0.12) / 1.15);
      const glideT = sineInOut((local - 0.55) / 1.35);

      // Soft wax melting flatten & dissolve (NO shattering shards)
      envProp.sealMesh.scale.set(1 + meltT * 0.18, Math.max(0.42, 1 - meltT * 0.42), 1);
      envProp.sealMesh.position.y = -0.04 - meltT * 0.08;
      envProp.sealMat.opacity = Math.max(0, 1 - meltT * 1.1);

      // Slow opening flap revealing gentle warm golden crease + rising gold sparks
      envProp.flapPivot.rotation.x = -flapT * 2.45;
      envProp.innerGlowMat.opacity = 0.16 + flapT * 0.46;
      envProp.innerGlow.scale.setScalar(0.8 + glideT * 0.48);
      envProp.updateSparks(local / 1.8);

      // Fade paper envelope body gently out in last 0.55s so zero beige block ever covers camera
      const paperFade = local > 1.35 ? 1 - sineInOut((local - 1.35) / 0.55) : 1;
      envProp.body.material.transparent = true;
      envProp.body.material.opacity = paperFade;
      envProp.flapMat.transparent = true;
      envProp.flapMat.opacity = paperFade;

      camera.position.set(0, 0.04 * (1 - glideT), baseZ * (1.02 - glideT * 0.34));
      camera.rotation.set(0, 0, 0);

      // Soft warm cream-white glow bloom bridges straight into Scene 1's floating dust
      postPass.uniforms.uWarmBloom.value = local > 1.1 ? clamp01((local - 1.1) / 0.8) : 0;
    }

    // ==== SCENE 1: 9/9 — GPU Golden Dust Converges Slowly (3s) -> p23 + Handwritten Date (1.9 -> 5.7s) ====
    else if (sc.id === "scene1_sep9") {
      showOnlyGroup(grp1);
      const local = t - 1.9; // 0 -> 3.8s
      camera.position.set(camDriftX * 0.5, camDriftY * 0.5, baseZ);
      camera.rotation.set(0, 0, 0);

      // Bloom tails gently down in first 0.55s cleanly connecting from Envelope
      if (local < 0.55) {
        postPass.uniforms.uWarmBloom.value = 1.0 - local / 0.55;
      }

      const dustGather = clamp01(0.12 + (local / 2.85) * 0.88);
      introDust.mat.uniforms.uProgress.value = dustGather;
      introDust.mat.uniforms.uTime.value = t;
      introDust.mat.uniforms.uPointSize.value = 34.0;
      const dustOp = local < 1.85 ? 1.0 : Math.max(0.0, 1.0 - (local - 1.85) / 0.7);
      introDust.mat.uniforms.uOpacity.value = dustOp;
      introDust.points.visible = dustOp > 0.01;

      const cardReveal = sineInOut((local - 0.5) / 1.8);
      introCard.setOpacity(cardReveal);
      introCard.frontMat.uniforms.uDevelop.value = 1.0;
      introCard.frontMat.uniforms.uParallax.value.set(Math.sin(t * 0.65) * 0.012, Math.cos(t * 0.52) * 0.01);
      introCard.group.scale.setScalar(1.34 + power2Out(local / 3.8) * 0.04);
      introCard.group.position.set(0, 0.08, 0);
      introCard.group.rotation.set(0, Math.sin(t * 0.4) * 0.025, 0);

      // Handwritten "2026.09.09" draws cleanly below photo over 0.25 -> 2.3s
      const strokeP = sineInOut((local - 0.25) / 2.0);
      const fadeDate = local > 3.25 ? sineInOut((local - 3.25) / 0.55) : 0;
      onChapterEnter?.("scene1_stroke", { strokeProgress: strokeP, fadeOut: fadeDate });

      // Cross-dissolve + gentle Light Leak at end of Scene 1
      if (local > 3.0) {
        postPass.uniforms.uLeak.value = clamp01((local - 3.0) / 0.8);
        postPass.uniforms.uLeakSide.value = 1;
      }
    }

    // ==== SCENE 2: 九月 — Centered Main Polaroid (~70%) + 3 Distant Dark Blurred Cards (5.7 -> 11.4s) ====
    else if (sc.id === "scene2_sep") {
      showOnlyGroup(grp2);
      const local = t - 5.7; // 0 -> 5.7s
      camera.position.set(camDriftX * 0.6, camDriftY * 0.6, baseZ);
      camera.rotation.set(0, 0, 0);

      if (local < 0.45) {
        postPass.uniforms.uLeak.value = 1.0 - local / 0.45;
        postPass.uniforms.uLeakSide.value = 1;
      }

      // Background blurred dark cards drift super slowly in soft bokeh depth
      ch1BgCards.forEach((bg, idx) => {
        const sign = idx % 2 === 0 ? 1 : -1;
        bg.group.position.x = bg.group.userData.baseX + Math.sin(t * 0.25 + idx * 1.4) * 0.14 * sign;
        bg.group.position.y = bg.group.userData.baseY + Math.cos(t * 0.22 + idx) * 0.10;
      });

      // 3 main photos: each visible >= 1.9s cleanly centered in 25%-85% vertical safe band
      const slotDur = 1.9;
      ch1MainCards.forEach((c, idx) => {
        const sStart = idx * slotDur;
        const sEnd = (idx + 1) * slotDur;
        const op = slotOpacityEnvelope(local, sStart, sEnd, 0.65);
        c.group.visible = op > 0.01;
        if (!c.group.visible) return;
        const cardAge = clamp01((local - sStart) / slotDur);
        c.setOpacity(op);
        c.group.position.set(0, -0.06, 0.15 + idx * 0.01);
        c.group.rotation.set(0, Math.sin(t * 0.45 + idx) * 0.03, (idx - 1) * 0.02);
        c.group.scale.setScalar(1.22 + power2Out(cardAge) * 0.045);
        c.frontMat.uniforms.uParallax.value.set(Math.sin(t * 0.6 + idx) * 0.014, Math.cos(t * 0.48 + idx) * 0.01);
      });

      // Soft warm light leak bursts gently on swap points ~1.9s & ~3.8s & ~5.2s
      const leak1 = Math.max(0, 1 - Math.abs(local - 1.9) / 0.45);
      const leak2 = Math.max(0, 1 - Math.abs(local - 3.8) / 0.45);
      const leakOut = local > 5.0 ? clamp01((local - 5.0) / 0.7) : 0;
      const peakLeak = Math.max(leak1 * 0.75, leak2 * 0.75, leakOut);
      if (peakLeak > 0.01) {
        postPass.uniforms.uLeak.value = Math.max(postPass.uniforms.uLeak.value, peakLeak);
        postPass.uniforms.uLeakSide.value = local > 2.8 ? -1 : 1;
      }
    }

    // ==== SCENE 3: 十月 — Warm Fairy String Lights & Slow Horizontal Glide (11.4 -> 17.1s) ====
    else if (sc.id === "scene3_oct") {
      showOnlyGroup(grp3);
      const local = t - 11.4; // 0 -> 5.7s
      // Gently glide between 3 hero centers (-1.68 -> 0.0 -> +1.68) with soft plateau stops
      let camX = 0;
      if (local < 1.9) {
        camX = -1.68;
      } else if (local < 2.85) {
        camX = -1.68 + sineInOut((local - 1.9) / 0.95) * 1.68;
      } else if (local < 3.8) {
        camX = 0;
      } else if (local < 4.75) {
        camX = sineInOut((local - 3.8) / 0.95) * 1.68;
      } else {
        camX = 1.68;
      }

      camera.position.set(camX, 0.06 + camDriftY * 0.4, baseZ * 0.98);
      camera.rotation.set(0, 0, 0);

      stringProp.bulbs.forEach((b) => {
        const nearCam = Math.max(0, 1 - Math.abs(b.basePos.x - camX) * 0.45);
        const gain = 0.85 + nearCam * (0.28 + gentleBass * 0.8);
        b.mat.color.setRGB(1.0 * gain, 0.86 * gain, 0.68 * gain);
        b.haloMat.opacity = 0.22 + nearCam * 0.34;
      });

      const glowOut = local > 4.95 ? sineInOut((local - 4.95) / 0.75) : 0;
      stringCards.forEach((c) => {
        const dist = Math.abs(c.group.userData.anchor.x - camX);
        const focus = Math.max(0, 1 - dist * 0.62);
        const sway = Math.sin(t * 1.25 + c.group.userData.swayOffset) * 0.032;
        c.group.position.copy(c.group.userData.anchor).add(new THREE.Vector3(0, -0.78, focus * 0.14));
        c.group.rotation.set(0, Math.sin(t * 0.65 + c.group.userData.swayOffset) * 0.035, sway);
        c.group.scale.setScalar(1.12 + focus * 0.09);
        c.frontMat.uniforms.uRimGlow.value = focus * 0.32;
        c.frontMat.uniforms.uMelt.value = 0;
        c.frontMat.uniforms.uParallax.value.set(Math.sin(t * 0.55) * 0.011, Math.cos(t * 0.45) * 0.008);
        c.setOpacity(Math.max(0.72, 1 - glowOut * 0.28));
      });

      if (glowOut > 0.01) {
        postPass.uniforms.uDreamy.value = glowOut;
      }
    }

    // ==== SCENE 4: 十一月的夜 — Warm Bokeh Night + Slow Light Snow + 4 Clean Cards (17.1 -> 24.5s) ====
    else if (sc.id === "scene4_nov") {
      showOnlyGroup(grp4);
      const local = t - 17.1; // 0 -> 7.4s
      camera.position.set(camDriftX * 0.5, camDriftY * 0.5, baseZ);
      camera.rotation.set(0, 0, 0);

      if (local < 0.6) {
        postPass.uniforms.uDreamy.value = 1.0 - local / 0.6;
      }

      nightProp.update(dt, t, pulse.bass || 0);

      // 4 photos fade cleanly in -> hold >= 1.85s -> fade cleanly out
      const slotDur = 1.85;
      nightCards.forEach((c, idx) => {
        const sStart = idx * slotDur;
        const sEnd = (idx + 1) * slotDur;
        const op = slotOpacityEnvelope(local, sStart, sEnd, 0.65);
        c.group.visible = op > 0.01;
        if (!c.group.visible) return;
        const age = clamp01((local - sStart) / slotDur);
        c.setOpacity(op);
        c.group.position.set(0, -0.05, 0.12 + idx * 0.01);
        c.group.scale.setScalar(1.22 + power2Out(age) * 0.045);
        c.frontMat.uniforms.uRimGlow.value = (0.55 + gentleBass * 0.9) * op;
        c.frontMat.uniforms.uParallax.value.set(Math.sin(t * 0.58 + idx) * 0.012, Math.cos(t * 0.44 + idx) * 0.009);
      });

      // Warm cream bloom expansion transition into Scene 5 Video
      if (local > 6.55) {
        postPass.uniforms.uWarmBloom.value = clamp01((local - 6.55) / 0.85);
      }
    }

    // ==== SCENE 5: Video 19/11 — Clean Warm Centered Polaroid Video (24.5 -> 28.3s) ====
    else if (sc.id === "scene5_video") {
      showOnlyGroup(grp5);
      const local = t - 24.5; // 0 -> 3.8s
      camera.position.set(camDriftX * 0.35, camDriftY * 0.35, baseZ);
      camera.rotation.set(0, 0, 0);

      if (local < 0.55) {
        postPass.uniforms.uWarmBloom.value = 1.0 - local / 0.55;
      }

      if (videoEl?.readyState >= 2) videoProp.videoTex.needsUpdate = true;
      const enterOp = 0.45 + 0.55 * sineInOut(local / 0.55);
      const meltOut = local > 2.8 ? sineInOut((local - 2.8) / 1.0) * 0.55 : 0;
      videoProp.videoMat.uniforms.uOpacity.value = enterOp * (1 - meltOut);
      videoProp.videoMat.uniforms.uMelt.value = meltOut;
      videoProp.videoMat.uniforms.uParallax.value.set(Math.sin(t * 0.5) * 0.008, Math.cos(t * 0.4) * 0.006);
      videoProp.group.scale.setScalar(1.34 + power2Out(local / 3.8) * 0.04);

      if (local > 2.8) {
        postPass.uniforms.uDreamy.value = clamp01((local - 2.8) / 1.0);
      }
    }

    // ==== SCENE 6: 最美的時刻 — Full-Frame 2.5D Slow Zoom + Falling Petals + Crisp Bilingual Caption (28.3 -> 32.1s) ====
    else if (sc.id === "scene6_best") {
      showOnlyGroup(grp6);
      const local = t - 28.3; // 0 -> 3.8s
      // Slightly closer camera so borderless 2.5D photo fills ~88% width inside 22%..78% height
      const zoomDist = safeDistFor(1.62, 1.9, 0.88, 0.58);
      camera.position.set(camDriftX * 0.4, camDriftY * 0.4, zoomDist);
      camera.rotation.set(0, 0, 0);

      if (local < 0.55) {
        postPass.uniforms.uDreamy.value = 1.0 - local / 0.55;
      }

      bestPetals.update(dt, t, 1.0);

      const slotDur = 1.9;
      let activePhoto = null;
      bestCards.forEach((c, idx) => {
        const sStart = idx * slotDur;
        const sEnd = (idx + 1) * slotDur;
        const op = slotOpacityEnvelope(local, sStart, sEnd, 0.65);
        c.group.visible = op > 0.01;
        if (!c.group.visible) return;
        const age = clamp01((local - sStart) / slotDur);
        if (local >= sStart && local < sEnd + 0.15) activePhoto = c.photo;
        c.setOpacity(op);
        c.group.position.set(0, 0.04, 0.05 + idx * 0.02);
        c.group.scale.setScalar(1.42 + sineInOut(age) * 0.09);
        c.frontMat.uniforms.uParallax.value.set(Math.sin(t * 0.72 + idx) * 0.018, Math.cos(t * 0.55 + idx) * 0.012);
      });
      onScene6Caption?.(activePhoto || bestCards[0].photo);

      if (local > 3.1) {
        postPass.uniforms.uLeak.value = clamp01((local - 3.1) / 0.7);
        postPass.uniforms.uLeakSide.value = -1;
      }
    }

    // ==== SCENE 7: Climax 100 天 — 66 Real Photos Heart w/ Soft Glowing Rim -> 100 Rising Sky Lanterns (32.1 -> 36.1s) ====
    else if (sc.id === "scene7_climax") {
      showOnlyGroup(grp7);
      const local = t - 32.1; // 0 -> 4.0s
      const climaxDist = safeDistFor(3.2, 3.2, 0.88, 0.62);
      camera.position.set(camDriftX * 0.35, camDriftY * 0.35, climaxDist);
      camera.rotation.set(0, 0, 0);

      if (local < 0.45) {
        postPass.uniforms.uLeak.value = 1.0 - local / 0.45;
        postPass.uniforms.uLeakSide.value = -1;
      }

      const breathScale = 1 + gentleBass * 0.55; // max +5.5% gentle pulse

      if (local < 2.0) {
        // Phase A (0 -> 2.0s): Photos drift gracefully into Dense Heart with glowing edge halo
        const assembleT = clamp01(0.28 + 0.72 * sineInOut(local / 1.05));
        heartCollage.group.visible = true;
        heartCollage.group.scale.setScalar(breathScale);
        heartCollage.tiles.forEach((tile) => {
          tile.position.lerpVectors(tile.userData.scatter, tile.userData.target, assembleT);
          tile.material.opacity = clamp01(assembleT * 1.25);
        });
        heartCollage.heroFront.material.opacity = clamp01(assembleT * 1.25);
        heartCollage.rimHaloMat.opacity = clamp01(assembleT) * (0.62 + gentleBass * 2.2);

        skyLanterns.group.visible = false;
        onClimaxUi?.({ count: Math.max(1, Math.round(power2Out(local / 2.0) * 72)), showHandwriting: false, writeProgress: 0 });
      } else {
        // Phase B (2.0 -> 4.0s): Heart dissolves smoothly into 100 glowing paper sky lanterns floating skyward + "100" ink script
        const riseT = clamp01((local - 2.0) / 2.0);
        const fadeHeart = 1 - sineInOut(riseT / 0.45);
        heartCollage.group.visible = fadeHeart > 0.01;
        if (heartCollage.group.visible) {
          heartCollage.tiles.forEach((tile) => (tile.material.opacity = fadeHeart));
          heartCollage.heroFront.material.opacity = fadeHeart;
          heartCollage.rimHaloMat.opacity = fadeHeart * 0.7;
        }

        skyLanterns.group.visible = true;
        skyLanterns.lanterns.forEach((sp) => {
          const u = sp.userData;
          const p = clamp01((riseT - u.delay) / 0.85);
          const ease = power2Out(p);
          sp.position.set(
            u.startPos.x + u.driftX * ease + Math.sin(t * 1.2 + u.swayPhase) * 0.08 * ease,
            u.startPos.y + ease * u.riseSpeed,
            u.startPos.z + ease * u.depthDrift
          );
          sp.material.opacity = Math.min(0.95, p * 2.4);
          const scFac = u.baseScale * (1 - ease * 0.25);
          sp.scale.set(scFac, scFac * 1.32, 1);
        });

        const dayCounter = Math.min(100, Math.round(72 + power2Out(riseT * 1.35) * 28));
        const write100Progress = sineInOut((riseT - 0.05) / 0.6);
        onClimaxUi?.({
          count: dayCounter,
          showHandwriting: true,
          writeProgress: write100Progress,
          showSubtitles: riseT > 0.35,
        });
      }
    }

    // ==== SCENE 8: Finale — Lanterns Rise Into Stars + Dust Gathers Hero p16 + Petals + Voice (36.1 -> 39.8s) ====
    else if (sc.id === "scene8_finale") {
      showOnlyGroup(grp8);
      const local = t - 36.1; // 0 -> 3.7s (+ voice duration if playing)
      camera.position.set(camDriftX * 0.3, camDriftY * 0.3, baseZ);
      camera.rotation.set(0, 0, 0);

      // Sky lanterns float higher and fade delicately into warm background stars
      finaleLanternsRef.lanterns.forEach((sp, i) => {
        const u = sp.userData;
        const starLift = 2.0 + local * 0.85;
        sp.position.set(
          u.startPos.x * 1.25 + u.driftX * 1.15,
          u.startPos.y + starLift,
          -2.4 - (i % 5) * 0.45
        );
        const fadeStar = Math.max(0.08, 0.72 - local * 0.14);
        sp.material.opacity = fadeStar;
        const tiny = u.baseScale * 0.42;
        sp.scale.set(tiny, tiny * 1.32, 1);
      });

      finalePetals.update(dt, t, 0.9);

      // Golden dust descends smoothly and converges into Hero p16 (NO buggy black swirl!)
      const dustConverge = clamp01(0.22 + 0.78 * sineInOut(local / 1.45));
      heroDust.mat.uniforms.uProgress.value = dustConverge;
      heroDust.mat.uniforms.uTime.value = t;
      heroDust.mat.uniforms.uPointSize.value = 36.0;
      const hDustOp = local < 1.1 ? 1.0 : Math.max(0.0, 1.0 - (local - 1.1) / 0.85);
      heroDust.mat.uniforms.uOpacity.value = hDustOp;
      heroDust.points.visible = hDustOp > 0.01;

      const heroReveal = sineInOut((local - 0.25) / 1.35);
      heroFinaleCard.setOpacity(heroReveal);
      heroFinaleCard.frontMat.uniforms.uDevelop.value = 1.0; // Strictly solid crisp reveal -> zero black swirl!
      heroFinaleCard.frontMat.uniforms.uParallax.value.set(Math.sin(t * 0.45) * 0.01, Math.cos(t * 0.4) * 0.008);

      // Warm aura around hero breathes softly with voice RMS (or gentle 10% bass breath)
      const voicePulse = voicePlayingNow ? Math.min(1, voiceRmsSmooth * 1.4) : gentleBass * 3.5;
      heroFinaleCard.frontMat.uniforms.uRimGlow.value = (0.42 + voicePulse * 0.75) * heroReveal;
      skyMat.uniforms.uSpotGlow.value = 0.25 + voicePulse * 0.35;

      heroFinaleCard.group.position.set(0, 0.18, 0.05);
      heroFinaleCard.group.scale.setScalar(1.22 + Math.min(0.04, local * 0.01));
      heroFinaleCard.group.rotation.set(0, Math.sin(t * 0.35) * 0.02, 0.01);

      onFinaleUi?.({
        show: true,
        writeProgress: sineInOut((local - 0.8) / 2.0),
        heartBeatScale: 1 + gentleBass * 0.85,
      });

      if (!voicePlayingNow && local > 3.0) {
        postPass.uniforms.uFadeOut.value = sineInOut((local - 3.0) / 0.7);
      }
    }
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
    if (destroyed || mode === "idle" || document.hidden) {
      rafId = 0;
      return;
    }

    const dtMs = Math.min(60, Math.max(1, now - lastTickMs));
    const dt = dtMs / 1000;
    lastTickMs = now;

    if (fpsMonitorActive && overrideTime === null) {
      fpsFrames++;
      const elapsedMon = (now - fpsStartMs) / 1000;
      if (elapsedMon >= 2.0) {
        fpsMonitorActive = false;
        const measuredFps = fpsFrames / elapsedMon;
        if (measuredFps < 28 && !navigator.webdriver) {
          stop();
          onLowFpsFallback?.(measuredFps);
          return;
        }
        if (measuredFps < 45 && qualityTier === "high") {
          qualityTier = "medium";
          particles.setActiveFraction(0.5);
          if (bloomPass) bloomPass.strength *= 0.6;
          handleResize();
        }
      }
    }

    if (mode === "movie") {
      movieElapsedSec = overrideTime !== null ? overrideTime : (now - movieClockStart) / 1000;
    }
    const pulse = audio.getBeatPulse(now, overrideTime !== null ? overrideTime : movieElapsedSec);
    const gentleBass = Math.min(1, pulse.bass || 0) * 0.1;

    const fpsBucketKey = mode === "frame" ? "frame_mode" : currentSceneId || "opening";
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
      if (overrideTime === null && !voicePlayingNow && movieElapsedSec >= MOVIE_DURATION_SEC) {
        onMovieFinished?.();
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
    voiceStartedInFinale = false;
    voicePlayingNow = false;
    voiceRmsSmooth = 0;

    onScene6Caption?.(null);
    onFinaleUi?.({ show: false });
    onClimaxUi?.({ count: 0, showHandwriting: false });

    if (!deterministic && startAtSec < 0.5) {
      fpsMonitorActive = true;
      fpsStartMs = performance.now();
      fpsFrames = 0;
    } else {
      fpsMonitorActive = false;
    }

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
    fpsMonitorActive = false;
    frameElapsedMs = 0;
    framePausedMs = flipped ? 10000 : 0;
    frameCurrentIdx = photoIdx % ALL_PHOTOS.length;
    frameCardTime = flipped ? 4.2 : 0.4;
    frameIsFlipped = flipped;
    pointerDragRotY = 0;
    onScene6Caption?.(null);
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
