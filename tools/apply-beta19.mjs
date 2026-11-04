// Рубеж 2022 — установка 2.0 beta 19 поверх 2.0 beta 18.
// Запуск из папки проекта: node tools/apply-beta19.mjs
// Скрипт сверяет каждый файл с beta 18 (git blob SHA), применяет изменения,
// проверяет результат и только потом записывает файлы. Окончания строк
// (CRLF в Windows) сохраняются. После успешной установки скрипт удаляет себя.
import {readFileSync,writeFileSync,existsSync,mkdirSync,unlinkSync,rmSync,readdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import {dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';

const HERE=dirname(fileURLToPath(import.meta.url)),ROOT=join(HERE,'..'),PARTS=join(HERE,'beta19');
const fail=msg=>{console.error('\nОШИБКА: '+msg+'\nНичего не изменено.');process.exit(1);};
if(!existsSync(PARTS))fail('нет папки tools/beta19 с данными обновления. Выполните: git pull origin 2.0-beta19');
const names=readdirSync(PARTS).filter(n=>/^part-\d+\.txt$/.test(n)).sort((a,b)=>parseInt(a.slice(5))-parseInt(b.slice(5)));
if(names.length!==1)fail('ожидалась 1 часть данных в tools/beta19, найдено '+names.length+'. Выполните: git pull origin 2.0-beta19');
let data;
try{data=JSON.parse(gunzipSync(Buffer.from(names.map(n=>readFileSync(join(PARTS,n),'utf8').trim()).join(''),'base64')).toString('utf8'));}
catch(e){fail('данные обновления повреждены ('+e.message+').');}
const blob=buf=>createHash('sha1').update(Buffer.concat([Buffer.from('blob '+buf.length+'\0'),buf])).digest('hex');
const plan=[],done=[];let windows=false;
for(const f of data.files){
 const file=join(ROOT,f.path);
 const raw=existsSync(file)?readFileSync(file):null;
 const text=raw?raw.toString('utf8'):null,crlf=!!text&&text.includes('\r\n'),lf=crlf?text.replace(/\r\n/g,'\n'):text;if(crlf)windows=true;
 const sha=lf==null?null:blob(Buffer.from(lf,'utf8'));
 if(f.result===null){ // файл удаляется
  if(raw==null){done.push(f.path);continue;}
  if(sha!==f.base&&blob(raw)!==f.base)fail(f.path+' отличается от 2.0 beta 18.');
  plan.push({path:f.path,file,remove:true});continue;
 }
 if(sha===f.result){done.push(f.path);continue;} // уже установлено
 let out;
 if(f.base===null){
  if(raw!=null)fail(f.path+' уже существует и отличается от 2.0 beta 19.');
  out=f.content;
 }else{
  if(raw==null)fail('нет файла '+f.path+'.');
  if(sha!==f.base&&blob(raw)!==f.base)fail(f.path+' отличается от 2.0 beta 18 (вы меняли его вручную?). Верните файл: git checkout -- '+f.path);
  const lines=lf.split('\n');
  for(const [at,del,ins] of f.ops.slice().reverse())lines.splice(at,del,...ins);
  out=lines.join('\n');
 }
 if(blob(Buffer.from(out,'utf8'))!==f.result)fail('проверка результата не сошлась для '+f.path+'.');
 plan.push({path:f.path,file,text:out,crlf:f.base===null?null:crlf});
}
for(const p of plan){
 if(p.remove){unlinkSync(p.file);continue;}
 // Новый файл — с теми же окончаниями строк, что у остальных файлов проекта.
 const crlf=p.crlf===null?windows:p.crlf;
 mkdirSync(dirname(p.file),{recursive:true});writeFileSync(p.file,crlf?p.text.replace(/\n/g,'\r\n'):p.text);
}
console.log(`Рубеж 2022 — ${data.version}: обновлено файлов ${plan.length}${done.length?`, уже были в новой версии: ${done.length}`:''}.`);
for(const p of plan)console.log('  '+(p.remove?'удалён ':'')+p.path);
// Скрипт и данные больше не нужны.
try{rmSync(PARTS,{recursive:true,force:true});unlinkSync(fileURLToPath(import.meta.url));}catch(e){}
console.log('\nГотово. Дальше: соберите игру (node build.mjs --windows "<папка с Rubezh2022.exe>"), поиграйте и сделайте коммит:\n  git add -A\n  git commit -m "2.0 beta 19"\n  git push');
