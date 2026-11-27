// Рубеж 2022 — оболочка Electron: окно игры, хранение данных в файлах, встроенный CLIProxyAPI (Antigravity)
const {app,BrowserWindow,ipcMain,shell,Menu}=require('electron');
const path=require('path'),fs=require('fs'),net=require('net'),http=require('http'),crypto=require('crypto'),{spawn}=require('child_process');
const {chat:cloudflareChat}=require('./cloudflare');
app.setPath('userData',path.join(app.getPath('appData'),'Rubezh2022'));
if(!app.requestSingleInstanceLock()){ app.quit(); }
const UD=app.getPath('userData'), DATA=path.join(UD,'data'), PXHOME=path.join(UD,'cliproxy'), AUTH=path.join(PXHOME,'auth');
[DATA,PXHOME,AUTH].forEach(d=>fs.mkdirSync(d,{recursive:true}));
const fn=k=>path.join(DATA,String(k).replace(/[^a-z0-9_\-]/gi,'_')+'.json');
ipcMain.on('kv-get',(e,k)=>{ try{ e.returnValue=fs.readFileSync(fn(k),'utf8'); }catch(_){ e.returnValue=null; } });
ipcMain.on('kv-set',(e,k,v)=>{ try{ const f=fn(k); fs.writeFileSync(f+'.tmp',v); fs.renameSync(f+'.tmp',f); e.returnValue=true; }catch(err){ e.returnValue=false; } });
ipcMain.on('kv-del',(e,k)=>{ try{ fs.unlinkSync(fn(k)); }catch(_){ } e.returnValue=true; });
ipcMain.handle('cf-chat',(e,payload)=>cloudflareChat(payload));
ipcMain.handle('open-data',()=>shell.openPath(UD));
// ---- встроенный прокси ----
const PXDIR=app.isPackaged?path.join(process.resourcesPath,'cliproxy'):path.join(__dirname,'cliproxy');
const PXEXE=path.join(PXDIR,process.platform==='win32'?'cli-proxy-api.exe':'cli-proxy-api');
const PXCFG=path.join(PXHOME,'config.yaml'), PXKEYF=path.join(PXHOME,'key.txt'), PXLOG=path.join(PXHOME,'proxy.log');
let KEY; try{ KEY=fs.readFileSync(PXKEYF,'utf8').trim(); }catch(_){ KEY='rz-'+crypto.randomBytes(12).toString('hex'); fs.writeFileSync(PXKEYF,KEY); }
let PORT=8317, px=null, pxState='off', pxErr='';
const portFree=p=>new Promise(r=>{ const s=net.createServer(); s.once('error',()=>r(false)); s.once('listening',()=>s.close(()=>r(true))); s.listen(p,'127.0.0.1'); });
function writeCfg(){ const a=AUTH.replace(/\\/g,'/');
  fs.writeFileSync(PXCFG,`config-version: 8\nserver:\n  host: "127.0.0.1"\n  port: ${PORT}\naccess:\n  api-keys:\n    - "${KEY}"\noauth:\n  auth-dir: "${a}"\n`); }
function logAppend(t){ try{ fs.appendFileSync(PXLOG,t); const st=fs.statSync(PXLOG); if(st.size>2e6) fs.writeFileSync(PXLOG,''); }catch(_){ } }
async function startProxy(){ if(px) return; if(!fs.existsSync(PXEXE)){ pxState='missing'; pxErr='Не найден '+PXEXE; return; }
  for(let p=8317;p<8330;p++){ if(await portFree(p)){ PORT=p; break; } }
  writeCfg(); pxState='starting';
  px=spawn(PXEXE,['--config',PXCFG],{cwd:PXHOME,windowsHide:true});
  px.stdout.on('data',d=>{ logAppend(d.toString()); if(pxState==='starting') pxState='on'; }); px.stderr.on('data',d=>logAppend(d.toString()));
  px.on('error',e=>{ pxState='error'; pxErr=String(e.message); px=null; });
  px.on('exit',c=>{ if(pxState!=='stopping'){ pxState='error'; pxErr='Прокси завершился (код '+c+')'; } px=null; });
  setTimeout(()=>{ if(pxState==='starting'&&px) pxState='on'; },2500); }
function stopProxy(){ if(px){ pxState='stopping'; try{ px.kill(); }catch(_){ } px=null; } }
const get=(p)=>new Promise(r=>{ const q=http.get({host:'127.0.0.1',port:PORT,path:p,headers:{Authorization:'Bearer '+KEY},timeout:4000},res=>{ let b=''; res.on('data',d=>b+=d); res.on('end',()=>r({code:res.statusCode,body:b})); }); q.on('error',e=>r({code:0,body:String(e.message)})); q.on('timeout',()=>{ q.destroy(); r({code:0,body:'timeout'}); }); });
ipcMain.on('px-info',e=>{ e.returnValue={url:`http://127.0.0.1:${PORT}/v1`,key:KEY,state:pxState}; });
ipcMain.handle('px-status',async()=>{ let auth=[]; try{ auth=fs.readdirSync(AUTH).filter(f=>f.endsWith('.json')); }catch(_){ }
  const r=await get('/v1/models'); let models=[]; try{ models=(JSON.parse(r.body).data||[]).map(m=>m.id); }catch(_){ }
  return {state:pxState,err:pxErr,ok:r.code===200,models,accounts:auth.map(f=>f.replace(/\.json$/,'')),url:`http://127.0.0.1:${PORT}/v1`,key:KEY}; });
ipcMain.handle('px-restart',async()=>{ stopProxy(); await new Promise(r=>setTimeout(r,700)); await startProxy(); return pxState; });
ipcMain.handle('px-log',()=>{ try{ return fs.readFileSync(PXLOG,'utf8').slice(-6000); }catch(_){ return ''; } });
let loginBusy=null;
ipcMain.handle('px-login',()=>{ if(loginBusy) return loginBusy; if(!fs.existsSync(PXEXE)) return Promise.resolve({ok:false,out:'Не найден прокси'});
  writeCfg();
  loginBusy=new Promise(res=>{ let out=''; const lp=spawn(PXEXE,['--config',PXCFG,'--antigravity-login','--no-browser'],{cwd:PXHOME,windowsHide:true});
    const add=d=>{ const t=d.toString(); out+=t; logAppend(t); const m=t.match(/https:\/\/accounts\.google\.com\/[^\s"']+/); if(m&&!add.opened){ add.opened=1; shell.openExternal(m[0]); } };
    lp.stdout.on('data',add); lp.stderr.on('data',add);
    const to=setTimeout(()=>{ try{ lp.kill(); }catch(_){ } },10*60*1000);
    lp.on('exit',c=>{ clearTimeout(to); loginBusy=null; res({ok:c===0,out:out.slice(-3000)}); });
    lp.on('error',e=>{ clearTimeout(to); loginBusy=null; res({ok:false,out:String(e.message)}); }); });
  return loginBusy; });
// ---- заставка с прогрессом ----
let splash=null, main=null, shown=false;
const SPLASH=`<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0;height:100%;background:#0b0b0c;color:#f4f4f4;font-family:Inter,"Segoe UI",system-ui,sans-serif;-webkit-user-select:none;user-select:none;overflow:hidden}
body{display:flex;align-items:center;justify-content:center;background:radial-gradient(ellipse at 50% 30%,#1b1d21 0%,#0b0b0c 75%);border:1px solid rgba(255,255,255,.08);box-sizing:border-box;border-radius:14px}
.b{width:330px;display:flex;flex-direction:column;align-items:center;gap:16px}.l{display:flex;align-items:center;gap:10px;font-weight:600;letter-spacing:.16em;font-size:16px}
.m{width:30px;height:30px;border-radius:9px;background:#fff;color:#000;display:flex;align-items:center;justify-content:center;font-size:14px}.s{font-size:11.5px;color:rgba(255,255,255,.45);margin-top:-8px}
.bar{width:100%;height:3px;border-radius:9px;background:rgba(255,255,255,.1);overflow:hidden;margin-top:14px}.bar i{display:block;height:100%;width:2%;background:#fff;border-radius:9px;transition:width .35s cubic-bezier(.2,.8,.2,1);box-shadow:0 0 14px rgba(255,255,255,.6)}
.t{font-size:12px;color:rgba(255,255,255,.6)}.v{position:fixed;bottom:12px;font-size:10.5px;color:rgba(255,255,255,.25)}</style></head>
<body><div class="b"><div class="l"><div class="m">◆</div>РУБЕЖ 2022</div><div class="s">песочница альтернативной истории</div><div class="bar"><i id="i"></i></div><div class="t" id="t">Запуск…</div></div><div class="v">v${require('./package.json').version}</div>
<script>function set(p,t){document.getElementById('i').style.width=p+'%';document.getElementById('t').textContent=t;}</script></body></html>`;
function stage(p,t){ if(process.env.RZ_DEBUG) console.log('STAGE',Date.now()%100000,p,t); if(splash&&!splash.isDestroyed()) splash.webContents.executeJavaScript(`set(${+p||0},${JSON.stringify(String(t||''))})`).catch(()=>{}); if(p>=100) showMain(); }
let splashT=Date.now();
function showMain(){ if(shown||!main) return; const wait=1300-(Date.now()-splashT); if(wait>0){ setTimeout(showMain,wait); return; } shown=true; main.maximize(); main.show(); main.focus(); setTimeout(()=>{ if(splash&&!splash.isDestroyed()) splash.close(); splash=null; },250); }
ipcMain.on('stage',(e,p,t)=>stage(p,t));
ipcMain.on('quit',()=>{ stopProxy(); app.quit(); });
function createSplash(){ splashT=Date.now(); splash=new BrowserWindow({width:440,height:270,frame:false,resizable:false,movable:true,center:true,show:false,backgroundColor:'#0b0b0c',skipTaskbar:false,title:'Рубеж 2022',webPreferences:{contextIsolation:true,nodeIntegration:false}});
  splash.once('ready-to-show',()=>splash.show()); splash.loadURL('data:text/html;charset=utf-8,'+encodeURIComponent(SPLASH)); }
// ---- окно ----
function createWin(){ Menu.setApplicationMenu(null);
  const w=new BrowserWindow({width:1600,height:950,minWidth:1100,minHeight:700,backgroundColor:'#0b0b0c',title:'Рубеж 2022',autoHideMenuBar:true,show:false,
    webPreferences:{preload:path.join(__dirname,'preload.js'),contextIsolation:true,nodeIntegration:false,spellcheck:false,backgroundThrottling:false}});
  main=w; setTimeout(showMain,25000);
  w.webContents.setWindowOpenHandler(({url})=>{ shell.openExternal(url); return {action:'deny'}; });
  w.webContents.on('before-input-event',(e,i)=>{ if(i.type==='keyDown'&&(i.key==='F11')){ w.setFullScreen(!w.isFullScreen()); e.preventDefault(); } if(i.type==='keyDown'&&i.key==='F12'&&i.control&&i.shift) w.webContents.openDevTools(); });
  w.loadFile(path.join(__dirname,'game','index.html')); }
app.whenReady().then(async()=>{ createSplash(); stage(2,'Запуск ИИ-прокси (Antigravity)'); await startProxy(); stage(6,'Загрузка игры'); createWin(); });
app.on('second-instance',()=>{ const w=BrowserWindow.getAllWindows()[0]; if(w){ if(w.isMinimized()) w.restore(); w.focus(); } });
app.on('before-quit',stopProxy); app.on('window-all-closed',()=>{ stopProxy(); app.quit(); });
