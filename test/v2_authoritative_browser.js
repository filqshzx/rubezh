const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url'),{chromium}=require('playwright');

async function mockAI(){
 window.__mockCalls=0;
 window.AI_MOCK=(kind,o)=>{
  window.__mockCalls++;
  const end=(o.prompt.match(/КОНЕЧНАЯ ДАТА: (\d{4}-\d{2}-\d{2})/)||[])[1];
  if(o.system.includes('единственный автор пошагового мира')){
   const orders=(G.drafts||[]).filter(a=>a.k!=='ev');
   return {data:{v:1,to:end,actions:[...orders.map((a,i)=>({op:'process.upsert',id:'p_mock_'+(G.turn+1)+'_'+(i+1),title:a.t.slice(0,120),owner:G.player,progress:20,status:'active',order_n:i+1,note:'Проверочный процесс'})),{op:'country.stats',tag:'RUS',values:{gdp:'1 780,5'}}],story:{headline:'Проверка AI-хода',photo:null,advisor_report:'Мир рассчитан.',events:Array.from({length:Math.max(3,orders.length)},(_,i)=>i===0?{date:end,title:'Стенд «Квантовый переход»: первые испытания',text:'Под Новосибирском физики собрали стенд «Квантовый переход» и попытались перенести датчик между двумя катушками. Аппаратура зафиксировала смещение сигнала на микросекунду, но массу груза переместить не удалось. Команда заблокировала питание после перегрева сверхпроводника и назначила новую серию проверок; перенос полка остался неподтверждённым. Инженеры подготовили вторую катушку с усиленной изоляцией и уменьшили нагрузку, чтобы на следующем запуске отделить слабый эффект от ошибки датчиков.',cause:'После монтажа сверхпроводящих катушек',quote:'Руководитель: Мы подтвердили только сдвиг сигнала, не перенос массы.',details:'Стенд оснастили синхронными датчиками и системой аварийного отключения.',tags:['EU','RUS'],imp:2,place:{name:'Новосибирск',lat:55.03,lon:82.92},orders:[1,99]}:{date:end,title:i<orders.length?'Сцена приказа '+(i+1):'Событие периода '+(i+1),text:i%2?`В Калининграде портовые диспетчеры переназначили два рейса после повреждения причальной линии. Команда проверила запасы топлива, составила новый график погрузки и согласовала смену судовладельцев. Первая отправка задержалась на шесть часов, но следующие перевозки прошли без остановок. Руководители порта сохранили резервный склад и подготовили ремонт повреждённого участка.`:`В Москве финансовая комиссия сопоставила расходы трёх ведомств и изъяла из плана дублирующиеся закупки. Специалисты пересчитали лимиты, проверили договоры поставщиков и перенесли часть оплат на следующий квартал. Экономия пока оценивается предварительно, поэтому резерв не снят. Комиссия назначила повторную сверку после получения первых отчётов исполнения.`,tags:['RUS'],imp:1,orders:i<orders.length?[i+1]:[]}),results:orders.map((a,i)=>({n:i+1,ok:'частично',title:'Телепортация: сдвиг сигнала без переноса массы',text:'Лаборатория получила финансирование и собрала испытательный стенд, однако перемещение груза не подтверждено. Инженеры зафиксировали кратковременный сдвиг сигнала, после чего система перегрелась. Следующая серия начнётся после замены сверхпроводника, а решение о полевом образце отложено. Команда сохранила протоколы и сравнила показания с контрольным опытом, чтобы исключить ошибку датчиков.',details:'Новая катушка и синхронизация датчиков потребуют дополнительной проверки.'})),memory:'Проверка AI-авторитетного хода.',messages:[],conferences:[],intelligence:[],casualties:[],equipment_loss:[],markers:[],remove_markers:[],briefing:[],questions:[{text:'Проверить неизвестную вкладку',tab:'unknown'}]}}};
  }
  return {data:{reply:{from:o.system.includes('главный советник')?'ADV':'TUR',text:'Проверочный ответ ИИ.'}}};
 };
}

(async()=>{
 const candidates=[process.env.BROWSER_EXECUTABLE,'C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Google/Chrome/Application/chrome.exe'].filter(Boolean);
 const executablePath=candidates.find(f=>fs.existsSync(f));
 const browser=await chromium.launch({headless:true,...(executablePath?{executablePath}:{}),args:['--disable-dev-shm-usage']});
 const output=path.join(__dirname,'output');fs.mkdirSync(output,{recursive:true});
 try{
  for(const size of [{width:1600,height:950},{width:1100,height:700},{width:390,height:844}]){
   const p=await browser.newPage({viewport:size,reducedMotion:'reduce'}),errors=[];
   p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
   await p.route(/^https?:\/\//,r=>r.abort());
   await p.addInitScript(mockAI);
   await p.goto(pathToFileURL(process.env.GAME_HTML||path.join(__dirname,'../dist/rubezh2022.html')).href+'?nogl');
   await p.waitForFunction(()=>typeof MapV!=='undefined'&&MapV.items?.length&&!document.querySelector('#boot'),null,{timeout:120000});
   await p.evaluate(()=>{const account='a'.repeat(32);AI.set({prov:'cf',cfAccount:account,cfKey:'test-only',cfSmart:['@cf/google/gemma-4-26b-a4b-it','@cf/openai/gpt-oss-20b'],cfLite:['@cf/openai/gpt-oss-20b','@cf/google/gemma-4-26b-a4b-it']});UI.settings('cf');});
   assert.equal(await p.locator('#sAccount').inputValue(),'a'.repeat(32));assert.equal(await p.locator('#sKey').inputValue(),'test-only');
   assert.match(await p.locator('#sSmart').inputValue(),/gemma-4-26b-a4b-it/);assert.match(await p.locator('#modal').innerText(),/10 000 Neurons/);
   await p.screenshot({path:path.join(output,'cloudflare-settings-'+size.width+'.png')});
   await p.evaluate(()=>{window.__cfTest=null;AI.testCloudflare=async(account,key,model)=>{window.__cfTest={account,key,model};return 'OK';};});
   await p.locator('#sCheck').click();await p.waitForFunction(()=>document.querySelector('#sRes')?.textContent.includes('Cloudflare отвечает'));
   assert.deepEqual(await p.evaluate(()=>window.__cfTest),{account:'a'.repeat(32),key:'test-only',model:'@cf/google/gemma-4-26b-a4b-it'});
   await p.locator('#sAccount').fill('bad');await p.locator('#sSave').click();assert.match(await p.locator('#sRes').innerText(),/Account ID/);assert.equal(await p.locator('#modal.on').count(),1);
   await p.locator('#sAccount').fill('a'.repeat(32));await p.locator('#sSave').click();assert.equal(await p.locator('#modal.on').count(),0);
   assert.deepEqual(await p.evaluate(()=>[AI.cfg().prov,AI.cfg().cfAccount,AI.cfg().cfKey]),['cf','a'.repeat(32),'test-only']);
   await p.evaluate(()=>{Game.newGame('RUS','normal');MapV.focusOn=()=>{};UI.enterGame();UI.fold={left:false,right:true};UI.applyFold();});
   assert.equal(await p.evaluate(()=>G.v),2);assert.equal(await p.evaluate(()=>Game.regions.length),533);assert.equal(await p.evaluate(()=>G.front),undefined);
   assert.equal(await p.evaluate(()=>UI.orderLabel({t:'Проверить подпись приказа'})),'Проверить подпись приказа');
   assert.match(await p.evaluate(()=>Overview.v2Operations(G.procs)),/Наступление ВС РФ/);
   await p.locator('#actIn').fill('Начать исследование телепортации войск');await p.locator('#addAct').click();
   await p.locator('#actIn').fill('Второй приказ');await p.locator('#addAct').click();
   assert.equal(await p.locator('#drafts .draft').count(),2);
   assert.equal(await p.locator('#drafts .draft.enter').first().evaluate(e=>getComputedStyle(e).animationName),'none');
   await p.locator('#drafts button').last().click();assert.equal(await p.evaluate(()=>G.drafts.length),1);
   const orderBounds=await p.evaluate(()=>{const panel=document.querySelector('#left').getBoundingClientRect(),go=document.querySelector('#goBtn').getBoundingClientRect(),input=document.querySelector('#actIn').getBoundingClientRect(),dock=document.querySelector('#dock').getBoundingClientRect();return go.bottom<=panel.bottom&&input.height>=70&&(go.right<=dock.left||go.left>=dock.right||go.bottom<=dock.top||go.top>=dock.bottom);});
   assert(orderBounds,'приказ и кнопка хода видны и не перекрыты');
   await p.screenshot({path:path.join(output,'v2-orders-'+size.width+'.png')});
   await p.evaluate(()=>{G.jump='w';return UI.go();});
   assert.equal(await p.evaluate(()=>window.__mockCalls),1);assert.equal(await p.evaluate(()=>G.date),'2022-03-03');
   assert.equal(await p.evaluate(()=>G.C.RUS.s.gdp),1780.5);assert.deepEqual(await p.evaluate(()=>Array.from(G.issues.at(-1).events[0].tags)),['RUS']);
  assert.deepEqual(await p.evaluate(()=>Array.from(G.issues.at(-1).events[0].orders)),[1]);
  assert.deepEqual(await p.evaluate(()=>Array.from(G.issues.at(-1).questions,q=>q.tab)),['operations']);
   assert.equal(await p.evaluate(()=>G.issues.at(-1).results.length),1);assert.equal(await p.evaluate(()=>G.procs.find(p=>p.id==='p_mock_1_1').owner),'RUS');
   await p.evaluate(()=>UI.paper(G.issues.length-1));
   assert.equal(await p.locator('#modal [data-order-result="1"]').count(),1);
   assert.match(await p.locator('#modal [data-order-result="1"]').innerText(),/Начать исследование телепортации войск/);
   const narrative=await p.evaluate(()=>{const e=G.issues.at(-1).events[0],r=G.issues.at(-1).results[0];return {text:e.text,cause:e.cause,quote:e.quote,details:e.details,result:r.text,resultDetails:r.details};});
   assert(narrative.text.length>420);assert(narrative.result.length>280);assert(narrative.details.length>=60);assert(narrative.resultDetails.length>=60);
   const eventCard=p.locator('#modal .ev').first();
   assert.equal(await eventCard.locator('p').first().innerText(),narrative.text);
   assert.match(await eventCard.innerText(),/После монтажа сверхпроводящих катушек/);
   assert.match(await eventCard.innerText(),/Мы подтвердили только сдвиг сигнала/);
   assert.match(await eventCard.innerText(),/синхронными датчиками/);
   assert.equal(await eventCard.locator('details').count(),0);
   const resultCard=p.locator('#modal [data-order-result="1"]');
   assert.match(await resultCard.innerText(),/решение о полевом образце отложено/);
   assert.match(await resultCard.innerText(),/Новая катушка и синхронизация датчиков/);
   assert.equal(await resultCard.locator('details').count(),0);
   await p.evaluate(()=>UI.closeModal());
   assert(await p.locator('#chron.on').count());
   assert.equal(await p.locator('#chronBody .ch-item .ev p').first().innerText(),narrative.text);
   await p.evaluate(()=>{document.querySelector('#chClose').click();UI.openThread('adv');});
   await p.locator('#cIn').fill('Оцени логистику проекта');await p.locator('#cSend').click();
   await p.waitForFunction(()=>G.threads.adv.msgs.at(-1).text==='Проверочный ответ ИИ.');
   const chatBounds=await p.evaluate(()=>{const pane=document.querySelector('#right').getBoundingClientRect(),input=document.querySelector('#cIn').getBoundingClientRect(),send=document.querySelector('#cSend').getBoundingClientRect(),dock=document.querySelector('#dock').getBoundingClientRect();return input.left>=pane.left&&send.right<=pane.right&&input.bottom<=pane.bottom&&send.bottom<=pane.bottom&&(size=>input.bottom<=dock.top||input.top>=dock.bottom||input.right<=dock.left||input.left>=dock.right)([input,dock]);});
   assert(chatBounds,'поля чата помещаются в панели');
   await p.screenshot({path:path.join(output,'v2-chat-'+size.width+'.png')});
   if(size.width<=760){
    assert(await p.evaluate(()=>UI.fold.left&&!UI.fold.right));
    await p.locator('#dockActs').click();assert(await p.evaluate(()=>!UI.fold.left&&UI.fold.right));
    await p.locator('#dockChats').click();assert(await p.evaluate(()=>UI.fold.left&&!UI.fold.right));
   }
   await p.evaluate(()=>{UI.fold.left=true;UI.fold.right=true;UI.applyFold();UI.countryCard('UKR');});
   await p.waitForFunction(()=>{const a=document.querySelector('#card').getBoundingClientRect(),b=document.querySelector('#dock').getBoundingClientRect();return a.bottom<=b.top||a.top>=b.bottom||a.right<=b.left||a.left>=b.right;});
   const cardBounds=await p.evaluate(()=>{const a=document.querySelector('#card').getBoundingClientRect(),b=document.querySelector('#dock').getBoundingClientRect();return {card:{left:a.left,right:a.right,top:a.top,bottom:a.bottom},dock:{left:b.left,right:b.right,top:b.top,bottom:b.bottom},separated:a.bottom<=b.top||a.top>=b.bottom||a.right<=b.left||a.left>=b.right};});
   assert(cardBounds.separated,'док не перекрывает карточку '+size.width+' '+JSON.stringify(cardBounds));
   await p.evaluate(()=>{UI.closeCard();G.ai.resources.RUS={note:'Оценка пока отсутствует'};UI.dashboard();});
   const dashboard=await p.locator('#modal').innerText();assert.match(dashboard,/телепортации/i);assert(!/Расчёт движка|Одобрение плана/.test(dashboard));
   await p.locator('#modal [data-a="mclose"]').click();
   await p.evaluate(()=>UI.chronicle(G.issues.at(-1)));
   await p.waitForFunction(()=>{const a=document.querySelector('#chron').getBoundingClientRect(),b=document.querySelector('#dock').getBoundingClientRect();return a.bottom<=b.top||a.top>=b.bottom||a.right<=b.left||a.left>=b.right;});
   const chronBounds=await p.evaluate(()=>{const a=document.querySelector('#chron').getBoundingClientRect(),b=document.querySelector('#dock').getBoundingClientRect();return {chron:{left:a.left,right:a.right,top:a.top,bottom:a.bottom},dock:{left:b.left,right:b.right,top:b.top,bottom:b.bottom},separated:a.bottom<=b.top||a.top>=b.bottom||a.right<=b.left||a.left>=b.right};});
   assert(chronBounds.separated,'док не перекрывает хронику '+size.width+' '+JSON.stringify(chronBounds));
   await p.screenshot({path:path.join(output,'v2-chron-'+size.width+'.png')});
   const orderLimit=await p.evaluate(()=>AIWorld.limits.results);
   await p.evaluate(limit=>{G.issues.at(-1).intelligence=[{id:'intel_cap',place:'Харьков',title:'Склад',text:'Разведданные',confidence:'high',recommendation:'Проверить цель',source:'Агент',date:G.date,expires:'2022-04-01',status:'new'}];G.drafts=Array.from({length:limit},(_,i)=>({k:'act',t:'Приказ '+(i+1)}));UI.secret(G.issues.length-1);},orderLimit);
   await p.locator('#modal [data-intel-order]').click();
   assert.equal(await p.evaluate(()=>G.drafts.length),orderLimit);assert(await p.locator('#modal [data-intel-order]').isEnabled());
   await p.evaluate(()=>{G.drafts=[];UI.closeModal();UI.renderComposer();});
   const beforeImport=await p.evaluate(()=>Store.json()),badImport=JSON.parse(beforeImport);badImport.issues=[null];
   await p.locator('#fileIn').setInputFiles({name:'broken.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(badImport))});
   await p.waitForSelector('#modal.on');assert.match(await p.locator('#modal').innerText(),/корректное сохранение/);
   assert.equal(await p.evaluate(()=>Store.json()),beforeImport);assert.equal(await p.evaluate(()=>KV.getItem('rubezh_ai_auto_v2')),beforeImport);
   assert.deepEqual(errors,[]);console.log('PASS v2 browser',size.width+'x'+size.height);await p.close();
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1);});
