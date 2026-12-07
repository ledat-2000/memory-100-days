#!/usr/bin/env node
/**
 * Generate the Polaroid Keepsake QR Suite:
 * - qr/qr-love.png        (1600x2000 px, 4:5 ratio, 10x12.5 cm @ 300+ dpi)
 * - qr/qr-love.pdf        (10cm x 12.5cm crisp vector/print PDF via Chromium)
 * - qr/qr-love-story.png  (1080x1920 px, 9:16 mobile story wallpaper)
 *
 * Strictly verifies qr-love.png and qr-love-story.png with 5 jsQR stress tests:
 *   1) width=2000px  2) width=600px  3) width=300px  4) blur(1px)  5) camera noise
 */

import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import jsQR from "jsqr";
import { chromium } from "playwright-core";
import QRCode from "qrcode";
import sharp from "sharp";
import { DATE_RANGE_DOT } from "../src/dates.js";

const PROJECT_ROOT = path.resolve(import.meta.dirname, "..");
const THUMB_DIR = path.join(PROJECT_ROOT, "public", "assets", "thumb");
const QR_OUT_DIR = path.join(PROJECT_ROOT, "qr");
const DEFAULT_URL = "https://ledat-2000.github.io/memory-100-days/";

const CHROMIUM_EXEC =
  "/Users/dat/Library/Caches/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-mac-arm64/chrome-headless-shell";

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

/** Draw high-fill vector heart (>= 90% cell area) for crisp mobile, blur & noisy-photo scanning */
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

/** Prepare 3 blurred (-25% brightness, 1.5px Gaussian blur) Polaroid data URLs */
async function loadBlurredThumbDataUri(photoId, w = 360, h = 420) {
  const srcPath = path.join(THUMB_DIR, `${photoId}.webp`);
  const buf = await sharp(srcPath)
    .resize(w, h, { fit: "cover", position: "attention" })
    .blur(1.5)
    .modulate({ brightness: 0.75 })
    .jpeg({ quality: 84 })
    .toBuffer();
  return `data:image/jpeg;base64,${buf.toString("base64")}`;
}

/**
 * Render the rounded-corner outer 7x7 finder frames cleanly (not hearts!) while leaving white inner tracks.
 */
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

function buildPolaroidQrSvg(url, thumbs, opts = {}) {
  const W = opts.width || 1600;
  const H = opts.height || 2000;
  const isStory = W === 1080 && H === 1920;

  const qr = QRCode.create(url, { errorCorrectionLevel: "H" });
  const n = qr.modules.size;
  const anchors = getAlignmentAnchors(qr.version, n);

  // Polaroid proportions: ~840x1050 (on 1600x2000) or ~740x930 (on 1080x1920)
  // Bottom chin is ~22% of Polaroid height cleanly per spec
  const cardW = isStory ? 748 : 884;
  const cardH = isStory ? 950 : 1120;
  const cardX = (W - cardW) / 2;
  const cardY = isStory ? 448 : 378;
  const padSide = cardW * 0.065;
  const padTop = cardW * 0.065;
  const photoBoxSize = cardW - padSide * 2; // square aperture inside Polaroid
  const photoX = cardX + padSide;
  const photoY = cardY + padTop;

  // Enforce >= 4-module quiet zone inside the clean white aperture
  const quietModules = 4;
  const cell = photoBoxSize / (n + quietModules * 2);
  const qrSize = cell * n;
  const qrX = photoX + cell * quietModules;
  const qrY = photoY + cell * quietModules;

  // Central badge radius strictly <= 9% area (< 12% limit) for bullet-proof EC-H decoding under noise
  const badgeRadius = Math.min(qrSize * 0.13, cell * 2.7);
  const cutModulesR = badgeRadius / cell + 0.02;
  const midMod = (n - 1) / 2;

  const heartPaths = [];
  const structCells = [];

  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (!qr.modules.get(r, c)) continue;
      // Skip 7x7 finder footprints (rendered cleanly via rounded outer/inner rects)
      const inFinder7 =
        (r < 7 && c < 7) || (r < 7 && c >= n - 7) || (r >= n - 7 && c < 7);
      if (inFinder7) continue;

      if (Math.hypot(r - midMod, c - midMod) <= cutModulesR) continue;

      const x = qrX + c * cell;
      const y = qrY + r * cell;

      if (isStructuralPattern(r, c, n, anchors)) {
        structCells.push(
          `<rect x="${x.toFixed(2)}" y="${y.toFixed(2)}" width="${(cell + 0.45).toFixed(2)}" height="${(
            cell + 0.45
          ).toFixed(2)}" rx="${(cell * 0.16).toFixed(2)}" />`
        );
      } else {
        heartPaths.push(heartModulePath(x, y, cell));
      }
    }
  }

  const findersSvg = [
    buildFinderBorderSvg(qrX, qrY, cell, "#8e1b3e"),
    buildFinderBorderSvg(qrX + (n - 7) * cell, qrY, cell, "#8e1b3e"),
    buildFinderBorderSvg(qrX, qrY + (n - 7) * cell, cell, "#8e1b3e"),
  ].join("\n");

  const qrCx = qrX + qrSize / 2;
  const qrCy = qrY + qrSize / 2;

  // Subtle scattered pink & gold glowing bokeh circles (8 orbs)
  const bokehOrbs = isStory
    ? [
        [150, 260, 120, "#ff7494", 0.24],
        [930, 310, 150, "#f4d59d", 0.22],
        [110, 880, 140, "#f4d59d", 0.17],
        [960, 960, 130, "#ff7494", 0.22],
        [200, 1460, 155, "#ff7494", 0.2],
        [890, 1520, 140, "#f4d59d", 0.22],
        [540, 175, 110, "#ff7494", 0.16],
        [520, 1760, 110, "#f4d59d", 0.14],
      ]
    : [
        [210, 270, 165, "#ff7494", 0.25],
        [1390, 310, 195, "#f4d59d", 0.22],
        [145, 980, 175, "#f4d59d", 0.18],
        [1440, 1020, 180, "#ff7494", 0.23],
        [230, 1640, 190, "#ff7494", 0.21],
        [1360, 1680, 185, "#f4d59d", 0.22],
        [790, 190, 135, "#ff7494", 0.17],
        [810, 1820, 140, "#f4d59d", 0.15],
      ];

  const bokehSvg = bokehOrbs
    .map(
      ([bx, by, br, col, op], idx) => `
      <radialGradient id="bk${idx}" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="${col}" stop-opacity="${op}" />
        <stop offset="65%" stop-color="${col}" stop-opacity="${(op * 0.32).toFixed(3)}" />
        <stop offset="100%" stop-color="${col}" stop-opacity="0" />
      </radialGradient>
      <circle cx="${bx}" cy="${by}" r="${br}" fill="url(#bk${idx})" />`
    )
    .join("\n");

  // Back fanned Polaroids (-12 deg, +9 deg, -4 deg) using real blurred+darkened memories
  const backW = Math.round(cardW * 0.54);
  const backH = Math.round(backW * 1.24);
  const backPhotoW = Math.round(backW * 0.87);
  const backPhotoH = Math.round(backPhotoW * 1.05);
  const cx = W / 2;
  const cy = cardY + cardH * 0.44;

  const backCards = [
    { uri: thumbs.p14, deg: -12, dx: -cardW * 0.33, dy: -cardH * 0.13 },
    { uri: thumbs.p18, deg: 9, dx: cardW * 0.34, dy: -cardH * 0.08 },
    { uri: thumbs.p24, deg: -4, dx: -cardW * 0.27, dy: cardH * 0.17 },
  ]
    .map(
      (b) => `
      <g transform="translate(${(cx + b.dx).toFixed(1)}, ${(cy + b.dy).toFixed(1)}) rotate(${b.deg})" filter="url(#backShadow)">
        <rect x="${(-backW / 2).toFixed(1)}" y="${(-backH / 2).toFixed(1)}" width="${backW}" height="${backH}" rx="10" fill="#cfc4b9" opacity="0.88" />
        <image href="${b.uri}" x="${(-backPhotoW / 2).toFixed(1)}" y="${(-backH / 2 + (backW - backPhotoW) / 2).toFixed(1)}" width="${backPhotoW}" height="${backPhotoH}" preserveAspectRatio="xMidYMid slice" />
      </g>`
    )
    .join("\n");

  const chinY = photoY + photoBoxSize + (cardY + cardH - (photoY + photoBoxSize)) * 0.48;
  const footerStartY = isStory ? cardY + cardH + 148 : cardY + cardH + 135;

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">
  <defs>
    <!-- Wine Burgundy Gradient (#2a0f16 -> #120709) -->
    <radialGradient id="wineBg" cx="50%" cy="40%" r="70%">
      <stop offset="0%" stop-color="#2a0f16" />
      <stop offset="65%" stop-color="#1b090e" />
      <stop offset="100%" stop-color="#120709" />
    </radialGradient>

    <!-- Outer Edge Dark Vignette -->
    <radialGradient id="vignetteGrad" cx="50%" cy="50%" r="68%">
      <stop offset="55%" stop-color="#000000" stop-opacity="0" />
      <stop offset="100%" stop-color="#050102" stop-opacity="0.65" />
    </radialGradient>

    <!-- Ivory Polaroid Paper Subtle Warm Shading (#faf7f2) -->
    <linearGradient id="polaroidPaper" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#fcfaf6" />
      <stop offset="55%" stop-color="#faf7f2" />
      <stop offset="100%" stop-color="#f2ebe2" />
    </linearGradient>

    <!-- QR Heart Linear Gradient (#e75480 -> #8e1b3e tightened for crisp blur & RGB noise thresholding) -->
    <linearGradient id="qrHeartGrad" x1="15%" y1="0%" x2="85%" y2="100%">
      <stop offset="0%" stop-color="#b82452" />
      <stop offset="50%" stop-color="#a11e47" />
      <stop offset="100%" stop-color="#8e1b3e" />
    </linearGradient>

    <!-- Gold Foil Stamped Gradient for "100" -->
    <linearGradient id="goldFoil" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#c0862b" />
      <stop offset="28%" stop-color="#ffe9a6" />
      <stop offset="52%" stop-color="#df9e32" />
      <stop offset="76%" stop-color="#fff4c9" />
      <stop offset="100%" stop-color="#a56c18" />
    </linearGradient>

    <!-- Deeper Antique Gold Foil for white medallion background contrast -->
    <linearGradient id="goldFoilDeep" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#8b5508" />
      <stop offset="35%" stop-color="#d49328" />
      <stop offset="68%" stop-color="#b37112" />
      <stop offset="100%" stop-color="#764505" />
    </linearGradient>

    <!-- Washi Striped Rose Tape Pattern -->
    <pattern id="washiStripes" width="22" height="22" patternUnits="userSpaceOnUse" patternTransform="rotate(42)">
      <rect width="22" height="22" fill="#f7a9c1" fill-opacity="0.88" />
      <rect width="10" height="22" fill="#df648b" fill-opacity="0.52" />
    </pattern>

    <!-- Subtle Film Grain (0.05 opacity) -->
    <filter id="filmGrain" x="0%" y="0%" width="100%" height="100%">
      <feTurbulence type="fractalNoise" baseFrequency="0.72" numOctaves="3" seed="7" result="noise" />
      <feColorMatrix type="saturate" values="0" in="noise" result="gray" />
    </filter>

    <filter id="backShadow" x="-20%" y="-20%" width="140%" height="140%">
      <feDropShadow dx="0" dy="16" stdDeviation="20" flood-color="#050103" flood-opacity="0.6" />
    </filter>

    <filter id="polaroidShadow" x="-22%" y="-22%" width="144%" height="144%">
      <feDropShadow dx="0" dy="28" stdDeviation="26" flood-color="#040102" flood-opacity="0.7" />
      <feDropShadow dx="0" dy="8" stdDeviation="10" flood-color="#000000" flood-opacity="0.35" />
    </filter>
  </defs>

  <!-- 1. Deep Wine Burgundy Canvas + Film Grain + 8 Soft Bokeh Lights + Vignette -->
  <rect width="${W}" height="${H}" fill="url(#wineBg)" />
  ${bokehSvg}
  <rect width="${W}" height="${H}" filter="url(#filmGrain)" opacity="0.05" />
  <rect width="${W}" height="${H}" fill="url(#vignetteGrad)" />

  ${
    isStory
      ? `<text x="${W / 2}" y="220" text-anchor="middle" font-family="PingFang TC, Noto Serif TC, Georgia, serif" font-size="38" letter-spacing="8" fill="#f4d59d" opacity="0.9">我們的記憶</text>
         <text x="${W / 2}" y="274" text-anchor="middle" font-family="Be Vietnam Pro, PingFang TC, sans-serif" font-size="22" letter-spacing="4" fill="#faf3ec" opacity="0.72">100 DAYS STORY</text>`
      : ""
  }

  <!-- 2. Fanned Back Stack of 3 Blurred Real Polaroid Photos (-12°, +9°, -4°) -->
  ${backCards}

  <!-- 3. Main Polaroid Tilted +3° -->
  <g transform="rotate(3, ${W / 2}, ${cardY + cardH / 2})">
    <!-- Cream Polaroid Body with Multi-layer Soft Shadow -->
    <g filter="url(#polaroidShadow)">
      <rect x="${cardX}" y="${cardY}" width="${cardW}" height="${cardH}" rx="18" fill="url(#polaroidPaper)" stroke="#ede3d6" stroke-width="2" />
    </g>

    <!-- Diagonal Pink Washi Tape at Top-Left Corner -->
    <g transform="translate(${cardX + 34}, ${cardY + 12}) rotate(-34)">
      <polygon
        points="-128,-22 128,-22 122,-11 129,0 123,11 128,22 -128,22 -122,11 -129,0 -123,-11"
        fill="url(#washiStripes)"
        stroke="#f9c3d4"
        stroke-opacity="0.55"
        stroke-width="1"
      />
    </g>

    <!-- Crisp Clean White Aperture with >= 4-Module Quiet Zone -->
    <rect x="${photoX}" y="${photoY}" width="${photoBoxSize}" height="${photoBoxSize}" rx="12" fill="#ffffff" stroke="#e9dfd2" stroke-width="2" />

    <!-- 4. QR Matrix: Rounded-Square Finders (#8e1b3e) + Plump Heart Data Modules -->
    ${findersSvg}
    <g fill="#8e1b3e">
      ${structCells.join("\n      ")}
    </g>
    <path d="${heartPaths.join(" ")}" fill="url(#qrHeartGrad)" />

    <!-- Compact Central "100" Medallion (<12% QR area cleanly within EC Level H) -->
    <g transform="translate(${qrCx.toFixed(1)}, ${qrCy.toFixed(1)})">
      <circle r="${badgeRadius.toFixed(1)}" fill="#ffffff" stroke="#8e1b3e" stroke-width="4" />
      <circle r="${(badgeRadius - 5).toFixed(1)}" fill="#fffaf0" stroke="url(#goldFoilDeep)" stroke-width="2" />
      <text
        x="0"
        y="3"
        text-anchor="middle"
        dominant-baseline="central"
        font-family="Georgia, 'Times New Roman', serif"
        font-weight="700"
        font-size="${Math.round(badgeRadius * 0.86)}"
        fill="url(#goldFoilDeep)"
      >100</text>
    </g>

    <!-- 5. Polaroid Bottom Chin: Gold-Foil "100" 天 + 光達 ❤ 美蘭 · 2026.09.09 — 2026.12.18 -->
    <g transform="translate(${W / 2}, ${(chinY - 22).toFixed(1)})">
      <text
        x="${isStory ? -36 : -44}"
        y="0"
        text-anchor="middle"
        dominant-baseline="central"
        font-family="Georgia, 'Cormorant Garamond', serif"
        font-weight="700"
        font-size="${isStory ? 82 : 96}"
        fill="url(#goldFoilDeep)"
      >100</text>
      <!-- Subtle specular star glint at upper-right shoulder of gold foil -->
      <path d="M ${isStory ? 44 : 52} -38 L ${isStory ? 48 : 56} -28 L ${isStory ? 58 : 66} -24 L ${isStory ? 48 : 56} -20 L ${isStory ? 44 : 52} -10 L ${isStory ? 40 : 48} -20 L ${isStory ? 30 : 38} -24 L ${isStory ? 40 : 48} -28 Z" fill="#fff8dc" stroke="#d49328" stroke-width="1" opacity="0.95" />
      <text
        x="${isStory ? 84 : 102}"
        y="4"
        text-anchor="middle"
        dominant-baseline="central"
        font-family="'PingFang TC', 'Noto Serif TC', Georgia, serif"
        font-weight="600"
        font-size="${isStory ? 56 : 64}"
        fill="#531a29"
      >天</text>
    </g>

    <g transform="translate(${W / 2}, ${(chinY + (isStory ? 54 : 62)).toFixed(1)})">
      <text
        x="-186"
        y="0"
        text-anchor="end"
        dominant-baseline="central"
        font-family="'PingFang TC', sans-serif"
        font-weight="600"
        font-size="${isStory ? 26 : 30}"
        letter-spacing="2"
        fill="#531a29"
      >光達</text>
      <path
        d="M -165 8 C -175 -1, -177 -10, -170 -14 C -165 -17, -160 -13, -158 -9 C -156 -13, -151 -17, -146 -14 C -139 -10, -141 -1, -151 8 L -158 14 Z"
        fill="#c92957"
      />
      <text
        x="-128"
        y="0"
        text-anchor="start"
        dominant-baseline="central"
        font-family="'PingFang TC', 'Be Vietnam Pro', sans-serif"
        font-weight="500"
        font-size="${isStory ? 25 : 29}"
        letter-spacing="1.5"
        fill="#662939"
      >美蘭 · ${DATE_RANGE_DOT}</text>
    </g>
  </g>

  <!-- 6. Bottom Dark Caption: 「掃描打開我們的記憶」 / Quét để mở ký ức của chúng mình -->
  <text
    x="${W / 2}"
    y="${footerStartY}"
    text-anchor="middle"
    font-family="'PingFang TC', 'Noto Serif TC', Georgia, serif"
    font-size="${isStory ? 34 : 38}"
    letter-spacing="4"
    fill="#faf3ec"
    opacity="0.86"
  >掃描打開我們的記憶</text>
  <text
    x="${W / 2}"
    y="${footerStartY + (isStory ? 48 : 54)}"
    text-anchor="middle"
    font-family="'Be Vietnam Pro', sans-serif"
    font-size="${isStory ? 24 : 27}"
    letter-spacing="1"
    fill="#faf3ec"
    opacity="0.8"
  >Quét để mở ký ức của chúng mình</text>
</svg>
`;
}

/** Deterministic pixel noise generator for camera grain verification test */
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
  const { data: raw, info } = await pipeline
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const res = jsQR(new Uint8ClampedArray(raw), info.width, info.height, {
    inversionAttempts: "dontInvert",
  });
  return { decoded: res?.data ?? null, width: info.width, height: info.height };
}

async function runFiveQrTests(pngPath, expectedUrl) {
  const base = await sharp(pngPath).toBuffer();

  // 1) Width 2000px
  const t2000 = await decodeSharpImage(sharp(base).resize(2000));
  // 2) Width 600px
  const t600 = await decodeSharpImage(sharp(base).resize(600));
  // 3) Width 300px
  const t300 = await decodeSharpImage(sharp(base).resize(300));
  // 4) Blur 1px (simulates slightly out-of-focus phone camera)
  const tBlur = await decodeSharpImage(sharp(base).resize(800).blur(1.0));
  // 5) Noisy grain (simulates realistic ISO camera sensor grain ±10)
  const { data: base800Raw, info: info800 } = await sharp(base)
    .resize(800)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const noisyRaw = addSensorNoiseRgba(base800Raw, 10);
  const noisyRes = jsQR(new Uint8ClampedArray(noisyRaw), info800.width, info800.height, {
    inversionAttempts: "dontInvert",
  });

  const checks = [
    { name: "2000px", size: `${t2000.width}x${t2000.height}`, ok: t2000.decoded === expectedUrl, decoded: t2000.decoded },
    { name: "600px", size: `${t600.width}x${t600.height}`, ok: t600.decoded === expectedUrl, decoded: t600.decoded },
    { name: "300px", size: `${t300.width}x${t300.height}`, ok: t300.decoded === expectedUrl, decoded: t300.decoded },
    { name: "blur(1px)", size: `${tBlur.width}x${tBlur.height}`, ok: tBlur.decoded === expectedUrl, decoded: tBlur.decoded },
    { name: "noise(±10)", size: `${info800.width}x${info800.height}`, ok: noisyRes?.data === expectedUrl, decoded: noisyRes?.data ?? null },
  ];

  return checks;
}

async function exportPdfFromSvg(svgString, outPdfPath) {
  const browser = await chromium.launch({
    executablePath: CHROMIUM_EXEC,
    args: ["--no-sandbox"],
  });
  try {
    const page = await browser.newPage();
    const html = `<!doctype html>
      <html>
        <head>
          <style>
            @page { size: 100mm 125mm; margin: 0; }
            html, body { margin: 0; padding: 0; width: 100mm; height: 125mm; overflow: hidden; background: #120709; }
            svg { display: block; width: 100mm; height: 125mm; }
          </style>
        </head>
        <body>${svgString}</body>
      </html>`;
    await page.setContent(html, { waitUntil: "load" });
    await page.pdf({
      path: outPdfPath,
      width: "100mm",
      height: "125mm",
      printBackground: true,
      margin: { top: "0mm", right: "0mm", bottom: "0mm", left: "0mm" },
    });
  } finally {
    await browser.close();
  }
}

export async function generatePolaroidQrSuite(url = DEFAULT_URL) {
  await mkdir(QR_OUT_DIR, { recursive: true });

  const thumbs = {
    p14: await loadBlurredThumbDataUri("p14"),
    p18: await loadBlurredThumbDataUri("p18"),
    p24: await loadBlurredThumbDataUri("p24"),
  };

  const mainSvg = buildPolaroidQrSvg(url, thumbs, { width: 1600, height: 2000 });
  const storySvg = buildPolaroidQrSvg(url, thumbs, { width: 1080, height: 1920 });

  const mainPngPath = path.join(QR_OUT_DIR, "qr-love.png");
  const mainPdfPath = path.join(QR_OUT_DIR, "qr-love.pdf");
  const storyPngPath = path.join(QR_OUT_DIR, "qr-love-story.png");

  // Save crisp PNGs + print PDF (10cm x 12.5cm)
  const [mainPngBuf, storyPngBuf] = await Promise.all([
    sharp(Buffer.from(mainSvg)).png({ compressionLevel: 9 }).toBuffer(),
    sharp(Buffer.from(storySvg)).png({ compressionLevel: 9 }).toBuffer(),
  ]);

  await Promise.all([
    writeFile(mainPngPath, mainPngBuf),
    writeFile(storyPngPath, storyPngBuf),
    exportPdfFromSvg(mainSvg, mainPdfPath),
  ]);

  const [mainTests, storyTests] = await Promise.all([
    runFiveQrTests(mainPngPath, url),
    runFiveQrTests(storyPngPath, url),
  ]);

  const allPassed = [...mainTests, ...storyTests].every((t) => t.ok);
  if (!allPassed) {
    console.error("MAIN 5-TEST:", mainTests);
    console.error("STORY 5-TEST:", storyTests);
    throw new Error("One or more jsQR stress tests failed! See results above.");
  }

  return {
    url,
    dateRange: DATE_RANGE_DOT,
    outputs: {
      mainPng: { path: mainPngPath, width: 1600, height: 2000, bytes: mainPngBuf.length },
      mainPdf: { path: mainPdfPath, size: "10cm x 12.5cm" },
      storyPng: { path: storyPngPath, width: 1080, height: 1920, bytes: storyPngBuf.length },
    },
    jsQrResults: {
      qrLove5Tests: mainTests,
      qrStory5Tests: storyTests,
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
