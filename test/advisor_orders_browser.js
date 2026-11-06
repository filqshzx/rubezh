const assert=require('assert'),fs=require('fs'),path=require('path'),{pathToFileURL}=require('url'),{chromium}=require('playwright');
(async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.BROWSER_EXECUTABLE?{executablePath:process.env.BROWSER_EXECUTABLE}:{})});
 try{for(const mode of ['2d','gl']){
  const page=await browser.newPage({viewport:{width:1440,height:1000}}),errors=[];page.on('pageerror',e=>errors.push(e.message));await page.route(/^https?:\/\//,r=>r.abort());
  await page.goto(pathToFileURL(process.env.GAME_HTML||path.join(__dirname,'../dist/rubezh2022.html')).href+(mode==='2d'?'?nogl':'?gl=force'));await page.waitForFunction(()=>typeof MapV!=='undefined'&&MapV.items?.length&&!document.querySelector('#boot'));
  await page.evaluate(()=>{
   Game.newGame('RUS','normal');G.jump='w';UI.enterGame();UI.fold.left=false;UI.applyFold();UI.openThread('adv');
   window.AI_MOCK=async (kind,q)=>({model:'offline-advisor',data:/главный советник/.test(q?.system||'')?{replies:[{from:'ADV',text:'Предлагаю подготовить инвестиции в производство. Распоряжение появится ниже — его нужно подтвердить.'}],order_suggestion:{text:'Инвестировать в производство'}}:{front:[],events:[],results:[]}});
  });
  await page.locator('#cIn').fill('Подготовьте инвестиции в производство');await page.locator('#cSend').click();await page.waitForSelector('[data-advisor-order]:not([disabled])');
  assert.equal(await page.evaluate(()=>G.drafts.length),0);assert((await page.locator('.advisor-order').innerText()).includes('Инвестировать в производство'));
  fs.mkdirSync(path.join(__dirname,'output'),{recursive:true});await page.screenshot({path:path.join(__dirname,'output/advisor_order_'+mode+'.png')});
  await page.locator('[data-advisor-order]').click();assert.equal(await page.evaluate(()=>G.drafts.length),1);assert(await page.locator('[data-advisor-order]').isDisabled());assert((await page.locator('.advisor-order').innerText()).includes('В очереди'));
  await page.evaluate(()=>{G.drafts=[];UI.renderComposer();UI.renderThread();});assert(await page.locator('[data-advisor-order]').isEnabled());await page.locator('[data-advisor-order]').click();
  await page.reload();await page.waitForFunction(()=>typeof MapV!=='undefined'&&MapV.items?.length&&!document.querySelector('#boot'));await page.locator('#bCont').click();await page.evaluate(()=>{UI.fold.left=false;UI.applyFold();UI.openThread('adv')});assert(await page.locator('[data-advisor-order]').isDisabled());assert.equal(await page.evaluate(()=>G.drafts.length),1);
  await page.evaluate(()=>{window.AI_MOCK=async()=>({model:'offline-turn',data:{front:[],events:[],results:[]}});});await page.locator('#goBtn').click();await page.waitForFunction(()=>G.turn===1&&!UI.busyOn);await page.evaluate(()=>{UI._tourEnd?.(false);UI.summary(G.issues.length-1);});
  assert(await page.evaluate(()=>!!Economy.ensure().policies.RUS.industry));await page.locator('#modal [data-a="mclose"]').click();await page.evaluate(()=>UI.openThread('adv'));assert((await page.locator('.advisor-order').innerText()).includes('Передан на исполнение'));
  // Old ordinary messages still render, and model text is escaped.
  await page.evaluate(()=>{Game.post('adv','ADV','Только справка.');Game.post('adv','ADV','Проект предложения');G.threads.adv.msgs.at(-1).orderSuggestion={text:'Инвестировать <img src=x onerror="window.injected=true"> в производство'};UI.renderThread();});
  assert.equal(await page.locator('.advisor-order img').count(),0);assert(!(await page.evaluate(()=>window.injected)));assert.deepEqual(errors,[]);console.log(mode+': advisor preview, queue, removal, reload, next-turn execution, status and escaping passed');await page.close();
 }}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
