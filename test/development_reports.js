// Regression coverage for player orders, dated capability, reporting and coast topology.
const assert=require('assert'),{c,run}=require('./harness')();let passed=0;
const engineering='Напрячь российских инженеров. С первого дня войны конфликт должен использоваться как точка роста российской технологичности в военной сфере. Придумывать новые технологии для ведения современного боя на основе опыта войны с Украиной. Тестировать всё здесь и сейчас.';
c.engineering=engineering;
const fresh=()=>run('Game.newGame("RUS","normal");Front.ensure();Front.terr();');
async function test(name,f){fresh();await f();console.log('PASS',name);passed++;}
(async()=>{
await test('Приказ пользователя создаёт технологии и внедрение, без мгновенного бонуса',()=>{
 assert.deepEqual(Array.from(run('Military.kinds(engineering)')),['technology','adaptation']);
 run('Military.order(engineering,"RUS",G.date)');
 assert.equal(run('Military.profile("RUS").quality'),50);
 const p=run('Military.profile("RUS","2022-08-24")');
 assert(p.values.technology>79&&p.values.technology<81&&p.values.adaptation>84&&p.values.training===50);
 assert(run('Military.balance("RUS","UKR","2022-08-24").multiplier')>1.39);
});
await test('Исследования без военного контекста не улучшают армию',()=>{
 assert.equal(run('Military.kinds("Исследовать рынок и разработать новые технологии выпечки хлеба").length'),0);
});
await test('Внутренние ключи не попадают в сохранённые сообщения чата',()=>{
 run('Game.addThread("c_TEST",["USA"],"Тест");Game.post("c_TEST","USA","Начали p_tech_combat и p_logistics, плюс military_projects.",true)');
 const text=run('G.threads.c_TEST.msgs[0].text');
 assert(!/p_tech_combat|p_logistics|military_projects/.test(text));
 assert(text.includes('военные технологии')&&text.includes('военное снабжение'));
});
await test('Реплика лидера в дипломатическом чате не переписывается как фронтовая сводка',async()=>{
 const line='Мы не признаем захват Херсона. Наши войска продолжат борьбу, а на переговорах я требую вывода ваших войск.';
 run('Game.addThread("c_UKR",["UKR"],"Переговоры")');
 c.AI={call:async()=>({model:'mock',data:{replies:[{from:'UKR',text:line}],promise:null}})};
 await run('Game.chat("c_UKR","Что думает Киев о переговорах?","UKR")');
 assert.equal(run('G.threads.c_UKR.msgs.at(-1).text'),line);
 run('Game.apply({front:[]},"w","2022-03-03",[])');
 assert.equal(run('G.threads.c_UKR.msgs.at(-1).text'),line);
});
await test('Повтор приказа, AI progress 100 и завершение испытания не обнуляют программу',()=>{
 run('Military.prepare({processes:[{id:"tech",title:"Военные технологии",progress:100,status:"done"}]},G.date,"2022-03-10",[{t:engineering}]);Military.order(engineering,"RUS","2022-03-10")');
 assert.equal(run('Military.side("RUS").programs.length'),2);
 assert.equal(run('Military.profile("RUS").quality'),50);
 assert(run('Military.profile("RUS","2022-08-24").quality')>65);
});
await test('Отмена останавливает рост и AI не перезапускает отменённую программу',()=>{
 run('Military.order(engineering,"RUS",G.date);Military.prepare({military_projects:[{owner:"RUS",kind:"technology",title:"Военные технологии"}]},"2022-04-24","2022-05-08",[{t:"Прекратить разработку военных технологий и испытания боевых образцов"}])');
 assert.equal(run('Military.profile("RUS","2022-08-24").values.technology'),run('Military.profile("RUS","2022-04-24").values.technology'));
 assert.equal(run('Military.profile("RUS","2022-08-24").programs.length'),0);
});
await test('Развитие противника рассчитывается по той же формуле',()=>{
 run('Military.order(engineering,"RUS",G.date);Military.order(engineering,"UKR",G.date)');
 assert.equal(run('Military.balance("RUS","UKR","2022-08-24").multiplier'),1);
});
await test('AI может запускать проекты противника, но не выдумывать проекты игрока',()=>{
 run('Military.prepare({military_projects:[{owner:"UKR",kind:"training",title:"Обучение армии"},{owner:"RUS",kind:"technology",title:"Незаказанный проект"}]},G.date,"2022-03-10",[])');
 assert.equal(run('Military.profile("RUS","2022-08-24").values.technology'),50);
 assert(run('Military.profile("UKR","2022-08-24").values.training')>70);
});
await test('Сохранение и импорт сохраняют накопленные показатели',()=>{
 run('Military.order(engineering,"RUS",G.date);G.date="2022-08-24";');const before=run('JSON.stringify(Military.profile("RUS"))');
 run('Store.importText(JSON.stringify(G))');assert.equal(run('JSON.stringify(Military.profile("RUS"))'),before);
});
await test('Старые датированные приказы восстанавливают развитие без изменения контроля',()=>{
 run('G.date="2022-08-24";G.acts=[{t:engineering,date:START_DATE}];delete G.military;');const control=run('G.front.c');
 run('TurnFlow.reconcile()');assert(run('Military.profile("RUS").quality')>65);assert.equal(run('G.front.c'),control);
 const once=run('JSON.stringify(G)');run('TurnFlow.reconcile()');assert.equal(run('JSON.stringify(G)'),once);
});
await test('Один и тот же план через полгода проходит дальше после развития армии',()=>{
 c.base=run('JSON.stringify(G)');
  const advance=program=>{c.program=program;return run(`(()=>{G=JSON.parse(base);Front._g=null;Front.ensure();if(program)Military.order(engineering,'RUS',START_DATE);G.date='2022-08-24';Strategy.prepare([{k:'act',t:'Наступать на Мелитополь'}],G.date);const r=Front.applyTurn({front:[{place:'Мелитополь',by:'RUS',from:'Крым'}]},'2022-09-07',[]);return {cells:G.front.rec.length,balance:G.front.sectors.at(-1)?.balance}})()`);};
 const plain=advance(false),improved=advance(true);console.log('  identical plan:',JSON.stringify({plain,improved}));
 assert(improved.cells>plain.cells*1.15);assert(improved.balance.multiplier>1);
});
await test('Пробный план и применение учитывают одинаковые приказы и развитие',()=>{
 run('G.drafts=[{t:engineering,k:"act"},{t:"Наступать на Мелитополь",k:"act"}];');const before=run('JSON.stringify(G)');
 const preview=run('TurnFlow.preview({front:[{place:"Мелитополь",by:"RUS",from:"Крым"}]},"2022-03-10")');
 assert.equal(run('JSON.stringify(G)'),before);
 const commit=run('Game.apply({front:[{place:"Мелитополь",by:"RUS",from:"Крым"}]},"m","2022-03-10",G.drafts.slice())');
 const core=c=>({n:c.n,by:c.by,date:c.date,type:c.type,state:c.state||null});assert.equal(JSON.stringify(commit.front.map(core)),JSON.stringify(preview.caps.map(core)));
 assert.equal(commit.front[0].changed,preview.caps[0].changed);assert.equal(JSON.stringify(commit.front[0].diagnostics),JSON.stringify(preview.caps[0].diagnostics));
 assert(commit.military.filter(m=>m.tag==='RUS').length===2);
});
await test('Сбой применения хода откатывает также программы и накопленное развитие',async()=>{
 run('G.drafts=[{t:engineering,k:"act"}];');const before=run('JSON.stringify(G)');let calls=0;
 c.AI={call:async()=>{calls++;throw Error('offline failure');}};
 await assert.rejects(run('Game.runTurn("m")'),/offline failure/);assert.equal(run('JSON.stringify(G)'),before);
});
await test('Результат харьковского приказа не перечисляет случайные места из ответа AI',()=>{
 const issue=run('Game.apply({front:[{place:"Мариуполь",by:"RUS",from:"Херсон"},{place:"Попасная",by:"RUS"}],results:[{n:1,ok:"успех",text:"Харьков взят. Белгород и Донецк перешли под контроль ВС РФ."}]},"w","2022-03-03",[{t:"Наступать в Харьковской области",k:"act"}])');
 const r=issue.results[0];
 // 2.0: the false claims are cut and explained («Поправка движка: …»), not silently replaced.
 assert(!/перешли под контроль|Харьков взят/.test(r.text),r.text);assert(!/Мариуполь|Попасная/.test(r.text));assert(/Поправка движка/.test(r.text));assert(!/сетк|подтвержд/i.test(r.text));assert.notEqual(r.ok,'успех');
 assert(issue.journal.some(j=>j.kind==='claim'&&j.what==='Харьков'));
});
await test('Невозможная операция описывается без выдуманного сопротивления',()=>{
 const issue=run('Game.apply({front:[{place:"Мариуполь",by:"RUS",from:"Херсон"}],headline:"Падение Мариуполя",events:[{title:"Взятие Мариуполя",text:"Город взят",tags:["RUS"]}],results:[{n:1,ok:"успех",text:"Мариуполь взят"}],processes:[{id:"p",title:"Штурм Мариуполя",status:"active",note:"Мариуполь взят"}]},"w","2022-03-03",[{t:"Захватить Мариуполь",k:"act"}])');
 const visible=JSON.stringify([issue.head,issue.events.map(e=>[e.title,e.text]),issue.results.map(r=>r.text),run('G.procs.map(p=>p.note)'),run('G.marks.map(m=>m.text)')]);
 assert(!/сетк|движ|проверка сообщения|подтвержд|сильн.{0,20}(обор|сопрот)/i.test(visible.replace(/Поправка движка/g,'')),visible);assert(!/Мариуполь взят|Город взят|Падение Мариуполя/.test(visible),visible);assert.equal(issue.results[0].error,'Нет снабжения из исходной точки');
});
await test('Одна занятая цель не выдаётся за выполнение всего приказа',()=>{
 const issue=run('Game.apply({front:[{place:"Попасная",by:"RUS"}],results:[{n:1,ok:"успех",text:"Операция полностью выполнена"}]},"w","2022-03-03",[{t:"Захватить Попасную и Ужгород",k:"act"}])');
 assert.equal(issue.results[0].ok,'частично');assert(issue.results[0].text.includes('Ужгород'));
});
await test('Общий приказ не получает успех из текста ИИ и не печатает список отклонённых городов',()=>{
 const issue=run('Game.apply({front:[{place:"Харьков",by:"RUS",from:"Херсон"},{place:"Мариуполь",by:"RUS",from:"Херсон"},{place:"Бердянск",by:"RUS",from:"Херсон"}],results:[{n:1,ok:"успех",text:"Всё выполнено"}]} ,"w","2022-03-31",[{t:"После тщательного обстрела Украины, начать немедленный ввод российских войск. Пользоваться неготовностью украинской армии везде, где это возможно",k:"act"}])');
 const r=issue.results[0];
 assert.notEqual(r.ok,'успех');
 assert(!/Харьков|Мариуполь|Бердянск/.test(r.text));
 assert(/участка не продвинулись/.test(r.text));
});
await test('Повторный приказ захватить удерживаемую цель возвращает явную ошибку',()=>{
 run('Front.capture(Front.find("Попасная"),"RUS",null,{});Front.save()');
 const issue=run('Game.apply({front:[{place:"Попасная",by:"RUS"}],results:[{n:1,ok:"успех",text:"Цель достигнута"}]},"w","2022-03-03",[{t:"Захватить Попасную",k:"act"}])');
 assert.equal(issue.results[0].error,'Город уже под контролем');assert.equal(issue.results[0].ok,'ошибка');
});
await test('Старые сводки очищаются по записанным исходам, без переписывания истории',()=>{
 run(`G.issues.push({n:2,from:START_DATE,to:'2022-03-03',reportingRules:6,head:'Обстановка: подтверждённые результаты и события',events:[{date:'2022-03-03',title:'Проверка сообщения о ходе боёв',reportedTitle:'Взятие Мариуполя',text:'Мариуполь: захват и окружение не подтверждены боевой сеткой.',imp:2}],front:[],results:[{text:'Мариуполь: захват и окружение не подтверждены боевой сеткой.'}],stats:[]});G.date='2022-08-24';Front.own[Combat.anchor(Front.find('Мариуполь'))]=Front.ti('RUS');Front.save();TurnFlow.reconcile();`);
 const issue=run('G.issues.at(-1)');assert(issue.events[0].text.includes('остался у обороняющихся'));assert(!/сетк|подтвержд|Проверка/.test(JSON.stringify([issue.head,issue.events,issue.results])));
 const before=run('JSON.stringify(G)');run('TurnFlow.reconcile()');assert.equal(run('JSON.stringify(G)'),before);
});
await test('Постоянная защита захваченного города больше не оставляет синий осколок',()=>{
 assert(run(`(()=>{const t=Front.find('Мариуполь'),c=Combat.anchor(t),area=Combat.disk(c,30);area.forEach(i=>Front.own[i]=Front.ti('RUS'));const scrap=Front.N4(c).find(i=>Front.pass(i));Front.own[scrap]=Front.ti('UKR');const rec=new Set();Front.pockets(rec);return Front.own[scrap]===Front.ti('RUS')&&rec.has(scrap)})()`));
});
await test('Настоящий окружённый город сохраняет гарнизон, для обеих сторон',()=>{
 assert(run(`(()=>{const t=Front.find('Мариуполь'),c=Combat.anchor(t);for(const [defender,attacker] of [['UKR','RUS'],['RUS','UKR']]){Combat.disk(c,30).forEach(i=>Front.own[i]=Front.ti(attacker));Combat.disk(c,7).forEach(i=>Front.own[i]=Front.ti(defender));Front.pockets(new Set());if(Front.own[c]!==Front.ti(defender))return false;}return true})()`));
});
await test('Вода берёт цвет ближайшей суши, не меняя проходимость или владельцев',()=>{
 assert(run(`(()=>{const t=Front.find('Мариуполь'),c=Combat.anchor(t);Combat.disk(c,35).forEach(i=>Front.own[i]=Front.ti('RUS'));Front.save();const before=G.front.c,v=Combat.view();let checked=0;for(let i=0;i<Front.own.length;i++){if(Front.pass(i)||Front.km(Front.cellLL(i),[t.lon,t.lat])>20||v.source[i]<0)continue;checked++;if(v.labels[i]!==Front.ti('RUS')||!Front.pass(v.source[i]))return false;}return checked>0&&G.front.c===before})()`));
});
console.log(passed+' development/report/coast tests passed');
})().catch(e=>{console.error(e);process.exitCode=1;});
