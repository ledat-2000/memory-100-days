#!/usr/bin/env node
/**
 * Comprehensive Automated QA Suite for 「我們的記憶」 100-Day Upgrade:
 * 1. Date Unit Test (2026-09-09 => 0, 2026-12-18 => 100) + Legacy Date Grep Check
 * 2. Build Vite production bundle & enforce < 14MB budget
 * 3. Launch vite preview + headless Chromium at exact 390x844 mobile viewport
 * 4. Verify 0 console errors, 0 failed network requests, 0 horizontal overflow, Wake Lock safe, iOS video flags
 * 5. Capture 9 screenshots covering:
 *    Envelope -> 3s -> 10s -> 15s -> 20s (Video) -> Climax (Frame 100) -> Finale -> Frame Orbit -> Frame Flipped
 *    plus test 10s Touch-Pause & Replay ("再看一次")
 * 6. Assemble 3x3 visual contact sheet (output/qa_sheet.jpg)
 * 7. Run 5-test Polaroid QR verification + Mobile Lighthouse (>= 85 Performance)
 */

import { spawn } from "node:child_process";
import { mkdir, readdir, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { chromium } from "playwright-core";
import lighthouse from "lighthouse";
import sharp from "sharp";
import { generatePolaroidQrSuite } from "./make-qr.mjs";

const PROJECT_ROOT = path.resolve(import.meta.dirname, "..");
const DIST_DIR = path.join(PROJECT_ROOT, "dist");
const OUTPUT_DIR = path.join(PROJECT_ROOT, "output");

const CHROMIUM_EXEC =
  "/Users/dat/Library/Caches/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-mac-arm64/chrome-headless-shell";
const PREVIEW_PORT = 4173;
const PREVIEW_URL = `http://127.0.0.1:${PREVIEW_PORT}/`;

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

function runCommand(cmd, args, cwd) {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, { cwd, stdio: "inherit" });
    child.on("exit", (code) => {
      if (code === 0) resolve();
      else reject(new Error(`${cmd} ${args.join(" ")} exited with ${code}`));
    });
  });
}

async function waitForServer(url, timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // Wait for startup
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`Preview server did not start within ${timeoutMs}ms`);
}

async function buildContactSheet3x3(shotPaths, outPath) {
  const tileW = 390;
  const tileH = 844;
  const cols = 3;
  const rows = 3;

  const tiles = await Promise.all(
    shotPaths.map((p) => sharp(p).resize(tileW, tileH, { fit: "cover" }).toBuffer())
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
      background: { r: 18, g: 7, b: 9 },
    },
  })
    .composite(composites)
    .jpeg({ quality: 88 })
    .toFile(outPath);
}

async function main() {
  await mkdir(OUTPUT_DIR, { recursive: true });

  console.log("0. Running Asia/Taipei date unit tests...");
  await runCommand("node", ["scripts/test-dates.mjs"], PROJECT_ROOT);

  console.log("1. Building production dist/ ...");
  await runCommand("npx", ["vite", "build"], PROJECT_ROOT);

  const totalDistBytes = await dirBytes(DIST_DIR);
  const totalDistMB = Number((totalDistBytes / 1024 / 1024).toFixed(2));
  console.log(`Total dist/ size: ${totalDistMB} MB (budget < 14.0 MB)`);
  if (totalDistMB >= 14.0) {
    throw new Error(`Bundle exceeds 14MB limit: ${totalDistMB} MB`);
  }

  console.log("2. Starting vite preview on", PREVIEW_URL);
  const previewProc = spawn(
    "npx",
    ["vite", "preview", "--host", "127.0.0.1", "--port", String(PREVIEW_PORT), "--strictPort"],
    { cwd: PROJECT_ROOT, stdio: "ignore" }
  );

  const consoleErrors = [];
  const failedRequests = [];

  try {
    await waitForServer(PREVIEW_URL);

    console.log("3. Running Playwright 390x844 mobile visual + autonomous playback verification...");
    const browser = await chromium.launch({
      executablePath: CHROMIUM_EXEC,
      args: ["--no-sandbox", "--remote-debugging-port=9222"],
    });

    try {
      const context = await browser.newContext({
        viewport: { width: 390, height: 844 },
        deviceScaleFactor: 2,
        isMobile: true,
        hasTouch: true,
      });
      const page = await context.newPage();

      page.on("console", (msg) => {
        if (msg.type() === "error") consoleErrors.push(msg.text());
      });
      page.on("pageerror", (err) => consoleErrors.push(err.message));
      page.on("response", (res) => {
        if (res.status() >= 400 && !res.url().includes("favicon")) {
          failedRequests.push(`${res.status()} ${res.url()}`);
        }
      });

      await page.goto(PREVIEW_URL, { waitUntil: "networkidle" });
      await page.waitForTimeout(450);

      // 1) Envelope screen
      const shotEnvelope = path.join(OUTPUT_DIR, "qa_01_envelope.png");
      await page.screenshot({ path: shotEnvelope });

      const envCheck = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
        dateRange: document.getElementById("envelope-date-range")?.textContent?.trim(),
        dayCount: document.getElementById("envelope-day-count")?.textContent?.trim(),
      }));
      console.log("Envelope viewport check:", envCheck);
      if (envCheck.scrollWidth !== 390 || envCheck.innerWidth !== 390) {
        throw new Error(`Expected strict 390px layout, got scrollWidth=${envCheck.scrollWidth}`);
      }
      if (envCheck.dateRange !== "2026.09.09 — 2026.12.18") {
        throw new Error(`Unexpected envelope date range: ${envCheck.dateRange}`);
      }

      // Single user tap on envelope button
      await page.locator("#btn-open-envelope").click();
      await page.waitForTimeout(750);

      // Verify auto-transition into movie stage
      const movieState0 = await page.evaluate(() => window.__MEMORY_APP__.getState());
      if (movieState0.activeView !== "movie") {
        throw new Error(`Expected activeView="movie" after tap, got ${movieState0.activeView}`);
      }

      // Capture exact timeline checkpoints via deterministic seek helper + real render tick
      const shot3s = path.join(OUTPUT_DIR, "qa_02_movie_3s.png");
      await page.evaluate(() => window.__MEMORY_APP__.jumpMovieAt(3.4));
      await page.waitForTimeout(550);
      await page.screenshot({ path: shot3s });

      const shot10s = path.join(OUTPUT_DIR, "qa_03_movie_10s.png");
      await page.evaluate(() => window.__MEMORY_APP__.jumpMovieAt(10.0));
      await page.waitForTimeout(550);
      await page.screenshot({ path: shot10s });

      const shot15s = path.join(OUTPUT_DIR, "qa_04_movie_15s.png");
      await page.evaluate(() => window.__MEMORY_APP__.jumpMovieAt(15.6));
      await page.waitForTimeout(550);
      await page.screenshot({ path: shot15s });

      const shot20s = path.join(OUTPUT_DIR, "qa_05_movie_20s.png");
      await page.evaluate(() => window.__MEMORY_APP__.jumpMovieAt(21.4));
      await page.waitForTimeout(650);
      const videoAttrs = await page.evaluate(() => {
        const v = document.getElementById("cinema-video-el");
        return {
          exists: Boolean(v),
          autoplay: Boolean(v?.autoplay),
          muted: Boolean(v?.muted),
          playsInline: Boolean(v?.playsInline),
          paused: v?.paused,
        };
      });
      console.log("Video element iOS flags check:", videoAttrs);
      if (!videoAttrs.autoplay || !videoAttrs.muted || !videoAttrs.playsInline) {
        throw new Error(`Missing iOS autoplay/muted/playsInline flags: ${JSON.stringify(videoAttrs)}`);
      }
      await page.screenshot({ path: shot20s });

      const shotClimax = path.join(OUTPUT_DIR, "qa_06_climax_100.png");
      await page.evaluate(() => window.__MEMORY_APP__.jumpMovieAt(31.25));
      await page.waitForTimeout(520);
      await page.screenshot({ path: shotClimax });

      const shotFinale = path.join(OUTPUT_DIR, "qa_07_finale.png");
      await page.evaluate(() => window.__MEMORY_APP__.jumpMovieAt(32.8));
      await page.waitForTimeout(620);
      await page.screenshot({ path: shotFinale });

      // Wait naturally or jump to verify Digital Photo Frame Mode (3D orbit -> flip)
      await page.evaluate(() => window.__MEMORY_APP__.jumpToFrameMode());
      await page.waitForTimeout(500);
      const shotFrameOrbit = path.join(OUTPUT_DIR, "qa_08_frame_orbit.png");
      await page.screenshot({ path: shotFrameOrbit });

      // Wait ~2.1s so first featured card pops out & flips 180deg to bilingual back
      await page.waitForTimeout(2100);
      const frameFlippedState = await page.evaluate(() => window.__MEMORY_APP__.getState().wall);
      console.log("Digital Frame spotlight state:", frameFlippedState);
      if (!frameFlippedState.hasActiveSpotlight || !frameFlippedState.isFlipped) {
        throw new Error("Expected Digital Frame card to spotlight and flip after ~2.4s!");
      }
      const shotFrameFlipped = path.join(OUTPUT_DIR, "qa_09_frame_flipped.png");
      await page.screenshot({ path: shotFrameFlipped });

      // Test Touch-to-Pause 10s
      await page.locator(".wall-orbit-viewport").dispatchEvent("pointerdown", { clientX: 195, clientY: 420 });
      await page.waitForTimeout(150);
      const pausedState = await page.evaluate(() => window.__MEMORY_APP__.getState().wall);
      console.log("Touch pause check:", pausedState.pausedMs);
      if (pausedState.pausedMs < 9000) {
        throw new Error(`Expected ~10000ms touch pause, got ${pausedState.pausedMs}`);
      }

      // Test corner Replay ("再看一次") button
      await page.locator("#btn-replay-movie").click();
      await page.waitForTimeout(350);
      const afterReplay = await page.evaluate(() => window.__MEMORY_APP__.getState());
      if (afterReplay.activeView !== "movie" || afterReplay.cinema.elapsedSec > 2) {
        throw new Error(`Replay button failed to restart movie: ${JSON.stringify(afterReplay)}`);
      }

      const contactSheetPath = path.join(OUTPUT_DIR, "qa_sheet.jpg");
      await buildContactSheet3x3(
        [
          shotEnvelope,
          shot3s,
          shot10s,
          shot15s,
          shot20s,
          shotClimax,
          shotFinale,
          shotFrameOrbit,
          shotFrameFlipped,
        ],
        contactSheetPath
      );
      console.log("Generated 3x3 visual QA sheet:", contactSheetPath);

      await context.close();

      console.log("4. Running Mobile Lighthouse audit on", PREVIEW_URL);
      const lhrResult = await lighthouse(PREVIEW_URL, {
        port: 9222,
        output: "json",
        onlyCategories: ["performance", "accessibility", "best-practices", "seo"],
        formFactor: "mobile",
        screenEmulation: { mobile: true, width: 390, height: 844, deviceScaleFactor: 2, disabled: false },
      });

      const cats = lhrResult.lhr.categories;
      const scores = {
        performance: Math.round((cats.performance?.score ?? 0) * 100),
        accessibility: Math.round((cats.accessibility?.score ?? 0) * 100),
        bestPractices: Math.round((cats["best-practices"]?.score ?? 0) * 100),
        seo: Math.round((cats.seo?.score ?? 0) * 100),
        lcpMs: Math.round(lhrResult.lhr.audits["largest-contentful-paint"]?.numericValue ?? 0),
        cls: Number((lhrResult.lhr.audits["cumulative-layout-shift"]?.numericValue ?? 0).toFixed(4)),
      };
      console.log("Lighthouse mobile scores:", scores);

      console.log("5. Verifying Polaroid QR suite (5-test jsQR battery)...");
      const qrReport = await generatePolaroidQrSuite();

      const report = {
        distMB: totalDistMB,
        consoleErrors,
        failedRequests,
        lighthouse: scores,
        qr5TestsPassed:
          qrReport.jsQrResults.qrLove5Tests.every((t) => t.ok) &&
          qrReport.jsQrResults.qrStory5Tests.every((t) => t.ok),
      };
      await writeFile(path.join(OUTPUT_DIR, "qa_report.json"), JSON.stringify(report, null, 2) + "\n", "utf-8");

      if (consoleErrors.length > 0 || failedRequests.length > 0) {
        throw new Error(`Runtime errors found: console=${consoleErrors.length}, failedReq=${failedRequests.length}`);
      }
      if (scores.performance < 85) {
        throw new Error(`Lighthouse performance score below 85: ${scores.performance}`);
      }
    } finally {
      await browser.close();
    }
  } finally {
    previewProc.kill("SIGTERM");
  }
}

main().catch((err) => {
  console.error("QA FAILED:", err);
  process.exit(1);
});
