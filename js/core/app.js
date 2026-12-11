/* ---------- state ---------- */
function opts(){
  const o={round:V('round'),gutter:V('gutter'),thr:V('thr'),hatchT:V('hatch'),
    sizecov:V('sizecov'),desp:V('desp'),noise:V('noise'),jitter:V('jitter'),
    drop:V('drop'),seed:V('seed')|0,stagger:V('stagger'),detail:V('detail'),
    symbols:$('symbols').value,levels:V('levels'),stroke:V('stroke'),gscale:V('gscale'),ground:V('ground'),
    tone:$('tone').value,gamma:V('gamma'),spread:V('spread'),angle:V('angle'),dlayout:$('dlayout').value,
    pattern:$('pattern').value,ldens:V('ldens'),lweight:V('lweight'),lmod:V('lmod'),lcut:V('lcut'),
    lsmooth:V('lsmooth'),lcx:V('lcx'),lcy:V('lcy'),langle:V('langle'),lamp:V('lamp'),lfreq:V('lfreq'),lsteps:V('lsteps'),lwall:V('lwall'),lcell:V('lcell'),lanchor:$('lanchor').checked,loutline:$('loutline').checked,lwrap:$('lwrap').checked&&$('shape').value==='model',lterr:V('lterr'),loct:V('loct'),lpole2:$('lpole2').checked,lcx2:V('lcx2'),lcy2:V('lcy2'),
    useHatch:$('useHatch').checked,diag:$('diag').checked,tmerge:$('tmerge').checked,tri:$('tri').checked,
    invert:$('invert').checked,ink:$('ink').value,paper:$('paper').value};
  o.fg=o.invert?o.paper:o.ink; o.bg=o.invert?o.ink:o.paper;
  return o;
}
const svgOf=(p,e)=>`<svg viewBox="${p.vb}" ${e||''} xmlns="http://www.w3.org/2000/svg">${p.body}</svg>`;
const controls=()=>[...document.querySelectorAll('aside input[id],aside select[id],aside textarea[id]')].filter(e=>e.type!=='file');
function readState(){const s={draw:DRAW,grid:MODE,sel:String(sel)};
  for(const e of controls()) s[e.id]=e.type==='checkbox'?(e.checked?'1':'0'):e.value;return s;}
function applyState(s){
  for(const e of controls()) if(s[e.id]!=null){if(e.type==='checkbox')e.checked=s[e.id]==='1';else e.value=s[e.id];
    if(e.tagName==='SELECT'&&e.selectedIndex<0&&DEFAULTS[e.id]!=null)e.value=DEFAULTS[e.id];} // a value an older version offered
  if(s.draw&&MODES[s.draw])DRAW=s.draw; if(s.grid)MODE=s.grid; if(s.sel!=null)sel=Math.max(0,Math.min(5,+s.sel|0));
  if($('shape').value==='image'||$('shape').value==='model') $('shape').value='heart';
  if(T3.includes($('tone').value)) $('tone').value='depth';
}
let DEFAULTS={};
function diffState(){const s=readState(),d={};for(const k in s)if(s[k]!==DEFAULTS[k])d[k]=s[k];return d;}
function setControl(id,v){const e=$(id);if(!e)return;if(e.type==='checkbox')e.checked=v===true||v===1||v==='1';else e.value=v;}
// a mode's own controls: those in groups that belong to it alone (shared tone, random and render are left out)
const ownControls=d=>controls().filter(e=>{const g=e.closest('.grp');return g&&g.dataset.draw===d;});
function resetOwn(d){for(const e of ownControls(d))if(DEFAULTS[e.id]!=null)setControl(e.id,DEFAULTS[e.id]);if(d==='tiles')MODE=DEFAULTS.grid;}
const modeState=d=>JSON.stringify([d==='tiles'?MODE:'',...ownControls(d).map(e=>e.type==='checkbox'?e.checked:e.value)]);

/* ---------- presets: one bar of thumbnails under the mode switch, for every mode ---------- */
// PSNAP[mode][i]: the mode's settings right after preset i was applied; the tile lights while they still match
const PSNAP={},PLAST={},PEXP={},PMAX=5;let PBAR=null,PNOW='';
const paperOf=()=>$('invert').checked?$('ink').value:$('paper').value;
function syncPresets(){
  const P=PRESETS[DRAW];$('presetGrp').hidden=!P;if(!P)return;
  const box=$('presets');
  if(PBAR!==DRAW){PBAR=DRAW;box.innerHTML='';
    P.list.forEach(([name,v],i)=>{const b=document.createElement('button');b.className='pt'+(isMine(v)?' mine':'');b.title=name;
      b.innerHTML=`<span class="pa"></span><span class="pn"></span>`+(isMine(v)?'<span class="px" role="button" title="delete this preset" aria-label="delete this preset">×</span>':'');
      b.querySelector('.pn').textContent=name;
      b.onclick=e=>{if(e.target.closest('.px')){e.stopPropagation();deleteMine(DRAW,i);return;}applyPreset(i);};box.appendChild(b);paintThumb(DRAW,i);});
    const add=document.createElement('button');add.className='pt padd';add.title='save the current settings as one of your presets (kept in this browser)';
    add.innerHTML='<span class="pa">+</span><span class="pn">save this</span>';add.onclick=()=>startSave(add);box.appendChild(add);}
  const snaps=PSNAP[DRAW]||{},cur=modeState(DRAW),hit=Object.keys(snaps).find(i=>snaps[i]===cur),
    on=hit!=null?+hit:-1,mod=on<0&&PLAST[DRAW]!=null?PLAST[DRAW]:-1;
  // the first few show; the rest fold behind "more", unless the lit one is among them
  const n=NBUILT[DRAW]??P.list.length,open=!!PEXP[DRAW]||(on>=PMAX&&on<n)||(mod>=PMAX&&mod<n);
  box.querySelectorAll('.pt:not(.padd)').forEach((b,i)=>{b.classList.toggle('on',i===on);b.classList.toggle('mod',i===mod);b.hidden=!open&&i>=PMAX&&i<n;
    b.title=P.list[i][0]+(i===mod?' · edited since you picked it: click to go back to the preset':'');});
  box.style.setProperty('--pbg',paperOf());
  $('pmore').hidden=n<=PMAX||(on>=PMAX&&on<n)||(mod>=PMAX&&mod<n);$('pmore').textContent=open?'fewer presets':`${n-PMAX} more preset${n-PMAX>1?'s':''}`;
  $('pstate').textContent=mod>=0?'edited':'';
  PNOW=on>=0?P.list[on][0]:mod>=0?P.list[mod][0]+', edited':'custom';
  const sp=document.querySelector('#slabel .sp');if(sp)sp.textContent=PNOW; // thumbnails can settle which preset this is after the draw
}
$('pmore').onclick=()=>{PEXP[DRAW]=!PEXP[DRAW];syncPresets();};

/* ---------- my presets: the current look saved under a name, per mode, kept in this browser ----------
   A saved preset holds every setting except the source (shape, image, model, tracing) and the data series, so it
   carries over to any shape. Applying one resets everything else to the defaults first, like a built-in preset. */
const NBUILT={},MINE_KEY='dwd-mine',isMine=v=>!!(v&&v.__mine);
const keepOut=e=>e.id==='data'||!!e.closest('#srcGrp'); // never saved, never touched by a saved preset
function mineStore(v){try{if(v===undefined)return JSON.parse(localStorage.getItem(MINE_KEY)||'{}');localStorage.setItem(MINE_KEY,JSON.stringify(v));}catch(e){return {};}}
function lookNow(){const s=readState(),o={};for(const e of controls())if(!keepOut(e)&&s[e.id]!==DEFAULTS[e.id])o[e.id]=s[e.id];
  if(DRAW==='tiles'&&MODE!==DEFAULTS.grid)o.grid=MODE;return o;}
function applyMine(v){for(const e of controls())if(!keepOut(e))setControl(e.id,v.s[e.id]??DEFAULTS[e.id]);MODE=v.s.grid||DEFAULTS.grid;}
function loadMine(){const st=mineStore();
  for(const d in PRESETS){const P=PRESETS[d];if(NBUILT[d]==null){NBUILT[d]=P.list.length;const base=P.apply;P.apply=v=>isMine(v)?applyMine(v):base(v);}
    P.list.length=NBUILT[d];for(const [name,s] of st[d]||[])P.list.push([name,{__mine:true,s}]);}}
function storeMine(d){const st=mineStore();st[d]=PRESETS[d].list.slice(NBUILT[d]).map(([n,v])=>[n,v.s]);mineStore(st);}
function rebuildPresets(d,from){ // tiles from index `from` on changed: forget their snapshots and redraw the bar
  const S=PSNAP[d]||{};for(const k in S)if(+k>=from)delete S[k];if(PLAST[d]!=null&&PLAST[d]>=from)PLAST[d]=null;
  delete PTH[d];PBAR=null;syncPresets();scheduleThumbs();}
function startSave(tile){
  const n=PRESETS[DRAW].list.length-NBUILT[DRAW]+1,inp=document.createElement('input');
  inp.type='text';inp.value=`my ${MODES[DRAW].label} ${n}`;inp.maxLength=32;inp.className='pname';inp.setAttribute('aria-label','preset name');
  const pn=tile.querySelector('.pn');pn.replaceWith(inp);inp.select();tile.classList.add('naming');
  let done=false;const finish=ok=>{if(done)return;done=true;const name=inp.value.trim();
    if(ok&&name){const P=PRESETS[DRAW],i=P.list.length;P.list.push([name,{__mine:true,s:lookNow()}]);storeMine(DRAW);
      rebuildPresets(DRAW,i);(PSNAP[DRAW]||(PSNAP[DRAW]={}))[i]=modeState(DRAW);PLAST[DRAW]=i;syncPresets();render();}
    else{inp.replaceWith(pn);tile.classList.remove('naming');}};
  inp.onkeydown=e=>{e.stopPropagation();if(e.key==='Enter')finish(true);else if(e.key==='Escape')finish(false);};
  inp.onblur=()=>finish(true);inp.onclick=e=>e.stopPropagation();}
function deleteMine(d,i){const P=PRESETS[d],[name]=P.list[i];P.list.splice(i,1);storeMine(d);rebuildPresets(d,i);render();
  const ps=$('pstate');ps.textContent=`deleted “${name}”`;clearTimeout(ps._ft);ps._ft=setTimeout(syncPresets,1600);}

/* Preset thumbnails: each preset drawn at a coarse ladder step with the current source and shared settings
   (tone, colours, random). One preset per tick: apply it, draw one panel, put every control back, all in one
   synchronous step so nothing in between sees the borrowed settings. Redrawn only when what they depend on changes. */
const PTH={};let PTJOB=0,PTTIMER=0;
function thumbKey(d){const s=readState();delete s.sel;delete s.draw;if(d==='tiles')delete s.grid;
  for(const e of ownControls(d))delete s[e.id];
  let h=0;for(let i=0;i<MASK.length;i+=53)h=(h*31+(MASK[i]>.5?1:0))|0; // the source itself, cheaply
  return JSON.stringify(s)+`|${MW}x${MH}|${h}`;}
function thumbOf(d,i){
  const P=PRESETS[d],m=MODES[d],saved=readState(),savedMode=MODE,savedSel=typeof FSEL==='number'?FSEL:0;let url=null;
  try{P.apply(P.list[i][1]);const st=(PSNAP[d]||(PSNAP[d]={}))[i]=modeState(d);if(PLAST[d]==null&&st===DEFSTATE[d])PLAST[d]=i;
    const o=opts();if(m.prepare)m.prepare(o);const L=m.levels(o),p=m.panel(L[Math.min(4,L.length-1)],o); // a coarse step: thumbnails are small
    url='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svgOf(p,'width="160" height="160"'));}
  catch(err){console.warn('preset thumbnail',d,i,err);}
  for(const e of controls())if(saved[e.id]!=null)setControl(e.id,saved[e.id]);
  MODE=savedMode;if(typeof FSEL==='number')FSEL=savedSel;
  return url;}
function paintThumb(d,i){if(DRAW!==d||PBAR!==d)return;const b=$('presets').children[i],u=PTH[d]&&PTH[d].url[i];
  if(b)b.querySelector('.pa').innerHTML=u?`<img alt="" src="${u}">`:'';}
function scheduleThumbs(){clearTimeout(PTTIMER);PTTIMER=setTimeout(makeThumbs,350);}
function makeThumbs(){
  const d=DRAW,P=PRESETS[d];if(!P)return;const key=thumbKey(d);
  if(PTH[d]&&PTH[d].key===key)return;
  const T=PTH[d]={key,url:PTH[d]?PTH[d].url:[]},job=++PTJOB;let i=0;
  const step=()=>{if(job!==PTJOB||DRAW!==d)return;
    if(VIEW_LOCK||drag){setTimeout(step,250);return;} // never while something on the stage is being dragged
    T.url[i]=thumbOf(d,i);paintThumb(d,i);
    if(++i<P.list.length)setTimeout(step,0);else syncPresets();};
  step();}
function applyPreset(i){const P=PRESETS[DRAW];commitHistory();FADE=true;P.apply(P.list[i][1]);
  (PSNAP[DRAW]||(PSNAP[DRAW]={}))[i]=modeState(DRAW);PLAST[DRAW]=i;HFORCE=true;render();}

/* ---------- undo / redo: snapshots of the whole recipe; slider drags settle into one step ---------- */
let HBASE=null,HTIMER=0,HFORCE=false;const HPAST=[],HNEXT=[];
const hsnap=()=>{const s=readState();delete s.sel;return JSON.stringify(s);};
function commitHistory(){clearTimeout(HTIMER);HTIMER=0;const cur=hsnap();
  if(HBASE!==null&&cur!==HBASE){HPAST.push(HBASE);if(HPAST.length>200)HPAST.shift();HNEXT.length=0;}HBASE=cur;syncUndo();}
function noteHistory(){
  if(HBASE===null){HBASE=hsnap();}
  else if(HFORCE){HFORCE=false;commitHistory();return;}
  else if(hsnap()!==HBASE){clearTimeout(HTIMER);HTIMER=setTimeout(commitHistory,450);}
  syncUndo();}
function syncUndo(){$('undo').disabled=!HPAST.length&&!HTIMER;$('redo').disabled=!HNEXT.length;}
function restore(str){
  const s=JSON.parse(str),prev=readState(),ch=k=>s[k]!==prev[k];
  for(const e of controls()) if(s[e.id]!=null)setControl(e.id,s[e.id]);
  if(MODES[s.draw])DRAW=s.draw; if(s.grid)MODE=s.grid;
  if(['shape','text','mup','mrx','mry','mrz','mlight'].some(ch)) buildFromShape();
  if(s.shape==='image'&&IMG&&(ch('shape')||ch('imgLight')||Object.keys(s).some(k=>k.startsWith('tr_')&&ch(k)))) buildFromImage(IMG.img,IMG.size);
  if(ch('data')) parseData();
  render();}
function undo(){commitHistory();if(!HPAST.length)return;HNEXT.push(HBASE);HBASE=HPAST.pop();restore(HBASE);syncUndo();}
function redo(){commitHistory();if(!HNEXT.length)return;HPAST.push(HBASE);HBASE=HNEXT.pop();restore(HBASE);syncUndo();}

/* ---------- folding settings groups: essentials open, fine-tuning (data-more) folded; choices are remembered ---------- */
const FOLD=(()=>{try{return JSON.parse(localStorage.getItem('dwd-fold'))||{};}catch(e){return {};}})();
const foldable=()=>[...document.querySelectorAll('aside .grp[data-key]')];
const isOpen=g=>g.dataset.key in FOLD?FOLD[g.dataset.key]:!g.hasAttribute('data-more');
function setFold(g,open){FOLD[g.dataset.key]=open;try{localStorage.setItem('dwd-fold',JSON.stringify(FOLD));}catch(e){}syncFolds();}
function syncFolds(){
  for(const g of foldable()){const open=isOpen(g),h=g.querySelector('.h');g.classList.toggle('shut',!open);h.querySelector('.fold').setAttribute('aria-expanded',open);
    // a folded group that hides edited settings gets a dot, so changes are never out of sight and mind
    const chg=!open&&[...g.querySelectorAll('input[id],select[id],textarea[id]')].some(e=>e.type!=='file'&&DEFAULTS[e.id]!=null&&(e.type==='checkbox'?(e.checked?'1':'0'):e.value)!==DEFAULTS[e.id]);
    g.classList.toggle('chg',chg);h.title=chg?'some settings in here differ from the defaults':'';
    const n=open?0:[...g.querySelectorAll('input,select,textarea')].filter(e=>!/^(file|hidden)$/.test(e.type)&&!e.closest('.h')&&!e.closest('[hidden]')).length;
    h.querySelector('.fc').textContent=n?String(n):'';}
  const vis=foldable().filter(g=>!g.hidden);$('foldAll').textContent=vis.some(g=>g.classList.contains('shut'))?'open all':'close all';
}
document.querySelectorAll('aside .grp:not([data-nofold])').forEach(g=>{
  const h=g.querySelector('.h');g.dataset.key=(g.dataset.draw||'all')+':'+h.textContent.trim();
  h.classList.add('fh');h.insertAdjacentHTML('beforeend','<button class="fold" aria-label="show or hide these settings"><span class="fc"></span></button>');
  h.addEventListener('click',e=>{if(e.target.closest('label,input,select'))return;setFold(g,!isOpen(g));});
});
$('foldAll').onclick=()=>{const vis=foldable().filter(g=>!g.hidden),open=vis.some(g=>g.classList.contains('shut'));
  for(const g of vis)FOLD[g.dataset.key]=open;try{localStorage.setItem('dwd-fold',JSON.stringify(FOLD));}catch(e){}syncFolds();};
const MODE_DESC={tiles:'a grid of symbols: each cell’s tone picks its mark',lines:'lines and contours that follow the tone',
  anchors:'the outline reduced to anchor points, links and nodes',heat:'regions blurred into heat, bands or isolines',
  slices:'the shape sliced into a stack of dot grids, seen in 3d',
  frames:'windows over the shape, each drawn its own way: a layout of the other modes'};

function syncUI(){
  document.querySelectorAll('#draw button').forEach(b=>b.classList.toggle('on',b.dataset.v===DRAW));
  document.querySelectorAll('#mode button').forEach(b=>b.classList.toggle('on',b.dataset.v===MODE));
  document.querySelectorAll('aside [data-draw]').forEach(e=>e.hidden=!e.dataset.draw.split(' ').includes(DRAW));
  document.querySelectorAll('aside [data-p]').forEach(e=>e.hidden=!e.dataset.p.split(' ').includes($('pattern').value));
  document.querySelectorAll('aside [data-tone]').forEach(e=>e.hidden=!e.dataset.tone.split(' ').includes($('tone').value));
  const sym=$('symbols').value,R=RAMPS[sym];
  document.querySelectorAll('aside [data-sym]').forEach(e=>e.hidden=sym==='geometric'||(e.dataset.sym==='ramp'&&R&&R.exact));
  $('textRow').hidden=$('shape').value!=='text';
  $('imgRow').hidden=$('shape').value!=='image';
  $('traceBox').hidden=$('shape').value!=='image';$('tr_more').hidden=!$('tr_on').checked;$('imgLight').closest('label').classList.toggle('off',$('tr_on').checked);
  const isModel=$('shape').value==='model';
  document.querySelectorAll('aside [data-src]').forEach(e=>e.hidden=!isModel||(e.dataset.p?e.hidden:false)); // data-p already applied above
  document.querySelectorAll('aside [data-pole2]').forEach(e=>{if(!$('lpole2').checked)e.hidden=true;});
  $('shape').querySelector('[value=model]').disabled=!MODEL;
  $('tone3d').querySelectorAll('option').forEach(e=>e.disabled=!isModel);
  if(!isModel&&T3.includes($('tone').value)) $('tone').value='depth';
  document.querySelectorAll('aside input[type=range]').forEach(e=>{
    const v=e.nextElementSibling; if(v) v.textContent=+e.step>=1?e.value:(+e.value).toFixed(2);});
  {const md=MODES[DRAW];if(md&&md.sync)md.sync();}
  $('drawHint').textContent=MODE_DESC[DRAW]||'';
  $('dropNote').hidden=OWN||/^(image|model)$/.test($('shape').value);
  syncPresets();syncFolds();
}
function drawRamp(o){
  const box=$('ramp'); box.innerHTML='';
  if(DRAW!=='tiles'||o.symbols==='geometric') return;
  const ramp=RAMPS[o.symbols],idxs=ramp.exact?ramp.map((_,i)=>i):[...Array(o.levels)].map((_,l)=>rampIndex(ramp,(l+1)/o.levels,o.levels));
  for(const idx of idxs) box.insertAdjacentHTML('beforeend',
    `<svg width="${ramp.exact?20:24}" height="${ramp.exact?20:24}" viewBox="0 0 24 24" style="background:${o.bg}">${glyph(ramp[idx],12,12,11,o,o.fg)}</svg>`);
}
function recipeText(){
  const d=diffState();delete d.sel;
  if(d.data) d.data=`[${DATA.length} values]`;
  const parts=Object.entries(d).map(([k,v])=>`${k}=${v}`);
  return parts.length?parts.join('  '):'defaults';
}
function writeHash(){const d=diffState();
  const q=new URLSearchParams(d).toString();
  history.replaceState(null,'',q?'#'+q:location.pathname+location.search);}

/* ---------- render ---------- */
let queued=false,FADE=false; // FADE: cross-fade the stage on the next draw (mode or preset change)
function render(){if(queued)return;queued=true;requestAnimationFrame(()=>{queued=false;draw();});}
function draw(){
  if(MODEL_DIRTY&&$('shape').value==='model') buildFromModel();
  syncUI();
  const o=opts(); UID=0; drawRamp(o);
  const mode=MODES[DRAW]||MODES[MODE_ORDER[0]];
  if(mode.prepare) mode.prepare(o);
  LEVELS=mode.levels(o);
  panels=LEVELS.map(l=>mode.panel(l,o));
  const lad=$('ladder'); lad.innerHTML='';
  // every step drawn the same (e.g. frames with no window drawn by another mode): fold the ladder to its caption
  const same=q=>{const ids=[...q.body.matchAll(/\sid="([^"]+)"/g)].map(m=>m[1]);let t=q.body; // ids differ per panel: number them in order
    ids.forEach((id,k)=>{t=t.split('"'+id+'"').join('"§'+k+'"').split('#'+id+')').join('#§'+k+')').split('#'+id+'"').join('#§'+k+'"');});return t;};
  const s0=same(panels[0]),flat=panels.every(q=>same(q)===s0); lad.classList.toggle('flat',flat);document.querySelector('.lcap').classList.toggle('flat',flat);
  $('lcap').textContent=mode.step?mode.step.caption(o):flat?'every step is the same here':'';
  const lv=i=>mode.step?mode.step.value(LEVELS[i],i,o):'';
  panels.forEach((p,i)=>{
    const el=document.createElement('div');
    el.className='card'+(i===sel?' sel':'');
    el.title='Show this variation';
    el.innerHTML=`<div class="art" style="background:${o.bg}">${svgOf(p)}</div>
      <div class="meta"><b>${i}</b><span>${p.count} ${p.unit}</span></div>${lv(i)?`<div class="lv">${lv(i)}</div>`:''}`;
    el.onclick=()=>{sel=i;render();};
    lad.appendChild(el);
  });
  const p=panels[sel];
  $('big').style.background=o.bg;
  $('view').innerHTML=svgOf(p);
  // crop the big view to the marks actually drawn (thumbnails and exports keep the full canvas)
  const sv=$('view').querySelector('svg'),bb=sv.getBBox(),m=Math.max(bb.width,bb.height)*.03;
  if(!VIEW_LOCK||!VIEW){ // a mode can hold the view still (e.g. while a window is being dragged)
  const [vx0,vy0,vw0,vh0]=p.vb.split(' ').map(Number);
  VIEW=bb.width>1&&bb.height>1?{x:Math.max(vx0,bb.x-m),y:Math.max(vy0,bb.y-m)}:{x:vx0,y:vy0};
  VIEW.w=bb.width>1?Math.min(vx0+vw0,bb.x+bb.width+m)-VIEW.x:vw0; VIEW.h=bb.height>1?Math.min(vy0+vh0,bb.y+bb.height+m)-VIEW.y:vh0;}
  sv.setAttribute('viewBox',`${VIEW.x} ${VIEW.y} ${VIEW.w} ${VIEW.h}`);
  if(mode.decorate) mode.decorate(sv,o); // marks shown only in the big view, never in exports
  $('sizes').style.background=o.bg;
  $('sizes').innerHTML=svgOf(p,'height="32"')+svgOf(p,'height="20"')+svgOf(p,'height="12"');
  { // the same panel reversed (ink and paper swapped), for the one-colour / reversed check
    const o2={...o,invert:!o.invert};o2.fg=o2.invert?o2.paper:o2.ink;o2.bg=o2.invert?o2.ink:o2.paper;
    const r=mode.panel(LEVELS[sel],o2);
    $('sizes').insertAdjacentHTML('beforeend',`<span class="rev" title="reversed" style="background:${o2.bg}">${svgOf(r,'height="32"')}</span>`);}
  { // status: the mode (strongest), the preset, then the canvas in mono
    const el=$('slabel');el.innerHTML='<b class="sm"></b><span class="sp"></span><span class="sd"></span>';
    el.children[0].textContent=mode.label;el.children[1].textContent=PRESETS[DRAW]?PNOW:'custom';el.children[2].textContent=`${MW}×${MH}`;}
  if(FADE){FADE=false;const v=$('view');v.classList.remove('fade');void v.offsetWidth;v.classList.add('fade');}
  fit(); writeHash(); noteHistory(); scheduleThumbs();
}
/* stage view: fitted by default; zoom (relative to fit) and pan are kept across redraws */
let Z=1,PX=0,PY=0; // PX/PY = offset of the art centre from the stage centre, in screen px
function fitScale(){ // breathing room: ~8% of the stage on each side, at least 32px; top and bottom
  // also clear the toolbar floating over the stage and the size previews at its foot (the same on both, so the art sits centred)
  const b=$('big'),sh=document.querySelector('.shead'),over=getComputedStyle(sh).position==='absolute'?sh.offsetHeight:0,
    foot=$('sizes').offsetHeight+34,px=Math.max(32,b.clientWidth*.08),py=Math.max(32,b.clientHeight*.08,over+16,foot+16);
  return Math.max(.01,Math.min((b.clientWidth-2*px)/VIEW.w,(b.clientHeight-2*py)/VIEW.h));}
function fit(){
  if(!VIEW) return;
  const b=$('big'),s=fitScale()*Z,w=VIEW.w*s,h=VIEW.h*s,st=$('view').style;
  st.width=w+'px';st.height=h+'px';
  st.left=(b.clientWidth/2+PX-w/2)+'px';st.top=(b.clientHeight/2+PY-h/2)+'px';
  $('zpct').textContent=Z===1&&!PX&&!PY?'fit':Math.round(Z*100)+'%';
  // stage panels belong to one mode (data-ui); the mode places its own after every fit
  document.querySelectorAll('#big [data-ui]').forEach(e=>{if(e.dataset.ui!==DRAW)e.hidden=true;});
  const md=MODES[DRAW];if(md&&md.place)md.place();
}
function zoomAt(nz,cx,cy){ // keep the point under (cx,cy) fixed while zooming
  const b=$('big');nz=Math.max(1,Math.min(24,nz));
  if(nz===1){Z=1;PX=PY=0;fit();return;}
  const ox=cx-b.clientWidth/2,oy=cy-b.clientHeight/2,k=nz/Z;
  PX=ox-(ox-PX)*k;PY=oy-(oy-PY)*k;Z=nz;fit();
}
const zoomCentre=f=>{const b=$('big');zoomAt(Z*f,b.clientWidth/2,b.clientHeight/2);};
new ResizeObserver(fit).observe($('big'));
$('big').addEventListener('wheel',e=>{if(e.target.closest('[data-ui]'))return;e.preventDefault();const r=$('big').getBoundingClientRect();
  zoomAt(Z*Math.exp(-e.deltaY*(e.ctrlKey?.01:.0018)),e.clientX-r.left,e.clientY-r.top);},{passive:false});
let drag=null;
$('big').addEventListener('pointerdown',e=>{if(e.button!==0||e.target.closest('#sizes,[data-ui]'))return;
  const md=MODES[DRAW];if(md&&md.pointerDown&&md.pointerDown(e,$('view').querySelector('svg')))return;
  drag={x:e.clientX,y:e.clientY,px:PX,py:PY};$('big').setPointerCapture(e.pointerId);$('big').classList.add('drag');});
$('big').addEventListener('pointermove',e=>{if(!drag)return;PX=drag.px+e.clientX-drag.x;PY=drag.py+e.clientY-drag.y;fit();});
const endDrag=()=>{drag=null;$('big').classList.remove('drag');};
$('big').addEventListener('pointerup',endDrag);$('big').addEventListener('pointercancel',endDrag);
$('big').addEventListener('dblclick',e=>{if(e.target.closest('[data-ui]'))return;Z=1;PX=PY=0;fit();});
$('zin').onclick=()=>zoomCentre(1.5);$('zout').onclick=()=>zoomCentre(1/1.5);
$('zpct').onclick=()=>{Z=1;PX=PY=0;fit();};
document.addEventListener('keydown',e=>{ // ⌘Z / ⇧⌘Z / ⌘Y, except where a text field has its own undo
  if(!(e.metaKey||e.ctrlKey)||e.altKey)return;const k=e.key.toLowerCase();if(k!=='z'&&k!=='y')return;
  const a=document.activeElement;if(a&&(a.tagName==='TEXTAREA'||(a.tagName==='INPUT'&&/^(text|number)$/.test(a.type))))return;
  e.preventDefault();if(k==='y'||e.shiftKey)redo();else undo();});
$('undo').onclick=undo;$('redo').onclick=redo;
document.addEventListener('keydown',e=>{
  if((e.metaKey||e.ctrlKey)&&!e.altKey&&e.key.toLowerCase()==='s'){e.preventDefault();$('dl').click();return;} // ⌘S: download the svg
  if(e.metaKey||e.ctrlKey||e.altKey||/^(INPUT|SELECT|TEXTAREA)$/.test(document.activeElement.tagName)||$('keys').open&&e.key!=='?'||$('recipeDlg').open)return;
  const k=e.key;
  if(k==='+'||k==='=')zoomCentre(1.5);else if(k==='-')zoomCentre(1/1.5);else if(k==='0'){Z=1;PX=PY=0;fit();}
  else if(/^[1-9]$/.test(k)&&MODE_ORDER[+k-1]){document.querySelector(`#draw [data-v="${MODE_ORDER[+k-1]}"]`).click();}
  else if(k==='ArrowRight'||k==='ArrowLeft'){e.preventDefault();sel=Math.max(0,Math.min(panels.length-1,sel+(k==='ArrowRight'?1:-1)));render();}
  else if(k==='e'||k==='E'){$('exp').click();}
  else if(k==='r'||k==='R'){e.preventDefault();openRecipe();}
  else if(k==='\\'){setSide(!document.body.classList.contains('noside'));}
  else if(k==='l'||k==='L'){setLadder(!document.body.classList.contains('noladder'));}
  else if(k==='d'||k==='D'){setDensity(!document.body.classList.contains('compact'));}
  else if(k==='?'){$('keys').open?$('keys').close():$('keys').showModal();}
});
/* side panel and density: per-viewer conveniences, remembered in this browser */
const pref=(k,v)=>{try{if(v===undefined)return localStorage.getItem(k);localStorage.setItem(k,v);}catch(e){return null;}};
function setSide(hide){document.body.classList.toggle('noside',hide);pref('dwd-side',hide?'hidden':'shown');
  $('sideBtn').title=(hide?'show':'hide')+' the side panel (\\)';$('sideBtn').setAttribute('aria-label',$('sideBtn').title);}
function setDensity(compact){document.body.classList.toggle('compact',compact);pref('dwd-density',compact?'compact':'guided');
  $('densBtn').textContent=compact?'guided':'compact';}
$('sideBtn').onclick=()=>setSide(!document.body.classList.contains('noside'));
function setLadder(hide){document.body.classList.toggle('noladder',hide);pref('dwd-ladder',hide?'hidden':'shown');
  const t=$('ladTog');t.textContent=hide?'show ↑':'hide ↓';t.title=(hide?'show':'hide')+' the resolutions (L)';t.setAttribute('aria-expanded',!hide);
  if(VIEW)fit();} // the drawing takes the room the ladder gave up
$('ladTog').onclick=()=>setLadder(!document.body.classList.contains('noladder'));
$('densBtn').onclick=()=>setDensity(!document.body.classList.contains('compact'));
$('keysBtn').onclick=()=>$('keys').showModal();$('keysClose').onclick=()=>$('keys').close();
$('keys').addEventListener('click',e=>{if(e.target===$('keys'))$('keys').close();}); // click outside the sheet
setSide(pref('dwd-side')==='hidden');setLadder(pref('dwd-ladder')==='hidden');setDensity(pref('dwd-density')==='compact');

/* a slider's value can be clicked and typed: Enter or leaving the field sets it, Escape keeps the old one */
document.addEventListener('click',e=>{const v=e.target.closest('aside .val,.fpanel .val'),r=v&&v.previousElementSibling;
  if(!r||r.type!=='range')return;
  const inp=document.createElement('input');inp.type='number';inp.className='vedit';inp.min=r.min;inp.max=r.max;inp.step=r.step;inp.value=r.value;
  inp.setAttribute('aria-label','exact value');v.hidden=true;v.after(inp);inp.focus();inp.select();
  const done=ok=>{if(!inp.isConnected)return;if(ok&&inp.value!==''&&isFinite(+inp.value)){r.value=inp.value;r.dispatchEvent(new Event('input',{bubbles:true}));}
    inp.remove();v.hidden=false;};
  inp.addEventListener('keydown',ev=>{if(ev.key==='Enter'){ev.preventDefault();done(true);}else if(ev.key==='Escape'){ev.stopPropagation();done(false);}});
  inp.addEventListener('blur',()=>done(true));});
$('toSettings').onclick=()=>document.querySelector('aside').scrollIntoView({behavior:'smooth',block:'start'});

/* ---------- export ---------- */
function exportSVG(){
  const p=panels[sel];
  return `<svg viewBox="${p.vb}" width="${MW}" height="${MH}" xmlns="http://www.w3.org/2000/svg"><!-- drawing with data | [${sel}] ${p.count} ${p.unit} | ${recipeText().replace(/--/g,'-')} -->${p.body}</svg>`;
}
function flash(id,msg){const b=$(id);b.dataset.t??=b.textContent;b.textContent=msg;clearTimeout(b._ft);b._ft=setTimeout(()=>b.textContent=b.dataset.t,1100);}
$('dl').onclick=()=>save(new Blob([exportSVG()],{type:'image/svg+xml'}),exportName('svg'));
function exportName(ext){const ts=new Date().toTimeString().slice(0,8).replace(/:/g,''),mode=MODES[DRAW];
  return `drawing-with-data-${mode.fileTag?mode.fileTag(opts()):DRAW}-l${sel}-s${V('seed')|0}-${ts}.${ext}`;}
function save(blob,name){const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),4000);}
$('dlpng').onclick=()=>{ // the export SVG drawn at twice its size on the paper colour
  const o=opts(),img=new Image(),url=URL.createObjectURL(new Blob([exportSVG()],{type:'image/svg+xml'}));
  img.onload=()=>{const c=document.createElement('canvas');c.width=MW*2;c.height=MH*2;const g=c.getContext('2d');
    g.fillStyle=o.bg;g.fillRect(0,0,c.width,c.height);g.drawImage(img,0,0,c.width,c.height);URL.revokeObjectURL(url);
    c.toBlob(b=>save(b,exportName('png')),'image/png');};
  img.src=url;};
$('copy').onclick=async()=>{await navigator.clipboard.writeText(exportSVG());flash('exp','copied svg');};
$('link').onclick=async()=>{await navigator.clipboard.writeText(location.href);flash('exp','copied link');};

/* ---------- the recipe: every setting that differs from the defaults, one per line; edit it or paste one in ---------- */
function recipeLines(){const d=diffState();delete d.sel;return Object.entries(d).map(([k,v])=>`${k}=${v}`).join('\n');}
function parseRecipe(t){ // accepts lines, a link, a #hash or a&b=c; unknown keys are reported, not applied
  t=t.trim();const h=t.indexOf('#');if(h>=0)t=t.slice(h+1);
  const known=new Set([...controls().map(e=>e.id),'draw','grid','sel']),s={},bad=[];
  for(const part of t.split(/[\n&]+|\s{2,}/)){const p=part.trim();if(!p)continue;const k=p.indexOf('=');
    if(k<1){bad.push(p);continue;}let key=p.slice(0,k).trim(),val=p.slice(k+1).trim();
    try{key=decodeURIComponent(key);val=decodeURIComponent(val.replace(/\+/g,' '));}catch(e){}
    if(known.has(key))s[key]=val;else bad.push(key);}
  return {s,bad};}
function openRecipe(){$('recipeText').value=recipeLines();$('recipeMsg').textContent='';$('recipeDlg').showModal();$('recipeText').focus();}
$('editRecipe').onclick=openRecipe;
$('recipeClose').onclick=()=>$('recipeDlg').close();
$('recipeCopy').onclick=async()=>{await navigator.clipboard.writeText($('recipeText').value);$('recipeMsg').textContent='copied';};
$('recipeApply').onclick=()=>{const {s,bad}=parseRecipe($('recipeText').value);
  commitHistory();const keepSrc=s.shape==null; // no shape in the recipe: keep the current source (an image or model can't travel in text)
  const base={...DEFAULTS};if(keepSrc)for(const e of controls())if(e.closest('#srcGrp')){const v=readState()[e.id];base[e.id]=v;}
  const src=keepSrc?$('shape').value:null;
  applyState({...base,...s});if(src)$('shape').value=src;
  FADE=true;HFORCE=true;buildFromShape();render();
  if(bad.length){$('recipeMsg').textContent=`applied · ignored: ${bad.slice(0,6).join(', ')}${bad.length>6?' …':''}`;}else $('recipeDlg').close();};
$('recipeText').addEventListener('keydown',e=>{if(e.key==='Enter'&&(e.metaKey||e.ctrlKey)){e.preventDefault();$('recipeApply').click();}});
$('recipeDlg').addEventListener('click',e=>{if(e.target===$('recipeDlg'))$('recipeDlg').close();});
{ // the export menu: opens under its button, closes on a pick, a click elsewhere or Escape
  const btn=$('exp'),menu=$('expMenu'),show=on=>{menu.hidden=!on;btn.setAttribute('aria-expanded',on);if(on)menu.querySelector('button').focus();};
  btn.onclick=e=>{e.stopPropagation();show(menu.hidden);};
  menu.addEventListener('click',e=>{if(e.target.closest('button'))show(false);});
  document.addEventListener('click',e=>{if(!menu.hidden&&!e.target.closest('.exp'))show(false);});
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!menu.hidden){show(false);btn.focus();}});
}

/* ---------- events ---------- */
$('draw').innerHTML=MODE_ORDER.map(id=>`<button data-v="${id}"${id===DRAW?' class="on"':''} title="${MODE_DESC[id]||''}">${MODES[id].label}</button>`).join('');
$('dice').onclick=()=>{$('seed').value=Math.floor(Math.random()*99999);render();};
/* A mode can name a start preset: the first time it is picked from the switch with its own settings untouched,
   that preset is applied (one undo step with the switch). Stored defaults never change, so old links still read the same. */
const DEFSTATE={},STARTED={};
function enterMode(d){const m=MODES[d],P=PRESETS[d];
  if(m.start==null||!P||STARTED[d]||modeState(d)!==DEFSTATE[d])return false;
  const i=P.list.findIndex(([n])=>n===m.start);if(i<0)return false;
  STARTED[d]=true;commitHistory();DRAW=d;P.apply(P.list[i][1]);
  (PSNAP[d]||(PSNAP[d]={}))[i]=modeState(d);PLAST[d]=i;HFORCE=true;return true;}
document.querySelectorAll('#draw button').forEach(b=>b.onclick=()=>{const d=b.dataset.v;if(d===DRAW)return;FADE=true;if(!enterMode(d))DRAW=d;render();});
document.querySelectorAll('#mode button').forEach(b=>b.onclick=()=>{MODE=b.dataset.v;render();});
document.querySelector('aside').addEventListener('input',e=>{
  const id=e.target.id;
  if(id==='file'||id==='csvFile') return;
  if(id==='shape'||id==='text'||/^m(up|rx|ry|rz|light)$/.test(id)) buildFromShape();
  if((id==='imgLight'||id.startsWith('tr_'))&&IMG&&$('shape').value==='image') buildFromImage(IMG.img,IMG.size);
  if(id==='data') parseData();
  render();
});
$('pick').onclick=()=>$('file').click();
$('tr_find').onclick=()=>{TR.reset();if(IMG&&$('shape').value==='image')buildFromImage(IMG.img,IMG.size);render();};
$('file').onchange=e=>{const f=e.target.files[0];if(!f)return;e.target.value='';OWN=true;useImageFile(f);};
function loadImageURL(url,svgText){
  const img=new Image();
  img.onload=()=>{IMG={img,size:svgText?svgSize(svgText):null};TR.reset();buildFromImage(IMG.img,IMG.size);
    $('shape').querySelector('[value=image]').disabled=false;$('shape').value='image';$('tone').value='lum';render();};
  img.src=url;
}
function svgSize(t){const vb=t.match(/viewBox\s*=\s*["']\s*[-\d.e]+[\s,]+[-\d.e]+[\s,]+([\d.e]+)[\s,]+([\d.e]+)/i);
  if(vb) return [+vb[1],+vb[2]];const w=t.match(/<svg[^>]*\swidth\s*=\s*["']([\d.]+)/i),h=t.match(/<svg[^>]*\sheight\s*=\s*["']([\d.]+)/i);
  return w&&h?[+w[1],+h[1]]:null;}
// A page that embeds this tool can hand it a source: postMessage({type:'dwd-source',kind:'image',url}).
window.addEventListener('message',e=>{const d=e.data;if(!d||d.type!=='dwd-source')return;
  if(d.kind==='image'&&typeof d.url==='string')loadImageURL(d.url,d.svg||null);});
$('pickModel').onclick=()=>$('modelFile').click();
function useModel(tris,name){ // triangles as a flat xyz array; the first model also sets up a wrapped-contour look
  const first=!MODEL;loadModel(tris,name);
  $('shape').querySelector('[value=model]').disabled=false;$('shape').value='model';
  if(first){DRAW='lines';STARTED.lines=true;$('tone').value='sh3';$('pattern').value='contours';$('lwrap').checked=true;$('lmod').value=0;$('loutline').checked=true;$('mry').value=30;$('mrx').value=20;}
  buildFromModel();OWN=true;
  $('modelHint').textContent=`${name} · ${MODEL.n.toLocaleString()} triangles`;
  Z=1;PX=PY=0;FADE=true;render();}
async function useModelFile(f){
  const hint=$('modelHint');hint.textContent=`reading ${f.name}…`;
  await new Promise(r=>setTimeout(r,20));
  try{
    const ext=f.name.split('.').pop().toLowerCase(),buf=await f.arrayBuffer();
    const tris=ext==='stl'?parseSTL(buf):ext==='glb'?parseGLB(buf):ext==='obj'?parseOBJ(new TextDecoder().decode(buf)):null;
    if(!tris) throw Error('unsupported format — use .stl, .glb or .obj');
    useModel(tris,f.name);
  }catch(err){hint.textContent='couldn’t load: '+err.message;console.warn(err);}
}
$('modelFile').onchange=e=>{const f=e.target.files[0];if(!f)return;e.target.value='';useModelFile(f);};
async function useImageFile(f){loadImageURL(URL.createObjectURL(f),/svg/.test(f.type)?await f.text():null);}

/* ---------- samples: a scanned-chart-style image (traced by colour) and a 3d knot ---------- */
function sampleChart(){ // a small coloured bar chart with a trend line, drawn on a canvas like a scan would arrive
  const W=900,H=600,c=document.createElement('canvas');c.width=W;c.height=H;const g=c.getContext('2d');
  g.fillStyle='#fbfaf6';g.fillRect(0,0,W,H);g.strokeStyle='#c9c6bd';g.lineWidth=2;
  for(let y=120;y<=520;y+=80){g.beginPath();g.moveTo(80,y);g.lineTo(840,y);g.stroke();}
  const v=[.35,.55,.48,.72,.9,.66,.8,.58],bw=62;
  v.forEach((h,i)=>{g.fillStyle=i%3===2?'#f2a93b':'#2f6fd6';g.fillRect(110+i*90,520-h*380,bw,h*380);});
  g.strokeStyle='#d8432f';g.lineWidth=14;g.lineJoin='round';g.beginPath();
  v.forEach((h,i)=>{const x=141+i*90,y=470-h*300;i?g.lineTo(x,y):g.moveTo(x,y);});g.stroke();
  return c.toDataURL('image/png');}
function sampleKnot(){ // a trefoil knot as a tube: a shape no outline can describe, so the 3d tones show
  const N=220,M=18,r=.42,C=u=>[(2+Math.cos(3*u))*Math.cos(2*u),(2+Math.cos(3*u))*Math.sin(2*u),Math.sin(3*u)*1.2];
  const ring=[];
  for(let i=0;i<N;i++){const u=i/N*2*Math.PI,p=C(u),q=C(u+1e-3),t=q.map((v,k)=>v-p[k]),tl=Math.hypot(...t),T=t.map(v=>v/tl);
    let up=[0,0,1];const d=T[2];let n=[up[0]-d*T[0],up[1]-d*T[1],up[2]-d*T[2]];const nl=Math.hypot(...n)||1;n=n.map(v=>v/nl);
    const b=[T[1]*n[2]-T[2]*n[1],T[2]*n[0]-T[0]*n[2],T[0]*n[1]-T[1]*n[0]];
    ring.push([...Array(M)].map((_,j)=>{const a=j/M*2*Math.PI,ca=Math.cos(a)*r,sa=Math.sin(a)*r;return [p[0]+n[0]*ca+b[0]*sa,p[1]+n[1]*ca+b[1]*sa,p[2]+n[2]*ca+b[2]*sa];}));}
  const out=[];
  for(let i=0;i<N;i++)for(let j=0;j<M;j++){const a=ring[i][j],b=ring[(i+1)%N][j],c=ring[(i+1)%N][(j+1)%M],d=ring[i][(j+1)%M];out.push(...a,...b,...c,...a,...c,...d);}
  return new Float32Array(out);}
document.querySelectorAll('[data-sample]').forEach(b=>b.onclick=()=>{
  if(b.dataset.sample==='knot'){useModel(sampleKnot(),'sample knot');$('mup').value='z';buildFromModel();render();return;}
  $('tr_on').checked=true;loadImageURL(sampleChart(),null);OWN=true;});

/* ---------- drop a file anywhere on the page: images and 3d models become the source ---------- */
let OWN=false; // the source is the user's own (or a sample they picked), so the "drop here" note can go
{let depth=0;const zone=$('dropZone'),isFile=e=>[...(e.dataTransfer?.types||[])].includes('Files');
  document.addEventListener('dragenter',e=>{if(!isFile(e))return;depth++;zone.hidden=false;});
  document.addEventListener('dragleave',e=>{if(!isFile(e))return;if(--depth<=0){depth=0;zone.hidden=true;}});
  document.addEventListener('dragover',e=>{if(isFile(e))e.preventDefault();});
  document.addEventListener('drop',e=>{if(!isFile(e))return;e.preventDefault();depth=0;zone.hidden=true;
    const f=e.dataTransfer.files[0];if(!f)return;
    if(/\.(stl|glb|obj)$/i.test(f.name))useModelFile(f);
    else if(/^image\//.test(f.type)){OWN=true;useImageFile(f);}
    else $('modelHint').textContent=`couldn’t use ${f.name}: drop an image or a .stl / .glb / .obj model`;});}
$('dropNote').onclick=()=>$('file').click();
$('csv').onclick=()=>$('csvFile').click();
$('csvFile').onchange=async e=>{const f=e.target.files[0];if(!f)return;
  const vals=(await f.text()).split(/\r?\n/).map(l=>l.split(/[,;\t]/).map(s=>s.trim()).filter(s=>s!==''&&isFinite(+s)).at(-1)).filter(v=>v!=null);
  $('data').value=vals.join(', ');parseData();render();e.target.value='';};
$('resample').onclick=()=>{$('data').value=randomWalk(Math.floor(Math.random()*99999));parseData();render();};

/* ---------- boot ---------- */
$('data').value=randomWalk(7);
DEFAULTS=readState();
loadMine();
// presets with no settings of their own are the defaults: snapshot them before any recipe from the URL is applied
for(const id in PRESETS){const i=PRESETS[id].list.findIndex(([,p])=>!Object.keys(p).length);if(i>=0){PSNAP[id]={[i]:modeState(id)};PLAST[id]=i;}}
for(const id of MODE_ORDER)DEFSTATE[id]=modeState(id);
if(location.hash.length>1){applyState(Object.fromEntries(new URLSearchParams(location.hash.slice(1))));STARTED[DRAW]=true;}
parseData();buildFromShape();draw();
