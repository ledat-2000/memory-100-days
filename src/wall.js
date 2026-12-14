import { ALL_PHOTOS } from "./config.js";

const ORBIT_DEG_PER_SEC = 360 / 40; // ~1 revolution every 40s (9 deg/s)
const PICK_INTERVAL_MS = 3500;
const HOLD_FLIP_MS = 2500;
const TOTAL_FRAME_MODE_MS = 60000;
const TOUCH_PAUSE_MS = 10000;

/**
 * Dual-mode 3D Polaroid Orbit & Autonomous Digital Photo Frame Director:
 * - Slowly revolves 25 Polaroids in 3D space (1 rev / 40s)
 * - Every 3.5s spotlights a memory in center foreground, flips 180deg to show
 *   bilingual note on back for 2.5s, and smoothly glides back to orbit
 * - Pauses 10s on any user tap/drag so the viewer can inspect freely
 * - Auto-replays the main 30s movie after ~60s of Digital Photo Frame showcase
 */
export function initMemoryWall(
  rootEl,
  { onOpenLightbox, getBeatPulse, getMotionPaused, onCycleComplete }
) {
  if (!rootEl) {
    return {
      startFrameMode() {},
      stopFrameMode() {},
      setMode() {},
      destroy() {},
    };
  }

  const photos = ALL_PHOTOS;
  let mode = "orbit";
  let running = false;
  let destroyed = false;

  let angleY = 0;
  let velY = ORBIT_DEG_PER_SEC;
  let isDragging = false;
  let dragStartX = 0;
  let dragLastX = 0;
  let dragMoved = 0;
  let rafId = 0;

  // Autonomous director timers
  let frameElapsedMs = 0;
  let pauseRemainingMs = 0;
  let pickElapsedMs = 2100; // Trigger first featured card ~1.4s after entering Frame Mode
  let spotlightIdx = 0;
  let spotlightTimer = 0;
  let returnTimer = 0;
  let activeSpotlightEl = null;

  rootEl.innerHTML = `
    <div class="wall-header">
      <div class="wall-title-group">
        <span class="chapter-tag">DIGITAL PHOTO FRAME · KHUNG ẢNH KỸ THUẬT SỐ</span>
        <h2 class="chapter-title-zh">二十五張瞬間 · 記憶星河</h2>
        <p class="chapter-title-vi">Khung Ảnh 3D Tự Động · Lời Nhắn Song Ngữ</p>
      </div>
      <div class="wall-controls-row">
        <span class="wall-status-pill" id="wall-status-pill" aria-live="polite">
          Đang trình chiếu · Tự phát lại sau <strong id="wall-cycle-left">60</strong>s
        </span>
        <div class="wall-mode-switch" role="group" aria-label="Chế độ xem tường ảnh">
          <button type="button" class="mode-pill is-active" data-mode="orbit">3D Tự Chạy</button>
          <button type="button" class="mode-pill" data-mode="grid">Lưới (${photos.length})</button>
        </div>
      </div>
    </div>

    <div class="wall-orbit-viewport" aria-label="Khung ảnh kỹ thuật số 3D — Chạm để tạm dừng 10 giây hoặc phóng to ảnh">
      <div class="wall-orbit-stage"></div>
      <div class="spotlight-stage" id="wall-spotlight-stage" aria-live="polite" hidden></div>
      <p class="wall-hint">Chạm màn hình để tạm dừng 10s xem chậm · Tự lật từng kỷ niệm mỗi 3.5s</p>
    </div>

    <div class="wall-grid-view" hidden></div>
  `;

  const orbitViewport = rootEl.querySelector(".wall-orbit-viewport");
  const orbitStage = rootEl.querySelector(".wall-orbit-stage");
  const spotlightStage = rootEl.querySelector("#wall-spotlight-stage");
  const gridView = rootEl.querySelector(".wall-grid-view");
  const modeBtns = rootEl.querySelectorAll(".mode-pill");
  const statusPill = rootEl.querySelector("#wall-status-pill");
  const cycleLeftEl = rootEl.querySelector("#wall-cycle-left");

  const radiusForViewport = () => (window.innerWidth < 520 ? 270 : 380);

  const orbitCards = photos.map((photo, idx) => {
    const tier = idx % 2;
    const baseAngleDeg = (idx / photos.length) * 360;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "orbit-card";
    btn.setAttribute("aria-label", `${photo.titleVi} (${photo.displayDate})`);
    btn.innerHTML = `
      <img
        data-src="${photo.thumbSrc}"
        alt="${photo.titleVi}"
        width="${photo.thumbWidth}"
        height="${photo.thumbHeight}"
        decoding="async"
        style="object-position: ${photo.objectPosition};"
      />
      <span class="orbit-date">${photo.displayDate ? photo.displayDate.slice(5) : "100 ❤"}</span>
    `;
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      if (dragMoved > 8) return;
      triggerManualPause();
      onOpenLightbox?.(photo, photos);
    });
    orbitStage.appendChild(btn);
    return { el: btn, tier, baseAngleDeg, photo };
  });

  photos.forEach((photo) => {
    const tile = document.createElement("button");
    tile.type = "button";
    tile.className = `wall-grid-tile${photo.hasBakedFrame ? " is-baked-frame" : ""}`;
    tile.setAttribute("aria-label", `Mở ảnh ${photo.titleVi}`);
    tile.innerHTML = `
      <div class="wall-tile-media" style="aspect-ratio: ${photo.width} / ${photo.height};">
        <img
          data-src="${photo.thumbSrc}"
          alt="${photo.titleVi}"
          width="${photo.thumbWidth}"
          height="${photo.thumbHeight}"
          decoding="async"
          style="object-position: ${photo.objectPosition};"
        />
      </div>
      <div class="wall-tile-info">
        <span>${photo.displayDate || "Khoảnh khắc đẹp nhất"}</span>
        <strong>${photo.titleVi}</strong>
      </div>
    `;
    tile.addEventListener("click", () => {
      triggerManualPause();
      onOpenLightbox?.(photo, photos);
    });
    gridView.appendChild(tile);
  });

  function clearSpotlight() {
    clearTimeout(spotlightTimer);
    clearTimeout(returnTimer);
    spotlightTimer = 0;
    returnTimer = 0;
    if (activeSpotlightEl) {
      activeSpotlightEl.remove();
      activeSpotlightEl = null;
    }
    if (spotlightStage) spotlightStage.hidden = true;
  }

  function showSpotlightCard(photo) {
    if (!spotlightStage || !running || mode !== "orbit") return;
    clearSpotlight();

    const dateText = photo.displayDate || "100 天珍藏瞬間";
    const card = document.createElement("div");
    card.className = "spotlight-polaroid";
    card.innerHTML = `
      <div class="spotlight-inner">
        <div class="spotlight-face spotlight-front">
          <div class="spotlight-photo-wrap">
            <img src="${photo.fullSrc}" alt="${photo.titleVi}" style="object-position:${photo.objectPosition};" decoding="async" />
          </div>
          <div class="spotlight-front-chin">
            <span class="spotlight-front-date">${dateText}</span>
            <strong class="spotlight-front-zh">${photo.titleZh}</strong>
          </div>
        </div>
        <div class="spotlight-face spotlight-back">
          <span class="spotlight-back-heart" aria-hidden="true">❤</span>
          <span class="spotlight-back-date">${dateText}</span>
          <h3 class="spotlight-back-zh">${photo.titleZh}</h3>
          <p class="spotlight-back-vi">${photo.titleVi}</p>
          <span class="spotlight-back-sig">光達 ❤ 美蘭 · 100 天</span>
        </div>
      </div>
    `;

    card.addEventListener("click", (e) => {
      e.stopPropagation();
      triggerManualPause();
      onOpenLightbox?.(photo, photos);
    });

    spotlightStage.hidden = false;
    spotlightStage.appendChild(card);
    activeSpotlightEl = card;

    // 1) Fly out to center foreground
    requestAnimationFrame(() => {
      if (!activeSpotlightEl) return;
      card.classList.add("is-centered");
    });

    // 2) Flip 180deg to show bilingual message & hold for 2.5s
    spotlightTimer = window.setTimeout(() => {
      if (card.isConnected) card.classList.add("is-flipped");
    }, 450);

    // 3) Unflip & return cleanly to orbit after 2.5s back view (450 + 2500 = 2950ms)
    returnTimer = window.setTimeout(() => {
      if (!card.isConnected) return;
      card.classList.remove("is-flipped", "is-centered");
      card.classList.add("is-returning");
      window.setTimeout(() => {
        if (card.isConnected) card.remove();
        if (activeSpotlightEl === card) activeSpotlightEl = null;
        if (spotlightStage && !spotlightStage.childElementCount) spotlightStage.hidden = true;
      }, 460);
    }, 450 + HOLD_FLIP_MS);
  }

  function updateStatusText() {
    if (!statusPill) return;
    if (pauseRemainingMs > 0) {
      const secLeft = Math.ceil(pauseRemainingMs / 1000);
      statusPill.innerHTML = `Đang tạm dừng xem tự do · Tiếp tục sau <strong>${secLeft}</strong>s`;
      statusPill.classList.add("is-paused");
    } else {
      const cycleLeft = Math.max(0, Math.ceil((TOTAL_FRAME_MODE_MS - frameElapsedMs) / 1000));
      statusPill.innerHTML = `Đang trình chiếu · Phát lại phim sau <strong id="wall-cycle-left">${cycleLeft}</strong>s`;
      statusPill.classList.remove("is-paused");
    }
  }

  function triggerManualPause() {
    if (!running) return;
    pauseRemainingMs = TOUCH_PAUSE_MS;
    updateStatusText();
  }

  function renderOrbitFrame() {
    const r = radiusForViewport();
    const pulse = getBeatPulse?.() || { bass: 0 };
    const beatLift = (pulse.bass || 0) * 14;
    const spotlightFactor = activeSpotlightEl ? 0.58 : 1;

    for (let i = 0; i < orbitCards.length; i++) {
      const c = orbitCards[i];
      const deg = c.baseAngleDeg + angleY;
      const rad = (deg * Math.PI) / 180;
      const depthCos = Math.cos(rad);
      const x = Math.sin(rad) * (r + (c.tier === 0 ? 0 : 12));
      const z = (depthCos - 1) * r * 0.85 + beatLift * Math.max(0, depthCos);
      const y = (c.tier === 0 ? -72 : 72) + Math.sin(rad * 2) * 10;
      const rotY = deg % 360;
      const op = (0.24 + 0.76 * ((depthCos + 1) / 2)) * spotlightFactor;

      c.el.style.opacity = op.toFixed(3);
      c.el.style.zIndex = String(Math.round((depthCos + 1) * 50));
      c.el.style.pointerEvents = depthCos > -0.25 ? "auto" : "none";
      c.el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, ${z.toFixed(1)}px) rotateY(${rotY.toFixed(1)}deg)`;
    }
  }

  let lastTs = performance.now();
  let lastStatusSec = -1;

  function loop(now) {
    if (destroyed || !running || document.hidden) {
      rafId = 0;
      return;
    }

    const dtMs = Math.min(60, Math.max(1, now - lastTs));
    const dt = dtMs / 1000;
    lastTs = now;

    if (pauseRemainingMs > 0) {
      pauseRemainingMs = Math.max(0, pauseRemainingMs - dtMs);
    } else if (!isDragging) {
      // Autonomous slow orbit (~1 rev / 40s) + 3.5s flip showcase + 60s full-cycle replay timer
      const baseAutoSpeed = getMotionPaused?.() ? 0 : ORBIT_DEG_PER_SEC;
      velY = velY * 0.92 + baseAutoSpeed * 0.08;
      angleY += velY * dt;

      if (mode === "orbit") {
        frameElapsedMs += dtMs;
        pickElapsedMs += dtMs;

        if (pickElapsedMs >= PICK_INTERVAL_MS) {
          pickElapsedMs = 0;
          const chosen = photos[spotlightIdx % photos.length];
          spotlightIdx++;
          showSpotlightCard(chosen);
        }

        if (frameElapsedMs >= TOTAL_FRAME_MODE_MS) {
          stopFrameMode();
          onCycleComplete?.();
          return;
        }
      }
    }

    const secMark = Math.floor((pauseRemainingMs > 0 ? pauseRemainingMs : frameElapsedMs) / 250);
    if (secMark !== lastStatusSec) {
      lastStatusSec = secMark;
      updateStatusText();
    }

    if (mode === "orbit") {
      renderOrbitFrame();
    }
    rafId = requestAnimationFrame(loop);
  }

  let imagesHydrated = false;
  function hydrateWallImages() {
    if (imagesHydrated) return;
    imagesHydrated = true;
    rootEl.querySelectorAll("img[data-src]").forEach((img) => {
      img.src = img.dataset.src;
    });
  }

  function startFrameMode() {
    hydrateWallImages();
    running = true;
    frameElapsedMs = 0;
    pauseRemainingMs = 0;
    pickElapsedMs = 2200;
    velY = ORBIT_DEG_PER_SEC;
    clearSpotlight();
    setMode("orbit");
    updateStatusText();
    if (!rafId && !document.hidden && !destroyed) {
      lastTs = performance.now();
      rafId = requestAnimationFrame(loop);
    }
  }

  function stopFrameMode() {
    running = false;
    clearSpotlight();
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
  }

  function setMode(nextMode) {
    mode = nextMode;
    modeBtns.forEach((b) => b.classList.toggle("is-active", b.dataset.mode === nextMode));
    orbitViewport.hidden = nextMode !== "orbit";
    gridView.hidden = nextMode !== "grid";
    if (nextMode !== "orbit") {
      hydrateWallImages();
      clearSpotlight();
      triggerManualPause();
    } else {
      renderOrbitFrame();
    }
  }

  modeBtns.forEach((btn) => btn.addEventListener("click", () => setMode(btn.dataset.mode)));

  const onDown = (e) => {
    triggerManualPause();
    isDragging = true;
    dragStartX = e.clientX;
    dragLastX = e.clientX;
    dragMoved = 0;
    orbitViewport.classList.add("is-dragging");
  };

  const onMove = (e) => {
    if (!isDragging) return;
    const dx = e.clientX - dragLastX;
    dragMoved = Math.max(dragMoved, Math.abs(e.clientX - dragStartX));
    dragLastX = e.clientX;
    angleY += dx * 0.36;
    velY = dx * 8.5;
    renderOrbitFrame();
  };

  const onUp = () => {
    if (!isDragging) return;
    isDragging = false;
    orbitViewport.classList.remove("is-dragging");
  };

  orbitViewport.addEventListener("pointerdown", onDown);
  window.addEventListener("pointermove", onMove, { passive: true });
  window.addEventListener("pointerup", onUp);
  window.addEventListener("pointercancel", onUp);

  const onResize = () => renderOrbitFrame();
  window.addEventListener("resize", onResize, { passive: true });

  const onVis = () => {
    if (!document.hidden && running && !rafId) {
      lastTs = performance.now();
      rafId = requestAnimationFrame(loop);
    }
  };
  document.addEventListener("visibilitychange", onVis);

  renderOrbitFrame();

  return {
    startFrameMode,
    stopFrameMode,
    setMode,
    triggerManualPause,
    getState: () => ({
      running,
      mode,
      pausedMs: pauseRemainingMs,
      frameElapsedMs,
      hasActiveSpotlight: Boolean(activeSpotlightEl),
      isFlipped: Boolean(activeSpotlightEl?.classList.contains("is-flipped")),
    }),
    destroy() {
      destroyed = true;
      stopFrameMode();
      orbitViewport.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      window.removeEventListener("resize", onResize);
      document.removeEventListener("visibilitychange", onVis);
    },
  };
}
