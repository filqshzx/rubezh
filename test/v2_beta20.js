// 2.0 beta 20 «ИИ-ведущий»: разбор партии пользователя на beta 19 (Россия,
// 13 выпусков до 4 июля). Каждый приказ получает видимый ответ — карточку в
// хронике и строку в докладе советника; скрытый журнал памяти помнит итоги
// разведки, договорённости и темы прошлых выпусков; противника ведёт ИИ;
// договорённость из чата закрепляет игрок; АЭС не выбирается целью сама.
const assert=require('node:assert/strict');const {c,run}=require('./harness')();let passed=0;
const fresh=(tag='RUS',diff='normal')=>run(`Game.newGame("${tag}","${diff}");G.planFirst=false;Front.ensure();Front.terr();TurnFlow.twoStep=true`);
async function test(name,fn,tag){fresh(tag);try{await fn();}finally{run('TurnFlow.twoStep=false');}console.log('PASS',name);passed++;}
const J=s=>JSON.parse(run(`JSON.stringify(${s})`));
const kind=sys=>/ЭТАП 1 ИЗ 2/.test(sys)?'plan':/автор выпуска/.test(sys)?'story':/интерпретатор/.test(sys)?'intent':/редактор газеты/.test(sys)?'editor':/арбитр условий/.test(sys)?'arbiter':/секретарь переговоров/.test(sys)?'secretary':/дипломатическом чате|главный советник/.test(sys)?'chat':'main';
const mock=(answers)=>{const calls=[];c.AI={hasKey:()=>false,call:async(k,p)=>{const sys=p.system||'',w=kind(sys);calls.push({w,sys,p:p.prompt||''});
 if(w==='intent')return {data:{orders:[]}};if(w==='editor')return {data:{items:[]}};if(w==='arbiter')return {data:{reviews:[]}};
 const a=answers[w]||{};return {model:w,data:JSON.parse(JSON.stringify(typeof a==='function'?a(p):a))};}};return calls;};
(async()=>{
const warn=console.warn;console.warn=()=>{};
const RECON='Организовать разведку ГРУ и ФСБ, чтобы установить местоположение президента Украины Зеленского в Киеве';
await test('Каждый приказ — карточка в хронике и строка в докладе советника; разведка по человеку — ответ ИИ и запись в журнале',async()=>{
 run(`G.drafts=[{k:'act',t:${JSON.stringify(RECON)}},{k:'act',t:'Взять Купянск'}]`);
 const calls=mock({plan:{decisions:[{n:1,mode:'execute',kind:'recon',goal:'местоположение Зеленского'},{n:2,mode:'execute',kind:'ground',targets:['Купянск'],from:'Валуйки',groundType:'offensive'}],plan:[{by:'RUS',axis:'Купянск',target:'Купянск'}],front:[{place:'Купянск',by:'RUS',from:'Валуйки'}]},
  story:{headline:'Купянск',results:[{n:1,ok:'частично',title:'ГРУ вышло на след Зеленского',text:'Агентура установила, что президент ночует в защищённых пунктах на Печерске и меняет их каждые двое суток. Точное место на завтра не известно.',advice:'Данные свежие, но неточные: можно продолжить наблюдение или готовить операцию.'},{n:2,ok:'успех',title:'Купянск взят',text:'Войска заняли Купянск.',advice:'Город наш, нужен гарнизон.'}],
   events:[{date:'2022-02-27',title:'Над Купянском поднят флаг',text:'Российские части вошли в Купянск без боя, мэр города остался на месте.',tags:['RUS','UKR'],orders:[2]}],advisor_report:'Владимир Владимирович, за период главное — Купянск и первые данные о Зеленском.',
   ledger:[{op:'add',kind:'intel',title:'Зеленский в Киеве',text:'Ночует в защищённых пунктах на Печерске, меняет их каждые двое суток; уверенность средняя.',parties:['UKR']}]}});
 const iss=JSON.parse(JSON.stringify(await run('Game.runTurn("w")')));
 const story=calls.find(x=>x.w==='story');assert.match(story.sys,/КАЖДЫЙ ПРИКАЗ ПОЛУЧАЕТ ОТВЕТ/);assert.match(story.sys,/ЖУРНАЛ ПАМЯТИ \(ledger\)/);assert.match(story.p,/ЖУРНАЛ ПАМЯТИ ПАРТИИ/);
 const card=iss.events.find(e=>e.orderCard);assert.ok(card,JSON.stringify(iss.events.map(e=>e.title)));
 assert.equal(card.title,'ГРУ вышло на след Зеленского');assert.deepEqual(card.orders,[1]);assert.match(card.text,/Печерске/);
 assert.equal(iss.events.filter(e=>e.orderCard).length,1,'приказ 2 рассказан заметкой — своей карточки нет');
 assert.ok(!(J('G.intelligence.reports')||[]).some(r=>/Разведка района Киев/.test(r.title)),'шаблонной сводки по району нет');
 const m=J('G.threads.adv.msgs').at(-1);assert.ok(m.report,'доклад советника');assert.match(m.text,/^Владимир Владимирович/);assert.match(m.text,/1\. «Организовать разведку/);assert.match(m.text,/2\. «Взять Купянск» — успех/);assert.match(m.text,/продолжить наблюдение/);
 const L=J('G.ledger');assert.ok(L.items.some(i=>i.kind==='intel'&&/Печерске/.test(i.text)&&i.src==='ai'));
 // The advisor knows it next time; a foreign leader does not.
 assert.match(run('Ledger.brief({topics:false})'),/Печерске/);assert.doesNotMatch(run(`Ledger.brief({topics:false,only:['TUR']})`),/Печерске/);
});
await test('Повтор темы прошлых выпусков (HIMARS) без нового повода убирается из ленты',async()=>{
 run(`G.issues.push({n:G.issues.length+1,from:'2022-02-24',to:'2022-03-03',events:[{date:'2022-03-01',title:'США передадут Украине системы HIMARS',text:'Пентагон объявил о поставке.',tags:['USA','UKR'],world:true,imp:2}],results:[],acts:[]});Ledger.remember(G.issues.at(-1))`);
 assert.match(run('Ledger.brief()'),/ТЕМЫ ПРОШЛЫХ ВЫПУСКОВ[^]*HIMARS/);
 const out=J(`(()=>{const iss={n:G.issues.length+1,from:'2022-03-03',to:'2022-03-10',front:[],events:[{date:'2022-03-05',title:'Первые HIMARS прибыли на фронт',text:'Ответ на наступление.',tags:['USA','UKR'],world:true,imp:2,cause:'ответ на наступление'},{date:'2022-03-06',title:'Шольц объявил спецфонд бундесвера',text:'Берлин увеличит расходы.',tags:['DEU'],world:true,imp:2},{date:'2022-03-07',title:'HIMARS ударили по складу',text:'Склад уничтожен.',tags:['UKR'],world:true,imp:2,orders:[1]}]};Ledger.dedupe(iss);return {t:iss.events.map(e=>e.title),r:iss.repeats};})()`);
 assert.deepEqual(out.t,['Шольц объявил спецфонд бундесвера','HIMARS ударили по складу']);assert.deepEqual(out.r,['Первые HIMARS прибыли на фронт']);
});
await test('Противника ведёт ИИ: при замысле периода движок не планирует наступлений противника сам',async()=>{
 run(`G.date='2022-04-10';G.front.weekPlan={from:'2022-04-10',to:'2022-04-17',rows:[],host:true}`);
 assert.equal(J(`EnemyAI.plans('2022-04-12',7,[]).length`),0);
 assert.equal(run(`EnemyAI.hostLeads('2022-04-12')`),true);
 run(`Tempo.setPlan([{by:'UKR',target:'Херсон',axis:'юг'}],'2022-04-10','2022-04-17')`);assert.equal(J('G.front.weekPlan.host'),true);
 run(`delete G.front.weekPlan`);assert.equal(run(`EnemyAI.hostLeads('2022-04-12')`),false);
});
await test('АЭС не выбирается целью сама — только когда приказ её называет',async()=>{
 const types=J(`Infra.pick('UKR',{n:12,doctrine:'energy',seed:'x'}).map(o=>o.type)`);assert.ok(types.length&&!types.includes('npp'),JSON.stringify(types));
 const named=J(`Infra.pick('UKR',{n:12,doctrine:'energy',seed:'x',npp:true}).map(o=>o.type)`);assert.ok(named.includes('npp'),JSON.stringify(named));
});
await test('Названия: «Саперна Слобидка» — «Саперная Слободка»; одна конференция на один круг стран',async()=>{
 assert.equal(run(`Front.ruName('Саперна Слобидка')`),'Саперная Слободка');
 const conf={conferences:[{title:'Переговоры в Стамбуле',members:['TUR','UKR'],host:'TUR',text:'Приглашаем делегации в Стамбул.'}]};
 run(`Game.apply(${JSON.stringify(conf)},'w','2022-03-03',[])`);run(`Game.apply(${JSON.stringify({conferences:[{title:'Стамбульская конференция',members:['UKR','TUR'],host:'TUR',text:'Ждём ответа по гуманитарным коридорам.'}]})},'w','2022-03-10',[])`);
 const g=J(`Object.values(G.threads).filter(t=>/^g_/.test(t.id)).map(t=>t.msgs.length)`);assert.equal(g.length,1,JSON.stringify(g));assert.ok(g[0]>=3);
});
await test('Договорённость из чата закрепляет игрок: совместное производство в Казани идёт по сроку и с объёмом',async()=>{
 run(`Game.threadFor('IRN');Game.post('c_IRN','ME','Предлагаю наладить совместное производство ударных дронов в Казани');Game.post('c_IRN','IRN','Без проблем, в Казани организуем совместное производство.')`);
 mock({chat:{replies:[{from:'IRN',text:'Договорились, инженеры вылетают.'}],deal:{parties:['RUS','IRN'],text:'совместное производство дронов в Казани'}},
  secretary:{ok:true,title:'Совместное производство дронов в Казани',text:'Иран и Россия налаживают сборку ударных дронов в Казани',kind:'production',parties:['RUS','IRN'],due:'2022-05-01',end:null,qty:'до 50 дронов в месяц',every_days:30,count:null}});
 await run(`Game.chat('c_IRN','Значит, договорились?')`);
 assert.equal(J('(G.deals||[]).length'),0,'ответ модели сам договорённость не записывает');assert.ok(J('G.threads.c_IRN.msgs.at(-1).dealHint'));
 const deal=JSON.parse(JSON.stringify(await run(`Deals.fix('c_IRN')`)));assert.equal(deal.kind,'production');assert.equal(deal.goods,'strike');assert.equal(deal.due,'2022-05-01');
 assert.match(J('G.threads.c_IRN.msgs.at(-1).text'),/^Договорённость закреплена: .*Первая продукция ожидается к 1 мая 2022/);
 assert.ok(J('G.ledger.items').some(i=>i.kind==='agreement'&&i.deal===deal.id&&/50 дронов/.test(i.qty)));
 const iss={n:9,from:'2022-04-28',to:'2022-05-05',events:[],results:[],acts:[]};run(`G.date='2022-05-05';globalThis.__iss=${JSON.stringify(iss)};Deals.tick(__iss,'2022-04-28','2022-05-05',{})`);
 const ev=J('__iss.events');assert.equal(ev.length,1);assert.match(ev[0].title,/Совместное с Ираном производство дало первую продукцию/);
 assert.match(run('Deals.brief()'),/производство идёт: 1 партия, всего пришло \+\d+ ед\. ударного резерва, следующая к 31 мая 2022 \(объём: до 50 дронов в месяц\)/);
 // No talk of a deal: the secretary says so, nothing recorded.
 mock({secretary:{ok:false,why:'Иран только обещал подумать'}});run(`Game.threadFor('TUR');Game.post('c_TUR','ME','Продадите нам зерно?')`);
 assert.equal(await run(`Deals.fix('c_TUR')`),null);assert.match(J('G.threads.c_TUR.msgs.at(-1).text'),/^Договорённость не закреплена: Иран только обещал подумать/);
});
await test('Потеря города — «Потери на фронте», а не «украинские войска установили контроль»',async()=>{
 const t=run(`TurnFlow.summaryText([{name:'Вольнянск',tags:['UKR'],title:'Установлен контроль: Вольнянск',pop:15000}])`);
 assert.match(t,/оставлены Вольнянск — теперь под контролем украинских войск/);
});
await test('Сложная сложность — намного строже, нормальная — благосклонна; сложность видит и автор выпуска',async()=>{
 run(`G.diff='hard'`);assert.match(run('Game.diffText()'),/БЕСПОЩАДНЫЙ РЕАЛИЗМ/);run(`G.diff='normal'`);assert.match(run('Game.diffText()'),/МИР БЛАГОСКЛОНЕН/);
 run(`G.drafts=[{k:'act',t:'Провести обращение к нации'}]`);const calls=mock({plan:{},story:{results:[{n:1,ok:'успех',text:'Обращение показали все каналы, его обсуждает страна.'}]}});await run('Game.runTurn("w")');
 assert.match(calls.find(x=>x.w==='story').sys,/МИР БЛАГОСКЛОНЕН/);
});
console.warn=warn;console.log(`v2_beta20: ${passed} passed`);process.exit(0);
})().catch(e=>{console.error(e);process.exit(1);});
