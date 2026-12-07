import "./style.css";
import {
  ALL_PHOTOS,
  DATE_RANGE_DOT,
  SITE_META,
  VOICE_ENABLED,
  VOICE_SUBTITLE_VI,
  VOICE_SUBTITLE_ZH,
} from "./config.js";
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

  const fireflySvg = document.getElementById("firefly-date-wrap");
  const fireflyText = document.getElementById("firefly-date-text");
  const chapterOverlay = document.getElementById("chapter-title-overlay");
  const chapterZhEl = document.getElementById("chapter-overlay-zh");
  const chapterViEl = document.getElementById("chapter-overlay-vi");

  const scene6CaptionOverlay = document.getElementById("scene6-caption-overlay");
  const scene6CapZh = document.getElementById("scene6-cap-zh");
  const scene6CapVi = document.getElementById("scene6-cap-vi");

  const climaxOverlay = document.getElementById("climax-bottom-overlay");
  const climaxInkSvg = document.getElementById("climax-ink-100-svg");
  const climaxInkPaths = Array.from(document.querySelectorAll(".ink-100-stroke"));
  const climaxCountEl = document.getElementById("climax-fast-count");

  const finaleOverlay = document.getElementById("finale-overlay");
  const finaleWriteText = document.getElementById("finale-write-text");
  const finaleVoiceSub = document.getElementById("finale-voice-sub");
  const finaleHeart = document.getElementById("finale-beating-heart");

  const frameStatusBar = document.getElementById("frame-status-bar");
  const frameStatusCaption = document.getElementById("frame-status-caption");
  const frameCycleTimer = document.getElementById("frame-cycle-timer");

  const rawFilmstrip = initFilmstrip(document.getElementById("filmstrip-dock"));

  const cornerControls = document.getElementById("corner-controls");
  const btnReplay = document.getElementById("btn-replay-movie");
  const btnAudioToggle = document.getElementById("btn-audio-toggle");
  const audioIconEl = document.getElementById("corner-audio-icon");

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
      const fade = meta.fadeOut || 0;
      fireflySvg.hidden = fade >= 0.98;
      const p = Math.max(0, Math.min(1, meta.strokeProgress || 0));
      fireflyText.style.strokeDashoffset = String(Math.round(480 * (1 - p)));
      fireflyText.style.fillOpacity = String(Math.max(0, (p - 0.35) / 0.65));
      fireflySvg.style.opacity = String(Math.max(0, 1 - fade));
      return;
    }

    if (fireflySvg && sceneId !== "scene1_sep9") fireflySvg.hidden = true;

    // Expand filmstrip ONLY briefly at gentle milestones, NOT during Scene 6 captions or opening
    if (sceneId !== "scene6_best" && sceneId !== "opening") {
      stripExpandedUntil = performance.now() + 1600;
    } else {
      stripExpandedUntil = 0;
    }

    if (
      !meta?.zh ||
      sceneId === "opening" ||
      sceneId === "scene1_sep9" ||
      sceneId === "scene7_climax" ||
      sceneId === "scene8_finale"
    ) {
      clearTimeout(chapterTimer);
      if (chapterOverlay) {
        chapterOverlay.hidden = true;
        chapterOverlay.classList.remove("is-dissolving");
      }
      return;
    }

    if (sceneId === lastShownChapter) return;
    lastShownChapter = sceneId;

    // Chapter title rests strictly inside Top Safe Zone (12%-22%), NEVER touching center photos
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
        }, 650);
      }, 2100);
    }
  }

  function updateScene6Caption(photo) {
    if (!scene6CaptionOverlay) return;
    if (!photo) {
      scene6CaptionOverlay.hidden = true;
      return;
    }
    scene6CaptionOverlay.hidden = false;
    if (scene6CapZh) scene6CapZh.textContent = `${photo.titleZh || ""}`;
    if (scene6CapVi) {
      const dateStr = photo.displayDate && photo.displayDate !== "我們的故事" ? `${photo.displayDate} · ` : "";
      scene6CapVi.textContent = `${dateStr}${photo.titleVi || ""}`;
    }
  }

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
      const isExpanded =
        sceneId !== "scene6_best" &&
        sceneId !== "opening" &&
        sceneId !== "scene8_finale" &&
        (sceneId === "scene7_climax" || performance.now() < stripExpandedUntil);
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
          onScene6Caption: updateScene6Caption,
          onClimaxUi: ({ count, showHandwriting, writeProgress, showSubtitles }) => {
            if (!climaxOverlay) return;
            climaxOverlay.hidden = count === 0 && !showHandwriting;
            climaxOverlay.classList.toggle("has-title", Boolean(showSubtitles));
            if (climaxCountEl && count > 0) {
              climaxCountEl.textContent = `第 ${count} 天 · Ngày ${count}`;
            }
            if (climaxInkSvg) {
              climaxInkSvg.hidden = !showHandwriting;
              if (showHandwriting) {
                const p = Math.max(0, Math.min(1, writeProgress || 0));
                climaxInkPaths.forEach((pathEl, idx) => {
                  const segStart = idx * 0.25;
                  const segP = Math.max(0, Math.min(1, (p - segStart) / 0.5));
                  pathEl.style.strokeDashoffset = String(Math.round(100 * (1 - segP)));
                });
              }
            }
          },
          onFinaleUi: ({ show, writeProgress, heartBeatScale }) => {
            if (!finaleOverlay) return;
            finaleOverlay.hidden = !show;
            if (!show) return;
            if (climaxOverlay) climaxOverlay.hidden = true;
            if (scene6CaptionOverlay) scene6CaptionOverlay.hidden = true;
            if (finaleWriteText) {
              const p = Math.max(0, Math.min(1, writeProgress || 0));
              finaleWriteText.style.strokeDashoffset = String(Math.round(480 * (1 - p)));
              finaleWriteText.style.fillOpacity = String(Math.max(0, (p - 0.4) / 0.6));
            }
            if (finaleVoiceSub) {
              const subTxt = VOICE_SUBTITLE_VI || VOICE_SUBTITLE_ZH;
              finaleVoiceSub.hidden = !(VOICE_ENABLED && subTxt);
              if (subTxt) finaleVoiceSub.textContent = subTxt;
            }
            if (finaleHeart && heartBeatScale) {
              finaleHeart.style.transform = `scale(${heartBeatScale.toFixed(3)})`;
            }
          },
          onFrameModeUi: ({ photo, flipped, pausedSec, cycleSecLeft }) => {
            if (fireflySvg) fireflySvg.hidden = true;
            if (chapterOverlay) chapterOverlay.hidden = true;
            if (scene6CaptionOverlay) scene6CaptionOverlay.hidden = true;
            if (climaxOverlay) climaxOverlay.hidden = true;
            if (finaleOverlay) finaleOverlay.hidden = true;
            if (rawFilmstrip) rawFilmstrip.setVisible(false);
            if (frameStatusBar) {
              frameStatusBar.hidden = false;
              frameStatusCaption.textContent =
                pausedSec > 0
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

  window.setTimeout(() => {
    ensureWebGLEngine().then((eng) => eng?.preloadAll());
  }, 320);

  async function startFullMovieFlow(startAtSec = 0, { deterministic = false } = {}) {
    lastShownChapter = "";
    stripExpandedUntil = 0;
    if (frameStatusBar) frameStatusBar.hidden = true;
    if (scene6CaptionOverlay) scene6CaptionOverlay.hidden = true;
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
    if (videoEl) videoEl.load();

    waxCard?.classList.add("is-opening");
    screenEnvelope.classList.add("is-leaving");

    await startFullMovieFlow(0);

    window.setTimeout(() => {
      screenEnvelope.hidden = true;
      opening = false;
    }, 420);
  });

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
