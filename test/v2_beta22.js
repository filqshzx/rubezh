// 2.0 beta 22: разбор партии пользователя на beta 21 (Россия, 16 выпусков до
// 9 июня). Заметка ИИ о ремонте техники ВСУ в Варшаве стала «Киев: район в
// окружении»; подписи событий в одном месте (Анкара, Москва) наезжали друг
// на друга; утверждённый план морского десанта молчал между этапами.
const assert=require('node:assert/strict');const vm=require('node:vm'),fs=require('node:fs');const {c,run}=require('./harness')();let passed=0;
c.performance=performance;vm.runInContext(fs.readFileSync(`${__dirname}/../src/map.js`,'utf8'),c);
const fresh=(tag='RUS')=>run(`Game.newGame("${tag}","normal");G.planFirst=false;Front.ensure();Front.terr()`);
async function test(name,fn){fresh();await fn();console.log('PASS',name);passed++;}
const J=s=>JSON.parse(run(`JSON.stringify(${s})`));
(async()=>{
const warn=console.warn;console.warn=()=>{};
await test('Заметка ИИ о ремонте в Варшаве не заменяется шаблоном «район в окружении»',async()=>{
 const out=J(`(()=>{const z=Zone.of;Zone.of=()=>'encircled';try{const ev=()=>({date:'2022-06-05',title:'Варшава: ремонт техники ВСУ',text:'В Варшаве и под Киевом развёрнут ремонт техники ВСУ.',tags:['POL'],imp:1,world:true});
  const a={n:16,from:'2022-06-02',to:'2022-06-09',events:[ev()],aiPlaces:true},b={n:16,from:'2022-06-02',to:'2022-06-09',events:[ev()]};
  return {a:Narrator.sanitize(a),at:a.events[0].title,b:Narrator.sanitize(b),bt:b.events[0].title};}finally{Zone.of=z;}})()`);
 assert.equal(out.a,0);assert.equal(out.at,'Варшава: ремонт техники ВСУ');
 assert.equal(out.b,1);assert.match(out.bt,/район в окружении/);
});
await test('Подписи в одном месте — одна точка с «+N», клик — список всех событий',async()=>{
 const out=J(`(()=>{MapV.W=1000;MapV.H=800;MapV.chronMode=false;MapV.markPos=l=>[l.x,l.y];
  G.issues=[{n:1,to:'2022-03-01',labels:[{title:'Анкара готовит коридоры',x:100,y:100,date:'2022-03-01'}]},{n:2,to:'2022-03-08',labels:[{title:'Анкара: переговоры',x:105,y:102,date:'2022-03-08'},{title:'Москва: заседание Совбеза',x:400,y:300,date:'2022-03-08'}]}];
  const cl=MapV.labelClusters();return {n:cl.length,lead:cl.map(q=>q.lead.l.title),more:cl.map(q=>q.items.length-1),p:MapV.pickLabel(101,101),one:MapV.pickLabel(400,301),none:MapV.pickLabel(700,700)};})()`);
 assert.equal(out.n,2);assert.deepEqual(out.lead,['Анкара: переговоры','Москва: заседание Совбеза']);assert.deepEqual(out.more,[1,0]);
 assert.ok(out.p.labelCluster);assert.equal(out.p.title,'Здесь 2 события');assert.deepEqual(out.p.list,['8 марта 2022 — Анкара: переговоры','1 марта 2022 — Анкара готовит коридоры']);
 assert.equal(out.one.title,'Москва: заседание Совбеза');assert.equal(out.one.list,null);assert.equal(out.none,null);
});
const plan=`(()=>{const w=WorldSim.ensure();w.projects.push({id:'project_2_15',owner:'RUS',title:'План подготовки морской десантной операции',goal:'десант',status:'active',index:0,spent:0,start:'2022-06-02',last:'2022-06-09',
  steps:[{title:'Траление фарватеров',days:21,elapsed:7,cost:.1,effects:[],completed:null,approved:true},{title:'Высадка',days:28,elapsed:0,cost:.1,effects:[],completed:null}]},
  {id:'p_wait',owner:'RUS',title:'Неутверждённое предложение',goal:'x',status:'waiting',proposal:true,index:0,spent:0,steps:[{title:'Шаг',days:10,elapsed:0,cost:.1,effects:[],completed:null}]},
  {id:'p_done',owner:'RUS',title:'Программа устойчивости',goal:'x',status:'completed',index:1,spent:0,steps:[{title:'Финал',days:14,elapsed:14,cost:.1,effects:[],completed:'2022-06-09'}]},
  {id:'p_ukr',owner:'UKR',title:'Чужой план',goal:'x',status:'active',index:0,spent:0,steps:[{title:'Шаг',days:10,elapsed:3,cost:.1,effects:[],completed:null}]});})()`;
await test('Ход утверждённых планов: этап, дни, остаток; без чужих и неутверждённых',async()=>{
 run(plan);const lines=J(`Answers.progress({n:16,from:'2022-06-02',to:'2022-06-09'})`);
 assert.equal(lines.length,2,JSON.stringify(lines));
 assert.match(lines[0],/морской десантной.*этап 1 из 2 «Траление фарватеров»: 7 из 21 дн\., осталось ~14 дн\.; до конца программы ~42 дн\.$/);
 assert.match(lines[1],/Программа устойчивости.*завершён этап «Финал».*выполнена полностью/);
 assert.ok(!lines.some(l=>/Чужой|Неутверждённое/.test(l)));
});
await test('Доклад советника выходит и без приказов — с блоком «Идёт по утверждённым планам»; строка для ИИ',async()=>{
 run(plan);const msg=J(`(()=>{const iss={n:16,from:'2022-06-02',to:'2022-06-09',acts:[],results:[],events:[]};Answers.report(iss,'');return G.threads.adv.msgs.at(-1);})()`);
 assert.match(msg.text,/^Доклад за период: новых приказов не было\./);assert.match(msg.text,/Идёт по утверждённым планам:\n— «План подготовки морской десантной операции»/);
 run(`WorldSim.ensure().projects=WorldSim.ensure().projects.filter(p=>p.owner!=='RUS')`);
 assert.equal(J(`Answers.report({n:17,from:'2022-06-09',to:'2022-06-16',acts:[],results:[],events:[]},'')`),null);
 run(plan);const sheet=run(`Narrator.sheet({n:16,from:'2022-06-02',to:'2022-06-09',acts:[],results:[],events:[],front:[]})`);
 assert.match(String(sheet),/ПЛАНЫ ИГРОКА В РАБОТЕ[^\n]*Траление фарватеров/);
});
console.warn=warn;console.log(`v2_beta22: ${passed}/4 passed`);process.exit(0);
})().catch(e=>{console.error(e);process.exit(1);});
