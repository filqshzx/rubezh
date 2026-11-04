// 2.0 beta 13: разбор пятого прогона сценариев (2.0 beta 12). Взятые в первую
// неделю Волноваха, Донское, Счастье уходили к ВСУ через неделю и брались
// снова; Херсон пал через две недели после взятия (control-01), контратака
// после паузы заняла Шебекино и Новую Таволжанку в Белгородской области
// (stop-01). Свежее взятие стороны игрока удерживает наступавшая группировка,
// обороняющаяся сторона ИИ не переходит государственную границу. «Переброшенные
// из-под Мелитополя части овладели…» — исходный пункт, а не заявление о взятии.
// Судья, недоступный из-за сбоя связи, повторяется, а сыгранный сценарий без
// оценки можно оценить заново из отчёта, не переигрывая.
const assert=require('node:assert/strict'),fs=require('fs'),path=require('path');const {c,run}=require('./harness')();let passed=0;
c.CORPUS_ORDERS=[];c.CORPUS_SCENARIOS=[];run(fs.readFileSync(path.join(__dirname,'../src/corpus.js'),'utf8'));
const fresh=(side='RUS')=>run(`Game.newGame(${JSON.stringify(side)},"normal");G.planFirst=false;Front.ensure();Front.terr();TurnFlow.twoStep=false`);
async function test(name,fn){fresh();await fn();console.log('PASS',name);passed++;}
const J=s=>JSON.parse(run(`JSON.stringify(${s})`)),L=x=>JSON.parse(JSON.stringify(x));
// The side `by` holds the town and 8 km round it, taken `age` days ago; then ВСУ
// counter-attack it with a broad push.
const counter=(name,age,{by='RUS',r=8,type='broad'}={})=>J(`(()=>{const F=Front,t=Front.find(${JSON.stringify(name)}),a=Combat.anchor(t),k=F.ti(${JSON.stringify(by)});
 for(const i of Combat.disk(a,${r}))if(F.pass(i)&&G.front.tags[F.own[i]]==='UKR')F.own[i]=k;Combat.invalidate();
 G.front.caps=${age==null?'[]':`[{n:t.name,by:${JSON.stringify(by)},date:D.add(G.date,-${age}),lon:t.lon,lat:t.lat,type:'capture',state:'captured',changed:10}]`};
 const russian=()=>{let n=0;for(let i=0;i<F.own.length;i++)if(F.reg[i]>=0&&Game.regById[F.F.regs[F.reg[i]]]?.c==='RUS'&&G.front.tags[F.own[i]]==='UKR')n++;return n;};
 const w=Frontage.freshAt(a,${JSON.stringify(by)}),res=Front.capture(t,'UKR',1,{type:${JSON.stringify(type)},operation:'counteroffensive',width_km:60});
 return {w:+w.toFixed(3),res:!!res,changed:res?res.changed.length:0,reject:Front.lastReject,held:G.front.tags[F.own[a]],russian:russian()};})()`);
(async()=>{
const warn=console.warn;console.warn=()=>{};
await test('Свежее взятие держится: контратака ВСУ на Волчанск, взятый пять дней назад, не проходит; через 40 дней — проходит',async()=>{
 const now=counter('Волчанск',5);
 assert(now.w>.8,JSON.stringify(now));assert.equal(now.res,false);assert.equal(now.held,'RUS');
 assert.equal(now.reject,J('Frontage.HELD'));assert.match(now.reject,/занятые недавно позиции удерживает наступавшая группировка/);
 fresh();const old=counter('Волчанск',40);
 assert.equal(old.w,0);assert.equal(old.res,true);assert.equal(old.held,'UKR',JSON.stringify(old));
 fresh();const none=counter('Волчанск',null);assert.equal(none.held,'UKR','без записи о взятии защиты нет');
});
await test('Защита слабеет со временем и не действует для атак стороны игрока',async()=>{
 const w=J(`(()=>{const t=Front.find('Волчанск'),a=Combat.anchor(t),k=Front.ti('RUS');for(const i of Combat.disk(a,8))if(Front.pass(i))Front.own[i]=k;Combat.invalidate();
  const at=d=>{G.front.caps=[{n:t.name,by:'RUS',date:D.add(G.date,-d),lon:t.lon,lat:t.lat,type:'capture',state:'captured'}];return +Frontage.freshAt(a,'RUS').toFixed(3);};
  const out=[at(0),at(7),at(14),at(21),at(28)];G.front.caps=[{n:t.name,by:'UKR',date:G.date,lon:t.lon,lat:t.lat,type:'capture',state:'captured'}];out.push(+Frontage.freshAt(a,'RUS').toFixed(3));return out;})()`);
 assert.deepEqual(w,[1,.75,.5,.25,0,0]);
 // The player's attack on a town ВСУ have just taken is not slowed.
 assert.equal(J(`(()=>{const t=Front.find('Харьков'),a=Combat.anchor(t);G.front.caps=[{n:t.name,by:'UKR',date:G.date,lon:t.lon,lat:t.lat,type:'capture',state:'captured'}];return Frontage.freshAt(a,'UKR');})()`),0);
});
await test('Осада свежевзятого города идёт медленнее (Combat.siegePower)',async()=>{
 const p=J(`(()=>{const t=Front.find('Волчанск'),a=Combat.anchor(t),k=Front.ti('RUS');for(const i of Combat.disk(a,8))if(Front.pass(i))Front.own[i]=k;Combat.invalidate();
  G.front.caps=[];const p0=Combat.siegePower('UKR',t,{type:'capture'});G.front.caps=[{n:t.name,by:'RUS',date:G.date,lon:t.lon,lat:t.lat,type:'capture',state:'captured'}];return [p0,Combat.siegePower('UKR',t,{type:'capture'})];})()`);
 assert(p[0]>0);assert(Math.abs(p[1]/p[0]-.2)<.01,JSON.stringify(p));
});
await test('Взятия текущего периода защищены сразу (Front._periodCaps)',async()=>{
 const w=J(`(()=>{const t=Front.find('Волчанск'),a=Combat.anchor(t),k=Front.ti('RUS');for(const i of Combat.disk(a,8))if(Front.pass(i))Front.own[i]=k;Combat.invalidate();G.front.caps=[];
  const before=Frontage.freshAt(a,'RUS');Front._periodCaps=[{n:t.name,by:'RUS',date:G.date,lon:t.lon,lat:t.lat,type:'capture',state:'captured'}];const during=Frontage.freshAt(a,'RUS');delete Front._periodCaps;return [before,during,Frontage.freshAt(a,'RUS')];})()`);
 assert.deepEqual(w,[0,1,0]);
});
await test('Штаб противника не планирует контратаку на свежевзятый город',async()=>{
 run('G.date="2022-11-01";EnemyAI.ensure(G.date)');
 // 2.0 beta 14: behind the pre-war line there is nothing for ВСУ to counter-attack
 // (v2_beta14.js): the staff needs its own ground held by the other side — Херсон.
 run(`(()=>{const F=Front,a=Combat.anchor(Front.find('Херсон')),k=F.ti('RUS');for(const i of Combat.disk(a,14))if(F.pass(i)&&G.front.tags[F.own[i]]==='UKR')F.own[i]=k;Combat.invalidate();for(const x in EnemyAI._memo||{})delete EnemyAI._memo[x];})()`);
 const plans=J('EnemyAI.plans(G.date,7,[]).filter(p=>p.by==="UKR").map(p=>p.place)');assert(plans.length>0,'без свежих взятий контратака есть');
 const name=plans[0].replace(/^.*?:\s*/,'');
 const after=J(`(()=>{const t=Front.find(${JSON.stringify(name)}),own=Operations.owner(t);G.front.caps=[{n:t.name,by:own,date:D.add(G.date,-3),lon:t.lon,lat:t.lat,type:'capture',state:'captured',changed:5}];for(const k in EnemyAI._memo)delete EnemyAI._memo[k];return EnemyAI.plans(G.date,7,[]).filter(p=>p.by==="UKR").map(p=>p.place);})()`);
 assert(!after.some(p=>p.includes(name)),JSON.stringify({name,after}));
});
await test('Обороняющаяся сторона ИИ не переходит государственную границу',async()=>{
 assert.deepEqual(J('["UKR","RUS","DPR"].map(t=>Frontage.homeOnly(t))'),[true,false,false]);
 // 2.0 beta 14: Донецк and Армянск lie behind the pre-war line (v2_beta14.js).
 assert.deepEqual(J(`['Шебекино','Белгород','Харьков','Донецк','Армянск'].map(n=>Frontage.homeTest('UKR')(Combat.anchor(Front.find(n))))`),[false,false,true,false,false]);
 // Шебекино: the target itself lies across the border.
 assert.equal(J(`(()=>{const r=Front.capture(Front.find('Шебекино'),'UKR',1,{type:'capture',operation:'counteroffensive'});return r?'taken':Front.lastReject;})()`),J('Frontage.HOME'));
 // A broad push on Волчанск near the border takes the town, not Russian ground.
 const r=counter('Волчанск',40);assert.equal(r.held,'UKR');assert.equal(r.russian,0,JSON.stringify(r));
 fresh();run('globalThis.__home=Frontage.homeTest;Frontage.homeTest=()=>null');const free=counter('Волчанск',40);run('Frontage.homeTest=__home');
 assert(free.russian>0,'без правила ВСУ заходили на территорию России: '+JSON.stringify(free));
 // The player's own side is never bound; nor is the attacking side when the player defends.
 fresh('UKR');assert.deepEqual(J('["UKR","RUS","DPR"].map(t=>Frontage.homeOnly(t))'),[false,false,false]);
});
await test('Список городов без двойников и районов: Меловое без Мілове, Шебекино без «Город Шебекино»',async()=>{
 const names=J('Operations.towns().map(t=>t.name)');
 for(const n of ['Мілове','Город Шебекино','Ханжонківський район'])assert(!names.includes(n),n);
 assert(!names.some(n=>/(?:^|\s)район$/.test(n)));
 for(const n of ['Меловое','Шебекино','Ковшаровка','Купянск-Узловой'])assert(names.includes(n),n);
});
await test('«Переброшенные из-под Мелитополя части овладели…»: исходный пункт — не заявление о взятии',async()=>{
 run(`(()=>{const F=Front;for(const [n,by] of [['Мелитополь','RUS'],['Энергодар','RUS']]){const t=F.find(n),a=Combat.anchor(t),k=F.ti(by);for(const i of Combat.disk(a,10))if(F.pass(i))F.own[i]=k;}Combat.invalidate();})()`);
 const iss=`{from:G.date,to:D.add(G.date,7),front:[{n:'Энергодар',by:'RUS',state:'captured'}],frontBefore:[{name:'Мелитополь',owner:'RUS'},{name:'Энергодар',owner:'UKR'}],terr:[]}`;
 const claims=s=>J(`TurnFlow.claimsIn(${JSON.stringify(s)},'RUS',${iss}).map(x=>x.t.name+':'+(x.ok?'ok':x.stale?'stale':'bad'))`);
 assert.deepEqual(claims('Переброшенные из-под Мелитополя части успешно овладели городом Энергодар.'),['Энергодар:ok']);
 assert.deepEqual(claims('Наступая от Мелитополя, войска заняли Энергодар.'),['Энергодар:ok']);
 assert.deepEqual(claims('Со стороны Мелитополя подошли резервы, и Энергодар был взят.'),['Энергодар:ok']);
 assert.deepEqual(claims('Войска из Мелитополя заняли Энергодар.'),['Энергодар:ok']);
 // A claim to take the town again is still caught; driving the enemy out is a claim.
 assert.deepEqual(claims('Российские войска вновь взяли Мелитополь.'),['Мелитополь:stale']);
 assert.deepEqual(claims('Российские войска выбили противника из Мелитополя и заняли город.'),['Мелитополь:stale']);
 assert.equal(J(`TurnFlow.unorigin('Переброшенные из-под Новой Каховки части')`).includes('Каховки'),false);
});
// The judge: a repeat after a refused connection, «Оценить заново», inherited verdicts.
const regionMsg='Сервис ИИ отклонил регион подключения (User location is not supported). Это не ошибка лимита. Проверьте VPN/прокси, через который подключается CLIProxyAPI, затем повторите ход.';
const ai=({judgeFail=()=>false,omit=[],retries=0}={})=>{const calls={main:0,judge:0,prompts:[]};let r=0;c.AI={hasKey:()=>true,retries:()=>r,call:async(k,p)=>{const sys=String(p.system||'');
  if(/тестировщик/.test(sys)){calls.judge++;calls.prompts.push(String(p.prompt));if(judgeFail(calls.judge))throw Error(regionMsg);const ids=[...String(p.prompt).matchAll(/"id":"([^"]+[\/-][^"]+)"/g)].map(m=>m[1]).filter(id=>!omit.includes(id));
   return {data:{scenario:{verdict:'ok',score:9,problems:[],note:'дуга цела'},verdicts:ids.map(id=>({id,verdict:'ok',score:10,problems:[],note:'проверено'}))}};}
  if(/интерпретатор/.test(sys))return {data:{orders:[]}};if(/рассказчик|Narrator|летопис|редактор газеты|арбитр условий/i.test(sys))return {data:{}};
  if(/РАЗБОР ПРИКАЗОВ/.test(sys+p.prompt)){calls.main++;if(calls.main===1)r+=retries;const drafts=J('G.drafts.filter(a=>a.k!=="ev").map(a=>a.t)');
   return {model:'mock',data:{headline:'Неделя сценария',front:[],events:[{title:'Мир следит',text:'Правительства обсуждают войну.'}],results:drafts.map((t,i)=>({n:i+1,ok:'частично',text:'Приказ принят, исполнение идёт.'}))}};}
  return {data:{}};}};return calls;};
const SC=[{id:'a',cat:'x',title:'A',expect:'e',turns:[{orders:[{text:'Доложить обстановку',expect:'e'}]},{orders:[{text:'Доложить о потерях',expect:'e'}]}]}];
await test('Судья: один повтор после сбоя связи; недоступный судья — «Оценить заново» из отчёта без переигровки',async()=>{
 run(`CORPUS_SCENARIOS=${JSON.stringify(SC)};Corpus.retryPause=0`);
 let calls=ai({judgeFail:n=>n===1});
 const once=L(await run('Corpus.runScenarios({})'));
 assert.equal(calls.judge,2);assert.deepEqual([once.scenarios[0].verdict,once.scenarios[0].score,!!once.scenarios[0].judgeFailed],['ok',9,false]);
 calls=ai({judgeFail:n=>n<=2});
 const rep=await run('Corpus.runScenarios({})');const bad=L(rep);
 assert.equal(calls.judge,2);const arc=bad.scenarios[0];
 assert.deepEqual([arc.verdict,arc.score,arc.judgeFailed],['unrated',null,true]);assert.match(arc.note,/Судья недоступен из-за сбоя связи с ИИ \(не ошибка игры\)/);
 assert(bad.rows.every(r=>r.judgeFailed&&r.verdict==='unrated'),JSON.stringify(bad.rows));
 assert.equal(J('Corpus.pending(Corpus.last)'),1);assert.equal(J('Corpus.summary(Corpus.last).judgeFailed'),1);
 assert.match(run('Corpus.markdown(Corpus.last)'),/Сценариев без оценки судьи из-за сбоя связи с ИИ: 1 — их можно оценить заново без повторной игры/);
 const main=calls.main;calls=ai();
 const again=L(await run('Corpus.rejudge(Corpus.last)'));
 assert.equal(calls.main,0,'ходы не переигрываются');assert.equal(calls.judge,1);
 assert.deepEqual([again.scenarios[0].verdict,again.scenarios[0].score,!!again.scenarios[0].judgeFailed],['ok',9,false]);
 assert.deepEqual(again.rows.map(r=>r.verdict+':'+r.score+':'+!!r.judgeFailed),['ok:10:false','ok:10:false']);
 assert.equal(J('Corpus.pending(Corpus.last)'),0);assert(main>0);
 assert.match(calls.prompts[0],/"turn":1/);assert.match(calls.prompts[0],/Доложить о потерях/);
});
await test('Строка, которую судья пропустил, берёт оценку сценария с пометкой; повторы запроса ИИ видны по ходам',async()=>{
 run(`CORPUS_SCENARIOS=${JSON.stringify(SC)};Corpus.retryPause=0`);
 const calls=ai({omit:['a/1.1'],retries:2});
 const rep=L(await run('Corpus.runScenarios({})'));
 const row=rep.rows.find(r=>r.id==='a/1.1');
 assert.deepEqual([row.verdict,row.score,row.inherited],['ok',9,true]);assert.equal(row.note,'Отдельной оценки судьи нет — взята оценка сценария');
 assert.equal(rep.rows.find(r=>r.id==='a/2.1').inherited,undefined);
 assert.match(calls.prompts[0],/ровно по одному элементу на каждый id/);
 assert.equal(rep.turns[0].aiRetries,2);assert.equal(rep.turns[1].aiRetries,undefined);
 const md=run('Corpus.markdown(Corpus.last)');assert.match(md,/Повторы запроса ИИ из-за отказа региона: 2/);assert.match(md,/Повторов запроса ИИ из-за отказа региона: 2/);assert.match(md,/Строк без отдельной оценки судьи: 1/);
});
await test('Прогон приказов: судья недоступен — «Оценить заново» по партии; действия противника — в отчёте, не судье',async()=>{
 run(`CORPUS_ORDERS=[{id:'o-1',cat:'x',text:'Доложить обстановку',expect:'e'}];Corpus.retryPause=0`);
 let calls=ai({judgeFail:()=>true});
 const rep=L(await run('Corpus.run({limit:1,batch:1})'));
 assert.equal(calls.judge,2);assert.deepEqual(rep.rows.map(r=>r.verdict+':'+!!r.judgeFailed),['unrated:true']);assert.equal(J('Corpus.pending(Corpus.last)'),1);
 calls=ai();const again=L(await run('Corpus.rejudge(Corpus.last)'));
 assert.equal(calls.main,0);assert.deepEqual(again.rows.map(r=>r.verdict+':'+r.score+':'+!!r.judgeFailed),['ok:10:false']);
 assert.doesNotMatch(calls.prompts[0],/"batch":|"seconds":/);
 const sh=J(`Corpus.shared({from:'2022-03-01',to:'2022-03-08',front:[{n:'Волноваха',by:'UKR',type:'broad',state:'advancing'},{n:'Херсон',by:'RUS',state:'captured'}],frontRejected:[{place:'Херсон',by:'UKR',reason:Frontage.HELD}],stats:[],journal:[],events:[]})`);
 assert.deepEqual(sh.pushes,['Волноваха — UKR, broad: advancing','Херсон — UKR: не продвинулись — занятые недавно позиции удерживает наступавшая группировка: за период линия не сдвинулась']);
 calls=ai();await run(`Corpus.judge([{id:'o-1',n:1,text:'x',expect:'e',result:null}],${JSON.stringify(sh)})`);
 assert.doesNotMatch(calls.prompts[0],/pushes|не продвинулись/);
 assert.match(run(`Corpus.turnLines(${JSON.stringify(sh)}).join('\\n')`),/Действия противника без взятий: Волноваха — UKR, broad: advancing/);
});
console.warn=warn;
console.log(`v2 beta 13: ${passed} tests passed`);
})().catch(e=>{console.error(e);process.exit(1);});
