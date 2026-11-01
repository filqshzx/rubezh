// Tempo v1: what each side can physically reach in the coming period.
// The same numbers go to the model before it writes the week's plan and are
// used afterwards to explain a cut claim («до Херсона 9 дней»). Read-only.
const Tempo={
 // Movement budget of a side in km per day on its current front (phase,
 // readiness, fuel and rail; quality against the defender comes per target).
 rate(by){if(!Front.ensure())return 0;const key=by+'|'+G.date+'|'+(G.front.turn||0);if(this._rate?.key===key)return this._rate.v;const v=Math.max(.3,Front.advanceKm(by,7,{})/7);this._rate={key,v};return v;},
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
  const speed=Math.max(.3,this.rate(by)*Math.max(.35,Math.min(1.8,balance))),approach=km/speed;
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
  if(out.length)G.front.weekPlan={from,to,rows:out};else delete G.front.weekPlan;return G.front.weekPlan||null;
 },
 focus(by,date){const w=G.front?.weekPlan;if(!w||!(date>w.from&&date<=w.to))return null;const rows=w.rows.filter(r=>r.by===by).slice(0,3);return rows.length?rows:null;},
 // Per-order engine precheck for the prompt: what the engine will refuse or
 // cannot reach this period, so the story does not promise it.
 precheck(acts,days){
  try{if(!Front.ensure())return '';days=Math.max(1,days||7);const rows=[],me=G.player;
   (acts||[]).forEach((a,i)=>{const t=String(a?.t||'');if(!t||typeof Intent!=='undefined'&&(a.projectCommand||Intent.contract?.(a)))return;const notes=[];
    if(typeof Intelligence!=='undefined'&&Intelligence.strikeOrder(t)){
     const f=Intelligence.foreign?.(t)||TurnFlow.targets(t).map(x=>({t:x,owner:Operations.owner(x)})).find(x=>x.owner&&x.owner!==me&&!Front.side(me).has(x.owner)&&!Game.enemies(me).includes(x.owner));
     if(f)notes.push(`${f.t.name} — территория государства «${Game.cn(f.owner)}», с которым нет войны: движок удар не выполнит; не описывай удар и реакцию на него как состоявшиеся`);}
    else if(/взять|возьм|захват|окруж|штурм|наступ|освобод|прорв|выйти\s+к|дойти/i.test(t)&&!/не\s+(?:наступ|атак|штурм)|отвест|отступ|оборон|останов|прекрат|приостанов|отмен/i.test(t)){
     for(const x of TurnFlow.targets(t).slice(0,4)){const e=this.estimate(x,me);if(!e)continue;
      if(e.held)notes.push(`${x.name} уже под контролем вашей стороны — нового взятия не будет`);
      else if(e.unreachable)notes.push(`${x.name}: нет сухопутного пути с текущей линии фронта`);
      else if(e.days>days){
       // A far goal is still a direction: say how far the troops can get.
       // Movement on the map runs at about half the paper rate (terrain, rivers, frontage).
       const step=Math.min(e.km,Math.round(.55*e.km*days/Math.max(1,e.approach))),left=Math.max(0,e.km-step);
       notes.push(`${x.name}: ~${e.km} км, нужно ~${e.days} дн. с учётом штурма — за ${days} дн. не взять; `+(left<=30?`за период реален выход на подступы и начало штурма`:`за период реально продвижение ~${step} км (останется ~${left} км)`)+` — так и опиши, без «невыполнимо»`);}}}
    if(notes.length)rows.push(`${i+1}. ${notes.join('; ')}`);
   });
   return rows.length?`ПРОВЕРКА ПРИКАЗОВ ДВИЖКОМ (расчёт по карте и правилам; results и events не должны ему противоречить):\n${rows.join('\n')}`:'';
  }catch(e){console.warn('Tempo.precheck',e);return '';}
 },
 // Short explanation for a claim the map did not confirm.
 why(t,by,days){const e=this.estimate(t,by);if(!e||e.held)return '';if(e.unreachable)return `${t.name}: нет сухопутного выхода к городу с текущей линии фронта.`;
  return e.days>days?`${t.name}: до города около ${e.km} км и ~${e.days} дн. с учётом штурма — за ${days} дн. не взять.`:`${t.name}: город не пал за период — штурм продолжается.`;}
};
