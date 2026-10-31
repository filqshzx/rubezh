const assert=require('node:assert/strict');
const {run}=require('./harness')();
run(`globalThis.text='Атаковать Киев';globalThis.auth={v:1,source:text,mode:'execute',kind:'ground',conditions:[],operation:'start',plan:{kind:'offensive',targets:['Киев'],regions:[],wide:false}};
G.procs=[{id:'guarded',owner:G.player,title:text,start:G.date,progress:0,authorization:auth}];
globalThis.applyRows=rows=>Game.apply({processes:rows},'w',D.add(G.date,7),[]);`);
for(const status of ['done','failed','cancelled','paused','nonsense']){
 run(`applyRows([{id:'guarded',status:${JSON.stringify(status)},progress:100,note:'Задача выполнена'}])`);
 assert.equal(run('G.procs.some(p=>p.id==="guarded")'),true,status);
 assert.equal(run('G.procs.find(p=>p.id==="guarded").progress'),0,status);
 assert.equal(run('G.issues.at(-1).processRejected.length'),1,status);
}
run(`applyRows([{id:'guarded',status:'active',progress:10},{id:'guarded',status:'done',progress:100}])`);
assert.equal(run('G.procs.find(p=>p.id==="guarded").progress'),0);
run(`G.procHistory=[{id:'archived',owner:G.player,status:'done'}];applyRows([{id:'archived',owner:'UKR',title:'Повтор',status:'active'}])`);
assert.equal(run('G.procs.some(p=>p.id==="archived")'),false);
run(`globalThis.held=Operations.towns().find(t=>Orders.mine(t));G.procs[0].authorization.plan.targets=[held.name];applyRows([{id:'guarded',status:'done'}])`);
assert.equal(run('G.procs.some(p=>p.id==="guarded")'),false);
assert.equal(run('G.procHistory.find(p=>p.id==="guarded").status'),'done');
console.log('intent_processes: 19 checks passed; invalid transitions, duplicate IDs, resurrection and verified completion');
