// TurnFlow v7: AI proposals -> dry-run/repair -> committed control -> verified reporting.
// No reported success can paint land. Front.own remains the sole ownership authority.
const TurnFlow={
 claim(s){return /захват|захвач|взят|взял|взяли|заня[лт]|освобожд|падени|пал\b|капитул|переш(?:[её]л|л[аи])|перешед|отбит|отвоев|установ.*контрол|контролир|под\s+(?:полны[йм]|контрол|охран)|контроль\s+над|очистили|разгром.*гарниз|установлен.*(?:контрол|лини|рубеж)|отведен|отведены|отвел|отвели|осад|окруж|кольцо.*сомк|отрезан.*снабж/i.test(String(s||''));},
 military(s){return /фронт|во[йе]н|войск|вс\s*(?:рф|у)|гарнизон|наступ|контрудар|контратак|отступ|отвод|бо[йеё]|сво|оккуп|лнр|днр|оборон|штурм|снабжен|азовстал|захват|захвач|взят|освобожд|мариуп|аэс|осад|окруж|капитул|контроль\s+над/i.test(String(s||''));},
 // Alias table of all towns, built once: normalized stems and ending sets.
 _aliases(){const towns=Front.F.towns;if(this._at?.n===towns.length)return this._at.list;
  const basic=new Set(['','а','я','е','и','у','ю','ом','ем','ами','ями','ов','ев','ье','ья','ью'].map(Front.norm)),adjective=new Set([...basic,...['ой','ою','ую','ая','еи','ого','ому','ых','ии','ие','их'].map(Front.norm)]);
  const list=towns.map(q=>({q,key:Front.norm(q[0]),multi:/[\s-]/.test(q[0]),al:[q[0],...q[4].split('|')].map(raw=>{const a=Front.norm(raw);if(a.length<4)return null;const feminine=/(?:а|я)$/.test(a),adjectival=/(?:ая|яя|ии)$/.test(a);return {a,stem:a.replace(/(?:ая|яя|ии|а|я)$/,''),ends:feminine||adjectival?adjective:basic};}).filter(Boolean)}));
  this._at={n:towns.length,list};return list;
 },
 targets(text){
  Front.ensure();text=String(text);
  // The newspaper asks the same texts again on every tab switch: memoize per save state.
  const sig=(G.front.objectives||[]).map(o=>o.name).join('|')+'#'+Object.keys(G.C||{}).length;
  if(this._memo?.g!==G||this._memo.sig!==sig)this._memo={g:G,sig,map:new Map()};
  const hit=this._memo.map.get(text);if(hit)return hit.map(t=>({...t}));
  const raw=text;for(const c of Object.values(G.C||{}))if(c.L&&c.L.includes(' '))text=text.replaceAll(c.L,'');
  const tokens=(text.match(/[\p{L}\p{N}]+/gu)||[]).map(x=>Front.norm(x)),found=new Map(),known=new Set((G.front.objectives||[]).map(o=>Front.norm(o.name))),byPre=new Map();
  tokens.forEach((w,i)=>{const k=w.slice(0,2);if(!byPre.has(k))byPre.set(k,[]);byPre.get(k).push(i);});
  for(const {q,key,multi,al} of this._aliases()){if(q[3]<3000&&!known.has(key))continue;
   const hits=[];
   const match=al.some(({a,stem,ends})=>{const cand=byPre.get(stem.slice(0,2));
    const h=cand?cand.filter(i=>{const w=tokens[i];if(!w.startsWith(stem)||!ends.has(w.slice(stem.length)))return false;const before=tokens.slice(Math.max(0,i-3),i).join(' ');if(stem==='днепр'&&/рек|берег|форсир|переправ|через|за$/.test(before)&&!/город/.test(before))return false;return true;}):[];
    if(h.length){hits.push(...h);return true;}
    // Geographic adjectives count only with a local operational noun. A
    // nationality (e.g. «украинской армии») never supplies a city target.
    if(cand&&a!=='украинск'&&cand.some(i=>{const w=tokens[i];return w.startsWith(stem)&&['скои','ская','скую','ском','ского','скому','ских','ские'].includes(w.slice(stem.length))&&tokens.slice(i+1,i+3).some(n=>/^(?:направлен|операци|наступательн|оборонительн|раион|участ)/.test(n));}))return true;
    if(!multi)return false;
    for(let i=0;i<tokens.length;i++){if(!stem.startsWith(tokens[i])&&!tokens[i].startsWith(stem))continue;for(let count=2;count<=4&&i+count<=tokens.length;count++){const w=tokens.slice(i,i+count).join('');if(w.startsWith(stem)&&ends.has(w.slice(stem.length)))return true;}}
    return false;
   });
   if(!match)continue;const old=found.get(key);if(!old||q[3]>old.pop)found.set(key,{name:q[0],lon:q[1],lat:q[2],pop:q[3],hits});
  }
  // One word names one town: «Донецк» is the city, not also the village Донецкий.
  const all=[...found.entries()];for(const [k,t] of all)if(t.hits.length&&all.some(([k2,u])=>k2!==k&&u.pop>t.pop&&u.hits.length&&t.hits.every(i=>u.hits.includes(i))))found.delete(k);
  for(const t of found.values())delete t.hits;
  if(/заэс|запорожск.*(?:аэс|атомн)/i.test(text)){const t=Front.find('ЗАЭС');if(t)found.set('заэс',t);}
  const out=[...found.values()].slice(0,10);if(this._memo.map.size>800)this._memo.map.clear();this._memo.map.set(raw,out);return out.map(t=>({...t}));
 },
 status(t,by){return Combat.state(t,by||G.player,{})||{status:'inactive',name:t.name};},
 statusAt(t,by,date){if(!date||date>=G.date)return this.status(t,by);const rows=(G.front.cityHistory||[]).filter(h=>Front.norm(h.name)===Front.norm(t.name)&&h.date<=date).sort((a,b)=>a.date.localeCompare(b.date));const h=rows.at(-1);if(!h)return {status:'inactive',name:t.name};if(h.status==='captured')return {status:Front.side(by||G.player).has(h.by)?'captured':'inactive',defender:h.by,name:t.name};return h.by===(by||G.player)?{status:h.status,defender:'защитник',name:t.name}:{status:'inactive',name:t.name};},
 reset(){Front._g=null;Combat.invalidate();Front.ensure();},
 // «Обороняющиеся сохранили контроль», «взять не удалось» — not a claim of capture.
 negated(s){return /обороняющ\S*\s+(?:сохранил|сохраня|удерж|продолжа|отбил|отраз)|не\s+(?:удалось|смогл|был[аио]?\s+взят|взят|взял|захвач|занят|пал)|сохранил[аи]?\s+контрол|сохраня[ею]т\s+контрол|отбил[аи]?\s+(?:атак|штурм|наступ|попытк)|отражен|отразил/i.test(String(s||''));},
 claims(d){const out=[];for(const e of [...(d.events||[]),...(d.markers||[])]){const text=(e.title||'')+' '+(e.text||'');if(!this.claim(text))continue;const by=Game.tag(e.tag)||(e.tags||[]).map(t=>Game.tag(t)).find(t=>Game.enemies(t).length)||G.player;
  const claimed=[e.title||'',...String(e.text||'').split(/(?<=[.!?])\s+|\n+/)].filter(x=>this.claim(x)&&!this.negated(x)).join(' ');if(!claimed)continue;
  for(const t of this.targets(claimed)){const key=Front.norm(t.name)+'_'+by;if(out.some(x=>x.key===key))continue;const need=/осад|окруж|кольц/i.test(text)&&!/взят|падени|капитул|захват|контрол/i.test(text)?'encircled':'captured';out.push({key,t,by,need,date:/^\d{4}-\d{2}-\d{2}$/.test(e.date||'')?e.date:null});}}return out.slice(0,20);},
 preview(d,end){
  const live=G,clone=JSON.parse(JSON.stringify(G)),wasPreview=Front._preview;Front._preview=true;
  try{G=clone;this.reset();
   if(typeof Strategy!=='undefined'){
    const orders=(G.drafts||[]).filter(a=>a.k!=='ev');Strategy.prepare(orders,G.date);
    const strikes=[...Intelligence.resolve(orders,G.date),...Strategy.opponentStrikes(d,G.date)];strikes.push(...Intelligence.resolveGeneral(orders,G.date,strikes,d));
    Strategy.strikes(strikes,G.date,{n:G.issues.length+1});
   }
   for(const w of d.war_start||[])if(Array.isArray(w.a)&&Array.isArray(w.b))G.wars.push({id:'preview',a:w.a.map(t=>Game.tag(t)).filter(Boolean),b:w.b.map(t=>Game.tag(t)).filter(Boolean),start:G.date,name:w.name||'preview'});
   const r=Front.applyTurn(d,end,[]),rejected=(r.rejected||[]).filter(x=>!x.internal);
   for(const claim of this.claims(d)){const present=(d.front||[]).some(o=>o&&Front.norm(o.place)===Front.norm(claim.t.name)&&Game.tag(o.by)===claim.by),st=this.status(claim.t,claim.by);if(!present&&st.status!==claim.need&&!(claim.need==='encircled'&&st.status==='captured'))rejected.push({place:claim.t.name,by:claim.by,reason:'заявлен результат без соответствующей операции front',missing:true});}
   return {rejected,caps:r.caps,brief:Front.brief()};
  }finally{G=live;this.reset();Front._preview=wasPreview;}
 },
 // 2.0: one main call per turn. The model decides (orders, plan, conditions)
 // and narrates in the same response; the engine checks physics afterwards.
 async proposal(jumpK,end,progress,opts={}){
  const {sys,p}=Game.turnPrompt(jumpK,end,opts);
  const r=await AI.call('smart',{system:sys,prompt:p,temp:.75,max:32768,think:'low',timeout:150000});
  if(!r||!r.data||typeof r.data!=='object'||Array.isArray(r.data))throw Error('ИИ не вернул объект хода');
  return {data:r.data,model:r.model,repair:null};
 },
 // ---- Журнал поправок движка: где физика урезала или поправила ИИ ----
 note(iss,e){
  if(!e)return null;
  const row={kind:e.kind||'order',what:String(e.what||'').slice(0,160),asked:String(e.asked??'').slice(0,300),applied:String(e.applied??'').slice(0,300),reason:String(e.reason||'').slice(0,400)};
  if(e.n)row.n=e.n;
  if(!iss){(this._pending||(this._pending=[])).push(row);return row;}
  const list=iss.journal||(iss.journal=[]);
  if(list.some(x=>x.kind===row.kind&&x.what===row.what&&x.reason===row.reason))return null;
  list.push(row);
  G.journal=G.journal||[];G.journal.push({...row,issue:iss.n,date:iss.to});if(G.journal.length>300)G.journal.splice(0,G.journal.length-300);
  return row;
 },
 flushNotes(iss){const rows=this._pending||[];this._pending=[];for(const r of rows)this.note(iss,r);},
 // Prompt numbering: new orders, then deferred orders waiting for a condition.
 numbering(req){
  const list=(G.drafts||[]).filter(a=>a.k!=='ev');list.forEach((a,i)=>{a.promptN=i+1;});
  const rows=list.map((a,i)=>({n:i+1,source:a.t})),seen=new Set();
  for(const r of req?.requests||[]){if(!r.assignmentId||seen.has(r.assignmentId)||list.some(a=>a.resumedAssignment===r.assignmentId))continue;seen.add(r.assignmentId);rows.push({n:rows.length+1,assignmentId:r.assignmentId,source:r.c.source});}
  return rows;
 },
 // References in the answer use prompt numbers; the engine counts expanded
 // compound parts and resumed deferred orders. Map every reference once.
 renumber(d,numbering){
  const orders=(G.drafts||[]).filter(a=>a.k!=='ev'),map=new Map();
  orders.forEach((a,i)=>{const n=a.promptN||numbering.find(x=>x.assignmentId&&x.assignmentId===a.resumedAssignment)?.n;if(!n)return;if(!map.has(n))map.set(n,[]);map.get(n).push({n:i+1,part:a.parentOrder?.part||0,kind:Intent.contract(a)?.kind||null});});
  const pick=(n,part,kinds)=>{const rows=map.get(+n);if(!rows)return null;if(part){const x=rows.find(r=>r.part===+part);if(x)return x.n;}if(kinds){const x=rows.find(r=>kinds.includes(r.kind));if(x)return x.n;}return rows[0].n;};
  const remap=(list,field,kinds,results=false)=>{if(!Array.isArray(list))return list;const out=[],used=new Set();for(const x of list){if(!x||typeof x!=='object'||x[field]==null||x[field]===''){out.push(x);continue;}
    let n=pick(x[field],x.part,kinds);
    // One result per part: a second result for the same compound order goes to the next free part.
    if(results){const rows=map.get(+x[field])||[];if(n!=null&&used.has(n)&&!x.part){const free=rows.find(r=>!used.has(r.n));if(free)n=free.n;}if(n!=null)used.add(n);}
    if(n==null){const c=numbering.find(q=>q.n===+x[field]);if(c&&results)this.note(null,{kind:'order',what:c.source,asked:String(x.text||'').slice(0,200),applied:'не исполнялся',reason:'условие приказа не подтверждено фактами — исполнение отложено'});continue;}
    out.push({...x,[field]:n});}return out;};
  d.results=remap(d.results,'n',null,true);
  d.strike_targets=remap(d.strike_targets,'n',['strike']);
  d.site_projects=remap(d.site_projects,'n',['industry','recovery','initiative']);
  d.project_plans=remap(d.project_plans,'n',['initiative']);
  d.assignment_reports=remap(d.assignment_reports,'n',['initiative']);
  d.processes=remap(d.processes,'order_n',['ground','industry','recovery','welfare','tax','technology','adaptation','training','logistics','military_production']);
  for(const a of orders)delete a.promptN;
 },
 // Who makes a territorial claim in this sentence.
 actor(s,fallback){s=String(s||'');
  if(/укра[иї]нск|ВСУ|ЗСУ/i.test(s)&&!/росси|ВС\s*РФ/i.test(s))return 'UKR';
  if(/росси|ВС\s*РФ/i.test(s)&&!/укра[иї]нск|ВСУ/i.test(s))return 'RUS';
  if(/\bДНР\b/.test(s)&&G.C.DPR)return 'DPR';if(/\bЛНР\b/.test(s)&&G.C.LPR)return 'LPR';
  return fallback||G.player;},
 // A claimed capture is an attempt, not a lie: the engine tries it as an
 // operation and the map decides. Plan targets without operations too.
 claimsToOps(d){
  if(!Array.isArray(d.front))d.front=[];const added=[],from=G.date;
  const has=(t,by)=>d.front.some(o=>o&&Game.tag(o.by)===by&&Front.norm(String(o.place||''))===Front.norm(t.name));
  const add=(t,by,type,date,why)=>{
   if(!by||!Game.enemies(by).length||has(t,by))return;
   const st=this.status(t,by).status;if(st==='captured'||type==='encircle'&&st==='encircled')return;
   const owner=typeof Operations!=='undefined'?Operations.owner(t):G.front?.tags?.[Front.own[Combat.anchor(t)]];if(!owner||!Game.enemies(by).includes(owner))return;
   d.front.push({place:t.name,by,type,from:null,...(date&&date>from?{date}:{}),operation:'routine',engineAdded:why});added.push({place:t.name,by,why});
  };
  for(const c of this.claims(d))add(c.t,c.by,c.need==='encircled'?'encircle':'capture',c.date,'claim');
  for(const x of Array.isArray(d.plan)?d.plan.slice(0,8):[]){const by=Game.tag(x?.by),t=by&&x?.target?Front.find(String(x.target)):null;if(t)add(t,by,'capture',null,'plan');}
  return added;
 },
 // Source towns the map does not know or the side does not hold: the engine
 // picks the nearest supplied sector instead of dropping the operation.
 fixSources(d){
  for(const o of Array.isArray(d.front)?d.front:[]){
   if(!o||!o.from)continue;const by=Game.tag(o.by),fs=String(o.from).trim().replace(/^(от|из|со?)\s+/i,'');if(!by||!fs){o.from=null;continue;}
   if(Game.tag(fs)||/^(беларус|белорус|росси|украин|крым)/i.test(fs)||Front.F.regs.includes(fs)||/област|обл\.?$|край|республик/i.test(fs))continue;
   const fp=Front.find(fs,null,o.from_lat,o.from_lon),t=Front.find(o.place,o.region,o.lat,o.lon);
   const bad=!fp?'исходный пункт не найден на карте':typeof Operations!=='undefined'&&!Front.side(by).has(Operations.owner(fp))?'исходный пункт не у наступающей стороны':t&&Front.km([fp.lon,fp.lat],[t.lon,t.lat])>260?'исходный пункт на другом участке фронта':null;
   if(bad){this.note(null,{kind:'front',what:o.place,asked:'удар из «'+o.from+'»',applied:'удар с ближайшего снабжаемого участка',reason:bad});o.from=null;}
  }
 },
 ledger(){const f=G.front,cache={},seen=new Map();for(const o of f.objectives||[]){const s=Combat.state(o,o.by,cache);if(!s)continue;seen.set(Front.norm(o.name)+'|'+o.by,`${o.name}: фактический владелец ${s.defender}; состояние относительно ${o.by}: ${s.status}`);}return 'БОЕВОЙ РЕЕСТР (единственный источник территориальных фактов, не заменять газетной хроникой):\n'+[...seen.values()].slice(-55).join('\n');},
 // What the model got wrong last time, so it does not repeat the same claim.
 text(s,by,date,issue){return WarReport.text(s,by,date,issue);},
 sideKey(tag){const side=Front.side(tag);return side.has('RUS')?'RUS':side.has('UKR')?'UKR':tag;},
 memory(raw){const text=String(raw||'').split('БОЕВОЙ РЕЕСТР')[0].split(/(?<=[.!?])\s+|\n+/).filter(s=>!this.military(s)&&!this.claim(s)).join(' ').trim().slice(-1500);return text+'\n'+this.ledger();},
 // Направление фронта по координатам пункта (для сводки «Юг: …»).
 sector(t){
  const lon=+t?.lon,lat=+t?.lat;if(!Number.isFinite(lon)||!Number.isFinite(lat))return 'Другие участки';
  if(lat<47.95&&lon<38.2)return 'Юг';
  if(lat>=49.4&&lon>=35.6)return 'Харьковское направление';
  if(lon>=36.8)return 'Донбасс';
  if(lat>=50.2)return 'Север';
  return lon<29?'Запад':'Центр';
 },
 // Сводка одним абзацем: по предложению на направление, а не «X: … установили
 // контроль над городом» для каждого пункта подряд.
 summaryText(notes){
  const gen={RUS:'российских войск',UKR:'украинских войск',DPR:'подразделений ДНР',LPR:'подразделений ЛНР'},groups=new Map();
  for(const n of notes){const t=Front.find(n.name)||{},status=/^Окружение/.test(n.title)?'encircled':'captured',key=this.sector(t)+'|'+n.tags[0]+'|'+status;
   if(!groups.has(key))groups.set(key,{sector:this.sector(t),by:n.tags[0],status,names:[],pop:0});const g=groups.get(key);g.names.push({name:n.name,pop:n.pop||0});g.pop=Math.max(g.pop,n.pop||0);}
  const list=a=>a.length===1?a[0]:a.slice(0,-1).join(', ')+' и '+a.at(-1);
  // One sentence per direction: several sides or states share it («Юг» once).
  const sectors=new Map();for(const g of [...groups.values()].sort((a,b)=>b.pop-a.pop)){if(!sectors.has(g.sector))sectors.set(g.sector,[]);sectors.get(g.sector).push(g);}
  return [...sectors].map(([sector,gs])=>sector+': '+gs.map(g=>{const names=list(g.names.sort((a,b)=>b.pop-a.pop).map(x=>x.name)),who=gen[g.by]||('войск государства «'+Game.cn(g.by)+'»');
   return (g.status==='encircled'?'в окружении ':'под контролем ')+who+' — '+names;}).join('; ')+'.').join(' ');
 },
 corrections(){
  const out=[];
  for(const is of (G.issues||[]).slice(-3)){
   for(const f of [...(is.frontRejected||[]),...(is.simulationRejected||[])])out.push(`${f.place}: ${f.error||f.reason||'отклонено'}`);
   for(const j of (is.journal||[]))out.push(`${j.what}: ${j.reason}${j.applied?' → '+j.applied:''}`);
  }
  return [...new Set(out)].slice(-16);
 },
 // Territorial claims in a text, each checked against the map at the end of
 // the period. ok:false marks a claim the map does not confirm.
 claimsIn(text,fallback,iss){
  const out=[];text=String(text||'');if(!this.claim(text))return out;
  for(const sentence of text.split(/(?<=[.!?])\s+|\n+/)){
   if(!this.claim(sentence)||this.negated(sentence))continue;const ts=this.targets(sentence);if(!ts.length)continue;
   const by=this.actor(sentence,fallback);if(!Game.enemies(by).length)continue;
   const siege=/осад|окруж|кольц|блокад/i.test(sentence)&&!/взят|взял|падени|капитул|захват|захвач|контрол/i.test(sentence),need=siege?'encircled':'captured';
   const fresh=/взят|взял|захват|захвач|заня[лт]|освобо|падени|\bпал[аио]?\b|капитул|переш[её]л|перешл|отбит|отвоев|очистил|вош[её]?л/i.test(sentence);
   for(const t of ts){
    const status=this.status(t,by).status,ok=status===need||need==='encircled'&&status==='captured';
    const before=(iss?.frontBefore||[]).find(x=>Front.norm(x.name)===Front.norm(t.name));
    const takenNow=(iss?.front||[]).some(c=>Front.norm(c.n)===Front.norm(t.name)&&Front.side(by).has(c.by)&&(c.state||'captured')===need);
    // Without a recorded start owner: control changes only through front
    // captures or territory transfers, so a town held now and not taken in this
    // period was already held (Белгород, Донецк in a Russian report).
    const heldBefore=before?Front.side(by).has(before.owner):!!iss&&!takenNow&&!(iss.terr||[]).length;
    const stale=ok&&need==='captured'&&fresh&&heldBefore&&!takenNow;
    out.push({sentence,t,by,need,status,ok:ok&&!stale,stale});
   }
  }
  return out;
 },
 // Why the engine did not confirm a claim, in words for the player and the model.
 explain(x,iss){
  const days=iss?.from&&iss?.to?Math.max(1,D.diff(iss.from,iss.to)):7,name=x.t.name;
  if(x.stale)return `${name} уже был под контролем до этого периода — нового взятия не было.`;
  const rej=(iss.frontRejected||[]).find(f=>Front.norm(f.place)===Front.norm(name)&&Front.side(x.by).has(f.by));
  if(rej&&/приказ/i.test(rej.reason||rej.error||''))return `${name}: ${WarReport.reason(rej)}`;
  const state=x.status==='assault'?'штурм продолжается':x.status==='advancing'?'бои на подступах':x.status==='encircled'?'гарнизон окружён, но держится':'город остаётся у обороняющихся';
  const tempo=typeof Tempo==='undefined'?'':Tempo.why(x.t,x.by,days);
  return tempo||`${name}: ${state}.`;
 },
 // Remove sentences the map refutes; nothing else in the story changes.
 // The model's words, a full stop, then the engine's reason.
 amend(body,why){body=String(body||'').trim();if(body&&!/[.!?…]["»”)]?$/.test(body))body+='.';return (body?body+' ':'')+'Поправка движка: '+why;},
 strip(text,bad){const set=new Set(bad.map(x=>x.sentence));return String(text||'').split(/(?<=[.!?])\s+|\n+/).filter(s=>!set.has(s)).join(' ').trim();},
 headlineFrom(text){let t=String(text||'').split(/(?<=[.!?])\s+/)[0]||'';t=t.replace(/[.!?\s]+$/,'');if(t.length>90){t=t.slice(0,90);const k=t.lastIndexOf(' ');t=(k>50?t.slice(0,k):t).replace(/[,;:\s—-]+$/,'')+'…';}return t;},
 // 2.0 verify: invariants only. The model's texts stay; a claim the map
 // refutes is cut, explained and logged. The editor call (fixTexts) may then
 // rewrite the cut texts naturally.
 verify(iss,d={}){
  if(iss.reportingRules===7)return;
  const covered=new Set(),found=[],key=(t,by)=>Front.norm(t.name)+'_'+this.sideKey(by);
  const scan=(where,ref,text,fallback)=>{for(const x of this.claimsIn(text,fallback,iss)){if(x.ok)covered.add(key(x.t,x.by));else found.push({where,ref,...x});}};
  (iss.events||[]).forEach((e,i)=>{
   e.title=WarReport.clean(e.title);e.text=WarReport.clean(e.text);
   if(e.maneuverVerified||e.strikeVerified||e.developmentVerified||e.frontSummary)return;
   const by=(e.tags||[]).find(t=>Game.enemies(t).length)||G.player,n0=found.length;
   scan('title',i,e.title,by);scan('text',i,e.text,by);
   // A sentence without a town («Кольцо сомкнуто») speaks of the refuted title's town.
   const refuted=found.slice(n0).find(x=>x.where==='title');
   if(refuted)for(const sentence of String(e.text||'').split(/(?<=[.!?])\s+|\n+/))if(this.claim(sentence)&&!this.targets(sentence).length&&!found.some(x=>x.ref===i&&x.sentence===sentence))found.push({...refuted,where:'text',sentence,derived:true});
  });
  for(const r of iss.results||[])WarReport.result(r,iss);
  scan('head',0,iss.head,G.player);
  for(const r of iss.results||[])if(r.text&&!r.error)scan('result',r.n,r.text,G.player);
  // Deterministic correction, applied at once: cut refuted sentences and say why.
  const groups=new Map();for(const x of found){const k=(x.where==='title'||x.where==='text'?'e':x.where)+':'+x.ref;if(!groups.has(k))groups.set(k,[]);groups.get(k).push(x);}
  const contradictions=[];
  for(const [k,list] of groups){
   const why=[...new Set(list.map(x=>this.explain(x,iss)))].join(' ');
   if(k.startsWith('e:')){const e=iss.events[+k.slice(2)];if(!e)continue;
    const original={title:e.reportedTitle||e.title,text:e.reportedText||e.text};e.reportedTitle=original.title;e.reportedText=original.text;
    const body=this.strip(e.text,list.filter(x=>x.where==='text'));
    const badTitle=list.some(x=>x.where==='title');
    e.text=this.amend(body,why);
    if(badTitle){const t=list.find(x=>x.where==='title').t;e.title=this.headlineFrom(body)||WarReport.title(t.name,this.status(t,list[0].by).status);}
    e.engineFix=true;e.fixId='e'+k.slice(2);contradictions.push({id:e.fixId,original,why,claims:list.map(x=>x.sentence)});
   }else if(k.startsWith('head:')){
    const original={title:iss.reportedHead||iss.head};iss.reportedHead=original.title;
    iss.head=(iss.events||[]).filter(e=>!e.engineFix).slice().sort((a,b)=>b.imp-a.imp)[0]?.title||this.headlineFrom(this.strip(iss.head,list))||'Положение на фронте';
    contradictions.push({id:'head',original,why,claims:list.map(x=>x.sentence)});
   }else{const n=+k.slice(7),r=(iss.results||[]).find(r=>r.n===n);if(!r)continue;
    const original={text:r.reportedText||r.text};r.reportedText=original.text;
    let body=this.strip(r.text,list);
    if(!body&&r.fallback){body=r.fallback;if(r.details&&r.details.includes(body)){r.details=r.details.replace(body,'').trim();if(!r.details)delete r.details;}}
    r.text=this.amend(body,why);if(r.ok==='успех')r.ok='частично';r.engineFix=true;
    contradictions.push({id:'r'+n,original,why,claims:list.map(x=>x.sentence)});
   }
   for(const x of list)if(!x.derived)this.note(iss,{kind:'claim',what:x.t.name,asked:x.sentence.slice(0,240),applied:x.stale?'уже был под контролем':({assault:'штурм продолжается',advancing:'бои на подступах',encircled:'окружён, держится',inactive:'без изменений',captured:'под контролем'})[x.status]||x.status,reason:this.explain(x,iss)});
  }
  iss.contradictions=contradictions;
  // Engine notes for captures the AI did not report. Three or more become one
  // front summary instead of a column of identical notes.
  const notes=[];for(const c of iss.front||[]){
   const status=c.state||'inactive',date=c.date||iss.to,k=Front.norm(c.n)+'_'+this.sideKey(c.by);
   if(covered.has(k)||!['captured','encircled'].includes(status)||notes.length>=8)continue;
   const prior=this.statusAt(Front.find(c.n)||{name:c.n},c.by,iss.from);
   if(prior.status===status)continue;
   const t=Front.find(c.n)||{name:c.n};
   notes.push({date,title:WarReport.title(c.n,status),text:WarReport.describe(t,c.by,status),tags:[c.by],imp:2,frontVerified:true,pop:t.pop||0,name:c.n});covered.add(k);
  }
  if(notes.length<3)iss.events.push(...notes.map(({pop,name,...e})=>e));
  else{const top=notes.slice().sort((a,b)=>b.pop-a.pop),names=notes.length===3?top.map(n=>n.name).join(', '):top.slice(0,2).map(n=>n.name).join(', ')+` и ещё ${notes.length-2}`;
   iss.events.push({date:notes.reduce((m,n)=>n.date>m?n.date:m,notes[0].date),title:`Изменения на фронте: ${names}`,text:this.summaryText(notes),details:notes.map(n=>n.text).join('\n'),tags:[...new Set(notes.map(n=>n.tags[0]))],imp:2,frontVerified:true,frontSummary:true});}
  iss.events=(iss.events||[]).sort((a,b)=>a.date.localeCompare(b.date));
  iss.head=WarReport.clean(iss.head);
  for(const s of iss.stats||[]){const bad=this.claimsIn(s.why,s.tag,iss).filter(x=>!x.ok);s.why=WarReport.clean(bad.length?this.strip(s.why,bad):s.why);}
  // Dialogue contains demands, threats and opinions, not newspaper claims.
  for(const th of Object.values(G.threads||{}))for(const m of th.msgs||[])if(m.from!=='ME'&&m.from!=='SYS'&&m.date>=iss.from)m.text=WarReport.clean(m.text);
  for(const p of G.procs||[]){const bad=this.claimsIn(p.note,p.owner,iss).filter(x=>!x.ok);p.note=WarReport.clean(bad.length?this.strip(p.note,bad):p.note);}
  G.memory=this.memory(d.memory||G.memory);iss.reportingRules=7;iss.frontStates=(G.front.sieges||[]).map(s=>({...s}));
 },
 // Editor pass (fast model) only when the map refuted something: rewrite the
 // cut texts naturally. Any failure keeps the deterministic correction.
 async fixTexts(iss,progress){
  const list=iss?.contradictions||[];if(!list.length||typeof AI==='undefined')return 0;
  if(progress)progress('Сверяю тексты с картой…');
  const items=list.map(x=>({id:x.id,...x.original,refuted:x.claims,facts:x.why}));
  let rows=null;
  try{const r=await AI.call('lite',{system:'Ты редактор газеты в игре-песочнице альтернативной истории. Исправь ТОЛЬКО перечисленные тексты так, чтобы они не противоречили фактам карты: убери или переформулируй опровергнутые утверждения о взятии и окружении городов («выход на подступы», «штурм продолжается», «наступление остановлено»), сохрани стиль, конкретику и всё остальное содержание. Не добавляй новых событий и не упоминай движок, карту или проверку. Верни JSON {"items":[{"id":"e3","title":"заголовок или null","text":"текст"}]}.',prompt:`ДАТА КОНЦА ПЕРИОДА: ${iss.to}\nТЕКСТЫ И ФАКТЫ:\n${JSON.stringify(items)}`,temp:.3,max:5000,think:'low',timeout:45000});rows=r?.data?.items;}
  catch(e){console.warn('fixTexts',e);return 0;}
  if(!Array.isArray(rows))return 0;let fixed=0;
  for(const row of rows){
   const x=list.find(q=>q.id===row?.id);if(!x||typeof row.text!=='string'&&typeof row.title!=='string')continue;
   const title=typeof row.title==='string'&&row.title.trim()?WarReport.clean(row.title).slice(0,160):null,text=typeof row.text==='string'&&row.text.trim()?WarReport.clean(row.text).slice(0,2400):null;
   const ev=x.id.startsWith('e')?(iss.events||[]).find(e=>e.fixId===x.id):null,fallback=((ev?.tags||[]).find(t=>Game.enemies(t).length))||G.player;
   if([title,text].some(s=>s&&this.claimsIn(s,fallback,iss).some(c=>!c.ok)))continue; // the edit repeats a refuted claim
   if(x.id==='head'){if(title||text){iss.head=title||this.headlineFrom(text);fixed++;}continue;}
   if(ev){if(title)ev.title=title;if(text)ev.text=text;ev.engineEdited=true;fixed++;continue;}if(x.id.startsWith('e'))continue;
   const r=(iss.results||[]).find(r=>'r'+r.n===x.id);if(r&&text){r.text=text;r.engineEdited=true;fixed++;}
  }
  if(fixed)for(const j of iss.journal||[])if(j.kind==='claim')j.edited=true;
  return fixed;
 },
 reconcile(){
  Front.ensure();Military.ensure();Combat.sync();
  for(const iss of G.issues||[])if(iss.reportingRules!==7){if(iss.n===1&&iss.from===START_DATE&&iss.to===START_DATE)iss.reportingRules=7;else WarReport.upgrade(iss);}
  for(const p of G.procs||[])p.note=WarReport.clean(p.note);
  for(const th of Object.values(G.threads||{}))for(const m of th.msgs||[])if(m.from!=='ME'&&m.from!=='SYS')m.text=WarReport.clean(m.text);
  if(typeof Operations!=='undefined')Operations.reconcile();
  G.memory=this.memory(G.memory);G.front.reportingRules=7;
 },
 merge(parts,base){
  if(parts.length===1){parts[0].stages=[{from:parts[0].from,to:parts[0].to,model:parts[0].model,repair:parts[0].frontRepair||null}];return parts[0];}
  const last=parts.at(-1),out={...last,n:base.issues.length+1,from:base.date,to:G.date,acts:parts[0].acts,results:parts[0].results,stages:parts.map(p=>({from:p.from,to:p.to,model:p.model,repair:p.frontRepair||null}))};
  for(const k of ['events','front','frontRequests','frontRejected','frontCorrections','terr','msgs','confs','procDone','marks','frontNotes','lead','strikes','casualties','assignmentChanges','assignmentRejected','projectRejected','economicDone','processRejected','simulationRejected','maneuvers','warEconomy','programCosts','strikeResources','equipment_loss','journal','contradictions'])out[k]=parts.flatMap(p=>p[k]||[]);
  const stats=new Map();for(const s of parts.flatMap(p=>p.stats||[])){const key=s.tag+':'+s.f,old=stats.get(key);stats.set(key,old?{...s,from:old.from}:s);}out.stats=[...stats.values()];
  out.military=Military.changes(base.date,G.date);out.frontStates=last.frontStates;
  const losses=new Map();for(const c of out.casualties){const prev=losses.get(c.tag);losses.set(c.tag,prev?{...c,personnel:(prev.personnel||0)+(c.personnel||0),equipment:(prev.equipment||0)+(c.equipment||0)}:{...c});}out.casualties=[...losses.values()];
  if(out.debrief){const territory={gainedKm2:0,lostKm2:0};for(const p of parts){territory.gainedKm2+=p.debrief?.territory?.gainedKm2||0;territory.lostKm2+=p.debrief?.territory?.lostKm2||0;}territory.netKm2=territory.gainedKm2-territory.lostKm2;
   out.debrief={...out.debrief,territory,casualties:out.casualties,economy:out.stats.filter(s=>s.tag===G.player),completed:[...new Set(parts.flatMap(p=>p.debrief?.completed||[]))]};}
  // Retain complete internal ledgers for audit without replaying their effects.
  out.periods=parts.map(p=>({n:p.n,from:p.from,to:p.to,acts:p.acts,results:p.results,assignmentChanges:p.assignmentChanges,projects:p.projects}));
  G.issues.splice(base.issues.length,parts.length,out);G.turn=base.turn+1;
  for(const m of G.marks||[])if(m.issue>base.issues.length){m.issue=out.n;if(m.until!=null)m.until-=parts.length-1;}
  for(const th of Object.values(G.threads||{}))for(const m of th.msgs||[])if(m.turn>G.turn)m.turn=G.turn;
  return out;
 },
 async run(jumpK,progress){
  if(this.running)throw Error('Ход уже рассчитывается');
  const jump=JUMPS.find(j=>j.k===jumpK);if(!jump)throw Error('Неизвестный период хода');
  // Replies to promises from the previous turn finish before the next one starts.
  if(this.replies){try{await this.replies;}catch(_){}this.replies=null;}
  this.running=true;const base=JSON.parse(JSON.stringify(G)),end=jump.f(G.date);this._pending=[];
  const step=(n,text)=>{if(progress)progress(`${n}/4 · ${text}`);};
  try{
   this.reconcile();
   if(typeof Maneuvers!=='undefined')G.front.campaignSimulation=true;
   step(1,`Готовлю ход: ${D.ru(G.date)} — ${D.ru(end)}`);
   // Deterministic intake: program commands, released deferred orders.
   Intent.prepareCommands(G.drafts);
   const req=Intent.reviewRequests(G.drafts);
   Intent.resume(G.drafts);
   const numbering=this.numbering(req),candidates=numbering.filter(x=>x.assignmentId);
   // One main call: decisions, week plan, conditions, front, events, results.
   step(2,'ИИ ведёт мир: толкует приказы, пишет замысел и события…');
   const p=await this.proposal(jumpK,end,progress,{review:req.requests.length?req:null,candidates});
   const d=p.data;
   step(3,'Движок проверяет карту, сроки, деньги и силы…');
   const listed=G.drafts.filter(a=>a.k!=='ev');
   const missing=Intent.adopt(listed,Array.isArray(d.decisions)?d.decisions:d.orders);
   // Only orders the main call left undecided go to the fallback interpreter.
   if(missing.length){try{await Intent.interpret(G.drafts,missing);}catch(e){console.warn('Intent',e);}}
   Intent.applyReviews(req,d.condition_reviews);
   G.drafts=Intent.expand(G.drafts);
   Intent.applyReviews(Intent.reviewRequests(G.drafts.filter(a=>a.promptN&&!a.resumedAssignment),{assignments:false}),d.condition_reviews,{byOrder:true});
   if(typeof WorldSim!=='undefined')WorldSim.migrate();
   Intent.resume(G.drafts);
   this.renumber(d,numbering);
   this.fixSources(d);
   this.claimsToOps(d);
   const stop=jumpK==='e'&&Military.validDate(d.to)&&d.to>G.date&&d.to<end?d.to:end;
   const part=Game.apply(d,jumpK,stop,G.drafts.slice());
   part.model=p.model;this.flushNotes(part);
   if(part.contradictions?.length){step(4,'Сверяю тексты с картой…');try{await this.fixTexts(part,progress);}catch(e){console.warn('fixTexts',e);}}
   const iss=this.merge([part],base);
   if(typeof WorldSim!=='undefined')WorldSim.dedupe(iss);
   if(typeof Narrator!=='undefined'){try{iss.narration=await Narrator.write(iss,progress);}catch(e){console.warn('Narrator',e);}}
   iss.requestedTo=end;iss.stoppedForDiplomacy=jumpK==='e'&&!!((iss.msgs||[]).length||(iss.confs||[]).length);iss.stoppedForEvent=jumpK==='e'&&G.date<end;
   Store.auto();
   // Promised replies are written in the background: the paper opens at once.
   iss.reports=[];
   this.replies=Promise.resolve().then(()=>Game.fulfill()).then(done=>{iss.reports=done||[];Store.auto();if(typeof UI!=='undefined'&&typeof UI.onReplies==='function')UI.onReplies(iss,iss.reports);return iss.reports;}).catch(e=>{console.warn('fulfill',e);return [];});
   return iss;
  }catch(e){G=JSON.parse(JSON.stringify(base));this.reset();G=base;Front._g=null;Combat.invalidate();Store.auto();throw e;}finally{this.running=false;this._pending=[];}
 }
};
