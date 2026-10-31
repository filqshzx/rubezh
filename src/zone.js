// Где находится объект относительно войны: тыл, прифронтовая полоса, линия
// фронта, окружение или территория под контролем противника. От зоны зависят
// ремонт, стройка и тексты газеты.
const Zone={
 FRONT_KM:25,NEAR_KM:80,
 _cache:null,
 // Расстояние (км) от каждой клетки до ближайшей клетки противника стороны tag.
 field(tag){
  const F=Front,rev=Combat.revision,key=tag+'|'+rev;
  if(this._cache&&this._cache.g===G&&this._cache.key===key)return this._cache;
  const side=F.side(tag),en=new Set(Game.enemies(tag)),n=F.own.length,dist=new Float32Array(n).fill(Infinity),q=[],tg=G.front.tags;
  for(let i=0;i<n;i++)if(F.own[i]!==255&&en.has(tg[F.own[i]])){dist[i]=0;q.push(i);}
  for(let h=0;h<q.length;h++){const i=q[h],a=F.cellLL(i);for(const j of F.N4(i)){const d=dist[i]+F.km(a,F.cellLL(j));if(d<=this.NEAR_KM+5&&d+1e-6<dist[j]){dist[j]=d;q.push(j);}}}
  const sup=Combat.supply(side,tag,false);
  return this._cache={g:G,key,dist,sup,side};
 },
 // point: {lon,lat}; tag: чья это точка по замыслу (владелец объекта).
 of(point,tag){
  if(!point||!Number.isFinite(+point.lon)||!Number.isFinite(+point.lat)||typeof Front==='undefined')return 'rear';
  if(!Front.war()||!Game.enemies(tag).length)return 'rear';
  Front.ensure();const c=Front.cellOf(+point.lon,+point.lat);if(c<0)return 'rear';
  const f=this.field(tag),owner=G.front.tags[Front.own[c]];
  if(Front.own[c]===255)return 'rear';
  if(!f.side.has(owner))return Game.enemies(tag).includes(owner)?'occupied':'rear';
  if(f.sup[c]!==1)return 'encircled';
  return f.dist[c]<=this.FRONT_KM?'frontline':f.dist[c]<=this.NEAR_KM?'nearfront':'rear';
 },
 km(point,tag){if(typeof Front==='undefined'||!Front.war())return null;Front.ensure();const c=Front.cellOf(+point.lon,+point.lat);if(c<0)return null;const d=this.field(tag).dist[c];return Number.isFinite(d)?Math.round(d):null;},
 // Темп ремонта и стройки: в окружении и под чужим контролем работы нет.
 rate(z){return {rear:1,nearfront:.7,frontline:.3,encircled:0,occupied:0}[z]??1;},
 word(z){return {rear:'тыл',nearfront:'прифронтовая полоса',frontline:'зона боёв',encircled:'окружение',occupied:'под контролем противника'}[z]||'тыл';},
 repairText(z,long){
  if(z==='encircled')return 'Район в окружении: восстановление невозможно, пока не прорвана блокада.';
  if(z==='occupied')return 'Район под контролем противника; восстанавливать некому.';
  if(z==='frontline')return 'Объект в зоне боёв: ремонт возможен только урывками, под обстрелами.';
  if(z==='nearfront')return long?'Потребуются длительные работы; близость фронта их замедлит.':'Ремонт начат, но близость фронта замедляет работы.';
  return long?'Потребуются длительные восстановительные работы.':'Ремонтные службы приступают к восстановлению.';
 }
};
