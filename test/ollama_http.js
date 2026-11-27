// Real loopback HTTP transport check; scripted server, not model quality.
const assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
(async()=>{
 const requests=[];let mode='ok';
 const server=http.createServer(async(req,res)=>{
  let raw='';for await(const chunk of req)raw+=chunk;
  requests.push({url:req.url,body:raw&&JSON.parse(raw),auth:req.headers.authorization});
  res.setHeader('Content-Type','application/json');
  if(req.url==='/api/tags')return res.end(JSON.stringify({models:[{name:'qwen2.5:3b'}]}));
  if(req.url==='/api/version')return res.end(JSON.stringify({version:'0.40.16'}));
  if(mode==='bad'){res.statusCode=500;return res.end(JSON.stringify({error:'out of memory'}));}
  if(mode==='embedded')return res.end('{"message":{"content":"{}"}}\n{"error":"generation failed"}\n{"done":true}\n');
  if(mode==='large')return res.end('x'.repeat(8*1024*1024+1));
  if(mode==='partial')return res.end(JSON.stringify({done:false,message:{content:'{"reply":'}})+'\n');
  res.end(JSON.stringify({done:false,message:{content:'{"reply":'}})+'\n'+JSON.stringify({done:true,done_reason:'stop',message:{content:'"Локальный ответ"}'},prompt_eval_count:17,eval_count:4})+'\n');
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 try{
  const store={};const ctx=vm.createContext({URL,TextEncoder,TextDecoder,AbortController,setTimeout,clearTimeout,setInterval,clearInterval,fetch,console,window:{},localStorage:{getItem:k=>store[k]||null,setItem:(k,v)=>store[k]=v}});
  vm.runInContext(['ollama.js','ai.js'].map(f=>fs.readFileSync(path.join(__dirname,'../src',f),'utf8')).join('\n')+';globalThis.ai=AI;',ctx);
  ctx.ai.set({prov:'ollama',ollamaUrl:'http://127.0.0.1:'+server.address().port});
  assert.deepEqual(Array.from(await ctx.ai.listOllama(ctx.ai.cfg().ollamaUrl)),['qwen2.5:3b']);
  assert.equal((await ctx.ai.call('lite',{system:'Правила',prompt:'Привет'})).data.reply,'Локальный ответ');
  assert.equal(requests[3].url,'/api/chat');assert.equal(requests[3].body.stream,true);assert.equal(requests[3].body.truncate,false);assert.equal(requests[3].body.shift,false);assert.equal(requests[3].auth,undefined);
  mode='embedded';await assert.rejects(()=>ctx.ai.call('smart',{system:'Правила',prompt:'Привет'}),/generation failed/);
  mode='large';await assert.rejects(()=>ctx.ai.call('smart',{system:'Правила',prompt:'Привет'}),/безопасный размер/);
  mode='partial';await assert.rejects(()=>ctx.ai.call('smart',{system:'Правила',prompt:'Привет'}),/ответ не завершён/);
  mode='bad';await assert.rejects(()=>ctx.ai.call('smart',{system:'Правила',prompt:'Привет'}),/out of memory/);
  console.log('Ollama HTTP: discovery, real fetch, structured reply and server errors passed');
 }finally{await new Promise(resolve=>server.close(resolve));}
})().catch(e=>{console.error(e);process.exitCode=1;});
