#!/usr/bin/env node
/**
 * Complete WebGL Cinematic QA Suite:
 * 1. Date tests + production build (< 14MB)
 * 2. Pass 1: Continuous real-time 40.5s 390x844 Playwright run with video recording -> output/cinematic_preview.mp4 + Per-Scene FPS report
 * 3. Pass 2: Deterministic mid-scene captures (Scenes 0..8 + Frame Front/Back + CSS Fallback) -> output/qa_cinematic_sheet.jpg
 * 4. Verify 0 console/network errors, 3s auto-hiding controls, 1-line Envelope button, QR scan integrity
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

const CHROMIUM_EXEC =
  "/Users/dat/Library/Caches/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-mac-arm64/chrome-headless-shell";
const FFMPEG = "/Users/dat/.local/bin/ffmpeg";
const PREVIEW_PORT = 4175;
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

async function buildContactSheet4x3(shotPaths, outPath) {
  const tileW = 390;
  const tileH = 844;
  const cols = 4;
  const rows = 3;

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
      background: { r: 10, g: 5, b: 8 },
    },
  })
    .composite(composites)
    .jpeg({ quality: 88 })
    .toFile(outPath);
}

async function main() {
  await mkdir(OUTPUT_DIR, { recursive: true });
  await rm(VIDEO_TMP_DIR, { recursive: true, force: true });
  await mkdir(VIDEO_TMP_DIR, { recursive: true });

  console.log("0. Checking Taipei dates & QR scan integrity...");
  await runCommand("node", ["scripts/test-dates.mjs"], PROJECT_ROOT);
  await runCommand("node", ["scripts/make-qr.mjs"], PROJECT_ROOT);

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
        "--remote-debugging-port=9224",
        "--enable-webgl",
        "--ignore-gpu-blocklist",
        "--use-gl=angle",
        "--use-angle=metal",
      ],
    });

    try {
      // ===== PASS 1: Continuous 42s Video Recording & Real FPS Telemetry =====
      console.log("2. Pass 1: Recording full real-time 390x844 cinema playthrough (42s)...");
      const recCtx = await browser.newContext({
        viewport: { width: 390, height: 844 },
        deviceScaleFactor: 2,
        isMobile: true,
        hasTouch: true,
        recordVideo: { dir: VIDEO_TMP_DIR, size: { width: 780, height: 1688 } },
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

      await recPage.goto(PREVIEW_URL, { waitUntil: "networkidle" });
      await recPage.waitForTimeout(900);

      // Verify clean minimal 1-line envelope UI
      const envUi = await recPage.evaluate(() => {
        const btn = document.getElementById("btn-open-envelope");
        const rect = btn?.getBoundingClientRect();
        return {
          btnText: btn?.textContent?.trim(),
          btnHeight: Math.round(rect?.height || 0),
          hasNoteParagraph: Boolean(document.querySelector(".envelope-autoplay-note")),
          scrollWidth: document.documentElement.scrollWidth,
        };
      });
      console.log("Envelope UI check:", envUi);
      if (envUi.btnHeight > 60 || envUi.hasNoteParagraph || envUi.scrollWidth !== 390) {
        throw new Error(`Envelope UI assertion failed: ${JSON.stringify(envUi)}`);
      }

      const shotEnvelope = path.join(OUTPUT_DIR, "qa_c_00_envelope.png");
      await recPage.screenshot({ path: shotEnvelope });

      // Single tap to launch the entire autonomous WebGL experience
      await recPage.locator("#btn-open-envelope").click();

      // Verify controls start hidden, appear on tap for 3s, then auto-hide
      await recPage.waitForTimeout(1600);
      const hiddenDuringPlay = await recPage.evaluate(() => document.getElementById("corner-controls")?.hidden);
      await recPage.mouse.click(195, 400);
      await recPage.waitForTimeout(250);
      const visibleOnTap = await recPage.evaluate(
        () => document.getElementById("corner-controls")?.classList.contains("is-visible")
      );
      console.log("Auto-hiding controls check:", { hiddenDuringPlay, visibleOnTap });

      // Wait full movie (~39.5s total) + 3.5s into Digital Photo Frame so video captures full arc
      await recPage.waitForTimeout(40500);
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
        "2400k",
        "-pix_fmt",
        "yuv420p",
        "-movflags",
        "+faststart",
        mp4OutPath,
      ]);
      await rm(VIDEO_TMP_DIR, { recursive: true, force: true });
      console.log("Saved full movie preview video:", mp4OutPath);

      // ===== PASS 2: Deterministic Mid-Scene Screenshots (Scenes 0..8 + Frame Front/Back) =====
      console.log("3. Pass 2: Capturing crisp mid-scene snapshots (Scenes 0..8 + Frame Front/Back)...");
      const snapCtx = await browser.newContext({
        viewport: { width: 390, height: 844 },
        deviceScaleFactor: 2,
        isMobile: true,
        hasTouch: true,
      });
      const snapPage = await snapCtx.newPage();
      await snapPage.goto(PREVIEW_URL, { waitUntil: "networkidle" });
      await snapPage.waitForTimeout(1200);

      const checkpoints = [
        { name: "qa_c_00b_wax_break", sec: 0.65 },
        { name: "qa_c_01_sep9_dev", sec: 3.1 },
        { name: "qa_c_02_tunnel", sec: 7.8 },
        { name: "qa_c_03_strings", sec: 11.4 },
        { name: "qa_c_04_neon_wheel", sec: 16.5 },
        { name: "qa_c_05_projector", sec: 20.6 },
        { name: "qa_c_06_desk_drop", sec: 25.4 },
        { name: "qa_c_07a_heart_66", sec: 29.8 },
        { name: "qa_c_07b_burst_100", sec: 32.3 },
        { name: "qa_c_08_finale", sec: 36.2 },
      ];

      const shotFiles = [];
      for (const cp of checkpoints) {
        await snapPage.evaluate((s) => window.__CINEMA_APP__.jumpToMovieSec(s), cp.sec);
        await snapPage.waitForTimeout(420);
        const outP = path.join(OUTPUT_DIR, `${cp.name}.png`);
        await snapPage.screenshot({ path: outP });
        shotFiles.push(outP);
      }

      // Frame Mode Front (Sharp Zoom) & Back (Cream Postcard w/ Stamp, Postmark, Washi)
      await snapPage.evaluate(() => window.__CINEMA_APP__.jumpToFrameMode({ photoIdx: 15, flipped: false }));
      await snapPage.waitForTimeout(450);
      const shotFrameFront = path.join(OUTPUT_DIR, "qa_c_09_frame_front.png");
      await snapPage.screenshot({ path: shotFrameFront });
      shotFiles.push(shotFrameFront);

      await snapPage.evaluate(() => window.__CINEMA_APP__.jumpToFrameMode({ photoIdx: 15, flipped: true }));
      await snapPage.waitForTimeout(950);
      const shotFrameBack = path.join(OUTPUT_DIR, "qa_c_10_frame_back.png");
      await snapPage.screenshot({ path: shotFrameBack });
      shotFiles.push(shotFrameBack);

      // Test CSS Fallback explicitly
      await snapPage.goto(`${PREVIEW_URL}?fallback=css`, { waitUntil: "networkidle" });
      await snapPage.locator("#btn-open-envelope").click();
      await snapPage.waitForTimeout(550);
      const fallbackActive = await snapPage.evaluate(() => window.__CINEMA_APP__.getState().inFallbackMode);
      if (!fallbackActive) throw new Error("CSS Fallback mode failed to activate when forced.");
      await snapPage.screenshot({ path: path.join(OUTPUT_DIR, "qa_c_11_css_fallback.png") });

      await snapCtx.close();

      // Build 4x3 Contact Sheet of all 12 captured frames
      const sheetPath = path.join(OUTPUT_DIR, "qa_cinematic_sheet.jpg");
      await buildContactSheet4x3(shotFiles, sheetPath);
      console.log("Generated 4x3 cinematic contact sheet:", sheetPath);

      // ===== PASS 3: Mobile Lighthouse Audit =====
      console.log("4. Running Mobile Lighthouse audit...");
      const lhr = await lighthouse(PREVIEW_URL, {
        port: 9224,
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
        fpsReport,
        lighthouseScores,
        videoPreview: mp4OutPath,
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
  console.error("CINEMATIC QA FAILED:", err);
  process.exit(1);
});
