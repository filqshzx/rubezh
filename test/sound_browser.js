const assert=require('assert'),path=require('path'),fs=require('fs'),{pathToFileURL}=require('url'),{chromium}=require('playwright');
(async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.BROWSER_EXECUTABLE?{executablePath:process.env.BROWSER_EXECUTABLE}:{})});
 try{
  const page=await browser.newPage({viewport:{width:1280,height:950}}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));await page.route(/^https?:\/\//,r=>r.abort());
  await page.goto(pathToFileURL(process.env.GAME_HTML||path.join(__dirname,'../dist/rubezh2022.html')).href+'?nogl');
  await page.waitForFunction(()=>typeof Sound!=='undefined'&&!document.querySelector('#boot'));
  assert(await page.evaluate(()=>Sound.ctx===null));
  await page.evaluate(()=>UI.settings('gemini'));
  await page.locator('#soundTest').click();
  await page.waitForFunction(()=>Sound.ctx?.state==='running'&&Sound.voices.size>0);
  // Check real Web Audio output, not only calls to a mocked player.
  await page.evaluate(()=>{window.audioProbe=Sound.ctx.createAnalyser();audioProbe.fftSize=256;Sound.master.connect(audioProbe);});
  await page.waitForFunction(()=>{const data=new Float32Array(audioProbe.fftSize);audioProbe.getFloatTimeDomainData(data);return data.some(x=>Math.abs(x)>.0001);});
  await page.locator('#soundSiren').click();await page.waitForFunction(()=>[...Sound.voices].some(v=>v.kind==='alarm'&&v.source==='recording'));
  assert(await page.evaluate(()=>Math.abs(Sound.alarmBuffer.duration-12)<.05&&Sound.alarmBuffer.getChannelData(0).some(x=>Math.abs(x)>.01)));
  await page.locator('#soundAlerts').uncheck();assert(await page.evaluate(()=>![...Sound.voices].some(v=>v.kind==='alarm')));
  await page.locator('#soundEnabled').uncheck();await page.waitForFunction(()=>Sound.voices.size===0&&Sound.master.gain.value===0);
  await page.locator('#soundVolume').fill('42');await page.locator('#soundEnabled').check();
  fs.mkdirSync(path.join(__dirname,'output'),{recursive:true});await page.screenshot({path:path.join(__dirname,'output/sound_settings.png')});
  await page.reload();await page.waitForFunction(()=>typeof Sound!=='undefined'&&!document.querySelector('#boot'));
  assert.deepEqual(await page.evaluate(()=>({...Sound.cfg})),{enabled:true,volume:42,alerts:false});
  assert(await page.evaluate(()=>Sound.ctx===null));
  await page.evaluate(()=>{
   Game.newGame('RUS','normal');UI.enterGame();UI.tour=()=>{};
   window.soundCalls=[];const play=Sound.play.bind(Sound);Sound.play=k=>{soundCalls.push(k);return play(k);};
   Sound.configure({alerts:true});Game.runTurn=async()=>({events:[{text:'Нанесён массированный ракетный удар.'}]});
  });
  await page.locator('#goBtn').click();await page.waitForFunction(()=>soundCalls.includes('alarm'));
  assert.deepEqual(await page.evaluate(()=>soundCalls.filter(k=>k==='paper'||k==='alarm')),['paper','alarm']);
  await page.evaluate(()=>{Sound.stop();UI.paper(0);UI.paper(0);});
  assert.equal(await page.evaluate(()=>soundCalls.filter(k=>k==='alarm').length),1);
  assert.deepEqual(errors,[]);console.log('Sound browser: real waveform, mute, siren, persistence, turn integration and history passed');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
