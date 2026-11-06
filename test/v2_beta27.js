const assert=require('node:assert/strict'),fs=require('fs');const {run,c}=require('./harness')();
const text='после тщательного обстрела украины, начать немедленный ввод российских войск. пользоваться неготовностью украинской армии везде, где это возможно.';
c.text=text;
const row={mode:'execute',kind:'ground',goal:'Начало ввода войск по всей линии соприкосновения',conditions:[],operation:'start',groundType:'offensive',targets:['Глухов','Волчанск'],regions:[],whole_front:false};c.row=row;
run('globalThis.d=Intent.build({t:text},row,0)');
assert.equal(run('d.plan.wide'),true);assert.equal(run('d.plan.targets.length'),0);
run('globalThis.a={k:"act",t:text,decision:d};Strategy.prepare([a],G.date)');
assert(run('Strategy.active("RUS").some(o=>o.kind==="regional"&&o.wide&&o.regions.length)'));
assert(run('Strategy.covers(Front.find("Шостка"),"RUS")'));
run('Game.apply({front:[{place:"Глухов",by:"RUS",from:"Россия"},{place:"Волчанск",by:"RUS",from:"Россия"}]},"w","2022-03-03",[a])');
assert(run('Strategy.active("RUS").some(o=>o.wide)'),'общий приказ остаётся после взятия городов');
run('G.front.campaignSimulation=true');
const next=run('Game.apply({front:[{place:"Шостка",by:"RUS",from:"Глухов"} ]},"w","2022-03-10",[])');
assert(!next.frontRejected.some(x=>x.place==='Шостка'&&x.error==='Нет действующего приказа на наступление'));
// A named target and bans must not be broadened.
run('Game.newGame("RUS","normal");Front.ensure();Front.terr()');
c.named='Наступать на Харьков везде, где возможно';
assert(!run('Orders.normalizeWide({kind:"offensive",targets:["Харьков"],regions:[],wide:false},named).wide'));
assert(!run('Orders.unscopedWide("Не наступать по всему фронту")'));
assert(!run('Orders.unscopedWide("Наступать по всему фронту, кроме Харькова")'));
// Saved erroneous operation is restored once; old journal stays intact.
const legacy=()=>run(`Game.newGame('RUS','normal');Front.ensure();Front.terr();G.date='2022-03-10';G.issues=[{from:'2022-02-24',to:'2022-03-03',acts:[text],debrief:{completed:[text]}},{from:'2022-03-03',to:'2022-03-10',acts:[]}];G.strategy={v:1,sides:{},damage:[],fatigue:{},operations:[{id:'old',by:'RUS',kind:'capture',title:text,targets:['Глухов','Волчанск'],regions:[],status:'done',start:'2022-02-24',end:'2022-03-03',targetRules:2,wide:false,authorization:{kind:'ground',operation:'start',plan:{restrictions:[]}}}]};`);
legacy();run('Strategy.restore();Strategy.restore()');
assert.equal(run('G.strategy.operations.length'),1);assert.equal(run('G.strategy.operations[0].status'),'active');assert(run('G.strategy.operations[0].migratedWide'));assert.equal(run('G.issues[0].debrief.completed[0]'),text);
run('Strategy.prepare([{k:"act",t:"Остановить наступление по всему фронту"}],G.date);Strategy.restore()');assert.equal(run('G.strategy.operations[0].status'),'cancelled','последующая отмена не запускает операцию снова');
legacy();run('G.issues[1].acts=["Остановить наступление по всему фронту"];Strategy.restore()');assert.equal(run('G.strategy.operations[0].status'),'done');
legacy();run('G.strategy.operations[0].status="cancelled";Strategy.restore()');assert.equal(run('G.strategy.operations[0].status'),'cancelled');
legacy();run('G.strategy.exclusions=[{kind:"target",key:"харьков"}];Strategy.restore()');assert.equal(run('G.strategy.operations[0].status'),'done');
// Optional real user save, never bundled in update.
if(process.env.REAL_SAVE){c.raw=fs.readFileSync(process.env.REAL_SAVE,'utf8');run('Store.importText(raw)');assert.equal(run('G.strategy.operations[0].status'),'active');assert(run('Strategy.covers(Front.find("Шостка"),"RUS")'));assert(run('Strategy.covers(Front.find("Дергачи"),"RUS")'));const issue=run('Game.apply({front:[{place:"Шостка",by:"RUS",from:"Глухов"},{place:"Дергачи",by:"RUS",from:"Волчанск"}]},"w","2022-03-17",[])');assert(!issue.frontRejected.some(x=>/Нет действующего приказа/.test(x.error||"")));assert(run('Strategy.active("RUS").some(o=>o.wide)'));}
console.log('beta27: wide-order interpretation, continuation, conservative migration and cancellation checks passed');
