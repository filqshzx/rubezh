const fs=require('fs'),path=require('path'),assert=require('assert'),{pathToFileURL}=require('url'),{chromium}=require('playwright');
const out=path.join(__dirname,'output');fs.mkdirSync(out,{recursive:true});
(async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.BROWSER_EXECUTABLE?{executablePath:process.env.BROWSER_EXECUTABLE}:{}),args:['--disable-dev-shm-usage']});
 try{for(const mode of ['2d','gl']){
  const context=await browser.newContext({viewport:{width:1600,height:1050}}),page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));await page.route(/^https?:\/\//,r=>r.abort());
  await page.goto(pathToFileURL(process.env.GAME_HTML||path.join(__dirname,'../dist/rubezh2022.html')).href+(mode==='2d'?'?nogl':'?gl=force'));
  await page.waitForFunction(()=>typeof MapV!=='undefined'&&MapV.items?.length&&!document.querySelector('#boot'));
  const saved=JSON.parse(fs.readFileSync(path.join(__dirname,'../../saves/rubezh_RUS_2022-05-21_original.json'),'utf8'));
  await page.evaluate(saved=>{Store.importText(JSON.stringify(saved));MapV.focusOn=()=>{};UI.enterGame();UI.closeModal();Front.stopAnim();MapV.fit([35.9,46.9],[38,48.5]);MapV.dirty=true;},saved);
  await page.waitForTimeout(300);await page.screenshot({path:path.join(out,'pincer_before_'+mode+'.png')});
  const result=await page.evaluate(async()=>{
   const before=G.front.c;G.drafts=[{k:'act',t:'Сомкнуть клещи возле Угледара'}];
   window.AI_MOCK=async()=>({model:'offline-pincer',data:{front:[{place:'Угледар',by:'RUS'}],results:[{n:1,ok:'успех',text:'Угледар успешно взят'}],events:[]}});
   const issue=await Game.runTurn('w');UI.renderAll();Front.stopAnim();MapV.fit([35.9,46.9],[38,48.5]);MapV.dirty=true;
   const m=issue.maneuvers.find(m=>m.anchor==='Угледар');return {result:issue.results[0],maneuver:m,changed:before.split('').filter((v,i)=>v!==G.front.c[i]).length,issue:G.issues.length-1};
  });
  assert(result.changed>0&&result.maneuver.complete&&result.maneuver.anchorWasHeld,JSON.stringify(result));assert(!/Угледар:.*установили контроль|Угледар успешно взят/.test(result.result.text));
  await page.waitForTimeout(300);await page.screenshot({path:path.join(out,'pincer_after_'+mode+'.png')});
  await page.evaluate(i=>UI.paper(i),result.issue);await page.screenshot({path:path.join(out,'pincer_result_'+mode+'.png')});
  assert((await page.locator('#modal .mbox').innerText()).includes('Угледар удерживался ещё до операции'));
  const continuation=await page.evaluate(async()=>{UI.closeModal();window.AI_MOCK=async()=>({model:'offline-quiet',data:{front:[],events:[]}});const before=G.front.c,issue=await Game.runTurn('m');Front.stopAnim();UI.renderAll();MapV.fit([29.5,45.5],[40,52.3]);MapV.dirty=true;return {changed:before.split('').filter((v,i)=>v!==G.front.c[i]).length,ops:issue.frontPlan.length,date:G.date};});
  assert(continuation.changed>80,JSON.stringify(continuation));await page.waitForTimeout(300);await page.screenshot({path:path.join(out,'campaign_month_'+mode+'.png')});
  assert.deepEqual(errors,[]);console.log(JSON.stringify({mode,...result,continuation,errors}));await context.close();
 }}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
