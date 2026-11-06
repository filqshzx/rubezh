// Толкователь приказов. Текст игрока превращается в структуру
// {kind, from, targets, regions}, сверенную с картой; игрок видит «понял так»
// до перехода хода. ИИ только предлагает толкование — проверяет его код.
const Orders={
 // Разговорные названия областей.
 COLLOQUIAL:{'херсонщин':['UA-65'],'харьковщин':['UA-63'],'сумщин':['UA-59'],'черниговщин':['UA-74'],'киевщин':['UA-32'],'николаевщин':['UA-48'],'одесщин':['UA-51'],'одессщин':['UA-51'],'полтавщин':['UA-53'],'днепропетровщин':['UA-12'],'днепровщин':['UA-12'],'житомирщин':['UA-18'],'луганщин':['UA-09'],'донетчин':['UA-14'],'донбас':['UA-14','UA-09'],'приазов':['UA-23','UA-14'],'слобожанщин':['UA-63','UA-59'],'крим':['UA-43']},
 REGION_NOUN:/^(?:област|обл$|регион|кра[ияю]|земл|территор)/,
 _regions:null,
 regionIndex(){
  if(this._regions&&this._regions.g===Game.regions)return this._regions.list;
  const list=Game.regions.filter(r=>!r.whole&&Front.has(r.id)&&/област|край/.test(r.n)&&!/\(/.test(r.n)).map(r=>{const base=Front.norm(r.n.replace(/ область| край/g,'')),root=base.replace(/(?:ская|цкая|ский|цкий)$/,'');return {id:r.id,name:r.n,base,root,adj:base.endsWith('цкая')?root+'цк':root+'ск'};});
  this._regions={g:Game.regions,list};return list;
 },
 regionName(id){const r=Game.regions.find(x=>x.id===id);return r?r.n:id;},
 tokens(text){return (String(text||'').match(/[\p{L}\p{N}]+/gu)||[]).map(x=>Front.norm(x));},
 // Области в тексте и слова, которые их обозначили (чтобы не принять
 // «херсонскую область» за город Херсон).
 regions(text){
  const tokens=this.tokens(text),ids=new Set(),used=new Set();
  for(const r of this.regionIndex())tokens.forEach((w,i)=>{
   if(w.startsWith(r.adj)&&tokens.slice(i+1,i+3).some(n=>this.REGION_NOUN.test(n))){ids.add(r.id);used.add(i);}
   else if(w.startsWith(r.adj)&&w.length<=r.adj.length+3&&tokens.slice(Math.max(0,i-2),i).some(n=>/^(?:вс[юяей]|цел|област)/.test(n))){ids.add(r.id);used.add(i);}
  });
  tokens.forEach((w,i)=>{for(const [stem,list] of Object.entries(this.COLLOQUIAL))if(list&&w.startsWith(stem)){list.forEach(id=>ids.add(id));used.add(i);}});
  return {ids:[...ids].filter(id=>Front.has(id)),used};
 },
 // Текст без слов, обозначивших области: в нём ищутся города.
 strip(text,used){if(!used.size)return text;let i=-1;return String(text).replace(/[\p{L}\p{N}]+/gu,w=>(++i,used.has(i)?' ':w));},
 towns(text){const {used}=this.regions(text);return TurnFlow.targets(this.strip(text,used));},
 kind(text){
  const s=String(text||'');
  if(typeof Intent!=='undefined'&&(Intent.deferred(s)||Intent.media(s)))return 'other';
  if(typeof Intelligence!=='undefined'&&Intelligence.strikeOnly(s))return 'strike';
  if(/отступ|отвести|отвод|отойти|оставить\s+(?:город|позиц)/i.test(s))return 'withdraw';
  if(/окруж|кот[её]л|кольц|охват|клещ/i.test(s)&&(typeof Operations==='undefined'||Operations.offensive(s)))return 'encircle';
  if(typeof Operations!=='undefined'&&Operations.offensive(s))return 'offensive';
  if(/оборон|удерж|укреп|закреп|не\s+сдава/i.test(s))return 'defend';
  return 'other';
 },
 // «Везде, где возможно», «повсеместно», «ввод войск» без цели — вся линия соприкосновения.
 wideWords:/(?:по\s+)?всей\s+(?:линии\s+)?(?:фронт|соприкосновени)|по\s+всему\s+фронту|на\s+всех\s+(?:направлени|участк)|по\s+всем\s+направлени|(?<!\p{L})везде(?!\p{L})|повсюду|повсеместн|общее\s+наступлен|широк(?:ое|им)\s+наступлен|(?:ввод|вве[сд]т\S*|вторжени)\s+(?:\S+\s+){0,3}?войск/iu,
 general(text){return this.wideWords.test(String(text||''));},
 mine(t,tag=G.player){if(!t)return false;const o=Operations.owner(t);return !!o&&Front.side(tag).has(o);},
 // Детерминированное толкование: работает без ИИ и служит проверкой для него.
 parse(text,tag=G.player){
  let s=String(text||'').replace(/\[[^\]]+\]/g,' ');const kind=this.kind(s),plan={t:String(text||''),kind,from:null,targets:[],regions:[],wide:false,notes:[],source:'rules'};
  if(!['offensive','encircle','defend','withdraw'].includes(kind)){plan.summary=this.summary(plan);return plan;}
  Front.ensure();
  // «Сомкнуть клещи», «расширить коридор»: геометрический манёвр виден из
  // текста, поэтому удерживаемый город-якорь не выбрасывается из целей.
  if(kind==='encircle'&&typeof Maneuvers!=='undefined'){const m=Maneuvers.kind(s);if(m)plan.maneuver=m;}
  // «Силами группировки «Юг»…»: исполнитель, а не город («Днепр»).
  const force=typeof Formations==='undefined'?null:Formations.find(s,tag);
  if(force){plan.force=force.name;plan.forceId=force.id;s=s.replace(/(?:группировк\p{L}*|оперативн\p{L}*\s+командован\p{L}*|ОК)\s*«[^»]+»|группировк\p{L}*\s+[\p{L}-]+|(?<!\p{L})ООС(?!\p{L})/giu,' ');}
  // «из А в Б», «от А к Б», «с плацдарма у А на Б»: А — исходный район.
  const m=s.match(/(?:^|[\s,])(?:из|от|со\s+стороны|с\s+направлени[яе]|с\s+плацдарма\s+(?:у|под|в)|со?)\s+(.+?)\s+(?:в\s+сторону|в\s+направлении|на|в|к|до)\s+(.+)$/iu);
  let fromText='',toText=s;
  if(m){const src=this.towns(m[1]);if(src.length){fromText=m[1];toText=m[2];plan.from=src[0].name;}}
  if(!plan.from){const b=s.match(/^(.+?)\s(?:из|от|со\s+стороны)\s+(.+)$/iu);if(b){const src=this.towns(b[2]);if(src.length){toText=b[1];plan.from=src[0].name;}}}
  const reg=this.regions(toText);plan.regions=reg.ids;
  let towns=TurnFlow.targets(this.strip(toText,reg.used));
  if(!plan.from&&['offensive','encircle'].includes(kind)){const own=towns.filter(t=>this.mine(t,tag)),foe=towns.filter(t=>!this.mine(t,tag));if(own.length&&foe.length){plan.from=own[0].name;towns=foe;}}
  plan.targets=towns.map(t=>t.name).filter(n=>Front.norm(n)!==Front.norm(plan.from||''));
  plan.wide=!plan.targets.length&&!plan.regions.length&&this.general(s);
  if(force){if(!plan.from&&['offensive','encircle'].includes(kind))plan.from=Formations.base(force);if(!plan.targets.length&&!plan.regions.length&&!plan.wide&&['offensive','encircle'].includes(kind))plan.targets=Formations.frontTargets(force);}
  return this.check(plan,tag);
 },
 // Проверка против карты: источник свой и снабжаемый, цели — у противника.
 check(plan,tag=G.player){
  plan.notes=[];
  if(plan.from){const t=Front.find(plan.from);if(!t){plan.notes.push('Исходный район «'+plan.from+'» не найден на карте.');plan.from=null;}else if(!this.mine(t,tag)){plan.notes.push(t.name+' сейчас не под нашим контролем — исходным районом быть не может.');plan.from=null;}else plan.from=t.name;}
  plan.targets=[...new Set((plan.targets||[]).map(n=>Front.find(n)).filter(Boolean).map(t=>t.name))];
  plan.regions=[...new Set((plan.regions||[]).filter(id=>Front.has(id)))];
  if(plan.operation!=='cancel'&&!plan.maneuver&&['offensive','encircle'].includes(plan.kind)){
   const held=plan.targets.filter(n=>this.mine(Front.find(n),tag));if(held.length){plan.notes.push(held.join(', ')+' уже под нашим контролем.');plan.targets=plan.targets.filter(n=>!held.includes(n));}
   const regHeld=plan.regions.filter(id=>this.regionHeld(id,tag));if(regHeld.length){plan.notes.push(regHeld.map(id=>this.regionName(id)).join(', ')+' уже полностью под нашим контролем.');plan.regions=plan.regions.filter(id=>!regHeld.includes(id));}
   if(!plan.targets.length&&!plan.regions.length&&!plan.wide)plan.notes.push('Цель наступления не определена: назовите город или область.');
  }
  plan.summary=this.summary(plan);return plan;
 },
 regionHeld(id,tag){const side=Front.side(tag),F=Front;let any=false;for(let i=0;i<F.own.length;i++){if(!F.pass(i)||F.F.regs[F.reg[i]]!==id)continue;any=true;if(!side.has(G.front.tags[F.own[i]]))return false;}return any;},
 summary(p){
  const verb={offensive:'Наступление',encircle:'Окружение',defend:'Оборона',withdraw:'Отвод войск',strike:'Удар',other:'Распоряжение'}[p.kind]||'Распоряжение';
  if(p.kind==='strike'||p.kind==='other')return verb+' — исполняется по тексту приказа.';
  const goal=[...p.regions.map(id=>this.regionName(id)+' (вся область)'),...p.targets].join(', ');
  return verb+(p.force?' силами: '+p.force:'')+(goal?(p.kind==='defend'?' — ':' — цель: ')+goal:p.wide?' по всей линии соприкосновения':'')+(p.from?'; исходный район — '+p.from:'')+'.';
 },
 // Толкование ИИ: предлагает структуру, код её проверяет. Ошибка — правила.
 async interpret(drafts){
  const list=drafts.filter(a=>a.k!=='ev'&&!Intent.contract(a)&&!(a.plan&&a.plan.source==='ai'&&a.plan.t===a.t));if(!list.length||typeof AI==='undefined'||!AI.hasKey())return false;
  const regions=this.regionIndex().map(r=>r.id+' '+r.name).join('; ');
  const rows=list.map((a,i)=>{const p=this.parse(a.t);return `${i+1}. «${a.t}» — по правилам: ${p.summary}`;}).join('\n');
  const prompt=`Ты — оперативный офицер штаба ${Game.cn(G.player)}. Разбери приказы руководителя. Для каждого определи:
type: offensive | encircle | defend | withdraw | strike | other;
from: исходный район (город, откуда наступают; он должен быть нашим) или null;
targets: города-цели (только те, что названы или явно подразумеваются);
regions: id областей, если цель — область целиком («наступай на херсонскую область» — это вся область UA-65, а не только город Херсон);
whole_front: true, если приказ касается всей линии фронта.
«Из А в Б», «от А к Б»: А — исходный район, Б — цель. Не придумывай городов, которых нет в приказе.
Области на карте: ${regions}.
Приказы:
${rows}
Ответ — JSON: {"orders":[{"n":1,"type":"offensive","from":null,"targets":[],"regions":[],"whole_front":false}]}`;
  try{
   const {data}=await AI.call('lite',{system:'Отвечай только JSON без пояснений.',prompt,temp:.2,max:2048,think:'low',timeout:45000,json:true});
   for(const r of (data&&data.orders)||[]){const a=list[+r.n-1];if(!a)continue;const kinds=['offensive','encircle','defend','withdraw','strike','other'];
    const plan={t:a.t,kind:kinds.includes(r.type)?r.type:this.kind(a.t),from:r.from?String(r.from):null,targets:(Array.isArray(r.targets)?r.targets:[]).map(String).slice(0,8),regions:(Array.isArray(r.regions)?r.regions:[]).map(String).slice(0,6),wide:!!r.whole_front,source:'ai'};
    const rules=this.parse(a.t);if(rules.kind==='strike'||rules.kind==='other')plan.kind=rules.kind;
    a.plan=this.normalizeWide(this.check(plan),a.t);if(!a.plan.targets.length&&!a.plan.regions.length&&!a.plan.wide&&(rules.targets.length||rules.regions.length))a.plan={...rules};
   }
   return true;
  }catch(e){console.warn('Orders.interpret',e);return false;}
 },
 // Исправляем только однозначный общий наступательный приказ без названных
 // мест. ИИ не должен подменять его выдуманными городами. Ограничения,
 // приказы с географией, отмена и другие типы остаются без изменений.
 unscopedWide(text){
  if(!this.general(text))return false;
  if(typeof Strategy!=='undefined'&&(Strategy.stopped(text)||Strategy.ban(text)))return false;
  const p=this.parse(text);return p.kind==='offensive'&&p.wide&&!p.targets.length&&!p.regions.length;
 },
 normalizeWide(plan,text){
  if(!plan||plan.kind!=='offensive'||plan.operation==='cancel'||plan.maneuver||(plan.restrictions||[]).length||!this.unscopedWide(text))return plan;
  return this.check({...plan,t:text,targets:[],regions:[],wide:true});
 },
 // План приказа: сохранённый (если текст не менялся) или по правилам.
 of(a){const c=Intent.contract(a);if(c)return Intent.ready(c)&&c.kind==='ground'?this.normalizeWide(c.plan||this.parse(a&&a.t),a.t):{t:a.t,kind:'other',targets:[],regions:[],notes:[],summary:c.goal,source:'intent'};return a&&a.plan&&a.plan.t===a.t?this.normalizeWide(a.plan,a.t):this.parse(a&&a.t);},
 // Короткая строка для промпта хода.
 brief(acts){return acts.map((a,i)=>a.k==='ev'?null:{n:i+1,p:this.of(a)}).filter(x=>x&&['offensive','encircle','defend','withdraw'].includes(x.p.kind)).map(x=>`Приказ ${x.n} понят так: ${x.p.summary}${x.p.notes.length?' Замечания: '+x.p.notes.join(' '):''}`).join('\n');}
};
