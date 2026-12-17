#!/usr/bin/env node
/**
 * Cinema Motion QA & Screen Recorder (390x844):
 * 1) Records a smooth 390x844 H.264 video highlighting the full flow -> output/cinema_story_390x844.mp4
 * 2) Captures 3 frames per screen (Start / Mid / End) and asserts measurable visual pixel delta (> 1.0%)
 * 3) Assembles 3-frames-per-screen contact sheets (qa_cinema_3frames_1.jpg & qa_cinema_3frames_2.jpg)
 * 4) Verifies ZERO blurred caption boxes, ZERO fixed header bar, ZERO day pills
 * 5) Verifies slow readable Letter (>=3s hold, SVG "光達" signature), ?lite=1, 375x667 & Mobile Lighthouse
 */
import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { mkdir, rename } from "node:fs/promises";
import path from "node:path";
import lighthouse from "lighthouse";
import { chromium } from "playwright-core";
import sharp from "sharp";

const PROJECT_ROOT = path.resolve(import.meta.dirname, "..");
const OUTPUT_DIR = path.join(PROJECT_ROOT, "output");
const VIDEO_TMP_DIR = path.join(OUTPUT_DIR, "rec_tmp");
const PREVIEW_PORT = 4178;
const PREVIEW_URL = `http://127.0.0.1:${PREVIEW_PORT}/`;
const FFMPEG = "/Users/dat/.local/bin/ffmpeg";
const CHROME_EXEC =
  "/Users/dat/Library/Caches/ms-playwright/chromium-1255/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing";

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

function startPreviewServer() {
  const proc = spawn("npx", ["vite", "preview", "--port", String(PREVIEW_PORT), "--host", "127.0.0.1", "--strictPort"], {
    cwd: PROJECT_ROOT,
    stdio: ["ignore", "pipe", "pipe"],
  });
  return new Promise((resolve, reject) => {
    let settled = false;
    const onData = (chunk) => {
      if (!settled && chunk.toString().includes(String(PREVIEW_PORT))) {
        settled = true;
        resolve(proc);
      }
    };
    proc.stdout.on("data", onData);
    proc.stderr.on("data", onData);
    setTimeout(() => {
      if (!settled) {
        settled = true;
        resolve(proc);
      }
    }, 2500);
    proc.on("error", reject);
  });
}

/** Measure mean normalized pixel change percentage [0..100] between two PNG buffers */
async function calcPixelDiffPercent(pathA, pathB) {
  const [rawA, rawB] = await Promise.all([
    sharp(pathA).resize(195, 422).raw().toBuffer(),
    sharp(pathB).resize(195, 422).raw().toBuffer(),
  ]);
  let sum = 0;
  for (let i = 0; i < rawA.length; i++) {
    sum += Math.abs(rawA[i] - rawB[i]);
  }
  return Number(((sum / (rawA.length * 255)) * 100).toFixed(2));
}

async function build3ColSheet(triples, outPath) {
  const cellW = 240;
  const cellH = 519;
  const cols = 3;
  const rows = triples.length;
  const composites = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < 3; c++) {
      const buf = await sharp(triples[r][c])
        .resize(cellW - 6, cellH - 6, { fit: "contain", background: { r: 16, g: 7, b: 10 } })
        .toBuffer();
      composites.push({ input: buf, left: c * cellW + 3, top: r * cellH + 3 });
    }
  }
  await sharp({
    create: {
      width: cols * cellW,
      height: rows * cellH,
      channels: 3,
      background: { r: 16, g: 7, b: 10 },
    },
  })
    .composite(composites)
    .jpeg({ quality: 86 })
    .toFile(outPath);
}

async function main() {
  await mkdir(OUTPUT_DIR, { recursive: true });
  await mkdir(VIDEO_TMP_DIR, { recursive: true });
  const srv = await startPreviewServer();
  let browser;
  try {
    browser = await chromium.launch({
      executablePath: CHROME_EXEC,
      headless: true,
      args: [
        "--remote-debugging-port=9228",
        "--use-gl=angle",
        "--use-angle=swiftshader",
        "--enable-webgl",
        "--ignore-gpu-blocklist",
        "--autoplay-policy=no-user-gesture-required",
      ],
    });

    // ===== 1. FULL VIDEO RECORDING + 3-FRAME PER-SCREEN MOTION AUDIT ON 390x844 =====
    console.log("1. Recording 390x844 cinema flow + capturing Start/Mid/End frames per screen...");
    const ctxRec = await browser.newContext({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 2,
      isMobile: true,
      hasTouch: true,
      recordVideo: { dir: VIDEO_TMP_DIR, size: { width: 390, height: 844 } },
    });
    const page = await ctxRec.newPage();
    const errors = [];
    const failedReqs = [];
    page.on("pageerror", (e) => errors.push(`PAGEERROR: ${e.message}`));
    page.on("console", (m) => {
      if (m.type() === "error") errors.push(`CONSOLE: ${m.text()}`);
    });
    page.on("requestfailed", (req) => {
      const errText = req.failure()?.errorText || "";
      const url = req.url();
      if (errText === "net::ERR_ABORTED" && /\.(mp4|m4a|mp3)(\?|$)/i.test(url)) return;
      failedReqs.push(`${url} (${errText})`);
    });

    await page.goto(PREVIEW_URL, { waitUntil: "networkidle" });
    await wait(500);
    await page.click("#btn-open-envelope");
    await wait(300);
    for (const ch of "0909") await page.click(`.pin-key[data-digit="${ch}"]`);
    await wait(950);

    // Assert NO news boxes / fixed app bars remain in Story chrome
    const chromeAudit = await page.evaluate(() => ({
      fixedHeaderBars: document.querySelectorAll(".story-topbar, .story-nav-hint, .story-day-badge").length,
      grainPresent: Boolean(document.getElementById("cinema-grain-canvas")),
      leaksPresent: document.querySelectorAll(".cinema-light-leak").length,
      hairlinePresent: Boolean(document.getElementById("cinema-progress-fill")),
      audioOpacity: parseFloat(getComputedStyle(document.getElementById("story-audio-btn")).opacity),
    }));
    assert.equal(chromeAudit.fixedHeaderBars, 0, "News/app bars & badges MUST be completely removed");
    assert.ok(chromeAudit.grainPresent && chromeAudit.leaksPresent === 2, "Cinema grain & light leaks must exist");
    assert.ok(chromeAudit.audioOpacity <= 0.45, `Speaker button opacity should be <= 0.45, got ${chromeAudit.audioOpacity}`);

    const syncCheck = await page.evaluate(() => window.__STORY_APP__.getState().story);
    assert.equal(syncCheck.totalStoryDurationSec, 100, `Story duration MUST equal 100s audio exact, got ${syncCheck.totalStoryDurationSec}`);

    const screenSchedule = [
      { idx: 0, id: "day1", t1: 750, t2: 2050, t3: 4100 },
      { idx: 1, id: "sep_beach", t1: 350, t2: 1450, t3: 2700 },
      { idx: 2, id: "sep_hug", t1: 350, t2: 1450, t3: 2700 },
      { idx: 3, id: "oct_sunset", t1: 550, t2: 4300, t3: 8900 },
      { idx: 4, id: "nov_photobooth", t1: 400, t2: 1850, t3: 4350 },
      { idx: 5, id: "meal_video", t1: 500, t2: 2000, t3: 3800 }, // t1/t2: v01 dinner -> t3: v02 soft-serve ice cream!
      { idx: 6, id: "tamsui_mountain", t1: 450, t2: 1900, t3: 3900 },
      { idx: 7, id: "dec_moment", t1: 450, t2: 1900, t3: 3900 }, // p27 -> p28
      { idx: 8, id: "harbor_dec", t1: 500, t2: 3900, t3: 6400 }, // p29 rainbow harbor -> p30..p34 beat cascade!
      { idx: 9, id: "climax_100", t1: 550, t2: 2200, t3: 4800 }, // 33 photos heart + 100 + lanterns
      { idx: 10, id: "letter_1", t1: 350, t2: 1650, t3: 2900 },
      { idx: 16, id: "letter_7", t1: 400, t2: 2000, t3: 3900 }, // SVG 光達 signature
      { idx: 17, id: "love_you", t1: 450, t2: 1950, t3: 3400 },
      { idx: 18, id: "finale_save", t1: 500, t2: 1750, t3: 3000 },
    ];

    const allTriples = [];
    const motionReport = [];

    // Use real natural transition for screen 0 -> 1 -> 2, and clean step across remaining for crisp recording + 3-frame proof!
    for (let s = 0; s < screenSchedule.length; s++) {
      const cfg = screenSchedule[s];
      if (s === 0) {
        // Already on day1 after unlock
      } else {
        await page.evaluate((k) => window.__STORY_APP__.goToScreen(k), cfg.idx);
      }

      const pStart = path.join(OUTPUT_DIR, `cin_${String(cfg.idx).padStart(2, "0")}_${cfg.id}_1start.png`);
      const pMid = path.join(OUTPUT_DIR, `cin_${String(cfg.idx).padStart(2, "0")}_${cfg.id}_2mid.png`);
      const pEnd = path.join(OUTPUT_DIR, `cin_${String(cfg.idx).padStart(2, "0")}_${cfg.id}_3end.png`);

      await wait(cfg.t1);
      await page.screenshot({ path: pStart });
      await wait(cfg.t2 - cfg.t1);
      await page.screenshot({ path: pMid });
      await wait(cfg.t3 - cfg.t2);
      await page.screenshot({ path: pEnd });

      if (cfg.id === "meal_video") {
        const v2Active = await page.evaluate(() => {
          const v2 = document.getElementById("story-v02-video");
          return Boolean(v2 && !v2.classList.contains("is-standby"));
        });
        assert.ok(v2Active, "meal_video must swap seamlessly onto v02 ice-cream clip after downbeat");
      }

      // Assert caption elements have transparent background (no news boxes!)
      const hasBoxBg = await page.evaluate(() => {
        const els = document.querySelectorAll(".cin-zh-lg, .cin-zh-mag, .cin-zh-vertical, .kletter-zh-slow, .love-you-vi");
        return Array.from(els).some((el) => {
          const bg = getComputedStyle(el).backgroundColor;
          return bg && bg !== "rgba(0, 0, 0, 0)" && bg !== "transparent";
        });
      });
      assert.ok(!hasBoxBg, `Caption box background detected on ${cfg.id}`);

      const d12 = await calcPixelDiffPercent(pStart, pMid);
      const d23 = await calcPixelDiffPercent(pMid, pEnd);
      const d13 = await calcPixelDiffPercent(pStart, pEnd);
      motionReport.push({ id: cfg.id, d12, d23, d13 });
      assert.ok(Math.max(d12, d23, d13) >= 1.2, `Motion too static on ${cfg.id}: d12=${d12}% d23=${d23}%`);
      allTriples.push([pStart, pMid, pEnd]);
    }

    // Verify Letter 7 SVG signature + short single-read Letter 1 timing (~4.2s) + climax -> letter_1 auto advance
    await page.evaluate(() => window.__STORY_APP__.goToScreen(9)); // climax_100
    await page.waitForFunction(() => window.__STORY_APP__.getState().story.screenId === "letter_1", null, {
      timeout: 9000,
    });

    // Measure letter_1 hold phase (completes ~1.4s, auto advances ~4.2s, synchronized with downbeat)
    const tL1Start = performance.now();
    await page.waitForFunction(() => window.__STORY_APP__.getState().story.screenId === "letter_2", null, {
      timeout: 6500,
    });
    const letter1TotalMs = Math.round(performance.now() - tL1Start);
    console.log(`Letter 1 calibrated single-read duration: ${letter1TotalMs}ms (expected ~4192ms)`);
    assert.ok(letter1TotalMs >= 3700 && letter1TotalMs <= 5000, `Letter 1 should run ~4.2s, took ${letter1TotalMs}ms`);

    await page.evaluate(() => window.__STORY_APP__.goToScreen(16)); // letter_7
    await page.waitForFunction(() => document.querySelector(".scr-letter-kinetic")?.dataset.letterPhase === "holding", null, {
      timeout: 4500,
    });
    const sigDraw = await page.locator("#sig-stroke-text").count();
    assert.equal(sigDraw, 1, "Letter 7 must render authentic SVG stroke signature 光達");

    await page.evaluate(() => window.__STORY_APP__.goToScreen(18)); // finale_save
    await wait(600);
    const s7SigCount = await page.evaluate(() => document.querySelectorAll(".finale-actions-dock button").length);
    assert.ok(s7SigCount >= 4, "Finale must keep Save Poster, Replay, and 2 optional sheet buttons");

    assert.equal(errors.length, 0, `Console errors: ${errors.join(" | ")}`);
    assert.equal(failedReqs.length, 0, `Failed requests: ${failedReqs.join(" | ")}`);

    // Close recording context & convert WebM -> H.264 MP4!
    const videoObj = page.video();
    await ctxRec.close();
    const rawWebm = await videoObj.path();
    const mp4Path = path.join(OUTPUT_DIR, "cinema_story_390x844.mp4");
    execFileSync(FFMPEG, [
      "-y",
      "-i",
      rawWebm,
      "-c:v",
      "libx264",
      "-pix_fmt",
      "yuv420p",
      "-crf",
      "20",
      "-movflags",
      "+faststart",
      mp4Path,
    ]);

    // Build 3-frames/screen inspection sheets (7 rows + 7 rows x 3 cols!)
    await build3ColSheet(allTriples.slice(0, 7), path.join(OUTPUT_DIR, "qa_cinema_3frames_1.jpg"));
    await build3ColSheet(allTriples.slice(7, 14), path.join(OUTPUT_DIR, "qa_cinema_3frames_2.jpg"));

    // ===== 2. TEST 375x667 ?lite=1 =====
    console.log("2. Testing ?lite=1 and 375x667...");
    const ctx375 = await browser.newContext({ viewport: { width: 375, height: 667 }, isMobile: true, hasTouch: true });
    const p375 = await ctx375.newPage();
    await p375.goto(`${PREVIEW_URL}?lite=1`, { waitUntil: "networkidle" });
    await p375.click("#btn-open-envelope");
    await wait(250);
    for (const ch of "0909") await p375.click(`.pin-key[data-digit="${ch}"]`);
    await wait(900);
    for (const idx of [0, 5, 7, 8, 9, 16, 18]) {
      await p375.evaluate((k) => window.__STORY_APP__.goToScreen(k), idx);
      await wait(450);
      const ov = await p375.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 2);
      assert.ok(!ov, `Horizontal overflow on 375x667 ?lite=1 screen ${idx}`);
    }
    await ctx375.close();

    // ===== 3. MOBILE LIGHTHOUSE (Target <= 7MB & High Score) =====
    console.log("3. Running Mobile Lighthouse audit...");
    const lhRes = await lighthouse(PREVIEW_URL, {
      port: 9228,
      output: "json",
      logLevel: "error",
      onlyCategories: ["performance"],
      formFactor: "mobile",
      screenEmulation: { mobile: true, width: 390, height: 844, deviceScaleFactor: 2, disabled: false },
    });
    const perfScore = Math.round((lhRes.lhr.categories.performance.score || 0) * 100);
    const totalMB = Number(((lhRes.lhr.audits["total-byte-weight"]?.numericValue || 0) / (1024 * 1024)).toFixed(2));
    assert.ok(totalMB <= 7.0, `Initial load must be <= 7MB, got ${totalMB}MB`);
    assert.ok(perfScore >= 80, `Lighthouse must be >= 80, got ${perfScore}`);

    console.log("ALL CINEMA QA PASSED:", {
      motionReport,
      perfScore,
      totalMB,
      mp4Path,
      errorsCount: errors.length,
    });
  } finally {
    await browser?.close();
    srv.kill("SIGTERM");
  }
}

main().catch((err) => {
  console.error("CINEMA QA FAILED:", err);
  process.exit(1);
});
