// Normalized poster artwork. Rendered identically in previews, PNGs and presentation backgrounds.
export function motif(
  name?: string,
  theme?: { back: string; ink: string; accent: string },
) {
  if (!name || !Object.hasOwn(paints, name)) return;
  const c = document.createElement("canvas");
  c.width = 1080;
  c.height = 1350;
  const g = c.getContext("2d")!;
  const rect = (x: number, y: number, w: number, h: number, c: string) => {
    g.fillStyle = c;
    g.fillRect(x, y, w, h);
  };
  const disk = (x: number, y: number, r: number, c: string) => {
    g.fillStyle = c;
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
  };
  const { accent, back: b, ink: k } = theme || paints[name];
  const a =
    theme && ["브리핑", "극장 티켓", "현장 스케치", "해질녘"].includes(name)
      ? "rgba(" +
        [1, 3, 5].map((i) => parseInt(accent.slice(i, i + 2), 16)).join(",") +
        ",0.28)"
      : accent;
  rect(0, 0, 1080, 1350, b);
  switch (name) {
    case "극장 티켓":
      rect(0, 905, 1080, 445, a);
      for (let i = 0; i < 26; i++) rect(i * 44, 904, 23, 3, k);
      for (let i = 0; i < 2; i++) disk(i * 1080, 906, 35, k);
      for (let i = 0; i < 70; i++)
        rect(65 + i * 13, 1260, 1 + ((i * 17) % 9), 51, k);
      break;
    case "필름 프레임":
      for (let i = 0; i < 17; i++) {
        rect(13, 184 + i * 39, 20, 23, a);
        rect(1047, 184 + i * 39, 20, 23, a);
      }
      break;
    case "문화 잡지":
      rect(0, 179, 1080, 3, k);
      rect(0, 187, 1080, 1, k);
      rect(69, 1169, 945, 7, a);
      break;
    case "두 빛깔":
      rect(540, 180, 540, 1170, a);
      break;
    case "초대장":
      g.strokeStyle = a;
      g.lineWidth = 3;
      g.strokeRect(32, 32, 1016, 1286);
      g.strokeRect(42, 42, 996, 1266);
      disk(540, 277, 54, a);
      disk(557, 261, 49, b);
      break;
    case "책갈피":
      rect(70, 177, 118, 1173, a);
      rect(208, 177, 1, 1173, k);
      break;
    case "숫자 포스터":
      for (let i = 0; i < 8; i++) rect(65 + i * 120, 697, 70, 13, a);
      break;
    case "브리핑":
      rect(0, 170, 1080, 350, a);
      rect(69, 1169, 940, 2, k);
      break;
    case "원고지":
      g.globalAlpha = 0.14;
      for (let i = 0; i < 23; i++) rect(0, 175 + 55 * i, 1080, 1, k);
      for (let i = 0; i < 20; i++) rect(55 * i, 175, 1, 1175, k);
      break;
    case "달빛 공연":
      disk(835, 327, 280, a);
      disk(825, 264, 264, b);
      for (let i = 0; i < 6; i++) rect(0, 1240 + 18 * i, 1080, 3, a);
      break;
    case "레코드":
      for (let i = 0; i < 19; i++) disk(1040, 990, 456 - i * 20, i % 2 ? k : a);
      disk(1040, 990, 30, b);
      break;
    case "봄 소식":
      for (const [x, y, r] of [
        [880, 1100, 164],
        [173, 1120, 109],
        [548, 1320, 93],
      ]) {
        for (let i = 0; i < 6; i++)
          disk(
            x + r * Math.sin((i * Math.PI) / 3),
            y + r * Math.cos((i * Math.PI) / 3),
            r * 0.71,
            a,
          );
        disk(x, y, r * 0.45, k);
      }
      break;
    case "공연 순서":
      rect(0, 180, 1080, 3, k);
      rect(389, 180, 3, 1120, k);
      rect(0, 1287, 1080, 8, a);
      break;
    case "포토 엽서":
      rect(50, 174, 980, 720, "#ffffff");
      rect(398, 143, 289, 63, a);
      break;
    case "포인트 인터뷰":
      g.fillStyle = a;
      g.font = "bold 320px Georgia";
      g.fillText("“", 60, 444);
      rect(70, 1125, 941, 4, k);
      break;
    case "세로 화보":
      rect(0, 169, 675, 1181, a);
      break;
    case "갤러리":
      rect(70, 680, 947, 3, k);
      rect(70, 706, 119, 15, a);
      break;
    case "단색 공지":
      rect(67, 215, 130, 21, a);
      rect(67, 1210, 947, 3, k);
      break;
    case "해질녘": {
      const g1 = g.createLinearGradient(0, 0, 0, 1350);
      g1.addColorStop(0, b);
      g1.addColorStop(1, a);
      g.fillStyle = g1;
      g.fillRect(0, 0, 1080, 1350);
      disk(540, 337, 121, "#ffe1aa");
      break;
    }
    case "현장 스케치":
      rect(0, 0, 1080, 154, a);
      rect(0, 1234, 1080, 116, a);
      break;
  }
  return c;
}
const colors: Record<string, [string, string, string]> = {
  "극장 티켓": ["#fff1d2", "#101e33", "#faa151"],
  "필름 프레임": ["#171714", "#fff3df", "#d7d2c7"],
  "문화 잡지": ["#fffafa", "#171d2c", "#e74933"],
  "두 빛깔": ["#f2eddc", "#192754", "#feb75e"],
  초대장: ["#132f29", "#fff2cf", "#dda558"],
  책갈피: ["#f9f4eb", "#323024", "#d0422c"],
  "숫자 포스터": ["#1e32aa", "#ffffff", "#fbe638"],
  브리핑: ["#eef5ff", "#042757", "#8cc3ff"],
  원고지: ["#fff9ee", "#233a33", "#9aac86"],
  "달빛 공연": ["#141638", "#fff7dc", "#ffc681"],
  레코드: ["#f7c951", "#181427", "#eb492a"],
  "봄 소식": ["#fff1e8", "#362244", "#f68288"],
  "공연 순서": ["#102d43", "#fff1d3", "#ff6440"],
  "포토 엽서": ["#ecdcc6", "#292424", "#ce8a65"],
  "포인트 인터뷰": ["#f7f1ef", "#202c38", "#bc4334"],
  "세로 화보": ["#2c1645", "#ffe8d3", "#eb6554"],
  갤러리: ["#fefbf3", "#281e13", "#1a643e"],
  "단색 공지": ["#171717", "#fbfaf4", "#cfff38"],
  해질녘: ["#fdd7b3", "#351c29", "#ef8061"],
  "현장 스케치": ["#fbf6e9", "#0f3431", "#b4ddd4"],
};
export const paints: Record<
  string,
  { back: string; ink: string; accent: string }
> = Object.fromEntries(
  Object.entries(colors).map(([k, [back, ink, accent]]) => [
    k,
    { back, ink, accent },
  ]),
);
