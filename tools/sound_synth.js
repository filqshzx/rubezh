// Procedural sound packs for Рубеж 2022. node synth.js <outDir>
const fs=require('fs'),path=require('path'),{execFileSync}=require('child_process');
const SR=44100,out=process.argv[2];
let seed=12345;const rnd=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296*2-1;};
const buf=sec=>new Float32Array(Math.ceil(sec*SR));
const len=a=>a.length/SR;
function mix(dst,src,at=0,g=1){const o=Math.round(at*SR);for(let i=0;i<src.length&&o+i<dst.length;i++)if(o+i>=0)dst[o+i]+=src[i]*g;return dst;}
function env(a,att,dec,curve=1){const n=a.length;for(let i=0;i<n;i++){const t=i/SR;let e=t<att?t/att:Math.exp(-(t-att)/dec*curve);a[i]*=e;}return a;}
function adsr(a,att,hold,rel){for(let i=0;i<a.length;i++){const t=i/SR;let e=t<att?t/att:t<att+hold?1:Math.max(0,1-(t-att-hold)/rel);a[i]*=e;}return a;}
function noise(sec){const a=buf(sec);for(let i=0;i<a.length;i++)a[i]=rnd();return a;}
function tone(sec,f,{type='sine',f2=null,phase=0}={}){const a=buf(sec);let ph=phase;for(let i=0;i<a.length;i++){const fr=f2==null?f:f+(f2-f)*(i/a.length);ph+=2*Math.PI*fr/SR;const s=Math.sin(ph);a[i]=type==='sine'?s:type==='square'?Math.tanh(s*4):type==='tri'?2/Math.PI*Math.asin(s):type==='saw'?((ph/(2*Math.PI))%1)*2-1:s;}return a;}
// FM bell: carrier c, ratio r, index decays
function bell(sec,f,{r=1.4,idx=3,dec=.6}={}){const a=buf(sec);for(let i=0;i<a.length;i++){const t=i/SR,I=idx*Math.exp(-t/(dec*.5));a[i]=Math.sin(2*Math.PI*f*t+I*Math.sin(2*Math.PI*f*r*t))*Math.exp(-t/dec);}return fade(a,.002,.02);}
// RBJ biquad
function biq(a,type,f,q=.707,gainDb=0){const w=2*Math.PI*f/SR,c=Math.cos(w),s=Math.sin(w),al=s/(2*q),A=Math.pow(10,gainDb/40);let b0,b1,b2,a0,a1,a2;
 if(type==='lp'){b0=(1-c)/2;b1=1-c;b2=b0;a0=1+al;a1=-2*c;a2=1-al;}
 else if(type==='hp'){b0=(1+c)/2;b1=-(1+c);b2=b0;a0=1+al;a1=-2*c;a2=1-al;}
 else if(type==='bp'){b0=al;b1=0;b2=-al;a0=1+al;a1=-2*c;a2=1-al;}
 else if(type==='peak'){b0=1+al*A;b1=-2*c;b2=1-al*A;a0=1+al/A;a1=-2*c;a2=1-al/A;}
 let x1=0,x2=0,y1=0,y2=0;for(let i=0;i<a.length;i++){const x=a[i],y=(b0*x+b1*x1+b2*x2-a1*y1-a2*y2)/a0;x2=x1;x1=x;y2=y1;y1=y;a[i]=y;}return a;}
function gain(a,g){for(let i=0;i<a.length;i++)a[i]*=g;return a;}
function drive(a,k){for(let i=0;i<a.length;i++)a[i]=Math.tanh(a[i]*k)/Math.tanh(k);return a;}
function fade(a,fi=.002,fo=.012){const ni=fi*SR,no=fo*SR,n=a.length;for(let i=0;i<n;i++){if(i<ni)a[i]*=i/ni;if(i>n-no)a[i]*=Math.max(0,(n-i)/no);}return a;}
function pad(a,sec){const b=buf(len(a)+sec);b.set(a);return b;}
// Schroeder reverb
function reverb(a,{size=1,wet=.25,damp=.4,tail=.8}={}){const b=pad(a,tail),dry=Float32Array.from(b),w=new Float32Array(b.length);
 for(const d of [1557,1617,1491,1422]){const D=Math.round(d*size),line=new Float32Array(D);let idx=0,lp=0;for(let i=0;i<b.length;i++){const y=line[idx];lp=y*(1-damp)+lp*damp;line[idx]=dry[i]+lp*.84;idx=(idx+1)%D;w[i]+=y*.25;}}
 for(const d of [225,556]){const D=Math.round(d*size),line=new Float32Array(D);let idx=0;for(let i=0;i<b.length;i++){const bv=line[idx],y=-w[i]+bv;line[idx]=w[i]+bv*.5;idx=(idx+1)%D;w[i]=y;}}
 for(let i=0;i<b.length;i++)b[i]=dry[i]*(1-wet)+w[i]*wet;return b;}
function norm(a,peakDb){let p=0;for(const v of a)p=Math.max(p,Math.abs(v));const g=p?Math.pow(10,peakDb/20)/p:1;return gain(a,g);}
function trim(a,th=.0008){let e=a.length;while(e>0&&Math.abs(a[e-1])<th)e--;return fade(a.slice(0,Math.min(a.length,e+Math.round(.01*SR))),.001,.015);}
function click(f=3000,q=4,dec=.004,amp=1){return gain(env(biq(noise(.04),'bp',f,q),.0003,dec),amp);}
function thump(f=90,dec=.08,sec=.3){const a=tone(sec,f*1.8,{f2:f});return env(a,.002,dec);}

// ---------- Packs ----------
const P={};
// 1. Штаб · Телетайп — механика штабной комнаты: реле, штамп, телетайп, полевой зуммер.
P.hq_teletype={title:'Штаб · Телетайп',mood:'военный штаб',desc:'Механика штабной комнаты: тумблеры, печать, телетайп, полевой зуммер.',
 click(){const a=buf(.08);mix(a,click(2600,3,.003,1));mix(a,click(900,2,.01,.5),.006);mix(a,thump(140,.012,.05),0,.25);return reverb(a,{size:.35,wet:.12,tail:.15});},
 turn(){ // штамп «Утверждаю»: удар резины о бумагу + деревянный корпус
  const a=buf(.6);mix(a,biq(thump(75,.07,.4),'lp',400),0,1);mix(a,env(biq(noise(.2),'bp',1200,.8),.001,.025),0,.6);mix(a,click(400,1.5,.03,.5),.004);
  mix(a,env(biq(noise(.25),'bp',2500,.6),.004,.05),.09,.12);return reverb(a,{size:.5,wet:.18,tail:.35});},
 paper(){ // телетайп: пачка ударов литер, звонок каретки
  const a=buf(1.4);let t=0;for(let i=0;i<22;i++){t+=.035+Math.abs(rnd())*.03;if(i===9||i===16)t+=.08;const k=click(1800+rnd()*500,2.5,.006,.8);mix(k,thump(220+rnd()*40,.01,.03),0,.35);mix(a,k,t);}
  mix(a,bell(.6,2350,{r:2.76,idx:1.2,dec:.25}),t+.1,.35);return reverb(a,{size:.45,wet:.15,tail:.3});},
 complete(){return this.paper();},
 message(){ // зуммер полевого телефона ТА-57: короткий двойной
  const a=buf(.5);for(const at of [0,.17]){const z=adsr(tone(.11,420,{type:'square'}),.004,.08,.02);mix(z,tone(.11,840,{type:'square'}),0,.3);mix(a,biq(biq(z,'bp',900,1.2),'lp',2500),at,.6);}
  return reverb(a,{size:.4,wet:.12,tail:.2});},
 error(){ // глухой отказ: два низких гудка реле
  const a=buf(.45);for(const at of [0,.16]){const z=adsr(tone(.1,150,{type:'square'}),.003,.07,.02);mix(a,biq(z,'lp',700),at,.7);mix(a,click(1500,3,.003,.4),at);}return a;},
 impact(){ // далёкий разрыв за стенами штаба
  const a=buf(2.4);mix(a,env(biq(biq(noise(2.4),'lp',180),'lp',180),.01,.5),0,2.2);mix(a,env(tone(2.4,55,{f2:32}),.005,.35),0,.9);
  mix(a,env(biq(noise(.4),'bp',900,.7),.002,.05),0,.25);// дребезг стекла
  mix(a,env(biq(noise(1.2),'bp',3500,3),.05,.18),.08,.04);return drive(reverb(a,{size:1.2,wet:.25,tail:.8,damp:.6}),1.5);},
};
// 2. Штаб · Радиосвязь — эфир: тангента, шумоподавитель, морзянка.
const morse=(code,f=750,unit=.055)=>{const a=buf(code.length*unit*4+.1);let t=0;for(const ch of code){if(ch===' '){t+=unit*3;continue;}const d=ch==='-'?unit*3:unit;mix(a,fade(tone(d,f),.004,.006),t);t+=d+unit;}return a.slice(0,Math.round((t+.02)*SR));};
const radio=a=>drive(biq(biq(a,'hp',350),'lp',3200),1.6);
const squelch=(sec,amp=.25)=>gain(env(biq(noise(sec),'bp',2200,.5),.003,sec*.35),amp);
P.hq_radio={title:'Штаб · Радиосвязь',mood:'военный штаб',desc:'Эфир полевой радиостанции: тангента, шумоподавитель, морзянка.',
 click(){const a=buf(.06);mix(a,click(1700,1.5,.004,1));mix(a,click(4200,4,.002,.4),.003);return radio(a);},
 turn(){ // «приказ передан»: тангента, морзянка «ОК» (--- -.-), отбой
  const a=buf(1.3);mix(a,click(1500,1.5,.005,.8));mix(a,squelch(.08,.3),.01);mix(a,morse('--- -.-',800,.05),.1,.55);const e=.1+len(morse('--- -.-',800,.05));mix(a,squelch(.12,.35),e);mix(a,click(1300,1.5,.006,.7),e+.12);
  return radio(a);},
 paper(){ // сводка поступила: шумоподавитель открылся, быстрая морзянка
  const a=buf(1.2);mix(a,squelch(.15,.35));const m=morse('.-. ..-. ..',950,.035);mix(a,m,.12,.45);mix(a,squelch(.2,.3),.12+len(m));return radio(a);},
 complete(){return this.paper();},
 message(){ // вызов на связь: два коротких тона
  const a=buf(.5);mix(a,squelch(.06,.25));mix(a,fade(tone(.09,1100),.004,.01),.05,.5);mix(a,fade(tone(.12,1480),.004,.02),.17,.5);mix(a,squelch(.1,.25),.3);return radio(a);},
 error(){ // помеха и низкий отказ
  const a=buf(.5);mix(a,gain(env(biq(noise(.3),'bp',1400,.4),.002,.12),.5));mix(a,fade(tone(.18,330,{type:'square'}),.005,.03),.05,.35);mix(a,fade(tone(.18,247,{type:'square'}),.005,.03),.25,.35);return radio(a);},
 impact(){ // разрыв, услышанный через эфир: перегрузка и треск
  const a=buf(1.8);mix(a,env(biq(noise(1.8),'lp',600),.003,.25),0,2);mix(a,env(tone(1.8,90,{f2:45}),.002,.2),0,1);
  for(let i=0;i<30;i++)mix(a,click(2000+rnd()*2000,2,.002,.3*Math.abs(rnd())),.05+Math.abs(rnd())*1.2);
  return drive(biq(biq(a,'hp',200),'lp',3000),3);},
};
// 3. Минимализм · Тихий — мягкие синусы и колокольчики, без шума.
P.min_soft={title:'Минимализм · Тихий',mood:'минимализм',desc:'Мягкие синусовые тона и короткие колокольчики, почти без шума.',
 click(){return fade(env(tone(.05,1650),.001,.008),.0005,.01);},
 turn(){const a=buf(1);mix(a,bell(.9,659.3,{r:2,idx:.8,dec:.35}),0,.6);mix(a,bell(.9,987.8,{r:2,idx:.8,dec:.45}),.11,.6);return reverb(a,{size:.9,wet:.22,tail:.6,damp:.5});},
 paper(){const a=buf(1.2);mix(a,gain(env(biq(noise(.5),'bp',1800,.7),.06,.1),.12));mix(a,bell(1,523.3,{r:3,idx:.5,dec:.5}),.05,.5);mix(a,bell(1,784,{r:3,idx:.5,dec:.5}),.05,.35);return reverb(a,{size:.9,wet:.25,tail:.6,damp:.5});},
 complete(){return this.paper();},
 message(){return reverb(bell(.8,1318.5,{r:1.5,idx:1,dec:.3}),{size:.8,wet:.2,tail:.4});},
 error(){const a=buf(.6);mix(a,fade(env(tone(.3,392),.004,.1),.003,.03),0,.6);mix(a,fade(env(tone(.35,311.1),.004,.12),.003,.03),.13,.6);return reverb(a,{size:.7,wet:.15,tail:.3});},
 impact(){const a=buf(1.5);mix(a,env(tone(1.5,70,{f2:38}),.004,.3),0,1);mix(a,env(biq(noise(1),'lp',140),.01,.25),0,.8);return reverb(a,{size:1.1,wet:.2,tail:.6,damp:.6});},
};
// 4. Минимализм · Сухой — дерево и бумага, без тонального «звона».
const wood=(f,dec=.035,amp=1)=>{const a=biq(env(noise(.15),.0003,.004),'bp',f,12);mix(a,env(tone(.15,f),.0005,dec),0,.5);return gain(fade(a,.0005,.02),amp);};
P.min_dry={title:'Минимализм · Сухой',mood:'минимализм',desc:'Сухое дерево и бумага: щелчки, стук, шелест, без звона.',
 click(){return wood(2400,.012,1);},
 turn(){const a=buf(.5);mix(a,wood(620,.05));mix(a,wood(830,.045,.8),.12);return reverb(a,{size:.4,wet:.12,tail:.2});},
 paper(){ // перелистывание: шелест с подъёмом и мягкий хлопок
  const a=buf(.9);const s=noise(.55);for(let i=0;i<s.length;i++){const t=i/SR;s[i]*=Math.sin(Math.PI*t/.55)**2*(1+.6*Math.sin(t*90));}mix(a,biq(biq(s,'bp',3000,.6),'hp',900),0,.35);
  mix(a,env(biq(noise(.2),'lp',600),.002,.03),.5,.5);return reverb(a,{size:.5,wet:.12,tail:.2});},
 complete(){return this.paper();},
 message(){const a=buf(.45);mix(a,wood(1250,.06));mix(a,wood(1660,.07,.8),.09);return reverb(a,{size:.4,wet:.12,tail:.2});},
 error(){const a=buf(.45);mix(a,wood(320,.05));mix(a,wood(280,.06),.14);return a;},
 impact(){const a=buf(1.2);mix(a,env(biq(noise(1.2),'lp',220),.004,.18),0,1.6);mix(a,env(tone(1.2,60,{f2:40}),.003,.15),0,.8);return reverb(a,{size:.9,wet:.15,tail:.4,damp:.6});},
};

const PEAK={click:-10,turn:-7,paper:-8,message:-8,error:-8,impact:-4};
const RMS={click:-31,turn:-25,paper:-26,message:-26,error:-26,impact:-21};
function level(a,slot){norm(a,PEAK[slot]);let ss=0;for(const v of a)ss+=v*v;const r=10*Math.log10(ss/a.length);if(r>RMS[slot])gain(a,Math.pow(10,(RMS[slot]-r)/20));return a;}
const report={};
for(const [id,pack] of Object.entries(P)){
 const dir=path.join(out,id);fs.mkdirSync(dir,{recursive:true});report[id]={title:pack.title,mood:pack.mood,desc:pack.desc,files:{}};
 for(const slot of ['click','turn','paper','message','error','impact']){
  seed=777+slot.length*31;let a=pack[slot]();a=level(trim(a),slot);
  let peak=0,ss=0;for(const v of a){peak=Math.max(peak,Math.abs(v));ss+=v*v;}
  const wav=path.join(dir,slot+'.wav'),pcm=Buffer.alloc(44+a.length*2);
  pcm.write('RIFF',0);pcm.writeUInt32LE(36+a.length*2,4);pcm.write('WAVEfmt ',8);pcm.writeUInt32LE(16,16);pcm.writeUInt16LE(1,20);pcm.writeUInt16LE(1,22);pcm.writeUInt32LE(SR,24);pcm.writeUInt32LE(SR*2,28);pcm.writeUInt16LE(2,32);pcm.writeUInt16LE(16,34);pcm.write('data',36);pcm.writeUInt32LE(a.length*2,40);
  for(let i=0;i<a.length;i++)pcm.writeInt16LE(Math.round(Math.max(-1,Math.min(1,a[i]))*32767),44+i*2);
  fs.writeFileSync(wav,pcm);
  execFileSync('ffmpeg',['-y','-loglevel','error','-i',wav,'-c:a','libvorbis','-q:a','5',path.join(dir,slot+'.ogg')]);fs.unlinkSync(wav);
  report[id].files[slot]={sec:+len(a).toFixed(2),peakDb:+(20*Math.log10(peak)).toFixed(1),rmsDb:+(10*Math.log10(ss/a.length)).toFixed(1),edges:[+a[0].toFixed(4),+a[a.length-1].toFixed(4)]};
 }
}
fs.writeFileSync(path.join(out,'packs.json'),JSON.stringify(report,null,1));
for(const [id,r] of Object.entries(report)){console.log(id);for(const [s,f] of Object.entries(r.files))console.log(' ',s.padEnd(8),f.sec+'s','peak',f.peakDb,'rms',f.rmsDb,'edges',f.edges.join(','));}
