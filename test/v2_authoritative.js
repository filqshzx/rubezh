const assert=require('node:assert/strict');
const make=require('./v2_harness');

const scenePlaces=['Новосибирске','Калининграде','Казани','Томске','Перми','Хабаровске','Москве','Екатеринбурге'];
const scenePlaceNames=['Новосибирск','Калининград','Казань','Томск','Пермь','Хабаровск','Москва','Екатеринбург'];
const sceneRoles=['коллектив лаборатории физиков','коллектив конструкторского бюро судостроителей','команда инженеров-энергетиков','группа радиофизиков','коллектив приборостроителей','исследовательская группа материаловедов','команда транспортных проектов','бригада промышленных технологов'];
const sceneProjects=['«Квантовый переход»','«Балтийский контур»','«Тёплый резерв»','«Тихий горизонт»','«Точный импульс»','«Северный сплав»','«Новый коридор»','«Цифровая печь»'];
const sceneObjects=['стенд переноса датчика','модуль морской навигации','прототип накопителя тепла','антенную решётку','испытательный макет прибора','образец композитной брони','маршрут логистического поезда','установку точного литья'];
const sceneMethods=['синхронную регистрацию сигналов','замкнутый контур автоматического управления','двухконтурную систему охлаждения','помехоустойчивую модуляцию','калибровку по эталонному образцу','слоистую укладку волокна','дистанционный контроль расхода топлива','контроль температуры по инфракрасной камере'];
const sceneProblems=['перегрев одного из каналов','отказ коммерческого датчика','нехватку сертифицированных компонентов','потерю синхронизации после помех','расхождение измерений более пяти процентов','трещину на внешнем слое образца','задержку груза на пограничной станции','деформацию при остывании детали'];
const sceneConsequences=['перенесли испытания на усиленный стенд','составили карту отказов для следующей серии','заказали отечественную замену блоков питания','добавили резервный канал связи','повторили замеры на независимом приборе','уменьшили нагрузку и усилили кромку','перераспределили рейсы между двумя депо','изменили режим охлаждения и повторили отливку'];
function sceneText(i,linked){
 const k=i%scenePlaces.length,project=sceneProjects[k];
 return `В ${scenePlaces[k]} ${sceneRoles[k]} развернули работу над проектом ${project}. Для проверки собрали ${sceneObjects[k]} и подключили ${sceneMethods[k]}, чтобы отделить полезный эффект от ошибки аппаратуры. Первая серия выявила ${sceneProblems[k]}; часть показателей пришлось переснять после ручной калибровки. Команда зафиксировала измерения в протоколе и ${sceneConsequences[k]}. Работу не закрыли: следующая проверка должна показать, воспроизводится ли результат на независимом образце.`;
}
function worldEvents(count=3){return Array.from({length:count},(_,i)=>({date:'2022-03-03',title:`Отдельная сцена периода ${i+1}`,text:sceneText(i,false),tags:['RUS']}));}
function response(actions=[],story={}){
 return {v:1,to:'2022-03-03',actions,story:{events:worldEvents(),results:[],...story}};
}
function orderStory(count,extra={}){
 const total=Math.max(3,count);
 return {events:Array.from({length:total},(_,i)=>({date:'2022-03-01',title:`${sceneProjects[i%sceneProjects.length]}: проверка ${i+1}`,text:sceneText(i,true),cause:i<count?`После получения приказа ${i+1} команда получила оборудование и открыла отдельную линию испытаний.`:'Поступление новых приборов позволило провести плановую проверку оборудования.',quote:i<count?`Руководитель ${i+1}: Результат первой серии зафиксирован, ошибки разобраны перед повторным запуском.`:`Инженер: Показатели записаны, следующая серия назначена после калибровки.`,details:i<count?`Протокол включает сырые показания датчиков, режим питания, перечень заменённых деталей и причины каждой повторной попытки.`:'Журнал испытаний сохраняет конфигурацию оборудования и отметки наблюдателей для сравнения последующих замеров.',tags:['RUS'],imp:2,place:{name:scenePlaceNames[i%scenePlaceNames.length]},...(i<count?{orders:[i+1]}:{})})),results:Array.from({length:count},(_,i)=>({n:i+1,ok:'частично',title:`${sceneProjects[i%sceneProjects.length]}: первый прототип и ограничения`,text:`По приказу ${i+1} в ${scenePlaces[i%scenePlaces.length]} ${sceneRoles[i%sceneRoles.length]} ${sceneConsequences[i%sceneConsequences.length]}. Работа выполнена в пределах выделенного оборудования, но обнаруженные ${sceneProblems[i%sceneProblems.length]} не позволили перейти к серийному использованию. Команда сохранила протоколы, подготовила замену проблемных узлов и назначила повторную серию. Итог зафиксирован как частичный: полезный эффект подтверждён одним измерением, а устойчивость и безопасность ещё требуют независимой проверки.`,advice:'Продолжить испытания после устранения выявленного отказа.',details:`Отдельный журнал содержит чертежи макета, результаты калибровки, расход материалов и перечень условий, при которых прототип показал ожидаемый эффект.`})),...extra};
}

(async()=>{
 let passed=0;
 async function test(name,fn){
  const h=make();
  try{await fn(h);console.log('PASS',name);passed++;}
  finally{h.values.clear();}
 }

 await test('Произвольный приказ становится процессом и не меняет карту без territory.set',h=>{
  const {run,c}=h,s=run('JSON.parse(JSON.stringify(G))');
  s._turnEnd='2022-03-03';
  const out=c.AIWorld.apply(s,response([
   {op:'process.upsert',id:'p_mars',title:'Телепортация войск',owner:'RUS',progress:12,status:'active',note:'Научная попытка',order_n:1}
  ],orderStory(1)),[{k:'act',t:'Телепортировать полк на Марс'}]);
  assert.equal(s.procs.find(p=>p.id==='p_mars').owner,'RUS');
  assert.equal(s.procs.find(p=>p.id==='p_mars').order_n,1);
  assert.equal(out.issue.results.length,1);
  assert.equal(c.AIWorld.owner(s,'UA-63'),'UKR');
 });

 await test('front.event не передаёт владение, territory.set передаёт',h=>{
  const {run,c}=h,s=run('JSON.parse(JSON.stringify(G))');s._turnEnd='2022-03-03';
  const out=c.AIWorld.apply(s,response([
   {op:'front.event',date:'2022-03-01',place:'Харьков',region:'UA-63',by:'RUS',state:'captured'}
  ]));
  assert.equal(c.AIWorld.owner(s,'UA-63'),'UKR');assert.equal(out.issue.front.length,1);
  c.AIWorld.apply(s,response([{op:'territory.set',id:'UA-63',owner:'RUS'}]));
  assert.equal(s.own['UA-63'],'RUS');
 });

 await test('Неверный необязательный state front.event становится combat',h=>{
  const {run,c}=h,base=run('JSON.parse(JSON.stringify(G))');base._turnEnd='2022-03-03';
  for(const state of [null,'unknown',42]){
   const s=JSON.parse(JSON.stringify(base));
   const out=c.AIWorld.apply(s,response([
    {op:'front.event',date:'2022-03-01',place:'Харьков',region:'UA-63',by:'RUS',state}
   ]));
   assert.equal(out.issue.front[0].state,'combat');
  }
 });

 await test('Испорченная action без op не отбрасывает весь ход',h=>{
  const {run,c}=h,s=run('JSON.parse(JSON.stringify(G))');s._turnEnd='2022-03-03';
  const out=c.AIWorld.apply(s,response([
   null,{}, {why:'без операции'},
   {op:'process.upsert',id:'p_valid',title:'Действующий проект',owner:'RUS',status:'active'}
  ]));
  assert.equal(s.procs.find(p=>p.id==='p_valid').title,'Действующий проект');
  assert.equal(out.issue.n,s.issues.length);
 });

 await test('Отсутствующие необязательные блоки story получают безопасные значения без приказов',h=>{
  const {run,c}=h,s=run('JSON.parse(JSON.stringify(G))');s._turnEnd='2022-03-03';
  const out=c.AIWorld.apply(s,{v:1,to:'2022-03-03',actions:[{op:'process.upsert',id:'p_partial',title:'Проект',owner:'RUS',status:'active'}],story:{headline:'Частичный ответ',events:worldEvents()}},[]);
  assert.equal(out.issue.events.length,3);assert.equal(out.issue.results.length,0);assert.equal(out.issue.questions.length,0);
 });

 await test('Пустой ход с двумя событиями отклоняется до изменения состояния',h=>{
  const {run,c}=h,s=run('JSON.parse(JSON.stringify(G))');s._turnEnd='2022-03-03';const before=JSON.stringify(s);
  assert.throws(()=>c.AIWorld.apply(s,response([],{events:worldEvents(2)}),[]),/нужно не менее 3 событий за период, получено 2/);
  assert.equal(JSON.stringify(s),before);
 });

 await test('Неполный выпуск с приказами отклоняется до изменения состояния',h=>{
  const {run,c}=h,s=run('JSON.parse(JSON.stringify(G))');s._turnEnd='2022-03-03';
  const before=JSON.stringify(s),orders=Array.from({length:7},(_,i)=>({k:'act',t:`Приказ ${i+1}`})),story=orderStory(7);
  story.events=story.events.slice(0,3);story.results=story.results.slice(0,3);
  assert.throws(()=>c.AIWorld.apply(s,response([{op:'territory.set',id:'UA-63',owner:'RUS'}],story),orders),/нужно не менее 7 событий за период, получено 3/);
  assert.equal(JSON.stringify(s),before);
 });

 await test('Каждый приказ требует связанное событие и ровно один непустой результат',h=>{
  const {run,c}=h,snapshot=run('JSON.parse(JSON.stringify(G))');snapshot._turnEnd='2022-03-03';const base=JSON.stringify(snapshot);
  const orders=[{k:'act',t:'Первый приказ'},{k:'act',t:'Второй приказ'}];
  let story=orderStory(2);story.events[1].orders=[1];
  let s=JSON.parse(base);assert.throws(()=>c.AIWorld.apply(s,response([],story),orders),/повтор события приказа 1/);assert.equal(JSON.stringify(s),base);
  story=orderStory(2);story.results.pop();s=JSON.parse(base);
  assert.throws(()=>c.AIWorld.apply(s,response([],story),orders),/нет результатов для приказов 2/);assert.equal(JSON.stringify(s),base);
  story=orderStory(2);story.results[1].n=1;s=JSON.parse(base);
  assert.throws(()=>c.AIWorld.apply(s,response([],story),orders),/повтор результата приказа 1/);assert.equal(JSON.stringify(s),base);
  story=orderStory(2);story.results[1].text=' ';s=JSON.parse(base);
  assert.throws(()=>c.AIWorld.apply(s,response([],story),orders),/результат приказа 2 не содержит итога/);assert.equal(JSON.stringify(s),base);
  story=orderStory(2);story.results[1].text='Структурированный результат по этому приказу не указан. Смотрите события и процессы периода.';s=JSON.parse(base);
  assert.throws(()=>c.AIWorld.apply(s,response([],story),orders),/результат приказа 2 не содержит итога/);assert.equal(JSON.stringify(s),base);
  const out=c.AIWorld.apply(JSON.parse(base),response([],orderStory(2)),orders);
  assert.deepEqual(Array.from(out.issue.results,r=>r.n),[1,2]);
 });

 await test('Нарративная проверка требует конкретную сцену, участника и неповторимый итог',h=>{
  const {c}=h,orders=[{k:'act',t:'Первый приказ'},{k:'act',t:'Второй приказ'}],from='2022-02-24',to='2022-03-03';
  const valid=orderStory(2);c.AIWorld.storyQuality(valid,orders,from,to);
  const cases=[
   [s=>s.events[0].cause='Приказ №1',/причина события приказа 1/],
   [s=>s.events[0].place=null,/не указано место/],
   [s=>s.events[0].quote='Очень короткая реплика без участника',/реплика события приказа 1/],
   [s=>s.events[0].details='Коротко.',/подробности события приказа 1/],
   [s=>s.events[0].text='Приказ выполнен, проект развивается.',/событие приказа 1 слишком короткое/],
   [s=>s.results[0].text='По приказу получен результат.',/результат приказа 1 слишком короткий/],
   [s=>s.results[0].details='Коротко.',/результат приказа 1 не содержит конкретных подробностей/],
   [s=>s.events[1]={...s.events[0],orders:[2]},/одинаковый заголовок/],
   [s=>{s.events[1]={...s.events[0],title:'Другая проверка оборудования',orders:[2]};s.events[1].text=s.events[0].text.replace('Новосибирске','Казани').replace('«Квантовый переход»','«Балтийский контур»');},/почти одинаковы/]
  ];
  for(const [mutate,pattern] of cases){const story=JSON.parse(JSON.stringify(valid));mutate(story);assert.throws(()=>c.AIWorld.storyQuality(story,orders,from,to),pattern);}
 });

 await test('Повторные терминальные обновления дают одну итоговую строку процесса',h=>{
  const {run,c}=h,s=run('JSON.parse(JSON.stringify(G))');s._turnEnd='2022-03-03';
  const out=c.AIWorld.apply(s,response([
   {op:'process.upsert',id:'p_test',title:'Исследование',owner:'RUS',progress:40,status:'active'},
   {op:'process.upsert',id:'p_test',progress:100,status:'done'},
   {op:'process.upsert',id:'p_test',status:'failed',note:'Оборудование разрушено'}
  ]));
  assert.equal(out.issue.procDone.length,1);
  assert.equal(out.issue.procDone[0].status,'failed');
  assert.equal(out.issue.procDone[0].note,'Оборудование разрушено');
  assert.equal(s.procHistory.length,1);
 });

 await test('Нулевой список приказов игнорирует ссылки в событиях',h=>{
  const {run,c}=h;
  const s=run('JSON.parse(JSON.stringify(G))');s._turnEnd='2022-03-03';
  const out=c.AIWorld.apply(s,response([],{events:[{date:'2022-03-01',title:'Событие',text:'Текст',tags:['RUS'],orders:[1]},...worldEvents(2)]}));
  assert.equal(out.issue.events.length,3);assert.deepEqual(Array.from(out.issue.events[0].orders),[]);
 });

 await test('Results с неверным n отклоняются при наличии приказов',h=>{
  const {run,c}=h;
  const empty=run('JSON.parse(JSON.stringify(G))');empty._turnEnd='2022-03-03';
  const out0=c.AIWorld.apply(empty,response([],{results:[{n:1,ok:'успех',text:'Лишний результат'}]}));
  assert.equal(out0.issue.results.length,0);
  for(const n of [0,2,'x']){
   const s=run('JSON.parse(JSON.stringify(G))');s._turnEnd='2022-03-03';
   const before=JSON.stringify(s),story=orderStory(1);story.results[0].n=n;
   assert.throws(()=>c.AIWorld.apply(s,response([],story),[{k:'act',t:'Приказ'}]),/результат ссылается на несуществующий приказ/);
   assert.equal(JSON.stringify(s),before);
  }
 });

 await test('Неверный необязательный order_n не отбрасывает весь ход',h=>{
  const {run,c}=h;
  for(const order_n of [0,2,'x']){
   const s=run('JSON.parse(JSON.stringify(G))');s._turnEnd='2022-03-03';
   const out=c.AIWorld.apply(s,response([
    {op:'process.upsert',id:'p_link',title:'Проект',owner:'RUS',order_n}
   ],orderStory(1)),[{k:'act',t:'Приказ'}]);
   assert.equal(s.procs.find(p=>p.id==='p_link').order_n,undefined);
   assert.equal(out.issue.results.length,1);
  }
 });

 await test('Неверный тип orders у события не отбрасывает полный по приказам ход',h=>{
  const {run,c}=h,s=run('JSON.parse(JSON.stringify(G))');s._turnEnd='2022-03-03';
  const story=orderStory(1);story.events.push({date:'2022-03-01',title:'Событие',text:'Текст',tags:['RUS'],orders:'1'});
  const out=c.AIWorld.apply(s,response([],story),[{k:'act',t:'Приказ'}]);
  assert.equal(out.issue.events.length,4);assert.deepEqual(Array.from(out.issue.events[3].orders),[]);
 });

 await test('Ссылки событий вне списка приказов отбрасываются без потери хода',h=>{
  const {run,c}=h,base=run('JSON.parse(JSON.stringify(G))');base._turnEnd='2022-03-03';
  for(const orders of [[],[{k:'act',t:'Приказ'}]]){
   const s=JSON.parse(JSON.stringify(base));
   const story={events:[{date:'2022-03-01',title:'Событие',text:'Текст',tags:['RUS'],orders:[0,1,2,20,'x',null]},...worldEvents(2)],results:orders.length?[{n:1,ok:'успех',text:'Результат приказа.'}]:[]};
   const out=c.AIWorld.apply(s,response([],story),orders);
   assert.equal(out.issue.events.length,3);
   assert.deepEqual(Array.from(out.issue.events[0].orders),orders.length?[1]:[]);
  }
 });

 await test('Неизвестная вкладка вопроса получает безопасное значение',h=>{
  const {run,c}=h,s=run('JSON.parse(JSON.stringify(G))');s._turnEnd='2022-03-03';
  const out=c.AIWorld.apply(s,response([],{questions:[{text:'Что делать?',tab:'unknown'},{text:'Нужен проект',tab:'research'}]}));
  assert.deepEqual(Array.from(out.issue.questions,q=>q.tab),['operations','programs']);
 });

 await test('Неверное значение статистики пропускается, остальные изменения применяются',h=>{
  const {run,c}=h,s=run('JSON.parse(JSON.stringify(G))');s._turnEnd='2022-03-03',old=s.C.RUS.s.ap;
  const out=c.AIWorld.apply(s,response([{op:'country.stats',tag:'RUS',values:{gdp:'не число',ap:old+1}}]));
  assert.equal(out.issue.stats.length,1);assert.equal(out.issue.stats[0].f,'ap');assert.equal(s.C.RUS.s.ap,old+1);
 });

 await test('Промпт перечисляет коды стран и требования к числам',h=>{
  const {run}=h,p=run('AIWorld.prompt("m",D.addM(G.date,1),G)');
  assert.match(p,/state необязателен/);
  assert.match(p,/EU, ООН, НАТО/);
  assert.match(p,/ДОПУСТИМЫЕ КОДЫ СТРАН:.*RUS/);
  assert.match(p,/Все числа в JSON — числа без кавычек/);
  assert.match(p,/Для каждого нового приказа укажи отдельное событие/);
  assert.match(p,/ровно одна содержательная карточка по каждому новому приказу/);
  assert.match(p,/Ссылки orders, order_n и results\.n/);
  assert.match(p,/questions\.tab — только operations, programs или resources/);
 assert.match(p,/КАК ПИСАТЬ ИСТОРИЮ/);
 assert.match(p,/конкретное место, название проекта или операции/);
 assert.match(p,/проект придумывается, готовность 50%/);
 assert.match(p,/Реальных руководителей стран не выдумывай/);
 assert.match(p,/Необязательные cause, quote и details/);
 });

 await test('Коды организаций не отбрасывают весь ход',h=>{
  const {run,c}=h,s=run('JSON.parse(JSON.stringify(G))');s._turnEnd='2022-03-03';
  const out=c.AIWorld.apply(s,response([
   {op:'country.stats',tag:'EU',values:{gdp:100}},
   {op:'process.upsert',id:'p_eu',title:'Проект ЕС',owner:'EU'},
   {op:'process.upsert',id:'p_ok',title:'Действующий проект',owner:'RUS'}
  ],{
   events:[{date:'2022-03-01',title:'Саммит',text:'Участники Европейского союза.',tags:['EU','DEU','NATO']},...worldEvents(2)],
   conferences:[{title:'Только ЕС',members:['EU'],host:'EU',text:'Резолюция.'},{title:'Встреча',members:['EU','DEU'],host:'EU',text:'Переговоры.'}],
   messages:[{from:'EU',text:'Сообщение организации.'},{from:'ADV',thread:'adv',text:'Доклад советника.'}],
   casualties:[{tag:'EU',personnel:10},{tag:'RUS',personnel:1}],
   equipment_loss:[{tag:'EU',tanks:1},{tag:'RUS',tanks:2}],
   markers:[{id:'m_eu',title:'ЕС',text:'Метка',lat:50,lon:10,icon:'politics',tag:'EU'},{id:'m_deu',title:'Германия',text:'Метка',lat:52,lon:13,icon:'politics',tag:'DEU'}]
  }));
  assert.equal(s.procs.some(p=>p.id==='p_eu'),false);
  assert.equal(s.procs.find(p=>p.id==='p_ok').owner,'RUS');
  assert.deepEqual(Array.from(out.issue.events[0].tags),['DEU']);
  assert.equal(out.issue.confs.length,1);
  assert.equal(out.issue.msgs.includes('EU'),false);
  assert.deepEqual(Array.from(out.issue.casualties.map(x=>x.tag)),['RUS']);
  assert.deepEqual(Array.from(out.issue.equipment_loss.map(x=>x.tag)),['RUS']);
  assert.equal(s.marks.find(m=>m.id==='m_eu').tag,null);
  assert.equal(s.marks.find(m=>m.id==='m_deu').tag,'DEU');
 });

 await test('Неверный tie метки не отбрасывает весь ход',h=>{
  const {run,c}=h,base=run('JSON.parse(JSON.stringify(G))');base._turnEnd='2022-03-03';base.procs=[{id:'p_done',status:'done'}];
  for(const tie of ['proc:p_done','war:missing','bad',42]){
   const s=JSON.parse(JSON.stringify(base));
   const out=c.AIWorld.apply(s,response([],{markers:[{id:'m1',title:'Событие',text:'Текст',lat:50,lon:30,icon:'war',tie}]}));
   assert.equal(out.issue.markers.length,1);
   assert.equal(s.marks.find(m=>m.id==='m1').tie,undefined);
  }
 });

 await test('Необязательные даты разведдонесений получают значения по умолчанию',h=>{
  const {run,c}=h,s=run('JSON.parse(JSON.stringify(G))');s._turnEnd='2022-03-03';
  assert.equal(c.AIWorld.date(undefined,'date',true),'');
  assert.throws(()=>c.AIWorld.date(undefined,'date'),/текстом/);
  const out=c.AIWorld.apply(s,response([],{intelligence:[{id:'intel_1',place:'Киев',title:'Сводка',text:'Текст',confidence:'high',recommendation:'Проверить'}]}));
  assert.equal(out.issue.intelligence[0].date,'2022-03-03');
  assert.equal(out.issue.intelligence[0].expires,'2022-04-02');
 });

 await test('Важность события принимает шкалу 1–5',h=>{
  const {run,c}=h,s=run('JSON.parse(JSON.stringify(G))');s._turnEnd='2022-03-03';
  const out=c.AIWorld.apply(s,response([],{events:[{date:'2022-03-01',title:'Событие',text:'Текст',tags:['RUS'],imp:5},...worldEvents(2)]}));
  assert.equal(out.issue.events[0].imp,5);
  const bad=run('JSON.parse(JSON.stringify(G))');bad._turnEnd='2022-03-03';
  assert.throws(()=>c.AIWorld.apply(bad,response([],{events:[{date:'2022-03-01',title:'Событие',text:'Текст',tags:['RUS'],imp:6},...worldEvents(2)]})),/от 1 до 5/);
 });

 await test('Событие сохраняет причинную связь, реплику и подробности',h=>{
  const {run,c}=h,s=run('JSON.parse(JSON.stringify(G))');s._turnEnd='2022-03-03';
  const out=c.AIWorld.apply(s,response([],{events:[{
   date:'2022-03-01',title:'Испытание «Уничтожителя»',text:'В Новосибирске собрали первый прототип.',tags:['RUS'],imp:2,
   cause:'После изучения захваченных беспилотников',quote:'Главный конструктор: Приёмник пока путает помехи с целью.',details:'Лаборатория проверяет три алгоритма распознавания.'
  },...worldEvents(2)]}));
  const e=out.issue.events[0];
  assert.equal(e.cause,'После изучения захваченных беспилотников');
  assert.equal(e.quote,'Главный конструктор: Приёмник пока путает помехи с целью.');
  assert.equal(e.details,'Лаборатория проверяет три алгоритма распознавания.');
 });

 await test('Создание страны не перезаписывает существующую или уже материализованную страну',h=>{
  const {run,c}=h;
  for(const actions of [
   [{op:'country.create',tag:'RUS',name:'Другая Россия',leader:'X'}],
   [{op:'country.resources',tag:'NEW',ammo:5},{op:'country.create',tag:'NEW',name:'Новая страна',leader:'X'}]
  ]){
   const s=run('JSON.parse(JSON.stringify(G))');s._turnEnd='2022-03-03';
   assert.throws(()=>c.AIWorld.apply(s,response(actions)),/уже существует/);
  }
 });

 await test('История статистики сохраняет значение до изменения',h=>{
  const {run,c}=h,s=run('JSON.parse(JSON.stringify(G))');s._turnEnd='2022-03-03',old=s.C.RUS.s.gdp;
  const out=c.AIWorld.apply(s,response([{op:'country.stats',tag:'RUS',values:{gdp:old-10}}]));
  assert.equal(out.issue.stats[0].from,old);assert.equal(out.issue.stats[0].to,old-10);
 });

 await test('Числовые строки ИИ нормализуются без единиц и кавычек',h=>{
  const {run,c}=h,s=run('JSON.parse(JSON.stringify(G))');s._turnEnd='2022-03-03';
  const out=c.AIWorld.apply(s,response([{op:'country.stats',tag:'RUS',values:{gdp:'1 780,5',gr:'4,7',ap:'70'}}]));
  assert.equal(s.C.RUS.s.gdp,1780.5);
  assert.equal(s.C.RUS.s.gr,4.7);
  assert.equal(s.C.RUS.s.ap,70);
  assert.equal(out.issue.stats.find(x=>x.f==='gdp').to,1780.5);
 });

 await test('Просроченное обещание исполняется сообщением основного хода',h=>{
  const {run,c}=h,s=run('JSON.parse(JSON.stringify(G))');s._turnEnd='2022-03-03';
  s.promises=[{id:'p_adv',th:'adv',from:'ADV',about:'Доклад',date:s.date,due:s.date}];
  const out=c.AIWorld.apply(s,response([],{messages:[{from:'ADV',thread:'adv',promise:'p_adv',text:'Доклад готов.'}]}));
  assert.equal(s.promises[0].ok,1);assert.deepEqual(JSON.parse(JSON.stringify(out.issue.reports)),['adv']);
 });

 await test('Текст ИИ в v2 не проходит через детерминированную чистку',h=>{
  const {run,c}=h;let cleaned=0;c.WarReport={clean:t=>{cleaned++;return 'Изменено';}};
  run('Game.addThread("test",["ADV"],"Тест")');
  const text='Взята. Поправка движка не применяется.';
  c.Game.post('test','ADV',text);
  assert.equal(cleaned,0);assert.equal(run('G.threads.test.msgs.at(-1).text'),text);
 });

 await test('Закреплённая договорённость создаёт pact/process и не доставляется движком',h=>{
  const {run,c}=h;
  run('Game.addThread("c_IRN",["RUS","IRN"],"Иран");Game.post("c_IRN","ME","Поставьте дроны.")');
  const before=run('G.procs.length');
  const pact=c.Deals.fixV2({kind:'strike',title:'Дроны',due:'2022-03-10'},'c_IRN',['RUS','IRN'],'Иран поставляет дроны',s=>s.toLowerCase());
  assert.match(pact.deal,/^deal_[a-z0-9]+$/);assert.equal(run('G.pacts.at(-1).deal'),pact.deal);
  assert.equal(run('G.procs.length'),before+1);assert.equal(run('G.procs.at(-1).owner'),'IRN');
  const snapshot=run('JSON.stringify(G.procs)');
  c.Deals.tick({events:[]},run('G.date'),'2022-03-20',{});
  assert.equal(run('JSON.stringify(G.procs)'),snapshot);
 });

 await test('Сообщения, потери и техника основного хода применяются без ошибок цикла',h=>{
  const {run,c}=h,s=run('JSON.parse(JSON.stringify(G))');s._turnEnd='2022-03-03';
  const out=c.AIWorld.apply(s,response([],{
   messages:[{from:'TUR',text:'Сообщение без обещания.'}],
   casualties:[{tag:'RUS',personnel:12},{tag:'RUS',personnel:3}],
   equipment_loss:[{tag:'RUS',tanks:2,drones:4}]
  }));
  assert.equal(s.threads.c_TUR.msgs.at(-1).text,'Сообщение без обещания.');
  assert.equal(out.issue.casualties.find(x=>x.tag==='RUS').personnel,15);
  assert.equal(out.issue.equipment_loss[0].total,6);
 });

 await test('Чат v2 сохраняет ответ ИИ дословно и делает один запрос',async h=>{
  const {run,c}=h;let calls=0,cleaned=0;
  c.WarReport={clean:t=>{cleaned++;return 'Изменено';}};
  c.AI={call:async kind=>{calls++;assert.equal(kind,'smart');return {data:{reply:{from:'ADV',text:'Рекомендую подготовить логистику.'}}};}};
  await c.Game.chat('adv','Что делать?');
  assert.equal(calls,1);assert.equal(cleaned,0);
  assert.equal(run('G.threads.adv.msgs.at(-1).text'),'Рекомендую подготовить логистику.');
 });

 await test('Сохранения v2 строго отделены от 1.x и не тащат анимационные поля',h=>{
  const {run,c,values}=h;
  assert.equal(run('G.procs.find(p=>p.id==="p_svo").status'),'active');
  assert.equal(run('G.procs.find(p=>p.id==="p_ukr_defense").status'),'active');
  run('G._anim={x:1}');
  const json=run('Store.json()');assert(!json.includes('"_anim"'));assert.equal(run('G._anim.x'),1);
  c.Store.auto();assert(values.has('rubezh_ai_auto_v2'));assert(!values.has('pax_auto'));
  assert.equal(c.Store.load().v,2);assert.equal(c.Store.importText(json).v,2);
  assert.throws(()=>c.Store.importText('{"v":1,"C":{},"player":"RUS"}'),/новой AI-версии/);
  const broken=JSON.parse(json);broken.threads.adv.msgs='not an array';
  assert.throws(()=>c.Store.importText(JSON.stringify(broken)),/корректное сохранение/);
  const badIssue=JSON.parse(json);badIssue.issues=[null];
  assert.throws(()=>c.Store.importText(JSON.stringify(badIssue)),/корректное сохранение/);
  const emptyThread=JSON.parse(json);emptyThread.threads.adv.members=[];
  assert.throws(()=>c.Store.importText(JSON.stringify(emptyThread)),/корректное сохранение/);
 });

 await test('Лимит приказов действует и в основном ходе, и для предложения советника',async h=>{
  const {run,c}=h;let calls=0;c.AI={call:async()=>{calls++;return {data:response()};}};
  run(`G.drafts=Array.from({length:${c.AIWorld.limits.results+1}},(_,i)=>({k:'act',t:'Приказ '+(i+1)}))`);
  await assert.rejects(c.TurnFlow.run('w'),/не более/);assert.equal(calls,0);
  run('G.drafts.pop();G.threads.adv.msgs.push({from:"ADV",text:"Совет",date:G.date,orderSuggestion:{text:"Новый приказ советника"}})');
  assert.equal(c.Game.acceptAdvisorOrder(run('G.threads.adv.msgs.length-1')),false);
  run('G.drafts.pop()');assert.equal(c.Game.acceptAdvisorOrder(run('G.threads.adv.msgs.length-1')),true);
 });

 await test('Основной ход делает один запрос и атомарно применяет валидный ответ',async h=>{
  const {run,c}=h;let calls=0;run('G.drafts=[{k:"act",t:"Разработать новый двигатель"}]');
  c.AI={call:async(kind,opts)=>{calls++;assert.equal(kind,'smart');assert.equal(typeof opts.validate,'function');const data=response([
   {op:'process.upsert',id:'p_engine',title:'Новый двигатель',owner:'RUS',progress:25,status:'active',order_n:1}
  ],orderStory(1));opts.validate(data);return {model:'mock',data};}};
  const issue=await c.TurnFlow.run('w');
  assert.equal(calls,1);assert.equal(issue.results.length,1);assert.equal(run('G.procs.find(p=>p.id==="p_engine").progress'),25);
  assert.equal(run('G.date'),'2022-03-03');assert.equal(run('G.issues.length'),2);
 });

 await test('Неполный основной ход не сохраняется и не очищает приказы',async h=>{
  const {run,c}=h;run('G.drafts=Array.from({length:7},(_,i)=>({k:"act",t:"Приказ "+(i+1)}))');const before=run('JSON.stringify(G)');
  const story=orderStory(7);story.events=story.events.slice(0,3);story.results=story.results.slice(0,3);
  c.AI={call:async()=>({model:'incomplete-mock',data:response([],story)})};
  await assert.rejects(c.TurnFlow.run('w'),/нужно не менее 7 событий за период/);
  assert.equal(run('JSON.stringify(G)'),before);assert.equal(c.TurnFlow.running,false);
 });

 await test('Ошибка структуры после первого действия оставляет живое состояние неизменным',async h=>{
  const {run,c}=h;run('G.drafts=[{k:"act",t:"Приказ"}]');const before=run('JSON.stringify(G)');
  c.AI={call:async(kind,opts)=>{const data=response([
   {op:'territory.set',id:'UA-63',owner:'RUS'},
   {op:'war.end',id:'not_found'}
  ],{...orderStory(1),results:[{n:1,ok:'успех',text:'Текст'}]});opts.validate(data);return {data};}};
  await assert.rejects(c.TurnFlow.run('w'),/неизвестная война/);
  assert.equal(run('JSON.stringify(G)'),before);assert.equal(c.TurnFlow.running,false);
 });

 await test('Пять подробных приказов из сохранения получают пять сцен после доработки',async h=>{
  const {run,c}=h;
  const orders=[
   {k:'act',t:'провести массовую бомбардировку украины. вывести из строя всё, что связано с армией или правительством. отдельное значение придать ПВО, флоту и авиации'},
   {k:'act',t:'после тщательного обстрела украины, начать немедленный ввод российских войск. пользоваться неготовностью украинской армии везде, где это возможно.'},
   {k:'act',t:'продумать план по борьбе с санкциями. нужно не только стабилизировать экономику, но и прийти к тому, что в будущем она будет развиваться в условиях санкций благодаря импортозамещению и суверенному производству'},
   {k:'act',t:'подключить все медиаресурсы для поднятия патриотического духа российской общественности. подготовить к выпуску кино и игры ситуации на донбассе.'},
   {k:'act',t:'напрячь российских инженеров. с первого дня войны конфликт должен использоваться как точка роста российской технологичности в военной сфере. придумывать новые технологии для ведения современного боя на основе опыта войны с украиной. тестировать всё здесь и сейчас.'}
  ];
  run(`G.drafts=${JSON.stringify(orders)}`);const before=run('JSON.stringify(G)'),bad=response(orders.map((a,i)=>({op:'process.upsert',id:'p_regression_'+(i+1),title:a.t.slice(0,120),owner:'RUS',progress:25,status:'active',order_n:i+1})),orderStory(5));bad.to='2022-03-24';
  bad.story.events=bad.story.events.slice(0,2);bad.story.results=orders.map((_,i)=>({n:i+1,ok:'частично',title:'Приказ принят',text:'Структурированный результат по этому приказу не указан. Смотрите события и процессы периода.'}));
  const good=orderStory(5),steps=[];let calls=0;
  c.AI={call:async(kind,opts)=>{
   calls++;
   if(calls===1){opts.validate(bad);return {model:'main-mock',data:bad};}
   assert.equal(run('JSON.stringify(G)'),before);
   assert.match(opts.system,/редактор/);assert.match(opts.prompt,/массовую бомбардировку/);assert.match(opts.prompt,/импортозамещению/);assert.match(opts.prompt,/медиаресурсы/);assert.match(opts.prompt,/российских инженеров/);
   const patch={events:good.events,results:good.results};opts.validate(patch);return {model:'story-mock',data:patch};
  }};
  const issue=await c.TurnFlow.run('m',text=>steps.push(text));
  assert.equal(calls,2);assert(steps.some(s=>/дописывает отдельные сцены/.test(s)));
  assert.equal(issue.events.filter(e=>e.orders.length).length,5);assert.equal(issue.results.length,5);
  assert(issue.results.every(r=>!r.text.includes('Структурированный результат')));assert.equal(issue.model,'main-mock + story-mock');
  assert.equal(run('G.date'),'2022-03-24');assert.equal(run('G.procs.filter(p=>p.id.startsWith("p_regression_")).length'),5);assert.equal(run('G.drafts.length'),0);
 });

 await test('Структурно полная, но пустая доработка не применяется',async h=>{
  const {run,c}=h;run('G.drafts=[{k:"act",t:"Разработать новое оружие"}]');const before=run('JSON.stringify(G)'),weak=response([],orderStory(1));
  weak.story.events[0].text='Приказ выполнен, разработка продолжается.';weak.story.results[0].text='Готовность проекта составляет 50%.';let calls=0;
  c.AI={call:async(kind,opts)=>{calls++;if(calls===1){opts.validate(weak);return {model:'main-mock',data:weak};}const patch={events:weak.story.events,results:weak.story.results};opts.validate(patch);return {model:'repair-mock',data:patch};}};
  await assert.rejects(c.TurnFlow.run('w'),/событие приказа 1 слишком короткое/);
  assert.equal(calls,2);assert.equal(run('JSON.stringify(G)'),before);assert.equal(c.TurnFlow.running,false);
 });

 console.log(passed+' v2 authoritative tests passed');
})().catch(e=>{console.error(e);process.exit(1);});
