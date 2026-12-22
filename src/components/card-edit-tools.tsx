import { useState } from "react";
import {
  AlignLeft,
  AlignCenter,
  AlignRight,
  Bold,
  Copy,
  Type,
  ImagePlus,
  Square,
  Circle,
  Minus,
  Star,
  Trash2,
  Lock,
  Unlock,
} from "lucide-react";
import {
  cardId,
  type NewsCard,
  type CardText,
  type Artwork,
} from "@/lib/cardnews";
import { sharedFonts, bodyFace } from "@/lib/card-fonts";
import s from "./cardnews-studio.module.css";

const shapes = ["사각형", "원", "선", "별"];
function shape(kind: number, color: string): Artwork {
  const c = document.createElement("canvas");
  c.width = 600;
  c.height = kind === 2 ? 20 : kind === 0 ? 340 : 600;
  const g = c.getContext("2d")!;
  g.fillStyle = color;
  if (kind === 1) g.arc(300, 300, 300, 0, Math.PI * 2);
  else if (kind === 3) {
    for (let i = 0; i < 10; i++) {
      const r = i % 2 ? 133 : 299,
        a = (Math.PI * i) / 5;
      g.lineTo(300 + r * Math.sin(a), 300 - r * Math.cos(a));
    }
    g.closePath();
  } else g.rect(0, 0, c.width, c.height);
  g.fill();
  return {
    name: shapes[kind],
    src: c.toDataURL("image/png"),
    x: 390,
    y: 540,
    width: 300,
    height: c.height / 2,
  };
}

export function EditTools({
  card,
  t,
  patch,
  select,
  pick,
  photo,
  focus,
}: {
  card: NewsCard;
  t?: CardText;
  patch: (p: Partial<NewsCard>) => void;
  select: (id: string[]) => void;
  pick: (i: number) => void;
  photo: () => void;
  focus: number;
}) {
  const [color, ink] = useState("#de694f");
  const layers = card.decorations || [],
    a = layers[focus];
  function update(props: Partial<CardText>) {
    patch({
      texts: card.texts.map((v) => (v.id === t?.id ? { ...v, ...props } : v)),
    });
  }
  function add(copy: boolean) {
    const id = cardId();
    const text: CardText =
      copy && t
        ? {
            ...t,
            id,
            locked: false,
            x: Math.min(1080 - t.width, t.x + 24),
            y: Math.min(1150, t.y + 36),
          }
        : {
            id,
            role: "추가 글씨",
            text: "새 문구",
            fontFamily: bodyFace,
            x: 80,
            y: 315,
            width: 920,
            size: 58,
            color:
              card.seriesColors?.back === card.background
                ? card.seriesColors.ink
                : card.seriesColors?.back || card.accent,
            bold: true,
          };
    patch({ texts: [...card.texts, text] });
    select([id]);
  }
  return (
    <div className={s.quick}>
      <div className={s.toolLine}>
        <button
          title="글상자 추가"
          aria-label="글상자 추가"
          disabled={card.texts.length >= 12}
          onClick={() => add(false)}
        >
          <Type />
          글씨
        </button>
        <button
          title="사진 파일 선택"
          aria-label="사진 파일 선택"
          disabled={card.photoLocked}
          onClick={photo}
        >
          <ImagePlus />
          사진
        </button>
        <span />
        {[Square, Circle, Minus, Star].map((Icon, k) => (
          <button
            key={k}
            title={shapes[k] + " 추가"}
            aria-label={shapes[k] + " 추가"}
            disabled={layers.length >= 12}
            onClick={() => {
              patch({ decorations: [...layers, shape(k, color)] });
              pick(layers.length);
            }}
          >
            <Icon />
          </button>
        ))}
        <input
          type="color"
          aria-label="도형 색"
          title="도형 색"
          value={color}
          onChange={(e) => {
            ink(e.target.value);
            const k = a ? shapes.indexOf(a.name) : -1;
            if (k >= 0 && !a.locked)
              patch({
                decorations: layers.map((l, i) =>
                  i === focus ? { ...l, src: shape(k, e.target.value).src } : l,
                ),
              });
          }}
        />
      </div>
      {t && (
        <div className={s.toolLine}>
          <select
            disabled={t.locked}
            aria-label="빠른 글꼴"
            value={t.fontFamily || ""}
            onChange={(e) => update({ fontFamily: e.target.value })}
          >
            {!sharedFonts.some((f) => f.family === t.fontFamily) && (
              <option value={t.fontFamily || ""}>
                {t.fontFamily || "기본"}
              </option>
            )}
            {sharedFonts.map((f) => (
              <option key={f.family} value={f.family}>
                {f.name}
              </option>
            ))}
          </select>
          <input
            key={t.id + "-" + t.size}
            aria-label="빠른 글자 크기"
            disabled={t.locked}
            type="number"
            min="16"
            max="140"
            defaultValue={t.size}
            onKeyDown={(e) => {
              if (e.key === "Enter") e.currentTarget.blur();
            }}
            onBlur={(e) => {
              const n = Math.min(140, Math.max(16, Number(e.target.value)));
              if (t.size !== n) update({ size: n });
              e.target.value = String(n);
            }}
          />
          <input
            type="color"
            aria-label="빠른 글자색"
            disabled={t.locked}
            value={t.color}
            onChange={(e) => update({ color: e.target.value })}
          />
          <button
            disabled={t.locked}
            aria-label="굵게 전환"
            title="굵게"
            aria-pressed={t.bold}
            onClick={() => update({ bold: !t.bold })}
          >
            <Bold />
          </button>
          {[AlignLeft, AlignCenter, AlignRight].map((Icon, k) => {
            const align = (["left", "center", "right"] as const)[k],
              label = ["왼쪽", "가운데", "오른쪽"][k] + " 문단 정렬";
            return (
              <button
                disabled={t.locked}
                aria-label={label}
                title={label}
                key={align}
                aria-pressed={(t.align || "left") === align}
                onClick={() => update({ align })}
              >
                <Icon />
              </button>
            );
          })}
          <button
            disabled={card.texts.length >= 12}
            aria-label="글상자 복제"
            title="글상자 복제"
            onClick={() => add(true)}
          >
            <Copy />
          </button>
          <button
            aria-label="글상자 잠금 전환"
            title={t.locked ? "잠금 해제" : "잠금"}
            onClick={() => update({ locked: !t.locked })}
          >
            {t.locked ? <Lock /> : <Unlock />}
          </button>
          <button
            aria-label="글상자 삭제"
            title="글상자 삭제"
            disabled={t.locked}
            onClick={() => {
              patch({ texts: card.texts.filter((v) => v.id !== t.id) });
              select([]);
            }}
          >
            <Trash2 />
          </button>
        </div>
      )}
      {t && !t.locked && (
        <div className={s.spacing}>
          <label>
            자간 {t.tracking ?? 0}
            <input
              aria-label="자간"
              type="range"
              min={-5}
              max={20}
              value={t.tracking ?? 0}
              onChange={(e) => update({ tracking: +e.target.value })}
            />
          </label>
          <label>
            행간 {t.leading ?? 1.35}
            <input
              aria-label="행간"
              type="range"
              min={1}
              max={2.2}
              step={0.05}
              value={t.leading ?? 1.35}
              onChange={(e) => update({ leading: +e.target.value })}
            />
          </label>
        </div>
      )}
    </div>
  );
}
