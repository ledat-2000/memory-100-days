import {
  START_DATE,
  TOTAL_MILESTONE_DAYS,
  HERO_PHOTO,
  VIDEO_CLIP,
  getPhoto,
  addDaysIso,
  formatShortMonthDay,
} from "./config.js";

/**
 * Curated single representative photo per dated filmstrip slot.
 * Undated photos (p24, p25, p26) are intentionally excluded from the strip.
 */
const FILMSTRIP_PHOTO_IDS = {
  6: "p01",
  8: "p23",
  16: "p14",
  40: "p15",
  47: "p18",
  62: "p09",
  68: "p04",
  72: "p22",
  80: "p07",
};

/**
 * Synchronized 7-chapter piecewise-linear timeline (31.68s matching beats.json duration)
 * mapping movie playback time to exact filmstrip frame ranges:
 * - Intro: 0..6
 * - Ch.1 九月: 6..21
 * - Ch.2 十月: 22..52
 * - Ch.3 十一月: 53..70
 * - Video: 71..72
 * - Khoảnh khắc đẹp nhất: 73..90
 * - Cao trào: 91..100
 */
export const CHAPTER_TIMELINE = [
  { id: "intro", startSec: 0.0, endSec: 3.2, frameStart: 0, frameEnd: 6 },
  { id: "ch1", startSec: 3.2, endSec: 9.0, frameStart: 6, frameEnd: 21 },
  { id: "ch2", startSec: 9.0, endSec: 15.2, frameStart: 22, frameEnd: 52 },
  { id: "ch3", startSec: 15.2, endSec: 20.6, frameStart: 53, frameEnd: 70 },
  { id: "ch4_video", startSec: 20.6, endSec: 24.8, frameStart: 71, frameEnd: 72 },
  { id: "ch5_best", startSec: 24.8, endSec: 28.9, frameStart: 73, frameEnd: 90 },
  { id: "climax", startSec: 28.9, endSec: 31.1, frameStart: 91, frameEnd: 100 },
];

export function timeToFilmFrame(tSec) {
  if (tSec <= 0) return 0;
  for (let i = 0; i < CHAPTER_TIMELINE.length; i++) {
    const seg = CHAPTER_TIMELINE[i];
    if (tSec <= seg.endSec || i === CHAPTER_TIMELINE.length - 1) {
      const spanT = Math.max(0.01, seg.endSec - seg.startSec);
      const local = Math.max(0, Math.min(1, (tSec - seg.startSec) / spanT));
      return seg.frameStart + (seg.frameEnd - seg.frameStart) * local;
    }
  }
  return TOTAL_MILESTONE_DAYS;
}

export function getSegmentForTime(tSec) {
  for (let i = 0; i < CHAPTER_TIMELINE.length; i++) {
    const seg = CHAPTER_TIMELINE[i];
    if (tSec < seg.endSec || i === CHAPTER_TIMELINE.length - 1) {
      return { index: i, ...seg };
    }
  }
  return { index: CHAPTER_TIMELINE.length - 1, ...CHAPTER_TIMELINE[CHAPTER_TIMELINE.length - 1] };
}

/**
 * 35mm Horizontal Filmstrip Controller (101 frames: k = 0..100).
 * Strictly animates via a single GPU-composited translate3d transform on the strip track.
 */
export function initFilmstrip(rootEl, { onFrameChange } = {}) {
  if (!rootEl) {
    return {
      setProgress() {},
      setClimax() {},
      setVisible() {},
      getFrame100Rect: () => null,
      destroy() {},
    };
  }

  const dayZhEl = rootEl.querySelector("#film-day-zh");
  const dayViEl = rootEl.querySelector("#film-day-vi");
  const viewportEl = rootEl.querySelector("#film-viewport");
  const trackEl = rootEl.querySelector("#film-track");

  const frameEls = new Array(TOTAL_MILESTONE_DAYS + 1);
  const lazyImages = [];
  let loadedCursor = -1;

  // Build 101 film cells once cleanly
  const frag = document.createDocumentFragment();
  for (let k = 0; k <= TOTAL_MILESTONE_DAYS; k++) {
    const iso = addDaysIso(START_DATE, k);
    const shortDate = formatShortMonthDay(iso); // e.g. "09/09"
    const cell = document.createElement("div");
    cell.className = "film-cell";
    cell.dataset.k = String(k);
    cell.dataset.date = shortDate;

    if (k === 0) {
      cell.classList.add("film-cell-special");
      cell.innerHTML = `
        <div class="film-frame-box film-start-box">
          <span class="film-start-heart" aria-hidden="true">❤</span>
          <span class="film-start-zh">第一天</span>
          <span class="film-start-vi">Ngày đầu · ${shortDate}</span>
        </div>
      `;
    } else if (k === 71) {
      cell.classList.add("film-cell-photo", "film-cell-video");
      cell.innerHTML = `
        <div class="film-frame-box">
          <img alt="Ngày ${k} (${shortDate})" data-src="${VIDEO_CLIP.poster}" decoding="async" />
          <span class="film-video-play" aria-hidden="true">▶</span>
          <span class="film-date-tag">${shortDate}</span>
        </div>
      `;
      const img = cell.querySelector("img");
      lazyImages.push({ k, img });
    } else if (k === TOTAL_MILESTONE_DAYS) {
      cell.classList.add("film-cell-photo", "film-cell-hero100");
      cell.innerHTML = `
        <div class="film-frame-box">
          <img alt="Ngày 100 (${shortDate})" data-src="${HERO_PHOTO.thumbSrc}" decoding="async" style="object-position:${HERO_PHOTO.objectPosition || "center"};" />
          <span class="film-hero-num foil-100">100</span>
          <span class="film-date-tag">${shortDate}</span>
        </div>
      `;
      const img = cell.querySelector("img");
      lazyImages.push({ k, img });
    } else if (FILMSTRIP_PHOTO_IDS[k]) {
      const p = getPhoto(FILMSTRIP_PHOTO_IDS[k]);
      cell.classList.add("film-cell-photo");
      cell.innerHTML = `
        <div class="film-frame-box">
          <img alt="${p.titleVi} (${shortDate})" data-src="${p.thumbSrc}" decoding="async" style="object-position:${p.objectPosition || "center"};" />
          <span class="film-date-tag">${shortDate}</span>
        </div>
      `;
      const img = cell.querySelector("img");
      lazyImages.push({ k, img });
    } else {
      cell.classList.add("film-cell-blank");
      cell.innerHTML = `
        <div class="film-frame-box">
          <span class="film-blank-k">${k}</span>
          <span class="film-blank-date">${shortDate}</span>
        </div>
      `;
    }

    frameEls[k] = cell;
    frag.appendChild(cell);
  }
  trackEl.innerHTML = "";
  trackEl.appendChild(frag);

  // Measure cell stride dynamically on resize so layout stays razor sharp on 390px or desktop
  let cellStride = 66;
  let halfViewport = 195;

  function measure() {
    if (!viewportEl) return;
    halfViewport = viewportEl.clientWidth * 0.5;
    const first = frameEls[0];
    const second = frameEls[1];
    if (first && second) {
      const dx = second.offsetLeft - first.offsetLeft;
      if (dx > 10) cellStride = dx;
    }
  }

  function hydrateAhead(currentK) {
    const aheadTarget = Math.min(TOTAL_MILESTONE_DAYS, Math.ceil(currentK) + 28);
    if (aheadTarget <= loadedCursor) return;
    for (let i = 0; i < lazyImages.length; i++) {
      const item = lazyImages[i];
      if (item.k <= aheadTarget && !item.loaded) {
        item.loaded = true;
        item.img.src = item.img.dataset.src;
      }
    }
    loadedCursor = aheadTarget;
  }

  measure();

  let activeHighlightEl = null;
  let lastIntK = -1;
  let isClimax = false;
  let barFillEl = rootEl.querySelector("#film-compact-fill");

  function setProgress(floatK, expanded = false) {
    const clampedK = Math.max(0, Math.min(TOTAL_MILESTONE_DAYS, floatK));
    const tx = halfViewport - (clampedK + 0.5) * cellStride;
    trackEl.style.transform = `translate3d(${tx.toFixed(2)}px, 0, 0)`;
    if (barFillEl) {
      barFillEl.style.transform = `scaleX(${Math.max(0.01, clampedK / TOTAL_MILESTONE_DAYS).toFixed(4)})`;
    }

    rootEl.classList.toggle("is-expanded", Boolean(expanded || isClimax));

    const roundedK = Math.round(clampedK);
    if (roundedK !== lastIntK) {
      lastIntK = roundedK;
      if (dayZhEl) dayZhEl.textContent = `第 ${roundedK} 天`;
      if (dayViEl) dayViEl.textContent = `Ngày ${roundedK}`;
      onFrameChange?.(roundedK, clampedK);
    }

    hydrateAhead(clampedK);

    // Highlight and pulse photo/special frames cleanly while crossing center lens
    const nearestEl = frameEls[roundedK];
    const isFeatured =
      roundedK === 0 ||
      roundedK === TOTAL_MILESTONE_DAYS ||
      nearestEl?.classList.contains("film-cell-photo");

    const nextActive = isFeatured && Math.abs(clampedK - roundedK) <= 0.65 ? nearestEl : null;
    if (nextActive !== activeHighlightEl) {
      if (activeHighlightEl) activeHighlightEl.classList.remove("is-active-frame");
      if (nextActive) nextActive.classList.add("is-active-frame");
      activeHighlightEl = nextActive;
    }
  }

  function setClimax(flag) {
    isClimax = Boolean(flag);
    rootEl.classList.toggle("is-climax", isClimax);
    if (isClimax) {
      setProgress(TOTAL_MILESTONE_DAYS);
    }
  }

  function setVisible(visible) {
    rootEl.classList.toggle("is-hidden", !visible);
    if (visible) hydrateAhead(Math.max(0, lastIntK));
  }

  function getFrame100Rect() {
    return frameEls[TOTAL_MILESTONE_DAYS]?.getBoundingClientRect() || null;
  }

  window.addEventListener("resize", measure, { passive: true });

  return {
    setProgress,
    setClimax,
    setVisible,
    measure,
    getFrame100Rect,
    destroy() {
      window.removeEventListener("resize", measure);
    },
  };
}
