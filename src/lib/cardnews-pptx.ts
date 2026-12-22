import { sharedFace } from "./card-fonts";
import { motif } from "./card-motifs";
import {
  CARD_H,
  CARD_W,
  ensureCardFonts,
  imageFrom,
  layoutText,
  photoRect,
  textOverflow,
  type CardDeck,
} from "./cardnews";

// 108 pixels per inch. Separate image and text objects survive editor import.
export async function editableSlides(deck: CardDeck) {
  const Pptx = (await import("pptxgenjs")).default;
  const ppt = new Pptx();
  ppt.defineLayout({ name: "CARD", width: 10, height: 12.5 });
  ppt.layout = "CARD";
  ppt.title = deck.name;
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d")!;
  const rect = (x: number, y: number, w: number, h: number) => ({
    x: x / 108,
    y: y / 108,
    w: w / 108,
    h: h / 108,
  });
  for (const [i, c] of deck.cards.entries()) {
    await ensureCardFonts(c);
    if (textOverflow(c))
      throw Error(
        `${i + 1}장에 넘치는 글이 있어요. 문구를 줄이거나 카드를 복제해 나눠 주세요.`,
      );
    const slide = ppt.addSlide();
    slide.background = { color: c.background.slice(1) };
    const backdrop = motif(c.composition, c.seriesColors);
    if (backdrop)
      slide.addImage({
        ...rect(0, 0, 1080, 1350),
        data: backdrop.toDataURL(),
        objectName: "프리셋 배경",
      });
    if (c.logo?.underlay)
      slide.addImage({
        ...rect(c.logo.x, c.logo.y, c.logo.width, c.logo.height),
        data: c.logo.src,
        objectName: c.logo.name,
      });
    if (c.photo && !c.typeOnly) {
      const im = await imageFrom(c.photo);
      const r = photoRect(im.width, im.height, c);
      const f = c.frame ?? { x: 0, y: 0, width: CARD_W, height: CARD_H };
      canvas.width = f.width;
      canvas.height = f.height;
      ctx.drawImage(im, r.x - f.x, r.y - f.y, r.width, r.height);
      ctx.fillStyle = `rgba(0,0,0,${c.shade / 100})`;
      ctx.fillRect(r.x - f.x, r.y - f.y, r.width, r.height);
      slide.addImage({
        ...rect(f.x, f.y, f.width, f.height),
        data: canvas.toDataURL(),
        objectName: "사진",
      });
    }
    for (const a of c.decorations || [])
      slide.addImage({
        ...rect(a.x, a.y, a.width, a.height),
        data: a.src,
        objectName: a.name,
      });
    if (c.layout === "prompt")
      slide.addShape(ppt.ShapeType.rect, {
        ...rect(54, 770, 972, 430),
        fill: { color: "000000", transparency: 65 },
        line: { transparency: 100 },
      });
    const color = c.accent.slice(1);
    if (!c.frame || c.layout !== "cover")
      slide.addShape(ppt.ShapeType.rect, {
        ...(c.frame ? rect(56, 1104, 968, 3) : rect(80, 465, 100, 8)),
        fill: { color },
        line: { transparency: 100 },
      });
    if (!c.frame)
      slide.addText(
        `${String(i + 1).padStart(2, "0")} / ${String(deck.cards.length).padStart(2, "0")}`,
        { ...rect(870, 1270, 200, 42), fontSize: 16, margin: 0, color },
      );
    if (c.logo && !c.logo.underlay)
      slide.addImage({
        ...rect(c.logo.x, c.logo.y, c.logo.width, c.logo.height),
        data: c.logo.src,
        objectName: c.logo.name,
      });
    for (const t of c.texts) {
      if (!t.text.trim()) continue;
      const { lines, height } = layoutText(ctx, t);
      const family =
        sharedFace(t.fontFamily)?.english ||
        (t.fontFamily && !t.fontFamily.startsWith("GomgomFont-")
          ? t.fontFamily
          : "Malgun Gothic");
      slide.addText(lines.join("\n"), {
        ...rect(t.x, t.y, t.width, height),
        objectName: t.role,
        fontFace: family,
        fontSize: (t.size * 2) / 3,
        bold: t.bold,
        align: t.align || "left",
        valign: "top",
        color: t.color.slice(1),
        margin: 0,
        paraSpaceAfter: 0,
        paraSpaceBefore: 0,
        charSpacing: ((t.tracking ?? 0) * 2) / 3,
        lineSpacing: (t.size * (t.leading ?? 1.35) * 2) / 3,
        wrap: false,
        lang: "ko-KR",
      });
    }
  }
  const data = (await ppt.write({
    outputType: "blob",
    compression: true,
  })) as Blob;
  if (data.size > 50 * 1024 * 1024)
    throw Error(
      "미리캔버스 가져오기는 50MB까지 가능해요. 페이지를 나눠 주세요.",
    );
  return data;
}
