const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const { unzipSync } = require("fflate");
(async () => {
  const browser = await chromium.launch({ channel: "msedge" });
  const page = await browser.newPage({
    viewport: { width: 1280, height: 800 },
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const out = ".tmp/carousel";
  fs.mkdirSync(out, { recursive: true });
  const click = (name) =>
    page.getByRole("button", { name, exact: true }).click();
  page.setDefaultTimeout(12000);
  try {
    await page.route("**/_vercel/**", (r) =>
      r.fulfill({ contentType: "application/javascript", body: "" }),
    );
    await page.route("**/api/ocr", (r) => {
      assert.equal(r.request().postDataJSON().mode, "carousel");
      return r.fulfill({
        json: {
          artwork: [
            { x: 0.48, y: 0.456, w: 0.413, h: 0.34 },
            { x: 0.14, y: 0, w: 0.415, h: 0.295 },
          ],
          title: "2026 서울 한국춤 페스티벌",
          slides: [
            { heading: "공연 안내", body: "서울에서 피어나는 우리 춤" },
            { heading: "공연 일시", body: "12. 7 (월) — 12. 8 (화)" },
            { heading: "공연 장소", body: "서울남산국악당 · 남산골한옥마을" },
          ],
        },
      });
    });
    await page.goto(process.env.CARDNEWS_TEST_URL || "http://127.0.0.1:3026", {
      timeout: 60000,
      waitUntil: "domcontentloaded",
    });
    await page.locator("canvas").first().waitFor({ state: "attached" });
    const chooser = page.waitForEvent("filechooser");
    await click("이미지 가져오기");
    await (
      await chooser
    ).setFiles(process.argv[2] || "public/layout-catalog/143.jpg");
    await page.waitForFunction(() =>
      JSON.parse(localStorage.getItem("canvas-state") || "{}").elements?.some(
        (e) => e.type === "image",
      ),
    );
    await page.locator("canvas").first().click();
    await click("이 이미지로 카드뉴스 만들기");
    await page.getByLabel("1장 미리보기").waitFor();
    const region = await page.getByLabel("그림 영역 선택").boundingBox();
    await page.mouse.move(
      region.x + region.width * 0.48,
      region.y + region.height * 0.456,
    );
    await page.mouse.down();
    await page.mouse.move(
      region.x + region.width * 0.893,
      region.y + region.height * 0.796,
    );
    await page.mouse.up();
    await page.getByText("본문에 쓸 그림 1/3").waitFor();
    await click("마지막 선택 취소");
    await click("취소");
    await click("포스터·키비주얼로 만들기");
    await page
      .getByLabel("원본 포스터 파일")
      .setInputFiles(process.argv[2] || "public/layout-catalog/143.jpg");
    await click("AI로 문구 정리 · API 비용 발생");

    await page.waitForFunction(() =>
      Array.from(document.querySelectorAll("input")).some(
        (t) => t.value === "2026 서울 한국춤 페스티벌",
      ),
    );
    await click("키비주얼 확대");
    await click("짙은 표지");
    await click("포스터 전체");
    await page.screenshot({ path: out + "/preview.png" });
    await click("4장 편집 시작");
    await click("2번 카드 선택");
    await click("본문");
    await page.getByLabel("선택한 글씨 내용").fill("춤으로 잇는 서울");
    const download = async (name, file) => {
      const event = page.waitForEvent("download");
      await click(name);
      await (await event).saveAs(file);
    };
    const file = out + "/cards.cardnews.json";
    await download("작업 파일 저장", file);
    const deck = JSON.parse(fs.readFileSync(file));
    assert.equal(deck.cards.length, 4);
    assert(deck.cards[0].frame.fit);
    await download("전체 PNG 저장", out + "/cards.zip");
    assert.equal(
      Object.keys(unzipSync(fs.readFileSync(out + "/cards.zip"))).length,
      4,
    );
    await page.getByText("이 PC에 자동 저장됨", { exact: true }).waitFor();
    await page.reload({ waitUntil: "domcontentloaded" });
    await page.locator("canvas").first().waitFor({ state: "attached" });
    await click("카드뉴스 만들기");
    await click("2번 카드 선택");
    await click("본문");
    assert.equal(
      await page.getByLabel("선택한 글씨 내용").inputValue(),
      "춤으로 잇는 서울",
    );
    await page.locator('input[accept=".json"]').setInputFiles(file);
    await page
      .getByText("작업 파일을 열었어요. 글씨와 사진을 다시 수정할 수 있어요.", {
        exact: true,
      })
      .waitFor();
    await click("전체 카드를 캔버스에 추가");
    await page
      .getByText(
        "캔버스에 편집 가능한 사본을 추가했어요. 이 창을 닫으면 확인할 수 있어요.",
        { exact: true },
      )
      .waitFor();
    await click("캔버스로 돌아가기");
    await page.waitForFunction(
      () =>
        JSON.parse(
          localStorage.getItem("canvas-state") || "{}",
        ).elements?.filter((e) => e.type === "image").length === 5,
    );
    assert.deepEqual(errors, []);
    console.log("PASS carousel, mocked OCR, edit, ZIP, persistence, import");
  } catch (e) {
    await page.screenshot({ path: out + "/error.png" });
    console.log(errors);
    throw e;
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
