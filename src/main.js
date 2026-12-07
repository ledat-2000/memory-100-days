import "./style.css";
import { HERO_PHOTO, SITE_META } from "./config.js";
import { createAudioEngine } from "./audio.js";
import { initParticles } from "./particles.js";
import { initTimeline } from "./timeline.js";
import { initMemoryWall } from "./wall.js";

function formatClock(sec) {
  const s = Math.max(0, Math.floor(sec || 0));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${String(rem).padStart(2, "0")}`;
}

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
    dateEl.textContent = p.displayDate;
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

  prevBtn.addEventListener("click", () => step(-1));
  nextBtn.addEventListener("click", () => step(1));

  // Keyboard arrow navigation when modal is open
  dialog.addEventListener("keydown", (e) => {
    if (e.key === "ArrowLeft") step(-1);
    if (e.key === "ArrowRight") step(1);
  });

  // Safari fallback for closedby="any" light dismiss (modern-web-guidance spec)
  if (!("closedBy" in HTMLDialogElement.prototype)) {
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

  dialog.addEventListener("close", () => {
    dialog.returnValue = "";
  });

  return {
    open(photo, collection) {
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
  const audioEl = document.getElementById("bgm-audio");
  const audio = createAudioEngine(audioEl);

  let motionPaused = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  root.classList.toggle("is-motion-paused", motionPaused);

  const particles = initParticles(
    document.getElementById("particle-canvas"),
    (now) => audio.getBeatPulse(now)
  );
  particles.setMoodColor(HERO_PHOTO?.moodColor || "#ff7494");

  const setMoodColor = (hex) => {
    if (!hex) return;
    root.style.setProperty("--mood-accent", hex);
    particles.setMoodColor(hex);
  };
  setMoodColor(HERO_PHOTO?.moodColor || "#ff7494");

  const lightbox = initLightbox();

  // Interactive 3D tilt & click-to-zoom on Hero p16 centerpiece
  const heroStage = document.getElementById("hero-stage");
  const heroCard = document.getElementById("hero-card-3d");
  if (heroStage && heroCard) {
    heroCard.addEventListener("click", () => {
      if (HERO_PHOTO) lightbox.open(HERO_PHOTO, [HERO_PHOTO]);
    });

    const resetTilt = () => {
      heroCard.style.transform = "";
    };
    heroStage.addEventListener(
      "pointermove",
      (e) => {
        if (motionPaused || e.pointerType === "touch") return;
        const r = heroStage.getBoundingClientRect();
        const nx = (e.clientX - r.left) / r.width - 0.5;
        const ny = (e.clientY - r.top) / r.height - 0.5;
        heroCard.style.transform = `perspective(900px) rotateX(${(-ny * 8).toFixed(2)}deg) rotateY(${(
          nx * 10
        ).toFixed(2)}deg) translate3d(0, -3px, 8px)`;
      },
      { passive: true }
    );
    heroStage.addEventListener("pointerleave", resetTilt);
  }

  // Timeline & 3D Memory Wall
  initTimeline(document.getElementById("timeline-chapters"), {
    onOpenLightbox: (photo, collection) => lightbox.open(photo, collection),
    onChapterMood: (hex) => setMoodColor(hex),
    getReducedMotion: () => motionPaused,
  });

  initMemoryWall(document.getElementById("wall"), {
    onOpenLightbox: (photo, collection) => lightbox.open(photo, collection),
    getBeatPulse: (now) => audio.getBeatPulse(now),
    getMotionPaused: () => motionPaused,
  });

  // Hero CTAs & Persistent HUD Dock
  const btnEnter = document.getElementById("btn-enter-journey");
  const btnJumpWall = document.getElementById("btn-jump-wall");
  const btnSilent = document.getElementById("btn-hero-silent");
  const hudDock = document.getElementById("hud-dock");
  const hudPlayBtn = document.getElementById("hud-play-btn");
  const hudTime = document.getElementById("hud-time");
  const hudProgressBar = document.getElementById("hud-progress-bar");
  const hudProgressFill = document.getElementById("hud-progress-fill");
  const hudMotionBtn = document.getElementById("hud-motion-btn");
  const hudMotionLabel = document.getElementById("hud-motion-label");

  const smoothScrollBehavior = () => (motionPaused ? "auto" : "smooth");

  btnEnter?.addEventListener("click", async () => {
    await audio.play();
    document.getElementById("timeline")?.scrollIntoView({ behavior: smoothScrollBehavior() });
  });

  btnJumpWall?.addEventListener("click", async () => {
    if (!audio.isPlaying()) await audio.play();
    document.getElementById("wall")?.scrollIntoView({ behavior: smoothScrollBehavior() });
  });

  btnSilent?.addEventListener("click", () => {
    audio.pause();
    document.getElementById("timeline")?.scrollIntoView({ behavior: smoothScrollBehavior() });
  });

  hudPlayBtn?.addEventListener("click", () => {
    audio.toggle();
  });

  hudProgressBar?.addEventListener("click", (e) => {
    const r = hudProgressBar.getBoundingClientRect();
    const ratio = (e.clientX - r.left) / Math.max(1, r.width);
    audio.seekRatio(ratio);
  });

  const syncMotionUi = () => {
    root.classList.toggle("is-motion-paused", motionPaused);
    particles.setPaused(motionPaused);
    if (hudMotionLabel) {
      hudMotionLabel.textContent = motionPaused ? "Tĩnh" : "Chuyển động";
    }
    hudMotionBtn?.classList.toggle("is-muted", motionPaused);
  };
  syncMotionUi();

  hudMotionBtn?.addEventListener("click", () => {
    motionPaused = !motionPaused;
    syncMotionUi();
  });

  // Finale Wax Seal Envelope Toggle + Back to Top
  const waxBtn = document.getElementById("btn-wax-seal");
  const letterBody = document.getElementById("finale-letter-body");
  waxBtn?.addEventListener("click", () => {
    const isOpen = waxBtn.getAttribute("aria-expanded") === "true";
    const next = !isOpen;
    waxBtn.setAttribute("aria-expanded", String(next));
    if (letterBody) letterBody.hidden = !next;
    waxBtn.querySelector(".seal-label").textContent = next ? "Đã mở thư kỷ niệm" : "Chạm để mở thư 100 ngày";
  });

  document.getElementById("btn-back-top")?.addEventListener("click", () => {
    window.scrollTo({ top: 0, behavior: smoothScrollBehavior() });
  });

  // Lightweight 60fps HUD & CSS Beat Variable Ticker
  let hudRaf = 0;
  const syncAudioState = (snap) => {
    if (hudPlayBtn) hudPlayBtn.textContent = snap.playing ? "❚❚" : "▶";
    hudDock?.classList.toggle("is-playing", snap.playing);
  };
  audio.onChange(syncAudioState);
  syncAudioState(audio.getBeatPulse());

  function tickBeatCss(now) {
    if (!document.hidden) {
      const p = audio.getBeatPulse(now);
      const scaleVal = motionPaused ? 1 : 1 + p.bass * 0.022;
      root.style.setProperty("--beat-scale", scaleVal.toFixed(4));
      root.style.setProperty("--beat-glow", (0.28 + p.bass * 0.65).toFixed(3));
      if (hudProgressFill) {
        hudProgressFill.style.transform = `scaleX(${Math.max(0.02, p.progress).toFixed(4)})`;
      }
      if (hudTime) {
        hudTime.textContent = formatClock(p.time);
      }
    }
    hudRaf = requestAnimationFrame(tickBeatCss);
  }
  hudRaf = requestAnimationFrame(tickBeatCss);

  window.addEventListener("pagehide", () => {
    if (hudRaf) cancelAnimationFrame(hudRaf);
  });
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", bootstrap);
} else {
  bootstrap();
}
