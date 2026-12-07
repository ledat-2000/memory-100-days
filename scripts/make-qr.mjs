#!/usr/bin/env node
/**
 * Generate an artistic Heart-framed & plump-heart-module QR code SVG + high-res PNG,
 * using pure vector paths (zero emoji font tofu issues) and verify scannability
 * at both full resolution and scaled-down mobile camera size via jsQR.
 *
 * Usage: node scripts/make-qr.mjs <target-url> [out-basename]
 */

import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import jsQR from "jsqr";
import QRCode from "qrcode";
import sharp from "sharp";

const PROJECT_ROOT = path.resolve(import.meta.dirname, "..");
const OUTPUT_DIR = path.join(PROJECT_ROOT, "output");

// QR Alignment pattern center coordinates per QR Version (1..15) so ALL finder, timing,
// and alignment marks remain solid geometric anchors regardless of target URL length.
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
  11: [6, 30, 54],
  12: [6, 32, 58],
  13: [6, 34, 62],
  14: [6, 26, 46, 66],
  15: [6, 26, 48, 70],
};

function getAlignmentAnchors(version, n) {
  const coords = ALIGNMENT_CENTERS[version];
  if (!coords) {
    // Generic fallback for larger versions
    return n >= 25 ? [[n - 7, n - 7]] : [];
  }
  const anchors = [];
  for (const r of coords) {
    for (const c of coords) {
      // Skip alignment candidates overlapping the 3 finder corners
      const overlapsFinder =
        (r < 8 && c < 8) || (r < 8 && c >= n - 8) || (r >= n - 8 && c < 8);
      if (!overlapsFinder) anchors.push([r, c]);
    }
  }
  return anchors;
}

function isStructuralPattern(r, c, n, anchors) {
  const inTopLeft = r < 8 && c < 8;
  const inTopRight = r < 8 && c >= n - 8;
  const inBottomLeft = r >= n - 8 && c < 8;
  const isTiming = r === 6 || c === 6;
  const inAlign = anchors.some(([ar, ac]) => Math.abs(r - ar) <= 2 && Math.abs(c - ac) <= 2);
  return inTopLeft || inTopRight || inBottomLeft || isTiming || inAlign;
}

function isInCenterSafeCutout(r, c, n, clearRadiusModules) {
  const mid = (n - 1) / 2;
  return Math.abs(r - mid) <= clearRadiusModules && Math.abs(c - mid) <= clearRadiusModules;
}

/**
 * High-fill plump vector heart whose dead-center (cx, cy) is 100% solid dark ink
 * so jsQR and iPhone/Android scanners sample every module cleanly on first frame.
 */
function plumpHeartPath(x, y, s) {
  const cx = x + s * 0.5;
  const topDipY = y + s * 0.18;
  const botY = y + s * 0.98;
  return [
    `M ${cx.toFixed(2)} ${botY.toFixed(2)}`,
    `C ${(x - s * 0.12).toFixed(2)} ${(y + s * 0.66).toFixed(2)},`,
    `  ${(x - s * 0.06).toFixed(2)} ${(y + s * 0.02).toFixed(2)},`,
    `  ${(x + s * 0.26).toFixed(2)} ${(y + s * 0.02).toFixed(2)}`,
    `C ${(x + s * 0.42).toFixed(2)} ${(y + s * 0.02).toFixed(2)},`,
    `  ${cx.toFixed(2)} ${topDipY.toFixed(2)},`,
    `  ${cx.toFixed(2)} ${topDipY.toFixed(2)}`,
    `C ${cx.toFixed(2)} ${topDipY.toFixed(2)},`,
    `  ${(x + s * 0.58).toFixed(2)} ${(y + s * 0.02).toFixed(2)},`,
    `  ${(x + s * 0.74).toFixed(2)} ${(y + s * 0.02).toFixed(2)}`,
    `C ${(x + s * 1.06).toFixed(2)} ${(y + s * 0.02).toFixed(2)},`,
    `  ${(x + s * 1.12).toFixed(2)} ${(y + s * 0.66).toFixed(2)},`,
    `  ${cx.toFixed(2)} ${botY.toFixed(2)} Z`,
  ].join(" ");
}

function buildHeartQrSvg(url) {
  const qr = QRCode.create(url, { errorCorrectionLevel: "H" });
  const n = qr.modules.size;
  const anchors = getAlignmentAnchors(qr.version, n);

  const W = 1200;
  const H = 1320;
  const qrBoxSize = 540;
  const qrX = (W - qrBoxSize) / 2;
  const qrY = 272;
  const cell = qrBoxSize / n;
  // Compact 10% center medallion comfortably within Level H (30%) error correction
  const cutoutModules = Math.max(1.4, Math.floor(n * 0.065));

  const dataPaths = [];
  const structSquares = [];

  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (!qr.modules.get(r, c)) continue;
      if (isInCenterSafeCutout(r, c, n, cutoutModules)) continue;

      const x = qrX + c * cell;
      const y = qrY + r * cell;

      if (isStructuralPattern(r, c, n, anchors)) {
        structSquares.push(
          `<rect x="${x.toFixed(2)}" y="${y.toFixed(2)}" width="${(cell + 0.6).toFixed(2)}" height="${(
            cell + 0.6
          ).toFixed(2)}" />`
        );
      } else {
        dataPaths.push(plumpHeartPath(x, y, cell));
      }
    }
  }

  const centerX = W / 2;
  const centerY = qrY + qrBoxSize / 2;
  const badgeRadius = Math.max(28, (cutoutModules + 0.7) * cell);

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">
  <defs>
    <radialGradient id="bgGrad" cx="50%" cy="42%" r="65%">
      <stop offset="0%" stop-color="#281226" />
      <stop offset="65%" stop-color="#130a18" />
      <stop offset="100%" stop-color="#09060d" />
    </radialGradient>
    <linearGradient id="heartFill" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#ff6d91" />
      <stop offset="52%" stop-color="#e23b68" />
      <stop offset="100%" stop-color="#9e1f48" />
    </linearGradient>
    <linearGradient id="goldStroke" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#ffe7b8" />
      <stop offset="100%" stop-color="#d89d54" />
    </linearGradient>
    <filter id="softGlow" x="-15%" y="-15%" width="130%" height="130%">
      <feDropShadow dx="0" dy="18" stdDeviation="24" flood-color="#ff5380" flood-opacity="0.34" />
    </filter>
  </defs>

  <rect width="${W}" height="${H}" fill="url(#bgGrad)" />

  <!-- Outer Heart Silhouette embracing the QR Code -->
  <g filter="url(#softGlow)">
    <path
      d="M 600 1098
         C 310 924, 72 710, 72 440
         C 72 246, 224 118, 392 118
         C 496 118, 566 172, 600 226
         C 634 172, 704 118, 808 118
         C 976 118, 1128 246, 1128 440
         C 1128 710, 890 924, 600 1098 Z"
      fill="url(#heartFill)"
      stroke="url(#goldStroke)"
      stroke-width="6"
    />
  </g>

  <!-- Crisp High-Contrast Pure White Quiet Zone Card inside the Heart -->
  <rect
    x="${qrX - 42}"
    y="${qrY - 42}"
    width="${qrBoxSize + 84}"
    height="${qrBoxSize + 84}"
    rx="38"
    fill="#ffffff"
    stroke="#f4d59d"
    stroke-width="5"
  />

  <!-- High-Contrast QR Modules (#1e0713 deep berry on #ffffff quiet zone) -->
  <g fill="#1e0713">
    ${structSquares.join("\n    ")}
    <path d="${dataPaths.join(" ")}" />
  </g>

  <!-- Compact Central 100 DAYS Emblem -->
  <g transform="translate(${centerX}, ${centerY})">
    <circle r="${badgeRadius.toFixed(1)}" fill="#ffffff" stroke="#e23b68" stroke-width="4" />
    <text
      x="0"
      y="-4"
      text-anchor="middle"
      dominant-baseline="central"
      font-family="Georgia, serif"
      font-weight="700"
      font-size="22"
      fill="#c92957"
    >100</text>
    <text
      x="0"
      y="16"
      text-anchor="middle"
      font-family="sans-serif"
      font-weight="600"
      font-size="10"
      fill="#8e1b3d"
    >DAYS</text>
  </g>

  <!-- Romantic Bilingual Keepsake Footer (pure vector heart icon, zero tofu glyph risk) -->
  <text
    x="600"
    y="1178"
    text-anchor="middle"
    font-family="PingFang TC, Noto Serif TC, Georgia, serif"
    font-weight="600"
    font-size="42"
    letter-spacing="4"
    fill="#fff4ea"
  >我們的記憶 · 100天紀念</text>

  <g transform="translate(600, 1234)">
    <text
      x="-182"
      y="0"
      text-anchor="end"
      dominant-baseline="central"
      font-family="PingFang TC, sans-serif"
      font-size="25"
      letter-spacing="2"
      fill="#f4d59d"
    >光達</text>
    <path
      d="M -160 8 C -170 -1, -172 -10, -165 -14 C -160 -17, -155 -13, -153 -9 C -151 -13, -146 -17, -141 -14 C -134 -10, -136 -1, -146 8 L -153 14 Z"
      fill="#ff7494"
    />
    <text
      x="-124"
      y="0"
      text-anchor="start"
      dominant-baseline="central"
      font-family="PingFang TC, sans-serif"
      font-size="25"
      letter-spacing="2"
      fill="#f4d59d"
    >美蘭 · 2026.09.15 — 2026.12.24</text>
  </g>
</svg>
`;
}

async function decodePngBuffer(pngBuffer) {
  const { data: rawRgba, info } = await sharp(pngBuffer)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const decoded = jsQR(new Uint8ClampedArray(rawRgba), info.width, info.height, {
    inversionAttempts: "dontInvert",
  });
  return { decoded: decoded?.data ?? null, width: info.width, height: info.height };
}

async function generateAndVerify(url, baseName = "memory-qr-heart") {
  await mkdir(OUTPUT_DIR, { recursive: true });
  const svg = buildHeartQrSvg(url);

  const svgPath = path.join(OUTPUT_DIR, `${baseName}.svg`);
  const pngPath = path.join(OUTPUT_DIR, `${baseName}.png`);

  await writeFile(svgPath, svg, "utf-8");

  const pngBuffer = await sharp(Buffer.from(svg)).png({ compressionLevel: 9 }).toBuffer();
  await writeFile(pngPath, pngBuffer);

  // Verify at both native resolution (1200x1320) AND phone-camera thumbnail scale (480px)
  const scaledBuffer = await sharp(pngBuffer).resize(480).png().toBuffer();
  const [fullCheck, scaledCheck] = await Promise.all([
    decodePngBuffer(pngBuffer),
    decodePngBuffer(scaledBuffer),
  ]);

  if (fullCheck.decoded !== url || scaledCheck.decoded !== url) {
    throw new Error(
      `jsQR verification failed for ${pngPath}! Expected="${url}", Full="${fullCheck.decoded}", Scaled480="${scaledCheck.decoded}"`
    );
  }

  return {
    url,
    svgPath,
    pngPath,
    width: fullCheck.width,
    height: fullCheck.height,
    bytes: pngBuffer.length,
    decoded: fullCheck.decoded,
    decodedAt480px: scaledCheck.decoded === url,
  };
}

const isCli = import.meta.url === `file://${process.argv[1]}`;
if (isCli) {
  const url = process.argv[2];
  const baseName = process.argv[3] || "memory-qr-heart";
  if (!url) {
    console.error("Usage: node scripts/make-qr.mjs <target-url> [out-basename]");
    process.exit(1);
  }
  generateAndVerify(url, baseName)
    .then((res) => {
      console.log("Heart QR generated & jsQR verified:", res);
    })
    .catch((err) => {
      console.error(err);
      process.exit(1);
    });
}

export { generateAndVerify };
