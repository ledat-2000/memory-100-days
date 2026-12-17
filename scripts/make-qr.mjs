#!/usr/bin/env node
/**
 * Generate the Redesigned 100-Day Meaningful Keepsake Card Suite (Thiệp Kỷ Niệm 100 Ngày):
 * - qr/thiep-100-ngay-10x15cm.png & .jpg  (1200x1800 px, 10x15 cm @ 305 dpi, Front)
 * - qr/thiep-mat-sau-10x15cm.png  & .jpg  (1200x1800 px, 10x15 cm @ 305 dpi, Back Letter & Timeline)
 * - qr/thiep-100-ngay-A4.pdf              (A4 printable 2-page sheet: 4 Fronts + 4 Backs with crop marks)
 * - qr/qr-love.png & qr/qr-love.pdf       (10x15 cm backwards-compatible keepsake PNG & 2-sided PDF)
 * - qr/qr-love-story.png                  (1080x1920 px, 9:16 Mobile Story / Digital Keepsake)
 *
 * Verifies every scannable output with 5 jsQR stress tests:
 *   1) width=2000px  2) width=600px  3) width=300px  4) blur(1px)  5) camera noise (±10)
 */

import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import jsQR from "jsqr";
import { chromium } from "playwright-core";
import QRCode from "qrcode";
import sharp from "sharp";
import { DATE_RANGE_DOT } from "../src/dates.js";

const PROJECT_ROOT = path.resolve(import.meta.dirname, "..");
const FULL_DIR = path.join(PROJECT_ROOT, "public", "assets", "full");
const QR_OUT_DIR = path.join(PROJECT_ROOT, "qr");
const DEFAULT_URL = "https://ledat-2000.github.io/memory-100-days/";

const CHROME_EXEC =
  "/Users/dat/Library/Caches/ms-playwright/chromium-1255/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing";

const ALIGNMENT_CENTERS = {
  1: [],
  2: [6, 18],
  3: [6, 22],
  4: [6, 26],
  5: [6, 30],
  6: [6, 34],
  7: [6, 22, 38],
  8: [6, 24, 42],
  9: [6, 26, 46],
  10: [6, 28, 50],
};

function getAlignmentAnchors(version, n) {
  const coords = ALIGNMENT_CENTERS[version];
  if (!coords) return n >= 25 ? [[n - 7, n - 7]] : [];
  const anchors = [];
  for (const r of coords) {
    for (const c of coords) {
      const overlaps = (r < 8 && c < 8) || (r < 8 && c >= n - 8) || (r >= n - 8 && c < 8);
      if (!overlaps) anchors.push([r, c]);
    }
  }
  return anchors;
}

function isStructuralPattern(r, c, n, anchors) {
  const inTL = r < 8 && c < 8;
  const inTR = r < 8 && c >= n - 8;
  const inBL = r >= n - 8 && c < 8;
  const isTiming = r === 6 || c === 6;
  const inAlign = anchors.some(([ar, ac]) => Math.abs(r - ar) <= 2 && Math.abs(c - ac) <= 2);
  return inTL || inTR || inBL || isTiming || inAlign;
}

/** Draw plump vector heart module (>= 90% cell fill) for fast scanning across blur & noise */
function heartModulePath(x, y, s) {
  const cx = x + s * 0.5;
  const dipY = y + s * 0.14;
  const botY = y + s * 0.99;
  return [
    `M ${cx.toFixed(2)} ${botY.toFixed(2)}`,
    `C ${(x - s * 0.14).toFixed(2)} ${(y + s * 0.78).toFixed(2)},`,
    `  ${(x - s * 0.1).toFixed(2)} ${(y + s * 0.01).toFixed(2)},`,
    `  ${(x + s * 0.27).toFixed(2)} ${(y + s * 0.01).toFixed(2)}`,
    `C ${(x + s * 0.44).toFixed(2)} ${(y + s * 0.01).toFixed(2)},`,
    `  ${cx.toFixed(2)} ${dipY.toFixed(2)},`,
    `  ${cx.toFixed(2)} ${dipY.toFixed(2)}`,
    `C ${cx.toFixed(2)} ${dipY.toFixed(2)},`,
    `  ${(x + s * 0.56).toFixed(2)} ${(y + s * 0.01).toFixed(2)},`,
    `  ${(x + s * 0.73).toFixed(2)} ${(y + s * 0.01).toFixed(2)}`,
    `C ${(x + s * 1.1).toFixed(2)} ${(y + s * 0.01).toFixed(2)},`,
    `  ${(x + s * 1.14).toFixed(2)} ${(y + s * 0.78).toFixed(2)},`,
    `  ${cx.toFixed(2)} ${botY.toFixed(2)} Z`,
  ].join(" ");
}

function buildFinderBorderSvg(ox, oy, cell, fillColor) {
  const outer = cell * 7;
  const innerCut = cell * 5;
  const center = cell * 3;
  const rOuter = (cell * 0.9).toFixed(2);
  const rCut = (cell * 0.55).toFixed(2);
  const rCore = (cell * 0.45).toFixed(2);
  return `
    <g>
      <rect x="${ox.toFixed(2)}" y="${oy.toFixed(2)}" width="${outer.toFixed(2)}" height="${outer.toFixed(2)}" rx="${rOuter}" fill="${fillColor}" />
      <rect x="${(ox + cell).toFixed(2)}" y="${(oy + cell).toFixed(2)}" width="${innerCut.toFixed(2)}" height="${innerCut.toFixed(2)}" rx="${rCut}" fill="#ffffff" />
      <rect x="${(ox + cell * 2).toFixed(2)}" y="${(oy + cell * 2).toFixed(2)}" width="${center.toFixed(2)}" height="${center.toFixed(2)}" rx="${rCore}" fill="${fillColor}" />
    </g>
  `;
}

/** Build inline pure-vector crisp Heart QR SVG with 4-module quiet zone and small center medallion */
function buildHeartQrSvg(url, boxSizePx = 236) {
  const qr = QRCode.create(url, { errorCorrectionLevel: "H" });
  const n = qr.modules.size;
  const anchors = getAlignmentAnchors(qr.version, n);

  const quietModules = 4;
  const cell = boxSizePx / (n + quietModules * 2);
  const qrSize = cell * n;
  const qrX = cell * quietModules;
  const qrY = cell * quietModules;

  // Keep central medallion <= 9% QR area so EC-H scans reliably at 300px, blur & camera grain
  const badgeRadius = Math.min(qrSize * 0.128, cell * 2.65);
  const cutModulesR = badgeRadius / cell + 0.04;
  const midMod = (n - 1) / 2;

  const heartPaths = [];
  const structCells = [];

  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (!qr.modules.get(r, c)) continue;
      const inFinder7 = (r < 7 && c < 7) || (r < 7 && c >= n - 7) || (r >= n - 7 && c < 7);
      if (inFinder7) continue;
      if (Math.hypot(r - midMod, c - midMod) <= cutModulesR) continue;

      const x = qrX + c * cell;
      const y = qrY + r * cell;
      if (isStructuralPattern(r, c, n, anchors)) {
        structCells.push(
          `<rect x="${x.toFixed(2)}" y="${y.toFixed(2)}" width="${(cell + 0.4).toFixed(2)}" height="${(
            cell + 0.4
          ).toFixed(2)}" rx="${(cell * 0.18).toFixed(2)}" />`
        );
      } else {
        heartPaths.push(heartModulePath(x, y, cell));
      }
    }
  }

  const findersSvg = [
    buildFinderBorderSvg(qrX, qrY, cell, "#8a183b"),
    buildFinderBorderSvg(qrX + (n - 7) * cell, qrY, cell, "#8a183b"),
    buildFinderBorderSvg(qrX, qrY + (n - 7) * cell, cell, "#8a183b"),
  ].join("\n");

  const cx = (qrX + qrSize / 2).toFixed(2);
  const cy = (qrY + qrSize / 2).toFixed(2);

  return `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${boxSizePx} ${boxSizePx}" width="${boxSizePx}" height="${boxSizePx}">
      <defs>
        <linearGradient id="qrHeartTone" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#b52350" />
          <stop offset="55%" stop-color="#991c43" />
          <stop offset="100%" stop-color="#831537" />
        </linearGradient>
        <linearGradient id="qrGoldMedal" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#945c0c" />
          <stop offset="45%" stop-color="#d2922a" />
          <stop offset="100%" stop-color="#7c4906" />
        </linearGradient>
      </defs>
      <rect width="${boxSizePx}" height="${boxSizePx}" rx="10" fill="#ffffff" />
      ${findersSvg}
      <g fill="#8a183b">${structCells.join("")}</g>
      <path d="${heartPaths.join(" ")}" fill="url(#qrHeartTone)" />
      <g transform="translate(${cx}, ${cy})">
        <circle r="${badgeRadius.toFixed(2)}" fill="#ffffff" stroke="#8a183b" stroke-width="2.4" />
        <circle r="${(badgeRadius - 3.2).toFixed(2)}" fill="#fffaf2" stroke="url(#qrGoldMedal)" stroke-width="1.4" />
        <text x="0" y="1" text-anchor="middle" dominant-baseline="central" font-family="Georgia, 'Times New Roman', serif" font-weight="700" font-size="${Math.round(
          badgeRadius * 0.86
        )}" fill="url(#qrGoldMedal)">100</text>
      </g>
    </svg>
  `;
}

async function loadCrispPhotoDataUri(photoId, w = 800) {
  const srcPath = path.join(FULL_DIR, `${photoId}.webp`);
  const buf = await sharp(srcPath).resize({ width: w, withoutEnlargement: true }).jpeg({ quality: 92 }).toBuffer();
  return `data:image/jpeg;base64,${buf.toString("base64")}`;
}

const FONT_LINKS = `
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@400;500;600;700&family=Cormorant+Garamond:ital,wght@0,600;0,700;1,600&family=Great+Vibes&family=Noto+Serif+TC:wght@500;600;700&display=swap" rel="stylesheet" />
`;

const SHARED_CARD_CSS = `
  *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
  :root {
    --font-script: "Great Vibes", cursive;
    --font-serif: "Cormorant Garamond", Georgia, serif;
    --font-zh: "Noto Serif TC", "PingFang TC", serif;
    --font-vi: "Be Vietnam Pro", -apple-system, sans-serif;
  }

  .card-canvas {
    position: relative;
    overflow: hidden;
    font-family: var(--font-vi);
    -webkit-font-smoothing: antialiased;
  }

  /* ===== FRONT CARD: DEEP WINE & ANTIQUE GOLD STATIONERY ===== */
  .card-front {
    width: 600px;
    height: 900px;
    background:
      radial-gradient(circle at 50% 24%, rgba(164, 48, 82, 0.36) 0%, transparent 52%),
      radial-gradient(circle at 20% 78%, rgba(214, 152, 86, 0.16) 0%, transparent 48%),
      radial-gradient(circle at 50% 45%, #301019 0%, #1d090f 60%, #100407 100%);
    color: #fff6ea;
    display: flex;
    flex-direction: column;
    align-items: center;
    padding: 34px 36px 34px;
  }

  .card-front.is-story {
    width: 540px;
    height: 960px;
    padding: 46px 34px 38px;
    justify-content: space-between;
  }

  .frame-border-outer {
    position: absolute;
    inset: 14px;
    border: 1.5px solid rgba(242, 208, 138, 0.62);
    border-radius: 10px;
    pointer-events: none;
  }

  .frame-border-inner {
    position: absolute;
    inset: 20px;
    border: 0.75px solid rgba(242, 208, 138, 0.28);
    border-radius: 6px;
    pointer-events: none;
  }

  .corner-ornament {
    position: absolute;
    width: 28px;
    height: 28px;
    pointer-events: none;
    opacity: 0.75;
  }
  .corner-tl { top: 20px; left: 20px; }
  .corner-tr { top: 20px; right: 20px; transform: scaleX(-1); }
  .corner-bl { bottom: 20px; left: 20px; transform: scaleY(-1); }
  .corner-br { bottom: 20px; right: 20px; transform: scale(-1, -1); }

  .bokeh-orb {
    position: absolute;
    border-radius: 50%;
    pointer-events: none;
    filter: blur(2px);
  }
  .sparkle-dot {
    position: absolute;
    width: 3px;
    height: 3px;
    border-radius: 50%;
    background: #ffebc2;
    opacity: 0.55;
    pointer-events: none;
  }

  .header-block {
    position: relative;
    z-index: 3;
    text-align: center;
    margin-bottom: 10px;
  }

  .eyebrow-date {
    display: inline-block;
    font-size: 9.5px;
    font-weight: 600;
    letter-spacing: 0.24em;
    text-transform: uppercase;
    color: #f4cf8d;
    padding: 3px 12px;
    border-radius: 999px;
    border: 0.8px solid rgba(244, 207, 141, 0.34);
    background: rgba(244, 207, 141, 0.08);
    margin-bottom: 6px;
  }

  .title-script {
    font-family: var(--font-script);
    font-size: 46px;
    font-weight: 400;
    line-height: 1.06;
    background: linear-gradient(135deg, #fff1c9 10%, #eec06d 50%, #ffe6ad 85%);
    -webkit-background-clip: text;
    background-clip: text;
    -webkit-text-fill-color: transparent;
    filter: drop-shadow(0 3px 10px rgba(0, 0, 0, 0.45));
  }
  .card-front.is-story .title-script { font-size: 44px; }

  .subtitle-zh {
    margin-top: 2px;
    font-family: var(--font-zh);
    font-size: 16px;
    font-weight: 600;
    letter-spacing: 0.24em;
    color: #fcebd4;
  }

  /* 3 Crisp Fanned Polaroid Memories */
  .polaroid-showcase {
    position: relative;
    z-index: 4;
    width: 100%;
    height: 204px;
    display: flex;
    align-items: center;
    justify-content: center;
    margin: 4px 0 6px;
  }
  .card-front.is-story .polaroid-showcase { height: 224px; margin: 10px 0; }

  .mini-polaroid {
    position: absolute;
    background: linear-gradient(160deg, #fffcf7 0%, #f5ece0 100%);
    padding: 8px 8px 25px;
    border-radius: 5px;
    box-shadow: 0 14px 30px rgba(4, 1, 2, 0.65);
    border: 0.6px solid rgba(255, 240, 215, 0.7);
  }
  .mini-polaroid img {
    display: block;
    width: 100%;
    object-fit: cover;
    border-radius: 2px;
  }
  .mini-polaroid-chin {
    position: absolute;
    left: 6px;
    right: 6px;
    bottom: 5px;
    text-align: center;
    font-family: var(--font-zh);
    font-size: 9.2px;
    font-weight: 600;
    color: #6b2232;
    letter-spacing: 0.04em;
    white-space: nowrap;
  }
  .washi-pin {
    position: absolute;
    top: -7px;
    left: 50%;
    transform: translateX(-50%) rotate(-2deg);
    width: 52px;
    height: 14px;
    border-radius: 1px;
    opacity: 0.9;
    box-shadow: 0 1px 3px rgba(0,0,0,0.22);
  }
  .washi-pink { background: repeating-linear-gradient(45deg, #f8b3c7, #f8b3c7 5px, #ea7ea0 5px, #ea7ea0 10px); }
  .washi-gold { background: repeating-linear-gradient(45deg, #f5d696, #f5d696 5px, #deb05a 5px, #deb05a 10px); }
  .washi-wine { background: repeating-linear-gradient(45deg, #e7a0b0, #e7a0b0 5px, #b85872 5px, #b85872 10px); }

  .p-left {
    width: 174px;
    left: 14px;
    top: 24px;
    transform: rotate(-8.5deg);
    z-index: 2;
  }
  .p-left img { height: 118px; }

  .p-right {
    width: 174px;
    right: 14px;
    top: 24px;
    transform: rotate(8.5deg);
    z-index: 2;
  }
  .p-right img { height: 118px; }

  .p-center {
    width: 214px;
    top: 4px;
    transform: rotate(-1.2deg);
    z-index: 5;
    padding: 9px 9px 28px;
    box-shadow: 0 20px 42px rgba(3, 1, 2, 0.78);
  }
  .p-center img { height: 140px; }

  .card-front.is-story .p-left { width: 156px; left: 4px; }
  .card-front.is-story .p-left img { height: 108px; }
  .card-front.is-story .p-right { width: 156px; right: 4px; }
  .card-front.is-story .p-right img { height: 108px; }
  .card-front.is-story .p-center { width: 196px; }
  .card-front.is-story .p-center img { height: 132px; }

  /* Heartfelt Bilingual Dedication */
  .dedication-block {
    position: relative;
    z-index: 4;
    text-align: center;
    max-width: 500px;
    margin: 4px 0 12px;
  }
  .dedication-ornament {
    font-size: 11px;
    letter-spacing: 0.4em;
    color: rgba(244, 207, 141, 0.75);
    margin-bottom: 5px;
  }
  .dedication-zh {
    font-family: var(--font-zh);
    font-size: 13.8px;
    font-weight: 500;
    line-height: 1.5;
    color: #fff6ea;
    text-shadow: 0 1px 8px rgba(0, 0, 0, 0.6);
  }
  .dedication-vi {
    margin-top: 3px;
    font-size: 11.2px;
    line-height: 1.48;
    color: #f4bccb;
  }

  /* Ivory QR Frame */
  .qr-keepsake-card {
    position: relative;
    z-index: 4;
    width: 312px;
    background: linear-gradient(165deg, #fffdf9 0%, #f7efe3 100%);
    border-radius: 16px;
    padding: 13px 16px 14px;
    box-shadow: 0 22px 46px rgba(3, 1, 2, 0.72), 0 0 0 1.5px rgba(242, 208, 138, 0.55);
    text-align: center;
  }
  .card-front.is-story .qr-keepsake-card { width: 300px; }

  .qr-card-ribbon {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    font-family: var(--font-zh);
    font-size: 12px;
    font-weight: 700;
    color: #7c1c36;
    letter-spacing: 0.08em;
    margin-bottom: 8px;
  }
  .qr-matrix-window {
    display: inline-flex;
    padding: 0;
    border-radius: 10px;
    overflow: hidden;
    box-shadow: inset 0 0 0 1px rgba(138, 24, 59, 0.14);
  }
  .qr-matrix-window svg { display: block; }

  .qr-scan-zh {
    margin-top: 8px;
    font-family: var(--font-zh);
    font-size: 12.2px;
    font-weight: 700;
    color: #6f172f;
    letter-spacing: 0.08em;
  }
  .qr-scan-vi {
    margin-top: 2px;
    font-size: 10px;
    font-weight: 500;
    color: #8c3f52;
  }

  /* Bottom Corners */
  .card-footer {
    position: relative;
    z-index: 4;
    width: 100%;
    display: flex;
    align-items: flex-end;
    justify-content: space-between;
    margin-top: auto;
    padding-top: 8px;
  }
  .footer-left { text-align: left; }
  .footer-right { text-align: right; }
  .footer-script {
    font-family: var(--font-script);
    font-size: 22px;
    line-height: 1;
    color: #f4cf8d;
    margin-bottom: 2px;
  }
  .footer-serif {
    font-family: var(--font-serif);
    font-style: italic;
    font-size: 14px;
    font-weight: 600;
    color: #f4cf8d;
    margin-bottom: 2px;
  }
  .footer-line {
    font-size: 9.8px;
    line-height: 1.42;
    color: rgba(255, 242, 224, 0.88);
  }
  .footer-sub {
    font-size: 9.2px;
    color: rgba(244, 188, 203, 0.86);
  }

  /* ===== BACK CARD: IVORY KEEPSAKE LETTER & 100-DAY TIMELINE ===== */
  .card-back {
    width: 600px;
    height: 900px;
    background: linear-gradient(155deg, #2b0f17 0%, #17060b 100%);
    padding: 20px;
    display: flex;
  }

  .back-sheet {
    position: relative;
    flex: 1;
    background: linear-gradient(175deg, #fffdf8 0%, #f9f1e4 100%);
    border-radius: 10px;
    border: 1.5px solid rgba(226, 185, 112, 0.65);
    padding: 28px 34px 24px;
    color: #4f1626;
    display: flex;
    flex-direction: column;
    box-shadow: inset 0 0 36px rgba(176, 116, 78, 0.08);
  }

  .back-sheet::before {
    content: "";
    position: absolute;
    inset: 8px;
    border: 0.75px solid rgba(142, 27, 62, 0.16);
    border-radius: 6px;
    pointer-events: none;
  }

  .wax-seal-row {
    display: flex;
    flex-direction: column;
    align-items: center;
    text-align: center;
    margin-bottom: 16px;
  }

  .wax-seal-circle {
    width: 58px;
    height: 58px;
    border-radius: 50%;
    background: radial-gradient(circle at 32% 30%, #b8294c 0%, #7d1530 68%, #4e091a 100%);
    box-shadow: 0 6px 14px rgba(78, 9, 26, 0.35), inset 0 1px 4px rgba(255, 224, 190, 0.45);
    border: 1.5px solid rgba(242, 208, 138, 0.65);
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    color: #ffe8ba;
    margin-bottom: 10px;
  }
  .wax-num { font-family: var(--font-serif); font-size: 20px; font-weight: 700; line-height: 0.95; }
  .wax-unit { font-family: var(--font-zh); font-size: 9px; letter-spacing: 0.12em; }

  .back-heading-zh {
    font-family: var(--font-zh);
    font-size: 21px;
    font-weight: 700;
    letter-spacing: 0.14em;
    color: #6b152d;
  }
  .back-heading-vi {
    margin-top: 2px;
    font-size: 11px;
    font-weight: 500;
    color: #934256;
    letter-spacing: 0.08em;
    text-transform: uppercase;
  }

  .milestone-list {
    position: relative;
    list-style: none;
    padding-left: 24px;
    margin: 6px 0 18px;
    display: flex;
    flex-direction: column;
    gap: 12px;
  }
  .milestone-list::before {
    content: "";
    position: absolute;
    left: 7px;
    top: 8px;
    bottom: 8px;
    width: 1.5px;
    background: linear-gradient(180deg, rgba(168, 52, 84, 0.18), rgba(168, 52, 84, 0.52), rgba(168, 52, 84, 0.18));
  }
  .milestone-item {
    position: relative;
    display: flex;
    flex-direction: column;
    gap: 1px;
  }
  .milestone-dot {
    position: absolute;
    left: -21px;
    top: 4px;
    width: 10px;
    height: 10px;
    border-radius: 50%;
    background: #9f2044;
    border: 2px solid #fff8ef;
    box-shadow: 0 0 0 1px rgba(159, 32, 68, 0.35);
  }
  .milestone-top {
    display: flex;
    align-items: baseline;
    gap: 8px;
  }
  .ms-date {
    font-family: var(--font-serif);
    font-weight: 700;
    font-size: 14px;
    color: #9e2145;
  }
  .ms-zh {
    font-family: var(--font-zh);
    font-size: 13px;
    font-weight: 600;
    color: #541627;
  }
  .ms-vi {
    font-size: 10.6px;
    color: #7c3f4e;
    line-height: 1.38;
  }

  .back-quote-box {
    background: rgba(142, 27, 62, 0.045);
    border-left: 3px solid #9f2044;
    border-radius: 0 8px 8px 0;
    padding: 12px 16px;
    margin-bottom: 18px;
  }
  .bq-zh {
    font-family: var(--font-zh);
    font-size: 13.4px;
    font-weight: 600;
    line-height: 1.56;
    color: #5c1629;
    text-wrap: balance;
  }
  .bq-vi {
    margin-top: 4px;
    font-size: 11px;
    font-style: italic;
    line-height: 1.48;
    color: #7f3d4d;
  }

  .handwritten-zone {
    flex: 1;
    display: flex;
    flex-direction: column;
    justify-content: flex-end;
    margin-bottom: 14px;
  }
  .hw-label {
    font-size: 10px;
    font-weight: 600;
    letter-spacing: 0.12em;
    color: #9f5a69;
    text-transform: uppercase;
    margin-bottom: 10px;
  }
  .hw-line {
    height: 28px;
    border-bottom: 1px dashed rgba(142, 27, 62, 0.25);
  }

  .back-footer {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding-top: 10px;
    border-top: 1px solid rgba(142, 27, 62, 0.14);
    font-size: 10px;
    color: #7e3d4c;
  }
  .back-footer strong {
    font-family: var(--font-zh);
    color: #5f1428;
  }
`;

const CORNER_ORNAMENT_SVG = `
  <svg viewBox="0 0 36 36" fill="none">
    <path d="M2 24 L2 2 L24 2" stroke="#f0ca86" stroke-width="1.6" />
    <path d="M6 16 C6 10 10 6 16 6" stroke="#f0ca86" stroke-width="1" />
    <circle cx="8" cy="8" r="1.8" fill="#f0ca86" />
  </svg>
`;

function buildFrontCardHtml(url, photos, { isStory = false } = {}) {
  const qrSize = isStory ? 228 : 236;
  const qrSvg = buildHeartQrSvg(url, qrSize);
  const bokehs = [
    { x: "8%", y: "14%", s: 120, c: "rgba(255,126,158,0.18)" },
    { x: "78%", y: "10%", s: 140, c: "rgba(244,210,146,0.15)" },
    { x: "5%", y: "58%", s: 150, c: "rgba(244,210,146,0.12)" },
    { x: "80%", y: "66%", s: 135, c: "rgba(255,126,158,0.16)" },
    { x: "42%", y: "88%", s: 160, c: "rgba(244,210,146,0.11)" },
  ]
    .map(
      (b) =>
        `<div class="bokeh-orb" style="left:${b.x};top:${b.y};width:${b.s}px;height:${b.s}px;background:radial-gradient(circle, ${b.c} 0%, transparent 70%);"></div>`
    )
    .join("");

  const sparkles = [
    [12, 18], [88, 22], [10, 44], [91, 46], [16, 74], [85, 79], [48, 6], [62, 92],
  ]
    .map(([l, t]) => `<span class="sparkle-dot" style="left:${l}%;top:${t}%;"></span>`)
    .join("");

  return `
    <section class="card-canvas card-front${isStory ? " is-story" : ""}">
      ${bokehs}
      ${sparkles}
      <div class="frame-border-outer"></div>
      <div class="frame-border-inner"></div>
      <div class="corner-ornament corner-tl">${CORNER_ORNAMENT_SVG}</div>
      <div class="corner-ornament corner-tr">${CORNER_ORNAMENT_SVG}</div>
      <div class="corner-ornament corner-bl">${CORNER_ORNAMENT_SVG}</div>
      <div class="corner-ornament corner-br">${CORNER_ORNAMENT_SVG}</div>

      <header class="header-block">
        <span class="eyebrow-date">${DATE_RANGE_DOT} · 100 NGÀY BÊN NHAU</span>
        <h1 class="title-script">One Hundred Days of Us</h1>
        <p class="subtitle-zh">我們的記憶 · 百日紀念</p>
      </header>

      <div class="polaroid-showcase">
        <figure class="mini-polaroid p-left">
          <span class="washi-pin washi-pink"></span>
          <img src="${photos.p14}" alt="Biển xanh tháng 9" style="object-position:52% 45%;" />
          <figcaption class="mini-polaroid-chin">09.25 · 九月晴海</figcaption>
        </figure>

        <figure class="mini-polaroid p-right">
          <span class="washi-pin washi-gold"></span>
          <img src="${photos.p18}" alt="Hoàng hôn tháng 10" style="object-position:48% 44%;" />
          <figcaption class="mini-polaroid-chin">10.26 · 橘紅黃昏</figcaption>
        </figure>

        <figure class="mini-polaroid p-center">
          <span class="washi-pin washi-wine"></span>
          <img src="${photos.p29}" alt="Cảng Chính Tân Cơ Long" style="object-position:52% 42%;" />
          <figcaption class="mini-polaroid-chin">12.16 · 正濱彩屋微笑</figcaption>
        </figure>
      </div>

      <div class="dedication-block">
        <div class="dedication-ornament">— ❦ —</div>
        <p class="dedication-zh">「遇見妳，是我最溫柔的日常；謝謝妳陪我走過這閃亮的一百天。」</p>
        <p class="dedication-vi">Gặp được em là điều bình yên nhất. Cảm ơn em đã cùng anh đi qua trăm ngày rực rỡ.</p>
      </div>

      <div class="qr-keepsake-card">
        <div class="qr-card-ribbon">♥ 光達 ❤ 美蘭 · 秘密回憶錄 ♥</div>
        <div class="qr-matrix-window">${qrSvg}</div>
        <p class="qr-scan-zh">掃一掃 · 拆開專屬百日驚喜</p>
        <p class="qr-scan-vi">Quét mã để mở món quà 100 ngày của chúng mình</p>
      </div>

      <footer class="card-footer">
        <div class="footer-left">
          <p class="footer-script">with love,</p>
          <p class="footer-line"><strong>光達</strong> 致 <strong>美蘭</strong></p>
          <p class="footer-sub">Từ ngày đầu tiên 2026.09.09</p>
        </div>
        <div class="footer-right">
          <p class="footer-serif">Always &amp; Forever</p>
          <p class="footer-line">十指緊扣 · 一如初見</p>
          <p class="footer-sub">Mãi nắm tay nhau nhé · 🔑 09·09</p>
        </div>
      </footer>
    </section>
  `;
}

function buildBackCardHtml() {
  const milestones = [
    { date: "09.09", zh: "正式牽起手的第一天", vi: "Khoảnh khắc mình chính thức nắm tay nhau bắt đầu câu chuyện." },
    { date: "09.25", zh: "海風、粉紅風箏與沙灘愛心", vi: "Biển xanh nắng gắt và bóng hai đứa chạm thành trái tim trên cát." },
    { date: "10.26", zh: "把橘紅色的黃昏擁入懷中", vi: "Tựa vai nhau bên kè biển, ôm trọn hoàng hôn đỏ rực buổi chiều tà." },
    { date: "11.20", zh: "淡水河口的風與深夜面膜笑聲", vi: "Đỉnh núi Đạm Thủy lộng gió cùng những đêm đắp mặt nạ cười không ngớt." },
    { date: "12.16", zh: "正濱漁港彩屋與甜蜜霜淇淋", vi: "Dãy nhà sắc màu Cảng Chính Tân và ly kem ngọt ngào sau bữa ăn." },
    { date: "12.18", zh: "圓滿 100 天 · 往後依然是妳", vi: "Tròn 100 ngày rực rỡ — cảm ơn em vì đã luôn ở cạnh anh." },
  ];

  return `
    <section class="card-canvas card-back">
      <div class="back-sheet">
        <div class="wax-seal-row">
          <div class="wax-seal-circle">
            <span class="wax-num">100</span>
            <span class="wax-unit">天</span>
          </div>
          <h2 class="back-heading-zh">致一百天的美蘭</h2>
          <p class="back-heading-vi">Gửi Mỹ Lan · Kỷ Niệm 100 Ngày Yêu Thương</p>
        </div>

        <ul class="milestone-list">
          ${milestones
            .map(
              (m) => `
            <li class="milestone-item">
              <span class="milestone-dot"></span>
              <div class="milestone-top">
                <span class="ms-date">${m.date}</span>
                <span class="ms-zh">${m.zh}</span>
              </div>
              <p class="ms-vi">${m.vi}</p>
            </li>`
            )
            .join("")}
        </ul>

        <div class="back-quote-box">
          <p class="bq-zh">「往後無數個一百天、無數個季節，我都想緊牽著妳的手，<br />把平凡的日子寫成詩。」</p>
          <p class="bq-vi">100 ngày tới, ngàn ngày sau, tay anh vẫn chỉ muốn nắm lấy tay em như ngày đầu tiên.</p>
        </div>

        <div class="handwritten-zone">
          <p class="hw-label">手寫給妳的悄悄話 · Lời nhắn viết tay</p>
          <div class="hw-line"></div>
          <div class="hw-line"></div>
          <div class="hw-line"></div>
        </div>

        <footer class="back-footer">
          <span><strong>光達 ❤ 美蘭</strong> · ${DATE_RANGE_DOT}</span>
          <span>🔑 Mật mã mở thiệp: <strong>0909</strong></span>
        </footer>
      </div>
    </section>
  `;
}

function wrapHtmlDocument(bodyHtml, extraStyle = "") {
  return `<!doctype html>
  <html lang="vi">
    <head>
      <meta charset="UTF-8" />
      ${FONT_LINKS}
      <style>${SHARED_CARD_CSS}\n${extraStyle}</style>
    </head>
    <body>${bodyHtml}</body>
  </html>`;
}

function buildA4PrintHtml(frontHtml, backHtml, { frontOnly = false } = {}) {
  // Exact 2x2 grid at native 600x900 card size on 1400x1976 canvas.
  // Printed with Playwright PDF scale = 90mm / 600px (= 0.56692913) onto A4 (210mm x 297mm -> 1400x1980 scaled):
  // - Each card prints at exactly 90mm x 135mm (2:3 ratio)
  // - Outer margins: 12mm left/right, 10.5mm top/bottom, 6mm cutter gap
  const extraStyle = `
    html, body { margin: 0; padding: 0; width: 1400px; background: #ffffff; }
    .a4-page {
      position: relative;
      width: 1400px;
      height: 1976px;
      display: grid;
      grid-template-columns: 600px 600px;
      grid-template-rows: 900px 900px;
      gap: 40px;
      justify-content: center;
      align-content: center;
      break-after: page;
      page-break-after: always;
      background: #ffffff;
    }
    .a4-page:last-child { break-after: auto; page-break-after: auto; }
    .a4-slot {
      position: relative;
      width: 600px;
      height: 900px;
      overflow: hidden;
      outline: 1px dashed rgba(130, 105, 112, 0.5);
      outline-offset: 2px;
    }
  `;
  const frontSlots = Array.from({ length: 4 }, () => `<div class="a4-slot">${frontHtml}</div>`).join("");
  const backSlots = Array.from({ length: 4 }, () => `<div class="a4-slot">${backHtml}</div>`).join("");
  const pages = frontOnly
    ? `<main class="a4-page">${frontSlots}</main>`
    : `<main class="a4-page">${frontSlots}</main><main class="a4-page">${backSlots}</main>`;
  return wrapHtmlDocument(pages, extraStyle);
}

/** Deterministic noise generator for camera ISO grain stress check */
function addSensorNoiseRgba(rawBuffer, amplitude = 20) {
  const out = Buffer.from(rawBuffer);
  let seed = 1337;
  for (let i = 0; i < out.length; i += 4) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const delta = ((seed & 0xff) / 255 - 0.5) * 2 * amplitude;
    out[i] = Math.max(0, Math.min(255, Math.round(out[i] + delta)));
    out[i + 1] = Math.max(0, Math.min(255, Math.round(out[i + 1] + delta)));
    out[i + 2] = Math.max(0, Math.min(255, Math.round(out[i + 2] + delta)));
  }
  return out;
}

async function decodeSharpImage(pipeline) {
  const { data: raw, info } = await pipeline.ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const res = jsQR(new Uint8ClampedArray(raw), info.width, info.height, { inversionAttempts: "dontInvert" });
  return { decoded: res?.data ?? null, width: info.width, height: info.height };
}

async function runFiveQrTests(pngPath, expectedUrl) {
  const base = await readFile(pngPath);
  const tFull = await decodeSharpImage(sharp(base));
  const t600 = await decodeSharpImage(sharp(base).resize(600));
  const t300 = await decodeSharpImage(sharp(base).resize(300));
  const tBlur = await decodeSharpImage(sharp(base).resize(800).blur(1.0));

  const { data: base800Raw, info: info800 } = await sharp(base).resize(800).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const noisyRaw = addSensorNoiseRgba(base800Raw, 10);
  const noisyRes = jsQR(new Uint8ClampedArray(noisyRaw), info800.width, info800.height, { inversionAttempts: "dontInvert" });

  return [
    { name: "full", size: `${tFull.width}x${tFull.height}`, ok: tFull.decoded === expectedUrl, decoded: tFull.decoded },
    { name: "600px", size: `${t600.width}x${t600.height}`, ok: t600.decoded === expectedUrl, decoded: t600.decoded },
    { name: "300px", size: `${t300.width}x${t300.height}`, ok: t300.decoded === expectedUrl, decoded: t300.decoded },
    { name: "blur(1px)", size: `${tBlur.width}x${tBlur.height}`, ok: tBlur.decoded === expectedUrl, decoded: tBlur.decoded },
    { name: "noise(±10)", size: `${info800.width}x${info800.height}`, ok: noisyRes?.data === expectedUrl, decoded: noisyRes?.data ?? null },
  ];
}

async function waitForFontsAndImages(page) {
  await page.evaluate(async () => {
    await document.fonts.ready;
    const imgs = Array.from(document.querySelectorAll("img"));
    await Promise.all(
      imgs.map((img) =>
        img.complete ? Promise.resolve() : new Promise((r) => ((img.onload = r), (img.onerror = r)))
      )
    );
  });
}

export async function generatePolaroidQrSuite(url = DEFAULT_URL) {
  await mkdir(QR_OUT_DIR, { recursive: true });

  const photos = {
    p14: await loadCrispPhotoDataUri("p14", 800),
    p18: await loadCrispPhotoDataUri("p18", 800),
    p29: await loadCrispPhotoDataUri("p29", 900),
  };

  const frontHtml = buildFrontCardHtml(url, photos, { isStory: false });
  const backHtml = buildBackCardHtml();
  const storyHtml = buildFrontCardHtml(url, photos, { isStory: true });

  const front10x15Png = path.join(QR_OUT_DIR, "thiep-100-ngay-10x15cm.png");
  const front10x15Jpg = path.join(QR_OUT_DIR, "thiep-100-ngay-10x15cm.jpg");
  const back10x15Png = path.join(QR_OUT_DIR, "thiep-mat-sau-10x15cm.png");
  const back10x15Jpg = path.join(QR_OUT_DIR, "thiep-mat-sau-10x15cm.jpg");
  const legacyPng = path.join(QR_OUT_DIR, "qr-love.png");
  const legacyPdf = path.join(QR_OUT_DIR, "qr-love.pdf");
  const a4Pdf = path.join(QR_OUT_DIR, "thiep-100-ngay-A4.pdf");
  const a4FrontPdf = path.join(QR_OUT_DIR, "thiep-100-ngay-A4-mat-truoc.pdf");
  const storyPng = path.join(QR_OUT_DIR, "qr-love-story.png");

  const browser = await chromium.launch({
    executablePath: CHROME_EXEC,
    headless: true,
    args: ["--no-sandbox"],
  });

  let frontBuf;
  let backBuf;
  let storyBuf;
  try {
    // 1. Front Card 10x15 cm (600x900 @ 2x -> 1200x1800 px)
    const ctxFront = await browser.newContext({ viewport: { width: 600, height: 900 }, deviceScaleFactor: 2 });
    const pF = await ctxFront.newPage();
    await pF.setContent(wrapHtmlDocument(frontHtml, "html,body{margin:0;padding:0;}"), { waitUntil: "networkidle" });
    await waitForFontsAndImages(pF);
    frontBuf = await pF.screenshot({ type: "png" });
    await ctxFront.close();

    // 2. Back Card 10x15 cm (1200x1800 px)
    const ctxBack = await browser.newContext({ viewport: { width: 600, height: 900 }, deviceScaleFactor: 2 });
    const pB = await ctxBack.newPage();
    await pB.setContent(wrapHtmlDocument(backHtml, "html,body{margin:0;padding:0;}"), { waitUntil: "networkidle" });
    await waitForFontsAndImages(pB);
    backBuf = await pB.screenshot({ type: "png" });
    await ctxBack.close();

    // 3. 9:16 Story Wallpaper (540x960 @ 2x -> 1080x1920 px)
    const ctxStory = await browser.newContext({ viewport: { width: 540, height: 960 }, deviceScaleFactor: 2 });
    const pS = await ctxStory.newPage();
    await pS.setContent(wrapHtmlDocument(storyHtml, "html,body{margin:0;padding:0;}"), { waitUntil: "networkidle" });
    await waitForFontsAndImages(pS);
    storyBuf = await pS.screenshot({ type: "png" });
    await ctxStory.close();

    // 4. Vector PDF: 100mm x 150mm 2-sided single card (qr-love.pdf)
    const ctxSinglePdf = await browser.newContext({ viewport: { width: 600, height: 900 } });
    const pSinglePdf = await ctxSinglePdf.newPage();
    await pSinglePdf.setContent(
      wrapHtmlDocument(
        `<div class="pdf-page">${frontHtml}</div><div class="pdf-page">${backHtml}</div>`,
        `html,body{margin:0;padding:0;width:600px;background:#100407;}
         .pdf-page{position:relative;width:600px;height:899px;overflow:hidden;break-after:page;page-break-after:always;}
         .pdf-page:last-child{break-after:auto;page-break-after:auto;}`
      ),
      { waitUntil: "networkidle" }
    );
    await waitForFontsAndImages(pSinglePdf);
    await pSinglePdf.pdf({
      path: legacyPdf,
      width: "100mm",
      height: "150mm",
      scale: 0.6298,
      preferCSSPageSize: false,
      printBackground: true,
      margin: { top: 0, right: 0, bottom: 0, left: 0 },
    });
    await ctxSinglePdf.close();

    // 5. Vector PDF: A4 4-up 2-page printable sheet (thiep-100-ngay-A4.pdf) + 1-page front-only (thiep-100-ngay-A4-mat-truoc.pdf)
    const ctxA4 = await browser.newContext({ viewport: { width: 1400, height: 1980 } });
    const pA4 = await ctxA4.newPage();
    await pA4.setContent(buildA4PrintHtml(frontHtml, backHtml), { waitUntil: "networkidle" });
    await waitForFontsAndImages(pA4);
    await pA4.pdf({
      path: a4Pdf,
      format: "A4",
      scale: 0.5669,
      preferCSSPageSize: false,
      printBackground: true,
      margin: { top: 0, right: 0, bottom: 0, left: 0 },
    });
    await pA4.setContent(buildA4PrintHtml(frontHtml, backHtml, { frontOnly: true }), { waitUntil: "networkidle" });
    await waitForFontsAndImages(pA4);
    await pA4.pdf({
      path: a4FrontPdf,
      format: "A4",
      scale: 0.5669,
      preferCSSPageSize: false,
      printBackground: true,
      margin: { top: 0, right: 0, bottom: 0, left: 0 },
    });
    await ctxA4.close();
  } finally {
    await browser.close();
  }

  // Save crisp PNGs & JPEGs
  await Promise.all([
    writeFile(front10x15Png, frontBuf),
    writeFile(legacyPng, frontBuf),
    sharp(frontBuf).jpeg({ quality: 94, mozjpeg: true }).toFile(front10x15Jpg),
    writeFile(back10x15Png, backBuf),
    sharp(backBuf).jpeg({ quality: 94, mozjpeg: true }).toFile(back10x15Jpg),
    writeFile(storyPng, storyBuf),
  ]);

  const [frontTests, storyTests] = await Promise.all([
    runFiveQrTests(front10x15Png, url),
    runFiveQrTests(storyPng, url),
  ]);

  const allPassed = [...frontTests, ...storyTests].every((t) => t.ok);
  if (!allPassed) {
    console.error("FRONT 5-TEST:", frontTests);
    console.error("STORY 5-TEST:", storyTests);
    throw new Error("One or more jsQR stress tests failed! See results above.");
  }

  return {
    url,
    dateRange: DATE_RANGE_DOT,
    outputs: {
      frontPng: front10x15Png,
      frontJpg: front10x15Jpg,
      backPng: back10x15Png,
      backJpg: back10x15Jpg,
      a4Pdf,
      a4FrontPdf,
      singlePdf: legacyPdf,
      legacyPng,
      storyPng,
    },
    jsQrResults: {
      front5Tests: frontTests,
      story5Tests: storyTests,
    },
  };
}

const isCli = import.meta.url === `file://${process.argv[1]}`;
if (isCli) {
  const url = process.argv[2] || DEFAULT_URL;
  generatePolaroidQrSuite(url)
    .then((res) => console.log(JSON.stringify(res, null, 2)))
    .catch((err) => {
      console.error(err);
      process.exit(1);
    });
}
