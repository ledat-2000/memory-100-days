import mediaManifest from "./media-manifest.json";
import beatsData from "./beats.json";
import {
  ANNIVERSARY_DATE,
  DATE_RANGE_DOT,
  START_DATE,
  TOTAL_MILESTONE_DAYS,
  addDaysIso,
  formatDotDate,
  formatShortMonthDay,
  getTaipeiDayNumber,
} from "./dates.js";

export {
  START_DATE,
  ANNIVERSARY_DATE,
  DATE_RANGE_DOT,
  TOTAL_MILESTONE_DAYS,
  addDaysIso,
  formatDotDate,
  formatShortMonthDay,
  getTaipeiDayNumber,
};

// Feature flags for optional creator assets (set true after adding files per README.md)
export const HANDWRITING_ENABLED = false;
export const VOICE_ENABLED = false;
export const VOICE_SUBTITLE_ZH = "";
export const VOICE_SUBTITLE_VI = "";

export const DEPLOY_URL = "https://ledat-2000.github.io/memory-100-days/";

export const SITE_META = {
  titleZh: "我們的記憶",
  titleSub: "100天紀念",
  titleFull: "我們的記憶 · 100天紀念",
  coupleZh: "光達 ❤ 美蘭",
  coupleVi: "Quang Đạt ❤ Mỹ Lan",
  startDate: START_DATE,
  anniversaryDate: ANNIVERSARY_DATE,
  dateRangeDisplay: DATE_RANGE_DOT,
  daysTotal: TOTAL_MILESTONE_DAYS,
  songTitle: "Có Một Nơi Như Thế",
  songSubtitle: "Phan Mạnh Quỳnh · Bass Boost",
  letter: {
    headingZh: "致一百天的我們",
    headingVi: "Gửi Mỹ Lan — 100 Ngày Yêu Thương",
    climaxZh: "我愛你",
    climaxVi: "Chỉ cần cùng em thì cho dẫu bước tới đâu — đều như nơi ta bắt đầu yêu.",
    paragraphs: [
      `Từ ngày ${formatDotDate(START_DATE)} ta chính thức nắm tay nhau, mỗi ngày bình thường bỗng hóa thành một mảnh ký ức lấp lánh.`,
      "100 ngày qua có nắng gió biển xanh, có hoàng hôn nhuộm hồng chân trời, có những tối đắp mặt nạ cười tít mắt, và cả những bữa cơm giản dị ấm lòng.",
      "Cảm ơn em đã ở bên anh suốt 100 ngày qua. Chỉ cần cùng em thì cho dẫu bước tới đâu — đều như nơi ta bắt đầu yêu.",
    ],
    signature: `${DATE_RANGE_DOT} · 光達 ❤ 美蘭`,
  },
};

export const PHOTO_COPY = {
  p01: { titleVi: "Chuyến xe đêm bên nhau", titleZh: "並肩搭車的夜晚" },
  p02: { titleVi: "Góc phố đêm qua gương cầu", titleZh: "街角凸面鏡裡的我們" },
  p03: { titleVi: "Nắng gió biển xanh cùng nhau", titleZh: "陽光海岸的燦爛笑容" },
  p04: { titleVi: "Đêm dạo phố lấp lánh", titleZh: "夜色裡依然明亮的雙眼" },
  p05: { titleVi: "Đắp mặt nạ dưa leo siêu lầy", titleZh: "一起敷黃瓜面膜的深夜" },
  p06: { titleVi: "Nghìn lẻ một biểu cảm nhí nhảnh", titleZh: "屬於我們的搞怪貼紙日常" },
  p07: { titleVi: "Trái tim lớn chung đôi trên đầu", titleZh: "鏡面中一起比出的大愛心" },
  p08: { titleVi: "Cười ngất vì filter mắt to", titleZh: "半夜玩大眼特效笑到停不下來" },
  p09: { titleVi: "Kề má má lúm bên nhau", titleZh: "貼臉微笑的小確幸" },
  p10: { titleVi: "Nửa trái tim hướng về anh", titleZh: "伸出手就能框住你的溫柔" },
  p11: { titleVi: "Ngồi bên sóng ngắm cánh diều hồng", titleZh: "坐在海邊陪你看粉紅風箏" },
  p12: { titleVi: "Cái ôm giữa làn nước biển xanh", titleZh: "海浪裡最安心的擁抱" },
  p13: { titleVi: "Bóng hai đứa xếp tim trên cát", titleZh: "留在濕沙上的雙人愛心倒影" },
  p14: { titleVi: "Tựa vai nghe sóng vỗ rì rào", titleZh: "晴空大海前相擁的瞬間" },
  p15: { titleVi: "Nhịp phố đêm mờ nhòe vội vã", titleZh: "夜市燈火流動中的模糊浪漫" },
  p16: { titleVi: "Tựa đầu bên kè đá nghe gió biển", titleZh: "海堤邊靠在肩上的安心時刻" },
  p17: { titleVi: "Ánh hoàng hôn viền tóc em", titleZh: "海邊夕陽映照你的側臉" },
  p18: { titleVi: "Nắng vàng dịu ôm lấy hai ta", titleZh: "暮色餘暉下緊緊相依" },
  p19: { titleVi: "Bàn tay nhỏ đặt nhẹ trước ngực", titleZh: "靠在胸口感受彼此的心跳" },
  p20: { titleVi: "Hoàng hôn gói gọn trong trái tim", titleZh: "掌心框住一整片橘紅海落" },
  p21: { titleVi: "Từ đỉnh núi ngắm trọn sông Đạm Thủy", titleZh: "站在山頭眺望整片城市與海口" },
  p22: { titleVi: "Nhìn nhau thật dịu giữa gió núi", titleZh: "千山萬水不如眼前你溫柔一望" },
  p23: { titleVi: "Tấm film ký ức 9 · 17 · 26", titleZh: "底片機定格的俏皮眨眼" },
  p24: { titleVi: "Bình yên nắm tay nơi bến cảng", titleZh: "港灣邊牽手寫下最美的時刻" },
  p25: { titleVi: "Cánh tay anh vòng tim khung lấy em", titleZh: "鏡頭與心裡裝著的全都是你" },
  p26: { titleVi: "Góc nhìn của em có anh và biển đỏ", titleZh: "我眼裡的風景一直都是你" },
};

export const CHAPTER_NARRATIVES = {
  intro: {
    tag: "MỞ ĐẦU · KHỞI ĐIỂM",
    frameRange: [0, 6],
    subVi: "Từ ngày đầu bên nhau đến những tối trở về cùng chuyến xe đêm.",
  },
  ch1: {
    tag: "CHƯƠNG 01 · THÁNG CHÍN",
    frameRange: [6, 21],
    subVi: "Biển xanh nắng gắt, bóng trái tim trên cát ướt và những tiếng cười vô tư nhất.",
  },
  ch2: {
    tag: "CHƯƠNG 02 · THÁNG MƯỜI",
    frameRange: [22, 52],
    subVi: "Từ kè đá sóng vỗ đến ánh hoàng hôn đỏ rực nhuộm mềm cả buổi chiều bên nhau.",
  },
  ch3: {
    tag: "CHƯƠNG 03 · THÁNG MƯỜI MỘT",
    frameRange: [53, 70],
    subVi: "Những buổi tối nhí nhảnh, mặt nạ dưa leo, khung ảnh trắng và ánh mắt quen thuộc.",
  },
  ch4_video: {
    tag: "CHƯƠNG 04 · NGÀY THƯỜNG ẤM ÁP",
    frameRange: [71, 72],
    subVi: "Mặc áo đôi xám ngồi sát nhau xem chung màn hình — bình yên chẳng cần đi đâu xa.",
  },
  ch5_best: {
    tag: "CHƯƠNG 05 · KHOẢNH KHẮC ĐẸP NHẤT",
    frameRange: [73, 90],
    subVi: "Gương cầu góc phố hay bến cảng lộng gió, nơi nào có em đều hóa thành khung hình đẹp nhất.",
  },
  climax: {
    tag: "CHƯƠNG 06 · CAO TRÀO 100 NGÀY",
    frameRange: [91, 100],
    subVi: `Trọn vẹn hành trình 100 ngày (${DATE_RANGE_DOT}).`,
  },
};

const photosById = new Map();
export const ALL_PHOTOS = mediaManifest.photos.map((item, order) => {
  const copy = PHOTO_COPY[item.id] || { titleVi: item.id, titleZh: item.id };
  const cleanFaces = (item.faces || "").replace(/\s*\(file gốc[^)]*\)/gi, "").trim();

  // Compute exact ISO/display date & film frame offset cleanly when frameOffset or date exists
  let resolvedDate = item.date || "";
  let resolvedDisplayDate = item.displayDate || "";
  if (typeof item.frameOffset === "number") {
    resolvedDate = addDaysIso(START_DATE, item.frameOffset);
    resolvedDisplayDate = formatDotDate(resolvedDate);
  } else if (resolvedDate) {
    resolvedDisplayDate = formatDotDate(resolvedDate);
  } else {
    resolvedDisplayDate = "我們的故事";
  }

  const merged = {
    ...item,
    date: resolvedDate,
    displayDate: resolvedDisplayDate,
    frameDay: resolvedDate ? getTaipeiDayNumber(resolvedDate) : null,
    faces: cleanFaces,
    order,
    titleVi: copy.titleVi,
    titleZh: copy.titleZh,
  };
  photosById.set(item.id, merged);
  return merged;
});

export function getPhoto(id) {
  return photosById.get(id);
}

export const HERO_PHOTO = getPhoto(mediaManifest.heroPhotoId) || ALL_PHOTOS[0];

export const CHAPTERS = mediaManifest.chapters.map((ch) => ({
  ...ch,
  ...(CHAPTER_NARRATIVES[ch.id] || {}),
  photoItems: ch.photos.map((pid) => getPhoto(pid)).filter(Boolean),
  featuredPhoto: getPhoto(ch.featured) || getPhoto(ch.photos[0]),
}));

export const VIDEO_CLIP = {
  ...mediaManifest.video,
  poster: mediaManifest.video?.posterWebp || mediaManifest.video?.posterJpg || "assets/v01_poster.webp",
  frameDay: mediaManifest.video?.date ? getTaipeiDayNumber(mediaManifest.video.date) : 71,
  titleVi: "Áo đôi xám bên nhau (Video kỷ niệm)",
  titleZh: "一起吃飯的日常 · 2026.11.19",
};

export const AUDIO_META = {
  ...mediaManifest.audio,
  duration: beatsData.duration,
  bpm: beatsData.bpm,
  beats: beatsData.beats,
};
