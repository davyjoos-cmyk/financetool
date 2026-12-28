/* ---------- klant-, contract- en factuurnummers uit de tekst van de bank ---------- */
const NR_VAL='((?:[A-Z]{1,6}[-\\/ ]?)?\\d{3}(?: \\d{3}){1,3}(?!\\d)|[A-Z]{0,6}[-\\/]?\\d[A-Z0-9.\\-\\/]{2,20})',NR_NR='\\s*(?:nummer|numero|num[ée]ro|number|nrs?|n[°o]|no|code|id)?\\s*[.:#]*\\s*';
const NR_L=[['Factuurnummer','(?:factuur|facture|invoice|fact|creditnota)'],['Klantnummer','(?:klanten|klant|client|customer)'],['Contractnummer','(?:contract|overeenkomst|abonnement)'],['Polisnummer','(?:polis|police)'],['Dossiernummer','dossier'],['Bestelnummer','(?:bestelling|bestel|order|commande)'],['Lidnummer','(?:leden|lid)']].map(([k,w])=>[k,new RegExp('(?:^|[^a-zà-ÿ])'+w+NR_NR+NR_VAL+'(?![A-Z0-9])','i')]);
const nrN=s=>String(s||'').toUpperCase().replace(/[^A-Z0-9]/g,'');
function nrFind(s){const o={};s=String(s||'').replace(/\s+/g,' ');if(!/\d{3}/.test(s))return o;NR_L.forEach(([k,re])=>{const m=s.match(re);if(!m)return;const v=m[1].trim().replace(/[.\-\/]+$/,'');/* een datum of maand is geen nummer */if((v.match(/\d/g)||[]).length<4||/^\d{1,2}[\/.-]\d{1,2}[\/.-]\d{2,4}$/.test(v)||/^\d{1,2}[\/.-](?:19|20)\d{2}$/.test(v)||/^(?:19|20)\d{2}(?:[\/.-]\d{1,2}(?:[\/.-]\d{1,2})?)?$/.test(v))return;o[k]=v});const e=s.match(/(?:^|\D)(54\d{16})(?!\d)/);if(e)o['EAN-code']=e[1];return o}
const nrTxt=t=>[t.x?.['Mededeling'],t.x?.['Originele tekst'],t.on,t.n].filter(Boolean).join(' | ');
const nrC=new Map();function nrOf(t){const s=nrTxt(t);let v=nrC.get(s);if(!v){v=nrFind(s);if(nrC.size>40000)nrC.clear();nrC.set(s,v)}return v}
const nrSame=(k,v)=>{const n=nrN(v);return S.tx.filter(t=>{const x=nrOf(t)[k];return x&&nrN(x)===n})};
DL.q.nr=(k,v)=>({t:`${k} ${v}`,L:nrSame(k,v),how:`Alle verrichtingen waar de bank ${k.toLowerCase()} ${v} bij vermeldt.`});
/* staat dit nummer als geheel in de tekst, met of zonder streepjes en spaties */
function nrIn(v,txt){const n=nrN(v);if((n.match(/\d/g)||[]).length<4)return false;return new RegExp('(?:^|[^A-Z0-9])'+n.split('').join('[\\s.\\-\\/]*')+'(?![A-Z0-9])','i').test(txt)}
/* past deze betaling bij deze factuur? een ander factuurnummer of een andere gestructureerde mededeling betekent: niet deze factuur */
function nrInv(inv,t){const s=nrTxt(t);let sc=0;const hit=inv.nr&&nrIn(inv.nr,s);if(hit)sc+=5;if(inv.kn&&nrIn(inv.kn,s))sc+=3;
 if(!hit&&inv.nr){const f=nrOf(t)['Factuurnummer'],a=nrN(f).replace(/\D/g,''),b=nrN(inv.nr).replace(/\D/g,'');if(f&&b.length>=4&&!a.includes(b)&&!b.includes(a))sc-=20}
 const og=(inv.ogm||'').replace(/\D/g,''),tg=ibOgm(t);if(og&&tg&&og!==tg)sc-=20;return sc}
/* klantnummer van een factuur bewaren */
{const _p=parseInvoice;parseInvoice=function(L){const o=_p.apply(this,arguments);try{if(o&&!o.kn){const v=nrFind((L||[]).map(String).filter(l=>/klant|client|customer/i.test(l)).join(' | '))['Klantnummer'];if(v)o.kn=v}}catch(e){}return o}}
{const _s=invSave;invSave=function(o){const r=_s.apply(this,arguments);if(r&&r.inv&&o&&o.kn&&!r.inv.kn){r.inv.kn=String(o.kn).slice(0,24);mark('pl');if(r.inv.st!=='paid')linkInv()}return r}}

/* ---------- saldo op het einde van elke dag, berekend vanaf de saldi die de bank zelf gaf ---------- */
let sbK='',sbV={};
function sbOf(a){if(!a||HOLD_T.includes(a.t))return null;const c=skCheck(a);if(sbK!==skK){sbK=skK;sbV={}}if(a.id in sbV)return sbV[a.id];const P=skAnchors(a);if(!P.length)return sbV[a.id]=null;
 const D={};S.tx.forEach(t=>{if(t.ac===a.id&&t.c!=='set'){const d=skD(t);D[d]=(D[d]||0)+skAmt(t)}});const ds=Object.keys(D).sort(),cum=[];let s=0;ds.forEach(d=>cum.push(s+=D[d]));
 const upto=d=>{let lo=0,hi=ds.length;while(lo<hi){const m=(lo+hi)>>1;if(ds[m]<=d)lo=m+1;else hi=m}return lo?cum[lo-1]:0};
 const at=d=>{let p=P[0];for(const x of P){if(x.d<=d)p=x;else break}const b=(p.a+upto(d)-upto(p.d))/100;/* zeker alleen tussen twee banksaldi die kloppen */const sure=P.length>1&&d>=P[0].d&&d<=P[P.length-1].d&&!c.bad.some(x=>d>x.d1&&d<x.d2);return{b,sure}};
 return sbV[a.id]={at,ds}}
const sbTx=t=>{const o=sbOf(S.acc.find(a=>a.id===t.ac));return o&&t.c!=='set'?o.at(skD(t)):null};
/* laagste stand en dagen onder nul, laatste 12 maanden, alleen waar het saldo zeker is */
function sbLow(a){const o=sbOf(a);if(!o)return null;const fr=xAddMo(today(),-12),L=o.ds.filter(d=>d>=fr&&d<=today()).map(d=>({d,...o.at(d)})).filter(x=>x.sure);if(!L.length)return null;let m=L[0],n=0;L.forEach((x,i)=>{if(x.b<m.b)m=x;if(x.b<0)n+=L[i+1]?Math.max(1,xDays(x.d,L[i+1].d)):1});return{d:m.d,b:m.b,n}}
DL.q.dag=(ac,d)=>{const a=S.acc.find(x=>x.id===ac),o=sbOf(a),x=o&&o.at(d);return{t:`${a?accLbl(a):''} · ${dLbl(d)} ${d.slice(0,4)}`,L:S.tx.filter(t=>t.ac===ac&&skD(t)===d),how:x?`Saldo op het einde van deze dag: ${f2(x.b)}.`:''}};
{const _r=skRow;skRow=function(a){const h=_r.apply(this,arguments);const l=sbLow(a);if(!l)return h;const s=`<small class="mut" role="button" tabindex="0" data-dl="dag|${esc(a.id)}|${l.d}" style="display:block;cursor:pointer;text-decoration:underline dotted;text-underline-offset:3px">Laagste stand in 12 maanden: ${esc(f2(l.b))} op ${esc(dLbl(l.d)+' '+l.d.slice(0,4))}${l.n?`, ${l.n} dag${l.n===1?'':'en'} onder nul`:''}</small>`;const i=h.lastIndexOf('</span></div>');return h.slice(0,i)+s+h.slice(i)}}
/* in het detailvenster: nummers (tik voor alle betalingen met dat nummer) en het saldo */
{const _h=dtHtml;dtHtml=function(t){let h=_h.apply(this,arguments);try{const row=(k,v)=>`<div class="hb nrR" style="grid-template-columns:minmax(0,40%) minmax(0,1fr);gap:8px"><span class="mut">${esc(k)}</span><span style="overflow-wrap:anywhere;text-align:right">${v}</span></div>`;let s=Object.entries(nrOf(t)).map(([k,v])=>{const n=nrSame(k,v).length;return row(k,n>1?`<span role="button" tabindex="0" data-dl="nr|${esc(k)}|${esc(v)}" style="cursor:pointer;text-decoration:underline dotted;text-underline-offset:3px">${esc(v)} · ${n} verrichtingen</span>`:esc(v))}).join('');
  const b=x12Bal(t)==null&&!dtSaldo(t)?sbTx(t):null;if(b)s+=row('Saldo einde dag',`${esc(f2(b.b))}<br><small class="mut">${b.sure?'berekend, klopt met je bank':'berekend, niet zeker'}</small>`);
  if(s){const i=h.indexOf('<details');const j=h.indexOf('<p style="margin:10px 0 4px"><b>Artikelen');const k=j>=0?j:i;h=k>=0?h.slice(0,k)+s+h.slice(k):h+s}}catch(e){console.warn(e)}return h}}
/* knop 'Saldo' in de lijst: ook voor banken die zelf geen saldo per regel geven, één keer per dag en rekening */
{const _b=x22Bal;x22Bal=function(){_b.apply(this,arguments);if(!S.cfg.txBal)return;const seen=new Set(),B=new Map(S.tx.map(t=>[t.id,t]));document.querySelectorAll('#txList [data-tx]').forEach(r=>{const t=B.get(r.dataset.tx);if(!t||r.querySelector('.x22bal'))return;const k=t.ac+'|'+t.d;if(seen.has(k))return;const b=sbTx(t);if(!b)return;seen.add(k);const s=document.createElement('small');s.className='x22bal mut';s.style.cssText='display:block;text-align:right;font-size:11px';s.textContent=`einde dag ${b.sure?'':'± '}${f2(b.b)}`;(r.querySelector('.a,.amt,[class*="amt"]')||r).appendChild(s)})}}
window.__mf&&Object.assign(window.__mf,{nrFind,nrOf,nrIn,nrInv,sbOf,sbTx,sbLow,skRow:a=>skRow(a),dtHtml:t=>dtHtml(t),invSave2:(...a)=>invSave(...a)});
