const fs=require("node:fs"),assert=require("node:assert/strict"),{chromium}=require("playwright");
(async()=>{
 const browser=await chromium.launch({channel:"msedge"}),p=await browser.newPage({viewport:{width:1366,height:800}});
 const btn=name=>p.getByRole("button",{name,exact:true}),click=name=>btn(name).click();
 const snapshot=async()=>{const [d]=await Promise.all([p.waitForEvent("download"),click("작업 파일 저장")]);return JSON.parse(fs.readFileSync(await d.path())).cards};
 const mark=(c,i=0)=>c.decorations.filter(v=>v.markId)[i];
 const drag=async(x,y,dx,dy)=>{const cv=p.locator('main canvas[aria-label$="카드 미리보기"]');await cv.scrollIntoViewIfNeeded();const r=await cv.boundingBox();const move=(a,b)=>p.mouse.move(r.x+r.width*a/1080,r.y+r.height*b/1350,{steps:5});await move(x,y);await p.mouse.down();await move(x+dx,y+dy);await p.mouse.up();await p.waitForTimeout(200)};
 const insert=async(name,label,tone)=>{
   const [chooser]=await Promise.all([p.waitForEvent("filechooser"),click("+ "+name)]);
   await chooser.setFiles({name:label+".svg",mimeType:"image/svg+xml",buffer:Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="332" height="96"><rect width="332" height="96" fill="'+tone+'"/><text x="20" y="68" font-family="Arial" font-size="56" fill="white">'+label+'</text></svg>')});
   await btn(name+" 1").waitFor()
 };
 p.setDefaultTimeout(10000);
 try{
 await p.goto(process.env.CARDNEWS_TEST_URL||"http://127.0.0.1:3088",{waitUntil:"domcontentloaded"});await p.waitForTimeout(2100);
 await click("카드뉴스 만들기");await click("템플릿");await click("상단 화보 기본형 열기");
 await p.getByLabel("이 장의 사진",{exact:true}).setInputFiles(process.argv[2]);await click("자유 편집");
 await insert("회사 로고","STUDIO","#17423c");await insert("기관 CI","CITY","#4857c0");
 await drag(126,1192,117,-74);await drag(917,1193,-110,-35);await p.getByLabel("요소 크기",{exact:true}).press("ArrowLeft");
 await click("로고·CI 전 장 적용");await click("로고·CI 전 장 적용");
 const all=await snapshot();assert.ok(mark(all[0]).x>128);assert.ok(mark(all[0],1).x<780);assert.equal(mark(all[0],1).width,193);
 for(const c of all){assert.equal(c.decorations.filter(v=>v.markId).length,2);assert.deepEqual(mark(c),mark(all[0]));assert.deepEqual(mark(c,1),mark(all[0],1))}
 await drag(500,350,0,54);await drag(200,937,0,-28);
 const now=await snapshot();assert.notEqual(now[0].frame.y,all[0].frame.y);assert.notEqual(now[0].texts.find(t=>t.role==="제목").y,all[0].texts.find(t=>t.role==="제목").y);
 await click("2번 카드 선택");await drag(mark(now[1]).x+60,mark(now[1]).y+25,110,-300);const edited=await snapshot();
 assert.notDeepEqual(mark(edited[1]),mark(edited[0]));assert.deepEqual(mark(now[0]),mark(edited[0]));
 await p.waitForTimeout(950);await p.reload({waitUntil:"domcontentloaded"});await p.waitForTimeout(2200);await click("카드뉴스 만들기");
 const back=await snapshot();const content=v=>JSON.stringify(v,(key,val)=>key==="id"?undefined:val);
 assert.ok(content(back)===content(edited),"saved content differs");console.log("PASS SVG marks, resize, multi apply, photo, heading, single-page move and reload")
 }catch(e){await p.screenshot({path:".tmp/mark-error.png"});throw e}finally{await browser.close()}
})();
