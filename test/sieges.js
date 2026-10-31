const assert=require('assert'),{run,c}=require('./harness')();let passed=0;
function test(name,fn){run('Game.newGame("RUS","normal");Front.ensure();Front.terr()');fn();passed++;console.log('PASS',name);}
const order=(t)=>run('Strategy.prepare([{k:"act",t:'+JSON.stringify(t)+'}],G.date)');
// applyTurn restores G.date after a preview-safe run, so the test advances the
// calendar itself, the way Game.apply does between turns.
const assault=(place,from,days)=>{
 const issue=run('Front.applyTurn({front:[{place:'+JSON.stringify(place)+',by:"RUS",from:'+JSON.stringify(from)+'}]},D.add(G.date,'+days+'),[])');
 run('G.date=D.add(G.date,'+days+')');
 return issue;
};


test('Киев не берётся за одну неделю штурма',()=>{
 order('Наступать на Киев');
 const issue=assault('Киев','Беларусь',7);
 assert.equal(run('Operations.owner(Front.find("Киев"))'),'UKR');
 assert(issue.caps.some(f=>f.n==='Киев'&&f.state==='assault'),'в сводке должен быть штурм');
 assert(!issue.caps.some(f=>f.n==='Киев'&&f.state==='captured'));
});

test('Штурм продолжается и город падает после долгого натиска',()=>{
 order('Наступать на Киев');
 let captured=false;
 for(let i=0;i<12;i++){
  const issue=assault('Киев','Беларусь',7);
  if(issue.caps.some(f=>f.n==='Киев'&&f.state==='captured')||run('Operations.owner(Front.find("Киев"))')==='RUS'){captured=true;break;}
 }
 assert(captured,'за 12 недель штурма Киев должен падать');
});

test('Малый город берётся одним импульсом',()=>{
 order('Наступать на Попасную');
 const issue=assault('Попасная','Луганск',7);
 assert.equal(run('Operations.owner(Front.find("Попасная"))'),'RUS');
 assert(issue.caps.some(f=>f.n==='Попасная'&&f.state==='captured'));
});

test('Требование гарнизона растёт с населением',()=>{
 const need=name=>run('Combat.siegeNeed(Front.find('+JSON.stringify(name)+'),"RUS")');
 assert(need('Киев')>need('Мариуполь'));
 assert(need('Мариуполь')>need('Попасная'));
});

test('Ход штурма сохраняется между ходами и не обнуляется',()=>{
 order('Наступать на Киев');
 assault('Киев','Беларусь',7);
 const first=run('Combat.siegeInfo(Front.find("Киев"))');
 assault('Киев','Беларусь',7);
 const second=run('Combat.siegeInfo(Front.find("Киев"))');
 assert(second.progress>first.progress);
 assert.equal(second.need,first.need,'требование фиксируется в начале штурма');
 assert(second.days>first.days);
});

test('Окружение ускоряет падение гарнизона',()=>{
 const plain=run('Combat.siegePower("RUS",Front.find("Мариуполь"),{type:"capture"})');
 run('Front.capture(Front.find("Мариуполь"),"RUS",null,{type:"encircle",from:"Новоазовск"})');
 const ring=run('Combat.siegePower("RUS",Front.find("Мариуполь"),{type:"capture"})');
 assert(ring>plain*1.5,'окружённый гарнизон должен сдаваться быстрее');
});

test('Штурм сильнее широкого продвижения, широкое — сильнее охвата района',()=>{
 const power=type=>run('Combat.siegePower("RUS",Front.find("Харьков"),{type:'+JSON.stringify(type)+'})');
 assert(power('capture')>power('broad'));
 assert(power('broad')>power('area'));
});

test('Газета пишет о боях на подступах, а не о взятии',()=>{
 order('Наступать на Киев');
 assault('Киев','Беларусь',14);
 const text=run('WarReport.describe(Front.find("Киев"),"RUS","assault")');
 assert(/подступах|удержива/i.test(text));
 assert(!/установили контроль/i.test(text));
 assert(/штурм идёт/i.test(text),'должно быть указано, что штурм продолжается');
});

test('Промпт сообщает о текущих осадах',()=>{
 order('Наступать на Киев');
 assault('Киев','Беларусь',7);
 const prompt=run('Game.turnPrompt("w",D.add(G.date,7))');
 assert(prompt.p.includes('ГАРНИЗОНЫ'));
 assert(prompt.p.includes('Сейчас идут штурмы'));
 assert(prompt.p.includes('Киев'));
});

test('Модель не может объявить взятым осаждённый город',()=>{
 order('Наступать на Киев');
 assault('Киев','Беларусь',7);
 const from=run('G.date'),to=run('D.add(G.date,7)');
 c.claim={from,to,head:'Киев взят',front:[{n:'Киев',by:'RUS',state:'captured'}],
  events:[{date:to,title:'Киев взят',text:'Установлен контроль над Киевом.',tags:['RUS'],imp:3}],stats:[],results:[]};
 run('TurnFlow.verify(claim)');
 assert(!c.claim.events.some(e=>/Киев взят/.test(e.title)),'ложный захват должен быть исправлен');
});

test('Старые сейвы не получают задним числом осады',()=>{
 run('G.front.siege={};G.front.caps=[];G.front.cityHistory=[]');
 assert.equal(run('Object.keys(G.front.siege).length'),0);
 assert.equal(run('Front.siegeText()'),'');
});

console.log(passed+' siege checks passed');
