// 2.0 beta 10: разбор второго прогона многоходовых сценариев. Рубеж 2014 года в
// Донбассе: подготовленная оборона по прежней линии соприкосновения держит
// неделями, давление копится и прогрызает её, бой на поясе стоит потерь; юг и
// северо-восток слабее. Отложенный приказ не «успех», его исполненная часть и
// «после зачистки» города из условия вырезаются, будущее («после взятия…
// состоится») остаётся; «перешли границу», «взяла на изучение … в Киев» — не
// взятие; расход боезапаса сверяется с движком; провал одной операции без
// снабжения не делает ошибкой приказ, по цели которого шли бои.
const assert=require('node:assert/strict');const {c,run}=require('./harness')();let passed=0;
const fresh=()=>run('Game.newGame("RUS","normal");G.planFirst=false;Front.ensure();Front.terr()');
async function test(name,fn){fresh();await fn();console.log('PASS',name);passed++;}
const J=s=>JSON.parse(run(`JSON.stringify(${s})`));
const q=(fn,...a)=>J(`${fn}(${a.map(x=>JSON.stringify(x)).join(',')})`);
const mock=ai=>{c.AI={hasKey:()=>false,call:async(k,p)=>{const sys=p.system||'';if(/интерпретатор/.test(sys))return {data:{orders:[]}};if(/рассказчик|Narrator|летопис/i.test(sys))return {data:{}};if(/редактор газеты/.test(sys))return {data:{items:[]}};return {data:JSON.parse(JSON.stringify(ai))};}};};
const owner=n=>J(`Operations.owner(Front.find(${JSON.stringify(n)}))`);
// One week of one front op, the period's date moves on.
const week=(place,by,from)=>J(`(()=>{const end=D.add(G.date,7);const a=Front.applyTurn({front:[{place:${JSON.stringify(place)},by:${JSON.stringify(by)}${from?`,from:${JSON.stringify(from)}`:''}}]},end,[]);G.date=end;const B=G.front.breach||{},ks=Object.keys(B);return {rejected:(a.rejected||[]).map(x=>x.reason),caps:(a.caps||[]).map(c=>({n:c.n,state:c.state,changed:c.changed})),engagements:a.engagements||[],breach:ks.length?Math.max(...ks.map(k=>B[k][1])):0};})()`);
const verify=(o)=>J(`(()=>{const iss=Object.assign({from:G.date,to:D.add(G.date,7),front:[],frontBefore:[],terr:[],events:[],journal:[]},${JSON.stringify(o)});TurnFlow.verify(iss);return iss;})()`);
const claims=s=>J(`TurnFlow.claimsIn(${JSON.stringify(s)},"RUS",{from:G.date,to:D.add(G.date,7),front:[]}).map(x=>x.t.name)`);
(async()=>{
const warn=console.warn;console.warn=()=>{};
await test('Рубеж 2014 года: ДНР за неделю не берёт Авдеевку, давление копится, бой стоит потерь',async()=>{
 const w=week('Авдеевка','DPR','Донецк');
 assert(w.rejected.some(r=>/рубеже 2014 года/.test(r)),JSON.stringify(w));assert.equal(owner('Авдеевка'),'UKR');
 assert(w.breach>.1,'усилие копится в G.front.breach');assert(w.engagements.some(e=>e.type==='positional'&&e.by==='DPR'&&e.defender==='UKR'));
 assert.equal(q('Strategy.diagnose',w.rejected[0]).code,'fortified');
 const loss=J(`Operations.losses({},${JSON.stringify(w.engagements)},G.date,D.add(G.date,7)).casualties`);
 const by=t=>loss.find(x=>x.tag===t)?.personnel||0;assert(by('DPR')>0&&by('UKR')>0&&by('DPR')>by('UKR'),JSON.stringify(loss));
});
await test('Неделями давления пояс прогрызается: Авдеевка падает не раньше второго месяца',async()=>{
 let fell=0;for(let i=1;i<=14&&!fell;i++){week('Авдеевка','DPR','Донецк');if(owner('Авдеевка')==='DPR')fell=i;}
 assert(fell>=5,'Авдеевка пала на неделе '+fell);
});
await test('Без давления накопленное усилие сгорает',async()=>{
 week('Авдеевка','DPR','Донецк');assert(J('Object.keys(G.front.breach||{}).length')>0);
 run('G.date=D.add(G.date,21);G.front.turn=(G.front.turn||0)+3');week('Мариуполь','RUS','Новоазовск');
 assert.equal(J('Object.values(G.front.breach||{}).filter(r=>r[0]===Frontage.group("DPR")||r[0]==="DPR").length'),0,J('JSON.stringify(G.front.breach)'));
});
await test('ВСУ за неделю не берут Горловку; юг и северо-восток слабее — Волноваха и Счастье берутся сразу',async()=>{
 const w=week('Горловка','UKR','Бахмут');assert.equal(owner('Горловка'),'DPR',JSON.stringify(w));
 fresh();assert.equal(J('Front.capture(Front.find("Волноваха"),"RUS",null,{})?.state?.status'),'captured');
 fresh();assert.equal(J('Front.capture(Front.find("Счастье"),"RUS",null,{})?.state?.status'),'captured');
 fresh();assert.equal(J('Front.capture(Front.find("Мариуполь"),"RUS",null,{type:"encircle",from:"Новоазовск"})?.state?.status'),'encircled');
});
await test('Союзники обходят пояс: ДНР идёт на юг, ЛНР — на северо-восток, не на Авдеевку и Торецк',async()=>{
 const plans=J('EnemyAI.plans(G.date,7,[]).map(p=>({by:p.by,place:p.place}))');
 assert(plans.some(p=>p.by==='DPR')&&plans.some(p=>p.by==='LPR'),JSON.stringify(plans));
 assert(!plans.some(p=>/Авдеевк|Торецк|Марьинк|Красногоровк|Нью-Йорк|Пивничн|Попасн|Бахмут/.test(p.place)),JSON.stringify(plans));
});
await test('Пояс в гарнизоне, темпе и подсказке ИИ',async()=>{
 const need=J('Combat.siegeNeed(Front.find("Авдеевка"),"DPR")'),days=J('Tempo.estimate(Front.find("Авдеевка"),"DPR").days'),south=J('Tempo.estimate(Front.find("Волноваха"),"RUS").days');
 assert(J('Frontage.fortified(Combat.anchor(Front.find("Авдеевка")),"UKR")')>.6&&J('Frontage.fortified(Combat.anchor(Front.find("Горловка")),"DPR")')>.6);
 assert.equal(J('Frontage.fortified(Combat.anchor(Front.find("Киев")),"UKR")'),0);
 assert(days>28&&south<28,JSON.stringify({days,south}));
 const text=J('Frontage.beltText()');assert.match(text,/^ПОДГОТОВЛЕННАЯ ОБОРОНА \(рубеж 2014 года/);assert.match(text,/ВСУ — [^;]*Авдеевка/);assert.match(text,/ДНР\/ЛНР — [^.]*Горловка/);
 assert(J('Game.turnPrompt("w").p').includes('ПОДГОТОВЛЕННАЯ ОБОРОНА (рубеж 2014 года'));
 run('Frontage._saved={DEPTH:Frontage.DEPTH,ZONE:Frontage.ZONE};Frontage.DEPTH=0;Frontage.ZONE=0;Frontage._belt=null');
 try{assert(J('Combat.siegeNeed(Front.find("Авдеевка"),"DPR")')<need,'без пояса гарнизону нужно меньше');assert.equal(J('Frontage.beltText()'),'');}
 finally{run('Object.assign(Frontage,Frontage._saved);Frontage._belt=null');}
});
await test('Отложенный приказ о награде: не «успех», исполненное и «после зачистки» вырезаны, будущее остаётся',async()=>{
 const base={acts:['Наградить командира, взявшего Мелитополь, и представить его к повышению'],frontBefore:[{name:'Мелитополь',owner:'UKR'}],orderDecisions:[{mode:'execute',kind:'initiative',pending:true,conditions:['Город Мелитополь полностью перешёл под контроль ВС РФ']}]};
 const iss=verify({...base,results:[{n:1,ok:'успех',text:'После завершения зачистки Мелитополя подготовлены наградные документы на командира передового соединения группировки «Днепр»; закрытым указом он представлен к званию Героя России и внеочередному воинскому званию.'}]});
 const r=iss.results[0];assert.equal(r.ok,'частично');assert.doesNotMatch(r.text,/представлен к званию|завершения зачистки/);
 assert.match(r.text,/^Поправка движка: Приказ ждёт условия «Город Мелитополь полностью перешёл под контроль ВС РФ»[^]*Мелитополь: /);assert.equal((r.text.match(/Поправка движка/g)||[]).length,1);
 assert(iss.journal.some(j=>j.kind==='order'&&j.applied==='ждёт условия')&&iss.journal.some(j=>j.kind==='claim'&&j.what==='Мелитополь'));
 for(const text of ['Награждение состоится после взятия Мелитополя.','Наградные документы будут подписаны после завершения зачистки Мелитополя.','Приказ вступит в силу после взятия Мелитополя.','Награждение отложено до полного взятия Мелитополя.']){
  const x=verify({...base,results:[{n:1,ok:'частично',text}]}).results[0];assert.equal(x.text,text);assert(!x.engineFix);}
});
await test('Отложенный приказ: «Херсон пока не взят» при взятом Херсоне — отрицание уходит, условие выполнено',async()=>{
 assert.equal(J(`(()=>{let r;for(let i=0;i<12;i++){r=Front.capture(Front.find("Херсон"),"RUS",null,{});if(r?.state?.status==="captured")break;}return r?.state?.status})()`),'captured');
 const iss=verify({front:[{n:'Херсон',by:'RUS',state:'captured',type:'broad'}],frontBefore:[{name:'Херсон',owner:'UKR'}],acts:['Когда Херсон будет взят, наступать на Николаев'],orderDecisions:[{mode:'execute',kind:'ground',pending:true,conditions:['Херсон взят'],targets:['Николаев'],groundType:'offensive'}],
  results:[{n:1,ok:'частично',text:'Условие не выполнено: Херсон пока не взят под полный контроль, бои продолжаются на окраинах. Направление на Николаев разведано, формируются тыловые колонны.'}]});
 const r=iss.results[0];assert.doesNotMatch(r.text,/пока не взят/);assert.match(r.text,/Направление на Николаев разведано/);
 assert.match(r.text,/Поправка движка: Херсон: город взят к концу периода\. Условие «Херсон взят» выполнено: приказ вступит в силу со следующего хода/);
 assert(iss.journal.some(j=>j.kind==='claim'&&j.what==='Херсон'&&j.applied==='взят'));
});
await test('«Перешли границу со стороны Суджи», «взяла на изучение … в Киев», «взяли в плен» — не взятие',async()=>{
 assert.deepEqual(claims('После двухнедельной оперативной паузы российские подразделения перешли границу со стороны Суджи и начали наступление на Сумы.'),[]);
 assert.deepEqual(claims('Подразделения пересекли границу у Суджи, переправа через Днепр у Херсона не готовилась.'),[]);
 assert.deepEqual(claims('Украинская делегация взяла проект меморандума на изучение для доклада в Киев.'),[]);
 assert.deepEqual(claims('Войска взяли в плен 300 военнослужащих под Мариуполем.'),[]);
 assert.deepEqual(claims('Херсон перешёл под контроль ВС РФ.'),['Херсон']);assert.deepEqual(claims('Российские войска взяли на себя контроль над Херсоном.'),['Херсон']);assert.deepEqual(claims('Войска взяли Киев.'),['Киев']);
});
await test('Расход боезапаса сверяется с движком; в подсказке — израсходованное и пополнение',async()=>{
 run('Strategy.side("RUS").spent=56;Strategy.side("RUS").stock=290');
 const iss=verify({acts:['Сколько у нас осталось крылатых ракет?','Нанести удар'],orderDecisions:[{mode:'question',kind:'recon'},{mode:'execute',kind:'strike'}],results:[{n:1,ok:'успех',text:'Ударный резерв составляет 290 единиц (израсходовано свыше 300 ракет). Поражено 8 энергообъектов.'},{n:2,ok:'успех',text:'За неделю израсходовано 4 ед.'}]});
 assert.equal(iss.results[0].text,'Ударный резерв составляет 290 единиц. Поражено 8 энергообъектов. Поправка движка: С начала войны израсходовано 56 ед. ударного боезапаса, в резерве — 290 ед.');
 assert.doesNotMatch(iss.results[1].text,/С начала войны|израсходовано 56/);assert(iss.journal.some(j=>j.kind==='stock'&&j.n===1));
 assert.match(J('Strategy.brief()'),/УДАРНЫЙ РЕСЕРВ: RUS: 290\/600 \(с начала войны израсходовано 56, пополнение ~\d+ в неделю\)/);
});
await test('Провал операции без снабжения не делает ошибкой приказ, по цели которого шли бои',async()=>{
 const iss=J(`Game.apply({front:[{place:"Мариуполь",by:"RUS",type:"encircle",from:"Херсон"},{place:"Мариуполь",by:"RUS",type:"encircle",from:"Новоазовск"}],results:[{n:1,ok:"успех",text:"Кольцо вокруг Мариуполя сомкнуто."}]},"w","2022-03-03",[{t:"Окружить Мариуполь",k:"act"}])`);
 assert((iss.frontRejected||[]).some(f=>f.error==='Нет снабжения из исходной точки'));assert((iss.front||[]).some(f=>f.n==='Мариуполь'&&f.by==='RUS'));
 assert.notEqual(iss.results[0].ok,'ошибка');assert(!iss.results[0].error,JSON.stringify(iss.results[0]));
});
await test('Одна пометка движка на текст: вторая причина присоединяется к первой',async()=>{
 assert.equal(q('TurnFlow.amend','Текст','Первая причина.'),'Текст. Поправка движка: Первая причина.');
 assert.equal(q('TurnFlow.amend','Текст. Поправка движка: Первая причина.','Вторая причина.'),'Текст. Поправка движка: Первая причина. Вторая причина.');
 assert.equal(q('TurnFlow.amend','Текст. Поправка движка: Первая причина.','Первая причина.'),'Текст. Поправка движка: Первая причина.');
});
console.warn=warn;console.log(passed+' beta 10 tests passed');process.exit(0);
})().catch(e=>{console.error(e);process.exit(1);});
