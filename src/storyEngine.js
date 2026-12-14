import { ALL_PHOTOS, PHOTO_COPY, VIDEO_CLIP, getPhoto } from "./config.js";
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

function spawnConfetti(container) {
  const colors = ["#ffe2b8", "#f4b6c2", "#7cd4ff", "#ffd166", "#ffffff"];
  for (let i = 0; i < 28; i++) {
    const dot = document.createElement("span");
    dot.className = "quiz-confetti-dot";
    dot.style.left = `${15 + Math.random() * 70}%`;
    dot.style.background = colors[i % colors.length];
    dot.style.setProperty("--cx", `${Math.round((Math.random() - 0.5) * 180)}px`);
    dot.style.setProperty("--cy", `${Math.round(-120 - Math.random() * 140)}px`);
    dot.style.animationDelay = `${Math.random() * 120}ms`;
    container.appendChild(dot);
    window.setTimeout(() => dot.remove(), 1100);
  }
}

export function initStoryExperience({
  stageRoot,
  audio,
  isLiteMode = false,
  onShowClimaxWebGL,
  onHideClimaxWebGL,
  onEnterDigitalFrame,
}) {
  const preloadedSet = new Set();
  const timers = [];
  const intervals = [];
  let cleanupCurrentScreen = null;

  let currentIdx = 0;
  let running = false;
  let pausedByHold = false;
  let holdTimer = 0;
  let pointerDownX = 0;
  let pointerDownY = 0;
  let pointerDownAt = 0;
  let didHold = false;

  // Timed progress loop state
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

  // Build static Story Chrome once
  stageRoot.innerHTML = `
    <div class="story-shell theme-noir" id="story-shell">
      <div class="story-bg-glow" aria-hidden="true"></div>
      <div class="story-flash-overlay" id="story-flash-overlay" aria-hidden="true"></div>

      <header class="story-topbar" id="story-topbar">
        <div class="story-progress-bars" id="story-progress-bars">
          ${STORY_SCREENS.map(
            (s, i) => `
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
            <span class="story-pause-tag" id="story-pause-tag" hidden>❚❚ Tạm dừng</span>
            <button type="button" class="story-audio-btn" id="story-audio-btn" aria-label="Bật/Tắt nhạc">🔊</button>
          </div>
        </div>
      </header>

      <main class="story-viewport" id="story-viewport"></main>

      <footer class="story-footer" id="story-footer">
        <span class="story-nav-hint" id="story-nav-hint">‹ Quay lại · Giữ tạm dừng · Chạm phải tiếp ›</span>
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
  const pauseTagEl = stageRoot.querySelector("#story-pause-tag");
  const audioBtnEl = stageRoot.querySelector("#story-audio-btn");
  const navHintEl = stageRoot.querySelector("#story-nav-hint");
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

  function triggerWhiteFlash(intensity = 0.85, durationMs = 240) {
    if (!flashOverlay) return;
    flashOverlay.style.transition = "none";
    flashOverlay.style.opacity = String(intensity);
    void flashOverlay.offsetWidth;
    flashOverlay.style.transition = `opacity ${durationMs}ms ease-out`;
    flashOverlay.style.opacity = "0";
  }

  function setHoldPaused(flag) {
    if (pausedByHold === flag) return;
    pausedByHold = flag;
    shellEl.classList.toggle("is-story-paused", flag);
    if (pauseTagEl) pauseTagEl.hidden = !flag;
    // IMPORTANT: Keep music playing at 50% volume while holding finger!
    audio.setDuckGain(flag ? 0.5 : 1.0, 180);
  }

  // Instagram Story Tap Left / Tap Right / Hold-to-Pause
  function bindGestureSurface() {
    const isInteractiveTarget = (el) =>
      Boolean(
        el?.closest(
          "button, a, input, canvas.scratch-canvas, .interactive-zone, .coupon-ticket, .ticket80, .next100-btn, .lantern-launch-btn"
        )
      );

    shellEl.addEventListener("pointerdown", (e) => {
      if (!running || isInteractiveTarget(e.target)) return;
      pointerDownX = e.clientX;
      pointerDownY = e.clientY;
      pointerDownAt = performance.now();
      didHold = false;
      clearTimeout(holdTimer);
      holdTimer = window.setTimeout(() => {
        didHold = true;
        setHoldPaused(true);
      }, 320);
    });

    shellEl.addEventListener("pointerup", (e) => {
      clearTimeout(holdTimer);
      if (didHold) {
        setHoldPaused(false);
        didHold = false;
        return;
      }
      if (!running || isInteractiveTarget(e.target)) return;
      const elapsed = performance.now() - pointerDownAt;
      const dx = Math.abs(e.clientX - pointerDownX);
      const dy = Math.abs(e.clientY - pointerDownY);
      if (elapsed < 360 && dx < 22 && dy < 24) {
        const w = window.innerWidth || 390;
        if (e.clientX < w * 0.36) {
          prevScreen();
        } else {
          nextScreen();
        }
      }
    });

    shellEl.addEventListener("pointercancel", () => {
      clearTimeout(holdTimer);
      if (didHold) {
        setHoldPaused(false);
        didHold = false;
      }
    });
  }
  bindGestureSurface();

  function tickTimedLoop(now) {
    if (!running || screenDurationMs === null) {
      progressRaf = 0;
      return;
    }
    if (!lastFrameMs) lastFrameMs = now;
    const dt = Math.min(80, Math.max(0, now - lastFrameMs));
    lastFrameMs = now;

    if (!pausedByHold && document.visibilityState === "visible") {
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

  /* ===== RENDER INDIVIDUAL 16 STORY SCREENS ===== */
  function renderPhotoImg(photo, cls = "story-cover-img", altOverride = "") {
    if (!photo) return "";
    return `<img class="${cls}" src="${photo.fullSrc}" alt="${altOverride || photo.titleVi}" style="object-position:${photo.objectPosition || "50% 45%"};" />`;
  }

  function renderScreenContent(scr) {
    // 1. Day 1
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
        </div>
      `;
      const twEl = viewportEl.querySelector("#day1-typewriter");
      const noirEl = viewportEl.querySelector("#day1-noir");
      const photoWrap = viewportEl.querySelector("#day1-photo-wrap");
      const dateStr = "2026.09.09";
      let ci = 0;
      const iv = addInterval(() => {
        if (pausedByHold) return;
        ci++;
        if (twEl) twEl.textContent = dateStr.slice(0, ci);
        if (ci >= dateStr.length) clearInterval(iv);
      }, 150);
      addTimer(() => {
        if (noirEl) noirEl.classList.add("is-fading");
        if (photoWrap) {
          photoWrap.hidden = false;
          photoWrap.classList.add("is-active");
        }
        audio.playSfx("spark");
      }, 2100);
      return;
    }

    // 2. Our Numbers (6 x 1.5s beat-popping kinetic slides)
    if (scr.id === "numbers") {
      viewportEl.innerHTML = `
        <div class="scr-stage scr-numbers ${scr.transition}">
          <div class="num-card" id="num-card">
            <div class="num-value" id="num-value">100</div>
            <div class="num-unit-zh" id="num-unit-zh">天</div>
            <div class="num-unit-vi" id="num-unit-vi">100 ngày bên nhau</div>
          </div>
        </div>
      `;
      const cardEl = viewportEl.querySelector("#num-card");
      const valEl = viewportEl.querySelector("#num-value");
      const zhEl = viewportEl.querySelector("#num-unit-zh");
      const viEl = viewportEl.querySelector("#num-unit-vi");
      const metrics = scr.metrics;
      let stepIdx = -1;

      const showStep = (k) => {
        if (k === stepIdx || k >= metrics.length) return;
        stepIdx = k;
        const m = metrics[k];
        if (k > 0) triggerWhiteFlash(0.35, 160);
        cardEl?.classList.remove("is-popping");
        void cardEl?.offsetWidth;
        cardEl?.classList.add("is-popping");
        if (zhEl) zhEl.textContent = m.unitZh || "";
        if (viEl) viEl.textContent = m.unitVi || "";
        if (m.target === null) {
          if (valEl) {
            valEl.className = "num-value is-phrase";
            valEl.textContent = m.textZh;
          }
        } else {
          if (valEl) valEl.className = "num-value";
          const startAt = performance.now();
          const animNum = (now) => {
            if (stepIdx !== k || !running) return;
            const p = Math.min(1, (now - startAt) / 680);
            const ease = 1 - Math.pow(1 - p, 3);
            const cur = Math.round(m.target * ease);
            if (valEl) valEl.textContent = cur.toLocaleString("en-US");
            if (p < 1) requestAnimationFrame(animNum);
          };
          requestAnimationFrame(animNum);
        }
      };
      showStep(0);
      const stepIv = addInterval(() => {
        const idx = Math.min(metrics.length - 1, Math.floor(screenElapsedMs / 1500));
        showStep(idx);
      }, 120);
      cleanupCurrentScreen = () => clearInterval(stepIv);
      return;
    }

    // 3. Sep Beach (Split Screen Top/Bottom -> Fullbleed Magazine)
    if (scr.id === "sep_beach") {
      const p11 = getPhoto("p11");
      const p13 = getPhoto("p13");
      const p03 = getPhoto("p03");
      viewportEl.innerHTML = `
        <div class="scr-stage scr-sep-beach ${scr.transition}">
          <div class="beach-split" id="beach-split">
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

          <div class="beach-magazine" id="beach-magazine" hidden>
            ${renderPhotoImg(p03, "story-fullbleed-img ken-burns-slow")}
            <div class="story-scrim-top"></div>
            <div class="magazine-corner">
              <span class="story-tag-pill">09.25 · BIỂN XANH</span>
              <h2 class="magazine-zh">${p03.titleZh}</h2>
              <p class="magazine-vi">${p03.displayDate} · ${p03.titleVi}</p>
            </div>
          </div>
        </div>
      `;
      addTimer(() => {
        triggerWhiteFlash(0.45, 220);
        const sp = viewportEl.querySelector("#beach-split");
        const mag = viewportEl.querySelector("#beach-magazine");
        if (sp) sp.hidden = true;
        if (mag) mag.hidden = false;
      }, 4200);
      return;
    }

    // 4. Mini Quiz (Interactive Wait)
    if (scr.id === "quiz") {
      const p12 = getPhoto("p12");
      viewportEl.innerHTML = `
        <div class="scr-stage scr-quiz ${scr.transition}">
          <div class="quiz-box interactive-zone" id="quiz-box">
            <span class="story-tag-pill">MINI QUIZ · ĐỐ VUI</span>
            <h2 class="quiz-q-zh">我們第一次一起去海邊是幾月？</h2>
            <p class="quiz-q-vi">Lần đầu mình đi biển là tháng mấy?</p>
            <div class="quiz-options" id="quiz-options">
              <button type="button" class="quiz-btn" data-ans="8">8月 · Tháng 8</button>
              <button type="button" class="quiz-btn" data-ans="9">9月 · Tháng 9</button>
              <button type="button" class="quiz-btn" data-ans="10">10月 · Tháng 10</button>
            </div>
            <p class="quiz-feedback" id="quiz-feedback"></p>
          </div>

          <div class="quiz-reward interactive-zone" id="quiz-reward" hidden>
            <div class="reward-card">
              ${renderPhotoImg(p12, "reward-photo")}
              <div class="reward-cap">
                <h3>${p12.titleZh}</h3>
                <p>${p12.displayDate} · ${p12.titleVi}</p>
              </div>
            </div>
            <button type="button" class="btn-story-next" id="btn-quiz-next">繼續 · Tiếp tục →</button>
          </div>
        </div>
      `;
      const quizBox = viewportEl.querySelector("#quiz-box");
      const fbEl = viewportEl.querySelector("#quiz-feedback");
      const rewardEl = viewportEl.querySelector("#quiz-reward");

      viewportEl.querySelectorAll(".quiz-btn").forEach((btn) => {
        btn.addEventListener("click", (e) => {
          e.stopPropagation();
          const ans = btn.dataset.ans;
          if (ans === "9") {
            audio.playSfx("spark");
            spawnConfetti(viewportEl);
            if (fbEl) fbEl.textContent = "對了！就是幸福滿滿的九月 ❤ Đúng rồi!";
            addTimer(() => {
              if (quizBox) quizBox.hidden = true;
              if (rewardEl) rewardEl.hidden = false;
              syncSegmentBars(currentIdx, 1);
            }, 550);
          } else {
            btn.classList.remove("is-wrong");
            void btn.offsetWidth;
            btn.classList.add("is-wrong");
            if (fbEl) fbEl.textContent = "再想想～ · Nghĩ lại chút nữa nhé～";
          }
        });
      });

      viewportEl.querySelector("#btn-quiz-next")?.addEventListener("click", (e) => {
        e.stopPropagation();
        nextScreen();
      });
      return;
    }

    // 5. Oct Sunset (3 Fullscreen Crossfade + Ken Burns + Kinetic Lyrics)
    if (scr.id === "oct_sunset") {
      const seq = [getPhoto("p17"), getPhoto("p18"), getPhoto("p20")].filter(Boolean);
      viewportEl.innerHTML = `
        <div class="scr-stage scr-oct-sunset ${scr.transition}">
          <div class="sunset-stack">
            ${seq
              .map(
                (p, i) => `
              <div class="sunset-slide${i === 0 ? " is-active" : ""}" data-slide="${i}">
                ${renderPhotoImg(p, "story-fullbleed-img ken-burns-slow")}
                <div class="story-scrim-bottom"></div>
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
      let cur = 0;
      const iv = addInterval(() => {
        if (pausedByHold) return;
        const target = Math.min(seq.length - 1, Math.floor((screenElapsedMs / scr.durationMs) * seq.length));
        if (target !== cur) {
          cur = target;
          slides.forEach((el, i) => el.classList.toggle("is-active", i === cur));
        }
      }, 150);
      cleanupCurrentScreen = () => clearInterval(iv);
      return;
    }

    // 6. Half-Heart Red Lighthouse (Interactive Tap to Complete SVG Heart)
    if (scr.id === "half_heart") {
      const p26 = getPhoto("p26");
      viewportEl.innerHTML = `
        <div class="scr-stage scr-half-heart ${scr.transition}">
          ${renderPhotoImg(p26, "story-fullbleed-img half-heart-bg")}
          <div class="story-scrim-bottom"></div>
          <div class="half-heart-interactive interactive-zone" id="half-heart-tap">
            <svg class="half-heart-svg" id="half-heart-svg" viewBox="0 0 180 170" aria-label="Ghép nửa trái tim">
              <!-- Left half (always softly glowing) -->
              <path
                class="heart-left-half"
                d="M90 148 C48 116 20 86 20 56 C20 31 40 16 61 16 C75 16 84 24 90 34"
                fill="none"
                stroke="#ffe2b8"
                stroke-width="6"
                stroke-linecap="round"
              />
              <!-- Dashed guide for missing right half -->
              <path
                class="heart-right-guide"
                d="M90 34 C96 24 105 16 119 16 C140 16 160 31 160 56 C160 86 132 116 90 148"
                fill="none"
                stroke="rgba(244,182,194,0.45)"
                stroke-width="4"
                stroke-dasharray="6 7"
                stroke-linecap="round"
              />
              <!-- Animated completed right half -->
              <path
                id="heart-right-draw"
                class="heart-right-draw"
                d="M90 34 C96 24 105 16 119 16 C140 16 160 31 160 56 C160 86 132 116 90 148"
                fill="none"
                stroke="#ff8fab"
                stroke-width="6.5"
                stroke-linecap="round"
              />
            </svg>
            <p class="half-heart-prompt" id="half-heart-prompt">輕點完成這顆愛心 · Chạm để ghép nốt nửa trái tim</p>
          </div>
          <div class="story-editorial-cap">
            <h2 class="cap-zh-lg">${p26.titleZh}</h2>
            <p class="cap-vi-md">${p26.displayDate} · ${p26.titleVi}</p>
            <button type="button" class="btn-story-next" id="btn-heart-next" hidden>繼續 · Tiếp tục →</button>
          </div>
        </div>
      `;
      const tapZone = viewportEl.querySelector("#half-heart-tap");
      const bgImg = viewportEl.querySelector(".half-heart-bg");
      const svgEl = viewportEl.querySelector("#half-heart-svg");
      const promptEl = viewportEl.querySelector("#half-heart-prompt");
      const nextBtn = viewportEl.querySelector("#btn-heart-next");
      let done = false;

      tapZone?.addEventListener("click", (e) => {
        e.stopPropagation();
        if (done) return;
        done = true;
        svgEl?.classList.add("is-completed");
        bgImg?.classList.add("is-lit");
        audio.playSfx("spark");
        const rect = tapZone.getBoundingClientRect();
        spawnHeartBurst(e.clientX || rect.left + rect.width / 2, e.clientY || rect.top + rect.height / 2, 10);
        if (promptEl) promptEl.textContent = "我們在一起了 ❤ Trái tim đã trọn vẹn!";
        if (nextBtn) nextBtn.hidden = false;
        syncSegmentBars(currentIdx, 1);
      });

      nextBtn?.addEventListener("click", (e) => {
        e.stopPropagation();
        nextScreen();
      });
      return;
    }

    // 7. Nov Photobooth "人生四格" (4 frames drop sequentially w/ shutter flash + emojis)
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
        triggerWhiteFlash(0.62, 170);
        audio.playSfx("shutter");
      };
      revealFrame(0);
      const iv = addInterval(() => {
        if (pausedByHold) return;
        const target = Math.min(frames.length - 1, Math.floor(screenElapsedMs / 1300));
        revealFrame(target);
      }, 150);
      cleanupCurrentScreen = () => clearInterval(iv);
      return;
    }

    // 8. Video v01 inside Rounded Phone Frame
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

    // 9. Tamsui Mountain 11.20 (Fullbleed p22 + Character Reveal)
    if (scr.id === "tamsui_mountain") {
      const p22 = getPhoto("p22");
      const quoteZh = "千山萬水不如眼前你溫柔一望";
      viewportEl.innerHTML = `
        <div class="scr-stage scr-mountain ${scr.transition}">
          ${renderPhotoImg(p22, "story-fullbleed-img ken-burns-slow")}
          <div class="story-scrim-bottom"></div>
          <div class="story-scrim-top"></div>
          <div class="mountain-quote-wrap">
            <h2 class="mountain-quote-zh" id="mountain-quote-zh"></h2>
            <p class="mountain-quote-vi">${p22.displayDate} · Nhìn nhau thật dịu giữa gió núi Đạm Thủy</p>
          </div>
        </div>
      `;
      const qEl = viewportEl.querySelector("#mountain-quote-zh");
      const chars = Array.from(quoteZh);
      let ci = 0;
      const iv = addInterval(() => {
        if (pausedByHold) return;
        ci++;
        if (qEl) qEl.textContent = chars.slice(0, ci).join("");
        if (ci >= chars.length) clearInterval(iv);
      }, 125);
      return;
    }

    // 10. Shake / Rub Polaroid Develop (p07 11.28)
    if (scr.id === "polaroid_rub") {
      const p07 = getPhoto("p07");
      viewportEl.innerHTML = `
        <div class="scr-stage scr-polaroid-rub ${scr.transition}">
          <div class="rub-polaroid-card interactive-zone" id="rub-polaroid-card">
            <div class="rub-photo-frame">
              ${renderPhotoImg(p07, "story-cover-img")}
              <canvas class="scratch-canvas" id="scratch-canvas" width="280" height="320"></canvas>
            </div>
            <div class="rub-chin">
              <span class="rub-chin-date">${p07.displayDate}</span>
              <span class="rub-chin-cap" id="rub-chin-cap">搓一搓或搖晃手機顯影 · Xoa tay hoặc lắc máy để rửa ảnh</span>
            </div>
          </div>
          <div class="rub-actions interactive-zone">
            <button type="button" class="btn-rub-motion" id="btn-enable-shake">📳 Lắc máy · 搖晃顯影</button>
            <button type="button" class="btn-rub-skip" id="btn-rub-skip">跳過 · Bỏ qua</button>
            <button type="button" class="btn-story-next" id="btn-rub-next" hidden>繼續 · Tiếp tục →</button>
          </div>
        </div>
      `;

      const canvas = viewportEl.querySelector("#scratch-canvas");
      const chinCap = viewportEl.querySelector("#rub-chin-cap");
      const shakeBtn = viewportEl.querySelector("#btn-enable-shake");
      const skipBtn = viewportEl.querySelector("#btn-rub-skip");
      const nextBtn = viewportEl.querySelector("#btn-rub-next");
      const ctx = canvas?.getContext("2d", { willReadFrequently: true });
      let developed = false;
      let shakeProgress = 0;
      let scratching = false;

      if (ctx) {
        ctx.fillStyle = "#f7f0e6";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = "rgba(117, 27, 44, 0.45)";
        ctx.font = "600 16px 'Be Vietnam Pro', sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("Xoa nhẹ lên ảnh ✨", canvas.width / 2, canvas.height / 2);
      }

      const finishDevelop = () => {
        if (developed) return;
        developed = true;
        if (canvas) {
          canvas.style.transition = "opacity 0.55s ease";
          canvas.style.opacity = "0";
        }
        audio.playSfx("spark");
        if (chinCap) chinCap.textContent = `${p07.titleZh} · ${p07.titleVi}`;
        if (shakeBtn) shakeBtn.hidden = true;
        if (skipBtn) skipBtn.hidden = true;
        if (nextBtn) nextBtn.hidden = false;
        setDayBadge(94);
        syncSegmentBars(currentIdx, 1);
      };

      const checkCoverage = () => {
        if (!ctx || developed) return;
        const img = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
        let cleared = 0;
        const total = img.length / 4;
        for (let i = 3; i < img.length; i += 16) {
          if (img[i] < 120) cleared++;
        }
        if (cleared / (total / 4) >= 0.36) finishDevelop();
      };

      const scratchAt = (clientX, clientY) => {
        if (!ctx || !canvas || developed) return;
        const rect = canvas.getBoundingClientRect();
        const x = ((clientX - rect.left) / rect.width) * canvas.width;
        const y = ((clientY - rect.top) / rect.height) * canvas.height;
        ctx.globalCompositeOperation = "destination-out";
        ctx.beginPath();
        ctx.arc(x, y, 28, 0, Math.PI * 2);
        ctx.fill();
        checkCoverage();
      };

      canvas?.addEventListener("pointerdown", (e) => {
        e.stopPropagation();
        scratching = true;
        scratchAt(e.clientX, e.clientY);
      });
      canvas?.addEventListener("pointermove", (e) => {
        if (!scratching) return;
        e.stopPropagation();
        scratchAt(e.clientX, e.clientY);
      });
      window.addEventListener("pointerup", () => {
        scratching = false;
      });

      const onMotion = (ev) => {
        if (developed) return;
        const acc = ev.accelerationIncludingGravity || ev.acceleration;
        if (!acc) return;
        const mag = Math.hypot(acc.x || 0, acc.y || 0, acc.z || 0);
        if (mag > 16) {
          shakeProgress += 0.22;
          if (canvas) canvas.style.opacity = String(Math.max(0, 1 - shakeProgress));
          if (shakeProgress >= 0.85) finishDevelop();
        }
      };

      const attachMotion = () => window.addEventListener("devicemotion", onMotion, { passive: true });
      if (typeof DeviceMotionEvent !== "undefined" && typeof DeviceMotionEvent.requestPermission !== "function") {
        attachMotion();
      }
      shakeBtn?.addEventListener("click", async (e) => {
        e.stopPropagation();
        try {
          if (typeof DeviceMotionEvent?.requestPermission === "function") {
            const res = await DeviceMotionEvent.requestPermission();
            if (res === "granted") attachMotion();
          } else {
            attachMotion();
          }
          shakeBtn.textContent = "Đang nghe cảm biến lắc… · 請輕搖手機";
        } catch {}
      });

      skipBtn?.addEventListener("click", (e) => {
        e.stopPropagation();
        finishDevelop();
      });
      nextBtn?.addEventListener("click", (e) => {
        e.stopPropagation();
        nextScreen();
      });

      cleanupCurrentScreen = () => {
        window.removeEventListener("devicemotion", onMotion);
      };
      return;
    }

    // 11. Climax 100: Heart Collage -> 100 Sky Lanterns + Personal Hold-to-Release Lantern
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
            <svg class="climax-100-svg" width="210" height="84" viewBox="0 0 320 128" aria-label="100">
              <path class="c100-path" d="M 60 44 C 70 36 80 26 86 19 C 83 48 80 78 76 110" fill="none" stroke="#ffe2b8" stroke-width="7.2" stroke-linecap="round" pathLength="100" />
              <path class="c100-path" d="M 152 24 C 122 28 108 62 114 90 C 120 112 148 118 168 102 C 186 86 186 44 166 28 C 158 22 149 25 144 33" fill="none" stroke="#ffe2b8" stroke-width="6.8" stroke-linecap="round" pathLength="100" />
              <path class="c100-path" d="M 238 22 C 208 28 198 64 206 92 C 214 114 244 116 262 98 C 278 80 276 40 254 26 C 246 21 236 25 232 33" fill="none" stroke="#ffe2b8" stroke-width="6.8" stroke-linecap="round" pathLength="100" />
            </svg>
            <div class="climax-num-line" id="climax-num-line">第 95 天 · Ngày 95</div>
            <p class="climax-sub-bilingual">100 天快樂 · Kỷ niệm 100 ngày yêu nhau</p>
          </div>

          <div class="lantern-launcher-dock interactive-zone" id="lantern-launcher-dock">
            <button type="button" class="lantern-launch-btn" id="btn-launch-lantern">
              <span class="lantern-hold-bar" id="lantern-hold-bar"></span>
              <span class="lantern-btn-txt">🏮 Giữ để thả: 放一盞屬於我們的天燈</span>
            </button>
            <button type="button" class="btn-rub-skip" id="btn-climax-next">繼續 · Tiếp tục →</button>
          </div>
        </div>
      `;

      if (useWebGL) onShowClimaxWebGL();
      const numEl = viewportEl.querySelector("#climax-num-line");
      const holdBar = viewportEl.querySelector("#lantern-hold-bar");
      const launchBtn = viewportEl.querySelector("#btn-launch-lantern");
      const nextBtn = viewportEl.querySelector("#btn-climax-next");
      const layer = viewportEl.querySelector("#personal-lantern-layer");

      // Ramp 95 -> 100 smoothly over 3.2s
      let dayVal = 95;
      setDayBadge(95);
      const countIv = addInterval(() => {
        if (dayVal < 100) {
          dayVal++;
          if (numEl) numEl.textContent = `第 ${dayVal} 天 · Ngày ${dayVal}`;
          setDayBadge(dayVal);
          if (dayVal === 100) {
            viewportEl.querySelector("#climax-center-counter")?.classList.add("is-100");
            syncSegmentBars(currentIdx, 1);
            clearInterval(countIv);
          }
        }
      }, 480);

      let holdRaf = 0;
      let holdStart = 0;
      let launched = false;

      const releasePersonalLantern = () => {
        if (launched) return;
        launched = true;
        audio.playSfx("spark");
        if (layer) {
          const lantern = document.createElement("div");
          lantern.className = "personal-sky-lantern";
          lantern.innerHTML = `<span>光達 ❤ 美蘭</span>`;
          layer.appendChild(lantern);
        }
        const txt = launchBtn?.querySelector(".lantern-btn-txt");
        if (txt) txt.textContent = "✨ Đèn trời 光達 ❤ 美蘭 đã bay lên trời!";
        addTimer(() => {
          if (running && STORY_SCREENS[currentIdx]?.id === "climax_100") nextScreen();
        }, 3200);
      };

      const stepHold = (now) => {
        if (!holdStart || launched) return;
        const p = Math.min(1, (now - holdStart) / 900);
        if (holdBar) holdBar.style.transform = `scaleX(${p})`;
        if (p >= 1) {
          holdStart = 0;
          releasePersonalLantern();
          return;
        }
        holdRaf = requestAnimationFrame(stepHold);
      };

      launchBtn?.addEventListener("pointerdown", (e) => {
        e.stopPropagation();
        if (launched) return;
        holdStart = performance.now();
        holdRaf = requestAnimationFrame(stepHold);
      });
      const cancelLanternHold = () => {
        holdStart = 0;
        if (holdRaf) cancelAnimationFrame(holdRaf);
        if (!launched && holdBar) holdBar.style.transform = "scaleX(0)";
      };
      launchBtn?.addEventListener("pointerup", cancelLanternHold);
      launchBtn?.addEventListener("pointercancel", cancelLanternHold);

      nextBtn?.addEventListener("click", (e) => {
        e.stopPropagation();
        nextScreen();
      });

      cleanupCurrentScreen = () => {
        clearInterval(countIv);
        if (holdRaf) cancelAnimationFrame(holdRaf);
        if (useWebGL) onHideClimaxWebGL?.();
      };
      return;
    }

    // 12. Kinetic Typography Letter (Sentence-by-Sentence over Blur-20px Contextual Photos!)
    if (scr.id === "letter_kinetic") {
      const beats = scr.beats;
      viewportEl.innerHTML = `
        <div class="scr-stage scr-letter-kinetic ${scr.transition}">
          <div class="letter-blur-bgs" id="letter-blur-bgs">
            ${beats
              .map((b, i) => {
                const ph = getPhoto(b.bgId);
                return `<img class="letter-blur-img${i === 0 ? " is-active" : ""}" data-lbg="${i}" src="${ph?.fullSrc || ""}" alt="" />`;
              })
              .join("")}
          </div>
          <div class="letter-dark-scrim" aria-hidden="true"></div>
          <div class="kinetic-letter-stage" id="kinetic-letter-stage">
            <p class="kletter-zh" id="kletter-zh"></p>
            <p class="kletter-vi" id="kletter-vi"></p>
            <div class="kletter-sig" id="kletter-sig" hidden>
              <span class="sig-zh">—— 光達</span>
              <span class="sig-vi">— Quang Đạt</span>
            </div>
          </div>
        </div>
      `;
      const bgs = Array.from(viewportEl.querySelectorAll(".letter-blur-img"));
      const zhEl = viewportEl.querySelector("#kletter-zh");
      const viEl = viewportEl.querySelector("#kletter-vi");
      const sigEl = viewportEl.querySelector("#kletter-sig");
      const beatDur = scr.durationMs / beats.length; // ~4500ms each
      let activeBeat = -1;
      let charIv = 0;

      const showBeat = (bi) => {
        if (bi === activeBeat || bi >= beats.length) return;
        activeBeat = bi;
        clearInterval(charIv);
        const b = beats[bi];
        bgs.forEach((im, idx) => im.classList.toggle("is-active", idx === bi));
        if (zhEl) zhEl.textContent = "";
        if (viEl) viEl.textContent = "";
        if (sigEl) sigEl.hidden = true;

        const zhChars = Array.from(b.zh);
        const viWords = b.vi.split(" ");
        let zc = 0;
        let vw = 0;
        charIv = window.setInterval(() => {
          if (pausedByHold) return;
          if (zc < zhChars.length) {
            zc = Math.min(zhChars.length, zc + 2);
            if (zhEl) zhEl.textContent = zhChars.slice(0, zc).join("");
          } else if (vw < viWords.length) {
            vw = Math.min(viWords.length, vw + 2);
            if (viEl) viEl.textContent = viWords.slice(0, vw).join(" ");
          } else {
            clearInterval(charIv);
            if (b.signatureZh && sigEl) sigEl.hidden = false;
          }
        }, 55);
      };

      showBeat(0);
      const beatWatcher = addInterval(() => {
        const bi = Math.min(beats.length - 1, Math.floor(screenElapsedMs / beatDur));
        showBeat(bi);
      }, 150);

      cleanupCurrentScreen = () => {
        clearInterval(charIv);
        clearInterval(beatWatcher);
      };
      return;
    }

    // 13. 我愛你 (Fullscreen p18 Sunset Hug + Giant Brush Calligraphy + Beating Heart)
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

    // 14. Large 80% Width Cream-Red Coupons (No.001..006 + Hold 1s to Tear)
    if (scr.id === "coupons") {
      let redeemed = new Set(safeReadStorage(STORAGE_COUPONS_KEY, []));
      viewportEl.innerHTML = `
        <div class="scr-stage scr-coupons ${scr.transition}">
          <div class="coupons-story-head">
            <h2 class="cap-zh-md">${COUPONS_META.titleZh}</h2>
            <p class="cap-vi-sm">Vuốt ngang · Giữ 1 giây để xé vé</p>
          </div>

          <div class="coupons-track-80 interactive-zone" id="coupons-track-80">
            ${LOVE_COUPONS.map((c, idx) => {
              const no = `No.${String(idx + 1).padStart(3, "0")}`;
              const used = redeemed.has(c.id);
              return `
                <div class="ticket80${used ? " is-torn" : ""}" data-cid="${c.id}">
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
                    <span class="ticket80-hold-ring"></span>
                    <span class="ticket80-action">${used ? "Đã xé ✓" : "Giữ 1s\nđể xé"}</span>
                  </div>
                  <div class="ticket80-hold-fill"></div>
                </div>
              `;
            }).join("")}
          </div>

          <button type="button" class="btn-story-next interactive-zone" id="btn-coupons-story-next">${COUPONS_META.nextBtnLabel}</button>
        </div>
      `;

      viewportEl.querySelectorAll(".ticket80").forEach((card) => {
        const cid = card.dataset.cid;
        const fillEl = card.querySelector(".ticket80-hold-fill");
        const actEl = card.querySelector(".ticket80-action");
        let hRaf = 0;
        let hStart = 0;

        const tearTicket = (cx, cy) => {
          if (redeemed.has(cid)) return;
          redeemed.add(cid);
          card.classList.add("is-torn");
          if (actEl) actEl.textContent = "Đã xé ✓";
          if (fillEl) fillEl.style.transform = "scaleX(0)";
          safeWriteStorage(STORAGE_COUPONS_KEY, Array.from(redeemed));
          audio.playSfx("tear");
          spawnHeartBurst(cx, cy, 10);
        };

        const tickHold = (now) => {
          if (!hStart || redeemed.has(cid)) return;
          const p = Math.min(1, (now - hStart) / 950);
          if (fillEl) fillEl.style.transform = `scaleX(${p})`;
          if (p >= 1) {
            hStart = 0;
            const r = card.getBoundingClientRect();
            tearTicket(r.left + r.width * 0.72, r.top + r.height * 0.5);
            return;
          }
          hRaf = requestAnimationFrame(tickHold);
        };

        card.addEventListener("pointerdown", (e) => {
          e.stopPropagation();
          if (redeemed.has(cid)) return;
          hStart = performance.now();
          hRaf = requestAnimationFrame(tickHold);
        });
        const cancelTicket = () => {
          hStart = 0;
          if (hRaf) cancelAnimationFrame(hRaf);
          if (fillEl && !redeemed.has(cid)) fillEl.style.transform = "scaleX(0)";
        };
        card.addEventListener("pointerup", cancelTicket);
        card.addEventListener("pointercancel", cancelTicket);
      });

      viewportEl.querySelector("#btn-coupons-story-next")?.addEventListener("click", (e) => {
        e.stopPropagation();
        nextScreen();
      });
      return;
    }

    // 15. Next 100 Days Checklist + "第 101 天，見。· Hẹn em ở ngày 101."
    if (scr.id === "next100") {
      const checked = new Set(safeReadStorage(STORAGE_NEXT100_KEY, []));
      viewportEl.innerHTML = `
        <div class="scr-stage scr-next100 ${scr.transition}">
          <div class="parchment-notebook-card interactive-zone">
            <header class="interactive-head dark-ink">
              <h2 class="interactive-title-zh">${NEXT_100_META.titleZh}</h2>
              <p class="interactive-title-vi">${NEXT_100_META.titleVi}</p>
            </header>
            <ul class="next100-list">
              ${NEXT_100_ITEMS.map(
                (item, idx) => `
                <li class="next100-item${checked.has(item.id) ? " is-checked" : ""}" style="animation-delay:${idx * 140}ms">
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
            <button type="button" class="btn-letter-continue" id="btn-next100-story-next">繼續 · Tiếp tục →</button>
          </div>
        </div>
      `;

      viewportEl.querySelectorAll(".next100-btn").forEach((btn) => {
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

      viewportEl.querySelector("#btn-next100-story-next")?.addEventListener("click", (e) => {
        e.stopPropagation();
        nextScreen();
      });
      return;
    }

    // 16. Finale Keepsake Poster (1080x1920) + Replay + Save + Digital Frame Entry
    if (scr.id === "finale_save") {
      viewportEl.innerHTML = `
        <div class="scr-stage scr-finale-save ${scr.transition}">
          <div class="poster-preview-wrap">
            <img id="poster-preview-img" class="poster-preview-img" alt="Poster 100 ngày kỷ niệm Quang Đạt và Mỹ Lan" />
          </div>
          <div class="finale-actions-dock interactive-zone">
            <button type="button" class="btn-save-poster" id="btn-save-poster">📸 Lưu ảnh kỷ niệm · 保存紀念圖</button>
            <div class="finale-secondary-row">
              <button type="button" class="btn-finale-sec" id="btn-story-replay">↺ 再看一次</button>
              <button type="button" class="btn-finale-sec" id="btn-enter-frame">🖼️ Khung ảnh số</button>
            </div>
          </div>
        </div>
      `;

      const previewImg = viewportEl.querySelector("#poster-preview-img");
      const saveBtn = viewportEl.querySelector("#btn-save-poster");

      const loadPoster = async () => {
        if (!cachedPoster) cachedPoster = await generateMemoryPoster1080x1920();
        if (previewImg && cachedPoster?.dataUrl) previewImg.src = cachedPoster.dataUrl;
      };
      loadPoster();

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

      viewportEl.querySelector("#btn-enter-frame")?.addEventListener("click", (e) => {
        e.stopPropagation();
        running = false;
        clearAllTimers();
        onEnterDigitalFrame?.();
      });
    }
  }

  function goToScreen(idx) {
    if (idx < 0) idx = 0;
    if (idx >= STORY_SCREENS.length) {
      running = false;
      clearAllTimers();
      onEnterDigitalFrame?.();
      return;
    }

    clearAllTimers();
    currentIdx = idx;
    const scr = STORY_SCREENS[idx];
    preloadUpcoming(idx);

    shellEl.className = `story-shell ${scr.theme}`;
    if (chZhEl) chZhEl.textContent = scr.chapterZh;
    if (chViEl) chViEl.textContent = scr.chapterVi;
    if (navHintEl) {
      navHintEl.textContent = scr.interactive
        ? "Tương tác ngay trên màn hình · Chạm phải tiếp ›"
        : "‹ Quay lại · Giữ tạm dừng · Chạm phải tiếp ›";
    }

    setDayBadge(scr.dayStart);
    screenDurationMs = scr.durationMs;
    screenElapsedMs = 0;
    lastFrameMs = performance.now();
    syncSegmentBars(idx, scr.interactive ? 1 : 0.02);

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
    setHoldPaused(false);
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
      screenId: STORY_SCREENS[currentIdx]?.id,
      highestDay,
      pausedByHold,
      isLiteMode,
    }),
  };
}
