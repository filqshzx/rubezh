// A temporary visual mirror keeps native editing, undo and the caret intact.
// Text nodes only: typed markup is never interpreted as HTML.
(()=>{
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  const previous=new WeakMap();
  const duration=460;
  let active=null;
  const supported=el=>el instanceof HTMLTextAreaElement||el instanceof HTMLInputElement&&['text','search','url','tel','email','password'].includes(el.type);
  function clear(){
    if(!active)return;
    clearTimeout(active.timer);
    cancelAnimationFrame(active.frame);
    active.el.classList.remove('typing-native');
    active.el.style.caretColor=active.caret;
    active.layer.remove();active=null;
  }
  function show(el,old){
    if(motion.matches||el!==document.activeElement||el.selectionStart!==el.selectionEnd){clear();return;}
    const value=el.value;
    let start=0,end=0;
    while(start<old.length&&start<value.length&&old[start]===value[start])start++;
    while(end<old.length-start&&end<value.length-start&&old[old.length-1-end]===value[value.length-1-end])end++;
    const stop=value.length-end;
    if(stop<=start){clear();return;} // Deletion and navigation should stay immediate.
    const now=performance.now(),oldStop=old.length-end,shift=value.length-old.length;
    const runs=[];
    // Preserve the age of letters still fading in when another key is pressed.
    // Rebuilding their inline spans uses a negative delay, never a fresh fade.
    if(active?.el===el&&active.value===old)for(const run of active.runs){
      if(now-run.born>=duration)continue;
      if(run.start<start)runs.push({start:run.start,end:Math.min(run.end,start),born:run.born});
      if(run.end>oldStop)runs.push({start:Math.max(run.start,oldStop)+shift,end:run.end+shift,born:run.born});
    }
    runs.push({start,end:stop,born:now});runs.sort((a,b)=>a.start-b.start);
    const existing=active?.el===el?active:null;
    if(!existing)clear();
    const style=getComputedStyle(el),rect=el.getBoundingClientRect();
    if(!rect.width||!rect.height)return;
    const layer=existing?.layer||document.createElement('div');layer.className='typing-layer';layer.setAttribute('aria-hidden','true');
    Object.assign(layer.style,{left:rect.left+'px',top:rect.top+'px',width:rect.width+'px',height:rect.height+'px',borderRadius:style.borderRadius});
    const mirror=document.createElement('div');mirror.className='typing-mirror';
    for(const key of ['fontFamily','fontSize','fontWeight','fontStyle','fontStretch','fontVariant','lineHeight','letterSpacing','wordSpacing','textAlign','textIndent','textTransform','direction','tabSize','paddingTop','paddingRight','paddingBottom','paddingLeft'])mirror.style[key]=style[key];
    Object.assign(mirror.style,{color:style.color,width:el.clientWidth+'px',left:(el.clientLeft-el.scrollLeft)+'px',top:(el.clientTop-el.scrollTop)+'px',whiteSpace:el instanceof HTMLTextAreaElement&&el.wrap!=='off'?'pre-wrap':'pre',overflowWrap:'break-word'});
    mirror.style.setProperty('--typing-ink',style.color);
    const display=el.type==='password'?'•'.repeat(value.length):value;
    let offset=0;
    for(const run of runs){
      mirror.append(document.createTextNode(display.slice(offset,run.start)));
      const letters=document.createElement('span');letters.className='typing-letters';letters.textContent=display.slice(run.start,run.end);
      letters.style.animationDelay=-(now-run.born)+'ms';
      mirror.append(letters);offset=run.end;
    }
    mirror.append(document.createTextNode(display.slice(offset)+'\u200b'));
    layer.replaceChildren(mirror);if(!existing)document.body.append(layer);
    const caret=existing?existing.caret:el.style.caretColor;
    el.style.caretColor=style.color;el.classList.add('typing-native');
    if(existing){clearTimeout(existing.timer);cancelAnimationFrame(existing.frame);}
    active={el,layer,mirror,caret,value,runs,timer:setTimeout(clear,duration+40),frame:0};
    const state=active;
    function track(){
      if(active!==state)return;
      const now=el.getBoundingClientRect(),modal=el.closest('#modal');
      if(!el.isConnected||el!==document.activeElement||el.value!==value||modal&&!modal.classList.contains('on')||Math.abs(now.left-rect.left)>.5||Math.abs(now.top-rect.top)>.5||Math.abs(now.width-rect.width)>.5||Math.abs(now.height-rect.height)>.5){clear();return;}
      let opacity=1;
      for(let p=el;p&&p!==document.body;p=p.parentElement)opacity*=Number(getComputedStyle(p).opacity);
      layer.style.opacity=opacity;
      active.frame=requestAnimationFrame(track);
    }
    track();
  }
  document.addEventListener('focusin',e=>{if(supported(e.target))previous.set(e.target,e.target.value);});
  document.addEventListener('beforeinput',e=>{if(supported(e.target))previous.set(e.target,e.target.value);});
  document.addEventListener('input',e=>{
    const el=e.target;if(!supported(el))return;
    const old=previous.get(el)??el.value;previous.set(el,el.value);
    if(e.isComposing||e.inputType?.startsWith('history')||e.inputType?.startsWith('delete')){clear();return;}
    show(el,old);
  });
  // Restore native selection immediately when interacting with existing text.
  document.addEventListener('pointerdown',clear,true);
  document.addEventListener('focusout',clear,true);
  document.addEventListener('compositionstart',clear,true);
  document.addEventListener('keydown',e=>{if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End','PageUp','PageDown','Escape','Enter','Tab'].includes(e.key)||e.ctrlKey||e.metaKey)clear();},true);
  document.addEventListener('scroll',e=>{
    if(active&&e.target===active.el){
      active.mirror.style.left=(active.el.clientLeft-active.el.scrollLeft)+'px';
      active.mirror.style.top=(active.el.clientTop-active.el.scrollTop)+'px';
    }else clear();
  },true);
  window.addEventListener('resize',clear);
  motion.addEventListener('change',clear);
  // Closing or replacing a modal must also remove its transient mirror.
  new MutationObserver(()=>{if(active&&!active.el.isConnected)clear();}).observe(document.body,{childList:true,subtree:true});
})();
