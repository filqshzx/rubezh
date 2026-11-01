// Набор приказов 2.0: файл корпуса, план партий, прогон без порчи партии,
// судья и отчёт. ИИ — заглушка; настоящий прогон делает игрок в настройках.
const assert=require('node:assert/strict'),fs=require('fs'),path=require('path');const {c,run}=require('./harness')();
const orders=JSON.parse(fs.readFileSync(path.join(__dirname,'corpus/orders.json'),'utf8'));
(async()=>{
 // Файл: не меньше 100 приказов, уникальные id, понятные ожидания, много категорий.
 assert(Array.isArray(orders)&&orders.length>=100,'в корпусе '+orders.length+' приказов');
 assert.equal(new Set(orders.map(o=>o.id)).size,orders.length,'id уникальны');
 assert.equal(new Set(orders.map(o=>o.text.trim().toLowerCase())).size,orders.length,'тексты не повторяются');
 for(const o of orders){assert(o.id&&o.cat&&o.text&&o.expect,JSON.stringify(o));assert(!o.side||['RUS','UKR'].includes(o.side),o.id);}
 assert(new Set(orders.map(o=>o.cat)).size>=10,'категорий не меньше 10');
 // Модуль: тот же порядок загрузки, что в сборке (данные корпуса — константа).
 c.CORPUS_ORDERS=orders;run(fs.readFileSync(path.join(__dirname,'../src/corpus.js'),'utf8'));
 const own=orders.filter(o=>!o.side||o.side==='RUS').length;
 assert.equal(run('Corpus.list().length'),own,'приказы другой стороны отфильтрованы');
 const plan=run('Corpus.plan({limit:10,batch:4})');assert.equal(plan.orders.length,10);
 // Приказ на весь фронт (solo) идёт отдельным ходом, остальные — полными партиями.
 const solo=plan.orders.filter(o=>o.solo).map(o=>o.id);assert(solo.length>=1,'в первых десяти есть приказ на весь фронт');
 assert.equal(plan.batches.flat().length,10);for(const b of plan.batches)if(b.some(o=>o.solo))assert.equal(b.length,1,'solo-приказ один в партии');
 assert.equal(JSON.stringify(plan.batches.filter(b=>!b[0].solo).map(b=>b.length)),JSON.stringify((n=>{const out=[];for(let i=0;i<n;i+=4)out.push(Math.min(4,n-i));return out;})(10-solo.length)));
 const cat=run('Corpus.cats()[0]');c.cat=cat;assert(run('Corpus.plan({cats:[cat]}).orders.every(o=>o.cat===cat)'));
 // Прогон: заглушка ИИ отвечает на основной вызов и на судью.
 c.calls={main:0,judge:0,other:0};
 c.AI={hasKey:()=>true,call:async(k,p)=>{
  if(/тестировщик/.test(p.system)){c.calls.judge++;const ids=[...p.prompt.matchAll(/"id":"([^"]+)"/g)].map(m=>m[1]);return {data:{verdicts:ids.map((id,i)=>({id,verdict:i%3===0?'ok':i%3===1?'partial':'fail',score:i%3===0?9:5,problems:i%3===2?['мир не отреагировал']:[],note:'проверено'}))}};}
  if(/РАЗБОР ПРИКАЗОВ/.test(p.system+p.prompt)){c.calls.main++;return {model:'mock',data:{headline:'Тестовая неделя',front:[],events:[{title:'Мир реагирует',text:'Правительства обсуждают решения.'}],results:[1,2,3,4].map(n=>({n,ok:'частично',text:'Приказ принят, исполнение идёт.'}))}};}
  c.calls.other++;return {data:{}};}};
 const before=run('JSON.stringify(G)');c.progress=[];
 const warn=console.warn;console.warn=()=>{};
 const rep=await run('Corpus.run({limit:6,batch:3},t=>progress.push(t))');
 console.warn=warn;
 assert.equal(run('JSON.stringify(G)'),before,'партия игрока не изменилась');
 assert.equal(run('Store.paused'),false,'автосохранение снова включено');
 assert.equal(run('TurnFlow.running'),false);
 const nb=run('Corpus.plan({limit:6,batch:3}).batches.length');assert(nb>=2);
 assert.equal(c.calls.main,nb,'по одному основному вызову на партию');assert.equal(c.calls.judge,nb,'судья — по разу на партию');
 assert.equal(rep.rows.length,6);assert(rep.rows.every(r=>['ok','partial','fail'].includes(r.verdict)),JSON.stringify(rep.rows.map(r=>r.verdict)));
 assert(rep.rows.every(r=>r.result&&typeof r.result.text==='string'),'у каждого приказа есть итог хода');
 assert(c.progress.some(t=>t.includes('Партия 1/'+nb))&&c.progress.some(t=>/оценка судьи/.test(t)));
 const s=run('Corpus.summary(Corpus.last)');assert.equal(s.total,6);assert.equal(s.ok+s.partial+s.fail+s.unrated,6);
 const md=run('Corpus.markdown(Corpus.last)');assert.match(md,/^# Рубеж — прогон набора приказов/);for(const r of rep.rows)assert(md.includes(r.id),r.id);
 // Ошибка хода не роняет прогон: партия помечается провалом, игра восстановлена.
 c.AI.call=async(k,p)=>{if(/тестировщик/.test(p.system))return {data:{verdicts:[]}};throw Error('network');};
 const bad=await run('Corpus.run({limit:2,batch:2})');
 assert.equal(run('JSON.stringify(G)'),before);assert(bad.rows.every(r=>r.verdict==='fail'&&/network/.test(r.problems[0])),JSON.stringify(bad.rows));assert.equal(run('Store.paused'),false);
 // Остановка: следующая партия не начинается.
 c.AI.call=async(k,p)=>{if(/тестировщик/.test(p.system))return {data:{verdicts:[]}};c.vmStop();return {model:'mock',data:{front:[]}};};
 c.vmStop=()=>run('Corpus.stopped=true');
 const stopped=await run('Corpus.run({limit:6,batch:2})');assert.equal(stopped.rows.length,2,'текущая партия доигрывается, новых нет');assert.equal(run('JSON.stringify(G)'),before);
 console.log('corpus: file, plan, isolated run, judge, report, failure and stop passed');
})().catch(e=>{console.error(e);process.exit(1);});
