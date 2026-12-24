/* ===== rekeningen en potjes per persoon ===== */
const x11KidName=a=>{const w=(typeof x7First==='function'?x7First(a):[])[0];return w?w[0].toUpperCase()+w.slice(1):String(a.n||'Kind')};
function x11People(){const o=[];(typeof x7Kids==='function'?x7Kids():[]).forEach(a=>o.push(x11KidName(a)));(S.cfg.people||[]).forEach(n=>o.push(n));S.acc.forEach(a=>{if(a.who&&a.who!=='Samen')o.push(a.who)});return[...new Set(o.filter(Boolean))]}
const x11IsKidName=n=>(typeof x7Kids==='function'?x7Kids():[]).some(a=>x11KidName(a)===n);
function x11WhoSel(x){if(x.t==='Kindrekening')return'';const P=x11People();return`<label style="display:flex;gap:6px;align-items:center"><span>Van</span><select data-x11who="${x.id}" style="width:auto;max-width:150px;min-height:36px" aria-label="Van wie is deze rekening"><option value="">Mij</option><option value="Samen"${x.who==='Samen'?' selected':''}>Samen</option>${P.map(n=>`<option${x.who===n?' selected':''}>${esc(n)}</option>`).join('')}<option value="+">+ Persoon toevoegen…</option></select></label>`}
function x11Set(id,who){const a=S.acc.find(x=>x.id===id);if(!a)return;const before={who:a.who,ap:a.ap};if(who)a.who=who;else delete a.who;
 if(who&&who!=='Samen'){a.ap=true;a.apWho=1}else if(a.apWho){delete a.ap;delete a.apWho}mark('acc');renderAll();
 toast(who&&who!=='Samen'?`${a.n} hoort nu bij ${who} en telt niet meer mee in je eigen vermogen`:`${a.n} hoort nu bij ${who==='Samen'?'jullie samen':'jou'}`,()=>{if(before.who)a.who=before.who;else delete a.who;if(before.ap)a.ap=before.ap;else delete a.ap;mark('acc');renderAll()})}
document.addEventListener('change',e=>{const s=e.target.closest('[data-x11who]');if(!s)return;let v=s.value;if(v==='+'){v=(prompt('Naam van de persoon (bv. Sofie)')||'').trim();if(!v){renderAll();return}S.cfg.people=[...new Set([...(S.cfg.people||[]),v])];mark('cfg')}x11Set(s.dataset.x11who,v)});

/* overzicht per persoon met snel indelen van de potjes */
function x11Card(){const P=x11People();const pots=S.acc.filter(a=>a.t==='Spaarrekening'||(a.t==='Zichtrekening'&&/revolut|pocket|potje|kluis|vault/i.test((a.inst||'')+' '+a.n)));if(!P.length&&!S.acc.some(a=>a.who))return'';
 const G={Mij:[],Samen:[]};P.forEach(n=>G[n]=[]);S.acc.filter(a=>!HOLD_T.includes(a.t)||a.who).forEach(a=>{const k=a.t==='Kindrekening'?x11KidName(a):(a.who||'Mij');(G[k]=G[k]||[]).push(a)});
 const tot=k=>sum(G[k]||[],a=>accVal(a));
 return x2Card('👥 Rekeningen per persoon',`${Object.keys(G).filter(k=>G[k].length).map(k=>x2Row(`<b>${esc(k)}</b>`,esc(f(tot(k))),G[k].map(a=>esc(a.n)).join(' · ')+(k!=='Mij'&&k!=='Samen'?' · telt niet mee in je eigen vermogen':''))).join('')}
 ${pots.length?`<details${S.cfg.x11Open?' open':''} id="x11Det"><summary style="margin-top:8px"><b>Potjes en spaarrekeningen indelen</b></summary>${pots.map(a=>`<div class="hb" style="grid-template-columns:minmax(0,1fr) auto;gap:8px;align-items:center"><span>${esc(a.n)}<br><small class="mut">${esc(a.inst||a.t)} · ${esc(f(accVal(a)))}</small></span>${x11WhoSel(a).replace('<span>Van</span>','')}</div>`).join('')}</details>`:''}<p class="mut" style="font-size:13px">Potjes van je dochter of van iemand anders tellen niet mee in je eigen vermogen en budget, net als de kindrekening.</p>`)}
document.addEventListener('toggle',e=>{if(e.target.id==='x11Det'){S.cfg.x11Open=e.target.open;mark('cfg')}},true);
x3W('vermogen',()=>{const el=x2Box('vermogen','x11V');if(el)el.innerHTML=x11Card()});
Object.assign(window.__mf,{x11Set,x11People});
