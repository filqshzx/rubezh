const assert=require('assert'),{run}=require('./harness')();let passed=0;
function test(name,fn){run('Game.newGame("RUS","normal");Front.ensure();Front.terr()');fn();console.log('PASS',name);passed++;}
test('Массированный удар без событий ИИ создаёт собственные записи и метки',()=>{
 const before=run('G.front.c');
 const issue=run('Game.apply({results:[{n:1,ok:"успех",text:"Приказ выполнен"}]},"w","2022-03-03",[{k:"act",t:"Нанести массовый ракетный удар по Украине перед вторжением"}])');
 assert(issue.strikes.length>0&&issue.strikes.length<=12);assert(issue.strikes.every(s=>s.mass&&s.attempted));assert(issue.events.some(e=>e.strikeVerified));assert(issue.marks.length>=issue.strikes.length);assert.equal(run('G.front.c'),before);assert.equal(issue.results[0].kind,'strike');assert(!/оборoняющ|оборoняющие|сохранили контроль/i.test(issue.results[0].text));
 assert(run('G.marks.filter(m=>m.engine==="strike").every(m=>!!m.text&&m.tie==="turns:2")'));
 assert(!issue.results[0].text.includes('Результативных ударов:'));
 assert(issue.results[0].details.includes('боезапас'));assert(!/усл\. ед|млрд|%/.test(issue.results[0].details));
});
test('Метка удара сохраняется после повторной синхронизации карты',()=>{
 run('Game.apply({},"w","2022-03-03",[{k:"act",t:"Нанести массированный ракетный удар по Украине"}])');const before=run('G.marks.filter(m=>m.engine==="strike").length');run('Combat.sync();Combat.sync()');assert.equal(run('G.marks.filter(m=>m.engine==="strike").length'),before);
});
test('Рекомендации и отмена не запускают удары',()=>{
 for(const t of ['Не наносить массовый ракетный удар по Украине','Обсудить возможность нанести массовый ракетный удар по Украине','Отменить массовый ракетный удар по Украине']){assert(!run('Intelligence.strikeOrder('+JSON.stringify(t)+')'));}
});
test('Удар не захватывает названный город по ошибочному front ИИ',()=>{
 const issue=run('Game.apply({front:[{place:"Попасная",by:"RUS",type:"capture"}],results:[{n:1,ok:"успех",text:"Попасная захвачена"}]},"w","2022-03-03",[{k:"act",t:"Нанести ракетный удар по Попасной"}])');
 assert.equal(issue.front.length,0);assert.equal(run('Operations.owner(Front.find("Попасная"))'),'UKR');assert.equal(issue.results[0].kind,'strike');
});
function intel(success){
 run('Intelligence.ingest({intelligence:[{place:"Харьков",text:"Обнаружены позиции гарнизона",confidence:"high"}]},G.date,G.date)');
 run(`(()=>{const r=G.intelligence.reports[0];for(let i=0;i<1000;i++){const id='fixture'+i,h=(id+G.date).split('').reduce((n,c)=>(n*33+c.charCodeAt(0))>>>0,0);if((h%100<80)===${success}){r.id=id;break;}}})()`);
 return run('Game.apply({results:[{n:1,ok:"провал",text:"Харьков: обороняющиеся сохранили контроль над населённым пунктом"}]},"w","2022-03-03",[{k:"act",t:"Нанести удар по военной цели в районе Харькова [разведка:"+G.intelligence.reports[0].id+"]"}])');
}
test('Успешный удар по разведке одинаково описан в метке и газете',()=>{
 const issue=intel(true);assert(issue.strikes[0].success);assert.equal(issue.results[0].ok,'успех');assert((issue.results[0].text+' '+issue.results[0].details).includes(issue.strikes[0].text));assert(run('G.marks.some(m=>m.engine==="strike"&&m.text.includes("потери личного состава"))'));assert.equal(run('Operations.owner(Front.find("Харьков"))'),'UKR');
});
test('Неподтверждённый результат удара не превращается в сообщение о захвате',()=>{
 const issue=intel(false);assert(!issue.strikes[0].success);assert.equal(issue.results[0].ok,'частично');assert(/не подтверждено/.test(issue.results[0].text+' '+issue.results[0].details));assert(!/захват|установил[аи]? контроль/.test(issue.results[0].text));assert.equal(run('G.intelligence.effects.length'),0);
});
test('Устаревшее донесение не получает выдуманное исполнение или метку',()=>{
 run('Intelligence.ingest({intelligence:[{place:"Попасная",text:"Позиции гарнизона"}]},G.date,G.date);G.intelligence.reports[0].expires="2022-01-01"');
 const issue=run('Game.apply({results:[{n:1,ok:"успех",text:"Удар выполнен"}]},"w","2022-03-03",[{k:"act",t:"Нанести удар по Попасной [разведка:"+G.intelligence.reports[0].id+"]"}])');assert.equal(issue.strikes.length,0);assert.equal(issue.results[0].ok,'частично');assert(!run('G.marks.some(m=>m.engine==="strike")'));
});
test('Длинная сводка группируется, полный текст остаётся в подробностях',()=>{
 const r=run('(()=>{const issue={acts:["Начать наступление везде"],front:Array.from({length:15},(_,i)=>({n:"Пункт "+i,by:"RUS",state:i%3?"advancing":"captured"})),frontRejected:[]},r={n:1};WarReport.result(r,issue);return r;})()');assert(r.text.length<430);assert(/Под контролем: Пункт 0, Пункт 3, Пункт 6, Пункт 9 и ещё 1\./.test(r.text),r.text);assert(!r.text.includes('Пункт 14'));assert(!r.details||!r.details.includes(r.text));
});
test('Загрузка исправляет сохранённую неверную оценку удара без изменения фронта',()=>{
 intel(true);run('G.issues.at(-1).results[0].text="Харьков: обороняющиеся сохранили контроль";G.issues.at(-1).results[0].ok="провал"');const before=run('G.front.c');run('TurnFlow.reconcile()');assert.equal(run('G.issues.at(-1).results[0].ok'),'успех');assert.equal(run('G.front.c'),before);
});
test('Отклонённый удар не оставляет ложную победную метку и новость ИИ',()=>{
 const issue=run('Game.apply({markers:[{title:"Ракетный удар нанесён",text:"Цель уничтожена",tag:"RUS",lat:50.45,lon:30.52}],events:[{title:"Ракетный удар",text:"Цель уничтожена",tags:["RUS"]}]},"w","2022-03-03",[{k:"act",t:"Нанести ракетный удар по НесуществующемуГороду"}])');assert(issue.results[0].error);assert(!run('G.marks.some(m=>/Ракетный удар нанесён/.test(m.title))'));assert(!issue.events.some(e=>e.title==='Ракетный удар'));
});
console.log(passed+' strike/report checks passed');
