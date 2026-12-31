import { useState, useRef } from "react";
import { Button } from "@/components/ui/button";
import type { FocusDocument } from "./poster-focus-editor";
import { identityFrom, type Destination, type Identity } from "@/lib/event-kit";
export function EventKitTools({
  doc,
  change,
  create,
  snapshot,
  busy,
  setBusy,
}: {
  doc: FocusDocument;
  change: (d: FocusDocument) => void;
  snapshot: () => string;
  create?: (k: Identity, destination: Destination) => Promise<void>;
  busy: boolean;
  setBusy: (b: boolean) => void;
}) {
  const [k, setK] = useState(() => identityFrom(doc)),
    [msg, setMsg] = useState(""),
    [request, setRequest] = useState("");
  const [open, setOpen] = useState(false);
  const b = doc.bounds;
  const latest = useRef(doc);
  latest.current = doc;
  async function run(generate: Destination | "analyze" | false) {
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
      if (generate) {
        if (!k.title.trim() || !k.date.trim() || !k.venue.trim())
          throw Error("행사명, 일시, 장소를 입력하세요.");
        await create?.(k, generate);
        setMsg(
          "인쇄물 스튜디오에 전달했습니다. 각 면에서 디자인을 시작하세요.",
        );
        return;
      }
      const layers = [...doc.images, ...doc.texts]
        .filter((i) => !i.locked)
        .map((i) => ({
          id: i.id,
          kind: "text" in i ? "text" : "image",
          label: ("text" in i ? i.text : i.promptHint || "그림").slice(0, 500),
          x: ((i.x - b.x) / b.width) * 100,
          y: ((i.y - b.y) / b.height) * 100,
        }));
      const res = await fetch("/api/event-edit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ request, layers }),
      });
      const data = await res.json();
      if (!res.ok) throw Error(data.error);
      type Edit = {
        id: string;
        text?: string;
        color?: string;
        dx?: number;
        dy?: number;
        scale?: number;
        hidden?: boolean;
      };
      const edits: Edit[] = data.changes;
      const names: string[] = [];
      function edit<
        T extends
          | FocusDocument["images"][number]
          | FocusDocument["texts"][number],
      >(i: T): T {
        const e = edits.find((e) => e.id === i.id);
        if (!e || i.locked) return i;
        const copy = { ...i },
          s = e.scale ?? 1;
        copy.x += ((e.dx ?? 0) * b.width) / 100;
        copy.y += ((e.dy ?? 0) * b.height) / 100;
        if (e.hidden !== undefined) copy.hidden = e.hidden;
        if ("text" in copy) {
          copy.text = e.text ?? copy.text;
          copy.fill = e.color ?? copy.fill;
          copy.fontSize *= s;
          const ctx = document.createElement("canvas").getContext("2d")!;
          ctx.font =
            (copy.bold ? "bold " : "") +
            copy.fontSize +
            "px " +
            copy.fontFamily;
          if (
            copy.x +
              Math.max(
                ...copy.text.split("\n").map((l) => ctx.measureText(l).width),
              ) >
              b.x + b.width + 1 ||
            copy.y +
              copy.fontSize *
                (copy.lineHeight ?? 1) *
                copy.text.split("\n").length >
              b.y + b.height + 1
          )
            throw Error(
              "글자가 작업판을 벗어납니다. 크기나 문구를 조정하세요.",
            );
        } else {
          copy.width *= s;
          copy.height *= s;
        }
        if (
          copy.x < b.x ||
          copy.y < b.y ||
          copy.x > b.x + b.width ||
          copy.y > b.y + b.height
        )
          throw Error("작업판 밖으로 이동할 수 없습니다.");
        if (JSON.stringify(copy) === JSON.stringify(i)) return i;
        names.push("text" in i ? i.text : i.promptHint || "그림");
        return copy;
      }
      const next = {
        ...doc,
        images: doc.images.map(edit),
        texts: doc.texts.map(edit),
      };
      if (!names.length)
        throw Error("대상을 찾지 못했습니다. 잠금과 레이어 이름을 확인하세요.");
      if (doc !== latest.current)
        throw Error("작업판이 바뀌어 AI 수정을 적용하지 않았어요.");
      change(next);
      setRequest("");
      setMsg(names.join(", ") + " 수정 완료 · 되돌리기 가능");
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "작업을 완료하지 못했습니다.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="space-y-2 rounded-xl border p-3 text-xs">
      {create && (
        <Button
          className="w-full"
          disabled={busy}
          onClick={() => setOpen(!open)}
          aria-expanded={open}
        >
          이 디자인으로 홍보물 만들기
        </Button>
      )}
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
      {!open && (
        <>
          <h3 className="text-sm font-semibold">작업판 수정 · 바로 적용</h3>
          <textarea
            aria-label="AI 수정 요청"
            rows={2}
            maxLength={500}
            className="rounded-lg p-2 bg-background border w-full"
            placeholder="제목만 10% 줄여줘"
            value={request}
            onChange={(e) => setRequest(e.target.value)}
          />
          <p>AI에 요청과 잠금 해제된 레이어 이름·문구·위치를 보냅니다.</p>
          <Button
            variant="outline"
            className="w-full"
            disabled={busy || !request.trim()}
            onClick={() => run(false)}
          >
            AI로 이 작업판 수정
          </Button>
        </>
      )}
      {(msg || busy) && <p role="status">{busy ? "처리 중…" : msg}</p>}
    </div>
  );
}
