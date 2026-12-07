import { AUDIO_META, VOICE_ENABLED } from "./config.js";

const CROSSFADE_SEC = 1.5;

/** Detect whether the host browser allows programmatic HTMLAudioElement.volume scaling (desktop/Android vs iOS Safari) */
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
 * Dual-deck Beat-synchronized Audio Engine:
 * - Precomputed librosa beat pulses from beats.json driving 60fps reactivity
 * - Smooth 1.5s overlapping crossfade between tail and head during continuous looping
 * - Optional Voice track playback with BGM ducking (15% -> 0%) and real-time AnalyserNode RMS pulsing
 */
export function createAudioEngine(audioEl) {
  const beats = AUDIO_META.beats || [];
  const durationFallback = AUDIO_META.duration || 31.68;
  const listeners = new Set();

  let deckA = audioEl;
  let deckB = null;
  if (deckA && typeof document !== "undefined") {
    deckB = deckA.cloneNode(true);
    deckB.removeAttribute("id");
    deckB.preload = "auto";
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
  let lastBeatIndex = -1;
  let idleClockStart = performance.now();
  let loopRaf = 0;

  // Voice & RMS Analyser state (for optional VOICE_ENABLED mode)
  let voiceAudio = null;
  let voiceCtx = null;
  let voiceAnalyser = null;
  let voiceData = null;
  let voiceActive = false;

  const activeDeck = () => decks[activeIdx] || deckA;
  const standbyDeck = () => decks[1 - activeIdx] || null;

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
      if (supportsVolumeFade) {
        if (!crossfading && remain <= CROSSFADE_SEC && remain > 0.05 && cur.currentTime > 4) {
          crossfading = true;
          nxt.currentTime = 0;
          nxt.volume = 0;
          nxt.muted = cur.muted;
          nxt.play().catch(() => {});
        }

        if (crossfading) {
          const outT = Math.max(0, Math.min(1, 1 - remain / CROSSFADE_SEC));
          const fadeOut = Math.cos(outT * Math.PI * 0.5) * bgmTargetGain;
          const fadeIn = Math.sin(outT * Math.PI * 0.5) * bgmTargetGain;
          cur.volume = Math.max(0, Math.min(1, fadeOut));
          nxt.volume = Math.max(0, Math.min(1, fadeIn));

          if (outT >= 0.99 || cur.ended || remain <= 0.03) {
            cur.pause();
            cur.currentTime = 0;
            activeIdx = 1 - activeIdx;
            crossfading = false;
            lastBeatIndex = -1;
            activeDeck().volume = bgmTargetGain;
          }
        } else {
          cur.volume = bgmTargetGain;
        }
      } else if (remain <= 0.08 && cur.currentTime > 4) {
        // Fallback near-gapless swap on iOS where element.volume is hardware-locked
        nxt.currentTime = 0;
        nxt.muted = cur.muted;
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
    const cur = activeDeck();
    if (!cur) return false;
    try {
      if (supportsVolumeFade) cur.volume = bgmTargetGain;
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
    const nxt = standbyDeck();
    if (nxt) {
      try {
        nxt.pause();
        nxt.currentTime = 0;
        if (supportsVolumeFade) nxt.volume = 0;
      } catch {}
    }
    activeIdx = 0;
    const primary = activeDeck();
    if (!primary) return false;
    primary.currentTime = 0;
    lastBeatIndex = -1;
    if (supportsVolumeFade) primary.volume = 1.0;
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
      pause();
      return false;
    }
    return play();
  }

  function seekRatio(ratio) {
    const cur = activeDeck();
    if (!cur) return;
    const dur = Number.isFinite(cur.duration) && cur.duration > 0 ? cur.duration : durationFallback;
    const clamped = Math.max(0, Math.min(0.995, ratio));
    cur.currentTime = clamped * dur;
    lastBeatIndex = -1;
    emit();
  }

  function setDuckGain(targetGain, fadeMs = 600) {
    const clamped = Math.max(0, Math.min(1, targetGain));
    if (!supportsVolumeFade) {
      if (clamped === 0) pause();
      bgmTargetGain = clamped;
      return;
    }
    const startGain = bgmTargetGain;
    const t0 = performance.now();
    const step = (now) => {
      const p = Math.min(1, (now - t0) / Math.max(50, fadeMs));
      bgmTargetGain = startGain + (clamped - startGain) * p;
      const cur = activeDeck();
      if (cur && !crossfading) cur.volume = bgmTargetGain;
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  /** Optional Voice Recording player with 15% ducking + Web Audio RMS analyzer */
  async function playVoiceTrack(src = "voice.mp3", { onRms, onEnded } = {}) {
    if (!VOICE_ENABLED || !src) return false;
    try {
      voiceActive = true;
      setDuckGain(0.15, 700);
      voiceAudio = new Audio(src);
      voiceAudio.crossOrigin = "anonymous";
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (Ctx) {
        voiceCtx = voiceCtx || new Ctx();
        if (voiceCtx.state === "suspended") await voiceCtx.resume();
        const source = voiceCtx.createMediaElementSource(voiceAudio);
        voiceAnalyser = voiceCtx.createAnalyser();
        voiceAnalyser.fftSize = 256;
        voiceData = new Uint8Array(voiceAnalyser.fftSize);
        source.connect(voiceAnalyser);
        voiceAnalyser.connect(voiceCtx.destination);
      }

      let rmsRaf = 0;
      const pumpRms = () => {
        if (!voiceActive) return;
        let rms = 0;
        if (voiceAnalyser && voiceData) {
          voiceAnalyser.getByteTimeDomainData(voiceData);
          let sum = 0;
          for (let i = 0; i < voiceData.length; i++) {
            const v = (voiceData[i] - 128) / 128;
            sum += v * v;
          }
          rms = Math.min(1, Math.sqrt(sum / voiceData.length) * 3.4);
        }
        onRms?.(rms);
        rmsRaf = requestAnimationFrame(pumpRms);
      };

      voiceAudio.addEventListener("ended", () => {
        voiceActive = false;
        cancelAnimationFrame(rmsRaf);
        setDuckGain(0, 1200);
        onRms?.(0);
        onEnded?.();
      });

      await voiceAudio.play();
      pumpRms();
      return true;
    } catch {
      voiceActive = false;
      onEnded?.();
      return false;
    }
  }

  function onChange(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  }

  function getBeatPulse(nowMs = performance.now()) {
    const cur = activeDeck();
    const dur =
      cur && Number.isFinite(cur.duration) && cur.duration > 0 ? cur.duration : durationFallback;
    const currentTime = playing && cur ? cur.currentTime : 0;

    if (!playing || beats.length === 0) {
      const elapsedSec = (nowMs - idleClockStart) / 1000;
      const breath = 0.14 + 0.08 * Math.sin((elapsedSec * Math.PI * 2 * (AUDIO_META.bpm || 86)) / 60);
      return {
        playing,
        time: currentTime,
        duration: dur,
        progress: dur > 0 ? currentTime / dur : 0,
        energy: breath,
        bass: breath * 0.7,
        isDownbeatHit: false,
        beatIndex: -1,
      };
    }

    let idx = -1;
    for (let i = 0; i < beats.length; i++) {
      if (beats[i].time <= currentTime) {
        idx = i;
      } else {
        break;
      }
    }

    let energy = 0.22;
    let bass = 0.16;
    let isDownbeatHit = false;

    if (idx >= 0) {
      const b = beats[idx];
      const dt = Math.max(0, currentTime - b.time);
      const decay = Math.exp(-dt * 6.8);
      energy = Math.min(1, 0.2 + b.strength * decay * 0.85);
      bass = Math.min(1, 0.14 + b.bass * decay * 0.95);
      isDownbeatHit = Boolean(b.isDownbeat) && dt < 0.16 && idx !== lastBeatIndex;
      if (idx !== lastBeatIndex) {
        lastBeatIndex = idx;
      }
    }

    return {
      playing,
      time: currentTime,
      duration: dur,
      progress: dur > 0 ? Math.min(1, currentTime / dur) : 0,
      energy,
      bass,
      isDownbeatHit,
      beatIndex: idx,
    };
  }

  return {
    play,
    pause,
    toggle,
    restartFromBeginning,
    seekRatio,
    setDuckGain,
    playVoiceTrack,
    onChange,
    getBeatPulse,
    isPlaying: () => playing,
  };
}
