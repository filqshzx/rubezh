// 2.0 beta 2: разбор первого корпусного прогона. Заявления о захвате по
// частям предложения, недозаявленные взятия, старые взятия, удары, статистика.
const assert=require('node:assert/strict');const {c,run}=require('./harness')();let passed=0;
const fresh=()=>run('Game.newGame("RUS","normal");G.planFirst=false;Front.ensure();Front.terr()');
async function test(name,fn){fresh();await fn();console.log('PASS',name);passed++;}
const claims=(s,by='RUS',front='[]')=>JSON.parse(run(`JSON.stringify(TurnFlow.claimsIn(${JSON.stringify(s)},${JSON.stringify(by)},{from:G.date,to:D.add(G.date,7),front:${front},terr:[]}).map(x=>({t:x.t.name,by:x.by,need:x.need,ok:x.ok,stale:!!x.stale,denied:!!x.denied})))`));
const verify=(results,events=[],front='[]')=>JSON.parse(run(`JSON.stringify((()=>{const iss={from:G.date,to:D.add(G.date,7),front:${front},terr:[],events:${JSON.stringify(events)},results:${JSON.stringify(results)},journal:[]};TurnFlow.verify(iss);return iss;})())`));
(async()=>{
await test('Деепричастие «взяв под контроль» — заявление; «бреши в обороне ВСУ» не делают ВСУ действующей стороной',()=>{
 const x=claims('Используя эффект внезапности и открытые бреши в обороне ВСУ, войска добились глубоких прорывов, взяв под контроль Мелитополь и блокировав Чернигов и Конотоп на севере.');
 const m=x.find(r=>r.t==='Мелитополь');assert(m,JSON.stringify(x));assert.equal(m.by,'RUS');assert.equal(m.need,'captured');assert.equal(m.ok,false);
 for(const n of ['Чернигов','Конотоп']){const r=x.find(r=>r.t===n);assert(r,n);assert.equal(r.need,'encircled');assert.equal(r.by,'RUS');}
});
await test('Цель, отрицание и чужая оборона не считаются заявлением о взятии',()=>{
 for(const s of ['Войска перегруппировались, чтобы взять Харьков.','ВСУ отбили штурм Харькова.','Удержать Изюм не удалось.','Активные действия под Донецком приостановлены, подразделения ведут позиционные бои.'])assert.deepEqual(claims(s),[],s);
 const x=claims('Взяли Купянск, но штурм Харькова провалился.');assert.deepEqual(x.map(r=>r.t),['Купянск']);
 assert.deepEqual(claims('Харьков, второй по величине город страны, взят.').map(r=>r.t),['Харьков']);
 assert.equal(claims('Мелитополь остаётся под контролем ВСУ.')[0].ok,true,'удержание своей стороной подтверждается картой');
});
await test('«Был» не находит город «Біла»; ударения в названиях убраны',()=>{
 assert.deepEqual(run('JSON.stringify(TurnFlow.targets("к 2 марта город был взят").map(t=>t.name))'),'[]');
 assert.equal(run('Front.F.towns.filter(t=>/\\u0301/.test(t[0]+t[4])).length'),0);assert.equal(run('Front.find("Алексеевка")?.name'),'Алексеевка');
});
await test('Взятие, о котором текст молчит или говорит «не удалось», исправляется по карте',()=>{
 assert.equal(run('Front.capture(Front.find("Ковель"),"RUS",null,{from:"Беларусь"})?.state.status'),'captured');
 const front='[{n:"Ковель",by:"RUS",state:"captured"}]';
 const iss=verify([{n:1,ok:'частично',text:'Передовые колонны перешли границу. До самого Ковеля за первую неделю дойти не удалось, бои идут севернее города.'}],[],front);
 const r=iss.results[0];assert(!/дойти не удалось/.test(r.text),r.text);assert.match(r.text,/Поправка движка: Ковель: город взят к концу периода\./);assert.match(r.reportedText,/дойти не удалось/);assert.equal(r.ok,'частично');
 assert(iss.journal.some(j=>j.kind==='claim'&&j.what==='Ковель'&&j.applied==='взят'&&j.n===1),JSON.stringify(iss.journal));
 assert.deepEqual(claims('Первый штурм Ковеля не удался, но к 2 марта город был взят.','RUS',front),[],'предложение само рассказывает исход');
 assert.equal(claims('ВСУ отбили штурм Ковеля.','RUS',front)[0]?.denied,true,'оборона ВСУ опровергнута взятием');
});
await test('Старое взятие: ссылка на прошлое остаётся, новая «победа» вырезается молча, без поправки в тексте',()=>{
 const iss=verify([{n:1,ok:'успех',text:'Харьков взят. Белгород и Донецк перешли под контроль ВС РФ.'}]);
 const [a]=iss.results;assert(!/Белгород/.test(a.text),a.text);assert.match(a.text,/Поправка движка: Харьков/);assert(!/уже был под контролем/.test(a.text));
 const iss2=verify([{n:2,ok:'успех',text:'Войска продвинулись к Волновахе. Взятый ранее Донецк стал тыловой базой.'}],[],'[]');
 assert.match(iss2.results[0].text,/Взятый ранее Донецк/);assert(!/Поправка движка/.test(iss2.results[0].text));// 2.0 beta 9: ссылка на прошлое верна как написана — в журнале «без правки».
 assert(iss2.journal.some(j=>j.what==='Донецк'&&j.applied==='без правки'&&/ссылается на прошлое/.test(j.reason)),JSON.stringify(iss2.journal));
 assert(iss.journal.some(j=>j.what==='Белгород'&&j.applied==='уже был под контролем'&&/город уже был под контролем до этого периода/.test(j.reason)));
});
await test('Факты приказа: дальняя цель — направление с расстоянием, «уже под контролем» — не застрявший участок',()=>{
 const t=run('WarReport.facts({acts:["Наступать везде"],front:[{n:"Львов",by:"RUS",state:"advancing"},{n:"Харьков",by:"RUS",state:"assault"},{n:"Одесса",by:"RUS",state:"advancing",type:"landing"}],frontRejected:[{place:"Донецк",by:"RUS",reason:"уже под контролем этой стороны"}]},"Наступать везде").text');
 assert.match(t,/Продвижение к целям: Львов \(~\d+ км\)/,t);assert.match(t,/Штурм: Харьков/);assert.match(t,/Высадка \(плацдарм на берегу\): Одесса/);assert(!/Бои и продвижение|не продвинул|уже под контролем/.test(t),t);
 assert(!run('Tempo.estimate(Front.find("Одесса"),"RUS").unreachable'),'дальний город достижим по суше, просто далеко');
 const r=run('(()=>{const issue={acts:["Создать сухопутный коридор в Крым через Мелитополь и Бердянск"],front:[{n:"Мелитополь",by:"RUS",state:"assault"}],frontRejected:[],maneuvers:[],orderDecisions:[{mode:"execute",kind:"ground"}],results:[{n:1,ok:"успех",text:""}]};WarReport.result(issue.results[0],issue);return issue.results[0];})()');
 assert(!/смыкания флангов/.test(r.text),r.text);assert.match(r.text,/Мелитополь/);
});
await test('Удары: тип цели из приказа, третья страна, мосты массово, «ударить по Ковелю» — не ракетный удар',()=>{
 c.acts=['Ударить по штабу противника в Киеве','Ударить по складу боеприпасов под Харьковом','Разбомбить все мосты через Днепр','Ударить ракетами по Варшаве','Пройти через Беларусь и ударить по Ковелю'].map(t=>({k:'act',t}));
 const rows=run('Intelligence.resolveGeneral(acts,G.date,[],{strike_targets:[]})');
 const by=n=>rows.filter(r=>r.n===n);
 assert.equal(by(1)[0].objectType,'command');assert.match(by(1)[0].targetName,/Узел связи Киева/);
 assert.equal(by(2)[0].objectType,'ammo_depot');assert.equal(by(2)[0].place,'Харьков');
 assert(by(3).length>=3&&by(3).every(r=>r.objectType==='bridge'&&r.mass),JSON.stringify(by(3).map(r=>r.targetName)));
 assert.equal(by(4)[0].thirdParty,'POL');assert.match(by(4)[0].error,/Польша.*нет войны/);
 assert.equal(by(5).length,0);
 assert.equal(run('Intelligence.mass("Нанести удар по энергосистеме противника, чтобы обесточить города")'),true);
 assert.equal(run('JSON.stringify(Infra.typeHint("удар по энергосистеме"))'),'["tpp","hesp","substation"]');
});
await test('Удар по третьей стране: текст ИИ и новости о нём убраны, причина понятна; запас ударных средств в цифрах',()=>{
 c.acts=['Ударить ракетами по Варшаве','Нанести удар по НПЗ в Кременчуге'].map(t=>({k:'act',t}));
 const iss=run(`Game.apply({front:[],events:[{title:"Ракетный удар по Варшаве",text:"Ракеты поразили объекты в Варшаве.",tags:["POL"]},{title:"НАТО созывает саммит",text:"Альянс расценил нападение на Польшу как агрессию.",tags:["USA"]}],results:[{n:1,ok:"успех",text:"Ракеты поразили объекты в Варшаве."},{n:2,ok:"успех",text:"НПЗ поражён, начался пожар."}]},"w",D.add(G.date,7),acts)`);
 const [a,b]=iss.results;assert.equal(a.ok,'ошибка');assert.match(a.text,/Польша/);assert(!/поразили/.test(a.text),a.text);
 assert(!iss.events.some(e=>/Варшав|НАТО созывает/.test(e.title)),JSON.stringify(iss.events.map(e=>e.title)));
 assert.match(b.details,/Ударный боезапас: израсходовано 6 ед\., в резерве — \d+ ед\./,b.details);
});
await test('Поправки показателей одной страны — одна строка журнала; абсурдное число срезается до границы коридора',()=>{
 const iss=run('Game.apply({front:[],stats:[{tag:"RUS",inf:40,gdp:1500,st:20}]},"w",D.add(G.date,7),[])');
 const rows=iss.journal.filter(j=>j.kind==='stat'&&/^Россия/.test(j.what));assert.equal(rows.length,1,JSON.stringify(iss.journal));
 assert.match(rows[0].what,/инфляция/i);assert.match(rows[0].reason,/коридора/);
 const inf=iss.stats.find(s=>s.tag==='RUS'&&s.f==='inf');assert(inf&&inf.to>inf.from,'инфляция растёт в сторону заявленного, а не остаётся на расчёте: '+JSON.stringify(inf));
 assert.equal(run('G.journal.filter(r=>r.kind==="stat"&&r.issue===G.issues.at(-1).n&&/^Россия/.test(r.what)).length'),1);
});
await test('Предпроверка приказов для ИИ: недостижимое, уже взятое, удар по третьей стране; остановка наступления — без предупреждений',()=>{
 c.acts=['Захватить Львов к концу недели','Ударить ракетами по Варшаве','Остановить все наступления под Донецком, но продолжать на юге','Взять Донецк'].map(t=>({k:'act',t}));
 const p=run('Tempo.precheck(acts,7)');
 assert.match(p,/1\. Львов: ~\d+ км/);assert.match(p,/2\. Варшава — территория государства «Польша»/);assert(!/^3\./m.test(p),p);assert.match(p,/4\. Донецк уже под контролем/);
});
await test('Отчёт корпуса: исходный текст ИИ, операции, удары без undefined, общие поправки один раз на ход',()=>{
 const fs=require('fs'),path=require('path');run(fs.readFileSync(path.join(__dirname,'../src/corpus.js'),'utf8'));
 const iss='({acts:["Ударить ракетами по Варшаве","Взять Харьков"],results:[{n:1,ok:"ошибка",text:"Удар не наносился",reportedText:"Ракеты поразили Варшаву"},{n:2,ok:"частично",text:"Бои"}],strikes:[{n:1,error:"нет войны"}],front:[{n:"Харьков",by:"RUS",state:"assault"}],frontRejected:[],journal:[{kind:"stat",what:"Россия: инфляция",reason:"коридор",applied:"9"},{kind:"claim",n:2,what:"Харьков",reason:"штурм продолжается",applied:"штурм"}],stats:[{tag:"RUS",f:"inf",from:8.7,to:9}],events:[]})';
 const d1=run(`Corpus.digest(${iss},1)`),d2=run(`Corpus.digest(${iss},2)`),sh=run(`Corpus.shared(${iss})`);
 assert.equal(d1.reported,'Ракеты поразили Варшаву');assert.match(d1.strikes[0],/цель не определена: ошибка/);assert(!JSON.stringify(d1).includes('undefined'));
 assert.equal(d1.journal.length,0);assert.equal(d2.journal.length,1);assert.match(d2.ops[0],/Харьков — RUS: assault/);
 assert.equal(sh.corrections.length,1);assert.match(sh.stats[0],/inf: 8.7 → 9/);
});
console.log(passed+' beta2 tests passed');
})().catch(e=>{console.error(e);process.exit(1);});
