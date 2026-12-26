/* ---------- geld van jezelf naar jezelf is altijd een overboeking ---------- */
const enTok=s=>normN(s).split(' ').filter(w=>w.length>=2&&!/^(to|van|naar|from|aan|de|der|den|het|mr|mevr|dhr|mevrouw|meneer)$/.test(w));
/* je eigen naam: zelf ingevuld, of geleerd van overschrijvingen naar of van je eigen rekeningnummers */
function enNames(){const set=new Set();[S.cfg.ownN||'',S.cfg.holder||''].join(',').split(',').map(s=>s.trim()).filter(Boolean).forEach(n=>set.add(n));
 if(!S.cfg.ownNoAuto){const M=y42OwnMap();const C={};S.tx.forEach(t=>{const ib=y42Cp(t);if(!ib||!M.has(ib))return;const n=String(t.x?.['Tegenpartij']||'').trim();if(enTok(n).length>=2)C[n.toUpperCase()]=(C[n.toUpperCase()]||0)+1});Object.entries(C).filter(([,c])=>c>=2).forEach(([n])=>set.add(n))}
 return[...set].filter(n=>enTok(n).length>=2)}
function enIsOwn(t,N){const T=' '+normN([t.x?.['Tegenpartij']||'',t.n||'',typeof titleOf==='function'?titleOf(t):''].join(' '))+' ';return N.some(n=>enTok(n).every(w=>T.includes(' '+w+' ')))}
function enPass(){const N=enNames();if(!N.length)return 0;const K=S.cfg.trKeep||{};let n=0;S.tx.forEach(t=>{if(t.c==='tr'||t.c==='set'||K[t.id]||t.sp&&t.sp.length||!+t.a||!t.ac)return;if(!enIsOwn(t,N))return;
 const M=y42OwnMap(),ib=y42Cp(t),a=ib&&M.get(ib);y42Apply(t,{a:a&&a.id!==t.ac?a:null,why:'van jezelf naar jezelf'});if(t.rf){t.pc=t.pc||'';delete t.rf}n++});return n}
{const _ra=renderAll;renderAll=function(){try{const n=enPass();if(n)setTimeout(()=>toast(`${n} verrichting${n>1?'en':''} van jezelf naar jezelf als overboeking gezet`),1200)}catch(e){console.warn(e)}return _ra.apply(this,arguments)}}
function enCard(){const L=enNames();return x2Card('👤 Je eigen naam',`<p class="mut" style="font-size:13px;margin-top:0">Geld van jezelf naar jezelf is altijd een overboeking, nooit een uitgave, inkomen of terugbetaling. De app leert je naam uit overschrijvingen tussen je eigen rekeningen; vul hem hier aan als dat nog niet gebeurde.</p>
 <input id="enN" value="${esc(S.cfg.ownN||'')}" placeholder="${esc(L.join(', ')||'Voornaam Achternaam')}" aria-label="Je naam zoals op je afschriften" style="width:100%"><div class="btns"><button class="btn" id="enS">Bewaren</button></div>${L.length?`<p class="mut" style="font-size:13px">Herkend: ${esc(L.join(', '))}</p>`:''}`)}
document.addEventListener('click',e=>{if(e.target.id!=='enS')return;S.cfg.ownN=$('enN').value.split(',').map(s=>s.replace(/\s+/g,' ').trim()).filter(s=>enTok(s).length>=2).slice(0,6).join(', ');mark('cfg');renderAll();toast('Naam bewaard')});
x3W('instellingen',()=>{const el=x2Box('instellingen','enB');if(el&&!el.contains(document.activeElement))el.innerHTML=enCard()});
window.__mf&&Object.assign(window.__mf,{enNames,enPass,enIsOwn});
