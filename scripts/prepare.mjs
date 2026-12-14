#!/usr/bin/env node
/**
 * Prepare optimized web assets from /Users/dat/Desktop/我們的記憶/_web/ (strictly read-only):
 * - Parallel Sharp WebP generation (1200px full + 400px thumb + rotated p03/p04 + hero JPG)
 * - Extract dominant palette color per photo for ambient glow syncing
 * - Trim v01.mp4 (33.6s -> 37.6s) with macOS h264_videotoolbox + poster frame
 * - Export mobile-optimized bgm.m4a + bgm.mp3 from approved bass-boosted audio
 * - Emit src/media-manifest.json with exact dimensions for zero-CLS rendering
 */

import { execFile } from "node:child_process";
import { mkdir, readFile, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";
import sharp from "sharp";

const execFileAsync = promisify(execFile);

const PROJECT_ROOT = path.resolve(import.meta.dirname, "..");
const SOURCE_WEB_DIR = "/Users/dat/Desktop/我們的記憶/_web";
const AUDIO_BASS_SRC = path.join(PROJECT_ROOT, "audio_src", "preview_bass.mp3");
const PHOTOS_JSON_PATH = path.join(PROJECT_ROOT, "src", "photos.json");
const MANIFEST_OUT_PATH = path.join(PROJECT_ROOT, "src", "media-manifest.json");

const PUBLIC_DIR = path.join(PROJECT_ROOT, "public");
const FULL_DIR = path.join(PUBLIC_DIR, "assets", "full");
const THUMB_DIR = path.join(PUBLIC_DIR, "assets", "thumb");
const BLUR_DIR = path.join(PUBLIC_DIR, "assets", "blur");
const ORIGINAL_DIR = path.join(PUBLIC_DIR, "assets", "original");
const JPG_DIR = path.join(PUBLIC_DIR, "assets", "jpg");
const AUDIO_OUT_DIR = path.join(PUBLIC_DIR, "audio");

const NIGHT_BRIGHTEN_IDS = new Set(["p02", "p04", "p05", "p06", "p07", "p08", "p09", "p23"]);

const FFMPEG = "/Users/dat/.local/bin/ffmpeg";
const FFPROBE = "/Users/dat/.local/bin/ffprobe";
const CONCURRENCY = 6;

async function runPool(items, worker, limit = CONCURRENCY) {
  const results = new Array(items.length);
  let cursor = 0;

  async function next() {
    while (cursor < items.length) {
      const idx = cursor++;
      results[idx] = await worker(items[idx], idx);
    }
  }

  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, next));
  return results;
}

function rgbToHex(r, g, b) {
  const clampByte = (v) => Math.max(0, Math.min(255, Math.round(v)));
  return (
    "#" +
    [r, g, b]
      .map((v) => clampByte(v).toString(16).padStart(2, "0"))
      .join("")
  );
}

/** Boost saturation gently on sampled mean color so dark cards get rich romantic aura */
function computeMoodHex(stats) {
  const [rChan, gChan, bChan] = stats.channels;
  let r = rChan.mean;
  let g = gChan.mean;
  let b = bChan.mean;
  const max = Math.max(r, g, b, 1);
  const min = Math.min(r, g, b);
  const mid = (max + min) / 2;
  // Push slightly away from pure gray while keeping nocturnal warmth
  r = mid + (r - mid) * 1.45;
  g = mid + (g - mid) * 1.35;
  b = mid + (b - mid) * 1.45;
  const scale = max > 0 ? Math.min(1.15, 195 / max) : 1;
  return rgbToHex(r * scale, g * scale, b * scale);
}

async function processPhoto(photo, isHero) {
  const inputPath = path.join(SOURCE_WEB_DIR, photo.file);
  const fullOut = path.join(FULL_DIR, `${photo.id}.webp`);
  const thumbOut = path.join(THUMB_DIR, `${photo.id}.webp`);
  const blurOut = path.join(BLUR_DIR, `${photo.id}.webp`);
  const origOut = path.join(ORIGINAL_DIR, `${photo.id}.webp`);

  // Check source existence (never mutate source)
  const rawBuffer = await readFile(inputPath);

  // First apply EXIF auto-orientation, then a separate sharp pass for manual CCW90
  // because chaining .rotate().rotate(-90) on one Sharp instance overwrites the rotation op.
  let orientedBuffer = await sharp(rawBuffer).rotate().toBuffer();
  if (photo.needsRotateCCW90) {
    orientedBuffer = await sharp(orientedBuffer).rotate(-90).toBuffer();
  }

  // Keep un-brightened original in assets/original for night photos (and bake bright version for web)
  let workBuffer = orientedBuffer;
  const isNight = NIGHT_BRIGHTEN_IDS.has(photo.id);
  if (isNight) {
    await sharp(orientedBuffer)
      .resize({ width: 1024, height: 1024, fit: "inside", withoutEnlargement: true })
      .webp({ quality: 80, effort: 4 })
      .toFile(origOut);

    // Gentle shadow/midtone lift (gamma ~1.15) preserving rich highlights & skin tones
    workBuffer = await sharp(orientedBuffer)
      .gamma(1.16)
      .modulate({ brightness: 1.07, saturation: 1.04 })
      .toBuffer();
  }

  const fullPipeline = sharp(workBuffer)
    .resize({ width: 1024, height: 1024, fit: "inside", withoutEnlargement: true })
    .webp({ quality: 82, effort: 5 });

  const thumbPipeline = sharp(workBuffer)
    .resize({ width: 400, height: 400, fit: "inside", withoutEnlargement: true })
    .webp({ quality: 78, effort: 5 });

  const blurPipeline = sharp(workBuffer)
    .resize({ width: 220, height: 220, fit: "inside", withoutEnlargement: true })
    .blur(4.5)
    .webp({ quality: 72, effort: 4 });

  const [fullInfo, thumbInfo, , stats] = await Promise.all([
    fullPipeline.toFile(fullOut),
    thumbPipeline.toFile(thumbOut),
    blurPipeline.toFile(blurOut),
    sharp(workBuffer).resize(64, 64, { fit: "cover" }).stats(),
  ]);

  let fallbackJpg = null;
  if (isHero) {
    const heroJpgOut = path.join(JPG_DIR, `${photo.id}.jpg`);
    await sharp(workBuffer)
      .resize({ width: 1024, height: 1024, fit: "inside", withoutEnlargement: true })
      .jpeg({ quality: 82, mozjpeg: true })
      .toFile(heroJpgOut);
    fallbackJpg = `assets/jpg/${photo.id}.jpg`;
  }

  return {
    id: photo.id,
    chapter: photo.chapter,
    date: photo.date || "",
    displayDate: photo.displayDate || "",
    frameOffset: typeof photo.frameOffset === "number" ? photo.frameOffset : null,
    width: fullInfo.width,
    height: fullInfo.height,
    thumbWidth: thumbInfo.width,
    thumbHeight: thumbInfo.height,
    orientation: fullInfo.width >= fullInfo.height ? "landscape" : "portrait",
    objectPosition: photo.objectPosition || "50% 50%",
    fullSrc: `assets/full/${photo.id}.webp`,
    thumbSrc: `assets/thumb/${photo.id}.webp`,
    blurSrc: `assets/blur/${photo.id}.webp`,
    originalSrc: isNight ? `assets/original/${photo.id}.webp` : null,
    fallbackJpg,
    moodColor: computeMoodHex(stats),
    fullBytes: fullInfo.size,
    thumbBytes: thumbInfo.size,
    isHero: Boolean(isHero),
    hasBakedFrame: photo.id === "p09",
    faces: photo.faces,
  };
}

async function prepareVideo(videoSpec) {
  const inputPath = path.join(SOURCE_WEB_DIR, videoSpec.sourceFile);
  const outMp4 = path.join(PUBLIC_DIR, "assets", "v01.mp4");
  const outPosterWebp = path.join(PUBLIC_DIR, "assets", "v01_poster.webp");
  const outPosterJpg = path.join(JPG_DIR, "v01_poster.jpg");
  const rawFrameTmp = path.join(JPG_DIR, "_v01_frame_tmp.png");

  // Trim 4.0s muted highlight via Apple Silicon hardware encoder h264_videotoolbox
  await execFileAsync(FFMPEG, [
    "-y",
    "-hide_banner",
    "-loglevel",
    "error",
    "-ss",
    String(videoSpec.trimStart),
    "-t",
    String(videoSpec.trimDuration),
    "-i",
    inputPath,
    "-an",
    "-vf",
    "unsharp=3:3:0.35:3:3:0.0",
    "-c:v",
    "h264_videotoolbox",
    "-b:v",
    "850k",
    "-pix_fmt",
    "yuv420p",
    "-movflags",
    "+faststart",
    outMp4,
  ]);

  // Grab crisp poster frame at trimStart + 2.6s (warm composed smile before motion)
  await execFileAsync(FFMPEG, [
    "-y",
    "-hide_banner",
    "-loglevel",
    "error",
    "-ss",
    String(videoSpec.trimStart + 2.6),
    "-i",
    inputPath,
    "-frames:v",
    "1",
    rawFrameTmp,
  ]);

  const frameBuf = await readFile(rawFrameTmp);
  await Promise.all([
    sharp(frameBuf).webp({ quality: 82 }).toFile(outPosterWebp),
    sharp(frameBuf).jpeg({ quality: 82, mozjpeg: true }).toFile(outPosterJpg),
  ]);
  const { unlink } = await import("node:fs/promises");
  await unlink(rawFrameTmp);

  const [{ stdout: probeOut }, mp4Stat] = await Promise.all([
    execFileAsync(FFPROBE, [
      "-v",
      "error",
      "-show_entries",
      "stream=width,height,codec_name:format=duration,bit_rate",
      "-of",
      "json",
      outMp4,
    ]),
    stat(outMp4),
  ]);

  const probe = JSON.parse(probeOut);
  const vStream = probe.streams?.[0] ?? {};
  return {
    id: videoSpec.id,
    src: "assets/v01.mp4",
    posterWebp: "assets/v01_poster.webp",
    posterJpg: "assets/jpg/v01_poster.jpg",
    date: videoSpec.date,
    displayDate: videoSpec.displayDate,
    width: vStream.width || videoSpec.width,
    height: vStream.height || videoSpec.height,
    duration: Number(probe.format?.duration || videoSpec.trimDuration),
    trimStart: videoSpec.trimStart,
    bytes: mp4Stat.size,
  };
}

async function prepareAudio() {
  const outM4a = path.join(AUDIO_OUT_DIR, "bgm.m4a");
  const outMp3 = path.join(AUDIO_OUT_DIR, "bgm.mp3");

  await Promise.all([
    execFileAsync(FFMPEG, [
      "-y",
      "-hide_banner",
      "-loglevel",
      "error",
      "-i",
      AUDIO_BASS_SRC,
      "-c:a",
      "aac",
      "-b:a",
      "80k",
      "-movflags",
      "+faststart",
      outM4a,
    ]),
    execFileAsync(FFMPEG, [
      "-y",
      "-hide_banner",
      "-loglevel",
      "error",
      "-i",
      AUDIO_BASS_SRC,
      "-c:a",
      "libmp3lame",
      "-b:a",
      "80k",
      outMp3,
    ]),
  ]);

  const [m4aStat, mp3Stat] = await Promise.all([stat(outM4a), stat(outMp3)]);
  return {
    m4aSrc: "audio/bgm.m4a",
    mp3Src: "audio/bgm.mp3",
    m4aBytes: m4aStat.size,
    mp3Bytes: mp3Stat.size,
  };
}

async function main() {
  const photosSpec = JSON.parse(await readFile(PHOTOS_JSON_PATH, "utf-8"));
  await Promise.all([
    mkdir(FULL_DIR, { recursive: true }),
    mkdir(THUMB_DIR, { recursive: true }),
    mkdir(BLUR_DIR, { recursive: true }),
    mkdir(ORIGINAL_DIR, { recursive: true }),
    mkdir(JPG_DIR, { recursive: true }),
    mkdir(AUDIO_OUT_DIR, { recursive: true }),
  ]);

  // Keep deterministic chronological order in generated manifest (dated ascending, undated before climax)
  const sortedSpecPhotos = [...photosSpec.photos].sort((a, b) => {
    const da = a.date || "9999-12-31";
    const db = b.date || "9999-12-31";
    if (da !== db) return da.localeCompare(db);
    return a.id.localeCompare(b.id);
  });

  const heroId = photosSpec.meta.heroPhotoId;
  console.log(`Preparing ${sortedSpecPhotos.length} photos (Hero=${heroId}), video v01, and 100s bass-boost audio...`);

  const [processedPhotos, processedVideo, processedAudio] = await Promise.all([
    runPool(sortedSpecPhotos, (p) => processPhoto(p, p.id === heroId)),
    prepareVideo(photosSpec.meta.video),
    prepareAudio(),
  ]);

  const imgBytes = processedPhotos.reduce((acc, p) => acc + p.fullBytes + p.thumbBytes, 0);
  const totalPublicBytes =
    imgBytes + processedVideo.bytes + processedAudio.m4aBytes + processedAudio.mp3Bytes;

  const manifest = {
    generatedAt: new Date().toISOString(),
    heroPhotoId: heroId,
    featuredByChapter: photosSpec.meta.featuredByChapter,
    chapters: photosSpec.chapters,
    photos: processedPhotos,
    video: processedVideo,
    audio: processedAudio,
    stats: {
      photoCount: processedPhotos.length,
      imagesMB: Number((imgBytes / 1024 / 1024).toFixed(2)),
      videoKB: Math.round(processedVideo.bytes / 1024),
      audioTotalKB: Math.round((processedAudio.m4aBytes + processedAudio.mp3Bytes) / 1024),
      approxAssetsMB: Number((totalPublicBytes / 1024 / 1024).toFixed(2)),
    },
  };

  await writeFile(MANIFEST_OUT_PATH, JSON.stringify(manifest, null, 2) + "\n", "utf-8");
  console.log("Prepared media manifest:", manifest.stats);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
