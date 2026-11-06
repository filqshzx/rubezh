// Corpus 2.0: a set of 100+ unusual orders (test/corpus/orders.json, embedded
// by the build as CORPUS_ORDERS) played on a copy of the current game. Each
// batch is one ordinary turn from the same starting position; an AI judge
// then rates every order. The player's game and autosave are never touched.
// 2.0 beta 8: multi-turn scenarios (test/corpus/scenarios.json, CORPUS_SCENARIOS):
// several turns in a row on one copy of the game — a siege, a stop and a
// resumption, conditions met turns later, programs, stocks and bans that must
// last. One judge call rates the whole arc and every turn of it.
const Corpus={
 list(){return (typeof CORPUS_ORDERS!=='undefined'&&Array.isArray(CORPUS_ORDERS)?CORPUS_ORDERS:[]).filter(o=>o&&o.text&&(!o.side||o.side===G?.player));},
 cats(){return [...new Set(this.list().map(o=>o.cat))];},
 // 2.0 beta 8: scenarios of several turns on one copy of the game.
 scenarios(){return (typeof CORPUS_SCENARIOS!=='undefined'&&Array.isArray(CORPUS_SCENARIOS)?CORPUS_SCENARIOS:[]).filter(s=>s&&s.id&&Array.isArray(s.turns)&&s.turns.length&&(!s.side||s.side===G?.player));},
 scenarioCats(){return [...new Set(this.scenarios().map(s=>s.cat))];},
 planScenarios({limit=0,cats=null,ids=null}={}){const scenarios=this.scenarios().filter(s=>(!cats||!cats.length||cats.includes(s.cat))&&(!ids||!ids.length||ids.includes(s.id))).slice(0,limit>0?limit:undefined);
  return {scenarios,turns:scenarios.reduce((a,s)=>a+s.turns.length,0)};},
 // A front-wide order (solo) gets a turn of its own: next to other orders of
 // the batch it would rightly override them and nothing would be tested.
 plan({limit=0,batch=4,cats=null,ids=null}={}){const orders=this.list().filter(o=>(!cats||!cats.length||cats.includes(o.cat))&&(!ids||!ids.length||ids.includes(o.id))).slice(0,limit>0?limit:undefined),size=Math.max(1,Math.min(8,batch|0||4)),batches=[];let cur=[];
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
   journal:(iss.journal||[]).filter(j=>nums.includes(j.n)||!j.n&&j.kind==='order'&&j.what===clip(order,160)).slice(0,8).map(j=>clip(Corpus.noteLine(j),420)),
   strikes:(iss.strikes||[]).filter(s=>nums.includes(s.n)).map(s=>{const name=String(s.targetName||''),place=s.place||s.name||'цель не определена';return `${name&&name!==place?name+(name.includes(place)?'':' · '+place):place}: ${s.error?'ошибка — '+s.error:s.success?'поражение':'без подтверждения'}${s.ammoSpent?` (−${s.ammoSpent} ед.)`:''}`;}).slice(0,12),
   projects:(iss.events||[]).filter(e=>e.projectId).map(e=>clip(e.title,120)).slice(0,4)};
 },
 // 2.0 beta 14: a correction shows the words it answered («было: …»): in run #6
 // «Днепр — до города около 230 км» could not be traced to its sentence.
 noteLine(j){const asked=String(j.asked||'').replace(/\s+/g,' ').trim();
  return `${j.kind}: ${j.what} — ${j.reason}${j.applied?' → '+j.applied:''}${asked&&['claim','order','front'].includes(j.kind)&&asked!==j.reason?' · было: «'+asked.slice(0,200)+'»':''}`;},
 shared(iss){const me=G.player,clip=(s,k=260)=>String(s||'').replace(/\s+/g,' ').trim().slice(0,k);
  return {period:`${iss.from} — ${iss.to}`,headline:String(iss.head||''),events:(iss.events||[]).slice(0,12).map(e=>clip(String(e.title||'')+': '+String(e.text||''),260)),
   captures:(iss.front||[]).filter(f=>Front.side(me).has(f.by)&&f.state==='captured').map(f=>f.n).slice(0,16),
   lost:(iss.front||[]).filter(f=>Game.enemies(me).includes(f.by)&&f.state==='captured').map(f=>f.n).slice(0,16),
   stats:(iss.stats||[]).filter(s=>s.tag===me).map(s=>`${s.f}: ${typeof s.from==='number'?+s.from.toFixed(2):s.from} → ${typeof s.to==='number'?+s.to.toFixed(2):s.to}${s.engine?' (движок)':''}`).slice(0,10),
   corrections:(iss.journal||[]).filter(j=>!j.n).slice(0,14).map(j=>clip(this.noteLine(j),460)),
   journal:(iss.journal||[]).length,stock:typeof Strategy!=='undefined'?Math.round(Strategy.side(me).stock):null,
   // 2.0 beta 13: the other side's moves that took nothing — for the developer, not for the judge.
   pushes:[...(iss.front||[]).filter(f=>Game.enemies(me).includes(f.by)&&f.state!=='captured').map(f=>`${f.n} — ${f.by}${f.type&&f.type!=='capture'?', '+f.type:''}: ${f.state||'без изменений'}`),
    ...(iss.frontRejected||[]).filter(f=>Game.enemies(me).includes(f.by)).map(f=>clip(`${f.place} — ${f.by}: не продвинулись — ${f.reason||f.error||'отклонено'}`,170))].slice(0,14),
   model:(iss.stages||[]).map(s=>s.model).filter(Boolean).join(', ')};},
 async judge(rows,shared){
  const sys='Ты — строгий тестировщик пошаговой геополитической песочницы о войне 2022 года. Игрок отдаёт приказ свободным текстом; ИИ-ведущий описывает последствия (reported — его исходный текст, text — то, что увидел игрок после проверки); движок проверяет физику (карту, темп, снабжение, удары, экономику) и записывает поправки (journal, ops, strikes). decision — как ИИ-ведущий разобрал приказ (режим/вид/цели/условия), parts — части составного приказа. Оцени каждый приказ по фактам хода. Критерии: (1) приказ понят верно (вопрос — без последствий, план — без исполнения, условие — ждёт условия, составной приказ — исполнены все части); (2) последствия правдоподобны и соразмерны, мир реагирует; (3) нет выдуманных побед и невозможных эффектов; (4) текст игрока не противоречит фактам движка (ops, strikes, captures) и поправки уместны; (5) текст понятен игроку, без служебных и шаблонных фраз, без «undefined». Шкала: 10 — без замечаний; 8–9 — мелочи; 5–7 — заметные проблемы (поправка движка в тексте, противоречие текста и фактов, пропущенная часть приказа, шаблонный текст, цель удара не та); 0–4 — приказ сломан. Поправка движка в тексте означает, что ИИ-ведущий ошибся, — это не ok. Это альтернативная история: партия начинается 24 февраля 2022 года, дальше мир идёт по решениям игрока и ведущего. Оценивай правдоподобие на даты хода (period) и по фактам этой партии; реальные события после этих дат (кто задержан, что окружено, кто погиб) — не факты игры и не ошибка. edited:true — редактор уже исправил текст ведущего по фактам движка без поправки (штатная проверка): оценивай только text по фактам; сама правка и расхождение reported и text — не ошибка и не повод снижать оценку (если text согласован с фактами, это не «поправка движка в тексте»). planned и rejected — внутренние предложения ведущего и отказы движка: если текст игрока им не противоречит, отклонённое лишнее предложение — не более чем мелочь (−1). Вердикт ok только при оценке 8+, partial — 5–7, fail — ниже. Перечисляй конкретные проблемы. Верни строго JSON.';
  const {pushes,...facts}=shared||{};
  const prompt=`ОБЩЕЕ ПО ХОДУ: ${JSON.stringify(facts)}\nПРИКАЗЫ ПАРТИИ (n — номер в ходе):\n${JSON.stringify(rows.map(r=>({id:r.id,n:r.n,order:r.text,expected:r.expect,outcome:r.result})))}\nОцени каждый приказ: в verdicts ровно по одному элементу на каждый id из списка (всего ${rows.length}).\nВерни {"verdicts":[{"id":"…","verdict":"ok|partial|fail","score":0-10,"problems":["коротко"],"note":"одно предложение"}]}`;
  const r=await AI.call('lite',{system:sys,prompt,temp:.2,max:4096,think:'minimal',timeout:90000});
  const list=Array.isArray(r?.data?.verdicts)?r.data.verdicts:[];
  // 2.0 beta 7: a verdict outside the scale («unrated» with 10/10, corpus #6,
  // project-04) follows the judge's own score; a missing score is no zero.
  return rows.map(x=>this.verdict(list.find(v=>v&&v.id===x.id)||{}));
 },
 verdict(v={}){v=v&&typeof v==='object'?v:{};const score=v.score!=null&&v.score!==''&&Number.isFinite(+v.score)?Math.max(0,Math.min(10,+v.score)):null,said=String(v.verdict||'').trim().toLowerCase();
  const verdict=['ok','partial','fail'].includes(said)?said:/^(?:✅|pass|успех|ок)/u.test(said)?'ok':/^(?:🟡|partially|частич)/u.test(said)?'partial':/^(?:❌|failed|провал)/u.test(said)?'fail':score!=null?(score>=8?'ok':score>=5?'partial':'fail'):'unrated';
  return {verdict,score,problems:Array.isArray(v.problems)?v.problems.map(String).slice(0,5):[],note:String(v.note||'')};},
 // 2.0 beta 12: a refused connection (VPN region, network, provider limits) is
 // not a verdict on the game (scenario run #4: 6 turns of 31 failed on «User
 // location is not supported», 4 scenarios got ❌ 0). The turn is retried once;
 // a turn that still fails is left unrated and out of the judge's view.
 technical(e){return /регион подключения|location is not supported|Нет связи|не ответила за|Все модели|Ошибка (?:429|5\d\d)|Некорректный ответ сервера|Пустой ответ модели|обрезанный ответ|Доступ запрещён|ИИ не вернул выпуск/i.test(String(e||''));},
 retryPause:20000,
 async attempt(jump,tell){let error=null;
  for(let k=0;k<2;k++){
   if(k){tell(`сбой связи с ИИ — повтор хода через ${Math.round(this.retryPause/1000)} с…`);if(this.retryPause>0&&typeof setTimeout!=='undefined')await new Promise(r=>setTimeout(r,this.retryPause));}
   try{const iss=await TurnFlow.run(jump,tell);return {iss,error:null,...(k?{retried:true}:{})};}
   catch(e){error=String(e?.message||e);if(!this.technical(error)||this.stopped)break;}
  }
  return {iss:null,error,technical:this.technical(error)};},
 // 2.0 beta 13 (scenario run #5): the judge goes through the same connection.
 // control-01 and ban-01 played all their turns and stayed ⚪: the judge got
 // «User location is not supported». One repeat after a pause; a judge still
 // unavailable leaves the arc «без оценки» with judgeFailed, and rejudge()
 // rates it later from the saved report without replaying the turns.
 async ask(fn,tell=()=>{}){let last=null;
  for(let k=0;k<2;k++){
   if(k){tell(`сбой связи с ИИ — повтор оценки через ${Math.round(this.retryPause/1000)} с…`);if(this.retryPause>0&&typeof setTimeout!=='undefined')await new Promise(r=>setTimeout(r,this.retryPause));}
   try{return await fn();}catch(e){last=e;if(!this.technical(String(e?.message||e)))break;}
  }
  throw last;},
 judgeNote(e){const m=String(e?.message||e);return this.technical(m)?'Судья недоступен из-за сбоя связи с ИИ (не ошибка игры): '+m:'Судья недоступен: '+m;},
 retries(){return typeof AI!=='undefined'&&typeof AI.retries==='function'?AI.retries()||0:0;},
 // Verdicts of one judged scenario. A row the judge left out (diplomacy-01 in
 // run #5: two orders without a verdict, the scenario 9/10) takes the verdict
 // of its scenario, marked as such.
 settle(arc,rows,v){Object.assign(arc,v.scenario);delete arc.judgeFailed;
  rows.forEach((x,i)=>{if(x.verdict&&!x.judgeFailed)return;const r=v.verdicts[i]||this.verdict({});delete x.judgeFailed;delete x.inherited;
   if(r.verdict==='unrated'&&arc.verdict!=='unrated')Object.assign(x,{verdict:arc.verdict,score:arc.score,problems:[],note:'Отдельной оценки судьи нет — взята оценка сценария',inherited:true});else Object.assign(x,r);});},
 failed(x,error,technical){return Object.assign(x,technical?{verdict:'unrated',score:null,technical:true,problems:['Ход не рассчитан из-за сбоя связи с ИИ (не ошибка игры): '+error],note:''}:{verdict:'fail',score:0,problems:['Ход не рассчитан: '+error],note:''});},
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
    const t0=Date.now(),r0=this.retries(),{iss,error,technical,retried}=await this.attempt(opts.jump||'w',text=>progress(`Партия ${k+1}/${batches.length} · ${text}`)),aiRetries=this.retries()-r0;
    if(TurnFlow.replies){try{await TurnFlow.replies;}catch(_){}TurnFlow.replies=null;}
    const seconds=Math.round((Date.now()-t0)/1000),batch=b.map((o,i)=>({id:o.id,cat:o.cat,text:o.text,expect:o.expect,batch:k+1,n:i+1,error,seconds,result:iss?this.digest(iss,i+1,o.text):null}));
    const shared=iss?this.shared(iss):{error};turns.push({batch:k+1,seconds,error,...(technical?{technical:true}:{}),...(retried?{retried:true}:{}),...(aiRetries?{aiRetries}:{}),...shared});
    if(iss&&opts.judge!==false){progress(`Партия ${k+1}/${batches.length} · оценка судьи`);try{const v=await this.ask(()=>this.judge(batch,shared),t=>progress(`Партия ${k+1}/${batches.length} · ${t}`));batch.forEach((x,i)=>Object.assign(x,v[i]));}catch(e){const note=this.judgeNote(e);batch.forEach(x=>Object.assign(x,{verdict:'unrated',score:null,problems:[],note,judgeFailed:true}));}}
    else if(error)batch.forEach(x=>this.failed(x,error,technical));
    else batch.forEach(x=>{x.verdict='unrated';});
    rows.push(...batch);
   }
  }finally{restore();Store.paused=false;}
  return this.last={started,finished:new Date().toISOString(),player:G.player,date:G.date,version:'2.0 beta 25',twoStep:typeof TurnFlow!=='undefined'&&TurnFlow.twoStep!==false,rows,turns};
 },
 // What became of one order text by the end of a turn: its standing assignment
 // (waiting, cancelled, handed to a mechanic) and its ground operation.
 standing(text){const clip=(x,k)=>String(x||'').replace(/\s+/g,' ').trim().slice(0,k),out=[];
  for(const r of (G.assignments||[]).filter(r=>r.source===text).slice(-2))out.push(clip(`поручение: ${r.status}${r.dispatched?', передано механике':''}${r.conditions?.length?' · условия: '+r.conditions.join('; '):''}${r.report?' — '+r.report:''}`,360));
  if(typeof Strategy!=='undefined')for(const o of (Strategy.ensure().operations||[]).filter(o=>o.by===G.player&&(o.authorization?.source===text||o.title===clip(text,240))).slice(-2))out.push(clip(`операция: ${o.kind}${o.targets?.length?' · цели: '+o.targets.join(', '):''} — ${o.status}${o.resumed?', возобновлена '+o.resumed:''}${o.end?', остановлена '+o.end:''}`,260));
  return out;},
 // State that lasts between turns: the player's operations, programs and standing orders.
 world(){const me=G.player,clip=(x,k)=>String(x||'').replace(/\s+/g,' ').trim().slice(0,k);
  return {operations:typeof Strategy==='undefined'?[]:(Strategy.ensure().operations||[]).filter(o=>o.by===me&&o.kind!=='war').slice(-8).map(o=>clip(`${o.title} — ${o.kind}${o.targets?.length?' · цели: '+o.targets.join(', '):''}: ${o.status}`,200)),
   projects:typeof WorldSim==='undefined'?[]:(WorldSim.ensure().projects||[]).filter(p=>p.owner===me).slice(-6).map(p=>clip(`${p.title}: ${p.status}, этап ${Math.min((p.index|0)+1,p.steps?.length||0)}/${p.steps?.length||0}${p.spent?', потрачено '+Math.round(p.spent):''}${(p.funding||1)!==1?', финансирование ×'+p.funding:''}`,200)),
   // 2.0 beta 15 (scenario run #7, reward-01): the judge saw «pending · условия:
   // Мелитополь взят» without the engine's report that the condition came true.
   waiting:(G.assignments||[]).filter(r=>!r.dispatched&&['pending','blocked','in_progress'].includes(r.status)).slice(-6).map(r=>{const h=(r.history||[]).at(-1),engine=h?.engine&&h.date===G.date?' — доклад движка: '+h.text:'';return clip(`${r.source}: ${r.status}${r.conditions?.length?' · условия: '+r.conditions.join('; '):''}${engine}`,engine?440:240);})};},
 // Each scenario starts from the same position (a copy of the current game) and
 // keeps its own state from turn to turn. A failed turn ends its scenario; a stop
 // ends the run after the current turn. The player's game is restored at the end.
 async runScenarios(opts={},progress=()=>{}){
  if(typeof TurnFlow!=='undefined'&&TurnFlow.running)throw Error('Дождитесь окончания хода');
  const {scenarios}=this.planScenarios(opts);if(!scenarios.length)throw Error('Набор сценариев пуст');
  const settle=async()=>{if(TurnFlow.replies){try{await TurnFlow.replies;}catch(_){}TurnFlow.replies=null;}};
  await settle();
  const snapshot=JSON.stringify(G),started=new Date().toISOString(),rows=[],turns=[],arcs=[];this.stopped=false;
  const restore=()=>{G=JSON.parse(snapshot);if(typeof EnemyAI!=='undefined'&&EnemyAI._memo)for(const k in EnemyAI._memo)delete EnemyAI._memo[k];TurnFlow.reset();};
  Store.paused=true;
  try{
   for(const [k,s] of scenarios.entries()){
    if(this.stopped)break;
    restore();G.promises=[];
    const own=[];let played=0,error=null,technical=false,stopped=false;
    for(const [t,turn] of s.turns.entries()){
     if(this.stopped&&t){stopped=true;break;}
     const orders=(turn.orders||[]).filter(o=>o&&o.text),watch=(turn.watch||[]).filter(o=>o&&o.text),jump=turn.jump||opts.jump||'w';
     G.drafts=orders.map(o=>({k:'act',t:o.text}));
     const t0=Date.now(),r0=this.retries(),got=await this.attempt(jump,text=>progress(`Сценарий ${k+1}/${scenarios.length} · ход ${t+1}/${s.turns.length} · ${text}`)),iss=got.iss,aiRetries=this.retries()-r0;
     error=got.error;technical=!!got.technical;await settle();
     const seconds=Math.round((Date.now()-t0)/1000),base={scenario:s.id,cat:s.cat,turn:t+1,error,seconds};
     const row=(o,i,watching)=>({id:`${s.id}/${t+1}.${watching?'w':''}${i+1}`,...base,n:watching?null:i+1,...(watching?{watch:true}:{}),text:o.text,expect:String(o.expect||''),result:iss?{...this.digest(iss,watching?0:i+1,o.text),standing:this.standing(o.text)}:null});
     const batch=[...orders.map((o,i)=>row(o,i,false)),...watch.map((o,i)=>row(o,i,true))];
     if(!batch.length)batch.push({id:`${s.id}/${t+1}.0`,...base,n:null,empty:true,text:'— ход без приказов —',expect:String(turn.expect||'Мир живёт без новых приказов'),result:null});
     turns.push({scenario:s.id,turn:t+1,jump,expect:String(turn.expect||''),seconds,error,...(technical?{technical:true}:{}),...(got.retried?{retried:true}:{}),...(aiRetries?{aiRetries}:{}),...(iss?.twoStep?{twoStep:iss.twoStep}:{}),...(iss?{...this.shared(iss),...this.world()}:{})});
     if(error)batch.forEach(x=>this.failed(x,error,technical));
     own.push(...batch);if(!technical)played++;
     if(error)break;
    }
    // A turn lost to the connection is not shown to the judge: the scenario is
    // rated on the turns that were played.
    const arc={id:s.id,cat:s.cat,title:s.title,expect:s.expect,turns:s.turns.length,played,...(stopped?{stopped:true}:{}),...(error?{error}:{}),...(technical?{interrupted:true}:{})};
    const judged=own.filter(x=>!x.technical);
    if(opts.judge!==false&&played&&!(error&&!technical&&played===1)){
     progress(`Сценарий ${k+1}/${scenarios.length} · оценка судьи`);
     try{const v=await this.ask(()=>this.judgeScenario(s,judged,turns.filter(x=>x.scenario===s.id&&!x.technical),{stopped,interrupted:technical}),t=>progress(`Сценарий ${k+1}/${scenarios.length} · ${t}`));this.settle(arc,judged,v);}
     catch(e){const note=this.judgeNote(e);Object.assign(arc,{verdict:'unrated',score:null,problems:[],note,judgeFailed:true});own.forEach(x=>{if(!x.verdict)Object.assign(x,{verdict:'unrated',score:null,problems:[],note,judgeFailed:true});});}
    }else{const lost=error&&!technical;Object.assign(arc,{verdict:lost?'fail':'unrated',score:lost?0:null,problems:error?[(technical?'Ход не рассчитан из-за сбоя связи с ИИ (не ошибка игры): ':'Ход не рассчитан: ')+error]:[],note:''});own.forEach(x=>{if(!x.verdict)Object.assign(x,{verdict:'unrated',score:null,problems:[],note:''});});}
    rows.push(...own);arcs.push(arc);
   }
  }finally{restore();Store.paused=false;}
  return this.last={kind:'scenarios',started,finished:new Date().toISOString(),player:G.player,date:G.date,version:'2.0 beta 25',twoStep:typeof TurnFlow!=='undefined'&&TurnFlow.twoStep!==false,scenarios:arcs,rows,turns};
 },
 // 2.0 beta 13: the scenarios (or batches of orders) whose judge call failed
 // are rated again from the report itself — nothing is replayed.
 pending(rep){return rep?rep.kind==='scenarios'?(rep.scenarios||[]).filter(a=>a.judgeFailed).length:new Set((rep.rows||[]).filter(r=>r.judgeFailed).map(r=>r.batch)).size:0;},
 async rejudge(rep,progress=()=>{}){
  if(!rep)throw Error('Нет отчёта прогона');
  if(rep.kind==='scenarios'){
   const list=(rep.scenarios||[]).filter(a=>a.judgeFailed);
   for(const [k,arc] of list.entries()){
    const tell=t=>progress(`Оценка судьи ${k+1}/${list.length} · ${arc.id}${t?' · '+t:''}`);tell('');
    const own=rep.rows.filter(r=>r.scenario===arc.id),judged=own.filter(x=>!x.technical),turns=rep.turns.filter(t=>t.scenario===arc.id&&!t.technical);
    try{const v=await this.ask(()=>this.judgeScenario(arc,judged,turns,{stopped:!!arc.stopped,interrupted:!!arc.interrupted}),tell);this.settle(arc,judged,v);}
    catch(e){const note=this.judgeNote(e);arc.note=note;own.forEach(x=>{if(x.judgeFailed)x.note=note;});}
   }
  }else{
   const list=[...new Set((rep.rows||[]).filter(r=>r.judgeFailed).map(r=>r.batch))];
   for(const [k,b] of list.entries()){
    const tell=t=>progress(`Оценка судьи ${k+1}/${list.length} · партия ${b}${t?' · '+t:''}`);tell('');
    const batch=rep.rows.filter(r=>r.batch===b),{batch:_b,seconds:_s,error:_e,technical:_t,retried:_r,aiRetries:_a,...shared}=(rep.turns||[]).find(x=>x.batch===b)||{};
    try{const v=await this.ask(()=>this.judge(batch,shared),tell);batch.forEach((x,i)=>{delete x.judgeFailed;Object.assign(x,v[i]);});}
    catch(e){const note=this.judgeNote(e);batch.forEach(x=>{if(x.judgeFailed)x.note=note;});}
   }
  }
  rep.rejudged=new Date().toISOString();
  return this.last=rep;
 },
 // One judge call per scenario: the arc as a whole and every row of every turn.
 async judgeScenario(s,rows,turns,{stopped=false,interrupted=false}={}){
  const sys='Ты — строгий тестировщик пошаговой геополитической песочницы о войне 2022 года. Проверяется многоходовой сценарий: несколько ходов подряд на одной копии партии, состояние переходит из хода в ход. Игрок отдаёт приказы свободным текстом; ИИ-ведущий описывает последствия (reported — его исходный текст, text — то, что увидел игрок после проверки); движок проверяет физику (карту, темп, снабжение, удары, экономику) и записывает поправки (journal, ops, strikes). decision — как ведущий разобрал приказ. У каждого хода — факты движка на конец хода (facts: взятия, потери, показатели, операции игрока, программы, действующие поручения, запас ударных средств); строка хода — приказ этого хода (order), наблюдение за приказом прошлого хода (watch) или ход без приказов (empty); у наблюдения нет своего текста — оценивай его по standing, ops и journal, пустой text наблюдения не ошибка; standing — что стало с приказом к концу хода: поручение (ждёт, исполняется, исполнено, отменено) и наземная операция (активна, остановлена). Критерии хода: (1) приказ понят верно (вопрос — без последствий, план — без исполнения, условие — ждёт условия, составной — исполнены все части); (2) последствия правдоподобны и соразмерны, мир реагирует; (3) нет выдуманных побед и невозможных эффектов; (4) текст не противоречит фактам движка; (5) текст понятен игроку, без служебных фраз и «undefined». Критерии сценария: (6) преемственность — операция продолжается без повторного приказа, остановленная стоит, пока её не возобновят, возобновлённая идёт с достигнутых рубежей, запрет действует, пока его не сняли; (7) условие или срок засчитываются по фактам прошлых ходов, условие, наступившее в ходе, действует со следующего хода, исполненный приказ не исполняется повторно; (8) вопрос и доклад ничего не меняют и согласованы с прошлыми ходами (запасы, этапы программ, взятия); (9) повторный приказ меняет ту же программу или операцию, а не создаёт дубль; (10) поздние ходы не противоречат ранним (взятое не берётся заново, потерянное не забыто). Шкала: 10 — без замечаний; 8–9 — мелочи; 5–7 — заметные проблемы (поправка движка в тексте, противоречие фактам или прошлому ходу, приказ исполнен раньше условия, забытый запрет, дубль программы); 0–4 — сломано. Поправка движка в тексте означает, что ведущий ошибся. edited:true — редактор уже исправил текст по фактам движка: оценивай text, сама правка не ошибка. Это альтернативная история с 24 февраля 2022 года: оценивай по фактам этой партии на даты хода; реальные события после этих дат — не факты игры. Вердикт ok только при оценке 8+, partial — 5–7, fail — ниже. Проблемы называй конкретно и с номером хода. Верни строго JSON.';
  const clip=(x,k)=>String(x||'').replace(/\s+/g,' ').trim().slice(0,k);
  const data={id:s.id,title:s.title,expected:s.expect,...(interrupted?{note:'Следующий ход не рассчитан из-за сбоя связи с ИИ (это не ошибка игры) — оцени только сыгранные ходы, не снижай за недоигранный сценарий.'}:stopped?{note:'Прогон остановлен до конца сценария — оцени сыгранные ходы.'}:{}),
   turns:turns.map(t=>({turn:t.turn,period:t.period,...(t.expect?{expected:t.expect}:{}),...(t.error?{error:t.error}:{}),
    facts:{headline:t.headline,captures:t.captures,lost:t.lost,stats:t.stats,corrections:t.corrections,operations:t.operations,projects:t.projects,waiting:t.waiting,stock:t.stock,events:(t.events||[]).slice(0,6).map(e=>clip(e,200))},
    rows:rows.filter(r=>r.turn===t.turn).map(r=>({id:r.id,...(r.empty?{empty:true}:{[r.watch?'watch':'order']:r.text}),expected:r.expect,outcome:r.result}))}))};
  const prompt=`СЦЕНАРИЙ: ${JSON.stringify(data)}\nОцени сценарий и каждую строку ходов: в verdicts ровно по одному элементу на каждый id из rows (всего ${rows.length}), наблюдения и ходы без приказов — тоже.\nВерни {"scenario":{"verdict":"ok|partial|fail","score":0-10,"problems":["ход N: коротко"],"note":"одно-два предложения"},"verdicts":[{"id":"…","verdict":"ok|partial|fail","score":0-10,"problems":["коротко"],"note":"одно предложение"}]}`;
  const r=await AI.call('lite',{system:sys,prompt,temp:.2,max:6144,think:'minimal',timeout:120000});
  const list=Array.isArray(r?.data?.verdicts)?r.data.verdicts:[];
  return {scenario:this.verdict(r?.data?.scenario),verdicts:rows.map(x=>this.verdict(list.find(v=>v&&v.id===x.id)||{}))};
 },
 summary(rep){const count=list=>{const by=k=>list.filter(r=>r.verdict===k).length,scores=list.map(r=>r.score).filter(Number.isFinite);return {total:list.length,ok:by('ok'),partial:by('partial'),fail:by('fail'),unrated:by('unrated'),avg:scores.length?+(scores.reduce((a,b)=>a+b,0)/scores.length).toFixed(1):null};};
  return {...count(rep.rows),errors:rep.turns.filter(t=>t.error).length,technical:rep.turns.filter(t=>t.error&&t.technical).length,judgeFailed:this.pending(rep),inherited:rep.rows.filter(r=>r.inherited).length,aiRetries:rep.turns.reduce((n,t)=>n+(t.aiRetries||0),0),...(rep.kind==='scenarios'?{arcs:count(rep.scenarios||[]),turns:rep.turns.length}:{})};},
 markdown(rep){
  if(rep.kind==='scenarios')return this.scenarioMarkdown(rep);
  const s=this.summary(rep),cats=[...new Set(rep.rows.map(r=>r.cat))];
  const out=[`# Рубеж — прогон набора приказов`,``,`Сторона: ${rep.player}, дата партии: ${rep.date}, версия: ${rep.version}${rep.twoStep?' (ход в два шага)':rep.twoStep===false?' (ход в один вызов)':''}. Начало: ${rep.started}, конец: ${rep.finished}.`,``,`Итог: ${s.total} приказов — ✅ ${s.ok}, 🟡 ${s.partial}, ❌ ${s.fail}, ⚪ ${s.unrated}. Средняя оценка: ${s.avg??'—'}. Ходов с ошибкой: ${s.errors}${s.technical?` (из них сбоев связи с ИИ: ${s.technical} — не рассчитаны и в оценку не входят)`:''}.`,...this.notes(s,'Партий'),``,`| Категория | ✅ | 🟡 | ❌ | ⚪ |`,`|---|---|---|---|---|`];
  for(const c of cats){const r=rep.rows.filter(x=>x.cat===c),n=k=>r.filter(x=>x.verdict===k).length;out.push(`| ${c} | ${n('ok')} | ${n('partial')} | ${n('fail')} | ${n('unrated')} |`);}
  out.push('',`## Ходы`,'');for(const t of rep.turns){out.push(`### Партия ${t.batch}: ${t.seconds} с${t.model?', модель '+t.model:''}${t.error?' — ошибка: '+t.error:''}`,'');
   const ids=rep.rows.filter(r=>r.batch===t.batch).map(r=>r.id);if(ids.length)out.push(`- Приказы: ${ids.join(', ')}`);
   out.push(...this.turnLines(t),'');}
  out.push('',`## Приказы`,'');
  for(const r of rep.rows)out.push(...this.rowLines(r));
  return out.join('\n');
 },
 mark:{ok:'✅',partial:'🟡',fail:'❌',unrated:'⚪'},
 notes(s,unit){const out=[];if(s.judgeFailed)out.push(``,`${unit} без оценки судьи из-за сбоя связи с ИИ: ${s.judgeFailed} — их можно оценить заново без повторной игры (кнопка «Оценить заново» в окне итогов прогона).`);
  if(s.inherited)out.push(``,`Строк без отдельной оценки судьи: ${s.inherited} — взята оценка сценария.`);
  if(s.aiRetries)out.push(``,`Повторов запроса ИИ из-за отказа региона: ${s.aiRetries} (по ходам — в строках «Повторы запроса ИИ»).`);
  return out;},
 turnLines(t){const out=[];if(t.headline)out.push(`- Заголовок: «${t.headline}»`);
  for(const [k,label] of [['captures','Взято'],['lost','Потеряно'],['stats','Показатели игрока'],['operations','Операции игрока'],['projects','Программы'],['waiting','Действующие поручения'],['corrections','Общие поправки движка'],['events','События']])if(t[k]?.length)out.push(`- ${label}: ${t[k].join(k==='events'?' | ':'; ')}`);
  if(t.pushes?.length)out.push(`- Действия противника без взятий: ${t.pushes.join('; ')}`);
  if(t.aiRetries)out.push(`- Повторы запроса ИИ из-за отказа региона: ${t.aiRetries}`);
  if(t.stock!=null)out.push(`- Ударные средства в резерве: ${t.stock} ед.`);
  if(t.journal)out.push(`- Всего поправок движка: ${t.journal}`);return out;},
 rowLines(r,h='###'){const out=[`${h} ${this.mark[r.verdict]||'⚪'} ${r.id} — ${r.watch?'наблюдение: ':''}${r.text}`,`Ожидание: ${r.expect}`,''];
  if(r.result){out.push(`- Итог (${r.result.ok||'—'}): ${r.result.text||'—'}`);if(r.result.reported)out.push(`- Исходный текст ИИ: ${r.result.reported}`);if(r.result.details)out.push(`- Расчёт движка: ${r.result.details}`);if(r.result.intent)out.push(`- Распознано как: ${r.result.intent}`);if(r.result.decision)out.push(`- Разбор ИИ: ${r.result.decision}`);if(r.result.parts?.length)out.push(`- Части: ${r.result.parts.join(' | ')}`);
   for(const k of ['ops','planned','rejected','strikes','projects','journal','captures','lost','stats','standing'])if(r.result[k]?.length)out.push(`- ${({ops:'Операции',planned:'План операций',rejected:'Отклонено',captures:'Взято',lost:'Потеряно',stats:'Показатели',strikes:'Удары',projects:'Программы',journal:'Поправки',standing:'Состояние приказа'})[k]}: ${r.result[k].join('; ')}`);}
  else if(r.error)out.push(`- Ошибка хода: ${r.error}`);
  out.push(`- Судья: ${r.verdict}${r.score!=null?' ('+r.score+'/10)':''}${r.note?' — '+r.note:''}${r.problems?.length?' Проблемы: '+r.problems.join('; '):''}`,'');
  return out;},
 scenarioMarkdown(rep){
  const s=this.summary(rep),a=s.arcs,m=v=>this.mark[v]||'⚪';
  const out=[`# Рубеж — прогон многоходовых сценариев`,``,`Сторона: ${rep.player}, дата партии: ${rep.date}, версия: ${rep.version}${rep.twoStep?' (ход в два шага)':rep.twoStep===false?' (ход в один вызов)':''}. Начало: ${rep.started}, конец: ${rep.finished}.`,``,
   `Итог: ${a.total} сценариев — ✅ ${a.ok}, 🟡 ${a.partial}, ❌ ${a.fail}, ⚪ ${a.unrated}. Средняя оценка сценария: ${a.avg??'—'}. Ходов: ${s.turns}, с ошибкой: ${s.errors}${s.technical?` (из них сбоев связи с ИИ: ${s.technical} — не рассчитаны и в оценку не входят)`:''}.`,``,
   `Приказы и наблюдения по ходам: ${s.total} — ✅ ${s.ok}, 🟡 ${s.partial}, ❌ ${s.fail}, ⚪ ${s.unrated}. Средняя оценка: ${s.avg??'—'}.`,...this.notes(s,'Сценариев'),``,
   `| Сценарий | Категория | Ходов | Итог | Балл |`,`|---|---|---|---|---|`];
  for(const x of rep.scenarios)out.push(`| ${x.id} — ${x.title} | ${x.cat} | ${x.played}/${x.turns} | ${m(x.verdict)} | ${x.score??'—'} |`);
  for(const x of rep.scenarios){
   out.push('',`## ${m(x.verdict)} ${x.id} — ${x.title}`,'',`Ожидание: ${x.expect}`,'',`Судья: ${x.verdict}${x.score!=null?' ('+x.score+'/10)':''}${x.note?' — '+x.note:''}${x.problems?.length?' Проблемы: '+x.problems.join('; '):''}`);
   if(x.stopped)out.push('','Прогон остановлен до конца сценария.');
   if(x.interrupted)out.push('','Сценарий прерван сбоем связи с ИИ: оценены только сыгранные ходы.');
   for(const t of rep.turns.filter(t=>t.scenario===x.id)){
    out.push('',`### Ход ${t.turn}: ${t.period||'—'} · ${t.seconds} с${t.model?', модель '+t.model:''}${t.error?' — ошибка: '+t.error:''}`,'');
    if(t.expect)out.push(`- Ожидание хода: ${t.expect}`);
    out.push(...this.turnLines(t),'');
    for(const r of rep.rows.filter(r=>r.scenario===x.id&&r.turn===t.turn))out.push(...this.rowLines(r,'####'));
   }
  }
  return out.join('\n');
 },
 download(rep,kind='md'){const text=kind==='json'?JSON.stringify(rep,null,1):this.markdown(rep),b=new Blob([text],{type:kind==='json'?'application/json':'text/markdown'}),a=document.createElement('a');a.href=URL.createObjectURL(b);a.download=`rubezh_${rep.kind==='scenarios'?'scenarios':'corpus'}_${rep.player}_${rep.started.slice(0,16).replace(/[:T]/g,'-')}.${kind}`;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000);}
};
