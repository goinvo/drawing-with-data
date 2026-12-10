/* ---------- figure / ground mode: the shape cut out of a container ----------
   The shape is placed in a container (circle, square, tiles, arcs, a letter…) and knocked out,
   swapped, inset or xor'd against it, with the container filled by a data texture. The engine below
   is shared verbatim with the figure/ground study; it works in a 0..1000 box. */
const FG=(()=>{
  let base=null; // { loops } outline per region, centred on 0,0, longest side 1000
  // ---------- containers (all fit the 0..1000 box) ----------
  const rrect = (x, y, w, h, r) => { r = Math.min(r, w/2, h/2);
    return `M${x+r} ${y}H${x+w-r}A${r} ${r} 0 0 1 ${x+w} ${y+r}V${y+h-r}A${r} ${r} 0 0 1 ${x+w-r} ${y+h}H${x+r}A${r} ${r} 0 0 1 ${x} ${y+h-r}V${y+r}A${r} ${r} 0 0 1 ${x+r} ${y}Z`; };
  const circ = (cx, cy, r) => `M${cx-r} ${cy}A${r} ${r} 0 1 0 ${cx+r} ${cy}A${r} ${r} 0 1 0 ${cx-r} ${cy}Z`;
  const CONTAINERS = {
    'circle':        st => circ(500, 500, 500),
    'square':        st => rrect(0, 0, 1000, 1000, st.corner * 1000),
    'squircle':      st => { let d = ''; for (let i=0;i<=120;i++) { const t = i/120*2*Math.PI, c = Math.cos(t), s = Math.sin(t);
                         d += (i ? 'L' : 'M') + (500 + 500*Math.sign(c)*Math.abs(c)**0.5).toFixed(1) + ' ' + (500 + 500*Math.sign(s)*Math.abs(s)**0.5).toFixed(1); } return d + 'Z'; },
    'pill':          st => rrect(180, 0, 640, 1000, 320),
    'hexagon':       st => { let d = ''; for (let i=0;i<6;i++) { const a = Math.PI/6 + i*Math.PI/3; d += (i ? 'L' : 'M') + (500 + 500*Math.cos(a)).toFixed(1) + ' ' + (500 + 500*Math.sin(a)).toFixed(1); } return d + 'Z'; },
    'shield':        st => { const r = st.corner * 600; return `M${r} 0H${1000-r}A${r} ${r} 0 0 1 1000 ${r}V520Q1000 800 500 1000Q0 800 0 520V${r}A${r} ${r} 0 0 1 ${r} 0Z`; },
    'P monogram':    st => `M0 0H690A310 310 0 0 1 690 620H380V1000H0Z`,
    '2×2 tiles':     st => { const g = st.gutter, w = (1000 - g)/2, r = st.corner * w * 2; return [0,1].flatMap(i => [0,1].map(j => rrect(i*(w+g), j*(w+g), w, w, r))).join(''); },
    '3×3 circles':   st => { const g = st.gutter, w = (1000 - 2*g)/3; let d = ''; for (let i=0;i<3;i++) for (let j=0;j<3;j++) d += circ(w/2 + i*(w+g), w/2 + j*(w+g), w/2); return d; },
    '4 quarter arcs':st => { const g = st.gutter/2; // four quarter-discs whose flat edges meet at the centre
                         return `M${500-g} ${500-g}H0A${500-g} ${500-g} 0 0 1 ${500-g} 0Z M${500+g} ${500-g}V0A${500-g} ${500-g} 0 0 1 1000 ${500-g}Z M${500+g} ${500+g}H1000A${500-g} ${500-g} 0 0 1 ${500+g} 1000Z M${500-g} ${500+g}V1000A${500-g} ${500-g} 0 0 1 0 ${500+g}Z`; },
    'vertical bars': st => { const n = 5, g = st.gutter, w = (1000 - (n-1)*g)/n; let d = ''; for (let i=0;i<n;i++) d += rrect(i*(w+g), 0, w, 1000, st.corner * w * 2); return d; },
  };

  // ---------- data textures ----------
  const TEXTURES = ['solid', 'dots', 'plus', 'rings', 'lines', 'fan', 'concentric', 'bars', 'grid squares'];
  function texture(kind, st, ink, R) {
    const n = st.density, c = 1000 / n, w = st.weight, lo = -300, hi = 1300;
    const f = v => v.toFixed(1);
    let d = '';
    if (kind === 'solid') return `<rect x="${lo}" y="${lo}" width="${hi-lo}" height="${hi-lo}" fill="${ink}"/>`;
    if (kind === 'dots' || kind === 'rings' || kind === 'plus' || kind === 'grid squares') {
      for (let y = lo + c/2 - ((lo % c) + c) % c; y < hi; y += c) for (let x = lo + c/2 - ((lo % c) + c) % c; x < hi; x += c) {
        const cx = x + c/2 * 0, cy = y;
        if (kind === 'dots') d += circ(cx, cy, c * w * 0.5);
        else if (kind === 'grid squares') { const s = c * w; d += `M${f(cx-s/2)} ${f(cy-s/2)}h${f(s)}v${f(s)}h${f(-s)}Z`; }
        else if (kind === 'plus') { const a = c * 0.36, t = Math.max(1.5, c * w * 0.25); d += `M${f(cx-a)} ${f(cy-t/2)}h${f(2*a)}v${f(t)}h${f(-2*a)}Z M${f(cx-t/2)} ${f(cy-a)}h${f(t)}v${f(2*a)}h${f(-t)}Z`; }
        else { const ro = c * 0.42, ri = ro * (1 - w * 0.8); d += circ(cx, cy, ro) + circ(cx, cy, ri); }
      }
      return `<path d="${d}" fill="${ink}" fill-rule="evenodd"/>`;
    }
    if (kind === 'lines') { for (let y = lo; y < hi; y += c) d += `M${lo} ${f(y)}H${hi}V${f(y + c*w)}H${lo}Z`; return `<path d="${d}" fill="${ink}"/>`; }
    if (kind === 'concentric') { for (let r = c; r < 1100; r += c) { d += circ(500, 500, r) + circ(500, 500, Math.max(0.1, r - c*w)); } return `<path d="${d}" fill="${ink}" fill-rule="evenodd"/>`; }
    if (kind === 'fan') {
      const O = { bl:[0,1000], tl:[0,0], tr:[1000,0], br:[1000,1000], c:[500,500] }[st.origin];
      const span = st.origin === 'c' ? 2*Math.PI : Math.PI/2, start = { bl:-Math.PI/2, tl:0, tr:Math.PI/2, br:Math.PI, c:0 }[st.origin];
      const k = n, L = 3000;
      for (let i=0;i<k;i++) { const a0 = start + span*i/k, a1 = a0 + span/k * w;
        d += `M${O[0]} ${O[1]}L${f(O[0]+L*Math.cos(a0))} ${f(O[1]+L*Math.sin(a0))}L${f(O[0]+L*Math.cos(a1))} ${f(O[1]+L*Math.sin(a1))}Z`; }
      return `<path d="${d}" fill="${ink}"/>`;
    }
    if (kind === 'bars') { // barcode: full-height bars whose widths follow a seeded data series
      let v = 0.5;
      for (let x = lo; x < hi; x += c) { v = Math.min(1, Math.max(0.1, v + (R() - 0.5) * 0.7));
        d += `M${f(x)} ${lo}h${f(c * w * (0.35 + 1.1 * v))}V${hi}h${f(-c * w * (0.35 + 1.1 * v))}Z`; }
      return `<path d="${d}" fill="${ink}"/>`;
    }
    return '';
  }const PRESETS = {
    'Knockout circle':   { container:'circle', reveal:'knockout', tex:'solid', scale:0.78, hx:0, hy:0.02 },
    'Bleed ↔ square':    { container:'square', corner:0.06, reveal:'xor', tex:'solid', scale:1.12, hx:0.42, hy:0.1 },
    'Notched circles':   { container:'3×3 circles', gutter:30, reveal:'knockout', tex:'solid', scale:0.98, eps:10 },
    'Quarter arcs':      { container:'4 quarter arcs', gutter:36, reveal:'knockout', tex:'solid', scale:0.86, eps:14, snap:0 },
    'Fan square':        { container:'square', corner:0, reveal:'xor', tex:'fan', density:12, weight:0.5, origin:'bl', scale:0.8, hx:0.05 },
    'Wheel symbols':     { container:'circle', reveal:'swap', tex:'plus', tex2:'rings', density:17, weight:0.35, scale:0.72 },
    'Dot field inset':   { container:'square', corner:0.2, reveal:'inset', insetGap:22, tex:'dots', density:18, weight:0.55, scale:0.7 },
    'Data bars':         { container:'squircle', reveal:'knockout', tex:'bars', density:24, weight:0.62, scale:0.8, seed:23 },
    'P monogram':        { container:'P monogram', reveal:'knockout', tex:'solid', scale:0.5, hx:0.08, hy:-0.39, eps:10 },
    '2×2 tiles':         { container:'2×2 tiles', gutter:40, corner:0.16, reveal:'knockout', tex:'solid', scale:0.9, eps:12 },
  };
  const DEFAULTS = { container:'circle', gutter:30, corner:0.12, reveal:'knockout', insetGap:20,
    scale:0.78, hx:0, hy:0, rot:0, eps:4, snap:0, grow:0, round:true,
    tex:'solid', tex2:'rings', density:16, weight:0.5, origin:'bl', seed:7, ink:'#111111', bg:'#ffffff' };function area(l) { let a = 0; for (let i=0;i<l.length;i++) { const p = l[i], q = l[(i+1)%l.length]; a += p[0]*q[1] - q[0]*p[1]; } return a/2; }
  function rdp(pts, eps) {
    if (pts.length < 3) return pts;
    const [a, b] = [pts[0], pts[pts.length-1]];
    let dmax = 0, idx = 0;
    const dx = b[0]-a[0], dy = b[1]-a[1], len = Math.hypot(dx,dy) || 1;
    for (let i=1;i<pts.length-1;i++) { const d = Math.abs(dy*pts[i][0] - dx*pts[i][1] + b[0]*a[1] - b[1]*a[0]) / len; if (d > dmax) { dmax = d; idx = i; } }
    if (dmax <= eps) return [a, b];
    return rdp(pts.slice(0, idx+1), eps).slice(0, -1).concat(rdp(pts.slice(idx), eps));
  }
  function rdpClosed(loop, eps) {
    let far = 0, fd = 0; for (let i=0;i<loop.length;i++) { const d = Math.hypot(loop[i][0]-loop[0][0], loop[i][1]-loop[0][1]); if (d > fd) { fd = d; far = i; } }
    return rdp(loop.slice(0, far+1), eps).slice(0, -1).concat(rdp(loop.slice(far).concat([loop[0]]), eps).slice(0, -1));
  }
  function rand(seed) { let s = seed >>> 0; return () => { s = (s*1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  const f1 = v => v.toFixed(1);

  // shape placed in the container: scale, move, rotate, simplify, snap
  function heartPath(st) {
    const a = st.rot * Math.PI/180, cs = Math.cos(a), sn = Math.sin(a), s = st.scale;
    const step = st.snap > 0 ? 1000 / st.snap : 0;
    const loops = base.loops.map(l => {
      let pts = rdpClosed(l, st.eps * 2.5).map(([x,y]) => [500 + st.hx*500 + (x*cs - y*sn)*s, 500 + st.hy*500 + (x*sn + y*cs)*s]);
      if (step) pts = pts.map(([x,y]) => [Math.round(x/step)*step, Math.round(y/step)*step]).filter((p,i,arr) => !i || p[0] !== arr[i-1][0] || p[1] !== arr[i-1][1]);
      return pts;
    }).filter(p => p.length >= 3);
    return { d: loops.map(p => 'M' + p.map(q => f1(q[0])+' '+f1(q[1])).join('L') + 'Z').join(''), loops };
  }// ---------- compose ----------
  let uid = 0;
  function buildSVG(st, opts = {}) {
    const ink = opts.ink || st.ink, bg = opts.bg ?? st.bg, id = 'fgx' + (uid++);
    const H = heartPath(st), C = CONTAINERS[st.container](st), R = rand(st.seed * 7907);
    const lj = st.round ? 'round' : 'miter';
    // shape region as a mask shape; grow > 0 dilates (closes the seams), < 0 erodes (widens them)
    const heart = (fill, extra = 0) => {
      const g = st.grow + extra, other = fill === 'white' ? 'black' : 'white';
      const sc = g > 0 ? fill : other;
      return `<path d="${H.d}" fill="${fill}"${g ? ` stroke="${sc}" stroke-width="${Math.abs(g)*2}" stroke-linejoin="${lj}"` : ''}/>`;
    };
    const M = (mid, inner) => `<mask id="${id}${mid}" maskUnits="userSpaceOnUse" x="-800" y="-800" width="2600" height="2600">${inner}</mask>`;
    const full = c => `<rect x="-800" y="-800" width="2600" height="2600" fill="${c}"/>`;
    let defs = `<clipPath id="${id}c"><path d="${C}"/></clipPath>`;
    defs += M('h', full('black') + heart('white'));                  // inside shape
    defs += M('nh', full('white') + heart('black'));                 // outside shape
    defs += M('nc', full('white') + `<path d="${C}" fill="black"/>`); // outside container
    const T1 = texture(st.tex, st, ink, R), T2 = texture(st.tex2, st, ink, rand(st.seed * 7907 + 1));
    let body = '';
    if (st.reveal === 'knockout') body = `<g clip-path="url(#${id}c)"><g mask="url(#${id}nh)">${T1}</g></g>`;
    else if (st.reveal === 'xor') body = `<g clip-path="url(#${id}c)"><g mask="url(#${id}nh)">${T1}</g></g><g mask="url(#${id}nc)"><g mask="url(#${id}h)">${T1}</g></g>`;
    else if (st.reveal === 'swap') body = `<g clip-path="url(#${id}c)"><g mask="url(#${id}nh)">${T1}</g><g mask="url(#${id}h)">${T2}</g></g>`;
    else { // inset: container knocked out by a grown shape, the shape itself drawn solid inside the gap
      defs += M('ng', full('white') + heart('black', st.insetGap));
      body = `<g clip-path="url(#${id}c)"><g mask="url(#${id}ng)">${T1}</g></g><g mask="url(#${id}h)">${texture('solid', st, ink, R)}</g>`;
    }
    // view: container box, widened to include the shape when it can show outside (xor / inset)
    let x0 = 0, y0 = 0, x1 = 1000, y1 = 1000;
    if (st.reveal === 'xor' || st.reveal === 'inset') for (const l of H.loops) for (const [x,y] of l) { x0 = Math.min(x0,x); y0 = Math.min(y0,y); x1 = Math.max(x1,x); y1 = Math.max(y1,y); }
    const m = 70, vx = x0-m, vy = y0-m, vw = x1-x0+2*m, vh = y1-y0+2*m;
    return { vb: `${f1(vx)} ${f1(vy)} ${f1(vw)} ${f1(vh)}`, body: `<defs>${defs}</defs>${body}`, n: H.loops.reduce((a, l) => a + l.length, 0) };
  }
  let from=null;
  return { CONTAINERS, TEXTURES, PRESETS, DEFAULTS,
    draw(st,ink,bg){
      if(from!==MASK){from=MASK;const k=1000/Math.max(MW,MH);
        base={loops:maskLoops(1).map(l=>l.map(([x,y])=>[(x-MW/2)*k,(y-MH/2)*k])).filter(l=>Math.abs(area(l))>2000)};}
      return buildSVG(st,{ink,bg}); } };
})();

/* ---------- controls (ids g_<key>) ---------- */
const G_PRE=([n,p])=>[n.toLowerCase(),(({ink,bg,seed,...d})=>d)(p)];
const G_DEF={...(({ink,bg,seed,...d})=>d)(FG.DEFAULTS),...G_PRE(['',FG.PRESETS['Knockout circle']])[1]};
const GUI=schemaControls({prefix:'g_',draw:'figure',defs:G_DEF,schema:[
  {title:'container',presets:true,rows:[['container','select','container',Object.keys(FG.CONTAINERS)],
    ['gutter','range','gutter',0,120,2],['corner','range','corner',0,.5,.01]]},
  {title:'figure / ground',rows:[['reveal','select','reveal',[['knockout','knockout'],['xor','xor (spills out)'],['swap','swap textures'],['inset','inset with a gap']]],
    ['insetGap','range','inset gap',4,80,2]]},
  {title:'shape in container',more:true,rows:[['scale','range','scale',.3,1.8,.01],['hx','range','move x',-1,1,.01],['hy','range','move y',-1,1,.01],
    ['rot','range','rotate',-45,45,1],['eps','range','simplify',.5,40,.5],['snap','range','snap grid',0,24,1],
    ['grow','range','grow / seams',-30,30,1],['round','check','round joins']]},
  {title:'texture',more:true,rows:[['tex','select','texture',FG.TEXTURES],['tex2','select','inside (swap)',FG.TEXTURES],
    ['density','range','density',3,48,1],['weight','range','weight',.05,1,.01],
    ['origin','select','fan from',[['bl','bottom left'],['tl','top left'],['tr','top right'],['br','bottom right'],['c','centre']]]]},
]});
GUI.presets(Object.entries(FG.PRESETS).map(G_PRE),p=>GUI.set({...G_DEF,...p}));
// The ladder steps the simplification: a faithful outline at the left, a few straight cuts at the right.
const G_EPS=[.25,.5,1,2,4,8];
registerMode({id:'figure',label:'figure/ground',frameable:false,
  levels:()=>[0,1,2,3,4,5],
  step:{caption:()=>'simpler cut-out shape →',value:k=>`simplify ×${G_EPS[k]}`},
  panel(k,o){
    const s={...FG.DEFAULTS,...GUI.read(),seed:Math.max(1,o.seed|0),ink:o.fg,bg:o.bg};
    s.eps=Math.min(80,s.eps*G_EPS[k]);
    const r=FG.draw(s,o.fg,o.bg);
    return {count:r.n,unit:'points',vb:r.vb,body:r.body};},
  sync(){const s=GUI.read(),show=(k,on)=>GUI.row(k).hidden=!on;
    show('insetGap',s.reveal==='inset');show('tex2',s.reveal==='swap');
    show('origin',s.tex==='fan'||(s.reveal==='swap'&&s.tex2==='fan'));
    show('gutter',/tiles|circles|arcs|bars/.test(s.container));show('corner',/square|tiles|shield|bars/.test(s.container));},
  fileTag:()=>'figure-'+$('g_container').value.replace(/[^a-z0-9]+/gi,'-')});
