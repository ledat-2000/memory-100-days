const CROSSFADE_SEC = 2.0;

function canControlVolume(el) {
  if (!el) return false;
  try {
    const prev = el.volume;
    el.volume = 0.42;
    const writable = Math.abs(el.volume - 0.42) < 0.05;
    el.volume = prev;
    return writable;
  } catch {
    return false;
  }
}

/**
 * Web Audio AnalyserNode + Dual-Deck Crossfade Engine:
 * - Real-time 40-150Hz sub/kick bass analyzer driving WebGL Bloom, sparkles, heart beat & camera shake
 * - Blends gracefully with precomputed beats.json when muted or during silent automated headless checks
 * - Smooth 1.5s crossfade looping & optional VOICE_ENABLED ducking
 */
export function createAudioEngine(audioEl) {
  let beats = [];
  let durationFallback = 100.032;
  let beatsLoadPromise = null;
  function ensureBeatsLoaded() {
    if (!beatsLoadPromise) {
      beatsLoadPromise = import("./beats.json")
        .then((mod) => {
          const data = mod.default || mod;
          beats = data.beats || [];
          durationFallback = data.duration || 100.032;
        })
        .catch(() => {});
    }
    return beatsLoadPromise;
  }
  const listeners = new Set();

  let deckA = audioEl;
  let deckB = null;
  if (deckA && typeof document !== "undefined") {
    deckB = deckA.cloneNode(true);
    deckB.removeAttribute("id");
    deckB.preload = "none";
    deckB.loop = false;
    deckB.muted = deckA.muted;
    deckA.loop = false;
    deckA.parentElement?.appendChild(deckB);
  }

  const decks = [deckA, deckB].filter(Boolean);
  const supportsVolumeFade = canControlVolume(deckA);

  let activeIdx = 0;
  let crossfading = false;
  let bgmTargetGain = 1.0;
  let playing = false;
  let muted = false;
  let lastBeatIndex = -1;
  let idleClockStart = performance.now();
  let loopRaf = 0;

  // Web Audio graph for 40-150Hz AnalyserNode & iOS-compatible Gain crossfade
  let audioCtx = null;
  let analyser = null;
  let freqBins = null;
  let masterGain = null;
  const deckGains = [];
  let webAudioReady = false;

  const activeDeck = () => decks[activeIdx] || deckA;
  const standbyDeck = () => decks[1 - activeIdx] || null;

  function ensureAudioGraph() {
    if (webAudioReady || decks.length === 0) return webAudioReady;
    const Ctx = typeof window !== "undefined" && (window.AudioContext || window.webkitAudioContext);
    if (!Ctx) return false;
    try {
      audioCtx = new Ctx();
      analyser = audioCtx.createAnalyser();
      analyser.fftSize = 1024;
      analyser.smoothingTimeConstant = 0.68;
      freqBins = new Uint8Array(analyser.frequencyBinCount);

      masterGain = audioCtx.createGain();
      masterGain.gain.value = muted ? 0 : bgmTargetGain;
      masterGain.connect(analyser);
      analyser.connect(audioCtx.destination);

      decks.forEach((d, idx) => {
        const src = audioCtx.createMediaElementSource(d);
        const g = audioCtx.createGain();
        g.gain.value = idx === 0 ? 1 : 0;
        src.connect(g);
        g.connect(masterGain);
        deckGains[idx] = g;
      });
      webAudioReady = true;
      return true;
    } catch {
      webAudioReady = false;
      return false;
    }
  }

  function applyDeckGain(idx, value) {
    const clamped = Math.max(0, Math.min(1, value));
    if (webAudioReady && deckGains[idx]) {
      deckGains[idx].gain.value = clamped;
    } else if (supportsVolumeFade && decks[idx]) {
      decks[idx].volume = clamped * bgmTargetGain;
    }
  }

  const emit = () => {
    const snap = getBeatPulse();
    for (const fn of listeners) fn(snap);
  };

  function tickCrossfade() {
    loopRaf = 0;
    if (!playing || !activeDeck()) return;

    const cur = activeDeck();
    const nxt = standbyDeck();
    const dur = Number.isFinite(cur.duration) && cur.duration > 0 ? cur.duration : durationFallback;
    const remain = dur - cur.currentTime;

    if (nxt) {
      if (webAudioReady || supportsVolumeFade) {
        if (!crossfading && remain <= CROSSFADE_SEC && remain > 0.05 && cur.currentTime > 4) {
          crossfading = true;
          nxt.currentTime = 0;
          nxt.muted = muted;
          applyDeckGain(1 - activeIdx, 0);
          nxt.play().catch(() => {});
        }

        if (crossfading) {
          const outT = Math.max(0, Math.min(1, 1 - remain / CROSSFADE_SEC));
          applyDeckGain(activeIdx, Math.cos(outT * Math.PI * 0.5));
          applyDeckGain(1 - activeIdx, Math.sin(outT * Math.PI * 0.5));

          if (outT >= 0.99 || cur.ended || remain <= 0.03) {
            cur.pause();
            cur.currentTime = 0;
            activeIdx = 1 - activeIdx;
            crossfading = false;
            lastBeatIndex = -1;
            applyDeckGain(activeIdx, 1);
          }
        } else {
          applyDeckGain(activeIdx, 1);
        }
      } else if (remain <= 0.08 && cur.currentTime > 4) {
        nxt.currentTime = 0;
        nxt.muted = muted;
        nxt.play().catch(() => {});
        cur.pause();
        cur.currentTime = 0;
        activeIdx = 1 - activeIdx;
        lastBeatIndex = -1;
      }
    }

    loopRaf = requestAnimationFrame(tickCrossfade);
  }

  function startWatcher() {
    if (!loopRaf && typeof requestAnimationFrame !== "undefined") {
      loopRaf = requestAnimationFrame(tickCrossfade);
    }
  }

  function stopWatcher() {
    if (loopRaf) {
      cancelAnimationFrame(loopRaf);
      loopRaf = 0;
    }
  }

  decks.forEach((d, idx) => {
    d.addEventListener("ended", () => {
      if (idx === activeIdx && playing && !crossfading) {
        d.currentTime = 0;
        lastBeatIndex = -1;
        d.play().catch(() => {});
      }
    });
  });

  async function play() {
    ensureBeatsLoaded();
    if (deckB) deckB.preload = "auto";
    const cur = activeDeck();
    if (!cur) return false;
    try {
      ensureAudioGraph();
      if (audioCtx && audioCtx.state === "suspended") {
        await audioCtx.resume();
      }
      applyDeckGain(activeIdx, 1);
      if (masterGain) masterGain.gain.value = muted ? 0 : bgmTargetGain;
      cur.muted = muted;
      await cur.play();
      playing = true;
      startWatcher();
      emit();
      return true;
    } catch {
      playing = false;
      emit();
      return false;
    }
  }

  function pause() {
    stopWatcher();
    crossfading = false;
    decks.forEach((d) => {
      try {
        d.pause();
      } catch {}
    });
    playing = false;
    emit();
  }

  async function restartFromBeginning() {
    stopWatcher();
    crossfading = false;
    bgmTargetGain = 1.0;
    if (masterGain) masterGain.gain.value = muted ? 0 : 1.0;
    const nxt = standbyDeck();
    if (nxt) {
      try {
        nxt.pause();
        nxt.currentTime = 0;
      } catch {}
    }
    activeIdx = 0;
    applyDeckGain(0, 1);
    if (decks[1]) applyDeckGain(1, 0);
    const primary = activeDeck();
    if (!primary) return false;
    primary.currentTime = 0;
    lastBeatIndex = -1;
    if (playing) {
      try {
        await primary.play();
        startWatcher();
      } catch {}
    } else {
      await play();
    }
    emit();
    return true;
  }

  async function toggle() {
    if (playing) {
      muted = !muted;
      if (masterGain) masterGain.gain.value = muted ? 0 : bgmTargetGain;
      decks.forEach((d) => (d.muted = muted));
      emit();
      return !muted;
    }
    muted = false;
    return play();
  }

  function setDuckGain(targetGain, fadeMs = 240) {
    const clamped = Math.max(0, Math.min(1, targetGain));
    bgmTargetGain = clamped;
    if (masterGain && audioCtx) {
      try {
        masterGain.gain.cancelScheduledValues(audioCtx.currentTime);
        masterGain.gain.setValueAtTime(masterGain.gain.value, audioCtx.currentTime);
        masterGain.gain.linearRampToValueAtTime(
          muted ? 0 : clamped,
          audioCtx.currentTime + fadeMs / 1000
        );
      } catch {
        masterGain.gain.value = muted ? 0 : clamped;
      }
      return;
    }
    if (supportsVolumeFade && activeDeck()) {
      activeDeck().volume = muted ? 0 : clamped;
    }
  }

  /** Tiny synthesized Web Audio micro-SFX (zero network bytes) */
  function playSfx(kind = "shutter") {
    if (muted) return;
    try {
      ensureAudioGraph();
      if (!audioCtx) return;
      if (audioCtx.state === "suspended") audioCtx.resume().catch(() => {});
      const now = audioCtx.currentTime;
      if (kind === "shutter") {
        // Photobooth shutter "tách" (two crisp short transients)
        [0, 0.045].forEach((offset, i) => {
          const osc = audioCtx.createOscillator();
          const g = audioCtx.createGain();
          osc.type = "triangle";
          osc.frequency.setValueAtTime(i === 0 ? 1850 : 1120, now + offset);
          osc.frequency.exponentialRampToValueAtTime(140, now + offset + 0.032);
          g.gain.setValueAtTime(0.14, now + offset);
          g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.034);
          osc.connect(g);
          g.connect(audioCtx.destination);
          osc.start(now + offset);
          osc.stop(now + offset + 0.038);
        });
      } else if (kind === "tear") {
        // Soft paper-tear burst + warm high sparkle note
        const len = Math.floor(audioCtx.sampleRate * 0.14);
        const buf = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
        const ch = buf.getChannelData(0);
        for (let i = 0; i < len; i++) {
          ch[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.35));
        }
        const noise = audioCtx.createBufferSource();
        noise.buffer = buf;
        const bp = audioCtx.createBiquadFilter();
        bp.type = "bandpass";
        bp.frequency.setValueAtTime(2400, now);
        const ng = audioCtx.createGain();
        ng.gain.setValueAtTime(0.18, now);
        ng.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
        noise.connect(bp);
        bp.connect(ng);
        ng.connect(audioCtx.destination);
        noise.start(now);

        const chime = audioCtx.createOscillator();
        const cg = audioCtx.createGain();
        chime.type = "sine";
        chime.frequency.setValueAtTime(880, now + 0.05);
        chime.frequency.exponentialRampToValueAtTime(1320, now + 0.22);
        cg.gain.setValueAtTime(0.08, now + 0.05);
        cg.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
        chime.connect(cg);
        cg.connect(audioCtx.destination);
        chime.start(now + 0.05);
        chime.stop(now + 0.25);
      } else if (kind === "spark") {
        const osc = audioCtx.createOscillator();
        const g = audioCtx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(659.25, now);
        osc.frequency.exponentialRampToValueAtTime(987.77, now + 0.18);
        g.gain.setValueAtTime(0.1, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
        osc.connect(g);
        g.connect(audioCtx.destination);
        osc.start(now);
        osc.stop(now + 0.25);
      }
    } catch {}
  }

  function ensureResume() {
    if (audioCtx && audioCtx.state === "suspended") {
      audioCtx.resume().catch(() => {});
    }
    const cur = activeDeck();
    if (playing && cur && cur.paused) {
      cur.play().catch(() => {});
    }
  }

  function getCurrentTime() {
    const cur = activeDeck();
    return cur ? cur.currentTime || 0 : 0;
  }

  /** Measure real-time 40-150Hz sub-bass energy normalized [0..1] */
  function readReal40to150HzBass() {
    if (!webAudioReady || !analyser || !freqBins || !audioCtx || muted) return 0;
    try {
      analyser.getByteFrequencyData(freqBins);
      const binHz = audioCtx.sampleRate / analyser.fftSize;
      const startBin = Math.max(1, Math.floor(40 / binHz));
      const endBin = Math.min(freqBins.length - 1, Math.ceil(150 / binHz));
      let peak = 0;
      let sum = 0;
      for (let i = startBin; i <= endBin; i++) {
        const val = freqBins[i] / 255;
        sum += val;
        if (val > peak) peak = val;
      }
      const avg = sum / Math.max(1, endBin - startBin + 1);
      // Emphasis curve so real drum kick kicks pop crisply between 0.15 and 1.0
      return Math.max(0, Math.min(1, (avg * 0.65 + peak * 0.45 - 0.14) * 1.45));
    } catch {
      return 0;
    }
  }

  function onChange(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  }

  /** Instantaneous beat & bass pulse combining real 40-150Hz AnalyserNode + beats.json timing */
  function getBeatPulse(nowMs = performance.now(), overrideElapsedSec = null) {
    const cur = activeDeck();
    const dur =
      cur && Number.isFinite(cur.duration) && cur.duration > 0 ? cur.duration : durationFallback;

    let currentTime = 0;
    if (overrideElapsedSec !== null) {
      currentTime = overrideElapsedSec % dur;
    } else if (playing && cur && cur.currentTime > 0) {
      currentTime = cur.currentTime;
    } else {
      // Allow timeline beat sync seamlessly even before audio unlock or in headless Chromium
      currentTime = ((nowMs - idleClockStart) / 1000) % dur;
    }

    let idx = -1;
    for (let i = 0; i < beats.length; i++) {
      if (beats[i].time <= currentTime) idx = i;
      else break;
    }

    let beatEnergy = 0.2;
    let beatBass = 0.15;
    let isDownbeatHit = false;
    let isBeatHit = false;

    if (idx >= 0) {
      const b = beats[idx];
      const dt = Math.max(0, currentTime - b.time);
      const decay = Math.exp(-dt * 6.5);
      beatEnergy = Math.min(1, 0.18 + b.strength * decay * 0.85);
      beatBass = Math.min(1, 0.14 + b.bass * decay * 0.92);
      isBeatHit = dt < 0.15;
      isDownbeatHit = Boolean(b.isDownbeat) && dt < 0.18 && idx !== lastBeatIndex;
      if (idx !== lastBeatIndex) lastBeatIndex = idx;
    }

    const realBass = playing ? readReal40to150HzBass() : 0;
    const bass = realBass > 0.02 ? Math.min(1, realBass * 0.65 + beatBass * 0.45) : beatBass;

    return {
      playing,
      muted,
      time: currentTime,
      duration: dur,
      progress: dur > 0 ? Math.min(1, currentTime / dur) : 0,
      energy: Math.max(beatEnergy, bass * 0.9),
      bass,
      realBass,
      isBeatHit,
      isDownbeatHit,
      beatIndex: idx,
    };
  }

  function getNextDownbeatMs(maxWaitMs = 850) {
    if (!beats.length) return 0;
    const t = getBeatPulse().time;
    for (let i = 0; i < beats.length; i++) {
      const b = beats[i];
      if (!b.isDownbeat) continue;
      const diffMs = (b.time - t) * 1000;
      if (diffMs >= 40 && diffMs <= maxWaitMs) return Math.round(diffMs);
    }
    return 0;
  }

  return {
    play,
    pause,
    toggle,
    restartFromBeginning,
    ensureResume,
    ensureBeatsLoaded,
    getCurrentTime,
    getNextDownbeatMs,
    setDuckGain,
    playSfx,
    getTargetGain: () => bgmTargetGain,
    onChange,
    getBeatPulse,
    isPlaying: () => playing && !muted,
    isMuted: () => muted,
  };
}
