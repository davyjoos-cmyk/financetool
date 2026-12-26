/* ---------- tablet: brede indeling, draaien, dashboard, slepen naar een verrichting ---------- */
const y44Wide=()=>innerWidth>=1000;
const _y44css=document.createElement('style');_y44css.textContent=`
@media (min-width:1000px){
 body.y44side main{margin-right:460px;transition:margin .2s}
 body.y44side #sheet{left:auto;right:0;width:460px;align-items:stretch;justify-content:stretch;background:none;pointer-events:none}
 body.y44side #sheet .sheet-bg{display:none}
 body.y44side #sheet>.sheet-b{pointer-events:auto;height:100vh;height:100dvh;max-height:100dvh;border-radius:0;width:100%;box-shadow:-8px 0 30px #0006;overflow:auto}
 body.y44side .row.y44on,body.y44side [data-id].y44on{outline:2px solid var(--sky);outline-offset:-2px;border-radius:10px}
 #y44D .y44g{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px}
 #y44D .y44t{background:var(--bg3);border-radius:14px;padding:10px 12px}
 #y44D .y44t small{display:block;color:var(--mut)}#y44D .y44t b{font-size:22px;font-variant-numeric:tabular-nums}
}
@media (min-width:1400px){.view:not(#v-verrichtingen):not(#v-instellingen){column-count:3}}
@media (max-width:999px){#y44D{display:none}}
.y44drop{outline:3px dashed var(--sky)!important;outline-offset:-3px}`;document.head.appendChild(_y44css);
/* lijst links, details rechts: het bewerkvenster wordt een zijpaneel en de lijst blijft bruikbaar */
function y44Side(){const sh=$('sheet');const on=y44Wide()&&sh&&!sh.hidden&&view==='verrichtingen';document.body.classList.toggle('y44side',!!on)}
new MutationObserver(y44Side).observe(document.documentElement,{attributes:true,subtree:true,attributeFilter:['hidden']});
/* draaien of het venster groter/kleiner maken: opnieuw tekenen zodat grafieken en kolommen passen */
let y44W=innerWidth,y44T=null;addEventListener('resize',()=>{clearTimeout(y44T);y44T=setTimeout(()=>{if(Math.abs(innerWidth-y44W)<40)return;const was=y44W>=1000,nu=innerWidth>=1000;y44W=innerWidth;y44Side();try{R[view]()}catch(e){}if(was!==nu)try{renderAll()}catch(e){}},250)});
addEventListener('orientationchange',()=>setTimeout(()=>{y44W=0;dispatchEvent(new Event('resize'))},300));
/* dashboard bovenaan Overzicht op een groot scherm */
function y44Dash(){const m=curPer();const st=monthStats(m);const bud=sum(S.cats.filter(c=>!c.p&&catG(c.id)!=='spaar'),c=>+budOf(c)||0);const left=bud-st.exp;
 const cash=sum(S.acc.filter(a=>/zicht|spaar|contant/i.test(a.t||'')),a=>+accVal(a)||0);const due=plOf('inv').filter(i=>i.st!=='paid'&&i.due&&i.due<=xAddD(today(),30));const dueS=sum(due,i=>Math.abs(+i.a||0));
 const M=[];let p=m;for(let i=0;i<6;i++){M.unshift(p);p=addM(p,-1)}const S6=M.map(x=>monthStats(x));const mx=Math.max(1,...S6.map(s=>Math.max(s.inc,s.exp)));
 const bars=S6.map((s,i)=>`<div style="flex:1;display:flex;flex-direction:column;align-items:center;gap:2px"><div style="display:flex;gap:2px;align-items:flex-end;height:70px"><span title="inkomsten" style="width:10px;background:var(--pos);border-radius:3px;height:${Math.round(s.inc/mx*70)}px"></span><span title="uitgaven" style="width:10px;background:var(--neg);border-radius:3px;height:${Math.round(s.exp/mx*70)}px"></span></div><small class="mut">${esc(mLbl(M[i]).slice(0,3))}</small></div>`).join('');
 return`<div class="card" id="y44D" style="column-span:all"><div class="y44g"><div class="y44t"><small>Op je rekeningen</small><b>${esc(f2(cash))}</b></div><div class="y44t"><small>Budget over deze periode</small><b class="${left<0?'neg':'pos'}">${esc(f2(left))}</b></div><div class="y44t"><small>Te betalen (30 dagen)</small><b>${esc(f2(dueS))}</b><small>${due.length} factu${due.length===1?'ur':'ren'}</small></div><div class="y44t"><small>Nettovermogen</small><b>${esc(f2(netW()))}</b></div></div>
  <div style="display:flex;gap:6px;margin-top:10px;align-items:flex-end">${bars}</div><small class="mut">Inkomsten (groen) en uitgaven (rood), laatste 6 maanden</small></div>`}
x3W('overzicht',()=>{if(!y44Wide())return;const v=$('v-overzicht');if(!v)return;$('y44D')?.remove();const h=v.querySelector('h2');const d=document.createElement('div');d.innerHTML=y44Dash();(h?h.nextSibling:v.firstChild)?v.insertBefore(d.firstChild,h?h.nextSibling:v.firstChild):v.appendChild(d.firstChild)});
/* bonnetjes en pdf's op een verrichting slepen (vanuit een andere app in gesplitst scherm, of een bestand) */
function y44TxOf(el){const r=el&&el.closest&&el.closest('[data-id],[data-tx],[data-edit]');if(!r)return null;const id=r.dataset.id||r.dataset.tx||r.dataset.edit;return S.tx.find(t=>t.id===id)?id:null}
async function y44Attach(id,files){const t=S.tx.find(x=>x.id===id);if(!t)return;let n=0;for(const f of files){if(!f)continue;try{const fid=await x12Store(f,'bijlage',{tx:id});if(!fid)continue;t.att=(t.att||[]).concat([{id:fid,n:String(f.name).slice(0,80)}]);n++;
  /* een foto van een bonnetje: artikelen erbij laten lezen */
  if(/^image\//.test(f.type||'')&&typeof ocrReceipt==='function'&&!(t.it&&t.it.length)){const j=typeof x31First==='function'&&x31First()?await askJSON(rcPrompt(false),{images:[f]}).catch(()=>null):await ocrReceipt(f).catch(()=>null);if(j&&Array.isArray(j.artikelen)&&j.artikelen.length)t.it=j.artikelen.map(a=>({n:String(a.naam||a.n||'').slice(0,80),a:Math.abs(+num(String(a.bedrag??a.a??''))||0)})).filter(a=>a.n)}}catch(e){console.warn(e)}}
 mark('tx-'+t.d.slice(0,7));toast(n?`${n} bestand${n===1?'':'en'} gekoppeld aan ${titleOf(t)}`:'Koppelen lukte niet');try{R[view]()}catch(e){}}
let y44Over=null;document.addEventListener('dragover',e=>{const id=y44TxOf(e.target);if(!id||!e.dataTransfer||![...e.dataTransfer.types||[]].includes('Files'))return;e.preventDefault();e.dataTransfer.dropEffect='copy';const r=e.target.closest('[data-id],[data-tx],[data-edit]');if(y44Over!==r){y44Over?.classList.remove('y44drop');y44Over=r;r.classList.add('y44drop')}});
document.addEventListener('dragleave',e=>{if(y44Over&&!y44Over.contains(e.relatedTarget)){y44Over.classList.remove('y44drop');y44Over=null}});
document.addEventListener('drop',e=>{const id=y44TxOf(e.target);y44Over?.classList.remove('y44drop');y44Over=null;if(!id||!e.dataTransfer||!e.dataTransfer.files.length)return;e.preventDefault();y44Attach(id,[...e.dataTransfer.files])});
Object.assign(window.__mf,{y44Dash,y44Attach,y44Side});
