// Presentation reads committed records; it never grants control or bonuses.
const Experience={
 // Public rendering is pure: never rewrite saved results when opening a paper.
 news(issue){const seen=new Set();return (issue.events||[]).slice().sort((a,b)=>(b.imp||1)-(a.imp||1)).filter(e=>{if(G?.v===2){const key=[e.date,(e.tags||[]).join('|'),AIWorld.norm(e.title+' '+e.text)].join('|');if(seen.has(key))return false;seen.add(key);return true;}if(e.frontVerified===false)return false;const places=e.frontVerified?TurnFlow.targets(e.title+' '+e.text).map(t=>Front.norm(t.name)).sort().join('|'):'';const key=[e.date,(e.tags||[]).join('|'),places?places+'|'+(/окруж|осад/i.test(e.title)?'encircled':'captured'):Front.norm(e.title+' '+e.text)].join('|');if(seen.has(key))return false;seen.add(key);return true;});},
 norm(s){return AIWorld.norm(s);},
 km(a,b){if(!a||!b||!a.every(Number.isFinite)||!b.every(Number.isFinite))return Infinity;const rad=Math.PI/180,dlat=(b[1]-a[1])*rad,dlon=(b[0]-a[0])*rad,h=Math.sin(dlat/2)**2+Math.cos(a[1]*rad)*Math.cos(b[1]*rad)*Math.sin(dlon/2)**2;return 6371*2*Math.atan2(Math.sqrt(h),Math.sqrt(1-h));},
 excerpt(text,max=260){const s=String(text||'');if(s.length<=max)return s;const sentences=s.match(/[^.!?]+[.!?]+(?:\s|$)/g)||[];let out='';for(const line of sentences){if((out+line).length>max)break;out+=line;}return out.trim()||s.slice(0,max).replace(/\s+\S*$/,'')+'…';},
 // A theme may only appear when its own context is present in the text.
 THEME_NEEDS:{
  blackout:/свет|электр|энерг|блэкаут|подстанц|тэц|гэс|аэс|генерац|обесточ/,
  energy:/электр|энерг|тэц|гэс|аэс|подстанц|лэп|генерац|турбин/,
  fuel:/топлив|бензин|дизел|нпз|нефт|заправк|резервуар|мазут/,
  rail:/железнодорож|ж\/д|поезд|вокзал|эшелон|локомотив|рельс|депо/,
  // "экспорт" contains "порт"; a word boundary keeps a trade story away from
  // a harbour photograph.
  port:/(?:^|[^а-яё])порт|гаван|причал|судн|терминал|зернов|пристан/,
  bridge:/мост|переправ/,
  airport:/аэропорт|аэродром|аэровокзал|авиасообщ|рейс/,
  navy:/флот|корабл|морск|морпех|десант|бдк|крейсер|побережь|калибр|подводн/,
  aviation:/авиац|самол[её]т|вкс|бомбард|байрактар|су-\d|истребит|вылет|беспилот|бпла/,
  tech:/искусствен|нейросет|сервер|вычисл|робот|процессор|микроэлектр|полупровод|чип|лаборатор|кибер|алгоритм|исследован/,
 },
 // Чья это история: первая сторона, названная в заголовке, иначе в тексте.
 // Падежи «на Украине», «России» — место, а не действующее лицо, поэтому
 // само название страны считается только в именительном падеже.
 SIDES:{
  RUS:/(?:^|[^а-яё])(?:российск|россиян|росси[яй](?![а-яё])|вс рф|рф(?![а-яё])|вдв|вкс|шойгу|путин|кремл|днр|лнр|москв|лавров|госдум|минобороны рф)/,
  UKR:/(?:^|[^а-яё])(?:украинск|украина(?![а-яё])|всу(?![а-яё])|зсу|зеленск|залужн|киевск\S* власт|тро(?![а-яё]))/,
  WEST:/(?:^|[^а-яё])(?:нато|сша(?![а-яё])|американ|британ|пентагон|инструктор|евросоюз|запад)/,
 },
 LOSS:/подбит|уничтож|потер|брош|сгор|трофе|поражен/,
 sideOf(text){
  const s=String(text||'').toLowerCase(),title=s.split(/[.:!?]/)[0];
  for(const part of [title,s]){let best=null,at=Infinity;for(const [side,re] of Object.entries(this.SIDES)){const m=part.match(re);if(m&&m.index<at){at=m.index;best=side;}}if(best)return best;}
  return null;
 },
 hintSide(tag){return ({RUS:'RUS',DNR:'RUS',LNR:'RUS',DPR:'RUS',LPR:'RUS',UKR:'UKR',USA:'WEST',GBR:'WEST',NATO:'WEST',EU:'WEST',POL:'WEST'})[tag]||null;},
 // Снимок со стороной допустим, только если это сторона самой истории;
 // кадр потерь — если в тексте сказано о потерях именно этой стороны.
 sideFits(p,subject,s){
  const side=p.side||'neutral';if(side==='neutral')return true;
  if(p.loss){const re=this.SIDES[side];return !!re&&s.split(/[.!?]/).some(x=>re.test(x)&&this.LOSS.test(x));}
  if(!subject)return false;
  return side===subject||(subject==='WEST'&&side==='UKR');
 },
 // 2.0 beta 21: in an issue written by the AI-host the point is the AI's
 // place of the event (a town of the map gets its exact coordinates); with no
 // place the card has no point. Older issues keep the engine's guess.
 ICONS:[[/взят|занят|освобожд|овладел|контрол|окруж|кольц/i,'capture'],[/бо[йия]|штурм|наступ|атак|удар|обстрел|ракет|сраж/i,'war'],[/санкц|рубл|бирж|эконом|банк|бюджет|экспорт|импорт|газ|нефт/i,'economy'],[/переговор|визит|саммит|встреч|посол|мид|договор/i,'diplomacy'],[/протест|митинг|забастов/i,'protest'],[/завод|строител|производств|конвейер/i,'build'],[/разработ|испыт|спутник|технолог|комплекс/i,'science']],
 aiPlace(event,issue){const p=event.place;if(!p)return null;const named=p.name?(G?.v===2?AIWorld.findPlace(p.name,null,p.lat,p.lon):Front.find(p.name,null,p.lat,p.lon)):null,ok=Number.isFinite(p.lat)&&Number.isFinite(p.lon);
  let at=named&&(!ok||(G?.v===2?this.km([named.lon,named.lat],[p.lon,p.lat]):Front.km([named.lon,named.lat],[p.lon,p.lat]))<=80)?{name:named.name,lon:named.lon,lat:named.lat}:ok?{name:p.name||'',lon:p.lon,lat:p.lat}:null;if(!at)return null;
  const text=event.title+' '+event.text,icon=(this.ICONS.find(([re])=>re.test(text))||[])[1]||'politics';
  const strike=G?.v===2?null:(issue.strikes||[]).find(s=>s.attempted&&!s.error&&Number.isFinite(s.lon)&&Number.isFinite(s.lat)&&Front.km([s.lon,s.lat],[at.lon,at.lat])<=15);
  if(strike&&/удар|ракет|обстрел|бомб|залп|прил[её]т/i.test(text))return {...at,lon:strike.lon,lat:strike.lat,title:event.title,text:event.text,date:event.date,icon:'war',engine:'strike',tag:strike.by,strikeRef:issue.strikes.indexOf(strike)};
  return {...at,title:event.title,text:event.text,date:event.date,icon,tag:event.tags?.[0]};},
 place(event,issue){
  if(G?.v===2)return this.aiPlace(event,issue);
  const site=(issue.siteEvents||[]).find(s=>s.id===event.siteId);if(site)return {...site,title:event.title,text:event.text,date:event.date,icon:'factory',site:true};
  if(issue.aiPlaces)return this.aiPlace(event,issue);
  const text=event.title+' '+event.text,same=(a,b)=>Front.norm(a)===Front.norm(b);
  // 2.0 beta 18 (party 1: the card about Борисполь showed a suburb): the town
  // named in the headline first, then the text; a taken or encircled town
  // before one that was merely fought for.
  const head=TurnFlow.targets(event.title||''),targets=[...head,...TurnFlow.targets(event.text||'').filter(t=>!head.some(h=>same(h.name,t.name)))];
  const inHead=t=>head.some(h=>same(h.name,t.name))?0:2;
  const strike=(issue.strikes||[]).filter(s=>s.success).map(s=>({s,t:targets.find(t=>same(t.name,s.place))})).filter(x=>x.t).sort((a,b)=>inHead(a.t)-inHead(b.t))[0]?.s;
  if(strike){const t=Front.find(strike.place);if(t)return {...t,title:event.title,text:event.text,date:event.date,icon:'war',engine:'strike',tag:strike.by,strikeRef:issue.strikes.indexOf(strike)};}
  const rank=t=>{const rows=(issue.front||[]).filter(f=>same(f.n,t.name));return rows.length?inHead(t)+(rows.some(f=>['captured','encircled'].includes(f.state||'captured'))?0:1):9;};
  const town=targets.filter(t=>rank(t)<9).sort((a,b)=>rank(a)-rank(b))[0];
  if(town)return {...town,title:event.title,text:event.text,date:event.date,icon:'capture',tag:event.tags?.[0]};
  // Областные события («Продвижение: Николаевская область»): город может не
  // упоминаться — тогда привязываем к центру распознанной области.
  if(typeof Orders!=='undefined'){
   const ids=Orders.regions(text).ids;
   for(const id of ids){ const r=Game.regById[id]; if(!r) continue; const c=Game.regCenter(r);
    return {name:r.n,lon:c[0],lat:c[1],title:event.title,text:event.text,date:event.date,icon:'war',tag:event.tags?.[0]||id}; }
  }
  return null;
 },
 stops(issue){
  const list=[];const add=p=>{if(!p||!Number.isFinite(p.lon)||!Number.isFinite(p.lat)||list.some(x=>Math.abs(x.lon-p.lon)<.03&&Math.abs(x.lat-p.lat)<.03))return;list.push({...p,id:p.id||'show_'+issue.n+'_'+list.length,issue:issue.n,date:p.date||issue.to});};
  const site=s=>({...s,title:s.name,text:({construction:'Работы начались.',working:'Предприятие введено в работу.',restored:'Восстановление завершено.',damaged:'Работа ограничена повреждениями.'})[s.state]||'Состояние проекта изменилось.',site:true,icon:'factory'});
  if(G?.v===2){for(const id of issue.markers||[])add((G.marks||[]).find(m=>m.id===id));for(const e of (issue.events||[]).filter(e=>e.place).sort((a,b)=>(b.imp||1)-(a.imp||1)))add(this.aiPlace(e,issue));return list.slice(0,4);}
  if(issue.aiPlaces){for(const s of issue.siteEvents||[])add(site(s));
   for(const id of issue.marks||[])add((G.marks||[]).find(m=>m.id===id));
   for(const e of (issue.events||[]).filter(e=>e.place).sort((a,b)=>(b.imp||1)-(a.imp||1)))add(this.aiPlace(e,issue));return list.slice(0,4);}
  for(const s of issue.siteEvents||[])add({...s,title:s.name,text:({construction:'Работы начались.',working:'Предприятие введено в работу.',restored:'Восстановление завершено.',damaged:'Работа ограничена повреждениями.'})[s.state]||'Состояние проекта изменилось.',site:true,icon:'factory'});
  for(const s of issue.strikes||[])if(s.success){const t=Front.find(s.place);if(t)add({...t,title:'Удар: '+s.place,text:s.text||'Поражение целей зарегистрировано.',icon:'war',engine:'strike',tag:s.by,strikeRef:issue.strikes.indexOf(s)});}
  for(const f of (issue.front||[]).filter(f=>['captured','encircled'].includes(f.state))){const t=Front.find(f.n);if(t)add({...t,title:f.state==='captured'?'Контроль: '+f.n:'Окружение: '+f.n,text:f.state==='captured'?'Контроль над населённым пунктом изменился.':'Сухопутная связь гарнизона с тылом перерезана.',icon:'capture',tag:f.by,date:f.date});}
  for(const id of issue.marks||[])add((G.marks||[]).find(m=>m.id===id));return list.slice(0,4);
 },
 // Lazily built index: which photo shows which subject. Rarer tags weigh more,
 // so "НПЗ" beats a generic "город" when both appear in the text.
 photoIndex(){
  if(this._photoIndex)return this._photoIndex;
  const photos=(typeof PRESENTATION_ASSETS==='undefined'?null:PRESENTATION_ASSETS.photos)||{};
  const df={},byTag={};
  for(const [key,p] of Object.entries(photos))for(const tag of p.tags||[]){
   const t=String(tag).toLowerCase();df[t]=(df[t]||0)+1;(byTag[t]=byTag[t]||[]).push(key);
  }
  // Местные теги (название города на одном-двух снимках темы) лишь уточняют
  // выбор, но не перебивают предмет заметки.
  const byTheme={};for(const p of Object.values(photos))(byTheme[p.theme]=byTheme[p.theme]||[]).push(p);
  const local=new Set();for(const list of Object.values(byTheme))for(const p of list)for(const tag of p.tags||[]){const t=String(tag).toLowerCase(),n=list.filter(q=>(q.tags||[]).some(x=>String(x).toLowerCase()===t)).length;if(n*2<=list.length&&list.length>1)local.add(t);}
  return this._photoIndex={photos,df,byTag,local};
 },
  // A tag is a stem: it must start a word, not sit inside one. Without this,
  // "ускорение" matches the ambulance tag "скор", and "экспорт" matches "порт".
  tagHit(s, tag) {
    const esc = tag.replace(/[.*+?^${}()|[\]\\\/]/g, '\\$&');
    if (!this._tagRe) this._tagRe = new Map();
    let re = this._tagRe.get(tag);
    if (!re) { re = new RegExp('(?:^|[^а-яёa-z0-9])' + esc, 'i'); this._tagRe.set(tag, re); }
    return re.test(s);
  },
 // Сначала тип события, потом место: история об окружении Мариуполя — это
 // военная заметка, а не уличная сцена с жителями.
 EVENT_KINDS:[
  ['strike',/удар|ракет|обстрел|прил[её]т|бомбардир|авиаудар|атак[аиу] (?:дрон|беспилот)|массированн/g,['energy','blackout','fuel','rail','bridge','port','airport','ruins','army','navy','aviation']],
  ['combat',/окруж|котл|кот[её]л|наступ|штурм|прорыв|ман[её]вр|контрудар|оборон|позици|отступ|бо[иёе][вй]?(?:\s|$|ы)|группировк|колонн|блокад|осад|гарнизон|плацдарм|десант|высадк|фронт|бригад|войск|контрол[ья] над|установ\S* контрол|взяти|вторжен|военн\S* операци/g,['army','ruins','rail','bridge','navy','aviation']],
  ['politics',/саммит|переговор|нато|оон|санкц|парламент|дум[аеуы]|закон|выбор|делегац|визит|договор|соглашен|заявлени|президент|министр|протест|митинг|swift/g,['politics']],
  ['aid',/гуманитар|эвакуац|беженц|переселенц|коридор|волонт|госпитал|больниц|обмен[а-я]* пленн/g,['aid','life','city','ruins']],
  ['economy',/эконом|завод|производств|предприят|промышлен|бирж|рынок|урожай|зерн|экспорт|отгрузк|инфляц|бюджет|курс|рубл|цех|стройк/g,['economy','port','fuel','energy','rail','tech']],
  ['development',/разработ|испытан|опытн|прототип|образ[еоа]ц|искусствен|нейросет|проект|программ[аеуы] (?:создан|развит)|конструктор/g,['tech','army','navy','aviation','economy']]
 ],
 eventKind(text){
  const s=String(text||'').toLowerCase(),title=s.split(/[.:!?]/)[0];let best=null,bestN=0;
  for(const [kind,re,themes] of this.EVENT_KINDS){const n=(s.match(re)||[]).length+(title.match(re)||[]).length;if(n>bestN){best={kind,themes};bestN=n;}}
  return best;
 },
 pickPhoto(text,used,seed=0,sideHint=null){
  const {photos,df,byTag,local}=this.photoIndex(),s=String(text||'').toLowerCase(),scores=new Map(),kind=this.eventKind(s),allowed=kind&&new Set(kind.themes);
  // Автор события и названная в тексте сторона расходятся («ракеты поразили
  // позиции ВСУ» от имени РФ) — тогда только нейтральный кадр.
  const named=this.sideOf(s),subject=named&&sideHint&&named!==sideHint&&!this.SIDES[sideHint]?.test(s)?'mixed':named||sideHint;
  // Some themes need their own context, otherwise a word collision wins: the
  // sanctions story says "отключении банков от SWIFT", and the blackout tags
  // would happily match "отключен". Power words gate those themes.
  const needs=this.THEME_NEEDS||{};
  for(const [tag,keys] of Object.entries(byTag)){
   if(!this.tagHit(s,tag))continue;
   const weight=tag.length*(1+2/Math.log(1+df[tag]))*(local.has(tag)?.4:1);
   for(const key of keys){
    if(used.has(key)||photos[key].disabled)continue;
    if(allowed&&!allowed.has(photos[key].theme))continue;
    if(!this.sideFits(photos[key],subject,s))continue;
    const need=needs[(photos[key]&&photos[key].theme)||''];
    if(need&&!need.test(s))continue;
    scores.set(key,(scores.get(key)||0)+weight);
   }
  }
  // Theme priority: a blackout story is about the blackout, not about the city
  // where it happened.
  for(const [key,score] of scores){
   const w=(photos[key]&&photos[key].weight)||1;
   scores.set(key,score*w);
  }
  // Stable per-text jitter rotates similar shots without repeating them.
  const hash=[...s].reduce((n,ch)=>((n*31+ch.charCodeAt(0))|0),seed|0);
  // Боевая заметка без точного совпадения получает общий военный кадр.
  // Только снимок той же стороны: заметка о наступлении ВС РФ не получит
  // кадр украинского спецназа.
  if(!scores.size&&kind?.kind==='combat'&&subject)for(const [key,p] of Object.entries(photos))if(p.generic&&p.side===subject&&!p.disabled&&!used.has(key))scores.set(key,1);
  if(!scores.size){
   // An unrelated illustration is worse than a text-only article.
   return null;
  }
  let best=null,bestScore=-Infinity;
  for(const [key,score] of scores){
   const jitter=((hash+key.length*7+key.charCodeAt(key.length-1))%11)/22;
   const total=score+jitter;
   if(total>bestScore){bestScore=total;best=key;}
  }
  return best;
 },
 photo(event,issue,used=new Set()){
  if(typeof PRESENTATION_ASSETS==='undefined')return null;
  if(Object.hasOwn(event,'illustration')&&event.illustration===null)return null;
  const photos=PRESENTATION_ASSETS.photos,text=event.title+' '+event.text;
  let chosen=Object.hasOwn(event,'illustration')&&photos[event.illustration]?event.illustration:null;
  // Subject matching first: an oil refinery fire must show the refinery, not a
  // generic fire. Legacy keys remain a fallback for hand-made events.
  if(!chosen)chosen=this.pickPhoto(text,used,(issue&&issue.n)||0,this.hintSide(event.tags?.[0]));
  if(!chosen){
   if(/пожар|горит|горящ|возгоран/i.test(text)&&photos.fire&&!used.has('fire'))chosen='fire';
   else if(/процессор|микроэлектрон|полупровод|чип/i.test(text)&&photos.cleanroom&&!used.has('cleanroom'))chosen='cleanroom';
  }
  const p=photos[chosen];
  if(!p||p.disabled||used.has(chosen))return null;
  used.add(chosen);
  return {...p,key:chosen};
 },
 decorate(issue){
  if(typeof PRESENTATION_ASSETS==='undefined')return;
  const recent=new Set((G.issues||[]).slice(-2).flatMap(i=>i.illustrationKeys||[])),used=new Set();issue.illustrationKeys=[];
  for(const e of this.news(issue)){const key=e.imp>=2&&used.size<2?this.pickPhoto(e.title+' '+e.text,new Set([...recent,...used]),issue.n,this.hintSide(e.tags?.[0])):null;e.illustration=key;if(key){used.add(key);issue.illustrationKeys.push(key);}}
 },
 audit(issue){
  if(G?.v===2)return;
  for(const e of issue.events){if(e.siteVerified||e.developmentVerified)continue;
   const text=e.title+' '+e.text,site=WorldProjects.ensure().find(s=>s.tag===G.player&&(e.tags||[]).includes(s.tag)&&(text.includes(s.name)||Front.norm(text).includes(Front.norm(s.place).replace(/[ая]$/,''))||['процессор','микроэлектрон','боеприпас'].some(w=>text.includes(w)&&s.order.includes(w)))&&(/завод|предприяти|мощност|строительств/i.test(text)&&s.kind!=='recovery'||/восстановлен/i.test(text)&&s.kind==='recovery'));
   if(site&&/открыт|открыли|заработал|введ[её]н|завершен|заверш[её]н/i.test(text)&&!['working','restored'].includes(site.state)){
    const old=e.title;e.reportedTitle=old;e.title='Работы продолжаются: '+site.name;e.text=site.name+'. '+site.place+'. Ввод ещё не завершён; результат будет отражён после окончания работ.';e.siteId=site.id;e.siteVerified=true;e.siteState=site.state;if(issue.head===old||/завод|предприяти|восстановлен/i.test(issue.head))issue.head=e.title;
    if(typeof TurnFlow!=='undefined')TurnFlow.note(issue,{kind:'project',what:site.name,asked:old,applied:'работы продолжаются',reason:'строительство ещё не завершено по сроку работ'});
   }
   const project=(issue.developmentProjects||[]).find(p=>p.tag===G.player&&p.stage!=='deployed'&&text.includes(p.name));
   // After trials («introduction») a report of completed trials is true; only adoption is premature.
   if(project&&(/принят.{0,25}вооруж/i.test(text)||project.stage!=='introduction'&&/заверш.{0,20}испытан/i.test(text))){const old=e.title;e.reportedTitle=old;e.title=(typeof Military!=='undefined'&&Military.words?Military.words(project.kind).area:'Разработка')+': «'+project.name+'»';e.text=typeof Military!=='undefined'&&Military.stageText?Military.stageText(project):project.type+' «'+project.name+'» ещё проходит подготовку и испытания. План принятия — '+D.ru(project.serviceDate)+'.';e.developmentVerified=true;if(issue.head===old)issue.head=e.title;
    if(typeof TurnFlow!=='undefined')TurnFlow.note(issue,{kind:'project',what:project.name,asked:old,applied:'проект ещё не принят на вооружение',reason:'срок испытаний и принятия считает движок: план — '+D.ru(project.serviceDate)});}
  }
 },
 // Прямая речь: «Шольц: текст» → жирное имя и текст в кавычках.
 quoteHtml(q){
  const m=String(q||'').match(/^\s*([^:«»"]{2,60}?)\s*:\s*(.+)$/);if(!m)return '';
  const said=m[2].trim().replace(/^[«"„“]+|[»"“”]+$/g,'');if(!said)return '';
  return `<blockquote class="ev-quote"><b>${esc(m[1])}:</b> «${esc(said)}»</blockquote>`;
 },
 article(event,issue,index,used,opts={}){
  const full=G?.v===2||opts.full===true,p=opts.noPhoto?null:(event.imp>=2&&used.size<2?this.photo(event,issue,used):null),loc=this.place(event,issue);
  const tags=(event.tags||[]).map(t=>Game.cn(t)).filter(Boolean).join(' · '),body=esc(full?event.text:this.excerpt(event.text)),extra=event.details?`<p class="ev-detail">${esc(event.details)}</p>`:'';
  return `<article class="ev i${event.imp} ${p?'illustrated':''}"><div class="d">${esc(D.ru(event.date))}${tags?' · '+esc(tags):''}${event.siteVerified?' · По вашему поручению':event.developmentVerified?' · Наука и разработки':''}</div><h4>${esc(event.title)}</h4>${event.cause?`<div class="ev-cause">${esc(/^(?:после|из-за|на фоне|в связи|вслед|по итогам)/i.test(event.cause)?event.cause.charAt(0).toUpperCase()+event.cause.slice(1):'В ответ на: '+event.cause)}</div>`:''}${p?`<figure><img src="${p.data}" alt="${esc(p.title)}"${p.focus?` style="object-position:${p.focus}"`:""} loading="lazy"><figcaption>Иллюстрация · уменьшено, ч/б · ${esc(p.author)} · <a href="${p.source}" target="_blank" rel="noopener">${esc(p.license)}</a></figcaption></figure>`:''}<p>${body}</p>${this.quoteHtml(event.quote)}${full?extra:(event.text.length>260||event.details?`<details class="result-details"><summary>Читать подробности</summary><p>${esc(event.text)}</p>${extra}</details>`:'')}${loc&&!opts.inline?`<button class="paper-location" data-news-place="${index}">Показать на карте ↗</button>`:''}</article>`;
 },
 focus(event,issue){const p=this.place(event,issue);if(!p)return;UI.closeModal();UI.closeCard();MapV.presentationMarks=[{...p,id:p.id||'news_focus',issue:issue.n}];MapV.flyTo(p.lon,p.lat,Math.max(26,Math.min(60,MapV.z)));UI.markPop(MapV.presentationMarks[0]);},
 preview(text){
  if(G?.v===2)return null;
  if(!Operations.offensive(text)||Intelligence.strikeOnly(text))return null;
  // Цель и исходный район — из того же толкования, что и «Понял так»:
  // в «из Луганска в Счастье» целью будет Счастье, а не Луганск.
  const plan=typeof Orders!=='undefined'?Orders.parse(text):null,targets=plan?plan.targets.map(n=>Front.find(n)).filter(Boolean):TurnFlow.targets(text);if(!targets.length)return null;const t=targets[0],own=Front.side(G.player),sup=Combat.supply(own,G.player),sources=Combat.sources(t,G.player,{},200,sup);
  const base=plan&&plan.from?Front.find(plan.from):null;
  let from=base&&own.has(Operations.owner(base))?[base.lon,base.lat]:null,best=Infinity;if(!from&&sources.sup)for(let i=0;i<sources.sup.length;i++)if(sources.sup[i]===1){const ll=Front.cellLL(i),d=Front.km(ll,[t.lon,t.lat]);if(d<best){best=d;from=ll;}}
  return {text,target:t,from,kind:Maneuvers.kind(text),warning:sources.error?'Штаб не нашёл снабжаемой исходной позиции. Приказ можно уточнить.':'Предварительный замысел. Исход операции будет рассчитан при переходе хода.'};
 },
 drawPreview(c){if(G?.v===2)return;const p=MapV.orderPreview;if(!p)return;const [tx,ty]=MapV.markPos(p.target);c.save();c.setTransform(MapV.dpr,0,0,MapV.dpr,0,0);c.strokeStyle='#f1dca6';c.fillStyle='rgba(241,220,166,.12)';c.lineWidth=2;c.setLineDash([7,5]);
  c.beginPath();c.arc(tx,ty,32,0,Math.PI*2);c.fill();c.stroke();
  if(p.from){const [sx,sy]=MapV.markPos({lon:p.from[0],lat:p.from[1]});for(const offset of p.kind?[-38,38]:[0]){c.beginPath();c.moveTo(sx,sy);c.quadraticCurveTo((sx+tx)/2+offset,(sy+ty)/2-offset,tx+offset/3,ty);c.stroke();const a=Math.atan2(ty-sy,tx-sx);c.setLineDash([]);c.beginPath();c.moveTo(tx+offset/3,ty);c.lineTo(tx+offset/3-12*Math.cos(a-.4),ty-12*Math.sin(a-.4));c.moveTo(tx+offset/3,ty);c.lineTo(tx+offset/3-12*Math.cos(a+.4),ty-12*Math.sin(a+.4));c.stroke();c.setLineDash([7,5]);}}
  c.font='600 12px Inter,system-ui';c.textAlign='center';c.fillStyle='#f1dca6';c.fillText('Замысел: '+p.target.name,tx,ty-45);c.restore();
 }
};
