import type { NewsCard } from "./cardnews";

// These transparent printing plates stay separate from the photograph and type.
const plates = new Map<string, string>();
export function graphic(
  card: NewsCard,
  kind: "moon" | "ticket",
  index: number,
  palette: string[],
) {
  const photo = !!card.photo && !card.typeOnly;
  const cover = card.purpose === "표지";
  const scene =
    kind === "moon"
      ? cover
        ? 0
        : !photo
          ? 4
          : 1 + ((index + 2) % 3)
      : index % 2;
  const key = JSON.stringify([kind, scene, photo, card.accent, palette]);
  let src = plates.get(key);
  if (!src) {
    const canvas = document.createElement("canvas");
    canvas.width = 1080;
    canvas.height = 1350;
    const g = canvas.getContext("2d")!;
    if (kind === "moon") moon(g, scene, photo);
    else ticket(g, scene, card.accent, palette, photo);
    src = canvas.toDataURL();
    if (plates.size >= 28) plates.delete(plates.keys().next().value!);
    plates.set(key, src);
  }
  (card.decorations ??= []).push({
    name: kind === "moon" ? "달빛 화보 프레임" : "공연 티켓 프레임",
    src,
    x: 0,
    y: 0,
    width: 1080,
    height: 1350,
    locked: true,
  });
}
function moon(g: CanvasRenderingContext2D, n: number, photo: boolean) {
  const navy = "#111633",
    gold = "#f6c894";
  const disk = (x: number, y: number, r: number) => {
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
  };
  const gradient = (y: number, h: number, colors: string[]) => {
    const fill = g.createLinearGradient(0, y, 0, y + h);
    colors.forEach((c, i) => fill.addColorStop(i / (colors.length - 1), c));
    g.fillStyle = fill;
    g.fillRect(0, y, 1080, h);
  };
  if (n === 0 || n === 3) {
    if (n === 0) gradient(0, 960, [navy, "#232550", "#52406b", "#67476500"]);
    else gradient(460, 890, ["#11163300", "#111633e8", navy]);
  } else if (n === 4) gradient(0, 1350, [navy, "#32315f", "#ad6872"]);
  if (n === 1 || n === 2) {
    g.fillStyle = navy;
    g.fillRect(0, 0, 1080, 1350);
  }
  if (n === 3) gradient(0, 280, ["#111633dc", "#11163300"]);
  let seed = 131;
  function rnd() {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  }
  g.fillStyle = "#fff3d5";
  for (let i = 0; i < 260; i++) {
    const x = rnd() * 1080,
      y = rnd() * 1350;
    if ((n === 0 && y > 770) || (n === 3 && y < 830)) continue;
    g.globalAlpha = 0.2 + rnd() * 0.7;
    disk(x, y, rnd() * 2.2);
  }
  g.globalAlpha = 1;
  if ((n === 1 || n === 2) && photo) {
    const y = n === 1 ? 159 : 527;
    const arch = new Path2D(
      "M 74 " + (y + 610) + " v-347 a466 257 0 0 1 932 0 v347 Z",
    );
    g.save();
    g.clip(arch);
    g.clearRect(0, 0, 1080, 1350);
    g.restore();
    g.strokeStyle = gold;
    g.lineWidth = 4;
    g.stroke(arch);
  }
  const x = n === 2 ? 870 : 540,
    y = [230, 139, 245, 852, 361][n],
    r = [101, 30, 84, 46, 153][n];
  const halo = g.createRadialGradient(x, y, r * 0.6, x, y, 2.1 * r);
  halo.addColorStop(0, "#ffcc8188");
  halo.addColorStop(1, "#ffbe7500");
  g.fillStyle = halo;
  disk(x, y, 2.1 * r);
  const glow = g.createLinearGradient(x, y - r, x, y + r);
  glow.addColorStop(0, "#fff6ce");
  glow.addColorStop(1, "#f59868");
  g.fillStyle = glow;
  disk(x, y, r);
  g.lineWidth = 2;
  g.strokeStyle = gold;
  g.beginPath();
  g.arc(x, y, r + 12, 0, 2 * Math.PI);
  g.stroke();
  for (const side of [-1, 1]) {
    g.save();
    g.translate(x + side * r * 0.72, y + r * 0.55);
    g.scale((side * r) / 100, r / 100);
    g.strokeStyle = "#ffe4ab";
    g.lineWidth = 2;
    g.stroke(
      new Path2D(
        "M-24 4H67a12 12 0 0 0 0-24H42a9 9 0 0 1 0-18h54a9 9 0 0 1 0 18H84M-56 13h221m-121 10h174M68-28h51a9 9 0 0 1 0 18H99",
      ),
    );
    g.restore();
  }
  if (n === 4 || (!photo && n === 0)) {
    for (let k = 0; k < 4; k++) {
      g.fillStyle = ["#805578", "#513659", "#30254e", navy][k];
      g.beginPath();
      g.moveTo(0, 1350);
      for (let i = 0; i <= 1080; i += 4)
        g.lineTo(
          i,
          1010 +
            k * 80 +
            62 * Math.sin(i / 185 + k * 2) +
            19 * Math.sin(i / 50 + k) +
            rnd() * 7,
        );
      g.lineTo(1080, 1350);
      g.fill();
    }
  }
  g.strokeStyle = "#ffdfabbb";
  g.lineWidth = 2;
  g.stroke(
    new Path2D(
      "M32 110 V84 Q83 84 83 32 H997 Q997 84 1048 84 V1266 Q997 1266 997 1318 H83 Q83 1266 32 1266Z",
    ),
  );
  g.fillStyle = gold;
  for (const [a, b] of [
    [108, 145],
    [969, 1195],
    [160, 1126],
    [929, 186],
  ]) {
    g.save();
    g.translate(a, b);
    g.fill(new Path2D("M0 -24 Q2 -2 17 0 Q2 2 0 24 Q-2 2 -17 0 Q-2 -2 0 -24"));
    g.restore();
  }
}
function ticket(
  g: CanvasRenderingContext2D,
  n: number,
  hue: string,
  colors: string[],
  photo: boolean,
) {
  const ink = "#101013",
    paper = "#fffefa";
  const top = photo ? (n ? 391 : 139) : 440,
    bottom = photo ? (n ? 953 : 696) : 800;
  g.fillStyle = hue;
  g.fillRect(0, 0, 1080, 1350);
  g.fillStyle = paper;
  g.beginPath();
  g.roundRect(37, 37, 1006, 1276, 40);
  g.fill();
  g.clearRect(37, top, 1006, bottom - top);
  if (!photo) {
    g.fillStyle = paper;
    g.fillRect(37, top, 1006, bottom - top);
  }
  const y = n ? bottom - 88 : top + 100;
  g.save();
  g.translate(216, y);
  g.scale(0.8, 0.8);
  if (!n) g.scale(1, -1);
  g.lineWidth = 32;
  for (let i = 0; i < 3; i++) {
    g.strokeStyle = colors[i] || hue;
    g.stroke(
      new Path2D(
        "M620 -94 C790 -260 830 110 946 -51 S874 -156 891 -72 S1010 82 1120 -118",
      ),
    );
    g.translate(0, 27);
  }
  g.restore();
  const tear = 1129;
  g.strokeStyle = ink;
  g.lineWidth = 3;
  g.setLineDash([13, 11]);
  g.beginPath();
  g.moveTo(37, tear);
  g.lineTo(1043, tear);
  g.stroke();
  g.setLineDash([]);
  g.fillStyle = hue;
  for (const x of [37, 1043]) {
    g.beginPath();
    g.arc(x, tear, 31, 0, 2 * Math.PI);
    g.fill();
  }
  g.fillStyle = ink;
  for (let x = 798, j = 0; x < 992; j++) {
    const width = [3, 7, 4, 2, 11, 4, 2, 6, 3][j % 9];
    g.fillRect(x, 1164, width, 72);
    x += width + 4;
  }
}
