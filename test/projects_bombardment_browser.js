const assert=require('assert'),fs=require('fs'),path=require('path'),{pathToFileURL}=require('url'),{chromium}=require('playwright');
(async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.BROWSER_EXECUTABLE?{executablePath:process.env.BROWSER_EXECUTABLE}:{})});
 try{for(const mode of ['2d','gl']){
  const page=await browser.newPage({viewport:{width:1500,height:1050}}),errors=[];page.on('pageerror',e=>errors.push(e.message));await page.route(/^https?:\/\//,r=>r.abort());
  await page.goto(pathToFileURL(process.env.GAME_HTML||path.join(__dirname,'../dist/rubezh2022.html')).href+(mode==='2d'?'?nogl':'?gl=force'));await page.waitForFunction(()=>typeof MapV!=='undefined'&&MapV.items?.length&&!document.querySelector('#boot'));
  await page.evaluate(()=>{
   Game.newGame('RUS','normal');G.procs=[];G.jump='w';UI.enterGame();
   G.drafts=[{k:'act',t:'Напрячь российских инженеров: придумывать новые военные технологии и внедрять боевой опыт. Тестировать всё здесь и сейчас.'},{k:'act',t:'Провести массовую бомбардировку Украины. Вывести из строя всё, что связано с армией или правительством. Отдельное значение придать ПВО, флоту и авиации.'}];UI.renderComposer();
   window.soundCalls=[];const play=Sound.play.bind(Sound);Sound.play=k=>{soundCalls.push(k);return play(k);};
   window.AI_MOCK=async()=>({model:'offline-projects-bombardment',data:{front:[],results:[{n:1,ok:'успех',text:'Технологии растут.'},{n:2,ok:'успех',text:'Выведены из строя узлы ПВО, аэродромы и объекты ВМС в Очакове и Одессе.'}],military_projects:[{owner:'RUS',kind:'technology',name:'Север-1',equipment_type:'разведывательный комплекс',purpose:'наблюдение за обстановкой'}]}});
  });
  await page.locator('#goBtn').click();await page.waitForFunction(()=>G.turn===1&&!UI.busyOn);await page.evaluate(()=>{UI._tourEnd?.(false);UI.summary(G.issues.length-1);});
  await page.waitForFunction(()=>[...Sound.voices].some(v=>v.kind==='alarm'&&v.source==='recording'));
  const result=await page.evaluate(()=>({strikes:G.issues.at(-1).strikes.map(s=>({place:s.place,type:s.targetType,success:s.success})),marks:G.marks.filter(m=>m.engine==='strike').length,calls:soundCalls,bombardment:G.marks.filter(m=>m.engine==='strike').every(m=>MapV._isBombardment(m))}));assert.equal(result.marks,3);assert(result.calls.includes('alarm')&&result.bombardment);assert(result.strikes.some(s=>s.type==='port'&&['Одесса','Очаков'].includes(s.place)));
  await page.locator('#summaryPaper').click();const cards=page.locator('.paper .res');assert.equal(await cards.count(),2);
  const tech=await cards.nth(0).innerText(),raid=await cards.nth(1).innerText();assert(tech.includes('«Север-1»')&&tech.includes('испытания до')&&tech.includes('план принятия')&&!tech.includes('из 100'),tech);assert(raid.includes('Удар выполнен')&&!raid.includes('Выведены из строя'),raid);
  await cards.nth(0).locator('summary').click();assert((await cards.nth(0).innerText()).includes('из 100'));
  fs.mkdirSync(path.join(__dirname,'output'),{recursive:true});await page.waitForTimeout(250);await page.screenshot({path:path.join(__dirname,'output/projects_bombardment_paper_'+mode+'.png')});
  await page.locator('#modal [data-a="mclose"]').click();await page.evaluate(()=>UI.dashboard());await page.locator('[data-strategy-tab="programs"]').click();const panel=await page.locator('.strategy-dashboard').innerText();assert(panel.includes('Опытные проекты этой партии')&&panel.includes('«Север-1»')&&panel.includes('наблюдение за обстановкой'),panel);
  await page.screenshot({path:path.join(__dirname,'output/named_projects_'+mode+'.png')});
  assert.deepEqual(errors,[]);console.log(mode+': exact screenshot orders -> recorded siren, 3 key markers, named projects/dates and separate numeric details passed');await page.close();
 }}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
