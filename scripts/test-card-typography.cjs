const { chromium } = require("playwright"),
  assert = require("node:assert/strict"),
  fs = require("fs"),
  path = require("path"),
  sharp = require("sharp"),
  { unzipSync } = require("fflate");
const dest = process.argv[2];
fs.mkdirSync(dest, { recursive: true });
const out = (name) => path.join(dest, name);
(async () => {
  const b = await chromium.launch({ channel: "msedge" }),
    p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.setDefaultTimeout(12000);
  const button = (name) => p.getByRole("button", { name, exact: true }),
    click = (name) => button(name).click(),
    field = (name) => p.getByLabel(name, { exact: true });
  async function dl(name, file) {
    const d = p.waitForEvent("download");
    await click(name);
    await (await d).saveAs(out(file));
  }
  async function gallery() {
    await click("글만");
    await p.waitForFunction(
      () => document.querySelectorAll('canvas[width="432"]').length === 12,
    );
  }
  try {
    await p.route("**/_vercel/**", (r) =>
      r.fulfill({ body: "", contentType: "application/javascript" }),
    );
    await p.route("**/api/fonts**", (r) => r.abort());
    await p.goto(process.env.CARDNEWS_TEST_URL || "http://127.0.0.1:3046", {
      waitUntil: "domcontentloaded",
      timeout: 60000,
    });
    await p.waitForTimeout(1800);
    await click("카드뉴스 만들기");
    await gallery();
    await p.waitForTimeout(250);
    const imgs = await p
      .locator('canvas[width="432"]')
      .evaluateAll((nodes) => nodes.map((c) => c.toDataURL().split(",")[1]));
    assert.equal(new Set(imgs).size, 12);
    await sharp({
      create: { width: 1780, height: 1656, channels: 3, background: "#d9ddd9" },
    })
      .composite(
        imgs.map((src, i) => ({
          input: Buffer.from(src, "base64"),
          left: (i % 4) * 445 + 6,
          top: Math.floor(i / 4) * 552 + 6,
        })),
      )
      .png()
      .toFile(out("글전용12종.png"));
    await p.screenshot({ path: out("스튜디오.png") });
    await click("한 줄 공지 선택");
    await field("제목").fill("오늘은 쉬어갑니다");
    await field("서명").fill("");
    await field("흰 바탕에 검은 글씨").check();
    await click("현재 작업에 추가");
    await dl("작업 파일 저장", "삽입.cardnews.json");
    const read = (file) => JSON.parse(fs.readFileSync(out(file)));
    const inserted = read("삽입.cardnews.json").cards[1];
    assert.equal(inserted.texts.length, 1);
    assert.equal(inserted.background, "#ffffff");
    assert.equal(inserted.texts[0].text, "오늘은 쉬어갑니다");
    await click("되돌리기");
    assert.equal(await button("4번 카드 선택").count(), 0);
    console.log("PASS insertion, white paper, title only, undo");
    await gallery();
    await click("정갈한 안내 선택");
    await field("제목").fill("관람 안내");
    const copy = Array.from(
      { length: 8 },
      (_, i) =>
        i +
        1 +
        ". 공연 시작 30분 전부터 입장하실 수 있습니다. 늦게 도착하신 분은 안내에 따라 곡 사이에 입장해 주세요.",
    ).join("\n\n");
    await field("본문").fill(copy);
    await click("모든 장 보기");
    await click("원본 고정하고 시작");
    await click("2번 카드 선택");
    assert.equal(await button("사진 추가").count(), 0);
    await dl("작업 파일 저장", "긴안내.cardnews.json");
    const d = read("긴안내.cardnews.json");
    assert(d.cards.length >= 2);
    assert(
      d.cards.every((c) =>
        /^\d+\./.test(c.texts.find((t) => t.role === "본문").text),
      ),
    );
    assert.equal(
      d.cards
        .map((c) => c.texts.find((t) => t.role === "본문").text)
        .join("")
        .replace(/\s/g, ""),
      copy.replace(/\s/g, ""),
    );
    assert(
      d.cards.every(
        (c) =>
          !c.photo &&
          !c.logo &&
          c.typeOnly &&
          c.texts.every((t) => t.fontFamily.startsWith("터담 ")),
      ),
    );
    await dl("전체 PNG 저장", "긴안내.zip");
    assert.equal(
      Object.keys(unzipSync(fs.readFileSync(out("긴안내.zip")))).length,
      d.cards.length,
    );
    await dl("미리캔버스용 PPTX", "긴안내.pptx");
    assert(
      !Object.keys(unzipSync(fs.readFileSync(out("긴안내.pptx")))).some((n) =>
        /ppt\/media\/.+/.test(n),
      ),
    );
    await p.reload();
    await p.waitForTimeout(1800);
    await click("카드뉴스 만들기");
    await click("2번 카드 선택");
    assert.equal(
      await field("본문").inputValue(),
      d.cards[1].texts.find((t) => t.role === "본문").text,
    );
    console.log("PASS long text, PNG, text PPTX, lock, reload", d.cards.length);
    const collection={version:1,name:"글 카드 12종",cards:[]};
    for (let i = 0; i < 12; i++) {
      await gallery();
      await p.locator('canvas[width="432"]').nth(i).click();
      await click("자유 편집");
      await dl("작업 파일 저장","검사.cardnews.json");
      collection.cards.push(...read("검사.cardnews.json").cards);
      await dl("전체 PNG 저장", "검사.zip");
      const pngs = unzipSync(fs.readFileSync(out("검사.zip")));
      assert.equal(Object.keys(pngs).length, 1, "template " + i);
      fs.writeFileSync(
        out(String(i + 1).padStart(2, "0") + ".png"),
        pngs["01.png"],
      );
    }
    const project=out("글카드12종.cardnews.json");
    fs.writeFileSync(project,JSON.stringify(collection));
    const pick=p.waitForEvent("filechooser");await click("작업 열기");await(await pick).setFiles(project);
    await click("12번 카드 선택");
    await dl("전체 PNG 저장","모음.zip");
    const all=unzipSync(fs.readFileSync(out("모음.zip")));
    assert.equal(Object.keys(all).length,12);
    for(const [name,bytes] of Object.entries(all))assert(fs.readFileSync(out(name)).equals(Buffer.from(bytes)),name);
    assert.deepEqual(errors, []);
    console.log("PASS 12 exports");
  } catch (e) {
    await p.screenshot({ path: out("failure.png") });
    throw e;
  } finally {
    await b.close();
  }
})();
