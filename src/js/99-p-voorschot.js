/* ---------- bestelling in delen betaald (voorschot + rest bij afhaling, zoals bij een opticien) ---------- */
const vsKey=s=>normN(String(s||'')).split(' ').filter(w=>w.length>=3&&!/^(bestelling|winkel|bv|nv|sa|aalst|gent)$/.test(w)).slice(0,2);
function vsFind(shop,tot,d,skip){const K=vsKey(shop);if(!K.length||!tot)return null;const D=pd(d||today()).getTime();
 const C=S.tx.filter(t=>t!==skip&&+t.a<0&&!(t.it&&t.it.length)&&t.c!=='tr'&&t.ac&&Math.abs(+t.a)<tot-0.005&&(()=>{const dd=(pd(t.d).getTime()-D)/864e5;return dd>=-90&&dd<=120})()&&(()=>{const T=normN(titleOf(t)+' '+(t.x?.['Tegenpartij']||'')+' '+(t.n||''));return K.every(w=>T.includes(w))})()).slice(0,30);
 const ok=L=>Math.abs(sum(L,t=>Math.abs(+t.a))-tot)<0.011;let best=null;
 for(let i=0;i<C.length;i++)for(let j=i+1;j<C.length;j++){const L=[C[i],C[j]];if(ok(L)){best=L;break}for(let k=j+1;k<C.length&&!best;k++){const L3=[C[i],C[j],C[k]];if(ok(L3))best=L3}if(best)break}
 return best?best.sort((a,b)=>a.d<b.d?-1:1):null}
function vsApply(L,items,shop,nr,cat){const main=L[L.length-1],dep=L.slice(0,-1);const depSum=Math.round(sum(dep,t=>Math.abs(+t.a))*100)/100;
 main.it=items.concat([{n:`Voorschot betaald op ${dep.map(t=>dLbl(t.d)).join(' en ')}`,a:-depSum}]);
 dep.forEach(t=>{t.it=[{n:`Voorschot ${shop}${nr?' (bestelling '+nr+')':''}`,a:Math.abs(+t.a)}]});
 L.forEach(t=>{t.x=t.x||{};t.x['Winkel (bonnetje)']=shop;if(nr)t.x['Bestelnummer']=nr;if(cat&&(!t.c||t.c==='ov'))t.c=cat;mark('tx-'+t.d.slice(0,7))});return main}
{const _bs=bmSave;bmSave=function(j){try{if(j&&+j.totaal){const tot=+j.totaal;const single=S.tx.some(t=>Math.abs(Math.abs(+t.a)-tot)<0.005&&j.datum&&Math.abs(xDays(t.d,j.datum))<=4);
  if(!single){const L=vsFind(j.winkel,tot,j.datum);if(L){const items=rcItemsOf(j).items;vsApply(L,items,j.winkel,j.nr,j.categorie||'');j._vs=L;return'split'}}}}catch(e){console.warn(e)}return _bs.apply(this,arguments)}}
{const _bm=bmMsg;bmMsg=function(r,j){if(r==='split'&&j&&j._vs){const L=j._vs;return`Bestelling ${j.winkel} gekoppeld aan ${L.length} betalingen: ${L.map(t=>dLbl(t.d)+' '+f2(Math.abs(+t.a))).join(' + ')}`}return _bm.apply(this,arguments)}}
/* tickets die al los in de app stonden (geen betaling met hetzelfde bedrag): alsnog aan de deelbetalingen koppelen */
function vsPass(){if(typeof tkOnly!=='function')return 0;let n=0;S.tx.slice().forEach(t=>{if(!tkOnly(t)||!t.it||!t.it.length||Math.abs(+t.a)<100)return;const shop=t.x?.['Winkel (bonnetje)']||t.n;const tot=Math.abs(+t.a);
 if(S.tx.some(u=>u!==t&&Math.abs(Math.abs(+u.a)-tot)<0.005&&Math.abs(xDays(u.d,t.d))<=4))return;const L=vsFind(shop,tot,t.d,t);if(!L)return;vsApply(L,t.it.slice(),nice(shop),t.x?.['Bestelnummer']||'',t.c||'');S.tx.splice(S.tx.indexOf(t),1);mark('tx-'+t.d.slice(0,7));n++});return n}
{let busy=false;const _ra=renderAll;renderAll=function(){if(!busy){busy=true;try{const n=vsPass();if(n)setTimeout(()=>toast(`${n} bestelling${n>1?'en':''} aan het voorschot en de rest van de betaling gekoppeld`),1200)}catch(e){console.warn(e)}busy=false}return _ra.apply(this,arguments)}}
window.__mf&&Object.assign(window.__mf,{vsFind,vsPass,vsApply});
