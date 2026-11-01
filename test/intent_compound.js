const assert=require('node:assert/strict');const {run,c}=require('./harness')();
(async()=>{
run(`G.drafts=[{k:'act',t:'Снизить налоги и поддержать кино'}]`);
const row={n:1,mode:'execute',kind:'initiative',goal:'Налоги и кино',conditions:[],actions:[{text:'Снизить налоги',mode:'execute',kind:'tax',goal:'Снижение налогов',conditions:[],amount:-2},{text:'Поддержать кино',mode:'execute',kind:'initiative',goal:'Поддержка кино',conditions:[]}]};
c.AI={hasKey:()=>false,call:async(k,p)=>({data:p.system.includes('интерпретатор')?{orders:[row]}:{decisions:[row],front:[],assignment_reports:[{n:1,status:'in_progress',text:'Открыт приём заявок кинематографистов',facts:[{domain:'cultural',actor:'RUS',text:'Открыт приём заявок'}]}]}})};
await run('Game.runTurn("w")');
assert.equal(run('G.economy.policies.RUS.tax.amount'),-2);
assert.equal(run('G.economy.policies.RUS.industry'),undefined);
assert.equal(run('G.assignments.length'),1);
assert.equal(run('G.assignments[0].facts[0].domain'),'cultural');
assert.equal(run('G.acts.at(-1).parentOrder.text'),'Снизить налоги и поддержать кино');
assert.equal(run('G.issues.at(-1).acts.length'),2);
run(`G.drafts=[{k:'act',t:'План налогов и кино'}]`);row.mode='plan';
await run('Intent.interpret(G.drafts)'); // составное в режиме plan не разбивается и не исполняется
assert.ok(run('G.drafts[0].decision===undefined'));
row.mode='execute';row.conditions=['После согласования'];row.prerequisites=[{condition:1,type:'unresolved'}];
await run('Intent.interpret(G.drafts)');run('G.drafts=Intent.expand(G.drafts);Intent.resume(G.drafts)');
assert.equal(run('G.drafts.every(a=>!Intent.ready(a.decision))'),true);
console.log('intent_compound: separate real effects, provenance, plan rejection and inherited conditions passed');
})().catch(e=>{console.error(e);process.exitCode=1});
