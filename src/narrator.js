// Рассказчик: второй проход хода. ИИ мира уже принял решения, код их
// зафиксировал; рассказчик переписывает заголовок и заметки только по этим
// фактам. Только детерминированная чистка (ремонт в окружении, точные
// цифры о противнике) — без переписывания ИИ.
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
 // Литературная правка ИИ («тон агентства новостей») убрана: она стирала
 // конкретику — имена, суммы, цитаты. Правила фактов теперь в основном промпте,
 // а здесь остаётся только детерминированная чистка. Экономит один запрос за ход.
 async write(iss){
  return {fixed:this.sanitize(iss),rewritten:0};
 }
};
