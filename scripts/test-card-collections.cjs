const {chromium}=require("playwright"),assert=require("node:assert/strict"),fs=require("fs"),path=require("path"),{unzipSync}=require("fflate");
const [dest,poster,photo]=process.argv.slice(2);
if(!photo)throw Error("저장 폴더, 포스터와 사진 경로를 지정하세요.");
fs.mkdirSync(dest,{recursive:true});
const out=n=>path.join(dest,n);
(async()=>{
 const browser=await chromium.launch({channel:"msedge"});
 let p;
 try{
 const errors=[];
 const open=async noFonts=>{
   p=await browser.newPage({viewport:{width:1280,height:720}});
   p.setDefaultTimeout(11000);
   p.on("pageerror",e=>errors.push(e.message.slice(0,200)));
   await p.route("**/_vercel/**",r=>r.fulfill({body:"",contentType:"application/javascript"}));
   if(noFonts)await p.route("**/api/fonts**",r=>r.abort());
   await p.goto(process.env.CARDNEWS_TEST_URL||'http://127.0.0.1:3046',{waitUntil:"domcontentloaded",timeout:60000});
   await p.waitForTimeout(1800);
   await click("카드뉴스 만들기");
 };
 const btn=name=>p.getByRole('button',{name,exact:true}),click=n=>btn(n).click(),field=n=>p.getByLabel(n,{exact:true});
 async function download(n,file){let d=p.waitForEvent('download');await click(n);await(await d).saveAs(out(file));}
 async function collect(name,count){
  const canvases=p.locator('button[aria-label$=" 선택"] > canvas');
  await p.waitForFunction(n=>{let a=[...document.querySelectorAll('button[aria-label$=" 선택"] > canvas')];return a.length===n&&a.every(c=>c.getContext("2d").getImageData(5,5,1,1).data[3])},count);
  await p.waitForTimeout(350);
  const images=await canvases.evaluateAll(a=>a.map(c=>c.toDataURL().split(',')[1]));
  assert.equal(new Set(images).size,count);
  const sharp=require("sharp");
  await sharp({create:{width:332*(count===12?4:3),height:413*(count===12?3:2),channels:3,background:'#e3e6e2'}}).composite(images.map((im,i)=>({input:Buffer.from(im,'base64'),left:4+(i%(count===12?4:3))*332,top:4+Math.floor(i/(count===12?4:3))*413}))).png().toFile(out(name+'.png'));
  await p.screenshot({path:out(name+'화면.png')});
 }
 await open(false);
 await click('회사 소식');await collect("회사",6);
 assert.equal(await p.evaluate(()=>[...document.fonts].filter(f=>f.family.includes("터담")&&f.status==="loaded").length),17);
 await click('모집 공고 선택');await click('자유 편집');
 await click('3번 카드 선택');await download('작업 파일 저장','회사.cardnews.json');await download('전체 PNG 저장','회사.zip');
 console.log("PASS company 6 previews, 17 faces and PNG");
 await click("행사 디자인");await field('행사 이름').fill('서울 한국춤 페스티벌');
 await field('카드 제목').fill('구음검무');await field("부제·출연진").fill("장인숙 희원무용단");await field('안내 문구').fill('12. 7. (월) 19:00     서울남산국악당');
 await field('포스터·키비주얼').setInputFiles(poster);
 await btn('무대 중심 선택').waitFor();
 await p.getByText("포스터에서 공통 장식 선택",{exact:true}).click();
 const crop=field("그림 영역 선택");await crop.scrollIntoViewIfNeeded();
 const r=await crop.boundingBox();await p.mouse.move(r.x+r.width*.26,r.y+r.height*.005);
 await p.mouse.down();await p.mouse.move(r.x+r.width*.78,r.y+r.height*.79,{steps:9});await p.mouse.up();
 assert(await btn('마지막 선택 취소').isEnabled());await p.getByText("포스터에서 공통 장식 선택",{exact:true}).click();
 await field('대표 사진 (선택)').setInputFiles(photo);
 await collect('행사',6);await click('무대 중심 선택');await click("원본 고정하고 시작");
 await click("2번 카드 선택");await field("제목").fill("태평무");await field("제목").fill("구음검무");
 await p.waitForTimeout(300);await p.screenshot({path:out("고정편집.png")});
 await download("작업 파일 저장","공연.cardnews.json");await download('전체 PNG 저장','공연.zip');await download("미리캔버스용 PPTX","공연.pptx");
 const originals=unzipSync(fs.readFileSync(out("공연.zip")));
 assert.equal(Object.keys(originals).length,4);
 await click("행사·템플릿");await field("행사 선택").selectOption("회사 소식");await click("행사·템플릿");
 await field("행사 선택").selectOption("서울 한국춤 페스티벌");await click("행사·템플릿");await click("서울 한국춤 페스티벌 · 무대 중심 · 사본 만들기");
 await click("2번 카드 선택");assert.equal(await field('제목').inputValue(),'구음검무');
 console.log("PASS event lock, 6 previews, switching, master copy, PPTX");
 await p.close();await open(true);
 const file=p.waitForEvent("filechooser");await click("작업 열기");await(await file).setFiles(out("공연.cardnews.json"));
 await click("2번 카드 선택");assert.equal(await field("제목").inputValue(),"구음검무");
 await download('전체 PNG 저장','공통서체.zip');
 const reopened=unzipSync(fs.readFileSync(out("공통서체.zip")));
 for(const k in originals)assert(Buffer.from(originals[k]).equals(Buffer.from(reopened[k])),k);
 await field('제목').fill('태평무');await p.reload();await p.waitForTimeout(1800);await click('카드뉴스 만들기');await click('2번 카드 선택');
 assert.equal(await field("제목").inputValue(),"태평무");assert.deepEqual(errors,[]);
 console.log("PASS isolated profile without local font API, exact PNGs, lock and draft reload");
 const file2=p.waitForEvent("filechooser");await click("수정본 가져오기");await(await file2).setFiles(out("공연.pptx"));
 await p.getByText(/새 작업으로 열었어요/).waitFor();
 await download("작업 파일 저장","재가져오기.cardnews.json");
 const returned=JSON.parse(fs.readFileSync(out("재가져오기.cardnews.json")));
 assert.equal(returned.cards.length,4);
 assert.equal(returned.cards[1].texts[1].fontFamily,"터담 송명");
 console.log("PASS PPTX reread including full poster and shared type");
 if(process.env.CHECK_ALL){
   for(const [mode,n] of [['회사 소식',6],['행사 디자인',6]]){
     for(let i=0;i<n;i++){
       await click(mode);
       if(mode==='행사 디자인'){
         await field('행사 이름').fill("한국춤");
         await field('포스터·키비주얼').setInputFiles(poster);
         await btn('무대 중심 선택').waitFor();
         await field("대표 사진 (선택)").setInputFiles(photo);
       }
       const option=p.locator('button[aria-label$=" 선택"]:has(>canvas)').nth(i);
       await option.click();await click('자유 편집');
       await click((mode==='행사 디자인'?4:3)+'번 카드 선택');
       const d=p.waitForEvent('download');await click("전체 PNG 저장");const file=await d;
       const parts=unzipSync(fs.readFileSync(await file.path()));
       assert.equal(Object.keys(parts).length,mode==='행사 디자인'?4:3);await file.delete();
       console.log("PASS",mode,i+1);
     }
   }
   assert.deepEqual(errors,[]);
 }
 }catch(e){await p?.screenshot({path:out('error.png')});throw e}finally{await browser.close()}
})();
