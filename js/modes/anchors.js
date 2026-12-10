/* ---------- anchors mode: connect the dots ----------
   The outline reduced to its anchor points, then drawn as points, links, bars, key nodes, beams,
   fragments or stepped tiles. The drawing engine below is shared verbatim with the Anchor plot study. */
const AP=(()=>{
  let base=null; // { sw, sh, loops } of the shape being drawn
  const OFF = { pts:false, links:false, bars:false, fill:false, tiles:false, nodes:false, beams:false };
  const PALETTES = {
    'primary (NAC)': ['#29abe2', '#f26522', '#ffd400', '#e6007e'],
    'red/yellow/blue': ['#e03c31', '#f5c518', '#1f5bff'],
    'cool gradient': ['#3ec6ff', '#7b5cff', '#e0339a'],
    'warm gradient': ['#ffd400', '#f26522', '#e6007e'],
    'reds': ['#c8102e', '#ff5a5f', '#7a0015'],
  };
  const PRESETS = {
    'Plot (labels)':   { ...OFF, pts:true, links:true, eps:8, ptSize:2, ptMark:'dot', labels:'index', labelSize:2, linkMode:'outline', linkW:0.5, dotted:true },
    'Bars (spokes)':   { ...OFF, pts:true, bars:true, eps:9, ptSize:1, labels:'index', labelSize:1.7, barMode:'spokes', hub:'region', barW:7, barVary:0.7, barKeep:0.6 },
    'Bars (outline)':  { ...OFF, bars:true, eps:12, barMode:'outline', barW:9, barVary:0.5, barKeep:1 },
    'Fragments':       { ...OFF, fill:true, pts:true, eps:10, ptSize:0.9, fillShape:'poly', explode:0.12, rot:8, jitter:0.01, accent:'#1f5bff', fillOp:1 },
    'Stepped tiles':   { ...OFF, tiles:true, pts:true, eps:6, ptSize:0.8, labels:'none', tileCols:18, tileMode:'edge', tileGap:0.06 },
    'Snapped facets':  { ...OFF, fill:true, eps:14, snap:8, fillShape:'poly', explode:0.05, accent:'#111111', fillOp:1 },
    'NAC network':     { ...OFF, nodes:true, nodeN:6, nodeMethod:'spread', nodeSize:5, nodeMark:'dot', nodeColor:'palette', palette:'primary (NAC)', edges:true, edgeMode:'mst', extra:1, edgeW:1.8, eps:10 },
    'Media Lab beams': { ...OFF, nodes:true, nodeN:3, nodeMethod:'spread', nodeSize:6, nodeMark:'square', nodeColor:'ink', palette:'red/yellow/blue', edges:false, edgeMode:'ring', beams:true, beamW:0.7, beamOp:0.9, multiply:true, eps:10 },
    'Gradient bars':   { ...OFF, nodes:true, nodeN:4, nodeMethod:'spread', nodeSize:5, nodeMark:'dot', nodeColor:'ink', palette:'cool gradient', edges:true, edgeMode:'path', edgeW:4, gradient:true, eps:10 },
    'Flow wires':      { ...OFF, fill:true, fillOp:0.14, accent:'#8a7a5a', nodes:true, nodeN:10, nodeSize:1.8, nodeColor:'ink', edges:true, edgeMode:'mst', extra:3, edgeW:0.5, curve:'wire', bend:0.6, eps:10 },
    'Curved ring':     { ...OFF, nodes:true, nodeN:9, nodeMethod:'corners', nodeSize:2.5, nodeColor:'ink', edges:true, edgeMode:'ring', edgeW:1, curve:'arc', bend:0.35, eps:8 },
    'Constellation':   { ...OFF, nodes:true, nodeN:18, nodeSize:2.8, nodeColor:'ink', edges:true, edgeMode:'mst', extra:2, edgeW:0.7, eps:6 },
    'Chord pattern':   { ...OFF, links:true, pts:true, eps:5, linkMode:'chords', skip:3, linkW:0.5, ptSize:1, labels:'none' },
  };
  const DEFAULTS = { eps:8, snap:0, jitter:0, explode:0, rot:0, seed:5,
    pts:true, ptSize:1.2, ptMark:'dot', labels:'none', labelSize:2,
    links:false, linkMode:'outline', linkW:0.4, dotted:false,
    bars:false, barMode:'spokes', barW:8, barVary:0.5, barKeep:1,
    hub:'region', skip:3,
    fill:false, fillShape:'poly', fillOp:1,
    tiles:false, tileCols:16, tileMode:'edge', tileGap:0.06,
    curve:'straight', bend:0.35,
    nodes:false, nodeN:6, nodeMethod:'spread', nodeSize:4, nodeMark:'dot', nodeColor:'palette', palette:'primary (NAC)',
    edges:true, edgeMode:'mst', extra:1, edgeW:1.5, gradient:false,
    beams:false, beamW:0.6, beamOp:0.85, multiply:true,
    ink:'#111111', accent:'#1f5bff', bg:'#ffffff' };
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
    // split at the point farthest from the first point so both halves are open curves
    let far = 0, fd = 0; for (let i=0;i<loop.length;i++) { const d = Math.hypot(loop[i][0]-loop[0][0], loop[i][1]-loop[0][1]); if (d > fd) { fd = d; far = i; } }
    const A = rdp(loop.slice(0, far+1), eps), B = rdp(loop.slice(far).concat([loop[0]]), eps);
    return A.slice(0, -1).concat(B.slice(0, -1));
  }
  function rand(seed) { let s = seed >>> 0; return () => { s = (s*1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  const centroid = pts => pts.reduce((a,p) => [a[0]+p[0]/pts.length, a[1]+p[1]/pts.length], [0,0]);

  function anchors(st) {
    const R = rand(st.seed * 104729);
    const { sw, sh } = base, C = [sw/2, sh/2];
    const snapStep = st.snap > 0 ? sw / st.snap : 0;
    return base.loops.map(loop => {
      let pts = rdpClosed(loop, st.eps * sw / 400);
      pts = pts.map(([x,y]) => [x + (R()-0.5)*2*st.jitter*sw, y + (R()-0.5)*2*st.jitter*sw]);
      const c = centroid(pts), ang = (R()-0.5) * 2 * st.rot * Math.PI/180, cs = Math.cos(ang), sn = Math.sin(ang);
      const off = [(c[0]-C[0]) * st.explode, (c[1]-C[1]) * st.explode];
      pts = pts.map(([x,y]) => { const dx = x-c[0], dy = y-c[1]; return [c[0] + dx*cs - dy*sn + off[0], c[1] + dx*sn + dy*cs + off[1]]; });
      if (snapStep) {
        pts = pts.map(([x,y]) => [Math.round(x/snapStep)*snapStep, Math.round(y/snapStep)*snapStep])
          .filter((p, i, a) => i === 0 || p[0] !== a[i-1][0] || p[1] !== a[i-1][1]);
        if (pts.length > 1 && pts[0][0] === pts[pts.length-1][0] && pts[0][1] === pts[pts.length-1][1]) pts.pop();
      }
      return pts;
    }).filter(p => p.length >= 2);
  }

  function hull(pts) {
    const p = pts.slice().sort((a,b) => a[0]-b[0] || a[1]-b[1]);
    const cross = (o,a,b) => (a[0]-o[0])*(b[1]-o[1]) - (a[1]-o[1])*(b[0]-o[0]);
    const lo = [], up = [];
    for (const q of p) { while (lo.length >= 2 && cross(lo[lo.length-2], lo[lo.length-1], q) <= 0) lo.pop(); lo.push(q); }
    for (const q of p.slice().reverse()) { while (up.length >= 2 && cross(up[up.length-2], up[up.length-1], q) <= 0) up.pop(); up.push(q); }
    return lo.slice(0,-1).concat(up.slice(0,-1));
  }

  // edges for links/bars
  function edges(regions, mode, st) {
    const out = [];
    const all = regions.flat();
    let hubG = null;
    if (st.hub === 'apex') hubG = all.reduce((a,p) => p[1] > a[1] ? p : a, all[0]);
    if (st.hub === 'centre') hubG = centroid(all);
    for (const pts of regions) {
      const n = pts.length;
      if (mode === 'outline') for (let i=0;i<n;i++) out.push([pts[i], pts[(i+1)%n]]);
      else if (mode === 'spokes') { const h = hubG || centroid(pts); for (const p of pts) out.push([h, p]); }
      else { const k = Math.min(st.skip, Math.max(1, Math.floor(n/2))); for (let i=0;i<n;i++) out.push([pts[i], pts[(i+k)%n]]); }
    }
    return out;
  }

  // ---------- key nodes: reduce the anchors to a few, then connect them ----------
  function keyNodes(regions, st) {
    const all = [];
    regions.forEach((pts, r) => pts.forEach((p, i) => {
      const a = pts[(i - 1 + pts.length) % pts.length], b = pts[(i + 1) % pts.length];
      const t1 = Math.atan2(p[1]-a[1], p[0]-a[0]), t2 = Math.atan2(b[1]-p[1], b[0]-p[0]);
      let turn = Math.abs(t2 - t1); if (turn > Math.PI) turn = 2*Math.PI - turn;
      const scale = Math.sqrt(Math.min(Math.hypot(p[0]-a[0], p[1]-a[1]), Math.hypot(b[0]-p[0], b[1]-p[1])));
      all.push({ x:p[0], y:p[1], r, i, score: turn * scale });
    }));
    const N = Math.min(st.nodeN, all.length), pick = [];
    const d2 = (a,b) => (a.x-b.x)**2 + (a.y-b.y)**2;
    if (st.nodeMethod === 'centres') {
      // one node per region (its centre), then the apex, then spread the rest
      regions.forEach((pts, r) => { const c = centroid(pts); pick.push({ x:c[0], y:c[1], r, i:0 }); });
      pick.push(all.reduce((a,b) => b.y > a.y ? b : a));
      while (pick.length < N) { let best = null, bd = -1;
        for (const n of all) { const d = Math.min(...pick.map(q => d2(q, n))); if (d > bd) { bd = d; best = n; } }
        pick.push(best); }
      pick.length = Math.min(pick.length, Math.max(N, 2));
    } else if (st.nodeMethod === 'corners') {
      const minD = (base.sw * 0.09) ** 2;
      for (const n of all.slice().sort((a,b) => b.score - a.score)) {
        if (pick.length >= N) break;
        if (pick.every(q => d2(q, n) > minD)) pick.push(n);
      }
    } else {
      pick.push(all.reduce((a,b) => b.y > a.y ? b : a)); // start at the apex
      while (pick.length < N) {
        let best = null, bd = -1;
        for (const n of all) { const d = Math.min(...pick.map(q => d2(q, n))); if (d > bd) { bd = d; best = n; } }
        pick.push(best);
      }
    }
    pick.forEach((n, k) => n.c = k);
    return pick;
  }
  function nodeEdges(ns, st) {
    const E = [], d = (a,b) => Math.hypot(a.x-b.x, a.y-b.y), n = ns.length;
    if (n < 2) return E;
    if (st.edgeMode === 'region') {
      const by = {}; ns.forEach(q => (by[q.r] = by[q.r] || []).push(q));
      for (const g of Object.values(by)) { g.sort((a,b) => a.i - b.i); if (g.length === 2) E.push([g[0], g[1]]); else if (g.length > 2) g.forEach((q, i) => E.push([q, g[(i+1) % g.length]])); }
    } else if (st.edgeMode === 'ring') {
      const cx = ns.reduce((s,q) => s+q.x, 0)/n, cy = ns.reduce((s,q) => s+q.y, 0)/n;
      const o = ns.slice().sort((a,b) => Math.atan2(a.y-cy, a.x-cx) - Math.atan2(b.y-cy, b.x-cx));
      o.forEach((q, i) => { if (n > 2 || i === 0) E.push([q, o[(i+1) % n]]); });
    } else if (st.edgeMode === 'path') {
      const left = ns.slice(1), path = [ns[0]];
      while (left.length) { const cur = path[path.length-1]; let bi = 0; left.forEach((q, i) => { if (d(cur,q) < d(cur,left[bi])) bi = i; }); path.push(left.splice(bi, 1)[0]); }
      for (let i=0;i<path.length-1;i++) E.push([path[i], path[i+1]]);
    } else if (st.edgeMode === 'hub') {
      for (let i=1;i<n;i++) E.push([ns[0], ns[i]]);
    } else {
      const inT = [ns[0]], out = ns.slice(1);
      while (out.length) { let best = null, bl = Infinity, bi = 0;
        for (const a of inT) out.forEach((b, i) => { const l = d(a,b); if (l < bl) { bl = l; best = [a,b]; bi = i; } });
        E.push(best); inT.push(out.splice(bi, 1)[0]); }
    }
    if (st.edgeMode === 'mst' || st.edgeMode === 'path') {
      const has = new Set(E.map(([a,b]) => a.c < b.c ? a.c+'-'+b.c : b.c+'-'+a.c)), cand = [];
      for (let i=0;i<n;i++) for (let j=i+1;j<n;j++) if (!has.has(ns[i].c < ns[j].c ? ns[i].c+'-'+ns[j].c : ns[j].c+'-'+ns[i].c)) cand.push([ns[i], ns[j]]);
      cand.sort((p,q) => d(...p) - d(...q)).slice(0, st.extra).forEach(e => E.push(e));
    }
    return E;
  }
  // one connection as a path: straight, arc, S-curve or flow-diagram wire
  function edgeD(a, b, st, sign) {
    const ax = a[0] ?? a.x, ay = a[1] ?? a.y, bx = b[0] ?? b.x, by = b[1] ?? b.y;
    const dx = bx-ax, dy = by-ay, L = Math.hypot(dx,dy) || 1, nx = -dy/L, ny = dx/L, k = st.bend * L * sign;
    const P = (x,y) => f1(x)+' '+f1(y);
    if (st.curve === 'arc') return `M${P(ax,ay)}Q${P((ax+bx)/2 + nx*k, (ay+by)/2 + ny*k)} ${P(bx,by)}`;
    if (st.curve === 's') return `M${P(ax,ay)}C${P(ax+dx/3 + nx*k, ay+dy/3 + ny*k)} ${P(bx-dx/3 - nx*k, by-dy/3 - ny*k)} ${P(bx,by)}`;
    if (st.curve === 'wire') { const h = Math.max(Math.abs(dx), L*0.5) * st.bend * 1.4 * (dx < 0 ? -1 : 1);
      return `M${P(ax,ay)}C${P(ax+h, ay)} ${P(bx-h, by)} ${P(bx,by)}`; }
    return `M${P(ax,ay)}L${P(bx,by)}`;
  }
  let uid = 0;

  // ---------- SVG ----------
  const f1 = v => v.toFixed(1);
  const polyD = pts => 'M' + pts.map(p => f1(p[0])+' '+f1(p[1])).join('L') + 'Z';
  function bar(a, b, w) {
    const dx = b[0]-a[0], dy = b[1]-a[1], L = Math.hypot(dx,dy) || 1, nx = -dy/L*w/2, ny = dx/L*w/2;
    return polyD([[a[0]+nx,a[1]+ny],[b[0]+nx,b[1]+ny],[b[0]-nx,b[1]-ny],[a[0]-nx,a[1]-ny]]);
  }
  function insideAny(regions, x, y) {
    let inside = false;
    for (const pts of regions) for (let i=0, j=pts.length-1; i<pts.length; j=i++) {
      const [xi,yi] = pts[i], [xj,yj] = pts[j];
      if ((yi > y) !== (yj > y) && x < (xj-xi)*(y-yi)/(yj-yi) + xi) inside = !inside;
    }
    return inside;
  }
  function body(st, opts = {}) {
    const { sw, sh } = base;
    const regions = anchors(st);
    const ink = opts.ink || st.ink, accent = opts.mono ? ink : (opts.accent || st.accent), bg = opts.bg ?? st.bg;
    const u = sw / 100; // sizes are in % of shape width
    const R = rand(st.seed * 31337);
    let out = '';

    if (st.tiles) {
      const cell = sw / st.tileCols, g = cell * st.tileGap, cells = new Set();
      const mark = (x,y) => cells.add(Math.floor(x/cell) + ',' + Math.floor(y/cell));
      if (st.tileMode === 'anchors') regions.flat().forEach(p => mark(p[0], p[1]));
      else if (st.tileMode === 'edge') for (const [a,b] of edges(regions, 'outline', st)) {
        const n = Math.ceil(Math.hypot(b[0]-a[0], b[1]-a[1]) / (cell/4)) + 1;
        for (let i=0;i<=n;i++) mark(a[0]+(b[0]-a[0])*i/n, a[1]+(b[1]-a[1])*i/n);
      } else {
        const rows = Math.ceil(sh*1.4/cell);
        for (let r=-rows; r<rows*2; r++) for (let c=-st.tileCols; c<st.tileCols*2; c++) if (insideAny(regions, (c+0.5)*cell, (r+0.5)*cell)) cells.add(c+','+r);
      }
      let d = '';
      for (const k of cells) { const [c,r] = k.split(',').map(Number); d += `M${f1(c*cell+g/2)} ${f1(r*cell+g/2)}h${f1(cell-g)}v${f1(cell-g)}h${f1(g-cell)}Z`; }
      out += `<path d="${d}" fill="${ink}"/>`;
    }
    if (st.fill) {
      const d = regions.map(p => polyD(st.fillShape === 'hull' ? hull(p) : p)).join('');
      out += `<path d="${d}" fill="${accent}"${st.fillOp < 1 && !opts.mono ? ` fill-opacity="${st.fillOp}"` : ''}/>`;
    }
    if (st.bars) {
      let d = '';
      for (const [a,b] of edges(regions, st.barMode, st)) {
        const keep = R() < st.barKeep, w = st.barW * u * (1 - st.barVary * R());
        const sg = R() < 0.5 ? -1 : 1;
        if (!keep) continue;
        if (st.curve === 'straight') d += bar(a, b, w);
        else out += `<path d="${edgeD(a, b, st, sg)}" fill="none" stroke="${ink}" stroke-width="${f1(w)}"/>`;
      }
      if (d) out += `<path d="${d}" fill="${ink}"/>`;
    }
    if (st.links) {
      const d = edges(regions, st.linkMode, st).map(([a,b]) => edgeD(a, b, st, R() < 0.5 ? -1 : 1)).join('');
      const w = st.linkW * u;
      out += `<path d="${d}" fill="none" stroke="${ink}" stroke-width="${f1(w)}"${st.dotted ? ` stroke-dasharray="${f1(w*0.01)} ${f1(w*3)}" stroke-linecap="round"` : ''}/>`;
    }
    if (st.pts) {
      const s = st.ptSize * u; let i = 0;
      for (const pts of regions) for (const [x,y] of pts) {
        i++;
        if (st.ptMark === 'dot') out += `<circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(s/2)}" fill="${ink}"/>`;
        else if (st.ptMark === 'ring') out += `<circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(s/2)}" fill="${bg === 'none' ? 'none' : bg}" stroke="${ink}" stroke-width="${f1(s*0.2)}"/>`;
        else if (st.ptMark === 'square') out += `<rect x="${f1(x-s/2)}" y="${f1(y-s/2)}" width="${f1(s)}" height="${f1(s)}" fill="${ink}"/>`;
        else out += `<path d="M${f1(x-s/2)} ${f1(y)}h${f1(s)}M${f1(x)} ${f1(y-s/2)}v${f1(s)}" stroke="${ink}" stroke-width="${f1(s*0.18)}"/>`;
        if (st.labels !== 'none' && !opts.noLabels) {
          const idx = String(i).padStart(2, '0'), co = `${(x/sw).toFixed(2)},${(y/sw).toFixed(2)}`;
          const t = st.labels === 'index' ? idx : st.labels === 'coord' ? co : `${idx} ${co}`;
          out += `<text x="${f1(x + s*0.9)}" y="${f1(y - s*0.6)}" font-family="ui-monospace, Menlo, monospace" font-size="${f1(st.labelSize*u)}" fill="${ink}">${t}</text>`;
        }
      }
    }
    if (st.nodes || st.beams) {
      const ns = keyNodes(regions, st), E = nodeEdges(ns, st), pal = PALETTES[st.palette];
      const colOf = q => opts.mono ? ink : pal[q.c % pal.length];
      const nodeCol = q => st.nodeColor === 'ink' || opts.mono ? ink : colOf(q);
      const id = 'g' + (uid++);
      if (st.beams) {
        // each beam: a wedge that starts at a node and fans out toward a connected node
        const bE = E.length ? E : nodeEdges(ns, { ...st, edgeMode:'ring' });
        let g = '';
        bE.forEach(([a,b], k) => {
          const [s, t] = k % 2 ? [b, a] : [a, b];
          const dx = t.x-s.x, dy = t.y-s.y, L = Math.hypot(dx,dy) || 1, w = L * st.beamW / 2, nx = -dy/L*w, ny = dx/L*w;
          g += `<path d="M${f1(s.x)} ${f1(s.y)}L${f1(t.x+nx)} ${f1(t.y+ny)}L${f1(t.x-nx)} ${f1(t.y-ny)}Z" fill="${colOf(s)}"${opts.mono ? '' : ` fill-opacity="${st.beamOp}"`}/>`;
        });
        out += `<g${st.multiply && !opts.mono ? ' style="isolation:isolate"' : ''}>${g.replace(/<path /g, st.multiply && !opts.mono ? '<path style="mix-blend-mode:multiply" ' : '<path ')}</g>`;
      }
      if (st.nodes && st.edges) {
        let defs = '';
        E.forEach(([a,b], k) => {
          let stroke = ink;
          if (st.gradient && !opts.mono) {
            defs += `<linearGradient id="${id}_${k}" gradientUnits="userSpaceOnUse" x1="${f1(a.x)}" y1="${f1(a.y)}" x2="${f1(b.x)}" y2="${f1(b.y)}"><stop offset="0" stop-color="${colOf(a)}"/><stop offset="1" stop-color="${colOf(b)}"/></linearGradient>`;
            stroke = `url(#${id}_${k})`;
          }
          out += `<path d="${edgeD(a, b, st, k % 2 ? 1 : -1)}" fill="none" stroke="${stroke}" stroke-width="${f1(st.edgeW * u)}" stroke-linecap="round"/>`;
        });
        if (defs) out = `<defs>${defs}</defs>` + out;
      }
      if (st.nodes && st.nodeSize > 0) for (const q of ns) {
        const s = st.nodeSize * u, c = nodeCol(q);
        if (st.nodeMark === 'square') out += `<rect x="${f1(q.x-s/2)}" y="${f1(q.y-s/2)}" width="${f1(s)}" height="${f1(s)}" fill="${c}"/>`;
        else if (st.nodeMark === 'ring') out += `<circle cx="${f1(q.x)}" cy="${f1(q.y)}" r="${f1(s*0.4)}" fill="${bg === 'none' ? 'none' : bg}" stroke="${c}" stroke-width="${f1(s*0.2)}"/>`;
        else out += `<circle cx="${f1(q.x)}" cy="${f1(q.y)}" r="${f1(s/2)}" fill="${c}"/>`;
      }
    }
    return { out, n: regions.flat().length };
  }
  return { PALETTES, PRESETS, DEFAULTS, OFF,
    draw(loops, W, H, st, ink, bg, accent) { base = { sw: W, sh: H, loops }; uid = 0; return body(st, { ink, bg, accent }); } };
})();

/* ---------- controls: built from a schema so every one lands in the recipe as a_<key> ---------- */
const A_DEF={...(({ink,bg,...d})=>d)(AP.DEFAULTS),eps:8,pts:true,ptSize:1.6,links:true,linkW:.5,nodeColor:'ink',useAccent:false,accent:'#1f5bff'};
const A_SCHEMA=[
  {title:'anchors',rows:[['eps','range','simplify',.5,40,.5],['snap','range','snap grid',0,24,1],['jitter','range','jitter',0,.08,.002],
    ['explode','range','explode',0,.4,.01],['rot','range','rotate ±',0,30,1]],presets:true},
  {title:'points',layer:'pts',rows:[['ptSize','range','size',.3,5,.1],['ptMark','select','mark',['dot','ring','square','cross']],
    ['labels','select','labels',[['none','none'],['index','index'],['coord','coordinates'],['both','index + coords']]],['labelSize','range','label size',1,5,.1]]},
  {title:'thin links',layer:'links',rows:[['linkMode','select','connect',[['outline','outline order'],['spokes','spokes to hub'],['chords','chords (skip n)']]],
    ['linkW','range','weight',.1,2,.05],['dotted','check','dotted']]},
  {title:'key nodes',layer:'nodes',rows:[['nodeN','range','nodes',2,24,1],['nodeMethod','select','pick by',[['spread','spread (farthest)'],['corners','sharpest corners'],['centres','region centres + apex']]],
    ['nodeSize','range','node size',0,10,.25],['nodeMark','select','node mark',['dot','square','ring']],['nodeColor','select','colour',['ink','palette']],
    ['palette','select','palette',Object.keys(AP.PALETTES)],['edges','check','draw connections'],
    ['edgeMode','select','connect',[['mst','shortest tree'],['region','per region outline'],['ring','ring around centre'],['path','nearest-neighbour path'],['hub','spokes to hub']]],
    ['extra','range','extra links',0,6,1],['edgeW','range','line width',.2,8,.1],['gradient','check','gradient lines (node colours)']]},
  {title:'beams',layer:'beams',rows:[['beamW','range','spread',.1,1.5,.05],['beamOp','range','opacity',.2,1,.05],['multiply','check','multiply where beams overlap']]},
  {title:'bars',layer:'bars',rows:[['barMode','select','connect',[['outline','outline order'],['spokes','spokes to hub'],['chords','chords (skip n)']]],
    ['barW','range','width',1,30,.5],['barVary','range','width vary',0,1,.05],['barKeep','range','keep',.1,1,.05]]},
  {title:'connections',more:true,rows:[['curve','select','line shape',[['straight','straight'],['arc','arc'],['s','S-curve'],['wire','wire (flow diagram)']]],
    ['bend','range','bend',0,1.2,.05],['hub','select','hub',[['region',"each region's centre"],['apex','shape apex'],['centre','shape centre']]],['skip','range','chord skip',2,7,1]]},
  {title:'fragments',layer:'fill',rows:[['fillShape','select','shape',[['poly','anchor polygon'],['hull','convex hull']]],['fillOp','range','opacity',.1,1,.05],
    ['useAccent','check','own fill colour (otherwise ink)'],['accent','color','fill']]},
  {title:'stepped tiles',layer:'tiles',rows:[['tileCols','range','columns',4,40,1],['tileMode','select','tiles on',[['edge','outline path'],['fill','filled area'],['anchors','anchor cells only']]],
    ['tileGap','range','gap',0,.4,.02]]},
];
const A_KEYS=A_SCHEMA.flatMap(g=>[...(g.layer?[g.layer]:[]),...g.rows.map(r=>r[0])]);
(()=>{
  const esc=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/"/g,'&quot;');
  const row=([k,t,label,a,b,c])=>{const id='a_'+k,v=A_DEF[k];
    if(t==='range') return `<div class="row"><span class="n">${label}</span><input type="range" id="${id}" min="${a}" max="${b}" step="${c}" value="${v}"><span class="val"></span></div>`;
    if(t==='check') return `<label class="chk"><input type="checkbox" id="${id}"${v?' checked':''}> ${label}</label>`;
    if(t==='color') return `<div class="row"><span class="n">${label}</span><input type="color" id="${id}" value="${v}"></div>`;
    const opts=a.map(o=>Array.isArray(o)?o:[o,o]).map(([val,txt])=>`<option value="${esc(val)}"${val===v?' selected':''}>${esc(txt)}</option>`).join('');
    return `<div class="row"><span class="n">${label}</span><select id="${id}">${opts}</select></div>`;};
  const html=A_SCHEMA.map(g=>`<div class="grp" data-draw="anchors"${g.layer?` data-layer="${g.layer}"`:''}${g.more?' data-more':''}>
    <div class="h"><span class="ix"></span>${g.layer?`<label class="chk lay"><input type="checkbox" id="a_${g.layer}"${A_DEF[g.layer]?' checked':''}> ${g.title}</label>`:g.title}</div>
    ${g.rows.map(row).join('')}</div>`).join('');
  $('tone').closest('.grp').insertAdjacentHTML('beforebegin',html);
  const apply=p=>{const {ink,bg,accent,...rest}=p,own=accent&&accent.toLowerCase()!=='#111111';
    const s={...A_DEF,...rest,...(own?{accent,useAccent:true}:{})};
    for(const k of A_KEYS){const e=$('a_'+k);if(e.type==='checkbox')e.checked=!!s[k];else e.value=s[k];}};
  registerPresets('anchors',[['simple outline',{}],...Object.entries(AP.PRESETS).map(([n,p])=>[n.toLowerCase(),p])],apply);
})();
function anchorOpts(o){
  const s={...AP.DEFAULTS};
  for(const k of A_KEYS){const e=$('a_'+k);s[k]=e.type==='checkbox'?e.checked:e.type==='range'?+e.value:e.value;}
  s.seed=Math.max(1,o.seed|0); return s;
}
// The ladder runs from many anchor points to few; with key nodes on it also steps the node count.
const A_EPS=[.4,.6,1,1.5,2.2,3.2],A_NODES=[2.4,1.6,1,.7,.5,.35];
function anchorPanel(k,o,s=anchorOpts(o)){
  s={...s,eps:Math.max(.5,s.eps*A_EPS[k]),nodeN:Math.max(2,Math.round(s.nodeN*A_NODES[k]))};
  const r=AP.draw(maskLoops(1),MW,MH,s,o.fg,o.bg,s.useAccent?s.accent:o.fg);
  const D=Math.max(MW,MH),m=D*((s.labels!=='none'&&s.pts)||s.curve!=='straight'||s.beams||s.explode>0?.2:.06);
  return {count:r.n,unit:'points',vb:`${f1(-m)} ${f1(-m)} ${f1(MW+2*m)} ${f1(MH+2*m)}`,
    body:(o.invert?`<rect x="${f1(-m)}" y="${f1(-m)}" width="${f1(MW+2*m)}" height="${f1(MH+2*m)}" fill="${o.bg}"/>`:'')+r.out};
}
registerMode({id:'anchors',label:'anchors',
  levels:()=>[0,1,2,3,4,5],
  step:{caption:()=>'simpler outline, fewer points →',
    value:k=>{const e=$('a_eps').value*A_EPS[k];return `simplify ${Math.max(.5,e).toFixed(1)}`+($('a_nodes').checked?` · ${Math.max(2,Math.round($('a_nodeN').value*A_NODES[k]))} nodes`:'');}},
  panel:(k,o)=>anchorPanel(k,o),
  sync:()=>document.querySelectorAll('aside [data-layer]').forEach(g=>g.classList.toggle('off',!$('a_'+g.dataset.layer).checked)),
  fileTag:()=>'anchors'});
