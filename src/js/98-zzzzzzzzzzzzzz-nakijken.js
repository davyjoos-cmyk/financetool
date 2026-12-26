/* ---------- tickets waarvan de som niet klopt: artikelen verbeteren met de afbeelding erbij ---------- */
const X45RE=/^nog na te kijken/i;
const x45Moet=t=>!!(t.it&&t.it.some(i=>X45RE.test(i.n||'')));
const x45Lijst=()=>S.tx.filter(x45Moet).sort((a,b)=>a.d<b.d?1:-1);
const x45Som=t=>Math.round(sum(t.it||[],i=>+i.a||0)*100)/100;
/* de aankoop die bij een ticket van de website hoort */
const x45Zoek=m=>S.tx.filter(t=>t.it&&t.it.length&&Math.abs(xDays(t.d,m.d))<=3&&Math.abs(x45Som(t)-m.t)<.021).sort((a,b)=>Math.abs(xDays(a.d,m.d))-Math.abs(xDays(b.d,m.d)))[0]||null;
const x45Key=t=>t.d+'|'+x45Som(t).toFixed(2);
const x45File=r=>{const s=String(r.b).replace(/^data:[^,]*,/,'').replace(/\s/g,''),u=Uint8Array.from(atob(s),c=>c.charCodeAt(0)),ty=s[0]==='i'?'image/png':s[0]==='U'?'image/webp':'image/jpeg';return new File([u],'kassaticket.'+ty.slice(6),{type:ty})};
async function x45Beeld(t,r){if(!t||t.r||!assetsNs||!r||!r.b)return false;try{const u=await assetsNs.upload(x45File(r));t.r=u.id;mark('tx-'+t.d.slice(0,7));return true}catch(e){console.warn('ticketbeeld',e);return false}}
/* een ticket dat al bekend is maar nog nagekeken moet worden: afbeelding bijvoegen en opnieuw proberen te lezen */
async function x45Her(r){const m=r.m;if(!m||!m.r)return false;const t=x45Zoek(m);if(!t||t.r||!x45Moet(t))return false;await x45Beeld(t,r);try{const j=await x40Beeld(r);if(j&&j._ok&&x45Moet(t)){t.it=j.artikelen.map(a=>({n:String(a.naam).slice(0,80),a:a.bedrag,...(+a.aantal>1?{q:+a.aantal}:{})}));delete t.r;mark('tx-'+t.d.slice(0,7))}}catch(e){}return true}
/* --- kaartje --- */
let x45Open='',x45W=null;/* werkversie van het ticket dat openstaat */
const x45N=v=>{const n=+num(String(v==null?'':v));return isFinite(n)?Math.round(n*100)/100:0};
const x45Kom=v=>String((+v||0).toFixed(2)).replace('.',',');
function x45Start(t){x45Open=t.id;x45W={doel:x45Som(t),L:t.it.filter(i=>!X45RE.test(i.n||'')).map(i=>({...i,a:x45Kom(i.a)}))}}
const x45Rest=()=>Math.round((x45W.doel-sum(x45W.L,i=>x45N(i.a)))*100)/100;
function x45Stand(){const r=x45Rest();return Math.abs(r)<.005?'<b class="pos2">✓ De som klopt</b>':r>0?`Er ontbreekt nog <b>${esc(f2(r))}</b>`:`Er is <b>${esc(f2(-r))}</b> te veel`}
function x45Card(){const L=x45Lijst();if(!L.length)return'';if(x45Open&&!L.some(t=>t.id===x45Open))x45Open='';const zonder=L.filter(t=>!t.r&&/delhaize/i.test((t.n||'')+' '+(t.x?.['Winkel (bonnetje)']||''))).length;
 return x2Card(`🔍 Tickets na te kijken <small class="mut" style="font-weight:400">${L.length}</small>`,`<p class="mut" style="margin:0 0 6px;font-size:13px">De som van de artikelen klopt hier niet met het totaal. Het totaal zelf is juist, dus je budget ook.${zonder&&x40Apk()?` Bij ${zonder} ${zonder===1?'ticket':'tickets'} van Delhaize ontbreekt de afbeelding: doe hierboven ‘Delhaize openen’ › ‘Mijn tickets’ › ‘Ophalen’, dan komt ze erbij en probeert de app het ticket opnieuw te lezen.`:''}</p>${L.slice(0,40).map(t=>{const op=t.id===x45Open,v=t.it.filter(i=>X45RE.test(i.n||''));return`<div style="border-top:1px solid var(--line);padding:6px 0"><button type="button" data-x45="open" data-id="${t.id}" aria-expanded="${op}" style="display:flex;justify-content:space-between;gap:10px;width:100%;min-height:44px;align-items:center;background:none;border:0;padding:0;font:inherit;color:inherit;text-align:left;cursor:pointer"><span><b>${esc(nice(t.x?.['Winkel (bonnetje)']||titleOf(t)))}</b><br><small class="mut">${esc(dLbl(t.d))} · verschil ${esc(f2(sum(v,i=>+i.a||0)))}${t.r?' · 📷':''}</small></span><b style="white-space:nowrap">${esc(f2(x45Som(t)))} ${op?'▴':'▾'}</b></button>${op?x45Form(t):''}</div>`}).join('')}${L.length>40?`<p class="mut" style="font-size:13px">en nog ${L.length-40}.</p>`:''}`)}
function x45Form(t){return`${t.r?`<a href="/_blob/${esc(t.r)}" target="_blank" rel="noopener" style="display:block;max-height:420px;overflow:auto;border:1px solid var(--line);border-radius:10px;background:#fff;margin:6px 0"><img src="/_blob/${esc(t.r)}" alt="Kassaticket van ${esc(dLbl(t.d))}" style="display:block;width:100%"></a>`:'<p class="mut" style="font-size:13px;margin:4px 0 8px">Nog geen afbeelding bij dit ticket.</p>'}
 ${x45W.L.map((i,n)=>`<div style="display:grid;grid-template-columns:minmax(0,1fr) 84px 44px;gap:6px;margin:0 0 6px"><input data-x45n="${n}" value="${esc(i.n)}" maxlength="80" aria-label="Artikel ${n+1}"><input data-x45a="${n}" value="${esc(i.a)}" inputmode="text" aria-label="Prijs van artikel ${n+1}" style="text-align:right"><button type="button" class="btn ghost" data-x45="weg" data-n="${n}" aria-label="Artikel ${n+1} verwijderen" style="padding:0;min-height:44px">✕</button></div>`).join('')}
 <p id="x45S" role="status" style="margin:8px 0">${x45Stand()}</p><div class="btns"><button type="button" class="btn ghost" data-x45="plus">+ Artikel</button><button type="button" class="btn" data-x45="ok">Bewaren</button><button type="button" class="btn ghost" data-x45="laat">Zo laten</button></div><p class="mut" style="font-size:12px;margin:6px 0 0">Een korting vul je in met een min, bijvoorbeeld -1,50. ‘Zo laten’ zet het verschil als ‘Niet herkend artikel’ en haalt het ticket uit deze lijst.</p>`}
const x45Teken=()=>{const el=$('x45B');if(el)el.innerHTML=x45Card()};
x3W('bonnetjes',()=>{const el=x2Box('bonnetjes','x45B','#bEmpty');if(!el)return;/* niet hertekenen terwijl je typt */if(el.contains(document.activeElement)&&/^(INPUT)$/.test(document.activeElement.tagName))return;x45Teken()});
document.addEventListener('input',e=>{const d=e.target.dataset||{};if(d.x45n!=null)x45W.L[+d.x45n].n=e.target.value;else if(d.x45a!=null)x45W.L[+d.x45a].a=e.target.value;else return;const s=$('x45S');if(s)s.innerHTML=x45Stand()});
document.addEventListener('click',e=>{const b=e.target.closest('[data-x45]');if(!b)return;const w=b.dataset.x45,t=S.tx.find(x=>x.id===(b.dataset.id||x45Open));if(!t)return;
 if(w==='open'){if(x45Open===t.id)x45Open='';else x45Start(t);x45Teken();return}
 if(w==='weg'){x45W.L.splice(+b.dataset.n,1);x45Teken();return}
 if(w==='plus'){const r=x45Rest();x45W.L.push({n:'',a:Math.abs(r)<.005?'':x45Kom(r)});x45Teken();const I=$('x45B').querySelectorAll('[data-x45n]');I[I.length-1]?.focus();return}
 const it=x45W.L.map(i=>({...i,n:String(i.n||'').trim().slice(0,80),a:x45N(i.a)})).filter(i=>i.n||i.a).map(i=>({...i,n:i.n||'Artikel'})),r=x45Rest();const klaar=Math.abs(r)<.005;if(!klaar)it.push({n:w==='laat'?'Niet herkend artikel':'Nog na te kijken (niet goed gelezen)',a:r});
 t.it=it;mark('tx-'+t.d.slice(0,7));if(klaar||w==='laat'){x45Open='';x45W=null;toast(klaar?'Ticket verbeterd':'Ticket zo gelaten')}else{x45Start(t);toast('Bewaard, maar de som klopt nog niet')}document.activeElement?.blur?.();try{R.bonnetjes()}catch(_){}});
Object.assign(window.__mf,{x45Lijst,x45Zoek,x45Her});
