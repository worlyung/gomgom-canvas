import { layoutText, type NewsCard } from "./cardnews";
import { paints } from "./card-motifs";
import { sets, setPages } from "./card-series-sets";
export const purposes: Record<string, string> = {
  본문: "글 중심",
  "회사 소식": "브리핑",
  "채용 공고": "단색 공지",
  "모집 분야": "글 중심",
  문의: "글 중심",
  "교통 안내": "액자",
  "안전 안내": "단색 공지",
  "참여 방법": "글 중심",
  "강사 소개": "왼쪽 인물",
  "강연 안내": "포인트 인터뷰",
  "마켓 안내": "봄 소식",
  "감사 인사": "해질녘",
  "예매 오픈": "극장 티켓",
  "공연 순서": "공연 순서",
  "작가 노트": "책갈피",
  초대장: "초대장",
  "전시 소개": "갤러리",
  "월간 소식": "문화 잡지",
  공지사항: "단색 공지",
  "교육 안내": "책갈피",
  "참여 이벤트": "봄 소식",
  "현장 스케치": "현장 스케치",
  표지: "전면 사진",
  "공연 소개": "상단 사진",
  출연진: "왼쪽 인물",
  "작품 소개": "오른쪽 인물",
  프로그램: "브리핑",
  시간표: "공연 순서",
  "관람 안내": "하단 사진",
  "오시는 길": "액자",
  "예매 안내": "극장 티켓",
  "체험·모집": "봄 소식",
  인터뷰: "포인트 인터뷰",
  "현장 후기": "사진 띠",
  마무리: "초대장",
};
for (const row of sets)
  for (const page of setPages(row)) purposes[page.purpose] ??= page.composition;
type Box = [number, number, number, number];
type Spec = {
  photo?: Box;
  title: Box;
  body: Box;
  center?: boolean;
  shade?: number;
  top?: number;
};
const specs: Record<string, Spec> = {
  "극장 티켓": {
    title: [65, 231, 950, 260],
    body: [68, 949, 944, 270],
    photo: [65, 519, 950, 327],
  },
  "필름 프레임": {
    photo: [53, 176, 974, 659],
    title: [66, 863, 950, 184],
    body: [66, 1065, 950, 159],
  },
  "문화 잡지": {
    photo: [66, 229, 948, 520],
    title: [68, 780, 948, 164],
    body: [68, 972, 944, 184],
  },
  "두 빛깔": {
    photo: [0, 180, 540, 1170],
    title: [581, 254, 459, 478],
    body: [582, 757, 448, 440],
  },
  초대장: {
    center: true,
    title: [102, 416, 876, 341],
    body: [110, 804, 860, 364],
  },
  책갈피: { title: [269, 217, 743, 346], body: [270, 646, 740, 564] },
  "숫자 포스터": { title: [61, 232, 955, 434], body: [67, 772, 943, 447] },
  브리핑: { title: [67, 212, 948, 283], body: [67, 581, 946, 555] },
  원고지: { title: [85, 252, 916, 324], body: [85, 638, 916, 575] },
  "달빛 공연": { title: [60, 324, 700, 457], body: [68, 815, 929, 369] },
  레코드: { title: [54, 197, 966, 315], body: [64, 602, 476, 587] },
  "봄 소식": {
    title: [65, 238, 950, 290],
    body: [68, 586, 944, 212],
    center: true,
  },
  "공연 순서": { title: [54, 261, 299, 709], body: [448, 258, 578, 939] },
  "포토 엽서": {
    photo: [82, 233, 916, 618],
    title: [68, 922, 944, 141],
    body: [68, 1070, 944, 147],
    center: true,
  },
  "포인트 인터뷰": { title: [65, 399, 950, 390], body: [69, 837, 937, 260] },
  "세로 화보": {
    photo: [60, 212, 576, 941],
    title: [710, 244, 320, 500],
    body: [710, 800, 320, 401],
  },
  갤러리: {
    photo: [72, 175, 942, 468],
    title: [66, 763, 948, 197],
    body: [68, 1001, 944, 226],
  },
  "단색 공지": { title: [65, 316, 950, 346], body: [68, 742, 944, 426] },
  해질녘: {
    center: true,
    title: [64, 563, 952, 310],
    body: [64, 931, 952, 260],
  },
  "현장 스케치": {
    photo: [0, 157, 1080, 683],
    title: [68, 867, 944, 162],
    body: [68, 1048, 944, 163],
  },
  "전면 사진": {
    photo: [0, 0, 1080, 1350],
    title: [68, 530, 944, 370],
    body: [68, 935, 944, 290],
    shade: 55,
  },
  "상단 사진": {
    photo: [0, 0, 1080, 660],
    top: 702,
    title: [68, 790, 944, 180],
    body: [68, 989, 944, 235],
  },
  "하단 사진": {
    photo: [0, 670, 1080, 680],
    title: [68, 182, 944, 218],
    body: [68, 427, 944, 215],
  },
  "왼쪽 인물": {
    photo: [0, 0, 515, 1350],
    title: [562, 250, 465, 430],
    body: [562, 720, 465, 490],
  },
  "오른쪽 인물": {
    photo: [568, 0, 512, 1350],
    title: [60, 230, 463, 430],
    body: [60, 706, 463, 490],
  },
  액자: {
    photo: [68, 189, 944, 621],
    title: [68, 841, 944, 170],
    body: [68, 1030, 944, 192],
    center: true,
  },
  "사진 띠": {
    photo: [0, 477, 1080, 420],
    title: [68, 186, 944, 258],
    body: [68, 934, 944, 287],
  },
  "대각 배치": {
    photo: [466, 418, 614, 560],
    title: [60, 170, 930, 228],
    body: [60, 995, 944, 226],
  },
  목록: { title: [68, 202, 944, 264], body: [68, 510, 944, 714] },
  시간표: { title: [60, 208, 360, 760], body: [462, 220, 557, 994] },
  인용문: {
    title: [119, 305, 842, 546],
    body: [119, 914, 842, 292],
    center: true,
  },
  "중앙 강조": {
    title: [60, 364, 960, 380],
    body: [60, 796, 960, 406],
    center: true,
  },
  "글 중심": { title: [68, 262, 944, 402], body: [68, 718, 944, 486] },
};
const retired = new Set([
  "두 빛깔",
  "원고지",
  "대각 배치",
  "시간표",
  "목록",
  "인용문",
  "중앙 강조",
]);
export const compositions = Object.keys(specs).filter((n) => !retired.has(n));
export const usesPhoto = (name: string) => !!specs[name]?.photo;
export function composePage(card: NewsCard, name: string): NewsCard {
  const s = specs[name];
  if (!s || !Object.hasOwn(specs, name)) return card;
  const ctx = document.createElement("canvas").getContext("2d")!;
  const [x, y, width, height] = s.photo || [0, 0, 1080, 1350];
  const light =
    parseInt(card.background.slice(1, 3), 16) * 0.299 +
      parseInt(card.background.slice(3, 5), 16) * 0.587 +
      parseInt(card.background.slice(5), 16) * 0.114 >
    145;
  const preset = card.seriesColors || paints[name];
  const ink = preset?.ink || (light ? "#102834" : "#fff6e1");
  const left = name === "왼쪽 인물",
    right = name === "오른쪽 인물";
  const labels: Record<string, Box> = {
    행사명: [left ? 562 : 68, s.top || 65, left || right ? 330 : 774, 74],
    쪽수: [right ? 400 : 877, s.top || 65, 133, 56],
    제목: s.title,
    본문: s.body,
  };
  const texts = card.texts.map((t) => {
    if (t.role === "브랜드") labels["브랜드"] = labels["행사명"];
    if (t.locked || !Object.hasOwn(labels, t.role)) return t;
    const [x, y, width, maxH] = labels[t.role];
    const title = t.role === "제목",
      body = t.role === "본문";
    const v = {
      ...t,
      x,
      y,
      width,
      align:
        t.role === "쪽수"
          ? ("right" as const)
          : (body || title) && s.center
            ? ("center" as const)
            : ("left" as const),
      size: title
        ? name === "숫자 포스터"
          ? 140
          : Math.min(
              112,
              Math.floor(width / Math.min(5, Math.max(1, t.text.length))),
            )
        : body
          ? 47
          : 29,
      color: s.shade && card.photo ? "#ffffff" : ink,
    };
    while (v.size > 16 && layoutText(ctx, v).height > maxH) v.size--;
    if (title && maxH > 220)
      v.y += Math.floor(Math.max(0, maxH - layoutText(ctx, v).height) * 0.46);
    return v;
  });
  const decorations = card.decorations?.filter(
    (a) =>
      !a.locked ||
      !["달빛 화보 프레임", "공연 티켓 프레임", "정보 디자인 프레임"].includes(
        a.name,
      ),
  );
  return {
    ...card,
    decorations,
    layout: "cover",
    composition: name,
    texts,
    typeOnly: !s.photo,
    frame: { x, y, width, height, fit: false },
    shade: s.shade || 0,
  };
}
export function renumber(cards: NewsCard[]) {
  return cards.map((c, i) => ({
    ...c,
    texts: c.texts.map((t) =>
      t.role === "쪽수" && !t.locked
        ? {
            ...t,
            text:
              String(i + 1).padStart(2, "0") +
              " / " +
              String(cards.length).padStart(2, "0"),
          }
        : t,
    ),
  }));
}
