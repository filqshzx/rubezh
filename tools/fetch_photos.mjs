// Downloads candidate newspaper photos from Wikimedia Commons into
// src/media/candidates. Nothing is added to the game until a human reviews the
// contact sheets and the manifest is written.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const outDir = path.join(root, 'src', 'media', 'candidates');
fs.mkdirSync(outDir, {recursive: true});

const UA = 'RubezhLocalGame/0.17 (personal single-player project)';
const sleep = ms => new Promise(r => setTimeout(r, ms));

const QUERIES = [
  ['energy', 'thermal power plant Ukraine filemime:image/jpeg'],
  ['energy', 'power station cooling towers filemime:image/jpeg'],
  ['energy', 'electrical substation high voltage filemime:image/jpeg'],
  ['blackout', 'power outage street night filemime:image/jpeg'],
  ['blackout', 'candle light window night filemime:image/jpeg'],
  ['fuel', 'oil refinery filemime:image/jpeg'],
  ['fuel', 'fuel depot fire filemime:image/jpeg'],
  ['fuel', 'petrol station queue filemime:image/jpeg'],
  ['rail', 'railway station Ukraine filemime:image/jpeg'],
  ['rail', 'freight train Ukraine filemime:image/jpeg'],
  ['rail', 'railway bridge Ukraine filemime:image/jpeg'],
  ['port', 'port of Odessa filemime:image/jpeg'],
  ['port', 'grain terminal port filemime:image/jpeg'],
  ['port', 'cargo ship Black Sea filemime:image/jpeg'],
  ['city', 'Kyiv city filemime:image/jpeg'],
  ['city', 'Kharkiv city filemime:image/jpeg'],
  ['city', 'Odesa city filemime:image/jpeg'],
  ['city', 'Dnipro city filemime:image/jpeg'],
  ['city', 'Lviv city filemime:image/jpeg'],
  ['city', 'Mariupol city filemime:image/jpeg'],
  ['city', 'Kherson city filemime:image/jpeg'],
  ['city', 'Zaporizhzhia city filemime:image/jpeg'],
  ['politics', 'NATO summit 2022 filemime:image/jpeg'],
  ['politics', 'United Nations Security Council filemime:image/jpeg'],
  ['politics', 'European Parliament session filemime:image/jpeg'],
  ['politics', 'press conference officials filemime:image/jpeg'],
  ['economy', 'steel plant Ukraine filemime:image/jpeg'],
  ['economy', 'wheat field Ukraine filemime:image/jpeg'],
  ['economy', 'stock exchange trading floor filemime:image/jpeg'],
  ['economy', 'construction site crane filemime:image/jpeg'],
  ['army', 'Ukrainian soldiers 2022 filemime:image/jpeg'],
  ['army', 'artillery Ukraine 2022 filemime:image/jpeg'],
  ['army', 'air defense system filemime:image/jpeg'],
  ['army', 'military drone filemime:image/jpeg'],
  ['army', 'military hospital filemime:image/jpeg'],
  ['army', 'tank column filemime:image/jpeg'],
  ['ruins', 'destroyed building Ukraine 2022 filemime:image/jpeg'],
  ['ruins', 'damaged bridge Ukraine filemime:image/jpeg'],
  ['ruins', 'firefighters rubble filemime:image/jpeg'],
  ['aid', 'humanitarian aid Ukraine filemime:image/jpeg'],
  ['aid', 'refugees Ukraine 2022 filemime:image/jpeg'],
  ['aid', 'evacuation train Ukraine filemime:image/jpeg'],
  ['life', 'Kyiv metro station filemime:image/jpeg'],
  ['life', 'hospital Ukraine filemime:image/jpeg'],
  ['life', 'school Ukraine filemime:image/jpeg'],
  ['russia', 'Moscow Kremlin filemime:image/jpeg'],
  ['russia', 'oil refinery Russia filemime:image/jpeg'],
  ['russia', 'gas compressor station filemime:image/jpeg'],
  ['russia', 'Russian railway station filemime:image/jpeg'],
];

const EXTRA = [
  ['city', 'Kharkiv city center filemime:image/jpeg'],
  ['city', 'Dnipro city Ukraine filemime:image/jpeg'],
  ['city', 'Mykolaiv city filemime:image/jpeg'],
  ['city', 'Kherson city center filemime:image/jpeg'],
  ['energy', 'power line repair workers filemime:image/jpeg'],
  ['energy', 'gas pipeline Ukraine filemime:image/jpeg'],
  ['rail', 'bridge over Dnieper filemime:image/jpeg'],
  ['port', 'airport terminal Ukraine filemime:image/jpeg'],
  ['economy', 'coal mine Ukraine filemime:image/jpeg'],
  ['economy', 'factory workers Ukraine filemime:image/jpeg'],
  ['life', 'bakery bread Ukraine filemime:image/jpeg'],
  ['life', 'water queue people filemime:image/jpeg'],
  ['life', 'basement shelter people filemime:image/jpeg'],
  ['ruins', 'firefighters Ukraine 2022 filemime:image/jpeg'],
  ['aid', 'ambulance Ukraine filemime:image/jpeg'],
  ['politics', 'Zelenskyy 2022 filemime:image/jpeg'],
  ['politics', 'Vladimir Putin 2022 filemime:image/jpeg'],
  ['politics', 'UN General Assembly hall filemime:image/jpeg'],
  ['russia', 'oil pipeline filemime:image/jpeg'],
  ['russia', 'Russian gas compressor station filemime:image/jpeg'],
];
const BATCH = process.argv.includes('extra') ? EXTRA : QUERIES;
const offset = Number(process.env.PHOTO_OFFSET || 0);

const BAD_TITLE = /(map|diagram|chart|scheme|logo|coat[ _]of[ _]arms|flag|emblem|painting|drawing|sketch|engraving|poster|stamp|banknote|icon|svg|graph|plan[ _]of)/i;

async function api(url, tries = 4) {
  for (let i = 0; i < tries; i++) {
    try {
      const res = await fetch(url, {headers: {'User-Agent': UA, 'Accept': 'application/json'}});
      if (res.status === 429) { await sleep(3000 * (i + 1)); continue; }
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return await res.json();
    } catch (e) {
      if (i === tries - 1) throw e;
      await sleep(1500 * (i + 1));
    }
  }
}

const indexFile = path.join(outDir, 'index.json');
const index = fs.existsSync(indexFile) ? JSON.parse(fs.readFileSync(indexFile, 'utf8')) : [];
const seen = new Set(index.map(x => String(x.title).toLowerCase()));
let n = offset || index.reduce((m, x) => Math.max(m, x.n || 0), 0);

for (const [theme, q] of BATCH) {
  const url = 'https://commons.wikimedia.org/w/api.php?action=query&generator=search'
    + '&gsrsearch=' + encodeURIComponent(q)
    + '&gsrnamespace=6&gsrlimit=3&prop=imageinfo&iiprop=url|extmetadata|size&iiurlwidth=720&format=json';
  let data;
  try { data = await api(url); } catch (e) { console.log('SKIP', theme, q, e.message); continue; }
  const pages = Object.values(data?.query?.pages || {});
  for (const pg of pages) {
    const ii = pg.imageinfo?.[0];
    if (!ii || !ii.thumburl) continue;
    const title = String(pg.title || '').replace(/^File:/, '');
    if (BAD_TITLE.test(title)) { console.log('REJECT title', title); continue; }
    const w = ii.thumbwidth || ii.width, h = ii.thumbheight || ii.height;
    if (!w || !h || w < 640 || h < 360) { console.log('REJECT size', title, w, h); continue; }
    const ar = w / h;
    if (ar < 0.6 || ar > 2.4) { console.log('REJECT aspect', title, ar.toFixed(2)); continue; }
    const key = title.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    const meta = ii.extmetadata || {};
    const clean = s => String(s || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    const ext = (new URL(ii.thumburl).pathname.match(/\.(jpe?g|png|webp)$/i) || ['.jpg'])[0].toLowerCase();
    const file = String(++n).padStart(3, '0') + '_' + theme + ext;
    const dest = path.join(outDir, file);
    try {
      const res = await fetch(ii.thumburl, {headers: {'User-Agent': UA}});
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const buf = Buffer.from(await res.arrayBuffer());
      if (buf.length < 12000 || buf.length > 4e6) { console.log('REJECT bytes', title, buf.length); n--; continue; }
      fs.writeFileSync(dest, buf);
      index.push({
        n, theme, file, title,
        author: clean(meta.Artist?.value),
        license: clean(meta.LicenseShortName?.value),
        source: ii.descriptionurl,
        width: w, height: h, bytes: buf.length,
      });
      console.log('OK', file, title.slice(0, 70), clean(meta.LicenseShortName?.value));
    } catch (e) {
      n--; console.log('FAIL', title, e.message);
    }
    await sleep(900);
  }
  await sleep(700);
}

fs.writeFileSync(path.join(outDir, 'index.json'), JSON.stringify(index, null, 1), 'utf8');
console.log('DONE', index.length, 'files');
