const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const {pathToFileURL}=require('node:url');const {chromium}=require('playwright');
const root=path.resolve(__dirname,'../..');
const game=path.join(root,'Rubezh2022_v0.17.0_win64/Rubezh2022/resources/app/game/index.html');
const save=JSON.parse(fs.readFileSync(path.join(root,'saves/rubezh_RUS_2022-05-21_repaired.json'),'utf8'));
const hash=()=>crypto.createHash('sha256').update(fs.readFileSync(game)).digest('hex');
const variants=[
 {id:'01-graphite',name:'Графит',subtitle:'Нейтральный ч/б · мягкие границы',sea:'#0b0c0e',seaLight:'#111316',admin:'rgba(175,182,189,.13)',border:'rgba(191,196,201,.55)',borderWidth:.9,front:'#e4e6e8',hatch:'rgba(255,255,255,.18)',grays:['#282b2f','#24272b','#303438','#34383c','#202327'],tags:{RUS:'#303438',UKR:'#1e2125',BLR:'#292d31',POL:'#373b3f',ROU:'#292c30',MDA:'#35383d',DPR:'#44484c',LPR:'#404448'},wave:.4},
 {id:'02-steel',name:'Стальной атлас',subtitle:'Холодные тёмные тона · тонкая светлая обводка',sea:'#090d12',seaLight:'#0f1720',admin:'rgba(139,163,183,.12)',border:'rgba(145,170,190,.64)',borderWidth:.85,front:'#d6e4ed',hatch:'rgba(208,228,244,.2)',grays:['#1c2631','#233140','#1b222c','#293644','#202c39'],tags:{RUS:'#233442',UKR:'#171f29',BLR:'#27303a',POL:'#283847',ROU:'#202e3b',MDA:'#303a45',DPR:'#3b4b59',LPR:'#334454'},wave:.35},
 {id:'03-charcoal',name:'Уголь',subtitle:'Контрастный ч/б · отчётливые контуры стран',sea:'#080808',seaLight:'#111111',admin:'rgba(210,210,210,.15)',border:'rgba(223,223,223,.72)',borderWidth:1.05,front:'#ffffff',hatch:'rgba(255,255,255,.24)',grays:['#333333','#414141','#292929','#383838','#454545'],tags:{RUS:'#414141',UKR:'#222222',BLR:'#303030',POL:'#484848',ROU:'#363636',MDA:'#494949',DPR:'#575757',LPR:'#4e4e4e'},wave:.18}
];
(async()=>{
 const before=hash();const browser=await chromium.launch({headless:true,executablePath:process.env.BROWSER_EXECUTABLE||'C:/Program Files/Google/Chrome/Application/chrome.exe'});
 try{
 for(const p of variants){
  const page=await browser.newPage({viewport:{width:1680,height:1050},deviceScaleFactor:1}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));await page.route(/^https?:\/\//,r=>r.abort());
  await page.goto(pathToFileURL(game).href+'?nogl');await page.waitForFunction(()=>typeof MapV!=='undefined'&&MapV.items?.length&&!document.querySelector('#boot'));
  await page.evaluate(s=>{Store.importText(JSON.stringify(s));UI.enterGame();},save);
  await page.waitForTimeout(1000);
  await page.evaluate(p=>{
   // All edits are scoped to this disposable browser page, never the game files.
   window.previewPalette=p;
   MapV.color=tag=>{if(p.tags[tag])return p.tags[tag];let n=0;for(const ch of tag||'')n=(n*31+ch.charCodeAt(0))>>>0;return p.grays[n%p.grays.length];};
   const source=MapV.draw.toString()
    .replace(/c\.strokeStyle='rgba\(0,0,0,0\.75\)'/g,'c.strokeStyle=window.previewPalette.admin')
    .replace(/c\.strokeStyle='rgba\(255,255,255,0\.06\)'/g,'c.strokeStyle=window.previewPalette.admin')
    .replace("hl(me,'rgba(255,255,255,0.55)',1.2);",'');
   const baseDraw=(0,eval)('('+source.replace(/^draw\(/,'function(')+')');
   const countryPaths=GEO.c.map(country=>{
    const shape=new Path2D();for(const ring of country.p){for(let j=0;j<ring.length;j+=2){const [x,y]=MapV.proj(ring[j],ring[j+1]);if(j===0)shape.moveTo(x,y);else shape.lineTo(x,y);}shape.closePath();}return shape;
   });
   MapV.draw=function(){
    baseDraw.call(this);
    const c=this.ctx;c.save();c.setTransform(this.dpr*this.z,0,0,this.dpr*this.z,this.dpr*this.ox,this.dpr*this.oy);
    c.lineJoin='round';c.lineWidth=p.borderWidth/this.z;c.strokeStyle=p.border;
    for(const shape of countryPaths)c.stroke(shape);
    // Restore the active front over the subdued administrative outlines.
    const fg=Front.geom();if(fg){c.save();c.clip(this.fclip);c.strokeStyle='rgba(0,0,0,.8)';c.lineWidth=3.4/this.z;c.stroke(fg.edges);c.strokeStyle=p.front;c.lineWidth=1.25/this.z;c.stroke(fg.edges);c.restore();}
    c.restore();
    this.cv.parentElement.style.backgroundColor=p.sea;
    this.cv.parentElement.style.backgroundImage=`url(${window.previewWater}),radial-gradient(ellipse at 50% 45%,${p.seaLight} 0%,${p.sea} 75%)`;
   };
   const baseFront=MapV.drawFront.toString()
    .replace("this.pattern('rgba(255,255,255,0.14)')",'this.pattern(window.previewPalette.hatch)')
    .replace("c.fillStyle='#969696'","c.fillStyle='#6b7075'")
    .replace("c.strokeStyle='rgba(255,236,230,0.85)'",'c.strokeStyle=window.previewPalette.front');
   MapV.drawFront=(0,eval)('('+baseFront.replace(/^drawFront\(/,'function(')+')');
   const waves=document.createElement('canvas');waves.width=waves.height=512;const w=waves.getContext('2d');w.globalAlpha=p.wave;w.drawImage(MapV.waterCanvas(),0,0);window.previewWater=waves.toDataURL();
   document.querySelector('#mapwrap').style.filter=p.id==='02-steel'?'saturate(.55)':'grayscale(1)';
   UI.fold={left:true,right:true};UI.applyFold();UI.closeModal();UI.closeCard();StrikeFX.stop();MapV.sel=null;MapV.hover=null;
   MapV.presentationMarks=[];MapV.tourCur=null;MapV.tourIds=null;
   const badge=document.createElement('div');badge.id='prototype-label';badge.style.cssText='position:fixed;left:30px;top:102px;z-index:40;padding:17px 21px;border:1px solid rgba(255,255,255,.14);border-radius:14px;background:rgba(9,11,13,.85);backdrop-filter:blur(16px);pointer-events:none;max-width:440px';
   const small=document.createElement('div');small.textContent='ПРОТОТИП '+p.id.slice(0,2)+' / ТОЛЬКО ДЛЯ СОГЛАСОВАНИЯ';small.style.cssText='font-size:10px;letter-spacing:.15em;color:#969ba1;margin-bottom:7px';
   const title=document.createElement('div');title.textContent=p.name;title.style.cssText='font-size:24px;font-weight:600;color:#f1f1f1';
   const sub=document.createElement('div');sub.textContent=p.subtitle;sub.style.cssText='font-size:12px;color:#a4a7ab;margin-top:5px';badge.append(small,title,sub);document.body.append(badge);
   document.querySelector('#tAi').textContent='Предпросмотр оформления';
   MapV.fit([-4,35],[51,63]);MapV.dirty=true;MapV.fxDirty=true;
  },p);
  await page.waitForTimeout(850);await page.screenshot({path:path.join(__dirname,p.id+'-overview.png')});
  await page.evaluate(()=>{MapV.fit([31.8,45.6],[40.4,50.2]);MapV.dirty=true;MapV.fxDirty=true;});
  await page.waitForTimeout(350);await page.screenshot({path:path.join(__dirname,p.id+'-front.png')});
  assert.deepEqual(errors,[]);console.log('Rendered '+p.id);await page.close();
 }
 const gallery=await browser.newPage({viewport:{width:1800,height:820},deviceScaleFactor:1});
 const html=`<!doctype html><html lang="ru"><meta charset="utf-8"><style>*{box-sizing:border-box}body{margin:0;background:#0c0d0f;color:#eee;font:14px system-ui;padding:34px}h1{font-size:25px;margin:0 0 8px}p{color:#989ca3;margin:0 0 24px}.grid{display:grid;grid-template-columns:repeat(3,1fr);gap:20px}article{border:1px solid #34373c;background:#16181b;border-radius:14px;overflow:hidden}h2{font-size:19px;margin:18px 20px 5px}article p{font-size:12px;margin:0 20px 16px;height:32px}img{width:100%;display:block}footer{color:#91959c;font-size:12px;margin-top:20px}</style><h1>Тёмная карта — сравнение линии фронта</h1><p>Одинаковое сохранение и масштаб. Штриховка — изменения территории, светлая линия — фронт.</p><div class="grid">${variants.map(p=>`<article><h2>${p.id.slice(0,2)} · ${p.name}</h2><p>${p.subtitle}</p><img src="${p.id}-front.png"></article>`).join('')}</div><footer>Предпросмотр. Игровая сборка и сохранения не изменены.</footer></html>`;
 fs.writeFileSync(path.join(__dirname,'compare.html'),html);
 await gallery.goto(pathToFileURL(path.join(__dirname,'compare.html')).href);await gallery.screenshot({path:path.join(__dirname,'front-comparison.png'),fullPage:true});
 assert.equal(hash(),before,'The playable build must remain unchanged');
 console.log('Playable build unchanged: '+before);
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
