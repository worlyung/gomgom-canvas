import type { Artwork } from "./cardnews";
type Region = { x: number; y: number; w: number; h: number };

// Work once at preview scale. Keep the original pixel colours inside each mask.
export function visualParts(
  image: HTMLImageElement,
  region?: Region,
): Artwork[] {
  const r = region || { x: 0, y: 0, w: 1, h: 1 };
  const sw = image.naturalWidth * r.w,
    sh = image.naturalHeight * r.h;
  const scale = Math.min(1, (region ? 440 : 800) / Math.max(sw, sh));
  const canvas = document.createElement("canvas");
  const w = (canvas.width = Math.max(1, Math.round(sw * scale))),
    h = (canvas.height = Math.max(1, Math.round(sh * scale)));
  const ctx = canvas.getContext("2d")!;
  ctx.drawImage(
    image,
    image.naturalWidth * r.x,
    image.naturalHeight * r.y,
    sw,
    sh,
    0,
    0,
    w,
    h,
  );
  const { data } = ctx.getImageData(0, 0, w, h),
    n = w * h;
  const group = new Uint8Array(n),
    labels = new Int32Array(n),
    queue = new Int32Array(n);
  const candidates: {
    id: number;
    score: number;
    x: number;
    y: number;
    width: number;
    height: number;
  }[] = [];
  let bright = 0,
    white = 0;
  for (let i = 0; i < n; i++) {
    const j = i * 4,
      R = data[j],
      G = data[j + 1],
      B = data[j + 2];
    const hi = Math.max(R, G, B),
      lo = Math.min(R, G, B),
      delta = hi - lo;
    if (data[j + 3] < 50) continue;
    if (lo > 238) white++;
    if (lo > 112 && R + G + B > 467 && R >= B - 8 && delta < 97) {
      group[i] = 1;
      bright++;
    } else if (delta > 63 && hi > 112) {
      const hue =
        hi === R
          ? (G - B) / delta
          : hi === G
            ? 2 + (B - R) / delta
            : 4 + (R - G) / delta;
      group[i] = 2 + (Math.round(6 + hue) % 6);
    } else if (region && hi < 80) group[i] = 8;
  }
  // Bridge thin dark overprints only between matching, nearly flat colours.
  // Read both endpoints from the initial mask so repairs cannot grow recursively.
  if (white > n * 0.12) {
    const before = group.slice(),
      limit = Math.min(32, Math.ceil(Math.min(w, h) * 0.06));
    for (let i = 0; i < n; i++) {
      if (Math.max(data[i * 4], data[i * 4 + 1], data[i * 4 + 2]) < 145)
        before[i] = 0;
    }
    for (let p = 0; p < n; p++) {
      if (before[p] !== 0 && before[p] !== 8) continue;
      if (Math.max(data[p * 4], data[p * 4 + 1], data[p * 4 + 2]) >= 145)
        continue;
      for (const step of [1, w]) {
        let a = p - step,
          b = p + step;
        const edge = step === 1 ? p - (p % w) : 0,
          stop = step === 1 ? edge + w : n;
        while (
          a >= edge &&
          (before[a] === 0 || before[a] === 8) &&
          p - a < limit * step
        )
          a -= step;
        while (
          b < stop &&
          (before[b] === 0 || before[b] === 8) &&
          b - a <= limit * step
        )
          b += step;
        if (
          a < edge ||
          b >= stop ||
          b - a > limit * step ||
          before[a] < 2 ||
          before[a] === 8 ||
          before[a] !== before[b]
        )
          continue;
        if (
          [0, 1, 2].some(
            (k) => Math.abs(data[a * 4 + k] - data[b * 4 + k]) > 90,
          )
        )
          continue;
        group[p] = before[a];
        for (let k = 0; k < 3; k++)
          data[p * 4 + k] = Math.max(data[a * 4 + k], data[b * 4 + k]);
        break;
      }
    }
    // Remove isolated scan lines at antialiased letter edges.
    const repaired = group.slice();
    for (let p = 2 * w; p < n - 2 * w; p++) {
      if (p % w < 2 || p % w >= w - 2 || before[p] !== 0) continue;
      const key = repaired[p] || repaired[p - 1] || repaired[p + 1];
      if (key < 2 || key === 8) continue;
      let hits = 0,
        R = 0,
        G = 0,
        B = 0;
      for (let row = -2; row <= 2; row++)
        for (let col = -2; col <= 2; col++) {
          const q = p + row * w + col;
          if (repaired[q] !== key) continue;
          hits++;
          R += data[q * 4];
          G += data[q * 4 + 1];
          B += data[q * 4 + 2];
        }
      if (hits >= 14) {
        group[p] = key;
        data[p * 4] = R / hits;
        data[p * 4 + 1] = G / hits;
        data[p * 4 + 2] = B / hits;
      } else if (!before[p] && hits < 9) group[p] = 0;
    }
    ctx.putImageData(new ImageData(data, w, h), 0, 0);
  }
  let count = 0;
  for (let start = 0; start < n; start++) {
    const key = group[start];
    if (
      !key ||
      labels[start] ||
      (key === 1 && (bright > n * 0.43 || white > n * 0.12))
    )
      continue;
    const id = ++count;
    let x = w,
      y = h,
      right = 0,
      bottom = 0,
      end = 1;
    queue[0] = start;
    labels[start] = id;
    for (let i = 0; i < end; i++) {
      const p = queue[i],
        u = p % w,
        v = Math.floor(p / w);
      x = Math.min(x, u);
      right = Math.max(right, u);
      y = Math.min(y, v);
      bottom = Math.max(bottom, v);
      for (let a = Math.max(0, v - 1); a <= Math.min(h - 1, v + 1); a++)
        for (let b = Math.max(0, u - 1); b <= Math.min(w - 1, u + 1); b++) {
          const q = a * w + b;
          if (!labels[q] && group[q] === key) {
            queue[end++] = q;
            labels[q] = id;
          }
        }
    }
    const width = right - x + 1,
      height = bottom - y + 1,
      fill = end / (width * height);
    if (
      end < n * 0.005 ||
      end > n * 0.59 ||
      Math.min(width, height) < 12 ||
      fill < 0.12 ||
      fill > 0.965
    )
      continue;
    if (
      !region &&
      (width > w * 0.97 ||
        height > h * 0.93 ||
        Math.max(width / height, height / width) > 5)
    )
      continue;
    const edges =
      Number(x === 0) +
      Number(y === 0) +
      Number(right === w - 1) +
      Number(bottom === h - 1);
    if (!region && edges > 1) continue;
    candidates.push({
      id,
      x,
      y,
      width,
      height,
      score: end * (edges ? 0.45 : 1),
    });
  }
  const emit = (
    x: number,
    y: number,
    width: number,
    height: number,
    id: number,
  ): Artwork => {
    const c = document.createElement("canvas");
    c.width = width;
    c.height = height;
    const g = c.getContext("2d")!,
      im = ctx.getImageData(x, y, width, height);
    if (id)
      for (let j = 0; j < height; j++)
        for (let i = 0; i < width; i++) {
          if (labels[(y + j) * w + x + i] !== id)
            im.data[(j * width + i) * 4 + 3] = 0;
        }
    g.putImageData(im, 0, 0);
    const size = Math.min(204 / width, 115 / height);
    const W = Math.max(1, Math.round(size * width)),
      H = Math.max(1, Math.round(size * height));
    return {
      name: id ? "키비주얼 추출" : "키비주얼 조각",
      src: c.toDataURL("image/png"),
      locked: true,
      x: Math.round(706 - W / 2),
      y: Math.round((150 - H) / 2),
      width: W,
      height: H,
    };
  };
  const parts = candidates
    .sort((a, b) => b.score - a.score)
    .slice(0, 5)
    .map((p) => emit(p.x, p.y, p.width, p.height, p.id));
  if (region) parts.push(emit(0, 0, w, h, 0));
  return parts;
}
