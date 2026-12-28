/* ---------- snelheid: zware zoekacties maar één keer per herberekening (de cache wordt bij elke renderAll gewist) ---------- */
{const _t=trCands;trCands=function(){if(arguments.length)return _t.apply(this,arguments);const k='~trCands';if(SC.has(k))return SC.get(k).slice();const r=_t.apply(this,arguments);SC.set(k,r);return r.slice()}}
{const _d=dupCands;dupCands=function(){const k='~dupCands';if(SC.has(k))return SC.get(k).slice();const r=_d.apply(this,arguments);SC.set(k,r);return r.slice()}}
/* een pdf maar één keer lezen: herkenning voor Revolut, bpost, BUX enz. krijgt dezelfde regels uit een kleine cache */
const PDFLC=new Map();
function pdfLKey(buf){try{const u=new Uint8Array(buf);let h=u.length;const st=Math.max(1,Math.floor(u.length/4096));for(let i=0;i<u.length;i+=st)h=(h*31+u[i])>>>0;return u.length+':'+h}catch(e){return''}}
/* kopie van de regels, met de kolommen erbij */
const pdfCp=L=>{const c=L.slice();if(L.cols)c.cols=L.cols;return c};
{const _pl=pdfLines;pdfLines=function(buf){const k=pdfLKey(buf);if(!k)return _pl.apply(this,arguments);if(PDFLC.has('l'+k))return PDFLC.get('l'+k).then(pdfCp);const p=Promise.resolve(_pl.call(this,buf.slice?buf.slice(0):buf));PDFLC.set('l'+k,p);if(PDFLC.size>12)PDFLC.delete(PDFLC.keys().next().value);p.catch(()=>PDFLC.delete('l'+k));return p.then(L=>Array.isArray(L)?pdfCp(L):L)}}
{const _bl=bpLayout;bpLayout=function(buf){const k=pdfLKey(buf);if(!k)return _bl.apply(this,arguments);if(PDFLC.has('b'+k))return PDFLC.get('b'+k).then(L=>L.slice());const p=Promise.resolve(_bl.call(this,buf.slice?buf.slice(0):buf));PDFLC.set('b'+k,p);if(PDFLC.size>12)PDFLC.delete(PDFLC.keys().next().value);p.catch(()=>PDFLC.delete('b'+k));return p.then(L=>Array.isArray(L)?L.slice():L)}}
