import { ALL_PHOTOS } from "./config.js";

/**
 * Interactive 3D Helix Orbit Wall + Instant Editorial Grid Toggle for all 26 photos.
 * Uses compositor-only translate3d/rotateY over lazy-decoded 400px WebP thumbnails
 * so mobile 390x844 maintains 60fps during touch drag & inertia spinning.
 */
export function initMemoryWall(rootEl, { onOpenLightbox, getBeatPulse, getMotionPaused }) {
  if (!rootEl) return { setMode() {}, destroy() {} };

  const photos = ALL_PHOTOS;
  let mode = "orbit"; // "orbit" | "grid"
  let angleY = 0;
  let velY = 0.08;
  let isDragging = false;
  let dragStartX = 0;
  let dragLastX = 0;
  let dragMoved = 0;
  let rafId = 0;
  let visibleInViewport = false;
  let destroyed = false;

  rootEl.innerHTML = `
    <div class="wall-header reveal-item">
      <span class="chapter-tag">07 · 3D GALLERY</span>
      <h2 class="chapter-title-zh">二十六張瞬間 · 記憶星河</h2>
      <p class="chapter-title-vi">Tường Kỷ Niệm 3D — 26 Khoảnh Khắc</p>
      <div class="wall-mode-switch" role="group" aria-label="Chế độ xem tường ảnh">
        <button type="button" class="mode-pill is-active" data-mode="orbit">Vòng Xoay 3D</button>
        <button type="button" class="mode-pill" data-mode="grid">Lưới Toàn Bộ (26)</button>
      </div>
    </div>

    <div class="wall-orbit-viewport" aria-label="Vòng xoay 3D 26 bức ảnh kỷ niệm — Kéo ngang để xoay, chạm để phóng to">
      <div class="wall-orbit-stage"></div>
      <p class="wall-hint">← Vuốt ngang để xoay vòng 3D · Chạm ảnh để xem rõ →</p>
    </div>

    <div class="wall-grid-view" hidden></div>
  `;

  const orbitViewport = rootEl.querySelector(".wall-orbit-viewport");
  const orbitStage = rootEl.querySelector(".wall-orbit-stage");
  const gridView = rootEl.querySelector(".wall-grid-view");
  const modeBtns = rootEl.querySelectorAll(".mode-pill");

  // Two interlocking staggered tiers (13 cards top band, 13 cards lower band)
  // gives rich 3D depth without overlapping faces on 390px screens
  const radiusForViewport = () => (window.innerWidth < 520 ? 280 : 390);
  const orbitCards = photos.map((photo, idx) => {
    const tier = idx % 2; // 0 = upper ring, 1 = lower ring
    const baseAngleDeg = (idx / photos.length) * 360;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "orbit-card";
    btn.setAttribute("aria-label", `${photo.titleVi} (${photo.displayDate})`);
    btn.innerHTML = `
      <img
        src="${photo.thumbSrc}"
        alt="${photo.titleVi}"
        width="${photo.thumbWidth}"
        height="${photo.thumbHeight}"
        loading="lazy"
        decoding="async"
        style="object-position: ${photo.objectPosition};"
      />
      <span class="orbit-date">${photo.displayDate.slice(5)}</span>
    `;
    btn.addEventListener("click", () => {
      if (dragMoved > 8) return;
      onOpenLightbox?.(photo, photos);
    });
    orbitStage.appendChild(btn);
    return { el: btn, tier, baseAngleDeg, photo };
  });

  // Render crisp 2-column masonry-style grid view
  photos.forEach((photo) => {
    const tile = document.createElement("button");
    tile.type = "button";
    tile.className = `wall-grid-tile${photo.hasBakedFrame ? " is-baked-frame" : ""}`;
    tile.setAttribute("aria-label", `Mở ảnh ${photo.titleVi}`);
    tile.innerHTML = `
      <div class="wall-tile-media" style="aspect-ratio: ${photo.width} / ${photo.height};">
        <img
          src="${photo.thumbSrc}"
          alt="${photo.titleVi}"
          width="${photo.thumbWidth}"
          height="${photo.thumbHeight}"
          loading="lazy"
          fetchpriority="low"
          decoding="async"
          style="object-position: ${photo.objectPosition};"
        />
      </div>
      <div class="wall-tile-info">
        <span>${photo.displayDate}</span>
        <strong>${photo.titleVi}</strong>
      </div>
    `;
    tile.addEventListener("click", () => onOpenLightbox?.(photo, photos));
    gridView.appendChild(tile);
  });

  function renderOrbitFrame() {
    const r = radiusForViewport();
    const pulse = getBeatPulse?.() || { bass: 0 };
    const beatLift = (pulse.bass || 0) * 14;

    for (let i = 0; i < orbitCards.length; i++) {
      const c = orbitCards[i];
      const deg = c.baseAngleDeg + angleY;
      const rad = (deg * Math.PI) / 180;
      const depthCos = Math.cos(rad); // +1 front, -1 back
      const x = Math.sin(rad) * (r + (c.tier === 0 ? 0 : 12));
      const z = (depthCos - 1) * r * 0.85 + beatLift * Math.max(0, depthCos);
      const y = (c.tier === 0 ? -74 : 74) + Math.sin(rad * 2) * 10;
      const rotY = deg % 360;
      const op = 0.24 + 0.76 * ((depthCos + 1) / 2);

      c.el.style.opacity = op.toFixed(3);
      c.el.style.zIndex = String(Math.round((depthCos + 1) * 50));
      c.el.style.pointerEvents = depthCos > -0.25 ? "auto" : "none";
      c.el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, ${z.toFixed(1)}px) rotateY(${rotY.toFixed(1)}deg)`;
    }
  }

  let lastTs = performance.now();
  function loop(now) {
    if (destroyed || mode !== "orbit" || !visibleInViewport || document.hidden) {
      rafId = 0;
      return;
    }

    const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
    lastTs = now;

    if (!isDragging) {
      const baseAutoSpeed = getMotionPaused?.() ? 0 : 7.5;
      velY = velY * 0.94 + baseAutoSpeed * 0.06;
      angleY += velY * dt;
    }

    renderOrbitFrame();
    rafId = requestAnimationFrame(loop);
  }

  function startLoop() {
    if (!rafId && mode === "orbit" && visibleInViewport && !document.hidden && !destroyed) {
      lastTs = performance.now();
      rafId = requestAnimationFrame(loop);
    }
  }

  function setMode(nextMode) {
    mode = nextMode;
    modeBtns.forEach((b) => b.classList.toggle("is-active", b.dataset.mode === nextMode));
    orbitViewport.hidden = nextMode !== "orbit";
    gridView.hidden = nextMode !== "grid";
    if (nextMode === "orbit") {
      renderOrbitFrame();
      startLoop();
    } else if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
  }

  modeBtns.forEach((btn) => btn.addEventListener("click", () => setMode(btn.dataset.mode)));

  const onDown = (e) => {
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

  const observer = new IntersectionObserver(
    (entries) => {
      visibleInViewport = entries.some((e) => e.isIntersecting);
      if (visibleInViewport) {
        renderOrbitFrame();
        startLoop();
      } else if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
    },
    { threshold: 0.08 }
  );
  observer.observe(rootEl);

  const onResize = () => renderOrbitFrame();
  window.addEventListener("resize", onResize, { passive: true });

  renderOrbitFrame();

  return {
    setMode,
    destroy() {
      destroyed = true;
      if (rafId) cancelAnimationFrame(rafId);
      observer.disconnect();
      orbitViewport.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      window.removeEventListener("resize", onResize);
    },
  };
}
