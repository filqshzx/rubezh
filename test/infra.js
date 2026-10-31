const assert=require('assert'),{run,c}=require('./harness')();let passed=0;
function test(name,fn){run('Game.newGame("RUS","normal");Front.ensure();Front.terr()');fn();passed++;console.log('PASS',name);}

test('Каталог загружается и заполнен корректно',()=>{
 const all=run('Infra.all()');
 assert(all.length>140,'ожидалось больше 140 объектов');
 assert(run('Infra.all("UKR").length')>80);
 assert(run('Infra.all("RUS").length')>50);
 for(const o of all){
  assert(o.id&&o.name&&o.city&&o.side&&o.type,'неполный объект '+o.id);
  assert(Number.isFinite(o.lon)&&Number.isFinite(o.lat),'координаты '+o.id);
  assert(o.capacity>0&&o.capacity<=1,'ёмкость '+o.id);
  assert(o.repairDays>=10,'срок ремонта '+o.id);
 }
 assert(run('Infra.all("UKR").every(o=>Infra.onMap(o))'),'все объекты Украины должны быть на карте');
});

test('Целая инфраструктура даёт полную доступность',()=>{
 for(const ch of ['power','fuel','rail','air','industry','water','comm'])assert.equal(run('Infra.availability("UKR",'+JSON.stringify(ch)+')'),1,ch);
 assert.equal(run('Infra.supplyFactor("UKR")'),1);
 assert.equal(run('Infra.fuelLevel("UKR")'),1);
});

test('Удар по ТЭЦ снижает выработку и описывается словами',()=>{
 c.o=run('Infra.byId("ua_kyiv_tpp5")');
 const hit=run('Infra.hit(o,0.7,"2022-03-03","RUS")');c.hit=hit;
 assert(hit.damage>=0.6);
 assert(run('Infra.availability("UKR","power")')<1);
 const text=run('Infra.local(o,hit)');
 assert(/обесточен|перебои|отключен/i.test(text),text);
 assert(!/%|процент/i.test(text),'в газете не должно быть процентов');
 assert(run('Infra.line(o,hit)').includes('Киев'),'должен быть указан город');
});

test('Удар по НПЗ бьёт по топливу, а не по электричеству',()=>{
 const power=run('Infra.availability("UKR","power")');
 c.o=run('Infra.byId("ua_ref_kremenchuk")');
 run('Infra.hit(o,0.7,"2022-03-03","RUS")');
 assert(run('Infra.availability("UKR","fuel")')<1);
 assert.equal(run('Infra.availability("UKR","power")'),power);
 assert(run('Infra.local(o,{damage:0.7})').includes('бензин'));
});

test('Ремонтные бригады ограничены и восстанавливают постепенно',()=>{
 for(const id of ['ua_kyiv_tpp5','ua_trypilska','ua_zmiiv','ua_burshtyn','ua_ladyzhyn']){
  c.o=run('Infra.byId('+JSON.stringify(id)+')');run('Infra.hit(o,0.7,"2022-03-03","RUS")');
 }
 const before=run('Infra.all("UKR").reduce((n,o)=>n+Infra.eff(o),0)');
 run('Infra.work("UKR",7)');
 const after=run('Infra.all("UKR").reduce((n,o)=>n+Infra.eff(o),0)');
 assert(after<before,'ремонт должен снижать повреждения');
 assert(after>before*0.7,'за неделю нельзя восстановить всё');
 run('Infra.work("UKR",400)');
 assert.equal(run('Infra.all("UKR").reduce((n,o)=>n+Infra.eff(o),0)'),0,'за долгий срок всё восстанавливается');
});

test('Топливный пул: удары по переработке сокращают запас и темп',()=>{
 const start=run('Infra.supplyFactor("UKR")');
 for(const id of ['ua_ref_kremenchuk','ua_ref_lysychansk','ua_ref_odesa']){
  c.o=run('Infra.byId('+JSON.stringify(id)+')');run('Infra.hit(o,0.8,"2022-03-03","RUS")');
 }
 assert(run('Infra.availability("UKR","fuel")')<0.6);
 assert(run('Infra.supplyFactor("UKR")')<start,'темп должен упасть');
 const days=run('Infra.ensure().sides.UKR.stockDays');
 run('Infra.settle("UKR",28)');
 assert(run('Infra.ensure().sides.UKR.stockDays')<days,'запас должен сокращаться при дефиците');
});

test('Повреждение железной дороги замедляет продвижение',()=>{
 const before=run('Front.advanceKm("UKR",7)');
 for(const id of ['ua_rail_kyiv','ua_rail_kharkiv','ua_rail_dnipro','ua_rail_lviv','ua_rail_odesa']){
  c.o=run('Infra.byId('+JSON.stringify(id)+')');run('Infra.hit(o,0.8,"2022-03-03","RUS")');
 }
 assert(run('Front.advanceKm("UKR",7)')<before);
});

test('Массированный удар выбирает объекты по замыслу',()=>{
 const e=run('Infra.pick("UKR",{n:6,doctrine:"energy",seed:"a"})');
 const f=run('Infra.pick("UKR",{n:4,doctrine:"fuel",seed:"b"})');
 const r=run('Infra.pick("UKR",{n:4,doctrine:"rail",seed:"c"})');
 const energy=e.map(o=>o.type),fuel=f.map(o=>o.type),rail=r.map(o=>o.type);
 assert(energy.every(t=>['tpp','npp','hesp','substation'].includes(t)),energy.join(','));
 assert(fuel.every(t=>['refinery','fuel_depot'].includes(t)),fuel.join(','));
 assert(rail.every(t=>['rail_node','bridge'].includes(t)),rail.join(','));
 assert.equal(new Set(e.map(o=>o.id)).size,e.length,'объекты не должны повторяться в пакете');
 assert.equal(new Set(f.map(o=>o.id)).size,f.length,'объекты не должны повторяться в пакете');
});

test('Один и тот же приказ даёт тот же пакет целей',()=>{
 const a=run('Infra.pick("UKR",{n:5,doctrine:"all",seed:"same"}).map(o=>o.id).join(",")');
 const b=run('Infra.pick("UKR",{n:5,doctrine:"all",seed:"same"}).map(o=>o.id).join(",")');
 assert.equal(a,b);
});

test('Замысел распознаётся по словам приказа',()=>{
 const d=t=>run('Infra.doctrine('+JSON.stringify(t)+')');
 assert.equal(d('ударить по энергетике Украины'),'energy');
 assert.equal(d('удары по НПЗ и нефтебазам'),'fuel');
 assert.equal(d('разрушить железнодорожные узлы'),'rail');
 assert.equal(d('удары по портам'),'port');
 assert.equal(d('подавить ПВО и аэродромы'),'military');
 assert.equal(d('массированный удар по Украине'),'all');
});

test('Тип объекта из приказа важнее общего замысла',()=>{
 assert.deepEqual(run('Infra.typeHint("удар по ТЭЦ в Киеве")'),['tpp']);
 assert.deepEqual(run('Infra.typeHint("удары по НПЗ")'),['refinery']);
 assert.deepEqual(run('Infra.typeHint("разбомбить мост")'),['bridge']);
});

c.mkRows=(ids)=>ids.map(id=>{c.o=run('Infra.byId('+JSON.stringify(id)+')');const hit=run('Infra.hit(o,0.7,"2022-03-03","RUS")');return {success:true,mass:ids.length>1,objectId:id,objectHit:hit,text:'x',place:run('Infra.byId('+JSON.stringify(id)+')').city};});

test('Дайджест на один объект и на группу различаются',()=>{
 const single=run('Infra.digest(mkRows(["ua_kyiv_tpp5"]),"RUS")');
 const group=run('Infra.digest(mkRows(["ua_kyiv_tpp5","ua_trypilska","ua_zmiiv","ua_burshtyn"]),"RUS")');
 assert(/^Удар: Киевская ТЭЦ-5/.test(single.title),single.title);
 assert.equal(group.title,'Массированная воздушная атака');
 assert(group.text.length<600,'дайджест не должен быть простынёй');
 assert(!/\d+%/.test(group.text),'в тексте не должно быть процентов');
});

test('Промпт получает состояние словами, без коэффициентов',()=>{
 c.o=run('Infra.byId("ua_ref_kremenchuk")');run('Infra.hit(o,0.8,"2022-03-03","RUS")');
 const brief=run('Infra.brief("UKR")');
 assert(brief.includes('Топливо'));
 assert(brief.includes('Повреждены'));
 assert(!/\d+%/.test(brief),'в промпте не должно быть процентов');
});

test('Старый сейв получает целые объекты',()=>{
 run('delete G.infra');
 run('Infra.ensure()');
 assert.equal(run('Infra.all("UKR").every(o=>o.dmg===0)'),true);
 assert.equal(run('Infra.availability("UKR","power")'),1);
});

test('Промышленность и ВВП реагируют на разрушение энергетики',()=>{
 const gdp=run('G.C.UKR.s.gdp'),industry=run('Infra.industry("UKR")');
 for(const id of ['ua_kyiv_tpp5','ua_trypilska','ua_zmiiv','ua_burshtyn','ua_ladyzhyn','ua_sub_vinnytsia']){
  c.o=run('Infra.byId('+JSON.stringify(id)+')');run('Infra.hit(o,0.8,"2022-03-03","RUS")');
 }
 assert(run('Infra.industry("UKR")')<industry);
 assert(run('Strategy.nationalDamage("UKR","2022-03-10")')>0);
});

test('Результат удара описывает объекты, а не «районы»',()=>{
 run('G.planFirst=false');
 c.AI={call:async()=>({model:'mock',data:{front:[],events:[]}})};
 const issue=run('Game.apply({front:[],events:[]},"w",D.add(G.date,7),[{k:"act",t:"Нанести массированный ракетный удар по энергетике Украины"}])');
 const text=String(issue.results[0].text||'');
 assert(!/Удар выполнен в \d+ район/.test(text),'старая формула не должна возвращаться: '+text);
 assert(/Восстановление|обесточен|перебои|отключен/.test(text),'ожидалось описание последствий: '+text);
});

console.log(passed+' infrastructure checks passed');
