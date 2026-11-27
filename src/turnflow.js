// TurnFlow v7: AI proposals -> dry-run/repair -> committed control -> verified reporting.
// No reported success can paint land. Front.own remains the sole ownership authority.
const TurnFlow={
 // «Остаются на ранее занятых рубежах», «заняли оборону»: positions, not a town taken.
 positional(s){return String(s||'').replace(/(?<![\p{L}])(?:занят|занима|заня[влт]|удержива)\S*\s+(?:[^\s.,;:!?]+\s+){0,2}?(?:рубеж|позици|лини[ия]|район|участк|плацдарм|оборон|высот|опорн)\S*/giu,' ')
  // 2.0 beta 7: «перешли к глухой обороне Авдеевки», «перешли в наступление»: a change
  // of posture, not a town changing hands (corpus #6, ground-13).
  // 2.0 beta 8: «блокирован лишь частично», «полуокружение»: no ring is claimed (corpus #7, domestic-03).
  .replace(/(?<![\p{L}])(?:частичн\p{L}*\s+(?:\p{L}+\s+)?(?:блокир|блокад|окруж)\p{L}*|(?:блокир|окруж)\p{L}*\s+(?:лишь\s+|только\s+|пока\s+)?частичн\p{L}*|(?:взя|зажа|зажим)\p{L}*\s+(?:[^\s.,;:!?]+\s+){0,2}?в\s+полу(?:кольц|окруж)\p{L}*|полуокруж\p{L}*|полукольц\p{L}*|полублокад\p{L}*)/giu,' ')
  .replace(/(?<![\p{L}])переш(?:[её]л|л[аио]?|едш\p{L}*)\s+(?:к|в|на)\s+(?:[^\s.,;:!?]+\s+){0,2}?(?:оборон|наступ|контрнаступ|контратак|контрудар|штурм|атак|позицион|отход|отступ|режим|действи|этап|фаз|стади|тактик|удержани|прикрыт|маневр|манёвр|операци)\p{L}*/giu,' ')
  // 2.0 beta 10: «перешли границу со стороны Суджи и начали наступление на Сумы»:
  // crossing a border, a river or a line is movement, not a town taken (scenario run #2, date-01).
  .replace(/(?<![\p{L}])(?:переш(?:[её]л|л[аио]?|едш\p{L}*)|пересекл\p{L}*|пересёк|пересек)\s+(?:через\s+)?(?:[^\s.,;:!?]+\s+){0,2}?(?:границ|рубеж|рек[уиа]|мост|переправ|лини|черт[уы]|кордон|водн|Днепр|Донец|Северский|Ингулец|Оскол|Десн)\p{L}*/giu,' ')
  // «Делегация взяла проект меморандума на изучение для доклада в Киев», «взяли паузу»,
  // «взяли в плен»: the verb takes something else, not the town (scenario run #2, diplomacy-01).
  .replace(/(?<![\p{L}])(?:взял[аио]?|взяли|взято|взят[аы]?|взяв)\s+(?:[^\s.,;:!?]+\s+){0,4}?(?:на\s+(?:изучени|рассмотрени|себя|заметк|вооружени|баланс|уч[её]т|контроль\s+исполнени|проработк|экспертиз)|паузу|тайм-?аут|слово|обязательств|ответственност|курс\s+на|пример|кредит|в\s+долг|в\s+аренду|в\s+плен|в\s+заложник|в\s+(?:проработк|работ[уы]|разработк|оборот|расч[её]т|производств))\p{L}*/giu,' ');},
 // 2.0 beta 16: «Мариуполь взят в плотное кольцо окружения» is a ring, not a
 // capture (run #8, siege-01): the verb «взять» takes the ring, not the town.
 ringed(s){return String(s||'').replace(/(?<![\p{L}])(?:взял[аио]?|взяли|взято|взят[аы]?|взяв|взяты)\s+в\s+(?:[^\s.,;:!?]+\s+){0,2}?(?:кольц|окружени|осад|блокад|клещ|тиск)\p{L}*/giu,' окружён ');},
 claim(s){s=this.positional(s);return /захват|захвач|взят|взял|взяли|взяв|заня[лтв]|освобо[дж]|овлад|падени|(?<![а-яё])па(?:л|ла|ло)(?![а-яё])(?!\s+(?:смерт|в\s+бо|дух|жертв|генерал|командир|полковник|подполковник|майор|капитан|лейтенант|сержант|рядов|солдат|бо[еи]ц|доброволец|герой))|капитул|переш(?:[её]л|л[аи])|перешед|отбит|отвоев|установ.*контрол|контролир|под\s+(?:полны[йм]|контрол|охран)|контроль\s+над|очистил|зачист|разгром.*гарниз|установлен.*(?:контрол|лини|рубеж)|отведен|отведены|отвел|отвели|осад|окруж(?!н|ающ)|блокир|блокад|кольцо.*сомк|отрезан.*снабж|вош(?:ли|[её]л|ла)\s+в\s/i.test(String(s||''));},
 military(s){return /фронт|во[йе]н|войск|вс\s*(?:рф|у)|гарнизон|наступ|контрудар|контратак|отступ|отвод|бо[йеё]|сво|оккуп|лнр|днр|оборон|штурм|снабжен|азовстал|захват|захвач|взят|освобожд|мариуп|аэс|осад|окруж|капитул|контроль\s+над/i.test(String(s||''));},
 // Alias table of all towns, built once: normalized stems and ending sets.
 _aliases(){const towns=Front.F.towns;if(this._at?.n===towns.length)return this._at.list;
  const basic=new Set(['','а','я','е','и','у','ю','ом','ем','ами','ями','ов','ев','ье','ья','ью'].map(Front.norm)),adjective=new Set([...basic,...['ой','ою','ую','ая','еи','ого','ому','ых','ии','ие','их'].map(Front.norm)]);const bound=new Set([...adjective].filter(Boolean));
  // 2.0 beta 16: «Русскую Лозовую», «Новую Каховку» — each word of a compound
  // name declines on its own; the joined form matched only the nominative and
  // the last word alone named Лозова, Каховка (run #8, stop-01).
  const ADJ=new Set(['ая','яя','ои','ую','юю','ое','ее','ого','его','ому','ему','ом','ем','ие','их','им','ими','ии','ою','ею']);
  const part=w=>{const a=Front.norm(w);if(a.length<=2)return {stem:a,ends:new Set([''])};if(a.length>4&&/(?:ая|яя|ое|ее|ии|ои|ие)$/.test(a))return {stem:a.slice(0,-2),ends:ADJ};const feminine=/(?:а|я)$/.test(a);return {stem:feminine?a.slice(0,-1):a,ends:feminine?bound:basic};};
  const list=towns.map(q=>({q,key:Front.norm(q[0]),multi:/[\s-]/.test(q[0]),parts:/[\s-]/.test(q[0])&&!/[іїєґ]/i.test(q[0])?q[0].split(/[\s-]+/).filter(Boolean).map(part):null,al:[q[0],...q[4].split('|')].map(raw=>{const a=Front.norm(raw);if(a.length<4)return null;const feminine=/(?:а|я)$/.test(a),adjectival=/(?:ая|яя|ии)$/.test(a);return {a,stem:a.replace(/(?:ая|яя|ии|а|я)$/,''),ends:feminine||adjectival?bound:basic,ua:/[іїєґ]/i.test(raw),adj:adjectival};}).filter(Boolean)}));
  this._at={n:towns.length,list};return list;
 },
 targets(text){
  Front.ensure();text=String(text);
  // The newspaper asks the same texts again on every tab switch: memoize per save state.
  const sig=(G.front.objectives||[]).map(o=>o.name).join('|')+'#'+Object.keys(G.C||{}).length;
  if(this._memo?.g!==G||this._memo.sig!==sig)this._memo={g:G,sig,map:new Map()};
  const hit=this._memo.map.get(text);if(hit)return hit.map(t=>({...t}));
  const raw=text;for(const c of Object.values(G.C||{}))if(c.L&&c.L.includes(' '))text=text.replaceAll(c.L,'');
  const spans=[...text.matchAll(/[\p{L}\p{N}]+/gu)],words=spans.map(m=>m[0]),tokens=words.map(x=>Front.norm(x)),found=new Map(),known=new Set((G.front.objectives||[]).map(o=>Front.norm(o.name))),byPre=new Map();
  // 2.0 beta 6: prose with ordinary capitalisation names small towns with a capital
  // letter: «были сорваны» is not the village Біла (corpus #5, strike-02).
  // 2.0 beta 8: an abbreviation («оборона ВСУ была очаговой») is ordinary capitalisation too (corpus #7, ground-09).
  const prose=words.slice(1).some(w=>/^\p{Lu}/u.test(w));
  // Ordinary words that read as small towns when written in lower case: «была»,
  // «были» — Біла; «высокий» — Високий; «береговой» — Берегово; «лимана» — Лиман.
  const ordinary=/^(?:бил|била|било|били|висок\p{L}*|берегов\p{L}*|лиман\p{L}*|авангард\p{L}*|броск\p{L}*|порог\p{L}*)$/u;
  // «Северное крыло», «Южное направление»: an adjective with its noun, not a town.
  // 2.0 beta 14 (scenario run #6): «вышли к Днепру», «вдоль Днепра», группировка
  // «Днепр» — the river and the grouping, not the city 200 km away.
  const noun=/^(?:крил|направлен|фланг|группиров|командован|обединен|соединен|охват|клещ|фас|кольц|полукольц|участ|наступлен|оборон|побереж|сектор|раион|част|колонн|воиск|сил|бригад|дивизи|арми|округ|флот|отряд|звен|плеч|фронт|оси|ос$|рубеж|выступ|берег|склон|мор|окраин|пригород|предмест|ветр|ветк|полос|крил)/;
  tokens.forEach((w,i)=>{const k=w.slice(0,2);if(!byPre.has(k))byPre.set(k,[]);byPre.get(k).push(i);});
  // 2.0 beta 16: an adjectival town name before an institution names the
  // institution: «Белый дом» is no town Белая, «Донецкой Народной Республики»,
  // «Донецкой области» are no village Донецкий (run #8).
  const institution=/^(?:област|народн|республик|дом(?:а|е|у|ом)?$|кра[иеюя]$|краем$|губерн|бассеин|кряж|епарх|администрац|правительств|парламент|ополчен|милиц|водохран|аэропорт|вокзал|завод|комбинат|аэс$|тэс$|гэс$|агломерац|университет|театр)/;
  for(const {q,key,multi,parts,al} of this._aliases()){if(q[3]<3000&&!known.has(key))continue;
   const hits=[];
   // A town named like an ordinary word («Советский», «Счастье»): only a
   // capitalised word names it — «бункеры советской постройки» is no town.
   const common=/(?:ск|цк)(?:ий|ое|ая)$|(?:ый|ое|ье)$/i.test(q[0]);
   let match=al.some(({a,stem,ends,ua,adj})=>{const cand=byPre.get(stem.slice(0,2));
    const h=cand?cand.filter(i=>{const w=tokens[i];if(!w.startsWith(stem)||!ends.has(w.slice(stem.length)))return false;if(adj&&institution.test(tokens[i+1]||''))return false;if(ordinary.test(w)&&/^\p{Ll}/u.test(words[i]||''))return false;if(common&&!/^\p{Lu}/u.test(words[i]||''))return false;
     if(ua&&!/[іїєґ]/i.test(words[i]||''))return false;if(prose&&q[3]<30000&&!/^\p{Lu}/u.test(words[i]||''))return false;if(common&&noun.test(tokens[i+1]||'')&&/^\p{Ll}/u.test(words[i+1]||''))return false;const before=tokens.slice(Math.max(0,i-3),i).join(' ');if(stem==='днепр'&&/[«"„“]\s*$/.test(text.slice(Math.max(0,spans[i].index-2),spans[i].index)))return false;if(stem==='днепр'&&/рек|берег|форсир|переправ|через|за$|вдол|(?:^| )(?:к|ко|до)$|излучин|плацдарм|мост|плотин|дамб|водохран|поим|русл|низов|усте|устя|устю|группиров|соединен|корпус|отг$/.test(before)&&!/город/.test(before))return false;return true;}):[];
    if(h.length){hits.push(...h);return true;}
    // Geographic adjectives count only with a local operational noun. A
    // nationality (e.g. «украинской армии») never supplies a city target.
    if(cand&&a!=='украинск'&&cand.some(i=>{const w=tokens[i];return w.startsWith(stem)&&['скои','ская','скую','ском','ского','скому','ских','ские'].includes(w.slice(stem.length))&&tokens.slice(i+1,i+3).some(n=>/^(?:направлен|операци|наступательн|оборонительн|раион|участ)/.test(n));}))return true;
    if(!multi)return false;
    for(let i=0;i<tokens.length;i++){if(!stem.startsWith(tokens[i])&&!tokens[i].startsWith(stem))continue;for(let count=2;count<=4&&i+count<=tokens.length;count++){const w=tokens.slice(i,i+count).join('');if(w.startsWith(stem)&&ends.has(w.slice(stem.length))){for(let j=i;j<i+count;j++)hits.push(j);return true;}}}
    return false;
   });
   if(!match&&parts&&parts.length>1)for(const i of byPre.get(parts[0].stem.slice(0,2))||[]){
    if(i+parts.length>tokens.length||!parts.every((p,k)=>tokens[i+k].startsWith(p.stem)&&p.ends.has(tokens[i+k].slice(p.stem.length))))continue;
    if(prose&&!/^\p{Lu}/u.test(words[i]||''))continue;
    for(let k=0;k<parts.length;k++)hits.push(i+k);match=true;}
   if(!match)continue;const old=found.get(key);if(!old||q[3]>old.pop)found.set(key,{name:q[0],lon:q[1],lat:q[2],pop:q[3],hits,al});
  }
  // 2.0 beta 11 (control-01, run #3): «рубеж Посад-Покровское» is that village,
  // not the town Покровское 103 km away. A word glued by a hyphen to a word that
  // names no town of its own is part of a compound name; «Харьков-Белгород» and
  // «Северодонецк-Лисичанск» name two towns, «Харьков-то» is still Харьков.
  const glued=(a,b)=>a>=0&&b<spans.length&&/^[-‐‑–—]$/.test(text.slice(spans[a].index+spans[a][0].length,spans[b].index));
  const particle=/^(?:то|ка|де|таки|тка|с)$/i,towns=[...found.values()];
  for(const [k,t] of [...found.entries()]){if(!t.hits.length)continue;
   const alias=j=>(t.al||[]).some(({stem,ends})=>tokens[j].startsWith(stem)&&ends.has(tokens[j].slice(stem.length)));
   const keep=t.hits.filter(i=>[[i-1,i],[i,i+1]].every(([a,b])=>{if(!glued(a,b))return true;const j=a===i?b:a;
    return t.hits.includes(j)||alias(j)||j===b&&particle.test(words[j])||towns.some(u=>u!==t&&u.hits.includes(j)&&!u.hits.includes(i));}));
   if(!keep.length)found.delete(k);else t.hits=keep;}
  // One word names one town: «Донецк» is the city, not also the village Донецкий.
  // 2.0 beta 16: a longer name over the same words wins whatever the size:
  // «Русская Лозовая» (5 тыс.) is not Лозова (54 тыс.).
  const all=[...found.entries()],size=h=>new Set(h).size;for(const [k,t] of all)if(t.hits.length&&all.some(([k2,u])=>k2!==k&&u.hits.length&&t.hits.every(i=>u.hits.includes(i))&&(u.pop>t.pop||size(u.hits)>size(t.hits))))found.delete(k);
  for(const t of found.values()){delete t.hits;delete t.al;}
  if(/заэс|запорожск.*(?:аэс|атомн)/i.test(text)){const t=Front.find('ЗАЭС');if(t)found.set('заэс',t);}
  const out=[...found.values()].slice(0,10);if(this._memo.map.size>800)this._memo.map.clear();this._memo.map.set(raw,out);return out.map(t=>({...t}));
 },
 status(t,by){return Combat.state(t,by||G.player,{})||{status:'inactive',name:t.name};},
 statusAt(t,by,date){if(!date||date>=G.date)return this.status(t,by);const rows=(G.front.cityHistory||[]).filter(h=>Front.norm(h.name)===Front.norm(t.name)&&h.date<=date).sort((a,b)=>a.date.localeCompare(b.date));const h=rows.at(-1);if(!h)return {status:'inactive',name:t.name};if(h.status==='captured')return {status:Front.side(by||G.player).has(h.by)?'captured':'inactive',defender:h.by,name:t.name};return h.by===(by||G.player)?{status:h.status,defender:'защитник',name:t.name}:{status:'inactive',name:t.name};},
 reset(){Front._g=null;Combat.invalidate();Front.ensure();},
 // «Обороняющиеся сохранили контроль», «взять не удалось» — not a claim of capture.
 negated(s){return /обороняющ\S*\s+(?:сохранил|сохраня|удерж|продолжа|отбил|отраз)|(?<![\p{L}])не\s+(?:удалось|удал(?:ся|ась|ись)|удаётся|удается|смогл|смогут|сумел|мог(?:ли|ла|ло)?(?![\p{L}])|был[аио]?\s+(?:взят|окруж|блокир)|взят|взял|захвач|занят|пал|окруж|блокир|дош|дойти|достиг|вышл|выйти|продвин|получилось|состоял|планир|предполага|ставил|ставит|предусматрив)|(?<![\p{L}])(?:так\s+и|пока|ещё|еще)\s+не\s|сохранил[аи]?\s+контрол|сохраня[ею]т\s+контрол|отбил[аи]?\s+(?:атак|штурм|наступ|попытк)|отражен|отразил|провалил|безуспешн|сорвал|сорван|отказал\S*\s+от|отмен[её]н|невозмож|нереальн|нереален|(?:окружени|кольц|блокад)\p{L}*\s+(?:[^\s.,;:!?]+\s+){0,3}?(?:(?:пока|ещё|еще|так\s+и|всё\s+ещё|все\s+еще)\s+)?нет(?![\p{L}])|(?<![\p{L}])(?:нет|не\s+было|не\s+будет)\s+(?:(?:полного|плотного|сплошного|настоящего|замкнутого)\s+)?(?:окружени|кольц|блокад)/iu.test(String(s||''));},
 // A purpose or a plan is not a report: «чтобы взять», «намерены окружить».
 intent(s){return /(?<![\p{L}])(?:чтобы|дабы)(?![\p{L}])|для\s+(?:того|взятия|захвата|штурма|окружения|освобождения)|с\s+целью|намерен|планиру|рассчитыва|задач\S*\s+(?:взять|захватить|освободить|окружить)|приказ\S*\s+(?:взять|захватить|освободить|окружить|о\s+взятии)|(?:может|могут)\s+(?:быть\s+)?(?:взят|захвач|окруж)|будет\s+(?:взят|захвач|окруж)|возьм[уёе]т|захватят|освободят|окружат|угроз\S*\s+(?:окружения|взятия|захвата|падения)|риск\S*\s+(?:окружения|потери|падения)/iu.test(String(s||''));},
 moving(s){return /(?<![\p{L}])(?:выш(?:ли|ел|ёл|ла)|вышл|подош|подошл|продвин|продвига|наступа|атаков|штурму|(?:ведут|вели|идут|ид[её]т|шли|стоят)(?![\p{L}])|двига|отош|отступ|закреп|окопа|обстрел|прорв|вклин|сосредоточ|перебро|подтян|развернул|встали|замедл|остановил|завязл|увяз|приблизил|подступ|продолжа|бо(?:и|ёв|ев|ях|ями|ю)(?![\p{L}])|сражени|столкновени|позиционн)/iu.test(String(s||''));},
 // One sentence, cut into clauses: commas, dashes, adversative conjunctions,
 // and «и» before a verb. A clause without its own verb continues the class
 // of its neighbour: «взяли Купянск, Изюм и Балаклею».
 clauses(sentence){
  const parts=String(sentence||'').split(/(\s*[,;:]\s+|\s+[—–]\s+|\s+(?:но|однако|а|зато|тогда\s+как|при\s+этом|в\s+то\s+время\s+как|после\s+чего)\s+|\s+и\s+(?=[\p{L}]+(?:в|вши|вшись|ли|ла|ло|л)\s))/iu),rows=[];
  // A clause after «но/однако/а/зато/хотя» starts a contrast: no verb crosses it.
  for(let k=0;k<parts.length;k+=2){const text=String(parts[k]||'').trim();if(!text)continue;const sep=k?String(parts[k-1]||''):'';
   rows.push({text,kind:this.clauseKind(text),...(/(?:^|\s)(?:но|однако|а|зато|тогда\s+как|в\s+то\s+время\s+как)\s*$/iu.test(sep)||/^(?:но|однако|а|зато|хотя)(?![\p{L}])/iu.test(text)?{contrast:true}:{})});}
  // Only a short enumeration («Изюм и Балаклею», «Харьков») borrows a verb:
  // first from the clause before it, else from the next clause with one. A
  // full clause without a verb («у крупных узлов (Чернигов, Харьков…)») ends it.
  const solid=k=>k!=='none'&&k!=='other',short=r=>r.kind==='none'&&r.text.split(/\s+/).length<=5,stop=r=>r.kind==='other'||r.kind==='none'&&!short(r);
  for(let i=0;i<rows.length;i++){if(!short(rows[i]))continue;let k=null;
   for(let j=i-1;j>=0;j--){if(rows[j+1].contrast||stop(rows[j]))break;if(solid(rows[j].kind)){k=rows[j].kind;break;}}
   if(!k)for(let j=i+1;j<rows.length;j++){if(rows[j].contrast||stop(rows[j]))break;if(solid(rows[j].kind)){k=rows[j].kind;break;}}
   if(k)rows[i].inherited=k;}
  for(const r of rows)if(r.inherited){r.kind=r.inherited;delete r.inherited;}
  return rows;
 },
 clauseKind(s){
  // «на окружной дороге», «окружающие сёла» — не окружение.
  s=this.ringed(s);const siege=/осад|окруж(?!н|ающ)|кольц|блокир|блокад/i.test(s);
  // «Удержать Изюм не удалось» admits a loss; it neither claims nor denies a capture by the speaker.
  if(/не\s+(?:удалось|удал(?:ся|ась|ись)|смогл\S*|сумел\S*)\s+(?:\S+\s+)?(?:удерж|отстоя|сохран|защит|оборон|отбить\s+атак)|(?:удерж|отстоя|сохран|защит)\S*\s+\S+(?:\s+\S+)?\s+не\s+(?:удалось|смогл|сумел)/i.test(s))return 'other';
  if(this.negated(s))return siege?'deny-encircled':'deny';
  if(this.intent(s))return 'intent';
  // «Взять Львов за неделю оказалось…»: an infinitive alone is not a report, unless «удалось взять».
  const inf=/(?<![\p{L}])(?:взять|захватить|освободить|окружить|занять|овладеть|отбить|блокировать|зачистить)(?![\p{L}])/giu;
  if(inf.test(s)&&!/(?:удалось|удал(?:ся|ась|ись)|смогл\S*|сумел\S*|получилось)\s+(?:\S+\s+){0,2}?(?:взять|захватить|освободить|окружить|занять|овладеть|отбить|блокировать|зачистить)(?![\p{L}])/iu.test(s)&&!this.claim(s.replace(inf,' ')))return 'intent';
  if(!this.claim(s))return /держ(?:ится|атся|ался|ались)|устоял|выстоял|не\s+сда[её]тся|сопротивля/i.test(s)?'deny':this.moving(s)?'other':'none';
  // 2.0 beta 9: «штурм и зачистка продолжаются» — the fight goes on, nothing is taken yet (scenario run #1, reward-01).
  if(/штурм|зачист/i.test(s)&&/продолжа|(?<![\p{L}])(?:ид[её]т|идут|вед[её]тся|ведутся)(?![\p{L}])/iu.test(s)&&!/взят|взял|взяв|захвач|захват(?:ил|ыва)|заня[лтв]|освобо|овлад|контрол|(?<![\p{L}])пал[аио]?(?![\p{L}])/iu.test(s))return 'other';
  return siege&&!/взят|взял|взяв|падени|капитул|захват|захвач|заня[лтв]|освобо|овлад|контрол/i.test(s)?'encircled':'captured';
 },
 claims(d){const out=[];for(const e of [...(d.events||[]),...(d.markers||[])]){const text=this.ringed((e.title||'')+' '+(e.text||''));if(!this.claim(text))continue;const by=Game.tag(e.tag)||(e.tags||[]).map(t=>Game.tag(t)).find(t=>Game.enemies(t).length)||G.player;
  const claimed=[e.title||'',...String(e.text||'').split(/(?<=[.!?])\s+|\n+/)].map(x=>this.ringed(x)).filter(x=>this.claim(x)&&!this.negated(x)).join(' ');if(!claimed)continue;
  for(const t of this.targets(claimed)){const key=Front.norm(t.name)+'_'+by;if(out.some(x=>x.key===key))continue;const need=/осад|окруж|кольц/i.test(text)&&!/взят|падени|капитул|захват|контрол/i.test(text)?'encircled':'captured';out.push({key,t,by,need,date:/^\d{4}-\d{2}-\d{2}$/.test(e.date||'')?e.date:null});}}return out.slice(0,20);},
 preview(d,end){
  const live=G,clone=JSON.parse(JSON.stringify(G)),wasPreview=Front._preview;Front._preview=true;
  try{G=clone;this.reset();
   if(typeof Strategy!=='undefined'){
    const orders=(G.drafts||[]).filter(a=>a.k!=='ev');Strategy.prepare(orders,G.date);
    const strikes=[...Intelligence.resolve(orders,G.date),...Strategy.opponentStrikes(d,G.date)];strikes.push(...Intelligence.resolveGeneral(orders,G.date,strikes,d));
    Strategy.strikes(strikes,G.date,{n:G.issues.length+1});
   }
   for(const w of d.war_start||[])if(Array.isArray(w.a)&&Array.isArray(w.b))G.wars.push({id:'preview',a:w.a.map(t=>Game.tag(t)).filter(Boolean),b:w.b.map(t=>Game.tag(t)).filter(Boolean),start:G.date,name:w.name||'preview'});
   const r=Front.applyTurn(d,end,[]),rejected=(r.rejected||[]).filter(x=>!x.internal);
   for(const claim of this.claims(d)){const present=(d.front||[]).some(o=>o&&Front.norm(o.place)===Front.norm(claim.t.name)&&Game.tag(o.by)===claim.by),st=this.status(claim.t,claim.by);if(!present&&st.status!==claim.need&&!(claim.need==='encircled'&&st.status==='captured'))rejected.push({place:claim.t.name,by:claim.by,reason:'заявлен результат без соответствующей операции front',missing:true});}
   return {rejected,caps:r.caps,brief:Front.brief()};
  }finally{G=live;this.reset();Front._preview=wasPreview;}
 },
 // 2.0: one main call per turn. The model decides (orders, plan, conditions)
 // and narrates in the same response; the engine checks physics afterwards.
 async proposal(jumpK,end,progress,opts={}){
  const {sys,p}=Game.turnPrompt(jumpK,end,opts);
  const localPlan=opts.stage==='plan'&&typeof LocalPrompt!=='undefined'&&typeof AI.cfg==='function'&&AI.cfg().prov==='ollama';
  const r=await AI.call('smart',{system:localPlan?LocalPrompt.plan(sys):sys,prompt:p,temp:.75,max:32768,think:'low',timeout:150000});
  if(!r||!r.data||typeof r.data!=='object'||Array.isArray(r.data))throw Error('ИИ не вернул объект хода');
  return {data:r.data,model:r.model,repair:null};
 },
 // ---- 2.0 beta 11: ход в два шага ----
 // Шаг 1 — решения штаба и мира (приказы, замысел, операции, удары, показатели).
 // Движок рассчитывает их на копии партии. Шаг 2 — выпуск: заголовок, события,
 // ответы по приказам и сообщения пишет ИИ, уже зная итоги. Затем движок
 // применяет те же решения к настоящей партии: результат тот же, что в расчёте.
 // The player can switch it off in the settings (one AI call less, a faster turn).
 get twoStep(){if(this._two==null){try{this._two=typeof KV!=='undefined'?JSON.parse(KV.getItem('rubezh_turn')||'{}').twoStep!==false:true;}catch(_){this._two=true;}}return this._two;},
 set twoStep(v){this._two=!!v;},
 setTwoStep(v){this._two=!!v;try{KV.setItem('rubezh_turn',JSON.stringify({twoStep:this._two}));}catch(_){}},
 // True while the engine applies a turn whose story was written after the dry run.
 informed:false,
 STORY:['headline','photo','results','events','messages','conferences','markers','remove_markers','memory','assignment_reports','intelligence','rewrites','advisor_report','ledger'],
 // The story fields of a decision answer: taken out before the engine runs.
 split(d){const out={};for(const k of this.STORY)if(d&&k in d){if(d[k]!=null)out[k]=d[k];delete d[k];}return out;},
 // Module caches are keyed by date, turn or save identity. The dry run and the
 // real run both start cold, so the engine gives the same result twice.
 flush(){Front._g=null;Combat.invalidate();
  if(typeof EnemyAI!=='undefined')EnemyAI._memo={};
  if(typeof Tempo!=='undefined'){Tempo._rate=null;Tempo._slow=null;Tempo._wide=null;}
  if(typeof Formations!=='undefined'){Formations._cache=null;Formations._marks=null;}
  if(typeof Zone!=='undefined')Zone._cache=null;
  this._memo=null;Front.ensure();},
 capKey(iss){return (iss?.front||[]).map(c=>[c.n,c.by,c.state||'',c.type||''].join('|')).sort().join(';')+'#'+(iss?.strikes||[]).map(s=>[s.n,s.place||s.name||'',s.success?1:0,s.error?1:0].join('|')).sort().join(';');},
 // The engine runs the decisions on a copy of the save: the facts of the
 // period for the story, then the save is back as it was.
 dryRun(d,jumpK,stop){
  const live=G,wasPreview=Front._preview,pending=this._pending,t0=Date.now();
  try{G=JSON.parse(JSON.stringify(live));Front._preview=true;this._pending=[];this.flush();
   const iss=Game.apply(JSON.parse(JSON.stringify(d)),jumpK,stop,G.drafts.slice());this.flushNotes(iss);
   const sheet=typeof Narrator!=='undefined'&&Narrator.sheet?Narrator.sheet(iss):'';
   const infra=typeof Infra!=='undefined'?(()=>{try{const foe=Game.enemies(G.player)[0];return Infra.brief(G.player)+(foe?'\nПротивник — '+Infra.brief(foe):'');}catch(_){return '';}})():'';
   return {from:iss.from,to:iss.to,sheet,infra,plan:iss.plan||[],caps:this.capKey(iss),cards:iss.sheetCards||[],ms:Date.now()-t0};
  }finally{G=live;Front._preview=wasPreview;this._pending=pending;this.flush();}
 },
 // Step 2: the story of the computed period. A failed call keeps the turn
 // only when the decision answer carried a story of its own.
 async story(jumpK,d,dry,fallback){
  const {sys,p}=Game.storyPrompt(jumpK,d,dry);
  try{const r=await AI.call('smart',{system:sys,prompt:p,temp:.75,max:32768,think:'low',timeout:150000});
   if(r&&r.data&&typeof r.data==='object'&&!Array.isArray(r.data)){const data={};for(const k of this.STORY)if(r.data[k]!=null)data[k]=r.data[k];
    // An empty story keeps the story of the decision answer, if it had one.
    if(!data.headline&&!data.results?.length&&!data.events?.length&&fallback&&Object.keys(fallback).length)return {data:fallback,model:null,fallback:true};
    return {data,model:r.model};}
   throw Error('ИИ не вернул выпуск хода');}
  catch(e){if(fallback&&Object.keys(fallback).length){console.warn('story',e);return {data:fallback,model:null,fallback:true};}throw e;}
 },
 // 2.0 beta 11: every text the engine had to correct goes to the editor, and
 // whatever the editor could not fix loses the label: the player reads no
 // «Поправка движка», the reason stays in the journal.
 sentences(s){return String(s||'').split(/(?<=[.!?…])\s+|\n+/).filter(x=>x.trim());},
 toEditor(iss){
  const list=iss.contradictions||(iss.contradictions=[]),label=/\s*Поправка движка:\s*/;
  for(const r of iss.results||[]){const text=String(r.text||'');if(!label.test(text)||list.some(x=>x.id==='r'+r.n))continue;
   const [body,...why]=text.split(label),original=String(r.reportedText||body).trim(),cut=this.sentences(original).filter(s=>!body.includes(s.trim()));
   // 2.0 beta 21: nothing of the story was refuted — the engine's remark is dropped, no editor needed.
   if(!cut.length&&body.trim())continue;
   list.push({id:'r'+r.n,original:{text:original},why:why.join(' ').trim(),claims:cut.slice(0,6)});}
  return list.length;
 },
 unlabel(iss,quiet){
  // 2.0 beta 21: in a story written from the computed facts the engine's
  // reason stays in the journal; the card keeps the AI's words only.
  const fix=s=>{const parts=String(s||'').split(/\s*Поправка движка:\s*/);if(parts.length<2)return s;
   const body=parts[0].trim(),why=parts.slice(1).join(' ').replace(/\s+/g,' ').trim();if(quiet&&body)return body;return [body,why?why.charAt(0).toUpperCase()+why.slice(1):''].filter(Boolean).join(' ');};
  for(const r of iss.results||[])if(r.text&&/Поправка движка:/.test(r.text))r.text=fix(r.text);
  for(const e of iss.events||[])if(e.text&&/Поправка движка:/.test(e.text))e.text=fix(e.text);
 },
 // ---- Журнал поправок движка: где физика урезала или поправила ИИ ----
 note(iss,e){
  if(!e)return null;
  const row={kind:e.kind||'order',what:String(e.what||'').slice(0,160),asked:String(e.asked??'').slice(0,300),applied:String(e.applied??'').slice(0,300),reason:String(e.reason||'').slice(0,400)};
  if(e.n)row.n=e.n;
  if(!iss){(this._pending||(this._pending=[])).push(row);return row;}
  const list=iss.journal||(iss.journal=[]);
  if(list.some(x=>x.kind===row.kind&&x.what===row.what&&x.reason===row.reason))return null;
  list.push(row);
  G.journal=G.journal||[];G.journal.push({...row,issue:iss.n,date:iss.to});if(G.journal.length>300)G.journal.splice(0,G.journal.length-300);
  return row;
 },
 flushNotes(iss){const rows=this._pending||[];this._pending=[];for(const r of rows)this.note(iss,r);},
 // Prompt numbering: new orders, then deferred orders waiting for a condition.
 numbering(req){
  const list=(G.drafts||[]).filter(a=>a.k!=='ev');list.forEach((a,i)=>{a.promptN=i+1;});
  const rows=list.map((a,i)=>({n:i+1,source:a.t})),seen=new Set();
  for(const r of req?.requests||[]){if(!r.assignmentId||seen.has(r.assignmentId)||list.some(a=>a.resumedAssignment===r.assignmentId))continue;seen.add(r.assignmentId);rows.push({n:rows.length+1,assignmentId:r.assignmentId,source:r.c.source});}
  return rows;
 },
 // References in the answer use prompt numbers; the engine counts expanded
 // compound parts and resumed deferred orders. Map every reference once.
 renumber(d,numbering){
  const orders=(G.drafts||[]).filter(a=>a.k!=='ev'),map=new Map();
  orders.forEach((a,i)=>{const n=a.promptN||numbering.find(x=>x.assignmentId&&x.assignmentId===a.resumedAssignment)?.n;if(!n)return;if(!map.has(n))map.set(n,[]);map.get(n).push({n:i+1,part:a.parentOrder?.part||0,kind:Intent.contract(a)?.kind||null});});
  const pick=(n,part,kinds)=>{const rows=map.get(+n);if(!rows)return null;if(part){const x=rows.find(r=>r.part===+part);if(x)return x.n;}if(kinds){const x=rows.find(r=>kinds.includes(r.kind));if(x)return x.n;}return rows[0].n;};
  const remap=(list,field,kinds,results=false)=>{if(!Array.isArray(list))return list;const out=[],used=new Set();for(const x of list){if(!x||typeof x!=='object'||x[field]==null||x[field]===''){out.push(x);continue;}
    let n=pick(x[field],x.part,kinds);
    // One result per part: a second result for the same compound order goes to the next free part.
    if(results){const rows=map.get(+x[field])||[];if(n!=null&&used.has(n)&&!x.part){const free=rows.find(r=>!used.has(r.n));if(free)n=free.n;}if(n!=null)used.add(n);}
    // 2.0 beta 9: a free deferred initiative released this turn has no order row;
    // its assignment report tells the result (scenario run #1, news-01).
    if(n==null){const c=numbering.find(q=>q.n===+x[field]),record=c?.assignmentId&&(G.assignments||[]).find(r=>r.id===c.assignmentId);
     if(c&&results&&!(record&&(Intent.ready(record.authorization)||Intent.started(record))))this.note(null,{kind:'order',what:c.source,asked:String(x.text||'').slice(0,200),applied:'не исполнялся',reason:'условие приказа не подтверждено фактами — исполнение отложено'});continue;}
    out.push({...x,[field]:n});}return out;};
  d.results=remap(d.results,'n',null,true);
  d.strike_targets=remap(d.strike_targets,'n',['strike']);
  d.site_projects=remap(d.site_projects,'n',['industry','recovery','initiative']);
  d.project_plans=remap(d.project_plans,'n',['initiative']);
  d.assignment_reports=remap(d.assignment_reports,'n',['initiative']);
  d.processes=remap(d.processes,'order_n',['ground','industry','recovery','welfare','tax','technology','adaptation','training','logistics','military_production']);
  for(const a of orders)delete a.promptN;
 },
 // Words for aligning model rows with orders: lower case, no stop words.
 // Stems compare by a common prefix («налоги» ~ «налогов», «Харькову» ~ «Харьков»).
 alignWords(s){
  const stop=this._alignStop||(this._alignStop=new Set('и в во на по с со к ко о об от до из за для при над под про без или либо а но же ли не ни что как если когда пока затем потом после чтобы это этот эта эти тот та те все всех всем всё весь его ее её их наш наши нашу нашим наших свой свои своих мы нам нас вы он она они быть был была были будет который которая которые также уже ещё еще так там тут где куда через между перед около более менее очень только один одна одно два три раз приказ приказа поручение'.split(' ')));
  return [...new Set((String(s||'').toLowerCase().replace(/ё/g,'е').match(/[\p{L}\d]+/gu)||[]).filter(w=>w.length>=3&&!stop.has(w)))];
 },
 stemEq(a,b){if(a===b)return true;const m=Math.min(a.length,b.length);if(m<4)return false;const need=m===4?3:m===5?4:5;return a.slice(0,need)===b.slice(0,need);},
 alignScore(words,order){if(!words.length||!order.length)return 0;let hit=0;for(const w of words)if(order.some(o=>this.stemEq(w,o)))hit++;return hit/words.length;},
 rowText(r){if(!r||typeof r!=='object')return '';const list=v=>Array.isArray(v)?v:[];
  return [r.text,r.goal,r.source,...list(r.targets),r.from,...list(r.anchors),...list(r.conditions),...list(r.actions).flatMap(x=>[x?.text,x?.goal])].filter(x=>typeof x==='string').join(' ');},
 // The model sometimes gives one compound order several decision rows with
 // consecutive numbers, and every later order then inherits a neighbour's
 // decision and result. Rows are re-aligned to the orders by wording
 // (monotonic, the model's own numbering preferred); rows of one order become
 // its parts. Results, strikes, projects and reviews that cite the shifted
 // numbers move with the same map. Returns the map or null.
 realign(d,listed,numbering){
  const rows=Array.isArray(d?.decisions)?d.decisions:Array.isArray(d?.orders)?d.orders:null,N=listed.length;
  if(!rows||!rows.length||!N)return null;
  const items=rows.map((r,i)=>({r,i,n0:r&&Number.isInteger(+r.n)?+r.n:NaN})).filter(x=>x.r&&typeof x.r==='object');
  const orderWords=listed.map(a=>this.alignWords(a.t)),blocked=listed.map(a=>!!(a.k==='ev'||a.projectCommand||typeof Intent!=='undefined'&&Intent.contract(a)));
  const words=items.map(x=>this.alignWords(this.rowText(x.r))),sim=(j,k)=>this.alignScore(words[j],orderWords[k]);
  const count=new Map();for(const x of items)if(Number.isFinite(x.n0))count.set(x.n0,(count.get(x.n0)||0)+1);
  const structural=items.some(x=>!Number.isFinite(x.n0)||x.n0<1||x.n0>N||count.get(x.n0)>1);
  // A row for a deferred order (numbered after the new ones) stays where it is.
  const deferred=new Set(items.map((x,j)=>{const c=(numbering||[]).find(q=>q.assignmentId&&q.n===x.n0);if(!c)return -1;const w=this.alignScore(words[j],this.alignWords(c.source));return listed.every((a,k)=>sim(j,k)<=w)?j:-1;}).filter(j=>j>=0));
  // Monotonic alignment over (row, last order used); a row may be skipped.
  const PRIOR=.2,COVER=.1,SHARE=.1,SKIP=.05,BLOCK=.5,m=items.length,NEG=-1e9,S=N+1;
  const gain=(j,k)=>sim(j,k)+(k===items[j].n0-1?PRIOR:0)-(blocked[k]?BLOCK:0);
  let V=new Array(S).fill(NEG);V[0]=0;const back=[];
  for(let j=0;j<m;j++){
   const W=new Array(S).fill(NEG),B=new Array(S).fill(null);
   for(let s=0;s<S;s++){if(V[s]<=NEG/2)continue;
    if(V[s]+SKIP>W[s]){W[s]=V[s]+SKIP;B[s]={s,a:-1};}
    const last=s-1;if(deferred.has(j))continue;
    for(let k=Math.max(0,last);k<N;k++){const v=V[s]+gain(j,k)+(k===last?-SHARE:COVER);if(v>W[k+1]){W[k+1]=v;B[k+1]={s,a:k};}}
   }
   back.push(B);V=W;
  }
  let st=0;for(let q=1;q<S;q++)if(V[q]>V[st])st=q;
  const assign=new Array(m).fill(-1);
  for(let j=m-1;j>=0;j--){const b=back[j][st];assign[j]=b.a;st=b.s;}
  const identity=items.map(x=>Number.isFinite(x.n0)&&x.n0>=1&&x.n0<=N?x.n0-1:-1);
  const shared=assign.some((a,j)=>a>=0&&assign.indexOf(a)!==j);
  if(assign.every((a,j)=>a===identity[j])&&!shared&&!items.some(x=>!Number.isFinite(x.n0)))return null;
  if(!structural){
   // A consistent numbering moves only on clear evidence.
   const changed=items.map((x,j)=>j).filter(j=>assign[j]!==identity[j]);
   if(changed.some(j=>assign[j]<0||sim(j,assign[j])<.5||sim(j,assign[j])-(identity[j]>=0?sim(j,identity[j]):0)<.3))return null;
  }
  // Rows of one order: one row stays; several execute rows become parts.
  const groups=new Map();items.forEach((x,j)=>{if(assign[j]<0)return;if(!groups.has(assign[j]))groups.set(assign[j],[]);groups.get(assign[j]).push(j);});
  const target=new Map(),out=[],split=[];
  for(const [k0,js] of [...groups.entries()].sort((a,b)=>a[0]-b[0])){
   const seen=new Set(),uniq=js.filter(j=>{const key=String(items[j].r.kind||'')+'|'+this.rowText(items[j].r).toLowerCase().trim();if(seen.has(key))return false;seen.add(key);return true;});
   const parts=uniq.length>1&&uniq.length<=8&&uniq.every(j=>items[j].r.mode==='execute'&&!(Array.isArray(items[j].r.actions)&&items[j].r.actions.length));
   if(parts){
    const texts=new Set(),actions=uniq.map((j,p)=>{const {n,part,...rest}=items[j].r;let text=String(rest.text||rest.goal||'').trim()||`${listed[k0].t} (часть ${p+1})`;if(texts.has(text))text+=` (часть ${p+1})`;texts.add(text);return {...rest,text:text.slice(0,600)};});
    out.push({n:k0+1,mode:'execute',kind:'initiative',goal:String(listed[k0].t).slice(0,1200),actors:[...new Set(uniq.flatMap(j=>Array.isArray(items[j].r.actors)?items[j].r.actors:[]))],conditions:[],prerequisites:[],next:uniq.map(j=>items[j].r.next).filter(x=>typeof x==='string'&&x.trim()).join(' ').slice(0,600),operation:'start',actions,realigned:true});
    for(const j of js){const p=uniq.indexOf(j);this.alignMark(target,items[j].n0,{n:k0+1,part:p>=0?p+1:uniq.findIndex(u=>this.rowText(items[u].r)===this.rowText(items[j].r))+1||1});}
    split.push({k:k0,count:uniq.length});
   }else{
    const keep=uniq.slice().sort((a,b)=>sim(b,k0)-sim(a,k0))[0];
    out.push({...items[keep].r,n:k0+1});
    for(const j of js)this.alignMark(target,items[j].n0,{n:k0+1,part:0});
   }
  }
  if(Array.isArray(d.decisions))d.decisions=out;else d.orders=out;
  // References in the model's other fields follow the rows they were written for.
  const resultWords=new Map();
  const move=(list,field,text)=>{if(!Array.isArray(list))return;for(const x of list){if(!x||typeof x!=='object'||x[field]==null||x[field]==='')continue;const n0=+x[field],opts=target.get(n0);if(!opts||!opts.length)continue;
    let pick=opts[0];
    if(text&&typeof x.text==='string'&&x.text.trim()){const w=this.alignWords(x.text);
     if(opts.length>1)pick=opts.slice().sort((a,b)=>this.alignScore(w,orderWords[b.n-1])-this.alignScore(w,orderWords[a.n-1]))[0];
     // The model numbered this text right after all: it reads as its own order.
     if(pick.n!==n0&&n0>=1&&n0<=N&&this.alignScore(w,orderWords[n0-1])>=this.alignScore(w,orderWords[pick.n-1])+.2)continue;}
    x[field]=pick.n;if(pick.part)x.part=pick.part;}};
  move(d.results,'n',true);move(d.strike_targets,'n');move(d.site_projects,'n');move(d.project_plans,'n');move(d.assignment_reports,'n',true);move(d.processes,'order_n');
  if(Array.isArray(d.condition_reviews))move(d.condition_reviews.filter(x=>x&&x.id==null),'n');
  for(const s of split)this.note(null,{kind:'order',what:String(listed[s.k].t).slice(0,160),asked:`${s.count} отдельных строк разбора`,applied:'один составной приказ',reason:'ИИ разбил приказ на несколько номеров — номера решений и итогов выровнены по тексту приказов'});
  if(!split.length)this.note(null,{kind:'order',what:'нумерация приказов',asked:'номера решений ИИ',applied:'номера по тексту приказов',reason:'ИИ сдвинул номера приказов — решения и итоги сопоставлены с приказами по их тексту'});
  return target;
 },
 alignMark(map,n0,t){if(!Number.isFinite(n0))return;if(!map.has(n0))map.set(n0,[]);const list=map.get(n0);if(!list.some(x=>x.n===t.n&&x.part===t.part))list.push(t);},
 // Who makes a territorial claim in this sentence.
 actor(s,fallback){const found=this.doers(s);
  if(found.length===1)return found[0];
  if(found.length>1){const side=Front.side(found[0]);if(found.every(t=>side.has(t)))return fallback&&side.has(fallback)?fallback:found[0];}
  return fallback||G.player;},
 // Who does the act in a phrase: a force named before a verb of seizing or
 // holding («ВСУ отбили», «российские войска заняли»), the holder («под
 // контролем ВСУ») or the agent («освобождён украинскими войсками»). A force
 // named as an object («бреши в обороне ВСУ», «засады ВСУ») is not the doer.
 doers(s){s=String(s||'');const out=[];
  const V='(?:освобо|отбил|отбит|верну|взял|взяв|взят|заня|захват|захвач|контролир|удерж|отвоев|выбил|вош[её]?л|овлад|установил|зачист|очистил|прорвал|окружил|окружен|окружён|блокир|форсир|продвинул|вытесн|отбросил|закрепил|штурму|наступа|вышл|выш[её]л|подош|отош|отступ|оставил|держ)';
  const M={UKR:['ВСУ','ЗСУ','ВС\\s+Украины','Вооруж[её]нн\\S*\\s+сил\\S*\\s+Украины','украинск\\S*\\s+(?:войск|сил|подразделен|част|арм|бригад|гарнизон|защитник|военн|десант|морпех|артиллер|отряд|батальон|групп|колонн|теробор)\\S*','защитник\\S*','Украина'],
   RUS:['ВС\\s*РФ','ВС\\s+России','Вооруж[её]нн\\S*\\s+сил\\S*\\s+(?:РФ|России)','российск\\S*\\s+(?:войск|сил|подразделен|част|арм|бригад|гарнизон|военн|десант|морпех|артиллер|отряд|батальон|групп|колонн|ВКС|ВВС|флот|авиац)\\S*','Россия'],
   DPR:['(?<!(?:в|во|из|на|по|для|о|об|от|к|территори\\S*|республик\\S*)\\s)ДНР'],LPR:['(?<!(?:в|во|из|на|по|для|о|об|от|к|территори\\S*|республик\\S*)\\s)ЛНР']};
  const AG={UKR:'(?:ВСУ|ЗСУ|украинскими\\s+\\S+)',RUS:'(?:ВС\\s*РФ|российскими\\s+\\S+)',DPR:'(?:силами\\s+ДНР|подразделениями\\s+ДНР)',LPR:'(?:силами\\s+ЛНР|подразделениями\\s+ЛНР)'};
  for(const [tag,list] of Object.entries(M)){
   if((tag==='DPR'||tag==='LPR')&&!G.C?.[tag])continue;
   const m='(?:'+list.join('|')+')';
   const doer=new RegExp('(?<![\\p{L}])'+m+'(?![\\p{L}])(?:\\s+[^\\s.,;:!?]+){0,3}?\\s+'+V,'iu');
   const holder=new RegExp('(?:под\\s+контролем|в\\s+руках|оста[её]тся\\s+за)\\s+'+m,'iu');
   const agent=new RegExp(V+'\\S*(?:\\s+[^\\s.,;:!?]+){0,2}?\\s+(?:силами\\s+|войсками\\s+|подразделениями\\s+)?'+AG[tag]+'(?![\\p{L}])','iu');
   if(doer.test(s)||holder.test(s)||agent.test(s))out.push(tag);
  }
  // 2.0 beta 17 (run #9, stop-01): «противник предпринял контратаки, заняв…
  // Дергачи» — the enemy of the paper's side, not its own troops; «наши
  // войска» are its own. Named forces of the clause come first.
  if(!out.length&&G.player){const foe=Game.enemies(G.player)[0],tail='(?![\\p{L}])(?:\\s+[^\\s.,;:!?]+){0,3}?\\s+';
   if(foe&&new RegExp('(?<![\\p{L}])(?:противник|неприятель|враг)'+tail+'(?:'+V+'|предпринял|контрат|атак)','iu').test(s))out.push(foe);
   else{const ours='наш(?:и|ими|их)\\s+(?:войск|сил|подразделен|част|бригад|отряд|штурмов|десант|бойц)';
    if(new RegExp('(?<![\\p{L}])'+ours+'\\S*'+tail+V,'iu').test(s)||new RegExp(V+'\\S*(?:\\s+[^\\s.,;:!?]+){0,2}?\\s+'+ours,'iu').test(s))out.push(G.player);}}
  return out;
 },
 // A force at the head of the sentence is its subject («Российские войска, наступая с севера, взяли…»).
 subjectAt(s){s=String(s||'');
  if(/^\s*(?:[\p{L}-]+\s+){0,2}?(?:ВСУ|ЗСУ|ВС\s+Украины|украинск\S*\s+(?:войск|сил|подразделен|част|арм|бригад|гарнизон|защитник|военн|десант))/iu.test(s))return 'UKR';
  if(/^\s*(?:[\p{L}-]+\s+){0,2}?(?:ВС\s*РФ|российск\S*\s+(?:войск|сил|подразделен|част|арм|бригад|гарнизон|военн|десант|колонн))/iu.test(s))return 'RUS';
  if(G.C?.DPR&&/^\s*(?:[\p{L}-]+\s+){0,2}?ДНР/u.test(s))return 'DPR';
  if(G.C?.LPR&&/^\s*(?:[\p{L}-]+\s+){0,2}?ЛНР/u.test(s))return 'LPR';
  return null;},
 // A claimed capture is an attempt, not a lie: the engine tries it as an
 // operation and the map decides. Plan targets without operations too.
 claimsToOps(d){
  if(!Array.isArray(d.front))d.front=[];const added=[],from=G.date;
  const has=(t,by)=>d.front.some(o=>o&&Game.tag(o.by)===by&&Front.norm(String(o.place||''))===Front.norm(t.name));
  const add=(t,by,type,date,why)=>{
   if(!by||!Game.enemies(by).length||has(t,by))return;
   const st=this.status(t,by).status;if(st==='captured'||type==='encircle'&&st==='encircled')return;
   const owner=typeof Operations!=='undefined'?Operations.owner(t):G.front?.tags?.[Front.own[Combat.anchor(t)]];if(!owner||!Game.enemies(by).includes(owner))return;
   d.front.push({place:t.name,by,type,from:null,...(date&&date>from?{date}:{}),operation:'routine',engineAdded:why});added.push({place:t.name,by,why});
  };
  for(const c of this.claims(d))add(c.t,c.by,c.need==='encircled'?'encircle':'capture',c.date,'claim');
  for(const x of Array.isArray(d.plan)?d.plan.slice(0,8):[]){const by=Game.tag(x?.by),t=by&&x?.target?Front.find(String(x.target)):null;if(t)add(t,by,'capture',null,'plan');}
  // 2.0 beta 5: a landing is the host's call, but a result that tells of a
  // landing the order authorised needs its landing operation on the map (corpus #4, conditional-05).
  const orders=(G.drafts||[]).filter(a=>a.k!=='ev');
  for(const r of Array.isArray(d.results)?d.results:[]){const a=orders[+r?.n-1],c=a&&typeof Intent!=='undefined'?Intent.contract(a):null;
   if(!a||!c||!Intent.ready(c)||c.kind!=='ground'||!/десант|высад/i.test(a.t))continue;
   const told=String(r.text||'').split(/(?<=[.!?])\s+|\n+/).find(x=>/высадил|высадились|высажен|высадк\S*\s+(?:прошла|состоялась|удалась|завершена|началась)|десант\S*\s+(?:\S+\s+)?(?:закрепил|захватил|занял|высадил|удерживает|вышел|вступил)|закрепил\S*\s+на\s+плацдарм|плацдарм\S*\s+(?:создан|захвачен|занят)/i.test(x)&&!this.negated(x)&&!/сорван|не\s+удал|отмен|отлож|не\s+состоял/i.test(x));
   if(!told)continue;const t=[...(c.plan?.targets||[]),...this.targets(told).map(q=>q.name)].map(n=>Front.find(n)).find(Boolean);
   if(!t||d.front.some(o=>o&&Front.norm(String(o.place||''))===Front.norm(t.name)&&/land|десант/i.test(String(o.type||''))))continue;
   const owner=typeof Operations!=='undefined'?Operations.owner(t):null;if(!owner||!Game.enemies(G.player).includes(owner))continue;
   d.front.push({place:t.name,by:G.player,type:'landing',from:null,operation:'routine',engineAdded:'landing'});added.push({place:t.name,by:G.player,why:'landing'});}
  return added;
 },
 // Source towns the map does not know or the side does not hold: the engine
 // picks the nearest supplied sector instead of dropping the operation.
 fixSources(d){
  for(const o of Array.isArray(d.front)?d.front:[]){
   if(!o||!o.from)continue;const by=Game.tag(o.by),fs=String(o.from).trim().replace(/^(от|из|со?)\s+/i,'');if(!by||!fs){o.from=null;continue;}
   if(Game.tag(fs)||/^(беларус|белорус|росси|украин|крым)/i.test(fs)||Front.F.regs.includes(fs)||/област|обл\.?$|край|республик/i.test(fs))continue;
   // 2.0 beta 14 (scenario run #6, control-01): «Взять Херсон» из Армянска came
   // with the coordinates of Херсон; the name alone is the town the side holds.
   let fp=Front.find(fs,null,o.from_lat,o.from_lon);const t=Front.find(o.place,o.region,o.lat,o.lon),named=Front.find(fs);
   if(named&&fp&&named!==fp&&typeof Operations!=='undefined'&&Front.side(by).has(Operations.owner(named))&&!Front.side(by).has(Operations.owner(fp))){fp=named;o.from_lat=named.lat;o.from_lon=named.lon;}
   const bad=!fp?'исходный пункт не найден на карте':typeof Operations!=='undefined'&&!Front.side(by).has(Operations.owner(fp))?'исходный пункт не у наступающей стороны':t&&Front.km([fp.lon,fp.lat],[t.lon,t.lat])>260?'исходный пункт на другом участке фронта':null;
   // «Взять Херсон, затем из Херсона — на Николаев»: the source is taken earlier
   // in the same period. It is checked again when the operation runs.
   if(bad==='исходный пункт не у наступающей стороны'&&(d.front||[]).some(x=>x&&x!==o&&Game.tag(x.by)&&Front.side(by).has(Game.tag(x.by))&&Front.norm(String(x.place||''))===Front.norm(fp.name)&&(!o.date||!x.date||String(x.date)<=String(o.date)))){o.fromChain=true;continue;}
   if(bad){this.note(null,{kind:'front',what:o.place,asked:'удар из «'+o.from+'»',applied:'удар с ближайшего снабжаемого участка',reason:bad});o.from=null;}
  }
 },
 ledger(){const f=G.front,cache={},seen=new Map();for(const o of f.objectives||[]){const s=Combat.state(o,o.by,cache);if(!s)continue;seen.set(Front.norm(o.name)+'|'+o.by,this.ledgerLine(o.name,s));}return 'БОЕВОЙ РЕЕСТР (единственный источник территориальных фактов, не заменять газетной хроникой; «в окружении» — не взят):\n'+[...seen.values()].slice(-55).join('\n');},
 // 2.0 beta 24: human words instead of «владелец UKR; состояние относительно UKR: captured».
 ledgerLine(name,s){const cn=t=>typeof Game!=='undefined'&&Game.cn?Game.cn(t):t,d=cn(s.defender);
  return s.status==='captured'?`${name}: под контролем — ${d}`:s.status==='encircled'?`${name}: держит ${d}; город в окружении, но не взят`:s.status==='assault'?`${name}: держит ${d}; идут бои за город`:`${name}: держит ${d}; боёв за город нет${s.supplied===false?', снабжение отрезано':''}`;},
 // What the model got wrong last time, so it does not repeat the same claim.
 text(s,by,date,issue){return WarReport.text(s,by,date,issue);},
 sideKey(tag){const side=Front.side(tag);return side.has('RUS')?'RUS':side.has('UKR')?'UKR':tag;},
 memory(raw){const text=String(raw||'').split('БОЕВОЙ РЕЕСТР')[0].split(/(?<=[.!?])\s+|\n+/).filter(s=>!this.military(s)&&!this.claim(s)).join(' ').trim().slice(-1500);return text+'\n'+this.ledger();},
 // Направление фронта по координатам пункта (для сводки «Юг: …»).
 sector(t){
  const lon=+t?.lon,lat=+t?.lat;if(!Number.isFinite(lon)||!Number.isFinite(lat))return 'Другие участки';
  if(lat<47.95&&lon<38.2)return 'Юг';
  if(lat>=49.4&&lon>=35.6)return 'Харьковское направление';
  if(lon>=36.8)return 'Донбасс';
  if(lat>=50.2)return 'Север';
  return lon<29?'Запад':'Центр';
 },
 // Сводка одним абзацем: по предложению на направление, а не «X: … установили
 // контроль над городом» для каждого пункта подряд.
 summaryText(notes){
  const gen={RUS:'российских войск',UKR:'украинских войск',DPR:'подразделений ДНР',LPR:'подразделений ЛНР'},groups=new Map();
  for(const n of notes){const t=Front.find(n.name)||{},status=/^Окружение/.test(n.title)?'encircled':'captured',key=this.sector(t)+'|'+n.tags[0]+'|'+status;
   if(!groups.has(key))groups.set(key,{sector:this.sector(t),by:n.tags[0],status,names:[],pop:0});const g=groups.get(key);g.names.push({name:n.name,pop:n.pop||0});g.pop=Math.max(g.pop,n.pop||0);}
  const list=a=>a.length===1?a[0]:a.slice(0,-1).join(', ')+' и '+a.at(-1);
  // One sentence per direction: several sides or states share it («Юг» once).
  const sectors=new Map();for(const g of [...groups.values()].sort((a,b)=>b.pop-a.pop)){if(!sectors.has(g.sector))sectors.set(g.sector,[]);sectors.get(g.sector).push(g);}
  // 2.0 beta 20: a town the enemy took reads as the player's loss, not as «украинские войска установили контроль».
  const mine=typeof G!=='undefined'&&G.player?Front.side(G.player):new Set();
  return [...sectors].map(([sector,gs])=>sector+': '+gs.map(g=>{const names=list(g.names.sort((a,b)=>b.pop-a.pop).map(x=>x.name)),who=gen[g.by]||('войск государства «'+Game.cn(g.by)+'»');
   if(mine.size&&!mine.has(g.by))return (g.status==='encircled'?'противник окружил ':'оставлены ')+names+(g.status==='encircled'?'':' — теперь под контролем '+who);
   return (g.status==='encircled'?'в окружении ':'под контролем ')+who+' — '+names;}).join('; ')+'.').join(' ');
 },
 corrections(){
  const out=[];
  for(const is of (G.issues||[]).slice(-3)){
   for(const f of [...(is.frontRejected||[]),...(is.simulationRejected||[])])out.push(`${f.place}: ${f.error||f.reason||'отклонено'}`);
   for(const j of (is.journal||[]))out.push(`${j.what}: ${j.reason}${j.applied?' → '+j.applied:''}`);
  }
  return [...new Set(out)].slice(-16);
 },
 // 2.0 beta 13 (reward-01, run #5): «Переброшенные из-под Мелитополя части
 // успешно овладели посёлком Весёлое, городами Энергодар и Днепрорудное»: the
 // checker read «Мелитополя» as a claim to take the town again and cut the whole
 // sentence, the player saw only its tail. A town named as the starting point of
 // a move (из-под, от, со стороны, с направления, из района, с рубежа, с позиций;
 // «из» unless the clause tells of driving the enemy out) is not claimed there.
 ORIGIN:/(?<![\p{L}-])(?:[Ии]з-под|[Оо]т|[Сс]о\s+стороны|[Сс]\s+направлени[яе]|[Ии]з\s+района|[Ии]з\s+окрестностей|[Сс]\s+рубеж(?:а|ей)|[Сс]\s+позици(?:й|и)(?:\s+(?:у|под|в\s+районе))?)\s+(?:(?:города|г\.|посёлка|поселка|села|пгт)\s+)?\p{Lu}\p{Ll}[\p{L}-]*(?:\s+\p{Lu}\p{Ll}[\p{L}-]*)?/gu,
 unorigin(text){let s=String(text||'').replace(this.ORIGIN,' ');
  if(!/выбил|выбит|вытесн|изгна|выдавил|выгнал|выгон|очистил/i.test(s))s=s.replace(/(?<![\p{L}-])[Ии]з\s+(?:(?:города|посёлка|поселка|села)\s+)?\p{Lu}\p{Ll}[\p{L}-]*(?:\s+\p{Lu}\p{Ll}[\p{L}-]*)?/gu,' ');
  return s;},
 // 2.0 beta 17: a town that places or holds the towns of a sentence is not
 // claimed with them: «освобождены Славяносербск и Сартана под Мариуполем»,
 // «Сартана в предместьях Мариуполя», «на донецком и луганском направлениях
 // освобождены Волноваха…», «Под контроль Донецка перешли Волноваха…» (run #9:
 // the claim on Мариуполь, Донецк cut true captures out of the news).
 NEAR:/(?<![\p{L}-])(?:[Пп]од|[Бб]лиз|[Вв]озле|[Оо]коло|[Вв]близи|[Нн]еподал[её]ку\s+от|[Вв]\s+(?:район[еа]|предместь(?:ях|е|и)|пригород(?:ах|е)|окрестност(?:ях|и))|[Нн]а\s+(?:окраин(?:ах|е)|подступах\s+к|подходах\s+к))\s+(?:(?:города|г\.|посёлка|поселка|села|пгт)\s+)?(\p{Lu}\p{Ll}[\p{L}-]*)(?:\s+(\p{Lu}\p{Ll}[\p{L}-]*))?/gu,
 SECTOR:/(?<![\p{L}])\p{L}+(?:ск|цк)(?:ом|ой|ая|ую|ого|ому|их|ие|ий|ое|ых|ими|им|ым)(?:\s*(?:,|и)\s*\p{L}+(?:ск|цк)(?:ом|ой|ая|ую|ого|ому|их|ие|ий|ое|ых|ими|им|ым))*\s+(?:направлени|операци|наступательн|оборонительн|участк|район|фронт|фланг|групп)\p{L}*/gu,
 HOLDER:/(?<![\p{L}])[Пп]од\s+контрол(?:ь|ем)\s+(\p{Lu}\p{Ll}[\p{L}-]*)/gu,
 unnear(text){let s=String(text||'');
  s=s.replace(this.NEAR,(m,w1,w2)=>!w2||this.targets(w1+' '+w2).some(t=>/\s/.test(t.name))?' ':' '+w2);
  s=s.replace(this.SECTOR,' ');
  if(/переш(?:л|[её]л)|переход|отош(?:л|[её]л)/.test(s))s=s.replace(this.HOLDER,' ');
  return s;},
 // Territorial claims in a text, each checked against the map at the end of
 // the period. ok:false marks a claim the map does not confirm.
 claimsIn(text,fallback,iss){
  const out=[];text=String(text||'');const denial=s=>!!iss&&(this.negated(s)||/держ(?:ится|атся)|устоял|выстоял/i.test(s));
  if(!this.claim(text)&&!denial(text))return out;
  for(const sentence of text.split(/(?<=[.!?])\s+|\n+/)){
   if(!this.claim(sentence)&&!denial(sentence))continue;if(!this.targets(sentence).length)continue;
   // 2.0 beta 13: a town named only as the starting point is not claimed (unorigin).
   // 2.0 beta 17: …nor a town that only places or holds the others (unnear), while
   // the sentence still names another town.
   const free=(x,list)=>{const base=this.unorigin(x);let k=this.targets(base);const near=this.unnear(base);if(near!==base){const k2=this.targets(near);if(k2.length)k=k2;}return list.filter(t=>k.some(u=>u.name===t.name));};
   const lead=this.subjectAt(sentence),seen=new Set(),rows=this.clauses(sentence),lone=free(sentence,this.targets(sentence));let carry=null;
   // 2.0 beta 8: a clause names only towns its sentence names — the sentence knows
   // its capitalisation; a lower-case clause alone took «была» for Біла (corpus #7, ground-09).
   const named0=r=>free(r.text,this.targets(r.text).filter(t=>lone.some(l=>l.name===t.name)));
   // «Первый штурм Харькова не удался, но к 2 марта город был взят»: the sentence tells the outcome itself.
   const told=rows.some(r=>(r.kind==='captured'||r.kind==='encircled')&&!named0(r).length);
   for(const row of rows){
    const own=this.doers(row.text),by0=own.length===1?own[0]:own.length>1&&own.every(t=>Front.side(own[0]).has(t))?own[0]:null;if(by0)carry=by0;
    if(!['captured','encircled','deny','deny-encircled'].includes(row.kind))continue;
    const by=by0||carry||lead||fallback||G.player;if(!Game.enemies(by).length)continue;
    // «Вышли к окраинам Мариуполя и замкнули кольцо блокады»: a clause about «город»
    // or «кольцо» without a name speaks of the one town of its sentence.
    // 2.0 beta 9: «вышли на подступы к Мелитополю, однако закрепиться в самом городе не удалось»
    // while the map shows Мелитополь taken: the denial speaks of the one town of
    // its sentence (scenario run #1, reward-01). A defender's act is not read here.
    const cityDeny=row.kind.startsWith('deny')&&!named0(row).length&&lone.length===1&&/(?<![\p{L}])город/iu.test(row.text)&&!/отбил|отбит|отраз|удерж|держ|устоял|выстоял|сохран|оборон/i.test(row.text);
    const named=named0(row),list=named.length?named:cityDeny?lone:(row.kind==='captured'||row.kind==='encircled')&&lone.length===1&&/(?<![\p{L}])(?:город|кольц|блокад|осад)/iu.test(row.text)&&/(?<![\p{L}])(?:взят[аоы]?|взял[аи]?|взяли|захвачен\S*|захватили|занят[аоы]?|заняли|освобожд[её]н\S*|освободили|окруж[её]н\S*|окружили|блокирован\S*|блокировали|замкнул\S*|сомкнул\S*|пал[аио]?|перешёл|перешел|перешл[аио])(?![\p{L}])/iu.test(row.text)?lone:[];
    for(const t of list){
     const k=Front.norm(t.name);if(seen.has(k))continue;seen.add(k);
     const capturedNow=(iss?.front||[]).filter(c=>Front.norm(c.n)===k&&Front.side(by).has(c.by));
     if(row.kind.startsWith('deny')){
      if(told)continue;
      // «До Ковеля дойти не удалось» while the map shows Ковель taken this period.
      // A defender's act («ВСУ отбили штурм Харькова») denies the other side's capture.
      const defended=!!by0&&/отбил|отбит|отраз|удерж|держ|устоял|выстоял|сохран\S*\s+контрол|оборон/i.test(row.text);
      const taker=(iss?.front||[]).find(c=>Front.norm(c.n)===k&&(defended?Game.enemies(by0).some(e=>Front.side(e).has(c.by)):Front.side(by).has(c.by)));
      if(!taker)continue;
      const need=row.kind==='deny-encircled'?'encircled':'captured',status=this.status(t,taker.by).status,state=taker.state||'captured';
      if((state==='captured'||need==='encircled'&&state==='encircled')&&(status==='captured'||need==='encircled'&&status==='encircled'))out.push({sentence,t,by:taker.by,need,status,ok:false,denied:true,parts:this.partsFor(sentence,t,row.text)});
      continue;
     }
     const need=row.kind==='encircled'?'encircled':'captured';
     const fresh=/взят|взял|взяв|захват|захвач|заня[лтв]|освобо|овлад|падени|(?<![\p{L}])пал[аио]?(?![\p{L}])|капитул|переш[её]л|перешл|отбит|отвоев|очистил|зачист|вош(?:ли|[её]л|ла)\s+в|под\s+контроль(?!ем)|установ\S*\s+(?:полн\S*\s+)?контрол/iu.test(row.text);
     const status=this.status(t,by).status,ok=status===need||need==='encircled'&&status==='captured';
     const before=(iss?.frontBefore||[]).find(x=>Front.norm(x.name)===k);
     const takenNow=capturedNow.some(c=>(c.state||'captured')===need);
     // Without a recorded start owner: control changes only through front
     // captures or territory transfers, so a town held now and not taken in this
     // period was already held (Белгород, Донецк in a Russian report).
     const heldBefore=before?Front.side(by).has(before.owner):!!iss&&!takenNow&&!(iss.terr||[]).length;
     const stale=ok&&need==='captured'&&fresh&&heldBefore&&!takenNow;
     out.push({sentence,t,by,need,status,ok:ok&&!stale,stale,...(ok&&!stale?{}:{parts:this.partsFor(sentence,t,row.text)})});
    }
   }
  }
  return out;
 },
 // Why the engine did not confirm a claim, in words for the player and the model.
 explain(x,iss){
  const days=iss?.from&&iss?.to?Math.max(1,D.diff(iss.from,iss.to)):7,name=x.t.name;
  if(x.distance)return `${name}: до города около ${x.distance.actual} км по карте на конец периода.`;
  if(x.stale)return `${name}: город уже был под контролем до этого периода — нового взятия не было.`;
  if(x.denied)return x.need==='encircled'&&x.status!=='captured'?`${name}: город окружён к концу периода.`:`${name}: город взят к концу периода.`;
  // The side the text names does not hold the town: say who does, if that changed now.
  const owner=typeof Operations!=='undefined'?Operations.owner(x.t):null,gen={RUS:'российских войск',UKR:'украинских войск',DPR:'подразделений ДНР',LPR:'подразделений ЛНР'};
  if(owner&&Game.enemies(x.by).includes(owner)&&(iss?.front||[]).some(c=>Front.norm(c.n)===Front.norm(name)&&Front.side(owner).has(c.by)&&(c.state||'captured')==='captured'))return `${name}: город к концу периода под контролем ${gen[this.sideKey(owner)]||'другой стороны'}.`;
  const rej=(iss.frontRejected||[]).find(f=>Front.norm(f.place)===Front.norm(name)&&Front.side(x.by).has(f.by));
  if(rej&&/приказ/i.test(rej.reason||rej.error||''))return `${name}: ${WarReport.reason(rej)}`;
  // 2.0 beta 6: a ring is explained as a ring, not by the time a capture would take (corpus #5, ground-02).
  if(x.need==='encircled'&&x.status!=='captured'&&x.status!=='encircled'){const e=typeof Tempo==='undefined'?null:Tempo.estimate(x.t,x.by);
   if(e&&!e.held&&!e.unreachable&&e.km>40)return `${name}: кольцо вокруг города за период не замкнуто — до города около ${e.km} км, войска к нему ещё не вышли.`;
   return `${name}: кольцо вокруг города за период не замкнуто${x.status==='assault'?' — идёт штурм':x.status==='advancing'?' — бои на подступах':''}.`;}
  const state=x.status==='assault'?'штурм продолжается':x.status==='advancing'?'бои на подступах':x.status==='encircled'?'гарнизон окружён, но держится':'боёв за город за период не было, он остаётся у обороняющихся';
  // «Штурм продолжается» — только если бои за город действительно шли;
  // дальность объясняет лишь недостижимую за период цель.
  const tempo=typeof Tempo==='undefined'?'':Tempo.why(x.t,x.by,days);
  return tempo&&!/штурм продолжается/.test(tempo)?tempo:`${name}: ${state}.`;
 },
 // Remove sentences the map refutes; nothing else in the story changes.
 // The model's words, a full stop, then the engine's reason.
 // «взятый ранее», «после взятия», «удерживаемый»: the sentence recalls an old capture.
 // «Награждение состоится после взятия Мелитополя», «приказ вступит в силу после
 // того как город перейдёт…»: the capture is still ahead in this sentence.
 futureRef(s){return /(?<![\p{L}])(?:будет|будут|станет|станут|состоится|состоятся|вступит|вступят|предстоит|планиру\p{L}*|ожида\p{L}*|жд[её]т|ждут|отлож\p{L}*|отсроч\p{L}*|после\s+того\s+как|как\s+только|когда|если|при\s+условии|в\s+случае|пока\s+не|перейд[её]т|перейдут|возьм\p{L}*|подпиш\p{L}*|наградят|представят|до\s+(?:полн\p{L}*\s+)?(?:взяти|захват|освобожд|падени|овладени|зачистк|заверш|установлени))(?![\p{L}])/iu.test(String(s||''));},
 pastRef(s){return /(?<![\p{L}])(?:ранее|прежде|накануне|ещё\s+(?:в|до|на|с)|еще\s+(?:в|до|на|с)|уже\s+(?:был|наход|контрол|удерж)|с\s+первых\s+(?:дней|часов))(?![\p{L}])|(?:взят|захвачен|освобожд[её]н|занят)н?(?:ом|ого|ый|ой|ую|ых)(?![\p{L}])|удерживаем|контролируем|(?<![\p{L}])после\s+(?:взяти|захват|освобожд|падени|овладени)|(?<![\p{L}])(?:взявш|захвативш|освободивш|овладевш|занявш)\p{L}*|(?<![\p{L}])(?:за|при|в\s+честь|по\s+случаю|в\s+ходе|во\s+время)\s+(?:\p{L}+\s+)?(?:взяти|захват|освобожд|овладени)|(?<![\p{L}])(?:обеспечивш|отличивш|руководивш|командовавш|участвовавш)\p{L}*\s+(?:\p{L}+\s+){0,3}?(?:взяти|захват|освобожд|овладени|штурм)/iu.test(String(s||''));},
 // A group of claims with nothing to explain (old captures retold as new): cut the sentences, keep the rest as written.
 // 2.0 beta 8: an old capture named in a list with a new one («заняли Волчанск и
 // Казачью Лопань», Лопань held since the last turn) loses only its name, and the
 // sentence with the new capture stays. Games of many turns retell old captures.
 // The shortest windows of words that name the town: as many words as its name first.
 spans(sentence,t){const k=Front.norm(t.name),words=[...String(sentence).matchAll(/[\p{L}\p{N}]+(?:[-’'][\p{L}\p{N}]+)*/gu)],n=String(t.name).trim().split(/\s+/).length;
  for(const len of [n,1,2,3].filter((l,i,a)=>l<=3&&a.indexOf(l)===i)){const out=[];
   for(let i=0;i+len<=words.length;i++){const a=words[i].index,b=words[i+len-1].index+words[i+len-1][0].length;
    if(this.targets(sentence.slice(a,b)).some(q=>Front.norm(q.name)===k)){out.push({a,b});i+=len-1;}}
   if(out.length)return out;}
  return [];},
 // A town next to the cut: a capitalised word that names another town.
 neighbour(text,t,side){const m=side==='left'?String(text).match(/((?:[\p{L}\p{N}-]+\s+){0,2}[\p{L}\p{N}-]+)$/u):String(text).match(/^((?:[\p{L}\p{N}-]+)(?:\s+[\p{L}\p{N}-]+){0,2})/u);if(!m)return false;
  const edge=side==='left'?m[1].split(/\s+/).at(-1):m[1].split(/\s+/)[0];if(!/^\p{Lu}/u.test(edge))return false;
  return this.targets(m[1]).some(q=>Front.norm(q.name)!==Front.norm(t.name));},
 dropName(sentence,t){const sp=this.spans(sentence,t);if(sp.length!==1)return null;const {a,b}=sp[0],L=sentence.slice(0,a),R=sentence.slice(b);
  const left=L.match(/(\s*,\s*|\s+и\s+)$/u),right=R.match(/^(\s*,\s*|\s+и\s+)/u);
  if(left&&this.neighbour(L.slice(0,L.length-left[0].length),t,'left'))return L.slice(0,L.length-left[0].length)+R;
  if(right&&this.neighbour(R.slice(right[0].length),t,'right'))return L+R.slice(right[0].length);
  return null;},
 unname(text,list){const by=new Map(),rest=[];let out=String(text||'');for(const x of list){if(!by.has(x.sentence))by.set(x.sentence,[]);by.get(x.sentence).push(x);}
  for(const [sentence,items] of by){let s=items.every(x=>x.stale&&x.t)&&out.includes(sentence)?sentence:null;
   for(const x of items){if(!s)break;s=this.dropName(s,x.t);}
   if(s&&s!==sentence)out=out.replace(sentence,()=>s);else rest.push(...items);}
  return {text:out,rest};},
 quietCut(iss,k,list){
  if(k.startsWith('e:')){const e=iss.events?.[+k.slice(2)];if(!e)return false;const own=this.unname(e.text,list.filter(x=>x.where==='text')),body=own.rest.length?this.strip(own.text,own.rest):own.text.trim();if(!body)return false;
   e.reportedTitle=e.reportedTitle||e.title;e.reportedText=e.reportedText||e.text;e.text=body;if(list.some(x=>x.where==='title'))e.title=this.headlineFrom(body)||e.title;return true;}
  if(k.startsWith('head:'))return false;
  const n=+k.slice(7),r=(iss.results||[]).find(r=>r.n===n);if(!r)return false;const own=this.unname(r.text,list);let body=own.rest.length?this.strip(own.text,own.rest):own.text.trim();
  if(!body&&r.fallback){body=r.fallback;if(r.details&&r.details.includes(body)){r.details=r.details.replace(body,'').trim();if(!r.details)delete r.details;}}
  if(!body)return false;r.reportedText=r.reportedText||r.text;r.text=body;return true;
 },
 // Questions, plans and orders waiting for a condition answer in words: their
 // forecasts («можем взять Херсон») are not claims of done work.
 answerOnly(iss,n){const d=(iss?.orderDecisions||[])[n-1];return !!d&&(d.mode!=='execute'||!!d.pending);},
 // 2.0 beta 6: an order waiting for its condition is not done. «Банк России
 // задействовал меры валютного контроля» under «если курс упадёт ниже 120» while
 // the rate is 90 (corpus #5, conditional-08) is cut and explained.
 enacted(s){s=String(s||'');
  return /(?<![\p{L}])(?:введ[её]н\p{L}*|ввели|вв[её]л[аио]?|вводит(?:ся)?|вводятся|вступил\p{L}*|вступа(?:ет|ют)|задействовал\p{L}*|задействован\p{L}*|примен(?:ил|или|ила|ило|ено|ены|ена|ён|ен|яется|яются)|запущен\p{L}*|запустил\p{L}*|объявил\p{L}*|объявлен\p{L}*|утвердил\p{L}*|утвержд[её]н\p{L}*|подписал\p{L}*|подписан\p{L}*|начал(?:ось|ась|ись|ся|а|и)?|начат[аоы]?|установил\p{L}*|установлен[аоы]?|принял[аио]?|приняли|принят[аоы]?|реализовал\p{L}*|реализован[аоы]?|выполнил\p{L}*|выполнен[аоы]?|исполнен[аоы]?|осуществил\p{L}*|осуществл[её]н[аоы]?|пров[её]л|провел[аио]|проведен[аоы]?|проведён|запретил\p{L}*|запрещ[её]н[аоы]?|ограничил\p{L}*|ограничен[аоы]?|обязал\p{L}*|заработал\p{L}*|действу(?:ет|ют)|включил\p{L}*|включен[аоы]?|закрыл\p{L}*|закрыт[аоы]?|взял[аи]?|взят[аоы]?|заняли|занял[аио]?|захватили|захвачен[аоы]?|освободили|освобожд[её]н[аоы]?|окружили|окруж[её]н[аоы]?|нанесли|нанес[её]н|представлен[аоы]?(?=\s+к\s)|представил\p{L}*(?=\s+(?:\p{L}+\s+){0,3}?к\s)|награжд[её]н[аоы]?|наградил\p{L}*|удостоен[аоы]?|присвоен[аоы]?|присвоил\p{L}*|вручен[аоы]?|вручил\p{L}*)(?![\p{L}])/iu.test(s)
   // «Поручение принято», «утвердили порядок на случай…»: the order itself or its preparation.
   &&!/(?:поручени|приказ|распоряжени|указани)\p{L}*\s+(?:\p{L}+\s+){0,8}?(?:принят|принял|получ|сохран|зарегистр|поставлен)|(?:принят|принял|получ)\p{L}*\s+(?:\p{L}+\s+){0,2}?(?:поручени|приказ|распоряжени|указани|к\s+исполнению|к\s+сведению)/iu.test(s)
   &&!/(?<![\p{L}])(?:будет|будут|станет|станут|бы|готов\p{L}*|подготов\p{L}*|разработ\p{L}*|проект\p{L}*|планир\p{L}*|запланир\p{L}*|план(?:а|у|ом|е|ы|ов|ам|ами|ах)?(?![\p{L}])|сценари\p{L}*|механизм\p{L}*|порядок|порядка|намерен\p{L}*|ожида\p{L}*|жд[её]т|ждут|если|в\s+случае|на\s+случай|при\s+условии|как\s+только|пока\s+не|отлож\p{L}*|резерв\p{L}*|может|могут|сможет|смогут|не\s+(?:введ|вв[её]л|вступ|задейств|примен|запущ|запуст|объяв|утвержд|утверд|подпис|начат|начал|установ|принят|принял|реализов|выполн|исполн|осуществ|провед|пров[её]л|запрещ|запрет|огранич|действу|включ|взят|взял|занят|занял|захва|освобо|окруж|нанес))/iu.test(s);},
 // Content stems of the action part of a conditional order («ввести валютный
 // контроль» of «Если курс упадёт ниже 120, ввести валютный контроль»).
 actionStems(order,conditions){
  const words=s=>(String(s||'').toLowerCase().replace(/ё/g,'е').match(/\p{L}{4,}/gu)||[]);
  let action=String(order||'').replace(/^\s*(?:если|когда|как\s+только|при\s+условии|в\s+случае|после\s+того\s*,?\s+как|после)(?![\p{L}])[^,;:—]*[,;:—]\s*/iu,'').replace(/[,;]?\s*(?:если|когда|как\s+только|при\s+условии|в\s+случае)(?![\p{L}]).*$/iu,'');
  const skip=new Set(['если','когда','только','после','того','этого','этом','всех','всем','свои','своих','наши','наших','нашу','надо','нужно','необходимо','следует','прошу','приказываю','немедленно','срочно','также','более','менее','ниже','выше','чтобы','случае','условии',...(conditions||[]).flatMap(words)]);
  return [...new Set(words(action).filter(w=>!skip.has(w)))].slice(0,12);
 },
 // Two words share a stem when their common beginning covers all but the ending.
 sameStem(a,b){let k=0;while(k<a.length&&k<b.length&&a[k]===b[k])k++;return k>=Math.max(4,Math.min(a.length,b.length)-2);},
 // 2.0 beta 7: words of one action class share a stem: «перевести флот» — «начат
 // вывод кораблей» (corpus #6, conditional-06).
 stemClass(w){w=String(w||'').toLowerCase().replace(/ё/g,'е');
  return /^(?:перевод|перевест|перевед|перевел|вывод|вывест|вывед|вывел|перебаз|передисл|перебро|отвод|отвест|отвед|отвел|перемещ|перемест|передвиж|передвин|выдвиж|выдвин|эвакуир|эвакуац)/.test(w)?'move':/^(?:флот|корабл|судн|эскадр|крейсер|фрегат|корвет|катер|подлодк|подводн)/.test(w)?'navy':/^(?:войск|подразделен|бригад|дивизи|группиров|полк|батальон|соединени|контингент)/.test(w)?'troops':/^(?:наград|награжд|присво|удостои|удостоен|вруч|звани|орден|медал|представ(?!ител))/.test(w)?'award':null;},
 enactedFor(s,stems){if(!stems?.length)return false;const need=Math.min(2,stems.length);
  const shared=q=>{const words=String(q||'').toLowerCase().replace(/ё/g,'е').match(/\p{L}{4,}/gu)||[];
   return stems.filter(st=>{const c=this.stemClass(st);return words.some(w=>this.sameStem(st,w)||!!c&&this.stemClass(w)===c);}).length+(/(?<![\p{L}])(?:мер[аыу]?|режим\p{L}*|указ\p{L}*|постановлени\p{L}*|закон\p{L}*|решени\p{L}*|приказ\p{L}*|поручени\p{L}*)(?![\p{L}])/iu.test(q)?1:0);};
  if(this.enacted(s)&&shared(s)>=need)return true;
  // A clause of its own: «Штаб подготовил графики…; после объявления Турции начат
  // вывод кораблей» — the preparation in one clause does not cover the start in another.
  const clauses=String(s||'').split(/\s*;\s+|\s+[—–]\s+|:\s+|,\s+(?=(?:после\s+чего|а\s+затем|затем|а|но|однако|и\s+уже)\s)/iu).filter(q=>q.trim());
  return clauses.length>1&&clauses.some(q=>this.enacted(q)&&shared(q)>=need);},
 pendingWhy(d){
  const cond=String(d?.conditions?.[0]||'').replace(/[.\s]+$/,''),p=(d?.stat||[])[0];
  if(p&&typeof Intent!=='undefined'){const L=Intent.statLabel(p),now=Intent.statValue(p.tag||G.player,p.field),value=Number.isFinite(now)?`${L.name} — ${L.fmt(now)}${L.unit}`:L.text;
   return Intent.conditionMet({type:'stat',...p,tag:p.tag||G.player})?`Условие «${cond}» выполнено к концу периода (${value}): приказ вступит в силу со следующего хода, в этом периоде он не исполнялся.`:`Условие «${cond}» пока не выполнено (${value}): приказ ждёт его и в этом периоде не исполнялся.`;}
  // 2.0 beta 7: a condition met only in this issue's events opens the order next turn (corpus #6, conditional-06).
  return (cond?`Приказ ждёт условия «${cond}» и в этом периоде не исполнялся`:'Приказ ждёт своего условия и в этом периоде не исполнялся')+'; если условие наступило в этом периоде, приказ вступит в силу со следующего хода.';},
 pendingClaims(iss){
  for(const r of iss.results||[]){
   const d=(iss.orderDecisions||[])[r.n-1];if(!d||d.mode!=='execute'||!d.pending||!r.text||r.error)continue;
   // 2.0 beta 10: an order waiting for its condition did nothing this period — not «успех» (scenario run #2, reward-01).
   if(r.ok==='успех')r.ok='частично';
   const order=String(iss.acts?.[r.n-1]||''),stems=this.actionStems(order,d.conditions);if(!stems.length)continue;
   const own=String(r.text),bad=[];
   for(const s of own.split(/(?<=[.!?])\s+|\n+/)){if(!s.trim()||!this.enactedFor(s,stems))continue;
    // «Штаб подготовил графики…; начат вывод кораблей»: only the enacted part goes.
    const parts=this.partsOf(s),hit=parts.length>1?parts.map((p,i)=>this.enactedFor(p,stems)?i:-1).filter(i=>i>=0):[];
    bad.push({sentence:s,...(hit.length&&hit.length<parts.length?{parts:hit}:{})});}
   if(!bad.length)continue;
   const why=this.pendingWhy(d),original={text:r.reportedText||own},claims=bad.map(x=>this.refuted(x));r.reportedText=original.text;
   r.text=this.amend(this.strip(own,bad),why);r.engineFix=true;
   if(Array.isArray(iss.strikeFixes))iss.strikeFixes.push({id:'r'+r.n,original,why,claims,pending:{stems}});
   this.note(iss,{kind:'order',n:r.n,what:order.slice(0,160),asked:claims.join(' ').slice(0,300),applied:'ждёт условия',reason:why});
  }
 },
 // 2.0 beta 10: «Херсон пока не взят» in a row that waits for «Херсон взят»,
 // while the map shows Херсон taken this period (scenario run #2, control-01):
 // the denial goes, the engine says the condition came true.
 pendingDenials(iss){
  for(const r of iss.results||[]){
   const d=(iss.orderDecisions||[])[r.n-1];if(!d||d.mode!=='execute'||!d.pending||!r.text||r.error)continue;
   const xs=this.claimsIn(r.text,G.player,iss).filter(x=>x.denied&&!x.ok);if(!xs.length)continue;
   const cond=String(d.conditions?.[0]||'').replace(/[.\s]+$/,''),inCond=new Set(this.targets(cond).map(t=>Front.norm(t.name))),names=[...new Set(xs.map(x=>x.t.name))];
   const met=names.some(n=>inCond.has(Front.norm(n)));
   const why=names.map(n=>`${n}: город взят к концу периода.`).join(' ')+(met?` Условие «${cond}» выполнено: приказ вступит в силу со следующего хода, в этом периоде он не исполнялся.`:'');
   const original=r.reportedText||r.text;r.reportedText=original;
   r.text=this.amend(this.strip(r.text,xs.map(x=>({sentence:x.sentence,...(x.parts?.length?{parts:x.parts}:{})}))),why);r.engineFix=true;
   this.note(iss,{kind:'claim',n:r.n,what:names.join(', '),asked:xs.map(x=>this.refuted(x)).join(' ').slice(0,300),applied:'взят',reason:why});
  }
 },
 // 2.0 beta 14 (scenario run #6, control-01): Херсон fell in the third week,
 // but the order waiting for «Херсон взят» kept the model's report «Херсон не
 // взят, в городе продолжаются штурмовые действия», written before the engine
 // counted the period. A waiting order whose conditions the engine checks
 // itself (a date, a town held, a figure, another order) and which hold at the
 // end of the period gets the engine's report: it starts next turn.
 pendingReports(iss){
  if(typeof Intent==='undefined'||!Intent.conditionMet)return;
  for(const r of G.assignments||[]){
   if(r.mode!=='execute'||r.dispatched||!['pending','blocked'].includes(r.status)||!r.authorization||!(r.conditions||[]).length)continue;
   const c=JSON.parse(JSON.stringify(r.authorization));Intent.arm(c);const checks=c.prerequisites||[];
   if(!r.conditions.every((x,i)=>{const rows=checks.filter(p=>p&&p.condition===i+1);return rows.length===1&&['date','control','assignment','stat'].includes(rows[0].type)&&Intent.conditionMet(rows[0]);}))continue;
   const many=r.conditions.length>1,text=`${many?'Условия':'Условие'} «${r.conditions.join('; ')}» ${many?'выполнены':'выполнено'} к концу периода: поручение вступит в силу со следующего хода, в этом периоде оно не исполнялось.`;
   if(r.report===text)continue;const old=r.report;r.report=text;r.date=iss.to||r.date;
   r.history=r.history||[];r.history.push({issue:iss.n,date:iss.to||G.date,status:r.status,text,engine:true});
   (iss.assignmentChanges=iss.assignmentChanges||[]).push({id:r.id,status:r.status,text});
   for(const x of iss.results||[])if(x.kind==='assignment'&&old&&typeof x.details==='string'&&x.details.includes('Доклад: '+old))x.details=x.details.replace('Доклад: '+old,'Доклад: '+text);
   this.note(iss,{kind:'order',what:String(r.source||r.goal||'').slice(0,160),asked:String(old||'').slice(0,240),applied:'вступит в силу со следующего хода',reason:text});
  }
 },
 // 2.0 beta 10: «израсходовано свыше 300 ракет» while the engine counts 56 units
 // spent since the war began (scenario run #2, strikes-01): the figure goes, the
 // engine's own numbers are given.
 stockClaims(iss){
  if(typeof Strategy==='undefined'||!G.player)return;const side=Strategy.ensure().sides[G.player];if(!side)return;
  const spent=Math.round(side.spent||0),left=Math.round(side.stock||0),re=/израсходован\p{L}*\s+(?:уже\s+)?(?:свыше|более|больше|около|порядка|почти|до|не\s+менее|примерно|приблизительно)?\s*(\d[\d\s\u00a0]{0,6}\d|\d)\s*(?:ед\.?|единиц\p{L}*|ракет\p{L}*|крылат\p{L}*|боеприпас\p{L}*|снаряд\p{L}*)/iu;
  // 2.0 beta 12: «в оперативном резерве остаётся 290 крылатых ракет» while
  // production had brought the stock to 311 by the end of the period (scenario
  // run #4, strikes-01): the engine's figure replaces the number in place.
  const reserve=/(?:в\s+(?:оперативном\s+|ударном\s+)?(?:резерве|запасе|арсенале)|(?:резерв|запас)\p{L}*[^.!?\d]{0,60}?(?:составля|насчитыва)\p{L}*|остал\p{L}*|оста[её]т\p{L}*|располага\p{L}*)[^.!?\d]{0,40}?(\d[\d\s\u00a0]{0,6}\d|\d)\s*(?:ед\.|ед(?!\p{L})|единиц\p{L}*|услов\p{L}*\s+единиц\p{L}*|крылат\p{L}*\s+ракет|ракет(?:[аыу]|ой)?(?!\p{L})|боеприпас(?:ов|а|ы)?(?!\p{L}))/iu,foe=/противник|враж|ВСУ|украин|у\s+Киева|Искандер|Калибр|Кинжал|Циркон|Оникс|Х-\d|Kh-|Герань|Шахед|Ланцет|Точк/iu;
  for(const r of iss.results||[]){if(!r.text||r.error)continue;
   const head=String(r.text).split(/\s*Поправка движка: /)[0],fixes=[];
   for(const sentence of head.split(/(?<=[.!?])\s+|\n+/)){const k=sentence.match(reserve);if(!k||foe.test(sentence)||!/ракет|боезапас|ударн|крылат|высокоточн|боеприпас/iu.test(sentence))continue;const n=+k[1].replace(/\D/g,'');if(Math.abs(n-left)<=Math.max(3,left*.05))continue;fixes.push({sentence,to:sentence.replace(k[0],k[0].replace(k[1],String(left))),n});}
   if(fixes.length){const original=r.reportedText||r.text;r.reportedText=original;let text=String(r.text);for(const x of fixes)text=text.replace(x.sentence,x.to);r.text=text;
    this.note(iss,{kind:'stock',n:r.n,what:'боезапас',asked:fixes.map(x=>x.sentence).join(' ').slice(0,240),applied:`в резерве ${left} ед.`,reason:`к концу периода в резерве ${left} ед. ударного боезапаса (учтены расход и пополнение производством)`});}
   const own=String(r.text).split(/\s*Поправка движка: /)[0],bad=[];
   for(const sentence of own.split(/(?<=[.!?])\s+|\n+/)){const m=sentence.match(re);if(!m)continue;const n=+m[1].replace(/\D/g,'');if(!(n>Math.max(spent*1.5,spent+20)))continue;bad.push({sentence,n});}
   if(!bad.length)continue;
   const why=`с начала войны израсходовано ${spent} ед. ударного боезапаса, в резерве — ${left} ед.`;const original=r.reportedText||r.text;r.reportedText=original;
   let text=String(r.text);for(const x of bad){const cut=x.sentence.replace(/\s*\((?:[^()]*?)израсходован[^()]*\)/iu,'');text=text.replace(x.sentence,cut!==x.sentence&&cut.trim().length>20?cut:'').replace(/\s{2,}/g,' ').trim();}
   r.text=this.amend(text,why.charAt(0).toUpperCase()+why.slice(1));r.engineFix=true;
   this.note(iss,{kind:'stock',n:r.n,what:'боезапас',asked:bad.map(x=>x.sentence).join(' ').slice(0,240),applied:`израсходовано ${spent} ед.`,reason:why});
  }
 },
 // 2.0 beta 6: «до Львова осталось 150 км» checked against the map at the end
 // of the period (corpus #5, ground-10: ~75 km left; ground-14).
 distanceClaims(text,by=G.player){
  const out=[];text=String(text||'');if(typeof Tempo==='undefined'||!/км|километр/i.test(text))return out;
  const num='(?<a>\\d+(?:[.,]\\d+)?)(?:\\s*[–—-]\\s*(?<b>\\d+(?:[.,]\\d+)?))?\\s*(?:км|километр\\p{L}*)(?![\\p{L}])',name='(?<n>\\p{Lu}[\\p{L}-]+(?:\\s+\\p{Lu}[\\p{L}-]+)?)',part='(?:(?:окраин|пригород|подступ|предмест|центр)\\p{L}*\\s+)?';
  const res=[new RegExp(`(?<![\\p{L}])[Дд]о\\s+${part}${name}(?<gap>[^.!?\\d]{0,40}?)${num}`,'gu'),new RegExp(`(?<![\\p{L}])[Вв]\\s+(?:(?:около|примерно|порядка|приблизительно|каких-то|считанных)\\s+)?${num}\\s+(?:(?:к|на)\\s+\\p{L}+\\s+)?от\\s+${part}${name}`,'gu'),new RegExp(`(?<pre>(?<![\\p{L}])[Нн]а\\s+)?${num}\\s+(?:\\p{L}+\\s+)?до\\s+${part}${name}`,'gu')];
  for(const sentence of text.split(/(?<=[.!?])\s+|\n+/)){if(!/км|километр/i.test(sentence))continue;
   const doers=this.doers(sentence),lead=this.subjectAt(sentence)||(doers.length===1?doers[0]:null);if(lead&&!Front.side(by).has(lead))continue;
   const seen=new Set();
   for(const re of res)for(const m of sentence.matchAll(re)){const g=m.groups||{};if(g.pre||/(?<![\p{L}])на\s*$/iu.test(g.gap||'')||/(?<![\p{L}])(?:на|по)\s+(?:\p{L}+\s+)?$/iu.test(sentence.slice(Math.max(0,m.index-24),m.index)))continue;
    const t=this.targets(g.n)[0];if(!t||seen.has(t.name))continue;seen.add(t.name);
    const e=Tempo.estimate(t,by);if(!e||e.held||e.unreachable||!Number.isFinite(e.km))continue;
    const a=+String(g.a).replace(',','.'),b=g.b?+String(g.b).replace(',','.'):a;if(!Number.isFinite(a)||!Number.isFinite(b))continue;
    const claimed=Math.round((a+b)/2),actual=e.km;out.push({sentence,t,by,claimed,actual,ok:Math.abs(claimed-actual)<=Math.max(30,.5*actual)});}
  }
  return out;
 },
 // An edit still brings troops to a town they never reached.
 approaches(text,names){const norm=new Set((names||[]).map(Front.norm));if(!norm.size)return false;
  return String(text||'').split(/(?<=[.!?])\s+|\n+/).some(s=>{const named=this.targets(s),own=named.some(t=>norm.has(Front.norm(t.name)));if(named.length&&!own)return false;
   if(/подступ|подош(?:л|[её]л)|подход(?:ят|или|ит)|вы(?:шли|шел|шёл|шла|ходят|ходили)\s+(?:\p{L}+\s+){0,2}?(?:к|на)\s|окраин|пригород|штурм|ворвал|(?:бо(?:и|ёв|ях)|сражени\p{L}*)\s+(?:\p{L}+\s+)?(?:за|в|у|под)\s/iu.test(s))return true;
   // «бои под Мелитополем», «у Мелитополя»: a preposition of place before the far town.
   return own&&/(?<![\p{L}])(?:[Пп]од|[Уу]|[Вв]озле|[Оо]коло|[Бб]лиз|[Вв]близи)\s+\p{Lu}/u.test(s)&&!/под\s+контрол/iu.test(s);});},
 amend(body,why){body=String(body||'').trim();if(body&&!/[.!?…]["»”)]?$/.test(body))body+='.';
  // 2.0 beta 10: one engine note per text — a second reason joins the first.
  if(/Поправка движка: /.test(body))return body.includes(why)?body:body+' '+why;
  return (body?body+' ':'')+'Поправка движка: '+why;},
 // 2.0 beta 7: a sentence of independent parts («…обороне Горловки; резервы заняли
 // Чаплинку и вышли к Херсону») loses only the refuted part, not the whole story
 // (corpus #6, ground-13 and conditional-06).
 partsOf(sentence){return String(sentence||'').split(/;\s+/);},
 // Parts holding the claim: its clause, and every part naming its town.
 partsFor(sentence,t,clause){const parts=this.partsOf(sentence);if(parts.length<2)return [];const k=t?.name?Front.norm(t.name):'';
  const hit=parts.map((p,i)=>clause&&p.includes(clause)||k&&this.targets(p).some(q=>Front.norm(q.name)===k)?i:-1).filter(i=>i>=0);
  return hit.length<parts.length?hit:[];},
 cutParts(sentence,drop){const parts=this.partsOf(sentence),keep=parts.filter((p,i)=>!drop.has(i));if(!keep.length)return '';if(keep.length===parts.length)return sentence;
  let s=keep.join('; ').trim().replace(/[\s,;:—–-]+$/u,'');if(!/[.!?…]["»”)]?$/u.test(s))s+='.';return s.charAt(0).toUpperCase()+s.slice(1);},
 // What a correction refutes: the cut parts, or the whole sentence.
 refuted(x){if(!x?.parts?.length)return x?.sentence||'';const parts=this.partsOf(x.sentence);return x.parts.map(i=>parts[i]).filter(Boolean).join('; ');},
 strip(text,bad){const by=new Map();for(const x of bad){if(!by.has(x.sentence))by.set(x.sentence,[]);by.get(x.sentence).push(x);}
  return String(text||'').split(/(?<=[.!?])\s+|\n+/).map(s=>{const list=by.get(s);if(!list)return s;if(list.some(x=>!x.parts?.length))return '';return this.cutParts(s,new Set(list.flatMap(x=>x.parts)));}).filter(Boolean).join(' ').trim();},
 headlineFrom(text){let t=String(text||'').split(/(?<=[.!?])\s+/)[0]||'';t=t.replace(/[.!?\s]+$/,'');if(t.length>90){t=t.slice(0,90);const k=t.lastIndexOf(' ');t=(k>50?t.slice(0,k):t).replace(/[,;:\s—-]+$/,'')+'…';}return t;},
 // 2.0 verify: invariants only. The model's texts stay; a claim the map
 // refutes is cut, explained and logged. The editor call (fixTexts) may then
 // rewrite the cut texts naturally.
 verify(iss,d={}){
  if(iss.reportingRules===7)return;
  const covered=new Set(),found=[],key=(t,by)=>Front.norm(t.name)+'_'+this.sideKey(by);
  const stale=[];
  // A capture the town already had: a reference to the past («взятый ранее
  // Геническ») stays and is only logged; a fresh claim («Белгород перешёл под
  // контроль») is cut quietly, without an engine note in the text.
  const scan=(where,ref,text,fallback)=>{for(const x of this.claimsIn(text,fallback,iss)){if(x.ok)covered.add(key(x.t,x.by));else if(x.stale&&this.pastRef(x.sentence))stale.push({where,ref,...x});else found.push({where,ref,...x,silent:!!x.stale});}};
  (iss.events||[]).forEach((e,i)=>{
   e.title=WarReport.clean(e.title);e.text=WarReport.clean(e.text);
   if(e.maneuverVerified||e.strikeVerified||e.developmentVerified||e.frontSummary||e.blockade||e.dealId)return;
   const by=(e.tags||[]).find(t=>Game.enemies(t).length)||G.player,n0=found.length;
   scan('title',i,e.title,by);scan('text',i,e.text,by);
   // A sentence without a town («Кольцо сомкнуто») speaks of the refuted title's town.
   const refuted=found.slice(n0).find(x=>x.where==='title'&&!x.denied&&!x.silent);
   if(refuted)for(const sentence of String(e.text||'').split(/(?<=[.!?])\s+|\n+/))if(this.claim(sentence)&&!this.targets(sentence).length&&!found.some(x=>x.ref===i&&x.sentence===sentence))found.push({...refuted,where:'text',sentence,derived:true,parts:null});
  });
  iss.strikeFixes=[];
  for(const r of iss.results||[])WarReport.result(r,iss);
  this.pendingClaims(iss);this.pendingDenials(iss);this.pendingReports(iss);this.stockClaims(iss);
  scan('head',0,iss.head,G.player);
  for(const r of iss.results||[])if(r.text&&!r.error&&!this.answerOnly(iss,r.n))scan('result',r.n,r.text,G.player);
  // 2.0 beta 10: a row waiting for «Мелитополь взят» says «после завершения зачистки
  // Мелитополя…» while the town holds (scenario run #2, reward-01): the towns of the
  // condition are checked in a waiting row too; its other words stay an answer.
  for(const r of iss.results||[]){const d=(iss.orderDecisions||[])[r.n-1];if(!r.text||r.error||!d||d.mode!=='execute'||!d.pending)continue;
   const inCond=new Set((d.conditions||[]).flatMap(c=>this.targets(c).map(t=>Front.norm(t.name))));if(!inCond.size)continue;
   for(const x of this.claimsIn(String(r.text).split(/\s*Поправка движка: /)[0],G.player,iss))if(!x.ok&&!x.stale&&!x.denied&&inCond.has(Front.norm(x.t.name))&&!this.futureRef(x.sentence))found.push({where:'result',ref:r.n,...x});}
  // A distance the map refutes («до Львова осталось 150 км» with ~75 km left).
  for(const r of iss.results||[]){const d=(iss.orderDecisions||[])[r.n-1];if(!r.text||r.error||r.kind==='strike'||!d||d.mode!=='execute'||d.pending||d.kind!=='ground')continue;
   for(const c of this.distanceClaims(r.text,G.player))if(!c.ok&&!found.some(x=>x.where==='result'&&x.ref===r.n&&x.sentence===c.sentence))found.push({where:'result',ref:r.n,sentence:c.sentence,t:c.t,by:c.by,need:'captured',status:'distance',distance:{claimed:c.claimed,actual:c.actual},ok:false});}
  // Deterministic correction, applied at once: cut refuted sentences and say why.
  const groups=new Map();for(const x of found){const k=(x.where==='title'||x.where==='text'?'e':x.where)+':'+x.ref;if(!groups.has(k))groups.set(k,[]);groups.get(k).push(x);}
  const contradictions=[],days=iss.from&&iss.to?Math.max(1,D.diff(iss.from,iss.to)):7;
  // Towns the troops never reached: the editor must not bring them «на подступы».
  const farOf=list=>{const out=[];for(const x of list){if(x.denied||x.stale||x.distance||typeof Tempo==='undefined')continue;const e=Tempo.estimate(x.t,x.by);if(e&&!e.held&&(e.unreachable||e.km>40&&e.days>days))out.push(x.t.name);}return [...new Set(out)];};
  const extra=list=>{const far=farOf(list);return {...(far.length?{far}:{}),...(list.some(x=>x.distance)?{distance:true}:{})};};
  for(const [k,list] of groups){
   let why=[...new Set(list.filter(x=>!x.silent).map(x=>this.explain(x,iss)))].join(' ');
   if(!why){if(this.quietCut(iss,k,list)){for(const x of list)this.note(iss,{kind:'claim',...(x.where==='result'?{n:x.ref}:{}),what:x.t.name,asked:x.sentence.slice(0,240),applied:'уже был под контролем',reason:this.explain(x,iss)});continue;}
    // Nothing would be left of the text: say plainly that nothing changed.
    why=[...new Set(list.map(x=>this.explain(x,iss)))].join(' ');}
   if(k.startsWith('e:')){const e=iss.events[+k.slice(2)];if(!e)continue;
    const original={title:e.reportedTitle||e.title,text:e.reportedText||e.text};e.reportedTitle=original.title;e.reportedText=original.text;
    const body=this.strip(e.text,list.filter(x=>x.where==='text'));
    const badTitle=list.some(x=>x.where==='title');
    e.text=this.amend(body,why);
    if(badTitle){const t=list.find(x=>x.where==='title').t;e.title=this.headlineFrom(body)||WarReport.title(t.name,this.status(t,list[0].by).status);}
    e.engineFix=true;e.fixId='e'+k.slice(2);contradictions.push({id:e.fixId,original,why,claims:list.map(x=>this.refuted(x)),...extra(list)});
   }else if(k.startsWith('head:')){
    const original={title:iss.reportedHead||iss.head};iss.reportedHead=original.title;
    iss.head=(iss.events||[]).filter(e=>!e.engineFix).slice().sort((a,b)=>b.imp-a.imp)[0]?.title||this.headlineFrom(this.strip(iss.head,list))||'Положение на фронте';
    contradictions.push({id:'head',original,why,claims:list.map(x=>this.refuted(x)),...extra(list)});
   }else{const n=+k.slice(7),r=(iss.results||[]).find(r=>r.n===n);if(!r)continue;
    const original={text:r.reportedText||r.text};r.reportedText=original.text;
    let body=this.strip(r.text,list);
    if(!body&&r.fallback){body=r.fallback;if(r.details&&r.details.includes(body)){r.details=r.details.replace(body,'').trim();if(!r.details)delete r.details;}}
    r.text=this.amend(body,why);if(r.ok==='успех'&&list.some(x=>!x.denied&&!x.distance))r.ok='частично';r.engineFix=true;
    contradictions.push({id:'r'+n,original,why,claims:list.map(x=>this.refuted(x)),...extra(list)});
   }
   for(const x of list)if(!x.derived)this.note(iss,{kind:'claim',...(x.where==='result'?{n:x.ref}:{}),what:x.t.name,asked:x.sentence.slice(0,240),applied:x.distance?`до города ~${x.distance.actual} км`:x.denied?(x.need==='encircled'&&x.status!=='captured'?'окружён':'взят'):x.stale?'уже был под контролем':({assault:'штурм продолжается',advancing:'бои на подступах',encircled:'окружён, держится',inactive:'без изменений',captured:'под контролем'})[x.status]||x.status,reason:this.explain(x,iss)});
  }
  // A past reference is right as written: logged as such, not as a correction.
  for(const x of stale)this.note(iss,{kind:'claim',...(x.where==='result'?{n:x.ref}:{}),what:x.t.name,asked:x.sentence.slice(0,240),applied:'без правки',reason:`${x.t.name}: взят до этого периода — текст ссылается на прошлое.`});
  // Refuted strike stories (Intelligence.result) go to the same editor pass.
  for(const f of iss.strikeFixes||[]){const same=contradictions.find(x=>x.id===f.id);
   if(same){same.claims=[...new Set([...same.claims,...f.claims])];same.why=same.why+' '+f.why;if(f.strike)same.strike=f.strike;if(f.pending)same.pending=f.pending;}else contradictions.push(f);}
  delete iss.strikeFixes;
  iss.contradictions=contradictions;
  // Engine notes for captures the AI did not report. Three or more become one
  // front summary instead of a column of identical notes.
  const notes=[];for(const c of iss.front||[]){
   const status=c.state||'inactive',date=c.date||iss.to,k=Front.norm(c.n)+'_'+this.sideKey(c.by);
   if(covered.has(k)||!['captured','encircled'].includes(status)||notes.length>=8)continue;
   const prior=this.statusAt(Front.find(c.n)||{name:c.n},c.by,iss.from);
   if(prior.status===status)continue;
   const t=Front.find(c.n)||{name:c.n};
   // 2.0 beta 21: a town taken and lost again within the period is no change of hands.
   if(status==='captured'&&t.lon!=null&&this.status(t,c.by).status!=='captured')continue;
   // 2.0 beta 11: a story written from the computed period names the main
   // points itself; the engine adds no note for the villages it left out.
   if(this.informed&&status==='captured'&&(t.pop||0)<15000)continue;
   notes.push({date,title:WarReport.title(c.n,status),text:WarReport.describe(t,c.by,status),tags:[c.by],imp:2,frontVerified:true,pop:t.pop||0,name:c.n});covered.add(k);
  }
  // 2.0 beta 20: one front card even for one town (no «Установлен контроль: Славутич»).
  if(notes.length){const top=notes.slice().sort((a,b)=>b.pop-a.pop),names=notes.length<=3?top.map(n=>n.name).join(', '):top.slice(0,2).map(n=>n.name).join(', ')+` и ещё ${notes.length-2}`,mine=Front.side(G.player),lost=notes.every(n=>!mine.has(n.tags[0]));
   iss.events.push({date:notes.reduce((m,n)=>n.date>m?n.date:m,notes[0].date),title:`${lost?'Потери на фронте':'Изменения на фронте'}: ${names}`,...(notes.length===1&&!lost?{text:notes[0].text}:{text:this.summaryText(notes),details:notes.map(n=>n.text).join('\n')}),tags:[...new Set(notes.map(n=>n.tags[0]))],imp:2,frontVerified:true,frontSummary:true});}
  iss.events=(iss.events||[]).sort((a,b)=>a.date.localeCompare(b.date));
  iss.head=WarReport.clean(iss.head);
  for(const s of iss.stats||[]){const bad=this.claimsIn(s.why,s.tag,iss).filter(x=>!x.ok);s.why=WarReport.clean(bad.length?this.strip(s.why,bad):s.why);}
  // Dialogue contains demands, threats and opinions, not newspaper claims.
  for(const th of Object.values(G.threads||{}))for(const m of th.msgs||[])if(m.from!=='ME'&&m.from!=='SYS'&&m.date>=iss.from)m.text=WarReport.clean(m.text);
  for(const p of G.procs||[]){const bad=this.claimsIn(p.note,p.owner,iss).filter(x=>!x.ok);p.note=WarReport.clean(bad.length?this.strip(p.note,bad):p.note);}
  this.compactStats(iss);
  G.memory=this.memory(d.memory||G.memory);iss.reportingRules=7;iss.frontStates=(G.front.sieges||[]).map(s=>({...s}));
 },
 // Stat corrections of one country are one journal row: «Россия: инфляция,
 // курс, стабильность», not a column of seven.
 compactStats(iss){
  const rows=iss.journal||[],stat=rows.filter(j=>j.kind==='stat');if(stat.length<2)return;
  const groups=new Map();for(const j of stat){const i=String(j.what).indexOf(': '),country=i>0?j.what.slice(0,i):j.what,field=i>0?j.what.slice(i+2):j.what;if(!groups.has(country))groups.set(country,[]);groups.get(country).push({field,j});}
  if([...groups.values()].every(g=>g.length<2))return;
  const fmt=v=>{const n=Number(v);return v!==''&&Number.isFinite(n)?String(+n.toFixed(2)).replace('.',','):String(v);};
  const merged=new Map();for(const [country,list] of groups){if(list.length<2)continue;
   merged.set(country,{kind:'stat',what:(country+': '+list.map(x=>x.field.toLowerCase()).join(', ')).slice(0,160),asked:list.map(x=>`${x.field.toLowerCase()} ${fmt(x.j.asked)}`).join('; ').slice(0,300),applied:list.map(x=>`${x.field.toLowerCase()} ${fmt(x.j.applied)}`).join('; ').slice(0,300),
    reason:('ИИ предложил значения вне коридора расчёта движка: '+[...new Set(list.map(x=>String(x.j.reason).replace(/^(?:далеко\s+за\s+пределами|вне\s+коридора)\s+расч[её]та\s+/,'').replace(/\s*\([^)]*\)/g,'').replace(/\s*—.*$/,'').trim()))].join(', ')+'. Применены границы коридора.').slice(0,400)});}
  const out=[],done=new Set();
  for(const j of rows){if(j.kind!=='stat'){out.push(j);continue;}const i=String(j.what).indexOf(': '),country=i>0?j.what.slice(0,i):j.what;
   if(!merged.has(country)){out.push(j);continue;}if(!done.has(country)){done.add(country);out.push(merged.get(country));}}
  iss.journal=out;
  if(Array.isArray(G.journal)){const mine=r=>r.kind==='stat'&&r.issue===iss.n&&merged.has(String(r.what).split(': ')[0]);G.journal=G.journal.filter(r=>!mine(r));for(const r of merged.values())G.journal.push({...r,issue:iss.n,date:iss.to});}
 },
 // Editor pass (fast model) only when the map refuted something: rewrite the
 // cut texts naturally. Any failure keeps the deterministic correction.
 async fixTexts(iss,progress){
  const list=iss?.contradictions||[];if(!list.length||typeof AI==='undefined')return 0;
  if(progress)progress('Сверяю тексты с картой…');
  // 2.0 beta 6: one rule per text from the engine's facts, not shared examples —
  // the editor copied «удар нанесён, результаты уточняются» into a strike that
  // never happened and «вышли на подступы» to a town 172 km away (corpus #5).
  const rule=x=>[x.strike?.notExecuted?'удар не наносился: так и напиши, без «удар нанесён», «ракеты выпущены» и «результаты уточняются»':x.strike?.towns?`поражение в пунктах ${x.strike.towns.join(', ')} не подтверждено — не называй их поражёнными`:x.strike?'удар нанесён, но поражение не подтверждено: пуск и неясный итог, без «поражён», «уничтожен», «пожар»':'',
   x.pending?'приказ ждёт условия и не исполнялся: опиши подготовку и ожидание, не введение мер, без значений показателей, которых нет в фактах':'',
   x.far?.length?`${x.far.join(', ')}: войска к ${x.far.length===1?'городу':'этим городам'} не вышли — не пиши о подступах, окраинах, боях и штурме`:'',
   x.distance?'расстояния до городов — только из фактов':''].filter(Boolean).join('; ');
  const items=list.map(x=>({id:x.id,...x.original,refuted:x.claims,facts:x.why,...(rule(x)?{rule:rule(x)}:{})}));
  let rows=null;
  try{const r=await AI.call('lite',{system:'Ты редактор газеты в игре-песочнице альтернативной истории. Исправь ТОЛЬКО перечисленные тексты так, чтобы они не противоречили фактам (facts — истина на конец периода; rule — что из них следует для этого текста): убери или переформулируй опровергнутые утверждения (refuted) и напиши по фактам именно этого текста, а не по шаблону. Что подтверждено, оставь как есть. Сохрани стиль, конкретику и всё остальное содержание. Пиши своими словами, как журналист: не переписывай дословно формулировки facts и rule (никаких «в районе нет подходящего объекта», «уточните цель», «поражение не подтверждено» как канцелярита). Не добавляй новых событий, расстояний и цифр, которых нет в тексте или фактах, и не упоминай движок, карту или проверку. Верни JSON {"items":[{"id":"e3","title":"заголовок или null","text":"текст"}]}.',prompt:`ДАТА КОНЦА ПЕРИОДА: ${iss.to}\nТЕКСТЫ И ФАКТЫ:\n${JSON.stringify(items)}`,temp:.3,max:5000,think:'low',timeout:45000});rows=r?.data?.items;}
  catch(e){console.warn('fixTexts',e);return 0;}
  if(!Array.isArray(rows))return 0;let fixed=0;
  for(const row of rows){
   const x=list.find(q=>q.id===row?.id);if(!x||typeof row.text!=='string'&&typeof row.title!=='string')continue;
   const title=typeof row.title==='string'&&row.title.trim()?WarReport.clean(row.title).slice(0,160):null,text=typeof row.text==='string'&&row.text.trim()?WarReport.clean(row.text).slice(0,2400):null;
   const ev=x.id.startsWith('e')?(iss.events||[]).find(e=>e.fixId===x.id):null,fallback=((ev?.tags||[]).find(t=>Game.enemies(t).length))||G.player;
   if([title,text].some(s=>s&&this.claimsIn(s,fallback,iss).some(c=>!c.ok)))continue; // the edit repeats a refuted claim
   if(x.strike&&text&&typeof Intelligence!=='undefined'&&Intelligence.overclaim(text,x.strike))continue; // the edit still claims an unconfirmed hit
   if(!this.editHolds(x,title,text,fallback))continue; // the edit tells the refuted story again in other words
   if(x.id==='head'){if(title||text){iss.head=title||this.headlineFrom(text);fixed++;}continue;}
   if(ev){if(title)ev.title=title;if(text)ev.text=text;ev.engineEdited=true;fixed++;continue;}if(x.id.startsWith('e'))continue;
   const r=(iss.results||[]).find(r=>'r'+r.n===x.id);if(r&&text){r.text=text;r.engineEdited=true;fixed++;}
  }
  if(fixed)for(const j of iss.journal||[])if(j.kind==='claim'||(j.kind==='strike'||j.kind==='order'&&j.applied==='ждёт условия')&&rows.some(row=>row?.id==='r'+j.n&&(iss.results||[]).some(r=>r.n===j.n&&r.engineEdited)))j.edited=true;
  return fixed;
 },
 // An editor's rewrite that brings back what the facts refute: a strike that
 // never happened, a pending order enacted, troops at a town they never reached,
 // a wrong distance.
 editHolds(x,title,text,by){
  const sentences=s=>String(s||'').split(/(?<=[.!?])\s+|\n+/).filter(q=>q.trim());
  if(x.strike?.notExecuted&&typeof Intelligence!=='undefined'&&[title,text].some(s=>sentences(s).some(q=>Intelligence.struck(q)||Intelligence.damageClaim(q)||/результат\p{L}*\s+(?:\p{L}+\s+)?уточня|(?<![\p{L}])(?:перехвач|сбит)\p{L}*/iu.test(q)&&!/(?<![\p{L}])не\s/iu.test(q))))return false;
  if(x.pending&&[title,text].some(s=>sentences(s).some(q=>this.enactedFor(q,x.pending.stems))))return false;
  if(x.far?.length&&[title,text].some(s=>s&&this.approaches(s,x.far)))return false;
  if(text&&this.distanceClaims(text,by).some(c=>!c.ok))return false;
  return true;
 },
 reconcile(){
  Front.ensure();Military.ensure();Combat.sync();
  for(const iss of G.issues||[])if(iss.reportingRules!==7){if(iss.n===1&&iss.from===START_DATE&&iss.to===START_DATE)iss.reportingRules=7;else WarReport.upgrade(iss);}
  for(const p of G.procs||[])p.note=WarReport.clean(p.note);
  for(const th of Object.values(G.threads||{}))for(const m of th.msgs||[])if(m.from!=='ME'&&m.from!=='SYS')m.text=WarReport.clean(m.text);
  if(typeof Operations!=='undefined')Operations.reconcile();
  if(typeof Strategy!=='undefined')Strategy.restore();
  G.memory=this.memory(G.memory);G.front.reportingRules=7;
 },
 merge(parts,base){
  if(parts.length===1){parts[0].stages=[{from:parts[0].from,to:parts[0].to,model:parts[0].model,repair:parts[0].frontRepair||null}];return parts[0];}
  const last=parts.at(-1),out={...last,n:base.issues.length+1,from:base.date,to:G.date,acts:parts[0].acts,results:parts[0].results,stages:parts.map(p=>({from:p.from,to:p.to,model:p.model,repair:p.frontRepair||null}))};
  for(const k of ['events','front','frontRequests','frontRejected','frontCorrections','terr','msgs','confs','procDone','marks','frontNotes','lead','strikes','casualties','assignmentChanges','assignmentRejected','projectRejected','economicDone','processRejected','simulationRejected','maneuvers','warEconomy','programCosts','strikeResources','equipment_loss','journal','contradictions'])out[k]=parts.flatMap(p=>p[k]||[]);
  const stats=new Map();for(const s of parts.flatMap(p=>p.stats||[])){const key=s.tag+':'+s.f,old=stats.get(key);stats.set(key,old?{...s,from:old.from}:s);}out.stats=[...stats.values()];
  out.military=Military.changes(base.date,G.date);out.frontStates=last.frontStates;
  const losses=new Map();for(const c of out.casualties){const prev=losses.get(c.tag);losses.set(c.tag,prev?{...c,personnel:(prev.personnel||0)+(c.personnel||0),equipment:(prev.equipment||0)+(c.equipment||0)}:{...c});}out.casualties=[...losses.values()];
  if(out.debrief){const territory={gainedKm2:0,lostKm2:0};for(const p of parts){territory.gainedKm2+=p.debrief?.territory?.gainedKm2||0;territory.lostKm2+=p.debrief?.territory?.lostKm2||0;}territory.netKm2=territory.gainedKm2-territory.lostKm2;
   out.debrief={...out.debrief,territory,casualties:out.casualties,economy:out.stats.filter(s=>s.tag===G.player),completed:[...new Set(parts.flatMap(p=>p.debrief?.completed||[]))]};}
  // Retain complete internal ledgers for audit without replaying their effects.
  out.periods=parts.map(p=>({n:p.n,from:p.from,to:p.to,acts:p.acts,results:p.results,assignmentChanges:p.assignmentChanges,projects:p.projects}));
  G.issues.splice(base.issues.length,parts.length,out);G.turn=base.turn+1;
  for(const m of G.marks||[])if(m.issue>base.issues.length){m.issue=out.n;if(m.until!=null)m.until-=parts.length-1;}
  for(const th of Object.values(G.threads||{}))for(const m of th.msgs||[])if(m.turn>G.turn)m.turn=G.turn;
  return out;
 },
 async repairStory(data,orders,end,problem){
  const from=G.date;
  const response=await AI.call('smart',{system:'Ты — редактор альтернативной истории. Переписывай только события и результаты приказов, сохраняя рассчитанные факты. Возвращай только строгий JSON.',prompt:AIWorld.storyRepairPrompt(data,orders,from,end,problem),temp:.75,max:24576,think:'low',timeout:180000,validate:patch=>{
   AIWorld.inspect(patch);AIWorld.object(patch,'доработка выпуска');
   const merged=JSON.parse(JSON.stringify(data));merged.story={...merged.story,events:patch.events,results:patch.results};
   AIWorld.storyQuality(merged.story,orders,from,end);
   const probe=JSON.parse(JSON.stringify(G));probe._turnEnd=end;AIWorld.apply(probe,merged,orders);Store.validateV2(JSON.parse(JSON.stringify(probe)));
  }});
  if(!response?.data||typeof response.data!=='object'||Array.isArray(response.data))throw Error('ИИ не вернул доработанный выпуск');
  const next=JSON.parse(JSON.stringify(data));next.story={...next.story,events:response.data.events,results:response.data.results};
  return {data:next,model:response.model||null};
 },
 async runV2(jumpK,progress){
  if(this.running)throw Error('Ход уже рассчитывается');
  const jump=JUMPS.find(j=>j.k===jumpK);if(!jump)throw Error('Неизвестный период хода');
  if(this.replies){try{await this.replies;}catch(_){}this.replies=null;}
  this.running=true;
  try{
   const end=jump.f(G.date),orders=(G.drafts||[]).filter(a=>a.k!=='ev');
   if(orders.length>AIWorld.limits.results)throw Error('В одном ходе можно отправить не более '+AIWorld.limits.results+' приказов. Уберите лишние и повторите.');
   if(progress)progress(`1/2 · ИИ ведёт мир: ${D.ru(G.date)} — ${D.ru(end)}`);
   const response=await AI.call('smart',{system:'Ты — единственный автор пошагового мира альтернативной истории. Возвращай только строгий JSON по контракту; решения и последствия определяешь ты.',prompt:AIWorld.prompt(jumpK,end,G),temp:.8,max:32768,think:'low',timeout:180000,validate:data=>{const probe=JSON.parse(JSON.stringify(G));probe._turnEnd=end;AIWorld.apply(probe,data,orders,{coverage:false});Store.validateV2(JSON.parse(JSON.stringify(probe)));}});
   if(!response?.data||typeof response.data!=='object'||Array.isArray(response.data))throw Error('ИИ не вернул объект хода');
   let final=response,repaired=null;
   try{AIWorld.storyQuality(response.data.story,orders,G.date,end);}
   catch(e){
    if(progress)progress('2/3 · ИИ дописывает отдельные сцены и итоги приказов…');
    repaired=await this.repairStory(response.data,orders,end,e.message);final=repaired;
    if(progress)progress('3/3 · Проверяю доработанный выпуск и применяю изменения…');
   }
   AIWorld.storyQuality(final.data.story,orders,G.date,end);
   if(progress&&!repaired)progress('2/2 · Проверяю структуру и применяю изменения…');
   const next=JSON.parse(JSON.stringify(G));next._turnEnd=end;
   const applied=AIWorld.apply(next,final.data,orders);
   applied.issue.model=[response.model,repaired?.model].filter(Boolean).join(' + ')||null;
   G=next;Store.auto();
   return applied.issue;
  }finally{this.running=false;this._pending=[];}
 },
 async run(jumpK,progress){
  if(G?.v===2)return this.runV2(jumpK,progress);
  if(this.running)throw Error('Ход уже рассчитывается');
  const jump=JUMPS.find(j=>j.k===jumpK);if(!jump)throw Error('Неизвестный период хода');
  // Replies to promises from the previous turn finish before the next one starts.
  if(this.replies){try{await this.replies;}catch(_){}this.replies=null;}
  this.running=true;const base=JSON.parse(JSON.stringify(G)),end=jump.f(G.date);this._pending=[];
  const two=this.twoStep!==false,steps=two?5:4;
  const step=(n,text)=>{if(progress)progress(`${n}/${steps} · ${text}`);};
  try{
   // 2.0 beta 21: from the first turn written by the AI-host on, map markers are the AI's only.
   if(two)G.aiMarks=true;
   this.reconcile();
   // 2.0 beta 19: the turn starts knowing whether the game already left real 2022.
   if(typeof RealHistory!=='undefined')RealHistory.check(null);
   if(typeof Maneuvers!=='undefined')G.front.campaignSimulation=true;
   step(1,`Готовлю ход: ${D.ru(G.date)} — ${D.ru(end)}`);
   // Deterministic intake: program commands, released deferred orders.
   Intent.prepareCommands(G.drafts);
   const req=Intent.reviewRequests(G.drafts);
   Intent.resume(G.drafts);
   const numbering=this.numbering(req),candidates=numbering.filter(x=>x.assignmentId);
   // 2.0 beta 5: player strikes are rolled before the main call, so the host
   // narrates the hits the engine confirms (Intelligence.forecast).
   delete G.strikePins;
   if(typeof Intelligence!=='undefined'&&Intelligence.forecast){try{const rows=Intelligence.forecast(G.drafts,G.date);if(rows.length)G.strikePins={date:G.date,turn:G.turn,rows};}catch(e){console.warn('Intelligence.forecast',e);}}
   // One main call: decisions, week plan, conditions, front, events, results.
   // 2.0 beta 11: in two steps this call only decides; the story comes later.
   step(2,two?'ИИ-штаб принимает решения: приказы, замысел, операции…':'ИИ ведёт мир: толкует приказы, пишет замысел и события…');
   const p=await this.proposal(jumpK,end,progress,{review:req.requests.length?req:null,candidates,...(two?{stage:'plan'}:{})});
   const d=p.data,told=two?this.split(d):null;
   step(3,two?'Движок считает ход: карта, сроки, деньги и силы…':'Движок проверяет карту, сроки, деньги и силы…');
   const listed=G.drafts.filter(a=>a.k!=='ev');
   this.realign(d,listed,numbering);
   const missing=Intent.adopt(listed,Array.isArray(d.decisions)?d.decisions:d.orders);
   // Only orders the main call left undecided go to the fallback interpreter.
   if(missing.length){try{await Intent.interpret(G.drafts,missing);}catch(e){console.warn('Intent',e);}}
   Intent.applyReviews(req,d.condition_reviews);
   G.drafts=Intent.expand(G.drafts);
   Intent.applyReviews(Intent.reviewRequests(G.drafts.filter(a=>a.promptN&&!a.resumedAssignment),{assignments:false}),d.condition_reviews,{byOrder:true});
   // 2.0 beta 17: a condition left open with matching records gets one more look.
   if(Intent.recheck){try{await Intent.recheck(G.drafts.filter(a=>a.promptN));}catch(e){console.warn('Intent.recheck',e);}}
   if(typeof WorldSim!=='undefined')WorldSim.migrate();
   Intent.resume(G.drafts);
   this.renumber(d,numbering);
   this.fixSources(d);
   this.claimsToOps(d);
   const stop=jumpK==='e'&&Military.validDate(d.to)&&d.to>G.date&&d.to<end?d.to:end;
   // 2.0 beta 11: the engine computes the decisions on a copy of the save; the
   // story is written from those facts, then the same decisions are applied.
   let dry=null,story=null;
   if(two){
    dry=this.dryRun(d,jumpK,stop);
    step(4,'ИИ пишет выпуск по итогам хода…');
    story=await this.story(jumpK,d,dry,told);
    Object.assign(d,story.data);
    // Strike suggestions come from the decisions alone, as in the dry run.
    d.strikeHints=[];
   }
   let part;this.informed=two&&!!story&&!story.fallback;
   try{part=Game.apply(d,jumpK,stop,G.drafts.slice());}finally{this.informed=false;}
   part.model=p.model;if(story?.model)part.storyModel=story.model;this.flushNotes(part);
   if(dry){part.twoStep={ms:dry.ms,...(story.fallback?{fallback:true}:{})};if(this.capKey(part)!==dry.caps){part.twoStep.mismatch=true;console.warn('TurnFlow: итоги хода разошлись с расчётом');}}
   if(two)this.toEditor(part);
   if(part.contradictions?.length){step(two?5:4,'Сверяю тексты с картой…');try{await this.fixTexts(part,progress);}catch(e){console.warn('fixTexts',e);}}
   if(two)this.unlabel(part,!!story&&!story.fallback);
   const iss=this.merge([part],base);
   if(typeof WorldSim!=='undefined')WorldSim.dedupe(iss);
   // 2.0 beta 18: the engine's cards in the story's words; little background.
   if(typeof RealHistory!=='undefined')RealHistory.check(iss);
   if(typeof Intent!=='undefined'&&Intent.finalTexts)Intent.finalTexts(iss);
   if(typeof Narrator!=='undefined'&&Narrator.rewrite){try{if(dry&&story&&!story.fallback)Narrator.rewrite(iss,story.data.rewrites,dry.cards);Narrator.trimBackground(iss);}catch(e){console.warn('rewrite',e);}}
   // 2.0 beta 21: a story from the computed facts — its texts and its places only.
   if(dry&&story&&!story.fallback){iss.aiPlaces=true;if(typeof Answers!=='undefined'&&Answers.quiet){try{Answers.quiet(iss);}catch(e){console.warn('quiet',e);}}}
   if(typeof Narrator!=='undefined'){try{iss.narration=await Narrator.write(iss,progress);}catch(e){console.warn('Narrator',e);}}
   // 2.0 beta 20: no repeated world topics; every order answered in the
   // chronicle and in the advisor's report; the hidden ledger remembers.
   if(typeof Narrator!=='undefined'&&Narrator.regionClaims){try{Narrator.regionClaims(iss);if(d&&typeof d.advisor_report==='string')d.advisor_report=Narrator.fixRegions(d.advisor_report);}catch(e){console.warn('regions',e);}}
   if(typeof Ledger!=='undefined'){try{Ledger.dedupe(iss);Answers.cards(iss);Ledger.apply(d.ledger,iss);Ledger.orders(iss);Ledger.remember(iss);Answers.report(iss,d.advisor_report);}catch(e){console.warn('Ledger',e);}}
   // 2.0 beta 18: a plan the player asked for waits for his word in the advisor's chat.
   if(typeof WorldSim!=='undefined'&&WorldSim.requestApprovals){try{WorldSim.requestApprovals(iss);}catch(e){console.warn('approvals',e);}}
   iss.requestedTo=end;iss.stoppedForDiplomacy=jumpK==='e'&&!!((iss.msgs||[]).length||(iss.confs||[]).length);iss.stoppedForEvent=jumpK==='e'&&G.date<end;
   Store.auto();
   // Promised replies are written in the background: the paper opens at once.
   iss.reports=[];
   this.replies=Promise.resolve().then(()=>Game.fulfill()).then(done=>{iss.reports=done||[];Store.auto();if(typeof UI!=='undefined'&&typeof UI.onReplies==='function')UI.onReplies(iss,iss.reports);return iss.reports;}).catch(e=>{console.warn('fulfill',e);return [];});
   return iss;
  }catch(e){G=JSON.parse(JSON.stringify(base));this.reset();G=base;Front._g=null;Combat.invalidate();Store.auto();throw e;}finally{this.running=false;this._pending=[];}
 }
};
