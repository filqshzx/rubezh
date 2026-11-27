const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const {c,run}=require('./harness')();
vm.runInContext(fs.readFileSync(__dirname+'/../src/localprompt.js','utf8'),c);
const original=run('Game.turnPrompt("w",null,{stage:"plan"}).sys'),compact=run('LocalPrompt.plan(Game.turnPrompt("w",null,{stage:"plan"}).sys)');
assert(compact.length<original.length);
for(const marker of ['РАЗБОР ПРИКАЗОВ','УСЛОВИЯ (condition_reviews)','ПРОЦЕССЫ','ОПЕРАТИВНАЯ ЛОГИКА','ПОТЕРИ:','ЭТАП 1 ИЗ 2','воюющих со страной игрока','История идёт от действий игрока'])assert(compact.includes(marker),marker);
for(const marker of ['gdp','gr','inf','un','cur','ap','st','color','elections'])assert(compact.includes(marker),marker);
let sent;c.AI={cfg:()=>({prov:'ollama'}),call:async(k,o)=>{sent=o;return {data:{}};}};
(async()=>{
 const originalPrompt=run('Game.turnPrompt("w",null,{stage:"plan"}).p');
 await run('TurnFlow.proposal("w",null,null,{stage:"plan"})');assert.equal(sent.prompt,originalPrompt);assert.equal(sent.system,compact);
 c.AI.cfg=()=>({prov:'gemini'});await run('TurnFlow.proposal("w",null,null,{stage:"plan"})');assert.equal(sent.system,original);
 assert.throws(()=>run('LocalPrompt.plan("changed template")'));
 console.log('Local planning: instructions compacted, state unchanged, cloud unchanged passed',JSON.stringify({before:original.length,after:compact.length}));
})().catch(e=>{console.error(e);process.exitCode=1;});
