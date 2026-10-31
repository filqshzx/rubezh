const assert=require('assert'),fs=require('fs'),path=require('path'),{pathToFileURL}=require('url'),{chromium}=require('playwright');
(async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.BROWSER_EXECUTABLE?{executablePath:process.env.BROWSER_EXECUTABLE}:{})});
 try{for(const mode of ['2d','gl']){
  const page=await browser.newPage({viewport:{width:1500,height:1050}}),errors=[];page.on('pageerror',e=>errors.push(e.message));await page.route(/^https?:\/\//,r=>r.abort());
  await page.goto(pathToFileURL(process.env.GAME_HTML||path.join(__dirname,'../dist/rubezh2022.html')).href+(mode==='2d'?'?nogl':'?gl=force'));await page.waitForFunction(()=>typeof MapV!=='undefined'&&MapV.items?.length&&!document.querySelector('#boot'));
  await page.evaluate(()=>{
   Game.newGame('RUS','normal');G.procs=[];G.jump='w';UI.enterGame();UI.tour=(_,done)=>done?.();
   G.drafts=[{k:'act',t:'Нанести массовый ракетный удар по Украине перед вторжением'}];UI.renderComposer();
   window.soundCalls=[];const play=Sound.play.bind(Sound);Sound.play=k=>{soundCalls.push(k);return play(k);};
   window.AI_MOCK=async()=>({model:'offline-strike',data:{results:[{n:1,ok:'успех',text:'Приказ исполнен'}],front:[],events:[],markers:[]}});
  });
  await page.locator('#goBtn').click();await page.waitForFunction(()=>G.turn===1&&!UI.busyOn&&document.querySelector('#modal.on .paper'));
  const launch=await page.evaluate(()=>({strikes:G.issues.at(-1).strikes.length,marks:G.marks.filter(m=>m.engine==='strike').length,calls:soundCalls,voices:[...Sound.voices].map(v=>v.kind)}));
  assert(launch.strikes>0&&launch.marks===launch.strikes&&launch.calls.includes('alarm'),JSON.stringify(launch));
  assert((await page.locator('#modal .res').innerText()).includes('Удар выполнен'));
  await page.evaluate(()=>{UI.closeModal();Sound.stop();MapV.dirty=true;});
  fs.mkdirSync(path.join(__dirname,'output'),{recursive:true});await page.screenshot({path:path.join(__dirname,'output/strike_map_'+mode+'.png')});
  await page.evaluate(()=>{
   Game.newGame('RUS','normal');G.procs=[];G.jump='w';UI.enterGame();
   Intelligence.ingest({intelligence:[{place:'Харьков',text:'Обнаружены позиции гарнизона',confidence:'high'}]},G.date,G.date);
   const r=G.intelligence.reports[0];for(let i=0;i<1000;i++){const id='fixture'+i,h=(id+G.date).split('').reduce((n,c)=>(n*33+c.charCodeAt(0))>>>0,0);if(h%100<80){r.id=id;break;}}
   G.drafts=[{k:'act',t:'Нанести удар по военной цели в районе Харькова [разведка:'+r.id+']'}];UI.renderComposer();
   window.AI_MOCK=async()=>({model:'offline-intel',data:{results:[{n:1,ok:'провал',text:'Харьков: обороняющиеся сохранили контроль над населённым пунктом.'}],front:[]}});
  });
  await page.locator('#goBtn').click();await page.waitForFunction(()=>G.turn===1&&!UI.busyOn&&document.querySelector('#modal.on .paper'));
  const text=await page.locator('#modal .res').innerText();assert(/успех/i.test(text)&&text.includes('снизил организованность')&&!text.includes('[разведка:'),text);
  assert(await page.evaluate(()=>G.marks.some(m=>m.engine==='strike'&&m.text.includes('снизил организованность'))));
  await page.screenshot({path:path.join(__dirname,'output/strike_result_'+mode+'.png')});
  await page.evaluate(()=>{
   const issue=G.issues.at(-1);issue.acts=['Начать наступление везде'];issue.front=Array.from({length:15},(_,i)=>({n:'Пункт '+i,by:'RUS',state:i%3?'advancing':'captured'}));const r={n:1};WarReport.result(r,issue);issue.results=[r];UI.paper(G.issues.length-1);
  });
  assert(await page.locator('.result-details').count()===1);assert(!await page.locator('.result-details').evaluate(d=>d.open));assert((await page.locator('.res').innerText()).length<430);
  await page.locator('.result-details summary').click();assert((await page.locator('.res').innerText()).includes('Пункт 14'));
  assert.deepEqual(errors,[]);console.log(mode+': committed mass strike -> marks + siren; intel outcome consistent; concise report/details passed');await page.close();
 }}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
