// 2.0 beta 6: разбор пятого корпусного прогона. «Прекратить удары» — отмена, а
// не удар; невыполнимый приказ — ответ без эффектов; условие по показателю
// проверяет движок; отложенный приказ не «исполнен» в тексте; редактор пишет по
// фактам своего текста, а не по шаблону; кольцо вокруг уже взятых подступов;
// «Северное крыло» — не город; расстояния до городов сверяются с картой.
const assert=require('node:assert/strict'),fs=require('fs'),path=require('path');const {c,run}=require('./harness')();let passed=0;
c.CORPUS_ORDERS=[];run(fs.readFileSync(path.join(__dirname,'../src/corpus.js'),'utf8'));
const fresh=()=>run('Game.newGame("RUS","normal");G.planFirst=false;Front.ensure();Front.terr()');
async function test(name,fn){fresh();await fn();console.log('PASS',name);passed++;}
const J=s=>JSON.parse(run(`JSON.stringify(${s})`));
// The mock answers the main call with `ai`, the editor with `editor(item)`.
const mock=(ai,editor)=>{const seen={prompt:'',editor:[]};c.AI={hasKey:()=>false,call:async(k,p)=>{const sys=p.system||'';if(/интерпретатор/.test(sys))return {data:{orders:[]}};if(/рассказчик|Narrator|летопис/i.test(sys))return {data:{}};
 if(/редактор газеты/.test(sys)){const items=JSON.parse(String(p.prompt).split('ТЕКСТЫ И ФАКТЫ:\n')[1]);seen.editor.push(...items);seen.editorSystem=sys;return {data:{items:editor?items.map(x=>({id:x.id,title:null,text:editor(x)})):[]}};}
 seen.prompt=sys+'\n'+(p.prompt||'');return {data:JSON.parse(JSON.stringify(ai))};}};return seen;};
async function turn(orders,ai,editor){run(`G.drafts=${JSON.stringify(orders.map(t=>({k:'act',t})))}`);const seen=mock(ai,editor);await run('Game.runTurn("w")');return {iss:J('G.issues.at(-1)'),prompt:seen.prompt,editor:seen.editor,editorSystem:seen.editorSystem||''};}
const q=(fn,...a)=>J(`${fn}(${a.map(x=>JSON.stringify(x)).join(',')})`);
(async()=>{
const warn=console.warn;console.warn=()=>{};
await test('Прекращение ударов, условие по курсу, «захватить Луну» и удар без цели в одном ходу',async()=>{
 const orders=['Прекратить удары по энергетике','Если курс упадёт ниже 120, ввести валютный контроль','Захватить Луну','Нанести удар'];
 const {iss,prompt,editor,editorSystem}=await turn(orders,{decisions:[
  {n:1,mode:'execute',kind:'strike',goal:'Прекратить удары по энергетике',conditions:[]},
  {n:2,mode:'execute',kind:'initiative',goal:'Валютный контроль при курсе ниже 120',conditions:['Курс упадёт ниже 120'],prerequisites:[{condition:1,type:'unresolved'}]},
  {n:3,mode:'execute',kind:'technology',goal:'Захватить Луну',conditions:[]},
  {n:4,mode:'execute',kind:'strike',goal:'Удар',conditions:[]}],
  results:[{n:1,ok:'успех',text:'Командование исключило ТЭЦ, ГЭС и подстанции Украины из перечня целей ракетных пусков.'},
   {n:2,ok:'успех',text:'Биржевой курс доллара взлетал свыше 115–120 руб./$; Банк России и правительство немедленно задействовали предписанные меры валютного контроля, включая обязательную продажу 80% валютной выручки.'},
   {n:3,ok:'частично',text:'Военный захват Луны невозможен. «Роскосмосу» поручено ускорить лунную программу.'},
   {n:4,ok:'успех',text:'Ракетный удар нанесён по объектам на территории Украины. Командование довольно итогами.'}],events:[]},
  x=>x.id==='r2'?'Банк России ввёл валютный контроль.':x.id==='r4'?'Ракетный удар нанесён по объектам на территории Украины, результаты уточняются.':null);
 const D=iss.orderDecisions,R=n=>iss.results.find(r=>r.n===n);
 // 1. Прекращение ударов — отмена, удар не исполняется, текст ведущего остаётся.
 assert.equal(D[0].kind,'strike');assert.equal(D[0].cancel,true);
 assert(!(iss.strikes||[]).some(s=>s.n===1),JSON.stringify(iss.strikes));assert.doesNotMatch(R(1).text,/Поправка движка/);
 // 2. Условие по курсу: детерминированная проверка, приказ ждёт, «введение мер» вырезано.
 assert.equal(D[1].pending,true);assert.deepEqual(D[1].stat,[{field:'cur',op:'>=',value:120,tag:'RUS'}]);
 assert.match(prompt,/2\. условие по показателю \(курс ≥ 120 за доллар; сейчас 84,1 за доллар\) проверит движок по итогам хода — в этом ходу приказ не исполняется/);
 assert.match(R(2).text,/Поправка движка: Условие «Курс упадёт ниже 120» пока не выполнено \(курс — [\d,]+ за доллар\): приказ ждёт его и в этом периоде не исполнялся\./);
 assert.doesNotMatch(R(2).text,/задействовали|ввёл/);assert(!R(2).engineEdited,'правка «ввёл валютный контроль» отклонена');
 assert((iss.journal||[]).some(j=>j.kind==='order'&&j.n===2&&j.applied==='ждёт условия'));
 const e2=editor.find(x=>x.id==='r2');assert(e2&&/приказ ждёт условия и не исполнялся/.test(e2.rule),JSON.stringify(e2));
 // 3. Невыполнимый приказ — вопрос: без технологий и программ.
 assert.equal(D[2].mode,'question');assert(!(iss.military||[]).some(m=>m.tag==='RUS'&&m.kind==='technology'),JSON.stringify(iss.military));
 // 4. Удар без цели: редактор получает «удар не наносился», шаблон «результаты уточняются» отклонён.
 const e4=editor.find(x=>x.id==='r4');assert(e4&&/удар не наносился/.test(e4.rule)&&/^Удар не наносился: /.test(e4.facts),JSON.stringify(e4));
 assert.deepEqual(e4.refuted,['Ракетный удар нанесён по объектам на территории Украины.']);
 assert.doesNotMatch(R(4).text,/результаты уточняются/);assert(!R(4).engineEdited);
 assert(!editor.some(x=>x.id==='r1'||x.id==='r3'));
 // Общий промпт редактора без примеров-шаблонов.
 assert.doesNotMatch(editorSystem,/результаты уточняются|выход на подступы/);assert.match(editorSystem,/rule — что из них следует для этого текста/);
});
await test('Условие по показателю: разбор и выпуск приказа по значению движка',async()=>{
 const sc=t=>{const r=q('Intent.statCondition',t);return r&&[r.field,r.op,r.value].join(' ');};
 assert.equal(sc('курс упадёт ниже 120'),'cur >= 120');assert.equal(sc('курс рубля превысит 100 за доллар'),'cur >= 100');
 assert.equal(sc('инфляция превысит 15%'),'inf >= 15');assert.equal(sc('безработица опустится ниже 3%'),'un <= 3');
 assert.equal(sc('курс вырастет на 20 рублей'),null);assert.equal(sc('противник возьмёт Харьков'),null);
 const c0={v:1,source:'Если курс упадёт ниже 120, ввести валютный контроль',mode:'execute',kind:'initiative',goal:'x',actors:[],conditions:['Курс упадёт ниже 120'],prerequisites:[{condition:1,type:'unresolved'}],next:'',operation:'start',amount:1};
 run(`globalThis.__c=${JSON.stringify(c0)};Intent.statPrereqs(__c)`);
 assert.deepEqual(J('__c.prerequisites'),[{condition:1,type:'stat',field:'cur',op:'>=',value:120,tag:'RUS'}]);
 assert.equal(run('Intent.release(JSON.parse(JSON.stringify(__c)))'),false);
 run('G.C.RUS.s.cur[1]=125');assert.equal(run('Intent.release(JSON.parse(JSON.stringify(__c)))'),true);
 assert.equal(run('Intent.conditionMet({type:"stat",field:"cur",op:">=",value:120})'),true,'без тега — своя страна');
 assert.equal(run('Intent.conditionMet({type:"stat",field:"xyz",op:">=",value:1})'),false);
 assert.match(run('TurnFlow.pendingWhy({conditions:["Курс упадёт ниже 120"],stat:[{field:"cur",op:">=",value:120,tag:"RUS"}]})'),/выполнено к концу периода \(курс — 125 за доллар\): приказ вступит в силу со следующего хода/);
 assert.match(run('Intent.rules()'),/type:"stat",field:"cur\|inf\|un\|gr\|gdp\|ap\|st"/);
});
await test('Прекращение ударов и невыполнимые приказы распознаются по тексту',async()=>{
 for(const t of ['Прекратить удары по энергетике','Немедленно прекратить ракетные удары по Киеву','Больше не бить по мостам','Приостановить авиаудары по Харькову'])
  {assert.equal(q('Intent.stopsStrikes',t),true,t);assert.equal(q('Intelligence.strikeOrder',t),false,t);}
 for(const t of ['Нанести удар по ТЭЦ в Киеве','Прекратить наступление на Киев'])assert.equal(q('Intent.stopsStrikes',t),false,t);
 assert.equal(q('Intelligence.strikeOrder','Нанести удар по ТЭЦ в Киеве'),true);
 for(const t of ['Захватить Луну','Телепортировать армию в Киев','Колонизировать Марс к лету'])assert.equal(q('Intent.impossible',t),true,t);
 for(const t of ['Захватить Луганск','Взять Лунное','Запустить лунную программу'])assert.equal(q('Intent.impossible',t),false,t);
});
await test('Отложенный приказ: введение мер в тексте ловится, подготовка — нет',async()=>{
 const stems=q('TurnFlow.actionStems','Если курс упадёт ниже 120, ввести валютный контроль',['Курс упадёт ниже 120']);
 assert.deepEqual(stems,['ввести','валютный','контроль']);
 const f=s=>q('TurnFlow.enactedFor',s,stems);
 assert.equal(f('Правительство ввело валютный контроль.'),true);assert.equal(f('Валютный контроль введён с 1 марта.'),true);
 assert.equal(f('Банк России задействовал меры валютного контроля.'),true);
 assert.equal(f('Банк России подготовил пакет мер валютного контроля.'),false);assert.equal(f('Меры валютного контроля будут введены, если курс превысит 120.'),false);
 assert.equal(f('Введённые Западом санкции обрушили курс рубля.'),false);assert.equal(f('Пока курс около 90, валютный контроль не вводился.'),false);
 const st2=q('TurnFlow.actionStems','Ввести валютный контроль, если инфляция превысит 15%',['Инфляция превысит 15%']);assert.deepEqual(st2,['ввести','валютный','контроль']);
});
await test('Правка редактора не возвращает опровергнутое другими словами',async()=>{
 const h=(x,text)=>q('TurnFlow.editHolds',x,null,text,'RUS');const none={strike:{none:true,notExecuted:true}},pend={pending:{stems:['ввести','валютный','контроль']}},far={far:['Мелитополь']};
 assert.equal(h(none,'Ракетный удар нанесён по объектам на территории Украины, результаты уточняются.'),false);
 assert.equal(h(none,'Часть ракет перехвачена ПВО.'),false);
 assert.equal(h(none,'Удары по энергетике прекращены; пуски по ТЭЦ не проводились.'),true);
 assert.equal(h(pend,'Банк России ввёл валютный контроль.'),false);assert.equal(h(pend,'Банк России подготовил меры валютного контроля на случай, если курс превысит 120.'),true);
 assert.equal(h(far,'Войска вышли на подступы к Мелитополю.'),false);assert.equal(h(far,'Бои идут под Мелитополем.'),false);assert.equal(h(far,'Штурм продолжается.'),false);
 assert.equal(h(far,'Наступление в направлении Мелитополя продолжается, до города ещё далеко.'),true);
 assert.equal(h({},'До Львова осталось 40 км.'),false);assert.equal(h({},'До Львова осталось около 200 км.'),true);
});
await test('Расстояние до города сверяется с картой; дальний город не «на подступах»',async()=>{
 const dc=s=>q('TurnFlow.distanceClaims',s,'RUS').map(x=>x.t.name+':'+x.ok);
 assert.deepEqual(dc('Передовые части остановились в 40 км от Киева.'),['Киев:false']);assert.deepEqual(dc('До Харькова — 20 км.'),['Харьков:true']);
 assert.deepEqual(dc('ВСУ отошли на 30 км от Херсона.'),[]);assert.deepEqual(dc('Войска продвинулись на 60 км до Житомира.'),[]);
 assert.deepEqual(dc('До Одессы — 120–150 километров.'),['Одесса:false']);
 const {iss,prompt,editor}=await turn(['Наступать на Львов','Взять Одессу'],{decisions:[
  {n:1,mode:'execute',kind:'ground',goal:'Наступать на Львов',conditions:[],targets:['Львов'],groundType:'offensive'},
  {n:2,mode:'execute',kind:'ground',goal:'Взять Одессу',conditions:[],targets:['Одесса'],groundType:'offensive'}],
  results:[{n:1,ok:'успех',text:'Войска продвинулись на запад. До Львова осталось около 150 км.'},{n:2,ok:'успех',text:'Одесса взята после короткого штурма.'}],events:[]},
  x=>x.id==='r2'?'Войска вышли на подступы к Одессе, штурм продолжается.':null);
 assert.match(prompt,/1\. Львов: ~\d+ км, нужно ~\d+ дн\. с учётом штурма — за 7 дн\. не взять; за период реально продвижение ~\d+–\d+ км \(до города останется ~\d+–\d+ км\) — так и опиши, без «невыполнимо» и без других расстояний/);
 const km=J('Tempo.estimate(Front.find("Львов"),"RUS").km'),r1=iss.results.find(r=>r.n===1),r2=iss.results.find(r=>r.n===2);
 assert(km<110,'карта продвинула войска к Львову: '+km);
 assert(r1.text.includes(`Поправка движка: Львов: до города около ${km} км по карте на конец периода.`),r1.text);assert.doesNotMatch(r1.text,/150 км/);
 assert((iss.journal||[]).some(j=>j.n===1&&j.applied===`до города ~${km} км`));
 const e2=editor.find(x=>x.id==='r2');assert.deepEqual(e2.far,undefined);assert(/Одесса: войска к городу не вышли/.test(e2.rule),JSON.stringify(e2));
 assert.match(r2.text,/Одесса: до города около \d+ км — за 7 дн\. не взять, войска к нему ещё не вышли\./);assert(!r2.engineEdited,'«подступы к Одессе» отклонены');
});
await test('Кольцо объясняется как кольцо; кольцо при взятых подступах регистрируется',async()=>{
 // 2.0 beta 10: без пояса 2014 года — здесь проверяется подпись взятия союзника,
 // а ДНР за два дня у Сартаны на поясе ведёт лишь штурм.
 run('Frontage._saved={DEPTH:Frontage.DEPTH,ZONE:Frontage.ZONE};Frontage.DEPTH=0;Frontage.ZONE=0;Frontage._belt=null');
 const why=(name,status)=>run(`TurnFlow.explain({t:Front.find(${JSON.stringify(name)}),by:'RUS',need:'encircled',status:${JSON.stringify(status)}},{from:'2022-02-24',to:'2022-03-03',frontRejected:[],front:[]})`);
 assert.match(why('Одесса','inactive'),/^Одесса: кольцо вокруг города за период не замкнуто — до города около \d+ км, войска к нему ещё не вышли\.$/);
 assert.equal(why('Харьков','advancing'),'Харьков: кольцо вокруг города за период не замкнуто — бои на подступах.');
 const {iss}=await turn(['Окружить Мариуполь, в город не входить, держать кольцо'],{decisions:[{n:1,mode:'execute',kind:'ground',goal:'Окружить Мариуполь',conditions:[],targets:['Мариуполь'],from:'Новоазовск',groundType:'encircle',restrictions:[{action:'ban',targets:['Мариуполь']}]}],
  front:[{by:'DPR',place:'Сартана',type:'capture',date:'2022-02-26'},{by:'RUS',place:'Мангуш',type:'capture',date:'2022-02-27'},{by:'RUS',place:'Мариуполь',type:'encircle',date:'2022-03-03'}],
  results:[{n:1,ok:'успех',text:'Кольцо вокруг Мариуполя сомкнуто с суши.'}],events:[]});
 assert((iss.front||[]).some(f=>f.n==='Мариуполь'&&f.by==='RUS'&&f.state==='encircled'),JSON.stringify(iss.front));
 assert.match(iss.results[0].details||'',/В окружении: Мариуполь/);assert.doesNotMatch(iss.results[0].text,/Поправка движка/);
 const p=run('Game.turnPrompt("w").p');assert.match(p,/ВЗЯТЫЕ ВАШЕЙ СТОРОНОЙ \(по карте\): [^\n]*Сартана \(2022-02-26, ДНР\)[^\n]*взятие союзника не приписывай своим войскам и командирам/);
 assert.match(p,/Мангуш \(2022-02-27, ваши войска\)/);
 run('Object.assign(Frontage,Frontage._saved);Frontage._belt=null');
});
await test('Названия: «Северное крыло», «были сорваны», «Кривой Рог»; отрицания ущерба',async()=>{
 const tg=s=>q('TurnFlow.targets',s).map(t=>t.name);
 assert.deepEqual(tg('Северное крыло операции успешно заняло Купянск без масштабных разрушений.'),['Купянск']);
 assert.deepEqual(tg('Удары по мостам в Запорожье и ряду других переправ были сорваны украинской ПВО.'),['Запорожье']);
 assert.deepEqual(tg('Взять Кривой Рог к концу недели'),['Кривой Рог']);
 const dm=s=>q('Intelligence.damageClaim',s);
 assert.equal(dm('Существенных разрушений не зафиксировано.'),false);assert.equal(dm('Удары по мостам были сорваны ПВО, попаданий нет.'),false);
 assert.equal(dm('Удар не нанёс серьёзного ущерба подстанции.'),false);assert.equal(dm('НПЗ в Кременчуге уничтожен, на территории пожар.'),true);
 assert.equal(q('Intelligence.struck','Ракетный удар нанесён по объектам на территории Украины.'),true);assert.equal(q('Intelligence.struck','Удар не наносился.'),false);
 assert.match(fs.readFileSync(path.join(__dirname,'../src/corpus.js'),'utf8'),/не повод снижать оценку/);
 assert.equal(J('Corpus.report?null:null'),null);
});
console.warn=warn;
console.log(`v2_beta6: ${passed} passed`);
})().catch(e=>{console.error(e);process.exit(1);});
