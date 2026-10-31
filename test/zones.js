const assert=require('assert'),{run}=require('./harness')();let passed=0;
function test(name,fn){run('Game.newGame("RUS","normal");Front.ensure();Front.terr()');fn();passed++;console.log('PASS',name);}
// Мариуполь в кольце: вокруг города всё под Россией, сам город — под Украиной.
const ring=`(()=>{const t=Front.find("Мариуполь"),c=Front.cellOf(t.lon,t.lat),ll=Front.cellLL(c),ru=G.front.tags.indexOf("RUS"),ua=G.front.tags.indexOf("UKR");for(let i=0;i<Front.own.length;i++){if(!Front.pass(i))continue;const d=Front.km(ll,Front.cellLL(i));if(d<6)Front.own[i]=ua;else if(d<40)Front.own[i]=ru;}Front.save();return t;})()`;

test('Тыл, линия фронта и окружение различаются',()=>{
 assert.equal(run('Zone.of({lon:60.6,lat:56.84},"RUS")'),'rear');
 assert.equal(run('Zone.of({lon:24.03,lat:49.84},"UKR")'),'rear');
 run(ring);assert.equal(run('Zone.of(Front.find("Мариуполь"),"UKR")'),'encircled');
});
test('В окружении ремонт не идёт и газета об этом говорит',()=>{
 const t=run(ring);
 run(`Infra.ensure();G.infra.objects.test_plant={id:"test_plant",side:"UKR",type:"industry",name:"Металлургический комбинат",city:"Мариуполь",lon:${t.lon},lat:${t.lat},capacity:.05,criticality:.5,repairDays:60,pvo:0,dmg:0,work:0,need:0,hits:0}`);
 const hit=run('Infra.hit(G.infra.objects.test_plant,.6,G.date,"RUS")');
 const line=run('Infra.line(G.infra.objects.test_plant,'+JSON.stringify(hit)+')');
 assert(/окружении/.test(line)&&!/Ремонтные службы приступают/.test(line),line);
 run('Infra.work("UKR",30)');assert.equal(run('G.infra.objects.test_plant.work'),0);
});
test('Расширение производства — в промышленных городах тыла, не в одной Москве',()=>{
 run('Game.apply({},"w","2022-03-03",[{k:"act",t:"Расширить производство военной техники"}])');
 const sites=run('G.worldProjects.map(s=>({place:s.place,zone:Zone.of(s,"RUS"),share:s.share}))');
 assert(sites.length>=2,JSON.stringify(sites));assert(sites.every(s=>s.place!=='Москва'&&s.zone==='rear'));
 assert(Math.abs(sites.reduce((n,s)=>n+s.share,0)-1)<1e-9);
});
test('Названный игроком город сохраняется',()=>{
 run('Game.apply({},"w","2022-03-03",[{k:"act",t:"Построить завод в Омске"}])');
 assert.deepEqual(run('G.worldProjects.map(s=>s.place)'),['Омск']);
});
test('Стройка в окружённом районе останавливается',()=>{
 run('Game.newGame("UKR","normal");Front.ensure();Front.terr()');const t=run(ring);
 run(`Game.apply({site_projects:[{n:1,name:"Цех",place:"Мариуполь",lon:${t.lon},lat:${t.lat}}]},"w","2022-03-03",[{k:"act",t:"Восстановить инфраструктуру Мариуполя"}])`);
 run(ring);run('Game.apply({},"w","2022-03-10",[])');
 const s=run('G.worldProjects.find(s=>s.place==="Мариуполь")');
 assert(s,'площадка не создана');assert.equal(s.state,'blocked');assert.equal(s.work,0);
});
console.log(passed+' zone checks passed');
