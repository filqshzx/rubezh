const assert=require('node:assert/strict');const {run,c}=require('./harness')();
(async()=>{
 run('G.procs=[];G.wars=[]');let calls=0;
 c.AI={hasKey:()=>false,call:async(k,args)=>{calls++;return {data:{events:[{title:'Событие '+calls,text:'Развитие мира '+calls,tags:['FRA']}],actor_updates:[{tag:'FRA',goal:'Развитие экономики',next:'Этап '+calls,reason:'Предыдущий этап'}]}};}};
 const base=run('JSON.stringify(G)'),issue=await run('Game.runTurn("m")');
 assert.equal(issue.to,'2022-03-24');assert.equal(issue.stages.length,1);assert.equal(calls,1);assert.equal(run('G.turn'),1);assert.equal(run('G.issues.length'),2);
 assert.equal(run('G.worldSim.actors[0].history.length'),1);
 const monthly=run('G.C.RUS.s.gdp');c.restore=JSON.parse(base);run('G=restore;TurnFlow.reset()');calls=0;
 for(let i=0;i<4;i++)await run('Game.runTurn("w")');assert.equal(run('G.C.RUS.s.gdp'),monthly,'same date and no interventions');
 const before=run('JSON.stringify(G)');calls=0;c.AI.call=async()=>{if(++calls===1)throw Error('network test');return {data:{}};};
 await assert.rejects(run('Game.runTurn("m")'),/network test/);assert.equal(run('JSON.stringify(G)'),before,'whole jump rollback');
 calls=0;c.AI.call=async()=>{calls++;return {data:{to:'2022-03-02',messages:[{from:'TUR',text:'Конкретное предложение'}]}};};
 const stopped=await run('Game.runTurn("e")');assert.equal(calls,1);assert.ok(stopped.stoppedForDiplomacy);assert.ok(stopped.to<stopped.requestedTo);
 run(`WorldSim.ensure().projects.push({id:'choice',owner:G.player,title:'Выбор',goal:'Цель',assignmentId:'choice_assignment',status:'waiting'});G.drafts=[{k:'act',t:'Продолжить программу «Выбор»',projectCommand:{id:'choice',command:'Продолжить'}}]`);
 c.AI.call=async()=>{throw Error('UI command must not need AI interpretation');};await run('Intent.interpret(G.drafts)');assert.equal(run('G.drafts[0].decision.assignmentId'),'choice_assignment');
 run(`G.drafts[0].t='Подменённый текст'`);await run('Intent.interpret(G.drafts)'); // устаревшая команда остаётся обычным поручением
 assert.ok(run('G.drafts[0].decision===undefined&&!G.drafts[0].projectCommand'));
 console.log('worldsim_turns: chained state, monthly/weekly equivalence, atomic rollback and event stop passed');
})().catch(e=>{console.error(e);process.exitCode=1});
