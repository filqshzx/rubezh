// Утренний брифинг: 3–5 коротких докладов руководителю после хода.
// Источник — только зафиксированные итоги выпуска. О своей стороне
// говорят словами; о противнике — только разведка, с датой и достоверностью.
// Точные числа — лишь публичная статистика, и та спрятана в «Подробности».
const Briefing={
 PEOPLE:{
  RUS:{army:'Начальник Генштаба В. Герасимов',intel:'ГРУ Генштаба',money:'Министр финансов А. Силуанов',energy:'Министр энергетики Н. Шульгинов',foreign:'Министр иностранных дел С. Лавров'},
  UKR:{army:'Главнокомандующий ВСУ В. Залужный',intel:'ГУР Минобороны, К. Буданов',money:'Министр финансов С. Марченко',energy:'Министр энергетики Г. Галущенко',foreign:'Министр иностранных дел Д. Кулеба'}
 },
 who(role,tag=G.player){const side=G?.v===2?tag:typeof Formations==='undefined'?tag:Formations.owner(tag)||tag;return (this.PEOPLE[side]||{})[role]||({army:'Начальник Генерального штаба',intel:'Служба разведки',money:'Министр финансов',energy:'Министр энергетики',foreign:'Министр иностранных дел'})[role];},
 conf:{low:'низкая',medium:'средняя',high:'высокая'},
 // Доклад Генштаба: группировки, взятые пункты, затруднения.
 army(issue,latest){
  const me=G.player,mine=(issue.front||[]).filter(f=>f.by===me),lost=(issue.front||[]).filter(f=>f.by!==me&&f.state==='captured'&&Game.enemies(me).includes(f.by));
  const took=[...new Set(mine.filter(f=>f.state==='captured').map(f=>f.n))],ring=[...new Set(mine.filter(f=>f.state==='encircled').map(f=>f.n))],moving=[...new Set(mine.filter(f=>!['captured','encircled'].includes(f.state)).map(f=>f.n))];
  const parts=[];
  if(took.length)parts.push('Взяты под контроль: '+this.list(took)+'.');
  if(ring.length)parts.push('Блокированы гарнизоны: '+this.list(ring)+'.');
  if(moving.length)parts.push('Бои продолжаются на подступах: '+this.list(moving,3)+'.');
  if(lost.length)parts.push('Противник занял '+this.list([...new Set(lost.map(f=>f.n))])+'.');
  const obst=[...new Set((issue.obstacles||[]).filter(o=>o.by===me&&o.label).map(o=>o.label))];
  if(obst.length)parts.push('Затруднения: '+obst.slice(0,2).join('; ').toLowerCase()+'.');
  if(latest&&typeof Formations!=='undefined'){const f=Formations.build(me);const worst=f.filter(x=>x.fatigue>=25||x.logistics>=.25).slice(0,2);
   if(worst.length)parts.push(worst.map(x=>x.name+': '+Formations.fatigueWord(x.fatigue)+', '+Formations.supplyWord(x.logistics)).join('. ')+'.');
   else if(f.length&&!parts.length)parts.push('Группировки удерживают свои участки, соединения боеспособны.');}
  if(!parts.length)return null;
  return {role:'army',from:this.who('army'),title:took.length?'Обстановка на фронте: есть продвижение':lost.length?'Обстановка на фронте: потеряны позиции':'Обстановка на фронте',text:parts.join(' ')};
 },
 // Разведка: только донесения с источником, датой и достоверностью.
 intel(issue){
  const state=typeof Intelligence==='undefined'?null:Intelligence.ensure();if(!state)return null;
  const rows=(issue.intelligence||[]).map(r=>state.reports.find(x=>x.id===r.id)||r).filter(r=>r&&r.text);
  if(!rows.length)return {role:'intel',from:this.who('intel'),title:'Сведения о противнике',text:'Новых подтверждённых сведений о противнике нет. Оценка его сил и намерений не обновлялась.',confidence:'low'};
  const r=rows.sort((a,b)=>({high:3,medium:2,low:1}[b.confidence]||0)-({high:3,medium:2,low:1}[a.confidence]||0))[0];
  return {role:'intel',from:this.who('intel'),title:r.title||'Разведдонесение',text:`${WarReport.clean(r.text)} ${r.source?this.cap(r.source)+'. ':''}Сведения на ${D.ru(r.date)}, достоверность — ${this.conf[r.confidence]||'средняя'}.${rows.length>1?' Ещё донесений: '+(rows.length-1)+' — во вкладке «Совершенно секретно».':''}`,confidence:r.confidence,date:r.date};
 },
 // Минфин: публичные показатели словами, числа — в подробностях.
 money(issue){
  const st=(issue.stats||[]).filter(s=>s.tag===G.player&&PUBLIC_FIELDS.includes(s.f)&&s.from!=null&&s.to!=null);if(!st.length)return null;
  const word=s=>{const d=s.to-s.from,rel=Math.abs(d)/(Math.abs(s.from)||1);if(rel<.005)return null;const up=d>0,strong=rel>.05;
   return ({inf:up?(strong?'инфляция резко ускорилась':'цены растут быстрее'):'рост цен замедляется',un:up?'безработица растёт':'безработица снижается',cur:up?(strong?'национальная валюта заметно ослабла':'валюта слабеет'):'валюта укрепляется',gdp:up?'экономика растёт':(strong?'экономика заметно сокращается':'экономика проседает'),gr:up?'темпы роста улучшаются':'темпы роста ухудшаются'})[s.f];};
  const words=st.map(word).filter(Boolean);
  const details=st.map(s=>`${s.f==='cur'?'Курс':FIELDS[s.f][0]}: ${this.num(s.from,s.f)} → ${this.num(s.to,s.f)}`).join('; ');
  const why=st.map(s=>s.why).filter(Boolean)[0];
  return {role:'money',from:this.who('money'),title:'Экономика',text:(words.length?this.cap(words.slice(0,3).join(', '))+'.':'Существенных изменений в экономике за период нет.')+(why?' '+this.cap(why).replace(/[.!]?$/,'.'):''),details};
 },
 // Энергетика и тыл: инфраструктура и стройки.
 energy(issue){
  const parts=[];
  if(typeof Infra!=='undefined'){const t=Infra.statusText(G.player);if(t&&!/норм|штатн|без серьёзных/i.test(t))parts.push(t);}
  const sites=(typeof WorldProjects==='undefined'?[]:WorldProjects.ensure()).filter(s=>s.tag===G.player);
  const blocked=sites.filter(s=>s.state==='blocked'),done=(issue.events||[]).filter(e=>/введен|запущен|восстановлен/i.test(e.title||'')&&e.siteId);
  if(blocked.length)parts.push('Работы остановлены: '+this.list(blocked.map(s=>s.place))+' — район отрезан.');
  const building=sites.filter(s=>s.state==='construction');if(building.length)parts.push('Идёт строительство: '+this.list([...new Set(building.map(s=>s.place))],3)+'.');
  if(done.length)parts.push(done[0].title+'.');
  if(!parts.length)return null;
  return {role:'energy',from:this.who('energy'),title:'Тыл и инфраструктура',text:parts.join(' ')};
 },
 // МИД: договоры, помощь, санкции — по событиям выпуска.
 foreign(issue){
  const ev=(issue.events||[]).filter(e=>/переговор|санкц|помощ|визит|договор|соглашен|посол|ООН|НАТО|ЕС\b|саммит/i.test((e.title||'')+' '+(e.text||''))).slice(0,2);
  if(!ev.length)return null;
  return {role:'foreign',from:this.who('foreign'),title:'Внешняя политика',text:ev.map(e=>e.title.replace(/[.!]$/,'')).join('. ')+'.'};
 },
 build(issue,latest=issue===G.issues.at(-1)){
  if(!issue)return [];
  if(G?.v===2)return issue.briefing||[];
  const rows=[this.army(issue,latest),this.intel(issue),this.money(issue),this.energy(issue),this.foreign(issue)].filter(Boolean);
  const mood=typeof Mood==='undefined'?'':Mood.text(G.player);
  if(rows.length<3&&mood)rows.push({role:'politics',from:'Администрация',title:'Настроения в обществе',text:this.cap(mood)+'. Это оценка по докладам с мест, а не замер.'});
  return rows.slice(0,5);
 },
 num(v,f){return typeof fmtN==='function'?fmtN(v,f):String(v);},
 list(a,n=4){return a.length>n?a.slice(0,n).join(', ')+' и ещё '+(a.length-n):a.join(', ');},
 cap(s){s=String(s||'');return s.charAt(0).toUpperCase()+s.slice(1);},
 html(issue,h){
  const rows=this.build(issue);
  return `<div class="briefing"><div class="chip">Утренний брифинг</div><h2>${h(D.ru(issue.to))}</h2><p class="l">Доклады руководителю по итогам периода. Сведения о противнике — только из разведки.</p>${rows.map(r=>`<article class="brief-row"><div class="brief-from">${h(r.from)}</div><h3>${h(r.title)}</h3><p>${h(r.text)}</p>${r.details?`<details><summary>Подробности</summary><p class="l">${h(r.details)}</p></details>`:''}</article>`).join('')||'<p class="l">Докладов нет.</p>'}</div>`;
 }
};
