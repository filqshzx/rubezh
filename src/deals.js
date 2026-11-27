// 2.0 beta 19: договорённость из чата доводится до итога (партия на beta 18:
// с Ираном договорились о беспилотниках 3 марта, а к 7 июля «техгруппа
// дорабатывает документацию»). У каждой договорённости есть срок; к сроку
// игра её исполняет — поставка в войска, торговля в экономике — или
// договорённость срывается с названной причиной.
const Deals={
 // Родительный и творительный падежи для карточек: «из Ирана», «с Ираном».
 CASES:{IRN:['Ирана','Ираном'],HUN:['Венгрии','Венгрией'],CHN:['Китая','Китаем'],PRK:['КНДР','КНДР'],BLR:['Белоруссии','Белоруссией'],TUR:['Турции','Турцией'],IND:['Индии','Индией'],SRB:['Сербии','Сербией'],KAZ:['Казахстана','Казахстаном'],SYR:['Сирии','Сирией'],VEN:['Венесуэлы','Венесуэлой'],CUB:['Кубы','Кубой'],ARM:['Армении','Арменией'],AZE:['Азербайджана','Азербайджаном'],UZB:['Узбекистана','Узбекистаном'],SAU:['Саудовской Аравии','Саудовской Аравией'],ARE:['ОАЭ','ОАЭ'],ISR:['Израиля','Израилем'],EGY:['Египта','Египтом'],BRA:['Бразилии','Бразилией'],ZAF:['ЮАР','ЮАР'],MMR:['Мьянмы','Мьянмой'],ERI:['Эритреи','Эритреей'],NIC:['Никарагуа','Никарагуа'],USA:['США','США'],GBR:['Великобритании','Великобританией'],DEU:['Германии','Германией'],FRA:['Франции','Францией'],POL:['Польши','Польшей'],ITA:['Италии','Италией'],CAN:['Канады','Канадой'],JPN:['Японии','Японией'],KOR:['Южной Кореи','Южной Кореей'],AUS:['Австралии','Австралией'],NLD:['Нидерландов','Нидерландами'],NOR:['Норвегии','Норвегией'],SWE:['Швеции','Швецией'],FIN:['Финляндии','Финляндией'],DNK:['Дании','Данией'],CZE:['Чехии','Чехией'],SVK:['Словакии','Словакией'],ROU:['Румынии','Румынией'],BGR:['Болгарии','Болгарией'],LTU:['Литвы','Литвой'],LVA:['Латвии','Латвией'],EST:['Эстонии','Эстонией'],ESP:['Испании','Испанией'],PRT:['Португалии','Португалией'],GRC:['Греции','Грецией'],MDA:['Молдавии','Молдавией'],GEO:['Грузии','Грузией'],UKR:['Украины','Украиной'],RUS:['России','Россией']},
 gen(t){return this.CASES[t]?.[0]||`страны «${Game.cn(t)}»`;},
 ins(t){return this.CASES[t]?.[1]||`страной «${Game.cn(t)}»`;},
 // What the deal is about: a delivery to the army, trade, or only words.
 KINDS:{
  strike:{re:/беспилот|бпла|дрон|шахед|герань|ракет|крылат|баллистич/i,due:49,every:28,max:6,title:'ударные средства'},
  ammo:{re:/снаряд|боеприпас|патрон|мин(?:ы|омет)|артиллер/i,due:28,every:28,max:6,title:'боеприпасы'},
  arms:{re:/вооружени|техник[аиу]|танк|бронетехн|самол[её]т|вертол[её]т|зенитн|пво|зрк|оружи/i,due:42,every:42,max:4,title:'вооружение'},
  trade:{re:/газ|нефт|оплат|рубл|торгов|экспорт|импорт|кредит|инвест|поставк[аиу]\s+(?:зерна|удобрен|угля|металл|товар)|расч[её]т|банк|swift|платеж|платёж/i,due:21},
 },
 classify(text){const s=String(text||'');for(const k of ['strike','ammo','arms','trade'])if(this.KINDS[k].re.test(s))return k;return 'political';},
 // Nominative and genitive of the delivered goods, from the deal's words.
 goods(r){const s=String(r.text||''),kind=r.goods||r.kind;
  if(kind==='strike')return /беспилот|бпла|дрон|шахед|герань/i.test(s)?['ударные беспилотники','ударных беспилотников']:['ракеты','ракет'];
  if(kind==='ammo')return /снаряд/i.test(s)?['снаряды','снарядов']:['боеприпасы','боеприпасов'];
  return ['вооружение','вооружения'];},
 ensure(){
  if(!G)return [];G.deals=G.deals||[];if(G.v===2)return G.deals;
  // Saves before beta 19 keep chat deals only as text in G.pacts.
  if(!G.dealsMigrated){G.dealsMigrated=true;
   for(const p of G.pacts||[])if(/\(договорённость в чате\)$/.test(String(p.text||''))&&!G.deals.some(d=>d.text===p.text.replace(/\s*\(договорённость в чате\)$/,'')))this.add({parties:p.parties,text:p.text.replace(/\s*\(договорённость в чате\)$/,''),date:p.date},true);}
  return G.deals;},
 add(x,migrated){
  const me=G.player,parties=[...new Set((x.parties||[]).filter(Boolean))],partner=parties.find(t=>t!==me)||null,text=String(x.text||'').trim();
  if(!partner||!text)return null;G.deals=G.deals||[];
  // 2.0 beta 20: a deal fixed by the player («Закрепить договорённость») comes
  // with its kind, term and volume from the chat; joint production is a kind.
  const given=['strike','ammo','arms','trade','production','political','ceasefire'].includes(x.kind)?x.kind:null;
  const kind=given||this.classify(text),goods=kind==='production'?(['strike','ammo','arms'].find(g=>this.KINDS[g].re.test(text))||'arms'):null,k=this.KINDS[kind],date=x.date||G.date,day=s=>/^\d{4}-\d{2}-\d{2}$/.test(String(s||''))?String(s):null;
  let due=day(x.due)&&day(x.due)>=date?day(x.due):kind==='production'?D.add(date,90):k?D.add(date,k.due):date;
  // An old deal past its term is delivered on the next turn, not retroactively.
  if(migrated&&due<=G.date)due=D.add(G.date,7);
  const words=kind==='political'||kind==='ceasefire';
  const r={id:'deal_'+(G.deals.length+1)+'_'+partner,partner,parties,text,kind,date,due,status:words&&!day(x.end)?'done':'active',deliveries:0,delayed:0,total:0,...(goods?{goods}:{}),...(day(x.end)?{end:day(x.end)}:{}),...(x.qty?{qty:String(x.qty).slice(0,120)}:{}),...(+x.every>0?{every:Math.max(7,Math.min(120,Math.round(+x.every)))}:{}),...(+x.count>0?{max:Math.max(1,Math.min(24,Math.round(+x.count)))}:{}),...(x.title?{title:String(x.title).slice(0,120)}:{}),...(x.thread?{thread:x.thread}:{})};
  G.deals.push(r);return r;},
 note(r){if(r.kind==='political'||r.kind==='ceasefire')return r.end?`Действует до ${D.ru(r.end)}.`:'';if(r.kind==='trade')return `Договорённость вступит в силу к ${D.ru(r.due)}.`;if(r.kind==='production')return `Первая продукция ожидается к ${D.ru(r.due)}.`;return `Первая поставка ожидается к ${D.ru(r.due)}.`;},
 live(){return this.ensure().filter(r=>['active','delivering','working'].includes(r.status));},
 // For the advisor, the partner's chat and the plan step: what is due and when.
 brief(){const rows=this.ensure().slice(-12);if(!rows.length)return '';
  const unit=r=>(r.goods||r.kind)==='strike'?'ед. ударного резерва':'из 100 к показателю армии',sum=r=>r.total?`, всего пришло +${Math.round(r.total*10)/10} ${unit(r)}`:'',vol=r=>r.qty?` (объём: ${r.qty})`:'';
  const st=r=>r.status==='active'?(r.kind==='trade'?`вступит в силу к ${D.ru(r.due)}`:r.kind==='production'?`производство запускается, первая продукция к ${D.ru(r.due)}`:(r.kind==='political'||r.kind==='ceasefire')?`действует до ${D.ru(r.end||r.due)}`:`первая поставка ожидается к ${D.ru(r.due)}`)+vol(r):r.status==='delivering'?`${r.kind==='production'?'производство идёт':'поставки идут'}: ${r.deliveries} ${r.deliveries===1?'партия':'партии'}${sum(r)}, следующая к ${D.ru(r.due)}${vol(r)}`:r.status==='working'?'действует':r.status==='done'?(r.kind==='political'?'зафиксирована':'исполнена'):r.status==='failed'?'сорвана'+(r.why?': '+r.why:''):r.status;
  return 'ДОГОВОРЁННОСТИ ИГРОКА (их исполняет игра — сроки и итоги отсюда, не выдумывай других):\n'+rows.map(r=>`- [${r.id}] с ${this.ins(r.partner)} от ${D.ru(r.date)}: ${String(r.text).slice(0,220)} — ${st(r)}.`).join('\n');},
 prompt(){const rows=this.live();if(!rows.length)return '';
  return '\n'+this.brief()+'\nЕсли по событиям этой партии страна-партнёр отказывается от договорённости или откладывает её (война, санкции, смена власти, давление союзников), верни deal_updates:[{"id":"id договорённости","status":"failed|delayed","why":"почему"}]; иначе ничего не возвращай — договорённость исполнится в срок.\n';},
 // The plan step may break or delay a deal, with a reason.
 updates(d,iss){for(const u of Array.isArray(d?.deal_updates)?d.deal_updates:[]){const r=this.live().find(x=>x.id===u?.id);if(!r)continue;const why=String(u.why||'').trim().slice(0,200);
  if(u.status==='failed'){r.status='failed';r.why=why||'партнёр отказался';r.end=iss.to;this.card(iss,r,'failed');}
  else if(u.status==='delayed'&&r.delayed<1){r.delayed++;r.due=D.add(r.due,21);r.why=why;}}},
 // Deliveries and failures of the period.
 tick(iss,from,to,d){
  if(G?.v===2)return;this.ensure();this.updates(d,iss);const me=G.player;
  for(const r of this.live()){
   // Words and truces have a term: done when it passes (their content is the host's, via the ledger).
   if(r.kind==='political'||r.kind==='ceasefire'){if((r.end||r.due)<=to){r.status='done';}continue;}
   if(Game.atWar(r.partner,me)||!G.C[r.partner]){r.status='failed';r.why='партнёр оказался по другую сторону войны';r.end=to;this.card(iss,r,'failed');continue;}
   if(r.kind==='trade'){if(r.status==='active'&&r.due<=to){r.status='working';r.end=null;this.card(iss,r,'working');}continue;}
   const k=r.kind==='production'?{every:30,max:12}:this.KINDS[r.kind];if(!k)continue;const every=r.every||k.every,max=r.max||k.max;let guard=0;
   while((r.status==='active'||r.status==='delivering')&&r.due<=to&&guard++<4){
    const first=r.deliveries===0;this.deliver(r,first);r.deliveries++;r.total=(+r.total||0)+(+r.lastAdded||0);this.card(iss,r,first?'first':'next');
    if(r.deliveries>=max){r.status='done';r.end=r.due;break;}
    r.status='delivering';r.due=D.add(r.due,every);}
  }},
 deliver(r,first){const me=G.player,kind=r.goods||r.kind;
  if(kind==='strike'&&typeof Strategy!=='undefined'){const s=Strategy.side(me,G.date),add=r.kind==='production'?30:first?60:40,before=s.stock;s.stock=Math.min(Strategy.rules.stockCap,s.stock+add);r.lastAdded=Math.round(s.stock-before);return;}
  if(typeof Military!=='undefined'){const s=Military.side(me),f=kind==='ammo'?'logistics':'technology',was=Number.isFinite(+s.base[f])?+s.base[f]:50,cap=kind==='ammo'?80:75;s.base[f]=Math.min(cap,was+(first?3:2));r.lastAdded=+(s.base[f]-was).toFixed(1);}},
 card(iss,r,what){const P=Game.cn(r.partner),[nom,gen]=this.goods(r),date=what!=='failed'&&r.due<=iss.to&&r.due>=iss.from?r.due:iss.to,terms=`Условия: ${String(r.text).replace(/[.\s]+$/,'')}.`;let title,text,details='';
  const made=r.kind==='production',strikeKind=(r.goods||r.kind)==='strike';
  if(made&&(what==='first'||what==='next')){title=what==='first'?`Совместное с ${this.ins(r.partner)} производство дало первую продукцию`:`Совместное производство с ${this.ins(r.partner)}: новая партия ${gen}`;text=what==='first'?`Запущенное по договорённости с ${this.ins(r.partner)} от ${D.ru(r.date)} производство выпустило первую партию: ${nom} уходят в войска. Дальше — по графику.`:`Совместное производство с ${this.ins(r.partner)} работает по графику: в войска ушла ${r.deliveries}-я партия.`;details=(strikeKind?`Ударный резерв пополнен на ${r.lastAdded} ед.`:`Показатель армии вырос на ${r.lastAdded} из 100.`)+(what==='first'?' '+terms:'');}
  else if(what==='first'){title=`Первые ${nom} из ${this.gen(r.partner)} поступили в войска`;text=`По договорённости с ${this.ins(r.partner)} от ${D.ru(r.date)} в войска пришла первая партия ${gen}. Следующие партии — по графику.`;details=(strikeKind?`Ударный резерв пополнен на ${r.lastAdded} ед.`:`Показатель армии вырос на ${r.lastAdded} из 100.`)+' '+terms;}
  else if(what==='next'){title=`Новая партия ${gen} из ${this.gen(r.partner)}`;text=`Поставки по договорённости с ${this.ins(r.partner)} идут по графику: в войска пришла ${r.deliveries}-я партия.`;details=strikeKind?`Ударный резерв пополнен на ${r.lastAdded} ед.`:`Показатель армии вырос на ${r.lastAdded} из 100.`;}
  else if(what==='working'){title=`Договорённость с ${this.ins(r.partner)} заработала`;text=`Вступила в силу договорённость от ${D.ru(r.date)}: торговля и расчёты с ${this.ins(r.partner)} идут по согласованной схеме.`;details='Внешняя торговля поддерживает экономику, пока договорённость действует. '+terms;}
  else {title=`Договорённость с ${this.ins(r.partner)} сорвана`;text=`${P} не исполнит договорённость от ${D.ru(r.date)}: ${String(r.why||'партнёр отказался').replace(/[.\s]+$/,'')}.`;}
  iss.events.push({date,title,text,tags:[G.player,r.partner],imp:2,dealId:r.id,...(details?{details}:{})});
  (iss.deals=iss.deals||[]).push({id:r.id,what,partner:r.partner,kind:r.kind});},
 fixV2(d,thId,parties,text,norm){
  const partner=parties.find(t=>t!==G.player);if(!partner)throw Error('Не удалось определить страну-партнёра');
  const kind=['strike','ammo','arms','trade','production','political','ceasefire'].includes(d.kind)?d.kind:this.classify(text);
  const title=AIWorld.text(d.title,'название договорённости',160,true),due=d.due?AIWorld.date(d.due,'срок договорённости',true):D.add(G.date,this.KINDS[kind]?.due||(kind==='production'?90:7)),end=d.end?AIWorld.date(d.end,'конец договорённости',true):'';
  if(due<G.date||end&&end<due)throw Error('ИИ вернул некорректные сроки договорённости');
  const dup=(G.pacts||[]).find(p=>p.thread===thId&&p.deal&&norm(p.text)===norm(text));if(dup){Game.post(thId,'SYS','Эта договорённость уже закреплена.');return dup;}
  const id='deal_'+Date.now().toString(36),qty=AIWorld.text(d.qty,'объём',120,true),every=d.every_days==null?null:AIWorld.integer(d.every_days,'периодичность',7,120),count=d.count==null?null:AIWorld.integer(d.count,'число партий',1,24),row={parties,text,date:G.date,thread:thId,kind,due,...(end?{end}:{}),...(qty?{qty}:{}),...(every?{every}:{}),...(count?{count}:{}),deal:id};
  G.pacts=G.pacts||[];G.pacts.push(row);
  G.procs=G.procs||[];G.procs.push({id,title:'Исполнение договорённости: '+(title||text.slice(0,110)),owner:partner,start:G.date,progress:0,eta:due,status:'active',note:text,spent:0,thread:thId});
  Game.post(thId,'SYS','Договорённость закреплена: '+text.replace(/[.\s]+$/,'')+'. ИИ будет вести её исполнение; первый ориентир — '+D.ru(due)+'.',false,{ai:true});
  for(const m of G.threads[thId].msgs)if(m.dealHint)delete m.dealHint;
  return row;
 },
 // 2.0 beta 20: a chat agreement is recorded only when the player presses
 // «Закрепить договорённость». The secretary (lite) reads the talk and returns
 // the terms the game can carry out: kind, term, volume — or says there is none.
 async fix(thId){
  const th=G.threads?.[thId];if(!th||thId==='adv')throw Error('Закрепить можно только договорённость с другой страной');
  const me=G.player,mc=G.C[me],talk=th.msgs.slice(-24).filter(m=>m.from!=='SYS').map(m=>`${m.from==='ME'?'ИГРОК — '+Game.cn(me):Game.cn(m.from)+' ('+(Game.leader(m.from)||'')+')'} [${m.date}]: ${m.text}`).join('\n');
  if(!th.msgs.some(m=>m.from==='ME'))throw Error('В переписке ещё нет ваших сообщений');
  const sys=`Ты — секретарь переговоров в песочнице альтернативной истории. Игрок — ${mc.lt} ${mc.L} (${Game.cn(me)}, код ${me}). По переписке определи, есть ли в ней КОНКРЕТНАЯ договорённость, с которой явно согласились обе стороны — игрок и собеседник (последняя по времени, если их несколько). Намерение, вопрос, обещание подумать, условие без согласия — не договорённость: тогда ok:false и why — коротко, чего не хватает. Если договорённость есть — опиши её так, чтобы игра могла её исполнять: kind — strike (ударные дроны, ракеты), ammo (снаряды, боеприпасы), arms (техника, ПВО, вооружение), production (совместное производство, сборка, завод на территории игрока или партнёра для игрока), trade (торговля, энергоносители, расчёты, кредиты, инвестиции), ceasefire (перемирие, прекращение огня, гуманитарные коридоры), political (заявления, поддержка, посредничество, визиты, обмены, прочее). due — когда реально первая поставка, вступление в силу, первая продукция или начало перемирия (если в переписке названо — по переписке; иначе правдоподобно: поставка недели, производство месяцы); end — когда договорённость истекает (для перемирия — его конец), иначе null. qty — объём словами, как в переписке, или null. every_days и count — периодичность и число партий, если оговорены. parties — коды стран-участниц, включая ${me}. Текущая дата ${G.date}. Верни ТОЛЬКО JSON: {"ok":true,"title":"коротко","text":"суть: кто, что, где, когда, сколько","kind":"…","parties":["${me}","код"],"due":"YYYY-MM-DD","end":"YYYY-MM-DD или null","qty":"или null","every_days":null,"count":null,"why":null}`;
  const r=await AI.call('lite',{system:sys,prompt:`УЧАСТНИКИ: ${th.members.map(t=>t+' — '+Game.cn(t)).join(', ')}\nПЕРЕПИСКА:\n${talk}`,temp:.2,max:2048,think:'low',timeout:60000});
  const d=r?.data||{};
  if(!d.ok||!d.text){const why=String(d.why||'в переписке нет конкретной договорённости, с которой согласились обе стороны').replace(/[.\s]+$/,'');Game.post(thId,'SYS','Договорённость не закреплена: '+why+'.');return null;}
  const parties=[...new Set([me,...(Array.isArray(d.parties)?d.parties:[]).map(x=>Game.tag(x)).filter(Boolean),...(th.members.length===1?th.members:[])])].filter(t=>t===me||th.members.includes(t));
  const text=String(d.text).trim().slice(0,400),norm=s=>String(s||'').toLowerCase().replace(/[^а-яёa-z0-9]+/gi,' ').trim();
  if(G.v===2)return this.fixV2(d,thId,parties,text,norm);
  const dup=this.ensure().find(x=>x.thread===thId&&['active','delivering','working','done'].includes(x.status)&&norm(x.text)===norm(text));
  if(dup){Game.post(thId,'SYS','Эта договорённость уже закреплена.');return dup;}
  const deal=this.add({parties,text,kind:d.kind,due:d.due,end:d.end,qty:d.qty,every:d.every_days,count:d.count,title:d.title,date:G.date,thread:thId});
  if(!deal){Game.post(thId,'SYS','Договорённость не закреплена: не удалось определить страну-партнёра.');return null;}
  G.pacts=G.pacts||[];G.pacts.push({parties,text:text+' (договорённость в чате)',date:G.date});
  if(typeof Ledger!=='undefined')Ledger.add({kind:'agreement',title:d.title||text,text,parties,due:deal.end||deal.due,qty:d.qty,deal:deal.id,thread:thId},'player');
  Game.post(thId,'SYS','Договорённость закреплена: '+text.replace(/[.\s]+$/,'')+'.'+(this.note(deal)?' '+this.note(deal):''));
  for(const m of th.msgs)if(m.dealHint)delete m.dealHint;
  return deal;},
 // Trade deals in force: an engine-owned pseudo-policy for Economy.apply.
 policies(from,to,out){if(G?.v===2)return out;const me=G.player,n=this.ensure().filter(r=>r.kind==='trade'&&r.status==='working').length;if(!n)return out;
  out[me]=out[me]||{};out[me].trade={kind:'trade',amount:Math.min(3,n),date:from,assumption:'Действующие внешнеторговые договорённости.'};return out;}
};
