// One labelled planar graph for all fills and front lines. Shared corners use identical curves.
// Junctions remain pinned; no curve crosses a cell centre or closes an N4 one-cell corridor.
const FrontSurface={
 graph(labels,W,H){const S=W+1,byLabel=new Map(),vertices=new Map(),edges=new Map();const addVertex=(v,e)=>{let a=vertices.get(v);if(!a)vertices.set(v,a=[]);a.push(e);};
  const add=(l,a,b,n)=>{if(l===65535)return;let es=byLabel.get(l);if(!es)byLabel.set(l,es=[]);const h={a,b,l,n};es.push(h);const key=a<b?a+':'+b:b+':'+a;if(!edges.has(key)){const e={a,b,l,n};edges.set(key,e);addVertex(a,e);addVertex(b,e);}};
  const at=(x,y)=>x<0||y<0||x>=W||y>=H?65535:labels[y*W+x];
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){const l=at(x,y);if(l===65535)continue;const a=y*S+x,b=a+1,d=a+S,c=d+1;let n=at(x,y-1);if(n!==l)add(l,a,b,n);n=at(x+1,y);if(n!==l)add(l,b,c,n);n=at(x,y+1);if(n!==l)add(l,c,d,n);n=at(x-1,y);if(n!==l)add(l,d,a,n);}
  const xy=v=>[v%S,Math.floor(v/S)],eligible=v=>{const a=vertices.get(v)||[];return a.length===2&&Math.min(a[0].l,a[0].n)===Math.min(a[1].l,a[1].n)&&Math.max(a[0].l,a[0].n)===Math.max(a[1].l,a[1].n);};
  const rings=new Map();byLabel.forEach((es,l)=>{const out=new Map();es.forEach((e,i)=>{let a=out.get(e.a);if(!a)out.set(e.a,a=[]);a.push(i);});const used=new Uint8Array(es.length),rs=[];
   for(let k=0;k<es.length;k++){if(used[k])continue;let j=k,ring=[],safe=0;while(!used[j]&&safe++<=es.length){const e=es[j];used[j]=1;ring.push(e.a);const choices=(out.get(e.b)||[]).filter(v=>!used[v]);if(!choices.length)break;const A=xy(e.a),B=xy(e.b),vx=B[0]-A[0],vy=B[1]-A[1];choices.sort((ia,ib)=>{const score=i=>{const C=xy(es[i].b),dx=C[0]-B[0],dy=C[1]-B[1],cross=vx*dy-vy*dx,dot=vx*dx+vy*dy;return cross>0?0:dot>0?1:cross<0?2:3;};return score(ia)-score(ib);});j=choices[0];}if(ring.length>=3)rs.push(ring);}rings.set(l,rs);
  });
  // Relax each common chain, not each side's polygon. Clamp displacement below one third
  // of a cell: cell centres and one-cell N4 corridors cannot be crossed by a display edge.
  let pos=new Map([...vertices.keys()].map(v=>[v,xy(v)]));for(let pass=0;pass<5;pass++){const next=new Map(pos);vertices.forEach((es,v)=>{if(!eligible(v))return;const A=pos.get(es[0].a===v?es[0].b:es[0].a),B=pos.get(es[1].a===v?es[1].b:es[1].a),P=pos.get(v),O=xy(v);next.set(v,[Math.max(O[0]-.30,Math.min(O[0]+.30,P[0]*.5+(A[0]+B[0])*.25)),Math.max(O[1]-.30,Math.min(O[1]+.30,P[1]*.5+(A[1]+B[1])*.25))]);});pos=next;}
  return {labels,W,H,S,vertices,edges:[...edges.values()],rings,rawXY:xy,xy:v=>pos.get(v)||xy(v),eligible};
 },
 paths(g,project,boundary){const layers=new Map(),line=new Path2D(),mid=(a,b)=>{const A=g.xy(a),B=g.xy(b);return project((A[0]+B[0])/2,(A[1]+B[1])/2);};
  g.rings.forEach((rs,l)=>{const p=new Path2D();for(const r of rs){const last=r[r.length-1],first=r[0],start=mid(last,first);p.moveTo(...start);for(let j=0;j<r.length;j++){const v=r[j],next=r[(j+1)%r.length],A=project(...g.xy(v)),B=mid(v,next);if(g.eligible(v))p.quadraticCurveTo(...A,...B);else{p.lineTo(...A);p.lineTo(...B);}}p.closePath();}layers.set(l,p);});
  // Emit each shared front corner only once, matching the fill curves in both directions.
  g.vertices.forEach((es,v)=>{const fronts=es.filter(e=>boundary(e.l,e.n));if(!fronts.length)return;const A=project(...g.xy(v));if(g.eligible(v)&&fronts.length===2){const B=mid(fronts[0].a,fronts[0].b),C=mid(fronts[1].a,fronts[1].b);line.moveTo(...B);line.quadraticCurveTo(...A,...C);}else for(const e of fronts){const B=mid(e.a,e.b);line.moveTo(...A);line.lineTo(...B);}});
  return {layers,edges:line};
 },
 mesh(v){const F=Front,g=this.graph(v.labels,F.W,F.H),xy=(x,y)=>MapV.proj(F.F.lon0+x*F.F.dx,F.F.lat0+y*F.F.dy),enemy=(a,b)=>a!==65535&&b!==65535&&(a===65534||b===65534||Game.enemies(v.tags[a]).includes(v.tags[b])),p=this.paths(g,xy,enemy),rec=new Path2D();
  // Recent-change hatching is decorative only; clip it to the common labelled surface.
  (G.front.rec||[]).forEach(i=>{if(v.labels[i]===65535)return;const x=i%F.W,y=Math.floor(i/F.W),A=xy(x,y),B=xy(x+1,y+1);rec.rect(A[0],B[1],B[0]-A[0],A[1]-B[1]);});
  return {rev:v.rev,layers:[...p.layers].filter(([l])=>l!==65534).map(([l,path])=>({tag:v.tags[l],path})),gray:p.layers.get(65534),rec:(G.front.rec||[]).length?rec:null,edges:p.edges,graph:g,shared:true};
 }
};
