// Хронология: оформление не меняет навигацию, сохранение меток и ход событий.
const assert=require('node:assert/strict'),path=require('node:path'),{pathToFileURL}=require('node:url'),{chromium}=require('playwright');
(async()=>{const browser=await chromium.launch({headless:true,...(process.env.BROWSER_EXECUTABLE?{executablePath:process.env.BROWSER_EXECUTABLE}:{}),args:['--disable-dev-shm-usage']});try{
 for(const size of [{width:1600,height:950},{width:1100,height:700}]){
  const page=await browser.newPage({viewport:size}),errors=[];page.on('pageerror',e=>errors.push(e.message));await page.route(/^https?:\/\//,r=>r.abort());
  await page.goto(pathToFileURL(process.env.GAME_HTML||path.join(__dirname,'../dist/rubezh2022.html')).href+'?nogl');await page.waitForFunction(()=>typeof MapV!=='undefined'&&MapV.items?.length&&!document.querySelector('#boot'),null,{timeout:120000});
  const initial=await page.evaluate(()=>{Game.newGame('RUS','normal');MapV.focusOn=()=>{};UI.enterGame();UI.closeModal();Front.stopAnim();
   const text='Представители сторон обсуждают условия переговоров. '.repeat(5);
   const ev=(title,date,place)=>({title,date,text,tags:['TUR'],imp:2,place:{name:place,lat:41.01,lon:28.98}});
   const issue={...G.issues[0],n:991,from:'2022-03-01',to:'2022-03-08',events:[ev('Переговоры в Стамбуле','2022-03-02','Стамбул'),ev('Новая встреча','2022-03-03','Стамбул')],aiPlaces:true,front:[],strikes:[],siteEvents:[],terr:[],labels:[]};G.issues.push(issue);
   const marks=JSON.stringify(G.marks),projects=JSON.stringify(G.worldProjects||[]);UI.chronicle(issue);return {marks,projects};});
  await page.waitForFunction(()=>{const a=document.querySelector("#chron").getBoundingClientRect(),d=document.querySelector("#dock").getBoundingClientRect();return d.left>=a.right},null,{timeout:15000});
  assert.equal(await page.locator('#chronBody .ch-item').count(),1);assert.match(await page.locator('.ch-prog').innerText(),/1 из 2/);assert.equal(await page.locator('.ch-progress').getAttribute('aria-valuenow'),'1');
  assert.equal(await page.locator('.ch-place b').first().innerText(),'Стамбул');assert.equal(await page.locator('#chronBody [data-intervene]').count(),1);
  const blue=await page.evaluate(()=>{const c=MapV.ctx,old=c.fill,colors=[];try{c.fill=function(...args){colors.push(this.fillStyle);return old.apply(this,args)};MapV.drawChronLabels(c);}finally{c.fill=old;}return colors.includes('#a8cce0');});assert(blue,'выбранная точка хронологии голубая');
  const fits=await page.evaluate(()=>{const a=document.querySelector('#chron').getBoundingClientRect(),b=document.querySelector('#chNext').getBoundingClientRect(),d=document.querySelector('#dock').getBoundingClientRect();return {ok:b.bottom<=a.bottom&&b.left>=a.left&&b.right<=a.right&&d.left>=a.right,panel:a.toJSON(),button:b.toJSON(),dock:d.toJSON()};});assert(fits.ok,'навигация и док не пересекаются: '+JSON.stringify(fits));
  await page.locator('#chNext').click();assert.equal(await page.locator('#chronBody .ch-item').count(),2);assert.equal(await page.locator('#chronBody .ch-item.past').count(),1);assert.match(await page.locator('.ch-prog').innerText(),/2 из 2/);assert.equal(await page.locator('.ch-progress').getAttribute('aria-valuenow'),'2');
  await page.locator('#chNext').click();assert.equal(await page.locator('#chron.on').count(),0);assert.deepEqual(await page.evaluate(()=>({marks:JSON.stringify(G.marks),projects:JSON.stringify(G.worldProjects||[])})),initial);
  await page.evaluate(()=>UI.chronicle(G.issues.at(-1)));await page.locator('#chPaper').click();assert.equal(await page.locator('#modal.on').count(),1);assert.equal(await page.locator('#chron.on').count(),0);
  await page.evaluate(()=>{UI.closeModal();UI.chronicle(G.issues.at(-1))});await page.locator('#chronBody [data-intervene]').first().click();assert.equal(await page.locator('#chron.on').count(),0);assert.match(await page.locator('#actIn').inputValue(),/Реакция на «Переговоры в Стамбуле»/);
  await page.evaluate(()=>{UI.chronicle({...G.issues.at(-1),events:[],labels:[]})});assert.match(await page.locator('#chronBody').innerText(),/Подтверждённых новостей пока нет/);assert.match(await page.locator('.ch-prog').innerText(),/1 из 1/);await page.locator('#chClose').click();assert.deepEqual(errors,[]);
  console.log('PASS chronicle',size.width+'x'+size.height);await page.close();
 }
 }finally{await browser.close()}})().catch(e=>{console.error(e);process.exit(1)});
