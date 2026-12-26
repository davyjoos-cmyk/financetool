/* ---------- een bestelling of factuur als tekst plakken (uit een mail of webpagina) ---------- */
const PT_CAT=[[/bril|lens|glazen|optiek|optic|multifoca|monture|frame/i,/optiek|optic|bril/i],[/apotheek|pharma/i,/apotheek/i]];
function ptCat(T){for(const[re,cr]of PT_CAT)if(re.test(T)){const c=S.cats.find(c=>cr.test(c.n));if(c)return c.id}return''}
function ptCard(){return x2Card('📋 Bestelling of factuur plakken',`<p class="mut" style="font-size:13px;margin-top:0">Kopieer de tekst van een bestelbevestiging of factuur (uit je mail of een webpagina) en plak ze hier.</p>
 <textarea id="ptT" rows="5" style="width:100%" placeholder="Plak hier de tekst" aria-label="Tekst van de bestelling"></textarea>
 <div style="display:grid;grid-template-columns:minmax(0,1fr) auto;gap:6px;margin-top:6px"><input id="ptW" placeholder="Winkel (als die niet in de tekst staat)" aria-label="Winkel" maxlength="80"><button class="btn" id="ptGo">Inlezen</button></div><p id="ptM" class="mut" role="status" style="font-size:13px;margin:6px 0 0"></p>`)}
async function ptGo(T,shop){T=String(T||'').trim();shop=String(shop||'').trim();if(T.length<20)return'Plak eerst de tekst van de bestelling.';
 if(bmIs(T)){const j=bmParse(T,'');if(j){if(shop)j.winkel=shop;else if(j.winkel==='Webshop')return'Vul de winkel in; die staat niet in de tekst.';const c=ptCat(T);if(c)j.categorie=c;const r=bmSave(j);return bmMsg(r,j)||'Deze bestelling stond er al.'}}
 if(typeof x31Can==='function'&&x31Can()&&typeof x31One==='function'){const r=await x31One(((shop?'Winkel: '+shop+'\n':'')+T).split('\n'),'geplakte tekst');return r.msg}
 return'Deze tekst herkende ik niet. Met een Claude-sleutel bij Instellingen kan Claude hem lezen.'}
document.addEventListener('click',async e=>{if(e.target.id!=='ptGo')return;const b=e.target;b.disabled=true;$('ptM').textContent='Bezig…';try{const m=await ptGo($('ptT').value,$('ptW').value);$('ptM').textContent=m;toast(m);if(/ingelezen|artikelen|gelezen|gekoppeld|aangevuld/i.test(m)){$('ptT').value='';renderAll()}}catch(err){$('ptM').textContent='Inlezen lukte niet.'}b.disabled=false});
x3W('verrichtingen',()=>{const el=x2Box('verrichtingen','ptB');if(!el||el.contains(document.activeElement))return;el.innerHTML=ptCard();const ib=$('impBox');if(ib&&ib.parentNode&&ib.nextSibling!==el)ib.parentNode.insertBefore(el,ib.nextSibling)});
window.__mf&&Object.assign(window.__mf,{ptGo});
