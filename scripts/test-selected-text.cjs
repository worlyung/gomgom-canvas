// Use a separate canvas server with CANVAS_BOARDS_DIR pointing at a test folder.
// By default all editing replies are local fixtures. --live sends only one request.
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const live = process.argv.includes("--live");
const base = process.env.CANVAS_TEST_URL || "http://127.0.0.1:19653";
const out =
  process.env.TURDAM_TEXT_PROOFS || path.resolve(".tmp/selected-text");
const title = "환궁";
const date = "2027. 04. 24 — 05. 02";
const request = "날짜를 흰색으로 바꾸고 12픽셀 위로 옮겨 줘";

// Compare the actual focus document, not just the selected layer.
// This test-only inspection keeps the full poster out of the MCP bridge.
function snapshot() {
  const dialog = document.querySelector(".poster-focus-dialog");
  let node =
    dialog[Object.keys(dialog).find((k) => k.startsWith("__reactFiber$"))];
  let root = node;
  while (root.return) root = root.return;
  if (root.stateNode.current !== root) node = node.alternate;
  for (; node; node = node.return) {
    const doc = node.memoizedState?.memoizedState;
    if (doc?.bounds && doc.texts && doc.images && doc.shapes)
      return JSON.parse(JSON.stringify(doc));
  }
  throw Error("집중 편집 문서를 찾지 못했습니다.");
}

// Exercise the original layer-sheet workflow in a fresh, independent test board.
async function checkWorkboard(browser) {
  const page = await browser.newPage({
    viewport: { width: 1460, height: 982 },
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const sharp = require("sharp");
  const art = process.env.TURDAM_SHEET_ART;
  const motif = art
    ? '<image x="120" y="215" width="760" height="1070" href="data:image/png;base64,' +
      fs.readFileSync(art).toString("base64") +
      '"/>'
    : '<path fill="#f5bc71" d="M165 790Q500 320 835 790L500 1000Z"/>';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="1500" viewBox="0 0 1000 1500">
    <g aria-label="배경"><rect width="1000" height="1500" fill="#182641"/><path d="M72 106H928 M72 1388H928" stroke="#bca276" stroke-width="2"/></g>
    <g aria-label="양산">${motif}</g>
    <text x="73" y="215" font-size="42" font-family="Malgun Gothic" fill="#ffe2ae">2027 궁중문화축전</text>
    <text x="65" y="1240" font-size="168" font-family="Malgun Gothic" font-weight="bold" fill="#ffce75">${title}</text>
    <text x="75" y="1340" font-size="44" font-family="Malgun Gothic" fill="#edc98e">${date}</text>
  </svg>`;
  await page.route("**/api/poster-layers", (r) =>
    r.fulfill({ json: { svg: Buffer.from(svg).toString("base64") } }),
  );
  const boardCalls = [],
    textCalls = [];
  let changes;
  await page.route("**/api/event-edit", (r) => {
    boardCalls.push(r.request().postDataJSON());
    return r.fulfill({ json: { changes } });
  });
  await page.route("**/api/poster-text-edit", (r) => {
    const body = r.request().postDataJSON();
    textCalls.push(body);
    return r.fulfill({
      json: { changes: [{ id: body.layer.id, color: "#ffffff", dy: -12 }] },
    });
  });
  await page.goto(base, { waitUntil: "networkidle", timeout: 60000 });
  const file = page.waitForEvent("filechooser");
  await page
    .getByRole("button", { name: "이미지 가져오기", exact: true })
    .click();
  await (
    await file
  ).setFiles({
    name: "test.png",
    mimeType: "image/png",
    buffer: await sharp(Buffer.from(svg)).png().toBuffer(),
  });
  await page.waitForFunction(
    () =>
      JSON.parse(localStorage.getItem("canvas-state") || "{}").elements
        ?.length === 1,
  );
  await page.locator("canvas").first().click();
  await page
    .getByRole("button", { name: "레이어로 편집", exact: true })
    .click();
  const d = page.locator(".poster-focus-dialog");
  const button = (name) => d.getByRole("button", { name, exact: true });
  const all = button("AI로 이 작업판 수정");
  const oldInput = d.getByLabel("AI 수정 요청", { exact: true });
  const newInput = d.getByLabel("선택한 글상자 AI 수정 요청", { exact: true });
  const getDoc = () => page.evaluate(snapshot);
  await button(date).click();
  const initial = await getDoc();
  const heading = initial.texts.find((t) => t.text === title),
    picture = initial.images.find((i) => i.promptHint === "양산");
  const locked = initial.texts.find((t) => t.text === "2027 궁중문화축전");
  const background = initial.images.find((i) => i.promptHint === "배경");
  assert.ok(background.locked && !picture.locked);
  await d.getByLabel(locked.id + " 잠금", { exact: true }).click();
  const before = await getDoc();
  assert.ok(before.texts.find((t) => t.id === locked.id).locked);
  const b = before.bounds;
  const layers = [...before.images, ...before.texts]
    .filter((i) => !i.locked)
    .map((i) => ({
      id: i.id,
      kind: "text" in i ? "text" : "image",
      label: i.text || i.promptHint,
      x: ((i.x - b.x) / b.width) * 100,
      y: ((i.y - b.y) / b.height) * 100,
    }));
  assert.equal(layers.length, 3);
  const selected = await page.evaluate(() => window.turdamPosterText.read());
  assert.equal(selected.layer.text, date);
  assert.equal(
    (
      await page.request.post(base + "/api/event-edit", {
        data: { request, layer: selected.layer },
      })
    ).status(),
    400,
  );
  assert.equal(
    (
      await page.request.post(base + "/api/poster-text-edit", {
        data: { request, layers },
      })
    ).status(),
    400,
  );

  await newInput.fill(request);
  await oldInput.fill("제목만 10% 줄여줘");
  await d.locator("aside").evaluate((el) => (el.scrollTop = 0));
  await page.evaluate(() => document.fonts.ready);
  await d.screenshot({
    path: path.join(out, "04_두기능.png"),
    animations: "disabled",
  });
  await button("AI 수정안 보기").click();
  await button("승인하고 적용").waitFor();
  assert.deepEqual(textCalls, [{ request, layer: selected.layer }]);
  const oldButton = d
    .locator("button")
    .filter({ hasText: "AI로 이 작업판 수정" });
  assert.ok(await oldButton.isDisabled());
  await oldButton.evaluate((el) => el.click());
  assert.equal(boardCalls.length, 0);
  await button("취소").click();
  assert.ok(await all.isEnabled());
  assert.equal(await oldInput.inputValue(), "제목만 10% 줄여줘");
  assert.ok(JSON.stringify(await getDoc()) === JSON.stringify(before));

  // The old API moves by sheet percentages and applies every change in one history entry.
  const scale = { id: heading.id, scale: 0.9 },
    move = { id: picture.id, dx: 3, dy: -2 };
  async function run(prompt, edits, expected) {
    changes = edits;
    await oldInput.fill(prompt);
    await all.click();
    await d.getByText(/수정 완료 · 되돌리기 가능/).waitFor();
    assert.deepEqual(boardCalls.at(-1), { request: prompt, layers });
    assert.equal(await button("승인하고 적용").count(), 0);
    const after = await getDoc();
    const wanted = structuredClone(before);
    expected(
      wanted.texts.find((t) => t.id === heading.id),
      wanted.images.find((i) => i.id === picture.id),
    );
    assert.ok(JSON.stringify(after) === JSON.stringify(wanted), prompt);
    await button("되돌리기").click();
    assert.ok(
      JSON.stringify(await getDoc()) === JSON.stringify(before),
      "작업판 되돌리기",
    );
  }
  await run("제목만 10% 줄여줘", [scale], (t) => {
    t.fontSize *= 0.9;
  });
  const shift = (i) => {
    i.x += (3 * b.width) / 100;
    i.y -= (2 * b.height) / 100;
  };
  await run("양산을 오른쪽 3%, 위로 2% 옮겨줘", [move], (_, i) => shift(i));
  await run(
    "제목은 10% 줄이고 양산도 이동해줘",
    [
      scale,
      move,
      { id: background.id, hidden: true },
      { id: locked.id, text: "변경 불가" },
    ],
    (t, i) => {
      t.fontSize *= 0.9;
      shift(i);
    },
  );
  await run("양산을 숨겨줘", [{ id: picture.id, hidden: true }], (_, i) => {
    i.hidden = true;
  });
  assert.equal(boardCalls.length, 4);
  assert.equal(textCalls.length, 1);
  assert.deepEqual(errors, []);
  await page.close();
  console.log(
    "작업판 크기·그림 이동·동시 수정·잠금 제외·숨기기·한 번에 복원, 두 요청 분리 및 승인 중 차단 통과",
  );
}

(async () => {
  const browser = await chromium.launch({ channel: "msedge", headless: true });
  const page = await browser.newPage({
    viewport: { width: 1460, height: 982 },
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const dialog = page.locator(".poster-focus-dialog");
  const btn = (name) => dialog.getByRole("button", { name, exact: true });
  const read = () => page.evaluate(() => window.turdamPosterText.read());
  const propose = (revision, change) =>
    page.evaluate(
      ([r, c]) => window.turdamPosterText.propose(r, c),
      [revision, change],
    );
  const state = () => page.evaluate(snapshot);
  const same = async (doc) =>
    assert.ok(
      JSON.stringify(await state()) === JSON.stringify(doc),
      "예상하지 않은 문서 변경",
    );
  const input = dialog.getByLabel("선택한 글상자 AI 수정 요청");
  const apply = btn("승인하고 적용");
  const ask = btn("AI 수정안 보기");
  const undo = btn("되돌리기");
  async function capture(file) {
    await dialog.locator("aside").evaluate((el) => (el.scrollTop = 0));
    await page.evaluate(async () => {
      await document.fonts.ready;
      await new Promise((done) =>
        requestAnimationFrame(() => requestAnimationFrame(done)),
      );
    });
    await dialog.screenshot({
      path: path.join(out, file),
      animations: "disabled",
    });
  }
  try {
    await page.goto(base, { waitUntil: "networkidle" });
    await page
      .getByRole("button", { name: "원본으로 홍보물", exact: true })
      .click();
    await page
      .getByLabel("포스터 원본 업로드")
      .setInputFiles(
        process.env.TURDAM_TEXT_ART ||
          path.resolve("public/layout-catalog/143.jpg"),
      );
    await page.getByAltText("보존할 원본").waitFor();
    await page.getByLabel("홍보물 제목").fill(title);
    await page.getByLabel("홍보물 정보").fill(date);
    await page
      .getByRole("button", { name: "도시 · 야간", exact: true })
      .click();
    await page
      .getByRole("button", { name: "원본 보존 초안 만들기", exact: true })
      .click();
    await page.getByRole("button", { name: "크게 열어 집중 편집" }).click();
    await input.waitFor();
    assert.match((await read()).error, /하나/);
    assert.ok(await ask.isDisabled());
    const logo = process.env.TURDAM_TEXT_LOGO || {
      name: "마크.svg",
      mimeType: "image/svg+xml",
      buffer: Buffer.from(
        '<svg xmlns="http://www.w3.org/2000/svg" width="450" height="52" viewBox="0 0 450 52"><path fill="white" d="M0 44L35 8 70 44H48L35 30 22 44ZM100 8H450V15H100ZM100 30H357V44H100Z"/></svg>',
      ),
    };
    await dialog.getByLabel("그림 레이어 파일").setInputFiles(logo);
    await dialog.getByLabel("그림 너비").waitFor();
    assert.match((await read()).error, /그림/);
    const region = await dialog.locator("section canvas").first().boundingBox();
    const scale = Math.min(
      (region.width - 64) / 1024,
      (region.height - 64) / 1536,
    );
    const cx = region.x + region.width / 2,
      cy = region.y + region.height / 2;
    await page.mouse.move(cx, cy);
    await page.mouse.down();
    await page.mouse.move(cx - 150 * scale, cy + 685 * scale, { steps: 15 });
    await page.mouse.up();
    await btn(date).click();
    await dialog.getByLabel("글자색", { exact: true }).fill("#f3ba59");
    await dialog.getByLabel("글자 크기", { exact: true }).fill("46");
    const before = await state();
    const { layer, revision } = await read();
    assert.equal(layer.text, date);
    assert.equal(layer.color.toLowerCase(), "#f3ba59");
    assert.equal(before.images.length, 2);
    assert.ok(
      before.images.some(
        (i) =>
          i.promptHint ===
            (typeof logo === "string" ? path.basename(logo) : logo.name) &&
          i.y > 1380,
      ),
      "로고 배치",
    );
    const edit = { id: layer.id, color: "#ffffff", dy: -12 };
    const result = { changes: [edit] };
    const other = before.texts.find((t) => t.text === title).id;

    if (!live) {
      await btn(title).click({ modifiers: ["Shift"] });
      assert.match((await read()).error, /여러/);
      assert.ok(await ask.isDisabled());
      await btn(date).click();
      assert.match((await propose(revision, edit)).error, /바뀌/);
      const lock = dialog.getByLabel(layer.id + " 잠금");
      await lock.click();
      assert.match((await read()).error, /잠긴/);
      assert.ok(await ask.isDisabled());
      await undo.click();
      await dialog.getByLabel(layer.id + " 표시").click();
      assert.match((await read()).error, /숨긴/);
      await undo.click();
      const valid = await read();
      for (const bad of [
        { ...edit, id: other },
        { ...edit, fontSize: 20 },
        { ...edit, locked: true },
        { ...edit, color: "bad" },
        { ...edit, dx: 99999 },
        { id: layer.id },
      ]) {
        assert.ok((await propose(valid.revision, bad)).error);
        assert.equal(await apply.count(), 0);
      }
      assert.ok(
        (await propose(valid.revision, { id: layer.id, text: "새 날짜" }))
          .pending,
      );
      await btn("취소").click();
      await same(before);
      assert.match((await propose(valid.revision, edit)).error, /바뀌/);
      const invalid = await page.request.post(base + "/api/poster-text-edit", {
        data: { layer, request, layers: [layer] },
      });
      assert.equal(invalid.status(), 400);
      for (const bad of [
        { changes: [{ ...edit, id: other }] },
        { changes: [edit, edit] },
        { changes: [{ ...edit, fontFamily: "foreign" }] },
        { ...result, images: [] },
      ]) {
        await page.route(
          "**/api/poster-text-edit",
          (route) => route.fulfill({ json: bad }),
          { times: 1 },
        );
        await input.fill(request);
        await ask.click();
        await dialog.getByText(/다른 항목이 포함/).waitFor();
        await same(before);
        assert.equal(await apply.count(), 0);
      }
      for (const kind of ["select", "edit", "delete"]) {
        const old = await read();
        let release, seen;
        const intercepted = new Promise((r) => (seen = r));
        const gate = new Promise((r) => (release = r));
        await page.route(
          "**/api/poster-text-edit",
          async (route) => {
            seen();
            await gate;
            await route.fulfill({ json: result }).catch(() => {});
          },
          { times: 1 },
        );
        await input.fill(request);
        await ask.click();
        await intercepted;
        if (kind === "select") await btn(title).click();
        if (kind === "edit")
          await dialog.getByLabel("글자 내용").fill("다른 날짜");
        if (kind === "delete") await btn("레이어 삭제").click();
        await dialog.getByText(/글상자나 선택이 바뀌/).waitFor();
        release();
        assert.match((await propose(old.revision, edit)).error, /바뀌/);
        assert.equal(await apply.count(), 0);
        const now = await state();
        if (kind === "delete")
          assert.ok(!now.texts.some((t) => t.id === layer.id));
        if (kind === "edit")
          assert.equal(
            now.texts.find((t) => t.id === layer.id).text,
            "다른 날짜",
          );
        if (kind !== "select") await undo.click();
        await btn(date).click();
        await same(before);
      }
      console.log(
        "선택 없음·복수·그림·잠금·숨김, 허용 외 변경, 취소, 응답 중 선택·편집·삭제 차단 통과",
      );
      await page.route(
        "**/api/poster-text-edit",
        (route) => route.fulfill({ json: result }),
        { times: 1 },
      );
    }

    await input.fill(request);
    const reply = page.waitForResponse(
      (r) => r.url().endsWith("/api/poster-text-edit"),
      { timeout: 100000 },
    );
    await ask.click();
    const res = await reply;
    assert.deepEqual(res.request().postDataJSON(), { layer, request });
    const body = await res.json();
    if (live) console.log("회사 제공사", res.headers()["x-company-ai"]);
    assert.equal(res.status(), 200, body.error);
    await apply.waitFor({ timeout: 5000 });
    assert.equal((await read()).layer.y, layer.y);
    await same(before);
    await btn("원본 보기").click();
    await dialog.getByText("원본 보기 중").waitFor();
    await btn("수정안 보기").click();
    await apply.evaluate((b) => b.click());
    await same(before);
    await capture("01_미리보기.png");
    await apply.click();
    await input.waitFor();
    const after = await state();
    const changed = after.texts.find((t) => t.id === layer.id);
    assert.equal(changed.fill.toLowerCase(), "#ffffff");
    const expected = structuredClone(before);
    const target = expected.texts.find((t) => t.id === layer.id);
    target.y -= 12;
    target.fill = changed.fill;
    await same(expected);
    await capture("02_적용.png");
    await undo.click();
    await same(before);
    await capture("03_실행취소.png");
    assert.deepEqual(errors, []);
    console.log(
      live ? "회사 AI 응답" : "시험 응답",
      res.status(),
      layer.color,
      changed.fill,
      layer.y,
      changed.y,
      "제목·로고 포함 나머지 전부 동일, 한 번에 전체 복원",
    );
    if (!live) await checkWorkboard(browser);
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e.stack);
  process.exitCode = 1;
});
