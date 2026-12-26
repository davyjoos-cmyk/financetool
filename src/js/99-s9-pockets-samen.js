/* ---------- aparte pockets van een kind samenvoegen in de ene pocketrekening uit het Revolut-overzicht ---------- */
function psSug(){const out=[];const no=S.cfg.psNo||{};
 S.acc.filter(T=>!T.closed&&T.t==='Spaarrekening'&&/revolut pockets$/i.test(T.n||'')&&T.who).forEach(T=>{if(no[T.id])return;const kidA=T.sub&&S.acc.find(a=>a.id===T.sub);
  const L=S.acc.filter(a=>a!==T&&!a.closed&&a.t==='Spaarrekening'&&!/revolut pockets$/i.test(a.n||'')&&(a.who===T.who||(kidA&&a.sub===kidA.id))&&(/revolut/i.test((a.inst||'')+' '+a.n)||(kidA&&a.sub===kidA.id)||/revolut/i.test(kidA?.inst||'')));
  if(L.length)out.push({T,L,n:L.map(a=>S.tx.filter(t=>t.ac===a.id).length).reduce((x,y)=>x+y,0)})});return out}
function psCard(){const R=psSug();if(!R.length)return'';return x2Card('🧩 Pockets samenvoegen?',R.map((r,i)=>`<p style="margin:0 0 4px">Het Revolut-overzicht zet alle pockets van ${esc(r.T.who)} samen op <b>${esc(r.T.n)}</b>. Deze aparte pockets kunnen erin opgaan: <span class="mut">${esc(r.L.map(a=>a.n).join(', '))}</span>${r.n?` (${r.n} verrichtingen gaan mee)`:' (allemaal leeg)'}.</p><div class="btns"><button class="btn" data-pssam="${i}">Samenvoegen</button><button class="btn sec" data-psno="${r.T.id}">Apart laten</button></div>`).join(''))}
document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('[data-pssam],[data-psno]');if(!b)return;
 if(b.dataset.psno){S.cfg.psNo=S.cfg.psNo||{};S.cfg.psNo[b.dataset.psno]=1;mark('cfg');renderAll();return}
 const r=psSug()[+b.dataset.pssam];if(!r)return;const keep=JSON.stringify({acc:S.acc,tx:S.tx.filter(t=>r.L.some(a=>t.ac===a.id||t.fr===a.id||t.to===a.id))});
 r.L.forEach(a=>{r.T.s=Math.round(((+r.T.s||0)+(+a.s||0))*100)/100;y42Merge(r.T.id,a.id)});mark('acc');renderAll();
 toast(`${r.L.length} pockets samengevoegd in ${r.T.n}`,()=>{const k=JSON.parse(keep);S.acc=k.acc;const ids=new Set(k.tx.map(t=>t.id));S.tx=S.tx.filter(t=>!ids.has(t.id)).concat(k.tx);mark('acc','tx');renderAll()})});
x3W('vermogen',()=>{const el=x2Box('vermogen','psB');if(el)el.innerHTML=psCard()});
x3W('opschonen',()=>{const el=x2Box('opschonen','psB');if(el)el.innerHTML=psCard()});
window.__mf&&Object.assign(window.__mf,{psSug});
