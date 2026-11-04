const fs=require('fs'),vm=require('vm'),assert=require('assert');
const ctx=vm.createContext({console,Date,Math,Set,Map,Uint8Array,Uint16Array,Int16Array,Int32Array,Float32Array,Float64Array});ctx.window=ctx;
for(const f of ['geo','data','front_data','terrain_data','military','frontage','surface','combat','front','operations','enemyai','maneuvers','wareconomy','mood','economy','strategy','intelligence','orders','intent','reports','turnflow','game'])vm.runInContext(fs.readFileSync(`${__dirname}/../src/${f}.js`,'utf8'),ctx);
const run=s=>vm.runInContext(s,ctx);run('Game.init()');let passed=0;
const fresh=()=>run('Game.newGame("RUS","normal");Front.ensure();Front.terr()');
function test(name,f){fresh();f();console.log('PASS',name);passed++;}
function advance(days,extra={}){ctx.days=days;ctx.op={place:'Мелитополь',by:'RUS',from:'Крым',...extra};run('Strategy.prepare([{k:"act",t:"Наступать на Мелитополь"}],G.date)');return run(`(()=>{const r=Front.applyTurn({front:[op]},D.add(G.date,days),[]);return {changed:G.front.rec.length,state:r.caps[0]?.state,rejected:r.rejected}})()`);}

test('Один, семь и четырнадцать дней дают различное продвижение к одной цели',()=>{
  const one=advance(1);fresh();const week=advance(7);fresh();const two=advance(14);
  assert(one.changed>0&&week.changed>one.changed&&two.changed>week.changed);
  assert.notEqual(one.state,'captured');assert.equal(two.state,'captured');
  console.log('  cells:',one.changed,week.changed,two.changed);
});
test('Датированная операция использует время от начала этапа, а не обрезок последней недели',()=>{
  const dated=advance(14,{date:'2022-03-09'});fresh();const week=advance(7);
  assert(dated.changed>week.changed);assert.equal(dated.state,'captured');
});
test('Короткий период даёт частичное продвижение, а не отказ всей операции',()=>{
  const r=advance(1);assert(r.changed>0);assert.equal(r.rejected.length,0);assert.notEqual(r.state,'captured');
  assert(run('Front.brief().includes("продвижение к Мелитополь")'));
});
test('Стрелка частичного продвижения заканчивается на фактически занятой клетке',()=>{
  advance(1);assert(run(`G.front.arrows.length>0&&G.front.arrows.every(a=>{
    const c=Front.cellOf(...a.b),t=Combat.anchor(Front.find('Мелитополь'));
    return c!==t&&Front.side(a.by).has(G.front.tags[Front.own[c]])&&a.pts.every(p=>Front.side(a.by).has(G.front.tags[Front.own[Front.cellOf(...p)]]));
  })`));
});
test('Буча доступна отдельной операции; Ирпень сохраняет свой центр',()=>{
  assert(run(`(()=>{const ir=Combat.anchor(Front.find('Ирпень')),old=Front.own[ir],r=Front.capture(Front.find('Буча'),'RUS',null,{from:'Беларусь'});return r?.state.status==='captured'&&Front.own[ir]===old})()`));
});
test('Все занятые клетки на извилистом южном маршруте связаны со снабжением',()=>{
  advance(14);assert(run(`(()=>{const sp=Combat.supply(Front.side('RUS'),'RUS');return G.front.rec.every(i=>sp[i]===1)})()`));
});
test('Внезапность ослабевает, и у одного дня нет бесплатного недельного минимума',()=>{
  const opening=run('Front.advanceKm("RUS",7)'),daily=run('Front.advanceKm("RUS",1)');
  run('G.date="2022-07-01"');const late=run('Front.advanceKm("RUS",7)');
  // 2.0 beta 18: on normal the player's side keeps 6 km a day, the enemy 3.5.
  assert(opening>late*2.5);assert(daily<opening/2);assert.equal(late,42);assert(run('Front.advanceKm("UKR",7)')<42);
});
test('Поздний прорыв и контрнаступление дают короткий, а не постоянный импульс',()=>{
  run('G.date="2022-09-08"');
  const routine=run('Front.advanceKm("UKR",14,{operation:"routine"})');
  const breakthrough=run('Front.advanceKm("UKR",14,{operation:"breakthrough"})');
  const counter=run('Front.advanceKm("UKR",14,{operation:"counteroffensive"})');
  assert(breakthrough>routine*1.5&&breakthrough<routine*2);
  assert(counter>breakthrough&&counter<routine*3);
});
test('Переход в апрель не замедляет задним числом мартовские дни',()=>{
  run('G.date="2022-04-01"');const combined=run('Front.advanceKm("RUS",14)');
  let daily=0;for(let i=0;i<14;i++){ctx.offset=i;daily+=run('G.date=D.add("2022-03-19",offset);Front.advanceKm("RUS",1)');}
  assert(Math.abs(combined-daily)<1e-8);
});
test('Сложный режим не отменяет исходную фазу войны скрытым множителем',()=>{
  const normal=advance(7);run('Game.newGame("RUS","hard");Front.ensure()');const hard=advance(7);
  // Темп развития программ чуть зависит от сложности (благосклонность мира),
  // но фаза, осады и геометрия фронта множителей не имеют: расхождение — клетки.
  assert(Math.abs(hard.changed-normal.changed)<=2);assert.equal(hard.state,normal.state);
});
test('Повторение цели и смена союзного исполнителя не обнуляют израсходованное время',()=>{
  const r=run(`(()=>{
    const initial=Combat.supply(Front.side('RUS'),'RUS'),sources=[];
    for(let i=0;i<initial.length;i++)if(initial[i])sources.push(Front.cellLL(i));
    const plan=Array.from({length:8},(_,i)=>({place:'Мелитополь',by:i%2?'DPR':'RUS',from:'Крым'}));
    Front.applyTurn({front:plan},D.add(G.date,1),[]);
    let farthest=0;
    for(const i of G.front.rec){const p=Front.cellLL(i);let nearest=Infinity;for(const s of sources)nearest=Math.min(nearest,Front.km(p,s));farthest=Math.max(farthest,nearest);}
    return {farthest,status:Combat.state(Front.find('Мелитополь'),'RUS',{}).status};
  })()`);
  assert(r.farthest<40);assert.notEqual(r.status,'captured');
});
test('Пробный прогон и применение дают одинаковый результат без утечки временного бюджета',()=>{
  assert(run(`(()=>{const d={front:[{place:'Мелитополь',by:'RUS',from:'Крым'}]},before=G.front.c,p=TurnFlow.preview(d,'2022-03-10');if(G.front.c!==before||Front._movement)return false;const r=Front.applyTurn(d,'2022-03-10',[]);return JSON.stringify(p.caps)===JSON.stringify(r.caps)&&!Front._movement&&!Front._stepDays})()`));
});
console.log(passed+' advance tests passed');
