import { useEffect, useRef, useState } from "react";
import { prepare, Picker } from "./carousel-builder";
import { SeriesPicker } from "./card-series-picker";
import {
  collection,
  compose,
  series,
  eventNames,
  type Setup,
} from "@/lib/card-collections";
import { bodyFace, sharedFonts } from "@/lib/card-fonts";
import { ensureLocalFont } from "@/lib/local-fonts";
import { drawCard, readPhoto, type CardDeck } from "@/lib/cardnews";
import s from "./cardnews-studio.module.css";

function Sample({
  index,
  setup,
  fail,
}: {
  index: number;
  setup: Setup;
  fail: (msg: string) => void;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let live = true;
    const render = async () => {
      const canvas = document.createElement("canvas");
      canvas.width = 324;
      canvas.height = 405;
      const card = compose(index, setup, "feature");
      await drawCard(canvas, card, 1, 3);
      if (live) ref.current?.getContext("2d")?.drawImage(canvas, 0, 0);
    };
    const id = setTimeout(
      () => render().catch(() => live && fail("미리보기를 불러오지 못했어요.")),
      100,
    );
    return () => {
      live = false;
      clearTimeout(id);
    };
  }, [index, setup, fail]);
  return <canvas width={324} height={405} ref={ref} />;
}
export function CollectionPicker({
  event,
  initial,
  busy,
  onPick,
  close,
}: {
  event: boolean;
  initial: string;
  busy: boolean;
  onPick: (deck: CardDeck, name: string, lock: boolean) => void;
  close: () => void;
}) {
  const [auto, openAuto] = useState(false);
  const [setup, set] = useState<Setup>({
    brand: event ? initial : "예술숲",
    title: "",
    info: "",
    body: bodyFace,
  });
  const [index, choose] = useState(0),
    [error, fail] = useState(""),
    [loading, wait] = useState(true);
  const names = event ? eventNames : series.slice(0, 6).map((v) => v[0]);
  const needs = event && (!setup.art || !setup.brand.trim());
  useEffect(() => {
    let live = true;
    Promise.all(sharedFonts.map((f) => ensureLocalFont(f.family))).then(
      (results) => {
        if (!live) return;
        if (results.includes(false))
          fail("일부 공통 글꼴 파일을 읽지 못했어요. 새로 열어 주세요.");
        else wait(false);
      },
    );
    return () => {
      live = false;
    };
  }, []);
  async function upload(file: File, art: boolean) {
    wait(true);
    fail("");
    try {
      if (art) {
        if (
          !/^image\/(jpeg|png|webp)$/.test(file.type) ||
          file.size > 20 * 1024 * 1024
        )
          throw Error("20MB 이하의 PNG, JPG, WebP 이미지를 선택하세요.");
        const url = URL.createObjectURL(file);
        try {
          const { image, ink, paper } = await prepare(url);
          set((prev) => ({
            ...prev,
            art: image,
            ink,
            paper,
            region: undefined,
          }));
        } finally {
          URL.revokeObjectURL(url);
        }
      } else {
        const photo = await readPhoto(file);
        set((prev) => ({ ...prev, photo }));
      }
    } catch (e) {
      fail((e as Error).message);
    } finally {
      wait(false);
    }
  }
  const patch = (v: Partial<Setup>) => set((prev) => ({ ...prev, ...v }));
  const file = (isArt: boolean) => (
    <label>
      {isArt ? "포스터·키비주얼" : "대표 사진 (선택)"}
      <input
        type="file"
        accept="image/png,image/jpeg,image/webp"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void upload(f, isArt);
          e.target.value = "";
        }}
      />
    </label>
  );
  function start(lock: boolean) {
    try {
      onPick(
        collection(index, setup),
        event ? setup.brand.trim() : "회사 소식",
        lock,
      );
    } catch (e) {
      fail((e as Error).message);
    }
  }
  if (auto)
    return (
      <SeriesPicker
        seed={setup}
        initial={setup.brand}
        busy={busy}
        close={() => openAuto(false)}
        onPick={onPick}
      />
    );
  return (
    <div className={s.picker}>
      <fieldset disabled={busy || loading}>
        <h2>{event ? "행사 키비주얼" : "회사 소식"}</h2>
        {event && (
          <button className={s.primary} onClick={() => openAuto(true)}>
            키비주얼로 자동 디자인
          </button>
        )}
        <p>
          {event
            ? "포스터의 색과 그림을 이어 쓰세요. 원본을 고정하면 이후에는 문구와 사진만 바뀝니다."
            : "용도별로 표지와 본문, 마무리 카드가 준비됩니다. 기존 작업은 보관돼요."}
        </p>
        <label>
          {event ? "행사 이름" : "회사 이름"}
          <input
            placeholder={event ? "기존 행사명 또는 새 이름" : "예술숲"}
            maxLength={65}
            value={setup.brand}
            onChange={(e) => patch({ brand: e.target.value })}
            list={event ? "cardEvents" : undefined}
          />
        </label>
        {event && file(true)}
        {setup.art && (
          <details className={s.crop}>
            <summary>포스터에서 공통 장식 선택</summary>
            <Picker
              single
              art={{ image: setup.art, ink: setup.ink!, paper: setup.paper! }}
              regions={setup.region ? [setup.region] : []}
              change={(regions) => patch({ region: regions[0] })}
            />
          </details>
        )}
        {file(false)}
        {setup.photo && (
          <button onClick={() => patch({ photo: undefined })}>
            대표 사진 빼기
          </button>
        )}
        <label>
          카드 제목
          <input
            maxLength={55}
            value={setup.title}
            placeholder={event ? "프로그램 소개" : "구도별 예시 사용"}
            onChange={(e) => patch({ title: e.target.value })}
          />
        </label>
        {event && (
          <label>
            부제·출연진
            <input
              maxLength={50}
              value={setup.artist || ""}
              placeholder="선택 입력"
              onChange={(e) => patch({ artist: e.target.value })}
            />
          </label>
        )}
        <label>
          안내 문구
          <input
            maxLength={95}
            value={setup.info}
            placeholder="날짜 · 장소 등"
            onChange={(e) => patch({ info: e.target.value })}
          />
        </label>
        <div className={s.row}>
          {(["face", "body"] as const).map((k) => (
            <label key={k}>
              {k === "face" ? "제목 서체" : "본문 서체"}
              <select
                value={setup[k] || ""}
                onChange={(e) => patch({ [k]: e.target.value })}
              >
                {k === "face" && <option value="">추천 조합</option>}
                {sharedFonts.map((f) => (
                  <option key={f.family} value={f.family}>
                    {f.name}
                  </option>
                ))}
              </select>
            </label>
          ))}
        </div>
        {setup.art && (
          <div className={s.row}>
            {(["ink", "paper"] as const).map((k) => (
              <label key={k}>
                {k === "ink" ? "진한 색" : "밝은 색"}
                <input
                  type="color"
                  value={setup[k]}
                  onChange={(e) => patch({ [k]: e.target.value })}
                />
              </label>
            ))}
          </div>
        )}
      </fieldset>
      <div className={s.gallery}>
        {event && !setup.art ? (
          <div className={s.empty}>
            포스터를 선택하면 여섯 가지 구도에 적용해 보여드려요.
          </div>
        ) : (
          !loading &&
          names.map((name, i) => (
            <button
              key={name}
              aria-pressed={i === index}
              aria-label={name + " 선택"}
              onClick={() => choose(i)}
            >
              <Sample index={i} setup={setup} fail={fail} />
              <span>{name}</span>
            </button>
          ))
        )}
      </div>
      <div className={s.pickBar}>
        <span role="status">
          {error ||
            (loading
              ? "자료를 읽고 있어요…"
              : needs
                ? "행사 이름과 키비주얼을 넣어 주세요."
                : names[index] + " · " + (event ? "4장" : "3장"))}
        </span>
        <button disabled={busy} onClick={close}>
          취소
        </button>
        <button
          disabled={!!needs || busy || loading}
          onClick={() => start(false)}
        >
          자유 편집
        </button>
        <button
          className={s.primary}
          disabled={!!needs || busy || loading}
          onClick={() => start(true)}
        >
          원본 고정하고 시작
        </button>
      </div>
    </div>
  );
}
