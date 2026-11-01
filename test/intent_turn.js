const assert=require('node:assert/strict');const {run,c}=require('./harness')();
(async()=>{
 run(`G.procs=[];G.drafts=[{k:'act',t:'Учредить награду за поиск пропавшего человека'}]`);
 let calls=0;
 c.AI={hasKey:()=>false,call:async(k,p)=>{calls++;if(p.system.includes('интерпретатор'))return {data:{orders:[{n:1,mode:'execute',kind:'initiative',goal:'Поиск пропавшего человека',actors:['RUS'],conditions:[],next:'Собрать сведения'}]}};assert.ok((p.system+p.prompt).includes('РАЗБОР ПРИКАЗОВ'));return {data:{decisions:[{n:1,mode:'execute',kind:'initiative',goal:'Поиск пропавшего человека',actors:['RUS'],conditions:[],next:'Собрать сведения'}],assignment_reports:[{n:1,status:'in_progress',text:'Объявлен сбор сведений.',facts:[{domain:'administrative',actor:'RUS',text:'Открыт приём сведений о пропавшем.'}]}],processes:[{owner:'RUS',order_n:1,title:'Завод поиска',status:'active'}]}};}};
 await run('Game.runTurn("w")');
 assert.equal(calls,1,'2.0: один основной вызов — разбор приказов внутри него');assert.equal(run('G.assignments.length'),1);assert.equal(run('G.procs.some(p=>p.title==="Завод поиска")'),false);assert.equal(run('G.acts.at(-1).decision.kind'),'initiative');
 run('G=JSON.parse(JSON.stringify(G));TurnFlow.reset()');
 c.AI.call=async(k,p)=>{assert.ok(p.prompt.includes('Открыт приём сведений'));return {data:{assignment_reports:[{id:run('G.assignments[0].id'),status:'completed',text:'Поиск завершён, личность установлена.'}]}};};
 await run('Game.runTurn("w")');assert.equal(run('G.assignments[0].status'),'completed');assert.ok(run('G.issues.at(-1).events.some(e=>e.assignmentId)'));
 run('G.drafts=[{k:"act",t:"Нестандартное поручение"}]');c.AI.call=async()=>({data:{orders:[]}});
 await run('Game.runTurn("w")'); // неполный разбор не уронил ход: поручение ушло свободным путём
 assert.ok(run('G.assignments.some(r=>r.source==="Нестандартное поручение")'));
 // «После обстрела — ввод войск»: условие описывает действия самого игрока.
 // Ядро срезает его при разборе — приказ исполняется сразу, не ждёт сам себя.
 run('G.acts=[];G.drafts=[{k:"act",t:"После тщательного обстрела Украины начать немедленный ввод российских войск"}]');
 c.AI={hasKey:()=>false,call:async(k,p)=>p.system.includes('интерпретатор')?{data:{orders:[{n:1,mode:'execute',kind:'ground',goal:'Ввод войск после обстрела',conditions:['После тщательного обстрела Украины'],actors:['RUS'],operation:'start',groundType:'offensive',targets:[],regions:[],whole_front:true}]}}:{data:{front:[],events:[]}}};
 await run('Game.runTurn("w")');
 assert.ok(run('G.acts.slice(-1)[0].decision.conditions.length===0'),'условие-действие игрока снято ядром');
 assert.ok(run('(G.strategy?.operations||[]).some(o=>o.status==="active"&&o.kind!=="war")'),'ввод войск исполняется без ожидания');
 // Старая зависшая запись (как в сейве пользователя): разряжается ядром со
 // следующего хода даже без сохранённого плана географии.
 run('G.acts=[];G.drafts=[];G.strategy=null;G.assignments=[{id:"legacy",source:"После тщательного обстрела немедленно ввести российские войска",mode:"execute",kind:"ground",goal:"Наступать",created:"2022-02-24",date:G.date,status:"pending",report:"",history:[],facts:[],authorization:{v:1,source:"После тщательного обстрела немедленно ввести российские войска",mode:"execute",kind:"ground",goal:"Наступать",actors:["RUS"],conditions:["после тщательного обстрела"],prerequisites:[],operation:"start",next:"",amount:1}}];');
 await run('Game.runTurn("w")');
 assert.ok(run('G.assignments.find(r=>r.id==="legacy").dispatched'),'зависшая запись разряжена ядром');
 assert.ok(run('(G.strategy?.operations||[]).some(o=>o.status==="active"&&o.kind!=="war")'),'приказ исполняется по тексту');
 console.log('intent_turn: single-call turn flow, saved contract, process rejection, reload, continuation, rollback and condition deadlock passed');
})().catch(e=>{console.error(e);process.exitCode=1});
