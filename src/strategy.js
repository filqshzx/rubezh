// Transparent game-scale rules. Stocks are abstract units, not real arsenals.
const Strategy={
 rules:{stock:300,stockCap:600,production:3,costSingle:6,costMass:4,costIntel:3,unitCost:.005,logisticsRepair:30,productionRepair:60},
 ensure(){return G.strategy||(G.strategy={v:1,sides:{},damage:[],operations:[],fatigue:{}});},
 side(tag,date=G.date){const s=this.ensure();return s.sides[tag]||(s.sides[tag]={stock:this.rules.stock,date,spent:0});},
 region(t){if(!t||!Number.isFinite(t.lon)||!Number.isFinite(t.lat))return null;const c=Combat.anchor(t);return c<0?null:Front.F.regs[Front.reg[c]];},
 damage(tag,region,date=G.date){
  const rows=this.ensure().damage.filter(d=>d.owner===tag&&d.region===region&&d.date<=date),out={logistics:0,production:0};
  for(const d of rows){const days=Math.max(0,D.diff(d.date,date)),repair=typeof WorldProjects==='undefined'?null:WorldProjects.ensure().find(s=>s.tag===tag&&s.region===region&&s.kind==='recovery'&&s.start<=date&&WorldProjects.control(s)===tag),active=repair&&(repair.work>=repair.required||G.economy?.policies?.[tag]?.recovery?.date===repair.start),until=repair&&!active?(repair.pausedAt||repair.last):date,extra=repair?Math.max(0,D.diff(repair.start>d.date?repair.start:d.date,until<date?until:date))*.3:0;out.logistics+=d.logistics*Math.max(0,1-(days+extra)/this.rules.logisticsRepair);out.production+=d.production*Math.max(0,1-(days+extra)/this.rules.productionRepair);}
  out.logistics=Math.min(.5,out.logistics);out.production=Math.min(.4,out.production);
  // Object damage persists until repair crews finish, independent of the
  // short-lived strike ledger. Taking the maximum avoids double counting.
  if(typeof Infra!=='undefined'){const loss=Infra.regionLoss(tag,region);if(loss.logistics>out.logistics)out.logistics=loss.logistics;if(loss.production>out.production)out.production=loss.production;}
  return out;
 },
 nationalDamage(tag,date){
  const regions=Game.regions.filter(r=>!r.whole&&r.c===tag&&Front.has(r.id)),total=regions.reduce((n,r)=>n+Front.regCells[Front.ridx[r.id]].length,0)||1;
  const strikes=regions.reduce((n,r)=>n+this.damage(tag,r.id,date).production*Front.regCells[Front.ridx[r.id]].length/total,0);
  // A country whose power, industry and rail are degraded produces less even
  // where no missile landed. This is the engine's number, not the model's.
  const infra=typeof Infra==='undefined'?0:Math.max(0,1-Infra.industry(tag))*.5;
  return Math.min(1,strikes+infra);
 },
 replenish(tag,to){
  const s=this.side(tag,to);if(to<=s.date)return 0;
  let produced=0;const logistics=Military.profile(tag,s.date).values.logistics;
  for(let day=s.date;day<to;day=D.add(day,1))produced+=(this.rules.production+(typeof WorldProjects==='undefined'?0:Math.min(.36,WorldProjects.production(tag,day))))*(.6+logistics/125)*(1-this.nationalDamage(tag,day));
  const before=s.stock;s.stock=Math.min(this.rules.stockCap,s.stock+produced);s.date=to;return +(s.stock-before).toFixed(2);
 },
 stopped(s){return /отмен|приостанов|прекрат|останов|запрет|не\s+(?:наступ|атак)/i.test(s);},
 // "Do not attack X" is a local ban, not a cancellation of every operation.
 cancelOrder(s){return /отмен|приостанов|прекрат|останов|запрет/i.test(s);},
 ban(text){return this.clauses(text).some(c=>this.negations(c,text).length>0);},
 // Negated offensive acts of a clause: «не наступать на Херсон», «Киев не
 // брать», «кроме Одессы», «в город не входить» (the town named in the
 // clause). The negation must govern the verb: «не дожидаясь подкреплений»,
 // «не только», «кроме того» ban nothing. Beside a positive encirclement
 // («окружить Мариуполь, в город не входить») the ban covers the assault only.
 OFFENSE:/(наступ|атак|штурм|брать|взять|бомб|обстрел|удар|бо[йеё]|захват|окруж|клещ)/i,
 NEGATED:/(?:^|[\s,(])(?:не|без)\s+(?!только|просто|менее|более|позднее|позже|раньше|дожида|теряя|останавлива|снижая|прекраща|ослабля|медл|отвлека|считаясь|взирая|допуская\s+паузы)(?:[^\s,.;:]+\s+){0,2}?(?:наступ|атак|штурм|брать|бер[уиё]|взять|взят|бомб|обстрел|удар|бо[йеё]|захват|окруж|клещ|блокир|вход|вой(?:ти|д)|заход|трога|втягив|продвиг|приближ)/i,
 negations(c,whole=c){
  c=String(c||'');whole=String(whole||c);const out=[],parts=c.split(/\s*,\s*/).filter(Boolean),all=this.clauses(whole).flatMap(q=>q.split(/\s*,\s*/)).filter(Boolean),siege=/окруж|блокир|кольц|осад/i;
  const except=p=>/(?:^|[\s(])(?:исключ\w*|кроме)\s+(?!того|этого|прочего|всего\s+прочего)/i.test(p)&&this.OFFENSE.test(c);
  // The verb a negation governs: the first offensive word after «не»/«без».
  const governed=p=>[...p.matchAll(new RegExp(this.NEGATED.source+'\\S*','gi'))].map(m=>m[0]);
  const negSiege=p=>governed(p).some(x=>/(?:окруж|клещ|блокир|осад)\S*$/i.test(x)),negTake=p=>governed(p).some(x=>!/(?:окруж|клещ|блокир|осад)\S*$/i.test(x));
  // What the order still says once the negated verbs are taken out.
  const rest=p=>governed(p).reduce((s,x)=>s.replace(x,' '),p);
  const positiveSiege=all.some(p=>siege.test(rest(p))),positiveTake=all.some(p=>/взять|взят|штурм|захват|наступ|брать/i.test(rest(p)));
  for(const p of parts){if(!this.NEGATED.test(p)&&!except(p))continue;
   // «Не окружать Чернигов, взять его штурмом»: a choice of method, not a ban.
   if(negSiege(p)&&!negTake(p)&&positiveTake)continue;
   let targets=TurnFlow.targets(p).map(t=>t.name),regions=this.regions(p);
   // «в город не входить»: the town is the one the clause names.
   if(!targets.length&&!regions.length&&/(?<![\p{L}])(?:город\S*|пункт\S*|него|его|туда|ним|центр\S*)(?![\p{L}])/iu.test(p)){targets=TurnFlow.targets(c).map(t=>t.name);regions=this.regions(c);}
   out.push({targets,regions,assaultOnly:positiveSiege&&!negSiege(p),text:p});
  }
  return out;
 },
 // A standing offensive is an order of the player, not the state of the war.
 // The old p_svo process used to generate a permanent "attack everywhere"
 // operation; it is kept only as a war record and never produces plans.
 restore(){this.repairTargets();const state=this.ensure();state.exclusions=state.exclusions||[];this.repairWideOrders();
  for(const op of state.operations)if(op.sourceProcess==='p_svo'&&op.kind!=='war'){op.kind='war';op.targets=[];op.regions=[];op.migratedWar=1;op.last=null;}
  // Existing bans are saved state. Never reconstruct authority from old prose.
  state.exclusionsV=3;
 },
 // Split an order into clauses so "не наступать на X" is read together with X.
 clauses(text){return String(text||'').split(/[.;\n]+|,\s*(?=(?:а|но|и|однако|затем|после)\s)/i).map(s=>s.trim()).filter(Boolean);},
 // Explicit prohibitions of the player. They are remembered until a later
 // positive order names the same place or region.
 exclusionsFrom(text){
  const out=[];
  for(const c of this.clauses(text))for(const x of this.negations(c,text)){
   for(const name of x.targets)out.push({kind:'target',name,key:Front.norm(name),text:c,...(x.assaultOnly?{assaultOnly:true}:{})});
   for(const id of x.regions)out.push({kind:'region',id,key:id,text:c,...(x.assaultOnly?{assaultOnly:true}:{})});
  }
  return out;
 },
 remember(text,from){
  const decision=Intent.lookup(text);if(decision&&decision.kind!=='ground'||Intent.deferred(text)||Intent.media(text))return [];
  const state=this.ensure();state.exclusions=state.exclusions||[];const added=[];
  // Clauses are applied in order: a later ban overrides an earlier permission,
  // and a later positive order lifts an earlier ban.
  const put=e=>{added.push(e);state.exclusions=state.exclusions.filter(x=>!(x.kind===e.kind&&x.key===e.key));state.exclusions.push(e);};
  for(const c of this.clauses(text)){
   const bans=this.negations(c,text);
   if(bans.length){
    for(const x of bans){const flag=x.assaultOnly?{assaultOnly:true}:{};
     for(const name of x.targets)put({kind:'target',name,key:Front.norm(name),text:c,date:from,...flag});
     for(const id of x.regions)put({kind:'region',id,key:id,text:c,date:from,...flag});
     // A ban with no place at all («не наступать») is a general stand-down;
     // places this very order sends the troops to stay allowed.
     if(!x.targets.length&&!x.regions.length&&!state.exclusions.some(e=>e.kind==='all')){const keep=[...new Set(this.clauses(text).flatMap(q=>q.split(/\s*,\s*/)).filter(q=>this.OFFENSE.test(q)&&!this.NEGATED.test(q)).flatMap(q=>TurnFlow.targets(q).map(t=>Front.norm(t.name))))];state.exclusions.push({kind:'all',key:'all',text:c,date:from,...(keep.length?{except:keep}:{})});added.push({kind:'all',key:'all',text:c});}
    }
   }else{
    // Only a ground offensive lifts a ban. A missile strike on the same place
    // is not an order to storm it, and a stop order never lifts one.
    if(!/(наступ|штурм|брать|взять|захват|освобожд|окруж|клещ|коридор|продвиж)/i.test(c))continue;
    if(this.cancelOrder(c)||/(?:^|\s)(?:не|без|исключ\w*|кроме)\s+/i.test(c))continue;
    // A positive advance order lifts even a general stand-down.
    if(TurnFlow.targets(c).length||this.regions(c).length||Operations.offensive(c))state.exclusions=state.exclusions.filter(e=>e.kind!=='all');
    const banned=[...state.exclusions].filter(e=>e.kind==='target'),bannedRegions=[...state.exclusions].filter(e=>e.kind==='region');
    const n=Front.norm(c);
    const names=new Set(banned.filter(e=>n.includes(e.key)).map(e=>e.key));
    if(!names.size&&!bannedRegions.length)continue;
    const regs=bannedRegions.length?new Set(this.regions(c)):new Set();
    if(names.size)state.exclusions=state.exclusions.filter(e=>e.kind!=='target'||!names.has(e.key));
    if(regs.size)state.exclusions=state.exclusions.filter(e=>e.kind!=='region'||!regs.has(e.id));
   }
  }
  state.exclusions=state.exclusions.slice(-40);
  return added;
 },
 // The player's bans bind the coalition: allies (ДНР, ЛНР) do not storm a
 // town the player excluded either.
 allied(by){const tag=Game.tag(by);return !!tag&&(tag===G.player||Front.side(G.player).has(tag));},
 // opening: the explicit targets of a new offensive order open their own
 // sector in a general stand-down — «all» bans do not stop them.
 excluded(t,by,type=null,opening=false){
  if(!t||!this.allied(by))return false;
  const state=this.ensure(),name=Front.norm(t.name||t),region=Number.isFinite(t.lon)&&Number.isFinite(t.lat)?this.region(t):null;
  return (state.exclusions||[]).some(e=>!(e.assaultOnly&&type==='encircle')&&(e.kind==='all'?!opening&&!(e.except||[]).includes(name)&&!(region&&(e.exceptRegions||[]).includes(region)):e.kind==='target'?e.key===name:e.kind==='region'?e.id===region:false));
 },
 // The sector an offensive opens in a stand-down: its towns (and pincer jaws);
 // whole regions only for a regional push, a pincer's area by its towns' regions.
 sector(o){const names=[...(o.targets||[]),...(o.jaws||[])],regs=o.kind==='regional'?(o.regions||[]).slice():o.kind==='maneuver'?names.map(n=>{const t=Front.find(n);return t?this.region(t):null;}).filter(Boolean):[];return {names,regions:[...new Set(regs)]};},
 // «Жёсткая оборона на всём фронте» stays in force everywhere else.
 open(o,onlyDate=null){const st=this.ensure(),{names,regions}=this.sector(o);if(!names.length&&!regions.length)return;
  const add=(list,xs)=>[...new Set([...(list||[]),...xs])].slice(-16);
  for(const e of st.exclusions||[])if(e.kind==='all'&&(!onlyDate||e.date===onlyDate)){if(names.length)e.except=add(e.except,names.map(n=>Front.norm(n)));if(regions.length)e.exceptRegions=add(e.exceptRegions,regions);}
  for(const h of st.halts||[])if(h.all&&(!onlyDate||h.date===onlyDate)){if(names.length)h.except=add(h.except,names);if(regions.length)h.exceptRegions=add(h.exceptRegions,regions);}
 },
 // An operation started or resumed by another order of this same turn.
 fresh(op,from){return op.start===from||op.resumed===from;},
 regionNamed(text){return (typeof Orders!=='undefined'&&Orders.regions(text).ids.length>0)||this.regions(text).length>0;},
 // «Жёсткая оборона на всём фронте», «отменить все наступления»: the stand-down
 // binds the allies too; a halt under a town or in a region stops them there.
 // A later offensive order on the same scope lifts it.
 halts(){const st=this.ensure();return st.halts||(st.halts=[]);},
 everywhere(text){return /(?:на|по)\s+вс(?:ём|ем|ему|ей)\s+(?:фронт|лини)|на\s+всех\s+(?:направлениях|участках)|(?<![\p{L}])(?:везде|повсюду)(?![\p{L}])|(?<![\p{L}])вс[еёя]\s+(?:текущие\s+|наши\s+|активные\s+)?(?:наступлен|операци|атак|боев)/iu.test(String(text||''));},
 halt(scope,from,text){const st=this.ensure(),list=this.halts(),targets=(scope.targets||[]).slice(0,8),regions=(scope.regions||[]).slice(0,8);
  const key=scope.all?'all':[...targets.map(n=>Front.norm(n)),...regions].sort().join('|');if(!key)return;
  const row={key,all:!!scope.all,targets,regions,date:from,text:String(text||'').slice(0,200)};st.halts=[...list.filter(h=>h.key!==key),row].slice(-20);},
 lift(scope){const st=this.ensure();if(!st.halts?.length)return;if(scope.all){st.halts=[];return;}
  const names=new Set((scope.targets||[]).map(n=>Front.norm(n))),regs=new Set(scope.regions||[]),near=(a,b)=>{const p=Front.find(a),q=Front.find(b);return !!p&&!!q&&Front.km([p.lon,p.lat],[q.lon,q.lat])<=60;};
  // A new offensive after a front-wide stand-down opens its own sector only.
  for(const h of st.halts)if(h.all){h.except=[...new Set([...(h.except||[]),...(scope.targets||[])])].slice(-12);h.exceptRegions=[...new Set([...(h.exceptRegions||[]),...(scope.regions||[])])].slice(-12);}
  st.halts=st.halts.filter(h=>h.all||!(h.regions.some(r=>regs.has(r))||h.targets.some(x=>names.has(Front.norm(x))||[...(scope.targets||[])].some(y=>near(x,y)))));},
 halted(t,by){const tag=Game.tag(by);if(!t||!tag||tag===G.player||!Front.side(G.player).has(tag))return false;
  const st=this.ensure(),list=st.halts||[],alls=(st.exclusions||[]).filter(e=>e.kind==='all');if(!list.length&&!alls.length)return false;
  const name=Front.norm(t.name||t),region=Number.isFinite(t.lon)&&Number.isFinite(t.lat)?this.region(t):null;
  const at=x=>{if(Front.norm(x)===name)return true;const q=Front.find(x);return !!q&&Number.isFinite(t.lon)&&Front.km([q.lon,q.lat],[t.lon,t.lat])<=60;};
  // A general ban binds the allies too, outside the sectors the player's own offensives opened.
  if(alls.some(e=>!((region&&(e.exceptRegions||[]).includes(region))||(e.except||[]).some(at))))return true;
  return list.some(h=>h.all?!((region&&(h.exceptRegions||[]).includes(region))||(h.except||[]).some(at)):(region&&h.regions.includes(region))||h.targets.some(at));},
 excludedRegion(id,by){return Game.tag(by)===G.player&&(this.ensure().exclusions||[]).some(e=>e.kind==='all'&&!(e.exceptRegions||[]).includes(id)||e.kind==='region'&&e.id===id&&!e.assaultOnly);},
 // Does an active player order cover this place? Used to stop the front from
 // advancing on its own: without an order the army holds.
 covers(t,by){
  if(!t||Game.tag(by)!==G.player)return true;
  const ops=this.ensure().operations.filter(o=>o.by===by&&o.status==='active'&&o.kind!=='war');
  if(!ops.length)return false;
  const n=Front.norm(t.name),region=Number.isFinite(t.lon)&&Number.isFinite(t.lat)?this.region(t):null;
  // A pincer reaches further than a single assault: its jaws start up to ~95 km out.
  return ops.some(o=>o.targets.some(x=>Front.norm(x)===n)||(o.jaws||[]).some(x=>Front.norm(x)===n)||(region&&o.regions.includes(region))||o.targets.some(x=>{const q=Front.find(x);return q&&Number.isFinite(t.lon)&&Front.km([q.lon,q.lat],[t.lon,t.lat])<=(o.kind==='maneuver'?95:60);}));
 },
 // Regions where the player currently touches the enemy. Used only when the
 // player gives an explicit "advance along the whole front" order.
 contactRegions(by){
  const F=Front,en=new Set(Game.enemies(by)),out=new Set();
  if(!F.ensure())return [];
  for(let i=0;i<F.own.length;i++){if(!F.pass(i)||!en.has(G.front.tags[F.own[i]]))continue;const id=F.F.regs[F.reg[i]];if(id)out.add(id);}
  return [...out];
 },
 general(text){return Operations.offensive(text)&&!this.stopped(text)&&Orders.general(text);},
 repairTargets(){
  const repair=op=>{if(op.sourceProcess||!op.targets?.length||op.targetRules===2)return;
   const explicit=new Set(TurnFlow.targets(op.title).map(t=>Front.norm(t.name)));
   const words=(String(op.title).match(/[\p{L}]+/gu)||[]).map(Front.norm);
   const wrong=op.targets.filter(name=>{const stem=Front.norm(name);return !explicit.has(stem)&&words.some(w=>['ои','ою','ая','ую','еи','ого','ому','ых','ии','ие','их'].some(end=>w===stem+end));});
   if(wrong.length){op.originalTargets=op.originalTargets||op.targets.slice();op.targets=op.targets.filter(n=>!wrong.includes(n));op.targetRepair='Исправлено ошибочное распознавание названия города в тексте приказа.';if(!op.targets.length&&!op.regions?.length){op.previousStatus=op.status;op.status='invalid';op.last=null;}}
   op.targetRules=2;
  };
  for(const op of this.ensure().operations)repair(op);
  for(const issue of G.issues||[])for(const op of issue.operations||[]){repair(op);if(op.status==='invalid'&&issue.debrief)issue.debrief.completed=(issue.debrief.completed||[]).filter(t=>t!==op.title);}
 },
 // Older saves can contain an already completed two-city interpretation of a
 // general order. Revive only an unambiguous untouched order: later player
 // actions, stops or bans take precedence, and past reports are not rewritten.
 repairWideOrders(){
  const state=this.ensure();if(typeof Orders==='undefined'||!Game.enemies(G.player).length)return;
  for(const op of state.operations){
   if(op.by!==G.player||op.sourceProcess||op.kind!=='capture'||!['active','done'].includes(op.status)||!op.targets?.length||op.wide||op.authorization?.kind!=='ground'||op.authorization?.operation==='cancel'||!Orders.unscopedWide(op.title)||(op.authorization.plan?.restrictions||[]).length)continue;
   const cutoff=op.end||op.start;
   if((state.halts||[]).length||(state.exclusions||[]).length||state.operations.some(other=>other!==op&&other.by===op.by&&other.kind!=='war'&&other.start>=cutoff)||
      (G.issues||[]).some(i=>i.from>=cutoff&&i.from>op.start&&(i.acts||[]).length))continue;
   const regions=this.contactRegions(op.by);if(!regions.length)continue;
   op.originalTargets=op.originalTargets||op.targets.slice();op.targets=[];op.regions=regions;op.kind='regional';op.wide=true;op.status='active';op.migratedWide=1;op.last=null;delete op.end;
   op.key=[op.by,'regional',...regions.slice().sort()].join('|');
  }
 },
 regions(text){const n=Front.norm(text);return Game.regions.filter(r=>!r.whole&&Front.has(r.id)&&/област|направлен|участ/i.test(text)&&n.includes(Front.norm(r.n.replace(/ область| край/g,'').replace(/(?:ская|цкая|ский|цкий)$/, '')))).map(r=>r.id);},
 prepare(acts,from){
  Front.ensure();this.restore();const state=this.ensure(),controls=[];for(const tag of new Set([G.player,...Game.enemies(G.player)])){this.side(tag,from);this.replenish(tag,from);}
  for(const [index,a] of acts.entries()){if(a.k==='ev'||!Intent.permits(a,['ground'])||Intent.deferred(a.t)||Intent.media(a.t))continue;const text=String(a.t||''),token=text.match(/\[операция:([^\]]+)\]/i),plan0=typeof Orders==='undefined'?null:Orders.of(a),plan=Intent.contract(a)?plan0:plan0&&['offensive','encircle'].includes(plan0.kind)?plan0:plan0&&{targets:Orders.towns(text).map(t=>t.name),regions:[...new Set([...Orders.regions(text).ids,...this.regions(text)])]},names=plan&&!token?plan.targets.map(n=>Front.find(n)).filter(Boolean):TurnFlow.targets(text.replace(/(?:^|\s)из\s+.+?\s+(?=в\s|на\s|к\s)/iu,'')),regions=plan&&!token?plan.regions.slice():this.regions(text);
   if(token){const op=state.operations.find(o=>o.id===token[1]&&o.by===G.player);if(!op)continue;
    if(this.stopped(text)){op.status=/приостанов/i.test(text)?'paused':'cancelled';op.end=from;}
    else if(/возобнов|продолжить/i.test(text)){op.status='active';op.resumed=from;delete op.end;}
    else if(/приоритет/i.test(text))op.priority=/высок|увелич/i.test(text)?2:/низк|сниз/i.test(text)?.5:1;
    controls.push({n:index+1,id:op.id,status:op.status,priority:op.priority,title:op.title});continue;
   }
   const contract=Intent.contract(a);
   if(contract){
    // Контракт без сохранённого плана (старые сейвы): географию достраивает
    // Orders.of — его разбор и используем, чтобы приказ исполнялся по тексту.
    const p=plan0||contract.plan||{};
    for(const rule of p.restrictions||[]){
     const rows=[...(rule.targets||[]).map(name=>Front.find(name)).filter(Boolean).map(t=>({kind:'target',name:t.name,key:Front.norm(t.name)})),...(rule.regions||[]).map(id=>({kind:'region',id,key:id})),...(rule.wide?[{kind:'all',key:'all'}]:[])];
     state.exclusions=state.exclusions||[];
     // «Окружить Мариуполь, в город не входить»: a ban on the order's own
     // encirclement target forbids the assault, not the ring. A wide ban next
     // to the order's own targets leaves those targets allowed.
     const own=new Set([...(p.targets||[]),...(p.anchors||[])].map(n=>Front.norm(n))),ring=p.kind==='encircle'||/окруж|кольц|блокир/i.test(text);
     for(const e of rows){state.exclusions=state.exclusions.filter(x=>!(x.kind===e.kind&&x.key===e.key));if(rule.action==='ban')state.exclusions.push({...e,date:from,text:contract.source,...(ring&&e.kind==='target'&&own.has(e.key)?{assaultOnly:true}:{}),...(e.kind==='all'&&own.size&&['offensive','encircle'].includes(p.kind)?{except:[...own]}:{})});}
    }
    if(contract.operation==='cancel'||['defend','withdraw'].includes(p.kind)){
     // Пустая отмена («отменить наступление») не глобальна; «на всём фронте», «все наступления» — глобальна.
     const scoped=!!(p.targets?.length||p.regions?.length),all=!!p.wide||!scoped&&this.everywhere(text);
     // «Взять Харьков» и «жёсткая оборона на всём фронте» в одном ходе — оборона везде, кроме Харькова.
     for(const op of this.active(G.player))if(all?!this.fresh(op,from):op.targets.some(t=>p.targets.includes(t))||op.regions.some(r=>p.regions.includes(r))){op.status='cancelled';op.end=from;}
     if(all)this.halt({all:true},from,text);else if(scoped)this.halt({targets:p.targets,regions:p.regions},from,text);
     continue;
    }
    // p.kind undefined (контракт без плана): падаем в текстовую ветку ниже —
    // её план0 достроит географию из текста приказа.
    if(p.kind&&!['offensive','encircle'].includes(p.kind))continue;
    // 2.0 beta 11 (siege-01, run #3): «Окружить Мариуполь, в город не входить»,
    // next turn «Начать штурм Мариуполя» — a later order on the town lifts the
    // earlier ban on it; a ban of this same turn still stands.
    if(p.targets?.length){const key=n=>{const t=Front.find(n);return t?Front.norm(t.name):null;},named=new Set(p.targets.map(key).filter(Boolean)),banned=new Set((p.restrictions||[]).filter(r=>r.action==='ban').flatMap(r=>r.targets||[]).map(key).filter(Boolean));
     state.exclusions=(state.exclusions||[]).filter(e=>!(e.kind==='target'&&named.has(e.key)&&!banned.has(e.key)&&e.text!==contract.source&&!(e.date>=from)));}
    const rs=p.wide?this.contactRegions(G.player):(p.regions||[]).slice(),ts=(p.targets||[]).filter(n=>!this.excluded(Front.find(n),G.player,p.kind==='encircle'?'encircle':null,true));
    if(!ts.length&&!rs.length)continue;
    // A region is the axis of the push only when the order is about it («по
    // всему фронту», «в Харьковской области») or names no town; otherwise it is
    // just the area of the named targets («Захватить Львов» + UA-46).
    const kind=p.maneuver?'maneuver':rs.length&&(p.wide||!ts.length||this.regionNamed(text))?'regional':p.kind==='encircle'?'encircle':'capture',key=[G.player,kind,...ts.slice().sort(),...rs.slice().sort()].join('|');
    // «Наступать по всему фронту» отменяет прежний общий запрет; иначе новый
    // приказ открывает только свой участок.
    if(p.wide)state.exclusions=(state.exclusions||[]).filter(e=>e.kind!=='all'||e.text===contract.source);
    this.lift({all:!!p.wide,targets:ts,regions:kind==='regional'?rs:[]});
    const old=state.operations.find(o=>o.key===key&&o.status!=='done');
    if(old){old.status='active';old.resumed=from;old.authorization=JSON.parse(JSON.stringify(contract));delete old.end;this.open(old);continue;}
    const op={id:'op_'+G.turn+'_'+state.operations.length,key,by:G.player,title:text.slice(0,240),kind,targets:ts,regions:rs,status:'active',start:from,priority:1,targetRules:2,wide:p.wide,from:p.from,...(p.jaws?.length?{jaws:p.jaws.slice(0,4)}:{}),...(/десант|высад/i.test(text)?{landing:true}:{}),authorization:JSON.parse(JSON.stringify(contract))};
    state.operations.push(op);this.open(op);continue;
   }
   if(contract&&(contract.operation==='cancel'||['defend','withdraw'].includes(plan0?.kind))){const all=plan0?.wide===true||!names.length&&!regions.length&&this.everywhere(text);
    for(const op of state.operations.filter(o=>o.by===G.player&&o.status==='active'&&o.kind!=='war'))if(all?!this.fresh(op,from):op.targets.some(t=>names.some(n=>Front.norm(n.name)===Front.norm(t)))||op.regions.some(r=>regions.includes(r))){op.status='cancelled';op.end=from;}
    if(all)this.halt({all:true},from,text);else if(names.length||regions.length)this.halt({targets:names.map(t=>t.name),regions},from,text);continue;}
   if(!(plan0?.wide&&plan0.kind==='offensive')&&!Operations.offensive(text)&&!this.clauses(text).some(c=>Operations.offensive(c))&&!this.ban(text))continue;
   this.remember(text,from);
   if(this.cancelOrder(text)&&/наступ|операц|атак|клещ|коридор/i.test(text)){
    for(const op of state.operations.filter(o=>o.by===G.player&&o.status==='active'&&o.kind!=='war'))if(!names.length&&!regions.length?!this.fresh(op,from):op.targets.some(t=>names.some(n=>Front.norm(n.name)===Front.norm(t)))||op.regions.some(r=>regions.includes(r))){op.status=/приостанов/i.test(text)?'paused':'cancelled';op.end=from;}
    if(!names.length&&!regions.length)this.halt({all:true},from,text);else this.halt({targets:names.map(t=>t.name),regions},from,text);
    continue;
   }
   if(/возобнов|продолж/i.test(text)&&!names.length&&!regions.length){for(const op of state.operations.filter(o=>o.by===G.player&&o.kind!=='war'&&o.status==='paused')){op.status='active';op.resumed=from;delete op.end;}continue;}
   if(Intelligence.strikeOnly(text)||Military.kinds(text).length&&!names.length&&!regions.length&&!this.general(text))continue;
   // A general order ("advance along the whole front") is an explicit standing
   // order: it covers the sectors that are actually in contact right now.
   const wide=!names.length&&!regions.length&&(!!plan0?.wide&&!this.stopped(text)||this.general(text));
   const useRegions=wide?this.contactRegions(G.player):regions;
   if(!names.length&&!useRegions.length)continue;
   const kind=Maneuvers.kind(text)?'maneuver':useRegions.length&&(wide||!names.length||this.regionNamed(text))?'regional':/окруж/i.test(text)?'encircle':'capture',targets=names.map(t=>t.name).filter(n=>!this.excluded({name:n},G.player,kind==='encircle'?'encircle':null,true));
   if(kind==='capture'&&(!targets.length||targets.every(n=>Front.side(G.player).has(Operations.owner(Front.find(n))))))continue;
   this.lift({all:!!wide,targets,regions:kind==='regional'?useRegions:[]});
   const key=[G.player,kind,...targets.map(Front.norm).sort(),...useRegions.sort()].join('|');
   const old=state.operations.find(o=>o.key===key&&!['done','cancelled'].includes(o.status));
   if(old){if(/возобнов|продолж/i.test(text))old.status='active';if(old.status==='active')this.open(old);continue;}
   const op={id:'op_'+G.turn+'_'+state.operations.length,key,by:G.player,title:text.replace(/\[[^\]]+\]/g,'').slice(0,240),kind,targets,regions:useRegions,status:'active',start:from,priority:1,targetRules:2,wide:wide||undefined,landing:/десант|высад/i.test(text)||undefined,from:plan0?.from||undefined,understood:plan0?.summary};
   state.operations.push(op);this.open(op);
  }
  // A stand-down given later in the same turn than an offensive keeps holding
  // everywhere except that offensive's own sector.
  for(const op of this.active(G.player))if(this.fresh(op,from))this.open(op,from);
  state.operations=state.operations.slice(-80);return controls;
 },
 // A landing is the model's call (sea, mines, ships): the engine never turns
 // a landing order into its own land push; the order only authorises landings.
 plans(date){return this.ensure().operations.filter(o=>o.status==='active'&&o.kind!=='maneuver'&&o.kind!=='war'&&!o.landing&&Game.enemies(o.by).length).flatMap(o=>o.targets.filter(n=>{const t=Front.find(n);return t&&Game.enemies(o.by).includes(Operations.owner(t))&&!this.excluded(t,o.by,o.kind==='encircle'?'encircle':null);}).map(place=>({place,by:o.by,type:o.kind==='encircle'?'encircle':o.landing?'landing':'broad',date,operationId:o.id,width_km:40,...(o.from&&Front.side(o.by).has(Operations.owner(Front.find(o.from)))?{from:o.from}:{})}))).slice(0,12);},
 // Regions pushed on their own: a capture order or a pincer keeps its area
 // only as context (a pincer plans its own flanks).
 regional(by){return this.ensure().operations.filter(o=>o.by===by&&o.status==='active'&&o.kind==='regional'&&o.regions.length).flatMap(o=>o.regions);},
 active(by){return this.ensure().operations.filter(o=>o.by===by&&o.status==='active'&&o.kind!=='war');},
 allowedPlan(o){if(Game.tag(o.by)!==G.player)return true;const target=Front.find(o.place);if(!target)return true;
  // A general stand-down removes player plans from the list outright; a
  // place-specific ban is better rejected loudly by the front engine.
  if((this.ensure().exclusions||[]).some(x=>x.kind==='all'&&!(x.except||[]).includes(Front.norm(target.name))))return false;
  const region=this.region(target),matching=this.ensure().operations.filter(p=>p.by===G.player&&p.kind!=='war'&&(p.targets.some(n=>Front.norm(n)===Front.norm(target.name))||p.regions.includes(region))),specific=matching.some(p=>p.targets.length)?matching.filter(p=>p.targets.length):matching;return !specific.some(p=>['paused','cancelled'].includes(p.status))||specific.some(p=>p.status==='active');},
 movement(by,t,date){
  const region=this.region(t),s=this.ensure(),own=this.damage(by,region,date),defender=Operations.owner(t),enemy=this.damage(defender,region,date),load=s.fatigue[by+'|'+region],fatigue=load?Math.max(0,load.value-Math.max(0,D.diff(load.date,date))*.8):0;
  const ops=this.active(by).filter(o=>o.regions.includes(region)||o.targets.some(n=>Front.norm(n)===Front.norm(t.name))),total=this.active(by).reduce((n,o)=>n+o.priority,0),share=ops.length?Math.max(...ops.map(o=>o.priority))/Math.max(1,total):null;
  const allocation=share==null?1:Math.min(1.2,.85+.35*share);
  const morale=typeof Mood!=='undefined'&&Mood.armyFactor?Mood.armyFactor(by,defender,date):1;
  return {region,logisticsDamage:+own.logistics.toFixed(3),defenderDisruption:+enemy.logistics.toFixed(3),fatigue:+fatigue.toFixed(1),allocation:+allocation.toFixed(3),share:share==null?null:+share.toFixed(3),morale:+morale.toFixed(3),multiplier:allocation*(1-own.logistics*.5)*(1+enemy.logistics*.35)*(1-fatigue/100*.45)*morale};
 },
 strikes(rows,from,issue){
  const state=this.ensure();issue.strikeResources=[];
  for(const [i,s] of rows.entries()){
   if(s.error||!s.attempted)continue;this.replenish(s.by,from);const stock=this.side(s.by,from),cost=s.report?this.rules.costIntel:s.mass?this.rules.costMass:this.rules.costSingle;
   if(stock.stock+1e-6<cost){s.error='Недостаточно ударных боеприпасов. Необходимо пополнить резерв.';s.attempted=false;s.success=false;
    state.damage=state.damage.filter(d=>d.id!==s.id);if(s.report){const intel=Intelligence.ensure();intel.effects=intel.effects.filter(e=>e.report!==s.report);const report=intel.reports.find(r=>r.id===s.report);if(report){report.status='new';delete report.used;}}continue;
   }
   stock.stock-=cost;stock.spent+=cost;s.ammoSpent=cost;s.costBillion=+(cost*this.rules.unitCost).toFixed(3);
   const target={name:s.place,lon:s.lon,lat:s.lat},region=this.region(target);
   if(!s.report&&typeof s.pinSuccess==='boolean')s.success=s.pinSuccess;
   else if(!s.report){const quality=Military.balance(s.by,s.defender,from).multiplier,hash=((s.id||'')+(s.objectId||'')+s.place+from+s.by).split('').reduce((n,c)=>(n*33+c.charCodeAt(0))>>>0,0);s.success=hash%100<Math.min(88,Math.max(30,62*quality));}
   if(s.success){
    let object=s.objectId&&typeof Infra!=='undefined'?Infra.byId(s.objectId):null;
    // Only untargeted NPC area orders may choose an object; never substitute
    // another target for an intelligence report or a missing explicit ID.
    if(!object&&!s.report&&!s.objectId&&typeof Infra!=='undefined')object=Infra.at(s.defender,s.place).find(o=>Infra.eff(o)<.75);
    if(object&&object.side===s.defender&&Operations.owner(object)===s.defender){
     s.objectId=object.id;s.objectType=object.type;s.targetName=object.name;
     s.objectHit=Infra.hit(object,Infra.severity(s.mass,object.type),from,s.by);
     s.text=Infra.line(object,s.objectHit);
     s.outcome={objectId:object.id,date:from,before:s.objectHit.before,after:s.objectHit.total,output:s.objectHit.output,losses:s.objectHit.losses,text:s.text};
    }else{s.success=false;s.text='Удар выполнен, но состояние указанной цели подтвердить не удалось. Повреждения других объектов не установлены.';}
   }else s.text='Удар выполнен, но поражение указанной цели не подтверждено.';
   issue.strikeResources.push({by:s.by,place:s.place,spent:cost,cost:s.costBillion,success:s.success});
  }
  state.damage=state.damage.filter(d=>D.diff(d.date,from)<this.rules.productionRepair).slice(-240);
 },
 opponentStrikes(data,from){const rows=[],counts={};for(const raw of (Array.isArray(data.strikes)?data.strikes:[]).slice(0,12)){const by=Game.tag(raw?.by);if(!by||by===G.player||!G.C[by]||!Game.enemies(by).length||(counts[by]||0)>=3)continue;const t=Front.find(raw.place);if(!t)continue;const defender=Operations.owner(t);if(!Game.enemies(by).includes(defender)||rows.some(s=>s.by===by&&s.place===t.name))continue;counts[by]=(counts[by]||0)+1;rows.push({n:0,id:'npc_strike_'+G.turn+'_'+rows.length,place:t.name,name:t.name,lon:t.lon,lat:t.lat,pop:0,by,defender,type:'strike',date:from,days:1,mass:raw.mass===true,attempted:true,success:false});}return rows;},
 diagnose(reason){const s=String(reason||'');return /рубеж[еа]? 2014|подготовленн\S* оборон|эшелонированн\S* оборон/i.test(s)?{code:'fortified',label:'Подготовленная оборона на рубеже 2014 года',action:'Продолжать давление: позиции прогрызаются неделями.'}:/снаб|источник/i.test(s)?{code:'supply',label:'Нет снабжаемой исходной позиции',action:'Развивать снабжение и проверить исходную точку.'}:/маршрут|проходим/i.test(s)?{code:'route',label:'Нет доступного сухопутного маршрута',action:'Уточнить исходную точку и достижимость рубежа.'}:/местност|не достиг/i.test(s)?{code:'time',label:'Недостаточно времени и бюджета продвижения',action:'Продолжить операцию или перераспределить её приоритет.'}:/контрол/i.test(s)?{code:'control',label:'Цель уже удерживается',action:'Выбрать новую цель операции.'}:{code:'plan',label:WarReport.reason(reason),action:'Уточнить цель и ограничения операции.'};},
  finish(issue,before,baseline){
   const state=this.ensure(),days=Math.max(1,D.diff(issue.from,issue.to));issue.infrastructure=[];issue.resourceChanges=[];
   for(const tag of new Set([G.player,...Game.enemies(G.player),...Object.keys(state.sides)])){
   const s=this.side(tag,issue.from),produced=this.replenish(tag,issue.to);issue.resourceChanges.push({tag,produced,stock:+s.stock.toFixed(2),spent:(issue.strikeResources||[]).filter(r=>r.by===tag).reduce((n,r)=>n+r.spent,0)});
   let weighted=0;for(let date=issue.from;date<issue.to;date=D.add(date,1))weighted+=this.nationalDamage(tag,date);
   const loss=+((baseline[tag]?.gdp||0)*.30*weighted/365).toFixed(3);
   if(loss>0&&G.C[tag]){const old=G.C[tag].s.gdp;G.C[tag].s.gdp=+Math.max(.01,old-loss).toFixed(3);const stat=issue.stats.find(x=>x.tag===tag&&x.f==='gdp');if(stat){stat.to=G.C[tag].s.gdp;stat.why+=' Повреждения производства: −'+loss+' млрд $.';}else issue.stats.push({tag,f:'gdp',from:old,to:G.C[tag].s.gdp,why:'Временные повреждения производства: −'+loss+' млрд $.'});}
  }
  for(const d of state.damage){if(issue.infrastructure.some(x=>x.owner===d.owner&&x.region===d.region))continue;const level=this.damage(d.owner,d.region,issue.to);if(level.logistics||level.production)issue.infrastructure.push({owner:d.owner,region:d.region,...level});}
  issue.obstacles=[];
  for(const f of [...(issue.frontRejected||[]),...(issue.simulationRejected||[])]){const d=this.diagnose(f.reason);issue.obstacles.push({place:f.place,by:f.by,...d,metrics:f.diagnostics||null});}
  for(const f of issue.front||[]){if(f.state==='captured'||!f.diagnostics)continue;const d=f.diagnostics;
   for(const code of d.reasons||[])issue.obstacles.push({place:f.n,by:f.by,code,label:({logistics:'Повреждено снабжение района',fatigue:'Накопилось истощение соединений',resistance:'Качество обороны превосходит наступающих',terrain:'Местность замедляет продвижение',time:'Цель дальше доступного продвижения',allocation:'Ресурсы распределены между операциями',garrison:'Гарнизон удерживает город',fortified:'Подготовленная оборона на рубеже 2014 года'})[code],action:({logistics:'Восстановить снабжение.',fatigue:'Приостановить часть операций для восстановления.',resistance:'Улучшать подготовку, оснащение и внедрение.',terrain:'Учитывать местность и увеличить срок.',time:'Продолжить операцию.',allocation:'Перераспределить приоритеты действующих операций.',garrison:'Продолжать штурм, окружить город или прервать снабжение гарнизона.',fortified:'Продолжать давление: позиции прогрызаются неделями.'})[code],metrics:d});
  }
  issue.obstacles=[...new Map(issue.obstacles.map(o=>[o.by+'|'+o.place+'|'+o.code,o])).values()].slice(0,30);
  const territory={gainedKm2:0,lostKm2:0};
  const side=Front.side(G.player);for(let i=0;i<before.length;i++)if(Front.pass(i)){const old=side.has(G.front.tags[before[i]]),now=side.has(G.front.tags[Front.own[i]]),cellArea=Front.kmx(Front.cellLL(i)[1])*Front.kmy;if(!old&&now)territory.gainedKm2+=cellArea;if(old&&!now)territory.lostKm2+=cellArea;}
  territory.gainedKm2=Math.round(territory.gainedKm2);territory.lostKm2=Math.round(territory.lostKm2);territory.netKm2=territory.gainedKm2-territory.lostKm2;
  for(const op of state.operations){if(op.status!=='active'||op.kind==='war')continue;
   const relevant=(issue.front||[]).filter(f=>f.by===op.by&&(op.targets.some(n=>Front.norm(n)===Front.norm(f.n))||op.regions.includes(this.region(Front.find(f.n)||{}))));
   const done=op.kind==='maneuver'?(issue.maneuvers||[]).filter(m=>m.by===op.by&&op.targets.includes(m.anchor)).some(m=>m.complete):op.regions.length&&(op.kind==='regional'||!op.targets.length)?op.regions.every(r=>Front.shares(r).filter(s=>Front.side(op.by).has(s.tag)).reduce((n,s)=>n+s.p,0)>=.98):op.targets.length&&op.targets.every(n=>{const t=Front.find(n);return t&&(Front.side(op.by).has(Operations.owner(t))||op.kind==='encircle'&&TurnFlow.status(t,op.by).status==='encircled');});
   const obstacles=issue.obstacles.filter(f=>f.by===op.by&&(op.targets.includes(f.place)||op.regions.some(r=>f.place===Game.regById[r]?.n)));
   op.last={date:issue.to,changed:relevant.length,obstacles:obstacles.slice(0,3),status:done?'done':relevant.length?'advancing':Game.enemies(op.by).length?'stalled':'peace'};
   if(done){op.status='done';op.end=issue.to;}
  }
  // Load is accumulated per sector and naturally recovers when it is inactive.
  const visited=new Set();for(const f of issue.front||[]){if(f.swept)continue;const region=f.diagnostics?.region||this.region(Front.find(f.n));if(!region)continue;const key=f.by+'|'+region;if(visited.has(key))continue;visited.add(key);const old=state.fatigue[key],remaining=old?Math.max(0,old.value-Math.max(0,D.diff(old.date,issue.from))*.8):0;state.fatigue[key]={value:Math.min(45,remaining+days*.65),date:issue.to};}
  this.charge(issue,baseline);
  // Repair crews and the fuel pool advance once per turn, after the damage of
  // this turn has already been read into GDP and supply.
  if(typeof Infra!=='undefined')for(const tag of new Set([G.player,...Game.enemies(G.player),...Object.keys(state.sides)]))Infra.turn(tag,days);
  for(const control of issue.operationOrders||[]){let r=issue.results.find(r=>r.n===control.n);if(!r){r={n:control.n};issue.results.push(r);}r.kind='operation';r.ok='успех';
   // 2.0 beta 11: the story author knew the change from the computed period.
   if(typeof TurnFlow!=='undefined'&&TurnFlow.informed&&String(r.text||'').trim())continue;
   r.text=`${control.status==='paused'?'Операция приостановлена':control.status==='cancelled'?'Операция отменена':'Параметры операции обновлены'}: ${control.title}. Приоритет: ${control.priority===2?'высокий':control.priority===.5?'низкий':'обычный'}.`;}
  issue.operations=JSON.parse(JSON.stringify(state.operations.filter(o=>o.by===G.player&&o.kind!=='war')));
  issue.programs=this.programs(G.player,issue.to);
  const questions=[];if(issue.resourceChanges.some(r=>r.tag===G.player&&r.stock<36))questions.push({key:'resources',text:'Боезапас ниже стоимости трёх районов массового удара. Решить, копить резерв или продолжать расход.',tab:'resources'});
  if(issue.obstacles.some(o=>o.by===G.player))questions.push({key:'operations',text:'Есть затруднения на фронте. Проверить причины и приоритеты операций.',tab:'operations'});
  if((G.economy?.balances?.[G.player]||0)<0)questions.push({key:'funding',text:'Расходы программ превышают доходы учитываемых мер. Проверить финансирование.',tab:'programs'});
  if(!questions.length)questions.push({key:'priorities',text:'Проверить действующие цели и программы перед следующим ходом.',tab:'operations'});
  if(questions.length<3&&issue.operations.some(o=>o.status==='done'&&o.end===issue.to))questions.push({key:'completed',text:'Операция завершена. Определить следующую цель.',tab:'operations'});
  if(questions.length<3&&issue.programs.length)questions.push({key:'programs',text:'Оценить расходы и вклад действующих программ.',tab:'programs'});
  issue.debrief={territory,casualties:issue.casualties||[],economy:issue.stats.filter(s=>s.tag===G.player),completed:[...new Set([...(issue.procDone||[]).map(p=>p.title),...(issue.economicDone||[]).filter(p=>p.tag===G.player).map(p=>p.title),...issue.operations.filter(o=>o.status==='done'&&o.end===issue.to).map(o=>o.title)])],questions:questions.slice(0,3)};
 },
 charge(issue,baseline){
  const economy=Economy.ensure();issue.programCosts=[];
  for(const [tag,s] of Object.entries(Military.ensure().sides))for(const p of s.programs){const start=p.start>issue.from?p.start:issue.from,end=p.end&&p.end<issue.to?p.end:issue.to,days=Math.max(0,D.diff(start,end));if(!days)continue;const cost=+((baseline[tag]?.gdp||0)*.001*days/365).toFixed(4);p.spent=+(Number(p.spent||0)+cost).toFixed(4);issue.programCosts.push({tag,kind:p.kind,cost});}
  for(const tag of new Set([...(issue.strikeResources||[]).map(r=>r.by),...issue.programCosts.map(r=>r.tag)])){const cost=[...(issue.strikeResources||[]).filter(r=>r.by===tag),...issue.programCosts.filter(r=>r.tag===tag)].reduce((n,r)=>n+r.cost,0);economy.balances[tag]=+(Number(economy.balances[tag]||0)-cost).toFixed(4);}
 },
 programs(tag,date=G.date){
  const policies=Object.values(Economy.ensure().policies[tag]||{}).map(p=>({type:'economic',kind:p.kind,title:Economy.rules[p.kind].title,start:p.date,spent:p.spent||0,received:p.received||0,maturity:p.kind==='industry'?Math.min(1,Math.max(0,D.diff(p.date,date))/180):1,capacity:p.kind==='industry'?+(2*p.amount*Math.min(1,Math.max(0,D.diff(p.date,date))/180)).toFixed(2):null,eta:p.kind==='industry'?D.add(p.date,180):null,last:p.last||null,amount:p.amount}));
  const military=Military.profile(tag,date),programs=military.programs.map(p=>{const value=military.values[p.kind],target=Math.min(100,Math.floor(value/10+1)*10),remaining=target>=100?null:Math.ceil(-1500/(Military.rates[p.kind]*Military.pace(p.kind))*Math.log((100-target)/(100-value)));return {type:'military',kind:p.kind,projectName:p.project?.name,title:Military.labels[p.kind],start:p.start,spent:p.spent||0,value:+value.toFixed(1),target,eta:remaining==null?null:D.add(date,remaining)};});
  return [...policies,...programs];
 },
 brief(){const s=this.ensure(),ops=s.operations.filter(o=>o.kind!=='war').slice(-24);
  const lines=ops.map(o=>`- ${o.by} · ${o.status} · ${o.kind} · ${o.title}${o.targets.length?' · цели: '+o.targets.join(', '):''}${o.regions.length?' · области: '+o.regions.map(r=>Game.regById[r]?.n||r).join(', '):''}${o.last?' · '+o.last.status:''}`);
  const ex=(s.exclusions||[]).map(e=>e.kind==='target'?e.name:(Game.regById[e.id]?.n||e.id));
  // 2.0 beta 10: the reserve with what was spent since the war began and the
  // weekly output — «израсходовано свыше 300 ракет» after 56 units (scenario run #2, strikes-01).
  const weekly=t=>{try{return Math.round(7*this.rules.production*(.6+Military.profile(t,G.date).values.logistics/125)*(1-this.nationalDamage(t,G.date)));}catch(e){return null;}};
  const stocks=Object.entries(s.sides).map(([t,x])=>{const w=weekly(t);return `${t}: ${Math.round(x.stock)}/${this.rules.stockCap} (с начала войны израсходовано ${Math.round(x.spent||0)}${w!=null?`, пополнение ~${w} в неделю`:''})`;}).join(', ');
  return 'ПОСТОЯННЫЕ ОПЕРАЦИИ (учитывает движок; продолжаются до отмены):\n'+(lines.join('\n')||'нет')+'\nИСКЛЮЧЕНИЯ ИГРОКА (не атаковать): '+(ex.join(', ')||'нет')+'\nУДАРНЫЙ РЕСЕРВ: '+stocks+'. Единицы условные: массированный удар по району — '+this.rules.costMass+' ед., одиночный — '+this.rules.costSingle+'. На вопрос о запасах называй эти числа и не завышай расход. Удар тратит боезапас; повреждения снабжения и производства восстанавливаются по времени. Не объявляй ресурсы бесконечными. Удары стран ИИ предлагай в strikes:[{by:код,place:населённый пункт,mass:true|false}], максимум 3 района на страну за ход. Поле не для игрока.';}
};
