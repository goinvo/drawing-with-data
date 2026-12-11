/* ---------- modes ----------
   Each drawing mode registers itself here. The core owns the source, tone field, recipe,
   stage and export; a mode turns the current options into a ladder of panels.
   { id, label, levels(o) → level per panel, panel(level,o) → {count,unit,body,vb},
     prepare?(o) once per render, fileTag?(o) for download names,
   place?() after every stage fit (position stage panels marked data-ui="<id>"),
   start?: name of a preset applied the first time the mode is picked with its settings untouched } */
const MODES={},MODE_ORDER=[];
function registerMode(m){MODES[m.id]=m;MODE_ORDER.push(m.id);}
/* Presets: every mode lists its own in one place, shown in the preset bar under the mode switch.
   list: [[name, preset]...]; apply(preset) sets the mode's controls (the bar redraws and tracks edits). */
const PRESETS={};
function registerPresets(draw,list,apply){PRESETS[draw]={list,apply};}

/* Settings panels built from a schema, for modes ported from the studies. Every control gets the id
   <prefix><key>, so it lands in the URL recipe like the rest of the sidebar.
   schema: [{title, layer?, more? (starts folded), rows:[[key,'range',label,min,max,step] | [key,'check',label]
            | [key,'color',label] | [key,'select',label,[value | [value,text]...]]]}] */
function schemaControls({prefix,draw,schema,defs,before}){
  const esc=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/"/g,'&quot;');
  const row=([k,t,label,a,b,c])=>{const id=prefix+k,v=defs[k];
    if(t==='range') return `<div class="row"><span class="n">${label}</span><input type="range" id="${id}" min="${a}" max="${b}" step="${c}" value="${v}"><span class="val"></span></div>`;
    if(t==='check') return `<label class="chk"><input type="checkbox" id="${id}"${v?' checked':''}> ${label}</label>`;
    if(t==='color') return `<div class="row"><span class="n">${label}</span><input type="color" id="${id}" value="${v}"></div>`;
    const opts=a.map(o=>Array.isArray(o)?o:[o,o]).map(([val,txt])=>`<option value="${esc(val)}"${val===v?' selected':''}>${esc(txt)}</option>`).join('');
    return `<div class="row"><span class="n">${label}</span><select id="${id}">${opts}</select></div>`;};
  const html=schema.map(g=>`<div class="grp" data-draw="${draw}"${g.layer?` data-layer="${g.layer}"`:''}${g.more?' data-more':''}>
    <div class="h">${g.layer?`<label class="chk lay"><input type="checkbox" id="${prefix}${g.layer}"${defs[g.layer]?' checked':''}> ${g.title}</label>`:g.title}</div>
    ${g.rows.map(row).join('')}</div>`).join('');
  (before||$('tone').closest('.grp')).insertAdjacentHTML('beforebegin',html);
  const keys=schema.flatMap(g=>[...(g.layer?[g.layer]:[]),...g.rows.map(r=>r[0])]);
  return {keys,
    read(){const s={};for(const k of keys){const e=$(prefix+k);s[k]=e.type==='checkbox'?e.checked:e.type==='range'?+e.value:e.value;}return s;},
    set(s){for(const k of keys){if(!(k in s))continue;const e=$(prefix+k);if(e.type==='checkbox')e.checked=!!s[k];else e.value=s[k];}},
    row(k){const e=$(prefix+k);return e&&(e.closest('.row')||e.closest('.chk'));},
    presets(list,apply){registerPresets(draw,list,apply);}};
}
