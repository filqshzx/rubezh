// Read-only local diagnostics: no settings or saves are written.
const fs=require('node:fs');
const {run}=require('../test/harness')();
(async()=>{
 const base='http://127.0.0.1:11434';
 const post=async(path,body)=>{const r=await fetch(base+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});return {status:r.status,data:await r.json()};};
 console.log('version',await (await fetch(base+'/api/version')).json());
 const show=await post('/api/show',{model:'qwen2.5:3b'});console.log('model',JSON.stringify({details:show.data.details,context:show.data.model_info?.['qwen2.context_length']}));
 const k=run('JUMPS[0].k'),p=run('Game.turnPrompt('+JSON.stringify(k)+',null,{stage:"plan"})');
 console.log('prompt sizes',JSON.stringify({k,system:p.sys.length,user:p.p.length,bytes:Buffer.byteLength(p.sys+p.p)}));
 const messages=[{role:'system',content:p.sys+'\nОтветьте только JSON-объектом без пояснений.'},{role:'user',content:p.p}];
 const debug=await post('/api/chat',{model:'qwen2.5:3b',messages,stream:false,think:false,truncate:false,shift:false,_debug_render_only:true,options:{num_ctx:32768,num_predict:1}});
 console.log('debug',JSON.stringify({status:debug.status,keys:Object.keys(debug.data),debug_info:debug.data._debug_info&&Object.fromEntries(Object.entries(debug.data._debug_info).map(([k,v])=>[k,typeof v==='string'?{chars:v.length}:v])), error:debug.data.error,prompt_eval_count:debug.data.prompt_eval_count,render_length:debug.data.prompt?.length,...Object.fromEntries(Object.entries(debug.data).filter(([k,v])=>typeof v==='number'))}));
})().catch(e=>{console.error(e);process.exitCode=1;});
