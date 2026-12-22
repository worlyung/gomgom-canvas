"use client";
import { useEffect, useRef, useState, useMemo } from "react";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from "./ui/dialog";
import {
  cardId,
  imageFrom,
  layoutText,
  makeCard,
  paintCard,
  parseDeck,
  type CardDeck,
  type CardText,
  type NewsCard,
} from "@/lib/cardnews";
import styles from "./carousel-builder.module.css";

type Region = { x: number; y: number; w: number; h: number };
type Art = { image: HTMLImageElement; ink: string; paper: string };
function crop(image: HTMLImageElement, r: Region) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(image.width * r.w));
  canvas.height = Math.max(1, Math.round(image.height * r.h));
  canvas
    .getContext("2d")!
    .drawImage(
      image,
      -Math.round(image.width * r.x),
      -Math.round(image.height * r.y),
    );
  return canvas.toDataURL("image/webp", 0.97);
}
export function Picker({
  art,
  regions,
  change,
  single = false,
}: {
  single?: boolean;
  art: Art;
  regions: Region[];
  change: (r: Region[]) => void;
}) {
  const start = useRef<number[]>([]);
  const [drag, setDrag] = useState<Region>();
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current!,
      ctx = c.getContext("2d")!;
    ctx.drawImage(art.image, 0, 0, c.width, c.height);
    const list = drag ? [...regions, drag] : regions;
    for (const { x, y, w, h } of list) {
      ctx.strokeStyle = "#111";
      ctx.lineWidth = c.width * 0.014;
      ctx.strokeRect(x * c.width, y * c.height, w * c.width, h * c.height);
      ctx.strokeStyle = "#fff";
      ctx.lineWidth = c.width * 0.007;
      ctx.strokeRect(x * c.width, y * c.height, w * c.width, h * c.height);
    }
  }, [art, drag, regions]);
  function point(e: React.PointerEvent<HTMLCanvasElement>) {
    const b = e.currentTarget.getBoundingClientRect();
    return [
      Math.max(0, Math.min(1, (e.clientX - b.left) / b.width)),
      Math.max(0, Math.min(1, (e.clientY - b.top) / b.height)),
    ];
  }
  function box(e: React.PointerEvent<HTMLCanvasElement>) {
    const [a, b] = start.current,
      [x, y] = point(e);
    return {
      x: Math.min(a, x),
      y: Math.min(b, y),
      w: Math.abs(x - a),
      h: Math.abs(y - b),
    };
  }
  return (
    <div className={styles.picker}>
      <canvas
        aria-label="그림 영역 선택"
        ref={ref}
        width={art.image.width}
        height={art.image.height}
        onPointerDown={(e) => {
          if (regions.length >= 3 || e.button !== 0) return;
          start.current = point(e);
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (e.currentTarget.hasPointerCapture(e.pointerId)) setDrag(box(e));
        }}
        onPointerUp={(e) => {
          if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
          const r = box(e);
          setDrag(undefined);
          if (r.w > 0.04 && r.h > 0.04) change(single ? [r] : [...regions, r]);
        }}
        onPointerCancel={() => setDrag(undefined)}
      />
      <section>
        <strong>
          {single ? "공통 장식" : `본문에 쓸 그림 ${regions.length}/3`}
        </strong>
        <p>
          {single
            ? "제목이나 그림을 드래그하세요. 표지는 원본을 유지해요."
            : "글자가 없는 부분을 드래그하세요. 선택한 순서로 배치해요."}
        </p>
        <button
          disabled={!regions.length}
          onClick={() => change(regions.slice(0, -1))}
        >
          마지막 선택 취소
        </button>
      </section>
    </div>
  );
}
export async function prepare(src: string): Promise<Art> {
  const original = await imageFrom(src);
  const canvas = document.createElement("canvas");
  const ratio = Math.min(1, 1800 / Math.max(original.width, original.height));
  canvas.width = Math.max(1, Math.round(original.width * ratio));
  canvas.height = Math.max(1, Math.round(original.height * ratio));
  const ctx = canvas.getContext("2d")!;
  ctx.drawImage(original, 0, 0, canvas.width, canvas.height);
  const image = await imageFrom(canvas.toDataURL("image/webp", 0.94));
  canvas.width = canvas.height = 64;
  ctx.drawImage(image, 0, 0, 64, 64);
  const data = ctx.getImageData(0, 0, 64, 64).data;
  const bins = new Map<number, { color: number[]; weight: number }>();
  for (let i = 0; i < data.length; i += 4) {
    const [r, g, b, a] = data.subarray(i, i + 4);
    if (a < 100) continue;
    const key = (r >> 5) * 64 + (g >> 5) * 8 + (b >> 5);
    const bin = bins.get(key) ?? { color: [r, g, b], weight: 0 };
    bin.weight +=
      0.05 + Math.pow((Math.max(r, g, b) - Math.min(r, g, b)) / 90, 2);
    bins.set(key, bin);
  }
  const ranked = [...bins.values()].sort((a, b) => b.weight - a.weight);
  const dominant = ranked[0]?.color;
  if (!dominant) throw Error("이미지가 투명해요. 다른 파일을 선택해 주세요.");
  const hex = (k: number, base: number) =>
    "#" +
    dominant
      .map((v) =>
        Math.round(v * k + base)
          .toString(16)
          .padStart(2, "0"),
      )
      .join("");
  const palette: number[][] = [];
  for (const { color } of ranked) {
    if (palette.every((p) => Math.hypot(...p.map((v, j) => v - color[j])) > 90))
      palette.push(color);
    if (palette.length === 4) break;
  }
  const deep = palette.find((c) => Math.max(...c) < 120);
  const ink = deep
    ? "#" + deep.map((v) => v.toString(16).padStart(2, "0")).join("")
    : hex(0.28, 5);
  const light = palette.find((c) => Math.min(...c) > 160);
  const paper = light
    ? "#" + light.map((v) => v.toString(16).padStart(2, "0")).join("")
    : hex(0.075, 233);
  return { image, ink, paper };
}
function design(
  art: Art,
  crops: string[],
  title: string,
  copy: string,
  visual: boolean,
  dark: boolean,
  font?: string,
): CardDeck {
  const rows = copy
    .split("\n")
    .map((s) => s.trim())
    .filter(Boolean);
  if (!rows.length || rows.length > 9)
    throw Error("내용을 1~9줄로 작성해 주세요.");
  const ctx = document.createElement("canvas").getContext("2d")!;
  const cards = ["", ...rows].map((row, i) => {
    const inverted = dark !== (i % 2 === 1);
    const color = inverted ? art.paper : art.ink;
    const card = makeCard(
      !i ? "cover" : i === rows.length ? "outro" : "photo_story",
    );
    card.background = inverted ? art.ink : art.paper;
    card.accent = color;
    card.photo = art.image.src;
    card.shade = 0;
    card.zoom = 1;
    card.focalX = card.focalY = 50;
    card.texts = [];
    const put = (
      role: string,
      text: string,
      x: number,
      y: number,
      width: number,
      size: number,
      limit: number,
      bold = false,
    ) => {
      if (!text) return;
      const t: CardText = {
        id: cardId(),
        role,
        text,
        x,
        y,
        width,
        size,
        color,
        bold,
        fontFamily:
          font || (role === "제목" ? "터담 검은고딕" : "터담 나눔고딕"),
        wrapWords: true,
      };
      while (t.size > 28 && layoutText(ctx, t).height > limit) t.size -= 2;
      if (layoutText(ctx, t).height > limit || text.length > 2000)
        throw Error(
          i + 1 + "장의 " + role + "이 길어요. 다음 줄로 나눠 주세요.",
        );
      card.texts.push(t);
    };
    if (!i) {
      card.frame = visual
        ? { x: 0, y: 0, width: 1080, height: 854, fit: false }
        : { x: 0, y: 0, width: 1080, height: 1350, fit: true };
      if (visual) put("제목", title, 64, 900, 950, 112, 320, true);
    } else {
      const split = row.indexOf("|");
      const heading = split < 0 ? row : row.slice(0, split).trim(),
        body = split < 0 ? "" : row.slice(split + 1).trim();
      if (!heading) throw Error(i + 1 + "장 제목을 입력해 주세요.");
      const side = i % 2 === 1;
      const hasArt = visual || !!crops.length;
      if (crops.length) card.photo = crops[(i - 1) % crops.length];
      card.frame = side
        ? { x: 490, y: 0, width: 590, height: 770, fit: !hasArt }
        : { x: 0, y: 0, width: 564, height: 720, fit: !hasArt };
      if (visual && !crops.length) card.focalX = i % 2 ? 72 : 28;
      const x = side ? 52 : 606;
      put("순서", String(i).padStart(2, "0"), x, 50, 400, 68, 100, true);
      const words = heading.split(/\s+/);
      const stacked = words.length === 2 && words.every((w) => w.length <= 6);
      put(
        "제목",
        stacked ? words.join("\n") : heading,
        x,
        258,
        408,
        132,
        450,
        true,
      );
      const label = card.texts[1];
      while (
        label.size > 30 &&
        layoutText(ctx, label).lines.length > (stacked ? 2 : 1) &&
        heading.length <= 12
      )
        label.size -= 2;
      const places = body.split(/\s+·\s+/);
      put(
        "본문",
        places.length === 2 && body.length > 14 ? places.join("\n") : body,
        56,
        834,
        968,
        76,
        240,
        true,
      );
      put("행사명", title, 56, 1160, 968, 42, 85, true);
    }
    return card;
  });
  return { version: 1, name: title || "키비주얼 카드뉴스", cards };
}
function Thumb({
  art,
  card,
  n,
  total,
}: {
  art: Art;
  card: NewsCard;
  n: number;
  total: number;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!;
    if (card.photo === art.image.src)
      paintCard(canvas, card, n, total, art.image);
    else {
      let active = true;
      imageFrom(card.photo!).then((img) => {
        if (active) paintCard(canvas, card, n, total, img);
      });
      return () => {
        active = false;
      };
    }
  }, [art, card, n, total]);
  return (
    <canvas ref={ref} width={432} height={540} aria-label={n + "장 미리보기"} />
  );
}
const starter =
  "행사 소개 | 소개 문구를 입력하세요\n일시와 장소 | 날짜와 장소를 입력하세요\n참여 안내 | 신청 방법을 입력하세요";
export function CarouselBuilder({
  source,
  eventDesign,
  onClose,
  onApply,
}: {
  source?: string;
  eventDesign?: import("@/lib/event-kit").EventDesign;
  onClose: () => void;
  onApply: (d: CardDeck) => void;
}) {
  const [art, setArt] = useState<Art>(),
    [busy, setBusy] = useState(""),
    [error, setError] = useState(""),
    [title, setTitle] = useState(""),
    [copy, setCopy] = useState(starter),
    [visual, setVisual] = useState(false),
    [dark, setDark] = useState(false);
  const [regions, setRegions] = useState<Region[]>([]);
  const crops = useMemo(
    () => (art ? regions.map((r) => crop(art.image, r)) : []),
    [art, regions],
  );
  const input = useRef<HTMLInputElement>(null);
  async function load(src: string) {
    setBusy("색을 읽고 있어요…");
    setError("");
    try {
      const art = await prepare(src);
      const k = eventDesign?.identity;
      setArt(k ? { ...art, ink: k.ink, paper: k.gold } : art);
      setRegions([]);
    } catch (e) {
      setError(e instanceof Error ? e.message : "이미지를 읽을 수 없어요.");
    } finally {
      setBusy("");
    }
  }
  useEffect(() => {
    if (source) void load(source);
    const k = eventDesign?.identity;
    if (k) {
      setVisual(true);
      setTitle(k.title);
      setCopy(
        [
          k.tagline || k.intro
            ? [k.tagline || "초대", k.intro].join(" | ")
            : "",
          "일시 | " + k.date,
          "장소 | " + k.venue,
        ]
          .filter(Boolean)
          .map((line) => line.replace(/[\r\n]+/g, " "))
          .join("\n"),
      );
    }
  }, [source, eventDesign]);
  const preview = useMemo(() => {
    if (!art) return {};
    try {
      return {
        deck: design(
          art,
          crops,
          title.trim(),
          copy,
          visual,
          dark,
          eventDesign?.identity.font
            .replace(/[\x00-\x1f"'\\]/g, "")
            .split(",")[0]
            .trim() || undefined,
        ),
      };
    } catch (e) {
      return { issue: (e as Error).message };
    }
  }, [art, crops, title, copy, visual, dark, eventDesign]);
  const deck = preview.deck;
  async function read() {
    if (!art) return;
    if (
      (title || copy !== starter) &&
      !window.confirm("입력한 제목과 내용을 포스터에서 읽은 문구로 바꿀까요?")
    )
      return;
    setBusy("포스터 문구를 정리하고 있어요…");
    setError("");
    try {
      const res = await fetch("/api/ocr", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ image: art.image.src, mode: "carousel" }),
      });
      const data = await res.json();
      if (!res.ok || !data.slides?.length)
        throw Error(data.error || "읽을 문구가 부족해요. 직접 입력해 주세요.");
      if (!regions.length && Array.isArray(data.artwork))
        setRegions(
          data.artwork.filter(
            (r: Region) =>
              r.w > 0.04 && r.h > 0.04 && r.x + r.w <= 1 && r.y + r.h <= 1,
          ),
        );
      setTitle(data.title);
      setCopy(
        data.slides
          .map((s: { heading: string; body: string }) =>
            [s.heading, s.body]
              .map((v) => v.replace(/[\r\n|]+/g, " "))
              .join(" | "),
          )
          .join("\n"),
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "문구를 읽지 못했어요.");
    } finally {
      setBusy("");
    }
  }
  return (
    <Dialog
      open
      onOpenChange={(v) => {
        if (!v && !busy) onClose();
      }}
    >
      <DialogContent
        className={styles.sheet}
        onKeyDown={(e) => {
          if (e.key !== "Escape") e.stopPropagation();
        }}
        onInteractOutside={(e) => e.preventDefault()}
      >
        <div>
          <DialogTitle className={styles.title}>
            포스터로 카드뉴스 만들기
          </DialogTitle>
          <DialogDescription>
            원본에서 색을 뽑아 4:5 카드로 구성해요. 시안을 적용한 뒤에도 글씨와
            사진을 바꿀 수 있어요.
          </DialogDescription>
        </div>
        <div className={styles.main}>
          <fieldset disabled={!!busy}>
            <input
              hidden
              ref={input}
              aria-label="원본 포스터 파일"
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={async (e) => {
                const f = e.target.files?.[0];
                e.target.value = "";
                if (!f) return;
                if (
                  !["image/png", "image/jpeg", "image/webp"].includes(f.type) ||
                  f.size > 20 * 1024 * 1024
                ) {
                  setError("20MB 이하 PNG, JPG, WebP 파일을 선택해 주세요.");
                  return;
                }
                const url = URL.createObjectURL(f);
                try {
                  await load(url);
                } finally {
                  URL.revokeObjectURL(url);
                }
              }}
            />
            {eventDesign && (
              <details>
                <summary>
                  포스터 그림 선택 · {eventDesign.assets.length}개
                </summary>
                <p>{eventDesign.identity.mood}</p>
                <div className="flex flex-wrap gap-1">
                  {[
                    { name: "그림 전체", src: eventDesign.art },
                    ...eventDesign.assets,
                  ].map((a, j) => (
                    <button
                      key={j}
                      title={a.name}
                      disabled={!!busy}
                      onClick={() => void load(a.src)}
                    >
                      <img
                        className="size-12 object-contain"
                        alt={a.name}
                        src={a.src}
                      />
                    </button>
                  ))}
                </div>
              </details>
            )}
            <button onClick={() => input.current?.click()}>
              {art ? "원본 바꾸기" : "포스터·키비주얼 불러오기"}
            </button>
            <div>
              <button aria-pressed={!visual} onClick={() => setVisual(false)}>
                포스터 전체
              </button>
              <button aria-pressed={visual} onClick={() => setVisual(true)}>
                키비주얼 확대
              </button>
            </div>
            <div>
              <button aria-pressed={!dark} onClick={() => setDark(false)}>
                밝은 표지
              </button>
              <button aria-pressed={dark} onClick={() => setDark(true)}>
                짙은 표지
              </button>
            </div>
            <button disabled={!art} onClick={read}>
              AI로 문구 정리 · API 비용 발생
            </button>
            {art && <Picker art={art} regions={regions} change={setRegions} />}
            <label>
              행사명
              <input
                maxLength={80}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="표지와 각 장에 표시할 이름"
              />
            </label>
            <label>
              장별 내용
              <textarea
                rows={5}
                value={copy}
                onChange={(e) => setCopy(e.target.value)}
              />
            </label>
            <small>
              한 줄에 한 장씩 ‘제목 | 본문’으로 입력하세요. 표지 포함 최대
              10장이에요. AI로 읽은 날짜와 장소는 확인해 주세요.
            </small>
          </fieldset>
          <div className={styles.grid}>
            {art && deck ? (
              deck.cards.map((c, i) => (
                <Thumb
                  key={i}
                  art={art}
                  card={c}
                  n={i + 1}
                  total={deck.cards.length}
                />
              ))
            ) : (
              <p>
                {preview.issue || "원본을 불러오면 여기에 시안이 나타나요."}
              </p>
            )}
          </div>
        </div>
        <footer>
          <span role="status">
            {busy ||
              error ||
              preview.issue ||
              "적용하면 현재 임시 작업이 바뀝니다. 필요한 작업은 먼저 파일로 저장하세요."}
          </span>
          <button disabled={!!busy} onClick={onClose}>
            취소
          </button>
          <button
            aria-pressed="true"
            disabled={!deck || !!busy}
            onClick={() => deck && onApply(parseDeck(deck))}
          >
            {deck?.cards.length}장 편집 시작
          </button>
        </footer>
      </DialogContent>
    </Dialog>
  );
}
