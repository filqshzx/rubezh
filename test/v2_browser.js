// 2.0 в собранной игре: один ход с заглушкой ИИ, поправки движка в газете,
// журнал и прогон корпуса из настроек. Ошибок страницы быть не должно.
const assert=require('node:assert/strict'),path=require('node:path'),{pathToFileURL}=require('node:url'),{chromium}=require('playwright');
(async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.BROWSER_EXECUTABLE?{executablePath:process.env.BROWSER_EXECUTABLE}:{})});
 try{
  const page=await browser.newPage({viewport:{width:1440,height:1000}}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));await page.route(/^https?:\/\//,r=>r.abort());
  await page.goto(pathToFileURL(process.env.GAME_HTML||path.join(__dirname,'../dist/rubezh2022.html')).href+'?nogl');
  await page.waitForFunction(()=>typeof MapV!=='undefined'&&MapV.items?.length&&!document.querySelector('#boot'),null,{timeout:120000});
  assert.match(await page.evaluate(()=>document.body.innerHTML),/2\.0 beta/);
  // 2.0 beta 18: на обычной сложности крупный город берётся за 2–3 недели
  // штурма, поэтому ход — неделя: за неделю Харьков не взять, и заявление
  // выпуска «Харьков взят» движок поправляет.
  await page.evaluate(()=>{Game.newGame('RUS','normal');G.planFirst=false;G.jump='w';UI.enterGame();});
  await page.evaluate(()=>{window.__calls=[];AI.hasKey=()=>true;AI.call=async(k,p)=>{__calls.push(k+': '+String(p.system).slice(0,60));
   if(/тестировщик/.test(p.system)){const ids=[...p.prompt.matchAll(/"id":"([^"]+)"/g)].map(m=>m[1]);return {data:{verdicts:ids.map(id=>({id,verdict:'ok',score:8,problems:[],note:'ок'}))}};}
   // 2.0 beta 11: ход в два шага — выпуск пишется вторым запросом по итогам расчёта.
   if(/автор выпуска/.test(p.system))return {model:'mock',data:{headline:'Бои за Харьков',events:[{date:G.date,title:'Взятие Харькова',text:'Российские войска взяли Харьков.',tags:['RUS'],imp:3}],results:[{n:1,ok:'успех',text:'Харьков взят.'}]}};
   if(/РАЗБОР ПРИКАЗОВ/.test(p.system+p.prompt))return {model:'mock',data:{decisions:[{n:1,mode:'execute',kind:'ground',goal:'Взять Харьков',targets:['Харьков'],conditions:[],operation:'start',groundType:'offensive'}],plan:[{by:'RUS',axis:'Харьковское',target:'Харьков'}],headline:'Бои за Харьков',front:[],events:[{date:G.date,title:'Взятие Харькова',text:'Российские войска взяли Харьков.',tags:['RUS'],imp:3}],results:[{n:1,ok:'успех',text:'Харьков взят.'}]}};
   return {model:'mock',data:{}};};});
  await page.locator('#actIn').fill('Взять Харьков');
  const t0=Date.now();await page.evaluate(()=>UI.go());
  await page.waitForFunction(()=>G.issues.length>=2&&!TurnFlow.running,null,{timeout:180000});
  const turnMs=Date.now()-t0;
  const iss=await page.evaluate(()=>{const is=G.issues.at(-1);return {journal:(is.journal||[]).map(j=>j.what+': '+j.reason),res:is.results.map(r=>r.text),events:is.events.map(e=>e.title+' | '+e.text),plan:G.front.weekPlan};});
  assert(iss.journal.some(j=>/Харьков/.test(j)),JSON.stringify(iss.journal));
  // Без пометки «Поправка движка»: расхождение — в журнале, текст поправлен.
  assert(!iss.res[0].includes('Поправка движка')&&!/Харьков взят/.test(iss.res[0]),iss.res[0]);
  const calls=await page.evaluate(()=>__calls);assert(calls.findIndex(x=>/автор выпуска/.test(x))>0,JSON.stringify(calls));assert(!iss.events.some(e=>/Взятие Харькова \|/.test(e)),JSON.stringify(iss.events));
  assert.equal(iss.plan?.rows?.[0]?.target,'Харьков');
  await page.evaluate(()=>{UI.chronHide();UI.paper(G.issues.length-1);});
  await page.waitForSelector('#modal.on .paper');
  const paper=await page.locator('#modal .paper').innerText();assert.match(paper,/Поправки движка \(\d+\)/i);
  await page.locator('#modal .paper details.paper-fold summary',{hasText:'Поправки движка'}).click();
  await page.screenshot({path:path.join(__dirname,'output/v2_paper.png')});
  await page.evaluate(()=>UI.closeModal());
  await page.evaluate(()=>UI.settings());await page.locator('#sJournal').click();
  const j=await page.locator('#modal.on .mbox').innerText();assert.match(j,/Поправки движка/);assert.match(j,/Харьков/);
  await page.screenshot({path:path.join(__dirname,'output/v2_journal.png')});
  await page.evaluate(()=>UI.settings());await page.locator('#sCorpus').click();
  assert.match(await page.locator('#cpEst').innerText(),/Приказов: \d{3}/);
  await page.locator('#cpN').fill('2');await page.locator('#cpB').fill('2');
  assert.match(await page.locator('#cpEst').innerText(),/Приказов: 2\. Будет 1 ход/);
  const before=await page.evaluate(()=>JSON.stringify({d:G.date,n:G.issues.length,t:G.turn,j:(G.journal||[]).length}));
  await page.evaluate(()=>{window.__dl=[];Corpus.download=(rep,kind)=>__dl.push(kind);});
  await page.locator('#cpGo').click();
  await page.waitForFunction(()=>/Прогон завершён/.test(document.querySelector('#modal.on .mbox')?.innerText||''),null,{timeout:180000});
  await page.screenshot({path:path.join(__dirname,'output/v2_corpus.png')});
  assert.equal(await page.evaluate(()=>JSON.stringify({d:G.date,n:G.issues.length,t:G.turn,j:(G.journal||[]).length})),before);
  assert.equal(await page.evaluate(()=>JSON.stringify(__dl)),'["md"]');
  assert.equal(await page.evaluate(()=>Store.paused),false);
  // 2.0 beta 8: многоходовые сценарии из того же окна.
  await page.evaluate(()=>UI.closeModal());await page.evaluate(()=>UI.settings());
  assert.match(await page.locator('#sCorpus').innerText(),/сценариев: \d+/);await page.locator('#sCorpus').click();
  await page.locator('[name="cpMode"][value="scenarios"]').check();
  assert.equal(await page.locator('#cpOrders').isVisible(),false);
  await page.locator('#cpSN').fill('1');
  assert.match(await page.locator('#cpEst').innerText(),/Сценариев: 1, ходов: 3/);
  const t1=Date.now();await page.locator('#cpGo').click();
  await page.waitForFunction(()=>/Прогон завершён/.test(document.querySelector('#modal.on .mbox')?.innerText||''),null,{timeout:300000});
  const done=await page.locator('#modal.on .mbox').innerText();assert.match(done,/Сценариев: 1\./);assert.match(done,/Ходов: 3, с ошибкой: 0/);
  await page.screenshot({path:path.join(__dirname,'output/v2_scenarios.png')});
  assert.equal(await page.evaluate(()=>JSON.stringify({d:G.date,n:G.issues.length,t:G.turn,j:(G.journal||[]).length})),before);
  assert.equal(await page.evaluate(()=>JSON.stringify(__dl)),'["md","md"]');
  assert.equal(await page.evaluate(()=>Corpus.last.kind+' '+Corpus.last.rows.length),'scenarios 3');
  console.log('v2 browser: scenario of 3 turns in '+(Date.now()-t1)+' ms');
  assert.deepEqual(errors,[]);
  console.log('v2 browser: turn '+turnMs+' ms, calls: '+JSON.stringify(await page.evaluate(()=>__calls)));
  console.log('v2 browser: two-step turn, engine corrections, journal, corpus and scenario runner passed');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1);});
