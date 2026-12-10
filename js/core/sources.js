/* ---------- sources ---------- */
function starD(n,cx,cy,ro,ri){let d='';
  for(let i=0;i<2*n;i++){const r=i%2?ri:ro,t=Math.PI*i/n-Math.PI/2;
    d+=(i?'L':'M')+(cx+r*Math.cos(t)).toFixed(2)+' '+(cy+r*Math.sin(t)).toFixed(2);}
  return d+'Z';}
const SHAPES={
 heart:"M200 372C92 290 18 222 18 140C18 78 64 32 122 32C158 32 186 52 200 82C214 52 242 32 278 32C336 32 382 78 382 140C382 222 308 290 200 372Z",
 circle:"M20 200A180 180 0 1 0 380 200A180 180 0 1 0 20 200Z",
 star:starD(5,200,212,190,78),
 drop:"M200 18C200 18 58 176 58 254C58 332 122 388 200 388C278 388 342 332 342 254C342 176 200 18 200 18Z"
};
let LEVELS=[],IMG=null,VIEW_LOCK=false,MODEL=null,MODEL_DIRTY=false,CH={},VIEW=null,MASK=null,SAT=null,LSAT=null,DT=null,DTMAX=1,MW=0,MH=0,panels=[],sel=2,MODE='uniform',DRAW='tiles',UID=0,DATA=[],FIELD=null;
const $=id=>document.getElementById(id), V=id=>+$(id).value;
const T3=['ax','ay','az','z3','sh3'];
const clamp01=v=>Math.max(0,Math.min(1,v));
const smoothstep=(a,b,v)=>{const t=clamp01((v-a)/(b-a));return t*t*(3-2*t);};

/* ---------- mask, summed-area tables, distance field ---------- */
function setMask(id,w,h,alphaOnly){
  const d=id.data,m=new Uint8Array(w*h),L=new Uint8Array(w*h);
  for(let i=0,p=0;i<w*h;i++,p+=4){
    const a=d[p+3], lum=0.299*d[p]+0.587*d[p+1]+0.114*d[p+2];
    if(alphaOnly){ m[i]=a>110?1:0; L[i]=m[i]?255:0; }
    else { const on=(a>110&&lum<238); m[i]=on?1:0; L[i]=on?Math.max(0,Math.min(255,255-lum)):0; }
  }
  CH={};finishMask(m,L,w,h);
}
function finishMask(m,L,w,h){
  MASK=m;MW=w;MH=h;
  SAT=new Int32Array((w+1)*(h+1)); LSAT=new Int32Array((w+1)*(h+1));
  for(let y=0;y<h;y++){let r1=0,r2=0;
    for(let x=0;x<w;x++){ r1+=m[y*w+x]; r2+=L[y*w+x];
      SAT[(y+1)*(w+1)+x+1]=SAT[y*(w+1)+x+1]+r1;
      LSAT[(y+1)*(w+1)+x+1]=LSAT[y*(w+1)+x+1]+r2; } }
  distField();
}
function distField(){ // two-pass chamfer distance to the nearest outside pixel
  const w=MW,h=MH,D=new Float32Array(w*h),Q=1.4142;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=y*w+x;
    D[i]=!MASK[i]?0:(x===0||y===0||x===w-1||y===h-1)?1:1e9;}
  for(let y=1;y<h;y++)for(let x=1;x<w-1;x++){const i=y*w+x;if(!D[i])continue;
    D[i]=Math.min(D[i],D[i-1]+1,D[i-w]+1,D[i-w-1]+Q,D[i-w+1]+Q);}
  let mx=1;
  for(let y=h-2;y>=0;y--)for(let x=w-2;x>=1;x--){const i=y*w+x;if(!D[i])continue;
    D[i]=Math.min(D[i],D[i+1]+1,D[i+w]+1,D[i+w+1]+Q,D[i+w-1]+Q);if(D[i]>mx)mx=D[i];}
  DT=D;DTMAX=mx;
}
function chSAT(A){ // summed-area table of a float channel, same layout as SAT
  const w=MW,T=new Float64Array((w+1)*(MH+1));
  for(let y=0;y<MH;y++){let r=0;for(let x=0;x<w;x++){r+=A[y*w+x];T[(y+1)*(w+1)+x+1]=T[y*(w+1)+x+1]+r;}}
  return T;
}
function area(T,x0,y0,x1,y1,div){
  x0=Math.max(0,Math.min(MW,Math.round(x0)));x1=Math.max(0,Math.min(MW,Math.round(x1)));
  y0=Math.max(0,Math.min(MH,Math.round(y0)));y1=Math.max(0,Math.min(MH,Math.round(y1)));
  const aw=x1-x0,ah=y1-y0; if(aw<=0||ah<=0) return 0;
  const S=(y,x)=>T[y*(MW+1)+x];
  return (S(y1,x1)-S(y0,x1)-S(y1,x0)+S(y0,x0))/(aw*ah*div);
}
const cov=(a,b,c,d)=>area(SAT,a,b,c,d,1);
const lum=(a,b,c,d)=>area(LSAT,a,b,c,d,255);

function buildFromShape(){
  const k=$('shape').value;
  if(k==='image') return;
  if(k==='model'){MODEL_DIRTY=true;return;}
  const S=800,c=document.createElement('canvas');
  const g=c.getContext('2d');
  if(k==='text'){
    const t=$('text').value||' ',font=`800 ${S*.8}px -apple-system,BlinkMacSystemFont,"Helvetica Neue",Arial,sans-serif`;
    g.font=font;const m=g.measureText(t),pad=S*.08;
    const w=Math.ceil(m.actualBoundingBoxLeft+m.actualBoundingBoxRight+2*pad)||S;
    const h=Math.ceil(m.actualBoundingBoxAscent+m.actualBoundingBoxDescent+2*pad)||S;
    c.width=Math.max(8,w);c.height=Math.max(8,h);
    g.font=font;g.fillStyle='#000';
    g.fillText(t,pad+m.actualBoundingBoxLeft,pad+m.actualBoundingBoxAscent);
  } else {
    c.width=S;c.height=S;g.fillStyle='#000';
    const m=S*.05;g.translate(m,m);g.scale((S-2*m)/400,(S-2*m)/400);g.fill(new Path2D(SHAPES[k]));
  }
  setMask(g.getImageData(0,0,c.width,c.height),c.width,c.height,true);
}
/* ---------- 3d models: parse → normalise → rasterise to a depth buffer ---------- */
function parseSTL(buf){
  const dv=new DataView(buf),n=buf.byteLength>=84?dv.getUint32(80,true):0;
  if(84+n*50===buf.byteLength){const out=new Float32Array(n*9);
    for(let i=0;i<n;i++){const o=84+i*50+12;for(let k=0;k<9;k++)out[i*9+k]=dv.getFloat32(o+k*4,true);}
    return out;}
  const txt=new TextDecoder().decode(buf);
  if(!/^\s*solid/.test(txt)) throw Error('unrecognised STL file');
  const v=[];for(const m of txt.matchAll(/vertex\s+(\S+)\s+(\S+)\s+(\S+)/g))v.push(+m[1],+m[2],+m[3]);
  return new Float32Array(v.slice(0,v.length-v.length%9));
}
function parseOBJ(txt){
  const V=[],out=[];
  for(const line of txt.split(/\r?\n/)){const p=line.trim().split(/\s+/);
    if(p[0]==='v')V.push([+p[1],+p[2],+p[3]]);
    else if(p[0]==='f'){const ix=p.slice(1).map(t=>{const i=parseInt(t,10);return i<0?V.length+i:i-1;});
      for(let k=1;k+1<ix.length;k++)for(const j of [ix[0],ix[k],ix[k+1]])if(V[j])out.push(V[j][0],V[j][1],V[j][2]);}}
  return new Float32Array(out);
}
function parseGLB(buf){
  const dv=new DataView(buf);
  if(dv.getUint32(0,true)!==0x46546C67) throw Error('not a binary glTF (.glb) file');
  let off=12,json=null,bin=0;
  while(off+8<=buf.byteLength){const len=dv.getUint32(off,true),type=dv.getUint32(off+4,true);
    if(type===0x4E4F534A)json=JSON.parse(new TextDecoder().decode(new Uint8Array(buf,off+8,len)));
    else if(type===0x004E4942)bin=off+8;
    off+=8+len;}
  const req=[...(json.extensionsRequired||[]),...(json.extensionsUsed||[])];
  if(req.some(e=>/draco|meshopt/i.test(e))) throw Error('compressed .glb (Draco/meshopt) isn’t supported — try the .stl');
  const SZ={5120:1,5121:1,5122:2,5123:2,5125:4,5126:4},N={SCALAR:1,VEC2:2,VEC3:3,VEC4:4};
  const GET={5120:o=>dv.getInt8(o),5121:o=>dv.getUint8(o),5122:o=>dv.getInt16(o,true),5123:o=>dv.getUint16(o,true),5125:o=>dv.getUint32(o,true),5126:o=>dv.getFloat32(o,true)};
  const acc=i=>{const a=json.accessors[i],bv=json.bufferViews[a.bufferView],n=N[a.type],sz=SZ[a.componentType];
    const base=bin+(bv.byteOffset||0)+(a.byteOffset||0),st=bv.byteStride||sz*n,g=GET[a.componentType],out=new Float64Array(a.count*n);
    for(let i=0;i<a.count;i++)for(let k=0;k<n;k++)out[i*n+k]=g(base+i*st+k*sz);
    return out;};
  const mul=(A,B)=>{const C=new Array(16).fill(0);for(let r=0;r<4;r++)for(let c=0;c<4;c++)for(let k=0;k<4;k++)C[c*4+r]+=A[k*4+r]*B[c*4+k];return C;};
  const local=nd=>{if(nd.matrix)return nd.matrix;
    const [tx,ty,tz]=nd.translation||[0,0,0],[x,y,z,w]=nd.rotation||[0,0,0,1],[sx,sy,sz]=nd.scale||[1,1,1];
    return [(1-2*(y*y+z*z))*sx,2*(x*y+z*w)*sx,2*(x*z-y*w)*sx,0,2*(x*y-z*w)*sy,(1-2*(x*x+z*z))*sy,2*(y*z+x*w)*sy,0,
            2*(x*z+y*w)*sz,2*(y*z-x*w)*sz,(1-2*(x*x+y*y))*sz,0,tx,ty,tz,1];};
  const tris=[];
  const visit=(ni,M)=>{const nd=json.nodes[ni],W=mul(M,local(nd));
    if(nd.mesh!=null)for(const pr of json.meshes[nd.mesh].primitives){
      if((pr.mode??4)!==4||pr.attributes.POSITION==null)continue;
      const P=acc(pr.attributes.POSITION),I=pr.indices!=null?acc(pr.indices):null,cnt=I?I.length:P.length/3;
      for(let i=0;i+2<cnt;i+=3)for(let k=0;k<3;k++){const j=(I?I[i+k]:i+k)*3,x=P[j],y=P[j+1],z=P[j+2];
        tris.push(W[0]*x+W[4]*y+W[8]*z+W[12],W[1]*x+W[5]*y+W[9]*z+W[13],W[2]*x+W[6]*y+W[10]*z+W[14]);}}
    for(const c of nd.children||[])visit(c,W);};
  const roots=json.scenes?json.scenes[json.scene||0].nodes:json.nodes.map((_,i)=>i);
  for(const r of roots)visit(r,[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]);
  return new Float32Array(tris);
}
function loadModel(tris,name){
  if(!tris.length) throw Error('no triangles found');
  const lo=[1e30,1e30,1e30],hi=[-1e30,-1e30,-1e30];
  for(let i=0;i<tris.length;i+=3)for(let k=0;k<3;k++){const v=tris[i+k];if(v<lo[k])lo[k]=v;if(v>hi[k])hi[k]=v;}
  const c=lo.map((l,k)=>(l+hi[k])/2),sc=2/Math.max(...hi.map((h,k)=>h-lo[k]));
  for(let i=0;i<tris.length;i+=3)for(let k=0;k<3;k++)tris[i+k]=(tris[i+k]-c[k])*sc;
  // smooth per-vertex normals: weld vertices by quantised position, sum area-weighted face normals
  const nv=tris.length/3,NRM=new Float32Array(tris.length),id=new Int32Array(nv),map=new Map(),q=v=>Math.round(v*2e3);
  for(let i=0;i<nv;i++){const k=q(tris[i*3])+','+q(tris[i*3+1])+','+q(tris[i*3+2]);let j=map.get(k);if(j===undefined){j=map.size;map.set(k,j);}id[i]=j;}
  const acc=new Float32Array(map.size*3);
  for(let t=0;t<nv;t+=3){const a=t*3,ux=tris[a+3]-tris[a],uy=tris[a+4]-tris[a+1],uz=tris[a+5]-tris[a+2],vx=tris[a+6]-tris[a],vy=tris[a+7]-tris[a+1],vz=tris[a+8]-tris[a+2];
    const nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx;for(let k=0;k<3;k++){const j=id[t+k]*3;acc[j]+=nx;acc[j+1]+=ny;acc[j+2]+=nz;}}
  for(let i=0;i<nv;i++){const j=id[i]*3,l=Math.hypot(acc[j],acc[j+1],acc[j+2])||1;NRM[i*3]=acc[j]/l;NRM[i*3+1]=acc[j+1]/l;NRM[i*3+2]=acc[j+2]/l;}
  MODEL={tris,nrm:NRM,name,n:tris.length/9};
}
function buildFromModel(){
  MODEL_DIRTY=false; if(!MODEL) return;
  const T=MODEL.tris,nv=T.length/3,R=720,mg=R*.04,d2r=Math.PI/180;
  // up-axis remap, then turn (y) → tilt (x) → roll (z)
  const up=$('mup').value;
  const ay=V('mry')*d2r,ax=V('mrx')*d2r,az=V('mrz')*d2r,cy=Math.cos(ay),sy=Math.sin(ay),cx=Math.cos(ax),sx=Math.sin(ax),cz=Math.cos(az),sz=Math.sin(az);
  const Pm=new Float32Array(nv*3),Pv=new Float32Array(nv*3),Nv=new Float32Array(nv*3),mlo=[1e9,1e9,1e9],mhi=[-1e9,-1e9,-1e9];
  let xmin=1e9,xmax=-1e9,ymin=1e9,ymax=-1e9;
  for(let i=0;i<nv;i++){
    const a0=T[i*3],b0=T[i*3+1],c0=T[i*3+2],x=up==='x'?-b0:a0,y=up==='z'?c0:up==='x'?a0:b0,z=up==='z'?-b0:c0;
    Pm[i*3]=x;Pm[i*3+1]=y;Pm[i*3+2]=z;
    for(let k=0;k<3;k++){const v=Pm[i*3+k];if(v<mlo[k])mlo[k]=v;if(v>mhi[k])mhi[k]=v;}
    const x1=x*cy+z*sy,z1=-x*sy+z*cy;           // turn
    const y2=y*cx-z1*sx,z2=y*sx+z1*cx;          // tilt
    const x3=x1*cz-y2*sz,y3=x1*sz+y2*cz;        // roll
    Pv[i*3]=x3;Pv[i*3+1]=y3;Pv[i*3+2]=z2;
    { // same rotation for the normal, inlined (runs per vertex)
      const N=MODEL.nrm,a=N[i*3],b=N[i*3+1],c=N[i*3+2];
      const nx=up==='x'?-b:a,ny=up==='z'?c:up==='x'?a:b,nz=up==='z'?-b:c;
      const x1=nx*cy+nz*sy,z1=-nx*sy+nz*cy,y2=ny*cx-z1*sx;
      Nv[i*3]=x1*cz-y2*sz;Nv[i*3+1]=x1*sz+y2*cz;Nv[i*3+2]=ny*sx+z1*cx;}
    if(x3<xmin)xmin=x3;if(x3>xmax)xmax=x3;if(y3<ymin)ymin=y3;if(y3>ymax)ymax=y3;
  }
  const s=(R-2*mg)/Math.max(xmax-xmin,ymax-ymin,1e-6),W=Math.ceil((xmax-xmin)*s+2*mg),H=Math.ceil((ymax-ymin)*s+2*mg);
  const Z=new Float32Array(W*H).fill(-1e9),AX=new Float32Array(W*H),AY=new Float32Array(W*H),AZ=new Float32Array(W*H),SH=new Float32Array(W*H);
  const la=V('mlight')*d2r,Lx=Math.cos(la)*.62,Ly=Math.sin(la)*.62,Lz=.78; // light from the viewer's side
  const SX=i=>(Pv[i*3]-xmin)*s+mg,SY=i=>(ymax-Pv[i*3+1])*s+mg;
  const nrm=(v,k)=>(v-mlo[k])/((mhi[k]-mlo[k])||1);
  for(let t=0;t<nv;t+=3){
    const x0=SX(t),y0=SY(t),x1=SX(t+1),y1=SY(t+1),x2=SX(t+2),y2=SY(t+2);
    const ar=(x1-x0)*(y2-y0)-(x2-x0)*(y1-y0); if(Math.abs(ar)<1e-9) continue;
    const z0=Pv[t*3+2],z1=Pv[t*3+5],z2=Pv[t*3+8];
    const bx0=Math.max(0,Math.floor(Math.min(x0,x1,x2))),bx1=Math.min(W-1,Math.ceil(Math.max(x0,x1,x2)));
    const by0=Math.max(0,Math.floor(Math.min(y0,y1,y2))),by1=Math.min(H-1,Math.ceil(Math.max(y0,y1,y2)));
    for(let py=by0;py<=by1;py++)for(let px=bx0;px<=bx1;px++){
      const cxp=px+.5,cyp=py+.5;
      const w0=((x1-cxp)*(y2-cyp)-(x2-cxp)*(y1-cyp))/ar,w1=((x2-cxp)*(y0-cyp)-(x0-cxp)*(y2-cyp))/ar,w2=1-w0-w1;
      if(w0<-1e-6||w1<-1e-6||w2<-1e-6) continue;
      const z=w0*z0+w1*z1+w2*z2,i=py*W+px; if(z<=Z[i]) continue;
      let qx=w0*Nv[t*3]+w1*Nv[t*3+3]+w2*Nv[t*3+6],qy=w0*Nv[t*3+1]+w1*Nv[t*3+4]+w2*Nv[t*3+7],qz=w0*Nv[t*3+2]+w1*Nv[t*3+5]+w2*Nv[t*3+8];
      if(qz<0){qx=-qx;qy=-qy;qz=-qz;} const ql=Math.hypot(qx,qy,qz)||1;
      Z[i]=z;SH[i]=1-Math.max(0,(qx*Lx+qy*Ly+qz*Lz)/ql);
      AX[i]=nrm(w0*Pm[t*3]+w1*Pm[t*3+3]+w2*Pm[t*3+6],0);
      AY[i]=nrm(w0*Pm[t*3+1]+w1*Pm[t*3+4]+w2*Pm[t*3+7],1);
      AZ[i]=nrm(w0*Pm[t*3+2]+w1*Pm[t*3+5]+w2*Pm[t*3+8],2);
    }
  }
  const m=new Uint8Array(W*H),L=new Uint8Array(W*H);let zlo=1e9,zhi=-1e9;
  for(let i=0;i<W*H;i++)if(Z[i]>-1e8){m[i]=1;if(Z[i]<zlo)zlo=Z[i];if(Z[i]>zhi)zhi=Z[i];}
  const ZN=new Float32Array(W*H);
  for(let i=0;i<W*H;i++)if(m[i]){ZN[i]=(Z[i]-zlo)/((zhi-zlo)||1);L[i]=Math.round(SH[i]*255);}
  MODEL.lo=mlo;MODEL.hi=mhi;
  finishMask(m,L,W,H);
  CH={ax:chSAT(AX),ay:chSAT(AY),az:chSAT(AZ),z3:chSAT(ZN),sh3:chSAT(SH)};
}
function buildFromImage(img,size){
  const iw=size?size[0]:img.width,ih=size?size[1]:img.height;
  const sc=Math.min(760/iw,760/ih,3);
  const w=Math.max(8,Math.round(iw*sc)),h=Math.max(8,Math.round(ih*sc));
  const c=document.createElement('canvas');c.width=w;c.height=h;
  const g=c.getContext('2d');g.drawImage(img,0,0,w,h);
  const id=g.getImageData(0,0,w,h),d=id.data,light=$('imgLight').checked;
  if($('tr_on').checked){ // trace by colour: the chosen hues are the mark
    const m=TR.mask(d,w,h,traceOpts()),L=new Uint8Array(w*h);for(let i=0;i<w*h;i++)L[i]=m[i]*255;
    CH={};finishMask(m,L,w,h);traceChips();return;}
  let clear=0;for(let p=3;p<d.length;p+=4)if(d[p]<128)clear++;
  if(clear<w*h*.02&&!light) return setMask(id,w,h,false); // opaque, dark on light: as before
  // transparent background → the opaque pixels are the mark; "light shapes" → bright pixels are
  const m=new Uint8Array(w*h),L=new Uint8Array(w*h),alpha=clear>=w*h*.02;
  for(let i=0,p=0;i<w*h;i++,p+=4){const lum=0.299*d[p]+0.587*d[p+1]+0.114*d[p+2],a=d[p+3];
    const on=a>110&&(alpha?(!light||lum>127):lum>17);
    m[i]=on?1:0;L[i]=on?(light?Math.round(lum):Math.max(0,Math.min(255,255-lum))):0;}
  CH={};finishMask(m,L,w,h);
}

const traceOpts=()=>({tol:+$('tr_tol').value,minSat:+$('tr_sat').value,minVal:+$('tr_val').value,close:+$('tr_close').value,
  open:+$('tr_open').value,minArea:+$('tr_min').value,largest:$('tr_largest').checked,fill:$('tr_fill').checked});
// one chip per colour found; click to leave a colour out of the mark
function traceChips(){
  $('tr_sw').innerHTML=TR.swatches().map((s,i)=>`<button class="sw${s.on?' on':''}" data-i="${i}" title="hue ${Math.round(s.hue)}°" style="background:${TR.hex(s.rgb)}"></button>`).join('')||'<span class="hint">no colours found</span>';
  $('tr_sw').querySelectorAll('[data-i]').forEach(b=>b.onclick=()=>{const s=TR.swatches()[+b.dataset.i];s.on=!s.on;buildFromImage(IMG.img,IMG.size);render();});
}
