// Decode only as an isolated image. Board images are stored as PNG.
export async function posterSvgLayer(file: File, longEdge: number) {
  const xml = await file.text();
  if (/<!DOCTYPE|<!ENTITY/i.test(xml))
    throw Error("외부 문서 선언이 없는 SVG를 사용하세요.");
  const doc = new DOMParser().parseFromString(xml, "image/svg+xml");
  const root = doc.documentElement;
  if (
    root.localName !== "svg" ||
    root.namespaceURI !== "http://www.w3.org/2000/svg" ||
    doc.querySelector("parsererror")
  )
    throw Error("올바른 SVG 파일이 아닙니다.");
  const blocked = () => {
    throw Error("외부 링크나 스크립트가 없는 정적 SVG를 선택하세요.");
  };
  for (const el of [root, ...Array.from(root.querySelectorAll("*"))]) {
    if (
      /^(script|foreignObject|animate.*|set|iframe|object|embed|image|feImage)$/i.test(
        el.localName,
      )
    )
      blocked();
    for (const a of Array.from(el.attributes)) {
      if (
        /^on/i.test(a.localName) ||
        (/^(href|src)$/i.test(a.localName) && !a.value.trim().startsWith("#"))
      )
        blocked();
    }
  }
  if (/@import|url\s*\(\s*["']?(?!["'#\s])/i.test(xml)) blocked();
  const svg = root as unknown as SVGSVGElement;
  const view = svg.viewBox.baseVal;
  const w = view.width || svg.width.baseVal.value,
    h = view.height || svg.height.baseVal.value;
  if (!(w > 0 && h > 0 && Number.isFinite(w + h)))
    throw Error("SVG에 viewBox 또는 가로·세로 크기가 필요합니다.");
  if (!view.width) svg.setAttribute("viewBox", "0 0 " + w + " " + h);
  const scale = Math.min(3072, Math.max(1536, longEdge * 2)) / Math.max(w, h);
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(w * scale));
  canvas.height = Math.max(1, Math.round(h * scale));
  svg.setAttribute("width", String(canvas.width));
  svg.setAttribute("height", String(canvas.height));
  const url = URL.createObjectURL(
    new Blob([new XMLSerializer().serializeToString(svg)], {
      type: "image/svg+xml",
    }),
  );
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const ctx = canvas.getContext("2d")!;
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    if (
      !ctx
        .getImageData(0, 0, canvas.width, canvas.height)
        .data.some((v, i) => i % 4 === 3 && v > 0)
    )
      throw Error("보이는 그림이 없는 SVG입니다.");
    return canvas.toDataURL("image/png");
  } finally {
    URL.revokeObjectURL(url);
  }
}
