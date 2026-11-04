// Tempo v1: what each side can physically reach in the coming period.
// The same numbers go to the model before it writes the week's plan and are
// used afterwards to explain a cut claim («до Херсона 9 дней»). Read-only.
const Tempo={
 // Movement budget of a side in km per day on its current front (phase,
 // readiness, fuel and rail; quality against the defender comes per target).
 rate(by){if(!Front.ensure())return 0;const key=by+'|'+G.date+'|'+(G.front.turn||0);if(this._rate?.key===key)return this._rate.v;const v=Math.max(.3,Front.advanceKm(by,7,{})/7);this._rate={key,v};return v;},
 // 2.0 beta 10: the approach through the fortified 2014 belt (Frontage.belt)
 // is a positional grind, not the period's ordinary pace: «Авдеевка — 4 км,
 // взятие возможно за 2 дн.» in the prompt invited a capture in the paper.
 slow(by){if(typeof Frontage==='undefined'||!Frontage.fortified)return null;const key=by+'|'+G.date+'|'+(G.front.turn||0)+'|'+Combat.revision,memo=this._slow||(this._slow={});if(memo[by]?.key===key)return memo[by].band;
  const pace=this.rate(by),band=Combat.contactBand(by,2500,j=>Frontage.slowdown(j,G.front.tags[Front.own[j]],pace));memo[by]={key,band};return band;},
 // Distance by land through hostile cells from the nearest supplied friendly
 // cell, siege time and total days for one town.
 estimate(t,by,band){
  if(!t||!Front.ensure())return null;const c=Combat.anchor(t);if(c<0)return null;
  const owner=Operations.owner(t),side=Front.side(by);if(side.has(owner))return {name:t.name,pop:t.pop||0,held:true,days:0,km:0};
  if(!Game.enemies(by).includes(owner))return null;
  band=band||Combat.contactBand(by,220);let km=band.dist[c];
  // Beyond the near band: the same search over the whole map, once per turn, so
  // a far city (Львов, Одесса) gets its distance instead of «no land route».
  if(!Number.isFinite(km)){const key=by+'|'+G.date+'|'+(G.front.turn||0)+'|'+(G.front.caps||[]).length+'|'+Front.own.length;if(this._wide?.key!==key)this._wide={key,band:Combat.contactBand(by,2500)};km=this._wide.band.dist[c];}
  if(!Number.isFinite(km))return {name:t.name,pop:t.pop||0,km:null,days:Infinity,approach:Infinity,siege:0,unreachable:true};
  let balance=1;try{balance=Military.combatBalance(by,owner,t).multiplier||1;}catch(_){}
  const slow=this.slow(by),effective=slow&&Number.isFinite(slow.dist[c])?Math.max(km,slow.dist[c]):km;
  const speed=Math.max(.3,this.rate(by)*Math.max(.35,Math.min(1.8,balance))),approach=effective/speed;
  let siege=0;if((t.pop||0)>=8000){const rec=(G.front.siege||{})[Front.norm(t.name)],need=rec&&rec.by===by?Math.max(0,rec.need-rec.progress):Combat.siegeNeed(t,by);siege=need/Math.max(.15,Combat.siegePower(by,t,{type:'capture'}));}
  return {name:t.name,pop:t.pop||0,owner,km:Math.round(km),approach:Math.max(0,Math.round(approach)),siege:Math.round(siege),days:Math.max(1,Math.round(approach+siege))};
 },
 // Key enemy towns a side could aim at, nearest and largest first.
 reach(by,limit=8){
  if(!Front.ensure()||!Game.enemies(by).length)return [];
  const band=Combat.contactBand(by,220),en=new Set(Game.enemies(by)),rows=[];
  for(const t of Operations.towns()){if((t.pop||0)<15000||/^Город\s|[іїєґІЇЄҐ]/.test(t.name))continue;const c=Combat.anchor(t);if(c<0||!en.has(G.front.tags[Front.own[c]])||!Number.isFinite(band.dist[c])||band.dist[c]>200)continue;const e=this.estimate(t,by,band);if(e&&!e.unreachable)rows.push(e);}
  const score=e=>e.days-Math.log10(Math.max(1e4,e.pop))*6;
  return rows.sort((a,b)=>score(a)-score(b)).slice(0,limit);
 },
 line(e,days){const pop=e.pop>=1e6?(e.pop/1e6).toFixed(1).replace('.',',')+' млн':Math.round(e.pop/1000)+' тыс.';
  const verdict=e.days<=days?`взятие возможно примерно за ${e.days} дн.`:e.approach<=days?`за период — подступы и штурм (нужно ~${e.days} дн.)`:`за период недостижим (нужно ~${e.days} дн.)`;
  return `${e.name} (${pop}) — ${e.km} км, подход ~${e.approach} дн.${e.siege?', штурм ~'+e.siege+' дн.':''}: ${verdict}`;},
 // Prompt table: the player's side and the main threats against it.
 brief(days){
  try{if(!Front.ensure())return '';const me=G.player,foes=Game.enemies(me);if(!foes.length)return '';
   days=Math.max(1,days||7);const key=TurnFlow.sideKey(me),sides=[me,...new Set(foes.map(t=>TurnFlow.sideKey(t)))].filter((t,i,a)=>a.indexOf(t)===i&&G.C[t]).slice(0,3);
   const rows=sides.map(by=>{const list=this.reach(by,by===me?8:5);if(!list.length)return '';return `${Game.cn(by)}${by===me?'':' (угрозы)'}, темп ~${this.rate(by).toFixed(1).replace('.',',')} км/сут: `+list.map(e=>this.line(e,days)).join('; ');}).filter(Boolean);
   return rows.length?`ДОСТИЖИМОСТЬ ЗА ПЕРИОД (${days} дн.; расчёт движка по карте, снабжению и гарнизонам — опора для plan; не объявляй взятым то, что «недостижимо»):\n${rows.join('\n')}`:'';
  }catch(e){console.warn('Tempo',e);return '';}
 },
 // The model's concept of the period (plan: 2–3 main thrusts per side). The
 // engine keeps it only to concentrate its own continuation pushes on those
 // axes instead of smearing the effort over every region of a broad order.
 setPlan(rows,from,to){
  if(!G.front)return null;const out=[];
  for(const x of Array.isArray(rows)?rows.slice(0,8):[]){const by=x&&Game.tag(x.by),t=by&&x.target?Front.find(String(x.target)):null;if(!t||!G.C[by])continue;if(!out.some(o=>o.by===by&&o.target===t.name))out.push({by,target:t.name,lon:t.lon,lat:t.lat,axis:String(x.axis||'').slice(0,80)});}
  // 2.0 beta 20: an answer with a plan means the host decided for every side (EnemyAI.hostLeads).
  if(out.length||Array.isArray(rows)&&rows.length)G.front.weekPlan={from,to,rows:out,host:true};else delete G.front.weekPlan;return G.front.weekPlan||null;
 },
 focus(by,date){const w=G.front?.weekPlan;if(!w||!(date>w.from&&date<=w.to))return null;const rows=w.rows.filter(r=>r.by===by).slice(0,3);return rows.length?rows:null;},
 // Per-order engine precheck for the prompt: what the engine will refuse or
 // cannot reach this period, so the story does not promise it.
 precheck(acts,days){
  try{if(!Front.ensure())return '';days=Math.max(1,days||7);const rows=[],me=G.player;
   const P=G.strikePins,pins=P&&P.turn===G.turn&&P.date===G.date&&Array.isArray(P.rows)?P.rows:[];let pinned=false;
   (acts||[]).forEach((a,i)=>{const t=String(a?.t||'');if(!t)return;const notes=[];
    // 2.0 beta 5: the strike outcome is already rolled (Intelligence.forecast).
    const own=pins.filter(p=>p.n===i+1&&p.text===t);
    if(own.length){const name=p=>(p.name||p.place||'цель')+(p.report?' (по донесению разведки)':''),list=r=>[...new Set(r.map(name))].slice(0,12).join('; ');
     const hit=own.filter(p=>!p.error&&p.success),miss=own.filter(p=>!p.error&&!p.success),err=own.filter(p=>p.error);
     if(hit.length)notes.push('удар — поражение подтвердится: '+list(hit));
     if(miss.length)notes.push('удар — поражение НЕ подтвердится (ПВО, РЭБ, промахи): '+list(miss));
     for(const p of err.filter((p,k)=>err.findIndex(q=>q.error===p.error)===k))notes.push(p.thirdParty?`${p.place} — территория государства «${Game.cn(p.thirdParty)}», с которым нет войны: движок удар не выполнит; не описывай удар и реакцию на него как состоявшиеся`:`удар не будет нанесён (${String(p.error).replace(/[.\s]+$/,'').toLowerCase()}) — не описывай его как состоявшийся`);
     if(hit.length||miss.length)pinned=true;}
    // 2.0 beta 6: a condition on figures is checked by the engine after the turn,
    // not narrated as met (corpus #5, conditional-08: «если курс упадёт ниже 120»).
    const cond=typeof Intent!=='undefined'&&Intent.statCondition?(t.match(/^\s*(?:если|когда|как\s+только|при\s+условии(?:,?\s+что)?|в\s+случае(?:,?\s+если)?)\s+([^,;:—]+)/iu)||t.match(/[,;]\s*(?:если|когда|как\s+только|при\s+условии(?:,?\s+что)?|в\s+случае(?:,?\s+если)?)\s+([^,;:.—]+)/iu)):null,q=cond?Intent.statCondition(cond[1]):null;
    if(q){const L=Intent.statLabel(q),now=q.now!=null?`сейчас ${L.fmt(q.now)}${L.unit}`:'текущее значение — в расчёте движка';
     notes.push(Intent.conditionMet({type:'stat',...q})?`условие по показателю (${L.text}) уже выполнено (${now}) — приказ исполняется в этом ходу`:`условие по показателю (${L.text}; ${now}) проверит движок по итогам хода — в этом ходу приказ не исполняется: опиши подготовку мер, не их введение, и не называй значения показателей вне расчёта движка`);}
    // 2.0 beta 7: any other condition counts only on saved facts at the start of the
    // turn: Turkey closing the straits in this issue's events opens the order next
    // turn, not this one (corpus #6, conditional-06).
    else if(cond&&!/^(?:это\s+)?(?:потребуется|понадобится|нужно|необходим|будет\s+(?:нужно|необходимо)|возможно|получится|удастся|позволит)/iu.test(cond[1].trim())){const c0=Intent.contract?.(a);
     if(!(c0&&Intent.ready(c0)))notes.push(`условие «${cond[1].trim()}» засчитывается только по сохранённым фактам на начало хода (condition_reviews): если оно наступит лишь в событиях этого выпуска, в results напиши, что приказ вступит в силу со следующего хода, и опиши подготовку, а не начало исполнения`);}
    if(typeof Intent!=='undefined'&&(a.projectCommand||Intent.contract?.(a))){if(notes.length)rows.push(`${i+1}. ${notes.join('; ')}`);return;}
    if(!own.length&&typeof Intelligence!=='undefined'&&Intelligence.strikeOrder(t)){
     const f=Intelligence.foreign?.(t)||TurnFlow.targets(t).map(x=>({t:x,owner:Operations.owner(x)})).find(x=>x.owner&&x.owner!==me&&!Front.side(me).has(x.owner)&&!Game.enemies(me).includes(x.owner));
     if(f)notes.push(`${f.t.name} — территория государства «${Game.cn(f.owner)}», с которым нет войны: движок удар не выполнит; не описывай удар и реакцию на него как состоявшиеся`);}
    else if(/взять|возьм|захват|окруж|штурм|наступ|освобод|прорв|выйти\s+к|дойти|коридор|продолж|продвин|занять|овладе|развива|пробить|отрез|перерез/i.test(t)&&!/не\s+(?:наступ|атак|штурм)|отвест|отступ|оборон|останов|прекрат|приостанов|отмен|переговор/i.test(t)){
     // «Наступать везде»: which larger towns the period really allows.
     if(/везде|повсеместн|по\s+всему\s+фронту|на\s+всех\s+направлени|всем\s+фронтом|на\s+вс[её]м\s+фронте|по\s+всей\s+линии/i.test(t)){const ok=this.reach(me,16).filter(e=>e.days<=days).map(e=>e.name);
      notes.push(`наступление по всему фронту делит силы: из городов от 15 тыс. жителей за ${days} дн. досягаемы только ближние${ok.length?' ('+ok.slice(0,6).join(', ')+')':' — таких нет'}, и не все сразу; дальние города — только продвижение и выход на подступы, не объявляй их взятыми`);}
     for(const x of TurnFlow.targets(t).slice(0,4)){const e=this.estimate(x,me);if(!e)continue;
      if(e.held)notes.push(`${x.name} уже под контролем вашей стороны — нового взятия не будет`);
      else if(e.unreachable)notes.push(`${x.name}: нет сухопутного пути с текущей линии фронта`);
      else if(e.days>days){
       // A far goal is still a direction: say how far the troops can get.
       // 2.0 beta 6: the same movement budget the map uses (Frontage.apply);
       // an open route runs at 70–100 % of it (corpus #5, ground-10: Львов).
       const budget=this.budget(x,me,days),hi=Math.min(e.km,Math.round(budget)),lo=Math.min(hi,Math.round(.7*budget)),left=Math.max(0,e.km-hi),far=Math.max(0,e.km-lo),span=(a,b)=>a===b?`~${a}`:`~${a}–${b}`;
       notes.push(`${x.name}: ~${e.km} км, нужно ~${e.days} дн. с учётом штурма — за ${days} дн. не взять; `+(far<=30?`за период реален выход на подступы и начало штурма`:`за период реально продвижение ${span(lo,hi)} км (до города останется ${span(left,far)} км)`)+` — так и опиши, без «невыполнимо» и без других расстояний`);}}}
    if(notes.length)rows.push(`${i+1}. ${notes.join('; ')}`);
   });
   if(pinned)rows.push('Удары игрока: исход уже рассчитан движком. По подтверждённым целям опиши поражение именно этих объектов; по неподтверждённым — пуск и неясный итог (перехват ПВО, промах, «результаты уточняются») без слов «поражён», «уничтожен», «пожар», «детонация»; другие объекты и города как поражённые не называй; strike_targets для этих приказов не нужны.');
   return rows.length?`ПРОВЕРКА ПРИКАЗОВ ДВИЖКОМ (расчёт по карте и правилам; results и events не должны ему противоречить):\n${rows.join('\n')}`:'';
  }catch(e){console.warn('Tempo.precheck',e);return '';}
 },
 // The movement budget of one operation toward the town this period, as the
 // map computes it (Frontage.apply): phase and readiness, quality against the
 // defender, intelligence and the side's logistics and fatigue.
 budget(t,by,days){if(!t||!Front.ensure())return 0;const owner=Operations.owner(t);let b=1,i=1,m=1;
  try{b=Military.combatBalance(by,owner,t).multiplier||1;}catch(_){}
  try{if(typeof Intelligence!=='undefined')i=Intelligence.modifier(by,t,G.date)||1;}catch(_){}
  try{if(typeof Strategy!=='undefined')m=Strategy.movement(by,t,G.date).multiplier||1;}catch(_){}
  return Math.max(0,Front.advanceKm(by,Math.max(1,days||7),{})*b*i*m);},
 // Short explanation for a claim the map did not confirm.
 why(t,by,days){const e=this.estimate(t,by);if(!e||e.held)return '';if(e.unreachable)return `${t.name}: нет сухопутного выхода к городу с текущей линии фронта.`;
  // 2.0 beta 6: a far town is not «на подступах» either (corpus #5, ground-09: Мелитополь, 172 км).
  if(e.days>days&&e.km>40)return `${t.name}: до города около ${e.km} км — за ${days} дн. не взять, войска к нему ещё не вышли.`;
  return e.days>days?`${t.name}: до города около ${e.km} км и ~${e.days} дн. с учётом штурма — за ${days} дн. не взять.`:`${t.name}: город не пал за период — штурм продолжается.`;}
};
