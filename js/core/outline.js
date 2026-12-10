/* ---------- outline: the source's silhouette as closed loops, in mask pixels ----------
   Modes that work from the shape's outline (anchors, frames) trace it here once per mask.
   blur (px) softens the mask first: 1 just smooths the pixel steps, larger values round corners. */
const OUTLINE={mask:null,cache:new Map()};
function maskLoops(blur=1){
  if(OUTLINE.mask!==MASK){OUTLINE.mask=MASK;OUTLINE.cache.clear();}
  const key=+blur.toFixed(2); if(OUTLINE.cache.has(key)) return OUTLINE.cache.get(key);
  const r=Math.max(0,Math.round(blur)),P=r*3+2,W=MW+2*P,H=MH+2*P;
  let F=new Float32Array(W*H);
  for(let y=0;y<MH;y++)for(let x=0;x<MW;x++)F[(y+P)*W+x+P]=MASK[y*MW+x];
  for(let k=0;k<3&&r>0;k++)F=boxBlur2(F,W,H,r);
  const min=MW*MH*.0015;
  const loops=traceLoops(F,W,H,.5).map(l=>l.map(([x,y])=>[x-P+.5,y-P+.5])).filter(l=>Math.abs(sArea(l))>min);
  OUTLINE.cache.set(key,loops);
  return loops;
}
// drop points that sit within eps px of the line through their neighbours (Ramer–Douglas–Peucker, closed loop)
function rdpLoop(loop,eps){
  if(loop.length<4) return loop;
  const rdp=(P)=>{if(P.length<3)return P;const a=P[0],b=P.at(-1),dx=b[0]-a[0],dy=b[1]-a[1],L=Math.hypot(dx,dy)||1;let dm=0,k=0;
    for(let i=1;i<P.length-1;i++){const d=Math.abs(dy*P[i][0]-dx*P[i][1]+b[0]*a[1]-b[1]*a[0])/L;if(d>dm){dm=d;k=i;}}
    return dm<=eps?[a,b]:rdp(P.slice(0,k+1)).slice(0,-1).concat(rdp(P.slice(k)));};
  let far=0,fd=0;for(let i=0;i<loop.length;i++){const d=Math.hypot(loop[i][0]-loop[0][0],loop[i][1]-loop[0][1]);if(d>fd){fd=d;far=i;}}
  return rdp(loop.slice(0,far+1)).slice(0,-1).concat(rdp(loop.slice(far).concat([loop[0]])).slice(0,-1));
}
const loopsD=loops=>loops.filter(l=>l.length>2).map(l=>'M'+l.map(p=>f1(p[0])+' '+f1(p[1])).join('L')+'Z').join('');
function boxBlur2(src,W,H,r){ // separable box blur, edges clamped
  const t=new Float32Array(W*H),o=new Float32Array(W*H),n=2*r+1;
  for(let y=0;y<H;y++){let a=0;for(let x=-r;x<=r;x++)a+=src[y*W+Math.min(W-1,Math.max(0,x))];
    for(let x=0;x<W;x++){t[y*W+x]=a/n;a+=src[y*W+Math.min(W-1,x+r+1)]-src[y*W+Math.max(0,x-r)];}}
  for(let x=0;x<W;x++){let a=0;for(let y=-r;y<=r;y++)a+=t[Math.min(H-1,Math.max(0,y))*W+x];
    for(let y=0;y<H;y++){o[y*W+x]=a/n;a+=t[Math.min(H-1,y+r+1)*W+x]-t[Math.max(0,y-r)*W+x];}}
  return o;
}
// Marching squares on a full grid, segments linked into closed loops (the field must be zero at its border).
function traceLoops(f,W,H,t){
  const segs=[],at=(x,y)=>f[y*W+x],lerp=(a,b)=>(t-a)/(b-a);
  for(let y=0;y<H-1;y++)for(let x=0;x<W-1;x++){
    const a=at(x,y),b=at(x+1,y),c=at(x+1,y+1),d=at(x,y+1);
    const idx=(a>=t?8:0)|(b>=t?4:0)|(c>=t?2:0)|(d>=t?1:0);
    if(idx===0||idx===15) continue;
    const T=['h',x,y,x+lerp(a,b),y],R=['v',x+1,y,x+1,y+lerp(b,c)],B=['h',x,y+1,x+lerp(d,c),y+1],L=['v',x,y,x,y+lerp(a,d)];
    const ctr=(a+b+c+d)/4>=t;
    const tb={1:[[L,B]],2:[[B,R]],3:[[L,R]],4:[[R,T]],5:ctr?[[L,T],[R,B]]:[[L,B],[R,T]],6:[[B,T]],7:[[L,T]],
      8:[[T,L]],9:[[T,B]],10:ctr?[[T,R],[B,L]]:[[T,L],[B,R]],11:[[T,R]],12:[[R,L]],13:[[R,B]],14:[[B,L]]};
    for(const s of tb[idx]) segs.push(s);
  }
  const key=p=>p[0]+p[1]+','+p[2],next=new Map();
  for(const s of segs) next.set(key(s[0]),s);
  const used=new Set(),loops=[];
  for(const s of segs){
    if(used.has(key(s[0]))) continue;
    const loop=[];let cur=s;
    while(cur&&!used.has(key(cur[0]))){used.add(key(cur[0]));loop.push([cur[0][3],cur[0][4]]);cur=next.get(key(cur[1]));}
    if(loop.length>3) loops.push(loop);
  }
  return loops;
}
