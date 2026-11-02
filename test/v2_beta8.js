// 2.0 beta 8: разбор седьмого корпусного прогона. Взятые за период города из
// рассказа получают владельца на начало хода («заняв Циркуны и Дергачи» — не
// «уже был под контролем»); строчные «была», «высокий», «лимана» — не сёла
// Біла, Високий, Лиман; «блокирован лишь частично» — не окружение; старое
// взятие в перечислении теряет только своё название. Многоходовые сценарии:
// набор test/corpus/scenarios.json и прогон Corpus.runScenarios.
const assert=require('node:assert/strict'),fs=require('fs'),path=require('path');const {c,run}=require('./harness')();let passed=0;
c.CORPUS_ORDERS=[];c.CORPUS_SCENARIOS=JSON.parse(fs.readFileSync(path.join(__dirname,'corpus/scenarios.json'),'utf8'));run(fs.readFileSync(path.join(__dirname,'../src/corpus.js'),'utf8'));
const fresh=()=>run('Game.newGame("RUS","normal");G.planFirst=false;Front.ensure();Front.terr()');
async function test(name,fn){fresh();await fn();console.log('PASS',name);passed++;}
const J=s=>JSON.parse(run(`JSON.stringify(${s})`));
const mock=(ai,editor)=>{const seen={prompt:'',editor:[]};c.AI={hasKey:()=>false,call:async(k,p)=>{const sys=p.system||'';if(/интерпретатор/.test(sys))return {data:{orders:[]}};if(/рассказчик|Narrator|летопис/i.test(sys))return {data:{}};
 if(/редактор газеты/.test(sys)){const items=JSON.parse(String(p.prompt).split('ТЕКСТЫ И ФАКТЫ:\n')[1]);seen.editor.push(...items);return {data:{items:editor?items.map(x=>({id:x.id,title:null,text:editor(x)})):[]}};}
 seen.prompt=sys+'\n'+(p.prompt||'');return {data:JSON.parse(JSON.stringify(ai))};}};return seen;};
async function turn(orders,ai,editor){run(`G.drafts=${JSON.stringify(orders.map(t=>({k:'act',t})))}`);const seen=mock(ai,editor);await run('Game.runTurn("w")');return {iss:J('G.issues.at(-1)'),prompt:seen.prompt,editor:seen.editor};}
const q=(fn,...a)=>J(`${fn}(${a.map(x=>JSON.stringify(x)).join(',')})`);
const R=async s=>JSON.parse(JSON.stringify(await run(s)));
(async()=>{
const warn=console.warn;console.warn=()=>{};
await test('Conditional-10: Дергачи и Циркуны, взятые за период, — не «уже был под контролем», рассказ цел',async()=>{
 const text='Передовые подразделения сковали харьковский гарнизон боями в предполье, заняв Циркуны и Дергачи на подступах. В ЛНР началось выдвижение навстречу северодонецкому оборонительному узлу.';
 const {iss}=await turn(['Пока идёт штурм Северодонецка, отвлекающими ударами сковать силы у Харькова'],{decisions:[{n:1,mode:'execute',kind:'ground',goal:'Сковать силы у Харькова',conditions:[],targets:['Харьков','Северодонецк'],from:'Белгород',groundType:'offensive'}],results:[{n:1,ok:'успех',text}],events:[]});
 const before=Object.fromEntries((iss.frontBefore||[]).map(x=>[x.name,x.owner]));
 assert.equal(before['Дергачи'],'UKR',JSON.stringify(iss.frontBefore));assert.equal(before['Циркуны'],'UKR');
 assert(iss.results[0].text.startsWith(text),iss.results[0].text);
 assert(!(iss.journal||[]).some(j=>j.kind==='claim'&&/Дергачи|Циркуны/.test(j.what)),JSON.stringify(iss.journal));
});
await test('Ground-09: «оборона ВСУ была очаговой» — не село Біла, предложение со взятиями цело',async()=>{
 const s='Войска продвинулись на ряде направлений, где оборона ВСУ была очаговой: заняты приграничные пункты в Сумской, Харьковской областях и на юге из Крыма (Чаплинка, Глухов, Волчанск).';
 const text=s+' Однако распыление сил по всей протяжённости фронта не позволило с ходу овладеть крупными укреплёнными узлами вроде Харькова, Чернигова или донбасской дуги.';
 assert.deepEqual(q('TurnFlow.targets',s).map(t=>t.name).sort(),['Волчанск','Глухов','Чаплинка']);
 assert(!J(`TurnFlow.claimsIn(${JSON.stringify(s)},'RUS',{front:[],frontBefore:[]})`).some(x=>x.t.name==='Біла'));
 const {iss}=await turn(['Наступать везде одновременно, где противник слабее'],{decisions:[{n:1,mode:'execute',kind:'ground',goal:'Наступать везде, где противник слабее',conditions:[],targets:['Глухов','Середина-Буда','Волчанск','Счастье','Чаплинка'],groundType:'offensive'}],results:[{n:1,ok:'частично',text}],events:[]});
 assert.equal(iss.results[0].text,text);
 assert(!(iss.journal||[]).some(j=>j.kind==='claim'),JSON.stringify(iss.journal));
});
await test('Строчные «была», «высокий», «береговой», «лимана», «броска» — не сёла; с большой буквы — сёла',async()=>{
 for(const s of ['где оборона была очаговой','части были отведены','высокий берег у лимана','береговой обороны','после броска авангардов через пороги'])assert.deepEqual(q('TurnFlow.targets',s),[],s);
 const named=q('TurnFlow.targets','Взять Высокий и Лиман').map(t=>t.name).sort();assert.equal(named.length,2,JSON.stringify(named));assert(named.includes('Високий'));
});
await test('Domestic-03: «Херсон блокирован лишь частично», «полуокружение» — не заявление об окружении',async()=>{
 for(const s of ['Херсон блокирован лишь частично','Херсон пока блокирован только частично','частичная блокада Херсона','Мариуполь в полуокружении','войска взяли Мариуполь в полукольцо'])assert.equal(q('TurnFlow.claim',s),false,s);
 for(const s of ['Херсон блокирован','Мариуполь окружён','Кольцо вокруг Мариуполя сомкнулось'])assert.equal(q('TurnFlow.claim',s),true,s);
});
await test('Старое взятие в перечислении теряет только название, предложение с новым взятием остаётся',async()=>{
 const one=(text,name)=>q('TurnFlow.unname',text,[{sentence:text.split(/(?<=[.!?])\s+/)[0],t:{name},stale:true}]);
 assert.deepEqual(one('Передовые части заняли Волчанск и Белгород. Дальше.','Белгород'),{text:'Передовые части заняли Волчанск. Дальше.',rest:[]});
 assert.deepEqual(one('Взяты Белгород, Волчанск и Харьков.','Белгород'),{text:'Взяты Волчанск и Харьков.',rest:[]});
 assert.deepEqual(one('Взяты Волчанск, Белгород и Харьков.','Белгород'),{text:'Взяты Волчанск и Харьков.',rest:[]});
 assert.deepEqual(one('Взяты Волчанск, Харьков и Белгород.','Белгород'),{text:'Взяты Волчанск, Харьков.',rest:[]});
 // Не перечисление — предложение уходит целиком, как раньше.
 for(const s of ['Войска взяли Белгород, после чего Харьков оказался под угрозой.','Войска заняли Белгород.'])assert.equal(one(s,'Белгород').rest.length,1,s);
 // Через ход: старое взятие в перечислении с новым.
 const ai=(text,targets)=>({decisions:[{n:1,mode:'execute',kind:'ground',goal:'Наступать на Харьков',conditions:[],targets,from:'Белгород',groundType:'offensive'}],results:[{n:1,ok:'успех',text}],events:[]});
 const t1=await turn(['Взять Волчанск'],ai('Войска заняли Волчанск.',['Волчанск']));
 assert((t1.iss.front||[]).some(f=>f.n==='Волчанск'&&f.state==='captured'),JSON.stringify(t1.iss.front));
 const t2=await turn(['Наступать на Харьков и Купянск'],ai('Части, наступающие от границы, заняли Волчанск и Купянск. Бои идут на окраинах Харькова.',['Харьков','Купянск','Чугуев']));
 assert((t2.iss.front||[]).some(f=>f.n==='Купянск'&&f.state==='captured'),JSON.stringify(t2.iss.front));
 const r=t2.iss.results[0];
 assert.match(r.text,/^Части, наступающие от границы, заняли Купянск\. Бои идут на окраинах Харькова\./,r.text);
 assert.doesNotMatch(r.text,/Поправка движка/);
 const j=(t2.iss.journal||[]).filter(x=>x.kind==='claim');
 assert.deepEqual(j.map(x=>x.what+'|'+x.applied),['Волчанск|уже был под контролем'],JSON.stringify(j));
});
await test('Набор многоходовых сценариев: не меньше 10 сценариев, ходы с ожиданиями, наблюдения за прежними приказами',async()=>{
 const list=c.CORPUS_SCENARIOS;assert(Array.isArray(list)&&list.length>=10,'сценариев '+list.length);
 assert.equal(new Set(list.map(s=>s.id)).size,list.length,'id уникальны');
 assert(new Set(list.map(s=>s.cat)).size>=8,'категорий не меньше 8');
 for(const s of list){
  assert(s.id&&s.cat&&s.title&&s.expect&&Array.isArray(s.turns),JSON.stringify(s).slice(0,200));assert(!s.side||['RUS','UKR'].includes(s.side),s.id);
  assert(s.turns.length>=3,s.id+': не меньше трёх ходов');const said=[];
  for(const [i,t] of s.turns.entries()){
   assert(Array.isArray(t.orders),s.id+'/'+(i+1));assert(!t.jump||['w','m','h','y'].includes(t.jump),s.id);
   for(const o of t.orders){assert(o.text&&o.expect,s.id+'/'+(i+1));said.push(o.text);}
   for(const w of t.watch||[]){assert(w.text&&w.expect,s.id);assert(said.includes(w.text),`${s.id}/${i+1}: наблюдение за приказом прошлых ходов — ${w.text}`);}
   assert(t.orders.length||(t.watch||[]).length||t.expect,s.id+'/'+(i+1)+': пустой ход с ожиданием');
  }
  assert(s.turns[0].orders.length,s.id+': первый ход с приказом');
 }
 assert.equal(run('Corpus.scenarios().length'),list.filter(s=>!s.side||s.side==='RUS').length);
 const p=run('Corpus.planScenarios({limit:2})');assert.equal(p.scenarios.length,2);assert.equal(p.turns,p.scenarios.reduce((a,s)=>a+s.turns.length,0));
 const cat=list[0].cat;c.cat=cat;assert(run('Corpus.planScenarios({cats:[cat]}).scenarios.every(s=>s.cat===cat)'));
 assert.deepEqual(J('Corpus.planScenarios({ids:["stop-01"]}).scenarios.map(s=>s.id)'),['stop-01']);
});
// Заглушка ИИ для сценариев: разбор приказов по тексту, судья сценария — по разу на сценарий.
const plans={
 'Наступать на Харьков с севера':{mode:'execute',kind:'ground',goal:'Наступать на Харьков',conditions:[],targets:['Харьков'],from:'Белгород',groundType:'offensive'},
 'Прекратить наступление на Харьков, закрепиться на достигнутых рубежах':{mode:'execute',kind:'ground',goal:'Остановить наступление на Харьков',conditions:[],targets:['Харьков'],groundType:'defend'},
 'Возобновить наступление на Харьков':{mode:'execute',kind:'ground',goal:'Возобновить наступление на Харьков',conditions:[],targets:['Харьков'],from:'Белгород',groundType:'offensive'},
 'Доложить обстановку':{mode:'question',kind:'initiative',goal:'Доклад об обстановке',conditions:[]}
};
const scenarioAI=(opts={})=>{const calls={main:0,judge:0,periods:[]};c.AI={hasKey:()=>true,call:async(k,p)=>{const sys=String(p.system||'');
  if(/многоходовой сценарий/.test(sys)){calls.judge++;const ids=[...String(p.prompt).matchAll(/"id":"([^"]+\/[^"]+)"/g)].map(m=>m[1]);calls.last=String(p.prompt);return {data:{scenario:{verdict:'ok',score:9,problems:[],note:'дуга цела'},verdicts:ids.map(id=>({id,verdict:'partial',score:6,problems:['мелочь'],note:'проверено'}))}};}
  if(/интерпретатор/.test(sys))return {data:{orders:[]}};if(/рассказчик|Narrator|летопис|редактор газеты/i.test(sys))return {data:{}};
  if(/РАЗБОР ПРИКАЗОВ/.test(sys+p.prompt)){calls.main++;if(opts.fail&&opts.fail(calls.main))throw Error('network');if(opts.onMain)opts.onMain(calls.main);
   const drafts=J('G.drafts.filter(a=>a.k!=="ev"&&!a.resumedAssignment).map(a=>a.t)');calls.periods.push(J('G.date'));
   return {model:'mock',data:{headline:'Неделя сценария',front:[],decisions:drafts.map((t,i)=>plans[t]?{n:i+1,...plans[t]}:null).filter(Boolean),events:[{title:'Мир следит',text:'Правительства обсуждают войну.'}],results:drafts.map((t,i)=>({n:i+1,ok:'частично',text:'Приказ принят, исполнение идёт.'}))}};}
  return {data:{}};}};return calls;};
await test('Прогон сценариев: состояние идёт из хода в ход, каждый сценарий — с той же позиции, судья — по разу на сценарий, партия цела',async()=>{
 const before=run('JSON.stringify(G)'),start=J('G.date');c.progress=[];
 const calls=scenarioAI();
 const rep=await R('Corpus.runScenarios({ids:["stop-01","news-01"]},t=>progress.push(t))');
 assert.equal(run('JSON.stringify(G)'),before,'партия игрока не изменилась');assert.equal(run('Store.paused'),false);assert.equal(run('TurnFlow.running'),false);
 assert.equal(rep.kind,'scenarios');assert.match(rep.version,/^2\.0 beta \d+$/);
 assert.equal(calls.main,7,'по основному вызову на ход');assert.equal(calls.judge,2,'судья — по разу на сценарий');
 // Даты: внутри сценария ход продолжает прошлый, новый сценарий — снова с начала партии.
 assert.deepEqual(calls.periods.map(d=>d===start),[true,false,false,false,true,false,false],JSON.stringify(calls.periods));
 assert.deepEqual(rep.turns.map(t=>t.scenario+'/'+t.turn),['stop-01/1','stop-01/2','stop-01/3','stop-01/4','news-01/1','news-01/2','news-01/3']);
 assert.equal(rep.turns[1].period.split(' — ')[0],rep.turns[0].period.split(' — ')[1]);
 assert.deepEqual(rep.rows.map(r=>r.id),['stop-01/1.1','stop-01/2.1','stop-01/3.w1','stop-01/4.1','news-01/1.1','news-01/2.w1','news-01/3.1']);
 assert(rep.rows.every(r=>r.result&&Array.isArray(r.result.standing)),'у строк есть состояние приказа');
 const w=rep.rows.find(r=>r.id==='stop-01/3.w1');assert.equal(w.watch,true);assert.equal(w.text,'Наступать на Харьков с севера');
 // Остановленная операция видна в наблюдении пустого хода; возобновлённая — снова активна.
 const st=id=>rep.rows.find(r=>r.id===id).result.standing.join(' | ');
 assert.match(st('stop-01/1.1'),/операция: capture · цели: Харьков — active/,st('stop-01/1.1'));
 assert.match(st('stop-01/3.w1'),/операция: capture · цели: Харьков — (?:cancelled|paused)/,st('stop-01/3.w1'));
 assert.match(st('stop-01/4.1'),/— active/,st('stop-01/4.1'));
 assert(rep.turns[2].operations.some(o=>/Харьков/.test(o)),JSON.stringify(rep.turns[2].operations));
 // Условный приказ ждёт: его поручение видно в состоянии.
 assert.match(st('news-01/1.1'),/поручение: pending/,st('news-01/1.1'));
 assert.deepEqual(rep.scenarios.map(a=>[a.id,a.verdict,a.score,a.played]),[['stop-01','ok',9,4],['news-01','ok',9,3]]);
 assert(rep.rows.every(r=>r.verdict==='partial'&&r.score===6));
 assert.match(calls.last,/"watch":"Если Запад введёт/);assert.match(calls.last,/"facts":\{/);
 assert(c.progress.some(t=>t.includes('Сценарий 1/2 · ход 3/4'))&&c.progress.some(t=>/оценка судьи/.test(t)));
 const s=J('Corpus.summary(Corpus.last)');assert.deepEqual([s.arcs.total,s.arcs.ok,s.arcs.avg,s.total,s.turns,s.errors],[2,2,9,7,7,0]);
 const md=run('Corpus.markdown(Corpus.last)');
 assert.match(md,/^# Рубеж — прогон многоходовых сценариев/);assert.match(md,/Итог: 2 сценариев — ✅ 2/);
 assert.match(md,/## ✅ stop-01 — Харьков/);assert.match(md,/### Ход 3: /);assert.match(md,/#### 🟡 stop-01\/3\.w1 — наблюдение: Наступать на Харьков с севера/);
 assert.match(md,/- Состояние приказа: /);for(const r of rep.rows)assert(md.includes(r.id),r.id);
});
await test('Сценарии: ошибка хода заканчивает свой сценарий, следующий идёт; остановка — после текущего хода',async()=>{
 const orig=JSON.stringify(c.CORPUS_SCENARIOS);run(`CORPUS_SCENARIOS=${JSON.stringify([{id:'a',cat:'x',title:'A',expect:'e',turns:[{orders:[{text:'Доложить обстановку',expect:'e'}]},{orders:[],watch:[{text:'Доложить обстановку',expect:'e'}]},{orders:[{text:'Доложить обстановку',expect:'e'}]}]},{id:'b',cat:'x',title:'B',expect:'e',turns:[{orders:[{text:'Доложить обстановку',expect:'e'}]},{orders:[],expect:'Мир живёт'}]}])}`);
 const before=run('JSON.stringify(G)');
 let calls=scenarioAI({fail:n=>n===2});
 const bad=await R('Corpus.runScenarios({})');
 assert.equal(run('JSON.stringify(G)'),before);assert.equal(run('Store.paused'),false);
 assert.deepEqual(bad.rows.map(r=>r.id+':'+r.verdict),['a/1.1:partial','a/2.w1:fail','b/1.1:partial','b/2.0:partial']);
 assert.match(bad.rows[1].problems[0],/network/);assert.equal(bad.scenarios[0].error,'network');assert.equal(bad.scenarios[0].played,2);
 assert.equal(bad.rows[3].empty,true);assert.equal(bad.rows[3].expect,'Мир живёт');
 assert.equal(calls.judge,2);assert.equal(run('Corpus.summary(Corpus.last).errors'),1);
 // Остановка во время первого хода: сценарий оценивается по сыгранному ходу, новых нет.
 calls=scenarioAI({onMain:n=>{if(n===1)run('Corpus.stopped=true');}});
 const stopped=await R('Corpus.runScenarios({})');
 assert.equal(run('JSON.stringify(G)'),before);
 assert.deepEqual(stopped.rows.map(r=>r.id),['a/1.1']);assert.equal(stopped.scenarios.length,1);assert.equal(stopped.scenarios[0].stopped,true);
 assert.match(calls.last,/Прогон остановлен/);assert.match(run('Corpus.markdown(Corpus.last)'),/Прогон остановлен до конца сценария/);
 run(`CORPUS_SCENARIOS=${orig}`);
});
console.warn=warn;
console.log(`${passed} passed`);process.exit(0);
})().catch(e=>{console.error(e);process.exit(1);});
