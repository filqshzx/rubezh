// Offline browser integration: real turn flow, saves and both map renderers.
const fs=require('fs'),path=require('path'),assert=require('assert');
const {pathToFileURL}=require('url'),{chromium}=require('playwright');
const out=path.join(__dirname,'output');fs.mkdirSync(out,{recursive:true});
(async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.BROWSER_EXECUTABLE?{executablePath:process.env.BROWSER_EXECUTABLE}:{}),args:['--disable-dev-shm-usage']});
 try{
  for(const mode of ['2d','gl']){
   const context=await browser.newContext({viewport:{width:1600,height:1000}}),p=await context.newPage(),errors=[];
   p.on('pageerror',e=>errors.push(e.message));await p.route(/^https?:\/\//,route=>route.abort());
   await p.goto(pathToFileURL(process.env.GAME_HTML||path.join(__dirname,'../dist/rubezh2022.html')).href+(mode==='2d'?'?nogl':'?gl=force'));
   await p.waitForFunction(()=>typeof MapV!=='undefined'&&MapV.items?.length);
   const result=await p.evaluate(async()=>{
    let stage=0,repairs=0;
    const plans=[[
     {place:'Херсон',by:'RUS',from:'Крым'},
     {place:'Новая Каховка',by:'RUS',from:'Крым'},
     {place:'Мелитополь',by:'RUS',from:'Крым'},
     {place:'Буча',by:'RUS',from:'Беларусь'},
     {place:'Конотоп',by:'RUS',from:'Россия'},
     {place:'Купянск',by:'RUS',from:'Россия'},
     {place:'Волноваха',by:'DPR',type:'broad',width_km:50},
     {place:'Мариуполь',by:'RUS',type:'encircle',from:'Новоазовск'},
    ],[
     {place:'Бердянск',by:'RUS',from:'Мелитополь'},
     {place:'Пологи',by:'RUS',from:'Мелитополь'},
     {place:'Энергодар',by:'RUS',from:'Мелитополь'},
     {place:'Бородянка',by:'RUS',from:'Буча'},
    ]];
    const datedPlan=plans.flatMap((ops,i)=>ops.map(o=>({...o,date:i===0?'2022-03-10':'2022-03-24'})));
    window.AI_MOCK=async(kind,args)=>{
     if(args.system.includes('исправляешь ТОЛЬКО')){repairs++;return {model:'offline-repair',data:{front:datedPlan}};}
     stage++;return {model:'offline-plan',data:{headline:'Проверка наступления',events:[],front:datedPlan}};
    };
    MapV.focusOn=()=>{};Game.newGame('RUS','normal');Front.ensure();
    const original=Front.own.slice();G.drafts.push({t:'Наступать по всей линии фронта после подготовки ракетными ударами',k:'act'});
    const issue=await Game.runTurn('m');UI.enterGame();UI.closeModal();
    const savedWhileAnimating=JSON.stringify(G),previewBefore=JSON.stringify(G);
    TurnFlow.preview({front:[]},D.add(G.date,7));
    if(JSON.stringify(G)!==previewBefore)throw Error('Пробный прогон изменил текущую анимацию');
    await new Promise(resolve=>setTimeout(resolve,4000));
    if(G.front._anim?.active)throw Error('Анимация фронта не завершилась');
    const states=Object.fromEntries(['Херсон','Мелитополь','Буча','Бердянск'].map(n=>[n,Combat.state(Front.find(n),'RUS',{}).status]));
    const changed=Front.own.reduce((n,v,i)=>n+(v!==original[i]),0),control=G.front.c;
    Store.importText(savedWhileAnimating);const same=G.front.c===control;UI.renderAll();
    // A save taken during animation must restore the actual front immediately.
    if(G.front._anim?.active)throw Error('Загрузка возобновила старый кадр анимации');
    const view=Combat.view();let mismatched=0;
    for(let i=0;i<Front.own.length;i++)if(Front.pass(i)&&!G.front.gray[i]&&view.labels[i]!==Front.own[i])mismatched++;
    if(mismatched)throw Error('Отображение отстаёт от контроля: '+mismatched);
    const v=Combat.view(),m=Combat.mesh(),c=document.createElement('canvas').getContext('2d'),layers=[...m.layers.map(l=>[G.front.tags.indexOf(l.tag),l.path]),...(m.gray?[[65534,m.gray]]:[])];
    let checked=0,bad=0;
    for(let i=0;i<v.labels.length;i++){
     if(v.labels[i]===65535)continue;
     const xy=MapV.proj(...Front.cellLL(i)),inside=layers.filter(([label,shape])=>c.isPointInPath(shape,...xy,'evenodd')).map(([label])=>label);
     if(inside.length!==1||inside[0]!==v.labels[i])bad++;checked++;
    }
    return {date:G.date,stages:issue.stages.length,plans:stage,repairs,states,changed,same,checked,bad,gl:MapGL.ok,glError:MapGL.ok?MapGL.gl.getError():null};
   });
   assert(Object.values(result.states).every(s=>s==='captured'),JSON.stringify(result));
   assert(result.date==='2022-03-24'&&result.plans===1&&result.changed>1000&&result.stages===1&&result.same&&result.checked>30000&&result.bad===0,JSON.stringify(result));
   if(mode==='gl')assert(result.gl&&result.glError===0,JSON.stringify(result));
   await p.evaluate(()=>{UI.closeModal();document.querySelector('#tourBox')?.classList.remove('on');MapV.fit([29.4,45.4],[40,52.3]);MapV.dirty=true;});
   await p.waitForTimeout(350);await p.screenshot({path:path.join(out,'advance_'+mode+'.png')});
   assert.deepEqual(errors,[]);console.log(JSON.stringify({mode,...result,errors}));await context.close();
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
