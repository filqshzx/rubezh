// 2.0 beta 11: ход в два шага. Шаг 1 — ИИ-штаб и мир принимают решения
// (приказы, замысел, операции, удары, показатели), без рассказа. Движок
// рассчитывает их на копии партии. Шаг 2 — ИИ пишет выпуск (заголовок, ленту,
// ответы по приказам, сообщения), уже зная итоги. Затем те же решения
// применяются к партии: итог совпадает с расчётом. В тексты не попадает
// «Поправка движка»: расхождение переписывает редактор, причина — в журнале.
// И разбор третьего прогона сценариев: штурм после «в город не входить»,
// «рубеж Посад-Покровское», отказ из прошлых новостей подтверждает условие.
const assert=require('node:assert/strict');const {c,run}=require('./harness')();let passed=0;
const fresh=()=>run('Game.newGame("RUS","normal");G.planFirst=false;Front.ensure();Front.terr();TurnFlow.twoStep=true');
async function test(name,fn){fresh();try{await fn();}finally{run('TurnFlow.twoStep=false');}console.log('PASS',name);passed++;}
const J=s=>JSON.parse(run(`JSON.stringify(${s})`));
const q=(fn,...a)=>J(`${fn}(${a.map(x=>JSON.stringify(x)).join(',')})`);
const kind=sys=>/ЭТАП 1 ИЗ 2/.test(sys)?'plan':/автор выпуска/.test(sys)?'story':/интерпретатор/.test(sys)?'intent':/рассказчик|Narrator|летопис/i.test(sys)?'narrator':/редактор газеты/.test(sys)?'editor':/арбитр условий/.test(sys)?'arbiter':'main';
// Mock: separate answers for the decisions, the story and the editor.
const mock=({plan={},story={},editor=null})=>{const calls=[];c.AI={hasKey:()=>false,call:async(k,p)=>{const sys=p.system||'',w=kind(sys);calls.push({w,sys,p:p.prompt||''});
 if(w==='intent')return {data:{orders:[]}};if(w==='narrator')return {data:{}};if(w==='editor')return {data:editor?editor(p):{items:[]}};if(w==='arbiter')return {data:{reviews:[]}};
 const a=w==='story'?story:plan;if(a instanceof Error)throw a;return {model:w,data:JSON.parse(JSON.stringify(a))};}};return calls;};
const ORDER='Взять Харьков и Купянск';
const PLAN={front:[{place:'Харьков',by:'RUS',from:'Белгород'},{place:'Купянск',by:'RUS',from:'Валуйки'}],world_moves:[{date:'2022-02-26',who:'UKR',what:'Объявляет всеобщую мобилизацию',why:'вторжение'}]};
const STORY={headline:'Бои за Харьков',results:[{n:1,ok:'частично',text:'Войска вышли к Харькову и ведут бои на окраинах.'}],events:[{date:'2022-02-28',title:'Бои на окраинах Харькова',text:'Идут уличные бои на северных окраинах.',tags:['RUS','UKR']}]};
(async()=>{
const warn=console.warn;console.warn=()=>{};
await test('Ход в два шага: штаб решает, движок считает, выпуск пишется по итогам',async()=>{
 run(`G.drafts=[{k:'act',t:${JSON.stringify(ORDER)}}]`);
 const calls=mock({plan:{...PLAN,headline:'Заголовок первого шага',results:[{n:1,ok:'успех',text:'Харьков и Купянск взяты.'}]},story:STORY});
 const before=J('G.issues.length'),iss=await run('Game.runTurn("w")');
 const order=calls.map(x=>x.w).filter(w=>w==='plan'||w==='story');assert.deepEqual(order,['plan','story']);
 const plan=calls.find(x=>x.w==='plan'),story=calls.find(x=>x.w==='story');
 assert.match(plan.sys,/story-поля НЕ пиши|НЕ пиши|не пиши/i);assert.doesNotMatch(plan.sys,/РАЗДЕЛЕНИЕ РОЛЕЙ/);
 assert.match(story.p,/ИТОГИ ПЕРИОДА 2022-02-24 — 2022-03-03/);assert.match(story.p,/1\. «Взять Харьков и Купянск»/);
 assert.match(story.p,/заняты: Купянск/);assert.match(story.p,/штурм идёт, город держится: Харьков/);
 assert.match(story.p,/РЕШЕНИЯ МИРА ЭТОГО ПЕРИОДА[^\n]*\n- 2022-02-26 Украина: Объявляет всеобщую мобилизацию/);
 assert.equal(iss.head,'Бои за Харьков');assert.equal(J('G.issues.length'),before+1);
 // The author's account stays as written: no engine padding, the facts are in the details.
 const r=iss.results.find(r=>r.n===1);assert.equal(r.text,STORY.results[0].text);assert.match(r.details||'',/Купянск/);
 assert(iss.twoStep&&!iss.twoStep.mismatch&&!iss.twoStep.fallback,JSON.stringify(iss.twoStep));
 // Villages the story left out get no engine note; a town of the order does.
 assert(iss.front.some(f=>f.n==='Циркуны'&&f.state==='captured'));assert(!iss.events.some(e=>/Циркуны|Подвирки/.test(e.title+' '+e.text)),JSON.stringify(iss.events.map(e=>e.title)));
 // 2.0 beta 21: the engine's front card leaves the chronicle (the AI writes the
 // texts); the map of the period goes to the advisor's report.
 assert(!iss.events.some(e=>e.frontSummary),JSON.stringify(iss.events.map(e=>e.title)));assert.match(iss.frontDigest||'',/Купянск/);
 assert((iss.engineCards||[]).some(e=>e.front&&/Купянск/.test(e.title+' '+e.text)),JSON.stringify(iss.engineCards));
 assert.equal(J('Operations.owner(Front.find("Купянск"))'),'RUS');assert.equal(J('TurnFlow.informed'),false);
});
await test('Расчёт идёт на копии: партия не меняется, итог хода совпадает с расчётом',async()=>{
 run(`G.drafts=[{k:'act',t:${JSON.stringify(ORDER)}}]`);
 const snap=J('JSON.stringify(G)');
 const dry=J(`TurnFlow.dryRun(${JSON.stringify(PLAN)},"w",D.add(G.date,7))`);
 assert.equal(J('JSON.stringify(G)'),snap,'партия после расчёта та же');
 assert.match(dry.sheet,/ИТОГИ ПЕРИОДА/);assert.match(dry.caps,/Купянск\|RUS\|captured/);
 const real=J(`TurnFlow.capKey(Game.apply(${JSON.stringify(PLAN)},"w",D.add(G.date,7),G.drafts.slice()))`);
 assert.equal(real,dry.caps);
});
await test('Выпуск не удался: ход идёт по рассказу первого шага, а без него откатывается',async()=>{
 run(`G.drafts=[{k:'act',t:${JSON.stringify(ORDER)}}]`);
 mock({plan:{...PLAN,headline:'Рассказ первого шага',results:[{n:1,ok:'частично',text:'Бои под Харьковом.'}]},story:Error('timeout')});
 const iss=await run('Game.runTurn("w")');assert.equal(iss.head,'Рассказ первого шага');assert.equal(iss.twoStep.fallback,true);
 fresh();run(`G.drafts=[{k:'act',t:${JSON.stringify(ORDER)}}]`);const snap=J('JSON.stringify({date:G.date,turn:G.turn,n:G.issues.length,drafts:G.drafts})');
 mock({plan:PLAN,story:Error('timeout')});
 await assert.rejects(run('Game.runTurn("w")'));
 assert.equal(J('JSON.stringify({date:G.date,turn:G.turn,n:G.issues.length,drafts:G.drafts})'),snap);assert.equal(J('TurnFlow.running'),false);
});
await test('Никакой «Поправки движка» в тексте: расхождение уходит редактору, причина — в журнал',async()=>{
 run(`G.drafts=[{k:'act',t:'Взять Харьков'}]`);
 const calls=mock({plan:{front:[{place:'Харьков',by:'RUS',from:'Белгород'}]},story:{headline:'Харьков',results:[{n:1,ok:'успех',text:'Войска вошли в город. Харьков взят штурмом.'}],events:[{date:'2022-03-01',title:'Пал Харьков',text:'Российские войска взяли Харьков.',tags:['RUS','UKR']}]}});
 const iss=await run('Game.runTurn("w")');
 assert(calls.some(x=>x.w==='editor'),'тексты ушли редактору');
 const texts=[...iss.results.map(r=>r.text),...iss.events.map(e=>e.title+' '+e.text)].join('\n');
 assert.doesNotMatch(texts,/Поправка движка/);assert.doesNotMatch(iss.results[0].text,/Харьков взят/);
 assert.notEqual(iss.results[0].ok,'успех');assert((iss.journal||[]).length>0,'причина — в журнале');
});
await test('Снятие пометки: «… Поправка движка: причина» → «… Причина»',async()=>{
 const iss=J(`(()=>{const iss={results:[{n:1,text:'Бои идут. Поправка движка: город не взят.'}],events:[{text:'Удар. Поправка движка: поражение не подтверждено.'}]};TurnFlow.unlabel(iss);return iss;})()`);
 assert.equal(iss.results[0].text,'Бои идут. Город не взят.');assert.equal(iss.events[0].text,'Удар. Поражение не подтверждено.');
 const ed=J(`(()=>{const iss={results:[{n:2,text:'Войска на окраинах. Поправка движка: Сумы не взяты.',reportedText:'Войска на окраинах. Сумы взяты.'}],contradictions:[]};TurnFlow.toEditor(iss);return iss.contradictions;})()`);
 assert.equal(ed.length,1);assert.equal(ed[0].id,'r2');assert.equal(ed[0].original.text,'Войска на окраинах. Сумы взяты.');assert.deepEqual(ed[0].claims,['Сумы взяты.']);
});
await test('Ход в один вызов — по переключателю, как раньше',async()=>{
 run('TurnFlow.twoStep=false');run(`G.drafts=[{k:'act',t:${JSON.stringify(ORDER)}}]`);
 const calls=mock({plan:{...PLAN,...STORY}});const iss=await run('Game.runTurn("w")');
 assert.deepEqual(calls.filter(x=>x.w==='plan'||x.w==='story'||x.w==='main').map(x=>x.w),['main']);assert.equal(iss.head,'Бои за Харьков');assert.equal(iss.twoStep,undefined);
 const store={};c.KV={getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=v;}};
 try{run('TurnFlow.setTwoStep(false);TurnFlow._two=null');assert.equal(J('TurnFlow.twoStep'),false);run('TurnFlow.setTwoStep(true);TurnFlow._two=null');assert.equal(J('TurnFlow.twoStep'),true);}
 finally{c.KV={setItem(){},getItem(){return null}};}
});
await test('Лист итогов: склонения, без «продвижения» к уже взятому пункту',async()=>{
 const s=J(`Narrator.sheet({from:'2022-02-24',to:'2022-03-03',acts:['Взять Сартану'],results:[{n:1,ok:'успех',text:'Сартана взята.'}],front:[{n:'Продвижение: Сартана',by:'DPR',state:'advancing'},{n:'Сартана',by:'DPR',state:'captured',date:'2022-02-28'}],casualties:[{tag:'RUS',personnel:183},{tag:'UKR',personnel:21}],equipment_loss:[{tag:'RUS',tanks:2,armored:5,artillery:3,drones:21},{tag:'UKR',tanks:1,armored:0,artillery:0,drones:0}]})`);
 assert.match(s,/заняты: Сартана \(28\.02\) — ДНР/);assert.doesNotMatch(s,/продвижение на подступах/);
 assert.match(s,/Россия — 183 человека \(2 танка, 5 бронемашин, 3 орудия, 21 дрон\)/);assert.match(s,/Украина — 21 человек \(1 танк\)/);
});
await test('«Окружить Мариуполь, в город не входить», затем «Начать штурм Мариуполя» — запрет снят (siege-01)',async()=>{
 run('TurnFlow.twoStep=false');
 const sim=async(orders,ai)=>{run(`G.drafts=${JSON.stringify(orders.map(t=>({k:'act',t})))}`);mock({plan:ai});await run('Game.runTurn("w")');};
 await sim(['Окружить Мариуполь, в город не входить, держать кольцо'],{decisions:[{n:1,mode:'execute',kind:'ground',goal:'Окружение Мариуполя без штурма',targets:['Мариуполь'],groundType:'encircle',restrictions:[{action:'ban',targets:['Мариуполь'],regions:[],wide:false}],operation:'start'}],front:[],results:[{n:1,ok:'частично',text:'Кольцо вокруг Мариуполя сжимается.'}],events:[]});
 assert(J('G.strategy.exclusions').some(e=>e.key==='мариупол'&&e.assaultOnly));assert.equal(J('Strategy.excluded(Front.find("Мариуполь"),"RUS")'),true);
 await sim(['Начать штурм Мариуполя'],{decisions:[{n:1,mode:'execute',kind:'ground',goal:'Штурм Мариуполя',targets:['Мариуполь'],groundType:'offensive',restrictions:[],operation:'start'}],front:[],results:[{n:1,ok:'частично',text:'Начался штурм Мариуполя.'}],events:[]});
 assert(!J('G.strategy.exclusions||[]').some(e=>e.key==='мариупол'),JSON.stringify(J('G.strategy.exclusions')));
 assert.equal(J('Strategy.excluded(Front.find("Мариуполь"),"RUS")'),false);
 assert(J('G.strategy.operations').some(o=>o.status==='active'&&o.targets.includes('Мариуполь')),JSON.stringify(J('G.strategy.operations')));
 // A ban given in the same turn by another order still stands.
 fresh();run('TurnFlow.twoStep=false');
 await sim(['Наступать на Мариуполь','В Мариуполь не входить'],{decisions:[{n:1,mode:'execute',kind:'ground',goal:'Наступление на Мариуполь',targets:['Мариуполь'],groundType:'offensive',operation:'start'},{n:2,mode:'execute',kind:'ground',goal:'Запрет входа в Мариуполь',targets:[],groundType:'defend',restrictions:[{action:'ban',targets:['Мариуполь'],regions:[],wide:false}]}],front:[],results:[],events:[]});
 assert(J('G.strategy.exclusions||[]').some(e=>e.key==='мариупол'),JSON.stringify(J('G.strategy.exclusions')));
});
await test('«Рубеж Посад-Покровское» — село, а не город Покровское за 103 км (control-01)',async()=>{
 const names=s=>q('TurnFlow.targets',s).map(t=>t.name);
 assert.deepEqual(names('Достигнуты восточные подступы и рубеж Посад-Покровское, однако сам Николаев сходу не взят'),['Николаев']);
 assert.deepEqual(names('Наступать на Харьков-Белгород'),['Харьков','Белгород']);assert.deepEqual(names('Отвести войска с рубежа Северодонецк-Лисичанск'),['Северодонецк','Лисичанск']);
 assert.deepEqual(names('Харьков-то взяли'),['Харьков']);assert.deepEqual(names('Взять Каменец-Подольский'),['Каменец-Подольский']);assert.deepEqual(names('Наступление на Покровское'),['Покровское']);
});
await test('Отказ или заявление из прошлых новостей подтверждает условие с тем же смыслом (diplomacy-01)',async()=>{
 const p=J('(()=>{const x=Game.turnPrompt("w");return x.sys+x.p;})()');assert.match(p,/при записанном отказе Украины — met:true/);assert.match(p,/не жди нового, «более официального» повторения/);
 let arb='';c.AI={hasKey:()=>false,call:async(k,o)=>{if(/арбитр условий/.test(o.system||''))arb=o.prompt;return {data:{reviews:[]}};}};
 run(`G.drafts=[{k:'act',t:'Если Украина откажется от переговоров, начать наступление на Харьков',decision:{n:1,mode:'execute',kind:'ground',goal:'Наступление на Харьков',targets:['Харьков'],groundType:'offensive',conditions:['Украина откажется от переговоров']}}]`);
 try{await run('Intent.reviewConditions(G.drafts)');}catch(_){}
 if(arb)assert.match(arb,/при записанном отказе Украины — met:true/);
 assert.match(J('Intent.reviewConditions.toString()'),/при записанном отказе Украины — met:true/);
});
console.warn=warn;
console.log(`v2_beta11: ${passed} passed`);
})().catch(e=>{console.error(e);process.exit(1);});
