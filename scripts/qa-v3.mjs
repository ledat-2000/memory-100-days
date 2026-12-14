#!/usr/bin/env node
/**
 * Comprehensive End-to-End QA v3 for 16-Screen Instagram Story Experience:
 * - 390x844 full flow: Envelope -> Wrong PIN x3 hint -> 0909 unlock -> All 16 screens
 * - Tap right/left/hold-pause (music ducks 50%, keeps playing, no pause)
 * - Quiz wrong/right confetti, Half-Heart SVG draw, Polaroid rub/skip, Sky Lantern hold release
 * - Kinetic Letter, Coupons 1s hold tear + localStorage, Next 100 tick + localStorage
 * - Poster 1080x1920 check + Replay + Digital Photo Frame
 * - 375x667 responsive overflow audit + ?lite=1 16-screen test + Mobile Lighthouse (>= 80, <= 6MB)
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
const PREVIEW_PORT = 4175;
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

async function buildContactSheet(paths, outPath, cols = 5, rows = 2) {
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
        "--remote-debugging-port=9226",
        "--use-gl=angle",
        "--use-angle=swiftshader",
        "--enable-webgl",
        "--ignore-gpu-blocklist",
        "--autoplay-policy=no-user-gesture-required",
      ],
    });

    // ===== 1. FULL FLOW ON 390x844 =====
    console.log("1. Testing full 16-screen Instagram Story flow on 390x844...");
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
      // Ignore normal browser cancellation of HTTP 206 byte-range streams when navigating screens
      if (errText === "net::ERR_ABORTED" && /\.(mp4|m4a|mp3)(\?|$)/i.test(url)) return;
      failedReqs.push(`${url} (${errText})`);
    });

    await page.goto(PREVIEW_URL, { waitUntil: "networkidle" });
    await wait(500);

    // 1a. Envelope
    const envDayTxt = await page.textContent("#envelope-live-day");
    assert.ok(envDayTxt.includes("今天是我們在一起的第"), "Live Taipei badge missing on Envelope");
    const pEnv = path.join(OUTPUT_DIR, "qa3_00_envelope.png");
    await page.screenshot({ path: pEnv });

    // 1b. Open envelope -> Wrong PIN x3 -> Reveal hint 09/09 -> Unlock 0909
    await page.click("#btn-open-envelope");
    await wait(350);
    const pPin = path.join(OUTPUT_DIR, "qa3_00_passcode.png");
    await page.screenshot({ path: pPin });

    for (const bad of ["1111", "2222", "3333"]) {
      for (const ch of bad) await page.click(`.pin-key[data-digit="${ch}"]`);
      await wait(450);
    }
    const hintAfter3 = await page.textContent("#passcode-hint");
    assert.ok(hintAfter3.includes("09/09"), `Expected 09/09 hint after 3 wrong PINs, got: ${hintAfter3}`);

    for (const ch of "0909") await page.click(`.pin-key[data-digit="${ch}"]`);
    await wait(1400);

    let st = await page.evaluate(() => window.__STORY_APP__.getState());
    assert.equal(st.activeStageView, "story", "Should enter Story mode after 0909 unlock");
    assert.equal(st.story.screenId, "day1", "Should start on Screen 1 (day1)");
    assert.ok(st.audioPlaying, "Music must be playing synchronously after unlock");

    // 1c. Test tap right -> Screen 2, tap left -> Screen 1, hold pause -> music ducks to 50% (never stops)
    await page.mouse.click(345, 420);
    await wait(350);
    st = await page.evaluate(() => window.__STORY_APP__.getState());
    assert.equal(st.story.screenId, "numbers", "Tap right should advance to Screen 2 (numbers)");

    await page.mouse.click(40, 420);
    await wait(350);
    st = await page.evaluate(() => window.__STORY_APP__.getState());
    assert.equal(st.story.screenId, "day1", "Tap left should go back to Screen 1 (day1)");

    await page.mouse.move(200, 420);
    await page.mouse.down();
    await wait(550);
    const holdState = await page.evaluate(() => window.__STORY_APP__.getState());
    assert.ok(holdState.story.pausedByHold, "Hold finger must pause Story");
    assert.ok(holdState.audioPlaying, "Music MUST keep playing while paused by hold");
    assert.ok(holdState.audioTargetGain <= 0.55, `Expected 50% ducking on hold, got ${holdState.audioTargetGain}`);
    await page.mouse.up();
    await wait(300);

    // 1d. Capture Screen 1 (after 09.17 photo bursts out) + Screen 2..16 + interactions
    const screenShots = [];
    const seenDays = [];

    const snapScreen = async (name) => {
      const p = path.join(OUTPUT_DIR, `qa3_${name}.png`);
      await page.screenshot({ path: p });
      screenShots.push(p);
      const dayTxt = (await page.textContent("#story-day-badge")) || "";
      const m = dayTxt.match(/第\s*(\d+)\s*天/);
      if (m) seenDays.push(Number(m[1]));
      return p;
    };

    await wait(2400); // let 09.17 reveal on Day 1
    await snapScreen("01_day1");

    // Screen 2: Numbers
    await page.evaluate(() => window.__STORY_APP__.goToScreen(1));
    await wait(1900);
    await snapScreen("02_numbers");

    // Screen 3: Sep Beach (wait for split screen then capture)
    await page.evaluate(() => window.__STORY_APP__.goToScreen(2));
    await wait(1200);
    await snapScreen("03_sep_beach");

    // Screen 4: Mini Quiz (wrong -> shake, right -> confetti + reward p12)
    await page.evaluate(() => window.__STORY_APP__.goToScreen(3));
    await wait(500);
    await page.click('.quiz-btn[data-ans="8"]');
    await wait(300);
    const wrongFb = await page.textContent("#quiz-feedback");
    assert.ok(wrongFb.includes("再想想"), `Wrong quiz feedback unexpected: ${wrongFb}`);
    await snapScreen("04a_quiz_question");
    await page.click('.quiz-btn[data-ans="9"]');
    await wait(850);
    const rewardHidden = await page.getAttribute("#quiz-reward", "hidden");
    assert.equal(rewardHidden, null, "Correct answer 9月 must reveal quiz reward");

    // Screen 5: Oct Sunset
    await page.evaluate(() => window.__STORY_APP__.goToScreen(4));
    await wait(1400);
    await snapScreen("05_oct_sunset");

    // Screen 6: Half-Heart Lighthouse (tap SVG -> completes & lights up)
    await page.evaluate(() => window.__STORY_APP__.goToScreen(5));
    await wait(600);
    await page.click("#half-heart-tap");
    await wait(700);
    const heartCompleted = await page.evaluate(() =>
      document.querySelector("#half-heart-svg")?.classList.contains("is-completed")
    );
    assert.ok(heartCompleted, "Tapping half-heart must complete heart SVG");
    await snapScreen("06_half_heart");

    // Screen 7: Nov Photobooth 人生四格 (wait ~3.8s so multiple frames have dropped)
    await page.evaluate(() => window.__STORY_APP__.goToScreen(6));
    await wait(5300);
    await snapScreen("07_nov_photobooth");

    // Screen 8: Meal Video v01
    await page.evaluate(() => window.__STORY_APP__.goToScreen(7));
    await wait(1300);
    await snapScreen("08_meal_video");

    // Screen 9: Tamsui Mountain 11.20
    await page.evaluate(() => window.__STORY_APP__.goToScreen(8));
    await wait(2400);
    await snapScreen("09_tamsui_mountain");

    // Screen 10: Shake / Rub Polaroid (scratch canvas + verify skip button reveals after)
    await page.evaluate(() => window.__STORY_APP__.goToScreen(9));
    await wait(650);
    const canvasBox = await page.locator("#scratch-canvas").boundingBox();
    assert.ok(canvasBox && canvasBox.width > 100, "Scratch canvas must be visible on Polaroid Rub");
    await snapScreen("10a_polaroid_rub_cover");
    await page.click("#btn-rub-skip");
    await wait(650);
    const nextVisible = await page.isVisible("#btn-rub-next");
    assert.ok(nextVisible, "Skipping/rubbing polaroid must reveal developed photo & Continue button");

    // Screen 11: Climax 100 (counter hits 100 + hold-to-release sky lantern 光達 ❤ 美蘭)
    await page.evaluate(() => window.__STORY_APP__.goToScreen(10));
    await page.waitForFunction(() => document.querySelector("#climax-num-line")?.textContent?.includes("100"), null, {
      timeout: 5000,
    });
    const num100Txt = await page.textContent("#climax-num-line");
    assert.ok(num100Txt.includes("100"), `Expected Climax 100 counter, got: ${num100Txt}`);
    // Hold lantern launcher button 1s
    const lBox = await page.locator("#btn-launch-lantern").boundingBox();
    await page.mouse.move(lBox.x + lBox.width / 2, lBox.y + lBox.height / 2);
    await page.mouse.down();
    await wait(1050);
    await page.mouse.up();
    await wait(950);
    const personalLanternCount = await page.locator(".personal-sky-lantern").count();
    assert.equal(personalLanternCount, 1, "Hold 1s must launch personal 光達 ❤ 美蘭 sky lantern");
    await snapScreen("11_climax_100");

    // Screen 12: Kinetic Letter over blur-20px contextual photos
    await page.evaluate(() => window.__STORY_APP__.goToScreen(11));
    await wait(2400);
    await snapScreen("12_letter_kinetic");

    // Screen 13: 我愛你
    await page.evaluate(() => window.__STORY_APP__.goToScreen(12));
    await wait(1400);
    await snapScreen("13_love_you");

    // Screen 14: Cream-red 80% Coupons (No.001..006 + Hold 1s to tear + localStorage)
    await page.evaluate(() => window.__STORY_APP__.goToScreen(13));
    await wait(700);
    const firstTicket = page.locator(".ticket80").first();
    const tBox = await firstTicket.boundingBox();
    assert.ok(tBox.width >= 390 * 0.72, `Coupon width should be ~80% of 390px, got ${tBox.width}`);
    await page.mouse.move(tBox.x + tBox.width / 2, tBox.y + tBox.height / 2);
    await page.mouse.down();
    await wait(1100);
    await page.mouse.up();
    await wait(300);
    const tornCheck = await page.evaluate(() => ({
      domTorn: document.querySelector(".ticket80")?.classList.contains("is-torn"),
      ls: JSON.parse(localStorage.getItem("memory100_redeemed_coupons_v2") || "[]"),
    }));
    assert.ok(tornCheck.domTorn && tornCheck.ls.length >= 1, "Holding coupon 1s must tear and save in localStorage");
    await snapScreen("14_coupons");

    // Screen 15: Next 100 Checklist + 第 101 天，見。
    await page.evaluate(() => window.__STORY_APP__.goToScreen(14));
    await wait(700);
    await page.locator(".next100-btn").first().click();
    await wait(250);
    const next100Check = await page.evaluate(() => ({
      checked: JSON.parse(localStorage.getItem("memory100_next100_checked_v2") || "[]"),
      closing: document.querySelector(".next100-closing")?.textContent || "",
    }));
    assert.ok(next100Check.checked.length >= 1, "Clicking Next 100 item must persist in localStorage");
    assert.ok(next100Check.closing.includes("第 101 天，見"), "Closing line 第 101 天，見。 missing");
    await snapScreen("15_next100");

    // Screen 16: Finale Save + 1080x1920 Poster check
    await page.evaluate(() => window.__STORY_APP__.goToScreen(15));
    await wait(1400);
    const posterDims = await page.evaluate(async () => {
      const img = document.getElementById("poster-preview-img");
      return { w: img?.naturalWidth || 0, h: img?.naturalHeight || 0 };
    });
    assert.equal(posterDims.w, 1080, `Poster width must be 1080, got ${posterDims.w}`);
    assert.equal(posterDims.h, 1920, `Poster height must be 1920, got ${posterDims.h}`);
    await snapScreen("16_finale_save");

    // Monotonic day badge check
    for (let i = 1; i < seenDays.length; i++) {
      assert.ok(seenDays[i] >= seenDays[i - 1], `Day badge regressed: ${seenDays[i - 1]} -> ${seenDays[i]}`);
    }

    // Enter Digital Photo Frame Mode from Screen 16
    await page.click("#btn-enter-frame");
    await wait(1400);
    st = await page.evaluate(() => window.__STORY_APP__.getState());
    assert.equal(st.activeStageView, "frame", "Must transition cleanly to Digital Photo Frame Mode");
    assert.ok(st.audioPlaying, "Music must stay playing smoothly into Digital Photo Frame Mode");
    const pFrame = path.join(OUTPUT_DIR, "qa3_17_frame.png");
    await page.screenshot({ path: pFrame });

    assert.equal(errors.length, 0, `Console/page errors detected: ${errors.join(" | ")}`);
    assert.equal(failedReqs.length, 0, `Failed network requests: ${failedReqs.join(" | ")}`);

    // Assemble contact sheets (10 cells each: 5x2)
    await buildContactSheet(
      [pEnv, pPin, ...screenShots.slice(0, 8)],
      path.join(OUTPUT_DIR, "qa_v3_sheet_390_a.jpg"),
      5,
      2
    );
    await buildContactSheet(
      [...screenShots.slice(8), pFrame],
      path.join(OUTPUT_DIR, "qa_v3_sheet_390_b.jpg"),
      5,
      2
    );
    await ctx390.close();

    // ===== 2. TEST 375x667 COMPACT VIEWPORT + OVERFLOW CHECK =====
    console.log("2. Testing compact iPhone SE 375x667...");
    const ctx375 = await browser.newContext({
      viewport: { width: 375, height: 667 },
      deviceScaleFactor: 2,
      isMobile: true,
      hasTouch: true,
    });
    const p375 = await ctx375.newPage();
    await p375.goto(PREVIEW_URL, { waitUntil: "networkidle" });
    await p375.click("#btn-open-envelope");
    await wait(300);
    const shots375 = [];
    const cap375 = async (label, idx = null) => {
      if (idx !== null) {
        await p375.evaluate((i) => window.__STORY_APP__.goToScreen(i), idx);
        await wait(650);
      }
      const overflow = await p375.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 2);
      assert.ok(!overflow, `Horizontal overflow on 375x667 at ${label}`);
      const fp = path.join(OUTPUT_DIR, `qa3_375_${label}.png`);
      await p375.screenshot({ path: fp });
      shots375.push(fp);
    };
    await cap375("passcode");
    for (const ch of "0909") await p375.click(`.pin-key[data-digit="${ch}"]`);
    await wait(1100);
    await cap375("numbers", 1);
    await cap375("quiz", 3);
    await p375.evaluate(() => window.__STORY_APP__.goToScreen(6));
    await wait(4300);
    await cap375("photobooth");
    await cap375("coupons", 13);
    await cap375("next100", 14);
    await cap375("finale", 15);
    await buildContactSheet(shots375, path.join(OUTPUT_DIR, "qa_v3_sheet_375.jpg"), 4, 2);
    await ctx375.close();

    // ===== 3. TEST ?lite=1 ALL 16 SCREENS + FRAME GRID =====
    console.log("3. Testing ?lite=1 16-screen non-WebGL flow...");
    const ctxLite = await browser.newContext({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
    });
    const pLite = await ctxLite.newPage();
    await pLite.goto(`${PREVIEW_URL}?lite=1`, { waitUntil: "networkidle" });
    await pLite.click("#btn-open-envelope");
    await wait(250);
    for (const ch of "0909") await pLite.click(`.pin-key[data-digit="${ch}"]`);
    await wait(1000);
    await pLite.evaluate(() => window.__STORY_APP__.goToScreen(10)); // Screen 11 Climax Lite
    await wait(700);
    const liteSt = await pLite.evaluate(() => ({
      liteMode: window.__STORY_APP__.getState().liteMode,
      audioPlaying: window.__STORY_APP__.getState().audioPlaying,
      hasLiteHeart: document.querySelectorAll("#lite-heart-stage .lite-heart-grid img").length,
    }));
    assert.ok(liteSt.liteMode, "?lite=1 must activate liteMode");
    assert.ok(liteSt.audioPlaying, "Music must stay playing in ?lite=1");
    assert.ok(liteSt.hasLiteHeart >= 20, "CSS heart fallback must render in ?lite=1 Climax");
    await pLite.evaluate(() => window.__STORY_APP__.jumpToFrameMode());
    await wait(600);
    const liteGridCount = await pLite.locator(".lite-grid-gallery .lite-grid-item").count();
    assert.equal(liteGridCount, 25, "Lite Digital Frame must show all 25 photos");
    await ctxLite.close();

    // ===== 4. MOBILE LIGHTHOUSE AUDIT =====
    console.log("4. Running Mobile Lighthouse audit...");
    const lhRes = await lighthouse(PREVIEW_URL, {
      port: 9226,
      output: "json",
      logLevel: "error",
      onlyCategories: ["performance"],
      formFactor: "mobile",
      screenEmulation: { mobile: true, width: 390, height: 844, deviceScaleFactor: 2, disabled: false },
    });
    const perfScore = Math.round((lhRes.lhr.categories.performance.score || 0) * 100);
    const cls = lhRes.lhr.audits["cumulative-layout-shift"]?.numericValue ?? 0;
    const totalBytes = lhRes.lhr.audits["total-byte-weight"]?.numericValue ?? 0;
    const lcpMs = Math.round(lhRes.lhr.audits["largest-contentful-paint"]?.numericValue ?? 0);

    console.log("Lighthouse Mobile Metrics:", {
      perfScore,
      cls: Number(cls.toFixed(4)),
      lcpMs,
      totalMB: Number((totalBytes / (1024 * 1024)).toFixed(2)),
    });
    assert.ok(perfScore >= 80, `Mobile Lighthouse Performance must be >= 80, got ${perfScore}`);
    assert.ok(totalBytes <= 6 * 1024 * 1024, `Initial load must be <= 6MB, got ${totalBytes}`);

    console.log("ALL QA v3 CHECKS PASSED:", {
      seenDays,
      posterDims,
      perfScore,
      cls: Number(cls.toFixed(4)),
      totalMB: Number((totalBytes / (1024 * 1024)).toFixed(2)),
      errorsCount: errors.length,
    });
  } finally {
    await browser?.close();
    srv.kill("SIGTERM");
  }
}

main().catch((err) => {
  console.error("QA v3 FAILED:", err);
  process.exit(1);
});
