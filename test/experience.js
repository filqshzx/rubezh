const assert=require('assert'),{run,c}=require('./harness')();let passed=0;
function test(name,fn){run('Game.newGame("RUS","normal");Front.ensure();Front.terr();G.procs=[]');fn();console.log('PASS',name);passed++;}
test('Простые слова распознаются без слова инвестиции',()=>{
 for(const text of ['Ускорить производство','Наладить выпуск процессоров','Построить завод']){c.text=text;assert.equal(run('Economy.classify(text)?.kind'),'industry');}
 for(const text of ['Увеличить выпуск техники','Хочу больше танков','Масштабировать военное производство']){c.text=text;assert(run('Military.kinds(text).includes("logistics")'));assert.equal(run('Economy.classify(text)'),null);}
 for(const text of ['Придумать защиту техники от дронов','Изучить новую технику']){c.text=text;assert(run('Military.kinds(text).includes("technology")'));}
});
test('Обсуждение и запрет не запускают производство',()=>{
 for(const text of ['Не нужно увеличивать производство','Как увеличить выпуск техники?','Что если построить завод?']){c.text=text;assert.equal(run('Economy.classify(text)'),null);run('Military.order(text,"RUS",G.date)');assert.equal(run('Military.profile("RUS").programs.length'),0);}
});
test('ИИ распознаёт нестандартное намерение, но не придумывает новые приказы и бонусы',()=>{
 const i=run('Game.apply({order_intents:[{n:1,kind:"military_production"}],military_projects:[{owner:"RUS",kind:"logistics",name:"Поставка",equipment_type:"программа оснащения",purpose:"ускорение поставок войскам"}]},"w","2022-03-03",[{k:"act",t:"Пусть наша техника поступает в части быстрее"}])');assert(run('Military.profile("RUS").programs.some(p=>p.kind==="logistics")'));assert(run('Military.profile("RUS").values.logistics<55'));assert.equal(i.siteEvents[0].kind,'military_factory');assert(i.results[0].text.includes('Поставка')); 
 run('Game.newGame("RUS","normal");G.procs=[];Game.apply({order_intents:[{n:2,kind:"technology"}]},"w","2022-03-03",[])');assert.equal(run('Military.profile("RUS").programs.length'),0);
 run('Game.apply({order_intents:[{n:1,kind:"technology"}]},"w","2022-03-10",[{k:"act",t:"Что если попробовать по-другому?"}])');assert.equal(run('Military.profile("RUS").programs.length'),0);
});
test('Площадка в неподконтрольном городе не переносится молча в столицу',()=>{
 const i=run('Game.apply({},"w","2022-03-03",[{k:"act",t:"Восстановить инфраструктуру Киева"}])');assert.equal(i.results[0].ok,'ошибка');assert.equal(run('WorldProjects.ensure().length'),0);assert(!run('Economy.ensure().policies.RUS?.recovery'));
});
test('Игрок задаёт назначение, движок сохраняет название и сроки разработки',()=>{
 const i=run('Game.apply({military_projects:[{owner:"RUS",kind:"technology",name:"Заслон",equipment_type:"комплекс защиты",purpose:"защита от дронов"}]},"w","2022-03-03",[{k:"act",t:"Придумать защиту техники от дронов"}])');
 assert(i.developmentProjects.some(p=>p.name==='Заслон'));assert(!i.results[0].text.includes('из 100'));assert(run('Military.profile("RUS").values.technology>50'));
});
test('Разные области исследований дают разные проекты, повтор не создаёт дубликат',()=>{
 run('Game.apply({},"w","2022-03-03",[{k:"act",t:"Разработать новые военные технологии"},{k:"act",t:"Придумать защиту техники от дронов"}])');assert.equal(run('Military.side("RUS").programs.filter(p=>p.kind==="technology").length'),2);assert(run('Military.projects().some(p=>p.type==="мобильный комплекс защиты от беспилотников"&&p.name)'));
 run('Game.apply({},"w","2022-03-10",[{k:"act",t:"Придумать защиту техники от дронов"}])');assert.equal(run('Military.side("RUS").programs.filter(p=>p.kind==="technology").length'),2);assert(run('Military.profile("RUS").values.technology<55'));
});
test('Газета не объявляет завод открытым до реального ввода',()=>{
 const i=run('Game.apply({headline:"В Москве открыт завод",events:[{title:"В Москве открыт завод",text:"Завод процессоров введён в строй.",tags:["RUS"],imp:3}],markers:[{icon:"build",title:"Завод открыт",tag:"RUS",lat:55.75,lon:37.62}]},"w","2022-03-03",[{k:"act",t:"Построить завод процессоров"}])');assert(i.events.some(e=>e.title.startsWith('Работы продолжаются')));assert(!i.head.includes('открыт'));assert(!run('G.marks.some(m=>m.title==="Завод открыт")'));
});
test('Завод появляется в газете и на карте после реального приказа, работает после ввода',()=>{
 let i=run('Game.apply({},"m","2022-03-24",[{k:"act",t:"Наладить производство процессоров с китайскими учёными"}])');
 assert.equal(run('new Set(G.worldProjects.map(s=>s.group||s.key)).size'),1);assert.equal(run('G.worldProjects[0].state'),'construction');assert(i.events.some(e=>e.siteVerified));assert(!i.results[0].text.includes('ВВП'));assert(i.results[0].details.includes('ВВП'));
 i=run('Game.apply({},"h","2022-09-24",[])');assert.equal(run('G.worldProjects[0].state'),'working');assert(run('Economy.ensure().assets.RUS>0'));assert.equal(i.siteEvents.length,run('G.worldProjects.length'));
 i=run('Game.apply({},"w","2022-10-01",[])');assert.equal(i.siteEvents.length,0);assert.equal(run('new Set(G.worldProjects.map(s=>s.group||s.key)).size'),1);
});
test('Назначение площадки ИИ проверяется на подконтрольную территорию',()=>{
 run('Game.apply({site_projects:[{n:1,name:"Северный цех",place:"Москва",lon:37.62,lat:55.75}]},"w","2022-03-03",[{k:"act",t:"Построить завод"}])');assert.equal(run('G.worldProjects[0].name'),'Северный цех');assert.equal(run('Game.owner(G.worldProjects[0].region)'),'RUS');
 assert(run('WorldProjects.location("","CHN").lon>100'));
});
test('Отмена стройки не превращается в работающий завод',()=>{
 run('Game.apply({},"w","2022-03-03",[{k:"act",t:"Построить завод процессоров"}]);Game.apply({},"w","2022-03-10",[{k:"act",t:"Приостановить производство процессоров"}]);Game.apply({},"y","2023-03-10",[])');assert.equal(run('G.worldProjects[0].state'),'paused');assert(run('G.worldProjects[0].work<180'));
});
test('Утрата площадки останавливает ввод, возвращение позволяет завершить работы',()=>{
 run('Game.apply({},"m","2022-03-24",[{k:"act",t:"Построить завод"}]);G.own[G.worldProjects[0].region]="UKR";Game.apply({},"y","2023-03-24",[])');assert.equal(run('G.worldProjects[0].state'),'occupied');assert.equal(run('G.worldProjects[0].work'),28);assert(!run('Economy.ensure().assets?.RUS'));
 run('delete G.own[G.worldProjects[0].region];Game.apply({},"h","2023-09-24",[])');assert.equal(run('G.worldProjects[0].state'),'working');assert.equal(run('Economy.ensure().assets.RUS'),2);
});
test('Военное производство ускоряет реальное пополнение, повреждения ограничивают его',()=>{
 run('Game.apply({},"h","2022-08-24",[{k:"act",t:"Хочу больше танков"}])');assert.equal(run('G.worldProjects[0].kind'),'military_factory');assert.equal(run('G.worldProjects[0].state'),'working');assert(run('WorldProjects.production("RUS",G.date)>0'));
 run('Infra.hit(Infra.byId("built_"+G.worldProjects[0].id),.3,G.date,"UKR")');const n=run('WorldProjects.production("RUS",G.date)');assert(n>0&&n<.12);run('Game.apply({},"w",D.add(G.date,1),[])');assert.equal(run('G.worldProjects[0].state'),'damaged');
});
test('Восстановление уменьшает реальные повреждения и завершается',()=>{
 run('const loc=WorldProjects.location("","RUS");Strategy.ensure().damage.push({owner:"RUS",region:loc.region,date:G.date,production:.3,logistics:.3})');
 run('Game.apply({},"w","2022-03-03",[{k:"act",t:"Восстановить инфраструктуру"}])');assert(run('Strategy.damage("RUS",G.worldProjects[0].region,G.date).production<.3*(1-7/60)'));
 run('Game.apply({},"h","2022-08-24",[])');assert.equal(run('G.worldProjects[0].state'),'restored');assert(!run('Economy.ensure().policies.RUS.recovery'));
});
test('Отмена восстановления прекращает дополнительный темп ремонта',()=>{
 run('const loc2=WorldProjects.location("","RUS");Strategy.ensure().damage.push({owner:"RUS",region:loc2.region,date:G.date,production:.3,logistics:.3});Game.apply({},"w","2022-03-03",[{k:"act",t:"Восстановить инфраструктуру"}]);Game.apply({},"w","2022-03-10",[{k:"act",t:"Приостановить восстановление инфраструктуры"}])');
 assert.equal(run('G.worldProjects[0].state'),'paused');const value=run('Strategy.damage("RUS",G.worldProjects[0].region,G.date).production');assert(Math.abs(value-.3*(1-(14+7*.3)/60))<.0001);
});
test('Сохранение объектов не меняет контроль и исторические показатели',()=>{
 run('Game.apply({},"w","2022-03-03",[{k:"act",t:"Построить завод"}])');const state=run('JSON.stringify({sites:G.worldProjects,C:G.C.RUS.s,front:G.front.c,date:G.date})');run('Store.importText(JSON.stringify(G))');assert.equal(run('JSON.stringify({sites:G.worldProjects,C:G.C.RUS.s,front:G.front.c,date:G.date})'),state);
});
test('Замысел показывает намерение, без изменения фронта и выдачи приказа',()=>{
 const control=run('G.front.c'),p=run('Experience.preview("Сомкнуть клещи у Угледара")');assert(p?.kind==='pincer');assert(p.target.name==='Угледар');assert.equal(run('G.front.c'),control);assert.equal(run('G.drafts.length'),0);
 assert.equal(run('Experience.preview("Увеличить выпуск техники")'),null);
});
console.log(passed+' experience checks passed');
