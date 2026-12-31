"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Stage, Layer, Rect, Image as KImage } from "react-konva";
import type Konva from "konva";
import useImage from "use-image";
import { posterSvgLayer } from "@/lib/poster-svg";
import { EventKitTools } from "./event-kit-tools";
import { usePosterTextEdit } from "./poster-text-edit";
import { openPrintStudio, type EventDesign } from "@/lib/event-kit";
import { flushSync } from "react-dom";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { CanvasText } from "@/components/canvas/CanvasText";
import { CanvasShape } from "@/components/canvas/CanvasShape";
import { TextToolbar, FONT_CHOICES } from "@/components/text-toolbar";
import { ensureLocalFont, familyFromValue } from "@/lib/local-fonts";
import { ArrowUp, ArrowDown, Trash2, ImagePlus } from "lucide-react";
import type {
  PosterSheet,
  PlacedImage,
  PlacedText,
  PlacedShape,
} from "@/types/canvas";

export interface FocusDocument {
  bounds: { x: number; y: number; width: number; height: number } | PosterSheet;
  images: PlacedImage[];
  texts: PlacedText[];
  shapes: PlacedShape[];
}

function FocusImage({
  item,
  selected,
  select,
  change,
}: {
  item: PlacedImage;
  selected: boolean;
  select: (extend?: boolean) => void;
  change: (patch: Partial<PlacedImage>) => void;
}) {
  const [image] = useImage(item.src, "anonymous");
  // A transparent corner of one object must not intercept a drag on another.
  const mask = useMemo(() => {
    if (!image || !item.posterSheet || item.cropX !== undefined) return;
    const c = document.createElement("canvas");
    const ratio = Math.min(1, 768 / Math.max(image.width, image.height));
    c.width = Math.max(1, Math.round(image.width * ratio));
    c.height = Math.max(1, Math.round(image.height * ratio));
    const ctx = c.getContext("2d")!;
    ctx.drawImage(image, 0, 0, c.width, c.height);
    const pixels = ctx.getImageData(0, 0, c.width, c.height);
    for (let i = 3; i < pixels.data.length; i += 4)
      pixels.data[i] = pixels.data[i] > 5 ? 255 : 0;
    ctx.putImageData(pixels, 0, 0);
    return c;
  }, [image, item.posterSheet, item.cropX]);
  return (
    <KImage
      id={item.id}
      image={image}
      hitFunc={
        mask
          ? (ctx, node) => {
              const m = mask.getContext("2d")!;
              m.globalCompositeOperation = "source-in";
              m.fillStyle = node.colorKey;
              m.fillRect(0, 0, mask.width, mask.height);
              ctx.drawImage(mask, 0, 0, item.width, item.height);
            }
          : undefined
      }
      x={item.x}
      y={item.y}
      width={item.width}
      height={item.height}
      rotation={item.rotation}
      opacity={item.opacity ?? 1}
      crop={
        item.cropX !== undefined && image
          ? {
              x: (item.cropX || 0) * image.naturalWidth,
              y: (item.cropY || 0) * image.naturalHeight,
              width: (item.cropWidth || 1) * image.naturalWidth,
              height: (item.cropHeight || 1) * image.naturalHeight,
            }
          : undefined
      }
      stroke={selected ? "#3b82f6" : undefined}
      strokeWidth={selected ? 2 : 0}
      draggable={!item.locked}
      onClick={(e) => select(e.evt.ctrlKey || e.evt.metaKey || e.evt.shiftKey)}
      onTap={() => select()}
      onDragStart={() => select()}
      onDragEnd={(e) => change({ x: e.target.x(), y: e.target.y() })}
    />
  );
}

export function PosterFocusEditor({
  initial,
  onKit,
  siblings,
  onComposite,
  onSave,
  onFinish,
}: {
  initial: FocusDocument;
  onKit?: (design: EventDesign) => void;
  siblings?: PosterSheet[];
  onComposite: (src: string) => Promise<void>;
  onSave?: (doc: FocusDocument) => Promise<boolean>;
  onFinish: (result: FocusDocument, nextSheet?: string) => void;
}) {
  const [doc, setDoc] = useState(initial);
  const [saved, setSaved] = useState<FocusDocument | null>(null);
  const [selection, setSelection] = useState<string[]>([]);
  const selected = selection.length === 1 ? selection[0] : "";
  function setSelected(id: string, extend = false) {
    setSelection((prev) => {
      if (!id) return prev.length ? [] : prev;
      if (extend)
        return prev.includes(id) ? prev.filter((v) => v !== id) : [...prev, id];
      return prev.length === 1 && prev[0] === id ? prev : [id];
    });
  }
  const [size, setSize] = useState({ width: 800, height: 700 });
  const [zoom, setZoom] = useState(1);
  const [history, setHistory] = useState<FocusDocument[]>([]);
  const [message, setMessage] = useState("");
  const [container, setContainer] = useState<HTMLElement | null>(null);
  const stage = useRef<Konva.Stage>(null);
  const b = doc.bounds;
  const sheet = "pixelWidth" in b ? b : undefined;
  const [busy, setBusy] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const scale =
    Math.min((size.width - 64) / b.width, (size.height - 64) / b.height) * zoom;
  const offset = {
    x: (size.width - b.width * scale) / 2 - b.x * scale,
    y: (size.height - b.height * scale) / 2 - b.y * scale,
  };
  useEffect(() => {
    const el = container;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) =>
      setSize({
        width: entry.contentRect.width,
        height: entry.contentRect.height,
      }),
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [container]);
  useEffect(() => {
    const redraw = () => {
      stage.current?.find(".canvas-text").forEach((n) => {
        const t = n as Konva.Text;
        t.text(t.text());
      });
      stage.current?.batchDraw();
    };
    doc.texts.forEach((t) => {
      const f = familyFromValue(t.fontFamily);
      if (f) ensureLocalFont(f, !!t.fontWeight).then(redraw);
    });
    document.fonts.addEventListener("loadingdone", redraw);
    document.addEventListener("gomgom-font-loaded", redraw);
    return () => {
      document.fonts.removeEventListener("loadingdone", redraw);
      document.removeEventListener("gomgom-font-loaded", redraw);
    };
  }, [doc.texts]);
  const change = (next: FocusDocument) => {
    setHistory((h) => [...h.slice(-49), doc]);
    setDoc(next);
  };
  const { controls, preview, reviewing, waiting } = usePosterTextEdit(
    doc,
    selection,
    change,
    busy,
  );
  const updateText = (id: string, patch: Partial<PlacedText>) =>
    change({
      ...doc,
      texts: doc.texts.map((t) => (t.id === id ? { ...t, ...patch } : t)),
    });
  const updateShape = (id: string, patch: Partial<PlacedShape>) =>
    change({
      ...doc,
      shapes: doc.shapes.map((t) => (t.id === id ? { ...t, ...patch } : t)),
    });
  const updateImage = (id: string, patch: Partial<PlacedImage>) =>
    change({
      ...doc,
      images: doc.images.map((t) => (t.id === id ? { ...t, ...patch } : t)),
    });
  const entries = [
    ...doc.images.map((item) => ({ kind: "image" as const, item })),
    ...doc.shapes.map((item) => ({ kind: "shape" as const, item })),
    ...doc.texts.map((item) => ({ kind: "text" as const, item })),
  ].sort((a, c) => (a.item.z ?? 0) - (c.item.z ?? 0));
  const text = doc.texts.find((t) => t.id === selected);
  const image = doc.images.find((t) => t.id === selected);
  const index = entries.findIndex((e) => e.item.id === selected);
  const active = entries[index]?.item;
  function shift(delta: number) {
    const other = entries[index + delta]?.item;
    if (!other || !active || active.locked) return;
    const ids = entries.map((e) => e.item.id);
    [ids[index], ids[index + delta]] = [ids[index + delta], ids[index]];
    const first = Math.max(0, ...entries.map((e) => e.item.z ?? 0)) + 1;
    const reorder = <T extends { id: string }>(i: T) => ({
      ...i,
      z: first + ids.indexOf(i.id),
    });
    change({
      ...doc,
      images: doc.images.map(reorder),
      texts: doc.texts.map(reorder),
      shapes: doc.shapes.map(reorder),
    });
  }
  function remove() {
    if (!active || active.locked) return;
    const keep = (i: { id: string }) => i.id !== selected;
    change({
      ...doc,
      images: doc.images.filter(keep),
      texts: doc.texts.filter(keep),
      shapes: doc.shapes.filter(keep),
    });
    setSelected("");
  }
  async function add(
    file: File,
    x = b.x + b.width / 2,
    y = b.y + b.height / 2,
  ) {
    if (busy) return;
    const svg = file.type === "image/svg+xml" || /\.svg$/i.test(file.name);
    if (
      (!svg && !/^image\/(png|jpeg|webp)$/.test(file.type)) ||
      file.size > 20 * 1024 * 1024
    ) {
      setMessage("20MB 이하 PNG, JPG, WebP, SVG를 선택하세요.");
      return;
    }
    setBusy(true);
    try {
      const src = svg
        ? await posterSvgLayer(
            file,
            (sheet?.pixelWidth ?? b.width) * Math.max(1, b.height / b.width),
          )
        : await new Promise<string>((ok, fail) => {
            const reader = new FileReader();
            reader.onload = () => ok(String(reader.result));
            reader.onerror = fail;
            reader.readAsDataURL(file);
          });
      const img = new window.Image();
      img.src = src;
      await img.decode();
      const ratio = 0.55 * Math.min(b.width / img.width, b.height / img.height);
      const width = img.width * ratio,
        height = img.height * ratio,
        id = "img-" + crypto.randomUUID();
      change({
        ...doc,
        images: [
          ...doc.images,
          {
            id,
            posterSheet: sheet,
            src,
            width,
            height,
            x: Math.max(b.x, Math.min(b.x + b.width - width, x - width / 2)),
            y: Math.max(b.y, Math.min(b.y + b.height - height, y - height / 2)),
            rotation: 0,
            z: Math.max(0, ...entries.map((e) => e.item.z ?? 0)) + 1,
            promptHint: file.name,
          },
        ],
      });
      setSelected(id);
      setMessage(svg ? "SVG를 투명 PNG 레이어로 추가했어요." : "");
    } catch (e) {
      setMessage(
        svg && e instanceof Error ? e.message : "그림을 열 수 없어요.",
      );
    } finally {
      setBusy(false);
    }
  }
  function snapshot(art = false) {
    const node = stage.current;
    if (!node) throw Error("포스터를 여는 중이에요.");
    flushSync(() => setSelected(""));
    const pos = node.position(),
      zoom = node.scale();
    const labels = art
      ? node.find(".canvas-text").filter((n) => n.visible())
      : [];
    try {
      if (node.find("Image").some((n) => !(n as Konva.Image).image()))
        throw Error("그림을 불러온 뒤 다시 시도하세요.");
      labels.forEach((n) => n.hide());
      node.position({ x: -b.x, y: -b.y });
      node.scale({ x: 1, y: 1 });
      return node.toDataURL({
        x: 0,
        y: 0,
        width: b.width,
        height: b.height,
        pixelRatio: Math.min(
          (sheet?.pixelWidth || b.width) / b.width,
          (art ? 2400 : 900) / Math.max(b.width, b.height),
        ),
      });
    } finally {
      labels.forEach((n) => n.show());
      node.position(pos);
      node.scale(zoom);
      node.batchDraw();
    }
  }
  async function output(composite: boolean) {
    if (busy) return;
    setBusy(true);
    const keep = selected;
    setSelected("");
    try {
      await document.fonts.ready;
      await Promise.all(
        doc.images
          .filter((i) => !i.hidden)
          .map(async (i) => {
            const img = new window.Image();
            img.crossOrigin = "anonymous";
            img.src = i.src;
            await img.decode();
          }),
      );
      await new Promise((r) => setTimeout(r, 100));
      if (!stage.current) return;
      const node = stage.current;
      const oldPosition = node.position(),
        oldScale = node.scale();
      let url: string;
      try {
        node.position({ x: -b.x, y: -b.y });
        node.scale({ x: 1, y: 1 });
        url = node.toDataURL({
          x: 0,
          y: 0,
          width: Math.round(b.width),
          height: Math.round(b.height),
          pixelRatio: sheet ? sheet.pixelWidth / b.width : 1,
        });
      } finally {
        node.position(oldPosition);
        node.scale(oldScale);
        node.batchDraw();
      }
      if (composite) {
        await onComposite(url);
        onFinish(doc);
        return;
      }
      const a = document.createElement("a");
      a.href = url;
      a.download = (sheet?.formatName || "포스터-편집") + ".png";
      a.click();
      setMessage("포스터 PNG를 저장했습니다.");
    } catch {
      setMessage(
        "이미지를 저장하지 못했습니다. 원본 이미지 접근 권한을 확인해 주세요.",
      );
    } finally {
      setSelected(keep);
      setBusy(false);
    }
  }
  function toggle(id: string, flag: "hidden" | "locked") {
    const item = entries.find((e) => e.item.id === id)?.item;
    if (!item) return;
    change({
      ...doc,
      images: doc.images.map((t) =>
        t.id === id ? { ...t, [flag]: !item[flag] } : t,
      ),
      texts: doc.texts.map((t) =>
        t.id === id ? { ...t, [flag]: !item[flag] } : t,
      ),
      shapes: doc.shapes.map((t) =>
        t.id === id ? { ...t, [flag]: !item[flag] } : t,
      ),
    });
  }
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !busy) onFinish(doc);
      }}
    >
      <DialogContent
        className="poster-focus-dialog"
        data-turdam-review={reviewing ? "true" : undefined}
        onInteractOutside={(e) => e.preventDefault()}
        onDragOver={(e) => {
          e.preventDefault();
          e.stopPropagation();
        }}
        onDrop={(e) => {
          e.preventDefault();
          e.stopPropagation();
          if (reviewing) return;
          const f = e.dataTransfer.files[0];
          const rect = container?.getBoundingClientRect();
          if (f && rect)
            void add(
              f,
              (e.clientX - rect.left - offset.x) / scale,
              (e.clientY - rect.top - offset.y) / scale,
            );
        }}
        onKeyDown={(e) => e.stopPropagation()}
      >
        <header className="flex flex-wrap items-center gap-3 border-b px-5 py-3 pr-14">
          <div className="mr-auto">
            <DialogTitle className="max-w-[44vw] truncate">
              포스터 집중 편집
              {onSave && sheet?.formatName ? " · " + sheet.formatName : ""}
            </DialogTitle>
            <DialogDescription>
              글자와 요소를 직접 수정하세요. 돌아가면 전체 캔버스에 반영됩니다.
            </DialogDescription>
          </div>
          <Button
            variant="outline"
            disabled={busy || reviewing || !history.length}
            onClick={() => {
              setDoc(history[history.length - 1]);
              setHistory((h) => h.slice(0, -1));
            }}
          >
            되돌리기
          </Button>
          {onSave && (
            <Button
              variant="outline"
              disabled={busy || reviewing || waiting || saved === doc}
              onClick={async () => {
                setBusy(true);
                try {
                  if (await onSave(doc)) setSaved(doc);
                } finally {
                  setBusy(false);
                }
              }}
            >
              {saved === doc ? "저장 완료" : "작업판 저장"}
            </Button>
          )}
          <Button
            disabled={busy || reviewing}
            onClick={() => void output(true)}
          >
            새 이미지로 추가
          </Button>
          <Button
            variant="outline"
            disabled={busy || reviewing}
            onClick={() => onFinish(doc)}
          >
            전체 캔버스로 돌아가기
          </Button>
        </header>
        <div className="poster-focus-body">
          <section
            className="relative min-h-0 min-w-0 bg-muted/40"
            ref={setContainer}
            aria-label="집중 편집 작업 영역"
          >
            <Stage
              listening={!reviewing}
              ref={stage}
              width={size.width}
              height={size.height}
              x={offset.x}
              y={offset.y}
              scaleX={scale}
              scaleY={scale}
              onMouseDown={(e) => {
                if (!reviewing && e.target === e.target.getStage())
                  setSelected("");
              }}
            >
              <Layer>
                <Rect
                  x={b.x}
                  y={b.y}
                  width={b.width}
                  height={b.height}
                  fill="white"
                  listening={false}
                />
                {entries.map(({ kind, item }) =>
                  item.hidden ? null : kind === "text" ? (
                    <CanvasText
                      key={item.id}
                      item={
                        preview?.id === item.id ? preview : (item as PlacedText)
                      }
                      isSelected={!reviewing && selection.includes(item.id)}
                      onSelect={setSelected}
                      onChange={updateText}
                      onDragStart={() => {}}
                      onDragEnd={() => {}}
                    />
                  ) : kind === "shape" ? (
                    <CanvasShape
                      key={item.id}
                      item={item as PlacedShape}
                      isSelected={!reviewing && selection.includes(item.id)}
                      onSelect={setSelected}
                      onChange={updateShape}
                      onDragStart={() => {}}
                      onDragEnd={() => {}}
                    />
                  ) : (
                    <FocusImage
                      key={item.id}
                      item={item as PlacedImage}
                      selected={!reviewing && selection.includes(item.id)}
                      select={(extend) => setSelected(item.id, extend)}
                      change={(patch) => updateImage(item.id, patch)}
                    />
                  ),
                )}
              </Layer>
            </Stage>
            {reviewing && (
              <span className="absolute left-4 top-4 rounded-lg border bg-background px-3 py-1.5 text-sm font-medium">
                {preview ? "수정안 미리보기" : "원본 보기 중"}
              </span>
            )}
            <div className="absolute bottom-4 left-4 flex items-center gap-2 rounded-xl border bg-background p-2">
              <Button
                size="sm"
                variant="outline"
                onClick={() => setZoom((z) => Math.max(0.25, z / 1.2))}
              >
                축소
              </Button>
              <span className="text-xs">{Math.round(scale * 100)}%</span>
              <Button
                size="sm"
                variant="outline"
                onClick={() => setZoom((z) => Math.min(4, z * 1.2))}
              >
                확대
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setZoom(1)}>
                화면에 맞춤
              </Button>
            </div>
          </section>
          <aside
            className={`min-h-0 overflow-y-auto border-l bg-background p-4 space-y-4 ${reviewing ? "[&>:not(:first-child)]:hidden" : ""}`}
            aria-label="포스터 편집 설정"
          >
            {controls}
            {sheet?.collectionId && (
              <select
                aria-label="홍보물 전환"
                className="w-full border rounded-md bg-background p-2"
                disabled={busy}
                value={sheet.id}
                onChange={(e) => onFinish(doc, e.target.value)}
              >
                {siblings?.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.formatName}
                  </option>
                ))}
              </select>
            )}
            {sheet && (
              <EventKitTools
                doc={doc}
                change={change}
                snapshot={snapshot}
                create={
                  onKit && !sheet.collectionId
                    ? async (k, dest) => {
                        const art = snapshot(true);
                        const assets = doc.images
                          .filter((i) => !i.hidden && i.opacity !== 0)
                          .map((i, j) => {
                            const n = stage.current?.findOne(
                              (n: Konva.Node) => n.id() === i.id,
                            ) as Konva.Image;
                            const img = n?.image() as HTMLImageElement;
                            if (!img) throw Error("레이어를 다시 확인하세요.");
                            const c = document.createElement("canvas"),
                              w = (i.cropWidth || 1) * img.naturalWidth,
                              h = (i.cropHeight || 1) * img.naturalHeight,
                              r = Math.min(1, 2048 / Math.max(w, h));
                            c.width = Math.max(1, Math.round(w * r));
                            c.height = Math.max(1, Math.round(h * r));
                            c.getContext("2d")!.drawImage(
                              img,
                              (i.cropX || 0) * img.naturalWidth,
                              (i.cropY || 0) * img.naturalHeight,
                              w,
                              h,
                              0,
                              0,
                              c.width,
                              c.height,
                            );
                            return {
                              name: (i.promptHint || "그림 " + (j + 1)).slice(
                                0,
                                80,
                              ),
                              src: c.toDataURL(),
                            };
                          });
                        if (!assets.length && !doc.shapes.length)
                          throw Error("사용할 그림 레이어를 표시하세요.");
                        const design = { art, identity: k, assets };
                        const bounds = { ...sheet, identity: k };
                        const next = {
                          ...doc,
                          bounds,
                          images: doc.images.map((i) => ({
                            ...i,
                            posterSheet: bounds,
                          })),
                          texts: doc.texts.map((t) => ({
                            ...t,
                            posterSheet: bounds,
                          })),
                        };
                        if (dest === "cards") {
                          onFinish(next);
                          onKit(design);
                        } else {
                          change(next);
                          await openPrintStudio(dest, design);
                        }
                      }
                    : undefined
                }
                busy={busy || reviewing || waiting}
                setBusy={setBusy}
              />
            )}
            <input
              ref={fileInput}
              hidden
              type="file"
              aria-label="그림 레이어 파일"
              accept="image/png,image/webp,image/jpeg,image/svg+xml,.svg"
              onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = "";
                if (f) void add(f);
              }}
            />
            <div className="flex gap-2">
              <Button
                disabled={busy}
                className="w-full"
                variant="outline"
                onClick={() => fileInput.current?.click()}
                title="PNG · JPG · WebP · SVG 파일 추가"
              >
                <ImagePlus size={16} />
                그림 추가
              </Button>
              <Button
                className="w-full"
                onClick={() => {
                  const id = crypto.randomUUID();
                  const fontSize = Math.max(8, Math.round(b.width * 0.06));
                  let y = b.y + b.height * 0.1;
                  for (const line of (sheet ? [...doc.texts] : [])
                    .filter((t) => !t.hidden)
                    .sort((a, c) => a.y - c.y)) {
                    const end =
                      line.y +
                      line.fontSize * 1.35 * line.text.split("\n").length;
                    if (y + fontSize * 1.4 > line.y && y < end)
                      y = end + fontSize * 0.35;
                  }
                  change({
                    ...doc,
                    texts: [
                      ...doc.texts,
                      {
                        id,
                        posterSheet: sheet,
                        text: "제목을 입력하세요",
                        x: b.x + b.width * 0.1,
                        y: Math.min(y, b.y + b.height - fontSize * 1.4),
                        fontSize: sheet ? fontSize : Math.max(24, fontSize),
                        fontFamily: FONT_CHOICES[0].value,
                        fill: "#111111",
                        rotation: 0,
                        z:
                          Math.max(0, ...entries.map((e) => e.item.z ?? 0)) + 1,
                      },
                    ],
                  });
                  setSelected(id);
                }}
              >
                글자 추가
              </Button>
            </div>
            {active && (
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  aria-label="앞으로"
                  title="앞으로"
                  disabled={
                    busy || active.locked || index === entries.length - 1
                  }
                  onClick={() => shift(1)}
                >
                  <ArrowUp size={16} />
                </Button>
                <Button
                  variant="outline"
                  aria-label="뒤로"
                  title="뒤로"
                  disabled={busy || active.locked || index === 0}
                  onClick={() => shift(-1)}
                >
                  <ArrowDown size={16} />
                </Button>
                <Button
                  variant="outline"
                  aria-label="레이어 삭제"
                  title="레이어 삭제"
                  disabled={busy || active.locked}
                  onClick={remove}
                >
                  <Trash2 size={16} />
                </Button>
              </div>
            )}
            {text ? (
              text.locked ? (
                <p>잠긴 글자입니다. 아래 레이어에서 잠금을 풀어 주세요.</p>
              ) : (
                <TextToolbar
                  item={text}
                  onChange={(patch) => updateText(text.id, patch)}
                  onDelete={() => {
                    change({
                      ...doc,
                      texts: doc.texts.filter((t) => t.id !== text.id),
                    });
                    setSelected("");
                  }}
                />
              )
            ) : (
              <p className="text-sm text-muted-foreground">
                그림을 끌어 옮기거나 파일을 여기에 놓으세요. 겹친 요소는 아래
                목록에서 선택하세요.
              </p>
            )}
            {image && (
              <label className="block text-sm">
                그림 너비
                <input
                  type="range"
                  aria-label="그림 너비"
                  disabled={image.locked}
                  className="w-full"
                  min={b.width * 0.01}
                  max={b.width * 2}
                  step={b.width / 500}
                  value={image.width}
                  onChange={(e) => {
                    const width = Number(e.target.value),
                      height = (width * image.height) / image.width;
                    updateImage(image.id, {
                      width,
                      height,
                      x: image.x + (image.width - width) / 2,
                      y: image.y + (image.height - height) / 2,
                    });
                  }}
                />
                이미지 투명도
                <input
                  aria-label="이미지 투명도"
                  disabled={image.locked}
                  className="w-full"
                  type="range"
                  min="0"
                  max="1"
                  step=".05"
                  value={image.opacity ?? 1}
                  onChange={(e) =>
                    updateImage(image.id, { opacity: Number(e.target.value) })
                  }
                />
              </label>
            )}
            <div className="border-t pt-3">
              <h3 className="font-semibold mb-2">이 포스터의 레이어</h3>
              {[...entries].reverse().map(({ kind, item }) => (
                <div
                  key={item.id}
                  className={`flex gap-1 items-center rounded border p-2 mb-2 ${selection.includes(item.id) ? "border-blue-500 bg-blue-500/10" : ""}`}
                >
                  {kind === "image" && (
                    <img
                      alt=""
                      className="h-9 w-9 rounded bg-muted object-contain"
                      src={(item as PlacedImage).src}
                    />
                  )}
                  <button
                    className="min-w-0 flex-1 text-left text-sm truncate"
                    aria-pressed={selection.includes(item.id)}
                    onClick={(e) =>
                      setSelected(item.id, e.ctrlKey || e.metaKey || e.shiftKey)
                    }
                  >
                    {kind === "text"
                      ? (item as PlacedText).text
                      : kind === "image"
                        ? (item as PlacedImage).promptHint || "이미지"
                        : "도형"}
                  </button>
                  <button
                    className="text-xs p-1"
                    onClick={() => toggle(item.id, "hidden")}
                    aria-label={`${item.id} 표시`}
                  >
                    {item.hidden ? "숨김" : "표시"}
                  </button>
                  <button
                    className="text-xs p-1"
                    onClick={() => toggle(item.id, "locked")}
                    aria-label={`${item.id} 잠금`}
                  >
                    {item.locked ? "잠김" : "잠금"}
                  </button>
                </div>
              ))}
            </div>
            {message && <p role="status">{message}</p>}
            <Button
              variant="outline"
              className="w-full"
              disabled={busy}
              onClick={() => void output(false)}
            >
              포스터 PNG 저장
            </Button>
          </aside>
        </div>
      </DialogContent>
    </Dialog>
  );
}
