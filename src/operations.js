// Spatial context and audited outcomes. All ownership comes from Front.own.
const Operations={
 offensive(text){
  const s=String(text||'');const c=typeof Intent==='undefined'?null:Intent.lookup(s);
  if(c){ // контракт решает, когда план на месте; без плана — вердикт по тексту
   if(!(Intent.ready(c)&&c.kind==='ground'&&c.operation!=='cancel'))return false;
   if(c.plan)return ['offensive','encircle'].includes(c.plan.kind);
  }
  if(typeof Intent!=='undefined'&&(Intent.deferred(s)||Intent.media(s)))return false;
  if(/(?:^|\s)не\s+(?:наступ|атак|штурм|захват|расшир|смык|нанос|нанес|бомб|разбомб|обстрел)|запретить.{0,30}(?:наступ|атак|штурм)/i.test(s))return false;
  const verb=/наступ(?:ать|ление|ать|ай)|штурм(?:овать|уй|а|\b)|захват(?:ить|а|\s)|взять|взятие|освободить|продвинуть|атаковать|атакуй|контратак|охватить|обойти.{0,20}фланг|ввод.{0,35}войск|вве[сд]т.{0,35}войск|расшир.{0,25}коридор|сомк.{0,25}клещ|смыкани.{0,25}клещ|закрыть.{0,15}(кот[её]л|кольцо)|окружить|нанести.{0,25}удар|разбомбить|обстрелять|десант|высадит|высадк/i.test(s);
  return verb&&!(/граждан|пострадавш|льгот|пособи|пенси|беженц|репорт[её]р|журналист/i.test(s)&&!/приказ.{0,20}(?:штурм|наступ)|(?:захватить|атаковать|наступать|разбомбить)/i.test(s));
 },
 civilian(text){return !this.offensive(text)&&/граждан|пострадавш|льгот|пособи|пенси|беженц|налог|эконом|инвест|жиль|благ|медицин/i.test(String(text));},
 error(reason){return /Город уже под контролем/.test(reason)?'Город уже под контролем':/Участок уже под контролем/.test(reason)?'Участок уже под контролем':/источник|снабжаем|снабжен/i.test(reason)?'Нет снабжения из исходной точки':String(reason);},
 owner(t){const c=Combat.anchor(t);return c<0?null:G.front.tags[Front.own[c]];},
 towns(){
  if(this._towns&&this._townData===Front.F)return this._towns;
  this._townData=Front.F;const names=new Set();
  // 2.0 beta 13 (scenario run #5): one place twice in the list gave two rows in
  // one report («Меловое; Мілове», «Шебекино; Город Шебекино»), and a district
  // («Ханжонківський район») was a town of 53 thousand people. A name in the
  // Ukrainian spelling or with «Город» in front, within 1.5 km of a town in the
  // Russian spelling, is that town; a district is no town.
  const mark=q=>/[іїєґІЇЄҐ]/.test(q[0])||/^Город\s/.test(q[0]),ru=Front.F.towns.filter(q=>q[3]>=3000&&/[А-Яа-яЁё]/.test(q[0])&&!mark(q)),
   twin=q=>mark(q)&&ru.some(r=>Math.abs(r[1]-q[1])<.05&&Math.abs(r[2]-q[2])<.03&&Front.km([r[1],r[2]],[q[1],q[2]])<=1.5);
  return this._towns=Front.F.towns.filter(q=>q[3]>=5000&&/[А-Яа-яЁё]/.test(q[0])&&!/(?:^|\s)район$/i.test(q[0])&&!twin(q)).map(q=>({name:q[0],lon:q[1],lat:q[2],pop:q[3]})).filter(t=>{const n=Front.norm(t.name),c=Combat.anchor(t);if(c<0||names.has(n))return false;names.add(n);return true;});
 },
 neighbors(t){
  return this.towns().map(q=>({q,km:Front.km([t.lon,t.lat],[q.lon,q.lat])})).filter(x=>x.km>1&&x.km<=95).sort((a,b)=>a.km-b.km).slice(0,6).map(({q,km})=>{
   const dx=(q.lon-t.lon)*Math.cos(t.lat*Math.PI/180),dy=q.lat-t.lat;
   return {name:q.name,owner:this.owner(q),km:Math.round(km),direction:Math.abs(dx)>Math.abs(dy)?dx>0?'E':'W':dy>0?'N':'S'};
  });
 },
 geometry(t,owner){
  const c=Combat.anchor(t),en=new Set(Game.enemies(owner)),sides={},w=Front.W,x=c%w,y=(c/w)|0;
  for(const [name,dx,dy] of [['N',0,1],['E',1,0],['S',0,-1],['W',-1,0]]){
   let hostile=0,land=0;for(let d=2;d<=6;d++){const X=x+dx*d,Y=y+dy*d;if(X<0||Y<0||X>=w||Y>=Front.H)continue;const i=Y*w+X;if(!Front.pass(i))continue;land++;if(en.has(G.front.tags[Front.own[i]]))hostile++;}
   sides[name]=land?Math.round(100*hostile/land):null;
  }
  return {enemySides:Object.values(sides).filter(v=>v>=50).length,flanks:sides};
 },
 snapshot(){
  Front.ensure();Front.terr();const map=new Map(),known=G.front.objectives||[],side=Front.side(G.player),en=new Set(Game.enemies(G.player));
  for(const t of known)map.set(Front.norm(t.name),{...t,known:true});
  // Include unmentioned enemy towns close to the actual border of the front.
  const band=Combat.contactBand(G.player,35);
  for(const t of this.towns()){const c=Combat.anchor(t);if(band.dist[c]<=35&&en.has(this.owner(t)))map.set(Front.norm(t.name),map.get(Front.norm(t.name))||t);}
  const supplied={};for(const tag of new Set([...side,...en]))supplied[tag]=Combat.supply(Front.side(tag),tag,false);
  const rows=[...map.values()].slice(0,80).map(t=>{
   const owner=this.owner(t),c=Combat.anchor(t),s=Combat.state(t,t.by||G.player,{})||{status:'inactive'};
   return {...s,name:t.name,lon:t.lon,lat:t.lat,owner,by:t.by||G.player,tracked:!!t.known,region:Front.F.regs[Front.reg[c]],supplied:!!supplied[owner]?.[c],neighbors:this.neighbors(t),...this.geometry(t,owner)};
  });
  G.frontStates=rows;return rows;
 },
 // Compact, text-first view for the model. The raw snapshot is ~47k characters
 // on a mature save; this keeps the same facts in a readable table.
 brief(limit=44){
  const rows=this.snapshot().slice(0,limit),en=new Set(Game.enemies(G.player));
  const lines=rows.map(t=>{
   const nb=(t.neighbors||[]).slice(0,4).map(n=>`${n.name}(${n.owner},${n.km}км,${n.direction})`).join(' ');
   const sides=Object.entries(t.flanks||{}).filter(([,v])=>v!=null&&v>0).map(([k,v])=>k+':'+v).join(' ');
   return `${t.name} | ${t.owner} | ${t.supplied?'снабжён':'без снабжения'} | ${t.status}${sides?' | враг '+sides:''}${nb?' | '+nb:''}`;
  });
  return `ФРОНТ У КОНТАКТА (название | владелец | снабжение | состояние | соседи). Всего ${rows.length}:\n`+lines.join('\n');
 },
 progress(p){
  if(!p.targetRegions?.length)p.targetRegions=Object.keys(START_CONTEST).filter(id=>Front.has(id));
  const side=Front.side(p.owner||G.player),regions=p.targetRegions.filter(id=>Front.has(id)).map(id=>{
   const cs=Front.regCells[Front.ridx[id]].filter(i=>Front.pass(i)),held=cs.filter(i=>side.has(G.front.tags[Front.own[i]])).length;
   return {id,name:Game.regById[id].n,share:cs.length?+(held/cs.length).toFixed(4):0};
  });
  const controlled=regions.filter(r=>r.share>=.98).length;
  return {controlled,total:regions.length,threshold:.98,regions,text:`Контроль над ${controlled} из ${regions.length} регионов`};
 },
 auditProcesses(){Front.ensure();Front.terr();for(const p of [...(G.procs||[]),...(G.procHistory||[])])if(p.id==='p_svo'){
  p.control=this.progress(p);p.metric='regions';delete p.progress;delete p.eta;
 }},
 orderErrors(acts){
  const out=[];for(const [i,a] of acts.entries()){
   const c=Intent.contract(a);
   if(c&&(!Intent.ready(c)||c.kind!=='ground'||c.operation==='cancel'||c.plan?.maneuver))continue;
   // Unclassified orders keep the same deterministic check, straight from text.
   // A detected maneuver is exempt: its anchor is normally already held.
   let targets=null;
   if(c)targets=c.plan?.targets||[];
   else if(typeof Orders!=='undefined'&&['offensive','encircle'].includes(Orders.kind(String(a.t||'')))&&!Orders.of(a)?.maneuver)targets=(typeof TurnFlow!=='undefined'?TurnFlow.targets(String(a.t||'')):[]).map(t=>t.name);
   for(const name of targets||[]){const t=Front.find(name);if(t&&Front.side(G.player).has(this.owner(t)))out.push({n:i+1,place:t.name,error:'Город уже под контролем'});}
  }return out;
 },
 plannedFront(raw,acts,end){
  let plan=Array.isArray(raw)?raw.filter(x=>x&&typeof x==='object').slice(0,60).map(x=>{const o={...x};delete o.engineCell;delete o.maneuverId;delete o.plannedBy;return o;}):[];
  for(const op of Strategy.plans(end))if(!plan.some(p=>Game.tag(p.by)===op.by&&Front.norm(p.place)===Front.norm(op.place)))plan.push(op);
  plan=plan.filter(o=>Strategy.allowedPlan(o));
  Maneuvers.restore();
  // Unclassified text orders found maneuvers directly from their wording; the
  // maneuver lives while the order is present and dies with its cancellation.
  for(const a of acts||[]){
   if(a.k==='ev'||(typeof Intent!=='undefined'&&Intent.contract(a))||String(a.t).includes('[операция:'))continue;
   const t=String(a.t||''),kind=Maneuvers.kind(t);if(!kind||Maneuvers.stopped(t))continue;
   const anchor=(typeof TurnFlow!=='undefined'?TurnFlow.targets(t):[]).at(-1);if(!anchor)continue;
   const m=Maneuvers.prepare(t,anchor,G.player);if(m&&!m.foundedFrom)m.foundedFrom=t;
  }
  for(const m of G.front.maneuvers||[]){
   const fromActs=m.foundedFrom&&(acts||[]).some(a=>a.k!=='ev'&&a.t===m.foundedFrom);
   if(m.by!==G.player||(!Maneuvers.active(m)&&!fromActs))continue;
   for(const op of Maneuvers.plans(m,m.anchor,m.by,end))if(plan.length<60&&!plan.some(q=>q.engineCell===op.engineCell&&q.maneuverId===op.maneuverId&&q.date===op.date))plan.push(op);
  }
  return plan;
 },
 losses(d,engagements,from,to){
  const totals=new Map(),days=Math.max(1,D.diff(from,to));
  const add=tag=>{if(!totals.has(tag))totals.set(tag,{personnel:0,tanks:0,armored:0,artillery:0,aircraft:0,drones:0});return totals.get(tag);};
  for(const w of G.wars||[])for(const tag of [...w.a,...w.b])add(tag);
  for(const e of engagements){
   if(e.type==='strike')continue; // Confirmed object losses are counted separately.
   const attacker=add(e.by),defender=add(e.defender),urban=e.pop>100000?5:e.pop>20000?2.5:1;
   // Street fighting inside a besieged city costs more than a meeting engagement.
   const siege=typeof Combat!=='undefined'&&Combat.siegeInfo(Front.find(e.name)||{name:e.name})?1.4:1;
   const intensity=(e.type==='contest'?1.1:e.type==='encircle'?.65:e.type==='strike'?.4:1)*siege;
   const seed=[e.name,e.date,e.by].join('|').split('').reduce((n,ch)=>(n*31+ch.charCodeAt(0))>>>0,0),variation=.8+(seed%41)/100;
   const balance=Military.balance(e.by,e.defender,e.date).multiplier;
   const base=35*urban*intensity*Math.sqrt(Math.min(30,Math.max(1,e.days||days)))*variation;
   // Positional fighting on the prepared belt: the attacker pays more.
   const pos=e.type==='positional'?[1.5,.6]:[1,1];
   for(const [row,factor] of [[attacker,(e.type==='strike'?.12:1/Math.sqrt(balance))*pos[0]],[defender,Math.sqrt(balance)*pos[1]]]){
    const personnel=Math.round(base*factor);row.personnel+=personnel;row.tanks+=Math.round(personnel/130);row.armored+=Math.round(personnel/75);row.artillery+=Math.round(personnel/230);row.drones+=Math.round(personnel/60);
   }
  }
  const casualties=[],equipment_loss=[];
  for(const [tag,row]of totals){
   // Model estimates are constrained by the combat envelope; missing, invalid
   // or one-sided answers cannot suppress the other side's recorded losses.
   const candidate=(Array.isArray(d.casualties)?d.casualties:[]).filter(x=>x?.tag===tag).reduce((n,x)=>n+(Number.isFinite(x.personnel)&&x.personnel>=0?x.personnel:0),0);
   const useAI=row.personnel>0&&candidate>0,personnel=useAI?Math.round(Math.max(row.personnel*.5,Math.min(row.personnel*2,candidate))):row.personnel;
   casualties.push({tag,personnel,estimated:true,source:useAI?'ai_bounded':'combat_model'});
   const proposal=(Array.isArray(d.equipment_loss)?d.equipment_loss:[]).find(x=>x?.tag===tag)||{},equipment={tag,estimated:true};
   for(const k of ['tanks','armored','artillery','aircraft','drones'])equipment[k]=row[k]>0&&Number.isFinite(proposal[k])&&proposal[k]>=0?Math.round(Math.max(row[k]*.5,Math.min(row[k]*2,proposal[k]))):row[k];
   equipment.total=equipment.tanks+equipment.armored+equipment.artillery+equipment.aircraft+equipment.drones;equipment_loss.push(equipment);
  }
  for(const s of engagements){
   if(s.type!=='strike'||s.error||!s.attempted||!s.success||!s.defender)continue;
   const loss=s.outcome?.losses||s.objectHit?.losses;if(!loss)continue;
   let c=casualties.find(x=>x.tag===s.defender),e=equipment_loss.find(x=>x.tag===s.defender);
   if(!c){c={tag:s.defender,personnel:0,estimated:true,source:'object_model'};casualties.push(c);}
   if(!e){e={tag:s.defender,estimated:true,tanks:0,armored:0,artillery:0,aircraft:0,drones:0,total:0};equipment_loss.push(e);}
   const count=v=>Number.isFinite(v)&&v>=0?Math.round(v):0;
   c.personnel+=count(loss.personnel);
   for(const k of ['tanks','armored','artillery','aircraft','drones']){const n=count(loss[k]);e[k]+=n;e.total+=n;}
  }
  return {casualties,equipment_loss};
 },
 recordLosses(issue){
  G.losses=G.losses||{since:issue.from,estimated:true,totals:{}};
  for(const c of issue.casualties||[]){const old=G.losses.totals[c.tag]||(G.losses.totals[c.tag]={personnel:0,equipment:0});old.personnel+=c.personnel;old.equipment+=(issue.equipment_loss||[]).find(e=>e.tag===c.tag)?.total||0;}
 },
 reconcile(){
  if(typeof Strategy!=='undefined')Strategy.repairTargets();
  if(typeof Economy!=='undefined')Economy.restoreActive();
  this.auditProcesses();this.snapshot();
  if(typeof Maneuvers!=='undefined')Maneuvers.restore();
  const last=(G.issues||[]).at(-1);if(last&&last.to===G.date){last.operationProgress=(G.procs||[]).filter(p=>p.metric==='regions').map(p=>({title:p.title,...p.control}));last.frontStates=G.frontStates.map(s=>({...s}));}
  for(const issue of G.issues||[])for(const r of issue.results||[]){const order=issue.acts?.[r.n-1];
   if(typeof Intelligence!=='undefined'&&order&&Intelligence.strikeOnly(order)&&!r.strikeRepaired){Intelligence.result(r,issue,order);r.strikeRepaired=true;}
   if(order)WarReport.concise(r,issue);
   if(order&&this.civilian(order)&&/территориальн|продвижени|обороняющ|сохранили контроль/i.test(r.text)){
    r.reportedText=r.reportedText||r.text;
    const original=r.reportedText;
    r.text=/льгот|пособи|пенси|выплат|жиль|гуманитар|граждан/i.test(original)&&!/^Существенных/.test(original)?WarReport.clean(original):'Гражданская мера поддержки принята к рассмотрению. В старом выпуске не сохранены проверяемые расходы и число получателей; военная сводка была ошибочно подставлена вместо результата.';
    if(r.text.startsWith('Гражданская мера'))r.ok='частично';r.civilianRepaired=true;
   }
   if(typeof Maneuvers!=='undefined'&&order&&Operations.offensive(order)&&Maneuvers.kind(order)&&!issue.maneuvers&&/установили контроль|город взят|город захвачен/i.test(r.text)){
    r.reportedText=r.reportedText||r.text;r.ok='частично';r.text='В старом выпуске владение центральным городом было ошибочно засчитано как результат манёвра. Данных о новом смыкании флангов в этом выпуске нет.';r.maneuverRepaired=true;
   }
  }
 }
};
