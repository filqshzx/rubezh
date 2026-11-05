// Combat v4: одна топология для операций, контроля, снабжения и изображения.
// Front.own — единственный массив контроля; view/mesh являются только его представлением.
const Combat={revision:0,_view:null,_mesh:null,_rear:{},
 invalidate(){this.revision++;this._view=null;this._mesh=null;},
 anchor(t){const F=Front,c=F.cellOf(t.lon,t.lat);if(c<0)return -1;if(F.pass(c))return c;const x=c%F.W,y=(c/F.W)|0;let best=-1,d=Infinity;for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++){const X=x+dx,Y=y+dy;if(X<0||Y<0||X>=F.W||Y>=F.H)continue;const i=Y*F.W+X;if(!F.pass(i))continue;const v=F.km(F.cellLL(i),[t.lon,t.lat]);if(v<d){d=v;best=i;}}return d<=10?best:-1;},
 type(o){const s=String(o.type||'capture');return /land|air|десант/i.test(s)?'landing':/encirc|окруж|ring|kettle/i.test(s)?'encircle':/broad|wide|широк/i.test(s)?'broad':/area|округ/i.test(s)?'area':/contest|gray|grey|сер|бои/i.test(s)?'contest':'capture';},
 radius(t,s){return s==='village'?4:s==='town'?6:s==='city'?Math.max(10,t.pop>500000?16:12):t.pop>500000?16:t.pop>200000?12:t.pop>60000?8:t.pop>10000?6:4;},
 coreRadius(t){return t.pop>500000?11:t.pop>200000?8:t.pop>60000?6:4;},disk(c,r){return Front.landDisk(c,r);},
 roots(side){const F=Front,key=[...side].sort().join(',')+'|'+[...new Set([...side].flatMap(t=>Game.enemies(t)))].sort().join(',');if(this._rear[key])return this._rear[key];const n=F.own.length,base=new Uint8Array(n),dist=new Int32Array(n).fill(-1),q=[],en=new Set(),comps=[];side.forEach(t=>Game.enemies(t).forEach(e=>en.add(e)));for(let i=0;i<n;i++){if(!F.pass(i))continue;const id=F.F.regs[F.reg[i]],t=START_OWN[id]||Game.regById[id].c;if(side.has(t))base[i]=1;else if(en.has(t)){dist[i]=0;q.push(i);}}for(let h=0;h<q.length;h++)for(const j of F.N4(q[h]))if(F.pass(j)&&dist[j]<0){dist[j]=dist[q[h]]+1;q.push(j);}const seen=new Uint8Array(n),roots=[];for(let i=0;i<n;i++){if(!base[i]||seen[i])continue;const comp=[i];seen[i]=1;let best=i;for(let h=0;h<comp.length;h++){const v=comp[h];if(dist[v]>dist[best]||dist[v]<0&&dist[best]>=0)best=v;for(const j of F.N4(v))if(base[j]&&!seen[j]){seen[j]=1;comp.push(j);}}if(comp.length>=300){roots.push(best);comps.push(comp);}}
  // 2.0 beta 24 (save of 2024-11-10: Budjak, cut off from the rest of Ukraine,
  // was «supplied» by a rear of its own): a detached piece of the country that
  // borders other states lives on their transit — the largest piece and an
  // enclave without land neighbours (Crimea) keep their own rear.
  let main=0;comps.forEach((c,k)=>{if(c.length>comps[main].length)main=k;});roots.via=comps.map((c,k)=>{if(k===main)return null;const via=new Set();for(const v of c)for(const t in F.border||{})if(F.border[t].has(v))via.add(t);return [...via].some(t=>side.has(t))?null:[...via];});
  roots.comps=comps;return this._rear[key]=roots;},
 // Detached pieces of a side's own land (Budjak): towns held, supplied or not, through whom.
 detached(tag){const F=Front,side=F.side(tag),rs=this.roots(side);if(!rs.comps)return [];const sup=this.supply(side,tag,false),out=[];
  rs.comps.forEach((comp,k)=>{const via=rs.via[k];if(!via||!via.length)return;const cells=new Set(comp),held=comp.filter(i=>side.has(G.front.tags[F.own[i]]));if(held.length<20)return;
   const towns=F.F.towns.filter(q=>q[3]>=8000).map(q=>({q,c:this.anchor({lon:q[1],lat:q[2]})})).filter(x=>cells.has(x.c)&&side.has(G.front.tags[F.own[x.c]])).sort((a,b)=>b.q[3]-a.q[3]).slice(0,8).map(x=>x.q[0]);
   const fed=held.filter(i=>sup[i]===1).length/held.length;out.push({towns,supplied:fed>0.5,via:via.filter(t=>this.transit(tag,t)),closed:via.filter(t=>!this.transit(tag,t))});});return out;},
 // Military transit through neighbouring states: who lets supplies of which side through.
 transitDefault:{UKR:['POL','ROU','SVK','LTU','BGR'],RUS:['BLR']},
 transit(by,t){const x=G.transit&&G.transit[t]&&G.transit[t][by];if(x)return !!x.allow;const own=this.transitDefault[by]||(by==='DPR'||by==='LPR'?this.transitDefault.RUS:[]);return own.includes(t);},
 transitSet(list,issue){if(!Array.isArray(list))return [];const out=[];for(const x of list.slice(0,6)){const t=x&&Game.tag(x.who),by=x&&Game.tag(x.side||x.for);if(!t||!by||t===by||typeof x.allow!=='boolean'||this.transit(by,t)===x.allow)continue;(G.transit=G.transit||{})[t]=G.transit[t]||{};G.transit[t][by]={allow:x.allow,date:issue?.to||G.date,why:String(x.why||'').slice(0,200)};out.push({who:t,side:by,allow:x.allow,why:String(x.why||'').slice(0,200)});}if(out.length){this._rear={};this.revision++;if(issue)issue.transit=out;}return out;},
 transitBrief(){const rows=[];for(const by of ['UKR','RUS']){const yes=[],no=[];for(const t of ['POL','ROU','MDA','SVK','HUN','BLR','LTU','BGR'])if(t!==by)(this.transit(by,t)?yes:no).push(Game.cn(t));rows.push(`${Game.cn(by)}: пропускают — ${yes.join(', ')||'никто'}; не пропускают — ${no.join(', ')}`);}return 'ВОЕННЫЙ ТРАНЗИТ СОСЕДЕЙ (решают сами страны; меняй полем transit:[{"who":"MDA","side":"UKR","allow":true,"why":"причина"}] только по их решению): '+rows.join('; ')+'.';},
 supply(side,by,border=true){const F=Front,n=F.own.length,tg=G.front.tags,own=new Uint8Array(n),sup=new Uint8Array(n),q=[];for(let i=0;i<n;i++)if(F.pass(i)&&side.has(tg[F.own[i]]))own[i]=1;const ext=new Set(side);(G.pacts||[]).forEach(p=>{if((p.parties||[]).includes(by))p.parties.forEach(t=>{if(!Game.enemies(by).includes(t))ext.add(t);});});for(const t in F.border||{})if(!ext.has(t)&&!Game.enemies(by).includes(t)&&this.transit(by,t))ext.add(t);const rs=this.roots(side);rs.forEach((i,k)=>{const via=rs.via&&rs.via[k];if(via&&via.length&&!via.some(t=>ext.has(t)))return;if(own[i]&&!sup[i]){sup[i]=1;q.push(i);}});for(const t of ext){const b=F.border[t];if(b)b.forEach(i=>{if(own[i]&&!sup[i]){sup[i]=1;q.push(i);}});}for(let h=0;h<q.length;h++)for(const j of F.N4(q[h]))if(own[j]&&!sup[j]){sup[j]=1;q.push(j);}if(border)for(const t of ext){const b=F.border[t];if(b)b.forEach(i=>{if(!sup[i]&&F.pass(i))sup[i]=2;});}return sup;},
 sources(t,by,o,maxKm,full){const F=Front,side=F.side(by),en=new Set(Game.enemies(by)),sup=full.slice(),fs=String(o.from||'').trim().replace(/^(от|из|со?)\s+/i,'');let select=null;if(fs){const ft=Game.tag(fs)||(/^(беларус|белорус)/i.test(fs)?'BLR':/^росси/i.test(fs)?'RUS':/^украин/i.test(fs)?'UKR':null),rid=F.F.regs.find(id=>id===fs||/област|обл\.?$|ская|ский|край|республик/i.test(fs)&&Game.regById[id]&&F.norm(Game.regById[id].n).startsWith(F.norm(fs)));if(/крым/i.test(fs))select=i=>F.F.regs[F.reg[i]]==='UA-43';else if(ft){if(en.has(ft)||!side.has(ft)&&!(G.pacts||[]).some(p=>(p.parties||[]).includes(by)&&(p.parties||[]).includes(ft)))return {error:'недружественный источник'};const b=F.border[ft];select=i=>G.front.tags[F.own[i]]===ft||!!(b&&b.has(i));}else if(rid)select=i=>F.F.regs[F.reg[i]]===rid;else{const fp=F.find(fs,null,o.from_lat,o.from_lon);if(!fp)return {error:'неизвестный источник'};if(F.km([fp.lon,fp.lat],[t.lon,t.lat])>maxKm+15)return {error:'источник на другом участке фронта'};const fi=this.anchor(fp);if(fi<0||full[fi]!==1||!side.has(G.front.tags[F.own[fi]]))return {error:'исходный пункт не контролируется снабжаемой стороной'};const ll=F.cellLL(fi);select=i=>F.km(F.cellLL(i),ll)<=12;}}for(let i=0;i<sup.length;i++)if(sup[i]&&(select&&!select(i)||F.km(F.cellLL(i),[t.lon,t.lat])>maxKm))sup[i]=0;return sup.some(v=>v)?{sup}:{error:'нет местного снабжаемого источника'};},
 contactBand(by,maxKm=8,cost=null){const F=Front,side=F.side(by),en=new Set(Game.enemies(by)),sp=this.supply(side,by),dist=new Float64Array(F.own.length).fill(Infinity),q=[];for(let i=0;i<sp.length;i++)if(sp[i]===1){dist[i]=0;q.push(i);}else if(sp[i]===2){dist[i]=Math.min(F.kmy,F.kmx(F.cellLL(i)[1]));q.push(i);}for(let h=0;h<q.length;h++){const i=q[h];for(const j of F.N4(i)){if(!F.pass(j)||!en.has(G.front.tags[F.own[j]]))continue;const d=dist[i]+F.km(F.cellLL(i),F.cellLL(j))*(cost?cost(j):1);if(d<=maxKm&&d+1e-6<dist[j]){dist[j]=d;q.push(j);}}}return {dist,sp};},
 cleanGray(){const F=Front,GR=F.gray(),GB=G.front.gb||(G.front.gb={}),cut=G.front.cut||{},attackers=new Set(Object.values(GB));Object.keys(GR).forEach(i=>{if(GB[i]==null||cut[i]!=null)delete GR[i];});attackers.forEach(k=>{const by=G.front.tags[k];if(!by)return;const {dist,sp}=this.contactBand(by),pending=new Set(Object.keys(GR).map(Number).filter(i=>GB[i]===k)),live=new Set(),q=[];pending.forEach(i=>{if(dist[i]>8||!Game.enemies(by).includes(G.front.tags[F.own[i]])){delete GR[i];pending.delete(i);return;}if(sp[i]===2||F.N4(i).some(j=>sp[j]===1)){live.add(i);q.push(i);}});for(let h=0;h<q.length;h++)for(const j of F.N4(q[h]))if(pending.has(j)&&!live.has(j)){live.add(j);q.push(j);}pending.forEach(i=>{if(!live.has(i))delete GR[i];});});Object.keys(GB).forEach(i=>{if(GR[i]==null)delete GB[i];});this.invalidate();},
 objective(t,by,mode){const list=G.front.objectives||(G.front.objectives=[]),id=Front.norm(t.name)+'_'+by;let x=list.find(q=>q.id===id);if(!x){x={id,name:t.name,lon:t.lon,lat:t.lat,pop:t.pop,by,date:G.date,mode};list.push(x);if(list.length>80)list.shift();}if(mode){x.mode=mode;x.date=G.date;}return x;},
 guard(t){
  const F=Front,key=t.lon+','+t.lat;this._guards=this._guards||{};
  if(this._guards[key])return this._guards[key];
  const m=new Uint8Array(F.own.length),target=[t.lon,t.lat],core=this.coreRadius(t);
  F.F.towns.forEach(q=>{
   if(q[3]<60000||F.km([q[1],q[2]],target)<1)return;
   const c=F.cellOf(q[1],q[2]);if(c<0)return;
   const r=q[3]>500000?11:q[3]>200000?7:4.5,kx=F.kmx(q[2]),X=c%F.W,Y=(c/F.W)|0,rx=Math.ceil(r/kx),ry=Math.ceil(r/F.kmy);
   for(let dy=-ry;dy<=ry;dy++)for(let dx=-rx;dx<=rx;dx++){
    const x=X+dx,y=Y+dy;if(x<0||y<0||x>=F.W||y>=F.H||Math.hypot(dx*kx,dy*F.kmy)>r)continue;
    const i=y*F.W+x,p=F.cellLL(i),distance=F.km(p,target);
    // A neighbouring city's outskirts must not make the named target itself
    // unreachable. Keep the neighbour's own centre and nearer urban cells.
    if(i!==c&&distance<=core&&distance<F.km(p,[q[1],q[2]]))continue;
    m[i]=1;
   }
  });
  return this._guards[key]=m;
 },
 // A city is not a cell: it has a garrison, prepared positions and a supply
 // line. A large city cannot be taken in one pulse by a broad advance.
 garrison(t){
  const pop=Math.max(0,+t.pop||0);
  const base=pop>=1e6?45:pop>=500e3?32:pop>=200e3?20:pop>=60e3?8:pop>=20e3?3:1;
  const urban=pop>=1e6?1.5:pop>=500e3?1.35:pop>=200e3?1.15:1;
  const capital=/^(?:киев|київ|харьков|одесса|днепр|львов|донецк|луганск|севастополь|запорожье)/i.test(String(t.name||''))?1.15:1;
  return {base,urban,capital,pop};
 },
 // Days of sustained pressure needed before the centre can change hands.
 // Readiness of the defender matters more than the attacker's: an unprepared
 // garrison loses a city quickly, a mobilised one holds for weeks.
 siegeNeed(t,by){
  const g=this.garrison(t),def=(typeof Operations!=='undefined'&&Operations.owner(t))||by;
  // 2.0 beta 10: a town of the prepared 2014 belt (Авдеевка, Горловка) is held
  // by its standing garrison whatever the national mobilisation curve says.
  const belt=typeof Frontage==='undefined'||!Frontage.fortified?0:Frontage.fortified(this.anchor(t),def);
  const ready=Math.max(0,Math.min(100,Math.max(Front.readiness(def),belt?70:0)));
  const warDays=Math.max(0,D.diff(START_DATE,G.date)),fort=(1+Math.min(.5,warDays/400))*(1+8*belt);
  return Math.max(1,Math.round(g.base*g.urban*g.capital*(.55+ready/100*.6)*fort));
 },
 siegePower(by,t,o={}){
  const def=(typeof Operations!=='undefined'&&Operations.owner(t))||'UKR';
  const balance=typeof Military==='undefined'?1:Military.combatBalance(by,def,t).multiplier;
  const ready=Front.readiness(by);
  const intel=typeof Intelligence==='undefined'?1:Intelligence.modifier(by,t,G.date);
  const focus=o.type==='capture'?1.35:o.type==='area'?.8:1;
  const enc=this.state(t,by,{})?.status==='encircled'?1.8:1;
  // 2.0 beta 13: a town of the player's side taken less than four weeks ago is
  // held by the grouping that took it (Frontage.fresh): Херсон, taken on 2
  // March, fell to the counter-attack on 17 March in run #5 (control-01).
  const fresh=typeof Frontage==='undefined'||!Frontage.freshAt?0:Frontage.freshAt(this.anchor(t),def);
  return Math.max(.15,balance*(.6+ready/150)*intel*focus*enc)*(1-.8*fresh);
 },
 siege(t,by,days,o={}){
  const key=Front.norm(t.name),all=G.front.siege||(G.front.siege={});
  let rec=all[key];
  if(!rec||rec.by!==by){
   // The requirement is fixed when the assault starts: reinforcements to the
   // garrison are a separate event, not a silently growing number. Difficulty
   // lives in the AI prompts, never as a hidden engine multiplier.
   rec=all[key]={by,progress:0,since:G.date,days:0,need:Math.max(1,Math.round(this.siegeNeed(t,by)))};
  }
  // 2.0 beta 18: on normal the player's assault takes a town in a week, a city
  // of 100–500 thousand in two, a bigger one in three (a game pace, not a calendar).
  if(rec.last!==G.date){let power=this.siegePower(by,t,o);if(G.diff!=='hard'&&G.player&&Front.side(G.player).has(by)){const pop=+t.pop||0,steps=pop<100e3?1:pop<500e3?2:3;power=Math.max(power,rec.need/(7*steps)*1.0001);}
   rec.progress+=(+days||7)*power;rec.last=G.date;rec.days=(rec.days||0)+(+days||7);}
  const done=rec.progress>=rec.need;
  const out={done,progress:+Math.min(rec.progress,rec.need).toFixed(1),need:rec.need,days:rec.days||0};
  if(done)delete all[key];
  return out;
 },
 siegeInfo(t){const r=(G.front.siege||{})[Front.norm(t.name)];return r?{progress:+Math.min(r.progress,r.need).toFixed(1),need:r.need,days:r.days||0,since:r.since}:null;},
 clearSiege(t){const all=G.front.siege;if(all)delete all[Front.norm(t.name)];},
 apply(t,by,size,o={}){const F=Front;F.lastReject=null;F.terr();const type=this.type(o),k=F.ti(by),side=F.side(by),en=new Set(Game.enemies(by)),c=this.anchor(t);if(c<0)return F.reject('цель вне проходимой боевой сетки');if(!en.size)return F.reject('нет противника');const owner=G.front.tags[F.own[c]];if(type==='capture'&&side.has(owner))return F.reject('Город уже под контролем');if(!side.has(owner)&&!en.has(owner))return F.reject('нейтральная территория');
  // 2.0 beta 13: a defending side of the AI stays on its own ground (Frontage.homeOnly).
  if(typeof Frontage!=='undefined'&&Frontage.homeTest&&!side.has(owner)){const home=Frontage.homeTest(by);if(home&&!home(c))return F.reject(Frontage.HOME);}const R=type==='area'?Math.max(4,Math.min(40,+o.radius_km||10)):this.radius(t,size),changed=[],grays=[];
  if(type==='contest'){const {dist,sp}=this.contactBand(by),area=this.disk(c,Math.min(R+8,18)),eligible=new Set(area.filter(i=>dist[i]<=8&&en.has(G.front.tags[F.own[i]]))),q=[],live=new Set();eligible.forEach(i=>{if(sp[i]===2||F.N4(i).some(j=>sp[j]===1)){live.add(i);q.push(i);}});for(let h=0;h<q.length;h++)for(const j of F.N4(q[h]))if(eligible.has(j)&&!live.has(j)){live.add(j);q.push(j);}if(!live.size)return F.reject('бой вне полосы соприкосновения');const GR=F.gray(),GB=G.front.gb||(G.front.gb={});live.forEach(i=>{GR[i]=(G.front.turn||0)+2;GB[i]=k;grays.push(i);});this.objective(t,by,type);this.invalidate();return {type,changed,grays,from:null};}
  // Десант у крупного города — плацдарм на берегу рядом, а не сразу центр:
  // сам город потом берут штурмом.
  if(type==='landing'){const LD=G.front.land||(G.front.land={}),coreKm=t.pop>=50000?this.coreRadius(t):0,core=new Set(coreKm?this.disk(c,coreKm):[]);let area=this.disk(c,Math.min(R,6));
   if(core.size){const ring=this.disk(c,coreKm+6).filter(i=>!core.has(i)&&F.pass(i)&&en.has(G.front.tags[F.own[i]])),shore=ring.find(i=>F.N4(i).some(j=>!F.pass(j)))??ring[0];area=shore==null?[]:this.disk(shore,5).filter(i=>!core.has(i));}
   area.forEach(i=>{if(en.has(G.front.tags[F.own[i]])){F.own[i]=k;changed.push(i);LD[i]=(G.front.turn||0)+3;delete F.gray()[i];}});this.objective(t,by,type);this.invalidate();return changed.length?{type,changed,from:null}:null;}
  return Frontage.apply(t,by,size,o,type,R);},
 expand(by,seeds,width,rec){const F=Front,side=F.side(by),en=new Set(Game.enemies(by)),cm=F.cityMask(),domain=new Set(F.dilate(seeds,width)),live=new Set(seeds),q=seeds.slice(),plan=[];for(let h=0;h<q.length;h++)for(const j of F.N4(q[h])){if(live.has(j)||!domain.has(j)||!F.pass(j))continue;const own=G.front.tags[F.own[j]];if(!side.has(own)&&(!en.has(own)||cm[j]))continue;live.add(j);q.push(j);if(en.has(own))plan.push(j);}const k=F.ti(by);plan.forEach(i=>{F.own[i]=k;delete F.gray()[i];rec.add(i);});if(plan.length)this.invalidate();},
 state(t,by,cache){const F=Front,c=this.anchor(t);if(c<0)return null;const side=F.side(by),defender=G.front.tags[F.own[c]],en=new Set(Game.enemies(by));if(side.has(defender))return {status:'captured',name:t.name,by,defender,lon:t.lon,lat:t.lat};if(!en.has(defender))return null;const r=this.coreRadius(t),area=this.disk(c,r+12),ll=F.cellLL(c);let hostile=0,near=Infinity,battles=0;area.forEach(i=>{if(side.has(G.front.tags[F.own[i]])){hostile++;near=Math.min(near,F.km(F.cellLL(i),ll));}if(G.front.gb&&G.front.tags[G.front.gb[i]]===by&&F.gray()[i])battles++;});const key=[...F.side(defender)].sort().join(',');if(!cache[key])cache[key]=this.supply(F.side(defender),defender,false);const closed=cache[key][c]!==1&&hostile>0,status=closed?'encircled':hostile&&near<=r+8?'assault':battles?'assault':'inactive';return {status,name:t.name,by,defender,lon:t.lon,lat:t.lat,supplied:cache[key][c]===1,nearestEnemyKm:Number.isFinite(near)?Math.round(near):null,siege:this.siegeInfo(t)};},
 markerTarget(m){if(!m||m.engine==='strike'||m.engine==='combat'||m.icon!=='capture'&&!/осад|штурм|окруж|кольц|отрезан|захват|взят|освобожд|бои|битв|наступ|контроль|падени|капитул|охран/i.test((m.title||'')+' '+(m.text||'')))return null;const F=Front,ci=F.cellOf(+m.lon,+m.lat);if(ci<0||F.reg[ci]<0)return null;if(/заэс|запорожск.*(?:аэс|атомн)/i.test(m.title+' '+m.text))return F.find('ЗАЭС');const title=F.norm(m.title);let best=null,bd=Infinity;for(const q of F.F.towns){if(q[3]<3000)continue;const named=q[4].split('|').some(a=>a.length>4&&title.includes(a)),d=F.km([q[1],q[2]],[+m.lon,+m.lat]);if(d>25&&!named)continue;const score=d-(named?100:0);if(score<bd){bd=score;best={name:q[0],lon:q[1],lat:q[2],pop:q[3]};}}return best;},
 // 2.0 beta 21: with G.aiMarks the map shows only the AI's markers — no
 // «Контроль / Бои на подступах / Окружение» of the engine, and the AI's own
 // battle markers stay where it put them (the siege states are still tracked).
 sync(){if(!G||!G.front)return;const cache={},notes=[],ai=!!G.aiMarks;G.marks=(G.marks||[]).filter(m=>{if(m.engine==='combat')return false;const t=this.markerTarget(m);if(ai){if(t&&Game.enemies(m.tag||G.player).length)this.objective(t,m.tag||G.player);return true;}if(!t){const ci=Front.cellOf(+m.lon,+m.lat);return !(m.icon==='capture'&&ci>=0&&Front.reg[ci]>=0);}const by=m.tag||G.player;if(Game.enemies(by).length)this.objective(t,by,'reported');notes.push(m.title);return false;});const states=[];(G.front.objectives||[]).forEach(o=>{const s=this.state(o,o.by,cache);if(!s)return;states.push(s);if(ai||s.status==='inactive'||s.status==='captured'&&(D.diff(o.date,G.date)>14||o.pop<60000&&!/encircle|contest|reported/.test(o.mode||'')))return;const title=s.status==='encircled'?'Окружение: '+s.name:s.status==='assault'?'Бои на подступах: '+s.name:'Контроль: '+s.name,text=WarReport.describe(o,s.by,s.status);G.marks.push({id:'battle_'+o.id,title,text,lat:s.lat,lon:s.lon,icon:s.status==='captured'?'capture':'war',tag:s.by,date:G.date,issue:G.issues.length+1,tie:'combat',engine:'combat',state:s.status});});G.front.sieges=states;G.front.markerCorrections=[...new Set([...(G.front.markerCorrections||[]),...notes])].slice(-60);},
 migrate(){const f=G.front;if(f.rules===5)return;f.objectives=f.objectives||[];f.arrows=(f.arrows||[]).filter(a=>Front.validArrow(a));f.axes=(f.axes||[]).filter(a=>a.c&&a.c.length&&a.c.every(i=>i>=0&&i<Front.own.length&&Front.km(Front.cellLL(a.c[0]),Front.cellLL(i))<=240));this.cleanGray();f.axes=[];f.sectors=f.sectors||[];f.rules=5;this.sync();this.invalidate();},
 // The vector coast extends beyond raster cell centres. Project ownership from
 // playable land into a three-cell display fringe, clipped to vector land by MapV.
 // This also colours blocked river cells; neither control nor pathfinding changes.
 display(){
  const F=Front,n=F.own.length,source=new Int32Array(n).fill(-1),distance=new Uint8Array(n).fill(255),q=[];
  for(let i=0;i<n;i++)if(F.pass(i)&&F.own[i]!==255){source[i]=i;distance[i]=0;q.push(i);}
  for(let h=0;h<q.length;h++){const i=q[h];if(distance[i]>=3)continue;for(const j of F.N4(i))if(distance[j]>distance[i]+1){distance[j]=distance[i]+1;source[j]=source[i];q.push(j);}}
  return source;
 },
  _animView(){
    const A=G.front&&G.front._anim; if(!A||!A.active||!A.frames||A.frames.length<2) return null;
    const F=Front, n=F.own.length;
    const a=A.frames[A.idx], b=A.frames[Math.min(A.idx+1, A.frames.length-1)];
    const t=Math.max(0,Math.min(1,A.t));
    // easing для плавности
    const k=t<0.5?2*t*t:1-Math.pow(-2*t+2,2)/2;
    // интерполируем по клеткам: клетки, сменившие владельца, появляются постепенно
    // через порог по k — половина клеток появляется раньше, половина позже (по хешу координаты)
    const cur=new Uint8Array(n).fill(255);
    const atags=A.frames[A.frames.length-1].tags;
    // восстанавливаем массивы own из снапшотов
    const ownA=new Uint8Array(n), ownB=new Uint8Array(n);
    for(let i=0;i<n;i++){ const ca=a.c.charCodeAt(i), cb=b.c.charCodeAt(i); ownA[i]=ca===32?255:ca-48; ownB[i]=cb===32?255:cb-48; }
    // базовая интерполяция: если владелец не менялся — сразу он; если менялся — по порогу
    for(let i=0;i<n;i++){
      const va=ownA[i], vb=ownB[i];
      if(va===vb) cur[i]=va;
      else if(vb===255) cur[i]=k>0.85?255:va;
      else if(va===255) cur[i]=k>0.15?vb:255;
      else {
        // смена владельца — порог зависит от позиции (создаёт «волну» фронта)
        const x=i%F.W, y=(i/F.W)|0;
        const h=((x*73856093 ^ y*19349663)>>>0)%100/100;
        cur[i]=k> (0.35+h*0.30) ? vb : va;
      }
    }
    // штриховка и стрелки тоже интерполируются
    const recA=new Set(a.rec||[]), recB=new Set(b.rec||[]);
    const rec=new Set();
    // все клетки которые были изменены к моменту b — постепенно появляются
    for(const v of recB){ if(k>0.25) rec.add(v); else if(recA.has(v)) rec.add(v); }
    for(const v of recA) rec.add(v);
    const arrows=k>0.5? (b.arrows||[]) : (a.arrows||[]);
    // собираем view как обычно, но на основе cur
    const labels=new Uint16Array(n).fill(65535),flags=new Uint8Array(n*4),runs=[],edges=[],GR=F.gray();
    const source=(()=>{ const src=new Int32Array(n).fill(-1),dist=new Uint8Array(n).fill(255),q=[]; for(let i=0;i<n;i++) if(F.pass(i)&&cur[i]!==255){src[i]=i;dist[i]=0;q.push(i);} for(let h=0;h<q.length;h++){const i=q[h]; if(dist[i]>=3) continue; for(const j of F.N4(i)) if(dist[j]>dist[i]+1){dist[j]=dist[i]+1;src[j]=src[i];q.push(j);} } return src; })();
    for(let i=0;i<n;i++) if(source[i]>=0){ const j=source[i]; const lab=GR[j]?65534:cur[j]; labels[i]=lab; }
    const boundary=(i,j)=>{ if(labels[i]===65535||labels[j]===65535||labels[i]===labels[j]) return false; if(labels[i]===65534||labels[j]===65534) return true; return atags[labels[i]]!=null&&atags[labels[j]]!=null&&Game.enemies(atags[labels[i]]).includes(atags[labels[j]]); };
    for(let y=0;y<F.H;y++){ let x=0; while(x<F.W){ const i=y*F.W+x,label=labels[i],a2=x++; while(x<F.W&&labels[y*F.W+x]===label) x++; if(label!==65535) runs.push({y,x0:a2,x1:x,label}); } for(let x=0;x<F.W;x++){ const i=y*F.W+x; if(x+1<F.W&&boundary(i,i+1)){ edges.push([x+1,y,x+1,y+1]); flags[i*4+2]|=2; flags[(i+1)*4+2]|=1; } if(y+1<F.H&&boundary(i,i+F.W)){ edges.push([x,y+1,x+1,y+1]); flags[i*4+2]|=8; flags[(i+F.W)*4+2]|=4; } } }
    return {rev:this.revision+'_anim_'+A.idx+'_'+k.toFixed(2),labels,source,flags,runs,edges,tags:atags.slice(), rec, arrows, anim:true, k};
  },
  view(){const F=Front,fr=G.front;
    const av=this._animView(); if(av) return av;
    if(this._view&&this._view.rev===this.revision)return this._view;const n=F.own.length,labels=new Uint16Array(n).fill(65535),flags=new Uint8Array(n*4),runs=[],edges=[],recent=new Set(fr.rec||[]),GR=F.gray(),tg=fr.tags,source=this.display();for(let i=0;i<n;i++)if(source[i]>=0){const j=source[i];labels[i]=GR[j]?65534:F.own[j];flags[i*4]=GR[j]?255:0;flags[i*4+1]=recent.has(i)?255:0;flags[i*4+3]=255;}const boundary=(i,j)=>{if(labels[i]===65535||labels[j]===65535||labels[i]===labels[j])return false;if(labels[i]===65534||labels[j]===65534)return true;return Game.enemies(tg[labels[i]]).includes(tg[labels[j]]);};for(let y=0;y<F.H;y++){let x=0;while(x<F.W){const i=y*F.W+x,label=labels[i],a=x++;while(x<F.W&&labels[y*F.W+x]===label)x++;if(label!==65535)runs.push({y,x0:a,x1:x,label});}for(let x=0;x<F.W;x++){const i=y*F.W+x;if(x+1<F.W&&boundary(i,i+1)){edges.push([x+1,y,x+1,y+1]);flags[i*4+2]|=2;flags[(i+1)*4+2]|=1;}if(y+1<F.H&&boundary(i,i+F.W)){edges.push([x,y+1,x+1,y+1]);flags[i*4+2]|=8;flags[(i+F.W)*4+2]|=4;}}}return this._view={rev:this.revision,labels,source,flags,runs,edges,tags:tg.slice()};},
  mesh(){const v=this.view();if(v.anim){
      // для анимированного кадра — строим mesh без кеша (каждый кадр разный)
      const F=Front,g=FrontSurface.graph(v.labels,F.W,F.H),xy=(x,y)=>MapV.proj(F.F.lon0+x*F.F.dx,F.F.lat0+y*F.F.dy),enemy=(a,b)=>a!==65535&&b!==65535&&(a===65534||b===65534||Game.enemies(v.tags[a]).includes(v.tags[b])),p=FrontSurface.paths(g,xy,enemy),rec=new Path2D();
      const recSet=v.rec||new Set();
      recSet.forEach(i=>{ if(v.labels[i]===65535) return; const x=i%F.W,y=Math.floor(i/F.W),A=xy(x,y),B=xy(x+1,y+1); rec.rect(A[0],B[1],B[0]-A[0],A[1]-B[1]); });
      return {rev:v.rev,layers:[...p.layers].filter(([l])=>l!==65534).map(([l,path])=>({tag:v.tags[l],path})),gray:p.layers.get(65534),rec:recSet.size?rec:null,edges:p.edges,graph:g,shared:true, anim:true, arrows:v.arrows, k:v.k};
    }
    if(this._mesh&&this._mesh.rev===v.rev)return this._mesh;return this._mesh=FrontSurface.mesh(v);}
};
