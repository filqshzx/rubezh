// Рассказчик: второй проход хода. ИИ мира уже принял решения, код их
// зафиксировал; рассказчик переписывает заголовок и заметки только по этим
// фактам. Только детерминированная чистка (ремонт в окружении, точные
// цифры о противнике) — без переписывания ИИ.
const Narrator={
 // Заметка, обещающая восстановление в отрезанном или занятом районе.
 repairClaim:/восстанов|ремонт|отстро|возобнов\S*\s+(?:работ|производств)|запущен|введ\S*\s+в\s+строй/i,
 enemyNumber:/(поддержк|рейтинг|одобрен|доверие|боеспособн|снабжен|укомплектован|потер)[^.!?]{0,80}?\s(?:на|до|в|около|примерно)?\s*\d+[.,]?\d*\s*(?:%|процент\S*)/i,
 sanitize(iss){
  if(!iss||!Array.isArray(iss.events))return 0;let fixed=0;const me=G.player,en=new Set(Game.enemies(me));
  for(const e of iss.events){
   if(!e.world)continue;const all=(e.title||'')+'. '+(e.text||'');
   // 2.0 beta 22 (party on beta 21: Warsaw's repair corridor for ВСУ hardware
   // became «Киев: район в окружении» at Warsaw): no engine rewrite of the AI-host's news.
   if(!iss.aiPlaces&&typeof Zone!=='undefined'&&this.repairClaim.test(all)){
    const t=TurnFlow.targets(all).map(t=>({t,z:Zone.of(t,Operations.owner(t)||me)})).find(x=>x.z==='encircled');
    if(t){e.reportedTitle=e.reportedTitle||e.title;e.title=t.t.name+': район в окружении';e.text=Zone.repairText('encircled',true)+' '+this.keep(e.text,s=>!this.repairClaim.test(s));fixed++;}
   }
   // Точные проценты о противнике — только словами разведки.
   if((e.tags||[]).some(t=>en.has(t))){const before=e.text;e.text=this.split(e.text).map(s=>this.enemyNumber.test(s)?s.replace(/\s(?:на|до|в|около|примерно)?\s*\d+[.,]?\d*\s*(?:%|процент\S*)/gi,'').replace(/\s+([,.])/g,'$1')+(/по\s+данным|по\s+оценк/i.test(s)?'':' (оценка разведки)'):s).join(' ');if(e.text!==before)fixed++;}
  }
  return fixed;
 },
 split(s){return String(s||'').split(/(?<=[.!?])\s+/).filter(Boolean);},
 keep(s,fn){return this.split(s).filter(fn).join(' ');},
 // Зафиксированные факты хода — единственный материал для рассказчика.
 facts(iss){
  const me=G.player,rows=[];
  for(const f of iss.front||[])rows.push(`фронт: ${Game.cn(f.by)} — ${({captured:'занят',encircled:'окружён',assault:'бои на подступах',advancing:'продвижение у'})[f.state]||'бои у'} ${f.n}`);
  for(const t of iss.terr||[])rows.push(`граница: ${Game.regById[t.id]?.n||t.id} → ${Game.cn(t.to)}`);
  for(const r of iss.results||[])if(r.text)rows.push(`приказ ${r.n} (${r.ok||'—'}): ${String(r.text).slice(0,220)}`);
  for(const s of (iss.strikes||[]).slice(0,8))if(s&&s.name&&!s.error)rows.push(`удар: ${Game.cn(s.by)} по объекту «${s.name}»${s.place&&s.place!==s.name?' ('+s.place+')':''}`);
  for(const s of iss.stats||[])if(PUBLIC_FIELDS.includes(s.f)&&s.from!=null)rows.push(`статистика ${Game.cn(s.tag)}: ${s.f==='cur'?'курс':FIELDS[s.f][0]} ${s.from} → ${s.to}`);
  for(const e of iss.events||[])if(!e.world)rows.push(`подтверждено: ${e.title}`);
  return rows.slice(0,60);
 },
 // Литературная правка ИИ («тон агентства новостей») убрана: она стирала
 // конкретику — имена, суммы, цитаты. Правила фактов теперь в основном промпте,
 // а здесь остаётся только детерминированная чистка. Экономит один запрос за ход.
 async write(iss){
  return {fixed:this.sanitize(iss),rewritten:(iss.events||[]).filter(e=>e.rewritten).length};
 },
 // 2.0 beta 18: the engine's own cards (programme and development stages,
 // assignments, aid) were dry templates. The story rewrites them in live words
 // (rewrites); a rewrite that loses a name or adds a town or a number keeps
 // the template.
 norm(s){return String(s||'').toLowerCase().replace(/ё/g,'е').replace(/[«»"“”„]/g,'').replace(/\s+/g,' ').trim();},
 rewrite(iss,list,cards){
  if(!Array.isArray(list)||!Array.isArray(cards)||!cards.length)return 0;let done=0;
  // 2.0 beta 21: towns and numbers the period's facts name are not «new».
  const ctx=[...(iss.front||[]).map(f=>f.n),...(iss.strikes||[]).map(s=>(s.place||'')+' '+(s.targetName||'')),...(iss.results||[]).map(r=>r.text||''),...(iss.events||[]).filter(e=>e.world).map(e=>e.title+' '+e.text)].join(' ');
  for(const x of list.slice(0,16)){
   if(!x||typeof x!=='object')continue;const title0=cards[Math.round(+x.of)-1];if(!title0)continue;
   const e=(iss.events||[]).find(e=>!e.world&&!e.rewritten&&this.norm(e.title)===this.norm(title0));if(!e)continue;
   const clean=s=>{s=String(s||'').replace(/\s+/g,' ').trim();return typeof WarReport!=='undefined'?WarReport.clean(s):s;},title=clean(x.title).replace(/[.\s]+$/,''),text=clean(x.text);
   if(!this.goodRewrite(e,title,text,ctx))continue;
   e.reportedTitle=e.reportedTitle||e.title;e.reportedText=e.reportedText||e.text;e.title=title;e.text=text;e.rewritten=true;done++;
   const place=typeof Game!=='undefined'&&Game.placeOf?Game.placeOf(x):null;if(place)e.place=place;
  }
  return done;
 },
 goodRewrite(e,title,text,ctx=''){
  if(title.length<8||title.length>150||text.length<40||text.length>1000)return false;
  if(/движ[оке]к?|(?<![а-я])игр[аеуы](?![а-я])|клетк|сетк|итог\S*\s+период|json/i.test(title+' '+text))return false;
  // The card's details stay under the rewrite: what they name may be left out.
  const card=[e.title,e.text].join(' '),was=[card,e.details||'',ctx].join(' '),now=this.norm(title+' '+text);
  // Every name in quotes stays.
  for(const q of card.matchAll(/«([^«»]{2,60})»/g)){const w=this.norm(q[1]).split(' ')[0];if(w&&!now.includes(w))return false;}
  // Towns: none of the card lost, none added.
  if(typeof TurnFlow!=='undefined'&&typeof Front!=='undefined'){const towns=s=>new Set(TurnFlow.targets(s).map(t=>Front.norm(t.name))),a=towns(card),all=towns(was),b=towns(title+' '+text);
   // 2.0 beta 21: a rewrite may leave a town to the details; it adds none the period does not know.
   for(const t of b)if(!all.has(t))return false;}
  // Numbers: only those of the card.
  const nums=s=>(String(s).match(/\d+(?:[.,]\d+)?/g)||[]).map(v=>v.replace(',','.')),known=new Set(nums(was));
  return !nums(title+' '+text).some(v=>!known.has(v));
 },
 // 2.0 beta 18 (party 1): «Выборы в Южной Корее», «Пентагон отклонил МиГ-29» —
 // the real calendar of 2022 crowded out the answers to the player's orders.
 // At most two background stories a period: no cause, not about the player's
 // country or its war.
 // 2.0 beta 19: after the game left real 2022 (RealHistory) a cause does not
 // save a story about the outside world (Macron's majority «на фоне инфляции»),
 // and no background story stays at all.
 background(e,strict){if(!e?.world||e.cause&&!strict)return false;const me=G.player,side=[me,...Game.enemies(me)];if((e.tags||[]).some(t=>side.includes(t)))return false;
  const words=side.flatMap(t=>{const c=G.C[t],n=String(Game.cn(t)||''),L=String(c?.L||'').split(/\s+/).at(-1);return [n.slice(0,Math.max(4,n.length-2)),L.length>3?L.slice(0,L.length-1):''];}).filter(w=>w&&w.length>=4);
  const extra={RUS:['российск','москв','кремл','рубл'],UKR:['украинск','киев','всу'],DPR:['донецк','донбасс'],LPR:['луганск','донбасс']};
  const s=this.norm(e.title+' '+e.text+(strict?' '+(e.cause||''):''));return ![...words.map(w=>this.norm(w)),...side.flatMap(t=>extra[t]||[])].some(w=>s.includes(w));},
 trimBackground(iss){const strict=typeof RealHistory!=='undefined'&&!!RealHistory.active(),limit=strict?0:2,bg=(iss.events||[]).filter(e=>this.background(e,strict));if(bg.length<=limit)return 0;
  const keep=new Set(bg.slice().sort((a,b)=>(b.imp||1)-(a.imp||1)).slice(0,limit));const cut=bg.filter(e=>!keep.has(e));
  iss.events=iss.events.filter(e=>!cut.includes(e));iss.trimmed=[...(iss.trimmed||[]),...cut.map(e=>e.title)];return cut.length;},
 // 2.0 beta 11: итоги рассчитанного хода для второго шага — выпуска. Строится
 // на копии партии сразу после расчёта (G — состояние на конец периода).
 reading(d){if(!d)return '';const kinds={ground:'наземный',strike:'удар',technology:'технологии',adaptation:'боевой опыт',training:'подготовка',logistics:'снабжение',military_production:'военное производство',industry:'промышленность',recovery:'восстановление',welfare:'социальная мера',tax:'налоги',initiative:'инициатива',diplomacy:'дипломатия',media:'информация'},ground={offensive:'наступление',encircle:'окружение',defend:'оборона',withdraw:'отвод'};
  return [kinds[d.kind]||d.kind||'',d.groundType?ground[d.groundType]||d.groundType:'',d.targets?.length?'цели: '+d.targets.join(', '):'',d.from?'из: '+d.from:'',d.regions?.length?'области: '+d.regions.map(id=>Game.regById[id]?.n||id).join(', '):'',d.wide?'весь фронт':'',d.maneuver?'манёвр: '+(d.anchors||[]).join(', '):'',d.restrictions?.length?'запреты: '+d.restrictions.map(r=>[...(r.targets||[]),...(r.regions||[]).map(id=>Game.regById[id]?.n||id)].join(', ')||'везде').join('; '):'',d.cancel?'отмена':''].filter(Boolean).join(', ');},
 // Placeholders of the engine for an order with no computed result.
 STUB:/^(Поручение принято к исполнению; итогов за период пока нет|Принято к исполнению; заметных итогов за этот период нет)\.?$/,
 OPEN:'исход решаешь ты — игра эту меру не считает',
 NONE:'без изменений — игра по этому приказу ничего не изменила (нечего менять или отменять): скажи это прямо и назови правдоподобную причину',
 // 2.0 beta 17: a running programme (mobilisation, training, development) has
 // no «result» yet; «без заметного итога» made the story write «указ о
 // мобилизации не развёрнут» (run #9: domestic-01).
 // 2.0 beta 18 (party 1): «продумать план против санкций» came back as «провал —
 // возвращён на переработку». A plan is ready and goes to the player; the
 // urgent measures the order names are taken at once.
 PLAN:'план готов — штаб подготовил план и передал его игроку на утверждение (советник попросит дать добро в чате); неотложные меры, которых прямо требует приказ (например, «стабилизировать экономику»), уже приняты — назови их конкретно (кто, что сделал, первый результат); ok "успех"',
 RUNNING:'исполняется — мера введена и действует, эффект нарастает со временем (этапы и сроки — в фактах)',
 DEV:['technology','adaptation','training','logistics','military_production'],
 // Share of a front region held by the side of a tag (allies included), or null.
 share(id,tag){if(typeof Front==='undefined'||!Front.has?.(id))return null;const side=Front.side(tag),sh=Front.shares(id);if(!sh.length)return null;return sh.filter(x=>side.has(x.tag)).reduce((n,x)=>n+x.p,0);},
 partial(me){if(typeof Front==='undefined'||!Front.F?.regs)return [];return Front.F.regs.map(id=>{const s=this.share(id,me);return s!=null&&s>=0.05&&s<0.95?{id,name:Game.regById[id]?.n||id,p:Math.round(s*100)}:null;}).filter(Boolean).sort((a,b)=>b.p-a.p);},
 // «Черниговская область полностью перешла…» while a part is still the enemy's: softened.
 fixRegions(text){if(!text||typeof Front==='undefined'||!Front.F?.regs)return text;let out=String(text);
  for(const id of Front.F.regs){const r=Game.regById[id];if(!r||!/област|кра[йя]|республик/i.test(r.n))continue;const stem=r.n.split(/\s+/)[0].replace(/(ая|ий|ой|ое)$/,'');if(stem.length<5||!out.includes(stem))continue;
   const sh=Front.shares(id);if(!sh.length||sh[0].p>=0.95)continue;const side=Front.side(sh[0].tag),top=sh.filter(x=>side.has(x.tag)).reduce((n,x)=>n+x.p,0);if(top>=0.95)continue;
   out=out.split(/(?<=[.!?…])\s+/).map(s=>{if(!s.includes(stem)||!/полност|целиком|вс[яюей]\s+(?:территори|област)|зачищен/i.test(s))return s;
    const whole=/[Вв]ся территория|всю территорию|(?<![А-Яа-яЁё])[Вв]ся\s+\S+\s+област/.test(s);
    return s.replace(/Вся территория/g,'Большая часть территории').replace(/вся территория/g,'большая часть территории').replace(/всю территорию/g,'большую часть территории').replace(/(?<![А-Яа-яЁё])Вся\s+(?=\S+\s+област)/g,'Большая часть ').replace(/(?<![А-Яа-яЁё])вся\s+(?=\S+\s+област)/g,'большая часть ').replace(/полностью\s+/g,whole?'':'в основном ').replace(/целиком\s+/g,whole?'':'в основном ').replace(/\s*полностью(?![А-Яа-яЁё])/g,'').replace(/(?<![А-Яа-яЁё])зачищен(а|о|ы)?(?![А-Яа-яЁё])/g,(m,e)=>'в основном зачищен'+(e||'')).replace(/в основном\s+в основном/g,'в основном');}).join(' ');}
  return out;},
 // 2.0 beta 24 (save of 2024-11-10: the advisor called the south of the Odesa
 // region «полностью под нашим контролем» — Измаил, Килия, Белгород-Днестровский
 // were Ukrainian): who holds what, for the advisor chat, from the map.
 holds(me){if(typeof Front==='undefined'||!Front.ready||!Front.ready())return '';const F=Front,side=F.side(me),en=new Set(Game.enemies(me)),tg=G.front.tags,rows=[];
  const part=this.partial(me).slice(0,10),ids=new Set(part.map(x=>x.id)),towns={};
  for(const q of F.F.towns){if(q[3]<10000)continue;const c=Combat.anchor({lon:q[1],lat:q[2]});if(c<0)continue;const id=F.F.regs[F.reg[c]];if(!ids.has(id))continue;const o=tg[F.own[c]];if(!o||side.has(o))continue;(towns[id]=towns[id]||[]).push([q[3],q[0]]);}
  for(const x of part)rows.push(`- ${x.name}: у нас около ${x.p}%${towns[x.id]?.length?`; противник держит ${towns[x.id].sort((a,b)=>b[0]-a[0]).slice(0,8).map(t=>t[1]).join(', ')}`:''}`);
  for(const t of [me,...en].filter((x,i,a)=>a.indexOf(x)===i&&['RUS','UKR'].includes(x)))for(const p of (Combat.detached?Combat.detached(t):[]))if(p.towns.length)rows.push(`- Оторванная часть (${Game.cn(t)}): ${p.towns.join(', ')} — ${p.supplied?'снабжение идёт через соседей — '+p.via.map(x=>Game.cn(x)).join(', '):'без снабжения'}${p.closed.length?` (${p.closed.map(x=>Game.cn(x)).join(', ')} не пропускает)`:''}`);
  const st={encircled:[],assault:[]},cache={};for(const o of G.front.objectives||[]){if(!side.has(o.by))continue;const s=Combat.state(o,o.by,cache);if(s&&st[s.status]&&!st[s.status].includes(o.name))st[s.status].push(o.name);}
  if(st.encircled.length)rows.push(`- В окружении, но НЕ взяты: ${st.encircled.slice(0,12).join(', ')}`);if(st.assault.length)rows.push(`- Идут бои, НЕ взяты: ${st.assault.slice(0,12).join(', ')}`);
  const h=typeof Hunt!=='undefined'?Hunt.known():'';if(h)rows.push(`- Розыск: ${h}`);
  if(!rows.length)return '';
  return `КТО ЧТО ДЕРЖИТ (по карте на ${G.date}; о контроле над городами и областями говори только по этому блоку и БОЕВОМУ РЕЕСТРУ):\n${rows.join('\n')}\nГород в окружении или под ударом — не взят. «Полностью», «вся область», «под нашим контролем» — только если это так по карте; если не уверен — скажи, что держит противник.`;},
 // A sentence claiming an enemy-held town as ours is replaced with the map's fact.
 fixHolds(text,me){if(!text||typeof TurnFlow==='undefined'||typeof Operations==='undefined')return text;const side=Front.side(me);
  const claim=/(под\s+(?:нашим|полным|нашим\s+полным)\s+контрол|полностью\s+(?:наш|под|зачищ|освобо|взят|контрол)|(?<![\p{L}])взят[аоы]?(?![\p{L}])|взяли|освобожд[её]н|освободили|зачищен|в\s+наших\s+руках|наш[аи]?\s+(?:город|территори))/iu,denied=/(?<![\p{L}])не\s+(?:\S+\s+){0,2}?(?:взят|под|контрол|освобо|зачищ|наш)/iu;
  return String(text).split(/(?<=[.!?…])\s+/).map(s=>{if(!claim.test(s)||denied.test(s))return s;
   // «Владимир Владимирович, …» — an address, not the town of Владимир.
   const m=s.match(/^((?:[А-ЯЁ][а-яё]+\s+)?[А-ЯЁ][а-яё]+(?:ович|евич|ич|овна|евна|ична),\s*)/),pre=m?m[1]:'',body=s.slice(pre.length);let ts=[];try{ts=TurnFlow.targets(body);}catch(_){}
   const theirs=ts.filter(t=>{const o=Operations.owner(t);return o&&!side.has(o);});if(!theirs.length)return s;
   const cache={},words=theirs.slice(0,4).map(t=>{const st=Combat.state(t,me,cache);return `${t.name}${st&&st.status==='encircled'?' (в окружении)':''}`;});
   return `${pre}${pre?'по':'По'} карте ${words.join(', ')} пока держит противник.`;}).join(' ');},
 regionClaims(iss){if(!iss)return 0;let n=0;const fix=(o,k)=>{if(o&&typeof o[k]==='string'){const v=this.fixRegions(o[k]);if(v!==o[k]){o[k]=v;n++;}}};
  for(const e of iss.events||[]){fix(e,'title');fix(e,'text');}for(const r of iss.results||[]){fix(r,'title');fix(r,'text');fix(r,'advice');}fix(iss,'head');return n;},
 sheet(iss){
  const me=G.player,side=Front.side(me),clip=(s,k=420)=>{s=String(s||'').replace(/\s+/g,' ').trim();return s.length>k?s.slice(0,k-1)+'…':s;},rows=[],short=s=>s?s.slice(8,10)+'.'+s.slice(5,7):'';
  const who=t=>t===me?'ваши войска':({RUS:'ВС РФ',UKR:'ВСУ',DPR:'ДНР',LPR:'ЛНР'})[t]||Game.cn(t);
  rows.push(`ИТОГИ ПЕРИОДА ${iss.from} — ${iss.to} (расчёт игры; это истина — тексты выпуска обязаны с ней совпадать):`);
  // Orders: how each was read, the verdict and the facts of the engine.
  const acts=iss.acts||[];
  rows.push('ПО ПРИКАЗАМ (номер — для results):');
  if(!acts.length)rows.push('новых приказов нет — действующий курс продолжается.');
  acts.forEach((t,i)=>{const n=i+1,r=(iss.results||[]).find(x=>x.n===n)||{},d=(iss.orderDecisions||[])[i],part=(iss.orderParts||[])[i];
   const head=`${n}. «${clip(t,220)}»`+(part?` (часть ${part.part} из ${part.total} приказа «${clip(part.order,160)}»)`:'');
   const how=this.reading(d);let verdict=null,facts='';
   if(d&&d.mode&&d.mode!=='execute'){verdict=/question|ask/.test(d.mode)?'вопрос — дай ответ по существу, это не исполнение':this.PLAN;
    // 2.0 beta 18: the plan prepared for this order, as the player will see it in the advisor's chat.
    if(verdict===this.PLAN&&typeof WorldSim!=='undefined'){const rec=(G.assignments||[]).find(r=>r.source===t&&r.created===iss.from),p=rec&&WorldSim.ensure().projects.find(p=>p.proposal&&p.planFor===rec.id);
     if(p)facts=`план «${clip(p.title,140)}» — ${clip(p.goal,200)}; этапы: ${p.steps.map(s=>clip(s.title,90)+' ('+s.days+' дн.)').join('; ')}.`;}}
   else if(d?.pending){verdict='ждёт условия — в этом периоде не исполнялся';facts=TurnFlow.pendingWhy(d);
    const towns=(d.conditions||[]).flatMap(c=>TurnFlow.targets(c)),done=towns.filter(q=>['captured','encircled'].includes(TurnFlow.status(q,me).status));
    if(done.length)facts+=` Сейчас: ${done.map(q=>q.name+' — '+(TurnFlow.status(q,me).status==='captured'?'взят':'окружён')).join(', ')}.`;}
   // The dry run has no story yet: «ИИ не описал исполнение» is its own artifact.
   const notes=[...new Set((iss.journal||[]).filter(j=>j.n===n&&j.reason&&!/^ИИ не описал исполнение/.test(j.reason)).map(j=>clip(j.reason,200)))].slice(0,3);
   if(verdict==null){const own=String(r.text||'').trim();
    // 2.0 beta 16: a decree, a dismissal or a curfew has no mechanic of its own.
    // The engine's placeholder («принято к исполнению, итогов нет») read as the
    // verdict made the story write «прорабатывается», «ждёт утверждения» for
    // decisions of the head of state (run #8: domestic-02…09, humanitarian-01…06).
    // A measure of a mechanic with nothing computed (a programme to stop that
    // does not exist, cancel-02) changed nothing: the story says so and why.
    if(!r.error&&!String(r.details||'').trim()&&(!own||this.STUB.test(own))&&!['ground','strike'].includes(d?.kind)&&!notes.length)verdict=!d||d.kind==='initiative'?this.OPEN:this.NONE;
    else if(!r.error&&(r.kind==='development'||this.DEV.includes(d?.kind))&&!/провал/i.test(String(r.ok||''))){verdict=this.RUNNING;
     facts=[own&&!this.STUB.test(own)?clip(own,520):'',r.details?clip(r.details,420):''].filter(Boolean).join(' ');}
    else{verdict=r.error?'ошибка — '+clip(r.error,200):r.ok||'без заметного итога';
     facts=[own&&!this.STUB.test(own)&&r.text!==r.error?clip(r.text,520):'',r.details?clip(r.details,420):''].filter(Boolean).join(' ');}}
   rows.push(`${head}${how?' — '+how:''}. Итог: ${verdict}.${facts?' Факты: '+facts:''}${notes.length?' Отказы и поправки: '+notes.join('; '):''}`);
  });
  // Front: every town that changed hands or is fought for, by side.
  const caps=iss.front||[],state=c=>typeof WarReport!=='undefined'?WarReport.capState(c):c.state,bare=c=>typeof WarReport!=='undefined'?WarReport.bare(c.n):c.n;
  const list=(a,k=24)=>{const u=[...new Map(a.map(c=>[Front.norm(bare(c)),c])).values()];return u.slice(0,k).map(c=>bare(c)+(c.date&&c.date<iss.to?' ('+short(c.date)+')':'')+(c.by!==me&&side.has(c.by)?' — '+who(c.by):'')).join(', ')+(u.length>k?` и ещё ${u.length-k}`:'');};
  const group=(arr,label)=>{const by=s=>arr.filter(c=>state(c)===s),out=[];
   // 2.0 beta 21 (Фастов: taken by ВСУ on 2 May, Russian again by the end of the period — the card said «оставлен»).
   const held=c=>{const t=Front.find(bare(c));return !t||typeof TurnFlow==='undefined'||G.date!==iss.to||TurnFlow.status(t,c.by).status==='captured';},taken=by('captured'),lostBack=taken.filter(c=>!held(c));
   if(taken.length>lostBack.length)out.push('заняты: '+list(taken.filter(held)));if(lostBack.length)out.push('заняты, но к концу периода снова потеряны (так и пиши — бои шли, пункт не удержан): '+list(lostBack));if(by('encircled').length)out.push('окружены: '+list(by('encircled')));
   if(by('assault').length)out.push('штурм идёт, город держится: '+list(by('assault')));if(by('landing').length)out.push('высадка: '+list(by('landing')));
   // «Продвижение: Сартана» and «Сартана» taken in the same period: the town is taken.
   const done=new Set(['captured','encircled','assault','landing'].flatMap(by).map(c=>Front.norm(bare(c)))),near=by('advancing').filter(c=>!done.has(Front.norm(bare(c))));
   if(near.length)out.push('продвижение на подступах, пункт не взят: '+list(near));
   return label+': '+(out.length?out.join('; '):'территориальных изменений нет')+'.';};
  rows.push('ФРОНТ ЗА ПЕРИОД:');rows.push(group(caps.filter(c=>side.has(c.by)),'Ваша сторона'));rows.push(group(caps.filter(c=>!side.has(c.by)),'Противник'));
  // 2.0 beta 16: towns of the player's side cut off at the end of the period.
  const cut=G.front?.cut||{};if(Object.keys(cut).length){const cell=t=>Front.cellOf(t[1],t[2]),names=[...new Set(Front.F.towns.filter(t=>t[3]>=3000&&cut[cell(t)]!=null&&side.has(G.front.tags[Front.own[cell(t)]])).sort((a,b)=>b[3]-a[3]).map(t=>t[0]))];
   if(names.length)rows.push(`Отрезаны от своих (котёл): ${names.slice(0,12).join(', ')}${names.length>12?` и ещё ${names.length-12}`:''} — пока держатся; без деблокады будут потеряны.`);}
  for(const m of iss.maneuvers||[])if(m.anchor)rows.push(`Манёвр у ${m.anchor}: ${m.complete?'завершён':'продолжается'}${m.isolatedKm2?`, отрезано около ${m.isolatedKm2} км²`:''}.`);
  // 2.0 beta 23 (party on beta 22: «Черниговская область полностью зачищена»
  // at 57%): a region changes hands at half its land — the share goes with it.
  for(const t of iss.terr||[]){const sh=this.share(t.id,t.to);rows.push(`Регион ${Game.regById[t.id]?.n||t.id} перешёл под контроль: ${Game.cn(t.to)}${sh!=null&&sh<0.95?` — у этой стороны около ${Math.round(sh*100)}% территории области, остальное держит противник; не пиши «полностью», «вся область», «зачищена»`:''}.`);}
  // 2.0 beta 23: the morale of the armies — what moved it in the period.
  if(iss.morale?.length&&typeof Mood!=='undefined')rows.push('БОЕВОЙ ДУХ ЗА ПЕРИОД (опиши словами, без чисел): '+iss.morale.map(m=>`${who(m.tag)} — ${m.delta<0?'упал':'вырос'} (${clip(m.why,160)}), теперь ${Mood.armyWord(m.v)}`).join('; ')+'.');
  // 2.0 beta 24: detached pieces of land live on the neighbours' transit.
  for(const t of [me,...Game.enemies(me)].filter((x,i,a)=>a.indexOf(x)===i&&['RUS','UKR'].includes(x))){for(const p of (typeof Combat!=='undefined'&&Combat.detached?Combat.detached(t):[]))if(p.towns.length)rows.push(`ОТОРВАННАЯ ЧАСТЬ (${who(t)}): ${p.towns.join(', ')} — ${p.supplied?'снабжение идёт через соседей — '+p.via.map(x=>Game.cn(x)).join(', ')+'; не пиши «отрезан», «изолирован», «без снабжения»':'без снабжения: соседи ('+p.closed.map(x=>Game.cn(x)).join(', ')+') транзит не пускают'}.`);}
  if(typeof Hunt!=='undefined')rows.push(...Hunt.sheet(iss));
  for(const x of iss.transit||[])rows.push(`ТРАНЗИТ: ${Game.cn(x.who)} ${x.allow?'открыла':'закрыла'} военный транзит для ${Game.cn(x.side)} (${clip(x.why,160)}).`);
  const part=this.partial(me).slice(0,12);
  if(part.length)rows.push('ОБЛАСТИ ПОД ЧАСТИЧНЫМ КОНТРОЛЕМ (доля вашей стороны; «полностью» и «вся область» — только от 95%): '+part.map(x=>`${x.name} — ${x.p}%`).join('; ')+'.');
  // Strikes and the strike stock.
  const strikes=(iss.strikes||[]).filter(s=>s&&!s.error);
  if(strikes.length){rows.push('УДАРЫ ЗА ПЕРИОД:');for(const s of strikes.slice(0,14)){const name=String(s.targetName||s.name||'цель'),place=s.place||'';rows.push(`- ${Game.cn(s.by)} → ${name}${place&&!name.includes(place)?' ('+place+')':''}: ${s.success?'цель поражена':'поражение не подтверждено (ПВО, РЭБ, промахи)'}${s.date?' · '+short(s.date):''}.`);}}
  const res=(iss.resourceChanges||[]).find(x=>x.tag===me);
  // 2.0 beta 12: the stock at the end of the period, with or without strikes:
  // «Сколько у нас осталось крылатых ракет?» got the start of the period (290)
  // while production had brought it to 311 (scenario run #4, strikes-01).
  if(res&&(res.spent||res.produced||res.stock||strikes.some(s=>s.by===me))){const all=typeof Strategy!=='undefined'?Strategy.ensure().sides?.[me]:null;rows.push(`Ударный боезапас на конец периода: в резерве ${Math.round(res.stock||0)} ед. (за период израсходовано ${Math.round(res.spent||0)} ед., пополнено производством ${Math.round(res.produced||0)} ед.${all?.spent?`; всего с начала войны израсходовано ${Math.round(all.spent)} ед.`:''}). О запасе ракет и ударных средств — только это число.`);}
  // Losses of the period.
  const loss=(iss.casualties||[]).filter(c=>c&&c.personnel>0),gear=iss.equipmentLoss||iss.equipment_loss||iss.equipment||[];
  const pl=(n,f)=>{n=Math.abs(Math.round(n));const a=n%10,b=n%100;return `${n} `+f[a===1&&b!==11?0:a>=2&&a<=4&&(b<12||b>14)?1:2];};
  if(loss.length)rows.push('ПОТЕРИ ЗА ПЕРИОД (оценка): '+loss.map(c=>{const e=Array.isArray(gear)?gear.find(x=>x&&x.tag===c.tag):null,k=e?[['tanks',['танк','танка','танков']],['armored',['бронемашина','бронемашины','бронемашин']],['artillery',['орудие','орудия','орудий']],['aircraft',['единица авиации','единицы авиации','единиц авиации']],['drones',['дрон','дрона','дронов']]].filter(([f])=>e[f]>=.5).map(([f,w])=>pl(e[f],w)):[];return `${Game.cn(c.tag)} — ${pl(c.personnel,['человек','человека','человек'])}`+(k.length?' ('+k.join(', ')+')':'');}).join('; ')+'. О противнике — только словами.');
  // Indicators after the engine.
  const stats=(iss.stats||[]).filter(s=>s&&s.from!=null&&FIELDS[s.f]);
  if(stats.length){const fmt=v=>String(+(+v).toFixed(2)).replace('.',',');rows.push('ПОКАЗАТЕЛИ (на конец периода): '+[...new Set(stats.map(s=>s.tag))].map(tag=>Game.cn(tag)+': '+stats.filter(s=>s.tag===tag).map(s=>`${FIELDS[s.f][0].toLowerCase()} ${fmt(s.from)} → ${fmt(s.to)}${FIELDS[s.f][1]?' '+FIELDS[s.f][1]:''}`).join(', ')).join('; ')+'.');}
  // Politics decided in step 1.
  for(const l of iss.lead||[])rows.push(`Смена руководства: ${Game.cn(l.tag)} — ${l.from} → ${l.to}${l.why?' ('+clip(l.why,120)+')':''}.`);
  for(const w of (G.wars||[]).filter(w=>w.start>iss.from&&w.start<=iss.to))rows.push(`Новая война: ${w.name}.`);
  for(const p of (G.pacts||[]).filter(p=>p.date===iss.to))rows.push(`Договор: ${p.parties.map(t=>Game.cn(t)).join(' — ')}: ${clip(p.text,160)}.`);
  for(const p of iss.procDone||[])rows.push(`Процесс «${clip(p.title,120)}»: ${({done:'завершён',failed:'провален',cancelled:'отменён'})[p.status]||p.status}${p.note?' — '+clip(p.note,160):''}.`);
  // 2.0 beta 22: approved plans in progress — the chronicle may tell of them.
  const plans=typeof Answers!=='undefined'&&Answers.progress?Answers.progress(iss):[];
  if(plans.length)rows.push('ПЛАНЫ ИГРОКА В РАБОТЕ (утверждены; можно рассказать о ходе подготовки, без выдуманных итогов): '+plans.join(' '));
  const progs=(G.procs||[]).filter(p=>p.owner===me).slice(0,8);
  if(progs.length)rows.push('ДОЛГИЕ ДЕЛА ИГРОКА: '+progs.map(p=>`«${clip(p.title,90)}» — ${Math.round(p.progress||0)}%${p.eta?', срок '+p.eta:''}`).join('; ')+'.');
  for(const m of (iss.military||[]).filter(x=>x.tag===me).slice(0,6))rows.push(`Развитие армии: ${String(Military.labels?.[m.kind]||m.kind).toLowerCase()} — ${m.from} → ${m.to} из 100.`);
  // 2.0 beta 18: the player's own designs, by name, for the front report.
  const designs=(iss.developmentProjects||[]).filter(p=>p.tag===me&&p.kind==='technology'&&['trials','introduction','deployed'].includes(p.stage)).slice(0,4);
  if(designs.length)rows.push('РАЗРАБОТКИ ИГРОКА В ВОЙСКАХ: '+designs.map(p=>`«${p.name}» — ${p.type} (${p.stage==='deployed'?'на вооружении':'испытывается в войсках'})`).join('; ')+'. Их можно упомянуть в сводке с фронта — где и против чего применяли, — не приписывая им взятий сверх итогов.'+(designs.some(p=>Military.controversial&&Military.controversial(p))?' Спорные образцы мир осуждает: отрази реакцию.':''));
  // 2.0 beta 23: what the leaders have lately written to the player — a new
  // message says something new and answers the player, without worn phrases.
  const letters=Object.values(G.threads||{}).filter(t=>t.id!=='adv'&&t.members?.length===1&&t.msgs?.length).map(t=>{const c=t.members[0],own=t.msgs.filter(m=>m.from===c).slice(-4),last=own.at(-1),me=t.msgs.filter(m=>m.from==='ME').at(-1);if(!last||last.date<iss.from&&D.diff(last.date,iss.from)>60)return null;const worn=Game.echoes?Game.echoes(own.map(m=>m.text)):[];
   return `${Game.cn(c)}: последнее — «${clip(last.text,220)}»${me&&me.date>=last.date?'; игрок ответил: «'+clip(me.text,200)+'»':''}${worn.length?'; надоевшие обороты: '+worn.map(e=>'«'+e.text+'»').join(', '):''}${typeof Stance!=='undefined'&&STANCE[c]?.[G.player]?'; отношение к игроку: '+clip(STANCE[c][G.player],260):''}`;}).filter(Boolean).slice(0,8);
  if(letters.length)rows.push('ЛИЧНЫЕ СООБЩЕНИЯ ЛИДЕРОВ ИГРОКУ НЕДАВНО (новое сообщение той же страны — только с новым содержанием, с учётом ответа игрока и отношения страны к нему; без надоевших оборотов):\n'+letters.join('\n'));
  // What the game publishes itself: not to be told twice.
  const own=(iss.events||[]).filter(e=>!e.world&&!e.frontVerified&&!e.frontSummary&&!e.strikeVerified),sanctions=own.filter(e=>/санкц/i.test(e.title)&&!e.projectId&&!e.assignmentId),rest=own.filter(e=>!sanctions.includes(e));
  // 2.0 beta 18: the engine's cards are dry templates — the story rewrites them (rewrites, of = number).
  const cards=rest.filter(e=>e.text).slice(0,14);iss.sheetCards=cards.map(e=>e.title);
  if(cards.length){rows.push('ЗАМЕТКИ ИГРЫ (выйдут в выпуске; не дублируй их в events, а перепиши каждую живым языком в rewrites):');cards.forEach((e,i)=>rows.push(`[${i+1}] «${clip(e.title,140)}» — ${clip(e.text,420)}`));}
  if(sanctions.length)rows.push('САНКЦИИ: '+sanctions.map(e=>clip(e.title+'. '+e.text,220)).join(' ')+' Если напишешь о них сам (с именами и суммами), игра свою заметку не добавит.');
  return rows.join('\n');
 }
};
