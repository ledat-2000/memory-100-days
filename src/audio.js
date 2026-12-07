import { AUDIO_META } from "./config.js";

/**
 * Beat-synchronized HTML5 Audio controller using precomputed librosa beat envelope
 * from beats.json so iOS Safari / Android mobile playback stays reliable even inside
 * restricted in-app webviews (Messenger/Zalo/Line) while driving 60fps reactive pulses.
 */
export function createAudioEngine(audioEl) {
  const beats = AUDIO_META.beats || [];
  const durationFallback = AUDIO_META.duration || 31.68;
  const listeners = new Set();

  let playing = false;
  let lastBeatIndex = -1;
  let idleClockStart = performance.now();

  const emit = () => {
    const snap = getBeatPulse();
    for (const fn of listeners) fn(snap);
  };

  if (audioEl) {
    audioEl.addEventListener("play", () => {
      playing = true;
      emit();
    });
    audioEl.addEventListener("pause", () => {
      playing = false;
      emit();
    });
    audioEl.addEventListener("ended", () => {
      lastBeatIndex = -1;
    });
  }

  async function play() {
    if (!audioEl) return false;
    try {
      await audioEl.play();
      playing = true;
      emit();
      return true;
    } catch {
      // Autoplay blocked without user gesture; silent UI toggle still shows gentle drift
      playing = false;
      emit();
      return false;
    }
  }

  function pause() {
    if (!audioEl) return;
    audioEl.pause();
    playing = false;
    emit();
  }

  async function toggle() {
    if (playing) {
      pause();
      return false;
    }
    return play();
  }

  function seekRatio(ratio) {
    if (!audioEl) return;
    const dur = Number.isFinite(audioEl.duration) && audioEl.duration > 0 ? audioEl.duration : durationFallback;
    const clamped = Math.max(0, Math.min(0.995, ratio));
    audioEl.currentTime = clamped * dur;
    lastBeatIndex = -1;
    emit();
  }

  function onChange(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  }

  /** Compute instantaneous normalized [0..1] pulse & bass impact at current audio timestamp */
  function getBeatPulse(nowMs = performance.now()) {
    const dur =
      audioEl && Number.isFinite(audioEl.duration) && audioEl.duration > 0
        ? audioEl.duration
        : durationFallback;

    const currentTime = playing && audioEl ? audioEl.currentTime : 0;

    if (!playing || beats.length === 0) {
      // Subtle 86 BPM idle ambient breath when silent so cards stay softly alive without distracting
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

    // Binary/linear scan backward from currentTime to find most recent beat within fade window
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
      // Sharp transient attack + warm musical decay (~0.42s)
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
    seekRatio,
    onChange,
    getBeatPulse,
    isPlaying: () => playing,
  };
}
