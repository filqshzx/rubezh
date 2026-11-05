const fs=require('fs'),vm=require('vm');
module.exports=function(){
 const c=vm.createContext({console,Date,Math,Set,Map,Uint8Array,Uint16Array,Int16Array,Int32Array,Float32Array,Float64Array,IMG:{},PHOTO_HINT:{},KV:{setItem(){},getItem(){return null}}});c.window=c;
 for(const f of ['geo','data','stance_data','leaders_data','front_data','terrain_data','military','frontage','surface','combat','front','infra_data','zone','infra','operations','enemyai','maneuvers','wareconomy','mood','economy','strategy','intelligence','reports','turnflow','narrator','history','deals','blockade','ledger','formations','orders','hunt','game','routes','worldsim','intent','worldprojects','experience','briefing','tempo'])vm.runInContext(fs.readFileSync(`${__dirname}/../src/${f}.js`,'utf8'),c);
 const run=s=>vm.runInContext(s,c);run('Game.init();Game.newGame("RUS","normal");G.planFirst=false;Front.ensure();Front.terr()');
 // 2.0 beta 11: ход идёт в два шага (решения → расчёт → выпуск). Тесты с одним
 // заготовленным ответом ИИ проверяют прежний ход в один вызов; два шага —
 // в test/v2_beta11.js.
 run('TurnFlow.twoStep=false');return {c,run};
};
