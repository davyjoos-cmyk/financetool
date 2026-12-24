/* ===== meldingen: rechtstreeks aanpassen ===== */
const X10V={fast:['inzichten','stijgt'],b80:['budget','budget'],qrem:['overzicht','Kwartaalcontrole'],cust:['vermogen','beurzen'],low:['overzicht','krap'],chq:['vermogen','cheques'],pu:['bonnetjes','Duurder'],late:['planner','Facturen'],soon:['planner','Facturen'],apl7:['overzicht','Afbetalingsplan'],bijbet:['loon','Bedrijfsvoorheffing'],lbw:['loon','Loonbrief'],pol:['planner','Verzekeringen'],zak:['vermogen','Zakgeld'],pet:['inzichten','Dierenvoeding'],ds:['abonnementen','terugkerende'],yr:['planner','jaarlijkse'],mail:['planner','mail'],stor:['instellingen','Opslag'],ret:['planner','Teruggestuurd'],x13:['opschonen','Dubbel ingelezen']};
const X10P=Object.keys(X10V).concat(['kb','odd']).sort((a,b)=>b.length-a.length);
const x10Pre=k=>X10P.find(p=>String(k).startsWith(p))||'';
const x10Tx=(k,p)=>{const id=String(k).slice(p.length);return S.tx.find(t=>t.id===id)};
function x10Acts(x){const p=x10Pre(x.k);const A=[];
 if(p==='kb'||p==='odd'||p==='ret'){const t=x10Tx(x.k,p);if(t){A.push(['edit','✏️ Aanpassen']);if(p==='kb')A.push(['move','🔀 Andere rekening']);if(p==='odd')A.push(['ok','👍 Klopt'])}}
 else if(p==='ds'){A.push(['dadd','➕ Abonnement']);A.push(['dign','Negeren'])}
 else if(p==='apl7'||p==='soon'){const i=plOf('inv').find(v=>v.id===String(x.k).slice(p.length));if(i&&i.ogm)A.push(['ogm','📋 Mededeling'])}
 if(X10V[p])A.push(['go','Bekijken ›']);return A}
function x10Go(view,kw){$('x6Inbox').hidden=true;const all=['overzicht','planner','abonnementen','budget','inzichten','vermogen','beleggingen','loon','belasting','bonnetjes','opschonen','instellingen'];const views=view&&$('v-'+view)?[view,...all.filter(v=>v!==view)]:all;
 const tryV=i=>{if(i>=views.length)return;const v=views[i];location.hash=v;setTimeout(()=>{const sec=$('v-'+v);const c=sec&&[...sec.querySelectorAll('.card')].find(c=>(c.querySelector('h3')?.textContent||'').toLowerCase().includes(String(kw).toLowerCase()));if(c){c.scrollIntoView({behavior:'smooth',block:'start'});c.style.transition='box-shadow .3s';c.style.boxShadow='0 0 0 3px var(--sky)';setTimeout(()=>{c.style.boxShadow=''},2200)}else if(i+1<views.length)tryV(i+1);else location.hash=views[0]},350)};tryV(0)}
function x10Do(i,a){const L=S.cfg.inbox||[];const x=L[i];if(!x)return;const p=x10Pre(x.k);x.r=1;mark('cfg');try{x6Badge()}catch(e){}
 const t=(p==='kb'||p==='odd'||p==='ret')?x10Tx(x.k,p):null;
 if(a==='edit'&&t){$('x6Inbox').hidden=true;location.hash='verrichtingen';setTimeout(()=>{editTx(t.id);openSheet(true)},250);return}
 if(a==='move'&&t){$('x6Inbox').hidden=true;x7Pick('Naar welke rekening?',ac=>x7Move([t.id],ac,'vanuit melding'));return}
 if(a==='ok'&&t){S.cfg.oddOk=S.cfg.oddOk||{};S.cfg.oddOk[t.id]=1;mark('cfg');toast('Onthouden: dit is in orde');x6Inbox();return}
 if(a==='dadd'||a==='dign'){const b=document.createElement('button');b.hidden=true;b.dataset[a==='dadd'?'dadd':'x2ds']=String(x.k).slice(2);document.body.appendChild(b);b.click();b.remove();x6Inbox();return}
 if(a==='ogm'){const v=plOf('inv').find(q=>q.id===String(x.k).slice(p.length))?.ogm||'';try{navigator.clipboard.writeText(v).then(()=>toast('Mededeling gekopieerd'),()=>prompt('Kopieer de mededeling',v))}catch(_){prompt('Kopieer de mededeling',v)}x6Inbox();return}
 const V=X10V[p];x10Go(V&&V[0],V?V[1]:x.t)}
{const _ib=x6Inbox;x6Inbox=function(){const r=_ib.apply(this,arguments);try{const L=S.cfg.inbox||[];document.querySelectorAll('#x6Inbox [data-x6in]').forEach(b=>{const i=+b.dataset.x6in,x=L[i];if(!x)return;const row=b.closest('.hb');if(!row||row.querySelector('.x10a'))return;const A=x10Acts(x);const sp=row.querySelector('span');if(sp){sp.style.cursor='pointer';sp.dataset.x10main=i}if(!A.length)return;const d=document.createElement('div');d.className='x10a';d.style.cssText='grid-column:1/-1;display:flex;flex-wrap:wrap;gap:6px;margin:-2px 0 6px';d.innerHTML=A.map(([k,l])=>`<button type="button" class="btn ghost" data-x10a="${i}|${k}" style="min-height:32px;padding:2px 10px;font-size:14px">${l}</button>`).join('');row.after(d)})}catch(e){}return r}}
document.addEventListener('click',e=>{const b=e.target.closest('[data-x10a]');if(b){const [i,a]=b.dataset.x10a.split('|');x10Do(+i,a);return}const m=e.target.closest('[data-x10main]');if(m){const x=(S.cfg.inbox||[])[+m.dataset.x10main];if(!x)return;const A=x10Acts(x);x10Do(+m.dataset.x10main,A.length?A[0][0]:'go')}});
Object.assign(window.__mf,{x10Acts,x10Pre});
