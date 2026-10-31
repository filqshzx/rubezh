// Группировки войск: участки линии соприкосновения, собранные вокруг
// исторических направлений. Свои описываются словами по данным штаба,
// чужие — только то, что видно разведке. Имя группировки — цель приказа.
const Formations={
 DEFS:{
  RUS:[
   {id:'ru_north',name:'Группировка «Север»',area:'Киевское и черниговское направление',lon:30.9,lat:51.0,alias:['север','киевск']},
   {id:'ru_west',name:'Группировка «Запад»',area:'Харьковское и сумское направление',lon:35.9,lat:50.3,alias:['запад','харьковск','сумск']},
   {id:'ru_center',name:'Группировка «Центр»',area:'Изюм — Лиман — Северодонецк',lon:37.9,lat:49.1,alias:['центр','изюмск','лиманск']},
   {id:'ru_south',name:'Группировка «Юг»',area:'Донецкое направление',lon:37.9,lat:48.1,alias:['юг','донецк']},
   {id:'ru_east',name:'Группировка «Восток»',area:'Запорожское и южнодонецкое направление',lon:36.0,lat:47.4,alias:['восток','запорожск']},
   {id:'ru_dnepr',name:'Группировка «Днепр»',area:'Херсонское направление',lon:33.4,lat:46.6,alias:['днепр','херсонск']}
  ],
  UKR:[
   {id:'ua_north',name:'ОК «Север»',area:'Киевское, черниговское и сумское направление',lon:31.6,lat:51.0,alias:['север','киевск','черниговск']},
   {id:'ua_east',name:'ОК «Восток»',area:'Харьковское направление',lon:36.4,lat:49.9,alias:['восток','харьковск']},
   {id:'ua_jfo',name:'Группировка ООС',area:'Донбасс',lon:37.9,lat:48.6,alias:['оос','донбас','донецк']},
   {id:'ua_south',name:'ОК «Юг»',area:'Херсонское, николаевское и запорожское направление',lon:34.2,lat:47.1,alias:['юг','николаевск','запорожск','херсонск']}
  ]
 },
 REACH:260,
 _cache:null,
 owner(tag){const side=Front.side(tag);return side.has('RUS')?'RUS':side.has('UKR')?'UKR':null;},
 defs(tag){return this.DEFS[this.owner(tag)]||[];},
 // Клетки соприкосновения стороны, разложенные по ближайшей группировке.
 build(tag=G.player){
  if(!G||!G.front)return [];
  Front.ensure();const key=tag+'|'+G.date+'|'+(typeof Combat==='undefined'?0:Combat.revision)+'|'+G.turn;
  // One entry per side: the map asks for both sides every frame.
  if(this._cache?.g!==G)this._cache={g:G,rows:new Map()};const hit=this._cache.rows.get(tag);if(hit&&hit.key===key)return hit.rows;
  const F=Front,defs=this.defs(tag),side=F.side(tag),en=new Set(Game.enemies(this.owner(tag)||tag)),rows=defs.map(d=>({...d,tag:this.owner(tag),cells:[],regions:new Map()}));
  if(defs.length&&en.size)for(let i=0;i<F.own.length;i++){
   if(!F.pass(i)||F.own[i]===255||!side.has(G.front.tags[F.own[i]]))continue;
   if(!F.N4(i).some(j=>F.own[j]!==255&&en.has(G.front.tags[F.own[j]])))continue;
   const ll=F.cellLL(i);let best=null,bd=this.REACH;for(const r of rows){const d=F.km(ll,[r.lon,r.lat]);if(d<bd){bd=d;best=r;}}
   if(!best)continue;best.cells.push(i);const reg=F.F.regs[F.reg[i]];if(reg)best.regions.set(reg,(best.regions.get(reg)||0)+1);
  }
  const out=rows.filter(r=>r.cells.length>=3).map(r=>this.describe(r));
  this._cache.rows.set(tag,{key,rows:out});return out;
 },
 describe(r){
  const F=Front,n=r.cells.length;let sx=0,sy=0;for(const i of r.cells){const ll=F.cellLL(i);sx+=ll[0];sy+=ll[1];}
  const c=[sx/n,sy/n];let pos=r.cells[0],pd=Infinity;for(const i of r.cells){const d=F.km(F.cellLL(i),c);if(d<pd){pd=d;pos=i;}}
  const ll=F.cellLL(pos),regions=[...r.regions.entries()].sort((a,b)=>b[1]-a[1]).map(x=>x[0]),km=Math.round(n*(F.kmy||5));
  const s=typeof Strategy==='undefined'?null:Strategy.ensure();
  const fatigue=Math.max(0,...regions.map(id=>{const l=s&&s.fatigue[r.tag+'|'+id];return l?l.value-Math.max(0,D.diff(l.date,G.date))*.8:0;}));
  const logistics=s?Math.max(0,...regions.slice(0,3).map(id=>Strategy.damage(r.tag,id,G.date).logistics||0)):0;
  const recent=(G.front.sectors||[]).filter(x=>x.by===r.tag&&D.diff(x.date,G.date)<=10&&F.km(x.origin,ll)<this.REACH*.6);
  const gained=recent.reduce((a,x)=>a+(x.diagnostics?.changedCells||0),0),stalled=recent.filter(x=>x.diagnostics&&!x.diagnostics.reached).length;
  const posture=recent.length?(gained>0?'attack':'assault'):'defence';
  return {id:r.id,tag:r.tag,name:r.name,area:r.area,alias:r.alias,lon:ll[0],lat:ll[1],km,regions,fatigue,logistics,posture,gained,stalled,cells:r.cells};
 },
 postureWord(f){return {attack:'наступает',assault:'ведёт тяжёлые бои без заметного продвижения',defence:'удерживает позиции'}[f.posture];},
 fatigueWord(v){return v<10?'соединения боеспособны':v<25?'накапливается усталость, нужна ротация':v<45?'части утомлены, темп падает':'соединения истощены, требуется вывод на восстановление';},
 supplyWord(v){return v<.08?'снабжение устойчивое':v<.25?'подвоз с перебоями':v<.5?'снабжение серьёзно нарушено':'снабжение почти парализовано';},
 // Своя группировка — словами, без цифр боевого состава.
 text(f){return `${f.area}. ${this.cap(this.postureWord(f))}; ${this.fatigueWord(f.fatigue)}; ${this.supplyWord(f.logistics)}. Фронт около ${f.km} км.`;},
 cap(s){return s.charAt(0).toUpperCase()+s.slice(1);},
 // Чужая группировка: только то, что видит разведка.
 intel(f,me=G.player){
  const rep=(typeof Intelligence==='undefined'?[]:Intelligence.ensure().reports).filter(x=>x.owner===f.tag&&x.date<=G.date&&D.diff(x.date,G.date)<=21).map(x=>({x,t:Front.find(x.place)})).filter(o=>o.t&&Front.km([o.t.lon,o.t.lat],[f.lon,f.lat])<this.REACH*.6).sort((a,b)=>b.x.date.localeCompare(a.x.date))[0];
  const conf={low:'низкая',medium:'средняя',high:'высокая'}[rep?.x.confidence]||'низкая',when=rep?D.ru(rep.x.date):null;
  const seen=f.posture==='defence'?'держит оборону':'ведёт активные действия';
  return {text:`${f.area}. По данным разведки${when?' на '+when:''}: противник ${seen}. Численность и состояние частей не установлены. Достоверность: ${conf}.`,confidence:rep?rep.x.confidence:'low',date:when};
 },
 all(me=G.player){if(!G||!G.front)return [];const foe=Game.enemies(me).map(t=>this.owner(t)).find(Boolean);return [...this.build(me),...(foe&&foe!==this.owner(me)?this.build(foe):[])];},
 marks(){
  if(!G||!G.front||!G.front.tags)return [];
  try{const me=this.owner(G.player),foe=Game.enemies(G.player).map(t=>this.owner(t)).find(Boolean),a=this.build(G.player),b=foe&&foe!==me?this.build(foe):null;
   // Marks are rebuilt only when the formations themselves change.
   if(this._marks&&this._marks.a===a&&this._marks.b===b&&this._marks.issue===G.issues.length)return this._marks.out;
   const out=[...a,...(b||[])].map(f=>{const own=f.tag===me,i=own?null:this.intel(f);return {id:'form_'+f.id,formation:true,icon:'unit',tag:f.tag,lon:f.lon,lat:f.lat,date:G.date,title:own?f.name:'Противник: '+f.name,text:own?this.text(f):i.text,issue:G.issues.length};});this._marks={a,b,issue:G.issues.length,out};return out;}catch(e){console.warn('Formations.marks',e);return [];}
 },
 // Распознавание группировки в приказе: «силами группировки «Юг»…».
 find(text,tag=G.player){
  const s=String(text||'');if(!/группировк|ок\s*«|оперативн\w*\s+командован|оос/i.test(s))return null;
  const words=(s.match(/[\p{L}]+/gu)||[]).map(w=>Front.norm(w));
  return this.build(tag).find(f=>f.alias.some(a=>words.some(w=>w.startsWith(Front.norm(a))&&(Front.norm(a).length>3||w.length<=Front.norm(a).length+2))))||null;
 },
 // Ближайшие к группировке пункты противника — цели по умолчанию.
 frontTargets(f,limit=2){
  const en=new Set(Game.enemies(f.tag));return Operations.towns().filter(t=>t.pop>=5000&&en.has(Operations.owner(t))).map(t=>({t,d:Front.km([t.lon,t.lat],[f.lon,f.lat])})).filter(o=>o.d<70).sort((a,b)=>a.d-b.d).slice(0,limit).map(o=>o.t.name);
 },
 // Исходный район группировки — свой город у её участка фронта.
 base(f){const side=Front.side(f.tag);return Operations.towns().filter(t=>t.pop>=5000&&side.has(Operations.owner(t))).map(t=>({t,d:Front.km([t.lon,t.lat],[f.lon,f.lat])})).filter(o=>o.d<80).sort((a,b)=>a.d-b.d)[0]?.t.name||null;},
 brief(me=G.player){const rows=this.build(me);if(!rows.length)return '';return 'ГРУППИРОВКИ ИГРОКА (оценка штаба словами): '+rows.map(f=>`${f.name} — ${this.postureWord(f)}; ${this.fatigueWord(f.fatigue)}; ${this.supplyWord(f.logistics)}`).join(' | ');}
};
