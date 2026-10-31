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
console.log(passed+' narrative regression checks passed');
