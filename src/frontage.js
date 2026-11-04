// Frontage v5: a supplied section of the existing front moves as a continuous sector.
// Routes validate access and provide an arrow; they are not the painted corridor.
const Frontage={
 // 2.0 beta 10: подготовленная оборона на прежней линии соприкосновения в
 // Донбассе. Позиции под Авдеевкой, Марьинкой, Торецком, Горловкой и
 // Ясиноватой строились восемь лет; во втором прогоне сценариев ДНР за неделю
 // брала Авдеевку, Торецк и Нью-Йорк, а ВСУ — Алчевск, Горловку и Кадиевку.
 // Пояс вычисляется из исходного владения областей (не сохраняется) и
 // действует, пока клеткой владеет та же сторона, что и до войны. Внутри пояса
 // (DEPTH км от линии) темп — геометрическое среднее обычного и позиционного
 // (P0 км/сут); усилие, не хватившее на клетку, копится в G.front.breach и
 // сгорает без давления. В глубине обороны (ZONE км: Курахово, Бахмут,
 // Северодонецк) внезапности первого месяца нет — темп не выше CAP км/сут.
 P0:.15,DEPTH:24,ZONE:60,CAP:5,WEAR:14,SOUTH:.35,NORTHEAST:.45,
 group(t){return t==='UKR'?1:t==='RUS'||t==='DPR'||t==='LPR'?2:0;},
 belt(){const F=Front,n=F.own.length;if(this._belt&&this._belt.n===n)return this._belt;
  const init=new Array(n),g=new Uint8Array(n),s=new Float32Array(n),z=new Uint8Array(n),d=new Float64Array(n).fill(Infinity),q=[],sep=t=>t==='DPR'||t==='LPR',front=t=>t==='UKR'||sep(t);
  for(let i=0;i<n;i++){if(F.reg[i]<0)continue;const id=F.F.regs[F.reg[i]];init[i]=START_OWN[id]||Game.regById[id]?.c;g[i]=this.group(init[i]);}
  for(let i=0;i<n;i++){if(!F.pass(i)||!front(init[i]))continue;const a=sep(init[i]);if(F.N4(i).some(j=>F.pass(j)&&(a?init[j]==='UKR':sep(init[j])))){d[i]=0;q.push(i);}}
  for(let h=0;h<q.length;h++){const i=q[h];for(const j of F.N4(i)){if(!F.pass(j)||!front(init[j]))continue;const v=d[i]+F.km(F.cellLL(i),F.cellLL(j));if(v<this.ZONE&&v+1e-6<d[j]){d[j]=v;q.push(j);}}}
  // The Ukrainian positions in the south (Волноваха, Сартана, Мариуполь) and
  // on the Donets in the north-east (Счастье, Станица Луганская) fell within
  // days in 2022: a weaker belt and no depth there. The separatist side held
  // everywhere.
  for(let i=0;i<n;i++){if(!(d[i]<this.ZONE))continue;const p=F.cellLL(i),f=g[i]!==1?1:p[1]<47.65?this.SOUTH:p[0]>38.85&&p[1]>48.5?this.NORTHEAST:1;
   if(d[i]<this.DEPTH)s[i]=f*Math.min(1,(this.DEPTH-d[i])/(this.DEPTH-6));if(f===1)z[i]=1;}
  return this._belt={n,g,s,z};},
 // Strength 0..1 of prepared positions in cell i for the side holding it.
 fortified(i,holder){if(!(i>=0))return 0;const B=this.belt(),v=B.s[i];return v&&B.g[i]===this.group(holder)?v:0;},
 // Cost multiplier of hostile cell i for an attacker whose ordinary pace is
 // `pace` km/day: the belt (ratio^s) or the depth of the defence (pace/CAP).
 // 2.0 beta 13: for the staff's band and the route, a town of the player's side
 // taken less than FRESH days ago (Frontage.fresh) costs ratio^w as well.
 slowdown(i,holder,pace){const w=this.freshAt(i,holder);return Math.max(this.beltSlow(i,holder,pace),w>0?Math.pow(Math.max(1,pace/this.P0),w):1);},
 beltSlow(i,holder,pace){if(!(i>=0))return 1;const B=this.belt();if(!B.s[i]&&!B.z[i]||B.g[i]!==this.group(holder))return 1;
  return Math.max(B.s[i]?Math.pow(Math.max(1,pace/this.P0),B.s[i]):1,B.z[i]?Math.max(1,pace/this.CAP):1);},
 // 2.0 beta 13 (scenario run #5): the grouping that has just taken a town holds
 // it. In nearly every scenario Волноваха, Донское, Счастье, Славяносербск,
 // taken by ДНР and ЛНР in the first week, went back to ВСУ a week later and
 // were taken again after that; Херсон was lost a fortnight after its capture
 // (control-01), Курахово was taken and lost the same week (siege-01). The
 // counter-attack of the AI staff and the model's own front plans went for the
 // freshest losses (EnemyAI.momentum). A town of the player's side captured less
 // than FRESH days ago gives its cells (the urban core and 4 km round it; 5 km
 // for a village) a weight w = 1 − age/FRESH. Such a cell costs an attacker 2w
 // of the period's budget (apply): none is retaken in the first two weeks, one
 // or two in the third; there is no wearing down as on the belt. The staff does
 // not plan a counter-attack on such a town (EnemyAI.plans), and a siege of it
 // goes slower (Combat.siegePower). The player's own attacks are not affected.
 FRESH:28,
 NONE:Object.freeze([]),
 fresh(){const F=Front,n=F.own.length,caps=G.front?.caps||this.NONE,pc=F._periodCaps||null,me=G.player,m=this._fresh;
  if(m&&m.g===G&&m.date===G.date&&m.caps===caps&&m.nc===caps.length&&m.pc===pc&&m.npc===(pc?pc.length:0)&&m.n===n&&m.wars===G.wars&&m.nw===(G.wars||[]).length&&m.me===me)return m;
  const side=F.side(me),w=new Float32Array(n),last=new Map();
  if(!this._townMap||this._townMap.src!==F.F){this._townMap={src:F.F,map:new Map()};if(typeof Operations!=='undefined')for(const t of Operations.towns())this._townMap.map.set(F.norm(t.name),t);}
  for(const c of [...caps,...(pc||[])]){if(!c||(c.state||'captured')!=='captured'||!c.date||!Number.isFinite(+c.lon)||!Number.isFinite(+c.lat))continue;const age=D.diff(c.date,G.date);if(!(age>=0))continue;
   const k=F.norm(c.n||''),r=last.get(k);if(!r||age<r.age||age===r.age&&side.has(c.by))last.set(k,{c,age});}
  if(n)for(const [k,{c,age}] of last){if(!side.has(c.by)||age>=this.FRESH)continue;const a=Combat.anchor({lon:+c.lon,lat:+c.lat});if(a<0||!side.has(G.front.tags[F.own[a]]))continue;
   const t=this._townMap.map.get(k),pop=t?t.pop||0:0,v=1-age/this.FRESH;for(const i of Combat.disk(a,pop>=8000?Combat.coreRadius({pop})+4:5))if(v>w[i])w[i]=v;}
  return this._fresh={g:G,date:G.date,caps,nc:caps.length,pc,npc:pc?pc.length:0,n,wars:G.wars,nw:(G.wars||[]).length,me,side,w};},
 // Weight 0..1 of a fresh capture in cell i for the side holding it.
 freshAt(i,holder){if(!(i>=0)||!G.front)return 0;const f=this.fresh();return f.side.has(holder)&&f.w[i]||0;},
 // 2.0 beta 13 (stop-01, run #5): a defending side of the AI fights on its own
 // ground. After a pause the counter-attack of ВСУ took Шебекино and Новая
 // Таволжанка in Белгородская область. A side of the AI that defends against
 // the player's coalition does not cross the state border: its targets and the
 // cells it takes lie in the regions of its own state (Game.regById[id].c).
 // 2.0 beta 14 (scenario run #6): the state border alone let ВСУ into Крым.
 // With fresh captures held, the staff's next easiest target was Армянск: in
 // 9 of 12 scenarios it fell in the second or third week, then Красноперекопск,
 // Первомайское and Джанкой went. The defending side returns only the ground it
 // held when the game began (START_OWN, as for the belt): not Russia, not Крым,
 // not the districts of Донбасс held since 2014.
 homeOnly(by){if(!by||by===G.player||!G.wars)return false;const me=Front.side(G.player);if(me.has(by))return false;return G.wars.some(w=>w.b.includes(by)&&w.a.some(t=>me.has(t)));},
 homeTest(by){if(!this.homeOnly(by))return null;const F=Front,side=F.side(by);if(!this._home||this._home.regs!==F.F.regs)this._home={regs:F.F.regs,c:F.F.regs.map(id=>START_OWN[id]||Game.regById[id]?.c)};const c=this._home.c;return i=>i>=0&&F.reg[i]>=0&&side.has(c[F.reg[i]]);},
 HOME:'обороняющаяся сторона не переходит довоенную линию: государственную границу, границу Крыма и линию 2014 года',
 HELD:'занятые недавно позиции удерживает наступавшая группировка: за период линия не сдвинулась',
 // Accumulated effort of an attacking group against belt cells (fraction of
 // a cell's cost already paid in earlier periods).
 wear(ag){const B=G.front.breach||{},turn=G.front.turn||0,m=new Map();for(const k in B){const r=B[k];if(r&&r[0]===ag)m.set(+k,r[3]===turn?r[2]:r[1]);}return m;},
 press(press,ag,plan){if(!press.size&&!plan.length)return;const B=G.front.breach||(G.front.breach={}),turn=G.front.turn||0,taken=new Set(plan);
  for(const [j,v] of press){if(taken.has(j))continue;let r=B[j];if(!r||r[0]!==ag)r=B[j]=[ag,0,0,turn,G.date];if(r[3]!==turn){r[2]=r[1];r[3]=turn;}r[1]=+Math.min(.95,Math.max(r[1],r[2]+v)).toFixed(3);r[4]=G.date;}
  plan.forEach(i=>{delete B[i];});},
 // Prompt line: towns that stand on prepared positions of their own side now.
 beltText(){if(!G.front||typeof Operations==='undefined')return '';const ukr=[],sep=[];
  for(const t of Operations.towns()){if((t.pop||0)<8000)continue;const own=Operations.owner(t);if(!own||!Game.enemies(own).length)continue;if(this.fortified(Combat.anchor(t),own)<.6)continue;(own==='UKR'?ukr:sep).push(t);}
  if(!ukr.length&&!sep.length)return '';const list=a=>a.sort((x,y)=>y.pop-x.pop).slice(0,8).map(t=>t.name).join(', ');
  return `ПОДГОТОВЛЕННАЯ ОБОРОНА (рубеж 2014 года в Донбассе, позиции строились восемь лет): ${[ukr.length?'ВСУ — '+list(ukr):'',sep.length?'ДНР/ЛНР — '+list(sep):''].filter(Boolean).join('; ')}. Здесь линия сдвигается лишь после недель давления, а города держатся месяцами: не объявляй их взятыми и не описывай прорыв, пока его нет в строках движка.`;},
 hold(t,i){const F=Front,ll=F.cellLL(i),dx=(ll[0]-t.lon)*111*Math.cos(t.lat*Math.PI/180),dy=(ll[1]-t.lat)*111,r=Combat.coreRadius(t),a=Math.atan2(dy,dx),urban=Math.hypot(dx/1.12,dy/.91),outline=r*(1+.16*Math.sin(3*a)+.08*Math.cos(5*a));return urban<outline||i===Combat.anchor(t);},
 apply(t,by,size,o,type,R){const F=Front,C=Combat,side=F.side(by),en=new Set(Game.enemies(by)),c=C.anchor(t),full=C.supply(side,by),balance=typeof Military==='undefined'?{multiplier:1}:Military.combatBalance(by,G.front.tags[F.own[c]],t),intel=typeof Intelligence==='undefined'?1:Intelligence.modifier(by,t,G.date),strategy=typeof Strategy==='undefined'?{multiplier:1}:Strategy.movement(by,t,G.date),maxKm=F.advanceKm(by,F._stepDays||7,o)*balance.multiplier*intel*strategy.multiplier;
  F.lastDiagnostics={...strategy,budgetKm:+maxKm.toFixed(1),qualityRatio:+balance.multiplier.toFixed(3),days:F._stepDays||7,reasons:[]};
  // A reachable objective and this period's movement budget are different things.
  // A distant local objective may yield a partial advance instead of no movement.
  const searchKm=Math.min(440,Math.max(260,maxKm*1.7)),src=C.sources(t,by,o,searchKm,full);if(src.error)return F.reject(src.error);
  const movementKey=[...side].sort().join(',');let spent=null;
  if(F._movement){spent=F._movement.get(movementKey);if(!spent){spent=new Float64Array(F.own.length);F._movement.set(movementKey,spent);}}
  // 2.0 beta 18: on normal the enemy does not sweep the player's cities (Front.shield).
  const shield=F.shield?F.shield(by):null;
  const core=C.coreRadius(t),cm=C.guard(t),home=this.homeTest(by),allowed=i=>F.pass(i)&&(side.has(G.front.tags[F.own[i]])||en.has(G.front.tags[F.own[i]]))&&(!cm[i]||side.has(G.front.tags[F.own[i]]))&&(!shield||!shield[i]||side.has(G.front.tags[F.own[i]]))&&(type!=='encircle'||!this.hold(t,i))&&(!home||side.has(G.front.tags[F.own[i]])||home(i)),starts=type==='encircle'?C.disk(c,core+12).filter(i=>allowed(i)&&!side.has(G.front.tags[F.own[i]])):[c];
  // 2.0 beta 6: ring cells already ours (Сартана, Мангуш taken first) are not
  // starts: the route goes to the part of the ring still to close (corpus #5, ground-02).
  if(!starts.length){const st=C.state(t,by,{})||{};
   if(type==='encircle'&&st.status==='encircled'){C.objective(t,by,type);C.invalidate();F.lastDiagnostics={...F.lastDiagnostics,reached:true,changedCells:0,reasons:[]};return {type,changed:[],grays:[],from:null,pts:[],maxKm,targetCell:c,frontage:null,state:C.state(t,by,{})||st};}
   return F.reject('подступы к городу заняты, кольцо не замыкается');}
  // 2.0 beta 10: the route avoids the prepared belt and the depth of the
  // defence when another way exists (Изюм is attacked from the north, not
  // through Бахмут and Славянск from Горловка).
  const days=Math.max(1,F._stepDays||7),pace=F.advanceKm(by,days,o)/days,avoid=j=>{const h=G.front.tags[F.own[j]];if(side.has(h))return 0;const m=this.slowdown(j,h,pace);return m>1.05?Math.min(12,2*Math.log(m)):0;};
  const path=F.routeTo(starts,src.sup,()=>0,avoid,F.LIM,{maxKm:searchKm,allowed,costSup:full,cardinal:true});if(!path)return F.reject('нет местного проходимого маршрута');
  let first=path.findIndex(i=>full[i]!==1);if(first<0)return F.reject('маршрут не выходит на участок фронта');
  const entry=path[Math.max(0,first-1)],ll=F.cellLL(entry),kx=111*Math.cos(t.lat*Math.PI/180),frontPath=path.slice(Math.max(0,first-1));
  const requested=+o.width_km||0,ready=side.has('RUS')?F.ready():65;
  // Реалистичная ширина операций на основе анализа СВО
  const defaultWidth=type==='broad'?52:ready<45?42:ready<75?32:24;
  let width=type==='area'?R*2:Math.max(16,Math.min(100,requested||defaultWidth));if(type==='encircle')width=Math.max(width,core*2+34);
  const half=width/2,extra=type==='encircle'?core*2+20:Math.max(6,R),segments=[];let distance=0;
  for(let j=1;j<frontPath.length;j++){
   const a=F.cellLL(frontPath[j-1]),b=F.cellLL(frontPath[j]),x=(a[0]-ll[0])*kx,y=(a[1]-ll[1])*111,dx=(b[0]-a[0])*kx,dy=(b[1]-a[1])*111,len=Math.hypot(dx,dy);
   if(!len)continue;segments.push({x,y,dx,dy,len,start:distance});distance+=len;
  }
  if(!segments.length)return F.reject('маршрут не выходит на участок фронта');
  const depth=Math.min(maxKm,distance+extra),domain=new Uint8Array(F.own.length),q=[],travel=new Float64Array(F.own.length).fill(Infinity),reachable=new Set();
  // Follow bends in the validated route with a full-width sector. The old
  // straight cone could exclude its own route at a river crossing or a flank.
  for(let i=0;i<F.own.length;i++){
   if(!allowed(i))continue;
   const p=F.cellLL(i),x=(p[0]-ll[0])*kx,y=(p[1]-ll[1])*111;let best=Infinity,u=0;
   for(let j=0;j<segments.length;j++){
    const s=segments[j],a=Math.max(j===0?-20/s.len:0,Math.min(j===segments.length-1?1+extra/s.len:1,((x-s.x)*s.dx+(y-s.y)*s.dy)/(s.len*s.len))),vx=x-s.x-a*s.dx,vy=y-s.y-a*s.dy,d2=vx*vx+vy*vy;
    if(d2<best){best=d2;u=s.start+a*s.len;}
   }
   const v=Math.sqrt(best);if(u< -20||v>half)continue;
   const profile=Math.exp(-Math.pow(v/(half*.82),4)),limit=depth*profile+F.kmy;if(u>limit)continue;
   domain[i]=1;if(full[i]===1){travel[i]=spent?spent[i]:0;reachable.add(i);q.push(i);}
  }
  const root=path[0];if(src.sup[root]===2&&domain[root]&&!reachable.has(root)){travel[root]=0;reachable.add(root);q.push(root);}
  // 2.0 beta 10: a cell of the prepared belt costs ratio^s of an ordinary one
  // (ratio = ordinary pace / positional pace). The budget left before such a
  // cell is not lost: it wears the positions down for the next period.
  // 2.0 beta 13: a fresh capture of the player's side (Frontage.fresh) costs 2w
  // of the budget on top, without wear.
  const ag=this.group(by),wear=this.wear(ag),pressed=new Map(),held=new Set();
  for(let h=0;h<q.length;h++){const i=q[h];for(const j of F.N4(i)){if(!domain[j])continue;const friendly=side.has(G.front.tags[F.own[j]]),terrain=friendly?1:Math.min(2.2,.70+.30*Math.sqrt(F.stepCost(j))),base=F.km(F.cellLL(i),F.cellLL(j))*terrain,m=friendly?1:this.beltSlow(j,G.front.tags[F.own[j]],pace),whole=base*m,fw=friendly?0:this.freshAt(j,G.front.tags[F.own[j]]),cost=(m>1?whole*(1-(wear.get(j)||0)):base)+(fw>0?2*fw*maxKm:0),nd=travel[i]+cost;
   if(nd>maxKm){if(fw>0)held.add(j);else if(m>1.05){const v=(maxKm-travel[i])/whole;if(v>(pressed.get(j)||0))pressed.set(j,v);}continue;}
   if(nd+1e-6>=travel[j])continue;travel[j]=nd;reachable.add(j);q.push(j);}}
  const reached=reachable.has(c);let plan=[...reachable].filter(i=>en.has(G.front.tags[F.own[i]]));
  // A defended city centre is not painted by a broad advance. The assault has
  // to reduce the garrison first; until then only the outskirts change hands.
  let siege=null,cityHeld=false;
  if(reached&&type!=='encircle'&&type!=='landing'&&en.has(G.front.tags[F.own[c]])){
   siege=C.siege(t,by,Math.max(1,F._stepDays||7),{type});
   cityHeld=!siege.done;
   if(cityHeld)plan=plan.filter(i=>!this.hold(t,i));
  }
  if(!plan.length&&!cityHeld){this.press(pressed,ag,plan);if(pressed.size||held.size){F.lastDiagnostics={...F.lastDiagnostics,reasons:[held.size&&!pressed.size?'fresh':'fortified'],fortified:true};const ks=[...pressed.keys()];return F.reject(ks.some(j=>this.fortified(j,G.front.tags[F.own[j]]))?'подготовленная оборона на рубеже 2014 года: за период линия не сдвинулась, позиции противника изматываются':held.size?this.HELD:'эшелонированная оборона: за период линия не сдвинулась, позиции противника изматываются');}return F.reject('участок фронта не достиг цели с учётом местности');}
  // Validate the complete plan before any owner changes. Every new cell has an N4 land path.
  const k=F.ti(by);plan.forEach(i=>{F.own[i]=k;if(spent)spent[i]=travel[i];delete F.gray()[i];});this.press(pressed,ag,plan);if(!Number.isInteger(o.engineCell))C.objective(t,by,type);C.invalidate();
  if(side.has(G.front.tags[F.own[c]]))C.clearSiege(t);
  const diagnostics={...F.lastDiagnostics,distanceKm:+distance.toFixed(1),reached:reached&&!cityHeld,changedCells:plan.length,terrainFactor:+(frontPath.reduce((n,i)=>n+Math.min(2.2,.70+.30*Math.sqrt(F.stepCost(i))),0)/frontPath.length).toFixed(2)};
  diagnostics.reasons=[];if(!reached||cityHeld){if(cityHeld)diagnostics.reasons.push('garrison');if(strategy.logisticsDamage>.03)diagnostics.reasons.push('logistics');if(strategy.fatigue>15)diagnostics.reasons.push('fatigue');if(balance.multiplier<.95)diagnostics.reasons.push('resistance');if(diagnostics.terrainFactor>1.2)diagnostics.reasons.push('terrain');if(strategy.allocation<.99)diagnostics.reasons.push('allocation');if(distance>maxKm)diagnostics.reasons.push('time');if(pressed.size)diagnostics.reasons.unshift('fortified');if(held.size)diagnostics.reasons.unshift('fresh');if(!diagnostics.reasons.length)diagnostics.reasons.push('terrain');}
  if(cityHeld&&siege)diagnostics.siege={progress:siege.progress,need:siege.need,days:siege.days};
  const sectors=G.front.sectors||(G.front.sectors=[]),record={by,name:t.name,origin:ll,aim:[t.lon,t.lat],width:Math.round(half*2),depth:Math.round(depth),date:G.date,turn:G.front.turn||0,type,balance,diagnostics};sectors.push(record);G.front.sectors=sectors.slice(-60);
  const state=C.state(t,by,{})||{};if(cityHeld)state.status='assault';else if(!reached&&type!=='encircle'&&state.status==='inactive')state.status='advancing';
  if(siege)state.siege={progress:siege.progress,need:siege.need,days:siege.days};
  let last=0;for(let j=0;j<frontPath.length;j++){if(!side.has(G.front.tags[F.own[frontPath[j]]]))break;last=j;}
  const pts=frontPath.slice(0,last+1).map(i=>F.cellLL(i));
  return {type,changed:plan,grays:[],from:type==='encircle'||pts.length<2?null:pts[0],pts,maxKm,targetCell:c,frontage:record,state,siege};
 },
 expire(){if(!G.front)return;G.front.axes=[];const B=G.front.breach;if(B)for(const k in B)if(!B[k]||D.diff(B[k][4],G.date)>this.WEAR)delete B[k];G.front.sectors=(G.front.sectors||[]).filter(s=>D.diff(s.date,G.date)<=30).slice(-60);}
};
