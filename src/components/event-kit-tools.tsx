import { useState, useRef } from "react";
import { Button } from "@/components/ui/button";
import type { FocusDocument } from "./poster-focus-editor";
import { identityFrom, type Destination, type Identity } from "@/lib/event-kit";
export function EventKitTools({
  doc,
  create,
  snapshot,
  busy,
  setBusy,
}: {
  doc: FocusDocument;
  snapshot: () => string;
  create?: (k: Identity, destination: Destination) => Promise<void>;
  busy: boolean;
  setBusy: (b: boolean) => void;
}) {
  const [k, setK] = useState(() => identityFrom(doc)),
    [msg, setMsg] = useState("");
  const [open, setOpen] = useState(false);
  const latest = useRef(doc);
  latest.current = doc;
  async function run(generate: Destination | "analyze") {
    setBusy(true);
    setMsg("");
    try {
      if (generate === "analyze") {
        const res = await fetch("/api/ocr", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ mode: "identity", image: snapshot() }),
        });
        const info = await res.json();
        if (!res.ok) throw Error(info.error);
        if (doc !== latest.current)
          throw Error("포스터가 바뀌었어요. 다시 분석해 주세요.");
        setK((prev) => ({ ...prev, ...info }));
        setMsg("분석한 색상과 디자인 방향을 확인하세요.");
        return;
      }

      if (!k.title.trim() || !k.date.trim() || !k.venue.trim())
        throw Error("행사명, 일시, 장소를 입력하세요.");
      await create?.(k, generate);
      setMsg("인쇄물 스튜디오에 전달했습니다. 각 면에서 디자인을 시작하세요.");
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "작업을 완료하지 못했습니다.");
    } finally {
      setBusy(false);
    }
  }
  if (!create) return null;
  return (
    <div className="space-y-2 rounded-xl border p-3 text-xs">
      <Button
        className="w-full"
        disabled={busy}
        onClick={() => setOpen(!open)}
        aria-expanded={open}
      >
        이 디자인으로 홍보물 만들기
      </Button>
      {open && (
        <div className="space-y-2">
          <Button
            className="w-full"
            variant="outline"
            disabled={busy}
            onClick={() => run("analyze")}
          >
            AI로 색상·서체·구도 분석
          </Button>
          <p>분석할 때만 포스터 미리보기를 OpenAI에 전송합니다.</p>
          <label>
            디자인 방향
            <textarea
              className="w-full border rounded-md bg-background p-2"
              rows={3}
              value={k.mood || ""}
              maxLength={240}
              onChange={(e) => setK({ ...k, mood: e.target.value })}
            />
          </label>
          {(
            [
              ["title", "행사명"],
              ["date", "일시"],
              ["venue", "장소"],
              ["tagline", "한 줄 소개"],
              ["intro", "초대 문구"],
            ] as const
          ).map(([field, label]) => (
            <label className="block" key={field}>
              {label}
              <input
                className="w-full border rounded-md bg-background p-2"
                value={k[field]}
                maxLength={field === "intro" ? 60 : 48}
                onChange={(e) => setK({ ...k, [field]: e.target.value })}
              />
            </label>
          ))}
          <label className="block">
            리플렛 안쪽 소개
            <textarea
              rows={4}
              className="w-full border rounded-md bg-background p-2"
              value={k.story || ""}
              placeholder="리플렛에 사용할 문구"
              maxLength={160}
              onChange={(e) => setK({ ...k, story: e.target.value })}
            />
          </label>
          <div className="flex gap-3">
            {(["ink", "gold"] as const).map((f) => (
              <label key={f}>
                {f === "ink" ? "바탕" : "강조"}{" "}
                <input
                  type="color"
                  value={k[f]}
                  onChange={(e) => setK({ ...k, [f]: e.target.value })}
                />
              </label>
            ))}
          </div>
          <label className="block">
            제목 서체
            <select
              className="w-full rounded border bg-background p-2"
              value={k.font}
              onChange={(e) => setK({ ...k, font: e.target.value })}
            >
              {Array.from(
                new Set([
                  k.font,
                  ...doc.texts.map((t) => t.fontFamily),
                  "serif",
                  "sans-serif",
                ]),
              ).map((f) => (
                <option key={f}>{f}</option>
              ))}
            </select>
          </label>
          <p>
            보이는 그림과 행사 정보를 이어서 사용합니다. 인쇄물은 새 창에서
            열립니다.
          </p>
          <div className="flex flex-wrap gap-1">
            {(["cards", "fabric", "fold"] as const).map((dest) => (
              <Button
                size="sm"
                key={dest}
                disabled={busy}
                onClick={() => run(dest)}
              >
                {{ cards: "카드뉴스", fabric: "현수막", fold: "리플렛" }[dest]}
              </Button>
            ))}
          </div>
        </div>
      )}
      {(msg || busy) && <p role="status">{busy ? "처리 중…" : msg}</p>}
    </div>
  );
}
