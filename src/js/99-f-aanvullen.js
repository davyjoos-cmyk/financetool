/* ---------- eigen sleutelwoorden voor de mail, aanvullingen bevestigen, begunstigden uit facturen ---------- */
/* sleutelwoorden */
function afKwSend(){try{if(window.Android&&window.Android.mailKw)window.Android.mailKw(String(S.cfg.mkw||''))}catch(e){}}
function afKwCard(){return x2Card('🔑 Eigen sleutelwoorden voor je mail',`<p class="mut" style="font-size:13px;margin-top:0">De app zoekt al naar woorden zoals factuur, bestelling en betaling in het onderwerp en de afzender. Voeg hier je eigen woorden toe, gescheiden door komma's, bijvoorbeeld een winkel of een afzender.</p>
 <textarea id="afKw" rows="2" style="width:100%" aria-label="Eigen sleutelwoorden" placeholder="bv. esmokingspain, mijn garage, huurcontract">${esc(S.cfg.mkw||'')}</textarea><div class="btns"><button class="btn" id="afKwS">Bewaren</button></div>`)}
document.addEventListener('click',e=>{if(e.target.id!=='afKwS')return;S.cfg.mkw=$('afKw').value.split(/[,\n]/).map(s=>s.trim()).filter(s=>s.length>=2).slice(0,60).join(', ');mark('cfg');afKwSend();toast('Sleutelwoorden bewaard; ze tellen vanaf de volgende zoektocht');renderAll()});
x3W('instellingen',()=>{const el=x2Box('instellingen','afK');if(!el)return;el.innerHTML=afKwCard();const m=$('x3S');if(m&&m.nextSibling!==el)m.parentNode.insertBefore(el,m.nextSibling)});
setTimeout(afKwSend,2000);
/* aanvullingen van een bestaande verrichting bevestigen of wijzigen */
const AF_F=['n','c','it','x','sp','nt','gw','sn','r','att','lb'];
const afSnap=t=>{const o={};AF_F.forEach(f=>{if(t[f]!==undefined)o[f]=JSON.parse(JSON.stringify(t[f]))});return o};
/* de volgorde van de details telt niet als wijziging */
const afJ=v=>JSON.stringify(v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.entries(v).sort((p,q)=>p[0]<q[0]?-1:1)):v);
function afDiff(a,b){return AF_F.filter(f=>afJ(a[f])!==afJ(b[f]))}
/* wat er echt nog te bekijken valt */
function afList(){return(S.cfg.afQ||[]).filter(q=>{const t=S.tx.find(x=>x.id===q.id);return t&&q.ch.some(f=>afJ(q.b[f])!==afJ(t[f]))})}
/* details: toon welk veld erbij kwam of veranderde */
function afX(a,b){a=a||{};b=b||{};const s=v=>{v=String(v??'').replace(/\s+/g,' ').trim();return v.length>70?v.slice(0,69)+'…':v},L=[...new Set([...Object.keys(a),...Object.keys(b)])].filter(k=>afJ(a[k])!==afJ(b[k]));return L.slice(0,4).map(k=>a[k]==null||a[k]===''?`${esc(k)}: <b>${esc(s(b[k]))}</b>`:b[k]==null||b[k]===''?`${esc(k)} weg (was ${esc(s(a[k]))})`:`${esc(k)}: ${esc(s(a[k]))} → <b>${esc(s(b[k]))}</b>`).join('<br>')+(L.length>4?`<br>en nog ${L.length-4}`:'')}
function afQueue(t,before,src){const after=afSnap(t),ch=afDiff(before,after);if(!ch.length)return;S.cfg.afQ=S.cfg.afQ||[];const e=S.cfg.afQ.find(q=>q.id===t.id);if(e){e.ch=[...new Set(e.ch.concat(ch))];e.src=src}else S.cfg.afQ.push({id:t.id,b:before,ch,src,at:today()});S.cfg.afQ=S.cfg.afQ.slice(-100);mark('cfg')}
function afWatch(near,src,fn,args){const B=near.map(t=>[t,afSnap(t)]);const r=fn.apply(this,args);try{B.forEach(([t,b])=>{if(S.tx.includes(t))afQueue(t,b,src)})}catch(e){console.warn(e)}return r}
{const _rc=rcSave;rcSave=function(j){const tot=Math.abs(+num(String(j&&j.totaal))||0),d=j&&j.datum;const near=S.tx.filter(t=>tot&&Math.abs(Math.abs(+t.a)-tot)<0.005&&(!d||Math.abs(xDays(t.d,d))<=4));return afWatch.call(this,near,'bonnetje',_rc,arguments)}}
{const _md=mergeDrop;mergeDrop=function(keep){return afWatch.call(this,keep?[keep]:[],'samenvoegen',_md,arguments)}}
{const _bs=bmSave;bmSave=function(j){const tot=+(j&&j.totaal)||0;const near=S.tx.filter(t=>tot&&Math.abs(Math.abs(+t.a)-tot)<0.005);return afWatch.call(this,near,'bestelmail',_bs,arguments)}}
const AF_L={n:'naam',c:'categorie',it:'artikelen',x:'details',sp:'opsplitsing',nt:'notitie',gw:'garantie',sn:'serienummer',r:'bonnetje',att:'bijlagen',lb:'loonbrief'};
const afVal=(f,v)=>v==null||v===''?'—':f==='c'?catName(v):f==='it'?`${v.length} artikel${v.length===1?'':'en'}`:f==='x'?`${Object.keys(v).length} velden`:f==='sp'?`${v.length} delen`:f==='att'?`${v.length} bestand${v.length===1?'':'en'}`:f==='r'?'ja':String(v).slice(0,60);
function afCard(){const Q=afList();if(!Q.length)return'';
 return x2Card(`✏️ Aanvullingen nakijken <small class="mut">(${Q.length})</small>`,`<p class="mut" style="font-size:13px;margin-top:0">Deze verrichtingen stonden er al en kregen nieuwe gegevens. Keur goed, wijzig of maak ongedaan.</p>${Q.slice(0,8).map(q=>{const t=S.tx.find(x=>x.id===q.id);
  return`<div class="hb" style="grid-template-columns:minmax(0,1fr)"><span><b>${esc(titleOf(t))}</b> · ${esc(f2(+t.a))} · ${esc(dLbl(t.d))}${t.d.slice(0,4)!==today().slice(0,4)?' '+t.d.slice(0,4):''}<br><small class="mut">${t.x?.['IBAN aangevuld']&&q.ch.every(c=>c==='x')?`rekeningnummer <b>${esc(ibanFmt(t.x['IBAN tegenpartij']||''))}</b> ingevuld: ${esc(t.x['IBAN aangevuld'])} als een andere verrichting`:`via ${esc(q.src)}<br>`+q.ch.filter(f=>afJ(q.b[f])!==afJ(t[f])).map(f=>f==='x'?afX(q.b.x,t.x):`${esc(AF_L[f]||f)}: ${esc(afVal(f,q.b[f]))} → <b>${esc(afVal(f,t[f]))}</b>`).join('<br>')}</small>
  <span class="btns" style="margin-top:4px"><button class="btn" data-afok="${esc(q.id)}">Goed</button><button class="btn ghost" data-afed="${esc(q.id)}">Wijzigen</button><button class="btn ghost" data-afun="${esc(q.id)}">Ongedaan maken</button></span></span></div>`}).join('')}${Q.length>1?`<div style="margin-top:12px"><button class="btn ghost" id="afAll" style="min-height:44px">Alle ${Q.length} goedkeuren</button></div>`:''}`)}
document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('[data-afok],[data-afed],[data-afun],#afAll');if(!b)return;S.cfg.afQ=S.cfg.afQ||[];
 if(b.id==='afAll'){const was=S.cfg.afQ;S.cfg.afQ=[];mark('cfg');renderAll();toast('Alles goedgekeurd',()=>{S.cfg.afQ=was;mark('cfg');renderAll()},'Ongedaan maken');return}const id=b.dataset.afok||b.dataset.afed||b.dataset.afun,q=S.cfg.afQ.find(x=>x.id===id),t=S.tx.find(x=>x.id===id);
 if(b.dataset.afun&&q&&t&&t.x?.['IBAN aangevuld']&&q.ch.every(c=>c==='x')){(S.cfg.ibNo=S.cfg.ibNo||{})[id]=1;ibDrop(t);mark('tx-'+t.d.slice(0,7));toast('Rekeningnummer weggehaald; het wordt niet opnieuw aangevuld')}
 else if(b.dataset.afun&&q&&t){if(t.x?.['IBAN aangevuld'])(S.cfg.ibNo=S.cfg.ibNo||{})[id]=1;q.ch.forEach(f=>{if(q.b[f]===undefined)delete t[f];else t[f]=q.b[f]});mark('tx-'+t.d.slice(0,7));toast('Aanvulling ongedaan gemaakt')}
 S.cfg.afQ=S.cfg.afQ.filter(x=>x.id!==id);mark('cfg');renderAll();if(b.dataset.afed&&t&&typeof editTx==='function'){editTx(t.id);if($('sheet').hidden&&typeof openSheet==='function')openSheet(true)}});
x3W('verrichtingen',()=>{const el=x2Box('verrichtingen','afQ');if(!el)return;el.innerHTML=afCard();const sec=$('v-verrichtingen'),j=$('nvgJ');const first=j&&j.parentElement===sec?j.nextSibling:sec.firstChild;if(el!==first)sec.insertBefore(el,first)});
/* begunstigden aanvullen uit facturen */
function afPayees(){let n=0;plOf('inv').forEach(i=>{if(!i.lev||i.lev==='Factuur')return;const ib=i.ib&&ibanN(i.ib);let p=ib?S.pay.find(x=>x.nr&&ibanN(x.nr)===ib):null;if(!p)p=S.pay.find(x=>x.n&&normN(x.n)===normN(i.lev));
  if(!p){if(!ib)return;p={id:uid(),n:i.lev,nr:ibanFmt(i.ib),c:i.c&&i.c!=='tr'?i.c:'',src:'factuur'};S.pay.push(p);n++}
  const add={nr:ib?ibanFmt(i.ib):'',bic:i.bic,btw:i.btw,adr:i.adr||i.adres,em:i.em||i.email,tel:i.tel,web:i.web};Object.entries(add).forEach(([k,v])=>{if(v&&!p[k]){p[k]=String(v).slice(0,120);n++}})});if(n)mark('pay');return n}
{const _ra=renderAll;renderAll=function(){try{afPayees()}catch(e){console.warn(e)}return _ra.apply(this,arguments)}}
{const _rp=rPay;rPay=function(){const r=_rp.apply(this,arguments);try{S.pay.forEach(p=>{const ex=[p.bic&&'BIC '+p.bic,p.btw&&'btw '+p.btw,p.adr,p.em,p.tel,p.web].filter(Boolean);if(!ex.length)return;const s=document.getElementById('nrh-'+p.id);if(s&&!s.querySelector('.afx')){const e=document.createElement('span');e.className='afx';e.textContent=(s.textContent?' · ':'')+ex.join(' · ');s.appendChild(e)}})}catch(e){}return r}}
window.__mf&&Object.assign(window.__mf,{afPayees,afQueue,afList,afSnap,afRc:(...a)=>rcSave(...a)});
