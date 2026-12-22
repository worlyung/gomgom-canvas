import {
  layoutText,
  type CardDeck,
  type NewsCard,
  type Artwork,
} from "./cardnews";

import { editorial } from "./card-editorial";
type RGB = number[];
const hex = (rgb: RGB) =>
  "#" + rgb.map((v) => Math.round(v).toString(16).padStart(2, "0")).join("");
const lum = ([r, g, b]: RGB) => r * 0.299 + g * 0.587 + b * 0.114;
const rgb = (color: string) =>
  [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16));
const mix = (a: RGB, b: RGB, t: number) =>
  a.map((v, i) => v * (1 - t) + b[i] * t);
export type CoverMode = "auto" | "poster" | "title";

// Measure the part of the image that will actually be visible on a 4:5 cover.
export function analyzeVisual(
  image: HTMLImageElement,
  ink: string,
  paper: string,
) {
  const canvas = document.createElement("canvas");
  canvas.width = 80;
  canvas.height = 100;
  const ctx = canvas.getContext("2d")!;
  const scale = Math.max(80 / image.width, 100 / image.height);
  ctx.drawImage(
    image,
    (80 - image.width * scale) / 2,
    0,
    image.width * scale,
    image.height * scale,
  );
  const pixels = ctx.getImageData(0, 0, 80, 100).data;
  const bins = new Map<number, { sum: RGB; weight: number }>();
  const zones: number[][] = [[], []];
  let white = 0,
    black = 0;
  for (let i = 0; i < pixels.length; i += 4) {
    const [r, g, b] = pixels.subarray(i, i + 3),
      c = [r, g, b],
      value = lum(c);
    const x = (i / 4) % 80,
      y = Math.floor(i / 320);
    if (y < 34 && x > 2 && x < 77) zones[+(x >= 40)].push(value);
    if (value > 239) white++;
    if (value < 34) black++;
    if (value < 48 || value > 236) continue;
    const key = (r >> 5) * 64 + (g >> 5) * 8 + (b >> 5);
    const bucket = bins.get(key) || { sum: [0, 0, 0], weight: 0 };
    const w = 1 + Math.pow((Math.max(...c) - Math.min(...c)) / 45, 2);
    bucket.weight += w;
    bucket.sum = bucket.sum.map((v, j) => v + c[j] * w);
    bins.set(key, bucket);
  }
  const swatches: RGB[] = [];
  for (const bin of [...bins.values()].sort((a, b) => b.weight - a.weight)) {
    const c = bin.sum.map((v) => v / bin.weight);
    if (swatches.every((p) => Math.hypot(...p.map((v, i) => v - c[i])) > 96))
      swatches.push(c);
    if (swatches.length === 4) break;
  }
  const stats = zones.map((z) => {
    const mean = z.reduce((a, b) => a + b, 0) / z.length;
    return {
      mean,
      sd: Math.sqrt(z.reduce((a, v) => a + (v - mean) ** 2, 0) / z.length),
    };
  });
  const right = stats[1].sd < stats[0].sd,
    quiet = stats[+right];
  const poster = quiet.sd > 31 || image.width / image.height > 1.15;
  const vivid =
    white > 1100 ||
    swatches.filter((c) => Math.max(...c) - Math.min(...c) > 145).length >= 3;
  const bright = swatches.find((c) => lum(c) > 138) || rgb(paper);
  const accent = vivid
    ? swatches[0] || bright
    : mix(bright, [255, 200, 111], 0.42);
  return {
    right,
    poster,
    vivid,
    light: quiet.mean > 150,
    accent: hex(accent),
    ink:
      vivid && black > 160
        ? "#151519"
        : hex(mix(rgb(ink), vivid ? [12, 12, 16] : [13, 24, 53], 0.49)),
    paper: vivid ? "#fffdf8" : hex(mix(rgb(paper), [255, 232, 192], 0.65)),
    font: vivid ? "터담 프리텐다드 볼드" : "터담 나눔명조",
    body: "터담 프리텐다드",
    colors: swatches.map(hex),
  };
}
type Visual = ReturnType<typeof analyzeVisual>;
function ornament(v: Visual, accent: string): Artwork {
  const c = document.createElement("canvas");
  c.width = 480;
  c.height = 120;
  const g = c.getContext("2d")!;
  if (v.vivid) {
    for (let i = 0; i < 4; i++) {
      g.fillStyle = i ? v.colors[i] || accent : accent;
      g.beginPath();
      g.moveTo(i * 110 + 52, 6);
      g.lineTo(i * 110 + 148, 6);
      g.lineTo(i * 110 + 96, 114);
      g.lineTo(i * 110, 114);
      g.fill();
    }
  } else {
    g.strokeStyle = g.fillStyle = accent;
    g.lineWidth = 4;
    for (let i = 0; i < 4; i++) {
      const y = 40 + i * 17;
      g.beginPath();
      g.moveTo(0, y);
      for (let j = 0; j < 3; j++)
        g.bezierCurveTo(
          j * 120 + 40,
          y - 66,
          j * 120 + 80,
          y + 66,
          j * 120 + 120,
          y,
        );
      g.stroke();
    }
    g.beginPath();
    g.arc(412, 60, 49, -Math.PI / 2, Math.PI / 2);
    g.arc(
      393,
      60,
      Math.hypot(49, 19),
      Math.atan2(49, 19),
      -Math.atan2(49, 19),
      true,
    );
    g.fill();
  }
  return {
    name: "행사 장식",
    src: c.toDataURL(),
    x: 623,
    y: 53,
    width: 162,
    height: 41,
    locked: true,
  };
}
export function applyVisual(
  deck: CardDeck,
  v: Visual,
  mode: CoverMode,
  accent: string,
  poster: string,
  layout: string,
  center: boolean,
  manual: boolean[],
  part?: Artwork | null,
  ticket = false,
) {
  const ctx = document.createElement("canvas").getContext("2d")!;
  const onPoster = mode === "poster" || (mode === "auto" && v.poster);
  const cache = new Map<string, Artwork>();
  deck.cards.forEach((card: NewsCard, i) => {
    const theme = card.seriesColors!;
    const cover = card.purpose === "표지";
    if (!cover && manual[i]) {
      // The preset owns the header. Reserve the lower margin for the extracted mark.
      if (part) {
        const scale = Math.min(1, 88 / part.height);
        card.decorations = [
          {
            ...part,
            x: 68,
            y: 1240,
            width: Math.max(1, part.width * scale),
            height: part.height * scale,
          },
        ];
      }
      return;
    }
    const reverse = !cover && (i % 4 === 2 || i % 4 === 3);
    const bg = reverse ? theme.ink : theme.back,
      fg = reverse ? theme.back : theme.ink;
    const bright = lum(rgb(bg)) > 145;
    const a = bright
      ? lum(rgb(accent)) > 175
        ? hex(mix(rgb(accent), rgb(fg), 0.44))
        : accent
      : lum(rgb(accent)) < 110
        ? hex(mix(rgb(accent), rgb(fg), 0.45))
        : accent;
    card.background = bg;
    card.accent = a;
    card.layout = "cover";
    card.shade = 0;
    const text = card.texts;
    function place(
      role: string,
      x: number,
      y: number,
      width: number,
      size: number,
      h: number,
      color = fg,
      align: "left" | "right" | "center" = "left",
    ) {
      const t = text.find((t) => t.role === role)!;
      Object.assign(t, { x, y, width, size, color, align });
      if (role === "본문") t.fontFamily = v.body;
      while (t.size > 16 && layoutText(ctx, t).height > h) t.size--;
      if (layoutText(ctx, t).height > h)
        throw Error(i + 1 + "장 문구를 나눠 주세요.");
    }
    card.texts = text.filter((t) =>
      ["행사명", "쪽수", "제목", "본문"].includes(t.role),
    );
    if (cover) {
      card.photo = poster;
      card.typeOnly = false;
      card.focalY = 0;
      card.frame = { x: 0, y: 0, width: 1080, height: 1350, fit: onPoster };
      if (onPoster) {
        card.background = v.vivid ? "#ffffff" : bg;
        card.texts = [];
        return;
      }
      const side = v.right ? "right" : "left",
        x = v.right ? 550 : 60;
      const color = v.light ? "#101724" : "#fff5de";
      card.texts = text.filter((t) => t.role === "제목" || t.role === "본문");
      place("제목", x, 83, 470, 125, 268, color, side);
      const title = text.find((t) => t.role === "제목")!;
      place(
        "본문",
        x,
        title.y + layoutText(ctx, title).height + 20,
        470,
        37,
        108,
        color,
        side,
      );
      return;
    }
    if (!cache.has(a)) cache.set(a, ornament(v, a));
    card.decorations = part === null ? [] : [{ ...(part || cache.get(a)!) }];
    place("행사명", 64, 55, 535, 32, 85);
    place("쪽수", 830, 55, 186, 30, 70, fg, "right");
    const align = center ? "center" : "left";
    // Carry the poster palette through the series without cropping the source art.
    const swatch = v.colors[(i - 1) % Math.max(v.colors.length, 1)];
    const hue = accent === v.accent && v.vivid && swatch ? swatch : accent;
    if ((ticket || v.vivid) && part === null && layout === "split" && !center) {
      editorial(
        card,
        "venue",
        hue,
        i,
        ticket ? [hue, ...v.colors.filter((c) => c !== hue)] : undefined,
      );
      return;
    }
    const luminance = (c: string) =>
      rgb(c)
        .map((n) => n / 255)
        .map((n) => (n <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4))
        .reduce((sum, n, k) => sum + n * [0.2126, 0.7152, 0.0722][k], 0.05);
    const contrast = (c: string) =>
      Math.max(luminance(bg) / luminance(c), luminance(c) / luminance(bg));
    let titleInk = fg;
    if (part === null && layout !== "full") {
      for (let step = 0; step <= 10; step++) {
        const candidate = hex(mix(rgb(hue), rgb(fg), step / 10));
        if (contrast(candidate) >= 3.5) {
          titleInk = candidate;
          break;
        }
      }
    }
    const title = (y: number, h: number) =>
      place("제목", 64, y, 952, 111, h, titleInk, align);
    const body = (y: number, h: number) =>
      place("본문", 67, y, 946, 46, h, fg, align);
    if (!card.photo || layout === "type") {
      card.typeOnly = true;
      title(301, 397);
      body(737, 472);
      if (part) Object.assign(card.decorations[0], { x: 65, y: 154 });
      else if (card.decorations.length)
        Object.assign(card.decorations[0], {
          x: 65,
          y: 181,
          width: 260,
          height: 65,
        });
    } else if (layout === "full") {
      card.frame = { x: 0, y: 0, width: 1080, height: 1350, fit: false };
      card.shade = 60;
      title(662, 300);
      body(989, 236);
      for (const t of card.texts) t.color = "#ffffff";
    } else if (i % 4 === 2) {
      title(190, 176);
      body(1025, 195);
      card.frame = { x: 0, y: 393, width: 1080, height: 579, fit: false };
    } else if (i % 4 === 3) {
      title(192, 182);
      body(401, 197);
      card.frame = { x: 64, y: 631, width: 952, height: 651, fit: false };
    } else {
      card.frame =
        i % 4 === 1
          ? { x: 64, y: 162, width: 952, height: 630, fit: false }
          : { x: 0, y: 152, width: 1080, height: 650, fit: false };
      title(850, 161);
      body(1035, 190);
    }
  });
  return deck;
}
