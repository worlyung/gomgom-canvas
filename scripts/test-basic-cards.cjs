const fs=require("node:fs"),path=require("node:path"),assert=require("node:assert/strict");
const {chromium}=require("playwright"),sharp=require("sharp"),{unzipSync}=require("fflate");
const [out,...photos]=process.argv.slice(2);fs.mkdirSync(out,{recursive:true});
(async()=>{
 const browser=await chromium.launch({channel:"msedge"}),p=await browser.newPage({viewport:{width:1366,height:800}});
 const click=name=>p.getByRole("button",{name,exact:true}).click(),field=name=>p.getByLabel(name,{exact:true});
 const save=async(name,f)=>{const [d]=await Promise.all([p.waitForEvent("download",{timeout:16000}),click(name)]);await d.saveAs(path.join(out,f));return fs.readFileSync(path.join(out,f))};
 const errors=[],parts=[],inside=[];p.on("pageerror",e=>errors.push(e.message));
 p.setDefaultTimeout(11000);
 try{
 await p.goto(process.env.CARDNEWS_TEST_URL||"http://127.0.0.1:3088",{waitUntil:"domcontentloaded"});await p.waitForTimeout(2000);
 await click("카드뉴스 만들기");await click("템플릿");
 const tiles=p.locator('button[aria-label$=" 기본형 열기"]');await tiles.first().waitFor();
 const names=await tiles.evaluateAll(els=>els.map(b=>b.ariaLabel));assert.equal(names.length,15);
 for(const [filter,count] of [["사진 중심",6],["글 중심",6],["사진 + 글",3],["추천",15]]){
   await click(filter);await p.waitForTimeout(120);assert.equal(await tiles.count(),count)
 }
 await field("내 사진으로 미리보기").setInputFiles(photos[0]);await p.waitForTimeout(600);await p.screenshot({path:out+"/목록.png"});await click("사진 지우기");
 for(const [i,n] of names.entries()){
   if(i)await click("템플릿");
   await click(n);if(i<6||i>=12)await p.getByText("원고·사진 한 번에 넣기",{exact:true}).click();
   const lines=[["첫 번째 만남","공연이 시작되기 전, 무대 뒤에서는\n마지막 리허설이 한창입니다."],["관객과의 대화","공연을 마친 뒤 관객과 창작자가 함께\n작품이 만들어진 과정을 이야기합니다."],["찾아오시는 길","대중교통을 이용해 주세요.\n공연장 로비에서 안내를 받으실 수 있습니다."],["함께해 주셔서 감사합니다","다음 소식은 예술숲에서 전해 드립니다."]];
   const title=await field("카드 제목").inputValue(),body=await field("본문").inputValue();
   if(i<6){lines.unshift([title.replace("\n"," "),body.replace(/\n\n/g,"\n")]);await field("일괄 원고").fill(lines.map(v=>v.join("\n")).join("\n\n"));await click("원고 나눠 넣기")}
   if(i<6||i>=12){await field("여러 사진 선택").setInputFiles(Array.from({length:i<6?5:3},(_,k)=>photos[(i+k)%photos.length]));await p.getByText(/사진 틀 순서대로/).waitFor()}
   await click("자유 편집");
   const file=String(i+1).padStart(2,"0")+"_"+n.split(" 기본형")[0];
   const deck=JSON.parse(await save("작업 파일 저장",file+".cardnews.json"));
   assert.equal(deck.cards.filter(c=>c.photo).length,i<6?5:i<12?0:3);
   const zip=unzipSync(await save("전체 PNG 저장",file+".zip")),keys=Object.keys(zip).sort();assert.equal(keys.length,5);
   for(const [j,key] of keys.entries()){
     const im=sharp(zip[key]),m=await im.metadata();assert.deepEqual([m.width,m.height],[1080,1350]);
     if(j===0)parts.push({input:await im.resize(300,375).png().toBuffer(),left:12+i%5*312,top:12+Math.floor(i/5)*387});
     inside.push({input:await im.resize(184,230).png().toBuffer(),left:8+j*192,top:8+i*238});
   }
   console.log(file,"PASS");
 }
 const changes=parts.slice(6).map((v,j)=>({...v,left:12+j%3*312,top:12+Math.floor(j/3)*387}));
 await sharp({create:{width:948,height:1173,channels:3,background:"#dededb"}}).composite(changes).png().toFile(out+"/글과혼합.png");
 await sharp({create:{width:1572,height:1173,channels:3,background:"#dededb"}}).composite(parts).png().toFile(out+"/표지.png");
 await sharp({create:{width:968,height:3578,channels:3,background:"#dededb"}}).composite(inside).png().toFile(out+"/전체.png");
 assert.deepEqual(errors,[]);
 }catch(e){await p.screenshot({path:".tmp/basic-fail.png"});console.error(errors);throw e}finally{await browser.close()}
})();
