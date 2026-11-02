// 2.0 beta 9: разбор первого прогона многоходовых сценариев. Города, сменившие
// владельца без строки фронта (широкие удары, кампании), получают строку
// «captured» с пометкой swept; освобождённая инициатива не получает ложной
// пометки «условие не подтверждено», начатая по подтверждённому условию идёт
// без нового подтверждения; очистка отчёта режет только предложения со
// служебными словами; отрицание «взят быть не мог» не вырезается; взятые в
// области приказа города — «частично», а не «провал»; «после взятия», «за
// взятие», «обеспечившего взятие» — ссылка на прошлое; «в самом городе не
// удалось» при взятом городе — поправка; вопрос закрывается в своём ходе;
// запрет на город не запрещает всю его область.
const assert=require('node:assert/strict');const {c,run}=require('./harness')();let passed=0;
const fresh=()=>run('Game.newGame("RUS","normal");G.planFirst=false;Front.ensure();Front.terr()');
async function test(name,fn){fresh();await fn();console.log('PASS',name);passed++;}
const J=s=>JSON.parse(run(`JSON.stringify(${s})`));
const q=(fn,...a)=>J(`${fn}(${a.map(x=>JSON.stringify(x)).join(',')})`);
const mock=ai=>{c.AI={hasKey:()=>false,call:async(k,p)=>{const sys=p.system||'';if(/интерпретатор/.test(sys))return {data:{orders:[]}};if(/рассказчик|Narrator|летопис/i.test(sys))return {data:{}};if(/редактор газеты/.test(sys))return {data:{items:[]}};return {data:JSON.parse(JSON.stringify(ai))};}};};
async function turn(orders,ai,j='w'){run(`G.drafts=${JSON.stringify(orders.map(t=>({k:'act',t})))}`);mock(ai);await run(`Game.runTurn(${JSON.stringify(j)})`);return J('G.issues.at(-1)');}
const owners=()=>J('Object.fromEntries(Operations.towns().map(t=>[t.name,Operations.owner(t)]))');
const take=n=>J(`(()=>{let r;for(let i=0;i<12;i++){r=Front.capture(Front.find(${JSON.stringify(n)}),"RUS",null,{});if(r?.state?.status==="captured")break;}return r?.state?.status})()`);
const verify=(results,front='[]',before='[]')=>J(`(()=>{const iss={from:G.date,to:D.add(G.date,7),front:${front},frontBefore:${before},terr:[],events:[],results:${JSON.stringify(results)},journal:[]};TurnFlow.verify(iss);return iss;})()`);
(async()=>{
const warn=console.warn;console.warn=()=>{};
await test('Тихие взятия: каждый город, сменивший владельца за ход, есть в строках фронта',async()=>{
 const plan=[[[],{decisions:[],results:[],events:[]}],
  [['Наступать на Харьков'],{decisions:[{n:1,mode:'execute',kind:'ground',goal:'Наступать на Харьков',conditions:[],targets:['Харьков'],from:'Белгород',groundType:'offensive'}],results:[{n:1,ok:'частично',text:'Бои на подступах к Харькову.'}],events:[]}]];
 let flipped=0;
 for(const [orders,ai] of plan){
  const before=owners(),iss=await turn(orders,ai),after=owners();
  const rows=(iss.front||[]).filter(f=>f.state==='captured');
  for(const n of Object.keys(after).filter(n=>before[n]!==after[n])){flipped++;
   const row=rows.find(f=>J(`WarReport.bare(${JSON.stringify(f.n)})`)===n&&J(`Front.side(${JSON.stringify(f.by)}).has(${JSON.stringify(after[n])})`));
   assert(row,`${iss.from}: ${n} ${before[n]}→${after[n]} без строки фронта: ${JSON.stringify(rows.map(f=>f.n+':'+f.by))}`);}
  for(const f of rows.filter(f=>f.swept))assert.equal(f.changed,0,JSON.stringify(f));
 }
 assert(flipped>0,'за два хода ни один город не сменил владельца');
});
await test('news-01: инициатива, освобождённая в этом ходе, — без пометки «условие не подтверждено»',()=>{
 const src='Если Запад объявит новые санкции, начать перевод расчётов за экспорт в юани';
 const rec=`{id:'a1',kind:'initiative',mode:'execute',source:${JSON.stringify(src)},goal:'Перевести расчёты в юани',status:'pending',conditions:['Запад объявил новые санкции'],authorization:{mode:'execute',source:${JSON.stringify(src)},conditions:['Запад объявил новые санкции']},history:[]}`;
 const notes=release=>J(`(()=>{G.drafts=[];const r=${rec};if(${release})r.authorization.release={turn:G.turn,source:r.authorization.source};G.assignments=[r];TurnFlow._pending=[];const d={results:[{n:1,ok:'успех',text:'Экспортёры перешли на юани.'}]};TurnFlow.renumber(d,[{n:1,assignmentId:'a1',source:r.source}]);return TurnFlow._pending;})()`);
 assert.deepEqual(notes(true),[]);
 // Не освобождённое условие — пометка остаётся, как раньше.
 assert.deepEqual(notes(false).map(x=>x.applied),['не исполнялся']);
});
await test('news-01: начатая по подтверждённому условию инициатива продолжается без нового подтверждения',async()=>{
 const src='Если Запад объявит новые санкции, начать перевод расчётов за экспорт в юани';
 const set=authorized=>run(`G.assignments=[{id:'a1',kind:'initiative',mode:'execute',source:${JSON.stringify(src)},goal:'Перевести расчёты в юани',status:'in_progress',created:G.date,conditions:['Запад объявил новые санкции'],authorization:{mode:'execute',source:${JSON.stringify(src)},conditions:['Запад объявил новые санкции']},history:[{issue:1,status:'in_progress',${authorized?'authorized:true,':''}text:'Начат перевод.'}]}]`);
 set(false);assert.equal(run('Intent.started(G.assignments[0])'),false);assert.equal(run('Intent.reviewRequests([]).requests.length'),1);
 set(true);assert.equal(run('Intent.started(G.assignments[0])'),true);assert.equal(run('Intent.reviewRequests([]).requests.length'),0);
 const iss=await turn([],{decisions:[],results:[],assignment_reports:[{id:'a1',text:'Доля расчётов в юанях выросла до 15%.',status:'in_progress'}],events:[]});
 assert.deepEqual(iss.assignmentRejected||[],[]);
 const r=J('G.assignments[0]');assert.equal(r.report,'Доля расчётов в юанях выросла до 15%.');assert.equal(r.history.at(-1).authorized,true);
});
await test('news-01: экономическая новость с «соответствующей операцией» цела; служебные фразы режутся по предложениям',()=>{
 const econ='Российские экспортеры и банки форсируют переход на расчеты в юанях. Соответствующая операция по конвертации выручки идёт через Мосбиржу. Сообщение ЦБ о новых лимитах требует подтверждения правительством.';
 assert.equal(q('WarReport.clean',econ),econ);
 assert.equal(q('WarReport.clean','Войска вышли к окраинам Харькова. Захват не подтверждён боевой сеткой. Бои продолжаются.'),'Войска вышли к окраинам Харькова. Бои продолжаются.');
 assert.equal(q('WarReport.clean','Захват не подтверждён боевой сеткой.'),'Обороняющиеся сохранили свои позиции; намеченная цель пока не достигнута.');
 assert.equal(q('WarReport.clean','ИИ сообщил о росте экспорта.'),'Подробности уточняются.');
});
await test('stop-01: Слатине взято на пути к Харькову — «частично», отрицание «взят быть не мог» не вырезано',()=>{
 const reported='Войска возобновили наступление с рубежа Циркуны и Слатине, преодолели передовые заслоны ВСУ и вышли на рубеж северной кольцевой дороги Харькова. Город обороняется сильным гарнизоном и за неделю штурмом взят быть не мог; завязались позиционные бои на ближних подступах.';
 const dec={n:1,mode:'execute',kind:'ground',goal:'Возобновить наступление на Харьков',groundType:'offensive',targets:['Харьков'],regions:['UA-63']};
 const issue=(front,d)=>`({n:1,from:G.date,to:D.add(G.date,7),acts:['Возобновить наступление на Харьков'],orderDecisions:[${JSON.stringify(d)}],front:${front},frontRejected:[],terr:[],events:[],journal:[],results:[]})`;
 const slat=`[{n:'Слатине',by:'RUS',state:'captured',type:'capture',date:D.add(G.date,3),changed:1}]`;
 assert.equal(J(`WarReport.scope(${issue('[]',dec)},'Возобновить наступление на Харьков',${JSON.stringify(dec)})({n:'Слатине',by:'RUS'})`),true);
 assert.equal(J(`WarReport.scope(${issue('[]',dec)},'Возобновить наступление на Харьков')({n:'Слатине',by:'RUS'})`),false);
 const r=J(`(()=>{const r={n:1,ok:'успех',text:${JSON.stringify(reported)}};WarReport.result(r,${issue(slat,dec)});return r;})()`);
 assert.equal(r.ok,'частично');assert.equal(r.text,reported);
 // Штурм Харькова без строки взятия: история города за период — «частично».
 const fight=J(`(()=>{G.front.cityHistory=G.front.cityHistory||[];G.front.cityHistory.push({name:'Харьков',by:'RUS',status:'assault',date:D.add(G.date,4)});const r={n:1,ok:'успех',text:'Начался штурм Харькова. Бои идут на северной окраине.'};WarReport.result(r,${issue('[]',dec)});return r.ok;})()`);
 assert.equal(fight,'частично');
 for(const s of ['за неделю штурмом взят быть не мог','задача выполнена не полностью','Харьков взять не удалось','город невозможно взять с ходу'])assert(J(`(()=>{const r={n:1,ok:'успех',text:${JSON.stringify('Бои продолжаются. '+s+'.')}};WarReport.overclaim(r,{journal:[]},'частично','',[]);return r.text.includes(${JSON.stringify(s)});})()`),s);
});
await test('Ссылки на прошлое: «после взятия», «за взятие», «взявшие», «обеспечившего взятие»',()=>{
 for(const s of ['после взятия Мелитополя','взявшие Херсон части','за взятие Мелитополя','в ходе освобождения Мариуполя','при взятии Херсона','в честь освобождения Херсона','командир соединения, обеспечившего стремительное взятие Мелитополя','отличившегося при освобождении Мелитополя'])assert.equal(q('TurnFlow.pastRef',s),true,s);
 for(const s of ['войска взяли Мелитополь','после штурма Мелитополя','для взятия Мелитополя','Мелитополь взят'])assert.equal(q('TurnFlow.pastRef',s),false,s);
 // reward-01, ход 2: награда за взятый на прошлом ходу Мелитополь — текст цел, в журнале «без правки».
 assert.equal(take('Мелитополь'),'captured');
 const text='Указом Президента РФ командир передового соединения, обеспечившего стремительное взятие Мелитополя, представлен к ордену Мужества и внеочередному воинскому званию; приказ доведён до личного состава на передовой.';
 const iss=verify([{n:1,ok:'успех',text}],'[]',`[{name:'Мелитополь',owner:'RUS'}]`);
 assert.equal(iss.results[0].text.trim(),text);
 assert.deepEqual(iss.journal.map(j=>j.what+'|'+j.applied),['Мелитополь|без правки'],JSON.stringify(iss.journal));
});
await test('reward-01: «в самом городе закрепиться не удалось — штурм и зачистка продолжаются» при взятом Мелитополе — поправка',()=>{
 assert.equal(q('TurnFlow.clauseKind','штурм и зачистка продолжаются'),'other');
 assert.equal(q('TurnFlow.clauseKind','Город обороняется сильным гарнизоном и за неделю штурмом взят быть не мог'),'deny');
 assert.equal(q('TurnFlow.negated','взят быть не мог'),true);
 assert.equal(take('Мелитополь'),'captured');
 const s='Передовые части вышли на дальние и ближние подступы к Мелитополю, однако закрепиться в самом городе и подавить узлы сопротивления за 7 дней не удалось — штурм и зачистка продолжаются.';
 const front=`[{n:'Мелитополь',by:'RUS',state:'captured',type:'capture',date:G.date}]`,before=`[{name:'Мелитополь',owner:'UKR'}]`;
 const iss=verify([{n:1,ok:'частично',text:'Войска преодолели перешейки из Крыма. '+s}],front,before);
 assert.match(iss.results[0].text,/^Войска преодолели перешейки из Крыма\. Поправка движка: Мелитополь/,iss.results[0].text);
 assert.deepEqual(iss.journal.map(j=>j.what+'|'+j.applied),['Мелитополь|взят']);
 // Два города в предложении — «в самом городе» не относится ни к одному.
 const two=verify([{n:1,ok:'частично',text:'Части вышли к Мелитополю и Васильевке, однако закрепиться в самом городе не удалось.'}],front,before);
 assert.deepEqual(two.journal,[]);
});
await test('project-01: вопрос закрывается в своём ходе, а не висит «исполняется»',async()=>{
 const qt='Как продвигается программа производства дронов-камикадзе?';
 const iss=await turn([qt],{decisions:[{n:1,mode:'question',kind:'technology',goal:'Доложить о ходе программы БПЛА',conditions:[]}],results:[{n:1,ok:'частично',text:'Опытный образец прошёл полигонные испытания; для серии нужно распоряжение о финансировании.'}],assignment_reports:[{n:1,text:'Доклад о статусе программы БПЛА.',status:'in_progress'}],events:[]});
 const r=J('G.assignments').find(x=>x.source===qt);assert(r,'запись вопроса');
 assert.equal(r.status,'completed');assert.equal(r.history.at(-1).text,'Ответ дан.');
 assert.equal((iss.assignmentChanges||[]).find(x=>x.id===r.id)?.status,'completed');
});
await test('siege-01: «Окружить Мариуполь, в город не входить» — запрет на город, не на всю Донецкую область',()=>{
 const row={mode:'execute',kind:'ground',goal:'Окружить Мариуполь',conditions:[],groundType:'encircle',targets:['Мариуполь'],restrictions:[{action:'ban',targets:['Мариуполь'],regions:['UA-14']}]};
 const plan=t=>J(`Intent.normalize({t:${JSON.stringify(t)}},${JSON.stringify(row)},0).plan`);
 const p=plan('Окружить Мариуполь, в город не входить');
 assert.equal(p.kind,'encircle');assert.deepEqual(p.targets,['Мариуполь']);assert.deepEqual(p.restrictions,[{action:'ban',targets:['Мариуполь'],regions:[]}]);
 // Область названа в приказе — запрет на область остаётся.
 assert.deepEqual(plan('Окружить Мариуполь, в Донецкую область не входить').restrictions[0].regions,['UA-14']);
});
console.warn=warn;
console.log(passed+' beta9 tests passed');
})().catch(e=>{console.error(e);process.exit(1);});
