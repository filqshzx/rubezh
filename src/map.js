// ===== Карта мира (canvas) =====
const MapV={
  cv:null,ctx:null,hit:null,W:0,H:0,dpr:1,z:1,ox:0,oy:0,items:[],hover:null,sel:null,pat:{},dirty:true,
  proj(lon,lat){ const f=Math.max(-84,Math.min(84,lat))*Math.PI/180; return [lon, -1.25*Math.log(Math.tan(Math.PI/4+0.4*f))*180/Math.PI]; },
  init(cv){
    this.cv=cv; this.ctx=cv.getContext('2d'); this.hit=document.createElement('canvas').getContext('2d');
    this.items=Game.regions.map(r=>{ const path=new Path2D(); let bx=[1e9,1e9,-1e9,-1e9],best=null,ba=0;
      r.p.forEach(ring=>{ let a=0,mx=[1e9,1e9,-1e9,-1e9]; for(let i=0;i<ring.length;i+=2){ const [x,y]=this.proj(ring[i],ring[i+1]); if(i===0) path.moveTo(x,y); else path.lineTo(x,y); mx[0]=Math.min(mx[0],x);mx[1]=Math.min(mx[1],y);mx[2]=Math.max(mx[2],x);mx[3]=Math.max(mx[3],y); }
        path.closePath(); a=(mx[2]-mx[0])*(mx[3]-mx[1]); if(a>ba){ba=a;best=mx;} bx=[Math.min(bx[0],mx[0]),Math.min(bx[1],mx[1]),Math.max(bx[2],mx[2]),Math.max(bx[3],mx[3])]; });
      return {r,path,bb:bx,lb:best,area:ba}; });
    this.fx=document.createElement('canvas'); this.fx.style.cssText='position:absolute;inset:0;pointer-events:none'; cv.parentElement.appendChild(this.fx); this.fctx=this.fx.getContext('2d');
    this.land=new Path2D(); this.items.forEach(i=>this.land.addPath(i.path));
    this.fclip=new Path2D();if(G?.v!==2)this.items.forEach(i=>{ if(Front.has(i.r.id)) this.fclip.addPath(i.path); });
    const wrap=cv.parentElement; wrap.style.backgroundColor='#0b0c0e'; wrap.style.backgroundImage=`url(${this.waterTile()}),radial-gradient(ellipse at 50% 45%,#111316 0%,#0b0c0e 75%)`; wrap.style.backgroundRepeat='repeat,no-repeat'; wrap.style.backgroundSize='512px 512px,100% 100%';
    const ro=new ResizeObserver(()=>this.resize()); ro.observe(cv.parentElement); this.resize();
    this.fit([20,30],[60,60]);
    this.gl=!/nogl/.test(location.search)&&!window.NO_GL&&typeof MapGL!=='undefined'&&MapGL.init(this);
    this.bind(); const loop=()=>{ if(this.dirty){this.draw();this.dirty=false;this.fxDirty=true;} if(this.fxDirty){this.fxDirty=false;this.drawFx();} requestAnimationFrame(loop); }; loop();
  },
  resize(){ const p=this.cv.parentElement; this.dpr=Math.min(2,window.devicePixelRatio||1); this.W=p.clientWidth; this.H=p.clientHeight; this.cv.width=this.W*this.dpr; this.cv.height=this.H*this.dpr; this.cv.style.width=this.W+'px'; this.cv.style.height=this.H+'px'; if(this.fx){ this.fx.width=this.W*this.dpr; this.fx.height=this.H*this.dpr; this.fx.style.width=this.W+'px'; this.fx.style.height=this.H+'px'; } this.dirty=true; },
  move(){ this.moving=true; this.dirty=true; clearTimeout(this._mt); this._mt=setTimeout(()=>{ this.moving=false; this.dirty=true; },160); },
  fit(a,b){ const [x1,y1]=this.proj(a[0],a[1]),[x2,y2]=this.proj(b[0],b[1]); const w=Math.abs(x2-x1),h=Math.abs(y2-y1); this.z=Math.min(this.W/w,this.H/h)*0.9; this.ox=this.W/2-(x1+x2)/2*this.z; this.oy=this.H/2-(y1+y2)/2*this.z; this.dirty=true; },
  controlAt(mx,my){if(G?.v===2){const h=this.pick(mx,my);return h?{tag:Game.owner(h.r.id),region:h.r.id}:null;}const lon=(mx-this.ox)/this.z,py=(my-this.oy)/this.z,lat=(Math.atan(Math.exp(-py*Math.PI/225))-Math.PI/4)/.4*180/Math.PI,cell=Front.cellOf(lon,lat);if(!G||!Front.ensure()||cell<0)return null;const v=Combat.view(),source=v.source[cell];if(source<0)return null;return {cell:source,tag:G.front.tags[Front.own[source]],gray:!!Front.gray()[source]};},
  focusOn(tag){ const it=this.items.filter(i=>Game.owner(i.r.id)===tag); if(!it.length) return; const bb=it.reduce((b,i)=>[Math.min(b[0],i.bb[0]),Math.min(b[1],i.bb[1]),Math.max(b[2],i.bb[2]),Math.max(b[3],i.bb[3])],[1e9,1e9,-1e9,-1e9]); const w=bb[2]-bb[0],h=bb[3]-bb[1]; const tz=Math.min(this.W/w,this.H/h)*0.6; this.animTo(tz,(bb[0]+bb[2])/2,(bb[1]+bb[3])/2); },
  animTo(tz,cx,cy){ const token=this._cameraToken=(this._cameraToken||0)+1;const s={z:this.z,ox:this.ox,oy:this.oy}; const e={z:tz,ox:this.W/2-cx*tz,oy:this.H/2-cy*tz}; const t0=performance.now(); const step=t=>{if(token!==this._cameraToken)return; let k=Math.min(1,(t-t0)/700); k=1-Math.pow(1-k,3); this.z=s.z+(e.z-s.z)*k; this.ox=s.ox+(e.ox-s.ox)*k; this.oy=s.oy+(e.oy-s.oy)*k; this.move(); if(k<1) requestAnimationFrame(step); }; requestAnimationFrame(step); },
  color(tag){return MapTheme.color(tag);},
  waterTile(){ const S=512,cv=this._wc||(this._wc=this.waterCanvas()); return cv.toDataURL('image/png'); },
  waterCanvas(){ if(this._wc) return this._wc; const S=512,cv=document.createElement('canvas'); cv.width=cv.height=S; const x=cv.getContext('2d');
    // волны
    x.lineCap='round'; for(let i=0;i<260;i++){ const px=Math.random()*S,py=Math.random()*S,w=12+Math.random()*30,h=1.8+Math.random()*2.4; x.strokeStyle=`rgba(209,211,214,${0.025+Math.random()*0.03})`; x.lineWidth=0.9; for(const ox of[-S,0,S]) for(const oy of[-S,0,S]){ x.beginPath(); x.moveTo(px+ox,py+oy); x.quadraticCurveTo(px+ox+w/4,py+oy-h,px+ox+w/2,py+oy); x.quadraticCurveTo(px+ox+w*3/4,py+oy+h,px+ox+w,py+oy); x.stroke(); } }
    // зерно
    const id=x.getImageData(0,0,S,S),D=id.data; for(let i=0;i<D.length;i+=4){ const n=(Math.random()-0.5)*7; if(D[i+3]<8){ D[i]=D[i+1]=D[i+2]=128+n*6; D[i+3]=5; } } x.putImageData(id,0,0);
    return cv; },
  pattern(col){ if(this.pat[col]) return this.pat[col]; const c=document.createElement('canvas'); c.width=c.height=10; const x=c.getContext('2d'); x.strokeStyle=col; x.lineWidth=3; x.beginPath(); x.moveTo(-2,12); x.lineTo(12,-2); x.moveTo(-2,2);x.lineTo(2,-2); x.moveTo(8,12);x.lineTo(12,8); x.stroke(); return this.pat[col]=this.ctx.createPattern(c,'repeat'); },
  // Country labels use all owned regions, not just those inside the viewport.
  countryLabels(){
    const own=JSON.stringify(G.own||{}), cached=this._countryLabels;
    if(cached&&cached.game===G&&cached.own===own) return cached.data;
    const groups={}; this.items.forEach(i=>{const o=Game.owner(i.r.id); (groups[o]=groups[o]||[]).push(i);});
    const data={}; Object.keys(groups).forEach(o=>{ const rows=groups[o],best=rows.reduce((a,b)=>b.area>a.area?b:a),cx=(best.lb[0]+best.lb[2])/2;
      let sx=0,sy=0,area=0; rows.forEach(i=>{if(Math.abs((i.lb[0]+i.lb[2])/2-cx)>=40)return; sx+=(i.lb[0]+i.lb[2])/2*i.area; sy+=(i.lb[1]+i.lb[3])/2*i.area; area+=i.area;});
      if(area) data[o]={x:sx/area,y:sy/area,area};
    });
    this._countryLabels={game:G,own,data}; return data;
  },
  draw(){
    const c=this.ctx,d=this.dpr; c.setTransform(d,0,0,d,0,0);
    c.clearRect(0,0,this.W,this.H); this.cv.parentElement.style.backgroundPosition=`${(this.ox*0.35)%512}px ${(this.oy*0.35)%512}px,0 0`;
    if(MapGL.ok){ MapGL.render(); if(!G) return; const vx0=-this.ox/this.z,vy0=-this.oy/this.z,vx1=(this.W-this.ox)/this.z,vy1=(this.H-this.oy)/this.z; this.vis=this.items.filter(i=>i.bb[2]>vx0&&i.bb[0]<vx1&&i.bb[3]>vy0&&i.bb[1]<vy1);
      c.setTransform(d*this.z,0,0,d*this.z,d*this.ox,d*this.oy);this.drawFront(c);this.drawWater(c);c.setTransform(d*this.z,0,0,d*this.z,d*this.ox,d*this.oy);
      const frontVis=G.v===2?[]:this.vis.filter(i=>Front.has(i.r.id));c.lineJoin='round';c.strokeStyle='rgba(175,182,189,.13)';c.lineWidth=.9/this.z;frontVis.forEach(i=>c.stroke(i.path));
      if(this.z>6&&!this.moving){c.strokeStyle='rgba(175,182,189,.13)';c.lineWidth=.6/this.z;frontVis.forEach(i=>{if(!i.r.whole)c.stroke(i.path);});}
      }

    else {
    // сетка
      c.strokeStyle='rgba(255,255,255,0.03)'; c.lineWidth=1; c.setLineDash([2,4]); c.beginPath(); for(let lon=-180;lon<=200;lon+=15){ const x=lon*this.z+this.ox; c.moveTo(x,0); c.lineTo(x,this.H);} for(let lat=-75;lat<=80;lat+=15){ const y=this.proj(0,lat)[1]*this.z+this.oy; c.moveTo(0,y); c.lineTo(this.W,y);} c.stroke(); c.setLineDash([]);
      if(!G) return;
      c.setTransform(d*this.z,0,0,d*this.z,d*this.ox,d*this.oy);
      const vx0=-this.ox/this.z,vy0=-this.oy/this.z,vx1=(this.W-this.ox)/this.z,vy1=(this.H-this.oy)/this.z;
      const vis=this.items.filter(i=>i.bb[2]>vx0&&i.bb[0]<vx1&&i.bb[3]>vy0&&i.bb[1]<vy1);
      const me=G.player;
      c.lineJoin='round'; if(!this.moving){ c.strokeStyle='rgba(190,194,198,0.04)'; c.lineWidth=10/this.z; c.stroke(this.land); c.strokeStyle='rgba(190,194,198,0.06)'; c.lineWidth=4/this.z; c.stroke(this.land); }
      vis.forEach(i=>{ const fr=G.v!==2&&Front.has(i.r.id); const o=Game.owner(i.r.id); c.fillStyle=this.color(fr?(START_OWN[i.r.id]||i.r.c):o); c.fill(i.path); const by=!fr&&G.contest[i.r.id]; if(by){ c.save(); c.clip(i.path); c.setTransform(d,0,0,d,0,0); c.fillStyle=this.pattern(this.color(by)); c.globalAlpha=0.85; c.fillRect(i.bb[0]*this.z+this.ox,i.bb[1]*this.z+this.oy,(i.bb[2]-i.bb[0])*this.z,(i.bb[3]-i.bb[1])*this.z); c.restore(); } });
      this.drawFront(c); this.drawWater(c); c.setTransform(d*this.z,0,0,d*this.z,d*this.ox,d*this.oy);
      c.lineJoin='round'; c.strokeStyle='rgba(175,182,189,.13)'; c.lineWidth=0.9/this.z; vis.forEach(i=>c.stroke(i.path));
      if(this.z>6&&!this.moving){ c.strokeStyle='rgba(175,182,189,.13)'; c.lineWidth=0.6/this.z; vis.forEach(i=>{ if(!i.r.whole) c.stroke(i.path); }); }
      const hl=(tag,col,w)=>{ c.strokeStyle=col; c.lineWidth=w/this.z; vis.forEach(i=>{ if(Game.owner(i.r.id)===tag) c.stroke(i.path); }); };
   this.vis=vis; }
    const vis=this.vis, me=G.player;

    // подписи
    c.setTransform(d,0,0,d,0,0); c.textAlign='center'; c.textBaseline='middle';
    const owners=new Set(vis.map(i=>Game.owner(i.r.id))), labels=this.countryLabels();
    owners.forEach(o=>{ const label=labels[o]; if(!label) return; const px=Math.sqrt(label.area)*this.z*0.8; if(px<38) return; const x=label.x*this.z+this.ox, y=label.y*this.z+this.oy; const fs=Math.max(9,Math.min(22,px/7)); const nm=Game.cn(o); c.font=`600 ${fs}px Inter,system-ui,sans-serif`; if(c.measureText(nm).width>px*1.6) return; c.fillStyle='rgba(0,0,0,0.55)'; c.fillText(nm.toUpperCase(),x+1,y+1); c.fillStyle=o===me?'#fff':'rgba(255,255,255,0.78)'; c.fillText(nm.toUpperCase(),x,y); });
    if(this.z>9&&!this.moving){ c.font='500 10px Inter,system-ui,sans-serif'; vis.forEach(i=>{ if(i.r.whole) return; const px=Math.sqrt(i.area)*this.z; if(px<70) return; const lb=i.lb; c.fillStyle='rgba(255,255,255,0.45)'; c.fillText(i.r.n.replace(/ область| край/,''),(lb[0]+lb[2])/2*this.z+this.ox,(lb[1]+lb[3])/2*this.z+this.oy+14); }); }
    MapTheme.draw(c);this.drawArrows(c); if(!this.moving) this.drawTowns(c);
    this.drawMarks(c);
    this.drawChronLabels(c);
  },
  // Постоянные подписи событий на карте (в духе Pax Historia): карта — летопись.
  // В режиме плеера — крупные серифные подписи с плавным появлением.
  // 2.0 beta 22 (party on beta 21: «Анкара готовится к открытию коридоров…»
  // over another Ankara story): labels at one place are one point — the newest
  // title and «+N»; a click lists them all.
  labelClusters(){ if(!G) return []; const issues=(G.issues||[]).slice(-4), n=G.issues.length, now=performance.now(), R=this.chronMode?30:20, out=[];
    for(const iss of issues) for(const l of (iss.labels||[])){
      const [x,y]=this.markPos(l); if(x<-120||y<-40||x>this.W+120||y>this.H+40) continue;
      // a «born» time from an earlier session (save loaded) is not a fade-in: the label used to stay hidden.
      const recent=n-iss.n<=2, age=l.born?now-l.born:-1, alpha=(recent?0.95:0.45)*(age>=0&&age<700?age/700:1); if(alpha<=0.02) continue;
      const it={l,iss,x,y,alpha}; let cl=out.find(q=>Math.hypot(q.x-x,q.y-y)<R); if(!cl){ cl={x,y,items:[]}; out.push(cl); } cl.items.push(it); }
    const order=(a,b)=>b.iss.n-a.iss.n||(b.l.born||0)-(a.l.born||0);
    for(const cl of out){ cl.items.sort(order); const lead=cl.items[0]; cl.x=lead.x; cl.y=lead.y; cl.lead=lead; }
    // Labels whose texts would overlap are one point too: the newest keeps its place.
    const fs=this.chronMode?9.6:6.4,hh=this.chronMode?20:13,mc=this.fctx&&this.fctx.measureText?this.fctx:null; if(mc){ mc.save(); mc.font=this.chronMode?'700 18px Georgia,"Times New Roman",serif':'700 11px Inter,system-ui,sans-serif'; }
    const box=cl=>{ const t=String(cl.lead.l.title).length>46?String(cl.lead.l.title).slice(0,44)+'…':String(cl.lead.l.title),w=(mc?mc.measureText(t).width:t.length*fs)+(cl.items.length>1?(this.chronMode?40:26):0); return [cl.x-w/2-3,cl.y-16-hh,cl.x+w/2+3,cl.y+6]; };
    out.sort((a,b)=>order(a.lead,b.lead)); const kept=[];
    for(const cl of out){ const b=box(cl),hit=kept.find(k=>b[0]<k.b[2]&&b[2]>k.b[0]&&b[1]<k.b[3]&&b[3]>k.b[1]);
      if(hit){ hit.cl.items.push(...cl.items); hit.cl.items.sort(order); hit.cl.near=true; } else kept.push({cl,b}); }
    if(mc) mc.restore(); return kept.map(k=>k.cl); },
  pickLabel(mx,my){ let best=null,bd=14; for(const cl of this.labelClusters()){ const d=Math.hypot(cl.x-mx,cl.y-my); if(d<bd){bd=d;best=cl;} } if(!best) return null;
    const lead=best.lead.l,many=best.items.length>1;
    return {id:'labels_'+best.lead.iss.n+'_'+Math.round(best.x)+'_'+Math.round(best.y),title:many?`${best.near?'Здесь и рядом':'Здесь'} ${best.items.length} ${best.items.length<5?'события':'событий'}`:lead.title,text:best.items.map(q=>D.ru(q.l.date||q.iss.to)+' — '+q.l.title).join(' · '),lon:lead.lon,lat:lead.lat,date:lead.date||best.lead.iss.to,issue:best.lead.iss.n,icon:'politics',labelCluster:true,list:many?best.items.map(q=>D.ru(q.l.date||q.iss.to)+' — '+q.l.title):null}; },
  drawChronLabels(c){ if(!G) return; c.save(); c.textAlign='center';
    for(const cl of this.labelClusters()){ const {l,x,y,alpha}=cl.lead;
      {
        const more=cl.items.length-1,base=String(l.title).length>46?String(l.title).slice(0,44)+'…':String(l.title),txt=more?base+'  +'+more:base;
        c.font=this.chronMode?'700 18px Georgia,"Times New Roman",serif':'700 11px Inter,system-ui,sans-serif';
        const w=c.measureText(txt).width;
        // точка-якорь на месте события, окрашена по стороне
        const activeChron=this.chronMode&&typeof UI!=='undefined'&&UI._chron&&UI._chron.iss===cl.lead.iss&&UI._chron.items[UI._chron.i]?.ev?.title===l.title;
        const dotCol=activeChron?'#a8cce0':l.tag&&G.C[l.tag]&&G.C[l.tag].col?G.C[l.tag].col:(l.tag?this.color(l.tag):'#fff');
        c.beginPath(); c.arc(x,y,4.5,0,7); c.fillStyle=dotCol; c.globalAlpha=alpha; c.fill(); c.globalAlpha=1; c.beginPath(); c.arc(x,y,4.5,0,7); c.strokeStyle=`rgba(255,255,255,${0.9*alpha})`; c.lineWidth=1.4; c.stroke();
        c.font=this.chronMode?'700 18px Georgia,"Times New Roman",serif':'700 11px Inter,system-ui,sans-serif';
        c.lineWidth=3; c.strokeStyle=`rgba(0,0,0,${0.75*alpha})`; c.strokeText(txt,x+1,y-16);
        c.fillStyle=`rgba(255,255,255,${alpha})`; c.fillText(txt,x,y-16);
      }
    }
    c.restore(); },
  drawFx(){ const c=this.fctx,d=this.dpr; c.setTransform(d,0,0,d,0,0); c.clearRect(0,0,this.W,this.H); if(!G||!this.vis) return;
    const selT=this.sel&&this.sel.tag, hovT=this.hover&&Game.owner(this.hover.r.id);
    c.setTransform(d*this.z,0,0,d*this.z,d*this.ox,d*this.oy); c.lineJoin='round';
    if(hovT&&hovT!==selT){ c.fillStyle='rgba(255,255,255,0.08)'; this.vis.forEach(i=>{ if(Game.owner(i.r.id)===hovT) c.fill(i.path); }); }
    if(selT){ c.fillStyle='rgba(255,255,255,0.14)'; c.strokeStyle='rgba(255,255,255,0.9)'; c.lineWidth=1.4/this.z; this.vis.forEach(i=>{ if(Game.owner(i.r.id)===selT){ c.fill(i.path); c.stroke(i.path);} }); }
    if(this.sel&&this.sel.reg){ c.strokeStyle='#fff'; c.lineWidth=2/this.z; c.stroke(this.sel.reg.path); }
    c.setTransform(d,0,0,d,0,0);
    if(typeof Experience!=='undefined')Experience.drawPreview(c);
    if(typeof Bridges!=='undefined')Bridges.drawFx(c);
    if(typeof StrikeFX!=='undefined')StrikeFX.draw(c);
    if(G.marks){ const t=performance.now(); const cur=new Set(this.tourIds||[]); this.visibleMarks().forEach(mk=>{ if(!(this.tourCur===mk.id||cur.has(mk.id))) return; const [x,y]=this.markPos(mk); const r=this.tourCur===mk.id?13:10; const k=(t%1600)/1600; c.beginPath(); c.arc(x,y,r+k*18,0,7); c.strokeStyle=`rgba(255,255,255,${0.5*(1-k)})`; c.lineWidth=1.5; c.stroke(); this.fxDirty=true; }); }
  },
  // реки и водохранилища (Natural Earth): видимость и толщина зависят от масштаба
  waterPaths(){ if(this._wp) return this._wp; const R=window.RIV; if(!R) return null; const rk=[null,new Path2D(),new Path2D(),new Path2D(),new Path2D()], lk=new Path2D();
    R.r.forEach(a=>{ const p=rk[a[0]]; for(let i=1;i<a.length;i+=2){ const [x,y]=this.proj(a[i],a[i+1]); i===1?p.moveTo(x,y):p.lineTo(x,y); } });
    R.l.forEach(a=>{ for(let i=0;i<a.length;i+=2){ const [x,y]=this.proj(a[i],a[i+1]); i?lk.lineTo(x,y):lk.moveTo(x,y); } lk.closePath(); });
    const br=((window.TERR&&TERR.bridges)||[]).filter(b=>!/Чонгар|Перекоп|Геническ/.test(b[0])).map(b=>({n:b[0],xy:this.proj(b[2],b[1])}));
    return this._wp={rk,lk,br}; },
  drawWater(c){ const W=this.waterPaths(); if(!W) return; const d=this.dpr, z=this.z; c.save(); c.setTransform(d*z,0,0,d*z,d*this.ox,d*this.oy); c.lineCap='round'; c.lineJoin='round';
    const ws=[null,[170,0.5,0.8],[85,0.5,1.2],[34,0.7,2.0],[5,1.1,3.6]];
    for(let k=1;k<=4;k++){ const [zmin,w0,w1]=ws[k]; if(z<zmin) continue; const w=Math.max(w0,Math.min(w1,z/(k===4?42:k===3?100:k===2?200:300))); const a=Math.min(1,(z-zmin)/(zmin*0.6+1))*(k===1?0.55:k===2?0.75:1);
      c.globalAlpha=a; c.strokeStyle='rgba(13,16,20,0.92)'; c.lineWidth=(w+(k>=3?1:0.4))/z; c.stroke(W.rk[k]); if(k>=3){ c.strokeStyle='rgba(26,28,31,1)'; c.lineWidth=w/z; c.stroke(W.rk[k]); } }
    c.globalAlpha=1;
    // водохранилища — как море: та же текстура воды, что и фон
    c.save(); c.clip(W.lk); c.setTransform(d,0,0,d,0,0); c.fillStyle='#111316'; c.fillRect(0,0,this.W,this.H);
    if(!this._wpat){ this._wpat=c.createPattern(this.waterCanvas(),'repeat'); } const bx=(this.ox*0.35)%512, by=(this.oy*0.35)%512; this._wpat.setTransform(new DOMMatrix([1,0,0,1,bx,by])); c.fillStyle=this._wpat; c.fillRect(0,0,this.W,this.H); c.restore();
    c.strokeStyle='rgba(190,194,198,0.14)'; c.lineWidth=0.8/z; c.stroke(W.lk);
    // мосты и плотины: схема, повреждения и обрушение (bridges.js)
    if(typeof Bridges!=='undefined'){ c.restore(); Bridges.draw(c); return; }
    c.restore(); },
  drawFront(c){ if(G?.v===2)return;const fg=Front.geom(); if(!fg) return; const d=this.dpr; c.save(); c.clip(this.fclip);
    fg.layers.forEach(L=>{ c.fillStyle=this.color(L.tag); c.fill(L.path,'evenodd'); });
    if(fg.gray){ c.fillStyle='#6b7075'; c.fill(fg.gray,'evenodd'); }
    if(fg.rec){ c.save(); c.clip(fg.rec,'evenodd'); c.setTransform(d,0,0,d,0,0); c.fillStyle=this.pattern('rgba(255,255,255,0.18)'); c.fillRect(0,0,this.W,this.H); c.restore(); }
    c.lineJoin='round'; c.strokeStyle='rgba(0,0,0,0.55)'; c.lineWidth=3/this.z; c.stroke(fg.edges);
    c.strokeStyle='rgba(228,230,232,0.9)'; c.lineWidth=1.2/this.z; c.stroke(fg.edges);
    c.restore();
    // во время анимации фронта — плавно мигают стрелки и показывается прогресс-бар
    if(fg.anim && G.front && G.front._anim && G.front._anim.active){
      const A=G.front._anim, k=fg.k||0;
      const from=A.from||G.date, to=A.to||G.date;
      // лёгкое затемнение-ауры по краям новых клеток создаётся самим интерполированным mesh
      // дополнительный индикатор — тонкий бар внизу карты
      const barW=this.W*0.42, barH=3, bx=(this.W-barW)/2, by=this.H-18;
      c.save(); c.setTransform(d,0,0,d,0,0);
      c.fillStyle='rgba(0,0,0,0.55)'; c.beginPath(); c.roundRect(bx-6,by-6,barW+12,barH+12,6); c.fill();
      c.fillStyle='rgba(255,255,255,0.18)'; c.beginPath(); c.roundRect(bx,by,barW,barH,2); c.fill();
      const prog=(A.idx + k)/Math.max(1, A.frames.length-1);
      c.fillStyle='#fff'; c.beginPath(); c.roundRect(bx,by,barW*prog,barH,2); c.fill();
      c.fillStyle='rgba(255,255,255,0.9)'; c.font='600 10px Inter,system-ui,sans-serif'; c.textAlign='center';
      const curFrame=A.frames[A.idx], nxtFrame=A.frames[Math.min(A.idx+1,A.frames.length-1)];
      const label=k<0.5 ? (curFrame===A.frames[0]?from:'') : '';
      c.fillText('Фронт движется…', this.W/2, by-10);
      c.restore();
      // продолжаем крутить анимацию
      this.dirty=true;
    } },
  // ---- красивые стрелки наступления: сглаженный путь + аккуратный дизайн ----
  _smoothArrowPoints(pts){
    if(!pts||pts.length<2) return pts||[];
    const out=[pts[0]];
    for(let i=1;i<pts.length-1;i++){
      const a=pts[i-1],b=pts[i],c=pts[i+1];
      const v1x=b[0]-a[0],v1y=b[1]-a[1], v2x=c[0]-b[0],v2y=c[1]-b[1];
      const l1=Math.hypot(v1x,v1y),l2=Math.hypot(v2x,v2y);
      if(!l1||!l2){ out.push(b); continue; }
      const dot=(v1x*v2x+v1y*v2y)/(l1*l2);
      if(dot>0.985) continue; // почти прямая — промежуточную точку пропускаем
      out.push(b);
    }
    out.push(pts[pts.length-1]);
    // удаление слишком близких точек (<4px) для чистоты
    const filtered=[out[0]];
    for(let i=1;i<out.length;i++){
      if(Math.hypot(out[i][0]-filtered[filtered.length-1][0], out[i][1]-filtered[filtered.length-1][1])>3.5) filtered.push(out[i]);
      else if(i===out.length-1) filtered[filtered.length-1]=out[i];
    }
    return filtered;
  },
  _arrowPath(ctx, P){
    // строит сглаженный путь через P (screen coords) — квадратичные кривые через середины
    if(P.length<2) return;
    if(P.length===2){ ctx.moveTo(P[0][0],P[0][1]); ctx.lineTo(P[1][0],P[1][1]); return; }
    const S=this._smoothArrowPoints(P);
    ctx.moveTo(S[0][0],S[0][1]);
    for(let i=1;i<S.length-1;i++){
      const mx=(S[i][0]+S[i+1][0])/2, my=(S[i][1]+S[i+1][1])/2;
      ctx.quadraticCurveTo(S[i][0],S[i][1],mx,my);
    }
    // последний сегмент
    const n=S.length;
    ctx.quadraticCurveTo(S[n-2][0],S[n-2][1],S[n-1][0],S[n-1][1]);
  },
  drawArrows(c){ if(G?.v===2||this.chronMode) return; // в плеере Хронологии стрелки скрыты
    let A=G.front&&G.front.arrows; // во время анимации — стрелки из текущего кадра
    const fgAnim=G.front&&G.front._anim&&G.front._anim.active?Front.geom():null;
    if(fgAnim&&fgAnim.anim&&fgAnim.arrows) A=fgAnim.arrows;
    if(!A||!A.length||this.z<22) return; const d=this.dpr; c.save(); c.setTransform(d,0,0,d,0,0); c.lineCap='round'; c.lineJoin='round';
    // сортировка: короткие стрелки поверх длинных
    const sorted=A.slice().sort((a,b)=> (b.pts?b.pts.length:2)-(a.pts?a.pts.length:2));
    sorted.forEach(a=>{
      if(!Front.validArrow(a)) return;
      let P=null;
      if(a.pts&&a.pts.length>2){
        P=a.pts.map(q=>{ const p=this.proj(q[0],q[1]); return [p[0]*this.z+this.ox,p[1]*this.z+this.oy]; });
      } else {
        const p1=this.proj(a.a[0],a.a[1]),p2=this.proj(a.b[0],a.b[1]);
        P=[[p1[0]*this.z+this.ox,p1[1]*this.z+this.oy],[p2[0]*this.z+this.ox,p2[1]*this.z+this.oy]];
      }
      const totLen=(()=>{ let s=0; for(let i=1;i<P.length;i++) s+=Math.hypot(P[i][0]-P[i-1][0],P[i][1]-P[i-1][1]); return s; })();
      if(totLen<16) return;
      // отступаем кончик от точки цели, чтобы не перекрывать подпись города
      const last=P[P.length-1], prev=P[P.length-2]||P[0];
      let dx=last[0]-prev[0], dy=last[1]-prev[1], ll=Math.hypot(dx,dy)||1;
      const tipOff=Math.min(7, ll*0.45);
      const ex=last[0]-dx/ll*tipOff, ey=last[1]-dy/ll*tipOff;
      P[P.length-1]=[ex,ey];
      // направление для наконечника — касательная последнего сглаженного сегмента
      let tx=dx/ll, ty=dy/ll;
      if(P.length>2){
        const a3=P[P.length-3], b3=P[P.length-1];
        const ddx=b3[0]-a3[0], ddy=b3[1]-a3[1], dl=Math.hypot(ddx,ddy)||1;
        tx=ddx/dl; ty=ddy/dl;
      }
      const col=this.color(a.by);
      // мягкая тень трассы
      c.save();
      c.shadowColor='rgba(0,0,0,0.55)'; c.shadowBlur=6; c.shadowOffsetY=1;
      c.beginPath(); this._arrowPath(c,P);
      c.strokeStyle='rgba(0,0,0,0.52)'; c.lineWidth=6.5; c.globalAlpha=0.95;
      if(a.type==='landing') c.setLineDash([8,6]); else c.setLineDash([]);
      c.stroke(); c.restore();
      // основная цветная трасса
      c.beginPath(); this._arrowPath(c,P);
      c.strokeStyle=col; c.lineWidth=3.2; c.globalAlpha=0.98; c.setLineDash(a.type==='landing'?[8,6]:[]); c.stroke();
      // тонкий светлый кант внутри для читаемости на тёмной карте
      c.beginPath(); this._arrowPath(c,P);
      c.strokeStyle='rgba(255,255,255,0.92)'; c.lineWidth=1.05; c.globalAlpha=0.95; c.setLineDash([]); c.stroke();
      c.globalAlpha=1;
      // наконечник — аккуратный заполненный клин
      const ang=Math.atan2(ty,tx), h=11, w=7.5;
      // подложка-тень наконечника
      c.beginPath();
      c.moveTo(ex+Math.cos(ang)*2, ey+Math.sin(ang)*2);
      c.lineTo(ex-Math.cos(ang-0.48)*h, ey-Math.sin(ang-0.48)*h);
      c.lineTo(ex-Math.cos(ang)*h*0.55, ey-Math.sin(ang)*h*0.55);
      c.lineTo(ex-Math.cos(ang+0.48)*h, ey-Math.sin(ang+0.48)*h);
      c.closePath();
      c.fillStyle='rgba(0,0,0,0.55)'; c.fill();
      // основной наконечник
      c.beginPath();
      c.moveTo(ex+Math.cos(ang)*3.2, ey+Math.sin(ang)*3.2);
      c.lineTo(ex-Math.cos(ang-0.44)*h, ey-Math.sin(ang-0.44)*h);
      c.lineTo(ex-Math.cos(ang)*h*0.52, ey-Math.sin(ang)*h*0.52);
      c.lineTo(ex-Math.cos(ang+0.44)*h, ey-Math.sin(ang+0.44)*h);
      c.closePath();
      c.fillStyle=col; c.fill();
      c.strokeStyle='rgba(255,255,255,0.96)'; c.lineWidth=1.15; c.stroke();
      // маленькая белая точка на острие
      c.beginPath(); c.arc(ex+Math.cos(ang)*1.2, ey+Math.sin(ang)*1.2, 1.15, 0, Math.PI*2); c.fillStyle='rgba(255,255,255,0.95)'; c.fill();
    });
    c.restore(); },
  drawTowns(c){ if(this.z<55||G?.v!==2&&!Front.F) return; const d=this.dpr, z=this.z; const min=z<110?300000:z<170?80000:z<260?25000:z<380?10000:8000;
    c.save(); c.setTransform(d,0,0,d,0,0); c.font='500 11px Inter,system-ui,sans-serif'; c.textAlign='left'; c.textBaseline='middle'; const boxes=[];
    const lab=(n,x,y,dot,bold)=>{ if(x<-50||y<-20||x>this.W+50||y>this.H+20) return; c.font=(bold?'600 12.5px ':'500 11px ')+'Inter,system-ui,sans-serif'; const w=c.measureText(n).width; const b=[x-4,y-8,x+w+10,y+8]; if(boxes.some(q=>b[0]<q[2]&&b[2]>q[0]&&b[1]<q[3]&&b[3]>q[1])) return; boxes.push(b);
      c.beginPath(); c.arc(x,y,dot?3.2:2.2,0,7); c.fillStyle=dot||'rgba(255,255,255,0.85)'; c.fill(); if(dot){ c.strokeStyle='#fff'; c.lineWidth=1; c.stroke(); }
      c.lineWidth=3; c.strokeStyle='rgba(0,0,0,0.7)'; c.strokeText(n,x+6,y); c.fillStyle=bold?'#fff':'rgba(255,255,255,0.82)'; c.fillText(n,x+6,y); };
    const caps=G.v===2?(G.issues?.at(-1)?.front||[]).filter(q=>q.date===G.date):(G.front&&G.front.caps||[]).filter(q=>q.date===G.date); caps.forEach(q=>{ if(!Number.isFinite(q.lat)||!Number.isFinite(q.lon))return;const p=this.proj(q.lon,q.lat); lab(q.n||q.place,p[0]*z+this.ox,p[1]*z+this.oy,this.color(q.by),true); });
    const towns=G.v===2?AIWorld.towns().slice().sort((a,b)=>b.pop-a.pop).map(t=>({n:t.name,pop:t.pop,xy:[t.lon,t.lat]})):Front.bigTowns();
    for(const t of towns){ if(t.pop<min) break; lab(t.n,t.xy[0]*z+this.ox,t.xy[1]*z+this.oy,null,t.pop>=500000); }
    c.restore(); },
  ICON:{unit:'M3 6h18v12H3zM3 6l18 12M21 6L3 18',factory:'M3 21V10l6 3V9l6 4V6h5v15H3M6 17h1M11 17h1M16 17h1M17 6V3h2v3',war:'M5 5l14 14M19 5L5 19',capture:'M6 21V4M6 4h11l-2 4 2 4H6',build:'M4 20h16M6 20V9l6-4 6 4v11M10 20v-5h4v5',science:'M9 3h6M10 3v6l-5 9a2 2 0 002 3h10a2 2 0 002-3l-5-9V3',politics:'M12 3l2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 16.6 6.6 19.5l1.2-6L3.3 9.3l6.1-.7z',economy:'M4 19l5-6 4 3 7-9M15 7h5v5',diplomacy:'M8 11l3 3 5-5M3 12l4-4 4 2 4-2 6 4-6 6H9z',disaster:'M12 3l10 18H2zM12 10v5M12 18v.5',protest:'M4 10v4l12 5V5zM16 9a3 3 0 010 6'},
  ipath:{},
  // ---- анимация взрыва только для бомбардировок/обстрелов ----
  _isBombardment(mk){
    if(mk.engine==='strike')return true;
    const t=((mk.title||'')+' '+(mk.text||'')).toLowerCase();
    return /бомб|авиаудар|ракетн|обстрел|артобстрел|удар\s+по|прил[её]т|взрыв|снаряд|калибр|искандер|himars|атак.*город|удар.*город/i.test(t)
      || /bomb|strike|shelling|missile|artillery/i.test(t);
  },
  _explosions:new Map(), // id -> {start, dur, x,y}
  _ensureExplosion(mk,x,y){
    // Committed strikes are replayed by StrikeFX at the actual impact phase.
    if(mk.engine==='strike')return null;
    if(!this._isBombardment(mk)) return null;
    const now=performance.now();
    let ex=this._explosions.get(mk.id);
    // новая метка (появилась в последнем выпуске) — запускаем взрыв
    const isNewMark=G.issues.length&&mk.issue===G.issues[G.issues.length-1].n;
    if(!ex && isNewMark){
      // задержка по индексу чтобы не все одновременно
      const idx=(G.marks||[]).indexOf(mk);
      ex={start:now + (idx%3)*220, dur:720, x, y, phase:0};
      this._explosions.set(mk.id, ex);
    }
    if(!ex) return null;
    const t=(now - ex.start)/ex.dur;
    if(t<0) return {k:0, active:true, pending:true};
    if(t>=1){ this._explosions.delete(mk.id); return null; }
    return {k:t, active:true};
  },
  _drawExplosion(c, x,y, k){
    // k 0..1 — прогресс взрыва (ease)
    const e=k<0.18? (k/0.18) : k<0.55? 1 : 1-(k-0.55)/0.45;
    const easeOut=1-Math.pow(1-k,3);
    c.save();
    c.globalCompositeOperation='lighter';
    // внешнее свечение
    const r1=8+ easeOut*22;
    const g=c.createRadialGradient(x,y,0,x,y,r1);
    g.addColorStop(0, `rgba(235,240,244,${0.95*e})`);
    g.addColorStop(0.22, `rgba(205,214,221,${0.55*e})`);
    g.addColorStop(0.55, `rgba(171,182,191,${0.22*e})`);
    g.addColorStop(1, 'rgba(150,163,173,0)');
    c.fillStyle=g; c.beginPath(); c.arc(x,y,r1,0,Math.PI*2); c.fill();
    // ядро
    const r2=3+ easeOut*9;
    const g2=c.createRadialGradient(x,y,0,x,y,r2);
    g2.addColorStop(0, `rgba(255,255,255,${0.98*e})`);
    g2.addColorStop(0.35, `rgba(225,233,239,${0.85*e})`);
    g2.addColorStop(1, `rgba(189,201,211,${0*e})`);
    c.fillStyle=g2; c.beginPath(); c.arc(x,y,r2,0,Math.PI*2); c.fill();
    // вспышка-лучи (8 лучей)
    if(k<0.45){
      c.strokeStyle=`rgba(211,222,230,${0.55*(1-k/0.45)*e})`;
      c.lineWidth=1.2; c.lineCap='round';
      for(let i=0;i<8;i++){
        const ang=i*Math.PI/4 + k*1.2;
        const len=(6+ Math.random()*4)* (1-k*0.7) * e;
        c.beginPath(); c.moveTo(x+Math.cos(ang)*r2, y+Math.sin(ang)*r2); c.lineTo(x+Math.cos(ang)*(r2+len), y+Math.sin(ang)*(r2+len)); c.stroke();
      }
    }
    // лёгкая ударная волна
    if(k>0.08 && k<0.65){
      const wr=4 + (k-0.08)/0.57*28;
      const wa=0.35*(1-(k-0.08)/0.57)*e;
      c.strokeStyle=`rgba(255,255,255,${wa})`; c.lineWidth=1.1; c.beginPath(); c.arc(x,y,wr,0,Math.PI*2); c.stroke();
    }
    // дым (серо-чёрный, появляется во второй половине)
    if(k>0.35){
      const dk=(k-0.35)/0.65, sr=2+ dk*14, sa=0.22* (1-dk)*e;
      const dg=c.createRadialGradient(x,y- sr*0.35,0,x,y- sr*0.35,sr);
      dg.addColorStop(0, `rgba(60,60,60,${sa})`);
      dg.addColorStop(1, 'rgba(0,0,0,0)');
      c.globalCompositeOperation='source-over';
      c.fillStyle=dg; c.beginPath(); c.arc(x,y- sr*0.35,sr,0,Math.PI*2); c.fill();
    }
    c.restore();
  },
  markPos(mk){ const [x,y]=this.proj(mk.lon,mk.lat); return [x*this.z+this.ox,y*this.z+this.oy]; },
  allMarks(){
    const rows=[...(G.marks||[]).filter(m=>(m.until==null||G.turn<m.until)&&(m.engine==='combat'||m.issue==null||m.issue>=G.issues.length-2)),...(G.v===2?[]:[...(typeof WorldProjects==='undefined'?[]:WorldProjects.marks()),...(typeof Formations==='undefined'||this.showFormations===false?[]:Formations.marks())]),...(this.presentationMarks||[])];
    return [...new Map(rows.map(m=>[m.id,m])).values()];
  },
  visibleMarks(){
    const out=[],rows=this.allMarks().sort((a,b)=>(b.id===this.tourCur?100:0)+(this.tourIds?.includes(b.id)?20:0)-(a.id===this.tourCur?100:0)-(this.tourIds?.includes(a.id)?20:0));
    for(const m of rows){if(m.site&&this.z<16&&m.id!==this.tourCur)continue;const [x,y]=this.markPos(m);if(x<-30||y<-30||x>this.W+30||y>this.H+30)continue;if(m.id!==this.tourCur&&out.some(q=>Math.hypot(q.x-x,q.y-y)<30))continue;out.push({...m,x,y});if(out.length>=28)break;}return out;
  },
  drawMarks(c){ if(!G||!G.marks||this.chronMode) return; const t=performance.now(); const cur=new Set(this.tourIds||[]);
    let needFx=false;
    // сначала взрывы под метками (чтобы метка была поверх)
    this.visibleMarks().forEach(mk=>{
      const [x,y]=this.markPos(mk);
      if(x<-40||y<-40||x>this.W+40||y>this.H+40) return;
      const ex=this._ensureExplosion(mk,x,y);
      if(ex&&ex.active){
        const k=ex.pending?0: (performance.now()-this._explosions.get(mk.id).start)/this._explosions.get(mk.id).dur;
        if(k>=0&&k<1) { this._drawExplosion(c,x,y,k); needFx=true; }
        else if(ex.pending) needFx=true;
      }
    });
    if(needFx) this.fxDirty=true;
    this.visibleMarks().forEach(mk=>{ const [x,y]=this.markPos(mk); if(x<-30||y<-30||x>this.W+30||y>this.H+30) return; const on=this.tourCur===mk.id, isNew=cur.has(mk.id);
      const r=on?13:10;
      // метки бомбардировок — чуть подсвечены красным ореолом
      if(this._isBombardment(mk)){
        c.save(); c.shadowColor='rgba(218,220,222,0.4)'; c.shadowBlur=10; c.beginPath(); c.arc(x,y,r+1,0,7); c.fillStyle='rgba(218,220,222,0.1)'; c.fill(); c.restore();
      }
            c.beginPath(); c.arc(x,y,r,0,7); c.fillStyle=on?'#fff':'rgba(10,10,10,0.92)'; c.fill(); c.strokeStyle=mk.site?({construction:'#a9b0b6',working:'#d2d8dd',restored:'#d2d8dd',damaged:'#7b858d',paused:'#898989',occupied:'#898989'}[mk.state]):mk.tag?this.color(mk.tag):'#fff'; c.lineWidth=2; c.stroke();
      c.save(); c.translate(x-r*0.62,y-r*0.62); c.scale(r*1.24/24,r*1.24/24); const p=this.ipath[mk.icon]||(this.ipath[mk.icon]=new Path2D(this.ICON[mk.icon]||this.ICON.politics)); c.strokeStyle=on?'#000':'#fff'; c.lineWidth=2.4; c.lineCap='round'; c.lineJoin='round'; c.stroke(p); c.restore();
      if((this.z>32&&(!mk.site||this.z>50))||(mk.formation&&this.z>7)||on){ c.font='600 11px Inter,system-ui,sans-serif'; c.textAlign='left'; const label=mk.title.length>48?mk.title.slice(0,46)+'…':mk.title,w=c.measureText(label).width; c.fillStyle='rgba(0,0,0,0.7)'; c.fillRect(x+r+5,y-9,w+10,18); c.fillStyle='#fff'; c.fillText(label,x+r+10,y); c.textAlign='center'; } }); },
  pickMark(mx,my){ if(!G||!G.marks) return null; let best=null,bd=14; this.visibleMarks().forEach(mk=>{ const [x,y]=this.markPos(mk); const d=Math.hypot(x-mx,y-my); if(d<bd){bd=d;best=mk;} }); return best; },
  flyTo(lon,lat,z){ const [x,y]=this.proj(lon,lat); this.animTo(z||Math.max(this.z,24),x,y); },
  pick(mx,my){ const x=(mx-this.ox)/this.z,y=(my-this.oy)/this.z; let best=null; for(const i of this.items){ if(x<i.bb[0]||x>i.bb[2]||y<i.bb[1]||y>i.bb[3]) continue; if(this.hit.isPointInPath(i.path,x,y)){ if(!best||i.area<best.area) best=i; } } return best; },
  bind(){
    const cv=this.cv; let drag=null,moved=false;
    cv.addEventListener('mousedown',e=>{ drag={x:e.clientX,y:e.clientY,ox:this.ox,oy:this.oy}; moved=false; });
    window.addEventListener('mousemove',e=>{ if(drag){ const dx=e.clientX-drag.x,dy=e.clientY-drag.y; if(Math.abs(dx)+Math.abs(dy)>4) moved=true; this.ox=drag.ox+dx; this.oy=drag.oy+dy; this.move(); return; }
      if(e.target!==cv){ if(this.hover){this.hover=null;this.fxDirty=true;UI.tip(null);} return; }
      const r=cv.getBoundingClientRect(); cv.style.cursor=this.pickMark(e.clientX-r.left,e.clientY-r.top)?'pointer':''; const h=this.pick(e.clientX-r.left,e.clientY-r.top); if(h!==this.hover){ this.hover=h; this.fxDirty=true; } UI.tip(h,e.clientX,e.clientY); });
    window.addEventListener('mouseup',e=>{ if(drag&&!moved&&e.target===cv){ const r=cv.getBoundingClientRect(); const mk=this.pickMark(e.clientX-r.left,e.clientY-r.top); if(mk){ UI.markPop(mk); drag=null; return; } const h=this.pick(e.clientX-r.left,e.clientY-r.top); if(h){ const ctl=G.v!==2&&Front.has(h.r.id)?this.controlAt(e.clientX-r.left,e.clientY-r.top):null;this.sel={tag:ctl?ctl.tag:Game.owner(h.r.id),reg:h}; UI.countryCard(this.sel.tag,h.r); } else { this.sel=null; UI.closeCard(); } this.dirty=true; } drag=null; });
    cv.addEventListener('wheel',e=>{ e.preventDefault(); const r=cv.getBoundingClientRect(); const mx=e.clientX-r.left,my=e.clientY-r.top; const k=Math.exp(-e.deltaY*0.0016); const nz=Math.max(1.5,Math.min(480,this.z*k)); const f=nz/this.z; this.ox=mx-(mx-this.ox)*f; this.oy=my-(my-this.oy)*f; this.z=nz; this.move(); },{passive:false});
    // тач
    let t0=null; cv.addEventListener('touchstart',e=>{ if(e.touches.length===1) t0={x:e.touches[0].clientX,y:e.touches[0].clientY,ox:this.ox,oy:this.oy}; else if(e.touches.length===2){ const [a,b]=e.touches; t0={d:Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY),z:this.z,ox:this.ox,oy:this.oy,cx:(a.clientX+b.clientX)/2,cy:(a.clientY+b.clientY)/2}; } },{passive:true});
    cv.addEventListener('touchmove',e=>{ if(!t0) return; if(e.touches.length===1&&t0.x!=null){ this.ox=t0.ox+e.touches[0].clientX-t0.x; this.oy=t0.oy+e.touches[0].clientY-t0.y; } else if(e.touches.length===2&&t0.d){ const [a,b]=e.touches; const nz=Math.max(1.5,Math.min(480,t0.z*Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY)/t0.d)); const f=nz/t0.z; this.ox=t0.cx-(t0.cx-t0.ox)*f; this.oy=t0.cy-(t0.cy-t0.oy)*f; this.z=nz; } this.move(); },{passive:true});
    cv.addEventListener('touchend',()=>t0=null);
  }
};
