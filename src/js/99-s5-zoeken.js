/* ---------- zoeken bij Verrichtingen: tijdens het zoeken alleen de resultaten, zonder voorstellen erboven ---------- */
const ZK_HIDE=['trSugBox','rfSugBox','dupSugBox','afQ','ptB','x4Vr','kdB','rcV'];
function zkApply(){const q=($('qS')&&$('qS').value||'').trim();ZK_HIDE.forEach(id=>{const e=document.getElementById(id);if(e){if(q){if(!e.hidden){e.dataset.zkh='1';e.hidden=true}}else if(e.dataset.zkh){delete e.dataset.zkh;e.hidden=false}}});
 let n=$('zkNote');if(q){if(!n){n=document.createElement('p');n.id='zkNote';n.className='mut';n.style.cssText='font-size:13px;margin:4px 0';const s=$('txSum');if(s&&s.parentNode)s.parentNode.insertBefore(n,s)}if(n)n.textContent='Zoekresultaten in al je verrichtingen, niet alleen in deze periode.'}else if(n)n.remove()}
x3W('verrichtingen',()=>{try{zkApply()}catch(e){}});
document.addEventListener('input',e=>{if(e.target&&e.target.id==='qS')setTimeout(()=>{try{zkApply()}catch(_){}},0)});
