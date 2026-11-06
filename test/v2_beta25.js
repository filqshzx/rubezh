// Названия стран не скачут, когда регионы входят в экран или выходят из него.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const c=vm.createContext({console,performance,Set,Map,Math,JSON});
vm.runInContext(fs.readFileSync(require('node:path').join(__dirname,'../src/map.js'),'utf8'),c);
vm.runInContext(`
let G={own:{},player:'A',contest:{},issues:[],marks:[]};
const Game={owner:id=>G.own[id]||({a:'A',b:'A',c:'B'})[id],cn:o=>o};
const Front={has:()=>false}; const MapGL={ok:true,render(){}}; const MapTheme={draw(){},color:()=> '#000'};
const texts=[]; const ctx={setTransform(){},clearRect(){},stroke(){},fill(){},setLineDash(){},beginPath(){},moveTo(){},lineTo(){},measureText(){return {width:1}},fillText(t,x,y){texts.push({t,x,y})}};
MapV.moving=true; MapV.ctx=ctx; MapV.cv={parentElement:{style:{}}}; MapV.dpr=1; MapV.W=100; MapV.H=100; MapV.z=10; MapV.oy=0;
MapV.items=[
 {r:{id:'a'},bb:[0,0,10,10],lb:[0,0,10,10],area:100,path:{}},
 {r:{id:'b'},bb:[10,0,20,10],lb:[10,0,20,10],area:100,path:{}},
 {r:{id:'c'},bb:[20,0,30,10],lb:[20,0,30,10],area:100,path:{}}
];
MapV.drawFront=MapV.drawWater=MapV.drawArrows=MapV.drawTowns=MapV.drawMarks=MapV.drawChronLabels=()=>{};
`,c);
const run=s=>vm.runInContext(s,c);
function location(ox){run(`MapV.ox=${ox};texts.length=0;MapV.draw()`);return JSON.parse(run(`JSON.stringify(texts.filter(x=>x.t==='A').at(-1))`));}
const left=location(0),right=location(-100);assert.equal(left.x,100);assert.equal(right.x,0);assert.equal(left.x-0,right.x-(-100));assert.equal(left.y,right.y);
console.log('PASS подпись остаётся в одной точке страны при смене видимых регионов');
run(`G.own.b='B'`);const changed=location(0);assert.equal(changed.x,50);assert.equal(run('MapV.countryLabels().B.x'),20);
run(`delete G.own.b`);assert.equal(location(0).x,100);
console.log('PASS изменение владельца и возврат территории обновляют подписи');
run(`G={own:{b:'B'},player:'A',contest:{},issues:[],marks:[]}`);assert.equal(location(0).x,50);
console.log('PASS другая партия не использует кэш предыдущей');
run(`G.own={};MapGL.ok=false`);assert.equal(location(0).x,100);assert.equal(location(-100).x,0);
console.log('PASS стабильные подписи работают и в 2D');
