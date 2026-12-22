import {
  cardId,
  layoutText,
  makeCard,
  type CardText,
  type NewsCard,
} from "./cardnews";
import { sans } from "./card-fonts";

// Sample copy belongs only to new, editable projects.
export const examples = [
  [
    "축제 기록단 모집",
    "접수 기간    5월 1일 – 5월 14일\n모집 대상    사진과 글을 좋아하는 분\n신청 방법    프로필 링크에서 접수",
  ],
  [
    "공연을 마치며",
    "지난 주말, 작은 객석이 여러분의 박수로 가득 찼습니다. 비가 오는 저녁에도 먼 길을 와 주셔서 고맙습니다.\n\n마지막 곡이 끝난 뒤에도 한참 동안 자리를 지켜 주셨던 모습이 기억에 남습니다.\n\n다음 무대에서 다시 뵙겠습니다.",
  ],
  ["공연은 관객이 오는 순간 시작돼요", "공연이 끝난 뒤, 연출가와 나눈 이야기"],
  [
    "관람 전 확인해 주세요",
    "입장권과 신분증을 준비해 주세요.\n공연 시작 30분 전부터 입장합니다.\n공연 중에는 촬영을 삼가 주세요.",
  ],
  [
    "참여 신청 방법",
    "원하는 프로그램을 고르세요.\n예약자 정보를 입력해 주세요.\n접수 확인 문자를 확인해 주세요.",
  ],
  [
    "운영 시간 변경",
    "변경 전    오전 10시 – 오후 6시\n변경 후    오후 1시 – 오후 8시\n토요일은 저녁 8시까지 문을 엽니다.",
  ],
  [
    "한여름 밤의 공연",
    "7월 19일 토요일  오후 7시\n야외무대에서 만나는 여름 음악회",
  ],
  [
    "무대가 열리기까지",
    "막이 오르기 직전, 무대 뒤에서는 어떤 일이 일어날까요? 공연을 준비한 사람들의 이야기를 들어봤습니다.",
  ],
  [
    "이번 주 공연 소식",
    "토요일  오후 3시     가족 음악회\n일요일  오후 5시     작은 실내악 연주회",
  ],
];
const cache = new Map<string, string>();
export function information(
  i: number,
  p: { heading: string; body: string; photo?: string; purpose?: string },
  brand: string,
  k: number,
  total: number,
  face: string,
): NewsCard {
  const c = makeCard(),
    photo = !!p.photo,
    hero = p.purpose ? p.purpose === "표지" : k === 0;
  const [paper, ink, spot] = [
    ["#1736c6", "#ffffff", "#dcff51"],
    ["#f9f3e6", "#282d24", "#a54531"],
    ["#f4efff", "#261658", "#703ae8"],
    ["#dff4eb", "#12382f", "#107458"],
    ["#ff6536", "#181714", "#ffefc9"],
    ["#222126", "#fff9ef", "#ffaf75"],
    ["#f8f0df", "#241e1d", "#a4321f"],
    ["#342238", "#fff0d9", "#f8ae73"],
    ["#f8f8f6", "#12213a", "#244dca"],
  ][i - 6];
  Object.assign(c, {
    texts: [],
    layout: "cover",
    background: paper,
    accent: spot,
    seriesColors: { ink, back: paper, accent: spot },
    purpose: p.purpose || (k ? "본문" : "표지"),
    photo: p.photo,
    typeOnly: !photo,
    shade: 0,
    frame: { x: 74, y: 672, width: 932, height: 553, fit: false },
  });
  const canvas = document.createElement("canvas"),
    ctx = canvas.getContext("2d")!;
  const bold = sans + " 볼드",
    med = sans + " 미디엄",
    serif = "터담 나눔명조";
  function put(
    role: string,
    value: string,
    x: number,
    y: number,
    width: number,
    max: number,
    h: number,
    family = med,
    color = ink,
    align: CardText["align"] = "left",
    tracking = -1,
  ) {
    const t: CardText = {
      role,
      id: cardId(),
      text: value,
      x,
      y,
      width,
      size: max,
      fontFamily: family,
      color,
      align,
      tracking,
      leading: role === "제목" ? 1.15 : i === 7 ? 1.62 : 1.39,
      bold: false,
      wrapWords: true,
    };
    while (t.size > 16 && layoutText(ctx, t).height > h) t.size--;
    if (layoutText(ctx, t).height > h)
      throw Error(k + 1 + "장 원고를 나눠 주세요.");
    c.texts.push(t);
    return layoutText(ctx, t).height;
  }
  const entries = p.body.trim().split(/\n+/).filter(Boolean);
  const count = Math.max(1, Math.min(3, entries.length));
  function title(
    x: number,
    y: number,
    w: number,
    max: number,
    h: number,
    f = bold,
    align: CardText["align"] = "left",
    color = ink,
  ) {
    return put(
      "제목",
      p.heading,
      x,
      y,
      w,
      max,
      h,
      face || f,
      color,
      align,
      f === bold ? -4 : -2,
    );
  }
  const flow = (
    x: number,
    y: number,
    w: number,
    h: number,
    size = 45,
    color = ink,
    align: CardText["align"] = "left",
  ) => put("본문", p.body, x, y, w, size, h, sans, color, align);
  function rows(
    x: number,
    y: number,
    w: number,
    step: number,
    color: string,
    size: number,
  ) {
    for (let j = 0; j < count; j++) {
      const v = j === count - 1 ? entries.slice(j).join("\n") : entries[j];
      const h = put(
        j ? "항목 " + (j + 1) : "본문",
        v,
        x,
        y + j * step,
        w,
        size,
        step - 25,
        med,
        color,
      );
      c.texts[c.texts.length - 1].y += Math.floor((step - h) / 2);
    }
  }
  const num = String(k + 1).padStart(2, "0");
  put("행사명", brand, 76, 66, 668, 31, 76, med, ink, "left", 1);
  put(
    "쪽수",
    num + " / " + String(total).padStart(2, "0"),
    779,
    66,
    221,
    30,
    59,
    med,
    ink,
    "right",
    1,
  );
  const closing = !hero && k === total - 1;
  const inset = !photo && (i >= 12 || (!hero && (closing || k % 2 === 0)));
  const key = [i, photo, hero, count, inset, closing].join("-");
  let src = cache.get(key);
  const g = document.createElement("canvas");
  g.width = 1080;
  g.height = 1350;
  const a = g.getContext("2d")!;
  function box(
    x: number,
    y: number,
    w: number,
    h: number,
    color: string,
    r = 0,
  ) {
    a.fillStyle = color;
    a.beginPath();
    a.roundRect(x, y, w, h, r);
    a.fill();
  }
  function disk(x: number, y: number, r: number, color: string) {
    a.fillStyle = color;
    a.beginPath();
    a.arc(x, y, r, 0, Math.PI * 2);
    a.fill();
  }
  function stroke(d: string, color: string, width = 3) {
    a.strokeStyle = color;
    a.lineWidth = width;
    a.stroke(new Path2D(d));
  }
  function spin(x: number, y: number, angle: number, draw: () => void) {
    a.save();
    a.translate(x, y);
    a.rotate(angle);
    draw();
    a.restore();
  }
  function image(x: number, y: number, width: number, height: number) {
    c.frame = { x, y, width, height, fit: false };
  }
  const black = "#16171c";
  if (inset) {
    const tone = i === 10 ? black : spot;
    const light = i === 6 || i === 11 || i === 13;
    const big = closing || i === 13;
    if (big) {
      for (let j = 0; j < 6; j++)
        spin(540, 282, (j * Math.PI) / 3, () => box(13, -6, 52, 12, tone, 6));
      const height = title(
        88,
        436,
        904,
        106,
        316,
        i === 13 || i === 7 ? serif : bold,
        "center",
      );
      flow(
        102,
        503 + height,
        876,
        Math.min(365, 719 - height),
        52,
        ink,
        "center",
      );
      box(466, 1172, 148, 4, tone);
    } else {
      box(76, 170, 927, 4, tone);
      box(79, 260, 74, 75, tone, 38);
      box(103, 296, 26, 4, paper);
      box(114, 285, 4, 26, paper);
      title(76, 395, 935, 112, 294, i === 7 || i === 12 ? "터담 송명" : bold);
      box(69, 742, 942, 510, light ? "#ffffff17" : "#0000000b", 22);
      flow(119, 807, 844, 378, 53);
    }
  } else
    switch (i) {
      case 6: {
        for (let j = 0; j < 12; j++)
          spin(888, 564, (j * Math.PI) / 6, () =>
            box(42, -19, 204, 38, spot, 19),
          );
        disk(888, 564, 64, paper);
        disk(888, 564, 29, spot);
        box(70, 161, 939, 3, "#ffffff88");
        box(67, 804, 946, 439, spot, 31);
        title(65, 236, 617, 139, 495);
        rows(121, 827, 834, Math.floor(388 / count), black, 47);
        for (let j = 1; j < count; j++)
          box(120, 827 + j * Math.floor(388 / count), 840, 2, "#121a4240");
        break;
      }
      case 7: {
        box(78, 165, 919, 2, "#ad9065");
        spin(868, 334, 0.17, () => {
          box(-96, -119, 192, 238, spot);
          for (let x = -94; x <= 96; x += 19)
            for (const y of [-119, 119]) disk(x, y, 5, paper);
          for (let y = -115; y < 119; y += 19)
            for (const x of [-96, 96]) disk(x, y, 5, paper);
          box(-76, -99, 152, 198, paper);
          box(-72, -95, 144, 190, spot);
          stroke("M-23 78 Q-23 9 35 -72", paper, 4);
          for (let j = 0; j < 6; j++)
            spin(15 - j * 7, -49 + j * 18, j % 2 ? -0.54 : 3.65, () => {
              a.fillStyle = paper;
              a.beginPath();
              a.ellipse(19, 0, 24, 8, 0, 0, Math.PI * 2);
              a.fill();
            });
        });
        for (let j = 0; j < 4; j++)
          stroke(
            "M680 " + (378 + j * 15) + "q38 -20 79 0t79 0",
            "#59312699",
            2,
          );
        title(79, 261, 581, 96, 227, serif);
        flow(83, 535, 907, 642, hero ? 43 : 53);
        box(80, 1223, 924, 2, "#ad9065");
        break;
      }
      case 8: {
        const glow = a.createRadialGradient(995, 1286, 15, 995, 1286, 810);
        glow.addColorStop(0, "#ffbb97");
        glow.addColorStop(0.58, "#b88ef8");
        glow.addColorStop(1, "#f4efff00");
        a.fillStyle = glow;
        a.fillRect(0, 393, 1080, 957);
        for (let j = 0; j < 22; j++)
          stroke(
            "M-20 " +
              (1110 + j * 13) +
              " C350 730 438 " +
              (1570 - j * 8) +
              " 1120 " +
              (934 + j * 19),
            "#7148bf74",
            2,
          );
        for (const x of [472, 554]) {
          disk(x, 294, 31, spot);
          stroke("M" + (x - 19) + " 294q-6 -42 39 -71", spot, 19);
        }
        const h = title(93, 425, 894, 116, 367, "터담 송명", "center");
        flow(100, 485 + h, 880, 190, 40, ink, "center");
        break;
      }
      case 9: {
        box(70, 182, 952, 1064, "#9eccb9", 44);
        box(60, 168, 952, 1064, "#fffdfa", 44);
        box(385, 143, 298, 75, spot, 25);
        box(438, 166, 192, 17, paper, 8);
        title(118, 305, 837, 103, 264, bold, "center");
        const step = Math.floor(553 / count);
        for (let j = 0; j < count; j++) {
          const y = 612 + j * step;
          box(118, y, 837, 2, "#bcdaca");
          disk(175, y + step / 2, 32, spot);
          stroke("M158 " + (y + step / 2) + " l12 13 23 -27", "#fff", 6);
        }
        rows(242, 612, 702, step, ink, 44);
        break;
      }
      case 10: {
        for (let j = 0; j < 3; j++) {
          box(713 + j * 120, 362 - j * 96, 124, 300, black);
          box(709 + j * 120, 354 - j * 96, 124, 300, spot);
        }
        box(0, 556, 1080, 800, black);
        title(71, 221, 620, 118, 287);
        const step = Math.floor(585 / count);
        for (let j = 0; j < count; j++) {
          const y = 618 + j * step;
          box(76, y, 928, 2, "#ffffff55");
          put(
            "순번 " + (j + 1),
            String(j + 1).padStart(2, "0"),
            80,
            y + step / 2 - 46,
            125,
            65,
            99,
            bold,
            paper,
          );
        }
        rows(237, 618, 757, step, spot, 49);
        break;
      }
      case 11: {
        disk(853, 361, 152, spot);
        for (let j = 0; j < 12; j++)
          spin(853, 361, (j * Math.PI) / 6, () => box(117, -3, 17, 6, black));
        stroke("M853 267 V361 L923 404", black, 13);
        disk(853, 361, 13, black);
        title(72, 214, 591, 117, 346);
        box(72, 635, 936, 5, spot);
        const step = Math.floor(552 / count);
        for (let j = 1; j < count; j++)
          box(72, 641 + j * step, 936, 2, "#ffffff60");
        rows(80, 643, 914, step, ink, 50);
        if (count > 1) c.texts[c.texts.length - count + 1].color = spot;
        break;
      }
      case 12: {
        if (photo) {
          image(0, 0, 1080, 875);
          const fade = a.createLinearGradient(0, 0, 0, 294);
          fade.addColorStop(0, "#000b");
          fade.addColorStop(1, "#0000");
          a.fillStyle = fade;
          a.fillRect(0, 0, 1080, 294);
          c.texts.forEach((t) => (t.color = "#ffffff"));
        } else box(0, 161, 1080, 717, "#dbbca0");
        box(63, 694, 954, 581, paper, 26);
        box(456, 727, 168, 7, spot);
        title(93, 802, 894, 108, 195, "터담 송명", "center");
        flow(109, 1026, 862, 201, 41, ink, "center");
        break;
      }
      case 13: {
        box(74, 158, 929, 2, spot);
        if (photo) image(0, 233, 528, 645);
        else {
          disk(236, 563, 269, "#63364a");
          disk(236, 563, 194, "#49303e");
        }
        for (const x of [616, 674]) {
          disk(x, 339, 21, spot);
          stroke("M" + (x - 12) + " 339q-3 -37 30 -53", spot, 12);
        }
        title(579, 415, 433, 91, 410, serif);
        box(76, 957, 138, 5, spot);
        flow(77, 1010, 930, 215, 43);
        break;
      }
      case 14: {
        box(71, 151, 935, 9, spot);
        title(69, 210, 919, 110, 240);
        if (photo) image(72, 482, 936, 442);
        else
          for (let j = 0; j < 6; j++)
            box(72, 523 + j * 66, 920 - j * 104, 45, spot);
        box(73, 965, 934, 3, spot);
        const step = Math.floor(250 / count);
        for (let j = 0; j < count; j++) {
          box(78, 966 + j * step + step / 2 - 10, 21, 21, spot);
          if (j) box(74, 966 + j * step, 931, 2, "#234acb44");
        }
        rows(133, 966, 864, step, ink, 40);
        break;
      }
    }
  if (!src) {
    src = g.toDataURL();
    cache.set(key, src);
  }
  c.decorations = [
    {
      name: "정보 디자인 프레임",
      src,
      x: 0,
      y: 0,
      width: 1080,
      height: 1350,
      locked: true,
    },
  ];
  return c;
}
