/* ---------- meldingen: één dagbericht om 9 uur, later herinneren, en opruimen wat opgelost is ---------- */
/* dringend: geld tekort, vervallen of bijna vervallen facturen, belasting, een koppeling die toestemming nodig heeft */
const ND_K=/^(sh|low|late|soon|apl|bijbet|hub(?!q)|eb)/,ND_T=/^(factuur|belasting betalen|betaling morgen|tekort)/i;
const ndOn=()=>S.cfg.ndDay!==0,nd9=()=>{const d=new Date();d.setHours(9,0,0,0);return d.getTime()};
function ndSend(k,t,b){if(!ndOn()||ND_K.test(k)){try{window.Android.notifyNow(hid(k),t,b)}catch(e){}return}
 try{x6Log(k,t,b)}catch(e){}const Q=S.cfg.ndQ=S.cfg.ndQ||[];if(!Q.some(x=>x.k===k))Q.push({k,t,b:String(b||'').slice(0,160),at:Date.now()});if(Q.length>40)Q.splice(0,Q.length-40);mark('cfg')}
/* L = geplande meldingen; niet-dringende van dezelfde dag worden samen één bericht, met wat er nog in de wachtrij zit */
function ndBundle(L){if(!ndOn())return L;const l9=nd9(),now=Date.now(),last=now>=l9?l9:l9-864e5;S.cfg.ndQ=(S.cfg.ndQ||[]).filter(x=>x.at>=last&&!ndSolved(x));const nx=now<l9?l9:l9+864e5,D={},out=[],day=t=>ymd(new Date(t));
 const zz=(S.cfg.inbox||[]).filter(x=>x.z);const put=(at,t,b)=>{const k=day(at),o=D[k]=D[k]||{at:new Date(at).setHours(9,0,0,0),L:[]};if(!o.L.some(x=>x.t===t&&x.b===b))o.L.push({t,b})};
 L.forEach(x=>ND_T.test(x.t)||x.t==='Je week in cijfers'?out.push(x):put(x.at,x.t,x.b));S.cfg.ndQ.forEach(x=>put(nx,x.t,x.b));zz.forEach(x=>{const t=pd(x.z).getTime()+9*36e5;if(t>now)put(t,'Herinnering: '+x.t,x.b)});
 Object.entries(D).forEach(([k,o])=>{if(o.at<=now)return;if(o.L.length===1){out.push({id:hid('dag'+k),at:o.at,t:o.L[0].t,b:o.L[0].b});return}out.push({id:hid('dag'+k),at:o.at,t:`Dagbericht: ${o.L.length} dingen`,b:o.L.slice(0,8).map(x=>`• ${x.t}${x.b?': '+x.b:''}`).join('\n')+(o.L.length>8?`\n• en nog ${o.L.length-8}`:'')})});return out}
{const _n=nvgOpen;nvgOpen=function(id,t){if(/^dagbericht/i.test(t||'')){x6Inbox();return}return _n.apply(this,arguments)}}
/* ---- opgelost? alleen als dat zeker is ---- */
function ndSolved(x){const k=String(x.k||''),td=today(),tx=n=>S.tx.find(t=>t.id===k.slice(n)),mo=td.slice(0,7);try{let m;
  if((m=k.match(/^(late|soon|apl7)(.+)$/))){const i=plOf('inv').find(v=>v.id===m[2]);return!i||i.st==='paid'}
  if(k.startsWith('b80'))return!k.endsWith(curPer());if((m=k.match(/^sh(.+)(\d{4}-\d{2}-\d{2})$/)))return m[2]!==td||!xShort().some(o=>o.a.id===m[1]);
  if(k.startsWith('ds')){const n=k.slice(2);return!!(S.cfg.dsSeen||{})[n]||S.sub.some(s=>s.n&&normN(s.n)===n)}
  if(k.startsWith('odd')){const t=tx(3);return!t||!!(S.cfg.oddOk||{})[t.id]}if(/^nrg/.test(k))return!tx(3);if(/^ret/.test(k))return!tx(3);
  if((m=k.match(/^(stor|zak.*|cust)(\d{4}-\d{2})$/)))return m[2]!==mo;if(k.startsWith('gw')){const t=tx(2);return!t||!t.gw||t.gw<td}if(k.startsWith('gar')){const t=tx(3);return!t||!t.gar||!t.gar.ret||t.gar.ret<td}
  if((m=k.match(/^pol.*(\d{4}-\d{2}-\d{2})$/)))return m[1]<td;if((m=k.match(/^aangifte(\d{4})$/)))return m[1]!==td.slice(0,4)||td.slice(5)>'07-15';if((m=k.match(/^inc.*(\d{4}-\d{2})$/)))return m[1]<addM(mo,-1);
  if((m=k.match(/^promo(\d{4}-\d{2}-\d{2})$/)))return xDays(m[1],td)>7;
  if(k.startsWith('hub')&&!/^hub[qt]/.test(k)){const c=DHC.filter(c=>k.startsWith('hub'+c.id)).sort((a,b)=>b.id.length-a.id.length)[0];return!!c&&!dhS.e[c.id]}if(/^hubt/.test(k)){const s=dhS.eb.find(s=>k.startsWith('hubt'+s.id));return!s||ebDays(s)>14}
 }catch(e){}return false}
function ndClean(){if(S.demo)return 0;const L=S.cfg.inbox||[],td=today(),done=[],keep=[];let ch=0;L.forEach(x=>{const age=x.d?xDays(String(x.d).slice(0,10),td):0;if(x.z&&x.z<=td){delete x.z;x.r=0;ch=1}
  if(ndSolved(x)){done.push({t:x.t,b:x.b,d:td});return}if(!x.z&&(age>90||x.r&&age>30)){ch=1;return}keep.push(x)});
 if(!done.length&&!ch)return 0;S.cfg.inbox=keep;if(done.length)S.cfg.ndOk=done.concat(S.cfg.ndOk||[]).slice(0,20);mark('cfg');x6Badge();return done.length}
{let last=0;const _r=renderAll;renderAll=function(){const r=_r.apply(this,arguments);if(Date.now()-last>20000){last=Date.now();setTimeout(()=>{/* niet opruimen terwijl de lijst open staat: de knoppen verwijzen naar de plaats in de lijst */const o=$('x6Inbox');if(o&&!o.hidden)return;try{ndClean()}catch(e){console.warn(e)}},1200)}return r}}
setTimeout(()=>{try{ndClean()}catch(e){}},7000);
/* uitgestelde meldingen tellen niet mee in de bel */
x6Badge=function(){const n=(S.cfg.inbox||[]).filter(x=>!x.r&&!x.z).length,b=$('x6Bell');if(b){b.dataset.n=n>99?'99+':String(n||'');b.setAttribute('aria-label',`Meldingen${n?': '+n+' ongelezen':''}`)}};
/* ---- in het venster: Later, uitgesteld en opgelost ---- */
const ndLater=()=>{const td=today();return[['Morgen',xAddD(td,1)],['Volgende week',xAddD(td,7)],['Volgende maand',xAddMo(td,1)]]};
{const _i=x6Inbox;x6Inbox=function(){ndClean();const r=_i.apply(this,arguments);try{const L=S.cfg.inbox||[],box=$('x6Inbox'),card=box.querySelector('.card');const Z=L.map((x,i)=>[x,i]).filter(([x])=>x.z);
  box.querySelectorAll('[data-x6in]').forEach(b=>{const i=+b.dataset.x6in,x=L[i],row=b.closest('.hb');if(!x||!row)return;let n=row.nextElementSibling;const mine=[row];while(n&&(n.classList.contains('x10a')||n.dataset.sgwhy!=null)){mine.push(n);n=n.nextElementSibling}
   if(x.z){mine.forEach(e=>e.hidden=true);mine.forEach(e=>e.style.display='none');return}const w=mine.find(e=>e.dataset.sgwhy!=null);const h=`<select data-ndz="${i}" aria-label="Later herinneren aan ${esc(x.t)}" style="width:auto;min-height:40px;font-size:14px"><option value="">Later…</option>${ndLater().map(([l,v])=>`<option value="${v}">${l}</option>`).join('')}</select>`;
   const d=document.createElement('div');d.className='ndR';d.style.cssText='display:flex;gap:14px;align-items:center;margin:0 0 8px';(w||mine[mine.length-1]).after(d);if(w)d.append(w);d.insertAdjacentHTML('beforeend',h)});
  if(Z.length)card.insertAdjacentHTML('beforeend',`<details style="margin-top:14px"><summary style="cursor:pointer;min-height:44px;display:flex;align-items:center">⏰ Later (${Z.length})</summary>${Z.map(([x,i])=>x2Row(esc(x.t),`<button type="button" class="btn ghost" data-ndnu="${i}" style="min-height:40px">Nu tonen</button>`,`${esc(x.b||'')} · komt terug op ${esc(dLbl(x.z))}`)).join('')}</details>`);
  const D=S.cfg.ndOk||[];if(D.length)card.insertAdjacentHTML('beforeend',`<details style="margin-top:6px"><summary style="cursor:pointer;min-height:44px;display:flex;align-items:center">✓ Vanzelf opgeruimd (${D.length})</summary>${D.map(x=>x2Row(esc(x.t),'',`${esc(x.b||'')} · opgelost op ${esc(dLbl(x.d))}`)).join('')}</details>`)}catch(e){console.warn(e)}return r}}
document.addEventListener('change',e=>{const s=e.target.closest&&e.target.closest('[data-ndz]');if(s&&s.value){const x=(S.cfg.inbox||[])[+s.dataset.ndz];if(!x)return;x.z=s.value;mark('cfg');x6Badge();x6Inbox();toast(`Ik herinner je eraan op ${dLbl(x.z)}`,()=>{delete x.z;mark('cfg');x6Badge();x6Inbox()});return}
 if(e.target.id==='ndDay'){S.cfg.ndDay=e.target.checked?1:0;mark('cfg');toast(e.target.checked?'Gewone meldingen komen samen om 9 uur':'Elke melding komt weer apart')}});
document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('[data-ndnu]');if(!b)return;const x=(S.cfg.inbox||[])[+b.dataset.ndnu];if(x){delete x.z;x.r=0;mark('cfg');x6Badge();x6Inbox()}});
x3W('instellingen',()=>{const c=$('ntCard');if(!c||$('ndDay'))return;const l=document.createElement('div');l.innerHTML=`<label class="chk" style="display:flex;gap:10px;align-items:center;min-height:44px"><input type="checkbox" id="ndDay" style="width:20px;height:20px;min-height:20px;accent-color:var(--sky)"> Gewone meldingen bundelen in één dagbericht om 9 uur</label><p class="mut" style="font-size:14px;margin:0 0 8px">Dringende meldingen komen altijd meteen: een dreigend tekort, een factuur of belasting die vervalt, en een koppeling die je toestemming vraagt.</p>`;($('bioRow')||c.lastElementChild).before(l);$('ndDay').checked=ndOn()});
try{x6Badge()}catch(e){}
window.__mf&&Object.assign(window.__mf,{ndSend,ndBundle,ndSolved,ndClean,x6InboxT:()=>x6Inbox()});
