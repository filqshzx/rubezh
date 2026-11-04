// Explicit game rules, not an econometric forecast. GDP is an annual level in
// billion dollars; inflation/stability changes are percentage/index points.
const Economy={
 rules:{tax:{title:'Изменение налоговой нагрузки',growth:-.15,inflation:-.04,stability:-.2,revenue:1},welfare:{title:'Поддержка пострадавших граждан',growth:.12,inflation:.025,stability:.5,revenue:-1},industry:{title:'Развитие производства',growth:.25,inflation:.015,stability:.1,revenue:-1},recovery:{title:'Восстановление инфраструктуры',growth:.12,inflation:.015,stability:.35,revenue:-1}},
 // 2.0 beta 17: одинаковые оценки двух разных мер (продуктовые карточки и
 // выплаты гражданам, прогон №9) выглядели копией: подпись называет правило и
 // масштаб, по которым игра считала.
 scale(p){if(p.kind==='tax')return 'Изменение налоговой ставки на '+(p.amount>0?'+':'')+p.amount+' п.п.';const a=+p.amount||1;return 'Расчёт по правилу «'+this.rules[p.kind].title+'»: '+String(a).replace('.',',')+'% годового ВВП в год'+(a===1?' — стандартный размер меры этого рода':'')+'; расходы ведёт правительство';},
 classify(text){
  const s=String(text||'');const c=typeof Intent==='undefined'?null:Intent.lookup(s);if(c)return Intent.ready(c)&&['tax','industry','recovery','welfare'].includes(c.kind)?{kind:c.kind,amount:Number.isFinite(c.amount)?c.amount:1,text:s}:null;if(typeof Intent!=='undefined'&&(Intent.deferred(s)||Intent.media(s)))return null;if(Operations.offensive(s))return null;
  if(/^\s*(?:как|что если|стоит ли|можно ли|расскажи|обсуди)|не\s+(?:нужно\s+|надо\s+)?(?:увелич|ускор|масштаб|строить|производить|выпускать)/i.test(s))return null;
  if(/не\s+(?:поднимать|повышать|увеличивать|снижать|уменьшать)\s+налог/i.test(s))return null;
  let kind,amount=1;
  if(/налог/i.test(s)&&/подня|подним|повыс|повыш|увелич|сниз|сниж|уменьш/i.test(s)){
   kind='tax';amount=2;const m=s.match(/на\s+(\d+(?:[.,]\d+)?)\s*(?:%|п\.?\s*п\.?|процент)/i);if(m)amount=+m[1].replace(',','.');if(/сниз|сниж|уменьш/i.test(s))amount=-amount;
  }else if(/восстанов|отремонт|отстро/i.test(s)&&/город|инфраструктур|завод|жиль|дом|предприяти/i.test(s))kind='recovery';
  else if(/льгот|пособи|пенси|беженц|пострадавш.{0,70}(?:граждан|войн)|граждан.{0,70}(?:жиль|благ|поддерж|помощ)/i.test(s))kind='welfare';
  else if(/инвест|импортозамещ|производ|выпуск|завод|предприяти/i.test(s)&&!Military.kinds(s).length&&!/арм|военн|боеприпас|вооруж|боев|танк|дрон|беспилот/i.test(s))kind='industry';
  if(!kind)return null;
  return {kind,amount:Math.max(-10,Math.min(10,amount)),text:s};
 },
 ensure(){return G.economy||(G.economy={v:1,policies:{},balances:{}});},
 restoreActive(){
  const state=this.ensure();if(state.migrated)return;state.migrated=true;
  // Recover only still-active recorded programs. Their numerical effect starts
  // now; importing an old game never retroactively changes its GDP or budget.
  for(const process of G.procs||[]){
   if(process.status&&process.status!=='active')continue;
   const source=process.owner===G.player?Intent.processOrder(process):null;
   if(process.owner===G.player&&!source)continue;
   const c=source&&Intent.contract(source),p=c?(this.rules[c.kind]?{kind:c.kind,amount:Number.isFinite(c.amount)?c.amount:1,text:source.t}:null):this.classify(process.title);if(!p||!G.C[process.owner])continue;
   const policies=state.policies[process.owner]||(state.policies[process.owner]={});
   if(!policies[p.kind])policies[p.kind]={...p,date:G.date,assumption:'Продолжение сохранённой программы; численный учёт с '+G.date+'. Масштаб по умолчанию: '+(p.kind==='tax'?p.amount+' п.п.':'1% годового ВВП в год')};
  }
 },
 prepare(acts,from,data={}){
  if(typeof Intent!=='undefined')acts=Intent.resolve(acts,data);
  const state=this.ensure(),accepted=[];
  for(let i=0;i<acts.length;i++){
   if(acts[i].k==='ev'||String(acts[i].t).includes('[операция:'))continue;const c=Intent.contract(acts[i]),p=c?(Intent.permits(acts[i],['tax','industry','recovery','welfare'])?{kind:c.kind,amount:Number.isFinite(c.amount)?c.amount:1,text:acts[i].t}:null):this.classify(acts[i].t)||Intent.policy(acts[i]);if(!p)continue;
   if(['industry','recovery'].includes(p.kind)&&typeof WorldProjects!=='undefined'&&!WorldProjects.location(acts[i].t,G.player)){accepted.push({...p,n:i+1,error:'Указанное место не контролируется страной. Уточните район работ.'});continue;}
   const policies=state.policies[G.player]||(state.policies[G.player]={});
   const cancelled=c?c.operation==='cancel':/отмен|прекрат|приостанов/i.test(p.text);
   if(cancelled){
    const named=TurnFlow.targets(p.text),specific=Object.entries(policies).filter(([id,q])=>q.kind===p.kind&&named.length&&WorldProjects.ensure().some(s=>s.policyId===id&&named.some(t=>Front.norm(t.name)===Front.norm(s.place))));
    const selected=specific.length?specific:named.length?[]:Object.entries(policies).filter(([,q])=>q.kind===p.kind);
    for(const [id,old] of selected){if(p.kind==='industry'){state.assets=state.assets||{};const site=WorldProjects.ensure().find(s=>s.tag===G.player&&s.policyId===id),built=2*old.amount*Math.min(1,(site?site.work:Math.max(0,D.diff(old.date,from)))/180);state.assets[G.player]=+(Number(state.assets[G.player]||0)+built).toFixed(3);old.capacity=built;}state.history=[...(state.history||[]),{...old,id,tag:G.player,end:from}].slice(-80);delete policies[id];}
    if(!Object.keys(policies).length)delete state.policies[G.player];accepted.push({...p,n:i+1,cancelled:true,...(!selected.length?{error:'Действующая программа в указанном месте не найдена.'}:{})});continue;
   }
   // Repeating a standing order does not stack another identical subsidy/tax.
   const previous=Object.values(policies).find(q=>q.kind===p.kind&&(p.kind==='tax'||Front.norm(q.text||'')===Front.norm(p.text)));
   const id=previous?.id||(previous?Object.keys(policies).find(k=>policies[k]===previous):!policies[p.kind]?p.kind:p.kind+'_'+G.turn+'_'+i);
   policies[id]={...previous,...p,id,date:previous&&previous.amount===p.amount?previous.date:from,assumption:this.scale(p)};
   accepted.push({...policies[id],n:i+1});
  }
  for(const raw of (Array.isArray(data.economic_orders)?data.economic_orders:[]).slice(0,20)){
   const tag=Game.tag(raw?.tag),kind=raw?.kind;if(!tag||tag===G.player||!G.C[tag]||!this.rules[kind]||!Number.isFinite(raw.amount))continue;
   const policies=state.policies[tag]||(state.policies[tag]={});
   const amount=Math.max(kind==='tax'?-10:0,Math.min(10,raw.amount)),previous=policies[kind];policies[kind]={...previous,kind,amount,date:previous&&previous.amount===amount?previous.date:from,assumption:'Решение правительства ИИ; те же игровые коэффициенты'};
  }
  return accepted;
 },
 apply(accepted,from,to,baseline,issue){
  const state=this.ensure(),days=Math.max(1,D.diff(from,to)),rows=[];
  // War costs, sanctions and aid are engine-owned pseudo-policies. They are
  // recomputed each turn and never written into G.economy.policies.
  let war={};
  if(typeof WarEconomy!=='undefined'){WarEconomy.deliver(from,to);war=WarEconomy.policies(from,to);}
  if(typeof Deals!=='undefined')war=Deals.policies(from,to,war);
  if(typeof Blockade!=='undefined')war=Blockade.policies(from,to,war);
  const tags=new Set([...Object.keys(state.policies),...Object.keys(state.assets||{}),...Object.keys(war)]);
  for(const tag of tags){
   const policies={...(state.policies[tag]||{}),...(war[tag]||{})},assets=Number(state.assets?.[tag]||0);
   if(!Object.keys(policies).length&&!assets)continue;
   const base=baseline[tag];if(!base||!G.C[tag])continue;
   const sites=typeof WorldProjects==='undefined'?[]:WorldProjects.ensure().filter(s=>s.tag===tag&&s.kind==='industry'&&(s.work>=s.required||s.state==='paused')),lost=sites.reduce((n,s)=>n+2*(s.amount||1)*Math.min(1,s.work/s.required)*(WorldProjects.control(s)!==tag?1:WorldProjects.damage(s,to)),0),effectiveAssets=Math.max(0,assets-lost);
   let growth=effectiveAssets*.125,inflation=0,stability=0,net=0;const contributions=[];
   if(typeof WorldSim!=='undefined'){const resilience=WorldSim.effects(tag,'resilience',from);growth+=resilience*.15;inflation-=resilience*.01;}
   if(assets)contributions.push({kind:'industrial_assets',capacity:effectiveAssets,delta:{gdp:+((base.gdp||0)*Math.expm1(growth/100*days/365)).toFixed(3),inf:0,st:0},fiscal_balance_delta:0});
   for(const [policyId,p] of Object.entries(policies)){
    const r=this.rules[p.kind]||(typeof WarEconomy!=='undefined'?WarEconomy.rules[p.kind]:null);if(!r)continue;
    // Industry capacity builds gradually; a decree does not create a factory.
    const site=typeof WorldProjects==='undefined'?null:WorldProjects.ensure().find(s=>s.tag===tag&&s.kind===p.kind&&(s.policyId?s.policyId===policyId:s.start===p.date)),required=p.kind==='recovery'?60:180,work=site?site.work:Math.max(0,D.diff(p.date,from)),controlled=!site||WorldProjects.control(site)===tag;
    const activeDays=['industry','recovery'].includes(p.kind)?controlled?Math.max(0,Math.min(days,required-work)):0:days;
    const after=controlled&&work+activeDays>=required?days-activeDays:0,maturity=p.kind==='industry'?((Math.min(1,(work+activeDays/2)/180)*activeDays)+after)/days:p.kind==='recovery'?activeDays/days:1;
    growth+=r.growth*p.amount*maturity;inflation+=r.inflation*p.amount*activeDays/days;stability+=r.stability*p.amount*activeDays/days;
    net+=(base.gdp||0)*.01*p.amount*r.revenue*activeDays/365;
    contributions.push({id:policyId,kind:p.kind,delta:{gdp:+((base.gdp||0)*Math.expm1(r.growth*p.amount*maturity/100*days/365)).toFixed(3),inf:+(r.inflation*p.amount*activeDays/30).toFixed(3),st:+(r.stability*p.amount*activeDays/30).toFixed(3)},fiscal_balance_delta:+((base.gdp||0)*.01*p.amount*r.revenue*activeDays/365).toFixed(3)});
    const contribution=contributions.at(-1);p.spent=+(Number(p.spent||0)+Math.max(0,-contribution.fiscal_balance_delta)).toFixed(3);p.received=+(Number(p.received||0)+Math.max(0,contribution.fiscal_balance_delta)).toFixed(3);p.last={from,to,...contribution};
    if(['industry','recovery'].includes(p.kind)&&controlled&&work+activeDays>=required){
     if(p.kind==='industry'){state.assets=state.assets||{};state.assets[tag]=+(Number(state.assets[tag]||0)+2*p.amount).toFixed(3);}
     const done={...p,id:policyId,tag,end:D.add(from,activeDays),capacity:p.kind==='industry'?2*p.amount:0,completed:true,title:r.title};state.history=[...(state.history||[]),done].slice(-80);issue.economicDone=[...(issue.economicDone||[]),done];delete policies[policyId];if(state.policies[tag])delete state.policies[tag][policyId];
    }
   }
   const current=G.C[tag].s,values={},atWar=!!(war[tag]&&war[tag].war);
   // During a war the model cannot report its own growth: the structural rate
   // is capped once and kept aside, so the war effect is not added twice on
   // the next turn.
   const structural=atWar?(Number.isFinite(base.grStructural)?base.grStructural:Math.min(Number(base.gr)||0,1.5)):(base.gr||0);
   if(Number.isFinite(base.gdp))values.gdp=Math.max(.01,+(base.gdp*Math.exp(((structural)+growth)/100*days/365)).toFixed(2));
   // 2.0 beta 19: towns lost to the enemy take their part of GDP with them.
   const occ=atWar&&Number.isFinite(values.gdp)&&typeof WarEconomy!=='undefined'&&WarEconomy.occupation?WarEconomy.occupation(tag):null;
   if(occ){const was=values.gdp;values.gdp=Math.max(.01,+(was*occ.k).toFixed(2));contributions.push({kind:'occupation',share:occ.share,delta:{gdp:+(values.gdp-was).toFixed(3),inf:0,st:0},fiscal_balance_delta:0});}
   if(Number.isFinite(base.inf))values.inf=Math.max(-10,Math.min(5000,+(base.inf+inflation*days/30).toFixed(2)));
   if(Number.isFinite(base.st))values.st=Math.max(0,Math.min(100,+(base.st+stability*days/30).toFixed(2)));
   if(atWar){
    if(Number.isFinite(base.gr))values.gr=+(structural+growth).toFixed(2);
    if(Number.isFinite(base.un))values.un=Math.max(0,Math.min(80,+(base.un+war[tag].war.amount*.12*days/30).toFixed(1)));
   }
   // 2.0: the model's number stands inside a corridor around the engine's
   // estimate; outside it is clamped and logged. Without a proposal the
   // engine's estimate is used.
   const label='Расчёт действующих мер: '+[...new Set(contributions.map(c=>this.rules[c.kind]?.title||(typeof WarEconomy!=='undefined'&&WarEconomy.rules?.[c.kind]?.title)||(c.kind==='industrial_assets'?'работа введённых производственных мощностей':'действующие меры')))].join(', ')+'.',scale=Math.sqrt(days/30);
   for(const [f,ref] of Object.entries(values)){
    const proposal=issue.stats.find(x=>x.tag===tag&&x.f===f),delta=Math.abs(ref-(Number(base[f])||0));
    // Floors are small: the model may amplify or damp the engine's trend, not flip it.
    const dev=f==='gdp'?Math.max(delta*.6,Math.abs(base.gdp||0)*.0025*scale):f==='inf'?Math.max(delta*.6,.8*scale,Math.abs(base.inf||0)*.1*scale):f==='st'?Math.max(delta*.6,3*scale):f==='gr'?Math.max(delta*.6,.5*scale):Math.max(delta*.6,.6*scale);
    let value=ref,why=label;
    // Far outside the corridor the number still shows the direction of the
    // story: it is clamped to the corridor's edge, like a moderate one.
    // Against the engine's trend an absurd number is simply replaced by the estimate.
    if(proposal&&Number.isFinite(proposal.to)){const asked=proposal.to,b=Number(base[f])||0,absurd=Math.abs(asked-ref)>dev*4,against=(ref-b)*(asked-b)<0;value=absurd&&against?+ref.toFixed(2):+Math.min(ref+dev,Math.max(ref-dev,asked)).toFixed(2);why=absurd?label:proposal.why||label;
     // The engine's direction holds: a decline may be damped to zero, not turned into growth.
     if((ref-b)*(value-b)<0)value=+b.toFixed(2);
     // A number far outside the estimate is not a nuance of the story: the engine's figure is used.
     if(Math.abs(value-asked)>.005&&typeof TurnFlow!=='undefined')TurnFlow.note(issue,{kind:'stat',what:Game.cn(tag)+': '+(FIELDS[f]?.[0]||f),asked,applied:value,reason:absurd?`далеко за пределами расчёта экономики (${+ref.toFixed(2)} ± ${+dev.toFixed(2)}) — ${against?'принят расчёт движка':'принята граница коридора'}`:`вне коридора расчёта экономики (${+ref.toFixed(2)} ± ${+dev.toFixed(2)})`});}
    issue.stats=issue.stats.filter(x=>!(x.tag===tag&&x.f===f));
    current[f]=value;if(value!==base[f])issue.stats.push({tag,f,from:base[f],to:value,why,...(proposal?{}:{engine:true})});
   }
   // Keep the pre-war trend apart from the war shock so it is not applied again.
   if(atWar)current.grStructural=structural;else delete current.grStructural;
   state.balances[tag]=+(Number(state.balances[tag]||0)+net).toFixed(3);
   rows.push({tag,days,delta:Object.fromEntries(Object.keys(values).map(f=>[f,+(values[f]-base[f]).toFixed(2)])),contributions,fiscal_balance_delta:+net.toFixed(3),balance:state.balances[tag],policies:Object.values(policies).map(p=>({kind:p.kind,amount:p.amount,assumption:p.assumption})),estimated:true});
   if(war[tag]){
    issue.warEconomy=issue.warEconomy||[];
    issue.warEconomy.push({tag,load:war[tag].war?.amount||0,sanctions:war[tag].sanctions?.amount||0,aid:war[tag].aid?.amount||0,balance:state.balances[tag]});
   }
  }
  // Peace removes the war-time structural rate from every country.
  if(typeof WarEconomy!=='undefined'&&!WarEconomy.war())for(const c of Object.values(G.C))if(c.s&&'grStructural' in c.s)delete c.s.grStructural;
  issue.economy=rows;
  if(typeof WarEconomy!=='undefined')for(const e of WarEconomy.news(from,to,issue))issue.events.push(e);
  for(const a of accepted){
   let r=issue.results.find(x=>x.n===a.n);if(!r){r={n:a.n};issue.results.push(r);}
   const own=String(r.text||'').trim();
   if(a.error){Object.assign(r,{ok:'ошибка',kind:'civilian',text:own?(typeof TurnFlow!=='undefined'?(TurnFlow.informed?own:TurnFlow.amend(own,a.error)):own+' Поправка движка: '+a.error):a.error,error:a.error});if(own&&typeof TurnFlow!=='undefined')TurnFlow.note(issue,{kind:'order',n:a.n,what:'приказ '+a.n,asked:own.slice(0,200),applied:'не исполнен',reason:a.error});continue;}
   const row=rows.find(x=>x.tag===G.player)?.contributions.find(x=>a.id?x.id===a.id:x.kind===a.kind),completed=(issue.economicDone||[]).some(p=>p.tag===G.player&&(a.id?p.id===a.id:p.kind===a.kind));r.ok=own&&r.ok?r.ok:a.cancelled||completed?'успех':'частично';r.kind='civilian';r.reportedText=r.reportedText||r.text;
   const sg=x=>{const v=+(+x||0).toFixed(2);return (v>0?'+':v<0?'−':'')+Math.abs(v).toFixed(2);};
   r.details=`Оценка за ${days} дн.: `+(row?`ВВП ${sg(row.delta.gdp)} млрд $, инфляция ${sg(row.delta.inf)} п.п., стабильность ${sg(row.delta.st)}; бюджет ${sg(row.fiscal_balance_delta)} млрд $. `:'')+a.assumption+(/\.$/.test(a.assumption||'')?'':'.');
   // The model's account of the measure stays; a template only fills a gap.
   const template=a.cancelled?`${this.rules[a.kind].title}: программа остановлена.`:completed?'Производственные мощности введены в работу. Строительные расходы завершены; предприятие продолжает поддерживать экономику.':({industry:'Производственная программа запущена. Предприятия расширяют выпуск; новые мощности вводятся постепенно.',recovery:'Восстановительные работы начались. Повреждённые объекты возвращаются в строй постепенно.',welfare:'Поддержка пострадавших граждан действует. Помощь улучшает условия жизни, расходы учитываются правительством.',tax:'Налоговая мера вступила в силу. Правительство учитывает её влияние на доходы, деловую активность и общественную поддержку.'}[a.kind]);
   // If verification later strips the model's text entirely, the template is what is left.
   if(!own)r.text=template;else if(template)Object.defineProperty(r,'fallback',{value:template,enumerable:false,configurable:true,writable:true});
  }
 },
 brief(){const s=this.ensure();return 'ЭКОНОМИЧЕСКИЕ ПРАВИЛА: '+JSON.stringify(this.rules)+'\nДействующие меры: '+JSON.stringify(s.policies)+'\nСальдо мер, млрд $ (отрицательное — потребность в финансировании): '+JSON.stringify(s.balances)+'\nЭто упрощённые игровые коэффициенты. Для стран с действующими мерами движок считает ориентир gdp/inf/st; твои stats принимаются в разумном коридоре вокруг него. Указывай источники финансирования и нехватку ресурсов. Другие изменения объясняй явно, без обещаний гарантированного роста.';}
};
