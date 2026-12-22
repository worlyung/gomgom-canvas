// Supply a directory with 한국춤.cardnews.json, a MiriCanvas return PPTX, and a replacement performance photo.
const { chromium } = require("playwright"),
  fs = require("node:fs"),
  assert = require("node:assert/strict"),
  { unzipSync } = require("fflate");
const [dir, file, photo] = process.argv.slice(2);
if (!dir || !file || !photo)
  throw Error("테스트 폴더, 공연 소개 PPTX, 태평무 사진 경로가 필요합니다.");
(async () => {
  const browser = await chromium.launch({ channel: "msedge" });
  try {
    const p = await browser.newPage({ viewport: { width: 1366, height: 768 } });
    p.setDefaultTimeout(8000);
    p.on("pageerror", (e) => console.error(e.message.slice(0, 150)));
    await p.route("**/_vercel/**", (r) =>
      r.fulfill({ body: "", contentType: "application/javascript" }),
    );
    const btn = (name) => p.getByRole("button", { name, exact: true }),
      click = (name) => btn(name).click();
    const field = (name) => p.getByLabel(name, { exact: true });
    const upload = async (name, path) => {
      const pick = p.waitForEvent("filechooser");
      await click(name);
      await (await pick).setFiles(path);
    };
    const dl = async (name, path) => {
      const d = p.waitForEvent("download");
      await click(name);
      await (await d).saveAs(dir + "/" + path);
    };
    const open = async () => {
      await p
        .locator("canvas")
        .first()
        .waitFor({ state: "attached", timeout: 60000 });
      await click("카드뉴스 만들기");
    };
    await p.goto(process.env.CARDNEWS_TEST_URL || "http://127.0.0.1:3046", {
      waitUntil: "domcontentloaded",
      timeout: 60000,
    });
    await open();
    await click("행사·템플릿");
    await field("새 행사 이름").fill("서울 한국춤 페스티벌");
    await click("행사 추가");
    await upload("작업 열기", dir + "/한국춤.cardnews.json");
    await p.getByText(/작업 파일을 열었어요/).waitFor();
    if(process.env.RESTORE_TYPE) {
      await click("행사·템플릿");
      await field("수정본 가져올 때 현재 글꼴 유지").check();
      await click("행사·템플릿");
    }
    await upload("수정본 가져오기", file);
    try {
      await p.getByText(/새 작업으로 열었어요/).waitFor();
    } catch (e) {
      console.log((await p.getByRole("dialog").innerText()).slice(-320));
      throw e;
    }
    await dl("작업 파일 저장", "미리캔버스_수정본.cardnews.json");
    const read = (n) =>
      JSON.parse(fs.readFileSync(dir + "/" + n + ".cardnews.json"));
    const returned = read("미리캔버스_수정본");
    assert.equal(returned.cards.length, 2);
    if(process.env.RESTORE_TYPE) assert.deepEqual(returned.cards.map(c=>c.texts.map(t=>t.fontFamily)),read("한국춤").cards.map(c=>c.texts.map(t=>t.fontFamily)));
    assert(
      returned.cards.every(
        (c) =>
          c.texts[1].text.includes("개막공연") && c.logo.underlay && c.photo,
      ),
    );
    await click("행사·템플릿");
    await field("템플릿 이름").fill("잇는 춤");
    await click("원본 저장");
    await click("잇는 춤 · 사본 만들기");
    await click("2번 카드 선택");
    await click("카드 삭제");
    await click("복제");
    await field("작품명").fill("강선영류 태평무");
    await field("출연진").fill("이소정");
    await upload("사진 교체", photo);
    await p.getByText(/사진을 바꿨어요/).waitFor();
    await p.getByText("사진 구도 조절", { exact: true }).click();
    await field("사진 좌우 위치").press("End");
    await field("사진 좌우 위치").press("PageDown");
    await p.getByText("사진 구도 조절", { exact: true }).click();
    await dl("작업 파일 저장", "다음호.cardnews.json");
    const next = read("다음호");
    assert.equal(next.cards[1].texts[3].text, "강선영류 태평무");
    assert.equal(next.cards[1].logo.src, returned.cards[0].logo.src);
    assert.deepEqual(next.cards[1].frame, returned.cards[0].frame);
    assert.notEqual(next.cards[1].photo, returned.cards[0].photo);
    assert.equal(next.cards[1].focalX, 90);
    await dl("전체 PNG 저장", "다음호.zip");
    const pngs = unzipSync(fs.readFileSync(dir + "/다음호.zip"));
    for (const [k, v] of Object.entries(pngs))
      if (/^\d+\.png$/.test(k)) fs.writeFileSync(dir + "/다음호_" + k, v);
    await p.screenshot({ path: dir + "/터담_다음호.png" });
    await p.reload();
    await open();
    await click("2번 카드 선택");
    assert.equal(await field("작품명").inputValue(), "강선영류 태평무");
    await click("행사·템플릿");
    await click("잇는 춤 · 사본 만들기");
    await p.getByText(/잇는 춤 사본 3 · 서식 고정/).waitFor();
    await click("2번 카드 선택");
    assert.equal(await field("작품명").inputValue(), "진도북춤");
    console.log(
      "PASS MiriCanvas return, locked copy, photo replacement, saved PNGs, reload and original",
    );
  } finally {
    await browser.close();
  }
})();
