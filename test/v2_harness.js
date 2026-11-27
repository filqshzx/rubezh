const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');

module.exports=function(){
 const values=new Map();
 const c=vm.createContext({
  console,Date,Math,JSON,Set,Map,WeakMap,WeakSet,
  Uint8Array,Uint16Array,Int16Array,Int32Array,Float32Array,Float64Array,
  IMG:{},PHOTO_HINT:{},
  KV:{
   getItem:k=>values.has(k)?values.get(k):null,
   setItem:(k,v)=>values.set(k,String(v)),
   removeItem:k=>values.delete(k)
  }
 });
 c.window=c;c.globalThis=c;
 for(const f of ['geo','data','leaders_data','front_data','game','aiworld','turnflow','deals'])
  vm.runInContext(fs.readFileSync(path.join(__dirname,'../src',f+'.js'),'utf8'),c,{filename:f+'.js'});
 const run=s=>vm.runInContext(s,c);
 Object.assign(c,{
  AIWorld:run('AIWorld'),Game:run('Game'),Store:run('Store'),TurnFlow:run('TurnFlow'),Deals:run('Deals'),D:run('D')
 });
 run('Game.init();Game.newGame("RUS","normal")');
 return {c,run,values};
};
