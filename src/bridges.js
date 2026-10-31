// Bridges on the map: a schematic deck across the river, its damage state from
// Infra and the collapse sequence when a strike replay hits one.
const Bridges={
 // Crossings that do not follow a river polyline: [lon,lat] → [lon,lat].
 SPANS:{
  ru_br_crimea:[[36.442,45.304],[36.700,45.250]],
  'Чонгар':[[34.475,46.012],[34.488,45.985]],
  'Геническ-Арабатка':[[34.808,46.170],[34.838,46.162]]
 },
 SKIP:/Перекоп/,
 anim:{},
 // Static geometry, built once: river crossings from TERR plus every infra
 // bridge object, matched by proximity.
 geometry(){
  if(this._geo)return this._geo;
  const out=[],proj=(lon,lat)=>MapV.proj(lon,lat);
  for(const [n,lat,lon] of (window.TERR&&TERR.bridges)||[]){if(this.SKIP.test(n))continue;out.push({n,lon,lat,dam:/ГЭС/.test(n),span:this.SPANS[n]});}
  for(const row of window.INFRA_ROWS||[]){
   const [id,,type,name,,lon,lat]=row;if(type!=='bridge')continue;
   const near=out.find(b=>!b.infra&&!b.span&&Math.hypot(b.lon-lon,(b.lat-lat)*1.5)<.035);
   if(near&&!this.SPANS[id]){near.infra=id;near.title=name;}else out.push({n:name,title:name,lon,lat,infra:id,span:this.SPANS[id]});
  }
  for(const b of out){
   if(b.span){const [a,c]=b.span.map(p=>proj(p[0],p[1]));b.xy=[(a[0]+c[0])/2,(a[1]+c[1])/2];b.angle=Math.atan2(c[1]-a[1],c[0]-a[0]);b.len=Math.hypot(c[0]-a[0],c[1]-a[1]);b.lon=(b.span[0][0]+b.span[1][0])/2;b.lat=(b.span[0][1]+b.span[1][1])/2;continue;}
   b.xy=proj(b.lon,b.lat);b.angle=this.across(b.xy);b.len=0;
  }
  return this._geo=out;
 },
 // Direction across the nearest large river: perpendicular to its course.
 across(p){
  const R=window.RIV;let best=null,bd=1e9;if(!R)return 0;
  const test=(ax,ay,bx,by)=>{const dx=bx-ax,dy=by-ay,l=dx*dx+dy*dy||1e-9,t=Math.max(0,Math.min(1,((p[0]-ax)*dx+(p[1]-ay)*dy)/l)),d=Math.hypot(ax+dx*t-p[0],ay+dy*t-p[1]);if(d<bd){bd=d;best=[dx,dy];}};
  for(const a of R.r){if(a[0]<3)continue;let prev=null;for(let i=1;i<a.length;i+=2){const q=MapV.proj(a[i],a[i+1]);if(prev&&Math.abs(q[0]-p[0])<1.5&&Math.abs(q[1]-p[1])<1.5)test(prev[0],prev[1],q[0],q[1]);prev=q;}}
  if(!best||bd>.25)for(const a of R.l){let prev=null;for(let i=0;i<a.length;i+=2){const q=MapV.proj(a[i],a[i+1]);if(prev&&Math.abs(q[0]-p[0])<1.5&&Math.abs(q[1]-p[1])<1.5)test(prev[0],prev[1],q[0],q[1]);prev=q;}}
  return best?Math.atan2(best[1],best[0])+Math.PI/2:0;
 },
 object(b){return b.infra&&typeof G!=='undefined'&&G?.infra?.objects?.[b.infra]||null;},
 // 0 intact, 1 damaged, 2 span down. Repair works show as a temporary crossing.
 state(b){const o=this.object(b);if(!o||typeof Infra==='undefined')return {level:0};const e=Infra.eff(o);
  const recent=o.lastHit&&G.date&&(Date.parse(G.date)-Date.parse(o.lastHit))/864e5<=6;
  return {level:e>=.4?2:e>=.05?1:0,eff:e,repair:o.dmg>0&&o.need>0&&o.work>0,recent:!!recent&&e>=.05,o};},
 visible(b,z){return z>=(b.infra?26:60);},
 screen(b){const z=MapV.z,x=b.xy[0]*z+MapV.ox,y=b.xy[1]*z+MapV.oy,L=Math.max(b.span?22:15,b.span?b.len*z:Math.min(48,z*.05));return {x,y,L};},
 // Static layer: drawn with the map; animated bridges are left to drawFx.
 draw(c){
  const z=MapV.z,d=MapV.dpr,shown=[];c.save();c.setTransform(d,0,0,d,0,0);
  // Damaged and strategic bridges first; a crossing that would overlap one
  // already drawn waits for a closer zoom (Kyiv, Zaporizhzhia).
  const rows=this.geometry().map(b=>({b,s:this.state(b)})).sort((p,q)=>q.s.level-p.s.level||!!q.b.infra-!!p.b.infra);
  for(const {b,s} of rows){
   if(!this.visible(b,z)&&!this.anim[b.infra])continue;const {x,y,L}=this.screen(b);
   if(x<-L||y<-L||x>MapV.W+L||y>MapV.H+L)continue;
   if(shown.some(q=>Math.hypot(q.x-x,q.y-y)<Math.max(L,q.L)*.75))continue;
   shown.push({b,x,y,L});if(this.anim[b.infra])continue;
   this.deck(c,x,y,b.angle,L,b.dam,s.level,s.repair);
  }
  this._shown=new Set(shown.map(q=>q.b));c.restore();
 },
 // Fire over recently hit bridges and the collapse sequence.
 drawFx(c,now=performance.now()){
  if(typeof G==='undefined'||!G)return;const z=MapV.z;let live=false;
  for(const b of this.geometry()){
   const a=b.infra&&this.anim[b.infra];if(!a&&(!this.visible(b,z)||!this._shown?.has(b)))continue;
   const {x,y,L}=this.screen(b);if(x<-80||y<-80||x>MapV.W+80||y>MapV.H+80)continue;
   const s=this.state(b);
   if(a){live=true;
    if(a.t0==null){this.deck(c,x,y,b.angle,L,b.dam,0,false);continue;}
    const t=(now-a.t0)/2600;if(t>=1){delete this.anim[b.infra];MapV.dirty=true;continue;}
    this.collapse(c,x,y,b.angle,L,b.dam,Math.max(1,s.level||a.level||2),t,a.seed);continue;}
   if(s.recent&&!document.hidden){live=true;this.fire(c,x,y,b.angle,L,s.level,now);}
  }
  if(live)MapV.fxDirty=true;
 },
 deck(c,x,y,angle,L,dam,level,repair){
  const w=dam?6:5,h=L/2,gap=L*.15,edge='rgba(222,226,230,.9)';
  c.save();c.translate(x,y);c.rotate(angle);c.lineCap='butt';c.lineJoin='miter';
  const slab=(x0,x1,j0,j1)=>{c.beginPath();c.moveTo(x0,-w/2);c.lineTo(x1-(j1?1.5:0),-w/2);if(j1){c.lineTo(x1+1,-w/4);c.lineTo(x1-1,0);c.lineTo(x1+1.5,w/4);}c.lineTo(x1,w/2);c.lineTo(x0+(j0?1.5:0),w/2);if(j0){c.lineTo(x0-1,w/4);c.lineTo(x0+1,0);c.lineTo(x0-1.5,-w/4);}c.closePath();};
  // Shadow on the water and the abutments on both banks.
  c.fillStyle='rgba(0,0,0,.55)';c.fillRect(-h-2,-w/2-2,L+4,w+4);
  c.strokeStyle=edge;c.lineWidth=1.1;c.beginPath();for(const sx of [-1,1])for(const sy of [-1,1]){c.moveTo(sx*h,sy*w/2);c.lineTo(sx*(h+3.2),sy*(w/2+2.6));}c.stroke();
  if(level<2){
   slab(-h,h,false,false);c.fillStyle=dam?'#3a3d42':'#2b2e33';c.fill();
   // Expansion joints: the deck reads as a structure, not a stripe.
   c.strokeStyle='rgba(222,226,230,.22)';c.lineWidth=1;c.beginPath();const n=Math.max(2,Math.round(L/9));for(let i=1;i<n;i++){const px=-h+L*i/n;c.moveTo(px,-w/2+1);c.lineTo(px,w/2-1);}c.stroke();
   c.strokeStyle=edge;c.lineWidth=1.1;c.beginPath();
   if(level===1){c.moveTo(-h,-w/2);c.lineTo(-gap*.4,-w/2);c.moveTo(gap*.6,-w/2);c.lineTo(h,-w/2);}else{c.moveTo(-h,-w/2);c.lineTo(h,-w/2);}
   c.moveTo(-h,w/2);c.lineTo(h,w/2);c.stroke();
   if(level===1){
    // A struck section: scorched, with a crater across one carriageway.
    c.fillStyle='rgba(20,18,17,.92)';c.beginPath();c.ellipse(gap*.1,-w*.12,gap*.75,w*.42,0,0,7);c.fill();
    c.strokeStyle='rgba(214,112,64,.85)';c.lineWidth=1;c.beginPath();c.moveTo(-gap*.55,-w/2);c.lineTo(-gap*.1,-w*.05);c.lineTo(gap*.25,-w*.3);c.lineTo(gap*.7,-w/2);c.stroke();
   }
  }else{
   // Span down: two cantilevers with broken ends, the fallen span in the water.
   c.fillStyle='rgba(120,140,155,.16)';c.beginPath();c.ellipse(0,1,gap*1.5,w*1.25,0,0,7);c.fill();
   c.save();c.translate(gap*.1,1.6);c.rotate(.14);c.fillStyle='rgba(70,74,80,.85)';c.fillRect(-gap*.85,-w*.32,gap*1.7,w*.64);c.restore();
   c.fillStyle=dam?'#3a3d42':'#2b2e33';slab(-h,-gap,false,true);c.fill();slab(gap,h,true,false);c.fill();
   c.strokeStyle=edge;c.lineWidth=1.1;c.beginPath();c.moveTo(-h,-w/2);c.lineTo(-gap-1.5,-w/2);c.moveTo(-h,w/2);c.lineTo(-gap,w/2);c.moveTo(gap+1.5,w/2);c.lineTo(h,w/2);c.moveTo(gap,-w/2);c.lineTo(h,-w/2);c.stroke();
   // Glowing broken ends.
   c.strokeStyle='rgba(222,120,66,.95)';c.lineWidth=1.2;c.beginPath();
   c.moveTo(-gap-1.5,-w/2);c.lineTo(-gap+1,-w/4);c.lineTo(-gap-1,0);c.lineTo(-gap+1.5,w/4);c.lineTo(-gap,w/2);
   c.moveTo(gap+1.5,w/2);c.lineTo(gap-1,w/4);c.lineTo(gap+1,0);c.lineTo(gap-1.5,-w/4);c.lineTo(gap,-w/2);c.stroke();
  }
  if(repair){c.setLineDash([2,2]);c.strokeStyle='rgba(226,190,104,.85)';c.lineWidth=1.2;c.beginPath();c.moveTo(-gap*1.2,w/2+3.5);c.lineTo(gap*1.2,w/2+3.5);c.stroke();c.setLineDash([]);}
  c.restore();
 },
 fire(c,x,y,angle,L,level,now){
  const gap=L*.15;c.save();c.translate(x,y);c.rotate(angle);
  const f=.75+.25*Math.sin(now/170)+.12*Math.sin(now/53);
  const g=c.createRadialGradient(gap*.1,0,0,gap*.1,0,8+level*3);g.addColorStop(0,`rgba(255,196,120,${.55*f})`);g.addColorStop(.45,`rgba(222,104,52,${.32*f})`);g.addColorStop(1,'rgba(222,104,52,0)');
  c.fillStyle=g;c.beginPath();c.arc(gap*.1,0,8+level*3,0,7);c.fill();c.restore();
  // Smoke drifts with the wind, independent of the bridge direction.
  c.save();c.translate(x,y);for(let i=0;i<4;i++){const k=((now/2400)+i/4)%1,r=2.5+k*9;c.fillStyle=`rgba(150,154,158,${.28*(1-k)})`;c.beginPath();c.arc(k*14,-k*16,r,0,7);c.fill();}c.restore();
 },
 collapse(c,x,y,angle,L,dam,level,t,seed){
  const gap=L*.15,w=dam?6:5;
  // The deck stays intact for the first instant, then breaks.
  this.deck(c,x,y,angle,L,dam,t<.12?0:level,false);
  c.save();c.translate(x,y);c.rotate(angle);
  if(level>=2&&t>=.12&&t<.7){
   // The middle span tilts and sinks into the river.
   const k=(t-.12)/.58;c.save();c.translate(gap*.1,1.6*k);c.rotate(.14*k);c.globalAlpha=1-k*.15;c.fillStyle='#2b2e33';c.fillRect(-gap*(1-.15*k),-w/2*(1-.36*k),gap*2*(1-.15*k),w*(1-.36*k));c.strokeStyle=`rgba(222,226,230,${.9*(1-k)})`;c.lineWidth=1.1;c.strokeRect(-gap*(1-.15*k),-w/2*(1-.36*k),gap*2*(1-.15*k),w*(1-.36*k));c.restore();
  }
  // Water rings where the span falls.
  if(level>=2&&t>.3)for(let i=0;i<3;i++){const k=Math.max(0,Math.min(1,(t-.3-i*.1)/.55));if(k<=0||k>=1)continue;c.strokeStyle=`rgba(176,200,216,${.45*(1-k)})`;c.lineWidth=1;c.beginPath();c.ellipse(0,1,gap*(1+k*2.4),w*(.8+k*1.9),0,0,7);c.stroke();}
  // Debris thrown along and across the deck.
  if(t<.55){const k=t/.55;for(let i=0;i<10;i++){const a=(i*2.399+seed)%(Math.PI*2),v=(6+((i*37+seed*11)%9))*k,s=1.6*(1-k)+.4;c.fillStyle=`rgba(${i%3?205:230},${i%3?196:150},${i%3?186:90},${1-k})`;c.fillRect(Math.cos(a)*v*1.4-s/2,Math.sin(a)*v-s/2,s,s);}}
  c.restore();
  // Flash, then fire and a smoke column.
  if(t<.25){const k=t/.25,r=6+18*k,g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,`rgba(255,240,214,${1-k})`);g.addColorStop(.4,`rgba(240,150,80,${.7*(1-k)})`);g.addColorStop(1,'rgba(240,150,80,0)');c.fillStyle=g;c.beginPath();c.arc(x,y,r,0,7);c.fill();}
  if(t>.1){this.fire(c,x,y,angle,L,level,performance.now());const k=Math.min(1,(t-.1)/.9);c.fillStyle=`rgba(120,124,128,${.35*(1-k*.6)})`;for(let i=0;i<5;i++){c.beginPath();c.arc(x+i*3*k,y-i*4*k,3+i*1.6*k+4*k,0,7);c.fill();}}
 },
 // StrikeFX hooks: keep the bridge whole until the impact, then play collapse.
 incoming(id){if(!id)return;this.anim[id]={t0:null,seed:(id.length*7)%13};MapV.dirty=true;MapV.fxDirty=true;},
 impact(id,now=performance.now()){const a=id&&this.anim[id];if(!a||a.t0!=null)return;a.t0=now;},
 cancel(id){if(id&&this.anim[id]){delete this.anim[id];MapV.dirty=true;}},
 center(id){const b=this.geometry().find(b=>b.infra===id);return b?{lon:b.lon,lat:b.lat}:null;}
};
