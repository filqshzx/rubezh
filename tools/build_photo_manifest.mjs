// Builds src/media/manifest.json from the reviewed candidate list and copies
// the approved files into src/media. Captions are short Russian descriptions;
// licences and authors are kept verbatim from Wikimedia Commons.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const cand = path.join(root, 'src', 'media', 'candidates');
const small = path.join(cand, 'small');
const media = path.join(root, 'src', 'media');

const THEME = {
  energy:   {caption: 'Энергетический объект', weight: 1.4, tags: ['энергетик', 'тэц', 'грэс', 'подстанц', 'лэп', 'электросет', 'генерац', 'энергосистем', 'аэс', 'гэс']},
  blackout: {caption: 'Отключение электричества', weight: 1.7, tags: ['блэкаут', 'обесточ', 'веерн', 'без света', 'отключен', 'света нет']},
  fuel:     {caption: 'Топливная инфраструктура', weight: 1.6, tags: ['нпз', 'нефтеперераб', 'нефтебаз', 'топлив', 'бензин', 'дизел', 'цистерн', 'азс', 'резервуар', 'нефт', 'мазут']},
  rail:     {caption: 'Железнодорожный объект', weight: 1.3, tags: ['железнодорож', 'ж/д', 'вокзал', 'эшелон', 'поезд', 'локомотив', 'перегон', 'депо', 'рельс', 'мост']},
  port:     {caption: 'Порт', weight: 1.3, tags: ['порт', 'гаван', 'причал', 'зернов', 'терминал', 'судн', 'корабл', 'экспорт', 'мор']},
  city:     {caption: 'Город', weight: 0.7, tags: ['город', 'улиц', 'центр', 'квартал', 'площад', 'район', 'населен']},
  politics: {caption: 'Политические переговоры', weight: 1.1, tags: ['саммит', 'переговор', 'нато', 'оон', 'парламент', 'совет', 'делегац', 'соглашен', 'договор', 'президент', 'министр', 'встреч', 'протест', 'митинг', 'недовольств', 'санкц', 'запрет', 'swift']},
  economy:  {caption: 'Экономика', weight: 1.0, tags: ['эконом', 'завод', 'производств', 'промышленн', 'металлург', 'шахт', 'урожай', 'зерн', 'пшениц', 'бирж', 'рынок', 'стройк', 'предприяти']},
  army:     {caption: 'Военнослужащие', weight: 1.05, tags: ['арми', 'военн', 'солдат', 'бригад', 'пво', 'дрон', 'беспилот', 'артиллер', 'танк', 'техник', 'госпитал', 'мобилизац', 'фронт', 'внедрен', 'испытан', 'вооружен', 'комплекс']},
  ruins:    {caption: 'Последствия обстрела', weight: 1.2, tags: ['разрушен', 'руин', 'прилёт', 'завал', 'поврежден', 'сгорел', 'разбор']},
  aid:      {caption: 'Гуманитарная помощь', weight: 1.1, tags: ['гуманитар', 'помощ', 'эвакуац', 'беженц', 'переселенц', 'медицин', 'скор', 'больниц', 'волонт']},
  life:     {caption: 'Городская жизнь', weight: 0.8, tags: ['метро', 'школ', 'убежищ', 'очеред', 'вода', 'хлеб', 'люди', 'жител']},
  russia:   {caption: 'Россия', weight: 0.9, tags: ['росси', 'москв', 'кремл', 'трубопровод', 'компрессор']},
};
const CITY = [
  ['Киев', /kyiv|kiev/i], ['Харьков', /kharkiv|kharkov/i], ['Одесса', /odesa|odessa/i],
  ['Днепр', /dnipro|dnepr/i], ['Львов', /lviv|lwów|lwow/i], ['Мариуполь', /mariupol/i],
  ['Херсон', /kherson/i], ['Запорожье', /zaporizh/i], ['Николаев', /mykolaiv|nikolaev/i],
  ['Винница', /vinnytsia|vinnitsa/i], ['Краматорск', /kramatorsk/i], ['Лисичанск', /lysychansk|lisichansk/i],
  ['Москва', /moscow|moskva/i], ['Белгород', /belgorod/i], ['Саратов', /saratov/i],
];

const LICENSE_URL = {
  'CC BY 4.0': 'https://creativecommons.org/licenses/by/4.0/',
  'CC BY 2.0': 'https://creativecommons.org/licenses/by/2.0/',
  'CC BY 3.0': 'https://creativecommons.org/licenses/by/3.0/',
  'CC BY-SA 4.0': 'https://creativecommons.org/licenses/by-sa/4.0/',
  'CC BY-SA 3.0': 'https://creativecommons.org/licenses/by-sa/3.0/',
  'CC BY 2.5': 'https://creativecommons.org/licenses/by/2.5/',
  'CC BY-SA 2.0': 'https://creativecommons.org/licenses/by-sa/2.0/',
  'FAL': 'https://artlibre.org/licence/lal/en/',
  'GFDL 1.2': 'https://www.gnu.org/licenses/old-licenses/fdl-1.2.html',
  'Attribution': 'https://creativecommons.org/licenses/by/2.0/',
  'CC0': 'https://creativecommons.org/publicdomain/zero/1.0/',
};

const index = JSON.parse(fs.readFileSync(path.join(cand, 'index.json'), 'utf8').replace(/^\uFEFF/, ''));
const out = {};
const counts = {};

for (const item of index.sort((a, b) => a.n - b.n)) {
  const src = path.join(small, item.file);
  if (!fs.existsSync(src)) continue;
  const theme = THEME[item.theme] ? item.theme : 'life';
  counts[theme] = (counts[theme] || 0) + 1;
  const key = theme + '_' + String(counts[theme]).padStart(2, '0');
  const name = key + '.jpg';
  fs.copyFileSync(src, path.join(media, name));
  const city = CITY.find(([, re]) => re.test(item.title));
  const caption = city ? THEME[theme].caption + ': ' + city[0] : THEME[theme].caption;
  const entry = {
    file: name,
    title: caption,
    author: item.author || 'Wikimedia Commons',
    license: item.license || 'см. источник',
    source: item.source,
    theme,
    tags: [...THEME[theme].tags, ...(city ? [city[0].toLowerCase()] : [])],
    weight: THEME[theme].weight,
    changes: 'Уменьшение до 720 px; чёрно-белое отображение в газете.',
  };
  if (LICENSE_URL[item.license]) entry.licenseUrl = LICENSE_URL[item.license];
  if (/^CC BY(-SA)? [234]\.0$/.test(item.license || '')) entry.changes += ' Адаптация распространяется по ' + item.license + '.';
  // Keep stable keys for old newspapers; exclude unsuitable subjects from new selection.
  if([8,9,17,18,66,71,73,75,219,220,303,304,307].includes(item.n))entry.disabled=true;
  if(item.n===63){entry.theme='army';entry.title='Военная церемония';entry.tags=['церемони','награжд','парад'];}
  if(item.n===81){entry.theme='aid';entry.title='Здание госпиталя';entry.tags=['госпитал','больниц','медицин'];}
  if(item.n===74){entry.theme='ruins';entry.title='Повреждённая военная техника';entry.tags=['уничтожен','подбит','обломк'];}
  if([216,217,218].includes(item.n)){entry.theme='aviation';entry.title='Аэропорт';entry.tags=['аэропорт','аэровокзал','пассажирск'];}
  out[key] = entry;
}

// Keep the three original illustrations used by older saves and tests.
for (const key of ['cleanroom', 'factory', 'fire']) {
  const file = path.join(media, key + '.jpg');
  if (!fs.existsSync(file)) { console.warn('missing original', key); continue; }
  out[key] = {
    file: key + '.jpg',
    title: key === 'cleanroom' ? 'Чистая комната производства полупроводников' : key === 'factory' ? 'Производственный цех' : 'Дым промышленного пожара',
    author: key === 'cleanroom' ? 'NASA' : key === 'factory' ? 'Jincong Peng' : 'Doggo19292',
    license: key === 'cleanroom' ? 'Public domain' : key === 'factory' ? 'CC BY-SA 4.0' : 'Attribution',
    source: key === 'cleanroom' ? 'https://commons.wikimedia.org/wiki/File:Clean_room.jpg' : key === 'factory' ? 'https://commons.wikimedia.org/wiki/File:The_production_line.jpg' : 'https://commons.wikimedia.org/wiki/File:Industrial_Fire_Smoke.jpg',
    theme: key === 'cleanroom' ? 'economy' : key === 'factory' ? 'economy' : 'ruins',
    tags: key === 'cleanroom' ? ['процессор', 'микроэлектрон', 'полупровод', 'чип', 'исслед'] : key === 'factory' ? ['завод', 'производств', 'предприяти', 'цех'] : [],
    changes: key === 'cleanroom' ? 'Уменьшение; чёрно-белое отображение в газете.' : 'Уменьшение; чёрно-белое отображение в газете.',
  };
  if (key === 'factory') {
    out[key].licenseUrl = 'https://creativecommons.org/licenses/by-sa/4.0/';
    out[key].changes = 'Уменьшение; чёрно-белое отображение в газете. Адаптация распространяется по CC BY-SA 4.0.';
  }
}

fs.writeFileSync(path.join(media, 'manifest.json'), JSON.stringify(out, null, 1), 'utf8');
console.log('manifest entries', Object.keys(out).length);
console.log(Object.entries(counts).map(([k, v]) => k + ':' + v).join(', '));
