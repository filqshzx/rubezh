// 2.0 beta 24: розыск людей — лидеров противника, за которыми охотится игрок.
// Партия на beta 23 (сохранение 2024-11-10): восемь приказов «найти и задержать
// Зеленского» подряд кончались «частично» с теми же словами — «ушёл в леса»,
// «радиомолчание», «кортеж маневрирует». Теперь розыск ведёт игра: у каждой
// цели есть этап (неизвестно → район → место установлено → захват), этап растёт
// с каждым приказом, а на последнем ИИ обязан дать развязку. Где человек и как
// он себя ведёт — решает ИИ по характеру лидера (THREAT в stance_data.js).
const Hunt={
 ACT:/(захват|задерж|плен[аеиуя]|пойма|поимк|арест|найти|найд|обнаруж|розыск|разыск|местонахожд|перехват|ликвид|устран|выслед|похит|схват)/i,
 KILL:/(ликвид|устран|уничтож|убит|убр[аи]ть)/i,
 TOOLS:/(спецназ|агентур|разведк|пеленг|ГРУ|ФСБ|ССО|СБУ|ГУР|беспилот|дрон)/i,
 STAGE:{unknown:'местонахождение неизвестно',area:'известен район',located:'местонахождение установлено',assault:'идёт операция захвата',captured:'схвачен',killed:'погиб',surrendered:'сдался',abroad:'бежал за границу'},
 FINAL:['captured','killed','surrendered','abroad'],
 CAPITAL:{UKR:'Киев',RUS:'Москва',BLR:'Минск',DPR:'Донецк',LPR:'Луганск',MDA:'Кишинёв',GEO:'Тбилиси',POL:'Варшава',LTU:'Вильнюс',LVA:'Рига',EST:'Таллин',FIN:'Хельсинки',ROU:'Бухарест'},
 low(s){return String(s||'').toLowerCase().replace(/ё/g,'е');},
 clip(s,k){s=String(s??'').replace(/\s+/g,' ').trim();return s.length>k?s.slice(0,k-1).trimEnd()+'…':s;},
 stem(name){const w=this.low(String(name||'').trim().split(/\s+/).pop()||''),s=w.replace(/(ий|ый|ой|ая|а|я|о|ь)$/,'');return s.length>=4?s:w;},
 list(){if(!G.hunts||typeof G.hunts!=='object')G.hunts={};return G.hunts;},
 // Leaders of the countries at war with the player.
 people(){const out=[];for(const t of Game.enemies(G.player)){const c=Game.C(t);if(c&&c.L)out.push({tag:t,name:c.L});}return out;},
 match(text,p){const s=this.low(text),st=this.stem(p.name);return st.length>=4&&s.includes(st);},
 // Orders of this period that hunt a person: [{tag,name,aim,text}].
 targets(acts,people){const out=[],who=people||this.people();for(const a of acts||[]){const t=String(a&&a.t||a||'');if(!this.ACT.test(t))continue;for(const p of who)if(this.match(t,p)&&!out.some(x=>x.tag===p.tag))out.push({...p,aim:this.KILL.test(t)?'kill':'capture',text:t});}return out;},
 town(name){if(!name||typeof Front==='undefined'||!Front.ready||!Front.ready())return null;try{return Front.find(String(name))||null;}catch(_){return null;}},
 owner(name){const t=this.town(name);if(!t)return null;try{return Operations.owner(t);}catch(_){return null;}},
 ours(name){const o=this.owner(name);return !!o&&Front.side(G.player).has(o);},
 // The largest towns still held by a side (where a leader can still be).
 held(tag,k=8){if(typeof Front==='undefined'||!Front.ready||!Front.ready())return [];const F=Front,tg=G.front.tags,out=[];
  for(const q of F.F.towns){if(q[3]<20000)continue;const c=Combat.anchor({lon:q[1],lat:q[2]});if(c<0||tg[F.own[c]]!==tag)continue;out.push(q);}
  return out.sort((a,b)=>b[3]-a[3]).slice(0,k).map(q=>q[0]);},
 capitalLost(tag){const c=this.CAPITAL[tag];if(!c)return false;const o=this.owner(c);return !!o&&o!==tag&&!Front.side(tag).has(o);},
 record(p){const H=this.list();if(H[p.tag]&&H[p.tag].name===p.name)return H[p.tag];
  // Old saves: earlier orders against the same person count as attempts.
  const prev=(G.acts||[]).filter(a=>this.ACT.test(String(a.t||''))&&this.match(a.t,p)).length;
  return H[p.tag]={tag:p.tag,name:p.name,aim:p.aim||'capture',status:prev?'area':'unknown',place:null,progress:Math.min(75,prev*15),attempts:prev,forced:0,started:G.date,history:[]};},
 stageOf(v){return v>=85?'assault':v>=55?'located':v>=25?'area':'unknown';},
 gain(r,text){const n=this.held(r.tag,60).length;let g=18;g+=n<=3?30:n<=12?20:n<=40?8:0;if(this.capitalLost(r.tag))g+=12;if(this.TOOLS.test(text||''))g+=8;if(r.place&&this.ours(r.place))g+=40;return Math.min(70,g);},
 must(r){return r.status==='assault'||r.attempts>=3;},
 active(){return Object.values(this.list()).filter(r=>r&&!this.FINAL.includes(r.status));},
 // Turn prompt block.
 brief(acts){const now=this.targets(acts),rows=[];const seen=new Set();
  const show=(r,ordered,aim)=>{seen.add(r.tag);const held=this.held(r.tag),cap=this.CAPITAL[r.tag],att=(r.attempts||0)+(ordered?1:0),must=ordered&&(r.status==='assault'||att>=3);
   const past=(r.history||[]).slice(-3).map(h=>this.clip(h.why,90)).filter(Boolean);
   rows.push(`- ${r.name} (${Game.cn(r.tag)}): ${this.STAGE[r.status]||r.status}${r.place?`, последнее место — ${r.place}`:''}; приказов на розыск — ${att}${ordered?` (в этом периоде приказ игрока: ${aim==='kill'?'ликвидировать':'найти и захватить'})`:' (в этом периоде приказа нет — розыск идёт по инерции)'}. Столица ${cap||'—'}: ${cap?(this.capitalLost(r.tag)?'потеряна':'у своей стороны'):'—'}. Его сторона ещё держит: ${held.join(', ')||'почти ничего'}. Под личной угрозой: ${typeof Stance!=='undefined'&&Stance.threat?Stance.threat(r.tag):'по характеру'}${past.length?` Уже было (не повторяй эти объяснения): ${past.join(' | ')}.`:''}${must?' РАЗВЯЗКА ОБЯЗАТЕЛЬНА: верни outcome captured, killed, surrendered или fled.':''}`);};
  for(const p of now){const H=this.list(),r=H[p.tag]&&H[p.tag].name===p.name?H[p.tag]:{tag:p.tag,name:p.name,status:'unknown',attempts:(G.acts||[]).filter(a=>this.ACT.test(String(a.t||''))&&this.match(a.t,p)).length,history:[]};if(!H[p.tag]&&r.attempts)r.status='area';show(r,true,p.aim);}
  for(const r of this.active())if(!seen.has(r.tag))show(r,false,r.aim);
  if(!rows.length)return '';
  return `РОЗЫСК ЛИЧНОСТЕЙ (ведёт игра):\n${rows.join('\n')}\nПо каждой цели верни hunts:[{"who":"имя","place":"где он на конец периода — город или страна","outcome":"hiding|located|captured|killed|surrendered|fled","why":"что произошло, коротко"}]. Где цель и что делает — реши по её характеру («под личной угрозой») и обстановке: держит ли её сторона ещё землю, где столица, кто её охраняет. Каждый период розыска что-то меняется — этап растёт: найден район, установлено место, начат захват. Не повторяй прошлые объяснения («ушёл в леса», «радиомолчание», «кортеж маневрирует»). При пометке РАЗВЯЗКА ОБЯЗАТЕЛЬНА — решительный итог: captured (схвачен — где), killed (погиб — как), surrendered (сдался) или fled (бежал за границу — куда и как). Если цель схвачена, погибла или сдалась — в этом же ответе реши последствия по конституции и обстановке: leaders (кто временно возглавил страну), war_end или pacts при капитуляции, morale.`;},
 OUT:{hiding:'hiding',located:'located',area:'area',captured:'captured',capture:'captured',caught:'captured',killed:'killed',dead:'killed',surrendered:'surrendered',surrender:'surrendered',fled:'abroad',escaped:'abroad',abroad:'abroad'},
 // Plan-stage decisions: d.hunts from the model, acts — the orders of the period.
 apply(list,iss,acts,d,people){const now=this.targets(acts,people),H=this.list(),out=[],ai=Array.isArray(list)?list.slice(0,6):[];
  const pick=r=>ai.find(x=>x&&(Game.tag(x.tag||'')===r.tag||this.match(String(x.who||x.name||''),r)||Game.tag(String(x.who||''))===r.tag));
  const touched=new Set();
  for(const p of now){const r=this.record(p);r.aim=p.aim;touched.add(r.tag);this.step(r,pick(r),true,p.text,iss,d,out);}
  for(const r of this.active())if(!touched.has(r.tag)){const x=pick(r);if(x)this.step(r,x,false,'',iss,d,out);}
  if(out.length)iss.hunts=out;return out;},
 step(r,x,ordered,text,iss,d,out){const must=ordered&&this.must(r);if(ordered){r.attempts++;r.progress=Math.min(100,r.progress+this.gain(r,text));}
  const place=x&&this.clip(x.place||x.where||'',60);if(place)r.place=place;
  let o=x&&this.OUT[this.low(x.outcome||x.status||'').trim()]||null;let why=x?this.clip(x.why||x.text||'',200):'';
  if(o==='abroad'||(o&&this.FINAL.includes(o))){
   if(o!=='abroad'&&!must&&r.progress<55&&!(r.place&&this.ours(r.place))){o=null;r.progress=Math.max(r.progress,55);}
  }else o=null;
  if(!o&&must){r.forced=(r.forced||0)+1;
   // The model did not resolve it: the game does.
   const n=this.held(r.tag,60).length,mine=!!r.place&&this.ours(r.place);
   if(mine||!n)o=r.aim==='kill'?'killed':'captured';else if(r.forced>=2)o=n>3&&!mine?'abroad':(r.aim==='kill'?'killed':'captured');
   if(o)why=o==='abroad'?'Розыск завершён: цель ушла за границу.':`Операция ${o==='killed'?'по ликвидации':'захвата'} завершена${r.place?' — '+r.place:''}.`;}
  if(o){r.status=o;r.outcome=o;r.ended=iss?.to||G.date;if(o==='abroad'&&!place)r.place=null;}
  else{const s=this.stageOf(r.progress);r.status=this.FINAL.includes(r.status)?r.status:s;}
  r.history=[...(r.history||[]),{date:iss?.to||G.date,status:r.status,place:r.place,why}].slice(-6);
  const row={tag:r.tag,name:r.name,status:r.status,place:r.place,why,ordered,engine:!!o&&!(x&&this.OUT[this.low(x.outcome||'')]===o)};out.push(row);
  if(['captured','killed','surrendered'].includes(o))this.fall(r,iss,d,row);
  if(o&&typeof Ledger!=='undefined')Ledger.add({kind:'fact',title:`${r.name}: ${this.STAGE[o]}${r.place?' — '+r.place:''}`,text:why||`Розыск завершён: ${this.STAGE[o]}.`,parties:[r.tag,G.player],status:'done'},'engine');},
 // A captured or killed leader leaves the post: the model's successor, or the constitutional one.
 fall(r,iss,d,row){const c=Game.C(r.tag);if(!c)return;if(c.L!==r.name){const l=(iss.lead||[]).find(x=>x.tag===r.tag&&x.from===r.name);if(l)row.successor=l.to;return;}const s=typeof SUCCESSOR!=='undefined'&&SUCCESSOR[r.tag];
  if(!s){row.successor=null;return;}
  iss.lead=iss.lead||[];iss.lead.push({tag:r.tag,from:c.L,to:s.L,why:`${r.name} ${this.STAGE[r.status]}; обязанности по конституции`});c.L=s.L;c.lt=s.lt;try{c.img=Portraits.keyFor(s.L);}catch(_){c.img=null;}row.successor=s.L;},
 // Story-stage sheet rows.
 sheet(iss){return (iss.hunts||[]).map(h=>`РОЗЫСК — ${h.name} (${Game.cn(h.tag)}): ${this.STAGE[h.status]||h.status}${h.place?` — ${h.place}`:''}${h.why?` (${this.clip(h.why,160)})`:''}${h.successor?`; обязанности главы государства принял ${h.successor}`:''}. Результат приказа о розыске пиши строго так${this.FINAL.includes(h.status)?'':': этап продвинулся — назови, что именно найдено'}; не повторяй прошлые отговорки.`);},
 // Advisor chat: what is known.
 known(){return this.active().concat(Object.values(this.list()).filter(r=>r&&this.FINAL.includes(r.status))).map(r=>`${r.name} (${Game.cn(r.tag)}) — ${this.STAGE[r.status]||r.status}${r.place?`, ${r.place}`:''}; приказов: ${r.attempts}`).join('; ');}
};
