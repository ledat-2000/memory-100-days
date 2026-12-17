import mediaManifest from "./media-manifest.json";
import { LETTER_CONTENT } from "./content/letter.js";
import {
  ANNIVERSARY_DATE,
  DATE_RANGE_DOT,
  START_DATE,
  TOTAL_MILESTONE_DAYS,
  addDaysIso,
  formatDotDate,
  formatLiveTogetherStatus,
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
  formatLiveTogetherStatus,
  formatShortMonthDay,
  getTaipeiDayNumber,
};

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
    headingZh: LETTER_CONTENT.headingZh,
    headingVi: LETTER_CONTENT.headingVi,
    zh: LETTER_CONTENT.zh,
    vi: LETTER_CONTENT.vi,
    climaxZh: "我愛你",
    climaxVi: "Anh yêu em · Mãi bên nhau như ngày đầu",
    paragraphs: [LETTER_CONTENT.vi],
    signature: `${DATE_RANGE_DOT} · 光達 ❤ 美蘭`,
  },
};

export const PHOTO_COPY = {
  p02: { titleVi: "Góc phố đêm lấp lánh qua gương cầu", titleZh: "街角凸面鏡裡的我們" },
  p03: { titleVi: "Nắng gió biển xanh cùng nhau", titleZh: "陽光海岸的燦爛笑容" },
  p04: { titleVi: "Đêm dạo phố ánh mắt rạng rỡ", titleZh: "夜色裡依然明亮的雙眼" },
  p05: { titleVi: "Đêm khuya đắp mặt nạ dưa leo cười không dứt", titleZh: "一起敷黃瓜面膜的深夜" },
  p06: { titleVi: "Nghìn lẻ một khoảnh khắc nhí nhảnh", titleZh: "屬於我們的搞怪貼紙日常" },
  p07: { titleVi: "Góc phố đêm tháng 11, hai đứa ghép chung một bầu trời tim", titleZh: "街角凸面鏡裡的大愛心" },
  p08: { titleVi: "Cười ngất vì filter mắt to môi dày", titleZh: "半夜玩大眼特效笑到停不下來" },
  p09: { titleVi: "Kề má thật khẽ, hạnh phúc thật gần", titleZh: "貼臉微笑的小確幸" },
  p10: { titleVi: "Nửa trái tim khẽ hướng về phía anh", titleZh: "伸出手就能框住你的溫柔" },
  p11: { titleVi: "Em ngồi bên sóng, thả theo gió cánh diều hồng", titleZh: "海風與粉紅色的風箏" },
  p12: { titleVi: "Giữa biển rộng sóng xô, vòng tay anh là bình yên", titleZh: "浪聲再大也不如妳在懷裡" },
  p13: { titleVi: "Bóng hai đứa khẽ chạm thành hình tim trên cát ướt", titleZh: "潮汐留下的愛心倒影" },
  p14: { titleVi: "Tựa vai nhau trước biển rộng trời xanh", titleZh: "晴空大海前相擁的瞬間" },
  p15: { titleVi: "Nhịp phố đêm mờ nhòe vội vã mà lòng lại yên", titleZh: "夜市燈火流動中的模糊浪漫" },
  p16: { titleVi: "Tựa đầu bên kè đá, nghe gió biển ru êm", titleZh: "海堤邊靠在肩上的安心時刻" },
  p17: { titleVi: "Nắng chiều tà khẽ hôn lên làn tóc em", titleZh: "餘暉描繪著妳的輪廓" },
  p18: { titleVi: "Ôm trọn hoàng hôn đỏ rực, và ôm lấy em", titleZh: "把橘紅色的黃昏擁入懷中" },
  p19: { titleVi: "Bàn tay nhỏ đặt nhẹ trước nhịp tim anh", titleZh: "靠在胸口感受彼此的心跳" },
  p20: { titleVi: "Bàn tay nhỏ gói trọn cả buổi chiều lặng gió", titleZh: "掌心裡收藏了一整片海落" },
  p21: { titleVi: "Từ đỉnh núi nhìn trọn dòng sông Đạm Thủy", titleZh: "站在山頭眺望整片城市與海口" },
  p22: { titleVi: "Núi sông muôn trùng, chẳng bằng một ánh nhìn dịu dàng", titleZh: "千山萬水，不如眼前溫柔相望" },
  p23: { titleVi: "Khoảnh khắc đầu tiên, ánh mắt chỉ tìm thấy nhau", titleZh: "光影初遇的瞬間" },
  p24: { titleVi: "Bình yên nắm tay nơi bến cảng lộng gió", titleZh: "港灣邊牽手寫下最美的時刻" },
  p25: { titleVi: "Cánh tay anh vòng tim ôm trọn lấy em", titleZh: "鏡頭與心裡裝著的全都是你" },
  p26: { titleVi: "Trăm cảnh sắc đi qua, ánh nhìn em vẫn chỉ dừng ở anh", titleZh: "世間風景千般，眼中惟有你" },
  p27: { titleVi: "Dưới sắc hồng dịu, má tựa gần nhau thêm một chút", titleZh: "櫻粉暮色裡的小確幸" },
  p28: { titleVi: "Ngày thứ 96 vẫn ngốc nghếch cười bên nhau như lần đầu", titleZh: "愛是陪你一起搞怪到天亮" },
  p29: { titleVi: "Trước dãy nhà sắc màu Cảng Chính Tân, nụ cười rạng ngời bên nhau", titleZh: "正濱漁港彩屋前的微笑時刻" },
  p30: { titleVi: "Nắng ấm khẽ vương vai em, bình yên tựa ngay phía sau", titleZh: "暖陽微風裡靠在我身後的妳" },
  p31: { titleVi: "Khẽ chạm má cười tinh nghịch giữa gió biển se lạnh", titleZh: "海風微涼，指尖輕點臉龐的淘氣" },
  p32: { titleVi: "Tựa lan can bến cảng, chẳng cần cầu kỳ vẫn trọn niềm vui", titleZh: "港邊欄杆旁最無憂的我們" },
  p33: { titleVi: "Bị em nựng hai má làm mặt ngơ ngác mà tim lại mềm đi", titleZh: "被你捏臉搞怪卻甜進心底" },
  p34: { titleVi: "Đeo kính râm râu giả cười hết cỡ — cứ ngốc nghếch thế bên nhau nhé", titleZh: "搞怪特效下的開懷大笑" },
};

export const CHAPTER_NARRATIVES = {
  intro: {
    tag: "MỞ ĐẦU · KHỞI ĐIỂM",
    frameRange: [0, 8],
    subVi: "Từ ngày đầu bên nhau đến những khung hình đầu tiên ngập tràn tiếng cười.",
  },
  ch1: {
    tag: "CHƯƠNG 01 · THÁNG CHÍN",
    frameRange: [8, 32],
    subVi: "Biển xanh nắng gắt, bóng trái tim trên cát ướt và những tiếng cười vô tư nhất.",
  },
  ch2: {
    tag: "CHƯƠNG 02 · THÁNG MƯỜI",
    frameRange: [32, 52],
    subVi: "Từ kè đá sóng vỗ đến ánh hoàng hôn đỏ rực nhuộm mềm cả buổi chiều bên nhau.",
  },
  ch3: {
    tag: "CHƯƠNG 03 · THÁNG MƯỜI MỘT",
    frameRange: [52, 66],
    subVi: "Những buổi tối nhí nhảnh, mặt nạ dưa leo, khung ảnh trắng và ánh mắt quen thuộc.",
  },
  ch4_video: {
    tag: "CHƯƠNG 04 · NGÀY THƯỜNG ẤM ÁP",
    frameRange: [66, 77],
    subVi: "Mặc áo đôi xám ngồi sát nhau xem chung màn hình — bình yên chẳng cần đi đâu xa.",
  },
  ch5_best: {
    tag: "CHƯƠNG 05 · KHOẢNH KHẮC ĐẸP NHẤT",
    frameRange: [77, 94],
    subVi: "Gương cầu góc phố hay bến cảng lộng gió, nơi nào có em đều hóa thành khung hình đẹp nhất.",
  },
  climax: {
    tag: "CHƯƠNG 06 · CAO TRÀO 100 NGÀY",
    frameRange: [94, 100],
    subVi: `Trọn vẹn hành trình 100 ngày (${DATE_RANGE_DOT}).`,
  },
};

const photosById = new Map();
export const ALL_PHOTOS = mediaManifest.photos
  .map((item, order) => {
    const copy = PHOTO_COPY[item.id] || { titleVi: item.id, titleZh: item.id };
    const cleanFaces = (item.faces || "").trim();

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
  })
  .sort((a, b) => {
    const da = a.date || "9999-12-31";
    const db = b.date || "9999-12-31";
    if (da !== db) return da.localeCompare(db);
    return a.id.localeCompare(b.id);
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

export const VIDEO_CLIP_TWO = {
  ...mediaManifest.videoTwo,
  poster: mediaManifest.videoTwo?.posterWebp || mediaManifest.videoTwo?.posterJpg || "assets/v02_poster.webp",
  frameDay: mediaManifest.videoTwo?.date ? getTaipeiDayNumber(mediaManifest.videoTwo.date) : 98,
  titleVi: "Ngọt ngào ly kem mát sau bữa ăn",
  titleZh: "飯後一杯甜蜜霜淇淋",
};
