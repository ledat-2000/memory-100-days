import gsap from "gsap";
import { createCinemaAtmosphere } from "./cinemaFx.js";
import { ALL_PHOTOS, VIDEO_CLIP, VIDEO_CLIP_TWO, getPhoto } from "./config.js";
import { COUPONS_META, LOVE_COUPONS } from "./content/coupons.js";
import { NEXT_100_ITEMS, NEXT_100_META } from "./content/next100.js";
import { generateMemoryPoster1080x1920 } from "./posterGen.js";
import { STORY_SCREENS, TOTAL_STORY_TIMED_MS } from "./storyData.js";
import { animateCameraMotion, playSceneTransition } from "./storyTransitions.js";

const STORAGE_COUPONS_KEY = "memory100_redeemed_coupons_v2";
const STORAGE_NEXT100_KEY = "memory100_next100_checked_v2";

function safeReadStorage(key, fallback) {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function safeWriteStorage(key, val) {
  try {
    window.localStorage.setItem(key, JSON.stringify(val));
  } catch {}
}

function spawnHeartBurst(x, y, count = 8) {
  for (let i = 0; i < count; i++) {
    const el = document.createElement("span");
    el.className = "floating-heart-burst";
    el.textContent = i % 3 === 0 ? "✨" : "❤";
    el.style.left = `${x - 8}px`;
    el.style.top = `${y - 8}px`;
    el.style.setProperty("--dx", `${Math.round((Math.random() - 0.5) * 110)}px`);
    el.style.setProperty("--dy", `${Math.round(-50 - Math.random() * 65)}px`);
    document.body.appendChild(el);
    window.setTimeout(() => el.remove(), 950);
  }
}

export function initStoryExperience({
  stageRoot,
  audio,
  isLiteMode = false,
  onShowClimaxWebGL,
  onHideClimaxWebGL,
}) {
  const preloadedSet = new Set();
  const timers = [];
  const intervals = [];
  const activeTweens = [];
  let cleanupCurrentScreen = null;
  let tapInterceptAdvance = null;

  let currentIdx = 0;
  let running = false;
  let waitingBeat = false;
  let pointerDownX = 0;
  let pointerDownY = 0;
  let pointerDownAt = 0;

  let screenDurationMs = null;
  let screenElapsedMs = 0;
  let progressRaf = 0;
  let lastFrameMs = 0;
  let highestDay = 1;
  let cachedPoster = null;
  let audioClockLocked = true;
  let v02Prefetched = false;

  function clearAllTimers() {
    waitingBeat = false;
    while (timers.length) clearTimeout(timers.pop());
    while (intervals.length) clearInterval(intervals.pop());
    while (activeTweens.length) {
      try {
        activeTweens.pop()?.kill();
      } catch {}
    }
    if (progressRaf) {
      cancelAnimationFrame(progressRaf);
      progressRaf = 0;
    }
    tapInterceptAdvance = null;
    if (cleanupCurrentScreen) {
      try {
        cleanupCurrentScreen();
      } catch {}
      cleanupCurrentScreen = null;
    }
  }

  const addTimer = (fn, ms) => {
    const id = window.setTimeout(fn, ms);
    timers.push(id);
    return id;
  };

  const addInterval = (fn, ms) => {
    const id = window.setInterval(fn, ms);
    intervals.push(id);
    return id;
  };

  const trackTween = (t) => {
    if (t) activeTweens.push(t);
    return t;
  };

  function preloadUpcoming(idx) {
    if (idx >= 3 && !v02Prefetched && VIDEO_CLIP_TWO?.src) {
      v02Prefetched = true;
      const link = document.createElement("link");
      link.rel = "prefetch";
      link.as = "video";
      link.href = VIDEO_CLIP_TWO.src;
      document.head.appendChild(link);
    }
    [idx, idx + 1, idx + 2].forEach((k) => {
      const scr = STORY_SCREENS[k];
      if (!scr?.preloadIds) return;
      scr.preloadIds.forEach((pid) => {
        const p = getPhoto(pid);
        if (!p || preloadedSet.has(pid)) return;
        preloadedSet.add(pid);
        const im = new Image();
        im.src = p.fullSrc;
      });
    });
  }

  // Minimal Cinema Chrome + Atmosphere Layers + Dual Slots for Real Transitions
  stageRoot.innerHTML = `
    <div class="story-shell theme-noir grade-noir" id="story-shell">
      <svg class="cinema-svg-defs" width="0" height="0" aria-hidden="true">
        <defs>
          <filter id="fx-film-burn" x="-10%" y="-10%" width="120%" height="120%">
            <feTurbulence id="fx-burn-turb" type="fractalNoise" baseFrequency="0.015" numOctaves="2" result="noise" />
            <feDisplacementMap in="SourceGraphic" in2="noise" scale="48" xChannelSelector="R" yChannelSelector="G" />
          </filter>
          <filter id="fx-ink-bleed" x="-10%" y="-10%" width="120%" height="120%">
            <feTurbulence id="fx-ink-turb" type="fractalNoise" baseFrequency="0.025" numOctaves="3" result="noise" />
            <feDisplacementMap in="SourceGraphic" in2="noise" scale="38" xChannelSelector="R" yChannelSelector="B" />
          </filter>
          <filter id="fx-sea-wave" x="-5%" y="-5%" width="110%" height="110%">
            <feTurbulence type="fractalNoise" baseFrequency="0.015 0.05" numOctaves="2" result="wave" />
            <feDisplacementMap in="SourceGraphic" in2="wave" scale="12" xChannelSelector="R" yChannelSelector="G" />
          </filter>
          <clipPath id="fx-heart-clip" clipPathUnits="objectBoundingBox">
            <g id="fx-heart-clip-xform" transform="translate(0.5 0.5) scale(1) translate(-0.5 -0.48)">
              <path d="M 0.5 0.88 C 0.24 0.70 0.06 0.52 0.06 0.34 C 0.06 0.18 0.18 0.08 0.31 0.08 C 0.40 0.08 0.46 0.14 0.50 0.21 C 0.54 0.14 0.60 0.08 0.69 0.08 C 0.82 0.08 0.94 0.18 0.94 0.34 C 0.94 0.52 0.76 0.70 0.50 0.88 Z" />
            </g>
          </clipPath>
        </defs>
      </svg>

      <!-- Viewport wrapping per-screen fresh DOM layers for glitch-free GPU transitions -->
      <main class="story-viewport" id="story-viewport"></main>

      <!-- Global Cinema Atmosphere Overlay Layers -->
      <div class="cinema-light-leak leak-a" id="cinema-leak-a" aria-hidden="true"></div>
      <div class="cinema-light-leak leak-b" id="cinema-leak-b" aria-hidden="true"></div>
      <div class="cinema-vignette-layer" aria-hidden="true"></div>
      <div class="cinema-motes-layer" id="cinema-motes-layer" aria-hidden="true"></div>
      <canvas class="cinema-grain-canvas" id="cinema-grain-canvas" aria-hidden="true"></canvas>

      <!-- Transition FX Layers -->
      <div class="cinema-flash-fx" id="cinema-flash-fx" aria-hidden="true"></div>
      <div class="cinema-burn-fx" id="cinema-burn-fx" aria-hidden="true"></div>
      <div class="cinema-dust-layer" id="cinema-dust-layer" aria-hidden="true"></div>

      <!-- Minimal 1px Gold Hairline Progress + Quiet Speaker Toggle (NO app bars!) -->
      <div class="cinema-progress-hairline" aria-hidden="true">
        <div class="cinema-progress-fill" id="cinema-progress-fill"></div>
      </div>

      <button type="button" class="cinema-audio-btn" id="story-audio-btn" aria-label="Bật/Tắt nhạc">🔊</button>

      <!-- Ephemeral Serif Day Whisper (fades out cleanly after 1.5s on screen change) -->
      <div class="cinema-day-whisper" id="cinema-day-whisper" aria-hidden="true"></div>
    </div>
  `;

  const shellEl = stageRoot.querySelector("#story-shell");
  const viewportEl = stageRoot.querySelector("#story-viewport");
  let inSlot = null;
  const grainCanvas = stageRoot.querySelector("#cinema-grain-canvas");
  const motesLayer = stageRoot.querySelector("#cinema-motes-layer");
  const leakA = stageRoot.querySelector("#cinema-leak-a");
  const leakB = stageRoot.querySelector("#cinema-leak-b");
  const flashFx = stageRoot.querySelector("#cinema-flash-fx");
  const burnFx = stageRoot.querySelector("#cinema-burn-fx");
  const dustLayer = stageRoot.querySelector("#cinema-dust-layer");
  const hairlineFill = stageRoot.querySelector("#cinema-progress-fill");
  const audioBtnEl = stageRoot.querySelector("#story-audio-btn");
  const dayWhisperEl = stageRoot.querySelector("#cinema-day-whisper");

  const atmosphere = createCinemaAtmosphere({
    shellEl,
    grainCanvas,
    motesContainer: motesLayer,
    leaks: [leakA, leakB],
    isLiteMode,
  });

  function syncAudioIcon() {
    if (audioBtnEl) audioBtnEl.textContent = audio.isMuted() ? "🔇" : "🔊";
  }

  audioBtnEl?.addEventListener("click", async (e) => {
    e.stopPropagation();
    await audio.toggle();
    syncAudioIcon();
  });
  audio.onChange(syncAudioIcon);

  let dayWhisperTween = null;
  function flashDayWhisper(n, isClimax = false) {
    const val = Math.min(100, Math.max(highestDay, Math.round(n)));
    highestDay = val;
    if (!dayWhisperEl || isClimax) {
      if (dayWhisperEl) dayWhisperEl.style.opacity = "0";
      return;
    }
    dayWhisperEl.textContent = `Day ${String(val).padStart(2, "0")}`;
    dayWhisperTween?.kill();
    dayWhisperTween = gsap
      .timeline()
      .fromTo(dayWhisperEl, { opacity: 0, y: 6 }, { opacity: 0.78, y: 0, duration: 0.35, ease: "power2.out" })
      .to(dayWhisperEl, { opacity: 0, y: -4, delay: 1.15, duration: 0.5, ease: "sine.in" });
  }

  function updateHairlineProgress(screenIdx, activeFrac = 0) {
    if (!hairlineFill) return;
    const total = Math.max(1, STORY_SCREENS.length - 1);
    const overall = Math.min(1, Math.max(0.01, (screenIdx + activeFrac) / total));
    hairlineFill.style.transform = `scaleX(${overall.toFixed(4)})`;
  }

  // Left = Back, Right = Next (no hold pause)
  function bindTapNavigation() {
    const isInteractiveTarget = (el) =>
      Boolean(
        el?.closest("button, a, input, .interactive-zone, .finale-sheet-backdrop, .finale-sheet-panel")
      );

    shellEl.addEventListener("pointerdown", (e) => {
      if (!running || isInteractiveTarget(e.target)) {
        pointerDownAt = 0;
        return;
      }
      pointerDownX = e.clientX;
      pointerDownY = e.clientY;
      pointerDownAt = performance.now();
    });

    shellEl.addEventListener("pointerup", (e) => {
      if (!running || !pointerDownAt || isInteractiveTarget(e.target)) return;
      const elapsed = performance.now() - pointerDownAt;
      pointerDownAt = 0;
      const dx = Math.abs(e.clientX - pointerDownX);
      const dy = Math.abs(e.clientY - pointerDownY);
      if (elapsed < 450 && dx < 28 && dy < 28) {
        const w = window.innerWidth || 390;
        if (e.clientX < w * 0.36) {
          prevScreen();
        } else if (tapInterceptAdvance && tapInterceptAdvance()) {
          return;
        } else {
          nextScreen();
        }
      }
    });
  }
  bindTapNavigation();

  function tickTimedLoop(now) {
    if (!running || screenDurationMs === null) {
      progressRaf = 0;
      return;
    }
    if (!lastFrameMs) lastFrameMs = now;
    // Only clamp huge tab-switch gaps (>500ms) so visual timeline stays 1:1 with real music clock
    const dt = Math.min(500, Math.max(0, now - lastFrameMs));
    lastFrameMs = now;

    if (document.visibilityState === "visible") {
      screenElapsedMs += dt;
      const scr = STORY_SCREENS[currentIdx];
      // Soft audio clock lock keeps all screen transitions & beat cuts within ±15ms of real music
      if (
        audioClockLocked &&
        scr &&
        scr.startMs < 95000 &&
        audio.isPlaying?.()
      ) {
        const audioMs = (audio.getCurrentTime?.() || 0) * 1000;
        if (audioMs >= scr.startMs - 850 && audioMs <= scr.endMs + 850) {
          const targetElapsed = audioMs - scr.startMs;
          const diff = targetElapsed - screenElapsedMs;
          if (Math.abs(diff) > 30 && Math.abs(diff) < 900) {
            screenElapsedMs += diff * 0.28;
          }
        }
      }
      const frac = Math.min(1, screenElapsedMs / screenDurationMs);
      updateHairlineProgress(currentIdx, frac);
      if (scr) {
        const curDay = scr.dayStart + (scr.dayEnd - scr.dayStart) * frac;
        highestDay = Math.min(100, Math.max(highestDay, Math.round(curDay)));
      }
      if (screenElapsedMs >= screenDurationMs) {
        const excess = Math.min(120, Math.max(0, screenElapsedMs - screenDurationMs));
        goToScreen(currentIdx + 1, excess, true);
        return;
      }
    }
    progressRaf = requestAnimationFrame(tickTimedLoop);
  }

  /** Render separated 3D parallax photo: blurred enlarged backdrop behind crisp foreground frame */
  function renderDepthPhoto(photo, extraCls = "") {
    if (!photo) return "";
    const pos = photo.objectPosition || "50% 45%";
    return `
      <div class="cin-depth-photo ${extraCls}">
        <div class="cin-depth-bg-layer">
          <img class="cin-depth-bg-img" src="${photo.fullSrc}" alt="" style="object-position:${pos};" />
        </div>
        <div class="cin-depth-fg-layer">
          <img class="cin-depth-fg-img" src="${photo.fullSrc}" alt="${photo.titleVi}" style="object-position:${pos};" />
        </div>
      </div>
    `;
  }

  /** Split string into animated staggered span.cin-char nodes */
  function setStaggerText(el, str, { stagger = 0.068, delay = 0.25, mode = "rise" } = {}) {
    if (!el) return;
    const chars = Array.from(str || "");
    el.innerHTML = chars
      .map((c) => `<span class="cin-char">${c === " " ? "&nbsp;" : c}</span>`)
      .join("");
    const nodes = el.querySelectorAll(".cin-char");
    if (mode === "bounce") {
      trackTween(
        gsap.fromTo(
          nodes,
          { opacity: 0, y: -22, scale: 0.72 },
          { opacity: 1, y: 0, scale: 1, duration: 0.55, stagger, delay, ease: "back.out(2.1)" }
        )
      );
    } else {
      trackTween(
        gsap.fromTo(
          nodes,
          { opacity: 0, y: 12, filter: "blur(5px)" },
          { opacity: 1, y: 0, filter: "blur(0px)", duration: 0.45, stagger, delay, ease: "power2.out" }
        )
      );
    }
  }

  /** Animate SVG stroke paths sequentially */
  function animateSvgDraw(container, selector = ".hand-draw-path", delay = 0.4, dur = 1.0) {
    const paths = container?.querySelectorAll(selector);
    paths?.forEach((p, i) => {
      const len = p.getAttribute("pathLength") ? Number(p.getAttribute("pathLength")) : 100;
      gsap.set(p, { strokeDasharray: len, strokeDashoffset: len, opacity: 1 });
      trackTween(
        gsap.to(p, {
          strokeDashoffset: 0,
          duration: dur,
          delay: delay + i * 0.22,
          ease: "power2.inOut",
        })
      );
    });
  }

  function renderScreenContent(scr) {
    const amp = atmosphere.ampScale;

    // 1. DAY 1: Black -> Typewriter "2026.09.09" + cursor -> burst dust -> Blur-in Push-in Photo + Right Vertical Text + Hand Heart
    if (scr.id === "day1") {
      const p23 = getPhoto("p23");
      inSlot.innerHTML = `
        <div class="scr-stage scr-day1">
          <div class="day1-noir" id="day1-noir">
            <div class="day1-tw-row">
              <span class="day1-typewriter" id="day1-typewriter"></span>
              <span class="day1-cursor" aria-hidden="true">|</span>
            </div>
            <div class="day1-burst-layer" id="day1-burst-layer"></div>
          </div>

          <div class="day1-photo-wrap" id="day1-photo-wrap">
            ${renderDepthPhoto(p23)}
            <div class="cin-edge-shadow edge-right" aria-hidden="true"></div>
            <svg class="hand-svg-float pos-day1-heart" viewBox="0 0 80 76" aria-hidden="true">
              <path class="hand-draw-path" pathLength="100" d="M 40 64 C 19 48 10 35 10 23 A 14 14 0 0 1 40 18 A 14 14 0 0 1 70 23 C 70 35 61 48 40 64 Z" />
            </svg>
            <div class="day1-editorial-vertical">
              <h2 class="cin-zh-vertical" id="day1-zh"></h2>
              <p class="cin-vi-vertical-companion" id="day1-vi">${p23.titleVi}</p>
            </div>
          </div>
          <span class="day1-tap-whisper" id="day1-tap-hint">點右邊下一頁 · Chạm phải để tiếp ›</span>
        </div>
      `;

      const twEl = inSlot.querySelector("#day1-typewriter");
      const noirEl = inSlot.querySelector("#day1-noir");
      const burstLayer = inSlot.querySelector("#day1-burst-layer");
      const photoWrap = inSlot.querySelector("#day1-photo-wrap");
      const zhEl = inSlot.querySelector("#day1-zh");
      const viEl = inSlot.querySelector("#day1-vi");
      const hintEl = inSlot.querySelector("#day1-tap-hint");

      gsap.set(photoWrap, { opacity: 0, filter: isLiteMode ? "none" : "blur(14px)" });
      gsap.set(viEl, { opacity: 0, y: 8 });

      const dateStr = "2026.09.09";
      const burstTargetMs = scr.beatCutsMs?.[0] || 1741;
      let ci = 0;
      addTimer(() => {
        const iv = addInterval(() => {
          ci++;
          if (twEl) twEl.textContent = dateStr.slice(0, ci);
          if (ci >= dateStr.length) {
            clearInterval(iv);
            const settleDelay = Math.max(180, burstTargetMs - screenElapsedMs);
            addTimer(() => {
              if (burstLayer) {
                for (let k = 0; k < 20; k++) {
                  const s = document.createElement("span");
                  s.className = "day1-dust-spark";
                  s.style.left = `${28 + Math.random() * 44}%`;
                  s.style.top = "48%";
                  burstLayer.appendChild(s);
                  gsap.to(s, {
                    x: (Math.random() - 0.5) * 160,
                    y: (Math.random() - 0.5) * 160,
                    scale: 0,
                    opacity: 0,
                    duration: 0.75,
                    ease: "power2.out",
                    onComplete: () => s.remove(),
                  });
                }
              }
              trackTween(gsap.to(noirEl, { opacity: 0, duration: 0.55, ease: "power2.inOut" }));
              trackTween(
                gsap.to(photoWrap, { opacity: 1, filter: "blur(0px)", duration: 0.8, ease: "power2.out" })
              );
              animateCameraMotion({
                fgEl: photoWrap.querySelector(".cin-depth-fg-img"),
                bgEl: photoWrap.querySelector(".cin-depth-bg-img"),
                motionType: "pushIn",
                durationSec: 4.5,
                ampScale: amp,
              });
              setStaggerText(zhEl, "我們在一起的第一天", { stagger: 0.065, delay: 0.15 });
              trackTween(gsap.to(viEl, { opacity: 1, y: 0, duration: 0.55, delay: 0.95, ease: "sine.out" }));
              animateSvgDraw(photoWrap, ".hand-draw-path", 0.5, 0.9);
              audio.playSfx("spark");
            }, 200);
          }
        }, 60);
      }, 280);

      // Show single right-tap whisper 3s then dissolve cleanly
      addTimer(() => {
        if (hintEl) trackTween(gsap.to(hintEl, { opacity: 0, duration: 0.45, onComplete: () => (hintEl.hidden = true) }));
      }, 3000);
      return;
    }

    // 2. SEP BEACH: Diagonal Dual Slice + Illuminated Seam + Kite Wind Ribbon + Mixed Back Watermark "海邊"
    if (scr.id === "sep_beach") {
      const p11 = getPhoto("p11");
      const p13 = getPhoto("p13");
      inSlot.innerHTML = `
        <div class="scr-stage scr-sep-beach">
          <div class="beach-diag-pane diag-top" id="diag-top">
            <div class="cin-depth-photo">
              <div class="cin-depth-bg-layer">
                <img class="cin-depth-bg-img" src="${p11.fullSrc}" alt="" style="object-position:50% 62%;" />
              </div>
              <div class="cin-depth-fg-layer">
                <img class="cin-depth-fg-img" src="${p11.fullSrc}" alt="${p11.titleVi}" style="object-position:50% 62%;" />
              </div>
            </div>
            <div class="cin-radial-aura aura-tl" aria-hidden="true"></div>
            <div class="sep-watermark-bg" aria-hidden="true">海邊</div>
            <!-- Animated kite wind doodle over right sky away from left caption -->
            <svg class="hand-svg-float pos-kite-wind" viewBox="0 0 180 90" aria-hidden="true">
              <path class="hand-draw-path" pathLength="100" d="M 10 72 C 44 68 62 32 95 40 C 122 47 132 18 168 14" />
              <path class="hand-draw-path" pathLength="100" d="M 155 8 L 170 14 L 160 26" />
            </svg>
            <div class="beach-cap cap-top-left">
              <h2 class="cin-zh-mag" id="beach-zh-1"></h2>
              <p class="cin-vi-soft" id="beach-vi-1">${p11.titleVi}</p>
            </div>
          </div>

          <div class="beach-diag-pane diag-bot" id="diag-bot">
            ${renderDepthPhoto(p13)}
            <div class="cin-radial-aura aura-br" aria-hidden="true"></div>
            <svg class="hand-svg-float pos-sand-star" viewBox="0 0 64 64" aria-hidden="true">
              <path class="hand-draw-path" pathLength="100" d="M 32 8 L 36 26 L 54 32 L 36 38 L 32 56 L 28 38 L 10 32 L 28 26 Z" />
            </svg>
            <div class="beach-cap cap-bot-right">
              <h2 class="cin-zh-mag-sm" id="beach-zh-2"></h2>
              <p class="cin-vi-soft" id="beach-vi-2">${p13.titleVi}</p>
            </div>
          </div>

          <div class="diag-glow-seam" id="diag-glow-seam" aria-hidden="true"></div>
        </div>
      `;

      const topPane = inSlot.querySelector("#diag-top");
      const botPane = inSlot.querySelector("#diag-bot");
      const seam = inSlot.querySelector("#diag-glow-seam");

      trackTween(gsap.fromTo(topPane, { xPercent: -12, yPercent: -8 }, { xPercent: 0, yPercent: 0, duration: 0.9, ease: "power2.out" }));
      trackTween(gsap.fromTo(botPane, { xPercent: 12, yPercent: 8 }, { xPercent: 0, yPercent: 0, duration: 0.9, ease: "power2.out" }));
      trackTween(gsap.fromTo(seam, { scaleX: 0, opacity: 0 }, { scaleX: 1, opacity: 0.9, duration: 1.0, delay: 0.25, ease: "power2.out" }));

      animateCameraMotion({
        fgEl: topPane.querySelector(".cin-depth-fg-img"),
        bgEl: topPane.querySelector(".cin-depth-bg-img"),
        motionType: "panRight",
        durationSec: 7.0,
        ampScale: amp,
      });
      animateCameraMotion({
        fgEl: botPane.querySelector(".cin-depth-fg-img"),
        bgEl: botPane.querySelector(".cin-depth-bg-img"),
        motionType: "tiltUp",
        durationSec: 7.0,
        ampScale: amp,
      });

      setStaggerText(inSlot.querySelector("#beach-zh-1"), p11.titleZh, { stagger: 0.06, delay: 0.35 });
      setStaggerText(inSlot.querySelector("#beach-zh-2"), p13.titleZh, { stagger: 0.06, delay: 0.85 });
      gsap.set(["#beach-vi-1", "#beach-vi-2"], { opacity: 0, y: 6 });
      trackTween(gsap.to("#beach-vi-1", { opacity: 1, y: 0, duration: 0.6, delay: 1.25 }));
      trackTween(gsap.to("#beach-vi-2", { opacity: 1, y: 0, duration: 0.6, delay: 1.75 }));
      animateSvgDraw(inSlot, ".hand-draw-path", 0.7, 1.1);
      return;
    }

    // 3. SEP HUG: Pull-out Camera + Animated Bottom Sea Wave + "The Sea & Us" Script Wipe + "我們 ❤" Arrow
    if (scr.id === "sep_hug") {
      const p12 = getPhoto("p12");
      inSlot.innerHTML = `
        <div class="scr-stage scr-sep-hug">
          ${renderDepthPhoto(p12)}
          <div class="cin-radial-aura aura-tl-wide" aria-hidden="true"></div>
          <div class="sea-wave-strip${isLiteMode ? "" : " has-wave-filter"}" aria-hidden="true">
            <svg viewBox="0 0 400 72" preserveAspectRatio="none">
              <path d="M0 32 Q 100 12 200 32 T 400 32 L 400 72 L 0 72 Z" fill="rgba(165, 224, 244, 0.18)" />
              <path d="M0 45 Q 90 62 195 45 T 400 45 L 400 72 L 0 72 Z" fill="rgba(255, 226, 184, 0.14)" />
            </svg>
          </div>

          <div class="hug-editorial-tl">
            <span class="cin-script-wipe" id="hug-script">The sea &amp; us</span>
            <h2 class="cin-zh-lg" id="hug-zh"></h2>
            <p class="cin-vi-soft" id="hug-vi">${p12.titleVi}</p>
          </div>

          <div class="hug-arrow-note">
            <svg class="hand-svg-inline" viewBox="0 0 110 56" aria-hidden="true">
              <path class="hand-draw-path" pathLength="100" d="M 94 42 C 62 46 38 30 22 14" />
              <path class="hand-draw-path" pathLength="100" d="M 35 12 L 20 12 L 22 27" />
            </svg>
            <span class="hand-doodle-label">我們 ❤</span>
          </div>
        </div>
      `;

      animateCameraMotion({
        fgEl: inSlot.querySelector(".cin-depth-fg-img"),
        bgEl: inSlot.querySelector(".cin-depth-bg-img"),
        motionType: "pullOut",
        durationSec: 6.5,
        ampScale: amp,
      });

      const scriptEl = inSlot.querySelector("#hug-script");
      trackTween(
        gsap.fromTo(
          scriptEl,
          { clipPath: "inset(0 100% 0 0)", opacity: 0.7 },
          { clipPath: "inset(0 0% 0 0)", opacity: 1, duration: 1.05, delay: 0.25, ease: "power2.out" }
        )
      );
      setStaggerText(inSlot.querySelector("#hug-zh"), p12.titleZh, { stagger: 0.07, delay: 0.55 });
      gsap.set("#hug-vi", { opacity: 0, y: 6 });
      trackTween(gsap.to("#hug-vi", { opacity: 1, y: 0, duration: 0.6, delay: 1.55 }));
      animateSvgDraw(inSlot, ".hand-draw-path", 0.9, 1.0);
      return;
    }

    // 4. OCT SUNSET: 4-Photo Double-Exposure Blend + Horizon Lens Flare + Auto Circle & Half-Heart Lighthouse
    if (scr.id === "oct_sunset") {
      const seq = [
        { photo: getPhoto("p17"), motion: "dollyZoom", doodle: "circle" },
        { photo: getPhoto("p18"), motion: "panLeft", doodle: null },
        { photo: getPhoto("p20"), motion: "tiltUp", doodle: null },
        { photo: getPhoto("p26"), motion: "pushIn", doodle: "half_heart" },
      ].filter((x) => x.photo);

      inSlot.innerHTML = `
        <div class="scr-stage scr-oct-sunset">
          <div class="sunset-dbl-stack" id="sunset-dbl-stack">
            ${seq
              .map(
                ({ photo: p, doodle }, i) => `
              <div class="sunset-dbl-slide${i === 0 ? " is-active" : ""}" data-slide="${i}">
                ${renderDepthPhoto(p)}
                <div class="cin-radial-aura aura-br-warm" aria-hidden="true"></div>
                ${
                  doodle === "circle"
                    ? `<svg class="hand-svg-float pos-oct-circle" viewBox="0 0 180 180" aria-hidden="true">
                        <path class="hand-draw-path" pathLength="100" d="M 90 14 C 138 14 168 48 164 94 C 160 142 126 168 84 166 C 40 164 14 128 16 86 C 18 46 52 16 96 18" />
                      </svg>`
                    : ""
                }
                ${
                  doodle === "half_heart"
                    ? `<div class="auto-heart-overlay">
                        <svg class="half-heart-svg" id="auto-heart-svg" viewBox="0 0 180 170" aria-hidden="true">
                          <path class="heart-left-half" d="M90 148 C48 116 20 86 20 56 C20 31 40 16 61 16 C75 16 84 24 90 34" fill="none" stroke="#ffe2b8" stroke-width="5.5" stroke-linecap="round" />
                          <path class="heart-right-draw hand-draw-path" pathLength="100" d="M90 34 C96 24 105 16 119 16 C140 16 160 31 160 56 C160 86 132 116 90 148" fill="none" stroke="#ff8fab" stroke-width="6" stroke-linecap="round" />
                        </svg>
                      </div>`
                    : ""
                }
                <div class="oct-editorial-br">
                  <h2 class="cin-zh-lg" id="oct-zh-${i}"></h2>
                  <p class="cin-vi-soft" id="oct-vi-${i}">${p.titleVi}</p>
                </div>
              </div>`
              )
              .join("")}
          </div>
          <div class="sunset-lens-flare" id="sunset-lens-flare" aria-hidden="true"></div>
        </div>
      `;

      const slides = Array.from(inSlot.querySelectorAll(".sunset-dbl-slide"));
      const flare = inSlot.querySelector("#sunset-lens-flare");
      trackTween(
        gsap.fromTo(
          flare,
          { xPercent: -35, yPercent: 10, scale: 0.85, opacity: 0.45 },
          { xPercent: 45, yPercent: -15, scale: 1.25, opacity: 0.72, duration: 13.5, ease: "sine.inOut" }
        )
      );

      let cur = -1;
      const activateSlide = (idx) => {
        if (idx === cur || idx >= slides.length) return;
        const prev = cur >= 0 ? slides[cur] : null;
        cur = idx;
        const nextEl = slides[cur];
        const cfg = seq[cur];

        if (prev) {
          // Double-exposure overlap: keep outgoing lingering softly with mix-blend-mode: screen before fading out
          prev.classList.add("is-double-exposure");
          trackTween(
            gsap.to(prev, {
              opacity: 0,
              duration: 1.25,
              ease: "sine.inOut",
              onComplete: () => prev.classList.remove("is-active", "is-double-exposure"),
            })
          );
        }

        nextEl.classList.add("is-active");
        trackTween(gsap.fromTo(nextEl, { opacity: 0 }, { opacity: 1, duration: 0.85, ease: "sine.out" }));
        animateCameraMotion({
          fgEl: nextEl.querySelector(".cin-depth-fg-img"),
          bgEl: nextEl.querySelector(".cin-depth-bg-img"),
          motionType: cfg.motion,
          durationSec: 4.0,
          ampScale: amp,
        });
        setStaggerText(nextEl.querySelector(`#oct-zh-${cur}`), cfg.photo.titleZh, { stagger: 0.065, delay: 0.15 });
        const vEl = nextEl.querySelector(`#oct-vi-${cur}`);
        gsap.set(vEl, { opacity: 0, y: 6 });
        trackTween(gsap.to(vEl, { opacity: 1, y: 0, duration: 0.55, delay: 0.9 }));

        if (cfg.doodle === "circle") {
          animateSvgDraw(nextEl, ".hand-draw-path", 0.5, 1.15);
        } else if (cfg.doodle === "half_heart") {
          const hSvg = nextEl.querySelector("#auto-heart-svg");
          animateSvgDraw(nextEl, ".heart-right-draw", 0.45, 0.95);
          addTimer(() => hSvg?.classList.add("is-completed"), 1100);
        }
      };

      activateSlide(0);
      const slideBeats = scr.beatCutsMs || [0, 2775, 5562, 8360];
      const iv = addInterval(() => {
        let target = 0;
        for (let i = 0; i < slideBeats.length; i++) {
          if (screenElapsedMs >= slideBeats[i]) target = i;
        }
        activateSlide(Math.min(slides.length - 1, target));
      }, 65);
      cleanupCurrentScreen = () => clearInterval(iv);
      return;
    }

    // 5. NOV PHOTOBOOTH: Swaying Pinned Polaroid Strip + Beat Bokeh Lights + Elastic Bounce Characters
    if (scr.id === "nov_photobooth") {
      const stripPhotos = [getPhoto("p05"), getPhoto("p06"), getPhoto("p08"), getPhoto("p09")].filter(Boolean);
      const emojis = ["🥒", "😂", "✨", "🥰"];
      inSlot.innerHTML = `
        <div class="scr-stage scr-photobooth">
          <div class="nov-bokeh-field" id="nov-bokeh-field" aria-hidden="true">
            ${Array.from({ length: 7 }, (_, i) => `<span class="nov-bokeh-orb b${i}"></span>`).join("")}
          </div>

          <div class="photobooth-strip is-swaying" id="photobooth-strip">
            <div class="booth-header">人生四格 · 11.10 · 光達 ❤ 美蘭</div>
            <div class="booth-frames">
              ${stripPhotos
                .map(
                  (p, i) => `
                <div class="booth-frame" data-bframe="${i}">
                  <img class="story-cover-img" src="${p.fullSrc}" alt="${p.titleVi}" style="object-position:${p.objectPosition || "center"};" />
                  <span class="booth-sticker">${emojis[i]}</span>
                </div>`
                )
                .join("")}
            </div>
            <svg class="hand-svg-float pos-booth-doodle" viewBox="0 0 80 70" aria-hidden="true">
              <path class="hand-draw-path" pathLength="100" d="M 16 42 C 22 18 46 18 46 36 C 46 20 68 22 66 42 C 64 56 44 64 38 64 C 32 64 12 56 16 42 Z" />
            </svg>
          </div>

          <div class="nov-editorial-bl">
            <h2 class="cin-zh-lg" id="booth-zh"></h2>
            <p class="cin-vi-soft" id="booth-vi">Mặt nạ dưa leo · Sticker · Filter mắt to · Kề má</p>
          </div>
        </div>
      `;

      const strip = inSlot.querySelector("#photobooth-strip");
      const frames = Array.from(inSlot.querySelectorAll(".booth-frame"));
      const orbs = Array.from(inSlot.querySelectorAll(".nov-bokeh-orb"));

      trackTween(
        gsap.to(strip, {
          rotation: 1.5 * amp,
          y: 4,
          duration: 2.6,
          repeat: -1,
          yoyo: true,
          ease: "sine.inOut",
        })
      );

      // Gentle beat-pulsing night bokeh orbs
      const bokehIv = addInterval(() => {
        const pulse = audio.getBeatPulse();
        const boost = 1 + (pulse.bass || 0.2) * 0.45;
        orbs.forEach((o, i) => {
          o.style.transform = `scale(${(boost + (i % 2) * 0.08).toFixed(2)})`;
          o.style.opacity = String(0.32 + (pulse.energy || 0.2) * 0.42);
        });
      }, 90);

      let revealed = -1;
      const revealFrame = (idx) => {
        if (idx <= revealed || idx >= frames.length) return;
        revealed = idx;
        const fr = frames[idx];
        fr.classList.add("is-dropped");
        trackTween(
          gsap.fromTo(
            fr,
            { y: -32, scale: 0.88, opacity: 0, rotation: idx % 2 === 0 ? -3 : 3 },
            { y: 0, scale: 1, opacity: 1, rotation: 0, duration: 0.48, ease: "back.out(1.6)" }
          )
        );
        if (flashFx) {
          gsap.fromTo(flashFx, { opacity: 0.55 }, { opacity: 0, duration: 0.2, ease: "power2.out" });
        }
        audio.playSfx("shutter");
      };

      revealFrame(0);
      const frameBeats = scr.beatCutsMs || [0, 1404, 2786, 4191];
      const iv = addInterval(() => {
        let target = 0;
        for (let i = 0; i < frameBeats.length; i++) {
          if (screenElapsedMs >= frameBeats[i]) target = i;
        }
        revealFrame(Math.min(frames.length - 1, target));
      }, 65);

      setStaggerText(inSlot.querySelector("#booth-zh"), "屬於我們的搞怪貼紙日常", {
        stagger: 0.065,
        delay: 0.3,
        mode: "bounce",
      });
      gsap.set("#booth-vi", { opacity: 0, y: 6 });
      trackTween(gsap.to("#booth-vi", { opacity: 1, y: 0, duration: 0.55, delay: 1.55 }));
      animateSvgDraw(inSlot, ".hand-draw-path", 1.1, 1.0);

      cleanupCurrentScreen = () => {
        clearInterval(iv);
        clearInterval(bokehIv);
      };
      return;
    }

    // 6. MEAL VIDEO: Floating Tilted Phone Card playing v01 (dinner) -> Beat-synced swap to v02 (soft-serve ice cream!)
    if (scr.id === "meal_video") {
      const p21 = getPhoto("p21");
      const v2Src = VIDEO_CLIP_TWO?.src || "";
      const v2Poster = VIDEO_CLIP_TWO?.poster || VIDEO_CLIP.poster;
      inSlot.innerHTML = `
        <div class="scr-stage scr-video-phone">
          <div class="cin-depth-bg-layer">
            <img class="cin-depth-bg-img" src="${p21?.fullSrc || VIDEO_CLIP.poster}" alt="" />
          </div>
          <div class="phone-float-stage" id="phone-float-stage">
            <div class="steam-wisps" aria-hidden="true">
              ${Array.from({ length: 6 }, (_, i) => `<span class="steam-wisp w${i}"></span>`).join("")}
            </div>
            <div class="phone-bezel-frame" id="phone-bezel-frame">
              <div class="phone-notch" aria-hidden="true"></div>
              <video
                id="story-v01-video"
                class="phone-video-el"
                src="${VIDEO_CLIP.src}"
                poster="${VIDEO_CLIP.poster}"
                autoplay
                muted
                playsinline
                webkit-playsinline="true"
                loop
              ></video>
              ${
                v2Src
                  ? `<video
                      id="story-v02-video"
                      class="phone-video-el is-standby"
                      src="${v2Src}"
                      poster="${v2Poster}"
                      preload="auto"
                      muted
                      playsinline
                      webkit-playsinline="true"
                      loop
                    ></video>`
                  : ""
              }
              <span class="phone-clip-badge" id="phone-clip-badge">2026.11.19</span>
            </div>
          </div>

          <div class="meal-editorial-br">
            <span class="cin-script-wipe" id="meal-script">Our warm dinners</span>
            <h2 class="cin-zh-lg" id="meal-zh"></h2>
            <p class="cin-vi-soft" id="meal-vi">Những bữa cơm bình yên bên nhau</p>
            <svg class="hand-svg-inline meal-underline" viewBox="0 0 180 28" aria-hidden="true">
              <path class="hand-draw-path" pathLength="100" d="M 8 18 Q 92 6 172 16" />
            </svg>
          </div>
        </div>
      `;

      const vid1 = inSlot.querySelector("#story-v01-video");
      const vid2 = inSlot.querySelector("#story-v02-video");
      if (vid1) {
        vid1.muted = true;
        vid1.playsInline = true;
        vid1.play().catch(() => {});
      }
      if (vid2) {
        vid2.muted = true;
        vid2.playsInline = true;
      }

      const stageWrap = inSlot.querySelector("#phone-float-stage");
      const badgeEl = inSlot.querySelector("#phone-clip-badge");
      trackTween(gsap.set(stageWrap, { rotation: -3 * amp }));
      trackTween(
        gsap.to(stageWrap, {
          y: -9 * amp,
          rotation: -1.8 * amp,
          duration: 3.1,
          repeat: -1,
          yoyo: true,
          ease: "sine.inOut",
        })
      );

      animateCameraMotion({
        fgEl: inSlot.querySelector(".cin-depth-bg-img"),
        motionType: "tiltUp",
        durationSec: 6.5,
        ampScale: amp,
      });

      inSlot.querySelectorAll(".steam-wisp").forEach((w, i) => {
        trackTween(
          gsap.fromTo(
            w,
            { y: 12, x: (i % 2 === 0 ? -6 : 6), opacity: 0, scaleY: 0.7 },
            {
              y: -74,
              x: (i % 2 === 0 ? 12 : -12),
              opacity: 0.34,
              scaleY: 1.35,
              duration: 2.6 + i * 0.25,
              repeat: -1,
              delay: -i * 0.45,
              ease: "sine.inOut",
            }
          )
        );
      });

      trackTween(
        gsap.fromTo(
          "#meal-script",
          { clipPath: "inset(0 100% 0 0)" },
          { clipPath: "inset(0 0% 0 0)", duration: 0.95, delay: 0.25, ease: "power2.out" }
        )
      );
      setStaggerText(inSlot.querySelector("#meal-zh"), "一起吃飯的日常", { stagger: 0.08, delay: 0.4 });
      gsap.set("#meal-vi", { opacity: 0, y: 6 });
      trackTween(gsap.to("#meal-vi", { opacity: 1, y: 0, duration: 0.55, delay: 1.3 }));
      animateSvgDraw(inSlot, ".hand-draw-path", 1.1, 0.9);

      // Swap smoothly to new Soft-Serve Ice Cream clip (v02.mp4) right on strong downbeat!
      let swappedVideo = false;
      const vCutMs = scr.beatCutsMs?.[1] || 2786;
      const vIv = addInterval(() => {
        if (!swappedVideo && vid2 && screenElapsedMs >= vCutMs) {
          swappedVideo = true;
          try {
            vid2.currentTime = 0;
          } catch {}
          vid2.play().catch(() => {});
          vid2.classList.remove("is-standby");
          vid1?.classList.add("is-standby");
          if (flashFx) gsap.fromTo(flashFx, { opacity: 0.42 }, { opacity: 0, duration: 0.24, ease: "power2.out" });
          trackTween(gsap.fromTo(stageWrap, { rotation: 3.4 * amp, scale: 1.04 }, { rotation: 2.0 * amp, scale: 1, duration: 0.55, ease: "back.out(1.4)" }));
          if (badgeEl) badgeEl.textContent = VIDEO_CLIP_TWO?.displayDate || "2026.12.16";
          const scriptEl = inSlot.querySelector("#meal-script");
          const zhEl = inSlot.querySelector("#meal-zh");
          const viEl = inSlot.querySelector("#meal-vi");
          if (scriptEl) scriptEl.textContent = "Sweet soft-serve smile";
          if (zhEl) setStaggerText(zhEl, VIDEO_CLIP_TWO?.titleZh || "飯後一杯甜蜜霜淇淋", { stagger: 0.055, delay: 0.08 });
          if (viEl) {
            viEl.textContent = VIDEO_CLIP_TWO?.titleVi || "Ngọt ngào ly kem mát sau bữa ăn";
            gsap.fromTo(viEl, { opacity: 0, y: 6 }, { opacity: 1, y: 0, duration: 0.45, delay: 0.4 });
          }
          audio.playSfx("shutter");
        }
      }, 65);
      cleanupCurrentScreen = () => {
        clearInterval(vIv);
        try {
          vid1?.pause();
          vid2?.pause();
        } catch {}
      };
      return;
    }

    // 7. TAMSUI MOUNTAIN: True Double Exposure + Panning Cloud Layer + Vertical Quote -> Chemically Self-Developing 11.28 Polaroid
    if (scr.id === "tamsui_mountain") {
      const p22 = getPhoto("p22");
      const p21 = getPhoto("p21");
      const p07 = getPhoto("p07");
      const quoteZh = "千山萬水不如眼前你溫柔一望";
      inSlot.innerHTML = `
        <div class="scr-stage scr-mountain">
          <div class="mountain-phase" id="mountain-phase">
            ${renderDepthPhoto(p22)}
            <img class="mountain-cloud-overlay" id="mountain-cloud-overlay" src="${p21?.fullSrc || p22.fullSrc}" alt="" />
            <div class="cin-edge-shadow edge-left" aria-hidden="true"></div>
            <svg class="hand-svg-float pos-mountain-ridge" viewBox="0 0 180 70" aria-hidden="true">
              <path class="hand-draw-path" pathLength="100" d="M 10 56 L 52 24 L 84 44 L 124 14 L 170 50" />
            </svg>
            <div class="mountain-vertical-tl">
              <h2 class="cin-zh-vertical-sky" id="mountain-zh"></h2>
              <p class="cin-vi-vertical-companion" id="mountain-vi">Gió núi Đạm Thủy · ${p22.displayDate}</p>
            </div>
          </div>

          <div class="developed-polaroid-phase" id="developed-polaroid-phase" hidden>
            <div class="cin-depth-bg-layer">
              <img class="cin-depth-bg-img" src="${p07.fullSrc}" alt="" />
            </div>
            <div class="chem-polaroid-card" id="chem-polaroid-card">
              <div class="chem-photo-frame">
                <img class="chem-dev-img" id="chem-dev-img" src="${p07.fullSrc}" alt="${p07.titleVi}" style="object-position:${p07.objectPosition || "center"};" />
              </div>
              <div class="chem-chin">
                <span class="chem-chin-zh" id="chem-chin-zh">${p07.titleZh}</span>
                <span class="chem-chin-vi">${p07.displayDate} · ${p07.titleVi}</span>
              </div>
            </div>
          </div>
        </div>
      `;

      const mountainPhase = inSlot.querySelector("#mountain-phase");
      const cloudLayer = inSlot.querySelector("#mountain-cloud-overlay");
      const polaroidPhase = inSlot.querySelector("#developed-polaroid-phase");
      const devImg = inSlot.querySelector("#chem-dev-img");
      const devCard = inSlot.querySelector("#chem-polaroid-card");

      animateCameraMotion({
        fgEl: mountainPhase.querySelector(".cin-depth-fg-img"),
        bgEl: mountainPhase.querySelector(".cin-depth-bg-img"),
        motionType: "panLeft",
        durationSec: 4.5,
        ampScale: amp,
      });
      trackTween(
        gsap.fromTo(cloudLayer, { xPercent: -4, scale: 1.15 }, { xPercent: 5, scale: 1.08, duration: 5.0, ease: "sine.inOut" })
      );

      setStaggerText(inSlot.querySelector("#mountain-zh"), quoteZh, { stagger: 0.068, delay: 0.25 });
      gsap.set("#mountain-vi", { opacity: 0, y: 6 });
      trackTween(gsap.to("#mountain-vi", { opacity: 1, y: 0, duration: 0.65, delay: 1.55 }));
      animateSvgDraw(inSlot, ".hand-draw-path", 0.75, 1.1);

      let swapped = false;
      const mountCutMs = scr.beatCutsMs?.[1] || 2787;
      const swapIv = addInterval(() => {
        if (!swapped && screenElapsedMs >= mountCutMs) {
          swapped = true;
          trackTween(gsap.to(mountainPhase, { opacity: 0, duration: 0.55, ease: "sine.inOut" }));
          if (polaroidPhase) polaroidPhase.hidden = false;
          trackTween(
            gsap.fromTo(
              devCard,
              { opacity: 0, scale: 0.9, rotation: -4 },
              { opacity: 1, scale: 1, rotation: -1.5, duration: 0.65, ease: "power2.out" }
            )
          );
          trackTween(
            gsap.fromTo(
              devImg,
              { filter: "brightness(2.5) contrast(0.35) saturate(0.1) blur(10px)" },
              { filter: "brightness(1.0) contrast(1.02) saturate(1.06) blur(0px)", duration: 2.0, ease: "power2.out" }
            )
          );
        }
      }, 90);

      cleanupCurrentScreen = () => clearInterval(swapIv);
      return;
    }

    // 8. DEC MOMENT (2026.12.14 · Day 96): New Blossom Couple Portraits (p27 cheek-poke -> p28 silly close-up)
    if (scr.id === "dec_moment") {
      const p27 = getPhoto("p27");
      const p28 = getPhoto("p28");
      inSlot.innerHTML = `
        <div class="scr-stage scr-dec-moment">
          <div class="dec-sakura-layer" id="dec-sakura-layer" aria-hidden="true">
            ${Array.from({ length: 10 }, (_, i) => `<span class="sakura-petal s${i % 4}"></span>`).join("")}
          </div>

          <!-- Slide A: p27 cute pink cherry-blossom portrait framed cleanly with 3D blur backdrop -->
          <div class="dec-slide dec-slide-a" id="dec-slide-a">
            <div class="cin-depth-bg-layer">
              <img class="cin-depth-bg-img" src="${p27.fullSrc}" alt="" style="object-position:${p27.objectPosition || "center"};" />
            </div>
            <div class="dec-depth-stage">
              <div class="dec-card dec-card-wide" id="dec-card-a">
                <img class="cin-depth-fg-img" src="${p27.fullSrc}" alt="${p27.titleVi}" style="object-position:${p27.objectPosition || "center"};" />
              </div>
            </div>
            <svg class="hand-svg-float pos-dec-heart" viewBox="0 0 80 76" aria-hidden="true">
              <path class="hand-draw-path" pathLength="100" d="M 40 62 C 19 46 10 34 10 22 A 14 14 0 0 1 40 18 A 14 14 0 0 1 70 22 C 70 34 61 46 40 62 Z" />
            </svg>
            <div class="dec-editorial-bl">
              <span class="cin-script-wipe" id="dec-script">Day 96 · Sakura Glow</span>
              <h2 class="cin-zh-lg" id="dec-zh-1"></h2>
              <p class="cin-vi-soft" id="dec-vi-1">${p27.titleVi}</p>
            </div>
          </div>

          <!-- Slide B: p28 playful close-up portrait -->
          <div class="dec-slide dec-slide-b" id="dec-slide-b" hidden>
            <div class="cin-depth-bg-layer">
              <img class="cin-depth-bg-img" src="${p28.fullSrc}" alt="" style="object-position:${p28.objectPosition || "center"};" />
            </div>
            <div class="dec-depth-stage">
              <div class="dec-card dec-card-sq" id="dec-card-b">
                <img class="cin-depth-fg-img" src="${p28.fullSrc}" alt="${p28.titleVi}" style="object-position:${p28.objectPosition || "center"};" />
              </div>
            </div>
            <svg class="hand-svg-float pos-dec-star" viewBox="0 0 64 64" aria-hidden="true">
              <path class="hand-draw-path" pathLength="100" d="M 32 8 L 36 26 L 54 32 L 36 38 L 32 56 L 28 38 L 10 32 L 28 26 Z" />
            </svg>
            <div class="dec-editorial-bl">
              <h2 class="cin-zh-lg" id="dec-zh-2"></h2>
              <p class="cin-vi-soft" id="dec-vi-2">${p28.titleVi}</p>
            </div>
          </div>
        </div>
      `;

      const slideA = inSlot.querySelector("#dec-slide-a");
      const slideB = inSlot.querySelector("#dec-slide-b");

      animateCameraMotion({
        fgEl: slideA.querySelector(".cin-depth-fg-img"),
        bgEl: slideA.querySelector(".cin-depth-bg-img"),
        motionType: "pushIn",
        durationSec: 4.0,
        ampScale: amp,
      });

      trackTween(
        gsap.fromTo("#dec-script", { clipPath: "inset(0 100% 0 0)" }, { clipPath: "inset(0 0% 0 0)", duration: 0.9, delay: 0.2, ease: "power2.out" })
      );
      setStaggerText(inSlot.querySelector("#dec-zh-1"), p27.titleZh, { stagger: 0.06, delay: 0.3 });
      gsap.set("#dec-vi-1", { opacity: 0, y: 6 });
      trackTween(gsap.to("#dec-vi-1", { opacity: 1, y: 0, duration: 0.5, delay: 1.0 }));
      animateSvgDraw(slideA, ".hand-draw-path", 0.55, 0.9);

      inSlot.querySelectorAll(".sakura-petal").forEach((petal, i) => {
        petal.style.left = `${(i * 11 + 5) % 94}%`;
        trackTween(
          gsap.fromTo(
            petal,
            { y: -30, rotation: i * 32, opacity: 0 },
            {
              y: 860,
              x: (i % 2 === 0 ? 1 : -1) * (34 + i * 4),
              rotation: i * 32 + 190,
              opacity: 0.72,
              duration: 5.0 + (i % 3) * 0.9,
              repeat: -1,
              delay: -i * 0.48,
              ease: "none",
            }
          )
        );
      });

      let shownB = false;
      const decCutMs = scr.beatCutsMs?.[1] || 2809;
      const bIv = addInterval(() => {
        if (!shownB && screenElapsedMs >= decCutMs) {
          shownB = true;
          if (slideB) slideB.hidden = false;
          trackTween(gsap.to(slideA, { opacity: 0, duration: 0.65, ease: "sine.inOut" }));
          trackTween(gsap.fromTo(slideB, { opacity: 0, scale: 1.06 }, { opacity: 1, scale: 1, duration: 0.65, ease: "power2.out" }));
          animateCameraMotion({
            fgEl: slideB.querySelector(".cin-depth-fg-img"),
            bgEl: slideB.querySelector(".cin-depth-bg-img"),
            motionType: "pullOut",
            durationSec: 3.8,
            ampScale: amp,
          });
          setStaggerText(inSlot.querySelector("#dec-zh-2"), p28.titleZh, { stagger: 0.06, delay: 0.15, mode: "bounce" });
          gsap.set("#dec-vi-2", { opacity: 0, y: 6 });
          trackTween(gsap.to("#dec-vi-2", { opacity: 1, y: 0, duration: 0.5, delay: 0.85 }));
          animateSvgDraw(slideB, ".hand-draw-path", 0.45, 0.9);
        }
      }, 90);

      cleanupCurrentScreen = () => clearInterval(bIv);
      return;
    }

    // 9. HARBOR DEC (2026.12.16 · Day 97->99): Keelung Zhengbin Colorful Houses 6-Photo Beat Cascade (p29 -> p30..p34)
    if (scr.id === "harbor_dec") {
      const harborPhotos = ["p29", "p30", "p31", "p32", "p33", "p34"].map((id) => getPhoto(id)).filter(Boolean);
      const beatCuts = scr.beatCutsMs || [0, 2798, 3831, 4876, 5932, 6977];
      const tilts = [0, -2.2, 2.0, -1.5, 2.4, -1.2];
      const firstP = harborPhotos[0];

      inSlot.innerHTML = `
        <div class="scr-stage scr-harbor-dec">
          <div class="cin-depth-bg-layer">
            <img class="cin-depth-bg-img" id="harbor-bg-img" src="${firstP.fullSrc}" alt="" style="object-position:${firstP.objectPosition || "center"};" />
          </div>
          <div class="cin-radial-aura aura-bot-wide" aria-hidden="true"></div>
          <svg class="hand-svg-float pos-harbor-doodle" viewBox="0 0 110 56" aria-hidden="true">
            <path class="hand-draw-path" pathLength="100" d="M 10 38 Q 36 16 62 34 T 102 22" />
          </svg>
          <div class="harbor-stage">
            <div class="harbor-card-wrap harbor-card-landscape" id="harbor-card-wrap">
              <img class="cin-depth-fg-img" id="harbor-fg-img" src="${firstP.fullSrc}" alt="${firstP.titleVi}" style="object-position:${firstP.objectPosition || "center"};" />
              <span class="harbor-card-date">${firstP.displayDate || "2026.12.16"}</span>
            </div>
          </div>
          <div class="harbor-editorial-bl">
            <span class="cin-script-wipe" id="harbor-script">Day 98 · Zhengbin Harbor</span>
            <h2 class="cin-zh-lg" id="harbor-zh">${firstP.titleZh}</h2>
            <p class="cin-vi-soft" id="harbor-vi">${firstP.titleVi}</p>
          </div>
        </div>
      `;

      const bgImg = inSlot.querySelector("#harbor-bg-img");
      const cardWrap = inSlot.querySelector("#harbor-card-wrap");
      const fgImg = inSlot.querySelector("#harbor-fg-img");
      const zhEl = inSlot.querySelector("#harbor-zh");
      const viEl = inSlot.querySelector("#harbor-vi");

      animateCameraMotion({ fgEl: fgImg, bgEl: bgImg, motionType: "panRight", durationSec: 3.4, ampScale: amp });
      trackTween(
        gsap.fromTo("#harbor-script", { clipPath: "inset(0 100% 0 0)" }, { clipPath: "inset(0 0% 0 0)", duration: 0.85, delay: 0.15, ease: "power2.out" })
      );
      setStaggerText(zhEl, firstP.titleZh, { stagger: 0.055, delay: 0.15 });
      animateSvgDraw(inSlot, ".hand-draw-path", 0.35, 0.9);

      let activeCard = 0;
      const showHarborPhoto = (k) => {
        if (k === activeCard || k >= harborPhotos.length) return;
        activeCard = k;
        const p = harborPhotos[k];
        const isWide = p.orientation === "landscape";
        if (cardWrap) {
          cardWrap.classList.toggle("harbor-card-landscape", isWide);
          cardWrap.classList.toggle("harbor-card-portrait", !isWide);
        }
        if (bgImg) {
          bgImg.src = p.fullSrc;
          bgImg.style.objectPosition = p.objectPosition || "center";
        }
        if (fgImg) {
          fgImg.src = p.fullSrc;
          fgImg.alt = p.titleVi;
          fgImg.style.objectPosition = p.objectPosition || "center";
        }
        if (flashFx) gsap.fromTo(flashFx, { opacity: 0.36 }, { opacity: 0, duration: 0.2, ease: "power2.out" });
        gsap.killTweensOf(cardWrap);
        trackTween(
          gsap.fromTo(
            cardWrap,
            { scale: 0.92, rotation: (tilts[k] || 0) * 1.4, opacity: 0.72 },
            { scale: 1, rotation: tilts[k] || 0, opacity: 1, duration: 0.42, ease: "back.out(1.5)" }
          )
        );
        animateCameraMotion({
          fgEl: fgImg,
          bgEl: bgImg,
          motionType: k % 2 === 0 ? "pushIn" : "pullOut",
          durationSec: 2.6,
          ampScale: amp,
        });
        if (zhEl) {
          zhEl.textContent = p.titleZh;
          trackTween(gsap.fromTo(zhEl, { opacity: 0, y: 8 }, { opacity: 1, y: 0, duration: 0.35, ease: "power2.out" }));
        }
        if (viEl) {
          viEl.textContent = p.titleVi;
          trackTween(gsap.fromTo(viEl, { opacity: 0, y: 6 }, { opacity: 1, y: 0, duration: 0.35, delay: 0.08 }));
        }
        audio.playSfx("shutter");
      };

      const hIv = addInterval(() => {
        let target = 0;
        for (let i = 0; i < beatCuts.length; i++) {
          if (screenElapsedMs >= beatCuts[i]) target = i;
        }
        showHarborPhoto(Math.min(harborPhotos.length - 1, target));
      }, 60);

      cleanupCurrentScreen = () => clearInterval(hIv);
      return;
    }

    // 10. CLIMAX 100: All 33 Photos Fly Along Curved Paths Into Heart + Colossal Shimmer "100" + Multi-Depth Parallax Lanterns
    if (scr.id === "climax_100") {
      const useWebGL = !isLiteMode && typeof onShowClimaxWebGL === "function";
      // Generate parametric heart points for 25 photos
      const heartCoords = ALL_PHOTOS.map((p, i) => {
        const angle = (i / ALL_PHOTOS.length) * Math.PI * 2;
        const hx = 16 * Math.pow(Math.sin(angle), 3);
        const hy = -(
          13 * Math.cos(angle) -
          5 * Math.cos(2 * angle) -
          2 * Math.cos(3 * angle) -
          Math.cos(4 * angle)
        );
        return {
          photo: p,
          tx: hx * 7.8,
          ty: hy * 7.4 - 44,
          rot: (Math.random() - 0.5) * 14,
          startX: (Math.random() - 0.5) * 380,
          startY: (Math.random() - 0.5) * 640,
          startRot: (Math.random() - 0.5) * 95,
        };
      });

      inSlot.innerHTML = `
        <div class="scr-stage scr-climax-100">
          <div class="climax-heart-swarm" id="climax-heart-swarm">
            ${heartCoords
              .map(
                ({ photo }, i) => `
              <div class="swarm-photo-tile" data-tile="${i}">
                <img src="${photo.thumbSrc}" alt="" style="object-position:${photo.objectPosition || "center"};" />
              </div>`
              )
              .join("")}
            <div class="swarm-hero-tile" id="swarm-hero-tile">
              <img src="${getPhoto("p16").fullSrc}" alt="Quang Đạt & Mỹ Lan" />
            </div>
          </div>

          <div class="climax-lantern-amber-glow" id="climax-lantern-amber" aria-hidden="true"></div>
          <div class="climax-sky-lantern-layer" id="personal-lantern-layer"></div>

          <div class="climax-colossal-100" id="climax-colossal-100">
            <div class="climax-giant-num" id="climax-num-line">95</div>
            <svg class="climax-100-swoosh-svg" viewBox="0 0 220 26" aria-hidden="true">
              <path class="hand-draw-path" pathLength="100" d="M 24 14 Q 110 24 196 10" />
            </svg>
            <p class="climax-sub-bilingual">100 天快樂 · Kỷ niệm 100 ngày yêu nhau</p>
          </div>
        </div>
      `;

      if (useWebGL) onShowClimaxWebGL();

      const tiles = Array.from(inSlot.querySelectorAll(".swarm-photo-tile"));
      const heroTile = inSlot.querySelector("#swarm-hero-tile");
      const numEl = inSlot.querySelector("#climax-num-line");
      const layer = inSlot.querySelector("#personal-lantern-layer");
      const amberGlow = inSlot.querySelector("#climax-lantern-amber");
      const swarmWrap = inSlot.querySelector("#climax-heart-swarm");

      // Staggered curved swirl assembly of all 25 photos into the Heart!
      tiles.forEach((tile, i) => {
        const c = heartCoords[i];
        gsap.set(tile, { x: c.startX, y: c.startY, rotation: c.startRot, scale: 0.45, opacity: 0 });
        trackTween(
          gsap.to(tile, {
            x: c.tx,
            y: c.ty,
            rotation: c.rot,
            scale: 1,
            opacity: 1,
            duration: 1.45,
            delay: i * 0.036,
            ease: "power3.out",
          })
        );
      });
      trackTween(
        gsap.fromTo(heroTile, { scale: 0.3, opacity: 0 }, { scale: 1, opacity: 1, duration: 1.15, delay: 0.9, ease: "back.out(1.6)" })
      );
      trackTween(
        gsap.to(swarmWrap, { scale: 1.03, y: -4, duration: 2.2, repeat: -1, yoyo: true, ease: "sine.inOut", delay: 1.8 })
      );

      let dayVal = 95;
      highestDay = Math.max(highestDay, 95);
      const countIv = addInterval(() => {
        if (dayVal < 100) {
          dayVal++;
          highestDay = Math.max(highestDay, dayVal);
          if (numEl) numEl.textContent = String(dayVal);
          if (dayVal === 100) {
            numEl?.classList.add("is-100-shimmer");
            animateSvgDraw(inSlot, ".climax-100-swoosh-svg .hand-draw-path", 0.05, 0.9);
            clearInterval(countIv);
          }
        }
      }, 520);

      // Launch multi-depth background sky lanterns + Hero "光達 ❤ 美蘭" lantern RIGHT ON chorus bass beat (2763ms = 58.944s)!
      const lanternDelayMs = scr.beatCutsMs?.[1] || 2763;
      addTimer(() => {
        if (!running || STORY_SCREENS[currentIdx]?.id !== "climax_100") return;
        audio.playSfx("spark");
        trackTween(gsap.to(amberGlow, { opacity: 0.58, duration: 1.4, ease: "sine.inOut" }));

        if (layer) {
          for (let k = 0; k < 7; k++) {
            const bgL = document.createElement("div");
            bgL.className = "ambient-sky-lantern";
            const sc = 0.35 + (k % 3) * 0.18;
            bgL.style.left = `${12 + k * 12}%`;
            bgL.style.bottom = `${-10 - (k % 2) * 30}px`;
            bgL.style.transform = `scale(${sc})`;
            layer.appendChild(bgL);
            trackTween(
              gsap.to(bgL, {
                y: -680 - k * 35,
                x: (k % 2 === 0 ? 1 : -1) * (18 + k * 4),
                opacity: 0.1,
                duration: 4.8 + k * 0.35,
                ease: "sine.in",
              })
            );
          }
          const heroL = document.createElement("div");
          heroL.className = "personal-sky-lantern";
          heroL.innerHTML = `<span>光達 ❤ 美蘭</span>`;
          layer.appendChild(heroL);
        }
      }, lanternDelayMs);

      cleanupCurrentScreen = () => {
        clearInterval(countIv);
        if (useWebGL) onHideClimaxWebGL?.();
      };
      return;
    }

    // 10..16. CONCISE SINGLE-READ POETIC LETTER (Locked to scr.durationMs: 72ms/char -> 0.5s VI fade -> >=3.2s hold)
    if (scr.kind === "letter_sentence") {
      const { sentence, sentenceIndex, totalSentences } = scr;
      const bgPhoto = getPhoto(sentence.bgId);
      const isLastSentence = sentenceIndex === totalSentences - 1;
      const zhRaw = isLastSentence ? sentence.zh.replace(/——\s*光達\s*$/, "").trim() : sentence.zh;
      const zhChars = Array.from(zhRaw);
      const typingTotalMs = Math.min(1380, zhChars.length * 60);

      inSlot.innerHTML = `
        <div class="scr-stage scr-letter-kinetic" data-letter-phase="typing">
          <div class="cin-depth-bg-layer">
            <img class="letter-slow-bg-img" src="${bgPhoto?.fullSrc || ""}" alt="" />
          </div>
          <div class="letter-dark-scrim" aria-hidden="true"></div>
          <div class="kinetic-letter-stage" id="kinetic-letter-stage">
            <p class="kletter-zh-slow" id="kletter-zh-slow"></p>
            ${
              isLastSentence
                ? `<div class="letter-svg-sig" id="letter-svg-sig">
                    <span class="sig-dash">——</span>
                    <svg class="sig-svg" viewBox="0 0 116 46" aria-label="光達">
                      <text
                        id="sig-stroke-text"
                        class="sig-stroke"
                        x="56"
                        y="24"
                        text-anchor="middle"
                        dominant-baseline="central"
                        fill="#ffe2b8"
                        fill-opacity="0"
                        stroke="#ffe2b8"
                        stroke-width="1.2"
                        stroke-dasharray="280"
                        stroke-dashoffset="280"
                        font-family="'Noto Serif TC', 'PingFang TC', Georgia, serif"
                        font-weight="600"
                        font-size="30"
                        letter-spacing="6"
                      >光達</text>
                    </svg>
                  </div>`
                : ""
            }
            <p class="kletter-vi-slow" id="kletter-vi-slow">${sentence.vi}</p>
          </div>
        </div>
      `;

      const stageEl = inSlot.querySelector(".scr-letter-kinetic");
      const bgImg = inSlot.querySelector(".letter-slow-bg-img");
      const zhEl = inSlot.querySelector("#kletter-zh-slow");
      const sigEl = inSlot.querySelector("#letter-svg-sig");
      const viEl = inSlot.querySelector("#kletter-vi-slow");

      animateCameraMotion({
        fgEl: bgImg,
        motionType: scr.cameraMotion || "pushIn",
        durationSec: (scr.durationMs || 5000) / 1000,
        ampScale: amp,
      });

      let phase = "typing";
      let zhIdx = 0;
      let typeIv = 0;
      let fadeTimer = 0;

      const enterHoldPhase = () => {
        if (phase === "holding") return;
        phase = "holding";
        if (stageEl) stageEl.dataset.letterPhase = "holding";
      };

      const startViFade = () => {
        if (phase === "fading_vi" || phase === "holding") return;
        phase = "fading_vi";
        if (stageEl) stageEl.dataset.letterPhase = "fading_vi";
        if (isLastSentence && sigEl) {
          sigEl.classList.add("is-drawing");
          const sigTxt = sigEl.querySelector("#sig-stroke-text");
          if (sigTxt) {
            trackTween(gsap.to(sigTxt, { strokeDashoffset: 0, duration: 0.75, ease: "power2.inOut" }));
            trackTween(gsap.to(sigTxt, { fillOpacity: 1, duration: 0.5, delay: 0.3, ease: "sine.out" }));
          }
        }
        if (viEl) viEl.classList.add("is-visible");
        fadeTimer = window.setTimeout(() => enterHoldPhase(), 500);
      };

      const revealSentenceImmediately = () => {
        clearInterval(typeIv);
        clearTimeout(fadeTimer);
        if (zhEl) {
          zhEl.innerHTML = zhChars.map((c) => `<span class="cin-ink-char is-shown">${c}</span>`).join("");
        }
        if (isLastSentence && sigEl) {
          sigEl.classList.add("is-drawing");
          const sigTxt = sigEl.querySelector("#sig-stroke-text");
          if (sigTxt) gsap.set(sigTxt, { strokeDashoffset: 0, fillOpacity: 1 });
        }
        if (viEl) {
          viEl.style.transition = "none";
          viEl.classList.add("is-visible");
        }
        // Reset hold window to keep clean reading pause after reveal tap
        screenElapsedMs = Math.min(screenElapsedMs, typingTotalMs + 500);
        enterHoldPhase();
      };

      tapInterceptAdvance = () => {
        if (phase === "typing" || phase === "fading_vi") {
          revealSentenceImmediately();
          return true;
        }
        return false;
      };

      const stepMs = Math.max(48, Math.floor(typingTotalMs / Math.max(1, zhChars.length)));
      typeIv = window.setInterval(() => {
        if (!running) {
          clearInterval(typeIv);
          return;
        }
        if (zhIdx < zhChars.length) {
          const ch = zhChars[zhIdx];
          const span = document.createElement("span");
          span.className = "cin-ink-char";
          span.textContent = ch;
          zhEl?.appendChild(span);
          requestAnimationFrame(() => span.classList.add("is-shown"));
          zhIdx++;
        }
        if (zhIdx >= zhChars.length) {
          clearInterval(typeIv);
          startViFade();
        }
      }, stepMs);

      cleanupCurrentScreen = () => {
        clearInterval(typeIv);
        clearTimeout(fadeTimer);
      };
      return;
    }

    // 16. LOVE YOU: SVG Heart Mask Opening + Stroked Calligraphy "我愛你" + Beat Heart + Falling Petals
    if (scr.id === "love_you") {
      const p18 = getPhoto("p18");
      inSlot.innerHTML = `
        <div class="scr-stage scr-love-you">
          ${renderDepthPhoto(p18)}
          <div class="cin-radial-aura aura-bot-wide" aria-hidden="true"></div>
          <div class="petals-layer" id="petals-layer" aria-hidden="true">
            ${Array.from({ length: 12 }, (_, i) => `<span class="rose-petal p${i % 4}"></span>`).join("")}
          </div>

          <div class="love-you-center">
            <svg class="love-you-svg" width="270" height="78" viewBox="0 0 300 78" aria-label="我愛你">
              <text
                id="love-stroke-text"
                x="150"
                y="40"
                text-anchor="middle"
                dominant-baseline="central"
                fill="#ffe2b8"
                fill-opacity="0"
                stroke="#ffe2b8"
                stroke-width="1.5"
                stroke-dasharray="480"
                stroke-dashoffset="480"
                font-family="'Noto Serif TC', 'PingFang TC', Georgia, serif"
                font-weight="600"
                font-size="52"
                letter-spacing="12"
              >我愛你</text>
            </svg>
            <span class="cin-script-love">Always &amp; Forever</span>
            <p class="love-you-vi">Anh yêu em · Mãi bên nhau như ngày đầu</p>
            <div class="love-you-heart" id="love-beat-heart" aria-hidden="true">❤</div>
          </div>
        </div>
      `;

      animateCameraMotion({
        fgEl: inSlot.querySelector(".cin-depth-fg-img"),
        bgEl: inSlot.querySelector(".cin-depth-bg-img"),
        motionType: "dollyZoom",
        durationSec: 6.5,
        ampScale: amp,
      });

      const strokeTxt = inSlot.querySelector("#love-stroke-text");
      trackTween(
        gsap.to(strokeTxt, {
          strokeDashoffset: 0,
          duration: 1.65,
          delay: 0.3,
          ease: "power2.inOut",
        })
      );
      trackTween(gsap.to(strokeTxt, { fillOpacity: 1, duration: 0.9, delay: 1.2, ease: "sine.out" }));

      inSlot.querySelectorAll(".rose-petal").forEach((petal, i) => {
        petal.style.left = `${(i * 9 + 4) % 95}%`;
        trackTween(
          gsap.fromTo(
            petal,
            { y: -40, rotation: i * 25, opacity: 0 },
            {
              y: 860,
              x: (i % 2 === 0 ? 1 : -1) * (40 + i * 5),
              rotation: i * 25 + 210,
              opacity: 0.72,
              duration: 5.5 + (i % 4) * 1.1,
              repeat: -1,
              delay: -i * 0.55,
              ease: "none",
            }
          )
        );
      });

      const beatHeart = inSlot.querySelector("#love-beat-heart");
      const hIv = addInterval(() => {
        const pulse = audio.getBeatPulse();
        const sc = 1 + Math.min(0.28, (pulse.bass || 0.25) * 0.35);
        if (beatHeart) beatHeart.style.transform = `scale(${sc.toFixed(2)})`;
      }, 70);
      cleanupCurrentScreen = () => clearInterval(hIv);
      return;
    }

    // 17. FINALE SAVE: Floating Handwritten Scrapbook Collage (Washi Tape + Hand Doodles) + Clean Actions & Optional Sheets
    if (scr.id === "finale_save") {
      const collageSet = [
        { id: "p11", cls: "sb-card-tl", rot: -7 },
        { id: "p29", cls: "sb-card-tr", rot: 6 },
        { id: "p27", cls: "sb-card-bl", rot: -5 },
        { id: "p33", cls: "sb-card-br", rot: 7 },
        { id: "p16", cls: "sb-card-center", rot: -1.5 },
      ]
        .map((c) => ({ ...c, photo: getPhoto(c.id) }))
        .filter((c) => c.photo);

      inSlot.innerHTML = `
        <div class="scr-stage scr-finale-save">
          <div class="finale-love-banner">
            <span class="finale-love-zh">我愛你</span>
            <span class="finale-love-script">Our 100 Days</span>
            <span class="finale-love-vi">Quang Đạt ❤ Mỹ Lan · 2026.09.09 — 2026.12.18</span>
          </div>

          <div class="scrapbook-wall" id="scrapbook-wall">
            ${collageSet
              .map(
                ({ photo, cls, rot }, i) => `
              <figure class="sb-polaroid ${cls}" data-sb="${i}" style="--sb-rot:${rot}deg;">
                <span class="sb-washi-tape" aria-hidden="true"></span>
                <div class="sb-img-frame">
                  <img src="${photo.fullSrc}" alt="${photo.titleVi}" style="object-position:${photo.objectPosition || "center"};" />
                </div>
              </figure>`
              )
              .join("")}
            <svg class="hand-svg-float pos-sb-heart" viewBox="0 0 80 76" aria-hidden="true">
              <path class="hand-draw-path" pathLength="100" d="M 40 62 C 19 46 10 34 10 22 A 14 14 0 0 1 40 18 A 14 14 0 0 1 70 22 C 70 34 61 46 40 62 Z" />
            </svg>
            <svg class="hand-svg-float pos-sb-star" viewBox="0 0 64 64" aria-hidden="true">
              <path class="hand-draw-path" pathLength="100" d="M 32 8 L 36 26 L 54 32 L 36 38 L 32 56 L 28 38 L 10 32 L 28 26 Z" />
            </svg>
          </div>

          <!-- Hidden offscreen poster preview pre-rendered cleanly for immediate instant download/share -->
          <img id="poster-preview-img" class="sr-poster-cache" alt="" aria-hidden="true" />

          <div class="finale-actions-dock interactive-zone">
            <button type="button" class="btn-save-poster" id="btn-save-poster">📸 Lưu ảnh kỷ niệm · 保存紀念圖</button>
            <div class="finale-secondary-row">
              <button type="button" class="btn-finale-sec" id="btn-story-replay">↺ 再看一次</button>
              <button type="button" class="btn-finale-sec" id="btn-open-coupons">🎟 兌換券 · Phiếu đổi quà</button>
              <button type="button" class="btn-finale-sec" id="btn-open-next100">📝 下一個100天 · 100 ngày tới</button>
            </div>
          </div>

          <div class="finale-sheet-backdrop interactive-zone" id="finale-sheet-backdrop" hidden></div>
          <div class="finale-sheet-panel interactive-zone" id="finale-sheet-panel" hidden>
            <div class="sheet-drag-pill" aria-hidden="true"></div>
            <button type="button" class="sheet-close-btn" id="btn-close-sheet" aria-label="Đóng">✕</button>
            <div class="sheet-body" id="finale-sheet-body"></div>
          </div>
        </div>
      `;

      // Gentle swaying scrapbook polaroids
      inSlot.querySelectorAll(".sb-polaroid").forEach((card, i) => {
        trackTween(
          gsap.fromTo(
            card,
            { opacity: 0, scale: 0.85, y: 18 },
            { opacity: 1, scale: 1, y: 0, duration: 0.7, delay: i * 0.08, ease: "back.out(1.4)" }
          )
        );
        trackTween(
          gsap.to(card, {
            rotation: `+=${i % 2 === 0 ? 1.8 : -1.8}`,
            y: i % 2 === 0 ? -4 : 4,
            duration: 3.2 + i * 0.3,
            repeat: -1,
            yoyo: true,
            ease: "sine.inOut",
            delay: 0.8,
          })
        );
      });
      animateSvgDraw(inSlot, ".hand-draw-path", 0.65, 1.1);

      const previewImg = inSlot.querySelector("#poster-preview-img");
      const saveBtn = inSlot.querySelector("#btn-save-poster");
      const sheetBackdrop = inSlot.querySelector("#finale-sheet-backdrop");
      const sheetPanel = inSlot.querySelector("#finale-sheet-panel");
      const sheetBody = inSlot.querySelector("#finale-sheet-body");

      const loadPoster = async () => {
        if (!cachedPoster) cachedPoster = await generateMemoryPoster1080x1920();
        if (previewImg && cachedPoster?.dataUrl) previewImg.src = cachedPoster.dataUrl;
      };
      loadPoster();

      const closeSheet = () => {
        sheetPanel?.classList.remove("is-open");
        addTimer(() => {
          if (sheetBackdrop) sheetBackdrop.hidden = true;
          if (sheetPanel) sheetPanel.hidden = true;
        }, 260);
      };

      const openSheet = (type) => {
        if (!sheetBody || !sheetPanel || !sheetBackdrop) return;
        sheetBackdrop.hidden = false;
        sheetPanel.hidden = false;
        void sheetPanel.offsetWidth;
        sheetPanel.classList.add("is-open");

        if (type === "coupons") {
          const redeemed = new Set(safeReadStorage(STORAGE_COUPONS_KEY, []));
          sheetBody.innerHTML = `
            <div class="sheet-head">
              <h3>${COUPONS_META.titleZh}</h3>
              <p>${COUPONS_META.titleVi} · Chạm vào vé để xé dùng</p>
            </div>
            <div class="coupons-track-80 sheet-coupons-track" id="coupons-track-80">
              ${LOVE_COUPONS.map((c, idx) => {
                const no = `No.${String(idx + 1).padStart(3, "0")}`;
                const used = redeemed.has(c.id);
                return `
                  <button type="button" class="ticket80${used ? " is-torn" : ""}" data-cid="${c.id}">
                    <div class="ticket80-left">
                      <div class="ticket80-top-meta">
                        <span class="ticket80-serial">${no}</span>
                        <span class="ticket80-icon">${c.icon}</span>
                      </div>
                      <h3 class="ticket80-zh">${c.zh}</h3>
                      <p class="ticket80-vi">${c.vi}</p>
                      <span class="ticket80-stamp">${COUPONS_META.usedLabelZh} · ${COUPONS_META.usedLabelVi}</span>
                    </div>
                    <div class="ticket80-right">
                      <span class="ticket80-action">${used ? "Đã xé ✓" : "Chạm\nđể xé"}</span>
                    </div>
                  </button>`;
              }).join("")}
            </div>
          `;
          sheetBody.querySelectorAll(".ticket80").forEach((card) => {
            card.addEventListener("click", (e) => {
              e.stopPropagation();
              const cid = card.dataset.cid;
              const actEl = card.querySelector(".ticket80-action");
              if (!redeemed.has(cid)) {
                redeemed.add(cid);
                card.classList.add("is-torn");
                if (actEl) actEl.textContent = "Đã xé ✓";
                audio.playSfx("tear");
                const r = card.getBoundingClientRect();
                spawnHeartBurst(e.clientX || r.left + r.width * 0.72, e.clientY || r.top + r.height * 0.5, 10);
              } else {
                redeemed.delete(cid);
                card.classList.remove("is-torn");
                if (actEl) actEl.textContent = "Chạm\nđể xé";
              }
              safeWriteStorage(STORAGE_COUPONS_KEY, Array.from(redeemed));
            });
          });
        } else if (type === "next100") {
          const checked = new Set(safeReadStorage(STORAGE_NEXT100_KEY, []));
          sheetBody.innerHTML = `
            <div class="sheet-head">
              <h3>${NEXT_100_META.titleZh}</h3>
              <p>${NEXT_100_META.titleVi}</p>
            </div>
            <ul class="next100-list sheet-next100-list">
              ${NEXT_100_ITEMS.map(
                (item, idx) => `
                <li class="next100-item${checked.has(item.id) ? " is-checked" : ""}" style="animation-delay:${idx * 80}ms">
                  <button type="button" class="next100-btn" data-nid="${item.id}">
                    <svg class="hand-check-svg" width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
                      <rect x="3" y="3" width="18" height="18" rx="4" fill="none" stroke="#8a2a3a" stroke-width="1.8" />
                      <path class="hand-check-mark" d="M6.5 12.5 L10.5 16.5 L18 7.5" fill="none" stroke="#9d2c42" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" />
                    </svg>
                    <span class="next100-copy">
                      <span class="next100-zh">${item.zh}</span>
                      <span class="next100-vi">${item.vi}</span>
                    </span>
                  </button>
                </li>`
              ).join("")}
            </ul>
            <p class="next100-closing">第 101 天，見。· Hẹn em ở ngày 101.</p>
          `;
          sheetBody.querySelectorAll(".next100-btn").forEach((btn) => {
            btn.addEventListener("click", (e) => {
              e.stopPropagation();
              const nid = btn.dataset.nid;
              const li = btn.closest("li");
              if (checked.has(nid)) {
                checked.delete(nid);
                li?.classList.remove("is-checked");
              } else {
                checked.add(nid);
                li?.classList.add("is-checked");
                audio.playSfx("spark");
              }
              safeWriteStorage(STORAGE_NEXT100_KEY, Array.from(checked));
            });
          });
        }
      };

      inSlot.querySelector("#btn-open-coupons")?.addEventListener("click", (e) => {
        e.stopPropagation();
        openSheet("coupons");
      });
      inSlot.querySelector("#btn-open-next100")?.addEventListener("click", (e) => {
        e.stopPropagation();
        openSheet("next100");
      });
      inSlot.querySelector("#btn-close-sheet")?.addEventListener("click", (e) => {
        e.stopPropagation();
        closeSheet();
      });
      sheetBackdrop?.addEventListener("click", (e) => {
        e.stopPropagation();
        closeSheet();
      });

      saveBtn?.addEventListener("click", async (e) => {
        e.stopPropagation();
        await loadPoster();
        if (!cachedPoster) return;
        try {
          if (navigator.share && cachedPoster.blob) {
            const file = new File([cachedPoster.blob], "memory-100-days-quangdat-mylan.png", { type: "image/png" });
            if (!navigator.canShare || navigator.canShare({ files: [file] })) {
              await navigator.share({ files: [file], title: "光達 ❤ 美蘭 · 100天紀念" });
              return;
            }
          }
        } catch {}
        const a = document.createElement("a");
        a.href = cachedPoster.dataUrl;
        a.download = "memory-100-days-quangdat-mylan.png";
        document.body.appendChild(a);
        a.click();
        a.remove();
      });

      inSlot.querySelector("#btn-story-replay")?.addEventListener("click", async (e) => {
        e.stopPropagation();
        highestDay = 1;
        await audio.restartFromBeginning();
        goToScreen(0);
      });
    }
  }

  let activeTransitionTl = null;
  function goToScreen(idx, initialElapsedMs = 0, fromAutoLoop = false) {
    if (idx < 0) idx = 0;
    if (idx >= STORY_SCREENS.length) idx = STORY_SCREENS.length - 1;
    if (!fromAutoLoop && idx !== 0) audioClockLocked = false;

    const prevScr = STORY_SCREENS[currentIdx];
    const prevLayer = inSlot && inSlot.parentElement === viewportEl ? inSlot : null;
    const shouldTransition = Boolean(running && idx !== currentIdx && prevLayer);

    clearAllTimers();
    activeTransitionTl?.kill();

    // Remove any older lingering layers so at most one outgoing & one incoming layer exist
    if (viewportEl) {
      Array.from(viewportEl.children).forEach((child) => {
        if (!shouldTransition || child !== prevLayer) {
          gsap.killTweensOf(child);
          child.remove();
        }
      });
    }

    // Create a pristine GPU layer for the incoming screen (prevents Chrome/SwiftShader clip-path caching)
    inSlot = document.createElement("div");
    inSlot.className = "cinema-slot cinema-in-slot";
    viewportEl?.appendChild(inSlot);

    currentIdx = idx;
    const scr = STORY_SCREENS[idx];
    preloadUpcoming(idx);

    shellEl.className = `story-shell ${scr.theme} ${scr.gradeClass || "grade-wine"}${isLiteMode ? " is-lite-mode" : ""}`;

    if (scr.kind === "letter_sentence") {
      audio.setDuckGain(0.7, 450);
    } else {
      audio.setDuckGain(1.0, 450);
    }

    flashDayWhisper(scr.dayStart, scr.id === "climax_100" || scr.id === "finale_save");
    screenDurationMs = scr.durationMs;
    screenElapsedMs = initialElapsedMs;
    lastFrameMs = performance.now();
    updateHairlineProgress(idx, scr.durationMs === null ? 1 : 0.02);

    renderScreenContent(scr);
    syncAudioIcon();

    if (shouldTransition && prevScr && prevLayer) {
      activeTransitionTl = playSceneTransition(prevScr.transitionOut || "soft_bloom", {
        outLayer: prevLayer,
        inLayer: inSlot,
        flashEl: flashFx,
        burnEl: burnFx,
        dustLayerEl: dustLayer,
        isLiteMode,
      });
    }

    if (screenDurationMs !== null) {
      progressRaf = requestAnimationFrame(tickTimedLoop);
    }
  }

  const nextScreen = () => {
    audioClockLocked = false;
    goToScreen(currentIdx + 1, 0);
  };
  const prevScreen = () => {
    audioClockLocked = false;
    goToScreen(Math.max(0, currentIdx - 1), 0);
  };

  function start(startIdx = 0) {
    running = true;
    highestDay = 1;
    audioClockLocked = startIdx === 0;
    atmosphere.start();
    goToScreen(startIdx, 0);
  }

  function stop() {
    running = false;
    atmosphere.stop();
    clearAllTimers();
  }

  return {
    start,
    stop,
    goToScreen,
    nextScreen,
    prevScreen,
    setTilt: (nx, ny) => atmosphere.setTilt(nx, ny),
    getPoster: async () => {
      if (!cachedPoster) cachedPoster = await generateMemoryPoster1080x1920();
      return cachedPoster;
    },
    getState: () => ({
      running,
      currentIdx,
      totalScreens: STORY_SCREENS.length,
      totalStoryDurationSec: TOTAL_STORY_TIMED_MS / 1000,
      screenId: STORY_SCREENS[currentIdx]?.id,
      highestDay,
      isLiteMode,
    }),
  };
}
