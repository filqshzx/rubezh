// Reachability on the SAME four-neighbour control grid used by combat.
// A land connection is not proof of rail capacity, sea access or a person's location.
const Routes={
 gateways:['POL','SVK','HUN','ROU','MDA'],
 network(tag='UKR'){
  Front.ensure();const F=Front,side=F.side(tag),n=F.own.length,component=new Int32Array(n).fill(-1),groups=[];
  const allowed=i=>F.pass(i)&&side.has(G.front.tags[F.own[i]]);
  for(let i=0;i<n;i++)if(component[i]<0&&allowed(i)){
   const id=groups.length,cells=[i];component[i]=id;
   for(let h=0;h<cells.length;h++)for(const j of F.N4(cells[h]))if(component[j]<0&&allowed(j)){component[j]=id;cells.push(j);}
   groups.push({id,cells:cells.length,gateways:[]});
  }
  const countries=this.gateways.filter(t=>!Game.enemies(tag).includes(t));
  for(const country of countries)for(const i of F.border[country]||[]){const id=component[i];if(id>=0&&!groups[id].gateways.includes(country))groups[id].gateways.push(country);}
  return {component,groups};
 },
 inspect(tag='UKR',places){
  const net=this.network(tag),towns=(places||['Киев','Львов','Харьков','Днепр','Одесса','Запорожье']).map(n=>Front.find(n)).filter(Boolean),rows=[];
  for(const t of towns){const i=Combat.anchor(t),id=i>=0?net.component[i]:-1,g=id>=0?net.groups[id]:null;
   const gateways=g?.gateways||[],deliveryGateways=gateways.filter(t=>t!=='MDA');
   rows.push({place:t.name,owner:i>=0?G.front.tags[Front.own[i]]:null,status:g?(gateways.length?'connected':'cut'):'not_controlled',gateways,deliveryGateways,component:id,population:t.pop||1});
  }
  const owned=rows.filter(r=>r.status!=='not_controlled'),weight=owned.reduce((s,r)=>s+r.population,0);
  return {date:G.date,tag,scope:'land',rows,reachableShare:weight?owned.reduce((s,r)=>s+(r.deliveryGateways.length?r.population:0),0)/weight:0,assumptions:'Для материальной помощи сценарий использует входы POL, SVK, HUN, ROU; транзит MDA не подтверждён. Доля доступности взвешена по населению шести контрольных городов, это игровая оценка, не тоннаж.',limitations:'Связность по контролируемым клеткам, не пропускная способность дорог. Морские и воздушные маршруты не подтверждены. Это не проверка положения или задержания людей.'};
 },
 brief(){const r=this.inspect();return 'ПРОВЕРЕННЫЕ СУХОПУТНЫЕ СВЯЗИ С ВНЕШНЕЙ ГРАНИЦЕЙ: '+JSON.stringify(r)+'\nНе утверждай, что все пути открыты или закрыты, вопреки этим строкам. Отрезание одного района не означает окружение всей страны. Доставка на запад страны и доставка из него в другой район — разные результаты.';}
};
