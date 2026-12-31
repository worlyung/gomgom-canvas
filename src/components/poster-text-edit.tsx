"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  proposedText,
  selectedLayer,
  staleSelection,
} from "@/lib/poster-text-edit";
import type { FocusDocument } from "./poster-focus-editor";

type Review = ReturnType<typeof proposedText> & { revision: string };
type Selected = ReturnType<typeof selectedLayer>["layer"];
type Failure = { error: string };

declare global {
  interface Window {
    turdamPosterText?: {
      read: () => { revision: string; layer: Selected } | Failure;
      propose: (
        revision: string,
        change: unknown,
      ) => { pending: true } | Failure;
    };
  }
}

const message = (e: unknown) =>
  e instanceof Error ? e.message : "수정안을 확인하지 못했어요.";
const px = (n: number) => Number(n.toFixed(3)) + " px";

export function usePosterTextEdit(
  doc: FocusDocument,
  ids: string[],
  change: (next: FocusDocument) => void,
  busy: boolean,
) {
  const [request, setRequest] = useState("");
  const [notice, setNotice] = useState("");
  const [review, setReview] = useState<Review | null>(null);
  const [original, setOriginal] = useState(false);
  const [waiting, setWaiting] = useState(false);
  const pending = useRef<AbortController | null>(null);
  const active = useRef<Review | null>(null);
  const version = useRef("");
  const panel = useRef<HTMLDivElement>(null);
  let selectionError = "";
  let selected: Selected | undefined;
  try {
    selected = selectedLayer(doc, ids).layer;
  } catch (e) {
    selectionError = message(e);
  }

  // Changing selection and then selecting the same ID again must invalidate the first request.
  useLayoutEffect(() => {
    version.current = crypto.randomUUID();
    if (pending.current || active.current) {
      pending.current?.abort();
      pending.current = null;
      active.current = null;
      setWaiting(false);
      setReview(null);
      setNotice(staleSelection);
    } else setNotice("");
    return () => {
      version.current = "";
      pending.current?.abort();
    };
  }, [doc, ids]);

  function cancel() {
    pending.current?.abort();
    pending.current = null;
    active.current = null;
    version.current = crypto.randomUUID();
    setReview(null);
    setWaiting(false);
    setNotice("취소했어요. 원본은 그대로입니다.");
  }

  function propose(revision: string, reply: unknown) {
    if (!revision || revision !== version.current) throw Error(staleSelection);
    if (active.current || pending.current || busy)
      throw Error("진행 중인 작업을 먼저 마쳐 주세요.");
    const result = { ...proposedText(doc, ids, reply), revision };
    active.current = result;
    setOriginal(false);
    setNotice("");
    setReview(result);
  }

  useLayoutEffect(() => {
    // This bridge deliberately has no approval or arbitrary document access.
    const bridge: NonNullable<Window["turdamPosterText"]> = {
      read: () => {
        if (!selected) return { error: selectionError };
        return { revision: version.current, layer: { ...selected } };
      },
      propose: (revision, edit) => {
        try {
          propose(revision, { changes: [edit] });
          return { pending: true };
        } catch (e) {
          const error = message(e);
          if (!active.current) setNotice(error);
          return { error };
        }
      },
    };
    window.turdamPosterText = bridge;
    return () => {
      if (window.turdamPosterText === bridge) delete window.turdamPosterText;
    };
  });

  useLayoutEffect(() => {
    if (review || notice) panel.current?.scrollIntoView({ block: "nearest" });
  }, [review, notice]);

  async function ask() {
    if (
      !selected ||
      pending.current ||
      active.current ||
      busy ||
      !request.trim()
    )
      return;
    const revision = version.current;
    const controller = new AbortController();
    pending.current = controller;
    setWaiting(true);
    setNotice("");
    try {
      const res = await fetch("/api/poster-text-edit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ request, layer: selected }),
        signal: controller.signal,
      });
      const data = await res.json();
      if (controller.signal.aborted) return;
      pending.current = null;
      if (!res.ok) {
        setNotice(data.error || "AI가 수정안을 만들지 못했어요.");
        return;
      }
      propose(revision, data);
    } catch (e) {
      if (!controller.signal.aborted)
        setNotice(
          e instanceof TypeError
            ? "AI에 연결하지 못했어요. 다시 시도해 주세요."
            : message(e),
        );
    } finally {
      if (!controller.signal.aborted) {
        pending.current = null;
        setWaiting(false);
      }
    }
  }

  function approve(proposal: Review) {
    if (proposal !== active.current || proposal.revision !== version.current)
      return;
    const current = selectedLayer(doc, ids).item;
    active.current = null;
    setReview(null);
    setRequest("");
    change({
      ...doc,
      texts: doc.texts.map((t) => (t === current ? proposal.next : t)),
    });
  }

  const controls = (
    <div
      ref={panel}
      className="space-y-2 rounded-xl border bg-muted/20 p-3 text-xs"
    >
      {review ? (
        <div className="space-y-3" data-turdam-human-only="">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-semibold text-sm">글상자 수정안</h3>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setOriginal((v) => !v)}
            >
              {original ? "수정안 보기" : "원본 보기"}
            </Button>
          </div>
          {review.before.text === review.after.text && (
            <p className="whitespace-pre-wrap break-words max-h-24 overflow-y-auto">
              {review.before.text}
            </p>
          )}
          <dl className="space-y-2 border-y py-3">
            {(["text", "color", "x", "y"] as const).map((key) => {
              const a = review.before[key],
                b = review.after[key];
              if (a === b) return null;
              return (
                <div key={key} className="grid grid-cols-[3rem_1fr] gap-1">
                  <dt className="text-muted-foreground">
                    {
                      { text: "문구", color: "색상", x: "가로 X", y: "세로 Y" }[
                        key
                      ]
                    }
                  </dt>
                  <dd className="whitespace-pre-wrap break-words min-w-0 max-h-52 overflow-auto">
                    {[a, b].map((value, i) => (
                      <span key={i}>
                        {i === 1 && (
                          <span className="text-muted-foreground"> → </span>
                        )}
                        {key === "color" && (
                          <i
                            className="inline-block h-3 w-3 rounded-full border mr-1 align-middle"
                            style={{ backgroundColor: String(value) }}
                          />
                        )}
                        <span className={i ? "font-semibold" : ""}>
                          {typeof value === "number" ? px(value) : value}
                        </span>
                      </span>
                    ))}
                  </dd>
                </div>
              );
            })}
          </dl>
          <p className="text-muted-foreground">
            승인하면 이 글상자 하나에만 반영돼요.
          </p>
          <div className="flex gap-2">
            <Button variant="outline" onClick={cancel}>
              취소
            </Button>
            <Button
              className="flex-1 bg-emerald-900 text-white hover:bg-emerald-800 hover:text-white"
              disabled={busy}
              onClick={(e) => {
                if (e.isTrusted) approve(review);
              }}
            >
              승인하고 적용
            </Button>
          </div>
        </div>
      ) : (
        <>
          <h3 className="text-sm font-semibold">
            선택한 글상자 수정 · 승인 후 적용
          </h3>
          {selected && (
            <p className="truncate" title={selected.text}>
              {selected.text}
            </p>
          )}
          <textarea
            aria-label="선택한 글상자 AI 수정 요청"
            rows={2}
            maxLength={500}
            className="rounded-lg p-2 bg-background border w-full text-sm"
            placeholder="글자를 흰색으로 바꾸고 12픽셀 위로 옮겨 줘"
            value={request}
            disabled={waiting}
            onChange={(e) => setRequest(e.target.value)}
          />
          <p className="text-muted-foreground">
            {selectionError ||
              "요청과 선택한 글상자의 문구·색·위치만 회사 AI에 보냅니다."}
          </p>
          <Button
            variant={waiting ? "outline" : "default"}
            className={
              waiting
                ? "w-full"
                : "w-full bg-emerald-900 text-white hover:bg-emerald-800 hover:text-white"
            }
            disabled={!waiting && (busy || !selected || !request.trim())}
            onClick={waiting ? cancel : ask}
          >
            {waiting ? "수정안 만드는 중 · 취소" : "AI 수정안 보기"}
          </Button>
          {notice && <p role="alert">{notice}</p>}
        </>
      )}
    </div>
  );
  return {
    controls,
    preview: review && !original ? review.next : null,
    reviewing: !!review,
    waiting,
  };
}
