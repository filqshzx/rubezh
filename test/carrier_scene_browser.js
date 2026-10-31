const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url'),{chromium}=require('playwright');
(async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.BROWSER_EXECUTABLE?{executablePath:process.env.BROWSER_EXECUTABLE}:{})});
 try{for(const mode of ['2d','gl']){
  const page=await browser.newPage({viewport:{width:1600,height:1050}}),errors=[];page.on('pageerror',e=>errors.push(e.message));await page.route(/^https?:\/\//,r=>r.abort());
  await page.goto(pathToFileURL(process.env.GAME_HTML||path.join(__dirname,'../dist/rubezh2022.html')).href+(mode==='2d'?'?nogl':'?gl=force'));
  await page.waitForFunction(()=>typeof StrikeModels!=='undefined'&&MapV.items?.length&&!document.querySelector('#boot'));
  await page.evaluate(()=>{Game.newGame('RUS','normal');G.procs=[];UI.enterGame();});await page.waitForTimeout(900);
  await page.evaluate(()=>{
   window.stockBefore=Strategy.side('RUS').stock;
   Game.apply({},'w','2022-03-03',[{k:'act',t:'Нанести массированный ракетный удар по Одессе'}]);UI.renderAll();
   const issue=G.issues.at(-1);window.sceneMark=G.marks.find(m=>m.engine==='strike'&&m.issue===issue.n);
   window.cues=[];Sound.play=k=>{cues.push(k);return true;};window.beforeScene=JSON.stringify(G);UI.markPop(sceneMark);
  });
  assert.equal(await page.evaluate(()=>MapV.color('RUS')),'#303438');
  assert.equal(await page.evaluate(()=>MapV.color('UKR')),'#1e2125');
  assert(await page.evaluate(()=>StrikeFX.active.carriers.some(c=>c.kind==='ship')));
  assert(await page.evaluate(()=>StrikeFX.active.carriers.some(c=>c.kind==='bomber')));
  assert(await page.evaluate(()=>StrikeFX.active.carriers.some(c=>c.kind==='base')));
  assert(await page.evaluate(()=>{
   const ship=StrikeFX.active.carriers.find(c=>c.kind==='ship');
   return ship.origin.sea&&!MapV.hit.isPointInPath(MapV.land,ship.origin.x,ship.origin.y);
  }));
  assert(await page.evaluate(()=>{
   const a=StrikeFX.active;
   return a.count===100&&StrikeFX.duration()>5000&&G.issues.at(-1).strikes.length===1&&G.issues.at(-1).strikes[0].ammoSpent===Strategy.rules.costMass;
  }));
  assert.equal(await page.evaluate(()=>cues.length),0);
  assert.equal(await page.evaluate(()=>MapV._ensureExplosion(sceneMark,100,100)),null);
  assert(await page.evaluate(()=>{
   const a=StrikeFX.active,bomber=a.carriers.find(c=>c.kind==='bomber');
   return bomber.origin.x>42&&StrikeFX.insideHome(bomber.origin,'RUS',.6);
  }));
  // Check the complete patrol, not merely the first aircraft position.
  assert(await page.evaluate(()=>{
   for(const by of ['RUS','UKR'])for(const kind of ['fighter','bomber']){
    const target=by==='RUS'?{by,lon:30.7,lat:46.5}:{by,lon:37.62,lat:55.75};
    const carrier=StrikeFX.aircraft(kind,target);if(!carrier)return false;
    const a={...StrikeFX.active,lon:target.lon,lat:target.lat};
    for(let age=0;age<=8000;age+=40){const p=StrikeFX.position(a,carrier,age);if(!StrikeFX.insideHome(p,by,.5))return false;}
   }
   return true;
  }));
  assert(await page.evaluate(()=>{
   const carrier=StrikeFX.aircraft('fighter',{by:'RUS',lon:30.7,lat:46.5}),id=carrier.origin.region,old=G.own[id];
   carrier.patrol.radius=0;G.own[id]='UKR';const result=StrikeFX.position(StrikeFX.active,carrier,1500);
   if(old===undefined)delete G.own[id];else G.own[id]=old;
   return result===null;
  }));
  await page.waitForTimeout(2250);
  fs.mkdirSync(path.join(__dirname,'output'),{recursive:true});await page.screenshot({path:path.join(__dirname,'output/naval_launch_'+mode+'.png')});
  assert.equal(await page.evaluate(()=>JSON.stringify(G)),await page.evaluate(()=>beforeScene));
  assert(await page.evaluate(()=>{
   const a=StrikeFX.active,i=2,carrier=a.carriers[i%a.carriers.length],p=StrikeFX.path(a,i),s=StrikeFX.position(a,carrier,a.approach+StrikeFX.launchDelay(a,i));
   return Math.abs(p.sx-(s.x*MapV.z+MapV.ox))<.001&&Math.abs(p.sy-(s.y*MapV.z+MapV.oy))<.001;
  }));
  await page.locator('#tNext').click();assert.equal(await page.evaluate(()=>StrikeFX.active),null);
  assert.equal(await page.evaluate(()=>G.marks.some(m=>/ship|bomber|fighter|base/.test(m.engine||''))),false);
  for(const [text,kind] of [['Нанести удар истребителями по Одессе','fighter'],['Нанести удар с земли по Одессе','base'],['Нанести удар с флота по Одессе','ship'],['Нанести удар бомбардировщиками по Одессе','bomber'],['Нанести удар беспилотниками по Одессе','base']]){
   const result=await page.evaluate(text=>{G.issues.at(-1).acts[0]=text;StrikeFX.play(sceneMark);return {kind:StrikeFX.active.carriers[0].kind,size:StrikeFX.active.carriers.length};},text);
   assert.deepEqual(result,{kind,size:1});
  }
  assert.equal(await page.evaluate(()=>{
   const target={lon:30.7,lat:46.5},origin=StrikeFX.origin('BLR',target);return StrikeFX.seaOrigin('BLR',target,origin);
  }),null);
  await page.evaluate(()=>{
   StrikeFX.stop();const panel=document.createElement('div');panel.id='models-sheet';panel.style.cssText='position:fixed;inset:180px 120px auto;z-index:999;background:#121518;border:1px solid #444b52;border-radius:18px;padding:30px';
   const title=document.createElement('h2');title.textContent='Графит · модели носителей и боеприпасов';title.style.cssText='font:600 23px Inter,system-ui;margin:0 0 24px;color:#e1e5e8';panel.append(title);
   const canvas=document.createElement('canvas');canvas.width=1240;canvas.height=420;canvas.style.cssText='width:100%;display:block';const c=canvas.getContext('2d');
   const rows=[['drone','Беспилотник'],['missile','Ракета'],['fighter','Истребитель'],['bomber','Бомбардировщик'],['ship','Корабль'],['base','Наземная площадка']];
   rows.forEach(([kind,label],i)=>{const x=205+(i%3)*410,y=100+Math.floor(i/3)*210;c.fillStyle='#181d22';c.beginPath();c.roundRect(x-185,y-80,370,170,12);c.fill();c.save();c.translate(x,y-10);c.scale(2.1,2.1);StrikeModels.draw(c,kind,0);c.restore();c.font='500 18px Inter,system-ui';c.textAlign='center';c.fillStyle='#bbc3ca';c.fillText(label,x,y+63);});panel.append(canvas);document.body.append(panel);
  });
  await page.locator('#models-sheet').screenshot({path:path.join(__dirname,'output/graphite_models_'+mode+'.png')});
  assert.deepEqual(errors,[]);console.log(mode+': graphite, fleet at sea, moving carriers, launch coupling, dense salvo, unchanged resources, no allied fleet and cleanup passed');await page.close();
 }}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
