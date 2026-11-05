// Public mood. Support and stability are internal estimates, not measurements:
// no one can report "support fell by four points". The engine keeps the numbers
// for its own decisions and speaks about them only in words.
const Mood = {
  bands: {
    ap: [[60, 'высокая'], [45, 'умеренная'], [30, 'снижается'], [-1, 'низкая']],
    st: [[60, 'спокойная'], [40, 'напряжённая'], [-1, 'нестабильная']],
  },
  ensure() {
    if (!G.mood || G.mood.v !== 1) G.mood = {v: 1, bands: {}, announced: []};
    return G.mood;
  },
  band(field, value) {
    for (const [min, label] of this.bands[field] || []) if (value >= min) return label;
    return '';
  },
  rank(field, label) {
    const list = (this.bands[field] || []).map(x => x[1]);
    return list.indexOf(label);
  },
  // Words only: this is what the prompt and the secret report may use.
  text(tag = G.player) {
    const s = (G.C[tag] || {}).s || {};
    const parts = [];
    if (Number.isFinite(s.ap)) parts.push('поддержка власти ' + this.band('ap', s.ap));
    if (Number.isFinite(s.st)) parts.push('обстановка в стране ' + this.band('st', s.st));
    return parts.join(', ');
  },
  // A band change produces one newspaper item, never a number.
  news(from, to) {
    const state = this.ensure(), out = [];
    for (const tag of Object.keys(G.C || {})) {
      const s = G.C[tag].s || {};
      for (const field of ['ap', 'st']) {
        if (!Number.isFinite(s[field])) continue;
        const label = this.band(field, s[field]);
        const key = tag + '|' + field;
        const prev = state.bands[key];
        if (prev === label) continue;
        state.bands[key] = label;
        if (!prev) continue;
        const worse = this.rank(field, label) > this.rank(field, prev);
        if (tag !== G.player && !worse) continue;
        if (field === 'ap') {
          out.push({
            date: to,
            title: Game.cn(tag)+': '+(worse ? (label === 'низкая' ? 'Протесты в столице' : 'Недовольство в обществе') : 'Доверие к власти растёт'),
            text: worse
              ? (label === 'низкая'
                ? 'В столице стихийные протесты: люди требуют объяснений по войне и ценам. Оппозиция говорит об утрате доверия.'
                : 'Оппозиция требует отчёта правительства. В городах растёт недовольство ценами и положением на фронте.')
              : 'Социологические службы отмечают рост доверия к власти.',
            tags: [tag], imp: worse ? 3 : 2, mood: true,
          });
        } else {
          out.push({
            date: to,
            title: Game.cn(tag)+': '+(worse ? 'Напряжённость в стране' : 'Обстановка стабилизируется'),
            text: worse
              ? 'В регионах звучат требования сменить курс. Чиновники говорят о трудном положении, но отрицают раскол.'
              : 'Обстановка в стране постепенно стабилизируется, уличная активность спадает.',
            tags: [tag], imp: worse ? 2 : 1, mood: true,
          });
        }
      }
    }
    return out;
  },
  // Engine-driven drift. The model may describe how people feel, but the
  // estimate itself moves from measurable things: war load, losses, prices,
  // blackouts, aid. One turn cannot swing it by more than a few points.
  owned(tag) { return ['RUS', 'UKR', 'DPR', 'LPR'].includes(tag); },
  update(issue) {
    const from = issue.from, to = issue.to, days = Math.max(1, D.diff(from, to));
    const war = typeof WarEconomy === 'undefined' ? null : WarEconomy.war();
    for (const tag of Object.keys(G.C || {})) {
      const s = (G.C[tag] || {}).s;
      if (!s || !Number.isFinite(s.ap) || !Number.isFinite(s.st)) continue;
      if (!['RUS', 'UKR', 'DPR', 'LPR'].includes(tag)) continue;
      let ap = 0, st = 0;
      if (war && [...war.a, ...war.b].includes(tag)) {
        const load = WarEconomy.load(tag, to);
        ap -= 0.16 * load * days / 7;
        st -= 0.11 * load * days / 7;
        const cas = (issue.casualties || []).find(x => x.tag === tag);
        if (cas && cas.personnel) {
          ap -= Math.min(1.6, cas.personnel / 3500);
          st -= Math.min(0.9, cas.personnel / 7000);
        }
      }
      const gdp = (issue.stats || []).find(x => x.tag === tag && x.f === 'gdp');
      if (gdp && gdp.from > 0) { const rel = (gdp.to - gdp.from) / gdp.from; ap += rel * 35; st += rel * 15; }
      const inf = (issue.stats || []).find(x => x.tag === tag && x.f === 'inf');
      if (inf) { const d = inf.to - inf.from; ap -= d * 0.20; st -= d * 0.30; }
      const un = (issue.stats || []).find(x => x.tag === tag && x.f === 'un');
      if (un) { const d = un.to - un.from; ap -= d * 0.30; st -= d * 0.15; }
      if (typeof Infra !== 'undefined') {
        const power = Infra.availability(tag, 'power'), water = Infra.availability(tag, 'water');
        ap -= (1 - power) * 1.2 * days / 7;
        st -= (1 - power) * 0.9 * days / 7;
        ap -= (1 - water) * 0.7 * days / 7;
      }
      if (tag === 'UKR' && typeof WarEconomy !== 'undefined') {
        const last = (WarEconomy.ensure().aid.UKR.delivered || []).slice(-1)[0];
        if (last && last.date >= from && last.date <= to) { ap += 0.5; st += 0.3; }
      }
      if(typeof WorldSim!=='undefined'){const trust=WorldSim.effects(tag,'trust',from);ap+=trust*.15*days/7;st+=trust*.1*days/7;}
      ap = Math.max(-5, Math.min(3, ap));
      st = Math.max(-4, Math.min(2.5, st));
      // 2.0 beta 18 (party 1: Ukraine fell from 72 to 31 in six weeks): an
      // attacked country rallies around its government. The effect is strong
      // in the first months and fades over about eight.
      if (war && war.b.includes(tag)) {
        const fresh = Math.max(0, 1 - Math.max(0, D.diff(war.start, to)) / 240);
        if (fresh > 0 && s.ap + ap < 85) ap += Math.min(6 * days / 7, (85 - s.ap - ap) * 0.2 * fresh * days / 7);
      }
      // 2.0: the model may move support and stability within a corridor
      // around the engine's estimate; beyond it the value is clamped and logged.
      const widen = Math.sqrt(days / 7);
      for (const f of ['ap', 'st']) {
        const pr = (issue.statProposals || []).filter(x => x.tag === tag && x.f === f).at(-1);
        if (!pr) continue;
        const engine = f === 'ap' ? ap : st, asked = pr.v - s[f], dev = Math.max(1, Math.abs(engine) * 0.6) * widen;
        const got = Math.max(engine - dev, Math.min(engine + dev, asked));
        if (Math.abs(got - asked) > 0.05 && typeof TurnFlow !== 'undefined') TurnFlow.note(issue, {kind: 'stat', what: Game.cn(tag) + ': ' + FIELDS[f][0], asked: +pr.v.toFixed(1), applied: +(s[f] + got).toFixed(1), reason: 'вне коридора расчёта настроений (война, потери, свет и вода)'});
        if (f === 'ap') ap = got; else st = got;
      }
      s.ap = Math.max(0, Math.min(100, +(s.ap + ap).toFixed(2)));
      s.st = Math.max(0, Math.min(100, +(s.st + st).toFixed(2)));
      issue.mood = issue.mood || [];
      issue.mood.push({tag, ap: +ap.toFixed(2), st: +st.toFixed(2)});
    }
  },
  // 2.0 beta 23 (party on beta 22: the player had to write «для полной
  // деморализации ВСУ» himself): the morale of an army, -25…+25, fading by
  // 15% a week. It moves the front: the attacker's advance and the
  // defender's resistance.
  army(tag, date = G.date) { const r = G.morale && G.morale[tag]; if (!r) return 0; const w = Math.max(0, D.diff(r.date, date)) / 7; return +(r.v * Math.pow(0.85, w)).toFixed(2); },
  armyApply(list, issue) {
    if (!Array.isArray(list) || !issue) return [];
    const out = [], seen = new Set();
    for (const x of list.slice(0, 6)) {
      const tag = x && Game.tag(x.tag), d = parseFloat(x && x.delta);
      if (!tag || !isFinite(d) || !d || seen.has(tag) || !String(x.why || '').trim()) continue;
      seen.add(tag); const delta = Math.max(-12, Math.min(12, d)), v = Math.max(-25, Math.min(25, this.army(tag, issue.to) + delta));
      (G.morale = G.morale || {})[tag] = {v: +v.toFixed(2), date: issue.to, why: String(x.why).slice(0, 200)};
      out.push({tag, delta: +delta.toFixed(1), v: +v.toFixed(1), why: String(x.why).slice(0, 200), n: +x.n || null});
    }
    if (out.length) issue.morale = out;
    return out;
  },
  armyWord(v) { return v <= -15 ? 'сломлен' : v <= -7 ? 'сильно подорван' : v <= -2.5 ? 'подорван' : v >= 15 ? 'очень высок' : v >= 7 ? 'заметно поднят' : v >= 2.5 ? 'поднят' : 'обычный'; },
  armyFactor(by, def, date = G.date) { return 1 + (this.army(by, date) - this.army(def, date)) / 100 * 0.5; },
  armyBrief(date = G.date) { const rows = Object.keys(G.morale || {}).map(t => ({t, v: this.army(t, date)})).filter(x => Math.abs(x.v) >= 2.5);
    return rows.length ? 'БОЕВОЙ ДУХ АРМИЙ (влияет на продвижение и оборону): ' + rows.map(x => `${Game.cn(x.t)} — ${this.armyWord(x.v)} (${G.morale[x.t].why})`).join('; ') + '.' : ''; },
  // Prompt line. Never includes numbers.
  brief(tag = G.player) {
    const t = this.text(tag);
    return 'НАСТРОЕНИЯ В СТРАНЕ (оценка движка, не измерение): ' + (t || 'нет данных') +
      '. Не называй проценты поддержки и «пункты стабильности»: говори о недовольстве, протестах, требованиях, очередях и давлении элит.';
  },
};
