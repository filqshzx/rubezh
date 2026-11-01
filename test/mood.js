const assert=require('assert'),{run}=require('./harness')();let passed=0;
function test(name,fn){run('Game.newGame("RUS","normal");Front.ensure();Front.terr()');fn();passed++;console.log('PASS',name);}

test('Оценка обстановки описывается словами, без чисел',()=>{
 run('G.C.RUS.s.ap=52;G.C.RUS.s.st=44');
 const t=run('Mood.text("RUS")');
 assert(/поддержка власти/.test(t));
 assert(/обстановка в стране/.test(t));
 assert(!/\d/.test(t),'в тексте не должно быть цифр: '+t);
});

test('Публичная сводка не показывает поддержку и стабильность',()=>{
 const fields=run('PUBLIC_FIELDS');
 assert(fields.includes('gdp')&&fields.includes('inf'));
 assert(!fields.includes('ap')&&!fields.includes('st'),'скрытые показатели не должны быть публичными');
});

test('Падение поддержки даёт одну новость о недовольстве',()=>{
 run('G.C.RUS.s.ap=62');
 run('Mood.news(G.date,G.date)');
 run('G.C.RUS.s.ap=42');
 const events=run('Mood.news(G.date,G.date)');
 assert.equal(events.length,1,JSON.stringify(events));
 assert(/недовольство|протест/i.test(events[0].title+events[0].text));
 assert(!/\d/.test(events[0].text),'в новости не должно быть цифр');
});

test('Без изменения оценки новостей нет',()=>{
 run('G.C.RUS.s.ap=62');
 run('Mood.news(G.date,G.date)');
 assert.equal(run('Mood.news(G.date,G.date)').length,0);
});

test('Улучшение обстановки тоже отмечается',()=>{
 run('G.C.RUS.s.st=38');
 run('Mood.news(G.date,G.date)');
 run('G.C.RUS.s.st=62');
 const events=run('Mood.news(G.date,G.date)');
 assert(events.length>=1);
 assert(/стабилиз|довери/i.test(events[0].title+events[0].text));
});

test('Промпт получает настроения словами и запрет на проценты',()=>{
 const brief=run('Mood.brief()');
 assert(brief.includes('НАСТРОЕНИЯ В СТРАНЕ'));
 assert(brief.includes('Не называй проценты'));
 assert(!/\d+%/.test(brief));
});

test('Старый сейв без состояния настроений открывается',()=>{
 run('delete G.mood');
 assert.doesNotThrow(()=>run('Mood.ensure()'));
 assert.doesNotThrow(()=>run('Mood.news(G.date,G.date)'));
});

test('Модель предлагает оценку, движок держит коридор и пишет поправку',()=>{
 run('Game.newGame("RUS","normal");G.planFirst=false;Front.ensure();Front.terr()');
 run('Game.apply({front:[],events:[]},"w",D.add(G.date,7),[])');const ref=run('G.C.RUS.s.ap');
 run('Game.newGame("RUS","normal");G.planFirst=false;Front.ensure();Front.terr()');
 const iss=run('Game.apply({stats:[{tag:"RUS",ap:99,st:99}],front:[],events:[]},"w",D.add(G.date,7),[])');
 const ap=run('G.C.RUS.s.ap');
 assert(ap<=ref+1.01,'предложение модели ограничено коридором: '+ap+' при расчёте '+ref);
 assert(ap<99);
 assert(iss.journal.some(j=>j.kind==='stat'),'урезанное предложение записано в журнал');
});

test('Оценка движется от войны, а не от текста',()=>{
 run('Game.newGame("RUS","normal");G.planFirst=false;Front.ensure();Front.terr()');
 const before=run('G.C.RUS.s.ap');
 run('Game.apply({stats:[],front:[],events:[]},"w",D.add(G.date,7),[])');
 const after=run('G.C.RUS.s.ap');
 assert(after<before,'военная нагрузка должна снижать поддержку');
 assert(before-after<6,'за неделю оценка не может рухнуть');
});

console.log(passed+' mood checks passed');
