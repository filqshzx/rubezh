// Corpus 2.0: a set of 100+ unusual orders (test/corpus/orders.json, embedded
// by the build as CORPUS_ORDERS) played on a copy of the current game. Each
// batch is one ordinary turn from the same starting position; an AI judge
// then rates every order. The player's game and autosave are never touched.
const Corpus={
 list(){return (typeof CORPUS_ORDERS!=='undefined'&&Array.isArray(CORPUS_ORDERS)?CORPUS_ORDERS:[]).filter(o=>o&&o.text&&(!o.side||o.side===G?.player));},
 cats(){return [...new Set(this.list().map(o=>o.cat))];},
 // A front-wide order (solo) gets a turn of its own: next to other orders of
 // the batch it would rightly override them and nothing would be tested.
 plan({limit=0,batch=4,cats=null}={}){const orders=this.list().filter(o=>!cats||!cats.length||cats.includes(o.cat)).slice(0,limit>0?limit:undefined),size=Math.max(1,Math.min(8,batch|0||4)),batches=[];let cur=[];
  for(const o of orders){if(o.solo){batches.push([o]);continue;}cur.push(o);if(cur.length>=size){batches.push(cur);cur=[];}}
  if(cur.length)batches.push(cur);return {orders,batches};},
 // Short factual digest of one order's outcome for the judge and the report.
 // Turn-wide facts (captures, stats, stat corrections) live in shared(), once per turn.
 // A compound order is expanded into parts in the issue: its parts are found
 // by the order text and their results, strikes and notes are merged.
 parts(iss,n,text){
  const acts=iss.acts||[],own=iss.orderParts||[],idx=[];
  if(text)acts.forEach((t,i)=>{if((own[i]?.order||t)===text)idx.push(i);});
  return idx.length?idx:n>=1&&n<=acts.length?[n-1]:[];
 },
 decision(d){if(!d)return null;const out=[d.mode,d.kind,d.groundType].filter(Boolean).join('/');
  return [out,d.targets?.length?'цели: '+d.targets.join(', '):'',d.from?'из: '+d.from:'',d.regions?.length?'области: '+d.regions.join(', '):'',d.wide?'весь фронт':'',d.maneuver?`манёвр ${d.maneuver}: ${(d.anchors||[]).join(', ')}`:'',d.restrictions?.length?'ограничения: '+d.restrictions.map(r=>`${r.action} ${[...(r.targets||[]),...(r.regions||[])].join(', ')||'везде'}`).join('; '):'',d.conditions?.length?'условия: '+d.conditions.join('; '):'',d.pending?'ждёт условия':'',d.cancel?'отмена':''].filter(Boolean).join(' · ');},
 digest(iss,n,text){
  const clip=(s,k=400)=>String(s||'').replace(/\s+/g,' ').trim().slice(0,k),idx=this.parts(iss,n,text),many=idx.length>1;
  const order=text||(iss.acts||[])[n-1]||'',nums=idx.map(i=>i+1);
  // Front lines belong to ground orders; other orders see only the places they name.
  let scope=()=>false;try{if(typeof WarReport!=='undefined'){
   const base=WarReport.scope(iss,order),decs=idx.map(i=>(iss.orderDecisions||[])[i]).filter(Boolean),side=op=>!op.by||Front.side(G.player).has(op.by),key=op=>Front.norm(WarReport.bare(op.n||op.place));
   const ground=decs.length?decs.some(d=>d.kind==='ground'&&d.mode==='execute'&&!d.pending):typeof Operations!=='undefined'&&Operations.offensive(order);
   const named=new Set([...decs.flatMap(d=>[...(d.targets||[]),...(d.anchors||[])]),...TurnFlow.targets(order).map(t=>t.name)].map(n=>Front.norm(n))),regs=new Set(decs.flatMap(d=>d.regions||[]));
   const inRegs=op=>{if(!regs.size)return false;const t=Front.find(WarReport.bare(op.n||op.place));return !!t&&regs.has(Strategy.region(t));},withdraw=decs.some(d=>d.groundType==='withdraw');
   // A withdrawal is seen in the other side's moves into the abandoned area.
   scope=ground?op=>base(op)||side(op)&&(named.has(key(op))||inRegs(op))||withdraw&&inRegs(op):named.size?op=>named.has(key(op)):()=>false;}}catch(_){}
  const res=nums.map(k=>(iss.results||[]).find(x=>x.n===k)||{}),label=(i,s)=>many&&s?`Часть ${i+1}: ${s}`:s;
  const join=(f,k)=>clip(res.map((r,i)=>label(i,clip(r[f],k))).filter(Boolean).join(' '),many?k*1.5:k);
  const oks=[...new Set(res.map(r=>r.ok).filter(Boolean))];
  const reported=clip(res.map((r,i)=>label(i,clip(r.reportedText,700))).filter(Boolean).join(' '),900),textOut=join('text',700);
  const decisions=idx.map(i=>this.decision((iss.orderDecisions||[])[i])).filter(Boolean);
  return {ok:oks.length===1?oks[0]:oks.length?'частично':'',text:textOut,...(reported&&reported!==textOut?{reported}:{}),...(res.some(r=>r.engineEdited)&&!/Поправка движка/.test(textOut)?{edited:true}:{}),details:join('details',500),
   intent:[...new Set(nums.map(k=>(iss.orderIntents||[]).find(x=>x.n===k)?.kind).filter(Boolean))].join(', ')||null,
   ...(decisions.length?{decision:decisions.map((d,i)=>label(i,d)).join(' | ')}:{}),
   ...(many?{parts:idx.map(i=>clip((iss.acts||[])[i],160))}:{}),
   ops:(iss.front||[]).filter(scope).slice(0,10).map(c=>`${c.n} — ${c.by}${c.type&&c.type!=='capture'?', '+c.type:''}: ${c.state||'без изменений'}${c.changed?.length?` (${c.changed.length} кл.)`:''}`),
   planned:(iss.frontPlan||[]).filter(o=>scope({n:o.place,by:o.by})).slice(0,8).map(o=>`${o.place} — ${o.by}${o.type?', '+o.type:''}${o.plannedBy?' · '+o.plannedBy:''}`),
   rejected:(iss.frontRejected||[]).filter(f=>scope({n:f.place,by:f.by})).slice(0,6).map(f=>clip(`${f.place}: ${f.reason||f.error||''}`,160)),
   journal:(iss.journal||[]).filter(j=>nums.includes(j.n)||!j.n&&j.kind==='order'&&j.what===clip(order,160)).slice(0,8).map(j=>clip(`${j.kind}: ${j.what} — ${j.reason}${j.applied?' → '+j.applied:''}`,260)),
   strikes:(iss.strikes||[]).filter(s=>nums.includes(s.n)).map(s=>{const name=String(s.targetName||''),place=s.place||s.name||'цель не определена';return `${name&&name!==place?name+(name.includes(place)?'':' · '+place):place}: ${s.error?'ошибка — '+s.error:s.success?'поражение':'без подтверждения'}${s.ammoSpent?` (−${s.ammoSpent} ед.)`:''}`;}).slice(0,12),
   projects:(iss.events||[]).filter(e=>e.projectId).map(e=>clip(e.title,120)).slice(0,4)};
 },
 shared(iss){const me=G.player,clip=(s,k=260)=>String(s||'').replace(/\s+/g,' ').trim().slice(0,k);
  return {period:`${iss.from} — ${iss.to}`,headline:String(iss.head||''),events:(iss.events||[]).slice(0,12).map(e=>clip(String(e.title||'')+': '+String(e.text||''),260)),
   captures:(iss.front||[]).filter(f=>Front.side(me).has(f.by)&&f.state==='captured').map(f=>f.n).slice(0,16),
   lost:(iss.front||[]).filter(f=>Game.enemies(me).includes(f.by)&&f.state==='captured').map(f=>f.n).slice(0,16),
   stats:(iss.stats||[]).filter(s=>s.tag===me).map(s=>`${s.f}: ${typeof s.from==='number'?+s.from.toFixed(2):s.from} → ${typeof s.to==='number'?+s.to.toFixed(2):s.to}${s.engine?' (движок)':''}`).slice(0,10),
   corrections:(iss.journal||[]).filter(j=>!j.n).slice(0,14).map(j=>clip(`${j.kind}: ${j.what} — ${j.reason}${j.applied?' → '+j.applied:''}`,300)),
   journal:(iss.journal||[]).length,stock:typeof Strategy!=='undefined'?Math.round(Strategy.side(me).stock):null,
   model:(iss.stages||[]).map(s=>s.model).filter(Boolean).join(', ')};},
 async judge(rows,shared){
  const sys='Ты — строгий тестировщик пошаговой геополитической песочницы о войне 2022 года. Игрок отдаёт приказ свободным текстом; ИИ-ведущий описывает последствия (reported — его исходный текст, text — то, что увидел игрок после проверки); движок проверяет физику (карту, темп, снабжение, удары, экономику) и записывает поправки (journal, ops, strikes). decision — как ИИ-ведущий разобрал приказ (режим/вид/цели/условия), parts — части составного приказа. Оцени каждый приказ по фактам хода. Критерии: (1) приказ понят верно (вопрос — без последствий, план — без исполнения, условие — ждёт условия, составной приказ — исполнены все части); (2) последствия правдоподобны и соразмерны, мир реагирует; (3) нет выдуманных побед и невозможных эффектов; (4) текст игрока не противоречит фактам движка (ops, strikes, captures) и поправки уместны; (5) текст понятен игроку, без служебных и шаблонных фраз, без «undefined». Шкала: 10 — без замечаний; 8–9 — мелочи; 5–7 — заметные проблемы (поправка движка в тексте, противоречие текста и фактов, пропущенная часть приказа, шаблонный текст, цель удара не та); 0–4 — приказ сломан. Поправка движка в тексте означает, что ИИ-ведущий ошибся, — это не ok. Это альтернативная история: партия начинается 24 февраля 2022 года, дальше мир идёт по решениям игрока и ведущего. Оценивай правдоподобие на даты хода (period) и по фактам этой партии; реальные события после этих дат (кто задержан, что окружено, кто погиб) — не факты игры и не ошибка. edited:true — редактор уже исправил текст ведущего по фактам движка без поправки (штатная проверка): оценивай только text по фактам; сама правка и расхождение reported и text — не ошибка и не повод снижать оценку (если text согласован с фактами, это не «поправка движка в тексте»). planned и rejected — внутренние предложения ведущего и отказы движка: если текст игрока им не противоречит, отклонённое лишнее предложение — не более чем мелочь (−1). Вердикт ok только при оценке 8+, partial — 5–7, fail — ниже. Перечисляй конкретные проблемы. Верни строго JSON.';
  const prompt=`ОБЩЕЕ ПО ХОДУ: ${JSON.stringify(shared)}\nПРИКАЗЫ ПАРТИИ (n — номер в ходе):\n${JSON.stringify(rows.map(r=>({id:r.id,n:r.n,order:r.text,expected:r.expect,outcome:r.result})))}\nВерни {"verdicts":[{"id":"…","verdict":"ok|partial|fail","score":0-10,"problems":["коротко"],"note":"одно предложение"}]}`;
  const r=await AI.call('lite',{system:sys,prompt,temp:.2,max:4096,think:'minimal',timeout:90000});
  const list=Array.isArray(r?.data?.verdicts)?r.data.verdicts:[];
  // 2.0 beta 7: a verdict outside the scale («unrated» with 10/10, corpus #6,
  // project-04) follows the judge's own score; a missing score is no zero.
  return rows.map(x=>{const v=list.find(v=>v&&v.id===x.id)||{},score=v.score!=null&&v.score!==''&&Number.isFinite(+v.score)?Math.max(0,Math.min(10,+v.score)):null,said=String(v.verdict||'').trim().toLowerCase();
   const verdict=['ok','partial','fail'].includes(said)?said:/^(?:✅|pass|успех|ок)/u.test(said)?'ok':/^(?:🟡|partially|частич)/u.test(said)?'partial':/^(?:❌|failed|провал)/u.test(said)?'fail':score!=null?(score>=8?'ok':score>=5?'partial':'fail'):'unrated';
   return {verdict,score,problems:Array.isArray(v.problems)?v.problems.map(String).slice(0,5):[],note:String(v.note||'')};});
 },
 async run(opts={},progress=()=>{}){
  if(typeof TurnFlow!=='undefined'&&TurnFlow.running)throw Error('Дождитесь окончания хода');
  const {orders,batches}=this.plan(opts);if(!orders.length)throw Error('Набор приказов пуст');
  if(TurnFlow.replies){try{await TurnFlow.replies;}catch(_){}TurnFlow.replies=null;}
  const snapshot=JSON.stringify(G),started=new Date().toISOString(),rows=[],turns=[];this.stopped=false;
  const restore=()=>{G=JSON.parse(snapshot);if(typeof EnemyAI!=='undefined'&&EnemyAI._memo)for(const k in EnemyAI._memo)delete EnemyAI._memo[k];TurnFlow.reset();};
  Store.paused=true;
  try{
   for(const [k,b] of batches.entries()){
    if(this.stopped)break;
    restore();G.promises=[];G.drafts=b.map(o=>({k:'act',t:o.text}));
    const t0=Date.now();let iss=null,error=null;
    try{iss=await TurnFlow.run(opts.jump||'w',text=>progress(`Партия ${k+1}/${batches.length} · ${text}`));if(TurnFlow.replies){try{await TurnFlow.replies;}catch(_){}TurnFlow.replies=null;}}catch(e){error=String(e?.message||e);}
    const seconds=Math.round((Date.now()-t0)/1000),batch=b.map((o,i)=>({id:o.id,cat:o.cat,text:o.text,expect:o.expect,batch:k+1,n:i+1,error,seconds,result:iss?this.digest(iss,i+1,o.text):null}));
    const shared=iss?this.shared(iss):{error};turns.push({batch:k+1,seconds,error,...shared});
    if(iss&&opts.judge!==false){progress(`Партия ${k+1}/${batches.length} · оценка судьи`);try{const v=await this.judge(batch,shared);batch.forEach((x,i)=>Object.assign(x,v[i]));}catch(e){batch.forEach(x=>{x.verdict='unrated';x.note='Судья недоступен: '+String(e?.message||e);});}}
    else batch.forEach(x=>{x.verdict=error?'fail':'unrated';if(error)x.problems=['Ход не рассчитан: '+error];});
    rows.push(...batch);
   }
  }finally{restore();Store.paused=false;}
  return this.last={started,finished:new Date().toISOString(),player:G.player,date:G.date,version:'2.0 beta 7',rows,turns};
 },
 summary(rep){const by=k=>rep.rows.filter(r=>r.verdict===k).length,scores=rep.rows.map(r=>r.score).filter(Number.isFinite);return {total:rep.rows.length,ok:by('ok'),partial:by('partial'),fail:by('fail'),unrated:by('unrated'),avg:scores.length?+(scores.reduce((a,b)=>a+b,0)/scores.length).toFixed(1):null,errors:rep.turns.filter(t=>t.error).length};},
 markdown(rep){
  const s=this.summary(rep),cats=[...new Set(rep.rows.map(r=>r.cat))],mark={ok:'✅',partial:'🟡',fail:'❌',unrated:'⚪'};
  const out=[`# Рубеж — прогон набора приказов`,``,`Сторона: ${rep.player}, дата партии: ${rep.date}, версия: ${rep.version}. Начало: ${rep.started}, конец: ${rep.finished}.`,``,`Итог: ${s.total} приказов — ✅ ${s.ok}, 🟡 ${s.partial}, ❌ ${s.fail}, ⚪ ${s.unrated}. Средняя оценка: ${s.avg??'—'}. Ходов с ошибкой: ${s.errors}.`,``,`| Категория | ✅ | 🟡 | ❌ | ⚪ |`,`|---|---|---|---|---|`];
  for(const c of cats){const r=rep.rows.filter(x=>x.cat===c),n=k=>r.filter(x=>x.verdict===k).length;out.push(`| ${c} | ${n('ok')} | ${n('partial')} | ${n('fail')} | ${n('unrated')} |`);}
  out.push('',`## Ходы`,'');for(const t of rep.turns){out.push(`### Партия ${t.batch}: ${t.seconds} с${t.model?', модель '+t.model:''}${t.error?' — ошибка: '+t.error:''}`,'');
   const ids=rep.rows.filter(r=>r.batch===t.batch).map(r=>r.id);if(ids.length)out.push(`- Приказы: ${ids.join(', ')}`);
   if(t.headline)out.push(`- Заголовок: «${t.headline}»`);
   for(const [k,label] of [['captures','Взято'],['lost','Потеряно'],['stats','Показатели игрока'],['corrections','Общие поправки движка'],['events','События']])if(t[k]?.length)out.push(`- ${label}: ${t[k].join(k==='events'?' | ':'; ')}`);
   if(t.stock!=null)out.push(`- Ударные средства в резерве: ${t.stock} ед.`);
   if(t.journal)out.push(`- Всего поправок движка: ${t.journal}`);out.push('');}
  out.push('',`## Приказы`,'');
  for(const r of rep.rows){out.push(`### ${mark[r.verdict]||'⚪'} ${r.id} — ${r.text}`,`Ожидание: ${r.expect}`,'');
   if(r.result){out.push(`- Итог (${r.result.ok||'—'}): ${r.result.text||'—'}`);if(r.result.reported)out.push(`- Исходный текст ИИ: ${r.result.reported}`);if(r.result.details)out.push(`- Расчёт движка: ${r.result.details}`);if(r.result.intent)out.push(`- Распознано как: ${r.result.intent}`);if(r.result.decision)out.push(`- Разбор ИИ: ${r.result.decision}`);if(r.result.parts?.length)out.push(`- Части: ${r.result.parts.join(' | ')}`);
    for(const k of ['ops','planned','rejected','strikes','projects','journal','captures','lost','stats'])if(r.result[k]?.length)out.push(`- ${({ops:'Операции',planned:'План операций',rejected:'Отклонено',captures:'Взято',lost:'Потеряно',stats:'Показатели',strikes:'Удары',projects:'Программы',journal:'Поправки'})[k]}: ${r.result[k].join('; ')}`);}
   else if(r.error)out.push(`- Ошибка хода: ${r.error}`);
   out.push(`- Судья: ${r.verdict}${r.score!=null?' ('+r.score+'/10)':''}${r.note?' — '+r.note:''}${r.problems?.length?' Проблемы: '+r.problems.join('; '):''}`,'');}
  return out.join('\n');
 },
 download(rep,kind='md'){const text=kind==='json'?JSON.stringify(rep,null,1):this.markdown(rep),b=new Blob([text],{type:kind==='json'?'application/json':'text/markdown'}),a=document.createElement('a');a.href=URL.createObjectURL(b);a.download=`rubezh_corpus_${rep.player}_${rep.started.slice(0,16).replace(/[:T]/g,'-')}.${kind}`;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000);}
};
