import { useState, useRef, useEffect } from "react";
import { composePage, compositions, usesPhoto } from "@/lib/card-composition";
import {
  imageFrom,
  paintCard,
  ensureCardFonts,
  type NewsCard,
} from "@/lib/cardnews";
import s from "./cardnews-studio.module.css";

export function PresetGallery({
  card,
  choose,
}: {
  card: NewsCard;
  choose: (n: string) => void;
}) {
  const [open, show] = useState(false),
    [group, filter] = useState("전체"),
    [error, fail] = useState(false);
  const grid = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    let live = true;
    const preview = async () => {
      await ensureCardFonts(card);
      const photo = card.photo ? await imageFrom(card.photo) : null,
        logo = card.logo ? await imageFrom(card.logo.src) : null;
      const extras = await Promise.all(
        (card.decorations || []).map((a) => imageFrom(a.src)),
      );
      if (!live) return;
      const list = Array.from(grid.current!.querySelectorAll("canvas"));
      for (const c of list) {
        if (!live) return;
        const page = composePage(card, c.dataset.preset!);
        paintCard(c, page, 1, 1, photo, logo, extras);
        if (!photo && !page.typeOnly && page.frame) {
          const g = c.getContext("2d")!,
            f = page.frame;
          g.save();
          g.scale(0.2, 0.2);
          g.fillStyle = page.shade ? "rgba(25,42,62,.18)" : "#91a69e";
          g.fillRect(f.x, f.y, f.width, f.height);
          g.fillStyle = "#fff";
          g.font = "bold 38px sans-serif";
          g.textAlign = "center";
          g.fillText("사진", f.x + f.width / 2, f.y + f.height / 2);
          g.restore();
        }
      }
    };
    preview().catch(() => {
      if (live) fail(true);
    });
    return () => {
      live = false;
    };
  }, [open, card, group]);
  return (
    <>
      <button
        type="button"
        disabled={card.photoLocked}
        onClick={() => {
          show(true);
          fail(false);
        }}
      >
        프리셋 {compositions.length}종 보기
      </button>
      {open && (
        <div
          className={s.presets}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              e.stopPropagation();
              show(false);
            }
          }}
        >
          <div className={s.presetBar}>
            <strong>이 장에 적용할 디자인</strong>
            {["전체", "사진형", "글 중심형"].map((n) => (
              <button
                key={n}
                aria-pressed={n === group}
                onClick={() => {
                  filter(n);
                  grid.current?.scrollTo(0, 0);
                }}
              >
                {n}
              </button>
            ))}
            <button autoFocus onClick={() => show(false)}>
              목록 닫기
            </button>
          </div>
          {error && (
            <p role="alert">
              사진을 읽지 못했습니다. 원본 파일을 확인해 주세요.
            </p>
          )}
          <div ref={grid} className={s.presetList}>
            {compositions
              .filter(
                (n) =>
                  group === "전체" || usesPhoto(n) === (group === "사진형"),
              )
              .map((n) => (
                <button
                  key={n}
                  aria-label={n + " 적용"}
                  aria-pressed={card.composition === n}
                  onClick={() => {
                    choose(n);
                    show(false);
                  }}
                >
                  <canvas data-preset={n} width={216} height={270} />
                  {n}
                </button>
              ))}
          </div>
        </div>
      )}
    </>
  );
}
