const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const source=fs.readFileSync(require('node:path').join(__dirname,'../src/ai.js'),'utf8');
function harness({dead={},responses=[]}={}){
  const day=new Date().toLocaleDateString('en-CA',{timeZone:'America/Los_Angeles'});
  const store={pax_ai:JSON.stringify({prov:'cpa',cpaSmart:['a'],cpaLite:['b']}),pax_use:JSON.stringify({day,n:{'cpa:a':7},dead,tok:42})};
  const calls=[];
  const ctx=vm.createContext({window:{},localStorage:{getItem:k=>store[k]||null,setItem:(k,v)=>store[k]=v},AbortController,setTimeout,clearTimeout,setInterval,clearInterval,console,
    fetch:async(url,options)=>{
      calls.push(JSON.parse(options.body).model);
      const r=responses.shift()||{status:200};
      const body=r.status===200?{choices:[{message:{content:'{"reply":"ok"}'},finish_reason:'stop'}],usage:{total_tokens:2}}:{error:{message:r.error},model:'a'};
      return {ok:r.status===200,status:r.status,text:async()=>JSON.stringify(body)};
    }});
  vm.runInContext(source+';globalThis.ai=AI',ctx);
  return {ai:ctx.ai,calls,store,ctx};
}
const request=ai=>ai.call('smart',{system:'test',prompt:'test'});
(async()=>{
  const legacy=harness({dead:{'cpa:a':1,'cpa:b':1}});
  assert.equal(legacy.ai.stats().per[0].dead,false);
  assert.equal((await request(legacy.ai)).data.reply,'ok');
  assert.deepEqual(legacy.calls,['a']);
  assert.equal(JSON.parse(legacy.store.pax_use).n['cpa:a'],8);

  // 2.0 beta 12: a refused region is retried twice (the VPN route comes and goes).
  const flaky=harness({responses:[{status:400,error:'User location is not supported for the API use.'}]});
  flaky.ctx.window.AI_REGION_PAUSE=[0,0];
  assert.equal((await request(flaky.ai)).data.reply,'ok');
  assert.deepEqual(flaky.calls,['a','a']);
  const region=harness({responses:[1,2,3].map(()=>({status:400,error:'User location is not supported for the API use.'}))});
  region.ctx.window.AI_REGION_PAUSE=[0,0];
  await assert.rejects(()=>request(region.ai),/регион подключения/);
  assert.deepEqual(region.calls,['a','a','a']);
  assert.equal(Object.keys(JSON.parse(region.store.pax_use).dead).length,0);
  assert.equal((await request(region.ai)).data.reply,'ok');

  const quota=harness({responses:[{status:429,error:'quota exhausted'},{status:429,error:'No capacity available'}]});
  await assert.rejects(()=>request(quota.ai),/429/);
  assert.deepEqual(quota.calls,['a','b']);
  assert.equal((await request(quota.ai)).model,'a');
  assert.deepEqual(quota.calls,['a','b','a']);

  const missing=harness({responses:[{status:404,error:'model not found'}]});
  assert.equal((await request(missing.ai)).model,'b');
  assert.equal((await request(missing.ai)).model,'a');
  // 2.0 beta 20: a busy main model is waited for and asked again before the reserve.
  const busy=harness({responses:[{status:503,error:'overloaded'},{status:503,error:'overloaded'},{status:500,error:'internal'}]});
  busy.ctx.window.AI_RETRY_PAUSE=[0,0,0];
  assert.equal((await request(busy.ai)).model,'a');
  assert.deepEqual(busy.calls,['a','a','a','a']);
  const down=harness({responses:[1,2,3,4].map(()=>({status:503,error:'overloaded'}))});
  down.ctx.window.AI_RETRY_PAUSE=[0,0,0];
  assert.equal((await request(down.ai)).model,'b');
  assert.deepEqual(down.calls,['a','a','a','a','b']);
  console.log('AI recovery: legacy blocks, region errors, capacity recovery and fallback passed');
})().catch(e=>{console.error(e);process.exitCode=1;});
