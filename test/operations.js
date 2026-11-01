const assert=require('assert'),fs=require('fs'),path=require('path'),{c,run}=require('./harness')();let passed=0;
const fresh=()=>run('Game.newGame("RUS","normal");Front.ensure();Front.terr()');
async function test(name,fn){fresh();await fn();console.log('PASS',name);passed++;}
const aid='предоставление пострадавшим гражданам от войны (украинцам или русским без разницы) разные виды благ и льгот для их жизни.';c.aid=aid;
(async()=>{
await test('Гражданская помощь не считается наступлением или военной разработкой',()=>{
 assert(run('Operations.civilian(aid)&&!Operations.offensive(aid)'));
 const issue=run('Game.apply({front:[],results:[{n:1,ok:"успех",text:"Мариуполь захвачен, фронт продвинулся"}]},"w","2022-03-03",[{t:aid,k:"act"}])');
 assert.equal(issue.results[0].kind,'civilian');assert(/Поддержка пострадавших/.test(issue.results[0].text));assert(!/территориальн|обороняющ|фронт продвинулся/.test(issue.results[0].text));
 const row=issue.economy.find(r=>r.tag==='RUS');assert(row.fiscal_balance_delta<0);assert(row.contributions.some(c=>c.kind==='welfare'));
});
await test('Мировые события между приказами не сдвигают номера результатов',()=>{
 const issue=run('Game.apply({front:[],results:[{n:1,text:"Налоговая мера"},{n:2,text:"Помощь"}]},"w","2022-03-03",[{k:"ev",t:"Мировое событие"},{k:"act",t:"Поднять налоги на 2 п.п."},{k:"ev",t:"Другое событие"},{k:"act",t:aid}])');
 assert.equal(issue.acts.length,2);assert.equal(issue.acts[1],aid);{const r2=issue.results.find(r=>r.n===2);assert.equal(r2.kind,'civilian');assert(r2.text.includes('Помощь'));assert(/Оценка за/.test(r2.details));}assert.equal(run('G.acts.length'),4);
});
await test('Повторное взятие города возвращает точную структурированную ошибку',()=>{
 run('Front.capture(Front.find("Попасная"),"RUS",null,{});Front.save()');
 const issue=run('Game.apply({front:[{place:"Попасная",by:"RUS"}],results:[{n:1,ok:"успех",text:"Взята"}]},"w","2022-03-03",[{t:"Захватить Попасную",k:"act"}])');
 assert.equal(issue.results[0].error,'Город уже под контролем');assert.equal(issue.frontRejected[0].error,'Город уже под контролем');assert(issue.casualties.every(c=>c.personnel===0));
});
await test('Неснабжаемая исходная точка отклоняется без перекраски и потерь',()=>{
 const control=run('G.front.c'),issue=run('Game.apply({front:[{place:"Мариуполь",by:"RUS",from:"Херсон"}]},"w","2022-03-03",[{t:"Атаковать Мариуполь",k:"act"}])');
 assert.equal(issue.frontRejected[0].error,'Нет снабжения из исходной точки');assert.equal(issue.results[0].error,'Нет снабжения из исходной точки');assert.equal(run('G.front.c'),control);assert(issue.casualties.every(c=>c.personnel===0));
});
await test('Стартовая собственная граница обеспечивает снабжение без захваченного города',()=>{
 const issue=run('Game.apply({front:[{place:"Мелитополь",by:"RUS",from:"Крым"}]},"w","2022-03-03",[{t:"Наступать на Мелитополь",k:"act"}])');assert(issue.front.length);assert(!issue.frontRejected.length);
});
await test('Соседи содержат реальных владельцев и направления, меняются вместе с картой',()=>{
 const neighbors=run('Operations.neighbors(Front.find("Конотоп"))');assert(neighbors.length>2);assert(neighbors.every(n=>n.km>0&&n.owner&&/^[NESW]$/.test(n.direction)));
 c.neighbor=neighbors[0].name;run('Front.own[Combat.anchor(Front.find(neighbor))]=Front.ti("RUS");Front.save()');
 assert.equal(run('Operations.neighbors(Front.find("Конотоп")).find(n=>n.name===neighbor).owner'),'RUS');
});
await test('Геометрия обнаруживает три опасных фланга по клеткам',()=>{
 assert(run('(()=>{const t=Front.find("Конотоп"),c=Combat.anchor(t);Front.own[c]=Front.ti("RUS");for(const [dx,dy] of [[0,1],[1,0],[0,-1],[-1,0]])for(let d=2;d<=6;d++){const i=c+dx*d+dy*d*Front.W;if(Front.pass(i))Front.own[i]=Front.ti(dx===-1?"RUS":"UKR");}return Operations.geometry(t,"RUS").enemySides===3})()'));
});
await test('Расширение коридора добавляет соседние цели, а не повторное взятие центра',()=>{
 run('Strategy.prepare([{k:"act",t:"Расширить коридор у Конотопа и атаковать фланги"}],G.date);Front.applyTurn({front:[{place:"Конотоп",by:"RUS",from:"Россия"}]},"2022-03-10",[]);Front.save()');
 const plan=run('Operations.plannedFront([],[{k:"act",t:"Расширить коридор у Конотопа и атаковать фланги"}],"2022-03-24")');
 assert(plan.length>0);assert(plan.every(o=>o.place!=='Конотоп'&&o.type==='broad'&&o.from));
});
await test('Отмена операции не генерирует новые фланговые атаки',()=>{
 const plan=run('Operations.plannedFront([],[{k:"act",t:"Отменить наступление и расширение коридора у Конотопа"}],"2022-03-10")');assert.equal(plan.length,0);
});
await test('Запрет наступления исключает предложения ИИ и сохраняется в журнале',()=>{
 run('Strategy.prepare([{k:"act",t:"Не наступать, прекратить операцию расширения коридора"}],G.date)');
 const plan=run('Operations.plannedFront([{place:"Попасная",by:"RUS"},{place:"Попасная",by:"UKR"}],[{k:"act",t:"Не наступать, прекратить операцию расширения коридора"}],"2022-03-10")');
 assert.equal(plan.length,1);assert.equal(plan[0].by,'UKR');assert(!run('Operations.offensive("Не расширять коридор у Конотопа")'));assert.equal(run('Economy.classify("Не повышать налоги")'),null);
});
await test('Прогресс операции не использует долю большинства как полный контроль',()=>{
 run('const p=G.procs[0];p.targetRegions=["UA-65"];const cs=Front.regCells[Front.ridx["UA-65"]].filter(i=>Front.pass(i));cs.forEach((i,j)=>Front.own[i]=Front.ti(j<cs.length*.75?"RUS":"UKR"));Operations.auditProcesses()');
 assert.equal(run('G.procs[0].control.controlled'),0);assert.equal(run('G.procs[0].progress'),undefined);assert(!run('Game.procText().includes("undefined%")'));
 run('Front.regCells[Front.ridx["UA-65"]].forEach(i=>Front.own[i]=Front.ti("RUS"));Operations.auditProcesses()');assert.equal(run('G.procs[0].control.controlled'),1);
});
await test('Налоги меняют GDP/inf/st по формуле, ИИ не подменяет значения',()=>{
 const before=run('JSON.parse(JSON.stringify(G.C.RUS.s))');
 const issue=run('Game.apply({front:[],stats:[{tag:"RUS",gdp:999999,inf:999,st:0}]},"m","2022-03-24",[{k:"act",t:"Поднять налоги на 2 п.п."}])');
 const after=run('G.C.RUS.s');assert(after.gdp<before.gdp*1.01);assert(after.inf<999);assert(after.st<before.st);const row=issue.economy.find(r=>r.tag==='RUS');assert(row.contributions.some(c=>c.kind==='tax'&&c.fiscal_balance_delta>0));assert.equal(issue.stats.filter(s=>s.tag==='RUS'&&s.f==='gdp').length,1);
});
await test('Повтор меры не удваивает её силу, отмена прекращает дальнейшие расходы',()=>{
 run('Economy.prepare([{k:"act",t:aid}],G.date);Economy.prepare([{k:"act",t:aid}],G.date)');assert.equal(run('Object.keys(G.economy.policies.RUS).length'),1);
 run('Economy.prepare([{k:"act",t:"Прекратить льготы пострадавшим гражданам"}],G.date)');assert.equal(run('G.economy.policies.RUS'),undefined);
});
await test('Вклад налогов и льгот не выдаётся за один и тот же общий эффект',()=>{
 const issue=run('Game.apply({front:[]},"w","2022-03-03",[{k:"act",t:"Повысить налоги на 2 п.п."},{k:"act",t:aid}])');
 const parts=issue.economy[0].contributions,tax=parts.find(x=>x.kind==='tax'),welfare=parts.find(x=>x.kind==='welfare');
 assert(tax.delta.gdp<0&&tax.fiscal_balance_delta>0);assert(welfare.delta.gdp>0&&welfare.fiscal_balance_delta<0);assert.notEqual(issue.results[0].text,issue.results[1].text);
});
await test('Страны ИИ используют те же экономические коэффициенты, игроку нельзя навязать меру',()=>{
 run('Economy.prepare([],G.date,{economic_orders:[{tag:"UKR",kind:"welfare",amount:1},{tag:"RUS",kind:"tax",amount:10}]})');assert(run('G.economy.policies.UKR.welfare.amount===1&&!G.economy.policies.RUS'));
});
await test('Городской штурм дороже села, потери обеих сторон неотрицательны',()=>{
 const loss=pop=>{c.pop=pop;return run('Operations.losses({},[{name:"Цель",pop,by:"RUS",defender:"UKR",date:G.date,days:7,type:"capture"}],G.date,"2022-03-03")');};
 const village=loss(3000),city=loss(200000);for(const tag of ['RUS','UKR'])assert(city.casualties.find(c=>c.tag===tag).personnel>village.casualties.find(c=>c.tag===tag).personnel);
 assert(city.equipment_loss.every(x=>Object.values(x).filter(v=>typeof v==='number').every(Number.isInteger)));
});
await test('ИИ не может обнулить потери другой стороны или заявить миллионы без боя',()=>{
 const idle=run('Operations.losses({casualties:[{tag:"RUS",personnel:9999999}]},[],G.date,"2022-03-03")');assert(idle.casualties.every(x=>x.personnel===0));
 const battle=run('Operations.losses({casualties:[{tag:"RUS",personnel:-1},{tag:"UKR",personnel:999999999}]},[{name:"Попасная",pop:20000,by:"RUS",defender:"UKR",date:G.date,days:7,type:"capture"}],G.date,"2022-03-03")');assert(battle.casualties.filter(x=>['RUS','UKR'].includes(x.tag)).every(x=>x.personnel>0&&x.personnel<1000));
});
await test('Потери суммируются за новые ходы, импорт не начисляет их повторно',()=>{
 run('Game.apply({front:[{place:"Попасная",by:"RUS"}]},"w","2022-03-03",[{t:"Наступать на Попасную",k:"act"}])');const before=run('JSON.stringify(G.losses)');assert(run('G.losses.totals.RUS.personnel>0'));run('Store.importText(JSON.stringify(G))');assert.equal(run('JSON.stringify(G.losses)'),before);
});
await test('Чтение разведдонесения не даёт бонус; несуществующие места не принимаются',()=>{
 const rows=run('Intelligence.ingest({intelligence:[{place:"Неизвестный город",text:"Бригада"}]},G.date,"2022-03-03")');assert(!rows.some(x=>x.place==='Неизвестный город'));assert.equal(run('Intelligence.modifier("RUS",Front.find("Попасная"),G.date)'),1);
});
await test('Приказ по действующей разведке даёт ограниченное местное преимущество и расходы боя',()=>{
 run('Intelligence.ingest({intelligence:[{place:"Попасная",text:"Обнаружены позиции гарнизона",confidence:"high"}]},G.date,G.date)');
 // Choose a reproducible successful report ID; no nondeterministic randomness.
 run('(()=>{const r=G.intelligence.reports[0];for(let i=0;i<100;i++){const id="fixture"+i,h=(id+G.date).split("").reduce((n,c)=>(n*33+c.charCodeAt(0))>>>0,0);if(h%100<80){r.id=id;break;}}})()');
 const issue=run('Game.apply({front:[]},"w","2022-03-03",[{k:"act",t:"Нанести удар по военной цели в районе Попасной [разведка:"+G.intelligence.reports[0].id+"]"}])');
 assert(issue.strikes[0].success);assert.equal(run('Intelligence.modifier("RUS",Front.find("Попасная"),G.date)'),1);assert(run('Infra.force("UKR",Front.find("Попасная"))<1'));assert.equal(run('Intelligence.modifier("RUS",Front.find("Киев"),G.date)'),1);assert.equal(run('Intelligence.modifier("UKR",Front.find("Попасная"),G.date)'),1);assert.equal(run('Intelligence.modifier("RUS",Front.find("Попасная"),"2022-04-01")'),1);assert(issue.casualties.some(x=>x.personnel>0));
});
await test('Просроченное донесение и простое обсуждение не создают бонуса',()=>{
 run('Intelligence.ingest({intelligence:[{place:"Попасная",text:"Наблюдение"}]},G.date,G.date);G.date="2022-05-01"');assert.equal(run('Intelligence.resolve([{k:"act",t:"Обсудить донесение о Попасной"}],G.date).length'),0);assert.equal(run('Intelligence.resolve([{k:"act",t:"Нанести удар по Попасной"}],G.date).length'),0);
});
await test('Справка о владельце города без военной цели не даёт бесплатный удар',()=>{
 run('Intelligence.ingest({intelligence:[]},G.date,G.date)');assert(run('G.intelligence.reports.every(r=>r.actionable===false)'));
 const before=run('G.intelligence.effects.length');run('Intelligence.resolve([{k:"act",t:"Нанести удар по "+G.intelligence.reports[0]?.place}],G.date)');assert.equal(run('G.intelligence.effects.length'),before);
});
await test('Сохранка пользователя исправляется без изменения даты, фронта и экономики',()=>{
 c.saved=JSON.parse(fs.readFileSync(path.join(__dirname,'../saves/rubezh_RUS_2022-05-21_original.json'),'utf8'));
 const control=c.saved.front.c,stats=JSON.stringify(c.saved.C.RUS.s);run('Store.importText(JSON.stringify(saved))');assert.equal(run('G.date'),'2022-05-21');assert.equal(run('G.front.c'),control);assert.equal(run('JSON.stringify(G.C.RUS.s)'),stats);
 assert.equal(run('G.procs.find(p=>p.id==="p_svo").progress'),undefined);assert(run('G.frontStates.every(t=>Array.isArray(t.neighbors))'));
 const civil=run('G.issues.flatMap(i=>i.results).filter(r=>r.civilianRepaired)');assert(civil.length>0);assert(civil.every(r=>!/^Существенных территориальных/.test(r.text)));assert(!run('G.losses'));
 // A legacy process title is not authorization to create a new welfare policy.
 assert.equal(run('G.economy.policies.RUS?.welfare'),undefined);assert.equal(run('Object.keys(G.economy.balances).length'),0);
 // Без приказов и без стоящих операций штаб не предлагает наступлений.
 assert.equal(run('Operations.plannedFront([],[],D.add(G.date,7)).length'),0);
 const once=run('JSON.stringify(G)');run('TurnFlow.reconcile()');assert.equal(run('JSON.stringify(G)'),once);
});
console.log(passed+' operations/economy/intelligence tests passed');
})().catch(e=>{console.error(e);process.exitCode=1;});
