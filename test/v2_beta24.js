// 2.0 beta 24: разбор сохранения пользователя на beta 23 (Россия, 10 ноября
// 2024). Советник называл юг Одесской области «полностью нашим», хотя Измаил,
// Килия и Белгород-Днестровский держала Украина; Буджак, отрезанный от
// остальной Украины, «снабжался» сам собой; восемь приказов «найти и задержать
// Зеленского» кончались одним и тем же «частично».
const assert=require('node:assert/strict');const {c,run}=require('./harness')();let passed=0;
const fresh=(tag='RUS')=>run(`Game.newGame("${tag}","normal");G.planFirst=false;Front.ensure();Front.terr()`);
async function test(name,fn){fresh();await fn();console.log('PASS',name);passed++;}
const J=s=>JSON.parse(run(`JSON.stringify(${s})`));
// Russia takes a band of the Odesa region east of Moldova: Budjak is cut off from the rest of Ukraine.
const cutBudjak=()=>run(`(()=>{const F=Front,k=F.ti('RUS');for(let i=0;i<F.own.length;i++){if(!F.pass(i))continue;const [lon,lat]=F.cellLL(i);if(G.front.tags[F.own[i]]==='UKR'&&lon>29.6&&lon<31.2&&lat>45.95&&lat<47.7&&F.F.regs[F.reg[i]]==='${'UA-51'}')F.own[i]=k;}F.save();Combat.sync();Combat._rear={};})()`);
const st=n=>J(`(()=>{const s=Combat.state(Front.find('${n}'),'RUS',{});return {status:s.status,supplied:s.supplied};})()`);
(async()=>{
const warn=console.warn;console.warn=()=>{};
await test('Транзит соседей: Буджак снабжается через Румынию, без транзита — отрезан, Молдавия может открыть путь',async()=>{
 run(`Game.declareWar?Game.declareWar('RUS','UKR'):0`);cutBudjak();
 const det=J(`Combat.detached('UKR')`);assert.equal(det.length,1);assert.ok(det[0].towns.includes('Измаил'),JSON.stringify(det));
 assert.ok(det[0].supplied);assert.deepEqual(det[0].via,['ROU']);assert.ok(det[0].closed.includes('MDA'));
 assert.equal(st('Измаил').supplied,true);
 run(`Combat.transitSet([{who:'ROU',side:'UKR',allow:false,why:'давление'}],{to:G.date})`);
 assert.equal(st('Измаил').supplied,false);assert.equal(J(`Combat.detached('UKR')[0].supplied`),false);
 const iss={to:J('G.date')};const out=J(`Combat.transitSet([{who:'MDA',side:'UKR',allow:true,why:'решение Кишинёва'}],${JSON.stringify(iss)})`);assert.equal(out.length,1);
 assert.equal(st('Измаил').supplied,true);
 assert.match(J(`Combat.transitBrief()`),/Украина: пропускают — [^;]*Молдавия[^;]*; не пропускают — [^;]*Румыния/);
 // The neighbours decide: the plan stage asks for transit, the turn prompt shows the brief.
 assert.match(J(`Game.planStage('w')`),/transit:\[\{"who":"код соседа"/);
 assert.match(J(`Game.turnPrompt('w').p`),/ВОЕННЫЙ ТРАНЗИТ СОСЕДЕЙ/);
});
await test('Оторванная часть и «кто что держит»: в листе фактов выпуска и в чате советника',async()=>{
 run(`Game.declareWar?Game.declareWar('RUS','UKR'):0`);cutBudjak();
 const rows=J(`Narrator.sheet({from:G.date,to:G.date})`);
 assert.match(rows,/ОТОРВАННАЯ ЧАСТЬ \(ВСУ\): [^\n]*Измаил[^\n]*снабжение идёт через соседей — Румыния; не пиши «отрезан»/);assert.doesNotMatch(rows,/ОТОРВАННАЯ ЧАСТЬ \(ваши войска\)/);
 const h=J(`Narrator.holds('RUS')`);assert.match(h,/КТО ЧТО ДЕРЖИТ/);assert.match(h,/Одесская область: у нас около \d+%; противник держит [^\n]*Измаил/);
 assert.match(h,/Оторванная часть \(Украина\): [^\n]*снабжение идёт через соседей — Румыния/);
 // A claim of an enemy-held town in the advisor reply is replaced with the map's fact.
 assert.equal(J(`Narrator.fixHolds('Измаил и Килия полностью под нашим контролем. Готовим удар.','RUS')`),'По карте Измаил, Килия пока держит противник. Готовим удар.');
 assert.equal(J(`Narrator.fixHolds('Измаил пока не взят. Готовим удар.','RUS')`),'Измаил пока не взят. Готовим удар.');
});
await test('Советник: главная модель, короткий промпт без сырого JSON, факты контроля в конце, карточка приказа и проверка ответа',async()=>{
 run(`Game.declareWar?Game.declareWar('RUS','UKR'):0`);cutBudjak();
 run(`G.assignments=[{id:'a1',goal:'Тестовая программа',status:'in_progress',next:'Следующий шаг',history:[{text:'x'.repeat(5000)}]}]`);
 const calls=[];c.AI={hasKey:()=>true,call:async(k,p)=>{calls.push({k,...p});return {data:{replies:[{from:'ADV',text:'Владимир Владимирович, Измаил взят нашими войсками. Удар избыточен, но решать вам.'}],order_suggestion:{text:'Нанести удар по Измаилу и захватить юг Одесской области'}}};}};
 await run(`Game.chat('adv','Ударьте по южной Одессе и захватите её')`);
 assert.equal(calls[0].k,'smart');
 const {system:sys,prompt:p}=calls[0];assert.match(sys,/ПРИКАЗ ИГРОКА В ЧАТЕ[^]*ВСЕГДА верни order_suggestion/);assert.match(sys,/ФАКТЫ О КОНТРОЛЕ/);
 assert.doesNotMatch(p,/"history":\[/);assert.match(p,/- \[in_progress\] Тестовая программа — дальше: Следующий шаг/);
 assert.doesNotMatch(p,/ПРОГРАММЫ И ВОЗМОЖНОСТИ МИРА: \{/);
 const tail=p.slice(p.indexOf('КТО ЧТО ДЕРЖИТ'));assert.ok(p.indexOf('КТО ЧТО ДЕРЖИТ')>p.length*0.5);assert.match(tail,/БОЕВОЙ РЕЕСТР/);assert.match(tail,/ПОСЛЕДНЕЕ СООБЩЕНИЕ ИГРОКА: «Ударьте по южной Одессе и захватите её»/);
 const m=J(`G.threads.adv.msgs.at(-1)`);assert.match(m.text,/^Владимир Владимирович, по карте Измаил пока держит противник\./);assert.doesNotMatch(m.text,/Измаил взят/);
 assert.equal(m.orderSuggestion.text,'Нанести удар по Измаилу и захватить юг Одесской области');
 // Leader chats stay on the light model.
 calls.length=0;c.AI.call=async(k,p)=>{calls.push({k,...p});return {data:{replies:[{from:'TUR',text:'Слушаю вас.'}]}};};
 await run(`Game.chat(Game.threadFor('TUR').id,'Здравствуйте')`);assert.equal(calls[0].k,'lite');
 assert.match(calls[0].system,/Под личной угрозой: Эрдоган: как в ночь путча 2016/);
});
await test('Боевой реестр — человеческими словами, без «состояние относительно UKR: captured»',async()=>{
 const l=J(`[TurnFlow.ledgerLine('Измаил',{status:'encircled',defender:'UKR'}),TurnFlow.ledgerLine('Херсон',{status:'captured',defender:'RUS'}),TurnFlow.ledgerLine('Одесса',{status:'assault',defender:'UKR'}),TurnFlow.ledgerLine('Рени',{status:'inactive',defender:'UKR',supplied:false})]`);
 assert.deepEqual(l,['Измаил: держит Украина; город в окружении, но не взят','Херсон: под контролем — Россия','Одесса: держит Украина; идут бои за город','Рени: держит Украина; боёв за город нет, снабжение отрезано']);
 assert.doesNotMatch(J(`TurnFlow.ledger()`),/состояние относительно|фактический владелец/);
});
await test('Розыск: этапы растут, прошлые отговорки запрещены, развязка обязательна, плен — смена лидера',async()=>{
 run(`Game.declareWar?Game.declareWar('RUS','UKR'):0`);
 const acts=`[{t:'Силами спецназа и агентуры найти и задержать Владимира Зеленского',k:'act'}]`;
 assert.deepEqual(J(`Hunt.targets(${acts}).map(x=>[x.tag,x.aim])`),[['UKR','capture']]);
 assert.equal(J(`Hunt.targets([{t:'Ударить по Киеву',k:'act'},{t:'Зеленский выступил',k:'act'}]).length`),0);
 const b=J(`Hunt.brief(${acts})`);assert.match(b,/РОЗЫСК ЛИЧНОСТЕЙ[^]*Владимир Зеленский \(Украина\): местонахождение неизвестно/);assert.match(b,/Мне нужны боеприпасы, а не такси/);assert.match(b,/Не повторяй прошлые объяснения/);
 assert.doesNotMatch(b,/РАЗВЯЗКА ОБЯЗАТЕЛЬНА: верни/);
 run(`G.drafts=${acts}`);assert.match(J(`Game.turnPrompt('w').p`),/РОЗЫСК ЛИЧНОСТЕЙ/);run(`G.drafts=[]`);
 // Period 1: the model keeps him hidden — the stage still grows.
 let iss=J(`(()=>{const iss={to:'2022-03-10'};Hunt.apply([{who:'Зеленский',place:'Киев',outcome:'hiding',why:'в бункере на Банковой'}],iss,${acts},{});return iss;})()`);
 assert.equal(iss.hunts[0].place,'Киев');const s1=J(`G.hunts.UKR.progress`);assert.ok(s1>0);
 run(`Hunt.apply([{who:'Зеленский',place:'Киев',outcome:'hiding',why:'снова ушёл в бункер'}],{to:'2022-03-17'},${acts},{})`);
 assert.ok(J(`G.hunts.UKR.progress`)>s1);
 const b3=J(`Hunt.brief(${acts})`);assert.match(b3,/РАЗВЯЗКА ОБЯЗАТЕЛЬНА: верни/);assert.match(b3,/Уже было \(не повторяй эти объяснения\): в бункере на Банковой \| снова ушёл в бункер/);
 // A capture claimed before the stage allows it is not accepted.
 fresh();run(`Game.declareWar?Game.declareWar('RUS','UKR'):0`);
 run(`Hunt.apply([{who:'Зеленский',place:'Львов',outcome:'captured',why:'слишком рано'}],{to:'2022-03-10'},${acts},{})`);
 assert.notEqual(J(`G.hunts.UKR.status`),'captured');assert.equal(J(`G.C.UKR.L`),'Владимир Зеленский');
 // Forced: the model gives no outcome twice — the game decides; capture → the constitutional successor.
 fresh();run(`Game.declareWar?Game.declareWar('RUS','UKR'):0`);
 for(const d of ['2022-03-10','2022-03-17','2022-03-24'])run(`Hunt.apply([],{to:'${d}'},${acts},{})`);
 assert.ok(J(`Hunt.must(G.hunts.UKR)`));
 run(`G.hunts.UKR.place='Херсон';(()=>{const F=Front,t=Front.find('Херсон'),c=Combat.anchor(t);Combat.disk(c,20).forEach(i=>F.own[i]=F.ti('RUS'));F.save();Combat.sync();})()`);
 iss=J(`(()=>{const iss={to:'2022-03-31'};Hunt.apply([{who:'Зеленский',outcome:'hiding',why:'опять ушёл'}],iss,${acts},{});return iss;})()`);
 assert.equal(iss.hunts[0].status,'captured');assert.equal(iss.hunts[0].successor,'Руслан Стефанчук');assert.equal(J(`G.C.UKR.L`),'Руслан Стефанчук');
 assert.match(J(`Hunt.sheet(${JSON.stringify(iss)})[0]`),/РОЗЫСК — Владимир Зеленский \(Украина\): схвачен — Херсон[^]*принял Руслан Стефанчук/);
 assert.ok(J(`G.ledger.items.some(i=>/Владимир Зеленский: схвачен/.test(i.title))`));
 // The model's own successor wins over the fallback.
 fresh();run(`Game.declareWar?Game.declareWar('RUS','UKR'):0`);for(const d of ['2022-03-10','2022-03-17','2022-03-24'])run(`Hunt.apply([],{to:'${d}'},${acts},{})`);
 run(`G.C.UKR.L='Валерий Залужный'`);iss=J(`(()=>{const iss={to:'2022-03-31'};Hunt.apply([{who:'Владимир Зеленский',place:'Киев',outcome:'killed',why:'погиб при штурме'}],iss,${acts},{});return iss;})()`);
 assert.equal(iss.hunts[0].status,'killed');assert.equal(J(`G.C.UKR.L`),'Валерий Залужный');
 // Old saves: earlier orders count as attempts.
 fresh();run(`Game.declareWar?Game.declareWar('RUS','UKR'):0`);run(`G.acts.push(...[1,2,3].map(i=>({t:'Найти Зеленского, попытка '+i,k:'act',date:G.date})))`);
 assert.match(J(`Hunt.brief(${acts})`),/приказов на розыск — 4[^]*РАЗВЯЗКА ОБЯЗАТЕЛЬНА: верни/);
 // Every leader has his behaviour under threat.
 assert.equal(J(`Object.keys(STANCE).filter(t=>!THREAT[t]).length`),0);
});
console.warn=warn;console.log(`${passed} tests passed`);process.exit(0);
})().catch(e=>{console.error(e);process.exit(1);});
