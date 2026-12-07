import "./style.css";
import {
  HERO_PHOTO,
  SITE_META,
  DATE_RANGE_DOT,
  getTaipeiDayNumber,
} from "./config.js";
import { createAudioEngine } from "./audio.js";
import { initParticles } from "./particles.js";
import { initFilmstrip } from "./filmstrip.js";
import { initCinemaStage } from "./cinema.js";
import { initMemoryWall } from "./wall.js";

function initLightbox() {
  const dialog = document.getElementById("lightbox");
  const imgEl = document.getElementById("lightbox-img");
  const dateEl = document.getElementById("lightbox-date");
  const titleViEl = document.getElementById("lightbox-title-vi");
  const titleZhEl = document.getElementById("lightbox-title-zh");
  const noteEl = document.getElementById("lightbox-note");
  const counterEl = document.getElementById("lightbox-counter");
  const prevBtn = document.getElementById("lightbox-prev");
  const nextBtn = document.getElementById("lightbox-next");

  let group = [];
  let idx = 0;

  function renderCurrent() {
    const p = group[idx];
    if (!p) return;
    imgEl.src = p.fullSrc;
    imgEl.width = p.width;
    imgEl.height = p.height;
    imgEl.alt = `${p.titleVi} — ${p.titleZh}`;
    imgEl.style.objectPosition = p.objectPosition || "50% 50%";
    dateEl.textContent = p.displayDate || "100 天 · Khoảnh khắc quý giá";
    titleViEl.textContent = p.titleVi;
    titleZhEl.textContent = p.titleZh;
    noteEl.textContent = p.faces || "";
    counterEl.textContent = `${idx + 1} / ${group.length}`;
    prevBtn.disabled = group.length <= 1;
    nextBtn.disabled = group.length <= 1;
  }

  function step(delta) {
    if (group.length <= 1) return;
    idx = (idx + delta + group.length) % group.length;
    renderCurrent();
  }

  prevBtn?.addEventListener("click", () => step(-1));
  nextBtn?.addEventListener("click", () => step(1));

  dialog?.addEventListener("keydown", (e) => {
    if (e.key === "ArrowLeft") step(-1);
    if (e.key === "ArrowRight") step(1);
  });

  if (dialog && !("closedBy" in HTMLDialogElement.prototype)) {
    const outside = (e) => {
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    let pressedOutside = false;
    dialog.addEventListener("pointerdown", (e) => {
      pressedOutside = outside(e);
    });
    dialog.addEventListener("pointerup", (e) => {
      if (pressedOutside && outside(e)) dialog.close();
    });
  }

  dialog?.addEventListener("close", () => {
    dialog.returnValue = "";
  });

  return {
    open(photo, collection) {
      if (!dialog) return;
      group = Array.isArray(collection) && collection.length ? collection : [photo];
      idx = Math.max(0, group.findIndex((item) => item.id === photo.id));
      renderCurrent();
      if (!dialog.open) dialog.showModal();
    },
  };
}

function bootstrap() {
  document.title = `${SITE_META.titleFull} | ${SITE_META.coupleZh}`;

  const root = document.documentElement;
  const envelopeDateEl = document.getElementById("envelope-date-range");
  const envelopeDayCountEl = document.getElementById("envelope-day-count");
  if (envelopeDateEl) envelopeDateEl.textContent = DATE_RANGE_DOT;
  if (envelopeDayCountEl) {
    const liveDays = Math.max(0, getTaipeiDayNumber(new Date()));
    envelopeDayCountEl.textContent = String(liveDays);
  }

  const audioEl = document.getElementById("bgm-audio");
  const audio = createAudioEngine(audioEl);

  let motionPaused = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  root.classList.toggle("is-motion-paused", motionPaused);

  const particles = initParticles(
    document.getElementById("particle-canvas"),
    (now) => audio.getBeatPulse(now)
  );
  const setMoodColor = (hex) => {
    if (!hex) return;
    root.style.setProperty("--mood-accent", hex);
    particles.setMoodColor(hex);
  };
  setMoodColor(HERO_PHOTO?.moodColor || "#ff7494");

  const lightbox = initLightbox();

  const screenEnvelope = document.getElementById("screen-envelope");
  const screenMovie = document.getElementById("screen-movie");
  const screenFrame = document.getElementById("screen-frame");
  const cornerControls = document.getElementById("corner-controls");
  const btnOpenEnvelope = document.getElementById("btn-open-envelope");
  const waxCard = document.getElementById("wax-envelope-card");
  const btnReplay = document.getElementById("btn-replay-movie");
  const btnAudioToggle = document.getElementById("btn-audio-toggle");
  const audioIconEl = document.getElementById("corner-audio-icon");
  const btnMotionToggle = document.getElementById("btn-motion-toggle");
  const motionLabelEl = document.getElementById("corner-motion-label");

  // Screen Wake Lock manager (progressive enhancement, completely silent fallback)
  let wakeSentinel = null;
  let activeView = "envelope"; // "envelope" | "movie" | "frame"

  async function requestWakeLock() {
    try {
      if ("wakeLock" in navigator && !wakeSentinel) {
        wakeSentinel = await navigator.wakeLock.request("screen");
        wakeSentinel.addEventListener("release", () => {
          wakeSentinel = null;
        });
      }
    } catch {
      // Ignored cleanly when browser rejects or lacks Wake Lock API
    }
  }

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && activeView !== "envelope") {
      requestWakeLock();
    }
  });

  const filmstrip = initFilmstrip(document.getElementById("filmstrip-dock"));

  let cinema = null;
  let wall = null;

  function showMovieScreen(startOffsetSec = 0) {
    activeView = "movie";
    wall?.stopFrameMode();
    screenEnvelope.hidden = true;
    screenEnvelope.classList.remove("is-active");
    screenFrame.hidden = true;
    screenFrame.classList.remove("is-active");
    screenMovie.hidden = false;
    screenMovie.classList.add("is-active");
    if (cornerControls) cornerControls.hidden = false;
    root.classList.remove("is-grid-scrollable");

    requestAnimationFrame(() => filmstrip.measure());
    cinema?.start(startOffsetSec);
  }

  function showFrameScreen() {
    activeView = "frame";
    cinema?.stop();
    screenEnvelope.hidden = true;
    screenMovie.hidden = true;
    screenMovie.classList.remove("is-active");
    screenFrame.hidden = false;
    screenFrame.classList.add("is-active");
    if (cornerControls) cornerControls.hidden = false;
    wall?.startFrameMode();
  }

  cinema = initCinemaStage(document.getElementById("cinema-stage"), {
    audio,
    filmstrip,
    particles,
    onMoodChange: setMoodColor,
    getMotionPaused: () => motionPaused,
    onMovieEnd: () => showFrameScreen(),
  });

  wall = initMemoryWall(screenFrame, {
    onOpenLightbox: (photo, collection) => lightbox.open(photo, collection),
    getBeatPulse: (now) => audio.getBeatPulse(now),
    getMotionPaused: () => motionPaused,
    onCycleComplete: async () => {
      await audio.restartFromBeginning();
      showMovieScreen(0);
    },
  });

  let opening = false;
  btnOpenEnvelope?.addEventListener("click", async () => {
    if (opening) return;
    opening = true;

    // 1. Single permitted tap unlocks Audio & Wake Lock immediately
    audio.play().catch(() => {});
    requestWakeLock();

    // 2. Smoothly break wax seal and open directly into autonomous 30s movie
    waxCard?.classList.add("is-opening");
    screenEnvelope.classList.add("is-leaving");

    window.setTimeout(() => {
      opening = false;
      showMovieScreen(0);
    }, 520);
  });

  btnReplay?.addEventListener("click", async () => {
    await audio.restartFromBeginning();
    showMovieScreen(0);
  });

  btnAudioToggle?.addEventListener("click", () => {
    audio.toggle();
  });

  const syncAudioIcon = (snap) => {
    if (audioIconEl) audioIconEl.textContent = snap.playing ? "❚❚" : "♪";
    btnAudioToggle?.classList.toggle("is-muted", !snap.playing);
  };
  audio.onChange(syncAudioIcon);
  syncAudioIcon(audio.getBeatPulse());

  const syncMotionUi = () => {
    root.classList.toggle("is-motion-paused", motionPaused);
    particles.setPaused(motionPaused);
    if (motionLabelEl) motionLabelEl.textContent = motionPaused ? "Tĩnh" : "Chuyển động";
    btnMotionToggle?.classList.toggle("is-muted", motionPaused);
  };
  syncMotionUi();

  btnMotionToggle?.addEventListener("click", () => {
    motionPaused = !motionPaused;
    syncMotionUi();
  });

  // Grid mode inside screen-frame uses scrollable mode if toggled manually
  const gridObserver = new MutationObserver(() => {
    const wallGrid = screenFrame?.querySelector(".wall-grid-view");
    const gridVisible = activeView === "frame" && wallGrid && !wallGrid.hidden;
    root.classList.toggle("is-grid-scrollable", Boolean(gridVisible));
  });
  if (screenFrame) {
    gridObserver.observe(screenFrame, { attributes: true, subtree: true, attributeFilter: ["hidden"] });
  }

  // Beat CSS pulse ticker
  let beatRaf = 0;
  function tickBeat(now) {
    if (!document.hidden && activeView !== "envelope") {
      const p = audio.getBeatPulse(now);
      root.style.setProperty("--beat-scale", motionPaused ? "1" : (1 + p.bass * 0.022).toFixed(4));
    }
    beatRaf = requestAnimationFrame(tickBeat);
  }
  beatRaf = requestAnimationFrame(tickBeat);

  window.addEventListener("pagehide", () => {
    if (beatRaf) cancelAnimationFrame(beatRaf);
    try {
      wakeSentinel?.release();
    } catch {}
  });

  // Expose lightweight controller hooks for deterministic Playwright QA visual verification
  window.__MEMORY_APP__ = {
    getState: () => ({
      activeView,
      dateRange: DATE_RANGE_DOT,
      taipeiDayNow: getTaipeiDayNumber(new Date()),
      cinema: cinema?.getState(),
      wall: wall?.getState(),
    }),
    jumpMovieAt: (sec) => showMovieScreen(sec),
    jumpToFrameMode: () => showFrameScreen(),
  };
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", bootstrap);
} else {
  bootstrap();
}
