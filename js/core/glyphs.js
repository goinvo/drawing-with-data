/* ---------- symbol ramps (light → dark) ---------- */
const RAMPS={
 binary:Object.assign([{c:'·'},{c:'0',w:.8},{c:'0',w:1.15},{c:'1',w:1.15},{c:'1',w:1.75}],{ground:{c:'0',w:.8}}),
 digits:Object.assign('0123456789'.split('').map(c=>({c})),{ground:{c:'0'},exact:true}),
 ascii:[{c:'·'},{c:':'},{c:'-'},{c:'='},{c:'+'},{c:'×'},{c:'#'},{c:'■'}],
 rings:[{t:'disc',r:.2},{t:'ring',r:.42,w:.7},{t:'ring',r:.64,w:.7},{t:'ring',r:.84,w:.95},{t:'ring',r:.88,w:1.7},{t:'disc',r:.62},{t:'disc',r:.88}],
 dots:[{t:'disc',r:.16},{t:'disc',r:.3},{t:'disc',r:.44},{t:'disc',r:.58},{t:'disc',r:.72},{t:'disc',r:.86},{t:'disc',r:1}],
 mixed:[{t:'disc',r:.18},{t:'ring',r:.5,w:.7},{t:'cross',r:.62,w:.9},{t:'ring',r:.86,w:1.4},{t:'diamond',r:.72},{t:'disc',r:.72},{t:'square',r:.94}],
 ticks:[{t:'disc',r:.14},{t:'cross',r:.4,w:.7},{t:'cross',r:.64,w:.9},{t:'cross',r:.88,w:1.15},{t:'cross',r:.95,w:1.9},{t:'disc',r:.6},{t:'disc',r:.9}],
 bars:[{t:'bar',r:.4,w:.5},{t:'bar',r:.68,w:.8},{t:'bar',r:.92,w:1.1},{t:'bar',r:1,w:1.7},{t:'bar',r:1,w:2.6},{t:'square',r:.92}],
 squares:[{t:'square',r:.3},{t:'square',r:.48},{t:'square',r:.64},{t:'square',r:.78},{t:'square',r:.9},{t:'square',r:1}]
};
function rampIndex(ramp,t,levels){
  if(ramp.exact) return t<=0?-1:Math.min(ramp.length-1,Math.floor(t*ramp.length));
  const lv=Math.ceil(clamp01(t)*levels); if(lv<=0) return -1;
  return levels<2?ramp.length-1:Math.round((lv-1)/(levels-1)*(ramp.length-1));
}

/* ---------- vector stroke font: strokes in a ±1 box, arcs in degrees ---------- */
const A=(cx,cy,r,a0,a1)=>({arc:[cx,cy,r,a0,a1]});
const FONT={
 '·':[[[0,0]]],
 ':':[[[0,-.42]],[[0,.42]]],
 '-':[[[-.5,0],[.5,0]]],
 '=':[[[-.5,-.27],[.5,-.27]],[[-.5,.27],[.5,.27]]],
 '+':[[[-.56,0],[.56,0]],[[0,-.56],[0,.56]]],
 '×':[[[-.42,-.42],[.42,.42]],[[-.42,.42],[.42,-.42]]],
 '#':[[[-.22,-.72],[-.22,.72]],[[.22,-.72],[.22,.72]],[[-.62,-.25],[.62,-.25]],[[-.62,.25],[.62,.25]]],
 '0':[[A(0,-.35,.5,180,360),A(0,.35,.5,0,180),'z']],
 '1':[[[.06,-.85],[.06,.85]],[[.06,-.85],[-.36,-.56]],[[-.4,.85],[.5,.85]]],
 '2':[[A(0,-.4,.46,195,390)],[[.398,-.17],[-.5,.85]],[[-.5,.85],[.52,.85]]],
 '3':[[A(0,-.44,.41,205,450)],[A(0,.4,.45,270,515)]],
 '4':[[[.26,.85],[.26,-.85]],[[.26,-.85],[-.56,.36]],[[-.56,.36],[.56,.36]]],
 '5':[[[.48,-.85],[-.4,-.85]],[[-.4,-.85],[-.42,.1]],[A(0,.38,.47,216,505)]],
 '6':[[A(0,.4,.45,0,360),'z'],[[.3,-.85],[-.41,.22]]],
 '7':[[[-.52,-.85],[.52,-.85]],[[.52,-.85],[-.12,.85]]],
 '8':[[A(0,-.46,.37,0,360),'z'],[A(0,.4,.45,0,360),'z']],
 '9':[[A(0,-.4,.45,0,360),'z'],[[-.3,.85],[.41,-.22]]]
};
function expand(stroke,nArc){
  const out=[];let closed=false;
  for(const it of stroke){
    if(it==='z'){closed=true;continue;}
    if(it.arc){const [cx,cy,r,a0,a1]=it.arc,k=Math.max(2,Math.ceil(Math.abs(a1-a0)/180*nArc));
      for(let j=0;j<=k;j++){const t=(a0+(a1-a0)*j/k)*Math.PI/180;out.push([cx+r*Math.cos(t),cy+r*Math.sin(t)]);}}
    else out.push(it);
  }
  const pts=out.filter((p,i)=>!i||Math.hypot(p[0]-out[i-1][0],p[1]-out[i-1][1])>1e-4);
  if(closed&&pts.length>2&&Math.hypot(pts[0][0]-pts.at(-1)[0],pts[0][1]-pts.at(-1)[1])<1e-4) pts.pop();
  return {pts,closed};
}

/* ---------- path helpers (all line work is emitted as filled outlines) ---------- */
const f1=n=>n.toFixed(1);
function polyD(p){let d='M'+f1(p[0][0])+' '+f1(p[0][1]);for(let i=1;i<p.length;i++)d+='L'+f1(p[i][0])+' '+f1(p[i][1]);return d+'Z';}
function sArea(p){let a=0;for(let i=0,n=p.length;i<n;i++){const q=p[i],r=p[(i+1)%n];a+=q[0]*r[1]-r[0]*q[1];}return a/2;}
const orient=(p,pos)=>(sArea(p)>0)===pos?p:p.slice().reverse();
function circlePts(cx,cy,r,n){const p=[];for(let i=0;i<n;i++){const t=i/n*Math.PI*2;p.push([cx+r*Math.cos(t),cy+r*Math.sin(t)]);}return p;}
function capPts(poly,p,q,h){const at=Math.atan2(p[1]-q[1],p[0]-q[0]),k=6;
  for(let j=1;j<k;j++){const t=at+Math.PI/2-Math.PI*j/k;poly.push([p[0]+Math.cos(t)*h,p[1]+Math.sin(t)*h]);}}
// Outline a polyline of (possibly varying) half-width H. Nonzero fill: solids wind one way, holes the other.
function ribbon(P,H,closed,round){
  const n=P.length,hw=i=>typeof H==='number'?H:H[i];
  if(n===1) return polyD(orient(circlePts(P[0][0],P[0][1],hw(0),16),true));
  const L=[],R=[];
  for(let i=0;i<n;i++){
    const a=closed?P[(i-1+n)%n]:P[Math.max(0,i-1)],b=closed?P[(i+1)%n]:P[Math.min(n-1,i+1)];
    let tx=b[0]-a[0],ty=b[1]-a[1];const l=Math.hypot(tx,ty)||1;tx/=l;ty/=l;
    const h=hw(i);L.push([P[i][0]-ty*h,P[i][1]+tx*h]);R.push([P[i][0]+ty*h,P[i][1]-tx*h]);
  }
  if(closed){const [o,inn]=Math.abs(sArea(L))>=Math.abs(sArea(R))?[L,R]:[R,L];
    return polyD(orient(o,true))+(Math.abs(sArea(inn))>0.5?polyD(orient(inn,false)):'');}
  const poly=L.slice();
  if(round) capPts(poly,P[n-1],P[n-2],hw(n-1));
  for(let i=n-1;i>=0;i--) poly.push(R[i]);
  if(round) capPts(poly,P[0],P[1],hw(0));
  return polyD(orient(poly,true));
}
function charD(spec,cx,cy,half,o){
  const S=Math.max(.3,half*o.gscale*(spec.r||1)),h=Math.max(.3,S*.1*o.stroke*(spec.w||1));
  if(spec.c==='■') return roundPoly(rect(cx-S*.74,cy-S*.74,S*1.48,S*1.48),o.round*S*.74);
  const nArc=Math.max(6,Math.min(18,Math.round(S/1.5)));let d='';
  for(const st of FONT[spec.c]){const e=expand(st,nArc);
    d+=ribbon(e.pts.map(p=>[cx+p[0]*S,cy+p[1]*S]),e.pts.length===1?h*1.35:h,e.closed,true);}
  return d;
}

/* ---------- shape glyphs ---------- */
function circleD(cx,cy,r){const f=n=>n.toFixed(2);
  return `M${f(cx-r)} ${f(cy)}A${f(r)} ${f(r)} 0 1 0 ${f(cx+r)} ${f(cy)}A${f(r)} ${f(r)} 0 1 0 ${f(cx-r)} ${f(cy)}Z`;}
function glyphD(spec,cx,cy,half,o){
  if(spec.c) return charD(spec,cx,cy,half,o);
  const u=Math.max(.3,half*o.gscale*spec.r), sw=Math.max(.4,half*.30*o.stroke*(spec.w||1));
  switch(spec.t){
    case 'ring':{const rc=Math.max(sw*.6,u-sw/2),ro=rc+sw/2,ri=Math.max(.15,rc-sw/2);
      return circleD(cx,cy,ro)+circleD(cx,cy,ri);}
    case 'cross':{const a=Math.max(.3,sw/2);
      const pts=[[-a,-u],[a,-u],[a,-a],[u,-a],[u,a],[a,a],[a,u],[-a,u],[-a,a],[-u,a],[-u,-a],[-a,-a]]
        .map(q=>[cx+q[0],cy+q[1]]);
      return roundPoly(pts,a*0.85);}
    case 'square':return roundPoly(rect(cx-u,cy-u,2*u,2*u),o.round*u);
    case 'diamond':return roundPoly([[cx,cy-u],[cx+u,cy],[cx,cy+u],[cx-u,cy]],u*0.12);
    case 'bar':{const hh=Math.max(.3,sw/2);return roundPoly(rect(cx-u,cy-hh,2*u,2*hh),hh);}
    default:return circleD(cx,cy,u);
  }
}
function glyph(spec,cx,cy,half,o,fg,op=1){
  return `<path d="${glyphD(spec,cx,cy,half,o)}" fill="${fg}"${spec.c?'':' fill-rule="evenodd"'}${op<1?` fill-opacity="${op.toFixed(2)}"`:''}/>`;
}
function stripes(fg){
  const cx=MW/2,cy=MH/2,D=Math.hypot(MW,MH)/2+12; let s='';
  for(let x=cx-D;x<=cx+D;x+=7)
    s+=`<rect x="${x.toFixed(1)}" y="${(cy-D).toFixed(1)}" width="2.6" height="${(2*D).toFixed(1)}" fill="${fg}"/>`;
  return `<g transform="rotate(45 ${cx.toFixed(1)} ${cy.toFixed(1)})">${s}</g>`;
}

function roundPoly(pts,r){
  const n=pts.length;let d='';
  const L=(a,b)=>Math.hypot(b[0]-a[0],b[1]-a[1]);
  const lp=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
  for(let i=0;i<n;i++){
    const p=pts[i],pv=pts[(i-1+n)%n],nx=pts[(i+1)%n];
    const l1=L(p,pv)||1,l2=L(p,nx)||1,rr=Math.min(r,l1/2,l2/2);
    const a=lp(p,pv,rr/l1),b=lp(p,nx,rr/l2);
    d+=(i===0?`M${a[0].toFixed(2)} ${a[1].toFixed(2)}`:`L${a[0].toFixed(2)} ${a[1].toFixed(2)}`);
    d+= rr>0.01?`Q${p[0].toFixed(2)} ${p[1].toFixed(2)} ${b[0].toFixed(2)} ${b[1].toFixed(2)}`
               :`L${b[0].toFixed(2)} ${b[1].toFixed(2)}`;
  }
  return d+'Z';
}
const rect=(x,y,w,h)=>[[x,y],[x+w,y],[x+w,y+h],[x,y+h]];
const scaleAbout=(p,cx,cy,s)=>p.map(q=>[cx+(q[0]-cx)*s,cy+(q[1]-cy)*s]);
const shift=(p,dx,dy)=>p.map(q=>[q[0]+dx,q[1]+dy]);
