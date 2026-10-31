import fs from 'node:fs';
const dir=new URL('../src/media/',import.meta.url);fs.mkdirSync(dir,{recursive:true});
const get=async(url,file)=>{const r=await fetch(url);if(!r.ok)throw Error(r.status+' '+url);fs.writeFileSync(new URL(file,dir),Buffer.from(await r.arrayBuffer()));};
const pages=[['signature','https://freesound.org/people/moai15/sounds/336382/'],['paper','https://freesound.org/people/OwlStorm/sounds/151220/'],['impact','https://freesound.org/people/VanEngelen/sounds/784660/']];
for(const [key,url] of pages){if(fs.existsSync(new URL(key+'-original.mp3',dir)))continue;const html=await (await fetch(url)).text();const audio=html.match(/https:\/\/cdn\.freesound\.org\/previews\/[^"\s]+-hq\.mp3/)?.[0];if(!audio)throw Error('Audio missing '+key);await get(audio,key+'-original.mp3');console.log(key+' downloaded');}
if(!fs.existsSync(new URL('interface.zip',dir)))await get('https://opengameart.org/sites/default/files/kenney_interfaceSounds.zip','interface.zip');
for(const [key,title] of [['cleanroom','Clean room.jpg'],['factory','The production line.jpg'],['fire','Industrial Fire Smoke.jpg']]){
 if(fs.existsSync(new URL(key+'-original.jpg',dir)))continue;
 const direct={factory:'https://upload.wikimedia.org/wikipedia/commons/e/e8/The_production_line.jpg',fire:'https://upload.wikimedia.org/wikipedia/commons/f/fd/Industrial_Fire_Smoke.jpg'}[key];if(direct){await get(direct,key+'-original.jpg');console.log(key+' downloaded');continue;}
 const url='https://commons.wikimedia.org/wiki/File:'+encodeURIComponent(title),html=await(await fetch(url)).text();
 const original=html.match(/class="fullImageLink"[^]*?href="(https:\/\/upload\.wikimedia\.org\/[^"?]+)"/)?.[1];
 if(!original)throw Error('Image missing '+title);await get(original,key+'-original.jpg');console.log(key+' downloaded');
}
