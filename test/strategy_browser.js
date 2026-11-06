const assert=require('assert'),fs=require('fs'),path=require('path'),{pathToFileURL}=require('url'),{chromium}=require('playwright');
(async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.BROWSER_EXECUTABLE?{executablePath:process.env.BROWSER_EXECUTABLE}:{})});
 try{for(const mode of ['2d','gl']){
  const page=await browser.newPage({viewport:{width:1440,height:1050}}),errors=[];page.setDefaultTimeout(90000);page.on('pageerror',e=>errors.push(e.message));await page.route(/^https?:\/\//,r=>r.abort());
  await page.goto(pathToFileURL(process.env.GAME_HTML||path.join(__dirname,'../dist/rubezh2022.html')).href+(mode==='2d'?'?nogl':'?gl=force'));await page.waitForFunction(()=>typeof MapV!=='undefined'&&MapV.items?.length&&!document.querySelector('#boot'));
  await page.evaluate(()=>{
   Game.newGame('RUS','normal');G.procs=[];G.jump='w';UI.enterGame();UI.fold.left=false;UI.applyFold();
   G.drafts=[{k:'act',t:'Начать наступление на Ужгород'},{k:'act',t:'Инвестировать в производство'},{k:'act',t:'Разработать новые военные технологии'},{k:'act',t:'Нанести массовый ракетный удар по Украине'}];UI.renderComposer();
   window.AI_MOCK=async()=>({model:'offline-strategy',data:{front:[],events:[],results:[]}});
  });
  await page.locator('#goBtn').click();await page.waitForFunction(()=>G.turn===1&&!UI.busyOn);await page.evaluate(()=>{UI._tourEnd?.(false);UI.summary(G.issues.length-1);});
  let text=await page.locator('.turn-summary').innerText();assert(text.includes('Территория')&&text.includes('Экономика')&&text.includes('Требует решения'),text);
  assert(await page.evaluate(()=>G.issues.at(-1).debrief.questions.length<=3));
  fs.mkdirSync(path.join(__dirname,'output'),{recursive:true});await page.waitForTimeout(250);await page.screenshot({path:path.join(__dirname,'output/strategy_summary_'+mode+'.png')});
  await page.locator('[data-question-tab="operations"]').click();text=await page.locator('.strategy-dashboard').innerText();assert(text.includes('Ужгород')&&/Нет снабжаемой исходной позиции|Нет доступного сухопутного маршрута/.test(text),text);
  await page.locator('[data-op-cmd="Увеличить приоритет"]').click();await page.locator('[data-op-cmd="Приостановить"]').click();assert.equal(await page.evaluate(()=>G.drafts.length),2);assert(!(await page.locator('#drafts').innerText()).includes('[операция:'));
  await page.locator('[data-strategy-tab="programs"]').click();await page.locator('.quiet-details').evaluateAll(es=>es.forEach(e=>e.open=true));text=await page.locator('.strategy-dashboard').innerText();assert(text.includes('Введённая производственная мощность')&&text.includes('Фактический показатель')&&/потрачено/i.test(text),text);
  await page.screenshot({path:path.join(__dirname,'output/strategy_programs_'+mode+'.png')});
  await page.locator('[data-strategy-tab="resources"]').click();await page.locator('.quiet-details').evaluateAll(es=>es.forEach(e=>e.open=true));text=await page.locator('.strategy-dashboard').innerText();assert(text.includes('Ударный боезапас')&&text.includes('Действующие повреждения')&&(text.includes('Доступность снабжения')||text.includes('Действующих повреждений нет')),text);
  await page.screenshot({path:path.join(__dirname,'output/strategy_resources_'+mode+'.png')});
  await page.locator('#modal [data-a="mclose"]').click();await page.evaluate(()=>{if(document.querySelector('#chron.on'))UI.chronEnd();UI.fold.left=false;UI.applyFold()});await page.locator('#goBtn').click();await page.waitForFunction(()=>G.turn===2&&!UI.busyOn);await page.evaluate(()=>{UI._tourEnd?.(false);UI.summary(G.issues.length-1);});
  assert(await page.evaluate(()=>Strategy.ensure().operations[0].status==='paused'&&Strategy.ensure().operations[0].priority===2));
  await page.locator('#summaryPaper').click();assert((await page.locator('.paper').innerText()).includes('Операция приостановлена'));
  await page.locator('#modal [data-a="mclose"]').click();await page.evaluate(()=>UI.dashboard());await page.locator('[data-strategy-tab="programs"]').click();
  await page.locator('[data-program-kind="industry"]').click();await page.locator('[data-program-kind="technology"]').click();await page.locator('#modal [data-a="mclose"]').click();
  await page.evaluate(()=>{if(document.querySelector('#chron.on'))UI.chronEnd();UI.fold.left=false;UI.applyFold()});await page.locator('#goBtn').click();await page.waitForFunction(()=>G.turn===3&&!UI.busyOn);await page.evaluate(()=>{UI._tourEnd?.(false);UI.summary(G.issues.length-1);});
  assert.equal(await page.evaluate(()=>Strategy.programs('RUS').length),0);
  const saved=await page.evaluate(()=>{Store.auto();return {stock:Strategy.side('RUS').stock,front:G.front.c,money:Economy.ensure().balances.RUS,date:G.date};});
  await page.reload();await page.waitForFunction(()=>typeof MapV!=='undefined'&&MapV.items?.length&&!document.querySelector('#boot'));
  await page.locator('#bCont').click();assert.deepEqual(await page.evaluate(()=>({stock:Strategy.side('RUS').stock,front:G.front.c,money:Economy.ensure().balances.RUS,date:G.date})),saved);
  await page.setViewportSize({width:1280,height:950});assert(await page.locator('#top [data-a="menu"]').evaluate(b=>b.getBoundingClientRect().right<=innerWidth));
  assert.deepEqual(errors,[]);console.log(mode+': summary, operations/priority/pause, real costs/capacity, stock/damage, program stop, reload and 1280px header passed');await page.close();
 }}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
