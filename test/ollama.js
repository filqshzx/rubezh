const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const source=['ollama.js','ai.js'].map(f=>fs.readFileSync(path.join(__dirname,'../src',f),'utf8')).join('\n');
function harness(replies=[],cfg={}){
 const store={pax_ai:JSON.stringify({prov:'ollama',ollamaCtx:32768,...cfg})},calls=[];
 const ctx=vm.createContext({URL,TextEncoder,AbortController,setTimeout,clearTimeout,setInterval,clearInterval,console,window:{},localStorage:{getItem:k=>store[k]||null,setItem:(k,v)=>store[k]=v},fetch:async(url,o)=>{
  calls.push({url,...o,body:o.body&&JSON.parse(o.body)});const r=replies.shift();if(r instanceof Error)throw r;
  const j=r||(/version$/.test(url)?{version:'0.40.16'}:/tags$/.test(url)?{models:[{name:'qwen2.5:3b'}]}:{done:true,done_reason:'stop',message:{content:'{"reply":"ok"}'},prompt_eval_count:10,eval_count:5});
  return {ok:!j.status,status:j.status||200,text:async()=>JSON.stringify(j)};
 }});vm.runInContext(source+';globalThis.ai=AI;',ctx);return {ai:ctx.ai,ctx,calls,store};
}
const ask=(ai,extra={})=>ai.call('smart',{system:'Правила',prompt:'Приказ',...extra});
(async()=>{
 const h=harness();assert.equal(h.ai.hasKey(),true);assert.equal((await ask(h.ai)).data.reply,'ok');
 assert.equal(h.calls[0].url,'http://127.0.0.1:11434/api/tags');const req=h.calls[2];assert.equal(req.url,'http://127.0.0.1:11434/api/chat');assert.equal(req.body.format,'json');assert.equal(req.body.stream,true);assert.equal(req.body.truncate,false);assert.equal(req.body.shift,false);assert.equal(req.body.options.num_ctx,32768);assert.equal(req.body.options.num_predict,8192);assert.equal(req.body.think,false);assert.equal(req.headers.Authorization,undefined);assert.match(req.body.messages[0].content,/JSON/);
 assert.equal(h.ai.stats().pname,'Ollama (локально)');assert.equal(h.ai.stats().per[0].used,1);assert.equal(JSON.parse(h.store.pax_use).n['ollama:qwen2.5:3b'],1);
 assert.equal((await ask(h.ai,{json:false})).text,'{"reply":"ok"}');assert.equal(h.calls[5].body.format,undefined);
 const turn=harness();await ask(turn.ai,{max:32768});assert.equal(turn.calls[2].body.options.num_predict,8192);
 for(const content of ['{"reply":"ok",}','prefix {"reply":"ok"}','[]','null']){const invalid=harness([null,null,{done:true,message:{content}}]);await assert.rejects(()=>ask(invalid.ai),/JSON/);}
 const tags=harness([{models:[{name:'small:latest'},{name:'bad:cloud'},{name:'remote',remote_host:'https://ollama.com'}]}]);assert.deepEqual(Array.from(await tags.ai.listOllama()),['small:latest']);
 const empty=harness([{models:[]}]);await assert.rejects(()=>ask(empty.ai),/не установлена/);assert.equal(empty.calls.length,1);
 const down=harness([new TypeError('refused')]);await assert.rejects(()=>ask(down.ai),/Нет связи/);assert.ok(down.calls.every(x=>x.url.startsWith('http://127.0.0.1:11434/')));
 const cut=harness([null,null,{done:true,done_reason:'length',message:{content:'{"reply":"partial"}'}}]);await assert.rejects(()=>ask(cut.ai),/ответ не завершён/);
 const bad=harness([null,null,{done:true,message:{content:'broken'}}]);await assert.rejects(()=>ask(bad.ai));
 const blank=harness([null,null,{done:true,message:{content:''}}]);await assert.rejects(()=>ask(blank.ai),/пустой/);
 const short=harness([null,null,{status:400,error:'request (10030 tokens) exceeds the available context size (2048 tokens)'}],{ollamaCtx:2048});await assert.rejects(()=>ask(short.ai),/exceeds/);assert.equal(short.calls.length,3);
 const long=harness();const russian='я'.repeat(20000);await ask(long.ai,{prompt:russian});assert.equal(long.calls[2].body.messages[1].content,russian);
 const old=harness([null,{version:'0.39.0'}]);await assert.rejects(()=>ask(old.ai),/обновите сервер/);assert.equal(old.calls.length,2);
 for(const url of ['http://evil.example','http://127.0.0.1:11434/v1','file:///test','http://user:pass@localhost','http://localhost/?x=1'])assert.throws(()=>h.ai.validateOllama({ollamaUrl:url}));
 assert.throws(()=>h.ai.validateOllama({ollamaTimeout:0}));assert.throws(()=>h.ai.validateOllama({ollamaSmart:[]}));assert.throws(()=>h.ai.validateOllama({ollamaLite:['foo:cloud']}));
 const fallback=harness([{models:[{name:'b'}]}, {models:[{name:'b'}]}],{ollamaSmart:['a'],ollamaLite:['b']});assert.equal((await ask(fallback.ai)).model,'b');
 const fail=harness([{status:500,error:'out of memory'}]);await assert.rejects(()=>ask(fail.ai),/out of memory/);
 // Existing cloud configuration and active provider remain intact when local fields are saved.
 h.ai.set({prov:'gemini',key:'test-key'});h.ai.set({ollamaUrl:'http://localhost:11434'});assert.equal(h.ai.cfg().prov,'gemini');assert.equal(h.ai.cfg().key,'test-key');
 console.log('Ollama: transport, JSON, discovery, local-only routing, context guard, failures and settings passed');
})().catch(e=>{console.error(e);process.exitCode=1;});
