import {
  cardId,
  layoutText,
  makeCard,
  type CardText,
  type CardDeck,
} from "./cardnews";
import { bodyFace, sharedFonts } from "./card-fonts";

type Align = NonNullable<CardText["align"]>;
type Block = [number, number, number, number, number, Align]; // x, y, width, height, type size, alignment
type Style = [
  string,
  string,
  string,
  string,
  string,
  string,
  number,
  Block,
  Block,
  Block,
];
const top: Block = [84, 80, 912, 90, 32, "left"],
  bottom: Block = [84, 1140, 912, 86, 32, "left"],
  center: Block = [84, 1140, 912, 86, 32, "center"];
export const typeStyles: Style[] = [
  [
    "한 줄 공지",
    "오늘은\n쉬어갑니다",
    "내일 오전 10시에 다시 만나요.",
    "#ffffff",
    "#171d21",
    "#33483c",
    3,
    [84, 386, 912, 410, 131, "left"],
    [84, 882, 912, 230, 44, "left"],
    top,
  ],
  [
    "여백 명조",
    "당신을\n초대합니다",
    "서울 한국춤 페스티벌\n서울남산국악당",
    "#faf7ee",
    "#322e24",
    "#894f37",
    2,
    [90, 324, 900, 390, 113, "center"],
    [100, 784, 880, 284, 42, "center"],
    center,
  ],
  [
    "일정 한눈에",
    "12. 07",
    "월요일 오후 7시\n서울남산국악당\n\n개막공연 〈잇는 춤〉",
    "#153743",
    "#fff8e5",
    "#edd69a",
    7,
    [82, 225, 916, 245, 140, "left"],
    [90, 585, 900, 480, 55, "left"],
    top,
  ],
  [
    "정갈한 안내",
    "관람 안내",
    "공연 시작 30분 전부터 입장하실 수 있습니다.\n\n늦게 도착하신 분은 안내에 따라 곡 사이에 입장해 주세요.\n\n공연 중에는 사진과 영상 촬영을 삼가 주세요.",
    "#ffffff",
    "#202723",
    "#17684f",
    0,
    [90, 105, 900, 197, 78, "left"],
    [86, 347, 908, 723, 45, "left"],
    bottom,
  ],
  [
    "질문과 답변",
    "예약 없이도\n볼 수 있나요?",
    "네. 야외 공연은 누구나 자유롭게 관람할 수 있습니다.",
    "#eaf0fb",
    "#0d3784",
    "#102951",
    4,
    [83, 193, 914, 428, 117, "left"],
    [83, 718, 850, 337, 50, "left"],
    bottom,
  ],
  [
    "한마디",
    "춤은 몸으로\n건네는 첫인사",
    "무대 뒤에서 만난 사람들",
    "#1e211f",
    "#f4f1e4",
    "#c4d2b0",
    1,
    [90, 385, 900, 380, 95, "center"],
    [110, 824, 860, 210, 37, "center"],
    [84, 90, 912, 89, 31, "center"],
  ],
  [
    "순서와 목록",
    "공연 순서",
    "01    구음검무\n\n02    태평무\n\n03    진도북춤",
    "#f6f5f1",
    "#15251c",
    "#365740",
    2,
    [86, 139, 905, 208, 88, "left"],
    [86, 404, 905, 665, 58, "left"],
    [84, 1139, 912, 86, 31, "right"],
  ],
  [
    "편지",
    "함께해 주신\n모든 분께",
    "무대의 마지막 불빛이 꺼진 뒤에도\n객석에서 보내주신 박수가 오래 남았습니다.\n\n다시 만날 날을 기다리겠습니다.",
    "#fff9f2",
    "#543b32",
    "#965539",
    11,
    [90, 132, 900, 360, 115, "left"],
    [90, 567, 900, 488, 41, "left"],
    [84, 1124, 912, 90, 37, "right"],
  ],
  [
    "작은 표제",
    "잇는 춤",
    "세대를 잇고\n마음을 잇는\n우리의 춤",
    "#ffffff",
    "#202020",
    "#9d3627",
    7,
    [80, 85, 920, 175, 64, "left"],
    [82, 420, 916, 581, 92, "right"],
    bottom,
  ],
  [
    "강한 제목",
    "지금,\n모집 중",
    "축제를 함께 만들\n운영 스태프를 찾습니다.",
    "#f9ea5c",
    "#211f1d",
    "#211f1d",
    3,
    [75, 120, 930, 520, 140, "left"],
    [84, 786, 912, 295, 58, "left"],
    bottom,
  ],
  [
    "짧은 소식",
    "공연 매진",
    "보내주신 관심에 감사드립니다.",
    "#782736",
    "#fff9ee",
    "#f6d9ce",
    2,
    [66, 486, 948, 221, 120, "center"],
    [84, 745, 912, 301, 42, "center"],
    center,
  ],
  [
    "두 단 구성",
    "오시는\n길",
    "충무로역 4번 출구에서 남산골한옥마을 방향으로 걸어오세요.\n\n주차 공간이 좁아 대중교통 이용을 권합니다.",
    "#eff4ef",
    "#15392f",
    "#294f44",
    6,
    [78, 255, 347, 697, 84, "left"],
    [458, 269, 535, 807, 42, "left"],
    top,
  ],
];
export type TypeInput = {
  title: string;
  copy: string;
  brand: string;
  face: string;
  body: string;
  plain: boolean;
};
export function typeDeck(index: number, input: TypeInput): CardDeck {
  const [
    name,
    example,
    body,
    bg,
    ink,
    accent,
    font,
    heading,
    paragraph,
    brand,
  ] = typeStyles[index];
  const sample = !input.title.trim() && !input.copy.trim();
  const title = sample ? example : input.title.trim();
  const copy = sample ? body : input.copy.trim();
  const ctx = document.createElement("canvas").getContext("2d")!;
  function block(
    role: string,
    value: string,
    [x, y, width, height, size, align]: Block,
    family: string,
    color: string,
  ) {
    const t: CardText = {
      id: cardId(),
      role,
      text: value,
      x,
      y,
      width,
      size,
      align,
      bold: false,
      color,
      fontFamily: family,
      wrapWords: true,
    };
    while (t.size > 26 && layoutText(ctx, t).height > height) t.size -= 2;
    if (layoutText(ctx, t).height > height)
      throw Error(role + "이 길어요. 일부를 본문으로 옮겨 주세요.");
    return t;
  }
  const fg = input.plain ? "#151918" : ink,
    second = input.plain ? "#333b37" : accent;
  const cards = [];
  let remaining = Array.from(copy);
  do {
    if (cards.length >= 20)
      throw Error("20장을 넘어요. 본문을 두 작업으로 나눠 주세요.");
    const first = !cards.length;
    const c = makeCard();
    c.typeOnly = true;
    c.background = input.plain ? "#ffffff" : bg;
    c.accent = fg;
    c.shade = 0;
    c.frame = { x: 0, y: 0, width: 1080, height: 1350, fit: false };
    const head: Block = first ? heading : [86, 78, 908, 190, 58, "left"];
    const area: Block = !title
      ? [88, 146, 904, 900, 44, "left"]
      : first
        ? paragraph
        : [86, 316, 908, 741, 40, "left"];
    const signature: Block = first && title ? brand : bottom;
    const by = block(
      "서명",
      input.brand.trim(),
      signature,
      input.body || bodyFace,
      second,
    );
    const h = block(
      "제목",
      title,
      head,
      input.face || sharedFonts[font].family,
      fg,
    );
    if (index === 3 || index === 11) h.bold = true;
    const b = block(
      "본문",
      "",
      area,
      input.body || bodyFace,
      index === 8 ? second : fg,
    );
    // Preserve the original paragraphs. Move a whole word to the next page when possible.
    const fits = (count: number) => {
      b.text = remaining.slice(0, count).join("");
      return layoutText(ctx, b).height <= area[3];
    };
    while (b.size > 40 && !fits(remaining.length))
      b.size = Math.max(40, b.size - 2);
    if (!fits(remaining.length)) {
      let low = 0,
        high = remaining.length;
      while (low + 1 < high) {
        const mid = (low + high) >> 1;
        if (fits(mid)) low = mid;
        else high = mid;
      }
      // Keep list entries and paragraphs together, then prefer sentences and words.
      const boundary = (pattern: RegExp, min: number) => {
        for (let j = low; j > low * min; j--)
          if (pattern.test(remaining[j - 1])) return j;
        return 0;
      };
      const cut =
        (remaining[low] === "\n" ? low : boundary(/\n/, 0.42)) ||
        boundary(/[.!?。]/, 0.6) ||
        boundary(/\s/, 0.7) ||
        low;
      b.text = remaining.splice(0, cut).join("").trimEnd();
      while (remaining.length && /\s/.test(remaining[0])) remaining.shift();
    } else remaining = [];
    c.texts = [by, h, b].filter((t) => t.text);
    cards.push(c);
  } while (remaining.length);
  return {
    version: 1,
    name: (title || name).replace(/\s+/g, " ").slice(0, 60) + " · " + name,
    cards,
  };
}
