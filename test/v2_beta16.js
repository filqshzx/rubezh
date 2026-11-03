// 2.0 beta 16: разбор восьмого прогона (2.0 beta 15). Сценарии ✅10 🟡2, одиночные
// приказы ✅83 🟡18. Главная причина 🟡 — двухшаговый ход: решение главы
// государства без своей механики («Ввести военное положение», «Уволить министра
// обороны») приходило автору выпуска с заглушкой движка «принято к исполнению,
// итогов нет» вместо вердикта, и выпуск писал «прорабатывается», «ждёт
// утверждения». Ещё: «продуктовые карточки» как боевой опыт, «0/2 этапов» как
// «ничего не сделано», «Белый дом» — село Белая, «Донецкой области» — посёлок
// Донецкий, «Русскую Лозовую» — Лозова, «взят в кольцо» — взятие, доклад об
// отказе Киева не подтверждал условие, котёл под Харьковом пал за одну неделю.
const assert=require('node:assert/strict'),fs=require('fs'),path=require('path');const {c,run}=require('./harness')();let passed=0;
c.CORPUS_ORDERS=[];c.CORPUS_SCENARIOS=[];run(fs.readFileSync(path.join(__dirname,'../src/corpus.js'),'utf8'));
const fresh=()=>run('Game.newGame("RUS","normal");G.planFirst=false;Front.ensure();Front.terr();TurnFlow.twoStep=false');
async function test(name,fn){fresh();await fn();console.log('PASS',name);passed++;}
const J=s=>JSON.parse(run(`JSON.stringify(${s})`));
const kind=sys=>/ЭТАП 1 ИЗ 2/.test(sys)?'plan':/автор выпуска/.test(sys)?'story':/интерпретатор/.test(sys)?'intent':/редактор газеты/.test(sys)?'editor':/арбитр условий/.test(sys)?'arbiter':'other';
let calls=[];
const mock=(plan,story)=>{calls=[];c.AI={hasKey:()=>false,call:async(k,p)=>{const sys=p.system||'',w=kind(sys);calls.push({w,sys,p:p.prompt||''});
 if(w==='intent')return {data:{orders:[]}};if(w==='editor')return {data:{items:[]}};if(w==='arbiter')return {data:{reviews:[]}};if(w==='other')return {data:{}};
 return {model:w,data:JSON.parse(JSON.stringify(w==='story'?story:plan))};}};};
run(`globalThis.order=(text,extra={})=>({k:'act',t:text,decision:{v:1,source:text,mode:'execute',kind:'military_production',goal:text,actors:['RUS'],conditions:[],prerequisites:[],operation:'start',next:'',...extra}});
globalThis.week=(drafts,data)=>{G.drafts=drafts;return Game.apply(data,'w',D.add(G.date,7),G.drafts.slice());};`);
(async()=>{
const warn=console.warn;console.warn=()=>{};
await test('Решение главы государства без своей механики: автор выпуска решает исход сам, заглушки «принято к исполнению» нет (domestic-06, domestic-07)',async()=>{
 run('TurnFlow.twoStep=true');
 const orders=['Ввести военное положение и комендантский час','Уволить министра обороны и назначить нового'];
 run(`G.drafts=${JSON.stringify(orders.map(t=>({k:'act',t})))}`);
 mock({decisions:orders.map((t,i)=>({n:i+1,mode:'execute',kind:'initiative',goal:t,actors:['RUS'],conditions:[],operation:'start'})),front:[],world_moves:[]},
  {headline:'Указ',results:orders.map((t,i)=>({n:i+1,ok:'успех',text:'Указом президента: '+t.toLowerCase()+'.'})),events:[],assignment_reports:orders.map((t,i)=>({n:i+1,text:'Исполнено: '+t,status:'completed'}))});
 const iss=await run('Game.runTurn("w")');
 const story=calls.find(x=>x.w==='story');assert(story,'второй шаг был');
 const block=story.p.match(/ПО ПРИКАЗАМ[^\n]*\n([\s\S]*?)\nФРОНТ ЗА ПЕРИОД/)[1];
 assert.match(block,/^1\. «Ввести военное положение и комендантский час» — инициатива\. Итог: исход решаешь ты — игра эту меру не считает\.$/m);
 assert.match(block,/^2\. «Уволить министра обороны и назначить нового» — инициатива\. Итог: исход решаешь ты — игра эту меру не считает\.$/m);
 assert.doesNotMatch(block,/принято к исполнению|ИИ не описал/i);
 assert.match(story.sys,/Вердикт «исход решаешь ты» — игра эту меру не считает/);
 assert.match(story.sys,/Не пиши «принято к исполнению», «на согласовании», «прорабатывается»/);
 assert.match(story.sys,/Программа, у которой «идёт этап», уже работает/);
 assert.deepEqual(JSON.parse(JSON.stringify(iss.results.map(r=>r.ok))),['успех','успех']);
 assert.deepEqual(J('G.assignments.map(r=>r.status)'),['completed','completed']);
 // Without a report the «успех» of the story still closes the measure.
 run(`G.drafts=[{k:'act',t:'Объявить амнистию дезертирам'}]`);
 mock({decisions:[{n:1,mode:'execute',kind:'initiative',goal:'Объявить амнистию',actors:['RUS'],conditions:[],operation:'start'}],front:[],world_moves:[]},
  {headline:'Амнистия',results:[{n:1,ok:'успех',text:'Указ об амнистии подписан и опубликован.'}],events:[]});
 await run('Game.runTurn("w")');
 assert.deepEqual(J('G.assignments.slice(-1).map(r=>[r.status,r.report])'),[['completed','Указ об амнистии подписан и опубликован.']]);
});
await test('Наземный приказ, ошибка и отказ движка сохраняют свой вердикт; «ИИ не описал исполнение» не попадает в итоги',async()=>{
 const sheet=J(`Narrator.sheet({from:G.date,to:D.add(G.date,7),acts:['Взять Харьков','Объявить амнистию','Ввести карточки','Приостановить программу разработки дронов','Вернуть налоги на прежний уровень'],
  orderDecisions:[{mode:'execute',kind:'ground',groundType:'offensive',targets:['Харьков']},{mode:'execute',kind:'initiative'},{mode:'execute',kind:'welfare'},{mode:'execute',kind:'technology',operation:'cancel'},null],
  results:[{n:1,ok:'частично',text:'Принято к исполнению; заметных итогов за этот период нет.'},{n:2,ok:'частично',text:'Принято к исполнению; заметных итогов за этот период нет.'},{n:3,ok:'частично',text:'Поручение принято к исполнению; итогов за период пока нет.'},{n:4,ok:'частично',text:'Принято к исполнению; заметных итогов за этот период нет.'},{n:5,ok:'частично',text:''}],
  journal:[{n:2,kind:'order',reason:'ИИ не описал исполнение приказа'},{n:3,kind:'order',reason:'Нет денег в бюджете'}]})`);
 assert.match(sheet,/^1\. «Взять Харьков» — наземный, наступление, цели: Харьков\. Итог: частично\.$/m);
 assert.match(sheet,/^2\. «Объявить амнистию» — инициатива\. Итог: исход решаешь ты — игра эту меру не считает\.$/m);
 assert.match(sheet,/^3\. «Ввести карточки» — социальная мера\. Итог: частично\. Отказы и поправки: Нет денег в бюджете$/m);
 assert.match(sheet,/^4\. «Приостановить программу разработки дронов» — технологии\. Итог: без изменений — игра по этому приказу ничего не изменила \(нечего менять или отменять\): скажи это прямо и назови правдоподобную причину\.$/m);
 assert.match(sheet,/^5\. «Вернуть налоги на прежний уровень»\. Итог: исход решаешь ты — игра эту меру не считает\.$/m);
 assert.doesNotMatch(sheet,/ИИ не описал/);
});
await test('Программа, у которой идёт этап, — в итогах назван этап и его срок (domestic-01, mobilization-01)',async()=>{
 const iss=J(`week([order('Объявить всеобщую мобилизацию',{kind:'training'})],{project_plans:[{n:1,title:'Всеобщая мобилизация',goal:'Пополнить армию',steps:[{title:'Призыв резервистов',days:21,cost:.3,effects:[]},{title:'Подготовка и отправка в части',days:30,cost:.4,effects:[{channel:'logistics',strength:.3,reason:'Пополненные части'}]}]}]})`);
 const r=iss.results.find(r=>r.n===1);
 assert.match(r.details||'',/Программа «Всеобщая мобилизация»: запущена этим распоряжением; завершено этапов 0\/2, идёт этап 1 из 2 «Призыв резервистов» \(7 из 21 дн\.\), расходы/);
 assert.equal(J(`WorldSim.stage({status:'completed',index:2,steps:[{},{}]})`),'');
 assert.equal(J(`WorldSim.stage({status:'waiting',index:1,steps:[{title:'А',days:5,elapsed:5},{title:'Б',days:9,elapsed:0}]})`),'этап 2 из 2 «Б» ждёт решения');
});
await test('Города в тексте: «Белый дом», «Донецкой Народной Республики», «Донецкой области» — не сёла; составные названия склоняются по словам',async()=>{
 const T=s=>J(`TurnFlow.targets(${JSON.stringify(s)}).map(t=>t.name)`);
 assert.deepEqual(T('Белый дом объявил о морской блокаде'),[]);
 assert.deepEqual(T('Войска Донецкой Народной Республики заняли Волноваху'),['Волноваха']);
 assert.deepEqual(T('Бои в Донецкой области продолжаются'),[]);
 assert.deepEqual(T('Донецк взят в кольцо'),['Донецк']);
 assert.deepEqual(T('Бои за посёлок Донецкий'),['Донецкий']);
 assert.deepEqual(T('Наши части взяли Русскую Лозовую и Новую Каховку').sort(),['Новая Каховка','Русская Лозовая']);
 assert.deepEqual(T('Взяли Белую Церковь'),['Белая Церковь']);
 assert.deepEqual(T('Взята Русская Лозовая, бои за Лозовую продолжаются').sort(),['Лозова','Русская Лозовая']);
 assert.deepEqual(T('Русская Лозовая взята'),['Русская Лозовая']);
});
await test('«Взят в плотное кольцо» — окружение, «окружения пока нет» — отрицание, «взята в проработку» — не взятие (siege-01, humanitarian-06)',async()=>{
 const K=s=>J(`TurnFlow.clauseKind(${JSON.stringify(s)})`);
 assert.equal(K('Мариуполь взят в плотное кольцо окружения'),'encircled');
 assert.equal(K('Город взяли в клещи'),'encircled');
 assert.equal(K('Мариуполь взят'),'captured');
 assert.equal(K('Полного окружения Изюма пока нет'),'deny-encircled');
 assert.equal(K('Нет полного окружения Изюма'),'deny-encircled');
 assert.equal(J(`TurnFlow.negated('Изюм в окружении, кольцо замкнуто')`),false);
 assert.equal(J(`TurnFlow.claim('Вопрос о ЗАЭС взят в проработку')`),false);
 assert.equal(J(`TurnFlow.claim('Предложение МАГАТЭ взято в работу')`),false);
 const cl=J(`TurnFlow.claims({events:[{title:'Кольцо',text:'Мариуполь взят в плотное кольцо окружения.',tags:['RUS']}]})`);
 assert.deepEqual(cl.map(x=>x.t.name+':'+x.need),['Мариуполь:encircled']);
});
await test('Виды приказов: карточки — социальная мера, параллельный импорт — инициатива, боевой опыт — adaptation (economy-03, economy-12)',async()=>{
 const rules=J('Intent.rules()');
 assert.match(rules,/adaptation — ТОЛЬКО боевой опыт войск/);assert.match(rules,/параллельный импорт/);
 assert.match(rules,/ответ, отказ или согласие другой страны — не assignment, а unresolved/);
 const K=(t,k='adaptation')=>J(`Intent.normalize({k:'act',t:${JSON.stringify(t)}},{mode:'execute',kind:${JSON.stringify(k)},goal:${JSON.stringify(t)},actors:['RUS']},0).kind`);
 assert.equal(K('Ввести продуктовые карточки'),'welfare');
 assert.equal(K('Запустить параллельный импорт через Турцию и Казахстан'),'initiative');
 assert.equal(K('Наладить параллельный импорт запчастей'),'initiative');
 assert.equal(K('Обобщить боевой опыт штурмовых отрядов'),'adaptation');
 assert.equal(K('Внедрить в войсках тактику малых групп'),'adaptation');
 assert.equal(K('Ввести продуктовые карточки','welfare'),'welfare');
});
await test('Доклад по прошлому приказу подтверждает условие нового: «Получен официальный отказ Киева» (diplomacy-01)',async()=>{
 run(`G.assignments=[{id:'assignment_3_0',source:'На переговорах потребовать нейтралитета Украины',mode:'execute',kind:'initiative',goal:'Потребовать нейтралитета',actors:['RUS','UKR'],conditions:[],status:'in_progress',report:'',facts:[],
  history:[{issue:2,date:G.date,status:'pending',text:'Поручение сохранено и ожидает подтверждения условий.'},{issue:3,date:G.date,status:'in_progress',text:'Требования о нейтралитете доведены до украинской делегации. Получен официальный отказ Киева.'}]},
  {id:'assignment_3_1',source:'Подготовить план',mode:'plan',kind:'initiative',goal:'План',actors:['RUS'],conditions:[],status:'ready',facts:[],history:[{issue:3,date:G.date,status:'ready',text:'Киев отказал, план готов.'}]}]`);
 const ev=J('Intent.evidence().filter(f=>f.domain==="report")');
 assert.deepEqual(ev.map(f=>f.id),['assignment_3_0:report:3']);
 const brief=J(`Intent.factsBrief([{k:'act',t:'Если Украина отвергнет требования, прервать переговоры и отозвать делегацию'}])`);
 assert.match(brief,/\nприказ 1 «Украина отвергнет требования» → assignment_3_0:report:3 «Требования о нейтралитете доведены до украинской делегации\. Получен официальный отказ Киева\.»/);
 const ok=J(`Intent.applyReviews({requests:[{id:1,c:{source:'Если Украина отвергнет требования, прервать переговоры'},index:1,text:'Украина отвергнет требования'}],evidence:Intent.evidence()},[{id:1,met:true,evidence:['assignment_3_0:report:3'],reason:'Киев отказал'}])`);
 assert.equal(ok,1);
});
await test('Список фактов для условий: записи движка — читаемо и отдельно, «продвижение» не занимает места',async()=>{
 run(`WorldSim.capture({to:G.date,front:[{n:'Продвижение: Сартана',by:'DPR',date:G.date,state:'advancing',type:'broad'},{n:'Сартана',by:'DPR',date:G.date,state:'captured',type:'capture'}],strikes:[{place:'Аэродром Миргород',by:'RUS',success:true}],procDone:[],economicDone:[],developmentProjects:[]},false)`);
 for(let i=0;i<60;i++)run(`WorldSim.fact('control:2022-02-2${i%4}:${i}',G.date,JSON.stringify({n:'Продвижение: Село ${i}',by:'RUS',state:'advancing'}),{actor:'RUS',domain:'engine'})`);
 const list=J('JSON.parse(Intent.evidenceList(Intent.evidence()))');
 const texts=list.map(f=>f.text);
 assert(texts.includes('Сартана — взят (DPR)'),JSON.stringify(texts.slice(0,8)));
 assert(texts.includes('Удар RUS по «Аэродром Миргород»: цель поражена'));
 assert(!texts.some(t=>/Продвижение|^\{/.test(t)),'продвижение и сырой JSON не попадают');
 assert(J('Intent.evidence().some(f=>f.id==="control:2022-02-20:0")'),'запись остаётся допустимым evidence');
});
await test('Котёл своей стороны с городом держится неделю и попадает в итоги; котёл противника переходит сразу (stop-01)',async()=>{
 const st=J(`(()=>{const t=Front.find('Токмак'),c=Combat.anchor(t);Combat.disk(c,6).forEach(i=>Front.own[i]=Front.ti('RUS'));G.front.caps=[];G.front.cut={};
  const k=Front.find('Джанкой'),e=Combat.anchor(k);Combat.disk(e,4).forEach(i=>Front.own[i]=Front.ti('UKR'));
  G.front.turn=(G.front.turn||0)+1;Front.pockets(new Set());
  const sheet=Narrator.sheet({from:G.date,to:D.add(G.date,7),acts:[],results:[]});
  return {tokmak:G.front.tags[Front.own[c]],dzhankoy:G.front.tags[Front.own[e]],line:sheet.split('\\n').find(l=>/^Отрезаны/.test(l))||''};})()`);
 assert.deepEqual([st.tokmak,st.dzhankoy],['RUS','RUS']);
 assert.match(st.line,/^Отрезаны от своих \(котёл\): Токмак( и ещё \d+|, [^—]+)? — пока держатся; без деблокады будут потеряны\.$/);
});
console.warn=warn;
console.log(`v2 beta 16: ${passed} tests passed`);
})().catch(e=>{console.error(e);process.exit(1);});
