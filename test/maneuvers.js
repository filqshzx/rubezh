const assert=require('assert'),fs=require('fs'),path=require('path'),{c,run}=require('./harness')();let passed=0;
const fresh=()=>run('Game.newGame("RUS","normal");Front.ensure();Front.terr()');
async function test(name,fn){fresh();await fn();console.log('PASS',name);passed++;}
const saved=JSON.parse(fs.readFileSync(path.join(__dirname,'../saves/rubezh_RUS_2022-05-21_original.json'),'utf8'));
function load(){c.saved=saved;run('Store.importText(JSON.stringify(saved))');}
(async()=>{
await test('Клещи у удерживаемого Угледара не засчитываются за сам город',()=>{
 load();const issue=run('Game.apply({front:[{place:"Угледар",by:"RUS"}],results:[{n:1,ok:"успех",text:"Угледар взят"}]},"w",D.add(G.date,7),[{k:"act",t:"Сомкнуть клещи возле Угледара"}])');
 console.log('  maneuver:',JSON.stringify(issue.maneuvers));assert(!/Угледар:.*установили контроль/.test(issue.results[0].text));assert(issue.results[0].text.includes('Клещи')||issue.results[0].text.includes('котла'));if(!issue.maneuvers[0]?.complete)assert.notEqual(issue.results[0].ok,'успех');
 assert(issue.frontPlan.some(o=>Number.isInteger(o.engineCell)));assert(issue.frontPlan.filter(o=>o.engineCell!==undefined).every(o=>o.place!=='Угледар'));
});
await test('Повторное смыкание без изменения топологии не получает успех',()=>{
 const r={n:1,text:'Город взят',ok:'успех'},issue={acts:['Сомкнуть клещи у Угледара'],maneuvers:[{kind:'pincer',anchor:'Угледар',by:'RUS',complete:false,pocketCells:20,remainingPocket:20,isolated:0,cutLeft:4,newlyControlled:10,changedThisTurn:0}]};c.r=r;c.issue=issue;run('WarReport.result(r,issue)');assert.equal(r.ok,'провал');assert(r.text.includes('ещё не сомкнуты'));
});
await test('Шейка выявляется по разрыву связи с тылом, не по владельцу якоря',()=>{
 load();const m=run('Maneuvers.prepare("Сомкнуть клещи",Front.find("Угледар"),"RUS")');console.log('  neck:',JSON.stringify({cut:m.cut.length,pocket:m.pocket.length,ends:m.ends}));
 if(m.pocket.length){assert(m.cut.length>0&&m.ends.length===2);assert(!run('Maneuvers.status(G.front.maneuvers[0]).complete'));
  run('for(const i of G.front.maneuvers[0].cut)Front.own[i]=Front.ti("RUS");Combat.invalidate()');assert(run('Maneuvers.status(G.front.maneuvers[0]).complete'));
 }else throw Error('В предоставленной геометрии не найдена шейка');
});
await test('Пробный прогон манёвра совпадает с применением и не меняет сохранение',()=>{
 load();run('G.drafts=[{k:"act",t:"Сомкнуть клещи возле Угледара"}]');const before=run('JSON.stringify(G)');
 const preview=run('TurnFlow.preview({front:[]},D.add(G.date,7))');assert.equal(run('JSON.stringify(G)'),before);
 const issue=run('Game.apply({front:[]},"w",D.add(G.date,7),G.drafts.slice())');const core=c=>({n:c.n,by:c.by,date:c.date,type:c.type,state:c.state||null});assert.equal(JSON.stringify(issue.front.map(core)),JSON.stringify(preview.caps.map(core)));assert.equal(issue.front[0].changed,preview.caps[0].changed);assert.equal(JSON.stringify(issue.front[0].diagnostics),JSON.stringify(preview.caps[0].diagnostics));
});
await test('Старый ложный результат смыкания исправляется без перекраски прошлого',()=>{
 run('G.issues.push({n:2,from:START_DATE,to:"2022-03-03",acts:["Сомкнуть клещи у Угледара"],results:[{n:1,ok:"успех",text:"Угледар: российские войска установили контроль над населённым пунктом."}],events:[],stats:[]})');const control=run('G.front.c');run('TurnFlow.reconcile()');assert.equal(run('G.front.c'),control);assert(run('G.issues.at(-1).results[0].maneuverRepaired'));assert.notEqual(run('G.issues.at(-1).results[0].ok'),'успех');
});
 await test('Действующая кампания движется без новых пинков и без front от ИИ',async()=>{
  load();run('Strategy.prepare([{k:"act",t:"Наступать по всей линии фронта"}],G.date)');const before=run('G.front.c');c.AI={call:async()=>({model:'mock',data:{front:[],events:[]}})};
 const issue=await run('Game.runTurn("m")');const moved=issue.front.reduce((n,f)=>n+(f.changed||0),0);console.log('  quiet AI month:',JSON.stringify({moved,ops:issue.frontPlan.length,rejected:issue.frontRejected.length}));
 assert.notEqual(run('G.front.c'),before);assert(moved>80);assert(issue.frontPlan.some(o=>o.plannedBy==='campaign_continuation'||o.plannedBy==='maneuver_geometry'));assert(issue.casualties.some(c=>c.personnel>0));
 // Манёвр завершается только по явному приказу на клещи/коридор: широкое
 // наступление само клещи не изобретает, поэтому maneuverVerified здесь нет.
});
await test('Нормальная сложность даёт поздний темп выше сложной, обеим сторонам',()=>{
 run('G.date="2022-11-01"');for(const tag of ['RUS','UKR']){c.tag=tag;const normal=run('Front.advanceKm(tag,7)');run('G.diff="hard"');const hard=run('Front.advanceKm(tag,7)');run('G.diff="normal"');assert(normal>hard);assert(normal>=24.5);}
});
await test('Приказ прекратить наступление останавливает внутренние импульсы сразу',async()=>{
 load();run('G.drafts=[{k:"act",t:"Прекратить наступление, остановить все операции"}]');c.AI={call:async(k,p)=>({model:'mock',data:p.system.includes('интерпретатор')?{orders:[{n:1,mode:'execute',kind:'ground',goal:'Остановить все операции',conditions:[],operation:'cancel',groundType:'defend',targets:[],regions:[],whole_front:true}]}:{front:[]}})};
 const issue=await run('Game.runTurn("m")');assert(!issue.frontPlan.some(o=>o.by==='RUS'));assert.equal(issue.front.filter(c=>c.by==='RUS').length,0);
});
await test('Россия под управлением ИИ использует те же импульсы против игрока Украины',async()=>{
 run('Game.newGame("UKR","normal");Front.ensure();Front.terr()');c.AI={call:async()=>({model:'mock',data:{front:[]}})};
 const issue=await run('Game.runTurn("w")');assert(issue.frontPlan.some(o=>o.by==='RUS'&&(o.plannedBy==='campaign_continuation'||o.plannedBy==='enemy_staff')));assert(!issue.frontPlan.some(o=>o.by==='UKR'));assert(run('G.front.rec.length')>0);
});
await test('Газета не объявляет повторное взятие города по прежнему контролю',()=>{
 load();const issue=run('Game.apply({front:[],headline:"Угледар взят",events:[{title:"Взятие Угледара",text:"Угледар успешно взят",tags:["RUS"]}]},"w",D.add(G.date,7),[])');
 assert(!/Угледар взят/.test(issue.head));assert(issue.events.some(e=>e.text.includes('уже был под контролем')),JSON.stringify(issue.events));assert(!issue.events.some(e=>e.text.includes('Угледар успешно взят')));
});
console.log(passed+' maneuver/campaign tests passed');
})().catch(e=>{console.error(e);process.exitCode=1;});
