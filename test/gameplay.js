// Player-facing regressions: exact periods, durable intent and concise reports.
const assert=require('assert'),{c,run}=require('./harness')();let passed=0;
const fresh=()=>run('Game.newGame("RUS","normal");G.planFirst=false;Front.ensure();Front.terr()');
async function test(name,fn){fresh();await fn();console.log('PASS',name);passed++;}
(async()=>{
for(const [jump,end] of [['w','2022-03-03'],['m','2022-03-24'],['h','2022-08-24'],['y','2023-02-24']]){
 await test(`${jump}: фиксированный период до ${end} независимо от даты ИИ и дипломатии`,async()=>{
  let calls=0;c.AI={call:async()=>{calls++;return {model:'mock',data:{to:'2022-02-25',messages:[{from:'TUR',text:'Предлагаем переговоры, ждём ваш ответ.'}],front:[]}};}};
  const old=run('G.issues.length'),issue=await run(`Game.runTurn('${jump}')`);
  assert.equal(issue.to,end);assert.equal(run('G.date'),end);assert.equal(run('G.turn'),1);
  assert.equal(calls,1);assert.equal(run('G.issues.length'),old+1);assert(!issue.stoppedForDiplomacy);
 });
}
await test('До события останавливается в дату события, ранняя остановка отмечается',async()=>{
 c.AI={call:async()=>({model:'mock',data:{to:'2022-03-02',front:[],events:[{date:'2022-03-02',title:'Предложение посредника',text:'Приглашение на переговоры.'}]}})};
 const issue=await run('Game.runTurn("e")');assert.equal(issue.to,'2022-03-02');assert(issue.stoppedForEvent);
});
await test('Невозможная календарная дата события не попадает в сохранение',async()=>{
 c.AI={call:async()=>({model:'mock',data:{to:'2022-02-31',front:[]}})};
 const issue=await run('Game.runTurn("e")');
 // Неверную дату движок отбрасывает; живой мир может остановить перемотку
 // раньше конца периода на собственном значимом событии.
 assert(issue.to!=='2022-02-31');assert(/^\d{4}-\d{2}-\d{2}$/.test(issue.to));assert(issue.to<='2022-08-24');
});
await test('Календарный месяц и год правильно обрабатывают конец месяца и високосный год',()=>{
 assert.equal(run('D.addM("2024-01-31",1)'),'2024-02-29');assert.equal(run('D.addM("2024-02-29",12)'),'2025-02-28');
});
await test('Приказ и его поздняя отмена доступны ИИ без зависимости от сжатой хроники',()=>{
 run('G.acts=[{date:START_DATE,k:"act",t:"Снизить налоги для малого бизнеса"},{date:"2022-03-10",k:"act",t:"Отменить снижение налогов"}];G.memory="Краткие мировые новости."');
 const prompt=run('Game.turnPrompt("h").p');assert(prompt.includes('Снизить налоги для малого бизнеса'));assert(prompt.includes('[2022-03-10] Отменить снижение налогов'));
});

test('Мир живёт сам и отвечает игроку: ход без приказов требует событий, но не пересказа календаря 2022',()=>{
 run('G.acts=[];G.drafts=[]');
 const pr=run('Game.turnPrompt("m")');
 assert(pr.sys.includes('6-9 значимых событий')); // месяц — своя квота
 assert(!pr.sys.includes('независимо от приказов игрока'));
 assert(pr.sys.includes('не меньше двух третей событий — прямые последствия приказов игрока'));
 assert(pr.sys.includes('НЕ пересказывай реальные события по их историческим датам'));
 assert(pr.p.includes('мир продолжает жить и производить события'));
});
await test('Советник помнит старое распоряжение за пределами 30 реплик и видит показатели',async()=>{
 run('G.acts=[{date:START_DATE,k:"act",t:"Организовать импортозамещение военной электроники"}];for(let i=0;i<35;i++)Game.post("adv","ME","Сообщение "+i)');
 let prompt;c.AI={call:async(k,p)=>{prompt=p.prompt;return {model:'mock',data:{replies:[{from:'ADV',text:'Программа продолжается.'}]}};}};
 await run('Game.chat("adv","Что с импортозамещением?")');
 assert(prompt.includes('Организовать импортозамещение военной электроники'));assert(prompt.includes('ВОЗМОЖНОСТИ АРМИИ'));
});
await test('Активные процессы не пропадают из-за ограничения в 40 записей',()=>{
 run('for(let i=0;i<45;i++)G.procs.push({id:"civil_"+i,title:"Строительство объекта "+i,owner:G.player,start:G.date,progress:5});Game.apply({front:[]},"w","2022-03-03",[])');
 assert.equal(run('G.procs.length'),46);assert(run('Game.procText().includes("civil_0")'));
});
await test('Завершённый экономический процесс сохраняется в памяти ИИ и после импорта',()=>{
 run('G.procs.push({id:"tax_reform",title:"Налоговая реформа",owner:G.player,start:G.date,progress:10});Game.apply({front:[],processes:[{id:"tax_reform",status:"done",progress:100,note:"Снижена нагрузка на малый бизнес"}]},"w","2022-03-03",[])');
 assert(!run('G.procs.some(p=>p.id==="tax_reform")'));assert(run('Game.turnPrompt("m").p.includes("Снижена нагрузка на малый бизнес")'));
 run('Store.importText(JSON.stringify(G))');assert.equal(run('G.procHistory[0].title'),'Налоговая реформа');
});
await test('Внутренние произвольные id заменяются точными названиями, старые чаты очищаются',()=>{
 run('G.procs.push({id:"econ_import_v2",title:"Импортозамещение электроники",owner:G.player,start:G.date});G.threads.adv.msgs.push({from:"ADV",date:G.date,text:"Прогресс econ_import_v2 и p_tech_combat."});TurnFlow.reconcile()');
 const text=run('G.threads.adv.msgs.at(-1).text');assert(text.includes('Импортозамещение электроники'));assert(!/econ_import_v2|p_tech_combat/.test(text));
});
await test('Газета сохраняет экономическую часть смешанной новости без списка городов',()=>{
 const text=run('WarReport.text("Херсон, Мариуполь и Харьков взяты. Инфляция снизилась благодаря изменению налогов.","RUS",G.date,{})');
 assert(text.includes('Инфляция снизилась'));assert(!/Херсон|Мариуполь|Харьков/.test(text));assert(!text.includes('сохранили контроль'));
});
await test('Нормальная сложность ускоряет внедрение одинаково у обеих сторон; сложная сохраняет темп',()=>{
 run('Military.order("Внедрять боевой опыт и обучать армию", "RUS", G.date);Military.order("Внедрять боевой опыт и обучать армию", "UKR", G.date)');
 const normal=run('Military.profile("RUS","2022-03-24").values.adaptation');
 assert.equal(normal,run('Military.profile("UKR","2022-03-24").values.adaptation'));
 run('G.diff="hard"');const hard=run('Military.profile("RUS","2022-03-24").values.adaptation');assert(normal>hard+3);
});
await test('Поздняя операция месячного хода получает время всего периода, а не 14 дней',()=>{
 const move=run('(()=>{let budget;const capture=Front.capture;Front.capture=function(t,by,size,o){budget=this._stepDays;return capture.call(this,t,by,size,o)};try{Strategy.prepare([{k:"act",t:"Наступать на Мелитополь"}],START_DATE);Front.applyTurn({front:[{date:"2022-03-24",place:"Мелитополь",by:"RUS",from:"Крым"}]},"2022-03-24",[]);return budget;}finally{Front.capture=capture;}})()');
 assert.equal(move,28);
});
await test('Сбой после изменения карты полностью откатывает ход, дату и программы',async()=>{
 const before=run('JSON.stringify(G)');c.AI={call:async()=>({model:'mock',data:{front:[]}})};
 run('Game._apply=Game.apply;Game.apply=function(...args){this._apply(...args);throw Error("commit failure")}');
 try{await assert.rejects(run('Game.runTurn("m")'),/commit failure/);}finally{run('Game.apply=Game._apply;delete Game._apply');}
 assert.equal(run('JSON.stringify(G)'),before);assert.equal(run('TurnFlow.running'),false);
});
console.log(passed+' gameplay tests passed');
})().catch(e=>{console.error(e);process.exitCode=1;});
