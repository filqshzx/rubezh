const fs=require('fs'),path=require('path'),assert=require('node:assert/strict'),{pathToFileURL}=require('url'),{chromium}=require('playwright');
const out=path.join(__dirname,'output');fs.mkdirSync(out,{recursive:true});
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.BROWSER_EXECUTABLE||'C:/Program Files/Google/Chrome/Application/chrome.exe'});
 try{for(const mode of ['2d','gl']){
  const page=await browser.newPage({viewport:{width:1600,height:1000}}),errors=[];page.on('pageerror',e=>errors.push(e.message));await page.route(/^https?:\/\//,r=>r.abort());
  await page.goto(pathToFileURL(process.env.GAME_HTML||path.join(__dirname,'../dist/rubezh2022.html')).href+(mode==='2d'?'?nogl':'?gl=force'));
  await page.waitForFunction(()=>typeof Game!=='undefined'&&typeof WorldSim!=='undefined'&&typeof UI!=='undefined');
  const save=fs.readFileSync(path.join(__dirname,'../../saves/rubezh_RUS_2022-07-07.json'),'utf8');
  const result=await page.evaluate(async text=>{
   Store.importText(text);UI.enterGame();Front.ensure();G.planFirst=false;
   const imported=G.date,route=Routes.inspect();
   await Game.chat('adv','возможны ли сейчас перебросы западного вооружения на украину?');
   const advisor=G.threads.adv.msgs.at(-1).text;
   G.drafts=[{k:'act',t:'Создать систему спутникового наблюдения «Обзор»'}];
   AI.hasKey=()=>false;AI.call=async(k,args)=>{
    if(args.system.includes('интерпретатор'))return {data:{orders:G.drafts.map((a,i)=>({n:i+1,mode:'execute',kind:'initiative',goal:a.t,actors:['RUS'],conditions:[],operation:'start'}))}};
    if(args.system.includes('арбитр'))return {data:{reviews:[]}};
    if(args.system.includes('исправляешь'))return {data:{front:[]}};
    return {model:'offline-worldsim',data:{events:[],project_plans:G.drafts.length?[{n:1,title:'Обзор',goal:'Спутниковое наблюдение',steps:[{title:'Испытания',days:7,cost:.01,effects:[]},{title:'Ввод системы',days:7,cost:.02,effects:[{channel:'observation',strength:.6,reason:'Наблюдение введено в работу'}]}]}]:[],actor_updates:[{tag:'FRA',goal:'Развитие промышленности',next:'Переговоры с поставщиками',reason:'Спрос предприятий'}]}};
   };
   const issue=await Game.runTurn('m');const serialized=JSON.stringify(G);Store.importText(serialized);UI.enterGame();UI.dashboard('programs');
   return {imported,to:G.date,stages:issue.stages.length,projects:WorldSim.ensure().projects.length,effect:WorldSim.effects('RUS','observation'),advisor,kyiv:route.rows.find(x=>x.place==='Киев'),reload:G.worldSim.projects[0].status,errors:issue.projectRejected};
  },save);
  assert.equal(result.imported,'2022-07-07');assert.equal(result.to,'2022-08-07');assert.equal(result.stages,5);assert.equal(result.effect,.6);assert.equal(result.reload,'completed');assert.ok(result.advisor.includes('транзит'));assert.deepEqual(errors,[]);
  await page.screenshot({path:path.join(out,'worldsim-'+mode+'.png'),fullPage:true});fs.writeFileSync(path.join(out,'worldsim-'+mode+'.json'),JSON.stringify(result,null,2));
  console.log('PASS '+mode+': provided save, route answer, month, project effects, reload and program UI');await page.close();
 }}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
