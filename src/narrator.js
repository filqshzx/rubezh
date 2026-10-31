// Рассказчик: второй проход хода. ИИ мира уже принял решения, код их
// зафиксировал; рассказчик переписывает заголовок и заметки только по этим
// фактам. Сначала — детерминированная чистка (ремонт в окружении, точные
// цифры о противнике), затем — по желанию — литературная правка ИИ.
const Narrator={
 // Заметка, обещающая восстановление в отрезанном или занятом районе.
 repairClaim:/восстанов|ремонт|отстро|возобнов\S*\s+(?:работ|производств)|запущен|введ\S*\s+в\s+строй/i,
 enemyNumber:/(поддержк|рейтинг|одобрен|доверие|боеспособн|снабжен|укомплектован|потер)[^.!?]{0,80}?\s(?:на|до|в|около|примерно)?\s*\d+[.,]?\d*\s*(?:%|процент\S*)/i,
 sanitize(iss){
  if(!iss||!Array.isArray(iss.events))return 0;let fixed=0;const me=G.player,en=new Set(Game.enemies(me));
  for(const e of iss.events){
   if(!e.world)continue;const all=(e.title||'')+'. '+(e.text||'');
   if(typeof Zone!=='undefined'&&this.repairClaim.test(all)){
    const t=TurnFlow.targets(all).map(t=>({t,z:Zone.of(t,Operations.owner(t)||me)})).find(x=>x.z==='encircled');
    if(t){e.reportedTitle=e.reportedTitle||e.title;e.title=t.t.name+': район в окружении';e.text=Zone.repairText('encircled',true)+' '+this.keep(e.text,s=>!this.repairClaim.test(s));fixed++;}
   }
   // Точные проценты о противнике — только словами разведки.
   if((e.tags||[]).some(t=>en.has(t))){const before=e.text;e.text=this.split(e.text).map(s=>this.enemyNumber.test(s)?s.replace(/\s(?:на|до|в|около|примерно)?\s*\d+[.,]?\d*\s*(?:%|процент\S*)/gi,'').replace(/\s+([,.])/g,'$1')+(/по\s+данным|по\s+оценк/i.test(s)?'':' (оценка разведки)'):s).join(' ');if(e.text!==before)fixed++;}
  }
  return fixed;
 },
 split(s){return String(s||'').split(/(?<=[.!?])\s+/).filter(Boolean);},
 keep(s,fn){return this.split(s).filter(fn).join(' ');},
 // Зафиксированные факты хода — единственный материал для рассказчика.
 facts(iss){
  const me=G.player,rows=[];
  for(const f of iss.front||[])rows.push(`фронт: ${Game.cn(f.by)} — ${({captured:'занят',encircled:'окружён',assault:'бои на подступах',advancing:'продвижение у'})[f.state]||'бои у'} ${f.n}`);
  for(const t of iss.terr||[])rows.push(`граница: ${Game.regById[t.id]?.n||t.id} → ${Game.cn(t.to)}`);
  for(const r of iss.results||[])if(r.text)rows.push(`приказ ${r.n} (${r.ok||'—'}): ${String(r.text).slice(0,220)}`);
  for(const s of (iss.strikes||[]).slice(0,8))if(s&&s.name&&!s.error)rows.push(`удар: ${Game.cn(s.by)} по объекту «${s.name}»${s.place&&s.place!==s.name?' ('+s.place+')':''}`);
  for(const s of iss.stats||[])if(PUBLIC_FIELDS.includes(s.f)&&s.from!=null)rows.push(`статистика ${Game.cn(s.tag)}: ${s.f==='cur'?'курс':FIELDS[s.f][0]} ${s.from} → ${s.to}`);
  for(const e of iss.events||[])if(!e.world)rows.push(`подтверждено: ${e.title}`);
  return rows.slice(0,60);
 },
 async write(iss,progress){
  const fixed=this.sanitize(iss);
  const drafts=(iss.events||[]).map((e,i)=>({e,i})).filter(x=>x.e.world);
  if(!drafts.length||typeof AI==='undefined'||!AI.hasKey()||window.AI_MOCK)return {fixed,rewritten:0};
  if(progress)progress('Редакция сверяет заметки с итогами хода…');
  const prompt=`Ты — выпускающий редактор газеты «Мировой вестник» (${D.ru(iss.from)} — ${D.ru(iss.to)}). Игрок — руководитель: ${Game.cn(G.player)}.
ФАКТЫ ХОДА (зафиксированы игрой, только они — правда):
${this.facts(iss).join('\n')||'— существенных изменений нет'}
ЧЕРНОВИКИ ЗАМЕТОК:
${drafts.map((x,k)=>`${k+1}. ${x.e.title} — ${x.e.text}`).join('\n')}
Перепиши черновики как короткие газетные заметки (2–4 предложения). Правила:
- не добавляй взятых городов, окружений и ударов, которых нет в фактах; если черновик им противоречит — исправь по фактам;
- о противнике игрока — без точных цифр (поддержка, потери, снабжение): только «по оценкам», «по данным разведки»;
- точные числа допустимы только для публичной статистики из фактов;
- в окружённом районе не бывает ремонта и строительства;
- тон — сдержанный, как у агентства новостей.
Ответ — JSON: {"headline":"...","events":[{"n":1,"title":"...","text":"..."}]}`;
  try{
   const {data}=await AI.call('lite',{system:'Отвечай только JSON без пояснений.',prompt,temp:.5,max:4096,think:'low',timeout:60000,json:true});
   let n=0;const known=new Set([...(iss.front||[]).map(f=>Front.norm(f.n))]);
   for(const r of (data&&data.events)||[]){const x=drafts[+r.n-1];if(!x||!r.title||!r.text)continue;
    const text=String(r.text),title=String(r.title);
    // Новый территориальный успех, которого нет в фактах, — отказ.
    if(TurnFlow.claim(title+'. '+text)&&TurnFlow.targets(title+'. '+text).some(t=>!known.has(Front.norm(t.name))&&!TurnFlow.claim(x.e.title+'. '+x.e.text)))continue;
    x.e.draftTitle=x.e.draftTitle||x.e.title;x.e.title=title.slice(0,160);x.e.text=text.slice(0,900);x.e.narrated=true;n++;}
   if(data&&data.headline&&String(data.headline).length<160)iss.head=String(data.headline);
   this.sanitize(iss);return {fixed,rewritten:n};
  }catch(e){console.warn('Narrator.write',e);return {fixed,rewritten:0};}
 }
};
