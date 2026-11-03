// 2.0 beta 14: разбор шестого прогона сценариев (2.0 beta 13). Свежие взятия
// держались, и штаб ВСУ пошёл в Крым: Армянск пал в 9 сценариях из 12, затем
// Красноперекопск, Первомайское и Джанкой. Обороняющаяся сторона возвращает
// только то, что держала в начале партии. Приказ, ждавший «Херсон взят», после
// взятия Херсона сохранял доклад «Херсон не взят» (control-01) — теперь доклад
// даёт движок. Исходный пункт берётся по названию, если координаты ИИ указывают
// на чужой город; «группировка «Днепр»» и «вышли к Днепру» — не город Днепр.
const assert=require('node:assert/strict');const {c,run}=require('./harness')();let passed=0;
c.CORPUS_ORDERS=[];c.CORPUS_SCENARIOS=[];run(require('fs').readFileSync(require('path').join(__dirname,'../src/corpus.js'),'utf8'));
const fresh=(side='RUS')=>run(`Game.newGame(${JSON.stringify(side)},"normal");G.planFirst=false;Front.ensure();Front.terr();TurnFlow.twoStep=false`);
async function test(name,fn){fresh();await fn();console.log('PASS',name);passed++;}
const J=s=>JSON.parse(run(`JSON.stringify(${s})`));
const plansUKR=()=>J(`(()=>{const keep=EnemyAI.intent;EnemyAI.intent=function(t,d){return t==='UKR'?'counter':keep.call(EnemyAI,t,d);};try{for(const k in EnemyAI._memo||{})delete EnemyAI._memo[k];return EnemyAI.plans(D.add(G.date,7),7).filter(o=>o.by==='UKR').map(o=>o.place);}finally{EnemyAI.intent=keep;}})()`);
const verify=(o)=>J(`(()=>{const iss=Object.assign({n:3,from:D.add(G.date,-7),to:G.date,front:[],frontBefore:[],terr:[],events:[],journal:[],results:[],acts:[]},${JSON.stringify(o)});TurnFlow.verify(iss);return iss;})()`);
const order='Когда Херсон будет взят, наступать на Николаев',stale='Поручение остаётся в ожидании: Херсон не взят, в городе продолжаются штурмовые действия. Наступление на Николаев не начиналось.';
const waiting=(prereq,report=stale)=>run(`G.assignments=[{id:'assignment_1_1',source:${JSON.stringify(order)},mode:'execute',kind:'ground',goal:${JSON.stringify(order)},conditions:['Херсон взят'],status:'pending',report:${JSON.stringify(report)},history:[],facts:[],created:G.date,date:G.date,
 authorization:{mode:'execute',kind:'ground',source:${JSON.stringify(order)},goal:'Наступление на Николаев',targets:['Николаев'],groundType:'offensive',conditions:['Херсон взят'],prerequisites:[${JSON.stringify(prereq)}]}}]`);
const takeKherson=()=>J(`(()=>{let r;for(let i=0;i<12;i++){r=Front.capture(Front.find("Херсон"),"RUS",null,{});if(r?.state?.status==="captured")break;}return Operations.owner(Front.find("Херсон"));})()`);
(async()=>{
const warn=console.warn;console.warn=()=>{};
await test('Обороняющаяся сторона не переходит довоенную линию: Крым, районы Донбасса с 2014 года, Россия',async()=>{
 assert.deepEqual(J(`['Армянск','Красноперекопск','Джанкой','Горловка','Донецк','Луганск','Белгород','Херсон','Харьков','Волноваха','Счастье'].map(n=>Frontage.homeTest('UKR')(Combat.anchor(Front.find(n))))`),
  [false,false,false,false,false,false,false,true,true,true,true]);
 assert.match(J('Frontage.HOME'),/довоенную линию/);
 // Армянск: the target itself lies behind the line.
 assert.equal(J(`(()=>{const r=Front.capture(Front.find('Армянск'),'UKR',1,{type:'capture',operation:'counteroffensive'});return r?'taken':Front.lastReject;})()`),J('Frontage.HOME'));
 assert.equal(J(`Operations.owner(Front.find('Армянск'))`),'RUS');
 // Its own ground is still fair game: Каланчак, taken 40 days ago, is retaken; Крым stays.
 const k=J(`(()=>{const F=Front,t=Front.find('Каланчак'),a=Combat.anchor(t),k=F.ti('RUS');for(const i of Combat.disk(a,14))if(F.pass(i)&&G.front.tags[F.own[i]]==='UKR')F.own[i]=k;Combat.invalidate();
  G.front.caps=[{n:t.name,by:'RUS',date:D.add(G.date,-40),lon:t.lon,lat:t.lat,type:'capture',state:'captured',changed:10}];const r=Front.capture(t,'UKR',1,{type:'broad',operation:'counteroffensive',width_km:60});
  let n=0;for(let i=0;i<F.own.length;i++)if(F.reg[i]>=0&&['UA-43','UA-40'].includes(F.F.regs[F.reg[i]])&&G.front.tags[F.own[i]]==='UKR')n++;return {res:!!r,held:G.front.tags[F.own[a]],crimea:n};})()`);
 assert.deepEqual(k,{res:true,held:'UKR',crimea:0});
 // The player's side keeps its freedom: a player's attack from Крым is not bound.
 assert.equal(J(`Frontage.homeTest('RUS')`),null);
});
await test('Штаб ВСУ не выбирает Армянск целью контрудара (без правила выбирал бы)',async()=>{
 assert.deepEqual(plansUKR().filter(p=>/Армянск|Красноперекопск|Джанкой|Перекоп|Горловк|Донецк|Луганск/.test(p)),[]);
 run('globalThis.__home=Frontage.homeTest;Frontage.homeTest=()=>null');const free=plansUKR();run('Frontage.homeTest=__home');
 assert(free.some(p=>/Армянск/.test(p)),'без правила штаб шёл на Армянск: '+JSON.stringify(free));
});
await test('Выполненное условие: доклад движка «вступит в силу со следующего хода» вместо «Херсон не взят»',async()=>{
 waiting({condition:1,type:'control',place:'Херсон',owner:'RUS'});
 // Херсон still holds: the model's report stays.
 let iss=verify({});assert.equal(J('G.assignments[0].report'),stale);assert(!iss.journal.some(j=>j.kind==='order'));
 assert.equal(takeKherson(),'RUS');
 iss=verify({front:[{n:'Херсон',by:'RUS',state:'captured',type:'capture'}]});
 const r=J('G.assignments[0]');
 assert.equal(r.status,'pending');assert.doesNotMatch(r.report,/не взят/);
 assert.equal(r.report,'Условие «Херсон взят» выполнено к концу периода: поручение вступит в силу со следующего хода, в этом периоде оно не исполнялось.');
 assert(r.history.some(h=>h.engine&&h.text===r.report));assert(iss.assignmentChanges.some(x=>x.id===r.id&&x.text===r.report));
 assert(iss.journal.some(j=>j.kind==='order'&&j.applied==='вступит в силу со следующего хода'&&j.asked.startsWith('Поручение остаётся в ожидании')));
 // The corpus line the judge reads.
 assert.match(J(`Corpus.standing(${JSON.stringify(order)}).join(' ')`),/поручение: pending · условия: Херсон взят — Условие «Херсон взят» выполнено к концу периода/);
 // The next turn releases it, as the report says.
 const acts=J(`(()=>{const acts=[];Intent.resume(acts);return acts.map(a=>a.resumedAssignment||null);})()`);assert.deepEqual(acts,['assignment_1_1']);
 // Once more in the same state: nothing new.
 iss=verify({});assert(!iss.journal.some(j=>j.kind==='order'));
});
await test('Срок наступил к концу периода — тот же доклад; условие без проверки движком не трогается',async()=>{
 waiting({condition:1,type:'date',date:J('G.date')},'Поручение ожидает срока.');verify({});
 assert.match(J('G.assignments[0].report'),/выполнено к концу периода: поручение вступит в силу со следующего хода/);
 waiting({condition:1,type:'date',date:J('D.add(G.date,3)')},'Поручение ожидает срока.');verify({});assert.equal(J('G.assignments[0].report'),'Поручение ожидает срока.');
 // A semantic condition (the arbiter's business) is left alone.
 run(`G.assignments[0].authorization.prerequisites=[];G.assignments[0].report='Ждём реакции Запада.'`);verify({});assert.equal(J('G.assignments[0].report'),'Ждём реакции Запада.');
});
await test('Исходный пункт по названию: «из Армянска» с координатами Херсона — не «исходный пункт не у наступающей стороны»',async()=>{
 const d=J(`(()=>{TurnFlow._pending=[];const d={front:[{place:'Херсон',by:'RUS',type:'capture',from:'Армянск',from_lat:46.64,from_lon:32.61}]};TurnFlow.fixSources(d);return {o:d.front[0],notes:TurnFlow._pending.slice()};})()`);
 assert.equal(d.o.from,'Армянск');assert(Math.abs(d.o.from_lat-46.109)<.01&&Math.abs(d.o.from_lon-33.692)<.01,JSON.stringify(d.o));
 assert(!d.notes.some(n=>/исходный пункт/.test(n.reason)),JSON.stringify(d.notes));
 // A source the side really does not hold is still replaced.
 const e=J(`(()=>{TurnFlow._pending=[];const d={front:[{place:'Херсон',by:'RUS',type:'capture',from:'Николаев'}]};TurnFlow.fixSources(d);return {o:d.front[0],notes:TurnFlow._pending.slice()};})()`);
 assert.equal(e.o.from,null);assert(e.notes.some(n=>n.reason==='исходный пункт не у наступающей стороны'));
});
await test('«Группировка «Днепр»», «вышли к Днепру», «вдоль Днепра» — не город Днепр; удар по Днепру и наступление на Днепр — город',async()=>{
 const T=s=>J(`TurnFlow.targets(${JSON.stringify(s)}).map(x=>x.name)`);
 assert.deepEqual(T('Группировка «Днепр» взяла под полный контроль Херсон.'),['Херсон']);
 assert.deepEqual(T('Части «Днепра» вошли в Херсон.'),['Херсон']);
 assert(!T('Войска вышли к Днепру у Каховки.').includes('Днепр'));
 assert(!T('Части продвинулись вдоль Днепра и заняли Каховку.').includes('Днепр'));
 assert(!T('Войска вышли к устью Днепра.').includes('Днепр'));
 for(const s of ['Нанести ракетный удар по Днепру.','Наступление на Днепр продолжается.','Российские войска взяли Днепр.','Бои под Днепром.'])assert(T(s).includes('Днепр'),s);
 // The claim check: Херсон is the claim, not a city 230 km away.
 const xs=J(`TurnFlow.claimsIn('Группировка «Днепр» взяла под полный контроль Херсон.','RUS',{front:[],frontBefore:[]}).map(x=>x.t.name)`);assert(!xs.includes('Днепр'),JSON.stringify(xs));
});
await test('Поправка в отчёте показывает исходную фразу',async()=>{
 const line=J(`Corpus.noteLine({kind:'claim',what:'Днепр',reason:'Днепр: до города около 230 км — за 7 дн. не взять, войска к нему ещё не вышли.',applied:'без изменений',asked:'Группировка «Днепр» вышла к окраинам Днепра.'})`);
 assert.match(line,/^claim: Днепр — Днепр: до города около 230 км.*→ без изменений · было: «Группировка «Днепр» вышла к окраинам Днепра\.»$/);
 assert.doesNotMatch(J(`Corpus.noteLine({kind:'stat',what:'Украина',reason:'вне коридора',applied:'11',asked:'12'})`),/было/);
});
console.warn=warn;console.log(`v2 beta 14: ${passed} checks passed`);process.exit(0);
})().catch(e=>{console.error(e);process.exit(1);});
