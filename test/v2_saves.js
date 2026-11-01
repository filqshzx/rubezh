// Старые сохранения 1.x загружаются в 2.0 и проходят ход одним вызовом ИИ
// (заглушка с разбором приказов, замыслом и ложным заявлением о взятии).
const assert=require('node:assert/strict'),fs=require('fs'),path=require('path');const {c,run}=require('./harness')();
const saves=['rubezh_RUS_2022-03-10.json','rubezh_RUS_2022-05-21_original.json','rubezh_RUS_2022-08-03.json','rubezh_RUS_2023-10-26.json'];
(async()=>{
 const warn=console.warn;console.warn=()=>{};
 for(const f of saves){
  c.saved=fs.readFileSync(path.join(__dirname,'../saves',f),'utf8');run('Store.importText(saved)');
  const date=run('G.date'),issues=run('G.issues.length');let calls=0;
  run('G.drafts=[{k:"act",t:"Наступать на Харьков"},{k:"act",t:"Как оценивают наши потери?"}]');
  c.AI={hasKey:()=>true,call:async(k,p)=>{calls++;
   if(/РАЗБОР ПРИКАЗОВ/.test(p.system+p.prompt))return {model:'mock',data:{decisions:[{n:1,mode:'execute',kind:'ground',goal:'Харьков',targets:['Харьков'],conditions:[],operation:'start',groundType:'offensive'},{n:2,mode:'question',kind:'initiative',goal:'Оценка потерь',conditions:[]}],plan:[{by:'RUS',axis:'Харьковское',target:'Харьков'},{by:'UKR',axis:'контрудар',target:'Изюм'}],headline:'Неделя боёв',front:[],events:[{title:'Падение Харькова',text:'Российские войска взяли Харьков. Обороняющиеся отступили.',tags:['RUS']}],results:[{n:1,ok:'успех',text:'Харьков взят.'},{n:2,ok:'успех',text:'Потери оцениваются как умеренные.'}]}};
   return {model:'mock',data:{}};}};
  const t0=Date.now();const iss=await run('TurnFlow.run("w")');const ms=Date.now()-t0;
  assert.equal(run('G.issues.length'),issues+1,f);assert(run('G.date')>date,f);
  const kharkiv=run('Combat.state(Front.find("Харьков"),"RUS",{}).status');
  if(kharkiv!=='captured'){assert(!iss.events.some(e=>/^Падение Харькова$/.test(e.title)),f+': ложный заголовок остался');assert((iss.journal||[]).some(j=>j.what==='Харьков'),f+': нет записи в журнале');}
  assert(iss.results.length>=2,f);assert(calls<=3,f+': вызовов ИИ '+calls);
  assert(!/undefined|NaN|\[object Object\]/.test(JSON.stringify([iss.head,iss.events.map(e=>[e.title,e.text]),iss.results.map(r=>[r.text,r.details])])),f+': служебный мусор в текстах');
  console.log(`  ${f}: ${date} → ${run('G.date')}, ход ${ms} мс, вызовов ИИ ${calls}, Харьков: ${kharkiv}, поправок ${(iss.journal||[]).length}`);
 }
 console.warn=warn;console.log('v2 saves: old saves load and play a single-call turn');
})().catch(e=>{console.error(e);process.exit(1);});
