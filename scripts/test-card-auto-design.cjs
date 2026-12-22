const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('fs'),s=require('sharp'),{unzipSync}=require('fflate');
const [out,...files]=process.argv.slice(2);
assert.equal(files.length,10,"두 행사에 각각 키비주얼과 사진 4장씩 필요합니다.");
fs.mkdirSync(out,{recursive:true});
const rows=[
 [['서울 커넥트 스테이지','네 곳의 공연장을 소개합니다'],['서울씨어터101','객석 사이로 난 통로 끝에 무대가 있습니다.\n가운데 자리에서 본 풍경입니다.'],['서울씨어터202','검은 막 사이로 무대가 펼쳐집니다.\n붉은 객석 너머로 조명이 켜집니다.'],['서울무용창작센터','넓은 무대 위로 조명이 줄지어 있습니다.\n객석 맨 뒤에서 무대를 바라봅니다.'],['서울체임버홀','붉은 객석을 감싸는 나무 벽을 따라\n시선이 무대에 닿습니다.']],
 [['춘향제','남원에서 만난 네 장면'],['오작교를 건너','광한루원에 들어서면 돌다리가 보입니다.\n연못에 비친 아치가 동그라미를 그립니다.'],['요천의 밤','어둠이 내리면 강변에 불이 켜집니다.\n물 위로 불꽃이 한 번 더 피어납니다.'],['개막 무대','무대를 가득 채운 소리와 빛.\n객석에서도 하나둘 손을 들어 화답합니다.'],['우리의 객석','고개를 들면 머리 위로 등이 줄지어 있고\n옆자리에서는 박수가 터져 나옵니다.']]
];
(async()=>{
 const b=await chromium.launch({channel:'msedge'}),p=await b.newPage({viewport:{width:1366,height:800}});
 const click=name=>p.getByRole('button',{name,exact:true}).click(),field=name=>p.getByLabel(name,{exact:true});
 const save=async (n,f)=>{const d=p.waitForEvent('download');await click(n);await (await d).saveAs(out+'/'+f)};
 const pieces=[],fonts=new Set(),errors=[];
 p.on("pageerror",e=>errors.push(e.message));p.setDefaultTimeout(16000);
 try{
 await p.goto(process.env.CARDNEWS_TEST_URL||'http://127.0.0.1:3088',{waitUntil:'domcontentloaded'});
 await p.waitForTimeout(1800);await click('카드뉴스 만들기');
 for(const [j,slides] of rows.entries()){
   const name=slides[0][0];
   if(j){
     await click("행사 디자인");await field("행사 이름").fill(name);
     await field("포스터·키비주얼").setInputFiles(files[5*j]);
     await click("키비주얼로 자동 디자인");
     assert.equal(await field("행사·브랜드").inputValue(),name);
   }else{
     await click("시리즈 만들기");await click("행사 전용");
     await field("행사·브랜드").fill(name);await field("표지 키비주얼").setInputFiles(files[5*j]);
   }
   await field('표지 방식').waitFor();
   await p.getByText(/원화 장식 선택/).click();
   await p.locator('button[aria-label^="키비주얼 추출"]').first().click();
   console.log(name,await field('표지 방식').locator('option:checked').innerText());
   for(const [i,[h,t]] of slides.entries()){
     if(i===4)await click('+ 한 장');
     await click('시리즈 '+(i+1)+'장');
     if(i||j){await field('카드 제목').fill(h);await field('본문').fill(t)}
     if(i)await field('이 장의 사진').setInputFiles(files[5*j+i]);
   }
   await click('원본 고정하고 시작');await click("5번 카드 선택");
   await save("작업 파일 저장",name+".cardnews.json");await save("전체 PNG 저장",name+".zip");
   const deck=JSON.parse(fs.readFileSync(out+'/'+name+'.cardnews.json'));
   assert.equal(deck.fixedTemplate,true);assert.equal(deck.event,name);
   assert.equal(deck.cards.length,5);assert.equal(deck.cards[0].frame.fit,j===0);
   const font=deck.cards[1].texts.find(t=>t.role==='제목').fontFamily;fonts.add(font);
   for(const c of deck.cards.slice(1)){assert.ok(c.decorations.some(d=>d.locked));assert.ok(c.photo)}
   const mark=deck.cards[1].decorations.find(d=>d.name==="키비주얼 추출");
   assert.ok(mark,"기본 장식 대신 원화 조각이 필요합니다");
   assert.ok(deck.cards.slice(1).every(c=>c.decorations.some(d=>d.src===mark.src)));
   const png=Buffer.from(mark.src.split(",")[1],"base64");
   const alpha=(await s(png).stats()).channels[3];
   assert.equal(alpha.min,0);assert.equal(alpha.max,255);
   fs.writeFileSync(out+"/"+name+"_장식.png",png);
   const parts=unzipSync(fs.readFileSync(out+'/'+name+'.zip'));assert.equal(Object.keys(parts).length,5);
   for(const [i,key] of Object.keys(parts).sort().entries()){
     const buf=parts[key],m=await s(buf).metadata();assert.equal(m.width,1080);assert.equal(m.height,1350);
     pieces.push({input:await s(buf).resize(324).png().toBuffer(),left:i*336+12,top:12+j*421});
   }
   console.log(name,font,"PASS");
 }
 await s({create:{width:1692,height:850,channels:3,background:'#e7e7e4'}}).composite(pieces).png().toFile(out+'/자동디자인.png');
 assert.equal(fonts.size,2);assert.deepEqual(errors,[]);
 }catch(e){await p.screenshot({path:out+'/debug.png'});throw e}finally{await b.close()}
})();
