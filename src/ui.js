// ===== Интерфейс =====
const esc=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const $=s=>document.querySelector(s);
const fmtN=(v,f)=>{ if(v==null) return '—'; if(f==='gdp') return v>=1000?(v/1000).toFixed(2).replace(/\.?0+$/,'')+' трлн $':(+v).toFixed(v<10?1:0)+' млрд $'; if(f==='cur') return (+v).toPrecision(4).replace(/\.?0+$/,''); if(f==='st') return Math.round(v)+'/100'; return (+v).toFixed(1).replace(/\.0$/,'')+'%'; };
const SUGG={RUS:['Объявить частичную мобилизацию','Предложить Украине переговоры','Увеличить выпуск техники','Придумать защиту техники от дронов','Наладить производство процессоров'],UKR:['Попросить у Запада ПВО и танки','Принять закон о мобилизации','Подать заявку на вступление в ЕС','Предложить России переговоры','Национализировать активы россиян']};
const UI={
  screen:'menu',side:'RUS',diff:'normal',chatOpen:null,paperIdx:null,busyOn:false,
  boot(){
    Game.init(); Sound.init();
    document.addEventListener('click',e=>{ const b=e.target.closest('[data-a]'); if(b) this.act(b.dataset.a,b); });
    $('#bCont').style.display=Store.has()?'':'none';
    $('#fileIn').onchange=e=>{ const f=e.target.files[0];if(!f)return;const previous=G?Store.json():null,saved=KV.getItem('rubezh_ai_auto_v2');f.text().then(t=>{try{Store.importText(t);this.enterGame();this.toast(null,'Сохранение загружено');}catch(er){if(previous){G=JSON.parse(previous);KV.setItem('rubezh_ai_auto_v2',previous);}else if(saved!=null){G=null;KV.setItem('rubezh_ai_auto_v2',saved);}else{G=null;KV.removeItem('rubezh_ai_auto_v2');}MapV.dirty=true;$('#bCont').style.display=Store.has()?'':'none';this.alert('Не удалось загрузить',er.message);}}).catch(er=>this.alert('Не удалось прочитать файл',er.message));e.target.value=''; };
    AI.onStatus((s,m)=>{ $('#busyS').textContent=s; const th=this.chatOpen&&$('#typingModel'); if(th) th.textContent=AI.pretty(m); });
    this.buildSetup();
    __st(90,'Отрисовка карты'); MapV.init($('#map'));
    if(window.NATIVE&&NATIVE.quit) $('#bQuit').style.display='';
    setTimeout(()=>__st(100,'Готово'),30);
    const fs=JSON.parse(KV.getItem('pax_fold')||'{}'); this.fold={left:fs.left??true,right:fs.right??true}; this.applyFold();
    document.addEventListener('click',e=>{ const b=e.target.closest('[data-fold]'); if(!b) return; const k=b.dataset.fold; this.fold[k]=!this.fold[k]; if(innerWidth<=760&&!this.fold[k])this.fold[k==='left'?'right':'left']=true; KV.setItem('pax_fold',JSON.stringify(this.fold)); this.applyFold(); });
    window.addEventListener('resize',()=>{ if(this.fold&&innerWidth<=760&&!this.fold.left&&!this.fold.right)this.applyFold(); });
    window.addEventListener('keydown',e=>{ if(e.key==='Escape'){if(this._planEnd)return this._planEnd(); if($('#modal').classList.contains('on')) this.closeModal(); else this.closeCard(); } });
  },
  applyFold(){ if(innerWidth<=760&&!this.fold.left&&!this.fold.right)this.fold.right=true; const g=$('#game'); g.classList.toggle('fl',!!this.fold.left); g.classList.toggle('fr',!!this.fold.right); document.body.classList.toggle('frt',!!this.fold.right);
    const da=$('#dockActs'),dc=$('#dockChats'); if(da) da.classList.toggle('on',!this.fold.left); if(dc) dc.classList.toggle('on',!this.fold.right); },
  show(id){ if(id!=='game')StrikeFX.stop();document.querySelectorAll('.screen').forEach(s=>s.classList.toggle('active',s.id===id)); this.screen=id; },
  act(a,el){
    switch(a){
      case 'new': this.show('setup'); this.keyWarn(); break;
      case 'menu': if(this.screen==='game') Store.auto(); $('#bCont').style.display=Store.has()?'':'none'; this.closeCard(); this.show('menu'); break;
      case 'cont': Store.load(); this.enterGame(); break;
      case 'import': $('#fileIn').click(); break;
      case 'quit': try{ if(this.screen==='game') Store.auto(); }catch(_){ } if(window.NATIVE&&NATIVE.quit) NATIVE.quit(); break;
      case 'start': if(!AI.hasKey()){ this.settings(); return; } Game.newGame(this.side,this.diff); Store.auto(); this.enterGame(true); break;
      case 'settings': this.settings(); break;
      case 'credits': this.credits(); break;
      case 'paper': this.paper(G.issues.length-1); break;
      case 'dashboard': this.dashboard(); break;
      case 'summary': this.summary(G.issues.length-1); break;
      case 'tour': { const iss=G.issues[G.issues.length-1]; this.tour(iss,null,true); } break;
      case 'save': this.saves(); break;
      case 'mclose': this.closeModal(); break;
    }
  },
  keyWarn(){ $('#keywarn').innerHTML=AI.hasKey()?'Выбран ИИ ('+AI.stats().pname+'): '+esc(AI.pretty(AI.chains().smart[0]||''))+' для ходов, '+esc(AI.pretty(AI.chains().lite[0]||''))+' для чатов. <a data-a="settings">Настройки</a>':'Для игры нужен ИИ: Antigravity, Cloudflare Workers AI, TokenHarbor, Gemini API или локальная Ollama. <a data-a="settings">Указать ключ</a>'; },
  buildSetup(){
    const S=[{t:'RUS',d:'Операция началась. Удержать экономику под санкциями, добиться целей на фронте или выйти из войны — решать вам.'},{t:'UKR',d:'На страну напали со всех сторон. Удержать Киев, собрать коалицию, выстоять — или найти мир.'}];
    $('#sides').innerHTML=S.map(s=>{const k=KEY.find(x=>x.t===s.t);return `<div class="card side ${s.t===this.side?'sel':''}" data-t="${s.t}">${this.portrait(s.t,k.img,k.L,'')}<div><h3>${esc(Game.cname[s.t])}</h3><small>${esc(k.lt)} · ${esc(k.L)}</small><p>${esc(s.d)}</p></div></div>`;}).join('');
    $('#sides').onclick=e=>{ const c=e.target.closest('.side'); if(!c) return; this.side=c.dataset.t; document.querySelectorAll('.side').forEach(x=>x.classList.toggle('sel',x===c)); };
    $('#diffs').onclick=e=>{ const c=e.target.closest('.df'); if(!c) return; this.diff=c.dataset.d; document.querySelectorAll('.df').forEach(x=>x.classList.toggle('sel',x===c)); };
  },
  portrait(tag,img,name,cls){ const src=Portraits.src(img); if(src) return `<img class="${cls||''}" src="${src}" alt="">`; const ini=(name||Game.cn(tag)).split(/[\s-]+/).filter(Boolean).map(w=>w[0]).slice(0,2).join('').toUpperCase(); return `<div class="mono ${cls||''}" style="background:${MapV.color?MapV.color(tag):'#333'}">${esc(ini)}</div>`; },
  av(tag,cls){ if(tag==='ADV') return `<div class="mono av ${cls||''}" style="background:#2a2a2a">С</div>`; if(tag==='ME') tag=G.player; const c=G.C[tag]||{}; return this.portrait(tag,c.img,c.L||Game.cn(tag),'av '+(cls||'')); },
  enterGame(fresh){
    StrikeFX.stop();
    this._tourEnd?.(false);this._planEnd?.();MapV.presentationMarks=[];MapV.tourCur=null;MapV.tourIds=null;$('#tourBox').classList.remove('on');this.show('game'); this.chatOpen=null; this.closeCard();
    this.renderAll(); setTimeout(()=>{ MapV.resize(); MapV.focusOn(G.player==='UKR'?'UKR':'UKR'); },60);
    if(fresh) setTimeout(()=>this.paper(0),900);
  },
  renderAll(){ this.renderTop(); this.renderComposer(); this.renderChats(); MapV.dirty=true; },
  renderTop(){
    const c=G.C[G.player];
    $('#tDate').textContent=D.ru(G.date); $('#tTurn').textContent='Ход '+(G.turn+1)+' · '+(G.v===2?AIWorld.difficulty(G.diff).name:(G.diff==='hard'?'сложная':'нормальная')); if(G.v===2){$('#tTurn').title='Мир и последствия приказов определяет ИИ';}else{const w=Front.war(),r=w?Front.ready():100,el=$('#tTurn');if(w&&r<100){el.textContent+=' · '+(r<45?'Начальный этап конфликта':'Армии развёртываются');el.title='Готовность армии Украины: '+(r<45?'эффект внезапности — оборона очаговая, колонны идут быстро, города без гарнизона сдаются без боя':r<75?'внезапность слабеет — темп падает, возможны контрнаступления':'армии развернуты — позиционная война')+'. Растёт со временем.';}else el.title='';}
    $('#tMe').innerHTML=this.av(G.player)+`<div><b>${esc(c.L)}</b> · ${esc(Game.cn(G.player))}</div>`; $('#tMe').onclick=()=>{ MapV.focusOn(G.player); this.countryCard(G.player); };
    const td=$('.tdate'); if(td){ td.style.cursor='pointer'; td.title='Полный выпуск периода'; td.onclick=()=>this.paper(G.issues.length-1); }
    const s=AI.stats(); $('#tAi').innerHTML=window.AI_MOCK?'<span>демо‑режим ИИ</span>':s.th?`<span>${esc(s.pname.replace(/ \(.*\)/,''))} · запросов сегодня: <b>${s.per.reduce((a,p)=>a+p.used,0)}</b></span>`:`<span class="${s.smart<5?'lo':''}">Ходы: <b>${s.smart}</b></span><span class="${s.lite<20?'lo':''}">Чаты: <b>${s.lite}</b></span>`;
    {const pn=$('#tPaperN');if(pn)pn.textContent=G.issues.length;} const un=Object.values(G.threads).reduce((s,t)=>s+(t.unread||0),0); $('#tabRn').textContent=un||''; $('#tabLn').textContent=G.drafts.length||'';
    const dc=$('#dockChatsN'); if(dc) dc.textContent=un||'';
    if(G.v===2){const hatch=$('#legendHatch'),moves=$('#legendMoves');if(hatch)hatch.textContent='оспариваемые области';if(moves)moves.textContent='метки — события периода';}
  },
  canAddOrder(){
    if(G?.v===2&&G.drafts.filter(a=>a.k!=='ev').length>=AIWorld.limits.results){this.toast(null,'В одном ходе можно отправить не более '+AIWorld.limits.results+' приказов');return false;}
    return true;
  },
  renderComposer(){
    const dr=G.drafts;
    $('#dCount').textContent=dr.length?dr.length+' на этот ход':''; if($('#tabLn')) $('#tabLn').textContent=dr.length||''; const da=$('#dockActsN'); if(da) da.textContent=dr.length||'';
    const keys=dr.map(a=>a.k+'|'+a.t),prev=this._draftPaint,added=prev&&prev.game===G&&keys.length>prev.keys.length&&prev.keys.every((k,i)=>keys[i]===k)?prev.keys.length:keys.length;this._draftPaint={game:G,keys};
    $('#drafts').innerHTML=dr.length?dr.map((a,i)=>`<div class="draft ${a.k==='ev'?'ev':''} ${i>=added?'enter':''}"><div><i>${a.k==='ev'?'Событие в мире':'Приказ'}</i>${esc(this.orderLabel(a.t))}</div><button data-i="${i}" title="Убрать" aria-label="Убрать приказ">×</button></div>`).join(''):`<div class="empty">Напишите, что делает ваше правительство. Можно несколько решений за ход — или ничего: мир продолжит жить без вас.</div>`;
    $('#drafts').onclick=e=>{ const b=e.target.closest('button[data-i]'); if(b){ G.drafts.splice(+b.dataset.i,1); Store.auto(); this.renderComposer(); } };
    const add=()=>{ const t=$('#actIn').value.trim(); if(!t||!this.canAddOrder()) return; const a={t,k:'act'}; if(G.v!==2&&typeof Orders!=='undefined')a.plan=Orders.parse(t); G.drafts.push(a); $('#actIn').value=''; Store.auto(); this.renderComposer(); this.interpretDrafts(); };
    $('#addAct').onclick=add; $('#actIn').onkeydown=e=>{ if(e.key==='Enter'&&!e.shiftKey){ e.preventDefault(); add(); } };
    $('#sugg').innerHTML=(SUGG[G.player]||[]).map(s=>`<button>${esc(s)}</button>`).join(''); $('#sugg').onclick=e=>{ const b=e.target.closest('button'); if(b){ $('#actIn').value=b.textContent;$('#actIn').dispatchEvent(new Event('input')); $('#actIn').focus(); } };
    // Таймлайн скачка в духе Pax Historia: главное событие / ИЛИ / узлы времени.
    const jf=JUMPS.find(x=>x.k===G.jump);
    $('#jumps').innerHTML=`<div class="cj-main"><button data-k="e" class="${G.jump==='e'?'on':''}">Следующее крупное событие</button><div class="cj-or">ИЛИ</div><div class="cj-line">${JUMPS.filter(j=>j.k!=='e').map(j=>`<button data-k="${j.k}" class="${G.jump===j.k?'on':''}"><b>${D.ruS(j.f(G.date))}</b><span>${j.n}</span></button>`).join('')}</div></div>`;
    $('#jumps').onclick=e=>{ const b=e.target.closest('button'); if(!b) return; G.jump=b.dataset.k; this.renderComposer(); };
    $('#toDate').textContent='→ '+D.ru(jf.f(G.date));
    $('#goBtn').title=G.v===2?'ИИ истолкует приказы, проведёт мир и напишет выпуск за весь период.':'Один ход на весь выбранный период: ИИ-штаб принимает решения, игра считает итоги, ИИ пишет выпуск. Ранняя остановка — только в режиме «Следующее крупное событие».';$('#goBtn').onclick=()=>this.go();
  },
  // «Понял так»: штаб показывает, как прочитал приказ, до перехода хода.
  // 2.0 beta 23: «Штаб понял так» under a draft is gone — the headquarters reads orders well, and the hint misled.
  understood(){ return ''; },
  async interpretDrafts(){ if(G?.v===2||typeof Orders==='undefined'||this._interpreting||!AI.hasKey()||window.AI_MOCK) return; this._interpreting=true; this.renderComposer(); try{ if(await Orders.interpret(G.drafts)) Store.auto(); }finally{ this._interpreting=false; if(this.screen==='game') this.renderComposer(); } },
  async go(){
    if(this.busyOn) return; const t=$('#actIn').value.trim(); if(t){if(!this.canAddOrder())return;const a={t,k:'act'}; if(G.v!==2&&typeof Orders!=='undefined')a.plan=Orders.parse(t); G.drafts.push(a); $('#actIn').value=''; }
    // Orders are read by the single turn call; no separate pre-turn interpretation request.
    this._planEnd?.();Sound.play(G.drafts.some(a=>a.k!=='ev')?'turn':'paper'); this.chronLoading();
    try{ const iss=await Game.runTurn(G.jump,text=>{ const f=$('#chronFoot'); if(f) f.textContent=text; }); Sound.turn(iss); this.busy(false); this.renderAll(); this.chronicle(iss);
      (iss.msgs||[]).forEach(t=>this.toast(t,`${Game.cn(t)}: новое сообщение`,()=>this.openThread(t==='ADV'?'adv':'c_'+t)));
      this.onReplies(iss,iss.reports||[]);
      (iss.confs||[]).forEach(id=>{ const th=G.threads[id]; if(th) this.toast(th.members[0],`Приглашение: ${th.title}`,()=>this.openThread(id)); });
    }catch(e){ console.error(e); Sound.play('error'); this.chronHide(); this.busyErr(e.message,()=>this.go()); this.renderComposer(); }
  },
  // Promised replies arrive in the background after the issue is shown.
  onReplies(iss,ids){ const seen=this._repliesShown||(this._repliesShown=new Set()); (ids||[]).forEach(id=>{ const key=(iss?.n??'')+'|'+id; if(seen.has(key)) return; seen.add(key); const th=G.threads[id]; if(th) this.toast(th.members[0],id==='adv'?'Советник прислал обещанный доклад':`${th.title}: обещанный ответ`,()=>this.openThread(id)); }); if(ids?.length&&this.screen==='game'){ try{ this.renderTop(); if(this.chatOpen&&ids.includes(this.chatOpen)&&G.threads[this.chatOpen]){ G.threads[this.chatOpen].unread=0; this.renderThread(); } else if(!this.chatOpen) this.renderChats(); }catch(_){ } } },
  tour(iss,done,manual){
    let list=Experience.stops(iss||{});if(!list.length&&manual)list=MapV.allMarks().filter(m=>!m.site).slice(-4).map(m=>({...m,date:m.date||G.date}));if(G.v===2)list=list.filter(m=>Number.isFinite(m.lon)&&Number.isFinite(m.lat));
    if(!list.length){ if(manual) this.toast(null,'На карте нет активных меток'); done&&done(); return; }
    this._tourEnd?.(false);this._planEnd?.();this.closeCard();MapV.presentationMarks=list; MapV.tourIds=list.map(m=>m.id); let i=0, timer=null; const box=$('#tourBox');
    const end=(complete=true)=>{if(this._tourEnd!==end)return;this._tourEnd=null;clearTimeout(timer); StrikeFX.stop();box.classList.remove('on'); MapV.tourCur=null; MapV.dirty=true;  document.removeEventListener('keydown',key);MapV.presentationMarks=[];MapV.tourIds=null;if(complete)done&&done(); };
    const show=()=>{ clearTimeout(timer); if(i>=list.length) return end(); const mk=list[i]; MapV.tourCur=mk.id; MapV.flyTo(mk.lon,mk.lat,Math.max(MapV.z,26));const duration=StrikeFX.play(mk)?StrikeFX.duration():3500;
      box.innerHTML=`<div class="d">${esc(D.ru(mk.date||G.date))}${mk.engine==='strike'?' · Схема залпа':''}${mk.tag?' · '+esc(Game.cn(mk.tag)):''}</div><h3>${esc(mk.title)}</h3>${mk.list?'<ul style="margin:4px 0 6px 18px;padding:0">'+mk.list.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ul>':`<p>${esc(mk.text)}</p>`}<div class="tprog"><i></i></div><div class="tb"><div class="dots">${list.map((_,k)=>`<i class="${k===i?'on':''}"></i>`).join('')}</div><div class="sp"></div><button class="btn ghost sm" id="tSkip">${done?'Весь выпуск':'Закрыть'}</button><button class="btn pri sm" id="tNext">${i<list.length-1?'Далее →':(done?'Весь выпуск →':'Готово')}</button></div>`;
      box.classList.add('on'); const bar=box.querySelector('.tprog i'); bar.style.transition='none'; bar.style.width='0'; requestAnimationFrame(()=>{ bar.style.transition='width '+duration+'ms linear'; bar.style.width='100%'; });
      $('#tNext').onclick=()=>{ i++; show(); }; $('#tSkip').onclick=end; timer=setTimeout(()=>{ i++; show(); },duration); };
    const key=e=>{ if(e.key==='Escape')return end();if(e.key==='ArrowRight'||e.key===' '){ e.preventDefault(); i++; show(); } };
    this._tourEnd=end;document.addEventListener('keydown',key); show();
  },
  // ---- Хронология: проигрыватель хода в духе Pax Historia ----
  chronLoading(){
    // Один слот панели: действия закрываются, Хронология занимает их место.
    if(this.fold&&!this.fold.left){ this.fold.left=true; KV.setItem('pax_fold',JSON.stringify(this.fold)); this.applyFold(); }
    const el=$('#chron'); el.classList.add('on');
    el.innerHTML=`<div class="ch-head"><div class="ch-headtext"><small>События периода</small><b>Хронология</b><span>с ${esc(D.ru(G.date))}</span></div></div><div class="ch-body"><div class="sk"><i></i><i></i><i></i></div><div class="sk"><i></i><i></i><i></i><i></i></div><div class="sk"><i></i><i></i><i></i></div></div><div class="ch-foot" id="chronFoot">${G?.v===2?'ИИ ведёт мир и готовит последствия…':'Симуляция событий…'}</div>`;
  },
  chronHide(){
    $('#chron').classList.remove('on');
    this._chronKey&&document.removeEventListener('keydown',this._chronKey); this._chronKey=null;
    if(MapV){ MapV.chronMode=false; MapV.showFormations=this._formShow!==undefined?this._formShow:MapV.showFormations; MapV.dirty=true; }
    const A=G&&G.v!==2&&G.front&&G.front._anim; if(A) A.active=false;
    if(this._marksBackup){ G.marks=this._marksBackup; this._marksBackup=null; }
    if(this._wpBackup){ G.worldProjects=this._wpBackup; this._wpBackup=null; }
    if(this._presBackup){ MapV.presentationMarks=this._presBackup; this._presBackup=null; }
    MapV.dirty=true;
  },
  mapChangesFor(ev,iss){
    const p=Experience.place(ev,iss); if(!p) return 0;
    if(G?.v===2){const nm=AIWorld.norm(p.name||p.place||p.n||'');if(!nm)return 0;return (iss.front||[]).filter(f=>['captured','encircled'].includes(f.state)&&AIWorld.norm(f.n)===nm).length;}
    const nm=Front.norm(p.name||p.place||p.n||''); if(!nm) return 0;
    let n=0;
    for(const f of (iss.front||[])) if(['captured','encircled'].includes(f.state)&&Front.norm(f.n)===nm) n++;
    for(const s of (iss.strikes||[])) if(s.success&&Front.norm(s.place||'')===nm) n++;
    for(const s of (iss.siteEvents||[])) if(Front.norm(s.place||'')===nm) n++;
    return n;
  },
  chronicle(iss){
    if(!iss) return; this.paperIdx=G.issues.indexOf(iss);
    const news=Experience.news(iss).slice().sort((a,b)=>a.date<b.date?-1:1);
    const items=[];
    for(const e of news){
     const ch=this.mapChangesFor(e,iss);
     if(e.stub) continue;
     if(G?.v===2){if(!String(e.text||'').trim())continue;}
     else if(!ch&&String(e.text||'').length+String(e.quote||'').length<150) continue;
     items.push({date:e.date,ev:e,ch});
    }
    items.sort((x,y)=>x.date<y.date?-1:1);
    if(!items.length)items.push({date:iss.to,empty:true,ch:0});
    this._chron={iss,items,i:0};
    // Прогрессивная перекраска: кадры фронта от движка, карта показывается
    // на дату каждой карточки. Автоанимацию гасим — порядком управляет плеер.
    this._chron.anim=G.v!==2&&G.front&&G.front._anim&&G.front._anim.frames&&G.front._anim.frames.length>1?G.front._anim:null;
    if(this._chron.anim) this._chron.anim.active=false;
    // Пуленепробиваемое сокрытие сервисных меток: убираем их из данных, а не
    // только из отрисовки — ни один слой не сможет их нарисовать.
    this._marksBackup=G.marks||[]; G.marks=[];
    this._wpBackup=G.v!==2&&typeof WorldProjects!=='undefined'?G.worldProjects||[]:null;
    if(this._wpBackup) G.worldProjects=[];
    this._formShow=MapV.showFormations; MapV.showFormations=false;
    this._presBackup=MapV.presentationMarks; MapV.presentationMarks=[];
    MapV.chronMode=true;
    const el=$('#chron'); el.classList.add('on');
    el.innerHTML=`<div class="ch-head"><div class="ch-headtext"><small>События периода</small><b>Хронология</b><span>${esc(D.ru(iss.from))} — ${esc(D.ru(iss.to))}</span></div><button class="btn ghost sm" id="chClose" title="Закрыть хронологию" aria-label="Закрыть хронологию">×</button></div><div class="ch-body" id="chronBody"></div><div class="ch-nav" id="chronNav"></div>`;
    $('#chClose').onclick=()=>this.chronHide();
    this.chronReveal(0);
    this._chronKey&&document.removeEventListener('keydown',this._chronKey);
    this._chronKey=e=>{ if(!$('#chron').classList.contains('on')) return;
      if(e.key==='ArrowRight'||e.key===' '){ e.preventDefault(); this._chron.i<this._chron.items.length-1?this.chronReveal(this._chron.i+1):this.chronEnd(); }
      else if(e.key==='Escape'){ this.chronHide(); } };
    document.addEventListener('keydown',this._chronKey);
  },
  chronCardHtml(it,iss,idx){
    if(it.empty) return `<article class="ev"><div class="d">${esc(D.ru(iss.to))}</div><h4>Подтверждённых новостей пока нет</h4><p>Период отыгран, значимых событий не зафиксировано.</p></article>`;
    const mine=(it.ev.tags||[]).includes(G.player)||it.ev.siteVerified||it.ev.developmentVerified;
    const ch=it.ch, place=Experience.place(it.ev,iss), placeName=place&&(place.name||place.place||place.n);
    return `${ch?`<div class="ch-badge">${ch} ${ch===1?'изменение карты':ch<5?'изменения карты':'изменений карты'}</div>`:''}`+
      Experience.article(it.ev,iss,iss.events.indexOf(it.ev),new Set(),{noPhoto:true,inline:true})+
      (typeof placeName==='string'&&placeName.trim()?`<div class="ch-place"><span class="ch-place-icon" aria-hidden="true"><svg width="16" height="18" viewBox="0 0 16 18" fill="none"><path d="M8 16s5-4.2 5-9A5 5 0 0 0 3 7c0 4.8 5 9 5 9Z" stroke="currentColor" stroke-width="1.4"/><circle cx="8" cy="7" r="1.7" stroke="currentColor" stroke-width="1.3"/></svg></span><span><b>${esc(placeName)}</b><small>Место события на карте</small></span></div>`:'')+
      (mine?'':`<button class="btn ghost sm intervene" data-intervene="${iss.events.indexOf(it.ev)}">Вмешаться</button>`);
  },
  // Лента растёт вниз: «Следующее событие» дописывает карточку, а не меняет её.
  chronReveal(i){
    const C=this._chron;if(!C)return;C.i=Math.max(0,Math.min(C.items.length-1,i));
    const iss=C.iss,last=C.i===C.items.length-1;
    const body=$('#chronBody'); if(!body)return;
    // Лента не пересобирается целиком: дописывается только новая карточка
    // (с анимацией появления), прошлые остаются на месте и приглушаются.
    body.querySelectorAll('.ch-note').forEach(n=>n.remove());
    let have=body.querySelectorAll('.ch-item').length;
    if(have>C.i+1){ body.innerHTML=''; have=0; }
    let fresh=null;
    for(let k=have;k<=C.i;k++){
     const div=document.createElement('div'); div.className='ch-item'+(k===C.i?' enter':'');
     div.innerHTML=this.chronCardHtml(C.items[k],iss,k); body.appendChild(div); fresh=div;
    }
    body.querySelectorAll('.ch-item').forEach((n,k)=>n.classList.toggle('past',k<C.i));
    if(last&&this.playerInvolved(iss)){ const note=document.createElement('div'); note.className='ch-note enter'; note.textContent='Твоя страна участвовала в изменениях карты этого периода.'; body.appendChild(note); }
    if(fresh){
     const reduce=window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;
     const top=body.scrollTop+fresh.getBoundingClientRect().top-body.getBoundingClientRect().top-6;
     body.scrollTo({top:have?top:0,behavior:have&&!reduce?'smooth':'auto'});
    }
    $('#chronNav').innerHTML=`<div class="ch-prog"><span>Событие <b>${C.i+1} из ${C.items.length}</b></span><span>Хронология периода</span></div><div class="ch-progress" role="progressbar" aria-label="События периода" aria-valuemin="0" aria-valuemax="${C.items.length}" aria-valuenow="${C.i+1}"><i style="width:${(C.i+1)/C.items.length*100}%"></i></div><div class="ch-navrow">
     <button class="btn ghost sm" id="chPaper">Весь выпуск</button>
     <button class="btn pri sm" id="chNext">${last?'Продолжить '+D.ruS(iss.to)+' ▸':'Следующее событие →'}</button></div>`;
    $('#chNext').onclick=()=>{ last?this.chronEnd():this.chronReveal(C.i+1); };
    $('#chPaper').onclick=()=>{ this.chronHide(); this.paper(G.issues.indexOf(iss)); };
    document.querySelectorAll('#chronBody [data-intervene]').forEach(b=>b.onclick=()=>{
     const ev=iss.events[+b.dataset.intervene]; if(!ev) return;
     this.chronHide(); if(this.fold.left){ this.fold.left=false; KV.setItem('pax_fold',JSON.stringify(this.fold)); this.applyFold(); }
     const inp=$('#actIn'); inp.value=`Реакция на «${ev.title}»: `; inp.focus(); this.toast(null,'Опишите реакцию и добавьте в приказы');
    });
    // Камера летит к месту новейшей карточки; подпись остаётся на карте; фронт — на её дату.
    const it=C.items[C.i];
    const place=it.ev?Experience.place(it.ev,iss):null;
    if(place&&Number.isFinite(place.lon)&&Number.isFinite(place.lat)){
     MapV.flyTo(place.lon,place.lat,Math.max(MapV.z,54));
     if(!iss.labels)iss.labels=[];
     const key=iss.n+':'+it.ev.title;
     if(!iss.labels.some(l=>l.key===key)){ iss.labels.push({key,lon:place.lon,lat:place.lat,title:it.ev.title,issue:iss.n,date:it.ev.date||iss.to,born:performance.now()}); }
     else{ const l=iss.labels.find(l=>l.key===key); l.born=performance.now(); }
     if(G.v!==2){const nm=Front.norm(place.name||place.place||place.n||'');if(iss.strikes&&iss.strikes.some(s=>s.success&&Front.norm(s.place||'')===nm)&&/удар|ракет|обстрел|бомбардир/i.test((it.ev.title||'')+(it.ev.text||'')))StrikeFX.play({lon:place.lon,lat:place.lat,engine:'strike',icon:'war'});}
    }
    // Кадр фронта: карточке с изменениями карты — состояние ПОСЛЕ её изменений
    // (первый кадр с датой ≥ даты события, территория перекрашивается в момент
    // карточки); карточке без изменений — состояние на её дату.
    const A=C.anim;
    if(A&&A.frames&&A.frames.length){
     const fr=A.frames; let fi=fr.length-1;
     if(it.ch>0){ const f0=fr.findIndex(f=>f.date&&f.date>=it.date); fi=f0>=0?f0:fr.length-1; }
     else { fi=0; for(let k=0;k<fr.length;k++){ const fd=fr[k].date; if(fd&&fd<=it.date) fi=k; } }
     A.active=true; A.idx=fi; A.t=0;
    }
    MapV.dirty=true;
    // Плавное появление подписи: короткий цикл перерисовки.
    const t0=performance.now(); const tick=()=>{ MapV.dirty=true; if(performance.now()-t0<850) requestAnimationFrame(tick); }; requestAnimationFrame(tick);
  },
  chronEnd(){ this.chronHide(); this.renderAll(); },
  playerInvolved(iss){
    return (iss.terr||[]).some(t=>t.from===G.player||t.to===G.player)||(iss.front||[]).some(f=>f.by===G.player&&(f.state==='captured'||f.state==='encircled'));
  },
  markPop(mk){this._tourEnd?.(false);this._planEnd?.();StrikeFX.play(mk); const box=$('#tourBox'); MapV.tourCur=mk.id; MapV.dirty=true;
    box.innerHTML=`<div class="d">${esc(D.ru(mk.date||G.date))}${mk.engine==='strike'?' · Схема залпа':''}${mk.tag?' · '+esc(Game.cn(mk.tag)):''}</div><h3>${esc(mk.title)}</h3>${mk.list?'<ul style="margin:4px 0 6px 18px;padding:0">'+mk.list.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ul>':`<p>${esc(mk.text)}</p>`}<div class="tb"><div class="sp"></div>${G.v!==2&&mk.formation?(mk.tag===Formations.owner(G.player)?'<button class="btn ghost sm" id="tOrder">Отдать приказ</button>':''):`<button class="btn ghost sm" id="tPaper">Выпуск №${mk.issue}</button>`}<button class="btn pri sm" id="tNext">Закрыть</button></div>`;
    box.classList.add('on'); $('#tNext').onclick=()=>{ StrikeFX.stop();box.classList.remove('on'); MapV.tourCur=null; MapV.dirty=true; }; if($('#tOrder'))$('#tOrder').onclick=()=>{ box.classList.remove('on'); MapV.tourCur=null; MapV.dirty=true; const f=Formations.all().find(x=>'form_'+x.id===mk.id); const inp=$('#actIn'); if(inp&&f){ inp.value='Силами: '+f.name+' — '; inp.focus(); } }; if($('#tPaper'))$('#tPaper').onclick=()=>{ StrikeFX.stop();box.classList.remove('on'); MapV.tourCur=null; this.paper(Math.max(0,G.issues.findIndex(x=>x.n===mk.issue))); }; },
  busy(on,t){ this.busyOn=on; $('#busy').classList.toggle('on',on); if(t) $('#busyT').textContent=t; $('#busyS').textContent=''; $('#busyErr').innerHTML=''; document.querySelector('#busy .bbar').style.display=on?'':'none'; },
  busyErr(msg,retry){ $('#busyT').textContent='Не получилось рассчитать ход'; document.querySelector('#busy .bbar').style.display='none'; $('#busyS').textContent=''; $('#busyErr').innerHTML=esc(msg)+'<div><button class="btn pri sm" id="bRetry">Повторить</button><button class="btn ghost sm" id="bSet">Настройки ИИ</button><button class="btn ghost sm" id="bClose">Закрыть</button></div>'; $('#bRetry').onclick=()=>{ this.busyOn=false; retry(); }; $('#bClose').onclick=()=>this.busy(false); $('#bSet').onclick=()=>{ this.busy(false); this.settings(); }; },
  // ---- чаты ----
  renderChats(){
    const pane=$('#chatPane');
    if(this.chatOpen&&G.threads[this.chatOpen]) return this.renderThread();
    const th=Object.values(G.threads).sort((a,b)=>(a.id==='adv'?-1:b.id==='adv'?1:b.upd-a.upd));
    pane.innerHTML=`<div class="chead"><b><span class="panel-kicker">Международные связи</span><span class="chat-title">Дипломатия</span><small>Переписка с лидерами мира</small></b><button class="btn ghost sm" id="newChat">+ Чат</button><button class="fold" data-fold="right" title="Свернуть" style="transform:scaleX(-1)"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M15 5l-7 7 7 7"/></svg></button></div><div class="clist">${th.map(t=>{const last=t.msgs[t.msgs.length-1]; const ic=t.members.length>1?`<div class="stack">${t.members.slice(0,3).map(m=>this.av(m)).join('')}</div>`:this.av(t.members[0]); return `<button class="ci" type="button" data-id="${t.id}">${ic}<div class="tx"><b>${esc(t.title)}</b><span>${last?esc((last.from==='ME'?'Вы: ':'')+last.text):'Нет сообщений'}</span></div>${t.unread?`<div class="badge">${t.unread}</div>`:''}</button>`;}).join('')}<div class="empty" style="margin:10px 4px">Нажмите на страну на карте и выберите «Написать», или создайте групповой чат.</div></div>`;
    pane.querySelector('.clist').onclick=e=>{ const c=e.target.closest('.ci'); if(c) this.openThread(c.dataset.id); };
    $('#newChat').onclick=()=>this.newChat();
  },
  openThread(id){ if(innerWidth<=760&&this.fold){this.fold.left=true;KV.setItem('pax_fold',JSON.stringify({...this.fold,right:false}));} if(this.fold&&this.fold.right){ this.fold.right=false; KV.setItem('pax_fold',JSON.stringify(this.fold)); this.applyFold(); } else if(innerWidth<=760&&this.fold)this.applyFold(); this.chatOpen=id; if(G.threads[id]) G.threads[id].unread=0; this.renderThread(); },
  // 2.0 beta 18: a plan waiting for the player's word — answered in the chat.
  approvalCard(m){
    if(G?.v===2)return '';
    if(m?.from!=='ADV'||!m.approval||typeof WorldSim==='undefined'||!WorldSim.approvals)return '';
    const a=WorldSim.approvals().find(x=>x.id===m.approval.id),state=a?WorldSim.approvalState(a):'expired';
    const label={pending:'Ждёт вашего решения: ответьте советнику — «Даю добро» или «Отклонить».',approved:a?.kind==='plan'?'Утверждено: распоряжение о реализации добавлено в приказы следующего хода.':'Утверждено: реализация начнётся со следующего хода.',rejected:'Отклонено.',expired:'Предложение устарело.'}[state]||'';
    return label?`<section class="advisor-order approval-${state}"><small>${state==='approved'?'✓ ':state==='rejected'?'✗ ':''}${esc(label)}</small></section>`:'';
  },
  advisorOrderCard(m,index){
    const state=Game.advisorOrderState(m);if(!state)return '';
    const label={pending:'Отдать приказ',queued:'В очереди на следующий ход',submitted:'Передан на исполнение',expired:'Предложение устарело'}[state];
    return `<section class="advisor-order"><small>Предлагаемое распоряжение</small><p>${esc(m.orderSuggestion.text)}</p><button class="btn pri sm" data-advisor-order="${index}" ${state!=='pending'||this.busyOn||this.pend?.adv?'disabled':''}>${label}</button><small>${state==='pending'?'Начнёт исполняться после перехода хода.':state==='queued'?'Можно убрать из списка приказов до перехода хода.':state==='expired'?'Попросите советника уточнить приказ с учётом новой обстановки.':'Результат смотрите в итогах соответствующего хода.'}</small></section>`;
  },
  renderThread(){
    const th=G.threads[this.chatOpen], pane=$('#chatPane'); this.cdraft=this.cdraft||{}; this.pend=this.pend||{}; const typing=!!this.pend[th.id];
    const old=$('#cIn'); const hadFocus=old&&document.activeElement===old; const selS=old?old.selectionStart:null;
    const oldPaint=this._threadPaint,from=oldPaint&&oldPaint.game===G&&oldPaint.id===th.id&&th.msgs.length>oldPaint.count?oldPaint.count:th.msgs.length;this._threadPaint={game:G,id:th.id,count:th.msgs.length};
    const sub=th.id==='adv'?'Ваш главный советник':th.members.map(m=>{const c=G.C[m]||{};return c.L?c.L:Game.cn(m);}).join(', ');
    pane.innerHTML=`<div class="chead"><button class="btn ghost sm icon" id="cBack"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M15 5l-7 7 7 7"/></svg></button>${th.members.length>1?'':this.av(th.members[0])}<b><span class="panel-kicker">Переписка</span><span class="chat-title">${esc(th.title)}</span><small>${esc(sub)}</small></b><button class="fold" data-fold="right" title="Свернуть" style="transform:scaleX(-1)"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M15 5l-7 7 7 7"/></svg></button></div>
    <div class="msgs" id="msgs">${th.msgs.map((m,index)=>{ if(m.from==='SYS') return `<div class="m sys ${index>=from?'enter':''}"><div class="bub">${esc(m.text)}</div></div>`; const me=m.from==='ME'; const nm=me?'':(m.from==='ADV'?'Советник':(Game.leader(m.from)||Game.cn(m.from))+(th.members.length>1?' · '+Game.cn(m.from):'')); return `<div class="m ${me?'me':''} ${index>=from?'enter':''}">${me?'':this.av(m.from)}<div class="bub">${me?'':`<small>${esc(nm)} · ${esc(D.ruS(m.date))}</small>`}${esc(m.text)}${th.id==='adv'?this.advisorOrderCard(m,index)+this.approvalCard(m):''}</div></div>`; }).join('')}${typing?`<div class="m">${(()=>{ const who=typeof this.pend[th.id]==='string'?this.pend[th.id]:th.members.length===1?th.members[0]:th.next&&th.members.includes(th.next)?th.next:null; return who?this.av(who):'<div class="mono av" style="background:#3a3a3a" title="Отвечающий станет известен вместе с ответом">…</div>'; })()}<div class="bub typing"><span></span><span></span><span></span> <small id="typingModel" style="display:inline;margin-left:6px"></small></div></div>`:''}</div>
    ${th.id!=='adv'&&th.members.length>1&&!typing?`<div class="floor"><span>${th.next?`<b>${esc(Game.leader(th.next)||Game.cn(th.next))}</b> просит слово`:'Передать слово:'}</span>${th.members.map(t=>`<button class="fl ${th.next===t?'on':''}" data-give="${t}" title="Дать слово: ${esc(Game.leader(t)||Game.cn(t))}">${this.av(t)}<i>${esc((Game.leader(t)||Game.cn(t)).split(' ').slice(-1)[0])}</i></button>`).join('')}</div>`:''}
    ${(()=>{ if(th.id==='adv'||!th.msgs.some(m=>m.from==='ME')) return ''; const hint=th.msgs.filter(m=>m.from!=='SYS').at(-1)?.dealHint, busy=!!this.pend['deal_'+th.id]; return `<div class="dealbar${hint?' hint':''}">${hint?`<span>Похоже, вы договорились: ${esc(hint.text)}</span>`:'<span>Договорились? Закрепите — ИИ будет вести договорённость в следующих ходах.</span>'}<button class="btn ${hint?'pri':'ghost'} sm" id="cDeal" ${typing||busy?'disabled':''}>${busy?'Закрепляю…':'Закрепить договорённость'}</button></div>`; })()}
    <div class="cin"><textarea id="cIn" aria-label="Сообщение" rows="2" placeholder="${typing?'Можно писать — отправить получится после ответа…':(th.id==='adv'?'Спросите советника…':'Сообщение…')}"></textarea><button class="btn pri" id="cSend" aria-label="Отправить сообщение" ${typing?'disabled':''}><svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M3 20l18-8L3 4v6l12 2-12 2z"/></svg></button></div>`;
    const ms=$('#msgs'); ms.scrollTop=ms.scrollHeight;
    const inp=$('#cIn'); inp.value=this.cdraft[th.id]||''; inp.oninput=()=>{ this.cdraft[th.id]=inp.value; };
    $('#cBack').onclick=()=>{ this.chatOpen=null; this.renderChats(); };
    const send=async(give)=>{ const id=this.chatOpen; if(this.pend[id]) return; const t=give?null:$('#cIn').value.trim(); if(!t&&!give) return;
      if(t) this.cdraft[id]=''; this.pend[id]=give||1;
      try{ const p=Game.chat(id,t,give); this.renderThread(); await p; Sound.play('message'); }catch(e){ console.error(e); Sound.play('error'); Game.post(id,'SYS','Ошибка ИИ: '+e.message); }
      delete this.pend[id];
      this.renderTop();
      // 2.0 beta 18: an approved plan may have queued its order.
      if(id==='adv'&&typeof this.renderComposer==='function') this.renderComposer();
      if(this.chatOpen===id) this.renderThread();
      else { const th2=G.threads[id]; if(th2){ th2.unread=(th2.unread||0)+1; this.renderTop(); if(!this.chatOpen) this.renderChats(); this.toast(th2.members[0],'Ответ в чате: '+th2.title,()=>this.openThread(id)); } } };
    pane.querySelectorAll('[data-advisor-order]').forEach(b=>b.onclick=()=>{if(this.busyOn||this.pend.adv)return;const index=Number(b.dataset.advisorOrder);if(Game.advisorOrderState(G.threads.adv?.msgs[index])==='pending'&&!this.canAddOrder())return;if(!Game.acceptAdvisorOrder(index))return;this.renderComposer();this.renderTop();this.renderThread();this.toast(null,'Приказ добавлен на следующий ход');});
    pane.querySelectorAll('[data-give]').forEach(b=>b.onclick=()=>send(b.dataset.give));
    // 2.0 beta 20: a chat agreement is recorded only by the player's press.
    const db=$('#cDeal'); if(db) db.onclick=async()=>{ const id=this.chatOpen,k='deal_'+id; if(this.pend[k]||this.pend[id]) return; this.pend[k]=1; this.renderThread();
      try{ await Deals.fix(id); Sound.play('message'); }catch(e){ console.error(e); Sound.play('error'); Game.post(id,'SYS','Ошибка ИИ: '+e.message); }
      delete this.pend[k]; Store.auto(); if(this.chatOpen===id) this.renderThread(); };
    $('#cSend').onclick=()=>send(); inp.onkeydown=e=>{ if(e.key==='Enter'&&!e.shiftKey){ e.preventDefault(); send(); } };
    if(hadFocus||!typing){ inp.focus(); const n=selS!=null&&hadFocus?Math.min(selS,inp.value.length):inp.value.length; inp.setSelectionRange(n,n); }
  },
  newChat(){
    const tags=[...new Set([...Object.keys(G.C),...Object.keys(Game.cname)])].filter(t=>t!==G.player&&Game.regions.some(r=>Game.owner(r.id)===t)).sort((a,b)=>((G.C[b]&&G.C[b].key?1:0)-(G.C[a]&&G.C[a].key?1:0))||Game.cn(a).localeCompare(Game.cn(b),'ru'));
    const sel=new Set();
    this.modal(`<div class="chip"><i></i>Новый чат</div><h2>С кем переписка?</h2><p class="l">Выберите одну страну для личного чата или несколько — для саммита.</p><div class="fld"><input id="pkF" placeholder="Поиск страны…"></div><div class="fld" id="gName" style="display:none"><label>Название группы</label><input id="pkN" placeholder="Например: Переговоры в Стамбуле"></div><div class="picker" id="pk">${tags.map(t=>`<button data-t="${t}">${this.av(t)}<span>${esc(Game.cn(t))}</span></button>`).join('')}</div><div class="mf"><button class="btn ghost" data-a="mclose">Отмена</button><button class="btn pri" id="pkGo" disabled>Открыть чат</button></div>`);
    $('#pk').onclick=e=>{ const b=e.target.closest('button'); if(!b) return; const t=b.dataset.t; sel.has(t)?sel.delete(t):sel.add(t); b.classList.toggle('on',sel.has(t)); $('#pkGo').disabled=!sel.size; $('#gName').style.display=sel.size>1?'':'none'; };
    $('#pkF').oninput=e=>{ const q=e.target.value.toLowerCase(); $('#pk').querySelectorAll('button').forEach(b=>b.style.display=Game.cn(b.dataset.t).toLowerCase().includes(q)?'':'none'); };
    $('#pkGo').onclick=()=>{ const m=[...sel]; let id; if(m.length===1){ Game.C(m[0]); id=Game.threadFor(m[0]).id; } else { m.forEach(t=>Game.C(t)); id='g_'+Date.now().toString(36); Game.addThread(id,m,$('#pkN').value.trim()||m.map(t=>Game.cn(t)).join(', ')); } this.closeModal(); this.openThread(id); };
  },
  // ---- карточка страны ----
  countryResourceCard(tag){
    const r=G.ai?.resources?.[tag],damage=(G.ai?.damage?.[tag]||[]);
    if(!r&&!damage.length)return '<div class="cc-r">Оценка ресурсов и состояния тыла пока не поступала.</div>';
    return `<div class="cc-r"><b>Ресурсы и тыл</b><br>${r?`Боезапас: <b>${r.ammo==null?'—':esc(Overview.n(r.ammo))}</b>${r.ammo==null?'':' усл. ед.'}${r.note?'<br>'+esc(r.note):''}`:''}${damage.length?'<br><b>Повреждения:</b><br>'+damage.map(d=>esc(Game.regById[d.region]?.n||d.region)+': снабжение '+Math.round(d.logistics*100)+'%, производство '+Math.round(d.production*100)+'%'+(d.note?' — '+esc(d.note):'')).join('<br>'):''}</div>`;
  },
  countryCard(tag,reg){
    const c=G.C[tag]||{name:Game.cn(tag)}; const me=tag===G.player;
    const en=Game.enemies(tag), pacts=G.pacts.filter(p=>p.parties.includes(tag)).slice(-4);
    const rel=me?'':(Game.atWar(tag,G.player)?'<span class="tag war">В войне с вами</span>':'')+(G.pacts.some(p=>p.parties.includes(tag)&&p.parties.includes(G.player))?'<span class="tag ally">Есть договорённости</span>':'');
    const nreg=Game.regionsOf(tag).length;
    let rg=''; if(reg&&!reg.whole){ const o=Game.owner(reg.id); rg=`<div class="cc-r">Регион: <b>${esc(reg.n)}</b>${o!==reg.c?' · исторически: '+esc(Game.cn(reg.c)):''}${G.contest[reg.id]?' · <span style="color:#f0a59e">идут бои ('+esc(Game.cn(G.contest[reg.id]))+' наступает)</span>':''}</div>`; }
    else if(reg&&G.contest[reg.id]) rg=`<div class="cc-r"><span style="color:#f0a59e">Идут бои: наступает ${esc(Game.cn(G.contest[reg.id]))}</span></div>`;
    $('#card').innerHTML=`<div class="cc-h">${this.portrait(tag,c.img,c.L||c.name,'')}<div><h3>${esc(c.name||Game.cn(tag))}</h3><p>${c.L?esc(c.lt+' · '+c.L):'Глава государства'}</p></div><button class="x" id="ccX"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>${rg}
      <div class="tags">${me?'<span class="tag">Ваша страна</span>':''}${rel}${en.length?`<span class="tag war">Война: ${esc(en.map(x=>Game.cn(x)).join(', '))}</span>`:''}${c.gov?`<span class="tag">${esc(c.gov)}</span>`:''}${nreg>1?`<span class="tag">${nreg} регионов</span>`:''}</div>
      ${c.lore?`<div class="cc-l">${c.key?'<span style="color:var(--mut2);font-size:11px;letter-spacing:.08em;text-transform:uppercase">Исходная обстановка</span><br>':''}${esc(c.lore)}</div>`:'<div class="cc-l" style="color:var(--mut2)">Подробности об этой стране ИИ берёт из своих знаний о мире на 2022 год.</div>'}
      ${(()=>{const e=Game.nextElec(tag)[0];return e?`<div class="cc-r">Ближайшие выборы: <b>${esc(D.ru(e.date))}</b> — ${esc(e.type.replace(/ \(.*\)/,''))}</div>`:'';})()}${pacts.length?`<div class="cc-r">Договоры: ${pacts.map(p=>esc(p.text)).join(' · ')}</div>`:''}
      ${G.v===2?this.countryResourceCard(tag):(()=>{if(!c.key&&!G.military?.sides?.[tag])return '';const p=Military.profile(tag);if(!me){const w=v=>v<42?'ниже прежнего уровня':v<48?'немного ниже прежнего':v<53?'без заметных изменений':v<60?'заметно выросло':'существенно выросло';return `<div class="cc-r"><b>Армия · оценка разведки</b><br>${Object.entries(p.values).map(([k,v])=>esc(Military.labels[k])+': '+w(v)).join('<br>')}<div class="mini">Косвенная оценка по открытым источникам и донесениям. Достоверность: средняя.</div></div>`;}return `<div class="cc-r"><b>Развитие армии</b><br>${Object.entries(p.values).map(([k,v])=>esc(Military.labels[k])+': <b>'+v.toFixed(1)+'/100</b>').join('<br>')}<div class="mini">Исходный уровень — 50. Показатели растут по мере испытаний, обучения и внедрения.</div>${p.programs.length?'<br><b>Действующие программы</b><br>'+p.programs.map(x=>esc(Military.labels[x.kind])+' · с '+esc(D.ru(x.start))).join('<br>'):''}</div>`;})()}
      <div class="cc-b">${me?'<button class="btn ghost sm" id="ccAdv">Спросить советника</button>':'<button class="btn pri sm" id="ccMsg">Написать</button><button class="btn ghost sm" id="ccAct">В приказы</button>'}</div>`;
    $('#card').classList.add('on');
    $('#ccX').onclick=()=>this.closeCard();
    if(me) $('#ccAdv').onclick=()=>{ this.openThread('adv'); };
    else { $('#ccMsg').onclick=()=>{ Game.C(tag); this.openThread(Game.threadFor(tag).id); this.closeCard(); }; $('#ccAct').onclick=()=>{ const i=$('#actIn'); i.value=(i.value?i.value+' ':'')+Game.cn(tag)+': '; i.focus(); }; }
  },
  closeCard(){ $('#card').classList.remove('on'); if(MapV.sel){ MapV.sel=null; MapV.dirty=true; } },
  tip(h,x,y){ const t=$('#tip'); if(!h){ t.style.opacity=0; return; } const rect=MapV.cv.getBoundingClientRect(),ctl=G.v!==2&&Front.has(h.r.id)?MapV.controlAt(x-rect.left,y-rect.top):null,o=ctl?ctl.tag:Game.owner(h.r.id),shares=G.v!==2&&Front.has(h.r.id)?Front.shares(h.r.id):[];t.innerHTML=`<b>${esc(Game.cn(o))}</b>${h.r.whole?'':`<small>${esc(h.r.n)}</small>`}${shares.length>1?'<small>'+shares.filter(x=>x.p>=0.01).map(x=>esc(Game.cn(x.tag))+' '+Math.round(x.p*100)+'%').join(' · ')+'</small>':''}${(ctl?ctl.gray:G.contest[h.r.id])?'<small style="color:#f0a59e">'+(G.v===2?'оспариваемая область':'полоса боёв')+'</small>':''}`; t.style.opacity=1; t.style.left=(x+14)+'px'; t.style.top=(y+14)+'px'; },
  // ---- управление и итоги ----
  orderLabel(s){return String(s&&typeof s==='object'?s.t:s||'').replace(/\s*\[(?:разведка|операция):[^\]]+\]/gi,'');},
  queueOrder(text,projectCommand){if(!G.drafts.some(a=>a.t===text)){if(!this.canAddOrder())return;G.drafts.push({k:'act',t:text,...(projectCommand?{projectCommand}:{})});}Store.auto();this.renderComposer();this.toast(null,'Распоряжение добавлено на следующий ход');},
  summary(i){
    const issue=G.issues[i];if(!issue)return;
    this.modal(Overview.summary(issue),true);
    $('#summaryPaper').onclick=()=>this.paper(i);$('#summaryMap').onclick=()=>{this.closeModal();this.tour(issue,null,true);};
    document.querySelectorAll('[data-question-tab]').forEach(b=>b.onclick=()=>this.dashboard(b.dataset.questionTab));
  },
  dashboardV2(tab='operations'){
    const procs=G.procs||[],last=G.issues.at(-1);
    const body=tab==='operations'?Overview.v2Operations(procs):tab==='programs'?Overview.v2Programs(procs):Overview.v2Resources();
    this.modal(`<div class="strategy-dashboard"><div class="chip">Управление государством</div><h2>${esc(Game.cn(G.player))} · ${esc(D.ru(G.date))}</h2><nav class="strategy-tabs">${[['operations','Операции'],['programs','Проекты и процессы'],['resources','Боезапас и повреждения']].map(([k,l])=>`<button class="btn ${tab===k?'pri':'ghost'} sm" data-strategy-tab="${k}">${l}</button>`).join('')}</nav><p class="l">Пауза, отмена и изменение проекта — приказы. ИИ применит их на следующем ходе.</p>${body}<div class="mf"><button class="btn pri" data-a="mclose">Закрыть</button></div></div>`,true);
    document.querySelectorAll('[data-strategy-tab]').forEach(b=>b.onclick=()=>this.dashboardV2(b.dataset.strategyTab));
    document.querySelectorAll('[data-proc-id]').forEach(b=>b.onclick=()=>{const p=procs.find(p=>p.id===b.dataset.procId);if(!p)return;const cmd=b.dataset.procCmd;this.queueOrder(`${cmd} процесс «${p.title}» [процесс:${p.id}]`);b.disabled=true;b.textContent='Приказ добавлен';});
  },
  dashboard(tab='operations'){
    if(G.v===2)return this.dashboardV2(tab);
    Strategy.restore();const s=Strategy.ensure(),ops=s.operations.filter(o=>o.by===G.player),programs=Strategy.programs(G.player),last=G.issues.at(-1),status={active:'Действует',paused:'Приостановлена',cancelled:'Отменена',done:'Завершена'},n=v=>Number(v||0).toLocaleString('ru-RU',{maximumFractionDigits:3});
    let body='';
    if(tab==='operations')body=Overview.operations(ops,last);
    if(tab==='programs')body=Overview.programs(programs)+(typeof WorldSim==='undefined'?'':WorldSim.panel());
    if(tab==='resources')body=Overview.resources(s);
    this.modal(`<div class="strategy-dashboard"><div class="chip">Управление государством</div><h2>${esc(Game.cn(G.player))} · ${esc(D.ru(G.date))}</h2><nav class="strategy-tabs">${[['operations','Операции'],['programs','Программы и расходы'],['resources','Боезапас и повреждения']].map(([k,l])=>`<button class="btn ${tab===k?'pri':'ghost'} sm" data-strategy-tab="${k}">${l}</button>`).join('')}</nav>${body}<div class="mf"><button class="btn pri" data-a="mclose">Закрыть</button></div></div>`,true);
    document.querySelectorAll('[data-strategy-tab]').forEach(b=>b.onclick=()=>this.dashboard(b.dataset.strategyTab));
    document.querySelectorAll('[data-world-project]').forEach(b=>b.onclick=()=>{const p=WorldSim.ensure().projects.find(p=>p.id===b.dataset.worldProject&&p.owner===G.player);if(!p)return;this.queueOrder(b.dataset.worldCommand+' программу «'+p.title+'»',{id:p.id,command:b.dataset.worldCommand});b.disabled=true;b.textContent='Распоряжение добавлено';});
    document.querySelectorAll('[data-op-id]').forEach(b=>b.onclick=()=>{const op=s.operations.find(o=>o.id===b.dataset.opId);this.queueOrder(`${b.dataset.opCmd} операцию «${op.title}» [операция:${op.id}]`);b.disabled=true;b.textContent='Распоряжение добавлено';});
    document.querySelectorAll('[data-program-kind]').forEach(b=>b.onclick=()=>{const kind=b.dataset.programKind,type=b.dataset.programType,p=type==='economic'?Economy.ensure().policies[G.player]?.[kind]:Military.profile(G.player).programs.find(p=>p.kind===kind);if(!p)return;this.queueOrder('Приостановить '+(p.text||p.title));b.disabled=true;b.textContent='Распоряжение добавлено';});
  },
  // ---- лента периода (вместо газетных колонок) ----
  resultCard(r,a,is){
    const okc=s=>/ошиб/i.test(s)?['fail','Ошибка']:/усп/i.test(s)?['ok','Успех']:/част/i.test(s)?['part','Частично']:['fail','Провал'];
    const [c,l]=r.ok==='частично'&&['development','civilian','assignment'].includes(r.kind)?['part','В работе']:okc(r.ok);
    const text=String(r.text||''),full=G.v===2;
    return `<article class="ev mine order-result" data-order-result="${esc(r.n)}"><div class="d">${esc(D.ru(is.to))} · Ваше решение</div><h4>${esc(this.orderLabel(a)||('Поручение '+(r.n||'')))}</h4><p><span class="mark ${c}">${l}.</span> ${esc(full?text:Experience.excerpt(text,220))}</p>${!full&&text.length>220?`<details class="result-details"><summary>Полный результат</summary><p>${esc(text)}</p></details>`:''}${r.details?(full?`<p class="ev-detail">${esc(r.details)}</p>`:`<details class="result-details"><summary>${G.v===2?'Подробности последствий':'Расчёт движка'}</summary><p>${esc(r.details)}</p></details>`):''}</article>`;
  },
  // Override journal: where the engine trimmed the model and why.
  journalHtml(is){ if(G?.v===2)return '';const rows=is.journal||[]; if(!rows.length) return ''; const kind={claim:'Территория',front:'Фронт',strike:'Удар',stat:'Показатель',order:'Приказ',project:'Программа',stock:'Боезапас'};
    return `<details class="paper-fold"><summary>Поправки движка (${rows.length})</summary><div class="paper-data"><p class="l">Где расчёт мира не совпал с текстом ИИ и что применено. ИИ видит эти поправки на следующем ходу.</p>${rows.map(j=>`<div class="mini"><b>${esc(kind[j.kind]||'Поправка')}</b> · ${esc(j.what||'')}${j.asked!==''&&j.asked!=null?` — заявлено: ${esc(String(j.asked))}`:''}${j.applied!==''&&j.applied!=null?`; применено: ${esc(String(j.applied))}`:''}${j.reason?`<br><span class="why">${esc(j.reason)}</span>`:''}</div>`).join('')}</div></details>`; },
  paper(i){
    if(i<0) return; this.paperIdx=i; const is={...G.issues[i]}; const me=G.player;
    // Лента в духе Pax Historia: вертикальная хронология карточек по датам.
    // Итоги приказов — обычные карточки с пометкой «Ваше решение», не секция.
    is.frontStates=(is.frontStates||[]).filter(s=>s.tracked!==false&&['encircled','assault'].includes(s.status)||(is.front||[]).some(f=>f.n===s.name&&f.by===s.by)).slice(0,8);
    const news=Experience.news(is).slice().sort((a,b)=>a.date<b.date?-1:1);
    const lead=news[0]||{title:is.head||'Итоги периода',text:'Подтверждённых новостей пока нет.',date:is.to,tags:[]};
    const featurePhoto=Experience.photo(lead,is);
    const usedPhotos=new Set(featurePhoto?[featurePhoto.key]:[]);
    // Закреплённая карточка — главное событие периода.
    const ptags=(lead.tags||[]).map(t=>Game.cn(t)).filter(Boolean).join(' · ');
    const ploc=Experience.place(lead,is);
    const pphoto=featurePhoto?`<figure><img src="${featurePhoto.data}"${featurePhoto.focus?` style="object-position:${featurePhoto.focus}"`:""} alt="${esc(featurePhoto.title)}" loading="lazy"><figcaption>Иллюстрация · уменьшено, ч/б · ${esc(featurePhoto.author)} · <a href="${featurePhoto.source}" target="_blank" rel="noopener">${esc(featurePhoto.license)}</a></figcaption></figure>`:(!Object.hasOwn(lead,'illustration')&&is.photo&&IMG[is.photo]?`<figure><img src="${IMG[is.photo]}" alt="Иллюстрация к теме периода"><figcaption>Иллюстрация · уменьшено, ч/б · архивное фото</figcaption></figure>`:'');
    const leadFull=G?.v===2||is.full===true;
    const pinned=`<article class="ev pinned ${featurePhoto?'illustrated':''}"><div class="d">${esc(D.ru(lead.date))}${ptags?' · '+esc(ptags):''}</div><h2>${esc(lead.title)}</h2>${leadFull&&lead.cause?`<div class="ev-cause">${esc(lead.cause)}</div>`:''}${pphoto}${leadFull?`<p>${esc(lead.text)}</p>${Experience.quoteHtml(lead.quote)}${lead.details?`<p class="ev-detail">${esc(lead.details)}</p>`:''}`:`<p>${esc(Experience.excerpt(lead.text,420))}</p>${lead.text.length>420||lead.details?`<details class="result-details"><summary>Читать подробности</summary><p>${esc(lead.text)}</p>${lead.details?'<p>'+esc(lead.details)+'</p>':''}</details>`:''}`}${ploc?`<button class="paper-location" data-news-place="${is.events.indexOf(lead)}">Показать на карте ↗</button>`:''}</article>`;
    // Лента: события по датам; на чужих событиях — «Вмешаться».
    const items=[];
    for(const e of news){
     if(e===lead)continue;
     const mine=(e.tags||[]).includes(me)||e.siteVerified||e.developmentVerified;
     const html=Experience.article(e,is,is.events.indexOf(e),usedPhotos)+(mine?'':`<button class="btn ghost sm intervene" data-intervene="${is.events.indexOf(e)}">Вмешаться</button>`);
     items.push({date:e.date,html});
    }
    items.sort((x,y)=>x.date<y.date?-1:1);
    // Данные периода — один сворачиваемый блок вместо колонки показателей.
    const st=is.stats.filter(s=>s.tag===me); const cur=G.C[me].s;
    const snap=JSON.parse(JSON.stringify(cur)); for(let k=G.issues.length-1;k>i;k--) G.issues[k].stats.filter(s=>s.tag===me).forEach(s=>{ if(s.f==='cur'){ if(snap.cur) snap.cur[1]=s.from; } else snap[s.f]=s.from; });
    const rows=PUBLIC_FIELDS.filter(f=>snap[f]!=null).map(f=>{ const ch=st.find(s=>s.f===f); const v=f==='cur'?snap.cur[1]:snap[f]; let dl=''; if(ch&&ch.from!=null){ const d=ch.to-ch.from; const good=f==='inf'||f==='un'||f==='cur'?d<0:d>0; dl=`<span class="dl ${good?'up':'dn'}">${d>0?'▲':'▼'} ${f==='cur'||f==='gdp'?Math.abs(+d.toPrecision(3)):Math.abs(d).toFixed(1).replace(/\.0$/,'')}</span>`; }
      const nm=f==='cur'?`Курс ${snap.cur[0]} за $`:FIELDS[f][0]; return `<tr><td>${esc(nm)}${ch&&ch.why?`<span class="why">${esc(ch.why)}</span>`:''}</td><td>${fmtN(v,f)}${dl}</td></tr>`; }).join('');
    const others=is.stats.filter(s=>s.tag!==me&&PUBLIC_FIELDS.includes(s.f)).map(s=>`<div class="mini"><b>${esc(Game.cn(s.tag))}</b>: ${esc(s.f==='cur'?'курс':FIELDS[s.f][0].toLowerCase())} ${fmtN(s.from,s.f)} → ${fmtN(s.to,s.f)}${s.why?' — '+esc(s.why):''}</div>`).join('');
    const terr=(is.terr||[]).map(t=>`<div class="mini">${esc(Game.regById[t.id].n)}: ${esc(Game.cn(t.from))} → <b>${esc(Game.cn(t.to))}</b>${t.why?' — '+esc(t.why):''}</div>`).join('');
    const lead2=(is.lead||[]).map(l=>`<div class="mini"><b>${esc(Game.cn(l.tag))}</b>: ${esc(l.from||'—')} → ${esc(l.to)}${l.why?' — '+esc(l.why):''}</div>`).join('');
    const data=`<h3>Показатели · ${esc(Game.cn(me))}</h3><table class="stt">${rows}</table>${this.lossPanel(is)}${this.operationPanel(is)}${terr?`<h3>Границы</h3>${terr}`:''}${(is.front||[]).length?`<h3>Фронт: операции</h3>${[...new Set(is.front.map(f=>f.by))].map(by=>`<div class="mini"><b>${esc(Game.cn(by))}</b>: ${esc(is.front.filter(f=>f.by===by).map(f=>f.state==='captured'?'контроль: '+f.n:f.state==='encircled'?'окружение: '+f.n:f.type==='encircle'?'охват: '+f.n:'продвижение к '+f.n).join(', '))}</div>`).join('')}`:''}${(is.frontStates||[]).filter(s=>s.status!=='inactive').length?`<h3>Положение на фронте</h3>${is.frontStates.filter(s=>s.status!=='inactive').map(s=>`<div class="mini"><b>${esc(s.name)}</b>: ${esc(s.status==='encircled'?'сухопутное окружение':s.status==='assault'?'бои на подступах, снабжение сохраняется':'под контролем '+Game.cn(s.by))}</div>`).join('')}`:''}${is.stoppedForDiplomacy?`<div class="mini">Перемотка остановлена для реакции на дипломатическое событие.</div>`:''}${(is.frontRejected||[]).length?`<h3>Невыполненные планы</h3>${is.frontRejected.map(f=>`<div class="mini"><b>${esc(f.place)}</b> · ${esc(Game.cn(f.by))}: ${esc(WarReport.reason(f))}</div>`).join('')}`:''}${(is.military||[]).length?`<h3>Развитие армий</h3>${is.military.map(m=>`<div class="mini"><b>${esc(Game.cn(m.tag))}</b> · ${esc(Military.labels[m.kind])}: ${m.from} → ${m.to}</div>`).join('')}`:''}${lead2?`<h3>Смена власти</h3>${lead2}`:''}${others?`<h3>Мир в цифрах</h3>${others}`:''}`;
    this.modal(`<div class="paper"><div class="mast"><h1>Мировой вестник</h1><div class="ln"><span>№ ${is.n}</span><span>${is.from===is.to?esc(D.ru(is.to)):esc(D.ru(is.from))+' — '+esc(D.ru(is.to))}</span><span>${esc(Experience.excerpt(is.head||'',80))}</span></div></div>
      ${pinned}
      ${(is.results||[]).length?`<h3>Ваши решения</h3><div class="feed order-results">${(is.results||[]).map(r=>this.resultCard(r,(is.acts||[])[r.n-1],is)).join('')}</div>`:''}
      <div class="feed">${items.map(x=>x.html).join('')||'<div class="mini" style="padding:10px 0">Без значимых событий.</div>'}</div>
      <details class="paper-fold"><summary>Данные периода</summary><div class="paper-data">${data}</div></details>
      ${this.journalHtml(is)}
      ${typeof Briefing!=='undefined'?`<details class="paper-fold"><summary>Утренний брифинг министров</summary>${Briefing.html(is,esc)}</details>`:''}
      <details class="paper-fold"><summary>Совершенно секретно · доклад руководителю</summary><div class="secret-report">${this.secretHtml(is)}</div></details>
      <div class="pnav"><button class="btn ghost sm" id="pPrev" ${i?'':'disabled'}>← Предыдущий</button><button class="btn pri sm" data-a="mclose">Закрыть</button><button class="btn ghost sm" id="pNext" ${i<G.issues.length-1?'':'disabled'}>Следующий →</button><button class="btn ghost sm" id="pPlay">▸ Проиграть выпуск</button></div></div>`,true);
    $('#pPrev').onclick=()=>this.paper(i-1); $('#pNext').onclick=()=>this.paper(i+1);
    $('#pPlay').onclick=()=>{ this.closeModal(); this.chronicle(G.issues[i]); };
    document.querySelectorAll('[data-news-place]').forEach(b=>b.onclick=()=>Experience.focus(is.events[+b.dataset.newsPlace],is));
    // «Вмешаться»: контекст события подставляется в строку приказа.
    document.querySelectorAll('#modal [data-intervene]').forEach(b=>b.onclick=()=>{
      const ev=is.events[+b.dataset.intervene];if(!ev)return;
      this.closeModal();
      const inp=$('#actIn');inp.value=`Реакция на «${ev.title}»: `;inp.focus();
      this.toast(null,'Опишите реакцию и добавьте в приказы');
    });
    this.bindIntel();
    Sound.play('paper');
  },
  // Утренний брифинг: 3–5 докладов словами; числа — в «Подробностях».
  briefing(i){
    const issue=G.issues[i];if(!issue||typeof Briefing==='undefined')return this.paper(i);this.paperIdx=i;
    this.modal(Briefing.html(issue,esc)+`<div class="pnav"><button class="btn ghost sm" id="bPrev" ${i?'':'disabled'}>← Предыдущий</button><button class="btn pri sm" id="bPaper">Читать газету</button><button class="btn ghost sm" id="bNext" ${i<G.issues.length-1?'':'disabled'}>Следующий →</button></div>`,true);
    $('#bPrev').onclick=()=>this.briefing(i-1);$('#bNext').onclick=()=>this.briefing(i+1);$('#bPaper').onclick=()=>this.paper(i);Sound.play('paper');
  },
  lossPanel(issue){
    if(!Array.isArray(issue.casualties))return '<section class="loss-panel"><h3>Потери</h3><p class="l">В этом выпуске учёт ещё не вёлся. Потери прежних ходов неизвестны.</p></section>';
    if(!issue.casualties.some(c=>c.personnel>0)&&!(issue.equipment_loss||[]).some(e=>e.total>0))return '<section class="loss-panel"><h3>Потери за период</h3><p class="l">Новые потери не зарегистрированы.</p></section>';
    const number=n=>Number(n||0).toLocaleString('ru-RU');
    return `<section class="loss-panel"><h3>Потери за период · оценка</h3><p class="l">Личный состав: суммарно убитые, раненые и пропавшие. Оценка штаба; сведения уточняются.</p>${issue.casualties.filter(c=>c.personnel>0||c.tag===G.player||(issue.equipment_loss||[]).some(e=>e.tag===c.tag&&e.total>0)).map(c=>{const e=(issue.equipment_loss||[]).find(e=>e.tag===c.tag)||{};return `<div class="loss-row"><b>${esc(Game.cn(c.tag))}</b><strong>${number(c.personnel)} чел.</strong><span>Техника: ${number(e.total)} ед.</span>${Overview.details("Состав потерь техники",`<p>${number(e.tanks)} танков · ${number(e.armored)} бронемашин · ${number(e.artillery)} артсистем · ${number(e.aircraft)} самолётов · ${number(e.drones)} БПЛА</p>`) }</div>`;}).join('')}</section>`;
  },
  operationPanel(issue){
    return (issue.operationProgress||[]).map(p=>`<section class="loss-panel"><h3>${esc(p.title)}</h3><strong>${esc(p.text)}</strong>${Overview.details("Контроль по регионам",`<p class="l">Полный контроль: не менее 98% сухопутных клеток региона. Это контроль территории, не оценка завершения войны.</p>${p.regions.map(r=>`<div class="region-progress"><span>${esc(r.name)}</span><b>${Math.round(r.share*100)}%</b><progress value="${r.share}" max="1"></progress></div>`).join('')}`)}</section>`).join('');
  },
  // Reports expose functional condition, not internal damage coefficients.
  infraPanel(){
    if(typeof Infra==='undefined')return '';
    const damaged=Infra.all(G.player).filter(o=>Infra.eff(o)>0.02).sort((a,b)=>Infra.eff(b)-Infra.eff(a)).slice(0,16);
    const rows=damaged.map(o=>`<p class="l"><b>${esc(o.name)}</b> · ${esc(o.type==='unit'?'Группировка понесла потери; необходимо пополнение.':o.construction?'Строительная площадка повреждена.':Infra.local(o))}</p>`).join('');
    return `<h3>Инфраструктура и тыл</h3><p class="l">${esc(Infra.statusText(G.player))}</p><p class="l">${esc(Infra.brief(G.player))}</p>${rows||'<p class="l">Повреждённых объектов нет.</p>'}`;
  },
  // War budget belongs to the secret report: the newspaper speaks in words.
  warPanel(){
    if(typeof WarEconomy==='undefined'||!WarEconomy.war())return '';
    const rows=[];
    for(const tag of WarEconomy.sides()){
      const load=WarEconomy.load(tag);
      if(tag!==G.player&&!Front.side(G.player).has(tag)){rows.push(`<p class="l"><b>${esc(Game.cn(tag))}</b> · оценка разведки: военная нагрузка на экономику ${load>=4?'очень высокая':load>=3?'высокая':load>=2?'заметная':'умеренная'}. Точные бюджетные данные противника недоступны.</p>`);continue;}
      rows.push(`<p class="l"><b>${esc(Game.cn(tag))}</b>: военная нагрузка ${load.toFixed(1)}, бюджетное сальдо ${esc((Economy.ensure().balances[tag]||0).toFixed(2))} млрд $.</p>`);
    }
    const s=WarEconomy.ensure().sanctions.RUS;
    const a=WarEconomy.ensure().aid.UKR;
    const last=(a.delivered||[]).slice(-1)[0];
    rows.push(`<p class="l">Санкции: уровень ${(s.level||0).toFixed(1)}. Помощь Украине: пакетов ${(a.delivered||[]).length}${last?`, последний ${esc(D.ru(last.date))}${last.delayed?' (задержан)':''}`:''}.</p>`);
    return '<h3>Экономика войны</h3>'+rows.join('');
  },
  // Тело разведдоклада без навигации: используется и отдельной сводкой,
  // и сворачиваемым разделом газеты.
  secretHtmlV2(issue){
    const reports=issue.intelligence||[],confidence={low:'низкая',medium:'средняя',high:'высокая'},status={new:'ожидает решения',acted:'использовано',inconclusive:'результат не установлен',obsolete:'утратило актуальность'};this._secretState={reports,history:[]};
    return `<div class="secret-stamp">СОВЕРШЕННО СЕКРЕТНО</div><h2>Доклад руководителю государства</h2><p class="l">${esc(D.ru(issue.from))} — ${esc(D.ru(issue.to))}. Сведения ниже подготовлены ИИ по итогам периода и могут быть неполными.</p>${issue.advisor_report?`<p>${esc(issue.advisor_report)}</p>`:''}${reports.length?reports.map(r=>{const expired=r.expires<G.date,canAct=r.status==='new'&&r.actionable!==false&&!expired;return `<article class="intel-card"><div class="intel-meta">${esc(r.place)} · достоверность: ${confidence[r.confidence]||'средняя'} · ${expired?'срок истёк':status[r.status]||'ожидает решения'}</div><h3>${esc(r.title)}</h3><p>${esc(r.text)}</p><p class="l">${esc(r.recommendation)}</p><small>Актуально до ${esc(D.ru(r.expires))}</small><div class="intel-actions"><button class="btn ghost sm" data-intel-order="${esc(r.id)}" ${canAct?'':'disabled'}>Подготовить приказ об ударе</button></div></article>`;}).join(''):'<p class="l">Разведдонесений за этот период нет.</p>'}${(issue.procDone||[]).length?'<h3>Завершённые процессы</h3>'+issue.procDone.map(p=>`<p><b>${esc(p.title)}:</b> ${esc(p.status)}. ${esc(p.note)}</p>`).join(''):''}${Overview.v2Resources()}${this.lossPanel(issue)}<p class="l">Приказ по разведдонесению будет истолкован ИИ. Успех, затраты и последствия зависят от обстановки следующего хода.</p>`;
  },
  secretHtml(issue){
    if(G?.v===2)return this.secretHtmlV2(issue);
    const mood=typeof Mood==='undefined'?'':Mood.text(G.player);    const state=typeof Intelligence==='undefined'?{reports:[],history:[]}:Intelligence.ensure();
    this._secretState=state;
    const reports=(issue.intelligence||[]).map(r=>state.reports.find(x=>x.id===r.id)||r);
    const confidence={low:'низкая',medium:'средняя',high:'высокая'},status={new:'ожидает решения',acted:'использовано',inconclusive:'результат не установлен',obsolete:'утратило актуальность'};
    return `<div class="secret-stamp">СОВЕРШЕННО СЕКРЕТНО</div><h2>Доклад руководителю государства</h2><p class="l">${esc(D.ru(issue.from))} — ${esc(D.ru(issue.to))}. Разведданные могут быть неполными; уверенность источника не гарантирует результат.</p>${mood?`<p class="l">Оценка обстановки: ${esc(mood)}. Это внутренняя оценка штаба, а не измерение.</p>`:''}${reports.length?reports.map(r=>{const expired=r.expires<G.date,canAct=r.status==='new'&&r.actionable!==false&&!expired;return `<article class="intel-card"><div class="intel-meta">${esc(r.place)} · достоверность: ${confidence[r.confidence]||'средняя'} · ${expired?'срок истёк':status[r.status]||'ожидает решения'}</div><h3>${esc(r.title)}</h3><p>${esc(r.text)}</p><p class="l">${esc(r.recommendation)}</p><small>Актуально до ${esc(D.ru(r.expires))}</small><div class="intel-actions"><button class="btn ghost sm" data-intel-order="${esc(r.id)}" ${canAct?'':'disabled'}>Подготовить приказ об ударе</button></div></article>`;}).join(''):'<p class="l">Разведдонесений за этот период нет. Конкретные подразделения и потери задним числом не восстанавливаются.</p>'}${(issue.strikes||[]).length?'<h3>Исполнение прошлых решений</h3>'+issue.strikes.map(s=>`<p><b>${esc(s.place)}:</b> ${esc(s.error||s.text)}</p>`).join(''):''}${this.warPanel()}${this.infraPanel()}${this.lossPanel(issue)}${this.operationPanel(issue)}<p class="l">Удар по действующему донесению проверяет снабжение и текущий контроль. Успешный результат даёт временное местное преимущество; повторные эффекты не складываются. Неудача бонуса не даёт. Само чтение доклада ничего не меняет.</p>`;
  },
  bindIntel(){
    const state=this._secretState||{reports:[]};
    for(const button of document.querySelectorAll('#modal [data-intel-order]'))button.onclick=()=>{
      const r=state.reports.find(x=>x.id===button.dataset.intelOrder);if(!r||r.status!=='new'||r.expires<G.date)return;
      const text=`Нанести удар по военной цели в районе ${r.place} по разведдонесению [разведка:${r.id}]`;
      if(!this.canAddOrder())return;
      if(!G.drafts.some(a=>a.t===text))G.drafts.push({k:'act',t:text});Store.auto();this.renderComposer();button.disabled=true;button.textContent='Приказ добавлен на следующий ход';
    };
  },
  secret(i){
    const issue=G.issues[i];if(!issue)return;this.paperIdx=i;
    this.modal(`<div class="secret-report">${this.secretHtml(issue)}</div><div class="pnav"><button id="sPrev" class="btn ghost sm" ${i?'':'disabled'}>← Предыдущий</button><button class="btn pri sm" data-a="mclose">Закрыть</button><button id="sNext" class="btn ghost sm" ${i<G.issues.length-1?'':'disabled'}>Следующий →</button></div>`,true);
    this.bindIntel();$('#sPrev').onclick=()=>this.secret(i-1);$('#sNext').onclick=()=>this.secret(i+1);
  },
  // ---- модалки ----
  modal(html,wide){ const m=$('#modal'); m.querySelector('.mbox').innerHTML=html; m.classList.toggle('wide',!!wide); m.classList.add('on'); m.onclick=e=>{ if(e.target===m) this.closeModal(); }; m.querySelector('.mbox').scrollTop=0; },
  closeModal(){ $('#modal').classList.remove('on'); },
  alert(t,msg){ this.modal(`<h2>${esc(t)}</h2><p class="l">${esc(msg)}</p><div class="mf"><button class="btn pri" data-a="mclose">Понятно</button></div>`); },
  toast(tag,text,fn){ const d=document.createElement('div'); d.className='toast'; d.innerHTML=(tag?this.av(tag):'')+`<span>${esc(text)}</span>`; d.onclick=()=>{ fn&&fn(); d.remove(); }; $('#toasts').appendChild(d); setTimeout(()=>d.remove(),7000); },
  settings(prov){
    const c=AI.cfg(); const pv=prov||c.prov||'th'; const th=pv!=='gemini'; const cpa=pv==='cpa',cf=pv==='cf',ol=pv==='ollama';
    const s=AI.stats(); const showUse=s.prov===pv||(!th&&!s.th);
    const useRows=showUse?s.per.map(p=>th?`<div class="urow ${p.dead?'dead':''}"><span>${esc(p.name)} <span style="color:var(--mut2)">· ${p.kind==='lite'?'чаты':'ходы'}</span></span><div class="bar"><i style="width:0"></i></div><span style="text-align:right">${p.dead?'недоступна':'запросов: '+p.used}</span></div>`:`<div class="urow ${p.dead?'dead':''}"><span>${esc(p.name)} <span style="color:var(--mut2)">· ${p.kind==='lite'?'чаты':'ходы'}</span></span><div class="bar"><i style="width:${Math.min(100,p.left/p.lim*100)}%"></i></div><span style="text-align:right">${p.dead?'исчерпано':p.left+' из '+p.lim}</span></div>`).join(''):'<div class="note">Статистика появится после сохранения.</div>';
    const checkLabel=cpa||ol?'Проверить подключение':cf?'Проверить ключ и модель':'Проверить ключ и найти модели';
    const chainsF=(sm,li,note)=>`<div class="mf" style="justify-content:flex-start"><button class="btn ghost sm" id="sCheck">${checkLabel}</button><span id="sRes" class="note" style="margin:0;align-self:center"></span></div>
    <div class="fld"><label for="sSmart">Модели для ходов (по порядку, через запятую)</label><input id="sSmart" value="${esc(sm.join(', '))}"></div>
    <div class="fld"><label for="sLite">Модели для чатов и советника</label><input id="sLite" value="${esc(li.join(', '))}"></div><div class="note">${note}</div>`;
    const NT=window.NATIVE;
    const body=ol?`<p class="l">Ollama — локальные модели на вашем компьютере. API-ключ не нужен. Автоматического перехода в облако нет.</p>
    <div class="fld"><label for="sUrl">Адрес Ollama</label><input id="sUrl" value="${esc(c.ollamaUrl)}" autocomplete="off"></div>
    <div class="fld"><label for="sCtx">Контекст (токены)</label><input id="sCtx" type="number" min="2048" max="131072" value="${c.ollamaCtx}"></div>
    <div class="fld"><label for="sTimeout">Ожидание ответа (секунды)</label><input id="sTimeout" type="number" min="30" max="3600" value="${c.ollamaTimeout}"></div>
    ${chainsF(c.ollamaSmart,c.ollamaLite,'Экспериментальный провайдер. На qwen2.5:3b полный ход пока не прошёл проверку: ограничение контекста и длительное ожидание. Для игры рекомендуется прежний облачный провайдер. История автоматически не сокращается. Подробности: docs/OLLAMA.md.')}
    <datalist id="ollamaModels"></datalist>`:cpa&&NT?`<p class="l">Модели Gemini из вашей подписки Google. Прокси <b>CLIProxyAPI</b> встроен в игру и запускается вместе с ней.</p>
    <div class="note" id="pxSt">Проверяю прокси…</div>
    <div class="mf" style="justify-content:flex-start"><button class="btn pri sm" id="pxLogin">Войти через Google (Antigravity)</button><button class="btn ghost sm" id="pxRe">Перезапустить прокси</button><button class="btn ghost sm" id="pxLog">Журнал прокси</button></div>
    <div class="note">Откроется браузер: войдите в аккаунт Google с подпиской и разрешите доступ. Когда увидите сообщение об успешном входе — вернитесь в игру. Из России может понадобиться VPN.</div><pre id="pxLogT" class="logt" style="display:none;white-space:pre-wrap;max-height:180px"></pre>
    ${chainsF(c.cpaSmart,c.cpaLite,'Если у модели кончилась квота или она выдаёт ошибку, игра сама переходит к следующей в списке.')}`
    :cpa?`<p class="l">Модели Gemini из вашей подписки Google через программу <b>CLIProxyAPI</b>, запущенную на этом компьютере (вход через Antigravity).</p>
    <div class="fld"><label>Адрес прокси</label><input id="sUrl" value="${esc(c.cpaUrl||'http://127.0.0.1:8317/v1')}" autocomplete="off"></div>
    <div class="fld"><label>Ключ доступа к прокси (из api-keys в config.yaml)</label><input id="sKey" type="password" placeholder="например: rubezh" value="${esc(c.cpaKey||'')}" autocomplete="off"></div>
    <div class="note">Окно CLIProxyAPI должно быть открыто, пока вы играете. Остаток квоты Google показывает панель управления прокси; здесь — сколько запросов отправила игра.</div>
    ${chainsF(c.cpaSmart,c.cpaLite,'Если у модели кончилась квота или она выдаёт ошибку, игра сама переходит к следующей в списке.')}`
    :cf?`<p class="l">Cloudflare Workers AI — облачные модели с постоянным бесплатным лимитом <b>10 000 Neurons в сутки</b>. Account ID и токен хранятся только в локальном профиле игры и не попадают в переносимую сборку.</p>
    <div class="fld"><label for="sAccount">Account ID</label><input id="sAccount" value="${esc(c.cfAccount)}" placeholder="32 символа" autocomplete="off" spellcheck="false"></div>
    <div class="fld"><label for="sKey">API‑токен Cloudflare</label><input id="sKey" type="password" placeholder="Вставьте Workers AI API Token" value="${esc(c.cfKey)}" autocomplete="off" spellcheck="false"></div>
    <div class="note">В панели Cloudflare откройте <b>Workers AI → Use REST API</b>. Там можно сразу создать <b>Workers AI API Token</b> и скопировать Account ID. Токен — секрет: никому его не отправляйте.</div>
    ${chainsF(c.cfSmart,c.cfLite,'Начните с Gemma 4 26B: она экономичнее расходует Neurons на большие игровые запросы. GPT‑OSS 20B стоит следующим резервом. Qwen 3.8 доступен, но заметно дороже. Модели с пометкой Workers Paid вернут 403. Лимит общий для аккаунта и обновляется в 00:00 UTC.')}
    <datalist id="cfModels">${AI.cfModels().map(m=>`<option value="${esc(m)}">${esc(AI.pretty(m))}</option>`).join('')}</datalist>`
    :th?`<p class="l">TokenHarbor — бесплатные модели Claude Haiku, DeepSeek и MiMo через один ключ. Ключ хранится только в этом браузере. VPN не нужен.</p>
    <div class="fld"><label>API‑ключ TokenHarbor</label><input id="sKey" type="password" placeholder="sk-…" value="${esc(c.thKey)}" autocomplete="off"></div>
    <div class="note">Бесплатные модели (с пометкой <b>:free</b>) нужно включить в личном кабинете TokenHarbor — иначе будет ошибка 401/403. Учтите: на бесплатных моделях запросы могут сохраняться сервисом.</div>
    ${chainsF(c.thSmart,c.thLite,'После первой ошибки, таймаута или неполного JSON игра сразу переходит к следующей модели. Дневные лимиты TokenHarbor не опубликованы — показываем, сколько запросов сделано.')}`
    :`<p class="l">Gemini API (Google AI Studio, бесплатный тариф). Ключ хранится только в этом браузере.</p>
    <div class="fld"><label>API‑ключ Gemini</label><input id="sKey" type="password" placeholder="AIza…" value="${esc(c.key)}" autocomplete="off"></div>
    <div class="note">Ключ: <b>aistudio.google.com → Get API key → Create API key</b>. Из России нужен включённый VPN — и при создании ключа, и во время игры.</div>
    ${chainsF(c.smart,c.lite,'Когда у модели кончается дневной лимит, игра сама переходит к следующей. Лимиты обновляются в полночь по тихоокеанскому времени (≈ 10:00 МСК).')}`;
    const pb=(id,v,l)=>`<button class="btn sm ${pv===v?'pri':'ghost'}" id="${id}">${l}</button>`;
    const turnPanel=G?.v===2?`<div class="sec-t" style="margin-top:18px;font-family:inherit">Ход</div><p class="note">Один структурированный запрос ИИ: он истолкует приказы, определит события и последствия, подготовит газету. Проверка структуры не пересчитывает исход.</p>`:`<div class="sec-t" style="margin-top:18px;font-family:inherit">Ход</div><label class="note" style="display:flex;gap:8px;align-items:flex-start;cursor:pointer;margin-top:4px"><input type="checkbox" id="sTwoStep" ${TurnFlow.twoStep!==false?'checked':''} style="margin-top:3px"><span>Ход в два шага: ИИ-штаб сначала принимает решения, игра считает итоги, затем ИИ пишет выпуск по готовым итогам. Тексты точнее, ход — на один запрос дольше.</span></label>`;
    const enginePanel=G&&G.v!==2&&this.screen==='game'?`<div class="sec-t" style="margin-top:18px;font-family:inherit">Проверка движка</div><div class="mf" style="justify-content:flex-start;margin-top:4px"><button class="btn ghost sm" id="sJournal">Поправки движка (${(G.journal||[]).length})</button>${typeof Corpus!=='undefined'&&Corpus.list().length?`<button class="btn ghost sm" id="sCorpus">Прогнать набор приказов (${Corpus.list().length}${Corpus.scenarios().length?' · сценариев: '+Corpus.scenarios().length:''})</button>`:''}</div>`:'';
    this.modal(`<div class="chip"><i></i>Настройки</div><h2>Настройки игры</h2>
    ${Sound.panel()}
    <div class="fld"><label>Поставщик ИИ</label><div class="mf" style="justify-content:flex-start;margin:4px 0 0">${pb('pCPA','cpa','Antigravity')}${pb('pCF','cf','Cloudflare')}${pb('pTH','th','TokenHarbor')}${pb('pGM','gemini','Gemini API')}${pb('pOL','ollama','Ollama (локально)')}</div></div>
    ${body}
    <div class="sec-t" style="margin-top:20px;font-family:inherit">${th?'Использовано сегодня':'Осталось сегодня'}</div><div class="usage">${useRows}</div>
    <div class="note">Потрачено токенов сегодня: ${s.tok.toLocaleString('ru')}</div>
    ${turnPanel}
    ${enginePanel}
    <div class="sec-t" style="margin-top:18px;font-family:inherit">Журнал запросов</div><div class="logt">${AI.log().slice().reverse().map(l=>`<div class="${l.ok?'':'e'}">${esc(l.t)} · ${esc(AI.pretty(l.m))} · ${l.s} с · ${l.ok?'ок':'ошибка'}${l.fr&&!/^stop$/i.test(l.fr)?' · '+esc(l.fr):''}${l.inT?' · вход '+l.inT:''}${l.outT?' · ответ '+l.outT:''}${l.thT?' · мысли '+l.thT:''}${l.err?' · '+esc(l.err):''}</div>`).join('')||'пусто'}</div>
    <div class="mf"><button class="btn ghost sm" id="sReset">Сбросить счётчики</button><button class="btn ghost" data-a="mclose">Отмена</button><button class="btn pri" id="sSave">Сохранить</button></div>`);
    Sound.bind();
    const list=id=>$(id).value.split(',').map(x=>x.trim()).filter(Boolean);
    const read=()=>ol?AI.validateOllama({prov:'ollama',ollamaUrl:$('#sUrl').value.trim(),ollamaCtx:$('#sCtx').value,ollamaTimeout:$('#sTimeout').value,ollamaSmart:list('#sSmart'),ollamaLite:list('#sLite')}):cpa?{prov:'cpa',cpaUrl:$('#sUrl')?($('#sUrl').value.trim()||'http://127.0.0.1:8317/v1'):c.cpaUrl,cpaKey:$('#sKey')?$('#sKey').value.trim():c.cpaKey,cpaSmart:list('#sSmart'),cpaLite:list('#sLite')}:cf?{prov:'cf',cfAccount:$('#sAccount').value.trim(),cfKey:$('#sKey').value.trim(),cfSmart:list('#sSmart'),cfLite:list('#sLite')}:th?{prov:'th',thKey:$('#sKey').value.trim(),thSmart:list('#sSmart'),thLite:list('#sLite')}:{prov:'gemini',key:$('#sKey').value.trim(),smart:list('#sSmart'),lite:list('#sLite')};
    const sw=v=>()=>{ if(pv!==v){ try{AI.set(Object.assign(read(),{prov:c.prov})); this.settings(v);}catch(e){$('#sRes').textContent=e.message;} } };
    $('#pCPA').onclick=sw('cpa'); $('#pCF').onclick=sw('cf'); $('#pTH').onclick=sw('th'); $('#pGM').onclick=sw('gemini'); $('#pOL').onclick=sw('ollama');
    if(ol)for(const id of ['#sSmart','#sLite'])$(id).setAttribute('list','ollamaModels');
    if(cf)for(const id of ['#sSmart','#sLite'])$(id).setAttribute('list','cfModels');
    $('#sCheck').onclick=async()=>{ if(ol){const out=$('#sRes'),btn=$('#sCheck');btn.disabled=true;out.textContent='Проверяю…';try{const names=await AI.listOllama($('#sUrl').value.trim());if(!out.isConnected)return;$('#ollamaModels').innerHTML=names.map(n=>`<option value="${esc(n)}"></option>`).join('');out.textContent=names.length?'Ollama отвечает. Локальные модели: '+names.join(', ')+'. Выберите имя в полях ниже и сохраните.':'Ollama отвечает, но локальных моделей нет. Выполните ollama pull qwen2.5:3b.';}catch(e){if(out.isConnected)out.textContent=e.message;}finally{if(btn.isConnected)btn.disabled=false;}return;} if(cf){const out=$('#sRes'),btn=$('#sCheck');btn.disabled=true;out.textContent='Проверяю коротким запросом…';try{const model=list('#sSmart')[0];const text=await AI.testCloudflare($('#sAccount').value.trim(),$('#sKey').value.trim(),model);if(out.isConnected)out.innerHTML='<span style="color:#b8e0be">Cloudflare отвечает.</span> '+esc(AI.pretty(model)+': '+text.slice(0,40))+'. Нажмите «Сохранить».';}catch(e){if(out.isConnected)out.innerHTML='<span style="color:#f0a59e">'+esc(e.message)+'</span>';}finally{if(btn.isConnected)btn.disabled=false;}return;} const k=$('#sKey')?$('#sKey').value.trim():(NT?NT.px.info().key:''); if(!k&&!cpa){ $('#sRes').textContent='Введите ключ'; return; } $('#sRes').textContent='Проверяю…';
      try{
        if(cpa){ const names=await AI.listTH(k,$('#sUrl')?$('#sUrl').value.trim():NT.px.info().url); const gm=names.filter(n=>/gemini/i.test(n));
          let ch=AI.autoChains(gm); if(!ch.smart.length) ch={smart:gm.filter(n=>/flash/i.test(n)&&!/lite|image|tts/i.test(n)),lite:[]};
          const sm=ch.smart.length?ch.smart:names.slice(0,3); const li=ch.lite.length?[...ch.lite,...sm.slice(0,1)]:sm.slice();
          $('#sSmart').value=sm.join(', '); $('#sLite').value=li.join(', ');
          $('#sRes').innerHTML='<span style="color:#b8e0be">Прокси отвечает.</span> Модели: '+(names.length?names.slice(0,12).map(n=>esc(n)).join(', '):'нет — войдите через --antigravity-login')+'. Нажмите «Сохранить».'; }
        else if(th){ const names=await AI.listTH(k); const free=names.filter(n=>/:free$/.test(n)&&n!=='deepseek-v4-flash:free');
          if(!free.length){ $('#sRes').innerHTML='<span style="color:#f0a59e">Ключ работает, но бесплатных моделей нет.</span> Включите их в личном кабинете TokenHarbor.'; return; }
          const rank=n=>/^deepseek-v4\.1-flash/.test(n)?0:/^mimo-v2\.6-flash/.test(n)?1:/claude/i.test(n)?2:/deepseek/i.test(n)?3:/mimo/i.test(n)?4:5; const sm=free.slice().sort((a,b)=>rank(a)-rank(b));
          const li=sm.slice();
          $('#sSmart').value=sm.join(', '); $('#sLite').value=li.join(', ');
          $('#sRes').innerHTML='<span style="color:#b8e0be">Ключ работает.</span> Бесплатные модели: '+free.map(n=>esc(AI.pretty(n))).join(', ')+'. Нажмите «Сохранить».'; }
        else { const names=await AI.listModels(k); const ch=AI.autoChains(names); if(ch.smart.length) $('#sSmart').value=ch.smart.join(', '); if(ch.lite.length) $('#sLite').value=ch.lite.join(', '); $('#sRes').innerHTML='<span style="color:#b8e0be">Ключ работает.</span> Найдено моделей: '+names.length+'. Цепочки обновлены — нажмите «Сохранить».'; }
      }catch(e){ $('#sRes').innerHTML='<span style="color:#f0a59e">'+esc(e.name==='TypeError'?(th?'Нет связи с сервером.':'Нет связи с Google. Включите VPN.'):e.message)+'</span>'; } };
    $('#sReset').onclick=()=>{ AI.resetToday(); this.settings(pv); };
    if($('#sTwoStep')) $('#sTwoStep').onchange=e=>TurnFlow.setTwoStep(e.target.checked);
    if($('#sJournal')) $('#sJournal').onclick=()=>this.journal();
    if($('#sCorpus')) $('#sCorpus').onclick=()=>this.corpus();
    if(cpa&&NT){ const st=$('#pxSt'); const ref=async()=>{ const x=await NT.px.status(); if(!$('#pxSt')) return;
        const stt=x.state==='on'||x.ok?'<span style="color:#b8e0be">работает</span>':x.state==='missing'?'<span style="color:#f0a59e">не найден файл прокси</span>':x.state==='starting'?'запускается…':'<span style="color:#f0a59e">не запущен</span>'+(x.err?' ('+esc(x.err)+')':'');
        st.innerHTML=`Прокси: ${stt} · аккаунт Google: ${x.accounts.length?'<b>подключён</b>':'<span style="color:#f0a59e">не подключён — нажмите «Войти»</span>'} · моделей: ${x.models.length}`; return x; };
      ref(); const tmr=setInterval(()=>{ if(!$('#pxSt')) return clearInterval(tmr); ref(); },4000);
      $('#pxLogin').onclick=async()=>{ const b=$('#pxLogin'); b.disabled=true; b.textContent='Ждём входа в браузере…'; const r=await NT.px.login(); if(!$('#pxLogin')) return; b.disabled=false; b.textContent='Войти через Google (Antigravity)';
        if(r.ok){ $('#sRes').innerHTML='<span style="color:#b8e0be">Вход выполнен.</span>'; await new Promise(z=>setTimeout(z,1500)); await ref(); $('#sCheck').click(); } else { $('#sRes').innerHTML='<span style="color:#f0a59e">Вход не завершён.</span> Откройте «Журнал прокси».'; } };
      $('#pxRe').onclick=async()=>{ st.textContent='Перезапускаю…'; await NT.px.restart(); setTimeout(ref,1500); };
      $('#pxLog').onclick=async()=>{ const t=$('#pxLogT'); t.style.display=t.style.display==='none'?'':'none'; t.textContent=(await NT.px.log())||'пусто'; t.scrollTop=t.scrollHeight; }; }
    $('#sSave').onclick=()=>{ try{const next=read();if(cf)AI.validateCloudflare(next);AI.set(next);}catch(e){$('#sRes').textContent=e.message;return;} this.closeModal(); this.keyWarn(); if(G&&this.screen==='game') this.renderTop(); this.toast(null,'Настройки ИИ сохранены'); };
  },
  // All engine overrides of the game, newest first (G.journal, up to 300).
  journal(){ const kind={claim:'Территория',front:'Фронт',strike:'Удар',stat:'Показатель',order:'Приказ',project:'Программа',stock:'Боезапас'},rows=(G.journal||[]).slice().reverse();
    this.modal(`<div class="chip"><i></i>Проверка движка</div><h2>Поправки движка</h2><p class="l">Где расчёт мира (карта, темп, снабжение, экономика) не совпал с текстом ИИ и что применено. ИИ видит последние поправки на следующем ходу.</p><div class="paper-data" style="max-height:60vh;overflow:auto">${rows.map(j=>`<div class="mini"><b>${esc(D.ruS(j.date||G.date))} · ${esc(kind[j.kind]||'Поправка')}</b> · ${esc(j.what||'')}${j.asked?` — заявлено: ${esc(j.asked)}`:''}${j.applied?`; применено: ${esc(j.applied)}`:''}${j.reason?`<br><span class="why">${esc(j.reason)}</span>`:''}</div>`).join('')||'<p class="l">Поправок пока не было.</p>'}</div><div class="mf"><button class="btn ghost" data-a="mclose">Закрыть</button></div>`); },
  // Corpus runner: unusual orders on copies of the current game + AI judge.
  // 2.0 beta 8: or multi-turn scenarios — several turns in a row on one copy.
  corpus(){ const cats=Corpus.cats(),sc=Corpus.scenarios(),scats=Corpus.scenarioCats(),lab='display:inline-flex;gap:6px;align-items:center;white-space:nowrap;text-transform:none;letter-spacing:0;font-size:13px;color:inherit;margin:0',inp='style="width:auto;margin:0"',box=(attr,c)=>`<label style="${lab}"><input type="checkbox" ${inp} ${attr}="${esc(c)}" checked>${esc(c)}</label>`;
    this.modal(`<div class="chip"><i></i>Проверка движка</div><h2>Набор необычных приказов</h2>
    ${sc.length?`<div class="fld"><label>Что прогнать</label><div class="mf" style="justify-content:flex-start;flex-wrap:wrap;gap:8px 18px;margin:4px 0 10px"><label style="${lab}"><input type="radio" ${inp} name="cpMode" value="orders" checked>Одиночные приказы (${Corpus.list().length})</label><label style="${lab}"><input type="radio" ${inp} name="cpMode" value="scenarios">Многоходовые сценарии (${sc.length})</label></div></div>`:''}
    <div id="cpOrders"><p class="l">Игра сыграет приказы из набора на копии текущей партии: по несколько приказов за ход, каждый раз с одной и той же стартовой позиции. Ваша партия и автосохранение не меняются. Затем ИИ-судья оценит каждый приказ, а отчёт сохранится файлом — его можно прислать разработчику.</p>
    <div class="fld"><label>Приказов за один ход</label><input id="cpB" type="number" min="1" max="8" value="4"></div>
    <div class="fld"><label>Сколько приказов прогнать (0 — все)</label><input id="cpN" type="number" min="0" value="0"></div>
    <div class="fld"><label>Категории</label><div class="mf" style="justify-content:flex-start;flex-wrap:wrap;gap:8px 16px;margin:4px 0 0">${cats.map(c=>box('data-cp-cat',c)).join('')}</div></div></div>
    ${sc.length?`<div id="cpScen" style="display:none"><p class="l">Каждый сценарий — несколько ходов подряд на одной копии партии: кольцо и штурм, остановка и возобновление наступления, условия, которые наступают через ходы, программы, запасы ракет и запреты. Каждый сценарий начинается с текущей позиции; лучше запускать с начала партии (24 февраля 2022). Ваша партия и автосохранение не меняются. ИИ-судья оценит каждый сценарий целиком и каждый его ход, отчёт сохранится файлом.</p>
    <div class="fld"><label>Сколько сценариев прогнать (0 — все)</label><input id="cpSN" type="number" min="0" value="0"></div>
    <div class="fld"><label>Категории</label><div class="mf" style="justify-content:flex-start;flex-wrap:wrap;gap:8px 16px;margin:4px 0 0">${scats.map(c=>box('data-cs-cat',c)).join('')}</div></div></div>`:''}
    <div class="note" id="cpEst"></div>
    <div class="mf"><button class="btn ghost" data-a="mclose">Отмена</button><button class="btn pri" id="cpGo">Запустить</button></div>`);
    const mode=()=>document.querySelector('[name="cpMode"]:checked')?.value||'orders';
    const opts=()=>mode()==='scenarios'?{limit:+$('#cpSN').value||0,cats:[...document.querySelectorAll('[data-cs-cat]')].filter(x=>x.checked).map(x=>x.dataset.csCat)}:{batch:+$('#cpB').value||4,limit:+$('#cpN').value||0,cats:[...document.querySelectorAll('[data-cp-cat]')].filter(x=>x.checked).map(x=>x.dataset.cpCat)};
    const est=()=>{ const scen=mode()==='scenarios';$('#cpOrders').style.display=scen?'none':'';if($('#cpScen'))$('#cpScen').style.display=scen?'':'none';
      if(scen){ const p=Corpus.planScenarios(opts()); $('#cpEst').textContent=`Сценариев: ${p.scenarios.length}, ходов: ${p.turns} (основной запрос ИИ на ход) и ${p.scenarios.length} запросов судьи. Примерно ${Math.max(1,Math.round(p.turns*0.8))}–${p.turns*2} мин.`; return; }
      const p=Corpus.plan(opts()); $('#cpEst').textContent=`Приказов: ${p.orders.length}. Будет ${p.batches.length} ходов (основной запрос ИИ на ход) и ${p.batches.length} запросов судьи. Примерно ${Math.max(1,Math.round(p.batches.length*1.5))}–${p.batches.length*3} мин.`; };
    document.querySelectorAll('#cpB,#cpN,#cpSN,[data-cp-cat],[data-cs-cat],[name="cpMode"]').forEach(x=>{x.oninput=est;x.onchange=est;}); est();
    const go=async(scen,o)=>{ const unit=scen?'хода':'партии'; this.closeModal(); this.busy(true,scen?'Прогон многоходовых сценариев…':'Прогон набора приказов…'); $('#busyErr').innerHTML=`<button class="btn ghost sm" id="cpStop">Остановить после текущего ${unit}</button>`; $('#cpStop').onclick=()=>{ Corpus.stopped=true; $('#cpStop').disabled=true; $('#cpStop').textContent=`Остановка после текущего ${unit}…`; };
      let rep=null,err=null; try{ rep=await (scen?Corpus.runScenarios(o,t=>{ $('#busyS').textContent=t; }):Corpus.run(o,t=>{ $('#busyS').textContent=t; })); }catch(e){ err=e; console.error(e); }
      this.busy(false); this.renderAll();
      if(err){ this.toast(null,'Прогон не удался: '+err.message); return; }
      Corpus.download(rep,'md'); done(rep,scen,o); };
    // 2.0 beta 13: the summary of a finished run; «Оценить заново» rates the
    // scenarios whose judge call failed from the report, without replaying them.
    const done=(rep,scen,o)=>{ const s=Corpus.summary(rep),judge=Corpus.pending(rep);
      // 2.0 beta 12: turns lost to the connection are named apart from game errors.
      const net=s.technical?`<p class="l">Из них сбоев связи с ИИ: ${s.technical} (VPN/прокси, сеть или лимиты сервиса). Такие ходы повторялись один раз, не рассчитаны и в оценку не входят — проверьте подключение и прогоните ${scen?'эти сценарии':'эти приказы'} ещё раз.</p>`:'',again=scen?(rep.scenarios||[]).filter(x=>x.interrupted).map(x=>x.id):[...new Set((rep.rows||[]).filter(r=>r.technical).map(r=>r.id))];
      const line=scen?`<p class="l">Сценариев: ${s.arcs.total}. Оценка судьи по сценариям: ✅ ${s.arcs.ok} · 🟡 ${s.arcs.partial} · ❌ ${s.arcs.fail}${s.arcs.unrated?' · без оценки '+s.arcs.unrated:''}. Средний балл сценария: ${s.arcs.avg??'—'}.</p><p class="l">По ходам: ${s.total} приказов и наблюдений — ✅ ${s.ok} · 🟡 ${s.partial} · ❌ ${s.fail}${s.unrated?' · без оценки '+s.unrated:''}, средний балл ${s.avg??'—'}. Ходов: ${s.turns}, с ошибкой: ${s.errors}.</p>${net}`:`<p class="l">Приказов: ${s.total}. Оценка судьи: ✅ ${s.ok} · 🟡 ${s.partial} · ❌ ${s.fail}${s.unrated?' · без оценки '+s.unrated:''}. Средний балл: ${s.avg??'—'}. Ходов с ошибкой: ${s.errors}.</p>${net}`;
      this.modal(`<div class="chip"><i></i>Проверка движка</div><h2>Прогон завершён</h2>${line}${judge?`<p class="l">${scen?'Сценариев':'Партий'} без оценки судьи из-за сбоя связи с ИИ: ${judge}. Ходы сыграны и сохранены в отчёте — их можно оценить заново, не переигрывая.</p>`:''}<p class="l">Отчёт сохранён файлом (.md). Пришлите его вместе с JSON-версией разработчику.</p><div class="mf"><button class="btn ghost" id="cpJson">Сохранить JSON</button><button class="btn ghost" id="cpMd">Сохранить отчёт ещё раз</button>${judge?`<button class="btn ghost" id="cpJudge">Оценить заново (${judge})</button>`:''}${again.length?`<button class="btn ghost" id="cpAgain">${scen?'Прогнать прерванные':'Прогнать нерассчитанные'} (${again.length})</button>`:''}<button class="btn pri" data-a="mclose">Готово</button></div>`);
      $('#cpJson').onclick=()=>Corpus.download(rep,'json'); $('#cpMd').onclick=()=>Corpus.download(rep,'md'); if($('#cpAgain'))$('#cpAgain').onclick=()=>go(scen,scen?{ids:again}:{batch:o.batch,ids:again});
      if($('#cpJudge'))$('#cpJudge').onclick=async()=>{ this.closeModal(); this.busy(true,'Повторная оценка судьи…'); let err=null; try{ await Corpus.rejudge(rep,t=>{ $('#busyS').textContent=t; }); }catch(e){ err=e; console.error(e); } this.busy(false); if(err)this.toast(null,'Оценка не удалась: '+err.message); else Corpus.download(rep,'md'); done(rep,scen,o); }; };
    $('#cpGo').onclick=()=>go(mode()==='scenarios',opts());
  },
  saves(){
    this.modal(`<div class="chip"><i></i>Сохранения</div><h2>Сохранения</h2><p class="l">Игра автоматически сохраняется в браузере после каждого хода и сообщения. Чтобы не потерять прогресс или перенести на другой компьютер — сохраните в файл.</p>
    <div class="slots"><button class="btn pri" id="svExp">Сохранить в файл (.json)</button><button class="btn ghost" id="svImp">Загрузить из файла</button></div><div class="mf"><button class="btn ghost" data-a="mclose">Закрыть</button></div>`);
    $('#svExp').onclick=()=>Store.exportFile(); $('#svImp').onclick=()=>{ this.closeModal(); $('#fileIn').click(); };
  },
  credits(){ const L=window.IMG_CREDITS||[]; this.modal(`<div class="chip"><i></i>Фотографии</div><h2>Источники изображений и звука</h2>${Object.values(PRESENTATION_ASSETS.photos).map(p=>`<p class="l">${esc(p.title)} · ${esc(p.author)} · <a href="${p.source}" target="_blank" rel="noopener">${esc(p.license)}</a>. ${esc(p.changes)}</p>`).join('')}<p class="l">Звук ручки: moai15, Freesound 336382 (CC0). Бумага: OwlStorm / Ashe Kirk, Freesound 151220 (CC0). Интерфейс: Kenney Interface Sounds (CC0). Приглушённый хлопок: VanEngelen, Freesound 784660 (CC0). Запись тревоги: Lystopad (CC BY-SA 4.0). Источники и обработка перечислены в audio/ATTRIBUTION.txt.</p><p class="l">Фото — Wikimedia Commons (свободные лицензии), уменьшены и переведены в ч/б.</p>${typeof PORTRAIT_ASSETS!=='undefined'?`<details><summary class="l">Портреты глав государств и их преемников (${Object.keys(PORTRAIT_ASSETS).length}) — Викисклад, кадрирование и ч/б; имена — Викиданные</summary>${Object.values(PORTRAIT_ASSETS).map(p=>`<p class="l">${esc(p.name)} · ${esc(p.author||p.credit||'см. источник')} · <a href="${p.source}" target="_blank" rel="noopener">${esc(p.license||'свободная лицензия')}</a></p>`).join('')}</details>`:''}<div style="margin-top:14px;display:flex;flex-direction:column;gap:6px;font-size:12px">${L.map(c=>`<div><code style="color:var(--mut2)">${esc(c.k)}</code> · ${esc(c.title)} — <a style="color:#fff" target="_blank" rel="noopener" href="https://commons.wikimedia.org/wiki/File:${encodeURIComponent(c.file)}">${esc(c.file)}</a></div>`).join('')}</div><div class="mf"><button class="btn pri" data-a="mclose">Закрыть</button></div>`,true); }
};
window.addEventListener('DOMContentLoaded',()=>UI.boot());
