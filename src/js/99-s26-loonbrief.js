/* ---------- Loonbrieven openen en verbeteren ----------
   - elke maand bij Loon, Fietsvergoeding en de loonbetaling op je rekening opent de bijhorende loonbrief
   - in de loonbrief: 'Verbeteren' om totalen, kopgegevens, maaltijdcheques, fiets en de lijnen aan te passen,
     met een controle of bruto, inhoudingen en netto kloppen; na bewaren worden de betalingen opnieuw gekoppeld (ongedaan te maken) */

function lbOpen(id){const d=S.lb.find(x=>x.id===id);if(!d)return false;lbSel=id;if(view==='loon'){rLoon();nvgGoTo('loon','#lbDet')}else{nvgPos.loon=0;location.hash='loon';setTimeout(()=>{rLoon();nvgGoTo('loon','#lbDet')},450)}return true}
/* soort voor weergave: twee loonbrieven in dezelfde maand = voorschot (kleinste, zonder RSZ of met 'voorschot') en afrekening */
function lbKind(l){if(l.soort&&!/^(maandloon|andere)$/.test(l.soort))return l.soort;const same=S.lb.filter(x=>x.per===l.per&&/^(maandloon|andere|voorschot|afrekening)$/.test(x.soort||'maandloon'));if(same.length<2)return l.soort||'maandloon';
 const txt=x=>(x.L||[]).map(y=>y.o).join(' ').toLowerCase();const isVs=x=>/voorschot/.test(txt(x))&&!(x.L||[]).some(y=>y.s==='financieel'&&/voorschot/i.test(y.o)&&y.a<0)||(!+x.rsz&&(+x.fnet||0)<Math.max(...same.map(y=>+y.fnet||0)));return isVs(l)?'voorschot':'afrekening'}
const lbMonthAll=lbl=>{const k=normN(lbl);return S.lb.filter(l=>l.per&&(normN(mLbl(l.per))===k||normN(typeof x2Mo==='function'?x2Mo(l.per.slice(0,7)):'')===k))};
const lbByMonth=lbl=>{const k=normN(lbl);return S.lb.filter(l=>l.per&&(normN(mLbl(l.per))===k||normN(typeof x2Mo==='function'?x2Mo(l.per.slice(0,7)):'')===k)).sort((a,b)=>(lbKind(a)==='voorschot'?1:0)-(lbKind(b)==='voorschot'?1:0)||((+(b.fiets||{}).a||0)-(+(a.fiets||{}).a||0)))[0]};
/* maanden aanklikbaar maken */
function lbDecorate(){const sec=$('v-loon');if(!sec)return;sec.querySelectorAll('#lbMon tr[data-lb]').forEach(r=>{if(r.dataset.lk)return;r.dataset.lk=1;const l=S.lb.find(x=>x.id===r.dataset.lb);if(!l)return;const k=lbKind(l);if(k!==(l.soort||'maandloon')&&k!=='maandloon'){const td=r.querySelector('td');if(td)td.insertAdjacentHTML('beforeend',` <small class="mut">${esc(k)}</small>`)}});sec.querySelectorAll('#lbX .hb,#x5L .hb').forEach(r=>{if(r.dataset.lbopen)return;const l=dlLabel(r);const lb=lbByMonth(l);if(!lb)return;r.dataset.lbopen=lb.id;r.setAttribute('role','button');r.setAttribute('tabindex','0');r.style.cursor='pointer';r.title='Loonbrief openen'})}
x3W('loon',()=>{try{lbDecorate();lbEditBtn()}catch(e){console.warn(e)}});
{const _r=rLoon;rLoon=function(){const r=_r.apply(this,arguments);try{lbDecorate();lbEditBtn()}catch(e){console.warn(e)}return r}}
document.addEventListener('click',e=>{const r=e.target.closest&&e.target.closest('[data-lbopen]');if(r&&!e.target.closest('input,select,button:not([data-lbopen])')){lbOpen(r.dataset.lbopen)}});
/* vanuit een verrichting */
{const _d=dtOpen;dtOpen=function(id){const r=_d.apply(this,arguments);try{const t=S.tx.find(x=>x.id===id);if(t&&t.lb&&S.lb.some(l=>l.id===t.lb)){const B=$('x32B');if(B&&!B.querySelector('#lbFromTx'))B.insertAdjacentHTML('beforeend',`<div class="btns" style="margin-top:8px"><button class="btn ghost" id="lbFromTx" data-lbid="${esc(t.lb)}">📄 Loonbrief openen</button></div>`)}}catch(e){}return r}}
document.addEventListener('click',e=>{if(e.target.id==='lbFromTx'){x32Close();lbOpen(e.target.dataset.lbid)}});

/* verbeteren */
function lbEditBtn(){const det=$('lbDet');if(!det||det.hidden||det.querySelector('#lbEd'))return;try{const d=S.lb.find(x=>x.id===lbSel);const o=d?S.lb.filter(x=>x.per===d.per&&x.id!==d.id):[];const h=det.querySelector('h3');if(d&&h){const k=lbKind(d);if(k!==d.soort&&k!=='maandloon')h.insertAdjacentHTML('beforeend',` <small class="mut">· ${esc(k)}</small>`);if(o.length)h.insertAdjacentHTML('afterend',`<p style="margin:0 0 8px;font-size:14px">Ook deze maand: ${o.map(x=>`<button class="lnk" data-lbopen="${esc(x.id)}">${esc(lbKind(x))} (${esc(f2(+x.fnet||0))})</button>`).join(' · ')}</p>`)}}catch(e){}const del=$('lbDel');if(!del)return;del.insertAdjacentHTML('beforebegin','<button class="btn" id="lbEd">✏️ Verbeteren</button>')}
const LB_F=[['per','Maand (jjjj-mm)','t'],['soort','Soort','s'],['wg','Werkgever','t'],['bruto','Bruto','n'],['rsz','RSZ werknemer (negatief)','n'],['bv','Bedrijfsvoorheffing (negatief)','n'],['bbsz','Bijzondere bijdrage (negatief)','n'],['div','Diverse netto (+ of −)','n'],['net','Netto','n'],['fin','Financiële inhoudingen/toevoegingen','n'],['fnet','Uitbetaald (finaal netto)','n']];
const LB_SOORT=['maandloon','vakantiegeld','eindejaarspremie','voorschot','premie','afrekening'];
function lbForm(d){const v=k=>d[k]==null?'':String(d[k]);const nf=(k,l)=>`<label style="display:grid;gap:2px;font-size:13px">${l}<input data-lbf="${k}" inputmode="decimal" value="${esc(v(k)).replace('.',',')}" style="min-height:36px"></label>`;
 const L=(d.L||[]).map((l,i)=>`<div style="display:grid;grid-template-columns:minmax(0,1fr) 92px 92px auto;gap:4px;align-items:center;margin:2px 0"><input data-lbl="${i}|o" value="${esc(l.o)}" aria-label="Omschrijving" style="min-height:32px;font-size:13px"><select data-lbl="${i}|s" style="min-height:32px;font-size:12px">${['bruto','inhouding','diverse_netto','financieel','totaal','info'].map(s=>`<option${s===l.s?' selected':''}>${s}</option>`).join('')}</select><input data-lbl="${i}|a" inputmode="decimal" value="${esc(String(l.a).replace('.',','))}" aria-label="Bedrag" style="min-height:32px;font-size:13px;text-align:right"><button class="del" data-lblx="${i}" aria-label="Lijn wissen">×</button></div>`).join('');
 return`<h3>✏️ Loonbrief verbeteren · ${esc(mLbl(d.per))}</h3><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,150px),1fr));gap:8px">
  ${LB_F.map(([k,l,t])=>t==='s'?`<label style="display:grid;gap:2px;font-size:13px">${l}<select data-lbf="${k}" style="min-height:36px">${LB_SOORT.concat(LB_SOORT.includes(d.soort)?[]:[d.soort]).map(s=>`<option${s===d.soort?' selected':''}>${esc(s)}</option>`).join('')}</select></label>`:t==='t'?`<label style="display:grid;gap:2px;font-size:13px">${l}<input data-lbf="${k}" value="${esc(v(k))}" style="min-height:36px"></label>`:nf(k,l)).join('')}
  <label style="display:grid;gap:2px;font-size:13px">Maaltijdcheques (aantal)<input data-lbf="mc.n" inputmode="decimal" value="${esc(String((d.mc||{}).n||''))}" style="min-height:36px"></label>
  <label style="display:grid;gap:2px;font-size:13px">Fiets: km<input data-lbf="fiets.km" inputmode="decimal" value="${esc(String((d.fiets||{}).km||''))}" style="min-height:36px"></label>
  <label style="display:grid;gap:2px;font-size:13px">Fiets: bedrag<input data-lbf="fiets.a" inputmode="decimal" value="${esc(String((d.fiets||{}).a||'').replace('.',','))}" style="min-height:36px"></label></div>
  <p id="lbChk" style="margin:8px 0;font-size:14px"></p>
  <details style="margin-top:6px"><summary style="cursor:pointer">Lijnen (${(d.L||[]).length})</summary><div id="lbLines">${L}</div><button class="btn ghost" id="lbLAdd" style="min-height:32px;margin-top:4px">➕ Lijn toevoegen</button></details>
  <div class="btns" style="margin-top:10px"><button class="btn" id="lbEdOk">Bewaren</button><button class="btn ghost" id="lbEdX">Annuleren</button></div>`}
let lbDraft=null;
const lbN=v=>{const x=+String(v??'').replace(/\s/g,'').replace(/\.(?=\d{3}\b)/g,'').replace(',','.');return isNaN(x)?0:x};
function lbRead(){const d=lbDraft;document.querySelectorAll('#lbDet [data-lbf]').forEach(i=>{const k=i.dataset.lbf;const num=!['per','soort','wg'].includes(k);const val=num?lbN(i.value):i.value.trim();if(k.includes('.')){const [a,b]=k.split('.');d[a]=d[a]||{};d[a][b]=val}else d[k]=val});
 document.querySelectorAll('#lbDet [data-lbl]').forEach(i=>{const [n,f]=i.dataset.lbl.split('|');const l=d.L[+n];if(!l)return;l[f]=f==='a'?lbN(i.value):i.value});return d}
function lbCheck(d){const sumN=d.bruto+d.rsz+d.bv+d.bbsz+d.div,inDiv=!!(d.bbsz&&Math.abs(d.bruto+d.rsz+d.bv+d.div-d.net)<0.05);const ok1=Math.abs(sumN-d.net)<0.05||inDiv,ok2=Math.abs(d.net+d.fin-d.fnet)<0.05;
 return{ok:ok1&&ok2&&!!d.bruto&&!!d.net,inDiv,t:`${ok1?'✅':'⚠️'} bruto ${f2(d.bruto)} + inhoudingen ${f2(d.rsz+d.bv+d.bbsz)} + diverse ${f2(d.div)} = ${f2(inDiv?d.bruto+d.rsz+d.bv+d.div:sumN)} ${ok1?'=':'≠'} netto ${f2(d.net)}<br>${ok2?'✅':'⚠️'} netto ${f2(d.net)} + financieel ${f2(d.fin)} = ${f2(d.net+d.fin)} ${ok2?'=':'≠'} uitbetaald ${f2(d.fnet)}`}}
function lbShowChk(){const c=lbCheck(lbRead());const p=$('lbChk');if(p)p.innerHTML=c.t}
document.addEventListener('click',e=>{const id=e.target.id;
 if(id==='lbEd'){const d=S.lb.find(x=>x.id===lbSel);if(!d)return;lbDraft=JSON.parse(JSON.stringify(d));$('lbDet').innerHTML=lbForm(lbDraft);lbShowChk();return}
 if(id==='lbEdX'){lbDraft=null;rLoon();return}
 if(id==='lbLAdd'){lbRead();lbDraft.L=lbDraft.L||[];lbDraft.L.push({o:'Nieuwe lijn',s:'info',d:0,u:'',e:0,p:0,a:0});$('lbDet').innerHTML=lbForm(lbDraft);$('lbDet').querySelector('details').open=true;lbShowChk();return}
 const x=e.target.closest&&e.target.closest('[data-lblx]');if(x&&lbDraft){lbRead();lbDraft.L.splice(+x.dataset.lblx,1);$('lbDet').innerHTML=lbForm(lbDraft);$('lbDet').querySelector('details').open=true;lbShowChk();return}
 if(id==='lbEdOk'&&lbDraft){const d=lbRead();if(!/^\d{4}-\d{2}$/.test(d.per)){toast('Geef de maand als jjjj-mm, bv. 2026-11');return}const i=S.lb.findIndex(x=>x.id===d.id);if(i<0)return;const old=S.lb[i];const oldTx=S.tx.filter(t=>t.lb===old.id).map(t=>({t,c:t.c}));
  const c=lbCheck(d);d.inDiv=c.inDiv;d.ok=c.ok;d.edited=today();S.lb[i]=d;S.lb.sort((a,b)=>a.per<b.per?-1:1);
  /* betalingen opnieuw koppelen: de oude koppeling los, dan opnieuw zoeken met de verbeterde bedragen */
  oldTx.forEach(o=>{delete o.t.lb;mark('tx-'+o.t.d.slice(0,7))});const n=lbLink(d);mark('lb');lbDraft=null;lbSel=d.id;rLoon();
  toast(`Loonbrief bewaard${c.ok?'':' (de bedragen kloppen nog niet helemaal)'}${n?`, ${n} betaling${n===1?'':'en'} gekoppeld`:''}`,()=>{const j=S.lb.findIndex(x=>x.id===old.id);if(j>=0)S.lb[j]=old;S.tx.forEach(t=>{if(t.lb===old.id){delete t.lb;mark('tx-'+t.d.slice(0,7))}});oldTx.forEach(o=>{o.t.lb=old.id;o.t.c=o.c;mark('tx-'+o.t.d.slice(0,7))});mark('lb');rLoon()});return}});
document.addEventListener('input',e=>{if(lbDraft&&e.target.closest&&e.target.closest('#lbDet [data-lbf],#lbDet [data-lbl]'))lbShowChk()});
window.__mf&&Object.assign(window.__mf,{lbOpen,lbCheck,lbByMonth,lbKindT:id=>lbKind(S.lb.find(x=>x.id===id))});
