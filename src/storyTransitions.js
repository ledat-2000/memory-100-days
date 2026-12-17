import gsap from "gsap";

/**
 * Apply non-repeating continuous GSAP camera trajectories across foreground subject
 * & blurred separated backdrop layer so every frame stays alive.
 */
export function animateCameraMotion({
  fgEl,
  bgEl = null,
  motionType = "pushIn",
  durationSec = 7.0,
  ampScale = 1.0,
}) {
  if (!fgEl) return [];
  const tweens = [];
  const dur = Math.max(2.5, durationSec);

  const fgVars = { duration: dur, ease: "sine.inOut", force3D: true };
  const bgVars = { duration: dur, ease: "sine.inOut", force3D: true };

  if (motionType === "pushIn") {
    gsap.set(fgEl, { scale: 1.0, xPercent: 0, yPercent: 0, rotation: 0 });
    tweens.push(gsap.to(fgEl, { ...fgVars, scale: 1 + 0.12 * ampScale }));
    if (bgEl) {
      gsap.set(bgEl, { scale: 1.18 });
      tweens.push(gsap.to(bgEl, { ...bgVars, scale: 1.18 + 0.05 * ampScale }));
    }
  } else if (motionType === "pullOut") {
    gsap.set(fgEl, { scale: 1 + 0.14 * ampScale, xPercent: 0, yPercent: 0 });
    tweens.push(gsap.to(fgEl, { ...fgVars, scale: 1.0 }));
    if (bgEl) {
      gsap.set(bgEl, { scale: 1.24 });
      tweens.push(gsap.to(bgEl, { ...bgVars, scale: 1.12 }));
    }
  } else if (motionType === "panRight") {
    gsap.set(fgEl, { scale: 1.12, xPercent: -3.2 * ampScale });
    tweens.push(gsap.to(fgEl, { ...fgVars, xPercent: 3.2 * ampScale }));
    if (bgEl) {
      gsap.set(bgEl, { scale: 1.24, xPercent: 2.0 * ampScale });
      tweens.push(gsap.to(bgEl, { ...bgVars, xPercent: -2.0 * ampScale }));
    }
  } else if (motionType === "panLeft") {
    gsap.set(fgEl, { scale: 1.12, xPercent: 3.2 * ampScale });
    tweens.push(gsap.to(fgEl, { ...fgVars, xPercent: -3.2 * ampScale }));
    if (bgEl) {
      gsap.set(bgEl, { scale: 1.24, xPercent: -2.0 * ampScale });
      tweens.push(gsap.to(bgEl, { ...bgVars, xPercent: 2.0 * ampScale }));
    }
  } else if (motionType === "tiltUp") {
    gsap.set(fgEl, { scale: 1.12, yPercent: 3.2 * ampScale });
    tweens.push(gsap.to(fgEl, { ...fgVars, yPercent: -3.2 * ampScale }));
    if (bgEl) {
      gsap.set(bgEl, { scale: 1.24, yPercent: -2.0 * ampScale });
      tweens.push(gsap.to(bgEl, { ...bgVars, yPercent: 2.0 * ampScale }));
    }
  } else if (motionType === "gentleRotate") {
    gsap.set(fgEl, { scale: 1.08, rotation: -1.4 * ampScale });
    tweens.push(gsap.to(fgEl, { ...fgVars, rotation: 1.4 * ampScale, scale: 1.12 }));
    if (bgEl) {
      gsap.set(bgEl, { scale: 1.22, rotation: 1.0 * ampScale });
      tweens.push(gsap.to(bgEl, { ...bgVars, rotation: -1.0 * ampScale }));
    }
  } else if (motionType === "dollyZoom") {
    gsap.set(fgEl, { scale: 0.99 });
    tweens.push(gsap.to(fgEl, { ...fgVars, scale: 1 + 0.13 * ampScale }));
    if (bgEl) {
      gsap.set(bgEl, { scale: 1.32 });
      tweens.push(gsap.to(bgEl, { ...bgVars, scale: 1.1 }));
    }
  }

  return tweens;
}

/** Sample smooth 20-vertex CSS polygon approximating a rounded heart around (50%, 48%) at scale `sc` */
function sampleHeartPolygon(sc) {
  const pts = [];
  const steps = 20;
  for (let i = 0; i < steps; i++) {
    const t = (i / steps) * Math.PI * 2;
    const x = 16 * Math.pow(Math.sin(t), 3);
    const y = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));
    const px = 50 + x * 3.1 * sc;
    const py = 48 + y * 2.3 * sc;
    pts.push(`${px.toFixed(1)}% ${py.toFixed(1)}%`);
  }
  return `polygon(${pts.join(", ")})`;
}

/** Spawn glowing rising dust motes for "dust_dissolve" letter transitions */
function emitLetterStardust(container) {
  if (!container) return;
  for (let i = 0; i < 18; i++) {
    const dot = document.createElement("span");
    dot.className = "letter-stardust-mote";
    dot.style.left = `${14 + Math.random() * 72}%`;
    dot.style.top = `${36 + Math.random() * 26}%`;
    container.appendChild(dot);
    gsap.to(dot, {
      y: -80 - Math.random() * 110,
      x: (Math.random() - 0.5) * 90,
      scale: 0.2 + Math.random() * 0.9,
      opacity: 0,
      duration: 0.85 + Math.random() * 0.45,
      ease: "power2.out",
      onComplete: () => dot.remove(),
    });
  }
}

/**
 * Choreograph 11 distinct compositor-safe cinematic transitions across freshly mounted outLayer / inLayer wrappers.
 * Avoids heavy ancestor `filter: url(...)` on full-viewport layers so WebGL/SwiftShader compositors never drop frames.
 */
export function playSceneTransition(
  kind,
  { outLayer, inLayer, flashEl, burnEl, dustLayerEl, isLiteMode = false }
) {
  if (!outLayer || !inLayer) return null;

  gsap.killTweensOf([flashEl, burnEl]);
  if (flashEl) gsap.set(flashEl, { opacity: 0 });
  if (burnEl) gsap.set(burnEl, { opacity: 0 });

  outLayer.style.zIndex = "2";
  inLayer.style.zIndex = "3";

  const tl = gsap.timeline({
    onComplete: () => {
      gsap.set(inLayer, { clearProps: "clipPath,filter,transform,opacity" });
      outLayer.remove();
    },
  });

  if (kind === "flash_leak") {
    // 1. Warm white-gold flash & light leak sweep
    gsap.set(inLayer, { opacity: 0, scale: 1.04 });
    tl.to(outLayer, { opacity: 0.15, duration: 0.35, ease: "power2.in" }, 0);
    if (flashEl) {
      tl.fromTo(
        flashEl,
        { opacity: 0, background: "linear-gradient(125deg, #fffaf0 0%, #ffb673 60%, #ffe6c8 100%)" },
        { opacity: 0.85, duration: 0.22, ease: "power2.in" },
        0.08
      ).to(flashEl, { opacity: 0, duration: 0.52, ease: "power2.out" }, 0.3);
    }
    tl.to(inLayer, { opacity: 1, scale: 1, duration: 0.52, ease: "power2.out" }, 0.2);
  } else if (kind === "whip_pan") {
    // 2. Fast horizontal whip pan
    gsap.set(inLayer, { xPercent: 100, opacity: 1 });
    tl.to(
      outLayer,
      {
        xPercent: -100,
        filter: isLiteMode ? "none" : "blur(6px)",
        duration: 0.52,
        ease: "power3.inOut",
      },
      0
    ).to(inLayer, { xPercent: 0, duration: 0.52, ease: "power3.inOut" }, 0);
  } else if (kind === "iris_circle") {
    // 3. Expanding circle iris centered on couple faces
    gsap.set(inLayer, { clipPath: "circle(8% at 50% 42%)", opacity: 1 });
    tl.to(
      inLayer,
      {
        clipPath: "circle(140% at 50% 42%)",
        duration: 0.78,
        ease: "power2.inOut",
      },
      0
    ).to(outLayer, { opacity: 0.2, duration: 0.65, ease: "sine.in" }, 0.12);
  } else if (kind === "film_burn") {
    // 4. Analog fiery orange film burn (overlay gradient burn + warm flash, zero viewport SVG filter stall)
    if (burnEl) {
      tl.fromTo(
        burnEl,
        { opacity: 0, scale: 0.85, xPercent: 18 },
        { opacity: 0.94, scale: 1.32, xPercent: -10, duration: 0.34, ease: "power2.in" },
        0
      ).to(burnEl, { opacity: 0, duration: 0.48, ease: "power2.out" }, 0.34);
    }
    gsap.set(inLayer, { opacity: 0, scale: 1.05 });
    tl.to(outLayer, { opacity: 0, scale: 1.08, duration: 0.52, ease: "power2.inOut" }, 0.06).to(
      inLayer,
      { opacity: 1, scale: 1, duration: 0.55, ease: "power2.out" },
      0.24
    );
  } else if (kind === "paper_tear") {
    // 5. Jagged serrated paper tear: top rips up, bottom rips down revealing incoming layer
    const topClip =
      "polygon(0% 0%, 100% 0%, 100% 51%, 90% 47%, 80% 52%, 70% 48%, 60% 53%, 50% 48%, 40% 52%, 30% 47%, 20% 52%, 10% 48%, 0% 51%)";
    const botClip =
      "polygon(0% 51%, 10% 48%, 20% 52%, 30% 47%, 40% 52%, 50% 48%, 60% 53%, 70% 48%, 80% 52%, 90% 47%, 100% 51%, 100% 100%, 0% 100%)";

    const tearTop = document.createElement("div");
    tearTop.className = "tear-half-wrap";
    tearTop.style.clipPath = topClip;
    const tearBot = document.createElement("div");
    tearBot.className = "tear-half-wrap";
    tearBot.style.clipPath = botClip;

    while (outLayer.firstChild) {
      const node = outLayer.firstChild;
      tearTop.appendChild(node.cloneNode(true));
      tearBot.appendChild(node);
    }
    outLayer.appendChild(tearTop);
    outLayer.appendChild(tearBot);
    outLayer.style.zIndex = "4";

    gsap.set(inLayer, { opacity: 1, scale: 1.03 });
    tl.to(tearTop, { yPercent: -104, rotation: -2.5, duration: 0.68, ease: "power3.inOut" }, 0)
      .to(tearBot, { yPercent: 104, rotation: 2.5, duration: 0.68, ease: "power3.inOut" }, 0)
      .to(inLayer, { scale: 1, duration: 0.68, ease: "power2.out" }, 0);
  } else if (kind === "ink_bleed") {
    // 6. Sumi watercolor radial ink-bleed expansion from center
    gsap.set(inLayer, { clipPath: "circle(6% at 50% 50%)", opacity: 1 });
    tl.to(
      inLayer,
      {
        clipPath: "circle(145% at 50% 50%)",
        duration: 0.78,
        ease: "power2.inOut",
      },
      0
    ).to(outLayer, { opacity: 0.15, duration: 0.62, ease: "sine.in" }, 0.16);
  } else if (kind === "blossom_drift") {
    // 7. Diagonal rose petal curtain wipe into Day 96 Cherry Blossom Moment
    gsap.set(inLayer, { clipPath: "polygon(0% 100%, 100% 100%, 100% 100%, 0% 100%)", opacity: 1 });
    if (flashEl) {
      tl.fromTo(
        flashEl,
        { opacity: 0, background: "linear-gradient(155deg, rgba(255,212,226,0.75), rgba(255,232,208,0.45))" },
        { opacity: 0.5, duration: 0.25, ease: "sine.in" },
        0
      ).to(flashEl, { opacity: 0, duration: 0.45, ease: "sine.out" }, 0.25);
    }
    tl.to(
      inLayer,
      {
        clipPath: "polygon(0% 0%, 100% 0%, 100% 100%, 0% 100%)",
        duration: 0.72,
        ease: "power2.inOut",
      },
      0.04
    ).to(outLayer, { opacity: 0.2, duration: 0.62 }, 0.1);
  } else if (kind === "prism_flip") {
    // 8. Coastal sunlight prism flash & diagonal glass sweep into Keelung Harbor
    if (flashEl) {
      tl.fromTo(
        flashEl,
        { opacity: 0, background: "linear-gradient(115deg, rgba(168,236,255,0.75), rgba(255,220,164,0.82))" },
        { opacity: 0.58, duration: 0.2, ease: "power2.in" },
        0
      ).to(flashEl, { opacity: 0, duration: 0.45, ease: "sine.out" }, 0.2);
    }
    gsap.set(inLayer, { opacity: 0, scale: 1.08, xPercent: 8, rotation: 1.5 });
    tl.to(outLayer, { opacity: 0, scale: 0.94, xPercent: -8, duration: 0.52, ease: "power2.inOut" }, 0).to(
      inLayer,
      { opacity: 1, scale: 1, xPercent: 0, rotation: 0, duration: 0.62, ease: "power3.out" },
      0.12
    );
  } else if (kind === "dive_sky") {
    // 8. Camera dives straight forward into night sky
    gsap.set(inLayer, { opacity: 0, scale: 0.88 });
    tl.to(outLayer, { scale: 2.15, opacity: 0, duration: 0.72, ease: "power2.in" }, 0).to(
      inLayer,
      { scale: 1, opacity: 1, duration: 0.68, ease: "power2.out" },
      0.16
    );
  } else if (kind === "dust_dissolve") {
    // 9. Letter dissolve upward into stardust
    emitLetterStardust(dustLayerEl);
    gsap.set(inLayer, { opacity: 0 });
    tl.to(outLayer, { y: -20, opacity: 0, duration: 0.55, ease: "power2.in" }, 0).to(
      inLayer,
      { opacity: 1, duration: 0.6, ease: "power2.out" },
      0.22
    );
  } else if (kind === "heart_iris") {
    // 10. Crisp 20-point heart-shaped iris expanding smoothly (works 100% natively in every GPU/SwiftShader!)
    const st = { sc: 0.4 };
    inLayer.style.opacity = "1";
    inLayer.style.clipPath = sampleHeartPolygon(st.sc);
    tl.to(
      st,
      {
        sc: 3.4,
        duration: 0.88,
        ease: "power2.inOut",
        onUpdate: () => {
          inLayer.style.clipPath = sampleHeartPolygon(st.sc);
        },
      },
      0
    ).to(outLayer, { opacity: 0.25, duration: 0.72 }, 0.12);
  } else {
    // 11. Warm soft golden cross-bloom
    gsap.set(inLayer, { opacity: 0, scale: 1.03 });
    tl.to(outLayer, { opacity: 0, duration: 0.55, ease: "sine.inOut" }, 0).to(
      inLayer,
      { opacity: 1, scale: 1, duration: 0.6, ease: "sine.out" },
      0.1
    );
  }

  return tl;
}
