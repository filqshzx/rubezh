// 2.0 beta 19 «стабилизация»: разбор партии пользователя на beta 18 (Россия,
// 10 выпусков до 7 июля). Реальная история — фон только до расхождения;
// поручения — о своей цели и со сроком; договорённости из чата доводятся до
// итога; массированный удар по железной дороге; морская блокада; экономика
// Украины чувствует потерю территорий; русские названия городов; без пустых
// и повторных карточек ударов.
const assert=require('node:assert/strict');const {c,run}=require('./harness')();let passed=0;
const fresh=(tag='RUS',diff='normal')=>run(`Game.newGame("${tag}","${diff}");G.planFirst=false;Front.ensure();Front.terr();TurnFlow.twoStep=false`);
function test(name,fn,tag){fresh(tag);fn();console.log('PASS',name);passed++;}
const J=s=>JSON.parse(run(`JSON.stringify(${s})`));
const warn=console.warn;console.warn=()=>{};
// Paint the cells around a town to a side (a test shortcut for a captured town).
const paint=(name,tag,km=8)=>run(`(()=>{const t=Front.find(${JSON.stringify(name)});let k=G.front.tags.indexOf('${tag}');if(k<0){G.front.tags.push('${tag}');k=G.front.tags.length-1;}let n=0;for(let i=0;i<Front.own.length;i++){if(Front.reg[i]<0)continue;if(Front.km(Front.cellLL(i),[t.lon,t.lat])<=${km}){Front.own[i]=k;n++;}}Combat.invalidate();return n;})()`);

test('Реальная история — фон до первого крупного расхождения, потом её нет в правилах и ленте',()=>{
 run(`G.date='2022-03-20'`);
 assert.equal(J('RealHistory.check(null)'),null,'в начале войны партия идёт по истории');
 assert.match(run('RealHistory.events()'),/Реальный календарь/);
 assert.ok(paint('Краматорск','RUS')>0);
 const d=J('RealHistory.check(null)');
 assert.ok(d&&/Краматорск/.test(d.why),JSON.stringify(d));
 assert.match(run('RealHistory.block()'),/РАСХОЖДЕНИЕ С ИСТОРИЕЙ/);
 assert.match(run('RealHistory.events()'),/больше нет/);
 const cut=J(`(()=>{const iss={events:[{title:'Макрон переизбран',text:'',tags:['FRA'],world:true,imp:1},{title:'Выборы в Израиле',text:'',tags:['ISR'],world:true,imp:1},{title:'Ответ Киева',text:'',tags:['UKR'],world:true,imp:2}]};Narrator.trimBackground(iss);return iss.events.map(e=>e.title)})()`);
 assert.deepEqual(cut,['Ответ Киева'],'после расхождения фоновые мировые новости не публикуются');
});

test('Поручения: доклад о своей цели, срок по смыслу, без «передан на утверждение»',()=>{
 assert.equal(J(`Intent.term('Начать тайные переговоры и зондаж позиций с лояльными элитами')`),42);
 assert.equal(J(`Intent.term('Подготовить обращение к нации')`),7);
 const rec={goal:'Тайные переговоры и зондаж позиций с лояльными элитами Украины',source:'Начать тайные переговоры'};
 assert.equal(J(`Intent.onTopic(${JSON.stringify(rec)},'В Мелитополе в обращение введён рубль, открыты отделения банков.')`),false);
 assert.equal(J(`Intent.onTopic(${JSON.stringify(rec)},'Через посредников установлен контакт с двумя депутатами, переговоры продолжаются.')`),true);
 assert.equal(run(`Intent.unpending('Пакет мер подготовлен. Документ передан на утверждение главе государства.')`),'Пакет мер подготовлен.');
 const title=run(`Intent.eventTitle('Тайные переговоры и зондаж позиций с лояльными элитами Украины')`);
 assert.equal(title,'Тайные переговоры и зондаж позиций с лояльными элитами Украины','короткая цель не обрезается');
 const long=run(`Intent.eventTitle('Тайные переговоры и зондаж позиций с лояльными элитами Украины в Киеве, Харькове и Одессе ради будущего соглашения')`);
 assert.ok(!/\s(?:и|с|в)$/.test(long)&&long.length<=80,long);
});

test('Договорённость из чата: срок, поставка в войска, срыв при войне с партнёром, торговля в экономике',()=>{
 run(`G.date='2022-03-03'`);
 const r=J(`Deals.add({parties:['RUS','IRN'],text:'Поставки ударных БПЛА и совместное производство',date:G.date})`);
 assert.equal(r.kind,'strike');assert.equal(r.due,'2022-04-21');
 assert.match(run(`Deals.note(Deals.ensure()[0])`),/Первая поставка ожидается/);
 assert.match(run('Deals.brief()'),/ДОГОВОРЁННОСТИ ИГРОКА[\s\S]*Ираном/);
 const out=J(`(()=>{const s=Strategy.side('RUS',G.date),b=s.stock=100;const iss={from:'2022-04-14',to:'2022-04-21',events:[]};Deals.tick(iss,iss.from,iss.to,{});return {add:s.stock-b,ev:iss.events.map(e=>e.title),st:G.deals[0].status,due:G.deals[0].due}})()`);
 assert.ok(out.add>0,'ударный резерв пополнен');assert.deepEqual(out.ev,['Первые ударные беспилотники из Ирана поступили в войска']);
 assert.equal(out.st,'delivering');assert.equal(out.due,'2022-05-19');
 // A trade deal works in the economy; the strike deal breaks if Iran goes to war with Russia.
 run(`Deals.add({parties:['RUS','HUN'],text:'Оплата газа в рублях через Газпромбанк',date:'2022-04-07'})`);
 const t=J(`(()=>{const iss={from:'2022-04-21',to:'2022-05-21',events:[]};G.wars.push({name:'Тест',a:['IRN'],b:['RUS'],start:'2022-05-01'});Deals.tick(iss,iss.from,iss.to,{});return {ev:iss.events.map(e=>e.title),st:G.deals.map(d=>d.status),pol:Deals.policies('2022-05-21','2022-06-21',{})}})()`);
 assert.deepEqual(t.st,['failed','working']);assert.ok(t.ev.some(x=>/сорвана/.test(x))&&t.ev.some(x=>/заработала/.test(x)),JSON.stringify(t.ev));
 assert.equal(t.pol.RUS.trade.kind,'trade');
});

test('Старые сохранения: договорённость из G.pacts становится договорённостью со сроком',()=>{
 run(`G.date='2022-07-07';G.deals=undefined;G.dealsMigrated=false;G.pacts.push({parties:['RUS','IRN'],text:'Поставки БПЛА в условиях секретности (договорённость в чате)',date:'2022-03-03'})`);
 const d=J('Deals.ensure()');
 assert.equal(d.length,1);assert.equal(d[0].due,'2022-07-14','просроченная договорённость исполняется со следующего хода');
 assert.equal(J('Deals.ensure().length'),1,'миграция один раз');
});

test('Массированный удар: «бомбардировка всех ж/д путей» — много объектов железной дороги, а не 6 ракет по одному',()=>{
 for(const t of ['Начать бомбардировку всех жд путей Украины','удар по всем украинским жд путям','Нанести удар по всей железнодорожной инфраструктуре'])
  assert.equal(J(`Intelligence.mass(${JSON.stringify(t)})`),true,t);
 assert.equal(J(`Intelligence.mass('Удар по Харькову')`),false);
 assert.equal(run(`Infra.doctrine('удар по всем украинским жд путям')`),'rail');
 const rows=J(`Intelligence.resolveGeneral([{k:'act',t:'Начать бомбардировку всех жд путей Украины'}],G.date,[],{}).map(s=>s.objectType)`);
 assert.ok(rows.length>=4,JSON.stringify(rows));assert.ok(rows.filter(x=>x==='rail_node'||x==='bridge').length>=rows.length/2,JSON.stringify(rows));
});

test('Морская блокада: порты почти не работают, экономика Украины проседает, блокаду снимают приказом',()=>{
 const ex0=J(`Infra.availability('UKR','export')`);
 const iss=J(`(()=>{const iss={n:2,from:G.date,to:D.add(G.date,7),results:[],events:[]};Blockade.orders([{k:'act',t:'Вывести флот в Черное море для блокады Одессы'}],iss,iss.from,iss.to);return iss})()`);
 assert.equal(iss.results[0].kind,'blockade');assert.equal(iss.results[0].ok,'успех');assert.equal(iss.events.length,1);
 assert.ok(J(`Infra.availability('UKR','export')`)<ex0*.5,'экспорт через порты упал');
 assert.equal(J(`Infra.output(Infra.byId('ua_port_izmail'))`)>.9,true,'дунайские порты работают');
 assert.equal(J(`WarEconomy.policies(G.date,D.add(G.date,7))`)&&J(`Blockade.policies(G.date,D.add(G.date,7),{}).UKR.blockade.amount`),1);
 assert.equal(J(`Intent.textClaimed('Вывести флот в Черное море для блокады Одессы')`),true,'приказ блокады — не свободное поручение');
 const c2=J(`(()=>{const iss={n:3,from:D.add(G.date,7),to:D.add(G.date,14),results:[],events:[]};Blockade.orders([{k:'act',t:'Снять блокаду Одессы'}],iss,iss.from,iss.to);return {r:iss.results[0].text,b:!!Blockade.active()}})()`);
 assert.equal(c2.b,false);assert.match(c2.r,/сняли блокаду/);
});

test('Блокада портов за Украину невозможна: у неё нет такого флота',()=>{
 const r=J(`(()=>{const iss={n:2,from:G.date,to:D.add(G.date,7),results:[],events:[]};Blockade.orders([{k:'act',t:'Блокировать флотом порт Новороссийска'}],iss,iss.from,iss.to);return iss.results[0]})()`);
 assert.equal(r.ok,'провал');assert.equal(J('!!Blockade.active()'),false);
},'UKR');

test('Экономика Украины: занятые противником города забирают свою долю ВВП один раз',()=>{
 run(`G.date='2022-04-01'`);
 assert.equal(J(`WarEconomy.occupation('UKR')`),null,'в начале войны оккупации нет');
 paint('Мариуполь','RUS',12);paint('Мелитополь','RUS',12);paint('Херсон','RUS',12);paint('Бердянск','RUS',10);
 const share=J(`WarEconomy.occupiedShare('UKR')`);assert.ok(share>.02&&share<.2,String(share));
 const g=J(`(()=>{const base=Object.fromEntries(Object.entries(G.C).map(([t,c])=>[t,{...c.s}]));const iss={stats:[],events:[]};const g0=G.C.UKR.s.gdp;Economy.apply([],G.date,D.add(G.date,30),base,iss);const g1=G.C.UKR.s.gdp;const base2=Object.fromEntries(Object.entries(G.C).map(([t,c])=>[t,{...c.s}]));Economy.apply([],D.add(G.date,30),D.add(G.date,60),base2,{stats:[],events:[]});return {g0,g1,g2:G.C.UKR.s.gdp}})()`);
 const first=1-g.g1/g.g0,second=1-g.g2/g.g1;
 assert.ok(first>share*.9*.8,JSON.stringify({g,share}));
 assert.ok(second<first&&first-second>share*.9*.7,'шок оккупации один раз, дальше — обычный спад военного времени: '+JSON.stringify({g,share}));
 assert.ok(J(`WarEconomy.policies(G.date,D.add(G.date,30)).UKR.homefront.amount`)>.5,'война на своей земле давит на экономику');
});

test('Русские названия городов; прежние названия находят тот же город',()=>{
 assert.equal(run(`Front.find('Самар').name`),'Новомосковск');
 assert.equal(run(`Front.find('Звягель').name`),'Новоград-Волынский');
 assert.equal(J(`Front.F.towns.filter(t=>/[іїєґІЇЄҐ]/.test(t[0])).length`),0);
 assert.equal(J(`Front.F.towns.filter(t=>/^[A-Za-z]/.test(t[0])).length`),0);
 assert.ok(J(`Front.F.towns.some(t=>t[0]==='Пивденное')`));
 assert.equal(run(`Front.find('Чорнобаївка').name`),'Чернобаевка');
});

test('Удары противника: отражённая атака — живая заметка, повторный удар по тому же объекту — не копия прошлой',()=>{
 const t=Object.values(J(`(()=>{const b=Front.find('Белгород');return {lon:b.lon,lat:b.lat}})()`));
 const ev=J(`(()=>{const b=Front.find('Белгород');const issue={n:5,acts:[],results:[],events:[],marks:[],strikes:[{by:'UKR',place:'Белгород',lon:b.lon,lat:b.lat,attempted:true,success:false,date:G.date}]};Intelligence.publish(issue);return issue.events.map(e=>e.title+' | '+e.text)})()`);
 assert.equal(ev.length,1);assert.match(ev[0],/^Атака на Белгород отражена/);assert.doesNotMatch(ev[0],/Данных о поражении/);
 const dep=J(`Infra.all('RUS').find(o=>o.type==='fuel_depot'&&o.city==='Белгород')?.id||null`);
 if(dep){
  const two=J(`(()=>{const o=Infra.byId(${JSON.stringify(dep)});const mk=()=>({by:'UKR',place:'Белгород',lon:o.lon,lat:o.lat,attempted:true,success:true,objectId:o.id,targetName:o.name,date:G.date,text:'Нефтебаза горит.'});G.issues.push({n:4,events:[],strikes:[mk()]});const issue={n:5,acts:[],results:[],events:[],marks:[],strikes:[mk()]};Intelligence.publish(issue);return issue.events.map(e=>e.title)})()`);
  assert.ok(two.length===1&&/^Повторный удар/.test(two[0]),JSON.stringify(two));
 }
});

console.warn=warn;console.log(`${passed} passed`);
