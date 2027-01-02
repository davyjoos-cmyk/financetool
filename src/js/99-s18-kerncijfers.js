/* ---------- Kerncijfers: hoe het nettovermogen berekend wordt, en waar mogelijk dubbel geteld wordt ----------
   Alleen lezen: deze module rekent en toont, ze wijzigt geen rekeningen, schulden of verrichtingen. */

/* soort per rekening, voor de uitsplitsing */
function kcKind(a){if(!own(a))return a.t==='Kindrekening'?'kind':'apart';const t=a.t||'';
 if(/^(Zichtrekening|Contant)$/.test(t))return'zicht';if(t==='Spaarrekening')return'spaar';if(/cheques$/.test(t))return'cheques';
 if(HOLD_T.includes(t))return'belegd';if(/^Pensioen/.test(t))return'pensioen';return'ander'}
const KC_LBL={zicht:'Zichtrekeningen en contant',spaar:'Spaarrekeningen',cheques:'Maaltijd- en ecocheques',belegd:'Aandelen, ETF\'s en crypto',pensioen:'Pensioen',ander:'Ander bezit',kind:'Kindrekening (niet meegeteld)',apart:'Apart gehouden of gezamenlijk (niet meegeteld)'};

/* volledige uitsplitsing; de som is exact hetzelfde als netW() */
function kcBreak(){const G={};S.acc.forEach(a=>{const k=kcKind(a);(G[k]=G[k]||{k,L:[],v:0});const v=accVal(a);G[k].L.push({a,v});G[k].v+=v});
 const plans=typeof x20Plans==='function'?x20Plans().filter(p=>p.left>0):[];
 const debts=(S.debt||[]).map(d=>({n:d.n,v:+d.s||0,d}));
 const assets=sum(Object.values(G).filter(g=>g.k!=='kind'&&g.k!=='apart'),g=>g.v);const debt=sum(debts,x=>x.v)+sum(plans,p=>p.left);
 return{G,debts,plans,assets,debt,net:assets-debt}}

/* mogelijke dubbele tellingen; elke melding zegt waarom */
const kcNm=s=>normN(s||'').replace(/\b(rekening|account|lening|krediet|schuld|plan|afbetaling)\b/g,'').trim();
const kcClose=(x,y,rel)=>Math.abs(x-y)<=Math.max(1,Math.abs(y)*rel);
function kcDup(){const out=[],ok=S.cfg.nwOk||{},A=S.acc.filter(own),add=(key,txt,why)=>{if(!ok[key])out.push({key,txt,why})};
 /* 1. zelfde rekeningnummer op twee rekeningen */
 const byNr={};A.forEach(a=>{const n=ibanN(a.nr||'');if(n.length>=10)(byNr[n]=byNr[n]||[]).push(a)});
 Object.entries(byNr).forEach(([n,L])=>{if(L.length>1)add('nr|'+n,`${L.map(a=>a.n).join(' en ')} hebben hetzelfde rekeningnummer`,`Beide tellen mee in je vermogen (samen ${f2(sum(L,accVal))}). Waarschijnlijk is het één rekening.`)});
 /* 2. zelfde naam, soort en saldo */
 const seen={};A.forEach(a=>{const v=accVal(a);if(!v)return;const k=kcNm(a.n)+'|'+a.t+'|'+v.toFixed(2);if(seen[k])add('nm|'+seen[k].id+'|'+a.id,`${seen[k].n} en ${a.n} lijken dezelfde rekening`,`Zelfde soort (${a.t}) en exact hetzelfde saldo ${f2(v)}.`);else seen[k]=a});
 /* 3. subrekening met hetzelfde saldo als de hoofdrekening */
 A.forEach(a=>{if(!a.sub)return;const p=S.acc.find(x=>x.id===a.sub);if(p&&own(p)&&accVal(a)&&kcClose(accVal(a),accVal(p),0.001))add('sub|'+a.id,`${a.n} heeft hetzelfde saldo als ${p.n}`,`Als het saldo van ${p.n} de potjes al bevat, telt ${f2(accVal(a))} dubbel.`)});
 /* 4. schuld die ook als afbetalingsplan meetelt */
 const plans=typeof x20Plans==='function'?x20Plans().filter(p=>p.left>0):[];
 (S.debt||[]).forEach(d=>plans.forEach(p=>{const same=/belasting|fod|financi|aanslag|minfin/i.test(d.n||'')||kcClose(+d.s||0,p.left,0.02);if(same)add('apl|'+d.id+'|'+p.id,`Schuld "${d.n}" en een afbetalingsplan van ${f2(p.left)} tellen allebei mee`,`Schulden tellen ${f2(+d.s||0)} en het afbetalingsplan nog eens ${f2(p.left)}${kcClose(+d.s||0,p.left,0.02)?' (bijna hetzelfde bedrag)':' (gelijkaardige naam)'}.`)}));
 /* 5. rekening met een negatief saldo én een schuld met dezelfde naam */
 A.forEach(a=>{const v=accVal(a);if(v>=0)return;(S.debt||[]).forEach(d=>{const x=kcNm(a.n),y=kcNm(d.n);if(x&&y&&(x.includes(y)||y.includes(x)))add('neg|'+a.id+'|'+d.id,`${a.n} (${f2(v)}) en schuld "${d.n}" lijken hetzelfde`,`Het negatieve saldo verlaagt je vermogen al; de schuld trekt er nog eens ${f2(+d.s||0)} af.`)})});
 /* 6. dezelfde munt manueel én via een gekoppelde beurs */
 const H={};A.forEach(a=>{if(!HOLD_T.includes(a.t)||!(a.h||[]).length)return;a.h.forEach(x=>{const c=String(x.c||'').toUpperCase().replace(/[-/].*$/,'');if(!c||!(+x.q))return;(H[c]=H[c]||[]).push({a,q:+x.q,ex:!!a.ex})})});
 Object.entries(H).forEach(([c,L])=>{const m=L.filter(x=>!x.ex),e=L.filter(x=>x.ex);m.forEach(x=>e.forEach(y=>{if(x.a!==y.a&&kcClose(x.q,y.q,0.1))add('coin|'+c+'|'+x.a.id+'|'+y.a.id,`${c} staat zowel in ${x.a.n} als in ${y.a.n}`,`${x.a.n} houdt ${x.q} ${c} manueel bij en de gekoppelde beurs ${y.a.n} meldt ${y.q} ${c}. Als het dezelfde munten zijn, tellen ze dubbel.`)}))});
 /* 7. afgesloten rekening die nog meetelt */
 A.forEach(a=>{if(a.closed&&accVal(a))add('closed|'+a.id,`${a.n} is afgesloten maar telt nog mee voor ${f2(accVal(a))}`,`Zet het saldo op 0 als de rekening echt leeg is.`)});
 return out}

/* weergave: uitleg-blad */
function kcSheet(){const B=kcBreak(),D=kcDup();const order=['zicht','spaar','cheques','belegd','pensioen','ander','kind','apart'];
 const grp=order.filter(k=>B.G[k]&&B.G[k].L.length).map(k=>{const g=B.G[k];const off=k==='kind'||k==='apart';return`<div style="margin:8px 0 2px;display:flex;justify-content:space-between;gap:8px"><b${off?' class="mut"':''}>${esc(KC_LBL[k])}</b><b${off?' class="mut"':''}>${off?'':f2(g.v)}</b></div>`+g.L.map(({a,v})=>`<div style="display:flex;justify-content:space-between;gap:8px;font-size:14px;padding:2px 0 2px 10px"><span style="min-width:0;overflow:hidden;text-overflow:ellipsis">${esc(a.n)}${a.sub?' <small class="mut">(subrekening)</small>':''}${a.ex?' <small class="mut">(gekoppeld)</small>':''}</span><span class="${off?'mut':''}">${f2(v)}</span></div>`).join('')}).join('');
 const dl=[...B.debts.map(x=>[x.n,x.v,'schuld']),...B.plans.map(p=>['Afbetalingsplan belastingen',p.left,'nog open'])];
 const html=`<p class="mut" style="margin:0 0 6px;font-size:13px">Bezittingen min schulden. Kindrekeningen en rekeningen die je apart houdt tellen niet mee. Beleggingen tellen aan de laatst gekende koers.</p>${grp}
  <div style="margin:10px 0 2px;display:flex;justify-content:space-between"><b>Schulden</b><b class="neg">${dl.length?'−'+f2(B.debt):f2(0)}</b></div>${dl.map(([n,v,s])=>`<div style="display:flex;justify-content:space-between;gap:8px;font-size:14px;padding:2px 0 2px 10px"><span>${esc(n)} <small class="mut">(${s})</small></span><span>−${f2(v)}</span></div>`).join('')||'<p class="mut" style="margin:0 0 0 10px;font-size:14px">Geen schulden ingevuld.</p>'}
  <div style="margin-top:10px;padding-top:8px;border-top:1px solid var(--line);display:flex;justify-content:space-between;font-size:17px"><b>Nettovermogen</b><b>${f2(B.net)}</b></div>
  ${D.length?`<h4 style="margin:12px 0 4px">⚠️ Mogelijk dubbel geteld (${D.length})</h4>`+D.map(x=>`<div style="padding:6px 0;border-top:1px dashed var(--line)"><b>${esc(x.txt)}</b><br><small class="mut">${esc(x.why)}</small><div class="btns" style="margin:4px 0 0"><button class="btn ghost" data-kcok="${esc(x.key)}" style="min-height:34px">Klopt, geen dubbel</button></div></div>`).join('')+'<p class="mut" style="font-size:12px;margin:6px 0 0">De app wijzigt hier zelf niets. Pas de rekening of schuld aan bij Vermogen als het echt dubbel is.</p>':'<p class="mut" style="margin:10px 0 0">✅ Geen dubbele tellingen gevonden.</p>'}`;
 x32Sheet('Hoe je nettovermogen berekend wordt',html)}
document.addEventListener('click',e=>{const ok=e.target.closest&&e.target.closest('[data-kcok]');if(ok){S.cfg.nwOk=S.cfg.nwOk||{};S.cfg.nwOk[ok.dataset.kcok]=1;mark('cfg');kcSheet();renderAll();return}
 const k=e.target.closest&&e.target.closest('#oKpi>div');if(k&&/Nettovermogen/.test(k.querySelector('span')?.textContent||'')){kcSheet();return}
 if(e.target.closest&&e.target.closest('[data-kcopen]'))kcSheet()});
/* Overzicht: het nettovermogen-vak is aantikbaar en waarschuwt bij mogelijke dubbels */
x3W('overzicht',()=>{const k=[...document.querySelectorAll('#oKpi>div')].find(d=>/Nettovermogen/.test(d.querySelector('span')?.textContent||''));if(!k)return;k.style.cursor='pointer';k.setAttribute('role','button');k.setAttribute('tabindex','0');k.title='Hoe berekend?';
 const n=kcDup().length,s=k.querySelector('small');if(s&&!s.dataset.kc){s.dataset.kc=1;s.insertAdjacentHTML('beforeend',n?` <span style="color:var(--warn,#f0b429)">· ⚠️ ${n} mogelijk dubbel</span>`:` <span style="text-decoration:underline dotted">· hoe berekend?</span>`)}});
/* Vermogen: korte kaart bovenaan */
x3W('vermogen',()=>{const el=x2Box('vermogen','kcV');if(!el)return;const B=kcBreak(),n=kcDup().length;
 el.innerHTML=x2Card('🧮 Nettovermogen',`<div style="display:flex;justify-content:space-between;align-items:baseline;gap:8px"><b style="font-size:22px">${f2(B.net)}</b><button class="btn ${n?'':'ghost'}" data-kcopen="1" style="min-height:36px">${n?`⚠️ ${n} mogelijk dubbel`:'Hoe berekend?'}</button></div><small class="mut">${f2(B.assets)} bezittingen − ${f2(B.debt)} schulden</small>`)});
window.__mf&&Object.assign(window.__mf,{kcBreak,kcDup,kcKind,netW:()=>netW(),assets:()=>assets(),debtTot:()=>debtTot()});

/* ---------- één definitie van beschikbaar geld ----------
   direct beschikbaar = zicht + contant (veilig tot je loon, vooruitblik, widget)
   buffer = zicht + spaar + contant, gedeeld door je echte uitgaven (noodbuffer, noodfonds)
   pensioen, beleggingen en ander bezit tellen alleen mee in het nettovermogen */
function kcNowAcc(){return S.acc.filter(a=>own(a)&&(a.t==='Zichtrekening'||a.t==='Contant'||!a.t))}
function kcBufAcc(){return S.acc.filter(a=>own(a)&&(a.t==='Zichtrekening'||a.t==='Contant'||a.t==='Spaarrekening'||!a.t))}
function kcBufVal(){return sum(kcBufAcc(),accVal)}
function kcInvVal(){return sum(S.acc.filter(a=>own(a)&&HOLD_T.includes(a.t)),accVal)}
function kcLiqSheet(){const now=kcNowAcc(),buf=kcBufAcc().filter(a=>!now.includes(a)),avg=x9Avg(6),bv=kcBufVal();
 const L=A=>A.map(a=>`<div style="display:flex;justify-content:space-between;gap:8px;font-size:14px;padding:2px 0 2px 10px"><span>${esc(a.n)}</span><span>${f2(accVal(a))}</span></div>`).join('')||'<p class="mut" style="margin:0 0 0 10px;font-size:14px">geen</p>';
 x32Sheet('Hoe je beschikbare geld berekend wordt',`<p class="mut" style="margin:0 0 6px;font-size:13px">Overal in de app gelden dezelfde twee definities.</p>
 <div style="display:flex;justify-content:space-between"><b>Direct beschikbaar</b><b>${f2(sum(now,accVal))}</b></div><small class="mut">Zichtrekeningen en contant. Gebruikt voor "veilig tot je loon", de vooruitblik en de widget.</small>${L(now)}
 <div style="display:flex;justify-content:space-between;margin-top:10px"><b>Buffer</b><b>${f2(bv)}</b></div><small class="mut">Direct beschikbaar plus spaarrekeningen:</small>${L(buf)}
 <div style="display:flex;justify-content:space-between;margin-top:10px"><b>Je geeft gemiddeld uit</b><b>${avg>0?f2(avg):'–'}</b></div><small class="mut">Per maand, echte uitgaven van de laatste 6 volledige maanden, zonder overboekingen tussen je eigen rekeningen en zonder sparen.</small>
 <div style="display:flex;justify-content:space-between;margin-top:10px;padding-top:8px;border-top:1px solid var(--line);font-size:17px"><b>Noodbuffer</b><b>${avg>0?(Math.floor(bv/avg*10)/10).toString().replace('.',',')+' maanden':'–'}</b></div>${rlNoodB(bv)}
 <p class="mut" style="font-size:12px;margin:8px 0 0">Niet meegeteld: beleggingen en crypto (waarde schommelt), pensioen, ander bezit zoals je auto, kindrekeningen en rekeningen die je apart houdt.</p>`)}
document.addEventListener('click',e=>{if(e.target.closest&&e.target.closest('[data-kcliq]')){kcLiqSheet();return}const k=e.target.closest&&e.target.closest('#oKpi>div');if(k&&/Noodbuffer/.test(k.querySelector('span')?.textContent||''))kcLiqSheet()});
x3W('overzicht',()=>{const k=[...document.querySelectorAll('#oKpi>div')].find(d=>/Noodbuffer/.test(d.querySelector('span')?.textContent||''));if(k){k.style.cursor='pointer';k.setAttribute('role','button');k.setAttribute('tabindex','0');k.title='Hoe berekend?'}});
window.__mf&&Object.assign(window.__mf,{kcNowAcc,kcBufVal,kcInvVal,x9Runway:()=>x9Runway(),xSafeAcc:()=>xCur(),x4Liq:()=>x4Liq(),x9Avg:m=>x9Avg(m)});
