const {run}=require('./harness')();
console.log(JSON.stringify(run(`(()=>{
 const t=Front.find('Мариуполь'),near=Front.F.towns.filter(q=>Front.km([q[1],q[2]],[t.lon,t.lat])<20).map(q=>q.slice(0,4));
 const siege=Front.capture(t,'RUS',null,{type:'encircle',from:'Новоазовск'});const take=Front.capture(t,'RUS',null,{from:'Новоазовск'});const rec=new Set();Front.pockets(rec);
 const cells=[];for(let i=0;i<Front.own.length;i++){if(Front.km(Front.cellLL(i),[t.lon,t.lat])<18&&G.front.tags[Front.own[i]]==='UKR')cells.push({i,ll:Front.cellLL(i),terrain:Front.T[i],guard:Front.cityMask()[i],pass:Front.pass(i)});}
 return {t,near,siege:siege?.state,take:take?.state,remaining:cells};
})()`),null,2));
