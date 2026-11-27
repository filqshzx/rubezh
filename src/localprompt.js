// Stage-specific instruction compaction only. Never shortens player orders,
// world state, saved facts, diplomacy or history. Cloud prompts stay unchanged.
const LocalPrompt={
 plan(sys){
  const start=sys.indexOf('Верни ТОЛЬКО JSON по схеме:\n'),end=sys.indexOf('\nРАЗБОР ПРИКАЗОВ',start);
  if(start<0||end<0)throw Error('Ollama: не удалось выделить схему решений; запрос не сокращён.');
  const schema='Верни только JSON-объект решений. Неиспользуемые поля можно не возвращать. Схемы полей:\n'+JSON.stringify({to:'YYYY-MM-DD',decisions:[{n:1,mode:'execute',kind:'ground',goal:'',targets:[],from:null,groundType:'offensive',conditions:[],operation:'start'}],plan:[{by:'RUS',axis:'',target:'',days:7,forces:'',goal:''}],condition_reviews:[],stats:[{tag:'RUS',gdp:0,gr:0,inf:0,un:0,cur:0,ap:0,st:0,why:''}],territory:[{id:'',owner:'',why:''}],contested:[{id:'',by:''}],front:[{date:'YYYY-MM-DD',place:'',region:'',lat:0,lon:0,by:'',size:'village|town|city',type:'capture|broad|encircle|landing|area|contest',from:null,width_km:null,radius_km:null,operation:'routine|breakthrough|counteroffensive'}],war_start:[{name:'',a:[],b:[]}],war_end:[{id:'',why:''}],pacts:[{parties:[],text:''}],leaders:[{tag:'',name:'',title:'',why:''}],new_countries:[{tag:'',name:'',leader:'',title:'',color:'#hex'}],elections:[{tag:'',type:'',date:'YYYY-MM-DD или null',why:''}]});
  sys=sys.slice(0,start)+schema+sys.slice(end);
  // These instructions concern only stage 2, which has its own complete rules.
  // Keep mixed decision/story paragraphs: they contain unique gameplay rules.
  // Only the standalone marker rule is entirely irrelevant to planning.
  sys=sys.split('\n').filter(line=>!line.startsWith('МЕТКИ (markers):')).join('\n');
  const editorial=sys.indexOf(' events — '),diplomacy=sys.indexOf(' messages — ',editorial);
  if(editorial>=0&&diplomacy>editorial)sys=sys.slice(0,editorial)+' Решения мира — причинные ответы на приказы и развитие сохранённых цепочек; не создавай события ради квоты. Исторические события не предопределены.'+sys.slice(diplomacy);
  // One terrain rule replaces repeated contour examples; phase-specific pace,
  // supply, city assault, landing and operation rules remain in full below.
  const a=sys.indexOf('КРИТИЧЕСКИ ВАЖНО — РЕАЛИЗМ ЛИНИИ ФРОНТА:'),b=sys.indexOf('ТЕМП ПРОДВИЖЕНИЯ',a);
  if(a>=0&&b>a)sys=sys.slice(0,a)+'ФРОНТ: естественные контуры по дорогам, рекам, лесам и городам, не прямые линии и не геометрические фигуры. Дороги М01, М02, М06, Е95, Е105, Е40 задают маршруты; леса и болота замедляют. Днепр — только по мостам (Киев, Херсон, Запорожье, Кременчуг); Донец, Десна, Ирпень задерживают продвижение. Не объявляй форсирование без подтверждения карты. Снабжение и сопротивление важнее абстрактной скорости.\n'+sys.slice(b);
  const c=sys.indexOf('ФОРМА ФРОНТА:'),d=sys.indexOf('Каждый ход на всех активных направлениях',c);
  if(c>=0&&d>c)sys=sys.slice(0,c)+'Фронт образует выступы по трассам, вогнутости в лесах/болотах, огибает обороняемые города >50 тысяч жителей.\n'+sys.slice(d);
  return sys;
 }
};
