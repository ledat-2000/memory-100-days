#!/usr/bin/env python3
"""
Analyze 'Có Một Nơi Như Thế', auto-select the cleanest 30-32s beat-aligned chorus
climax window, export original vs. bass-boosted preview MP3s, extract beat/bass
envelope JSON for web audio sync, and render an analysis spectrum/waveform plot.
"""

from __future__ import annotations

import json
import subprocess
from dataclasses import dataclass
from pathlib import Path

import librosa
import matplotlib
import numpy as np

matplotlib.use("Agg")
import matplotlib.pyplot as plt  # noqa: E402

PROJECT_ROOT = Path(__file__).resolve().parent.parent
AUDIO_SRC_DIR = PROJECT_ROOT / "audio_src"
INPUT_MP3 = AUDIO_SRC_DIR / "co_mot_noi_nhu_the.mp3"
OUT_ORIGINAL = AUDIO_SRC_DIR / "preview_original.mp3"
OUT_BASS = AUDIO_SRC_DIR / "preview_bass.mp3"
OUT_PLOT = AUDIO_SRC_DIR / "audio_analysis.png"
OUT_BEATS_JSON = PROJECT_ROOT / "src" / "beats.json"

FFMPEG = "/Users/dat/.local/bin/ffmpeg"
FFPROBE = "/Users/dat/.local/bin/ffprobe"

TARGET_MIN_DUR = 99.6
TARGET_MAX_DUR = 100.4
TARGET_EXACT_DUR = 100.0
PRE_ROLL_SEC = 0.35  # breathing room so fade-in settles before vocal entrance


@dataclass
class ChorusCandidate:
    start: float
    end: float
    duration: float
    score: float
    mean_rms: float
    boundary_dip: float


def fmt_mmss(seconds: float) -> str:
    """Format seconds as M:SS.mm (e.g. '1:29.40') and M:SS for display."""
    mins = int(seconds // 60)
    secs = seconds % 60
    return f"{mins}:{secs:05.2f}"


def fmt_mmss_short(seconds: float) -> str:
    """Format seconds as M:SS (rounded cleanly)."""
    total = int(round(seconds))
    return f"{total // 60}:{total % 60:02d}"


def run_ffmpeg(args: list[str]) -> None:
    """Run ffmpeg and raise clear error if non-zero exit."""
    cmd = [FFMPEG, "-y", "-hide_banner", "-loglevel", "error", *args]
    res = subprocess.run(cmd, capture_output=True, text=True)
    if res.returncode != 0:
        raise RuntimeError(f"FFmpeg failed: {' '.join(cmd)}\n{res.stderr}")


def probe_duration(path: Path) -> float:
    """Get exact stream duration via ffprobe."""
    cmd = [
        FFPROBE,
        "-v",
        "error",
        "-show_entries",
        "format=duration",
        "-of",
        "default=noprint_wrappers=1:nokey=1",
        str(path),
    ]
    res = subprocess.run(cmd, capture_output=True, text=True, check=True)
    return float(res.stdout.strip())


def find_chorus_window(
    y: np.ndarray, sr: int, hop_length: int = 512
) -> tuple[ChorusCandidate, list[ChorusCandidate], float, np.ndarray, np.ndarray, np.ndarray]:
    """
    Pick the cleanest ~100.0s beat-aligned window where the emotional chorus climax
    falls inside the final 30s (70s..100s), building cleanly from verse/pre-chorus.
    """
    tempo_arr, beat_frames = librosa.beat.beat_track(y=y, sr=sr, hop_length=hop_length)
    tempo = float(np.atleast_1d(tempo_arr)[0])
    beat_times = librosa.frames_to_time(beat_frames, sr=sr, hop_length=hop_length)

    rms = librosa.feature.rms(y=y, frame_length=2048, hop_length=hop_length)[0]
    times = librosa.frames_to_time(np.arange(len(rms)), sr=sr, hop_length=hop_length)

    smooth_win = max(1, int(round(1.8 * sr / hop_length)))
    kernel = np.ones(smooth_win) / smooth_win
    rms_smooth = np.convolve(rms, kernel, mode="same")

    short_win = max(1, int(round(0.45 * sr / hop_length)))
    rms_short = np.convolve(rms, np.ones(short_win) / short_win, mode="same")

    track_dur = len(y) / sr
    candidates: list[ChorusCandidate] = []

    for t_start in beat_times:
        if t_start < 18.0 or t_start > track_dur - TARGET_EXACT_DUR - 1.5:
            continue

        adj_start = max(0.0, float(t_start) - PRE_ROLL_SEC)
        adj_end = adj_start + TARGET_EXACT_DUR
        if adj_end > track_dur - 0.5:
            continue

        mask_full = (times >= adj_start) & (times <= adj_end)
        mask_early = (times >= adj_start) & (times < adj_start + 70.0)
        mask_climax = (times >= adj_start + 70.0) & (times <= adj_end)
        seg_rms = rms_smooth[mask_full]
        early_rms = rms_smooth[mask_early]
        climax_rms = rms_smooth[mask_climax]
        if len(seg_rms) == 0 or len(early_rms) == 0 or len(climax_rms) == 0:
            continue

        mean_rms = float(np.mean(seg_rms))
        mean_early = float(np.mean(early_rms))
        mean_climax = float(np.mean(climax_rms))
        p30_climax = float(np.percentile(climax_rms, 30))

        # Strong reward when final 30s (70-100s) carries the soaring chorus climax above earlier 70s
        climax_lift = max(0.0, mean_climax - mean_early)

        idx_s = min(len(rms_short) - 1, int(np.searchsorted(times, adj_start)))
        idx_e = min(len(rms_short) - 1, int(np.searchsorted(times, adj_end)))
        boundary_energy = float(rms_short[idx_s] + rms_short[idx_e]) / 2.0
        boundary_dip = max(0.0, mean_rms - boundary_energy)

        score = 0.50 * mean_climax + 0.25 * p30_climax + 0.45 * climax_lift + 0.15 * boundary_dip

        candidates.append(
            ChorusCandidate(
                start=adj_start,
                end=adj_end,
                duration=TARGET_EXACT_DUR,
                score=score,
                mean_rms=mean_climax,
                boundary_dip=boundary_dip,
            )
        )

    candidates.sort(key=lambda c: c.score, reverse=True)
    if not candidates:
        raise RuntimeError("No 100s climax-aligned chorus candidate found.")

    distinct: list[ChorusCandidate] = []
    for cand in candidates:
        if all(abs(cand.start - d.start) > 10.0 for d in distinct):
            distinct.append(cand)
        if len(distinct) >= 5:
            break

    return distinct[0], distinct, tempo, times, rms_smooth, beat_times


def export_previews(trim_start: float, trim_end: float) -> tuple[float, float]:
    """Export loudness-matched original and warm bass-boosted 100s MP3 clips (1.5s fade-in, 3s fade-out)."""
    duration = trim_end - trim_start
    fade_in = 1.5
    fade_out = 3.0
    fade_out_start = max(fade_in + 1.0, duration - fade_out)

    # Normalize base slice to -15.5 LUFS with -2.5dB true-peak headroom so A/B keeps equal vocal loudness
    orig_filter = (
        f"loudnorm=I=-15.5:TP=-2.5:LRA=10,"
        f"afade=t=in:st=0:d={fade_in:.2f},"
        f"afade=t=out:st={fade_out_start:.3f}:d={fade_out:.2f}"
    )
    run_ffmpeg(
        [
            "-ss",
            f"{trim_start:.3f}",
            "-t",
            f"{duration:.3f}",
            "-i",
            str(INPUT_MP3),
            "-vn",
            "-af",
            orig_filter,
            "-c:a",
            "libmp3lame",
            "-b:a",
            "256k",
            str(OUT_ORIGINAL),
        ]
    )

    # Warm Punchy Bass Boost applied AFTER base normalization so vocals stay crisp & same volume,
    # while 50-130Hz kick/bass blooms cleanly (+5dB shelf + +2.5dB @ 72Hz) without mud or clipping.
    bass_filter = (
        f"loudnorm=I=-15.5:TP=-2.5:LRA=10,"
        f"highpass=f=32,"
        f"bass=g=5.0:f=105:w=0.65,"
        f"equalizer=f=72:t=q:w=1.1:g=2.5,"
        f"equalizer=f=240:t=q:w=1.3:g=-1.2,"
        f"treble=g=1.2:f=4200:w=0.6,"
        f"alimiter=limit=0.85:level=disabled:attack=5:release=60,"
        f"afade=t=in:st=0:d={fade_in:.2f},"
        f"afade=t=out:st={fade_out_start:.3f}:d={fade_out:.2f}"
    )
    run_ffmpeg(
        [
            "-ss",
            f"{trim_start:.3f}",
            "-t",
            f"{duration:.3f}",
            "-i",
            str(INPUT_MP3),
            "-vn",
            "-af",
            bass_filter,
            "-c:a",
            "libmp3lame",
            "-b:a",
            "256k",
            str(OUT_BASS),
        ]
    )

    return probe_duration(OUT_ORIGINAL), probe_duration(OUT_BASS)


def extract_beats_and_plot(
    trim_start: float, trim_end: float, full_times: np.ndarray, full_rms: np.ndarray
) -> dict:
    """
    Analyze preview_bass.mp3 directly so beats.json matches playback millisecond-for-ms,
    compute per-beat normalized energy + sub-bass strength (20-150Hz), and save visual QA plot.
    """
    y_orig, sr = librosa.load(str(OUT_ORIGINAL), sr=44100, mono=True)
    y_bass, _ = librosa.load(str(OUT_BASS), sr=44100, mono=True)

    hop = 512
    tempo_arr, beat_frames = librosa.beat.beat_track(y=y_bass, sr=sr, hop_length=hop)
    bpm = round(float(np.atleast_1d(tempo_arr)[0]), 2)
    beat_times = librosa.frames_to_time(beat_frames, sr=sr, hop_length=hop)

    # Full-band onset/RMS & low-band (20-160 Hz) STFT energy per frame
    S_bass = np.abs(librosa.stft(y_bass, n_fft=2048, hop_length=hop))
    freqs = librosa.fft_frequencies(sr=sr, n_fft=2048)
    low_mask = (freqs >= 25) & (freqs <= 160)

    S_orig = np.abs(librosa.stft(y_orig, n_fft=2048, hop_length=hop))

    rms_total = librosa.feature.rms(S=S_bass)[0]
    bass_band = np.sqrt(np.mean(S_bass[low_mask, :] ** 2, axis=0))
    orig_low_band = np.sqrt(np.mean(S_orig[low_mask, :] ** 2, axis=0))

    # Normalize safely to [0, 1] using 98th percentile to avoid single-spike squashing
    rms_norm = np.clip(rms_total / (np.percentile(rms_total, 98) + 1e-8), 0.0, 1.0)
    bass_norm = np.clip(bass_band / (np.percentile(bass_band, 98) + 1e-8), 0.0, 1.0)

    # Beat-by-beat strength sampled slightly around each beat frame (+/-2 frames)
    beats_out = []
    for idx, (bf, bt) in enumerate(zip(beat_frames, beat_times)):
        lo = max(0, int(bf) - 2)
        hi = min(len(rms_norm), int(bf) + 3)
        strength = float(np.max(rms_norm[lo:hi]))
        bass_val = float(np.max(bass_norm[lo:hi]))
        beats_out.append(
            {
                "index": idx,
                "time": round(float(bt), 3),
                "strength": round(strength, 3),
                "bass": round(bass_val, 3),
                "isDownbeat": (idx % 4 == 0),
            }
        )

    actual_dur = probe_duration(OUT_BASS)
    beats_payload = {
        "sourceTitle": "Có Một Nơi Như Thế - Phan Mạnh Quỳnh",
        "sourceId": "MyOGna7Zzv8",
        "trimStart": round(trim_start, 3),
        "trimEnd": round(trim_end, 3),
        "startFormatted": fmt_mmss_short(trim_start),
        "endFormatted": fmt_mmss_short(trim_end),
        "startExact": fmt_mmss(trim_start),
        "endExact": fmt_mmss(trim_end),
        "duration": round(actual_dur, 3),
        "bpm": bpm,
        "beatCount": len(beats_out),
        "beats": beats_out,
    }

    OUT_BEATS_JSON.parent.mkdir(parents=True, exist_ok=True)
    OUT_BEATS_JSON.write_text(
        json.dumps(beats_payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )

    # Plot full-track chorus selection + clip waveform + original vs bass spectrum
    fig, axes = plt.subplots(3, 1, figsize=(12, 9), dpi=130)
    fig.patch.set_facecolor("#0f0b12")

    # Panel 1: Full-track RMS showing highlighted chorus cut
    ax0 = axes[0]
    ax0.set_facecolor("#18111d")
    ax0.plot(full_times, full_rms, color="#c8b6d6", linewidth=1.2, label="Track Energy")
    ax0.axvspan(
        trim_start,
        trim_end,
        color="#ff4d79",
        alpha=0.28,
        label=f"Selected Chorus ({fmt_mmss_short(trim_start)} -> {fmt_mmss_short(trim_end)})",
    )
    ax0.set_title(
        "Full Track Energy & Selected 100s Window (Chorus in Final 30s)",
        color="#f6eef7",
        fontsize=11,
        pad=8,
    )
    ax0.set_ylabel("RMS", color="#d8c8de")
    ax0.tick_params(colors="#b8a8be")
    ax0.legend(loc="upper left", facecolor="#221728", edgecolor="#4d3556", labelcolor="#f6eef7")

    # Panel 2: Clip waveform + beat markers + peak check
    ax1 = axes[1]
    ax1.set_facecolor("#18111d")
    t_wave = np.linspace(0, len(y_bass) / sr, num=len(y_bass))
    step = max(1, len(y_bass) // 6000)
    ax1.plot(t_wave[::step], y_orig[::step], color="#78b7ff", alpha=0.55, lw=0.7, label="Original")
    ax1.plot(t_wave[::step], y_bass[::step], color="#ff6b93", alpha=0.75, lw=0.7, label="Bass Boosted")
    for b in beats_out:
        ax1.axvline(
            b["time"],
            color="#ffd166" if b["isDownbeat"] else "#8a6d9c",
            alpha=0.55 if b["isDownbeat"] else 0.22,
            lw=1.0 if b["isDownbeat"] else 0.5,
        )
    peak_orig = float(np.max(np.abs(y_orig)))
    peak_bass = float(np.max(np.abs(y_bass)))
    ax1.set_title(
        f"Clip Waveform & Beats (BPM={bpm}, Beats={len(beats_out)}, "
        f"Peak Orig={peak_orig:.3f}, Peak Bass={peak_bass:.3f})",
        color="#f6eef7",
        fontsize=11,
        pad=8,
    )
    ax1.set_ylabel("Amplitude", color="#d8c8de")
    ax1.tick_params(colors="#b8a8be")
    ax1.legend(loc="upper right", facecolor="#221728", edgecolor="#4d3556", labelcolor="#f6eef7")

    # Panel 3: Average frequency spectrum comparison on shared dB reference (25 Hz - 4000 Hz)
    ax2 = axes[2]
    ax2.set_facecolor("#18111d")
    mean_orig = np.mean(S_orig, axis=1) + 1e-9
    mean_bass = np.mean(S_bass, axis=1) + 1e-9
    shared_ref = float(np.max(mean_orig))
    spec_orig_db = librosa.amplitude_to_db(mean_orig, ref=shared_ref)
    spec_bass_db = librosa.amplitude_to_db(mean_bass, ref=shared_ref)
    f_mask = (freqs >= 25) & (freqs <= 4000)
    ax2.semilogx(freqs[f_mask], spec_orig_db[f_mask], color="#78b7ff", lw=1.6, label="Original")
    ax2.semilogx(freqs[f_mask], spec_bass_db[f_mask], color="#ff6b93", lw=1.8, label="Bass Boosted")
    ax2.axvspan(32, 140, color="#ffd166", alpha=0.10, label="Bass Boost Zone (32-140Hz)")
    ax2.set_title("Mean Frequency Spectrum (Log Scale: Sub-Bass -> Vocal Presence)", color="#f6eef7", fontsize=11, pad=8)
    ax2.set_xlabel("Frequency (Hz)", color="#d8c8de")
    ax2.set_ylabel("dB (rel)", color="#d8c8de")
    ax2.tick_params(colors="#b8a8be")
    ax2.legend(loc="lower left", facecolor="#221728", edgecolor="#4d3556", labelcolor="#f6eef7")

    plt.tight_layout(pad=1.6)
    fig.savefig(OUT_PLOT, facecolor=fig.get_facecolor())
    plt.close(fig)

    return {
        "peakOrig": round(peak_orig, 4),
        "peakBass": round(peak_bass, 4),
        "lowBandGainDb": round(
            float(20 * np.log10((np.mean(bass_band) + 1e-9) / (np.mean(orig_low_band) + 1e-9))), 2
        ),
        "payload": beats_payload,
    }


def main() -> None:
    if not INPUT_MP3.exists():
        raise FileNotFoundError(f"Missing input audio: {INPUT_MP3}")

    print(f"Loading {INPUT_MP3} ...")
    y, sr = librosa.load(str(INPUT_MP3), sr=22050, mono=True)
    best, top_list, tempo, full_times, full_rms, _ = find_chorus_window(y, sr)

    print(f"Estimated full-track tempo: {tempo:.2f} BPM")
    print("Top distinct 30-32s chorus candidates:")
    for i, c in enumerate(top_list, start=1):
        print(
            f"  #{i}: {fmt_mmss(c.start)} -> {fmt_mmss(c.end)} "
            f"(dur={c.duration:.2f}s, mean_rms={c.mean_rms:.4f}, score={c.score:.4f})"
        )

    print(f"\nSelected window: {fmt_mmss(best.start)} -> {fmt_mmss(best.end)} ({best.duration:.2f}s)")
    dur_orig, dur_bass = export_previews(best.start, best.end)
    stats = extract_beats_and_plot(best.start, best.end, full_times, full_rms)

    print(f"Exported Original: {OUT_ORIGINAL} ({dur_orig:.2f}s, peak={stats['peakOrig']})")
    print(f"Exported Bass:     {OUT_BASS} ({dur_bass:.2f}s, peak={stats['peakBass']})")
    print(f"Low-band (25-160Hz) boost measured: +{stats['lowBandGainDb']} dB")
    print(f"Saved beats JSON:  {OUT_BEATS_JSON} ({stats['payload']['beatCount']} beats @ {stats['payload']['bpm']} BPM)")
    print(f"Saved QA plot:     {OUT_PLOT}")


if __name__ == "__main__":
    main()
