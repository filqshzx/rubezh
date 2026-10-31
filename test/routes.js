const assert=require('node:assert/strict'),fs=require('fs'),path=require('path');const {run,c}=require('./harness')();
assert.equal(run('Routes.inspect().rows.find(r=>r.place==="Киев").status'),'connected');
c.saved=JSON.parse(fs.readFileSync(path.join(__dirname,'../saves/rubezh_RUS_2022-07-07.json'),'utf8'));run('G=saved;TurnFlow.reset()');
const state=run('JSON.stringify(G)'),r=run('Routes.inspect()');assert.equal(run('JSON.stringify(G)'),state,'route inspection must not mutate save');
const kyiv=r.rows.find(r=>r.place==='Киев'),lviv=r.rows.find(r=>r.place==='Львов');
assert.notEqual(kyiv.component,lviv.component);assert.ok(!kyiv.gateways.includes('POL'));assert.ok(kyiv.gateways.includes('MDA'));
assert.equal(kyiv.deliveryGateways.length,0);assert.ok(lviv.deliveryGateways.includes('POL'));
// Completely close actual frontier cells; no minimum aid floor can bypass closure.
run(`for(const t of Routes.gateways)for(const i of Front.border[t]||[])if(Front.pass(i))Front.own[i]=Front.ti('RUS');Front.save()`);
assert.equal(run('Routes.inspect().reachableShare'),0);assert.equal(run('WarEconomy.aidAmount()'),0);
// One controlled border cell only connects its own isolated component.
run(`globalThis.gate=[...Front.border.POL].find(i=>Front.pass(i));Front.own[gate]=Front.ti('UKR');Front.save()`);
assert.equal(run('Routes.inspect().rows.find(r=>r.place==="Киев").deliveryGateways.length'),0);
assert.ok(run('Routes.network().groups.some(g=>g.gateways.includes("POL"))'));
console.log('routes: original save, distinct components, unknown transit, complete closure, isolated gateway passed');
