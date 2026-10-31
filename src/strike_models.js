// Screen-sized, generic graphite silhouettes. No real unit or base is represented.
const StrikeModels={
 hull(c,points){c.beginPath();points.forEach((p,i)=>i?c.lineTo(...p):c.moveTo(...p));c.closePath();c.fill();c.stroke();},
 draw(c,kind,time=0){
  c.save();c.shadowColor='rgba(0,0,0,.85)';c.shadowBlur=5;c.shadowOffsetY=2;
  const metal=c.createLinearGradient(0,-15,0,15);metal.addColorStop(0,'#d9dcdf');metal.addColorStop(.45,'#a6adb3');metal.addColorStop(1,'#747d85');
  c.fillStyle=metal;c.strokeStyle='#e2e5e7';c.lineWidth=.8;
  if(kind==='drone'){
   // A long narrow body and broad swept delta wings, as in the reference.
   this.hull(c,[[15,0],[-10,-13],[-7,-3],[-15,-2],[-17,-5],[-16,0],[-17,5],[-15,2],[-7,3],[-10,13]]);
   c.shadowBlur=0;c.fillStyle='#cbd0d4';c.strokeStyle='#5e6972';c.lineWidth=.65;
   this.hull(c,[[15,0],[-4,-1.6],[-14,-1.4],[-15,0],[-14,1.4],[-4,1.6]]);
   c.beginPath();c.moveTo(4,-1);c.lineTo(-9,-10);c.moveTo(4,1);c.lineTo(-9,10);c.stroke();
   c.strokeStyle='rgba(229,232,234,.5)';c.beginPath();const p=Math.sin(time*.08)*4;c.moveTo(-17,-p);c.lineTo(-17,p);c.stroke();
  }else if(kind==='fighter'||kind==='bomber'){
   const bomber=kind==='bomber';
   this.hull(c,bomber?[[24,0],[12,-2],[2,-4],[-10,-22],[-16,-23],[-10,-5],[-19,-5],[-24,-10],[-25,-9],[-23,0],[-25,9],[-24,10],[-19,5],[-10,5],[-16,23],[-10,22],[2,4],[12,2]]:[[22,0],[10,-2],[2,-3],[-9,-15],[-14,-15],[-9,-4],[-18,-5],[-21,-9],[-23,-8],[-21,0],[-23,8],[-21,9],[-18,5],[-9,4],[-14,15],[-9,15],[2,3],[10,2]]);
   c.shadowBlur=0;c.fillStyle='#3e4850';c.strokeStyle='#8e969d';c.lineWidth=.6;
   this.hull(c,[[16,0],[8,-1.4],[4,0],[8,1.4]]);
   c.beginPath();c.moveTo(3,0);c.lineTo(-19,0);c.stroke();
   for(const y of bomber?[-7,7]:[-2.2,2.2]){c.fillStyle='rgba(225,229,232,.4)';c.fillRect(-22,y-1,4,2);}
  }else if(kind==='ship'){
   this.hull(c,[[26,0],[14,-6],[-19,-6],[-24,-4],[-24,4],[-19,6],[14,6]]);
   c.shadowBlur=0;c.strokeStyle='#59636b';c.fillStyle='#89929a';c.lineWidth=.7;c.fillRect(-15,-4,28,8);c.strokeRect(-15,-4,28,8);
   c.fillStyle='#d2d6d9';c.fillRect(-5,-3,9,6);c.strokeRect(-5,-3,9,6);c.fillStyle='#555f68';
   for(const x of [-17,-13,8,12])c.fillRect(x,-2,2,4);
   c.strokeStyle='#edf0f2';c.beginPath();c.moveTo(-1,-6);c.lineTo(-1,6);c.moveTo(-5,0);c.lineTo(4,0);c.stroke();
  }else if(kind==='base'){
   c.fillStyle='rgba(18,21,24,.92)';c.strokeStyle='rgba(204,211,216,.5)';c.lineWidth=.8;c.beginPath();c.roundRect(-24,-15,48,30,4);c.fill();c.stroke();
   c.shadowBlur=0;c.fillStyle='#6b747c';c.fillRect(-18,-10,12,8);c.fillRect(-18,3,12,8);
   c.strokeStyle='#d5dade';c.lineWidth=1.4;c.beginPath();c.moveTo(-1,-10);c.lineTo(16,7);c.stroke();c.fillStyle='#bac1c6';c.fillRect(2,-6,9,12);c.strokeStyle='#505b64';c.strokeRect(2,-6,9,12);
   c.fillStyle='#525e68';for(const y of [-4,1])c.fillRect(4,y,5,2);
   c.strokeStyle='rgba(232,236,239,.7)';c.beginPath();c.arc(-12,7,3,Math.PI,Math.PI*2);c.stroke();
  }else{
   this.hull(c,[[13,0],[6,-2],[-6,-2],[-10,-5],[-9,0],[-10,5],[-6,2],[6,2]]);
   c.shadowBlur=0;c.strokeStyle='#59656f';c.lineWidth=.65;c.beginPath();c.moveTo(5,0);c.lineTo(-7,0);c.stroke();
   c.fillStyle='rgba(231,235,238,.85)';const length=6+Math.sin(time*.035)*2;c.beginPath();c.moveTo(-9,-1);c.lineTo(-9-length,0);c.lineTo(-9,1);c.fill();
  }
  c.restore();
 }
};
