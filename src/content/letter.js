export const LETTER_SENTENCES = [
  {
    bgId: "p23",
    zh: "美蘭：自九月九日牽起手的那刻起，",
    vi: "Mỹ Lan à, từ khoảnh khắc mình nắm tay nhau ngày 09.09,",
    durationMs: 4192,
  },
  {
    bgId: "p14",
    zh: "平凡的朝夕，都發出了微光。",
    vi: "những sớm chiều bình dị bỗng hóa thành ký ức lấp lánh.",
    durationMs: 4191,
  },
  {
    bgId: "p11",
    zh: "九月聽海看風箏，十月擁抱橘紅落日；",
    vi: "Tháng Chín nghe sóng ngắm diều, tháng Mười ôm trọn hoàng hôn đỏ;",
    durationMs: 4179,
  },
  {
    bgId: "p21",
    zh: "黃昏淡水河口的風，與深夜面膜的笑聲，",
    vi: "gió sông Đạm Thủy chiều tà, cùng tiếng cười khuya bên mặt nạ dưa leo,",
    durationMs: 5585,
  },
  {
    bgId: "p29",
    zh: "還有正濱港邊的彩屋與甜霜淇淋，",
    vi: "thêm cả sắc màu bến cảng Chính Tân và ly kem ngọt bên nhau,",
    durationMs: 4179,
  },
  {
    bgId: "p22",
    zh: "都寫成我們閃亮的一百天。",
    vi: "đều viết nên trăm ngày rực rỡ chỉ thuộc về hai đứa.",
    durationMs: 4192,
  },
  {
    bgId: "p16",
    zh: "往後無數個一百天，我都想緊牽著妳。—— 光達",
    vi: "Trăm ngày tới, ngàn ngày sau, tay anh vẫn chỉ muốn nắm lấy tay em. — Quang Đạt",
    durationMs: 5584,
  },
];

export const LETTER_CONTENT = {
  headingZh: "致一百天的我們",
  headingVi: "Gửi Mỹ Lan — 100 Ngày Yêu Thương",
  sentences: LETTER_SENTENCES,
  zh: LETTER_SENTENCES.map((s) => s.zh).join(""),
  vi: LETTER_SENTENCES.map((s) => s.vi).join(" "),
};
