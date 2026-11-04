// Infrastructure model: real reference objects with a fictional damage state.
// The engine owns every consequence. Text is generated from this state, never
// the other way round, so a newspaper cannot invent a blackout that did not
// happen and a strike cannot silently do nothing.
const Infra = {
  // What each object type produces. Values are shares of the national channel.
  CHANNEL: {
    npp:        {power: 0.55, heat: 0.10},
    tpp:        {power: 0.30, heat: 0.15},
    hesp:       {power: 0.25},
    substation: {power: 0.20, grid: 0.60},
    refinery:   {fuel: 0.85, industry: 0.05},
    fuel_depot: {fuel: 0.15},
    rail_node:  {rail: 0.70},
    bridge:     {rail: 0.25, road: 0.50},
    port:       {export: 0.60, import: 0.40},
    airbase:    {air: 0.60},
    industry:   {industry: 0.45},
    defense_plant:{industry: 0.45, equipment: 0.60},
    gas:        {gas: 0.70},
    water:      {water: 0.85},
    command:    {comm: 0.70},
  },
  // Human names for the newspaper, never for the prompt's raw numbers.
  TYPE_RU: {
    unit: 'военная группировка', ammo_depot: 'склад боеприпасов', industry: 'предприятие', npp: 'АЭС', tpp: 'ТЭЦ', hesp: 'ГЭС', substation: 'подстанция',
    refinery: 'НПЗ', fuel_depot: 'нефтебаза', rail_node: 'железнодорожный узел',
    bridge: 'мост', port: 'порт', airbase: 'аэродром',
    defense_plant: 'оборонный завод', gas: 'газовый объект',
    water: 'водоканал', command: 'узел связи',
  },
  TYPE_PL: {
    unit: 'военные группировки', ammo_depot: 'склады боеприпасов', npp: 'АЭС', tpp: 'ТЭЦ', hesp: 'ГЭС', substation: 'подстанции',
    refinery: 'НПЗ', fuel_depot: 'нефтебазы', rail_node: 'железнодорожные узлы',
    bridge: 'мосты', port: 'порты', airbase: 'аэродромы',
    defense_plant: 'оборонные заводы', gas: 'газовые объекты',
    water: 'водоканалы', command: 'узлы связи',
  },
  // Strike doctrines. The player names an intention, the engine names targets.
  DOCTRINE: {
    energy:   {tpp: 4, npp: 2.5, hesp: 2.5, substation: 3.5},
    fuel:     {refinery: 5, fuel_depot: 3},
    rail:     {rail_node: 5, bridge: 3},
    port:     {port: 5},
    military: {airbase: 4, defense_plant: 3, command: 3},
    all:      {refinery: 2, tpp: 2, npp: 1.5, substation: 2, rail_node: 2, port: 1.5,
               airbase: 1.5, fuel_depot: 1.5, defense_plant: 1.5, bridge: 1,
               hesp: 1, gas: 1, water: 1, command: 1, industry: 1},
  },
  CREWS: 2,          // simultaneous repair jobs per side
  STOCK_DAYS: 45,    // starting fuel reserve
  ensure() {
    if (G.infra && G.infra.v === 1) { this.syncSites(); return G.infra; }
    const objects = {}, bySide = {UKR: [], RUS: []};
    for (const row of (typeof INFRA_ROWS === 'undefined' ? [] : INFRA_ROWS)) {
      const [id, side, type, name, city, lon, lat, capacity, criticality, repairDays, pvo] = row;
      const obj = {
        id, side, type, name, city, lon, lat, capacity, criticality, repairDays, pvo,
        dmg: 0, work: 0, need: 0, hits: 0, since: null, lastHit: null,
      };
      objects[id] = obj;
      (bySide[side] = bySide[side] || []).push(obj);
    }
    G.infra = {v: 1, objects, sides: {
      UKR: {stockDays: this.STOCK_DAYS, priority: 'army'},
      RUS: {stockDays: this.STOCK_DAYS, priority: 'army'},
    }, log: []};
    this.syncSites();return G.infra;
  },
  syncSites() {
    for(const s of G.worldProjects||[]){
      if(s.kind==='recovery')continue;
      const id='built_'+s.id;
      const o=G.infra.objects[id]||(G.infra.objects[id]={id,siteId:s.id,side:s.tag,type:s.kind==='military_factory'?'defense_plant':'industry',name:s.name,city:s.place,lon:s.lon,lat:s.lat,capacity:.03,criticality:.4,repairDays:60,pvo:0,dmg:0,work:0,need:0,hits:0,since:null,lastHit:null});
      o.side=WorldProjects.control(s)||s.tag;o.construction=s.work<s.required;
      G.infra.sides[o.side]=G.infra.sides[o.side]||{stockDays:this.STOCK_DAYS,priority:'army'};
    }
  },
  // 2.0: an object the catalog does not have becomes a small campaign object
  // at the named enemy-held place. Unknown kinds map to the nearest known type.
  adhoc(side, t, type, name) {
    this.ensure(); if (!t || !side) return null;
    const kind = Object.hasOwn(this.TYPE_RU, type) ? type : ((this.typeHint(name || '') || [])[0] || 'command');
    const label = String(name || this.TYPE_RU[kind] || 'Военный объект').trim().slice(0, 80);
    const id = 'adhoc_' + side + '_' + Front.norm(t.name) + '_' + Front.norm(label).slice(0, 24);
    G.infra.sides[side] = G.infra.sides[side] || {stockDays: this.STOCK_DAYS, priority: 'army'};
    return G.infra.objects[id] || (G.infra.objects[id] = {id, side, type: kind, name: label + ' · ' + t.name, city: t.name, lon: t.lon, lat: t.lat, capacity: .02, criticality: .3, repairDays: 30, pvo: 0, dmg: 0, work: 0, need: 0, hits: 0, since: null, lastHit: null, adhoc: true});
  },
  // Reports are observations of campaign entities, never authority to replace
  // a named military target with a nearby civilian installation.
  reportTarget(report) {
    this.ensure();
    if(report.objectId)return this.byId(report.objectId);
    const t=Front.find(report.place);if(!t)return null;
    const text=String(report.title||'')+' '+String(report.text||'');
    const named=this.at(report.owner,report.place).filter(o=>Front.norm(text).includes(Front.norm(o.name)));
    if(named.length===1){report.objectId=named[0].id;return named[0];}
    const type=/бригад|батальон|гарнизон|подразделен|войск|резерв/i.test(text)?'unit':/склад.{0,30}(?:боеприпас|снаряд)|боеприпас.{0,30}склад/i.test(text)?'ammo_depot':null;
    if(!type){
      const hints=this.typeHint(text),candidates=hints?this.at(report.owner,report.place).filter(o=>hints.includes(o.type)):[];
      if(candidates.length===1){report.objectId=candidates[0].id;return candidates[0];}
      return null;
    }
    // Abstract campaign formation, not a claim about a real brigade's strength.
    const id='campaign_'+report.owner+'_'+Front.norm(t.name)+'_'+type;
    const o=G.infra.objects[id]||(G.infra.objects[id]={id,side:report.owner,type,name:(type==='unit'?'Военная группировка':'Склад боеприпасов')+' · '+t.name,city:t.name,lon:t.lon,lat:t.lat,capacity:1,criticality:.5,repairDays:45,dmg:0,work:0,need:0,hits:0,fictional:true,personnel:type==='unit'?1000:0,equipment:type==='unit'?40:0,initialPersonnel:type==='unit'?1000:0,initialEquipment:type==='unit'?40:0,stores:type==='ammo_depot'?1:0});
    report.objectId=id;return o;
  },
  operational(o) { return !o.construction; },
  output(o) { const v=!this.operational(o)?0:o.type==='unit'?this.unitStrength(o):this.eff(o)>=.7?0:1-this.eff(o); return o.type==='port'&&typeof Blockade!=='undefined'?v*Blockade.factor(o):v; },
  unitStrength(o) { return Math.max(0,Math.min(1,(o.personnel||0)/(o.initialPersonnel||1)*.7+(o.equipment||0)/(o.initialEquipment||1)*.3)); },
  force(side,t) {
    const units=this.all(side).filter(o=>o.type==='unit'&&Front.norm(o.city)===Front.norm(t.name)&&Operations.owner(o)===side);
    return units.length?Math.max(.15,units.reduce((n,o)=>n+this.unitStrength(o),0)/units.length):1;
  },
  all(side) { this.ensure(); return side ? (G.infra.sides[side] && G.infra.objects ? Object.values(G.infra.objects).filter(o => o.side === side) : []) : Object.values(G.infra.objects); },
  byId(id) { this.ensure(); return G.infra.objects[id] || null; },
  // Playable grid check: objects outside the map still count for the national
  // total but cannot be targeted.
  onMap(o) { return typeof Front !== 'undefined' && Front.cellOf(o.lon, o.lat) >= 0; },
  regionOf(o) {
    if (typeof Front === 'undefined') return null;
    const c = Front.cellOf(o.lon, o.lat);
    if (c < 0) return null;
    const r = Front.reg[c];
    return r >= 0 ? Front.F.regs[r] : null;
  },
  // Current effective damage after completed repair work.
  eff(o) {
    if (!o || o.dmg <= 0) return 0;
    if (!o.need) return o.dmg;
    return Math.max(0, o.dmg * (1 - Math.min(1, o.work / o.need)));
  },
  hit(o, severity, date, by) {
    if (!o) return null;
    const s = Math.max(0.05, Math.min(1, +severity || 0.5));
    const before=this.eff(o),beforeOutput=this.output(o);
    o.dmg = Math.min(1, before + s * (1-before));
    o.work=0;o.need=o.repairDays*o.dmg;
    const losses={personnel:0,armored:0};
    if(o.type==='unit'){
      losses.personnel=Math.min(o.personnel,Math.round(o.personnel*s*.35));
      losses.armored=Math.min(o.equipment,Math.round(o.equipment*s*.45));
      o.personnel-=losses.personnel;o.equipment-=losses.armored;
      o.state=this.unitStrength(o)<.25?'withdrawn':this.unitStrength(o)<.6?'depleted':'active';
    }
    if(o.type==='ammo_depot'){const lost=(o.stores??1)*s;o.stores=Math.max(0,(o.stores??1)-lost);const stock=Strategy.side(o.side,date);stock.stock=Math.max(0,stock.stock-lost*30);}
    if(o.type==='fuel_depot'){const pool=G.infra.sides[o.side];const lost=(o.stores??1)*s;o.stores=Math.max(0,(o.stores??1)-lost);if(pool)pool.stockDays=Math.max(0,pool.stockDays-lost*5);}
    if(o.siteId&&o.construction){const site=(G.worldProjects||[]).find(x=>x.id===o.siteId);if(site)site.work=Math.max(0,site.work*(1-s*.5));}
    o.hits++;
    o.since = o.since || date;
    o.lastHit = date;
    const out = {
      id: o.id, name: o.name, city: o.city, type: o.type, by,
      date, before, beforeOutput, output:this.output(o), losses,
      damage: +(this.eff(o)-before).toFixed(2), total: +this.eff(o).toFixed(2),
      repairDays: Math.round((o.need - o.work) / this.CREWS),
    };
    G.infra.log = [...(G.infra.log || []), out].slice(-120);
    return out;
  },
  // Repair crews work through the queue; critical objects first.
  work(side, days) {
    this.ensure();
    const zone = o => typeof Zone === 'undefined' ? 'rear' : Zone.of(o, side);
    const list = this.all(side).filter(o => o.type!=='unit' && o.need > o.work && (!this.onMap(o)||Operations.owner(o)===side) && Zone.rate(zone(o)) > 0).sort((a, b) => {
      const pa = (b.criticality || 0) * (b.dmg - 0) + (b.type === 'refinery' ? .3 : 0);
      const pb = (a.criticality || 0) * (a.dmg - 0) + (a.type === 'refinery' ? .3 : 0);
      return pa - pb;
    });
    let capacity = this.CREWS * Math.max(0, days);
    for (const o of list) {
      if (capacity <= 0) break;
      const left = o.need - o.work;
      const rate = Zone.rate(zone(o)), spend = Math.min(capacity, left / rate);
      o.work += spend * rate; capacity -= spend;
      if (o.work >= o.need - 1e-6) { o.dmg = 0; o.work = 0; o.need = 0; o.since = null; }
    }
  },
  // 0..1 availability of a channel for a side.
  availability(side, channel, opts = {}) {
    this.ensure();
    const list = this.all(side).filter(o => {
      const ch = this.CHANNEL[o.type];
      return this.operational(o) && ch && ch[channel] != null;
    });
    if (!list.length) return 1;
    let total = 0, live = 0;
    for (const o of list) {
      const w = o.capacity * this.CHANNEL[o.type][channel];
      total += w; live += w * this.output(o);
    }
    return total ? live / total : 1;
  },
  // Fuel is a national pool: refining minus army, civilians and export.
  fuel(side) {
    this.ensure();
    const prod = this.availability(side, 'fuel');
    const store = this.availability(side, 'fuel') * 0.5 + this.availability(side, 'export') * 0.5;
    const s = G.infra.sides[side] || (G.infra.sides[side] = {stockDays: this.STOCK_DAYS, priority: 'army'});
    const ops = typeof Strategy === 'undefined' ? 1 : Math.max(1, Strategy.active(side).length);
    const army = 0.30 + Math.min(0.25, ops * 0.06);
    const civil = s.priority === 'civil' ? 0.20 : 0.28;
    const exp = s.priority === 'export' ? 0.22 : 0.12;
    const balance = prod * 1.0 - (army + civil + exp) * (1 - (1 - prod) * 0.3);
    return {production: +prod.toFixed(2), store: +store.toFixed(2), army: +army.toFixed(2), civil: +civil.toFixed(2), export: +exp.toFixed(2), balance: +balance.toFixed(2), stockDays: Math.round(s.stockDays), priority: s.priority};
  },
  // Called once per turn: the stock moves by the balance of production and use.
  settle(side, days) {
    const f = this.fuel(side);
    const s = G.infra.sides[side];
    s.stockDays = Math.max(0, Math.min(120, s.stockDays + f.balance * (days || 7) * 0.9));
    return f;
  },
  fuelLevel(side) {
    const s = this.ensure().sides[side];
    if (!s) return 1;
    const stock = Math.max(0, Math.min(1, s.stockDays / 30));
    // A country short of refining capacity feels it at once, long before the
    // reserve itself runs dry.
    const f = this.fuel(side);
    return Math.min(stock, 0.35 + 0.65 * f.production);
  },
  // One multiplier for land tempo: fuel and rail both have to work.
  supplyFactor(side) {
    const fuel = 0.45 + 0.55 * this.fuelLevel(side);
    const rail = 0.55 + 0.45 * this.availability(side, 'rail');
    return Math.max(0.25, Math.min(1.15, fuel * rail));
  },
  industry(side) {
    return Math.max(0.05, Math.min(1,
      this.availability(side, 'power') * 0.45 +
      this.availability(side, 'industry') * 0.35 +
      this.availability(side, 'rail') * 0.20));
  },
  // Regional damage fed into the old strike ledger, so GDP and the operations
  // panel stay consistent with the object model.
  regionLoss(side, region) {
    const list = this.all(side).filter(o => this.regionOf(o) === region && this.eff(o) > 0);
    if (!list.length) return {logistics: 0, production: 0};
    let l = 0, p = 0;
    for (const o of list) {
      const d = this.eff(o) * (o.criticality || 0.5);
      if (['refinery', 'fuel_depot', 'rail_node', 'bridge', 'port', 'airbase', 'command'].includes(o.type)) l += d * 0.10;
      if (['refinery', 'tpp', 'npp', 'hesp', 'substation', 'defense_plant', 'port'].includes(o.type)) p += d * 0.08;
    }
    return {logistics: +Math.min(.6, l).toFixed(3), production: +Math.min(.6, p).toFixed(3)};
  },
  // Which doctrine the order names, if any.
  doctrine(text) {
    const s = String(text || '');
    if (/энергет|тэц|гэс|аэс|подстанц|электр|блэкаут|свет/i.test(s)) return 'energy';
    if (/нпз|нефтеперераб|нефтебаз|топлив|бензин|дизел|горюч/i.test(s)) return 'fuel';
    if (/железнодорож|ж\/д|(?<![\p{L}])жд(?![\p{L}])|вокзал|мост|эшелон|логистик|снабжен|тягов|депо|(?:жд|ж\/д|рельсов\S*)\s+пут/iu.test(s)) return 'rail';
    if (/порт|гаван|причал|зернов|морск/i.test(s)) return 'port';
    if (/аэродром|авиабаз|пво|штаб|связ|завод|оборонн/i.test(s)) return 'military';
    return 'all';
  },
  // Deterministic hash so a reload repeats the same target package.
  hash(text) { let n = 2166136261; for (const ch of String(text)) { n ^= ch.charCodeAt(0); n = Math.imul(n, 16777619); } return n >>> 0; },
  // Target package for a strike order. Objects outside the map and already
  // destroyed ones are skipped; the rest are weighted by doctrine, value and
  // the air-defence density around them.
  pick(side, opts = {}) {
    this.ensure();
    const n = Math.max(1, Math.min(12, opts.n || 1));
    const doctrine = opts.doctrine || 'all';
    const weights = this.DOCTRINE[doctrine] || this.DOCTRINE.all;
    const seed = this.hash(opts.seed || (G.date + side + doctrine));
    const city = opts.city ? Front.norm(opts.city) : null;
    const pool = this.all(side).filter(o => this.onMap(o) && this.eff(o) < 0.75 && (!opts.eligible || opts.eligible(o)));
    const scored = [];
    for (const o of pool) {
      let w = (weights[o.type] || 0);
      if (!w) continue;
      // 2.0 beta 20: a nuclear plant is a target only when the order names it
      // (party on beta 19: «удар по украинским городам» hit the Zaporizhzhia NPP).
      if (o.type === 'npp' && !opts.npp) continue;
      if (city && Front.norm(o.city).includes(city)) w *= 6;
      else if (city) continue;
      // Big plants matter more than small ones, both to the country and to a
      // planner choosing where a limited missile package does the most harm.
      w *= 0.35 + Math.min(3, (o.capacity || 0.02) * 6);
      w *= 0.4 + (o.criticality || 0.5);
      w *= 1 - Math.min(0.6, (o.pvo || 0) * 0.6);
      w *= 0.5 + 0.5 * (1 - this.eff(o));
      scored.push({o, w});
    }
    if (!scored.length) return [];
    const out = [];
    const used = new Set();
    for (let k = 0; k < n; k++) {
      let total = 0;
      for (const s of scored) if (!used.has(s.o.id)) total += s.w;
      if (total <= 0) break;
      // Deterministic draw from the same seed, one step per pick.
      let r = ((seed >>> 0) + k * 2654435761) % 100000 / 100000 * total;
      let chosen = null;
      for (const s of scored) {
        if (used.has(s.o.id)) continue;
        r -= s.w;
        if (r <= 0) { chosen = s.o; break; }
      }
      if (!chosen) chosen = scored.find(s => !used.has(s.o.id)).o;
      used.add(chosen.id);
      out.push(chosen);
    }
    return out;
  },
  // Objects a free-form order names directly ("удар по Кременчугскому НПЗ",
  // "нефтебаза в Харькове"). Used when the model did not name a map city.
  matchOrder(text) {
    const s = Front.norm(text);
    const out = [];
    for (const o of this.all()) {
      if (!this.onMap(o)) continue;
      const city = Front.norm(o.city), name = Front.norm(o.name);
      if ((city.length > 3 && s.includes(city)) || (name.length > 5 && s.includes(name))) out.push(o);
    }
    return out.sort((a, b) => b.capacity * b.criticality - a.capacity * a.criticality);
  },
  // Which exact object type the order names, if any. "Удар по ТЭЦ" should hit
  // a TPP, not whichever energy object happens to be largest.
  typeHint(text) {
    const s=String(text||''),types=[];
    const rules={tpp:/тэц|тэп/i,npp:/аэс/i,hesp:/гэс|гаэс/i,substation:/подстанц/i,refinery:/нпз|нефтеперераб/i,fuel_depot:/нефтебаз|топливн.{0,12}склад|склад\S*\s+(?:гсм|топлив)/i,ammo_depot:/склад\S*\s+(?:боеприпас|снаряд|ракет|вооружен|арсенал)|арсенал|боеприпас\S*\s+склад|артсклад/i,rail_node:/железнодорож|ж\/д|вокзал|эшелон/i,bridge:/мост/i,port:/порт|гаван|флот|вмс/i,airbase:/аэродром|авиабаз|авиац/i,water:/водоканал|водоснабж/i,command:/узел связи|связ|пво|штаб|командн|командован|ставк|главнокоманд|генштаб|правительствен/i,defense_plant:/завод|оборонн/i,industry:/завод|предприяти/i};
    for(const [type,re] of Object.entries(rules))if(re.test(s))types.push(type);
    // «Энергосистема», «обесточить города»: generation and the grid, never a nuclear plant by default.
    if(!types.length&&/энергосистем|энергосет|электросет|энергоинфраструктур|энергетик|обесточ|блэкаут/i.test(s))types.push('tpp','hesp','substation');
    return types.length?types:null;
  },
  // Objects in a named city, for a single named strike.
  at(side, city) {
    const c = Front.norm(city);
    return this.all(side).filter(o => this.onMap(o) && (Front.norm(o.city).includes(c) || Front.norm(o.name).includes(c)));
  },
  // Severity of one hit: mass strikes saturate a site, single ones do not.
  severity(mass, type, doctrine) {
    const base = mass ? 0.70 : 0.45;
    const bonus = type === 'substation' ? 0.1 : type === 'fuel_depot' ? 0.15 : 0;
    return Math.min(1, base + bonus + (doctrine === 'energy' && type === 'tpp' ? 0.1 : 0));
  },
  // What people in the city actually notice. This is the sentence a reader
  // would accept; national percentages stay in the secret tab.
  local(o, hit) {
    const d = hit ? (hit.total ?? hit.damage) : this.eff(o);
    const strong = d >= 0.6, mid = d >= 0.3;
    switch (o.type) {
      case 'tpp': case 'npp': case 'hesp':
        return (strong ? 'выработка резко сокращена, возможны перебои с электричеством; масштаб отключений уточняется'
          : mid ? 'перебои с электричеством' : 'кратковременные отключения');
      case 'substation':
        return (strong ? 'обесточены несколько районов' : mid ? 'локальные отключения' : 'сбои в сети');
      case 'refinery':
        return (strong ? 'переработка остановлена, в регионе ожидаются перебои с бензином'
          : mid ? 'сокращён выпуск топлива, возможны очереди на заправках' : 'небольшой сбой в поставках топлива');
      case 'fuel_depot':
        return (strong ? 'сгорели запасы топлива, поставки в регион сорваны' : mid ? 'потеряна часть запасов топлива' : 'незначительные потери топлива');
      case 'rail_node':
        return (strong ? 'узел парализован, поезда идут в обход' : mid ? 'задержки поездов, часть составов перенаправлена' : 'кратковременные задержки');
      case 'bridge':
        return (strong ? 'мост повреждён, движение ограничено, объезд удлиняет путь' : mid ? 'движение по мосту ограничено' : 'небольшие повреждения моста');
      case 'port':
        return (strong ? 'порт приостановил работу, суда перенаправлены' : mid ? 'погрузка замедлена' : 'кратковременная остановка погрузки');
      case 'airbase':
        return (strong ? 'аэродром выведен из строя, вылеты прекращены' : mid ? 'полёты ограничены' : 'единичные повреждения');
      case 'defense_plant':
        return (strong ? 'производство остановлено, часть цехов разрушена' : mid ? 'выпуск сокращён, часть линий остановлена' : 'небольшие повреждения производства');
      case 'gas':
        return (strong ? 'подача газа нарушена, возможны отключения потребителей' : mid ? 'давление в газовой сети снижено' : 'небольшой сбой в подаче газа');
      case 'water':
        return (strong ? 'водоснабжение нарушено' : mid ? 'давление воды снижено, возможны перебои' : 'кратковременные перебои с водой');
      case 'command':
        return (strong ? 'нарушена связь и управление' : mid ? 'сбои связи, часть каналов потеряна' : 'кратковременные сбои связи');
      default:
        return 'объект повреждён';
    }
  },
  // Newspaper formats: one object gets a full note, a group gets a list, a
  // large raid gets a news-style digest. The player never reads a table.
  digest(rows, by) {
    const hits=rows.filter(s=>s.success&&s.objectId).map(s=>({s,o:this.byId(s.objectId)})).filter(x=>x.o);
    if(!hits.length)return null;
    const uncertain=rows.some(s=>s.attempted&&!s.success)?' По остальным целям поражение не подтверждено.':'';
    if(hits.length===1&&!rows.some(s=>s.mass))return {title:'Удар: '+hits[0].o.name,text:hits[0].s.text+uncertain,detail:hits[0].s.text};
    const groups=new Map();for(const {o} of hits){if(!groups.has(o.type))groups.set(o.type,new Set());groups.get(o.type).add(o.city);}
    const list=[...groups].map(([type,cities])=>(this.TYPE_PL[type]||'предприятия')+' — '+[...cities].join(', ')).join('; ');
    const channels=[...new Set(hits.flatMap(({o})=>Object.keys(this.CHANNEL[o.type]||{})))];
    const consequence=channels.includes('fuel')?'Повреждены мощности и запасы топлива; дальнейшие поставки зависят от резервов и восстановления.':channels.includes('power')?'Выработка и передача электроэнергии ограничены; масштаб отключений уточняется.':channels.includes('rail')?'Повреждения затрудняют перевозки.':'Работа поражённых объектов ограничена.';
    return {title:rows.some(s=>s.mass)?'Массированная воздушная атака':'Удары по инфраструктуре',text:'Подтверждены попадания: '+list+'. '+consequence+uncertain,detail:typeof WarReport!=='undefined'?WarReport.merge(hits.map(({s})=>s.text)):hits.map(({s})=>s.text).join('\n')};
  },

  // Short factual line for the newspaper: object, effect, repair estimate.
  line(o, hit) {
    const name = `${o.name}${o.city && !Front.norm(o.name).includes(Front.norm(o.city)) ? ' (' + o.city + ')' : ''}`;
    const repair = Math.max(1, Math.round((o.need - o.work) / this.CREWS));
    if(o.type==='unit')return `${name}: потери личного состава — ${hit?.losses?.personnel||0}, техники — ${hit?.losses?.armored||0}. ${o.state==='withdrawn'?'Группировка выведена из боевой работы.':o.state==='depleted'?'Группировка ослаблена, требуется пополнение.':'Группировка понесла потери, но сохраняет боеспособность.'} Ремонт инфраструктуры не восполняет эти потери.`;
    if(o.type==='ammo_depot')return `${name}: потеряна часть хранившихся боеприпасов. Ударный резерв сокращён; ремонт здания не возвращает утраченные запасы.`;
    if(o.construction)return `${name}: повреждена строительная площадка, часть выполненных работ утрачена. Ввод объекта откладывается.`;
    const zone = typeof Zone === 'undefined' ? 'rear' : Zone.of(o, this.onMap(o) ? Operations.owner(o) || o.side : o.side);
    return `${name}: ${this.local(o, hit)}. ${Zone.repairText(zone, repair>30)}`;
  },
  plural(n, forms) {
    const a = Math.abs(n) % 100, b = a % 10;
    if (a > 10 && a < 20) return forms[2];
    if (b === 1) return forms[0];
    if (b >= 2 && b <= 4) return forms[1];
    return forms[2];
  },
  // Consequences in human terms, used by the digest and by the advisor.
  effects(o, hit) {
    const d = hit ? hit.damage : this.eff(o);
    const out = [];
    const ch = this.CHANNEL[o.type] || {};
    if (ch.power) out.push('выработка электроэнергии');
    if (ch.fuel) out.push('переработка и запас топлива');
    if (ch.rail) out.push('пропускная способность железной дороги');
    if (ch.heat) out.push('теплоснабжение');
    if (ch.port) out.push('портовая перевалка');
    if (ch.air) out.push('работа авиации');
    if (ch.industry || ch.equipment) out.push('промышленный выпуск');
    if (ch.water) out.push('водоснабжение');
    if (ch.comm) out.push('связь и управление');
    if (ch.gas) out.push('подача газа');
    if (!out.length) return '';
    const scale = d >= 0.6 ? 'серьёзно' : d >= 0.3 ? 'заметно' : 'ограниченно';
    return `${scale} пострадали: ${out.join(', ')}`;
  },
  // Compact state for the prompt: words, not coefficients.
  brief(side) {
    this.ensure();
    const f = this.fuel(side);
    const rows = [];
    rows.push(`Топливо ${side}: ${this.statusText(side)} Переработка ${f.production >= .85 ? 'в норме' : f.production >= .6 ? 'ограничена' : 'сильно сокращена'}, приоритет — ${f.priority === 'army' ? 'армия' : f.priority === 'civil' ? 'гражданские' : 'экспорт'}.`);
    const power = this.availability(side, 'power');
    rows.push(`Энергетика: ${power >= .85 ? 'в норме' : power >= .6 ? 'ограничена' : 'тяжёлое состояние'}.`);
    const rail = this.availability(side, 'rail');
    rows.push(`Железная дорога: ${rail >= .85 ? 'работает' : rail >= .6 ? 'перегружена' : 'разрушена на части направлений'}.`);
    const damaged = this.all(side).filter(o => this.eff(o) > 0.15).sort((a, b) => this.eff(b) - this.eff(a)).slice(0, 8);
    if (damaged.length) rows.push('Повреждены: ' + damaged.map(o => `${o.name} (${this.TYPE_RU[o.type]})`).join(', ') + '.');
    const air = this.availability(side, 'air');
    if (air < .8) rows.push(`Авиация: боевая работа ограничена (${air < .5 ? 'сильно' : 'частично'}).`);
    return rows.join('\n');
  },
  // What the player may see about their own country, in words only.
  statusText(side) {
    const f = this.fuel(side);
    if (f.stockDays < 10) return 'Топлива катастрофически не хватает: техника стоит, подвоз срывается.';
    if (f.stockDays < 20) return 'Запас топлива ограничен, наступление приходится сокращать.';
    if (f.stockDays < 35) return 'Топлива достаточно, но резерв невелик.';
    return 'Топлива достаточно.';
  },
  // Called after a turn's repairs to advance the fuel pool.
  turn(side, days) { this.settle(side, days); this.work(side, days); },
};
