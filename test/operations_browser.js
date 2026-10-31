const fs=require('fs'),path=require('path'),assert=require('assert'),{pathToFileURL}=require('url'),{chromium}=require('playwright');
const out=path.join(__dirname,'output');fs.mkdirSync(out,{recursive:true});
(async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.BROWSER_EXECUTABLE?{executablePath:process.env.BROWSER_EXECUTABLE}:{}),args:['--disable-dev-shm-usage']});
 try{for(const mode of ['2d','gl']){
  const context=await browser.newContext({viewport:{width:1600,height:1100}}),page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));await page.route(/^https?:\/\//,r=>r.abort());
  await page.goto(pathToFileURL(process.env.GAME_HTML||path.join(__dirname,'../dist/rubezh2022.html')).href+(mode==='2d'?'?nogl':'?gl=force'));
  await page.waitForFunction(()=>typeof MapV!=='undefined'&&MapV.items?.length&&!document.querySelector('#boot'));
  const saved=JSON.parse(fs.readFileSync(path.join(__dirname,'../../saves/rubezh_RUS_2022-05-21_original.json'),'utf8'));
  const migration=await page.evaluate(saved=>{
   Store.importText(JSON.stringify(saved));MapV.focusOn=()=>{};UI.enterGame();UI.paper(G.issues.length-1);
   return {same:G.front.c===saved.front.c,date:G.date,control:G.procs.find(p=>p.id==='p_svo').control.text,neighbors:G.frontStates.every(t=>t.neighbors.length),oldProgress:G.procs.find(p=>p.id==='p_svo').progress};
  },saved);
  assert(migration.same&&migration.date==='2022-05-21'&&migration.neighbors&&migration.oldProgress===undefined,JSON.stringify(migration));
  assert((await page.locator('#modal .mbox').innerText()).includes(migration.control));
  await page.locator('#reportSecret').click();assert((await page.locator('#modal .mbox').innerText()).includes('учёт ещё не вёлся'));
  await page.screenshot({path:path.join(out,'save_audit_'+mode+'.png')});
  const issue=await page.evaluate(async()=>{
   UI.closeModal();Game.newGame('RUS','normal');Front.ensure();
   G.drafts=[{k:'ev',t:'Мировое событие'},{k:'act',t:'Поднять налоги на 2 п.п.'},{k:'act',t:'Предоставить пострадавшим гражданам от войны льготы и жильё'}];
   window.AI_MOCK=async()=>({model:'offline-operations',data:{front:[{place:'Попасная',by:'RUS'}],results:[{n:1,ok:'успех',text:'Экономика процветает'},{n:2,ok:'успех',text:'Существенных территориальных изменений не зафиксировано'}],stats:[{tag:'RUS',gdp:999999,inf:500,st:0}],casualties:[{tag:'RUS',personnel:450},{tag:'UKR',personnel:600}],equipment_loss:[{tag:'RUS',tanks:12},{tag:'UKR',tanks:10}],intelligence:[{place:'Угледар',title:'Сведения о резерве гарнизона',text:'Разведка предполагает перемещение резервов в районе города. Номер подразделения не установлен.',confidence:'high',recommendation:'Проверить сведения перед отдельным решением об ударе.'}]}});
   const iss=await Game.runTurn('w');UI.renderAll();UI.paper(G.issues.length-1);
   return {results:iss.results,losses:iss.casualties,geometry:iss.frontStates.length,economy:iss.economy,progress:iss.operationProgress[0].text};
  });
  assert(issue.results.every(r=>r.kind==='civilian'&&!/территориальн/.test(r.text)),JSON.stringify(issue));
  assert(issue.losses.filter(c=>['RUS','UKR'].includes(c.tag)).every(c=>c.personnel>0));
  const publicText=await page.locator('#modal .mbox').innerText();assert(publicText.includes('Техника:')&&publicText.includes(issue.progress));
  assert(!(await page.locator('.loss-panel').first().innerText()).includes('танков'));
  await page.locator('.loss-panel .quiet-details').first().locator('summary').click();assert((await page.locator('.loss-panel').first().innerText()).includes('танков'));
  await page.screenshot({path:path.join(out,'operations_paper_'+mode+'.png')});
  await page.locator('#reportSecret').click();const secretText=await page.locator('#modal .mbox').innerText();assert(secretText.includes('Сведения о резерве гарнизона')&&secretText.includes('достоверность: высокая'));
  await page.screenshot({path:path.join(out,'intelligence_'+mode+'.png')});
  await page.locator('[data-intel-order]').first().click();
  assert(await page.evaluate(()=>G.drafts.some(a=>a.t.includes('[разведка:'))));
  await page.locator('#reportPublic').click();assert((await page.locator('#modal .mbox').innerText()).includes('Поддержка пострадавших граждан'));
  assert.deepEqual(errors,[]);console.log(JSON.stringify({mode,migration,losses:issue.losses,economy:issue.economy,errors}));await context.close();
 }}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
