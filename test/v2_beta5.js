// 2.0 beta 5: разбор четвёртого корпусного прогона. Исход ударов считается до
// главного вызова ИИ (прогноз и закреплённые броски), опровергнутые удары идут
// к редактору, кибератака не тратит ракеты, «но/однако» не переносит взятие,
// инфинитив не заявление, безымянное «кольцо блокады», остановка одного
// участка с продолжением другого, десант из текста, факты и правила судьи.
const assert=require('node:assert/strict'),fs=require('fs'),path=require('path');const {c,run}=require('./harness')();let passed=0;
c.CORPUS_ORDERS=[];run(fs.readFileSync(path.join(__dirname,'../src/corpus.js'),'utf8'));
const fresh=()=>run('Game.newGame("RUS","normal");G.planFirst=false;Front.ensure();Front.terr()');
async function test(name,fn){fresh();await fn();console.log('PASS',name);passed++;}
const J=s=>JSON.parse(run(`JSON.stringify(${s})`));
// The mock answers the main call with `ai`, the editor with `editor(item)`.
const mock=(ai,editor)=>{const seen={prompt:'',editor:[]};c.AI={hasKey:()=>false,call:async(k,p)=>{const sys=p.system||'';if(/интерпретатор/.test(sys))return {data:{orders:[]}};if(/рассказчик|Narrator|летопис/i.test(sys))return {data:{}};
 if(/редактор газеты/.test(sys)){const items=JSON.parse(String(p.prompt).split('ТЕКСТЫ И ФАКТЫ:\n')[1]);seen.editor.push(...items);return {data:{items:editor?items.map(x=>({id:x.id,title:null,text:editor(x)})):[]}};}
 seen.prompt=sys+'\n'+(p.prompt||'');return {data:JSON.parse(JSON.stringify(ai))};}};return seen;};
async function turn(orders,ai,editor){run(`G.drafts=${JSON.stringify(orders.map(t=>({k:'act',t})))}`);const seen=mock(ai,editor);await run('Game.runTurn("w")');return {iss:J('G.issues.at(-1)'),prompt:seen.prompt,editor:seen.editor};}
const s=(n,goal,extra={})=>({n,mode:'execute',kind:'strike',goal,conditions:[],...extra});
const g=(n,goal,extra={})=>({n,mode:'execute',kind:'ground',goal,conditions:[],...extra});
const mine=iss=>(iss.strikes||[]).filter(x=>x.by==='RUS');
(async()=>{
const warn=console.warn;console.warn=()=>{};
await test('Прогноз ударов не меняет мир, а ход исполняет ровно его броски',async()=>{
 for(const t of ['Нанести удар по НПЗ в Кременчуге','Нанести удар по энергосистеме противника, чтобы обесточить города','Ударить по складу боеприпасов под Харьковом']){
  fresh();run(`G.drafts=[{k:'act',t:${JSON.stringify(t)}}]`);const before=run('JSON.stringify(G)');
  const pins=J('Intelligence.forecast(G.drafts,G.date)');assert.equal(run('JSON.stringify(G)'),before,'прогноз на копии мира: '+t);assert(pins.length,t);
  const {iss,prompt}=await turn([t],{decisions:[s(1,t)],results:[{n:1,ok:'частично',text:'Ракеты выпущены, итоги уточняются.'}],events:[]});
  const real=mine(iss).filter(x=>!x.error);assert.equal(real.length,pins.length,t);
  for(const p of pins)assert(real.some(x=>x.objectId===p.objectId&&x.success===p.success&&x.pinSuccess===p.success),t+': '+p.name);
  assert.match(prompt,/Удары игрока: исход уже рассчитан движком/);
  const hit=pins.filter(p=>p.success),miss=pins.filter(p=>!p.success);
  if(hit.length)assert(prompt.includes('поражение подтвердится: '+hit[0].name),prompt.slice(-1500));
  if(miss.length)assert(prompt.includes('поражение НЕ подтвердится (ПВО, РЭБ, промахи): '+miss[0].name));
  assert.equal(J('G.strikePins||null'),null,'закрепления удалены после хода');
 }
});
await test('Ударная часть составного приказа берёт свой бросок; удар по третьей стране предупреждён',async()=>{
 const t='Ударить по складу боеприпасов под Харьковом, а после удара — штурмовать город';run(`G.drafts=[{k:'act',t:${JSON.stringify(t)}}]`);
 const pins=J('Intelligence.forecast(G.drafts,G.date)');assert.equal(pins.length,1);
 const {iss}=await turn([t],{decisions:[{n:1,mode:'execute',kind:'initiative',goal:'Удар и штурм',conditions:[],actions:[{text:'Ударить по складу боеприпасов под Харьковом',mode:'execute',kind:'strike',goal:'Удар по складу',conditions:[]},{text:'Штурмовать Харьков после удара',mode:'execute',kind:'ground',goal:'Штурм',groundType:'offensive',targets:['Харьков'],from:'Белгород',conditions:[]}]}],
  strike_targets:[{n:1,place:'Харьков',type:'ammo_depot',object:'Артиллерийский склад снабжения ВСУ'}],results:[{n:1,part:1,ok:'успех',text:'Удар нанесён.'},{n:1,part:2,ok:'частично',text:'Бои на окраинах.'}],events:[]});
 const real=mine(iss);assert.equal(real.length,1);assert.equal(real[0].objectId,pins[0].objectId,'объект прогноза, а не strike_targets ведущего');assert.equal(real[0].success,pins[0].success);
 fresh();run(`G.drafts=[{k:'act',t:'Ударить ракетами по Варшаве'}]`);run('G.strikePins={date:G.date,turn:G.turn,rows:Intelligence.forecast(G.drafts,G.date)}');
 const pre=run('Tempo.precheck(G.drafts,7)');assert.match(pre,/Варшава — территория государства «Польша», с которым нет войны: движок удар не выполнит/);assert(!/исход уже рассчитан/.test(pre),'правило исхода — только для нанесённых ударов');
 assert.equal(run('Intelligence.strikeLike("Атаковать дронами нефтебазу в Чернигове")'),true);assert.equal(run('Intelligence.strikeLike("Поразить склады ВСУ в Харькове")'),true);
 assert.equal(run('Intelligence.strikeLike("Атаковать Харьков")'),false);assert.equal(run('Intelligence.strikeLike("Можно ли ударить по мостам?")'),false);
});
await test('Опровергнутый удар уходит к редактору; правка с выдуманным поражением отклоняется',async()=>{
 const t='Ударить по складу боеприпасов под Харьковом';run(`G.drafts=[{k:'act',t:${JSON.stringify(t)}}]`);
 const miss=!J('Intelligence.forecast(G.drafts,G.date)')[0].success;assert(miss,'в этой позиции бросок по складу — промах');
 const ai={decisions:[s(1,'Удар по складу')],results:[{n:1,ok:'успех',text:'Склад боеприпасов под Харьковом уничтожен ракетным ударом; на объекте вторичная детонация.'}],events:[]};
 let {iss,editor}=await turn([t],ai,()=>'Ракетный удар по складу боеприпасов под Харьковом нанесён; часть ракет перехвачена ПВО, результаты уточняются.');
 assert.equal(editor.length,1);assert.equal(editor[0].id,'r1');assert.match(editor[0].facts,/поражение не подтверждено/);
 let r=iss.results[0];assert.equal(r.engineEdited,true);assert(!/Поправка движка/.test(r.text),r.text);assert.match(r.reportedText,/уничтожен/);
 assert(iss.journal.some(j=>j.kind==='strike'&&j.n===1&&j.edited),JSON.stringify(iss.journal));
 fresh();({iss}=await turn([t],ai,()=>'Склад боеприпасов под Харьковом уничтожен.'));r=iss.results[0];
 assert(!r.engineEdited);assert.match(r.text,/Поправка движка: поражение цели не подтверждено/);
 assert.equal(run('Intelligence.damageClaim("Склад поражён, но результаты уточняются.")'),false);assert.equal(run('Intelligence.damageClaim("На складе пожар и детонация.")'),true);
});
await test('Кибератака — не ракетный удар',async()=>{
 const t='Создать кибервойска и атаковать банки противника';
 const {iss}=await turn([t],{decisions:[{n:1,mode:'execute',kind:'initiative',goal:'Кибервойска',conditions:[],actions:[{text:'Создать кибервойска',mode:'execute',kind:'initiative',goal:'Создать кибервойска',conditions:[]},{text:'Атаковать банки противника',mode:'execute',kind:'strike',goal:'Атака на банки',conditions:[]}]}],results:[{n:1,part:1,ok:'успех',text:'Созданы.'},{n:1,part:2,ok:'успех',text:'Хакеры атаковали банки.'}],events:[]});
 assert.deepEqual(iss.orderDecisions.map(d=>d.kind),['initiative','initiative']);assert.equal(mine(iss).length,0,'ни одной ракеты');
 assert.equal(run('Intelligence.cyber("Провести DDoS-атаку на сайты правительства")'),true);assert.equal(run('Intelligence.cyber("Ударить ракетами и провести кибератаку")'),false);
 assert.equal(run('Intelligence.strikeOrder("Нанести кибер-удар по банкам противника")'),false);
});
await test('Заявления: «однако» и полная фраза без глагола не переносят взятие; инфинитив и «невозможен» — не заявление; безымянное «кольцо блокады» — о городе фразы',()=>{
 const claims=t=>J(`TurnFlow.claimsIn(${JSON.stringify(t)},'RUS',{front:[],frontBefore:[]}).filter(x=>!x.ok).map(x=>x.t.name+':'+x.need)`);
 assert.deepEqual(claims('На севере и востоке заняты Глухов и Волчанск, однако у крупных укреплённых узлов (Чернигов, Харьков, Авдеевка) продвижение замедлилось из-за сопротивления.'),['Глухов:captured','Волчанск:captured']);
 assert.deepEqual(claims('Взять Львов за неделю оказалось физически невозможно.'),[]);assert.deepEqual(claims('Захват Львова за неделю невозможен.'),[]);
 assert.deepEqual(claims('Задача — взять Киев к пятнице.'),[]);assert.deepEqual(claims('Удалось взять Изюм.'),['Изюм:captured']);
 assert.deepEqual(claims('Изюм, Балаклея — взяты.'),['Изюм:captured','Балаклея:captured']);assert.deepEqual(claims('Харьков взят, но Изюм держится.'),['Харьков:captured']);
 assert.deepEqual(claims('Войска вышли к окраинам Мариуполя и замкнули внешнее кольцо блокады с запада и востока.'),['Мариуполь:encircled']);
 assert.deepEqual(claims('Под Харьковом продолжаются бои, противник окружён в лесном массиве.'),[]);
});
await test('«Остановить под Донецком, но продолжать на юге» — наступление на юге с запретом Донецка',async()=>{
 const t='Остановить все наступления под Донецком, но продолжать на юге';
 const {iss}=await turn([t],{decisions:[g(1,'Стоп под Донецком, юг продолжать',{groundType:'defend',targets:['Херсон','Мелитополь'],from:'Армянск',restrictions:[{action:'ban',targets:['Авдеевка','Марьинка'],regions:['UA-14']}]})],front:[{place:'Херсон',by:'RUS',type:'capture'}],results:[{n:1,ok:'успех',text:'Исполнено.'}],events:[]});
 assert.equal(iss.orderDecisions[0].groundType,'offensive');assert(!(iss.frontRejected||[]).some(f=>/Нет действующего приказа/.test(f.reason)),JSON.stringify(iss.frontRejected));
 assert.equal(run('Intent.groundKind("Оборонять Херсон и продолжать укреплять позиции","defend",["Херсон"])'),'defend');
 assert.equal(run('Intent.groundKind("Остановить наступление на Киев, продолжать на Харьков","defend",["Харьков"])'),'offensive');
});
await test('Десант, о котором рассказал ведущий, получает операцию высадки',async()=>{
 const t='Ударить по ПВО под Николаевом, затем высадить десант';
 const {iss}=await turn([t],{decisions:[{n:1,mode:'execute',kind:'initiative',goal:'Удар и десант',conditions:[],actions:[{text:'Ударить по позициям ПВО под Николаевом',mode:'execute',kind:'strike',goal:'ПВО',conditions:[]},{text:'Высадить вертолётный десант в районе Николаева',mode:'execute',kind:'ground',goal:'Десант',groundType:'offensive',targets:['Николаев'],from:'Армянск',conditions:[]}]}],
  results:[{n:1,part:1,ok:'частично',text:'Пуск по позициям ПВО, результаты уточняются.'},{n:1,part:2,ok:'частично',text:'Высадка вертолётного десанта у Кульбакино натолкнулась на огонь; десант закрепился на окраине аэродрома.'}],events:[]});
 assert((iss.front||[]).some(f=>f.n==='Николаев'&&f.by==='RUS'&&f.type==='landing'),JSON.stringify(iss.front));
 assert(J('Strategy.ensure().operations').some(o=>o.landing),'приказ разрешает высадку');
});
await test('Подсказка: взятые города стороны, ожидание условия, коридор и весь фронт; судья знает дату и альтернативную историю',async()=>{
 const {prompt}=await turn(['Создать сухопутный коридор в Крым через Мелитополь и Бердянск','Наступать везде одновременно, где противник слабее'],{decisions:[],results:[],events:[]});
 assert.match(prompt,/ПОСЛЕДНИЕ ГОРОДА, ВЗЯТЫЕ ВАШЕЙ СТОРОНОЙ \(по карте\): в этой партии пока ни одного/);
 assert.match(prompt,/1\. Мелитополь: ~\d+ км, нужно ~\d+ дн\./);assert.match(prompt,/2\. наступление по всему фронту делит силы/);
 assert.match(prompt,/Приказ, ждущий условия \(«после взятия X…»\), до выполнения условия тоже не исполняется/);
 run('Front.capture(Front.find("Глухов"),"RUS",null,{from:"Россия"})');run('G.front.caps=[{n:"Глухов",by:"RUS",date:G.date,type:"capture",state:"captured"}]');
 assert.match(run('Game.turnPrompt("w").p'),/ВЗЯТЫЕ ВАШЕЙ СТОРОНОЙ \(по карте\): Глухов \(/);
 const sh=J('Corpus.shared({from:"2022-02-24",to:"2022-03-03",events:[],front:[],stats:[],journal:[]})');assert.equal(sh.period,'2022-02-24 — 2022-03-03');
 assert.match(fs.readFileSync(path.join(__dirname,'../src/corpus.js'),'utf8'),/Это альтернативная история: партия начинается 24 февраля 2022 года/);
});
console.warn=warn;
console.log(`v2_beta5: ${passed} passed`);
})().catch(e=>{console.error(e);process.exit(1);});
