const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url'),{chromium}=require('playwright');
(async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.BROWSER_EXECUTABLE?{executablePath:process.env.BROWSER_EXECUTABLE}:{})});
 try{for(const mode of ['2d','gl']){
  const page=await browser.newPage({viewport:{width:1500,height:1050}}),errors=[];page.on('pageerror',e=>errors.push(e.message));await page.route(/^https?:\/\//,r=>r.abort());
  await page.goto(pathToFileURL(process.env.GAME_HTML||path.join(__dirname,'../dist/rubezh2022.html')).href+(mode==='2d'?'?nogl':'?gl=force'));
  await page.waitForFunction(()=>typeof StrikeFX!=='undefined'&&MapV.items?.length&&!document.querySelector('#boot'));
  await page.evaluate(()=>{
   Game.newGame('RUS','normal');G.procs=[];UI.enterGame();
   Game.apply({front:[],events:[],results:[]},'w','2022-03-03',[{k:'act',t:'Нанести массированный ракетный удар по Украине'}]);UI.renderAll();
   window.cues=[];Sound.play=k=>{cues.push(k);return true;};
   const issue=G.issues.at(-1),mark=G.marks.find(m=>m.engine==='strike'&&issue.strikes[m.strikeRef]?.success);
   if(!mark)throw Error('No successful strike from engine fixture');
   window.testMark=mark;window.beforeFX=JSON.stringify(G);UI.tour(issue,null,true);
  });
  assert.equal(await page.evaluate(()=>StrikeFX.active?.kind),'missile');
  assert(await page.evaluate(()=>StrikeFX.active?.count>=33&&StrikeFX.active.count<=34));
  assert(await page.evaluate(()=>{
   const issue=G.issues.at(-1),rows=issue.strikes.filter(s=>s.mass&&s.attempted&&!s.error);
   if(rows.reduce((n,s)=>n+StrikeFX.visualCount(issue,s),0)!==100)return false;
   const second=rows.map(s=>({...s,n:2})),both={strikes:[...rows,...second]};
   if(second.reduce((n,s)=>n+StrikeFX.visualCount(both,s),0)!==100)return false;
   const a=StrikeFX.active;
   for(let i=1;i<a.count;i++)if(StrikeFX.launchDelay(a,i)<=StrikeFX.launchDelay(a,i-1))return false;
   return StrikeFX.launchDelay(a,a.waveSize)-StrikeFX.launchDelay(a,a.waveSize-1)>a.interval;
  }));
  assert(await page.evaluate(()=>{
   const a=StrikeFX.active,p=StrikeFX.path(a),region=MapV.pick(p.sx,p.sy);
   return a.origin.by==='RUS'&&region.r.c==='RUS'&&Game.owner(region.r.id)==='RUS';
  }));
  assert(await page.evaluate(()=>{
   const a=StrikeFX.active,o={...a.origin},z=MapV.z,ox=MapV.ox,oy=MapV.oy;
   MapV.z=z*1.4;MapV.ox+=31;MapV.oy-=17;
   const p=StrikeFX.path(a),region=MapV.pick(p.sx,p.sy);
   MapV.z=z;MapV.ox=ox;MapV.oy=oy;
   return region.r.id===o.region;
  }));
  assert(await page.evaluate(()=>{
   const o=StrikeFX.origin('UKR',{lon:37.62,lat:55.75});if(!o)return false;
   return Game.owner(o.region)==='UKR'&&Game.regById[o.region].c==='UKR';
  }));
  assert.equal(await page.evaluate(()=>StrikeFX.origin('UNKNOWN',{lon:30,lat:50})),null);
  assert.equal(await page.evaluate(()=>cues.length),0);
  await page.waitForTimeout(1250);
  fs.mkdirSync(path.join(__dirname,'output'),{recursive:true});await page.screenshot({path:path.join(__dirname,'output/strike_carriers_'+mode+'.png')});
  await page.waitForTimeout(850);
  fs.mkdirSync(path.join(__dirname,'output'),{recursive:true});await page.screenshot({path:path.join(__dirname,'output/missile_flight_'+mode+'.png')});
  await page.evaluate(()=>{StrikeFX.active.born=performance.now()-StrikeFX.active.approach-StrikeFX.active.flight-100;MapV.fxDirty=true;});
  await page.waitForFunction(()=>cues.includes('impact'));
  await page.screenshot({path:path.join(__dirname,'output/missile_impact_'+mode+'.png')});
  assert.equal(await page.evaluate(()=>cues.filter(k=>k==='impact').length),1);
  assert.equal(await page.evaluate(()=>JSON.stringify(G)),await page.evaluate(()=>beforeFX));
  await page.locator('#tSkip').click();assert.equal(await page.evaluate(()=>StrikeFX.active),null);
  await page.evaluate(()=>{
   const issue=G.issues.at(-1);issue.acts[0]='Нанести удар беспилотниками по военной цели';
   UI.markPop(testMark);
  });
  assert.equal(await page.evaluate(()=>StrikeFX.active?.kind),'drone');
  await page.waitForTimeout(2400);await page.screenshot({path:path.join(__dirname,'output/drone_flight_'+mode+'.png')});
  await page.locator('#tNext').click();assert.equal(await page.evaluate(()=>StrikeFX.active),null);
  // Unknown results never get a fabricated explosion; unlaunched orders get no replay.
  await page.evaluate(()=>{
   const issue=G.issues.at(-1),strike=issue.strikes[testMark.strikeRef];strike.success=false;
   cues=[];StrikeFX.play(testMark);StrikeFX.active.born=performance.now()-StrikeFX.active.approach-StrikeFX.active.flight-100;StrikeFX.draw(MapV.fctx);
  });
  assert.equal(await page.evaluate(()=>StrikeFX.active.hit),false);
  assert.equal(await page.evaluate(()=>cues.length),0);
  await page.evaluate(()=>{G.issues.at(-1).strikes[testMark.strikeRef].attempted=false;});
  assert.equal(await page.evaluate(()=>StrikeFX.play(testMark)),false);
  await page.evaluate(()=>{G.issues.at(-1).strikes[testMark.strikeRef].attempted=true;});
  await page.emulateMedia({reducedMotion:'reduce'});
  assert.equal(await page.evaluate(()=>StrikeFX.play(testMark)),false);
  await page.emulateMedia({reducedMotion:'no-preference'});
  assert.equal(await page.evaluate(()=>StrikeFX.play({...testMark,engine:'combat'})),false);
  await page.evaluate(()=>{StrikeFX.play(testMark);StrikeFX.active.born=performance.now()-10000;StrikeFX.draw(MapV.fctx);});
  assert.equal(await page.evaluate(()=>StrikeFX.active),null);
  await page.evaluate(()=>{StrikeFX.play(testMark);UI.show('menu');});assert.equal(await page.evaluate(()=>StrikeFX.active),null);
  assert(await page.evaluate(()=>{
   const target=G.issues.at(-1).strikes[testMark.strikeRef],o=StrikeFX.origin('RUS',target),old=G.own[o.region];
   G.own[o.region]='BLR';const next=StrikeFX.origin('RUS',target);
   if(old===undefined)delete G.own[o.region];else G.own[o.region]=old;
   return next&&next.region!==o.region&&Game.owner(next.region)==='RUS';
  }));
  assert.deepEqual(errors,[]);console.log(mode+': committed strikes, missile/drone flight, impact sound, no fabricated hit, cleanup and reduced motion passed');
  await page.close();
 }}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
