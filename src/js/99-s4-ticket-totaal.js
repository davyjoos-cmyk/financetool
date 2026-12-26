/* ---------- tickettotaal: kortingen correct verrekend, tegoed of waardebon als betaling (niet als verschil) ---------- */
const TT_PAY=/tegoed|waardebon|cadeaubon|cadeaukaart|giftcard|gift card|superplus|spaarcheque|kortingscheque|bon ?xtra|xtra[- ]?bon|edenred|sodexo|pluxee|monizze|maaltijdcheque|ecocheque/i;
function ttFix(j){if(!j||!Array.isArray(j.artikelen))return j;const A=j.artikelen,N=a=>+num(String(a.bedrag??''))||0;
 /* 1. samenvattende kortingslijn die de kortingen per artikel herhaalt: één keer tellen */
 const neg=A.filter(a=>N(a)<0&&!TT_PAY.test(a.naam||''));neg.forEach(s=>{if(!/^korting\b|totaal ?korting|^kortingen\b/i.test(s.naam||''))return;const key=normN(String(s.naam).replace(/^korting(en)?\s*/i,'')).split(' ')[0]||'';const per=neg.filter(x=>x!==s&&key&&normN(x.naam).includes(key));const ps=Math.round(per.reduce((t,x)=>t+N(x),0)*100)/100;if(per.length&&Math.abs(ps-N(s))<0.011)s._dup=1});
 let L=A.filter(a=>!a._dup);
 /* 2. betaald met tegoed of waardebon: geen artikel en geen verschil, maar een andere betaalwijze */
 const pay=L.filter(a=>N(a)<0&&TT_PAY.test(a.naam||''));const payS=Math.round(pay.reduce((t,a)=>t-N(a),0)*100)/100;
 L=L.map(a=>pay.includes(a)?{...a,naam:'Betaald met '+String(a.naam).replace(/^\s*-?\s*/,'').toLowerCase().replace(/^./,c=>c.toUpperCase())}:a);
 const sumAll=Math.round(L.reduce((t,a)=>t+N(a),0)*100)/100,sumPos=Math.round(L.filter(a=>N(a)>0).reduce((t,a)=>t+N(a),0)*100)/100,tot=Math.abs(+num(String(j.totaal??''))||0);
 /* 3. totaal vóór korting opgenomen (bv. het eerste TOTAAL op een Delhaize-ticket): het betaalde bedrag nemen */
 let nt=tot;if(tot&&Math.abs(tot-sumPos)<0.011&&Math.abs(sumAll-tot)>0.011&&L.some(a=>N(a)<0))nt=sumAll;
 else if(tot&&payS&&Math.abs(tot-(sumAll+payS))<0.011)nt=sumAll;
 return{...j,artikelen:L,totaal:nt>0?nt:j.totaal}}
{const _rc=rcSave;rcSave=function(j){try{j=ttFix(j)}catch(e){console.warn(e)}return _rc.call(this,j)}}
/* tickets na te kijken: het verschil was een tegoed of waardebon */
{const _f=x45Form;x45Form=function(t){const v=(t.it||[]).find(i=>X45RE.test(i.n||''));return _f.apply(this,arguments)+(v&&+v.a<0?`<div class="btns" style="margin-top:6px"><button type="button" class="btn ghost" data-ttpay="${esc(t.id)}">Verschil was een tegoed of waardebon</button></div>`:'')}}
document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('[data-ttpay]');if(!b)return;const t=S.tx.find(x=>x.id===b.dataset.ttpay);if(!t)return;const v=(t.it||[]).find(i=>X45RE.test(i.n||''));if(!v)return;v.n='Betaald met tegoed of waardebon';mark('tx-'+t.d.slice(0,7));renderAll();toast('Verschil geboekt als betaling met tegoed of waardebon')});
/* bestaande losse tickets (zonder bankbetaling) waarvan het bedrag de korting nog bevatte */
function ttPass(){let n=0;S.tx.forEach(t=>{if(!(typeof tkOnly==='function'&&tkOnly(t))||!t.it||!t.it.length||t.ttOk)return;const real=t.it.filter(i=>!X45RE.test(i.n||''));const pos=Math.round(real.filter(i=>+i.a>0).reduce((s,i)=>s+ +i.a,0)*100)/100,all=Math.round(real.reduce((s,i)=>s+ +i.a,0)*100)/100;
 if(real.some(i=>+i.a<0)&&Math.abs(Math.abs(+t.a)-pos)<0.011&&Math.abs(all-pos)>0.011&&all>0){t.a=-all;t.it=real;t.ttOk=1;mark('tx-'+t.d.slice(0,7));n++}});return n}
{let done=false;const _ra=renderAll;renderAll=function(){if(!done){done=true;try{const n=ttPass();if(n)setTimeout(()=>toast(`${n} ticket${n>1?'s':''} stond${n>1?'en':''} met het bedrag vóór korting: rechtgezet`),1500)}catch(e){}}return _ra.apply(this,arguments)}}
window.__mf&&Object.assign(window.__mf,{ttFix,ttPass});
