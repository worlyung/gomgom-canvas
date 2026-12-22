import type { FocusDocument } from "@/components/poster-focus-editor";

export type Identity = {
  title: string;
  date: string;
  venue: string;
  tagline: string;
  intro: string;
  ink: string;
  gold: string;
  font: string;
  story?: string;
  mood?: string;
};
export function identityFrom(doc: FocusDocument): Identity {
  const s = doc.bounds;
  if ("identity" in s && s.identity) return s.identity;
  const copy = doc.texts.filter((t) => !t.hidden).sort((a, b) => a.y - b.y);
  const title = copy.slice().sort((a, b) => b.fontSize - a.fontSize)[0];
  const date = copy.find((t) => /\d[.년/-]\s*\d|\d월/.test(t.text));
  const venue = copy.find(
    (t) =>
      t !== date &&
      t !== title &&
      /장소|회관|국악당|광장|공원|센터|미술관|홀|극장/.test(t.text),
  );
  return {
    title: copy
      .filter(
        (t) =>
          t === title || (t !== date && t !== venue && title && t.y < title.y),
      )
      .map((t) => t.text)
      .join(" "),
    date: date?.text || "",
    venue: venue?.text || "",
    tagline: "",
    intro: "",
    ink: "#082337",
    gold: /^#[a-f0-9]{6}$/i.test(title?.fill) ? title.fill : "#f6e4b3",
    font: title?.fontFamily || "serif",
  };
}

export type Destination = "cards" | "fabric" | "fold";
export type EventDesign = {
  identity: Identity;
  art: string;
  assets: { name: string; src: string }[];
};
export function openPrintStudio(
  mode: Exclude<Destination, "cards">,
  design: EventDesign,
) {
  const origin = "http://127.0.0.1:18788",
    token = crypto.randomUUID();
  const url = new URL("/print-studio/", origin);
  url.search = new URLSearchParams({
    mode: "print",
    design: token,
    from: location.origin,
  }).toString();
  const popup = window.open(url.href, "_blank");
  if (!popup) throw Error("인쇄물 창을 열 수 없어요. 팝업을 허용하세요.");
  return new Promise<void>((resolve, reject) => {
    const cleanup = () => {
      clearTimeout(timer);
      window.removeEventListener("message", receive);
    };
    function receive(e: MessageEvent) {
      if (e.origin !== origin || e.source !== popup || e.data?.token !== token)
        return;
      if (e.data.type === "design-ready")
        popup?.postMessage(
          { type: "design-init", mode, design, token },
          origin,
        );
      if (e.data.type === "design-loaded") {
        cleanup();
        if (e.data.error) reject(Error("인쇄물에서 디자인을 읽지 못했어요."));
        else resolve();
      }
    }
    const timer = setTimeout(() => {
      cleanup();
      reject(
        Error(
          "터담 인쇄물 스튜디오 연결을 확인하세요. 터담을 실행한 뒤 다시 시도하세요.",
        ),
      );
    }, 20000);
    window.addEventListener("message", receive);
  });
}
