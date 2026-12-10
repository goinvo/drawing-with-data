/* ---------- slices mode: the shape as a stack of dot-matrix slices ----------
   The source is inflated into a 3D dome (or a loaded 3D model is used as is), sliced front to back,
   and each slice drawn as a grid of dots in a turned, spread-out stack. The engine below is shared
   verbatim with the slices study. */
const SL=(()=>{
  let base=null, MESH=null; // base: { w, h, dist } of the source; MESH: { id, tris } of the loaded model
  const PRESETS = {
    'Slices (ref)':    { hollow:false, slices:5, cols:10, dot:0.95, exag:2.6, viewYaw:38, viewPitch:14, fade:0.6, alpha:0.85, frames:true, labels:'values', pad:0.8 },
    'Hollow chambers': { hollow:true, wall:0.1, slices:7, cols:16, dot:0.9, exag:2.2, viewYaw:38, viewPitch:14, fade:0.55, alpha:0.8, frames:true, labels:'index', pad:0.6 },
    'Imaging series':  { hollow:true, wall:0.09, slices:12, cols:22, dot:0.8, exag:1.8, viewYaw:40, viewPitch:16, fade:0.5, alpha:0.6, frames:true, labels:'mm', pad:0.4 },
    'Short axis':      { hollow:true, wall:0.11, mYaw:-20, mPitch:-62, mRoll:28, slices:8, cols:16, dot:0.9, exag:2.4, viewYaw:42, viewPitch:18, fade:0.55, alpha:0.8, frames:true, labels:'mm', pad:0.6 },
    'Inflated mark':   { model:'inflated', inflate:0.5, slices:6, cols:12, dot:0.92, exag:2.6, viewYaw:38, viewPitch:14, fade:0.6, alpha:0.85, frames:true, labels:'values', pad:0.8 },
    'Negative slices': { carve:true, carveYaw:38, carvePitch:14, hollow:false, slices:5, cols:18, dot:0.9, negative:true, margin:3, exag:1.6, viewYaw:38, viewPitch:14, fade:0.6, alpha:0.85, frames:true, labels:'values', pad:0.4 },
    'Negative squares': { carve:true, carveYaw:40, carvePitch:16, hollow:false, slices:6, cols:20, dot:0.86, shape:'square', negative:true, margin:3, exag:1.4, viewYaw:40, viewPitch:16, fade:0.55, alpha:0.8, frames:false, labels:'none' },
    'Solid slices':    { hollow:false, slices:5, cols:14, solid:true, exag:2.4, viewYaw:38, viewPitch:14, fade:0.6, alpha:0.85, frames:true, labels:'values', pad:0.6 },
    'Solid negative':  { carve:true, carveYaw:40, carvePitch:16, hollow:false, slices:6, cols:20, solid:true, negative:true, margin:3, exag:1.4, viewYaw:40, viewPitch:16, fade:0.55, alpha:0.85, frames:false, labels:'none' },
    'Assembled chambers': { model:'inflated', inflate:0.5, slices:4, cols:24, shape:'square', dot:0.86, assemble:true, assembleBy:'chamber', exag:2.2, viewYaw:38, viewPitch:14, carveYaw:38, carvePitch:14, fade:0.6, alpha:1, frames:true, labels:'index', pad:0.5 },
    'Assembled depth':  { hollow:false, slices:5, cols:22, shape:'square', dot:0.86, assemble:true, assembleBy:'front', exag:2.2, viewYaw:38, viewPitch:14, carveYaw:38, carvePitch:14, fade:0.6, alpha:1, frames:true, labels:'index', pad:0.5 },
    'Negative X-ray':  { carve:false, hollow:false, slices:10, cols:16, dot:0.92, negative:true, margin:1, exag:2, viewYaw:0, viewPitch:0, fade:0, alpha:0.3, frames:false, labels:'none' },
    'X-ray (front)':   { hollow:false, slices:10, cols:14, dot:0.92, exag:2, viewYaw:0, viewPitch:0, fade:0, alpha:0.3, frames:false, labels:'none' },
  };
  const DEFAULTS = { hollow:false, wall:0.1, inflate:0.5, mYaw:0, mPitch:0, mRoll:0,
    slices:5, cols:10, dot:0.95, sizeByDepth:false, shape:'circle', solid:false, negative:false, margin:1, carve:true, carveYaw:38, carvePitch:14, carveShape:'silhouette', carveFollow:false, assemble:false, assembleBy:'front', exag:2.6, viewYaw:38, viewPitch:14,
    fade:0.6, alpha:0.85, frames:true, pad:0.8, labels:'values', ink:'#111111', bg:'#f6f5f1' };
  // ---------- signed distance helpers (model units; x right, y up, z toward the viewer) ----------
  const len3 = (x,y,z) => Math.sqrt(x*x + y*y + z*z);
  function sdEllipsoid(px, py, pz, rx, ry, rz) {
    const k0 = len3(px/rx, py/ry, pz/rz), k1 = len3(px/(rx*rx), py/(ry*ry), pz/(rz*rz));
    return k0 * (k0 - 1) / (k1 || 1e-9);
  }
  function sdCapsule(px, py, pz, a, b, r) {
    const bax = b[0]-a[0], bay = b[1]-a[1], baz = b[2]-a[2], pax = px-a[0], pay = py-a[1], paz = pz-a[2];
    const h = Math.max(0, Math.min(1, (pax*bax + pay*bay + paz*baz) / (bax*bax + bay*bay + baz*baz)));
    return len3(pax - bax*h, pay - bay*h, paz - baz*h) - r;
  }
  const smin = (a, b, k) => { const h = Math.max(0, Math.min(1, 0.5 + 0.5*(b-a)/k)); return b + (a-b)*h - k*h*(1-h); };
  // ellipsoid rotated by theta (degrees, counter-clockwise in the front view) about its centre
  function ell(p, c, r, theta, shrink = 0) {
    const t = -theta * Math.PI/180, x = p[0]-c[0], y = p[1]-c[1];
    return sdEllipsoid(x*Math.cos(t) - y*Math.sin(t), x*Math.sin(t) + y*Math.cos(t), p[2]-c[2], r[0]-shrink, r[1]-shrink, r[2]-shrink);
  }

  // the source silhouette, inflated into a dome whose thickness follows the distance from its edge
  function inflatedSDF(p, st) {
    const { w, h, dist } = base, ax = w >= h ? 1 : w/h, ay = h >= w ? 1 : h/w;
    const x = Math.floor((p[0]/ax + 1) / 2 * w), y = Math.floor((1 - p[1]/ay) / 2 * h);
    if (x < 0 || y < 0 || x >= w || y >= h) return 1;
    const t = st.inflate * Math.sqrt(dist[y*w + x]);
    return dist[y*w + x] > 0 ? Math.abs(p[2]) - t : 1;
  }
  function rotMatrix(st) { // world → model rotation (inverse of turn · tilt · roll)
    const r = d => d * Math.PI/180, [a, b, c] = [r(st.mYaw), r(st.mPitch), r(st.mRoll)];
    const Ry = [[Math.cos(a),0,Math.sin(a)],[0,1,0],[-Math.sin(a),0,Math.cos(a)]];
    const Rx = [[1,0,0],[0,Math.cos(b),-Math.sin(b)],[0,Math.sin(b),Math.cos(b)]];
    const Rz = [[Math.cos(c),-Math.sin(c),0],[Math.sin(c),Math.cos(c),0],[0,0,1]];
    const mul = (A, B) => A.map(row => B[0].map((_, j) => row.reduce((s, v, k) => s + v*B[k][j], 0)));
    const M = mul(Ry, mul(Rx, Rz));
    return M[0].map((_, j) => M.map(row => row[j])); // transpose = inverse
  }

  // ---------- slice the volume into dot matrices (cached; the view doesn't change it) ----------
  const cache = new Map();
  function slices(st) {
    const key = ['model','hollow','wall','vessels','inflate','mYaw','mPitch','mRoll','slices','cols'].map(k => st[k]).join('|') + '|' + (MESH ? MESH.id : '');
    if (cache.has(key)) return cache.get(key);
    if (st.model === 'mesh' && MESH) { const r = meshSlices(st); cache.set(key, r); return r; }
    const Rm = rotMatrix(st), sdf = inflatedSDF;
    const f = (x, y, z) => sdf([Rm[0][0]*x + Rm[0][1]*y + Rm[0][2]*z, Rm[1][0]*x + Rm[1][1]*y + Rm[1][2]*z, Rm[2][0]*x + Rm[2][1]*y + Rm[2][2]*z], st);
    const B = 1.25, cell = 2*B / st.cols, n = st.cols;
    // depth range where there is tissue
    let z0 = Infinity, z1 = -Infinity;
    for (let z = -B; z <= B; z += 0.04) { let hit = false;
      for (let y = -B; y <= B && !hit; y += 0.06) for (let x = -B; x <= B; x += 0.06) if (f(x, y, z) < 0) { hit = true; break; }
      if (hit) { z0 = Math.min(z0, z); z1 = Math.max(z1, z); } }
    const K = st.slices, planes = [];
    for (let L = 0; L < K; L++) {
      const z = z1 - (L + 0.5) / K * (z1 - z0); // L = 0 is the front (anterior) slice
      const dots = [];
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
        const x = -B + (i + 0.5) * cell, y = B - (j + 0.5) * cell, v = f(x, y, z);
        if (v < 0) dots.push({ i, j, x, y, depth: -v });
      }
      planes.push({ z, dots });
    }
    const res = { planes, cell, B, z0, z1 };
    cache.set(key, res);
    return res;
  }
  function meshSlices(st) {
    // rotate the model into the slicing frame (model → world = turn · tilt · roll)
    const Rw = rotMatrix(st), R = Rw[0].map((_, j) => Rw.map(row => row[j]));
    const src = MESH.tris, t = new Float32Array(src.length);
    for (let i = 0; i < src.length; i += 3) { const x = src[i], y = src[i+1], z = src[i+2];
      t[i] = R[0][0]*x + R[0][1]*y + R[0][2]*z; t[i+1] = R[1][0]*x + R[1][1]*y + R[1][2]*z; t[i+2] = R[2][0]*x + R[2][1]*y + R[2][2]*z; }
    let z0 = Infinity, z1 = -Infinity; for (let i = 2; i < t.length; i += 3) { z0 = Math.min(z0, t[i]); z1 = Math.max(z1, t[i]); }
    const B = 1.25, n = st.cols, cell = 2*B / n, K = st.slices, planes = [], REACH = 0.3, reachRows = Math.ceil(REACH / cell);
    for (let L = 0; L < K; L++) {
      const z = z1 - (L + 0.5) / K * (z1 - z0);
      // triangle ∩ plane → 2D segments, bucketed by grid row
      const rows = Array.from({ length: n }, () => []);
      for (let i = 0; i < t.length; i += 9) {
        const pts = [];
        for (const [a, b] of [[0,3],[3,6],[6,0]]) {
          const da = t[i+a+2] - z || 1e-9, db = t[i+b+2] - z || 1e-9;
          if ((da < 0) !== (db < 0)) { const k = da / (da - db); pts.push([t[i+a] + (t[i+b]-t[i+a])*k, t[i+a+1] + (t[i+b+1]-t[i+a+1])*k]); }
        }
        if (pts.length !== 2) continue;
        const sg = [pts[0][0], pts[0][1], pts[1][0], pts[1][1]];
        const ja = Math.floor((B - Math.max(sg[1], sg[3])) / cell), jb = Math.floor((B - Math.min(sg[1], sg[3])) / cell);
        for (let j = Math.max(0, ja); j <= Math.min(n-1, jb); j++) rows[j].push(sg);
      }
      const near = j => { const out = []; for (let k = Math.max(0, j - reachRows); k <= Math.min(n-1, j + reachRows); k++) out.push(...rows[k]); return out; };
      const dots = [];
      for (let j = 0; j < n; j++) {
        const y = B - (j + 0.5) * cell;
        const xs = rows[j].filter(sg => (sg[1] > y) !== (sg[3] > y)).map(sg => sg[0] + (y - sg[1]) * (sg[2] - sg[0]) / (sg[3] - sg[1])).sort((a, b) => a - b);
        if (!xs.length) continue;
        const cand = near(j);
        for (let i = 0; i < n; i++) {
          const x = -B + (i + 0.5) * cell;
          let c = 0; while (c < xs.length && xs[c] < x) c++;
          if (c % 2 === 0) continue; // outside (even-odd rule)
          let dmin = REACH;
          for (const [ax, ay, bx, by] of cand) {
            const vx = bx - ax, vy = by - ay, h = Math.max(0, Math.min(1, ((x-ax)*vx + (y-ay)*vy) / (vx*vx + vy*vy || 1e-12)));
            dmin = Math.min(dmin, Math.hypot(x - ax - vx*h, y - ay - vy*h));
          }
          if (st.hollow && dmin > st.wall) continue;
          dots.push({ i, j, x, y, depth: dmin });
        }
      }
      planes.push({ z, dots });
    }
    return { planes, cell, B, z0, z1 };
  }
  // ---------- draw the stack ----------
  const f1 = v => v.toFixed(1), f4 = v => v.toFixed(4);
  const mixHex = (a, b, t) => { const A = [1,3,5].map(i => parseInt(a.slice(i,i+2),16)), B = [1,3,5].map(i => parseInt(b.slice(i,i+2),16));
    return '#' + A.map((v,i) => Math.round(v + (B[i]-v)*t).toString(16).padStart(2,'0')).join(''); };
  function cam(yawDeg, pitchDeg) {
    const a = yawDeg * Math.PI/180, b = pitchDeg * Math.PI/180;
    return { ex:[Math.cos(a), Math.sin(a)*Math.sin(b)], ey:[0, Math.cos(b)], ez:[Math.sin(a), -Math.cos(a)*Math.sin(b)] };
  }
  function buildSVG(st, opts = {}) {
    const { planes, cell, B, z1 } = slices(st), K = planes.length;
    const SC = 400, U = cell * SC; // px per model unit, px per grid cell
    const view = opts.view || [st.viewYaw, st.viewPitch], v = cam(view[0], view[1]);
    const ink = opts.ink || st.ink, bg = opts.bg ?? st.bg, mono = !!opts.mono;
    const frames = st.frames && !opts.noFrames;
    const P = (x, y, z) => [v.ex[0]*x + v.ey[0]*y + v.ez[0]*z, v.ex[1]*x + v.ey[1]*y + v.ez[1]*z];
    // shared frame over every plane's dots (plane coords: px right, py down)
    let i0 = Infinity, i1 = -Infinity, j0 = Infinity, j1 = -Infinity;
    for (const p of planes) for (const d of p.dots) { i0 = Math.min(i0, d.i); i1 = Math.max(i1, d.i); j0 = Math.min(j0, d.j); j1 = Math.max(j1, d.j); }
    // Assemble (regular slices): each plane keeps only the grid cells that, seen from the designed angle
    // (or the camera), land on the part of the shape that plane owns: its front-most (or deepest) tissue.
    // Together the planes then read as one clean shape silhouette at that angle, each holding a fragment.
    let assembled = null;
    if (!st.negative && st.assemble && isFinite(i0)) {
      const va = st.carveFollow ? v : cam(st.carveYaw, st.carvePitch);
      const pcx = -(i0 + i1 + 1) / 2 * U, pcy = -(j0 + j1 + 1) / 2 * U;
      const zds = planes.map(p => (z1 - p.z) * SC * st.exag), zm = (zds[0] + zds[K-1]) / 2;
      const owner = new Map();
      const order = st.assembleBy === 'back' ? planes.map((_, L) => K - 1 - L) : planes.map((_, L) => L); // L = 0 is the front slice
      for (const L of order) for (const d of planes[L].dots) { const key = d.i + ',' + d.j; if (!owner.has(key)) owner.set(key, L); }
      if (st.assembleBy === 'chamber') { // separate regions of the front outline, largest first, dealt out to the planes
        const left = new Set(owner.keys()), regions = [];
        for (const start of owner.keys()) { if (!left.has(start)) continue; const stack = [start], reg = []; left.delete(start);
          while (stack.length) { const k = stack.pop(); reg.push(k); const [ci, cj] = k.split(',').map(Number);
            for (const n of [(ci+1)+','+cj, (ci-1)+','+cj, ci+','+(cj+1), ci+','+(cj-1)]) if (left.has(n)) { left.delete(n); stack.push(n); } }
          regions.push(reg); }
        regions.sort((a, b) => b.length - a.length).forEach((reg, r) => reg.forEach(k => owner.set(k, r % K)));
      }
      const a = va.ex[0], b = va.ex[1], c = va.ey[0], e = va.ey[1], det = a*e - b*c;
      const Pa = (x, y, z) => [a*x + c*y + va.ez[0]*z, b*x + e*y + va.ez[1]*z];
      const back = (sx, sy, z) => { const X = sx - va.ez[0]*z, Y = sy - va.ez[1]*z; return [(X*e - Y*c) / det, (Y*a - X*b) / det]; };
      let sx0 = Infinity, sy0 = Infinity, sx1 = -Infinity, sy1 = -Infinity;
      for (const key of owner.keys()) { const [ci, cj] = key.split(',').map(Number);
        for (const [x, y] of [[ci, cj], [ci+1, cj+1], [ci+1, cj], [ci, cj+1]]) { const q = Pa(x*U + pcx, y*U + pcy, zm); sx0 = Math.min(sx0, q[0]); sy0 = Math.min(sy0, q[1]); sx1 = Math.max(sx1, q[0]); sy1 = Math.max(sy1, q[1]); } }
      assembled = zds.map((zd, L) => {
        let ri0 = Infinity, ri1 = -Infinity, rj0 = Infinity, rj1 = -Infinity;
        for (const [x, y] of [[sx0, sy0], [sx1, sy0], [sx0, sy1], [sx1, sy1]]) { const [px, py] = back(x, y, zd);
          ri0 = Math.min(ri0, Math.floor((px - pcx) / U) - 1); ri1 = Math.max(ri1, Math.ceil((px - pcx) / U) + 1); rj0 = Math.min(rj0, Math.floor((py - pcy) / U) - 1); rj1 = Math.max(rj1, Math.ceil((py - pcy) / U) + 1); }
        const cells = [];
        for (let j = rj0; j <= rj1; j++) for (let i = ri0; i <= ri1; i++) {
          const q = Pa((i + 0.5)*U + pcx, (j + 0.5)*U + pcy, zd), [mx, my] = back(q[0], q[1], zm);
          if (owner.get(Math.floor((mx - pcx) / U) + ',' + Math.floor((my - pcy) / U)) === L) cells.push({ i, j, depth: 1 });
        }
        return cells;
      });
      for (const cells of assembled) for (const d of cells) { i0 = Math.min(i0, d.i); i1 = Math.max(i1, d.i); j0 = Math.min(j0, d.j); j1 = Math.max(j1, d.j); }
    }
    const mg = st.negative ? st.margin : 0; // negative mode fills this many extra cells around the tissue
    i0 -= mg; j0 -= mg; i1 += mg; j1 += mg;
    const pad = st.pad * U, fx0 = i0*U - pad, fy0 = j0*U - pad, fx1 = (i1+1)*U + pad, fy1 = (j1+1)*U + pad;
    const cx = -(i0 + i1 + 1) / 2 * U, cy = -(j0 + j1 + 1) / 2 * U; // centre the stack
    let bx0 = Infinity, by0 = Infinity, bx1 = -Infinity, by1 = -Infinity;
    const grow = (x, y) => { bx0 = Math.min(bx0, x); by0 = Math.min(by0, y); bx1 = Math.max(bx1, x); by1 = Math.max(by1, y); };
    const out = [];
    // Negative + carve: rasterise the shape's tissue cells as seen from the carve angle, then drop
    // any fill dot (on any plane) that lands inside it, so the stack leaves a clean shape-shaped hole.
    let inHeart = () => false;
    if (st.negative && st.carve) {
      const vc = st.carveFollow ? v : cam(st.carveYaw, st.carvePitch);
      const Pc = (x, y, z) => [vc.ex[0]*x + vc.ey[0]*y + vc.ez[0]*z, vc.ex[1]*x + vc.ey[1]*y + vc.ez[1]*z];
      const zds = planes.map(p => (z1 - p.z) * SC * st.exag);
      let qx0 = Infinity, qy0 = Infinity, qx1 = -Infinity, qy1 = -Infinity;
      for (const zd of zds) for (const [x, y] of [[i0*U, j0*U], [(i1+1)*U, j0*U], [i0*U, (j1+1)*U], [(i1+1)*U, (j1+1)*U]]) {
        const q = Pc(x + cx, y + cy, zd); qx0 = Math.min(qx0, q[0]); qy0 = Math.min(qy0, q[1]); qx1 = Math.max(qx1, q[0]); qy1 = Math.max(qy1, q[1]); }
      const RES = 700, k = RES / Math.max(qx1 - qx0, qy1 - qy0), cw = Math.ceil((qx1 - qx0) * k) + 2, ch = Math.ceil((qy1 - qy0) * k) + 2;
      const cv = document.createElement('canvas'); cv.width = cw; cv.height = ch;
      const g = cv.getContext('2d'); g.fillStyle = '#000';
      // silhouette: the shape's front outline (all slices merged) placed at the middle depth;
      // volume: every slice's own cross-section at its own depth (smears when spread is large)
      const cells = [];
      if (st.carveShape === 'volume') planes.forEach((p, L) => p.dots.forEach(d => cells.push([d.i, d.j, zds[L]])));
      else { const zm = (zds[0] + zds[zds.length-1]) / 2, seen = new Set();
        for (const p of planes) for (const d of p.dots) { const key = d.i + ',' + d.j; if (!seen.has(key)) { seen.add(key); cells.push([d.i, d.j, zm]); } } }
      for (const [ci, cj, zd] of cells) {
        g.beginPath();
        [[ci, cj], [ci+1, cj], [ci+1, cj+1], [ci, cj+1]].forEach(([a, b], n) => { const q = Pc(a*U + cx, b*U + cy, zd); g[n ? 'lineTo' : 'moveTo']((q[0] - qx0) * k + 1, (q[1] - qy0) * k + 1); });
        g.closePath(); g.fill(); }
      const px = g.getImageData(0, 0, cw, ch).data;
      inHeart = (i, j, zd) => { const q = Pc((i + 0.5)*U + cx, (j + 0.5)*U + cy, zd), x = Math.round((q[0] - qx0) * k + 1), y = Math.round((q[1] - qy0) * k + 1);
        return x >= 0 && y >= 0 && x < cw && y < ch && px[(y*cw + x)*4 + 3] > 127; };
    }
    planes.forEach((p, L) => {
      const zd = (z1 - p.z) * SC * st.exag; // depth behind the front slice
      const o = P(cx, cy, zd), mtx = `matrix(${f4(v.ex[0])} ${f4(v.ex[1])} ${f4(v.ey[0])} ${f4(v.ey[1])} ${f1(o[0])} ${f1(o[1])})`;
      const t = K > 1 ? L / (K-1) : 0;
      const col = mono ? ink : mixHex(ink, bg === 'none' ? '#ffffff' : bg, st.fade * t);
      let g = '';
      if (frames) {
        g += `<rect x="${f1(fx0)}" y="${f1(fy0)}" width="${f1(fx1-fx0)}" height="${f1(fy1-fy0)}" fill="none" stroke="${ink}" stroke-opacity="0.7" stroke-width="1" vector-effect="non-scaling-stroke"/>`;
        if (st.labels !== 'none') {
          const mm = Math.round((p.z - z1) * 60); // treat the model as ~120 mm across
          const lbl = st.labels === 'index' ? String(L+1).padStart(2,'0') : st.labels === 'mm' ? `${mm} mm` : String(50 + L*25);
          g += `<text x="${f1(fx0)}" y="${f1(fy1 + U*0.7)}" font-family="ui-monospace, Menlo, monospace" font-size="${f1(Math.max(U*0.5, 14))}" fill="${ink}">${lbl}</text>`;
        }
        for (const [x, y] of [[fx0,fy0],[fx1,fy0],[fx0,fy1 + U],[fx1,fy1 + U]]) { const q = P(x + cx, y + cy, zd); grow(q[0], q[1]); }
      }
      let dots = '';
      const cells = []; // [i, j] of every cell drawn on this plane (used by the no-gutter outline)
      const mark = (i, j, r) => (cells.push([i, j]), st.solid ? '' : st.shape === 'square'
        ? `<rect x="${f1((i + 0.5) * U - r)}" y="${f1((j + 0.5) * U - r)}" width="${f1(2*r)}" height="${f1(2*r)}"/>`
        : `<circle cx="${f1((i + 0.5) * U)}" cy="${f1((j + 0.5) * U)}" r="${f1(r)}"/>`);
      if (st.negative) { // every grid cell in the frame that is NOT tissue
        const filled = new Set(p.dots.map(d => d.i + ',' + d.j));
        for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) if ((st.carve && st.carveShape === 'silhouette' || !filled.has(i + ',' + j)) && !inHeart(i, j, zd)) dots += mark(i, j, st.dot * U / 2);
        for (const [x, y] of [[i0*U, j0*U], [(i1+1)*U, j0*U], [i0*U, (j1+1)*U], [(i1+1)*U, (j1+1)*U]]) { const q = P(x + cx, y + cy, zd); grow(q[0], q[1]); }
      } else for (const d of (assembled ? assembled[L] : p.dots)) {
        dots += mark(d.i, d.j, st.dot * U / 2 * (st.sizeByDepth ? Math.max(0.35, Math.min(1, d.depth / 0.14)) : 1));
        const q = P((d.i + 0.5) * U + cx, (d.j + 0.5) * U + cy, zd); grow(q[0] - U, q[1] - U); grow(q[0] + U, q[1] + U);
      }
      if (st.solid) dots = `<path d="${cellOutline(cells, U)}"/>`;
      const op = mono ? 1 : st.alpha;
      g += `<g fill="${col}"${op < 1 ? ` fill-opacity="${op}"` : ''}>${dots}</g>`;
      out.push({ zd, svg: `<g transform="${mtx}">${g}</g>` });
    });
    const body = out.sort((a, b) => b.zd - a.zd).map(o => o.svg).join(''); // back slices first
    const m = U * 0.5, vx = bx0 - m, vy = by0 - m, vw = bx1 - bx0 + 2*m, vh = by1 - by0 + 2*m;
    const n = planes.reduce((s, p) => s + p.dots.length, 0);
    return { vb: `${f1(vx)} ${f1(vy)} ${f1(vw)} ${f1(vh)}`, body, n };
  }
  function cellOutline(cells, U) {
    const has = new Set(cells.map(([i, j]) => i + ',' + j)), out = new Map(), K = (x, y) => x + ',' + y;
    const add = (a, b) => { const k = K(...a); if (!out.has(k)) out.set(k, []); out.get(k).push(b); };
    for (const [i, j] of cells) { // clockwise edges wherever the neighbour is empty
      if (!has.has(i + ',' + (j-1))) add([i, j], [i+1, j]);
      if (!has.has((i+1) + ',' + j)) add([i+1, j], [i+1, j+1]);
      if (!has.has(i + ',' + (j+1))) add([i+1, j+1], [i, j+1]);
      if (!has.has((i-1) + ',' + j)) add([i, j+1], [i, j]);
    }
    let d = '';
    for (const [k0, list] of out) while (list.length) {
      let [x, y] = k0.split(',').map(Number), prev = null; const pts = [[x, y]];
      let next = list.pop();
      while (next) {
        const dir = [Math.sign(next[0] - x), Math.sign(next[1] - y)];
        if (prev && dir[0] === prev[0] && dir[1] === prev[1]) pts[pts.length - 1] = next; else pts.push(next); // merge straight runs
        prev = dir; [x, y] = next;
        const l = out.get(K(x, y)); if (!l || !l.length) break;
        if (l.length > 1) { // two ways on at a diagonal touch: take the right-hand turn so loops stay separate
          const rt = [-dir[1], dir[0]], idx = l.findIndex(p => Math.sign(p[0] - x) === rt[0] && Math.sign(p[1] - y) === rt[1]);
          next = l.splice(idx >= 0 ? idx : l.length - 1, 1)[0];
        } else next = l.pop();
      }
      if (pts.length > 2 && pts[pts.length-1][0] === pts[0][0] && pts[pts.length-1][1] === pts[0][1]) pts.pop();
      d += 'M' + pts.map(([px, py]) => f1(px * U) + ' ' + f1(py * U)).join('L') + 'Z';
    }
    return d;
  }
  let from=null,meshFrom=null;
  return { PRESETS, DEFAULTS,
    draw(st,ink,bg,useMesh){
      if(from!==MASK){from=MASK;const dist=new Float32Array(MW*MH);for(let i=0;i<dist.length;i++)dist[i]=DT[i]/(DTMAX||1);
        base={w:MW,h:MH,dist};cache.clear();}
      if(useMesh&&meshFrom!==MODEL){meshFrom=MODEL;MESH={id:Math.random().toString(36).slice(2),tris:MODEL.tris};}
      if(cache.size>40)cache.clear();
      return buildSVG({...st,model:useMesh?'mesh':'inflated'},{ink,bg}); } };
})();

/* ---------- controls (ids s_<key>) ---------- */
const S_PRE=([n,p])=>[n.toLowerCase(),(({ink,bg,seed,model,...d})=>d)(p)];
const S_DEF={...(({ink,bg,model,vessels,...d})=>d)(SL.DEFAULTS),...S_PRE(['',SL.PRESETS['Inflated mark']])[1]};
const SUI=schemaControls({prefix:'s_',draw:'slices',defs:S_DEF,schema:[
  {title:'volume',presets:true,rows:[['inflate','range','inflate',.1,.9,.02],['hollow','check','hollow (3D models)'],['wall','range','wall',.04,.2,.01],
    ['mYaw','range','turn',-90,90,1],['mPitch','range','tilt',-90,90,1],['mRoll','range','roll',-90,90,1]]},
  {title:'slices',rows:[['slices','range','slices',2,16,1],['cols','range','grid',5,32,1],['dot','range','dot size',.2,1.4,.02],
    ['shape','select','mark',['circle','square']],['sizeByDepth','check','dot size reads the depth'],['solid','check','solid (merge each slice into one shape)']]},
  {title:'negative',more:true,rows:[['negative','check','draw the empty cells instead'],['margin','range','margin',0,6,1],['carve','check','carve the shape out of the stack'],
    ['carveShape','select','carve with',[['silhouette','silhouette (clean)'],['volume','full volume (every slice)']]],
    ['assemble','check','assemble: each slice keeps its own piece'],['assembleBy','select','pieces by',[['front',"what's front-most"],['back',"what's deepest"],['chamber','one region each']]],
    ['carveYaw','range','reads from turn',-80,80,1],['carvePitch','range','reads from tilt',-60,60,1],['carveFollow','check','follow the view']]},
  {title:'view',more:true,rows:[['exag','range','spread',0,8,.1],['viewYaw','range','turn',-80,80,1],['viewPitch','range','tilt',-60,60,1],
    ['fade','range','fade back',0,.9,.05],['alpha','range','opacity',.15,1,.05],['frames','check','slice frames'],['pad','range','frame padding',0,2,.1],
    ['labels','select','labels',[['none','none'],['index','index'],['values','values (50, 75, 100…)'],['mm','slice depth (mm)']]]]},
]});
SUI.presets(Object.entries(SL.PRESETS).map(S_PRE),p=>SUI.set({...S_DEF,...p}));
// The ladder steps the grid: a fine dot matrix at the left, a coarse one at the right.
const S_COLS=[2,1.4,1,.75,.55,.4];
const slicesUseMesh=()=>$('shape').value==='model'&&!!MODEL;
registerMode({id:'slices',label:'slices',frameable:false,
  levels:()=>[0,1,2,3,4,5],
  step:{caption:()=>'coarser dot grid →',value:k=>`${Math.max(4,Math.round($('s_cols').value*S_COLS[k]))} columns`},
  panel(k,o){
    const s={...SL.DEFAULTS,...SUI.read(),ink:o.fg,bg:o.bg};
    s.cols=Math.max(4,Math.round(s.cols*S_COLS[k]));
    const r=SL.draw(s,o.fg,o.bg,slicesUseMesh());
    return {count:r.n,unit:'dots',vb:r.vb,body:r.body};},
  sync(){const s=SUI.read(),show=(k,on)=>SUI.row(k).hidden=!on,mesh=slicesUseMesh();
    show('inflate',!mesh);show('hollow',mesh);show('wall',mesh&&s.hollow);show('margin',s.negative);show('carve',s.negative);
    show('carveShape',s.negative&&s.carve);show('assemble',!s.negative);show('assembleBy',!s.negative&&s.assemble);
    const aim=(s.negative&&s.carve)||(!s.negative&&s.assemble);show('carveYaw',aim&&!s.carveFollow);show('carvePitch',aim&&!s.carveFollow);show('carveFollow',aim);
    show('pad',s.frames);show('labels',s.frames);show('sizeByDepth',!s.solid);show('dot',!s.solid);},
  fileTag:()=>'slices'});
