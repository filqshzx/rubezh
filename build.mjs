import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));
const read = file => fs.readFileSync(path.join(root, 'src', file), 'utf8');
const groups = [
  [['geo.js'], 18, 'Портреты и фотографии'],
  [['img.js'], 42, 'Страны, города и линия фронта'],
  [['data.js','stance_data.js','leaders_data.js','front_data.js','terrain_data.js','rivers_data.js','military.js','frontline_realism.js','frontage.js','surface.js','combat.js','front.js','infra_data.js','zone.js','infra.js','operations.js','enemyai.js','maneuvers.js','wareconomy.js','mood.js','economy.js','strategy.js','intelligence.js','reports.js','turnflow.js','narrator.js','history.js','deals.js','blockade.js','ledger.js','formations.js','orders.js','hunt.js','tempo.js'], 64, 'Логика игры и ИИ'],
  [['localprompt.js','ollama.js','ai.js','aiworld.js','game.js','routes.js','worldsim.js','intent.js','worldprojects.js','experience.js','earcut.js','maptheme.js','gl.js','map.js','bridges.js','sound.js','strike_models.js','strikefx.js','overview.js','briefing.js','corpus.js','ui.js','typing.js'], 80, 'Подготовка карты'],
];
const scripts = groups.map(([files, progress, label]) =>
  '<script>' + files.map(read).join('\n').replace(/<\/script/gi, '<\\/script') +
  '</script><script>__st(' + progress + ',' + JSON.stringify(label) + ')</script>');
// Звуковой пак «Радиосвязь» (tools/sound_synth.js, пак hq_radio). Прежние сэмплы лежат рядом: signature, paper, click, message, error, impact.
const soundFiles={alarm:'air-raid.ogg',turn:'radio-turn.ogg',paper:'radio-paper.ogg',complete:'radio-paper.ogg',click:'radio-click.ogg',message:'radio-message.ogg',error:'radio-error.ogg',impact:'radio-impact.ogg'};
const sounds=Object.fromEntries(Object.entries(soundFiles).map(([key,file])=>[key,'data:audio/ogg;base64,'+fs.readFileSync(path.join(root,'src','audio',file)).toString('base64')]));
const photos=JSON.parse(fs.readFileSync(path.join(root,'src','media','manifest.json'),'utf8'));
for(const p of Object.values(photos))p.data='data:image/jpeg;base64,'+fs.readFileSync(path.join(root,'src','media',p.file)).toString('base64');
// Портреты глав государств и преемников (2.0): src/portraits/manifest.json + jpg.
const portraits=JSON.parse(fs.readFileSync(path.join(root,'src','portraits','manifest.json'),'utf8'));
for(const p of Object.values(portraits))p.data='data:image/jpeg;base64,'+fs.readFileSync(path.join(root,'src','portraits',p.file)).toString('base64');
// Набор необычных приказов для проверки (Настройки → Проверка движка).
const corpus=JSON.parse(fs.readFileSync(path.join(root,'test','corpus','orders.json'),'utf8'));
// 2.0 beta 8: многоходовые сценарии — несколько ходов подряд на одной копии партии.
const scenarios=JSON.parse(fs.readFileSync(path.join(root,'test','corpus','scenarios.json'),'utf8'));
const audioScript = '<script>const SOUND_ASSETS='+JSON.stringify(sounds)+';const PRESENTATION_ASSETS='+JSON.stringify({photos})+';const PORTRAIT_ASSETS='+JSON.stringify(portraits)+';const CORPUS_ORDERS='+JSON.stringify(corpus).replace(/<\//g,'<\\/')+';const CORPUS_SCENARIOS='+JSON.stringify(scenarios).replace(/<\//g,'<\\/')+';</script>';
const html = read('index.html')
  .replace('/*CSS*/', () => read('style.css'))
  .replace('<script>/*JS*/</script>', () => audioScript+scripts.join('\n'));
const out = path.join(root, 'dist', 'rubezh2022.html');
const args = process.argv.slice(2);
if(args.length && (args[0] !== '--windows' || args.length !== 2)) {
  throw Error('Usage: node build.mjs [--windows path/to/Rubezh2022]');
}
let app;
if(args[0] === '--windows') {
  const target = path.resolve(args[1]);
  if(!fs.existsSync(path.join(target, 'Rubezh2022.exe'))) throw Error('Windows runtime not found: ' + target);
  app = path.join(target, 'resources', 'app');
}
fs.mkdirSync(path.dirname(out), {recursive:true});
fs.writeFileSync(out, html, 'utf8');
console.log('Built ' + out);
if(app) {
  fs.mkdirSync(path.join(app, 'game'), {recursive:true});
  for(const file of ['main.js','preload.js','cloudflare.js','package.json']) {
    fs.copyFileSync(path.join(root, 'electron', file), path.join(app, file));
  }
  fs.copyFileSync(out, path.join(app, 'game', 'index.html'));
  fs.mkdirSync(path.join(app,'game','audio'),{recursive:true});
  for(const file of [...new Set(Object.values(soundFiles)),'ATTRIBUTION.txt'])fs.copyFileSync(path.join(root,'src','audio',file),path.join(app,'game','audio',file));
  fs.mkdirSync(path.join(app,'game','media'),{recursive:true});
  for(const file of ['manifest.json',...Object.values(photos).map(p=>p.file)])fs.copyFileSync(path.join(root,'src','media',file),path.join(app,'game','media',file));
  fs.mkdirSync(path.join(app,'game','portraits'),{recursive:true});
  for(const file of ['manifest.json','ATTRIBUTION.txt',...Object.values(portraits).map(p=>p.file)])fs.copyFileSync(path.join(root,'src','portraits',file),path.join(app,'game','portraits',file));
  console.log('Updated Windows app: ' + app);
}
