import { ALL_PHOTOS, VIDEO_CLIP, getPhoto } from "./config.js";
import { COUPONS_META, LOVE_COUPONS } from "./content/coupons.js";
import { NEXT_100_ITEMS, NEXT_100_META } from "./content/next100.js";
import { generateMemoryPoster1080x1920 } from "./posterGen.js";
import { STORY_SCREENS } from "./storyData.js";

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
  let cleanupCurrentScreen = null;
  let tapInterceptAdvance = null;

  let currentIdx = 0;
  let running = false;
  let pointerDownX = 0;
  let pointerDownY = 0;
  let pointerDownAt = 0;

  let screenDurationMs = null;
  let screenElapsedMs = 0;
  let progressRaf = 0;
  let lastFrameMs = 0;
  let highestDay = 1;
  let cachedPoster = null;

  function clearAllTimers() {
    while (timers.length) clearTimeout(timers.pop());
    while (intervals.length) clearInterval(intervals.pop());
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

  function addTimer(fn, ms) {
    const id = window.setTimeout(fn, ms);
    timers.push(id);
    return id;
  }

  function addInterval(fn, ms) {
    const id = window.setInterval(fn, ms);
    intervals.push(id);
    return id;
  }

  function preloadUpcoming(idx) {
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

  // Build static Story Chrome (NO hold-to-pause hint bar!)
  stageRoot.innerHTML = `
    <div class="story-shell theme-noir" id="story-shell">
      <div class="story-bg-glow" aria-hidden="true"></div>
      <div class="story-flash-overlay" id="story-flash-overlay" aria-hidden="true"></div>

      <header class="story-topbar" id="story-topbar">
        <div
          class="story-progress-bars"
          id="story-progress-bars"
          style="grid-template-columns: repeat(${STORY_SCREENS.length}, 1fr);"
        >
          ${STORY_SCREENS.map(
            (_, i) => `
            <div class="story-seg" data-seg="${i}">
              <div class="story-seg-fill" id="story-seg-fill-${i}"></div>
            </div>`
          ).join("")}
        </div>
        <div class="story-head-row">
          <div class="story-chapter-pill">
            <span class="story-ch-zh" id="story-ch-zh"></span>
            <span class="story-ch-vi" id="story-ch-vi"></span>
          </div>
          <div class="story-head-actions">
            <button type="button" class="story-audio-btn" id="story-audio-btn" aria-label="Bật/Tắt nhạc">🔊</button>
          </div>
        </div>
      </header>

      <main class="story-viewport" id="story-viewport"></main>

      <footer class="story-footer" id="story-footer">
        <span class="story-day-badge" id="story-day-badge">第 1 天 · Ngày 1</span>
      </footer>
    </div>
  `;

  const shellEl = stageRoot.querySelector("#story-shell");
  const flashOverlay = stageRoot.querySelector("#story-flash-overlay");
  const viewportEl = stageRoot.querySelector("#story-viewport");
  const chZhEl = stageRoot.querySelector("#story-ch-zh");
  const chViEl = stageRoot.querySelector("#story-ch-vi");
  const dayBadgeEl = stageRoot.querySelector("#story-day-badge");
  const audioBtnEl = stageRoot.querySelector("#story-audio-btn");
  const segFills = STORY_SCREENS.map((_, i) => stageRoot.querySelector(`#story-seg-fill-${i}`));

  function syncAudioIcon() {
    if (audioBtnEl) audioBtnEl.textContent = audio.isMuted() ? "🔇" : "🔊";
  }

  audioBtnEl?.addEventListener("click", async (e) => {
    e.stopPropagation();
    await audio.toggle();
    syncAudioIcon();
  });
  audio.onChange(syncAudioIcon);

  function setDayBadge(n) {
    const val = Math.min(100, Math.max(highestDay, Math.round(n)));
    highestDay = val;
    if (dayBadgeEl) dayBadgeEl.textContent = `第 ${val} 天 · Ngày ${val}`;
  }

  function syncSegmentBars(activeIdx, activeFrac = 0) {
    segFills.forEach((el, i) => {
      if (!el) return;
      if (i < activeIdx) {
        el.style.transform = "scaleX(1)";
      } else if (i === activeIdx) {
        el.style.transform = `scaleX(${Math.max(0.02, Math.min(1, activeFrac)).toFixed(4)})`;
      } else {
        el.style.transform = "scaleX(0)";
      }
    });
  }

  function triggerWhiteFlash(intensity = 0.72, durationMs = 220) {
    if (!flashOverlay) return;
    flashOverlay.style.transition = "none";
    flashOverlay.style.opacity = String(intensity);
    void flashOverlay.offsetWidth;
    flashOverlay.style.transition = `opacity ${durationMs}ms ease-out`;
    flashOverlay.style.opacity = "0";
  }

  // Simple Left = Back, Right = Next (with Letter tap-to-complete support)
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
          // Consumed first tap to finish typing/fading the current letter sentence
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
    const dt = Math.min(80, Math.max(0, now - lastFrameMs));
    lastFrameMs = now;

    if (document.visibilityState === "visible") {
      screenElapsedMs += dt;
      const frac = Math.min(1, screenElapsedMs / screenDurationMs);
      syncSegmentBars(currentIdx, frac);
      const scr = STORY_SCREENS[currentIdx];
      if (scr) {
        const dayInterp = scr.dayStart + (scr.dayEnd - scr.dayStart) * frac;
        setDayBadge(dayInterp);
      }
      if (screenElapsedMs >= screenDurationMs) {
        nextScreen();
        return;
      }
    }
    progressRaf = requestAnimationFrame(tickTimedLoop);
  }

  function renderPhotoImg(photo, cls = "story-cover-img", altOverride = "") {
    if (!photo) return "";
    return `<img class="${cls}" src="${photo.fullSrc}" alt="${altOverride || photo.titleVi}" style="object-position:${photo.objectPosition || "50% 45%"};" />`;
  }

  function renderScreenContent(scr) {
    // 1. Day 1 + subtle 3s onboarding tap hint
    if (scr.id === "day1") {
      const p23 = getPhoto("p23");
      viewportEl.innerHTML = `
        <div class="scr-stage scr-day1 ${scr.transition}">
          <div class="day1-noir" id="day1-noir">
            <div class="day1-heart" aria-hidden="true">❤</div>
            <p class="day1-typewriter" id="day1-typewriter"></p>
          </div>
          <div class="day1-photo-wrap" id="day1-photo-wrap" hidden>
            ${renderPhotoImg(p23, "story-fullbleed-img ken-burns-slow")}
            <div class="story-scrim-bottom"></div>
            <div class="day1-sparkles" aria-hidden="true"></div>
            <div class="story-editorial-cap">
              <span class="story-tag-pill">2026.09.09 → 2026.09.17</span>
              <h2 class="cap-zh-xl">我們在一起的第一天</h2>
              <p class="cap-vi-md">${p23.titleVi} · Ngày đầu tiên bên nhau</p>
            </div>
          </div>
          <div class="day1-tap-hint" id="day1-tap-hint">點右邊下一頁 · Chạm bên phải để sang trang ›</div>
        </div>
      `;
      const twEl = viewportEl.querySelector("#day1-typewriter");
      const noirEl = viewportEl.querySelector("#day1-noir");
      const photoWrap = viewportEl.querySelector("#day1-photo-wrap");
      const tapHint = viewportEl.querySelector("#day1-tap-hint");
      const dateStr = "2026.09.09";
      let ci = 0;
      const iv = addInterval(() => {
        ci++;
        if (twEl) twEl.textContent = dateStr.slice(0, ci);
        if (ci >= dateStr.length) clearInterval(iv);
      }, 115);

      addTimer(() => {
        if (noirEl) noirEl.classList.add("is-fading");
        if (photoWrap) {
          photoWrap.hidden = false;
          photoWrap.classList.add("is-active");
        }
        audio.playSfx("spark");
      }, 1500);

      // Show single right-tap hint only on Screen 1 for 3s then hide permanently
      addTimer(() => {
        if (tapHint) tapHint.classList.add("is-fading-out");
        addTimer(() => {
          if (tapHint) tapHint.hidden = true;
        }, 400);
      }, 3000);
      return;
    }

    // 2. Sep Beach (Split Screen Top/Bottom)
    if (scr.id === "sep_beach") {
      const p11 = getPhoto("p11");
      const p13 = getPhoto("p13");
      viewportEl.innerHTML = `
        <div class="scr-stage scr-sep-beach ${scr.transition}">
          <div class="beach-split">
            <div class="split-half split-top">
              ${renderPhotoImg(p11, "story-cover-img")}
              <div class="split-label">
                <span>${p11.titleZh}</span>
                <small>${p11.displayDate} · ${p11.titleVi}</small>
              </div>
            </div>
            <div class="split-half split-bot">
              ${renderPhotoImg(p13, "story-cover-img")}
              <div class="split-label">
                <span>${p13.titleZh}</span>
                <small>${p13.displayDate} · ${p13.titleVi}</small>
              </div>
            </div>
          </div>
        </div>
      `;
      return;
    }

    // 3. Sep Hug Fullscreen (09.25 p12 — Quiz deleted, auto runs smoothly)
    if (scr.id === "sep_hug") {
      const p12 = getPhoto("p12");
      viewportEl.innerHTML = `
        <div class="scr-stage scr-sep-hug ${scr.transition}">
          ${renderPhotoImg(p12, "story-fullbleed-img ken-burns-slow")}
          <div class="story-scrim-bottom"></div>
          <div class="story-editorial-cap">
            <span class="story-tag-pill">${p12.displayDate}</span>
            <h2 class="cap-zh-xl">${p12.titleZh}</h2>
            <p class="cap-vi-md">${p12.titleVi}</p>
          </div>
        </div>
      `;
      return;
    }

    // 4. Oct Sunset + Red Lighthouse Auto Half-Heart (4 photos x 3.5s each >= 3.5s)
    if (scr.id === "oct_sunset") {
      const p17 = getPhoto("p17");
      const p18 = getPhoto("p18");
      const p20 = getPhoto("p20");
      const p26 = getPhoto("p26");
      const seq = [
        { photo: p17, isLighthouseHeart: false },
        { photo: p18, isLighthouseHeart: false },
        { photo: p20, isLighthouseHeart: false },
        { photo: p26, isLighthouseHeart: true },
      ].filter((x) => x.photo);

      viewportEl.innerHTML = `
        <div class="scr-stage scr-oct-sunset ${scr.transition}">
          <div class="sunset-stack">
            ${seq
              .map(
                ({ photo: p, isLighthouseHeart }, i) => `
              <div class="sunset-slide${i === 0 ? " is-active" : ""}" data-slide="${i}">
                ${renderPhotoImg(p, `story-fullbleed-img ken-burns-slow${isLighthouseHeart ? " half-heart-bg is-auto-lit" : ""}`)}
                <div class="story-scrim-bottom"></div>
                ${
                  isLighthouseHeart
                    ? `
                  <div class="auto-heart-overlay" id="auto-heart-overlay">
                    <svg class="half-heart-svg" id="auto-heart-svg" viewBox="0 0 180 170" aria-hidden="true">
                      <path
                        class="heart-left-half"
                        d="M90 148 C48 116 20 86 20 56 C20 31 40 16 61 16 C75 16 84 24 90 34"
                        fill="none"
                        stroke="#ffe2b8"
                        stroke-width="6"
                        stroke-linecap="round"
                      />
                      <path
                        class="heart-right-draw"
                        d="M90 34 C96 24 105 16 119 16 C140 16 160 31 160 56 C160 86 132 116 90 148"
                        fill="none"
                        stroke="#ff8fab"
                        stroke-width="6.5"
                        stroke-linecap="round"
                      />
                    </svg>
                  </div>`
                    : ""
                }
                <div class="kinetic-lyric-box">
                  <span class="story-tag-pill">${p.displayDate}</span>
                  <h2 class="lyric-zh">${p.titleZh}</h2>
                  <p class="lyric-vi">${p.titleVi}</p>
                </div>
              </div>`
              )
              .join("")}
          </div>
        </div>
      `;

      const slides = Array.from(viewportEl.querySelectorAll(".sunset-slide"));
      const heartSvg = viewportEl.querySelector("#auto-heart-svg");
      let cur = 0;
      const iv = addInterval(() => {
        const target = Math.min(seq.length - 1, Math.floor((screenElapsedMs / scr.durationMs) * seq.length));
        if (target !== cur) {
          cur = target;
          slides.forEach((el, i) => el.classList.toggle("is-active", i === cur));
          if (seq[cur]?.isLighthouseHeart && heartSvg) {
            addTimer(() => heartSvg.classList.add("is-completed"), 450);
          }
        }
      }, 150);
      cleanupCurrentScreen = () => clearInterval(iv);
      return;
    }

    // 5. Nov Photobooth "人生四格" (Auto-drop 4 cuts)
    if (scr.id === "nov_photobooth") {
      const stripPhotos = [getPhoto("p05"), getPhoto("p06"), getPhoto("p08"), getPhoto("p09")].filter(Boolean);
      const emojis = ["🥒", "😂", "✨", "🥰"];
      viewportEl.innerHTML = `
        <div class="scr-stage scr-photobooth ${scr.transition}">
          <div class="photobooth-strip" id="photobooth-strip">
            <div class="booth-header">人生四格 · 11.10 · 光達 ❤ 美蘭</div>
            <div class="booth-frames">
              ${stripPhotos
                .map(
                  (p, i) => `
                <div class="booth-frame" data-bframe="${i}">
                  ${renderPhotoImg(p, "story-cover-img")}
                  <span class="booth-sticker">${emojis[i]}</span>
                  <span class="booth-label">${p.titleVi}</span>
                </div>`
                )
                .join("")}
            </div>
          </div>
          <div class="booth-footer-cap">
            <h2 class="cap-zh-md">屬於我們的搞怪貼紙日常</h2>
            <p class="cap-vi-sm">Mặt nạ dưa leo · Sticker · Filter mắt to · Kề má má lúm</p>
          </div>
        </div>
      `;
      const frames = Array.from(viewportEl.querySelectorAll(".booth-frame"));
      let revealed = -1;
      const revealFrame = (idx) => {
        if (idx <= revealed || idx >= frames.length) return;
        revealed = idx;
        frames[idx].classList.add("is-dropped");
        triggerWhiteFlash(0.55, 160);
        audio.playSfx("shutter");
      };
      revealFrame(0);
      const iv = addInterval(() => {
        const target = Math.min(frames.length - 1, Math.floor(screenElapsedMs / 950));
        revealFrame(target);
      }, 120);
      cleanupCurrentScreen = () => clearInterval(iv);
      return;
    }

    // 6. Meal Video v01 inside Rounded Phone Frame
    if (scr.id === "meal_video") {
      viewportEl.innerHTML = `
        <div class="scr-stage scr-video-phone ${scr.transition}">
          <div class="phone-bezel-frame">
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
          </div>
          <div class="story-editorial-cap center-cap">
            <span class="story-tag-pill">2026.11.19 · NGÀY 71</span>
            <h2 class="cap-zh-lg">一起吃飯的日常</h2>
            <p class="cap-vi-md">Những bữa cơm bên nhau · Bình yên chẳng cần đi đâu xa</p>
          </div>
        </div>
      `;
      const vid = viewportEl.querySelector("#story-v01-video");
      if (vid) {
        vid.muted = true;
        vid.playsInline = true;
        vid.play().catch(() => {});
      }
      return;
    }

    // 7. Tamsui Mountain 11.20 -> Gentle Fade to Already-Developed Polaroid 11.28 (NO rub, NO shake)
    if (scr.id === "tamsui_mountain") {
      const p22 = getPhoto("p22");
      const p07 = getPhoto("p07");
      const quoteZh = "千山萬水不如眼前你溫柔一望";
      viewportEl.innerHTML = `
        <div class="scr-stage scr-mountain ${scr.transition}">
          <div class="mountain-phase" id="mountain-phase">
            ${renderPhotoImg(p22, "story-fullbleed-img ken-burns-slow")}
            <div class="story-scrim-top"></div>
            <div class="mountain-quote-wrap">
              <h2 class="mountain-quote-zh" id="mountain-quote-zh"></h2>
              <p class="mountain-quote-vi">${p22.displayDate} · Nhìn nhau thật dịu giữa gió núi Đạm Thủy</p>
            </div>
          </div>

          <div class="developed-polaroid-phase" id="developed-polaroid-phase" hidden>
            <div class="rub-polaroid-card is-auto-developed">
              <div class="rub-photo-frame">
                ${renderPhotoImg(p07, "story-cover-img")}
              </div>
              <div class="rub-chin">
                <span class="rub-chin-date">${p07.displayDate}</span>
                <span class="rub-chin-cap">${p07.titleZh} · ${p07.titleVi}</span>
              </div>
            </div>
          </div>
        </div>
      `;

      const qEl = viewportEl.querySelector("#mountain-quote-zh");
      const mountainPhase = viewportEl.querySelector("#mountain-phase");
      const polaroidPhase = viewportEl.querySelector("#developed-polaroid-phase");
      const chars = Array.from(quoteZh);
      let ci = 0;
      const charIv = addInterval(() => {
        ci++;
        if (qEl) qEl.textContent = chars.slice(0, ci).join("");
        if (ci >= chars.length) clearInterval(charIv);
      }, 75);

      let swapped = false;
      const swapIv = addInterval(() => {
        if (!swapped && screenElapsedMs >= 4000) {
          swapped = true;
          if (mountainPhase) mountainPhase.classList.add("is-fading-out");
          if (polaroidPhase) polaroidPhase.hidden = false;
          triggerWhiteFlash(0.32, 220);
        }
      }, 120);

      cleanupCurrentScreen = () => {
        clearInterval(charIv);
        clearInterval(swapIv);
      };
      return;
    }

    // 8. Climax 100: Heart Collage -> 100 + Auto Sky Lanterns + Auto Big "光達 ❤ 美蘭" Lantern at 2s
    if (scr.id === "climax_100") {
      const useWebGL = !isLiteMode && typeof onShowClimaxWebGL === "function";
      viewportEl.innerHTML = `
        <div class="scr-stage scr-climax-100 ${scr.transition}">
          ${
            useWebGL
              ? `<div class="climax-webgl-spacer" aria-hidden="true"></div>`
              : `<div class="lite-heart-stage" id="lite-heart-stage">
                  <div class="lite-heart-grid">
                    ${ALL_PHOTOS.slice(0, 24)
                      .map((p) => `<img src="${p.thumbSrc}" alt="" style="object-position:${p.objectPosition || "center"};" />`)
                      .join("")}
                  </div>
                </div>`
          }
          <div class="climax-sky-lantern-layer" id="personal-lantern-layer"></div>
          <div class="climax-center-counter" id="climax-center-counter">
            <svg class="climax-100-svg" width="180" height="72" viewBox="0 0 320 128" aria-label="100">
              <path class="c100-path" d="M 60 44 C 70 36 80 26 86 19 C 83 48 80 78 76 110" fill="none" stroke="#ffe2b8" stroke-width="7.2" stroke-linecap="round" pathLength="100" />
              <path class="c100-path" d="M 152 24 C 122 28 108 62 114 90 C 120 112 148 118 168 102 C 186 86 186 44 166 28 C 158 22 149 25 144 33" fill="none" stroke="#ffe2b8" stroke-width="6.8" stroke-linecap="round" pathLength="100" />
              <path class="c100-path" d="M 238 22 C 208 28 198 64 206 92 C 214 114 244 116 262 98 C 278 80 276 40 254 26 C 246 21 236 25 232 33" fill="none" stroke="#ffe2b8" stroke-width="6.8" stroke-linecap="round" pathLength="100" />
            </svg>
            <div class="climax-num-line" id="climax-num-line">第 95 天 · Ngày 95</div>
            <p class="climax-sub-bilingual">100 天快樂 · Kỷ niệm 100 ngày yêu nhau</p>
          </div>
        </div>
      `;

      if (useWebGL) onShowClimaxWebGL();
      const numEl = viewportEl.querySelector("#climax-num-line");
      const layer = viewportEl.querySelector("#personal-lantern-layer");

      let dayVal = 95;
      setDayBadge(95);
      const countIv = addInterval(() => {
        if (dayVal < 100) {
          dayVal++;
          if (numEl) numEl.textContent = `第 ${dayVal} 天 · Ngày ${dayVal}`;
          setDayBadge(dayVal);
          if (dayVal === 100) {
            viewportEl.querySelector("#climax-center-counter")?.classList.add("is-100");
            clearInterval(countIv);
          }
        }
      }, 280);

      // Auto-release big sky lantern "光達 ❤ 美蘭" at t = 2.0s (no hold needed)
      addTimer(() => {
        if (!running || STORY_SCREENS[currentIdx]?.id !== "climax_100") return;
        audio.playSfx("spark");
        if (layer) {
          const lantern = document.createElement("div");
          lantern.className = "personal-sky-lantern";
          lantern.innerHTML = `<span>光達 ❤ 美蘭</span>`;
          layer.appendChild(lantern);
        }
      }, 2000);

      cleanupCurrentScreen = () => {
        clearInterval(countIv);
        if (useWebGL) onHideClimaxWebGL?.();
      };
      return;
    }

    // 9..15. Slow, Unhurried Sentence-by-Sentence Letter (110ms/char -> 0.8s VI fade -> >=3s+0.3s*N hold)
    if (scr.kind === "letter_sentence") {
      const { sentence, sentenceIndex, totalSentences } = scr;
      const bgPhoto = getPhoto(sentence.bgId);
      const zhChars = Array.from(sentence.zh);
      const holdDurationMs = Math.min(12000, 3000 + 300 * zhChars.length);

      viewportEl.innerHTML = `
        <div class="scr-stage scr-letter-kinetic ${scr.transition}" data-letter-phase="typing">
          <div class="letter-blur-bgs">
            <img class="letter-blur-img is-active" src="${bgPhoto?.fullSrc || ""}" alt="" />
          </div>
          <div class="letter-dark-scrim" aria-hidden="true"></div>
          <div class="kinetic-letter-stage" id="kinetic-letter-stage">
            <span class="letter-step-pill">${sentenceIndex + 1} / ${totalSentences}</span>
            <p class="kletter-zh-slow" id="kletter-zh-slow"></p>
            <p class="kletter-vi-slow" id="kletter-vi-slow">${sentence.vi}</p>
          </div>
        </div>
      `;

      const stageEl = viewportEl.querySelector(".scr-letter-kinetic");
      const zhEl = viewportEl.querySelector("#kletter-zh-slow");
      const viEl = viewportEl.querySelector("#kletter-vi-slow");

      let phase = "typing"; // "typing" -> "fading_vi" -> "holding" -> "done"
      let zhIdx = 0;
      let typeIv = 0;
      let fadeTimer = 0;
      let holdStartMs = 0;
      let holdRaf = 0;

      const enterHoldPhase = () => {
        if (phase === "holding" || phase === "done") return;
        phase = "holding";
        if (stageEl) stageEl.dataset.letterPhase = "holding";
        holdStartMs = performance.now();

        const stepHold = (now) => {
          if (!running || phase !== "holding") return;
          if (document.visibilityState !== "visible") {
            holdStartMs = now - Math.min(holdDurationMs, now - holdStartMs);
            holdRaf = requestAnimationFrame(stepHold);
            return;
          }
          const elapsed = now - holdStartMs;
          const holdFrac = Math.min(1, elapsed / holdDurationMs);
          syncSegmentBars(currentIdx, 0.55 + 0.45 * holdFrac);
          if (elapsed >= holdDurationMs) {
            phase = "done";
            nextScreen();
            return;
          }
          holdRaf = requestAnimationFrame(stepHold);
        };
        holdRaf = requestAnimationFrame(stepHold);
      };

      const startViFade = () => {
        if (phase === "fading_vi" || phase === "holding" || phase === "done") return;
        phase = "fading_vi";
        if (stageEl) stageEl.dataset.letterPhase = "fading_vi";
        syncSegmentBars(currentIdx, 0.52);
        if (viEl) viEl.classList.add("is-visible");
        fadeTimer = window.setTimeout(() => {
          enterHoldPhase();
        }, 800);
      };

      const revealSentenceImmediately = () => {
        clearInterval(typeIv);
        clearTimeout(fadeTimer);
        if (zhEl) zhEl.textContent = sentence.zh;
        if (viEl) {
          viEl.style.transition = "none";
          viEl.classList.add("is-visible");
        }
        syncSegmentBars(currentIdx, 0.55);
        enterHoldPhase();
      };

      // Tap once while typing/fading completes the sentence immediately without skipping!
      tapInterceptAdvance = () => {
        if (phase === "typing" || phase === "fading_vi") {
          revealSentenceImmediately();
          return true;
        }
        return false;
      };

      // Phase 1: Reveal Chinese character-by-character at 110ms/char
      typeIv = window.setInterval(() => {
        if (!running) {
          clearInterval(typeIv);
          return;
        }
        zhIdx++;
        if (zhEl) zhEl.textContent = zhChars.slice(0, zhIdx).join("");
        syncSegmentBars(currentIdx, 0.04 + 0.45 * (zhIdx / zhChars.length));
        if (zhIdx >= zhChars.length) {
          clearInterval(typeIv);
          startViFade();
        }
      }, 110);

      cleanupCurrentScreen = () => {
        clearInterval(typeIv);
        clearTimeout(fadeTimer);
        if (holdRaf) cancelAnimationFrame(holdRaf);
      };
      return;
    }

    // 16. 我愛你 (Fullscreen p18 Sunset Hug + Brush Calligraphy + Beating Heart)
    if (scr.id === "love_you") {
      const p18 = getPhoto("p18");
      viewportEl.innerHTML = `
        <div class="scr-stage scr-love-you ${scr.transition}">
          ${renderPhotoImg(p18, "story-fullbleed-img ken-burns-slow")}
          <div class="story-scrim-bottom"></div>
          <div class="love-you-center">
            <svg class="love-you-svg" width="270" height="72" viewBox="0 0 300 72" aria-label="我愛你">
              <text
                class="love-you-stroke"
                x="150"
                y="38"
                text-anchor="middle"
                dominant-baseline="central"
                fill="#ffe2b8"
                stroke="#f4b6c2"
                stroke-width="1.5"
                font-family="'Noto Serif TC', 'PingFang TC', Georgia, serif"
                font-weight="600"
                font-size="52"
                letter-spacing="12"
              >我愛你</text>
            </svg>
            <p class="love-you-vi">Anh yêu em · Mãi bên nhau như ngày đầu</p>
            <div class="love-you-heart" aria-hidden="true">❤</div>
          </div>
        </div>
      `;
      return;
    }

    // 17. Finale Screen: 我愛你 + Poster 1080x1920 + Replay + 2 Optional Bottom-Sheet Drawers
    if (scr.id === "finale_save") {
      viewportEl.innerHTML = `
        <div class="scr-stage scr-finale-save ${scr.transition}">
          <div class="finale-love-banner">
            <span class="finale-love-zh">我愛你</span>
            <span class="finale-love-vi">Quang Đạt ❤ Mỹ Lan · 100 ngày kỷ niệm</span>
          </div>

          <div class="poster-preview-wrap">
            <img id="poster-preview-img" class="poster-preview-img" alt="Poster 100 ngày kỷ niệm Quang Đạt và Mỹ Lan" />
          </div>

          <div class="finale-actions-dock interactive-zone">
            <button type="button" class="btn-save-poster" id="btn-save-poster">📸 Lưu ảnh kỷ niệm · 保存紀念圖</button>
            <div class="finale-secondary-row">
              <button type="button" class="btn-finale-sec" id="btn-story-replay">↺ 再看一次</button>
              <button type="button" class="btn-finale-sec" id="btn-open-coupons">🎟 兌換券 · Phiếu đổi quà</button>
              <button type="button" class="btn-finale-sec" id="btn-open-next100">📝 下一個100天 · 100 ngày tới</button>
            </div>
          </div>

          <!-- Optional Slide-Up Sheet Backdrop & Drawer -->
          <div class="finale-sheet-backdrop interactive-zone" id="finale-sheet-backdrop" hidden></div>
          <div class="finale-sheet-panel interactive-zone" id="finale-sheet-panel" hidden>
            <div class="sheet-drag-pill" aria-hidden="true"></div>
            <button type="button" class="sheet-close-btn" id="btn-close-sheet" aria-label="Đóng">✕</button>
            <div class="sheet-body" id="finale-sheet-body"></div>
          </div>
        </div>
      `;

      const previewImg = viewportEl.querySelector("#poster-preview-img");
      const saveBtn = viewportEl.querySelector("#btn-save-poster");
      const sheetBackdrop = viewportEl.querySelector("#finale-sheet-backdrop");
      const sheetPanel = viewportEl.querySelector("#finale-sheet-panel");
      const sheetBody = viewportEl.querySelector("#finale-sheet-body");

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

      viewportEl.querySelector("#btn-open-coupons")?.addEventListener("click", (e) => {
        e.stopPropagation();
        openSheet("coupons");
      });
      viewportEl.querySelector("#btn-open-next100")?.addEventListener("click", (e) => {
        e.stopPropagation();
        openSheet("next100");
      });
      viewportEl.querySelector("#btn-close-sheet")?.addEventListener("click", (e) => {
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

      viewportEl.querySelector("#btn-story-replay")?.addEventListener("click", async (e) => {
        e.stopPropagation();
        highestDay = 1;
        await audio.restartFromBeginning();
        goToScreen(0);
      });
    }
  }

  function goToScreen(idx) {
    if (idx < 0) idx = 0;
    if (idx >= STORY_SCREENS.length) idx = STORY_SCREENS.length - 1;

    clearAllTimers();
    currentIdx = idx;
    const scr = STORY_SCREENS[idx];
    preloadUpcoming(idx);

    shellEl.className = `story-shell ${scr.theme}`;
    if (chZhEl) chZhEl.textContent = scr.chapterZh;
    if (chViEl) chViEl.textContent = scr.chapterVi;

    // Duck music softly to 70% during the 7-screen letter, full 100% otherwise
    if (scr.kind === "letter_sentence") {
      audio.setDuckGain(0.7, 450);
    } else {
      audio.setDuckGain(1.0, 450);
    }

    setDayBadge(scr.dayStart);
    screenDurationMs = scr.durationMs;
    screenElapsedMs = 0;
    lastFrameMs = performance.now();
    syncSegmentBars(idx, scr.kind === "letter_sentence" ? 0.04 : scr.durationMs === null ? 1 : 0.02);

    renderScreenContent(scr);
    syncAudioIcon();

    if (screenDurationMs !== null) {
      progressRaf = requestAnimationFrame(tickTimedLoop);
    }
  }

  const nextScreen = () => goToScreen(currentIdx + 1);
  const prevScreen = () => goToScreen(Math.max(0, currentIdx - 1));

  function start(startIdx = 0) {
    running = true;
    highestDay = 1;
    goToScreen(startIdx);
  }

  function stop() {
    running = false;
    clearAllTimers();
  }

  return {
    start,
    stop,
    goToScreen,
    nextScreen,
    prevScreen,
    getPoster: async () => {
      if (!cachedPoster) cachedPoster = await generateMemoryPoster1080x1920();
      return cachedPoster;
    },
    getState: () => ({
      running,
      currentIdx,
      totalScreens: STORY_SCREENS.length,
      screenId: STORY_SCREENS[currentIdx]?.id,
      highestDay,
      isLiteMode,
    }),
  };
}
