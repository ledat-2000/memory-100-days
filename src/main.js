import "./style.css";
import { ALL_PHOTOS, HERO_PHOTO, SITE_META, DATE_RANGE_DOT } from "./config.js";
import { createAudioEngine } from "./audio.js";
import { initFilmstrip } from "./filmstrip.js";

function bootstrap() {
  document.title = `${SITE_META.titleFull} | ${SITE_META.coupleZh}`;

  const webglCanvas = document.getElementById("webgl-canvas");
  const videoEl = document.getElementById("movie-video-src");
  const audioEl = document.getElementById("bgm-audio");
  const audio = createAudioEngine(audioEl);

  const screenEnvelope = document.getElementById("screen-envelope");
  const waxCard = document.getElementById("wax-envelope-card");
  const btnOpenEnvelope = document.getElementById("btn-open-envelope");

  const cinemaUiLayer = document.getElementById("cinema-ui-layer");
  const cssFallbackStage = document.getElementById("css-fallback-stage");

  const fireflySvg = document.getElementById("firefly-date-svg");
  const fireflyText = document.getElementById("firefly-date-text");
  const chapterOverlay = document.getElementById("chapter-title-overlay");
  const chapterZhEl = document.getElementById("chapter-overlay-zh");
  const chapterViEl = document.getElementById("chapter-overlay-vi");

  const climaxOverlay = document.getElementById("climax-bottom-overlay");
  const climaxCountEl = document.getElementById("climax-fast-count");

  const finaleOverlay = document.getElementById("finale-overlay");
  const finaleWriteText = document.getElementById("finale-write-text");
  const finaleHeart = document.getElementById("finale-beating-heart");

  const frameStatusBar = document.getElementById("frame-status-bar");
  const frameStatusCaption = document.getElementById("frame-status-caption");
  const frameCycleTimer = document.getElementById("frame-cycle-timer");

  const cornerControls = document.getElementById("corner-controls");
  const btnReplay = document.getElementById("btn-replay-movie");
  const btnAudioToggle = document.getElementById("btn-audio-toggle");
  const audioIconEl = document.getElementById("corner-audio-icon");

  const rawFilmstrip = initFilmstrip(document.getElementById("filmstrip-dock"));

  let stripExpandedUntil = 0;
  let lastShownChapter = "";
  let chapterTimer = 0;
  let hideControlsTimer = 0;
  let wakeSentinel = null;
  let engine = null;
  let enginePromise = null;
  let inFallbackMode = false;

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

  /** Reveal corner controls for strictly 3 seconds on any user tap during playback */
  function revealControlsTemporarily() {
    if (!screenEnvelope.hidden || !cornerControls) return;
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

  function showChapterTitleOnce(sceneId, meta) {
    if (sceneId === "scene1_stroke") {
      if (!fireflySvg || !fireflyText) return;
      fireflySvg.hidden = meta.fadeOut >= 0.98;
      const len = 520;
      fireflyText.style.strokeDashoffset = String(Math.round(len * (1 - (meta.strokeProgress || 0))));
      fireflySvg.style.opacity = String(Math.max(0, 1 - (meta.fadeOut || 0)));
      return;
    }

    if (fireflySvg) fireflySvg.hidden = true;
    stripExpandedUntil = performance.now() + 1900;

    if (!meta?.zh || sceneId === "opening" || sceneId === "scene7_climax" || sceneId === "scene8_finale") {
      clearTimeout(chapterTimer);
      if (chapterOverlay) {
        chapterOverlay.hidden = true;
        chapterOverlay.classList.remove("is-dissolving");
      }
      return;
    }
    if (sceneId === lastShownChapter) return;
    lastShownChapter = sceneId;

    // Show chapter title once for 1.5s on chapter start, then dissolve into glow
    if (sceneId === "scene1_sep9" || sceneId === "scene5_video") return;
    clearTimeout(chapterTimer);
    if (chapterZhEl) chapterZhEl.textContent = meta.zh;
    if (chapterViEl) chapterViEl.textContent = meta.vi;
    if (chapterOverlay) {
      chapterOverlay.hidden = false;
      chapterOverlay.classList.remove("is-dissolving");
      chapterTimer = window.setTimeout(() => {
        chapterOverlay.classList.add("is-dissolving");
        window.setTimeout(() => {
          chapterOverlay.hidden = true;
        }, 550);
      }, 1450);
    }
  }

  /** Lightweight CSS 3D fallback if GPU measures < 30 FPS or WebGL is unavailable */
  function activateCssFallback() {
    if (inFallbackMode) return;
    inFallbackMode = true;
    engine?.stop();
    if (webglCanvas) webglCanvas.style.display = "none";
    cinemaUiLayer.hidden = true;
    cssFallbackStage.hidden = false;

    let idx = 0;
    const renderFallbackCard = () => {
      const p = ALL_PHOTOS[idx % ALL_PHOTOS.length];
      cssFallbackStage.innerHTML = `
        <div class="css-fallback-card">
          <img src="${p.fullSrc}" alt="${p.titleVi}" style="object-position:${p.objectPosition || "center"};" />
          <div class="css-fallback-chin">
            <span>${p.displayDate || "100 天"}</span>
            <strong>${p.titleVi}</strong>
          </div>
        </div>
        <p class="css-fallback-note">${SITE_META.coupleZh} · ${DATE_RANGE_DOT}</p>
      `;
    };
    renderFallbackCard();
    const fallbackTimer = window.setInterval(() => {
      idx++;
      renderFallbackCard();
    }, 3200);
    window.addEventListener("pagehide", () => clearInterval(fallbackTimer));
  }

  const filmstripProxy = {
    setProgress(k, sceneId) {
      const isExpanded = sceneId === "scene7_climax" || performance.now() < stripExpandedUntil;
      rawFilmstrip.setProgress(k, isExpanded);
    },
    setClimax(v) {
      rawFilmstrip.setClimax(v);
    },
  };

  async function ensureWebGLEngine() {
    if (engine) return engine;
    if (!enginePromise) {
      enginePromise = import("./gl/cinema3d.js").then(({ initCinematicWebGL }) => {
        engine = initCinematicWebGL({
          canvas: webglCanvas,
          videoEl,
          audio,
          filmstrip: filmstripProxy,
          onChapterEnter: showChapterTitleOnce,
          onClimaxUi: ({ count, showHappyText }) => {
            if (!climaxOverlay) return;
            climaxOverlay.hidden = !showHappyText && count === 0;
            climaxOverlay.classList.toggle("has-title", Boolean(showHappyText));
            if (climaxCountEl) climaxCountEl.textContent = String(count);
          },
          onFinaleUi: ({ show, writeProgress, heartBeatScale }) => {
            if (!finaleOverlay) return;
            finaleOverlay.hidden = !show;
            if (!show) return;
            if (climaxOverlay) climaxOverlay.hidden = true;
            if (finaleWriteText) {
              const p = Math.max(0, Math.min(1, writeProgress || 0));
              finaleWriteText.style.strokeDashoffset = String(Math.round(420 * (1 - p)));
              finaleWriteText.style.fillOpacity = String(Math.max(0, (p - 0.55) / 0.45));
            }
            if (finaleHeart && heartBeatScale) {
              finaleHeart.style.transform = `scale(${heartBeatScale.toFixed(3)})`;
            }
          },
          onFrameModeUi: ({ photo, flipped, pausedSec, cycleSecLeft }) => {
            if (fireflySvg) fireflySvg.hidden = true;
            if (chapterOverlay) chapterOverlay.hidden = true;
            if (climaxOverlay) climaxOverlay.hidden = true;
            if (finaleOverlay) finaleOverlay.hidden = true;
            if (rawFilmstrip) rawFilmstrip.setVisible(false);
            if (frameStatusBar) {
              frameStatusBar.hidden = false;
              frameStatusCaption.textContent = pausedSec > 0
                ? `Tạm dừng ${pausedSec}s · ${photo.displayDate || "100 天"}`
                : `${flipped ? "Mặt sau bưu thiếp" : photo.titleVi} · Chạm để xem thiệp`;
              frameCycleTimer.textContent = `${cycleSecLeft}s`;
            }
          },
          onMovieFinished: () => {
            engine?.startFrameMode({ photoIdx: 0, flipped: false });
          },
          onFrameCycleDone: async () => {
            await audio.restartFromBeginning();
            startFullMovieFlow(0);
          },
          onLowFpsFallback: () => activateCssFallback(),
        });
        return engine;
      });
    }
    return enginePromise;
  }

  // Silently preload WebGL chunk + 26 <=1024px WebP textures during Envelope screen!
  window.setTimeout(() => {
    ensureWebGLEngine().then((eng) => eng?.preloadAll());
  }, 350);

  async function startFullMovieFlow(startAtSec = 0, { deterministic = false } = {}) {
    lastShownChapter = "";
    stripExpandedUntil = performance.now() + 1800;
    if (frameStatusBar) frameStatusBar.hidden = true;
    rawFilmstrip.setVisible(true);
    rawFilmstrip.setClimax(false);
    cinemaUiLayer.hidden = false;
    requestAnimationFrame(() => rawFilmstrip.measure());

    if (new URLSearchParams(window.location.search).get("fallback") === "css") {
      activateCssFallback();
      return;
    }

    const eng = await ensureWebGLEngine();
    const ok = await eng.startMovie(startAtSec, { deterministic });
    if (!ok) activateCssFallback();
  }

  let opening = false;
  btnOpenEnvelope?.addEventListener("click", async () => {
    if (opening) return;
    opening = true;

    audio.play().catch(() => {});
    requestWakeLock();
    if (videoEl) {
      videoEl.load();
    }

    waxCard?.classList.add("is-opening");
    screenEnvelope.classList.add("is-leaving");

    // Start WebGL scene 0 seamlessly as card begins parting so zoom dives right into envelope!
    await startFullMovieFlow(0);

    window.setTimeout(() => {
      screenEnvelope.hidden = true;
      opening = false;
    }, 360);
  });

  // Tap anywhere during movie/frame shows controls cleanly for 3s & pauses Frame Mode 10s if active
  document.addEventListener("pointerdown", (e) => {
    if (screenEnvelope.hidden) {
      if (!e.target.closest("#corner-controls")) {
        revealControlsTemporarily();
        engine?.pauseFrameMode10s();
      }
    }
  });

  btnReplay?.addEventListener("click", async (e) => {
    e.stopPropagation();
    await audio.restartFromBeginning();
    await startFullMovieFlow(0);
    revealControlsTemporarily();
  });

  btnAudioToggle?.addEventListener("click", async (e) => {
    e.stopPropagation();
    const unmuted = await audio.toggle();
    if (audioIconEl) audioIconEl.textContent = unmuted ? "❚❚" : "♪";
    revealControlsTemporarily();
  });

  audio.onChange((snap) => {
    if (audioIconEl) audioIconEl.textContent = snap.muted ? "♪" : "❚❚";
  });

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && screenEnvelope.hidden) {
      requestWakeLock();
    }
  });

  // Deterministic QA hooks for multi-scene visual & FPS verification
  window.__CINEMA_APP__ = {
    getState: () => ({
      engine: engine?.getState(),
      fps: engine?.getFpsReport(),
      inFallbackMode,
      controlsHidden: cornerControls?.hidden,
    }),
    jumpToMovieSec: (sec) => {
      screenEnvelope.hidden = true;
      cinemaUiLayer.hidden = false;
      return startFullMovieFlow(sec, { deterministic: true });
    },
    jumpToFrameMode: (opts) => {
      screenEnvelope.hidden = true;
      cinemaUiLayer.hidden = false;
      return ensureWebGLEngine().then((eng) => eng.startFrameMode(opts));
    },
    forceCssFallback: () => {
      screenEnvelope.hidden = true;
      activateCssFallback();
    },
  };
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", bootstrap);
} else {
  bootstrap();
}
