import { z } from "zod";
import type { PlacedText } from "@/types/canvas";
import type { FocusDocument } from "@/components/poster-focus-editor";

const id = z.string().min(1).max(128);
const px = z.number().finite();
const color = z.string().regex(/^#[0-9a-fA-F]{6}$/);
const selectedText = z
  .object({
    id,
    text: z.string().max(5000),
    color: z.string().max(80),
    x: px,
    y: px,
  })
  .strict();

export const textRequest = z
  .object({
    request: z.string().trim().min(1).max(500),
    layer: selectedText,
  })
  .strict();

const change = z
  .object({
    id,
    text: z
      .string()
      .max(5000)
      .refine((s) => s.trim().length > 0)
      .optional(),
    color: color.optional(),
    dx: px.optional(),
    dy: px.optional(),
  })
  .strict();

export const invalidReply =
  "선택한 글상자의 문구·색·위치만 바꿀 수 있어요. 다른 항목이 포함된 수정안은 적용하지 않았어요.";
export const staleSelection =
  "글상자나 선택이 바뀌었어요. 글상자를 다시 선택하고 요청해 주세요.";

export function checkedReply(reply: unknown, target: string) {
  const result = z
    .object({ changes: z.tuple([change]) })
    .strict()
    .safeParse(reply);
  if (!result.success || result.data.changes[0].id !== target)
    throw Error(invalidReply);
  return result.data.changes[0];
}

export function selectedLayer(doc: FocusDocument, ids: string[]) {
  if (!ids.length) throw Error("포스터에서 수정할 글상자 하나를 선택하세요.");
  if (ids.length !== 1)
    throw Error("여러 요소를 선택했어요. 글상자 하나만 선택하세요.");
  const matches = [...doc.texts, ...doc.images, ...doc.shapes].filter(
    (item) => item.id === ids[0],
  );
  if (!matches.length)
    throw Error("선택한 글상자가 삭제됐어요. 다른 글상자를 선택하세요.");
  if (matches.length !== 1 || !("text" in matches[0]))
    throw Error("그림이나 도형은 수정할 수 없어요. 글상자를 선택하세요.");
  const item = matches[0];
  if (item.locked)
    throw Error("잠긴 글상자예요. 레이어 목록에서 잠금을 풀어 주세요.");
  if (item.hidden) throw Error("숨긴 글상자예요. 먼저 표시해 주세요.");
  const b = doc.bounds;
  const scale = "pixelWidth" in b ? b.pixelWidth / b.width : 1;
  const layer = {
    id: item.id,
    text: item.text,
    color: item.fill,
    x: (item.x - b.x) * scale,
    y: (item.y - b.y) * scale,
  };
  return { item, layer, scale };
}

export function proposedText(
  doc: FocusDocument,
  ids: string[],
  reply: unknown,
) {
  const { item, layer, scale } = selectedLayer(doc, ids);
  const edit = checkedReply(reply, item.id);
  const next: PlacedText = {
    ...item,
    text: edit.text ?? item.text,
    fill: edit.color ?? item.fill,
    x: item.x + (edit.dx ?? 0) / scale,
    y: item.y + (edit.dy ?? 0) / scale,
  };
  if (
    next.text === item.text &&
    next.fill.toLowerCase() === item.fill.toLowerCase() &&
    next.x === item.x &&
    next.y === item.y
  )
    throw Error("바뀌는 내용이 없어요. 원하는 수정을 구체적으로 적어 주세요.");
  if (next.x !== item.x || next.y !== item.y || next.text !== item.text) {
    const ctx = document.createElement("canvas").getContext("2d")!;
    ctx.font =
      (next.bold ? "bold " : "") + next.fontSize + "px " + next.fontFamily;
    const lines = next.text.split("\n");
    const width = Math.max(
      ...lines.map(
        (l) => ctx.measureText(l).width + (next.letterSpacing ?? 0) * l.length,
      ),
    );
    const height = next.fontSize * (next.lineHeight ?? 1) * lines.length;
    const r = (next.rotation * Math.PI) / 180;
    const b = doc.bounds;
    for (const u of [0, width])
      for (const v of [0, height]) {
        const x = next.x + u * Math.cos(r) - v * Math.sin(r);
        const y = next.y + u * Math.sin(r) + v * Math.cos(r);
        if (
          x < b.x ||
          y < b.y ||
          x > b.x + b.width + 1 ||
          y > b.y + b.height + 1
        )
          throw Error(
            "글자가 작업판을 벗어나요. 이동 거리나 문구를 조정해 주세요.",
          );
      }
  }
  return {
    before: layer,
    next,
    after: {
      id: next.id,
      text: next.text,
      color: next.fill,
      x: layer.x + (edit.dx ?? 0),
      y: layer.y + (edit.dy ?? 0),
    },
  };
}
