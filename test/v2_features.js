// 2.0: обещания, замысел недели, сектор младших союзников, тексты сводок и
// поправок движка. Детерминированные проверки без настоящего ИИ.
const assert=require('node:assert/strict'),fs=require('fs'),path=require('path');const {c,run}=require('./harness')();let passed=0;
const fresh=()=>run('Game.newGame("RUS","normal");G.planFirst=false;Front.ensure();Front.terr()');
async function test(name,fn){fresh();await fn();console.log('PASS',name);passed++;}
(async()=>{
await test('Обещания одного собеседника сливаются, дубликаты не плодятся, продление считается',()=>{
 run('G.promises=[];Game.promise("adv","ADV","Доклад о ПВО Киева",3)');
 run('Game.promise("adv","ADV","Доклад о ПВО Киева",5)');
 run('Game.promise("adv","ADV","Оценка потерь",2)');
 assert.equal(run('G.promises.length'),1);
 assert.match(run('G.promises[0].about'),/ПВО Киева; Оценка потерь/);
 assert.equal(run('G.promises[0].due'),run('D.add(G.date,2)'),'срок — ближайший из обещанных');
 const renewed=run('(()=>{const p=G.promises[0];p.ok=1;return Game.promise("adv","ADV","Доклад о ПВО Киева",3,p);})()');
 assert.equal(renewed.renewed,1);
});
await test('Просроченные обещания одного собеседника закрываются одним сообщением',async()=>{
 run('G.promises=[{th:"adv",from:"ADV",about:"Доклад о ПВО",date:G.date,due:G.date},{th:"adv",from:"ADV",about:"Оценка потерь",date:G.date,due:G.date},{th:"adv",from:"ADV",about:"доклад о ПВО",date:G.date,due:G.date}]');
 c.calls=[];run('Game._chat=Game.chat;Game.chat=async(th,t,give,p)=>{calls.push(p.about);return ["m"];}');
 const done=await run('Game.fulfill()');run('Game.chat=Game._chat');
 assert.equal(c.calls.length,1);assert.match(c.calls[0],/Доклад о ПВО; Оценка потерь/);assert.equal(JSON.stringify(done),'["adv"]');assert.equal(run('G.promises.length'),0);
});
await test('Сбой ответа оставляет обещание для повторной попытки',async()=>{
 run('G.promises=[{th:"adv",from:"ADV",about:"Доклад",date:G.date,due:G.date}];Game._chat=Game.chat;Game.chat=async()=>{throw Error("net")}');
 const warn=console.warn;console.warn=()=>{};await run('Game.fulfill()');console.warn=warn;run('Game.chat=Game._chat');
 assert.equal(run('G.promises.length'),1);assert.equal(run('G.promises[0].tries'),1);assert(!run('G.promises[0].ok'));
});
await test('Сводка: одно направление — одно предложение, даже для двух сторон',()=>{
 const text=run('TurnFlow.summaryText([{name:"Мариуполь",title:"Взятие",tags:["DPR"],pop:430000},{name:"Мелитополь",title:"Взятие",tags:["RUS"],pop:150000},{name:"Бердянск",title:"Взятие",tags:["RUS"],pop:110000}])');
 assert.equal((text.match(/Юг:/g)||[]).length,1,text);assert.match(text,/подразделений ДНР — Мариуполь/);assert.match(text,/российских войск — Мелитополь и Бердянск/);
});
await test('Общие фразы объектов произносятся один раз, после списка',()=>{
 const t=run('WarReport.merge(["Порт Одесса: работа приостановлена. Ремонтные службы приступают к восстановлению.","Порт Николаев: суда перенаправлены. Ремонтные службы приступают к восстановлению."])');
 assert.equal(t,'Порт Одесса: работа приостановлена. Порт Николаев: суда перенаправлены. Ремонтные службы приступают к восстановлению.');
});
await test('Одно слово — один город: «Донецк» не тянет за собой похожие пункты',()=>{
 assert.equal(run('JSON.stringify(TurnFlow.targets("Бои у Донецка продолжаются").map(t=>t.name))'),'["Донецк"]');
});
await test('Оборона и отрицания не считаются заявлением о захвате',()=>{
 for(const s of ['Обороняющиеся сохранили контроль над Харьковом.','Взять Харьков не удалось.','ВСУ отбили штурм Харькова.'])assert.equal(run('TurnFlow.claimsIn('+JSON.stringify(s)+',"RUS",{from:G.date,to:G.date,front:[],terr:[]}).length'),0,s);
 assert.equal(run('TurnFlow.claimsIn("Российские войска взяли Харьков.","RUS",{from:G.date,to:G.date,front:[],terr:[]}).length'),1);
 assert(run('TurnFlow.claim("Мариуполь захвачен")'),'форма «захвачен» распознаётся');
});
await test('Поправка движка начинается с нового предложения',()=>{
 assert.equal(run('TurnFlow.amend("Взята","город уже под контролем.")'),'Взята. Поправка движка: город уже под контролем.');
 assert.equal(run('TurnFlow.amend("","x")'),'Поправка движка: x');
 assert.equal(run('TurnFlow.amend("Готово!","x")'),'Готово! Поправка движка: x');
});
await test('Завышенный вердикт: фраза о полном выполнении вырезается, факты движка остаются',()=>{
 c.r={n:1,ok:'успех',text:'Части вышли к окраинам. Операция полностью выполнена.'};
 run('WarReport.overclaim(r,{journal:[]},"частично","Под контролем: Попасная.",["Под контролем: Попасная."])');
 assert.equal(c.r.ok,'частично');assert.match(c.r.text,/^Части вышли к окраинам\. Поправка движка: приказ выполнен частично\. Под контролем: Попасная\.$/);
 c.r={n:1,ok:'частично',text:'Бои продолжаются.'};run('WarReport.overclaim(r,{},"успех","",[])');assert.equal(c.r.ok,'частично','скромный вердикт ИИ не завышается');
});
await test('Замысел недели: цели плана и окно действия',()=>{
 const w=run('Tempo.setPlan([{by:"RUS",target:"Харьков",axis:"север"},{by:"RUS",target:"Харьков"},{by:"XXX",target:"Киев"},{by:"UKR",target:"Неизвестноград"}],G.date,D.add(G.date,7))');
 assert.equal(w.rows.length,1);assert.equal(w.rows[0].target,'Харьков');
 assert.equal(run('Tempo.focus("RUS",D.add(G.date,3))[0].target'),'Харьков');
 assert.equal(run('Tempo.focus("RUS",D.add(G.date,9))'),null);assert.equal(run('Tempo.focus("UKR",D.add(G.date,3))'),null);
 run('Tempo.setPlan([],G.date,D.add(G.date,7))');assert.equal(run('G.front.weekPlan'),undefined);
});
await test('С замыслом недели кампания давит только на главных осях',()=>{
 c.saved=fs.readFileSync(path.join(__dirname,'../saves/rubezh_RUS_2022-03-10.json'),'utf8');run('Store.importText(saved)');
 c.date=run('D.add(G.date,7)');
 const wide=run('Maneuvers.campaignPlans(date).filter(o=>o.by==="RUS").length');
 run('Tempo.setPlan([{by:"RUS",target:"Харьков",axis:"север"}],G.date,date)');
 const focused=run('Maneuvers.campaignPlans(date).filter(o=>o.by==="RUS"&&o.plannedBy==="campaign_continuation").map(o=>Front.km([o.lon,o.lat],[Front.find("Харьков").lon,Front.find("Харьков").lat]))');
 assert(wide>1,'без замысла — несколько направлений');assert(focused.length<=1,JSON.stringify(focused));assert(focused.every(km=>km<=160));
});
await test('Младшие союзники воюют у своих границ, основная сторона — без ограничения',()=>{
 c.saved=fs.readFileSync(path.join(__dirname,'../saves/rubezh_RUS_2022-03-10.json'),'utf8');run('Store.importText(saved)');
 assert(run('(EnemyAI.sector("DPR")||[]).length')>0);assert.equal(run('EnemyAI.sector("RUS")'),null);
});
await test('Сохранение не тащит анимационные поля',()=>{
 run('G._anim={x:1}');const j=run('Store.json()');assert(!j.includes('"_anim"'));assert.equal(run('G._anim.x'),1);run('delete G._anim');
});
await test('Экономика: абсурдное число ИИ заменяется расчётом, умеренное — коридором',()=>{
 const issue=run('Game.apply({front:[],stats:[{tag:"RUS",gdp:1779,inf:9}]},"w","2022-03-03",[{k:"act",t:"Поднять налоги на 2 п.п."}])');
 const j=issue.journal||[];assert(!j.some(x=>x.kind==='stat'&&/ВВП/.test(x.what)&&/далеко/.test(x.reason)),JSON.stringify(j));
});
console.log(passed+' v2 feature tests passed');
})().catch(e=>{console.error(e);process.exit(1);});
