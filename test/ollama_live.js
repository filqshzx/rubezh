// Explicit opt-in real model test. Fresh isolated game; no saved settings or saves read/written.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
if(!process.argv.includes('--live'))throw Error('Pass --live to use the installed local model');
const {c,run}=require('./harness')();
// Node fetch has a separate 300 s idle/header timeout absent in Chromium.
// Use real HTTP with the adapter's AbortSignal as the sole request deadline.
const fetchLocal=(url,o={})=>new Promise((resolve,reject)=>{
 const req=require('node:http').request(url,{method:o.method,headers:o.headers,signal:o.signal},res=>{
  const parts=[];res.on('data',d=>parts.push(d));res.on('error',reject);res.on('end',()=>resolve({ok:res.statusCode>=200&&res.statusCode<300,status:res.statusCode,text:async()=>Buffer.concat(parts).toString('utf8')}));
 });req.on('error',reject);req.end(o.body);
});
Object.assign(c,{URL,AbortController,TextEncoder,TextDecoder,setTimeout,clearTimeout,setInterval,clearInterval,fetch:fetchLocal,localStorage:{getItem(){return null},setItem(){}}});
vm.runInContext(['localprompt','ollama','ai'].map(f=>fs.readFileSync(__dirname+'/../src/'+f+'.js','utf8')).join('\n'),c);
run('AI.set({prov:"ollama",ollamaTimeout:1200});TurnFlow.twoStep=true');
run('AI.onStatus(()=>{})');
(async()=>{
 const start=Date.now();
 const iss=await run('Game.runTurn("w")');
 assert.equal(run('G.date'),'2022-03-03');assert.equal(run('G.issues.length'),1);assert(iss.head);assert(iss.events?.length);
 console.log('Ollama live full turn passed',JSON.stringify({seconds:(Date.now()-start)/1000,headline:iss.head,events:iss.events.length,log:run('AI.log()')}));
})().catch(e=>{console.error(e);console.log('AI log',run('AI.log()'));process.exitCode=1;});
