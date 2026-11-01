// Corpus 2.0: a set of 100+ unusual orders (test/corpus/orders.json, embedded
// by the build as CORPUS_ORDERS) played on a copy of the current game. Each
// batch is one ordinary turn from the same starting position; an AI judge
// then rates every order. The player's game and autosave are never touched.
const Corpus={
 list(){return (typeof CORPUS_ORDERS!=='undefined'&&Array.isArray(CORPUS_ORDERS)?CORPUS_ORDERS:[]).filter(o=>o&&o.text&&(!o.side||o.side===G?.player));},
 cats(){return [...new Set(this.list().map(o=>o.cat))];},
 plan({limit=0,batch=4,cats=null}={}){const orders=this.list().filter(o=>!cats||!cats.length||cats.includes(o.cat)).slice(0,limit>0?limit:undefined),size=Math.max(1,Math.min(8,batch|0||4)),batches=[];for(let i=0;i<orders.length;i+=size)batches.push(orders.slice(i,i+size));return {orders,batches};},
 // Short factual digest of one order's outcome for the judge and the report.
 digest(iss,n,base){
  const r=(iss.results||[]).find(x=>x.n===n)||{},me=G.player,clip=(s,k=400)=>String(s||'').replace(/\s+/g,' ').trim().slice(0,k);
  return {ok:r.ok||'',text:clip(r.text,700),details:clip(r.details,400),
   journal:(iss.journal||[]).filter(j=>j.n===n||!j.n).slice(0,8).map(j=>clip(`${j.kind}: ${j.what} — ${j.reason}${j.applied?' → '+j.applied:''}`,240)),
   captures:(iss.front||[]).filter(f=>f.by===me&&f.state==='captured').map(f=>f.n).slice(0,12),
   lost:(iss.front||[]).filter(f=>f.by!==me&&f.state==='captured'&&Game.enemies(me).includes(f.by)).map(f=>f.n).slice(0,12),
   stats:(iss.stats||[]).filter(s=>s.tag===me).map(s=>`${s.f}: ${typeof s.from==='number'?+s.from.toFixed(2):s.from} → ${typeof s.to==='number'?+s.to.toFixed(2):s.to}`).slice(0,8),
   strikes:(iss.strikes||[]).filter(s=>s.n===n).map(s=>`${s.place||s.name}: ${s.error?'ошибка — '+s.error:s.success?'поражение':'без подтверждения'}`).slice(0,6),
   projects:(iss.events||[]).filter(e=>e.projectId).map(e=>clip(e.title,120)).slice(0,4)};
 },
 shared(iss){return {headline:String(iss.head||''),events:(iss.events||[]).slice(0,10).map(e=>String(e.title||'')+': '+String(e.text||'').replace(/\s+/g,' ').slice(0,220)),journal:(iss.journal||[]).length,model:(iss.stages||[]).map(s=>s.model).filter(Boolean).join(', ')};},
 async judge(rows,shared){
  const sys='Ты — строгий тестировщик пошаговой геополитической песочницы о войне 2022 года. Игрок отдаёт приказ свободным текстом; ИИ-ведущий описывает последствия; движок проверяет физику (карту, темп, снабжение, экономику) и записывает поправки. Оцени каждый приказ по фактам хода. Критерии: (1) приказ понят верно (вопрос — без последствий, план — без исполнения, условие — ждёт условия); (2) последствия правдоподобны и соразмерны, мир реагирует; (3) нет выдуманных побед и невозможных эффектов; (4) поправки движка уместны, а не ломают разумный приказ; (5) текст понятен игроку, без служебных фраз. Верни строго JSON.';
  const prompt=`ОБЩЕЕ ПО ХОДУ: ${JSON.stringify(shared)}\nПРИКАЗЫ ПАРТИИ (n — номер в ходе):\n${JSON.stringify(rows.map(r=>({id:r.id,n:r.n,order:r.text,expected:r.expect,outcome:r.result})))}\nВерни {"verdicts":[{"id":"…","verdict":"ok|partial|fail","score":0-10,"problems":["коротко"],"note":"одно предложение"}]}`;
  const r=await AI.call('lite',{system:sys,prompt,temp:.2,max:4096,think:'minimal',timeout:90000});
  const list=Array.isArray(r?.data?.verdicts)?r.data.verdicts:[];
  return rows.map(x=>{const v=list.find(v=>v&&v.id===x.id)||{};return {verdict:['ok','partial','fail'].includes(v.verdict)?v.verdict:'unrated',score:Number.isFinite(+v.score)?Math.max(0,Math.min(10,+v.score)):null,problems:Array.isArray(v.problems)?v.problems.map(String).slice(0,5):[],note:String(v.note||'')};});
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
    const seconds=Math.round((Date.now()-t0)/1000),batch=b.map((o,i)=>({id:o.id,cat:o.cat,text:o.text,expect:o.expect,n:i+1,error,seconds,result:iss?this.digest(iss,i+1):null}));
    const shared=iss?this.shared(iss):{error};turns.push({batch:k+1,seconds,error,...shared});
    if(iss&&opts.judge!==false){progress(`Партия ${k+1}/${batches.length} · оценка судьи`);try{const v=await this.judge(batch,shared);batch.forEach((x,i)=>Object.assign(x,v[i]));}catch(e){batch.forEach(x=>{x.verdict='unrated';x.note='Судья недоступен: '+String(e?.message||e);});}}
    else batch.forEach(x=>{x.verdict=error?'fail':'unrated';if(error)x.problems=['Ход не рассчитан: '+error];});
    rows.push(...batch);
   }
  }finally{restore();Store.paused=false;}
  return this.last={started,finished:new Date().toISOString(),player:G.player,date:G.date,version:'2.0 beta',rows,turns};
 },
 summary(rep){const by=k=>rep.rows.filter(r=>r.verdict===k).length,scores=rep.rows.map(r=>r.score).filter(Number.isFinite);return {total:rep.rows.length,ok:by('ok'),partial:by('partial'),fail:by('fail'),unrated:by('unrated'),avg:scores.length?+(scores.reduce((a,b)=>a+b,0)/scores.length).toFixed(1):null,errors:rep.turns.filter(t=>t.error).length};},
 markdown(rep){
  const s=this.summary(rep),cats=[...new Set(rep.rows.map(r=>r.cat))],mark={ok:'✅',partial:'🟡',fail:'❌',unrated:'⚪'};
  const out=[`# Рубеж — прогон набора приказов`,``,`Сторона: ${rep.player}, дата партии: ${rep.date}, версия: ${rep.version}. Начало: ${rep.started}, конец: ${rep.finished}.`,``,`Итог: ${s.total} приказов — ✅ ${s.ok}, 🟡 ${s.partial}, ❌ ${s.fail}, ⚪ ${s.unrated}. Средняя оценка: ${s.avg??'—'}. Ходов с ошибкой: ${s.errors}.`,``,`| Категория | ✅ | 🟡 | ❌ | ⚪ |`,`|---|---|---|---|---|`];
  for(const c of cats){const r=rep.rows.filter(x=>x.cat===c),n=k=>r.filter(x=>x.verdict===k).length;out.push(`| ${c} | ${n('ok')} | ${n('partial')} | ${n('fail')} | ${n('unrated')} |`);}
  out.push('',`## Ходы`,'');for(const t of rep.turns)out.push(`- Партия ${t.batch}: ${t.seconds} с${t.model?', модель '+t.model:''}${t.error?' — ошибка: '+t.error:''}${t.headline?' — «'+t.headline+'»':''}${t.journal?' · поправок движка: '+t.journal:''}`);
  out.push('',`## Приказы`,'');
  for(const r of rep.rows){out.push(`### ${mark[r.verdict]||'⚪'} ${r.id} — ${r.text}`,`Ожидание: ${r.expect}`,'');
   if(r.result){out.push(`- Итог (${r.result.ok||'—'}): ${r.result.text||'—'}`);if(r.result.details)out.push(`- Расчёт движка: ${r.result.details}`);for(const k of ['captures','lost','stats','strikes','projects','journal'])if(r.result[k]?.length)out.push(`- ${({captures:'Взято',lost:'Потеряно',stats:'Показатели',strikes:'Удары',projects:'Программы',journal:'Поправки'})[k]}: ${r.result[k].join('; ')}`);}
   else if(r.error)out.push(`- Ошибка хода: ${r.error}`);
   out.push(`- Судья: ${r.verdict}${r.score!=null?' ('+r.score+'/10)':''}${r.note?' — '+r.note:''}${r.problems?.length?' Проблемы: '+r.problems.join('; '):''}`,'');}
  return out.join('\n');
 },
 download(rep,kind='md'){const text=kind==='json'?JSON.stringify(rep,null,1):this.markdown(rep),b=new Blob([text],{type:kind==='json'?'application/json':'text/markdown'}),a=document.createElement('a');a.href=URL.createObjectURL(b);a.download=`rubezh_corpus_${rep.player}_${rep.started.slice(0,16).replace(/[:T]/g,'-')}.${kind}`;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000);}
};
