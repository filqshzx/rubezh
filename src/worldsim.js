// Open-ended projects, bounded effects and an auditable fact ledger.
// Model proposals specify meaning; elapsed time, budget and prerequisites own execution.
const WorldSim={
 channels:{productivity:'Производительность',resilience:'Устойчивость экономики',trust:'Общественное доверие',research:'Исследовательские возможности',observation:'Наблюдение',logistics:'Организация снабжения'},
 ensure(){return G.worldSim||(G.worldSim={v:1,since:G.date,projects:[],facts:[],actors:[],people:[],expenses:[],processed:[]});},
 migrate(){const w=this.ensure();if(w.migrated)return;w.migrated=true;for(const issue of G.issues||[])this.capture(issue,false);},
 clean(s,n=600){return typeof s==='string'?s.replace(/[<>]/g,'').trim().slice(0,n):'';},
 fact(id,date,text,extra={}){const w=this.ensure();if(!w.facts.some(f=>f.id===id))w.facts.push({id,date,text,...extra});},
 effects(tag,channel,date=G.date){return Math.min(3,this.ensure().projects.filter(p=>p.owner===tag).reduce((sum,p)=>sum+p.steps.filter(s=>s.completed&&s.completed<=date).reduce((n,s)=>n+s.effects.filter(e=>e.channel===channel).reduce((v,e)=>v+e.strength,0),0),0));},
 panel(){
  const h=s=>Overview.h(s),status={active:'В работе',waiting:'Ждёт вашего решения',blocked:'Ожидание условий',completed:'Завершена',cancelled:'Отменена'};
  return this.ensure().projects.filter(p=>p.owner===G.player).map(p=>`<article class="strategy-card"><h3>${h(p.title)}</h3><p>${h(status[p.status])} · завершено этапов ${p.index}/${p.steps.length}${(p.funding||1)!==1?' · финансирование ×'+String(p.funding).replace('.',','):''}</p><p>${h(p.goal)}</p>${p.steps[p.index]?`<p>Сейчас: ${h(p.steps[p.index].title)} · ${Math.floor(p.steps[p.index].elapsed)}/${p.steps[p.index].days} дн.</p>`:''}${p.blocked?`<p>${h(p.blocked)}</p>`:''}<p>Потрачено ${p.spent.toFixed(3)} млрд $.</p>${Overview.details('Этапы и последствия',p.steps.map(s=>`<p>${s.completed?'✓ ':''}${h(s.title)}: ${s.days} дн., ${s.cost.toFixed(3)} млрд $. ${s.effects.map(e=>h(this.channels[e.channel]+': '+e.reason)).join('; ')}</p>`).join(''))}${p.status==='waiting'?`<button class="btn pri sm" data-world-project="${h(p.id)}" data-world-command="Продолжить">${p.proposal&&!p.index?'Утвердить запуск':'Утвердить следующий этап'}</button>`:''}${!['completed','cancelled'].includes(p.status)?`<button class="btn ghost sm" data-world-project="${h(p.id)}" data-world-command="Отменить">${p.proposal&&!p.index&&p.status==='waiting'?'Отклонить предложение':'Отменить программу'}</button>`:''}</article>`).join('');
 },
 // Canned advisor replies were removed: the advisor is an AI role and answers
 // from the verified context (Routes.brief, fact ledger), never from regexes.
 // 2.0 beta 18 (party 1): «План структурной перестройки экономики и защиты от
 // санкций» was turned down whole for one stage out of bounds, and the paper
 // wrote «возвращён правительству на переработку» while the plan was carried
 // out in later turns anyway. Bounds are repaired, not punished: days and money
 // are clamped to the envelope, unknown effects are dropped.
 validate(raw,owner){
  if(!raw||!this.clean(raw.title,160)||!Array.isArray(raw.steps)||!raw.steps.length)return null;
  const cap=Math.max(.01,(G.C[owner]?.s.gdp||1)*.01),steps=[];
  for(const s of raw.steps.slice(0,8)){
   if(!s||typeof s!=='object'||!this.clean(s.title,160))continue;
   const days=Math.max(7,Math.min(730,Math.round(Number(s.days)||30)));
   let cost=Number(s.cost);cost=Number.isFinite(cost)?Math.max(0,Math.min(cap,cost)):0;
   const effects=[];
   for(const e of (Array.isArray(s.effects)?s.effects:[]).slice(0,3)){if(!e||!Object.hasOwn(this.channels,e.channel))continue;const v=Number(e.strength);effects.push({channel:e.channel,strength:Number.isFinite(v)&&v>0?Math.min(1,v):.3,reason:this.clean(e.reason)||this.clean(s.title,160)});}
   // An applicable effect requires actual resources; no free bonuses.
   if(effects.length&&cost<=0)cost=Math.min(cap,.05*effects.length);
   const requires=Array.isArray(s.requires)?s.requires.filter(id=>typeof id==='string'):[];
   steps.push({title:this.clean(s.title,160),days,cost,effects,requires,decision:this.clean(s.decision),elapsed:0,spent:0,completed:null});
  }
  if(!steps.length)return null;
  return {title:this.clean(raw.title,160),goal:this.clean(raw.goal)||this.clean(raw.title,160),steps};
 },
 adopt(issue,data,orders){
  const w=this.ensure();issue.projectRejected=[];
  for(const raw of (Array.isArray(data.project_plans)?data.project_plans:[]).slice(0,12)){
   if(!raw||typeof raw!=='object')continue;
   const a=Number.isInteger(raw.n)?orders[raw.n-1]:null,c=a&&Intent.contract(a);
   const assignment=raw.assignmentId?(G.assignments||[]).find(r=>r.id===raw.assignmentId):c?.assignmentId?(G.assignments||[]).find(r=>r.id===c.assignmentId):(G.assignments||[]).find(r=>r.source===a?.t&&r.created===issue.from);
   const authorization=assignment?.authorization||c;
   const owner=raw.owner||G.player,player=owner===G.player,title=this.clean(raw.title,160);
   // No stub headlines: a plan that cannot run is recorded in the override
   // journal; a plan the player has not authorised becomes a proposal.
   const reject=reason=>{issue.projectRejected.push({title,reason});if(typeof TurnFlow!=='undefined')TurnFlow.note(issue,{kind:'project',n:raw.n,what:title||'план программы',asked:'запуск программы',applied:'не запущена',reason});};
   if(!Object.hasOwn(G.C,owner)) {reject('Неизвестный исполнитель');continue;}
   // 2.0 beta 15: an order of a military kind (production, training,
   // logistics…) has no assignment record — its subsystem executes it — but its
   // own program is authorised by it just the same.
   const direct=!assignment&&!!c&&!c.assignmentId&&c.kind!=='initiative';
   let executable=player&&(assignment||direct)&&this.kinds.includes(authorization?.kind)&&(authorization.mode||'execute')==='execute'&&Intent.ready(authorization)&&authorization.operation!=='cancel'&&(!assignment||!['cancelled','ready'].includes(assignment.status)&&!(assignment.status==='completed'&&assignment.created!==issue.from));
   // A conditional order waits for its release; cancelled or closed work is not reopened.
   if(player&&!executable&&(authorization?.conditions?.length&&!Intent.ready(authorization)||authorization?.operation==='cancel'||['cancelled'].includes(assignment?.status))){reject(authorization?.operation==='cancel'||assignment?.status==='cancelled'?'Поручение отменено':'Условия поручения ещё не подтверждены');continue;}
   if(!player&&(!this.clean(raw.cause)||!this.clean(raw.goal))){reject('Нет причины самостоятельного действия');continue;}
   // 2.0 beta 18: the advisor proposes a plan only when the player asked to
   // prepare one («продумать план…»). An order to act authorises its program
   // whatever its kind; a question or a plan of nobody's order starts nothing.
   const mode=authorization?.mode||(a?Intent.mode(a.t):null);
   if(player&&!executable&&a&&mode==='execute'&&(!c||Intent.ready(c)&&c.operation!=='cancel')&&!['ground','strike'].includes(c?.kind)&&!(assignment&&(['cancelled','ready'].includes(assignment.status)||assignment.status==='completed'&&assignment.created!==issue.from)))executable=true;
   if(player&&!executable&&mode!=='plan'){reject(mode==='question'?'Вопрос: дан ответ, программа не нужна':'Программа без приказа игрока не создаётся');continue;}
   const proposal=player&&!executable;
   const key=player?(executable?assignment?.id||'order:'+issue.from+':'+raw.n:'proposal:'+(assignment?.id||title.toLowerCase())):owner+':'+title.toLowerCase();
   if(w.projects.some(p=>p.key===key||player&&p.owner===owner&&p.title.toLowerCase()===title.toLowerCase()&&!['completed','cancelled'].includes(p.status)))continue;
   // 2.0 beta 12: the order names an open program, or the plan repeats one.
   // 2.0 beta 15 (scenario run #7, project-01): «Удвоить финансирование…» came
   // with the id of the open program, not through its name; the plan of that
   // order, «Расширенная программа форсированного серийного выпуска ударных
   // БПЛА», became a second program. An order or plan bound to an open program
   // is about that program.
   const ref=c?.assignmentId||raw.assignmentId,refRecord=ref&&(G.assignments||[]).find(r=>r.id===ref),byRef=ref&&w.projects.find(p=>p.owner===owner&&!['completed','cancelled'].includes(p.status)&&(p.id===ref||p.assignmentId===ref||!!refRecord?.projectId&&p.id===refRecord.projectId));
   const link=a&&this._links?.get(a),same=(link&&w.projects.find(p=>p.id===link.id))||byRef||this.twin(owner,title);
   if(same&&!a&&byRef===same)continue;
   if(same){if(player&&typeof TurnFlow!=='undefined')TurnFlow.note(issue,{kind:'project',n:raw.n,what:title||'план программы',asked:'новая программа',applied:'не создана: продолжается «'+same.title+'»',reason:'Приказ относится к программе «'+same.title+'»; вторая такая же программа не создаётся'+(link?.approved?'; запуск программы утверждён этим приказом':'')+'.'});continue;}
   if(!player&&w.projects.filter(p=>p.owner===owner&&!['completed','cancelled'].includes(p.status)).length>=3)continue;
   const plan=this.validate(raw,owner);if(!plan){reject('План содержит недопустимые сроки, расходы или эффекты');continue;}
   // Proposal: nothing is spent until the player approves the first stage.
   if(proposal)plan.steps[0].decision='План ждёт вашего решения: ответьте советнику в чате.';
   // 2.0 beta 15 (scenario run #7): «Объявить частичную мобилизацию»,
   // «Запустить программу производства дронов» and «перевести расчёты в юани»
   // left their programs waiting for an approval the order had already given
   // (a staff proposal for military kinds, a decision on the first stage). The
   // player's order is the decision for the first stage; later stages may still
   // ask for one.
   else if(player&&plan.steps[0].decision){plan.steps[0].approved=true;plan.steps[0].byOrder=true;}
   const id='project_'+w.projects.length+'_'+issue.n;
   // Existing saves get a forward-only verification/implementation plan, never past bonuses.
   const start=assignment&&assignment.created<issue.from?issue.to:issue.from;
   const p={id,key,owner,...plan,assignmentId:proposal?null:assignment?.id||null,source:authorization?.source||a?.t||raw.cause,start,last:start,status:proposal?'waiting':'active',index:0,spent:0,...(proposal?{proposal:true,blocked:plan.steps[0].decision,...(assignment?{planFor:assignment.id}:{})}:{})};
   w.projects.push(p);if(assignment&&!proposal){assignment.projectId=id;assignment.status='in_progress';}
   if(direct&&!proposal&&this._links)this._links.set(a,{id,approved:false,cancelled:false,created:true});
   this.fact(id+':created',start,(proposal?'Предложена программа: ':'Программа принята к исполнению: ')+p.title,{actor:owner,domain:'project',projectId:id});
   // A proposal is not news: the advisor asks for the decision in the chat
   // (requestApprovals at the end of the turn).
   if(!proposal)issue.events.push({date:issue.to,title:'Программа: '+p.title,text:'План исполнения: '+this.planWords(p)+'.',details:this.planFigures(p),tags:[owner],imp:2,projectId:id,engineCard:'program',...(p.source?{order:p.source}:{})});
   else p.steps[0].announced=true;
  }
 },
 // 2.0 beta 12: «Удвоить финансирование программы производства дронов-камикадзе»
 // while «Программа развертывания массового производства дронов-камикадзе»
 // waited for approval: the model planned a second program, «Масштабирование
 // производства барражирующих боеприпасов» (scenario run #4, project-01). An
 // order that names an open program is about that program: it approves the
 // waiting launch and starts no twin.
 common:/^(?:програм|проект|произв|развер|развит|запуск|масшт|финанс|удво|увелич|ускор|массов|нов|госуд|национ|план|созда|строит|расшир|выпус|нара|модерн|подгот|орган|обеспеч|направ|этап|комплек|систем|поддерж|россий|украин|военн|серийн|перв|втор|межд|работ|мер|приор|срочн|полн|широк|дополн|средст|выдел|бюдж|ресурс|страт|госпр|продолж|утверд|отмен|заверш|приост|возобн|запуст|начат|старт)/,
 stems(s){return [...new Set(String(s||'').toLowerCase().replace(/ё/g,'е').split(/[^\p{L}\d]+/u).filter(w=>w.length>=4&&!/^\d+$/.test(w)).map(w=>w.slice(0,Math.max(4,w.length-2))))];},
 twin(owner,text){
  const mine=this.stems(text);if(mine.length<2)return null;let best=null,top=0;
  for(const p of this.ensure().projects){if(p.owner!==owner||['completed','cancelled'].includes(p.status))continue;
   const theirs=this.stems(p.title),shared=theirs.filter(t=>mine.some(m=>m.startsWith(t)||t.startsWith(m))),rare=shared.filter(t=>!this.common.test(t)),own=theirs.filter(t=>!this.common.test(t)).length;
   // Two distinctive words in common, or the only one of a short title next to «программа».
   const score=rare.length>=2||rare.length===1&&own===1&&shared.length>=2?rare.length*2+shared.length:0;
   if(score>top){top=score;best=p;}}
  return best;
 },
 // Kinds of orders that a program may carry out.
 kinds:['initiative','industry','technology','military_production','logistics','training','adaptation','recovery','welfare'],
 link(a,c){
  if(!c||c.mode!=='execute'||c.assignmentId||!this.kinds.includes(c.kind))return;
  if(!/программ|проект|финансир|производств|выпуск|запуск|ускор|утверд|продолж|расшир|наращ/i.test(a.t))return;
  const p=this.twin(G.player,a.t);if(!p)return;
  const link={id:p.id,approved:false,cancelled:false};this._links.set(a,link);
  if(c.operation==='cancel'){p.status='cancelled';link.cancelled=true;this.fact(p.id+':cancelled',G.date,'Программа отменена: '+p.title,{actor:p.owner,domain:'project'});return;}
  const s=p.steps[p.index];
  if(p.status==='waiting'&&s&&s.decision&&!s.approved){s.approved=true;p.status='active';delete p.blocked;p.last=G.date;link.approved=true;link.stage=p.index;this.fact(p.id+':approved:'+p.index,G.date,'Запуск утверждён распоряжением игрока: '+p.title,{actor:p.owner,domain:'project',projectId:p.id});}
  this.fund(p,a,link);
 },
 // 2.0 beta 15 (scenario run #7, project-01): «Удвоить финансирование
 // программы…» had nothing to change once the order itself starts the program.
 // Funding is the program's own rate of spending: ×2 doubles the spending per
 // day and speeds the current stage up by √2 — a crash program costs more in
 // total. Bounds: from a quarter to four times the planned rate.
 funding(text){
  const t=String(text||'').toLowerCase().replace(/ё/g,'е');
  if(!/финансир|бюджет|расход|ассигнован|средств|темп|ускор|замедл|выпуск|производств|мощност/.test(t))return null;
  if(/(?:вдвое|в\s+два\s+раза)\s+(?:сократ|уменьш|сниз|урез)|(?:сократ|уменьш|сниз|урез)\p{L}*\s+(?:\p{L}+\s+){0,3}?(?:вдвое|в\s+два\s+раза)/u.test(t))return .5;
  // «Сократить сроки программы» is speeding it up, not cutting its money.
  if(/(?:сократ|уменьш|сжат|сниз)\p{L}*\s+(?:\p{L}+\s+){0,2}?срок/u.test(t))return 1.5;
  if(/сократ|уменьш|сниз|урез|замедл/.test(t))return .75;
  if(/утро|втрое|в\s+три\s+раза|тр[её]хкратн/.test(t))return 3;
  if(/удво|вдвое|в\s+два\s+раза|двукратн/.test(t))return 2;
  if(/увелич|нараст|наращ|повыс|расшир|дополнительн|ускор|форсир/.test(t))return 1.5;
  return null;
 },
 fund(p,a,link){
  if(!p||!a||link?.cancelled||['completed','cancelled'].includes(p.status))return;const k=this.funding(a.t);if(!k)return;
  const from=p.funding||1,to=Math.max(.25,Math.min(4,Math.round(from*k*100)/100));if(to===from)return;
  p.funding=to;if(link)link.funding={from,to};
  this.fact(p.id+':funding:'+G.date+':'+to,G.date,'Финансирование программы «'+p.title+'» изменено распоряжением игрока: ×'+String(to).replace('.',',')+' к плановому',{actor:p.owner,domain:'project',projectId:p.id});
 },
 // Calendar days of the current stage and its rate under the program's funding.
 rate(p,s,dt){const k=p.funding||1,pace=Math.sqrt(k);return {k,pace,use:Math.max(0,Math.min(dt,(s.days-s.elapsed)/pace))};},
 orders(orders){
  const w=this.ensure();this._links=new Map();
  for(const a of orders){if(a.k==='ev')continue;const c=Intent.contract(a);if(!c||!Intent.ready(c))continue;if(!c.assignmentId){this.link(a,c);continue;}
   const r=(G.assignments||[]).find(r=>r.id===c.assignmentId),p=w.projects.find(p=>p.assignmentId===c.assignmentId||p.id===c.assignmentId||!!r?.projectId&&p.id===r.projectId);if(!p||p.owner!==G.player)continue;
   // 2.0 beta 15: an order bound to the program by id is linked to it like an
   // order that names it: its plan starts no twin, its funding words apply.
   const link=a.projectCommand||(c.mode||'execute')!=='execute'?null:{id:p.id,approved:false,cancelled:false};if(link)this._links.set(a,link);
   if(c.operation==='cancel'){p.status='cancelled';if(link)link.cancelled=true;this.fact(p.id+':cancelled',G.date,'Программа отменена: '+p.title,{actor:p.owner,domain:'project'});}
   else{if(p.status==='waiting'&&(c.mode||'execute')==='execute'){p.steps[p.index].approved=true;p.status='active';p.last=G.date;if(link){link.approved=true;link.stage=p.index;}}if(link)this.fund(p,a,link);}
  }
 },
 tick(issue){
  const w=this.ensure(),key=issue.from+'|'+issue.to;if(w.processed.includes(key))return;
  // Same budget envelope for every country. Costs are real fiscal expenses,
  // not deductions from annual GDP. Projects compete proportionally for funds.
  const demands=new Map();
  for(const p of w.projects){const a=(G.assignments||[]).find(r=>r.id===p.assignmentId);if(a?.status==='cancelled')p.status='cancelled';
   if(['completed','cancelled'].includes(p.status))continue;
   const dt=Math.max(0,D.diff(p.last,issue.to)),s=p.steps[p.index];if(!s||!dt)continue;
   if(a?.authorization?.conditions?.length&&!Intent.ready(a.authorization)){p.status='blocked';p.blocked='Ожидаются условия исходного поручения';p.last=issue.to;continue;}
   // 2.0 beta 18 (party 1): «Единый военный контур спутниковой связи» stood a
   // month at «Нужно решение» after its first stage — an approval nobody asked
   // for. The player's order authorises the whole program; only a plan he asked
   // to prepare waits for his word in the advisor's chat.
   if(s.decision&&!s.approved&&p.owner===G.player){
    if(!p.proposal||p.approvedPlan){s.approved=true;s.byOrder=true;}
    else{p.status='waiting';p.blocked=s.decision;p.last=issue.to;s.announced=true;continue;}
   }
   if(!s.requires.every(id=>w.facts.some(f=>f.id===id&&f.date<=issue.from))){p.status='blocked';p.blocked='Не выполнены зависимости этапа';p.last=issue.to;continue;}
   p.status='active';delete p.blocked;
   const q=this.rate(p,s,dt),need=q.use*q.k*s.cost/s.days;
   demands.set(p.owner,(demands.get(p.owner)||0)+need);
  }
  for(const p of w.projects){if(p.status!=='active')continue;const s=p.steps[p.index],dt=Math.max(0,D.diff(p.last,issue.to));if(!s||!dt)continue;
   const budget=Math.max(0,(G.C[p.owner]?.s.gdp||0)*.002*Math.max(0,D.diff(issue.from,issue.to))/30),total=demands.get(p.owner)||0,ratio=total?Math.min(1,budget/total):1;
   const q=this.rate(p,s,dt),days=q.use*ratio,cost=days*q.k*s.cost/s.days;s.elapsed=Math.min(s.days,s.elapsed+days*q.pace);s.spent+=cost;p.spent+=cost;p.last=issue.to;
   if(cost){Economy.ensure();G.economy.balances[p.owner]=(G.economy.balances[p.owner]||0)-cost;w.expenses.push({projectId:p.id,owner:p.owner,date:issue.to,amount:cost});}
   if(ratio<.999)p.blocked='Темп ограничен общим бюджетом программ';
   if(s.elapsed+1e-7>=s.days){s.completed=issue.to;this.fact(p.id+':step:'+p.index,issue.to,'Завершён этап «'+s.title+'» программы «'+p.title+'». '+s.effects.map(e=>this.channels[e.channel]+': '+e.reason).join('; '),{actor:p.owner,domain:'project',projectId:p.id});
    issue.events.push({date:issue.to,title:s.title,text:p.title+': этап завершён. '+(s.effects.length?s.effects.map(e=>this.channels[e.channel]+' — '+e.reason).join('; '):'Результат сохранён для последующих этапов.'),details:'Расходы этапа '+s.spent.toFixed(3)+' млрд $.',tags:[p.owner],imp:2,projectId:p.id,engineCard:'stage',...(p.source&&p.start>=issue.from?{order:p.source}:{})});
    p.index++;if(p.index===p.steps.length){p.status='completed';const a=(G.assignments||[]).find(r=>r.id===p.assignmentId);if(a){a.status='completed';a.date=issue.to;a.report='Программа завершена: '+p.title;a.history.push({issue:issue.n,date:issue.to,status:'completed',text:a.report});}}
   }
  }
  // Existing capabilities affect later intervals, never the interval before completion.
  for(const [tag,c]of Object.entries(G.C)){
   const days=Math.max(0,D.diff(issue.from,issue.to)),rate=this.effects(tag,'productivity',issue.from)*.003;
   if(rate&&Number.isFinite(c.s.gdp)){const old=c.s.gdp;c.s.gdp=+(old*Math.exp(rate*days/365)).toFixed(4);const row=issue.stats.find(s=>s.tag===tag&&s.f==='gdp');if(row){row.to=c.s.gdp;row.why+='; действующие программы производительности';}else issue.stats.push({tag,f:'gdp',from:old,to:c.s.gdp,why:'Действующие программы производительности'});}
  }
  w.processed.push(key);issue.projects=w.projects.map(p=>({id:p.id,title:p.title,status:p.status,owner:p.owner,index:p.index,total:p.steps.length,spent:p.spent,blocked:p.blocked||null}));
 },
 capture(issue,withRoutes=true){
  for(const [i,s]of(issue.strikes||[]).entries())if(!s.error&&s.attempted!==false)this.fact('strike:'+issue.to+':'+i,issue.to,JSON.stringify({action:'strike',place:s.place||s.name,by:s.by,success:s.success??null,text:s.text||null}),{actor:s.by,domain:'engine'});
  for(const [i,s]of(issue.front||[]).entries())this.fact('control:'+issue.to+':'+i,s.date||issue.to,JSON.stringify(s),{actor:s.by,domain:'engine'});
  for(const [i,s]of(issue.procDone||[]).entries())this.fact('process:'+issue.to+':'+i,issue.to,s.title+': '+s.status,{actor:s.owner,domain:'engine'});
  for(const [i,s]of(issue.economicDone||[]).entries())this.fact('economy:'+issue.to+':'+i,issue.to,s.title+': '+(s.completed?'завершено':'прекращено'),{actor:s.tag,domain:'engine'});
  for(const p of issue.developmentProjects||[])if(p.stage==='deployed')this.fact('deployment:'+p.tag+':'+p.name,issue.to,'Внедрено: '+p.name+'; '+p.purpose,{actor:p.tag,domain:'engine'});
  if(withRoutes&&typeof Routes!=='undefined')issue.routes={...Routes.inspect(),date:issue.to};
 },
 actors(issue,data){
  const w=this.ensure();for(const raw of(Array.isArray(data.actor_updates)?data.actor_updates:[]).slice(0,12)){
   if(!raw||raw.tag===G.player||!Object.hasOwn(G.C,raw.tag)||!this.clean(raw.goal)||!this.clean(raw.next))continue;
   let a=w.actors.find(a=>a.tag===raw.tag);if(!a){a={tag:raw.tag,history:[]};w.actors.push(a);}
   Object.assign(a,{goal:this.clean(raw.goal),next:this.clean(raw.next),reason:this.clean(raw.reason),date:issue.to});a.history.push({date:issue.to,next:a.next});a.history=a.history.slice(-12);
  }
 },
 // 2.0 beta 16: «завершено этапов 0/2» alone read as «ничего не сделано»
 // (run #8: domestic-01, mobilization-01): the stage under way is named.
 stage(p){const s=p.steps?.[p.index];if(!s||['completed','cancelled'].includes(p.status))return '';
  return p.status==='waiting'?`этап ${p.index+1} из ${p.steps.length} «${s.title}» ждёт решения`:p.status==='blocked'?`этап ${p.index+1} из ${p.steps.length} «${s.title}» задержан`:`идёт этап ${p.index+1} из ${p.steps.length} «${s.title}» (${Math.floor(s.elapsed||0)} из ${s.days} дн.)`;},
 finish(issue,data,orders){
  // An approved proposal is bound to the assignment created by the approval.
  for(const a of orders){const c=Intent.contract(a),p=c?.assignmentId&&this.ensure().projects.find(p=>p.id===c.assignmentId&&p.proposal&&!p.assignmentId);if(!p)continue;
   const r=(G.assignments||[]).find(r=>r.source===a.t&&r.created===issue.from);if(r&&c.operation!=='cancel'){p.assignmentId=r.id;r.projectId=p.id;r.status='in_progress';}}
  this.adopt(issue,data,orders);this.tick(issue);this.actors(issue,data);this.capture(issue);this.dedupe(issue);
  for(const [i,a]of orders.entries()){const c=Intent.contract(a),assignment=(G.assignments||[]).find(r=>r.id===c?.assignmentId)||(G.assignments||[]).find(r=>r.source===a.t),p=this.ensure().projects.find(p=>p.assignmentId===assignment?.id);if(!p)continue;
   let r=issue.results.find(r=>r.n===i+1);if(!r){r={n:i+1};issue.results.push(r);}
   // The model's account stays the result; the program ledger is the engine's calculation.
   const now=this.stage(p),ledger=p.title+': '+p.index+'/'+p.steps.length+' этапов завершено'+(now?', '+now:'')+'; расходы '+p.spent.toFixed(3)+' млрд $.'+(p.blocked?' '+p.blocked:''),own=String(r.text||'').trim();
   Object.assign(r,{kind:'assignment',ok:p.status==='completed'||p.status==='cancelled'?'успех':'частично'});
   if(own&&!/^Принято к исполнению/.test(own))r.details=[r.details,'Программа: '+ledger].filter(Boolean).join(' ');else r.text=ledger;
  }
  for(const [i,a]of orders.entries()){const link=this._links?.get(a),p=link&&this.ensure().projects.find(p=>p.id===link.id);if(!p)continue;
   let r=issue.results.find(r=>r.n===i+1);if(!r){r={n:i+1};issue.results.push(r);}
   const f=link.funding,num=v=>String(+(+v).toFixed(2)).replace('.',','),fund=f?`финансирование ${f.to>f.from?'увеличено':'сокращено'} этим распоряжением до ×${num(f.to)} к плановому, темп этапов ×${num(Math.sqrt(f.to))}`:'',
    approved=link.approved?(link.stage?`этап «${p.steps[link.stage]?.title||''}» утверждён этим распоряжением`:'запуск утверждён этим распоряжением'):'';
   r.details=[r.details,`Программа «${p.title}»: ${link.cancelled?'отменена':link.created?'запущена этим распоряжением':[approved,fund].filter(Boolean).join('; ')||'продолжается'}; завершено этапов ${p.index}/${p.steps.length}${this.stage(p)?', '+this.stage(p):''}, расходы ${p.spent.toFixed(3)} млрд $.`].filter(Boolean).join(' ');
   // 2.0 beta 18: the feed card speaks in words; the figures are under «Читать подробности».
   const fundWords=f?`финансирование ${f.to>f.from?'увеличено, этапы пойдут быстрее':'сокращено, этапы пойдут медленнее'}`:'';
   if(link.approved)issue.events.push({date:issue.to,title:'Программа: '+p.title,text:(link.stage?'Этап «'+(p.steps[link.stage]?.title||'')+'» утверждён':'Запуск утверждён')+' распоряжением «'+String(a.t).slice(0,160)+'». План исполнения: '+this.planWords(p)+'.'+(fund?' Кроме того, '+fundWords+'.':''),details:this.planFigures(p)+(fund?' Изменено: '+fund+'.':''),tags:[p.owner],imp:2,projectId:p.id});
   else if(f)issue.events.push({date:issue.to,title:'Программа: '+p.title,text:'Распоряжением «'+String(a.t).slice(0,160)+'» '+fundWords+'.',details:'Изменено: '+fund+'. Потрачено с начала программы '+p.spent.toFixed(3)+' млрд $, завершено этапов '+p.index+'/'+p.steps.length+'.',tags:[p.owner],imp:2,projectId:p.id});
  }
  // 2.0 beta 18: a plan that waits for the player's word says where to answer.
  for(const [i,a]of orders.entries()){const c=Intent.contract(a),rec=(G.assignments||[]).find(r=>r.id===c?.assignmentId)||(G.assignments||[]).find(r=>r.source===a.t&&r.created===issue.from);if(!rec||rec.mode!=='plan')continue;
   const p=this.ensure().projects.find(p=>p.proposal&&p.planFor===rec.id&&p.status==='waiting'),r=issue.results.find(r=>r.n===i+1);if(!p||!r)continue;
   r.details=[String(r.details||'').replace(/\s*План готовится[^.]*\./,'').trim(),`Подготовлен план «${p.title}»: передан вам на утверждение — ответьте советнику в чате.`].filter(Boolean).join(' ');}
  if(issue.debrief){issue.debrief.economy=issue.stats.filter(s=>s.tag===G.player);for(const p of this.ensure().projects.filter(p=>p.owner===G.player&&p.status==='waiting'))if(!issue.debrief.questions.some(q=>q.key===p.id))issue.debrief.questions.push({key:p.id,text:p.title+': план ждёт вашего решения — ответьте советнику в чате («Даю добро» или «Отклонить»).',tab:'programs'});}
 },
 // 2.0 beta 18 (user: consequences without figures): the plan of a feed card
 // as terms in words; days and money go to the card's details.
 when(date){const d=D.parse(date),now=D.parse(G.date),day=d.getUTCDate(),m=MONTHS[d.getUTCMonth()];return (day<=10?'в начале ':day<=20?'к середине ':'к концу ')+m+(d.getUTCFullYear()!==now.getUTCFullYear()?' следующего года':'');},
 planWords(p){const i0=Math.min(p.index||0,p.steps.length-1),lc=s=>{s=String(s||'').trim().replace(/[.;]+$/,'');return s.charAt(0).toLowerCase()+s.slice(1);};
  let at=i0||p.steps[i0]?.elapsed?G.date:(p.start||G.date);
  return p.steps.slice(i0).map((s,i)=>{at=D.add(at,Math.max(1,Math.round(i?s.days:s.days-(s.elapsed||0))));return lc(s.title)+' — '+this.when(at);}).join('; ');},
 planFigures(p){return 'Этапы: '+p.steps.map(s=>s.title+' — '+s.days+' дн.').join('; ')+' Плановые расходы: '+p.steps.reduce((s,x)=>s+x.cost,0).toFixed(3)+' млрд $.';},
 // ---- 2.0 beta 18: утверждение планов словами в чате советника ----
 // A plan the player asked to prepare («продумать план…») is not a feed card
 // «Нужно решение»: the advisor writes «…подготовлен план. Прошу Вас
 // ознакомиться и дать добро на реализацию», the player answers in words.
 approvals(){return G.approvals||(G.approvals=[]);},
 approvalProject(a){return a?.kind==='project'?this.ensure().projects.find(p=>p.id===a.ref):null;},
 approvalRecord(a){return a?.kind==='plan'?(G.assignments||[]).find(r=>r.id===a.ref):null;},
 // The state shown under the request: a plan approved by an order or
 // cancelled meanwhile is no longer waiting.
 approvalState(a){if(!a)return null;if(a.status!=='pending')return a.status;
  if(a.kind==='project'){const p=this.approvalProject(a);if(!p||p.status==='cancelled')return 'rejected';return p.status==='waiting'?'pending':'approved';}
  const r=this.approvalRecord(a);return !r||r.status==='cancelled'?'expired':'pending';},
 pendingApprovals(){const list=this.approvals();for(const a of list)if(a.status==='pending'){const s=this.approvalState(a);if(s!=='pending'){a.status=s;a.decided=a.decided||G.date;}}return list.filter(a=>a.status==='pending');},
 approvalBrief(list=this.pendingApprovals()){return list.map(a=>{const p=this.approvalProject(a),r=this.approvalRecord(a);return `- id ${a.id}: «${a.title}» — ${p?p.goal+'; этапы: '+p.steps.map(s=>s.title+' ('+s.days+' дн.)').join('; '):String(r?.report||'').slice(0,400)}`;}).join('\n');},
 plural(n,f){n=Math.abs(Math.round(n));const a=n%10,b=n%100;return f[a===1&&b!==11?0:a>=2&&a<=4&&(b<12||b>14)?1:2];},
 duration(days){const d=Math.max(1,Math.round(days));if(d<=10)return d+' '+this.plural(d,['день','дня','дней']);if(d<=52){const w=Math.round(d/7);return w===1?'примерно неделя':'примерно '+w+' '+this.plural(w,['неделя','недели','недель']);}if(d<=540){const m=Math.round(d/30);return m===1?'примерно месяц':m===6?'примерно полгода':'примерно '+m+' '+this.plural(m,['месяц','месяца','месяцев']);}const y=Math.round(d/365*2)/2;return 'примерно '+String(y).replace('.',',')+' '+(y%1?'года':this.plural(y,['год','года','лет']));},
 money(bn){const v=Math.max(0,+bn||0);return v>=1?'около '+String(+v.toFixed(1)).replace('.',',')+' млрд $':'около '+Math.max(1,Math.round(v*1000))+' млн $';},
 approvalText(a){const who=typeof Game!=='undefined'&&Game.address?Game.address():'Господин президент',lc=s=>{s=String(s||'').trim().replace(/[.;]+$/,'');return s.charAt(0).toLowerCase()+s.slice(1);},clip=(s,k)=>{s=String(s||'').replace(/\s+/g,' ').trim();return s.length>k?s.slice(0,k-1).replace(/\s+\S*$/,'')+'…':s;};
  const p=this.approvalProject(a);
  if(p){const days=p.steps.reduce((s,x)=>s+x.days,0),cost=p.steps.reduce((s,x)=>s+x.cost,0);
   const steps=p.steps.length>1?' Что предлагаем: '+p.steps.map((s,i)=>`${i+1}) ${lc(s.title)} — ${this.duration(s.days)}`).join('; ')+'.':` Работа займёт ${this.duration(days)}.`;
   return `${who}, по вашему поручению подготовлен план «${p.title}». Цель — ${lc(clip(p.goal,300))}.${steps} Расходы — ${this.money(cost)}. Прошу Вас ознакомиться и дать добро на реализацию.`;}
  const r=this.approvalRecord(a);
  return `${who}, по вашему поручению «${clip(r?.source||a.title,160)}» подготовлен план. ${clip(r?.report||'',700)} Прошу Вас ознакомиться и дать добро на реализацию.`;},
 // At the end of a turn: one advisor message per plan that waits.
 requestApprovals(issue){
  if(typeof Game==='undefined'||!G.threads?.adv)return [];
  const list=this.approvals(),out=[],w=this.ensure();
  const ask=a=>{list.push(a);out.push(a);Game.post('adv','ADV',this.approvalText(a),true,{approval:{id:a.id}});};
  for(const p of w.projects){if(p.owner!==G.player||p.status!=='waiting'||!p.proposal||p.approvedPlan)continue;if(list.some(a=>a.kind==='project'&&a.ref===p.id))continue;
   ask({id:'ap_'+p.id,kind:'project',ref:p.id,title:p.title,date:G.date,turn:G.turn,issue:issue?.n??null,status:'pending'});}
  for(const r of G.assignments||[]){if(r.mode!=='plan'||r.status!=='ready'||r.projectId||r.planDecision||!String(r.report||'').trim())continue;
   // A plan with stages of its own is asked about as a program.
   if(w.projects.some(p=>p.proposal&&(p.planFor===r.id||p.key==='proposal:'+r.id)&&p.status!=='cancelled'))continue;
   if(list.some(a=>a.kind==='plan'&&a.ref===r.id))continue;
   ask({id:'ap_'+r.id,kind:'plan',ref:r.id,title:typeof Intent!=='undefined'&&Intent.eventTitle?Intent.eventTitle(r.goal):String(r.goal).slice(0,90),date:G.date,turn:G.turn,issue:issue?.n??null,status:'pending'});}
  if(issue&&out.length)issue.approvals=out.map(a=>a.id);
  return out;
 },
 decideApproval(id,decision){
  const a=this.approvals().find(x=>x.id===id);if(!a||a.status!=='pending'||!['approve','reject'].includes(decision))return null;
  a.status=decision==='approve'?'approved':'rejected';a.decided=G.date;
  const p=this.approvalProject(a);
  if(p){
   if(decision==='approve'){p.approvedPlan=true;for(const s of p.steps)if(s.decision&&!s.approved){s.approved=true;s.byApproval=true;}if(p.status==='waiting'){p.status='active';delete p.blocked;p.last=G.date;}
    const r=(G.assignments||[]).find(r=>r.id===p.planFor||'proposal:'+r.id===p.key);
    if(r&&!r.projectId){r.projectId=p.id;p.assignmentId=r.id;r.status='in_progress';r.planDecision='approved';r.date=G.date;r.history=r.history||[];r.history.push({date:G.date,status:'in_progress',text:'План утверждён в разговоре с советником.'});}
    this.fact(p.id+':approved:chat',G.date,'План утверждён игроком в разговоре с советником: '+p.title,{actor:p.owner,domain:'project',projectId:p.id});}
   else{p.status='cancelled';delete p.blocked;const r=(G.assignments||[]).find(r=>r.id===p.planFor);if(r)r.planDecision='rejected';this.fact(p.id+':rejected',G.date,'План отклонён игроком: '+p.title,{actor:p.owner,domain:'project',projectId:p.id});}
   return a;}
  const r=this.approvalRecord(a);if(!r)return a;
  r.planDecision=decision==='approve'?'approved':'rejected';
  if(decision==='approve'){const clip=(s,k)=>{s=String(s||'').replace(/\s+/g,' ').trim();return s.length>k?s.slice(0,k-1).replace(/\s+\S*$/,'')+'…':s;};
   const t='Реализовать подготовленный план «'+clip(r.goal,200)+'»: '+clip(r.report,600);
   if(!(G.drafts||[]).some(x=>x.k==='act'&&x.t===t)){G.drafts=G.drafts||[];G.drafts.push({k:'act',t,approval:a.id});}a.draft=t;}
  return a;
 },
 // The player's words about the waiting plans. Clear words decide at once; a
 // question or a long message about other things is left to the advisor.
 approvalFromText(text,pending,th){
  const raw=String(text||'').trim(),s=' '+raw.toLowerCase().replace(/ё/g,'е')+' ';if(!pending?.length||!raw)return [];
  const no=/^\s*нет(?:[\s,.!]|$)|[^а-я](?:не\s+(?:надо|нужно|согласен|согласна|одобряю|утверждаю|даю\s+добро|стоит|запускайте|начинайте|реализуйте)|отклон\S*|отказыва\S*|отменит\S*|отменя\S*)[^а-я]/.test(s);
  const strong=/[^а-я](?:даю\s+добро|добро|одобр\S*|утвержда\S*|утверд\S*|согласен|согласна|согласовано|запускайте|запускаем|приступайте|реализуйте|начинайте|разрешаю|действуйте)[^а-я]/.test(s);
  const yes=strong||/^\s*(?:да|хорошо|ладно|ок|окей|принято)(?:[\s,.!]|$)/i.test(raw.toLowerCase());
  const verdict=no?'reject':yes?'approve':null;if(!verdict)return [];
  if(/\?/.test(raw)&&!strong&&!no)return [];
  const named=pending.filter(a=>this.stems(a.title).filter(w=>!this.common.test(w)).some(w=>s.includes(w)));
  const lastAdv=th?.msgs?.filter(m=>m.from!=='SYS'&&m.from!=='ME').at(-1);
  if(!named.length&&raw.length>200&&!lastAdv?.approval)return [];
  const list=named.length?named:/[^а-я](?:все|всё|оба|обе)[^а-я]/.test(s)?pending:pending.length===1?pending:[];
  return list.map(a=>({id:a.id,decision:verdict,title:a.title}));
 },
 dedupe(issue){const seen=new Set();issue.events=issue.events.filter(e=>{const key=(e.title+'|'+e.text+'|'+[...(e.tags||[])].sort().join(',')).toLowerCase().replace(/\s+/g,' ');if(seen.has(key))return false;seen.add(key);return true;});},
 brief(){const w=this.ensure();return 'ПРОГРАММЫ И ВОЗМОЖНОСТИ МИРА: '+JSON.stringify({projects:w.projects,actors:w.actors,facts:w.facts.slice(-100),people:w.people})+'\nОтчёты прежних сохранений не доказывают наличие объекта или положение человека. Если подтверждённого положения нет, отвечай: местоположение неизвестно. Не превращай отсутствие донесения в доказательство отсутствия перемещений. Завершение этапов и расходы подтверждает только движок.';},
 // 2.0 beta 24: chats get a summary, not the raw JSON (44k characters on the 2024-11-10 save).
 chatBrief(){const w=this.ensure(),c=(s,k)=>{s=String(s??'').replace(/\s+/g,' ').trim();return s.length>k?s.slice(0,k-1).trimEnd()+'…':s;},WORD={active:'идёт',waiting:'ждёт решения',completed:'завершена',failed:'сорвана',cancelled:'отменена',blocked:'остановлена'};
  const pr=(w.projects||[]).slice(-12).map(p=>{const st=p.steps||[],i=Math.min(+p.index||0,st.length),cur=st[i];return `- ${c(p.title,120)} (${typeof Game!=='undefined'?Game.cn(p.owner):p.owner}): ${WORD[p.status]||p.status||''}, этапов ${i}/${st.length}${cur&&p.status!=='completed'?`; сейчас: ${c(cur.title,100)}${cur.decision&&!cur.approved&&!cur.byOrder?' — нужно решение: '+c(cur.decision,100):''}`:''}${p.blocked?'; препятствие: '+c(p.blocked,100):''}`;});
  const facts=(w.facts||[]).filter(f=>f&&f.domain!=='engine'&&!/^\{/.test(String(f.text||''))).slice(-20).map(f=>`- ${f.date}: ${c(f.text,180)}`);
  const ppl=(w.people||[]).slice(-10).map(x=>'- '+c(typeof x==='string'?x:[x.name,x.place||x.location,x.status,x.text].filter(Boolean).join(' — ')||JSON.stringify(x),200));
  const act=(w.actors||[]).map(a=>{const h=(a.history||[]).at(-1);return h&&h.next?`${typeof Game!=='undefined'?Game.cn(a.tag):a.tag}: ${c(h.next,140)}`:null;}).filter(Boolean);
  return 'ПРОГРАММЫ И ВОЗМОЖНОСТИ МИРА (сводка):\n'+(pr.join('\n')||'программ нет')+(facts.length?'\nПоследние подтверждённые факты:\n'+facts.join('\n'):'')+(ppl.length?'\nЛюди:\n'+ppl.join('\n'):'')+(act.length?'\nБлижайшие шаги стран: '+act.join('; '):'')+'\nОтчёты прежних сохранений не доказывают наличие объекта или положение человека. Если подтверждённого положения нет, отвечай: местоположение неизвестно. Завершение этапов и расходы подтверждает только движок.';},
 prompt(){return this.brief()+`\nproject_plans — ОДИН из способов исполнения, а не обязательная форма:[{n:номер нового приказа ИЛИ assignmentId:существующее поручение,owner:тег,title,goal,steps:[{title,days:целое 7..730,cost:полная стоимость этапа в млрд $,requires:[id сохранённых фактов],decision:текст существенного решения игрока перед этапом или пустая строка — первому этапу программы, которую приказал игрок, решение не нужно: приказ и есть решение,effects:[{channel:productivity|resilience|trust|research|observation|logistics,strength:0.1..1,reason:конкретная причинная связь}]}]}]. Он нужен только для долгих программ, которым важны этапы, сроки и бюджет. Для приказа mode plan («продумать/подготовить план…») с этапами верни project_plans с n этого приказа: советник предложит его игроку на утверждение; days — 7..730, cost этапа — не больше 1% ВВП страны. Если программа не нужна, исполняй поручение напрямую: события (events) и доклад assignment_reports с фактами — полноправный результат, а не заглушка; в докладе прямо скажи, что сделано. Не выдавай за программы или факты захваты территории, потери и числа экономики: их подтверждает движок через front, casualties и stats. Условное поручение ждёт release. Старым инициативам предложи проверку и дальнейшее исполнение с текущего момента без исторических начислений. Объединяй повторяющиеся инициативы: план давай только последнему действующему поручению об одной программе. Приказ увеличить, удвоить, ускорить или сократить финансирование действующей программы относится к ней: новую программу не создавай — движок сам меняет финансирование (funding) и темп этапов. Действующий projectId: не заверши его через assignment_reports, не начисляй его эффекты ещё раз через stats. Для других стран допустимы такие же программы с owner и cause:причина, но не за игрока. actor_updates:[{tag,goal,next,reason}] сохраняют цели других стран; продолжай их цепочки по новым фактам. Не ограничивайся историческим календарём. Предлагай игроку конкретные возможности через messages/conferences, не принимай решение за него. Значимые препятствия должны вытекать из состояния, не добавляй случайных катастроф ради активности.`;}
};
