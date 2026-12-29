/* ---------- navigatie: plek onthouden, terugknop, open kaartjes, meldingen, spring-naar-menu, inklappen, niet verspringen ---------- */
const NVG_M={};
const nvgSt=k=>{if(!NVG_M[k]){let o={};try{o=JSON.parse(localStorage.getItem(k)||'{}')||{}}catch(e){}NVG_M[k]=o}return NVG_M[k]};
const nvgPut=(k,o,max)=>{NVG_M[k]=o;const K=Object.keys(o);if(K.length>max)K.slice(0,K.length-max).forEach(x=>delete o[x]);try{localStorage.setItem(k,JSON.stringify(o))}catch(e){}};
const nvgKey=s=>String(s||'').replace(/[\d.,€%+-]+/g,'').replace(/[▾▸()·:]/g,'').replace(/\s+/g,' ').trim().slice(0,60);
const nvgSec=()=>document.getElementById('v-'+view);
{const css=document.createElement('style');css.textContent=`
@keyframes nvgHl{0%{box-shadow:0 0 0 3px var(--sky,#4af);background:rgba(80,160,255,.18)}100%{box-shadow:0 0 0 0 transparent;background:transparent}}
.nvgHl{animation:nvgHl 2.2s ease-out;border-radius:10px}
.card.nvgC>h3:first-child,.card.nvgC>h2:first-child{cursor:pointer}
.card.nvgC>h3:first-child::after,.card.nvgC>h2:first-child::after{content:'▾';display:inline-block;margin-left:6px;opacity:.5;font-size:.85em;transition:transform .2s}
.card.nvgC.nvgX>h3:first-child::after,.card.nvgC.nvgX>h2:first-child::after{transform:rotate(-90deg)}
.card.nvgX>*:not(:first-child){display:none!important}
.card.nvgX{padding-bottom:10px}
#nvgJ{display:flex;gap:6px;overflow-x:auto;padding:2px 0 10px;margin:0 0 4px;scrollbar-width:none;-webkit-overflow-scrolling:touch}
#nvgJ::-webkit-scrollbar{display:none}
#nvgJ button{flex:none;border:1px solid var(--line);background:var(--card,#123);color:inherit;border-radius:16px;padding:6px 11px;font-size:13px;white-space:normal;max-width:180px;overflow:hidden;text-align:left;line-height:1.25;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}`;document.head.appendChild(css)}

/* 1. scrollpositie per scherm onthouden */
const nvgPos={};let nvgLock=0;
addEventListener('scroll',()=>{if(Date.now()>nvgLock&&!document.body.classList.contains('sheet-open'))nvgPos[view]=scrollY},{passive:true});
function nvgGo(y){const sec=nvgSec();if(!sec)return;nvgLock=Date.now()+900;
 if(y>0){sec.style.minHeight=(y+innerHeight)+'px';clearTimeout(nvgGo._t);nvgGo._t=setTimeout(()=>{sec.style.minHeight=''},1600)}
 const go=()=>{if(Math.abs(scrollY-y)>2)scrollTo(0,y)};go();requestAnimationFrame(()=>{go();setTimeout(go,120);setTimeout(go,350)})}
addEventListener('hashchange',()=>{const h=location.hash.slice(1);if(h.includes('/'))return;const y=nvgPos[view]||0;nvgLock=Date.now()+900;setTimeout(()=>{if(!document.querySelector('.sheet:not([hidden])'))nvgGo(y);nvgSeen();nvgPass()},40)});

/* 2 + 11. na bewaren of sluiten op dezelfde plek blijven, zonder verspringen */
{const _ra=renderAll;renderAll=function(){const v=view,y=scrollY,sec=nvgSec();if(sec&&sec.offsetHeight>innerHeight){sec.style.minHeight=sec.offsetHeight+'px';clearTimeout(renderAll._t);renderAll._t=setTimeout(()=>{sec.style.minHeight=''},1200)}
 const r=_ra.apply(this,arguments);try{if(view===v&&y>0&&Math.abs(scrollY-y)>2&&!document.body.classList.contains('sheet-open')){nvgLock=Date.now()+600;scrollTo(0,y)}nvgPass()}catch(e){console.warn(e)}return r}}
function nvgFlash(id,stil){const sec=nvgSec();if(!sec||!id)return false;const e=sec.querySelector(`[data-tx="${CSS.escape(id)}"],[data-id="${CSS.escape(id)}"]`);if(!e)return false;const el=e.closest('.bl,li,tr,.card,[data-tx]')||e;
 const r=el.getBoundingClientRect();if(r.top<70||r.bottom>innerHeight-80){if(stil)return false;el.scrollIntoView({block:'center'})}el.classList.remove('nvgHl');void el.offsetWidth;el.classList.add('nvgHl');setTimeout(()=>el.classList.remove('nvgHl'),2400);return true}
{const _cs=closeSheet;closeSheet=function(){const id=editId,y=scrollY;const r=_cs.apply(this,arguments);if(id){setTimeout(()=>{if(Math.abs(scrollY-y)>2&&y>0)scrollTo(0,y);nvgFlash(id,1)},80)}return r}}

/* 3. terugknop: eerst een open venster sluiten */
function nvgBack(){const L=[...document.querySelectorAll('#sheet,#pasteBox,.sheet,[role=dialog],dialog[open]')].filter(e=>!e.hidden&&e.isConnected&&getComputedStyle(e).display!=='none'&&e.getClientRects().length);
 if(!L.length)return '';const e=L.sort((a,b)=>(parseInt(getComputedStyle(b).zIndex)||0)-(parseInt(getComputedStyle(a).zIndex)||0))[0];
 if(e.id==='sheet'){closeSheet();return 'ok'}if(e.id==='x32W'&&typeof x32Close==='function'){x32Close();return 'ok'}
 const b=[...e.querySelectorAll('button')].find(x=>/^(✕|×|x|sluiten|sluit|annuleren|klaar|terug)$/i.test(x.textContent.trim())||/sluit/i.test(x.getAttribute('aria-label')||''));
 if(b){b.click();return 'ok'}if(e.tagName==='DIALOG'){e.close();return 'ok'}if(e.classList.contains('sheet')){e.hidden=true;document.body.classList.remove('sheet-open');return 'ok'}e.remove();return 'ok'}
window.__back=nvgBack;

/* 4. opengeklapte kaartjes en lijsten blijven open */
let nvgTap=0,nvgTapEl=null;
document.addEventListener('click',e=>{const s=e.target.closest&&e.target.closest('summary');if(s){nvgTap=Date.now();nvgTapEl=s.parentElement}},true);
const nvgDKey=d=>{const s=d.querySelector(':scope>summary');return view+'|'+(d.id||nvgKey(s?s.textContent:''))};
document.addEventListener('toggle',e=>{const d=e.target;if(!(d instanceof HTMLDetailsElement)||d.id==='impBox'||!d.closest('[id^="v-"]'))return;if(d!==nvgTapEl||Date.now()-nvgTap>1200)return;const o=nvgSt('nvgD');o[nvgDKey(d)]=d.open?1:0;nvgPut('nvgD',o,400)},true);
const nvgDT={};function nvgDetails(sec){const o=nvgSt('nvgD'),now=Date.now();sec.querySelectorAll('details').forEach(d=>{if(d.id==='impBox'||d._nvg)return;d._nvg=1;const k=nvgDKey(d);if(!(k in o)||d.open===!!o[k])return;
 const h=(nvgDT[k]||[]).filter(t=>now-t<3000);if(h.length>=2)return;h.push(now);nvgDT[k]=h;d.open=!!o[k]})}

/* 10. kaartjes inklappen; wat je nooit gebruikt, start ingeklapt */
const nvgCKey=c=>{const h=c.querySelector(':scope>h3,:scope>h2');return view+'|'+nvgKey(h?h.textContent:'')};
function nvgSeen(){const sec=nvgSec();if(!sec)return;const u=nvgSt('nvgU'),d=today();sec.querySelectorAll('.card').forEach(c=>{const h=c.firstElementChild;if(!h||!/^H[23]$/.test(h.tagName))return;const k=nvgCKey(c),x=u[k]||(u[k]={n:0,c:0,d:''});if(x.d!==d){x.d=d;x.n++}});nvgPut('nvgU',u,600)}
document.addEventListener('click',e=>{const c=e.target.closest&&e.target.closest('[id^="v-"] .card');if(!c)return;const h=c.firstElementChild;if(!h||!/^H[23]$/.test(h.tagName))return;const k=nvgCKey(c);
 if(h.contains(e.target)&&c.classList.contains('nvgC')&&!e.target.closest('button,a,input,select,label,summary')){const x=!c.classList.contains('nvgX');c.classList.toggle('nvgX',x);const o=nvgSt('nvgK');o[k]=x?1:0;nvgPut('nvgK',o,600);return}
 const u=nvgSt('nvgU');(u[k]||(u[k]={n:0,c:0,d:''})).c++;nvgPut('nvgU',u,600)});
function nvgCards(sec){const o=nvgSt('nvgK'),u=nvgSt('nvgU');let i=0;const H=nvgCards.h||(nvgCards.h={});/* lange schermen: vanaf de vierde kaart standaard ingeklapt */const long=!(navigator.webdriver&&!window.__nvgLong)&&!/^(verrichtingen)$/.test(view)&&sec.querySelectorAll('.card').length>=12;
 sec.querySelectorAll('.card').forEach(c=>{const h=c.firstElementChild;if(!h||!/^H[23]$/.test(h.tagName)||c.children.length<2||c.closest('.sheet,[role=dialog]'))return;i++;const k=nvgCKey(c);
  if(!c._nvg){c._nvg=1;c.classList.add('nvgC');const x=u[k];const auto=(long&&i>3&&!nvgRecent(k))||(i>2&&x&&x.n>=7&&!x.c&&!nvgRecent(k));if(k in o?o[k]:auto)c.classList.add('nvgX');
   if(H[k]&&!c.classList.contains('nvgX')&&c.offsetHeight<H[k]){c.style.minHeight=H[k]+'px';setTimeout(()=>{c.style.minHeight=''},1500)}}
  if(!c.classList.contains('nvgX')&&!c.style.minHeight&&c.offsetHeight)H[k]=c.offsetHeight;if(nvgIO&&!c._nvgIO){c._nvgIO=1;nvgIO.observe(c)}})}

/* kaarten die je de laatste 30 dagen open bekeek, starten open */
function nvgRecent(k){const d=nvgSt('nvgO')[k];return!!d&&xDays(d,today())<=30}
function nvgMarkOpen(c){const o=nvgSt('nvgO'),k=nvgCKey(c),d=today();if(o[k]!==d){o[k]=d;nvgPut('nvgO',o,800)}}
const nvgIO=typeof IntersectionObserver==='function'?new IntersectionObserver(E=>E.forEach(e=>{const c=e.target;if(e.isIntersecting&&!c.classList.contains('nvgX')){c._nvgT=setTimeout(()=>{if(c.isConnected&&!c.classList.contains('nvgX'))nvgMarkOpen(c)},1500)}else clearTimeout(c._nvgT)}),{threshold:0.4}):null;
document.addEventListener('click',e=>{const h=e.target.closest&&e.target.closest('.card.nvgC>h3:first-child,.card.nvgC>h2:first-child');if(h){const c=h.parentElement;setTimeout(()=>{if(!c.classList.contains('nvgX'))nvgMarkOpen(c)},0)}});
/* 9. spring-naar-menu bovenaan lange schermen */
function nvgJump(sec){const cs=[...sec.querySelectorAll('.card')].filter(c=>{const h=c.firstElementChild;return h&&/^H[23]$/.test(h.tagName)&&!c.closest('.sheet,[role=dialog]')&&c.offsetParent!==null});let j=document.getElementById('nvgJ');
 if(cs.length<6){if(j&&j.parentElement===sec)j.remove();return}const T=cs.map(c=>{const h=c.firstElementChild.cloneNode(true);h.querySelectorAll('button,a,small,.mut,select,input,.badge,[data-ck]').forEach(x=>x.remove());return h.textContent.replace(/[▾⋯]/g,'').replace(/\s+/g,' ').trim()}).map(t=>t.length>52?t.slice(0,51)+'…':t);const sig=view+T.join('|');
 /* zelfde titels, maar de kaartjes zelf kunnen intussen vervangen zijn: altijd de nieuwe onthouden */if(j)j._cs=cs;if(j&&j.parentElement===sec&&j._sig===sig&&j===sec.firstElementChild)return;if(!j){j=document.createElement('nav');j.id='nvgJ';j.setAttribute('aria-label','Spring naar')}j._sig=sig;j._cs=cs;
 j.innerHTML=`<button type="button" data-nvgall="1">↕️ Alles open/dicht</button>`+T.map((t,i)=>`<button type="button" data-nvgj="${i}">${esc(t)}</button>`).join('');sec.insertBefore(j,sec.firstChild)}
document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('[data-nvgj]');if(!b)return;const j=document.getElementById('nvgJ'),sec=nvgSec();if(!j||!sec)return;const ttl=b.textContent;let c=j._cs&&j._cs[+b.dataset.nvgj];
 /* kaartje intussen opnieuw getekend: zoek het nieuwe met dezelfde titel */
 if(!c||!c.isConnected||c.offsetParent===null){nvgJump(sec);const J=document.getElementById('nvgJ'),nb=J&&[...J.querySelectorAll('[data-nvgj]')].find(x=>x.textContent===ttl);c=nb&&J._cs[+nb.dataset.nvgj]}if(!c||!c.isConnected){toast('Dit kaartje staat hier niet meer');nvgPass();return}
 if(c.classList.contains('nvgX')){c.classList.remove('nvgX');const o=nvgSt('nvgK');o[nvgCKey(c)]=0;nvgPut('nvgK',o,600)}nvgMarkOpen(c);nvgLock=Date.now()+300;c.scrollIntoView({block:'start'});c.classList.remove('nvgHl');void c.offsetWidth;c.classList.add('nvgHl');
 /* verschuift er daarna nog iets boven het kaartje, dan blijft het toch in beeld */
 const h=c.firstElementChild;if(typeof OP!=='undefined'){OP.a={v:view,y:scrollY,L:[{k:opKey(h),top:h.getBoundingClientRect().top}],self:null};opSettle()}});

function nvgPass(){const sec=nvgSec();if(!sec||sec.hidden)return;try{nvgDetails(sec);nvgCards(sec);nvgJump(sec)}catch(e){console.warn(e)}}
{let t=null;new MutationObserver(m=>{if(m.every(r=>r.target.closest&&r.target.closest('#nvgJ')))return;clearTimeout(t);t=setTimeout(nvgPass,150)}).observe(document.body,{childList:true,subtree:true})}

/* 8. melding opent het juiste scherm en springt naar het item */
{const _l=x6Log;x6Log=function(k,t,b){try{const o=nvgSt('nvgN');o[hid(k)]={k:String(k),t:String(t||'')};nvgPut('nvgN',o,300)}catch(e){}return _l.apply(this,arguments)}}
const NVG_K=[[/^(odd|kb|ret|gw|gar|imp)/,'verrichtingen'],[/^(late|soon|apl7|inv0|inv3|pol|adoc|mail)/,'archief'],[/^(bijbet|aangifte)/,'belasting'],[/^(b80|fast|wk|cust)/,'budget'],[/^(sh|low)/,'cashflow'],[/^(pr|pu|ds|yr)/,'abonnementen'],[/^(lbw|lb|chq)/,'loon'],[/^zak/,'gedeeld'],[/^x13/,'opschonen'],[/^(sync|stor)/,'instellingen'],[/^pet/,'bonnetjes'],[/^qrem/,'vermogen'],[/^b/,'budget'],[/^d/,'archief'],[/^p/,'abonnementen'],[/^g/,'doelen']];
const NVG_T=[[/factuur|betaling binnenkort|document|verzekering|vervalt|termijn/i,'archief'],[/budget|week in cijfers|stijgt snel/i,'budget'],[/tekort|saldo wordt krap/i,'cashflow'],[/betaling morgen|duurder|terugkerende|domicili|over een maand/i,'abonnementen'],[/streefdatum/i,'doelen'],[/loonbrief|vervallen binnenkort/i,'loon'],[/belasting|aangifte/i,'belasting'],[/afschriften|ongewone uitgave|garantie|retourtermijn|terugbetaling|kindrekening/i,'verrichtingen'],[/dubbele/i,'opschonen'],[/dierenvoeding/i,'bonnetjes']];
function nvgOpen(id,t,b){const o=nvgSt('nvgN')[id]||{},k=o.k||'',title=t||o.t||'';let v=(NVG_K.find(([r])=>k&&r.test(k))||[])[1]||(NVG_T.find(([r])=>r.test(title))||[])[1]||'overzicht';
 const tx=k&&S.tx.find(x=>x.id&&x.id.length>3&&k.endsWith(x.id));if(tx)v='verrichtingen';
 {const p=k&&typeof x10Pre==='function'?x10Pre(k):'';if(p&&!tx&&typeof X10V!=='undefined'&&X10V[p]&&typeof x10Go==='function'){if(!document.getElementById('sheet').hidden)closeSheet();x10Go(X10V[p][0],X10V[p][1]);return X10V[p][0]}}
 const ids=[tx&&tx.id,...Object.values(S).filter(Array.isArray).flat().filter(x=>x&&x.id&&String(x.id).length>3&&k.endsWith(String(x.id))).map(x=>String(x.id))].filter(Boolean);
 const fin=()=>{nvgPass();if(/^imp/.test(k)||/afschriften/i.test(title)){const ib=document.getElementById('impBox');if(ib){ib.open=true;ib.scrollIntoView({block:'start'})}return}
  for(const i of ids)if(nvgFlash(i)){if(tx&&typeof editTx==='function')setTimeout(()=>{editTx(tx.id);if(typeof openSheet==='function'&&document.getElementById('sheet').hidden)openSheet(true)},500);return}
  if(tx&&typeof editTx==='function'){editTx(tx.id);if(typeof openSheet==='function'&&document.getElementById('sheet').hidden)openSheet(true);return}
  const words=String(b||title).split(/[·:,\n]| — /)[0].trim().toLowerCase().slice(0,40),sec=nvgSec();if(!sec||words.length<3)return;
  const hit=[...sec.querySelectorAll('.card,li,.bl,tr,[data-tx],[data-id]')].filter(e=>e.offsetParent!==null&&e.textContent.toLowerCase().includes(words)).sort((a,b)=>a.textContent.length-b.textContent.length)[0];
  if(hit){const c=hit.closest('.card');if(c&&c.classList.contains('nvgX'))c.classList.remove('nvgX');hit.scrollIntoView({block:'center'});hit.classList.remove('nvgHl');void hit.offsetWidth;hit.classList.add('nvgHl')}};
 if(!document.getElementById('sheet').hidden)closeSheet();if(view!==v){nvgPos[v]=0;location.hash=v;setTimeout(fin,450)}else fin();return v}
window.__notifOpen=()=>{let j='';try{j=window.Android&&window.Android.takeNotif?window.Android.takeNotif():''}catch(e){}if(!j)return;try{const o=JSON.parse(j);nvgOpen(+o.id,o.t,o.b)}catch(e){console.warn(e)}};
setTimeout(()=>{try{window.__notifOpen()}catch(e){}},1500);
window.__mf&&Object.assign(window.__mf,{nvgHid:hid,nvgLog:(...a)=>x6Log(...a),nvgOpen,nvgBack,nvgPos,nvgPass,nvgFlash});

/* alles open- of dichtklappen op dit scherm */
document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('[data-nvgall]');if(!b)return;const sec=nvgSec();if(!sec)return;const C=[...sec.querySelectorAll('.card.nvgC')];const open=C.some(c=>c.classList.contains('nvgX'));const o=nvgSt('nvgK');C.forEach(c=>{c.classList.toggle('nvgX',!open);o[nvgCKey(c)]=open?0:1});nvgPut('nvgK',o,600);toast(open?'Alle kaarten open':'Alle kaarten ingeklapt')});
