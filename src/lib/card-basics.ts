import { examples, information } from "./card-information";
import {
  cardId,
  layoutText,
  makeCard,
  type CardText,
  type NewsCard,
} from "./cardnews";
import { sans, sharedFonts } from "./card-fonts";

export const categories = ["사진 중심", "글 중심", "사진 + 글"];
export const basics: [
  string,
  string,
  string,
  string,
  number,
  string,
  string,
][] = [
  [
    "전면 사진",
    "#15232c",
    "#ffffff",
    "#ffd699",
    20,
    "현장에서 만나요",
    "행사 예고",
  ],
  ["상단 화보", "#fffaf0", "#202826", "#ba4628", 1, "이달의 풍경", "사진 기록"],
  [
    "여백 액자",
    "#f5f2eb",
    "#193e35",
    "#916646",
    7,
    "기억하고 싶은 순간",
    "작품 소개",
  ],
  ["세로 분할", "#162f38", "#fff8e5", "#d4e596", 2, "사람과 공간", "인물 소개"],
  [
    "하단 와이드",
    "#eff1ed",
    "#151d28",
    "#344fe5",
    20,
    "새로운 시작",
    "브랜드 소식",
  ],
  [
    "중앙 타이틀",
    "#16384f",
    "#ffffff",
    "#fff4bf",
    2,
    "함께한 하루",
    "현장 스케치",
  ],
  [
    "큰 제목",
    "#2246bf",
    "#ffffff",
    "#eaff86",
    20,
    "참여자를\n모집합니다",
    "모집 안내",
  ],
  [
    "긴 글",
    "#fffdf6",
    "#272623",
    "#98422e",
    1,
    "전하고 싶은 이야기",
    "편지·인사말",
  ],
  [
    "핵심 한 문장",
    "#e8e6ff",
    "#25205e",
    "#6744eb",
    2,
    "사람이 모이면\n이야기가 시작됩니다",
    "인용·인터뷰",
  ],
  [
    "항목별 안내",
    "#f4f6f4",
    "#14291e",
    "#167451",
    19,
    "참여 전 확인 사항",
    "체크리스트",
  ],
  ["번호 순서", "#ffdb64", "#15171c", "#873115", 20, "신청 방법", "절차·일정"],
  [
    "중요 공지",
    "#201f24",
    "#fffaf1",
    "#ff896d",
    19,
    "운영 시간 변경",
    "변경·안내",
  ],
  [
    "사진과 설명",
    "#f4efe5",
    "#212a37",
    "#9f3b27",
    19,
    "프로그램 소개",
    "프로그램",
  ],
  [
    "인터뷰",
    "#3b2631",
    "#fff6ec",
    "#f2bc93",
    1,
    "만나고 싶던 사람",
    "인물·대화",
  ],
  [
    "자료와 해설",
    "#f2f5fc",
    "#182341",
    "#254dde",
    20,
    "한눈에 보는 소식",
    "결과 보고",
  ],
];
export const category = (i: number) => categories[Math.floor(i / 6)];
export const imageSlot = (i: number, k: number, total: number) =>
  i < 6 || (i >= 12 && k < total - 1 && k % 3 !== 2);
export function basicPages(i: number) {
  const [, , , , , heading, topic] = basics[i];
  const demo = examples[i - 6];
  const labels =
    i === 9
      ? ["준비물", "입장 방법", "현장 안내", "문의처"]
      : i === 10
        ? ["신청서 작성", "접수 확인", "참여 안내", "문의처"]
        : ["첫 번째 이야기", "두 번째 이야기", "세 번째 이야기", "마무리"];
  const series = [
    [
      "기록단 활동",
      "축제 현장을 사진과 짧은 글로 담아 주세요.",
      "지원 대상",
      "자신만의 시선으로 축제를 소개하고 싶은 분을 기다립니다.",
      "신청 서류",
      "간단한 자기소개와 직접 찍은 사진을 보내 주세요.",
      "기록으로 만나요",
      "선정 결과는 신청하신 분께 개별 안내합니다.",
    ],
    [
      "첫 리허설",
      "객석이 비어 있던 첫날, 무대에서 가장 먼저 들린 소리는 의자를 옮기는 소리였습니다.",
      "무대 뒤에서",
      "한 곡이 끝날 때마다 다음 연주자들이 조용히 발걸음을 맞췄습니다.",
      "함께 만든 공연",
      "로비를 지켜 주신 자원활동가와 무대 뒤 스태프 모두에게 감사드립니다.",
      "다시 만나요",
      "다음 공연에서도 반갑게 인사드릴게요.",
    ],
    [
      "첫 장면",
      "어떤 소리로 시작할지 가장 오래 고민했어요.",
      "작은 변화",
      "객석에서 웃음이 터질 때마다 무대의 호흡도 달라졌습니다.",
      "마지막 인사",
      "박수가 잦아든 뒤의 고요가 오래 기억에 남습니다.",
      "다음 이야기",
      "무대 뒤의 사람들을 또 만나러 갑니다.",
    ],
    [
      "입장 준비",
      "예매 내역을 미리 열어 두세요.\n할인 증빙도 함께 준비해 주세요.",
      "좌석 안내",
      "입장권에 적힌 구역과 좌석 번호를 확인하세요.",
      "공연 중에는",
      "휴대전화를 무음으로 설정해 주세요.\n음식은 로비에서 드셔 주세요.",
      "도움이 필요하면",
      "입구 안내 데스크로 와 주세요.",
    ],
    [
      "프로그램 선택",
      "원하는 날짜와 시간을 확인한 뒤 회차를 선택하세요.",
      "예약자 정보",
      "신청자 이름과 연락처를 정확히 입력하세요.",
      "접수 확인",
      "예약 번호를 저장하세요.\n현장에서 확인 문자를 보여 주세요.",
      "신청 완료",
      "공연 당일 입구에서 뵙겠습니다.",
    ],
    [
      "입장 마감",
      "오후 7시 30분까지 입장해 주세요.",
      "평일 안내",
      "평일은 기존 운영 시간을 유지합니다.",
      "예약 변경",
      "예약 페이지에서 변경할 날짜를 선택해 주세요.",
      "문의 안내",
      "방문 전 운영 시간을 확인해 주세요.",
    ],
    [
      "저녁의 첫 곡",
      "해 질 무렵 현악 연주로 막을 엽니다.",
      "공연 시간",
      "오후 7시부터 약 한 시간 동안 진행합니다.",
      "객석 안내",
      "잔디밭에 앉으실 분은 돗자리를 준비해 주세요.",
      "함께해 주세요",
      "선선한 바람이 부는 저녁, 야외무대에서 만나요.",
    ],
    [
      "첫 리허설",
      "조명을 켜기 전, 서로의 목소리부터 맞춰 봅니다.",
      "기억에 남는 순간",
      "관객이 첫 소절을 따라 부를 때 객석과 무대가 가까워졌어요.",
      "무대 뒤의 약속",
      "마지막 관객이 나갈 때까지 공연은 계속됩니다.",
      "다음 인터뷰",
      "공연의 빛을 만드는 조명팀을 만납니다.",
    ],
    [
      "토요일 공연",
      "오후 3시 가족 음악회\n공연장 로비에서 입장권을 받으세요.",
      "예매 안내",
      "한 사람당 두 자리까지 예약할 수 있습니다.",
      "일요일 공연",
      "오후 5시 실내악 연주회\n현악 사중주를 들려드립니다.",
      "관람 안내",
      "공연 시작 10분 전까지 입장해 주세요.",
    ],
  ][i - 6];
  return [demo?.[0] || heading, ...labels].map((label, k) => ({
    heading: k && series ? series[2 * k - 2] : label,
    body: k ? series?.[2 * k - 1] || "" : demo?.[1] || topic,
    purpose: k === 0 ? "표지" : k === 4 ? "마무리" : "본문",
  }));
}
// Only the gallery uses this landscape. A new project never saves a sample image.
const previews = new Map<number, string>();
export function landscape(i: number) {
  const previous = previews.get(i);
  if (previous) return previous;
  const c = document.createElement("canvas");
  c.width = 540;
  c.height = 675;
  const g = c.getContext("2d")!;
  const [sky, sun, sea] = [
    ["#73849d", "#ffc18b", "#263650"],
    ["#87afca", "#fff4d9", "#1a595d"],
    ["#eaa687", "#ffdf84", "#704847"],
  ][i % 3];
  const grad = g.createLinearGradient(0, 0, 0, 540);
  grad.addColorStop(0, sky);
  grad.addColorStop(1, sun);
  g.fillStyle = grad;
  g.fillRect(0, 0, 540, 675);
  g.fillStyle = sun;
  g.beginPath();
  g.arc(340, 259, 69, 0, Math.PI * 2);
  g.fill();
  for (let k = 0; k < 6; k++) {
    g.globalAlpha = 0.28 + k * 0.12;
    g.beginPath();
    g.moveTo(0, 675);
    for (let x = 0; x <= 540; x += 2)
      g.lineTo(
        x,
        326 +
          43 * k +
          54 * Math.sin(x / 97 + k * 2 + i) +
          8 * Math.cos(x / 22 + k) +
          Math.sin(x * 871) * 2,
      );
    g.lineTo(540, 675);
    g.fillStyle = sea;
    g.fill();
  }
  const src = c.toDataURL();
  previews.set(i, src);
  return src;
}

export function basicCard(
  i: number,
  p: { heading: string; body: string; photo?: string; purpose?: string },
  brand: string,
  k: number,
  total: number,
  face = "",
): NewsCard {
  if (i >= 6 && (!p.photo || i >= 12))
    return information(i, p, brand, k, total, face);
  const [, , ink, accent, f] = basics[i],
    bg = basics[i][1];
  const c = makeCard(),
    ctx = document.createElement("canvas").getContext("2d")!;
  const has = !!p.photo,
    header = p.purpose ? p.purpose === "표지" : !k;
  const scene = i >= 6 ? 12 : i;
  const overlay = has && (scene === 0 || scene === 5);
  const color = overlay ? "#ffffff" : ink;
  Object.assign(c, {
    texts: [],
    layout: "cover",
    background: bg,
    accent,
    seriesColors: { ink, back: bg, accent },
    purpose: p.purpose || (k ? "본문" : "표지"),
    photo: p.photo,
    typeOnly: false,
    shade: overlay ? 45 : 0,
    frame: { x: 0, y: 0, width: 1080, height: 1350, fit: false },
  });
  const frame = (x: number, y: number, width: number, height: number) => {
    c.frame = { x, y, width, height, fit: false };
  };
  function rule(
    x: number,
    y: number,
    width: number,
    height: number,
    fill = accent,
  ) {
    const r = document.createElement("canvas");
    r.width = r.height = 1;
    const a = r.getContext("2d")!;
    a.fillStyle = fill;
    a.fillRect(0, 0, 1, 1);
    (c.decorations ??= []).push({
      name: "서식 선",
      src: r.toDataURL(),
      x,
      y,
      width,
      height,
      locked: false,
    });
  }
  function text(
    role: string,
    value: string,
    x: number,
    y: number,
    width: number,
    size: number,
    limit: number,
    family: string,
    align: CardText["align"] = "left",
    tone = color,
    tracking = -1,
  ) {
    const t: CardText = {
      id: cardId(),
      role,
      text: value,
      x,
      y,
      width,
      size,
      fontFamily: family,
      color: tone,
      align,
      tracking,
      leading: role === "제목" ? 1.16 : 1.5,
      wrapWords: true,
      bold: false,
    };
    while (t.size > 16 && layoutText(ctx, t).height > limit) t.size--;
    if (layoutText(ctx, t).height > limit)
      throw Error(k + 1 + "장 내용이 길어요. 다음 장으로 나눠 주세요.");
    c.texts.push(t);
    return value ? layoutText(ctx, t).height : 0;
  }
  const family = face || sharedFonts[f].family;
  const meta = (y = 64) => {
    text(
      "행사명",
      brand,
      72,
      y,
      670,
      31,
      80,
      sans + " 미디엄",
      "left",
      color,
      1,
    );
    text(
      "쪽수",
      String(k + 1).padStart(2, "0") + " / " + String(total).padStart(2, "0"),
      760,
      y,
      244,
      31,
      64,
      sans + " 미디엄",
      "right",
      color,
      1,
    );
  };
  const block = (
    x: number,
    y: number,
    w: number,
    h: number,
    size: number,
    center = false,
    b = 44,
  ) => {
    const align = center ? "center" : "left";
    const reserved = p.body
      ? Math.min(
          h * 0.58,
          Math.max(87, Math.ceil((p.body.length * b) / w) * b * 1.5),
        )
      : 0;
    const title = text(
      "제목",
      p.heading,
      x,
      y,
      w,
      header ? size : Math.min(104, size),
      h - reserved - 26,
      family,
      align,
      color,
      f === 20 ? -4 : -1,
    );
    text("본문", p.body, x, y + title + 26, w, b, h - title - 26, sans, align);
  };
  switch (scene) {
    case 0:
      meta();
      rule(74, 701, 124, 9);
      block(70, 761, 940, 464, 135);
      break;
    case 1:
      frame(0, 0, 1080, 743);
      meta(781);
      rule(70, 861, 940, 2);
      block(70, 901, 940, 326, 106);
      break;
    case 2:
      meta();
      frame(78, 176, 924, 697);
      block(78, 925, 924, 301, 91, true, 39);
      break;
    case 3:
      meta();
      frame(503, 179, 577, 1171);
      rule(65, 330, 75, 6);
      block(65, 390, 392, 831, 115, false, 37);
      break;
    case 4:
      meta();
      block(70, 196, 942, 363, 114);
      frame(0, 590, 1080, 760);
      break;
    case 5:
      meta();
      rule(485, 376, 110, 3);
      block(67, 455, 946, 600, 125, true);
      break;
    case 12:
      meta();
      frame(73, 170, 934, 538);
      rule(73, 772, 104, 7);
      block(72, 828, 936, 395, 103);
      break;
  }
  return c;
}
