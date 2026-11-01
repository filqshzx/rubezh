const assert=require('assert');
const {run,c}=require('./harness')();let passed=0;
function test(name,fn){run('Game.newGame("RUS","normal");Front.ensure();Front.terr();G.procs=[]');fn();passed++;console.log('PASS',name);}
test('План и медиапоручение не исполняют вложенные атаки',()=>{
 for(const text of ['Подготовьте план строительства завода','Подготовить план: нанести удар по Попасной; атаковать Киев','Как нанести удар по Попасной?','Создать фильм: нанести удар по Одессе']){
  c.order=text;
  run('Intelligence.ensure().reports.push({id:"test",place:"Попасная",status:"new",actionable:true,expires:"2022-04-01",confidence:"high"})');
  assert.equal(run('Intelligence.resolve([{k:"act",t:order}],G.date).length'),0);
  assert.equal(run('Intelligence.resolveGeneral([{k:"act",t:order}],G.date).length'),0);
  run('Strategy.prepare([{k:"act",t:order}],G.date)');assert.equal(run('Strategy.active(G.player).length'),0);
  assert.equal(run('Economy.classify(order)'),null);
 }
});
test('Медиапоручение не заменяет независимые заводские программы',()=>{
 run('Game.apply({},"w","2022-03-03",[{k:"act",t:"Развивать импортозамещение"},{k:"act",t:"Создать производство микросхем"},{k:"act",t:"Подготовить к выпуску кино и компьютерные игры"}])');
 assert.equal(run('Object.keys(Economy.ensure().policies.RUS).length'),2);
 assert.equal(run('G.assignments.length'),1);
 run('Game.apply({},"y","2022-10-03",[])');
 assert.equal(run('Object.keys(Economy.ensure().policies.RUS).length'),0);
 const assets=run('Economy.ensure().assets.RUS');run('Game.apply({},"w","2022-10-10",[])');assert.equal(run('Economy.ensure().assets.RUS'),assets);
});
test('Ошибочное поле докладов не ломает ход',()=>{
 assert.doesNotThrow(()=>run('Game.apply({assignment_reports:{}},"w","2022-03-03",[{k:"act",t:"Продумать план борьбы с санкциями"}])'));
});
test('Смешанный массовый приказ использует объекты, не районные предложения модели',()=>{
 const issue=run('Game.apply({strike_targets:[{n:1,place:"Киев",type:"command"}]},"w","2022-03-03",[{k:"act",t:"Провести массовую бомбардировку Украины, удар по флоту и авиации"}])');
 assert(issue.strikes.length>3);assert(issue.strikes.every(s=>s.objectId));
 assert(issue.strikes.some(s=>s.objectType==='airbase'));assert(issue.strikes.some(s=>s.objectType==='port'));
 assert(!issue.strikes.some(s=>s.damage&&!s.objectId));
});
test('Недостаток боезапаса возвращает явную ошибку',()=>{
 run('Strategy.side("RUS").stock=0');const issue=run('Game.apply({},"w","2022-03-03",[{k:"act",t:"Массированный удар по Украине"}])');
 assert(issue.strikes.length);assert(issue.strikes.every(s=>s.error&&!s.attempted));assert(/боеприпас/.test(issue.results[0].error));
});
test('Урон построенному заводу снижает его собственный выпуск',()=>{
 run('Game.apply({},"w","2022-03-03",[{k:"act",t:"Увеличить производство военной техники"}]);Game.apply({},"y","2022-10-03",[])');
 const before=run('WorldProjects.production("RUS",G.date)');assert(before>0);
 run('G.worldProjects.forEach(s=>Infra.hit(Infra.byId("built_"+s.id),1,G.date,"UKR"))');
 assert(run('WorldProjects.production("RUS",G.date)')<before*.1);
 const state=run('JSON.stringify(G)');c.saved=state;run('Store.importText(saved)');assert(run('WorldProjects.production("RUS",G.date)')<before*.1);
});
test('Газета скрывает неподтверждённое и повторное, не меняя историю',()=>{
 c.issue={events:[{date:'2022-03-03',title:'Ложный захват',text:'Киев взят',frontVerified:false,imp:3},{date:'2022-03-03',title:'Новость',text:'Текст',imp:1},{date:'2022-03-03',title:'Новость',text:'Текст',imp:3}]};
 const original=JSON.stringify(c.issue);assert.equal(run('Experience.news(issue).length'),1);assert.equal(run('Experience.news(issue)[0].imp'),3);assert.equal(JSON.stringify(c.issue),original);
});
test('Доклад приходит на следующем ходе без повторного приказа',()=>{
 run('Game.apply({},"w","2022-03-03",[{k:"act",t:"Подготовьте план развития производства"}])');
 c.assignmentId=run('G.assignments[0].id');
 const issue=run('Game.apply({assignment_reports:[{id:assignmentId,text:"Предлагается начать с подготовки кадров. Исполнение требует отдельного распоряжения.",status:"completed"}]},"w","2022-03-10",[])');
 assert.equal(run('G.assignments.length'),1);assert.equal(run('G.assignments[0].status'),'ready');assert(issue.events.some(e=>e.assignmentId===c.assignmentId));assert.equal(run('WorldProjects.ensure().length'),0);
});
test('Новый пользовательский сейв импортируется без записи исходного файла',()=>{
 const fs=require('fs'),path=require('path'),file=path.join(__dirname,'../saves/rubezh_RUS_2022-03-03.json'),before=fs.readFileSync(file,'utf8');
 c.saveText=before;const original=JSON.parse(before);run('Store.importText(saveText)');assert.equal(run('G.date'),original.date);assert.equal(run('G.front.c'),original.front.c);
 run('Game.apply({},"w",D.add(G.date,7),[{k:"act",t:"Подготовьте план развития кино"}])');assert.equal(run('G.assignments.at(-1).mode'),'plan');assert.equal(fs.readFileSync(file,'utf8'),before);
});
// --- v1.1: хроника от игрока, конкретика, живые тексты ---
if(run('typeof esc')==='undefined')run('var esc=s=>String(s??"").replace(/[&<>"]/g,ch=>({"&":"&amp;","<":"&lt;",">":"&gt;",\'"\':"&quot;"})[ch])');
test('Промпт: события — следствия действий игрока, реальный календарь лишь фон, нужны конкретика и цитаты',()=>{
 const pr=run('Game.turnPrompt("w")');
 assert(!pr.sys.includes('независимо от приказов игрока'));
 assert(pr.sys.includes('прямые последствия приказов игрока'));
 assert(pr.sys.includes('НЕ пересказывай реальные события по их историческим датам'));
 assert(pr.sys.includes('"quote"')&&pr.sys.includes('"cause"'));
 assert(!/редакция перепишет/.test(pr.p));
});
test('Причина и прямая речь события сохраняются и показываются в карточке',()=>{
 const iss=run('Game.apply({events:[{date:"2022-03-01",title:"Шольц объявил спецфонд бундесвера на 100 млрд €",text:"Бундестаг одобрил фонд. Германия впервые поставит оружие Украине.",tags:["DEU"],imp:2,cause:"в ответ на удар по Киеву",quote:"Шольц: «Мы живём в новую эпоху»"},{date:"2022-03-02",title:"Пустая цитата",text:"Текст события без цитаты.",tags:["FRA"],imp:1,quote:"null",cause:"null"}]},"w","2022-03-03",[])');
 const e=iss.events.find(e=>/Шольц/.test(e.title)),f=iss.events.find(e=>e.title==='Пустая цитата');
 assert.equal(e.cause,'удар по Киеву');assert.equal(e.quote,'Шольц: «Мы живём в новую эпоху»');
 assert(!f.quote&&!f.cause,JSON.stringify(f));
 c.ev=e;const html=run('Experience.article(ev,G.issues.at(-1),0,new Set(),{noPhoto:true,inline:true})');
 assert(html.includes('В ответ на: удар по Киеву'),html);assert(html.includes('<b>Шольц:</b> «Мы живём в новую эпоху»'),html);
});
test('Заголовок поручения — с заглавной буквы и по слову, а не сырой приказ',()=>{
 assert.equal(run('Intent.eventTitle("подключить все медиаресурсы для поднятия патриотического духа российской общественности. подготовить к выпуску кино")'),'Подключить все медиаресурсы для поднятия патриотического духа российской…');
 assert.equal(run('Intent.eventTitle("продумать план")'),'Продумать план');
});
test('Сводка фронта — по направлениям одной фразой',()=>{
 const notes=[{name:'Херсон',title:'Установлен контроль: Херсон',tags:['RUS'],pop:280000},{name:'Мелитополь',title:'Установлен контроль: Мелитополь',tags:['RUS'],pop:150000},{name:'Глухов',title:'Установлен контроль: Глухов',tags:['RUS'],pop:31000},{name:'Счастье',title:'Установлен контроль: Счастье',tags:['LPR'],pop:11000}];
 c.notes=notes;const s=run('TurnFlow.summaryText(notes)');
 assert(s.includes('Юг: под контролем российских войск — Херсон и Мелитополь.'),s);
 assert(s.includes('Север: под контролем российских войск — Глухов.'),s);
 assert(s.includes('Донбасс: под контролем подразделений ЛНР — Счастье.'),s);
 assert(!/установили контроль над/.test(s));
});
test('Удар: живой рассказ ИИ — в тексте, проверенный список — в подробностях',()=>{
 c.rows=[{n:1,success:true,attempted:true}];
 const issue={results:[{n:1,text:'По району сосредоточения 1-й танковой бригады ВСУ под Черниговом нанесён высокоточный удар; фортификации частично разрушены.'}]};c.iss=issue;
 const st=run('Intelligence.story(rows,iss,[])');assert(/танковой бригады/.test(st.text),JSON.stringify(st));
 issue.results[0].text='Удар по Чернигову: российские войска взяли город под контроль после массированного обстрела позиций.';
 assert.equal(run('Intelligence.story(rows,iss,[])'),null,'рассказ с захватом не публикуется');
 c.rows=[{n:1,success:false,attempted:true}];issue.results[0].text='По району сосредоточения нанесён высокоточный удар, фортификации полностью разрушены.';
 assert.equal(run('Intelligence.story(rows,iss,[])'),null,'без подтверждённого поражения — только проверенный текст');
});
test('Заглушка о санкциях не дублирует конкретную новость ИИ',()=>{
 run('WarEconomy.ensure().sanctions.RUS.announced=0');c.iss={events:[{world:true,title:'ЕС отключил Сбербанк и ВТБ от SWIFT',text:'Фон дер Ляйен объявила шестой пакет санкций.'}]};
 const lvl=run('WarEconomy.sanctionLevel("2022-04-01")');
 const out=run('WarEconomy.news("2022-03-25","2022-04-01",iss)');
 assert(!out.some(e=>/санкц/i.test(e.title)),JSON.stringify(out));
 if(lvl>=1)assert(run('WarEconomy.ensure().sanctions.RUS.announced')>=1);
 assert(!/Новый пакет санкций/.test(require('fs').readFileSync(require('path').join(__dirname,'../src/wareconomy.js'),'utf8')));
});
test('Сохранение 10.03: хроника открывается, Газета убрана из верхней панели',()=>{
 const fs=require('fs'),path=require('path'),file=path.join(__dirname,'../saves/rubezh_RUS_2022-03-10.json'),before=fs.readFileSync(file,'utf8');
 c.saveText=before;run('Store.importText(saveText)');assert.equal(run('G.date'),JSON.parse(before).date);
 const html=run('G.issues.flatMap(is=>is.events.map((e,i)=>Experience.article(e,is,i,new Set(),{noPhoto:true,inline:true}))).join("")');
 assert(html.length>1000);assert.equal(fs.readFileSync(file,'utf8'),before);
 const index=fs.readFileSync(path.join(__dirname,'../src/index.html'),'utf8');
 assert(!/data-a="paper"/.test(index),'кнопка «Газета» убрана');
 assert(/id="chPaper">Весь выпуск/.test(fs.readFileSync(path.join(__dirname,'../src/ui.js'),'utf8')),'«Весь выпуск» в хронике остаётся');
 assert(/charAt\(0\)\.toUpperCase\(\).*Испытания проекта|Испытания проекта/.test(fs.readFileSync(path.join(__dirname,'../src/military.js'),'utf8')));
});
test('Редакция не переписывает заметки ИИ отдельным запросом, чистка фактов остаётся',()=>{
 const src=run('Narrator.write.toString()');assert(!/AI\.call/.test(src),src);
 c.iss={events:[{world:true,title:'Шольц объявил спецфонд на 100 млрд €',text:'Бундестаг одобрил решение.',tags:['DEU']}]};
 run('Narrator.write(iss)');assert.equal(c.iss.events[0].title,'Шольц объявил спецфонд на 100 млрд €');
});
console.log(passed+' narrative regression checks passed');
