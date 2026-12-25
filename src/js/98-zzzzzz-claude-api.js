/* ---------- Claude API: vaste context, modelkeuze en verbruik ---------- */
/* vaste context voor elke vraag aan Claude (wordt gecachet, dus goedkoop bij herhaling) */
window.MF_CTX=()=>{try{const top=S.cats.filter(c=>!c.p).sort((a,b)=>a.id<b.id?-1:1);
 return 'Categorieën in de app (id: naam › subcategorieën):\n'+top.map(c=>`${c.id}: ${c.n}${S.cats.some(k=>k.p===c.id)?' › '+S.cats.filter(k=>k.p===c.id).sort((a,b)=>a.id<b.id?-1:1).map(k=>`${k.id} ${k.n}`).join('; '):''}`).join('\n')+'\nSpeciale categorieën: inc Inkomen, div Dividend en rente, tr Overboeking eigen rekening.'}catch(e){return''}};
const X29M=[['auto','Automatisch: Haiku voor korte vragen, Sonnet voor foto\'s en opzoekwerk (aanbevolen)'],['claude-haiku-5-5','Altijd Haiku 5.5 (goedkoopst)'],['claude-sonnet-5-6','Altijd Sonnet 5.6'],['claude-opus-5-6','Altijd Opus 5.6 (duurst)']];
function x29Use(){const u=window.MF_AIUSE&&window.MF_AIUSE();if(!u||!u.n)return'Nog geen vragen aan Claude deze maand.';let mon=u.m;try{mon=new Date(u.m+'-01').toLocaleDateString('nl-BE',{month:'long'})}catch(e){}
 const tok=n=>n>=1e6?(n/1e6).toFixed(1).replace('.',',')+' mln':n>=1e3?Math.round(n/1e3)+'k':String(n);const hit=u.cr+u.cw+u.i?Math.round(u.cr/(u.cr+u.cw+u.i)*100):0;
 return `Verbruik in ${mon}: ${u.n} vra${u.n===1?'ag':'gen'}, ${tok(u.i+u.cw+u.cr)} tokens in, ${tok(u.o)} uit${u.ws?`, ${u.ws} zoekopdrachten`:''}${hit?`, ${hit}% uit de cache`:''}. Kost ongeveer $ ${u.usd.toFixed(2).replace('.',',')}.`}
function x29Ui(){if(!window.MF_APK)return;const k=$('apiKey');if(!k)return;let w=$('x29W');if(!w){w=document.createElement('div');w.id='x29W';w.className='form';k.closest('.form').after(w)}
 let cur='auto';try{cur=localStorage.getItem('mf-model')||'auto'}catch(e){}if(!X29M.some(m=>m[0]===cur))cur='auto';
 w.innerHTML=`<label>Claude-model<select id="x29S">${X29M.map(([v,l])=>`<option value="${v}"${v===cur?' selected':''}>${esc(l)}</option>`).join('')}</select><small class="hint" id="x29U">${esc(x29Use())}</small></label>`;
 $('x29S').onchange=e=>{try{localStorage.setItem('mf-model',e.target.value)}catch(_){}toast('Model ingesteld')}}
x3W('instellingen',x29Ui);
Object.assign(window.__mf,{x29Use,x29Ui});
