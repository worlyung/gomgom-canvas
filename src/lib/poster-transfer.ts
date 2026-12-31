import { z } from "zod";
import { saveBoard } from "@/lib/board-sync";
import { ensureLocalFont, localFontValue } from "@/lib/local-fonts";
import type {
  Artboard,
  PlacedText,
  PlacedImage,
  PosterSheet,
} from "@/types/canvas";

const coordinate = z.number().finite().min(-32768).max(32768);
const size = z.number().positive().max(32768);
const color = z.string().regex(/^#[0-9a-f]{6}$/i);
const name = z.string().trim().min(1).max(100);
const locked = z.boolean();
const poster = z
  .object({
    name,
    width: size.int().max(8192),
    height: size.int().max(8192),
    layers: z
      .array(
        z.discriminatedUnion("type", [
          z
            .object({ type: z.literal("background"), color, name, locked })
            .strict(),
          z
            .object({
              type: z.literal("image"),
              name,
              locked,
              src: z
                .string()
                .max(34_000_000)
                .regex(/^data:image\/png;base64,[A-Za-z0-9+/]+=*$/),
              x: coordinate,
              y: coordinate,
              width: size,
              height: size,
            })
            .strict(),
          z
            .object({
              type: z.literal("text"),
              text: z.string().min(1).max(4000),
              font: z
                .string()
                .min(1)
                .max(80)
                .regex(/^[\p{L}\p{N}_ .()-]+$/u),
              x: coordinate,
              y: coordinate,
              size: size.max(4096),
              color,
              align: z.number().int().min(-1).max(1),
              weight: size.max(1000),
              lineHeight: size.min(0.5).max(5),
              spacing: coordinate.min(-50).max(200),
              locked,
            })
            .strict(),
        ]),
      )
      .min(2)
      .max(100),
  })
  .strict();

declare global {
  interface Window {
    turdamReceivePoster?: (data: unknown) => Promise<
      | { error: string }
      | {
          boardId: string;
          name: string;
          textCount: number;
          imageCount: number;
        }
    >;
  }
}

export function posterWindow() {
  return typeof window === "undefined"
    ? null
    : new URLSearchParams(location.search).get("turdamPoster");
}

// 작업대 uses the optical bounds at 100px, the first alphabetic baseline and
// tracking in hundredths of an em. Konva places a box at its top left.
async function placeText(
  t: Extract<z.infer<typeof poster>["layers"][number], { type: "text" }>,
  ctx: CanvasRenderingContext2D,
) {
  const fontFamily = localFontValue(t.font);
  await ensureLocalFont(t.font, true);
  ctx.font = t.weight + " 100px " + fontFamily;
  ctx.letterSpacing = t.spacing + "px";
  ctx.textBaseline = "alphabetic";
  const metrics = ctx.measureText(t.text.split("\n")[0]);
  const left = metrics.actualBoundingBoxLeft,
    right = metrics.actualBoundingBoxRight;
  const x = t.x + ((left - right - t.align * (left + right)) * t.size) / 200;
  ctx.font = t.weight + " " + t.size + "px " + fontFamily;
  ctx.textBaseline = "middle";
  const middle = ctx.measureText("M");
  const y = t.y - (t.size * t.lineHeight) / 2 + middle.alphabeticBaseline;
  return {
    text: t.text,
    x,
    y,
    fontFamily,
    fontSize: t.size,
    fill: t.color,
    bold: t.weight >= 600,
    fontWeight: t.weight,
    lineHeight: t.lineHeight,
    letterSpacing: (t.spacing * t.size) / 100,
    align: (["left", "center", "right"] as const)[t.align + 1],
  };
}

export async function receivePoster(
  input: unknown,
  myName: string,
  frame: (artboard: Artboard) => { x: number; y: number; scale: number },
) {
  const parsed = poster.safeParse(input);
  if (!parsed.success) throw new Error("포스터의 층과 좌표 형식을 확인하세요.");
  const { name, width, height, layers } = parsed.data;
  const images: PlacedImage[] = [],
    texts: PlacedText[] = [];
  const sheet: PosterSheet = {
    id: crypto.randomUUID(),
    x: 0,
    y: 0,
    width,
    height,
    pixelWidth: width,
    formatName: name,
  };
  const artboard: Artboard = {
    x: 0,
    y: 0,
    width,
    height,
    widthMm: (width * 25.4) / 100,
    heightMm: (height * 25.4) / 100,
    dpi: 100,
    name,
  };
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 1;
  const ctx = canvas.getContext("2d")!;
  for (const [z, t] of layers.entries()) {
    const base = {
      id: crypto.randomUUID(),
      z,
      rotation: 0,
      locked: t.locked,
      posterSheet: sheet,
    };
    if (t.type === "text") {
      texts.push({ ...base, ...(await placeText(t, ctx)) });
    } else if (t.type === "background") {
      ctx.fillStyle = t.color;
      ctx.fillRect(0, 0, 1, 1);
      images.push({
        ...base,
        x: 0,
        y: 0,
        width,
        height,
        src: canvas.toDataURL(),
        promptHint: t.name,
      });
    } else {
      const img = new Image();
      img.src = t.src;
      try {
        await img.decode();
      } catch {
        throw new Error("그림을 열 수 없어요. " + t.name);
      }
      images.push({
        ...base,
        x: t.x,
        y: t.y,
        width: t.width,
        height: t.height,
        src: t.src,
        promptHint: t.name,
      });
    }
  }
  // A sender can never supply the destination ID or replace another board.
  const boardId = "p" + crypto.randomUUID();
  await saveBoard({
    boardId,
    name,
    myName,
    images,
    texts,
    notes: [],
    shapes: [],
    artboard,
    viewport: frame(artboard),
  });
  return { boardId, name, imageCount: images.length, textCount: texts.length };
}
