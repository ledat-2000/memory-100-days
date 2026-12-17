import "./style.css";
import {
  ALL_PHOTOS,
  SITE_META,
  formatLiveTogetherStatus,
} from "./config.js";
import { createAudioEngine } from "./audio.js";

let storyCssPromise = null;
function ensureStoryCss() {
  if (!storyCssPromise) storyCssPromise = import("./story.css");
  return storyCssPromise;
}

let fullCjkFontLoaded = false;
function ensureFullCjkFont() {
  if (fullCjkFontLoaded || typeof document === "undefined") return;
  fullCjkFontLoaded = true;
  const link = document.createElement("link");
  link.rel = "stylesheet";
  link.href =
    "https://fonts.googleapis.com/css2?family=Great+Vibes&family=Noto+Serif+TC:wght@600&display=swap";
  document.head.appendChild(link);
}

function isLiteQueryEnabled() {
  try {
    const qs = new URLSearchParams(window.location.search);
    return qs.get("lite") === "1" || qs.get("fallback") === "css";
  } catch {
    return false;
  }
}

function bootstrap() {
  document.title = `${SITE_META.titleFull} | ${SITE_META.coupleZh}`;

  const webglCanvas = document.getElementById("webgl-canvas");
  const videoEl = document.getElementById("movie-video-src");
  const audioEl = document.getElementById("bgm-audio");
  const audio = createAudioEngine(audioEl);

  const screenEnvelope = document.getElementById("screen-envelope");
  const waxCard = document.getElementById("wax-envelope-card");
  const envelopeLiveDay = document.getElementById("envelope-live-day");
  const btnOpenEnvelope = document.getElementById("btn-open-envelope");

  // Passcode Lock DOM
  const passcodePanel = document.getElementById("passcode-panel");
  const padlockIconWrap = document.getElementById("padlock-icon-wrap");
  const passcodeBoxesWrap = document.getElementById("passcode-boxes");
  const pinBoxes = Array.from(document.querySelectorAll("#passcode-boxes .pin-box"));
  const passcodeInput = document.getElementById("passcode-input");
  const passcodeKeypad = document.getElementById("passcode-keypad");
  const passcodeHint = document.getElementById("passcode-hint");
  const btnSkipPasscode = document.getElementById("btn-skip-passcode");

  const storyRoot = document.getElementById("story-root");
  const cinemaUiLayer = document.getElementById("cinema-ui-layer");
  const cssFallbackStage = document.getElementById("css-fallback-stage");

  const frameLiveDay = document.getElementById("frame-live-day");
  const frameStatusBar = document.getElementById("frame-status-bar");
  const frameStatusCaption = document.getElementById("frame-status-caption");
  const frameCycleTimer = document.getElementById("frame-cycle-timer");

  const cornerControls = document.getElementById("corner-controls");
  const btnReplay = document.getElementById("btn-replay-movie");
  const btnAudioToggle = document.getElementById("btn-audio-toggle");
  const audioIconEl = document.getElementById("corner-audio-icon");

  let hideControlsTimer = 0;
  let wakeSentinel = null;
  let engine = null;
  let enginePromise = null;
  let storyController = null;
  let storyInitPromise = null;
  let activeStageView = "envelope";
  const liteMode = isLiteQueryEnabled();

  if (webglCanvas && liteMode) {
    webglCanvas.style.display = "none";
  }

  // Live Asia/Taipei day counter on Envelope & Frame Mode
  function refreshLiveDayBadges() {
    const live = formatLiveTogetherStatus();
    const html = `<span>${live.main}</span>${live.countdown ? `<span class="live-day-remain">${live.countdown}</span>` : ""}`;
    if (envelopeLiveDay) envelopeLiveDay.innerHTML = html;
    if (frameLiveDay) frameLiveDay.innerHTML = html;
  }
  refreshLiveDayBadges();

  async function requestWakeLock() {
    try {
      if ("wakeLock" in navigator && !wakeSentinel) {
        wakeSentinel = await navigator.wakeLock.request("screen");
        wakeSentinel.addEventListener("release", () => {
          wakeSentinel = null;
        });
      }
    } catch {}
  }

  function revealFrameControlsTemporarily() {
    if (activeStageView !== "frame" || !cornerControls) return;
    cornerControls.hidden = false;
    cornerControls.classList.add("is-visible");
    clearTimeout(hideControlsTimer);
    hideControlsTimer = window.setTimeout(() => {
      cornerControls.classList.remove("is-visible");
      hideControlsTimer = window.setTimeout(() => {
        if (!cornerControls.classList.contains("is-visible")) cornerControls.hidden = true;
      }, 280);
    }, 3000);
  }

  /* ===== WEBGL ENGINE (Lazy-loaded for Screen 11 Climax & Final Digital Frame Mode) ===== */
  async function ensureWebGLEngine() {
    if (engine) return engine;
    if (!enginePromise) {
      enginePromise = import("./gl/cinema3d.js").then(({ initCinematicWebGL }) => {
        engine = initCinematicWebGL({
          canvas: webglCanvas,
          videoEl,
          audio,
          onFrameModeUi: ({ photo, flipped, pausedSec, cycleSecLeft }) => {
            if (frameLiveDay) frameLiveDay.hidden = false;
            if (frameStatusBar) {
              frameStatusBar.hidden = false;
              frameStatusCaption.textContent =
                pausedSec > 0
                  ? `Tạm dừng ${pausedSec}s · ${photo.displayDate || "100 天"}`
                  : `${flipped ? "Mặt sau bưu thiếp" : photo.titleVi} · Chạm để xem thiệp`;
              frameCycleTimer.textContent = `${cycleSecLeft}s`;
            }
          },
          onFrameCycleDone: async () => {
            if (frameLiveDay) frameLiveDay.hidden = true;
            await audio.restartFromBeginning();
            startStoryFlow(0);
          },
        });
        return engine;
      });
    }
    return enginePromise;
  }

  function renderLiteGridFrame() {
    activeStageView = "frame";
    refreshLiveDayBadges();
    if (webglCanvas) webglCanvas.style.display = "none";
    if (cinemaUiLayer) cinemaUiLayer.hidden = true;
    if (storyRoot) storyRoot.hidden = true;
    cssFallbackStage.hidden = false;
    const live = formatLiveTogetherStatus();
    cssFallbackStage.innerHTML = `
      <div class="lite-chapter-top">
        <h2>二十五張瞬間 · 記憶相框</h2>
        <p>${live.main}${live.countdown ? ` · ${live.countdown}` : ""}</p>
      </div>
      <div class="lite-grid-gallery">
        ${ALL_PHOTOS.map(
          (p) => `
          <div class="lite-grid-item">
            <img src="${p.thumbSrc}" alt="${p.titleVi}" style="object-position:${p.objectPosition || "center"};" loading="lazy" />
            <span>${p.displayDate} · ${p.titleZh}</span>
          </div>`
        ).join("")}
      </div>
    `;
    revealFrameControlsTemporarily();
  }

  async function enterFrameStage() {
    activeStageView = "frame";
    refreshLiveDayBadges();
    storyController?.stop();
    if (storyRoot) storyRoot.hidden = true;

    if (liteMode) {
      await ensureStoryCss();
      renderLiteGridFrame();
      return;
    }

    if (cssFallbackStage) cssFallbackStage.hidden = true;
    if (webglCanvas) webglCanvas.style.display = "block";
    if (cinemaUiLayer) cinemaUiLayer.hidden = false;
    const filmDock = document.getElementById("filmstrip-dock");
    if (filmDock) filmDock.hidden = true;
    if (frameLiveDay) frameLiveDay.hidden = false;

    try {
      const eng = await ensureWebGLEngine();
      const heroIdx = Math.max(0, ALL_PHOTOS.findIndex((p) => p.id === "p16"));
      const ok = await eng.startFrameMode({ photoIdx: heroIdx, flipped: false });
      if (!ok) {
        await ensureStoryCss();
        renderLiteGridFrame();
      } else {
        revealFrameControlsTemporarily();
      }
    } catch {
      await ensureStoryCss();
      renderLiteGridFrame();
    }
  }

  /* ===== 16-SCREEN INSTAGRAM STORY CONTROLLER (Lazy-loaded on Unlock) ===== */
  async function ensureStoryController() {
    if (storyController) return storyController;
    if (!storyInitPromise) {
      storyInitPromise = Promise.all([ensureStoryCss(), import("./storyEngine.js")]).then(
        ([, { initStoryExperience }]) => {
          storyController = initStoryExperience({
            stageRoot: storyRoot,
            audio,
            isLiteMode: liteMode,
            onShowClimaxWebGL: async () => {
              if (liteMode) return;
              try {
                const eng = await ensureWebGLEngine();
                if (storyController?.getState().screenId !== "climax_100") return;
                if (webglCanvas) webglCanvas.style.display = "block";
                const ok = await eng.startClimaxLoop();
                if (ok && storyController?.getState().screenId === "climax_100") {
                  storyRoot?.querySelector(".story-shell")?.classList.add("has-webgl-bg");
                }
              } catch {}
            },
            onHideClimaxWebGL: () => {
              engine?.stop();
              if (webglCanvas) webglCanvas.style.display = "none";
              storyRoot?.querySelector(".story-shell")?.classList.remove("has-webgl-bg");
            },
            onEnterDigitalFrame: () => enterFrameStage(),
          });
          return storyController;
        }
      );
    }
    return storyInitPromise;
  }

  async function startStoryFlow(startScreenIdx = 0) {
    ensureFullCjkFont();
    activeStageView = "story";
    engine?.stop();
    if (webglCanvas) webglCanvas.style.display = "none";
    if (cinemaUiLayer) cinemaUiLayer.hidden = true;
    if (cssFallbackStage) cssFallbackStage.hidden = true;
    if (cornerControls) cornerControls.hidden = true;
    if (frameLiveDay) frameLiveDay.hidden = true;
    if (frameStatusBar) frameStatusBar.hidden = true;

    const ctrl = await ensureStoryController();
    await audio.ensureBeatsLoaded?.();
    if (startScreenIdx === 0 && audio.isPlaying()) {
      await audio.restartFromBeginning();
    }
    if (storyRoot) storyRoot.hidden = false;
    ctrl.start(startScreenIdx);
  }

  /* ===== GYROSCOPE / DEVICE ORIENTATION PERMISSION & 3-LAYER PARALLAX ===== */
  let gyroListening = false;
  function attachGyroListener() {
    if (gyroListening || typeof window === "undefined") return;
    gyroListening = true;
    window.addEventListener(
      "deviceorientation",
      (ev) => {
        if (ev.gamma == null && ev.beta == null) return;
        const nx = Math.max(-1, Math.min(1, (ev.gamma || 0) / 28));
        const ny = Math.max(-1, Math.min(1, ((ev.beta || 35) - 35) / 28));
        storyController?.setTilt?.(nx, ny);
      },
      { passive: true }
    );
  }

  function requestDeviceOrientation() {
    try {
      if (typeof DeviceOrientationEvent === "undefined") return;
      if (typeof DeviceOrientationEvent.requestPermission === "function") {
        DeviceOrientationEvent.requestPermission()
          .then((res) => {
            if (res === "granted") attachGyroListener();
          })
          .catch(() => {});
      } else {
        attachGyroListener();
      }
    } catch {}
  }

  /* ===== 3. PASSCODE UNLOCK FLOW ("0909") ===== */
  let unlocking = false;
  let wrongPinCount = 0;

  function renderPinBoxes(val) {
    pinBoxes.forEach((box, i) => {
      const ch = val[i] || "";
      box.textContent = ch;
      box.classList.toggle("is-filled", Boolean(ch));
    });
  }

  function unlockAndStartGift() {
    if (unlocking) return;
    unlocking = true;

    // Synchronous user gesture calls required by iOS Safari audio & motion policies
    audio.play().catch(() => {});
    requestDeviceOrientation();
    requestWakeLock();
    if (videoEl) videoEl.load();

    padlockIconWrap?.classList.add("is-unlocked");
    waxCard?.classList.add("is-opening");

    window.setTimeout(async () => {
      screenEnvelope.classList.add("is-leaving");
      await startStoryFlow(0);
      window.setTimeout(() => {
        screenEnvelope.hidden = true;
        unlocking = false;
      }, 420);
    }, 360);
  }

  function handlePinChange(rawVal) {
    const clean = String(rawVal || "").replace(/\D/g, "").slice(0, 4);
    if (passcodeInput && passcodeInput.value !== clean) passcodeInput.value = clean;
    renderPinBoxes(clean);

    if (clean.length < 4) return;

    if (clean === "0909") {
      unlockAndStartGift();
      return;
    }

    wrongPinCount++;
    passcodeBoxesWrap?.classList.remove("is-shaking");
    void passcodeBoxesWrap?.offsetWidth;
    passcodeBoxesWrap?.classList.add("is-shaking");

    if (wrongPinCount >= 3 && passcodeHint) {
      passcodeHint.textContent = "Gợi ý · 提示：09/09";
      passcodeHint.classList.add("is-strong");
    }

    window.setTimeout(() => {
      if (passcodeInput) passcodeInput.value = "";
      renderPinBoxes("");
    }, 360);
  }

  btnOpenEnvelope?.addEventListener("click", () => {
    ensureFullCjkFont();
    ensureStoryController();
    btnOpenEnvelope.hidden = true;
    if (passcodePanel) {
      passcodePanel.hidden = false;
      passcodeInput?.focus();
    }
    if (audioEl) audioEl.preload = "auto";
  });

  passcodeBoxesWrap?.addEventListener("click", () => passcodeInput?.focus());
  passcodeInput?.addEventListener("input", (e) => handlePinChange(e.target.value));
  passcodeKeypad?.addEventListener("click", (e) => {
    const btn = e.target.closest("button");
    if (!btn || unlocking) return;
    const digit = btn.dataset.digit;
    const fn = btn.dataset.fn;
    const cur = passcodeInput?.value || "";
    if (digit !== undefined) {
      handlePinChange(cur + digit);
    } else if (fn === "clear") {
      handlePinChange("");
    } else if (fn === "back") {
      handlePinChange(cur.slice(0, -1));
    }
  });

  btnSkipPasscode?.addEventListener("click", () => {
    unlockAndStartGift();
  });

  /* ===== FRAME MODE CONTROLS & LIFECYCLE ===== */
  document.addEventListener("pointerdown", (e) => {
    if (activeStageView === "frame" && !e.target.closest("#corner-controls")) {
      revealFrameControlsTemporarily();
      engine?.pauseFrameMode10s();
    }
  });

  btnReplay?.addEventListener("click", async (e) => {
    e.stopPropagation();
    await audio.restartFromBeginning();
    await startStoryFlow(0);
  });

  btnAudioToggle?.addEventListener("click", async (e) => {
    e.stopPropagation();
    const unmuted = await audio.toggle();
    if (audioIconEl) audioIconEl.textContent = unmuted ? "❚❚" : "♪";
    revealFrameControlsTemporarily();
  });

  audio.onChange((snap) => {
    if (audioIconEl) audioIconEl.textContent = snap.muted ? "♪" : "❚❚";
  });

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && screenEnvelope.hidden) {
      requestWakeLock();
      audio.ensureResume();
    }
  });

  window.addEventListener("pagehide", () => {
    storyController?.stop();
    engine?.stop();
  });

  const api = {
    getState: () => ({
      activeStageView,
      liteMode,
      story: storyController?.getState() || null,
      engine: engine?.getState() || null,
      audioPlaying: audio.isPlaying(),
      audioMuted: audio.isMuted(),
      audioTime: audio.getCurrentTime(),
      audioTargetGain: audio.getTargetGain?.(),
    }),
    startStory: async (idx = 0) => {
      screenEnvelope.hidden = true;
      await startStoryFlow(idx);
      return api.getState();
    },
    goToScreen: async (idx) => {
      screenEnvelope.hidden = true;
      if (activeStageView !== "story" || !storyController) {
        await startStoryFlow(idx);
      } else {
        storyController.goToScreen(idx);
      }
      return api.getState();
    },
    nextScreen: () => storyController?.nextScreen(),
    prevScreen: () => storyController?.prevScreen(),
    getPoster: () => storyController?.getPoster(),
    jumpToFrameMode: async (opts) => {
      screenEnvelope.hidden = true;
      await enterFrameStage();
      if (!liteMode && opts) await engine?.startFrameMode(opts);
      return api.getState();
    },
  };

  window.__STORY_APP__ = api;
  window.__CINEMA_APP__ = api;
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", bootstrap);
} else {
  bootstrap();
}
