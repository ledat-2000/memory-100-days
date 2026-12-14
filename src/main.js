import "./style.css";
import {
  ALL_PHOTOS,
  CHAPTERS,
  HERO_PHOTO,
  SITE_META,
  VIDEO_CLIP,
  formatLiveTogetherStatus,
} from "./config.js";
import { LETTER_CONTENT } from "./content/letter.js";
import { COUPONS_META, LOVE_COUPONS } from "./content/coupons.js";
import { NEXT_100_ITEMS, NEXT_100_META } from "./content/next100.js";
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
  link.href = "https://fonts.googleapis.com/css2?family=Noto+Serif+TC:wght@600&display=swap";
  document.head.appendChild(link);
}

const STORAGE_COUPONS_KEY = "memory100_redeemed_coupons_v1";
const STORAGE_NEXT100_KEY = "memory100_next100_checked_v1";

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

  const cinemaUiLayer = document.getElementById("cinema-ui-layer");
  const cssFallbackStage = document.getElementById("css-fallback-stage");

  const fireflySvg = document.getElementById("firefly-date-wrap");
  const fireflyText = document.getElementById("firefly-date-text");
  const chapterOverlay = document.getElementById("chapter-title-overlay");
  const chapterZhEl = document.getElementById("chapter-overlay-zh");
  const chapterViEl = document.getElementById("chapter-overlay-vi");

  const photoCaptionOverlay = document.getElementById("photo-caption-overlay");
  const photoCapZh = document.getElementById("photo-cap-zh");
  const photoCapVi = document.getElementById("photo-cap-vi");

  const climaxOverlay = document.getElementById("climax-bottom-overlay");
  const climaxInkSvg = document.getElementById("climax-ink-100-svg");
  const climaxInkPaths = Array.from(document.querySelectorAll(".ink-100-stroke"));
  const climaxCountEl = document.getElementById("climax-fast-count");

  const finaleOverlay = document.getElementById("finale-overlay");
  const finaleWriteText = document.getElementById("finale-write-text");
  const finaleHeart = document.getElementById("finale-beating-heart");
  const btnFinaleNext = document.getElementById("btn-finale-next");

  const frameLiveDay = document.getElementById("frame-live-day");
  const frameStatusBar = document.getElementById("frame-status-bar");
  const frameStatusCaption = document.getElementById("frame-status-caption");
  const frameCycleTimer = document.getElementById("frame-cycle-timer");

  // Story interactive screens (4 & 5a/5b)
  const screenLetter = document.getElementById("screen-letter");
  const letterEyebrow = document.getElementById("letter-eyebrow");
  const letterZhStream = document.getElementById("letter-zh-stream");
  const letterViStream = document.getElementById("letter-vi-stream");
  const btnLetterContinue = document.getElementById("btn-letter-continue");

  const screenCoupons = document.getElementById("screen-coupons");
  const couponsTitleZh = document.getElementById("coupons-title-zh");
  const couponsTitleVi = document.getElementById("coupons-title-vi");
  const couponsHintVi = document.getElementById("coupons-hint-vi");
  const couponsTrack = document.getElementById("coupons-track");
  const couponsDots = document.getElementById("coupons-dots");
  const btnCouponsNext = document.getElementById("btn-coupons-next");

  const screenNext100 = document.getElementById("screen-next100");
  const next100TitleZh = document.getElementById("next100-title-zh");
  const next100TitleVi = document.getElementById("next100-title-vi");
  const next100List = document.getElementById("next100-list");
  const btnNext100Frame = document.getElementById("btn-next100-frame");

  let rawFilmstrip = null;
  let filmstripPromise = null;
  async function ensureFilmstrip() {
    if (rawFilmstrip) return rawFilmstrip;
    if (!filmstripPromise) {
      filmstripPromise = import("./filmstrip.js").then(({ initFilmstrip }) => {
        rawFilmstrip = initFilmstrip(document.getElementById("filmstrip-dock"));
        return rawFilmstrip;
      });
    }
    return filmstripPromise;
  }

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
  let activeStageView = "envelope";
  let fallbackTimer = 0;
  let letterTimer = 0;
  let letterAutoAdvanceTimer = 0;

  // Populate live Asia/Taipei day counter on Envelope and Frame screen
  function refreshLiveDayBadges() {
    const live = formatLiveTogetherStatus();
    const html = `<span>${live.main}</span>${live.countdown ? `<span class="live-day-remain">${live.countdown}</span>` : ""}`;
    if (envelopeLiveDay) envelopeLiveDay.innerHTML = html;
    if (frameLiveDay) frameLiveDay.innerHTML = html;
  }
  refreshLiveDayBadges();

  function hideAllInteractiveModals() {
    clearInterval(letterTimer);
    clearTimeout(letterAutoAdvanceTimer);
    if (screenLetter) screenLetter.hidden = true;
    if (screenCoupons) screenCoupons.hidden = true;
    if (screenNext100) screenNext100.hidden = true;
  }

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
      fireflyText.style.strokeDashoffset = String(Math.round(920 * (1 - p)));
      fireflyText.style.fillOpacity = String(Math.max(0, (p - 0.3) / 0.7));
      fireflySvg.style.opacity = String(Math.max(0, 1 - fade));
      return;
    }

    if (fireflySvg && sceneId !== "scene1_sep9") fireflySvg.hidden = true;

    if (sceneId !== "opening") {
      stripExpandedUntil = performance.now() + 1800;
    } else {
      stripExpandedUntil = 0;
    }

    if (!meta?.zh || sceneId === "opening" || sceneId === "scene7_climax") {
      clearTimeout(chapterTimer);
      if (chapterOverlay) {
        chapterOverlay.hidden = true;
        chapterOverlay.classList.remove("is-dissolving");
      }
      return;
    }

    if (sceneId === lastShownChapter) return;
    lastShownChapter = sceneId;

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
      }, 2600);
    }
  }

  function updatePhotoCaption(payload) {
    if (!photoCaptionOverlay) return;
    if (!payload?.photo || (payload.opacity ?? 1) <= 0.02) {
      photoCaptionOverlay.hidden = true;
      return;
    }
    const { photo, opacity = 1, beatEnergy = 0.2 } = payload;
    photoCaptionOverlay.hidden = false;
    photoCaptionOverlay.style.opacity = String(Math.max(0, Math.min(1, opacity)).toFixed(3));
    const scaleBoost = 1 + Math.max(0, beatEnergy - 0.2) * 0.025;
    photoCaptionOverlay.style.transform = `translateX(-50%) scale(${scaleBoost.toFixed(3)})`;
    if (photoCapZh) photoCapZh.textContent = photo.titleZh || "";
    if (photoCapVi) {
      const dateStr = photo.displayDate ? `${photo.displayDate} · ` : "";
      photoCapVi.textContent = `${dateStr}${photo.titleVi || ""}`;
    }
  }

  /* ===== 4. HANDWRITTEN BILINGUAL LETTER (After Climax 100, Before 我愛你) ===== */
  async function openLetterStage() {
    await ensureStoryCss();
    activeStageView = "letter";
    hideAllInteractiveModals();
    if (photoCaptionOverlay) photoCaptionOverlay.hidden = true;
    if (climaxOverlay) climaxOverlay.hidden = true;
    if (chapterOverlay) chapterOverlay.hidden = true;
    if (fireflySvg) fireflySvg.hidden = true;
    rawFilmstrip?.setVisible(false);

    if (!inFallbackMode) {
      engine?.startBackdropMode?.();
    }

    if (letterEyebrow) letterEyebrow.textContent = `${LETTER_CONTENT.headingZh} · ${LETTER_CONTENT.headingVi}`;
    if (letterZhStream) letterZhStream.textContent = "";
    if (letterViStream) letterViStream.textContent = "";
    if (screenLetter) screenLetter.hidden = false;

    const zhChars = Array.from(LETTER_CONTENT.zh);
    const viChars = Array.from(LETTER_CONTENT.vi);
    let zhIdx = 0;
    let viIdx = 0;

    const finishInstant = () => {
      clearInterval(letterTimer);
      if (letterZhStream) letterZhStream.textContent = LETTER_CONTENT.zh;
      if (letterViStream) letterViStream.textContent = LETTER_CONTENT.vi;
    };

    letterTimer = window.setInterval(() => {
      if (zhIdx < zhChars.length) {
        zhIdx = Math.min(zhChars.length, zhIdx + 2);
        if (letterZhStream) letterZhStream.textContent = zhChars.slice(0, zhIdx).join("");
      } else if (viIdx < viChars.length) {
        viIdx = Math.min(viChars.length, viIdx + 3);
        if (letterViStream) letterViStream.textContent = viChars.slice(0, viIdx).join("");
      } else {
        finishInstant();
        clearTimeout(letterAutoAdvanceTimer);
        letterAutoAdvanceTimer = window.setTimeout(() => {
          if (activeStageView === "letter") proceedFromLetterToFinale();
        }, 3200);
      }
    }, 45);
  }

  function proceedFromLetterToFinale() {
    clearInterval(letterTimer);
    clearTimeout(letterAutoAdvanceTimer);
    if (screenLetter) screenLetter.hidden = true;
    activeStageView = "finale";

    if (inFallbackMode) {
      renderLiteFinaleCard();
      return;
    }

    cinemaUiLayer.hidden = false;
    rawFilmstrip?.setVisible(false);
    engine?.startFinaleOnly?.();
  }

  btnLetterContinue?.addEventListener("click", (e) => {
    e.stopPropagation();
    proceedFromLetterToFinale();
  });

  /* ===== 5a. LOVE COUPONS CAROUSEL (100天愛的兌換券) ===== */
  function spawnHeartBurst(x, y) {
    for (let i = 0; i < 7; i++) {
      const el = document.createElement("span");
      el.className = "floating-heart-burst";
      el.textContent = "❤";
      el.style.left = `${x - 8}px`;
      el.style.top = `${y - 8}px`;
      el.style.setProperty("--dx", `${Math.round((Math.random() - 0.5) * 90)}px`);
      el.style.setProperty("--dy", `${Math.round(-45 - Math.random() * 55)}px`);
      document.body.appendChild(el);
      window.setTimeout(() => el.remove(), 950);
    }
  }

  async function openCouponsStage() {
    await ensureStoryCss();
    activeStageView = "coupons";
    hideAllInteractiveModals();
    if (finaleOverlay) finaleOverlay.hidden = true;
    if (photoCaptionOverlay) photoCaptionOverlay.hidden = true;
    if (climaxOverlay) climaxOverlay.hidden = true;
    rawFilmstrip?.setVisible(false);

    if (!inFallbackMode) engine?.startBackdropMode?.();

    if (couponsTitleZh) couponsTitleZh.textContent = COUPONS_META.titleZh;
    if (couponsTitleVi) couponsTitleVi.textContent = COUPONS_META.titleVi;
    if (couponsHintVi) couponsHintVi.textContent = COUPONS_META.hintVi;
    if (btnCouponsNext) btnCouponsNext.textContent = COUPONS_META.nextBtnLabel;

    let redeemed = new Set(safeReadStorage(STORAGE_COUPONS_KEY, []));
    if (couponsTrack && couponsDots) {
      couponsTrack.innerHTML = "";
      couponsDots.innerHTML = "";

      LOVE_COUPONS.forEach((coupon, idx) => {
        const isUsed = redeemed.has(coupon.id);
        const card = document.createElement("button");
        card.type = "button";
        card.className = `coupon-ticket${isUsed ? " is-torn" : ""}`;
        card.dataset.couponId = coupon.id;
        card.innerHTML = `
          <div class="coupon-ticket-main">
            <span class="coupon-icon" aria-hidden="true">${coupon.icon}</span>
            <span class="coupon-zh">${coupon.zh}</span>
            <span class="coupon-vi">${coupon.vi}</span>
            <span class="coupon-stamp">${COUPONS_META.usedLabelZh} · ${COUPONS_META.usedLabelVi}</span>
          </div>
          <div class="coupon-stub">
            <span class="coupon-stub-action">${isUsed ? COUPONS_META.usedLabelVi : COUPONS_META.useActionVi}</span>
          </div>
        `;
        card.addEventListener("click", (e) => {
          const rect = card.getBoundingClientRect();
          const cx = e.clientX || rect.left + rect.width * 0.72;
          const cy = e.clientY || rect.top + rect.height * 0.5;
          if (!redeemed.has(coupon.id)) {
            redeemed.add(coupon.id);
            card.classList.add("is-torn");
            const actionEl = card.querySelector(".coupon-stub-action");
            if (actionEl) actionEl.textContent = COUPONS_META.usedLabelVi;
            safeWriteStorage(STORAGE_COUPONS_KEY, Array.from(redeemed));
            spawnHeartBurst(cx, cy);
          } else {
            redeemed.delete(coupon.id);
            card.classList.remove("is-torn");
            const actionEl = card.querySelector(".coupon-stub-action");
            if (actionEl) actionEl.textContent = COUPONS_META.useActionVi;
            safeWriteStorage(STORAGE_COUPONS_KEY, Array.from(redeemed));
          }
        });
        couponsTrack.appendChild(card);

        const dot = document.createElement("button");
        dot.type = "button";
        dot.className = `coupon-dot${idx === 0 ? " is-active" : ""}`;
        dot.setAttribute("aria-label", `Phiếu ${idx + 1}`);
        dot.addEventListener("click", () => {
          card.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
        });
        couponsDots.appendChild(dot);
      });

      couponsTrack.onscroll = () => {
        const cards = Array.from(couponsTrack.children);
        const center = couponsTrack.scrollLeft + couponsTrack.clientWidth * 0.5;
        let bestIdx = 0;
        let bestDist = Infinity;
        cards.forEach((c, i) => {
          const d = Math.abs(c.offsetLeft + c.offsetWidth * 0.5 - center);
          if (d < bestDist) {
            bestDist = d;
            bestIdx = i;
          }
        });
        Array.from(couponsDots.children).forEach((d, i) => d.classList.toggle("is-active", i === bestIdx));
      };
    }

    if (screenCoupons) screenCoupons.hidden = false;
  }

  btnCouponsNext?.addEventListener("click", (e) => {
    e.stopPropagation();
    openNext100Stage();
  });

  /* ===== 5b. NEXT 100 DAYS BUCKET LIST ===== */
  async function openNext100Stage() {
    await ensureStoryCss();
    activeStageView = "next100";
    hideAllInteractiveModals();

    if (next100TitleZh) next100TitleZh.textContent = NEXT_100_META.titleZh;
    if (next100TitleVi) next100TitleVi.textContent = NEXT_100_META.titleVi;
    if (btnNext100Frame) btnNext100Frame.textContent = NEXT_100_META.nextBtnLabel;

    const checked = new Set(safeReadStorage(STORAGE_NEXT100_KEY, []));
    if (next100List) {
      next100List.innerHTML = "";
      NEXT_100_ITEMS.forEach((item, idx) => {
        const li = document.createElement("li");
        li.className = `next100-item${checked.has(item.id) ? " is-checked" : ""}`;
        li.style.animationDelay = `${idx * 160}ms`;
        li.innerHTML = `
          <button type="button" class="next100-btn">
            <svg class="hand-check-svg" width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
              <rect x="3" y="3" width="18" height="18" rx="4" fill="none" stroke="#8a2a3a" stroke-width="1.8" />
              <path class="hand-check-mark" d="M6.5 12.5 L10.5 16.5 L18 7.5" fill="none" stroke="#9d2c42" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" />
            </svg>
            <span class="next100-copy">
              <span class="next100-zh">${item.zh}</span>
              <span class="next100-vi">${item.vi}</span>
            </span>
          </button>
        `;
        li.querySelector("button")?.addEventListener("click", () => {
          if (checked.has(item.id)) {
            checked.delete(item.id);
            li.classList.remove("is-checked");
          } else {
            checked.add(item.id);
            li.classList.add("is-checked");
          }
          safeWriteStorage(STORAGE_NEXT100_KEY, Array.from(checked));
        });
        next100List.appendChild(li);
      });
    }

    if (screenNext100) screenNext100.hidden = false;
  }

  btnNext100Frame?.addEventListener("click", (e) => {
    e.stopPropagation();
    hideAllInteractiveModals();
    enterFrameStage();
  });

  function enterFrameStage() {
    activeStageView = "frame";
    refreshLiveDayBadges();
    if (inFallbackMode) {
      renderLiteGridFrame();
      return;
    }
    cinemaUiLayer.hidden = false;
    if (frameLiveDay) frameLiveDay.hidden = false;
    engine?.startFrameMode?.({ photoIdx: 0, flipped: false });
  }

  btnFinaleNext?.addEventListener("click", (e) => {
    e.stopPropagation();
    if (finaleOverlay) finaleOverlay.hidden = true;
    openCouponsStage();
  });

  /* ===== 7. FULL LITE / CSS FALLBACK MODE (Never Stops Music!) ===== */
  function buildLiteSlides() {
    const chMap = Object.fromEntries(CHAPTERS.map((c) => [c.id, c]));
    const slides = [];
    let day = 1;
    const total = ALL_PHOTOS.length + 1;
    ALL_PHOTOS.forEach((p, i) => {
      if (p.chapter === "ch4_video" && slides.every((s) => s.kind !== "video")) {
        slides.push({
          kind: "video",
          day: p.frameDay || Math.min(98, Math.round((day / total) * 98)),
          titleZh: "一起吃飯的日常",
          titleVi: VIDEO_CLIP.titleVi,
          displayDate: VIDEO_CLIP.displayDate,
          chZh: "十一月十九",
          chVi: "Bình yên thường ngày",
        });
      }
      const chInfo = chMap[p.chapter] || {};
      const resolvedDay =
        typeof p.frameDay === "number" && p.frameDay > 0
          ? Math.max(day, p.frameDay)
          : Math.min(99, Math.max(day, Math.round(((i + 1) / total) * 99)));
      day = resolvedDay;
      slides.push({
        kind: "photo",
        photo: p,
        day: resolvedDay,
        titleZh: p.titleZh,
        titleVi: p.titleVi,
        displayDate: p.displayDate || "我們的故事",
        chZh: chInfo.titleZh || "我們的記憶",
        chVi: chInfo.titleVi || "Kỷ niệm bên nhau",
      });
    });
    return slides;
  }

  function renderLiteFinaleCard() {
    activeStageView = "finale";
    cssFallbackStage.hidden = false;
    cssFallbackStage.innerHTML = `
      <div class="css-fallback-card">
        <img src="${HERO_PHOTO.fullSrc}" alt="${HERO_PHOTO.titleVi}" style="object-position:${HERO_PHOTO.objectPosition || "center"};" />
        <div class="css-fallback-chin">
          <span class="lite-cap-zh">我愛你 · ${HERO_PHOTO.titleZh}</span>
          <span class="lite-cap-vi">Anh yêu em · Mãi bên nhau như ngày đầu</span>
        </div>
      </div>
      <button type="button" id="btn-lite-finale-next" class="btn-stage-cta">繼續 · Mở quà tiếp →</button>
    `;
    document.getElementById("btn-lite-finale-next")?.addEventListener("click", () => {
      openCouponsStage();
    });
  }

  function renderLiteGridFrame() {
    activeStageView = "frame";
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
  }

  async function activateCssFallback() {
    if (inFallbackMode) return;
    inFallbackMode = true;
    await ensureStoryCss();
    // IMPORTANT: Strictly preserve audio playback & currentTime (NEVER stop music!)
    engine?.stop();
    if (webglCanvas) webglCanvas.style.display = "none";
    cinemaUiLayer.hidden = true;
    hideAllInteractiveModals();
    cssFallbackStage.hidden = false;
    activeStageView = "movie";

    const slides = buildLiteSlides();
    let idx = 0;

    const renderSlide = () => {
      if (idx >= slides.length) {
        clearInterval(fallbackTimer);
        openLetterStage();
        return;
      }
      const s = slides[idx];
      const mediaHtml =
        s.kind === "video"
          ? `<video src="${VIDEO_CLIP.src}" poster="${VIDEO_CLIP.poster}" autoplay muted playsinline loop></video>`
          : `<img src="${s.photo.fullSrc}" alt="${s.titleVi}" style="object-position:${s.photo.objectPosition || "center"};" />`;
      cssFallbackStage.innerHTML = `
        <div class="lite-chapter-top">
          <h2>${s.chZh}</h2>
          <p>${s.chVi}</p>
        </div>
        <div class="css-fallback-card">
          ${mediaHtml}
          <div class="css-fallback-chin">
            <span class="lite-cap-zh">${s.titleZh}</span>
            <span class="lite-cap-vi">${s.displayDate} · ${s.titleVi}</span>
          </div>
        </div>
        <div class="lite-day-pill">第 ${s.day} 天 · Ngày ${s.day}</div>
      `;
    };

    renderSlide();
    clearInterval(fallbackTimer);
    fallbackTimer = window.setInterval(() => {
      idx++;
      renderSlide();
    }, 3500);
  }

  const filmstripProxy = {
    setProgress(k, sceneId) {
      const isExpanded =
        sceneId !== "opening" &&
        sceneId !== "scene8_finale" &&
        (sceneId === "scene7_climax" || performance.now() < stripExpandedUntil);
      rawFilmstrip?.setProgress(k, isExpanded);
    },
    setClimax(v) {
      rawFilmstrip?.setClimax(v);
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
          onPhotoCaption: updatePhotoCaption,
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
            if (photoCaptionOverlay) photoCaptionOverlay.hidden = true;
            if (finaleWriteText) {
              const p = Math.max(0, Math.min(1, writeProgress || 0));
              finaleWriteText.style.strokeDashoffset = String(Math.round(480 * (1 - p)));
              finaleWriteText.style.fillOpacity = String(Math.max(0, (p - 0.4) / 0.6));
            }
            if (finaleHeart && heartBeatScale) {
              finaleHeart.style.transform = `scale(${heartBeatScale.toFixed(3)})`;
            }
          },
          onFrameModeUi: ({ photo, flipped, pausedSec, cycleSecLeft }) => {
            if (fireflySvg) fireflySvg.hidden = true;
            if (chapterOverlay) chapterOverlay.hidden = true;
            if (photoCaptionOverlay) photoCaptionOverlay.hidden = true;
            if (climaxOverlay) climaxOverlay.hidden = true;
            if (finaleOverlay) finaleOverlay.hidden = true;
            if (rawFilmstrip) rawFilmstrip.setVisible(false);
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
          onMovieFinished: () => openLetterStage(),
          onFinaleDone: () => openCouponsStage(),
          onFrameCycleDone: async () => {
            if (frameLiveDay) frameLiveDay.hidden = true;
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

  // Heavy WebGL engine + 25-photo decode only starts on user interaction (#btn-open-envelope / #btn-skip-passcode)
  // so initial landing paint & mobile TBT stay instant (~0ms blocking).

  async function startFullMovieFlow(startAtSec = 0, { deterministic = false } = {}) {
    ensureFullCjkFont();
    activeStageView = "movie";
    lastShownChapter = "";
    stripExpandedUntil = 0;
    hideAllInteractiveModals();
    if (frameLiveDay) frameLiveDay.hidden = true;
    if (frameStatusBar) frameStatusBar.hidden = true;
    if (photoCaptionOverlay) photoCaptionOverlay.hidden = true;
    if (finaleOverlay) finaleOverlay.hidden = true;

    if (isLiteQueryEnabled() || inFallbackMode) {
      activateCssFallback();
      return;
    }

    await audio.ensureBeatsLoaded?.();
    const fs = await ensureFilmstrip();
    fs.setVisible(true);
    fs.setClimax(false);
    cinemaUiLayer.hidden = false;
    requestAnimationFrame(() => fs.measure());

    const eng = await ensureWebGLEngine();
    const ok = await eng.startMovie(startAtSec, { deterministic });
    if (!ok) activateCssFallback();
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

    // Synchronous user gesture call required by iOS audio policy
    audio.play().catch(() => {});
    requestWakeLock();
    if (videoEl) videoEl.load();

    padlockIconWrap?.classList.add("is-unlocked");
    waxCard?.classList.add("is-opening");

    window.setTimeout(async () => {
      screenEnvelope.classList.add("is-leaving");
      await startFullMovieFlow(0);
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

    // Wrong code: gentle shake & increment counter; after 3 failures reveal "09/09"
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
    btnOpenEnvelope.hidden = true;
    if (passcodePanel) {
      passcodePanel.hidden = false;
      passcodeInput?.focus();
    }
    if (isLiteQueryEnabled()) {
      ensureStoryCss();
    } else {
      ensureWebGLEngine().then((eng) => eng?.preloadAll());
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

  document.addEventListener("pointerdown", (e) => {
    if (screenEnvelope.hidden && !e.target.closest("#corner-controls")) {
      revealControlsTemporarily();
      if (activeStageView === "frame") engine?.pauseFrameMode10s();
    }
  });

  btnReplay?.addEventListener("click", async (e) => {
    e.stopPropagation();
    inFallbackMode = isLiteQueryEnabled();
    if (webglCanvas && !inFallbackMode) webglCanvas.style.display = "block";
    cssFallbackStage.hidden = true;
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
      audio.ensureResume();
    }
  });

  window.addEventListener("pagehide", () => {
    clearInterval(fallbackTimer);
    clearInterval(letterTimer);
    clearTimeout(letterAutoAdvanceTimer);
  });

  window.__CINEMA_APP__ = {
    getState: () => ({
      activeStageView,
      engine: engine?.getState(),
      fps: engine?.getFpsReport(),
      inFallbackMode,
      audioPlaying: audio.isPlaying(),
      audioTime: audio.getCurrentTime(),
      controlsHidden: cornerControls?.hidden,
    }),
    jumpToMovieSec: (sec) => {
      screenEnvelope.hidden = true;
      cinemaUiLayer.hidden = false;
      hideAllInteractiveModals();
      return startFullMovieFlow(sec, { deterministic: true });
    },
    jumpToLetter: () => {
      screenEnvelope.hidden = true;
      cinemaUiLayer.hidden = false;
      openLetterStage();
    },
    jumpToFinale: () => {
      screenEnvelope.hidden = true;
      cinemaUiLayer.hidden = false;
      hideAllInteractiveModals();
      return ensureWebGLEngine().then((eng) => eng.startFinaleOnly({ deterministicSec: 2.5 }));
    },
    jumpToCoupons: () => {
      screenEnvelope.hidden = true;
      cinemaUiLayer.hidden = false;
      openCouponsStage();
    },
    jumpToNext100: () => {
      screenEnvelope.hidden = true;
      cinemaUiLayer.hidden = false;
      openNext100Stage();
    },
    jumpToFrameMode: (opts) => {
      screenEnvelope.hidden = true;
      cinemaUiLayer.hidden = false;
      hideAllInteractiveModals();
      if (frameLiveDay) frameLiveDay.hidden = false;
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
