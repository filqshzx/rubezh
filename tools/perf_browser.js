// Профиль на реальном сейве: переключение вкладок газеты и кадры при движении карты.
// node tools/perf_browser.js <save.json> [gl|2d]
const fs=require('fs'),path=require('path'),{pathToFileURL}=require('url'),{chromium}=require('playwright');
(async()=>{
 const save=fs.readFileSync(process.argv[2],'utf8'),mode=process.argv[3]||'gl';
 const browser=await chromium.launch({headless:true,args:['--disable-dev-shm-usage','--enable-unsafe-swiftshader']});
 const p=await (await browser.newContext({viewport:{width:1600,height:950}})).newPage(),errors=[];
 p.on('pageerror',e=>errors.push(e.message));await p.route(/^https?:\/\//,r=>r.abort());
 await p.goto(pathToFileURL(path.join(__dirname,'../dist/rubezh2022.html')).href+(mode==='2d'?'?nogl':''));
 await p.waitForFunction(()=>typeof MapV!=='undefined'&&MapV.items?.length&&!document.querySelector('#boot'));
 const r=await p.evaluate(async save=>{
  KV.setItem('pax_auto',save);Store.load();UI.enterGame();UI.closeModal();
  const last=G.issues.length-1,t=(f)=>{const a=performance.now();f();return +(performance.now()-a).toFixed(1);};
  const out={tabs:[]};
  for(let k=0;k<3;k++)out.tabs.push({paper:t(()=>UI.paper(last)),brief:t(()=>UI.briefing(last)),secret:t(()=>UI.secret(last)),paperPrev:t(()=>UI.paper(last-1))});
  // Профиль одного открытия газеты по функциям.
  const prof={};const wrap=(o,n,label)=>{const f=o[n];if(typeof f!=='function')return;o[n]=function(...a){const s=performance.now();try{return f.apply(this,a);}finally{prof[label]=(prof[label]||0)+performance.now()-s;}};};
  for(const n of ['news','photo','article','place','pickPhoto'])wrap(Experience,n,'Experience.'+n);
  for(const n of ['lossPanel','operationPanel','modal','orderLabel'])wrap(UI,n,'UI.'+n);
  if(typeof Overview!=='undefined')wrap(Overview,'details','Overview.details');
  if(typeof TurnFlow!=='undefined')wrap(TurnFlow,'targets','TurnFlow.targets');
  if(typeof Briefing!=='undefined')wrap(Briefing,'html','Briefing.html');
  t(()=>UI.paper(last));t(()=>UI.briefing(last));t(()=>UI.secret(last));
  out.prof=Object.fromEntries(Object.entries(prof).map(([k,v])=>[k,+v.toFixed(1)]).sort((a,b)=>b[1]-a[1]));
  UI.closeModal();
  // Кадры карты: сдвиги и зум.
  const frames=[];const draw=MapV.draw.bind(MapV);
  for(let k=0;k<40;k++){MapV.ox+=7;MapV.oy+=3;if(k%10===5)MapV.z*=1.08;MapV.dirty=true;const s=performance.now();draw();frames.push(performance.now()-s);}
  frames.sort((a,b)=>a-b);out.map={median:+frames[20].toFixed(1),p90:+frames[36].toFixed(1),max:+frames[39].toFixed(1)};
  const mprof={};const MW=(o,n,l)=>{const f=o[n];if(typeof f!=='function')return;o[n]=function(...a){const s=performance.now();try{return f.apply(this,a);}finally{mprof[l]=(mprof[l]||0)+performance.now()-s;}};};
  for(const n of Object.keys(MapV))if(/^draw/.test(n)&&n!=='draw'&&typeof MapV[n]==='function')MW(MapV,n,'MapV.'+n);
  if(typeof MapGL!=='undefined')for(const n of Object.keys(MapGL))if(typeof MapGL[n]==='function'&&/^(draw|render|frame|upload|update)/.test(n))MW(MapGL,n,'MapGL.'+n);
  for(let k=0;k<20;k++){MapV.ox+=7;MapV.dirty=true;draw();}
  out.mapProf=Object.fromEntries(Object.entries(mprof).map(([k,v])=>[k,+(v/20).toFixed(2)]).sort((a,b)=>b[1]-a[1]).slice(0,18));
  out.gl=typeof MapGL!=='undefined'&&MapGL.ok;
  return out;
 },save);
 console.log(JSON.stringify(r,null,1));if(errors.length)console.log('errors',errors.slice(0,5));
 await browser.close();
})();
