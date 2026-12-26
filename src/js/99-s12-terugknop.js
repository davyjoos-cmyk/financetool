/* ---------- terugknop/terugveeg: niet zomaar de app verlaten, zeker niet midden in een import ---------- */
let tbLast=0;
{const _b=window.__back;window.__back=function(){const r=_b?_b():'';if(r)return r;const now=Date.now(),twice=now-tbLast<2500;tbLast=now;
 const box=$('impBox'),go=$('impGo');if(box&&!box.hidden&&go&&go.offsetParent){if(twice){tbLast=0;$('impCancel')?.click();toast('Import geannuleerd');return 'ok'}
  toast('Je import is nog niet bevestigd. Tik op Importeren, of veeg nog eens terug om te annuleren.');go.scrollIntoView({block:'nearest'});return 'ok'}
 const v=(location.hash||'').slice(1)||'overzicht';if(v!=='overzicht'){tbLast=0;location.hash='overzicht';return 'ok'}
 if(twice){tbLast=0;return ''}toast('Veeg nog eens terug om de app te sluiten');return 'ok'}}
/* de voorbeeldtabel van een import: woorden laten afbreken in plaats van zijwaarts te moeten schuiven (minder kans op de terugveeg van Android) */
(()=>{const s=document.createElement('style');s.textContent='@media(max-width:760px){#impPv{overflow-x:hidden}#impPv table{table-layout:fixed;width:100%}#impPv td,#impPv th{white-space:normal!important;word-break:break-word;overflow-wrap:anywhere}}';document.head.appendChild(s)})();
window.__mf&&Object.assign(window.__mf,{tbBack:()=>window.__back()});
