import {
  ALL_PHOTOS,
  HERO_PHOTO,
  VIDEO_CLIP,
  SITE_META,
  DATE_RANGE_DOT,
  HANDWRITING_ENABLED,
  VOICE_ENABLED,
  VOICE_SUBTITLE_ZH,
  VOICE_SUBTITLE_VI,
  getPhoto,
} from "./config.js";
import { CHAPTER_TIMELINE, timeToFilmFrame, getSegmentForTime } from "./filmstrip.js";

/**
 * Curated cue schedule tying each movie second to the exact stage photo / video
 * so the stage Polaroid matches what passes under the 35mm filmstrip lens.
 */
const STAGE_CUES = [
  { start: 0.0, end: 1.8, kind: "title", photoId: "p23", zh: "我們的記憶", vi: "100 ngày đầu tiên của chúng mình" },
  { start: 1.8, end: 3.2, kind: "photo", photoId: "p23" }, // frame 8 (17/09)
  { start: 3.2, end: 4.5, kind: "photo", photoId: "p03" }, // frame 16 (25/09)
  { start: 4.5, end: 5.7, kind: "photo", photoId: "p08" },
  { start: 5.7, end: 7.0, kind: "photo", photoId: "p14" }, // frame 16 (25/09)
  { start: 7.0, end: 8.0, kind: "photo", photoId: "p12" },
  { start: 8.0, end: 9.0, kind: "photo", photoId: "p11" },
  { start: 9.0, end: 11.4, kind: "photo", photoId: "p15" }, // frame 40 (19/10)
  { start: 11.4, end: 12.6, kind: "photo", photoId: "p17" },
  { start: 12.6, end: 13.9, kind: "photo", photoId: "p18" }, // frame 47 (26/10)
  { start: 13.9, end: 15.2, kind: "photo", photoId: "p19" },
  { start: 15.2, end: 17.5, kind: "photo", photoId: "p09" }, // frame 62 (10/11)
  { start: 17.5, end: 18.9, kind: "photo", photoId: "p06" },
  { start: 18.9, end: 20.6, kind: "photo", photoId: "p04" }, // frame 68 (16/11)
  { start: 20.6, end: 23.6, kind: "video" },               // frame 71 (19/11)
  { start: 23.6, end: 24.8, kind: "photo", photoId: "p22" }, // frame 72 (20/11)
  { start: 24.8, end: 26.0, kind: "photo", photoId: "p07" }, // frame 80 (28/11)
  { start: 26.0, end: 27.0, kind: "photo", photoId: "p24" }, // undated best moment #1
  { start: 27.0, end: 28.0, kind: "photo", photoId: "p25" }, // undated best moment #2
  { start: 28.0, end: 28.9, kind: "photo", photoId: "p26" }, // undated best moment #3
  { start: 28.9, end: 31.1, kind: "photo", photoId: "p16" }, // build-up to frame 100 Hero
  { start: 31.1, end: 36.2, kind: "finale" },              // Frame 100 -> Heart Collage -> 我愛你
];

const CHAPTER_LABELS = {
  intro: { tag: "MỞ ĐẦU · KHỞI NGUYÊN", zh: "百日記憶 · 序章", vi: "Khúc Mở Đầu Hành Trình", accent: "#ff86a5" },
  ch1: { tag: "CHƯƠNG 01 · THÁNG 9", zh: "九月 · 心動初見", vi: "Ch.1 Tháng 9 — Nhịp Tim Đầu Tiên", accent: "#f4b982" },
  ch2: { tag: "CHƯƠNG 02 · THÁNG 10", zh: "十月 · 夕陽與街燈", vi: "Ch.2 Tháng 10 — Hoàng Hôn & Phố Đêm", accent: "#ff7e82" },
  ch3: { tag: "CHƯƠNG 03 · THÁNG 11", zh: "十一月 · 燦爛笑顏", vi: "Ch.3 Tháng 11 — Tiếng Cười Rực Rỡ", accent: "#e884b6" },
  ch4_video: { tag: "CHƯƠNG 04 · THƯỚC PHIM", zh: "十一月十九 · 動心時刻", vi: "Khoảnh Khắc Chuyển Động", accent: "#f5c486" },
  ch5_best: { tag: "CHƯƠNG 05 · ĐẸP NHẤT", zh: "最美瞬間 · 歲月收藏", vi: "Khoảnh Khắc Đẹp Nhất Bên Nhau", accent: "#ff8ea6" },
  climax: { tag: "CAO TRÀO · NGÀY THỨ 100", zh: "第一百天 · 我們的記憶", vi: "Chạm Mốc 100 Ngày Yêu Thương", accent: "#f4d59d" },
};

function buildHeartPositions(count) {
  const pts = [];
  for (let i = 0; i < count; i++) {
    const t = (i / count) * Math.PI * 2;
    const rawX = 16 * Math.pow(Math.sin(t), 3);
    const rawY = -(
      13 * Math.cos(t) -
      5 * Math.cos(2 * t) -
      2 * Math.cos(3 * t) -
      Math.cos(4 * t)
    );
    pts.push({ x: rawX / 16, y: rawY / 16 });
  }
  return pts;
}

/**
 * Autonomous Cinema Director controlling the 31.68s movie + climax heart finale
 * with zero forced scroll/swipe interactions.
 */
export function initCinemaStage(
  stageEl,
  { audio, filmstrip, particles, onMoodChange, onMovieEnd, getMotionPaused }
) {
  if (!stageEl) {
    return { start() {}, stop() {}, getPhase: () => "idle", destroy() {} };
  }

  stageEl.innerHTML = `
    <div class="cinema-chapter-banner" id="cinema-chapter-banner">
      <span class="chapter-pill" id="cinema-chapter-tag">CHƯƠNG MỞ ĐẦU</span>
      <h2 class="chapter-banner-zh" id="cinema-chapter-zh">百日記憶 · 序章</h2>
      <p class="chapter-banner-vi" id="cinema-chapter-vi">100 ngày đầu tiên của chúng mình</p>
    </div>

    <div class="cinema-viewport">
      <!-- Intro Title Card -->
      <div class="cinema-title-card" id="cinema-title-card">
        <span class="cinema-title-date">${DATE_RANGE_DOT}</span>
        <div class="cinema-title-seal foil-100">100</div>
        <h2 class="cinema-title-main-zh">${SITE_META.titleZh}</h2>
        <p class="cinema-title-main-vi">Một trăm ngày thương nhớ · ${SITE_META.coupleZh}</p>
      </div>

      <!-- Featured Polaroid Photo Card -->
      <figure class="cinema-polaroid" id="cinema-polaroid" hidden>
        <div class="cinema-polaroid-media">
          <img id="cinema-photo-img" alt="" decoding="async" />
        </div>
        <figcaption class="cinema-polaroid-chin">
          <span class="cinema-polaroid-date" id="cinema-photo-date"></span>
          <strong class="cinema-polaroid-zh" id="cinema-photo-zh"></strong>
          <span class="cinema-polaroid-vi" id="cinema-photo-vi"></span>
        </figcaption>
      </figure>

      <!-- Autoplay Inline Muted Video Polaroid Card -->
      <figure class="cinema-polaroid cinema-video-card" id="cinema-video-card" hidden>
        <div class="cinema-polaroid-media">
          <video
            id="cinema-video-el"
            src="${VIDEO_CLIP.src}"
            poster="${VIDEO_CLIP.poster}"
            autoplay
            muted
            playsinline
            webkit-playsinline="true"
            loop
            preload="none"
          ></video>
          <span class="video-badge">REC · 19/11</span>
        </div>
        <figcaption class="cinema-polaroid-chin">
          <span class="cinema-polaroid-date">${VIDEO_CLIP.displayDate}</span>
          <strong class="cinema-polaroid-zh">${VIDEO_CLIP.titleZh}</strong>
          <span class="cinema-polaroid-vi">${VIDEO_CLIP.titleVi}</span>
        </figcaption>
      </figure>

      <!-- Climax 100-Day Heart Photo Collage & Confetti Finale -->
      <div class="cinema-climax-scene" id="cinema-climax-scene" hidden>
        <div class="climax-heart-collage" id="climax-heart-collage">
          <div class="climax-heart-center" id="climax-heart-center">
            <img data-src="${HERO_PHOTO.fullSrc}" alt="${HERO_PHOTO.titleVi}" loading="lazy" style="object-position:${HERO_PHOTO.objectPosition};" />
            <div class="climax-heart-badge">
              <span class="foil-100 climax-num">100</span>
              <span class="climax-days-sub">第 100 天</span>
            </div>
          </div>
        </div>

        <div class="climax-message-block" id="climax-message-block">
          <div class="climax-love-heading" id="climax-love-heading">我愛你</div>
          <p class="climax-love-vi">Anh yêu em · Cảm ơn 100 ngày đầu tiên bên nhau</p>
          <p class="climax-signature">${SITE_META.coupleZh} · ${DATE_RANGE_DOT}</p>
          <div class="climax-voice-subtitles" id="climax-voice-subtitles" hidden>
            <p class="voice-sub-zh" id="voice-sub-zh"></p>
            <p class="voice-sub-vi" id="voice-sub-vi"></p>
          </div>
        </div>
      </div>
    </div>
  `;

  const chapterTagEl = stageEl.querySelector("#cinema-chapter-tag");
  const chapterZhEl = stageEl.querySelector("#cinema-chapter-zh");
  const chapterViEl = stageEl.querySelector("#cinema-chapter-vi");
  const titleCardEl = stageEl.querySelector("#cinema-title-card");
  const polaroidEl = stageEl.querySelector("#cinema-polaroid");
  const photoImgEl = stageEl.querySelector("#cinema-photo-img");
  const photoDateEl = stageEl.querySelector("#cinema-photo-date");
  const photoZhEl = stageEl.querySelector("#cinema-photo-zh");
  const photoViEl = stageEl.querySelector("#cinema-photo-vi");

  const videoCardEl = stageEl.querySelector("#cinema-video-card");
  const videoEl = stageEl.querySelector("#cinema-video-el");

  const climaxSceneEl = stageEl.querySelector("#cinema-climax-scene");
  const heartCollageEl = stageEl.querySelector("#climax-heart-collage");
  const heartCenterEl = stageEl.querySelector("#climax-heart-center");
  const messageBlockEl = stageEl.querySelector("#climax-message-block");
  const loveHeadingEl = stageEl.querySelector("#climax-love-heading");
  const voiceSubsEl = stageEl.querySelector("#climax-voice-subtitles");
  const voiceSubZhEl = stageEl.querySelector("#voice-sub-zh");
  const voiceSubViEl = stageEl.querySelector("#voice-sub-vi");

  // Populate 18 crisp mini photo tiles along a parametric heart perimeter
  const ringPhotos = ALL_PHOTOS.filter((p) => p.id !== HERO_PHOTO.id).slice(0, 18);
  const ringCoords = buildHeartPositions(ringPhotos.length);
  const heartTiles = ringPhotos.map((p, idx) => {
    const tile = document.createElement("div");
    tile.className = "heart-ring-tile";
    const pt = ringCoords[idx];
    tile.style.setProperty("--hx", `${(pt.x * 116).toFixed(1)}px`);
    tile.style.setProperty("--hy", `${(pt.y * 108).toFixed(1)}px`);
    tile.style.transitionDelay = `${(idx * 24).toFixed(0)}ms`;
    tile.innerHTML = `<img data-src="${p.thumbSrc}" alt="" decoding="async" style="object-position:${p.objectPosition};" />`;
    heartCollageEl.insertBefore(tile, heartCenterEl);
    return tile;
  });

  // Preload movie full images gently so every transition has zero flash
  let preloaded = false;
  function warmImages() {
    if (preloaded) return;
    preloaded = true;
    const centerImg = heartCenterEl?.querySelector("img");
    if (centerImg && !centerImg.src && centerImg.dataset.src) {
      centerImg.src = centerImg.dataset.src;
    }
    heartTiles.forEach((tile) => {
      const img = tile.querySelector("img");
      if (img && !img.src && img.dataset.src) img.src = img.dataset.src;
    });
    if (videoEl && videoEl.preload === "none") {
      videoEl.preload = "auto";
    }
    STAGE_CUES.forEach((cue, i) => {
      if (cue.photoId) {
        const p = getPhoto(cue.photoId);
        if (p) {
          setTimeout(() => {
            const img = new Image();
            img.src = p.fullSrc;
          }, i * 95);
        }
      }
    });
  }

  let running = false;
  let rafId = 0;
  let startClockMs = 0;
  let lastCueIdx = -1;
  let lastSegId = "";
  let climaxTriggered = false;
  let finaleTextTriggered = false;
  let voiceStarted = false;
  let endTriggered = false;
  let tiltToggle = 1;
  let lastElapsedSec = 0;

  function applyChapterBanner(segId) {
    if (segId === lastSegId) return;
    lastSegId = segId;
    const info = CHAPTER_LABELS[segId];
    if (!info) return;
    if (chapterTagEl) chapterTagEl.textContent = info.tag;
    if (chapterZhEl) chapterZhEl.textContent = info.zh;
    if (chapterViEl) chapterViEl.textContent = info.vi;
    onMoodChange?.(info.accent);
  }

  function showTitleCue() {
    titleCardEl.hidden = false;
    polaroidEl.hidden = true;
    videoCardEl.hidden = true;
    climaxSceneEl.hidden = true;
  }

  function showPhotoCue(photoId) {
    const p = getPhoto(photoId);
    if (!p) return;
    titleCardEl.hidden = true;
    videoCardEl.hidden = true;
    climaxSceneEl.hidden = true;
    polaroidEl.hidden = false;

    photoImgEl.src = p.fullSrc;
    photoImgEl.alt = p.titleVi;
    photoImgEl.style.objectPosition = p.objectPosition || "center";
    photoDateEl.textContent = p.displayDate || "Khoảnh khắc vô giá";
    photoZhEl.textContent = p.titleZh;
    photoViEl.textContent = p.titleVi;

    tiltToggle = -tiltToggle;
    polaroidEl.style.setProperty("--card-tilt", `${(tiltToggle * 2.2).toFixed(1)}deg`);
    polaroidEl.classList.remove("is-entering");
    void polaroidEl.offsetWidth;
    polaroidEl.classList.add("is-entering");
  }

  function showVideoCue() {
    titleCardEl.hidden = true;
    polaroidEl.hidden = true;
    climaxSceneEl.hidden = true;
    videoCardEl.hidden = false;
    if (videoEl) {
      videoEl.muted = true;
      videoEl.playsInline = true;
      videoEl.currentTime = 0;
      videoEl.play().catch(() => {});
    }
  }

  function enterClimaxHeart() {
    if (climaxTriggered) return;
    climaxTriggered = true;

    titleCardEl.hidden = true;
    polaroidEl.hidden = true;
    videoCardEl.hidden = true;
    climaxSceneEl.hidden = false;
    climaxSceneEl.classList.remove("is-finale-text");
    heartCollageEl.classList.remove("is-assembled");
    void climaxSceneEl.offsetWidth;
    heartCollageEl.classList.add("is-assembled");

    filmstrip.setClimax(true);
    const rect = climaxSceneEl.getBoundingClientRect();
    particles.burstHeartConfetti({
      originX: rect.left + rect.width * 0.5,
      originY: rect.top + rect.height * 0.4,
      count: 68,
    });
  }

  function showFinaleText() {
    if (finaleTextTriggered) return;
    finaleTextTriggered = true;
    climaxSceneEl.classList.add("is-finale-text");
    if (loveHeadingEl) {
      loveHeadingEl.classList.toggle("is-handwriting", Boolean(HANDWRITING_ENABLED));
    }

    if (VOICE_ENABLED && !voiceStarted) {
      voiceStarted = true;
      const hasSub = Boolean(VOICE_SUBTITLE_ZH || VOICE_SUBTITLE_VI);
      if (voiceSubsEl) voiceSubsEl.hidden = !hasSub;
      if (voiceSubZhEl) voiceSubZhEl.textContent = VOICE_SUBTITLE_ZH;
      if (voiceSubViEl) voiceSubViEl.textContent = VOICE_SUBTITLE_VI;

      audio.playVoiceTrack("voice.mp3", {
        onRms: (rms) => {
          const boost = getMotionPaused?.() ? 1 : 1 + rms * 0.14;
          heartCenterEl?.style.setProperty("--voice-scale", boost.toFixed(3));
        },
        onEnded: () => {
          heartCenterEl?.style.removeProperty("--voice-scale");
          if (!endTriggered) {
            endTriggered = true;
            running = false;
            onMovieEnd?.();
          }
        },
      });
    }
  }

  function findCueIndex(tSec) {
    for (let i = 0; i < STAGE_CUES.length; i++) {
      if (tSec < STAGE_CUES[i].end || i === STAGE_CUES.length - 1) return i;
    }
    return STAGE_CUES.length - 1;
  }

  function tick(now) {
    if (!running || document.hidden) {
      rafId = 0;
      return;
    }

    // Drive time primarily from smooth wall-clock anchored at movie start so playback never stalls
    // even if a browser throttles or silences audio, while staying aligned with beats.json duration
    const elapsedSec = (now - startClockMs) / 1000;
    lastElapsedSec = elapsedSec;

    const seg = getSegmentForTime(Math.min(elapsedSec, 31.68));
    applyChapterBanner(seg.id);

    if (elapsedSec < 31.1) {
      const k = timeToFilmFrame(elapsedSec);
      filmstrip.setProgress(k);
    } else if (!climaxTriggered) {
      enterClimaxHeart();
    }

    if (elapsedSec >= 32.15 && !finaleTextTriggered) {
      showFinaleText();
    }

    const cueIdx = findCueIndex(elapsedSec);
    if (cueIdx !== lastCueIdx) {
      lastCueIdx = cueIdx;
      const cue = STAGE_CUES[cueIdx];
      if (cue.kind === "title") showTitleCue();
      else if (cue.kind === "photo") showPhotoCue(cue.photoId);
      else if (cue.kind === "video") showVideoCue();
      else if (cue.kind === "finale") enterClimaxHeart();
    }

    // Gentle beat scale on active stage frame
    const pulse = audio.getBeatPulse(now);
    if (!getMotionPaused?.() && polaroidEl && !polaroidEl.hidden) {
      polaroidEl.style.setProperty("--beat-bump", (1 + (pulse.bass || 0) * 0.025).toFixed(4));
    }

    if (!VOICE_ENABLED && elapsedSec >= 36.2 && !endTriggered) {
      endTriggered = true;
      running = false;
      onMovieEnd?.();
      return;
    }

    rafId = requestAnimationFrame(tick);
  }

  function start(startOffsetSec = 0) {
    stop();
    warmImages();
    running = true;
    lastCueIdx = -1;
    lastSegId = "";
    climaxTriggered = false;
    finaleTextTriggered = false;
    voiceStarted = false;
    endTriggered = false;
    lastElapsedSec = startOffsetSec;
    startClockMs = performance.now() - startOffsetSec * 1000;

    if (voiceSubsEl) voiceSubsEl.hidden = true;
    climaxSceneEl.hidden = true;
    heartCollageEl.classList.remove("is-assembled");
    filmstrip.setClimax(false);
    filmstrip.setVisible(true);
    stageEl.hidden = false;

    tick(performance.now());
  }

  function stop() {
    running = false;
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
    if (videoEl) {
      try {
        videoEl.pause();
      } catch {}
    }
  }

  const onVis = () => {
    if (!document.hidden && running && !rafId) {
      startClockMs = performance.now() - lastElapsedSec * 1000;
      rafId = requestAnimationFrame(tick);
    }
  };
  document.addEventListener("visibilitychange", onVis);

  return {
    start,
    stop,
    getState: () => ({ running, elapsedSec: lastElapsedSec, climaxTriggered, finaleTextTriggered }),
    destroy() {
      stop();
      document.removeEventListener("visibilitychange", onVis);
    },
  };
}
