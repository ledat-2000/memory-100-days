#!/usr/bin/env node
/**
 * Full Automated Quality Assurance Pipeline:
 * 1. Build Vite production bundle and enforce < 12MB budget
 * 2. Launch vite preview + headless Chromium at exact 390x844 mobile viewport
 * 3. Verify 0 console errors, 0 failed network requests, 0 horizontal overflow
 * 4. Capture 6 mobile screenshots across Hero -> Timeline -> Video -> 3D Wall Orbit/Grid -> Lightbox + Finale Letter
 * 5. Assemble 2x3 visual QA contact sheet (output/qa_sheet.jpg)
 * 6. Run real Mobile Lighthouse audit & assert Performance >= 85
 */

import { spawn } from "node:child_process";
import { mkdir, readdir, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { chromium } from "playwright-core";
import lighthouse from "lighthouse";
import sharp from "sharp";
import { generateAndVerify } from "./make-qr.mjs";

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

async function buildContactSheet(shotPaths, outPath) {
  const tileW = 390;
  const tileH = 844;
  const cols = 3;
  const rows = 2;

  const tiles = await Promise.all(
    shotPaths.map((p) =>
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
      background: { r: 10, g: 8, b: 14 },
    },
  })
    .composite(composites)
    .jpeg({ quality: 88 })
    .toFile(outPath);
}

async function main() {
  await mkdir(OUTPUT_DIR, { recursive: true });

  console.log("1. Building production dist/ ...");
  await runCommand("npx", ["vite", "build"], PROJECT_ROOT);

  const totalDistBytes = await dirBytes(DIST_DIR);
  const totalDistMB = Number((totalDistBytes / 1024 / 1024).toFixed(2));
  console.log(`Total dist/ size: ${totalDistMB} MB (budget < 12.0 MB)`);
  if (totalDistMB >= 12.0) {
    throw new Error(`Bundle exceeds 12MB limit: ${totalDistMB} MB`);
  }

  console.log("2. Starting vite preview on", PREVIEW_URL);
  const previewProc = spawn("npx", ["vite", "preview", "--host", "127.0.0.1", "--port", String(PREVIEW_PORT), "--strictPort"], {
    cwd: PROJECT_ROOT,
    stdio: "ignore",
  });

  const consoleErrors = [];
  const failedRequests = [];

  try {
    await waitForServer(PREVIEW_URL);

    console.log("3. Running Playwright 390x844 mobile visual + interaction verification...");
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
      await page.waitForTimeout(500);

      // Shot 1: Hero landing
      const shot1 = path.join(OUTPUT_DIR, "qa_01_hero.png");
      await page.screenshot({ path: shot1 });

      // Assert layout stays locked cleanly at 390px mobile width without horizontal zoom-out
      const overflowCheck = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
        heroImgOk: document.getElementById("hero-lcp-img")?.complete && document.getElementById("hero-lcp-img")?.naturalWidth > 0,
      }));
      console.log("Initial viewport check:", overflowCheck);
      if (overflowCheck.scrollWidth !== 390 || overflowCheck.innerWidth !== 390) {
        throw new Error(`Expected strict 390px mobile layout, got scrollWidth=${overflowCheck.scrollWidth}, innerWidth=${overflowCheck.innerWidth}`);
      }
      if (!overflowCheck.heroImgOk) {
        throw new Error("Hero p16 image failed to decode cleanly.");
      }

      // Shot 2: Click CTA to enter Timeline -> Chapter 1 (upright beach photos)
      await page.locator("#btn-enter-journey").click();
      await page.waitForTimeout(750);
      await page.locator("#chapter-ch1").scrollIntoViewIfNeeded();
      await page.waitForTimeout(700);
      const shot2 = path.join(OUTPUT_DIR, "qa_02_ch1_deck.png");
      await page.screenshot({ path: shot2 });

      // Shot 3: Scroll to Ch.4 Live Video + mountains
      await page.locator("#chapter-ch4_video").scrollIntoViewIfNeeded();
      await page.waitForTimeout(900);
      const shot3 = path.join(OUTPUT_DIR, "qa_03_ch4_video.png");
      await page.screenshot({ path: shot3 });

      // Shot 4: Scroll to 3D Orbit Memory Wall
      await page.locator("#wall").scrollIntoViewIfNeeded();
      await page.waitForTimeout(700);
      const shot4 = path.join(OUTPUT_DIR, "qa_04_wall_orbit.png");
      await page.screenshot({ path: shot4 });

      // Switch to Grid view, scroll grid into frame, and verify tiles load cleanly
      await page.locator('.mode-pill[data-mode="grid"]').click();
      await page.waitForTimeout(450);
      await page.locator(".wall-grid-view").scrollIntoViewIfNeeded();
      await page.waitForTimeout(550);
      const shot5 = path.join(OUTPUT_DIR, "qa_05_wall_grid.png");
      await page.screenshot({ path: shot5 });

      // Click upright rotated p03 in Grid to test Lightbox!
      await page.locator('.wall-grid-tile[aria-label*="Nắng gió biển xanh"]').click();
      await page.waitForTimeout(450);
      const shot6 = path.join(OUTPUT_DIR, "qa_06_lightbox_p03.png");
      await page.screenshot({ path: shot6 });

      // Close Lightbox & open Finale letter
      await page.locator(".lightbox-close-btn").click();
      await page.waitForTimeout(250);
      await page.locator("#finale").scrollIntoViewIfNeeded();
      await page.locator("#btn-wax-seal").click();
      await page.waitForTimeout(450);
      const letterVisible = await page.locator("#finale-letter-body").isVisible();
      if (!letterVisible) throw new Error("Finale letter failed to reveal when wax seal was tapped.");
      await page.screenshot({ path: path.join(OUTPUT_DIR, "qa_07_finale_letter.png") });

      const contactSheetPath = path.join(OUTPUT_DIR, "qa_sheet.jpg");
      await buildContactSheet([shot1, shot2, shot3, shot4, shot5, shot6], contactSheetPath);
      console.log("Generated visual QA contact sheet:", contactSheetPath);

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

      // Self-test heart QR generator + jsQR decode
      const qrTest = await generateAndVerify("https://example.com/memory-100days", "qa-test-heart-qr");

      const report = {
        distMB: totalDistMB,
        consoleErrors,
        failedRequests,
        lighthouse: scores,
        qrSelfTest: { ok: qrTest.decoded === "https://example.com/memory-100days", bytes: qrTest.bytes },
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
