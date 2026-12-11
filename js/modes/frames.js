/* ---------- frames mode: measurement windows over the shape ----------
   Each window can show the shape a different way: clean, outline, magnified, empty, or drawn by any
   other mode (tiles, lines, anchors) at the same ladder step. The rest of the shape can be clean,
   faint, hidden, or itself drawn by a mode, so the windows can be the data or the clean view ("flip").
   Windows live in the recipe as JSON in #f_list: centre x/y as fractions of the canvas, size as a
   fraction of its width. */
const F_INNER=[['clean','clean shape'],['outline','outline only'],['magnify','magnify'],['histogram','column histogram'],['empty','empty window']];
const F_SHAPES=['square','rect','circle','rounded'];
const FR=(s,x,y,w,m,i=true,extra={})=>({s,x,y,w,h:w,r:0,m,i,z:2.2,fh:false,...extra});
const F_PRESETS={
  'inverted windows':{list:[FR('square',.7,.22,.3,'clean'),FR('square',.17,.55,.22,'clean'),FR('square',.63,.82,.28,'clean')],outside:'clean',round:0},
  'data windows':{list:[FR('square',.7,.22,.3,'tiles'),FR('square',.17,.55,.22,'lines'),FR('square',.63,.82,.28,'anchors')],outside:'clean',round:0},
  'flipped':{list:[FR('square',.7,.22,.3,'clean',false),FR('square',.17,.55,.22,'clean',false),FR('square',.63,.82,.28,'clean',false)],outside:'tiles',round:9},
  'column':{list:[FR('rect',.64,.5,.3,'tiles',true,{fh:true})],outside:'clean',round:0},
  'loupe':{list:[FR('circle',.55,.68,.38,'magnify',false)],outside:'clean',round:0},
};
// FPANEL: the stage panel is open (closed with ×/Esc, reopened by picking a window); on a phone it waits for a tap
let FSEL=0,FPANEL=!matchMedia('(max-width:820px)').matches;
const frList=()=>{try{const l=JSON.parse($('f_list').value);return Array.isArray(l)?l:[];}catch(e){return [];}};
const frSave=(l,now)=>{$('f_list').value=JSON.stringify(l.map(f=>Object.fromEntries(Object.entries(f).map(([k,v])=>[k,typeof v==='number'?+v.toFixed(4):v]))));if(now)draw();else render();};
const frModes=()=>MODE_ORDER.filter(id=>id!=='frames'&&MODES[id].frameable!==false);
(()=>{ // controls
  const sel=(id,opts)=>`<select id="${id}">${opts.map(([v,t])=>`<option value="${v}">${t}</option>`).join('')}</select>`;
  const inner=[...F_INNER,...frModes().map(id=>[id,'drawn as '+MODES[id].label])];
  const outside=[['clean','clean shape'],['ghost','faint'],['hide','hidden (only through windows)'],...frModes().map(id=>[id,'drawn as '+MODES[id].label])];
  const rng=(k,label,a,b,c,v)=>`<div class="row"><span class="n">${label}</span><input type="range" data-fk="${k}" min="${a}" max="${b}" step="${c}" value="${v}"><span class="val"></span></div>`;
  $('tone').closest('.grp').insertAdjacentHTML('beforebegin',`
  <div class="grp" data-draw="frames"><div class="h">windows</div>
    <div class="btns"><button class="act" data-add="square">+ square</button><button class="act" data-add="rect">+ rect</button><button class="act" data-add="circle">+ circle</button><button class="act" data-add="column">+ full-height</button><button class="act" id="f_scatter">scatter on the edge</button></div>
    <div id="f_items" class="flist"></div>
    <div class="btns"><button class="act" id="f_clear">clear all</button></div>
    <div class="hint">click a window to edit it beside the drawing · drag to move · drag its corner square to resize</div>
    <input type="hidden" id="f_list" value='${JSON.stringify(F_PRESETS['inverted windows'].list)}'>
  </div>
  <div class="grp" data-draw="frames"><div class="h">whole shape</div>
    <div class="row"><span class="n">outside</span>${sel('f_outside',outside)}</div>
    <div class="btns"><button class="act" id="f_flip">flip inside ↔ outside</button></div>
    <div class="row"><span class="n">round</span><input type="range" id="f_round" min="0" max="20" step="0.5" value="0"><span class="val"></span></div>
    <div class="row"><span class="n">frame line</span><input type="range" id="f_stroke" min="0" max="16" step="0.5" value="6"><span class="val"></span></div>
    <div class="row"><span class="n">frame gap</span><input type="range" id="f_gap" min="0" max="40" step="1" value="10"><span class="val"></span></div>
    <label class="chk"><input type="checkbox" id="f_ticks"> corner ticks + centre cross</label>
    <div class="row"><span class="n">labels</span>${sel('f_labels',[['none','none'],['id','window number'],['coord','position'],['coverage','coverage %']])}</div>
    <div class="row"><span class="n">bar gap</span><input type="range" id="f_bgap" min="0" max="0.5" step="0.01" value="0.12"><span class="val"></span></div>
  </div>`);
  // the selected window's settings sit on the stage, beside the window (placed after every fit, see framesPlace)
  $('big').insertAdjacentHTML('beforeend',`<div class="fpanel" id="f_editor" data-ui="frames" hidden>
    <div class="fph"><b id="f_title"></b><span class="spacer"></span><button class="ib x" id="f_close" title="close (Esc)" aria-label="close">×</button></div>
    <div class="row"><span class="n">shape</span><select data-fk="s">${F_SHAPES.map(s=>`<option>${s}</option>`).join('')}</select></div>
    <div class="row"><span class="n">inside</span><select data-fk="m">${inner.map(([v,t])=>`<option value="${v}">${t}</option>`).join('')}</select></div>
    <label class="chk"><input type="checkbox" data-fk="i"> invert inside the window</label>
    <label class="chk"><input type="checkbox" data-fk="fh"> full height of the shape</label>
    ${rng('x','x',-.2,1.2,.005,.5)}${rng('y','y',-.2,1.2,.005,.5)}${rng('w','width',.04,1.2,.005,.3)}${rng('h','height',.04,1.6,.005,.3)}
    ${rng('r','rotate',-45,45,1,0)}${rng('z','zoom',1.2,5,.1,2.2)}${rng('n','columns',3,40,1,10)}
    <div class="fpa"><button class="ib" id="f_up" title="bring forward">forward</button><button class="ib" id="f_dup">duplicate</button><button class="ib" id="f_del">delete</button></div>
  </div>`);
  registerPresets('frames',Object.entries(F_PRESETS),p=>{$('f_outside').value=p.outside;$('f_round').value=p.round;FSEL=0;frSave(structuredClone(p.list));});
  document.querySelectorAll('[data-add]').forEach(b=>b.onclick=()=>{const l=frList(),t=b.dataset.add;
    l.push(t==='column'?FR('rect',.5,.5,.25,'tiles',true,{fh:true}):FR(t,.5,.5,t==='rect'?.4:.28,'clean',true,{h:t==='rect'?.24:.28}));FSEL=l.length-1;frSave(l);});
  $('f_dup').onclick=()=>{const l=frList(),f=l[FSEL];if(!f)return;l.push({...f,x:f.x+.06,y:f.y+.06});FSEL=l.length-1;frSave(l);};
  $('f_del').onclick=()=>{const l=frList();if(!l[FSEL])return;l.splice(FSEL,1);FSEL=Math.max(0,Math.min(FSEL,l.length-1));frSave(l);};
  $('f_up').onclick=()=>{const l=frList();if(FSEL>=l.length-1)return;l.splice(FSEL+1,0,l.splice(FSEL,1)[0]);FSEL++;frSave(l);};
  $('f_clear').onclick=()=>{FSEL=0;frSave([]);};
  $('f_close').onclick=()=>{FPANEL=false;framesPlace();};
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&DRAW==='frames'&&FPANEL&&!document.querySelector('#expMenu:not([hidden])')){FPANEL=false;framesPlace();}});
  // Scatter: 3–5 windows centred on random points of the outline, keeping the selected window's inside
  $('f_scatter').onclick=()=>{const pts=maskLoops(1).flat();if(!pts.length)return;const R=Math.random,keep=frList()[FSEL],n=3+Math.floor(R()*3);
    const l=Array.from({length:n},()=>{const p=pts[Math.floor(R()*pts.length)],w=.16+R()*.2,rect=R()>=.75;
      return FR(rect?'rect':'square',p[0]/MW,p[1]/MH,w,keep?keep.m:'clean',keep?keep.i:true,{h:rect?w*(.55+R()*.4):w,n:4+Math.floor(R()*8)});});
    FSEL=0;frSave(l);};
  // Flip: move the data drawing from the windows to the rest of the shape, or back
  $('f_flip').onclick=()=>{const l=frList(),out=$('f_outside').value;
    if(MODES[out]){l.forEach(f=>{f.m=out;f.i=true;});$('f_outside').value='clean';}
    else{const f=l.find(f=>MODES[f.m]);$('f_outside').value=f?f.m:'tiles';l.forEach(f=>{f.m='clean';f.i=false;});if(!(+$('f_round').value>0))$('f_round').value=9;}
    frSave(l);};
  document.querySelectorAll('#f_editor [data-fk]').forEach(e=>e.addEventListener('input',ev=>{ev.stopPropagation();
    const l=frList(),f=l[FSEL];if(!f)return;const k=e.dataset.fk;
    f[k]=e.type==='checkbox'?e.checked:e.type==='range'?+e.value:e.value;frSave(l);}));
})();

// geometry of a window in canvas pixels
function frGeo(f){
  const w=f.w*MW,fh=f.fh,h=fh?MH:(f.s==='square'||f.s==='circle'?w:f.h*MW);
  return {cx:f.x*MW,cy:fh?MH/2:f.y*MH,w,h,r:fh?0:f.r||0,s:fh?'rect':f.s};
}
function frShape(g,attrs,grow=0){
  const w=g.w+2*grow,h=g.h+2*grow;
  if(g.s==='circle') return `<ellipse cx="0" cy="0" rx="${f1(w/2)}" ry="${f1(h/2)}" ${attrs}/>`;
  const rr=g.s==='rounded'?Math.min(w,h)*.18:0;
  return `<rect x="${f1(-w/2)}" y="${f1(-h/2)}" width="${f1(w)}" height="${f1(h)}"${rr?` rx="${f1(rr)}"`:''} ${attrs}/>`;
}
const frClean=()=>loopsD(maskLoops(1+(+$('f_round').value)*Math.max(MW,MH)/1000).map(l=>rdpLoop(l,.5)));
function frOpts(){return {outside:$('f_outside').value,stroke:+$('f_stroke').value,gap:+$('f_gap').value,ticks:$('f_ticks').checked,labels:$('f_labels').value,bgap:+$('f_bgap').value};}
// share of the shape under a window-local box (u, v = centre; cw, ch = size), sampled on the mask
function frCover(g,u,v,cw,ch,N=4){
  const a=g.r*Math.PI/180,c=Math.cos(a),s=Math.sin(a);let n=0;
  for(let j=0;j<N;j++)for(let i=0;i<N;i++){const x=u+((i+.5)/N-.5)*cw,y=v+((j+.5)/N-.5)*ch,
    X=Math.floor(g.cx+x*c-y*s),Y=Math.floor(g.cy+x*s+y*c);if(X>=0&&Y>=0&&X<MW&&Y<MH)n+=MASK[Y*MW+X];}
  return n/(N*N);
}
// column histogram: each bar's height is the share of shape in its column; no gap → one stepped silhouette
const F_BINS=[2,1.4,1,.75,.55,.4];
function frHistogram(g,f,k,gap,fill){
  const nb=Math.max(2,Math.round((f.n||10)*F_BINS[k])),bw=g.w/nb,hs=[];
  for(let i=0;i<nb;i++){let c=0;const ny=16;for(let j=0;j<ny;j++)c+=frCover(g,-g.w/2+(i+.5)*bw,-g.h/2+(j+.5)*g.h/ny,bw,g.h/ny,3);hs.push(c/ny*g.h*.92);}
  let d='';
  if(gap>0){const gw=bw*gap;hs.forEach((h,i)=>{if(h>.5)d+=`M${f1(-g.w/2+i*bw+gw/2)} ${f1(g.h/2-h)}h${f1(bw-gw)}V${f1(g.h/2)}h${f1(gw-bw)}Z`;});}
  else{d=`M${f1(-g.w/2)} ${f1(g.h/2)}`;hs.forEach((h,i)=>d+=`V${f1(g.h/2-h)}H${f1(-g.w/2+(i+1)*bw)}`);d+=`V${f1(g.h/2)}Z`;}
  return `<path d="${d}" fill="${fill}"/>`;
}

let FUID=0;
function framesPanel(k,o){
  const s=frOpts(),list=frList(),D=Math.max(MW,MH),u=D/1000,clean=frClean(),cache=new Map();
  // another mode's panel at the same ladder step, in normal or swapped colours (computed once per render step)
  const inner=(id,inv)=>{const key=id+k+inv;if(!cache.has(key)){const oo={...o};if(inv){oo.invert=!o.invert;oo.fg=o.bg;oo.bg=o.fg;}
    const m=MODES[id];cache.set(key,m.panel(m.levels(oo)[k],oo));}return cache.get(key);};
  let body=o.invert?`<rect x="${-D}" y="${-D}" width="${MW+2*D}" height="${MH+2*D}" fill="${o.bg}"/>`:'',defs='';
  if(MODES[s.outside]) body+=inner(s.outside,false).body;
  else if(s.outside!=='hide') body+=`<path d="${clean}" fill="${s.outside==='ghost'?mixHex(o.fg,o.bg,.85):o.fg}"/>`;
  let x0=0,y0=0,x1=MW,y1=MH;
  list.forEach((f,fi)=>{
    const g=frGeo(f),id='fr'+(FUID++),fg=f.i?o.bg:o.fg,bg=f.i?o.fg:o.bg,hl=s.stroke>0?s.gap*u:0,sw=s.stroke*u;
    const toWorld=`rotate(${-g.r}) translate(${f1(-g.cx)} ${f1(-g.cy)})`;
    defs+=`<clipPath id="${id}">${frShape(g,'')}</clipPath>`;
    let c=frShape(g,`fill="${bg}"`);
    if(f.m==='clean') c+=`<path d="${clean}" transform="${toWorld}" fill="${fg}"/>`;
    else if(f.m==='outline') c+=`<path d="${clean}" transform="${toWorld}" fill="none" stroke="${fg}" stroke-width="${f1(Math.max(1,sw*.6))}" stroke-linejoin="round"/>`;
    else if(f.m==='magnify') c+=`<path d="${clean}" transform="scale(${f.z||2.2}) ${toWorld}" fill="${fg}"/>`;
    else if(f.m==='histogram') c+=frHistogram(g,f,k,s.bgap,fg);
    else if(MODES[f.m]) c+=`<g transform="${toWorld}">${inner(f.m,f.i).body}</g>`;
    body+=`<g transform="translate(${f1(g.cx)} ${f1(g.cy)}) rotate(${g.r})">`;
    if(hl>0) body+=frShape(g,`fill="${o.bg}"`,hl+sw);
    body+=`<g clip-path="url(#${id})">${c}</g>`;
    if(sw>0) body+=frShape(g,`fill="none" stroke="${o.fg}" stroke-width="${f1(sw)}"`,hl?hl+sw/2:0);
    if(s.ticks){const t=Math.min(g.w,g.h)*.12,o2=(hl?hl+sw:0)+10*u,a=g.w/2+o2,b=g.h/2+o2,lw=f1(Math.max(1,sw*.5));
      body+=`<path d="M${f1(-a)} ${f1(-b+t)}V${f1(-b)}H${f1(-a+t)}M${f1(a-t)} ${f1(-b)}H${f1(a)}V${f1(-b+t)}M${f1(a)} ${f1(b-t)}V${f1(b)}H${f1(a-t)}M${f1(-a+t)} ${f1(b)}H${f1(-a)}V${f1(b-t)}" fill="none" stroke="${o.fg}" stroke-width="${lw}"/>`
        +`<path d="M${f1(-14*u)} 0H${f1(14*u)}M0 ${f1(-14*u)}V${f1(14*u)}" stroke="${fg}" stroke-width="${lw}" opacity=".7"/>`;}
    let lb=0;
    if(s.labels!=='none'){const t=s.labels==='id'?`W${fi+1}`:s.labels==='coord'?`x ${f.x.toFixed(2)}  y ${(g.cy/MH).toFixed(2)}`
        :`${Math.round(frCover(g,0,0,g.w,g.h,12)*100)}%`,fs=Math.max(8,26*u);lb=fs*1.4;
      body+=`<text x="${f1(-g.w/2)}" y="${f1(-g.h/2-(hl?hl+sw:0)-fs*.5)}" font-family="ui-monospace, Menlo, monospace" font-size="${f1(fs)}" fill="${o.fg}" stroke="${o.bg}" stroke-width="${f1(fs*.3)}" paint-order="stroke">${t}</text>`;}
    body+='</g>';
    const R=Math.hypot(g.w,g.h)/2+hl+sw+12*u+lb;x0=Math.min(x0,g.cx-R);y0=Math.min(y0,g.cy-R);x1=Math.max(x1,g.cx+R);y1=Math.max(y1,g.cy+R);
  });
  const m=D*.04;
  return {count:list.length,unit:list.length===1?'window':'windows',vb:`${f1(x0-m)} ${f1(y0-m)} ${f1(x1-x0+2*m)} ${f1(y1-y0+2*m)}`,
    body:(defs?`<defs>${defs}</defs>`:'')+body};
}
function mixHex(a,b,t){const A=[1,3,5].map(i=>parseInt(a.slice(i,i+2),16)),B=[1,3,5].map(i=>parseInt(b.slice(i,i+2),16));
  return '#'+A.map((v,i)=>Math.round(v+(B[i]-v)*t).toString(16).padStart(2,'0')).join('');}

// direct manipulation on the stage: move a window, or resize it from its corner
function framesPointer(e,svg){
  if(!svg) return false;
  const inv=svg.getScreenCTM().inverse(),pt=ev=>{const p=svg.createSVGPoint();p.x=ev.clientX;p.y=ev.clientY;return p.matrixTransform(inv);};
  const p=pt(e),l=frList(),tol=14/svg.getScreenCTM().a;
  const local=(g,q)=>{const a=-g.r*Math.PI/180,dx=q.x-g.cx,dy=q.y-g.cy;return [dx*Math.cos(a)-dy*Math.sin(a),dx*Math.sin(a)+dy*Math.cos(a)];};
  let k=-1,handle=false;
  if(l[FSEL]){const g=frGeo(l[FSEL]),[u,v]=local(g,p);if(Math.abs(u-g.w/2)<tol&&Math.abs(v-g.h/2)<tol){k=FSEL;handle=true;}}
  if(k<0)for(let i=l.length-1;i>=0;i--){const g=frGeo(l[i]),[u,v]=local(g,p);if(Math.abs(u)<=g.w/2&&Math.abs(v)<=g.h/2){k=i;break;}}
  if(k<0) return false; // empty canvas: let the stage pan
  FSEL=k;FPANEL=true;const f0={...l[k]},g0=frGeo(f0);VIEW_LOCK=true;
  const move=ev=>{const q=pt(ev),dx=q.x-p.x,dy=q.y-p.y,f=l[k];
    if(handle){const a=-g0.r*Math.PI/180,du=dx*Math.cos(a)-dy*Math.sin(a),dv=dx*Math.sin(a)+dy*Math.cos(a);
      f.w=Math.max(.03,(g0.w+2*du)/MW);if(f0.s==='rect'||f0.s==='rounded')f.h=Math.max(.03,(g0.h+2*dv)/MW);}
    else{f.x=f0.x+dx/MW;if(!f0.fh)f.y=f0.y+dy/MH;}
    frSave(l,true);};
  const up=()=>{window.removeEventListener('pointermove',move);window.removeEventListener('pointerup',up);VIEW_LOCK=false;draw();};
  window.addEventListener('pointermove',move);window.addEventListener('pointerup',up);
  draw();return true;
}
// the selected window gets a dashed outline and a corner handle, in the big view only
function framesDecorate(svg){
  const f=frList()[FSEL];if(!f) return;const g=frGeo(f),u=Math.max(MW,MH)/1000;
  svg.insertAdjacentHTML('beforeend',`<g transform="translate(${f1(g.cx)} ${f1(g.cy)}) rotate(${g.r})">${frShape(g,`fill="none" stroke="#1f6fff" stroke-width="${f1(3*u)}" stroke-dasharray="${f1(10*u)} ${f1(8*u)}"`)}
    <rect x="${f1(g.w/2-12*u)}" y="${f1(g.h/2-12*u)}" width="${f1(24*u)}" height="${f1(24*u)}" fill="#1f6fff"/></g>`);
}
function framesSync(){
  const l=frList(),out=$('f_outside').value,used=new Set([out,...l.map(f=>f.m)].filter(id=>MODES[id]));
  // show the settings of every mode a window (or the outside) is drawn with
  for(const id of used){document.querySelectorAll(`aside [data-draw]`).forEach(e=>{if(e.dataset.draw.split(' ').includes(id))e.hidden=false;});
    if(MODES[id].sync)MODES[id].sync();}
  document.querySelectorAll('aside [data-draw="lines"] [data-p]').forEach(e=>e.hidden=!e.dataset.p.split(' ').includes($('pattern').value));
  FSEL=Math.max(0,Math.min(FSEL,l.length-1));
  $('f_bgap').closest('.row').hidden=!l.some(f=>f.m==='histogram');
  $('f_items').innerHTML=l.map((f,i)=>`<div data-i="${i}" class="${i===FSEL?'on':''}"><span>W${i+1} · ${f.fh?'full height':f.s}</span><span>${f.m}${f.i?' · inv':''}</span></div>`).join('')||'<div class="hint">no windows yet</div>';
  document.querySelectorAll('#f_items [data-i]').forEach(d=>d.onclick=()=>{FSEL=+d.dataset.i;FPANEL=true;render();});
  const f=l[FSEL];$('f_title').textContent=f?`W${FSEL+1} · ${f.fh?'full height':f.s}`:'';
  if(f) document.querySelectorAll('#f_editor [data-fk]').forEach(e=>{const k=e.dataset.fk,v=f[k]??(k==='z'?2.2:k==='n'?10:'');
    if(e.type==='checkbox')e.checked=!!v;else if(document.activeElement!==e)e.value=v;
    const row=e.closest('.row,.chk');if(row)row.hidden=(f.fh&&['y','h','r','s'].includes(k))||(k==='h'&&!f.fh&&(f.s==='square'||f.s==='circle'))||(k==='z'&&f.m!=='magnify')||(k==='n'&&f.m!=='histogram');
    const val=e.nextElementSibling;if(val&&val.classList.contains('val'))val.textContent=(+e.value).toFixed(+e.step>=1?0:2);});
}
// Put the window panel beside the selected window, on whichever side has room, inside the stage.
function framesPlace(){
  const P=$('f_editor'),f=frList()[FSEL],v=$('view');
  P.hidden=DRAW!=='frames'||!f||!FPANEL||!VIEW;if(P.hidden)return;
  const g=frGeo(f),a=g.r*Math.PI/180,hx=(Math.abs(g.w*Math.cos(a))+Math.abs(g.h*Math.sin(a)))/2,hy=(Math.abs(g.w*Math.sin(a))+Math.abs(g.h*Math.cos(a)))/2;
  const k=v.offsetWidth/VIEW.w,L=v.offsetLeft,T=v.offsetTop,B=$('big'),bw=B.clientWidth,bh=B.clientHeight,pw=P.offsetWidth,ph=P.offsetHeight,gap=18;
  const x0=L+(g.cx-hx-VIEW.x)*k,x1=L+(g.cx+hx-VIEW.x)*k,y0=T+(g.cy-hy-VIEW.y)*k;
  let x=x1+gap;if(x+pw>bw-8)x=x0-gap-pw;if(x<8)x=bw-pw-8;
  P.style.left=Math.max(8,x)+'px';P.style.top=Math.max(8,Math.min(bh-ph-8,y0))+'px';
}
// The frames ladder only changes what the windows (or the outside) draw with another mode, at that mode's step.
const frInner=()=>[$('f_outside').value,...frList().map(f=>f.m)].find(id=>MODES[id]);
registerMode({id:'frames',label:'frames',
  step:{caption:()=>{const id=frInner();const all=[...new Set([$('f_outside').value,...frList().map(f=>f.m)].filter(m=>MODES[m]).map(m=>MODES[m].label))];
    return id?`drawings in the windows get coarser → (${all.join(', ')}; steps shown for ${MODES[id].label})`:'every step is the same: set a window to “drawn as …” to use the ladder';},
    value:(l,k,o)=>{const id=frInner();if(!id)return '';const m=MODES[id];return m.step?m.step.value(m.levels(o)[k],k,o):'';}},
  prepare:o=>{const used=new Set([$('f_outside').value,...frList().map(f=>f.m)]);for(const id of used)if(MODES[id]&&MODES[id].prepare)MODES[id].prepare(o);},
  levels:()=>[0,1,2,3,4,5],
  panel:(k,o)=>framesPanel(k,o),
  pointerDown:(e,svg)=>framesPointer(e,svg),
  decorate:svg=>framesDecorate(svg),
  sync:()=>framesSync(),
  place:()=>framesPlace(),
  fileTag:()=>'frames'});
