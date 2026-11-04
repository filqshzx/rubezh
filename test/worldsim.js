const assert=require('node:assert/strict'),fs=require('fs');
const {run,c}=require('./harness')();
run(`globalThis.order=(text,extra={})=>({k:'act',t:text,decision:{v:1,source:text,mode:'execute',kind:'initiative',goal:text,actors:['RUS'],conditions:[],operation:'start',...extra}});
globalThis.plan={n:1,title:'Орбитальное наблюдение',goal:'Регулярное наблюдение',steps:[{title:'Подготовка',days:7,cost:.01,effects:[]},{title:'Ввод системы',days:7,cost:.02,effects:[{channel:'observation',strength:.6,reason:'Действующая система наблюдения'}]}]};
G.procs=[];G.drafts=[order('Реализовать спутниковую программу')];
globalThis.first=Game.apply({project_plans:[plan],assignment_reports:[{n:1,status:'in_progress',text:'Работы начались'}]},'w','2022-03-03',G.drafts.slice());`);
assert.equal(run('G.worldSim.projects.length'),1);
assert.equal(run('G.worldSim.projects[0].index'),1);
assert.equal(run('WorldSim.effects("RUS","observation")'),0);
assert.equal(run('G.worldSim.projects[0].spent'),.01);
run(`globalThis.second=Game.apply({assignment_reports:[{id:G.assignments[0].id,status:'completed',text:'Подарок: система готова'}]},'w','2022-03-10',[])`);
assert.equal(run('G.worldSim.projects[0].status'),'completed');
assert.equal(run('WorldSim.effects("RUS","observation")'),.6);
run(`globalThis.previousSnapshot=Operations.snapshot;Operations.snapshot=()=>[{name:'Киев',owner:'UKR',neighbors:[{owner:'RUS'}]}];globalThis.observed=Intelligence.ingest({},'2022-03-10','2022-03-17',[]);Operations.snapshot=previousSnapshot`);
assert.ok(run('observed.some(r=>r.source==="действующая программа наблюдения"&&r.actionable===false)'));
assert.equal(run('G.assignments[0].status'),'completed');
const snapshot=run('JSON.stringify(G)');run('WorldSim.tick(second)');assert.equal(run('JSON.stringify(G)'),snapshot,'no duplicate expenses');
run('G=JSON.parse(JSON.stringify(G));TurnFlow.reset()');assert.equal(run('WorldSim.effects("RUS","observation")'),.6);
assert.ok(run('G.worldSim.facts.some(f=>f.domain==="project")'));
assert.ok(run('Intent.evidence().some(f=>f.domain==="project")'));
// 2.0 beta 18: a flawed plan is repaired, not rejected — a free bonus gets a price, a map capture is dropped.
assert.ok(run(`WorldSim.validate({...plan,steps:[{title:'Бесплатный бонус',days:7,cost:0,effects:[{channel:'research',strength:1,reason:'Подарок'}]}]},'RUS').steps[0].cost>0`));
assert.equal(run(`JSON.stringify(WorldSim.validate({...plan,steps:[{title:'Захват',days:7,cost:1,effects:[{channel:'capture',strength:1,reason:'Карта'}]}]},'RUS').steps[0].effects)`),'[]');
assert.equal(run(`WorldSim.validate({...plan,steps:[null]},'RUS')`),null);
// A plan the player only asked to think through becomes a proposal awaiting approval, not a stub headline.
run(`G.drafts=[order('Обсудить программу',{mode:'plan'})];globalThis.no=Game.apply({project_plans:[{...plan,title:'Предложение штаба'}]},'w','2022-03-17',G.drafts.slice());`);
assert.equal(run('G.worldSim.projects.length'),2);assert.equal(run('no.projectRejected.length'),0);
assert.equal(run('G.worldSim.projects[1].status'),'waiting');assert.equal(run('G.worldSim.projects[1].spent'),0);assert.ok(run('G.worldSim.projects[1].proposal'));
// 2.0 beta 18: no «Предложение:» card in the newspaper — the advisor asks in the chat.
assert.ok(run('!no.events.some(e=>/не запущена/i.test(e.title))&&no.events.filter(e=>e.projectId===G.worldSim.projects[1].id).length===0'));
assert.ok(run('globalThis.Overview=globalThis.Overview||{h:s=>String(s),details:(t,b)=>t+b};WorldSim.panel().includes("Утвердить запуск")'));
run(`G.drafts=[order('Условная программа',{conditions:['Нет подтверждения']})];globalThis.cond=Game.apply({project_plans:[plan]},'w','2022-03-24',G.drafts.slice())`);
assert.equal(run('G.worldSim.projects.length'),2);assert.ok(run('cond.journal.some(j=>j.kind==="project")&&!cond.events.some(e=>e.stub)'));
// Approval from the programs panel starts spending from the approval date.
run(`globalThis.prop=G.worldSim.projects[1];G.drafts=[{k:'act',t:'Продолжить программу «'+prop.title+'»',projectCommand:{id:prop.id,command:'Продолжить'}}];Intent.prepareCommands(G.drafts);globalThis.approved=Game.apply({},'w','2022-03-31',G.drafts.slice())`);
assert.equal(run('prop.index'),1);assert.equal(run('prop.status'),'active');assert.ok(run('prop.spent>0&&!!prop.assignmentId&&G.assignments.find(r=>r.id===prop.assignmentId).projectId===prop.id'));
// 2.0 beta 15: the order is the decision for the first stage; 2.0 beta 18: and for the later ones too.
run(`G.drafts=[order('Программа с выбором')];Game.apply({project_plans:[{...plan,title:'Выбор',steps:[{title:'Первый этап',days:7,cost:.01,decision:'Нужно утвердить запуск',effects:[]},{title:'Новый этап',days:7,cost:.01,decision:'Нужно утвердить расходы',effects:[]}]}]},'w','2022-04-03',G.drafts.slice())`);
assert.equal(run('G.worldSim.projects.at(-1).status'),'active');assert.ok(run('G.worldSim.projects.at(-1).spent>0&&G.worldSim.projects.at(-1).steps[0].byOrder===true'));
run(`Game.apply({},'w','2022-04-10',[])`);assert.equal(run('G.worldSim.projects.at(-1).index'),1);
run(`Game.apply({},'w','2022-04-17',[])`);assert.equal(run('G.worldSim.projects.at(-1).status'),'completed');assert.ok(run('G.worldSim.projects.at(-1).steps[1].byOrder===true'));
run(`G.drafts=[order('Продолжить программу Выбор',{assignmentId:G.worldSim.projects.at(-1).assignmentId})];Game.apply({},'w','2022-04-24',G.drafts.slice())`);
assert.equal(run('G.worldSim.projects.at(-1).status'),'completed');
// The provided save stays untouched, and old prose does not create capabilities or costs.
c.saved=JSON.parse(fs.readFileSync(require('path').join(__dirname,'../saves/rubezh_RUS_2022-07-07.json'),'utf8'));
run('G=saved;TurnFlow.reset()');const before=run('JSON.stringify(G.issues)');run('WorldSim.migrate()');
assert.equal(run('JSON.stringify(G.issues)'),before);assert.equal(run('WorldSim.effects("RUS","observation")'),0);
assert.equal(run('G.worldSim.expenses.length'),0);assert.ok(run('G.worldSim.facts.some(f=>f.domain==="engine")'));
// Canned advisor replies are gone: the advisor answers from AI context, not regexes.
assert.ok(run('typeof WorldSim.advisorAnswer==="undefined"&&typeof WorldSim.routeAnswer==="undefined"'));
console.log('worldsim: execution, budgets, capabilities, reload, idempotence, conditions, decisions and migration passed');
