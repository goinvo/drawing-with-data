/* ---------- trace by colour: a source from scans, charts and annotated images ----------
   Pick the colours that carry the shape (found automatically, or toggled by hand); pixels of those hues
   become the mark, gaps are closed, specks removed, and the enclosed pocket can be filled in.
   The colour and mask helpers below are shared verbatim with the scan tracer study. */
const TR=(()=>{
  // ---------- colour helpers ----------
  function hsv(r, g, b) { r /= 255; g /= 255; b /= 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
    let h = 0; if (d) h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return [(h * 60 + 360) % 360, mx ? d / mx : 0, mx]; }
  const hueDist = (a, b) => { const d = Math.abs(a - b) % 360; return d > 180 ? 360 - d : d; };
  const hueName = h => h < 15 || h >= 345 ? 'red' : h < 40 ? 'orange' : h < 70 ? 'yellow' : h < 160 ? 'green' : h < 200 ? 'cyan' : h < 260 ? 'blue' : h < 300 ? 'purple' : 'magenta';
  const hex = c => '#' + c.map(v => Math.round(v).toString(16).padStart(2, '0')).join('');

  // ---------- binary-mask morphology (chamfer distance) ----------
  function dist(mask, W, H) { // distance from each pixel to the nearest set pixel
    const d = new Float32Array(W*H), b = Math.SQRT2;
    for (let i = 0; i < W*H; i++) d[i] = mask[i] ? 0 : 1e9;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y*W + x; if (!d[i]) continue; let v = d[i];
      if (x > 0) v = Math.min(v, d[i-1] + 1); if (y > 0) { v = Math.min(v, d[i-W] + 1); if (x > 0) v = Math.min(v, d[i-W-1] + b); if (x < W-1) v = Math.min(v, d[i-W+1] + b); } d[i] = v; }
    for (let y = H-1; y >= 0; y--) for (let x = W-1; x >= 0; x--) { const i = y*W + x; if (!d[i]) continue; let v = d[i];
      if (x < W-1) v = Math.min(v, d[i+1] + 1); if (y < H-1) { v = Math.min(v, d[i+W] + 1); if (x < W-1) v = Math.min(v, d[i+W+1] + b); if (x > 0) v = Math.min(v, d[i+W-1] + b); } d[i] = v; }
    return d;
  }
  const dilate = (m, W, H, r) => { if (r <= 0) return m; const d = dist(m, W, H), o = new Uint8Array(W*H); for (let i = 0; i < W*H; i++) o[i] = d[i] <= r ? 1 : 0; return o; };
  const erode = (m, W, H, r) => { if (r <= 0) return m; const inv = new Uint8Array(W*H); for (let i = 0; i < W*H; i++) inv[i] = m[i] ? 0 : 1;
    const d = dist(inv, W, H), o = new Uint8Array(W*H); for (let i = 0; i < W*H; i++) o[i] = d[i] > r ? 1 : 0; return o; };
  function components(m, W, H) {
    const lab = new Int32Array(W*H).fill(-1), comps = [];
    for (let i = 0; i < W*H; i++) { if (!m[i] || lab[i] >= 0) continue;
      const id = comps.length, st = [i], px = []; lab[i] = id;
      while (st.length) { const k = st.pop(); px.push(k); const x = k % W, y = (k / W) | 0;
        if (x > 0 && m[k-1] && lab[k-1] < 0) { lab[k-1] = id; st.push(k-1); } if (x < W-1 && m[k+1] && lab[k+1] < 0) { lab[k+1] = id; st.push(k+1); }
        if (y > 0 && m[k-W] && lab[k-W] < 0) { lab[k-W] = id; st.push(k-W); } if (y < H-1 && m[k+W] && lab[k+W] < 0) { lab[k+W] = id; st.push(k+W); } }
      comps.push(px); }
    return comps;
  }
  function keep(m, W, H, minPx, largestOnly) {
    const comps = components(m, W, H).filter(c => c.length >= minPx).sort((a, b) => b.length - a.length), o = new Uint8Array(W*H);
    for (const c of largestOnly ? comps.slice(0, 1) : comps) for (const k of c) o[k] = 1;
    return o;
  }
  function hullMask(m, W, H) {
    const pts = [];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y*W + x; if (m[i] && (x === 0 || !m[i-1] || x === W-1 || !m[i+1] || y === 0 || !m[i-W] || y === H-1 || !m[i+W])) pts.push([x + 0.5, y + 0.5]); }
    if (pts.length < 3) return new Uint8Array(W*H);
    pts.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const cr = (o, a, b) => (a[0]-o[0])*(b[1]-o[1]) - (a[1]-o[1])*(b[0]-o[0]), lo = [], up = [];
    for (const p of pts) { while (lo.length >= 2 && cr(lo[lo.length-2], lo[lo.length-1], p) <= 0) lo.pop(); lo.push(p); }
    for (const p of pts.reverse()) { while (up.length >= 2 && cr(up[up.length-2], up[up.length-1], p) <= 0) up.pop(); up.push(p); }
    const hull = lo.slice(0, -1).concat(up.slice(0, -1));
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
    g.beginPath(); hull.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](p[0], p[1])); g.closePath(); g.fill();
    const a = g.getImageData(0, 0, W, H).data, o = new Uint8Array(W*H); for (let i = 0; i < W*H; i++) o[i] = a[i*4+3] > 127 ? 1 : 0;
    return o;
  }
  let swatches=[]; // { hue, rgb, on }
  // the main hues of the image: peaks of a hue histogram over the saturated, bright-enough pixels
  function findColours(px,W,H,st){
    const bins=new Float64Array(72),sum=Array.from({length:72},()=>[0,0,0]);
    for(let i=0;i<px.length;i+=4){const [h,s,v]=hsv(px[i],px[i+1],px[i+2]);
      if(s>=st.minSat&&v>=st.minVal){const b=Math.floor(h/5)%72;bins[b]++;sum[b][0]+=px[i];sum[b][1]+=px[i+1];sum[b][2]+=px[i+2];}}
    const sm=bins.map((_,i)=>bins[(i+71)%72]*.5+bins[i]+bins[(i+1)%72]*.5),peaks=[];
    for(let i=0;i<72;i++)if(sm[i]>=sm[(i+71)%72]&&sm[i]>sm[(i+1)%72]&&sm[i]>W*H*.002)peaks.push(i);
    peaks.sort((a,b)=>sm[b]-sm[a]);
    swatches=[];
    for(const p of peaks.slice(0,5)){let n=0,acc=[0,0,0];for(const q of [p-1,p,p+1].map(q=>(q+72)%72)){n+=bins[q];acc=acc.map((v,j)=>v+sum[q][j]);}
      const rgb=acc.map(v=>v/n),[h]=hsv(...rgb);if(!swatches.some(w=>hueDist(w.hue,h)<12))swatches.push({hue:h,rgb,on:true});}
  }
  // pixels → mark: hue match on any chosen colour, close gaps, open specks, keep the big pieces, fill the pocket
  function mask(px,W,H,st){
    if(!swatches.length) findColours(px,W,H,st);
    const k=Math.max(W,H)/600,m=new Uint8Array(W*H),on=swatches.filter(s=>s.on);
    for(let i=0,p=0;i<W*H;i++,p+=4){const [h,s,v]=hsv(px[p],px[p+1],px[p+2]);
      if(px[p+3]>110&&s>=st.minSat&&v>=st.minVal&&on.some(w=>hueDist(h,w.hue)<=st.tol))m[i]=1;}
    let wall=erode(dilate(m,W,H,st.close*k),W,H,st.close*k);
    wall=dilate(erode(wall,W,H,st.open*k),W,H,st.open*k);
    wall=keep(wall,W,H,st.minArea/100*W*H,st.largest);
    if(st.fill){const hull=hullMask(wall,W,H),cav=new Uint8Array(W*H);
      for(let i=0;i<W*H;i++)cav[i]=hull[i]&&!wall[i]?1:0;
      const pocket=keep(erode(cav,W,H,.6*k),W,H,st.minArea/100*W*H,true);
      for(let i=0;i<W*H;i++)if(pocket[i])wall[i]=1;
      wall=erode(dilate(wall,W,H,1.5*k),W,H,1.5*k);}
    return wall;
  }
  return { mask, swatches:()=>swatches, reset(){swatches=[];}, hex };
})();
