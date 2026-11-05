// 2.0 beta 23: разбор партии пользователя на beta 22 (Россия, 25 выпусков до
// 3 сентября 2023). Эрдоган на любое сообщение отвечал «дворец Долмабахче
// готов»; Санду говорила с Россией слишком тепло; «Черниговская область
// полностью зачищена» при 57% территории; приказ «удар Орешником» требовал
// от игрока самому писать «для деморализации ВСУ».
const assert=require('node:assert/strict');const {c,run}=require('./harness')();let passed=0;
const fresh=(tag='RUS')=>run(`Game.newGame("${tag}","normal");G.planFirst=false;Front.ensure();Front.terr()`);
async function test(name,fn){fresh();await fn();console.log('PASS',name);passed++;}
const J=s=>JSON.parse(run(`JSON.stringify(${s})`));
(async()=>{
const warn=console.warn;console.warn=()=>{};
await test('Отношение страны к игроку — в чате: Санду помнит Приднестровье; правило тона; запасной вариант для прочих стран',async()=>{
 const calls=[];c.AI={hasKey:()=>true,call:async(k,p)=>{calls.push(p);return {data:{replies:[{from:'MDA',text:'Господин Президент, российские войска в Приднестровье — вот главный вопрос между нами.'}]}};}};
 run(`Game.threadFor('MDA')`);await run(`Game.chat(Game.threadFor('MDA').id,'Не переживайте, армия России не пересечёт вашу границу.')`);
 const sys=calls[0].system;assert.match(sys,/Отношение к стране игрока \(Россия\): Недоверчивая и холодная[^]*Приднестров/);assert.match(sys,/ТОН И ОТНОШЕНИЕ/);assert.match(sys,/ОТВЕЧАЙ НА СКАЗАННОЕ/);
 assert.match(calls[0].prompt,/ПОСЛЕДНЕЕ СООБЩЕНИЕ ИГРОКА: «Не переживайте, армия России не пересечёт вашу границу\.»/);
 assert.match(J(`Stance.of('ARG','RUS')`),/по реальной позиции/);assert.match(J(`Stance.of('USA','UKR')`),/покровитель/);
 assert.equal(J(`Object.keys(STANCE).filter(t=>t!=='RUS'&&t!=='UKR').filter(t=>!STANCE[t].RUS||!STANCE[t].UKR).length`),0);
});
await test('Лидер не повторяет одно и то же: надоевшие обороты в промпте, повтор — вторая попытка',async()=>{
 const th=J(`Game.threadFor('TUR').id`);
 run(`(()=>{const t=G.threads[${JSON.stringify(th)}];const say=s=>t.msgs.push({from:'TUR',text:s,date:G.date});say('Господин Президент, дворец Долмабахче полностью готов принять делегации для фиксации прекращения огня.');say('Господин Президент, дворец Долмабахче открыт и полностью готов к проведению саммита.');say('Господин Президент, площадка дворца Долмабахче полностью готова к приёму делегаций.');})()`);
 const calls=[];c.AI={hasKey:()=>true,call:async(k,p)=>{calls.push(p);return {data:{replies:[{from:'TUR',text:calls.length===1?'Господин Президент, дворец Долмабахче полностью готов принять делегации.':'Упорство Киева понятно: Анкара может предложить обмен пленными как первый шаг, а не саммит.'}]}};}};
 await run(`Game.chat(${JSON.stringify(th)},'Зеленский упёрся, что нам с этим делать?')`);
 assert.equal(calls.length,2);assert.match(calls[0].prompt,/УЖЕ НАДОЕВШИЕ ОБОРОТЫ[^\n]*«дворец Долмабахче»/);assert.match(calls[1].prompt,/прошлый вариант ответа/);
 assert.match(J(`G.threads[${JSON.stringify(th)}].msgs.at(-1).text`),/обмен пленными/);
 assert.ok(J(`Game.likeness('Дворец Долмабахче полностью готов принять делегации.','Господин Президент, дворец Долмабахче полностью готов принять делегации!')`)>=0.6);
 assert.ok(J(`Game.likeness('Дворец Долмабахче готов.','Мы предлагаем обмен пленными под эгидой Красного Полумесяца.')`)<0.3);
});
await test('«Область полностью зачищена» при части территории у противника — смягчается; доля — в итогах для ИИ',async()=>{
 const out=J(`(()=>{const sh=Front.shares;Front.shares=id=>id==='UA-74'?[{tag:'RUS',p:.57},{tag:'UKR',p:.43}]:sh.call(Front,id);try{
  const iss={n:24,from:'2023-08-01',to:'2023-08-08',events:[{title:'Освобожден Нежин: Черниговская область полностью перешла под контроль России',text:'Черниговская область полностью перешла под контроль ВС РФ.'}],results:[{n:1,title:'Освобождение Нежина: Черниговская область полностью зачищена',text:'Вся территория Черниговской области полностью перешла под контроль российских войск.'}],terr:[{id:'UA-74',to:'RUS'}],acts:[],front:[]};
  const n=Narrator.regionClaims(iss);return {n,e:iss.events[0],r:iss.results[0],sheet:String(Narrator.sheet(iss)),ok:Narrator.fixRegions('Киевская область полностью под контролем Украины.')};}finally{Front.shares=sh;}})()`);
 assert.equal(out.n,4);assert.equal(out.e.title,'Освобожден Нежин: Черниговская область в основном перешла под контроль России');
 assert.equal(out.r.title,'Освобождение Нежина: Черниговская область в основном зачищена');assert.equal(out.r.text,'Большая часть территории Черниговской области перешла под контроль российских войск.');
 assert.match(out.sheet,/Черниговская область перешёл под контроль: Россия — у этой стороны около 57%/);assert.match(out.sheet,/ОБЛАСТИ ПОД ЧАСТИЧНЫМ КОНТРОЛЕМ[^\n]*Черниговская область — 57%/);
 assert.equal(out.ok,'Киевская область полностью под контролем Украины.');
});
await test('Боевой дух армий: ИИ сам считает последствия, дух влияет на продвижение, гаснет со временем, виден в итогах и докладе',async()=>{
 const sys=J(`Game.turnPrompt('w').sys`)+J(`Game.planStage('w')`);assert.match(sys,/ЗАМЫСЕЛ И ПОСЛЕДСТВИЯ/);assert.match(sys,/morale/);
 assert.match(J(`Game.storyPrompt('w',{},{from:G.date,to:G.date}).sys`),/ПОСЛЕДСТВИЯ: покажи не только прямой итог/);
 const m=J(`(()=>{const iss={n:2,from:'2022-03-01',to:'2022-03-08'};const a=Mood.armyApply([{tag:'UKR',delta:-30,why:'шок от удара «Орешником» по Киеву',n:1},{tag:'RUS',delta:4},{tag:'UKR',delta:-3,why:'повтор'}],iss);
  const t=Front.find('Чернигов'),before=Strategy.movement('UKR',Front.find('Донецк'),'2022-03-08').morale;return {a,iss,f:Mood.armyFactor('RUS','UKR','2022-03-08'),later:Mood.army('UKR','2022-05-03'),mv:Strategy.movement('RUS',t,'2022-03-08').morale,before};})()`);
 assert.equal(m.a.length,1);assert.equal(m.a[0].delta,-12);assert.equal(m.a[0].v,-12);assert.ok(m.f>1.05&&m.f<1.07,String(m.f));assert.ok(m.later>-4&&m.later<-2,String(m.later));
 assert.ok(m.mv>1.05);assert.ok(m.before<0.95);
 const sheet=String(J(`(()=>{const iss={n:2,from:'2022-03-01',to:'2022-03-08',acts:[],results:[],events:[],front:[],morale:[{tag:'UKR',delta:-12,v:-12,why:'шок от удара «Орешником» по Киеву'}]};return Narrator.sheet(iss);})()`));
 assert.match(sheet,/БОЕВОЙ ДУХ ЗА ПЕРИОД[^\n]*ВСУ — упал \(шок от удара «Орешником» по Киеву\), теперь сильно подорван/);
 const msg=J(`(()=>{Answers.report({n:2,from:'2022-03-01',to:'2022-03-08',acts:['Удар Орешником по Киеву'],results:[{n:1,ok:'успех',text:'Удар нанесён.',advice:'Удар нанесён по объектам в Киеве.'}],events:[],morale:[{tag:'UKR',delta:-12,v:-12,why:'шок от удара'}]},'');return G.threads.adv.msgs.at(-1).text;})()`);
 assert.match(msg,/Боевой дух: Украина — упал, теперь сильно подорван \(шок от удара\)/);
});
await test('Подсказка «Штаб понял так» под приказом убрана',async()=>{
 const ui=require('node:fs').readFileSync(`${__dirname}/../src/ui.js`,'utf8');assert.ok(!/'Штаб понял так'/.test(ui));assert.ok(!/this\.understood\(a\)/.test(ui));
});
console.warn=warn;console.log(`v2_beta23: ${passed}/5 passed`);process.exit(0);
})().catch(e=>{console.error(e);process.exit(1);});
