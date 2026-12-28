/* ---------- mogelijke overboekingen: geen aankopen of betalingen aan anderen voorstellen, en duidelijk tonen wat uit en wat in gaat ---------- */
const OC_BUY=/bancontact|maestro|visa|mastercard|kaartbetaling|betaling met (debet)?kaart|aankoop|achat|contactloos|apple pay|google pay|payconiq/i;
function ocBuy(t){if(t.it&&t.it.length)return true;if(t.x&&(t.x['Winkel']||t.x['Winkel (bonnetje)']))return true;if(/kaart/i.test(t.x?.['Soort verrichting']||''))return true;if(OC_BUY.test(String(t.on||t.n||'')+' '+(t.x?.['Originele tekst']||'')))return true;
 if(t.c&&!['tr','ov','inc',''].includes(t.c)){const g=catG(t.c);if(g&&g!=='spaar')return true}return false}
function ocOwnSide(t,other){const cp=String(t.x?.['Tegenpartij']||'').trim();if(!cp)return true;const N=typeof enNames==='function'?enNames():[];if(N.length&&typeof enIsOwn==='function'&&enIsOwn({x:{'Tegenpartij':cp},n:''},N))return true;
 const k=normN(cp);if(S.acc.some(a=>a.n&&a.n.length>=4&&(k.includes(normN(a.n))||normN(a.n).includes(k)))||(typeof X42EX!=='undefined'&&X42EX.test(cp))||P_OWN.test(cp))return true;
 const M=y42OwnMap(),ib=y42Cp(t);if(ib&&M.has(ib))return true;return false}
function ocOk(c){if(ocBuy(c.t)||ocBuy(c.u))return false;if(!ocOwnSide(c.t,c.u)||!ocOwnSide(c.u,c.t))return false;if(Math.abs(+c.t.a)<1&&(c.sc||0)<3)return false;if(c.fz&&(c.sc||0)<2)return false;return true}
{const _tc=trCands;trCands=function(){const out=_tc.apply(this,arguments);try{return Array.isArray(out)?out.filter(c=>c.t.c==='tr'&&c.u.c==='tr'||ocOk(c)):out}catch(e){console.warn(e);return out}}}
/* duidelijker: wat ging uit, wat kwam binnen, en tik voor de details */
{const _r=rTrSug;rTrSug=function(){const r=_r.apply(this,arguments);try{const L=trSug.slice(0,30);const rows=$('trSugL')?[...$('trSugL').querySelectorAll('.it')]:[];rows.forEach((el,i)=>{const c=L[i];if(!c)return;const sp=el.querySelector('span.mut');if(!sp)return;
  const ln=(t,w)=>`<span role="button" tabindex="0" data-dtopen="${esc(t.id)}" style="display:block;cursor:pointer;text-decoration:underline dotted;text-underline-offset:3px">${w} ${esc(accName(t.ac))} · ${esc(dLbl(t.d))}: ${esc(titleOf(t))}</span>`;sp.innerHTML=ln(c.t,'Uit')+ln(c.u,'In')})}catch(e){}return r}}
document.addEventListener('click',e=>{const s=e.target.closest&&e.target.closest('[data-dtopen]');if(!s)return;e.stopPropagation();if(typeof dtOpen==='function')dtOpen(s.dataset.dtopen)},true);
window.__mf&&Object.assign(window.__mf,{ocOk,ocBuy,trC:()=>trCands()});
