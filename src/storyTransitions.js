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
    // Signature Hitchcock vertigo depth contrast: foreground pushes in, blurred backdrop pulls back!
    gsap.set(fgEl, { scale: 0.99 });
    tweens.push(gsap.to(fgEl, { ...fgVars, scale: 1 + 0.13 * ampScale }));
    if (bgEl) {
      gsap.set(bgEl, { scale: 1.32 });
      tweens.push(gsap.to(bgEl, { ...bgVars, scale: 1.1 }));
    }
  }

  return tweens;
}

/** Spawn glowing rising dust motes for "dust_dissolve" letter transitions */
function emitLetterStardust(container) {
  if (!container) return;
  for (let i = 0; i < 20; i++) {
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
 * Choreograph 10 distinct cinematic transitions via GSAP timelines using real outgoing/incoming DOM slots.
 */
export function playSceneTransition(
  kind,
  { outSlot, inSlot, flashEl, burnEl, inkTurbEl, burnTurbEl, heartClipTransformEl, dustLayerEl, isLiteMode = false }
) {
  if (!outSlot || !inSlot) return null;

  gsap.killTweensOf([outSlot, inSlot, flashEl, burnEl, inkTurbEl, burnTurbEl, heartClipTransformEl]);
  gsap.set([outSlot, inSlot], { clearProps: "all" });
  if (flashEl) gsap.set(flashEl, { opacity: 0 });
  if (burnEl) gsap.set(burnEl, { opacity: 0 });

  const tl = gsap.timeline();

  if (kind === "flash_leak") {
    // 1. White bloom + sweeping light leak
    gsap.set(inSlot, { opacity: 0, scale: 1.04 });
    tl.to(outSlot, { opacity: 0.2, duration: 0.35, ease: "power2.in" }, 0);
    if (flashEl) {
      tl.fromTo(
        flashEl,
        { opacity: 0, background: "linear-gradient(125deg, #fffaf0 0%, #ffb673 60%, #ffe6c8 100%)" },
        { opacity: 0.85, duration: 0.22, ease: "power2.in" },
        0.12
      ).to(flashEl, { opacity: 0, duration: 0.55, ease: "power2.out" }, 0.34);
    }
    tl.to(inSlot, { opacity: 1, scale: 1, duration: 0.52, ease: "power2.out" }, 0.28);
  } else if (kind === "whip_pan") {
    // 2. Crisp fast horizontal whip pan with horizontal motion blur streak
    gsap.set(inSlot, { xPercent: 100, opacity: 1, filter: isLiteMode ? "none" : "blur(6px)" });
    tl.to(
      outSlot,
      {
        xPercent: -100,
        filter: isLiteMode ? "none" : "blur(8px)",
        duration: 0.54,
        ease: "power3.inOut",
      },
      0
    ).to(
      inSlot,
      {
        xPercent: 0,
        filter: "none",
        duration: 0.54,
        ease: "power3.inOut",
      },
      0
    );
  } else if (kind === "iris_circle") {
    // 3. Expanding circle iris centered on couple faces + sea -> warm sunset tint sweep
    gsap.set(inSlot, { clipPath: "circle(0% at 50% 42%)", opacity: 1 });
    tl.to(
      inSlot,
      {
        clipPath: "circle(140% at 50% 42%)",
        duration: 0.82,
        ease: "power2.inOut",
      },
      0
    ).to(outSlot, { opacity: 0.25, duration: 0.72, ease: "sine.in" }, 0.1);
  } else if (kind === "film_burn") {
    // 4. Fiery orange analog film burn (SVG feTurbulence displacement when full WebGL/GPU mode active)
    if (!isLiteMode && burnTurbEl) {
      gsap.set(outSlot, { filter: "url(#fx-film-burn)" });
      tl.fromTo(burnTurbEl, { attr: { baseFrequency: 0.012 } }, { attr: { baseFrequency: 0.045 }, duration: 0.75 }, 0);
    }
    if (burnEl) {
      tl.fromTo(
        burnEl,
        { opacity: 0, scale: 0.85 },
        { opacity: 0.92, scale: 1.25, duration: 0.36, ease: "power2.in" },
        0
      ).to(burnEl, { opacity: 0, duration: 0.48, ease: "power2.out" }, 0.36);
    }
    gsap.set(inSlot, { opacity: 0, scale: 1.06 });
    tl.to(outSlot, { opacity: 0, scale: 1.08, duration: 0.6, ease: "power2.inOut" }, 0.08).to(
      inSlot,
      { opacity: 1, scale: 1, duration: 0.56, ease: "power2.out" },
      0.26
    );
  } else if (kind === "paper_tear") {
    // 5. Jagged serrated paper tear: top half rips up, bottom half rips down revealing incoming scene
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

    while (outSlot.firstChild) {
      const node = outSlot.firstChild;
      tearTop.appendChild(node.cloneNode(true));
      tearBot.appendChild(node);
    }
    outSlot.appendChild(tearTop);
    outSlot.appendChild(tearBot);

    gsap.set(inSlot, { opacity: 1, scale: 1.03 });
    tl.to(tearTop, { yPercent: -102, rotation: -2.5, duration: 0.72, ease: "power3.inOut" }, 0)
      .to(tearBot, { yPercent: 102, rotation: 2.5, duration: 0.72, ease: "power3.inOut" }, 0)
      .to(inSlot, { scale: 1, duration: 0.72, ease: "power2.out" }, 0);
  } else if (kind === "ink_bleed") {
    // 6. Sumi watercolor ink spreading from center outward
    if (!isLiteMode && inkTurbEl) {
      gsap.set(inSlot, { clipPath: "circle(3% at 50% 50%)", filter: "url(#fx-ink-bleed)", opacity: 1 });
      tl.fromTo(inkTurbEl, { attr: { baseFrequency: 0.038 } }, { attr: { baseFrequency: 0.008 }, duration: 0.85 }, 0);
    } else {
      gsap.set(inSlot, { clipPath: "circle(3% at 50% 50%)", opacity: 1 });
    }
    tl.to(
      inSlot,
      {
        clipPath: "circle(145% at 50% 50%)",
        duration: 0.85,
        ease: "power2.inOut",
        onComplete: () => gsap.set(inSlot, { clearProps: "clipPath,filter" }),
      },
      0
    ).to(outSlot, { opacity: 0.2, duration: 0.7, ease: "sine.in" }, 0.15);
  } else if (kind === "dive_sky") {
    // 7. Camera dives forward straight through image into the golden night sky
    gsap.set(inSlot, { opacity: 0, scale: 0.86 });
    tl.to(outSlot, { scale: 2.25, opacity: 0, duration: 0.75, ease: "power2.in" }, 0).to(
      inSlot,
      { scale: 1, opacity: 1, duration: 0.7, ease: "power2.out" },
      0.18
    );
  } else if (kind === "dust_dissolve") {
    // 8. Old text dissolves upward into glowing gold dust motes
    emitLetterStardust(dustLayerEl);
    gsap.set(inSlot, { opacity: 0, filter: isLiteMode ? "none" : "blur(6px)" });
    tl.to(
      outSlot,
      { y: -22, opacity: 0, filter: isLiteMode ? "none" : "blur(8px)", duration: 0.65, ease: "power2.in" },
      0
    ).to(
      inSlot,
      { opacity: 1, filter: "blur(0px)", duration: 0.68, ease: "power2.out" },
      0.24
    );
  } else if (kind === "heart_iris") {
    // 9. Expands smoothly from a true curved bezier SVG heart mask!
    if (heartClipTransformEl) {
      gsap.set(inSlot, { clipPath: "url(#fx-heart-clip)", opacity: 1 });
      gsap.set(heartClipTransformEl, { attr: { transform: "translate(0.5 0.5) scale(0.28) translate(-0.5 -0.48)" } });
      const st = { sc: 0.28 };
      tl.to(
        st,
        {
          sc: 3.4,
          duration: 1.05,
          ease: "power2.inOut",
          onUpdate: () => {
            heartClipTransformEl.setAttribute(
              "transform",
              `translate(0.5 0.5) scale(${st.sc.toFixed(3)}) translate(-0.5 -0.48)`
            );
          },
          onComplete: () => gsap.set(inSlot, { clearProps: "clipPath" }),
        },
        0
      );
    } else {
      gsap.set(inSlot, { clipPath: "circle(0% at 50% 48%)", opacity: 1 });
      tl.to(inSlot, { clipPath: "circle(140% at 50% 48%)", duration: 0.9, ease: "power2.inOut" }, 0);
    }
    tl.to(outSlot, { opacity: 0.3, duration: 0.8 }, 0.1);
  } else {
    // 10. Warm soft golden cross-bloom
    gsap.set(inSlot, { opacity: 0, scale: 1.03 });
    tl.to(outSlot, { opacity: 0, duration: 0.6, ease: "sine.inOut" }, 0).to(
      inSlot,
      { opacity: 1, scale: 1, duration: 0.65, ease: "sine.out" },
      0.1
    );
  }

  return tl;
}
