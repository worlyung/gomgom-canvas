import { loadOutputImage, renderSelectedImage } from "./canvas-output";
import type { PlacedImage, PlacedText } from "@/types/canvas";

// Rasterize each SVG group in an isolated image document. Never mount model markup in the page.
export async function splitPoster(source: PlacedImage, left: number) {
  const original = await loadOutputImage(source.src);
  const ratio = source.width / source.height;
  const w = Math.min(1536, original.naturalWidth, Math.round(1536 * ratio));
  const image = await renderSelectedImage(
    { ...source, rotation: 0 },
    w,
    Math.max(1, Math.round(w / ratio)),
    "contain",
  );
  const response = await fetch("/api/poster-layers", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ image }),
  });
  const data = await response.json();
  if (!response.ok)
    throw new Error(data.error || "레이어를 분리하지 못했어요.");
  const xml = new TextDecoder().decode(
    Uint8Array.from(atob(data.svg), (c) => c.charCodeAt(0)),
  );
  const doc = new DOMParser().parseFromString(xml, "image/svg+xml");
  const root = doc.documentElement as unknown as SVGSVGElement;
  if (root.localName !== "svg")
    throw new Error("레이어 형식을 읽을 수 없어요.");
  root
    .querySelectorAll("script,foreignObject,animate,animateTransform,set")
    .forEach((n) => n.remove());
  const box = root.viewBox.baseVal;
  const width = Math.round(
    box.width || parseFloat(root.getAttribute("width") || "0"),
  );
  const height = Math.round(
    box.height || parseFloat(root.getAttribute("height") || "0"),
  );
  if (!(width > 0 && height > 0 && width * height <= 16_800_000))
    throw new Error("레이어 크기를 읽을 수 없어요.");
  const scale = source.width / width;
  const images: PlacedImage[] = [],
    texts: PlacedText[] = [];
  const parts = Array.from(root.children).filter(
    (n) =>
      !["defs", "style", "title", "desc", "metadata"].includes(n.localName),
  );
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  let order = 0;
  for (const part of parts) {
    const layer = root.cloneNode(false) as SVGSVGElement;
    layer.setAttribute("width", String(width));
    layer.setAttribute("height", String(height));
    for (const def of Array.from(root.children).filter((n) =>
      ["style", "defs"].includes(n.localName),
    ))
      layer.append(def.cloneNode(true));
    const graphic = part.cloneNode(true) as Element;
    layer.append(graphic);
    const labels =
      part.localName === "text"
        ? [part]
        : Array.from(part.querySelectorAll("text"));
    if (graphic.localName === "text") graphic.remove();
    else graphic.querySelectorAll("text").forEach((n) => n.remove());
    if (
      graphic.parentNode &&
      (graphic.localName !== "g" || graphic.children.length)
    ) {
      const blob = new Blob([new XMLSerializer().serializeToString(layer)], {
        type: "image/svg+xml",
      });
      const url = URL.createObjectURL(blob);
      try {
        const img = await loadOutputImage(url);
        ctx.clearRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);
        const pixels = ctx.getImageData(0, 0, width, height).data;
        // Ignore isolated near-transparent model noise when measuring bounds.
        // Keep faint layers and the original alpha values inside the crop.
        let peak = 0;
        for (let n = 3; n < pixels.length && peak < 160; n += 4)
          peak = Math.max(peak, pixels[n]);
        const threshold = Math.min(5, Math.floor(peak / 32));
        let x0 = width,
          y0 = height,
          x1 = -1,
          y1 = -1;
        for (let y = 0; y < height; y++)
          for (let x = 0; x < width; x++)
            if (pixels[(y * width + x) * 4 + 3] > threshold) {
              x0 = Math.min(x0, x);
              x1 = Math.max(x1, x);
              y0 = Math.min(y0, y);
              y1 = y;
            }
        if (x1 >= x0) {
          if (threshold) {
            x0 = Math.max(0, x0 - 2);
            y0 = Math.max(0, y0 - 2);
            x1 = Math.min(width - 1, x1 + 2);
            y1 = Math.min(height - 1, y1 + 2);
          }
          const tile = document.createElement("canvas");
          tile.width = x1 - x0 + 1;
          tile.height = y1 - y0 + 1;
          tile.getContext("2d")!.drawImage(canvas, -x0, -y0);
          images.push({
            id: "img-" + crypto.randomUUID(),
            src: tile.toDataURL("image/png"),
            x: left + x0 * scale,
            y: source.y + y0 * scale,
            width: tile.width * scale,
            height: tile.height * scale,
            locked:
              order === 0 && tile.width === width && tile.height === height,
            rotation: 0,
            z: order++,
            promptHint:
              part.getAttribute("aria-label") ||
              part.id.replace(/^layer[-_]/, "") ||
              "그림 요소",
          });
        }
      } finally {
        URL.revokeObjectURL(url);
      }
    }
    for (const t of labels) {
      const value = t.textContent?.replace(/\s+/g, " ").trim();
      if (!value) continue;
      const first = t.querySelector("tspan");
      const attr = (k: string) =>
        t.getAttribute(k) ||
        first?.getAttribute(k) ||
        t.closest(`g[${k}]`)?.getAttribute(k);
      const size = parseFloat(attr("font-size") || "32");
      const family = attr("font-family") || "sans-serif";
      const weight = attr("font-weight") || "normal";
      const bold = weight === "bold" || Number(weight) >= 600;
      ctx.font = `${bold ? "bold" : "normal"} ${size}px ${family}`;
      const anchor = attr("text-anchor"),
        factor = anchor === "middle" ? 0.5 : anchor === "end" ? 1 : 0;
      const pt = new DOMPoint(
        parseFloat(attr("x") || "0") - ctx.measureText(value).width * factor,
        parseFloat(attr("y") || "0") - size * 0.82,
      );
      let matrix = new DOMMatrix();
      for (let n: Element | null = t; n && n !== root; n = n.parentElement) {
        const transform = (
          n as SVGGraphicsElement
        ).transform?.baseVal.consolidate();
        if (transform)
          matrix = new DOMMatrix().multiply(transform.matrix).multiply(matrix);
      }
      const pos = pt.matrixTransform(matrix);
      texts.push({
        id: "text-" + crypto.randomUUID(),
        text: value,
        x: left + (pos.x - box.x) * scale,
        y: source.y + (pos.y - box.y) * scale,
        fontSize: size * scale * Math.hypot(matrix.a, matrix.b),
        fontFamily: family,
        fill: attr("fill") || "#111111",
        bold,
        rotation: (Math.atan2(matrix.b, matrix.a) * 180) / Math.PI,
        z: order++,
      });
    }
  }
  if (images.length + texts.length < 2)
    throw new Error("독립적으로 편집할 요소가 충분히 분리되지 않았어요.");
  const posterSheet = {
    id: crypto.randomUUID(),
    x: left,
    y: source.y,
    width: source.width,
    height: source.height,
    pixelWidth: Math.max(width, w),
  };
  for (const item of [...images, ...texts]) item.posterSheet = posterSheet;
  return { images, texts, posterSheet };
}
