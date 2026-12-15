import gsap from "gsap";

/**
 * Global Cinema Atmosphere Engine:
 * - 24fps procedural film grain canvas (mix-blend-mode: overlay, 6-8% opacity)
 * - Slow drifting chapter-tinted light leaks (screen blend)
 * - Foreground dust/firefly motes moving with 3-layer gyro/auto parallax
 * - Dynamic FPS watchdog to dial down grain on sluggish GPUs without halting camera motion
 */
export function createCinemaAtmosphere({
  shellEl,
  grainCanvas,
  motesContainer,
  leaks = [],
  isLiteMode = false,
}) {
  const reducedMotion =
    typeof window !== "undefined" &&
    window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
  const ampScale = reducedMotion ? 0.35 : 1.0;

  let destroyed = false;
  let running = false;
  let grainEnabled = !isLiteMode;
  let rafId = 0;
  let lastGrainMs = 0;
  let lastTickMs = 0;
  let fpsCount = 0;
  let fpsTimerMs = 0;

  // Tilt / ambient parallax state (pixels for 1x photo layer)
  let targetTiltX = 0;
  let targetTiltY = 0;
  let curTiltX = 0;
  let curTiltY = 0;
  let hasGyroInput = false;

  // Offscreen 144x144 grain buffer upscaled over viewport (super fast even on mobile)
  const gCtx = grainCanvas?.getContext("2d", { alpha: true });
  let grainImgData = null;
  if (grainCanvas && gCtx && grainEnabled) {
    grainCanvas.width = 144;
    grainCanvas.height = 144;
    grainImgData = gCtx.createImageData(144, 144);
  } else if (grainCanvas) {
    grainCanvas.style.display = "none";
  }

  // Spawn 18 lightweight GPU-composited firefly/dust motes
  const moteNodes = [];
  if (motesContainer) {
    motesContainer.innerHTML = "";
    const count = isLiteMode ? 10 : 18;
    for (let i = 0; i < count; i++) {
      const el = document.createElement("span");
      el.className = `cinema-mote${i % 4 === 0 ? " is-large" : ""}`;
      const startX = Math.random() * 100;
      const startY = Math.random() * 100;
      el.style.left = `${startX.toFixed(1)}%`;
      el.style.top = `${startY.toFixed(1)}%`;
      motesContainer.appendChild(el);
      moteNodes.push(el);

      // Stagger continuous drifting trajectories via GSAP
      gsap.to(el, {
        x: `${((Math.random() - 0.5) * 85 * ampScale).toFixed(1)}px`,
        y: `${((-35 - Math.random() * 75) * ampScale).toFixed(1)}px`,
        opacity: 0.25 + Math.random() * 0.6,
        scale: 0.7 + Math.random() * 0.85,
        duration: 4.5 + Math.random() * 4.5,
        repeat: -1,
        yoyo: true,
        ease: "sine.inOut",
        delay: -Math.random() * 5,
      });
    }
  }

  // Animate 2-3 slow light-leak ribbons continuously
  leaks.forEach((el, idx) => {
    if (!el) return;
    gsap.to(el, {
      xPercent: (idx % 2 === 0 ? 18 : -16) * ampScale,
      yPercent: (idx === 1 ? 14 : -12) * ampScale,
      rotation: (idx % 2 === 0 ? 12 : -10) * ampScale,
      scale: 1.08 + idx * 0.04,
      opacity: idx === 0 ? 0.52 : 0.38,
      duration: 6.5 + idx * 1.8,
      repeat: -1,
      yoyo: true,
      ease: "sine.inOut",
    });
  });

  function drawGrainFrame() {
    if (!grainEnabled || !gCtx || !grainImgData) return;
    const d = grainImgData.data;
    for (let i = 0; i < d.length; i += 4) {
      const v = (Math.random() * 255) | 0;
      d[i] = v;
      d[i + 1] = v - 4;
      d[i + 2] = v - 8;
      d[i + 3] = 28 + ((Math.random() * 22) | 0);
    }
    gCtx.putImageData(grainImgData, 0, 0);
  }

  function frameLoop(now) {
    if (destroyed || !running) {
      rafId = 0;
      return;
    }

    if (document.visibilityState === "visible") {
      const dtMs = lastTickMs ? Math.min(80, now - lastTickMs) : 16;
      lastTickMs = now;

      // Monitor frame cadence to disable procedural grain if device dips < 38fps
      fpsCount++;
      fpsTimerMs += dtMs;
      if (fpsTimerMs >= 2000) {
        const fps = (fpsCount * 1000) / fpsTimerMs;
        if (fps < 38 && grainEnabled) {
          grainEnabled = false;
          if (grainCanvas) grainCanvas.style.display = "none";
        }
        fpsCount = 0;
        fpsTimerMs = 0;
      }

      // 24fps film grain cadence (~41.6ms)
      if (grainEnabled && now - lastGrainMs >= 41.6) {
        lastGrainMs = now;
        drawGrainFrame();
      }

      // Smooth 3-layer parallax: gyro tilt when present, organic slow figure-8 sway otherwise
      const tSec = now * 0.001;
      const autoX = Math.sin(tSec * 0.42) * 0.55;
      const autoY = Math.cos(tSec * 0.34) * 0.45;
      const desiredX = (hasGyroInput ? targetTiltX : autoX) * ampScale;
      const desiredY = (hasGyroInput ? targetTiltY : autoY) * ampScale;

      curTiltX += (desiredX - curTiltX) * 0.08;
      curTiltY += (desiredY - curTiltY) * 0.08;

      if (shellEl) {
        // Layer depths: Backdrop 0.4x (5px), Subject 1.0x (11px), Foreground Motes 1.85x (21px)
        shellEl.style.setProperty("--px-bg", `${(curTiltX * 4.5).toFixed(2)}px`);
        shellEl.style.setProperty("--py-bg", `${(curTiltY * 4.5).toFixed(2)}px`);
        shellEl.style.setProperty("--px-fg", `${(curTiltX * 10.5).toFixed(2)}px`);
        shellEl.style.setProperty("--py-fg", `${(curTiltY * 10.5).toFixed(2)}px`);
        shellEl.style.setProperty("--px-mote", `${(curTiltX * 20).toFixed(2)}px`);
        shellEl.style.setProperty("--py-mote", `${(curTiltY * 20).toFixed(2)}px`);
      }
    }

    rafId = requestAnimationFrame(frameLoop);
  }

  function setTilt(nx, ny) {
    hasGyroInput = true;
    targetTiltX = Math.max(-1, Math.min(1, nx));
    targetTiltY = Math.max(-1, Math.min(1, ny));
  }

  function start() {
    if (running || destroyed) return;
    running = true;
    lastTickMs = performance.now();
    if (grainEnabled) drawGrainFrame();
    rafId = requestAnimationFrame(frameLoop);
  }

  function stop() {
    running = false;
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
  }

  function destroy() {
    destroyed = true;
    stop();
    moteNodes.forEach((el) => gsap.killTweensOf(el));
    leaks.forEach((el) => el && gsap.killTweensOf(el));
  }

  return {
    start,
    stop,
    destroy,
    setTilt,
    ampScale,
  };
}
