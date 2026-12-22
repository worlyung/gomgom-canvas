import {
  makeCard,
  cardId,
  layoutText,
  type CardDeck,
  type CardText,
  type NewsCard,
} from "./cardnews";
import { sharedFonts, bodyFace } from "./card-fonts";

// The same deck is used by thumbnails, exports and the editor. Only the artwork is flattened.
export const series: [
  string,
  string,
  string,
  string,
  string,
  string,
  number,
][] = [
  [
    "모집 공고",
    "함께 일할 사람을\n찾습니다",
    "모집 분야와 지원 방법",
    "#193f32",
    "#edffba",
    "#d1e798",
    3,
  ],
  [
    "공연 소식",
    "이번 주,\n무대에서 만나요",
    "공연 시간과 관람 안내",
    "#241632",
    "#ffebce",
    "#fd7666",
    2,
  ],
  [
    "현장 기록",
    "무대가 열리기까지",
    "현장에서 만난 사람들",
    "#f6f2e7",
    "#212723",
    "#dd5529",
    1,
  ],
  [
    "참여 안내",
    "같이 해볼까요?",
    "참여 신청을 받습니다",
    "#fceca6",
    "#38236c",
    "#ff704b",
    4,
  ],
  [
    "인터뷰",
    "한 사람의\n이야기",
    "기획자에게 묻다",
    "#152c53",
    "#f4ecd9",
    "#7fb8ff",
    7,
  ],
  [
    "운영 공지",
    "이용 안내",
    "방문 전에 확인해 주세요",
    "#eff4fa",
    "#11355b",
    "#4686ec",
    0,
  ],
  [
    "교육 프로그램",
    "배우는 즐거움",
    "처음 시작하는 예술 수업",
    "#efdffb",
    "#422151",
    "#ad71dd",
    9,
  ],
  [
    "월간 일정",
    "이달의 일정",
    "날짜별로 보는 주요 소식",
    "#1b33b4",
    "#ffffff",
    "#dafa65",
    5,
  ],
  [
    "감사 인사",
    "고맙습니다",
    "함께 만든 소중한 시간",
    "#ffefeb",
    "#71251c",
    "#e57756",
    11,
  ],
  [
    "프로젝트 소개",
    "새로운 시도,\n새로운 무대",
    "프로젝트를 소개합니다",
    "#191917",
    "#faf7eb",
    "#ff9f29",
    8,
  ],
  [
    "행사 후기",
    "그날의 풍경",
    "다시 보고 싶은 순간들",
    "#daeae2",
    "#164338",
    "#679d7d",
    6,
  ],
  [
    "자료 공개",
    "자료집이\n나왔습니다",
    "주요 내용과 내려받는 방법",
    "#8d2626",
    "#fbeeda",
    "#e5b478",
    2,
  ],
];
export const eventNames = [
  "무대 중심",
  "프로그램북",
  "세로 포스터",
  "작품 노트",
  "초대장",
  "전면 사진",
];
export type Setup = {
  brand: string;
  title: string;
  info: string;
  photo?: string;
  art?: HTMLImageElement;
  ink?: string;
  paper?: string;
  face?: string;
  body?: string;
  artist?: string;
  region?: { x: number; y: number; w: number; h: number };
};
type Box = [number, number, number, number];
const frames: Box[] = [
  [0, 402, 1080, 754],
  [68, 390, 944, 667],
  [0, 0, 714, 903],
  [0, 0, 1080, 774],
  [118, 395, 844, 662],
  [0, 0, 1080, 1350],
];
export function compose(
  index: number,
  o: Setup,
  kind: "feature" | "details" | "close" | "poster",
): NewsCard {
  const event = !!o.art;
  const [name, headline, sub, paper, ink, mark, face] = series[index];
  const form = event ? index : [0, 5, 3, 1, 2, 0, 4, 3, 1, 2, 5, 4][index];
  const dark = event && [0, 3, 5].includes(form);
  const bg = event ? (dark ? o.ink! : o.paper!) : paper;
  const fg = event ? (dark ? o.paper! : o.ink!) : ink;
  const accent = event ? fg : mark;
  const titleFace =
    o.face || sharedFonts[event ? [2, 1, 3, 7, 11, 3][form] : face].family;
  const body = o.body || bodyFace;
  const c = makeCard();
  c.background = bg;
  c.accent = accent;
  c.texts = [];
  c.shade = 0;
  const canvas = document.createElement("canvas");
  canvas.width = 1080;
  canvas.height = 1350;
  const g = canvas.getContext("2d")!;
  function rect(color: string, ...box: Box) {
    g.fillStyle = color;
    g.fillRect(...box);
  }
  function circle(color: string, x: number, y: number, r: number) {
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fillStyle = color;
    g.fill();
  }
  function slot([x, y, width, height]: Box) {
    c.frame = { x, y, width, height, fit: false };
  }
  function text(
    role: string,
    value: string,
    x: number,
    y: number,
    width: number,
    size: number,
    limit: number,
    fontFamily = body,
    align: CardText["align"] = "left",
    color = fg,
  ) {
    const t: CardText = {
      id: cardId(),
      role,
      text: value,
      x,
      y,
      width,
      size,
      color,
      fontFamily,
      align,
      bold: false,
      wrapWords: true,
    };
    while (t.size > 18 && layoutText(g, t).height > limit) t.size -= 2;
    c.texts.push(t);
  }
  function poster(x: number, y: number, w: number, h: number) {
    if (!o.art) return;
    const crop = kind === "poster" ? undefined : o.region;
    const iw = o.art.width,
      ih = o.art.height;
    const sw = iw * (crop?.w ?? 1),
      sh = ih * (crop?.h ?? 1);
    const r = Math.min(w / sw, h / sh);
    const a = sw * r,
      b = sh * r;
    g.drawImage(
      o.art,
      iw * (crop?.x || 0),
      ih * (crop?.y || 0),
      sw,
      sh,
      x + (w - a) / 2,
      y + (h - b) / 2,
      a,
      b,
    );
  }
  function motif(box: Box) {
    const [x, y, w, h] = box;
    g.save();
    g.beginPath();
    g.rect(...box);
    g.clip();
    g.translate(x, y);
    g.scale(w / 1080, h / 800);
    rect(accent, 0, 0, 1080, 800);
    switch (index) {
      case 0:
      case 7:
        for (let k = 0; k < 6; k++) {
          g.save();
          g.translate(120 + k * 180, 400);
          g.rotate(0.45);
          rect(bg, -70, -600, 125, 1200);
          g.restore();
        }
        circle(fg, 840, 300, 155);
        break;
      case 1:
      case 10:
        rect(bg, 0, 0, 1080, 800);
        circle(accent, 540, 400, 315);
        for (let k = 0; k < 9; k++) rect(bg, 0, 400 + k * 41, 1080, 5 + k * 3);
        break;
      case 2:
      case 9:
        for (let k = 0; k < 11; k++) {
          g.save();
          g.translate(540, 810);
          g.rotate(0.24 * k - 1.2);
          rect(k % 2 ? bg : fg, -57, -780, 110, 785);
          g.restore();
        }
        break;
      case 3:
      case 6:
      case 8:
        for (let k = 0; k < 3; k++) {
          g.save();
          g.translate(160 + 380 * k, 410 - 85 * (k % 2));
          for (let j = 0; j < 8; j++) {
            g.rotate(Math.PI / 4);
            circle(k % 2 ? bg : fg, 125, 0, 78);
          }
          circle(accent, 0, 0, 78);
          g.restore();
        }
        break;
      default:
        for (let k = 0; k < 7; k++)
          circle(k % 2 ? accent : bg, 540, 810, 770 - k * 96);
        break;
    }
    g.restore();
  }
  const brand = o.brand || "예술숲",
    title = o.title || (event ? "프로그램 소개" : headline),
    info = o.info || (event ? "일시와 장소를 입력하세요" : sub);
  if (kind === "poster") {
    slot([0, 0, 1080, 1350]);
    poster(0, 0, 1080, 1350);
  } else if (kind === "feature") {
    const box: Box = event && form === 5 ? [0, 0, 1080, 1104] : frames[form];
    slot(box);
    c.photo = o.photo;
    if (!o.photo) {
      if (event) poster(...box);
      else motif(box);
    }
    if (form === 5) {
      // The darkening layer only covers replacement photos. Keep abstract covers legible too.
      c.shade = 57;
      if (!o.photo) rect("rgba(0,0,0,.58)", 0, 0, 1080, 1350);
    }
    const tone = form === 5 ? "#ffffff" : fg;
    const [x, y, w, size, h, align]: [
      number,
      number,
      number,
      number,
      number,
      CardText["align"],
    ] = [
      [62, 129, 790, 134, 252, "left"],
      [68, 137, 768, 127, 218, "left"],
      [56, 952, 963, 124, 215, "left"],
      [62, 887, 770, 109, 225, "left"],
      [75, 125, 930, 134, 246, "center"],
      [66, 822, 920, 132, 325, "left"],
    ][form] as [number, number, number, number, number, CardText["align"]];
    if (event) {
      if (form === 2) poster(736, 34, 322, 642);
      else if (form === 3) poster(852, 811, 175, 268);
      else if (form === 4) poster(865, 1081, 151, 215);
      else if (form === 5) poster(875, 1115, 166, 224);
      else poster(861, 32, 166, 249);
    }
    if (form === 2) {
      if (!event)
        for (let i = 0; i < 3; i++)
          circle(i === 1 ? fg : accent, 896, 253 + i * 160, 77);
      text("구분", brand, 750, 720, 287, 34, 146, body, "center");
    } else
      text(
        "구분",
        brand,
        66,
        form === 3 ? 815 : 57,
        form === 4 ? 948 : 750,
        32,
        65,
        body,
        align,
        tone,
      );
    const room = event && form === 5 ? 261 : h;
    text(
      "제목",
      title,
      x,
      y,
      w,
      size,
      room - (o.artist ? 65 : 0),
      titleFace,
      align,
      tone,
    );
    if (o.artist)
      text("출연진", o.artist, x, y + room - 56, w, 36, 57, body, align, tone);
    if (form !== 5) rect(fg, 66, 1180, form === 4 && event ? 761 : 948, 2);
    text(
      "안내",
      info,
      66,
      1210,
      form >= 4 && event ? 755 : 948,
      34,
      103,
      body,
      form === 4 && !event ? "center" : "left",
      form === 5 && event ? fg : tone,
    );
  } else {
    const end = kind === "close";
    const box: Box = end ? [0, 0, 1080, 486] : [64, 172, 316, 451];
    slot(box);
    if (event) poster(...box);
    else motif(box);
    if (end) {
      text("구분", brand, 66, 562, 948, 34, 82, body, "center");
      text(
        "제목",
        event ? "관람 안내" : "자세한 안내",
        66,
        730,
        948,
        108,
        240,
        titleFace,
        "center",
      );
      text("본문", info, 66, 1012, 948, 42, 218, body, "center");
    } else {
      text("구분", brand, 64, 62, 950, 34, 86);
      text(
        "제목",
        event ? "공연 일정" : name,
        438,
        239,
        572,
        94,
        332,
        titleFace,
      );
      rect(fg, 64, 686, 952, 3);
      const guide = [
        "모집 분야     ·     지원 자격\n접수 기간     ·     지원 방법",
        "작품 소개\n공연 시간과 장소",
        "준비 과정\n기억에 남는 장면",
        "참여 대상     ·     신청 기간\n참가비와 준비물",
        "첫 번째 질문\n인터뷰 답변",
        "변경 사항\n이용 시간과 문의처",
        "강사 소개\n수업 일정과 준비물",
        "첫째 주     ·     둘째 주\n셋째 주     ·     넷째 주",
        "함께해 주신 분들께",
        "기획 의도\n참여 예술가",
        "현장 이야기\n참여자 한마디",
        "주요 내용\n자료를 받는 방법",
      ];
      text(
        "본문",
        info +
          "\n\n" +
          (event
            ? [o.title, o.artist].filter(Boolean).join("   ·   ") ||
              "프로그램을 입력하세요."
            : guide[index]),
        64,
        774,
        950,
        44,
        476,
      );
    }
  }
  c.logo = {
    underlay: true,
    x: 0,
    y: 0,
    width: 1080,
    height: 1350,
    name: kind === "poster" ? "키비주얼 표지" : "고정 디자인",
    src: canvas.toDataURL(),
  };
  return c;
}
export function collection(index: number, o: Setup): CardDeck {
  const cards = (["feature", "details", "close"] as const).map((k) =>
    compose(index, o, k),
  );
  if (o.art) cards.unshift(compose(index, o, "poster"));
  return {
    version: 1,
    name:
      (o.brand || "예술숲") +
      " · " +
      (o.art ? eventNames[index] : series[index][0]),
    cards,
  };
}
