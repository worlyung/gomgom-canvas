import { strFromU8, unzipSync } from "fflate";
import { sharedFonts } from "./card-fonts";
import {
  CARD_W as W,
  CARD_H as H,
  cardId,
  parseDeck,
  imageFrom,
  type CardDeck,
  type CardText,
  type NewsCard,
} from "./cardnews";

const all = (n: Element | Document, name: string) =>
  Array.from(n.getElementsByTagNameNS("*", name));
const first = (n: Element | Document, name: string) => all(n, name)[0];
const rgb = (n: Element, fallback: string) =>
  first(n, "srgbClr")
    ?.getAttribute("val")
    ?.replace(/^([a-f0-9]{6})$/i, "#$1") || fallback;
const attr = (el: Element, name: string) => Number(el.getAttribute(name));
const invalid =
  "미리캔버스에서 PPTX → 텍스트 편집 가능으로 저장한 4:5 카드뉴스를 선택해 주세요.";
function readParts(data: Uint8Array) {
  let budget = 90 * 1024 * 1024;
  const files = unzipSync(data, {
    filter: (e) => {
      if (
        !/^ppt\/(?:presentation\.xml|_rels\/presentation\.xml\.rels|slides\/(?:_rels\/)?slide\d+\.xml(?:\.rels)?|media\/[\w.-]+\.(?:png|jpe?g))$/i.test(
          e.name,
        )
      )
        return false;
      if ((budget -= e.originalSize) < 0 || e.originalSize > 16 * 1024 * 1024)
        throw Error("사진 용량이 커요. 장수를 나눠서 가져와 주세요.");
      return true;
    },
  });
  const xml = (path: string) => {
    if (!files[path] || files[path].length > 2_000_000) throw Error(invalid);
    const text = strFromU8(files[path]);
    if (/<!DOCTYPE/i.test(text)) throw Error(invalid);
    const doc = new DOMParser().parseFromString(text, "application/xml");
    if (first(doc, "parsererror")) throw Error(invalid);
    return doc;
  };
  const relations = (path: string) =>
    new Map(
      all(xml(path), "Relationship")
        .filter((e) => !e.hasAttribute("TargetMode"))
        .map((e) => [e.getAttribute("Id"), e.getAttribute("Target") || ""]),
    );
  return { xml, relations, files };
}
export async function readMiri(
  file: File,
  source: CardDeck,
  keepFonts = false,
) {
  if (file.size > 50 * 1024 * 1024)
    throw Error("50MB 아래로 나눠서 가져와 주세요.");
  const { xml, relations, files } = readParts(
    new Uint8Array(await file.arrayBuffer()),
  );
  const doc = xml("ppt/presentation.xml"),
    size = first(doc, "sldSz");
  const ids = all(doc, "sldId"),
    refs = relations("ppt/_rels/presentation.xml.rels");
  if (
    !size ||
    !ids.length ||
    ids.length > 20 ||
    !(attr(size, "cx") > 0) ||
    Math.abs(attr(size, "cx") / attr(size, "cy") - 0.8) > 0.001
  )
    throw Error(invalid);
  const factor = W / attr(size, "cx");
  const cards: NewsCard[] = [];
  let total = 0;
  for (const [idx, id] of ids.entries()) {
    const path = refs.get(id.getAttribute("r:id"));
    if (!path || !/^slides\/slide\d+\.xml$/.test(path)) throw Error(invalid);
    const slide = xml("ppt/" + path),
      rel = relations("ppt/slides/_rels/" + path.slice(7) + ".rels");
    const tree = first(slide, "spTree");
    const issue = (msg: string) => Error(idx + 1 + "장 · " + msg);
    if (!tree || first(tree, "grpSp") || first(tree, "graphicFrame"))
      throw issue("그룹을 풀고 표·장식은 배경에 합쳐 주세요.");
    const bg = first(slide, "bg");
    const card: NewsCard = {
      id: cardId(),
      layout: "cover",
      background: bg ? rgb(bg, "#ffffff") : "#ffffff",
      accent: "#142E37",
      focalX: 50,
      focalY: 50,
      zoom: 1,
      shade: 0,
      texts: [],
      frame: { x: 0, y: 0, width: W, height: H, fit: false },
    };
    const pictures = [];
    for (const el of Array.from(tree.children)) {
      if (!["pic", "sp"].includes(el.localName)) continue;
      const tr = first(el, "xfrm"),
        off = first(el, "off"),
        ext = first(el, "ext");
      if (
        !tr ||
        !off ||
        !ext ||
        attr(tr, "rot") ||
        tr.hasAttribute("flipH") ||
        tr.hasAttribute("flipV")
      )
        throw issue("회전·반전을 해제해 주세요.");
      const x = Math.round(attr(off, "x") * factor),
        y = Math.round(attr(off, "y") * factor),
        width = Math.round(attr(ext, "cx") * factor),
        height = Math.round(attr(ext, "cy") * factor);
      if (el.localName === "pic") {
        const key = first(el, "blip")?.getAttribute("r:embed");
        const target = key && rel.get(key);
        if (
          !target ||
          !/^\.\.\/media\/[\w.-]+\.(png|jpe?g)$/i.test(target) ||
          !files["ppt/" + target.slice(3)]
        )
          throw issue("포함된 사진을 읽을 수 없어요.");
        if (card.texts.length) throw issue("사진을 문구 뒤로 보내 주세요.");
        pictures.push({
          bytes: files["ppt/" + target.slice(3)],
          x,
          y,
          width,
          height,
        });
        continue;
      }
      const body = first(el, "txBody");
      if (!body || !first(body, "rPr"))
        throw issue("도형과 장식은 고정 배경에 합쳐 주세요.");
      const text = all(body, "p")
        .map((p) =>
          Array.from(p.getElementsByTagNameNS("*", "*"))
            .map((e) =>
              e.localName === "t"
                ? e.textContent
                : e.localName === "br"
                  ? "\n"
                  : "",
            )
            .join(""),
        )
        .join("\n");
      const r = first(body, "rPr"),
        align = first(body, "pPr")?.getAttribute("algn");
      const fontFamily =
        first(r, "ea")?.getAttribute("typeface") ||
        first(r, "latin")?.getAttribute("typeface") ||
        "Malgun Gothic";
      const point = Math.round(attr(r, "sz") * 127 * factor);
      const tx = Math.max(0, x);
      const t: CardText = {
        id: cardId(),
        text,
        role: "문구 " + (card.texts.length + 1),
        x: tx,
        y: Math.max(0, y),
        width: Math.min(1000, W - tx, Math.max(80, width)),
        size: point,
        color: rgb(r, "#111111"),
        bold: ["1", "true"].includes(r.getAttribute("b") || ""),
        align: align === "ctr" ? "center" : align === "r" ? "right" : "left",
        fontFamily:
          sharedFonts.find((f) => f.english === fontFamily)?.family ??
          fontFamily,
      };
      card.texts.push(t);
    }
    if (!card.texts.length && !pictures.length) throw issue(invalid);
    const original = source.cards[idx];
    if (original?.texts.length === card.texts.length) {
      const matched =
        keepFonts &&
        card.texts.every(
          (t, i) =>
            Math.abs(t.x - original.texts[i].x) < 32 &&
            Math.abs(t.y - original.texts[i].y) < 40,
        );
      card.texts.forEach((t, i) => {
        t.role = original.texts[i].role;
        if (matched) t.fontFamily = original.texts[i].fontFamily;
      });
    }
    const last = pictures.at(-1);
    const photo =
      last && (last.width < W - 5 || last.height < H - 5 || pictures.length > 1)
        ? pictures.pop()
        : null;
    const canvas = document.createElement("canvas");
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext("2d")!;
    for (const p of [...pictures, ...(photo ? [photo] : [])]) {
      const url = URL.createObjectURL(new Blob([new Uint8Array(p.bytes)]));
      try {
        const im = await imageFrom(url);
        if (p === photo) {
          const x = Math.max(0, p.x),
            y = Math.max(0, p.y);
          const width = Math.min(W - x, p.width + p.x - x),
            height = Math.min(H - y, p.height + p.y - y);
          if (width < 1 || height < 1) throw issue("사진이 카드 밖에 있어요.");
          card.frame = { x, y, width, height, fit: false };
          const layer = document.createElement("canvas");
          layer.width = width;
          layer.height = height;
          layer
            .getContext("2d")!
            .drawImage(im, p.x - x, p.y - y, p.width, p.height);
          card.photo = layer.toDataURL();
        } else ctx.drawImage(im, p.x, p.y, p.width, p.height);
      } finally {
        URL.revokeObjectURL(url);
      }
    }
    if (pictures.length)
      card.logo = {
        underlay: true,
        x: 0,
        y: 0,
        width: W,
        height: H,
        name: "행사 고정 배경",
        src: canvas.toDataURL(),
      };
    if (!photo && original?.frame && original.logo?.underlay)
      card.frame = { ...original.frame };
    total += (card.logo?.src.length || 0) + (card.photo?.length || 0);
    if (total > 88_000_000)
      throw issue("작업 파일이 커요. 장수를 나눠 주세요.");
    cards.push(card);
  }
  return parseDeck({
    name: file.name.replace(/\.pptx$/i, ""),
    cards,
    version: 1,
  });
}
