// Player-facing reports use committed outcomes. Diagnostic rejection strings stay
// in the save for debugging and never become a fictional combat explanation.
const WarReport={
 concise(r,issue){
  if(!r||r.kind==='strike'||!r.text||r.text.length<=430)return r;
  const order=issue.acts?.[r.n-1]||'';if(!Operations.offensive(order))return r;
  const scope=this.scope(issue,order),rows=[...new Map((issue.front||[]).filter(scope).map(c=>[Front.norm(this.bare(c.n)),c])).values()];
  if(!rows.length)return r;
  const captured=rows.filter(c=>c.state==='captured'),encircled=rows.filter(c=>c.state==='encircled'),moving=rows.filter(c=>['advancing','assault'].includes(c.state)),parts=[];
  if(captured.length)parts.push(`Занято пунктов: ${captured.length} (в том числе ${captured.slice(0,2).map(c=>this.bare(c.n)).join(', ')}).`);
  if(encircled.length)parts.push(`Окружено гарнизонов: ${encircled.length}.`);
  if(moving.length){const way=this.approach(moving),n=way.assault.length+way.near.length;if(n)parts.push(`Бои и штурм — ${n} ${this.plural(n,['направление','направления','направлений'])}.`);if(way.far.length)parts.push(`Продвижение к дальним целям — ${way.far.length} ${this.plural(way.far.length,['направление','направления','направлений'])}.`);if(way.landing.length)parts.push(`Высадка (плацдарм на берегу): ${way.landing.map(c=>this.bare(c.n)).slice(0,2).join(', ')}.`);}
  const held=new Set(captured.map(c=>Front.norm(c.n))),failed=new Set((issue.frontRejected||[]).filter(scope).filter(f=>!held.has(Front.norm(f.place))&&!/уже под контролем/.test(f.reason||f.error||'')).map(f=>Front.norm(f.place)));
  if(failed.size)parts.push(`${failed.size} ${this.plural(failed.size,['участок не продвинулся','участка не продвинулись','участков не продвинулись'])}: намеченные рубежи не достигнуты.`);
  if(!parts.length)return r;
  r.details=r.details||r.text;r.text=parts.join(' ');return r;
 },
 // The model's verdict stands unless it claims more than the map shows. Then
 // the verdict follows the map; sentences claiming the whole goal («Операция
 // полностью выполнена», «Город взят» without a name) are cut and the
 // engine's facts are said instead.
 overclaim(r,issue,facts,factText,details){
  const rank={'провал':0,'частично':1,'успех':2},said=/усп/i.test(r.ok)?'успех':/част/i.test(r.ok)?'частично':/пров|ошиб/i.test(r.ok)?'провал':null;
  if(said!=null&&rank[said]<=rank[facts]){r.ok=said;return false;}
  r.ok=facts;if(said==null||!r.text)return false;
  const full=/полност|вс[её]\s+(?:выполн|сделан|достигнут)|все\s+(?:цели|задачи|рубежи)|в\s+полном\s+объ[её]ме|успешно\s+(?:заверш|выполн)|(?:задач[аи]|приказ)\s+выполнен|цел[ьи]\s+достигнут/i;
  // 2.0 beta 9: «за неделю штурмом взят быть не мог», «задача выполнена не полностью» —
  // a denial claims nothing (scenario run #1, stop-01: the denial was cut).
  const denied=x=>/(?<![\p{L}])не\s+(?:полност|в\s+полном|вс[еёя](?![\p{L}]))|(?<![\p{L}])не\s+(?:\S+\s+){0,3}?(?:взят|взял|взять|захват|захвач|занят|заня|освобо|овлад|окруж|блокир|пал|сомкн|выполн|достигнут|достичь)|(?:взят|взять|захвачен|занят|окружен|окружён|выполнен|достигнут)\S*\s+(?:\S+\s+){0,2}?не\s+(?:мог|смог|удал|получ|был)|(?:невозможн|нереальн)\S*\s+(?:\S+\s+){0,3}?(?:взят|взять|захват|занять|окруж)/iu.test(x);
  const parts=String(r.text).split(/(?<=[.!?])\s+|\n+/),bad=x=>!denied(x)&&(full.test(x)||TurnFlow.claim(x)&&!TurnFlow.targets(x).length&&/взят|взял|захвач|захват|заня[лт]|освобо|пал[аи]?\b|сомкн|окруж/i.test(x)),keep=parts.filter(x=>!bad(x));
  if(keep.length===parts.length)return false;
  r.reportedText=r.reportedText||r.text;
  r.text=TurnFlow.amend(keep.join(' '),(facts==='провал'?'приказ не выполнен.':'приказ выполнен частично.')+(factText?' '+factText:''));r.engineFix=true;
  const i=factText?details.indexOf(factText):-1;if(i>=0)details.splice(i,1);
  TurnFlow.note(issue,{kind:'order',n:r.n,what:'приказ '+r.n,asked:parts.filter(bad).join(' ').slice(0,200),applied:facts,reason:factText||'цели приказа достигнуты не полностью'});
  return true;
 },
 forces(tag){return ({RUS:'российские войска',UKR:'украинские войска',DPR:'подразделения ДНР',LPR:'подразделения ЛНР'})[tag]||'войска государства «'+Game.cn(tag)+'»';},
 reason(r){
  const s=typeof r==='string'?r:String(r?.reason||r?.error||'');
  if(/неизвестный|пункт не найден|цель вне/i.test(s))return 'Штаб уточняет район и исходные позиции для операции.';
  if(/участок уже под контролем/i.test(s))return 'Участок уже под контролем этой стороны — наступать там не требовалось.';
  if(/уже под контролем/i.test(s))return 'Город уже под контролем этой стороны — повторный штурм не требовался.';
  if(/исключает/i.test(s))return 'Этот пункт исключён вашим приказом: наступление на него не велось.';
  if(/остановил наступление/i.test(s))return 'Наступление на этом направлении остановлено вашим приказом.';
  if(/нет действующего приказа/i.test(s))return 'Наступление не велось: на это направление не было действующего приказа.';
  if(/нейтраль|недружествен/i.test(s))return 'Для выхода к цели потребовалось бы пересечь территорию другой стороны.';
  if(/источник|снабжаем/i.test(s))return 'Развернуть наступление помешали проблемы с выходом на исходные позиции и снабжением.';
  if(/маршрут|проходим/i.test(s))return 'Соединения не смогли выйти к намеченному рубежу по доступным путям.';
  if(/местност/i.test(s))return 'За отведённое время соединения не вышли к намеченному рубежу.';
  if(/регион|област|полный контроль/i.test(s))return 'В части региона остаются позиции противника.';
  return 'Намеченные территориальные цели за этот период не достигнуты.';
 },
 // Захват без явного статуса (десант, прямой захват) — по фактическому владельцу.
 capState(c){if(c.state)return c.state;const t=Front.find(c.n),own=t&&typeof Operations!=='undefined'?Operations.owner(t):null,mine=own&&Front.side(c.by).has(own);return mine?'captured':c.type==='landing'?'landing':null;},
 describe(t,by,status,reason){
  const name=t.name||t.n,kind=t.pop===0?'объект':t.pop>=20000?'город':'населённый пункт',acc=kind==='объект'?'объектом':kind==='город'?'городом':'населённым пунктом';
  if(status==='captured')return `${name}: ${this.forces(by)} установили контроль над ${acc}.`;
  if(status==='encircled')return `${name}: сухопутные пути снабжения гарнизона перекрыты. Защитники продолжают удерживать ${kind}.`;
  if(status==='assault'){const s=typeof Combat==='undefined'?null:Combat.siegeInfo(t);const dur=s&&s.days>=7?` Штурм идёт ${this.weekWord(s.days)}.`:'';
   return `${name}: на подступах продолжаются бои. Гарнизон удерживает ${kind} и сохраняет пути снабжения.${dur}`;}
  if(status==='landing')return `${name}: ${this.forces(by)} высадили десант и закрепляются на плацдарме. ${this.cap(kind)} пока остаётся у обороняющихся.`;
  if(status==='advancing')return `${name}: ${this.forces(by)} продвинулись на подступах. Намеченный ${kind} пока остаётся у обороняющихся.`;
  return `${name}: обороняющиеся сохранили контроль над ${acc}.`+(reason?' '+this.reason(reason):'');
 },
 // "третью неделю" instead of a bare number of days in the newspaper.
 cap(s){s=String(s||'');return s.charAt(0).toUpperCase()+s.slice(1);},
 weekWord(days){const w=Math.max(1,Math.round(days/7));const forms=['первую','вторую','третью','четвёртую','пятую','шестую','седьмую','восьмую'];return (forms[w-1]||(w+'ю'))+' неделю';},
 title(name,status){return (status==='captured'?'Установлен контроль: ':status==='encircled'?'Окружение: ':status==='assault'?'Бои на подступах: ':status==='advancing'?'Продвижение: ':status==='landing'?'Десант: ':'Обстановка: ')+name;},
 text(s,by,date,issue){
  if(!TurnFlow.claim(s))return this.clean(s);
  // Only territorial claims need a rewrite. Keep the rest of the news story,
  // and never turn background place names into a list of unchanged garrisons.
  return String(s).split(/(?<=[.!?])\s+|\n+/).map(sentence=>{
   if(!TurnFlow.claim(sentence))return this.clean(sentence);
   const targets=TurnFlow.targets(sentence);
   if(!targets.length)return 'Существенных территориальных изменений на этом направлении не зафиксировано.';
   // A town taken later in the same period is still being fought for on this
   // date: never call it "held by the defenders" next to the capture note.
   const takenLater=t=>issue&&date&&date<(issue.to||'')&&(issue.front||[]).some(c=>c.state==='captured'&&Front.norm(c.n)===Front.norm(t.name)&&Front.side(by||G.player).has(c.by)&&c.date>date);
   const states=targets.map(t=>{const status=TurnFlow.statusAt(t,by,date).status;return {t,status:status!=='captured'&&takenLater(t)?'advancing':status};});
   // Предложение ИИ, которое карта полностью подтверждает (город взят в этом
   // периоде или действительно окружён), остаётся живым текстом без шаблона.
   const siege=/осад|окруж|кольц/i.test(sentence)&&!/взят|взял|падени|капитул|захват|контрол/i.test(sentence),need=siege?'encircled':'captured';
   const fresh=t=>!issue||(issue.front||[]).some(c=>Front.norm(c.n)===Front.norm(t.name)&&(c.state||'captured')===need&&Front.side(by||G.player).has(c.by));
   if(states.every(x=>x.status===need&&fresh(x.t)))return this.clean(sentence);
   if(states.length>2&&states.every(x=>x.status==='inactive'))return 'Заявленные территориальные цели пока не достигнуты; линия контроля на этих участках существенно не изменилась.';
   return states.slice(0,3).map(({t,status})=>this.describe(t,by||G.player,status,(issue?.frontRejected||[]).find(r=>Front.norm(r.place)===Front.norm(t.name)))).join(' ');
  }).join(' ');
 },
 clean(s){
  // Known identifiers can have arbitrary names. Resolve these before generic
  // fallbacks, including completed projects restored from older saves.
  s=String(s||'').replace(/\s*\[(?:разведка|операция):[^\]]+\]/gi,'');
  if(typeof G!=='undefined'&&G){for(const p of [...(G.procs||[]),...(G.procHistory||[])]){
   if(!p.id||!p.title||p.title===p.id||!/[a-z]/i.test(p.id))continue;
   const escaped=String(p.id).replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
   const title=String(p.title).replace(/\bp_[a-z0-9_]+\b/gi,'программа');
   s=s.replace(new RegExp('(?<![a-z0-9_])'+escaped+'(?![a-z0-9_])','gi'),()=>title);
  }}
  s=String(s||'')
   // LLMs occasionally expose internal project identifiers in otherwise
   // player-facing prose. Translate them before any message/report is stored.
   .replace(/\bp_(?:tech|technology)[a-z0-9_]*\b/gi,'военные технологии')
   .replace(/\bp_(?:combat|adapt|experience)[a-z0-9_]*\b/gi,'боевой опыт')
   .replace(/\bp_(?:training|train)[a-z0-9_]*\b/gi,'подготовка войск')
   .replace(/\bp_(?:logistics|supply)[a-z0-9_]*\b/gi,'военное снабжение')
   .replace(/\bp_[a-z0-9_]+\b/gi,'военная программа')
   .replace(/\b(?:military_projects|response_format|json_object|advanceKm|Front\.applyTurn)\b/gi,'')
   .replace(/захват и окружение не подтверждены боевой сеткой/gi,'населённый пункт остался у обороняющихся')
   .replace(/захват и полное окружение не подтверждены/gi,'оборона населённого пункта продолжает действовать')
   .replace(/контроль подтверждён для (RUS|UKR|DPR|LPR)/g,(_,tag)=>this.forces(tag)+' удерживают населённый пункт')
   .replace(/сухопутное окружение подтверждено, город удерживает [^.]+/g,'гарнизон окружён и продолжает удерживать город')
   .replace(/по результату применения операции к карте\.?/gi,'')
   .replace(/по сетке контроля/gi,'')
   .replace(/Контроль над целью и полное окружение не подтверждены\./gi,'Намеченная цель пока остаётся у обороняющихся.')
   .replace(/Завершение не подтверждено боевой сеткой\./gi,'Операция продолжается.')
   .replace(/Полное окружение не подтверждено\./gi,'Сухопутная связь с тылом сохраняется.');
  // Old engine wording leaked into a story: only its sentences go (scenario run
  // #1, news-01: a whole economic story became «обороняющиеся сохранили позиции»).
  const leak=/боев.{0,12}сетк|боевым движком|ИИ сообщил|соответствующая операция не|сообщени[ея][^.!?]{0,80}требует подтверждения боев/i;
  if(leak.test(s)){const rest=s.split(/(?<=[.!?])\s+|\n+/).filter(x=>x.trim()&&!leak.test(x)).join(' ').trim();
   return rest||(/боев.{0,12}сетк|боевым движком|наступ|штурм|оборон|войск|гарнизон|город|фронт|окруж|захват|взят/i.test(s)?'Обороняющиеся сохранили свои позиции; намеченная цель пока не достигнута.':'Подробности уточняются.');}
  return s.trim();
 },
 scope(issue,order,decision=null){
  if(/по всей линии|везде|на всех направлениях|на вс[её]м фронте|по всему фронту|вдоль всего фронта/i.test(order))return op=>!op.by||Front.side(G.player).has(op.by);
  const n=Front.norm(order),regions=Game.regions.filter(r=>!r.whole&&/област|направлен|участ/.test(String(order))&&n.includes(Front.norm(r.n.replace(/ область| край/g,'').replace(/(?:ская|цкая|ский|цкий)$/,''))));
  const targets=TurnFlow.targets(order),names=new Set(targets.map(t=>Front.norm(t.name))),ids=new Set(regions.map(r=>r.id));
  // 2.0 beta 9: towns taken in the areas of the order's own ground decision are
  // its progress on the way to the goal (scenario run #1, stop-01: Слатине taken
  // on the push to Харьков, the verdict said «провал»).
  const push=decision&&decision.kind==='ground'&&decision.mode==='execute'&&!decision.cancel&&!decision.pending&&!['defend','withdraw'].includes(decision.groundType),area=new Set(push?(decision.regions||[]).filter(id=>typeof id==='string'):[]);
  const regionOf=name=>{const t=Front.find(name);return t?Front.F.regs[Front.reg[Combat.anchor(t)]]:null;};
  return op=>{
   if(op.by&&!Front.side(G.player).has(op.by))return false;
   const name=this.bare(op.n||op.place);
   if(ids.size){const t=Front.find(name);if(!t)return false;return ids.has(Front.F.regs[Front.reg[Combat.anchor(t)]]);}
   if(!names.size||names.has(Front.norm(name)))return true;
   return area.size>0&&area.has(regionOf(name));
  };
 },
 // Several object lines share sentences («Ремонтные службы приступают к
 // восстановлению.»): such a sentence is said once, after the list.
 merge(texts){
  const parts=(texts||[]).map(t=>String(t||'').trim()).filter(Boolean).map(t=>t.split(/(?<=[.!?])\s+/).filter(Boolean));
  const count=new Map();for(const p of parts)for(const x of new Set(p.map(x=>x.trim().toLowerCase())))count.set(x,(count.get(x)||0)+1);
  const common=[],out=[];
  for(const p of parts){const keep=[];for(const x of p){const k=x.trim().toLowerCase();if(count.get(k)>1&&!/^[^.:]{1,90}:/.test(x)){if(!common.some(c=>c.toLowerCase()===k))common.push(x.trim());}else keep.push(x.trim());}if(keep.length)out.push(keep.join(' '));}
  return [...out,...common].join(' ');
 },
 // «Продвижение: Авдеевка», «Первый фланг: Купянск» → the town.
 bare(name){return String(name||'').replace(/^[^:]{1,40}:\s*/,'').trim();},
 plural(n,forms){const a=Math.abs(n)%100,b=a%10;return forms[a>10&&a<20?2:b===1?0:b>=2&&b<=4?1:2];},
 // Engine facts of a ground order in one short paragraph, for the details view.
 facts(issue,order,decision=null){
  const scope=this.scope(issue,order,decision),ops=(issue.front||[]).filter(scope),failed=(issue.frontRejected||[]).filter(scope);
  // One line per town: «Продвижение: Авдеевка» and «Первый фланг: Купянск» are
  // the towns themselves; the furthest state of a town wins.
  const rank={captured:5,encircled:4,assault:3,landing:2,advancing:1},state=c=>this.capState(c),parts=[];
  const unique=new Map();for(const c of ops){const k=Front.norm(this.bare(c.n)),old=unique.get(k);if(!old||(rank[state(c)]||0)>=(rank[state(old)]||0))unique.set(k,c);}
  const rows=[...unique.values()];
  const captured=rows.filter(c=>state(c)==='captured'),encircled=rows.filter(c=>state(c)==='encircled'),moving=rows.filter(c=>['advancing','assault','landing'].includes(state(c)));
  const list=a=>a.slice(0,4).map(c=>c.label||this.bare(c.n)).join(', ')+(a.length>4?` и ещё ${a.length-4}`:'');
  // 2.0 beta 15 (scenario run #7, reward-01): «Под контролем: Мелитополь,
  // Токмак, Васильевка» while Токмак and Васильевка were lost later the same
  // week. A town the enemy took after this order took it is named as lost.
  const all=issue.front||[],lost=captured.filter(c=>{const k=Front.norm(this.bare(c.n)),at=all.indexOf(c);return all.some((f,j)=>j>at&&Front.norm(this.bare(f.n))===k&&f.by!==c.by&&typeof Game!=='undefined'&&Game.enemies(c.by).includes(f.by)&&state(f)==='captured');}),held=captured.filter(c=>!lost.includes(c));
  if(held.length)parts.push(`Под контролем: ${list(held)}.`);
  if(lost.length)parts.push(lost.length===1?`Взят, но к концу периода потерян: ${list(lost)}.`:`Взяты, но к концу периода потеряны: ${list(lost)}.`);
  if(encircled.length)parts.push(`В окружении: ${list(encircled)}.`);
  // «Бои» only where the troops are: a far goal is a direction with the distance left.
  const way=this.approach(moving);
  if(way.landing.length)parts.push(`Высадка (плацдарм на берегу): ${list(way.landing)}.`);
  if(way.assault.length)parts.push(`Штурм: ${list(way.assault)}.`);
  if(way.near.length)parts.push(`Бои на подступах: ${list(way.near)}.`);
  if(way.far.length)parts.push(`Продвижение к целям: ${list(way.far)}.`);
  // A town already held is not a stalled sector.
  const done=new Set([...captured,...encircled,...moving].map(c=>Front.norm(this.bare(c.n)))),outstanding=[...new Map(failed.filter(f=>!done.has(Front.norm(this.bare(f.place)))&&!/уже под контролем/i.test(f.reason||f.error||'')).map(f=>[Front.norm(this.bare(f.place)),f])).values()];
  if(outstanding.length===1)parts.push(`${this.bare(outstanding[0].place)}: ${this.reason(outstanding[0])}`);
  else if(outstanding.length>1)parts.push(`${outstanding.length} ${this.plural(outstanding.length,['участок не продвинулся','участка не продвинулись','участков не продвинулись'])}: ${this.reason(outstanding[0])}`);
  return {text:parts.join(' '),captured,lost,encircled,moving,outstanding,unique};
 },
 // Moving operations by distance: a landing, an assault, fighting on the
 // approaches (≤30 km left) and far goals with the distance still to go.
 approach(moving){
  const out={landing:[],assault:[],near:[],far:[]};
  for(const c of moving||[]){const st=this.capState(c);
   if(c.type==='landing'||st==='landing'){out.landing.push(c);continue;}
   if(st==='assault'){out.assault.push(c);continue;}
   const name=this.bare(c.n),t=Front.find(name);let e=null;try{e=t&&typeof Tempo!=='undefined'?Tempo.estimate(t,c.by||G.player):null;}catch(_){}
   if(e?.held)continue; // already ours: neither a battle nor a goal
   if(e&&(e.unreachable||e.km>30))out.far.push({...c,label:e.km?`${name} (~${e.km} км)`:name});else out.near.push({...c,label:name});}
  return out;
 },
 // 2.0: the model's result stays the card text. Engine facts (captures,
 // stalled sectors, development indices) go to details; ok follows the facts.
 result(r,issue){
  const order=issue.acts?.[Math.max(0,r.n-1)]||'';
  if(r.kind==='operation'||r.kind==='assignment')return;
  // A question, a plan or an order still waiting for its condition is an
  // answer, not a claim of done work: no fact check, no engine correction.
  const decision=(issue.orderDecisions||[])[r.n-1];
  if(decision&&(decision.mode!=='execute'||decision.pending)){r.text=this.clean(r.text);return;}
  if(typeof Intelligence!=='undefined'&&Intelligence.result(r,issue,order))return;
  if(r.error||r.kind==='civilian')return;
  r.text=this.clean(r.text);
  if(decision&&(decision.mode!=='execute'||!['ground','strike','technology','adaptation','training','logistics','military_production'].includes(decision.kind)))return;
  const details=[];
  const development=typeof Operations!=='undefined'&&Operations.civilian(order)?[]:Military.kinds(order);
  const interpreted=typeof Intent==='undefined'?null:Intent.military({intent:(issue.orderIntents||[]).find(a=>a.n===r.n)?.kind});if(interpreted&&!development.includes(interpreted)&&Military.devWords.test(String(order)))development.push(interpreted);
  if(development.length){
   const changes=(issue.military||[]).filter(x=>x.tag===G.player&&development.includes(x.kind));
   if(changes.length)details.push(changes.map(x=>`${Game.cn(x.tag)}: ${Military.labels[x.kind].toLowerCase()} — ${x.from} → ${x.to} из 100.`).join(' '));
   const narrative=Military.narrative(development,issue,order);if(!r.text&&narrative)r.text=narrative;
   if(!r.kind)r.kind='development';
  }
  const offensive=typeof Operations!=='undefined'?Operations.offensive(order):/наступ|штурм|окруж|захват|взят|освобожд|продвин|атак|ввод.{0,35}войск|вве[сд]т.{0,35}войск/i.test(order);
  // Оборона, отвод и отмена не меряются взятыми городами: вердикт модели стоит.
  const standDown=decision?.kind==='ground'&&(decision.cancel||['defend','withdraw'].includes(decision.groundType));
  if((offensive||decision?.kind==='ground')&&!standDown){
   const m=typeof Maneuvers!=='undefined'&&Maneuvers.kind(order)?Maneuvers.report(order,issue):null;
   if(m){if(m.text)details.push(m.text);
    if(!r.text){r.text=m.text||'';if(m.ok)r.ok=m.ok;if(m.text)details.splice(details.indexOf(m.text),1);}else if(m.ok)this.overclaim(r,issue,m.ok,m.text,details);}
   else{
    const f=this.facts(issue,order,decision);if(f.text)details.push(f.text);
    const explicit=/по всей линии|везде|на всех направлениях|област|направлен|участ/i.test(order)?[]:TurnFlow.targets(order),goal=/окруж/i.test(order)?['captured','encircled']:['captured'];
    const states=explicit.map(t=>TurnFlow.status(t,G.player).status),achieved=states.length?states.every(s=>goal.includes(s)):f.unique.size&&[...f.unique.values()].every(c=>goal.includes(this.capState(c)));
    // A city assault leaves no capture row; the engine's city history of this
    // period shows the fight for the goal (stop-01: Харьков, «contest»).
    const fought=explicit.some(t=>(G.front?.cityHistory||[]).some(h=>Front.norm(h.name)===Front.norm(t.name)&&Front.side(G.player).has(h.by)&&h.date>issue.from&&h.date<=issue.to&&['assault','advancing','encircled','landing'].includes(h.status)));
    const facts=achieved&&!f.outstanding.length?'успех':f.captured.length||f.encircled.length||f.moving.length||fought||states.some(s=>goal.includes(s))?'частично':'провал';
    this.overclaim(r,issue,facts,f.text,details);
    if(!r.text){r.text=f.text||'Намеченные рубежи за период не достигнуты.';const i=f.text?details.indexOf(f.text):-1;if(i>=0)details.splice(i,1);}
    // A target of the order taken this period that the story does not mention.
    else{const told=new Set(TurnFlow.targets(r.text).map(t=>Front.norm(t.name))),taken=t=>f.captured.some(c=>Front.norm(this.bare(c.n))===Front.norm(t.name))&&TurnFlow.status(t,G.player).status==='captured';
     const silent=explicit.filter(t=>!told.has(Front.norm(t.name))&&taken(t));
     // «Вышли на подступы к Северодонецку», а город взят за период: текст
     // недоговаривает итог — движок его называет.
     const short=explicit.filter(t=>told.has(Front.norm(t.name))&&taken(t)&&this.approachOnly(r.text,t)),asked=short.map(t=>this.mentions(r.text,t).join(' ').slice(0,240));
     // 2.0 beta 11: a story written from the computed period is not padded by
     // the engine (the facts stay in the details); a text that still stops at
     // the approaches goes to the editor.
     const informed=typeof TurnFlow!=='undefined'&&TurnFlow.informed;
     if(silent.length&&!informed){r.text=String(r.text).trim().replace(/([^.!?…])$/,'$1.')+' '+silent.map(t=>t.name).join(', ')+' — под контролем.';}
     if(short.length){const line='К концу периода под контролем: '+short.map(t=>t.name).join(', ')+'.';
      if(informed){r.reportedText=r.reportedText||r.text;r.text=TurnFlow.amend(r.text,line);r.engineFix=true;}
      else r.text=String(r.text).trim().replace(/([^.!?…])$/,'$1.')+' '+line;
      short.forEach((t,i)=>TurnFlow.note(issue,{kind:'claim',n:r.n,what:t.name,asked:asked[i],applied:'взят',reason:`${t.name}: город взят к концу периода.`}));}}
   }
  }
  if(details.length){r.details=[r.details,...details].filter(Boolean).join(' ');
   // If verification cuts the model's whole text, the engine's account of the order remains.
   Object.defineProperty(r,'fallback',{value:details.join(' '),enumerable:false,configurable:true,writable:true});}
 },
 // Sentences of a text that name the town.
 mentions(text,t){return String(text||'').split(/(?<=[.!?…])\s+|\n+/).filter(x=>TurnFlow.targets(x).some(q=>Front.norm(q.name)===Front.norm(t.name)));},
 // Every mention of the town only tells of approaches or ongoing fighting.
 approachOnly(text,t){const rows=this.mentions(text,t);
  return rows.length>0&&rows.every(x=>!TurnFlow.claim(x)&&/подступ|подош(?:ли|[её]л)|подход|выш(?:ли|ел|ла)\s+(?:к|на)|выход\s+(?:к|на)|окраин|бои\s+(?:за|у|под|в|на)|штурм\S*\s+(?:\S+\s+){0,3}?продолжа|продолжа\S*\s+(?:\S+\s+){0,2}?штурм|не\s+удалось\s+(?:взять|овладеть)|остал?[её]тся\s+(?:под|у|в\s+руках)/i.test(x));},
 upgrade(issue){
  // Reword historical reports using their recorded outcomes, never today's map.
  for(const e of issue.events||[]){
   if(/Проверка сообщения|Подтвержд[её]н/.test(e.title)){
    const t=TurnFlow.targets((e.reportedTitle||e.title)+' '+e.text)[0];
    const c=(issue.front||[]).find(c=>t&&Front.norm(c.n)===Front.norm(t.name));
    e.title=t?this.title(t.name,c?.state||'inactive'):'Сводка с фронта';
   }
   e.text=this.clean(e.text);
  }
  for(const r of issue.results||[])r.text=this.clean(r.text);
  for(const s of issue.stats||[])s.why=this.clean(s.why);
  if(/подтвержд[её]нные результаты|боев.{0,12}сетк|Проверка сообщения/i.test(issue.head||''))issue.head=(issue.events||[]).slice().sort((a,b)=>b.imp-a.imp)[0]?.title||'События и положение на фронте';
  issue.reportingRules=7;
 }
};
