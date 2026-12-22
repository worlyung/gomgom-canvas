const fs=require("node:fs"),path=require("node:path"),assert=require("node:assert/strict");
const {chromium}=require("playwright"),sharp=require("sharp"),{unzipSync}=require("fflate");
const [source,out]=process.argv.slice(2);
fs.mkdirSync(out,{recursive:true});
const [a,b]=["춘향제","서울 커넥트 스테이지"].map(n=>JSON.parse(fs.readFileSync(path.join(source,n+".cardnews.json"))).cards);
const file=(c,i)=>({name:i+".jpg",mimeType:"image/jpeg",buffer:Buffer.from(c.photo.split(",")[1],"base64")});
const row=c=>["제목","본문"].map(role=>c.texts.find(t=>t.role===role).text);
(async()=>{
const browser=await chromium.launch({channel:"msedge"}),p=await browser.newPage({viewport:{width:1366,height:768}});
p.setDefaultTimeout(8500);
const click=name=>p.getByRole("button",{name,exact:true}).click(),field=name=>p.getByLabel(name,{exact:true});
const snap=name=>p.screenshot({path:path.join(out,name+".png")});
const save=async (name,f)=>{const [d]=await Promise.all([p.waitForEvent("download",{timeout:25000}),click(name)]);await d.saveAs(path.join(out,f));return fs.readFileSync(path.join(out,f))};
const json=async n=>JSON.parse(await save("작업 파일 저장",n+".cardnews.json"));
const pieces=[],errors=[];p.on("pageerror",e=>errors.push(e.message));
const exportSet=async(n,j)=>{
const d=await json(n);assert.equal(d.cards.length,5);
const zip=unzipSync(await save("전체 PNG 저장",n+".zip"));
const keys=Object.keys(zip).filter(k=>k.endsWith(".png")).sort();assert.equal(keys.length,5);
for(const [i,key] of keys.entries()){
const pic=sharp(zip[key]),m=await pic.metadata();assert.deepEqual([m.width,m.height],[1080,1350]);
pieces.push({input:await pic.resize(320,400).png().toBuffer(),left:12+332*i,top:12+j*412})}
const ppt=unzipSync(await save("미리캔버스용 PPTX",n+".pptx"));
assert.equal(Object.keys(ppt).filter(k=>/^ppt\/slides\/slide\d+\.xml$/.test(k)).length,5);
console.log(n,d.cards.map(c=>c.texts.find(t=>t.role==="제목")?.text));return d};
const bulk=async(rows,imgs)=>{
await p.getByText("원고·사진 한 번에 넣기",{exact:true}).click();
await field("일괄 원고").fill(rows.map(r=>r.join("\n")).join("\n\n"));
await click("원고 나눠 넣기");await field("여러 사진 선택").setInputFiles(imgs.map(file));
await p.getByText(/사진 틀 순서대로 넣었어요/).waitFor()};
const edit=async(c,i,title)=>{
const t=c.texts.find(t=>t.role==="제목"),cv=field(i+"번 카드 미리보기").last();
await cv.scrollIntoViewIfNeeded();const r=await cv.boundingBox();
await cv.dblclick({position:{x:(t.x+t.width*.5)*r.width/1080,y:(t.y+25)*r.height/1350}});
await field("카드에서 직접 편집").fill(title);await field("카드에서 직접 편집").press("Control+Enter")};
try{
await p.goto(process.env.CARDNEWS_TEST_URL||"http://127.0.0.1:3088",{waitUntil:"domcontentloaded",timeout:60000});
await p.waitForTimeout(2000);await click("카드뉴스 만들기");await click("템플릿");
await click("기존 구성");await p.getByRole("button",{name:"현장 기록 템플릿 사용"}).waitFor();assert.equal(await p.locator('button[aria-label$=" 템플릿 사용"]').count(),18);
await p.waitForTimeout(850);await snap("목록");
await click("현장 기록 템플릿 사용");if(process.env.CARD_ART)await click("달빛 화보");await field("행사·브랜드").fill("예술숲   /   현장 기록");
await bulk([["춘향제","남원에서 만난 세 장면"],row(a[1]),row(a[2]),row(a[4]),["다시, 남원에서","함께해 주신 관객 여러분께 감사드립니다."]],[a[3],a[1],a[2],a[4]]);
await click("자유 편집");const tmp=await json("temp");assert.ok(tmp.cards.slice(0,4).every(c=>c.photo));
await edit(tmp.cards[0],1,"춘향제의 밤");await click("되돌리기");await click("다시 실행");
await click("원 추가");assert.ok((await json("temp")).cards[0].decorations.length);await click("되돌리기");await click("카드 확대");await click("카드 화면 맞춤");await snap("편집");
await click("제목");await field("자간").press("ArrowRight");await field("행간").press("ArrowRight");
const styled=(await json("temp")).cards[0].texts.find(t=>t.role==="제목");const before=tmp.cards[0].texts.find(t=>t.role==="제목");assert.equal(styled.tracking,before.tracking+1);assert.ok(styled.leading>before.leading);
await click("되돌리기");await click("되돌리기");
const common=await exportSet("공통_춘향제",0);
if(process.env.CARD_ART)assert.ok(common.cards.every(c=>c.decorations.some(d=>d.name==="달빛 화보 프레임")));
assert.equal(row(common.cards[0])[0],"춘향제의 밤");
await click("템플릿");await click("행사 전용 만들기");
await field("행사·브랜드").fill("서울 커넥트 스테이지");await field("표지 키비주얼").setInputFiles(file(b[0],0));await field("표지 방식").waitFor();if(process.env.CARD_ART)await click("공연 티켓");
await bulk([["서울 커넥트 스테이지","네 곳의 공연장을 소개합니다"],...b.slice(1).map(row)],b.slice(1));
await click("원본 고정하고 시작");await click("2번 카드 선택");await snap("행사");
const event=await exportSet("전용_서울커넥트",1);if(process.env.CARD_ART)assert.ok(event.cards.slice(1).every(c=>c.decorations.some(d=>d.name==="공연 티켓 프레임")));
assert.equal(event.fixedTemplate,true);assert.equal(event.event,"서울 커넥트 스테이지");assert.ok(event.cards.every(c=>!c.decorations?.some(v=>v.name==="키비주얼 추출")));
await sharp({create:{width:1672,height:836,channels:3,background:"#efefec"}}).composite(pieces).png().toFile(path.join(out,"비교.png"));
const dt=await p.evaluateHandle(url=>{const data=new DataTransfer();data.items.add(new File([Uint8Array.from(atob(url.split(",")[1]),c=>c.charCodeAt(0))],"swap.jpg",{type:"image/jpeg"}));return data},a[1].photo);
await field("2번 카드 미리보기").last().dispatchEvent("drop",{dataTransfer:dt});
await p.getByText(/사진을 바꿨어요/).waitFor();
await edit(event.cards[1],2,"새로운 안내");
const edited=(await json("temp")).cards[1];assert.equal(row(edited)[0],"새로운 안내");assert.notEqual(edited.photo,event.cards[1].photo);assert.deepEqual(edited.frame,event.cards[1].frame);
await p.setViewportSize({width:1024,height:720});await p.waitForTimeout(300);
assert.ok(await field("2번 카드 미리보기").last().evaluate(cv=>{
 const viewport=cv.closest("[data-drop]").parentElement;
 return viewport.scrollHeight<=viewport.clientHeight+1&&viewport.scrollWidth<=viewport.clientWidth+1;
}));await snap("노트북");await p.waitForTimeout(900);
await p.reload({waitUntil:"domcontentloaded"});await p.waitForTimeout(1900);await click("카드뉴스 만들기");await click("행사·템플릿");
await p.getByRole("button",{name:/서울 커넥트.*사본 만들기$/}).click();await click("2번 카드 선택");
const copy=(await json("temp")).cards[1];assert.equal(row(copy)[0],"서울씨어터101");assert.equal(copy.photo,event.cards[1].photo);
fs.unlinkSync(path.join(out,"temp.cardnews.json"));assert.deepEqual(errors,[]);console.log("PASS")
} catch(e){await p.screenshot({path:".tmp/workspace-error.png"});console.log(errors);throw e}finally{await browser.close()}
})()
