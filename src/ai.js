// хранилище: в .exe — файлы на диске (window.NATIVE), в браузере — localStorage
const KV=window.NATIVE?{getItem:k=>window.NATIVE.get(k),setItem:(k,v)=>window.NATIVE.set(k,v),removeItem:k=>window.NATIVE.del(k)}:localStorage;
// ===== ИИ: Gemini API (Google AI Studio) с цепочкой резервных моделей и счётчиком лимитов =====
const AI=(()=>{
  const BASE='https://generativelanguage.googleapis.com/v1beta';
  const TH='https://tokenharbor.ai/v1';
  const DEF={prov:'th',cpaUrl:'http://127.0.0.1:8317/v1',cpaKey:'',cpaSmart:['gemini-3.8-flash'],cpaLite:['gemini-3.8-flash'],thKey:'',thSmart:['claude-haiku-5.5:free','deepseek-v4.1-flash:free','mimo-v2.6-flash:free'],thLite:['deepseek-v4.1-flash:free','mimo-v2.6-flash:free','claude-haiku-5.5:free'],key:'',smart:['gemini-3.8-flash','gemini-3.7-flash','gemini-3.6-flash','gemini-3.5-flash','gemini-3-flash-preview'],lite:['gemini-3.5-flash-lite','gemini-3.1-flash-lite'],rpd:{},rpm:{}};
  const LIM={smart:[20,5],lite:[500,15]};
  const saved=JSON.parse(KV.getItem('pax_ai')||'{}'); let cfg=Object.assign({},DEF,{prov:window.NATIVE&&!saved.prov?'cpa':(saved.key&&!saved.prov?'gemini':'th')},saved);
  const save=()=>KV.setItem('pax_ai',JSON.stringify(cfg));
  const dayPT=()=>new Date().toLocaleDateString('en-CA',{timeZone:'America/Los_Angeles'});
  let use=JSON.parse(KV.getItem('pax_use')||'{}');
  const fresh=()=>{ if(use.day!==dayPT()) use={day:dayPT(),n:{},dead:{},tok:0}; };
  const saveUse=()=>KV.setItem('pax_use',JSON.stringify(use));
  const stamps={};
  // 2.0 beta 13: quiet repeats after «User location is not supported» are counted
  // (scenario run #5: 45 s per turn against 32 s in run #4, the repeats were
  // not seen anywhere); the run of the scenario set shows them per turn.
  let regionRetries=0;
  const PR={th:{name:'TokenHarbor',url:()=>TH,key:()=>cfg.thKey,sm:'thSmart',li:'thLite'},cpa:{name:'Antigravity (CLIProxyAPI)',url:()=>window.NATIVE?window.NATIVE.px.info().url:(cfg.cpaUrl||'http://127.0.0.1:8317/v1').replace(/\/+$/,''),key:()=>window.NATIVE?window.NATIVE.px.info().key:cfg.cpaKey,sm:'cpaSmart',li:'cpaLite'}};
  const isTH=()=>!!PR[cfg.prov]; const P=()=>PR[cfg.prov]||PR.th; const PN=()=>P().name;
  const uk=m=>(cfg.prov==='cpa'?'cpa:':'')+m;
  const S=()=>isTH()?cfg[P().sm]:cfg.smart, Lc=()=>isTH()?cfg[P().li]:cfg.lite;
  const kindOf=m=>(isTH()?(cfg[P().sm].includes(m)?'smart':'lite'):(cfg.lite.includes(m)?'lite':'smart'));
  const rpd=m=>cfg.rpd[m]||(isTH()?100000:LIM[kindOf(m)][0]);
  const rpm=m=>cfg.rpm[m]||(isTH()?30:LIM[kindOf(m)][1]);
  // Proxy availability belongs to the current request: its accounts and upstream
  // capacity can recover at any time. Also ignore legacy daily proxy blocks.
  const blocked=m=>cfg.prov!=='cpa'&&!!use.dead[uk(m)];
  const unavailable=m=>{if(cfg.prov==='cpa')return;fresh();use.dead[uk(m)]=1;saveUse();};
  const left=m=>{fresh(); return blocked(m)?0:Math.max(0,rpd(m)-(use.n[uk(m)]||0));};
  const sleep=ms=>new Promise(r=>setTimeout(r,ms));
  let onStatus=()=>{};
  function pretty(m){ if(/:free$/.test(m)){ const n=m.replace(':free',''); return n.replace(/^claude-haiku-/,'Claude Haiku ').replace(/^deepseek-v/,'DeepSeek V').replace(/^mimo-v/,'MiMo V').replace(/-flash/,' Flash').replace(/-/g,' '); } return m.replace(/^gemini-/,'Gemini ').replace(/-preview.*$/,'').replace(/-flash-lite/,' Flash‑Lite').replace(/-flash/,' Flash').replace(/-pro/,' Pro'); }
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
  async function call(kind,{system,prompt,temp=0.9,max=8192,json=true,think='low',timeout=120000}){
    if(window.AI_MOCK) return window.AI_MOCK(kind,{system,prompt});
    if(isTH()?(cfg.prov==='th'&&!cfg.thKey):!cfg.key) throw new Error('Не указан API‑ключ. Откройте «Настройки ИИ».');
    const chain=[...new Set(kind==='smart'?[...S(),...Lc()]:[...Lc(),...S().slice().reverse()])];
    let last=null,region=0;
    for(const m of chain){
      if(left(m)<=0) continue;
      let noThink=!!(cfg.noThink||{})[m];
      // 2.0 beta 20: the main model is waited for. A busy server, a timeout or a
      // cut answer is retried on it after a pause, a weaker reserve model is the
      // last resort (the player: «лучше подождать и повторить запрос»).
      const main=m===chain.find(x=>left(x)>0),tries=main?Math.max(2,+cfg.mainTries||4):2,pause=k=>(window.AI_RETRY_PAUSE||[5000,15000,30000])[Math.min(k,2)];
      for(let tr=0;tr<tries;tr++){
        const body={systemInstruction:{parts:[{text:system}]},contents:[{role:'user',parts:[{text:prompt}]}],generationConfig:{temperature:temp,maxOutputTokens:max}};
        if(json) body.generationConfig.responseMimeType='application/json';
        if(think&&!noThink) body.generationConfig.thinkingConfig={thinkingLevel:think};
        const t0=Date.now(); const tick=setInterval(()=>onStatus((tr?'Повтор · ':'')+'Думает '+pretty(m)+' · '+Math.round((Date.now()-t0)/1000)+' с',m),1000);
        onStatus((tr?'Повтор · ':'')+'Думает '+pretty(m)+'…',m);
        try{
          const {text,fr}=isTH()?await oneTH(m,{system,prompt,temp,max,json,think:noThink?null:think},kind==='lite'?Math.min(timeout,35000):timeout):await one(m,body,timeout);
          clearInterval(tick);
          if(!json) return {text,model:m};
          try{ return {data:parseJSON(text),model:m}; }
          catch(e){ try{ const d=parseJSON(repairJSON(text.slice(text.indexOf('{')))); d._repaired=1; return {data:d,model:m}; }catch(e2){} last=new Error('Модель вернула обрезанный ответ'+(fr?' ('+fr+')':'')); onStatus('Ответ обрезан — повторяю…',m); if(main&&tr)await sleep(pause(tr-1)); continue; }
        }catch(e){
          clearInterval(tick); last=e;
          if(e.retryNow){ tr--; continue; }
          if(/user location is not supported|unsupported (?:user )?location|region is not supported/i.test(e.raw||e.message||'')){
            // 2.0 beta 12: the refusal comes and goes with the VPN route (scenario
            // run #4: 6 turns of 37, the next turn went through): two quiet
            // retries of the same model before the turn fails.
            if(region<2){ region++; regionRetries++; const w=(window.AI_REGION_PAUSE||[3000,10000])[region-1]||0; onStatus('Сервис ИИ отклонил регион подключения — повтор через '+Math.round(w/1000)+' с…',m); await sleep(w); tr--; continue; }
            const regionError=new Error('Сервис ИИ отклонил регион подключения (User location is not supported). Это не ошибка лимита. Проверьте VPN/прокси, через который подключается CLIProxyAPI, затем повторите ход.');
            regionError.status=e.status;throw regionError;
          }
          if(isTH()&&e.status===401) throw e;
          if(isTH()&&(e.status===403||e.status===402||e.status===404||(e.status===400&&/model (?:not found|not supported|unavailable)|unknown model|invalid model|unsupported model/i.test(e.raw||'')))){ unavailable(m); onStatus('Модель недоступна — пробую следующую…',m); break; }
          if(e.status===400&&/thinking/i.test(e.raw||'')&&!noThink){ noThink=true; cfg.noThink=Object.assign(cfg.noThink||{},{[m]:1}); save(); tr--; continue; }
          if(e.status===429&&isTH()&&/exhaust|quota|reset|capacity/i.test(e.raw||'')){ unavailable(m); onStatus('Модель временно недоступна — пробую следующую…',m); break; }
          if(e.status===429){ if(/per.?day|PerDay|daily/i.test(e.raw||'')){ unavailable(m); break; } onStatus('Лимит в минуту — ждём 20 с…',m); await sleep(20000); continue; }
          if(e.status===404||(e.status===400&&/not found|not supported|unknown name|invalid model/i.test(e.raw||''))){ unavailable(m); break; }
          if(e.status===-1){ if(main&&tr<tries-1){ const w=pause(tr); onStatus(e.message+' — жду '+Math.round(w/1000)+' с и повторяю на '+pretty(m)+'…',m); await sleep(w); continue; } onStatus(e.message+' — пробую другую модель…',m); break; }
          if(e.status>=500){ onStatus((isTH()?'Сервер '+PN()+' занят':'Сервер Google занят')+' — повторяю…',m); await sleep(main?pause(tr):4000); continue; }
          if(e.status===0){ onStatus(e.message+' — повторяю…',m); if(main&&tr)await sleep(pause(tr-1)); continue; }
          if(e.status===-2) throw e;
          throw e;
        }
      }
    }
    throw last||new Error(isTH()?(cfg.prov==='cpa'?'Все модели через CLIProxyAPI недоступны (квота или ошибка). Проверьте окно прокси или нажмите «Сбросить счётчики».':'Все модели TokenHarbor недоступны. Проверьте, что бесплатные модели включены в кабинете, или нажмите «Сбросить счётчики» в настройках.'):'Все модели исчерпали дневной лимит. Лимиты обновятся в полночь по тихоокеанскому времени (≈10:00 МСК).');
  }
  function stats(){ fresh(); const s=S().reduce((a,m)=>a+left(m),0), l=Lc().reduce((a,m)=>a+left(m),0); return {th:isTH(),prov:cfg.prov,pname:isTH()?PN():'Gemini',smart:s,lite:l,tok:use.tok||0,per:[...new Set([...S(),...Lc()])].map(m=>({m,name:pretty(m),used:use.n[uk(m)]||0,lim:rpd(m),left:left(m),dead:blocked(m),kind:kindOf(m)}))}; }
  return {cfg:()=>cfg,set(o){Object.assign(cfg,o);save();},listModels,listTH,chains:()=>({smart:S(),lite:Lc()}),autoChains,call,stats,pretty,parseJSON,resetToday(){use={day:dayPT(),n:{},dead:{},tok:0};saveUse();},onStatus(f){onStatus=f;},log:()=>log,retries:()=>regionRetries,hasKey:()=>!!(cfg.prov==='cpa'?true:isTH()?cfg.thKey:cfg.key)||!!window.AI_MOCK};
})();
