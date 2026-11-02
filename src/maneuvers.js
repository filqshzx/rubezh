// Maneuvers operate on connected land cells, not on the name of an owned town.
// Plans are proposals: Frontage still enforces movement, terrain and city guards.
const Maneuvers={
 restore(){
  // Persisted geometry survives reload; prose history cannot create new orders.
  for(const op of Strategy.active(G.player))if(op.kind==='maneuver')
   for(const name of op.targets){const anchor=Front.find(name);if(!anchor)continue;
    if(op.authorization?.plan?.maneuver)this.prepare({t:op.authorization.source,decision:op.authorization},anchor,G.player);
    // An unclassified order still founds the maneuver from its text.
    else this.prepare(op.title,anchor,G.player);
   }
 },
 active(m){return m.by!==G.player||Strategy.active(m.by).some(o=>o.kind==='maneuver'&&o.targets.some(n=>Front.norm(n)===Front.norm(m.anchor.name)));},
 kind(text){return /клещ|кот[её]л|сомк|смык|замк|кольц|окруж|охват.{0,40}фланг/i.test(text)?'pincer':/коридор|фланг|расшир/i.test(text)?'corridor':null;},
 stopped(text){const c=typeof Intent==='undefined'?null:Intent.lookup(text);if(c)return Intent.ready(c)&&c.kind==='ground'&&c.operation==='cancel';return /отмен|прекрат|останов|запрет|не\s+(?:наступ|атак|расшир|смык|смыкат|сомк)/i.test(text);},
 rear(by,blocked){
  const F=Front,side=F.side(by),own=i=>F.pass(i)&&side.has(G.front.tags[F.own[i]])&&(!blocked||!blocked.has(i)),seen=new Uint8Array(F.own.length),queue=[];
  const push=i=>{if(own(i)&&!seen[i]){seen[i]=1;queue.push(i);}};
  Combat.roots(side).forEach(push);for(const tag of side)(F.border[tag]||[]).forEach(push);
  for(let h=0;h<queue.length;h++)for(const j of F.N4(queue[h]))push(j);
  return seen;
 },
 neck(anchor,by){
  const F=Front,side=F.side(by),en=new Set(Game.enemies(by)),sp=Combat.supply(side,by),enemyTags=[...en],supplied={};
  for(const tag of enemyTags)supplied[tag]=this.rear(tag);
  const nearby=Combat.disk(Combat.anchor(anchor),85),candidates=[];
  for(const i of nearby){if(!F.pass(i)||!en.has(G.front.tags[F.own[i]]))continue;
   for(const stride of [1,F.W]){
    const ends=[];for(const sign of [-1,1]){let found=-1,path=[];for(let d=1;d<=12;d++){
     const j=i+sign*d*stride;if(j<0||j>=F.own.length||stride===1&&Math.floor(j/F.W)!==Math.floor(i/F.W)||!F.pass(j))break;
     path.push(j);if(sp[j]===1&&side.has(G.front.tags[F.own[j]])){found=j;break;}
     if(!en.has(G.front.tags[F.own[j]]))break;
    }ends.push({i:found,path});}
    if(ends.some(e=>e.i<0))continue;
    const width=F.km(F.cellLL(ends[0].i),F.cellLL(ends[1].i));if(width>65||width<5)continue;
    const cut=[i,...ends.flatMap(e=>e.path)].filter(j=>en.has(G.front.tags[F.own[j]]));
    candidates.push({i,ends:ends.map(e=>e.i),cut,width,near:F.km(F.cellLL(i),[anchor.lon,anchor.lat])});
   }
  }
  // Test a few distinct, narrow cuts without changing the live map. A mere
  // friendly city or three hostile directions cannot count as an encirclement.
  candidates.sort((a,b)=>(a.width+a.near*.15)-(b.width+b.near*.15));const tested=[],seen=new Set();
  for(const c of candidates){if(tested.length>=24)break;if(tested.some(t=>F.km(F.cellLL(c.i),F.cellLL(t.i))<7))continue;tested.push(c);
   const blocked=new Set(c.cut),pocket=[];for(const tag of enemyTags){const after=this.rear(tag,blocked),before=supplied[tag];
    for(const i of nearby)if(!blocked.has(i)&&before[i]&&!after[i]&&G.front.tags[F.own[i]]===tag)pocket.push(i);
   }
   if(pocket.length<6)continue;
   const score=pocket.length/(8+c.width+c.near*.1);if(!seen.has(c.i)){seen.add(c.i);c.pocket=pocket;c.score=score;}
  }
  return tested.filter(c=>c.pocket).sort((a,b)=>b.score-a.score)[0]||null;
 },
 prepare(text,anchor,by){
  if(text&&typeof text==='object'&&text.id&&text.anchor)return this.active(text)?text:null;
  const c=Intent.contract(text),kind=c?c.plan?.maneuver:(typeof text==='string'?this.kind(text):null);
  if(!kind)return null;
  if(c&&(c.kind!=='ground'||c.mode!=='execute'||c.operation==='cancel'))return null;
  const list=G.front.maneuvers||(G.front.maneuvers=[]),id=by+'_'+Front.norm(anchor.name)+'_'+kind;
  let m=list.find(m=>m.id===id);if(m)return m;
  const neck=kind==='pincer'?this.neck(anchor,by):null,area=Combat.disk(Combat.anchor(anchor),65),enemy=new Set(Game.enemies(by));
  m={id,by,kind,anchor:{name:anchor.name,lon:anchor.lon,lat:anchor.lat},start:G.date,anchorOwner:Operations.owner(anchor),cut:neck?.cut||[],ends:neck?.ends||[],aim:neck?.i??null,pocket:neck?.pocket||[],area,initialEnemy:area.filter(i=>enemy.has(G.front.tags[Front.own[i]])).length,...(c?.plan?.jaws?.length?{jaws:c.plan.jaws.slice(0,4)}:{})};
  list.push(m);G.front.maneuvers=list.slice(-30);return m;
 },
 source(cell,by,band){
  const F=Front;let i=cell,guard=0;
  while(!band.sp[i]&&guard++<100){let next=-1,best=band.dist[i];for(const j of F.N4(i))if(band.dist[j]<best){best=band.dist[j];next=j;}if(next<0)return null;i=next;}
  if(band.sp[i]===1)return {cell:i,from:'Исходный рубеж',from_lon:F.cellLL(i)[0],from_lat:F.cellLL(i)[1]};
  for(const [tag,cells]of Object.entries(F.border))if(cells.has(i)&&(F.side(by).has(tag)||(G.pacts||[]).some(p=>p.parties.includes(by)&&p.parties.includes(tag))))return {cell:i,from:tag};
  return null;
 },
 point(cell,source,by,date,label,extra={}){
  const [lon,lat]=Front.cellLL(cell);return {place:label,lon,lat,engineCell:cell,by,type:'broad',from:source.from,from_lon:source.from_lon,from_lat:source.from_lat,width_km:32,date,operation:'routine',plannedBy:'maneuver_geometry',...extra};
 },
 plans(text,anchor,by,end){
  const m=this.prepare(text,anchor,by);if(!m)return [];
  if(this.status(m).complete)return [];
  const side=Front.side(by),en=new Set(Game.enemies(by)),sp=Combat.supply(side,by),out=[];
  if(m.cut.some(i=>en.has(G.front.tags[Front.own[i]]))&&m.ends.every(i=>sp[i]===1)){
   const remaining=m.cut.filter(i=>en.has(G.front.tags[Front.own[i]]));
   for(let n=0;n<m.ends.length;n++){
    const aim=remaining.slice().sort((a,b)=>Front.km(Front.cellLL(a),Front.cellLL(m.ends[n]))-Front.km(Front.cellLL(b),Front.cellLL(m.ends[n])))[Math.floor(remaining.length/2)],ll=Front.cellLL(m.ends[n]);
    out.push(this.point(aim,{from:'Исходный рубеж',from_lon:ll[0],from_lat:ll[1]},by,end,`${n===0?'Первый':'Второй'} фланг: ${anchor.name}`,{maneuverId:m.id,width_km:22}));
   }
   return out;
  }
  // No narrow neck yet: pressure the actual flanks, including unnamed land.
  const band=Combat.contactBand(by,32),candidates=[],guarded=Front.cityMask();
  for(const i of m.area){if(!Front.pass(i)||!en.has(G.front.tags[Front.own[i]])||band.dist[i]<6||band.dist[i]>28||Front.T[i]===3||guarded[i])continue;
   const ll=Front.cellLL(i),dx=(ll[0]-anchor.lon)*Math.cos(anchor.lat*Math.PI/180),dy=ll[1]-anchor.lat,direction=Math.abs(dx)>Math.abs(dy)?dx>0?'E':'W':dy>0?'N':'S';
   candidates.push({i,direction,score:band.dist[i]*.4+Front.km(ll,[anchor.lon,anchor.lat])*.12});
  }
  candidates.sort((a,b)=>a.score-b.score);const used=new Set();
  for(const c of candidates){if(used.has(c.direction))continue;const source=this.source(c.i,by,band);if(!source)continue;used.add(c.direction);
   out.push(this.point(c.i,source,by,end,`Фланг ${c.direction}: ${anchor.name}`,{maneuverId:m.id}));if(out.length>=3)break;
  }
  // Far from the contact line the jaws first close up to their start towns
  // («клещами от Купянска и Славянска на Изюм»).
  if(out.length<2)for(const name of m.jaws||[]){const t=Front.find(name);if(!t||!en.has(Operations.owner(t))||out.some(o=>Front.norm(String(o.place))===Front.norm(t.name)))continue;
   out.push({place:t.name,by,type:'broad',date:end,operation:'routine',plannedBy:'maneuver_jaw',maneuverId:m.id,width_km:32});if(out.length>=3)break;}
  return out;
 },
 status(m){
  const en=new Set(Game.enemies(m.by)),supplied={};for(const tag of en)supplied[tag]=this.rear(tag);
  const remaining=m.pocket.filter(i=>en.has(G.front.tags[Front.own[i]])),isolated=remaining.filter(i=>!supplied[G.front.tags[Front.own[i]]][i]).length;
  const hostile=m.area.filter(i=>en.has(G.front.tags[Front.own[i]])).length,cutLeft=m.cut.filter(i=>en.has(G.front.tags[Front.own[i]])).length;
  const complete=m.kind==='pincer'&&m.pocket.length>=6&&(remaining.length===0||isolated===remaining.length);
  const cellArea=Front.kmx(m.anchor.lat)*Front.kmy,gapKm=cutLeft*(m.ends.length===2&&m.ends[0]%Front.W!==m.ends[1]%Front.W?Front.kmx(m.anchor.lat):Front.kmy);
  return {id:m.id,kind:m.kind,anchor:m.anchor.name,by:m.by,anchorWasHeld:Front.side(m.by).has(m.anchorOwner),initialEnemy:m.initialEnemy,remainingEnemy:hostile,newlyControlled:Math.max(0,m.initialEnemy-hostile),pocketCells:m.pocket.length,remainingPocket:remaining.length,isolated,cutLeft,cellArea,gapKm:+gapKm.toFixed(1),isolatedKm2:Math.round(isolated*cellArea),pocketKm2:Math.round(remaining.length*cellArea),complete};
 },
 // Genitive of a one-word town name for «в районе Изюма»; other names stay quoted.
 gen(name){const s=String(name||'');if(!/^[А-ЯЁ][а-яё]+$/.test(s))return `«${s}»`;
  if(/[бвгджзклмнпрстфхцчшщ]$/.test(s))return s+'а';if(/ь$/.test(s))return s.slice(0,-1)+'я';if(/й$/.test(s))return s.slice(0,-1)+'я';
  if(/[гкхжшчщ]а$/.test(s))return s.slice(0,-1)+'и';if(/а$/.test(s))return s.slice(0,-1)+'ы';if(/я$/.test(s))return s.slice(0,-1)+'и';if(/ье$/.test(s))return s.slice(0,-1)+'я';return `«${s}»`;},
 report(order,issue){
  const kind=this.kind(order);if(!kind)return null;const names=new Set(TurnFlow.targets(order).map(t=>Front.norm(t.name))),states=(issue.maneuvers||[]).filter(m=>m.kind===kind&&names.has(Front.norm(m.anchor))&&m.by===G.player);
  // No maneuver was set up this period: the order is reported by its ordinary front facts.
  if(!states.length)return null;
  const text=states.map(s=>{
   if(s.complete)return (s.anchorWasHeld?`${s.anchor} удерживался ещё до операции. `:'')+(s.completedBefore?`В районе ${this.gen(s.anchor)} клещи уже были сомкнуты к началу хода; нового окружения за этот период нет.`:`В районе ${this.gen(s.anchor)} ${s.remainingPocket?'перекрыта сухопутная связь вражеского участка с тылом (около '+s.isolatedKm2+' км²)':'вражеский участок занят'}. Клещи сомкнуты; это результат изменения контроля вокруг города.`);
   const changed=s.changedThisTurn??s.newlyControlled,progress=changed?`За этот ход под контроль перешло около ${Math.round(changed*(s.cellArea||1))} км² прилегающей территории. `:'';
   return `${s.anchor}: ${progress}`+(s.kind==='pincer'?(s.pocketCells?`Клещи ещё не сомкнуты: остаётся проход около ${s.gapKm??s.cutLeft} км; отрезано от тыла около ${s.isolatedKm2??s.isolated} из ${s.pocketKm2??s.remainingPocket} км² намеченного участка.`:'Замкнутого котла пока нет; продолжается сближение флангов по соседним участкам.'):'Коридор расширяется по прилегающей территории; владение его центральным городом не является новым захватом.');
  }).join(' ');
  return {ok:states.every(s=>s.complete)?'успех':states.some(s=>(s.changedThisTurn??s.newlyControlled)>0||s.isolatedThisTurn>0)?'частично':'провал',text};
 },
 campaignPlans(date,span=7,acts=[]){
  const out=[],actors=new Set();
  if(typeof Strategy!=='undefined')for(const op of Strategy.ensure().operations)if(op.status==='active'&&op.kind!=='war'&&op.kind!=='maneuver'&&(op.regions.length||op.targets.length))actors.add(op.by);
  for(const m of G.front.maneuvers||[])if(!this.status(m).complete)actors.add(m.by);
  // The player's p_svo record is a state of war, not an order to attack
  // everywhere. NPC offensives still come from their own active processes.
  for(const p of G.procs||[])if((!p.status||p.status==='active')&&Operations.offensive(p.title)&&(p.owner!==G.player||p.id!=='p_svo'))actors.add(p.owner);
  for(const by of actors){
   if(!Game.enemies(by).length)continue;
   const blocked=[];
   // Standing state is authoritative; historical prose cannot cancel or restart it.
   for(const m of G.front.maneuvers||[])if(m.by===by&&this.active(m)&&!this.status(m).complete)out.push(...this.plans(m,m.anchor,by,date));
   if(out.filter(o=>o.by===by).length>=4)continue;
   const standing=typeof Strategy==='undefined'?[]:Strategy.regional(by);
   // NPC offensives come from their own general staff. The old p_svo fallback
   // is kept only for builds where the staff module is not loaded.
   const npcRegions=by===G.player?[]:typeof EnemyAI!=='undefined'?[]:(G.procs||[]).filter(p=>p.owner===by&&p.id==='p_svo'&&(!p.status||p.status==='active')).flatMap(p=>p.targetRegions?.length?p.targetRegions:Object.keys(START_CONTEST).filter(id=>Front.has(id)));
   const regions=standing.length?standing:npcRegions;
   if(!regions.length)continue;
   // A whole-front order presses on more sectors at once than a regional one.
   const cap=typeof Strategy!=='undefined'&&Strategy.active(by).some(o=>o.wide)?8:4;
   const budget=Math.min(55,Math.max(10,Front.advanceKm(by,span)*.85)),band=Combat.contactBand(by,budget),en=new Set(Game.enemies(by)),guarded=Front.cityMask();let candidates=[];
   for(const id of regions){if(by===G.player&&typeof Strategy!=='undefined'&&Strategy.excludedRegion(id,by))continue;const cells=Front.regCells[Front.ridx[id]]||[];let best=null;
    for(const i of cells){if(!Front.pass(i)||!en.has(G.front.tags[Front.own[i]])||Front.T[i]===3||guarded[i]||band.dist[i]<5||band.dist[i]>budget||blocked.some(t=>Front.km(Front.cellLL(i),[t.lon,t.lat])<=65))continue;
     const score=Math.abs(band.dist[i]-budget*.7)+(typeof Frontage==='undefined'||!Frontage.fortified?0:Frontage.fortified(i,G.front.tags[Front.own[i]])*40);if(!best||score<best.score)best={i,score,id};
    }if(best)candidates.push(best);
   }
   // With the period's concept (Tempo.focus) the effort stays on its main
   // axes: only sectors near the planned thrusts, at most one per thrust.
   const focus=typeof Tempo!=='undefined'?Tempo.focus(by,date):null;let limit=cap;
   if(focus){const near=c=>Math.min(...focus.map(f=>Front.km(Front.cellLL(c.i),[f.lon,f.lat])));candidates=candidates.filter(c=>near(c)<=160).sort((a,b)=>near(a)-near(b));limit=Math.min(cap,focus.length);}
   // Rotate theaters instead of spending every pulse on the first region.
   const shift=focus?0:(Math.floor(D.diff(START_DATE,date)/7)%Math.max(1,candidates.length));
   for(let n=0;n<candidates.length&&out.filter(o=>o.by===by).length<limit;n++){
    const c=candidates[(n+shift)%candidates.length],source=this.source(c.i,by,band);if(!source)continue;
    out.push(this.point(c.i,source,by,date,`Продвижение: ${Game.regById[c.id].n}`,{plannedBy:'campaign_continuation',width_km:46}));
   }
  }
  // The general staff of every non-player side proposes its own moves. Plans
  // still pass through the same supply, terrain and garrison checks.
  if(typeof EnemyAI!=='undefined')for(const p of EnemyAI.plans(date,span,acts))if(!out.some(o=>o.by===p.by&&Front.norm(o.place)===Front.norm(p.place)))out.push(p);
  return out.slice(0,14);
 },
 completeProcesses(issue){
  for(const p of G.procs||[]){const plan=p.authorization?.plan;if(p.owner===G.player&&!plan?.maneuver)continue;if((plan?.maneuver||this.kind(p.title))!=='pincer')continue;const names=(plan?plan.anchors:TurnFlow.targets(p.title).map(t=>t.name)).map(Front.norm),states=(issue.maneuvers||[]).filter(s=>s.by===p.owner&&s.kind==='pincer'&&names.includes(Front.norm(s.anchor)));
   if(!states.length||!states.every(s=>s.complete))continue;
   p.status='done';p.end=issue.to;p.note='Смыкание флангов подтверждено перекрытием связи вражеского участка с тылом.';p.progress=100;
   G.procHistory=[...(G.procHistory||[]),{...p}].slice(-80);issue.procDone=issue.procDone||[];if(!issue.procDone.some(x=>x.id===p.id))issue.procDone.push({...p});
  }
  G.procs=(G.procs||[]).filter(p=>!p.status||p.status==='active');
  G.marks=(G.marks||[]).filter(m=>!String(m.tie||'').startsWith('proc:')||G.procs.some(p=>'proc:'+p.id===m.tie));
 },
 brief(){return JSON.stringify((G.front.maneuvers||[]).map(m=>({...this.status(m),arms:m.ends.map(i=>({lon:Front.cellLL(i)[0],lat:Front.cellLL(i)[1],owner:G.front.tags[Front.own[i]]})),gap:m.cut.filter(i=>Game.enemies(m.by).includes(G.front.tags[Front.own[i]])).map(i=>Front.cellLL(i))})));}
};
