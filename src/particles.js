/**
 * Smooth 60fps floating bokeh, gold stardust & rose-petal particle layer synced to bass pulses.
 * Respects reduced-motion OS settings and explicit WCAG Pause/Resume controls cleanly.
 */
export function initParticles(canvas, getBeatPulse) {
  if (!canvas) {
    return { setPaused() {}, setMoodColor() {}, burstHeartConfetti() {}, destroy() {} };
  }

  const ctx = canvas.getContext("2d", { alpha: true, desynchronized: true });
  let width = 0;
  let height = 0;
  let dpr = 1;
  let rafId = 0;
  let paused = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let destroyed = false;
  let moodRgb = "255, 134, 165";
  let lastTs = performance.now();

  const particles = [];
  const confetti = [];
  const CONFETTI_COLORS = ["#ff7494", "#e75480", "#f4d59d", "#ffd8e4", "#df9e32", "#ff4d79"];

  function drawHeartPath(c, size) {
    c.beginPath();
    c.moveTo(0, size * 0.45);
    c.bezierCurveTo(-size * 0.55, size * 0.1, -size * 0.52, -size * 0.48, -size * 0.22, -size * 0.48);
    c.bezierCurveTo(-size * 0.06, -size * 0.48, 0, -size * 0.3, 0, -size * 0.3);
    c.bezierCurveTo(0, -size * 0.3, size * 0.06, -size * 0.48, size * 0.22, -size * 0.48);
    c.bezierCurveTo(size * 0.52, -size * 0.48, size * 0.55, size * 0.1, 0, size * 0.45);
    c.closePath();
  }

  function burstHeartConfetti(opts = {}) {
    if (paused) return;
    const count = opts.count || (width < 520 ? 52 : 76);
    const ox = opts.originX ?? width * 0.5;
    const oy = opts.originY ?? height * 0.45;
    for (let i = 0; i < count; i++) {
      const angle = -Math.PI * 0.92 + Math.random() * Math.PI * 0.84;
      const speed = 220 + Math.random() * 440;
      confetti.push({
        x: ox + (Math.random() - 0.5) * 44,
        y: oy + (Math.random() - 0.5) * 32,
        vx: Math.cos(angle) * speed + (Math.random() - 0.5) * 90,
        vy: Math.sin(angle) * speed - 90,
        gravity: 340 + Math.random() * 160,
        size: 8 + Math.random() * 10,
        rot: Math.random() * Math.PI * 2,
        rotVel: (Math.random() - 0.5) * 8,
        tiltPhase: Math.random() * Math.PI * 2,
        color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
        life: 0,
        maxLife: 2.6 + Math.random() * 1.6,
      });
    }
    ensureRunning();
  }

  function hexToRgbString(hex) {
    const clean = (hex || "").replace("#", "");
    if (clean.length !== 6) return "255, 134, 165";
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    return `${r}, ${g}, ${b}`;
  }

  function spawnParticle(randomY = false) {
    const roll = Math.random();
    const kind = roll < 0.24 ? "petal" : roll < 0.62 ? "gold" : "bokeh";
    return {
      kind,
      x: Math.random() * (width || 390),
      y: randomY ? Math.random() * (height || 844) : (height || 844) + 24,
      vx: (Math.random() - 0.5) * 14,
      vy: -(12 + Math.random() * 24),
      radius: kind === "bokeh" ? 2.4 + Math.random() * 4.5 : 1.2 + Math.random() * 2.2,
      alpha: 0.22 + Math.random() * 0.5,
      phase: Math.random() * Math.PI * 2,
      swayAmp: 6 + Math.random() * 14,
      swayFreq: 0.6 + Math.random() * 1.1,
      rot: Math.random() * Math.PI * 2,
      rotSpeed: (Math.random() - 0.5) * 1.4,
    };
  }

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const targetCount = width < 520 ? 38 : 60;
    while (particles.length < targetCount) particles.push(spawnParticle(true));
    if (particles.length > targetCount) particles.length = targetCount;
  }

  function drawFrame(now, stepSec, pulse) {
    ctx.clearRect(0, 0, width, height);

    const bassBoost = pulse.bass || 0;
    const speedMult = 1 + bassBoost * 0.95;

    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      if (stepSec > 0) {
        p.phase += p.swayFreq * stepSec;
        p.x += (p.vx + Math.sin(p.phase) * p.swayAmp * 0.35) * stepSec;
        p.y += p.vy * speedMult * stepSec;
        p.rot += p.rotSpeed * stepSec;

        if (p.y < -30) {
          particles[i] = spawnParticle(false);
          continue;
        }
        if (p.x < -30) p.x = width + 20;
        if (p.x > width + 30) p.x = -20;
      }

      const glowScale = 1 + bassBoost * (p.kind === "bokeh" ? 0.52 : 0.28);
      const r = p.radius * glowScale;
      const a = Math.min(0.88, p.alpha * (0.78 + bassBoost * 0.55));

      if (p.kind === "gold") {
        ctx.fillStyle = `rgba(246, 214, 152, ${a})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === "petal") {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = `rgba(${moodRgb}, ${a * 0.88})`;
        ctx.beginPath();
        ctx.ellipse(0, 0, r * 1.6, r * 0.95, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else {
        const grad = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r * 3.1);
        grad.addColorStop(0, `rgba(${moodRgb}, ${a * 0.45})`);
        grad.addColorStop(0.55, `rgba(244, 213, 157, ${a * 0.16})`);
        grad.addColorStop(1, "rgba(0, 0, 0, 0)");
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(p.x, p.y, r * 3.1, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Heart Confetti Cannon overlay (triggered at Frame 100 climax)
    for (let i = confetti.length - 1; i >= 0; i--) {
      const c = confetti[i];
      if (stepSec > 0) {
        c.life += stepSec;
        c.vy += c.gravity * stepSec;
        c.vx *= 1 - 0.55 * stepSec;
        c.x += c.vx * stepSec;
        c.y += c.vy * stepSec;
        c.rot += c.rotVel * stepSec;
        c.tiltPhase += 6.5 * stepSec;
      }
      if (c.life >= c.maxLife || c.y > height + 40) {
        confetti.splice(i, 1);
        continue;
      }
      const fade = c.life > c.maxLife - 0.7 ? (c.maxLife - c.life) / 0.7 : 1;
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, fade * 0.94));
      ctx.translate(c.x, c.y);
      ctx.rotate(c.rot);
      ctx.scale(1, 0.45 + 0.55 * Math.abs(Math.cos(c.tiltPhase)));
      ctx.fillStyle = c.color;
      drawHeartPath(ctx, c.size);
      ctx.fill();
      ctx.restore();
    }
  }

  function loop(now) {
    if (destroyed) return;
    if (paused || document.hidden) {
      rafId = 0;
      return;
    }

    const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
    lastTs = now;
    const pulse = getBeatPulse(now);
    drawFrame(now, dt, pulse);
    rafId = requestAnimationFrame(loop);
  }

  function ensureRunning() {
    if (destroyed || paused || document.hidden) return;
    if (!rafId) {
      lastTs = performance.now();
      rafId = requestAnimationFrame(loop);
    }
  }

  function setPaused(nextPaused) {
    paused = Boolean(nextPaused);
    if (paused) {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
      drawFrame(performance.now(), 0, getBeatPulse());
    } else {
      ensureRunning();
    }
  }

  function setMoodColor(hex) {
    moodRgb = hexToRgbString(hex);
  }

  const onVisibilityChange = () => {
    if (document.hidden) {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
    } else {
      ensureRunning();
    }
  };

  resize();
  drawFrame(performance.now(), 0, getBeatPulse());
  ensureRunning();

  window.addEventListener("resize", resize, { passive: true });
  document.addEventListener("visibilitychange", onVisibilityChange);

  return {
    setPaused,
    setMoodColor,
    burstHeartConfetti,
    isPaused: () => paused,
    destroy() {
      destroyed = true;
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    },
  };
}
