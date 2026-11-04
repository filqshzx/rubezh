// 2.0 beta 15: разбор седьмого прогона сценариев (2.0 beta 14). Ни одного ❌:
// Крым держится, довоенная линия работает. Три 🟡 — программы и условия:
// «Запустить программу производства дронов» и «Объявить частичную мобилизацию»
// ждали утверждения, которое приказ уже дал; «Удвоить финансирование…» создало
// вторую программу; «Если Украина отвергнет требования…» ждало «официального
// ответа» после новости «Киев отклонил требования»; Токмак и Васильевка взяты
// и потеряны в одну неделю, а строка итогов писала «Под контролем».
const assert=require('node:assert/strict'),fs=require('fs'),path=require('path');const {c,run}=require('./harness')();let passed=0;
c.CORPUS_ORDERS=[];c.CORPUS_SCENARIOS=[];run(fs.readFileSync(path.join(__dirname,'../src/corpus.js'),'utf8'));
const fresh=()=>run('Game.newGame("RUS","normal");G.planFirst=false;Front.ensure();Front.terr();TurnFlow.twoStep=false');
async function test(name,fn){fresh();await fn();console.log('PASS',name);passed++;}
const J=s=>JSON.parse(run(`JSON.stringify(${s})`));
run(`globalThis.order=(text,extra={})=>({k:'act',t:text,decision:{v:1,source:text,mode:'execute',kind:'military_production',goal:text,actors:['RUS'],conditions:[],prerequisites:[],operation:'start',next:'',...extra}});
globalThis.dronePlan=(title,n=1)=>({n,title,goal:'Серийный выпуск ударных дронов',steps:[{title:'Подготовка линий',days:30,cost:.2,effects:[]},{title:'Серия',days:60,cost:.3,effects:[{channel:'logistics',strength:.5,reason:'Больше дронов на фронте'}]}]});
globalThis.week=(drafts,data)=>{G.drafts=drafts;return Game.apply(data,'w',D.add(G.date,7),G.drafts.slice());};`);
const TITLE='Программа развертывания массового производства дронов-камикадзе';
const launch=()=>J(`week([order('Запустить программу массового производства ударных дронов-камикадзе')],{project_plans:[dronePlan(${JSON.stringify(TITLE)})]})`);
const P=()=>J('G.worldSim.projects.map(p=>({id:p.id,title:p.title,status:p.status,spent:p.spent,funding:p.funding||1,proposal:!!p.proposal,elapsed:p.steps[p.index]?.elapsed,index:p.index,approved:!!p.steps[0].approved,byOrder:!!p.steps[0].byOrder}))');
(async()=>{
const warn=console.warn;console.warn=()=>{};
await test('«Запустить программу производства дронов»: приказ военного рода запускает программу сразу, без предложения',async()=>{
 const iss=launch(),ps=P();
 assert.equal(ps.length,1);assert.deepEqual([ps[0].title,ps[0].status,ps[0].proposal],[TITLE,'active',false]);
 assert(ps[0].spent>0&&Math.abs(ps[0].elapsed-7)<1e-6,JSON.stringify(ps));
 const r=iss.results.find(r=>r.n===1);assert.match(r.details||'',new RegExp(`Программа «${TITLE}»: запущена этим распоряжением; завершено этапов 0/2`));
 assert(iss.events.some(e=>e.title==='Программа: '+TITLE));assert(!iss.events.some(e=>/^Предложение:/.test(e.title)));
 assert(!(iss.debrief?.questions||[]).some(q=>q.text.startsWith(TITLE)),'вопроса об утверждении нет');
 // mobilization-01: «Объявить частичную мобилизацию» (training) — the same.
 J(`week([order('Объявить частичную мобилизацию',{kind:'training'})],{project_plans:[{n:1,title:'Частичная мобилизация',goal:'Пополнить части',steps:[{title:'Призыв резервистов',days:21,cost:.3,effects:[]},{title:'Подготовка и отправка в части',days:30,cost:.4,effects:[{channel:'logistics',strength:.3,reason:'Пополненные части'}]}]}]})`);
 assert.deepEqual(J('G.worldSim.projects.map(p=>p.title+":"+p.status)'),[TITLE+':active','Частичная мобилизация:active']);
});
await test('Приказ, который только просит подготовить программу, по-прежнему даёт предложение',async()=>{
 J(`week([order('Подготовить программу массового производства ударных дронов-камикадзе',{mode:'plan'})],{project_plans:[dronePlan(${JSON.stringify(TITLE)})]})`);
 const ps=P();assert.deepEqual([ps[0].status,ps[0].proposal,ps[0].spent],['waiting',true,0]);
});
await test('«Удвоить финансирование…»: та же программа, расход ×2, темп этапа ×√2, двойник не создаётся',async()=>{
 launch();const before=P()[0];
 const iss=J(`week([order('Удвоить финансирование программы производства дронов-камикадзе')],{project_plans:[dronePlan('Расширенная программа форсированного серийного выпуска ударных БПЛА')]})`);
 const ps=P();assert.equal(ps.length,1,JSON.stringify(ps));assert.equal(ps[0].funding,2);
 const week1=before.spent,week2=ps[0].spent-before.spent;assert(Math.abs(week2-2*week1)<1e-6,`расход недели ${week2} против ${week1}`);
 assert(Math.abs(ps[0].elapsed-(7+7*Math.SQRT2))<1e-6,'темп этапа ×√2: '+ps[0].elapsed);
 const r=iss.results.find(r=>r.n===1);assert.match(r.details||'',/финансирование увеличено этим распоряжением до ×2 к плановому, темп этапов ×1,41/);
 assert(iss.events.some(e=>e.title==='Программа: '+TITLE&&/Распоряжением «Удвоить финансирование программы производства дронов-камикадзе» финансирование увеличено/.test(e.text)),JSON.stringify(iss.events.map(e=>e.title)));
 assert(!iss.events.some(e=>/Расширенная программа/.test(e.title)));
 assert(J('Corpus.world().projects[0]').includes('финансирование ×2'));
 // Twice more: bounded at four times the plan.
 run('week([],{})');J(`week([order('Удвоить финансирование программы производства дронов-камикадзе')],{})`);J(`week([order('Утроить финансирование программы производства дронов-камикадзе')],{})`);
 assert.equal(P()[0].funding,4);
});
await test('Приказ с id программы (project-01, ход 3): её план не становится второй программой',async()=>{
 launch();const id=P()[0].id;
 const iss=J(`week([order('Удвоить финансирование программы ударных беспилотников',{assignmentId:${JSON.stringify(id)}})],{project_plans:[dronePlan('Расширенная программа форсированного серийного выпуска ударных БПЛА')]})`);
 const ps=P();assert.equal(ps.length,1,JSON.stringify(ps));assert.equal(ps[0].funding,2);
 assert.match(iss.results.find(r=>r.n===1).details||'',/финансирование увеличено этим распоряжением до ×2/);
 assert((iss.journal||[]).some(j=>j.kind==='project'&&/не создана: продолжается/.test(j.applied)),JSON.stringify(iss.journal));
});
await test('Решение на первом этапе программы, которую приказал игрок (news-01), — сам приказ; 2.0 beta 18: и на втором тоже',async()=>{
 const plan={n:1,title:'Перевод расчётов за энергоносители в юани',goal:'Расчёты в юанях',steps:[{title:'Переговоры с банками',days:14,cost:.05,decision:'Утвердить перевод расчётов',effects:[]},{title:'Перевод контрактов',days:30,cost:.1,decision:'Утвердить перевод долгосрочных контрактов',effects:[]}]};
 const iss=J(`week([order('Перевести расчёты за энергоносители с Китаем в юани',{kind:'initiative'})],{project_plans:[${JSON.stringify(plan)}]})`);
 const ps=P();assert.deepEqual([ps[0].status,ps[0].approved,ps[0].byOrder],['active',true,true]);assert(ps[0].spent>0);
 assert(!(iss.debrief?.questions||[]).some(q=>q.text.startsWith(plan.title)));
 run('week([],{});week([],{})');assert.equal(P()[0].status,'active');assert.equal(J('G.worldSim.projects[0].blocked||""'),'');assert.equal(J('G.worldSim.projects[0].steps[1].byOrder'),true);
});
await test('Слова финансирования: удвоить, утроить, увеличить, сократить вдвое, замедлить; вопрос и удар — нет',async()=>{
 const f=t=>J(`WorldSim.funding(${JSON.stringify(t)})`);
 assert.deepEqual(['Удвоить финансирование программы','Увеличить финансирование вдвое','Утроить выпуск дронов','Увеличить финансирование программы','Ускорить производство','Сократить финансирование программы вдвое','Сократить расходы на программу','Замедлить программу выпуска','Как продвигается программа производства?','Нанести удар по заводу','Наращивать выпуск снарядов','Сократить сроки программы производства','Продолжить программу производства дронов'].map(f),[2,2,3,1.5,1.5,.5,.75,.75,null,null,1.5,1.5,null]);
});
await test('Ждущее поручение-инициатива: условие выполнено к концу периода — доклад движка; строка прогона его показывает (reward-01)',async()=>{
 const text='Наградить командира, взявшего Мелитополь, и представить его к повышению',stale='Награждение будет проведено после взятия Мелитополя; штурм города продолжается.';
 run(`G.assignments=[{id:'assignment_2_1',source:${JSON.stringify(text)},mode:'execute',kind:'initiative',goal:${JSON.stringify(text)},conditions:['после взятия Мелитополя'],status:'pending',report:${JSON.stringify(stale)},history:[],facts:[],created:G.date,date:G.date,
  authorization:{mode:'execute',kind:'initiative',source:${JSON.stringify(text)},goal:${JSON.stringify(text)},conditions:['после взятия Мелитополя'],prerequisites:[{condition:1,type:'control',place:'Мелитополь',owner:'RUS'}]}}]`);
 const verify=()=>J(`(()=>{const iss={n:3,from:D.add(G.date,-7),to:G.date,front:[],frontBefore:[],terr:[],events:[],journal:[],results:[],acts:[]};TurnFlow.verify(iss);return iss;})()`);
 verify();assert.equal(J('G.assignments[0].report'),stale);
 assert.equal(J(`(()=>{let r;for(let i=0;i<12;i++){r=Front.capture(Front.find("Мелитополь"),"RUS",null,{});if(r?.state?.status==="captured")break;}return Operations.owner(Front.find("Мелитополь"));})()`),'RUS');
 verify();const r=J('G.assignments[0]');
 assert.equal(r.report,'Условие «после взятия Мелитополя» выполнено к концу периода: поручение вступит в силу со следующего хода, в этом периоде оно не исполнялось.');
 assert.match(J('Corpus.world().waiting[0]'),/: pending · условия: после взятия Мелитополя — доклад движка: Условие «после взятия Мелитополя» выполнено к концу периода/);
 run('Intent.resume([])');assert(J('!!G.assignments[0].authorization.release'),'следующий ход открывает поручение');
});
await test('Свежее взятие в котле держится около двух недель, старое — неделю котла (Токмак, reward-01)',async()=>{
 const hold=(days,diff='hard')=>J(`(()=>{Game.newGame("RUS",${JSON.stringify(diff)});Front.ensure();Front.terr();const t=Front.find('Токмак'),c=Combat.anchor(t);Combat.disk(c,6).forEach(i=>Front.own[i]=Front.ti('RUS'));
  G.front.caps=${days}>=0?[{n:'Токмак',by:'RUS',date:D.add(G.date,${-days}),lon:t.lon,lat:t.lat,state:'captured',type:'capture'}]:[];G.front.cut={};
  const out=[];for(let k=0;k<3;k++){G.front.turn=(G.front.turn||0)+1;Front.pockets(new Set());out.push(G.front.tags[Front.own[c]]);G.date=D.add(G.date,7);}return out;})()`);
 // 2.0 beta 16: a pocket of the player's side with a town holds one weekly step.
 assert.deepEqual(hold(-1),['RUS','UKR','UKR'],'без взятия — котёл с городом держится неделю');
 assert.deepEqual(hold(1),['RUS','RUS','UKR'],'взят вчера — держится две недели');
 assert.deepEqual(hold(10),['RUS','UKR','UKR']);
 assert.deepEqual(hold(20),['RUS','UKR','UKR'],'взят три недели назад — только неделя котла');
 // 2.0 beta 18: on normal a pocket with a town holds one step more — a whole turn to relieve it.
 assert.deepEqual(hold(-1,'normal'),['RUS','RUS','UKR']);assert.deepEqual(hold(1,'normal'),['RUS','RUS','UKR']);assert.deepEqual(hold(20,'normal'),['RUS','RUS','UKR']);
});
await test('Итоги приказа: город, взятый и потерянный за период, — не «Под контролем»',async()=>{
 const f=J(`WarReport.facts({front:[{n:'Мелитополь',by:'RUS',state:'captured',type:'capture',date:'2022-03-12'},{n:'Токмак',by:'RUS',state:'captured',type:'capture',date:'2022-03-13'},{n:'Васильевка',by:'RUS',state:'captured',type:'capture',date:'2022-03-13'},{n:'Токмак',by:'UKR',state:'captured',type:'swept',date:'2022-03-17'},{n:'Васильевка',by:'UKR',state:'captured',type:'swept',date:'2022-03-17'}],frontRejected:[]},'Взять Мелитополь, Токмак и Васильевку')`);
 assert.match(f.text,/^Под контролем: Мелитополь\. Взяты, но к концу периода потеряны: Токмак, Васильевка\./);
 const one=J(`WarReport.facts({front:[{n:'Токмак',by:'RUS',state:'captured',type:'capture'},{n:'Токмак',by:'UKR',state:'captured',type:'swept'},{n:'Токмак',by:'RUS',state:'captured',type:'capture'}],frontRejected:[]},'Взять Токмак')`);
 assert.match(one.text,/^Под контролем: Токмак\./,'отбит снова — под контролем');
 const lost=J(`WarReport.facts({front:[{n:'Токмак',by:'RUS',state:'captured',type:'capture'},{n:'Токмак',by:'UKR',state:'captured',type:'swept'}],frontRejected:[]},'Взять Токмак')`);
 assert.match(lost.text,/^Взят, но к концу периода потерян: Токмак\./);
});
await test('Условие нового приказа: движок подсказывает записи с тем же участником и действием (diplomacy-01)',async()=>{
 run(`G.issues=[{n:2,from:D.add(G.date,-7),to:G.date,events:[{title:'Встреча в Анталье',text:'Киев отклонил требования о признании Крыма российским.',tags:['UKR'],date:G.date},{title:'Удар',text:'Украина нанесла удар по Донецку.',tags:['UKR'],date:G.date},{title:'Мир следит',text:'Правительства обсуждают войну.',tags:[],date:G.date}]}]`);
 const acts=[{k:'act',t:'Если Украина отвергнет требования, прервать переговоры и отозвать делегацию'},{k:'act',t:'Когда Херсон будет взят, наступать на Николаев'}];
 const brief=J(`Intent.factsBrief(${JSON.stringify(acts)})`);
 assert.match(brief,/ВОЗМОЖНЫЕ ПОДТВЕРЖДЕНИЯ[^\n]*\nприказ 1 «Украина отвергнет требования» → news:2:0 «Встреча в Анталье: Киев отклонил требования о признании Крыма российским\.»$/);
 assert.doesNotMatch(brief.slice(brief.indexOf('ВОЗМОЖНЫЕ')),/приказ 2|news:2:1|news:2:2/);
 // Agreement is not refusal; the same in the review block for a waiting order.
 assert.equal(J(`Intent.hints([{label:'c1',text:'Украина согласится на нейтралитет'}],Intent.evidence())`),'');
 const req=J(`(()=>{const req={requests:[{id:1,c:{source:'Если Украина отвергнет требования, прервать переговоры'},index:1,text:'Украина отвергнет требования'}],evidence:Intent.evidence()};return Intent.reviewBrief(req,[],[]);})()`);
 assert.match(req,/\nc1 «Украина отвергнет требования» → news:2:0/);
});
await test('Намерения противника: ВСУ наступают только на своей довоенной территории',async()=>{
 const brief=J('(EnemyAI.ensure(G.date),EnemyAI.brief())');
 assert.match(brief,/UKR: намерение «[^»]+»[^\n]*; наступает только на территории, которую держал до войны \(не в Россию, не в Крым и не в районы Донбасса за линией 2014–2022 годов\)/);
 assert.doesNotMatch(brief.split('\n').find(l=>l.startsWith('DPR'))||'',/довоен|до войны/);
});
console.warn=warn;
console.log(`v2 beta 15: ${passed} tests passed`);
})().catch(e=>{console.error(e);process.exit(1);});
