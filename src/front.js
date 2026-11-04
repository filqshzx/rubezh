// ===== Фронт: сетка контроля (~5 км), захваты населённых пунктов, контуры для карты =====
const Front={
  F:null,
  norm(s){ return String(s||'').toLowerCase().replace(/\u0301/g,'').replace(/ё/g,'е').replace(/[іїй]/g,'и').replace(/є/g,'е').replace(/ґ/g,'г').replace(/ы/g,'и').replace(/э/g,'е').replace(/[ьъ'’ʼ`\-\s.]/g,''); },
  // пункты, которых нет в GeoNames с населением (зона отчуждения, аэродромы)
  EXTRA_TOWNS:[['ЗАЭС',34.585,47.511,0,'заэс|запорожскаяаэс|запорожскаяатомнаяэлектростанция|запорізькааес'],['Чернобыль',30.222,51.274,500,'чернобиль|чорнобиль'],['Припять',30.057,51.405,0,'припять|прип\'ять'],['Аэропорт Антонов',30.191,50.604,0,'аэропортантонов|антонов|гостомельскийаэропорт'],['Чонгар',34.48,46.0,1000,'чонгар'],['Армянск',33.69,46.106,21000,'армянск|армянськ'],['Перекоп',33.70,46.155,0,'перекоп']],
  // 2.0 beta 19: names shown in the paper are Russian, as in 2022. «Південне»
  // came into a headline, «Самар» is the 2024 name of Новомосковск. The old
  // name stays an alias, so orders and saves that use it still find the town.
  RENAME:{'Самар':'Новомосковск','Звягель':'Новоград-Волынский','Багачево':'Ватутино','Ківшарівка':'Ковшаровка','Чорнобаївка':'Чернобаевка','Білки':'Белки','Біле':'Белое','Ріпки':'Репки','Мілове':'Меловое','Пісківка':'Песковка','Розкішне':'Роскошное','Новий Світ':'Новый Свет','Пасічна':'Пасечная','Сваричів':'Сваричев','Кегичівка':'Кегичевка','Пнів':'Пнев','Якимівка':'Акимовка','Ханжонківський район':'Ханженковский район','Війтівка':'Войтовка','Черніїв':'Черниев','Козачі Лагері':'Казачьи Лагеря','Сімейкине':'Семейкино','Авдіївське':'Авдеевское','Мізоч':'Мизоч','Нове Місто':'Новое Место','Belaya Tserkov’':'Белая Церковь (село)','Hresivs’kyy':'Гресовский','Dzerzhyns’ke':'Дзержинское','Курахівка':'Кураховка','Бірюкове':'Бирюково'},
  ADJ:{'Нова':'Новая','Новий':'Новый','Нове':'Новое','Нові':'Новые','Мала':'Малая','Малий':'Малый','Мале':'Малое','Малі':'Малые','Велика':'Великая','Великий':'Великий','Велике':'Великое','Великі':'Великие','Старі':'Старые','Стара':'Старая','Старий':'Старый','Старе':'Старое','Верхня':'Верхняя','Нижня':'Нижняя','Червона':'Красная','Червоний':'Красный','Біла':'Белая','Білі':'Белые','Чорна':'Черная','Поляна':'Поляна'},
  LAT:[['’ye','ье'],['’ya','ья'],['’yu','ью'],['’o','ё'],['’i','ьи'],['iya','ия'],['shch','щ'],['kh','х'],['ts','ц'],['zh','ж'],['sh','ш'],['ch','ч'],['ya','я'],['yu','ю'],['yo','ё'],['ye','ье'],['iy','ий'],['yy','ый'],['a','а'],['b','б'],['v','в'],['g','г'],['h','г'],['d','д'],['e','е'],['z','з'],['i','и'],['y','ы'],['k','к'],['l','л'],['m','м'],['n','н'],['o','о'],['p','п'],['r','р'],['s','с'],['t','т'],['u','у'],['f','ф'],['’','ь'],["'",'ь']],
  ruName(name){const s0=String(name||'');if(this.RENAME[s0])return this.RENAME[s0];
   if(/[a-z]/i.test(s0)&&!/[а-яё]/i.test(s0)){let out='',s=s0.toLowerCase(),k=0;const up=new Set();s0.split('').forEach((c,j)=>{if(c!==c.toLowerCase())up.add(j);});
    const words=[];for(const w of s.split(/(\s+|-)/)){let r='',i=0;while(i<w.length){const p=this.LAT.find(([a])=>w.startsWith(a,i));if(p){r+=(i===0&&p[0]==='ye'?'е':p[1]);i+=p[0].length;}else{r+=w[i];i++;}}
     r=r.replace(/ыье$/,'ье').replace(/ыы$/,'ый').replace(/ивське$/,'овское').replace(/ське$/,'ское').replace(/цьке$/,'цкое').replace(/ьке$/,'кое').replace(/ивка$/,'овка');words.push(r);}
    out=words.map(w=>w&&!/^\s+$|^-$/.test(w)?w[0].toUpperCase()+w.slice(1):w).join('');return out;}
   // 2.0 beta 20: «Саперна Слобидка» came half-transliterated, with no Ukrainian letter.
   if(/Слобидк/.test(s0)&&!/[іїєґІЇЄҐ’]/.test(s0))return s0.replace(/Слобидк/g,'Слободк').replace(/(\p{L}+[^а])на(?=\s+Слободк)/u,'$1ная');
   if(!/[іїєґІЇЄҐ’]/.test(s0))return s0;
   return s0.split(/(\s+|-)/).map(w=>{if(this.ADJ[w])return this.ADJ[w];if(/^\s+$|^-$/.test(w)||!w)return w;let s=w;
    s=s.replace(/^Слобідк/,'Слободк').replace(/^Під/,'Под').replace(/^Біл/,'Бел').replace(/^Дніпр/,'Днепр').replace(/^Чорн/,'Черн');
    s=s.replace(/ський$/,'ский').replace(/цький$/,'цкий').replace(/ївське$/,'евское').replace(/івське$/,'овское').replace(/ське$/,'ское').replace(/цьке$/,'цкое').replace(/івська$/,'овская').replace(/ська$/,'ская').replace(/цька$/,'цкая');
    s=s.replace(/іївка$/,'еевка').replace(/ївка$/,'евка').replace(/івка$/,'овка').replace(/івці$/,'овцы').replace(/ів$/,'ов').replace(/їв$/,'ев');
    s=s.replace(/(ин|ев|єв|ов)е$/,(m,a)=>a==='ов'?'ово':a.replace('є','е')+'о');
    s=s.replace(/іння$/,'ение').replace(/ілля$/,'олье').replace(/іччя$/,'ечье').replace(/([нвлш])е$/,'$1ое').replace(/на$/,'ная').replace(/([^и])ці$/,'$1цы').replace(/лля$/,'лье').replace(/ння$/,'ние');
    s=s.replace(/ий$/,'ый').replace(/([кгхжшчщц])ый$/,'$1ий');
    s=s.replace(/’ї/g,'ьи').replace(/’/g,'ь').replace(/ї/g,'и').replace(/і/g,'и').replace(/І/g,'И').replace(/є/g,'е').replace(/Є/g,'Е').replace(/ґ/g,'г').replace(/Ґ/g,'Г').replace(/ьо/g,'ё').replace(/э/g,'е');
    return s;}).join('');},
  init(){ const F=this.F=window.FRONT; if(!F.accentsStripped){F.accentsStripped=true;for(const q of F.towns){q[0]=String(q[0]).replace(/\u0301/g,'');if(typeof q[4]==='string')q[4]=q[4].replace(/\u0301/g,'');}}
    if(!F.russified){F.russified=true;for(const q of F.towns){const old=String(q[0]);if(old==='Багачево'&&q[3]!==15763)continue;const ru=this.ruName(old);if(ru===old)continue;q[0]=ru;const al=String(q[4]||'').split('|').filter(Boolean);for(const a of [old,ru.replace(/\s*\(.*\)$/,'')].map(x=>this.norm(x)))if(!al.includes(a))al.push(a);q[4]=al.join('|');}} this.EXTRA_TOWNS.forEach(t=>{ if(!F.towns.some(q=>q[0]===t[0])) F.towns.push([t[0],t[1],t[2],t[3],[t[0],...t[4].split('|')].map(a=>this.norm(a)).join('|')]); }); this.W=F.W; this.H=F.H; const n=F.W*F.H; this.reg=new Int16Array(n).fill(-1);
    for(let i=0;i<n;i++){ const ch=F.grid.charCodeAt(i); if(ch!==32) this.reg[i]=ch-48; }
    this.ridx={}; F.regs.forEach((id,j)=>this.ridx[id]=j);
    this.base=F.regs.map(id=>Game.regById[id]?Game.regById[id].c:'UKR');
    this.regCells=F.regs.map(()=>[]); for(let i=0;i<n;i++) if(this.reg[i]>=0) this.regCells[this.reg[i]].push(i);
    this.idx=new Map(); const add=(a,k)=>{ let l=this.idx.get(a); if(!l) this.idx.set(a,l=[]); if(!l.includes(k)) l.push(k); };
    // украинские окончания → русские (Макарів→Макаров, Бородянка, Олександрівка→Александровка и т.п.)
    const vars=a=>{ const o=[a]; if(/ив$/.test(a)) o.push(a.replace(/ив$/,'ов'),a.replace(/ив$/,'ев')); if(/ивка$/.test(a)) o.push(a.replace(/ивка$/,'овка'),a.replace(/ивка$/,'евка')); if(/ине$/.test(a)) o.push(a.replace(/ине$/,'ино')); if(/ске$/.test(a)) o.push(a.replace(/ске$/,'ское')); if(/цке$/.test(a)) o.push(a.replace(/цке$/,'цкое')); if(/^олекс/.test(a)) o.push(...o.map(x=>x.replace(/^олекс/,'алекс'))); if(/^нова/.test(a)) o.push(a.replace(/^нова/,'новая')); return o; };
    F.towns.forEach((t,k)=>t[4].split('|').forEach(a=>{ if(a) vars(a).forEach(v=>add(v,k)); }));
    const kmy=F.dy*111; this.kmy=kmy; },
  has(id){ if(!this.F) this.init(); return this.ridx[id]!=null; },
  kmx(lat){ return this.F.dx*111*Math.cos(lat*Math.PI/180); },
  cellOf(lon,lat){ const x=Math.floor((lon-this.F.lon0)/this.F.dx), y=Math.floor((lat-this.F.lat0)/this.F.dy); if(x<0||y<0||x>=this.W||y>=this.H) return -1; return y*this.W+x; },
  cellLL(i){ const x=i%this.W,y=(i/this.W)|0; return [this.F.lon0+(x+0.5)*this.F.dx,this.F.lat0+(y+0.5)*this.F.dy]; },
   ensure(){ if(!this.F) this.init(); if(!G) return false; if(this._g===G&&this.own) return true; this._g=G; const n=this.W*this.H; this.own=new Uint8Array(n).fill(255);
    if(!G.front||!G.front.c||G.front.c.length!==n){ G.front={tags:[],c:'',rec:[],arrows:[],caps:[]}; for(let i=0;i<n;i++){ const r=this.reg[i]; if(r>=0) this.own[i]=this.ti(Game.owner(this.F.regs[r])); } this.save(); }
    else { const s=G.front.c; for(let i=0;i<n;i++){ const ch=s.charCodeAt(i); if(ch!==32) this.own[i]=ch-48; } }
    this.terr(); this.sanitize(); this.dirty=true;
    // Animation is presentation state. Loading a save must immediately show
    // committed control, rather than waiting for a timer from a different game.
    if(!this._preview&&this._animState!==G.front._anim){this.stopAnim();}
    return true; },
  ti(tag){ let k=G.front.tags.indexOf(tag); if(k<0){ G.front.tags.push(tag); k=G.front.tags.length-1; } return k; },
  save(){ const a=new Array(this.own.length); for(let i=0;i<a.length;i++) a[i]=this.own[i]===255?' ':String.fromCharCode(48+this.own[i]); G.front.c=a.join(''); this.dirty=true; Combat.invalidate(); },
  side(tag){ const s=new Set([tag]); G.wars.forEach(w=>{ if(w.a.includes(tag)) w.a.forEach(t=>s.add(t)); if(w.b.includes(tag)) w.b.forEach(t=>s.add(t)); }); return s; },
  // поиск населённого пункта по названию (+ регион/координаты для разрешения тёзок)
  find(place,region,lat,lon){
    const raw=String(place||'').trim(); const T=this.F.towns; lat=+lat; lon=+lon; const hasLL=isFinite(lat)&&isFinite(lon)&&lat>40&&lat<60&&lon>18&&lon<45;
    const strip=v=>v.replace(/^(г\.|с\.|пгт\.?|пос\.|смт\.?|село|город|посёлок|поселок|станция|аэропорт|аэродром|район|окрестности|под|у|н\.п\.)\s+/i,'').trim();
    const vars=[raw,raw.replace(/\(.*?\)/g,''),(raw.match(/\((.*?)\)/)||[])[1]||''].map(strip).filter(Boolean);
    let c=[]; for(const v of vars){ const k=this.norm(v); if(this.idx.has(k)){ c=this.idx.get(k); break; } }
    if(!c.length) for(const v of vars){ for(const w of v.split(/[\s,]+/)){ const k=this.norm(w); if(k.length>3&&this.idx.has(k)){ c=this.idx.get(k); break; } } if(c.length) break; }
    if(c.length){ let best=null,bs=-1e18; c.forEach(k=>{ const t=T[k]; let s=Math.log10(t[3]+10); if(region){ const ci=this.cellOf(t[1],t[2]); if(ci>=0&&this.F.regs[this.reg[ci]]===region) s+=10; } if(hasLL) s-=Math.hypot(t[1]-lon,(t[2]-lat)*1.5)*8; else s-=this.nearFront(t)*0; if(s>bs){bs=s;best=t;} });
      if(hasLL&&Math.hypot(best[1]-lon,best[2]-lat)>1.2) return {name:raw,lon,lat,pop:3000};
      return {name:/[іїєґ]/i.test(best[0])&&vars[0]&&!/[іїєґ]/i.test(vars[0])?vars[0].replace(/^./,ch=>ch.toUpperCase()):best[0],lon:best[1],lat:best[2],pop:best[3]}; }
    return hasLL?{name:raw,lon,lat,pop:3000}:null; },
  nearFront(){ return 0; },
  // ---- местность ----
  terr(){ if(this.T) return; const n=this.W*this.H, TR=window.TERR; this.T=new Uint8Array(n); this.OC=new Uint8Array(n).fill(255); this.ocs=TR?TR.ocs:[];
    for(let i=0;i<n;i++){ this.T[i]=TR?TR.t.charCodeAt(i)-48:0; const c=TR?TR.oc.charCodeAt(i):32; if(c!==32) this.OC[i]=c-48; }
    // клетки сетки у границы с соседними странами (для ударов «с территории Беларуси» и т.п.)
    this.border={}; const W=this.W,H=this.H; for(let i=0;i<n;i++){ if(this.reg[i]<0) continue; const x=i%W,y=(i/W)|0; for(let dy=-1;dy<=1;dy++) for(let dx=-1;dx<=1;dx++){ const X=x+dx,Y=y+dy; if(X<0||Y<0||X>=W||Y>=H) continue; const o=this.OC[Y*W+X]; if(o!==255){ const tg=this.ocs[o]; (this.border[tg]=this.border[tg]||new Set()).add(i); } } } },
  LIM:320,
  km(a,b){ const la=(a[1]+b[1])*Math.PI/360; return Math.hypot((a[0]-b[0])*111*Math.cos(la),(a[1]-b[1])*111); },
  pathKm(path){ let d=0; for(let j=1;j<path.length;j++) d+=this.km(this.cellLL(path[j-1]),this.cellLL(path[j])); return d; },
  advanceKm(by,days,operation={}){
    // Реалистичный темп продвижения на основе фазы войны и готовности армии.
    let km=0; const date=G.date,foe=Game.enemies(by)[0];
    const tempo=String(operation.operation||operation.tempo||'routine').toLowerCase();
    // A breakthrough is a short burst after concentration and a weak point,
    // not a permanent speed bonus. Repeated fortnight plans must return to
    // ordinary positional movement instead of turning into an endless sprint.
    const surgeDays=tempo==='counteroffensive'?Math.min(days,7):tempo==='breakthrough'?Math.min(days,5):0;
    for(let day=0;day<days;day++){
      const stepDate=D.add(date,day-days),daysSinceStart=Math.max(0,D.diff('2022-02-24',stepDate));
      const own=this.readiness(by,stepDate),defender=foe?this.readiness(foe,stepDate):70;
      // Attacker tempo is set by the defender's mobilisation, softened by the
      // attacker's own readiness. Symmetric for both sides.
      const r=Math.round(defender*.75+(100-own)*.25);
      let dailyKm=5;
      if(daysSinceStart<=30){
        // Readiness is a gradual modifier, not a cliff: the previous 55%
        // threshold cut opening movement by more than half overnight and left
        // the March front visually frozen. Keep room for rapid local advances
        // during the opening month while preserving the defender advantage.
        dailyKm=Math.max(7,30-(r-12)*0.28);
      } else if(daysSinceStart<=195) dailyKm=r<45?9:r<75?4:2;
      else dailyKm=r<45?4:r<75?1.5:0.8;
      // Normal is a playable operational pace for both sides, not a calendar
      // lock at sub-cell movement. Cities, terrain and supply still constrain it.
      // 2.0 beta 18 (party 1): «из Бахмача на Бобровицу» crawled 35 km over two
      // turns. On normal the player's side keeps a game pace: a town a turn.
      if(daysSinceStart>30&&G.diff!=='hard')dailyKm=Math.max(G.player&&this.side(G.player).has(by)?6:3.5,dailyKm);
      const surge=day<surgeDays;
      // Later-war attacks can exploit a breached, under-prepared sector for a
      // few days. Technology and logistics still scale this in Frontage.apply.
      km+=dailyKm*(surge?(tempo==='counteroffensive'?4:3):1);
    }
    // Fuel and rail are physical constraints, not text: a side with empty
    // depots and broken junctions moves slower whatever its orders say.
    if(typeof Infra!=='undefined')km*=Infra.supplyFactor(by);
    return km;
  },
  reject(reason){ this.lastReject=reason; return null; },
  // 2.0 beta 18 (party 1, normal): the counter-attack at Каланчак cut the Dnieper
  // group, «Продвижение: Бортничи» swept the suburbs of Kyiv. On normal the enemy
  // bites, it does not break through: no encirclement and no surge, a narrow
  // sector, a target near the line, at most two attacks a week, and a city of
  // the player's side only a turn after the paper warned of the threat.
  gentle(by){ return G.diff!=='hard'&&!!by&&!!G.player&&!this.side(G.player).has(by)&&Game.enemies(by).some(x=>this.side(G.player).has(x)); },
  CITY:20000,
  threats(){ return G.front.threats||(G.front.threats={}); },
  warned(t){ const w=this.threats()[this.norm(t.name)]; return !!w&&w.turn<(G.turn||0); },
  enemyGate(f,t,by,date){
    if(f.type==='encircle') return 'на обычной сложности противник не окружает';
    if(f.type==='landing') return 'на обычной сложности противник не высаживает десантов';
    if(['breakthrough','counteroffensive'].includes(String(f.operation||f.tempo||'').toLowerCase())){ f.operation='routine'; delete f.tempo; }
    f.width_km=16;
    const c=Combat.anchor(t); if(c<0) return null;
    const turn=G.front.turn||0,used=this._gentle||(this._gentle={turn,n:0}); if(used.turn!==turn){ used.turn=turn; used.n=0; }
    if(used.n>=2) return 'на обычной сложности противник наступает не больше чем на двух участках за неделю';
    if(!this._gentleBand||this._gentleBand.turn!==turn||this._gentleBand.by!==by) this._gentleBand={turn,by,b:Combat.contactBand(by,18)};
    if(!(this._gentleBand.b.dist[c]<=15)) return 'на обычной сложности противник не наступает в глубину';
    if((t.pop||0)>=this.CITY&&!this.warned(t)){ const k=this.norm(t.name),list=this.threats(); if(!list[k]&&(this._warnings||[]).length<2){ list[k]={name:t.name,by,turn:G.turn||0,date}; (this._warnings||(this._warnings=[])).push({name:t.name,by,date,pop:t.pop||0}); } return 'город под угрозой: удар возможен со следующего хода'; }
    used.n++; return null;
  },
  // Cities of the player's side the enemy may not sweep on normal: only a
  // warned city can be attacked, and only by an operation aimed at it.
  shield(by){ if(!this.gentle(by)) return null; const turn=G.front.turn||0,key=turn+'|'+by+'|'+Object.keys(this.threats()).join(',');
    if(this._shield?.key===key) return this._shield.m;
    const side=this.side(G.player),n=this.W,H=this.H,m=new Uint8Array(n*H),ky=this.kmy;
    this.F.towns.forEach(t=>{ if(t[3]<this.CITY) return; const c=Combat.anchor({lon:t[1],lat:t[2]}); if(c<0||!side.has(G.front.tags[this.own[c]])||this.warned({name:t[0]})) return; const r=t[3]>500000?11:t[3]>200000?7:t[3]>=60000?4.5:3; const kx=this.kmx(t[2]); const X=c%n,Y=(c/n)|0, rx=Math.ceil(r/kx), ry=Math.ceil(r/ky);
      for(let dy=-ry;dy<=ry;dy++) for(let dx=-rx;dx<=rx;dx++){ const x=X+dx,y=Y+dy; if(x<0||y<0||x>=n||y>=H) continue; if(Math.hypot(dx*kx,dy*ky)<=r) m[y*n+x]=1; } });
    this._shield={key,m}; return m; },
  validArrow(a){ if(!a||!a.a||!a.b) return false; const pts=a.pts||[a.a,a.b]; if(!pts.every(p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite))) return false;
    let d=0; for(let j=1;j<pts.length;j++) d+=this.km(pts[j-1],pts[j]); return d<=(a.maxKm||240)+15; },
  sanitize(){ Combat.migrate(); },
  cleanGray(){ Combat.cleanGray(); },
  fourPath(path,allowed){ const out=[]; for(let j=0;j<path.length;j++){ const i=path[j]; out.push(i); const nx=path[j+1]; if(nx==null) continue;
    const dx=nx%this.W-i%this.W,dy=((nx/this.W)|0)-((i/this.W)|0); if(dx&&dy){ const a=i+dx,b=i+dy*this.W; if(this.pass(a)&&(!allowed||allowed(a))) out.push(a); else if(this.pass(b)&&(!allowed||allowed(b))) out.push(b); } } return out; },
  pass(i){ const t=this.T[i]; return this.reg[i]>=0&&t!==4&&t!==6; },
  stepCost(i){ const t=this.T[i]; return t===1?1:t===5?1.3:t===2?4:t===3?14:t===0?2.6:1e9; },
  supplied(side,by,c4){ return Combat.supply(side,by,!c4); },
  // Дейкстра до разрешённого источника с ограничением физической длины пути
  routeTo(starts,sup,pen,avoid,lim,opt){ opt=opt||{}; const W=this.W,H=this.H,n=W*H; const g=new Float64Array(n).fill(Infinity), dist=new Float64Array(n).fill(Infinity), prev=new Int32Array(n).fill(-1);
    let hi=new Int32Array(4096), hv=new Float64Array(4096), hn=0;
    const push=(i,v)=>{ if(hn>=hi.length){ const a=new Int32Array(hi.length*2); a.set(hi); hi=a; const b=new Float64Array(hv.length*2); b.set(hv); hv=b; } let k=hn++; while(k>0){ const pk=(k-1)>>1; if(hv[pk]<=v) break; hi[k]=hi[pk]; hv[k]=hv[pk]; k=pk; } hi[k]=i; hv[k]=v; };
    const pop=()=>{ const top=hi[0]; const li=hi[--hn], lv=hv[hn]; let k=0; for(;;){ const l=2*k+1; if(l>=hn) break; let m=l; if(l+1<hn&&hv[l+1]<hv[l]) m=l+1; if(hv[m]>=lv) break; hi[k]=hi[m]; hv[k]=hv[m]; k=m; } hi[k]=li; hv[k]=lv; return top; };
    starts.forEach(i=>{ if(i>=0&&i<n&&this.pass(i)&&(!opt.allowed||opt.allowed(i))){ g[i]=0; dist[i]=0; push(i,0); } }); let best=-1,bt=Infinity; const LIM=lim||320;
    while(hn){ const v0=hv[0]; const i=pop(); const v=g[i]; if(v0>v) continue; if(v>=bt||v>LIM) break;
      if(sup[i]){ const t=v+pen(i); if(t<bt){ bt=t; best=i; } if(sup[i]===1) continue; }
      const x=i%W,y=(i/W)|0; for(let dy=-1;dy<=1;dy++) for(let dx=-1;dx<=1;dx++){ if(!dx&&!dy||opt.cardinal&&dx&&dy) continue; const X=x+dx,Y=y+dy; if(X<0||Y<0||X>=W||Y>=H) continue; const j=Y*W+X;
        if(!this.pass(j)||(opt.allowed&&!opt.allowed(j))) continue; if(dx&&dy){ const a=y*W+X,b=Y*W+x; if((!this.pass(a)||opt.allowed&&!opt.allowed(a))&&(!this.pass(b)||opt.allowed&&!opt.allowed(b))) continue; }
        const nd=dist[i]+this.km(this.cellLL(i),this.cellLL(j)); if(opt.maxKm&&nd>opt.maxKm) continue;
        const c=((opt.costSup||sup)[j]===1?0.3:this.stepCost(j)+(avoid?avoid(j):0))*(dx&&dy?1.414:1); const nv=v+c; if(nv<g[j]){ g[j]=nv; dist[j]=nd; prev[j]=i; push(j,nv); } } }
    if(best<0||opt.maxKm&&dist[best]>opt.maxKm) return null; const path=[]; for(let i=best;i>=0;i=prev[i]) path.push(i); return path; },  // path: от тыла к цели
  // «круг» по суше: клетки в радиусе r км, связанные с центром без пересечения больших рек/моря
  landDisk(c0,r,inner){ const W=this.W,H=this.H; const [lo,la]=this.cellLL(c0); const kx=this.kmx(la),ky=this.kmy; const x0=c0%W,y0=(c0/W)|0; const out=[], seen=new Set([c0]), q=[c0];
    while(q.length){ const i=q.pop(); const x=i%W,y=(i/W)|0; const d=Math.hypot((x-x0)*kx,(y-y0)*ky); if(!inner||d>=inner) out.push(i);
      for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){ const X=x+dx,Y=y+dy; if(X<0||Y<0||X>=W||Y>=H) continue; const j=Y*W+X; if(seen.has(j)||!this.pass(j)) continue; if(Math.hypot((X-x0)*kx,(Y-y0)*ky)>r) continue; seen.add(j); q.push(j); } }
    return out; },
  // расширение набора клеток по суше на w км (широкий фронт / толщина ленты)
  dilate(cells,w){ if(w<=0) return cells; const W=this.W; const ky=this.kmy, kx=this.kmx(48.5); const org=new Map(), q=[]; cells.forEach(i=>{ org.set(i,i); q.push(i); });
    for(let h=0;h<q.length;h++){ const i=q[h], o=org.get(i), x=i%W,y=(i/W)|0, ox=o%W,oy=(o/W)|0;
      for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){ const X=x+dx,Y=y+dy; if(X<0||Y<0||X>=W||Y>=this.H) continue; const j=Y*W+X; if(org.has(j)||!this.pass(j)) continue; if(Math.hypot((X-ox)*kx,(Y-oy)*ky)>w) continue; org.set(j,o); q.push(j); } }
    return [...org.keys()]; },
  gray(){ const g=G.front.gray||(G.front.gray={}); return g; },
  capture(t,by,size,o){ return Combat.apply(t,by,size,o); },
  wholeRegion(id,o){ const j=this.ridx[id]; if(j==null) return []; const k=this.ti(o); const ch=[]; this.regCells[j].forEach(i=>{ if(this.own[i]!==k){ this.own[i]=k; ch.push(i); } }); return ch; },
  shares(id){ const j=this.ridx[id]; if(j==null||!this.ensure()) return []; const cs=this.regCells[j], cnt={}; cs.forEach(i=>{ const o=this.own[i]; cnt[o]=(cnt[o]||0)+1; }); return Object.keys(cnt).map(o=>({tag:G.front.tags[o],p:cnt[o]/cs.length})).sort((a,b)=>b.p-a.p); },
  // владелец региона = у кого больше половины клеток
  recompute(){ const out=[]; this.F.regs.forEach(id=>{ const sh=this.shares(id); if(!sh.length) return; const top=sh[0], prev=Game.owner(id); if(top.tag&&top.tag!==prev&&top.p>0.5){ if(top.tag===Game.regById[id].c) delete G.own[id]; else G.own[id]=top.tag; out.push({id,from:prev,to:top.tag}); } }); return out; },
  // ---- фаза войны: готовность ВСУ (эффект внезапности первых недель) ----
  war(){ return (G.wars||[]).find(w=>(w.a.includes('RUS')&&w.b.includes('UKR'))||(w.b.includes('RUS')&&w.a.includes('UKR'))); },
  ready(date){ return this.readiness('UKR',date); },
  // Readiness of a side itself: mobilisation, deployment and exhaustion.
  // Ukraine follows the surprise curve; Russia starts high and grows slowly.
  readiness(tag,date=G.date){
    tag=Game.tag(tag)||tag; date=date||G.date;
    const w=this.war(); if(!w) return 100;
    const days=Math.max(0,D.diff(w.start,date));
    if(tag!=='RUS'&&tag!=='UKR')return 70;
    if(tag!=='RUS'){
      if(G.ready0!=null) return Math.round(Math.max(0,Math.min(100,G.ready0)));
      const surprise=w.start===START_DATE;
      const v=surprise?(days<5?12+days*2:days<40?22+(days-5)*1.6:78+(days-40)*0.8):Math.min(100,70+days*1.2);
      return Math.round(Math.min(100,v));
    }
    const fatigue=typeof Strategy==='undefined'?0:(Strategy.ensure().fatigue?.[tag]||0);
    const pace=G.diff==='hard'?0.6:1;
    return Math.round(Math.max(25,Math.min(100,86+days*0.05*pace-fatigue*0.4)));
  },
  phaseText(){ const w=this.war(); if(!w) return ''; const r=this.ready(),days=D.diff(w.start,G.date),foe=Game.enemies(G.player)[0];
    let t=`ФАЗА ВОЙНЫ: день ${days+1}, готовность ВСУ ${r}% (растёт со временем: мобилизация, развёртывание резервов, поставки оружия)${foe?`, готовность ${foe} ${this.readiness(foe)}%`:''}.`;
    if(r<45) t+=` Сейчас действует эффект внезапности: ВСУ не развернуты, оборона очаговая. Колонны идут 30-60 км в сутки вдоль трасс; небольшие и средние города без крупного гарнизона (Херсон, Мелитополь, Бердянск, Энергодар, Новая Каховка, Геническ, Конотоп, Купянск, Тростянец, Иванков и т.п.) часто занимаются без боя или после коротких стычек — используй capture с from. Упорное сопротивление — только в крупных городах и на подготовленных рубежах: Киев, Харьков, Чернигов, Сумы, Мариуполь, Николаев, Охтырка, Изюм, Донбасская линия. Крупных контрнаступлений Украины ещё нет (лишь локальные контратаки и засады на коммуникациях).`;
    else if(r<75) t+=` Эффект внезапности слабеет: темп наступления падает до 2-10 км в сутки, растут потери и сопротивление, появляются окружения и котлы, Украина начинает локальные контрнаступления (5-20 км) на растянутых коммуникациях.`;
    else t+=` Обе армии развернуты: позиционная война, прорывы редки и требуют подготовки; Украина способна на крупные контрнаступления при наличии резервов.`;
    return t+' Операция продвигает снабжаемый участок фронта по ширине; width_km задаёт её масштаб. Маршрут не является полосой захвата. Без новой операции фронт сам не наступает. Окружения и удержание городов проверяет движок по связи с тылом — не нужно перечислять каждое село в тылу.'; },
  // смежные клетки сетки (4-связность)
  N4(i){ const W=this.W,x=i%W; const o=[]; if(x>0) o.push(i-1); if(x<W-1) o.push(i+1); if(i>=W) o.push(i-W); if(i<W*(this.H-1)) o.push(i+W); return o; },
  N8(i){ const W=this.W,H=this.H,x=i%W,y=(i/W)|0; const o=[]; for(let dy=-1;dy<=1;dy++) for(let dx=-1;dx<=1;dx++){ if(!dx&&!dy) continue; const X=x+dx,Y=y+dy; if(X>=0&&Y>=0&&X<W&&Y<H) o.push(Y*W+X); } return o; },
  land(i){ return this.reg[i]>=0&&this.T[i]!==4&&this.T[i]!==6; },
  // защищённые клетки крупных городов (их берут только отдельной операцией)
  cityMask(side){ if(!side&&this._cm) return this._cm; const n=this.W,H=this.H,m=new Uint8Array(n*H); const ky=this.kmy;
    this.F.towns.forEach(t=>{ if(t[3]<60000) return; const c=Combat.anchor({lon:t[1],lat:t[2]}); if(c<0||side&&!side.has(G.front.tags[this.own[c]])) return; const r=t[3]>500000?11:t[3]>200000?7:4.5; const kx=this.kmx(t[2]); const X=c%n,Y=(c/n)|0, rx=Math.ceil(r/kx), ry=Math.ceil(r/ky);
      for(let dy=-ry;dy<=ry;dy++) for(let dx=-rx;dx<=rx;dx++){ const x=X+dx,y=Y+dy; if(x<0||y<0||x>=n||y>=H) continue; if(Math.hypot(dx*kx,dy*ky)<=r) m[y*n+x]=1; } });
    return side?m:(this._cm=m); },
  // Истечение записей об участках фронта; контроль без операции не меняется.
  grow(days,rec){ Frontage.expire(); },
  // Отрисовка не меняет контроль территории.
  smooth(rec){},
  // котлы: территория стороны без связи с тылом (по суше, 4-связность) переходит окружившей стороне
  pockets(rec){ const n=this.W*this.H, tg=G.front.tags, turn=G.front.turn||0; const GR=this.gray(), LD=G.front.land||{}, CUT=G.front.cut||(G.front.cut={}); const out=[];
    const sides=[]; const seen=new Set(); tg.forEach(t=>{ if(seen.has(t)||!Game.enemies(t).length) return; const s=this.side(t); s.forEach(x=>seen.add(x)); sides.push([t,s]); });
    const newCut={};
    sides.forEach(([rep,side])=>{ const cm=this.cityMask(side),own=new Uint8Array(n); for(let i=0;i<n;i++){ const o=this.own[i]; if(o!==255&&side.has(tg[o])&&this.land(i)) own[i]=1; }
      const sup=this.supplied(side,rep,true);
      const vis=new Uint8Array(n);
      for(let s0=0;s0<n;s0++){ if(!own[s0]||sup[s0]||vis[s0]) continue; const comp=[s0]; vis[s0]=1; const cont={}; let other=0;
        for(let h=0;h<comp.length;h++){ for(const j of this.N4(comp[h])){ if(own[j]){ if(!vis[j]){ vis[j]=1; comp.push(j); } continue; } if(!this.land(j)) continue; const o=this.own[j]; if(o===255) continue; if(Game.enemies(rep).includes(tg[o])) cont[o]=(cont[o]||0)+1; else other++; } }
        const initialTag=i=>{const id=this.F.regs[this.reg[i]];return START_OWN[id]||Game.regById[id].c;}; const altered=comp.some(i=>tg[this.own[i]]!==initialTag(i)||this.N4(i).some(j=>this.land(j)&&this.own[j]!==255&&tg[this.own[j]]!==initialTag(j))); const ks=Object.keys(cont); if(!altered||!ks.length||comp.length>3000) continue; let tot=other, best=null,bc=0; ks.forEach(o=>{ tot+=cont[o]; if(cont[o]>bc){ bc=cont[o]; best=+o; } }); if(bc<tot*0.6) continue;
        // 2.0 beta 16 (run #8, stop-01): ВСУ retook Мала Данилівка and Дергачи and
        // eleven suburbs of Харьков north of them passed the same week. A pocket of
        // the player's side with a town in it holds one weekly step: the paper
        // reports it cut off, and a relief in the next step saves it.
        const towns=this._pocketTowns||(this._pocketTowns=this.F.towns.filter(t=>t[3]>=3000).map(t=>this.cellOf(t[1],t[2])).filter(c=>c>=0));
        const guard=side.has(G.player)&&(()=>{const set=new Set(comp);return towns.some(c=>set.has(c));})();
        const now=!guard&&(comp.length<=60||this.ready()<45);
        // 2.0 beta 15 (scenario run #7, reward-01): Токмак and Васильевка were
        // taken and lost the same week — a counter-attack of ВСУ at Михайловка
        // cut the corridor and the cut-off cells passed at once. A town of the
        // player's side taken less than two weeks ago (Frontage.freshAt > ½)
        // holds in a pocket: it passes only once it is older and still cut off.
        // 2.0 beta 18: on normal such a pocket holds two weekly steps — a whole turn to relieve it.
        const hold=guard&&G.diff!=='hard'?2:1;
        comp.forEach(i=>{ if(LD[i]>=turn) return; if(cm[i]) return; if(typeof Frontage!=='undefined'&&Frontage.freshAt&&Frontage.freshAt(i,tg[this.own[i]])>.5){ newCut[i]=CUT[i]??turn; return; } if(now||CUT[i]!=null&&turn-CUT[i]>=hold){ this.own[i]=best; rec.add(i); delete GR[i]; } else { newCut[i]=CUT[i]??turn; } });
        out.push({by:tg[best],from:rep,size:comp.length}); } });
    this.lastPk=out; G.front.cut=newCut; Object.keys(LD).forEach(i=>{ if(LD[i]<turn) delete LD[i]; }); return out; },
  // применение итогов хода
  // ---- анимация фронта: снапшоты по недельным шагам + плавная интерполяция ----
  _snapOwn(){ return this.own.slice(); },
  _encodeSnap(arr){ let s=''; for(let i=0;i<arr.length;i++) s+=arr[i]===255?' ':String.fromCharCode(48+arr[i]); return s; },
  _setupAnimPlayback(){
    if(typeof requestAnimationFrame==='undefined' || typeof performance==='undefined') return;
    const A=G.front._anim; if(!A||!A.active||!A.frames||!A.frames.length) return;
    if(A.active&&this._animTimer&&this._animState===A) return;
    if(this._animTimer)cancelAnimationFrame(this._animTimer);
    this._animState=A;
    A.active=true; A.idx=0; A.t=0;
    const frames=A.frames;
    const stepMs=Math.max(90,Math.min(550,3000/Math.max(1,frames.length-1)));
    let last=performance.now();
    const tick=now=>{
      if(!G.front||!G.front._anim||G.front._anim!==A||!A.active){ this._animTimer=null; return; }
      const dt=now-last; last=now;
      A.t+=dt/(stepMs);
      if(A.t>=1){
        A.idx+=Math.floor(A.t);
        if(A.idx>=frames.length-1){
          A.active=false; A.t=1; A.idx=frames.length-1;
          Combat.invalidate(); if(typeof MapV!=='undefined'){ MapV.dirty=true; MapV.fxDirty=true; }
          this._animTimer=null; return;
        }
        A.t%=1;
      }
      Combat.invalidate(); if(typeof MapV!=='undefined'){ MapV.dirty=true; }
      this._animTimer=requestAnimationFrame(tick);
    };
    this._animTimer=requestAnimationFrame(tick);
  },
  // смешивает два снапшота по клеткам для плавности (дискретно, но фронт движется без рывков за счёт геометрии)
  // интерполяция делается в Combat.view() — здесь только хранение
  stopAnim(){ if(G&&G.front&&G.front._anim){G.front._anim.active=false;G.front._anim.idx=(G.front._anim.frames||[]).length-1;G.front._anim.t=1;} if(this._animTimer){ cancelAnimationFrame(this._animTimer); this._animTimer=null; } this._animState=null;Combat.invalidate();if(typeof MapV!=='undefined')MapV.dirty=true; },
  applyTurn(d,end,terrIds,acts=G.drafts||[]){ if(!this.ensure()) return {caps:[],terr:[]}; const rec=new Set(); this.terr();
    const from=G.date,days=Math.max(1,D.diff(from,end)),caps=[],arrows=[],rejected=[],records=[],engagements=[];
    this._warnings=[];this._gentle=null;this._gentleBand=null;this._shield=null;
    for(const [k,w] of Object.entries(G.front.threats||{}))if((G.turn||0)-w.turn>4||!this.gentle(w.by))delete G.front.threats[k];
    // 2.0 beta 13: captures of this period count as fresh at once (Frontage.fresh).
    this._periodCaps=caps;
    if(typeof Military!=='undefined')Military.prepare(d,from,end,acts);
    Military.finalizeProjects(from);
    (terrIds||[]).forEach(([id,o])=>this.wholeRegion(id,o).forEach(i=>rec.add(i)));
    const planned=typeof Operations==='undefined'?(Array.isArray(d.front)?d.front:[]):Operations.plannedFront(d.front,acts,end);
    const ops=planned.slice(0,60).map((f,j,a)=>{
      // операции равномерно по периоду (и на коротких перемотках тоже) —
      // иначе кадры плеера Хронологии все падают на последний день
      const date=f&&/^\d{4}-\d{2}-\d{2}$/.test(f.date||'')&&f.date>from&&f.date<=end?f.date:D.add(from,Math.max(1,Math.ceil(days*(j+1)/a.length)));
      return {f,date,j}; }).sort((a,b)=>a.date.localeCompare(b.date)||a.j-b.j);
    const maneuverBefore=new Map(typeof Maneuvers==='undefined'?[]:(G.front.maneuvers||[]).map(m=>[m.id,Maneuvers.status(m)]));
    // 2.0 beta 9: a broad push or a campaign sector moves the line through towns
    // that have no row of their own (Дергачи behind «Наступать на Харьков»,
    // Курахово behind «Продвижение: Горняк»). The map changed hands silently, and
    // the paper, the facts of the order and a later «потеряно» disagreed with it
    // (scenario run #1). A town whose side differs at the end of the period gets
    // a capture row; so does one retaken after a capture row of the other side.
    const towns=typeof Operations==='undefined'?[]:Operations.towns(),anchors=towns.map(t=>Combat.anchor(t)),start=anchors.map(c=>c>=0?this.own[c]:-1),held=start.slice(),flipped=new Map();
    const sweep=date=>{for(let k=0;k<towns.length;k++){const c=anchors[k];if(c<0||this.own[c]===held[k])continue;held[k]=this.own[c];flipped.set(k,date);}};
    const settle=()=>{for(const [k,date] of flipped){
      const by=G.front.tags[held[k]],before=G.front.tags[start[k]];if(!by)continue;const side=Front.side(by),t=towns[k],key=Front.norm(t.name);
      const rows=caps.filter(x=>Front.norm(x.n)===key&&(x.state||'captured')==='captured'),mine=rows.some(x=>side.has(x.by)),theirs=rows.some(x=>!side.has(x.by));
      if(mine||(before&&side.has(before)&&!theirs))continue;
      caps.push({n:t.name,by,date,lon:t.lon,lat:t.lat,type:'swept',state:'captured',changed:0,maneuverId:null,sector:false,swept:true,diagnostics:null});
      records.push({name:t.name,by,date,type:'swept',status:'captured'});}};
    const execute=(f,date)=>{
      if(!f||!f.place||!f.by)return;const by=Game.tag(f.by);if(!by)return;Game.C(by);
      const point=Number.isInteger(f.engineCell)&&f.engineCell>=0&&f.engineCell<this.own.length;
      const t=point?{name:f.place,lon:this.cellLL(f.engineCell)[0],lat:this.cellLL(f.engineCell)[1],pop:0}:this.find(f.place,f.region,f.lat,f.lon);
      if(!t){rejected.push({place:f.place,by,reason:'пункт не найден'});return;}
      // The player's explicit prohibition is binding for every source of plans.
      if(typeof Strategy!=='undefined'&&Strategy.excluded(t,by,f.type)){rejected.push({place:t.name,by,reason:'Приказ игрока исключает этот пункт',error:'Приказ игрока исключает этот пункт'});return;}
      if(typeof Strategy!=='undefined'&&typeof Strategy.halted==='function'&&Strategy.halted(t,by)){rejected.push({place:t.name,by,reason:'Приказ игрока остановил наступление на этом направлении',error:'Приказ игрока остановил наступление на этом направлении'});return;}
      if(this.gentle(by)){const why=this.enemyGate(f,t,by,date);if(why){rejected.push({place:t.name,by,reason:why,internal:true});return;}}
      // No standing order — no advance. A general "attack everywhere" mood is
      // not an order; the player must name a target, a region or the whole front.
      if(typeof Strategy!=='undefined'&&by===G.player){
       const holder=typeof Operations==='undefined'?null:Operations.owner(t);
       if(holder&&Front.side(by).has(holder)){const why=point?'Участок уже под контролем':'Город уже под контролем';rejected.push({place:t.name,by,reason:why,error:why});return;}
       // An ongoing maneuver is itself a standing order and keeps running.
       const maneuver=f.maneuverId&&(G.front.maneuvers||[]).some(m=>m.id===f.maneuverId&&m.by===by&&Maneuvers.active(m));
       if(!maneuver&&!Strategy.covers(t,by)){rejected.push({place:t.name,by,reason:'Нет действующего приказа на наступление',error:'Нет действующего приказа на наступление'});return;}
      }
      // A source taken earlier in the period: used only if it is really held now.
      if(f.fromChain){const fp=this.find(String(f.from||'').replace(/^(от|из|со?)\s+/i,''));if(!fp||typeof Operations==='undefined'||!Front.side(by).has(Operations.owner(fp)))f.from=null;}
      const restore=G.date,restoreDays=this._stepDays;G.date=date;this._stepDays=Math.max(1,D.diff(from,date));
      const targetCell=Combat.anchor(t),defender=targetCell>=0?G.front.tags[this.own[targetCell]]:null,combatDays=Math.min(this._stepDays,f.effortDays||this._stepDays);
      this.lastDiagnostics=null;let r;try{r=this.capture(t,by,f.size,f);
       // «После удара — штурмовать Харьков», а город далеко от линии: бой за
       // него начинается с выхода к городу по приказу игрока, а не с отказа.
       if(!r&&f.type==='contest'&&by===G.player&&/вне полосы соприкосновения/.test(this.lastReject||'')&&typeof Strategy!=='undefined'&&Strategy.active(by).some(o=>o.kind!=='maneuver'&&o.targets.some(n=>Front.norm(n)===Front.norm(t.name)))){Object.assign(f,{type:'broad',width_km:f.width_km||40,retypedFrom:'contest'});this.lastReject=null;this.lastDiagnostics=null;r=this.capture(t,by,f.size,f);}
      }finally{G.date=restore;this._stepDays=restoreDays;}
      if(!r){if(this.lastReject)rejected.push({place:f.place,by,reason:this.lastReject,error:typeof Operations==='undefined'?this.lastReject:Operations.error(this.lastReject),internal:point,diagnostics:this.lastDiagnostics});
       // 2.0 beta 10: a week of pressure on the prepared belt is fighting too —
       // the line did not move, but both sides lost men (Operations.losses).
       if(this.lastDiagnostics?.fortified&&defender&&Game.enemies(by).includes(defender))engagements.push({name:t.name,pop:t.pop,by,defender,date,days:combatDays,type:'positional'});
       return;}
      if(point)r.state={...(r.state||{}),status:'advancing'};
      if(defender&&Game.enemies(by).includes(defender))engagements.push({name:t.name,pop:t.pop,by,defender,date,days:combatDays,type:r.type});
      r.changed.forEach(i=>rec.add(i));records.push({name:t.name,by,date,type:r.type,status:r.state?r.state.status:r.type==='contest'?'assault':'captured'});
      if(r.type!=='contest')caps.push({n:t.name,by,date,lon:t.lon,lat:t.lat,type:r.type,state:r.state?r.state.status:null,changed:r.changed.length,maneuverId:f.maneuverId||null,sector:point,diagnostics:r.frontage?.diagnostics||null});
      // кадр после каждой операции: плеер Хронологии показывает фронт
      // «на дату события», а не состояние конца периода
      snapCap(date);
      if(r.from){const a={a:r.from,b:r.pts.at(-1),by,type:r.type,pts:r.pts,maxKm:r.maxKm};if(this.validArrow(a))arrows.push(a);}
      else if(r.type==='landing')arrows.push({a:[t.lon-0.25,t.lat+0.18],b:[t.lon,t.lat],by,type:'landing'});
    };
    this.lastSteps=0; this._movement=new Map(); let h=0;
    const animFrames=[]; // для плавной анимации после перемотки
    const snapCap=(d)=>{ if(this._preview)return;try{ animFrames.push({date:d||G.date, c:this._encodeSnap(this.own), tags:G.front.tags.slice(), rec:[...rec], arrows:arrows.slice(), caps:caps.slice()}); }catch(e){} };
    // начальный кадр
    snapCap();
    const cadence=Math.max(1,Math.ceil(Math.ceil(days/7)/12));let pulses=0;
    try{ for(let off=0;off<days;off+=7){ const dt=Math.min(7,days-off),stepEnd=D.add(from,off+dt); G.date=stepEnd; this._stepDays=dt; this.lastSteps++;
      G.front.turn=(G.front.turn||0)+1; const GR=this.gray(); Object.keys(GR).forEach(i=>{ if(GR[i]<G.front.turn) delete GR[i]; });
      this.grow(dt,rec);
      sweep(stepEnd);
      while(h<ops.length&&ops[h].date<=stepEnd){const {f,date}=ops[h++];execute(f,date);sweep(date);}
      if(G.front.campaignSimulation&&typeof Maneuvers!=='undefined'&&pulses<12&&(this.lastSteps%cadence===0||off+dt===days)){
       const generated=Maneuvers.campaignPlans(stepEnd,7*cadence,acts);for(const f of generated){f.effortDays=7*cadence;planned.push(f);execute(f,stepEnd);sweep(stepEnd);}pulses++;
      }
      this.smooth(rec); this.pockets(rec); this.cleanGray(); sweep(stepEnd);
      snapCap();
    } } finally { G.date=from; delete this._stepDays; delete this._movement; delete this._periodCaps; }
    sweep(end);settle();
    G.front.rec=[...rec].filter(i=>this.own[i]!==255); G.front.arrows=arrows.slice(-40); G.front.caps=[...caps,...(G.front.caps||[])].slice(0,120); G.front.rejected=rejected; G.front.cityHistory=[...(G.front.cityHistory||[]),...records].slice(-240); G.front.rules=5;
    this.save();
    // сохранить кадры для анимации — проигрываются после применения хода (в UI)
    if(animFrames.length>1){
      // не храним больше 20 кадров (экономия сохранения)
      const limited=animFrames.length>20?animFrames.filter((_,i,a)=>i===0||i===a.length-1||i%(Math.ceil(a.length/20))===0):animFrames;
      // финальный кадр должен точно совпадать с текущим состоянием
      limited[limited.length-1]={date:end, c:G.front.c, tags:G.front.tags.slice(), rec:G.front.rec.slice(), arrows:G.front.arrows.slice(), caps:G.front.caps.slice()};
      G.front._anim={frames:limited, active:false, idx:0, t:0, from, to:end};
    } else if(G.front._anim) delete G.front._anim;
    const terr=this.recompute(); Combat.sync();
    if(!this._preview&&G.front._anim&&G.front._anim.frames.length>1&&D.diff(from,end)>7){
      G.front._anim.active=true; G.front._anim.idx=0; G.front._anim.t=0;
      if(typeof setTimeout!=='undefined' && typeof requestAnimationFrame!=='undefined'){
        setTimeout(()=>this._setupAnimPlayback(), 80);
      }
    }
    const maneuvers=typeof Maneuvers==='undefined'?[]:(G.front.maneuvers||[]).map(m=>{const s=Maneuvers.status(m),before=maneuverBefore.get(m.id);return {...s,completedBefore:before?.complete||false,changedThisTurn:Math.max(0,s.newlyControlled-(before?.newlyControlled||0)),isolatedThisTurn:Math.max(0,s.isolated-(before?.isolated||0))};});
    const warnings=(this._warnings||[]).filter(w=>{const t=this.find(w.name);return t&&typeof Operations!=='undefined'&&this.side(G.player).has(Operations.owner(t));});this._warnings=[];
    return {caps,terr,rejected,states:G.front.sieges,engagements,plan:planned,maneuvers,warnings}; },
  // сводка для ИИ
  brief(){ if(!this.ensure()) return ''; const L=[]; const tg=G.front.tags;
    this.F.regs.forEach(id=>{ const sh=this.shares(id); if(sh.length>1&&sh[1].p>=0.01) L.push(`${id} ${Game.regById[id].n}: `+sh.filter(s=>s.p>=0.01).map(s=>`${s.tag} ${Math.round(s.p*100)}%`).join(', ')); });
    const T=this.F.towns,n=this.W, hold={}; const R=4;
    for(const t of T){ if(t[3]<3000) continue; const c=this.cellOf(t[1],t[2]); if(c<0||this.own[c]===255) continue; const o=this.own[c], ot=tg[o]; const en=new Set(Game.enemies(ot)); if(!en.size) continue; const x0=c%n,y0=(c/n)|0; let near=false;
      for(let dy=-R;dy<=R&&!near;dy++) for(let dx=-R;dx<=R;dx++){ const x=x0+dx,y=y0+dy; if(x<0||y<0||x>=n||y>=this.H) continue; const q=this.own[y*n+x]; if(q!==255&&q!==o&&en.has(tg[q])){ near=true; break; } }
      if(near) (hold[ot]=hold[ot]||[]).push(t[0]); }
    const fl=Object.keys(hold).map(t=>`${t} держит: ${hold[t].slice(0,28).join(', ')}`);
    const GR=G.front.gray||{}, gt=[]; for(const t of T){ if(t[3]<5000) continue; const c=this.cellOf(t[1],t[2]); if(c>=0&&GR[c]) gt.push(t[0]); } const caps=(G.front.caps||[]).slice(0,20).map(c=>`${c.date.slice(5)} ${c.by} — ${c.type==='encircle'?(c.state==='encircled'?'окружение ':'охват '):c.type==='landing'?'десант ':c.state&&c.state!=='captured'?'продвижение к ':'контроль: '}${c.n}`).join('; ');
    const sieges=Object.entries(G.front.siege||{}).map(([k,r])=>{const t=this.find(k);return `${t?t.name:k} — штурм идёт ${typeof WarReport!=='undefined'?WarReport.weekWord(r.days||0):'несколько дней'}, город ещё держится`;}).join('; ');
    return `Смешанный контроль регионов: ${L.join('; ')||'нет'}\nНаселённые пункты у линии соприкосновения (≤20 км от противника): ${fl.join(' | ')||'фронта нет'}\nСерая зона (контроль неясен, идут бои): ${gt.slice(0,30).join(', ')||'нет'}\nПоследние смены контроля: ${caps||'нет'}\nОсады (город не взят, контроль не объявлять): ${sieges||'нет'}\nПодтверждённые состояния городов: ${(G.front.sieges||[]).map(s=>s.name+' — '+s.status).join('; ')||'нет'}\nПоследние операции участками фронта: ${(G.front.sectors||[]).slice(-10).map(s=>s.by+' — '+s.name+', ширина '+s.width+' км').join('; ')||'нет'}\nОтклонённые невозможные операции: ${(G.front.rejected||[]).slice(0,10).map(x=>x.place+' — '+x.reason).join('; ')||'нет'}`; },
  geom(){ if(!this.ensure()) return null; return Combat.mesh(); },
  // Short, word-only list for the prompt: which cities are under assault now.
  siegeText(){ const rows=Object.entries(G.front.siege||{}).map(([k,r])=>{const t=this.find(k),days=r.days||0;return `${t?t.name:k} — штурм идёт ${typeof WarReport!=='undefined'?WarReport.weekWord(days):'несколько дней'}`;});return rows.length?'Сейчас идут штурмы: '+rows.join('; ')+'.':''; },
  bigTowns(){ if(this._bt) return this._bt; return this._bt=this.F.towns.filter(t=>t[3]>=8000).map(t=>({n:t[0],lon:t[1],lat:t[2],pop:t[3],xy:MapV.proj(t[1],t[2])})); }
};
