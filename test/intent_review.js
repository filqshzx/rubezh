const assert=require('node:assert/strict');
const {run,c}=require('./harness')();
(async()=>{
 run(`G.pacts=[{parties:['RUS','UKR'],text:'Согласован культурный обмен',date:G.date}];
 globalThis.a={k:'act',t:'После соглашения провести фестиваль',decision:{v:1,source:'После соглашения провести фестиваль',mode:'execute',kind:'initiative',goal:'Фестиваль',conditions:['Согласован культурный обмен'],prerequisites:[{condition:1,type:'unresolved'}]}};
 globalThis.issue=n=>({n,from:G.date,to:G.date,acts:[],results:[],events:[]});
 Intent.commit({...issue(10),acts:[a.t]}, {}, [a]);G=JSON.parse(JSON.stringify(G));`);
 c.AI={call:async()=>({data:{reviews:[{id:1,met:true,evidence:['missing'],reason:'да'}]}})};
 await run('Intent.reviewConditions([])');run('Intent.resume([])');
 assert.equal(run('Intent.ready(G.assignments[0].authorization)'),false);
 c.AI.call=async()=>({data:{reviews:[{id:1,met:true,evidence:['pact:0'],reason:'Стороны уже согласовали обмен'}]}});
 await run('Intent.reviewConditions([])');run('Intent.resume([])');
 assert.equal(run('Intent.ready(G.assignments[0].authorization)'),true);
 run(`Intent.commit(issue(11),{assignment_reports:[{id:G.assignments[0].id,status:'completed',text:'Фестиваль проведён',facts:[{domain:'cultural',actor:'RUS',text:'Проведён совместный фестиваль'}]}]},[]);`);
 assert.equal(run('G.assignments[0].status'),'completed');
 assert.equal(run('G.assignments[0].facts.length'),1);
 run(`Intent.commit(issue(12),{assignment_reports:[{id:G.assignments[0].id,status:'completed',text:'Повтор',facts:[{domain:'cultural',actor:'RUS',text:'Повтор'}]}]},[]);`);
 assert.equal(run('G.assignments[0].facts.length'),1);
 run('G.turn++;delete a.decision.release;');
 assert.equal(run('Intent.release(a.decision)'),false);
 // Failed review leaves no stale permission, and does not fail the turn.
 run('G.assignments[0].status="pending"');
 c.AI.call=async()=>{throw Error('offline')};
 await run('Intent.reviewConditions([])');
 assert.equal(run('Intent.release(G.assignments[0].authorization)'),false);
 console.log('intent_review: saved evidence, unknown refs, qualitative continuation, reload, no duplicate facts, stale/offline review passed');
})().catch(e=>{console.error(e);process.exitCode=1});
