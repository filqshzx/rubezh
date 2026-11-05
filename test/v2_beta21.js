// 2.0 beta 21: разбор партии пользователя на beta 20 (Россия, 11 выпусков до
// 5 мая). Шаблоны движка мешали ИИ («Артиллерия под Фастовом: цели не
// обнаружены — удар не наносился», «Удар: Узел связи Киева… поражение целей
// не подтверждено», «Контроль: Фастов» при Фастове, отбитом ВСУ); точка
// кампании в СМИ стояла в украинской части Донецкой области (движок угадал
// регион по «Донбассу» в приказе); об одном приказе выходили две карточки.
// Теперь тексты и точки — только ИИ, движок считает молча.
const assert=require('node:assert/strict');const {c,run}=require('./harness')();let passed=0;
const fresh=(tag='RUS',diff='normal')=>run(`Game.newGame("${tag}","${diff}");G.planFirst=false;Front.ensure();Front.terr();TurnFlow.twoStep=true`);
async function test(name,fn,tag){fresh(tag);try{await fn();}finally{run('TurnFlow.twoStep=false');}console.log('PASS',name);passed++;}
const J=s=>JSON.parse(run(`JSON.stringify(${s})`));
const kind=sys=>/ЭТАП 1 ИЗ 2/.test(sys)?'plan':/автор выпуска/.test(sys)?'story':/интерпретатор/.test(sys)?'intent':/редактор газеты/.test(sys)?'editor':/арбитр условий/.test(sys)?'arbiter':'other';
const mock=(answers)=>{const calls=[];c.AI={hasKey:()=>false,call:async(k,p)=>{const sys=p.system||'',w=kind(sys);calls.push({w,sys,p:p.prompt||''});
 if(w==='intent')return {data:{orders:[]}};if(w==='editor')return {data:{items:[]}};if(w==='arbiter')return {data:{reviews:[]}};
 const a=answers[w]||{};return {model:w,data:JSON.parse(JSON.stringify(typeof a==='function'?a(p):a))};}};return calls;};
(async()=>{
const warn=console.warn;console.warn=()=>{};
const MEDIA='Подключить все медиаресурсы для поднятия патриотического духа. Подготовить к выпуску кино и игры о ситуации на Донбассе.';
await test('Точка события — место от ИИ: кампания в СМИ в Москве, а не в Донецкой области; без места — без точки',async()=>{
 run(`G.drafts=[{k:'act',t:${JSON.stringify(MEDIA)}}]`);
 const calls=mock({plan:{decisions:[{n:1,mode:'execute',kind:'initiative',goal:'патриотическая кампания'}],front:[]},
  story:{headline:'Кампания',results:[{n:1,ok:'успех',title:'Патриотический подъём: телеканалы перестроили вещание',text:'Федеральные телеканалы и Фонд кино начали отбор фильмов и игр о Донбассе, президент обратился к гражданам Украины.',advice:'Эффект проявится через несколько недель.',place:{name:'Москва',lat:55.75,lon:37.62}}],
   events:[{date:'2022-02-27',title:'Рубль упал до нового минимума',text:'Курс на бирже превысил 100 рублей за доллар.',tags:['RUS'],imp:2,place:null}],advisor_report:'Кампания запущена.'}});
 const iss=JSON.parse(JSON.stringify(await run('Game.runTurn("w")')));
 assert.match(calls.find(x=>x.w==='story').sys,/ТОЧКА НА КАРТЕ/);assert.ok(iss.aiPlaces);
 const card=iss.events.find(e=>e.orderCard);assert.ok(card,JSON.stringify(iss.events.map(e=>e.title)));assert.equal(card.place.name,'Москва');
 const p=J(`Experience.place(G.issues.at(-1).events.find(e=>e.orderCard),G.issues.at(-1))`);assert.ok(p&&p.lat>55&&p.lon>37,JSON.stringify(p));
 assert.equal(J(`Experience.place(G.issues.at(-1).events.find(e=>/Рубль/.test(e.title)),G.issues.at(-1))`),null);
 // An old issue keeps the engine's guess.
 const old=J(`Experience.place({title:'Кампания',text:'Фильмы о Донбассе.'},{n:1,events:[],front:[]})`);assert.ok(old&&/Донецк/.test(old.name),JSON.stringify(old));
});
await test('Разбор места: объект, строка, пусто, нулевые координаты',async()=>{
 assert.deepEqual(J(`Game.placeOf({place:{name:'Киев',lat:50.45,lon:30.52}})`),{name:'Киев',lat:50.45,lon:30.52});
 assert.deepEqual(J(`Game.placeOf({place:'Стамбул'})`),{name:'Стамбул'});
 assert.equal(J(`Game.placeOf({place:null})`),null);assert.equal(J(`Game.placeOf({place:{name:'',lat:0,lon:0}})`),null);
});
await test('Шаблоны движка не выходят в хронику: не переписанная ИИ карточка уходит, сводка фронта — в доклад советника',async()=>{
 const out=J(`(()=>{const iss={n:9,from:'2022-04-21',to:'2022-04-28',acts:['Ударить по узлу связи в Киеве'],results:[{n:1,ok:'частично',title:'Удар по подземным объектам Киева: бункеры устояли',text:'Бетонобойные ракеты поразили вход в командный пункт, но нижние ярусы уцелели.'}],events:[
  {date:'2022-04-22',title:'Удар: Узел связи Киева',text:'Россия: нанесён удар по городу Киев. Поражение целей не подтверждено.',tags:['RUS'],imp:2,strikeVerified:true},
  {date:'2022-04-23',title:'Атака на Донецк отражена',text:'Украина пыталась нанести удар по городу Донецк. ПВО отразила атаку, серьёзных разрушений нет.',tags:['UKR'],imp:1,strikeVerified:true},
  {date:'2022-04-24',title:'Изменения на фронте: Северодонецк',text:'Донбасс: под контролем российских войск — Северодонецк.',tags:['RUS'],imp:2,frontVerified:true,frontSummary:true},
  {date:'2022-04-25',title:'С конвейера сошли первые дроны',text:'Живой текст ИИ.',tags:['RUS','IRN'],imp:2,dealId:'d1',rewritten:true},
  {date:'2022-04-26',title:'Поставки: Иран',text:'По договорённости поставлено 20 ед.',tags:['RUS','IRN'],imp:2,dealId:'d2'},
  {date:'2022-04-26',title:'Пентагон ускоряет переброску гаубиц',text:'Министерство обороны США начало доставку.',tags:['USA'],imp:2,world:true}]};
  const k=Answers.quiet(iss);Answers.cards(iss);return {k,titles:iss.events.map(e=>e.title),front:iss.frontDigest,asides:iss.asides,hidden:iss.engineCards.map(e=>e.title)};})()`);
 assert.equal(out.k,4);assert.deepEqual(out.titles.filter(t=>!/Удар по подземным/.test(t)),['С конвейера сошли первые дроны','Пентагон ускоряет переброску гаубиц']);
 assert.ok(out.titles.includes('Удар по подземным объектам Киева: бункеры устояли'),'ответ на приказ об ударе — карточка из слов ИИ');
 assert.match(out.front,/Северодонецк/);assert.equal(out.asides.length,1);assert.match(out.asides[0],/Поставки: Иран/);
});
await test('Отказ движка по удару не дописывается в текст ИИ: «нет подходящего объекта» остаётся в журнале',async()=>{
 const out=J(`(()=>{const iss={results:[{n:1,text:'Разведка не нашла на подступах к Фастову колонн противника: он рассредоточился по застройке. Поправка движка: Фастов: в районе нет подходящего объекта противника для удара. Уточните цель.'}],events:[]};TurnFlow.toEditor(iss);TurnFlow.unlabel(iss,true);return {text:iss.results[0].text,editor:iss.contradictions.length};})()`);
 assert.equal(out.text,'Разведка не нашла на подступах к Фастову колонн противника: он рассредоточился по застройке.');assert.equal(out.editor,0,'редактору нечего править');
 // Without an informed story the reason stays visible, as before.
 assert.match(J(`(()=>{const iss={results:[{n:1,text:'Текст. Поправка движка: причина.'}],events:[]};TurnFlow.unlabel(iss,false);return iss.results[0].text;})()`),/Причина/);
});
await test('Одна карточка на приказ: карточка разработки по тексту приказа и похожая заметка ИИ закрывают ответ',async()=>{
 const ORDER='Использовать войну для развития армии и внедрения новейших технологий';
 const out=J(`(()=>{const iss={n:2,from:'2022-02-24',to:'2022-03-03',acts:[${JSON.stringify(ORDER)},'Организовать меры по борьбе с санкциями и удержанию экономики'],results:[
   {n:1,ok:'успех',title:'Технологический скачок: фронт тестирует новейший комплекс «Вектор-1»',text:'Опытные образцы системы РЭБ «Вектор-1» направлены на войсковые испытания.'},
   {n:2,ok:'успех',title:'Финансовый щит: валютный контроль и стабилизация банков',text:'Правительство ввело валютный контроль, обязательную продажу выручки экспортёров и поддержку банковской ликвидности.'}],events:[
   {date:'2022-03-03',title:'Новый комплекс РЭБ «Вектор-1» поступил в войска на тесты',text:'Первые комплексы переданы подразделениям.',tags:['RUS'],imp:2,developmentVerified:true,rewritten:true,order:${JSON.stringify(ORDER)}},
   {date:'2022-03-02',title:'Москва ввела валютный контроль',text:'Правительство ввело обязательную продажу валютной выручки экспортёров, банковской ликвидности обещана поддержка, введён валютный контроль.',tags:['RUS'],imp:2,world:true}]};
  Answers.cards(iss);return iss.events.map(e=>({t:e.title,o:e.orders||null,card:!!e.orderCard}));})()`);
 assert.equal(out.filter(e=>e.card).length,0,JSON.stringify(out));assert.deepEqual(out.find(e=>/Вектор/.test(e.t)).o,[1]);assert.deepEqual(out.find(e=>/валютный/.test(e.t)).o,[2]);
 // Unrelated news does not swallow an answer.
 const two=J(`(()=>{const iss={n:2,from:'2022-02-24',to:'2022-03-03',acts:['Взять Херсон'],results:[{n:1,ok:'успех',title:'Херсон взят',text:'Российские части вошли в Херсон и заняли переправы через Днепр.'}],events:[{date:'2022-03-02',title:'Шольц объявил о смене эпох',text:'Германия создаёт спецфонд бундесвера на сто миллиардов евро.',tags:['DEU'],imp:2,world:true}]};Answers.cards(iss);return iss.events.filter(e=>e.orderCard).length;})()`);
 assert.equal(two,1);
});
await test('Метки только от ИИ: движок не ставит «Контроль / Бои на подступах», боевая метка ИИ остаётся',async()=>{
 run(`G.aiMarks=true;G.marks=[{id:'battle_fastiv',title:'Встречный бой за Фастов',text:'Украинские части контратакуют у Фастова.',lat:50.08,lon:29.92,icon:'war',tag:'UKR',date:G.date,issue:2,tie:'turns:3'}];Combat.objective(Front.find('Херсон'),'RUS','capture');Combat.sync()`);
 const marks=J('G.marks');assert.deepEqual(marks.map(m=>m.id),['battle_fastiv']);assert.ok(!marks.some(m=>m.engine==='combat'));
});
await test('Город, взятый и снова потерянный за период, — не «контроль» в фактах для ИИ',async()=>{
 const s=J(`(()=>{G.date='2022-03-03';return Narrator.sheet({from:'2022-02-24',to:'2022-03-03',acts:[],results:[],front:[{n:'Харьков',by:'RUS',state:'captured',date:'2022-02-28'}]});})()`);
 assert.match(s,/снова потеряны[^\n]*Харьков/);assert.doesNotMatch(s,/заняты: Харьков/);
});
console.warn=warn;console.log(`v2 beta 21: ${passed} tests passed`);
})().catch(e=>{console.error(e);process.exit(1);});
