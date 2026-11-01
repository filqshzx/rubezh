// Player-facing reports use committed outcomes. Diagnostic rejection strings stay
// in the save for debugging and never become a fictional combat explanation.
const WarReport={
 concise(r,issue){
  if(!r||r.kind==='strike'||!r.text||r.text.length<=430)return r;
  const order=issue.acts?.[r.n-1]||'';if(!Operations.offensive(order))return r;
  const scope=this.scope(issue,order),rows=[...new Map((issue.front||[]).filter(scope).map(c=>[Front.norm(c.n),c])).values()];
  if(!rows.length)return r;
  const captured=rows.filter(c=>c.state==='captured'),encircled=rows.filter(c=>c.state==='encircled'),moving=rows.filter(c=>['advancing','assault'].includes(c.state)),parts=[];
  if(captured.length)parts.push(`Занято пунктов: ${captured.length} (в том числе ${captured.slice(0,2).map(c=>c.n).join(', ')}).`);
  if(encircled.length)parts.push(`Окружено гарнизонов: ${encircled.length}.`);
  if(moving.length)parts.push(`Бои и продвижение продолжаются на ${moving.length} направлениях.`);
  const held=new Set(captured.map(c=>Front.norm(c.n))),failed=new Set((issue.frontRejected||[]).filter(scope).filter(f=>!held.has(Front.norm(f.place))).map(f=>Front.norm(f.place)));
  if(failed.size)parts.push(`${failed.size} участка не продвинулись: намеченные рубежи не достигнуты.`);
  if(!parts.length)return r;
  r.details=r.details||r.text;r.text=parts.join(' ');return r;
 },
 forces(tag){return ({RUS:'российские войска',UKR:'украинские войска',DPR:'подразделения ДНР',LPR:'подразделения ЛНР'})[tag]||'войска государства «'+Game.cn(tag)+'»';},
 reason(r){
  const s=String(r?.reason||r||'');
  if(/неизвестный|пункт не найден|цель вне/.test(s))return 'Штаб уточняет район и исходные позиции для операции.';
  if(/исключает/.test(s))return 'Этот пункт исключён вашим приказом: наступление на него не велось.';
  if(/нет действующего приказа/.test(s))return 'Наступление не велось: на это направление не было действующего приказа.';
  if(/нейтраль|недружествен/.test(s))return 'Для выхода к цели потребовалось бы пересечь территорию другой стороны.';
  if(/источник|снабжаем/.test(s))return 'Развернуть наступление помешали проблемы с выходом на исходные позиции и снабжением.';
  if(/маршрут|проходим/.test(s))return 'Соединения не смогли выйти к намеченному рубежу по доступным путям.';
  if(/местност/.test(s))return 'За отведённое время соединения не вышли к намеченному рубежу.';
  if(/регион|област|полный контроль/.test(s))return 'В части региона остаются позиции противника.';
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
 title(name,status){return (status==='captured'?'Установлен контроль: ':status==='encircled'?'Окружение: ':status==='assault'?'Бои на подступах: ':status==='advancing'?'Продвижение: ':status==='landing'?'Десант: ':'Положение у населённого пункта: ')+name;},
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
  if(/боев.{0,12}сетк|боевым движком|ИИ сообщил|соответствующая операция|сообщение.*требует подтверждения/i.test(s))return 'Обороняющиеся сохранили свои позиции; намеченная цель пока не достигнута.';
  return s.trim();
 },
 scope(issue,order){
  if(/по всей линии|везде|на всех направлениях/i.test(order))return op=>!op.by||Front.side(G.player).has(op.by);
  const n=Front.norm(order),regions=Game.regions.filter(r=>!r.whole&&/област|направлен|участ/.test(String(order))&&n.includes(Front.norm(r.n.replace(/ область| край/g,'').replace(/(?:ская|цкая|ский|цкий)$/,''))));
  const targets=TurnFlow.targets(order),names=new Set(targets.map(t=>Front.norm(t.name))),ids=new Set(regions.map(r=>r.id));
  return op=>{
   if(op.by&&!Front.side(G.player).has(op.by))return false;
   if(ids.size){const t=Front.find(op.n||op.place);if(!t)return false;return ids.has(Front.F.regs[Front.reg[Combat.anchor(t)]]);}
   return !names.size||names.has(Front.norm(op.n||op.place));
  };
 },
 result(r,issue){
  const order=issue.acts?.[Math.max(0,r.n-1)]||r.reportedText||r.text;
  if(r.kind==='operation'||r.kind==='assignment')return;
  const decision=(issue.orderDecisions||[])[r.n-1];
  if(decision&&(decision.mode!=='execute'||!['ground','strike','technology','adaptation','training','logistics','military_production'].includes(decision.kind))){r.text=this.clean(r.text);return;}
  if(typeof Intelligence!=='undefined'&&Intelligence.result(r,issue,order))return;
  if(r.error||r.kind==='civilian')return;
  const development=typeof Operations!=='undefined'&&Operations.civilian(order)?[]:Military.kinds(order),offensive=typeof Operations!=='undefined'?Operations.offensive(order):/наступ|штурм|окруж|захват|взят|освобожд|продвин|атак|ввод.{0,35}войск|вве[сд]т.{0,35}войск/i.test(order);let developmentText='';
  const interpreted=typeof Intent==='undefined'?null:Intent.military({intent:(issue.orderIntents||[]).find(a=>a.n===r.n)?.kind});if(interpreted&&!development.includes(interpreted)&&Military.devWords.test(String(order)))development.push(interpreted);
  if(development.length){
   r.reportedText=r.reportedText||r.text;
   const changes=(issue.military||[]).filter(x=>x.tag===G.player&&development.includes(x.kind));
   developmentText=changes.map(x=>`${Game.cn(x.tag)}: ${Military.labels[x.kind].toLowerCase()} — ${x.from} → ${x.to} из 100.`).join(' ')+(changes.length?' Программа продолжается; результаты внедряются постепенно.':' Изменение программы принято. Накопленные возможности армии сохраняются.');
   const narrative=Military.narrative(development,issue,order);if(narrative){r.details=developmentText;developmentText=narrative;r.kind='development';}
   if(!offensive){r.text=developmentText;r.ok=changes.length?'частично':'успех';return;}
  }
  if(!offensive){
   if(typeof Operations!=='undefined'&&Operations.civilian(order)&&/территориальн|обороняющ|сохранили контроль|захвачен|наступлени|штурм/i.test(r.text)&&!/льгот|пособи|выплат|налог|жиль|граждан|пенси/i.test(r.text)){
    r.reportedText=r.reportedText||r.text;r.text='По гражданскому поручению ИИ не предоставил проверяемого результата. Нужны сведения об исполнителях, расходах и сроках; военный отчёт не засчитывается.';r.ok='частично';
   }else r.text=this.clean(r.text);
   return;
  }
  if(typeof Maneuvers!=='undefined'&&Maneuvers.kind(order)){
   r.reportedText=r.reportedText||r.text;Object.assign(r,Maneuvers.report(order,issue));return;
  }
  const scope=this.scope(issue,order),ops=(issue.front||[]).filter(scope),failed=(issue.frontRejected||[]).filter(scope);
  r.reportedText=r.reportedText||r.text;
  const unique=new Map();for(const c of ops)unique.set(Front.norm(c.n),c);
  const broadOrder=/по всей линии|везде|на всех направлениях|немедленн.{0,30}ввод войск|начать наступлен/i.test(order),sentences=[...unique.values()].map(c=>this.describe(Front.find(c.n)||{name:c.n},c.by,this.capState(c)));
  // Every explicitly named goal matters, including a goal already held before
  // the turn. A single successful operation must not imply that all goals fell.
  const explicit=broadOrder||/област|направлен|участ/i.test(order)?[]:TurnFlow.targets(order),states=explicit.map(t=>({t,status:TurnFlow.status(t,G.player).status}));
  for(const {t,status} of states)if(!unique.has(Front.norm(t.name)))sentences.push(this.describe(t,G.player,status));
  const done=new Set([...unique.keys(),...states.filter(s=>s.status==='captured').map(s=>Front.norm(s.t.name))]),outstanding=failed.filter(f=>!done.has(Front.norm(f.place)));
  if(broadOrder&&outstanding.length){
   // Broad orders can produce many locally rejected proposals. Do not dump
   // an AI-generated shopping list of cities into the player's order card.
   sentences.push(`${outstanding.length} участка не продвинулись: ${this.reason(outstanding[0])}`);
  }else for(const f of outstanding)sentences.push(`${f.place}: ${this.reason(f)}`);
  if(!sentences.length){
   const names=TurnFlow.targets(order);for(const t of names)sentences.push(this.describe(t,G.player,TurnFlow.status(t,G.player).status));
  }
  r.text=(sentences.join(' ')||'На этом направлении намеченные рубежи за период не достигнуты.')+(developmentText?' '+developmentText:'');
  const goal=/окруж/i.test(order)?['captured','encircled']:['captured'];
  const achieved=states.length?states.every(s=>goal.includes(s.status)):unique.size&&[...unique.values()].every(c=>goal.includes(c.state));
  r.ok=achieved&&!outstanding.length?'успех':ops.some(c=>['captured','encircled','assault','advancing'].includes(c.state))||states.some(s=>goal.includes(s.status))||unique.size?'частично':'провал';
  this.concise(r,issue);
 },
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
