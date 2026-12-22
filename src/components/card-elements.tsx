import { useRef, useState } from "react";
import {
  cardId,
  imageFrom,
  type Artwork,
  type NewsCard,
  type CardText,
} from "@/lib/cardnews";
import { purposes, compositions, composePage } from "@/lib/card-composition";
import styles from "./cardnews-studio.module.css";
import { PresetGallery } from "./card-preset-gallery";

export function CardElements({
  card,
  patch,
  selected,
  focus,
  pick,
  photo,
  locked,
  busy,
  run,
  spread,
}: {
  spread: (marks: Artwork[]) => void;
  card: NewsCard;
  patch: (v: Partial<NewsCard>) => void;
  selected?: CardText;
  focus: number;
  pick: (i: number) => void;
  photo: () => void;
  locked: boolean;
  busy: boolean;
  run: (fn: () => Promise<void>) => Promise<void>;
}) {
  const logo = useRef<HTMLInputElement>(null),
    role = useRef("");
  const input = useRef<HTMLInputElement>(null);
  const [replace, swap] = useState(false);
  const layers = card.decorations || [],
    a = layers[focus],
    isPhoto = focus === -1 && !!card.photo && !card.typeOnly;
  const box = isPhoto ? card.frame : a;
  const fixed = isPhoto ? card.photoLocked : a?.locked;
  function change(v: Partial<NonNullable<NewsCard["frame"]>>) {
    if (!box) return;
    if (isPhoto)
      patch({ frame: { ...box, fit: card.frame?.fit || false, ...v } });
    else
      patch({
        decorations: layers.map((x, i) => (i === focus ? { ...x, ...v } : x)),
      });
  }
  function apply(purpose: string, layout: string) {
    const next = composePage(card, layout);
    patch({ ...next, purpose });
    pick(-2);
  }
  function upload(file: File, kind = "") {
    const pos = kind ? -1 : replace ? focus : -1;
    void run(async () => {
      if (
        file.size > 20 * 1024 * 1024 ||
        !/^image\/(jpeg|png|webp|svg\+xml)$/.test(file.type)
      )
        throw Error("20MB 이하의 PNG, JPG, WebP, SVG를 선택하세요.");
      const url = URL.createObjectURL(file);
      try {
        const im = await imageFrom(url),
          canvas = document.createElement("canvas");
        if (!im.width || !im.height)
          throw Error("이미지 크기를 확인해 주세요.");
        const scale = Math.min(
          file.type === "image/svg+xml" ? 10 : 1,
          (kind && kind !== "추가 이미지" ? 720 : 1350) /
            Math.max(im.width, im.height),
        );
        canvas.width = Math.max(1, Math.round(im.width * scale));
        canvas.height = Math.max(1, Math.round(im.height * scale));
        canvas
          .getContext("2d")!
          .drawImage(im, 0, 0, canvas.width, canvas.height);
        const src = canvas.toDataURL("image/png"),
          name = file.name.slice(0, 150);
        if (kind && kind !== "추가 이미지") {
          const factor = Math.min(194 / im.width, 84 / im.height);
          const width = Math.max(1, Math.round(im.width * factor)),
            height = Math.max(1, Math.round(im.height * factor));
          const count = layers.filter(
            (v) => v.markId && v.name === kind,
          ).length;
          const mark = {
            name: kind,
            src,
            markId: cardId(),
            width,
            height,
            x: kind === "회사 로고" ? 64 : 1016 - width,
            y: 1170 - count * 90,
          };
          patch({ decorations: [...layers, mark] });
          pick(layers.length);
        } else if (pos >= 0)
          patch({
            decorations: layers.map((v, i) =>
              i === pos
                ? {
                    ...v,
                    src,
                    name: v.markId ? v.name : name,
                    ...(v.markId
                      ? {
                          height: Math.max(
                            1,
                            Math.min(
                              1350 - v.y,
                              Math.round((v.width * im.height) / im.width),
                            ),
                          ),
                          width: Math.max(
                            1,
                            Math.min(
                              v.width,
                              Math.round(((1350 - v.y) * im.width) / im.height),
                            ),
                          ),
                        }
                      : {}),
                  }
                : v,
            ),
          });
        else {
          const w = Math.max(
              1,
              Math.round((480 * im.width) / Math.max(im.width, im.height)),
            ),
            h = Math.max(
              1,
              Math.round((480 * im.height) / Math.max(im.width, im.height)),
            );
          patch({
            decorations: [
              ...layers,
              {
                name,
                src,
                width: w,
                height: h,
                x: (1080 - w) / 2,
                y: (1350 - h) / 2,
              },
            ],
          });
          pick(layers.length);
        }
      } finally {
        URL.revokeObjectURL(url);
      }
    });
  }
  return (
    <section>
      {!locked && (
        <>
          <div className={styles.textTabs}>
            {["회사 로고", "기관 CI", "이미지"].map((kind) => (
              <button
                key={kind}
                disabled={busy || layers.length >= 12}
                onClick={() => {
                  role.current = kind;
                  logo.current?.click();
                }}
              >
                + {kind}
              </button>
            ))}
            <input
              ref={logo}
              hidden
              aria-label="로고·CI·이미지 파일"
              type="file"
              accept="image/png,image/jpeg,image/webp,image/svg+xml"
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (file) {
                  if (role.current === "이미지") {
                    swap(false);
                    upload(file, "추가 이미지");
                  } else upload(file, role.current);
                }
              }}
            />
            {layers.some((v) => v.markId) && (
              <button
                disabled={busy}
                onClick={() => spread(layers.filter((v) => !!v.markId))}
              >
                로고·CI 전 장 적용
              </button>
            )}
          </div>
          <PresetGallery
            card={card}
            choose={(n) => apply(card.purpose || "공연 소개", n)}
          />
          <div className={styles.row}>
            <label>
              페이지 유형
              <select
                aria-label="페이지 유형"
                disabled={card.photoLocked}
                value={card.purpose || ""}
                onChange={(e) =>
                  apply(e.target.value, purposes[e.target.value])
                }
              >
                <option value="" disabled>
                  유형 선택
                </option>
                {Object.keys(purposes).map((k) => (
                  <option key={k}>{k}</option>
                ))}
              </select>
            </label>
            <label>
              이 장의 구도
              <select
                aria-label="이 장의 구도"
                disabled={card.photoLocked}
                value={card.composition || ""}
                onChange={(e) =>
                  apply(card.purpose || "공연 소개", e.target.value)
                }
              >
                <option disabled value="">
                  기존 구도
                </option>
                {compositions.map((k) => (
                  <option key={k}>{k}</option>
                ))}
              </select>
            </label>
          </div>
          {card.photoLocked && (
            <small>사진 잠금을 풀면 구도를 바꿀 수 있어요.</small>
          )}
        </>
      )}
      <div className={styles.textTabs}>
        {!card.typeOnly && (
          <button
            disabled={busy}
            aria-pressed={isPhoto}
            onClick={() => (card.photo ? pick(-1) : photo())}
          >
            {card.photo ? "사진" : "사진 넣기"}
            {card.photoLocked ? " 🔒" : ""}
          </button>
        )}
        {layers.map((v, i) => (
          <button
            key={i}
            title={v.name}
            aria-pressed={i === focus}
            onClick={() => pick(i)}
          >
            {v.markId
              ? v.name +
                " " +
                layers.slice(0, i + 1).filter((t) => t.name === v.name).length
              : v.name.startsWith("시리즈 삽화")
                ? "삽화"
                : "장식 " + (i + 1)}
            {v.locked ? " 🔒" : ""}
          </button>
        ))}
        {!locked && (
          <button
            disabled={busy || layers.length >= 12}
            onClick={() => {
              swap(false);
              input.current?.click();
            }}
          >
            + 장식
          </button>
        )}
      </div>
      <input
        hidden
        aria-label="장식 파일"
        ref={input}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/svg+xml"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) upload(f);
          e.target.value = "";
        }}
      />
      {!locked && selected && (
        <button
          onClick={() =>
            patch({
              texts: card.texts.map((t) =>
                t.id === selected.id ? { ...t, locked: !t.locked } : t,
              ),
            })
          }
        >
          {selected.role} {selected.locked ? "잠금 해제" : "잠금"}
        </button>
      )}
      {(isPhoto || a) && (
        <>
          <div className={styles.textTabs}>
            {!locked && (
              <button
                onClick={() =>
                  patch(
                    isPhoto
                      ? { photoLocked: !fixed }
                      : {
                          decorations: layers.map((v, i) =>
                            i === focus ? { ...v, locked: !fixed } : v,
                          ),
                        },
                  )
                }
              >
                {fixed ? "잠금 해제" : "요소 잠금"}
              </button>
            )}
            <button
              disabled={!!fixed || busy}
              onClick={() => {
                if (isPhoto) photo();
                else {
                  swap(true);
                  input.current?.click();
                }
              }}
            >
              {isPhoto
                ? "선택 사진 교체"
                : a?.markId
                  ? "로고·CI 교체"
                  : "장식 교체"}
            </button>
            {!locked && (
              <button
                disabled={!!fixed || busy}
                onClick={() => {
                  patch(
                    isPhoto
                      ? { photo: undefined }
                      : { decorations: layers.filter((_, i) => i !== focus) },
                  );
                  pick(-2);
                }}
              >
                요소 삭제
              </button>
            )}
          </div>
          {box && !locked && !fixed && (
            <>
              <label>
                요소 크기
                <input
                  aria-label="요소 크기"
                  type="range"
                  min={Math.min(40, box.width)}
                  max={Math.floor(
                    Math.min(1080, (1350 * box.width) / box.height),
                  )}
                  value={box.width}
                  onChange={(e) => {
                    const width = +e.target.value,
                      height = Math.max(
                        1,
                        Math.min(
                          1350,
                          Math.round((width * box.height) / box.width),
                        ),
                      );
                    change({
                      width,
                      height,
                      x: Math.min(box.x, 1080 - width),
                      y: Math.min(box.y, 1350 - height),
                    });
                  }}
                />
              </label>
              {(["x", "y"] as const).map((k) => (
                <label key={k}>
                  {k === "x" ? "요소 좌우" : "요소 상하"}
                  <input
                    type="range"
                    min={0}
                    max={k === "x" ? 1080 - box.width : 1350 - box.height}
                    value={box[k]}
                    onChange={(e) => change({ [k]: +e.target.value })}
                  />
                </label>
              ))}
              {!isPhoto && layers.length > 1 && (
                <div className={styles.row}>
                  {[-1, 1].map((d) => (
                    <button
                      key={d}
                      disabled={!layers[focus + d] || layers[focus + d].locked}
                      onClick={() => {
                        const list = layers.slice();
                        list.splice(focus + d, 0, ...list.splice(focus, 1));
                        patch({ decorations: list });
                        pick(focus + d);
                      }}
                    >
                      {d < 0 ? "한 칸 뒤로" : "한 칸 앞으로"}
                    </button>
                  ))}
                </div>
              )}
            </>
          )}
        </>
      )}
    </section>
  );
}
