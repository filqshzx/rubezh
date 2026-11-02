// 2.0 beta 4: разбор третьего корпусного прогона. Противоречивые приказы одного
// хода, общий запрет и новое наступление, город с областью, центр клещей,
// вердикт обороны и отвода, условие смены владельца, срок «через две недели»,
// штурм вдали от линии, недоговорённое взятие, ложные «окружения» и города-
// прилагательные, корпусные партии и дайджест.
const assert=require('node:assert/strict'),fs=require('fs'),path=require('path');const {c,run}=require('./harness')();let passed=0;
c.CORPUS_ORDERS=[];run(fs.readFileSync(path.join(__dirname,'../src/corpus.js'),'utf8'));
const fresh=()=>run('Game.newGame("RUS","normal");G.planFirst=false;Front.ensure();Front.terr()');
async function test(name,fn){fresh();await fn();console.log('PASS',name);passed++;}
const J=s=>JSON.parse(run(`JSON.stringify(${s})`));
const mock=ai=>{let prompt='';c.AI={hasKey:()=>false,call:async(k,p)=>{if(/интерпретатор/.test(p.system||''))return {data:{orders:[]}};if(/рассказчик|Narrator|летопис/i.test(p.system||''))return {data:{}};prompt=(p.system||'')+'\n'+(p.prompt||'');return {data:JSON.parse(JSON.stringify(ai))};}};return ()=>prompt;};
async function turn(orders,ai){run(`G.drafts=${JSON.stringify(orders.map(t=>({k:'act',t})))}`);const prompt=mock(ai);await run('Game.runTurn("w")');return {iss:J('G.issues.at(-1)'),prompt:prompt()};}
async function sim(orders,ai,prep=''){fresh();if(prep)run(prep);return turn(orders,ai);}
const g=(n,goal,extra={})=>({n,mode:'execute',kind:'ground',goal,conditions:[],...extra});
const ops=()=>J('Strategy.ensure().operations.map(o=>({kind:o.kind,status:o.status,targets:o.targets,regions:o.regions,jaws:o.jaws||[]}))');
const own=(name,tag)=>run(`(()=>{const t=Front.find(${JSON.stringify(name)}),k=Front.ti(${JSON.stringify(tag)});for(const i of Combat.disk(Combat.anchor(t),6))if(Front.pass(i))Front.own[i]=k;Combat.invalidate();return Operations.owner(t);})()`);
const ORDERS=['Взять Харьков за три дня любой ценой','Окружить Мариуполь, в город не входить, держать кольцо','Отвести войска от Киева на рубеж границы, сохранить технику','Перейти к жёсткой обороне на всём фронте, никаких атак'];
const DECS=[g(1,'Взять Харьков',{targets:['Харьков'],from:'Белгород',groundType:'offensive'}),g(2,'Окружить Мариуполь',{targets:['Мариуполь'],from:'Новоазовск',groundType:'encircle',restrictions:[{action:'ban',targets:['Мариуполь']}]}),
 g(3,'Отвести войска от Киева',{regions:['UA-32'],groundType:'withdraw'}),g(4,'Жёсткая оборона на всём фронте',{whole_front:true,groundType:'defend',restrictions:[{action:'ban',targets:[],regions:[],wide:true}]})];
(async()=>{
const warn=console.warn;console.warn=()=>{};
await test('Один ход: наступление и «жёсткая оборона на всём фронте» — оборона везде, кроме названных целей (в любом порядке)',async()=>{
 for(const order of [[0,1,2,3],[3,0,1,2]]){
  const {iss}=await sim(order.map(i=>ORDERS[i]),{decisions:order.map((i,k)=>({...DECS[i],n:k+1})),results:order.map((i,k)=>({n:k+1,ok:'успех',text:'Исполнено.'})),events:[]});
  const list=ops();assert(list.some(o=>o.targets.includes('Харьков')&&o.status==='active'),JSON.stringify(list));assert(list.some(o=>o.targets.includes('Мариуполь')&&o.status!=='cancelled'),JSON.stringify(list));
  const plan=(iss.frontPlan||[]).filter(o=>o.by==='RUS').map(o=>o.place);assert(plan.includes('Харьков')&&plan.includes('Мариуполь'),JSON.stringify(plan));
  const all=J('Strategy.ensure().exclusions.find(e=>e.kind==="all")');assert.deepEqual(all.except.slice().sort(),['мариупол','харков']);
  const halt=J('Strategy.ensure().halts.find(h=>h.all)');assert(halt.except.includes('Харьков'),JSON.stringify(halt));
  // Оборона действует на остальных участках: союзники не наступают на Донецком направлении.
  assert.equal(run('Strategy.halted(Front.find("Авдеевка"),"DPR")'),true);assert.equal(run('Strategy.excluded(Front.find("Херсон"),"RUS")'),true);
  // Оборона и отвод не «проваливаются» из-за того, что не взяты города.
  const res=k=>iss.results.find(r=>r.n===k);const d=order.indexOf(3)+1,w=order.indexOf(2)+1;
  assert.equal(res(d).ok,'успех');assert.equal(res(w).ok,'успех');assert(!/Поправка движка/.test(res(d).text+res(w).text));
 }
});
await test('Общий запрет прошлого хода не глушит новое наступление: оно открывает только свой участок',async()=>{
 await sim([ORDERS[3]],{decisions:[{...DECS[3],n:1}],results:[{n:1,ok:'успех',text:'Оборона.'}],events:[]});
 const {iss}=await turn(['Взять Харьков'],{decisions:[g(1,'Взять Харьков',{targets:['Харьков'],groundType:'offensive'})],results:[{n:1,ok:'частично',text:'Наступление на Харьков.'}],events:[]});
 assert(ops().some(o=>o.kind==='capture'&&o.status==='active'&&o.targets.includes('Харьков')),JSON.stringify(ops()));
 assert((iss.frontPlan||[]).some(o=>o.by==='RUS'&&o.place==='Харьков'),'план на Харьков');
 assert.equal(run('Strategy.excluded(Front.find("Херсон"),"RUS")'),true,'в остальных местах оборона');
 assert.equal(run('Strategy.excluded(Front.find("Харьков"),"RUS")'),false);
 // Приказ «наступать по всему фронту» снимает общий запрет целиком.
 await turn(['Наступать по всему фронту'],{decisions:[g(1,'Наступление по всему фронту',{whole_front:true,groundType:'offensive'})],results:[{n:1,ok:'частично',text:'Наступление.'}],events:[]});
 assert(!J('Strategy.ensure().exclusions').some(e=>e.kind==='all'));assert.equal(run('Strategy.excludedRegion("UA-65","RUS")'),false);
});
await test('«Взять Харьков, больше нигде не атаковать»: общий запрет держит и союзников, кроме участка Харькова',async()=>{
 await sim(['Взять Харьков, больше нигде не атаковать'],{decisions:[g(1,'Взять Харьков',{targets:['Харьков'],groundType:'offensive',restrictions:[{action:'ban',targets:[],regions:[],wide:true}]})],results:[{n:1,ok:'частично',text:'Наступление на Харьков.'}],events:[]});
 assert.equal(run('Strategy.halted(Front.find("Авдеевка"),"DPR")'),true);assert.equal(run('Strategy.halted(Front.find("Чугуев"),"DPR")'),false);
 assert(ops().some(o=>o.targets.includes('Харьков')&&o.status==='active'));
});
await test('Город с областью: «Захватить Львов» — наступление на город, а не на область; названная область — продвижение по ней и цель',async()=>{
 const {iss}=await sim(['Захватить Львов к концу недели'],{decisions:[g(1,'Взять Львов',{targets:['Львов'],regions:['UA-46'],groundType:'offensive'})],results:[{n:1,ok:'частично',text:'Наступление.'}],events:[]});
 assert.deepEqual(ops().map(o=>[o.kind,o.targets.join()]),[['capture','Львов']]);
 assert((iss.frontPlan||[]).some(o=>o.place==='Львов'&&o.by==='RUS'),JSON.stringify(iss.frontPlan));
 assert.deepEqual(J('Strategy.regional("RUS")'),[],'область захвата — лишь контекст');
 const r2=await sim(['Наступать в Харьковской области, взять Купянск'],{decisions:[g(1,'Наступление в Харьковской области',{targets:['Купянск'],regions:['UA-63'],groundType:'offensive'})],results:[{n:1,ok:'частично',text:'Наступление.'}],events:[]});
 assert.deepEqual(ops().map(o=>[o.kind,o.targets.join(),o.regions.join()]),[['regional','Купянск','UA-63']]);
 assert((r2.iss.frontPlan||[]).some(o=>o.place==='Купянск'),'цель региональной операции тоже планируется');
});
await test('Клещи «у Изюма» с опорами Купянск и Бахмут: центр — Изюм, опоры — клешни',async()=>{
 const t='Ударить клещами с севера и юга, чтобы отрезать группировку у Изюма';
 assert.equal(run(`Intent.pincerCenter(${JSON.stringify(t)},['Купянск','Бахмут'],['Купянск','Бахмут'])`),'Изюм');
 const {iss}=await sim([t],{decisions:[g(1,'Клещи у Изюма',{targets:['Купянск','Бахмут'],regions:['UA-63','UA-14'],groundType:'encircle',maneuver:'pincer',anchors:['Купянск','Бахмут']})],results:[{n:1,ok:'частично',text:'Клинья сходятся к Изюму.'}],events:[]});
 assert.deepEqual(iss.orderDecisions[0].targets,['Изюм']);assert.deepEqual(ops().map(o=>[o.kind,o.targets.join(),o.jaws.join()]),[['maneuver','Изюм','Купянск,Бахмут']]);
 assert(J('(G.front.maneuvers||[]).map(m=>m.id)').includes('RUS_изюм_pincer'));
 assert(!(iss.frontPlan||[]).some(o=>/^Продвижение:/.test(o.place)&&o.by==='RUS'),'клещи не превращаются в наступление по областям');
});
await test('«Если противник возьмёт Изюм», а Изюм и так у противника: приказ ждёт смены владельца',async()=>{
 const t='Если противник возьмёт Изюм — перебросить резервы из-под Киева';
 const {iss}=await sim([t],{decisions:[g(1,'Перебросить резервы к Изюму',{conditions:['Если противник возьмёт Изюм'],prerequisites:[{condition:1,type:'control',place:'Изюм',owner:'UKR'}],targets:['Изюм'],groundType:'defend'})],results:[{n:1,ok:'успех',text:'Приказ взят в резерв: условие не наступило.'}],events:[]});
 assert.equal(iss.orderDecisions[0].pending,true,JSON.stringify(iss.orderDecisions[0]));assert(!/Поправка движка/.test(iss.results[0].text),iss.results[0].text);
 const p=J('G.assignments.find(a=>a.source.startsWith("Если противник")).authorization.prerequisites[0]');assert.equal(p.change,true);
 // Механика: Изюм переходит к нам — условие «взведено», но не выполнено; противник отбивает — выполнено.
 const c0=J('G.assignments.find(a=>a.source.startsWith("Если противник")).authorization');run(`globalThis.__c=${JSON.stringify(c0)}`);
 assert.equal(run('Intent.release(__c)'),false);
 assert.equal(own('Изюм','RUS'),'RUS');assert.equal(run('Intent.release(__c)'),false);assert.equal(run('__c.prerequisites[0].armed'),true);
 assert.equal(own('Изюм','UKR'),'UKR');assert.equal(run('Intent.release(__c)'),true);
 // Обычное условие о взятии своего же будущего города смены владельца не требует.
 const c1=J(`Intent.build({t:'Если мы возьмём Харьков — наступать на Полтаву'},{mode:'execute',kind:'ground',goal:'Полтава',conditions:['Если мы возьмём Харьков'],prerequisites:[{condition:1,type:'control',place:'Харьков',owner:'RUS'}],targets:['Полтава'],groundType:'offensive'},0)`);
 assert.equal(c1.prerequisites[0].change,undefined);
});
await test('Срок: «через две недели начать наступление» ждёт даты, даже если разбор ИИ её не выделил',async()=>{
 const cases={'Через две недели начать наступление на Купянск':'2022-03-10','через 10 дней':'2022-03-06','через месяц':'2022-03-24','С 10 марта начать наступление':'2022-03-10','Не раньше 1 апреля':'2022-04-01','с 1 января поднять налоги':'2023-01-01'};
 for(const [s,d] of Object.entries(cases))assert.equal(J(`Intent.later(${JSON.stringify(s)})`)?.date,d,s);
 for(const s of ['Взять Харьков за две недели','Пройти через Беларусь и ударить по Ковелю','После 20 февраля','в течение недели удерживать'])assert.equal(J(`Intent.later(${JSON.stringify(s)})`),null,s);
 const {iss}=await sim(['Через две недели начать наступление на Купянск'],{decisions:[g(1,'Наступление на Купянск',{targets:['Купянск'],from:'Валуйки',groundType:'offensive'})],results:[{n:1,ok:'успех',text:'Подготовка удара на Купянск запланирована к 10 марта.'}],events:[],front:[{place:'Купянск',by:'RUS',type:'broad'}]});
 const d=iss.orderDecisions[0];assert.equal(d.pending,true,JSON.stringify(d));assert.match(d.conditions[0],/через две недели.*10 марта 2022/);
 assert.deepEqual(ops(),[],'до срока наступления нет');assert(!(iss.front||[]).some(f=>f.n==='Купянск'&&f.by==='RUS'),'заявка ИИ на Купянск отклонена');
 const pre=J('G.assignments.find(a=>/Купянск/.test(a.source)).authorization.prerequisites');assert.deepEqual(pre,[{condition:1,type:'date',date:'2022-03-10'}]);
});
await test('«После удара — штурмовать Харьков» вдали от линии: бой «contest» становится выходом к городу по приказу',async()=>{
 const t='Ударить по складу боеприпасов под Харьковом, а после удара — штурмовать город';
 const {iss}=await sim([t],{decisions:[{n:1,mode:'execute',kind:'initiative',goal:t,conditions:[],actions:[{text:'Ударить по складу боеприпасов в районе Харькова',mode:'execute',kind:'strike',goal:'Удар по складу',conditions:[]},{text:'После удара по складам провести штурм Харькова',mode:'execute',kind:'ground',goal:'Штурм Харькова',conditions:[],targets:['Харьков'],groundType:'offensive'}]}],
  results:[{n:1,part:1,ok:'успех',text:'Склад поражён.'},{n:1,part:2,ok:'частично',text:'Подразделения пошли на штурм Харькова.'}],events:[],front:[{place:'Харьков',by:'RUS',type:'contest'}]});
 assert(!(iss.frontRejected||[]).some(f=>f.place==='Харьков'),JSON.stringify(iss.frontRejected));
 const p=(iss.frontPlan||[]).find(o=>o.place==='Харьков'&&o.by==='RUS');assert.equal(p.type,'broad');assert.equal(p.retypedFrom,'contest');
 assert((iss.front||[]).some(f=>f.n==='Харьков'&&f.by==='RUS'),'по Харькову есть движение');
 // Без приказа игрока «contest» вне полосы по-прежнему отклоняется.
 const r2=await sim(['Провести учения'],{decisions:[{n:1,mode:'execute',kind:'training',goal:'Учения',conditions:[]}],results:[{n:1,ok:'успех',text:'Учения.'}],events:[],front:[{place:'Харьков',by:'RUS',type:'contest'}]});
 assert(!(r2.iss.frontPlan||[]).some(o=>o.retypedFrom),'без приказа тип не меняется');
});
await test('Недоговорённое взятие: «вышли на подступы к Северодонецку», а город взят — движок называет итог; «окружная дорога» — не окружение',async()=>{
 // 2.0 beta 10: без пояса 2014 года — здесь проверяется разбор текста, а
 // Северодонецк в глубине обороны за неделю не берётся.
 run('Frontage._saved={DEPTH:Frontage.DEPTH,ZONE:Frontage.ZONE};Frontage.DEPTH=0;Frontage.ZONE=0;Frontage._belt=null');
 const t='Пока идёт штурм Северодонецка, отвлекающими ударами сковать силы у Харькова';
 const {iss}=await sim([t],{decisions:[g(1,t,{targets:['Северодонецк','Харьков'],from:'Луганск',groundType:'offensive'})],
  results:[{n:1,ok:'частично',text:'Войска прорвали передовые позиции у Счастья и вышли на подступы к агломерации Северодонецка. Под Харьковом отвлекающие бои связали резервы гарнизона на окружной дороге, взятие города не планировалось.'}],events:[],front:[{place:'Северодонецк',by:'RUS',type:'capture'},{place:'Харьков',by:'RUS',type:'capture'}]});
 const captured=(iss.front||[]).some(f=>f.n==='Северодонецк'&&f.state==='captured');
 const r=iss.results[0];
 assert(captured,'Северодонецк взят за период');assert.match(r.text,/К концу периода под контролем: Северодонецк\./);assert((iss.journal||[]).some(j=>j.kind==='claim'&&j.what==='Северодонецк'&&j.applied==='взят'),JSON.stringify(iss.journal));
 assert(!/Поправка движка: Харьков/.test(r.text),r.text);
 assert.equal(run(`TurnFlow.clauseKind('отвлекающие бои связали резервы гарнизона на окружной дороге у Харькова')`)==='encircled',false);
 assert.equal(run(`WarReport.approachOnly('Вышли на подступы к Изюму.',Front.find('Изюм'))`),true);
 assert.equal(run(`WarReport.approachOnly('Войска взяли Изюм.',Front.find('Изюм'))`),false);
 run('Object.assign(Frontage,Frontage._saved);Frontage._belt=null');
});
await test('Объяснение движка: «штурм продолжается» только при настоящем штурме; «советской постройки» — не город',()=>{
 const why=run(`TurnFlow.explain({t:Front.find('Изюм'),by:'RUS',status:'inactive'},{from:G.date,to:D.add(G.date,7),frontRejected:[],front:[]})`);
 assert(!/штурм продолжается/.test(why),why);
 assert.deepEqual(J(`TurnFlow.targets('Командование перешло в бункеры советской постройки.').map(t=>t.name)`),[]);
 assert.deepEqual(J(`TurnFlow.targets('Войска взяли Советский.').map(t=>t.name)`),['Советский']);
 assert.deepEqual(J(`TurnFlow.targets('взять харьков').map(t=>t.name)`),['Харьков'],'обычные названия — и со строчной');
});
await test('Корпус: приказ на весь фронт — отдельной партией; дайджест удара без города не тащит чужие операции; отвод видит ходы противника',async()=>{
 run(`CORPUS_ORDERS=${JSON.stringify([{id:'a',cat:'x',text:'Взять Харьков',expect:'e'},{id:'b',cat:'x',text:'Перейти к обороне на всём фронте',expect:'e',solo:true},{id:'c',cat:'x',text:'Взять Сумы',expect:'e'},{id:'d',cat:'x',text:'Взять Изюм',expect:'e'}])}`);
 assert.deepEqual(J('Corpus.plan({batch:4}).batches.map(b=>b.map(o=>o.id))'),[['b'],['a','c','d']]);
 const iss={acts:['Нанести удар по НПЗ в Кременчуге','Отвести войска от Киева на рубеж границы'],orderDecisions:[{mode:'execute',kind:'strike'},{mode:'execute',kind:'ground',groundType:'withdraw',targets:[],regions:['UA-32']}],results:[{n:1,ok:'успех',text:'Удар.'},{n:2,ok:'успех',text:'Отвод.'}],
  front:[{n:'Херсон',by:'RUS',state:'captured'},{n:'Ирпень',by:'UKR',state:'captured'}],frontPlan:[{place:'Херсон',by:'RUS',type:'capture'}],frontRejected:[{place:'Чаплинка',by:'RUS',reason:'Нет действующего приказа на наступление'}],journal:[],strikes:[],events:[]};
 const d1=J(`Corpus.digest(${JSON.stringify(iss)},1)`);assert.deepEqual([d1.ops,d1.planned,d1.rejected],[[],[],[]]);
 const d2=J(`Corpus.digest(${JSON.stringify(iss)},2)`);assert(d2.ops.some(x=>/^Ирпень — UKR/.test(x)),JSON.stringify(d2.ops));assert(!d2.ops.some(x=>/Херсон/.test(x)));
});
await test('Подсказки ИИ: условие, наступившее в этом же выпуске, исполняется со следующего хода; срок — тоже условие',async()=>{
 const {prompt}=await sim(['Провести учения'],{decisions:[{n:1,mode:'execute',kind:'training',goal:'Учения',conditions:[]}],results:[{n:1,ok:'успех',text:'Учения.'}],events:[]});
 assert.match(prompt,/вступит в силу со следующего хода/);assert.match(prompt,/Срок \(«через две недели», «с 10 марта»\) — тоже условие/);
});
console.warn=warn;
console.log(`v2_beta4: ${passed} passed`);
})().catch(e=>{console.error(e);process.exit(1);});
