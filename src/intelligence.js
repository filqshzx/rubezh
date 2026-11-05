// Intelligence describes this fictional campaign. Reports have confidence,
// expiry and a verifiable enemy-held location; they never establish ownership.
const Intelligence={
 strikeOrder(text){const s=String(text||'');const c=Intent.lookup(s);if(c)return Intent.ready(c)&&c.operation!=='cancel'&&c.kind==='strike'&&!this.cyber(s);if(this.cyber(s))return false;if(typeof Intent!=='undefined'&&(Intent.deferred(s)||Intent.media(s)))return false;if(/^\s*(?:массированный\s+)?(?:ракетный\s+)?удар\s+по\s+/i.test(s))return true;return (/нанес(?:ти|[её]м|и)|наносить|обстрелять|разбомбить|бомбить|подавить|атаковать|провести|провед[её]м|начать|осуществить|организовать/i.test(s)||/удар(?:ить|им|ьте)/i.test(s)&&/ракет|авиа|бомб|дрон|беспилот|артил|калибр|искандер|крылат|вкс|самол[её]т|штаб|склад|арсенал|нпз|тэц|тэс|гэс|аэс|мост|аэродром|подстанц|энерг|порт|нефтебаз|завод|узл|объект|инфраструктур/i.test(s))&&/удар|бомбардиров|бомбить|обстрелять|подавить/i.test(s)&&!/не\s+(?:(?:нужно|следует|надо)\s+)?(?:нанос|нанес|бомб|разбомб|обстрел|подав|провод|провес|начин|атаков)|отмен|прекрат|прекращ|останов|приостанов|запрет|обсудить|возможност|рекоменд|можно\s+ли/i.test(s)&&!(typeof Intent!=='undefined'&&Intent.stopsStrikes?.(s));},
 // 2.0 beta 5: a cyber attack is not a kinetic strike. «Атаковать банки
 // противника» by hackers spends no missiles and hits no power plant (corpus #4).
 kinetic(text){return /ракет|бомб|авиа|артил|дрон|беспилот|калибр|искандер|кинжал|снаряд|крылат|самол[её]т|вкс|рсзо|герань|шахед/i.test(String(text||''));},
 cyber(text){const s=String(text||'');return /кибер|хакер|ddos|ддос|взлом|вредонос|вирус|фишинг|шифровальщ/i.test(s)&&!this.kinetic(s);},
 // The forecast reads strikes more widely than strikeOrder: the host may file
 // «атаковать дронами нефтебазу» or «поразить склады» as a strike, and its
 // outcome must be known before the host writes about it.
 strikeLike(text){const s=String(text||'');if(this.strikeOrder(s))return true;
  if(this.cyber(s)||typeof Intent!=='undefined'&&(Intent.deferred(s)||Intent.media(s)||Intent.mode(s)!=='execute'))return false;
  if(/не\s+(?:(?:нужно|следует|надо)\s+)?(?:нанос|нанес|бомб|разбомб|обстрел|подав|атаков|удар|пораж|уничтож)|отмен|прекрат|запрет|обсудить|можно\s+ли/i.test(s))return false;
  const verb=/(?<![\p{L}])(?:атак|удар|порази|уничтож|разбомб|бомб|обстрел|подав)/iu.test(s);
  const object=(typeof Infra!=='undefined'&&!!Infra.typeHint(s))||/(?<![\p{L}])(?:пво|зрк|с-300|склад|арсенал)/iu.test(s);
  const ground=/ввод.{0,40}войск|вве[сд]т.{0,40}войск|наступ|штурм|захват|взять|клещ|окруж|освобод|продвин|прорв/i.test(s);
  return verb&&(this.kinetic(s)||object&&!ground);},
 // 2.0 beta 5: strike outcomes are rolled before the main call, on a copy of
 // the world. The host is told which hits the engine will confirm; the turn
 // then keeps exactly these objects and rolls (G.strikePins, see pinned()).
 forecast(acts,from){
  const list=(acts||[]).filter(a=>a&&a.k!=='ev'&&!String(a.t).includes('[операция:'));
  if(!list.some(a=>this.strikeLike(a.t)))return [];
  const live=G,wasPreview=Front._preview;let out=[];
  // The map lives in Front.own between saves: persist it before the copy.
  if(Front._g===live&&Front.own)Front.save();
  try{G=JSON.parse(JSON.stringify(live));Front._preview=true;TurnFlow.reset();
   const orders=(G.drafts||[]).filter(a=>a.k!=='ev');
   for(const a of orders)if(!a.projectCommand&&!Intent.contract(a)&&!this.strikeOrder(a.t)&&!String(a.t).includes('[операция:')&&this.strikeLike(a.t))
    a.decision={v:1,source:a.t,mode:'execute',kind:'strike',goal:String(a.t).slice(0,300),actors:[G.player],conditions:[],prerequisites:[],next:'',operation:'start',amount:1};
   const rows=this.resolve(orders,from);rows.push(...this.resolveGeneral(orders,from,rows,{}));
   if(typeof Strategy!=='undefined')Strategy.strikes(rows,from,{});
   // A target the host may still name (strike_targets) is not pinned; a strike
   // on a third country or without ammunition will not happen in any case.
   out=rows.filter(r=>r.n&&orders[r.n-1]&&(r.attempted||r.thirdParty||/боеприпас/i.test(r.error||''))).map(r=>{
    const o=r.objectId&&typeof Infra!=='undefined'?Infra.byId(r.objectId):null,suffix=o?' · '+o.city:'';
    return {n:r.n,text:orders[r.n-1].t,objectId:r.objectId||null,report:r.report||null,place:r.place||null,name:r.targetName||r.name||r.place||null,type:r.objectType||null,success:!!r.success,error:r.error||null,mass:!!r.mass,...(r.thirdParty?{thirdParty:r.thirdParty}:{}),
     ...(o?.adhoc?{adhoc:{side:o.side,place:o.city,type:o.type,label:String(o.name).endsWith(suffix)?String(o.name).slice(0,-suffix.length):String(o.name)}}:{})};});
  }finally{G=live;TurnFlow.reset();Front._preview=wasPreview;}
  return out;
 },
 // Pins of this order from the forecast. A part of a compound order takes the
 // pins of the places or object types it names.
 pinned(a,from){const P=G.strikePins;if(!P||P.date!==from||P.turn!==G.turn||!Array.isArray(P.rows))return [];
  const parent=a.parentOrder?.text,rows=P.rows.filter(p=>!p.used&&p.objectId&&!p.report&&!p.error&&(p.text===a.t||parent&&p.text===parent));
  if(!rows.length||rows.some(p=>p.text===a.t))return rows;
  const towns=TurnFlow.targets(a.t).map(t=>Front.norm(t.name)),hint=typeof Infra!=='undefined'?Infra.typeHint(a.t)||[]:[];
  const own=rows.filter(p=>towns.includes(Front.norm(p.place||''))||hint.includes(p.type));
  return own.length?own:towns.length||hint.length?[]:rows;},
 strikeOnly(text){return this.strikeOrder(text)&&!/ввод.{0,40}войск|вве[сд]т.{0,40}войск|наступ|штурм|захват|взять|клещ|окруж|расшир.{0,20}коридор/i.test(String(text).replace(/\[разведка:[^\]]+\]/gi,''));},
 // A capital or a country outside the war named in a strike order («по Варшаве»).
 capitals:{POL:['варшав','Варшава'],LTU:['вильн','Вильнюс'],LVA:['рига|риге|ригу','Рига'],EST:['таллин','Таллин'],ROU:['бухарест','Бухарест'],MDA:['кишин[её]в','Кишинёв'],DEU:['берлин','Берлин'],GBR:['лондон','Лондон'],FRA:['париж','Париж'],USA:['вашингтон','Вашингтон'],FIN:['хельсинк','Хельсинки'],SWE:['стокгольм','Стокгольм'],NOR:['осло','Осло'],HUN:['будапешт','Будапешт'],CZE:['прага|праге|прагу','Прага'],TUR:['анкар','Анкара'],BLR:['минск','Минск'],GEO:['тбилис','Тбилиси'],ESP:['мадрид','Мадрид'],NLD:['амстердам','Амстердам'],CAN:['оттав','Оттава'],JPN:['токио','Токио'],CHN:['пекин','Пекин'],KAZ:['астан','Астана']},
 foreign(text){const s=String(text||'').toLowerCase(),me=G.player,ok=t=>G.C?.[t]&&t!==me&&!Front.side(me).has(t)&&!Game.enemies(me).includes(t);
  for(const [tag,[re,name]] of Object.entries(this.capitals))if(ok(tag)&&new RegExp('(?<![\\p{L}])(?:'+re+')','iu').test(s))return {t:{name},owner:tag};
  for(const [tag,c] of Object.entries(G.C||{})){if(!ok(tag)||!c.name||c.name.length<4)continue;const stem=c.name.toLowerCase().slice(0,Math.max(4,c.name.length-2)).replace(/[.*+?^${}()|[\]\\]/g,'\\$&');if(new RegExp('(?:по|на|против)\\s+(?:\\S+\\s+){0,2}'+stem,'iu').test(s))return {t:{name:c.name},owner:tag};}
  return null;},
 mass(text){const s=String(text||'');return /масс(?:ирован|ов)|масштабн/i.test(s)&&/удар|ракет|дрон|беспилотн|бомбардиров|авиаудар|обстрел/i.test(s)
  // «Разбомбить все мосты», «удар по энергосистеме, чтобы обесточить города» — many objects at once.
  ||/(?<![\p{L}])(?:все|всем|всех|всю|всей)\s+(?:\S+\s+){0,2}(?:мост|подстанц|тэц|гэс|нпз|нефтебаз|аэродром|порт|склад|узл|объект|электростанц|переправ|пут[иеья]|ж\.?\s?\/?\s?д(?![\p{L}])|железнодорож|станц|депо|тягов|магистрал|инфраструктур)/iu.test(s)||/энергосистем|энергосет|обесточ|блэкаут/i.test(s);},
 targetLabels:{port:'Военная портовая инфраструктура',airbase:'Военная аэродромная инфраструктура',air_defense:'Узел противовоздушной обороны',logistics:'Военный узел снабжения',command:'Военный узел управления'},
 keyTargets(order,n,data,named,mass){
  const country=/украин/i.test(order)?'UKR':/росси|\bРФ\b/i.test(order)?'RUS':null,enemies=Game.enemies(G.player),limit=mass?3:1,rows=[],roles=[];
  if(/пво|противовоздуш/i.test(order))roles.push('air_defense');if(/флот|порт|вмс/i.test(order))roles.push('port');if(/авиац|аэродром|авиабаз/i.test(order))roles.push('airbase');if(!roles.length)roles.push('logistics','airbase','command');
  const allowed=t=>t&&enemies.includes(Operations.owner(t))&&(!country||Operations.owner(t)===country)&&(!named.length||named.some(q=>Front.norm(q.name)===Front.norm(t.name)));
  const add=(t,type,label)=>{if(rows.length>=limit||!allowed(t)||rows.some(q=>Front.norm(q.name)===Front.norm(t.name))||!named.length&&mass&&roles.length>1&&rows.some(q=>q.targetType===type))return;rows.push({...t,targetType:type,targetName:label||this.targetLabels[type]||(typeof Infra!=='undefined'&&Infra.TYPE_RU[type])||'Военный объект',area:true});};
  if(named.length){for(const t of named)add(t,roles[rows.length%roles.length]);return rows;}
  // Model suggestions identify game-scale districts. Never trust supplied
  // coordinates, claims of damage, or a proposal outside the ordered country.
  if(country&&!enemies.includes(country))return rows;
  // 2.0: the model may name any object; the engine checks only that the place is enemy-held.
  for(const raw of (Array.isArray(data.strike_targets)?data.strike_targets:[]))if(+raw?.n===n&&raw.place)add(Front.find(raw.place),this.targetLabels[raw.type]?raw.type:'logistics',typeof raw.object==='string'&&raw.object.trim()?raw.object.trim().slice(0,80):null);
  if(!country)return rows;
  const suggestions=(Array.isArray(data.strikeHints)?data.strikeHints:data.results||[]).filter(r=>+r.n===n).flatMap(r=>TurnFlow.targets(r.text));
  for(const t of suggestions){const role=roles.includes('port')&&/Одесс|Очаков|Николаев/i.test(t.name)?'port':roles[rows.length%roles.length];add(t,role);}
  const seeds=country==='UKR'?{port:['Одесса','Очаков','Николаев'],airbase:['Киев','Миргород','Полтава'],air_defense:['Харьков','Киев'],logistics:['Днепр','Запорожье'],command:['Киев','Харьков']}:{port:['Севастополь','Ростов-на-Дону'],airbase:['Воронеж','Курск'],air_defense:['Белгород','Воронеж'],logistics:['Белгород','Курск'],command:['Ростов-на-Дону','Воронеж']};
  for(const type of roles)for(const name of seeds[type]||[]){const before=rows.length;add(Front.find(name),type);if(rows.length>before)break;}
  if(rows.length<limit)for(const t of Operations.towns().filter(allowed).sort((a,b)=>b.pop-a.pop))add(t,roles[rows.length%roles.length]);
  return rows;
 },
  ensure(){return G.intelligence||(G.intelligence={v:1,reports:[],effects:[],history:[]});},
  // Object-level package. The engine chooses real sites by doctrine; the model
  // only names the intention ("energy", "fuel", "all"). Nothing here is a
  // claim about damage — Strategy.strikes resolves that separately.
  infraTargets(order,doctrine,n,country){
   if(typeof Infra==='undefined'||!country||!Game.enemies(G.player).includes(country))return [];
   const picked=Infra.pick(country,{n,doctrine,npp:/аэс|атомн/i.test(String(order?.t??order??'')),seed:G.date+'|'+country+'|'+doctrine+'|'+G.turn});
   const rows=[];
   for(const o of picked){
    const t=Front.find(o.city,null,o.lat,o.lon)||{name:o.city,lon:o.lon,lat:o.lat,pop:0};
    if(!Game.enemies(G.player).includes(Operations.owner(t)))continue;
    if(rows.some(r=>r.objectId===o.id))continue;
    rows.push({...t,place:o.city,name:o.name,lon:o.lon,lat:o.lat,pop:0,objectId:o.id,objectType:o.type,targetType:this.targetLabels.port?'logistics':'logistics',targetName:Infra.TYPE_RU[o.type]||'объект',area:false});
   }
   return rows;
  },
 // Разведка как действие: приказ «провести разведку у X» даёт донесение
 // по фактам карты — с датой, источником и достоверностью, без цифр.
 reconOrder(text){const s=String(text||'');const c=Intent.lookup(s);if(c)return Intent.ready(c)&&c.operation!=='cancel'&&c.kind==='recon';if(Intent.deferred(s)||Intent.media(s))return false;return /(?:провести|вести|организовать|усилить|начать)\s+(?:\p{L}+\s+)?разведк|разведать|доразведк|выяснить.{0,40}(?:сил|состав|намерен|позиц)|наблюдени[ея]\s+за/iu.test(s)&&!this.strikeOrder(s);},
 personTarget(text){return /местоположени|местонахожд|где\s+(?:находит|скрывает|прячет)|президент|зеленск|залужн|буданов|резников|кулеб|подоляк|ермак|руководств\S*\s+(?:стран|украин|всу|сбу|гур)|командующ|генштаб|ставк[аиу]\s+(?:всу|верховн)|лидер|министр|генерал|резиденци|бункер|агентурн\S*\s+сет|вербов/i.test(String(text||''));},
 recon(acts,to){
  const out=[],me=G.player,en=new Set(Game.enemies(me));
  for(const a of acts||[]){if(a.k==='ev'||!this.reconOrder(a.t))continue;
   // 2.0 beta 20 (party on beta 19): the search for Zelensky in Kyiv got «Район
   // Киев: противник удерживает оборону». A person, a headquarters or a network
   // is the host's report (results, ledger), not a survey of the district.
   if(this.personTarget(a.t))continue;
   const named=TurnFlow.targets(a.t).filter(t=>en.has(Operations.owner(t)));
   let t=named[0];if(!t&&typeof Formations!=='undefined'){const f=Formations.find(a.t,me);if(f)t=Front.find(Formations.frontTargets(f,1)[0]);}
   if(!t)continue;const owner=Operations.owner(t),tech=/дрон|беспилот|спутник|бпла|авиаразвед/i.test(a.t),deep=/ДРГ|агентур|диверс/i.test(a.t);
   const foe=typeof Formations==='undefined'?null:Formations.build(owner).map(f=>({f,d:Front.km([f.lon,f.lat],[t.lon,t.lat])})).sort((x,y)=>x.d-y.d)[0];
   const near=Operations.towns().filter(x=>x.pop>=3000&&Operations.owner(x)===owner&&x.name!==t.name&&Front.km([x.lon,x.lat],[t.lon,t.lat])<30).sort((x,y)=>y.pop-x.pop).slice(0,2).map(x=>x.name);
   const siege=typeof Combat==='undefined'?null:Combat.siegeInfo?.(t);
   const posture=foe&&foe.f.posture!=='defence'?'противник ведёт активные действия и подтягивает силы к линии соприкосновения':'противник удерживает оборону и оборудует позиции';
   const text=`Район ${t.name}: ${posture}.${near.length?' Опорные пункты отмечены в районах: '+near.join(', ')+'.':''}${siege&&siege.days?' Гарнизон под давлением, но сохраняет управление.':''} Точный состав сил не установлен.`;
   out.push({id:G.turn+'_recon_'+Front.norm(t.name),date:to,expires:D.add(to,14),place:t.name,owner,title:'Разведка района '+t.name,text,confidence:tech?'high':deep?'medium':'medium',recommendation:'Использовать сведения для удара или наступления в ближайшие две недели.',status:'new',fictional:true,actionable:true,source:tech?'воздушная разведка':deep?'агентурная разведка':'войсковая разведка',ordered:true});
  }
  return out.slice(0,3);
 },
 ingest(data,from,to,acts){
  const state=this.ensure(),rows=[...this.recon(acts,to)];
  for(const raw of (Array.isArray(data.intelligence)?data.intelligence:[]).slice(0,5)){
   if(!raw||!raw.place||!raw.text)continue;
   const target=Front.find(raw.place),owner=target&&Operations.owner(target);if(!target||!Game.enemies(G.player).includes(owner))continue;
   const id=G.turn+'_'+Front.norm(target.name)+'_'+rows.length;
   const confidence=['low','medium','high'].includes(raw.confidence)?raw.confidence:'medium';
   rows.push({id,date:to,expires:D.add(to,21),place:target.name,owner,title:WarReport.clean(raw.title||'Разведдонесение'),text:WarReport.clean(raw.text),confidence,recommendation:WarReport.clean(raw.recommendation||'Уточнить обстановку и оценить доступные действия.'),status:'new',fictional:true,actionable:/гарнизон|резерв|позици|бригад|склад|полигон|военн|техник/i.test(raw.text)});
  }
  // Observation capacity supplies additional verified map reports without
  // upgrading the credibility of unverified model claims or locating people.
  const observation=typeof WorldSim==='undefined'?0:WorldSim.effects(G.player,'observation',from);
  if(observation>0){const covered=new Set(rows.map(r=>Front.norm(r.place))),targets=Operations.snapshot().filter(x=>Game.enemies(G.player).includes(x.owner)&&x.neighbors.some(n=>Front.side(G.player).has(n.owner))&&!covered.has(Front.norm(x.name))).slice(0,Math.min(3,Math.ceil(observation*2)));
   for(const t of targets)rows.push({id:to+'_observation_'+Front.norm(t.name),date:to,expires:D.add(to,14),place:t.name,owner:t.owner,title:'Наблюдение: '+t.name,text:t.name+': контроль территории подтверждён текущим состоянием карты. Состав сил и перемещения отдельных людей не установлены.',confidence:'high',recommendation:'Сопоставить с донесениями о соседних участках.',status:'new',fictional:true,actionable:false,source:'действующая программа наблюдения'});
  }
  // Keep the tab useful when the provider omits its optional report array.
  // The fallback reports only known map facts, never fabricates a brigade.
  if(!rows.length){const t=Operations.snapshot().find(x=>Game.enemies(G.player).includes(x.owner)&&x.neighbors.some(n=>Front.side(G.player).has(n.owner)));
   if(t)rows.push({id:G.turn+'_map_'+Front.norm(t.name),date:to,expires:D.add(to,21),place:t.name,owner:t.owner,title:'Наблюдение за участком фронта',text:`${t.name} остаётся под контролем ${Game.cn(t.owner)}. Данные о конкретном составе гарнизона отсутствуют.`,confidence:'high',recommendation:'Уточнить сведения о резервах и снабжении перед принятием решения.',status:'new',fictional:true,actionable:false});
  }
  for(const r of rows)if(r.actionable&&typeof Infra!=='undefined')Infra.reportTarget(r);
  state.reports=[...state.reports,...rows].slice(-60);return rows;
 },
 resolve(acts,from){
  const state=this.ensure(),resolved=[];
  state.effects=state.effects.filter(e=>e.until>from);
  for(const [index,a] of acts.entries()){
   if(a.k==='ev'||!this.strikeOrder(a.t)||String(a.t).includes('[операция:')||!/(нанести.{0,25}удар|разбомбить|обстрелять|подавить)/i.test(a.t||'')||/не\s+(?:нанос|нанес|бомб|разбомб|обстрел|подав)|отмен/i.test(a.t))continue;
   const exact=String(a.t).match(/\[разведка:([^\]]+)\]/i),targets=TurnFlow.targets(a.t);
   const report=state.reports.find(r=>r.status==='new'&&r.actionable!==false&&r.expires>=from&&(exact?r.id===exact[1]:targets.some(t=>Front.norm(t.name)===Front.norm(r.place))));
   if(!report)continue;
   const object=Infra.reportTarget(report);
   if(!object){resolved.push({n:index+1,report:report.id,error:'Конкретная цель донесения не установлена. Требуется уточнение разведки.'});continue;}
   const t=Front.find(report.place),owner=t&&Operations.owner(t);
   if(!t||!Game.enemies(G.player).includes(owner)||object.side!==owner||Operations.owner(object)!==owner||Front.norm(object.city)!==Front.norm(report.place)){report.status='obsolete';continue;}
   // An isolated force cannot exploit the report. This uses the same supplied
   // front geometry as land operations, not an AI claim about a destroyed unit.
   const full=Combat.supply(Front.side(G.player),G.player),src=Combat.sources(t,G.player,{},160,full);
   if(src.error){resolved.push({n:index+1,report:report.id,place:report.place,error:'Нет снабжения из исходной точки'});continue;}
   const chance=report.confidence==='high'?.8:report.confidence==='medium'?.6:.35;
   const hash=(report.id+from).split('').reduce((n,c)=>(n*33+c.charCodeAt(0))>>>0,0),success=(hash%100)/100<chance;
   report.status=success?'acted':'inconclusive';report.used=from;
   const record={n:index+1,report:report.id,objectId:object.id,objectType:object.type,targetName:object.name,place:report.place,by:G.player,defender:owner,name:report.place,pop:t.pop,lon:t.lon,lat:t.lat,type:'strike',date:from,days:1,attempted:true,success,mass:this.mass(a.t),text:success?'По игровой оценке удар снизил организованность противника на этом участке.':'Удар выполнен, но поражение цели не подтверждено; преимущество не начислено.'};
   // No universal timed bonus: combat reads the surviving target and its function.
   state.history.push(record);resolved.push(record);
  }
  state.history=state.history.slice(-80);return resolved;
 },
 resolveGeneral(acts,from,existing=[],data={}){
  const state=this.ensure(),rows=[];
  for(const [i,a] of acts.entries()){
   if(a.k==='ev'||String(a.t).includes('[операция:')||!this.strikeOrder(a.t)||existing.some(s=>s.n===i+1)||/\[разведка:/i.test(a.t))continue;
   // A reconnaissance order requires its own valid report; an independent
   // missile order may target the same place without consuming that report.
   if(/по\s+развед|по\s+донесени/i.test(a.t))continue;
   // «Мосты через Днепр» name the river, not the city of Днепр.
   const river=/(?:через|на|по|вдоль|за)\s+Днеп(?:р|ре|ру|ра)(?![\p{L}])/iu.test(a.t);
   const named=TurnFlow.targets(a.t).filter(t=>!(river&&Front.norm(t.name)===Front.norm('Днепр'))),mass=this.mass(a.t);
   // A mass strike without a named city is resolved by the engine against real
   // infrastructure objects. A single named strike keeps the city-level path.
   const doctrine=typeof Infra==='undefined'?'all':Infra.doctrine(a.t);
   let country=/украин/i.test(a.t)?'UKR':/росси|\bРФ\b/i.test(a.t)?'RUS':null;
   // An order may name a site without naming the country ("удар по НПЗ в
   // Кременчуге"). Infer it from the place the player did name.
   if(!country&&named.length){const owner=Operations.owner(Front.find(named[0].name)||{});if(owner==='UKR'||owner==='RUS')country=owner;}
   // Or the order names a real object directly; then the object knows its side.
   const matched=typeof Infra==='undefined'?[]:Infra.matchOrder(a.t);
   if(!country&&matched.length)country=matched[0].side;
   // «По энергосистеме противника»: the one enemy state the player is at war with.
   if(!country&&/противник|врага|враж|неприятел/i.test(a.t)){const en=Game.enemies(G.player).filter(t=>t==='UKR'||t==='RUS');if(en.length===1)country=en[0];}
   if(!country&&river){const en=Game.enemies(G.player).filter(t=>t==='UKR'||t==='RUS');if(en.length===1)country=en[0];}
   let targets=[];
   const limit=mass?Math.max(1,Math.min(12,Math.floor(Strategy.side(G.player,from).stock/Strategy.rules.costMass))):1;
   // The objects of the forecast, in its order: the host already wrote about them.
   for(const p of typeof Infra==='undefined'?[]:this.pinned(a,from)){let o=Infra.byId(p.objectId);
    if(!o&&p.adhoc){const t=Front.find(p.adhoc.place);if(t)o=Infra.adhoc(p.adhoc.side,t,p.adhoc.type,p.adhoc.label);}
    if(!o||o.id!==p.objectId||!Game.enemies(G.player).includes(Operations.owner({lon:o.lon,lat:o.lat})))continue;p.used=true;
    targets.push({name:o.name,place:o.city,lon:o.lon,lat:o.lat,objectId:o.id,objectType:o.type,targetType:o.type,targetName:o.name,area:false,pin:p});}
   const pinnedN=targets.length;
   if(!pinnedN&&typeof Infra!=='undefined'&&country){
    const hint=Infra.typeHint(a.t),enemies=Game.enemies(G.player);
    const eligible=o=>o.side===country&&Infra.onMap(o)&&Infra.eff(o)<.75&&(!hint||hint.includes(o.type))&&(o.type!=='npp'||/аэс|атомн/i.test(a.t))&&enemies.includes(Operations.owner({lon:o.lon,lat:o.lat}));
    const exact=matched.filter(o=>Front.norm(a.t).includes(Front.norm(o.name))).filter(eligible);
    let pool=exact.length?exact:named.length?named.flatMap(t=>Infra.at(country,t.name)).filter(eligible):Infra.pick(country,{n:12,doctrine:hint?'all':doctrine,eligible,npp:/аэс|атомн/i.test(a.t),seed:from+'|'+G.turn+'|'+i});
    // Suggestions are preferences within the authorized object pool, never a
    // switch back to regional damage or permission to strike another country.
    const suggestions=(Array.isArray(data.strike_targets)?data.strike_targets:[]).filter(s=>s&&+s.n===i+1).map(s=>Front.find(s.place)?.name).filter(Boolean).map(Front.norm);
    pool=[...new Map(pool.map(o=>[o.id,o])).values()].sort((a,b)=>Number(suggestions.includes(Front.norm(b.city)))-Number(suggestions.includes(Front.norm(a.city))));
    targets=pool.slice(0,Math.max(1,limit)).map(o=>({name:o.name,place:o.city,lon:o.lon,lat:o.lat,objectId:o.id,objectType:o.type,targetType:o.type,targetName:o.name,area:false}));
   }
   // 2.0: an object missing from the catalog becomes a campaign object at an
   // enemy-held place the model named. Physics (range, ammo, defences) still applies.
   if(!targets.length&&typeof Infra!=='undefined'&&Infra.adhoc){
    for(const raw of (Array.isArray(data.strike_targets)?data.strike_targets:[]).filter(s=>s&&+s.n===i+1).slice(0,Math.max(1,limit))){
     let t=Front.find(String(raw.place||''));if(!t)continue;const owner=Operations.owner(t);if(!Game.enemies(G.player).includes(owner)||country&&owner!==country)continue;
     // «Склад под Чугуевом» named at Харьков: the object stands at the nearby town its name gives.
     const near=typeof raw.object==='string'?TurnFlow.targets(raw.object).map(q=>Front.find(q.name)).find(q=>q&&Front.norm(q.name)!==Front.norm(t.name)&&Operations.owner(q)===owner&&Front.km([q.lon,q.lat],[t.lon,t.lat])<=60):null;if(near)t=near;
     const o=Infra.adhoc(owner,t,raw.type,typeof raw.object==='string'?raw.object:'');if(o)targets.push({name:o.name,place:o.city,lon:o.lon,lat:o.lat,objectId:o.id,objectType:o.type,targetType:o.type,targetName:o.name,area:false});
    }
   }
   // The order names an object type at an enemy-held town the catalog does not
   // cover («склад боеприпасов под Харьковом»): a campaign object of that type there.
   if(!targets.length&&typeof Infra!=='undefined'&&Infra.adhoc){const hint=Infra.typeHint(a.t);
    if(hint)for(const t0 of named.slice(0,1)){const t=Front.find(t0.name);if(!t)continue;const owner=Operations.owner(t);if(!Game.enemies(G.player).includes(owner)||country&&owner!==country)continue;
     const o=Infra.adhoc(owner,t,hint[0],/(?<![\p{L}])(?:пво|зрк|зенитн|с-300|с-400)/iu.test(a.t)?'Позиции ПВО':'');if(o)targets.push({name:o.name,place:o.city,lon:o.lon,lat:o.lat,objectId:o.id,objectType:o.type,targetType:o.type,targetName:o.name,area:false});}}
   if(!targets.length){
    // A town of a country the player is not at war with: say so, do not ask to «specify the target».
    const third=named.map(t=>({t,owner:Operations.owner(Front.find(t.name)||t)})).find(x=>x.owner&&x.owner!==G.player&&!Front.side(G.player).has(x.owner)&&!Game.enemies(G.player).includes(x.owner))||this.foreign(a.t);
    if(third){rows.push({n:i+1,place:third.t.name,thirdParty:third.owner,mass,error:`Удар не наносился: ${third.t.name===Game.cn(third.owner)?'цель':third.t.name+' —'} на территории государства «${Game.cn(third.owner)}», с которым нет войны. Нападение на третью страну требует отдельного политического решения.`});continue;}
    rows.push({n:i+1,place:named[0]?.name||null,error:named.length?`${named[0].name}: в районе нет подходящего объекта противника для удара. Уточните цель.`:'Цель удара не определена: укажите город или объект на территории противника.',mass});continue;}
   for(const t of targets.slice(0,Math.max(limit,pinnedN))){
    const id='strike_'+G.turn+'_'+i+'_'+rows.length;
    // A launch is a recorded event; it is not proof of damage or a city capture.
    const record={n:i+1,id,place:t.place||t.name,name:t.objectId?t.name:t.name,lon:t.lon,lat:t.lat,pop:0,by:G.player,defender:Operations.owner(t),type:'strike',date:from,days:1,mass,attempted:true,success:false,area:!!t.area,targetType:t.targetType,targetName:t.targetName,objectId:t.objectId,objectType:t.objectType,doctrine,typeHint:Infra.typeHint(a.t),...(t.pin?{pinSuccess:!!t.pin.success}:{}),text:'Удар выполнен. Результаты поражения целей уточняются; территориальных изменений это не означает.'};
    rows.push(record);state.history.push(record);
   }
  }
  state.history=state.history.slice(-80);return rows;
 },
 // Живой рассказ ИИ об ударе игрока остаётся главным текстом карточки, если
 // движок подтвердил хотя бы одно поражение и рассказ не заявляет захватов.
 // Сухой проверенный список уходит в «Читать подробности».
 story(rows,issue,ai){
  if(!rows.some(s=>s.success))return null;
  const clean=t=>typeof WarReport!=='undefined'?WarReport.clean(t):String(t||'');
  const safe=t=>t&&t.length>=40&&!(typeof TurnFlow!=='undefined'&&TurnFlow.claim(t));
  // The story must be about a strike that hit: an AI event naming a hit town,
  // else the text of the order whose strike hit. Never another order's story.
  const hit=rows.filter(s=>s.success),near=t=>hit.some(s=>Front.norm(s.place||'')===Front.norm(t.name)||Number.isFinite(s.lat)&&Number.isFinite(t.lat)&&Front.km([s.lon,s.lat],[t.lon,t.lat])<=30);
  for(const e of ai||[]){const text=clean(e.text).trim();if(safe(e.title+'. '+text)&&TurnFlow.targets(e.title+'. '+text).some(near))return {title:clean(e.title).trim().slice(0,140),text:text.slice(0,700)};}
  const ns=new Set(hit.map(s=>s.n).filter(n=>n!=null));
  for(const r of issue.results||[]){if(!ns.has(r.n))continue;const text=clean(r.reportedText||r.text).trim();if(safe(text))return {title:null,text:text.slice(0,700)};}
  return null;
 },
 publish(issue){
  const aiStories=[];
  const launched=(issue.strikes||[]).filter(s=>s.attempted&&!s.error);
  if(launched.length||issue.acts.some(a=>this.strikeOnly(a))){
   // Discard provider-authored strike markers for these orders: their damage
   // claims may disagree with the resolved record used in the newspaper.
   const removed=new Set();G.marks=G.marks.filter(m=>{
    const replace=!G.aiMarks&&m.issue===issue.n&&(!m.tag||m.tag===G.player)&&m.engine!=='combat'&&m.engine!=='strike'&&/ракет|авиаудар|обстрел|бомбард|нанес.{0,12}удар|удар (?:по|нанес)/i.test(m.title+' '+m.text);
    if(replace)removed.add(m.id);return !replace;
   });issue.marks=issue.marks.filter(id=>!removed.has(id));
   if(issue.acts.some(a=>this.strikeOnly(a)))issue.events=issue.events.filter(e=>{const drop=(e.tags||[])[0]===G.player&&/ракет|авиаудар|обстрел|бомбард|нанес.{0,12}удар|удар по/i.test(e.title+' '+e.text);if(drop&&e.world)aiStories.push(e);return !drop;});
  }
  // A strike on a third country was refused: AI news of that strike and of
  // reactions to it describe something that did not happen.
  for(const s of (issue.strikes||[]).filter(s=>s.error&&s.thirdParty)){
   const place=Front.norm(s.place||''),country=String(Game.cn(s.thirdParty)||'').slice(0,5).toLowerCase(),before=issue.events.length;
   issue.events=issue.events.filter(e=>{if(e.strikeVerified||e.frontVerified)return true;const text=(e.title||'')+' '+(e.text||''),low=text.toLowerCase();
    const cap=this.capitals[s.thirdParty]?.[0],nato=['POL','LTU','LVA','EST','ROU','DEU','GBR','FRA','USA','CZE','HUN','TUR','ITA','ESP','NLD','CAN','NOR','GRC','FIN','SWE'].includes(s.thirdParty);
    const about=place&&TurnFlow.targets(text).some(t=>Front.norm(t.name)===place)||country&&low.includes(country)||cap&&new RegExp('(?<![\\p{L}])(?:'+cap+')','iu').test(low);
    if(!about&&nato&&/нато|североатлант/i.test(low)&&/нападени|агресси|стать\S*\s*5|пят\S*\s+стат/i.test(low))return false;
    return !(about&&/удар|ракет|нападен|агресс|атак|бомб|обстрел|взрыв/i.test(text));});
   if(issue.events.length<before)TurnFlow.note(issue,{kind:'strike',n:s.n,what:s.place||'удар',asked:'новости об ударе',applied:'убраны',reason:`удар по государству «${Game.cn(s.thirdParty)}» не наносился — новости о нём и реакции на него убраны`});
  }
  // 2.0 beta 21: the AI's marker of a strike gets the salvo scheme of the
  // engine's record; the engine adds no marker of its own.
  if(G.aiMarks){const used=new Set();for(const [i,s] of (issue.strikes||[]).entries()){if(!s.attempted||s.error||!Number.isFinite(s.lon)||!Number.isFinite(s.lat))continue;
    const m=(G.marks||[]).filter(m=>m.issue===issue.n&&!m.engine&&!used.has(m.id)&&Number.isFinite(+m.lat)&&Number.isFinite(+m.lon)&&Front.km([+m.lon,+m.lat],[s.lon,s.lat])<=15).sort((a,b)=>Front.km([+a.lon,+a.lat],[s.lon,s.lat])-Front.km([+b.lon,+b.lat],[s.lon,s.lat]))[0];
    if(m){used.add(m.id);Object.assign(m,{engine:'strike',strikeRef:i,lat:s.lat,lon:s.lon,tag:s.by});}}}
  for(const [i,s] of (issue.strikes||[]).entries()){
   if(G.aiMarks)break;
   if(!s.attempted||s.error||!Number.isFinite(s.lon)||!Number.isFinite(s.lat))continue;
   const title=(s.success?'Попадание: ':s.attempted?'Удар: ':'Цель: ')+(s.targetName?s.targetName+' · ':'')+s.place;
   const id='strike_'+issue.n+'_'+i;
   G.marks.push({id,title,text:s.text+(s.area?' Игровой объект показан в районе города; метка не задаёт точные координаты реального объекта.':''),lat:s.lat,lon:s.lon,icon:'war',tag:s.by,date:s.date,issue:issue.n,tie:'turns:2',until:G.turn+3,engine:'strike',strikeRef:i});issue.marks.push(id);
  }
  for(const by of new Set(launched.map(s=>s.by))){const rows=launched.filter(s=>s.by===by);
   // 2.0 beta 19: an enemy strike that hit nothing is news of a repelled
   // attack, not «Удар: Белгород. Данных о поражении целей пока нет».
   if(by!==G.player&&!rows.some(s=>s.success)){const places=[...new Set(rows.map(s=>s.place).filter(Boolean))];if(!places.length)continue;
    // 2.0 beta 20 (party on beta 19): «Атака на Донецк отражена» in six issues
    // of thirteen. A repelled attack on a place already told of in the last
    // three issues stays out of the chronicle.
    if((G.issues||[]).slice(-3).some(p=>(p.events||[]).some(e=>e.tags?.[0]===by&&/^Атака на .* отражена$/.test(e.title||'')&&places.some(x=>(e.title||'').includes(x))))){(issue.quietStrikes=issue.quietStrikes||[]).push({by,places});continue;}
    issue.events.push({date:rows[0].date,title:`Атака на ${places.slice(0,2).join(' и ')} отражена`,text:`${Game.cn(by)} пыталась нанести удар по ${places.length===1?'городу '+places[0]:'городам: '+places.join(', ')}. ПВО отразила атаку, серьёзных разрушений нет.`,tags:[by],imp:1,strikeVerified:true,strikeObjects:[]});continue;}
   // 2.0 beta 19: the same object hit again a turn later is a new strike, not a copy of last month's card.
   const ids=rows.filter(s=>s.success&&s.objectId).map(s=>s.objectId).sort(),prev=ids.length?(G.issues||[]).slice(-2).some(p=>(p.events||[]).some(e=>e.strikeVerified&&e.tags?.[0]===by&&Array.isArray(e.strikeObjects)&&e.strikeObjects.join()===ids.join())||(p.strikes||[]).filter(s=>s.by===by&&s.success&&s.objectId).map(s=>s.objectId).sort().join()===ids.join()):false;
   if(prev&&by!==G.player&&rows.length===ids.length){const name=(typeof Infra!=='undefined'&&Infra.byId(ids[0])?.name)||rows[0].targetName||rows[0].place,digest=typeof Infra==='undefined'?null:Infra.digest(rows,by);
    issue.events.push({date:rows[0].date,title:ids.length===1?`Повторный удар: ${name}`:'Повторные удары по тем же объектам',text:`${Game.cn(by)} снова ударила по ${ids.length===1?'объекту «'+String(name).replace(/[«»]/g,'')+'»':'уже поражённым объектам'}: восстановление откладывается.`,details:digest?[digest.text,digest.detail].filter(Boolean).join('\n'):'',tags:[by],imp:1,strikeVerified:true,strikeObjects:ids});continue;}
   // Three text formats: a single object, a group, or a news digest.
   const digest=typeof Infra==='undefined'?null:Infra.digest(rows,by);
   const story=by===G.player?this.story(rows,issue,aiStories):null;
   if(digest&&story)issue.events.push({date:rows[0].date,title:story.title||digest.title,text:story.text,details:[digest.text,digest.detail].filter(Boolean).join('\n'),tags:[by],imp:rows.length>=4?3:2,strikeVerified:true,strikeNarrated:true,...(story.title?{strikeTitled:true}:{})});
   else if(digest)issue.events.push({date:rows[0].date,title:digest.title,text:digest.text,details:digest.detail,tags:[by],imp:rows.length>=4?3:2,strikeVerified:true});
   else if(story){const sum=`${Game.cn(by)}: удары выполнены по целям: ${rows.map(s=>s.place).join(', ')}. ${rows.every(s=>s.success)?'Поражение целей подтверждено.':'Часть целей поражена, остальные результаты уточняются.'}`;
    issue.events.push({date:rows[0].date,title:story.title||(rows.length===1?`Удар: ${(rows[0].objectId&&typeof Infra!=='undefined'&&Infra.byId(rows[0].objectId)?.name)||rows[0].targetName||rows[0].place}`:rows.some(s=>s.mass)?'Массированная воздушная атака':'Удары по целям противника'),text:story.text,details:sum,tags:[by],imp:2,strikeVerified:true,strikeNarrated:true,...(story.title?{strikeTitled:true}:{})});}
   else issue.events.push({date:rows[0].date,title:rows.length===1?`Удар: ${(rows[0].objectId&&typeof Infra!=='undefined'&&Infra.byId(rows[0].objectId)?.name)||rows[0].targetName||rows[0].place}`:rows.some(s=>s.mass)?'Массированная воздушная атака':'Удары по целям противника',text:this.plainStrike(by,rows),tags:[by],imp:2,strikeVerified:true});}
  for(let n=1;n<=issue.acts.length;n++)if(this.strikeOnly(issue.acts[n-1])){let r=issue.results.find(r=>r.n===n);if(!r){r={n};issue.results.push(r);}}
 },
 // 2.0 beta 12: the feed line of a strike nobody narrated reads as news, not
 // as an engine log («Украина: удары выполнены по целям: Донецк. Результаты
 // поражения целей уточняются» — scenario run #4, most turns).
 plainStrike(by,rows){const places=[...new Set(rows.map(s=>s.place).filter(Boolean))];
  return `${Game.cn(by)}: ${rows.length===1||places.length===1?'нанесён удар по городу '+places[0]:'нанесены удары по городам: '+places.join(', ')}. ${rows.every(s=>s.success)?'Цели поражены.':rows.some(s=>s.success)?'Часть целей поражена, по остальным данные уточняются.':'Поражение целей не подтверждено.'}`;},
 // A damage claim that is not negated or hedged in its own sentence.
 damageClaim(s){s=String(s||'');return /уничтож|поражен|пораж[её]н|порази|разруш|выведен.{0,6}из строя|сожж|подорва|горит|пожар|детонац|попадани|обесточ|парализ/i.test(s)&&!/не\s+(?:удалось|подтвержд|поражен|пораж|уничтож|достиг|зафиксир|установлен|дал[аио]?|дали|принес|принёс|привел|привёл|привели|позволил\p{L}*|нанес\p{L}*\s+(?:\p{L}+\s+)?(?:ущерб|урон|повреждени))|без\s+подтвержд|уточня|перехвач|сбит|отраж[её]н|отразил|сорван|сорвал|промах|неизвестн|неясн/iu.test(s);},
 // The story says a strike took place at all («удар нанесён», «ракеты выпущены»).
 struck(s){s=String(s||'');return /(?<![\p{L}])(?:удар\p{L}*\s+(?:\p{L}+\s+){0,3}?(?:нанес[её]н|нанесли|нанесла|наносится|наносились|наносили|проведен|проведён|выполнен)|нанес\p{L}*\s+(?:\p{L}+\s+){0,3}?удар|(?:выпущен|запущен)\p{L}*\s+(?:\p{L}+\s+){0,2}?ракет|ракет\p{L}*\s+(?:\p{L}+\s+){0,2}?(?:выпущен|запущен|поразил|ударил)|обстрел\p{L}*\s+(?:\p{L}+\s+){0,2}?(?:провед|нанес|выполн))/iu.test(s)&&!/(?<![\p{L}])не\s+(?:нанос|нанес|провод|провед|выполн|был|было|запуск|выпуск)/iu.test(s);},
 // An edit of a refuted strike story still claims damage the engine did not confirm.
 overclaim(text,strike){const sentences=String(text||'').split(/(?<=[.!?])\s+|\n+/).filter(x=>this.damageClaim(x));if(!sentences.length||!strike)return false;
  if(strike.none)return true;const towns=(strike.towns||[]).map(Front.norm);return sentences.some(x=>TurnFlow.targets(x).some(t=>towns.includes(Front.norm(t.name))));},
 result(r,issue,order){
  if(!this.strikeOnly(order))return false;
  const rows=(issue.strikes||[]).filter(s=>s.n===r.n||s.n==null&&s.report&&String(order).includes('[разведка:'+s.report+']'));
  r.reportedText=r.reportedText||r.text;r.kind='strike';delete r.error;const own=String(r.reportedText||'').trim();
  // 2.0 beta 5: a refuted strike story goes to the editor like a refuted capture (TurnFlow.verify merges these).
  const sentences=t=>own.split(/(?<=[.!?])\s+|\n+/).filter(x=>x.trim()&&(!t||t(x))),fix=(why,claims,strike)=>{if(Array.isArray(issue.strikeFixes)&&own)issue.strikeFixes.push({id:'r'+r.n,original:{text:own},why,claims:claims.length?claims:sentences(),strike});};
  if(!rows.length){r.ok='частично';const why='Исполнение удара не подтверждено: нет распознаваемой цели на территории противника.';r.text=own?TurnFlow.amend(own,why):why;if(own)TurnFlow.note(issue,{kind:'strike',n:r.n,what:'удар по приказу '+r.n,asked:own.slice(0,200),applied:'удар не засчитан',reason:why});return true;}
  const attempted=rows.filter(s=>s.attempted||s.type==='strike'&&!s.error),errors=rows.filter(s=>s.error);
  r.ok=errors.length&&!attempted.length?'ошибка':attempted.every(s=>s.success)&&attempted.length?'успех':'частично';
  // A strike on a known object is reported by that object's consequences, not
  // by a generic "3 districts" formula. The generic line survives only when
  // the engine has nothing concrete to say.
  const objects=typeof Infra==='undefined'?[]:attempted.filter(s=>s.success&&s.objectId).map(s=>({s,o:Infra.byId(s.objectId)})).filter(x=>x.o);
  const missed=attempted.filter(s=>!s.success).length;
  r.text=errors.length&&!attempted.length?errors[0].error
   :attempted.some(s=>s.report)?WarReport.merge(attempted.map(s=>`${s.place}: ${s.text}`))
   :objects.length?WarReport.merge(objects.map(x=>x.s.text))+(missed?` Ещё по ${missed} ${missed===1?'цели':'целям'} поражение не подтверждено.`:'')
   :`Удар выполнен в ${attempted.length} ${attempted.length===1?'районе':'районах'}. `+(attempted.some(s=>s.damage)?`Поражение целей подтверждено в ${attempted.filter(s=>s.success).length} из ${attempted.length} районов; снабжение и производство на поражённых участках нарушены.`:'Результаты поражения целей уточняются.');
  // Names of the objects the engine aimed at, so a miss is not «1 район».
  const aimed=attempted.filter(s=>!s.success&&!s.report).map(s=>s.targetName||s.place).filter(Boolean);
  if(aimed.length&&!objects.length&&!attempted.some(s=>s.report))r.text=`${[...new Set(aimed)].slice(0,4).join(', ')}: удар выполнен, поражение не подтверждено.`+(attempted.some(s=>s.success)?` Поражено целей: ${attempted.filter(s=>s.success).length} из ${attempted.length}.`:'');
  const spent=attempted.reduce((n,s)=>n+(+s.ammoSpent||0),0);
  if(spent){const left=typeof Strategy!=='undefined'?Math.round(Strategy.side(G.player).stock):null;r.details=`Ударный боезапас: израсходовано ${Math.round(spent)} ед.`+(left!=null?`, в резерве — ${left} ед.; пополняется по мере производства.`:'.');}
  if(errors.length&&!attempted.length)r.error=errors[0].error;
  // The model's story stays the card text; the engine's verified list is the detail.
  // A strike that did not happen, or damage the engine did not confirm, is cut and explained.
  // 2.0 beta 6: damage is claimed by a sentence that is not negated or hedged
  // («существенных разрушений не зафиксировано», «удары были сорваны ПВО» are not claims; corpus #5).
  if(own){const engine=r.text,damage=sentences(x=>this.damageClaim(x)),claimsDamage=damage.length>0;
   // A strike on a third country did not happen: the story of it is not kept at all.
   if(errors.length&&!attempted.length&&errors.some(s=>s.thirdParty)){r.text=engine;r.engineFix=true;TurnFlow.note(issue,{kind:'strike',n:r.n,what:errors.find(s=>s.thirdParty).place||'удар по приказу '+r.n,asked:own.slice(0,200),applied:'удар не выполнен',reason:engine});}
   else if(errors.length&&!attempted.length){r.text=TurnFlow.amend(own,engine);const told=sentences(x=>this.damageClaim(x)||this.struck(x));if(told.length)fix(`Удар не наносился: ${engine}`,told,{none:true,notExecuted:true});TurnFlow.note(issue,{kind:'strike',n:r.n,what:'удар по приказу '+r.n,asked:own.slice(0,200),applied:'удар не выполнен',reason:engine});}
   else if(claimsDamage&&!attempted.some(s=>s.success)){r.text=TurnFlow.amend(own,'поражение цели не подтверждено.');fix(`Удар нанесён, но поражение не подтверждено (ПВО, РЭБ, промахи): ${[...new Set(attempted.map(s=>s.targetName||s.place).filter(Boolean))].slice(0,6).join(', ')||'цель'}.`,sentences(x=>this.damageClaim(x)),{none:true});r.details=[engine,r.details].filter(Boolean).join(' ');TurnFlow.note(issue,{kind:'strike',n:r.n,what:'удар по приказу '+r.n,asked:own.slice(0,200),applied:'поражение не подтверждено',reason:'расчёт попадания по ПВО и качеству ударных средств'});}
   else{
    // Towns the story names as hit, where the engine confirmed no hit nearby.
    const hit=attempted.filter(s=>s.success),enemy=new Set(Game.enemies(G.player));
    // A hit confirms the towns its object is named by («склад под Чугуевом») and,
    // for a campaign object placed at a town, the area around it (60 km).
    const named=s=>TurnFlow.targets(String(s.targetName||s.name||'')).map(t=>Front.norm(t.name)),adhoc=s=>typeof Infra!=='undefined'&&!!(s.objectId&&Infra.byId(s.objectId)?.adhoc);
    const confirmed=t=>hit.some(s=>Front.norm(s.place||'')===Front.norm(t.name)||named(s).includes(Front.norm(t.name))||Number.isFinite(s.lat)&&Number.isFinite(t.lat)&&Front.km([s.lon,s.lat],[t.lon,t.lat])<=(adhoc(s)?60:25));
    let unconfirmed=claimsDamage?TurnFlow.targets(damage.join(' ')).filter(t=>(typeof Operations==='undefined'||enemy.has(Operations.owner(t)))&&!confirmed(t)):[];
    // «в районе Балаклеи/Чугуева»: one confirmed name confirms its alternative.
    if(unconfirmed.length)for(const m of own.matchAll(/([\p{L}-]+(?:\s*\/\s*[\p{L}-]+)+)/gu)){const group=TurnFlow.targets(m[1].replace(/\s*\/\s*/g,', '));if(group.some(t=>confirmed(t)))unconfirmed=unconfirmed.filter(t=>!group.some(q=>Front.norm(q.name)===Front.norm(t.name)));}
    if(unconfirmed.length){const names=unconfirmed.map(t=>t.name).join(', ');r.text=TurnFlow.amend(own,`${names}: поражение не подтверждено — удары по ${unconfirmed.length===1?'этому пункту':'этим пунктам'} не засчитаны.`);r.engineFix=true;
     const norm=new Set(unconfirmed.map(t=>Front.norm(t.name))),hits=attempted.filter(s=>s.success).map(s=>s.targetName||s.place).filter(Boolean);
     fix(`${names}: поражение не подтверждено, там удары не засчитаны.`+(hits.length?` Подтверждено поражение: ${[...new Set(hits)].slice(0,8).join(', ')}.`:''),sentences(x=>this.damageClaim(x)&&TurnFlow.targets(x).some(t=>norm.has(Front.norm(t.name)))),{towns:unconfirmed.map(t=>t.name)});TurnFlow.note(issue,{kind:'strike',n:r.n,what:names,asked:own.slice(0,200),applied:'поражение не подтверждено',reason:'в расчёте ударов нет подтверждённого поражения в '+(unconfirmed.length===1?'этом пункте':'этих пунктах')});}
    else r.text=own;
    r.details=[engine,r.details].filter(Boolean).join(' ');}}
  return true;
 },
 modifier(by,t,date){return this.ensure().effects.some(e=>e.by===by&&e.start<=date&&e.until>date&&Front.km([e.lon,e.lat],[t.lon,t.lat])<=35)?1.12:1;},
 brief(){return 'СЕКРЕТНЫЕ СВЕДЕНИЯ (игровые оценки, не установленный факт):\n'+JSON.stringify(this.ensure().reports.filter(r=>r.expires>=G.date&&r.status==='new'))+'\nВременные местные эффекты: '+JSON.stringify(this.ensure().effects)+'\nНе приписывай реальные номера бригад без данных этой партии. Текст разведки не даёт бонуса: требуется отдельный приказ игрока и проверка движком.';}
};
