// 2.0 beta 20: скрытый журнал памяти партии и ответы на каждый приказ.
// Партия на beta 19: разведка искала Зеленского — итог был только в справке;
// иранцы согласились строить дроны в Казани — игра об этом забыла; HIMARS
// пять выпусков подряд. ИИ ведёт игру, а журнал помнит за него: договорённости,
// проекты, разведданные, обещания, угрозы и темы прошлых выпусков. Игрок журнал
// не видит; ИИ получает его в каждом запросе хода и чатов и сам его обновляет.
const Ledger={
 KIND:{agreement:'договорённость',project:'проект',intel:'разведданные',promise:'обещание',fact:'факт',threat:'угроза',order:'итог приказа'},
 STATUS:['active','done','failed','cancelled'],
 ensure(){if(!G)return {items:[],topics:[],seq:0};if(!G.ledger||typeof G.ledger!=='object')G.ledger={items:[],topics:[],seq:0};const L=G.ledger;if(!Array.isArray(L.items))L.items=[];if(!Array.isArray(L.topics))L.topics=[];L.seq=+L.seq||L.items.length;return L;},
 clip(s,k){s=String(s??'').replace(/\s+/g,' ').trim();return s.length>k?s.slice(0,k-1).trimEnd()+'…':s;},
 norm(s){return String(s||'').toLowerCase().replace(/ё/g,'е').replace(/[^\p{L}\p{N}\s-]/gu,' ').replace(/\s+/g,' ').trim();},
 day(s){s=String(s||'');return /^\d{4}-\d{2}-\d{2}$/.test(s)?s:null;},
 tags(list){return [...new Set((Array.isArray(list)?list:[]).map(t=>typeof Game!=='undefined'&&Game.tag?Game.tag(t):null).filter(Boolean))].slice(0,6);},
 find(id){return this.ensure().items.find(x=>x.id===String(id||''))||null;},
 add(x,src='ai'){
  const L=this.ensure(),kind=this.KIND[x?.kind]?x.kind:'fact',title=this.clip(x?.title||x?.text,120);if(!title)return null;
  const old=L.items.find(i=>i.status==='active'&&i.kind===kind&&this.norm(i.title)===this.norm(title));
  if(old)return this.update(old.id,x);
  const it={id:'m'+(++L.seq),kind,title,text:this.clip(x.text||'',500),parties:this.tags(x.parties),status:this.STATUS.includes(x.status)?x.status:'active',due:this.day(x.due),created:G.date,updated:G.date,turn:G.turn||0,src};
  if(x.qty)it.qty=this.clip(x.qty,120);if(Number.isFinite(+x.order)&&+x.order>0)it.order=+x.order;if(x.deal)it.deal=String(x.deal);if(x.thread)it.thread=String(x.thread);
  L.items.push(it);this.prune();return it;
 },
 update(id,x){const it=this.find(id);if(!it||!x)return null;
  if(x.title)it.title=this.clip(x.title,120);if(x.text)it.text=this.clip(x.text,500);if(x.qty)it.qty=this.clip(x.qty,120);
  if(x.due!==undefined){const d=this.day(x.due);if(d||x.due===null)it.due=d;}
  if(this.STATUS.includes(x.status))it.status=x.status;
  const parties=this.tags(x.parties);if(parties.length)it.parties=parties;
  if(x.note){it.log=[...(it.log||[]),`${G.date}: ${this.clip(x.note,200)}`].slice(-4);}
  it.updated=G.date;return it;},
 close(id,status,note){return this.update(id,{status:this.STATUS.includes(status)&&status!=='active'?status:'done',note});},
 // Updates the model returns with the story: [{op,id,kind,title,text,parties,due,qty,status,note}].
 apply(list,iss){const out=[];
  for(const x of Array.isArray(list)?list.slice(0,16):[]){if(!x||typeof x!=='object')continue;const op=String(x.op||(x.id?'update':'add'));let it=null;
   if(op==='add')it=this.add(x,'ai');else if(op==='close')it=this.close(x.id,x.status,x.note||x.text);else if(op==='update')it=this.update(x.id,x);
   if(it)out.push({op,id:it.id,title:it.title,status:it.status});}
  if(iss&&out.length)iss.ledger=out;return out;},
 prune(){const L=this.ensure(),live=L.items.filter(i=>i.status==='active'),old=L.items.filter(i=>i.status!=='active');
  const keep=new Set([...live.slice(-90),...old.slice(-40)]);L.items=L.items.filter(i=>keep.has(i));},
 // 2.0 beta 20: what an order came to is remembered (the advisor asked about
 // the president's whereabouts had «нет данных» a turn after the report).
 orders(iss){if(!iss)return;const acts=iss.acts||[];
  for(const r of iss.results||[]){if(!r||!r.text||!Number.isFinite(+r.n))continue;const a=acts[r.n-1];if(!a)continue;
   const d=(iss.orderDecisions||[])[r.n-1]||{},intel=d.kind==='recon'||(typeof Intelligence!=='undefined'&&Intelligence.reconOrder&&Intelligence.reconOrder(a));
   const it=this.add({kind:intel?'intel':'order',title:this.clip(a,110),text:`${r.ok?r.ok+': ':''}${r.text}`,status:intel?'active':/провал|ошиб/i.test(r.ok||'')?'failed':'done',order:r.n},'engine');
   if(it){it.issue=iss.n;if(!intel)it.status=/провал|ошиб/i.test(r.ok||'')?'failed':'done';}}
  // Order outcomes are kept for a few issues; intelligence stays until closed.
  const L=this.ensure();L.items=L.items.filter(i=>i.kind!=='order'||!(i.issue<iss.n-5));},
 line(i){const who=i.parties?.length?' ('+i.parties.join(', ')+')':'';return `${i.id} [${this.KIND[i.kind]||i.kind}${i.status!=='active'?', '+({done:'исполнено',failed:'сорвано',cancelled:'отменено'})[i.status]:''}] ${i.title}${who}${i.due?' — срок '+i.due:''}${i.qty?' — объём: '+i.qty:''}${i.text&&i.text!==i.title?': '+i.text:''}${i.log?.length?' | '+i.log.join(' | '):''}`;},
 brief(opts={}){const L=this.ensure(),only=Array.isArray(opts.only)?opts.only:null,
   // A foreign leader knows what concerns him, never the player's intelligence.
   open=i=>!only||!['intel','order'].includes(i.kind)&&(!i.parties?.length?i.kind==='fact':i.parties.some(t=>only.includes(t))),
   live=L.items.filter(i=>i.status==='active'&&i.kind!=='order'&&open(i)),orders=only?[]:L.items.filter(i=>i.kind==='order').slice(-(opts.orders??10)),closed=L.items.filter(i=>i.status!=='active'&&i.kind!=='order'&&open(i)).slice(-8);
  const rows=[...live.slice(-60).map(i=>'- '+this.line(i)),...(orders.length?['Итоги прошлых приказов:',...orders.map(i=>'- '+this.line(i))]:[]),...(closed.length?['Недавно закрыто:',...closed.map(i=>'- '+this.line(i))]:[])];
  let out=rows.length?`ЖУРНАЛ ПАМЯТИ ПАРТИИ (скрыт от игрока; это то, что уже случилось и обещано в этой партии — опирайся на него, не противоречь ему и не забывай сроки):\n${rows.join('\n')}`:'ЖУРНАЛ ПАМЯТИ ПАРТИИ: пока пуст.';
  if(opts.topics!==false){const t=this.recentTopics();if(t.length)out+=`\nТЕМЫ ПРОШЛЫХ ВЫПУСКОВ (уже были в ленте — не повторяй их; возвращайся к теме только при новом развитии, и тогда заголовок называет новое):\n${t.map(x=>'- '+x).join('\n')}`;}
  return out;},
 rules(){return `ЖУРНАЛ ПАМЯТИ (ledger): верни "ledger":[...] — что партия должна помнить дальше. {"op":"add","kind":"agreement|project|intel|promise|fact|threat","title":"коротко","text":"суть: кто, что, где, сколько","parties":["коды стран"],"due":"YYYY-MM-DD или null","qty":"объём или null"} — новая запись: итоги разведки (что именно установлено о цели и с какой уверенностью), начатые проекты и их сроки, обещания и угрозы других стран, важные факты. {"op":"update","id":"m3","text":"что изменилось","due":"новый срок","note":"что случилось в этом периоде"} и {"op":"close","id":"m3","status":"done|failed|cancelled","note":"чем кончилось"} — для существующих записей. Записи со сроком в этом периоде исполни или объясни срыв. Не дублируй записи и не пиши в журнал то, чего нет в итогах.`;},
 // ---- темы прошлых выпусков: фильтр повторов ----
 STOP:new Set('после против будет может также этого этой стали стала стало своих свои своей более менее новые новый новая новое заявил заявила заявили объявил объявила объявили сообщил сообщила сообщили решение решили которые который которая начали начал начала продолжает продолжают продолжили страны страна украины украина россии россия российские российских украинские украинских киева москвы войска войск силами силы глава главы президент президента министр против'.split(' ')),
 keys(s){const out=new Set(),rare=new Set();for(const w of String(s||'').split(/[^\p{L}\p{N}-]+/u)){if(!w)continue;
   if(/^[A-Z][A-Z0-9-]{2,}$/.test(w)||/^[A-Za-z]*\d+[A-Za-z\d-]*$/.test(w)&&/[A-Za-zА-Яа-я]/.test(w)&&w.length>=3){rare.add(w.toUpperCase());continue;}
   const n=this.norm(w);if(n.length<5||this.STOP.has(n))continue;out.add(n.slice(0,6));}
  return {k:[...out],r:[...rare]};},
 remember(iss){if(!iss)return;const L=this.ensure();
  for(const e of iss.events||[]){if(!e||!e.title)continue;const {k,r}=this.keys(e.title+' '+String(e.text||'').split(/(?<=[.!?])\s+/)[0]);L.topics.push({n:iss.n,date:e.date,t:this.clip(e.title,110),k,r,w:!!e.world});}
  L.topics=L.topics.filter(t=>t.n>=iss.n-3).slice(-80);},
 recentTopics(){const L=this.ensure(),n=(G.issues||[]).length;return L.topics.filter(t=>t.w&&t.n>=n-2).map(t=>t.t).slice(-30);},
 repeatOf(e,n){const L=this.ensure(),{k,r}=this.keys(e.title+' '+String(e.text||'').split(/(?<=[.!?])\s+/)[0]),tk=this.keys(e.title).k;
  for(const t of L.topics){if(!t.w||t.n>=n||t.n<n-3)continue;
   if(r.length&&r.some(x=>(t.r||[]).includes(x)))return t;
   const same=tk.filter(x=>t.k.includes(x)).length;if(same>=3||same>=2&&same/Math.max(1,Math.min(tk.length,t.k.length))>=.5)return t;}
  return null;},
 // A world story that repeats a recent topic without being tied to this period's
 // orders or the map's changes is dropped (HIMARS, Ramstein, lend-lease again).
 dedupe(iss){if(!iss||!Array.isArray(iss.events))return 0;const fresh=new Set((iss.front||[]).map(f=>this.norm(f.n)));let cut=[];
  iss.events=iss.events.filter(e=>{if(!e?.world||e.orders?.length||e.dealId||e.imp>=3&&!this.keys(e.title).r.length)return true;
   const t=this.norm(e.title+' '+(e.text||''));if([...fresh].some(x=>x&&t.includes(x)))return true;
   const rep=this.repeatOf(e,iss.n);if(!rep)return true;cut.push(e.title);return false;});
  if(cut.length)iss.repeats=[...(iss.repeats||[]),...cut];return cut.length;}
};
// Каждый приказ получает ответ: карточку в хронике (если ни одна заметка не
// рассказала о нём) и строку в докладе советника в конце хода.
const Answers={
 okWord(ok){return /ошиб/i.test(ok||'')?'не исполнено':/усп/i.test(ok||'')?'успех':/част/i.test(ok||'')?'частично':/провал/i.test(ok||'')?'провал':'в работе';},
 label(a){const s=String(a||'').replace(/\s+/g,' ').trim();return s.length>80?s.slice(0,79).trimEnd()+'…':s;},
 covered(iss,n){const d=(iss.orderDecisions||[])[n-1]||{},ev=iss.events||[];
  if(ev.some(e=>Array.isArray(e.orders)&&e.orders.map(Number).includes(n)))return true;
  if(d.kind==='strike'&&ev.some(e=>e.strikeVerified&&e.tags?.[0]===G.player&&!/отражена/.test(e.title||'')))return true;
  if(d.kind==='blockade'&&ev.some(e=>/[Бб]локад|порты/.test(e.title||'')&&e.tags?.[0]===G.player))return true;
  return false;},
 // Engine remarks are for the journal, not the card.
 body(s){return String(s||'').replace(/\s*Поправка движка:[^]*$/,'').replace(/\s+/g,' ').trim();},
 // 2.0 beta 21: words of a text for «is this the same story» — stems of
 // the longer words and the names in quotes.
 STOP:new Set(['котор','этого','также','более','после','через','перед','между','своих','своей','всего','будет','может','чтобы','только','россия','росси','украи','войск','страны']),
 words(s){const low=String(s||'').toLowerCase().replace(/ё/g,'е');const names=new Set([...low.matchAll(/«([^«»]{2,60})»/g)].map(m=>m[1].trim()));
  const stems=new Set((low.match(/[а-яa-z0-9-]{5,}/g)||[]).map(w=>w.slice(0,6)).filter(w=>!this.STOP.has(w.slice(0,5))));return {names,stems};},
 similar(a,b){const A=this.words(a),B=this.words(b);if(A.stems.size<4||B.stems.size<4)return false;let k=0;for(const w of A.stems)if(B.stems.has(w))k++;
  const score=k/Math.min(A.stems.size,B.stems.size),name=[...A.names].some(n=>B.names.has(n));return name&&score>=0.2||score>=0.45;},
 // Engine cards about an order (a design, a programme) answer it: they carry the order's text.
 link(iss){const acts=(iss.acts||[]).map(a=>Ledger.norm?Ledger.norm(typeof a==='string'?a:a?.t):String(typeof a==='string'?a:a?.t||'').toLowerCase());
  for(const e of iss.events||[]){if(Array.isArray(e.orders)&&e.orders.length||!e.order)continue;const o=Ledger.norm?Ledger.norm(e.order):String(e.order).toLowerCase(),n=acts.findIndex(a=>a&&a===o)+1;if(n)e.orders=[n];}},
 // 2.0 beta 21 (party on beta 20): the AI writes every text of the issue.
 // Engine cards the story did not rewrite leave the chronicle; the ones that
 // carry news of the player's affairs go to the advisor's report in a line.
 quiet(iss){if(!iss)return 0;const keep=e=>e.world||e.orderCard||e.rewritten||e.strikeNarrated&&e.strikeTitled||e.engineEdited||/санкц/i.test(e.title||'')&&!e.projectId&&!e.assignmentId;
  const out=[],hidden=[];for(const e of iss.events||[])(keep(e)?out:hidden).push(e);if(!hidden.length)return 0;
  iss.events=out;iss.engineCards=hidden.map(e=>({title:e.title,text:e.text,...(e.frontSummary?{front:true}:{}),...(e.strikeVerified?{strike:true}:{}),...(e.dealId?{dealId:e.dealId}:{}),...(e.assignmentId?{assignmentId:e.assignmentId}:{}),...(e.projectId?{projectId:e.projectId}:{}),...(Array.isArray(e.orders)?{orders:e.orders}:{})}));
  const front=hidden.find(e=>e.frontSummary);if(front)iss.frontDigest=front.text;
  // The verified list of hits stays under «Читать подробности» of the answer card.
  const hits=hidden.filter(e=>e.strikeVerified&&e.tags?.[0]===G.player&&e.details).map(e=>e.details).join('\n');if(hits)iss.strikeDetails=hits;
  iss.asides=hidden.filter(e=>e.dealId||e.assignmentId||e.threatWarning||e.siteId).map(e=>Ledger.clip(e.title+': '+String(e.text||'').replace(/\s+/g,' '),260)).slice(0,4);
  return hidden.length;},
 cards(iss){if(!iss)return 0;const acts=iss.acts||[];let k=0;const seen=new Set();this.link(iss);
  for(const r of iss.results||[]){const n=+r?.n;if(!n||!acts[n-1]||seen.has(n))continue;const text=this.body(r.text);if(text.length<20)continue;seen.add(n);
   if(this.covered(iss,n))continue;
   // The AI told the same story in a world note without orders:[n]: that note is the answer.
   const twin=(iss.events||[]).find(e=>!(Array.isArray(e.orders)&&e.orders.length)&&!e.frontSummary&&this.similar((r.title||'')+' '+text,(e.title||'')+' '+(e.text||'')));
   if(twin){twin.orders=[n];continue;}
   const title=Ledger.clip(String(r.title||'').replace(/[.\s]+$/,''),110)||(typeof Intent!=='undefined'&&Intent.eventTitle&&iss.orderDecisions?.[n-1]?.goal?Intent.eventTitle(iss.orderDecisions[n-1].goal):'')||this.label(acts[n-1]);
   iss.events.push({date:Ledger.day(r.date)&&r.date>=iss.from&&r.date<=iss.to?r.date:iss.to,title,text,tags:[G.player],imp:2,orders:[n],orderCard:true,...(r.place?{place:r.place}:{}),...(iss.strikeDetails&&iss.orderDecisions?.[n-1]?.kind==='strike'?{details:iss.strikeDetails}:{})});k++;}
  if(k)iss.events.sort((a,b)=>String(a.date).localeCompare(String(b.date)));return k;},
 // 2.0 beta 22 (party on beta 21: «подготовить морской десант в Одессу» was
 // approved, and the next turn said nothing — the engine spoke only when a
 // stage was over): every approved plan of the player, every turn — what was
 // done in the period and how much is left.
 progress(iss){if(typeof WorldSim==='undefined'||!WorldSim.ensure)return [];const out=[],from=iss?.from||'',to=iss?.to||G.date;
  for(const p of WorldSim.ensure().projects||[]){if(p.owner!==G.player||!p.steps?.length||p.status==='cancelled')continue;
   const done=p.steps.filter(s=>s.completed&&s.completed>from&&s.completed<=to).map(s=>'завершён этап «'+Ledger.clip(s.title,120)+'»');
   if(p.status==='completed'){if(done.length)out.push(`«${Ledger.clip(p.title,140)}» — ${done.join(', ')}; программа выполнена полностью.`);continue;}
   if(p.status==='waiting'&&!p.index&&p.proposal)continue;
   const s=p.steps[p.index];if(!s)continue;const n=p.steps.length,el=Math.floor(s.elapsed||0),left=Math.max(0,Math.ceil(s.days-(s.elapsed||0))),rest=p.steps.slice(p.index+1).reduce((a,x)=>a+(x.days||0),0);
   const now=p.status==='waiting'?`этап ${p.index+1} из ${n} «${Ledger.clip(s.title,120)}» ждёт вашего решения`
    :p.status==='blocked'?`этап ${p.index+1} из ${n} «${Ledger.clip(s.title,120)}» задержан${p.blocked?': '+Ledger.clip(p.blocked,160):''}`
    :`идёт этап ${p.index+1} из ${n} «${Ledger.clip(s.title,120)}»: ${el} из ${s.days} дн., осталось ~${left} дн.`+(rest?`; до конца программы ~${left+rest} дн.`:'');
   out.push(`«${Ledger.clip(p.title,140)}» — ${[...done,now].join('; ').replace(/[.\s]+$/,'')}.`);}
  return out.slice(0,6);},
 // One advisor message at the end of the turn: every order, its outcome and the next step.
 report(iss,intro){if(!iss||!G.threads?.adv)return null;const acts=iss.acts||[],rows=[],seen=new Set();
  for(const r of (iss.results||[]).slice().sort((a,b)=>(a.n||0)-(b.n||0))){const n=+r?.n;if(!n||!acts[n-1]||seen.has(n))continue;seen.add(n);
   const said=this.body(r.advice||r.text);if(!said)continue;rows.push(`${rows.length+1}. «${this.label(acts[n-1])}» — ${this.okWord(r.ok)}. ${Ledger.clip(said,420)}`);}
  const plans=this.progress(iss);if(!rows.length&&!plans.length)return null;const head=Ledger.clip(String(intro||'').trim(),600);
  // 2.0 beta 21: the map of the period and the affairs the chronicle left out, one line each.
  const tail=[iss.frontDigest?'Карта за период: '+Ledger.clip(iss.frontDigest,500):'',iss.morale?.length&&typeof Mood!=='undefined'?'Боевой дух: '+iss.morale.map(m=>`${m.tag===G.player?'наши войска':Game.cn(m.tag)} — ${m.delta<0?'упал':'вырос'}, теперь ${Mood.armyWord(m.v)} (${Ledger.clip(m.why,160)})`).join('; ')+'.':'',...(iss.asides||[]).map(s=>'Также: '+s)].filter(Boolean);
  const body=rows.length?(head.length>=20?head+'\n\n':'Доклад по вашим приказам за период:\n')+rows.join('\n'):(head.length>=20?head:'Доклад за период: новых приказов не было.');
  const text=body+(plans.length?'\n\nИдёт по утверждённым планам:\n'+plans.map(s=>'— '+s).join('\n'):'')+(tail.length?'\n\n'+tail.join('\n'):'');
  return Game.post('adv','ADV',text,true,{report:{issue:iss.n}});}
};
