// 2.0 beta 19: морская блокада. В партии на beta 18 приказ «вывод флота
// в Чёрное море для блокады Одессы» ушёл в сухопутную оборону и кончился
// фразой «корабли продолжают выполнять задачи»: порты работали, экономика
// Украины не заметила. Теперь блокаду ведёт игра: морские порты стороны
// почти не работают, внешняя торговля и бюджет проседают, пока блокаду
// не снимут приказом или не кончится война.
const Blockade={
 // Sea ports close; the Danube ports (Измаил, Рени) stay open, as in 2022.
 RIVER:/измаил|рени/i,
 FACTOR:.15,
 order(text){const s=String(text||'');return !this.cancel(s)&&/блокад|блокир|(?:перекрыть|закрыть)\s+(?:\S+\s+)?(?:порт|морск|судоход)/i.test(s)&&/флот|корабл|порт|мор[еяюс]|морск|одесс|побереж|черномор|акватор|судоход|гаван/i.test(s);},
 cancel(text){return /(?:снять|прекратить|отменить|завершить|остановить|свернуть|прекращение|снятие|отмена|отменяю|снимаю)\s+(?:\S+\s+){0,2}блокад|разблокир/i.test(String(text||''));},
 ensure(){if(!G)return [];G.blockades=G.blockades||[];return G.blockades;},
 active(target){return this.ensure().find(b=>!b.end&&(!target||b.target===target))||null;},
 // Infra.output: a sea port of a blockaded side works at a fraction.
 factor(o){if(!o||o.type!=='port'||this.RIVER.test(String(o.city||o.name||'')))return 1;return this.active(o.side)?this.FACTOR:1;},
 ports(){return 'Одесса, Черноморск, Южный и Николаев';},
 // Orders of the period. Engine results are pushed before the model's, so the
 // model cannot turn a blockade into «корабли продолжают задачи».
 orders(acts,iss,from,to){this.ensure();const me=G.player;
  (acts||[]).forEach((a,i)=>{if(!a||a.k==='ev')return;const t=String(a.t||'');const n=i+1;if(iss.results.some(r=>r.n===n))return;
   if(typeof Intent!=='undefined'){const c=Intent.contract(a);if(c?c.mode!=='execute'||!Intent.ready(c):Intent.mode(t)!=='execute')return;}
   if(this.cancel(t)){const b=this.ensure().find(x=>!x.end&&x.by===me);if(!b)return;this.finish(b,iss,from,'по приказу');
    iss.results.push({n,ok:'успех',text:'Корабли сняли блокаду: торговые суда снова могут заходить в порты Одессы, Черноморска, Южного и Николаева.',kind:'blockade'});return;}
   if(!this.order(t))return;
   const en=Game.enemies(me);
   if(me!=='RUS'){iss.results.push({n,ok:'провал',text:'Блокаду портов противника вести некому: у страны нет флота, способного перекрыть его морские пути.',kind:'blockade'});return;}
   if(!en.includes('UKR')){iss.results.push({n,ok:'провал',text:'Блокада украинских портов возможна только во время войны с Украиной.',kind:'blockade'});return;}
   const live=this.active('UKR');
   if(live){iss.results.push({n,ok:'успех',text:'Блокада портов продолжается: корабли держат морские подходы к Одессе, Черноморску, Южному и Николаеву.',kind:'blockade'});return;}
   const b={id:'blockade_'+(G.blockades.length+1),by:me,target:'UKR',start:from,order:t.slice(0,300),n,issue:iss.n};G.blockades.push(b);
   iss.results.push({n,ok:'успех',text:'Черноморский флот перекрыл морские подходы к Одессе, Черноморску, Южному и Николаеву: торговые суда в порты не заходят, вывоз зерна и металла морем остановлен. Блокада продлится до отдельного приказа.',kind:'blockade'});
   iss.events.push({date:from,title:'Флот блокировал порты Одессы',text:'Корабли Черноморского флота перекрыли морские подходы к Одессе, Черноморску и Южному. Торговые суда встали на якорь у Босфора, экспорт украинского зерна морем остановлен, грузы идут только через дунайские порты и по суше.',tags:[me,'UKR'],imp:3,blockade:b.id,details:'Морские порты Украины работают в малую долю обычного; дунайские порты Измаил и Рени открыты.'});
  });},
 // War end lifts it.
 tick(iss,from,to){for(const b of this.ensure().filter(x=>!x.end)){if(!Game.atWar(b.by,b.target)||!G.C[b.by]||!G.C[b.target])this.finish(b,iss,to,'с окончанием войны');}},
 finish(b,iss,date,why){b.end=date;b.why=why;iss.events.push({date,title:'Блокада портов Украины снята',text:`Блокада морских портов Украины снята ${why}. Первые торговые суда направились к Одессе и Черноморску.`,tags:[b.by,b.target],imp:2,blockade:b.id});},
 // Economy.apply: the blockaded side loses its sea trade.
 policies(from,to,out){const days=Math.max(1,D.diff(from,to));for(const b of this.ensure()){if(b.start>to||b.end&&b.end<=from)continue;
   const s=b.start>from?b.start:from,e=b.end&&b.end<to?b.end:to,share=Math.max(0,D.diff(s,e))/days;if(share<=0)continue;
   out[b.target]=out[b.target]||{};out[b.target].blockade={kind:'blockade',amount:+share.toFixed(2),date:from,assumption:'Морские порты заблокированы флотом противника.'};}
  return out;},
 brief(){const b=this.active();if(!b)return '';return `МОРСКАЯ БЛОКАДА (её ведёт игра): ${Game.cn(b.by)} с ${D.ru(b.start)} блокирует морские порты ${Game.cn(b.target)} (${this.ports()}); дунайские порты открыты. Не описывай работу этих портов и морской вывоз зерна, пока блокада не снята.`;},
 prompt(){return '\nМОРСКАЯ БЛОКАДА: приказ блокировать порты флотом исполняет игра (итог приказа и новость пишет она) — не размечай такой приказ как ground, не двигай к портам фронт.'+(this.active()?'\n'+this.brief():'')+'\n';}
};
