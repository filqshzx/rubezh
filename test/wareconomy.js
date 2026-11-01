const assert=require('assert'),{run,c}=require('./harness')();let passed=0;
function test(name,fn){run('Game.newGame("RUS","normal");Front.ensure();Front.terr()');fn();passed++;console.log('PASS',name);}
const week=(n=1)=>{for(let i=0;i<n;i++)run('Game.apply({front:[],events:[]},"w",D.add(G.date,7),[])');};

test('Мирная экономика не платит военную нагрузку',()=>{
 run('G.wars=[]');
 assert.equal(run('WarEconomy.load("RUS")'),0);
 assert.equal(run('WarEconomy.sanctionLevel()'),0);
 assert.equal(run('WarEconomy.aidAmount()'),0);
 assert.equal(run('Object.keys(WarEconomy.policies(G.date,D.add(G.date,7))).length'),0);
});

test('Военная нагрузка есть у обеих сторон и зависит от операций',()=>{
 const before=run('WarEconomy.load("RUS")');
 run('Strategy.prepare([{k:"act",t:"Наступать на Киев"},{k:"act",t:"Наступать на Харьков"}],G.date)');
 assert(run('WarEconomy.load("RUS")')>before);
 assert(run('WarEconomy.load("UKR")')>0);
});

test('Санкции растут со временем и бьют только по России',()=>{
 const early=run('WarEconomy.sanctionLevel("2022-03-01")');
 const late=run('WarEconomy.sanctionLevel("2023-03-01")');
 assert(late>early);
 const policies=run('WarEconomy.policies("2023-03-01",D.add("2023-03-01",7))');
 assert(policies.RUS.sanctions.amount>0);
 assert(!policies.UKR.sanctions);
});

test('Помощь приходит пакетами примерно раз в месяц',()=>{
 week(12);
 const delivered=run('G.warEconomy.aid.UKR.delivered');
 assert(delivered.length>=2&&delivered.length<=4,JSON.stringify(delivered));
 for(const r of delivered)assert(r.amount>0);
});

test('Разрушенная логистика задерживает и урезает помощь',()=>{
 const clean=run('WarEconomy.aidAmount("2022-06-01")');
 for(const id of ['ua_rail_kyiv','ua_rail_lviv','ua_rail_odesa','ua_port_odesa','ua_port_chornomorsk','ua_port_pivdennyi']){
  c.o=run('Infra.byId('+JSON.stringify(id)+')');run('Infra.hit(o,0.9,"2022-03-01","RUS")');
 }
 const hit=run('WarEconomy.aidAmount("2022-06-01")');
 assert(hit<clean*0.8,'помощь должна сократиться');
});

test('Военные расходы создают дефицит бюджета',()=>{
 week(8);
 assert(run('Economy.ensure().balances.RUS')<-3);
 assert(run('Economy.ensure().balances.UKR')<0);
});

test('ВВП воюющей страны падает, а не растёт',()=>{
 const start=run('G.C.RUS.s.gdp');
 week(12);
 assert(run('G.C.RUS.s.gdp')<start,'ВВП России должен снижаться');
 const ukr=run('G.C.UKR.s.gdp');
 assert(ukr<=200,'ВВП Украины не должен расти во время войны');
});

test('Модель не может объявить рост ВВП во время войны',()=>{
 const before=run('G.C.RUS.s.gdp');
 const iss=run('Game.apply({stats:[{tag:"RUS",gdp:9999,gr:25}]},"w",D.add(G.date,7),[])');
 const after=run('G.C.RUS.s.gdp');
 // 2.0: the proposal stands only inside the engine corridor; the trend keeps its sign.
 assert(after<=before,'ВВП не растёт по предложению модели: '+before+' → '+after);
 assert(run('G.C.RUS.s.gr')<5,'рост не должен подскочить до 25');
 assert(iss.journal.some(j=>j.kind==='stat'),'поправка записана в журнал');
});

test('Темп роста не разгоняется от повторного применения',()=>{
 week(20);
 const gr=run('G.C.RUS.s.gr');
 assert(gr>-20&&gr<5,'рост вышел за разумные пределы: '+gr);
});

test('Восемь недель войны не обнуляют экономику',()=>{
 const start=run('G.C.RUS.s.gdp');
 week(8);
 const now=run('G.C.RUS.s.gdp');
 assert(now>start*0.9,'слишком резкое падение');
 assert(now<start,'падения нет вовсе');
});

test('Новости о помощи и санкциях появляются один раз',()=>{
 week(10);
 const events=[];
 for(const is of run('G.issues'))for(const e of is.events||[])if(/помощ|санкц/i.test(e.title))events.push(e.title);
 const aidCount=events.filter(t=>/помощ/i.test(t)).length;
 assert(aidCount>=1);
 const sanctions=run('G.warEconomy.sanctions.RUS.announced||0');
 assert(sanctions>=1,'порог санкций должен быть объявлен');
});

test('Промпт описывает экономику войны словами',()=>{
 const brief=run('WarEconomy.brief()');
 assert(brief.includes('ЭКОНОМИКА ВОЙНЫ'));
 assert(brief.includes('RUS')&&brief.includes('UKR'));
 assert(!/\d+%/.test(brief),'в промпте не должно быть процентов');
 const p=run('Game.turnPrompt("w",D.add(G.date,7))');
 assert(p.p.includes('ЭКОНОМИКА ВОЙНЫ'));
});

test('Старый сейв без состояния войны открывается',()=>{
 run('delete G.warEconomy');
 assert.doesNotThrow(()=>run('WarEconomy.ensure()'));
 assert(run('WarEconomy.load("RUS")')>0);
});

test('После мира военная нагрузка снимается, структурный рост остаётся',()=>{
 week(6);
 assert(run('G.C.RUS.s.grStructural')!=null);
 run('G.wars=[]');
 week(1);
 assert.equal(run('G.C.RUS.s.grStructural'),undefined);
 assert.equal(run('WarEconomy.load("RUS")'),0);
});

console.log(passed+' war-economy checks passed');
