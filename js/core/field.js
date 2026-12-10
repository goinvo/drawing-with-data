/* ---------- randomness ---------- */
function rnd(seed,x,y,k){
  let h=(seed*2654435761)^(Math.round(x)*374761393)^(Math.round(y)*668265263)^(k*2246822519);
  h=Math.imul(h^(h>>>13),1274126177);
  return ((h^(h>>>16))>>>0)/4294967296;
}
function vnoise(x,y,sc,seed,k){ // smooth value noise in [0,1]
  const X=x/sc,Y=y/sc,i=Math.floor(X),j=Math.floor(Y),u=X-i,v=Y-j,s=t=>t*t*(3-2*t);
  const a=rnd(seed,i,j,k),b=rnd(seed,i+1,j,k),c=rnd(seed,i,j+1,k),d=rnd(seed,i+1,j+1,k),su=s(u),sv=s(v);
  return a+(b-a)*su+(c-a)*sv+(a-b-c+d)*su*sv;
}

function vnoise3(x,y,z,seed){ // smooth 3d value noise in [0,1]
  const i=Math.floor(x),j=Math.floor(y),k=Math.floor(z),s=t=>t*t*(3-2*t),u=s(x-i),v=s(y-j),w=s(z-k);
  const h=(a,b,c)=>rnd(seed,a,b,c*7919+101),l=(a,b,t)=>a+(b-a)*t;
  return l(l(l(h(i,j,k),h(i+1,j,k),u),l(h(i,j+1,k),h(i+1,j+1,k),u),v),
           l(l(h(i,j,k+1),h(i+1,j,k+1),u),l(h(i,j+1,k+1),h(i+1,j+1,k+1),u),v),w);
}

/* ---------- data series ---------- */
function randomWalk(seed,n=72){let v=50;const out=[];
  for(let i=0;i<n;i++){v+=(rnd(seed,i,3,17)-.5)*16+Math.sin(i/5)*3;v=Math.max(4,Math.min(96,v));out.push(Math.round(v));}
  return out.join(', ');}
function parseData(){
  const nums=($('data').value.match(/-?\d*\.?\d+(?:e-?\d+)?/gi)||[]).map(Number).filter(Number.isFinite);
  if(!nums.length){DATA=[];$('dataHint').textContent='no numbers found';return;}
  const lo=Math.min(...nums),hi=Math.max(...nums);
  DATA=nums.map(v=>hi>lo?(v-lo)/(hi-lo):1);
  $('dataHint').textContent=`${nums.length} values · min ${+lo.toFixed(3)} · max ${+hi.toFixed(3)}`;
}
function dataAt(cx,cy,o){
  const n=DATA.length; if(!n) return 0;
  if(o.dlayout==='wrap'){
    const cols=Math.max(1,Math.round(Math.sqrt(n*MW/MH))),rows=Math.ceil(n/cols);
    const c=Math.min(cols-1,Math.max(0,Math.floor(cx/MW*cols))),r=Math.min(rows-1,Math.max(0,Math.floor(cy/MH*rows)));
    return DATA[r*cols+c]??0;
  }
  let p;
  if(o.dlayout==='radial') p=Math.hypot(cx-MW/2,cy-MH/2)/(Math.hypot(MW,MH)/2);
  else {const a=o.angle*Math.PI/180,ux=Math.cos(a),uy=Math.sin(a);
    p=((cx-MW/2)*ux+(cy-MH/2)*uy)/(Math.abs(MW*ux)+Math.abs(MH*uy)||1)+.5;}
  p=clamp01(p)*(n-1);const i=Math.floor(p),f=p-i;
  return DATA[i]+((DATA[Math.min(n-1,i+1)])-DATA[i])*f;
}

function toneOf(c,o){
  const {x,y,w,h}=c, cx=x+w/2, cy=y+h/2;
  switch(o.tone){
    case 'cov': return cov(x,y,x+w,y+h);
    case 'lum': return lum(x,y,x+w,y+h);
    case 'depth': {const s=o.spread; return cov(cx-w*s,cy-h*s,cx+w*s,cy+h*s);}
    case 'dist': {const px=Math.max(0,Math.min(MW-1,Math.round(cx))),py=Math.max(0,Math.min(MH-1,Math.round(cy)));
      return DT[py*MW+px]/DTMAX;}
    case 'data': return dataAt(cx,cy,o);
    case 'ax': case 'ay': case 'az': case 'z3': case 'sh3': { // mean over covered pixels only
      if(!CH[o.tone]) return 0; const c=cov(x,y,x+w,y+h); return c>0?area(CH[o.tone],x,y,x+w,y+h,1)/c:0;}
    case 'linear': {
      const a=o.angle*Math.PI/180, ux=Math.cos(a), uy=Math.sin(a);
      const t=((cx-MW/2)*ux+(cy-MH/2)*uy)/(Math.abs(MW*ux)+Math.abs(MH*uy)||1);
      return clamp01(t+0.5);
    }
    default: {
      const d=Math.hypot(cx-MW/2,cy-MH/2)/(Math.hypot(MW,MH)/2);
      return clamp01(1-d/Math.max(.2,o.spread/2));
    }
  }
}

/* ---------- contours & rings ---------- */
function buildField(o){ // tone sampled once per render on a coarse grid, shared by every panel
  const is3=T3.includes(o.tone),model=!!CH.ax;
  const D=Math.max(MW,MH),gs=D/(model?240:180),FW=Math.ceil(MW/gs)+1,FH=Math.ceil(MH/gs)+1,F=new Float32Array(FW*FH),s=is3?gs*1.2:D/26;
  const C=new Float32Array(FW*FH),Vd=is3?new Uint8Array(FW*FH):null;
  let S=null; // visible-surface position (model space) + depth per grid node, for patterns that wrap the form
  if(model){const n=FW*FH,ss=gs*1.2;S={X:new Float32Array(n),Y:new Float32Array(n),Z:new Float32Array(n),D:new Float32Array(n),V:new Uint8Array(n)};
    const lo=MODEL.lo,hi=MODEL.hi;
    for(let j=0;j<FH;j++)for(let i=0;i<FW;i++){const k=j*FW+i,x=i*gs,y=j*gs,x0=x-ss/2,y0=y-ss/2,x1=x+ss/2,y1=y+ss/2,c=cov(x0,y0,x1,y1);
      if(c<.97)continue;S.V[k]=1;
      const g=ch=>area(CH[ch],x0,y0,x1,y1,1)/c;
      S.X[k]=lo[0]+g('ax')*(hi[0]-lo[0]);S.Y[k]=lo[1]+g('ay')*(hi[1]-lo[1]);S.Z[k]=lo[2]+g('az')*(hi[2]-lo[2]);S.D[k]=g('z3');}}
  const intrinsic=is3||['depth','cov','lum','dist'].includes(o.tone);
  for(let j=0;j<FH;j++)for(let i=0;i<FW;i++){
    const x=i*gs,y=j*gs;
    C[j*FW+i]=cov(x-gs/2,y-gs/2,x+gs/2,y+gs/2);
    if(Vd) Vd[j*FW+i]=cov(x-s/2,y-s/2,x+s/2,y+s/2)>.97?1:0;
    let t=toneOf({x:x-s/2,y:y-s/2,w:s,h:s},o);
    if(!intrinsic) t*=smoothstep(.3,.7,cov(x-s/4,y-s/4,x+s/4,y+s/4));
    t=Math.pow(clamp01(t),o.gamma);
    if(o.noise) t+=(vnoise(x,y,s*.8,o.seed,5)-.5)*2*o.noise;
    F[j*FW+i]=clamp01(t);
  }
  return {F,C,V:Vd,S,FW,FH,gs};
}
function fieldAt(x,y){
  const {F,FW,FH,gs}=FIELD,X=x/gs,Y=y/gs;
  if(X<0||Y<0||X>FW-1||Y>FH-1) return 0;
  const i=Math.min(FW-2,Math.floor(X)),j=Math.min(FH-2,Math.floor(Y)),u=X-i,v=Y-j,k=j*FW+i;
  return F[k]*(1-u)*(1-v)+F[k+1]*u*(1-v)+F[k+FW]*(1-u)*v+F[k+FW+1]*u*v;
}
// Marching squares, segments chained into polylines. V (optional) marks valid samples; `jump` skips cells
// that straddle a depth discontinuity, so 3d slices don't draw lines along occlusion edges.
function contourLines(F,iso,V,jump,F2,jump2){
  const {FW,FH,gs}=FIELD,pts=new Map(),adj=new Map(),segs=[];
  const key=(x,y,d)=>(y*FW+x)*2+d;
  const pt=(x,y,d)=>{const k=key(x,y,d);if(!pts.has(k)){const a=F[y*FW+x],b=d?F[(y+1)*FW+x]:F[y*FW+x+1],t=(iso-a)/(b-a||1e-9);
    pts.set(k,d?[x*gs,(y+t)*gs]:[(x+t)*gs,y*gs]);}return k;};
  // edges: 0 top, 1 right, 2 bottom, 3 left; corners tl=8 tr=4 br=2 bl=1
  const T={1:[[3,2]],2:[[2,1]],3:[[3,1]],4:[[0,1]],5:[[3,2],[0,1]],6:[[0,2]],7:[[3,0]],
           8:[[3,0]],9:[[0,2]],10:[[3,0],[2,1]],11:[[0,1]],12:[[3,1]],13:[[2,1]],14:[[3,2]]};
  for(let y=0;y<FH-1;y++)for(let x=0;x<FW-1;x++){
    const idx=(F[y*FW+x]>iso?8:0)|(F[y*FW+x+1]>iso?4:0)|(F[(y+1)*FW+x+1]>iso?2:0)|(F[(y+1)*FW+x]>iso?1:0);
    const pairs=T[idx]; if(!pairs) continue;
    if(V){const k=y*FW+x;if(!V[k]||!V[k+1]||!V[k+FW]||!V[k+FW+1])continue;
      const a=F[k],b=F[k+1],c=F[k+FW],d=F[k+FW+1];if(Math.max(a,b,c,d)-Math.min(a,b,c,d)>jump)continue;
      if(F2){const a=F2[k],b=F2[k+1],c=F2[k+FW],d=F2[k+FW+1];if(Math.max(a,b,c,d)-Math.min(a,b,c,d)>jump2)continue;}}
    const e=[()=>pt(x,y,0),()=>pt(x+1,y,1),()=>pt(x,y+1,0),()=>pt(x,y,1)];
    for(const [a,b] of pairs){
      const s=[e[a](),e[b]()],si=segs.length;segs.push(s);
      for(const k of s){if(!adj.has(k))adj.set(k,[]);adj.get(k).push(si);}
    }
  }
  const used=new Uint8Array(segs.length),out=[];
  const next=k=>(adj.get(k)||[]).find(si=>!used[si]);
  for(let s0=0;s0<segs.length;s0++){ if(used[s0]) continue; used[s0]=1;
    const chain=[segs[s0][0],segs[s0][1]];
    for(let dir=0;dir<2;dir++){
      let cur=dir?chain[0]:chain.at(-1),si;
      while((si=next(cur))!==undefined){used[si]=1;const s=segs[si],nk=s[0]===cur?s[1]:s[0];
        if(dir)chain.unshift(nk);else chain.push(nk);cur=nk;}
    }
    const closed=chain.length>3&&chain[0]===chain.at(-1);
    if(closed) chain.pop();
    out.push({pts:chain.map(k=>pts.get(k)),closed});
  }
  return out;
}
function chaikin(P,closed){
  const n=P.length;if(n<3) return P;const out=closed?[]:[P[0]];
  for(let i=0;i<(closed?n:n-1);i++){const a=P[i],b=P[(i+1)%n];
    out.push([a[0]*.75+b[0]*.25,a[1]*.75+b[1]*.25],[a[0]*.25+b[0]*.75,a[1]*.25+b[1]*.75]);}
  if(!closed) out.push(P[n-1]);
  return out;
}
function pathLen(P,closed){let L=0;for(let i=1;i<P.length;i++)L+=Math.hypot(P[i][0]-P[i-1][0],P[i][1]-P[i-1][1]);
  return closed?L+Math.hypot(P[0][0]-P.at(-1)[0],P[0][1]-P.at(-1)[1]):L;}
function thin(P,min){const out=[P[0]];for(let i=1;i<P.length;i++){const q=out.at(-1);if(Math.hypot(P[i][0]-q[0],P[i][1]-q[1])>=min)out.push(P[i]);}return out;}
// Split a sampled line into runs where it is "on", and outline each run.
function strokeRuns(P,H,on,closed,taper){
  const n=P.length;let d='',count=0;
  if(closed&&on.every(Boolean)) return {d:ribbon(P,H,true,false),count:1};
  const start=closed?Math.max(0,on.indexOf(false)):0;
  const mid=(a,b)=>[(a[0]+b[0])/2,(a[1]+b[1])/2];
  let run=[];
  const flush=()=>{
    if(run.length>=2){let pts=run.map(i=>P[i]),hs=run.map(i=>H[i]);
      if(taper){const a=run[0],b=run.at(-1),pa=closed?(a-1+n)%n:a-1,nb=closed?(b+1)%n:b+1;
        if(pa>=0&&pa<n){pts.unshift(mid(P[pa],P[a]));hs.unshift(0);}
        if(nb>=0&&nb<n){pts.push(mid(P[b],P[nb]));hs.push(0);}}
      d+=ribbon(pts,hs,false,!taper);count++;}
    run=[];
  };
  for(let k=0;k<n;k++){const i=(start+k)%n;if(on[i])run.push(i);else flush();}
  flush();
  return {d,count};
}
