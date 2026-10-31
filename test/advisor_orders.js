const assert=require('assert'),{run,c}=require('./harness')();let passed=0;
const order='Инвестировать в производство';c.order=order;
async function test(name,fn){run('Game.newGame("RUS","normal");Front.ensure();Front.terr()');await fn();console.log('PASS',name);passed++;}
function mock(data){c.AI={call:async()=>({model:'offline-advisor',data})};}
const reply=(extra={})=>({replies:[{from:'ADV',text:'Предлагаю подготовить распоряжение.'}],...extra});
(async()=>{
await test('Обсуждение не меняет экономику, фронт и очередь; предложение сохраняется в сообщении',async()=>{
 const before=run('JSON.stringify({RUS:G.C.RUS.s,UKR:G.C.UKR.s,front:G.front.c,date:G.date})');mock(reply({order_suggestion:{text:order}}));await run('Game.chat("adv","Подготовьте программу производства")');
 assert.equal(run('G.drafts.length'),0);assert.equal(run('JSON.stringify({RUS:G.C.RUS.s,UKR:G.C.UKR.s,front:G.front.c,date:G.date})'),before);assert.equal(run('Game.advisorOrderState(G.threads.adv.msgs.at(-1))'),'pending');
 assert(run('Game.acceptAdvisorOrder(G.threads.adv.msgs.length-1)'));assert(run('Game.acceptAdvisorOrder(G.threads.adv.msgs.length-1)'));assert.equal(run('G.drafts.length'),1);assert.equal(run('G.drafts[0].t'),order);
 const saved=run('JSON.stringify(G)');c.saved=saved;run('Store.importText(saved)');assert.equal(run('Game.advisorOrderState(G.threads.adv.msgs.at(-1))'),'queued');
 run('G.drafts=[]');assert.equal(run('Game.advisorOrderState(G.threads.adv.msgs.at(-1))'),'pending');run('G.date=D.add(G.date,7);G.turn++');assert.equal(run('Game.advisorOrderState(G.threads.adv.msgs.at(-1))'),'expired');assert(!run('Game.acceptAdvisorOrder(G.threads.adv.msgs.length-1)'));
});
await test('Подтверждённый приказ исполняется обычным механизмом следующего хода',async()=>{
 mock(reply({order_suggestion:{text:order}}));await run('Game.chat("adv","Подготовьте инвестиции")');run('Game.acceptAdvisorOrder(G.threads.adv.msgs.length-1)');mock({front:[],events:[],results:[]});await run('Game.runTurn("w")');
 assert(run('!!Economy.ensure().policies.RUS.industry'));assert.equal(run('G.drafts.length'),0);assert.equal(run('Game.advisorOrderState(G.threads.adv.msgs.find(m=>m.orderSuggestion))'),'submitted');assert(!run('Game.acceptAdvisorOrder(G.threads.adv.msgs.findIndex(m=>m.orderSuggestion))'));
});
await test('Справка и старые сообщения не создают распоряжений',async()=>{
 mock(reply());await run('Game.chat("adv","Как обстановка?")');assert.equal(run('Game.advisorOrderState(G.threads.adv.msgs.at(-1))'),null);assert(!run('Game.acceptAdvisorOrder(0)'));assert(!run('Game.acceptAdvisorOrder(-1)'));assert.equal(run('G.drafts.length'),0);
});
await test('Повтор в очереди, неверная схема и обещанный доклад не добавляют новых предложений',async()=>{
 run('G.drafts=[{k:"act",t:order}]');mock(reply({order_suggestion:{text:order}}));await run('Game.chat("adv","Подготовьте инвестиции")');assert(!run('G.threads.adv.msgs.at(-1).orderSuggestion'));
 for(const suggestion of [{text:3},{text:'коротко'},{text:'а'.repeat(1201)},null]){mock(reply({order_suggestion:suggestion}));await run('Game.chat("adv","Обсудим")');assert(!run('G.threads.adv.msgs.at(-1).orderSuggestion'));}
 mock(reply({order_suggestion:{text:'Поднять налоги на 2 п.п.'}}));await run('Game.chat("adv",null,null,{date:G.date,from:"ADV",about:"доклад"})');assert(!run('G.threads.adv.msgs.at(-1).orderSuggestion'));
});
await test('Дипломатический чат и переход хода не могут подтвердить приказ советника',async()=>{
 run('Game.threadFor("BLR")');mock({replies:[{from:'BLR',text:'Обсудим сотрудничество.'}],order_suggestion:{text:order}});await run('Game.chat("c_BLR","Обсудим")');assert(!run('G.threads.c_BLR.msgs.at(-1).orderSuggestion'));
 mock(reply({order_suggestion:{text:order}}));await run('Game.chat("adv","Подготовьте инвестиции")');run('TurnFlow.running=true');assert(!run('Game.acceptAdvisorOrder(G.threads.adv.msgs.length-1)'));run('TurnFlow.running=false');assert.equal(run('G.drafts.length'),0);
});
console.log(passed+' advisor order tests passed');
})().catch(e=>{console.error(e);process.exitCode=1;});
