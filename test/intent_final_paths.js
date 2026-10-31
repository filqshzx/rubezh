const assert=require('node:assert/strict');const {run,c}=require('./harness')();
(async()=>{
 // Свободный приказ исполняется без классификации: ход не отклоняется.
 const n0=run('G.issues.length');
 run('Game.apply({},"w",D.add(G.date,7),[{k:"act",t:"Захватить Владимира Зеленского"}])');
 assert.equal(run('G.issues.length'),n0+1);
 run('G.procs=[];G.drafts=[{k:"act",t:"Захватить Владимира Зеленского в Карпатах"}]');
 c.AI={hasKey:()=>false,call:async(k,p)=>({data:p.system.includes('интерпретатор')?{orders:[{n:1,mode:'execute',kind:'initiative',goal:'Поиск человека',conditions:[],actors:['RUS','UKR']}]}:{assignment_reports:[{n:1,status:'in_progress',text:'Местонахождение человека не подтверждено.'}]}})};
 await run('Game.runTurn("w")');
 assert.equal(run('G.issues.at(-1).orderErrors.length'),0);
 assert.equal(run('Strategy.active(G.player).length'),0);
 assert.match(run('G.assignments[0].report'),/Местонахождение/);
 run('G=JSON.parse(JSON.stringify(G));TurnFlow.reset()');
 await run('Game.runTurn("w")');
 assert.equal(run('G.assignments.length'),1);
 function order(plan,extra={}){c.plan=plan;c.extra=extra;return run('({k:"act",t:"Структурированное поручение",decision:{v:1,source:"Структурированное поручение",mode:"execute",kind:"ground",operation:"start",conditions:[],...extra,plan}})');}
 function prepare(a){c.a=a;run('Strategy.prepare([a],G.date)');}
 prepare(order({kind:'encircle',targets:['Угледар'],regions:[],anchors:['Угледар'],maneuver:'pincer',restrictions:[]}));
 run('Maneuvers.restore()');assert.equal(run('G.front.maneuvers.length'),1);assert(run('Maneuvers.active(G.front.maneuvers[0])'));
 prepare(order({kind:'defend',targets:[],regions:[],wide:false},{operation:'cancel'}));
 assert(run('Maneuvers.active(G.front.maneuvers[0])'),'empty cancellation is not global');
 prepare(order({kind:'defend',targets:['Угледар'],regions:[]},{operation:'cancel'}));
 assert(!run('Maneuvers.active(G.front.maneuvers[0])'));
 prepare(order({kind:'encircle',targets:['Угледар'],regions:[],anchors:['Угледар'],maneuver:'pincer',restrictions:[]}));
 assert(run('Maneuvers.active(G.front.maneuvers[0])'),'restart overrides saved cancellation');
 prepare(order({kind:'defend',targets:[],regions:[],restrictions:[{action:'ban',targets:['Киев'],regions:[]}]}));
 assert(run('Strategy.excluded(Front.find("Киев"),G.player)'));
 run('G=JSON.parse(JSON.stringify(G));TurnFlow.reset();Strategy.restore()');
 assert(run('Strategy.excluded(Front.find("Киев"),G.player)'));
 prepare(order({kind:'defend',targets:[],regions:[],restrictions:[{action:'allow',targets:['Киев'],regions:[]}]}));
 assert(!run('Strategy.excluded(Front.find("Киев"),G.player)'));
 console.log('intent_final_paths: direct apply rejection without mutation, person initiative over two turns, maneuver cancellation/restart, ban reload/lift passed');
})().catch(e=>{console.error(e);process.exitCode=1;});
