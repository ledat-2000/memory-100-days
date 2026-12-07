#!/usr/bin/env node
/**
 * Ballad MV Romantic QA Suite:
 * 1. Date integrity check + Vite production build
 * 2. Pass 1: Continuous real-time 390x844 playback recording -> output/cinematic_preview.mp4 + Per-Scene FPS report
 * 3. Extract 20 frames at every 2 seconds from real MP4 playback -> output/qa_romantic_sheet.jpg (check blank/overlap/timing)
 * 4. Pass 2: Deterministic mid-scene snapshots (Scenes 0..8 + Frame Front/Back) -> output/qa_cinematic_sheet.jpg
 * 5. Pass 3: Mobile Lighthouse Audit + blackdetect check on MP4
 */

import { execFile, spawn } from "node:child_process";
import { mkdir, readdir, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";
import { chromium } from "playwright-core";
import lighthouse from "lighthouse";
import sharp from "sharp";

const execFileAsync = promisify(execFile);

const PROJECT_ROOT = path.resolve(import.meta.dirname, "..");
const DIST_DIR = path.join(PROJECT_ROOT, "dist");
const OUTPUT_DIR = path.join(PROJECT_ROOT, "output");
const VIDEO_TMP_DIR = path.join(OUTPUT_DIR, "_rec_tmp");
const INTERVAL_TMP_DIR = path.join(OUTPUT_DIR, "_every2s_tmp");

const CHROMIUM_EXEC =
  "/Users/dat/Library/Caches/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-mac-arm64/chrome-headless-shell";
const FFMPEG = "/Users/dat/.local/bin/ffmpeg";
const PREVIEW_PORT = 4176;
const PREVIEW_URL = `http://127.0.0.1:${PREVIEW_PORT}/`;

function runCommand(cmd, args, cwd) {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, { cwd, stdio: "inherit" });
    child.on("exit", (code) => {
      if (code === 0) resolve();
      else reject(new Error(`${cmd} ${args.join(" ")} exited with ${code}`));
    });
  });
}

async function dirBytes(dir) {
  let total = 0;
  const entries = await readdir(dir, { withFileTypes: true });
  for (const e of entries) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) total += await dirBytes(full);
    else total += (await stat(full)).size;
  }
  return total;
}

async function waitForServer(url, timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {}
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`Preview server timeout: ${url}`);
}

async function buildGridContactSheet(shotPaths, outPath, cols = 4, rows = 3) {
  const tileW = 390;
  const tileH = 844;
  const tiles = await Promise.all(
    shotPaths.slice(0, cols * rows).map((p) =>
      sharp(p).resize(tileW, tileH, { fit: "cover" }).toBuffer()
    )
  );
  const composites = tiles.map((buf, idx) => ({
    input: buf,
    left: (idx % cols) * tileW,
    top: Math.floor(idx / cols) * tileH,
  }));
  await sharp({
    create: {
      width: cols * tileW,
      height: rows * tileH,
      channels: 3,
      background: { r: 26, g: 13, b: 16 },
    },
  })
    .composite(composites)
    .jpeg({ quality: 88 })
    .toFile(outPath);
}

async function main() {
  await mkdir(OUTPUT_DIR, { recursive: true });
  await rm(VIDEO_TMP_DIR, { recursive: true, force: true });
  await rm(INTERVAL_TMP_DIR, { recursive: true, force: true });
  await mkdir(VIDEO_TMP_DIR, { recursive: true });
  await mkdir(INTERVAL_TMP_DIR, { recursive: true });

  console.log("0. Checking Taipei dates...");
  await runCommand("node", ["scripts/test-dates.mjs"], PROJECT_ROOT);

  console.log("1. Building production dist/ ...");
  await runCommand("npx", ["vite", "build"], PROJECT_ROOT);
  const totalDistMB = Number(((await dirBytes(DIST_DIR)) / 1024 / 1024).toFixed(2));
  console.log(`Total dist/: ${totalDistMB} MB`);

  const previewProc = spawn(
    "npx",
    ["vite", "preview", "--host", "127.0.0.1", "--port", String(PREVIEW_PORT), "--strictPort"],
    { cwd: PROJECT_ROOT, stdio: "ignore" }
  );

  const consoleErrors = [];
  const failedRequests = [];

  try {
    await waitForServer(PREVIEW_URL);

    const browser = await chromium.launch({
      executablePath: CHROMIUM_EXEC,
      args: [
        "--no-sandbox",
        "--remote-debugging-port=9225",
        "--enable-webgl",
        "--ignore-gpu-blocklist",
        "--use-gl=angle",
        "--use-angle=metal",
      ],
    });

    try {
      // ===== PASS 1: Continuous Real-Time MP4 Recording =====
      console.log("2. Pass 1: Recording real-time 390x844 Ballad MV (~42.5s)...");
      const recCtx = await browser.newContext({
        viewport: { width: 390, height: 844 },
        deviceScaleFactor: 1,
        isMobile: true,
        hasTouch: true,
        recordVideo: { dir: VIDEO_TMP_DIR, size: { width: 390, height: 844 } },
      });
      const recPage = await recCtx.newPage();
      const recordedVideo = recPage.video();

      recPage.on("console", (msg) => {
        if (msg.type() === "error") consoleErrors.push(msg.text());
      });
      recPage.on("pageerror", (err) => consoleErrors.push(err.message));
      recPage.on("response", (res) => {
        if (res.status() >= 400 && !res.url().includes("favicon")) {
          failedRequests.push(`${res.status()} ${res.url()}`);
        }
      });

      const pageStartMs = Date.now();
      await recPage.goto(PREVIEW_URL, { waitUntil: "networkidle" });
      await recPage.waitForTimeout(1100);

      const shotEnvelope = path.join(OUTPUT_DIR, "qa_c_00_envelope.png");
      await recPage.screenshot({ path: shotEnvelope });

      const clickOffsetSec = Number(((Date.now() - pageStartMs) / 1000).toFixed(2));
      await recPage.locator("#btn-open-envelope").click();

      // Record full 39.8s ballad movie + 2.5s of Frame Mode
      await recPage.waitForTimeout(42300);
      const fpsReport = await recPage.evaluate(() => window.__CINEMA_APP__.getState().fps);
      console.log("Per-Scene Live FPS Telemetry:", fpsReport);

      await recCtx.close();
      const rawWebmPath = await recordedVideo.path();
      const mp4OutPath = path.join(OUTPUT_DIR, "cinematic_preview.mp4");
      await execFileAsync(FFMPEG, [
        "-y",
        "-hide_banner",
        "-loglevel",
        "error",
        "-i",
        rawWebmPath,
        "-c:v",
        "h264_videotoolbox",
        "-b:v",
        "2800k",
        "-pix_fmt",
        "yuv420p",
        "-movflags",
        "+faststart",
        mp4OutPath,
      ]);
      await rm(VIDEO_TMP_DIR, { recursive: true, force: true });
      console.log("Saved Ballad MV preview MP4:", mp4OutPath);

      // Extract 20 snapshots across every 2 seconds directly from real MP4 playback!
      const intervalPaths = [];
      // Frame 0: Envelope; Frames 1..19: clickOffset + 0.6s, +2s, +4s, ..., +38s
      const sampleTimes = [Math.max(0.2, clickOffsetSec - 0.3)];
      for (let m = 0; m < 19; m++) {
        sampleTimes.push(Number((clickOffsetSec + 0.6 + m * 2.0).toFixed(2)));
      }
      for (let i = 0; i < sampleTimes.length; i++) {
        const frameOut = path.join(INTERVAL_TMP_DIR, `s_${String(i).padStart(2, "0")}.png`);
        const label = i === 0 ? "Envelope" : `t=${(0.6 + (i - 1) * 2.0).toFixed(1)}s`;
        await execFileAsync(FFMPEG, [
          "-y",
          "-hide_banner",
          "-loglevel",
          "error",
          "-ss",
          String(sampleTimes[i]),
          "-i",
          mp4OutPath,
          "-frames:v",
          "1",
          "-vf",
          `drawtext=text='${label}':x=12:y=12:fontsize=18:fontcolor=white:box=1:boxcolor=0x1a0d10@0.78`,
          frameOut,
        ]);
        intervalPaths.push(frameOut);
      }

      const romanticSheetPath = path.join(OUTPUT_DIR, "qa_romantic_sheet.jpg");
      await buildGridContactSheet(intervalPaths, romanticSheetPath, 5, 4);
      await rm(INTERVAL_TMP_DIR, { recursive: true, force: true });
      console.log("Generated 20-frame every-2s contact sheet:", romanticSheetPath);

      // Run FFmpeg blackdetect on MP4 to confirm zero solid black gaps >= 0.3s
      const { stderr: blackLog } = await execFileAsync(FFMPEG, [
        "-i",
        mp4OutPath,
        "-vf",
        "blackdetect=d=0.3:pic_th=0.92:pix_th=0.06",
        "-an",
        "-f",
        "null",
        "-",
      ]);
      const blackHits = (blackLog || "").match(/black_start:[^\n]+/g) || [];
      console.log("FFmpeg blackdetect hits (>=0.3s):", blackHits);

      // ===== PASS 2: Deterministic Mid-Scene Snapshots =====
      console.log("3. Pass 2: Capturing crisp mid-scene checkpoints (Scenes 0..8 + Frame Mode)...");
      const snapCtx = await browser.newContext({
        viewport: { width: 390, height: 844 },
        deviceScaleFactor: 2,
        isMobile: true,
        hasTouch: true,
      });
      const snapPage = await snapCtx.newPage();
      await snapPage.goto(PREVIEW_URL, { waitUntil: "networkidle" });
      await snapPage.waitForTimeout(1000);

      const checkpoints = [
        { name: "qa_c_00b_wax_melt", sec: 0.75 },
        { name: "qa_c_01_sep9_dust", sec: 4.8 },
        { name: "qa_c_02_sept_main", sec: 7.0 },
        { name: "qa_c_03_oct_string", sec: 14.7 },
        { name: "qa_c_04_nov_snow", sec: 19.6 },
        { name: "qa_c_05_video", sec: 26.2 },
        { name: "qa_c_06_best_cap", sec: 29.5 },
        { name: "qa_c_07a_heart_66", sec: 33.4 },
        { name: "qa_c_07b_lanterns_100", sec: 35.4 },
        { name: "qa_c_08_finale", sec: 38.4 },
      ];

      const shotFiles = [];
      for (const cp of checkpoints) {
        await snapPage.evaluate((s) => window.__CINEMA_APP__.jumpToMovieSec(s), cp.sec);
        await snapPage.waitForTimeout(450);
        const outP = path.join(OUTPUT_DIR, `${cp.name}.png`);
        await snapPage.screenshot({ path: outP });
        shotFiles.push(outP);
      }

      await snapPage.evaluate(() => window.__CINEMA_APP__.jumpToFrameMode({ photoIdx: 15, flipped: false }));
      await snapPage.waitForTimeout(450);
      const shotFrameFront = path.join(OUTPUT_DIR, "qa_c_09_frame_front.png");
      await snapPage.screenshot({ path: shotFrameFront });
      shotFiles.push(shotFrameFront);

      await snapPage.evaluate(() => window.__CINEMA_APP__.jumpToFrameMode({ photoIdx: 15, flipped: true }));
      await snapPage.waitForTimeout(900);
      const shotFrameBack = path.join(OUTPUT_DIR, "qa_c_10_frame_back.png");
      await snapPage.screenshot({ path: shotFrameBack });
      shotFiles.push(shotFrameBack);

      await snapCtx.close();

      const sheetPath = path.join(OUTPUT_DIR, "qa_cinematic_sheet.jpg");
      await buildGridContactSheet(shotFiles, sheetPath, 4, 3);
      console.log("Generated 4x3 mid-scene sheet:", sheetPath);

      // ===== PASS 3: Mobile Lighthouse Audit =====
      console.log("4. Running Mobile Lighthouse audit...");
      const lhr = await lighthouse(PREVIEW_URL, {
        port: 9225,
        output: "json",
        onlyCategories: ["performance", "accessibility", "best-practices", "seo"],
        formFactor: "mobile",
        screenEmulation: { mobile: true, width: 390, height: 844, deviceScaleFactor: 2, disabled: false },
      });
      const cats = lhr.lhr.categories;
      const lighthouseScores = {
        performance: Math.round((cats.performance?.score ?? 0) * 100),
        accessibility: Math.round((cats.accessibility?.score ?? 0) * 100),
        bestPractices: Math.round((cats["best-practices"]?.score ?? 0) * 100),
        seo: Math.round((cats.seo?.score ?? 0) * 100),
        cls: Number((lhr.lhr.audits["cumulative-layout-shift"]?.numericValue ?? 0).toFixed(4)),
      };
      console.log("Mobile Lighthouse:", lighthouseScores);

      const finalReport = {
        distMB: totalDistMB,
        consoleErrors,
        failedRequests,
        blackHits,
        fpsReport,
        lighthouseScores,
        videoPreview: mp4OutPath,
        romanticEvery2sSheet: romanticSheetPath,
        contactSheet: sheetPath,
      };
      await writeFile(
        path.join(OUTPUT_DIR, "qa_cinematic_report.json"),
        JSON.stringify(finalReport, null, 2) + "\n",
        "utf-8"
      );

      if (consoleErrors.length > 0 || failedRequests.length > 0) {
        throw new Error(`Errors found! console=${consoleErrors.length}, net=${failedRequests.length}`);
      }
      if (lighthouseScores.performance < 85) {
        throw new Error(`Lighthouse performance < 85: ${lighthouseScores.performance}`);
      }
    } finally {
      await browser.close();
    }
  } finally {
    previewProc.kill("SIGTERM");
  }
}

main().catch((err) => {
  console.error("ROMANTIC MV QA FAILED:", err);
  process.exit(1);
});
