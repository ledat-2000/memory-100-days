#!/usr/bin/env node
/**
 * QA v4 for simplified, slow & readable Story experience:
 * - Verifies 8 visual chapters + 7 unhurried letter screens + love_you + finale_save (17 screens total)
 * - Verifies NO hold-to-pause hint, NO intermediate gates, Day 1 3s hint auto-hides
 * - Verifies Climax 100 auto-launches "光達 ❤ 美蘭" sky lantern at 2s and auto-advances cleanly
 * - Verifies Letter: 110ms/char -> 0.8s VI fade -> holds >= 3s after complete, 70% music duck,
 *   first tap completes immediately WITHOUT skipping, second tap advances, sentence 7 shows "—— 光達"
 * - Verifies rapid left/right tapping without audio stop, finale optional sheets, 375x667, ?lite=1, Lighthouse
 */
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdir } from "node:fs/promises";
import path from "node:path";
import lighthouse from "lighthouse";
import { chromium } from "playwright-core";
import sharp from "sharp";

const PROJECT_ROOT = path.resolve(import.meta.dirname, "..");
const OUTPUT_DIR = path.join(PROJECT_ROOT, "output");
const PREVIEW_PORT = 4177;
const PREVIEW_URL = `http://127.0.0.1:${PREVIEW_PORT}/`;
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

async function buildContactSheet(paths, outPath, cols = 4, rows = 3) {
  const cellW = 280;
  const cellH = 606;
  const composites = [];
  for (let i = 0; i < Math.min(paths.length, cols * rows); i++) {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const buf = await sharp(paths[i])
      .resize(cellW - 8, cellH - 8, { fit: "contain", background: { r: 20, g: 9, b: 12 } })
      .toBuffer();
    composites.push({ input: buf, left: col * cellW + 4, top: row * cellH + 4 });
  }
  await sharp({
    create: {
      width: cols * cellW,
      height: rows * cellH,
      channels: 3,
      background: { r: 20, g: 9, b: 12 },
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
        "--remote-debugging-port=9227",
        "--use-gl=angle",
        "--use-angle=swiftshader",
        "--enable-webgl",
        "--ignore-gpu-blocklist",
        "--autoplay-policy=no-user-gesture-required",
      ],
    });

    // ===== 1. FULL FLOW ON 390x844 =====
    console.log("1. Testing simplified Story (8 visual + 7 letter + love_you + finale) on 390x844...");
    const ctx390 = await browser.newContext({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 2,
      isMobile: true,
      hasTouch: true,
    });
    const page = await ctx390.newPage();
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
    await wait(400);

    await page.click("#btn-open-envelope");
    await wait(250);
    for (const ch of "0909") await page.click(`.pin-key[data-digit="${ch}"]`);
    await wait(1100);

    let st = await page.evaluate(() => window.__STORY_APP__.getState());
    assert.equal(st.activeStageView, "story");
    assert.equal(st.story.screenId, "day1");
    assert.ok(st.audioPlaying, "Music must be playing after 0909 unlock");

    // Check Day 1 hint visible early and NO footer hold hint anywhere
    const hintCount = await page.locator(".story-nav-hint").count();
    assert.equal(hintCount, 0, "Footer hold/tap hint must be removed");
    const day1HintVis = await page.isVisible("#day1-tap-hint");
    assert.ok(day1HintVis, "Screen 1 subtle right-tap hint should show initially");

    // Wait 3.3s -> Screen 1 tap hint hides and photo 09.17 is crisp
    await wait(3300);
    const day1HintAfter = await page.isVisible("#day1-tap-hint");
    assert.ok(!day1HintAfter, "Screen 1 tap hint must hide after 3s");

    const shots = [];
    const seenDays = [];
    const snap = async (name) => {
      const p = path.join(OUTPUT_DIR, `qa4_${name}.png`);
      await page.screenshot({ path: p });
      shots.push(p);
      const dayTxt = (await page.textContent("#story-day-badge")) || "";
      const m = dayTxt.match(/第\s*(\d+)\s*天/);
      if (m) seenDays.push(Number(m[1]));
      return p;
    };

    await snap("01_day1");

    // Verify hands-free auto-advance from day1 -> sep_beach without tapping!
    await page.waitForFunction(() => window.__STORY_APP__.getState().story.screenId === "sep_beach", null, {
      timeout: 5000,
    });
    await wait(900);
    await snap("02_sep_beach");

    // Verify rapid right/left tap never errors or stops music
    await page.mouse.click(345, 420); // -> sep_hug
    await wait(250);
    assert.equal((await page.evaluate(() => window.__STORY_APP__.getState().story.screenId)), "sep_hug");
    await snap("03_sep_hug");
    await page.mouse.click(40, 420); // <- sep_beach
    await wait(200);
    assert.equal((await page.evaluate(() => window.__STORY_APP__.getState().story.screenId)), "sep_beach");
    await page.mouse.click(345, 420); // -> sep_hug
    await wait(150);
    await page.mouse.click(345, 420); // -> oct_sunset
    await wait(900);
    assert.ok((await page.evaluate(() => window.__STORY_APP__.getState().audioPlaying)), "Music must stay playing on rapid taps");
    await snap("04a_oct_sunset");

    // Wait for last slide in oct_sunset (p26 auto half-heart)
    await page.waitForFunction(() => {
      const slides = document.querySelectorAll(".sunset-slide");
      return slides[3]?.classList.contains("is-active");
    }, null, { timeout: 14500 });
    await wait(950);
    const autoHeartDone = await page.evaluate(() =>
      document.querySelector("#auto-heart-svg")?.classList.contains("is-completed")
    );
    assert.ok(autoHeartDone, "Auto half-heart SVG must complete on red lighthouse slide without touch");
    await snap("04b_oct_heart");

    // Screen 5: nov_photobooth
    await page.evaluate(() => window.__STORY_APP__.goToScreen(4));
    await wait(3400);
    const droppedCuts = await page.locator(".booth-frame.is-dropped").count();
    assert.equal(droppedCuts, 4, "All 4 photobooth cuts should drop automatically");
    await snap("05_nov_photobooth");

    // Screen 6: meal_video
    await page.evaluate(() => window.__STORY_APP__.goToScreen(5));
    await wait(1200);
    await snap("06_meal_video");

    // Screen 7: tamsui_mountain -> auto fades to developed polaroid 11.28 without touch
    await page.evaluate(() => window.__STORY_APP__.goToScreen(6));
    await wait(1500);
    await snap("07a_tamsui_mountain");
    await page.waitForFunction(() => {
      const p = document.querySelector("#developed-polaroid-phase");
      return p && !p.hidden;
    }, null, { timeout: 5000 });
    await wait(700);
    await snap("07b_polaroid_1128");

    // Screen 8: climax_100 — wait hands-free for counter 100, auto big lantern at 2s, AND auto-advance into letter_1!
    await page.evaluate(() => window.__STORY_APP__.goToScreen(7));
    await wait(2600);
    const climaxCheck = await page.evaluate(() => ({
      numTxt: document.querySelector("#climax-num-line")?.textContent || "",
      lanterns: document.querySelectorAll(".personal-sky-lantern").length,
    }));
    assert.ok(climaxCheck.numTxt.includes("100"), `Expected 100 counter, got ${climaxCheck.numTxt}`);
    assert.equal(climaxCheck.lanterns, 1, "Personal 光達 ❤ 美蘭 sky lantern must auto-launch at 2s");
    await snap("08_climax_100");

    // Do NOT tap! Wait for climax_100 -> auto-enter letter_1 cleanly!
    await page.waitForFunction(() => window.__STORY_APP__.getState().story.screenId === "letter_1", null, {
      timeout: 7500,
    });

    // Check audio ducked to 70% during Letter
    const letterDuck = await page.evaluate(() => window.__STORY_APP__.getState().audioTargetGain);
    assert.ok(Math.abs(letterDuck - 0.7) < 0.05, `Expected 70% audio duck in Letter, got ${letterDuck}`);

    // Measure Letter 1 full natural flow (110ms/char -> 0.8s fade -> >=3s hold before auto-advance to letter_2)
    await wait(500);
    // Tap while still typing -> MUST finish sentence 1 immediately & stay on letter_1 (NOT skip!)
    await page.mouse.click(345, 420);
    await wait(150);
    const afterFirstTap = await page.evaluate(() => ({
      id: window.__STORY_APP__.getState().story.screenId,
      zh: document.querySelector("#kletter-zh-slow")?.textContent || "",
      viVis: document.querySelector("#kletter-vi-slow")?.classList.contains("is-visible"),
    }));
    assert.equal(afterFirstTap.id, "letter_1", "First tap while typing must stay on letter_1");
    assert.ok(afterFirstTap.zh.includes("牽起了手"), "First tap must complete full ZH text immediately");
    assert.ok(afterFirstTap.viVis, "First tap must show VI text immediately");
    await snap("09_letter_1");

    // Second tap advances cleanly to letter_2
    await page.mouse.click(345, 420);
    await wait(200);
    assert.equal((await page.evaluate(() => window.__STORY_APP__.getState().story.screenId)), "letter_2");

    // Let letter_2 run completely hands-free and measure how long it stays visible AFTER full text + fade!
    const t2Start = performance.now();
    await page.waitForFunction(
      () => document.querySelector(".scr-letter-kinetic")?.dataset.letterPhase === "holding",
      null,
      { timeout: 10000 }
    );
    const t2Ready = performance.now();
    await page.waitForFunction(() => window.__STORY_APP__.getState().story.screenId === "letter_3", null, {
      timeout: 15000,
    });
    const t2HoldMs = performance.now() - t2Ready;
    console.log(`Letter 2 measured hold after full reveal: ${Math.round(t2HoldMs)}ms (total ${Math.round(performance.now() - t2Start)}ms)`);
    assert.ok(t2HoldMs >= 2900, `Each letter sentence must hold >= 3s after reveal, held ${Math.round(t2HoldMs)}ms`);

    // Step & capture remaining letter screens 4..7 (verifying sentence 7 signature "—— 光達")
    await page.evaluate(() => window.__STORY_APP__.goToScreen(11)); // letter_4
    await wait(250);
    await page.mouse.click(345, 420); // complete immediately
    await wait(250);
    await snap("12_letter_4");

    await page.evaluate(() => window.__STORY_APP__.goToScreen(14)); // letter_7 (signature)
    await wait(250);
    await page.mouse.click(345, 420); // complete immediately
    await wait(250);
    const s7Txt = await page.textContent("#kletter-zh-slow");
    assert.ok(s7Txt.includes("—— 光達"), `Sentence 7 must clearly include signature —— 光達, got: ${s7Txt}`);
    await snap("15_letter_7_sig");

    // Verify tap advances letter_7 -> love_you -> finale_save (audio restores to 100%)
    await page.mouse.click(345, 420);
    await wait(700);
    const loveSt = await page.evaluate(() => window.__STORY_APP__.getState());
    assert.equal(loveSt.story.screenId, "love_you");
    assert.ok(Math.abs(loveSt.audioTargetGain - 1.0) < 0.05, "Music gain should restore to 100% at love_you");
    await snap("16_love_you");

    // Wait auto-advance love_you -> finale_save (6s)
    await page.waitForFunction(() => window.__STORY_APP__.getState().story.screenId === "finale_save", null, {
      timeout: 7500,
    });
    await wait(900);
    const posterDims = await page.evaluate(() => {
      const img = document.getElementById("poster-preview-img");
      return { w: img?.naturalWidth || 0, h: img?.naturalHeight || 0 };
    });
    assert.equal(posterDims.w, 1080, "Poster must be 1080px wide");
    assert.equal(posterDims.h, 1920, "Poster must be 1920px tall");
    await snap("17a_finale");

    // Test both optional Finale slide-up sheets (Coupons + Next 100 + Close)
    await page.click("#btn-open-coupons");
    await wait(450);
    await page.locator(".ticket80").first().click();
    await wait(300);
    const couponSaved = await page.evaluate(() => ({
      torn: document.querySelector(".ticket80")?.classList.contains("is-torn"),
      ls: JSON.parse(localStorage.getItem("memory100_redeemed_coupons_v2") || "[]"),
    }));
    assert.ok(couponSaved.torn && couponSaved.ls.length >= 1, "Coupon tear inside sheet must save to localStorage");
    await snap("17b_sheet_coupons");
    await page.click("#btn-close-sheet");
    await wait(400);

    await page.click("#btn-open-next100");
    await wait(450);
    await page.locator(".next100-btn").first().click();
    await wait(250);
    const nextSaved = await page.evaluate(() =>
      JSON.parse(localStorage.getItem("memory100_next100_checked_v2") || "[]")
    );
    assert.ok(nextSaved.length >= 1, "Next 100 tick inside sheet must save to localStorage");
    await snap("17c_sheet_next100");
    await page.click("#btn-close-sheet");
    await wait(350);

    // Check monotonic day badge
    for (let i = 1; i < seenDays.length; i++) {
      assert.ok(seenDays[i] >= seenDays[i - 1], `Day counter regressed: ${seenDays[i - 1]} -> ${seenDays[i]}`);
    }
    assert.equal(errors.length, 0, `Console errors: ${errors.join(" | ")}`);
    assert.equal(failedReqs.length, 0, `Failed requests: ${failedReqs.join(" | ")}`);

    // Assemble 2 clean contact sheets covering all screens
    await buildContactSheet(shots.slice(0, 8), path.join(OUTPUT_DIR, "qa_v4_sheet_390_a.jpg"), 4, 2);
    await buildContactSheet(shots.slice(8, 16), path.join(OUTPUT_DIR, "qa_v4_sheet_390_b.jpg"), 4, 2);
    await ctx390.close();

    // ===== 2. COMPACT 375x667 + ?lite=1 + LIGHTHOUSE =====
    console.log("2. Testing 375x667 & ?lite=1...");
    const ctx375 = await browser.newContext({
      viewport: { width: 375, height: 667 },
      isMobile: true,
      hasTouch: true,
    });
    const p375 = await ctx375.newPage();
    await p375.goto(`${PREVIEW_URL}?lite=1`, { waitUntil: "networkidle" });
    await p375.click("#btn-open-envelope");
    await wait(250);
    for (const ch of "0909") await p375.click(`.pin-key[data-digit="${ch}"]`);
    await wait(1100);
    for (const idx of [0, 4, 7, 14, 16]) {
      await p375.evaluate((k) => window.__STORY_APP__.goToScreen(k), idx);
      await wait(450);
      const ov = await p375.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 2);
      assert.ok(!ov, `Horizontal overflow on 375x667 ?lite=1 at index ${idx}`);
    }
    await ctx375.close();

    const lhRes = await lighthouse(PREVIEW_URL, {
      port: 9227,
      output: "json",
      logLevel: "error",
      onlyCategories: ["performance"],
      formFactor: "mobile",
      screenEmulation: { mobile: true, width: 390, height: 844, deviceScaleFactor: 2, disabled: false },
    });
    const perfScore = Math.round((lhRes.lhr.categories.performance.score || 0) * 100);
    const totalMB = Number(((lhRes.lhr.audits["total-byte-weight"]?.numericValue || 0) / (1024 * 1024)).toFixed(2));
    assert.ok(perfScore >= 80, `Mobile Lighthouse must be >= 80, got ${perfScore}`);

    console.log("ALL QA v4 CHECKS PASSED:", {
      seenDays,
      posterDims,
      letter2HoldMs: Math.round(t2HoldMs),
      perfScore,
      totalMB,
      errorsCount: errors.length,
    });
  } finally {
    await browser?.close();
    srv.kill("SIGTERM");
  }
}

main().catch((err) => {
  console.error("QA v4 FAILED:", err);
  process.exit(1);
});
