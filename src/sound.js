// Embedded samples: pen, paper, dry physical UI sounds and recorded alarm.
const Sound={
  ctx:null,master:null,voices:new Set(),last:{},seen:new WeakSet(),ready:false,
  sampleBuffers:{},sampleLoading:{},uiTicket:0,
  alarmBuffer:null,alarmLoading:null,alarmTicket:0,pendingAlarm:false,
  cfg:{enabled:true,volume:30,alerts:true},
  init(){
    try{this.configure(JSON.parse(KV.getItem('rubezh_sound')||'{}'),false);}catch(_){}
    const unlock=()=>this.unlock();
    document.addEventListener('pointerdown',unlock,{passive:true});
    document.addEventListener('keydown',unlock);
    document.addEventListener('click',e=>{
      const b=e.target.closest('button,[data-a],[data-fold],.side,.df');
      if(b&&!b.disabled&&b.id!=='goBtn'&&!b.closest('#soundSettings'))this.play('click');
    },true);
    document.addEventListener('visibilitychange',()=>{if(document.hidden)this.stop();});
    window.addEventListener('pagehide',()=>this.stop());
  },
  configure(p={},persist=true){
    if(typeof p.enabled==='boolean')this.cfg.enabled=p.enabled;
    if(typeof p.alerts==='boolean')this.cfg.alerts=p.alerts;
    if(Number.isFinite(p.volume))this.cfg.volume=Math.max(0,Math.min(100,p.volume));
    if(this.master){this.master.gain.cancelScheduledValues(0);this.master.gain.value=this.cfg.enabled?this.cfg.volume/100:0;}
    if(!this.cfg.enabled||!this.cfg.volume)this.stop();
    if(!this.cfg.alerts){this.alarmTicket++;this.pendingAlarm=false;for(const v of [...this.voices])if(v.kind==='alarm')this.end(v);}
    if(persist)try{KV.setItem('rubezh_sound',JSON.stringify(this.cfg));}catch(_){}
  },
  unlock(){
    if(!this.cfg.enabled||!this.cfg.volume||document.hidden)return;
    try{
      if(!this.ctx){const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;
        this.ctx=new AC();this.master=this.ctx.createGain();this.master.gain.value=this.cfg.volume/100;this.master.connect(this.ctx.destination);
      }
      this.ready=true;
      this.loadAlarm();for(const k of ['turn','paper','complete','click','message','error','impact'])this.loadSample(k);
      if(this.ctx.state==='suspended')this.ctx.resume().catch(()=>{});
    }catch(_){this.ready=false;}
  },
  end(v){try{v.node.stop();}catch(_){}try{v.node.disconnect();v.gain.disconnect();}catch(_){}this.voices.delete(v);},
  stop(){this.uiTicket++;this.alarmTicket++;this.pendingAlarm=false;for(const v of [...this.voices])this.end(v);},
  loadAlarm(){
    if(this.alarmBuffer)return Promise.resolve(this.alarmBuffer);
    if(this.alarmLoading)return this.alarmLoading;
    if(!this.ctx||typeof SOUND_ASSETS==='undefined'||!SOUND_ASSETS.alarm)return Promise.resolve(null);
    try{
      const raw=atob(SOUND_ASSETS.alarm.split(',')[1]),bytes=new Uint8Array(raw.length);
      for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);
      this.alarmLoading=this.ctx.decodeAudioData(bytes.buffer).then(buffer=>{this.alarmBuffer=buffer;return buffer;}).catch(()=>null);
    }catch(_){return Promise.resolve(null);}
    return this.alarmLoading;
  },
  alarmSample(buffer){
    const c=this.ctx,t=c.currentTime,duration=Math.min(12,buffer.duration),node=c.createBufferSource(),gain=c.createGain();
    node.buffer=buffer;node.loop=false;gain.gain.value=.7;node.connect(gain);gain.connect(this.master);
    const voice={node,gain,kind:'alarm',source:'recording'};this.voices.add(voice);
    node.onended=()=>{node.disconnect();gain.disconnect();this.voices.delete(voice);};
    node.start(t,0,duration);node.stop(t+duration+.02);
  },
  loadSample(kind){
    if(this.sampleBuffers[kind])return Promise.resolve(this.sampleBuffers[kind]);
    if(this.sampleLoading[kind])return this.sampleLoading[kind];
    if(!this.ctx||typeof SOUND_ASSETS==='undefined'||!SOUND_ASSETS[kind])return Promise.resolve(null);
    try{const raw=atob(SOUND_ASSETS[kind].split(',')[1]),bytes=new Uint8Array(raw.length);for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);
      return this.sampleLoading[kind]=this.ctx.decodeAudioData(bytes.buffer).then(buffer=>this.sampleBuffers[kind]=buffer).catch(()=>null);
    }catch(_){return Promise.resolve(null);}
  },
  sample(kind,buffer){
    const c=this.ctx,t=c.currentTime,node=c.createBufferSource(),gain=c.createGain();node.buffer=buffer;gain.gain.value=kind==='impact'?.45:.8;node.connect(gain);gain.connect(this.master);
    const v={node,gain,kind,source:'sample'};this.voices.add(v);node.onended=()=>{try{node.disconnect();gain.disconnect();}catch(_){}this.voices.delete(v);};node.start(t);node.stop(t+buffer.duration+.02);
  },
  play(kind){
    if(!this.ready||!this.ctx||this.ctx.state!=='running'||!this.cfg.enabled||!this.cfg.volume||document.hidden)return false;
    if(kind==='alarm'&&!this.cfg.alerts)return false;
    if(kind!=='alarm'&&(this.pendingAlarm||[...this.voices].some(v=>v.kind==='alarm')))return false;
    if(['paper','complete'].includes(kind)&&[...this.voices].some(v=>['paper','complete'].includes(v.kind)))return false;
    const now=this.ctx.currentTime,delay=kind==='alarm'?12.5:kind==='message'?1:kind==='turn'?1.7:kind==='impact'?2.5:kind==='paper'?.8:kind==='click'?.08:.25;
    if(this.last[kind]!=null&&now-this.last[kind]<delay)return false;
    this.last[kind]=now;
    try{
      if(kind==='alarm'){
        this.stop();
        const ticket=this.alarmTicket;
        if(this.alarmBuffer)this.alarmSample(this.alarmBuffer);
        else {this.pendingAlarm=true;this.loadAlarm().then(buffer=>{
          if(ticket!==this.alarmTicket)return;
          this.pendingAlarm=false;
          if(buffer&&this.cfg.enabled&&this.cfg.alerts&&this.cfg.volume&&!document.hidden&&this.ctx.state==='running')this.alarmSample(buffer);
        }).catch(()=>{if(ticket===this.alarmTicket)this.pendingAlarm=false;});}
      }else if(['turn','paper','complete','message','error','click','impact'].includes(kind)){
        if(kind==='turn'||kind==='paper')for(const v of [...this.voices])if(v.kind==='click')this.end(v);
        const buffer=this.sampleBuffers[kind],ticket=this.uiTicket;
        if(buffer)this.sample(kind,buffer);
        else this.loadSample(kind).then(b=>{if(b&&ticket===this.uiTicket&&this.cfg.enabled&&this.cfg.volume&&!document.hidden&&!this.pendingAlarm&&![...this.voices].some(v=>v.kind==='alarm')&&this.ctx.state==='running')this.sample(kind,b);});
      }else return false;
      while(this.voices.size>24)this.end(this.voices.values().next().value);
      return true;
    }catch(_){return false;}
  },
  massAttack(issue){
    if((issue?.strikes||[]).some(s=>s.mass&&s.attempted&&!s.error))return true;
    // Only committed current news, never drafts, chats, recommendations or old map marks.
    return (issue?.events||[]).some(e=>{
      const text=[e.title,e.text].filter(x=>typeof x==='string').join('. ').toLowerCase();
      if(/учени[яй]|учебн|ложн.{0,15}тревог/.test(text))return false;
      return text.split(/[.!?;\n]+/).some(s=>
        /ракет|дрон|беспилотн/.test(s)&&/массирован|массова|массовый|массовые|масштабн/.test(s)&&
        /нанес[её]н|нанесл|нанесли|атаковал|атакован|подверг|произош|запущен|выпущен|зафиксирован/.test(s)&&
        !/планир|готовит|подготов|рекоменд|возможн|ожида|угроз|предотвра|отмен|не\s+(?:был[аои]?\s+)?(?:нанес|произош|зафиксирован|состоял)|не\s+подверг/.test(s));
    });
  },
  turn(issue){
    if(!issue||this.seen.has(issue))return;
    this.seen.add(issue);
    this.play(this.massAttack(issue)&&this.cfg.alerts?'alarm':'complete');
  },
  panel(){const c=this.cfg;return `<div id="soundSettings" class="sound-settings"><h3>Звук</h3>
    <label><input type="checkbox" id="soundEnabled" ${c.enabled?'checked':''}> Включить звуки игры</label>
    <label for="soundVolume">Громкость <output id="soundValue">${c.volume}%</output></label>
    <input type="range" id="soundVolume" min="0" max="100" step="1" value="${c.volume}">
    <label><input type="checkbox" id="soundAlerts" ${c.alerts?'checked':''}> Короткая тревога при массовых ракетных атаках и атаках дронов</label>
    <div><button class="btn ghost sm" id="soundTest">Подпись документов</button> <button class="btn ghost sm" id="soundPaper">Бумага</button> <button class="btn ghost sm" id="soundClick">Кнопка</button> <button class="btn ghost sm" id="soundSiren">Проверить тревогу</button></div>
    <div class="note">Записи ручки и бумаги, приглушённые щелчки. Изменения звука сохраняются сразу. Тревога — 12-секундный фрагмент настоящей записи, один раз по итогам нового хода. Файл встроен в игру.</div>
    <div class="note">Запись: <a href="https://commons.wikimedia.org/wiki/File:Air_Raid_Alert_-_Ukraine_during_russian_invasion_2022.ogg" target="_blank" rel="noopener">Lystopad · воздушная тревога, Украина, 2022</a>. <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener">CC BY-SA 4.0</a>. Фрагмент обрезан, отфильтрован и выровнен по громкости; добавлено плавное начало и окончание.</div></div>`;},
  bind(){
    const get=id=>document.getElementById(id);
    const update=()=>{this.configure({enabled:get('soundEnabled').checked,volume:+get('soundVolume').value,alerts:get('soundAlerts').checked});get('soundValue').textContent=this.cfg.volume+'%';this.unlock();};
    get('soundEnabled').onchange=update;get('soundAlerts').onchange=update;get('soundVolume').oninput=update;
    get('soundTest').onclick=()=>{this.unlock();this.play('turn');};
    get('soundPaper').onclick=()=>{this.unlock();this.play('paper');};get('soundClick').onclick=()=>{this.unlock();this.play('click');};
    get('soundSiren').onclick=()=>{this.unlock();this.last.alarm=-Infinity;this.play('alarm');};
  }
};
