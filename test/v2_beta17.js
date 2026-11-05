// 2.0 beta 17: разбор девятого прогона (2.0 beta 16). Одиночные приказы ✅96 🟡5
// ❌0, сценарии ✅11 🟡1 ❌0 — критерий выпуска 2.0 выполнен, beta 17 — правки без
// риска. Ложное «взятие» города-ориентира («Сартана под Мариуполем», «на
// донецком направлении», «под контроль Донецка перешли») вырезало правдивые
// взятия из новостей; мобилизация получала случайный замысел «курсы
// тактической медицины» и слова «испытания»; запущенная программа шла автору
// выпуска как «без заметного итога»; две разные социальные меры — с одинаковой
// подписью расчёта; условие «если Украина отвергнет требования» не
// подтверждалось докладом об отказе Киева; «противник… заняв Дергачи»
// считалось нашим взятием и вырезалось из ответа.
const assert=require('node:assert/strict'),fs=require('fs'),path=require('path');const {c,run}=require('./harness')();let passed=0;
const fresh=()=>run('Game.newGame("RUS","normal");G.planFirst=false;Front.ensure();Front.terr();TurnFlow.twoStep=false');
async function test(name,fn){fresh();await fn();console.log('PASS',name);passed++;}
const J=s=>JSON.parse(run(`JSON.stringify(${s})`));
const kind=sys=>/ЭТАП 1 ИЗ 2/.test(sys)?'plan':/автор выпуска/.test(sys)?'story':/интерпретатор/.test(sys)?'intent':/редактор газеты/.test(sys)?'editor':/арбитр условий/.test(sys)?'arbiter':'other';
let calls=[];
const mock=(plan,story,arbiter=()=>({reviews:[]}))=>{calls=[];c.AI={hasKey:()=>false,call:async(k,p)=>{const sys=p.system||'',w=kind(sys);calls.push({w,sys,p:p.prompt||''});
 if(w==='intent')return {data:{orders:[]}};if(w==='editor')return {data:{items:[]}};if(w==='arbiter')return {data:arbiter(p.prompt||'')};if(w==='other')return {data:{}};
 return {model:w,data:JSON.parse(JSON.stringify(w==='story'?story:plan))};}};};
const claims=(text,by='RUS',front=[])=>J(`TurnFlow.claimsIn(${JSON.stringify(text)},${JSON.stringify(by)},{from:G.date,to:D.add(G.date,7),front:${JSON.stringify(front)}}).map(x=>({t:x.t.name,by:x.by}))`);
(async()=>{
const warn=console.warn;console.warn=()=>{};
await test('Город-ориентир не считается взятым вместе с названными: «под Мариуполем», «на донецком направлении», «под контроль Донецка перешли»',async()=>{
 const names=t=>claims(t,'DPR').map(x=>x.t).sort();
 assert.deepEqual(names('Освобождены Славяносербск и Сартана под Мариуполем.'),['Сартана','Славяносербск']);
 assert.deepEqual(names('Подразделения ДНР заняли Сартану в предместьях Мариуполя.'),['Сартана']);
 assert.deepEqual(names('На донецком и луганском направлениях освобождены Волноваха и Попасная.'),['Волноваха','Попасная']);
 assert.deepEqual(names('Под контроль Донецка перешли Волноваха и Угледар.'),['Волноваха','Угледар']);
 // Город, о котором говорит фраза один, остаётся утверждением.
 assert.deepEqual(names('Подразделения ДНР взяли Мариуполь.'),['Мариуполь']);
});
await test('«Противник… заняв Дергачи» — взятие противника, «наши войска заняли» — своё (stop-01)',async()=>{
 const front=[{n:'Дергачи',by:'UKR',state:'captured',date:'2022-02-27'},{n:'Слатине',by:'UKR',state:'captured',date:'2022-02-27'}];
 const x=claims('Город остаётся блокирован, ВСУ ожесточённо обороняются на укреплённых рубежах; одновременно противник предпринял контратаки на флангах, заняв ряд населённых пунктов вокруг областного центра, включая Дергачи и Слатине.','RUS',front);
 assert.deepEqual(x,[{t:'Дергачи',by:'UKR'},{t:'Слатине',by:'UKR'}]);
 assert.deepEqual(J(`TurnFlow.claimsIn('Противник предпринял контратаки на флангах, заняв Дергачи и Слатине.','RUS',{from:G.date,to:D.add(G.date,7),front:${JSON.stringify(front)}}).map(x=>x.ok)`),[true,true]);
 assert.deepEqual(claims('Противник отступил, и Дергачи заняли наши войска.','RUS').map(x=>x.by),['RUS']);
 assert.deepEqual(J(`TurnFlow.doers('Позиции противника у Дергачей заняты')`),[]);
});
await test('Мобилизация — мобилизационное развёртывание, а не случайные «курсы тактической медицины»; этапы без «испытаний» (domestic-01)',async()=>{
 const P=(kind,title,date='2022-03-10')=>J(`(()=>{G.military=null;Military.program('RUS','${kind}',${JSON.stringify(title)},'2022-02-24');const p=Military.side('RUS').programs.at(-1);Military.project(p,'RUS','2022-02-24');const q=Military.projectState(p,'RUS','${date}');return {type:q.type,purpose:q.purpose,stage:q.stage,text:Military.stageText(q),title:Military.words(q.kind).titles[q.stage],line:Military.timeline(q),done:Military.doneText(q)};})()`);
 const m=P('training','Объявить всеобщую мобилизацию');
 assert.equal(m.type,'мобилизационное развёртывание');assert.equal(m.purpose,'призыв, оповещение и слаживание резервистов');
 assert.equal(m.title,'Первая очередь подготовки');
 assert.match(m.text,/^Мобилизационное развёртывание «[^»]+»: идёт первая очередь, она завершится к \d+ \S+ 2022\. Полный объём программы — /);
 for(const s of [m.text,m.line,m.done])assert.doesNotMatch(s,/испыт|на вооружение|опытн/i,s);
 assert.equal(P('training','Подготовить операторов БПЛА').type,'школа операторов БПЛА');
 assert.equal(P('training','Улучшить подготовку войск').type,'учебно-тренировочный комплекс');
 assert.equal(P('adaptation','Внедрять боевой опыт в войсках').type,'тактика малых штурмовых групп');
 assert.equal(P('logistics','Создать запасы боеприпасов у фронта').type,'модульные полевые склады');
 const l=P('logistics','Наладить снабжение армии');assert.equal(l.title,'Первая очередь');assert.match(l.line,/^первая очередь до .+, полный ввод — /);
 const a=P('adaptation','Защитить технику экранами от сбросов','2022-03-05');assert.equal(a.type,'защитные экраны для техники');assert.match(a.text,/опробуется в первых подразделениях/);
 // Технологии — прежние слова разработки.
 const t=P('technology','Разработать новые военные технологии','2022-03-10');
 assert.equal(t.title,'Испытания проекта');assert.match(t.line,/^испытания до .+, план принятия на вооружение — /);assert.match(t.done,/испытания завершены, образец поступил на вооружение/);
 // Программы противника по-прежнему разные от партии к партии.
 assert(J(`Military.concepts.training.map(c=>c[0])`).includes(J(`(()=>{Military.program('UKR','training','Обучение армии','2022-02-24');const p=Military.side('UKR').programs.at(-1);return Military.project(p,'UKR','2022-02-24').type;})()`)));
});
await test('Запущенная программа — вердикт «исполняется», а не «без заметного итога»; правило для автора выпуска (domestic-01)',async()=>{
 run('TurnFlow.twoStep=true');
 run(`G.drafts=[{k:'act',t:'Объявить всеобщую мобилизацию'}]`);
 mock({decisions:[{n:1,mode:'execute',kind:'training',goal:'Всеобщая мобилизация',actors:['RUS'],conditions:[],operation:'start'}],front:[],world_moves:[]},
  {headline:'Мобилизация',results:[{n:1,ok:'успех',text:'Объявлена всеобщая мобилизация.'}],events:[]});
 const iss=await run('Game.runTurn("w")');
 const story=calls.find(x=>x.w==='story');assert(story,'второй шаг был');
 const row=story.p.match(/^1\. «Объявить всеобщую мобилизацию».*$/m)[0];
 assert.match(row,/Итог: исполняется — мера введена и действует, эффект нарастает со временем/,row);
 assert.match(row,/Факты: Мобилизационное развёртывание «[^»]+»: /,row);
 assert.doesNotMatch(row,/без заметного итога|испыт/,row);
 assert.match(story.sys,/Вердикт «исполняется» — мера введена и работает/);
 assert.match(story.sys,/не пиши «указ не подписан», «не развёрнут»/);
 assert.equal(iss.results[0].ok,'успех');
 // 2.0 beta 21: the engine's stage card the story did not rewrite stays out of the chronicle.
 assert(!(iss.events||[]).some(e=>e.developmentVerified),JSON.stringify(iss.events));
 const ev=(iss.engineCards||[]).find(e=>/^(?:Начата подготовка|Первая очередь подготовки): «/.test(e.title));assert(ev,JSON.stringify(iss.engineCards));
});
await test('Подпись расчёта социальной меры называет правило и масштаб; у налогов — ставку без двойной точки (economy-03)',async()=>{
 const r=J(`Game.apply({},"w","2022-03-03",[{k:"act",t:"Выплатить пособия пострадавшим гражданам"},{k:"act",t:"Повысить налоги на 2%"}]).results.map(r=>r.details)`);
 assert.match(r[0],/Расчёт по правилу «Поддержка пострадавших граждан»: 1% годового ВВП в год — стандартный размер меры этого рода; расходы ведёт правительство\.$/);
 assert.match(r[1],/Изменение налоговой ставки на \+2 п\.п\.$/);
});
const negotiation=(met)=>{
 run('TurnFlow.twoStep=true');
 const report='Требования о признании суверенитета РФ над Крымом и постоянном нейтральном статусе Украины официально вручены украинской делегации на втором раунде в Беловежской пуще; Киев отверг статус полуострова, достигнуто соглашение о гуманитарных коридорах.';
 run(`G.assignments=[{id:'assignment_2_0',source:'На переговорах потребовать нейтралитета Украины и признания Крыма российским',mode:'execute',kind:'initiative',goal:'Потребовать нейтралитета и признания Крыма',actors:['RUS','UKR'],conditions:[],status:'completed',report:${JSON.stringify(report)},facts:[],history:[{issue:2,date:G.date,status:'completed',text:${JSON.stringify(report)}}]}]`);
 run(`G.drafts=[{k:'act',t:'Если Украина отвергнет требования, прервать переговоры и отозвать делегацию'}]`);
 const seen=[];
 mock({decisions:[{n:1,mode:'execute',kind:'initiative',goal:'Прервать переговоры и отозвать делегацию',actors:['RUS'],conditions:['Украина отвергает требования о нейтралитете и признании Крыма'],operation:'start'}],front:[],world_moves:[]},
  {headline:'Переговоры',results:[{n:1,ok:'успех',text:'Делегация отозвана.'}],events:[],assignment_reports:[{n:1,text:'Делегация отозвана',status:'completed'}]},
  p=>{seen.push(p);return {reviews:[{id:1,met,evidence:met?['assignment_2_0:report:2']:[],reason:met?'Киев отверг требование о Крыме':'нет ответа'}]};});
 return seen;
};
await test('Условие, оставленное открытым при записи об отказе того же участника, ещё раз смотрит арбитр и подтверждает по её id (diplomacy-01)',async()=>{
 const seen=negotiation(true);
 const iss=await run('Game.runTurn("w")');
 assert.equal(seen.length,1,'арбитр вызван один раз');
 assert.match(seen[0],/"condition":"Украина отвергает требования о нейтралитете и признании Крыма","records":\["assignment_2_0:report:2"\]/);
 assert.match(seen[0],/Киев отверг статус полуострова/);
 assert.match(seen[0],/хотя бы от части этих требований — met:true/);
 assert(!iss.orderDecisions[0].pending,'приказ не ждёт');
 const story=calls.find(x=>x.w==='story');assert.doesNotMatch(story.p.match(/^1\. «Если Украина.*$/m)[0],/ждёт условия/);
});
await test('Условие уже подтвердил основной вызов — арбитра не зовут',async()=>{
 const seen=negotiation(true);
 const plan={decisions:[{n:1,mode:'execute',kind:'initiative',goal:'Прервать переговоры и отозвать делегацию',actors:['RUS'],conditions:['Украина отвергает требования о нейтралитете и признании Крыма'],operation:'start'}],condition_reviews:[{n:1,part:null,condition:1,met:true,evidence:['assignment_2_0:report:2'],reason:'Киев отверг статус Крыма'}],front:[],world_moves:[]};
 const base=c.AI.call;c.AI.call=async(k,p)=>kind(p.system||'')==='plan'?{model:'plan',data:JSON.parse(JSON.stringify(plan))}:base(k,p);
 const iss=await run('Game.runTurn("w")');
 assert.equal(seen.length,0,'арбитр не нужен');
 assert(!iss.orderDecisions[0].pending);
});
await test('Арбитр не подтвердил — приказ ждёт; без подходящих записей арбитра не зовут',async()=>{
 negotiation(false);
 let iss=await run('Game.runTurn("w")');
 assert(iss.orderDecisions[0].pending,'приказ ждёт условия');
 fresh();run('TurnFlow.twoStep=true');
 run(`G.drafts=[{k:'act',t:'Если Турция закроет проливы, перебросить корабли в Средиземное море'}]`);
 mock({decisions:[{n:1,mode:'execute',kind:'initiative',goal:'Перебросить корабли',actors:['RUS'],conditions:['Турция закрывает проливы'],operation:'start'}],front:[],world_moves:[]},{headline:'Флот',results:[{n:1,ok:'частично',text:'Ждём решения Анкары.'}],events:[]});
 iss=await run('Game.runTurn("w")');
 assert(!calls.some(x=>x.w==='arbiter'),'арбитр не нужен');
 assert(iss.orderDecisions[0].pending);
});
console.warn=warn;
console.log(`v2 beta 17: ${passed} tests passed`);
})().catch(e=>{console.error(e);process.exit(1);});
