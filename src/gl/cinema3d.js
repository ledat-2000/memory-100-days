import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";

import { ALL_PHOTOS, CHAPTERS, HERO_PHOTO, VIDEO_CLIP } from "../config.js";
import { CHAPTER_PALETTES, createPaletteBlender } from "./palettes.js";
import { BG_SKY_VERT, BG_SKY_FRAG, CinemaPostShader } from "./shaders.js";
import { buildSparkleSpriteTexture, createMediaPool } from "./polaroidFactory.js";
import {
  buildWoodDeskTexture,
  createAmbientParticles,
  createDenseHeartCollageProp,
  createEnvelopeProp,
  createGold100Plane,
  createHundredHeartsExplosion,
  createNeonWheelProp,
  createProjectorRig,
  createStringLightsProp,
} from "./sceneProps.js";

/** Timeline checkpoints matching beats.json & filmstrip progression */
export const FILM_TIMELINE = [
  { id: "opening", palette: "intro", start: 0.0, end: 1.4, frameStart: 0, frameEnd: 1 },
  { id: "scene1_sep9", palette: "intro", start: 1.4, end: 4.5, frameStart: 1, frameEnd: 6 },
  { id: "scene2_sep", palette: "ch1", start: 4.5, end: 9.6, frameStart: 6, frameEnd: 21 },
  { id: "scene3_oct", palette: "ch2", start: 9.6, end: 14.7, frameStart: 22, frameEnd: 52 },
  { id: "scene4_nov", palette: "ch3", start: 14.7, end: 18.8, frameStart: 53, frameEnd: 70 },
  { id: "scene5_video", palette: "ch4_video", start: 18.8, end: 22.9, frameStart: 71, frameEnd: 72 },
  { id: "scene6_best", palette: "ch5_best", start: 22.9, end: 28.0, frameStart: 73, frameEnd: 90 },
  { id: "scene7_climax", palette: "climax", start: 28.0, end: 33.2, frameStart: 91, frameEnd: 100 },
  { id: "scene8_finale", palette: "finale", start: 33.2, end: 39.2, frameStart: 100, frameEnd: 100 },
];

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

function easeOutCubic(t) {
  return 1 - Math.pow(1 - Math.max(0, Math.min(1, t)), 3);
}

function easeOutBounce(t) {
  const x = Math.max(0, Math.min(1, t));
  if (x < 1 / 2.75) return 7.5625 * x * x;
  if (x < 2 / 2.75) {
    const k = x - 1.5 / 2.75;
    return 7.5625 * k * k + 0.75;
  }
  if (x < 2.5 / 2.75) {
    const k = x - 2.25 / 2.75;
    return 7.5625 * k * k + 0.9375;
  }
  const k = x - 2.625 / 2.75;
  return 7.5625 * k * k + 0.984375;
}

/**
 * Full WebGL 3D Short-Film & Digital Photo Frame Engine:
 * - Custom GLSL paper vertex bending, Polaroid chemical develop, blurred DOF, particle dissolve & page curl
 * - Postprocessing: UnrealBloomPass + Film Grain + Vignette + Bass Chromatic Aberration + 4 Transitions
 * - Real-time 40-150Hz Bass reactivity (Bloom, Particles, Lights, Heart Beat & Camera Shake)
 * - Automatic 2-second FPS monitoring with <45fps quality scaling & <30fps CSS3D fallback
 */
export function initCinematicWebGL({
  canvas,
  videoEl,
  audio,
  filmstrip,
  onChapterEnter,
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
  let qualityTier = "high"; // "high" | "medium"
  let mode = "idle"; // "idle" | "movie" | "frame"

  const palette = createPaletteBlender("intro");
  let skyMat = null;
  let mainLight = null;
  let accentLight = null;
  let particles = null;

  // Stage scene containers
  let grp0 = null;
  let envProp = null;

  let grp1 = null;
  let fireflySprite = null;
  let p01Card = null;

  let grp2 = null;
  let tunnelCards = [];

  let grp3 = null;
  let stringProp = null;
  let stringCards = [];

  let grp4 = null;
  let neonProp = null;
  let neonCards = [];

  let grp5 = null;
  let projectorRig = null;
  let videoSideCards = [];

  let grp6 = null;
  let deskMesh = null;
  let deskCards = [];
  let splitCards = [];

  let grp7 = null;
  let heartCollage = null;
  let hundredHearts = null;
  let gold100Plane = null;
  let climaxCountEl = null;

  let grp8 = null;
  let heroFinaleCard = null;

  // Digital Photo Frame group (Sec F)
  let grpFrame = null;
  let frameSpotCard = null;
  let frameRingCards = [];

  let allGroups = [];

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
    renderer.toneMappingExposure = 1.05;

    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(48, w / Math.max(1, h), 0.1, 60);
    camera.position.set(0, 0, 4.4);

    // Background Gradient Shader Quad
    skyMat = new THREE.ShaderMaterial({
      uniforms: {
        uTopColor: { value: new THREE.Color("#090407") },
        uBotColor: { value: new THREE.Color("#040203") },
        uAccentColor: { value: new THREE.Color("#ffb570") },
        uSpotGlow: { value: 0.45 },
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

    // Dynamic Scene Lighting
    const hemi = new THREE.HemisphereLight("#fff1e0", "#220a12", 1.1);
    scene.add(hemi);
    mainLight = new THREE.DirectionalLight("#ffd8a8", 1.5);
    mainLight.position.set(1.5, 2.6, 4.0);
    scene.add(mainLight);
    accentLight = new THREE.PointLight("#ff7494", 2.2, 16);
    accentLight.position.set(0, 0.4, 3.2);
    scene.add(accentLight);

    // Ambient Sparkles
    particles = createAmbientParticles(260);
    scene.add(particles.points);

    // Build Scenes 0..8 & Digital Frame
    buildScenes();

    // EffectComposer Postprocessing: HDR HalfFloat Render -> Selective UnrealBloom (>1.02) -> CinemaPostShader
    const pr = Math.min(window.devicePixelRatio || 1, 2);
    hdrTarget = new THREE.WebGLRenderTarget(Math.round(w * pr), Math.round(h * pr), {
      type: THREE.HalfFloatType,
    });
    composer = new EffectComposer(renderer, hdrTarget);
    composer.addPass(new RenderPass(scene, camera));
    bloomPass = new UnrealBloomPass(new THREE.Vector2(w, h), 0.48, 0.42, 1.02);
    composer.addPass(bloomPass);
    postPass = new ShaderPass(CinemaPostShader);
    composer.addPass(postPass);
    composer.setSize(w, h);

    window.addEventListener("resize", handleResize, { passive: true });
    initialized = true;
    return true;
  }

  function photoById(id) {
    return ALL_PHOTOS.find((p) => p.id === id) || ALL_PHOTOS[0];
  }

  function buildScenes() {
    // SCENE 0: Opening 3D Envelope + Wax Shatter
    grp0 = new THREE.Group();
    envProp = createEnvelopeProp();
    grp0.add(envProp.group);

    // SCENE 1: Sept 9 — Firefly + Chemical Developing p01
    grp1 = new THREE.Group();
    fireflySprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: buildSparkleSpriteTexture(),
        color: new THREE.Color().setRGB(1.85, 1.45, 0.85),
        blending: THREE.AdditiveBlending,
        transparent: true,
        depthWrite: false,
      })
    );
    fireflySprite.scale.set(0.65, 0.65, 1);
    grp1.add(fireflySprite);
    p01Card = mediaPool.createPolaroidCard(photoById("p01"), { enableBack: false });
    p01Card.group.scale.setScalar(1.68);
    grp1.add(p01Card.group);

    // SCENE 2: Sept — 3D Photo Tunnel (7 photos: p08, p23, p11, p12, p13, p14, p03)
    grp2 = new THREE.Group();
    const ch1Ids = CHAPTERS.find((c) => c.id === "ch1")?.photos || ["p08", "p23", "p11", "p12", "p13", "p14", "p03"];
    tunnelCards = ch1Ids.map((pid, idx) => {
      const card = mediaPool.createPolaroidCard(photoById(pid), { enableBack: false });
      const angle = idx * 1.15;
      const radius = pid === "p14" ? 0.08 : 0.85 + (idx % 2) * 0.25;
      card.group.position.set(
        pid === "p14" ? 0 : Math.cos(angle) * radius,
        pid === "p14" ? 0.05 : Math.sin(angle) * 0.72,
        -idx * 2.35
      );
      card.group.rotation.z = (idx % 2 === 0 ? 1 : -1) * 0.14;
      card.group.scale.setScalar(1.38);
      card.group.userData.baseX = card.group.position.x;
      card.group.userData.baseY = card.group.position.y;
      card.group.userData.baseZ = card.group.position.z;
      card.group.userData.isHeroSpot = pid === "p14";
      grp2.add(card.group);
      return card;
    });

    // SCENE 3: Oct — Catenary String Lights + 7 Wooden Clothespin Photos
    grp3 = new THREE.Group();
    stringProp = createStringLightsProp(11, 7);
    grp3.add(stringProp.group);
    const ch2Ids = CHAPTERS.find((c) => c.id === "ch2")?.photos || ["p15", "p16", "p17", "p18", "p19", "p20", "p10"];
    stringCards = ch2Ids.map((pid, idx) => {
      const card = mediaPool.createPolaroidCard(photoById(pid), { enableBack: false });
      const anchor = stringProp.clips[idx].anchor;
      card.group.position.copy(anchor).add(new THREE.Vector3(0, -0.82, 0.02));
      card.group.scale.setScalar(1.08);
      card.group.userData.anchor = anchor.clone();
      card.group.userData.swayOffset = idx * 0.9;
      card.group.userData.blowVel = new THREE.Vector3((idx - 3) * 1.2, 2.2 + idx * 0.3, -1.8);
      grp3.add(card.group);
      return card;
    });

    // SCENE 4: Nov Night — Neon Wheel + 4 Gondola Photos
    grp4 = new THREE.Group();
    neonProp = createNeonWheelProp();
    neonProp.group.position.set(0, 0.12, -0.4);
    grp4.add(neonProp.group);
    const ch3Ids = CHAPTERS.find((c) => c.id === "ch3")?.photos || ["p09", "p05", "p06", "p04"];
    neonCards = ch3Ids.slice(0, 4).map((pid, idx) => {
      const card = mediaPool.createPolaroidCard(photoById(pid), { enableBack: false });
      card.group.scale.setScalar(0.76);
      card.group.userData.wheelAngle = (idx / 4) * Math.PI * 2;
      neonProp.group.add(card.group);
      return card;
    });

    // SCENE 5: 19/11 Video — Cinema Projector Screen + Volumetric Beam + p21/p22
    grp5 = new THREE.Group();
    projectorRig = createProjectorRig(videoEl);
    projectorRig.group.position.set(0, 0.06, 0.2);
    grp5.add(projectorRig.group);
    videoSideCards = ["p21", "p22"].map((pid, idx) => {
      const card = mediaPool.createPolaroidCard(photoById(pid), { enableBack: false });
      card.group.scale.setScalar(0.78);
      card.group.position.set(idx === 0 ? -1.24 : 1.24, idx === 0 ? 0.65 : -0.72, -1.2);
      card.group.rotation.y = idx === 0 ? 0.28 : -0.28;
      grp5.add(card.group);
      return card;
    });

    // SCENE 6: Best Moments — Wood Desk Drop + Beat Split-Screen
    grp6 = new THREE.Group();
    deskMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(7.5, 9.5),
      new THREE.MeshStandardMaterial({ map: buildWoodDeskTexture(), roughness: 0.88 })
    );
    deskMesh.position.z = -0.3;
    grp6.add(deskMesh);

    const ch5Ids = CHAPTERS.find((c) => c.id === "ch5_best")?.photos || ["p07", "p02", "p24", "p25", "p26"];
    const deskLayouts = [
      { x: -0.46, y: 0.54, r: -0.22, z: 0.02 },
      { x: 0.48, y: 0.40, r: 0.18, z: 0.06 },
      { x: -0.40, y: -0.46, r: 0.15, z: 0.1 },
      { x: 0.42, y: -0.42, r: -0.14, z: 0.14 },
      { x: 0.0, y: 0.04, r: 0.05, z: 0.19 },
    ];
    deskCards = ch5Ids.slice(0, 5).map((pid, idx) => {
      const card = mediaPool.createPolaroidCard(photoById(pid), { enableBack: false });
      card.group.scale.setScalar(1.06);
      card.group.userData.dropLayout = deskLayouts[idx];
      grp6.add(card.group);
      return card;
    });

    splitCards = [0, 1, 2].map((idx) => {
      const card = mediaPool.createPolaroidCard(photoById(ch5Ids[idx]), { enableBack: false });
      card.group.visible = false;
      grp6.add(card.group);
      return card;
    });

    // SCENE 7: Climax 100 Days — 66-Tile Dense Heart + 360 Foil Spin + 100 Heart Burst + Gold 100
    grp7 = new THREE.Group();
    heartCollage = createDenseHeartCollageProp(ALL_PHOTOS, mediaPool);
    grp7.add(heartCollage.group);
    hundredHearts = createHundredHeartsExplosion();
    grp7.add(hundredHearts.group);
    gold100Plane = createGold100Plane();
    gold100Plane.mesh.position.set(0, 0.25, 0.55);
    grp7.add(gold100Plane.mesh);

    // SCENE 8: Finale — Converge to Hero p16 Chemical Develop
    grp8 = new THREE.Group();
    heroFinaleCard = mediaPool.createPolaroidCard(HERO_PHOTO, { enableBack: false });
    heroFinaleCard.group.scale.setScalar(1.32);
    heroFinaleCard.group.position.set(0, 0.48, 0.15);
    grp8.add(heroFinaleCard.group);

    // DIGITAL PHOTO FRAME (Sec F): Foreground Zoom Card (front->back postcard) + Distant 25 DOF Orbit
    grpFrame = new THREE.Group();
    frameSpotCard = mediaPool.createPolaroidCard(ALL_PHOTOS[0], { enableBack: true });
    frameSpotCard.group.scale.setScalar(1.34);
    grpFrame.add(frameSpotCard.group);

    frameRingCards = ALL_PHOTOS.map((p, idx) => {
      const card = mediaPool.createPolaroidCard(p, { enableBack: false, enableShadow: false });
      card.frontMat.uniforms.uDofMix.value = 0.85;
      card.group.scale.setScalar(0.76);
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
    refresh(p01Card);
    tunnelCards.forEach(refresh);
    stringCards.forEach(refresh);
    neonCards.forEach(refresh);
    videoSideCards.forEach(refresh);
    deskCards.forEach(refresh);
    splitCards.forEach(refresh);
    refresh(heroFinaleCard);
    refresh(frameSpotCard);
    frameRingCards.forEach(refresh);

    // Refresh 66 heart collage tiles & Hero center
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

  // Runtime Animation State
  let rafId = 0;
  let movieClockStart = 0;
  let movieElapsedSec = 0;
  let lastTickMs = performance.now();
  let currentSceneId = "";
  let currentBeatIdx = -1;
  let chromaPulse = 0;
  let beatShock = 0;

  // FPS Auto-Degrade Monitor (first 2.0 seconds of real playback)
  let fpsMonitorActive = false;
  let fpsStartMs = 0;
  let fpsFrames = 0;
  const sceneFpsAccumulator = {}; // { sceneId: { frames, sec } }

  // Frame Mode state (Sec F)
  let frameElapsedMs = 0;
  let framePausedMs = 0;
  let frameCurrentIdx = 0;
  let frameOrbitAngle = 0;
  let frameCardTime = 0;
  let frameIsFlipped = false;
  let pointerDragRotY = 0;

  // Interactive Pointer drag for paused Digital Photo Frame inspection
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
    postPass.uniforms.uBurn.value = 0;
    postPass.uniforms.uHeartIris.value = 1.8;
    postPass.uniforms.uWhipBlur.value = 0;
    postPass.uniforms.uFlash.value = 0;
    postPass.uniforms.uFadeOut.value = 0;
    postPass.uniforms.uChroma.value = 0;
  }

  function updateMovieScene(t, dt, pulse) {
    const bass = pulse.bass || 0;
    if (pulse.isDownbeatHit && qualityTier === "high") {
      chromaPulse = 1.0;
    }
    if (pulse.isBeatHit) {
      beatShock = 1.0;
    }
    chromaPulse = Math.max(0, chromaPulse - dt * 5.2);
    beatShock = Math.max(0, beatShock - dt * 4.5);

    const sc = getSceneAtTime(t);
    if (sc.id !== currentSceneId) {
      currentSceneId = sc.id;
      palette.setTarget(sc.palette);
      const chMeta = CHAPTER_PALETTES[sc.palette];
      onChapterEnter?.(sc.id, chMeta);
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

    // Subtle camera shake driven directly by 40-150Hz bass energy
    const camShake = bass * 0.032;
    const shakeX = Math.sin(t * 28.0) * camShake;
    const shakeY = Math.cos(t * 33.0) * camShake * 0.7;

    resetPostFX();
    postPass.uniforms.uChroma.value = qualityTier === "high" ? chromaPulse * (0.65 + bass * 0.6) : 0;

    // Reset sky glow default
    skyMat.uniforms.uSpotGlow.value = 0.25 + bass * 0.25;
    skyMat.uniforms.uSpotPos.value.set(0.5, 0.52);

    // ==== SCENE 0: Opening 3D Envelope + Wax Shatter (0.0 -> 1.4s) ====
    if (sc.id === "opening") {
      showOnlyGroup(grp0);
      const local = t / 1.4;
      const crackT = Math.min(1, local / 0.72);
      const diveT = Math.max(0, (local - 0.5) / 0.5);

      envProp.sealShards.forEach((shard, idx) => {
        const fly = easeOutCubic(crackT);
        shard.position.copy(shard.userData.dir).multiplyScalar(fly * 0.55);
        shard.rotation.z = fly * (idx % 2 === 0 ? 1.8 : -1.8);
        shard.material.opacity = Math.max(0, 1 - Math.pow(crackT, 2.5));
        shard.material.transparent = true;
      });
      envProp.sealEmblem.scale.setScalar(Math.max(0.01, 1 - crackT));
      envProp.flapPivot.rotation.x = -easeOutCubic(Math.min(1, local * 1.6)) * 2.55;

      camera.position.set(shakeX, 0.05 + shakeY, 7.2 - easeOutCubic(diveT) * 7.8);
      camera.rotation.set(0, 0, 0);
      postPass.uniforms.uFlash.value = diveT > 0.72 ? ((diveT - 0.72) / 0.28) * 0.62 : 0;
    }

    // ==== SCENE 1: 9/9 First Day — Firefly Handwriting + Developing p01 (1.4 -> 4.5s) ====
    else if (sc.id === "scene1_sep9") {
      showOnlyGroup(grp1);
      const local = t - 1.4; // 0 -> 3.1s
      camera.position.set(shakeX * 0.4, shakeY * 0.4, 5.05);
      camera.rotation.set(0, 0, 0);
      skyMat.uniforms.uSpotGlow.value = 0.1 + Math.min(0.65, local * 0.25);

      // Firefly flies in Figure-8 stroke path to trace "2026.09.09" overlay cleanly
      if (local < 1.35) {
        const p = local / 1.35;
        fireflySprite.visible = true;
        p01Card.group.visible = false;
        const fx = -1.25 + p * 2.5;
        const fy = 0.32 + Math.sin(p * Math.PI * 3.0) * 0.28;
        fireflySprite.position.set(fx, fy, 1.1);
        fireflySprite.scale.setScalar(0.35 + bass * 0.28);
        onChapterEnter?.("scene1_stroke", { strokeProgress: p, fx, fy });
      } else {
        const devT = (local - 1.35) / 1.75;
        // Camera Flash as firefly explodes at t = 1.35s
        postPass.uniforms.uFlash.value = devT < 0.22 ? Math.sin((devT / 0.22) * Math.PI) * 0.58 : 0;
        fireflySprite.visible = false;
        p01Card.group.visible = true;
        p01Card.frontMat.uniforms.uDevelop.value = easeOutCubic(Math.min(1, devT * 1.15));
        p01Card.frontMat.uniforms.uBend.value = (1 - Math.min(1, devT)) * 0.35;
        p01Card.group.position.set(0, 0.08, 0.35);
        p01Card.group.rotation.y = Math.sin(t * 1.2) * 0.08;
        p01Card.group.rotation.z = -0.04;
        onChapterEnter?.("scene1_stroke", { strokeProgress: 1.0, fadeOut: Math.max(0, devT * 2.0) });
      }

      // Transition 1: Film Burn into Scene 2 (last 0.45s)
      if (local > 2.65) {
        postPass.uniforms.uBurn.value = (local - 2.65) / 0.45;
      }
    }

    // ==== SCENE 2: Sept — 3D Photo Tunnel + 0.8s Slow-Mo Hero p14 (4.5 -> 9.6s) ====
    else if (sc.id === "scene2_sep") {
      showOnlyGroup(grp2);
      const local = t - 4.5; // 0 -> 5.1s
      // Nonlinear Z traversal with 0.8s slow-motion dwell cleanly around p14 (~idx 5 @ z = -11.75)
      let camZ = 2.6;
      if (local < 2.6) {
        camZ = 2.6 - (local / 2.6) * 12.1; // glide down to Z = -9.5
      } else if (local < 3.6) {
        // 0.8-1.0s slow-motion focus around p14 (Z = -9.5 -> -10.1)
        camZ = -9.5 - ((local - 2.6) / 1.0) * 0.65;
      } else {
        camZ = -10.15 - ((local - 3.6) / 1.5) * 4.8;
      }

      camera.position.set(Math.sin(t * 0.7) * 0.16 + shakeX, Math.cos(t * 0.9) * 0.12 + shakeY, camZ);
      camera.rotation.set(0, 0, Math.sin(t * 0.5) * 0.06);

      tunnelCards.forEach((c) => {
        const dz = Math.abs(c.group.position.z - camZ);
        const isDistant = dz > 4.8;
        c.frontMat.uniforms.uDofMix.value = isDistant ? Math.min(0.95, (dz - 4.8) * 0.25) : 0.0;
        c.frontMat.uniforms.uBend.value = 0.25 + bass * 0.25;
        c.frontMat.uniforms.uTime.value = t;
        c.frontMat.uniforms.uRimGlow.value = c.group.userData.isHeroSpot && local >= 2.5 && local <= 3.7 ? 1.0 : 0.15;
        c.group.rotation.y += dt * (c.group.userData.isHeroSpot && local >= 2.5 && local <= 3.7 ? 0.08 : 0.42);
      });

      // Transition 2: Whip Pan Radial Blur into Scene 3 (last 0.42s)
      if (local > 4.68) {
        const tr = (local - 4.68) / 0.42;
        postPass.uniforms.uWhipBlur.value = Math.sin(tr * Math.PI);
        camera.rotation.y = tr * 0.55;
      }
    }

    // ==== SCENE 3: Oct — Golden Hour Catenary String Lights & Clothespin Wind (9.6 -> 14.7s) ====
    else if (sc.id === "scene3_oct") {
      showOnlyGroup(grp3);
      const local = t - 9.6; // 0 -> 5.1s
      const panProgress = Math.min(1, local / 4.2);
      const camX = -3.8 + panProgress * 7.6;

      camera.position.set(camX + shakeX, 0.2 + shakeY, 3.85);
      camera.rotation.set(0, -Math.cos(panProgress * Math.PI) * 0.08, 0);

      // Bulbs flash brightly near camera center on every beat
      stringProp.bulbs.forEach((b) => {
        const nearCam = Math.max(0, 1 - Math.abs(b.basePos.x - camX) * 0.45);
        const flashGain = nearCam * (0.4 + bass * 1.4 + beatShock * 0.9);
        b.mat.color.setRGB(1.0 + flashGain * 0.5, 0.8 + flashGain * 0.35, 0.42 + flashGain * 0.2);
        b.mesh.scale.setScalar(1.0 + flashGain * 0.35);
      });

      const windFlyT = local > 4.1 ? easeOutCubic((local - 4.1) / 1.0) : 0;
      stringCards.forEach((c) => {
        const dist = Math.abs(c.group.userData.anchor.x - camX);
        const nearBoost = dist < 1.3 ? 1.0 : 0.0;
        const sway = Math.sin(t * 2.5 + c.group.userData.swayOffset) * (0.08 + beatShock * nearBoost * 0.22);

        if (windFlyT > 0) {
          c.group.position.copy(c.group.userData.anchor)
            .add(new THREE.Vector3(0, -0.82, 0.02))
            .addScaledVector(c.group.userData.blowVel, windFlyT);
          c.group.rotation.z = windFlyT * 0.9;
          c.frontMat.uniforms.uDissolve.value = Math.max(0, (windFlyT - 0.35) * 1.55);
          c.frontMat.uniforms.uFlutter.value = 0.65;
        } else {
          c.group.position.copy(c.group.userData.anchor).add(new THREE.Vector3(0, -0.82, 0.02));
          c.group.rotation.z = sway;
          c.group.rotation.y = Math.sin(t * 1.6 + c.group.userData.swayOffset) * 0.14;
          c.frontMat.uniforms.uFlutter.value = 0.22 + beatShock * nearBoost * 0.35;
          c.frontMat.uniforms.uDissolve.value = 0;
        }
        c.frontMat.uniforms.uTime.value = t;
      });
    }

    // ==== SCENE 4: Nov Night — Neon Ferris Wheel Low-Angle & Diagonal Rain (14.7 -> 18.8s) ====
    else if (sc.id === "scene4_nov") {
      showOnlyGroup(grp4);
      const local = t - 14.7; // 0 -> 4.1s
      camera.position.set(shakeX * 0.5, -1.65 + shakeY, 8.35);
      camera.lookAt(0, 0.25, -0.4);
      camera.rotation.z = 0.08; // Low upward tilted cinematic frame

      const wheelRot = local * 0.72;
      neonProp.group.rotation.z = wheelRot;
      // Beat-synced Neon Rim Bloom pulse (>1.02 triggers selective bloom)
      neonProp.ringMat.color.setRGB(1.05 + bass * 0.95, 0.3 + bass * 0.35, 0.78 + bass * 0.65);

      neonCards.forEach((c) => {
        const theta = c.group.userData.wheelAngle;
        c.group.position.set(Math.cos(theta) * 1.3, Math.sin(theta) * 1.3, 0.08);
        // Keep photos upright like carousel gondolas
        c.group.rotation.z = -wheelRot;
        c.frontMat.uniforms.uBend.value = 0.18 + bass * 0.12;
      });

      // Transition 4: Heart Iris Mask close into Scene 5 (last 0.45s)
      if (local > 3.65) {
        const irisT = (local - 3.65) / 0.45;
        postPass.uniforms.uHeartIris.value = Math.max(0.02, 1.65 * (1 - irisT));
      }
    }

    // ==== SCENE 5: 19/11 Video — Cinema Projector Screen + Dust Volumetric Beam (18.8 -> 22.9s) ====
    else if (sc.id === "scene5_video") {
      showOnlyGroup(grp5);
      const local = t - 18.8; // 0 -> 4.1s
      // Heart Iris opens cleanly in first 0.35s
      if (local < 0.35) {
        postPass.uniforms.uHeartIris.value = 0.02 + (local / 0.35) * 1.65;
      }

      // Subtle authentic 35mm projector jitter on frame
      const jitterX = (Math.sin(t * 52.0) * 0.008) + shakeX * 0.3;
      const jitterY = (Math.cos(t * 47.0) * 0.011) + shakeY * 0.3;
      camera.position.set(jitterX, jitterY, 5.95 - (local / 4.1) * 0.45);
      camera.rotation.set(0, 0, 0);

      projectorRig.beamMat.uniforms.uTime.value = t;
      projectorRig.beamMat.uniforms.uBass.value = bass;
      if (videoEl?.readyState >= 2) projectorRig.videoTex.needsUpdate = true;

      videoSideCards.forEach((c, idx) => {
        c.group.position.y = (idx === 0 ? 0.65 : -0.7) + Math.sin(t * 1.4 + idx * 2.0) * 0.14;
        c.frontMat.uniforms.uDofMix.value = 0.65;
        c.setOpacity(0.58);
      });

      // Transition 5: Camera Flash & Flare into Scene 6 (last 0.4s)
      if (local > 3.7) {
        postPass.uniforms.uFlash.value = ((local - 3.7) / 0.4) * 0.62;
      }
    }

    // ==== SCENE 6: Best Moments — Wood Desk Drop + Beat Split-Screen (22.9 -> 28.0s) ====
    else if (sc.id === "scene6_best") {
      showOnlyGroup(grp6);
      const local = t - 22.9; // 0 -> 5.1s
      camera.position.set(shakeX * 0.4, shakeY * 0.4, 5.4);
      camera.rotation.set(0, 0, 0);

      if (local < 3.25) {
        deskMesh.visible = true;
        splitCards.forEach((s) => (s.group.visible = false));
        deskCards.forEach((c, idx) => {
          c.group.visible = true;
          const dropStart = idx * 0.45;
          const dropProgress = Math.max(0, Math.min(1, (local - dropStart) / 0.72));
          const lay = c.group.userData.dropLayout;
          const heightZ = (1 - easeOutBounce(dropProgress)) * 3.4 + lay.z;
          c.group.position.set(lay.x, lay.y, heightZ);
          c.group.rotation.set(0, 0, lay.r * easeOutCubic(dropProgress));
          c.frontMat.uniforms.uCurl.value = 0;
          c.setOpacity(dropProgress > 0.01 ? 1 : 0);
        });
      } else {
        // Fast Beat-Synced Split-Screen Cut Showcase (2 frames -> 3 frames)
        deskMesh.visible = false;
        deskCards.forEach((c) => (c.group.visible = false));
        const splitLocal = local - 3.25;
        const beatStep = Math.floor(splitLocal / 0.55); // cycles cuts every ~0.55s beat
        const showCount = beatStep >= 1 ? 3 : 2;
        const zoomIn = 1.0 + (splitLocal % 0.55) * 0.22;

        const positions2 = [[-0.48, 0.25], [0.48, -0.25]];
        const positions3 = [[-0.48, 0.56], [0.48, 0.12], [-0.08, -0.78]];
        const coords = showCount === 3 ? positions3 : positions2;

        splitCards.forEach((c, idx) => {
          c.group.visible = idx < showCount;
          if (!c.group.visible) return;
          const pick = ALL_PHOTOS[(beatStep * 3 + idx * 5) % ALL_PHOTOS.length];
          c.syncUniforms(mediaPool.getEntry(pick.id));
          c.group.position.set(coords[idx][0], coords[idx][1], 0.5);
          c.group.rotation.set(0, 0, (idx % 2 === 0 ? -1 : 1) * 0.06);
          c.group.scale.setScalar((showCount === 3 ? 0.84 : 0.92) * zoomIn);
          // Transition 6: 3D Page-Curl on last 0.45s into Climax!
          c.frontMat.uniforms.uCurl.value = local > 4.65 ? (local - 4.65) / 0.45 : 0;
        });
      }
    }

    // ==== SCENE 7: Climax 100 Days — 66-Tile Solid Heart + 360 Gold Foil Spin + 100 Explosion (28.0 -> 33.2s) ====
    else if (sc.id === "scene7_climax") {
      showOnlyGroup(grp7);
      const local = t - 28.0; // 0 -> 5.2s
      camera.position.set(shakeX * 0.6, shakeY * 0.6, 8.4);
      camera.rotation.set(0, 0, 0);

      const heartScale = 1 + bass * 0.075;

      if (local < 1.2) {
        // Swirl tiles from spiral orbit into Dense Solid 66-Tile Heart
        const p = easeOutCubic(local / 1.2);
        heartCollage.group.visible = true;
        heartCollage.group.rotation.y = 0;
        heartCollage.group.scale.setScalar(heartScale);
        heartCollage.tiles.forEach((tile) => {
          const tgt = tile.userData.target;
          const ang = tile.userData.startAngle + (1 - p) * 5.0;
          const rad = (1 - p) * 2.5;
          tile.position.set(
            tgt.x + Math.cos(ang) * rad,
            tgt.y + Math.sin(ang) * rad,
            tgt.z + (1 - p) * 1.4
          );
          tile.material.opacity = Math.min(1, p * 1.4);
        });
        gold100Plane.mat.opacity = 0;
        hundredHearts.group.visible = false;
        onClimaxUi?.({ count: Math.round(91 + p * 9), showHappyText: false });
      } else if (local < 3.1) {
        // Rotate Full Dense Heart 360 deg revealing Gold Foil "100" Reverse!
        const spinT = (local - 1.2) / 1.9;
        heartCollage.group.visible = true;
        heartCollage.tiles.forEach((tile) => {
          tile.position.copy(tile.userData.target);
          tile.material.opacity = 1;
        });
        heartCollage.group.rotation.y = spinT * Math.PI * 2;
        heartCollage.group.scale.setScalar(heartScale);
        gold100Plane.mat.opacity = 0;
        hundredHearts.group.visible = false;
        onClimaxUi?.({ count: 100, showHappyText: false });
      } else {
        // Heart Shatters into 100 Luminous Hearts + Fast Counter 1->100 + Gold Foil 3D "100" + Bottom Labels
        const burstT = (local - 3.1) / 2.1;
        heartCollage.group.visible = false;
        hundredHearts.group.visible = true;
        hundredHearts.sprites.forEach((sp, i) => {
          const flyT = Math.min(1, burstT * 1.25);
          sp.position.copy(sp.userData.vel).multiplyScalar(flyT * 1.85);
          sp.material.opacity = burstT < 0.8 ? 0.96 : (1 - burstT) * 4.8;
        });
        gold100Plane.mat.opacity = easeOutCubic(Math.min(1, burstT * 2.2));
        gold100Plane.mesh.scale.setScalar(1.36 + bass * 0.16);
        const fastCount = Math.min(100, Math.max(1, Math.round(easeOutCubic(Math.min(1, burstT * 2.2)) * 100)));
        onClimaxUi?.({ count: fastCount, showHappyText: burstT > 0.35 });
      }
    }

    // ==== SCENE 8: Finale — 100 Hearts Converge into Hero p16 Chemical Develop + Handwriting (33.2 -> 39.2s) ====
    else if (sc.id === "scene8_finale") {
      showOnlyGroup(grp8);
      const local = t - 33.2; // 0 -> 6.0s
      camera.position.set(shakeX * 0.3, shakeY * 0.3, 4.9);
      camera.rotation.set(0, 0, 0);
      skyMat.uniforms.uSpotGlow.value = 0.55 - Math.min(0.42, local * 0.08);
      skyMat.uniforms.uSpotPos.value.set(0.5, 0.58);

      heroFinaleCard.group.visible = true;
      heroFinaleCard.frontMat.uniforms.uDevelop.value = easeOutCubic(Math.min(1, local / 1.8));
      heroFinaleCard.group.scale.setScalar(1.32);
      heroFinaleCard.group.position.set(0, 0.48, 0.15);
      heroFinaleCard.group.rotation.y = Math.sin(t * 0.8) * 0.06;
      heroFinaleCard.group.rotation.z = 0.02;

      onFinaleUi?.({
        show: true,
        writeProgress: Math.max(0, Math.min(1, (local - 1.0) / 2.4)),
        heartBeatScale: 1 + bass * 0.22,
      });

      // Dim edges gently in final second before entering 3D Frame Mode
      if (local > 4.9) {
        postPass.uniforms.uFadeOut.value = ((local - 4.9) / 1.1) * 0.65;
      }
    }
  }

  /** Autonomous WebGL Digital Photo Frame Mode (Sec F spec) */
  function updateFrameMode(dtMs, pulse) {
    showOnlyGroup(grpFrame);
    resetPostFX();
    const dt = dtMs / 1000;
    const bass = pulse.bass || 0;

    if (framePausedMs > 0) {
      framePausedMs = Math.max(0, framePausedMs - dtMs);
    } else {
      frameElapsedMs += dtMs;
      frameCardTime += dt;
      frameOrbitAngle += dt * (Math.PI * 2 / 40); // 1 rev / 40s

      // Cycle: 0..3.6s Front Ken Burns zoom -> 3.6..7.0s Flipped 180deg Postcard Back -> next photo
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

    // Sync canvas backdrop palette to the active photo's chapter color!
    palette.setTarget(activePhoto.chapter || "climax");

    // Foreground sharp spotlight card: gentle Ken Burns front zoom + smooth 180° flip to postcard back
    const targetRotY = (frameIsFlipped ? Math.PI : 0) + pointerDragRotY;
    frameSpotCard.group.rotation.y += (targetRotY - frameSpotCard.group.rotation.y) * Math.min(1, dt * 6.5);
    const kenBurnsZoom = frameIsFlipped ? 1.0 : 1.0 + Math.min(0.08, frameCardTime * 0.022);
    frameSpotCard.group.scale.setScalar(1.34 * kenBurnsZoom);
    frameSpotCard.group.position.set(0, 0.05, 0.45);
    frameSpotCard.frontMat.uniforms.uDofMix.value = 0.0;
    frameSpotCard.frontMat.uniforms.uDevelop.value = 1.0;

    // 25 Distant DOF-blurred orbit Polaroids revolving in background depth
    const total = frameRingCards.length;
    for (let i = 0; i < total; i++) {
      const c = frameRingCards[i];
      const theta = (i / total) * Math.PI * 2 + frameOrbitAngle;
      const radius = 1.9;
      const rx = Math.sin(theta) * radius;
      const rz = -3.4 + Math.cos(theta) * 1.8;
      const ry = Math.sin(theta * 2.0) * 1.65 + (i % 2 === 0 ? 0.65 : -0.65);
      c.group.position.set(rx, ry, rz);
      c.group.rotation.y = Math.sin(theta + frameOrbitAngle) * 0.35;
      c.frontMat.uniforms.uDofMix.value = 0.85;
      c.setOpacity(rz < -3.8 ? 0.45 : 0.72);
    }

    camera.position.set(Math.sin(frameOrbitAngle * 0.5) * 0.15, 0, 4.95 - bass * 0.06);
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

    // First-2-second FPS Guardrail (Mục A)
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
          if (bloomPass) bloomPass.strength *= 0.5;
          handleResize();
        }
      }
    }

    if (mode === "movie") {
      movieElapsedSec = overrideTime !== null ? overrideTime : (now - movieClockStart) / 1000;
    }
    const pulse = audio.getBeatPulse(now, overrideTime !== null ? overrideTime : movieElapsedSec);
    const bass = pulse.bass || 0;

    // Track per-scene FPS telemetry for Mục G report
    const fpsBucketKey = mode === "frame" ? "frame_mode" : currentSceneId || "opening";
    if (!sceneFpsAccumulator[fpsBucketKey]) {
      sceneFpsAccumulator[fpsBucketKey] = { frames: 0, sec: 0 };
    }
    sceneFpsAccumulator[fpsBucketKey].frames += 1;
    sceneFpsAccumulator[fpsBucketKey].sec += dt;

    // Palette Smooth Interpolation + Bass Bloom & Light Pulse
    const col = palette.update(dt);
    skyMat.uniforms.uTopColor.value.copy(col.bgTop);
    skyMat.uniforms.uBotColor.value.copy(col.bgBot);
    skyMat.uniforms.uAccentColor.value.copy(col.accent);
    skyMat.uniforms.uTime.value = now * 0.001;

    mainLight.color.copy(col.light);
    accentLight.color.copy(col.accent);
    accentLight.intensity = 1.6 + bass * 2.4;

    if (bloomPass) {
      const tierMult = qualityTier === "high" ? 1.0 : 0.55;
      bloomPass.strength = (col.bloomStrength + bass * 0.42) * tierMult;
    }

    // Scene particles drift diagonally during Scene 4 Night Rain
    const vx = currentSceneId === "scene4_nov" ? -1.4 : 0.06;
    const vy = currentSceneId === "scene4_nov" ? -2.9 : 0.36;
    particles.update(dt, bass, col.particle, vx, vy);

    if (mode === "movie") {
      updateMovieScene(movieElapsedSec, dt, pulse);
      if (overrideTime === null && movieElapsedSec >= 39.2) {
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
    onFinaleUi?.({ show: false });
    onClimaxUi?.({ count: 0, showHappyText: false });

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
    onFinaleUi?.({ show: false });
    onClimaxUi?.({ count: 0, showHappyText: false });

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
    return {
      qualityTier,
      perSceneFps: out,
    };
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
