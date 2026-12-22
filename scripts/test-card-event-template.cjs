const {chromium}=require("playwright"),assert=require("node:assert/strict"),fs=require("fs");
const [poster,mark]=process.argv.slice(2);
(async()=>{
 const b=await chromium.launch({channel:"msedge"}),p=await b.newPage({viewport:{width:1366,height:800}});
 const btn=name=>p.getByRole("button",{name,exact:true}),click=name=>btn(name).click(),field=name=>p.getByLabel(name,{exact:true});
 const save=async()=>{const d=p.waitForEvent("download");await click("작업 파일 저장");return JSON.parse(fs.readFileSync(await (await d).path()))};
 p.setDefaultTimeout(12000);
 try{
 await p.goto(process.env.CARDNEWS_TEST_URL||"http://127.0.0.1:3088",{waitUntil:"domcontentloaded"});
 await p.waitForTimeout(1800);await click("카드뉴스 만들기");await click("시리즈 만들기");
 await p.getByText(/구성 세트 .*종/).click();
 const opts=p.locator('button[aria-label$=" 구성"]');
 assert.equal(await opts.count(),18);
 for(const o of await opts.all()){
   await o.click();assert.ok(await p.locator('button[aria-label^="시리즈 "] canvas').count()>=4);
 }
 await click("마켓 안내 구성");await p.getByText(/구성 세트 .*종/).click();await field("행사·브랜드").fill("공통 소식");
 await click("행사 전용");await field("행사·브랜드").fill("주말 마켓");
 await field("표지 키비주얼").setInputFiles(poster);
 await field("공통 장식").setInputFiles(mark);
 await field("세트 제목 서체").selectOption({index:2});
 await p.waitForFunction(()=>document.querySelector('select[aria-label="세트 제목 서체"]').selectedIndex===2);
 const font=await field("세트 제목 서체").inputValue();
 await click("공통 템플릿");assert.equal(await field("행사·브랜드").inputValue(),"공통 소식");
 assert.equal(await field("세트 제목 서체").inputValue(),"");
 await click("행사 전용");assert.equal(await field("행사·브랜드").inputValue(),"주말 마켓");
 await click("원본 고정하고 시작");await click("2번 카드 선택");
 const original=await save();
 assert.equal(original.cards.length,5);assert.ok(original.cards[0].photo);
 for(const c of original.cards){
 assert.equal(c.texts.find(t=>t.role==="제목").fontFamily,font);
 assert.ok(c.decorations[0].locked);assert.deepEqual(c.seriesColors,original.cards[0].seriesColors);
 }
 await field("제목").fill("다른 내용");await p.waitForTimeout(900);
 await p.reload();await p.waitForTimeout(1800);await click("카드뉴스 만들기");await click("행사·템플릿");
 await p.getByRole("button",{name:/주말 마켓.*사본 만들기$/}).click();
 await click("2번 카드 선택");assert.equal(await field("제목").inputValue(),"참여 상점");
 const content=d=>JSON.parse(JSON.stringify(d.cards,(k,v)=>k==="id"?undefined:v));
 assert.deepEqual(content(await save()),content(original));
 console.log("PASS 18 sets, modes, locked decoration, colors, font, original copy after reload");
 }catch(e){await p.screenshot({path:".tmp/set-failure.png"});throw e}finally{await b.close()}
})();
