// Frontage v5: a supplied section of the existing front moves as a continuous sector.
// Routes validate access and provide an arrow; they are not the painted corridor.
const Frontage={
 hold(t,i){const F=Front,ll=F.cellLL(i),dx=(ll[0]-t.lon)*111*Math.cos(t.lat*Math.PI/180),dy=(ll[1]-t.lat)*111,r=Combat.coreRadius(t),a=Math.atan2(dy,dx),urban=Math.hypot(dx/1.12,dy/.91),outline=r*(1+.16*Math.sin(3*a)+.08*Math.cos(5*a));return urban<outline||i===Combat.anchor(t);},
 apply(t,by,size,o,type,R){const F=Front,C=Combat,side=F.side(by),en=new Set(Game.enemies(by)),c=C.anchor(t),full=C.supply(side,by),balance=typeof Military==='undefined'?{multiplier:1}:Military.combatBalance(by,G.front.tags[F.own[c]],t),intel=typeof Intelligence==='undefined'?1:Intelligence.modifier(by,t,G.date),strategy=typeof Strategy==='undefined'?{multiplier:1}:Strategy.movement(by,t,G.date),maxKm=F.advanceKm(by,F._stepDays||7,o)*balance.multiplier*intel*strategy.multiplier;
  F.lastDiagnostics={...strategy,budgetKm:+maxKm.toFixed(1),qualityRatio:+balance.multiplier.toFixed(3),days:F._stepDays||7,reasons:[]};
  // A reachable objective and this period's movement budget are different things.
  // A distant local objective may yield a partial advance instead of no movement.
  const searchKm=Math.min(440,Math.max(260,maxKm*1.7)),src=C.sources(t,by,o,searchKm,full);if(src.error)return F.reject(src.error);
  const movementKey=[...side].sort().join(',');let spent=null;
  if(F._movement){spent=F._movement.get(movementKey);if(!spent){spent=new Float64Array(F.own.length);F._movement.set(movementKey,spent);}}
  const core=C.coreRadius(t),cm=C.guard(t),allowed=i=>F.pass(i)&&(side.has(G.front.tags[F.own[i]])||en.has(G.front.tags[F.own[i]]))&&(!cm[i]||side.has(G.front.tags[F.own[i]]))&&(type!=='encircle'||!this.hold(t,i)),starts=type==='encircle'?C.disk(c,core+12).filter(i=>allowed(i)&&!side.has(G.front.tags[F.own[i]])):[c];
  // 2.0 beta 6: ring cells already ours (Сартана, Мангуш taken first) are not
  // starts: the route goes to the part of the ring still to close (corpus #5, ground-02).
  if(!starts.length){const st=C.state(t,by,{})||{};
   if(type==='encircle'&&st.status==='encircled'){C.objective(t,by,type);C.invalidate();F.lastDiagnostics={...F.lastDiagnostics,reached:true,changedCells:0,reasons:[]};return {type,changed:[],grays:[],from:null,pts:[],maxKm,targetCell:c,frontage:null,state:C.state(t,by,{})||st};}
   return F.reject('подступы к городу заняты, кольцо не замыкается');}
  const path=F.routeTo(starts,src.sup,()=>0,null,F.LIM,{maxKm:searchKm,allowed,costSup:full,cardinal:true});if(!path)return F.reject('нет местного проходимого маршрута');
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
  for(let h=0;h<q.length;h++){const i=q[h];for(const j of F.N4(i)){if(!domain[j])continue;const friendly=side.has(G.front.tags[F.own[j]]),terrain=friendly?1:Math.min(2.2,.70+.30*Math.sqrt(F.stepCost(j))),cost=F.km(F.cellLL(i),F.cellLL(j))*terrain,nd=travel[i]+cost;if(nd>maxKm||nd+1e-6>=travel[j])continue;travel[j]=nd;reachable.add(j);q.push(j);}}
  const reached=reachable.has(c);let plan=[...reachable].filter(i=>en.has(G.front.tags[F.own[i]]));
  // A defended city centre is not painted by a broad advance. The assault has
  // to reduce the garrison first; until then only the outskirts change hands.
  let siege=null,cityHeld=false;
  if(reached&&type!=='encircle'&&type!=='landing'&&en.has(G.front.tags[F.own[c]])){
   siege=C.siege(t,by,Math.max(1,F._stepDays||7),{type});
   cityHeld=!siege.done;
   if(cityHeld)plan=plan.filter(i=>!this.hold(t,i));
  }
  if(!plan.length&&!cityHeld)return F.reject('участок фронта не достиг цели с учётом местности');
  // Validate the complete plan before any owner changes. Every new cell has an N4 land path.
  const k=F.ti(by);plan.forEach(i=>{F.own[i]=k;if(spent)spent[i]=travel[i];delete F.gray()[i];});if(!Number.isInteger(o.engineCell))C.objective(t,by,type);C.invalidate();
  if(side.has(G.front.tags[F.own[c]]))C.clearSiege(t);
  const diagnostics={...F.lastDiagnostics,distanceKm:+distance.toFixed(1),reached:reached&&!cityHeld,changedCells:plan.length,terrainFactor:+(frontPath.reduce((n,i)=>n+Math.min(2.2,.70+.30*Math.sqrt(F.stepCost(i))),0)/frontPath.length).toFixed(2)};
  diagnostics.reasons=[];if(!reached||cityHeld){if(cityHeld)diagnostics.reasons.push('garrison');if(strategy.logisticsDamage>.03)diagnostics.reasons.push('logistics');if(strategy.fatigue>15)diagnostics.reasons.push('fatigue');if(balance.multiplier<.95)diagnostics.reasons.push('resistance');if(diagnostics.terrainFactor>1.2)diagnostics.reasons.push('terrain');if(strategy.allocation<.99)diagnostics.reasons.push('allocation');if(distance>maxKm)diagnostics.reasons.push('time');if(!diagnostics.reasons.length)diagnostics.reasons.push('terrain');}
  if(cityHeld&&siege)diagnostics.siege={progress:siege.progress,need:siege.need,days:siege.days};
  const sectors=G.front.sectors||(G.front.sectors=[]),record={by,name:t.name,origin:ll,aim:[t.lon,t.lat],width:Math.round(half*2),depth:Math.round(depth),date:G.date,turn:G.front.turn||0,type,balance,diagnostics};sectors.push(record);G.front.sectors=sectors.slice(-60);
  const state=C.state(t,by,{})||{};if(cityHeld)state.status='assault';else if(!reached&&type!=='encircle'&&state.status==='inactive')state.status='advancing';
  if(siege)state.siege={progress:siege.progress,need:siege.need,days:siege.days};
  let last=0;for(let j=0;j<frontPath.length;j++){if(!side.has(G.front.tags[F.own[frontPath[j]]]))break;last=j;}
  const pts=frontPath.slice(0,last+1).map(i=>F.cellLL(i));
  return {type,changed:plan,grays:[],from:type==='encircle'||pts.length<2?null:pts[0],pts,maxKm,targetCell:c,frontage:record,state,siege};
 },
 expire(){if(!G.front)return;G.front.axes=[];G.front.sectors=(G.front.sectors||[]).filter(s=>D.diff(s.date,G.date)<=30).slice(-60);}
};
