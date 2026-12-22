"use client";

import { useEffect, useRef, useState } from "react";
import { openDB } from "idb";
import { CarouselBuilder } from "./carousel-builder";
import { CollectionPicker } from "./card-collection-picker";
import { SeriesPicker } from "./card-series-picker";
import { CardElements } from "./card-elements";
import { EditTools } from "./card-edit-tools";
import {
  Undo2,
  Redo2,
  ZoomIn,
  ZoomOut,
  Maximize2,
  FolderOpen,
  Save,
  FileUp,
  Presentation,
  Layers,
  Images,
  LayoutGrid,
} from "lucide-react";
import { renumber } from "@/lib/card-composition";
import { TypePicker } from "./card-type-picker";
import { sharedFonts, sharedFace, bodyFace } from "@/lib/card-fonts";
import { zipSync } from "fflate";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  CARD_W,
  CARD_H,
  CARD_LAYOUTS,
  cardId,
  makeCard,
  newDeck,
  parseDeck,
  paintCard,
  imageFrom,
  layoutText,
  readPhoto,
  normalizePhoto,
  cardPng,
  downloadFile,
  safeDeckName,
  textOverflow,
  ensureCardFonts,
  type CardDeck,
  type NewsCard,
  type CardLayout,
  type CardText,
} from "@/lib/cardnews";
import type { PlacedImage } from "@/types/canvas";
import styles from "./cardnews-studio.module.css";
import { CompanyAssets } from "./canvas/CompanyAssets";
import {
  alignBoxes,
  snapMove,
  type AlignAction,
  type TextBox,
  type Position,
  type Guide,
} from "@/lib/cardnews-alignment";
import {
  listLocalFonts,
  localFontValue,
  ensureLocalFont,
  type LocalFont,
} from "@/lib/local-fonts";

function FontSamples({
  fonts,
  query,
  selected,
  apply,
}: {
  fonts: LocalFont[];
  query: string;
  selected: CardText;
  apply: (family: string) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const [ready, setReady] = useState<string[]>([]);
  const search = query.trim().toLowerCase();
  useEffect(() => {
    if (!expanded) return;
    let live = true;
    const names = [...sharedFonts, ...fonts].map((f) => f.family);
    const preferred = sharedFonts.map((f) => f.family);
    const options = search
      ? names.filter((n) => n.toLowerCase().includes(search))
      : [...new Set([...preferred.filter((n) => names.includes(n)), ...names])];
    setReady([]);
    const timer = setTimeout(async () => {
      const choices = options.slice(0, 6);
      const ok = await Promise.all(choices.map((n) => ensureLocalFont(n)));
      if (live) setReady(choices.filter((_, i) => ok[i]));
    }, 200);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [expanded, fonts, search]);
  return (
    <details onToggle={(e) => setExpanded(e.currentTarget.open)}>
      <summary style={{ cursor: "pointer" }}>내 문구로 글꼴 비교</summary>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(2,minmax(0,1fr))",
          gap: 5,
          marginTop: 6,
        }}
      >
        {ready.map((n) => (
          <button
            key={n}
            type="button"
            aria-label={n + " 적용"}
            aria-pressed={selected.fontFamily === n}
            style={{
              display: "block",
              height: "auto",
              padding: 6,
              overflow: "hidden",
              outline:
                selected.fontFamily === n
                  ? "2px solid currentColor"
                  : undefined,
            }}
            onClick={() => apply(n)}
          >
            <span
              style={{
                display: "block",
                fontFamily: localFontValue(n),
                fontSize: 21,
                lineHeight: 1.6,
                fontWeight: selected.bold ? 700 : 400,
                overflow: "hidden",
                whiteSpace: "nowrap",
                textOverflow: "ellipsis",
              }}
            >
              {selected.text.trim() || "서체 미리보기"}
            </span>
            <small>{n}</small>
          </button>
        ))}
      </div>
      {search && !ready.length && (
        <small>미리 볼 수 있는 글꼴이 없으면 검색어를 줄여 주세요.</small>
      )}
    </details>
  );
}

const draftDB = () =>
  openDB("gomgom-cardnews", 1, {
    upgrade(db) {
      db.createObjectStore("drafts");
    },
  });

type Work = {
  id: string;
  event: string;
  title: string;
  master?: boolean;
  locked?: boolean;
};
const initialWork: Work = {
  id: "current",
  event: "기본 작업",
  title: "기존 작업",
};

function Preview({
  card,
  page,
  total,
  selected = [],
  onSelect,
  onMove,
  onLogoMove,
  onElement,
  element = -2,
  snapping = true,
}: {
  card: NewsCard;
  page: number;
  total: number;
  selected?: string[];
  snapping?: boolean;
  onSelect?: (ids: string[]) => void;
  onMove?: (positions: Position[]) => void;
  onLogoMove?: (x: number, y: number) => void;
  onElement?: (index: number, x?: number, y?: number) => void;
  element?: number;
}) {
  const extras = useRef<{ src: string; image: HTMLImageElement }[]>([]);
  const artDrag = useRef<{
    id: number;
    index: number;
    dx: number;
    dy: number;
    x: number;
    y: number;
    width: number;
    height: number;
  } | null>(null);
  useEffect(() => {
    let live = true;
    artDrag.current = null;
    Promise.all(
      (card.decorations || []).map(
        async (a) =>
          extras.current.find((x) => x.src === a.src) || {
            src: a.src,
            image: await imageFrom(a.src),
          },
      ),
    )
      .then((items) => {
        if (live) {
          extras.current = items;
          paint();
        }
      })
      .catch(() => {
        if (live) setError("장식을 읽지 못했습니다.");
      });
    return () => {
      live = false;
    };
  }, [card.decorations, card.id]);
  const ref = useRef<HTMLCanvasElement>(null);
  const logoDrag = useRef<{
    pointerId: number;
    cardId: string;
    startX: number;
    startY: number;
    x: number;
    y: number;
    originalX: number;
    originalY: number;
  } | null>(null);
  const drag = useRef<{
    cardId: string;
    pointerId: number;
    x: number;
    y: number;
    moving: TextBox[];
    stationary: TextBox[];
    positions: Position[];
    guides: Guide[];
  } | null>(null);
  const frame = useRef<number | null>(null);
  const photo = useRef<{ src?: string; image: HTMLImageElement | null }>({
    image: null,
  });
  const latest = useRef({ card, page, total, selected });
  const logo = useRef<{ src?: string; image: HTMLImageElement | null }>({
    image: null,
  });
  latest.current = { card, page, total, selected };
  const [error, setError] = useState("");
  function paint() {
    if (!ref.current) return;
    const { card, page, total, selected } = latest.current;
    if (photo.current.src !== card.photo) return;
    const d = drag.current;
    const view =
      d && d.cardId === card.id
        ? {
            ...card,
            texts: card.texts.map((t) => ({
              ...t,
              ...d.positions.find((p) => p.id === t.id),
            })),
          }
        : card;
    const ld = logoDrag.current;
    let painted =
      ld?.cardId === card.id && view.logo
        ? { ...view, logo: { ...view.logo, x: ld.x, y: ld.y } }
        : view;
    const ad = artDrag.current;
    if (ad) {
      const pos = { x: ad.x, y: ad.y };
      painted =
        ad.index === -1 && painted.frame
          ? { ...painted, frame: { ...painted.frame, ...pos } }
          : {
              ...painted,
              decorations: painted.decorations?.map((a, i) =>
                i === ad.index ? { ...a, ...pos } : a,
              ),
            };
    }
    paintCard(
      ref.current,
      painted,
      page,
      total,
      photo.current.image,
      logo.current.src === card.logo?.src ? logo.current.image : null,
      extras.current.map((e) => e.image),
    );
    const ctx = ref.current.getContext("2d")!;
    const ids = d ? d.moving.map((t) => t.id) : selected;
    ctx.save();
    ctx.strokeStyle = "#e4fa70";
    ctx.lineWidth = 3;
    ctx.setLineDash([12, 8]);
    const target =
      element === -1 ? painted.frame : painted.decorations?.[element];
    if (target) ctx.strokeRect(target.x, target.y, target.width, target.height);
    if (ld && painted.logo)
      ctx.strokeRect(
        painted.logo.x,
        painted.logo.y,
        painted.logo.width,
        painted.logo.height,
      );
    for (const t of view.texts.filter((t) => ids.includes(t.id)))
      ctx.strokeRect(
        t.x - 8,
        t.y - 8,
        t.width + 16,
        layoutText(ctx, t).height + 16,
      );
    ctx.strokeStyle = "#ff6ada";
    ctx.lineWidth = 3;
    ctx.setLineDash([10, 6]);
    for (const g of d?.guides || []) {
      ctx.beginPath();
      if (g.axis === "x") {
        ctx.moveTo(g.at, 0);
        ctx.lineTo(g.at, CARD_H);
      } else {
        ctx.moveTo(0, g.at);
        ctx.lineTo(CARD_W, g.at);
      }
      ctx.stroke();
    }
    ctx.restore();
  }
  function cancelFrame() {
    if (frame.current !== null) {
      cancelAnimationFrame(frame.current);
      frame.current = null;
    }
  }
  function updateDrag(clientX: number, clientY: number, bypass = false) {
    const d = drag.current;
    if (!d || !ref.current) return;
    const r = ref.current.getBoundingClientRect();
    const dx = ((clientX - r.left) * CARD_W) / r.width - d.x,
      dy = ((clientY - r.top) * CARD_H) / r.height - d.y;
    if (Math.hypot((dx * r.width) / CARD_W, (dy * r.height) / CARD_H) < 2) {
      d.positions = d.moving.map((t) => ({ id: t.id, x: t.x, y: t.y }));
      d.guides = [];
      return;
    }
    const result = snapMove(
      d.moving,
      d.stationary,
      dx,
      dy,
      (6 * CARD_W) / r.width,
      snapping && !bypass,
    );
    d.positions = result.positions;
    d.guides = result.guides;
  }
  function cancelDrag() {
    artDrag.current = null;
    cancelFrame();
    drag.current = null;
    logoDrag.current = null;
    paint();
  }
  useEffect(() => {
    let stale = false;
    if (drag.current?.cardId !== card.id) drag.current = null;
    if (logoDrag.current?.cardId !== card.id) logoDrag.current = null;
    if (photo.current.src === card.photo) {
      paint();
      setError("");
      return;
    }
    (card.photo ? imageFrom(card.photo) : Promise.resolve(null))
      .then((im) => {
        if (stale) return;
        photo.current = { src: card.photo, image: im };
        paint();
        setError("");
      })
      .catch((e) => {
        if (!stale) setError(e.message);
      });
    return () => {
      stale = true;
    };
  }, [card, page, total, selected, element]);
  useEffect(
    () => () => {
      cancelFrame();
      drag.current = null;
    },
    [],
  );
  useEffect(() => {
    let stale = false;
    ensureCardFonts(card).then(() => {
      if (!stale) paint();
    });
    return () => {
      stale = true;
    };
  }, [card]);
  useEffect(() => {
    let stale = false;
    (card.logo ? imageFrom(card.logo.src) : Promise.resolve(null))
      .then((image) => {
        if (!stale) {
          logo.current = { src: card.logo?.src, image };
          paint();
        }
      })
      .catch((e) => {
        if (!stale) setError(e.message);
      });
    return () => {
      stale = true;
    };
  }, [card.logo?.src]);
  return (
    <div className={styles.previewWrap}>
      <canvas
        ref={ref}
        width={CARD_W}
        height={CARD_H}
        aria-label={`${page}번 카드 미리보기`}
        className={styles.preview}
        onPointerDown={(e) => {
          if (!onSelect || !ref.current || e.button !== 0 || drag.current)
            return;
          const r = e.currentTarget.getBoundingClientRect();
          const x = ((e.clientX - r.left) * CARD_W) / r.width,
            y = ((e.clientY - r.top) * CARD_H) / r.height;
          const ctx = ref.current.getContext("2d")!;
          if (
            onLogoMove &&
            card.logo &&
            !card.logo.underlay &&
            x >= card.logo.x &&
            x <= card.logo.x + card.logo.width &&
            y >= card.logo.y &&
            y <= card.logo.y + card.logo.height
          ) {
            e.preventDefault();
            onSelect([]);
            logoDrag.current = {
              pointerId: e.pointerId,
              cardId: card.id,
              startX: x,
              startY: y,
              x: card.logo.x,
              y: card.logo.y,
              originalX: card.logo.x,
              originalY: card.logo.y,
            };
            e.currentTarget.setPointerCapture(e.pointerId);
            paint();
            return;
          }
          const t = [...card.texts]
            .reverse()
            .find(
              (t) =>
                x >= t.x &&
                x <= t.x + t.width &&
                y >= t.y &&
                y <= t.y + layoutText(ctx, t).height,
            );
          if (!t) {
            if (!e.shiftKey) onSelect([]);
            const layers = card.decorations || [];
            for (let i = layers.length - 1; onElement && i >= -1; i--) {
              const a =
                i < 0
                  ? card.photo && !card.typeOnly
                    ? card.frame
                    : null
                  : layers[i];
              if (
                !a ||
                x < a.x ||
                x > a.x + a.width ||
                y < a.y ||
                y > a.y + a.height
              )
                continue;
              if (
                i >= 0 &&
                layers[i].locked &&
                [
                  "달빛 화보 프레임",
                  "공연 티켓 프레임",
                  "정보 디자인 프레임",
                ].includes(layers[i].name)
              )
                continue;
              onElement(i);
              if (i < 0 ? card.photoLocked : layers[i].locked) return;
              artDrag.current = {
                id: e.pointerId,
                index: i,
                dx: x - a.x,
                dy: y - a.y,
                x: a.x,
                y: a.y,
                width: a.width,
                height: a.height,
              };
              e.currentTarget.setPointerCapture(e.pointerId);
              return;
            }
            return;
          }
          e.preventDefault();
          if (e.shiftKey) {
            onSelect(
              selected.includes(t.id)
                ? selected.filter((id) => id !== t.id)
                : [...selected, t.id],
            );
            return;
          }
          const ids = selected.includes(t.id) ? selected : [t.id];
          onSelect(ids);
          if (t.locked || !onMove) return;
          const boxes = card.texts.map((t) => ({
            ...t,
            height: layoutText(ctx, t).height,
          }));
          const moving = boxes.filter((t) => ids.includes(t.id) && !t.locked);
          drag.current = {
            cardId: card.id,
            pointerId: e.pointerId,
            x,
            y,
            moving,
            stationary: boxes.filter((t) => !ids.includes(t.id)),
            positions: moving.map((t) => ({ id: t.id, x: t.x, y: t.y })),
            guides: [],
          };
          e.currentTarget.setPointerCapture(e.pointerId);
          paint();
        }}
        onPointerMove={(e) => {
          const a = artDrag.current;
          if (a && a.id === e.pointerId) {
            const r = e.currentTarget.getBoundingClientRect();
            a.x = Math.max(
              0,
              Math.min(
                1080 - a.width,
                Math.round(((e.clientX - r.left) * 1080) / r.width - a.dx),
              ),
            );
            a.y = Math.max(
              0,
              Math.min(
                1350 - a.height,
                Math.round(((e.clientY - r.top) * 1350) / r.height - a.dy),
              ),
            );
            paint();
            return;
          }
          const ld = logoDrag.current;
          if (ld && ld.pointerId === e.pointerId && card.logo) {
            const r = e.currentTarget.getBoundingClientRect();
            ld.x = Math.max(
              0,
              Math.min(
                CARD_W - card.logo.width,
                ld.originalX +
                  ((e.clientX - r.left) * CARD_W) / r.width -
                  ld.startX,
              ),
            );
            ld.y = Math.max(
              0,
              Math.min(
                CARD_H - card.logo.height,
                ld.originalY +
                  ((e.clientY - r.top) * CARD_H) / r.height -
                  ld.startY,
              ),
            );
            paint();
            return;
          }
          if (!drag.current || drag.current.pointerId !== e.pointerId) return;
          updateDrag(e.clientX, e.clientY, e.altKey);
          if (frame.current === null)
            frame.current = requestAnimationFrame(() => {
              frame.current = null;
              paint();
            });
        }}
        onPointerUp={(e) => {
          const a = artDrag.current;
          if (a && a.id === e.pointerId) {
            artDrag.current = null;
            onElement?.(a.index, a.x, a.y);
            return;
          }
          const ld = logoDrag.current;
          if (ld && ld.pointerId === e.pointerId) {
            logoDrag.current = null;
            if (
              ld.cardId === card.id &&
              (ld.x !== ld.originalX || ld.y !== ld.originalY)
            )
              onLogoMove?.(ld.x, ld.y);
            e.currentTarget.releasePointerCapture(e.pointerId);
            paint();
            return;
          }
          const d = drag.current;
          if (!d || d.pointerId !== e.pointerId) return;
          updateDrag(e.clientX, e.clientY, e.altKey);
          cancelFrame();
          const positions = d.positions.map((p) => ({
            ...p,
            x: Math.round(p.x * 1000) / 1000,
            y: Math.round(p.y * 1000) / 1000,
          }));
          const moved = positions.some((p) => {
            const t = d.moving.find((t) => t.id === p.id)!;
            return p.x !== t.x || p.y !== t.y;
          });
          d.positions = positions;
          d.guides = [];
          paint();
          drag.current = null;
          if (onMove && moved) onMove(positions);
        }}
        onPointerCancel={cancelDrag}
        onLostPointerCapture={() => {
          if (drag.current || logoDrag.current || artDrag.current) cancelDrag();
        }}
      />
      {error && <p role="alert">{error}</p>}
    </div>
  );
}

export function CardnewsStudio({
  carouselSource,
  eventDesign,
  open,
  onClose,
  images,
  onImport,
}: {
  open: boolean;
  carouselSource?: string;
  eventDesign?: import("@/lib/event-kit").EventDesign;
  onClose: () => void;
  images: PlacedImage[];
  onImport: (deck: CardDeck) => Promise<void>;
}) {
  const [deck, setDeck] = useState<CardDeck>(newDeck);
  const [element, pickElement] = useState(-2);
  function focusElement(i: number) {
    setSelectionState([]);
    pickElement(i);
  }
  const [builder, setBuilder] = useState(false);
  const [ready, setReady] = useState(false);
  const [works, setWorks] = useState<Work[]>([initialWork]);
  const [work, setWork] = useState(initialWork);
  useEffect(
    () => setBuilder(open && !!carouselSource && !work.locked),
    [open, carouselSource, work.locked],
  );
  const [library, setLibrary] = useState(false);
  const [picker, setPicker] = useState<
    "company" | "event" | "type" | "series" | "browse" | null
  >(null);
  useEffect(() => {
    if (!open) setPicker(null);
  }, [open]);
  function startCollection(next: CardDeck, event: string, lock: boolean) {
    const base = next.name.slice(0, 86);
    let title = base,
      n = 1;
    while (works.some((w) => w.event === event && w.title === title))
      title = base + " " + ++n;
    return selectWork(
      { id: cardId(), event, title, locked: lock },
      { ...next, name: title },
      undefined,
      lock,
    );
  }
  const [eventName, setEventName] = useState("");
  const [templateName, setTemplateName] = useState("");
  const [transfer, setTransfer] = useState(false);
  const returnInput = useRef<HTMLInputElement>(null);
  const [fontSource, setFontSource] = useState<CardDeck | null>(null);
  const artInput = useRef<HTMLInputElement>(null);
  const [active, setActive] = useState(0);
  const [selection, setSelectionState] = useState<string[] | null>(null);
  const [snapping, setSnapping] = useState(true);
  const [localFonts, setLocalFonts] = useState<LocalFont[]>([]);
  const [fontSearch, setFontSearch] = useState("");
  const [fontWarning, setFontWarning] = useState("");
  const [, setFontRevision] = useState(0);
  function setSelection(value: string | string[]) {
    pickElement(-2);
    setSelectionState(
      typeof value === "string" ? (value ? [value] : null) : value,
    );
  }
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const [prompt, setPrompt] = useState("");
  const [saved, setSaved] = useState("");
  const history = useRef<CardDeck[]>([]);
  const future = useRef<CardDeck[]>([]);
  const [zoom, magnify] = useState(1);
  const [typing, editInline] = useState<{
    id: string;
    page: string;
    original: string;
    scale: number;
  } | null>(null);
  const [dropping, highlight] = useState(false);
  const coalesce = useRef("");
  const current = useRef(deck);
  current.current = deck;
  const photoInput = useRef<HTMLInputElement>(null),
    projectInput = useRef<HTMLInputElement>(null);
  const card = deck.cards[Math.min(active, deck.cards.length - 1)];
  useEffect(() => pickElement(-2), [card.id]);
  const selectionIds =
    selection === null
      ? [card.texts[1]?.id || card.texts[0]?.id].filter(Boolean)
      : selection.filter((id) => card.texts.some((t) => t.id === id));
  const selected = card.texts.find(
    (t) => t.id === selectionIds[selectionIds.length - 1],
  );
  const overflow = typeof document !== "undefined" && textOverflow(card);
  const inline =
    typing?.page === card.id
      ? card.texts.find((t) => t.id === typing.id)
      : undefined;
  function timeTravel(redo = false) {
    const next = (redo ? future : history).current.pop();
    if (!next) return;
    (redo ? history : future).current.push(current.current);
    const index = next.cards.findIndex((c) => c.id === card.id);
    setDeck(next);
    setActive(index < 0 ? Math.min(active, next.cards.length - 1) : index);
    setSelection([]);
    editInline(null);
    coalesce.current = "";
  }
  function replacePhoto(file: File) {
    if (card.photoLocked || busy || !ready) return;
    if (work.locked && (card.typeOnly || card.logo?.name === "키비주얼 표지")) {
      setStatus(
        "이 원본은 사진 자리가 없어요. 서식을 바꿀 사본을 만들어 주세요.",
      );
      return;
    }
    const id = card.id;
    task(async () => {
      const photo = await readPhoto(file);
      if (
        card.typeOnly &&
        card.decorations?.some((a) => a.name === "정보 디자인 프레임")
      ) {
        if (card.decorations.length >= 12)
          throw Error("이미지를 넣으려면 장식을 하나 비워 주세요.");
        const im = await imageFrom(photo),
          scale = Math.min(570 / im.width, 480 / im.height);
        const width = Math.max(1, Math.round(im.width * scale)),
          height = Math.max(1, Math.round(im.height * scale));
        patchCard(
          {
            decorations: [
              ...card.decorations,
              {
                src: photo,
                name: "추가 사진",
                x: (1080 - width) / 2,
                y: (1350 - height) / 2,
                width,
                height,
              },
            ],
          },
          id,
        );
        focusElement(card.decorations.length);
        setStatus("사진을 추가했어요. 원하는 곳으로 옮겨 주세요.");
        return;
      }
      const insert =
        card.typeOnly &&
        card.decorations?.some((a) => a.name.startsWith("시리즈 삽화"));
      patchCard(
        {
          photo,
          focalX: 50,
          focalY: 50,
          zoom: 1,
          ...(insert
            ? {
                decorations: card.decorations?.map((a) =>
                  a.name.startsWith("시리즈 삽화") && !a.locked
                    ? { ...a, x: 788, y: 606, width: 252, height: 142 }
                    : a,
                ),
              }
            : {}),
        },
        id,
      );
      setStatus("사진을 바꿨어요. 글씨와 사진 틀은 그대로예요.");
    });
  }
  const fontKey = deck.cards
    .flatMap((c) => c.texts.map((t) => t.fontFamily || ""))
    .join("\n");
  useEffect(() => {
    let alive = true;
    listLocalFonts().then((fonts) => {
      if (alive)
        setLocalFonts(fonts.filter((f) => !/[\x00-\x1f'"\\]/.test(f.family)));
    });
    return () => {
      alive = false;
    };
  }, []);
  useEffect(() => {
    let alive = true;
    Promise.all(deck.cards.map(ensureCardFonts)).then((results) => {
      if (!alive) return;
      const missing = [...new Set(results.flat())];
      setFontWarning(
        missing.length
          ? `불러올 수 없는 글꼴: ${missing.join(", ")} · 맑은 고딕으로 대신 표시·저장해요.`
          : "",
      );
      setFontRevision((n) => n + 1);
    });
    return () => {
      alive = false;
    };
  }, [fontKey]);

  useEffect(() => {
    let alive = true;
    draftDB()
      .then(async (db) => {
        try {
          const entries: Work[] = (await db.get("drafts", "work-index")) || [
            initialWork,
          ];
          const last = await db.get("drafts", "last-work");
          const chosen =
            entries.find((w) => w.id === last && !w.master) || initialWork;
          const v = await db.get("drafts", chosen.id);
          if (alive) {
            setWorks(entries);
            setWork(chosen);
          }
          if (alive && v) {
            const parsed = parseDeck(v);
            // A reload can interrupt the debounced IndexedDB save. Recover only text
            // in the same tab, work and page structure, never photos or external data.
            try {
              const draft = JSON.parse(
                sessionStorage.getItem("cardnews-reload") || "null",
              );
              if (
                draft?.id === chosen.id &&
                draft.pages.length === parsed.cards.length &&
                parsed.cards.every(
                  (c, i) =>
                    c.texts.length === draft.pages[i].length &&
                    c.texts.every((t, j) => {
                      const slot = draft.pages[i][j];
                      return (
                        slot.role === t.role &&
                        typeof slot.text === "string" &&
                        slot.text.length <= 2000
                      );
                    }),
                )
              ) {
                parsed.cards.forEach((c, i) =>
                  c.texts.forEach((t, j) => {
                    t.text = draft.pages[i][j].text;
                  }),
                );
              }
              sessionStorage.removeItem("cardnews-reload");
            } catch {
              /* Optional tab storage. */
            }
            setDeck(parsed);
          }
        } finally {
          db.close();
        }
      })
      .catch(() => {
        if (alive)
          setStatus(
            "이 PC의 임시 작업을 읽지 못했어요. 저장한 작업 파일을 열어 주세요.",
          );
      })
      .finally(() => {
        if (alive) setReady(true);
      });
    return () => {
      alive = false;
    };
  }, []);
  useEffect(() => {
    if (!ready) return;
    let alive = true;
    setSaved("자동 저장 중…");
    const flush = () => {
      try {
        sessionStorage.setItem(
          "cardnews-reload",
          JSON.stringify({
            id: work.id,
            pages: current.current.cards.map((c) =>
              c.texts.map(({ text, role }) => ({ text, role })),
            ),
          }),
        );
      } catch {
        /* The full draft still saves in IndexedDB. */
      }
    };
    window.addEventListener("pagehide", flush);
    const timer = setTimeout(() => {
      draftDB()
        .then(async (db) => {
          try {
            if (!alive) return;
            await db.put("drafts", deck, work.id);
          } finally {
            db.close();
          }
        })
        .then(() => {
          if (alive) {
            window.removeEventListener("pagehide", flush);
            setSaved("이 PC에 자동 저장됨");
          }
        })
        .catch(() => {
          if (alive) setSaved("자동 저장 실패 · 작업 파일을 저장해 주세요");
        });
    }, 350);
    return () => {
      alive = false;
      clearTimeout(timer);
      window.removeEventListener("pagehide", flush);
    };
  }, [deck, ready, work.id]);

  function selectWork(
    target: Work,
    initial?: CardDeck | (() => Promise<CardDeck>),
    masterId?: string,
    saveMaster = false,
  ) {
    return task(async () => {
      const source = typeof initial === "function" ? await initial() : initial;
      const db = await draftDB();
      try {
        const tx = db.transaction("drafts", "readwrite");
        const store = tx.store;
        const index: Work[] = (await store.get("work-index")) || [initialWork];
        const next = source || masterId ? [...index, target] : index;
        const value = source || (await store.get(masterId || target.id));
        if (!value) throw Error("저장된 작업을 찾지 못했어요.");
        const parsed = parseDeck(value);
        if (saveMaster) {
          const master = {
            id: cardId(),
            event: target.event,
            title: target.title,
            master: true,
          };
          next.push(master);
          await store.put(parsed, master.id);
        }
        await store.put(current.current, work.id);
        if (masterId) parsed.name = target.title;
        if (source || masterId) await store.put(parsed, target.id);
        await store.put(next, "work-index");
        if (!target.master) await store.put(target.id, "last-work");
        await tx.done;
        setWorks(next);
        if (target.master) {
          setTemplateName("");
          setStatus(
            "템플릿 원본을 보관했어요. 사본에서 내용을 바꿀 수 있어요.",
          );
          return;
        }
        history.current = [];
        future.current = [];
        editInline(null);
        magnify(1);
        setDeck(parsed);
        setWork(target);
        setActive(0);
        setSelection("");
        setPicker(null);
        setFontSource(null);
        setEventName("");
        setTemplateName("");
        setPrompt("");
        setLibrary(false);
        setTransfer(false);
        setStatus(
          typeof initial === "function"
            ? "새 작업으로 열었어요. 문구·사진을 확인한 뒤 행사·템플릿에서 원본을 저장하세요."
            : target.locked
              ? "서식 고정 · 글과 사진을 바꿔도 원본은 유지됩니다."
              : "",
        );
      } finally {
        db.close();
      }
    });
  }

  async function exportForMiri() {
    const { editableSlides } = await import("@/lib/cardnews-pptx");
    const data = await editableSlides(deck);
    downloadFile(
      data,
      safeDeckName(work.event + "_" + deck.name) + ".pptx",
      "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    );
    setTransfer(true);
  }

  function change(next: CardDeck) {
    if (
      next.cards.some((c, i) => c.id !== current.current.cards[i]?.id) ||
      next.cards.length !== current.current.cards.length
    )
      next = { ...next, cards: renumber(next.cards) };
    if (!typing || coalesce.current !== typing.id)
      history.current = [...history.current.slice(-29), current.current];
    coalesce.current = typing?.id || "";
    future.current = [];
    setDeck(next);
  }
  function patchCard(patch: Partial<NewsCard>, id = card.id) {
    change({
      ...current.current,
      cards: current.current.cards.map((c) =>
        c.id === id
          ? {
              ...c,
              ...patch,
              ...(patch.typeOnly === undefined &&
              (patch.photo || patch.logo || patch.layout)
                ? { typeOnly: false }
                : {}),
              ...(c.photoLocked
                ? {
                    photo: c.photo,
                    frame: c.frame,
                    focalX: c.focalX,
                    focalY: c.focalY,
                    zoom: c.zoom,
                    shade: c.shade,
                    typeOnly: c.typeOnly,
                  }
                : {}),
              ...(patch.texts
                ? {
                    texts: patch.texts
                      .map((t) => {
                        const old = c.texts.find((v) => v.id === t.id);
                        return old?.locked && t.locked !== false ? old : t;
                      })
                      .concat(
                        c.texts.filter(
                          (t) =>
                            t.locked &&
                            !patch.texts!.some((v) => v.id === t.id),
                        ),
                      ),
                  }
                : {}),
            }
          : c,
      ),
    });
  }
  function patchText(id: string, patch: Partial<CardText>) {
    patchCard({
      texts: card.texts.map((t) => (t.id === id ? { ...t, ...patch } : t)),
    });
  }
  function applyPositions(positions: Position[]) {
    patchCard({
      texts: card.texts.map((t) => ({
        ...t,
        ...positions.find((p) => p.id === t.id),
      })),
    });
  }
  function align(action: AlignAction) {
    try {
      const ctx = document.createElement("canvas").getContext("2d")!;
      applyPositions(
        alignBoxes(
          card.texts
            .filter((t) => selectionIds.includes(t.id))
            .map((t) => ({ ...t, height: layoutText(ctx, t).height })),
          action,
        ),
      );
      setStatus(
        "선택한 글상자의 위치를 맞췄어요. 되돌리기로 복원할 수 있어요.",
      );
    } catch (e) {
      setStatus(e instanceof Error ? e.message : "정렬하지 못했어요.");
    }
  }
  async function task(fn: () => Promise<void>) {
    setBusy(true);
    setStatus("");
    try {
      await fn();
    } catch (e) {
      setStatus(
        e instanceof Error
          ? e.message
          : "작업에 실패했어요. 다시 시도해 주세요.",
      );
    } finally {
      setBusy(false);
    }
  }
  async function exportImages() {
    await Promise.all(deck.cards.map(ensureCardFonts));
    if (deck.cards.some(textOverflow))
      throw new Error(
        "일부 카드의 글씨가 아래쪽 영역을 벗어나요. 글자 크기나 위치를 조절해 주세요.",
      );
    const files: Record<string, Uint8Array> = {};
    for (let i = 0; i < deck.cards.length; i++) {
      setStatus(`${i + 1}/${deck.cards.length}장 이미지 만드는 중…`);
      files[`${String(i + 1).padStart(2, "0")}.png`] = await cardPng(
        deck.cards[i],
        i + 1,
        deck.cards.length,
      );
    }
    const zip = zipSync(files, { level: 0 });
    downloadFile(
      zip as BlobPart,
      `${safeDeckName(deck.name)}_이미지.zip`,
      "application/zip",
    );
    setStatus(
      `${deck.cards.length}장 저장 완료 · 글씨를 다시 수정하려면 작업 파일도 저장해 주세요.`,
    );
  }
  function movePage(direction: number) {
    const dest = active + direction;
    if (dest < 0 || dest >= deck.cards.length) return;
    const cards = [...deck.cards];
    [cards[active], cards[dest]] = [cards[dest], cards[active]];
    change({ ...deck, cards });
    setActive(dest);
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        if (!v && !busy) onClose();
      }}
    >
      <DialogContent
        className={styles.dialog}
        onInteractOutside={(e) => e.preventDefault()}
        onEscapeKeyDown={(e) => {
          if (busy || typing) e.preventDefault();
          else if (picker) {
            e.preventDefault();
            setPicker(null);
          }
        }}
      >
        <div
          className={styles.studio}
          onKeyDown={(e) => {
            if (e.key !== "Escape") e.stopPropagation();
            if (
              !busy &&
              !picker &&
              (e.metaKey || e.ctrlKey) &&
              !(e.target as HTMLElement).matches("input,textarea,select")
            ) {
              const key = e.key.toLowerCase();
              if (key === "z" || key === "y") {
                e.preventDefault();
                timeTravel(key === "y" || e.shiftKey);
              }
            }
          }}
        >
          <header className={styles.header}>
            <div>
              <DialogTitle className={styles.title}>
                카드뉴스 스튜디오
              </DialogTitle>
              <DialogDescription title={work.event + " · " + work.title}>
                {picker
                  ? picker === "event"
                    ? "포스터로 행사 서식 만들기"
                    : "용도별 디자인 선택"
                  : (work.title.startsWith(work.event + " · ")
                      ? work.title
                      : work.event + " · " + work.title) +
                    (work.locked ? " · 서식 고정" : "")}
              </DialogDescription>
            </div>
            <div className={styles.actions}>
              <button
                className={styles.hub}
                disabled={busy || !ready}
                onClick={() => {
                  setStatus("");
                  setLibrary(false);
                  setTransfer(false);
                  setPicker("browse");
                }}
              >
                <LayoutGrid />
                템플릿
              </button>
              <button
                aria-pressed={picker === "series"}
                disabled={busy || !ready}
                onClick={() => {
                  setStatus("");
                  setLibrary(false);
                  setTransfer(false);
                  setPicker("series");
                }}
              >
                시리즈 만들기
              </button>
              <button
                aria-pressed={picker === "company"}
                disabled={busy || !ready}
                onClick={() => {
                  setStatus("");
                  setLibrary(false);
                  setTransfer(false);
                  setPicker("company");
                }}
              >
                회사 소식
              </button>
              <button
                aria-pressed={picker === "type"}
                disabled={busy || !ready}
                onClick={() => {
                  setStatus("");
                  setLibrary(false);
                  setTransfer(false);
                  setPicker("type");
                }}
              >
                글만
              </button>
              <button
                aria-pressed={picker === "event"}
                disabled={busy || !ready}
                onClick={() => {
                  setStatus("");
                  setLibrary(false);
                  setTransfer(false);
                  setPicker("event");
                }}
              >
                행사 디자인
              </button>
              {!picker && (
                <>
                  <button
                    disabled={busy || !ready}
                    aria-expanded={library}
                    onClick={() => {
                      setLibrary(!library);
                      setTransfer(false);
                    }}
                    title="행사·템플릿"
                    aria-label="행사·템플릿"
                  >
                    <Layers />
                    <span>내 작업</span>
                  </button>
                  {!work.locked && (
                    <button
                      disabled={busy || !ready}
                      onClick={() => setBuilder(true)}
                      title="포스터·키비주얼로 만들기"
                      aria-label="포스터·키비주얼로 만들기"
                    >
                      <Images />
                    </button>
                  )}
                  <button
                    disabled={!ready || busy}
                    title="작업 열기"
                    aria-label="작업 열기"
                    onClick={() => projectInput.current?.click()}
                  >
                    <FolderOpen />
                  </button>
                  <button
                    disabled={!ready || busy}
                    aria-label="작업 파일 저장"
                    title="작업 파일 저장"
                    onClick={() =>
                      downloadFile(
                        JSON.stringify(
                          work.locked
                            ? {
                                ...deck,
                                fixedTemplate: true,
                                event: work.event,
                              }
                            : deck,
                        ),
                        `${safeDeckName(deck.name)}.cardnews.json`,
                        "application/json",
                      )
                    }
                  >
                    <Save />
                  </button>
                  <button
                    disabled={busy || !ready}
                    aria-label="미리캔버스용 PPTX"
                    title="미리캔버스용 PPTX"
                    onClick={() => task(exportForMiri)}
                  >
                    <Presentation />
                    <span>PPTX</span>
                  </button>
                  <button
                    disabled={busy || !ready}
                    aria-label="수정본 가져오기"
                    title="수정본 가져오기"
                    onClick={() => returnInput.current?.click()}
                  >
                    <FileUp />
                  </button>
                  <button
                    disabled={!ready || busy}
                    className={styles.primary}
                    onClick={() => task(exportImages)}
                  >
                    전체 PNG 저장
                  </button>
                </>
              )}
            </div>
          </header>
          <input
            hidden
            ref={returnInput}
            type="file"
            accept=".pptx"
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (!file) return;
              selectWork(
                {
                  id: cardId(),
                  event: work.event,
                  title:
                    "수정본 " +
                    (works.length + 1) +
                    " · " +
                    file.name.replace(/\.pptx$/i, "").slice(0, 50),
                },
                async () => {
                  const { readMiri } = await import("@/lib/cardnews-return");
                  return readMiri(file, deck, fontSource === deck);
                },
              );
            }}
          />
          <input
            hidden
            ref={artInput}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (!file) return;
              task(async () => {
                const image = await imageFrom(await readPhoto(file));
                const canvas = document.createElement("canvas");
                canvas.width = 1080;
                canvas.height = 1350;
                const ctx = canvas.getContext("2d")!;
                const scale = Math.min(1080 / image.width, 1350 / image.height);
                const width = image.width * scale,
                  height = image.height * scale;
                ctx.drawImage(
                  image,
                  (1080 - width) / 2,
                  (1350 - height) / 2,
                  width,
                  height,
                );
                patchCard({
                  logo: {
                    name: file.name.slice(0, 150),
                    underlay: true,
                    src: canvas.toDataURL(),
                    x: 0,
                    y: 0,
                    width: 1080,
                    height: 1350,
                  },
                  layout: "cover",
                  frame: card.frame ?? {
                    x: 380,
                    y: 140,
                    width: 700,
                    height: 680,
                    fit: false,
                  },
                  shade: 0,
                });
                setLibrary(false);
                setStatus(
                  "선택한 카드에 키비주얼을 고정했어요. 문구와 사진을 배치한 뒤 원본을 저장하세요.",
                );
              });
            }}
          />
          {transfer && (
            <div className={styles.transfer}>
              미리캔버스 ‘PDF·PPTX 가져오기’ → 편집 → PPTX ‘텍스트 편집
              가능’으로 다운로드 → 이 화면의 ‘수정본 가져오기’
              <a
                href="https://www.miricanvas.com/ko/workspace"
                target="_blank"
                rel="noopener noreferrer"
              >
                미리캔버스 열기 ↗
              </a>
              <button onClick={() => setTransfer(false)}>닫기</button>
            </div>
          )}
          {library && (
            <fieldset disabled={busy} className={styles.library}>
              <div>
                <h3>행사 선택</h3>
                <select
                  aria-label="행사 선택"
                  value={work.event}
                  onChange={(e) =>
                    selectWork(
                      works
                        .filter((w) => !w.master && w.event === e.target.value)
                        .at(-1)!,
                    )
                  }
                >
                  {Array.from(new Set(works.map((w) => w.event))).map(
                    (name) => (
                      <option key={name}>{name}</option>
                    ),
                  )}
                </select>
                <div className={styles.line}>
                  <input
                    aria-label="새 행사 이름"
                    maxLength={65}
                    value={eventName}
                    placeholder="새 행사 이름"
                    onChange={(e) => setEventName(e.target.value)}
                  />
                  <button
                    disabled={
                      !eventName.trim() ||
                      works.some((w) => w.event === eventName.trim())
                    }
                    onClick={() =>
                      selectWork(
                        {
                          id: cardId(),
                          event: eventName.trim(),
                          title: "첫 작업",
                        },
                        { ...newDeck(), name: eventName.trim() },
                      )
                    }
                  >
                    행사 추가
                  </button>
                </div>
              </div>
              <div>
                <h3>이 행사의 작업</h3>
                <select
                  aria-label="작업 선택"
                  value={work.id}
                  onChange={(e) =>
                    selectWork(works.find((w) => w.id === e.target.value)!)
                  }
                >
                  {works
                    .filter((w) => !w.master && w.event === work.event)
                    .map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.title}
                      </option>
                    ))}
                </select>
                <button
                  onClick={() =>
                    selectWork(
                      {
                        id: cardId(),
                        event: work.event,
                        title: "새 작업 " + (works.length + 1),
                      },
                      newDeck(),
                    )
                  }
                >
                  빈 작업 추가
                </button>
                {!work.locked && (
                  <button onClick={() => artInput.current?.click()}>
                    이 카드에 키비주얼 고정
                  </button>
                )}
                {!work.locked && (
                  <small>
                    4:5 배경을 선택하면 기존 로고 자리를 대체합니다. 사진 영역은
                    오른쪽에서 조절하세요.
                  </small>
                )}
              </div>
              <div>
                <h3>고정 템플릿</h3>
                <label>
                  <input
                    type="checkbox"
                    checked={fontSource === deck}
                    onChange={(e) =>
                      setFontSource(e.target.checked ? deck : null)
                    }
                  />{" "}
                  수정본 가져올 때 현재 글꼴 유지
                </label>
                <small>
                  페이지와 글상자 순서·위치가 같은 경우에만 적용됩니다.
                </small>
                <small>
                  미리캔버스 수정본은 PPTX ‘텍스트 편집 가능’으로 저장하세요. 맨
                  앞 사진 한 장과 글을 바꿀 수 있고 나머지 이미지는 배경으로
                  고정됩니다.
                </small>
                <div className={styles.line}>
                  <input
                    aria-label="템플릿 이름"
                    maxLength={55}
                    placeholder="현재 구성을 저장할 이름"
                    value={templateName}
                    onChange={(e) => setTemplateName(e.target.value)}
                  />
                  <button
                    disabled={
                      !templateName.trim() ||
                      works.some(
                        (w) =>
                          w.master &&
                          w.event === work.event &&
                          w.title === templateName.trim(),
                      )
                    }
                    onClick={() =>
                      selectWork(
                        {
                          id: cardId(),
                          event: work.event,
                          title: templateName.trim(),
                          master: true,
                        },
                        deck,
                      )
                    }
                  >
                    원본 저장
                  </button>
                </div>
                {works
                  .filter((w) => w.master && w.event === work.event)
                  .map((w) => (
                    <button
                      key={w.id}
                      onClick={() => {
                        const title =
                          w.title +
                          " 사본 " +
                          works.filter((v) => v.event === w.event && !v.master)
                            .length;
                        selectWork(
                          { id: cardId(), event: w.event, title, locked: true },
                          undefined,
                          w.id,
                        );
                      }}
                    >
                      {w.title} · 사본 만들기
                    </button>
                  ))}
              </div>
            </fieldset>
          )}
          {picker ? (
            <>
              <datalist id="cardEvents">
                {Array.from(new Set(works.map((w) => w.event))).map((e) => (
                  <option key={e} value={e} />
                ))}
              </datalist>
              {picker === "series" || picker === "browse" ? (
                <SeriesPicker
                  key={picker}
                  browse={picker === "browse"}
                  initial={work.event === "기본 작업" ? "" : work.event}
                  busy={busy}
                  close={() => setPicker(null)}
                  onPick={startCollection}
                />
              ) : picker === "type" ? (
                <TypePicker
                  busy={busy}
                  event={work.event}
                  close={() => setPicker(null)}
                  onPick={startCollection}
                  append={
                    work.locked
                      ? undefined
                      : (next) => {
                          if (deck.cards.length + next.cards.length > 20) {
                            setStatus(
                              "한 작업에는 20장까지 들어가요. 새 작업으로 시작해 주세요.",
                            );
                            return;
                          }
                          const cards = deck.cards.slice();
                          cards.splice(active + 1, 0, ...next.cards);
                          change({ ...deck, cards });
                          setActive(active + 1);
                          setSelection("");
                          setPicker(null);
                          setStatus("선택한 카드 다음에 글 카드를 추가했어요.");
                        }
                  }
                />
              ) : (
                <CollectionPicker
                  key={picker}
                  event={picker === "event"}
                  initial={
                    ["기본 작업", "회사 소식"].includes(work.event)
                      ? ""
                      : work.event
                  }
                  busy={busy}
                  onPick={startCollection}
                  close={() => setPicker(null)}
                />
              )}
              {status && <small role="alert">{status}</small>}
            </>
          ) : (
            <>
              {builder && ready && (
                <CarouselBuilder
                  source={carouselSource}
                  eventDesign={eventDesign}
                  onClose={() => setBuilder(false)}
                  onApply={(next) => {
                    change(next);
                    setActive(0);
                    setSelection("");
                    setStatus(
                      "카드뉴스를 만들었어요. 이전 작업은 실행 취소로 복원할 수 있어요.",
                    );
                    setBuilder(false);
                  }}
                />
              )}
              <fieldset disabled={busy || !ready} className={styles.body}>
                <aside className={styles.pages} aria-label="카드 목록">
                  <label>
                    작업 이름
                    <input
                      aria-label="카드뉴스 이름"
                      value={deck.name}
                      maxLength={100}
                      onChange={(e) =>
                        change({ ...deck, name: e.target.value })
                      }
                    />
                  </label>
                  <div className={styles.pageList}>
                    {deck.cards.map((c, i) => (
                      <button
                        key={c.id}
                        className={`${styles.thumb} ${i === active ? styles.active : ""}`}
                        draggable={!busy}
                        onDragStart={(e) =>
                          e.dataTransfer.setData("application/x-card", c.id)
                        }
                        onDragOver={(e) => e.preventDefault()}
                        onDrop={(e) => {
                          e.preventDefault();
                          const from = deck.cards.findIndex(
                            (c) =>
                              c.id ===
                              e.dataTransfer.getData("application/x-card"),
                          );
                          if (from < 0 || from === i || busy) return;
                          const cards = deck.cards.slice();
                          cards.splice(i, 0, ...cards.splice(from, 1));
                          change({ ...deck, cards });
                          setActive(i);
                          setSelection("");
                        }}
                        onClick={() => {
                          setActive(i);
                          setSelection("");
                        }}
                        aria-label={`${i + 1}번 카드 선택`}
                        aria-pressed={i === active}
                      >
                        <Preview
                          card={c}
                          page={i + 1}
                          total={deck.cards.length}
                        />
                        <span>
                          {String(i + 1).padStart(2, "0")} ·{" "}
                          {c.purpose ||
                            (c.typeOnly
                              ? "글 · " +
                                (c.texts
                                  .find((t) => t.role === "제목")
                                  ?.text.slice(0, 12) || "본문")
                              : c.logo?.name === "고정 디자인"
                                ? c.texts
                                    .find((t) => t.role === "제목")
                                    ?.text.slice(0, 16) || "내용"
                                : CARD_LAYOUTS[c.layout])}
                        </span>
                      </button>
                    ))}
                  </div>
                  <button
                    disabled={!!work.locked || deck.cards.length >= 20}
                    onClick={() => {
                      change({
                        ...deck,
                        cards: [...deck.cards, makeCard("photo_story")],
                      });
                      setActive(deck.cards.length);
                      setSelection("");
                    }}
                  >
                    + 카드 추가
                  </button>
                  <div className={styles.row}>
                    <button
                      disabled={active === 0}
                      onClick={() => movePage(-1)}
                    >
                      앞으로
                    </button>
                    <button
                      disabled={active === deck.cards.length - 1}
                      onClick={() => movePage(1)}
                    >
                      뒤로
                    </button>
                  </div>
                  <div className={styles.row}>
                    <button
                      disabled={deck.cards.length >= 20}
                      onClick={() => {
                        const c = {
                          ...card,
                          id: cardId(),
                          texts: card.texts.map((t) => ({
                            ...t,
                            id: cardId(),
                          })),
                        };
                        const cards = [...deck.cards];
                        cards.splice(active + 1, 0, c);
                        change({ ...deck, cards });
                        setActive(active + 1);
                      }}
                    >
                      복제
                    </button>
                    <button
                      disabled={deck.cards.length === 1}
                      onClick={() => {
                        change({
                          ...deck,
                          cards: deck.cards.filter((c) => c.id !== card.id),
                        });
                        setActive(Math.max(0, active - 1));
                      }}
                    >
                      카드 삭제
                    </button>
                  </div>
                </aside>
                <main className={styles.stage}>
                  <div className={styles.stageTop}>
                    <span>
                      {active + 1} / {deck.cards.length} · 1080 × 1350
                    </span>
                    <div className={styles.toolLine}>
                      <button
                        title="되돌리기 (Ctrl Z)"
                        aria-label="되돌리기"
                        disabled={!history.current.length}
                        onClick={() => timeTravel()}
                      >
                        <Undo2 />
                      </button>
                      <button
                        title="다시 실행 (Ctrl Shift Z)"
                        aria-label="다시 실행"
                        disabled={!future.current.length}
                        onClick={() => timeTravel(true)}
                      >
                        <Redo2 />
                      </button>
                      <span />
                      <button
                        title="축소"
                        aria-label="카드 축소"
                        disabled={zoom <= 0.5}
                        onClick={() => magnify(zoom - 0.25)}
                      >
                        <ZoomOut />
                      </button>
                      <button
                        title="화면 맞춤"
                        aria-label="카드 화면 맞춤"
                        onClick={() => magnify(1)}
                      >
                        <Maximize2 />
                        {zoom === 1 ? "맞춤" : zoom * 100 + "%"}
                      </button>
                      <button
                        title="확대"
                        aria-label="카드 확대"
                        disabled={zoom >= 3}
                        onClick={() => magnify(zoom + 0.25)}
                      >
                        <ZoomIn />
                      </button>
                    </div>
                  </div>
                  <div className={styles.viewport}>
                    <div
                      className={styles.art}
                      data-drop={dropping}
                      style={{
                        width:
                          zoom === 1
                            ? undefined
                            : "min(" +
                              zoom * 100 +
                              "cqw, " +
                              zoom * 80 +
                              "cqh)",
                      }}
                      onDragOver={(e) => {
                        if (e.dataTransfer.types.includes("Files")) {
                          e.preventDefault();
                          highlight(true);
                        }
                      }}
                      onDragLeave={() => highlight(false)}
                      onDrop={(e) => {
                        e.preventDefault();
                        highlight(false);
                        const file = e.dataTransfer.files[0];
                        if (file) replacePhoto(file);
                      }}
                      onDoubleClick={(e) => {
                        if (busy || !(e.target instanceof HTMLCanvasElement))
                          return;
                        const r = e.target.getBoundingClientRect(),
                          scale = r.width / CARD_W;
                        const x = (e.clientX - r.left) / scale,
                          y = (e.clientY - r.top) / scale;
                        const ctx = e.target.getContext("2d")!;
                        const t = card.texts
                          .slice()
                          .reverse()
                          .find(
                            (v) =>
                              x >= v.x &&
                              x <= v.x + v.width &&
                              y >= v.y &&
                              y <= v.y + layoutText(ctx, v).height,
                          );
                        if (t && !t.locked) {
                          setSelection(t.id);
                          coalesce.current = "";
                          editInline({
                            page: card.id,
                            id: t.id,
                            original: t.text,
                            scale,
                          });
                        } else if (
                          !t &&
                          card.photo &&
                          !card.photoLocked &&
                          !card.typeOnly
                        )
                          photoInput.current?.click();
                      }}
                    >
                      <Preview
                        card={card}
                        page={active + 1}
                        total={deck.cards.length}
                        selected={selectionIds}
                        element={element}
                        onElement={
                          busy || work.locked
                            ? undefined
                            : (i, x, y) => {
                                focusElement(i);
                                if (x === undefined || y === undefined) return;
                                const a =
                                  i === -1 ? card.frame : card.decorations?.[i];
                                if (!a || (a.x === x && a.y === y)) return;
                                if (i === -1 && card.frame)
                                  patchCard({ frame: { ...card.frame, x, y } });
                                else
                                  patchCard({
                                    decorations: card.decorations?.map(
                                      (v, j) => (i === j ? { ...v, x, y } : v),
                                    ),
                                  });
                              }
                        }
                        snapping={snapping}
                        onSelect={busy ? undefined : setSelection}
                        onMove={work.locked ? undefined : applyPositions}
                        onLogoMove={
                          busy || work.locked
                            ? undefined
                            : (x, y) => {
                                if (card.logo)
                                  patchCard({ logo: { ...card.logo, x, y } });
                              }
                        }
                      />
                      {inline && typing && (
                        <textarea
                          aria-label="카드에서 직접 편집"
                          className={styles.inlineEditor}
                          autoFocus
                          onFocus={(e) => e.target.select()}
                          value={inline.text}
                          maxLength={2000}
                          style={{
                            left: inline.x / 10.8 + "%",
                            top: inline.y / 13.5 + "%",
                            width: inline.width / 10.8 + "%",
                            fontFamily: localFontValue(
                              inline.fontFamily || bodyFace,
                            ),
                            fontWeight: inline.bold ? 700 : 400,
                            fontSize: Math.max(13, inline.size * typing.scale),
                            lineHeight: inline.leading ?? 1.35,
                            letterSpacing:
                              (inline.tracking ?? 0) * typing.scale,
                            textAlign: inline.align,
                            height: Math.max(
                              52,
                              layoutText(
                                document
                                  .createElement("canvas")
                                  .getContext("2d")!,
                                inline,
                              ).height *
                                typing.scale +
                                10,
                            ),
                          }}
                          onChange={(e) =>
                            patchText(inline.id, { text: e.target.value })
                          }
                          onBlur={() => {
                            coalesce.current = "";
                            editInline(null);
                          }}
                          onKeyDown={(e) => {
                            if (e.nativeEvent.isComposing) return;
                            if (e.key === "Escape") {
                              e.stopPropagation();
                              e.preventDefault();
                              patchText(inline.id, { text: typing.original });
                              editInline(null);
                            }
                            if (e.key === "Enter" && (e.ctrlKey || e.metaKey))
                              e.currentTarget.blur();
                          }}
                        />
                      )}
                    </div>
                  </div>
                  <p className={overflow ? styles.warning : styles.hint}>
                    {overflow
                      ? "글씨가 안전 영역을 벗어나요. 크기를 줄이거나 위치를 조절해 주세요."
                      : work.locked
                        ? "서식 고정 · 글씨를 더블클릭하거나 사진을 끌어 놓으세요"
                        : "글씨 더블클릭 · 사진 파일 끌어 놓기 · Shift로 글씨 여러 개 선택"}
                  </p>
                  <button
                    onClick={() =>
                      task(async () => {
                        await onImport(deck);
                        setStatus(
                          "캔버스에 편집 가능한 사본을 추가했어요. 이 창을 닫으면 확인할 수 있어요.",
                        );
                      })
                    }
                  >
                    전체 카드를 캔버스에 추가
                  </button>
                  <small>글씨·사진·도형이 분리된 사본으로 추가돼요.</small>
                </main>
                <aside className={styles.settings} aria-label="카드 편집">
                  {!work.locked && (
                    <EditTools
                      card={card}
                      t={selected}
                      patch={patchCard}
                      select={setSelection}
                      pick={focusElement}
                      photo={() => photoInput.current?.click()}
                      focus={element}
                    />
                  )}
                  {(!work.locked || !!card.decorations?.length) && (
                    <CardElements
                      spread={(marks) => {
                        const cards = deck.cards.map((c) => {
                          if (c.id === card.id) return c;
                          const layers = [...(c.decorations || [])];
                          for (const mark of marks) {
                            const pos = layers.findIndex(
                              (a) => a.markId === mark.markId,
                            );
                            if (pos < 0) layers.push({ ...mark });
                            else if (!layers[pos].locked)
                              layers[pos] = { ...mark };
                          }
                          return { ...c, decorations: layers };
                        });
                        if (
                          cards.some((c) => (c.decorations?.length || 0) > 12)
                        ) {
                          setStatus(
                            "장식이 12개를 넘는 장이 있어 적용하지 않았어요.",
                          );
                          return;
                        }
                        change({ ...deck, cards });
                        setStatus(
                          "전 장에 적용했어요. 잠긴 로고는 유지했고 각 장에서 따로 조정할 수 있어요.",
                        );
                      }}
                      key={card.id}
                      card={card}
                      selected={selected}
                      patch={patchCard}
                      focus={element}
                      pick={focusElement}
                      photo={() => photoInput.current?.click()}
                      locked={!!work.locked}
                      busy={busy}
                      run={task}
                    />
                  )}
                  {work.locked ? (
                    <section>
                      <h3>내용 바꾸기</h3>
                      {fontWarning && <small>{fontWarning}</small>}
                      <small>
                        배치와 서체는 고정돼요. 원본에는 영향을 주지 않습니다.
                      </small>
                      {!card.typeOnly &&
                        (card.logo?.name === "키비주얼 표지" ? (
                          <button
                            onClick={() =>
                              setActive(Math.min(1, deck.cards.length - 1))
                            }
                          >
                            본문 편집으로 이동
                          </button>
                        ) : (
                          <button onClick={() => photoInput.current?.click()}>
                            {card.photo ? "사진 교체" : "사진 추가"}
                          </button>
                        ))}
                      {card.photo && (
                        <details>
                          <summary>사진 구도 조절</summary>
                          <label>
                            사진 좌우 위치
                            <input
                              type="range"
                              min="0"
                              max="100"
                              value={card.focalX}
                              onChange={(e) =>
                                patchCard({ focalX: +e.target.value })
                              }
                            />
                          </label>
                          <label>
                            사진 상하 위치
                            <input
                              type="range"
                              min="0"
                              max="100"
                              value={card.focalY}
                              onChange={(e) =>
                                patchCard({ focalY: +e.target.value })
                              }
                            />
                          </label>
                          <label>
                            사진 확대
                            <input
                              type="range"
                              min="1"
                              max="3"
                              step=".05"
                              value={card.zoom}
                              onChange={(e) =>
                                patchCard({ zoom: +e.target.value })
                              }
                            />
                          </label>
                        </details>
                      )}
                      {card.texts.map((t) => (
                        <label key={t.id}>
                          {t.role}
                          <textarea
                            disabled={t.locked}
                            rows={t.text.length > 35 ? 3 : 1}
                            style={{ minHeight: 40 }}
                            aria-label={t.role}
                            maxLength={2000}
                            value={t.text}
                            onChange={(e) =>
                              patchText(t.id, { text: e.target.value })
                            }
                          />
                        </label>
                      ))}
                      <button
                        onClick={() =>
                          selectWork(
                            {
                              id: cardId(),
                              event: work.event,
                              title: work.title + " 편집본 " + works.length,
                            },
                            deck,
                          )
                        }
                      >
                        서식을 바꿀 별도 사본 만들기
                      </button>
                    </section>
                  ) : (
                    <>
                      <details>
                        <summary>기본 레이아웃</summary>
                        <select
                          disabled={
                            !!card.photoLocked ||
                            card.texts.some((t) => t.locked)
                          }
                          aria-label="카드 레이아웃"
                          value={card.layout}
                          onChange={(e) => {
                            const next = makeCard(
                              e.target.value as CardLayout,
                              card,
                            );
                            patchCard({ ...next, id: card.id });
                            setSelection("");
                          }}
                        >
                          {Object.entries(CARD_LAYOUTS).map(([key, name]) => (
                            <option key={key} value={key}>
                              {name}
                            </option>
                          ))}
                        </select>
                        <small>
                          레이아웃을 바꾸면 글씨 위치와 스타일이 재배치돼요.
                        </small>
                      </details>
                      <section>
                        <h3>정렬 · 간격 맞춤</h3>
                        <div className={styles.textTabs}>
                          {card.texts.map((t) => (
                            <button
                              key={t.id}
                              aria-pressed={selectionIds.includes(t.id)}
                              onClick={(e) =>
                                setSelection(
                                  e.shiftKey
                                    ? selectionIds.includes(t.id)
                                      ? selectionIds.filter((id) => id !== t.id)
                                      : [...selectionIds, t.id]
                                    : [t.id],
                                )
                              }
                            >
                              {t.role}
                            </button>
                          ))}
                        </div>
                        <small>
                          Shift+클릭으로 여러 글상자를 선택해요. 선택한
                          글상자들의 바깥 범위를 기준으로 맞춰요.
                        </small>
                        <div className={styles.row}>
                          <span aria-label="선택한 글상자 수">
                            {selectionIds.length}개 선택
                          </span>
                          <button
                            onClick={() =>
                              setSelection(card.texts.map((t) => t.id))
                            }
                          >
                            모두 선택
                          </button>
                          <button onClick={() => setSelection([])}>
                            선택 해제
                          </button>
                        </div>
                        <div className={styles.alignGrid}>
                          {(
                            [
                              ["left", "왼쪽 맞춤"],
                              ["centerX", "가로 가운데 맞춤"],
                              ["right", "오른쪽 맞춤"],
                              ["top", "위쪽 맞춤"],
                              ["centerY", "세로 가운데 맞춤"],
                              ["bottom", "아래쪽 맞춤"],
                            ] as [AlignAction, string][]
                          ).map(([action, label]) => (
                            <button
                              key={action}
                              disabled={selectionIds.length < 2}
                              onClick={() => align(action)}
                            >
                              {label}
                            </button>
                          ))}
                        </div>
                        <div className={styles.row}>
                          <button
                            disabled={selectionIds.length < 3}
                            onClick={() => align("gapX")}
                          >
                            가로 간격 동일하게
                          </button>
                          <button
                            disabled={selectionIds.length < 3}
                            onClick={() => align("gapY")}
                          >
                            세로 간격 동일하게
                          </button>
                        </div>
                        <div className={styles.row}>
                          <button
                            disabled={!selectionIds.length}
                            onClick={() => align("cardX")}
                          >
                            카드 가로 중앙
                          </button>
                          <button
                            disabled={!selectionIds.length}
                            onClick={() => align("cardY")}
                          >
                            카드 세로 중앙
                          </button>
                        </div>
                        <small>
                          간격 맞춤은 3개 이상 선택해요. 카드 중앙은 선택한
                          글상자를 한 묶음으로 이동해요.
                        </small>
                        <label className={styles.inline}>
                          <input
                            type="checkbox"
                            aria-label="안내선과 자동 맞춤"
                            checked={snapping}
                            onChange={(e) => setSnapping(e.target.checked)}
                          />
                          안내선과 자동 맞춤
                        </label>
                      </section>
                      {card.typeOnly ? (
                        <section>
                          <label>
                            바탕색
                            <input
                              aria-label="배경 색상"
                              type="color"
                              value={card.background}
                              onChange={(e) =>
                                patchCard({ background: e.target.value })
                              }
                            />
                          </label>
                        </section>
                      ) : (
                        <>
                          <section>
                            {card.logo?.underlay && card.frame ? (
                              <>
                                <h3>고정 디자인</h3>
                                <small>
                                  배경은 고정하고 그 위에 올릴 사진 영역을
                                  정하세요.
                                </small>
                                <button
                                  onClick={() => photoInput.current?.click()}
                                >
                                  {card.photo ? "사진 교체" : "사진 추가"}
                                </button>
                                {(["width", "height", "x", "y"] as const).map(
                                  (key) => {
                                    const box = card.frame!;
                                    const max = {
                                      width: 1080,
                                      height: 1350,
                                      x: 1080 - box.width,
                                      y: 1350 - box.height,
                                    }[key];
                                    return (
                                      <label key={key}>
                                        사진 영역{" "}
                                        {
                                          {
                                            width: "너비",
                                            height: "높이",
                                            x: "왼쪽",
                                            y: "위쪽",
                                          }[key]
                                        }{" "}
                                        · {box[key]}px
                                        <input
                                          type="range"
                                          min={
                                            key === "x" || key === "y" ? 0 : 1
                                          }
                                          max={max}
                                          value={box[key]}
                                          onChange={(e) => {
                                            const next = {
                                              ...box,
                                              [key]: +e.target.value,
                                            };
                                            next.x = Math.min(
                                              next.x,
                                              1080 - next.width,
                                            );
                                            next.y = Math.min(
                                              next.y,
                                              1350 - next.height,
                                            );
                                            patchCard({ frame: next });
                                          }}
                                        />
                                      </label>
                                    );
                                  },
                                )}
                                <button
                                  onClick={() => patchCard({ logo: undefined })}
                                >
                                  키비주얼 제거
                                </button>
                              </>
                            ) : (
                              <>
                                <h3>예술숲 로고</h3>
                                <CompanyAssets
                                  onInsert={async ({
                                    src,
                                    name,
                                    width,
                                    height,
                                  }) => {
                                    const scale = Math.min(
                                      280 / width,
                                      220 / height,
                                    );
                                    patchCard({
                                      logo: {
                                        src,
                                        name,
                                        width: width * scale,
                                        height: height * scale,
                                        x: 80,
                                        y: 1100,
                                      },
                                    });
                                    setStatus(
                                      "현재 카드에 로고를 넣었어요. 아래에서 크기와 위치를 조절하세요.",
                                    );
                                  }}
                                />
                                {card.logo && (
                                  <>
                                    <small>{card.logo.name}</small>
                                    <label>
                                      로고 크기
                                      <input
                                        aria-label="로고 크기"
                                        type="range"
                                        min="60"
                                        max={Math.min(
                                          800,
                                          (900 * card.logo.width) /
                                            card.logo.height,
                                        )}
                                        value={card.logo.width}
                                        onChange={(e) => {
                                          const width = +e.target.value,
                                            height =
                                              (width * card.logo!.height) /
                                              card.logo!.width;
                                          patchCard({
                                            logo: {
                                              ...card.logo!,
                                              width,
                                              height,
                                              x: Math.min(
                                                card.logo!.x,
                                                CARD_W - width,
                                              ),
                                              y: Math.min(
                                                card.logo!.y,
                                                CARD_H - height,
                                              ),
                                            },
                                          });
                                        }}
                                      />
                                    </label>
                                    <label>
                                      로고 좌우 위치
                                      <input
                                        aria-label="로고 좌우 위치"
                                        type="range"
                                        min="0"
                                        max={CARD_W - card.logo.width}
                                        value={card.logo.x}
                                        onChange={(e) =>
                                          patchCard({
                                            logo: {
                                              ...card.logo!,
                                              x: +e.target.value,
                                            },
                                          })
                                        }
                                      />
                                    </label>
                                    <label>
                                      로고 상하 위치
                                      <input
                                        aria-label="로고 상하 위치"
                                        type="range"
                                        min="0"
                                        max={CARD_H - card.logo.height}
                                        value={card.logo.y}
                                        onChange={(e) =>
                                          patchCard({
                                            logo: {
                                              ...card.logo!,
                                              y: +e.target.value,
                                            },
                                          })
                                        }
                                      />
                                    </label>
                                    <button
                                      onClick={() =>
                                        patchCard({ logo: undefined })
                                      }
                                    >
                                      로고 제거
                                    </button>
                                  </>
                                )}
                              </>
                            )}
                          </section>
                          <section>
                            <h3>배경</h3>
                            <button onClick={() => photoInput.current?.click()}>
                              {card.logo?.underlay
                                ? "사진 파일 선택"
                                : "내 사진으로 배경 바꾸기"}
                            </button>
                            {images.length > 0 && (
                              <label>
                                캔버스에 있는 사진
                                <select
                                  aria-label="캔버스 사진 선택"
                                  value=""
                                  onChange={(e) => {
                                    const src = images.find(
                                      (im) => im.id === e.target.value,
                                    )?.src;
                                    const id = card.id;
                                    if (src)
                                      task(async () =>
                                        patchCard(
                                          {
                                            photo: await normalizePhoto(src),
                                            focalX: 50,
                                            focalY: 50,
                                            zoom: 1,
                                          },
                                          id,
                                        ),
                                      );
                                  }}
                                >
                                  <option value="">사진 선택…</option>
                                  {images.map((im, i) => (
                                    <option key={im.id} value={im.id}>
                                      {i + 1}.{" "}
                                      {im.promptHint?.slice(0, 28) ||
                                        "캔버스 이미지"}
                                    </option>
                                  ))}
                                </select>
                              </label>
                            )}
                            <div className={styles.row}>
                              <label>
                                바탕색
                                <input
                                  aria-label="배경 색상"
                                  type="color"
                                  value={card.background}
                                  onChange={(e) =>
                                    patchCard({ background: e.target.value })
                                  }
                                />
                              </label>
                              <label>
                                포인트
                                <input
                                  aria-label="포인트 색상"
                                  type="color"
                                  value={card.accent}
                                  onChange={(e) =>
                                    patchCard({ accent: e.target.value })
                                  }
                                />
                              </label>
                            </div>
                            {card.photo && (
                              <>
                                <label>
                                  사진 어둡게 · {card.shade}%
                                  <input
                                    aria-label="사진 어둡게"
                                    type="range"
                                    min="0"
                                    max="85"
                                    value={card.shade}
                                    onChange={(e) =>
                                      patchCard({ shade: +e.target.value })
                                    }
                                  />
                                </label>
                                <label>
                                  사진 확대
                                  <input
                                    aria-label="사진 확대"
                                    type="range"
                                    min="1"
                                    max="3"
                                    step=".05"
                                    value={card.zoom}
                                    onChange={(e) =>
                                      patchCard({ zoom: +e.target.value })
                                    }
                                  />
                                </label>
                                <label>
                                  사진 좌우 위치
                                  <input
                                    aria-label="사진 좌우 위치"
                                    type="range"
                                    min="0"
                                    max="100"
                                    value={card.focalX}
                                    onChange={(e) =>
                                      patchCard({ focalX: +e.target.value })
                                    }
                                  />
                                </label>
                                <label>
                                  사진 상하 위치
                                  <input
                                    aria-label="사진 상하 위치"
                                    type="range"
                                    min="0"
                                    max="100"
                                    value={card.focalY}
                                    onChange={(e) =>
                                      patchCard({ focalY: +e.target.value })
                                    }
                                  />
                                </label>
                                <button
                                  onClick={() =>
                                    patchCard({ photo: undefined })
                                  }
                                >
                                  사진 제거
                                </button>
                              </>
                            )}
                            <details>
                              <summary>AI로 배경 만들기</summary>
                              <textarea
                                aria-label="배경 생성 설명"
                                value={prompt}
                                maxLength={2000}
                                placeholder="예: 초록 잔디 위 야외 음악 축제, 글자 없이"
                                onChange={(e) => setPrompt(e.target.value)}
                              />
                              <small>
                                기존 OpenAI 연결 사용 · 생성할 때 API 비용이
                                발생해요. 글씨는 바뀌지 않아요.
                              </small>
                              <button
                                disabled={!prompt.trim()}
                                onClick={() => {
                                  const id = card.id;
                                  task(async () => {
                                    const res = await fetch("/api/generate", {
                                      method: "POST",
                                      headers: {
                                        "Content-Type": "application/json",
                                      },
                                      body: JSON.stringify({
                                        provider: "openai",
                                        prompt: `${prompt}\nBackground photo for a 4:5 editorial card. Absolutely no text, letters, logos or watermarks.`,
                                        size: "1024x1536",
                                        quality: "medium",
                                        n: 1,
                                      }),
                                    });
                                    const result = await res.json();
                                    if (!res.ok)
                                      throw new Error(
                                        result.error ||
                                          "배경 생성에 실패했어요.",
                                      );
                                    if (!result.images?.[0])
                                      throw new Error("생성된 배경이 없어요.");
                                    patchCard(
                                      {
                                        photo: await normalizePhoto(
                                          result.images[0],
                                        ),
                                        focalX: 50,
                                        focalY: 50,
                                        zoom: 1,
                                      },
                                      id,
                                    );
                                    setStatus(
                                      "배경을 생성했어요. 글씨는 그대로 유지했어요.",
                                    );
                                  });
                                }}
                              >
                                이 카드 배경 1장 생성
                              </button>
                            </details>
                          </section>
                        </>
                      )}
                      <section>
                        <h3>글씨</h3>
                        <label>
                          선택 글상자 문단 정렬
                          <select
                            aria-label="문단 정렬"
                            disabled={!selectionIds.length}
                            value={selected?.align || "left"}
                            onChange={(e) =>
                              patchCard({
                                texts: card.texts.map((t) =>
                                  selectionIds.includes(t.id)
                                    ? {
                                        ...t,
                                        align: e.target
                                          .value as CardText["align"],
                                      }
                                    : t,
                                ),
                              })
                            }
                          >
                            <option value="left">왼쪽 정렬</option>
                            <option value="center">가운데 정렬</option>
                            <option value="right">오른쪽 정렬</option>
                          </select>
                        </label>
                        {selectionIds.length > 1 && (
                          <small>
                            문단 정렬은 선택한 글상자 모두에 적용돼요. 아래
                            문구·스타일은 마지막에 선택한 글상자를 수정해요.
                          </small>
                        )}
                        {selected && (
                          <>
                            <label>
                              글꼴 검색
                              <input
                                aria-label="카드뉴스 글꼴 검색"
                                placeholder="글꼴 이름으로 검색"
                                value={fontSearch}
                                onChange={(e) => setFontSearch(e.target.value)}
                              />
                            </label>
                            <FontSamples
                              fonts={localFonts}
                              query={fontSearch}
                              selected={selected}
                              apply={(fontFamily) =>
                                patchText(selected.id, { fontFamily })
                              }
                            />
                            <label>
                              글꼴
                              <select
                                aria-label="카드뉴스 글꼴"
                                value={selected.fontFamily || "Malgun Gothic"}
                                onChange={(e) => {
                                  const family = e.target.value,
                                    id = selected.id,
                                    cardId = card.id;
                                  task(async () => {
                                    if (
                                      family !== "Malgun Gothic" &&
                                      !(await ensureLocalFont(family))
                                    )
                                      throw new Error(
                                        "이 글꼴을 불러오지 못했어요. 다른 글꼴을 선택해 주세요.",
                                      );
                                    const target = current.current.cards.find(
                                      (c) => c.id === cardId,
                                    );
                                    if (target)
                                      patchCard(
                                        {
                                          texts: target.texts.map((t) =>
                                            t.id === id
                                              ? { ...t, fontFamily: family }
                                              : t,
                                          ),
                                        },
                                        cardId,
                                      );
                                    setStatus(
                                      "글꼴을 바꿨어요. 미리보기와 저장 이미지에 함께 적용돼요.",
                                    );
                                  });
                                }}
                              >
                                <option value="Malgun Gothic">
                                  맑은 고딕 (기본)
                                </option>
                                <optgroup label="터담 공통 · 17종">
                                  {sharedFonts
                                    .filter(
                                      (f) =>
                                        f.family === selected.fontFamily ||
                                        (f.family + " " + f.english)
                                          .toLowerCase()
                                          .includes(
                                            fontSearch.trim().toLowerCase(),
                                          ),
                                    )
                                    .map((f) => (
                                      <option key={f.family} value={f.family}>
                                        {f.family}
                                      </option>
                                    ))}
                                </optgroup>
                                <optgroup
                                  label={`내 PC 글꼴 · ${localFonts.length}개`}
                                >
                                  {localFonts
                                    .filter(
                                      (f) =>
                                        f.family !== "Malgun Gothic" &&
                                        (f.family === selected.fontFamily ||
                                          f.family
                                            .toLocaleLowerCase()
                                            .includes(
                                              fontSearch
                                                .trim()
                                                .toLocaleLowerCase(),
                                            )),
                                    )
                                    .map((f) => (
                                      <option key={f.family} value={f.family}>
                                        {f.family}
                                      </option>
                                    ))}
                                </optgroup>
                                {selected.fontFamily &&
                                  !sharedFace(selected.fontFamily) &&
                                  selected.fontFamily !== "Malgun Gothic" &&
                                  !localFonts.some(
                                    (f) => f.family === selected.fontFamily,
                                  ) && (
                                    <option value={selected.fontFamily}>
                                      {selected.fontFamily} (이 PC에 없음)
                                    </option>
                                  )}
                              </select>
                            </label>
                            <small>
                              공통 서체는 터담에서 설치 없이 열려요. 내 PC
                              글꼴은 다른 기기에 없을 수 있어요.
                            </small>
                            {deck.cards.some((c) =>
                              c.texts.some((t) => !sharedFace(t.fontFamily)),
                            ) && (
                              <button
                                onClick={() => {
                                  change({
                                    ...deck,
                                    cards: deck.cards.map((c) => ({
                                      ...c,
                                      texts: c.texts.map((t) =>
                                        sharedFace(t.fontFamily)
                                          ? t
                                          : {
                                              ...t,
                                              fontFamily:
                                                /명조|바탕|batang|serif/i.test(
                                                  t.fontFamily || "",
                                                )
                                                  ? "터담 나눔명조"
                                                  : t.size >= 65
                                                    ? "터담 검은고딕"
                                                    : bodyFace,
                                            },
                                      ),
                                    })),
                                  });
                                  setStatus(
                                    "전체 카드를 공통 서체로 바꿨어요. 줄바꿈을 확인해 주세요. 실행 취소로 되돌릴 수 있어요.",
                                  );
                                }}
                              >
                                전체 카드 공통 서체로 전환
                              </button>
                            )}
                            {fontWarning && (
                              <p role="alert" className={styles.warning}>
                                {fontWarning}
                              </p>
                            )}
                            <label>
                              {selected.role}
                              <textarea
                                aria-label="선택한 글씨 내용"
                                disabled={selected.locked}
                                value={selected.text}
                                maxLength={2000}
                                rows={5}
                                onChange={(e) =>
                                  patchText(selected.id, {
                                    text: e.target.value,
                                  })
                                }
                              />
                            </label>
                            <div className={styles.row}>
                              <label>
                                글자 크기
                                <input
                                  aria-label="글자 크기"
                                  type="number"
                                  min="16"
                                  max="140"
                                  value={selected.size}
                                  onChange={(e) =>
                                    patchText(selected.id, {
                                      size: Math.max(
                                        16,
                                        Math.min(140, +e.target.value || 16),
                                      ),
                                    })
                                  }
                                />
                              </label>
                              <label>
                                글자색
                                <input
                                  aria-label="글자 색상"
                                  type="color"
                                  value={selected.color}
                                  onChange={(e) =>
                                    patchText(selected.id, {
                                      color: e.target.value,
                                    })
                                  }
                                />
                              </label>
                            </div>
                            <label className={styles.inline}>
                              <input
                                type="checkbox"
                                checked={selected.bold}
                                onChange={(e) =>
                                  patchText(selected.id, {
                                    bold: e.target.checked,
                                  })
                                }
                              />
                              굵게
                            </label>
                            <label>
                              글상자 폭
                              <input
                                aria-label="글상자 폭"
                                type="range"
                                min="80"
                                max="1000"
                                value={selected.width}
                                onChange={(e) =>
                                  patchText(selected.id, {
                                    width: +e.target.value,
                                  })
                                }
                              />
                            </label>
                            <div className={styles.row}>
                              <label>
                                가로 위치
                                <input
                                  aria-label="글씨 가로 위치"
                                  type="number"
                                  min="0"
                                  max="1000"
                                  value={selected.x}
                                  onChange={(e) =>
                                    patchText(selected.id, {
                                      x: Math.max(
                                        0,
                                        Math.min(1000, +e.target.value),
                                      ),
                                    })
                                  }
                                />
                              </label>
                              <label>
                                세로 위치
                                <input
                                  aria-label="글씨 세로 위치"
                                  type="number"
                                  min="0"
                                  max="1250"
                                  value={selected.y}
                                  onChange={(e) =>
                                    patchText(selected.id, {
                                      y: Math.max(
                                        0,
                                        Math.min(1250, +e.target.value),
                                      ),
                                    })
                                  }
                                />
                              </label>
                            </div>
                            <button
                              onClick={() =>
                                patchCard({
                                  texts: card.texts.filter(
                                    (t) => t.id !== selected.id,
                                  ),
                                })
                              }
                            >
                              선택 글씨 삭제
                            </button>
                          </>
                        )}
                        <button
                          disabled={card.texts.length >= 12}
                          onClick={() => {
                            const id = cardId();
                            patchCard({
                              texts: [
                                ...card.texts,
                                {
                                  id,
                                  role: "추가 글씨",
                                  fontFamily: bodyFace,
                                  text: "새 문구",
                                  x: 80,
                                  y: 300,
                                  width: 920,
                                  size: 40,
                                  color: "#ffffff",
                                  bold: false,
                                },
                              ],
                            });
                            setSelection(id);
                          }}
                        >
                          + 글씨 추가
                        </button>
                      </section>
                    </>
                  )}
                </aside>
              </fieldset>
              <footer className={styles.footer}>
                <span role="status">
                  {busy ? "작업 중 · " : ""}
                  {status || saved}
                </span>
                {status && <span>{saved}</span>}
                <button disabled={busy} onClick={onClose}>
                  캔버스로 돌아가기
                </button>
              </footer>
            </>
          )}
          <input
            ref={photoInput}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            hidden
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (file) replacePhoto(file);
            }}
          />
          <input
            ref={projectInput}
            type="file"
            accept=".json"
            hidden
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (file)
                task(async () => {
                  if (file.size > 100 * 1024 * 1024)
                    throw new Error("작업 파일은 100MB 이하로 열 수 있어요.");
                  const raw = JSON.parse(await file.text());
                  const next = parseDeck(raw);
                  if (
                    raw.fixedTemplate === true &&
                    typeof raw.event === "string" &&
                    raw.event.trim()
                  ) {
                    return startCollection(
                      next,
                      raw.event.trim().slice(0, 65),
                      true,
                    );
                  }
                  if (work.locked)
                    return startCollection(next, work.event, false);
                  change(next);
                  setActive(0);
                  setSelection("");
                  setStatus(
                    "작업 파일을 열었어요. 글씨와 사진을 다시 수정할 수 있어요.",
                  );
                });
            }}
          />
        </div>
      </DialogContent>
    </Dialog>
  );
}
