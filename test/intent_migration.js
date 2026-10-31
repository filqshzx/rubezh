const assert=require('node:assert/strict');
const {run}=require('./harness')();
run(`G.acts=[];G.procs=[{id:'legacy',owner:G.player,title:'Построить завод и обучить операторов БПЛА',start:G.date,status:'active'}];G.economy=null;G.military=null;Economy.restoreActive();Military.ensure();`);
assert.equal(run('Object.keys(G.economy.policies).length'),0);
assert.equal(run('Military.side(G.player).programs.length'),0);
assert.equal(run('G.procs.length'),1);
run(`globalThis.text='Поддержать производство';G.acts=[{k:'act',t:text,date:G.date,decision:{v:1,source:text,mode:'execute',kind:'industry',conditions:[],operation:'start',amount:1}}];G.procs=[{owner:G.player,title:'Чужое название',start:G.date,authorization:G.acts[0].decision}];G.economy=null;Economy.restoreActive();`);
assert.equal(run('G.economy.policies.RUS.industry.text'),run('text'));
run(`G.procs=[];G.military=null;G.acts=[{k:'act',date:G.date,t:'Обучить операторов БПЛА'}];Military.ensure();`);
// Журнал приказов игрока — доверенный источник: без сохранённого контракта
// программа восстанавливается по тексту; недоверенные заголовки процессов — нет.
assert.equal(run('Military.side(G.player).programs[0]?.kind'),'training');
run(`G.military=null;G.acts[0].decision={v:1,source:G.acts[0].t,mode:'execute',kind:'adaptation',conditions:[],operation:'start'};Military.ensure();`);
assert.equal(run('Military.side(G.player).programs[0].kind'),'adaptation');
console.log('intent_migration: 6 checks passed (untrusted titles/history do not create programs, explicit kind preserved)');
