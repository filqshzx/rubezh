// War economy: the cost of fighting, sanctions and foreign aid.
// These are game-scale rules, not a forecast. The engine owns the numbers so
// the model cannot report growth in the middle of a war it is losing.
const WarEconomy = {
  // Growth is in percentage points per year, as in Economy.rules.
  rules: {
    war:       {title: 'Военные расходы и мобилизация', growth: -1.35, inflation: 0.05, stability: -0.30, revenue: -1.15},
    sanctions: {title: 'Санкционное давление',          growth: -0.55, inflation: 0.04, stability: -0.08, revenue: -0.15},
    aid:       {title: 'Внешняя помощь',                growth: 1.05,  inflation: 0.02, stability: 0.22,  revenue: 1.10},
    blockade:  {title: 'Морская блокада портов',        growth: -6,    inflation: 0.15, stability: -0.05, revenue: -0.8},
    homefront: {title: 'Война на своей территории',     growth: -18,   inflation: 0.6,  stability: -0.10, revenue: -0.5},
    occupation:{title: 'Потеря занятых противником территорий', growth: 0, inflation: 0, stability: 0, revenue: 0},
    trade:     {title: 'Внешнеторговые договорённости', growth: 0.3,   inflation: -0.01, stability: 0.03, revenue: 0.15},
  },
  ensure() {
    if (!G.warEconomy || G.warEconomy.v !== 1) {
      G.warEconomy = {
        v: 1,
        aid: {UKR: {next: null, delivered: [], total: 0}},
        sanctions: {RUS: {level: 0, since: null}},
        log: [],
      };
    }
    return G.warEconomy;
  },
  war() {
    return (G.wars || []).find(w => w.a.includes('RUS') && w.b.includes('UKR')) || (G.wars || [])[0] || null;
  },
  sides() {
    const w = this.war();
    if (!w) return [];
    return [...new Set([...w.a, ...w.b])];
  },
  // How much of the economy is consumed by the front: active operations,
  // mobilisation and the length of the war. Adaptation lowers it over time.
  load(tag, date = G.date) {
    const w = this.war();
    if (!w || ![...w.a, ...w.b].includes(tag)) return 0;
    const days = Math.max(0, D.diff(w.start, date));
    const ops = typeof Strategy === 'undefined' ? 0 : Strategy.active(tag).length;
    const readiness = typeof Front === 'undefined' ? 50 : Front.readiness(tag, date);
    const base = 1.9 + Math.min(1.6, ops * 0.55) + readiness / 130;
    const adaptation = 1 - Math.min(0.30, days / 1100);
    return +Math.max(0.6, Math.min(6, base * adaptation)).toFixed(2);
  },
  // Sanctions build up against the aggressor and stay until the war ends.
  sanctionLevel(date = G.date) {
    const w = this.war();
    if (!w) return 0;
    const s = this.ensure().sanctions.RUS;
    if (!s.since) s.since = w.start;
    const months = Math.max(0, D.diff(s.since, date)) / 30;
    s.level = +Math.max(0, Math.min(5, 0.9 + months * 0.45)).toFixed(2);
    return s.level;
  },
  // Aid arrives in packages roughly every four weeks. Rail and ports have to
  // work: strikes on logistics delay and shrink the next package.
  aidAmount(date = G.date) {
    const w = this.war();
    if (!w) return 0;
    const a = this.ensure().aid.UKR;
    if (!a.next) a.next = D.add(w.start, 21);
    const months = Math.max(0, D.diff(w.start, date)) / 30;
    const resolve = Math.min(1.35, 0.85 + months * 0.05);
    const rail = typeof Infra === 'undefined' ? 1 : Infra.availability('UKR', 'rail');
    const port = typeof Infra === 'undefined' ? 1 : Infra.availability('UKR', 'export');
    const land = typeof Routes==='undefined'?1:Routes.inspect('UKR').reachableShare;
    const route = land * Math.min(rail, port);
    return +Math.max(0, Math.min(6, 3.1 * resolve * route)).toFixed(2);
  },
  // Deliver every package due in this window: a long single-call period must
  // not swallow a year of monthly aid into one delivery.
  deliver(from, to) {
    const w = this.war();
    if (!w) return null;
    const a = this.ensure().aid.UKR;
    if (!a.next) a.next = D.add(w.start, 21);
    let last = null, guard = 0;
    while (a.next > from && a.next <= to && guard++ < 40) {
      const amount = this.aidAmount(a.next);
      const delayed = amount < 1.6;
      const record = {date: a.next, amount, delayed, routes:typeof Routes==='undefined'?null:Routes.inspect('UKR'), rail: typeof Infra === 'undefined' ? 1 : +Infra.availability('UKR', 'rail').toFixed(2), port: typeof Infra === 'undefined' ? 1 : +Infra.availability('UKR', 'export').toFixed(2)};
      a.delivered = [...(a.delivered || []), record].slice(-40);
      a.total = +(Number(a.total || 0) + amount * 1.8).toFixed(2);
      a.next = D.add(a.next, delayed ? 35 : 28);
      G.warEconomy.log = [...(G.warEconomy.log || []), record].slice(-60);
      last = record;
    }
    return last;
  },
  // Pseudo-policies consumed by Economy.apply. They are recomputed every turn
  // and never stored in G.economy.policies, so nothing is double counted.
  policies(from, to) {
    const out = {};
    const w = this.war();
    if (!w) return out;
    for (const tag of this.sides()) {
      const list = {};
      const load = this.load(tag, from);
      if (load > 0) list.war = {kind: 'war', amount: load, date: from, assumption: 'Расходы на войну считает движок.'};
      if (tag === 'RUS') {
        const level = this.sanctionLevel(from);
        if (level > 0) list.sanctions = {kind: 'sanctions', amount: level, date: from, assumption: 'Санкции действуют, пока идёт война.'};
      }
      // 2.0 beta 19: a war on one's own land stops plants, ports and fields far
      // from the front too (Ukraine 2022: about −30 % of GDP). The shock is
      // strongest in the first months and fades as the economy adapts.
      if (tag === 'UKR' && w.b.includes(tag)) {
        const days = Math.max(0, D.diff(w.start, from));
        list.homefront = {kind: 'homefront', amount: +Math.max(0.25, 1 - days / 365).toFixed(2), date: from, assumption: 'Боевые действия идут на территории страны.'};
      }
      if (tag === 'UKR') {
        const delivered = (this.ensure().aid.UKR.delivered || []).filter(r => r.date > D.add(from, -35) && r.date <= to);
        const amount = delivered.reduce((n, r) => n + r.amount, 0) / 4;
        if (amount > 0) list.aid = {kind: 'aid', amount: +amount.toFixed(2), date: from, assumption: 'Помощь пришла по железной дороге и через порты.'};
      }
      if (Object.keys(list).length) out[tag] = list;
    }
    return out;
  },
  // 2.0 beta 19: the share of the country's town population held by the enemy.
  // A level shock for Economy.apply: GDP × (1 − 0.9·share) against the share
  // already counted; a liberated town gives its share back. Ukraine only: its
  // whole prewar territory is on the map.
  occupiedShare(tag) {
    if (typeof Front === 'undefined' || !G.front) return 0;
    Front.ensure();
    const F = Front, en = new Set(Game.enemies(tag));
    let total = 0, lost = 0;
    for (const t of F.F.towns) {
      const pop = +t[3] || 0; if (pop <= 0) continue;
      const i = Combat.anchor({lon: t[1], lat: t[2]}); if (i < 0 || F.reg[i] < 0) continue;
      const id = F.F.regs[F.reg[i]], init = START_OWN[id] || Game.regById[id]?.c;
      if (init !== tag) continue;
      total += pop;
      if (en.has(G.front.tags[F.own[i]])) lost += pop;
    }
    return total ? lost / total : 0;
  },
  occupation(tag) {
    const w = this.war();
    if (tag !== 'UKR' || !w || ![...w.a, ...w.b].includes(tag)) return null;
    const st = this.ensure(), share = +this.occupiedShare(tag).toFixed(4);
    st.occupied = st.occupied || {};
    const prev = Number(st.occupied[tag] || 0);
    st.occupied[tag] = share;
    const k = (1 - 0.9 * share) / (1 - 0.9 * prev);
    return Math.abs(k - 1) < 1e-4 ? null : {k, share, prev};
  },
  // Newspaper events for the war economy: an aid package arriving or a new
  // round of sanctions. Thresholds are announced once, not every turn.
  news(from, to, issue) {
    const out = [], w = this.war();
    if (!w) return out;
    const a = this.ensure().aid.UKR, last = (a.delivered || []).slice(-1)[0];
    if (last && last.date >= from && last.date <= to && !last.reported) {
      last.reported = true;
      out.push({
        date: last.date,
        title: last.amount===0?'Сухопутная доставка не состоялась':last.delayed ? 'Доставка помощи ограничена' : 'Западная помощь',
        text: (last.amount===0?'Проверенные сухопутные связи или инфраструктура не позволяют доставить материальную помощь получателям.':last.delayed?'Объём материальной помощи ограничен связностью территории и состоянием инфраструктуры.':'Материальная помощь поступила в районы с доступной сухопутной связью.')+(last.rail<.85?' Удары по железной дороге задерживают эшелоны: '+(last.rail<.5?'большая часть грузов идёт в обход или стоит на станциях.':'часть грузов идёт в обход.'):'')+(last.port<.6?' Морские порты почти не работают, грузы идут только по суше.':'')+(last.routes?' '+last.routes.rows.filter(r=>r.status==='cut').map(r=>r.place+': связь с внешней границей перекрыта.').join(' '):''),
        // 2.0 beta 12: the rule of the count is a detail, not the news.
        details: 'Учтены только поставки по проверенным сухопутным маршрутам; финансовые переводы и неподтверждённые воздушные или морские маршруты сюда не входят.',
        tags: ['UKR'], imp: 2,
      });
    }
    const s = this.ensure().sanctions.RUS, level = this.sanctionLevel(to);
    for (const mark of [1, 3, 5]) {
      if (level >= mark && (s.announced || 0) < mark) {
        s.announced = mark;
        // Если ИИ мира уже написал о санкциях в этом выпуске (с именами и
        // суммами), безликая заглушка не нужна — порог просто отмечается.
        // Any story of the issue counts, not only world events: the model's own
        // headline about sanctions replaces the faceless filler.
        if (issue && (issue.events || []).some(e => /санкц|эмбарго|swift|ограничени[яй].{0,40}(против|для) росси|запрет.{0,30}(экспорт|импорт)/i.test((e.title || '') + ' ' + (e.text || '')))) continue;
        if (issue && /санкц|эмбарго/i.test(String(issue.head || ''))) continue;
        out.push({
          date: to,
          title: mark >= 5 ? 'Санкции: Россия в почти полной изоляции' : mark >= 3 ? 'Санкции ужесточены: банки, оборудование, технологии' : 'Запад ввёл санкции против финансов и экспорта России',
          text: mark >= 3
            ? 'Против России введены новые ограничения: под удар попали банки, поставки оборудования и технологии.'
            : 'Введён очередной пакет санкций. Ограничения касаются финансов и экспорта.',
          tags: ['RUS'], imp: 2,
        });
      }
    }
    return out;
  },
  // Exchange rate during a war: sanctions and inflation pull it toward a
  // target anchored at the pre-war level. The model cannot set it by hand.
  currency(issue) {
    const w = this.war();
    if (!w) return;
    for (const tag of this.sides()) {
      const c = G.C[tag];
      if (!c || !c.s || !c.s.cur) continue;
      c.s.cur0 = c.s.cur0 || c.s.cur[1];
      const press = (tag === 'RUS' ? this.sanctionLevel(issue.to) : 0) * 0.05;
      const infl = Math.max(0, (c.s.inf || 0) - 5) / 100 * 0.5;
      const target = c.s.cur0 * (1 + press + infl);
      const old = c.s.cur[1];
      let v = Math.min(old * 1.08, Math.max(old * 0.92, old + (target - old) * 0.35));
      // 2.0: the model's rate stands within a corridor around the engine's estimate.
      const pr = (issue.statProposals || []).filter(x => x.tag === tag && x.f === 'cur').at(-1);
      if (pr && Number.isFinite(pr.v) && pr.v > 0) {
        const lo = Math.max(old * 0.88, v * 0.95), hi = Math.min(old * 1.12, v * 1.05), got = Math.max(lo, Math.min(hi, pr.v));
        if (Math.abs(got - pr.v) / pr.v > 0.005 && typeof TurnFlow !== 'undefined') TurnFlow.note(issue, {kind: 'stat', what: Game.cn(tag) + ': курс', asked: pr.v, applied: +got.toPrecision(4), reason: 'вне коридора расчёта курса (санкции, инфляция, предел недельного движения)'});
        v = got;
      }
      if (Math.abs(v - old) < 1e-6) continue;
      c.s.cur = [c.s.cur[0], +v.toPrecision(4)];
      issue.stats = issue.stats || [];
      issue.stats.push({tag, f: 'cur', from: old, to: c.s.cur[1], why: pr && pr.why ? pr.why : 'Курс под давлением войны и санкций.'});
    }
  },
  // Human-readable summary for the newspaper and the secret report.
  summary() {
    const w = this.war();
    if (!w) return '';
    const a = this.ensure().aid.UKR, delivered = (a.delivered || []).slice(-1)[0];
    const parts = [];
    if (delivered) parts.push(delivered.delayed ? 'Очередной пакет помощи пришёл с задержкой и в сокращённом объёме.' : 'Очередной пакет западной помощи доставлен.');
    const s = this.ensure().sanctions.RUS;
    if (s.level >= 4) parts.push('Санкции затрагивают ключевые отрасли.');
    else if (s.level >= 2) parts.push('Санкционное давление усиливается.');
    return parts.join(' ');
  },
  // Prompt text: words only, no coefficients.
  brief() {
    const w = this.war();
    if (!w) return 'ЭКОНОМИКА: войны нет, военные расходы не начисляются.';
    const rows = [];
    for (const tag of this.sides()) {
      const load = this.load(tag);
      rows.push(`${tag}: военная нагрузка ${load >= 4.5 ? 'очень высокая' : load >= 3 ? 'высокая' : load >= 2 ? 'заметная' : 'умеренная'}`);
    }
    if (this.sides().includes('RUS')) rows.push(`Санкции: ${this.sanctionLevel() >= 4 ? 'тяжёлые, затронуты ключевые отрасли' : this.sanctionLevel() >= 2 ? 'усиливаются' : 'начальные'}`);
    if (this.sides().includes('UKR')) {
      const a = this.ensure().aid.UKR, last = (a.delivered || []).slice(-1)[0];
      rows.push(`Западная помощь: ${last ? (last.delayed ? 'последний пакет задержан и урезан' : 'поступает регулярно') : 'первый пакет ещё не пришёл'}; всего пакетов ${(a.delivered || []).length}`);
    }
    return 'ЭКОНОМИКА ВОЙНЫ (считает движок; не выдумывай рост ВВП и не называй проценты):\n' + rows.join('\n') +
      '\nВоенные расходы, санкции и помощь меняют ВВП, инфляцию и стабильность автоматически. В газете говори о последствиях словами: дороговизна, дефицит, задержки помощи, нехватка рабочих рук.';
  },
};
