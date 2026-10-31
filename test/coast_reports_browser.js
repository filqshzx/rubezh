// Browser regression: vector coastline pixels, shared rendering and visible reporting.
const fs=require('fs'),path=require('path'),assert=require('assert');
const {pathToFileURL}=require('url'),{chromium}=require('playwright');
const out=path.join(__dirname,'output');fs.mkdirSync(out,{recursive:true});
(async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.BROWSER_EXECUTABLE?{executablePath:process.env.BROWSER_EXECUTABLE}:{}),args:['--disable-dev-shm-usage']});
 try{for(const mode of ['2d','gl']){
  const context=await browser.newContext({viewport:{width:1500,height:1000}}),p=await context.newPage(),errors=[];
  p.on('pageerror',e=>errors.push(e.message));await p.route(/^https?:\/\//,r=>r.abort());
  await p.goto(pathToFileURL(process.env.GAME_HTML||path.join(__dirname,'../dist/rubezh2022.html')).href+(mode==='2d'?'?nogl':'?gl=force'));
  await p.waitForFunction(()=>typeof MapV!=='undefined'&&MapV.items?.length&&!document.querySelector('#boot'));
  const coast=await p.evaluate(()=>{
   MapV.focusOn=()=>{};Game.newGame('RUS','normal');Front.ensure();
   const t=Front.find('Мариуполь'),c=Combat.anchor(t);
   // Reproduce a captured city's protected remnant and unchanged water cells.
   Combat.disk(c,45).forEach(i=>Front.own[i]=Front.ti('RUS'));
   const scrap=Front.N4(c).find(i=>Front.pass(i));Front.own[scrap]=Front.ti('UKR');
   Front.pockets(new Set());Front.save();G.front.rec=[];G.front.arrows=[];
   const control=G.front.c;UI.enterGame();UI.closeModal();MapV.sel=null;MapV.hover=null;
   document.querySelector('#tourBox')?.classList.remove('on');MapV.fit([36.95,46.85],[38.12,47.45]);
   const cv=document.createElement('canvas');cv.width=MapV.W;cv.height=MapV.H;const ctx=cv.getContext('2d');
   ctx.setTransform(MapV.z,0,0,MapV.z,MapV.ox,MapV.oy);MapV.drawFront(ctx);
   const pixels=ctx.getImageData(0,0,cv.width,cv.height).data;
   const gapSamples=[];let land=0,water=0,gaps=0,blue=0,paintedSea=0,fringe=0,hoverWrong=0;
   for(let y=3;y<cv.height;y+=3)for(let x=3;x<cv.width;x+=3){
    const lon=(x-MapV.ox)/MapV.z,py=(y-MapV.oy)/MapV.z,lat=(Math.atan(Math.exp(-py*Math.PI/225))-Math.PI/4)/.4*180/Math.PI;
    if(Front.km([lon,lat],[t.lon,t.lat])>25)continue;
    const a=(y*cv.width+x)*4,inside=ctx.isPointInPath(MapV.fclip,x,y),cell=Front.cellOf(lon,lat),near=[[-2,0],[2,0],[0,-2],[0,2]].map(([dx,dy])=>ctx.isPointInPath(MapV.fclip,x+dx,y+dy));if(near.some(v=>v!==inside))continue;
    if(inside){
     land++;if(pixels[a+3]===0){gaps++;gapSamples.push({lon,lat,alpha:pixels[a+3]});}
     if(pixels[a+2]>pixels[a]+10)blue++;
     if(cell>=0&&!Front.pass(cell)){fringe++;if(MapV.controlAt(x,y)?.tag!=='RUS')hoverWrong++;}
    }else{water++;if(pixels[a+3]>0)paintedSea++;}
   }
   MapV.dirty=true;return {gapSamples,land,water,gaps,blue,paintedSea,fringe,hoverWrong,scrapOwner:G.front.tags[Front.own[scrap]],controlUnchanged:G.front.c===control,gl:MapGL.ok,glError:MapGL.ok?MapGL.gl.getError():null};
  });
  assert(coast.land>1000&&coast.water>1000&&coast.fringe>10,JSON.stringify(coast));
  assert(coast.gaps===0&&coast.blue===0&&coast.paintedSea===0&&coast.hoverWrong===0&&coast.scrapOwner==='RUS'&&coast.controlUnchanged,JSON.stringify(coast));
  if(mode==='gl')assert(coast.gl&&coast.glError===0,JSON.stringify(coast));
  await p.waitForTimeout(1000);await p.screenshot({path:path.join(out,'coast_'+mode+'.png')});
  const paper=await p.evaluate(async()=>{
   Game.newGame('RUS','normal');Front.ensure();let calls=0;
   G.drafts=[{t:'Разрабатывать военные технологии на основе боевого опыта, испытывать и внедрять новые образцы',k:'act'}];
   window.AI_MOCK=async()=>({model:'offline-development',data:{headline:'Испытания новой техники',events:[],front:[],military_projects:[{owner:'UKR',kind:'training',title:'Обучение армии'}],results:++calls===1?[{n:1,ok:'успех',text:'Новые военные технологии сразу гарантировали полное превосходство'}]:[]}});
   const issue=await Game.runTurn('h');UI.renderAll();UI.paper(G.issues.length-1);
   const text=document.querySelector('#modal .mbox').innerText,quality=Military.profile('RUS').quality;
   return {text,quality,stages:issue.stages.length,changes:issue.military,results:issue.results};
  });
  assert(paper.quality>70&&paper.stages===1&&paper.changes.length===3);
  assert(/развитие армий/i.test(paper.text)&&/принят на вооружение|план принятия/.test(paper.text),paper.text);
  assert(!/боев.{0,15}сетк|движок|проверка сообщения|подтвержд|гарантировали|Расчёт по этапам/i.test(paper.text),paper.text);
  const technology=paper.changes.find(x=>x.tag==='RUS'&&x.kind==='technology').to;
  assert(paper.results[0].details.includes(String(technology)),JSON.stringify(paper.results));
  await p.waitForTimeout(600);await p.screenshot({path:path.join(out,'development_paper_'+mode+'.png')});
  await p.evaluate(()=>{UI.closeModal();UI.countryCard('RUS');});
  assert((await p.locator('#card').innerText()).includes(technology+'/100'));
  await p.waitForTimeout(600);await p.screenshot({path:path.join(out,'development_card_'+mode+'.png')});
  assert.deepEqual(errors,[]);console.log(JSON.stringify({mode,coast,quality:paper.quality,changes:paper.changes,errors}));await context.close();
 }}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
