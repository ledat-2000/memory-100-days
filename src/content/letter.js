export const LETTER_SENTENCES = [
  {
    bgId: "p23",
    zh: "美蘭：自九月九日牽起手的那刻起，",
    vi: "Mỹ Lan à, từ khoảnh khắc mình nắm tay nhau ngày 09.09,",
    durationMs: 4800,
  },
  {
    bgId: "p14",
    zh: "平凡的朝夕，都發出了微光。",
    vi: "những sớm chiều bình dị bỗng hóa thành ký ức lấp lánh.",
    durationMs: 4600,
  },
  {
    bgId: "p11",
    zh: "九月聽海看風箏，十月擁抱橘紅落日；",
    vi: "Tháng Chín nghe sóng ngắm diều, tháng Mười ôm trọn hoàng hôn đỏ;",
    durationMs: 5000,
  },
  {
    bgId: "p21",
    zh: "黃昏淡水河口的風，與深夜面膜的笑聲，",
    vi: "gió sông Đạm Thủy chiều tà, cùng tiếng cười khuya bên mặt nạ dưa leo,",
    durationMs: 5100,
  },
  {
    bgId: "p27",
    zh: "都悄悄寫成我們的故事。",
    vi: "đều khẽ dệt nên câu chuyện chỉ thuộc về hai đứa.",
    durationMs: 4500,
  },
  {
    bgId: "p22",
    zh: "謝謝妳，陪我走過這閃亮的一百天。",
    vi: "Cảm ơn em đã ở đây, đi cùng anh suốt trăm ngày rực rỡ.",
    durationMs: 4800,
  },
  {
    bgId: "p16",
    zh: "往後無數個一百天，我都想緊牽著妳。—— 光達",
    vi: "Trăm ngày tới, ngàn ngày sau, tay anh vẫn chỉ muốn nắm lấy tay em. — Quang Đạt",
    durationMs: 5700,
  },
];

export const LETTER_CONTENT = {
  headingZh: "致一百天的我們",
  headingVi: "Gửi Mỹ Lan — 100 Ngày Yêu Thương",
  sentences: LETTER_SENTENCES,
  zh: LETTER_SENTENCES.map((s) => s.zh).join(""),
  vi: LETTER_SENTENCES.map((s) => s.vi).join(" "),
};
