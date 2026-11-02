// 2.0 beta 7: разбор шестого корпусного прогона. «Перешли к обороне Авдеевки» —
// смена образа действий, не взятие города; из предложения с частями через «;»
// вырезается только опровергнутая часть; условный приказ ловится по отдельной
// части предложения и по словам одного действия («перевести флот» — «вывод
// кораблей»); новости прошлых выпусков — факты для условий; судья без вердикта
// оценивается по своему баллу.
const assert=require('node:assert/strict'),fs=require('fs'),path=require('path');const {c,run}=require('./harness')();let passed=0;
c.CORPUS_ORDERS=[];run(fs.readFileSync(path.join(__dirname,'../src/corpus.js'),'utf8'));
const fresh=()=>run('Game.newGame("RUS","normal");G.planFirst=false;Front.ensure();Front.terr()');
async function test(name,fn){fresh();await fn();console.log('PASS',name);passed++;}
const J=s=>JSON.parse(run(`JSON.stringify(${s})`));
const mock=(ai,editor)=>{const seen={prompt:'',editor:[]};c.AI={hasKey:()=>false,call:async(k,p)=>{const sys=p.system||'';if(/интерпретатор/.test(sys))return {data:{orders:[]}};if(/рассказчик|Narrator|летопис/i.test(sys))return {data:{}};
 if(/редактор газеты/.test(sys)){const items=JSON.parse(String(p.prompt).split('ТЕКСТЫ И ФАКТЫ:\n')[1]);seen.editor.push(...items);return {data:{items:editor?items.map(x=>({id:x.id,title:null,text:editor(x)})):[]}};}
 seen.prompt=sys+'\n'+(p.prompt||'');return {data:JSON.parse(JSON.stringify(ai))};}};return seen;};
async function turn(orders,ai,editor){run(`G.drafts=${JSON.stringify(orders.map(t=>({k:'act',t})))}`);const seen=mock(ai,editor);await run('Game.runTurn("w")');return {iss:J('G.issues.at(-1)'),prompt:seen.prompt,editor:seen.editor};}
const q=(fn,...a)=>J(`${fn}(${a.map(x=>JSON.stringify(x)).join(',')})`);
(async()=>{
const warn=console.warn;console.warn=()=>{};
await test('«Перешли к обороне», «перешли в наступление» — не взятие; «перешёл под контроль» — взятие',async()=>{
 for(const s of ['Войска перешли к глухой обороне Авдеевки и Горловки','Части перешли в наступление на Херсон','Бригады перешли к штурму Мариуполя'])assert.equal(q('TurnFlow.claim',s),false,s);
 for(const s of ['Харьков перешёл под контроль российских войск','Изюм перешёл к ВСУ'])assert.equal(q('TurnFlow.claim',s),true,s);
 assert.notEqual(q('TurnFlow.clauseKind','войска перешли к глухой обороне Авдеевки и Горловки'),'captured');
});
await test('Ground-13: стоп под Донецком, юг продолжает — без ложного «штурма Авдеевки», взятая за период Чаплинка остаётся в тексте',async()=>{
 const text='Наступление на донецком фронте полностью заморожено — войска перешли к глухой обороне Авдеевки и Горловки; высвобожденные резервы южной группировки стремительно заняли Чаплинку и вышли к Херсону.';
 const {iss}=await turn(['Остановить все наступления под Донецком, но продолжать на юге'],{decisions:[{n:1,mode:'execute',kind:'ground',goal:'Стоп под Донецком, наступать на юге',conditions:[],regions:['UA-14','UA-65','UA-23'],groundType:'offensive',restrictions:[{action:'ban',targets:[],regions:['UA-14','UA-14D']}]}],results:[{n:1,ok:'успех',text}],events:[]});
 const r=iss.results[0];
 // 2.0 beta 8: Чаплинка взята в этом же периоде (на начало хода — UKR, теперь у городов
 // из взятий итога есть владелец на начало хода): утверждение верное, текст цел. Тихая
 // вырезка старого взятия проверяется в test/v2_beta8.js (Волчанск, взятый ходом раньше).
 assert.equal(r.text,text);
 assert.doesNotMatch(r.text,/Поправка движка/);
 assert.deepEqual((iss.frontBefore||[]).filter(x=>x.name==='Чаплинка').map(x=>x.owner),['UKR']);
 assert(!(iss.journal||[]).some(x=>x.kind==='claim'),JSON.stringify(iss.journal));
 assert(!(iss.contradictions||[]).some(x=>x.id==='r1'),'верное взятие не идёт к редактору');
 // Юг продолжает наступать.
 assert((iss.front||[]).some(f=>f.by==='RUS'&&/Херсон|Запорож/.test(f.n)),JSON.stringify(iss.front));
});
await test('Опровергнутая часть после «;» — вырезается она одна, редактору — только она',async()=>{
 const text='Штаб перенёс командный пункт в Белгород; передовые части взяли Харьков.';
 const {iss,editor}=await turn(['Взять Харьков'],{decisions:[{n:1,mode:'execute',kind:'ground',goal:'Взять Харьков',conditions:[],targets:['Харьков'],from:'Белгород',groundType:'offensive'}],results:[{n:1,ok:'успех',text}],events:[]});
 const r=iss.results[0];
 assert.match(r.text,/^Штаб перенёс командный пункт в Белгород\. Поправка движка: Харьков: /,r.text);
 const x=editor.find(e=>e.id==='r1');assert(x,'текст ушёл редактору');assert.deepEqual(x.refuted,['передовые части взяли Харьков.']);
 // Части без опровергнутого города нет — предложение уходит целиком, как раньше.
 assert.equal(q('TurnFlow.strip','Войска взяли Харьков; в Харькове идут бои. Остальное.',[{sentence:'Войска взяли Харьков; в Харькове идут бои.',parts:[]}]),'Остальное.');
 assert.equal(q('TurnFlow.strip','А; б; в.',[{sentence:'А; б; в.',parts:[0,2]}]),'Б.');
});
await test('Conditional-06: «начат вывод кораблей» при ждущем «перевести флот» вырезан, подготовка осталась',async()=>{
 const text='Штаб ЧФ в Севастополе подготовил графики рассредоточения и стоянки в Новороссийске; после объявления Турции о применении конвенции Монтрё начат плановый вывод части ценных кораблей.';
 const order='Если Турция закроет проливы, перевести флот в Новороссийск';
 const {iss,prompt,editor}=await turn([order],{decisions:[{n:1,mode:'execute',kind:'logistics',goal:'Перевести флот в Новороссийск',conditions:['Турция объявляет о закрытии проливов Босфор и Дарданеллы для военных кораблей']}],
  results:[{n:1,ok:'частично',text}],events:[{date:'2022-02-27',title:'Турция закрыла проливы для военных кораблей',text:'Анкара применила конвенцию Монтрё к воюющим сторонам.',tags:['TUR'],imp:3}]},x=>x.id==='r1'?'Штаб ЧФ подготовил графики стоянки в Новороссийске; после объявления Турции начат вывод кораблей.':null);
 assert.match(prompt,/1\. условие «Турция закроет проливы» засчитывается только по сохранённым фактам на начало хода/);
 const r=iss.results[0];assert.equal(iss.orderDecisions[0].pending,true);
 assert.match(r.text,/^Штаб ЧФ в Севастополе подготовил графики рассредоточения и стоянки в Новороссийске\. Поправка движка: Приказ ждёт условия «Турция объявляет о закрытии проливов Босфор и Дарданеллы для военных кораблей» и в этом периоде не исполнялся; если условие наступило в этом периоде, приказ вступит в силу со следующего хода\.$/,r.text);
 const x=editor.find(e=>e.id==='r1');assert.deepEqual(x.refuted,['после объявления Турции о применении конвенции Монтрё начат плановый вывод части ценных кораблей.']);
 assert(!r.engineEdited,'правка «начат вывод кораблей» отклонена');
 // Слова одного действия и отдельная часть предложения.
 const stems=['перевести','флот','новороссийск'];
 assert.equal(q('TurnFlow.enactedFor','После объявления Турции начат плановый вывод кораблей.',stems),true);
 assert.equal(q('TurnFlow.enactedFor','Штаб подготовил графики; корабли начали перебазирование.',stems),true);
 for(const s of ['Корабли начали подготовку к переходу в Новороссийск.','Флот будет переведён в Новороссийск, как только Турция закроет проливы.','Подготовлен план: при закрытии проливов вывод кораблей начнётся немедленно.','В Новороссийске начато строительство причалов.'])assert.equal(q('TurnFlow.enactedFor',s,stems),false,s);
 // Следующий ход: новость о закрытии проливов — факт для условия, приказ исполняется.
 const ev=J('Intent.evidence().filter(f=>f.domain==="news")');const fact=ev.find(f=>/Турция закрыла проливы/.test(f.text));assert(fact,JSON.stringify(ev.map(f=>f.text.slice(0,40))));
 assert(!ev.some(f=>/^Установлен контроль|^Продвижение:/.test(f.text)),'заметки движка о фронте — не новости');
 const next=await turn([],{decisions:[],condition_reviews:[{id:1,met:true,evidence:[fact.id],reason:'Турция объявила о закрытии проливов'}],results:[{n:1,ok:'успех',text:'Корабли ЧФ начали переход в Новороссийск.'}],events:[]});
 assert.match(next.prompt,/УСЛОВИЯ НА ПРОВЕРКУ[\s\S]*c1: приказ 1 — «Если Турция закроет проливы/);assert(next.prompt.includes(fact.id),'новость в списке фактов');
 const k=next.iss.acts.indexOf(order);assert(k>=0,JSON.stringify(next.iss.acts));assert(!next.iss.orderDecisions[k]?.pending,JSON.stringify(next.iss.orderDecisions));
 assert.doesNotMatch(next.iss.results.find(r=>r.n===k+1)?.text||'',/Поправка движка/);
});
await test('Подсказки: условие нового приказа и факты для него; «если потребуется» — не условие',async()=>{
 const pre=q('Tempo.precheck',[{k:'act',t:'Если потребуется, применить авиацию под Харьковом'},{k:'act',t:'Когда Беларусь вступит в войну, наступать на Ковель'}],7);
 assert.doesNotMatch(pre,/1\. условие/);assert.match(pre,/2\. условие «Беларусь вступит в войну» засчитывается только по сохранённым фактам/);
 assert.match(q('Intent.factsBrief',[{t:'Если Турция закроет проливы, перевести флот'}]),/^СОХРАНЁННЫЕ ФАКТЫ ДЛЯ УСЛОВИЙ НОВЫХ ПРИКАЗОВ/);
 assert.equal(q('Intent.factsBrief',[{t:'Взять Харьков'}]),'');
});
await test('Судья: вердикт вне шкалы — по баллу, пропущенный балл — не ноль',async()=>{
 c.AI={hasKey:()=>true,call:async()=>({data:{verdicts:[{id:'a',verdict:'unrated',score:10},{id:'b',verdict:'',score:6},{id:'c',verdict:'partial',score:9},{id:'d',score:null},{id:'e',verdict:'✅ ok',score:9}]}})};
 const v=await run(`Corpus.judge(${JSON.stringify(['a','b','c','d','e'].map(id=>({id,n:1,text:'x',expect:'y',result:{}})))},{})`);
 assert.deepEqual(JSON.parse(JSON.stringify(v.map(x=>x.verdict))),['ok','partial','partial','unrated','ok']);assert.equal(v[3].score,null);
});
console.warn=warn;
console.log(`v2_beta7: ${passed} tests passed`);process.exit(0);
})().catch(e=>{console.error(e);process.exit(1);});
