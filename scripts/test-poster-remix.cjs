const { chromium } = require("playwright"),
  assert = require("node:assert/strict"),
  sharp = require("sharp"),
  fs = require("node:fs");
const out = ".tmp/remix";
fs.mkdirSync(out, { recursive: true });
const svg =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 1500" width="1000" height="1500"><g aria-label="배경"><rect width="1000" height="1500" fill="#fcf1dd"/></g><g aria-label="부채"><path d="M500 880 L240 620 Q500 360 760 620 Z" fill="#b92f27"/></g><text x="120" y="240" font-size="70" fill="#152b49">한국춤</text></svg>';
(async () => {
  const b = await chromium.launch({ channel: "msedge" }),
    p = await b.newPage({
      viewport: { width: 1366, height: 820 },
      acceptDownloads: true,
    });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  let calls = 0;
  const click = (name) => p.getByRole("button", { name, exact: true }).click();
  p.setDefaultTimeout(6500);
  try {
    await p.route("**/_vercel/**", (r) =>
      r.fulfill({ contentType: "application/javascript", body: "" }),
    );
    await p.route("**/api/poster-layers", (r) => {
      calls++;
      return r.fulfill({ json: { svg: Buffer.from(svg).toString("base64") } });
    });
    await p.goto(process.env.CANVAS_TEST_URL || "http://127.0.0.1:3036", {
      timeout: 60000,
    });
    await p.locator("canvas").first().waitFor({ state: "attached" });
    const f = p.waitForEvent("filechooser");
    await click("이미지 가져오기");
    await (
      await f
    ).setFiles({
      name: "dance.png",
      mimeType: "image/png",
      buffer: await sharp(Buffer.from(svg)).png().toBuffer(),
    });
    await p.waitForFunction(
      () =>
        JSON.parse(localStorage.getItem("canvas-state") || "{}").elements
          ?.length === 1,
    );
    await p.locator("canvas").first().click();
    await click("레이어로 편집");
    const d = p.getByRole("dialog");
    await d.getByText("부채", { exact: true }).waitFor();
    const box = await d.locator("canvas").first().boundingBox();
    const x = box.x + box.width / 2,
      y = box.y + box.height * 0.46;
    await p.mouse.move(x, y);
    await p.mouse.down();
    await p.mouse.move(x + 90, y + 100, { steps: 12 });
    await p.mouse.up();
    await click("앞으로");
    await click("뒤로");
    await click("한국춤");
    await d.getByLabel("글자 내용").fill("서울 한국춤 페스티벌");
    await click("글자 추가");
    await d.getByLabel("글자 내용").fill("12. 7 — 12. 8");
    await p
      .getByLabel("그림 레이어 파일")
      .setInputFiles("public/layout-catalog/143.jpg");
    await d.getByText("143.jpg").waitFor();
    await click("레이어 삭제");
    await click("되돌리기");
    await click("143.jpg");
    await click("레이어 삭제");
    const dataTransfer = await p.evaluateHandle(() => {
      const dt = new DataTransfer();
      dt.items.add(new File([
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><circle cx="60" cy="60" r="50" fill="#903"/></svg>',
      ], "test.svg", { type: "image/svg+xml" }));
      return dt;
    });
    await d.locator("canvas").first().dispatchEvent("drop", {
      dataTransfer, clientX: x, clientY: y,
    });
    await dataTransfer.dispose();
    await d.getByText("test.svg", { exact: true }).waitFor();
    await click("레이어 삭제");
    await d.getByLabel("그림 레이어 파일").setInputFiles({
      name: "blocked.svg",
      mimeType: "image/svg+xml",
      buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script/></svg>'),
    });
    await d.getByText(/외부 링크나 스크립트/).waitFor();
    await click("부채");
    await p.getByLabel("그림 너비").fill("90");
    await p.screenshot({ path: out + "/editor.png" });
    const event = p.waitForEvent("download");
    await click("포스터 PNG 저장");
    await (await event).saveAs(out + "/poster.png");
    const meta = await sharp(out + "/poster.png").metadata();
    assert.equal(meta.width, 1000);
    assert.equal(meta.height, 1500);
    await click("새 이미지로 추가");
    await d.waitFor({ state: "hidden" });
    await p.waitForFunction(() =>
      JSON.parse(localStorage.getItem("canvas-state")).elements.some(
        (i) => i.promptHint === "포스터 완성본",
      ),
    );
    const state = await p.evaluate(() =>
      JSON.parse(localStorage.getItem("canvas-state")),
    );
    const layers = state.elements.filter((e) => e.posterSheet);
    assert.equal(layers.length, 4);
    assert.equal(state.elements.length, 6);
    const fan = layers.find((e) => e.promptHint === "부채");
    assert(fan.transform.x > fan.posterSheet.x + 60);
    assert(layers.some((e) => e.text === "서울 한국춤 페스티벌"));
    await p.reload();
    await p.locator("canvas").first().waitFor({ state: "attached" });
    await p.waitForFunction(
      () =>
        JSON.parse(localStorage.getItem("canvas-state")).elements.length === 6,
    );
    const canvas = await p.locator("canvas").first().boundingBox();
    const bg = fan.posterSheet;
    const v = state.viewport;
    await p.mouse.click(
      canvas.x + v.x + (bg.x + 20) * v.scale,
      canvas.y + v.y + (bg.y + bg.height * 0.8) * v.scale,
    );
    await click("레이어 편집 계속하기");
    await d.getByText("서울 한국춤 페스티벌", { exact: true }).waitFor();
    assert.equal(calls, 1);
    assert.deepEqual(errors, []);
    console.log(
      "PASS split mock, drag, reorder, text, image, undo, PNG, composite, reload",
    );
  } catch (e) {
    console.log(errors);
    await p.screenshot({ path: out + "/fail.png" });
    throw e;
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
