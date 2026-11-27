// Native Ollama transport. Only loopback servers and installed, non-cloud models.
const Ollama=(()=>{
  function validate(o){
    const u=new URL(o.ollamaUrl||'http://127.0.0.1:11434');
    if(!['http:','https:'].includes(u.protocol)||!['localhost','127.0.0.1','[::1]'].includes(u.hostname)||u.username||u.password||u.search||u.hash||!['','/'].includes(u.pathname))throw Error('Ollama: укажите локальный адрес без /api или /v1, например http://127.0.0.1:11434.');
    const n=(v,d,min,max,label)=>{v=v==null?d:Number(v);if(!Number.isInteger(v)||v<min||v>max)throw Error(label+': допустимо целое число от '+min+' до '+max+'.');return v;};
    const models=a=>{if(!Array.isArray(a)||!a.length||a.some(m=>typeof m!=='string'||!m.trim()||/cloud/i.test(m)))throw Error('Ollama: выберите установленную локальную модель, не cloud.');return [...new Set(a.map(m=>m.trim()))];};
    return {...o,ollamaUrl:u.origin,ollamaCtx:n(o.ollamaCtx,32768,2048,131072,'Контекст'),ollamaTimeout:n(o.ollamaTimeout,600,30,3600,'Ожидание'),ollamaSmart:models(o.ollamaSmart||['qwen2.5:3b']),ollamaLite:models(o.ollamaLite||['qwen2.5:3b'])};
  }
  async function request(base,path,body,timeout){
    const ctl=new AbortController(),tm=setTimeout(()=>ctl.abort(),timeout);
    try{
      const r=await fetch(base+path,{method:body?'POST':'GET',signal:ctl.signal,redirect:'error',headers:body?{'Content-Type':'application/json'}:{},...(body?{body:JSON.stringify(body)}:{})});
      const limit=8*1024*1024;let t='';
      if(r.body?.getReader){const reader=r.body.getReader(),decoder=new TextDecoder();let size=0;
        try{for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>limit){await reader.cancel();throw Error('Ollama: ответ превышает безопасный размер. Результат не применён.');}t+=decoder.decode(value,{stream:true});}t+=decoder.decode();}finally{reader.releaseLock();}
      }else{t=await r.text();if(t.length>limit)throw Error('Ollama: ответ превышает безопасный размер.');}
      let j;try{j=JSON.parse(t);}catch(_){
        // Streaming avoids the HTTP header timeout during slow local prefill.
        // Only a complete final response is allowed through to the game.
        try{const rows=t.trim().split('\n').map(s=>JSON.parse(s));j=rows.at(-1);j={...j,error:rows.find(x=>x.error)?.error,message:{content:rows.map(x=>x.message?.content||'').join('')}};}catch(_){throw Error('Ollama: сервер вернул не JSON. Проверьте адрес.');}
      }
      if(!r.ok)throw Error(r.status===404?'Ollama: модель не найдена. Установите её командой ollama pull <имя модели>.':r.status===403?'Ollama: доступ запрещён. Проверьте OLLAMA_ORIGINS (см. docs/OLLAMA.md).':'Ollama: ошибка '+r.status+': '+String(j.error||t).slice(0,300));
      if(j.error)throw Error('Ollama: '+j.error);
      return j;
    }catch(e){if(e.name==='AbortError')throw Error('Ollama не ответил за '+Math.round(timeout/1000)+' с. Увеличьте ожидание или выберите меньшую модель.');if(e.name==='TypeError')throw Error('Нет связи с Ollama. Запустите Ollama и проверьте адрес и разрешённый источник (docs/OLLAMA.md).');throw e;}finally{clearTimeout(tm);}
  }
  async function list(url){const c=validate({ollamaUrl:url});const j=await request(c.ollamaUrl,'/api/tags',null,10000);if(!Array.isArray(j.models))throw Error('Ollama: неверный список моделей.');return j.models.filter(m=>!m.remote_host&&!m.remote_model&&!/cloud/i.test(m.name||'')).map(m=>m.name).filter(Boolean);}
  async function call(c,model,o){
    c=validate(c);
    // Let the model's tokenizer enforce context, never a UTF-8 byte estimate.
    // Require a server known to support both no-truncation and no-shift guards.
    const messages=[{role:'system',content:(o.system||'')+(o.json?'\nОтветьте только JSON-объектом без пояснений.':'')},{role:'user',content:o.prompt||''}];
    // Cloud callers reserve up to 32768 output tokens. Local 3B models use
    // an explicit 8192-token ceiling; length-limited answers are rejected below.
    const output=Math.min(o.max,8192);
    const names=await list(c.ollamaUrl);if(!names.includes(model))throw Error('Ollama: локальная модель '+model+' не установлена. Выполните ollama pull '+model+'.');
    const version=await request(c.ollamaUrl,'/api/version',null,10000);
    const v=String(version.version||'').match(/^(\d+)\.(\d+)\.(\d+)/);
    if(!v||(+v[1]===0&&(+v[2]<40||(+v[2]===40&&+v[3]<16))))throw Error('Ollama: обновите сервер до 0.40.16 или новее: требуется защита от усечения контекста.');
    const j=await request(c.ollamaUrl,'/api/chat',{model,messages,stream:true,think:false,truncate:false,shift:false,keep_alive:'10m',...(o.json?{format:'json'}:{}),options:{temperature:o.temp,num_ctx:c.ollamaCtx,num_predict:output}},c.ollamaTimeout*1000);
    if(j.done!==true||j.done_reason==='length')throw Error('Ollama: ответ не завершён — модель исчерпала контекст или лимит ответа. Ход не применён. Выберите облачного провайдера вручную или другую модель с достаточным контекстом.');
    const text=j.message&&j.message.content;if(typeof text!=='string'||!text.trim())throw Error('Ollama: пустой ответ модели.');
    return {text,fr:j.done_reason||'stop',inT:j.prompt_eval_count||0,outT:j.eval_count||0};
  }
  return {validate,list,call};
})();
