// Heuristic general staff for every non-player side. It proposes the same plan
// objects as the model, so Front/Frontage stay the only authority on movement,
// supply and capture. No numbers are invented for the newspaper here.
const EnemyAI={
  // Named places that matter politically and operationally. Used only to judge
  // where a side is under pressure, never to move the front directly.
  KEY:{
    UKR:['Киев','Харьков','Одесса','Днепр','Львов','Запорожье','Николаев','Херсон','Мариуполь','Краматорск','Славянск','Бахмут','Северодонецк','Лисичанск','Кривой Рог','Винница','Полтава','Чернигов','Сумы','Житомир','Кропивницкий','Черкассы','Ровно','Луцк','Тернополь','Ивано-Франковск','Ужгород'],
    RUS:['Белгород','Курск','Брянск','Воронеж','Ростов-на-Дону','Краснодар','Смоленск','Псков','Москва','Санкт-Петербург'],
  },
  // Capability programs a non-player side runs on its own. The player keeps
  // full control of their own research through orders.
  PROGRAMS:{
    UKR:[
      {title:'Оборона Украины: мобилизация войск и подготовка личного состава',start:'2022-02-24'},
      {title:'Оснащение западным вооружением и снабжение',start:'2022-05-01'},
      {title:'Внедрение боевого опыта и управление войсками',start:'2022-03-20',hard:true},
      {title:'Разработка средств защиты от беспилотников',start:'2022-06-01',hard:true},
      {title:'Наращивание военного производства',start:'2023-01-15',hard:true},
    ],
    RUS:[
      {title:'Внедрение боевого опыта и управление войсками',start:'2022-04-01'},
      {title:'Наращивание военного производства и снабжения',start:'2022-05-15'},
      {title:'Разработка средств РЭБ и защиты от беспилотников',start:'2022-09-01',hard:true},
    ],
  },
  ensure(date=G.date){
    const m=typeof Military==='undefined'?null:Military;
    if(!m)return;
    const sides=new Set((G.wars||[]).flatMap(w=>[...w.a,...w.b]));
    for(const tag of sides){
      if(tag===G.player)continue;
      const list=this.PROGRAMS[tag];
      if(!list)continue;
      for(const p of list){
        if(p.start>date)continue;
        // Normal difficulty keeps the opponent historically slower; hard lets
        // it run the full adaptation and production programme.
        if(p.hard&&G.diff!=='hard')continue;
        const kinds=m.kinds(p.title);
        for(const kind of kinds)m.program(tag,kind,p.title,p.start,'active');
      }
    }
  },
  // Per-turn memo: pressure and intent are asked many times per pulse.
  _memo:{},
  memo(key,date,fn){
    const m=this._memo;if(m.date!==G.date){for(const k in m)if(k!=='date')delete m[k];m.date=G.date;}
    const k=key+'|'+date;
    if(!(k in m))m[k]=fn();
    return m[k];
  },
  // Key cities of this side that are currently assaulted or cut off.
  threatened(tag){return this.memo('t'+tag,G.date,()=>{
    const list=this.KEY[tag]||[],cache={},out=[];
    for(const name of list){
      const t=Front.find(name);
      if(!t||!Front.side(tag).has(Operations.owner(t)))continue;
      const s=Combat.state(t,tag,cache);
      if(s&&(s.status==='assault'||s.status==='encircled'))out.push([t.lon,t.lat]);
    }
    return out;
  });},
  // 0..1: share of key cities currently under assault or cut off.
  pressure(tag){return this.memo('p'+tag,G.date,()=>{
    const list=this.KEY[tag]||[];
    if(!list.length)return 0;
    let total=0;
    for(const name of list){
      const t=Front.find(name);
      if(t&&Front.side(tag).has(Operations.owner(t)))total++;
    }
    return total?this.threatened(tag).length/total:0;
  });},
  // How much a target helps a threatened key city of `by`.
  relief(t,by){
    const list=this.threatened(by);
    return list.some(k=>Front.km(k,[t.lon,t.lat])<=70)?1:0;
  },
  // Recent enemy gains against this side: towns taken and cells changed.
  // A quiet front does not provoke a counterattack; a deep bite does.
  momentum(tag,date=G.date){return this.memo('m'+tag,date,()=>{
    const since=D.add(date,-30),foe=new Set(Game.enemies(tag));
    let towns=0,cells=0;
    for(const c of G.front.caps||[]){
      // Towns swept along a push are counted by its cells, not as separate bites.
      if(!c||c.swept||c.date<since||!foe.has(c.by)||c.state!=='captured')continue;
      towns++;cells+=Math.max(0,+c.changed||0);
    }
    return Math.min(0.9,towns*0.12+cells/500);
  });},
  // Strategic mood for this side on this date.
  intent(tag,date=G.date){return this.memo('i'+tag,date,()=>{
    const enemies=Game.enemies(tag).filter(t=>t!==tag);
    if(!enemies.length)return 'hold';
    const foe=enemies[0];
    const balance=Military.balance(tag,foe,date).multiplier;
    const own=Front.readiness(tag,date),enemy=Front.readiness(foe,date);
    const heat=this.momentum(tag,date);
    const aggression=(balance*(0.7+own/200)*(1.3-enemy/300)+heat)*(G.diff==='hard'?1.2:0.95);
    const days=D.diff(START_DATE,date);
    const pressed=this.pressure(tag);
    if(days<10&&own>=60)return 'attack';
    if(pressed>0.34)return aggression>1.15?'counter':'hold';
    if(aggression>=1.5)return 'attack';
    if(aggression>=0.95)return 'counter';
    return 'hold';
  });},
  band(tag,km){const b=Math.max(5,Math.round(km/5)*5);return this.memo('b'+tag,b,()=>Combat.contactBand(tag,b));},
  // 2.0 beta 10: the same band, but a cell of the prepared 2014 belt
  // (Frontage.belt) counts at the positional pace. A staff does not plan a
  // week's push through Авдеевка to Украинск; it looks for the weak sector.
  slow(tag,km,span=7){const b=Math.max(5,Math.round(km/5)*5);return this.memo('sb'+tag,b,()=>{
    if(typeof Frontage==='undefined'||!Frontage.fortified)return this.band(tag,km);
    const days=Math.max(1,span),pace=Front.advanceKm(tag,days)/days;
    return Combat.contactBand(tag,b,j=>Frontage.slowdown(j,G.front.tags[Front.own[j]],pace));
  });},
  // Junior co-belligerents (ДНР, ЛНР…) fight on their own sector: a target must
  // lie within 80 km of territory the side itself holds. Without this the
  // shared contact band of the coalition sent ДНР to Бурынь in Сумская область.
  sector(tag,date=G.date){return this.memo('s'+tag,date,()=>{
    const F=Front,k=G.front.tags.indexOf(tag);if(k<0)return null;const side=F.side(tag);let mine=0,all=0;const edge=[];
    for(let i=0;i<F.own.length;i++){const o=F.own[i];if(!side.has(G.front.tags[o]))continue;all++;if(o!==k)continue;mine++;if(F.N4(i).some(j=>F.own[j]!==k))edge.push(F.cellLL(i));}
    if(!mine||mine>all*.35)return null;const step=Math.max(1,Math.ceil(edge.length/400));return edge.filter((_,n)=>n%step===0);
  });},
  plans(date,span=7,acts=[]){
    if(typeof Military==='undefined'||typeof Maneuvers==='undefined')return [];
    this.ensure(date);
    const out=[],sides=new Set((G.wars||[]).flatMap(w=>[...w.a,...w.b]));
    for(const by of sides){
      if(by===G.player)continue;
      const enemies=Game.enemies(by).filter(t=>t!==by);
      if(!enemies.length)continue;
      const intent=this.intent(by,date);
      if(intent==='hold')continue;
      // 2.0 beta 20: the host leads the enemy. When the period has the model's
      // concept (Tempo.setPlan), the enemy pushes only where it planned them
      // (claimsToOps turns those targets into operations); the engine's staff
      // plans only when no concept came back at all.
      if(this.hostLeads(date))continue;
      // 2.0 beta 18: on normal the enemy bites the player's side on one narrow sector.
      const gentle=typeof Front.gentle==='function'&&Front.gentle(by);
      // The player's stand-down binds the coalition's junior partners.
      const halted=typeof Strategy!=='undefined'&&typeof Strategy.halted==='function'?t=>Strategy.halted(t,by)||Strategy.excluded(t,by):()=>false;
      if(halted({name:'',lon:NaN,lat:NaN}))continue;
      const budget=gentle?Math.min(15,Math.max(8,Front.advanceKm(by,span))):Math.min(60,Math.max(12,Front.advanceKm(by,span)));
      // The cap keeps targets near the line; the belt-aware band (slow) holds
      // the real cost of the way at this period's pace (Front.advanceKm).
      const reach=Math.max(budget,Front.advanceKm(by,span)),band=this.band(by,budget),slow=this.slow(by,reach,span),enemyTags=new Set(enemies),candidates=[],sector=this.sector(by,date);
      // 2.0 beta 13: a defending side stays on its own ground (Frontage.homeOnly).
      const home=typeof Frontage==='undefined'||!Frontage.homeTest?null:Frontage.homeTest(by);
      for(const t of Operations.towns()){
        if(t.pop<8000)continue;
        if(!enemyTags.has(Operations.owner(t)))continue;
        if(sector&&!sector.some(p=>Front.km(p,[t.lon,t.lat])<=80))continue;
        if(halted(t))continue;
        const c=Combat.anchor(t);
        if(c<0||home&&!home(c))continue;
        // 2.0 beta 13: a town the player's side took less than three weeks ago
        // is held by the grouping that took it (Frontage.fresh): no ping-pong.
        if(typeof Frontage!=='undefined'&&Frontage.freshAt&&Frontage.freshAt(c,Operations.owner(t))>.25)continue;
        const plain=band.dist[c];
        if(!(plain>4&&plain<=budget))continue;
        const d=Math.max(plain,slow.dist[c]);
        if(!(d<=reach))continue;
        // Easier, closer objectives first; retaking ground that relieves a
        // besieged key city is worth much more than a random village.
        // 2.0 beta 10: the band already counts the belt on the way; a town of
        // the belt itself also has a standing garrison (Combat.siegeNeed).
        const belt=typeof Frontage==='undefined'||!Frontage.fortified?0:Frontage.fortified(c,Operations.owner(t));
        const score=-d-Math.log10(t.pop+10)*6+this.relief(t,by)*40-belt*30;
        candidates.push({t,c,d,score});
      }
      candidates.sort((a,b)=>b.score-a.score);
      const limit=gentle?1:intent==='attack'?2:1;
      for(const cand of candidates){
        if(out.filter(o=>o.by===by).length>=limit)break;
        if(out.some(o=>o.by===by&&Front.norm(o.place)===Front.norm(cand.t.name)))continue;
        const source=Maneuvers.source(cand.c,by,slow);
        if(!source)continue;
        const label=(intent==='attack'?'Продвижение: ':'Контратака: ')+cand.t.name;
        out.push(Maneuvers.point(cand.c,source,by,date,label,{plannedBy:'enemy_staff',operation:intent==='attack'||gentle?'routine':'counteroffensive',width_km:gentle?16:intent==='attack'?46:32}));
      }
    }
    return out;
  },
  hostLeads(date){const w=G.front?.weekPlan;return !!(w&&w.host&&date>w.from&&date<=w.to);},
  // Short line for the prompt and the war-phase panel.
  brief(date=G.date){
    const rows=[];
    for(const tag of new Set((G.wars||[]).flatMap(w=>[...w.a,...w.b]))){
      if(tag===G.player)continue;
      // 2.0 beta 15 (scenario run #7): the host planned pushes of ВСУ on Горловка
      // and Донецк that the engine turns down (Frontage.homeOnly); the line says so.
      const home=typeof Frontage!=='undefined'&&Frontage.homeOnly&&Frontage.homeOnly(tag)?`; наступает только на территории, которую держал до войны${tag==='UKR'?' (не в Россию, не в Крым и не в районы Донбасса за линией 2014–2022 годов)':''} — планы наступления за эту линию движок отклонит`:'';
      rows.push(`${tag}: намерение «${this.intent(tag,date)}», готовность ${Front.readiness(tag,date)}%, давление на ключевые города ${Math.round(this.pressure(tag)*100)}%${home}`);
    }
    return rows.join('\n')||'нет';
  }
};
