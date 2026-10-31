const assert=require('assert'),{run,c}=require('./harness')();let passed=0;
function test(name,fn){run('Game.newGame("RUS","normal");Front.ensure();Front.terr()');fn();passed++;console.log('PASS',name);}

test('Ранняя Украина не наступает: готовность ниже российской',()=>{
 const early=run('({ukr:Front.readiness("UKR","2022-03-01"),rus:Front.readiness("RUS","2022-03-01")})');
 assert(early.ukr<early.rus);
 assert.equal(run('EnemyAI.intent("UKR","2022-03-01")'),'hold');
});

test('Готовность сторон симметрична и растёт по своим правилам',()=>{
 run('EnemyAI.ensure("2022-06-01")');
 assert(run('Front.readiness("RUS","2022-03-01")')>=80);
 assert(run('Front.readiness("UKR","2022-06-01")')>run('Front.readiness("UKR","2022-03-01")'));
 assert(run('Front.readiness("RUS","2022-06-01")')>=run('Front.readiness("RUS","2022-03-01")'));
});

test('У Украины появляются свои программы, но не мгновенный бонус',()=>{
 run('EnemyAI.ensure("2022-06-01")');
 const programs=run('Military.side("UKR").programs.map(p=>p.kind)');
 assert(programs.includes('training'));
 assert(programs.includes('logistics'));
 assert(!programs.includes('adaptation'),'на нормальной сложности полная программа не запускается');
 assert(run('Military.profile("UKR","2022-03-01").quality')<run('Military.profile("UKR","2022-11-01").quality'));
});

test('Сложная сложность даёт противнику полную программу',()=>{
 run('G.diff="hard";EnemyAI.ensure("2022-11-01")');
 const programs=run('Military.side("UKR").programs.map(p=>p.kind)');
 assert(programs.includes('adaptation'));
 assert(programs.includes('technology'));
});

test('Со временем Украина переходит к контратакам, затем к наступлению',()=>{
 run('EnemyAI.ensure("2022-11-01")');
 assert.equal(run('EnemyAI.intent("UKR","2022-11-01")'),'counter');
 run('EnemyAI.ensure("2023-06-01")');
 assert.equal(run('EnemyAI.intent("UKR","2023-06-01")'),'attack');
});

test('Генштаб противника предлагает планы, а не двигает карту напрямую',()=>{
 run('G.date="2022-11-01";EnemyAI.ensure(G.date)');
 const plans=run('Maneuvers.campaignPlans(G.date,7,[])');
 const ukr=plans.filter(p=>p.by==='UKR');
 assert(ukr.length>0,'Украина должна предложить контратаку');
 assert(ukr.every(p=>p.plannedBy==='enemy_staff'&&p.engineCell!=null));
 const before=run('G.front.c');
 run('EnemyAI.plans(G.date,7,[])');
 assert.equal(run('G.front.c'),before,'планирование не меняет карту');
});

test('Планы противника проходят те же проверки снабжения',()=>{
 run('G.date="2022-11-01";G.front.campaignSimulation=true;EnemyAI.ensure(G.date)');
 const issue=run('Game.apply({front:[]},"w","2022-11-08",[])');
 assert(issue.frontPlan.some(o=>o.by==='UKR'));
 const before=run('G.front.c');
 run('Game.apply({front:[]},"w","2022-11-15",[])');
 assert.notEqual(run('G.front.c'),before,'без приказов игрока фронт меняет противник');
});

test('Игрок без приказа не двигается, даже когда противник активен',()=>{
 run('G.date="2022-11-01";G.front.campaignSimulation=true;EnemyAI.ensure(G.date)');
 const issue=run('Game.apply({front:[]},"w","2022-11-08",[])');
 assert.equal(issue.front.filter(x=>x.by==='RUS').length,0);
 assert(!issue.frontPlan.some(o=>o.by==='RUS'));
 const forced=run('Game.apply({front:[{place:"Мелитополь",by:"RUS",from:"Крым"}]},"w","2022-11-15",[])');
 assert(forced.frontRejected.some(f=>f.by==='RUS'&&f.error==='Нет действующего приказа на наступление'));
});

test('Строка для промпта показывает намерение противника',()=>{
 run('EnemyAI.ensure("2022-11-01")');
 const brief=run('EnemyAI.brief("2022-11-01")');
 assert(brief.includes('UKR'));
 assert(brief.includes('намерение'));
});

console.log(passed+' enemy staff checks passed');
