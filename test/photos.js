const assert=require('assert'),fs=require('fs'),vm=require('vm'),path=require('path');let passed=0;
const root=path.join(__dirname,'..');
const manifest=JSON.parse(fs.readFileSync(path.join(root,'src','media','manifest.json'),'utf8').replace(/^\uFEFF/,''));
const c=vm.createContext({console,Date,Math,Set,Map,Uint8Array,Uint16Array,Int16Array,Int32Array,Float32Array,Float64Array,IMG:{},PHOTO_HINT:{},KV:{setItem(){},getItem(){return null}},localStorage:{getItem(){return null},setItem(){}},location:{search:''},window:null});
c.window=c;c.PRESENTATION_ASSETS={photos:manifest};
for(const f of ['geo','data','front_data','terrain_data','military','frontage','surface','combat','front','operations','enemyai','maneuvers','economy','strategy','intelligence','reports','turnflow','game','intent','worldprojects','experience'])vm.runInContext(fs.readFileSync(path.join(root,'src',f+'.js'),'utf8'),c);
const run=s=>vm.runInContext(s,c);
run('Game.init();Game.newGame("RUS","normal");Front.ensure();Front.terr()');
function test(name,fn){fn();passed++;console.log('PASS',name);}
const pick=(text,seed=1)=>run('Experience.pickPhoto('+JSON.stringify(text)+',new Set(),'+seed+')');

test('Каждое фото каталога существует и имеет лицензию',()=>{
 const keys=Object.keys(manifest);
 assert(keys.length>=100,'ожидалось не меньше 100 снимков');
 for(const [key,p] of Object.entries(manifest)){
  assert(fs.existsSync(path.join(root,'src','media',p.file)),'нет файла '+p.file);
  assert(p.title&&p.author&&p.license&&p.source,'неполные данные '+key);
  assert(p.licenseUrl||/Public domain|Attribution/i.test(p.license),'нет ссылки на лицензию '+key);
 }
});

test('Предмет важнее города: удар по НПЗ показывает топливный объект',()=>{
 const k=pick('Удар по Кременчугскому НПЗ: пожар на нефтеперерабатывающем заводе');
 assert.equal(manifest[k].theme,'fuel');
});

test('Блэкаут важнее города',()=>{
 const k=pick('Блэкаут в Харькове: обесточены районы и подстанции');
 assert.equal(manifest[k].theme,'blackout');
});

test('Удар по энергетике показывает энергетику или отключение',()=>{
 const k=pick('Удар по ТЭЦ, веерные отключения в городе');
 assert(['energy','blackout'].includes(manifest[k].theme));
});

test('Темы распознаются по смыслу события',()=>{
 assert.equal(manifest[pick('Саммит НАТО: новые поставки вооружения')].theme,'politics');
 assert.equal(manifest[pick('Порт Одессы возобновил отгрузку зерна')].theme,'port');
 assert(['rail','bridge'].includes(manifest[pick('Разрушен мост, движение поездов остановлено')].theme));
 assert.equal(manifest[pick('Гуманитарная помощь и эвакуация жителей')].theme,'aid');
 assert.equal(manifest[pick('Завод возобновил производство')].theme,'economy');
});

test('Без совпадений нет случайной несвязанной фотографии',()=>{
 assert.equal(pick('Совершенно нейтральное сообщение без ключевых слов'),null);
});

test('Повтор текста даёт тот же кадр, соседний выпуск — другой',()=>{
 const a=pick('Удар по НПЗ в Кременчуге'),b=pick('Удар по НПЗ в Кременчуге');
 assert.equal(a,b);
 const issue={n:5,events:[{title:'Удар по НПЗ в Кременчуге',text:'Пожар на заводе.',imp:3}]};
 const next={n:6,events:[{title:'Удар по НПЗ в Кременчуге',text:'Пожар на заводе.',imp:3}]};
 c.issue=issue;c.next=next;
 run('Experience.decorate(issue);G.issues.push(issue);Experience.decorate(next)');
 assert.notEqual(issue.events[0].illustration,next.events[0].illustration);
});

test('В одном выпуске две заметки не получают одну фотографию',()=>{
 const issue={n:7,events:[
  {title:'Удар по НПЗ',text:'Пожар на нефтебазе.',imp:3},
  {title:'Ещё удар по НПЗ',text:'Горят резервуары.',imp:3}
 ]};
 c.i7=issue;run('Experience.decorate(i7)');
 const keys=issue.illustrationKeys;
 assert.equal(new Set(keys).size,keys.length);
});

test('Санкции не получают фото блэкаута',()=>{
 const k=pick('Запад вводит новые санкции: заморозка активов ЦБ и отключение банков от SWIFT');
 assert.notEqual(manifest[k].theme,'blackout','отключение банков — не отключение света');
 assert.equal(manifest[k].theme,'politics');
 const k2=pick('Введён очередной пакет санкций. Ограничения касаются финансов и экспорта.');
 assert.notEqual(manifest[k2].theme,'port','экспорт — не порт');
});

test('Тип события важнее места: окружение Мариуполя — военный кадр',()=>{
 const k=pick('Манёвр под Мариуполем: группировка замкнула кольцо окружения. Жители города остаются в подвалах.');
 assert(['army','ruins','rail'].includes(manifest[k].theme),manifest[k].theme);
 const k2=pick('Штурм Мариуполя продолжается, бои идут в районе Азовстали');
 assert(['army','ruins'].includes(manifest[k2].theme),manifest[k2].theme);
});
test('Переговоры в городе не получают фото улицы',()=>{
 const k=pick('Переговоры в Стамбуле: делегации обсудили гуманитарные коридоры');
 assert(['politics'].includes(manifest[k].theme),manifest[k].theme);
});
test('Сторона снимка совпадает со стороной заметки',()=>{
 const k=pick('ВС РФ продолжают наступление: группировка войск продвинулась к Изюму');
 assert(k,'нужен кадр');assert.notEqual(manifest[k].side,'UKR',k);
 const k2=pick('ВСУ удерживают позиции под Харьковом, бригада отразила штурм');
 assert(k2);assert.notEqual(manifest[k2].side,'RUS',k2);
 const k3=pick('Бои у Мариуполя: штурм кварталов продолжается');
 assert(!k3||manifest[k3].side==='neutral'||!manifest[k3].side,k3);
});
test('Морской десант — флотский кадр, ИИ — техника',()=>{
 const k=pick('Морской десант ВС РФ высадился на побережье, плацдарм расширяется');
 assert.equal(manifest[k].theme,'navy',k);
 const k2=pick('Проект «ИИ в армии»: разработка нейросети для анализа разведданных');
 assert.equal(manifest[k2].theme,'tech',k2);
});
test('Кадр потерь — только при потерях этой стороны',()=>{
 const k=pick('ВС РФ уничтожили украинскую технику под Киевом');
 assert(!k||k!=='ru_loss_01',k);
});
console.log(passed+' photo checks passed');
