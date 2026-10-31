// Short, schematic replays of committed strikes. No simulation state is changed.
const StrikeFX={
 active:null,
 anchors:new Map(),
 coasts:new Map(),
 coastalPoints(item){
  if(this.coasts.has(item.r.id))return this.coasts.get(item.r.id);
  const points=[];
  for(const ring of item.r.p){
   const step=Math.max(2,Math.floor(ring.length/48/2)*2);
   for(let i=0;i<ring.length;i+=step){
    const p=MapV.proj(ring[i],ring[i+1]);
    if([[.08,0],[-.08,0],[0,.08],[0,-.08]].some(([dx,dy])=>!MapV.pick((p[0]+dx)*MapV.z+MapV.ox,(p[1]+dy)*MapV.z+MapV.oy)))points.push(p);
   }
  }
  this.coasts.set(item.r.id,points);return points;
 },
 insideHome(point,by,margin=0){
  const hasHome=MapV.items.some(i=>i.r.c===by);
  for(const [dx,dy] of margin?[[0,0],[margin,0],[-margin,0],[0,margin],[0,-margin],[margin*.7,margin*.7],[-margin*.7,margin*.7],[margin*.7,-margin*.7],[-margin*.7,-margin*.7]]:[[0,0]]){
   const x=(point.x+dx)*MapV.z+MapV.ox,y=(point.y+dy)*MapV.z+MapV.oy,region=MapV.pick(x,y);
   if(!region||Game.owner(region.r.id)!==by||hasHome&&region.r.c!==by)return false;
   const control=MapV.controlAt(x,y);if(control&&(control.tag!==by||control.gray))return false;
  }
  return true;
 },
 origin(by,target,margin=0){
  if(!by)return null;
  const [tx,ty]=MapV.proj(target.lon,target.lat);
  const owned=MapV.items.filter(i=>Game.owner(i.r.id)===by);
  // Prefer the attacker's own home regions, never an ally's territory.
  const home=owned.filter(i=>i.r.c===by),regions=home.length?home:owned;
  let best=null,distance=Infinity;
  for(const item of regions){
   let point=this.anchors.get(item.r.id);
   if(point===undefined){
    point=null;const b=item.lb;
    for(const fy of [.5,.35,.65,.2,.8]){
     for(const fx of [.5,.35,.65,.2,.8]){
      const x=b[0]+(b[2]-b[0])*fx,y=b[1]+(b[3]-b[1])*fy;
      if(MapV.hit.isPointInPath(item.path,x,y)){point={x,y};break;}
     }if(point)break;
    }
    this.anchors.set(item.r.id,point);
   }
   if(!point)continue;
   const picked=MapV.pick(point.x*MapV.z+MapV.ox,point.y*MapV.z+MapV.oy);
   if(!picked||Game.owner(picked.r.id)!==by)continue;
   const control=MapV.controlAt(point.x*MapV.z+MapV.ox,point.y*MapV.z+MapV.oy);
   if(control&&control.tag!==by)continue;
   if(margin&&!this.insideHome(point,by,margin))continue;
   const d=Math.hypot(point.x-tx,point.y-ty);
   if(d<distance){distance=d;best={...point,region:picked.r.id,by};}
  }
  return best;
 },
 aircraft(kind,strike){
  // A broad rear-area anchor for this scenario, never a real airfield.
  const remote=kind==='bomber'&&strike.by==='RUS'&&strike.lon<45&&strike.lat>40&&strike.lat<60;
  let target=remote?{lon:47,lat:47}:strike;
  if(kind==='bomber'&&!remote){
   const home=MapV.items.filter(i=>i.r.c===strike.by&&Game.owner(i.r.id)===strike.by);
   const weight=home.reduce((n,i)=>n+i.area,0);
   if(weight){const x=home.reduce((n,i)=>n+(i.lb[0]+i.lb[2])/2*i.area,0)/weight,y=home.reduce((n,i)=>n+(i.lb[1]+i.lb[3])/2*i.area,0)/weight;target={lon:x,lat:(Math.atan(Math.exp(-y*Math.PI/225))-Math.PI/4)/.4*180/Math.PI};}
  }
  const origin=this.origin(strike.by,target,.8);if(!origin)return null;
  const [tx,ty]=MapV.proj(strike.lon,strike.lat),dx=tx-origin.x,dy=ty-origin.y,len=Math.hypot(dx,dy)||1;
  const normal={x:dx/len,y:dy/len},tangent={x:-normal.y,y:normal.x};
  // A local patrol parallel to the approach, fully checked against both the
  // national border and current control. Aircraft never follow the missile.
  let radius=0;
  for(const r of kind==='bomber'?[.65,.4,.2,.08]:[.4,.25,.12,.04]){
   let valid=true;
   for(let i=0;i<32;i++){
    const t=i*Math.PI/16,p={x:origin.x+tangent.x*r*Math.sin(t)+normal.x*r*.18*(1-Math.cos(t)),y:origin.y+tangent.y*r*Math.sin(t)+normal.y*r*.18*(1-Math.cos(t))};
    if(!this.insideHome(p,strike.by,.6)){valid=false;break;}
   }
   if(valid){radius=r;break;}
  }
  return {kind,origin,patrol:{normal,tangent,radius}};
 },
 seaOrigin(by,target,origin){
  const candidates=[];
  // Broad game-scale sea areas, not real launch positions or naval bases.
  if(target.lon>27&&target.lon<39&&target.lat>42&&target.lat<48)candidates.push(...[[34.1,43.2],[33.5,43.5],[35,43.6]].map(p=>MapV.proj(...p)));
  for(const radius of [1,2,3])for(let i=0;i<24;i++){const angle=i*Math.PI/12;candidates.push([origin.x+Math.cos(angle)*radius,origin.y+Math.sin(angle)*radius]);}
  const owned=MapV.items.filter(i=>Game.owner(i.r.id)===by),[tx,ty]=MapV.proj(target.lon,target.lat);
  for(const [x,y] of candidates){
   if(MapV.hit.isPointInPath(MapV.land,x,y))continue;
   const coast=owned.some(item=>x>item.bb[0]-6&&x<item.bb[2]+6&&y>item.bb[1]-6&&y<item.bb[3]+6&&this.coastalPoints(item).some(p=>Math.hypot(p[0]-x,p[1]-y)<6));
   if(coast&&Math.hypot(x-tx,y-ty)<22)return {x,y,by,sea:true};
  }
  return null;
 },
 plan(strike,order,origin,drone){
  if(drone)return [{kind:'base',origin}];
  const coastal=/порт|причал|Одесс|Очаков|Николаев/i.test(strike.place+' '+(strike.targetName||''));
  const forceSea=/с\s+(?:корабл|моря|флота)|силами.{0,12}флот|кораблями|корабли.{0,20}пуск/i.test(order);
  const sea=coastal||forceSea?this.seaOrigin(strike.by,strike,origin):null;
  if(forceSea)return sea?[{kind:'ship',origin:sea}]:[];
  if(/истребител/i.test(order))return [this.aircraft('fighter',strike)].filter(Boolean);
  if(/бомбардировщик|дальн.{0,12}авиац|стратегическ.{0,12}авиац/i.test(order))return [this.aircraft('bomber',strike)].filter(Boolean);
  if(/с земли|наземн.{0,12}(?:пуск|установ)|с военных баз/i.test(order))return [{kind:'base',origin}];
  if(strike.mass)return [{kind:'base',origin},this.aircraft('bomber',strike),sea?{kind:'ship',origin:sea}:this.aircraft('fighter',strike)].filter(Boolean);
  if(sea)return [{kind:'ship',origin:sea}];
  return /авиаудар|бомбардиров/i.test(order)?[this.aircraft('bomber',strike)].filter(Boolean):[{kind:'base',origin}];
 },
 position(a,carrier,age){
  const [tx,ty]=MapV.proj(a.lon,a.lat),dx=tx-carrier.origin.x,dy=ty-carrier.origin.y,length=Math.hypot(dx,dy)||1;
  let distance=0;
  if(carrier.kind==='ship')distance=Math.min(.45,length*.08)*Math.min(1,Math.max(0,age)/a.approach);
  if(['fighter','bomber'].includes(carrier.kind)){
   const patrol=carrier.patrol,t=Math.max(0,age)/1400,r=patrol?.radius||0,n=patrol?.normal||{x:dx/length,y:dy/length},v=patrol?.tangent||{x:-dy/length,y:dx/length};
   const p={x:carrier.origin.x+v.x*r*Math.sin(t)+n.x*r*.18*(1-Math.cos(t)),y:carrier.origin.y+v.y*r*Math.sin(t)+n.y*r*.18*(1-Math.cos(t)),angle:Math.atan2(v.y*Math.cos(t)+n.y*.18*Math.sin(t),v.x*Math.cos(t)+n.x*.18*Math.sin(t))};
   if(this.insideHome(p,carrier.origin.by))return p;
   return this.insideHome(carrier.origin,carrier.origin.by)?{...carrier.origin,angle:p.angle}:null;
  }
  // The source region is fixed in map coordinates; only its carrier moves.
  const lane=(carrier.lane||0)*Math.min(1,Math.max(0,age)/a.approach);
  return {x:carrier.origin.x+dx/length*distance-dy/length*lane,y:carrier.origin.y+dy/length*distance+dx/length*lane,angle:Math.atan2(dy,dx)};
 },
 path(a,index=0){
  const carrier=a.carriers[index%a.carriers.length],source=this.position(a,carrier,a.approach+this.launchDelay(a,index));
  if(!source)return null;
  const [tx,ty]=MapV.markPos(a),sx=source.x*MapV.z+MapV.ox,sy=source.y*MapV.z+MapV.oy;
  const dx=tx-sx,dy=ty-sy,length=Math.hypot(dx,dy)||1;
  const nx=-dy/length,ny=dx/length,offset=((index%5)-2)*6;
  const x=tx+nx*offset,y=ty+ny*offset;
  const bend=Math.min(46,length*.13)*((index%3)-1);
  return {sx,sy,x,y,cx:(sx+x)/2+nx*bend,cy:(sy+y)/2+ny*bend};
 },
 record(mark){
  if(mark?.engine!=='strike')return null;
  const issue=(G?.issues||[]).find(i=>i.n===mark.issue);if(!issue)return null;
  const rows=Number.isInteger(mark.strikeRef)?[issue.strikes?.[mark.strikeRef]]:issue.strikes||[];
  const strike=rows.find(s=>s&&s.attempted&&!s.error&&Number.isFinite(s.lon)&&Number.isFinite(s.lat)&&(!mark.tag||s.by===mark.tag)&&Math.abs(s.lon-mark.lon)<.03&&Math.abs(s.lat-mark.lat)<.03);
  const order=strike&&issue.acts?.[strike.n-1];
  return strike?{strike,issue,order:typeof order==='string'?order:order?.t||''}:null;
 },
 visualCount(issue,strike){
  if(!strike.mass)return strike.report?2:4;
  // The replay depicts an order-sized salvo, not ammunition stock units or
  // confirmed hits. Split it across this order's launched target districts.
  const group=(issue.strikes||[]).filter(s=>s.mass&&s.attempted&&!s.error&&s.by===strike.by&&(strike.n>0?s.n===strike.n:s===strike));
  const total=100,n=Math.max(1,group.length),index=Math.max(0,group.indexOf(strike));
  return Math.floor(total/n)+(index<total%n?1:0);
 },
 launchDelay(a,index){
  if(!a.waveSize)return index*a.interval;
  return Math.floor(index/a.waveSize)*((a.waveSize-1)*a.interval+300)+(index%a.waveSize)*a.interval;
 },
 play(mark){
  this.stop();const found=this.record(mark);
  if(!found||matchMedia('(prefers-reduced-motion: reduce)').matches||document.hidden)return false;
  const {strike,order,issue}=found,drone=/дрон|бпла|беспилот|барражир/i.test(order);
  const origin=this.origin(strike.by,strike);if(!origin)return false;
  const carriers=this.plan(strike,order,origin,drone);if(!carriers.length)return false;
  const count=this.visualCount(issue,strike);
  // A hit on a bridge aims at its deck and replays the collapse on impact.
  const bridge=strike.success===true&&strike.objectType==='bridge'&&typeof Bridges!=='undefined'?strike.objectId:null,aim=bridge&&Bridges.center(bridge)||strike;
  if(bridge)Bridges.incoming(bridge);
  this.active={bridge,lon:aim.lon,lat:aim.lat,origin,carriers,kind:drone?'drone':'missile',count,waveSize:strike.mass?Math.min(12,Math.ceil(count/3)):0,interval:strike.mass?(drone?75:55):150,approach:950,hit:strike.success===true,born:performance.now()+750,flight:drone?1950:1550,sounded:false};
  this.focus();
  MapV.fxDirty=true;return true;
 },
 duration(){const a=this.active;return a?750+a.approach+this.launchDelay(a,a.count-1)+a.flight+1200:3500;},
 // The struck city stays as close to the middle of the free map area as the
 // launch areas allow: the zoom fits the city plus every launch area, then the
 // view slides toward the city only as far as keeps them all on screen.
 focus(){
  const a=this.active;if(!a)return;const target=MapV.proj(a.lon,a.lat),launch=a.carriers.map(c=>[c.origin.x,c.origin.y]);
  // Mirrored launch areas at 30% keep the city clear of the panels' edges.
  const points=[target,...launch,...launch.map(p=>[target[0]-(p[0]-target[0])*.3,target[1]-(p[1]-target[1])*.3])];
  const left=UI.fold?.left?90:370,right=UI.fold?.right?90:400,top=150,bottom=170;
  const halfW=Math.max(215,(MapV.W-left-right)/2),halfH=Math.max(175,(MapV.H-top-bottom)/2),mx=1.2,my=.9;
  const xs=points.map(p=>p[0]),ys=points.map(p=>p[1]),x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys);
  const zoom=Math.max(4,Math.min(65,2*halfW/Math.max(1.2,x1-x0+2*mx),2*halfH/Math.max(.8,y1-y0+2*my)));
  const hw=halfW/zoom,hh=halfH/zoom,fit=(v,lo,hi,h)=>lo+h>hi-h?(lo+hi)/2:Math.min(Math.max(v,hi-h),lo+h);
  const cx=fit(target[0],x0-mx,x1+mx,hw),cy=fit(target[1],y0-my,y1+my,hh);
  // animTo centres the screen; shift so cx,cy sits at the centre of the free area.
  const sx=left+halfW,sy=top+halfH;
  MapV.animTo(zoom,cx+(MapV.W/2-sx)/zoom,cy+(MapV.H/2-sy)/zoom);
 },
 stop(){if(this.active){const a=this.active;this.active=null;if(a.bridge&&!a.sounded)Bridges.cancel(a.bridge);MapV.fxDirty=true;}},
 draw(c,now=performance.now()){
  const a=this.active;if(!a)return;
  if(document.hidden||document.querySelector('#modal.on')||document.querySelector('#game')&&!document.querySelector('#game.active')||matchMedia('(prefers-reduced-motion: reduce)').matches){this.stop();return;}
  const elapsed=now-a.born,last=a.approach+this.launchDelay(a,a.count-1)+a.flight+1150;
  if(elapsed>last){this.stop();return;}
  MapV.fxDirty=true;if(elapsed<0)return;
  // The origin is a schematic area inside the attacker's territory, not a base.
  c.save();c.setTransform(MapV.dpr,0,0,MapV.dpr,0,0);c.lineCap='round';c.lineJoin='round';
  this.drawCarriers(c,a,elapsed,now);
  for(let i=0;i<a.count;i++){
   const age=elapsed-a.approach-this.launchDelay(a,i);if(age<0)continue;
   const route=this.path(a,i);if(!route)continue;
   const {sx,sy,x,y,cx,cy}=route;
   const point=t=>[(1-t)*(1-t)*sx+2*(1-t)*t*cx+t*t*x,(1-t)*(1-t)*sy+2*(1-t)*t*cy+t*t*y];
   if(age<a.flight){
    const t=age/a.flight,[px,py]=point(t),fade=Math.min(1,.55+t*9)*Math.min(1,(1-t)*18);
    c.save();c.globalAlpha=fade;
    for(let k=8;k>0;k--){const p=point(Math.max(0,t-k*.013)),q=point(Math.max(0,t-(k-1)*.013));c.beginPath();c.moveTo(...p);c.lineTo(...q);c.lineWidth=a.kind==='drone'?1:1.4;c.strokeStyle=`rgba(205,212,218,${(9-k)*(a.kind==='drone'?.02:.035)})`;c.stroke();}
    const heading=Math.atan2(2*(1-t)*(cy-sy)+2*t*(y-cy),2*(1-t)*(cx-sx)+2*t*(x-cx));
    c.translate(px,py);c.rotate(heading);this.model(c,a.kind,now);c.restore();
   }else if(a.hit){
    if(!a.sounded){a.sounded=true;Sound.play('impact');if(a.bridge){Bridges.impact(a.bridge);const b=Bridges.center(a.bridge);if(b)MapV.flyTo(b.lon,b.lat,Math.max(MapV.z,650));}}
    this.burst(c,x,y,(age-a.flight)/1150,i);
   }
  }
  c.restore();
 },
 drawCarriers(c,a,elapsed,now){
  const lastLaunch=a.approach+this.launchDelay(a,a.count-1);
  for(const [index,carrier] of a.carriers.entries()){
   const fade=Math.min(1,Math.max(0,elapsed/350))*Math.min(1,Math.max(0,(lastLaunch+1100-elapsed)/700));if(!fade)continue;
   const p=this.position(a,carrier,elapsed);if(!p)continue;
   const x=p.x*MapV.z+MapV.ox,y=p.y*MapV.z+MapV.oy;
   c.save();c.translate(x,y);c.rotate(carrier.kind==='base'?0:p.angle);c.globalAlpha=fade;
   // Keep even the silhouette within the patrol's checked safety margin when
   // the camera zooms out to show a distant launch area and the target together.
   if(['fighter','bomber'].includes(carrier.kind)){const size=Math.min(1,MapV.z*.55/34);c.scale(size,size);}
   if(carrier.kind==='ship'){c.strokeStyle='rgba(199,207,214,.18)';c.lineWidth=1;for(const sign of [-1,1]){c.beginPath();c.moveTo(-23,sign*4);c.quadraticCurveTo(-35,sign*10,-45,sign*8);c.stroke();}}
   StrikeModels.draw(c,carrier.kind,now);c.restore();
   for(let i=index;i<a.count;i+=a.carriers.length){
    const t=elapsed-a.approach-this.launchDelay(a,i);if(t<0||t>400)continue;
    const launch=this.position(a,carrier,a.approach+this.launchDelay(a,i));if(!launch)continue;
    const px=launch.x*MapV.z+MapV.ox,py=launch.y*MapV.z+MapV.oy;
    c.save();c.globalAlpha=fade*(1-t/400);const g=c.createRadialGradient(px,py,0,px,py,5+t*.025);g.addColorStop(0,'rgba(240,244,247,.65)');g.addColorStop(1,'rgba(205,214,223,0)');c.fillStyle=g;c.beginPath();c.arc(px,py,5+t*.025,0,Math.PI*2);c.fill();c.restore();
   }
  }
 },
 model(c,kind,time){c.save();c.scale(kind==='drone'?.62:.72,kind==='drone'?.62:.72);StrikeModels.draw(c,kind,time);c.restore();},
 burst(c,x,y,t,seed){
  if(t<0||t>=1)return;
  c.save();c.translate(x,y);
  // A small monochrome flash, a dust ring and a few fading smoke puffs.
  if(t<.32){const k=t/.32,r=10+22*Math.sin(k*Math.PI/2),g=c.createRadialGradient(0,0,0,0,0,r);g.addColorStop(0,`rgba(242,245,247,${1-k})`);g.addColorStop(.35,`rgba(189,199,208,${.8*(1-k)})`);g.addColorStop(1,'rgba(148,160,170,0)');c.fillStyle=g;c.beginPath();c.arc(0,0,r,0,Math.PI*2);c.fill();}
  c.strokeStyle=`rgba(200,210,219,${.4*(1-t)*(1-t)})`;c.lineWidth=1.1;c.beginPath();c.ellipse(0,0,4+30*t,2+15*t,0,0,Math.PI*2);c.stroke();
  for(let j=0;j<5;j++){
   const alpha=Math.sin(Math.PI*t)*.3,dx=Math.sin(j*2.4+seed)*t*12,dy=-t*(12+j*3),r=3+t*(5+j);
   const g=c.createRadialGradient(dx,dy,0,dx,dy,r);g.addColorStop(0,`rgba(72,75,74,${alpha})`);g.addColorStop(1,'rgba(72,75,74,0)');c.fillStyle=g;c.beginPath();c.arc(dx,dy,r,0,Math.PI*2);c.fill();
  }
  c.restore();
 }
};
document.addEventListener('visibilitychange',()=>{if(document.hidden)StrikeFX.stop();});
