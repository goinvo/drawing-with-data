/* ---------- heat mode: the shape as a heat map ----------
   Each separate region of the shape is blurred into a blob of heat, then drawn as a smooth ramp,
   bands, isolines or an outline, with a dot grid laid over it. The engine below is shared verbatim
   with the heat grid study; it works on a copy of the mask WF px wide. */
const HP=(()=>{
  let base=null; // { W, H, P, sw, sh, m, labels, comps }
  const WF = 220;
  const RAMPS = {
    'heat':        ['#e6efe4', '#cfc8f2', '#9d8ae6', '#e8664a', '#e0101e'],
    'mono':        ['#e4e4e4', '#b4b4b4', '#7a7a7a', '#3a3a3a', '#111111'],
    'blue':        ['#e3eefc', '#aecdf6', '#5c9ded', '#1e6fe0', '#0a3a8c'],
    'red':         ['#fbe7e8', '#f2b3b8', '#e36b76', '#c8102e', '#7a0015'],
    'violet→red':  ['#ece8fb', '#b9adf0', '#8a6fe0', '#d8436a', '#c8102e'],
  };

  const PRESETS = {
    'Heat':           { style:'smooth', ramp:'heat', t0:0.14, blur:0.05, core:0.85, cols:7, margin:1, dot:0.05, mark:'dot', dotScale:false, dotsInside:false, merge:'region', norm:false, vary:0.35, peaks:false, ink:'#111111', bg:'#ffffff' },
    'Topo bands':     { style:'bands', ramp:'mono', levels:4, t0:0.2, blur:0.03, core:0.8, cols:6, margin:1, dot:0.06, mark:'dot', merge:'region', norm:false, vary:0.2, ink:'#111111', bg:'#ffffff' },
    'Isolines':       { style:'isolines', levels:5, t0:0.15, blur:0.035, core:0.9, stroke:1.1, cols:6, margin:1, dot:0.06, mark:'dot', merge:'region', norm:true, ink:'#111111', bg:'#ffffff' },
    'Tinted':         { style:'tinted', ramp:'mono', t0:0.3, blur:0.04, stroke:1.4, cols:8, margin:0, dot:0.05, mark:'dot', dotsInside:true, merge:'region', norm:true, peaks:false, ink:'#111111', bg:'#ffffff' },
    'Sketch':         { style:'outline', double:true, gap:0.1, t0:0.34, blur:0.035, cols:5, margin:1, dot:0.07, mark:'dot', dotScale:false, dotsInside:false, stroke:2.2, merge:'region', norm:true, peaks:false, ink:'#111111', bg:'#ffffff' },
    'Mark':           { style:'bands', ramp:'red', levels:3, t0:0.3, blur:0.04, cols:4, margin:0, dot:0.06, mark:'dot', dotScale:false, dotsInside:true, merge:'region', norm:true, vary:0, ink:'#111111', bg:'#ffffff' },
  };
  const DEFAULTS = { merge:'region', blur:0.04, core:0, t0:0.3, vary:0, seed:11, norm:true, keepThin:true, style:'outline', levels:4, stroke:2, double:false, gap:0.1, ramp:'heat',
    cols:5, margin:1, ox:0.5, oy:0.5, dot:0.07, mark:'dot', dotScale:false, dotsInside:false, peaks:false, ink:'#111111', bg:'#ffffff' };
  // ---------- blur ----------
  function boxBlur(src, W, H, r) {
    if (r < 1) return src;
    const tmp = new Float32Array(W*H), out = new Float32Array(W*H), w = 2*r+1;
    for (let y=0;y<H;y++) { let acc = 0; const o = y*W;
      for (let x=-r;x<=r;x++) acc += src[o + Math.min(W-1, Math.max(0,x))];
      for (let x=0;x<W;x++) { tmp[o+x] = acc / w; acc += src[o + Math.min(W-1, x+r+1)] - src[o + Math.max(0, x-r)]; } }
    for (let x=0;x<W;x++) { let acc = 0;
      for (let y=-r;y<=r;y++) acc += tmp[Math.min(H-1, Math.max(0,y))*W + x];
      for (let y=0;y<H;y++) { out[y*W+x] = acc / w; acc += tmp[Math.min(H-1, y+r+1)*W + x] - tmp[Math.max(0, y-r)*W + x]; } }
    return out;
  }
  function gauss(src, W, H, sigma) {
    const r = Math.max(0, Math.round((Math.sqrt(4*sigma*sigma + 1) - 1) / 2));
    return boxBlur(boxBlur(boxBlur(src, W, H, r), W, H, r), W, H, r);
  }
  function rand(seed) { let s = seed >>> 0; return () => { s = (s*1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

  function chamfer(inside, W, H) {
    const d = new Float32Array(W*H), INF = 1e9, b = Math.SQRT2;
    for (let i=0;i<W*H;i++) d[i] = inside(i) ? INF : 0;
    const at = (x,y) => (x<0||y<0||x>=W||y>=H) ? 0 : d[y*W+x];
    for (let y=0;y<H;y++) for (let x=0;x<W;x++) { const i=y*W+x; if (!d[i]) continue;
      d[i] = Math.min(d[i], at(x-1,y)+1, at(x,y-1)+1, at(x-1,y-1)+b, at(x+1,y-1)+b); }
    for (let y=H-1;y>=0;y--) for (let x=W-1;x>=0;x--) { const i=y*W+x; if (!d[i]) continue;
      d[i] = Math.min(d[i], at(x+1,y)+1, at(x,y+1)+1, at(x+1,y+1)+b, at(x-1,y+1)+b); }
    let mx = 0; for (const v of d) if (v > mx) mx = v;
    for (let i=0;i<W*H;i++) d[i] /= mx || 1;
    return d;
  }
  // heat source for a region: flat blob (core 0) → peaks at the region's centre (core 1)
  function heatSource(inside, W, H, core) {
    const src = new Float32Array(W*H);
    const d = core > 0 ? chamfer(inside, W, H) : null;
    for (let i=0;i<W*H;i++) if (inside(i)) src[i] = d ? (1 - core) + core * Math.sqrt(d[i]) : 1;
    return src;
  }

  // ---------- heat field ----------
  const fieldCache = new Map();
  function field(st) {
    const key = [st.merge, st.blur, st.norm, st.vary, st.seed, st.keepThin, st.core].join('|');
    if (fieldCache.has(key)) return fieldCache.get(key);
    const { W, H, m, labels, comps, sw } = base;
    const sigma = st.blur * sw;
    const f = new Float32Array(W*H), peaks = [];
    const R = rand(st.seed * 7919);
    if (st.merge === 'merged') {
      const b = gauss(heatSource(i => m[i] === 1, W, H, st.core), W, H, sigma); let mx = 0; for (const v of b) mx = Math.max(mx, v);
      for (let i=0;i<W*H;i++) f[i] = b[i] / (mx || 1);
      for (const c of comps) { let best = -1, bi = 0; for (let i=0;i<W*H;i++) if (labels[i]===c.id && f[i]>best) { best=f[i]; bi=i; } peaks.push({ x: bi % W, y: (bi/W)|0, v: best }); }
    } else {
      let globalMax = 0; const parts = [];
      for (const c of comps) {
        const b = gauss(heatSource(i => labels[i] === c.id, W, H, st.core), W, H, sigma); let mx = 0, bi = 0; for (let i=0;i<W*H;i++) if (b[i] > mx) { mx = b[i]; bi = i; }
        parts.push({ b, mx, bi }); globalMax = Math.max(globalMax, mx);
      }
      for (const p of parts) {
        const w = 1 - st.vary * R();
        let div = st.norm ? p.mx : globalMax;
        // thin vessels blur away; lift their peak so they still clear the edge level
        if (!st.norm && st.keepThin) div = Math.min(globalMax, p.mx / 0.6);
        for (let i=0;i<W*H;i++) { const v = p.b[i] / div * w; if (v > f[i]) f[i] = v; }
        peaks.push({ x: p.bi % W, y: (p.bi/W)|0, v: p.mx / div * w });
      }
    }
    const res = { f, peaks };
    fieldCache.set(key, res);
    return res;
  }

  // ---------- marching squares → closed, smoothed loops ----------
  function contours(f, W, H, t) {
    const segs = [];
    const at = (x,y) => f[y*W+x];
    const lerp = (a,b) => (t - a) / (b - a);
    for (let y=0;y<H-1;y++) for (let x=0;x<W-1;x++) {
      const a = at(x,y), b = at(x+1,y), c = at(x+1,y+1), d = at(x,y+1);
      const idx = (a>=t?8:0)|(b>=t?4:0)|(c>=t?2:0)|(d>=t?1:0);
      if (idx === 0 || idx === 15) continue;
      // edge points keyed so neighbouring cells share them
      const T = ['h', x, y, x + lerp(a,b), y], Rr = ['v', x+1, y, x+1, y + lerp(b,c)],
            B = ['h', x, y+1, x + lerp(d,c), y+1], L = ['v', x, y, x, y + lerp(a,d)];
      const center = (a+b+c+d)/4 >= t;
      const table = { 1:[[L,B]], 2:[[B,Rr]], 3:[[L,Rr]], 4:[[Rr,T]], 5: center ? [[L,T],[Rr,B]] : [[L,B],[Rr,T]], 6:[[B,T]], 7:[[L,T]],
        8:[[T,L]], 9:[[T,B]], 10: center ? [[T,Rr],[B,L]] : [[T,L],[B,Rr]], 11:[[T,Rr]], 12:[[Rr,L]], 13:[[Rr,B]], 14:[[B,L]] };
      for (const [p,q] of table[idx]) segs.push([p,q]);
    }
    const k = p => p[0]+p[1]+','+p[2];
    const next = new Map();
    for (const s of segs) next.set(k(s[0]), s);
    const used = new Set(), loops = [];
    for (const s of segs) {
      const sk = k(s[0]); if (used.has(sk)) continue;
      const loop = []; let cur = s;
      while (cur && !used.has(k(cur[0]))) { used.add(k(cur[0])); loop.push([cur[0][3], cur[0][4]]); cur = next.get(k(cur[1])); }
      if (loop.length > 3) loops.push(loop);
    }
    return loops.map(l => chaikin(chaikin(l)));
  }
  function chaikin(pts) {
    const out = [];
    for (let i=0;i<pts.length;i++) { const p = pts[i], q = pts[(i+1) % pts.length];
      out.push([p[0]*0.75+q[0]*0.25, p[1]*0.75+q[1]*0.25], [p[0]*0.25+q[0]*0.75, p[1]*0.25+q[1]*0.75]); }
    return out;
  }
  const pathD = loops => loops.map(l => 'M' + l.map(p => p[0].toFixed(1)+' '+p[1].toFixed(1)).join('L') + 'Z').join('');

  // ---------- colour ----------
  const hex2rgb = h => [1,3,5].map(i => parseInt(h.slice(i,i+2), 16));
  function rampAt(name, t) {
    const r = RAMPS[name], x = Math.min(0.9999, Math.max(0, t)) * (r.length - 1), i = Math.floor(x), f = x - i;
    const a = hex2rgb(r[i]), b = hex2rgb(r[i+1]);
    return a.map((v, j) => Math.round(v + (b[j] - v) * f));
  }
  const rgb = c => `rgb(${c[0]},${c[1]},${c[2]})`;

  function smoothImage(st, f, W, H) {
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const g = c.getContext('2d'), im = g.createImageData(W, H);
    const lo = st.t0 * 0.6;
    for (let i=0;i<W*H;i++) {
      const v = f[i]; if (v <= lo) continue;
      const u = (v - lo) / (1 - lo), col = rampAt(st.ramp, u);
      const a = Math.min(1, (v - lo) / (st.t0 - lo + 1e-6));
      im.data[i*4] = col[0]; im.data[i*4+1] = col[1]; im.data[i*4+2] = col[2]; im.data[i*4+3] = Math.round(255 * Math.min(1, a) * 0.95);
    }
    g.putImageData(im, 0, 0);
    return c.toDataURL();
  }

  // ---------- compose SVG ----------
  function buildSVG(st, opts = {}) {
    const { W, H, P, sw, sh } = base;
    const { f, peaks } = field(st);
    const ink = opts.ink || st.ink, bg = opts.bg ?? st.bg, mono = !!opts.mono;
    const unit = sw / 100; // stroke & dot sizes in % of shape width
    let layers = '';

    const bandLevels = Array.from({ length: st.levels }, (_, i) => st.t0 + (1 - st.t0) * (i / st.levels) * 0.95);
    if (st.style === 'smooth' && !mono) {
      layers += `<image href="${smoothImage(st, f, W, H)}" x="0" y="0" width="${W}" height="${H}" preserveAspectRatio="none"/>`;
    } else if (st.style === 'bands' && !mono) {
      bandLevels.forEach((t, i) => layers += `<path d="${pathD(contours(f, W, H, t))}" fill="${rgb(rampAt(st.ramp, (i + 0.5) / st.levels))}" fill-rule="evenodd"/>`);
    } else if (st.style === 'isolines') {
      bandLevels.forEach((t, i) => layers += `<path d="${pathD(contours(f, W, H, t))}" fill="none" stroke="${ink}" stroke-width="${(st.stroke * unit * (i === 0 ? 1 : 0.6)).toFixed(2)}" stroke-linejoin="round"/>`);
    } else {
      const d0 = pathD(contours(f, W, H, st.t0));
      const fill = st.style === 'tinted' && !mono ? rgb(rampAt(st.ramp, 0.12)) : (mono && st.style !== 'outline' && st.style !== 'tinted' ? ink : 'none');
      layers += `<path d="${d0}" fill="${fill}" fill-rule="evenodd" stroke="${ink}" stroke-width="${(st.stroke * unit).toFixed(2)}" stroke-linejoin="round"/>`;
      if (st.double) layers += `<path d="${pathD(contours(f, W, H, Math.min(0.95, st.t0 + st.gap)))}" fill="none" stroke="${ink}" stroke-width="${(st.stroke * unit * 0.8).toFixed(2)}" stroke-linejoin="round"/>`;
    }

    // dot grid laid over the shape box
    if (st.dot > 0) {
      const cell = sw / st.cols, rows = Math.max(1, Math.round(sh / cell));
      const cy0 = P + (sh - rows * cell) / 2;
      for (let r = -st.margin; r < rows + st.margin + 1; r++) for (let c = -st.margin; c < st.cols + st.margin + 1; c++) {
        const x = P + (c + st.ox - 0.5) * cell, y = cy0 + (r + st.oy - 0.5) * cell;
        const xi = Math.round(x), yi = Math.round(y);
        const v = (xi>=0 && yi>=0 && xi<W && yi<H) ? f[yi*W+xi] : 0;
        if (st.dotsInside && v < st.t0) continue;
        const s = st.dot * cell * (st.dotScale ? 0.35 + 1.6 * Math.min(1, v) : 1);
        layers += mark(st.mark, x, y, s, ink);
      }
    }
    if (st.peaks) for (const p of peaks) if (p.v >= st.t0) {
      const r = sw * 0.035;
      layers += `<circle cx="${p.x}" cy="${p.y}" r="${r.toFixed(1)}" fill="none" stroke="${ink}" stroke-width="${(unit*0.9).toFixed(2)}"/><circle cx="${p.x}" cy="${p.y}" r="${(r*0.3).toFixed(1)}" fill="${ink}"/>`;
    }

    return layers;
  }
  function mark(kind, x, y, s, ink) {
    if (kind === 'ring') return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(s/2).toFixed(2)}" fill="none" stroke="${ink}" stroke-width="${(s*0.22).toFixed(2)}"/>`;
    if (kind === 'cross') { const h = s/2, w = (s*0.2).toFixed(2);
      return `<path d="M${(x-h).toFixed(1)} ${y.toFixed(1)}H${(x+h).toFixed(1)}M${x.toFixed(1)} ${(y-h).toFixed(1)}V${(y+h).toFixed(1)}" stroke="${ink}" stroke-width="${w}"/>`; }
    return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(s/2).toFixed(2)}" fill="${ink}"/>`;
  }
  let from=null;
  function setBase(){ // MASK → padded working mask + 4-connected regions (as the study's loadSource did)
    if(from===MASK) return; from=MASK; fieldCache.clear();
    const sw=WF,s=sw/MW,sh=Math.max(1,Math.round(MH*s)),P=Math.round(WF*.3),W=sw+2*P,H=sh+2*P,m=new Uint8Array(W*H);
    for(let y=0;y<sh;y++)for(let x=0;x<sw;x++){
      const X0=Math.floor(x/s),X1=Math.max(X0+1,Math.floor((x+1)/s)),Y0=Math.floor(y/s),Y1=Math.max(Y0+1,Math.floor((y+1)/s));
      let n=0,t=0;for(let Y=Y0;Y<Math.min(MH,Y1);Y++)for(let X=X0;X<Math.min(MW,X1);X++){t++;n+=MASK[Y*MW+X];}
      m[(y+P)*W+x+P]=t&&n*2>=t?1:0;}
    const labels=new Int32Array(W*H).fill(-1),comps=[];
    for(let i=0;i<W*H;i++){
      if(!m[i]||labels[i]>=0)continue;
      const id=comps.length,stack=[i];let n=0;labels[i]=id;
      while(stack.length){const k=stack.pop();n++;const x=k%W,y=(k/W)|0;
        for(const j of [x>0?k-1:-1,x<W-1?k+1:-1,y>0?k-W:-1,y<H-1?k+W:-1])if(j>=0&&m[j]&&labels[j]<0){labels[j]=id;stack.push(j);}}
      comps.push({id,n});}
    base={W,H,P,sw,sh,m,labels,comps:comps.filter(c=>c.n>sw*sh*.002)};
  }
  return { RAMPS, PRESETS, DEFAULTS,
    draw(st,ink,bg){ setBase(); if(fieldCache.size>36)fieldCache.clear(); return { layers: buildSVG(st,{ink,bg}), regions: base.comps.length, k: MW/base.sw, P: base.P }; } };
})();

/* ---------- controls (ids h_<key>) ---------- */
const H_PRE=([n,p])=>[n.toLowerCase(),(({ink,bg,seed,...d})=>d)(p)];
const H_DEF={...(({ink,bg,seed,...d})=>d)(HP.DEFAULTS),...H_PRE(['',HP.PRESETS['Sketch']])[1]};
const HUI=schemaControls({prefix:'h_',draw:'heat',defs:H_DEF,schema:[
  {title:'heat',presets:true,rows:[['merge','select','regions',[['region','each region its own blob'],['merged','merged']]],
    ['blur','range','blur',.01,.12,.005],['core','range','core',0,1,.05],['t0','range','edge level',.05,.8,.01],
    ['vary','range','vary',0,.8,.02],['norm','check','every region peaks at full heat'],['keepThin','check','lift thin regions to the edge level']]},
  {title:'style',rows:[['style','select','draw as',[['smooth','smooth heat'],['bands','bands'],['isolines','isolines'],['outline','outline'],['tinted','outline + tint']]],
    ['levels','range','levels',2,8,1],['stroke','range','stroke',.3,6,.1],['double','check','second outline inside'],['gap','range','gap',.03,.3,.01],
    ['ramp','select','colour ramp',Object.keys(HP.RAMPS)]]},
  {title:'dot grid',more:true,rows:[['dot','range','dot size',0,.4,.01],['cols','range','columns',3,20,1],['margin','range','margin',0,2,1],
    ['ox','range','offset x',0,1,.05],['oy','range','offset y',0,1,.05],['mark','select','mark',['dot','ring','cross']],
    ['dotScale','check','dot size reads the heat'],['dotsInside','check','only dots inside the shape'],['peaks',"check","mark each region's peak"]]},
]});
// 'Sketch' stays in HP.PRESETS only as the base the defaults are built from (H_DEF); it isn't offered as a preset
HUI.presets(Object.entries(HP.PRESETS).filter(([n])=>n!=='Sketch').map(H_PRE),p=>HUI.set({...H_DEF,...p}));
// The ladder steps the blur: sharp regions at the left, soft overlapping heat at the right.
const H_BLUR=[.5,.7,1,1.4,2,2.8];
function heatPanel(k,o){
  const s={...HP.DEFAULTS,...HUI.read(),seed:Math.max(1,o.seed|0),ink:o.fg,bg:o.bg};
  s.blur=+(s.blur*H_BLUR[k]).toFixed(4);
  const r=HP.draw(s,o.fg,o.bg),m=MW*.14,vb=[-m,-m,MW+2*m,MH+2*m].map(f1);
  return {count:r.regions,unit:'regions',vb:vb.join(' '),
    body:(o.invert?`<rect x="${vb[0]}" y="${vb[1]}" width="${vb[2]}" height="${vb[3]}" fill="${o.bg}"/>`:'')+
      `<g transform="scale(${r.k.toFixed(5)}) translate(${-r.P} ${-r.P})">${r.layers}</g>`};
}
registerMode({id:'heat',label:'heat',start:'heat',
  levels:()=>[0,1,2,3,4,5],
  step:{caption:()=>'softer, wider heat →',value:k=>`blur ×${H_BLUR[k]}`},
  panel:(k,o)=>heatPanel(k,o),
  sync(){const s=HUI.read(),show=(k,on)=>HUI.row(k).hidden=!on,ol=s.style==='outline'||s.style==='tinted';
    show('levels',s.style==='bands'||s.style==='isolines');show('double',ol);show('gap',ol&&s.double);
    show('stroke',s.style!=='smooth'&&s.style!=='bands');show('keepThin',s.merge==='region'&&!s.norm);
    show('ramp',s.style!=='outline'&&s.style!=='isolines');},
  fileTag:()=>'heat-'+$('h_style').value});
