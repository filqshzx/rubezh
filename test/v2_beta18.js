// 2.0 beta 18: разбор первой партии пользователя на beta 17 (Россия, семь
// выпусков) и его ответов. Чаты — одно сообщение вместо трёх похожих;
// утверждение планов словами в чате советника, план — только если его просили;
// придуманное оружие и осуждение мира; газета — живым языком и о действиях
// игрока; обычная сложность — игровой темп и противник без глубоких прорывов,
// с предупреждением до потери города; сплочение атакованной страны.
const assert=require('node:assert/strict');const {c,run}=require('./harness')();let passed=0;
const fresh=(diff='normal')=>run(`Game.newGame("RUS","${diff}");G.planFirst=false;Front.ensure();Front.terr();TurnFlow.twoStep=false`);
function test(name,fn,diff){fresh(diff);fn();console.log('PASS',name);passed++;}
const J=s=>JSON.parse(run(`JSON.stringify(${s})`));
const warn=console.warn;console.warn=()=>{};

test('Чат: один собеседник в один день — одно сообщение, повторы отбрасываются, частота не ограничена',()=>{
 run('G.threads.adv.msgs=[]');
 run(`Game.post('adv','ADV','Владимир Владимирович, ЦБ поднял ключевую ставку. Курс рубля стабилизировался.',true)`);
 run(`Game.post('adv','ADV','Владимир Владимирович, курс рубля стабилизировался. Банки работают в обычном режиме.',true)`);
 let msgs=J(`G.threads.adv.msgs.filter(m=>m.from==='ADV')`);
 assert.equal(msgs.length,1,JSON.stringify(msgs));
 assert.equal(msgs[0].text,'Владимир Владимирович, ЦБ поднял ключевую ставку. Курс рубля стабилизировался. Банки работают в обычном режиме.');
 run(`Game.post('adv','ADV','Курс рубля стабилизировался.',true)`);
 assert.equal(J(`G.threads.adv.msgs.filter(m=>m.from==='ADV').length`),1,'дословный повтор не публикуется');
 run(`G.date=D.add(G.date,1);Game.post('adv','ADV','ЦБ поднял ключевую ставку, курс рубля стабилизировался, банки работают в обычном режиме.',true)`);
 assert.equal(J(`G.threads.adv.msgs.filter(m=>m.from==='ADV').length`),1,'почти дословный повтор в другой день не публикуется');
 run(`Game.post('adv','ADV','Минфин готовит выпуск облигаций для населения.',true)`);
 assert.equal(J(`G.threads.adv.msgs.filter(m=>m.from==='ADV').length`),2,'новое сообщение в другой день публикуется');
 run(`Game.post('adv','ADV','Прошу дать добро на план.',true,{approval:{id:'x'}});Game.post('adv','ADV','Склады пополнены.',true)`);
 assert.equal(J(`G.threads.adv.msgs.filter(m=>m.from==='ADV').length`),4,'запрос утверждения не сливается с другими сообщениями');
});

test('Чат: отвечает тот, к кому игрок обратился по фамилии',()=>{
 const ukr=run('Game.leader("UKR")'),blr=run('Game.leader("BLR")');
 assert(ukr&&blr,'лидеры известны');
 const sur=ukr.split(/\s+/).pop();
 assert.equal(run(`Game.addressee(${JSON.stringify('Господин '+sur+', что вы скажете о перемирии?')},['BLR','UKR'])`),'UKR');
 assert.equal(run(`Game.addressee('Что скажете о перемирии?',['BLR','UKR'])`),null);
});

test('План, который игрок просил продумать: советник просит дать добро словами; ответ «даю добро» запускает программу',()=>{
 run(`WorldSim.ensure().projects.push({id:'wp_t1',key:'proposal:as_t1',planFor:'as_t1',owner:'RUS',title:'План защиты экономики от санкций',goal:'Стабилизировать экономику в условиях санкций',steps:[{title:'Параллельный импорт',days:30,cost:.2,effects:[],requires:[],decision:'Нужно решение',elapsed:0,spent:0,completed:null},{title:'Расчёты за газ в рублях',days:60,cost:.1,effects:[],requires:[],decision:'',elapsed:0,spent:0,completed:null}],status:'waiting',proposal:true,index:0,spent:0,start:G.date,last:G.date})`);
 const asked=J('WorldSim.requestApprovals({n:1})');
 assert.equal(asked.length,1);
 const last=J(`G.threads.adv.msgs.at(-1)`);
 assert.equal(last.from,'ADV');
 assert.match(last.text,/^Владимир Владимирович, по вашему поручению подготовлен план «План защиты экономики от санкций»\./);
 assert.match(last.text,/Прошу Вас ознакомиться и дать добро на реализацию\.$/);
 assert.doesNotMatch(last.text,/\d+[.,]\d+ млрд|Нужно решение/);
 assert.equal(J('WorldSim.requestApprovals({n:1})').length,0,'просьба не повторяется');
 const pending=J('WorldSim.pendingApprovals()');assert.equal(pending.length,1);
 assert.deepEqual(J(`WorldSim.approvalFromText('А сколько это будет стоить?',WorldSim.pendingApprovals(),G.threads.adv)`),[]);
 assert.equal(J(`WorldSim.approvalFromText('Нет, не надо, подумайте ещё',WorldSim.pendingApprovals(),G.threads.adv)`)[0].decision,'reject');
 const yes=J(`WorldSim.approvalFromText('Даю добро, приступайте',WorldSim.pendingApprovals(),G.threads.adv)`);
 assert.equal(yes.length,1);assert.equal(yes[0].decision,'approve');
 run(`WorldSim.decideApproval(${JSON.stringify(yes[0].id)},'approve')`);
 const p=J(`WorldSim.ensure().projects.find(p=>p.id==='wp_t1')`);
 assert.equal(p.status,'active');assert.equal(p.approvedPlan,true);assert.equal(p.steps[0].approved,true);
 assert.equal(J('WorldSim.pendingApprovals()').length,0);
});

test('План-доклад без этапов: после «добро» реализация становится распоряжением следующего хода',()=>{
 run(`G.assignments=G.assignments||[];G.assignments.push({id:'as_t2',mode:'plan',status:'ready',goal:'Продумать план защиты экономики от санкций',report:'Параллельный импорт через третьи страны, расчёты в рублях, поддержка системообразующих банков.',source:'Продумать план защиты экономики от санкций',created:G.date,history:[]})`);
 const asked=J('WorldSim.requestApprovals({n:1})');
 assert.equal(asked.length,1);assert.equal(asked[0].kind,'plan');
 run(`WorldSim.decideApproval(${JSON.stringify(asked[0].id)},'approve')`);
 const d=J('G.drafts').find(x=>x.approval===asked[0].id);
 assert(d,'распоряжение добавлено');assert.match(d.t,/^Реализовать подготовленный план «Продумать план защиты экономики от санкций»: Параллельный импорт/);
});

test('Программа приказа: сроки и расходы вне рамок исправляются, а не отклоняются',()=>{
 const p=J(`WorldSim.validate({title:'План структурной перестройки экономики',steps:[{title:'Перестройка логистики',days:5000,cost:999,effects:[{channel:'нет_такого',strength:5}]},{title:'Импортозамещение',days:2}]},'RUS')`);
 assert(p,'план не отклонён');
 assert.equal(p.steps[0].days,730);assert.equal(p.steps[1].days,7);
 assert(p.steps[0].cost<=J('G.C.RUS.s.gdp')*.01+1e-9);
 assert.equal(p.steps[0].effects.length,0);
});

test('Придуманное оружие: лазерная ПВО, оптоволоконные дроны, роботы; без названий реальных систем',()=>{
 assert.equal(J(`Military.byText('Создать лазерный комплекс ПВО для защиты городов от дронов')`).type,'лазерный комплекс ПВО');
 assert.equal(J(`Military.byText('Наладить выпуск дронов на оптоволокне')`).type,'FPV-дрон на оптоволокне');
 assert.equal(J(`Military.byText('Разработать роботов-сапёров')`).type,'робот-сапёр');
 assert.equal(J(`Military.byText('Создать боевых человекоподобных роботов для штурма')`).type,'боевой человекоподобный робот');
 assert.equal(run(`Military.devKind({kind:'adaptation'},'Напрячь инженеров: придумывать новые технологии на основе опыта войны')`),'technology');
 assert.equal(run(`Military.devKind({kind:'adaptation'},'Учесть боевой опыт штурмовых групп')`),'adaptation');
 assert.equal(run(`Military.realName('Сармат')`),true);assert.equal(run(`Military.realName('«Искандер»')`),true);assert.equal(run(`Military.realName('Кречет')`),false);
 for(const tag of ['RUS','UKR'])assert.deepEqual(J(`(Military.roots.${tag}||[]).filter(n=>Military.realName(n))`),[],'корни названий '+tag);
});

test('Мир осуждает боевых человекоподобных роботов: на испытаниях и при принятии на вооружение, по одной карточке',()=>{
 run(`globalThis.pr={project:{}};globalThis.q={kind:'technology',stage:'trials',type:'боевой человекоподобный робот',purpose:'штурм позиций без риска для людей',name:'Кречет',tag:'RUS'};globalThis.is={to:G.date,events:[]}`);
 const e=J('Military.condemn(pr,q,is)');
 assert(e&&e.controversy&&e.developmentVerified,'карточка осуждения');
 assert.match(e.title,/«Кречет»/);assert.doesNotMatch(e.text,/\d/);
 assert.equal(J('Military.condemn(pr,q,is)'),null,'одна карточка на стадию');
 run(`q.stage='deployed'`);assert(J('Military.condemn(pr,q,is)'),'принятие на вооружение осуждается отдельно');
 assert.equal(J('is.events.length'),2);
 run(`q.type='лазерный комплекс ПВО';q.purpose='поражение дронов лучом';q.name='Сполох';pr.project={}`);
 assert.equal(J('Military.condemn(pr,q,is)'),null,'лазерная ПВО не осуждается');
});

test('Заголовок поручения обрывается на границе фразы, без висящего «и»',()=>{
 const t=run(`Intent.eventTitle('Подготовить план структурной перестройки экономики, экономической стабилизации, импортозамещения и защиты от санкций на ближайшие годы')`);
 assert(t.length<=81,t);assert.doesNotMatch(t,/(?:\s(?:и|в|на|для|по)|[,;:—-])\s*…?$/,t);
});

test('Газета: карточку движка автор выпуска переписывает живо, но без новых городов и цифр',()=>{
 const card={date:'2022-03-03',title:'Этап завершён: Параллельный импорт',text:'План защиты экономики «Щит»: этап завершён. Результат сохранён для последующих этапов.',details:'Расходы этапа 0.200 млрд $.',tags:['RUS'],imp:2};
 const mk=()=>run(`globalThis.iss={events:[${JSON.stringify(card)}]};0`);
 mk();assert.equal(run(`Narrator.rewrite(iss,[{of:1,title:'Полки снова полны: «Щит» открыл параллельный импорт',text:'Первый этап плана «Щит» завершён: товары пошли через третьи страны, магазины пополняют полки.'}],[${JSON.stringify(card.title)}])`),1);
 assert.equal(J('iss.events[0].rewritten'),true);assert.equal(J('iss.events[0].reportedTitle'),card.title);assert.equal(J('iss.events[0].details'),card.details);
 mk();assert.equal(run(`Narrator.rewrite(iss,[{of:1,title:'Параллельный импорт заработал',text:'Товары пошли через третьи страны, этап плана завершён досрочно, магазины пополняют полки.'}],[${JSON.stringify(card.title)}])`),0,'потеряно название «Щит»');
 mk();assert.equal(run(`Narrator.rewrite(iss,[{of:1,title:'«Щит» заработал в Харькове',text:'Первый этап плана «Щит» завершён: товары пошли через третьи страны, магазины пополняют полки.'}],[${JSON.stringify(card.title)}])`),0,'добавлен город');
 mk();assert.equal(run(`Narrator.rewrite(iss,[{of:1,title:'«Щит» заработал',text:'Первый этап плана «Щит» завершён: через третьи страны пошли 300 видов товаров.'}],[${JSON.stringify(card.title)}])`),0,'добавлено число');
});

test('Карточки программ в ленте — без цифр: сроки словами, расходы — в подробностях',()=>{
 const p=`{start:G.date,index:0,steps:[{title:'Параллельный импорт',days:30,cost:.2},{title:'Расчёты за газ в рублях',days:60,cost:.1}]}`;
 const words=run(`WorldSim.planWords(${p})`);
 assert.equal(words,'параллельный импорт — к концу марта; расчёты за газ в рублях — к концу мая');
 assert.match(run(`WorldSim.planFigures(${p})`),/Параллельный импорт — 30 дн\.; Расчёты за газ в рублях — 60 дн\. Плановые расходы: 0\.300 млрд \$\./);
});

test('Газета: не больше двух фоновых мировых новостей без связи с игроком',()=>{
 const ev=(title,imp,extra={})=>({date:'2022-03-03',title,text:title+'.',tags:['KOR'],imp,world:true,...extra});
 run(`globalThis.iss={events:${JSON.stringify([ev('Выборы в Южной Корее',2),ev('Землетрясение в Японии',3),ev('Саммит АСЕАН',1),ev('Пентагон отклонил передачу МиГ-29',1),ev('Москва ответила на санкции',1,{tags:['RUS']}),ev('Япония ввела санкции',1,{cause:'вторжение'})])}}`);
 assert.equal(run('Narrator.trimBackground(iss)'),2);
 assert.deepEqual(J('iss.events.map(e=>e.title)'),['Выборы в Южной Корее','Землетрясение в Японии','Москва ответила на санкции','Япония ввела санкции']);
});

test('Кнопка «Показать на карте» ведёт к городу из заголовка, взятый город — раньше города в бою',()=>{
 assert.equal(J(`Experience.place({title:'ВСУ вернули Вишнёвое',text:'Российские части удерживают Борисполь и Бровары, но ВСУ вернули Вишнёвое.',date:'2022-04-01',tags:['UKR']},{front:[{n:'Бровары',by:'RUS',state:'advancing'},{n:'Борисполь',by:'RUS',state:'captured'},{n:'Вишневе',by:'UKR',state:'captured'}],strikes:[]}).name`),'Вишневе');
 assert.equal(J(`Experience.place({title:'Тяжёлые бои под Киевом',text:'Российские части штурмуют Бровары, Борисполь взят.',date:'2022-04-01',tags:['RUS']},{front:[{n:'Бровары',by:'RUS',state:'advancing'},{n:'Борисполь',by:'RUS',state:'captured'}],strikes:[]}).name`),'Борисполь');
});

test('Обычная сложность: противник не окружает, не идёт вглубь, город — только после предупреждения в газете',()=>{
 assert.equal(run('Front.gentle("UKR")'),true);assert.equal(run('Front.gentle("RUS")'),false);
 assert.match(run(`Front.enemyGate({type:'encircle'},Front.find('Горловка'),'UKR',G.date)`),/не окружает/);
 assert.match(run(`Front.enemyGate({type:'landing'},Front.find('Горловка'),'UKR',G.date)`),/десант/);
 assert.match(run(`Front.enemyGate({type:'capture'},Front.find('Симферополь'),'UKR',G.date)`),/в глубину/);
 const f=J(`(()=>{const f={type:'capture',operation:'breakthrough'};Front._warnings=[];return {why:Front.enemyGate(f,Front.find('Горловка'),'UKR',G.date),f}})()`);
 assert.match(f.why,/под угрозой/);assert.equal(f.f.operation,'routine');assert.equal(f.f.width_km,16);
 assert(J('G.front.threats')['горловка'],'угроза записана');
 assert.equal(J('Front._warnings').length,1,'предупреждение для газеты');
 run('G.turn=(G.turn||0)+1;G.front.turn=(G.front.turn||0)+1');
 assert.equal(run(`Front.enemyGate({type:'capture'},Front.find('Горловка'),'UKR',G.date)`),null,'после предупреждения удар возможен');
});

test('Тяжёлая сложность: противник без ограничений',()=>{
 assert.equal(run('Front.gentle("UKR")'),false);assert.equal(run('Front.shield("UKR")'),null);
},'hard');

test('Обычная сложность: игрок берёт малый город за неделю, крупный — за две-три',()=>{
 const weeks=(name)=>{const t=J(`Front.find(${JSON.stringify(name)})`);let n=0,done=false;run('G.front.siege={}');while(!done&&n<6){n++;done=J(`Combat.siege(Front.find(${JSON.stringify(name)}),'RUS',7)`).done;run('G.date=D.add(G.date,7)');}return {n,pop:t.pop};};
 const small=weeks('Бобровица'),mid=weeks('Чернигов'),big=weeks('Харьков');
 assert(small.pop<100e3&&mid.pop>=100e3&&mid.pop<500e3&&big.pop>=500e3);
 assert.equal(small.n,1);assert(mid.n<=2,JSON.stringify(mid));assert(big.n<=3,JSON.stringify(big));
});

test('Атакованная страна сплачивается вокруг власти в первые месяцы войны',()=>{
 run('G.C.UKR.s.ap=45;G.C.RUS.s.ap=60');
 run(`Mood.update({from:G.date,to:D.add(G.date,7),casualties:[],stats:[],statProposals:[],events:[]})`);
 const early=J('G.C.UKR.s.ap');assert(early>46,'поддержка Украины растёт: '+early);
 assert(J('G.C.RUS.s.ap')<=63,'у нападающей стороны сплочения нет');
 run('G.C.UKR.s.ap=45;G.date=D.add(G.date,300)');
 run(`Mood.update({from:G.date,to:D.add(G.date,7),casualties:[],stats:[],statProposals:[],events:[]})`);
 assert(J('G.C.UKR.s.ap')<=48,'через десять месяцев эффект прошёл');
});

console.warn=warn;
console.log(passed+' beta 18 tests passed');
