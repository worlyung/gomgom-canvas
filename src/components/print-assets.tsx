import { useState } from "react";
import type { EventDesign } from "@/lib/event-kit";
import type { PlacedImage, PlacedText } from "@/types/canvas";

export function PrintAssets({
  design,
  board: b,
  panels,
  drag,
  insert,
}: {
  design: EventDesign;
  board: { x: number; y: number; width: number; height: number };
  panels: { x: number; y: number; w: number; h: number }[];
  drag: { current: ((x: number, y: number) => void) | null };
  insert: (item: PlacedImage | PlacedText) => Promise<void>;
}) {
  const k = design.identity;
  const [fill, setFill] = useState(k.ink),
    [error, setError] = useState("");
  const point = { x: b.x + b.width / 2, y: b.y + b.height / 2 };
  function draggable() {
    return {
      draggable: true,
      onDragStart: (e: React.DragEvent<HTMLButtonElement>) => {
        const el = e.currentTarget;
        e.dataTransfer.setData("application/x-event-design", "1");
        drag.current = (x, y) => {
          point.x = x;
          point.y = y;
          el.click();
        };
      },
      onDragEnd: () => {
        drag.current = null;
        point.x = b.x + b.width / 2;
        point.y = b.y + b.height / 2;
      },
    };
  }
  function target() {
    const x = (point.x - b.x) / b.width,
      y = (point.y - b.y) / b.height;
    const p = panels.find(
      (p) => x >= p.x && x <= p.x + p.w && y >= p.y && y <= p.y + p.h,
    );
    return p
      ? {
          x: b.x + p.x * b.width,
          y: b.y + p.y * b.height,
          width: p.w * b.width,
          height: p.h * b.height,
        }
      : b;
  }
  const place = (width: number, height: number) => {
    const b = target();
    return {
      x: Math.min(b.x + b.width - width, Math.max(b.x, point.x - width / 2)),
      y: Math.min(b.y + b.height - height, Math.max(b.y, point.y - height / 2)),
      rotation: 0,
      id: crypto.randomUUID(),
    };
  };
  async function add(item: PlacedImage | PlacedText) {
    try {
      setError("");
      await insert(item);
    } catch {
      setError("레이어를 추가하지 못했어요. 저장 공간을 확인하세요.");
    }
  }
  return (
    <details open className="my-2 text-xs">
      <summary className="cursor-pointer font-bold">
        포스터에서 가져오기
      </summary>
      <p className="py-1">
        {k.mood ||
          "그림과 문구를 작업판에 끌어 놓으세요. 클릭하면 중앙에 놓입니다."}
      </p>
      <div className="flex gap-1 overflow-auto py-1">
        {[{ name: "그림 전체", src: design.art }, ...design.assets].map(
          (a, j) => (
            <button
              {...draggable()}
              key={j}
              className="shrink-0 border rounded bg-white"
              title={a.name}
              onClick={(e) => {
                const img = e.currentTarget.querySelector("img")!;
                if (!img.naturalWidth) return;
                const b = target();
                const scale =
                  Math.min(
                    b.width / img.naturalWidth,
                    b.height / img.naturalHeight,
                  ) * 0.92;
                const width = img.naturalWidth * scale,
                  height = img.naturalHeight * scale;
                void add({
                  ...place(width, height),
                  width,
                  height,
                  src: a.src,
                  promptHint: a.name,
                });
              }}
            >
              <img
                draggable={false}
                className="size-12 object-contain"
                alt={a.name}
                src={a.src}
              />
            </button>
          ),
        )}
      </div>
      <div className="flex gap-1 items-center my-1">
        {[k.ink, k.gold].map((c, j) => (
          <button
            key={j}
            aria-label={j ? "강조색" : "바탕색"}
            aria-pressed={fill === c}
            className="size-6 rounded-full border aria-pressed:ring-2"
            style={{ backgroundColor: c }}
            onClick={() => setFill(c)}
          />
        ))}
        <span className="truncate ml-1">{k.font}</span>
      </div>
      {[k.title, k.date, k.venue, k.tagline, k.intro, k.story].map(
        (text, j) =>
          text && (
            <button
              {...draggable()}
              key={j}
              className="block truncate w-full text-left hover:bg-white py-1"
              title={text}
              onClick={() => {
                const b = target();
                const ctx = document.createElement("canvas").getContext("2d")!;
                ctx.font = (j === 0 ? "bold " : "") + "100px " + k.font;
                const lines = text.split("\n"),
                  w =
                    Math.max(1, ...lines.map((l) => ctx.measureText(l).width)) /
                    100;
                const fontSize = Math.min(
                  b.height * (j === 0 ? 0.27 : 0.12),
                  (b.width * 0.88) / w,
                  (b.height * 0.8) / lines.length,
                );
                void add({
                  ...place(w * fontSize, lines.length * fontSize),
                  text,
                  fontSize,
                  fill,
                  fontFamily: k.font,
                  bold: j === 0,
                });
              }}
            >
              ＋ {text}
            </button>
          ),
      )}
      {error && <p role="alert">{error}</p>}
    </details>
  );
}
