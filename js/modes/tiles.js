/* ---------- tiles mode ---------- */
function geoTiles(c,o,thr){
  const {x,y,w,h}=c;
  const q=[cov(x,y,x+w/2,y+h/2),cov(x+w/2,y,x+w,y+h/2),
           cov(x+w/2,y+h/2,x+w,y+h),cov(x,y+h/2,x+w/2,y+h)];
  const on=q.map(v=>v>=thr), n=on.filter(Boolean).length;
  if(n===0) return [];
  const g=o.gutter*Math.min(w,h)/2;
  const X=x+g,Y=y+g,W=w-2*g,H=h-2*g,hw=W/2,hh=H/2;
  const polys=[];
  const quad=i=>rect(i===1||i===2?X+hw:X, i>=2?Y+hh:Y, hw,hh);
  const cor=[[X,Y],[X+W,Y],[X+W,Y+H],[X,Y+H]];
  const mid=[[X+hw,Y],[X+W,Y+hh],[X+hw,Y+H],[X,Y+hh]];
  const triAt=i=>[cor[i],mid[i],mid[(i+3)%4]];
  if(n===4) polys.push(rect(X,Y,W,H));
  else if(n===1){const i=on.indexOf(true);polys.push(o.tri?triAt(i):quad(i));}
  else if(n===2){
    const i=on.indexOf(true),j=on.lastIndexOf(true);
    if(j-i===2){ if(o.diag){polys.push(o.tri?triAt(i):quad(i));polys.push(o.tri?triAt(j):quad(j));}
                 else polys.push(rect(X,Y,W,H)); }
    else if(i===0&&j===1) polys.push(rect(X,Y,W,hh));
    else if(i===1&&j===2) polys.push(rect(X+hw,Y,hw,H));
    else if(i===2&&j===3) polys.push(rect(X,Y+hh,W,hh));
    else polys.push(rect(X,Y,hw,H));
  } else {
    const m=on.indexOf(false);
    if(o.tri) polys.push([mid[m],cor[(m+1)%4],cor[(m+2)%4],cor[(m+3)%4],mid[(m+3)%4]]);
    else{
      const ring=[cor[0],mid[0],cor[1],mid[1],cor[2],mid[2],cor[3],mid[3]],p=[];
      for(let k=1;k<=7;k++)p.push(ring[(2*m+k)%8]);
      p.push([X+hw,Y+hh]);polys.push(p);
    }
  }
  return polys;
}
function cellOutput(c,o){
  const {x,y,w,h}=c;
  const r0=rnd(o.seed,x,y,1),r1=rnd(o.seed,x,y,2),r2=rnd(o.seed,x,y,3),r3=rnd(o.seed,x,y,4);
  if(o.drop>0&&r3<o.drop) return null;
  const jx=o.jitter?(r1-.5)*o.jitter*w:0, jy=o.jitter?(r2-.5)*o.jitter*h:0;
  const glyphMode=o.symbols!=='geometric';
  const g0=o.gutter*Math.min(w,h)/2, half=Math.min(w,h)/2-g0;
  const ground=()=>{ // faint "empty" symbol so the figure reads against a field of data
    if(!glyphMode||!(o.ground>0)||half<=.2) return null;
    const cx=x+w/2,cy=y+h/2; if(cx<0||cx>MW||cy<0||cy>MH) return null;
    const R=RAMPS[o.symbols];
    return {els:[glyph(R.ground||R[0],cx+jx,cy+jy,half,o,o.fg,o.ground)],n:1};
  };
  if(o.desp>0 && cov(x-w,y-h,x+2*w,y+2*h)<o.desp) return ground();
  const cAll=cov(x,y,x+w,y+h);
  if(cAll<o.thr*0.55) return ground();

  if(glyphMode){
    let t=toneOf(c,o);
    t=Math.pow(clamp01(t),o.gamma);
    if(o.noise) t+=(r0-.5)*2*o.noise;
    const ramp=RAMPS[o.symbols], idx=rampIndex(ramp,clamp01(t),o.levels);
    if(idx<0||half<=0.2) return ground();
    return {els:[glyph(ramp[idx],x+w/2+jx,y+h/2+jy,half,o,o.fg)],n:1};
  }
  const thr=Math.max(.03,Math.min(.97,o.thr+(r0-.5)*2*o.noise));
  const polys=geoTiles(c,o,thr);
  if(!polys.length) return null;
  const cx=x+w/2, cy=y+h/2;
  let s=1; if(o.sizecov>0) s=1-o.sizecov*(1-Math.sqrt(Math.max(.04,cAll)));
  const rr=o.round*(Math.min(w,h)/2-g0)*s;
  const hatch=o.useHatch&&cAll<(1-o.hatchT)&&cAll>o.hatchT*.25;
  const ds=polys.map(p=>{
    let pp=p; if(s!==1) pp=scaleAbout(pp,cx,cy,s);
    if(jx||jy) pp=shift(pp,jx,jy);
    return roundPoly(pp,rr);
  });
  return {paths:ds,hatch,n:ds.length};
}
/* Union of non-overlapping tile polygons that sit on a half-cell lattice: split every straight edge at the
   lattice lines, cancel edges that two tiles share (they run in opposite directions), then walk what is
   left into loops and drop the points in the middle of straight runs. Diagonal edges are kept as they are. */
function mergeTileD(d,sx,sy){
  const K=(x,y)=>x.toFixed(1)+','+y.toFixed(1),edges=new Map(),pts=new Map();
  const add=(a,b)=>{const ka=K(...a),kb=K(...b);if(ka===kb)return;pts.set(ka,a);pts.set(kb,b);
    const rv=kb+'>'+ka;if(edges.has(rv))edges.delete(rv);else edges.set(ka+'>'+kb,[ka,kb]);};
  for(const sub of d.split('M').filter(Boolean)){
    const nums=sub.replace(/Z/g,'').split(/[L ]/).filter(Boolean).map(Number);let p=[];
    for(let i=0;i+1<nums.length;i+=2){const q=[nums[i],nums[i+1]],l=p[p.length-1];if(!l||Math.abs(l[0]-q[0])>.005||Math.abs(l[1]-q[1])>.005)p.push(q);}
    if(p.length>1&&Math.abs(p[0][0]-p.at(-1)[0])<.005&&Math.abs(p[0][1]-p.at(-1)[1])<.005)p.pop();
    if(p.length<3)continue;p=orient(p,true);
    for(let i=0;i<p.length;i++){const a=p[i],b=p[(i+1)%p.length],cut=[a];
      if(Math.abs(a[1]-b[1])<.005){const s=Math.sign(b[0]-a[0]);for(let k=Math.ceil(Math.min(a[0],b[0])/sx+1e-6);k*sx<Math.max(a[0],b[0])-1e-6;k++)cut.push([k*sx,a[1]]);if(s<0)cut.splice(1,cut.length,...cut.slice(1).reverse());}
      else if(Math.abs(a[0]-b[0])<.005){const s=Math.sign(b[1]-a[1]);for(let k=Math.ceil(Math.min(a[1],b[1])/sy+1e-6);k*sy<Math.max(a[1],b[1])-1e-6;k++)cut.push([a[0],k*sy]);if(s<0)cut.splice(1,cut.length,...cut.slice(1).reverse());}
      cut.push(b);for(let j=0;j+1<cut.length;j++)add(cut[j],cut[j+1]);}
  }
  const from=new Map();for(const [k,[a,b]] of edges){if(!from.has(a))from.set(a,[]);from.get(a).push(b);}
  let out='';
  for(const [k0,list] of from)while(list.length){
    const loop=[k0];let cur=list.pop();
    while(cur!==k0){loop.push(cur);const l=from.get(cur);if(!l||!l.length)break;cur=l.pop();}
    const P=loop.map(k=>pts.get(k)),Q=P.filter((p,i)=>{const a=P[(i-1+P.length)%P.length],b=P[(i+1)%P.length];
      return Math.abs((p[0]-a[0])*(b[1]-p[1])-(p[1]-a[1])*(b[0]-p[0]))>1e-3;});
    if(Q.length>2)out+=polyD(Q);
  }
  return out;
}
function uniformCells(nx,stag){
  const cw=MW/nx, ny=Math.max(1,Math.round(MH/cw)), ch=MH/ny, out=[];
  for(let j=0;j<ny;j++){ const off=(j%2)?stag*cw:0;
    for(let i=-1;i<=nx;i++) out.push({x:i*cw+off,y:j*ch,w:cw,h:ch}); }
  return out;
}
function adaptiveCells(depth){
  const root=4,cw=MW/root,ny=Math.max(1,Math.round(MH/cw)),ch=MH/ny,out=[];
  const rec=(x,y,w,h,d)=>{const c=cov(x,y,x+w,y+h);
    if(d<depth&&c>.02&&c<.98){const hw=w/2,hh=h/2;
      rec(x,y,hw,hh,d+1);rec(x+hw,y,hw,hh,d+1);rec(x,y+hh,hw,hh,d+1);rec(x+hw,y+hh,hw,hh,d+1);}
    else out.push({x,y,w,h});};
  for(let j=0;j<ny;j++)for(let i=0;i<root;i++)rec(i*cw,j*ch,cw,ch,0);
  return out;
}
function makeTilePanel(level,o){
  const uid='hx'+(UID++);
  const cells=MODE==='uniform'
    ? uniformCells(Math.max(3,Math.round(level*o.detail)),o.stagger)
    : adaptiveCells(level);
  let solid='',hatch='',els='',count=0;
  for(const c of cells){
    const r=cellOutput(c,o); if(!r) continue;
    count+=r.n;
    if(r.els) els+=r.els.join('');
    else for(const d of r.paths){ if(r.hatch) hatch+=d; else solid+=d; }
  }
  // gutter 0: touching tiles become one shape, so there are no hairlines between them in Figma or Illustrator
  if(o.tmerge&&solid&&o.gutter===0&&MODE==='uniform'&&!o.stagger&&!o.jitter&&!(o.round>0)) solid=mergeTileD(solid,cells[0].w/2,cells[0].h/2);
  const defs=hatch?`<defs><clipPath id="${uid}"><path d="${hatch}"/></clipPath></defs>`:'';
  const body=defs+(o.invert?`<rect width="${MW}" height="${MH}" fill="${o.bg}"/>`:'')
    +(solid?`<path d="${solid}" fill="${o.fg}"/>`:'')
    +(hatch?`<g clip-path="url(#${uid})">${stripes(o.fg)}</g>`:'')+els;
  return {count,unit:'marks',body,vb:`0 0 ${MW} ${MH}`};
}

registerMode({id:'tiles',label:'tiles',
  levels:()=>MODE==='uniform'?[26,19,14,10,7,5]:[5,4,3,2,1,0],
  step:{caption:()=>MODE==='uniform'?'coarser grid →':'fewer subdivisions →',
    value:l=>MODE==='uniform'?`${l} across`:`depth ${l}`},
  panel:(level,o)=>makeTilePanel(level,o),
  fileTag:o=>o.symbols});

// Presets reset the tile settings (grid, symbols, tile, threshold) and leave the shared tone, random and colours alone.
registerPresets('tiles',[
  ['rings',{}],
  ['binary',{symbols:'binary'}],
  ['digits',{symbols:'digits'}],
  ['ascii',{symbols:'ascii'}],
  ['dots',{symbols:'dots'}],
  ['crosses',{symbols:'ticks'}],
  ['pixels',{symbols:'geometric',round:0,gutter:0,useHatch:false}],
  ['adaptive',{grid:'adaptive',symbols:'squares'}],
],p=>{resetOwn('tiles');for(const [k,v] of Object.entries(p))if(k==='grid')MODE=v;else setControl(k,v);});
