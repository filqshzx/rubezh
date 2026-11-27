// Graphite presentation only. Country identities and simulation colours stay in G.
const MapTheme={
 shades:['#282b2f','#24272b','#303438','#34383c','#202327'],
 tags:{RUS:'#303438',UKR:'#1e2125',BLR:'#292d31',POL:'#373b3f',ROU:'#292c30',MDA:'#35383d',DPR:'#44484c',LPR:'#404448'},
 color(tag){if(this.tags[tag])return this.tags[tag];let n=0;for(const ch of tag||'')n=(n*31+ch.charCodeAt(0))>>>0;return this.shades[n%this.shades.length];},
 borders:null,
 draw(c){
  if(!this.borders)this.borders=GEO.c.map(country=>{const shape=new Path2D();for(const ring of country.p){for(let j=0;j<ring.length;j+=2){const [x,y]=MapV.proj(ring[j],ring[j+1]);if(j===0)shape.moveTo(x,y);else shape.lineTo(x,y);}shape.closePath();}return {tag:country.id,shape};});
  c.save();c.setTransform(MapV.dpr*MapV.z,0,0,MapV.dpr*MapV.z,MapV.dpr*MapV.ox,MapV.dpr*MapV.oy);c.lineJoin='round';
  c.lineWidth=.9/MapV.z;c.strokeStyle='rgba(191,196,201,.55)';for(const b of this.borders)c.stroke(b.shape);
  if(G?.v!==2){const fg=Front.geom();if(fg){c.save();c.clip(MapV.fclip);c.strokeStyle='rgba(0,0,0,.8)';c.lineWidth=3.4/MapV.z;c.stroke(fg.edges);c.strokeStyle='#e4e6e8';c.lineWidth=1.25/MapV.z;c.stroke(fg.edges);c.restore();}}
  c.restore();
 }
};
