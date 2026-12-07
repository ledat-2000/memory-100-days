import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { CHAPTERS, VIDEO_CLIP } from "./config.js";

gsap.registerPlugin(ScrollTrigger);

/**
 * Render and manage all 6 story chapters:
 * - Interactive 3D swipeable card stacks with real aspect ratios (never crops faces/horizons)
 * - Embedded Live Video card (v01.mp4) inside ch4_video with viewport auto-play/pause
 * - GSAP ScrollTrigger reveals synced to chapter ambient mood aura
 */
export function initTimeline(container, { onOpenLightbox, onChapterMood, getReducedMotion }) {
  if (!container) return { destroy() {} };

  const cleanups = [];
  const deckControllers = [];

  container.innerHTML = "";

  CHAPTERS.forEach((chapter, chIdx) => {
    const section = document.createElement("article");
    section.className = "chapter-section";
    section.id = `chapter-${chapter.id}`;
    section.dataset.chapterId = chapter.id;

    const header = document.createElement("header");
    header.className = "chapter-header reveal-item";
    header.innerHTML = `
      <span class="chapter-tag">${chapter.tag || `0${chIdx + 1}`}</span>
      <h2 class="chapter-title-zh">${chapter.titleZh}</h2>
      <p class="chapter-title-vi">${chapter.titleVi}</p>
      <p class="chapter-sub-vi">${chapter.subVi || ""}</p>
    `;
    section.appendChild(header);

    // Chapter photos 3D Deck Stage
    if (chapter.photoItems.length > 0) {
      const deckWrap = createPhotoDeck(chapter, onOpenLightbox);
      section.appendChild(deckWrap.el);
      deckControllers.push(deckWrap);
      cleanups.push(deckWrap.destroy);
    }

    // Embedded Live Video showcase for ch4_video
    if (chapter.video && VIDEO_CLIP?.src) {
      const videoCard = createVideoMemoryCard(VIDEO_CLIP, getReducedMotion);
      section.appendChild(videoCard.el);
      cleanups.push(videoCard.destroy);
    }

    container.appendChild(section);

    // Ambient mood shift + smooth reveal animation via GSAP ScrollTrigger
    const trigger = ScrollTrigger.create({
      trigger: section,
      start: "top 62%",
      end: "bottom 38%",
      onEnter: () => onChapterMood?.(chapter.featuredPhoto?.moodColor),
      onEnterBack: () => onChapterMood?.(chapter.featuredPhoto?.moodColor),
    });
    cleanups.push(() => trigger.kill());

    if (!getReducedMotion?.()) {
      const revealTargets = section.querySelectorAll(".reveal-item");
      gsap.fromTo(
        revealTargets,
        { opacity: 0, y: 26 },
        {
          opacity: 1,
          y: 0,
          duration: 0.72,
          stagger: 0.08,
          ease: "power2.out",
          clearProps: "transform",
          scrollTrigger: {
            trigger: section,
            start: "top 82%",
            once: true,
          },
        }
      );
    }
  });

  return {
    destroy() {
      for (const fn of cleanups) fn();
    },
  };
}

function createPhotoDeck(chapter, onOpenLightbox) {
  const photos = chapter.photoItems;
  const featuredIdx = Math.max(
    0,
    photos.findIndex((p) => p.id === chapter.featured)
  );
  let activeIndex = photos.length > 1 ? featuredIdx : 0;
  let dragDeltaX = 0;
  let isDragging = false;
  let startX = 0;
  let startY = 0;
  let lockAxis = null;

  const wrapper = document.createElement("div");
  wrapper.className = "deck-wrapper reveal-item";

  const stage = document.createElement("div");
  stage.className = "deck-stage";
  stage.setAttribute("role", "region");
  stage.setAttribute("aria-label", `${chapter.titleVi} — Bộ ảnh ${photos.length} tấm`);

  const cardEls = photos.map((photo, idx) => {
    const card = document.createElement("button");
    card.type = "button";
    card.className = `deck-card ${photo.orientation === "landscape" ? "is-landscape" : "is-portrait"}${
      photo.hasBakedFrame ? " is-baked-frame" : ""
    }`;
    card.setAttribute("aria-label", `Mở ảnh ${photo.titleVi} (${photo.displayDate})`);

    // Reserve exact intrinsic dimensions on every image for zero CLS
    const imgHtml = `
      <div class="deck-card-media" style="aspect-ratio: ${photo.width} / ${photo.height};">
        <img
          src="${photo.thumbSrc}"
          data-full-src="${photo.fullSrc}"
          alt="${photo.titleVi} — ${photo.titleZh}"
          width="${photo.thumbWidth}"
          height="${photo.thumbHeight}"
          loading="lazy"
          decoding="async"
          style="object-position: ${photo.objectPosition};"
        />
        ${photo.isHero ? '<span class="hero-crown-badge">HERO</span>' : ""}
      </div>
      <div class="deck-card-meta">
        <span class="deck-card-date">${photo.displayDate}</span>
        <span class="deck-card-title">${photo.titleVi}</span>
      </div>
    `;
    card.innerHTML = imgHtml;

    card.addEventListener("click", () => {
      if (Math.abs(dragDeltaX) > 10) return;
      if (idx !== activeIndex) {
        activeIndex = idx;
        layoutCards(0);
      } else {
        onOpenLightbox?.(photo, photos);
      }
    });

    stage.appendChild(card);
    return card;
  });

  // Footer controls: Prev / Counter+Dots / Next + Quick Zoom button
  const controls = document.createElement("div");
  controls.className = "deck-controls";
  controls.innerHTML = `
    <button type="button" class="deck-nav-btn" data-dir="-1" aria-label="Ảnh trước">‹</button>
    <div class="deck-dots" aria-hidden="true"></div>
    <button type="button" class="deck-nav-btn" data-dir="1" aria-label="Ảnh tiếp theo">›</button>
  `;

  const dotsWrap = controls.querySelector(".deck-dots");
  const dotEls = photos.map((p, idx) => {
    const dot = document.createElement("span");
    dot.className = "deck-dot";
    dotsWrap.appendChild(dot);
    return dot;
  });

  const captionBar = document.createElement("div");
  captionBar.className = "deck-active-caption";

  function upgradeActiveResolution(idx) {
    const card = cardEls[idx];
    const img = card?.querySelector("img");
    if (img && img.dataset.fullSrc && img.getAttribute("src") !== img.dataset.fullSrc) {
      img.src = img.dataset.fullSrc;
    }
  }

  function layoutCards(dragX = 0) {
    const total = photos.length;
    upgradeActiveResolution(activeIndex);

    cardEls.forEach((card, idx) => {
      let rel = idx - activeIndex;
      // Wrap circularly when >= 4 cards so stack stays symmetrical
      if (total >= 4) {
        if (rel > total / 2) rel -= total;
        if (rel < -total / 2) rel += total;
      }

      const absRel = Math.abs(rel);
      const isActive = rel === 0;
      const isVisible = absRel <= 2;

      card.classList.toggle("is-active", isActive);
      card.setAttribute("tabindex", isActive ? "0" : "-1");
      card.style.pointerEvents = isVisible ? "auto" : "none";

      if (!isVisible) {
        card.style.opacity = "0";
        card.style.transform = `translate3d(${rel * 110}px, 14px, -240px) scale(0.76)`;
        card.style.zIndex = "0";
        return;
      }

      const spreadX = window.innerWidth < 520 ? 44 : 74;
      const tx = rel * spreadX + dragX * (isActive ? 1 : 0.35);
      const tz = -absRel * 98;
      const ry = Math.max(-28, Math.min(28, -rel * 16 + dragX * 0.06));
      const scale = isActive ? 1 : absRel === 1 ? 0.86 : 0.74;
      const ty = absRel * 6;
      const op = isActive ? 1 : absRel === 1 ? 0.72 : 0.38;

      card.style.opacity = String(op);
      card.style.zIndex = String(10 - absRel);
      card.style.transform = `translate3d(${tx}px, ${ty}px, ${tz}px) rotateY(${ry}deg) scale(${scale})`;
    });

    dotEls.forEach((d, idx) => d.classList.toggle("is-active", idx === activeIndex));

    const current = photos[activeIndex];
    captionBar.innerHTML = `
      <span class="caption-zh">${current.titleZh}</span>
      <span class="caption-count">${activeIndex + 1} / ${total}</span>
    `;
  }

  function step(delta) {
    const total = photos.length;
    activeIndex = (activeIndex + delta + total) % total;
    dragDeltaX = 0;
    layoutCards(0);
  }

  controls.querySelectorAll(".deck-nav-btn").forEach((btn) => {
    btn.addEventListener("click", () => step(Number(btn.dataset.dir)));
  });

  // Pointer swipe with clean vertical-scroll lock tolerance
  const onPointerDown = (e) => {
    if (photos.length <= 1) return;
    isDragging = true;
    startX = e.clientX;
    startY = e.clientY;
    dragDeltaX = 0;
    lockAxis = null;
    stage.classList.add("is-dragging");
  };

  const onPointerMove = (e) => {
    if (!isDragging) return;
    const dx = e.clientX - startX;
    const dy = e.clientY - startY;
    if (!lockAxis && (Math.abs(dx) > 8 || Math.abs(dy) > 8)) {
      lockAxis = Math.abs(dx) >= Math.abs(dy) ? "x" : "y";
    }
    if (lockAxis === "x") {
      dragDeltaX = dx;
      layoutCards(dx);
    }
  };

  const onPointerEnd = () => {
    if (!isDragging) return;
    isDragging = false;
    stage.classList.remove("is-dragging");
    if (lockAxis === "x" && Math.abs(dragDeltaX) > 42) {
      step(dragDeltaX < 0 ? 1 : -1);
    } else {
      dragDeltaX = 0;
      layoutCards(0);
    }
  };

  stage.addEventListener("pointerdown", onPointerDown);
  window.addEventListener("pointermove", onPointerMove, { passive: true });
  window.addEventListener("pointerup", onPointerEnd);
  window.addEventListener("pointercancel", onPointerEnd);

  wrapper.appendChild(stage);
  if (photos.length > 1) {
    wrapper.appendChild(controls);
  }
  wrapper.appendChild(captionBar);

  layoutCards(0);

  return {
    el: wrapper,
    destroy() {
      stage.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerEnd);
      window.removeEventListener("pointercancel", onPointerEnd);
    },
  };
}

function createVideoMemoryCard(videoClip, getReducedMotion) {
  const card = document.createElement("div");
  card.className = "video-memory-card reveal-item";
  card.innerHTML = `
    <div class="video-badge-row">
      <span class="video-live-pill">● LIVE CLIP · ${videoClip.displayDate}</span>
      <span class="video-duration-pill">${videoClip.duration.toFixed(1)}s</span>
    </div>
    <div class="video-frame-shell" style="aspect-ratio: ${videoClip.width} / ${videoClip.height};">
      <video
        class="memory-video"
        width="${videoClip.width}"
        height="${videoClip.height}"
        poster="${videoClip.posterJpg}"
        muted
        loop
        playsinline
        preload="none"
        data-src="${videoClip.src}"
        aria-label="${videoClip.titleVi}"
      ></video>
      <button type="button" class="video-play-toggle" aria-label="Phát hoặc tạm dừng video kỷ niệm">
        ▶
      </button>
    </div>
    <div class="video-caption-bar">
      <p class="video-title-zh">${videoClip.titleZh}</p>
      <p class="video-title-vi">${videoClip.titleVi}</p>
    </div>
  `;

  const videoEl = card.querySelector("video");
  const toggleBtn = card.querySelector(".video-play-toggle");
  let loaded = false;
  let userPaused = false;

  const ensureLoaded = () => {
    if (!loaded && videoEl.dataset.src) {
      videoEl.src = videoEl.dataset.src;
      loaded = true;
    }
  };

  const syncPlayButton = () => {
    const isPlaying = !videoEl.paused && !videoEl.ended;
    toggleBtn.textContent = isPlaying ? "❚❚" : "▶";
    card.classList.toggle("is-playing", isPlaying);
  };

  toggleBtn.addEventListener("click", async () => {
    ensureLoaded();
    if (videoEl.paused) {
      userPaused = false;
      try {
        await videoEl.play();
      } catch {
        // Ignore Safari block
      }
    } else {
      userPaused = true;
      videoEl.pause();
    }
    syncPlayButton();
  });

  const observer = new IntersectionObserver(
    async (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          ensureLoaded();
          if (!userPaused && !getReducedMotion?.()) {
            try {
              await videoEl.play();
            } catch {
              // Silent fallback to poster + manual play button
            }
          }
        } else if (!videoEl.paused) {
          videoEl.pause();
        }
        syncPlayButton();
      }
    },
    { threshold: 0.35 }
  );

  observer.observe(card);

  return {
    el: card,
    destroy() {
      observer.disconnect();
    },
  };
}
