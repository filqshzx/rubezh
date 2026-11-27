// ===== Карта на видеокарте (WebGL2): заливка регионов, штриховка, фронт, границы =====
// Подписи, стрелки, метки и выделение остаются на 2D-холсте поверх. Если WebGL2 недоступен — MapV рисует всё в 2D.
const MapGL={
  ok:false,
  VS_FILL:`#version 300 es
in vec2 a_pos; in uint a_reg; uniform vec3 u_t; uniform vec2 u_s; flat out int v_reg; out vec2 v_p;
void main(){ vec2 s=a_pos*u_t.x+u_t.yz; gl_Position=vec4(s.x/u_s.x*2.-1.,1.-s.y/u_s.y*2.,0.,1.); v_reg=int(a_reg); v_p=a_pos; }`,
  FS_FILL:`#version 300 es
precision highp float;precision highp int;
uniform sampler2D u_reg;uniform float u_dpr;flat in int v_reg;in vec2 v_p;out vec4 o;
float hatch(float w){float s=mod(gl_FragCoord.x+gl_FragCoord.y,10.*u_dpr);return 1.-smoothstep(w*u_dpr-.6,w*u_dpr+.6,abs(s-5.*u_dpr));}
void main(){vec4 base=texelFetch(u_reg,ivec2(v_reg,0),0),ct=texelFetch(u_reg,ivec2(v_reg,1),0);vec3 col=base.rgb;if(ct.a>.5)col=mix(col,ct.rgb,.85*hatch(2.1));o=vec4(col,1.);}
`,
  VS_SEG:`#version 300 es
in vec2 a_a; in vec2 a_b; in uint a_reg; in vec2 a_q; uniform vec3 u_t; uniform vec2 u_s; uniform float u_w, u_ext;
flat out int v_reg; out float v_d;
void main(){ vec2 A=a_a*u_t.x+u_t.yz, B=a_b*u_t.x+u_t.yz, d=B-A; float L=length(d); vec2 t=L>1e-6?d/L:vec2(1.,0.), n=vec2(-t.y,t.x);
  float hw=u_w*0.5+0.6; vec2 P=mix(A,B,a_q.x)+t*(a_q.x*2.-1.)*hw*u_ext+n*a_q.y*hw;
  gl_Position=vec4(P.x/u_s.x*2.-1.,1.-P.y/u_s.y*2.,0.,1.); v_reg=int(a_reg); v_d=a_q.y*hw; }`,
  FS_SEG:`#version 300 es
precision highp float; precision highp int;
uniform sampler2D u_reg; uniform vec4 u_col; uniform float u_w; uniform int u_mode; flat in int v_reg; in float v_d; out vec4 o;
void main(){ if(u_mode>0){ vec4 fl=texelFetch(u_reg,ivec2(v_reg,2),0); if(u_mode==1&&fl.b>0.5) discard; if(u_mode==2&&fl.g<0.5) discard; }
  float a=clamp(u_w*0.5+0.5-abs(v_d),0.,1.)*u_col.a; o=vec4(u_col.rgb*a,a); }`,
  init(M){ try{
    const cv=document.createElement('canvas'); cv.style.cssText='position:absolute;inset:0;pointer-events:none';
    const gl=cv.getContext('webgl2',{antialias:true,alpha:true,premultipliedAlpha:true,preserveDrawingBuffer:false}); if(!gl) return false;
    // программный рендер (нет драйвера видеокарты) медленнее 2D-холста — тогда остаёмся на 2D
    try{ const ext=gl.getExtension('WEBGL_debug_renderer_info'); const rn=String(ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER)); this.renderer=rn; if(/swiftshader|llvmpipe|software|basic render|microsoft basic/i.test(rn)&&!/gl=force/.test(location.search)){ console.info('WebGL: программный рендер ('+rn+'), карта рисуется в 2D'); return false; } }catch(_){ }
    M.cv.parentElement.insertBefore(cv,M.cv); M.cv.style.position='relative'; this.cv=cv; this.gl=gl; this.M=M;
    cv.addEventListener('webglcontextlost',e=>{ e.preventDefault(); this.ok=false; cv.style.display='none'; M.dirty=true; });
    const sh=(t,s)=>{ const o=gl.createShader(t); gl.shaderSource(o,s); gl.compileShader(o); if(!gl.getShaderParameter(o,gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
    const prog=(v,f)=>{ const p=gl.createProgram(); gl.attachShader(p,sh(gl.VERTEX_SHADER,v)); gl.attachShader(p,sh(gl.FRAGMENT_SHADER,f)); gl.linkProgram(p); if(!gl.getProgramParameter(p,gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p)); const U={}; const n=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS); for(let i=0;i<n;i++){ const u=gl.getActiveUniform(p,i); U[u.name.replace(/\[0\]$/,'')]=gl.getUniformLocation(p,u.name); } return {p,U}; };
    this.pf=prog(this.VS_FILL,this.FS_FILL); this.ps=prog(this.VS_SEG,this.FS_SEG);
    // геометрия: триангуляция earcut в проекции карты
    const items=M.items, N=items.length; let nv=0; items.forEach(i=>i.r.p.forEach(q=>nv+=q.length/2));
    const pos=new Float32Array(nv*2), reg=new Uint16Array(nv), idx=[], sa=new Float32Array(nv*4), sr=new Uint16Array(nv); let v=0,s=0;
    items.forEach((it,k)=>it.r.p.forEach(q=>{ const n=q.length/2; if(n<3) return; const fl=new Float64Array(n*2);
      for(let j=0;j<n;j++){ const p=M.proj(q[j*2],q[j*2+1]); fl[j*2]=p[0]; fl[j*2+1]=p[1]; pos[(v+j)*2]=p[0]; pos[(v+j)*2+1]=p[1]; reg[v+j]=k; }
      const t=earcut(fl); for(let j=0;j<t.length;j++) idx.push(t[j]+v);
      for(let j=0;j<n;j++){ const a=j,b=(j+1)%n; sa[s*4]=fl[a*2]; sa[s*4+1]=fl[a*2+1]; sa[s*4+2]=fl[b*2]; sa[s*4+3]=fl[b*2+1]; sr[s]=k; s++; }
      v+=n; }));
    this.nIdx=idx.length; this.nSeg=s;
    const buf=(type,data)=>{ const b=gl.createBuffer(); gl.bindBuffer(type,b); gl.bufferData(type,data,gl.STATIC_DRAW); return b; };
    // VAO заливки
    this.vaoF=gl.createVertexArray(); gl.bindVertexArray(this.vaoF);
    let L=gl.getAttribLocation(this.pf.p,'a_pos'); buf(gl.ARRAY_BUFFER,pos); gl.enableVertexAttribArray(L); gl.vertexAttribPointer(L,2,gl.FLOAT,false,0,0);
    L=gl.getAttribLocation(this.pf.p,'a_reg'); buf(gl.ARRAY_BUFFER,reg); gl.enableVertexAttribArray(L); gl.vertexAttribIPointer(L,1,gl.UNSIGNED_SHORT,0,0);
    buf(gl.ELEMENT_ARRAY_BUFFER,new Uint32Array(idx));
    // VAO отрезков границ (инстансы-квадраты)
    const segVao=(arr,regs)=>{ const vao=gl.createVertexArray(); gl.bindVertexArray(vao); const P=this.ps.p;
      const q=gl.getAttribLocation(P,'a_q'); buf(gl.ARRAY_BUFFER,new Float32Array([0,-1,1,-1,0,1,1,1])); gl.enableVertexAttribArray(q); gl.vertexAttribPointer(q,2,gl.FLOAT,false,0,0);
      buf(gl.ARRAY_BUFFER,arr); const a=gl.getAttribLocation(P,'a_a'),b=gl.getAttribLocation(P,'a_b'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a,2,gl.FLOAT,false,16,0); gl.vertexAttribDivisor(a,1); gl.enableVertexAttribArray(b); gl.vertexAttribPointer(b,2,gl.FLOAT,false,16,8); gl.vertexAttribDivisor(b,1);
      const r=gl.getAttribLocation(P,'a_reg'); buf(gl.ARRAY_BUFFER,regs); gl.enableVertexAttribArray(r); gl.vertexAttribIPointer(r,1,gl.UNSIGNED_SHORT,0,0); gl.vertexAttribDivisor(r,1); return vao; };
    this.vaoS=segVao(sa,sr);
    const gs=[]; for(let lon=-180;lon<=195;lon+=15){ const y0=M.proj(0,-75)[1],y1=M.proj(0,82)[1]; gs.push(lon,y0,lon,y1); } for(let lat=-75;lat<=80;lat+=15){ const y=M.proj(0,lat)[1]; gs.push(-200,y,220,y); }
    this.nGrid=gs.length/4; this.vaoG=segVao(new Float32Array(gs),new Uint16Array(this.nGrid));
    gl.bindVertexArray(null);
    // Текстура регионов. Фронт рисуется общим векторным слоем поверх обоих режимов.
    const tex=(w,h,lin)=>{ const t=gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D,t); gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null); const f=lin?gl.LINEAR:gl.NEAREST; gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,f); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,f); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE); return t; };
    this.N=N; this.regData=new Uint8Array(N*4*3); this.tReg=tex(N,3,false);
    this.cc=document.createElement('canvas').getContext('2d'); this.ccache={};
    this.ok=true; return true;
  }catch(e){ console.warn('WebGL2 недоступен, карта рисуется в 2D:',e&&e.message); this.ok=false; if(this.cv) this.cv.remove(); return false; } },
  rgb(css){ let r=this.ccache[css]; if(r) return r; const c=this.cc; c.fillStyle='#000'; c.fillStyle=css; const s=c.fillStyle; let m;
    if(s[0]==='#') r=[parseInt(s.slice(1,3),16),parseInt(s.slice(3,5),16),parseInt(s.slice(5,7),16)]; else if((m=s.match(/[\d.]+/g))) r=[+m[0],+m[1],+m[2]]; else r=[80,80,80];
    return this.ccache[css]=r; },
  render(){ const M=this.M, gl=this.gl, d=M.dpr, W=M.W, H=M.H; const cv=this.cv;
    if(cv.width!==Math.round(W*d)||cv.height!==Math.round(H*d)){ cv.width=Math.round(W*d); cv.height=Math.round(H*d); cv.style.width=W+'px'; cv.style.height=H+'px'; }
    gl.viewport(0,0,cv.width,cv.height); gl.clearColor(0,0,0,0); gl.clear(gl.COLOR_BUFFER_BIT); if(!G) return;
    // данные регионов
    const D=this.regData, N=this.N, me=G.player; M.items.forEach((it,k)=>{ const r=it.r, fr=G.v!==2&&Front.has(r.id), o=Game.owner(r.id); const c=this.rgb(M.color(fr?(START_OWN[r.id]||r.c):o)); D[k*4]=c[0]; D[k*4+1]=c[1]; D[k*4+2]=c[2]; D[k*4+3]=255;
      const by=!fr&&G.contest[r.id]; if(by){ const b=this.rgb(M.color(by)); D[(N+k)*4]=b[0]; D[(N+k)*4+1]=b[1]; D[(N+k)*4+2]=b[2]; D[(N+k)*4+3]=255; } else D[(N+k)*4+3]=0;
      D[(2*N+k)*4]=fr?255:0; D[(2*N+k)*4+1]=o===me?255:0; D[(2*N+k)*4+2]=r.whole?255:0; D[(2*N+k)*4+3]=255; });
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D,this.tReg); gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,N,3,gl.RGBA,gl.UNSIGNED_BYTE,D);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D,this.tReg); this.surfaceBackend=G.v===2?'regional-ownership':'shared-vector-overlay';
    const T=[M.z,M.ox,M.oy];
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
    const S=this.ps; gl.useProgram(S.p); gl.uniform3fv(S.U.u_t,T); gl.uniform2f(S.U.u_s,W,H); gl.uniform1i(S.U.u_reg,0);
    const seg=(vao,cnt,w,col,mode,ext)=>{ gl.bindVertexArray(vao); gl.uniform1f(S.U.u_w,w); gl.uniform4fv(S.U.u_col,col); gl.uniform1i(S.U.u_mode,mode); gl.uniform1f(S.U.u_ext,ext); gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,cnt); };
    seg(this.vaoG,this.nGrid,1,[1,1,1,0.03],0,0);
    seg(this.vaoS,this.nSeg,10,[.75,.76,.78,0.04],0,1); seg(this.vaoS,this.nSeg,4,[.75,.76,.78,0.06],0,1);
    // заливка
    const P=this.pf; gl.useProgram(P.p); gl.uniform3fv(P.U.u_t,T); gl.uniform2f(P.U.u_s,W,H); gl.uniform1f(P.U.u_dpr,d);
    gl.uniform1i(P.U.u_reg,0);
    gl.disable(gl.BLEND); gl.bindVertexArray(this.vaoF); gl.drawElements(gl.TRIANGLES,this.nIdx,gl.UNSIGNED_INT,0); gl.enable(gl.BLEND);
    // границы
    gl.useProgram(S.p);
    seg(this.vaoS,this.nSeg,0.9,[.69,.71,.74,.13],0,0);
    if(M.z>6) seg(this.vaoS,this.nSeg,0.6,[.69,.71,.74,.13],1,0);

    gl.bindVertexArray(null); }
};
