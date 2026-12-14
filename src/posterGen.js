import { ALL_PHOTOS, DATE_RANGE_DOT, HERO_PHOTO } from "./config.js";

function loadImg(src) {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function sampleHeart(t, sx, sy) {
  const x = 16 * Math.pow(Math.sin(t), 3);
  const y = -(
    13 * Math.cos(t) -
    5 * Math.cos(2 * t) -
    2 * Math.cos(3 * t) -
    Math.cos(4 * t)
  );
  return { x: (x / 16) * sx, y: (y / 16) * sy };
}

function drawCoverImage(ctx, img, x, y, w, h, objectPos = "50% 45%") {
  const matches = String(objectPos || "").match(/([\d.]+)%\s+([\d.]+)%/);
  const fx = matches ? Number(matches[1]) / 100 : 0.5;
  const fy = matches ? Number(matches[2]) / 100 : 0.45;
  const ir = img.width / Math.max(1, img.height);
  const br = w / Math.max(1, h);
  let sw = img.width;
  let sh = img.height;
  let sx = 0;
  let sy = 0;
  if (ir > br) {
    sw = img.height * br;
    sx = Math.max(0, Math.min(img.width - sw, fx * img.width - sw * 0.5));
  } else {
    sh = img.width / br;
    sy = Math.max(0, Math.min(img.height - sh, fy * img.height - sh * 0.5));
  }
  ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
}

/**
 * Render crisp 1080x1920 Polaroid Heart Poster for saving/sharing.
 * Returns { dataUrl, blob, width: 1080, height: 1920 }.
 */
export async function generateMemoryPoster1080x1920() {
  const W = 1080;
  const H = 1920;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");

  // 1. Burgundy-espresso gradient sky + soft gold glow
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, "#240f14");
  bg.addColorStop(0.45, "#17090c");
  bg.addColorStop(1, "#0d0406");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  const aura = ctx.createRadialGradient(W / 2, H * 0.48, 40, W / 2, H * 0.48, 560);
  aura.addColorStop(0, "rgba(244, 182, 194, 0.24)");
  aura.addColorStop(0.55, "rgba(217, 178, 111, 0.12)");
  aura.addColorStop(1, "rgba(13, 4, 6, 0)");
  ctx.fillStyle = aura;
  ctx.fillRect(0, 0, W, H);

  // Subtle floating stars
  for (let i = 0; i < 85; i++) {
    const sx = ((i * 197 + 43) % (W - 60)) + 30;
    const sy = ((i * 313 + 71) % (H - 80)) + 40;
    const r = 1.2 + (i % 4) * 0.9;
    ctx.fillStyle = i % 3 === 0 ? "rgba(244, 182, 194, 0.48)" : "rgba(255, 226, 184, 0.52)";
    ctx.beginPath();
    ctx.arc(sx, sy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // 2. Outer cream gold editorial border
  ctx.strokeStyle = "rgba(255, 226, 184, 0.34)";
  ctx.lineWidth = 3;
  ctx.strokeRect(42, 42, W - 84, H - 84);
  ctx.strokeStyle = "rgba(244, 182, 194, 0.18)";
  ctx.lineWidth = 1.5;
  ctx.strokeRect(54, 54, W - 108, H - 108);

  // 3. Header title
  ctx.textAlign = "center";
  ctx.fillStyle = "#ffe2b8";
  ctx.font = "600 66px 'Noto Serif TC', 'PingFang TC', Georgia, serif";
  ctx.fillText("我們的記憶", W / 2, 195);

  ctx.fillStyle = "#f4b6c2";
  ctx.font = "500 28px 'Be Vietnam Pro', sans-serif";
  ctx.fillText("100 Ngày Yêu Nhau · Digital Polaroid Keepsake", W / 2, 248);

  // 4. Load all photos + draw Heart Collage
  const imgs = await Promise.all(ALL_PHOTOS.map((p) => loadImg(p.thumbSrc)));
  const imgMap = new Map(ALL_PHOTOS.map((p, idx) => [p.id, { photo: p, img: imgs[idx] }]));

  const cx = W / 2;
  const cy = 910;

  // Pink glowing outline around heart
  ctx.save();
  ctx.translate(cx, cy + 20);
  ctx.beginPath();
  for (let s = 0; s <= 120; s++) {
    const t = (s / 120) * Math.PI * 2;
    const pt = sampleHeart(t, 420, 400);
    if (s === 0) ctx.moveTo(pt.x, pt.y);
    else ctx.lineTo(pt.x, pt.y);
  }
  ctx.closePath();
  ctx.shadowColor = "rgba(244, 182, 194, 0.85)";
  ctx.shadowBlur = 42;
  ctx.strokeStyle = "rgba(244, 182, 194, 0.58)";
  ctx.lineWidth = 6;
  ctx.stroke();
  ctx.restore();

  const nonHero = ALL_PHOTOS.filter((p) => !p.isHero);
  const rings = [
    { count: 34, sx: 400, sy: 380, size: 78 },
    { count: 22, sx: 270, sy: 256, size: 78 },
    { count: 12, sx: 145, sy: 138, size: 74 },
  ];

  let tileIdx = 0;
  rings.forEach((ring, rIdx) => {
    for (let i = 0; i < ring.count; i++) {
      const t = ((i + rIdx * 0.35) / ring.count) * Math.PI * 2;
      const pt = sampleHeart(t, ring.sx, ring.sy);
      const p = nonHero[(tileIdx * 7) % nonHero.length];
      tileIdx++;
      const rec = imgMap.get(p.id);
      if (!rec?.img) continue;

      const tw = ring.size;
      const th = ring.size * 1.12;
      const dx = cx + pt.x - tw / 2;
      const dy = cy + pt.y - th / 2;

      ctx.save();
      ctx.translate(dx + tw / 2, dy + th / 2);
      ctx.rotate((((tileIdx % 5) - 2) * 3.5 * Math.PI) / 180);
      ctx.fillStyle = "#faf3e8";
      ctx.shadowColor = "rgba(0,0,0,0.45)";
      ctx.shadowBlur = 10;
      ctx.fillRect(-tw / 2 - 3, -th / 2 - 3, tw + 6, th + 10);
      ctx.shadowBlur = 0;
      drawCoverImage(ctx, rec.img, -tw / 2, -th / 2, tw, th, p.objectPosition);
      ctx.restore();
    }
  });

  // Center Hero Polaroid Card
  const heroRec = imgMap.get(HERO_PHOTO.id);
  if (heroRec?.img) {
    const hw = 250;
    const hh = 215;
    ctx.save();
    ctx.translate(cx, cy - 10);
    ctx.fillStyle = "#fcf6ee";
    ctx.shadowColor = "rgba(0,0,0,0.62)";
    ctx.shadowBlur = 24;
    ctx.fillRect(-hw / 2 - 12, -hh / 2 - 12, hw + 24, hh + 56);
    ctx.shadowBlur = 0;
    drawCoverImage(ctx, heroRec.img, -hw / 2, -hh / 2, hw, hh, HERO_PHOTO.objectPosition);
    ctx.fillStyle = "#6d1829";
    ctx.font = "italic 600 22px 'Cormorant Garamond', Georgia, serif";
    ctx.fillText(HERO_PHOTO.displayDate || "2026.10.26", 0, hh / 2 + 24);
    ctx.restore();
  }

  // 5. Bottom gold-foil signature line matching exact user spec
  ctx.fillStyle = "#ffe2b8";
  ctx.font = "700 84px 'Cormorant Garamond', Georgia, serif";
  ctx.fillText("100", W / 2, 1525);

  ctx.fillStyle = "#f4b6c2";
  ctx.font = "600 38px 'Noto Serif TC', 'Be Vietnam Pro', serif";
  ctx.fillText("光達 ❤ 美蘭 · 100天", W / 2, 1605);

  ctx.fillStyle = "rgba(255, 246, 234, 0.9)";
  ctx.font = "500 30px 'Cormorant Garamond', 'Be Vietnam Pro', serif";
  ctx.fillText(DATE_RANGE_DOT.replace(/\s*—\s*/g, "—"), W / 2, 1662);

  ctx.fillStyle = "rgba(255, 226, 184, 0.62)";
  ctx.font = "500 22px 'Be Vietnam Pro', sans-serif";
  ctx.fillText("Chỉ cần cùng em — đâu cũng là nhà", W / 2, 1735);

  const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
  const dataUrl = canvas.toDataURL("image/png");
  return { dataUrl, blob, width: W, height: H };
}
