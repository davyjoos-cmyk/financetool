/* ---------- kortingen koppelen aan het product en "Echte korting?" ---------- */
const KD_DISC=/korting|promo|actie|reductie|gratis|aanbieding|voordeel|\d\s*\+\s*\d|-\s?\d+\s?%|remise|rabatt|descuento|discount/i;
const KD_TICK=/kassakorting|ticketkorting|op (je|uw|het) ticket|klantenkaart|xtra|plus ?kaart|lidl ?plus|mijn ?delhaize|waardebon|cadeaubon|kortingsbon|spaarkaart|spaarpunten|punten|totaalkorting|personeelskorting|coupon/i;
const kdIsDisc=(i,shop)=>+i.a<0&&(KD_DISC.test(i.n||'')||(typeof pgOf==='function'&&pgOf(i,shop)==='kt'));
const kdRest=n=>normN(String(n||'').replace(/korting|promo(tie)?s?|actie|reductie|gratis|aanbieding|voordeel|halve prijs|2e aan|tweede|\d+\s*\+\s*\d+|-?\s?\d+\s?%|-?\d+[.,]\d{2}|€|\b(op|de|het|aan|stuk|st|x)\b/gi,' ')).trim();
function kdExpect(dn,p){const q=+p.q>0?+p.q:1,u=p.a/q;let m=String(dn).match(/(\d)\s*\+\s*(\d)/);if(m){const b=+m[1],g=+m[2];const n=Math.floor(q/(b+g))*g;return n>0?u*n:null}
 m=String(dn).match(/(\d+)\s?%/);if(m)return p.a*(+m[1])/100;if(/2e (aan )?halve prijs|tweede aan halve/i.test(dn))return Math.floor(q/2)*u/2;return null}
function kdLink(t){if(!t.it||!t.it.length)return false;const shop=t.x?.['Winkel (bonnetje)']||titleOf(t);let ch=false;
 const P=t.it.map((i,x)=>({i,x})).filter(o=>+o.i.a>0&&!(typeof y47Non==='function'&&y47Non(o.i.n)));
 t.it.forEach((d,di)=>{if(!kdIsDisc(d,shop)||d.lkS==='user'||d.lkS==='auto'||d.lkS==='ticket')return;const dv=Math.abs(+d.a),rest=kdRest(d.n);
  const ok=o=>{if(dv>o.i.a+0.01)return false;const e=kdExpect(d.n,o.i);return e==null||Math.abs(e-dv)<=Math.max(0.03,e*0.02)};
  const tk=rest.split(' ').filter(w=>w.length>=3);const byName=rest.length>=3?P.filter(o=>{const k=normN(o.i.n);if(k.includes(rest))return true;const hit=tk.filter(w=>k.includes(w)).length;return tk.length&&hit/tk.length>=0.6}):[];
  const prev=P.filter(o=>o.x<di).pop(),next=P.find(o=>o.x>di);let pick=null,how='';
  if(byName.length===1&&ok(byName[0])){pick=byName[0];how='naam'}
  else if(byName.length>1){const okL=byName.filter(ok);if(prev&&okL.includes(prev)){pick=prev;how='naam en plaats'}else if(okL.length===1&&kdExpect(d.n,okL[0].i)!=null){pick=okL[0];how='naam en bedrag'}}
  else if(!byName.length){if(KD_TICK.test(d.n)){d.lkS='ticket';delete d.lk;ch=true;return}
   if(!tk.length&&prev&&ok(prev)&&(!next||!ok(next)||next.x-di>1||di-prev.x===1)){pick=prev;how='plaats'}
   else if(!tk.length&&!prev&&!next){d.lkS='ticket';ch=true;return}}
  if(pick){d.lk=pick.x;d.lkK=pgKey(pick.i.n);d.lkS='auto';d.lkH=how}else if(d.lkS!=='doubt'){d.lkS='doubt';delete d.lk}ch=true});
 return ch}
/* netto per artikel, 1+1 en 2+1 verdeeld over de stuks */
function kdNet(t){const R={};(t.it||[]).forEach((i,x)=>{if(+i.a>0)R[x]={n:i.n,gross:+i.a,disc:0,q:+i.q>0?+i.q:1}});(t.it||[]).forEach(d=>{if(+d.a<0&&(d.lkS==='auto'||d.lkS==='user')&&R[d.lk])R[d.lk].disc+=Math.abs(+d.a)});
 Object.values(R).forEach(r=>{r.net=Math.round((r.gross-r.disc)*100)/100;r.unit=r.net/r.q;r.unitGross=r.gross/r.q});return R}
function kdPass(){let n=0;S.tx.forEach(t=>{if(t.it&&t.it.some(i=>+i.a<0&&!i.lkS)){const ms='tx-'+t.d.slice(0,7);if(kdLink(t)){n++;mark(ms)}}});return n}
{const _ra=renderAll;renderAll=function(){try{kdPass()}catch(e){console.warn(e)}return _ra.apply(this,arguments)}}
/* twijfelgevallen: jij kiest het product */
function kdDoubts(){const L=[];S.tx.forEach(t=>(t.it||[]).forEach((d,di)=>{if(d.lkS==='doubt')L.push({t,d,di})}));return L.sort((a,b)=>b.t.d<a.t.d?-1:1)}
function kdDoubtCard(){const L=kdDoubts();if(!L.length)return'';const o=L[0],t=o.t,shop=nice(t.x?.['Winkel (bonnetje)']||titleOf(t));
 const opts=t.it.map((i,x)=>({i,x})).filter(p=>+p.i.a>0&&!(typeof y47Non==='function'&&y47Non(p.i.n)));
 return x2Card(`🏷️ Korting koppelen <small class="mut">(${L.length})</small>`,`<p style="margin:0 0 6px"><b>${esc(o.d.n)}</b> · −${esc(f2(Math.abs(+o.d.a)))}<br><small class="mut">${esc(shop)} · ${esc(dLbl(t.d))}. Bij welk product hoort deze korting?</small></p>
  <select id="kdSel" aria-label="Product voor deze korting" style="width:100%">${opts.map(p=>`<option value="${p.x}"${p.x<o.di&&!opts.some(q=>q.x>p.x&&q.x<o.di)?' selected':''}>${esc(p.i.n)} · ${esc(f2(+p.i.a))}</option>`).join('')}<option value="t">Korting op het hele ticket</option></select>
  <div class="btns"><button class="btn" id="kdOk" data-tx="${esc(t.id)}" data-di="${o.di}">Koppelen</button><button class="btn ghost" id="kdSkip" data-tx="${esc(t.id)}" data-di="${o.di}">Later</button></div>`)}
document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('#kdOk,#kdSkip');if(!b)return;const t=S.tx.find(x=>x.id===b.dataset.tx),d=t&&t.it[+b.dataset.di];if(!d)return;
 if(b.id==='kdSkip'){d.lkS='later'}else{const v=$('kdSel').value;if(v==='t'){d.lkS='ticket';delete d.lk}else{d.lk=+v;d.lkK=pgKey(t.it[+v].n);d.lkS='user';d.lkH='zelf gekozen'}}mark('tx-'+t.d.slice(0,7));renderAll()});
/* Echte korting? */
function kdReal(){const td=today(),fr=xAddMo(td,-12),out=[];const hist={};
 S.tx.forEach(t=>{if(!t.it||!t.it.length)return;const N=kdNet(t),shop=x22Shop?x22Shop(nice(t.x?.['Winkel (bonnetje)']||titleOf(t))):nice(titleOf(t));Object.entries(N).forEach(([x,r])=>{const k=pgKey(r.n);(hist[k]=hist[k]||[]).push({d:t.d,id:t.id,u:r.unit,ug:r.unitGross,disc:r.disc,shop})})});
 S.tx.forEach(t=>{if(!t.it||t.d<fr||t.d>td)return;const N=kdNet(t);const shop=x22Shop?x22Shop(nice(t.x?.['Winkel (bonnetje)']||titleOf(t))):nice(titleOf(t));
  Object.entries(N).forEach(([x,r])=>{if(!r.disc)return;const k=pgKey(r.n);const before=(hist[k]||[]).filter(h=>h.id!==t.id&&h.d<t.d&&h.d>=xAddMo(t.d,-12));if(before.length<2)return;
   const us=before.map(h=>h.u).sort((a,b)=>a-b),med=us[us.length>>1];const promised=r.disc,real=Math.round((med-r.unit)*r.q*100)/100;
   out.push({t,n:r.n,shop,d:t.d,q:r.q,promised,pp:promised/r.gross,real,rp:med>0?real/(med*r.q):0,med,unit:r.unit,ug:r.unitGross,nb:before.length})})});
 return out.sort((a,b)=>b.d<a.d?-1:1)}
function kdRealCard(){const L=kdReal();const linked=S.tx.some(t=>(t.it||[]).some(i=>i.lkS==='auto'||i.lkS==='user'));if(!L.length&&!linked)return'';
 if(!L.length)return x2Card('🔎 Echte korting?','<p class="mut" style="margin:0">Nog te weinig gegevens: een korting telt pas mee als je hetzelfde product de voorbije 12 maanden minstens 2 keer eerder kocht.</p>');
 const by={};L.forEach(r=>{const o=by[r.shop]=by[r.shop]||{p:0,r:0,n:0};o.p+=r.promised;o.r+=r.real;o.n++});const pct=v=>Math.round(v*100)+'%';
 const row=r=>x2Row(esc(r.n)+(r.real<r.promised*0.5?' <small class="neg">minder dan beloofd</small>':''),`${esc(f2(r.promised))} → <b class="${r.real<r.promised*0.5?'neg':''}">${esc(f2(r.real))}</b>`,`${esc(r.shop)} · ${esc(dLbl(r.d))} · beloofd ${pct(r.pp)}, echt ${pct(r.rp)} · gewone prijs ${esc(f2(r.ug))}, je betaalde meestal ${esc(f2(r.med))} per stuk${r.ug>r.med*1.05?' (de gewone prijs lag hoger dan je gewoonlijk betaalde)':''}`);
 return x2Card('🔎 Echte korting?',`<div class="kpis">${xk([['Beloofd',f2(sum(L,r=>r.promised)),L.length+' aankopen'],['Echt',f2(sum(L,r=>r.real)),'tegenover wat je eerder betaalde']])}</div>
  <p style="margin:10px 0 4px"><b>Per winkel</b></p>${Object.entries(by).sort((a,b)=>b[1].p-a[1].p).map(([s,o])=>x2Row(esc(s),`${esc(f2(o.p))} → <b>${esc(f2(o.r))}</b>`,`${o.n} korting${o.n>1?'en':''}`)).join('')}
  <p style="margin:10px 0 4px"><b>Per aankoop</b></p>${L.slice(0,kdRealCard.all?200:12).map(row).join('')}${L.length>12&&!kdRealCard.all?`<button class="lnk" id="kdAll">Alle ${L.length} tonen</button>`:''}
  <p class="mut" style="font-size:13px">Een aanwijzing, geen bewijs: de app vergelijkt met wat jij dit product de voorbije 12 maanden betaalde (de middelste prijs, minstens 2 eerdere aankopen). Andere verpakkingen of tijdelijke prijsschommelingen tellen niet mee.</p>`)}
document.addEventListener('click',e=>{if(e.target.id==='kdAll'){kdRealCard.all=1;renderAll()}});
x3W('bonnetjes',()=>{const el=x2Box('bonnetjes','kdB');if(el)el.innerHTML=kdDoubtCard()+kdRealCard()});
window.__mf&&Object.assign(window.__mf,{kdLink,kdNet,kdReal,kdPass,kdDoubts});
