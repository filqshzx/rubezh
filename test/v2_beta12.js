// 2.0 beta 12: разбор четвёртого прогона сценариев (2.0 beta 11, ход в два
// шага). Шесть ходов из 31 упали на «User location is not supported» — это
// маршрут VPN, а не игра: запрос повторяется, прогон повторяет ход и не ставит
// ❌ за сбой связи. «Удвоить финансирование программы…» не создаёт вторую
// программу, а утверждает ждущую. Ответ «сколько осталось ракет» берёт запас
// на конец периода, а не на начало.
const assert=require('node:assert/strict'),fs=require('fs'),path=require('path');const {c,run}=require('./harness')();let passed=0;
c.CORPUS_ORDERS=[];c.CORPUS_SCENARIOS=[];run(fs.readFileSync(path.join(__dirname,'../src/corpus.js'),'utf8'));
const fresh=()=>run('Game.newGame("RUS","normal");G.planFirst=false;Front.ensure();Front.terr();TurnFlow.twoStep=false');
async function test(name,fn){fresh();await fn();console.log('PASS',name);passed++;}
const J=s=>JSON.parse(run(`JSON.stringify(${s})`)),L=x=>JSON.parse(JSON.stringify(x));
run(`globalThis.order=(text,extra={})=>({k:'act',t:text,decision:{v:1,source:text,mode:'execute',kind:'military_production',goal:text,actors:['RUS'],conditions:[],prerequisites:[],operation:'start',next:'',...extra}});
globalThis.dronePlan=(title,n=1)=>({n,title,goal:'Серийный выпуск ударных дронов',steps:[{title:'Подготовка линий',days:30,cost:.2,effects:[]},{title:'Серия',days:60,cost:.3,effects:[{channel:'logistics',strength:.5,reason:'Больше дронов на фронте'}]}]});
globalThis.week=(drafts,data)=>{G.drafts=drafts;return Game.apply(data,'w',D.add(G.date,7),G.drafts.slice());};`);
const launch=()=>run(`week([order('Запустить программу массового производства ударных дронов-камикадзе')],{project_plans:[dronePlan('Программа развертывания массового производства дронов-камикадзе')]}),G.worldSim.projects.length`);
// 2.0 beta 15: an executed production order starts its program at once; a
// staff proposal now comes from an order the player only asked to think through.
const propose=()=>run(`week([order('Подготовить программу массового производства ударных дронов-камикадзе',{mode:'plan'})],{project_plans:[dronePlan('Программа развертывания массового производства дронов-камикадзе')]}),G.worldSim.projects.length`);
(async()=>{
const warn=console.warn;console.warn=()=>{};
await test('«Удвоить финансирование программы…»: ждущая программа утверждается, вторая не создаётся',async()=>{
 assert.equal(propose(),1);assert.deepEqual(J('[G.worldSim.projects[0].status,!!G.worldSim.projects[0].proposal]'),['waiting',true]);
 const iss=J(`week([order('Удвоить финансирование программы производства дронов-камикадзе')],{project_plans:[dronePlan('Масштабирование производства барражирующих боеприпасов')]})`);
 const ps=J('G.worldSim.projects.map(p=>({title:p.title,status:p.status,spent:p.spent,approved:!!p.steps[0].approved}))');
 assert.equal(ps.length,1,JSON.stringify(ps));assert.equal(ps[0].title,'Программа развертывания массового производства дронов-камикадзе');
 assert.equal(ps[0].status,'active');assert.equal(ps[0].approved,true);assert(ps[0].spent>0,'утверждённая программа тратит бюджет с начала периода');
 const r=iss.results.find(r=>r.n===1);assert.match(r.details||'',/Программа «Программа развертывания массового производства дронов-камикадзе»: запуск утверждён этим распоряжением/);
 assert(iss.events.some(e=>e.title==='Программа: Программа развертывания массового производства дронов-камикадзе'&&/Запуск утверждён распоряжением «Удвоить финансирование/.test(e.text)),JSON.stringify(iss.events.map(e=>e.title)));
 assert(!iss.events.some(e=>/Масштабирование/.test(e.title)));
 assert((iss.journal||[]).some(j=>j.kind==='project'&&/не создана: продолжается «Программа развертывания/.test(j.applied)),JSON.stringify(iss.journal));
 assert(!(iss.debrief?.questions||[]).some(q=>/Программа развертывания/.test(q.text)),'вопрос об утверждении снят');
});
await test('Удар по заводу дронов, вопрос о программе и чужие слова не утверждают программу',async()=>{
 propose();
 run(`week([order('Нанести удар по заводу дронов-камикадзе в Киеве',{kind:'strike'})],{})`);
 run(`week([order('Как продвигается программа производства дронов-камикадзе?',{mode:'question'})],{})`);
 run(`week([order('Ускорить производство снарядов для артиллерии')],{})`);
 assert.deepEqual(J('G.worldSim.projects.map(p=>p.status)'),['waiting']);
});
await test('План-двойник по названию не создаётся; другая программа создаётся',async()=>{
 launch();
 run(`week([order('Развивать оборонную промышленность',{kind:'industry'})],{project_plans:[dronePlan('Расширение выпуска дронов-камикадзе')]})`);
 assert.equal(J('G.worldSim.projects.length'),1);
 run(`week([order('Наладить выпуск артиллерийских снарядов')],{project_plans:[dronePlan('Программа выпуска артиллерийских снарядов')]})`);
 assert.deepEqual(J('G.worldSim.projects.map(p=>p.title)'),['Программа развертывания массового производства дронов-камикадзе','Программа выпуска артиллерийских снарядов']);
});
await test('Отмена программы по названию отменяет ждущее предложение и действующую программу',async()=>{
 propose();
 run(`week([order('Отменить программу производства дронов-камикадзе',{operation:'cancel'})],{})`);
 assert.deepEqual(J('G.worldSim.projects.map(p=>p.status)'),['cancelled']);
 fresh();launch();assert.deepEqual(J('G.worldSim.projects.map(p=>p.status)'),['active']);
 run(`week([order('Отменить программу производства дронов-камикадзе',{operation:'cancel'})],{})`);
 assert.deepEqual(J('G.worldSim.projects.map(p=>p.status)'),['cancelled']);
});
await test('Лист итогов: запас ударных средств на конец периода и без ударов',async()=>{
 const iss=run(`globalThis.q=week([order('Сколько у нас осталось крылатых ракет?',{mode:'question',kind:'recon'})],{}),Narrator.sheet(q)`);
 const left=J('Math.round(Strategy.side(G.player).stock)'),made=J('Math.round(q.resourceChanges.find(x=>x.tag===G.player).produced)');
 assert(made>0,'за неделю запас пополнился');
 assert.match(iss,new RegExp(`Ударный боезапас на конец периода: в резерве ${left} ед\\. \\(за период израсходовано 0 ед\\., пополнено производством ${made} ед\\.`),iss);
 assert.match(iss,/О запасе ракет и ударных средств — только это число/);
});
await test('«В резерве остаётся 290 ракет» при 311 на конец периода — число движка на месте старого',async()=>{
 run('Strategy.side(G.player,G.date);Strategy.ensure().sides[G.player].stock=311;Strategy.ensure().sides[G.player].spent=52');
 const iss=J(`(()=>{const iss={results:[{n:1,text:'В оперативном резерве остаётся 290 крылатых ракет. У противника осталось около 50 ракет. В резерве остаются 120 единиц бронетехники.'},{n:2,text:'Израсходовано 48 крылатых ракет, в резерве остается 311 единиц.'}]};TurnFlow.stockClaims(iss);return iss;})()`);
 assert.equal(iss.results[0].text,'В оперативном резерве остаётся 311 крылатых ракет. У противника осталось около 50 ракет. В резерве остаются 120 единиц бронетехники.');
 assert.match(iss.results[0].reportedText,/290/);assert.doesNotMatch(iss.results[0].text,/Поправка движка/);
 assert.equal(iss.results[1].text,'Израсходовано 48 крылатых ракет, в резерве остается 311 единиц.');
 assert((iss.journal||[]).some(j=>j.kind==='stock'&&j.n===1&&/в резерве 311 ед\./.test(j.applied)),JSON.stringify(iss.journal));
});
// Scenario runner: a refused connection is retried and never becomes ❌.
const regionMsg='Сервис ИИ отклонил регион подключения (User location is not supported). Это не ошибка лимита. Проверьте VPN/прокси, через который подключается CLIProxyAPI, затем повторите ход.';
const ai=(fail)=>{const calls={main:0,judge:0,judged:[]};c.AI={hasKey:()=>true,call:async(k,p)=>{const sys=String(p.system||'');
  if(/многоходовой сценарий/.test(sys)){calls.judge++;const ids=[...String(p.prompt).matchAll(/"id":"([^"]+\/[^"]+)"/g)].map(m=>m[1]);calls.judged.push(...ids);calls.last=String(p.prompt);return {data:{scenario:{verdict:'ok',score:9,problems:[],note:'дуга цела'},verdicts:ids.map(id=>({id,verdict:'ok',score:9,problems:[],note:'проверено'}))}};}
  if(/интерпретатор/.test(sys))return {data:{orders:[]}};if(/рассказчик|Narrator|летопис|редактор газеты|арбитр условий/i.test(sys))return {data:{}};
  if(/РАЗБОР ПРИКАЗОВ/.test(sys+p.prompt)){calls.main++;if(fail(calls.main))throw Error(regionMsg);
   const drafts=J('G.drafts.filter(a=>a.k!=="ev").map(a=>a.t)');
   return {model:'mock',data:{headline:'Неделя сценария',front:[],events:[{title:'Мир следит',text:'Правительства обсуждают войну.'}],results:drafts.map((t,i)=>({n:i+1,ok:'частично',text:'Приказ принят, исполнение идёт.'}))}};}
  return {data:{}};}};return calls;};
const SC=[{id:'a',cat:'x',title:'A',expect:'e',turns:[{orders:[{text:'Доложить обстановку',expect:'e'}]},{orders:[{text:'Доложить обстановку',expect:'e'}]},{orders:[{text:'Доложить обстановку',expect:'e'}]}]},{id:'b',cat:'x',title:'B',expect:'e',turns:[{orders:[{text:'Доложить обстановку',expect:'e'}]}]}];
await test('Прогон сценариев: сбой связи — один повтор хода, без ❌; прерванный сценарий оценивается по сыгранным ходам',async()=>{
 run(`CORPUS_SCENARIOS=${JSON.stringify(SC)};Corpus.retryPause=0`);const before=run('JSON.stringify(G)');
 // One refusal: the turn is played again and rated as usual.
 let calls=ai(n=>n===2);
 const ok=L(await run('Corpus.runScenarios({})'));
 assert.equal(run('JSON.stringify(G)'),before);
 assert.deepEqual(ok.rows.map(r=>r.id+':'+r.verdict),['a/1.1:ok','a/2.1:ok','a/3.1:ok','b/1.1:ok']);
 assert.equal(ok.turns.find(t=>t.scenario==='a'&&t.turn===2).retried,true);assert.equal(J('Corpus.summary(Corpus.last).errors'),0);
 // Refusals on turn 2 (twice): turn 2 is unrated, the judge sees turn 1 only.
 calls=ai(n=>n===2||n===3);
 const bad=L(await run('Corpus.runScenarios({})'));
 assert.equal(run('JSON.stringify(G)'),before);
 assert.deepEqual(bad.rows.map(r=>r.id+':'+r.verdict),['a/1.1:ok','a/2.1:unrated','b/1.1:ok']);
 const lost=bad.rows[1];assert.equal(lost.technical,true);assert.equal(lost.score,null);assert.match(lost.problems[0],/сбоя связи с ИИ \(не ошибка игры\)/);
 const arc=bad.scenarios[0];assert.deepEqual([arc.verdict,arc.score,arc.played,arc.interrupted],['ok',9,1,true]);
 assert(!calls.judged.includes('a/2.1'),'судья не видит несыгранный ход');assert.match(calls.last,/"id":"b"/);
 const s=J('Corpus.summary(Corpus.last)');assert.deepEqual([s.errors,s.technical,s.fail,s.arcs.fail],[1,1,0,0]);
 const md=run('Corpus.markdown(Corpus.last)');assert.match(md,/из них сбоев связи с ИИ: 1 — не рассчитаны и в оценку не входят/);assert.match(md,/Сценарий прерван сбоем связи с ИИ: оценены только сыгранные ходы/);
 // A refusal on the first turn: the scenario is unrated, not ❌ 0.
 calls=ai(n=>n===1||n===2);
 const first=L(await run('Corpus.runScenarios({})'));
 assert.deepEqual(first.scenarios.map(a=>a.id+':'+a.verdict+':'+a.score),['a:unrated:null','b:ok:9']);
 // A game error is still a failure.
 run(`CORPUS_SCENARIOS=${JSON.stringify([SC[1]])}`);
 c.AI={hasKey:()=>true,call:async(k,p)=>{const sys=String(p.system||'');if(/РАЗБОР ПРИКАЗОВ/.test(sys+p.prompt))throw Error('Не определено направление изменения налогов. Ход не выполнен.');if(/многоходовой сценарий/.test(sys))return {data:{}};return {data:{}};}};
 const game=L(await run('Corpus.runScenarios({})'));assert.deepEqual(game.scenarios.map(a=>a.verdict+':'+a.score),['fail:0']);assert.equal(game.rows[0].verdict,'fail');
});
await test('Прогон приказов: сбой связи — повтор, затем «без оценки»',async()=>{
 run(`CORPUS_ORDERS=[{id:'o-1',cat:'x',text:'Доложить обстановку',expect:'e'}];Corpus.retryPause=0`);
 c.AI={hasKey:()=>true,call:async(k,p)=>{const sys=String(p.system||'');if(/РАЗБОР ПРИКАЗОВ/.test(sys+p.prompt))throw Error(regionMsg);if(/тестировщик/.test(sys))return {data:{verdicts:[]}};if(/интерпретатор/.test(sys))return {data:{orders:[]}};return {data:{}};}};
 const rep=L(await run('Corpus.run({limit:1,batch:1})'));
 assert.deepEqual(rep.rows.map(r=>r.verdict+':'+!!r.technical),['unrated:true']);assert.equal(rep.turns[0].technical,true);
 // «Прогнать нерассчитанные»: план только по приказам со сбоем.
 assert.deepEqual(rep.rows.filter(r=>r.technical).map(r=>r.id),['o-1']);
 run(`CORPUS_ORDERS=[{id:'o-1',cat:'x',text:'Доложить обстановку',expect:'e'},{id:'o-2',cat:'x',text:'Доложить о потерях',expect:'e'}]`);
 assert.deepEqual(L(run(`Corpus.plan({batch:4,ids:['o-2']})`)).orders.map(o=>o.id),['o-2']);assert.equal(L(run('Corpus.plan({batch:4})')).orders.length,2);
});
console.warn=warn;
console.log(`v2 beta 12: ${passed} tests passed`);
})().catch(e=>{console.error(e);process.exit(1);});
