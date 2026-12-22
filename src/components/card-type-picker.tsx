import { useEffect, useMemo, useRef, useState } from "react";
import { typeDeck, typeStyles, type TypeInput } from "@/lib/card-typography";
import { paintCard, type CardDeck, type NewsCard } from "@/lib/cardnews";
import { sharedFonts } from "@/lib/card-fonts";
import { ensureLocalFont } from "@/lib/local-fonts";
import s from "./cardnews-studio.module.css";

function Proof({ card }: { card: NewsCard }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (ref.current) paintCard(ref.current, card, 1, 1, null);
  }, [card]);
  return <canvas ref={ref} width={432} height={540} />;
}
export function TypePicker({
  busy,
  event,
  onPick,
  append,
  close,
}: {
  busy: boolean;
  event: string;
  onPick: (d: CardDeck, name: string, lock: boolean) => void;
  append?: (d: CardDeck) => void;
  close: () => void;
}) {
  const [form, set] = useState<TypeInput>({
    brand: "예술숲",
    title: "",
    copy: "",
    face: "",
    body: "",
    plain: false,
  });
  const [index, select] = useState(0),
    [preview, show] = useState(false);
  const [ready, mark] = useState(false),
    [error, fail] = useState("");
  const [data, update] = useState(form);
  const [folder, choose] = useState(
    event === "기본 작업" ? "회사 소식" : event,
  );
  useEffect(() => {
    let alive = true;
    Promise.all(sharedFonts.map((f) => ensureLocalFont(f.family))).then(
      (result) => {
        if (!alive) return;
        if (result.includes(false))
          fail("공통 서체를 모두 불러오지 못했어요. 다시 열어 주세요.");
        else mark(true);
      },
    );
    return () => {
      alive = false;
    };
  }, []);
  useEffect(() => {
    const id = setTimeout(() => update(form), 160);
    return () => clearTimeout(id);
  }, [form]);
  const choices = useMemo(
    () =>
      ready
        ? typeStyles.map((_, i) => {
            try {
              return typeDeck(i, data);
            } catch (e) {
              return (e as Error).message;
            }
          })
        : [],
    [data, ready],
  );
  const current = choices[index],
    deck = typeof current === "string" ? undefined : current;
  const pending = !ready || busy || data !== form;
  function field(k: keyof TypeInput, v: string | boolean) {
    set((prev) => ({ ...prev, [k]: v }));
  }
  return (
    <div className={s.picker}>
      <fieldset disabled={busy}>
        <h2>글만으로 만들기</h2>
        <p>
          제목이나 본문을 쓰면 모든 시안에 반영돼요. 긴 본문은 다음 장으로
          이어집니다.
        </p>
        <label>
          저장할 행사·분류
          <input
            list="cardEvents"
            maxLength={65}
            value={folder}
            onChange={(e) => choose(e.target.value)}
          />
        </label>
        <label>
          서명
          <input
            placeholder="비워 두면 생략"
            maxLength={50}
            value={form.brand}
            onChange={(e) => field("brand", e.target.value)}
          />
        </label>
        <label>
          제목
          <textarea
            rows={2}
            maxLength={80}
            placeholder="한 줄만 써도 돼요"
            value={form.title}
            onChange={(e) => field("title", e.target.value)}
          />
        </label>
        <label>
          본문
          <textarea
            rows={5}
            maxLength={2000}
            placeholder="날짜, 장소, 공지 등을 입력하세요"
            value={form.copy}
            onChange={(e) => field("copy", e.target.value)}
          />
        </label>
        <label className={s.inline}>
          <input
            type="checkbox"
            checked={form.plain}
            onChange={(e) => field("plain", e.target.checked)}
          />
          흰 바탕에 검은 글씨
        </label>
        <div className={s.row}>
          {(["face", "body"] as const).map((k) => (
            <label key={k}>
              {k === "face" ? "제목 서체" : "본문 서체"}
              <select
                value={form[k]}
                onChange={(e) => field(k, e.target.value)}
              >
                <option value="">추천 조합</option>
                {sharedFonts.map((f) => (
                  <option key={f.family} value={f.family}>
                    {f.name}
                  </option>
                ))}
              </select>
            </label>
          ))}
        </div>
      </fieldset>
      <div className={s.gallery} key={String(preview)}>
        {preview && deck
          ? deck.cards.map((c, i) => (
              <div key={c.id}>
                <Proof card={c} />
                {i + 1}장
              </div>
            ))
          : choices.map((d, i) => (
              <button
                key={i}
                aria-pressed={i === index}
                aria-label={typeStyles[i][0] + " 선택"}
                onClick={() => {
                  select(i);
                  show(false);
                }}
              >
                {typeof d === "string" ? (
                  <p>{d}</p>
                ) : (
                  <Proof card={d.cards[0]} />
                )}
                <span>
                  {typeStyles[i][0]}
                  {typeof d !== "string" && d.cards.length > 1
                    ? " · " + d.cards.length + "장"
                    : ""}
                </span>
              </button>
            ))}
      </div>
      <div className={s.pickBar}>
        <span role="status">
          {error ||
            (!ready
              ? "공통 서체 준비 중"
              : typeof current === "string"
                ? current
                : typeStyles[index][0] + " · " + current.cards.length + "장")}
        </span>
        <button onClick={close} disabled={busy}>
          취소
        </button>
        {(deck && deck.cards.length > 1) || preview ? (
          <button disabled={pending} onClick={() => show(!preview)}>
            {preview ? "전체 구도" : "모든 장 보기"}
          </button>
        ) : null}
        {append && (
          <button
            disabled={pending || !deck}
            onClick={() => deck && append(deck)}
          >
            현재 작업에 추가
          </button>
        )}
        <button
          disabled={pending || !deck || !folder.trim()}
          onClick={() => deck && onPick(deck, folder.trim(), false)}
        >
          자유 편집
        </button>
        <button
          className={s.primary}
          disabled={pending || !deck || !folder.trim()}
          onClick={() => deck && onPick(deck, folder.trim(), true)}
        >
          원본 고정하고 시작
        </button>
      </div>
    </div>
  );
}
