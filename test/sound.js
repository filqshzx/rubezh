const fs=require('fs'),vm=require('vm'),assert=require('assert');
let starts=0,stops=0,writes=0,buffers=0;
const param=()=>({value:0,cancelScheduledValues(){},setValueAtTime(v){this.value=v;},linearRampToValueAtTime(){},exponentialRampToValueAtTime(){}});
class AudioContext{
 constructor(){this.state='running';this.currentTime=10;this.destination={};}
 createGain(){return {gain:param(),connect(){},disconnect(){}};}
 createOscillator(){throw Error('Synthetic tones are no longer used');}
 createBufferSource(){buffers++;return {connect(){},disconnect(){},start(){starts++;},stop(){stops++;}};}
 resume(){this.state='running';return Promise.resolve();}
}
const document={hidden:false,addEventListener(){}};
const context=vm.createContext({window:{AudioContext,addEventListener(){}},document,KV:{getItem(){return '{}';},setItem(){writes++;}},console});
vm.runInContext(fs.readFileSync(require('path').join(__dirname,'../src/sound.js'),'utf8')+'\nthis.Sound=Sound;',context);
const S=context.Sound,event=text=>({events:[{title:'Сводка',text}]});let checks=0;
function check(fn){fn();checks++;}
check(()=>{S.init();assert.equal(S.ctx,null);assert.equal(S.play('turn'),false);});
check(()=>{S.unlock();assert(S.ctx);for(const k of ['turn','paper','complete','click','message','error','impact'])S.sampleBuffers[k]={duration:k==='turn'?1.65:.3};assert(S.play('turn'));assert.equal(starts,1);assert.equal([...S.voices][0].source,'sample');});
check(()=>assert.equal(S.play('turn'),false));
check(()=>assert(S.massAttack(event('Нанесён массированный ракетный удар.'))));
check(()=>assert(S.massAttack(event('Массовая атака дронов: атакованы объекты.'))));
for(const text of ['Рекомендуем нанести массированный ракетный удар.','Ожидается массированная ракетная атака.','Массированный ракетный удар не был нанесён.','Массированный ракетный удар предотвращён.','Учебная тревога: нанесён массированный ракетный удар.','Нанесён одиночный ракетный удар.'])check(()=>assert(!S.massAttack(event(text)),text));
check(()=>assert(!S.massAttack({results:[{text:'Нанесён массированный ракетный удар.'}],marks:['old']})));
check(()=>assert(S.massAttack({events:[],strikes:[{mass:true,attempted:true}]})));
check(()=>assert(!S.massAttack({strikes:[{mass:true,error:'Нет цели'}]})));
check(()=>{S.alarmBuffer={duration:12};S.ctx.currentTime+=10;const issue=event('Нанесён массированный ракетный удар.');S.turn(issue);assert.equal(S.voices.size,1);assert.equal([...S.voices][0].source,'recording');assert.equal(buffers,2);const n=starts;S.ctx.currentTime+=20;S.turn(issue);assert.equal(starts,n);});
check(()=>{S.configure({alerts:false});assert.equal(S.voices.size,0);assert.equal(S.play('alarm'),false);});
check(()=>{S.ctx.currentTime+=10;S.play('message');assert(S.voices.size>0);S.configure({enabled:false});assert.equal(S.voices.size,0);assert.equal(S.master.gain.value,0);assert.equal(S.play('message'),false);});
check(()=>{S.configure({enabled:true,volume:200});assert.equal(S.cfg.volume,100);S.configure({volume:-5});assert.equal(S.cfg.volume,0);assert.equal(S.play('click'),false);});
check(()=>{S.configure({volume:30});document.hidden=true;assert.equal(S.play('complete'),false);document.hidden=false;});
check(()=>{S.ctx.state='suspended';assert.equal(S.play('click'),false);S.unlock();assert.equal(S.ctx.state,'running');});
check(()=>{S.stop();assert.equal(S.voices.size,0);assert(writes>0&&stops>0);});
(async()=>{
 let resolve;S.alarmBuffer=null;S.loadAlarm=()=>new Promise(r=>{resolve=r;});S.configure({alerts:true});S.ctx.currentTime+=20;S.play('alarm');assert(S.pendingAlarm);S.stop();resolve({duration:12});await Promise.resolve();assert(!S.pendingAlarm&&S.voices.size===0);checks++;
 S.ctx.currentTime+=20;S.play('alarm');S.configure({alerts:false});resolve({duration:12});await Promise.resolve();assert(S.voices.size===0&&!S.pendingAlarm);checks++;
 console.log(checks+' sound checks passed');
})().catch(e=>{console.error(e);process.exitCode=1;});
