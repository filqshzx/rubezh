// Abstract, symmetric development model. Programs change capability over time;
// neither prose nor an AI-supplied progress percentage grants an instant bonus.
const Military={
 labels:{technology:'Технологии',adaptation:'Боевой опыт и внедрение',training:'Подготовка',logistics:'Оснащение и снабжение'},
 rates:{technology:6,adaptation:5,training:4.5,logistics:4},
 prototypes:{technology:{name:'Дозор-М',type:'разведывательный БПЛА',purpose:'разведка и передача данных подразделениям',trials:28,service:56},adaptation:{name:'Контур-Б',type:'комплекс обмена боевыми данными',purpose:'внедрение опыта войск и ускорение обмена донесениями',trials:14,service:35},training:{name:'Рубеж-У',type:'учебно-тренировочный комплекс',purpose:'подготовка личного состава',trials:21,service:42},logistics:{name:'Резерв-М',type:'комплекс учёта и снабжения',purpose:'сокращение задержек снабжения и ремонта',trials:21,service:49}},
 focus(text){const s=String(text||'');return /защит.{0,50}(дрон|беспилот)|рэб|радиоэлектрон/i.test(s)?'protection':/танк|бронетех/i.test(s)?'armor':/авиац|самол[её]т/i.test(s)?'air':/флот|корабл/i.test(s)?'naval':/связ|обмен.{0,15}данн/i.test(s)?'communications':'general';},
 // Замыслы и названия по умолчанию. Выбор зависит от партии, стороны и
 // текста приказа, поэтому в разных партиях образцы разные; ИИ может
 // переименовать проект до начала испытаний.
 concepts:{
  technology:[['разведывательный БПЛА','разведка и передача данных подразделениям'],['барражирующий боеприпас','поражение техники в ближнем тылу противника'],['ударный FPV-дрон','поражение техники и укрытий на переднем крае'],['контрбатарейный радиолокатор','обнаружение огневых позиций артиллерии'],['наземный безэкипажный комплекс','подвоз боеприпасов и эвакуация раненых'],['система управления огнём','сокращение времени от обнаружения цели до удара'],['дрон-ретранслятор','связь и управление дронами на большой дальности'],['комплекс ночного видения для дронов','действия беспилотников в темноте'],['лазерный комплекс ПВО','поражение дронов лучом над позициями и городами'],['FPV-дрон на оптоволокне','удары без радиосвязи, которую не заглушит РЭБ'],['робот-сапёр','разминирование проходов для штурмовых групп'],['дрон-перехватчик','перехват разведывательных и ударных дронов в воздухе']],
  adaptation:[['комплекс обмена боевыми данными','ускорение обмена донесениями'],['полевые мастерские дронов','ремонт и доработка беспилотников у линии фронта'],['защитные экраны для техники','защита брони от сбросов и дронов'],['тактика малых штурмовых групп','внедрение опыта боёв в подразделениях']],
  training:[['учебно-тренировочный комплекс','подготовка личного состава'],['школа операторов БПЛА','подготовка расчётов беспилотников'],['полигон штурмовой подготовки','слаживание штурмовых подразделений'],['курсы тактической медицины','снижение безвозвратных потерь']],
  logistics:[['комплекс учёта и снабжения','сокращение задержек снабжения и ремонта'],['модульные полевые склады','рассредоточение запасов у фронта'],['ремонтно-эвакуационные базы','быстрый возврат техники в строй'],['программа маскировки тыла','защита складов и колонн от ударов']]
 },
 // 2.0 beta 18 (party 1): «Сармат-1» for a tactics programme — names of real
 // systems (Сармат, Гранит, Ока, Шквал, Купол, Ратник…) are not used.
 roots:{RUS:['Кречет','Пустельга','Сыч','Клёст','Иволга','Дозор','Контур','Рубеж','Резерв','Ветер','Сполох','Зарница','Терек','Вьюга','Тайга','Ладога','Вереск','Ковыль','Тальник','Кремень','Огниво','Бурелом','Полынь','Тетива','Оберег','Острог','Свирь','Шелонь'],UKR:['Птах','Яструб','Вовк','Шершень','Оса','Джміль','Сич','Буревій','Сварог','Гайдамак','Чайка','Дніпро','Карпати','Вежа','Щит','Обрій','Іскра','Ватра','Колос','Горинь','Смерека','Ялиця','Вербена'],other:['Альфа','Вега','Орион','Сириус','Гамма','Кондор','Аргус','Борей','Зенит','Меридиан']},
 // Что именно заказал игрок: тип образца по ключевым словам приказа.
 BY_TEXT:[
  [/искусствен\S*\s+интеллект|(?<![\p{L}])ИИ(?![\p{L}])|нейросет|машинн\S*\s+обучен/iu,'система искусственного интеллекта','анализ обстановки и поддержка решений командиров'],
  [/барраж/i,'барражирующий боеприпас','поражение техники в ближнем тылу противника'],
  [/fpv|фпв/i,'ударный FPV-дрон','поражение техники и укрытий на переднем крае'],
  [/разведыв\S*\s+(?:дрон|бпла|беспилот)/i,'разведывательный БПЛА','разведка и передача данных подразделениям'],
  [/контрбатар|радиолокац|радар/i,'контрбатарейный радиолокатор','обнаружение огневых позиций артиллерии'],
  [/лазер/i,'лазерный комплекс ПВО','поражение дронов и ракет лучом'],
  [/оптоволок|оптическ\S*\s+(?:волок|кабел)|по\s+(?:проводу|кабелю)/i,'FPV-дрон на оптоволокне','удары без радиосвязи, которую не заглушит РЭБ'],
  [/гуманоид|человекоподоб|андроид|боев\S*\s+робот|робот\S*[-\s]+(?:солдат|штурмовик|пехотин)/i,'боевой человекоподобный робот','штурм позиций без риска для солдат'],
  [/сап[её]р|разминир/i,'робот-сапёр','разминирование проходов для штурмовых групп'],
  [/перехватчик|охот\S*\s+на\s+(?:дрон|беспилот)/i,'дрон-перехватчик','перехват вражеских дронов в воздухе'],
  [/безэкипаж\S*\s+(?:наземн|машин)|робот/i,'наземный безэкипажный комплекс','подвоз боеприпасов и эвакуация раненых'],
  [/безэкипаж\S*\s+(?:катер|лодк)|морск\S*\s+дрон/i,'безэкипажный катер','действия против кораблей и портов'],
  [/спутник|космич/i,'спутниковая система разведки','разведка и связь из космоса'],
  [/гиперзвук|крылат\S*\s+ракет|баллистич/i,'опытная ракета','поражение целей в глубине обороны'],
  [/(?<![\p{L}])ПВО(?![\p{L}])|противовоздуш|противоракет/iu,'комплекс ПВО малой дальности','прикрытие войск от авиации и дронов'],
  [/управлен\S*\s+огн/i,'система управления огнём','сокращение времени от обнаружения цели до удара']
 ],
 // Подготовка, внедрение и снабжение: замысел по словам приказа.
 BY_KIND:{
  training:[[/мобилиз|призыв|резервист|военнообязан|из\s+запаса/i,'мобилизационное развёртывание','призыв, оповещение и слаживание резервистов'],[/оператор|бпла|беспилот|дрон/i,1],[/штурм|слаживан/i,2],[/медиц|санитар|ранен/i,3]],
  adaptation:[[/обмен\S*\s+(?:боев\S*\s+)?(?:данн|донесен)|донесен|связ/i,0],[/мастерск|ремонт\S*\s+(?:дрон|бпла|беспилот)|доработ/i,1],[/экран|защит\S*\s+(?:брон|техник)|сброс/i,2],[/тактик|штурмов\S*\s+групп/i,3]],
  logistics:[[/склад|запас/i,1],[/ремонт|эвакуац/i,2],[/маскир/i,3],[/учёт|учет|снабжен|логист/i,0]]
 },
 DEFAULT:{adaptation:3,training:0,logistics:0},
 byKind(kind,text){const s=String(text||''),hit=(this.BY_KIND[kind]||[]).find(([re])=>re.test(s));if(!hit)return null;const c=typeof hit[1]==='number'?this.concepts[kind][hit[1]]:[hit[1],hit[2]];return c?{type:c[0],purpose:c[1]}:null;},
 byText(text){const s=String(text||''),hit=this.BY_TEXT.find(([re])=>re.test(s));if(!hit)return null;const goal=s.match(/(?:^|\s)для\s+([^.;!?]{8,140})/i);return {type:hit[1],purpose:goal?goal[1].trim():hit[2]};},
 // Названия образцов в кавычках: «Интеллект-Армия», «Прометей». Последнее —
 // обычно сам образец, первое — проект.
 quoted(text){return [...String(text||'').matchAll(/«([^»]{2,40})»/g)].map(m=>m[1].trim());},
 // Names of real systems: the design is this game's own.
 REAL:/^(?:сармат|искандер|калибр|кинжал|циркон|ланцет|орлан|герань|шахед|shahed|байрактар|bayraktar|джавелин|javelin|himars|хаймарс|панцирь|тор|бук|тополь|ярс|булава|авангард|посейдон|буревестник|пересвет|задира|армата|курганец|бумеранг|терминатор|солнцеп[её]к|ураган|смерч|торнадо|град|пион|мста|коалиция|гиацинт|тюльпан|красуха|ратник|купол|гранит|оникс|шквал|ока|скиф|стриж|лунь|филин|форпост|орион|корсар|альтиус|иноходец|охотник|нептун|вільха|ольха|стугна|лютий|лютый|бобер|бобёр|switchblade|phoenix|stinger|стингер|starlink|старлинк|patriot|пэтриот|iris|nasams|leopard|леопард|abrams|абрамс)(?:$|[-\s\d])/i,
 realName(n){return this.REAL.test(String(n||'').trim().replace(/^[«"]|[»"]$/g,''));},
 seed(text){let h=2166136261;for(const c of String(text))h=Math.imul(h^c.charCodeAt(0),16777619);return h>>>0;},
 freshName(tag,seed){
  const used=new Set(Object.values(this.ensure().sides).flatMap(s=>s.programs.map(p=>p.project?.name)).filter(Boolean)),roots=this.roots[tag]||this.roots.other,suf=['-М','-2','-К','-Б','-Д','-1','-Т','-С',''];
  for(let k=0;k<roots.length*suf.length;k++){const r=roots[(seed+k)%roots.length],n=r+suf[(Math.floor(seed/7)+k)%suf.length];if(!used.has(n))return n;}
  return roots[seed%roots.length]+'-'+(seed%90+10);
 },
 project(p,tag,date,raw={}){
  const base=this.prototypes[p.kind];if(!base)return;
  if(!p.project){const factor=G.diff==='hard'?1.25:1;let preset=base;
   if(p.kind==='technology'&&/рэб|радиоэлектрон|защит.{0,50}(дрон|беспилот)/i.test(p.title))preset={...base,name:'Барьер-М',type:'мобильный комплекс защиты от беспилотников',purpose:'защита подразделений от беспилотных аппаратов'};
   if(p.kind==='technology'&&this.focus(p.title)==='armor')preset={...base,name:'Опора',type:'комплекс модернизации бронетехники',purpose:'повышение возможностей бронетанковых подразделений'};
   if(p.kind==='technology'&&this.focus(p.title)==='air')preset={...base,name:'Горизонт',type:'опытный авиационный комплекс',purpose:'развитие возможностей авиации'};
   if(p.kind==='technology'&&this.focus(p.title)==='naval')preset={...base,name:'Бриз',type:'опытный корабельный комплекс',purpose:'развитие возможностей флота'};
   if(p.kind==='technology'&&this.focus(p.title)==='communications')preset={...base,name:'Связь',type:'комплекс обмена данными',purpose:'улучшение взаимодействия подразделений'};
   if(p.kind==='logistics'&&/производ|выпуск|завод|больше/i.test(p.title))preset={...base,name:'Поток',type:'программа расширения выпуска техники',purpose:'наращивание выпуска и пополнения средств удара',trials:30,service:90};
   const seed=this.seed([G.id||'',tag,p.kind,p.title,this.side(tag).programs.indexOf(p)].join('|'));
   const asked=p.kind==='technology'?this.byText(p.title):preset===base?this.byKind(p.kind,p.title):null;
   if(asked)preset={...base,...asked};
   // Свой приказ без узнаваемого замысла получает общий образец рода, а не
   // случайный: мобилизация — не «курсы тактической медицины». Технологии и
   // программы противника остаются разными от партии к партии.
   else if(preset===base){const pool=this.concepts[p.kind]||[],c=p.kind==='technology'||tag!==G.player?pool[seed%pool.length]:pool[this.DEFAULT[p.kind]||0];if(c)preset={...base,type:c[0],purpose:c[1]};}
   preset={...preset,name:this.quoted(p.title).at(-1)||this.freshName(tag,seed)};
   p.project={...preset,created:date,trialDays:Math.ceil(preset.trials*factor),serviceDays:Math.ceil(preset.service*factor),fictional:true};
  }
  if(!p.project.locked){const clean=(s,max)=>String(s||'').replace(/[<>\r\n]/g,' ').replace(/\b(?:p_|op_)[a-z0-9_]+\b/gi,'').trim().slice(0,max);
   if(typeof raw.name==='string'&&clean(raw.name,60)&&!this.realName(clean(raw.name,60)))p.project.name=clean(raw.name,60);
   if(typeof raw.equipment_type==='string'&&clean(raw.equipment_type,80))p.project.type=clean(raw.equipment_type,80);
   if(typeof raw.purpose==='string'&&clean(raw.purpose,140))p.project.purpose=clean(raw.purpose,140);
  }
  return p.project;
 },
 projectState(p,tag,date){
  const q=p.project;if(!q)return null;const end=p.end&&p.end<date?p.end:date,days=Math.max(0,D.diff(q.created,end));
  const stage=days>=q.serviceDays?'deployed':p.end&&p.end<=date?'paused':days<7?'design':days<q.trialDays?'trials':'introduction';
  return {tag,kind:p.kind,order:p.title,name:q.name,type:q.type,purpose:q.purpose,created:q.created,trialEnd:D.add(q.created,q.trialDays),serviceDate:D.add(q.created,q.serviceDays),stage,days,fictional:true};
 },
 projects(date=G.date){return Object.entries(this.ensure().sides).flatMap(([tag,s])=>s.programs.map(p=>this.projectState(p,tag,date)).filter(Boolean));},
 commitProjects(issue){
  issue.developmentProjects=this.projects(issue.to);
  let shown=0;
  for(const [tag,s] of Object.entries(this.ensure().sides))for(const p of s.programs){const q=this.projectState(p,tag,issue.to);if(!q)continue;
   if(q.stage!=='deployed'){
    if(tag===G.player&&p.project.lastStage!==q.stage&&shown<3){shown++;issue.events.push({date:issue.to,title:this.words(q.kind).titles[q.stage]+': «'+q.name+'»',text:this.stageText(q),tags:[tag],imp:2,developmentVerified:true,...(q.order?{order:q.order}:{})});}
    if(q.stage==='trials'&&p.project.lastStage!=='trials')this.condemn(p,q,issue);
    p.project.lastStage=q.stage;continue;
   }
   p.project.lastStage=q.stage;if(p.project.notified)continue;p.project.notified=true;
   // Opponent programmes are visible through the army summary, not as the
   // player's own development news.
   if(tag!==G.player)continue;
   issue.events.push({date:q.serviceDate>=issue.from?q.serviceDate:issue.to,title:this.words(q.kind).titles.deployed+': «'+q.name+'»',text:this.doneText(q),tags:[tag],imp:2,developmentVerified:true,...(q.order?{order:q.order}:{})});
   this.condemn(p,q,issue);
  }
 },
 // 2.0 beta 18: a design the world finds unacceptable — a combat robot that
 // chooses its target itself, a humanoid soldier, a chemical or incendiary
 // weapon — is condemned when it reaches the front and when it is adopted.
 CONTROVERSIAL:/человекоподоб|гуманоид|андроид|боев\S*\s+робот|робот\S*[-\s]+(?:солдат|убийц|штурмовик|пехотин)|автономн\S*\s+(?:боев|ударн|оруж|систем\S*\s+поражен)|без\s+участия\s+человека|химическ|биологическ|бактериолог|отравля|фосфор|зажигательн/i,
 controversial(q){return this.CONTROVERSIAL.test([q?.type,q?.purpose,q?.name].join(' '));},
 condemn(p,q,issue){
  if(!this.controversial(q)||q.kind!=='technology')return null;const done=p.project.condemned||(p.project.condemned={});const stage=q.stage==='deployed'?'deployed':'trials';if(done[stage])return null;done[stage]=issue.to;
  const T=`${q.type} «${q.name}»`,west=['USA','DEU','FRA','GBR'].filter(t=>G.C?.[t]&&t!==q.tag),foe=typeof Game!=='undefined'&&Game.enemies?Game.enemies(q.tag)[0]:null;
  const chem=/химическ|биологическ|бактериолог|отравля|фосфор|зажигательн/i.test(q.type+' '+q.purpose),k=this.seed(q.name+stage)%2;
  const who=foe&&q.tag!=='RUS'?'В Москве':'В Вашингтоне и Брюсселе';
  const e=stage==='trials'
   ?{title:k?`Мир осудил применение «${q.name}» на фронте`:`ООН потребовала остановить испытания «${q.name}»`,
     text:chem?`Сообщения о первом применении на фронте нового средства — ${T} — вызвали волну осуждения. Генсек ООН напомнил о запрете химического и зажигательного оружия против людей, Международный комитет Красного Креста потребовал допуска наблюдателей. ${who} заговорили о расследовании и новых санкциях.`
      :`Сообщения о первых испытаниях на фронте нового образца — ${T} — вызвали волну осуждения. Генсек ООН назвал машины, которые сами выбирают цель, «чертой, которую человечество не должно переходить». Human Rights Watch и Amnesty International призвали к международному запрету, а ${who.replace(/^В /,'в ')} заговорили об ограничениях на поставки электроники.`}
   :{title:k?`Принятие «${q.name}» на вооружение осудили в ООН`:`«${q.name}» на вооружении: мир требует запрета`,
     text:chem?`Решение принять на вооружение ${T} осудили в ООН и в столицах большинства стран. Организация по запрещению химического оружия созывает внеочередное заседание, Красный Крест предупреждает о жертвах среди мирных жителей. ${who} готовят ответные меры.`
      :`Решение принять на вооружение новый образец — ${T} — осудили в ООН и в правозащитных организациях. Генсек ООН призвал срочно начать переговоры о запрете автономного оружия; ${who.replace(/^В /,'в ')} обсуждают запрет на поставки компонентов для боевой робототехники. Даже нейтральные страны просят не применять такие машины в городах.`};
  const ev={date:issue.to,...e,tags:[...new Set([q.tag,...west.slice(0,2)])],imp:2,cause:'ответ на '+(stage==='trials'?'применение':'принятие на вооружение')+' «'+q.name+'»',developmentVerified:true,controversy:true};
  issue.events.push(ev);
  if(typeof WorldSim!=='undefined')try{WorldSim.fact('condemned:'+q.tag+':'+q.name+':'+stage,issue.to,'Мир осудил '+(stage==='trials'?'применение на фронте':'принятие на вооружение')+': '+T+'. ООН и правозащитники требуют запрета; западные столицы обсуждают ответные ограничения.',{actor:q.tag,domain:'engine'});}catch(_){}
  return ev;
 },
 // Слова этапов по роду программы: подготовка резервистов не «проходит
 // испытания» и не «принимается на вооружение» — это слова разработки.
 WORDS:{
  technology:{area:'Разработка',titles:{design:'Начата разработка',trials:'Испытания проекта',introduction:'Подготовка к внедрению',paused:'Работы приостановлены',deployed:'Принят на вооружение'},card:{design:'Подготовка опытного образца',trials:'Проходят испытания',introduction:'Подготовка к принятию',deployed:'Принят на вооружение'},plan:'план принятия'},
  adaptation:{area:'Внедрение',titles:{design:'Начато внедрение',trials:'Опробование в войсках',introduction:'Внедрение в войсках',paused:'Внедрение приостановлено',deployed:'Внедрение завершено'},card:{design:'Подготовка к опробованию',trials:'Опробуется в первых подразделениях',introduction:'Внедряется во всех войсках',deployed:'Внедрено во всех войсках'},plan:'внедрение во всех войсках'},
  training:{area:'Подготовка',titles:{design:'Начата подготовка',trials:'Первая очередь подготовки',introduction:'Подготовка в полном объёме',paused:'Подготовка приостановлена',deployed:'Подготовка завершена'},card:{design:'Развёртывание программы',trials:'Идёт первая очередь',introduction:'Подготовка в полном объёме',deployed:'Программа выполнена'},plan:'полный объём'},
  logistics:{area:'Снабжение',titles:{design:'Начато развёртывание',trials:'Первая очередь',introduction:'Развёртывание в полном объёме',paused:'Работы приостановлены',deployed:'Развёртывание завершено'},card:{design:'Подготовка первой очереди',trials:'Развёртывается первая очередь',introduction:'Развёртывание в полном объёме',deployed:'Работает в полном объёме'},plan:'полный ввод'}
 },
 words(kind){return this.WORDS[kind]||this.WORDS.technology;},
 cap(s){s=String(s||'');return s.charAt(0).toUpperCase()+s.slice(1);},
 // Each stage has its own wording: two stage cards are never word-for-word equal.
 stageText(q){const T=this.cap(q.type)+' «'+q.name+'»',a=D.ru(q.trialEnd),b=D.ru(q.serviceDate),k=q.kind;
  if(q.stage==='paused')return `${T}: ${k==='adaptation'?'внедрение приостановлено':k==='training'?'подготовка приостановлена':'работы приостановлены'}. Назначение: ${q.purpose}. Дальнейшие сроки зависят от возобновления работ.`;
  if(k==='adaptation')return q.stage==='design'?`${T}: начато внедрение. Назначение: ${q.purpose}. Опробование в первых подразделениях — до ${a}, внедрение во всех войсках — ${b}.`
   :q.stage==='trials'?`${T}: опробуется в первых подразделениях до ${a}. По итогам опыт переносится во все войска (план — ${b}).`
   :`${T}: опробование завершено, опыт переносится в остальные подразделения. Внедрение во всех войсках — ${b}.`;
  if(k==='training')return q.stage==='design'?`${T}: программа запущена. Назначение: ${q.purpose}. Первая очередь — до ${a}, полный объём — ${b}.`
   :q.stage==='trials'?`${T}: идёт первая очередь, она завершится к ${a}. Полный объём программы — ${b}.`
   :`${T}: первая очередь завершена, подготовка идёт в полном объёме, подготовленные подразделения поступают в войска. Завершение программы — ${b}.`;
  if(k==='logistics')return q.stage==='design'?`${T}: начато развёртывание. Назначение: ${q.purpose}. Первая очередь — до ${a}, полный ввод — ${b}.`
   :q.stage==='trials'?`${T}: развёртывается первая очередь, она будет готова к ${a}. Полный ввод — ${b}.`
   :`${T}: первая очередь работает, идёт развёртывание в полном объёме. Полный ввод — ${b}.`;
  return q.stage==='design'?`${T}: начата разработка. Назначение: ${q.purpose}. Испытания опытного образца — до ${a}, принятие на вооружение планируется ${b}.`
   :q.stage==='trials'?`${T}: опытный образец передан на испытания, они продлятся до ${a}. От их итогов зависит решение о принятии на вооружение (план — ${b}).`
   :`${T}: испытания завершены, идёт подготовка серийного выпуска и обучение расчётов. Принятие на вооружение — ${b}.`;},
 doneText(q){const T=this.cap(q.type)+' «'+q.name+'»';
  return q.kind==='adaptation'?`${T}: внедрение во всех войсках завершено. Назначение: ${q.purpose}. Эффект нарастает по мере освоения и учитывается в возможностях армии.`
   :q.kind==='training'?`${T}: программа выполнена в полном объёме, подготовленные подразделения переданы в войска. Назначение: ${q.purpose}. Эффект учитывается в возможностях армии.`
   :q.kind==='logistics'?`${T}: развёртывание завершено, всё работает в полном объёме. Назначение: ${q.purpose}. Эффект учитывается в возможностях армии.`
   :`${T}: испытания завершены, образец поступил на вооружение. Назначение: ${q.purpose}. Освоение войсками идёт постепенно и учитывается в возможностях армии.`;},
 // Короткая строка о сроках для ответа на приказ.
 timeline(p){const a=D.ru(p.trialEnd),b=D.ru(p.serviceDate),k=p.kind;
  if(p.stage==='deployed')return k==='adaptation'?`внедрение во всех войсках завершено ${b}.`:k==='training'?`программа выполнена в полном объёме ${b}.`:k==='logistics'?`развёртывание завершено ${b}.`:`испытания завершены, принят на вооружение ${b}.`;
  if(p.stage==='paused')return k==='adaptation'?'внедрение приостановлено; сроки требуют пересмотра.':k==='training'?'подготовка приостановлена; сроки требуют пересмотра.':k==='logistics'?'работы приостановлены; сроки требуют пересмотра.':'работы приостановлены; срок принятия требует пересмотра.';
  return k==='adaptation'?`опробование в первых подразделениях до ${a}, внедрение во всех войсках — ${b}.`:k==='training'?`первая очередь до ${a}, полный объём программы — ${b}.`:k==='logistics'?`первая очередь до ${a}, полный ввод — ${b}.`:`испытания до ${a}, план принятия на вооружение — ${b}.`;},
 narrative(kinds,issue,order){let rows=(issue.developmentProjects||[]).filter(p=>p.tag===G.player&&kinds.includes(p.kind));
  // Ответ на приказ — о проекте этого приказа, а не о самом свежем.
  const own=order?rows.filter(p=>p.order===String(order).slice(0,240)||this.quoted(order).includes(p.name)):[];if(own.length)rows=own;if(!rows.length)return '';
  return rows.slice(-2).map(p=>`${this.cap(p.type)} «${p.name}»: `+this.timeline(p)).join(' ')+(rows.every(p=>p.stage==='paused')?'':' Сроки предполагают продолжение работ.');
 },
 // Program growth IS world favorability, not map math: on normal the world is
 // a little kinder to everyone's development. Sieges, supply and frontage stay
 // difficulty-neutral (see Front.advanceKm and Combat.siege).
 pace(kind){return G.diff==='hard'?1:({technology:1.25,adaptation:2,training:1.7,logistics:1.8}[kind]||1);},
 validDate(s){try{return /^\d{4}-\d{2}-\d{2}$/.test(s)&&D.fmt(D.parse(s))===s;}catch(_){return false;}},
 devWords:/разраб|созда|производ|выпуск|завод|технолог|обуч|подготов|снабж|логист|внедр|проект|модерниз|оснащ|закуп|инженер|испыт|поступ|поставк|поставл/i,
 // 2.0 beta 18 (party 1): «напрячь инженеров… придумывать новые технологии…
 // тестировать всё здесь и сейчас» became «тактика малых штурмовых групп»: the
 // word «опыт» made it adaptation. An order to invent is a new design.
 INVENT:/придум|изобрет|нов\S*\s+(?:технолог|оружи|образц|вооружен|систем|разработ|вид\S*\s+оруж)|прототип|конструктор|опытн\S*\s+образ|инженер/i,
 devKind(c,text){const k=c?.kind==='military_production'?'logistics':c?.kind;return k==='adaptation'&&this.INVENT.test(String(text||''))?'technology':k;},
 kinds(text){
  const s=String(text||'');const c=typeof Intent==='undefined'?null:Intent.lookup(s);if(c)return Intent.ready(c)&&['technology','adaptation','training','logistics','military_production'].includes(c.kind)?[this.devKind(c,s)]:[];if(typeof Intent!=='undefined'&&(Intent.deferred(s)||Intent.media(s)))return [];if(!/военн|боев|арм|войск|вс\s*рф|бпла|беспилот|дрон|рэб|оборонн|инженер|вооруж|солдат|артиллер|гаубиц|бронетех|танк|ракет|нов.{0,15}техник|(?:больше|выпуск|производ).{0,30}техник/i.test(s))return [];
  const out=[];
  if(/исслед|изуч|разраб|придум|созда.{0,30}(нов|защит|средств)|нов.{0,15}техник|технолог|инженер|инновац|опытн.{0,12}образ/i.test(s))out.push('technology');
  if(/боев.{0,12}опыт|опыт.{0,35}войн|адапт|испыт|тестир|внедр|урок.{0,12}войн/i.test(s))out.push('adaptation');
  if(/обуч|переподгот|подготов.{0,20}(личн|военн|солдат|арм|войск)|учени[яй]/i.test(s))out.push('training');
  if(/снабжен|логист|ремонт.{0,15}техник|производ|выпуск|оснащ|импортозамещ|больше.{0,20}(танк|дрон|техник|боеприпас|ракет)/i.test(s))out.push('logistics');
  return out;
 },
 ensure(){
  if(G.military&&G.military.v===1)return G.military;
  G.military={v:1,sides:{}};
  // Old saves can recover development only from dated, recorded orders. This
  // never changes their front or assumes that unrecorded research happened.
  // Orders without a preserved contract recover through the text classifier.
  for(const a of G.acts||[]){
   if(a.k==='ev'||!this.validDate(a.date)||a.date>G.date)continue;
   const c=Intent.contract(a);
   if(c){
    if(c.mode!=='execute'||c.conditions?.length||!['technology','adaptation','training','logistics','military_production'].includes(c.kind))continue;
    const kind=c.kind==='military_production'?'logistics':c.kind;
    this.program(G.player,kind,a.t,a.date,c.operation==='cancel'?'cancelled':'active');
   }else{
    const cancel=/отмен|прекрат|сверн/i.test(a.t);
    for(const kind of this.kinds(a.t))this.program(G.player,kind,a.t,a.date,cancel?'cancelled':'active');
   }
  }
  for(const p of G.procs||[])if(this.validDate(p.start)&&p.start<=G.date){
   const owner=p.owner||G.player,source=owner===G.player?Intent.processOrder(p):null;
   if(owner===G.player&&!source)continue;
   const kinds=this.kinds(source?source.t:p.title);for(const kind of kinds)this.program(owner,kind,source?source.t:p.title,p.start,p.status);
  }
  return G.military;
 },
 side(tag){const m=this.ensure();return m.sides[tag]||(m.sides[tag]={base:{technology:50,adaptation:50,training:50,logistics:50},programs:[]});},
 program(tag,kind,title,date,status='active'){
  if(!tag||!this.labels[kind]||!this.validDate(date))return;
  const s=this.side(tag),focus=this.focus(title),named=this.quoted(title),active=s.programs.find(p=>p.kind===kind&&!p.end&&(kind!=='technology'||this.focus(p.title)===focus)&&(!named.length||this.quoted(p.title).some(n=>named.includes(n))));
  if(['cancelled','paused','failed','done'].includes(status)){
   if(status==='done'&&active?.ongoing)return;
   for(const p of s.programs.filter(p=>p.kind===kind&&!p.end&&(focus==='general'||this.focus(p.title)===focus)))p.end=date<p.start?p.start:date;return;
  }
  if(active)return;
  s.programs.push({kind,title:String(title||this.labels[kind]).slice(0,240),start:date});
 },
 order(text,tag,date,intent){
  if(/^\s*(?:как|что если|стоит ли|можно ли|расскажи|обсуди)/i.test(String(text)))return;
  const kinds=this.kinds(text),cancel=typeof Intent!=='undefined'&&Intent.lookup(text)?Intent.lookup(text).operation==='cancel':/отмен|прекрат|останов|сверну|не\s+(?:нужно\s+|надо\s+)?(разраб|изуч|придум|увелич|ускор|строить|внедр|испыт|тестир|обуч)/i.test(String(text));
  // Классификатор ИИ добавляет программу, только если приказ о развитии армии:
  // десант или удар «производством» не становятся.
  if(!kinds.length&&intent&&this.devWords.test(String(text)))kinds.push(intent==='adaptation'&&this.INVENT.test(String(text))?'technology':intent);
  // Именованный проект — одна программа, а не все разделы сразу.
  if(kinds.length>1&&this.quoted(text).length)kinds.splice(1);
  for(const kind of kinds){this.program(tag,kind,text,date,cancel?'cancelled':'active');if(!cancel){const p=this.side(tag).programs.find(p=>p.kind===kind&&!p.end&&(kind!=='technology'||this.focus(p.title)===this.focus(text)));if(p)p.ongoing=true;}}
 },
 prepare(d,from,end,acts=G.drafts||[]){
  if(typeof Intent!=='undefined')acts=Intent.resolve(acts,d);
  this.ensure();for(const a of acts)if(a.k!=='ev'&&!String(a.t).includes('[операция:')){const c=Intent.contract(a);if(c){if(Intent.permits(a,['technology','adaptation','training','logistics','military_production'])){const kind=this.devKind(c,a.t);this.program(G.player,kind,a.t,from,c.operation==='cancel'?'cancelled':'active');if(c.operation!=='cancel'){const p=this.side(G.player).programs.find(p=>p.kind===kind&&!p.end);if(p)p.ongoing=true;}}}else this.order(a.t,G.player,from,Intent.military(a));}
  // The opponent's own programme starts after the player's side exists, so the
  // player's projects stay first in reports and lists.
  if(typeof EnemyAI!=='undefined')EnemyAI.ensure(from);
  const authorized=new Set(this.side(G.player).programs.filter(p=>!p.end).map(p=>p.kind));
  for(const p of d.military_projects||[]){
   const tag=Game.tag(p.owner),kind=p.kind;if(!tag||!G.C[tag]||!this.labels[kind])continue;
   if(tag===G.player&&!authorized.has(kind))continue;
   const date=this.validDate(p.date)&&p.date>=from&&p.date<=end?p.date:from;
   const status=String(p.status||'active');if(tag===G.player&&['cancelled','paused','failed'].includes(status))continue;
   if(tag!==G.player)this.program(tag,kind,p.title,['done','failed','cancelled','paused'].includes(status)?end:date,status);
   const focus=this.focus((p.purpose||'')+' '+(p.equipment_type||'')+' '+(p.title||'')),candidates=this.side(tag).programs.filter(x=>x.kind===kind&&!x.end),active=candidates.find(x=>focus!=='general'&&this.focus(x.title)===focus)||candidates.at(-1);if(active)this.project(active,tag,from,p);
  }
  // Existing AI process descriptions are supported too, but their percentages
  // do not bypass the time required for testing, training and deployment.
  for(const p of d.processes||[]){
   const old=(G.procs||[]).find(q=>q.id===p.id),tag=Game.tag(p.owner||old?.owner)||G.player,title=p.title||old?.title||'';
   const status=String(p.status||'active');if(tag===G.player&&['cancelled','paused','failed'].includes(status))continue;
   for(const kind of this.kinds(title))if(tag!==G.player)this.program(tag,kind,title,status==='active'?from:end,status);
  }
 },
 finalizeProjects(from){for(const [tag,s] of Object.entries(this.ensure().sides))for(const p of s.programs)if(!p.end){this.project(p,tag,from);p.project.locked=true;}},
 profile(tag,date=G.date){
  const s=this.side(tag),values={};
  for(const kind of Object.keys(this.labels)){
   const intervals=s.programs.filter(p=>p.kind===kind&&p.start<date).map(p=>[p.start,p.end&&p.end<date?p.end:date]).sort((a,b)=>a[0].localeCompare(b[0]));
   let days=0,start=null,end=null;
   for(const [a,b] of intervals){if(start===null){start=a;end=b;}else if(a<=end){if(b>end)end=b;}else{days+=Math.max(0,D.diff(start,end));start=a;end=b;}}
   if(start!==null)days+=Math.max(0,D.diff(start,end));
   const base=Math.max(0,Math.min(100,Number.isFinite(+s.base[kind])?+s.base[kind]:50));
   values[kind]=base+(100-base)*(1-Math.exp(-this.rates[kind]*this.pace(kind)*days/1500));
  }
  if(typeof WorldSim!=='undefined'){values.technology=Math.min(100,values.technology+WorldSim.effects(tag,'research',date)*2);values.logistics=Math.min(100,values.logistics+WorldSim.effects(tag,'logistics',date)*2);}
  const quality=values.technology*.35+values.adaptation*.30+values.training*.20+values.logistics*.15;
  return {values,quality,programs:s.programs.filter(p=>p.start<=date&&(!p.end||p.end>date))};
 },
 balance(by,defender,date=G.date){
  const attack=this.profile(by,date).quality,defense=this.profile(defender,date).quality;
  return {attacker:by,defender,attack:+attack.toFixed(2),defense:+defense.toFixed(2),multiplier:Math.max(.55,Math.min(1.8,Math.exp((attack-defense)/45)))};
 },
 combatBalance(by,defender,t,date=G.date){
  const base=this.balance(by,defender,date);if(typeof Infra==='undefined')return base;
  const support=tag=>.55+.15*Infra.availability(tag,'air')+.15*Infra.availability(tag,'comm')+.15*Infra.availability(tag,'equipment');
  const local=Infra.force(defender,t),ratio=support(by)/support(defender);
  return {...base,defenderForce:local,infrastructureRatio:ratio,multiplier:Math.max(.25,Math.min(3,base.multiplier*ratio/local))};
 },
 brief(){
  const tags=new Set([G.player,...Game.enemies(G.player)]);
  return [...tags].map(tag=>{const p=this.profile(tag);return `${tag}: ${Object.entries(p.values).map(([k,v])=>this.labels[k]+' '+Math.round(v)+'/100').join(', ')}. Действующие программы: ${p.programs.map(x=>x.title+' (с '+x.start+')'+(x.project?(x.kind==='technology'?' · опытный проект «':' · программа «')+x.project.name+'», '+x.project.type+'; '+this.words(x.kind).plan+' '+D.add(x.project.created,x.project.serviceDays):'')).join('; ')||'нет'}`;}).join('\n');
 },
 changes(from,to){
  const out=[];for(const tag of Object.keys(this.ensure().sides)){
   const a=this.profile(tag,from),b=this.profile(tag,to);
   for(const kind of Object.keys(this.labels))if(b.values[kind]-a.values[kind]>.05)out.push({tag,kind,from:+a.values[kind].toFixed(1),to:+b.values[kind].toFixed(1)});
  }return out;
 }
};
