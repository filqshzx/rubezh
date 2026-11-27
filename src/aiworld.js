const AIWorld={
 VERSION:1,
 DIFFICULTY:{
  story:{name:'Сюжетная',text:'Мир поддерживает смелые решения: компетентные исполнители, доступные ресурсы, умеренные издержки. Необычный приказ получает шанс, но успех должен быть объяснён.'},
  normal:{name:'Нормальная',text:'Мир реагирует правдоподобно: разумные планы получают результат, ошибки имеют последствия, противник действует в своих интересах.'},
  hard:{name:'Сложная',text:'Противник компетентен и активен, ресурсы ограничены, проекты дороже и дольше. Неудачи серьёзны, но приказ всегда получает попытку или естественный исход.'},
  extreme:{name:'Экстремальная',text:'Мир суров: сильные противники, дефицит специалистов и ресурсов, долгие проекты, тяжёлые последствия ошибок. Необычные замыслы не запрещаются — они проходят испытание реальностью.'}
 },
 limits:{actions:160,events:32,results:32,markers:12,messages:12,conferences:6,intelligence:8,casualties:40},
 _areas:new Map(),
 _places:null,
 difficulty(diff){return this.DIFFICULTY[diff]||this.DIFFICULTY.normal;},
 isV2(state=G){return state?.v===2;},
 text(v,label,max=4000,empty=true){if(v==null&&empty)return '';if(typeof v!=='string')throw Error(`Ответ ИИ: ${label} должен быть текстом`);const s=v.trim();if(!empty&&!s)throw Error(`Ответ ИИ: пустое поле ${label}`);if(s.length>max)throw Error(`Ответ ИИ: поле ${label} длиннее ${max} знаков`);return s;},
 object(v,label){if(!v||typeof v!=='object'||Array.isArray(v))throw Error(`Ответ ИИ: ${label} должен быть объектом`);return v;},
 array(v,label,max=100){if(!Array.isArray(v))throw Error(`Ответ ИИ: ${label} должен быть массивом`);if(v.length>max)throw Error(`Ответ ИИ: в ${label} больше ${max} элементов`);return v;},
 number(v,label,min=-Infinity,max=Infinity){let n=v;if(typeof v==='string'){const s=v.trim().replace(/[\s_]/g,'').replace(',','.');if(/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(s))n=Number(s);}if(typeof n!=='number'||!Number.isFinite(n)||n<min||n>max)throw Error(`Ответ ИИ: ${label} должно быть числом от ${min} до ${max}`);return n;},
 integer(v,label,min=0,max=1e9){const n=this.number(v,label,min,max);if(!Number.isInteger(n))throw Error(`Ответ ИИ: ${label} должно быть целым числом`);return n;},
 orderRefs(v,count){if(!Array.isArray(v))return [];return [...new Set(v.map(n=>Number(n)).filter(n=>Number.isInteger(n)&&n>=1&&n<=count))];},
 questionTab(v){const s=String(v||'').trim().toLowerCase();if(['operations','programs','resources'].includes(s))return s;if(/program|project|research|science|проект|програм|науч/i.test(s))return 'programs';if(/resource|econom|supply|logistic|ресурс|эконом|снабж/i.test(s))return 'resources';return 'operations';},
 date(v,label,empty=false){const s=this.text(v,label,10,empty);if(!s)return '';if(!/^\d{4}-\d{2}-\d{2}$/.test(s)||!Number.isFinite(D.parse(s).getTime())||D.fmt(D.parse(s))!==s)throw Error(`Ответ ИИ: ${label} имеет некорректную дату`);return s;},
 code(v,label='код страны'){const s=this.text(v,label,5,false).toUpperCase();if(!/^[A-Z]{3,5}$/.test(s))throw Error(`Ответ ИИ: ${label} ${JSON.stringify(s)} должен быть кодом страны из 3–5 латинских букв`);return s;},
 id(v,label='id'){const s=this.text(v,label,64,false);if(!/^[a-zA-Z][a-zA-Z0-9_-]*$/.test(s))throw Error(`Ответ ИИ: ${label} содержит недопустимые символы`);return s;},
 inspect(v,depth=0){if(depth>14)throw Error('Ответ ИИ: слишком глубокая структура');if(v===null||typeof v==='string'||typeof v==='boolean')return;if(typeof v==='number'){if(!Number.isFinite(v))throw Error('Ответ ИИ: найдено бесконечное число');return;}if(Array.isArray(v)){if(v.length>5000)throw Error('Ответ ИИ: слишком большой массив');v.forEach(x=>this.inspect(x,depth+1));return;}if(typeof v==='object'){for(const [k,x]of Object.entries(v)){if(['__proto__','prototype','constructor'].includes(k))throw Error('Ответ ИИ: недопустимое имя поля');this.inspect(x,depth+1);}return;}throw Error('Ответ ИИ: неподдерживаемый тип значения');},
 optionalArray(v,label,max=100){return v==null?[]:this.array(v,label,max);},
 eventRange(from,to,orderCount=0){const days=Math.max(1,D.diff(from,to)),base=days<=10?[3,5]:days<=45?[5,8]:days<=140?[7,11]:[10,16],wanted=Math.min(orderCount,this.limits.events);return {days,min:Math.max(base[0],wanted),max:Math.max(base[1],Math.min(this.limits.events,wanted+2))};},
 known(state,tag,created=new Set()){return Object.hasOwn(state.C||{},tag)||Object.hasOwn(Game.cname||{},tag)||created.has(tag);},
 country(state,tag,created=new Set()){tag=this.code(tag);if(!this.known(state,tag,created))throw Error(`Ответ ИИ: неизвестная страна ${tag}`);if(!Object.hasOwn(state.C,tag))state.C[tag]={name:Game.cname[tag]||tag,col:null,L:'',lt:'Глава государства',img:null,gov:'',s:{},lore:'',persona:'',key:false};return state.C[tag];},
 owner(state,id){return state.own[id]||Game.regById[id].c;},
 region(id){const r=Game.regById[this.text(id,'id региона',32,false)];if(!r)throw Error(`Ответ ИИ: неизвестный регион ${id}`);return r;},
 stat(state,tag,f){const s=state.C[tag]?.s||{};return f==='cur'?(Array.isArray(s.cur)?s.cur[1]:s.cur):s[f];},
 setStat(state,tag,f,v,currency){const s=state.C[tag].s;if(f==='cur')s.cur=[currency||s.cur?.[0]||tag,v];else s[f]=v;},
 addStat(rows,state,tag,f,to,why,from=this.stat(state,tag,f)){const key=tag+':'+f,old=rows.find(r=>r.key===key);if(old){old.to=to;if(why)old.why=why;}else rows.push({key,tag,f,from,to,why});},
 area(id){if(this._areas.has(id))return this._areas.get(id);const r=this.region(id);let km2=0;for(const ring of r.p){let sum=0;const lat=r.p.length?ring[1]:0,k=Math.cos(lat*Math.PI/180)*111.32;for(let i=0,j=ring.length-2;i<ring.length;j=i,i+=2){const x=ring[j]*k,y=ring[j+1]*111.32;sum+=x*ring[i+1]*111.32-ring[i]*k*y;}km2+=Math.abs(sum)/2;}this._areas.set(id,km2);return km2;},
 norm(s){return String(s||'').toLowerCase().replace(/\u0301/g,'').replace(/ё/g,'е').replace(/[іїй]/g,'и').replace(/є/g,'е').replace(/ґ/g,'г').replace(/ы/g,'и').replace(/э/g,'е').replace(/[ьъ'’ʼ`\-\s.]/g,'');},
 placeIndex(){if(this._places)return this._places;const rows=(window.FRONT?.towns||[]).map(t=>({name:t[0],lon:t[1],lat:t[2],pop:t[3],aliases:(t[4]||'').split('|')})),idx=new Map(),norm=s=>this.norm(s);for(const p of rows)for(const a of [p.name,...p.aliases]){const k=norm(a);if(!k)continue;if(!idx.has(k))idx.set(k,[]);idx.get(k).push(p);}return this._places={rows,idx,norm};},
 findPlace(name,lat,lon){const {idx,rows,norm}=this.placeIndex(),raw=String(name||'').trim(),key=norm(raw),near=a=>Math.abs(a.lat-lat)*1.4+Math.abs(a.lon-lon);let list=idx.get(key)||[];if(!list.length){for(const word of raw.split(/[\s,]+/)){const q=idx.get(norm(word));if(q?.length){list=q;break;}}}if(list.length){const p=list.slice().sort((a,b)=>Number.isFinite(lat)&&Number.isFinite(lon)?near(a)-near(b):b.pop-a.pop)[0];return {name:p.name,lon:p.lon,lat:p.lat,pop:p.pop};}if(Number.isFinite(lat)&&Number.isFinite(lon))return {name:raw,lon,lat,pop:0};return null;},
 towns(){return this.placeIndex().rows;},
 cname(state,t){return state.C?.[t]?.name||Game.cname[t]||t;},
 regionCatalog(state=G){return Game.regions.map(r=>`${r.id}=${r.n} (${this.owner(state,r.id)})`).join('; ');},
 facts(state=G){
  const changed=Object.keys(state.own||{}).filter(id=>Game.regById[id]&&state.own[id]!==Game.regById[id].c).map(id=>`${id} ${Game.regById[id].n}: ${this.owner(state,id)}`);
  const contest=Object.keys(state.contest||{}).filter(id=>Game.regById[id]).map(id=>`${id} ${Game.regById[id].n}: наступает ${state.contest[id]}`);
  const countries=Object.entries(state.C||{}).map(([t,c])=>{const s=c.s||{};return `${t} ${c.name}: ${c.lt||''} ${c.L||''}; ВВП ${s.gdp??'—'}, рост ${s.gr??'—'}%, инфляция ${s.inf??'—'}%, безработица ${s.un??'—'}%, курс ${Array.isArray(s.cur)?s.cur[0]+'/'+s.cur[1]:s.cur??'—'}, поддержка ${s.ap??'—'}%, стабильность ${s.st??'—'}`;});
  const procs=(state.procs||[]).map(p=>`${p.id} | ${p.title} | ${p.owner==='ADV'?'Советник':this.cname(state,p.owner)} | ${p.status||'active'} | ${p.progress??0}%${p.eta?' | до '+p.eta:''}${p.spent?' | расход '+p.spent:''}${p.note?' | '+p.note:''}`);
  const resources=Object.entries(state.ai?.resources||{}).map(([tag,r])=>`${this.cname(state,tag)}: боезапас ${r.ammo??'—'}${r.note?' — '+r.note:''}`);
  const damage=Object.entries(state.ai?.damage||{}).flatMap(([tag,rows])=>(rows||[]).map(d=>`${Game.regById[d.region]?.n||d.region} (${this.cname(state,tag)}): снабжение ${Math.round(d.logistics*100)}%, производство ${Math.round(d.production*100)}%${d.note?' — '+d.note:''}`));
  const promises=(state.promises||[]).filter(p=>!p.ok).map(p=>`${p.id||'без id'} | ${p.th} | ${p.from==='ADV'?'Советник':this.cname(state,p.from)} | срок ${p.due} | ${p.about}`);
  const elections=(state.elec||[]).filter(e=>e.date&&e.date>=state.date).map(e=>`${this.cname(state,e.tag)}: ${e.type} — ${e.date}`).slice(0,20);
  return [
   `ДАТА: ${state.date}. Ход: ${state.turn+1}.`,
   `ХРОНИКА: ${String(state.memory||'').slice(-5000)}`,
   `ВОЙНЫ: ${(state.wars||[]).map(w=>`${w.id}: ${w.name}; ${w.a.join('+')} против ${w.b.join('+')}`).join('; ')||'нет'}`,
   `ДОГОВОРЫ: ${(state.pacts||[]).slice(-20).map(p=>`${p.parties.join('+')}: ${p.text}${p.deal?` [исполнение через process ${p.deal}; ${p.kind}; срок ${p.due||'не указан'}${p.end?'; до '+p.end:''}${p.qty?'; объём '+p.qty:''}${p.every?'; каждые '+p.every+' дн.':''}${p.count?'; партий '+p.count:''}]`:''}`).join('; ')||'нет'}`,
   `СТРАНЫ:\n${countries.join('\n')}`,
   `ИЗМЕНЁННЫЙ КОНТРОЛЬ: ${changed.join('; ')||'нет'}`,
   `ОСПАРИВАЕМЫЕ РЕГИОНЫ: ${contest.join('; ')||'нет'}`,
   `ПРОЦЕССЫ:\n${procs.join('\n')||'нет'}`,
   `РЕСУРСЫ: ${resources.join('; ')||'оценок нет'}`,
   `ПОВРЕЖДЕНИЯ: ${damage.join('; ')||'нет'}`,
   `НЕИСПОЛНЕННЫЕ ОБЕЩАНИЯ: ${promises.join('\n')||'нет'}`,
   `ЗАПЛАНИРОВАННЫЕ ВЫБОРЫ: ${elections.join('; ')||'нет'}`,
   `ПОСЛЕДНИЕ СОБЫТИЯ:\n${(state.issues||[]).slice(-2).flatMap(i=>i.events||[]).slice(-14).map(e=>`${e.date} ${e.title}: ${e.text}`).join('\n').slice(-9000)||'нет'}`
  ].join('\n\n');
 },
 schema(state=G){
  const photos=Object.keys(PHOTO_HINT||{}).join(', ');
  const codes=[...new Set([...Object.keys(typeof Game==='undefined'?{}:Game.cname||{}),...Object.keys(state?.C||{})])].sort().join(', ');
  return `Верни ТОЛЬКО JSON без Markdown:
{"v":1,"to":"YYYY-MM-DD","actions":[{"op":"...","why":"краткая причина"}],"story":{"headline":"...","photo":null,"advisor_report":"...","results":[{"n":1,"ok":"успех|частично|провал","title":"...","text":"...","advice":"...","details":"..."}],"events":[{"date":"YYYY-MM-DD","title":"...","text":"2–4 предложения","cause":"...","quote":"...","details":"...","tags":["RUS"],"imp":1|2|3|4|5,"place":{"name":"...","lat":0,"lon":0},"orders":[1]}],"messages":[{"from":"TUR","text":"...","thread":null,"promise":null}],"conferences":[{"title":"...","members":["TUR"],"host":"TUR","text":"..."}],"memory":"сжатая хроника до 4000 знаков","intelligence":[{"id":"intel_1","place":"...","title":"...","text":"...","confidence":"low|medium|high","recommendation":"..."}],"casualties":[{"tag":"RUS","personnel":0}],"equipment_loss":[{"tag":"RUS","tanks":0,"armored":0,"artillery":0,"aircraft":0,"drones":0}],"markers":[{"id":"m1","title":"...","text":"...","lat":0,"lon":0,"region":null,"icon":"war|capture|build|science|politics|economy|diplomacy|disaster|protest","tag":"RUS","tie":"turns:3|war:ID|proc:ID"}],"remove_markers":["m1"],"briefing":[{"role":"army|intel|money|energy|foreign|politics","title":"...","text":"..."}],"questions":[{"text":"...","tab":"operations|programs|resources"}]}}

Коды стран во всех полях tag, owner, by, members, host и message.from: только реальные страны из блока СТРАНЫ, 3–5 латинских букв. Исключение — message.from:"ADV" для советчика. EU, ООН, НАТО и другие организации не являются странами — не используй их как коды; упоминай их в тексте, а в tags/members указывай конкретные участвующие страны.
ДОПУСТИМЫЕ КОДЫ СТРАН: ${codes}.
Все числа в JSON — числа без кавычек, единиц измерения и разделителей разрядов. В values поля gdp указывай в млрд долларов, остальные показатели — в единицах из описания операции.

Допустимые actions (why можно добавлять к любой):
- {"op":"territory.set","id":"ID региона","owner":"КОД"} — окончательная смена владельца целой области.
- {"op":"territory.contest","id":"ID региона","by":"КОД|null"} — кто наступает; null убирает оспаривание.
- {"op":"front.event","date":"YYYY-MM-DD","place":"название","region":"ID|null","lat":0,"lon":0,"by":"КОД","state":"captured|encircled|advancing|combat|retreat|strike"} — событие на карте, НЕ смена владельца. state необязателен: если сомневаешься, укажи combat.
- {"op":"country.stats","tag":"КОД","values":{"gdp":0,"gr":0,"inf":0,"un":0,"cur":0,"ap":0,"st":0},"currency":"RUB","why":"..."} — только изменившиеся поля.
- {"op":"country.leader","tag":"КОД","name":"...","title":"...","why":"..."}
- {"op":"country.profile","tag":"КОД","gov":"...","lore":"...","persona":"...","color":"#RRGGBB"}
- {"op":"country.create","tag":"NEW","name":"...","leader":"...","title":"...","color":"#RRGGBB"}
- {"op":"country.resources","tag":"КОД","ammo":0,"note":"...","damage":[{"region":"ID","logistics":0,"production":0,"note":"..."}]} — оценки 0–1 для logistics/production; это единственный источник ресурсов и восстановления.
- messages: thread — существующий id чата для ответа в группе/советнику; promise — id открытого обещания, срок которого уже наступил.
- {"op":"country.election","tag":"КОД","type":"...","date":"YYYY-MM-DD|null","why":"..."}
- {"op":"war.start","id":"w2","name":"...","a":["RUS"],"b":["UKR"],"start":"YYYY-MM-DD"}
- {"op":"war.end","id":"w2","why":"..."}
- {"op":"pact.add","parties":["RUS","TUR"],"text":"...","date":"YYYY-MM-DD"}
- {"op":"pact.remove","parties":["RUS","TUR"]}
- {"op":"process.upsert","id":"p1","title":"...","owner":"КОД","progress":0,"eta":"YYYY-MM-DD","status":"active|paused|done|failed|cancelled","note":"...","order_n":1,"spent":0} — универсальный проект, операция, реформа или исследование. order_n необязателен: указывай только существующий номер приказа из списка выше, иначе опусти это поле.
Фото: ${photos||'null'}. Координаты: долгота lon, широта lat.`;
 },
 prompt(jumpK,end,state=G){
  const orders=(state.drafts||[]).filter(a=>a.k!=='ev'),plan=this.eventRange(state.date,end,orders.length),days=plan.days,span=`${plan.min}–${plan.max}`,diplo=[];
  for(const th of Object.values(state.threads||{})){if(th.id==='adv')continue;const msgs=th.msgs.filter(m=>m.turn>=state.turn-2).slice(-10);if(msgs.length)diplo.push(`Чат «${th.title}» [${th.id}]: `+msgs.map(m=>`${m.from==='ME'?this.cname(state,state.player)+' (игрок)':m.from==='SYS'?'Система':this.cname(state,m.from)}: ${String(m.text).slice(0,1000)}`).join(' | '));}
  const me=state.C[state.player],keyTags=new Set(['RUS','UKR','BLR','USA','GBR','DEU','FRA','POL','TUR','CHN','IND',state.player]);for(const w of state.wars||[])[...w.a,...w.b].forEach(t=>keyTags.add(t));
  const lore=Object.entries(state.C||{}).filter(([t])=>keyTags.has(t)).map(([t,c])=>`${t} ${c.name}: ${String(c.lore||'').slice(0,900)} Характер: ${String(c.persona||'').slice(0,300)}`).join('\n');
  return `ТЕКУЩАЯ ДАТА: ${state.date}. КОНЕЧНАЯ ДАТА: ${end}. Период: ${days} дн. Игрок: ${this.cname(state,state.player)}, ${me.lt} ${me.L}.
СЛОЖНОСТЬ: ${this.difficulty(state.diff).name.toUpperCase()}. ${this.difficulty(state.diff).text}

Ты — единственный автор мира и выпуска газеты в пошаговой альтернативной истории. Игрок управляет только страной ${this.cname(state,state.player)}; остальные страны веди самостоятельно, последовательно и в своих интересах. История после 24.02.2022 не предопределена: реальные знания используй для правдоподобия, а не как сценарий.
ГЛАВНОЕ: каждый приказ игрока истолкуй и проведи через действия, процессы, события и results. Не отклоняй приказ лишь потому, что для него нет стандартной операции. Необычное решение может стать проектом, попыткой, частичным результатом или естественной неудачей. На высокой сложности оно тоже получает попытку: описывай препятствия, расходы, сроки и реалистичный исход, а не отказ по формальному признаку.
Не принимай за игрока новые решения его страны: только исполняй его текущие и прошлые приказы. Реакции рынков, общества, противника и вынужденные последствия допустимы. Если игроку нужен дипломатический выбор, отправь message или conference, но не решай за него.
Обещания из чата с наступившим сроком выполни в этом ходе через messages с thread и promise (id из блока обещаний). Советчик пишет в thread "adv" от ADV. Не выполненное обещание оставь открытым и объясни задержку фактами.
КАК ПИСАТЬ ИСТОРИЮ:
- Ты автор альтернативной истории, а не отчёт исполнителя. Читатель должен увидеть, как слова игрока превращаются в живые события, а не прочитать «проект придумывается, готовность 50%».
- Для каждого приказа придумай собственную сцену: конкретное место, название проекта или операции, исполнители, их метод, препятствие, наблюдаемый результат и последствие. Детали должны логически следовать именно из слов игрока.
- Покажи цепочку «начало → работа → проблема или неожиданное решение → итог». Не выдавай анонс за свершившийся факт и не объявляй полный успех, если выполнена только часть.
- Пример нужной конкретики: приказу о средстве против беспилотников недостаточно сказать, что оно разрабатывается. Расскажи, где изучают захваченные БПЛА, какие слабые места ищут, как называют проект, что уже собрали, как испытывают и чего пока не умеет прототип. Такой уровень деталей нужен и для реформ, переговоров, экономики и военных операций.
- Не делай все приказы одинаковыми. Исследование, указ, сделка, поездка, забастовка и наступление требуют разных участников, мест, диалогов и последствий.
- Связывай события с прошлой хроникой и самостоятельной жизнью других стран. Один приказ может вызвать реакцию противника, рынка, союзника или общества.
- progress и status — техническое состояние проекта, а не рассказ. Проценты могут появиться только рядом с конкретным объяснением сделанного.
- Названия проектов, подразделений и вымышленных специалистов придумывай свободно. Реальных руководителей стран не выдумывай и не меняй без country.leader.
Карта областная: Game.owner — единственный контроль. Для смены владельца обязателен territory.set; front.event сам territory не меняет. Страны без административного деления имеют цельный id. Для разделённых стран используй только leaf-id из каталога, не код страны.
Каждый ход обновляй все активные процессы. Проект без завершения сохраняй active с новым progress, eta и note. Естественный провал оформляй status failed и объясняй в events/results. Не обнуляй старые процессы и не начинай уже действующий проект заново.
Приказы игрока (n — индекс в этом списке; сохраняй смысл и составные части):
${orders.length?orders.map((a,i)=>`${i+1}. ${String(a.t).slice(0,3000)}`).join('\n'):'Приказов нет; мир продолжает существующие процессы и собственную жизнь.'}
Ссылки orders, order_n и results.n — только целые номера из этого списка (1…${orders.length}). Если приказов нет, не указывай ссылки. Лишние или нечисловые ссылки не нужны.
Переписка игрока с другими странами:\n${diplo.join('\n\n').slice(-7000)||'нет'}
Краткие сведения о ключевых странах:\n${lore}

${this.facts(state)}

КАТАЛОГ РЕГИОНОВ (id=название (текущий владелец)); используй эти id буквально:
${this.regionCatalog(state)}

ТРЕБОВАНИЯ К ВЫПУСКУ:
- to — дата внутри периода ${state.date}…${end}; для обычного хода используй ${end}.
- Событий: ${span} значимых, на датах периода. Это свершившиеся факты с последствиями, не анонсы. Для каждого нового приказа укажи отдельное событие с orders:[n]; одна карточка не заменяет сцены разных приказов и не объединяет несколько приказов. Событие должно показывать конкретную сцену из приказа, а не только его статус. Не дублируй один исход несколькими карточками и не выдавай за разные события почти одинаковый текст.
- У события каждого приказа обязательны place, cause, quote и details. cause объясняет причину, а не звучит как «Приказ №1». quote содержит участника и реплику. details добавляет техническую, организационную или человеческую подробность. Текст такой сцены — не менее 320 знаков; текст обычного события — не менее 220.
- results: ровно одна содержательная карточка по каждому новому приказу с его n. Успех, частичный результат и провал объясни конкретно: что сделано, кем, где, каким способом, что помешало или получилось и чем положение изменилось. Текст результата — не менее 280 знаков, details — не менее 60; title не должен быть «Итог приказа» или «Приказ принят». Перед ответом сверь все номера приказов с событиями и results.
- Меняй статистику правдоподобно через country.stats. В тексте событий не публикуй секретные оценки поддержки и стабильности.
- Потери участников текущих боёв оцени в casualties/equipment_loss; разведдонесения — только в intelligence.
- memory обновляй как сжатую хронику всей партии, а не только этого хода.
- Пиши по-русски, живо и конкретно. Не упоминай клетки, проверки, внутренние id и устройство игры.
- Событие — 3–6 предложений, результат — 3–6 предложений. Каждое предложение добавляет новый факт: место, участника, действие, техническую или организационную деталь либо последствие. Не заменяй конкретику словами «успешно», «активно» и «в рамках проекта». Не повторяй один и тот же исход в событиях, results, advisor_report и memory.
- Необязательные cause, quote и details используй только по делу: причинная связь, одна выразительная реплика участника или конкретная техническая/организационная подробность. Не заполняй их формальными фразами. Для события приказа эти поля обязательны и должны быть содержательными.
- questions.tab — только operations, programs или resources. Если не уверен, используй operations.

${this.schema(state)}`;
 },
 validate(data){this.inspect(data);data=this.object(data,'корневой объект');if(this.integer(data.v,'версия контракта',1,1)!==1)throw Error('Ответ ИИ: неверная версия');this.date(data.to,'to',true);data.actions=this.optionalArray(data.actions,'actions',this.limits.actions);data.story=this.object(data.story,'story');return data;},
 sanitize(data,state,orders){
  const created=new Set();
  for(const a of data.actions)if(a&&typeof a==='object'&&a.op==='country.create'){try{created.add(this.code(a.tag));}catch(_){}}
  const code=v=>{try{return this.code(v);}catch(_){return null;}},known=v=>{const tag=code(v);return tag&&this.known(state,tag,created)?tag:null;};
  data.actions=data.actions.filter(a=>{
   if(!a||typeof a!=='object'||Array.isArray(a))return true;
   const op=String(a.op||'').trim();
   if(['territory.set','front.event','country.stats','country.leader','country.profile','country.resources','country.election'].includes(op)){const tag=known(op==='territory.set'?a.owner:op==='front.event'?a.by:a.tag);if(!tag)return false;if(op==='territory.set')a.owner=tag;else if(op==='front.event')a.by=tag;else a.tag=tag;
    if(op==='country.stats'){const values=this.object(a.values,'values'),clean={},ranges={gdp:[0,1e9],gr:[-100,100],inf:[-100,1e7],un:[0,100],cur:[1e-9,1e12],ap:[0,100],st:[0,100]};for(const [f,v]of Object.entries(values)){if(!ranges[f])continue;try{clean[f]=this.number(v,f,...ranges[f]);}catch(_){}}if(!Object.keys(clean).length)return false;a.values=clean;}
   }
   else if(op==='territory.contest'&&a.by!=null){const tag=known(a.by);if(!tag)return false;a.by=tag;}
   else if(op==='country.create'){const tag=code(a.tag);if(!tag)return false;a.tag=tag;}
   else if(op==='war.start'){if(Array.isArray(a.a))a.a=a.a.map(known).filter(Boolean);if(Array.isArray(a.b))a.b=a.b.map(known).filter(Boolean);if(!a.a?.length||!a.b?.length)return false;}
   else if(op==='pact.add'||op==='pact.remove'){if(Array.isArray(a.parties))a.parties=a.parties.map(known).filter(Boolean);if((a.parties?.length||0)<(op==='pact.add'?2:1))return false;}
   else if(op==='process.upsert'&&a.owner!=null){const tag=known(a.owner);if(tag)a.owner=tag;else if((state.procs||[]).some(p=>p.id===a.id))delete a.owner;else return false;}
   return true;
  });
  const story=data.story;
  if(Array.isArray(story.events))for(const e of story.events)if(e&&typeof e==='object'){
   if(Array.isArray(e.tags))e.tags=[...new Set(e.tags.map(known).filter(Boolean))];
   e.orders=this.orderRefs(e.orders,orders.length);
  }
  if(Array.isArray(story.questions))story.questions=story.questions.filter(q=>q&&typeof q==='object'&&typeof q.text==='string'&&q.text.trim()).map(q=>({...q,tab:this.questionTab(q.tab)}));
  if(Array.isArray(story.conferences))
   story.conferences=story.conferences.filter(c=>{
    if(!c||typeof c!=='object'||!Array.isArray(c.members))return true;
    c.members=[...new Set(c.members.map(known).filter(t=>t&&t!==state.player))];
    if(!c.members.length)return false;
    c.host=known(c.host)||c.members[0];
    return true;
   });
  if(Array.isArray(story.messages))story.messages=story.messages.filter(m=>{
   if(!m||typeof m!=='object')return false;
   const tag=m.from==='ADV'?'ADV':known(m.from);if(!tag||tag===state.player)return false;
   if(m.promise!=null){const thread=m.thread==null?(tag==='ADV'?'adv':'c_'+tag):m.thread,due=this.date(data.to,'to',true);if(!(state.promises||[]).some(p=>p.id===m.promise&&p.th===thread&&p.from===tag&&!p.ok&&p.due<=due))delete m.promise;}
   return true;
  });
  for(const key of ['casualties','equipment_loss'])if(Array.isArray(story[key]))story[key]=story[key].filter(row=>row&&typeof row==='object'&&!!known(row.tag));
  if(Array.isArray(story.markers))for(const m of story.markers)if(m&&typeof m==='object'){
   if(m.tag!=null&&!known(m.tag))delete m.tag;
   if(!['war','capture','build','science','politics','economy','diplomacy','disaster','protest'].includes(m.icon))m.icon='politics';
  }
  return data;
 },
 storyCoverage(story,orders,from,to){
  const events=this.optionalArray(story.events,'story.events',this.limits.events),plan=this.eventRange(from,to,orders.length);
  if(events.length<plan.min)throw Error(`Ответ ИИ: нужно не менее ${plan.min} событий за период, получено ${events.length}`);
  if(!orders.length)return;
  const linked=events.filter(e=>e&&typeof e==='object'&&!Array.isArray(e)&&this.orderRefs(e.orders,orders.length).length);
  if(linked.length<orders.length)throw Error(`Ответ ИИ: для ${orders.length} приказов нужно не менее ${orders.length} связанных событий, получено ${linked.length}`);
  const covered=new Set(),eventSeen=new Set();
  for(const e of linked){
   const refs=this.orderRefs(e.orders,orders.length);
   if(refs.length!==1)throw Error('Ответ ИИ: одна карточка должна показывать сцену только одного приказа');
   const n=refs[0];
   if(eventSeen.has(n))throw Error(`Ответ ИИ: повтор события приказа ${n}`);
   eventSeen.add(n);covered.add(n);
  }
  const missingEvents=orders.map((_,i)=>i+1).filter(n=>!covered.has(n));
  if(missingEvents.length)throw Error(`Ответ ИИ: нет событий для приказов ${missingEvents.join(', ')}`);
  const seen=new Set();
  for(const raw of this.optionalArray(story.results,'story.results',this.limits.results)){
   const r=this.object(raw,'result'),n=Number(r.n);
   if(!Number.isInteger(n)||n<1||n>orders.length)throw Error(`Ответ ИИ: результат ссылается на несуществующий приказ ${String(r.n)}`);
   if(seen.has(n))throw Error(`Ответ ИИ: повтор результата приказа ${n}`);
   if(typeof r.text!=='string'||!r.text.trim()||/^Структурированный результат по этому приказу не указан\./.test(r.text.trim()))throw Error(`Ответ ИИ: результат приказа ${n} не содержит итога`);
   seen.add(n);
  }
  const missingResults=orders.map((_,i)=>i+1).filter(n=>!seen.has(n));
  if(missingResults.length)throw Error(`Ответ ИИ: нет результатов для приказов ${missingResults.join(', ')}`);
 },
 storyWords(value){
  const stop=new Set(['этот','эта','эти','который','которая','которые','чтобы','потому','также','более','менее','после','перед','между','через','внутри','ранее','позже','теперь','здесь','там','очень','только','уже','ещё','еще','может','могут','должен','должна','должны','были','была','было','есть','быть','его','её','ее','их','мой','ваш','наш','проект','проекта','приказ','приказа','решение','решения','работа','работы','исполнитель','исполнители','система','системы','страна','страны','период','периода','процесс','процесса','результат','результата','событие','события','успешно','активно','начать','начали','продолжить','продолжили','получить','получен','получено','завершить','завершили','зафиксировать','зафиксировали','значительный','содержательный','конкретный','новый','нового','новая','новые','итог','итоги','ход','хода','время','времени','рамках','результате','итоге','связи','порядке','целом','данный','данные','определить','определено','принять','принято','сделать','сделано','провести','проведено']);
  return [...new Set(String(value||'').toLowerCase().replace(/ё/g,'е').match(/[a-zа-я][a-zа-я0-9-]{3,}/g)||[])].filter(w=>!stop.has(w));
 },
 storyKey(value){return this.norm(String(value||'')).replace(/[^a-z0-9а-яё]+/g,'');},
 storySimilarity(a,b){
  const left=new Set(a),right=new Set(b),union=new Set([...left,...right]);
  if(!union.size)return 0;
  return [...left].filter(w=>right.has(w)).length/union.size;
 },
 storyQuality(story,orders,from,to){
  this.storyCoverage(story,orders,from,to);
  const events=this.optionalArray(story.events,'story.events',this.limits.events),titles=new Set(),texts=new Set(),prior=[];
  for(const [i,raw] of events.entries()){
   const e=this.object(raw,`событие ${i+1}`),refs=this.orderRefs(e.orders,orders.length),linkedOrder=refs[0]||0;
   const text=this.text(e.text,`текст события ${i+1}`,6000,false),title=this.text(e.title,`заголовок события ${i+1}`,240,false);
   const titleKey=this.storyKey(title),textKey=this.storyKey(text);
   if(titleKey&&titles.has(titleKey))throw Error(`Ответ ИИ: события ${i+1} и другое имеют одинаковый заголовок`);
   if(textKey&&texts.has(textKey))throw Error(`Ответ ИИ: событие ${i+1} повторяет другой текст`);
   titles.add(titleKey);texts.add(textKey);
   const words=this.storyWords([title,text,e.details,e.cause].join(' '));
   if(linkedOrder){
    if(text.length<320)throw Error(`Ответ ИИ: событие приказа ${linkedOrder} слишком короткое (${text.length} знаков), нужна конкретная сцена не менее 320`);
    if(words.length<10)throw Error(`Ответ ИИ: событие приказа ${linkedOrder} содержит слишком мало конкретных деталей`);
    if(!e.place||typeof e.place==='object'&&!String(e.place.name||'').trim()||typeof e.place==='string'&&!e.place.trim())throw Error(`Ответ ИИ: у события приказа ${linkedOrder} не указано место`);
    const cause=this.text(e.cause,`причина события приказа ${linkedOrder}`,800,false);
    if(cause.length<20||/^(?:по\s+)?(?:приказ\w*\s*)(?:игрока\s*)?(?:№\s*)?\d+[.!]?$/i.test(cause.trim()))throw Error(`Ответ ИИ: причина события приказа ${linkedOrder} должна объяснять связь, а не повторять номер приказа`);
    const quote=this.text(e.quote,`реплика события приказа ${linkedOrder}`,1200,false);
    if(quote.length<15||!/^[^:\n]{2,100}:\s*\S/.test(quote))throw Error(`Ответ ИИ: реплика события приказа ${linkedOrder} должна быть с указанием участника`);
    const details=this.text(e.details,`подробности события приказа ${linkedOrder}`,4000,false);
    if(details.length<60)throw Error(`Ответ ИИ: подробности события приказа ${linkedOrder} слишком короткие`);
   }else if(text.length<220||words.length<6)throw Error(`Ответ ИИ: событие ${i+1} выглядит пустой сводкой, добавьте участников и последствия`);
   const wordsNow=this.storyWords(title+' '+text),label=linkedOrder?`приказа ${linkedOrder}`:String(i+1);
   for(const prev of prior)if(this.storySimilarity(wordsNow,prev.words)>.72)throw Error(`Ответ ИИ: события ${prev.label} и ${label} почти одинаковы`);
   prior.push({label,words:wordsNow});
  }
  if(!orders.length)return;
  const resultTexts=new Set();
  for(const raw of this.optionalArray(story.results,'story.results',this.limits.results)){
   const r=this.object(raw,'result'),n=Number(r.n),text=this.text(r.text,`текст результата приказа ${n}`,5000,false),details=this.text(r.details,`подробности результата приказа ${n}`,3000,false),title=this.text(r.title,`заголовок результата приказа ${n}`,240,true)||'Итог приказа';
   if(text.length<280)throw Error(`Ответ ИИ: результат приказа ${n} слишком короткий (${text.length} знаков), нужен итог не менее 280`);
   if(details.length<60)throw Error(`Ответ ИИ: результат приказа ${n} не содержит конкретных подробностей`);
   if(this.storyWords(text+' '+details).length<10)throw Error(`Ответ ИИ: результат приказа ${n} содержит слишком мало конкретных деталей`);
   if(/^(?:итог|результат|выполнение|продолжение|проект|операция|событие|приказ)(?:\s+(?:приказа|проекта|операции))?\s*(?:№\s*)?\d*$/i.test(title.trim()))throw Error(`Ответ ИИ: заголовок результата приказа ${n} слишком общий`);
   const textKey=this.storyKey(text);
   if(resultTexts.has(textKey)||texts.has(textKey))throw Error(`Ответ ИИ: результат приказа ${n} повторяет другой итог или событие`);
   resultTexts.add(textKey);
  }
 },
 storyRepairPrompt(data,orders,from,to,problem){
  const plan=this.eventRange(from,to,orders.length),codes=[...new Set([...Object.keys(Game.cname||{}),...Object.keys(G.C||{})])].sort().join(', ');
  return `Ты — редактор выпуска альтернативной истории. Основной ход уже рассчитан, но его события и результаты не прошли проверку: ${problem}
Перепиши ТОЛЬКО events и results. Не меняй действия, статистику, процессы, карту и дату хода. Верни ТОЛЬКО JSON:
{"events":[{"date":"YYYY-MM-DD","title":"конкретный заголовок","text":"живая сцена","cause":"объяснение причины","quote":"Участник или должность: точная реплика","details":"техническая или организационная подробность","tags":["RUS"],"imp":2,"place":{"name":"Место","lat":0,"lon":0},"orders":[1]}],"results":[{"n":1,"ok":"успех|частично|провал|ошибка","title":"конкретный итог","text":"подробный результат","advice":"необязательный совет","details":"конкретные подробности"}]}

ПЕРИОД: ${from}…${to}. СОБЫТИЙ: ${plan.min}–${plan.max}. ДАТЫ ТОЛЬКО ВНУТРИ ПЕРИОДА.
КОДЫ СТРАН ДЛЯ tags: ${codes}.
${orders.length?'ПРИКАЗЫ, КАЖДЫЙ ИЗ КОТОРЫХ ОБЯЗАН ПОЛУЧИТЬ СВОЮ СЦЕНУ И РЕЗУЛЬТАТ:\n'+orders.map((a,i)=>`${i+1}. ${String(a.t).slice(0,3000)}`).join('\n'):'НОВЫХ ПРИКАЗОВ НЕТ. РАССКАЖИ О ДЕЙСТВИЯХ ДРУГИХ СТРАН, ПРОЦЕССАХ И ПОСЛЕДСТВИЯХ.'}

ЖЁСТКИЕ ТРЕБОВАНИЯ:
- Ровно одно событие orders:[n] для каждого приказа n и ровно один result с этим n. Одна карточка не объединяет разные приказы.
- Событие приказа: не менее 320 знаков; место; содержательная cause; quote с участником; details не менее 60 знаков.
- Результат приказа: не менее 280 знаков; details не менее 60 знаков; title не «Итог приказа» или «Приказ принят».
- Обычное событие: не менее 220 знаков, конкретные участники и последствия.
- Сцена строится из слов приказа: место, проект/операция, исполнители, метод, препятствие, наблюдаемый результат, последствие. Не пиши «приказ выполнен», «проект разрабатывается», «готовность 50%» без фактов.
- Все события получают разных участников, места, методы, реплики и последствия. Заголовки и тексты не повторяются, сцены не отличаются одной заменённой страной.
- Сохраняй факты черновика и рассчитанных действий. Не объявляй успех, который не подтверждён действиями. Не выдумывай решения игрока.

ФАКТЫ МИРА:
${this.facts(G)}

ДЕЙСТВИЯ ОСНОВНОГО ХОДА:
${JSON.stringify(data.actions||[]).slice(0,18000)}

ЧЕРНОВИК СОБЫТИЙ И РЕЗУЛЬТАТОВ:
${JSON.stringify({events:data.story?.events||[],results:data.story?.results||[]}).slice(0,18000)}`;
 },
 marker(state,m,created){m=this.object(m,'метка');const id=this.id(m.id,'id метки'),title=this.text(m.title,'заголовок метки',120,false),text=this.text(m.text,'текст метки',700),lat=this.number(m.lat,'lat',-90,90),lon=this.number(m.lon,'lon',-180,180),icon=this.text(m.icon,'icon',20,false);if(!['war','capture','build','science','politics','economy','diplomacy','disaster','protest'].includes(icon))throw Error('Ответ ИИ: неизвестная иконка метки');const out={id,title,text,lat,lon,icon,region:m.region?this.region(m.region).id:null,tag:m.tag?this.code(m.tag):null,issue:state.issues.length+1};if(m.tag)this.country(state,out.tag,created);if(typeof m.tie==='string'&&m.tie.trim()){const tie=this.text(m.tie,'tie',80,false),parts=tie.split(':');if(parts[0]==='turns'){const n=+parts[1];if(Number.isInteger(n)&&n>=1&&n<=1000){out.tie=tie;out.until=state.turn+n;}}else if(parts[0]==='war'){if((state.wars||[]).some(w=>w.id===parts[1]))out.tie=tie;}else if(parts[0]==='proc'){if((state.procs||[]).some(p=>p.id===parts[1]&&!['done','failed','cancelled'].includes(p.status)))out.tie=tie;}}return out;},
 event(state,e,to,created,orderCount=this.limits.results){e=this.object(e,'событие');const date=this.date(e.date,'дата события',true);if(date<state.date||date>to)throw Error('Ответ ИИ: событие вне периода');const title=this.text(e.title,'заголовок события',240,false),text=this.text(e.text,'текст события',6000,false),tags=this.array(e.tags,'tags события',8).map(t=>{const tag=this.code(t);this.country(state,tag,created);return tag;});let place=null;if(e.place!=null){const raw=typeof e.place==='string'?{name:e.place}:this.object(e.place,'place'),name=this.text(raw.name,'название места',120),lat=raw.lat==null?null:this.number(raw.lat,'lat места',-90,90),lon=raw.lon==null?null:this.number(raw.lon,'lon места',-180,180),found=name?this.findPlace(name,lat,lon):null;place=found?{...found,name:name||found.name}:lat!=null&&lon!=null?{name,lat,lon,pop:0}:name?{name}:null;}const out={date,title,text,tags,imp:this.integer(e.imp??1,'imp',1,5),orders:this.orderRefs(e.orders,orderCount),place};if(e.cause!=null)out.cause=this.text(e.cause,'причина события',800,true);if(e.quote!=null)out.quote=this.text(e.quote,'реплика события',1200,true);if(e.details!=null)out.details=this.text(e.details,'подробности события',4000,true);return out;},
 apply(state,data,orders=[],options={}){
  data=this.validate(data);state=this.object(state,'состояние');orders=this.array(orders,'приказы игрока',this.limits.results);data=this.sanitize(data,state,orders);const from=state.date,to=this.date(data.to,'to',true),created=new Set(data.actions.filter(a=>a?.op==='country.create').map(a=>this.code(a.tag)));
  if(to<from||to>state._turnEnd)throw Error('Ответ ИИ: дата хода вне выбранного периода');
  if(options.coverage!==false)this.storyCoverage(data.story,orders,from,to);
  const before=new Map(Game.regions.map(r=>[r.id,this.owner(state,r.id)])),stats=[],terr=[],front=[],lead=[],procCompleted=new Set(),made=new Set();
  state.ai={resources:state.ai?.resources&&typeof state.ai.resources==='object'?state.ai.resources:{},damage:state.ai?.damage&&typeof state.ai.damage==='object'?state.ai.damage:{}};
  state.C=state.C||{};state.threads=state.threads||{};state.procs=state.procs||[];state.pacts=state.pacts||[];state.wars=state.wars||[];state.promises=state.promises||[];
  const ensure=tag=>this.country(state,tag,created);
  for(const raw of data.actions){
   if(!raw||typeof raw!=='object'||Array.isArray(raw)||typeof raw.op!=='string'||!raw.op.trim())continue;
   const a=raw,op=this.text(a.op,'op',40,false),why=this.text(a.why,'why',1200);
   if(op==='territory.set'){const id=this.region(a.id).id,owner=this.code(a.owner);ensure(owner);const old=this.owner(state,id);state.own[id]=owner;if(old!==owner)terr.push({id,from:old,to:owner,why});}
   else if(op==='territory.contest'){const id=this.region(a.id).id;if(a.by==null)delete state.contest[id];else{const by=this.code(a.by);ensure(by);state.contest[id]=by;}}
   else if(op==='front.event'){const date=this.date(a.date,'дата front.event',true)||to;if(date<from||date>to)throw Error('Ответ ИИ: front.event вне периода');const by=this.code(a.by);ensure(by);const rawStatus=String(a.state||'').slice(0,20).toLowerCase(),status=['captured','encircled','advancing','combat','retreat','strike'].includes(rawStatus)?rawStatus:'combat';const place=this.text(a.place,'место события',160,false);front.push({date,place,n:place,region:a.region?this.region(a.region).id:null,lat:a.lat==null?null:this.number(a.lat,'lat',-90,90),lon:a.lon==null?null:this.number(a.lon,'lon',-180,180),by,state:status,type:a.type?this.text(a.type,'type',30):status==='captured'?'capture':status,from:a.from?this.text(a.from,'from',160):null});}
   else if(op==='country.stats'){const tag=this.code(a.tag),c=ensure(tag),values=this.object(a.values,'values'),currency=a.currency?this.text(a.currency,'currency',8,false):c.s.cur?.[0];for(const [f,v]of Object.entries(values)){if(!['gdp','gr','inf','un','cur','ap','st'].includes(f))continue;const range={gdp:[0,1e9],gr:[-100,100],inf:[-100,1e7],un:[0,100],cur:[1e-9,1e12],ap:[0,100],st:[0,100]}[f],n=this.number(v,f,...range),old=this.stat(state,tag,f);this.setStat(state,tag,f,n,currency);if(old!==n)this.addStat(stats,state,tag,f,n,why,old);}}
   else if(op==='country.leader'){const tag=this.code(a.tag),c=ensure(tag),name=this.text(a.name,'имя лидера',160,false),title=this.text(a.title,'титул лидера',120,true)||c.lt;lead.push({tag,from:c.L||'',to:name,why});c.L=name;c.lt=title;c.img=typeof Portraits!=='undefined'?Portraits.keyFor(name):null;}
   else if(op==='country.profile'){const tag=this.code(a.tag),c=ensure(tag);if(a.gov!=null)c.gov=this.text(a.gov,'gov',400);if(a.lore!=null)c.lore=this.text(a.lore,'lore',3000);if(a.persona!=null)c.persona=this.text(a.persona,'persona',1200);if(a.color!=null){const color=this.text(a.color,'color',7,false);if(!/^#[0-9a-f]{6}$/i.test(color))throw Error('Ответ ИИ: цвет должен быть #RRGGBB');c.col=color;}}
   else if(op==='country.create'){const tag=this.code(a.tag),name=this.text(a.name,'название страны',160,false);if(made.has(tag)||Object.hasOwn(state.C,tag)||Object.hasOwn(Game.cname||{},tag))throw Error(`Ответ ИИ: страна ${tag} уже существует`);const color=a.color==null?null:this.text(a.color,'color',7,false);if(color&&!/^#[0-9a-f]{6}$/i.test(color))throw Error('Ответ ИИ: цвет должен быть #RRGGBB');state.C[tag]={name,col:color,L:this.text(a.leader,'лидер',160),lt:this.text(a.title,'титул',120)||'Глава государства',img:null,gov:'',s:{},lore:'',persona:'',key:false};made.add(tag);}
   else if(op==='country.resources'){const tag=this.code(a.tag);ensure(tag);const old=state.ai.resources[tag]||{},ammo=a.ammo==null?old.ammo:this.number(a.ammo,'ammo',0,100000);state.ai.resources[tag]={ammo,note:a.note==null?old.note||'':this.text(a.note,'note',1000)};if(a.damage!=null){state.ai.damage[tag]=this.array(a.damage,'damage',40).map(d=>{d=this.object(d,'damage');return {region:this.region(d.region).id,logistics:this.number(d.logistics,'logistics',0,1),production:this.number(d.production,'production',0,1),note:this.text(d.note,'note',500)};});}}
   else if(op==='country.election'){const tag=this.code(a.tag);ensure(tag);const type=this.text(a.type,'тип выборов',240,false),date=a.date==null?'':this.date(a.date,'дата выборов',true);if(date&&date<from)throw Error('Ответ ИИ: дата выборов в прошлом');const old=(state.elec||[]).find(e=>e.tag===tag&&e.type===type);if(old){old.date=date||null;old.why=why;}else state.elec.push({tag,type,date:date||null,why});}
   else if(op==='war.start'){const id=this.id(a.id,'id войны');if((state.wars||[]).some(w=>w.id===id))throw Error('Ответ ИИ: война с таким id уже существует');const aside=this.array(a.a,'a',20).map(t=>this.code(t)),bside=this.array(a.b,'b',20).map(t=>this.code(t));if(!aside.length||!bside.length||aside.some(t=>bside.includes(t)))throw Error('Ответ ИИ: неверные стороны войны');[...aside,...bside].forEach(ensure);const start=this.date(a.start,'начало войны',true)||to;if(start<from||start>to)throw Error('Ответ ИИ: начало войны вне периода');state.wars.push({id,name:this.text(a.name,'название войны',240,false),a:[...new Set(aside)],b:[...new Set(bside)],start});}
   else if(op==='war.end'){const id=this.id(a.id,'id войны'),w=(state.wars||[]).find(w=>w.id===id);if(!w)throw Error('Ответ ИИ: неизвестная война');state.warHistory=state.warHistory||[];state.warHistory.push({...w,end:to,why});state.wars=state.wars.filter(x=>x.id!==id);}
   else if(op==='pact.add'){const parties=this.array(a.parties,'parties',20).map(t=>this.code(t));if(parties.length<2)throw Error('Ответ ИИ: договор требует две стороны');parties.forEach(ensure);const date=this.date(a.date,'дата договора',true)||to;if(date<from||date>to)throw Error('Ответ ИИ: дата договора вне периода');state.pacts.push({parties:[...new Set(parties)],text:this.text(a.text,'текст договора',1500,false),date});}
   else if(op==='pact.remove'){const parties=this.array(a.parties,'parties',20).map(t=>this.code(t)).sort().join('|');state.pacts=state.pacts.filter(p=>p.parties.slice().sort().join('|')!==parties);}
   else if(op==='process.upsert'){const id=this.id(a.id,'id процесса');let p=(state.procs||[]).find(p=>p.id===id);const wasTerminal=!!p&&['done','failed','cancelled'].includes(p.status);if(!p){const owner=this.code(a.owner,'владелец процесса');ensure(owner);p={id,title:this.text(a.title,'название процесса',300,false),owner,start:from,progress:0,eta:'',status:'active',note:'',spent:0};state.procs.push(p);}else{if(a.title!=null)p.title=this.text(a.title,'название процесса',300,false);if(a.owner!=null){const owner=this.code(a.owner,'владелец процесса');ensure(owner);p.owner=owner;}}if(a.progress!=null)p.progress=this.number(a.progress,'progress',0,100);if(a.eta!=null)p.eta=a.eta===''?'':this.date(a.eta,'eta',true);if(a.status!=null){const status=this.text(a.status,'status',20,false);if(!['active','paused','done','failed','cancelled'].includes(status))throw Error('Ответ ИИ: неизвестный статус процесса');p.status=status;if(!['done','failed','cancelled'].includes(status))delete p.end;}if(a.note!=null)p.note=this.text(a.note,'note',2500);if(a.spent!=null)p.spent=this.number(a.spent,'spent',0,1e9);if(a.order_n!=null){const n=Number(a.order_n);if(Number.isInteger(n)&&n>=1&&n<=orders.length)p.order_n=n;}if(['done','failed','cancelled'].includes(p.status)){p.end=to;state.procHistory=state.procHistory||[];const old=state.procHistory.findIndex(x=>x.id===p.id);const row={...p};if(old>=0)state.procHistory[old]=row;else state.procHistory.push(row);if(!wasTerminal)procCompleted.add(id);}}
   else throw Error(`Ответ ИИ: неизвестная операция ${op}`);
  }
  const procDone=[...procCompleted].map(id=>state.procs.find(p=>p.id===id)).filter(p=>p&&['done','failed','cancelled'].includes(p.status)).map(p=>({...p}));
  const story=this.object(data.story,'story'),n=state.issues.length+1,events=this.optionalArray(story.events,'story.events',this.limits.events).map(e=>this.event(state,e,to,created,orders.length)),headline=this.text(story.headline,'headline',300,true)||'Итоги периода',photo=story.photo&&Object.hasOwn(PHOTO_HINT||{},story.photo)?story.photo:null,advisor=this.text(story.advisor_report,'advisor_report',8000),memory=this.text(story.memory,'memory',4000,true)||state.memory;
  const resultsSeen=new Set(),results=[];
  for(const raw of this.optionalArray(story.results,'story.results',this.limits.results)){
  const r=this.object(raw,'result'),nn=Number(r.n);if(!Number.isInteger(nn)||nn<1||nn>orders.length||resultsSeen.has(nn))continue;resultsSeen.add(nn);
  const ok=this.text(r.ok,'ok',20,false);if(!['успех','частично','провал','ошибка'].includes(ok))throw Error('Ответ ИИ: неизвестный результат приказа');results.push({n:nn,part:r.part==null?null:this.integer(r.part,'part',1,50),ok,title:this.text(r.title,'title результата',240,true)||'Итог приказа',text:this.text(r.text,'text результата',5000,true),advice:this.text(r.advice,'advice',2500),details:this.text(r.details,'details',3000)});
 }
  const remove=this.optionalArray(story.remove_markers,'story.remove_markers',this.limits.markers).map(id=>this.id(id,'id метки'));state.marks=(state.marks||[]).filter(m=>!remove.includes(m.id));
  for(const m of this.optionalArray(story.markers,'story.markers',this.limits.markers)){const mk=this.marker(state,m,created),old=state.marks.findIndex(x=>x.id===mk.id);if(old>=0)state.marks[old]=mk;else state.marks.push(mk);}
  const addThread=(id,members,title)=>{if(!state.threads[id])state.threads[id]={id,members,title:title||members.map(t=>this.cname(state,t)).join(', '),msgs:[],unread:0,upd:Date.now()};return state.threads[id];};
  const msgs=[],reports=[];for(let m of this.optionalArray(story.messages,'story.messages',this.limits.messages)){m=this.object(m,'message');const tag=m.from==='ADV'?'ADV':this.code(m.from);if(tag!=='ADV')ensure(tag);if(tag===state.player)throw Error('Ответ ИИ: сообщение не может быть отправлено от имени игрока');const text=this.text(m.text,'текст сообщения',3000,false);let id=m.thread==null?(tag==='ADV'?'adv':'c_'+tag):this.id(m.thread,'id чата',64),th=state.threads[id];if(!th&&m.thread==null)th=addThread(id,[tag]);if(!th||!th.members.includes(tag))throw Error('Ответ ИИ: отправитель не участвует в указанном чате');if(m.promise!=null){const pid=this.id(m.promise,'id обещания',64),p=state.promises.find(p=>p.id===pid&&p.th===id&&p.from===tag&&!p.ok&&p.due<=to);if(!p)throw Error('Ответ ИИ: сообщение ссылается на неизвестное или ещё не наступившее обещание');p.ok=1;p.fulfilled=to;if(!reports.includes(id))reports.push(id);}th.msgs.push({from:tag,text,date:to,turn:state.turn});th.upd=Date.now();th.unread=(th.unread||0)+1;msgs.push(tag);}
  const confs=[];for(const [i,c0]of this.optionalArray(story.conferences,'story.conferences',this.limits.conferences).entries()){const c=this.object(c0,'conference'),members=this.array(c.members,'members',20).map(t=>this.code(t)).filter(t=>t!==state.player);if(!members.length)throw Error('Ответ ИИ: конференция требует другого участника');[...new Set(members)].forEach(ensure);const host=c.host?this.code(c.host):members[0];ensure(host);const title=this.text(c.title,'название конференции',240,false),text=this.text(c.text,'текст конференции',3000,false),id=`g_${state.turn+1}_${i}_${Date.now().toString(36)}`,mem=[state.player,...new Set(members)];addThread(id,mem,title);const th=state.threads[id];th.msgs.push({from:'SYS',text:'Конференция: '+title+(mem.includes(host)?' · организатор — '+this.cname(state,host):''),date:to,turn:state.turn});th.msgs.push({from:mem.includes(host)?host:mem[1],text,date:to,turn:state.turn});th.upd=Date.now();th.unread=1;confs.push(id);}
  const intelligence=this.optionalArray(story.intelligence,'story.intelligence',this.limits.intelligence).map((r,i)=>{r=this.object(r,'intelligence');const id=this.id(r.id||`intel_${n}_${i}`,'id разведки'),confidence=this.text(r.confidence,'confidence',10,false),date=this.date(r.date,'date',true)||to,expires=this.date(r.expires,'expires',true)||D.add(to,30);if(!['low','medium','high'].includes(confidence))throw Error('Ответ ИИ: неверная достоверность');if(date>to||expires<date)throw Error('Ответ ИИ: неверные даты разведдонесения');return {id,place:this.text(r.place,'place',160),title:this.text(r.title,'title',240,false),text:this.text(r.text,'text',3500,false),confidence,recommendation:this.text(r.recommendation,'recommendation',1800),source:this.text(r.source,'source',200),date,expires,status:'new'};});
  const casualties=new Map();for(let c of this.optionalArray(story.casualties,'story.casualties',this.limits.casualties)){c=this.object(c,'casualties');const tag=this.code(c.tag);ensure(tag);casualties.set(tag,(casualties.get(tag)||0)+this.integer(c.personnel,'personnel',0,1e9));}
  const equipment=new Map();for(let e of this.optionalArray(story.equipment_loss,'story.equipment_loss',this.limits.casualties)){e=this.object(e,'equipment_loss');const tag=this.code(e.tag);ensure(tag);const row=equipment.get(tag)||{tag,tanks:0,armored:0,artillery:0,aircraft:0,drones:0};for(const f of ['tanks','armored','artillery','aircraft','drones'])row[f]+=this.integer(e[f]??0,f,0,1e9);row.total=row.tanks+row.armored+row.artillery+row.aircraft+row.drones;equipment.set(tag,row);}
  const briefing=this.optionalArray(story.briefing,'story.briefing',8).map(r=>{r=this.object(r,'briefing');const role=this.text(r.role,'role',20,true);if(role&&!['army','intel','money','energy','foreign','politics'].includes(role))throw Error('Ответ ИИ: неизвестная роль брифинга');return {role,from:this.text(r.from,'from',160),title:this.text(r.title,'title',240,false),text:this.text(r.text,'text',4000,false),details:this.text(r.details,'details',2000)};}),questions=this.optionalArray(story.questions,'story.questions',8).map(q=>{q=this.object(q,'question');const tab=this.questionTab(q.tab);return {text:this.text(q.text,'text',600,false),tab};});
  const losses=[...casualties].map(([tag,personnel])=>({tag,personnel})),equipment_loss=[...equipment.values()],territory={gainedKm2:0,lostKm2:0};
  for(const r of Game.regions){const old=before.get(r.id),now=this.owner(state,r.id);if(old===now)continue;const area=this.area(r.id);if(now===state.player)territory.gainedKm2+=area;if(old===state.player)territory.lostKm2+=area;}territory.netKm2=territory.gainedKm2-territory.lostKm2;
  const issue={n,from,to,head:headline,photo,events,results,acts:orders.map(a=>({date:from,k:a.k||'act',t:a.t,...(a.projectCommand?{projectCommand:a.projectCommand}:{})})),stats:stats.map(({key,...r})=>r),terr,lead,front,msgs,reports,confs,intelligence,casualties:losses,equipment_loss,advisor_report:advisor,memory,briefing,questions,markers:(state.marks||[]).filter(m=>m.issue===n).map(m=>m.id),procDone,military:[],aiPlaces:true,reportingRules:7,journal:[],operationProgress:[],siteEvents:[],strikes:[],frontStates:[],labels:[],debrief:{territory,casualties:losses,economy:stats.filter(s=>s.tag===state.player).map(({key,...r})=>r),completed:procDone.filter(p=>p.status==='done').map(p=>p.title),questions},stoppedForDiplomacy:!!(msgs.length||confs.length)};
  state.date=to;state.turn+=1;state.memory=memory;state.issues.push(issue);state.acts.push(...issue.acts);state.drafts=[];state._turnEnd=undefined;
  state.marks=(state.marks||[]).filter(m=>!(m.until!=null&&state.turn>=m.until)&&!(m.tie?.startsWith('war:')&&!state.wars.some(w=>w.id===m.tie.slice(4)))&&!(m.tie?.startsWith('proc:')&&!state.procs.some(p=>p.id===m.tie.slice(5)&&!['done','failed','cancelled'].includes(p.status))));
  return {state,issue};
 }
};
