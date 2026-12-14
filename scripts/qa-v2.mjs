#!/usr/bin/env node
/**
 * Comprehensive End-to-End QA for 100-second upgrade across 390x844 & 375x667 + ?lite=1 + Lighthouse.
 */
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdir, stat } from "node:fs/promises";
import path from "node:path";
import lighthouse from "lighthouse";
import { chromium } from "playwright-core";
import sharp from "sharp";

const PROJECT_ROOT = path.resolve(import.meta.dirname, "..");
const OUTPUT_DIR = path.join(PROJECT_ROOT, "output");
const DIST_DIR = path.join(PROJECT_ROOT, "dist");
const PREVIEW_PORT = 4174;
const PREVIEW_URL = `http://127.0.0.1:${PREVIEW_PORT}/`;
const CHROME_EXEC =
  "/Users/dat/Library/Caches/ms-playwright/chromium-1255/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing";

function wait(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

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

async function buildContactSheet(paths, outPath, cols = 4, rows = 3) {
  const cellW = 300;
  const cellH = 650;
  const composites = [];
  for (let i = 0; i < Math.min(paths.length, cols * rows); i++) {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const buf = await sharp(paths[i])
      .resize(cellW - 8, cellH - 8, { fit: "contain", background: { r: 22, g: 10, b: 13 } })
      .toBuffer();
    composites.push({ input: buf, left: col * cellW + 4, top: row * cellH + 4 });
  }
  await sharp({
    create: {
      width: cols * cellW,
      height: rows * cellH,
      channels: 3,
      background: { r: 22, g: 10, b: 13 },
    },
  })
    .composite(composites)
    .jpeg({ quality: 86 })
    .toFile(outPath);
}

async function main() {
  await mkdir(OUTPUT_DIR, { recursive: true });
  const srv = await startPreviewServer();
  let browser;
  try {
    browser = await chromium.launch({
      executablePath: CHROME_EXEC,
      headless: true,
      args: [
        "--remote-debugging-port=9226",
        "--use-gl=angle",
        "--use-angle=swiftshader",
        "--enable-webgl",
        "--ignore-gpu-blocklist",
        "--autoplay-policy=no-user-gesture-required",
      ],
    });

    // ===== 1. Full Flow on 390x844 =====
    console.log("1. Testing full flow on 390x844...");
    const ctx390 = await browser.newContext({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 2,
      isMobile: true,
      hasTouch: true,
    });
    const page = await ctx390.newPage();
    const consoleErrors = [];
    const failedReqs = [];
    let initialBytes = 0;
    page.on("pageerror", (e) => consoleErrors.push(String(e)));
    page.on("console", (m) => {
      if (m.type() === "error" && !m.text().includes("favicon.ico")) consoleErrors.push(m.text());
    });
    page.on("response", async (r) => {
      const url = r.url();
      if (r.status() >= 400 && !url.endsWith("/favicon.ico")) {
        failedReqs.push({ status: r.status(), url });
      }
      try {
        const cl = Number(r.headers()["content-length"] || 0);
        initialBytes += cl;
      } catch {}
    });

    await page.goto(PREVIEW_URL, { waitUntil: "networkidle" });
    await wait(500);
    const liveBadge = await page.textContent("#envelope-live-day");
    assert(liveBadge && liveBadge.includes("今天是我們在一起的第"), "Missing live day badge on envelope");
    const shots390 = [];
    const shot = async (name) => {
      const p = path.join(OUTPUT_DIR, `${name}.png`);
      await page.screenshot({ path: p });
      shots390.push(p);
    };
    await shot("qa_v2_01_envelope_390");

    // Click open -> shows padlock
    await page.click("#btn-open-envelope");
    await wait(250);
    assert.equal(await page.isVisible("#passcode-panel"), true, "Passcode panel should appear");
    await shot("qa_v2_02_passcode_390");

    // Wrong pin x3 -> reveals "09/09"
    for (let attempt = 0; attempt < 3; attempt++) {
      for (const d of ["1", "2", "3", "4"]) {
        await page.click(`.pin-key[data-digit="${d}"]`);
      }
      await wait(430);
    }
    const hintText = await page.textContent("#passcode-hint");
    assert(hintText && hintText.includes("09/09"), `Expected 09/09 hint after 3 wrong tries, got: ${hintText}`);

    // Unlock with 0909
    for (const d of ["0", "9", "0", "9"]) {
      await page.click(`.pin-key[data-digit="${d}"]`);
    }
    await wait(950);
    const stateStart = await page.evaluate(() => window.__CINEMA_APP__.getState());
    assert.equal(stateStart.activeStageView, "movie", "Movie should start after 0909");

    // Verify audio is playing cleanly and keeps advancing (zero accidental pause across tab visibilitychange)
    await wait(600);
    const tBeforeVis = await page.evaluate(() => {
      const a = document.getElementById("bgm-audio");
      return { paused: a ? a.paused : true, time: a ? a.currentTime : 0 };
    });
    assert.equal(tBeforeVis.paused, false, "BGM audio must play immediately after 0909 unlock");
    await page.evaluate(() => {
      Object.defineProperty(document, "visibilityState", { configurable: true, get: () => "hidden" });
      document.dispatchEvent(new Event("visibilitychange"));
      Object.defineProperty(document, "visibilityState", { configurable: true, get: () => "visible" });
      document.dispatchEvent(new Event("visibilitychange"));
    });
    await wait(500);
    const tAfterVis = await page.evaluate(() => {
      const a = document.getElementById("bgm-audio");
      const st = window.__CINEMA_APP__.getState();
      return { paused: a ? a.paused : true, time: a ? a.currentTime : 0, fallback: st.inFallbackMode };
    });
    assert.equal(tAfterVis.paused, false, "BGM audio must stay unpaused across visibilitychange");
    assert.equal(tAfterVis.fallback, false, "Background tab visibilitychange must NEVER trigger CSS fallback");
    assert(tAfterVis.time > tBeforeVis.time, "BGM audio currentTime must keep advancing");

    // Verify monotonic day counter & subtitles across checkpoints
    const dayPoints = [
      { sec: 4.5, name: "qa_v2_03_scene1_intro_390", minDay: 4, maxDay: 7 },
      { sec: 24.5, name: "qa_v2_04_scene2_p14_390", minDay: 24, maxDay: 27 },
      { sec: 36.2, name: "qa_v2_05_scene3_oct_390", minDay: 36, maxDay: 39 },
      { sec: 57.5, name: "qa_v2_06_scene4_night_390", minDay: 57, maxDay: 60 },
      { sec: 65.8, name: "qa_v2_07_scene5_video_390", minDay: 65, maxDay: 68 },
      { sec: 84.5, name: "qa_v2_08_scene6_best_390", minDay: 84, maxDay: 87 },
      { sec: 96.2, name: "qa_v2_09_heart_96_390", minDay: 95, maxDay: 99, climax: true },
      { sec: 99.6, name: "qa_v2_10_climax_100_390", minDay: 100, maxDay: 100, climax: true },
    ];
    let prevDay = 0;
    for (const cp of dayPoints) {
      await page.evaluate((s) => window.__CINEMA_APP__.jumpToMovieSec(s), cp.sec);
      await wait(450);
      const dayText = await page.textContent(cp.climax ? "#climax-fast-count" : "#film-day-zh");
      const m = String(dayText || "").match(/(\d+)/);
      const dNum = m ? Number(m[1]) : 0;
      assert(dNum >= cp.minDay && dNum <= cp.maxDay, `Day out of range at ${cp.sec}s: got ${dNum}`);
      assert(dNum >= prevDay, `Counter went backwards: ${prevDay} -> ${dNum}`);
      prevDay = dNum;
      if (!cp.climax) {
        const capZh = await page.textContent("#photo-cap-zh");
        const capVi = await page.textContent("#photo-cap-vi");
        assert(capZh && capZh.trim().length > 0, `Missing subtitle ZH at ${cp.sec}s`);
        assert(capVi && capVi.trim().length > 0, `Missing subtitle VI at ${cp.sec}s`);
      }
      await shot(cp.name);
    }

    // Verify no #finale-voice-sub exists anywhere
    const voiceSubCount = await page.locator("#finale-voice-sub").count();
    assert.equal(voiceSubCount, 0, "#finale-voice-sub must be completely removed");

    // Handwritten Letter -> Finale -> Coupons -> Next 100 -> Frame Mode
    await page.evaluate(() => window.__CINEMA_APP__.jumpToLetter());
    await wait(1600);
    await shot("qa_v2_11_letter_390");
    await page.click("#btn-letter-continue");
    await wait(1800);
    assert.equal(await page.isVisible("#finale-overlay"), true, "Finale 我愛你 should show after letter");
    await shot("qa_v2_12_finale_390");

    await page.click("#btn-finale-next");
    await wait(450);
    const couponCount = await page.locator(".coupon-ticket").count();
    assert.equal(couponCount, 6, "Expected 6 love coupons");
    await page.locator(".coupon-ticket").first().click();
    await wait(350);
    assert.equal(await page.locator(".coupon-ticket.is-torn").count(), 1, "First coupon should tear on tap");
    await shot("qa_v2_13_coupons_390");

    await page.click("#btn-coupons-next");
    await wait(950);
    const nextCount = await page.locator(".next100-item").count();
    assert.equal(nextCount, 5, "Expected 5 next-100 items");
    await page.locator(".next100-btn").first().click();
    await wait(300);
    await shot("qa_v2_14_next100_390");

    await page.click("#btn-next100-frame");
    await wait(700);
    assert.equal(await page.isVisible("#frame-live-day"), true, "Live day badge should appear in Frame Mode");
    await shot("qa_v2_15_frame_390");

    await buildContactSheet(shots390.slice(0, 12), path.join(OUTPUT_DIR, "qa_v2_sheet_390.jpg"), 4, 3);
    await buildContactSheet(shots390.slice(12), path.join(OUTPUT_DIR, "qa_v2_sheet_390_part2.jpg"), 3, 1);
    await ctx390.close();

    // ===== 2. Viewport 375x667 check =====
    console.log("2. Testing full flow layout on 375x667...");
    const ctx375 = await browser.newContext({
      viewport: { width: 375, height: 667 },
      deviceScaleFactor: 2,
      isMobile: true,
      hasTouch: true,
    });
    const p375 = await ctx375.newPage();
    p375.on("pageerror", (e) => consoleErrors.push(String(e)));
    await p375.goto(PREVIEW_URL, { waitUntil: "networkidle" });
    await p375.click("#btn-open-envelope");
    await wait(250);
    const overflowPin = await p375.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    assert.equal(overflowPin, false, "Horizontal overflow on 375x667 passcode screen");
    const s375_1 = path.join(OUTPUT_DIR, "qa_v2_passcode_375.png");
    await p375.screenshot({ path: s375_1 });

    await p375.evaluate(() => window.__CINEMA_APP__.jumpToMovieSec(36.2));
    await wait(450);
    const s375_2 = path.join(OUTPUT_DIR, "qa_v2_movie_375.png");
    await p375.screenshot({ path: s375_2 });

    await p375.evaluate(() => window.__CINEMA_APP__.jumpToLetter());
    await wait(900);
    const s375_3 = path.join(OUTPUT_DIR, "qa_v2_letter_375.png");
    await p375.screenshot({ path: s375_3 });
    await buildContactSheet([s375_1, s375_2, s375_3], path.join(OUTPUT_DIR, "qa_v2_sheet_375.jpg"), 3, 1);
    await ctx375.close();

    // ===== 3. ?lite=1 Mode Check =====
    console.log("3. Testing ?lite=1 CSS fallback mode...");
    const ctxLite = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    const pLite = await ctxLite.newPage();
    pLite.on("pageerror", (e) => consoleErrors.push(String(e)));
    await pLite.goto(`${PREVIEW_URL}?lite=1`, { waitUntil: "networkidle" });
    await pLite.click("#btn-open-envelope");
    await wait(200);
    for (const d of ["0", "9", "0", "9"]) await pLite.click(`.pin-key[data-digit="${d}"]`);
    await pLite.waitForSelector(".css-fallback-card", { state: "visible", timeout: 5000 });
    const liteState = await pLite.evaluate(() => {
      const a = document.getElementById("bgm-audio");
      return { ...window.__CINEMA_APP__.getState(), paused: a ? a.paused : true };
    });
    assert.equal(liteState.inFallbackMode, true, "?lite=1 must enter CSS fallback mode");
    assert.equal(liteState.paused, false, "BGM must stay playing in ?lite=1 fallback mode");
    assert(await pLite.isVisible(".css-fallback-card"), "Lite Polaroid card must be visible");
    await pLite.screenshot({ path: path.join(OUTPUT_DIR, "qa_v2_lite_390.png") });
    await ctxLite.close();

    // ===== 4. Mobile Lighthouse Audit =====
    console.log("4. Running Mobile Lighthouse audit...");
    const lhr = await lighthouse(PREVIEW_URL, {
      port: 9226,
      output: "json",
      onlyCategories: ["performance", "accessibility", "best-practices", "seo"],
      formFactor: "mobile",
      screenEmulation: { mobile: true, width: 390, height: 844, deviceScaleFactor: 2, disabled: false },
    });
    const cats = lhr.lhr.categories;
    const scores = {
      performance: Math.round((cats.performance?.score ?? 0) * 100),
      accessibility: Math.round((cats.accessibility?.score ?? 0) * 100),
      bestPractices: Math.round((cats["best-practices"]?.score ?? 0) * 100),
      seo: Math.round((cats.seo?.score ?? 0) * 100),
      cls: Number((lhr.lhr.audits["cumulative-layout-shift"]?.numericValue ?? 0).toFixed(4)),
    };
    console.log("Mobile Lighthouse scores:", scores);

    assert.equal(consoleErrors.length, 0, `Console errors found: ${JSON.stringify(consoleErrors)}`);
    assert.equal(failedReqs.length, 0, `Failed requests: ${JSON.stringify(failedReqs)}`);
    assert(scores.performance >= 80, `Lighthouse performance below 80: ${scores.performance}`);

    console.log("ALL QA V2 CHECKS PASSED:", {
      initialNetworkMB: Number((initialBytes / 1024 / 1024).toFixed(2)),
      lighthouse: scores,
      consoleErrors: consoleErrors.length,
      failedReqs: failedReqs.length,
    });
  } finally {
    if (browser) await browser.close();
    srv.kill();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
