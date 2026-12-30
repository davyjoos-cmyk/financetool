/* ---------- bestanden op een verrichting slepen (gesplitst scherm); de tabletindeling zelf staat in 99-s99u ---------- */
const _y44css=document.createElement('style');_y44css.textContent='.y44drop{outline:3px dashed var(--sky)!important;outline-offset:-3px}';document.head.appendChild(_y44css);
/* bonnetjes en pdf's op een verrichting slepen (vanuit een andere app in gesplitst scherm, of een bestand) */
function y44TxOf(el){const r=el&&el.closest&&el.closest('[data-id],[data-tx],[data-edit]');if(!r)return null;const id=r.dataset.id||r.dataset.tx||r.dataset.edit;return S.tx.find(t=>t.id===id)?id:null}
async function y44Attach(id,files){const t=S.tx.find(x=>x.id===id);if(!t)return;let n=0;for(const f of files){if(!f)continue;try{const fid=await x12Store(f,'bijlage',{tx:id});if(!fid)continue;t.att=(t.att||[]).concat([{id:fid,n:String(f.name).slice(0,80)}]);n++;
  /* een foto van een bonnetje: artikelen erbij laten lezen */
  if(/^image\//.test(f.type||'')&&typeof ocrReceipt==='function'&&!(t.it&&t.it.length)){const j=typeof x31First==='function'&&x31First()?await askJSON(rcPrompt(false),{images:[f]}).catch(()=>null):await ocrReceipt(f).catch(()=>null);if(j&&Array.isArray(j.artikelen)&&j.artikelen.length)t.it=j.artikelen.map(a=>({n:String(a.naam||a.n||'').slice(0,80),a:Math.abs(+num(String(a.bedrag??a.a??''))||0)})).filter(a=>a.n)}}catch(e){console.warn(e)}}
 mark('tx-'+t.d.slice(0,7));toast(n?`${n} bestand${n===1?'':'en'} gekoppeld aan ${titleOf(t)}`:'Koppelen lukte niet');try{R[view]()}catch(e){}}
let y44Over=null;document.addEventListener('dragover',e=>{const id=y44TxOf(e.target);if(!id||!e.dataTransfer||![...e.dataTransfer.types||[]].includes('Files'))return;e.preventDefault();e.dataTransfer.dropEffect='copy';const r=e.target.closest('[data-id],[data-tx],[data-edit]');if(y44Over!==r){y44Over?.classList.remove('y44drop');y44Over=r;r.classList.add('y44drop')}});
document.addEventListener('dragleave',e=>{if(y44Over&&!y44Over.contains(e.relatedTarget)){y44Over.classList.remove('y44drop');y44Over=null}});
document.addEventListener('drop',e=>{const id=y44TxOf(e.target);y44Over?.classList.remove('y44drop');y44Over=null;if(!id||!e.dataTransfer||!e.dataTransfer.files.length)return;e.preventDefault();y44Attach(id,[...e.dataTransfer.files])});
Object.assign(window.__mf,{y44Attach});
