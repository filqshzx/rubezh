// Persistent, game-scale sites. No historical installations or precise targets.
const WorldProjects={
 capitals:{RUS:['Москва',37.62,55.75],UKR:['Киев',30.52,50.45],CHN:['Пекин',116.4,39.9],USA:['Вашингтон',-77.04,38.9],DEU:['Берлин',13.4,52.52],FRA:['Париж',2.35,48.86],GBR:['Лондон',-.13,51.51],IND:['Нью-Дели',77.21,28.61]},
 // Промышленные центры вдали от фронта: площадки по профилю, а не столица.
 industrial:{
  RUS:{military:[['Екатеринбург',60.6,56.84],['Челябинск',61.4,55.16],['Нижний Тагил',59.97,57.91],['Ижевск',53.2,56.85],['Казань',49.12,55.79],['Пермь',56.23,58.01],['Нижний Новгород',44.0,56.33],['Курган',65.34,55.44],['Омск',73.37,54.99],['Тула',37.62,54.19],['Самара',50.1,53.2],['Уфа',55.96,54.74]],
   electronics:[['Зеленоград',37.21,55.99],['Санкт-Петербург',30.32,59.94],['Новосибирск',82.92,55.03],['Томск',84.95,56.48],['Казань',49.12,55.79]],
   industry:[['Казань',49.12,55.79],['Нижний Новгород',44.0,56.33],['Самара',50.1,53.2],['Екатеринбург',60.6,56.84],['Тюмень',65.53,57.15],['Ярославль',39.89,57.63],['Липецк',39.6,52.6],['Калуга',36.26,54.51]]},
  UKR:{military:[['Львов',24.03,49.84],['Ивано-Франковск',24.71,48.92],['Тернополь',25.59,49.55],['Луцк',25.33,50.75],['Ровно',26.25,50.62],['Хмельницкий',27.0,49.42],['Ужгород',22.29,48.62],['Винница',28.47,49.23]],
   electronics:[['Львов',24.03,49.84],['Ивано-Франковск',24.71,48.92],['Ужгород',22.29,48.62]],
   industry:[['Львов',24.03,49.84],['Тернополь',25.59,49.55],['Ровно',26.25,50.62],['Черновцы',25.94,48.29],['Винница',28.47,49.23]]}
 },
 profile(kind,text){return kind==='military_factory'?'military':/процессор|микроэлектрон|полупровод|чип|электрон/i.test(text)?'electronics':'industry';},
 // Масштабные программы распределяются по 2–3 городам.
 spread(kind,text){if(kind==='recovery')return 1;return /масштаб|крупн|значительн|резко|в разы|несколько|по всей стране/i.test(text)?3:2;},
 safe(loc,tag){const z=typeof Zone==='undefined'?'rear':Zone.of(loc,tag);return z==='rear'||z==='nearfront';},
 // Кандидаты для ИИ и для автоматического размещения.
 candidates(tag,kind,text){const used=new Set(this.ensure().filter(s=>s.tag===tag).map(s=>s.place));const list=(this.industrial[tag]?.[this.profile(kind,text)]||[]).map(([place,lon,lat])=>{const r=this.region(lon,lat,tag);return r?{place,lon,lat,region:r.id}:null;}).filter(x=>x&&this.safe(x,tag));return [...list.filter(x=>!used.has(x.place)),...list.filter(x=>used.has(x.place))];},
 // Площадки одного решения: названные места, иначе промышленные центры
 // профиля; столица — только когда других нет.
 sites(text,tag,kind,rows=[]){
  const out=[],add=l=>{if(l&&!out.some(x=>x.place===l.place)&&(kind==='recovery'||this.safe(l,tag)))out.push(l);};
  for(const raw of rows){if(Number.isFinite(raw.lon)&&Number.isFinite(raw.lat)){const r=this.region(raw.lon,raw.lat,tag);if(r)add({lon:raw.lon,lat:raw.lat,region:r.id,place:String(raw.place||r.n).slice(0,80)});}}
  if(out.length)return out.slice(0,3);
  const named=TurnFlow.targets(text);for(const t of named){const r=this.region(t.lon,t.lat,tag);if(r)add({lon:t.lon,lat:t.lat,region:r.id,place:t.name});}
  const norm=Front.norm(text);for(const [place,lon,lat] of Object.values(this.industrial[tag]||{}).flat())if(norm.includes(Front.norm(place).slice(0,Math.max(4,place.length-2)))){const r=this.region(lon,lat,tag);if(r)add({place,lon,lat,region:r.id});}
  if(out.length||named.length)return out;
  if(kind==='recovery'){const loc=this.damaged(tag)||this.location(text,tag);return loc?[loc]:[];}
  this.candidates(tag,kind,text).slice(0,this.spread(kind,text)).forEach(add);
  if(!out.length){const loc=this.location(text,tag);if(loc)add(loc);}
  return out;
 },
 // Восстановление идёт туда, где больше всего разрушений.
 damaged(tag){const rows=(typeof Strategy==='undefined'?[]:Strategy.ensure().damage||[]).filter(d=>d.owner===tag);if(!rows.length)return null;const by={};rows.forEach(d=>by[d.region]=(by[d.region]||0)+(d.production||0)+(d.logistics||0));const id=Object.keys(by).sort((a,b)=>by[b]-by[a])[0],r=Game.regions.find(x=>x.id===id);if(!r)return null;const cap=this.capitals[tag];if(cap&&this.contains(r,cap[1],cap[2]))return {place:cap[0],lon:cap[1],lat:cap[2],region:r.id};let [lon,lat]=Game.regCenter(r);if(!this.contains(r,lon,lat)){lon=r.p[0][0];lat=r.p[0][1];}return {place:r.n,lon,lat,region:r.id};},
 ensure(){return G.worldProjects||(G.worldProjects=[]);},
 contains(r,lon,lat){return r.p.some(ring=>{let inside=false;for(let i=0,j=ring.length-2;i<ring.length;j=i,i+=2){const x=ring[i],y=ring[i+1],a=ring[j],b=ring[j+1];if((y>lat)!==(b>lat)&&lon<(a-x)*(lat-y)/(b-y)+x)inside=!inside;}return inside;});},
 control(s){if(Front.has(s.region)){Front.ensure();const i=Front.cellOf(s.lon,s.lat);if(i>=0)return G.front.tags[Front.own[i]];}return Game.owner(s.region);},
 region(lon,lat,tag){return Game.regions.find(r=>this.contains(r,lon,lat)&&(!tag||this.control({region:r.id,lon,lat})===tag));},
 location(text,tag,raw={}){
  if(Number.isFinite(raw.lon)&&Number.isFinite(raw.lat)){const r=this.region(raw.lon,raw.lat,tag);if(r)return {lon:raw.lon,lat:raw.lat,region:r.id,place:String(raw.place||r.n).slice(0,80)};}
  const named=TurnFlow.targets(text);for(const t of named){const r=this.region(t.lon,t.lat,tag);if(r)return {lon:t.lon,lat:t.lat,region:r.id,place:t.name};}if(named.length)return null;
  const cap=this.capitals[tag];if(cap){const r=this.region(cap[1],cap[2],tag);if(r)return {place:cap[0],lon:cap[1],lat:cap[2],region:r.id};}
  const r=Game.regions.find(r=>Game.owner(r.id)===tag);if(!r)return null;let [lon,lat]=Game.regCenter(r);if(!this.contains(r,lon,lat)){lon=r.p[0][0];lat=r.p[0][1];}return {place:r.n,lon,lat,region:r.id};
 },
 prepare(orders,policies,from,data){
  if(typeof Intent!=='undefined')orders=Intent.resolve(orders,data);
  const sites=this.ensure();
  for(const [i,a]of orders.entries()){
   const p=policies.find(p=>p.n===i+1),military=Intent.contract(a)?Intent.permits(a,['military_production']):a.intent==='military_production'||Military.kinds(a.t).includes('logistics')&&/производ|выпуск|завод|больше/i.test(a.t),kind=p&&['industry','recovery'].includes(p.kind)?p.kind:military?'military_factory':null;
   if(!kind||p?.cancelled||p?.error||/отмен|прекрат|останов|приостанов/i.test(a.t))continue;
   const source=kind==='military_factory'?Military.side(G.player).programs.find(p=>p.kind==='logistics'&&!p.end):p;if(!source)continue;
   const start=source.date||source.start||from,key=G.player+'|'+kind+'|'+(source.id||start);if(sites.some(s=>(s.group||s.key)===key))continue;
   const rows=(Array.isArray(data.site_projects)?data.site_projects:[]).filter(x=>+x.n===i+1),locs=this.sites(a.t,G.player,kind,rows);if(!locs.length)continue;
   const electronics=/процессор|микроэлектрон|полупровод|чип/i.test(a.t),share=1/locs.length;
   locs.forEach((loc,j)=>{const raw=rows[j]||rows[0]||{},name=String(raw.name|| (kind==='recovery'?'Восстановление инфраструктуры':kind==='military_factory'?'Расширение военного производства':electronics?'Производство электронных компонентов':'Новые производственные мощности')).replace(/[<>\n\r]/g,' ').slice(0,100);
    sites.push({id:'site_'+G.turn+'_'+sites.length,key:j?key+'#'+j:key,group:key,share,tag:G.player,kind,name,order:a.t,start,amount:(source.amount||1)*share,work:0,required:kind==='industry'?180:kind==='recovery'?60:90,state:'construction',policyId:source.id||p?.kind,last:from,...loc});});
  }
 },
 update(issue){
  const sites=this.ensure();issue.siteEvents=[];
  for(const s of sites){
   const old=s.state,policy=s.kind==='military_factory'?Military.side(s.tag).programs.find(p=>p.kind==='logistics'&&p.start<=issue.from&&(!p.end||p.end>issue.from)):Economy.ensure().policies[s.tag]?.[s.policyId||s.kind],done=(issue.economicDone||[]).some(p=>p.tag===s.tag&&p.kind===s.kind&&(p.id?p.id===s.policyId:p.date===s.start)),controlled=this.control(s)===s.tag;
   const damage=typeof Strategy==='undefined'?{production:0,logistics:0}:Strategy.damage(s.tag,s.region,issue.to);
   const zone=typeof Zone==='undefined'?'rear':Zone.of(s,s.tag),rate=controlled?(typeof Zone==='undefined'?1:Zone.rate(zone)):0,oldZone=s.zone;s.zone=zone;
   if(controlled&&(policy||done)&&s.work<s.required&&rate>0){const remaining=(s.required-s.work)/rate;s.work=Math.min(s.required,s.work+Math.max(0,D.diff(s.last,issue.to))*rate);if(s.work>=s.required)s.operationalSince=D.add(s.last,Math.ceil(remaining));}
   s.last=issue.to;s.state=!controlled?'occupied':zone==='encircled'?'blocked':s.work>=s.required?(this.damage(s,issue.to)>.04?'damaged':'working'):policy||done?'construction':'paused';
   if(s.kind==='recovery'&&s.state==='working')s.state='restored';
   if(['paused','occupied','blocked'].includes(s.state)&&!s.pausedAt)s.pausedAt=issue.from;
   if(!['paused','occupied','blocked'].includes(s.state))delete s.pausedAt;
   const frontNow=zone==='frontline'&&oldZone&&oldZone!=='frontline'&&s.state==='construction';
   if(s.state===old&&s.announced&&!frontNow)continue;
   const title=({construction:'Начаты работы',working:'Предприятие начало работу',restored:'Восстановление завершено',damaged:'Работа предприятия нарушена',paused:'Работы приостановлены',occupied:'Работы остановлены: сменился контроль',blocked:'Работы остановлены: район в окружении'})[s.state];
   const effect=s.kind==='military_factory'?'Выпуск поддерживает пополнение средств удара.':s.kind==='recovery'?'Гражданская инфраструктура восстанавливается; последствия повреждений устраняются быстрее.':'Новые мощности учитываются в развитии экономики.';
   const text=s.name+'. '+s.place+'. '+(['working','restored'].includes(s.state)?effect:s.state==='construction'?(zone==='frontline'?'Площадка оказалась в зоне боёв: работы идут урывками.':zone==='nearfront'?'Работы ведутся с оглядкой на близкий фронт, темп ниже обычного.':'Началась подготовка площадки и организация работ. Ввод будет идти постепенно.'):s.state==='blocked'?'Подвоз материалов и людей невозможен, пока район отрезан.':s.state==='damaged'?'Выпуск ограничен повреждениями предприятия.':'Исполнение проекта приостановлено.');
   const event={date:issue.to,title:title+': '+s.name,text,tags:[s.tag],imp:s.state==='construction'?2:3,siteId:s.id,siteState:s.state,siteVerified:true};
   issue.events.push(event);issue.siteEvents.push({...s});if(!issue.head||issue.head==='Выпуск')issue.head=event.title;s.announced=true;
  }
 },
 damage(s,date){const object=typeof Infra==='undefined'?null:Infra.byId('built_'+s.id);return object?1-Infra.output(object):Strategy.damage(s.tag,s.region,date).production;},
 production(tag,date){return this.ensure().filter(s=>s.tag===tag&&s.kind==='military_factory'&&s.work>=s.required&&(s.operationalSince||D.add(s.start,s.required))<=date&&this.control(s)===tag).reduce((n,s)=>n+.12*(s.share||1)*(1-this.damage(s,date)),0);},
 repair(tag,region,date){return this.ensure().some(s=>s.tag===tag&&s.kind==='recovery'&&s.region===region&&s.start<=date&&['construction','restored'].includes(s.state));},
 marks(){return this.ensure().map(s=>({...s,id:s.id,title:s.name,text:({construction:'Строительство продолжается.',working:'Предприятие работает.',restored:'Восстановление завершено.',damaged:'Производство ограничено повреждениями.',paused:'Работы приостановлены.',occupied:'Район перешёл под другой контроль.',blocked:'Район в окружении, работы стоят.'})[s.state]+' '+s.place+'.',icon:s.kind==='recovery'?'build':'factory',date:s.start,tag:s.tag,site:true,issue:(G.issues||[]).find(i=>(i.siteEvents||[]).some(x=>x.id===s.id))?.n||G.issues.length}));}
};
