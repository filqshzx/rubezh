const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const source=fs.readFileSync(require('node:path').join(__dirname,'../src/ai.js'),'utf8');
function harness({dead={},responses=[],saved={},native=false}={}){
  const day=new Date().toLocaleDateString('en-CA',{timeZone:'America/Los_Angeles'});
  const store={pax_ai:JSON.stringify({prov:'cpa',cpaSmart:['a'],cpaLite:['b'],...saved}),pax_use:JSON.stringify({day,n:{'cpa:a':7},dead,tok:42})};
  const calls=[],requests=[];
  const respond=async body=>{
    calls.push(body.model);
    const r=responses.shift()||{status:200},status=r.status??200;
    if(r.abort){const e=new Error('aborted');e.name='AbortError';throw e;}
    if(r.network)throw new TypeError('network');
    const out=r.body??(status===200?{choices:[{message:{content:r.content??'{"reply":"ok"}'},finish_reason:'stop'}],usage:{total_tokens:2}}:{error:{message:r.error},model:'a'});
    return {ok:status===200,status,text:async()=>typeof out==='string'?out:JSON.stringify(out)};
  };
  const win=native?{get:k=>store[k]||null,set:(k,v)=>store[k]=v,del:k=>delete store[k],cf:{chat:async payload=>{requests.push({payload,native:true});const r=await respond(payload.body);return {status:r.status,text:await r.text()};}}}:{};
  const ctx=vm.createContext({window:native?{NATIVE:win}:{},localStorage:{getItem:k=>store[k]||null,setItem:(k,v)=>store[k]=v},AbortController,setTimeout,clearTimeout,setInterval,clearInterval,console,
    fetch:async(url,options)=>{const body=JSON.parse(options.body);requests.push({url,options,body,native:false});return respond(body);}});
  vm.runInContext(source+';globalThis.ai=AI',ctx);
  return {ai:ctx.ai,calls,requests,store,ctx};
}
const request=ai=>ai.call('smart',{system:'test',prompt:'test'});
(async()=>{
  const CF_A='a'.repeat(32),CF_M='@cf/google/gemma-4-26b-a4b-it',CF_G='@cf/openai/gpt-oss-20b',CF_OLD='@cf/qwen/qwen3-30b-a3b-fp8',CF_QWEN='@cf/qwen/qwen3.8-27b';
  const cfSaved={prov:'cf',cfAccount:CF_A,cfKey:'secret',cfSmart:[CF_M,CF_G],cfLite:[CF_G,CF_M],thChainV:3};
  const legacyCF=harness({saved:{prov:'cf',cfAccount:CF_A,cfKey:'secret',cfSmart:[CF_OLD,CF_G],cfLite:[CF_G,CF_OLD]}});
  assert.deepEqual(Array.from(legacyCF.ai.chains().smart),[CF_M,CF_G]);
  assert.deepEqual(Array.from(legacyCF.ai.chains().lite),[CF_G,CF_M]);
  const migratedCF=JSON.parse(legacyCF.store.pax_ai);
  assert.equal(migratedCF.cfAccount,CF_A);assert.equal(migratedCF.cfKey,'secret');assert(!JSON.stringify(migratedCF).includes(CF_OLD));
  assert(legacyCF.ai.cfModels().includes(CF_QWEN));assert(!legacyCF.ai.cfModels().includes(CF_OLD));
  legacyCF.ai.set({cfSmart:[CF_OLD,CF_QWEN],cfLite:[CF_OLD]});
  assert.deepEqual(Array.from(legacyCF.ai.chains().smart),[CF_M,CF_QWEN]);assert.deepEqual(Array.from(legacyCF.ai.chains().lite),[CF_M]);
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
  const contract=harness({responses:[{content:'{"actions":[]}'},{content:'{"reply":"ok"}'}]});
  const checked=await contract.ai.call('smart',{system:'test',prompt:'test',validate:data=>{if(!data.reply)throw Error('story отсутствует');}});
  assert.equal(checked.model,'b');assert.equal(checked.data.reply,'ok');assert.deepEqual(contract.calls,['a','b']);
  assert.equal(JSON.parse(contract.store.pax_log).some(l=>l.contract===1),true);
  assert.equal((await request(contract.ai)).model,'a');

  const legacyTH=harness({saved:{prov:'th',thKey:'test',thSmart:['deepseek-v4-flash:free','deepseek-v4.1-flash:free','mimo-v2.5:free','mimo-v2.6-flash:free'],thLite:['deepseek-v4-flash:free','mimo-v2.6-flash:free']}});
  assert.deepEqual(Array.from(legacyTH.ai.chains().smart.slice(0,3)),['deepseek-v4.1-flash:free','mimo-v2.6-flash:free','mimo-v2.5:free']);
  assert(!legacyTH.ai.chains().smart.includes('deepseek-v4-flash:free'));
  assert(!legacyTH.ai.chains().smart.includes('claude-haiku-5.5:free'));
  assert.equal(JSON.parse(legacyTH.store.pax_ai).thChainV,3);
  legacyTH.ai.set({thSmart:['deepseek-v4-flash:free','claude-haiku-5.5:free','custom:free'],thLite:['deepseek-v4-flash:free']});
  assert.deepEqual(Array.from(legacyTH.ai.chains().smart),['custom:free']);
  assert.deepEqual(Array.from(legacyTH.ai.chains().lite),['deepseek-v4.1-flash:free','mimo-v2.6-flash:free','mimo-v2.5:free']);

  const thBusy=harness({saved:{prov:'th',thKey:'test',thSmart:['a','b'],thLite:[],thChainV:3,mainTries:4},responses:[{status:503,error:'overloaded'},{content:'{"reply":"ok"}'}]});
  assert.equal((await request(thBusy.ai)).model,'b');assert.deepEqual(thBusy.calls,['a','b']);
  const thTimeout=harness({saved:{prov:'th',thKey:'test',thSmart:['a','b'],thLite:[],thChainV:3},responses:[{abort:true},{content:'{"reply":"ok"}'}]});
  assert.equal((await request(thTimeout.ai)).model,'b');assert.deepEqual(thTimeout.calls,['a','b']);
  const cf=harness({saved:cfSaved});
  assert.equal(cf.ai.hasKey(),true);assert.equal(cf.ai.stats().pname,'Cloudflare Workers AI');
  assert.equal((await request(cf.ai)).model,CF_M);
  assert.equal(cf.requests[0].url,'https://api.cloudflare.com/client/v4/accounts/'+CF_A+'/ai/v1/chat/completions');
  assert.equal(cf.requests[0].options.headers.Authorization,'Bearer secret');
  assert.deepEqual(cf.requests[0].body.options,{rejectIfBusy:true});
  assert.equal(cf.requests[0].body.response_format.type,'json_object');
  assert.equal(cf.requests[0].body.max_completion_tokens,8192);assert.equal('max_tokens' in cf.requests[0].body,false);
  assert.equal(cf.requests[0].body.chat_template_kwargs.enable_thinking,false);
  assert.equal('reasoning_effort' in cf.requests[0].body,false);
  assert.equal(cf.ai.stats().per[0].used,1);

  const cfNative=harness({saved:cfSaved,native:true});
  assert.equal((await request(cfNative.ai)).model,CF_M);
  assert.equal(cfNative.requests[0].native,true);assert.equal(cfNative.requests[0].payload.account,CF_A);
  assert.equal(cfNative.requests[0].payload.key,'secret');assert.equal(cfNative.requests[0].payload.body.model,CF_M);
  assert.equal(cfNative.requests[0].payload.body.max_completion_tokens,8192);assert.equal(cfNative.requests[0].payload.body.chat_template_kwargs.enable_thinking,false);

  const cfRF=harness({saved:cfSaved,responses:[{status:400,body:{success:false,errors:[{code:3003,message:'response_format is not supported'}]}},{content:'{"reply":"ok"}'}]});
  assert.equal((await request(cfRF.ai)).model,CF_M);assert.deepEqual(cfRF.calls,[CF_M,CF_M]);
  assert.equal('response_format' in cfRF.requests[1].body,false);
  const cfMax=harness({saved:cfSaved,responses:[{status:400,body:{success:false,errors:[{code:3003,message:'max_tokens is too large'}]}},{content:'{"reply":"ok"}'}]});
  assert.equal((await cfMax.ai.call('smart',{system:'test',prompt:'test',max:32768})).model,CF_M);
  assert.equal(cfMax.requests[1].body.max_completion_tokens,8192);assert.equal('max_tokens' in cfMax.requests[1].body,false);

  const cfEnvelope=harness({saved:cfSaved,responses:[{body:{success:true,usage:{total_tokens:2}}},{content:'{"reply":"ok"}'}]});
  assert.equal((await request(cfEnvelope.ai)).model,CF_G);assert.deepEqual(cfEnvelope.calls,[CF_M,CF_G]);
  const cfTextChoice=harness({saved:cfSaved,responses:[{body:{choices:[{text:'{"reply":"ok"}',finish_reason:'stop'}]}}]});
  assert.equal((await request(cfTextChoice.ai)).data.reply,'ok');
  const cfTruncated=harness({saved:cfSaved,responses:[{content:'{"reply":"ok","story":{"events":[',finish_reason:'length'}]});
  const repaired=await request(cfTruncated.ai);assert.equal(repaired.data.reply,'ok');assert.equal(repaired.data._repaired,1);

  const cfJSON=harness({saved:cfSaved,responses:[{content:'not json'},{content:'{"reply":"ok"}'}]});
  assert.equal((await request(cfJSON.ai)).model,CF_G);assert.deepEqual(cfJSON.calls,[CF_M,CF_G]);
  const cfContract=harness({saved:cfSaved,responses:[{content:'{"actions":[]}'},{content:'{"reply":"ok"}'}]});
  const cfChecked=await cfContract.ai.call('smart',{system:'test',prompt:'test',validate:data=>{if(!data.reply)throw Error('story отсутствует');}});
  assert.equal(cfChecked.model,CF_G);assert.equal(cfChecked.data.reply,'ok');

  const turnResponse=count=>({v:1,to:'2022-03-03',actions:[],story:{events:Array.from({length:count},(_,i)=>({date:'2022-03-01',title:`Событие ${i+1}`,text:'Содержательная сцена.',tags:['RUS'],orders:[i+1]})),results:Array.from({length:count},(_,i)=>({n:i+1,ok:'успех',text:'Содержательный итог.'}))}});
  const cfIncomplete=harness({saved:cfSaved,responses:[{content:JSON.stringify(turnResponse(1)).slice(0,-1),finish_reason:'length'},{content:JSON.stringify(turnResponse(7))}]});
  let validations=0;
  const cfComplete=await cfIncomplete.ai.call('smart',{system:'test',prompt:'test',validate:data=>{validations++;const story=data.story||{},linked=(story.events||[]).filter(e=>Array.isArray(e.orders)&&e.orders.length),results=new Set((story.results||[]).map(r=>r.n));if(linked.length<7||results.size!==7)throw Error('неполный игровой ход');}});
  assert.equal(cfComplete.model,CF_G);assert.equal(cfComplete.data.story.events.length,7);assert.equal(cfComplete.data._repaired,undefined);
  assert.equal(validations,2);assert.deepEqual(cfIncomplete.calls,[CF_M,CF_G]);
  assert(JSON.parse(cfIncomplete.store.pax_log).some(l=>l.contract===1&&/неполный игровой ход/.test(l.err)));
  const cfBothIncomplete=harness({saved:cfSaved,responses:[{content:JSON.stringify(turnResponse(1))},{content:JSON.stringify(turnResponse(2))}]});
  await assert.rejects(()=>cfBothIncomplete.ai.call('smart',{system:'test',prompt:'test',validate:data=>{const story=data.story||{};if((story.events||[]).length<7||(story.results||[]).length<7)throw Error('неполный игровой ход');}}),/неполный игровой ход/);
  assert.deepEqual(cfBothIncomplete.calls,[CF_M,CF_G]);

  const cf401=harness({saved:cfSaved,responses:[{status:401,error:'invalid token'}]});
  await assert.rejects(()=>request(cf401.ai),/API‑токен/);assert.deepEqual(cf401.calls,[CF_M]);
  const cfPaid=harness({saved:cfSaved,responses:[{status:403,body:{success:false,errors:[{code:5035,message:'This model requires a Workers Paid plan'}]}},{content:'{"reply":"ok"}'}]});
  assert.equal((await request(cfPaid.ai)).model,CF_G);assert.deepEqual(cfPaid.calls,[CF_M,CF_G]);
  const cfBlocked=harness({saved:cfSaved,responses:[{status:403,body:{success:false,errors:[{code:3023,message:'Service unavailable for account'}]}}]});
  await assert.rejects(()=>request(cfBlocked.ai),/доступ запрещён/);assert.deepEqual(cfBlocked.calls,[CF_M]);
  const cf404=harness({saved:cfSaved,responses:[{status:404,error:'model not found'},{content:'{"reply":"ok"}'}]});
  assert.equal((await request(cf404.ai)).model,CF_G);assert.equal(cf404.ai.stats().per[0].dead,true);
  const cf410=harness({saved:cfSaved,responses:[{status:410,body:{success:false,errors:[{code:5028,message:'model deprecated'}]}},{content:'{"reply":"ok"}'}]});
  assert.equal((await request(cf410.ai)).model,CF_G);assert.deepEqual(cf410.calls,[CF_M,CF_G]);assert.equal(cf410.ai.stats().per[0].dead,true);
  const cfQuota=harness({saved:cfSaved,responses:[{status:429,body:{success:false,errors:[{code:3036,message:'You have used up your daily free allocation of 10,000 neurons.'}]}}]});
  await assert.rejects(()=>request(cfQuota.ai),/10 000 Neurons/);assert.deepEqual(cfQuota.calls,[CF_M]);
  const cfBusy=harness({saved:cfSaved,responses:[{status:429,body:{success:false,errors:[{code:3040,message:'Capacity temporarily exceeded, please try again.'}]}},{content:'{"reply":"ok"}'}]});
  assert.equal((await request(cfBusy.ai)).model,CF_G);assert.deepEqual(cfBusy.calls,[CF_M,CF_G]);
  const cf503=harness({saved:cfSaved,responses:[{status:503,error:'overloaded'},{content:'{"reply":"ok"}'}]});
  assert.equal((await request(cf503.ai)).model,CF_G);assert.deepEqual(cf503.calls,[CF_M,CF_G]);
  const cfTimeout=harness({saved:cfSaved,responses:[{abort:true},{content:'{"reply":"ok"}'}]});
  assert.equal((await request(cfTimeout.ai)).model,CF_G);assert.deepEqual(cfTimeout.calls,[CF_M,CF_G]);
  const cfNetwork=harness({saved:cfSaved,responses:[{network:true}]});
  await assert.rejects(()=>request(cfNetwork.ai),/Нет связи с Cloudflare/);assert.deepEqual(cfNetwork.calls,[CF_M]);
  const cfMissing=harness({saved:{...cfSaved,cfKey:''}});
  assert.equal(cfMissing.ai.hasKey(),false);await assert.rejects(()=>request(cfMissing.ai),/укажите Account ID/);assert.deepEqual(cfMissing.calls,[]);
  assert.throws(()=>cf.ai.validateCloudflare({cfAccount:'bad',cfKey:'secret',cfSmart:[CF_M],cfLite:[CF_G]}),/Account ID/);

  const cfTest=harness({saved:cfSaved,responses:[{content:'OK'}]});
  assert.equal(await cfTest.ai.testCloudflare(CF_A,'secret',CF_M),'OK');
  assert.equal(cfTest.requests[0].body.max_completion_tokens,256);assert.equal('max_tokens' in cfTest.requests[0].body,false);
  assert.deepEqual(cfTest.requests[0].body.chat_template_kwargs,{enable_thinking:false});
  assert.equal('response_format' in cfTest.requests[0].body,false);
  const cfTestNative=harness({saved:cfSaved,native:true,responses:[{content:'OK'}]});
  assert.equal(await cfTestNative.ai.testCloudflare(CF_A,'secret',CF_M),'OK');
  assert.equal(cfTestNative.requests[0].payload.body.chat_template_kwargs.enable_thinking,false);
 assert.equal(cfTestNative.requests[0].payload.body.max_completion_tokens,256);assert.equal('max_tokens' in cfTestNative.requests[0].payload.body,false);

  const helper=require('../electron/cloudflare'),originalFetch=global.fetch,helperCalls=[];
  global.fetch=async(url,options)=>{helperCalls.push({url,options});return {status:200,text:async()=>'{"ok":true}'};};
  try{
    assert.deepEqual(await helper.chat({account:CF_A,key:'secret',body:{model:CF_M,messages:[]},timeout:1000}),{status:200,text:'{"ok":true}'});
    assert.equal(helperCalls[0].url,'https://api.cloudflare.com/client/v4/accounts/'+CF_A+'/ai/v1/chat/completions');
    assert.equal(helperCalls[0].options.headers.Authorization,'Bearer secret');
    await assert.rejects(()=>helper.chat({account:'bad',key:'secret',body:{model:CF_M}}),/Account ID/);
    await assert.rejects(()=>helper.chat({account:CF_A,key:'',body:{model:CF_M}}),/API‑токен/);
    assert.equal(helperCalls.length,1);
  }finally{global.fetch=originalFetch;}

  console.log('AI recovery: legacy blocks, region errors, capacity recovery, contract fallback, TokenHarbor migration and Cloudflare requests/errors/IPC passed');
})().catch(e=>{console.error(e);process.exitCode=1;});
