// хранилище: в .exe — файлы на диске (window.NATIVE), в браузере — localStorage
const KV=window.NATIVE?{getItem:k=>window.NATIVE.get(k),setItem:(k,v)=>window.NATIVE.set(k,v),removeItem:k=>window.NATIVE.del(k)}:localStorage;
// ===== ИИ: облачные и локальные провайдеры =====
const AI=(()=>{
  const BASE='https://generativelanguage.googleapis.com/v1beta';
  const TH='https://tokenharbor.ai/v1';
  const CF_FREE=['@cf/google/gemma-4-26b-a4b-it','@cf/openai/gpt-oss-20b','@cf/openai/gpt-oss-120b','@cf/qwen/qwen3.8-27b','@cf/meta/llama-3.3-70b-instruct-fp8-fast'];
  const CF_SMART=[CF_FREE[0],CF_FREE[1]],CF_LITE=[CF_FREE[1],CF_FREE[0]];
  const CF_NAMES={'@cf/google/gemma-4-26b-a4b-it':'Gemma 4 26B','@cf/openai/gpt-oss-20b':'GPT‑OSS 20B','@cf/openai/gpt-oss-120b':'GPT‑OSS 120B','@cf/qwen/qwen3.8-27b':'Qwen 3.8 27B','@cf/meta/llama-3.3-70b-instruct-fp8-fast':'Llama 3.3 70B'};
  const CF_REPLACEMENTS={'@cf/qwen/qwen3-30b-a3b-fp8':'@cf/google/gemma-4-26b-a4b-it'};
  const TH_SMART=['deepseek-v4.1-flash:free','mimo-v2.6-flash:free','mimo-v2.5:free'],TH_LITE=[...TH_SMART],TH_SKIP=new Set(['deepseek-v4-flash:free','claude-haiku-5.5:free']);
  const DEF={ollamaUrl:'http://127.0.0.1:11434',ollamaSmart:['qwen2.5:3b'],ollamaLite:['qwen2.5:3b'],ollamaCtx:32768,ollamaTimeout:600,prov:'th',cpaUrl:'http://127.0.0.1:8317/v1',cpaKey:'',cpaSmart:['gemini-3.8-flash'],cpaLite:['gemini-3.8-flash'],cfAccount:'',cfKey:'',cfSmart:CF_SMART,cfLite:CF_LITE,thKey:'',thSmart:TH_SMART,thLite:TH_LITE,key:'',smart:['gemini-3.8-flash','gemini-3.7-flash','gemini-3.6-flash','gemini-3.5-flash','gemini-3-flash-preview'],lite:['gemini-3.5-flash-lite','gemini-3.1-flash-lite'],rpd:{},rpm:{}};
  const LIM={smart:[20,5],lite:[500,15]};
  const saved=JSON.parse(KV.getItem('pax_ai')||'{}'); let cfg=Object.assign({},DEF,{prov:window.NATIVE&&!saved.prov?'cpa':(saved.key&&!saved.prov?'gemini':'th')},saved);
  const save=()=>KV.setItem('pax_ai',JSON.stringify(cfg));
  const cleanTH=(list,fallback)=>{const out=[...new Set((Array.isArray(list)?list:fallback).filter(m=>typeof m==='string'&&m&&!TH_SKIP.has(m)))];return out.length?out:[...fallback];};
  const cleanCF=(list,fallback)=>{const out=[...new Set((Array.isArray(list)?list:fallback).map(m=>{const id=String(m||'').trim();return CF_REPLACEMENTS[id]||id;}).filter(m=>/^@cf\/[\w.-]+\/[\w.-]+$/.test(m)))];return out.length?out:[...fallback];};
  const validateCF=o=>{const account=String(o.cfAccount||'').trim(),key=String(o.cfKey||'').trim();if(!/^[a-f0-9]{32}$/i.test(account))throw new Error('Cloudflare: неверный Account ID. Это 32 символа из раздела Workers AI.');if(!key)throw new Error('Cloudflare: введите API‑токен.');return {...o,cfAccount:account,cfKey:key,cfSmart:cleanCF(o.cfSmart,CF_SMART),cfLite:cleanCF(o.cfLite,CF_LITE)};};
  const migrateTH=(list,preferred)=>[...new Set([...preferred,...cleanTH(list,[])])];
  if([saved.cfSmart,saved.cfLite].some(list=>Array.isArray(list)&&list.some(m=>CF_REPLACEMENTS[String(m||'').trim()]))){
   cfg.cfSmart=cleanCF(saved.cfSmart,CF_SMART);cfg.cfLite=cleanCF(saved.cfLite,CF_LITE);save();
  }
  if(saved.thChainV!==3||[saved.thSmart,saved.thLite].some(list=>Array.isArray(list)&&list.some(m=>TH_SKIP.has(m)))){
   cfg.thSmart=migrateTH(saved.thSmart,TH_SMART);cfg.thLite=migrateTH(saved.thLite,TH_LITE);cfg.thChainV=3;save();
  }
  const dayPT=()=>new Date().toLocaleDateString('en-CA',{timeZone:'America/Los_Angeles'});
  let use=JSON.parse(KV.getItem('pax_use')||'{}');
  const fresh=()=>{ if(use.day!==dayPT()) use={day:dayPT(),n:{},dead:{},tok:0}; };
  const saveUse=()=>KV.setItem('pax_use',JSON.stringify(use));
  const stamps={};
  // 2.0 beta 13: quiet repeats after «User location is not supported» are counted
  // (scenario run #5: 45 s per turn against 32 s in run #4, the repeats were
  // not seen anywhere); the run of the scenario set shows them per turn.
  let regionRetries=0;
  const PR={th:{name:'TokenHarbor',url:()=>TH,key:()=>cfg.thKey,sm:'thSmart',li:'thLite'},cf:{name:'Cloudflare Workers AI',url:()=>'https://api.cloudflare.com/client/v4/accounts/'+encodeURIComponent(cfg.cfAccount)+'/ai/v1',key:()=>cfg.cfKey,sm:'cfSmart',li:'cfLite'},cpa:{name:'Antigravity (CLIProxyAPI)',url:()=>window.NATIVE?window.NATIVE.px.info().url:(cfg.cpaUrl||'http://127.0.0.1:8317/v1').replace(/\/+$/,''),key:()=>window.NATIVE?window.NATIVE.px.info().key:cfg.cpaKey,sm:'cpaSmart',li:'cpaLite'}};
  const isTH=()=>!!PR[cfg.prov]; const P=()=>PR[cfg.prov]||PR.th; const PN=()=>P().name;
  const isCF=()=>cfg.prov==='cf',isOllama=()=>cfg.prov==='ollama';
  const uk=m=>(cfg.prov==='cpa'?'cpa:':cfg.prov==='cf'?'cf:':'')+m;
  const S=()=>isOllama()?cfg.ollamaSmart:isTH()?cfg[P().sm]:cfg.smart, Lc=()=>isOllama()?cfg.ollamaLite:isTH()?cfg[P().li]:cfg.lite;
  const kindOf=m=>(isTH()?(cfg[P().sm].includes(m)?'smart':'lite'):(cfg.lite.includes(m)?'lite':'smart'));
  const rpd=m=>cfg.rpd[m]||(isCF()?1000000:isTH()?100000:LIM[kindOf(m)][0]);
  const rpm=m=>cfg.rpm[m]||(isCF()?300:isTH()?30:LIM[kindOf(m)][1]);
  // Proxy availability belongs to the current request: its accounts and upstream
  // capacity can recover at any time. Also ignore legacy daily proxy blocks.
  const blocked=m=>cfg.prov!=='cpa'&&!!use.dead[uk(m)];
  const unavailable=m=>{if(cfg.prov==='cpa')return;fresh();use.dead[uk(m)]=1;saveUse();};
  const left=m=>{fresh(); return blocked(m)?0:Math.max(0,rpd(m)-(use.n[uk(m)]||0));};
  const sleep=ms=>new Promise(r=>setTimeout(r,ms));
  let onStatus=()=>{};
  function pretty(m){ if(CF_NAMES[m])return CF_NAMES[m]; if(/:free$/.test(m)){ const n=m.replace(':free',''); return n.replace(/^claude-haiku-/,'Claude Haiku ').replace(/^deepseek-v/,'DeepSeek V').replace(/^mimo-v/,'MiMo V').replace(/-flash/,' Flash').replace(/-/g,' '); } return m.replace(/^gemini-/,'Gemini ').replace(/-preview.*$/,'').replace(/-flash-lite/,' Flash‑Lite').replace(/-flash/,' Flash').replace(/-pro/,' Pro'); }
  async function listModels(key){
    const r=await fetch(BASE+'/models?pageSize=1000',{headers:{'x-goog-api-key':key||cfg.key}});
    if(!r.ok){ const t=await r.text(); throw new Error(errText(r.status,t)); }
    const j=await r.json();
    return (j.models||[]).filter(m=>(m.supportedGenerationMethods||[]).includes('generateContent')).map(m=>m.name.replace('models/',''));
  }
  function autoChains(names){
    const ok=n=>/^gemini-[\d.]+-flash/.test(n)&&!/(tts|live|audio|image|thinking-exp|embedding|native|transcri|translate|robotics|computer)/i.test(n);
    const ver=n=>parseFloat((n.match(/gemini-([\d.]+)/)||[])[1]||0);
    const pick=arr=>{ // одна модель на версию, стабильная предпочтительнее preview
      const by={}; arr.forEach(n=>{const v=ver(n); const sc=(/preview|exp/.test(n)?1:0)+(/\d{2}-\d{2}|\d{3}$/.test(n)?2:0)+(/latest/.test(n)?3:0); if(!by[v]||sc<by[v].sc) by[v]={n,sc};});
      return Object.keys(by).map(Number).sort((a,b)=>b-a).map(v=>by[v].n);
    };
    const smart=pick(names.filter(n=>ok(n)&&!/lite/.test(n)&&ver(n)>=2.5)).slice(0,6);
    const lite=pick(names.filter(n=>ok(n)&&/lite/.test(n))).slice(0,3);
    return {smart,lite};
  }
  function errText(st,t){
    let msg=t; try{ msg=JSON.parse(t).error.message; }catch(e){}
    if(st===400&&/API key/i.test(msg)) return 'Неверный API‑ключ.';
    if(st===403) return 'Доступ запрещён (403). Проверьте ключ и VPN: '+msg;
    if(st===400&&/location|region|country/i.test(msg)) return 'Gemini API недоступен из вашего региона — включите VPN.';
    return 'Ошибка '+st+': '+msg;
  }
  function parseJSON(t){
    t=String(t||'').replace(/^\uFEFF/,'').trim();
    t=t.replace(/^```(?:json)?/i,'').replace(/```\s*$/,'').trim();
    const a=t.indexOf('{'), b=t.lastIndexOf('}');
    if(a>=0&&b>a) t=t.slice(a,b+1);
    try{ return JSON.parse(t); }catch(e){}
    const fixed=t.replace(/,\s*([}\]])/g,'$1').replace(/[\u201c\u201d]/g,'"');
    return JSON.parse(fixed);
  }
  // журнал запросов (для диагностики)
  let log=JSON.parse(KV.getItem('pax_log')||'[]');
  const addLog=o=>{ log.push(Object.assign({t:new Date().toLocaleTimeString('ru')},o)); log=log.slice(-40); KV.setItem('pax_log',JSON.stringify(log)); };
  function repairJSON(t){ // закрывает обрезанный JSON
    let st=[],ins=false,esc=false,lastSafe=-1;
    for(let i=0;i<t.length;i++){ const c=t[i]; if(ins){ if(esc) esc=false; else if(c==='\\') esc=true; else if(c==='"') ins=false; continue; }
      if(c==='"') ins=true; else if(c==='{'||c==='[') st.push(c); else if(c==='}'||c===']'){ st.pop(); lastSafe=i; } else if(c===',') lastSafe=i-1; }
    let u=t.slice(0,lastSafe+1); st=[]; ins=false; esc=false;
    for(let i=0;i<u.length;i++){ const c=u[i]; if(ins){ if(esc) esc=false; else if(c==='\\') esc=true; else if(c==='"') ins=false; continue; } if(c==='"') ins=true; else if(c==='{'||c==='[') st.push(c); else if(c==='}'||c===']') st.pop(); }
    u=u.replace(/,\s*$/,''); while(st.length) u+=st.pop()==='{'?'}':']'; return u;
  }
  async function listTH(key,url){
    const base=(url||P().url()).replace(/\/+$/,''); let r; try{ r=await fetch(base+'/models',{headers:{'Authorization':'Bearer '+(key||P().key())}}); }catch(e){ throw new Error(url&&/127\.0\.0\.1|localhost/.test(base)?'Нет связи с прокси по адресу '+base+'. Запущен ли CLIProxyAPI?':'Нет связи с сервером.'); }
    const t=await r.text(); if(!r.ok){ let msg=t; try{ msg=JSON.parse(t).error.message; }catch(e){} throw new Error(r.status===401?'Неверный ключ ('+r.status+').':'Ошибка '+r.status+': '+msg); }
    return (JSON.parse(t).data||[]).map(m=>m.id);
  }
  async function oneTH(model,o,timeout){
    const now=Date.now(); stamps[model]=(stamps[model]||[]).filter(x=>now-x<60000);
    if(stamps[model].length>=rpm(model)){ const w=60000-(now-stamps[model][0])+500; onStatus('Лимит запросов в минуту — ждём '+Math.ceil(w/1000)+' с…',model); await sleep(w); }
    stamps[model].push(Date.now());
    const body={model,messages:[{role:'system',content:o.system},{role:'user',content:o.prompt}],temperature:o.temp,max_tokens:o.max};
    if(o.json&&!(cfg.noRF||{})[model]) body.response_format={type:'json_object'};
    if(o.think&&!(cfg.noRE||{})[model]) body.reasoning_effort=o.think==='minimal'?'low':o.think;
    const ctl=new AbortController(); const tm=setTimeout(()=>ctl.abort(),timeout); const t0=Date.now(); let r,t;
    try{ r=await fetch(P().url()+'/chat/completions',{method:'POST',signal:ctl.signal,headers:{'Content-Type':'application/json','Authorization':'Bearer '+P().key()},body:JSON.stringify(body)}); t=await r.text(); }
    catch(e){ clearTimeout(tm); const er=new Error(e.name==='AbortError'?'Модель не ответила за '+Math.round(timeout/1000)+' с':(cfg.prov==='cpa'?'Нет связи с CLIProxyAPI ('+P().url()+'). Запустите прокси.':'Нет связи с TokenHarbor. Проверьте интернет.')); er.status=e.name==='AbortError'?-1:-2; addLog({m:model,ok:0,err:er.message,s:Math.round((Date.now()-t0)/1000)}); throw er; }
    clearTimeout(tm); const sec=Math.round((Date.now()-t0)/1000);
    if(!r.ok){ let msg=t; try{ msg=JSON.parse(t).error.message; }catch(e){} const e=new Error(r.status===401?'Неверный ключ '+PN()+'.':r.status===403?(cfg.prov==='cpa'?'Доступ запрещён (403): '+String(msg).slice(0,200):'Модель недоступна (403) — включите бесплатные модели в кабинете TokenHarbor.'):'Ошибка '+r.status+': '+String(msg).slice(0,300)); e.status=r.status; e.raw=t;
      if(r.status===400&&/reasoning/i.test(t)&&body.reasoning_effort){ cfg.noRE=Object.assign(cfg.noRE||{},{[model]:1}); save(); e.retryNow=1; }
      else if(r.status===400&&/response_format|json_object/i.test(t)){ cfg.noRF=Object.assign(cfg.noRF||{},{[model]:1}); save(); e.retryNow=1; }
      else if(r.status===400&&/max_tokens|maximum|too large/i.test(t)&&o.max>4096){ o.max=4096; e.retryNow=1; }
      addLog({m:model,ok:0,err:e.message.slice(0,200),s:sec}); throw e; }
    fresh(); use.n[uk(model)]=(use.n[uk(model)]||0)+1;
    let j; try{ j=JSON.parse(t); }catch(e){ const er=new Error('Некорректный ответ сервера'); er.status=0; throw er; }
    const c=(j.choices||[])[0]||{}; const u=j.usage||{}; use.tok=(use.tok||0)+(u.total_tokens||0); saveUse();
    let text=(c.message&&c.message.content)||''; if(Array.isArray(text)) text=text.map(p=>p.text||'').join('');
    const fr=c.finish_reason; addLog({m:model,ok:text?1:0,fr:fr==='stop'?'STOP':fr,s:sec,inT:u.prompt_tokens,outT:u.completion_tokens,thT:(u.completion_tokens_details||{}).reasoning_tokens});
    if(!text){ const e=new Error('Пустой ответ модели'+(fr?' ('+fr+')':'')); e.status=0; throw e; }
    return {text,fr};
  }
  function cfMessage(t){
    let msg=t; try{ const j=JSON.parse(t); msg=(j.errors&&j.errors[0]&&j.errors[0].message)||(j.error&&j.error.message)||j.message||msg; }catch(e){}
    return String(msg||'');
  }
  function cfError(status,t){
    const raw=String(t||''),msg=cfMessage(raw),code=(raw.match(/"code"\s*:\s*(\d+)/)||[])[1];
    let text='Ошибка Cloudflare '+status+': '+msg.slice(0,300);
    if(status===401)text='Cloudflare: неверный API‑токен (401). Создайте токен с правами Workers AI.';
    else if(status===403&&/5035|Workers Paid/i.test(raw))text='Cloudflare: эта модель требует Workers Paid. Выберите бесплатную модель из списка.';
    else if(status===403)text='Cloudflare: доступ запрещён (403). Проверьте токен, Account ID и права Workers AI. '+msg.slice(0,200);
    else if(status===410)text='Cloudflare: модель удалена (410). Выберите актуальную модель из списка.';
    else if(status===404)text='Cloudflare: модель не найдена (404). Проверьте её идентификатор.';
    else if(status===413)text='Cloudflare: запрос слишком большой (413). Уменьшите период хода или историю в сохранении.';
    else if(status===408)text='Cloudflare: сервер прервал запрос (408). Попробуйте ещё раз.';
    else if(status===429&&(/3036|10000|10,000|daily free allocation/i.test(raw)))text='Cloudflare: исчерпан дневной лимит 10 000 Neurons. Бесплатный лимит обновится в 00:00 UTC.';
    else if(status===429&&(/3040|capacity|busy/i.test(raw)))text='Cloudflare: модель сейчас занята (429). Пробуем следующую без ожидания очереди.';
    else if(status===429)text='Cloudflare: превышен лимит запросов (429). Повторите позже.';
    const e=new Error(text);e.status=status;e.raw=raw;
    if(status===403&&/5016|5018|5035|3041/i.test(raw))e.modelIssue=1;
    if(status===404||status===410||(status===400&&/5007|3042|no such model|invalid model|model.*not found/i.test(raw)))e.modelIssue=1;
    if(status===429&&/3036|10000|10,000|daily free allocation/i.test(raw))e.quota=1;
    if(status===429&&/3040|capacity|busy/i.test(raw))e.busy=1;
    if(status===400&&/response_format|json_object|unsupported parameter/i.test(raw))e.retryParam='rf';
    if(status===400&&/max_tokens|max_completion_tokens|max completion|maximum.*token|too many tokens/i.test(raw))e.retryParam='max';
    return e;
  }
  async function cfTransport(account,key,body,timeout){
    account=String(account||'').trim();key=String(key||'').trim();
    if(!/^[a-f0-9]{32}$/i.test(account)){ const e=new Error('Cloudflare: неверный Account ID. Это 32 символа из раздела Workers AI.');e.status=-2;throw e; }
    if(!key){ const e=new Error('Cloudflare: не указан API‑токен.');e.status=-2;throw e; }
    const ctl=new AbortController(),tm=setTimeout(()=>ctl.abort(),timeout);
    try{
      if(window.NATIVE&&window.NATIVE.cf&&window.NATIVE.cf.chat){
        const r=await window.NATIVE.cf.chat({account,key,body,timeout});return {status:r.status,text:r.text};
      }
      const r=await fetch('https://api.cloudflare.com/client/v4/accounts/'+encodeURIComponent(account)+'/ai/v1/chat/completions',{method:'POST',signal:ctl.signal,headers:{'Content-Type':'application/json','Authorization':'Bearer '+key},body:JSON.stringify(body)});
      return {status:r.status,text:await r.text()};
    }catch(e){
      const er=new Error(e.name==='AbortError'?'Cloudflare: модель не ответила за '+Math.round(timeout/1000)+' с':'Нет связи с Cloudflare Workers AI. Проверьте интернет.');er.status=e.name==='AbortError'?-1:-2;throw er;
    }finally{clearTimeout(tm);}
  }
  async function oneCF(model,o,timeout,creds={}){
    const now=Date.now();stamps[model]=(stamps[model]||[]).filter(x=>now-x<60000);
    if(stamps[model].length>=rpm(model)){ const w=60000-(now-stamps[model][0])+500;onStatus('Лимит Cloudflare — ждём '+Math.ceil(w/1000)+' с…',model);await sleep(w); }
    stamps[model].push(Date.now());
    const gemma4=model==='@cf/google/gemma-4-26b-a4b-it';
    const body={model,messages:[{role:'system',content:o.system},{role:'user',content:o.prompt}],temperature:o.temp,options:{rejectIfBusy:true}};
    if(gemma4){body.max_completion_tokens=o.max;body.chat_template_kwargs={enable_thinking:false,...(o.chatKwargs||{})};}
    else{body.max_tokens=o.max;if(o.chatKwargs)body.chat_template_kwargs=o.chatKwargs;}
    if(o.json&&!(cfg.noRF||{})[model])body.response_format={type:'json_object'};
    const t0=Date.now();let status,text;
    try{ const r=await cfTransport(creds.account||cfg.cfAccount,creds.key||cfg.cfKey,body,timeout);status=r.status;text=r.text; }
    catch(e){addLog({m:model,ok:0,err:e.message.slice(0,200),s:Math.round((Date.now()-t0)/1000)});throw e;}
    const sec=Math.round((Date.now()-t0)/1000);
    if(status<200||status>=300){
      const e=cfError(status,text);
      if(e.retryParam==='rf'){cfg.noRF=Object.assign(cfg.noRF||{},{[model]:1});save();e.retryNow=1;}
      else if(e.retryParam==='max'&&o.max>8192){o.max=8192;e.retryNow=1;e.retryMax=8192;}
      addLog({m:model,ok:0,err:e.message.slice(0,200),s:sec});throw e;
    }
    fresh();use.n[uk(model)]=(use.n[uk(model)]||0)+1;
    let j;try{j=JSON.parse(text);}catch(e){const er=new Error('Cloudflare: некорректный ответ сервера');er.status=0;addLog({m:model,ok:0,err:er.message,s:sec});throw er;}
    if(j.success===false){const e=cfError(400,text);addLog({m:model,ok:0,err:e.message.slice(0,200),s:sec});throw e;}
    const choices=Array.isArray(j.choices)?j.choices:[],c=choices[0]||{},u=j.usage||{};use.tok=(use.tok||0)+(u.total_tokens||0);saveUse();
    let content=(c.message&&c.message.content)??c.text??'';if(Array.isArray(content))content=content.map(p=>typeof p==='string'?p:p.text||p.content||'').join('');
    const fr=c.finish_reason;
    if(!choices.length){const e=new Error('Cloudflare: ответ сервера не содержит choices');e.status=0;addLog({m:model,ok:0,err:e.message,s:sec});throw e;}
    addLog({m:model,ok:content?1:0,fr:fr==='stop'?'STOP':fr,s:sec,inT:u.prompt_tokens,outT:u.completion_tokens,thT:(u.completion_tokens_details||{}).reasoning_tokens});
    if(!content){const e=new Error('Cloudflare: пустой ответ модели'+(fr?' ('+fr+')':''));e.status=0;throw e;}
    return {text:content,fr};
  }
  async function testCloudflare(account,key,model){
    if(!model)throw new Error('Cloudflare: выберите модель для проверки.');
    const r=await oneCF(model,{system:'Ты проверяешь подключение.',prompt:'Ответь ровно одним словом: OK',temp:0,max:256,json:false,...(model==='@cf/google/gemma-4-26b-a4b-it'?{chatKwargs:{enable_thinking:false}}:{})},30000,{account,key});
    return r.text;
  }
  async function one(model,body,timeout){
    const now=Date.now(); stamps[model]=(stamps[model]||[]).filter(x=>now-x<60000);
    if(stamps[model].length>=rpm(model)){ const w=60000-(now-stamps[model][0])+500; onStatus('Лимит запросов в минуту — ждём '+Math.ceil(w/1000)+' с…',model); await sleep(w); }
    stamps[model].push(Date.now());
    const ctl=new AbortController(); const tm=setTimeout(()=>ctl.abort(),timeout); const t0=Date.now();
    let r,t;
    try{ r=await fetch(BASE+'/models/'+model+':generateContent',{method:'POST',signal:ctl.signal,headers:{'Content-Type':'application/json','x-goog-api-key':cfg.key},body:JSON.stringify(body)}); t=await r.text(); }
    catch(e){ clearTimeout(tm); const er=new Error(e.name==='AbortError'?'Модель не ответила за '+Math.round(timeout/1000)+' с':'Нет связи с Gemini API. Проверьте интернет/VPN.'); er.status=e.name==='AbortError'?-1:-2; addLog({m:model,ok:0,err:er.message,s:Math.round((Date.now()-t0)/1000)}); throw er; }
    clearTimeout(tm); const sec=Math.round((Date.now()-t0)/1000);
    if(!r.ok){ const e=new Error(errText(r.status,t)); e.status=r.status; e.raw=t; addLog({m:model,ok:0,err:e.message.slice(0,200),s:sec}); throw e; }
    fresh(); use.n[uk(model)]=(use.n[uk(model)]||0)+1;
    const j=JSON.parse(t); const c=(j.candidates||[])[0]; const um=j.usageMetadata||{};
    use.tok=(use.tok||0)+(um.totalTokenCount||0); saveUse();
    const text=((c&&c.content&&c.content.parts)||[]).filter(p=>!p.thought&&p.text).map(p=>p.text).join('');
    const fr=c&&c.finishReason;
    addLog({m:model,ok:text?1:0,fr,s:sec,inT:um.promptTokenCount,outT:um.candidatesTokenCount,thT:um.thoughtsTokenCount});
    if(!text){ const e=new Error('Пустой ответ модели'+(fr?' ('+fr+')':'')); e.status=0; throw e; }
    return {text,fr};
  }
  async function call(kind,{system,prompt,temp=0.9,max=8192,json=true,think='low',timeout=120000,validate}){
    if(window.AI_MOCK) return window.AI_MOCK(kind,{system,prompt});
    if(isOllama()){
      const local=Ollama.validate(cfg),chain=[...new Set(kind==='smart'?[...local.ollamaSmart,...local.ollamaLite]:[...local.ollamaLite,...local.ollamaSmart])];
      let last;for(const model of chain){const t0=Date.now(),tick=setInterval(()=>onStatus('Думает Ollama · '+model+' · '+Math.round((Date.now()-t0)/1000)+' с',model),1000);
        try{onStatus('Думает Ollama · '+model+'…',model);const r=await Ollama.call(local,model,{system,prompt,temp,max,json});
          let result={text:r.text,model};if(json){let data;try{data=JSON.parse(r.text);}catch(_){throw Error('Ollama: ответ не является корректным JSON. Результат не применён.');}if(!data||typeof data!=='object'||Array.isArray(data))throw Error('Ollama: ожидался JSON-объект.');if(validate)validate(data);result={data,model};}
          fresh();use.n['ollama:'+model]=(use.n['ollama:'+model]||0)+1;use.tok=(use.tok||0)+r.inT+r.outT;saveUse();addLog({m:model,ok:1,s:Math.round((Date.now()-t0)/1000),inT:r.inT,outT:r.outT,fr:r.fr});return result;
        }catch(e){last=e;addLog({m:model,ok:0,s:Math.round((Date.now()-t0)/1000),err:e.message});}finally{clearInterval(tick);}
      }throw last||Error('Ollama: не выбрана модель.');
    }
    if(isCF()&&(!cfg.cfAccount||!cfg.cfKey))throw new Error('Cloudflare: укажите Account ID и API‑токен в «Настройках ИИ».');
    if(isTH()?(cfg.prov==='th'&&!cfg.thKey):!cfg.key) throw new Error('Не указан API‑ключ. Откройте «Настройки ИИ».');
    const chain=[...new Set(kind==='smart'?[...S(),...Lc()]:[...Lc(),...S().slice().reverse()])];
    let last=null,region=0;const tokenHarbor=cfg.prov==='th',cloudflare=isCF(),deadline=tokenHarbor&&kind==='smart'?Date.now()+420000:Infinity;
    for(const m of chain){
      if(left(m)<=0||Date.now()>=deadline) continue;
      let noThink=!!(cfg.noThink||{})[m];
      const main=m===chain.find(x=>left(x)>0),tries=cloudflare?1:tokenHarbor?1:(main?Math.max(2,+cfg.mainTries||4):2),pause=k=>(window.AI_RETRY_PAUSE||[5000,15000,30000])[Math.min(k,2)];
      for(let tr=0;tr<tries;tr++){
        const body={systemInstruction:{parts:[{text:system}]},contents:[{role:'user',parts:[{text:prompt}]}],generationConfig:{temperature:temp,maxOutputTokens:max}};
        if(json) body.generationConfig.responseMimeType='application/json';
        if(think&&!noThink) body.generationConfig.thinkingConfig={thinkingLevel:think};
        const t0=Date.now(); const tick=setInterval(()=>onStatus((tr?'Повтор · ':'')+'Думает '+pretty(m)+' · '+Math.round((Date.now()-t0)/1000)+' с',m),1000);
        onStatus((tr?'Повтор · ':'')+'Думает '+pretty(m)+'…',m);
        try{
          const requestTimeout=cloudflare?Math.min(timeout,kind==='lite'?45000:180000):isTH()?Math.min(kind==='lite'?Math.min(timeout,35000):m==='mimo-v2.6-flash:free'?Math.max(timeout,300000):m==='deepseek-v4.1-flash:free'?Math.min(timeout,120000):timeout,Math.max(1,deadline-Date.now())):timeout;
          const {text,fr}=cloudflare?await oneCF(m,{system,prompt,temp,max,json},requestTimeout):isTH()?await oneTH(m,{system,prompt,temp,max,json,think:noThink?null:think},requestTimeout):await one(m,body,timeout);
          clearInterval(tick);
          if(!json) return {text,model:m};
          let data,repaired=false;
          try{data=parseJSON(text);}catch(e){try{data=parseJSON(repairJSON(text.slice(text.indexOf('{'))));repaired=true;}catch(e2){}}
          if(data){
           try{if(validate)validate(data);if(repaired)data._repaired=1;return {data,model:m};}
           catch(e){last=e;const msg=String(e.message||'Ответ не прошёл проверку').slice(0,180);addLog({m,ok:0,contract:1,err:msg,s:Math.round((Date.now()-t0)/1000)});onStatus(msg+' — пробую другую модель…',m);break;}
          }
          last=new Error('Модель вернула обрезанный ответ'+(fr?' ('+fr+')':''));onStatus('Ответ обрезан — повторяю…',m);if(main&&tr)await sleep(pause(tr-1));continue;
        }catch(e){
          clearInterval(tick); last=e;
          if(e.retryNow){ if(e.retryMax)max=e.retryMax; tr--; continue; }
          if(/user location is not supported|unsupported (?:user )?location|region is not supported/i.test(e.raw||e.message||'')){
            // 2.0 beta 12: the refusal comes and goes with the VPN route (scenario
            // run #4: 6 turns of 37, the next turn went through): two quiet
            // retries of the same model before the turn fails.
            if(region<2){ region++; regionRetries++; const w=(window.AI_REGION_PAUSE||[3000,10000])[region-1]||0; onStatus('Сервис ИИ отклонил регион подключения — повтор через '+Math.round(w/1000)+' с…',m); await sleep(w); tr--; continue; }
            const regionError=new Error('Сервис ИИ отклонил регион подключения (User location is not supported). Это не ошибка лимита. Проверьте VPN/прокси, через который подключается CLIProxyAPI, затем повторите ход.');
            regionError.status=e.status;throw regionError;
          }
          if(cloudflare&&e.status===401)throw e;
          if(cloudflare&&e.status===403&&!e.modelIssue)throw e;
          if(cloudflare&&e.quota)throw e;
          if(cloudflare&&e.status===429){onStatus(e.message+' — пробую следующую модель…',m);break;}
          if(cloudflare&&e.modelIssue){unavailable(m);onStatus('Модель Cloudflare недоступна — пробую следующую…',m);break;}
          if(cloudflare&&(e.status===-1||e.status>=500||e.status===0)){onStatus(e.message+' — пробую следующую модель…',m);break;}
          if(isTH()&&e.status===401) throw e;
          if(isTH()&&(e.status===403||e.status===402||e.status===404||(e.status===400&&/model (?:not found|not supported|unavailable)|unknown model|invalid model|unsupported model/i.test(e.raw||'')))){ unavailable(m); onStatus('Модель недоступна — пробую следующую…',m); break; }
          if(e.status===400&&/thinking/i.test(e.raw||'')&&!noThink){ noThink=true; cfg.noThink=Object.assign(cfg.noThink||{},{[m]:1}); save(); tr--; continue; }
          if(e.status===429&&isTH()&&/exhaust|quota|reset|capacity/i.test(e.raw||'')){ unavailable(m); onStatus('Модель временно недоступна — пробую следующую…',m); break; }
          if(e.status===429){ if(/per.?day|PerDay|daily/i.test(e.raw||'')){ unavailable(m); break; } if(tokenHarbor){onStatus('Лимит запросов — пробую следующую модель…',m);break;} onStatus('Лимит в минуту — ждём 20 с…',m); await sleep(20000); continue; }
          if(e.status===404||(e.status===400&&/not found|not supported|unknown name|invalid model/i.test(e.raw||''))){ unavailable(m); break; }
          if(e.status===-1){ if(main&&tr<tries-1){ const w=pause(tr); onStatus(e.message+' — жду '+Math.round(w/1000)+' с и повторяю на '+pretty(m)+'…',m); await sleep(w); continue; } onStatus(e.message+' — пробую другую модель…',m); break; }
          if(e.status>=500){ if(tokenHarbor){onStatus('Сервер '+PN()+' занят — пробую следующую модель…',m);break;} onStatus('Сервер Google занят — повторяю…',m); await sleep(main?pause(tr):4000); continue; }
          if(e.status===0){ if(tokenHarbor){onStatus(e.message+' — пробую следующую модель…',m);break;} onStatus(e.message+' — повторяю…',m); if(main&&tr)await sleep(pause(tr-1)); continue; }
          if(e.status===-2) throw e;
          throw e;
        }
      }
    }
    if(cloudflare&&last)throw last;
    throw last||new Error(isTH()?(cfg.prov==='cpa'?'Все модели через CLIProxyAPI недоступны (квота или ошибка). Проверьте окно прокси или нажмите «Сбросить счётчики».':'Все модели TokenHarbor недоступны. Проверьте, что бесплатные модели включены в кабинете, или нажмите «Сбросить счётчики» в настройках.'):'Все модели исчерпали дневной лимит. Лимиты обновятся в полночь по тихоокеанскому времени (≈10:00 МСК).');
  }
  function stats(){ fresh(); if(isOllama())return {th:true,prov:'ollama',pname:'Ollama (локально)',smart:0,lite:0,tok:use.tok||0,per:[...new Set([...S(),...Lc()])].map(m=>({m,name:m,used:use.n['ollama:'+m]||0,lim:0,left:0,dead:false,kind:S().includes(m)?'smart':'lite'}))}; if(isCF())return {th:true,prov:'cf',pname:PN(),smart:0,lite:0,tok:use.tok||0,per:[...new Set([...S(),...Lc()])].map(m=>({m,name:pretty(m),used:use.n[uk(m)]||0,lim:0,left:0,dead:blocked(m),kind:kindOf(m)}))}; const s=S().reduce((a,m)=>a+left(m),0), l=Lc().reduce((a,m)=>a+left(m),0); return {th:isTH(),prov:cfg.prov,pname:isTH()?PN():'Gemini',smart:s,lite:l,tok:use.tok||0,per:[...new Set([...S(),...Lc()])].map(m=>({m,name:pretty(m),used:use.n[uk(m)]||0,lim:rpd(m),left:left(m),dead:blocked(m),kind:kindOf(m)}))}; }
  return {cfg:()=>cfg,set(o){Object.assign(cfg,o);cfg.thSmart=cleanTH(cfg.thSmart,TH_SMART);cfg.thLite=cleanTH(cfg.thLite,TH_LITE);cfg.cfSmart=cleanCF(cfg.cfSmart,CF_SMART);cfg.cfLite=cleanCF(cfg.cfLite,CF_LITE);cfg.thChainV=3;save();},listModels,listTH,listOllama:url=>Ollama.list(url),validateOllama:o=>Ollama.validate(o),validateCloudflare:validateCF,testCloudflare,cfModels:()=>[...CF_FREE],chains:()=>({smart:S(),lite:Lc()}),autoChains,call,stats,pretty,parseJSON,resetToday(){use={day:dayPT(),n:{},dead:{},tok:0};saveUse();},onStatus(f){onStatus=f;},log:()=>log,retries:()=>regionRetries,hasKey:()=>!!(isOllama()?cfg.ollamaSmart.length&&cfg.ollamaLite.length:cfg.prov==='cf'?cfg.cfAccount&&cfg.cfKey:cfg.prov==='cpa'?true:isTH()?cfg.thKey:cfg.key)||!!window.AI_MOCK};
})();
