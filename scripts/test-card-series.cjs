const { chromium } = require("playwright"),
  fs = require("fs"),
  path = require("path"),
  sharp = require("sharp"),
  assert = require("node:assert/strict"),
  { unzipSync } = require("fflate");
const [dest, kv, photo, dance, reference] = process.argv.slice(2);
fs.mkdirSync(dest, { recursive: true });
const file = (n) => path.join(dest, n);
(async () => {
  const b = await chromium.launch({ channel: "msedge" }),
    p = await b.newPage({ viewport: { width: 1366, height: 800 } });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  const click = (name) => p.getByRole("button", { name, exact: true }).click(),
    field = (name) => p.getByLabel(name, { exact: true });
  async function save(label, n) {
    const d = p.waitForEvent("download");
    await click(label);
    await (await d).saveAs(file(n));
  }
  p.setDefaultTimeout(12000);
  try {
    await p.route("**/_vercel/**", (r) =>
      r.fulfill({ body: "", contentType: "application/javascript" }),
    );
    await p.goto(process.env.CARDNEWS_TEST_URL || "http://127.0.0.1:3087", {
      waitUntil: "domcontentloaded",
      timeout: 60000,
    });
    await p.waitForTimeout(1800);
    await click("카드뉴스 만들기");
    for (const type of [false, true]) {
      const n = type ? "글중심" : "한국춤";
      await click("시리즈 만들기");
      if(!type)await click("행사 전용");
      await field("행사·브랜드").fill(
        type ? "예술숲   /   무대 노트" : "2026 서울 한국춤 페스티벌",
      );
      if (!type) {
        if (reference) {
          await field("디자인 레퍼런스").setInputFiles(reference);
          await click("AI로 레퍼런스 분석");
          await p.getByText(/추천 구도를 적용/).waitFor({ timeout: 120000 });
        }
        await click("매거진");
        await field("표지 키비주얼").setInputFiles(kv);
        for (const [label, value] of [
          ["명조", true],
          ["가운데", false],
          ["밝은 배경", false],
        ]) {
          const btn = p.getByRole("button", { name: label, exact: true });
          if ((await btn.getAttribute("aria-pressed")) !== String(value))
            await btn.click();
        }
      } else await click("글 중심");
      const rows = type
        ? [
            [
              "공연장에선\n언제 박수를\n쳐야 할까요?",
              "처음 한국춤을 보러 가는 분께",
            ],
            [
              "춤이 멈춰도\n끝은 아닐 때",
              "손끝이 멎은 뒤에도 장단은 이어집니다.\n잠깐의 정적이 다음 동작을 준비하는\n시간일 수도 있어요.",
            ],
            [
              "장단이 끝나고\n인사가 이어지면",
              "무용수가 객석을 향해 인사를 건넬 때,\n마음에 남은 장면을 떠올리며\n박수를 보내 보세요.",
            ],
            [
              "조금 늦어도\n괜찮아요",
              "언제 박수칠지 고민하느라\n좋아하는 장면을 놓치지 마세요.",
            ],
          ]
        : [
            ["잇는\n춤", "개막공연  ·  12. 7. (월) 오후 7시\n서울남산국악당"],
            [
              "구음검무",
              "장인숙 희원무용단\n\n목소리로 빚은 가락에 두 손의 칼이 길을 냅니다.",
            ],
            [
              "강선영류 태평무",
              "이소정\n\n넓은 소매 아래, 잔걸음이 장단을 촘촘히 채웁니다.",
            ],
            [
              "서울에서\n춤을 만나요",
              "12. 7. (월) — 12. 8. (화)\n서울남산국악당 · 남산골한옥마을",
            ],
          ];
      for (const [i, [h, v]] of rows.entries()) {
        await click("시리즈 " + (i + 1) + "장");
        await field("카드 제목").fill(h);
        await field("본문").fill(v);
        if (!type && (i === 1 || i === 2))
          await field("이 장의 사진").setInputFiles(i === 1 ? photo : dance);
      }
      await click("시리즈 1장");
      if (!type) {
        await click("전면 사진");
        await p.waitForTimeout(450);
        await p.screenshot({ path: file("전면사진화면.png") });
        await click("매거진");
      }
      await p.waitForTimeout(550);
      await p.screenshot({ path: file(n + "화면.png") });
      const boxes = await p
        .locator('button[aria-label^="시리즈 "] > canvas')
        .evaluateAll((a) => a.map((c) => c.getBoundingClientRect().toJSON()));
      assert.equal(boxes.length, 4);
      for (const [i, a] of boxes.entries())
        for (const z of boxes.slice(i + 1))
          assert(
            a.right <= z.left ||
              a.left >= z.right ||
              a.bottom <= z.top ||
              a.top >= z.bottom,
          );
      await click(type ? "자유 편집" : "원본 고정하고 시작");
      await click("2번 카드 선택");
      await save("작업 파일 저장", n + ".cardnews.json");
      await save("전체 PNG 저장", n + ".zip");
      await save("미리캔버스용 PPTX", n + ".pptx");
      const deck = JSON.parse(
        fs.readFileSync(file(n + ".cardnews.json"), "utf8"),
      );
      assert.equal(deck.cards.length, 4);
      assert.equal(
        deck.cards.filter((c) => c.photo || c.logo).length,
        type ? 0 : 3,
      );
      const parts = Object.values(unzipSync(fs.readFileSync(file(n + ".zip"))));
      assert.equal(parts.length, 4);
      const tiles = await Promise.all(
        parts.map(async (buffer, i) => {
          fs.writeFileSync(file(n + (i + 1) + ".png"), buffer);
          const im = sharp(buffer);
          const m = await im.metadata();
          assert.equal(m.width, 1080);
          assert.equal(m.height, 1350);
          return {
            input: await im.resize(324).png().toBuffer(),
            left: i * 334,
            top: 0,
          };
        }),
      );
      await sharp({
        create: {
          width: 1326,
          height: 405,
          channels: 3,
          background: "#e2e5e7",
        },
      })
        .composite(tiles)
        .png()
        .toFile(file(n + ".png"));
      await p.reload({ waitUntil: "domcontentloaded" });
      await p.waitForTimeout(1500);
      await click("카드뉴스 만들기");
      await click("2번 카드 선택");
      if (type) await click("제목");
      assert.equal(
        await field(type ? "선택한 글씨 내용" : "제목").inputValue(),
        rows[1][0],
      );
      console.log(n, "PASS");
    }
    assert.deepEqual(errors, []);
  } catch (e) {
    await p.screenshot({ path: ".tmp/series-error.png" });
    console.log(
      await p
        .locator("body")
        .innerText()
        .then((x) => x.slice(-350)),
    );
    throw e;
  } finally {
    await b.close();
  }
})();
