const assert=require('assert'),{run,c}=require('./harness')();let passed=0;
function test(name,fn){run('Game.newGame("RUS","normal");Front.ensure();Front.terr()');fn();passed++;console.log('PASS',name);}
const act=(t)=>({t,k:'act'});
test('Без приказа фронт не двигается, а отказ объяснён',()=>{
 const issue=run('Game.apply({front:[{place:"Мелитополь",by:"RUS",from:"Крым"}]},"w","2022-03-03",[])');
 assert.equal(issue.front.length,0);
 assert(issue.frontRejected.some(f=>f.error==='Нет действующего приказа на наступление'));
});

test('Приказ открывает наступление и продолжается без нового текста',()=>{
 const first=run('Game.apply({front:[{place:"Мелитополь",by:"RUS",from:"Крым"}]},"w","2022-03-03",[{t:"Наступать в Запорожской области",k:"act"}])');
 assert(first.front.length>0);
 run('G.front.campaignSimulation=true');
 const second=run('Game.apply({front:[]},"w","2022-03-10",[])');
 assert(second.frontPlan.some(o=>o.plannedBy==='campaign_continuation'||o.plannedBy==='flank_rule'));
 assert(second.front.length>0);
});

test('Запрет игрока соблюдается буквально и попадает в следующий промпт',()=>{
 run('Strategy.prepare([{k:"act",t:"Наступать на Мариуполь. На сам Мариуполь не наступать"}],G.date)');
 assert(run('Strategy.excluded(Front.find("Мариуполь"),"RUS")'));
 const issue=run('Game.apply({front:[{place:"Мариуполь",by:"RUS",from:"Бердянск"}]},"w","2022-03-03",[])');
 assert.equal(issue.front.length,0);
 assert(issue.frontRejected.some(f=>/исключает/.test(f.error)));
 const p=run('Game.turnPrompt("w","2022-03-10")');
 assert(p.p.includes('ПРЕДЫДУЩИЕ ОТКАЗЫ'));
 assert(p.p.includes('Исключения (не атаковать ни при каких условиях): Мариуполь'));
});

test('Поздний положительный приказ снимает запрет',()=>{
 run('Strategy.prepare([{k:"act",t:"Не наступать на Мелитополь"}],G.date)');
 assert(run('Strategy.excluded(Front.find("Мелитополь"),"RUS")'));
 run('Strategy.prepare([{k:"act",t:"Наступать на Мелитополь"}],G.date)');
 assert(!run('Strategy.excluded(Front.find("Мелитополь"),"RUS")'));
});

test('Общий приказ по всей линии создаёт постоянную операцию по контактным областям',()=>{
 run('Strategy.prepare([{k:"act",t:"Наступать по всей линии фронта"}],G.date)');
 const ops=run('Strategy.ensure().operations.filter(o=>o.status==="active"&&o.kind==="regional")');
 assert(ops.length===1);assert(ops[0].regions.length>0);
});

test('Война p_svo больше не является наступательной операцией',()=>{
 run('Strategy.restore()');
 const legacy=run('Strategy.ensure().operations.filter(o=>o.sourceProcess==="p_svo")');
 assert.equal(legacy.length,0);
 assert.equal(run('Strategy.regional("RUS").length'),0);
});

test('Промпт не содержит сырой снапшот фронта на десятки тысяч символов',()=>{
 const p=run('Game.turnPrompt("w","2022-03-03")');
 assert(p.p.includes('ФРОНТ У КОНТАКТА'));
 assert(p.p.length<60000);
});

console.log(passed+' standing-order checks passed');
