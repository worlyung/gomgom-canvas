import { layoutText, type NewsCard } from "./cardnews";
import { graphic } from "./card-graphics";
import { sans } from "./card-fonts";

const bold = sans + " 볼드",
  medium = sans + " 미디엄";
export function collectionFace(group: string, kind: string) {
  if (["현장 기록", "음악회", "전시 초대", "인터뷰"].includes(kind))
    return "터담 나눔명조";
  if (["마켓 안내", "시민 참여"].includes(kind)) return "터담 고운돋움";
  if (group === "교육") return sans + " 세미볼드";
  return bold;
}

export function editorial(
  card: NewsCard,
  variant: "journal" | "venue",
  hue: string,
  index = 0,
  art?: string[],
) {
  const ctx = document.createElement("canvas").getContext("2d")!;
  const journal = variant === "journal",
    cover = card.purpose === "표지",
    photo = !!card.photo && !card.typeOnly;
  const paper = art
      ? journal
        ? "#111633"
        : "#fffefa"
      : journal
        ? "#112a26"
        : "#faf9f4",
    ink = journal ? "#fff8e7" : "#131318";
  const accent = journal ? "#e7c595" : hue;
  const hero = journal && photo && (cover || index % 3 === 0);
  card.background = paper;
  card.accent = accent;
  card.shade = hero ? 53 : 0;
  card.seriesColors = { ink, back: paper, accent };
  card.layout = "cover";
  function bar(
    x: number,
    y: number,
    width: number,
    height: number,
    color: string,
  ) {
    ctx.canvas.width = 4;
    ctx.canvas.height = 4;
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, 4, 4);
    (card.decorations ??= []).push({
      name: "구분선",
      x,
      y,
      width,
      height,
      src: ctx.canvas.toDataURL(),
      locked: true,
    });
  }
  const place = (
    role: string,
    x: number,
    y: number,
    width: number,
    size: number,
    h: number,
    color: string,
    align: "center" | "left" | "right" = "left",
  ) => {
    const t = card.texts.find((v) => v.role === role);
    if (!t) return 0;
    const title = role === "제목",
      body = role === "본문";
    Object.assign(t, {
      x,
      y,
      width,
      size,
      color,
      align,
      bold: false,
      fontFamily: title ? t.fontFamily : body ? sans : medium,
      tracking: title ? (journal ? -3 : -5) : body ? -1 : 1,
      leading: title ? 1.14 : body ? 1.43 : 1.2,
    });
    while (t.size > 16 && layoutText(ctx, t).height > h) t.size--;
    if (layoutText(ctx, t).height > h)
      throw Error("문구가 길어요. 다음 장으로 나눠 주세요.");
    return layoutText(ctx, t).height;
  };
  if (art) {
    card.shade = 0;
    if (journal) {
      const n = cover ? 0 : !photo ? 4 : 1 + ((index + 2) % 3);
      place("행사명", 112, 66, 636, 30, 70, accent);
      place("쪽수", 759, 66, 208, 30, 67, accent, "right");
      if (photo)
        card.frame =
          n === 1 || n === 2
            ? {
                x: 72,
                y: n === 1 ? 157 : 525,
                width: 936,
                height: 616,
                fit: false,
              }
            : {
                x: 0,
                y: n === 0 ? 595 : 0,
                width: 1080,
                height: n === 0 ? 755 : 930,
                fit: false,
              };
      const y = [398, 840, 215, 942, 580][n];
      const h = place(
        "제목",
        n === 2 ? 92 : 76,
        y,
        n === 2 ? 650 : 928,
        cover ? 140 : 108,
        n === 0 ? 237 : 156,
        ink,
        n === 2 ? "left" : "center",
      );
      const start = y + h + (cover ? 35 : 26);
      place(
        "본문",
        n === 2 ? 96 : 92,
        start,
        896,
        43,
        Math.min(184, 1229 - start),
        cover ? accent : ink,
        n === 2 ? "left" : "center",
      );
    } else {
      const odd = index % 2 === 1;
      if (photo)
        card.frame = {
          x: 37,
          y: odd ? 391 : 139,
          width: 1006,
          height: odd ? 562 : 557,
          fit: false,
        };
      const y = photo ? (odd ? 142 : 757) : 300;
      place("제목", 82, y, 916, 135, 185, ink);
      place(
        "본문",
        87,
        photo ? (odd ? 979 : 949) : 570,
        908,
        40,
        photo ? (odd ? 133 : 156) : 496,
        ink,
      );
      const labelHeight = place("행사명", 87, 1152, 502, 33, 77, ink);
      const label = card.texts.find((t) => t.role === "행사명");
      if (label) label.y += Math.floor((77 - labelHeight) / 2);
      place("쪽수", 605, 1169, 153, 33, 51, ink, "right");
    }
    graphic(card, journal ? "moon" : "ticket", index, art);
    return;
  }
  if (journal) {
    place("행사명", 67, 59, 739, 32, 74, ink);
    place("쪽수", 816, 59, 197, 32, 68, ink, "right");
    bar(67, 143, 946, 2, accent);
    if (hero || !photo) {
      if (hero)
        card.frame = { x: 0, y: 0, width: 1080, height: 1350, fit: false };
      const h = place(
        "제목",
        56,
        hero && !cover ? 690 : 505,
        968,
        hero && !cover ? 111 : 137,
        hero && !cover ? 222 : 325,
        ink,
        "center",
      );
      bar(485, (hero && !cover ? 733 : 548) + h, 110, 3, accent);
      place(
        "본문",
        76,
        (hero && !cover ? 782 : 597) + h,
        928,
        45,
        hero && !cover ? 210 : 298,
        ink,
        "center",
      );
    } else {
      if (index % 3 === 2) {
        place("제목", 66, 216, 948, 107, 138, ink);
        place("본문", 70, 388, 944, 42, 184, "#e2e8dd");
        card.frame = { x: 0, y: 624, width: 1080, height: 726, fit: false };
        return;
      }
      card.frame = { x: 65, y: 193, width: 950, height: 621, fit: false };
      place("제목", 66, 879, 948, 96, 122, ink);
      place("본문", 70, 1044, 944, 42, 183, "#e2e8dd");
    }
  } else {
    bar(0, 0, 1080, 22, ink);
    place("행사명", 56, 70, 680, 34, 85, ink);
    const [r, g, b] = [1, 3, 5].map((i) =>
      parseInt(accent.slice(i, i + 2), 16),
    );
    bar(769, 22, 251, 145, accent);
    place(
      "쪽수",
      778,
      68,
      233,
      48,
      79,
      r * 0.299 + g * 0.587 + b * 0.114 < 120 ? "#ffffff" : "#101014",
      "center",
    );
    bar(56, 167, 964, 4, ink);
    place("제목", 51, 213, 976, 127, 151, ink);
    if (photo && index % 2 === 0) {
      place("본문", 59, 408, 962, 44, 188, ink);
      card.frame = { x: 0, y: 638, width: 1080, height: 712, fit: false };
      bar(0, 611, 1080, 27, accent);
      return;
    }
    if (photo) {
      card.frame = { x: 0, y: 409, width: 1080, height: 563, fit: false };
      bar(0, 972, 1080, 28, accent);
    }
    place("본문", 59, photo ? 1056 : 470, 962, 44, photo ? 172 : 690, ink);
  }
}
