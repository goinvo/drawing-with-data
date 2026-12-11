/* ---------- lines mode ---------- */
function makeLinePanel(level,o){
  const D=Math.max(MW,MH),Dg=Math.hypot(MW,MH)/2;
  let d='',count=0;
  const wob=(x,y,sc)=>o.jitter?[x+(vnoise(x,y,sc,o.seed,31)-.5)*o.jitter*sc,y+(vnoise(x,y,sc,o.seed,37)-.5)*o.jitter*sc]:[x,y];
  const dropped=(x,y,sc)=>o.drop>0&&vnoise(x,y,sc,o.seed,13)<o.drop;
  const add=r=>{d+=r.d;count+=r.count;};
  if(o.loutline) for(const c of contourLines(FIELD.C,.5)){ // silhouette
    let P=c.pts;for(let s=0;s<2;s++)P=chaikin(P,c.closed);P=thin(P,FIELD.gs*.5);
    if(P.length>2) add(strokeRuns(P,P.map(()=>Math.max(.5,o.lweight*D/300)),P.map(()=>true),c.closed,false));}

  if(o.pattern==='contours'&&!(o.lwrap&&FIELD.S)){
    const n=Math.max(2,Math.round(level*o.ldens)),base=o.lweight*D/(5*n+70),gap=D/(n*1.5);
    for(let k=0;k<n;k++){
      const iso=(k+1)/(n+1),h=base*((1-o.lmod)+o.lmod*(.25+1.5*iso));
      for(const c of contourLines(FIELD.F,iso,FIELD.V,.06)){
        let P=c.pts;for(let s=0;s<o.lsmooth;s++)P=chaikin(P,c.closed);
        P=thin(P,FIELD.gs*.5);if(P.length<3) continue;
        P=P.map(p=>wob(p[0],p[1],gap));
        const on=P.map(p=>!dropped(p[0],p[1],gap*1.6));
        add(strokeRuns(P,P.map(()=>h),on,c.closed,false));
      }
    }
    return {count,unit:'paths',body:linesBody(d,o),vb:`0 0 ${MW} ${MH}`};
  }

  if(o.lwrap&&FIELD.S&&o.pattern==='contours'){
    // "planet" contours: isolines of smooth 3d terrain noise evaluated on the visible surface
    const {FW,FH}=FIELD,S=FIELD.S,n=Math.max(2,Math.round(level*o.ldens)),sc=o.lterr*1.5,SF=new Float32Array(FW*FH);
    let lo=1e9,hi=-1e9;
    for(let k=0;k<FW*FH;k++){if(!S.V[k])continue;let v=0,a=1,tot=0,f=sc;
      for(let q=0;q<o.loct;q++){v+=a*vnoise3(S.X[k]*f+q*17.3,S.Y[k]*f,S.Z[k]*f,o.seed+q);tot+=a;a*=.5;f*=2;}
      v/=tot;SF[k]=v;if(v<lo)lo=v;if(v>hi)hi=v;}
    const h0=Math.max(.45,o.lweight*D/380),minLen=D/60;
    for(let k=0;k<n;k++){const iso=lo+(hi-lo)*(k+1)/(n+1);
      for(const c of contourLines(SF,iso,S.V,(hi-lo)*.2,S.D,.08)){
        let P=c.pts;for(let q=0;q<o.lsmooth;q++)P=chaikin(P,c.closed);P=thin(P,FIELD.gs*.5);
        if(P.length<3||pathLen(P,c.closed)<minLen)continue;
        P=P.map(p=>wob(p[0],p[1],D/n));
        const T=P.map(p=>fieldAt(p[0],p[1]));
        add(strokeRuns(P,T.map(t=>h0*((1-o.lmod)+o.lmod*t*2)),P.map(p=>!dropped(p[0],p[1],D/n*1.6)),c.closed,false));
      }}
    return {count,unit:'paths',body:linesBody(d,o),vb:`0 0 ${MW} ${MH}`};
  }
  if(o.lwrap&&FIELD.S&&['lines','rings','spiral','signal'].includes(o.pattern)){
    // each pattern is a scalar field on the visible surface; its integer isolines are the lines
    const {FW,FH}=FIELD,S=FIELD.S,n=Math.max(4,Math.round(level*o.ldens)),ext=Math.max(...MODEL.hi.map((h,k)=>h-MODEL.lo[k]));
    const sp3=ext/n,a=o.langle*Math.PI/180,dx=Math.sin(a),dy=Math.cos(a),cx3=(o.lcx-.5)*ext,cy3=(.5-o.lcy)*ext,cyc=Math.max(1,Math.round(o.lfreq*4));
    // rings: circles of latitude around a pole axis; the centre sliders (and pole 2) steer each pole
    const ring=(cxs,cys)=>{const px=(cxs-.5)*3,py=(.5-cys)*3,pl=Math.hypot(px,py,1);
      return (x,y,z)=>Math.acos(clamp01(((x*px+y*py+z)/(pl*(Math.hypot(x,y,z)||1))+1)/2)*2-1)/(Math.PI/n);};
    const fields=o.pattern==='lines'?[(x,y)=>(x*dx+y*dy)/sp3]
      :o.pattern==='rings'?[ring(o.lcx,o.lcy),...(o.lpole2?[ring(o.lcx2,o.lcy2)]:[])]
      :o.pattern==='spiral'?[(x,y,z)=>y/sp3+Math.atan2(z,x)/(2*Math.PI)]
      :[(x,y,z)=>(y+o.lamp*sp3*.35*Math.sin(Math.atan2(z,x)*cyc))/sp3];
    const h0=Math.max(.45,o.lweight*D/380),gap=D/n;
    const soften=(T,closed,r=3)=>T.map((_,i)=>{let a=0,c=0;for(let j=-r;j<=r;j++){let k=i+j;if(closed)k=(k+T.length)%T.length;else if(k<0||k>=T.length)continue;a+=T[k];c++;}return a/c;});
    for(const fn of fields){
    const SF=new Float32Array(FW*FH);let lo=1e9,hi=-1e9;
    for(let k=0;k<FW*FH;k++){if(!S.V[k])continue;const f=fn(S.X[k],S.Y[k],S.Z[k]);SF[k]=f;if(f<lo)lo=f;if(f>hi)hi=f;}
    for(let lv=Math.ceil(lo);lv<=hi;lv++)for(const c of contourLines(SF,lv,S.V,.45,S.D,.08)){
      let P=chaikin(c.pts,c.closed);P=thin(P,FIELD.gs*.5);if(P.length<3||pathLen(P,c.closed)<D/60)continue;
      P=P.map(p=>wob(p[0],p[1],gap*2));
      const T=soften(P.map(p=>fieldAt(p[0],p[1])),c.closed);
      add(strokeRuns(P,T.map(t=>h0*((1-o.lmod)+o.lmod*t*2)),T.map((t,i)=>(o.lmod===0||t>o.lcut)&&!dropped(P[i][0],P[i][1],gap*2.5)),c.closed,o.lmod>0));
    }}
    return {count,unit:'strokes',body:linesBody(d,o),vb:`0 0 ${MW} ${MH}`};
  }

  if(o.pattern==='echo'){ // the outline, an inner border at a set wall depth, and measurement ticks between them
    const h=Math.max(.5,o.lweight*D/300),sp=D/(level*o.ldens),wall=o.lwall,maxLen=wall*DTMAX*3+12;
    const dAt=(x,y)=>{const i=Math.floor(x),j=Math.floor(y);return i<0||j<0||i>=MW||j>=MH?0:DT[j*MW+i]/DTMAX;};
    const inMask=(x,y)=>{const i=Math.floor(x),j=Math.floor(y);return i>=0&&j>=0&&i<MW&&j<MH&&MASK[j*MW+i]===1;};
    const border=loops=>{for(let P of loops){for(let s=0;s<o.lsmooth;s++)P=chaikin(P,true);P=thin(P,FIELD.gs*.5);
      if(P.length>2) add(strokeRuns(P,P.map(()=>h*1.3),P.map(()=>true),true,false));}};
    border(maskLoops(1)); border(echoInner(wall));
    for(const loop of maskLoops(1)){let carry=sp/2;
      for(let i=0;i<loop.length;i++){const a=loop[i],b=loop[(i+1)%loop.length],dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy);if(!len)continue;
        let t=carry;
        for(;t<len;t+=sp){const px=a[0]+dx*t/len,py=a[1]+dy*t/len;let nx=-dy/len,ny=dx/len;
          if(!inMask(px+nx*3,py+ny*3)){nx=-nx;ny=-ny;if(!inMask(px+nx*3,py+ny*3))continue;}
          let end=null,prev=0;
          for(let s2=1.5;s2<=maxLen;s2+=1.5){const qx=px+nx*s2,qy=py+ny*s2;if(!inMask(qx,qy))break;
            const dv=dAt(qx,qy);if(s2>6&&dv<prev-.003)break;end=[qx,qy];prev=dv;if(dv>=wall)break;}
          if(end&&Math.hypot(end[0]-px,end[1]-py)>=3&&!dropped(px,py,sp*2.5)) add(strokeRuns([[px,py],end],[h*.7,h*.7],[true,true],false,false));
        }
        carry=t-len;}}
    return {count,unit:'strokes',body:linesBody(d,o),vb:`0 0 ${MW} ${MH}`};
  }

  if(o.pattern==='relief'){ // lines lifted by tone, front to back, hidden behind a running horizon
    const sp=D/(level*o.ldens),step=sp*.25,a=o.langle*Math.PI/180,ux=Math.cos(a),uy=Math.sin(a),vx=-uy,vy=ux,cx=MW/2,cy=MH/2;
    const hc=Math.max(.35,sp*o.lweight*.16),nb=Math.ceil(2*Dg/step)+2,hor=new Float32Array(nb).fill(1e9),offs=[];
    for(let off=-Dg+sp/2;off<Dg;off+=sp)offs.push(off);
    for(let k=offs.length-1;k>=0;k--){
      const off=offs[k],P=[],H=[],on=[];let b=0;
      for(let tt=-Dg;tt<=Dg;tt+=step,b++){
        const x=cx+vx*off+ux*tt,y=cy+vy*off+uy*tt,t=fieldAt(x,y),op=off-o.lamp*sp*2*t;
        const vis=op<hor[b]-.01;if(op<hor[b])hor[b]=op;
        P.push([cx+vx*op+ux*tt,cy+vy*op+uy*tt]);H.push(hc);on.push(vis&&t>o.lcut&&!dropped(x,y,sp*2.5));
      }
      add(strokeRuns(P,H,on,false,false));
    }
    return {count,unit:'strokes',body:linesBody(d,o),vb:`0 0 ${MW} ${MH}`};
  }

  if(o.pattern==='bars'){ // line halftone: each line is cut into cells whose width snaps to a few steps
    const sp=D/(level*o.ldens),cell=sp*o.lcell,a=o.langle*Math.PI/180,ux=Math.cos(a),uy=Math.sin(a),vx=-uy,vy=ux,cx=MW/2,cy=MH/2;
    const hmax=sp/2*o.lweight,hmin=Math.max(.2,hmax*.06),pt=(al,ac)=>[cx+ux*al+vx*ac,cy+uy*al+vy*ac];
    for(let off=-Dg+sp/2;off<Dg;off+=sp){
      let run=[];
      // one stepped outline per unbroken run, so neighbouring cells never leave hairline seams
      const flush=()=>{if(run.length){const P=[];
        for(const c of run)P.push(pt(c.t0,c.a),pt(c.t1,c.a));
        for(let i=run.length-1;i>=0;i--){const c=run[i];P.push(pt(c.t1,c.b),pt(c.t0,c.b));}
        d+=polyD(orient(P,true));count++;}run=[];};
      for(let t0=-Dg;t0<Dg;t0+=cell){
        const t1=t0+cell;let t=0;
        for(const f of [1/6,.5,5/6]){const al=t0+cell*f;t+=fieldAt(cx+ux*al+vx*off,cy+uy*al+vy*off)/3;}
        const mx=cx+ux*(t0+cell/2)+vx*off,my=cy+uy*(t0+cell/2)+vy*off;
        if(t<=o.lcut||dropped(mx,my,cell*2)){flush();continue;}
        const q=Math.min(1,Math.ceil(clamp01((t-o.lcut)/(1-o.lcut))*o.lsteps)/o.lsteps);
        const h=Math.max(hmin,hmax*((1-o.lmod)+o.lmod*q));
        const lo=o.lanchor?off-hmax:off-h;
        run.push({t0,t1,a:lo,b:lo+2*h});
      }
      flush();
    }
    return {count,unit:'bars',body:linesBody(d,o),vb:`0 0 ${MW} ${MH}`};
  }

  const sp=D/(level*o.ldens),step=o.pattern==='signal'?sp*.14:sp*.5;
  const width=t=>sp/2*o.lweight*((1-o.lmod)+o.lmod*t);
  const sample=(P,H,on,x,y,extra)=>{const t=fieldAt(x,y);const [wx,wy]=wob(x,y,sp*2);
    P.push(extra?extra(wx,wy,t):[wx,wy]);H.push(width(t));on.push(t>o.lcut&&t>0&&!dropped(x,y,sp*2.5));};

  if(o.pattern==='rings'||o.pattern==='spiral'){
    const cx=o.lcx*MW,cy=o.lcy*MH,R=Math.max(Math.hypot(cx,cy),Math.hypot(MW-cx,cy),Math.hypot(cx,MH-cy),Math.hypot(MW-cx,MH-cy));
    if(o.pattern==='rings'){
      for(let r=sp*.5;r<R;r+=sp){const m=Math.max(12,Math.ceil(2*Math.PI*r/step)),P=[],H=[],on=[];
        for(let j=0;j<m;j++){const a=j/m*Math.PI*2;sample(P,H,on,cx+r*Math.cos(a),cy+r*Math.sin(a));}
        add(strokeRuns(P,H,on,true,true));}
    } else {
      const P=[],H=[],on=[];
      for(let th=0;;){const r=sp*th/(2*Math.PI)+sp*.2;if(r>R)break;
        sample(P,H,on,cx+r*Math.cos(th),cy+r*Math.sin(th));th+=Math.min(.4,step/r);}
      add(strokeRuns(P,H,on,false,true));
    }
  } else {
    const a=o.langle*Math.PI/180,ux=Math.cos(a),uy=Math.sin(a),vx=-uy,vy=ux,cx=MW/2,cy=MH/2;
    const hc=Math.max(.35,sp*o.lweight*.16);
    let k=0;
    for(let off=-Dg+sp/2;off<Dg;off+=sp,k++){
      const P=[],H=[],on=[],ph=rnd(o.seed,k,0,21)*Math.PI*2;
      for(let tt=-Dg;tt<=Dg;tt+=step){
        const x=cx+vx*off+ux*tt,y=cy+vy*off+uy*tt;
        if(o.pattern==='signal'){
          sample(P,H,on,x,y,(wx,wy,t)=>{
            const w=Math.sin(tt/sp*o.lfreq*2.2+ph)*.62+Math.sin(tt/sp*o.lfreq*5.1+ph*2.3)*.38;
            const amp=o.lamp*sp*.5*((1-o.lmod)+o.lmod*t)*w;
            return [wx+vx*amp,wy+vy*amp];});
          H[H.length-1]=hc;
        } else sample(P,H,on,x,y);
      }
      add(strokeRuns(P,H,on,false,o.pattern!=='signal'));
    }
  }
  return {count,unit:'strokes',body:linesBody(d,o),vb:`0 0 ${MW} ${MH}`};
}
// the inner border for echo: where the distance from the edge reaches the wall depth (cached per mask)
const ECHO={mask:null,cache:new Map()};
function echoInner(wall){
  if(ECHO.mask!==MASK){ECHO.mask=MASK;ECHO.cache.clear();}
  const key=+wall.toFixed(3);if(ECHO.cache.has(key))return ECHO.cache.get(key);
  const P=2,W=MW+2*P,H=MH+2*P,F=new Float32Array(W*H);
  for(let y=0;y<MH;y++)for(let x=0;x<MW;x++)F[(y+P)*W+x+P]=DT[y*MW+x]/DTMAX;
  const loops=traceLoops(boxBlur2(F,W,H,1),W,H,wall).map(l=>l.map(([x,y])=>[x-P+.5,y-P+.5])).filter(l=>l.length>8);
  ECHO.cache.set(key,loops);return loops;
}
const linesBody=(d,o)=>(o.invert?`<rect width="${MW}" height="${MH}" fill="${o.bg}"/>`:'')+(d?`<path d="${d}" fill="${o.fg}"/>`:'');

registerMode({id:'lines',label:'lines',start:'contours',
  prepare:o=>{FIELD=buildField(o);},
  levels:o=>o.pattern==='contours'?[16,12,9,7,5,3]:[60,44,32,23,16,11],
  step:{caption:()=>$('pattern').value==='contours'?'fewer contour levels →':'fewer, wider-spaced lines →',
    value:l=>$('pattern').value==='contours'?`${l} levels`:`${l} lines`},
  panel:(level,o)=>makeLinePanel(level,o),
  fileTag:o=>o.pattern});

registerPresets('lines',[
  ['contours',{tone:'dist',lweight:.4}], // distance field: isolines spread across the shape, not piled at the rim
  ['fine topo',{ldens:1.6,lweight:.3,lmod:.3}],
  ['rings',{pattern:'rings'}],
  ['spiral',{pattern:'spiral'}],
  ['engraving',{pattern:'lines',langle:45,lmod:1}],
  ['halftone',{pattern:'bars'}],
  ['signal',{pattern:'signal'}],
  ['echo',{pattern:'echo',loutline:true}],
],p=>{resetOwn('lines');for(const [k,v] of Object.entries(p))setControl(k,v);});
