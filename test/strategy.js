const assert=require('assert'),{run,c}=require('./harness')();let passed=0;
function test(name,fn){run('Game.newGame("RUS","normal");Front.ensure();Front.terr();G.procs=[]');fn();passed++;console.log('PASS',name);}
test('Боезапас расходуется при ударах, стоимость попадает в бюджет',()=>{
 const issue=run('Game.apply({},"w","2022-03-03",[{k:"act",t:"Нанести массовый ракетный удар по Украине"}])');assert.equal(issue.strikes.length,12);assert.equal(issue.strikeResources.reduce((n,s)=>n+s.spent,0),48);assert(run('Strategy.side("RUS").stock<300'));assert(run('Economy.ensure().balances.RUS')<-.1);assert(issue.strikes.every(s=>s.ammoSpent===4));
});
test('Без боеприпасов нет удара, повреждений и победной метки',()=>{
 run('Strategy.side("RUS").stock=0');const issue=run('Game.apply({},"w","2022-03-03",[{k:"act",t:"Нанести массовый ракетный удар по Украине"}])');assert(issue.strikes.every(s=>s.error&&!s.attempted));assert(!issue.marks.length);assert.equal(run('Strategy.ensure().damage.length'),0);assert(issue.results[0].error.includes('боеприпасов'));
});
test('Восстановление боезапаса не начисляется дважды и ограничено складом',()=>{
 run('Strategy.side("RUS").stock=10;Strategy.replenish("RUS","2022-03-03")');const n=run('Strategy.side("RUS").stock');assert(n>10);run('Strategy.replenish("RUS","2022-03-03")');assert.equal(run('Strategy.side("RUS").stock'),n);run('Strategy.replenish("RUS","2024-01-01")');assert.equal(run('Strategy.side("RUS").stock'),600);
});
function damage(){run('(()=>{const t=Front.find("Харьков");Strategy.ensure().damage.push({id:"fixture",owner:"UKR",by:"RUS",region:Strategy.region(t),place:t.name,date:G.date,logistics:.3,production:.2});})()');}
test('Повреждения восстанавливаются линейно, старые не действуют',()=>{
 damage();assert.equal(run('Strategy.damage("UKR",Strategy.region(Front.find("Харьков")),"2022-03-11").logistics'),.15);assert.equal(run('Strategy.damage("UKR",Strategy.region(Front.find("Харьков")),"2022-04-25").production'),0);
});
test('Повреждения ограничены и не действуют на другую сторону',()=>{
 damage();damage();damage();assert.equal(run('Strategy.damage("UKR",Strategy.region(Front.find("Харьков")),G.date).logistics'),.5);assert.equal(run('Strategy.damage("RUS",Strategy.region(Front.find("Харьков")),G.date).logistics'),0);
});
test('Повреждения снабжения действительно меняют бюджет движения',()=>{
 const base=run('Strategy.movement("RUS",Front.find("Харьков"),G.date).multiplier');damage();assert(run('Strategy.movement("RUS",Front.find("Харьков"),G.date).multiplier')>base);
 run('Strategy.ensure().damage[0].owner="RUS"');assert(run('Strategy.movement("RUS",Front.find("Харьков"),G.date).multiplier')<base);
});
test('Повреждения производства снижают выпуск боезапаса и ВВП',()=>{
 run('Strategy.side("UKR").stock=0');const saved=run('JSON.stringify(G)');run('Game.apply({},"m","2022-03-24",[])');const plain=run('({stock:Strategy.side("UKR").stock,gdp:G.C.UKR.s.gdp})');c.saved=saved;run('G=JSON.parse(saved);TurnFlow.reset()');damage();const issue=run('Game.apply({},"m","2022-03-24",[])');assert(run('Strategy.side("UKR").stock')<plain.stock);assert(run('G.C.UKR.s.gdp')<plain.gdp);assert(issue.infrastructure.length>0);
});
test('Страны ИИ расходуют тот же боезапас, а игроку нельзя навязать удар полем strikes',()=>{
 run('Game.newGame("UKR","normal");Front.ensure();G.procs=[]');const issue=run('Game.apply({strikes:[{by:"RUS",place:"Харьков",mass:true},{by:"UKR",place:"Белгород",mass:true}]},"w","2022-03-03",[])');assert.equal(issue.strikes.length,1);assert.equal(issue.strikes[0].by,'RUS');assert.equal(issue.strikes[0].ammoSpent,4);assert.equal(run('Strategy.side("UKR").spent'),0);
});
test('Истощение уменьшает темп и исчезает после отдыха',()=>{
 run('Strategy.ensure().fatigue["RUS|"+Strategy.region(Front.find("Харьков"))]={date:G.date,value:40}');assert(run('Strategy.movement("RUS",Front.find("Харьков"),G.date).multiplier')<1);assert.equal(run('Strategy.movement("RUS",Front.find("Харьков"),"2022-05-24").fatigue'),0);
});
test('Приказ создаёт постоянную операцию и продолжается без нового front ИИ',()=>{
 const issue=run('Game.apply({},"w","2022-03-03",[{k:"act",t:"Начать наступление на Харьков"}])');assert(issue.operations.length===1);assert(issue.front.length>0||issue.obstacles.length>0);const op=run('Strategy.ensure().operations[0]');assert(op.last);
});
test('Повтор приказа не дублирует операцию и не сбрасывает старт',()=>{
 run('Strategy.prepare([{k:"act",t:"Начать наступление на Харьков"}],G.date);Strategy.prepare([{k:"act",t:"Начать наступление на Харьков"}],"2022-03-03")');assert.equal(run('Strategy.ensure().operations.length'),1);assert.equal(run('Strategy.ensure().operations[0].start'),'2022-02-24');
});
test('Пауза блокирует навязанный ИИ план, возобновление возвращает выполнение',()=>{
 run('Strategy.prepare([{k:"act",t:"Начать наступление на Харьков"}],G.date)');let issue=run('Game.apply({front:[{by:"RUS",place:"Харьков"}]},"w","2022-03-03",[{k:"act",t:"Приостановить операцию [операция:"+Strategy.ensure().operations[0].id+"]"}])');assert.equal(issue.front.length,0);assert.equal(issue.results[0].kind,'operation');assert.equal(run('Strategy.ensure().operations[0].status'),'paused');
 issue=run('Game.apply({},"w","2022-03-10",[{k:"act",t:"Возобновить операцию [операция:"+Strategy.ensure().operations[0].id+"]"}])');assert(issue.front.length||issue.obstacles.length);assert.notEqual(run('Strategy.ensure().operations[0].status'),'paused');
});
test('Приоритет меняет долю ресурсов операции',()=>{
 run('Strategy.prepare([{k:"act",t:"Наступать на Харьков"},{k:"act",t:"Наступать на Мариуполь"}],G.date)');const old=run('Strategy.movement("RUS",Front.find("Харьков"),G.date).share');run('Strategy.prepare([{k:"act",t:"Увеличить приоритет операции [операция:"+Strategy.ensure().operations[0].id+"]"}],G.date)');assert(run('Strategy.movement("RUS",Front.find("Харьков"),G.date).share')>old);
});
test('Операция по области продолжает движение без предложений ИИ',()=>{
 const issue=run('G.front.campaignSimulation=true;Game.apply({},"w","2022-03-03",[{k:"act",t:"Начать наступление в Харьковской области"}])');assert(issue.operations[0].regions.includes('UA-63'));assert(issue.front.length>0);
});
test('Диагностика отличает снабжение от времени и сохраняет фактические метрики',()=>{
 const issue=run('Game.apply({front:[{by:"RUS",place:"Попасная",from:"Херсон"}]},"w","2022-03-03",[{k:"act",t:"Наступать на Попасную"}])');assert(issue.obstacles.some(o=>o.code==='supply'));assert.equal(run('Strategy.diagnose("участок фронта не достиг цели с учётом местности").code'),'time');
});
test('Расходы программ и мощности не сбрасываются повторным приказом',()=>{
 run('Game.apply({},"m","2022-03-24",[{k:"act",t:"Инвестировать в производство"}])');const p=run('Strategy.programs("RUS")[0]');assert(p.spent>0&&p.capacity>0);run('Game.apply({},"m","2022-04-24",[{k:"act",t:"Инвестировать в производство"}])');const q=run('Strategy.programs("RUS")[0]');assert(q.spent>p.spent&&q.capacity>p.capacity);assert.equal(q.start,p.start);
});
test('Военная программа имеет расходы, фактический показатель и расчётный срок',()=>{
 const issue=run('Game.apply({},"m","2022-03-24",[{k:"act",t:"Разработать новые военные технологии"}])');const p=issue.programs.find(p=>p.type==='military');assert(p.spent>0&&p.value>50&&p.eta);assert(issue.programCosts.length>0);
});
test('Отмена экономической меры сохраняет её расходы в истории',()=>{
 run('Game.apply({},"m","2022-03-24",[{k:"act",t:"Инвестировать в производство"}]);Game.apply({},"w","2022-03-31",[{k:"act",t:"Приостановить инвестировать в производство"}])');assert.equal(run('Strategy.programs("RUS").filter(p=>p.type==="economic").length'),0);assert(run('Economy.ensure().history[0].spent>0'));
});
test('Приостановка инвестиций сохраняет введённую мощность без дальнейших расходов',()=>{
 run('Game.apply({},"m","2022-03-24",[{k:"act",t:"Инвестировать в производство"}]);Game.apply({},"w","2022-03-31",[{k:"act",t:"Приостановить инвестировать в производство"}])');assert(run('Economy.ensure().assets.RUS>0'));const spent=run('Economy.ensure().history[0].spent');const issue=run('Game.apply({},"m","2022-04-30",[])');assert(issue.economy[0].contributions.some(c=>c.kind==='industrial_assets'&&c.fiscal_balance_delta===0));assert.equal(run('Economy.ensure().history[0].spent'),spent);
});
test('Инвестиционная программа завершается в срок и не тратит средства весь год после сдачи',()=>{
 const issue=run('Game.apply({},"y","2023-02-24",[{k:"act",t:"Инвестировать в производство"}])');assert.equal(issue.economicDone[0].end,'2022-08-23');assert.equal(run('Economy.ensure().assets.RUS'),2);assert.equal(run('Strategy.programs("RUS").length'),0);const ind=issue.economy.find(r=>r.tag==='RUS').contributions.find(c=>c.kind==='industry');assert(Math.abs(ind.fiscal_balance_delta+1779*.01*180/365)<.1);assert(issue.debrief.completed.includes('Развитие производства'));assert.equal(issue.results[0].ok,'успех');
});
test('Итоги содержат реальные площади, потери, экономику и не больше трёх вопросов',()=>{
 const issue=run('Game.apply({front:[{by:"RUS",place:"Попасная"}]},"w","2022-03-03",[{k:"act",t:"Поднять налоги на 2 п.п."},{k:"act",t:"Наступать на Попасную"}])');assert(issue.debrief.territory.gainedKm2>0);assert(issue.debrief.casualties.length>=2);assert(issue.debrief.economy.length);assert(issue.debrief.questions.length>0&&issue.debrief.questions.length<=3);
});
test('Чтение панелей и импорт не расходуют ресурсы и не начисляют эффект повторно',()=>{
 run('Game.apply({},"w","2022-03-03",[{k:"act",t:"Нанести массовый ракетный удар по Украине"}])');const stock=run('Strategy.side("RUS").stock'),front=run('G.front.c'),money=run('Economy.ensure().balances.RUS');run('Store.importText(JSON.stringify(G));Strategy.restore();Strategy.programs("RUS");Strategy.damage("UKR","UA-63",G.date)');assert.equal(run('Strategy.side("RUS").stock'),stock);assert.equal(run('G.front.c'),front);assert.equal(run('Economy.ensure().balances.RUS'),money);
});
test('Управление операцией не исполняет заново процитированные в её названии приказы',()=>{
 run('Strategy.prepare([{k:"act",t:"Наступать на Ужгород после приказа нанести массовый ракетный удар по Украине"}],G.date)');const issue=run('Game.apply({},"w","2022-03-03",[{k:"act",t:"Приостановить операцию «Наступать на Ужгород после приказа нанести массовый ракетный удар по Украине» [операция:"+Strategy.ensure().operations[0].id+"]"}])');assert.equal(issue.strikes.length,0);assert.equal(run('Strategy.side("RUS").spent'),0);assert.equal(issue.results[0].kind,'operation');
});
(async()=>{
 run('Game.newGame("RUS","normal");Front.ensure();G.drafts=[{k:"act",t:"Нанести массовый ракетный удар по Украине"},{k:"act",t:"Инвестировать в производство"}]');const before=run('JSON.stringify(G)');
 c.AI={call:async(k,p)=>({model:'offline-rollback',data:p.system.includes('интерпретатор')?{orders:[{n:1,mode:'execute',kind:'strike',goal:'Массовый удар',conditions:[]},{n:2,mode:'execute',kind:'industry',goal:'Инвестиции',conditions:[]}]}:{front:[],results:[]}})};
 run('this.originalApply=Game.apply;Game.apply=function(...args){originalApply.apply(Game,args);throw Error("after-commit fixture");}');
 try{await assert.rejects(run('Game.runTurn("w")'),/after-commit fixture/);assert.equal(run('JSON.stringify(G)'),before);passed++;console.log('PASS Сбой после расчёта откатывает боезапас, повреждения, деньги, приказы и карту');}
 finally{run('Game.apply=originalApply');}
 console.log(passed+' strategy checks passed');
})().catch(e=>{console.error(e);process.exitCode=1;});
