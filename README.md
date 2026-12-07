# 我們的記憶 · 100天紀念 (`光達 ❤ 美蘭`)

Trải nghiệm kỷ niệm 100 ngày tự chạy theo nhịp nhạc (*Có Một Nơi Như Thế* · Bass Boost) cùng **cuộn phim 35mm 100 ngày**, **chế độ khung ảnh kỹ thuật số 3D**, và bộ ảnh QR Polaroid in ấn.

- **Mốc thời gian chuẩn (Asia/Taipei):** `2026.09.09 — 2026.12.18` (`START_DATE = "2026-09-09"`, `ANNIVERSARY_DATE = "2026-12-18"` trong [`src/dates.js`](src/dates.js)).
- **Trang Web Live:** https://ledat-2000.github.io/memory-100-days/

## Bộ file QR xuất bản (`qr/`)

- `qr/qr-love.png` — Khổ in Polaroid `1600×2000 px` (tỉ lệ 4:5, 10×12.5 cm)
- `qr/qr-love.pdf` — File PDF in khổ chuẩn `10cm × 12.5cm`
- `qr/qr-love-story.png` — Khổ dọc `1080×1920 px` gửi điện thoại

## Kiểm tra ngày tháng & build

```bash
node scripts/test-dates.mjs   # Kiểm tra bộ đếm 2026-09-09 => 0, 2026-12-18 => 100
npm run build                 # Build sản xuất vào dist/
node scripts/make-qr.mjs      # Xuất và kiểm định 5 bài test jsQR
node scripts/qa.mjs           # Chụp màn hình 390x844 + Mobile Lighthouse
```

## Thêm Chữ Viết Tay & Giọng Nói Sau Này

Dự án giữ sẵn cờ cấu hình tại [`src/config.js`](src/config.js):

1. **Chữ viết tay (`chu-viet-tay.jpg` / `.png`):**
   - Tách nền trắng thành trong suốt, chuyển vector SVG (ví dụ `potrace`), đặt vào `src/assets/handwriting.svg` (hoặc `/Users/dat/Desktop/我們的記憶/chu-viet-tay.jpg` rồi chạy script tách nền).
   - Bật `HANDWRITING_ENABLED = true` trong [`src/config.js`](src/config.js) để hiệu ứng tự viết tay 2.5s thay dòng 「我愛你」 ở cảnh kết.
2. **Giọng nói cuối phim (`giong-noi.m4a` / `.mp3` / `.wav`):**
   - Lọc ồn `afftdn`, cắt khoảng lặng, chuẩn hoá `-16 LUFS` bằng `ffmpeg` -> xuất ra `public/voice.mp3`.
   - Điền lời thoại vào `VOICE_SUBTITLE_ZH` và `VOICE_SUBTITLE_VI`, rồi đặt `VOICE_ENABLED = true` trong [`src/config.js`](src/config.js). Nhạc nền sẽ tự giảm âm lượng (ducking) xuống 15% rồi tắt nhường nhịp tim đập theo âm lượng giọng nói.
