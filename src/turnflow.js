// TurnFlow v7: AI proposals -> dry-run/repair -> committed control -> verified reporting.
// No reported success can paint land. Front.own remains the sole ownership authority.
const TurnFlow={
 claim(s){return /захват|взят|взял|взяли|заня[лт]|освобожд|падени|пал\b|капитул|переш(?:[её]л|л[аи])|перешед|отбит|отвоев|установ.*контрол|контролир|под\s+(?:полны[йм]|контрол|охран)|контроль\s+над|очистили|разгром.*гарниз|установлен.*(?:контрол|лини|рубеж)|отведен|отведены|отвел|отвели|осад|окруж|кольцо.*сомк|отрезан.*снабж/i.test(String(s||''));},
 military(s){return /фронт|во[йе]н|войск|вс\s*(?:рф|у)|гарнизон|наступ|контрудар|контратак|отступ|отвод|бо[йеё]|сво|оккуп|лнр|днр|оборон|штурм|снабжен|азовстал|захват|взят|освобожд|мариуп|аэс|осад|окруж|капитул|контроль\s+над/i.test(String(s||''));},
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
   const match=al.some(({a,stem,ends})=>{const cand=byPre.get(stem.slice(0,2));
    if(cand&&cand.some(i=>{const w=tokens[i];if(!w.startsWith(stem)||!ends.has(w.slice(stem.length)))return false;const before=tokens.slice(Math.max(0,i-3),i).join(' ');if(stem==='днепр'&&/рек|берег|форсир|переправ|через|за$/.test(before)&&!/город/.test(before))return false;return true;}))return true;
    // Geographic adjectives count only with a local operational noun. A
    // nationality (e.g. «украинской армии») never supplies a city target.
    if(cand&&a!=='украинск'&&cand.some(i=>{const w=tokens[i];return w.startsWith(stem)&&['скои','ская','скую','ском','ского','скому','ских','ские'].includes(w.slice(stem.length))&&tokens.slice(i+1,i+3).some(n=>/^(?:направлен|операци|наступательн|оборонительн|раион|участ)/.test(n));}))return true;
    if(!multi)return false;
    for(let i=0;i<tokens.length;i++){if(!stem.startsWith(tokens[i])&&!tokens[i].startsWith(stem))continue;for(let count=2;count<=4&&i+count<=tokens.length;count++){const w=tokens.slice(i,i+count).join('');if(w.startsWith(stem)&&ends.has(w.slice(stem.length)))return true;}}
    return false;
   });
   if(!match)continue;const old=found.get(key);if(!old||q[3]>old.pop)found.set(key,{name:q[0],lon:q[1],lat:q[2],pop:q[3]});
  }
  if(/заэс|запорожск.*(?:аэс|атомн)/i.test(text)){const t=Front.find('ЗАЭС');if(t)found.set('заэс',t);}
  const out=[...found.values()].slice(0,10);if(this._memo.map.size>800)this._memo.map.clear();this._memo.map.set(raw,out);return out.map(t=>({...t}));
 },
 status(t,by){return Combat.state(t,by||G.player,{})||{status:'inactive',name:t.name};},
 statusAt(t,by,date){if(!date||date>=G.date)return this.status(t,by);const rows=(G.front.cityHistory||[]).filter(h=>Front.norm(h.name)===Front.norm(t.name)&&h.date<=date).sort((a,b)=>a.date.localeCompare(b.date));const h=rows.at(-1);if(!h)return {status:'inactive',name:t.name};if(h.status==='captured')return {status:Front.side(by||G.player).has(h.by)?'captured':'inactive',defender:h.by,name:t.name};return h.by===(by||G.player)?{status:h.status,defender:'защитник',name:t.name}:{status:'inactive',name:t.name};},
 reset(){Front._g=null;Combat.invalidate();Front.ensure();},
 claims(d){const out=[];for(const e of [...(d.events||[]),...(d.markers||[])]){const text=(e.title||'')+' '+(e.text||'');if(!this.claim(text))continue;const by=Game.tag(e.tag)||(e.tags||[]).map(t=>Game.tag(t)).find(t=>Game.enemies(t).length)||G.player;for(const t of this.targets(text)){const key=Front.norm(t.name)+'_'+by;if(out.some(x=>x.key===key))continue;const need=/осад|окруж|кольц/i.test(text)&&!/взят|падени|капитул|захват|контрол/i.test(text)?'encircled':'captured';out.push({key,t,by,need});}}return out.slice(0,20);},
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
 async proposal(jumpK,end,progress){
  // Один вызов на перемотку: предварительный «замысел штаба» удалён — он
  // удваивал время хода и не влиял на проверяемость (dry-run и починка остаются).
  const {sys,p}=Game.turnPrompt(jumpK,end);let r=await AI.call('smart',{system:sys,prompt:p,temp:.75,max:32768,think:'low',timeout:150000});if(!r||!r.data||typeof r.data!=='object'||Array.isArray(r.data))throw Error('ИИ не вернул объект хода');const stop=jumpK==='e'&&Military.validDate(r.data.to)&&r.data.to>G.date&&r.data.to<end?r.data.to:end,check=this.preview(r.data,stop);let repair=null;if(check.rejected.length){if(progress)progress('Уточняю отклонённые операции…');try{const fix=await AI.call('smart',{system:'Ты исправляешь ТОЛЬКО оперативный план игры. Верни JSON {"front":[...]}. Это предложения, не факты. Сохрани допустимые операции, исправь источники и последовательность отклонённых, добавь местные промежуточные цели, если нужно. Нельзя заменять невозможный наземный захват десантом, если в исходном плане не было приказа на десант. Нельзя изобретать приказы игрока. Если цель недостижима за период, предложи местное продвижение или убери операцию. Не меняй мировые события, даты периода или политику. Отсутствие исправления допустимо и означает, что захват НЕ произошёл.',prompt:`Период ${G.date} — ${stop}.\nДЕЙСТВИТЕЛЬНЫЙ КОНТРОЛЬ ДО ОПЕРАЦИЙ:\n${Front.brief()}\nПРОЦЕССЫ:\n${Game.procText()}\nПРЕДЛОЖЕННЫЙ ПЛАН:\n${JSON.stringify(r.data.front||[])}\nПРОБНЫЙ РЕЗУЛЬТАТ:\n${JSON.stringify(check)}\nВерни полный исправленный front, не только разницу.`,temp:.3,max:16384,think:'low',timeout:150000});if(fix&&fix.data&&Array.isArray(fix.data.front)){const revised=fix.data.front.slice(0,60),original=JSON.stringify(r.data.front||[]);if(revised.some(o=>Combat.type(o)==='landing'&&!JSON.parse(original).some(q=>Combat.type(q)==='landing'&&Front.norm(q.place)===Front.norm(o.place)&&q.by===o.by)))throw Error('исправление добавило незаказанный десант');r.data.front=revised;repair={attempted:true,before:check.rejected,model:fix.model};}else repair={attempted:true,before:check.rejected,error:'ИИ не вернул исправленный front'};}catch(e){repair={attempted:true,before:check.rejected,error:String(e.message||e)};}}return {data:r.data,model:r.model,repair};},
 ledger(){const f=G.front,cache={},seen=new Map();for(const o of f.objectives||[]){const s=Combat.state(o,o.by,cache);if(!s)continue;seen.set(Front.norm(o.name)+'|'+o.by,`${o.name}: фактический владелец ${s.defender}; состояние относительно ${o.by}: ${s.status}`);}return 'БОЕВОЙ РЕЕСТР (единственный источник территориальных фактов, не заменять газетной хроникой):\n'+[...seen.values()].slice(-55).join('\n');},
 // What the model got wrong last time, so it does not repeat the same claim.
 corrections(){
  const out=[];
  for(const is of (G.issues||[]).slice(-3)){
   for(const f of [...(is.frontRejected||[]),...(is.simulationRejected||[])])out.push(`${f.place}: ${f.error||f.reason||'отклонено'}`);
   for(const c of (is.frontCorrections||[]))out.push(`${c.title}: заявленный результат не подтверждён картой`);
  }
  return [...new Set(out)].slice(-12);
 },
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
  return [...groups.values()].sort((a,b)=>b.pop-a.pop).map(g=>{const names=list(g.names.sort((a,b)=>b.pop-a.pop).map(x=>x.name)),who=gen[g.by]||('войск государства «'+Game.cn(g.by)+'»');
   return g.status==='encircled'?`${g.sector}: в окружении ${who} — ${names}.`:`${g.sector}: под контролем ${who} — ${names}.`;}).join(' ');
 },
 verify(iss,d={}){
  if(iss.reportingRules===7)return;
  const corrected=[],events=[],covered=new Set();
  for(const e of iss.events||[]){
   if(e.maneuverVerified||e.strikeVerified||e.developmentVerified){events.push(e);continue;}
   const raw=(e.reportedTitle||e.title)+' '+e.text,by=(e.tags||[]).find(t=>Game.enemies(t).length)||G.player,ts=this.targets(raw);
   if(this.claim(raw)&&(ts.length||this.military(raw))){
    const siege=/осад|окруж|кольц/i.test(raw)&&!/взят|падени|капитул|захват|контрол/i.test(raw),need=siege?'encircled':'captured';
    const heldBefore=ts.length&&ts.every(t=>this.statusAt(t,by,iss.from).status==='captured'||(iss.frontBefore||[]).some(x=>Front.norm(x.name)===Front.norm(t.name)&&Front.side(by).has(x.owner)));
    const oldControl=need==='captured'&&heldBefore&&!ts.some(t=>(iss.front||[]).some(c=>Front.norm(c.n)===Front.norm(t.name)&&c.state==='captured'&&c.date<=e.date));
    if(oldControl){e.reportedTitle=e.reportedTitle||e.title;e.title=ts.length===1?'Позиции удерживаются: '+ts[0].name:'Прежние позиции сохраняются';e.text=ts.map(t=>`${t.name} уже находится под контролем ${Game.cn(by)}; за этот период нового захвата не было.`).join(' ');e.frontVerified=false;events.push(e);ts.forEach(t=>covered.add(Front.norm(t.name)+'_'+this.sideKey(by)));continue;}
    const valid=ts.length&&ts.every(t=>this.statusAt(t,by,e.date).status===need);
    if(!valid){corrected.push({kind:'event',title:e.title});e.reportedTitle=e.reportedTitle||e.title;e.title=ts.length?WarReport.title(ts[0].name,this.statusAt(ts[0],by,e.date).status):'Сводка с фронта';}
    const body=TurnFlow.targets(e.text).length?e.text:raw;
    e.text=this.text(body,by,e.date,iss);e.frontVerified=!!valid;
    if(valid)ts.forEach(t=>covered.add(Front.norm(t.name)+'_'+this.sideKey(by)));
   }else{e.title=WarReport.clean(e.title);e.text=WarReport.clean(e.text);}
   events.push(e);
  }
  // Engine notes for captures the AI did not report. Three or more become one
  // front summary instead of a column of identical «Установлен контроль».
  const notes=[];for(const c of iss.front||[]){
   const status=c.state||'inactive',date=c.date||iss.to,key=Front.norm(c.n)+'_'+this.sideKey(c.by);
   if(covered.has(key)||!['captured','encircled'].includes(status)||notes.length>=8)continue;
   const prior=this.statusAt(Front.find(c.n)||{name:c.n},c.by,iss.from);
   if(prior.status===status)continue;
   const t=Front.find(c.n)||{name:c.n};
   notes.push({date,title:WarReport.title(c.n,status),text:WarReport.describe(t,c.by,status),tags:[c.by],imp:2,frontVerified:true,pop:t.pop||0,name:c.n});covered.add(key);
  }
  if(notes.length<3)events.push(...notes.map(({pop,name,...e})=>e));
  else{const top=notes.slice().sort((a,b)=>b.pop-a.pop),names=notes.length===3?top.map(n=>n.name).join(', '):top.slice(0,2).map(n=>n.name).join(', ')+` и ещё ${notes.length-2}`;
   events.push({date:notes.reduce((m,n)=>n.date>m?n.date:m,notes[0].date),title:`Изменения на фронте: ${names}`,text:this.summaryText(notes),details:notes.map(n=>n.text).join('\n'),tags:[...new Set(notes.map(n=>n.tags[0]))],imp:2,frontVerified:true,frontSummary:true});}
  iss.events=events.sort((a,b)=>a.date.localeCompare(b.date));
  if(this.claim(iss.head)&&(this.targets(iss.head).length||this.military(iss.head))){
   const ts=this.targets(iss.head),by=G.player,siege=/осад|окруж|кольц/i.test(iss.head)&&!/взят|падени|капитул|захват|контрол/i.test(iss.head);
   if(!ts.length||!ts.every(t=>this.statusAt(t,by,iss.to).status===(siege?'encircled':'captured'))){iss.reportedHead=iss.head;iss.head=events.slice().sort((a,b)=>b.imp-a.imp)[0]?.title||'События и положение на фронте';}
  }
  iss.head=WarReport.clean(iss.head);
  if(/захват|взят|падени|освобожд/i.test(iss.head)){
   const ts=this.targets(iss.head);if(ts.length&&ts.every(t=>(iss.frontBefore||[]).some(x=>Front.norm(x.name)===Front.norm(t.name)&&Front.side(G.player).has(x.owner)))&&!ts.some(t=>(iss.front||[]).some(c=>Front.norm(c.n)===Front.norm(t.name)&&c.state==='captured')))iss.head='Изменения на фронте и положение сторон';
  }
  for(const s of iss.stats||[])s.why=this.claim(s.why)&&this.military(s.why)?this.text(s.why,s.tag,iss.to,iss):WarReport.clean(s.why);
  for(const r of iss.results||[])WarReport.result(r,iss);
  // Dialogue contains demands, threats and opinions, not newspaper claims.
  // Keep the speaker's words when committing a turn; only hide internal keys.
  for(const th of Object.values(G.threads||{}))for(const m of th.msgs||[])if(m.from!=='ME'&&m.from!=='SYS'&&m.date>=iss.from)m.text=WarReport.clean(m.text);
  for(const p of G.procs||[])p.note=this.claim(p.note)&&this.military(p.note)?this.text(p.note,p.owner,iss.to,iss):WarReport.clean(p.note);
  G.memory=this.memory(d.memory||G.memory);iss.frontCorrections=[...(iss.frontCorrections||[]),...corrected];iss.reportingRules=7;iss.frontStates=(G.front.sieges||[]).map(s=>({...s}));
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
  for(const k of ['events','front','frontRequests','frontRejected','frontCorrections','terr','msgs','confs','procDone','marks','frontNotes','lead','strikes','casualties','assignmentChanges','assignmentRejected','projectRejected','economicDone','processRejected','simulationRejected','maneuvers','warEconomy','programCosts','strikeResources','equipment_loss'])out[k]=parts.flatMap(p=>p[k]||[]);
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
  this.running=true;const base=JSON.parse(JSON.stringify(G)),end=jump.f(G.date);
  try{
   this.reconcile();
   if(typeof Maneuvers!=='undefined')G.front.campaignSimulation=true;
   if(progress)progress(`Рассчитываю ход: ${D.ru(G.date)} — ${D.ru(end)}`);
   if(progress)progress('Разбираю замысел поручений…');
   try{await Intent.interpret(G.drafts);}catch(e){console.warn('Intent',e);}
   G.drafts=Intent.expand(G.drafts);
   if(typeof WorldSim!=='undefined')WorldSim.migrate();
   // Один вызов ИИ на весь период (как «Скачок времени» в Pax Historia).
   // Движок внутри Front.applyTurn по-прежнему тикает фронт понедельно;
   // для «До события» ИИ сам возвращает дату события, период обрезается по ней.
   const parts=[];
   while(G.date<end){
    const stageEnd=end;
    if(progress)progress(`Моделирую период: ${D.ru(G.date)} — ${D.ru(stageEnd)}`);
    await Intent.reviewConditions(G.drafts);
    Intent.resume(G.drafts);
    const p=await this.proposal(jumpK,stageEnd,progress);
    const part=Game.apply(p.data,jumpK,stageEnd,G.drafts.slice());
    part.model=p.model;part.frontRepair=p.repair;parts.push(part);
    break;
   }
   const iss=this.merge(parts,base);
   if(typeof WorldSim!=='undefined')WorldSim.dedupe(iss);
   if(typeof Narrator!=='undefined'){try{iss.narration=await Narrator.write(iss,progress);}catch(e){console.warn('Narrator',e);}}
   iss.requestedTo=end;iss.stoppedForDiplomacy=jumpK==='e'&&!!((iss.msgs||[]).length||(iss.confs||[]).length);iss.stoppedForEvent=jumpK==='e'&&G.date<end;
   Store.auto();try{iss.reports=await Game.fulfill();}catch(e){iss.reports=[];}Store.auto();return iss;
  }catch(e){G=JSON.parse(JSON.stringify(base));this.reset();G=base;Front._g=null;Combat.invalidate();Store.auto();throw e;}finally{this.running=false;}
 }
};
