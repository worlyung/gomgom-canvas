import {
  cardId,
  layoutText,
  makeCard,
  type NewsCard,
  type CardText,
} from "./cardnews";
import { sharedFonts, sans } from "./card-fonts";
import { editorial } from "./card-editorial";

// Name, category, paper, ink, highlight, face, headline, deck copy.
export const signatures: [
  string,
  string,
  string,
  string,
  string,
  number,
  string,
  string,
][] = [
  [
    "꽃의 정원",
    "축제",
    "#fff2d6",
    "#173b2d",
    "#f85b4c",
    2,
    "꽃이 피는 정원",
    "봄꽃 산책과 정원 음악회|꽃길 산책|나만의 꽃다발|정원의 작은 연주회|봄날에 만나요",
  ],
  [
    "재즈 클럽",
    "문화예술",
    "#19182f",
    "#ffdf9d",
    "#ff6535",
    3,
    "한밤의 재즈",
    "바이닐로 만나는 작은 음악회|오늘의 음반|피아노 트리오|즉흥 연주|마지막 한 곡",
  ],
  [
    "과일 상점",
    "축제",
    "#ffdf65",
    "#164638",
    "#ff562c",
    4,
    "주말 과일장",
    "농부들이 직접 여는 제철 시장|오늘의 수확|농부의 식탁|귤잼 만들기|장바구니를 챙겨요",
  ],
  [
    "능선 산책",
    "기록",
    "#f8ead4",
    "#283849",
    "#cd4c36",
    1,
    "숲을 걷는 시간",
    "해 질 무렵 능선을 따라 걷습니다|숲길 초입|나무 그늘 아래|노을이 머무는 곳|다시 숲으로",
  ],
  [
    "조형 전시",
    "문화예술",
    "#f3efe7",
    "#141516",
    "#e94923",
    20,
    "점과 면의 사이",
    "기하학으로 읽는 현대미술|작가의 노트|빛의 방향|공간의 리듬|다음 전시",
  ],
  [
    "시네마",
    "문화예술",
    "#780e25",
    "#ffe9b9",
    "#fabc54",
    2,
    "옥상 영화제",
    "도시의 지붕 위에서 만나는 영화|단편 상영|감독과의 대화|별빛 극장|엔딩 크레딧",
  ],
  [
    "종이와 잉크",
    "교육",
    "#e9eddf",
    "#133e30",
    "#ec6642",
    7,
    "동네 책방 모임",
    "한 권을 천천히 읽는 저녁|첫 번째 문장|낭독의 시간|독서 노트|다음에 읽을 책",
  ],
  [
    "달항아리",
    "문화예술",
    "#273d3b",
    "#f6ecd4",
    "#e2af72",
    1,
    "백자의 온도",
    "흙과 불로 빚은 생활의 그릇|흙을 고르다|물레 위의 하루|가마를 열다|우리의 식탁",
  ],
  [
    "사운드 웨이브",
    "축제",
    "#171529",
    "#eef1ff",
    "#c1ff45",
    20,
    "사운드 파크",
    "잔디밭을 채우는 전자음악|첫 무대|라이브 세션|오늘의 디제이|마지막 무대",
  ],
  [
    "도시 포럼",
    "회사",
    "#183abc",
    "#f5f5ed",
    "#b3ecff",
    19,
    "도시의 내일",
    "공공 공간과 도시를 이야기합니다|기조 강연|사례 발표|열린 토론|질문을 모읍니다",
  ],
  [
    "바다 여행",
    "기록",
    "#cff2f4",
    "#113b6a",
    "#f95239",
    6,
    "여름의 항구",
    "바다를 따라 만난 세 가지 풍경|첫 배가 떠나는 아침|방파제 산책|등대의 불빛|항구의 저녁",
  ],
  [
    "그림 놀이터",
    "교육",
    "#fff1db",
    "#322539",
    "#ff653c",
    9,
    "마음껏 그려요",
    "어린이를 위한 주말 미술 교실|색을 섞어요|종이를 오려요|친구와 함께 그려요|작은 전시회",
  ],
  [
    "눈 내린 마을",
    "축제",
    "#242e5c",
    "#fff7de",
    "#ffbe65",
    2,
    "겨울 마을 축제",
    "골목마다 불이 켜지는 저녁|트리 점등|겨울 장터|합창단의 노래|따뜻한 귀갓길",
  ],
  [
    "달빛 화보",
    "기록",
    "#111633",
    "#fff8e7",
    "#e7c595",
    2,
    "달빛 산책",
    "밤에 만난 세 장면|돌다리를 건너|강가의 밤|반짝이는 객석|다시 만나요",
  ],
  [
    "공연 티켓",
    "문화예술",
    "#fffefa",
    "#131318",
    "#37a8fe",
    20,
    "무대의 문을 열다",
    "공연장을 소개합니다|첫 번째 극장|대극장|무용 연습실|실내악 공연장",
  ],
];
export function samples(i: number) {
  const [, , , , , , heading, copy] = signatures[i],
    [body, ...more] = copy.split("|");
  return [
    { heading, body, purpose: "표지" },
    ...more.map((heading, j) => ({
      heading,
      body: "",
      purpose: j === 3 ? "마무리" : "본문",
    })),
  ];
}
const cache = new Map<string, string>();
function illustration(i: number, phase: number) {
  const key = i + "-" + phase;
  const cached = cache.get(key);
  if (cached) return cached;
  const [, , paper, ink, accent] = signatures[i];
  const c = document.createElement("canvas");
  c.width = 1080;
  c.height = 610;
  const g = c.getContext("2d")!,
    tau = 2 * Math.PI;
  const rect = (x: number, y: number, w: number, h: number, color: string) => {
    g.fillStyle = color;
    g.fillRect(x, y, w, h);
  };
  const dot = (
    x: number,
    y: number,
    r: number,
    color: string,
    ry = r,
    angle = 0,
  ) => {
    g.fillStyle = color;
    g.beginPath();
    g.ellipse(x, y, r, ry, angle, 0, tau);
    g.fill();
  };
  const path = (d: string, color: string, line = 0) => {
    const p = new Path2D(d);
    if (line) {
      g.strokeStyle = color;
      g.lineWidth = line;
      g.stroke(p);
    } else {
      g.fillStyle = color;
      g.fill(p);
    }
  };
  const turn = (x: number, y: number, a: number, draw: () => void) => {
    g.save();
    g.translate(x, y);
    g.rotate(a);
    draw();
    g.restore();
  };
  const star = (x: number, y: number, r: number, color: string) =>
    turn(x, y, 0, () => {
      g.scale(r, r);
      path("M0 -1 Q.1 -.1 1 0 Q.1 .1 0 1 Q-.1 .1 -1 0 Q-.1 -.1 0 -1", color);
    });
  let seed = phase + 16;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const cream = "#fff3d9",
    blue = "#2d53d4",
    green = "#198359";
  if (phase % 2) {
    g.translate(1080, 0);
    g.scale(-1, 1);
  }
  switch (i) {
    case 0:
      for (const [k, [x, y, r]] of [
        [96, 338, 94],
        [277, 184, 134],
        [540, 334, 152],
        [825, 148, 114],
        [1003, 378, 110],
      ].entries()) {
        const f = [accent, "#ffb620", accent, "#6383ef", "#ffb620"][k];
        path("M" + x + " " + y + " q-55 208 35 520", ink, 12);
        dot(x - 66, y + 207, 83, green, 30, 0.62);
        dot(x + 57, y + 155, 90, ink, 28, -0.76);
        for (let j = 0; j < 8; j++)
          turn(x, y, (j * tau) / 8 + 0.2, () =>
            dot(r * 0.6, 0, r * 0.53, f, r * 0.29),
          );
        dot(x, y, r * 0.34, ink);
        for (let a = 0; a < 15; a++)
          dot(
            x + rand() * r * 0.4 - r * 0.2,
            y + rand() * r * 0.4 - r * 0.2,
            3,
            cream,
          );
      }
      break;
    case 1:
      dot(738, 362, 355, accent);
      dot(738, 362, 332, "#0a0a16");
      for (let r = 124; r < 330; r += 11) {
        g.beginPath();
        g.arc(738, 362, r, 0, tau);
        g.strokeStyle = "#434158";
        g.lineWidth = 2;
        g.stroke();
      }
      dot(738, 362, 111, ink);
      dot(738, 362, 15, paper);
      turn(55, 300, -0.32, () => {
        path("M0 0 H300 Q445 0 556 -130 V180 Q445 52 300 52 H0Z", ink);
        path("M105 48V114Q105 186 175 186H300Q356 186 356 121V45", accent, 22);
        for (let j = 0; j < 3; j++) {
          rect(154 + j * 57, -61, 17, 187, accent);
          rect(140 + j * 57, -68, 45, 13, ink);
        }
      });
      star(253, 75, 42, accent);
      star(915, 332, 68, ink);
      star(78, 502, 70, accent);
      break;
    case 2:
      for (let a = 0; a < 14; a++)
        for (let b = 0; b < 3; b++)
          if ((a + b) % 2 === 0) rect(a * 84, 412 + b * 84, 84, 84, cream);
      for (const [j, [x, y, r]] of [
        [224, 333, 173],
        [545, 295, 213],
        [868, 389, 161],
      ].entries()) {
        dot(x, y, r, accent);
        dot(x + 59, y - r + 9, 96, ink, 39, -0.44);
        if (j === 1) {
          dot(x, y, r - 19, cream);
          dot(x, y, r - 33, "#ff9c19");
          for (let a = 0; a < 10; a++)
            turn(x, y, (a * tau) / 10, () => rect(0, -4, r - 25, 8, cream));
          dot(x, y, 22, cream);
        } else {
          dot(x - 64, y - 60, 25, cream, 10, -0.8);
          dot(x - 35, y - 82, 7, cream);
        }
      }
      break;
    case 3:
    case 12: {
      const winter = i === 12;
      dot(752, 166, 126, accent);
      const colors = winter
        ? ["#606ba4", "#454f85", "#17264b", "#cfe3ed"]
        : ["#eeaa71", "#cb6b4c", "#425d62", ink];
      colors.forEach((v, k) => {
        g.beginPath();
        g.moveTo(0, 610);
        for (let x = 0; x <= 1080; x += 3)
          g.lineTo(
            x,
            224 +
              k * 100 +
              86 * Math.sin(x / 165 + k * 3 + phase) +
              21 * Math.cos(x / 63 + k) +
              rand() * 5,
          );
        g.lineTo(1080, 610);
        g.fillStyle = v;
        g.fill();
      });
      for (let k = 0; k < 32; k++) {
        const x = rand() * 1080,
          y = 490 + 70 * Math.sin(x / 150),
          h = 45 + rand() * 120;
        turn(x, y, 0, () => {
          g.scale(h / 100, h / 100);
          path("M0 -90L-34 0H34Z", winter ? "#112147" : "#112e38");
          rect(-4, 0, 8, 88, winter ? "#112147" : "#112e38");
        });
      }
      if (winter) {
        for (const [x, y] of [
          [103, 411],
          [375, 378],
          [580, 438],
          [819, 377],
        ])
          turn(x, y, 0, () => {
            rect(0, 0, 145, 119, "#bc4841");
            path("M-12 0L72 -78L157 0Z", cream);
            rect(22, 27, 34, 40, accent);
            rect(81, 27, 34, 40, accent);
          });
        for (let a = 0; a < 140; a++)
          dot(rand() * 1080, rand() * 610, rand() * 4 + 1, cream);
      }
      break;
    }
    case 4:
      for (let j = 0; j < 6; j++)
        turn(
          180 + (j % 3) * 360,
          160 + Math.floor(j / 3) * 300,
          (j * Math.PI) / 2,
          () => {
            const tone = [blue, accent, "#edb11d", ink, green, accent][j];
            if (j % 3 === 0) {
              dot(0, 0, 148, tone);
              dot(0, 0, 71, paper);
            } else if (j % 3 === 1)
              path("M-148 -148A296 296 0 0 1 148 148H-148Z", tone);
            else
              for (let k = -4; k <= 4; k++)
                rect(k * 33 - 9, -147, 18, 294, tone);
          },
        );
      break;
    case 5:
      path("M0 33L1080 353V472L0 573Z", "#ad2830");
      for (let k = 0; k < 16; k++)
        turn(530, 285, (k - 8) * 0.042, () =>
          rect(-720, -1, 1440, 2, "#f6ad6038"),
        );
      turn(535, 295, -0.17, () => {
        rect(-660, -144, 1320, 288, "#261523");
        for (let j = -12; j <= 12; j++)
          for (const y of [-132, 111]) rect(j * 54, y, 25, 20, ink);
        for (let j = -2; j < 3; j++) {
          rect(j * 273 - 124, -94, 248, 188, j % 2 ? accent : "#c44436");
          dot(j * 273 + 33, -32, 44, ink);
          path(
            "M" + (j * 273 - 124) + " 94l73 -119 55 68 51 -44 69 95Z",
            paper,
          );
        }
      });
      star(880, 95, 63, ink);
      star(246, 511, 65, accent);
      break;
    case 6:
      for (let k = 0; k < 5; k++)
        turn(528, 559, (k - 2) * 0.16, () => {
          const v = [ink, accent, "#f5b831", green, cream][k];
          path(
            "M0 0 Q-137 -104 -366 -67V-412Q-139 -460 0 -350Q144 -452 366 -412V-67Q139 -109 0 0",
            v,
          );
          if (k === 4) {
            for (let l = 0; l < 9; l++)
              for (const d of [-1, 1])
                turn(0, 0, 0, () => {
                  g.scale(d, 1);
                  path("M29 " + (-308 + l * 26) + "q116 -62 282 -56", ink, 4);
                });
            rect(77, -391, 39, 218, accent);
          }
        });
      break;
    case 7:
      dot(520, 295, 283, "#355655");
      dot(533, 568, 320, "#182e2f", 23);
      path(
        "M438 65H616V95C616 119 801 135 791 331Q780 472 622 530V564H432V531Q256 455 261 318C267 137 438 121 438 95Z",
        cream,
      );
      g.save();
      g.clip(
        new Path2D(
          "M438 85H615V106C635 122 801 135 791 331Q780 472 622 530V564H432V531Q256 455 261 318C267 137 438 121 438 95Z",
        ),
      );
      for (let j = 0; j < 6000; j++) {
        const x = rand() * 550;
        g.globalAlpha = 0.04 + (0.35 * x) / 550;
        dot(x + 255, rand() * 560, rand() * 2, "#ab8253");
      }
      g.restore();
      dot(527, 67, 90, accent, 10);
      path("M944 610Q945 299 754 61", accent, 5);
      for (let j = 0; j < 9; j++)
        dot(777 + j * 18, 117 + j * 42, 52, accent, 10, j % 2 ? -0.67 : 0.7);
      break;
    case 8:
      for (let j = 0; j < 60; j++) {
        g.beginPath();
        for (let x = 0; x < 1081; x += 3)
          g.lineTo(
            x,
            300 +
              (102 + 96 * Math.cos(x / 113 + j * 0.041)) *
                Math.sin(x / 146 + j * 0.074 + phase) +
              j * 1.5,
          );
        g.strokeStyle = j < 33 ? "#9977ff" : accent;
        g.lineWidth = 3;
        g.stroke();
      }
      star(217, 159, 46, ink);
      star(849, 460, 66, accent);
      break;
    case 9:
      for (let j = 0; j < 10; j++) {
        const x = j * 117,
          y = 60 + 89 * (j % 4);
        turn(x, y, 0, () => {
          path("M0 600V0L66 -42V570Z", accent);
          path("M66 -42L148 8V560H66Z", "#101f78");
          for (let l = 0; l < 13; l++)
            path("M3 " + (l * 40 + 12) + "l60 -38", paper, 6);
        });
      }
      break;
    case 10:
      dot(781, 152, 128, accent);
      rect(0, 331, 1080, 280, "#3a9cd1");
      path("M416 11V369H170Z", cream);
      path("M443 81V369H618Z", "#ffad29");
      path("M147 386H648L576 454H211Z", ink);
      for (let j = 0; j < 7; j++)
        for (let k = 0; k < 6; k++)
          path(
            "M" +
              (k * 210 - j * 15) +
              " " +
              (456 + j * 25) +
              "q52 -34 105 0t105 0",
            j % 2 ? ink : cream,
            7,
          );
      for (let j = 0; j < 3; j++)
        path(
          "M" +
            (580 + j * 98) +
            " " +
            (119 - j * 21) +
            "q20 -6 34 13q6 -21 31 -27",
          ink,
          6,
        );
      break;
    case 11:
      for (let j = 0; j < 6; j++)
        turn(85 + j * 177, 120 + rand() * 130, rand() * 0.5 - 0.25, () => {
          const v = [blue, accent, green, "#ffa520", "#a05dbc", "#ec7ea5"][j];
          rect(-65, 0, 130, 520, v);
          path("M-65 0L0 -102L65 0Z", "#efc692");
          path("M-24 -65L0 -102L24 -65Z", v);
          dot(-24, 74, 11, ink);
          dot(24, 74, 11, ink);
          path("M-24 102q24 34 48 0", ink, 7);
          rect(-65, 210, 130, 12, cream);
          rect(-65, 237, 130, 12, cream);
        });
      break;
  }
  const src = c.toDataURL();
  cache.set(key, src);
  return src;
}

export function signatureCard(
  i: number,
  p: { heading: string; body: string; photo?: string; purpose?: string },
  brand: string,
  k: number,
  total: number,
  face = "",
  centered = false,
): NewsCard {
  const [, , bg, ink, accent, f] = signatures[i],
    title = face || sharedFonts[f].family;
  const c = makeCard(),
    hero = p.purpose ? p.purpose === "표지" : k === 0;
  Object.assign(c, {
    purpose: p.purpose || (hero ? "표지" : k === total - 1 ? "마무리" : "본문"),
    layout: "cover",
    background: bg,
    accent,
    seriesColors: { ink, back: bg, accent },
    photo: p.photo,
    typeOnly: !p.photo,
    shade: 0,
    frame: { x: 0, y: 0, width: 1080, height: 1350, fit: false },
  });
  const ctx = document.createElement("canvas").getContext("2d")!;
  c.texts = [];
  function line(
    role: string,
    text: string,
    x: number,
    y: number,
    width: number,
    size: number,
    h: number,
    align: CardText["align"],
    family: string,
    tracking: number,
  ) {
    const t: CardText = {
      role,
      id: cardId(),
      text,
      x,
      y,
      width,
      size,
      color: ink,
      fontFamily: family,
      tracking,
      leading: role === "제목" ? 1.14 : 1.42,
      bold: false,
      align,
      wrapWords: true,
    };
    while (t.size > 16 && layoutText(ctx, t).height > h) t.size--;
    if (layoutText(ctx, t).height > h)
      throw Error(k + 1 + "장 문구를 나눠 주세요.");
    c.texts.push(t);
    return layoutText(ctx, t).height;
  }
  line("행사명", brand, 76, 68, 675, 32, 88, "left", sans + " 미디엄", 1);
  line(
    "쪽수",
    String(k + 1).padStart(2, "0") + " / " + String(total).padStart(2, "0"),
    790,
    68,
    214,
    32,
    65,
    "right",
    sans + " 미디엄",
    1,
  );
  const center = centered || [0, 2, 5, 7, 10, 11, 12].includes(i);
  const align = center ? "center" : "left";
  const topArt =
    !p.photo && ([4, 6, 7, 9].includes(i) ? hero : k % 3 === 2 && !hero);
  const topPhoto = p.photo && k % 2 === 1;
  const y = topPhoto ? 837 : topArt ? 815 : hero ? 210 : 203;
  const tall = hero || !p.body;
  const h = line(
    "제목",
    p.heading,
    70,
    y,
    940,
    tall ? 140 : 106,
    tall ? 292 : 167,
    align,
    title,
    i === 7 ? 6 : f >= 17 ? -5 : -2,
  );
  const by = y + h + 27;
  line(
    "본문",
    p.body,
    74,
    by,
    932,
    hero ? 45 : 42,
    Math.min((topArt || topPhoto ? 1228 : 660) - by, 246),
    align,
    sans,
    -1,
  );
  if (i === 13 || i === 14) {
    const tones = ["#37a8fe", "#ff8b1d", "#ff438d", "#0bac62"];
    editorial(
      c,
      i === 13 ? "journal" : "venue",
      tones[k % 4],
      k,
      tones.slice(k % 4).concat(tones.slice(0, k % 4)),
    );
    return c;
  }
  const phase = hero ? 0 : (k % 3) + 1;
  const w = p.photo ? 252 : 1080;
  const height = Math.round((610 * w) / 1080);
  c.decorations = [
    {
      name: "시리즈 삽화 · " + signatures[i][0],
      x: p.photo ? 791 : 0,
      y: p.photo ? (topPhoto ? 657 : 603) : topArt ? 159 : 740,
      width: w,
      height,
      src: illustration(i, phase),
    },
  ];
  c.frame = p.photo
    ? {
        x: 64,
        y: topPhoto ? 176 : 714,
        width: 952,
        height: topPhoto ? 561 : 564,
        fit: false,
      }
    : { x: 64, y: 688, width: 952, height: 560, fit: false };
  return c;
}
