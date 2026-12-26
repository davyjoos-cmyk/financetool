/* ---------- rekeningnummer in de bestandsnaam (bv. BE52…-EX-2026-339.pdf) gebruiken als het bestand het zelf niet vermeldt ---------- */
function inIban(name){const m=String(name||'').toUpperCase().replace(/[\s_.-]+/g,' ').match(/\b([A-Z]{2}\d{2}(?: ?[A-Z0-9]){10,30})\b/);if(!m)return'';const c=m[1].replace(/ /g,'');for(let L=14;L<=Math.min(c.length,34);L++){const x=c.slice(0,L),a=findAcc(x);if(a&&ibanN(a.nr||'')===x)return x}return''}
/* één bestand: de rekening vooraf kiezen */
document.addEventListener('change',e=>{if(e.target.id!=='csvFile'||!e.target.files||e.target.files.length!==1)return;const ib=inIban(e.target.files[0].name),a=ib&&findAcc(ib);if(a&&$('mAcc')){$('mAcc').value=a.id;$('mAcc').dataset.nameIb=ib}else if($('mAcc'))delete $('mAcc').dataset.nameIb},true);
/* meerdere bestanden of gedeeld bestand */
{const _ft=fileToTx;fileToTx=async function(file){const r=await _ft.apply(this,arguments);try{if(r&&!r.ib&&Array.isArray(r.tx)){const ib=inIban(file&&file.name);if(ib)r.ib=ib}}catch(e){}return r}}
/* al ingelezen bestanden: de waarschuwing 'geen rekeningnummer' laten vallen als de naam het nummer van die rekening draagt */
function inFix(){let n=0;(S.imp||[]).forEach(im=>{if(!im.fb)return;const ib=inIban(im.f),a=ib&&findAcc(ib);if(a&&(!im.ac||im.ac===a.id)){delete im.fb;n++}});if(n)mark('imp');return n}
try{inFix()}catch(e){}
window.__mf&&Object.assign(window.__mf,{inIban,inFix});
