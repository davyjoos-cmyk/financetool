/* ---------- TODO 26 december: nog te verwerken, promo's, wat-als, IBAN aanvullen, vage kaartbetalingen, zekerheid per categorie, regels opschonen ---------- */

/* ===== 1. Nog te verwerken: bestanden die de app en Claude niet konden plaatsen ===== */
const NT_DB='mf-todo';
function ntDb(){return new Promise((res,rej)=>{const r=indexedDB.open(NT_DB,1);r.onupgradeneeded=()=>r.result.createObjectStore('f');r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)})}
async function ntPut(id,v){const d=await ntDb();return new Promise(res=>{const t=d.transaction('f','readwrite');t.objectStore('f').put(v,id);t.oncomplete=()=>res(1);t.onerror=()=>res(0)})}
async function ntGet(id){const d=await ntDb();return new Promise(res=>{const t=d.transaction('f');const q=t.objectStore('f').get(id);q.onsuccess=()=>res(q.result||null);q.onerror=()=>res(null)})}
async function ntDel(id){try{const d=await ntDb();d.transaction('f','readwrite').objectStore('f').delete(id)}catch(e){}}
const ntKey=n=>String(n||'').toLowerCase().replace(/\.[a-z0-9]+$/,'').replace(/\d+/g,'#').replace(/[^a-z#]+/g,' ').trim();
const NT_KINDS=[['factuur','Factuur'],['kassabon','Kassabon'],['afschrift','Rekeningafschrift'],['loonbrief','Loonbrief'],['attest','Attest of fiscaal document'],['anders','Iets anders']];
let ntBusy=0,ntSrc='',ntNoAi=0;
async function ntAdd(file,why){try{if(!file||ntBusy)return;S.cfg.ntL=S.cfg.ntL||[];const k=ntKey(file.name);if(S.cfg.ntL.some(x=>x.name===file.name&&x.size===file.size))return;
  const id=uid();const ok=file.size<=6e6?await ntPut(id,file):0;S.cfg.ntL.unshift({id,...(ntSrc?{src:ntSrc}:{}),name:String(file.name||'bestand').slice(0,120),type:file.type||'',size:file.size||0,d:today(),why:String(why||'niet herkend').slice(0,160),kept:!!ok});S.cfg.ntL=S.cfg.ntL.slice(0,40);mark('cfg')}catch(e){console.warn(e)}}
async function ntLines(file){try{return await pdfLines(await file.arrayBuffer())}catch(e){return null}}
async function ntTryKind(file,kind,quiet){if(!(typeof x31Can==='function'&&x31Can()))return false;const isPdf=/\.pdf$/i.test(file.name||'')||file.type==='application/pdf';if(!isPdf)return false;const L=await ntLines(file);if(!L)return false;
 if(kind==='afschrift'){if(quiet)return false;location.hash='verrichtingen';setTimeout(()=>{try{$('impBox').open=true;impMeta={name:file.name,nrs:[],ib:''};aiPdf(L)}catch(e){toast('Claude kon het afschrift niet lezen')}},300);return true}
 const lbl=(NT_KINDS.find(x=>x[0]===kind)||[,kind])[1];let r=null;const o=await coFlow([file],async()=>{r=await x31One(L,`${file.name} (volgens de gebruiker: ${lbl})`);toast(r.msg)},()=>toast(r&&r.msg||'Dit document kon niet gelezen worden'));return o.ok>0}
/* waar bestanden mislukken */
{const _ft=fileToTx;fileToTx=async function(file){let r;try{r=await _ft.apply(this,arguments)}catch(e){try{await ntAdd(file,'kon niet gelezen worden: '+String(e&&e.message||e).slice(0,80))}catch(_){}throw e}try{if(file&&(!r||(!(r.tx&&r.tx.length)&&!r.payslip&&!r.doc&&(!r.note||/^(niet herkend|kolommen niet herkend)$/.test(r.note)))))ntAdd(file,r&&r.note==='kolommen niet herkend'?'kolommen niet herkend':'geen verrichtingen of document herkend')}catch(e){}return r}}
{const _op=onPdf;onPdf=async function(file){const r=await _op.apply(this,arguments);try{const m=String($('impMsg')?.textContent||'');if(/kan niet gelezen|geen tekst|Geen verrichtingen herkend|niet lezen|geen leesbare tekst/i.test(m))ntAdd(file,m.split('.')[0])}catch(e){}return r}}
async function ntRetry(id,kind){const it=(S.cfg.ntL||[]).find(x=>x.id===id);if(!it)return;const f0=await ntGet(id);if(!f0){toast('Het bestand zelf is niet bewaard (te groot). Deel het opnieuw met de app.');return}
 const file=new File([f0],it.name,{type:it.type});ntBusy=1;try{
  if(kind){S.cfg.ntKind=S.cfg.ntKind||{};S.cfg.ntKind[ntKey(it.name)]=kind;mark('cfg');const ok=await ntTryKind(file,kind,false);if(ok&&kind!=='afschrift')ntDrop(id);if(!ok&&!(typeof x31Can==='function'&&x31Can()))toast('Daarvoor is Claude nodig (API-sleutel in Instellingen).');return}
  try{const o=await onMulti([file]);/* een uittreksel: het voorbeeld staat bij Verrichtingen klaar */if(mfRes.some(r=>r.tx.length)){ntDrop(id);location.hash='verrichtingen';setTimeout(()=>{$('impBox').open=true},150)}else if(o&&o.ok)ntDrop(id);else if(o&&!o.no){$('mfBox')?.remove();$('impMap').hidden=true;toast('Nog steeds niet herkend')}}catch(e){toast('Opnieuw proberen lukte niet')}}finally{setTimeout(()=>ntBusy=0,1000)}}
function ntDrop(id){S.cfg.ntL=(S.cfg.ntL||[]).filter(x=>x.id!==id);ntDel(id);mark('cfg');renderAll()}
function ntCard(){const L=S.cfg.ntL||[];if(!L.length)return'';return x2Card(`📥 Nog te verwerken (${L.length})`,`<p class="mut" style="margin:0 0 6px;font-size:13px">Bestanden die de app${typeof x31Can==='function'&&x31Can()?' en Claude':''} niet konden plaatsen. Probeer opnieuw, of zeg wat het is: de app onthoudt dat voor gelijkaardige bestanden.</p>`+
 L.map(x=>`<div style="padding:8px 0;border-top:1px dashed var(--line)"><b style="word-break:break-word">${esc(x.name)}</b><br><small class="mut">${esc(dLbl(x.d))} · ${esc(x.why)}${x.kept?'':' · bestand niet bewaard'}</small>
  <div class="btns" style="margin:6px 0 0;flex-wrap:wrap"><button class="btn sec" data-ntre="${x.id}" style="min-height:36px">Opnieuw proberen</button><select data-ntkind="${x.id}" style="min-height:36px;max-width:200px"><option value="">Het is een…</option>${NT_KINDS.map(([k,l])=>`<option value="${k}">${l}</option>`).join('')}</select><button class="btn ghost" data-ntdel="${x.id}" style="min-height:36px">Wissen</button></div></div>`).join(''))}
document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('[data-ntre],[data-ntdel]');if(!b)return;if(b.dataset.ntre)ntRetry(b.dataset.ntre);else{twice(b,'Zeker wissen?',()=>ntDrop(b.dataset.ntdel))}});
document.addEventListener('change',e=>{const s=e.target.closest&&e.target.closest('[data-ntkind]');if(!s||!s.value)return;ntRetry(s.dataset.ntkind,s.value)});

/* ===== 2. Promo's voor wat ik koop ===== */
function prTop(){const fr=xAddMo(today(),-6),P={},W={};bonItems(fr,today()).forEach(i=>{if(!(i.a>0)||!i.n)return;const k=normN(i.n);if(!k||k.length<3)return;const o=P[k]||(P[k]={n:i.n,c:0,s:{}});o.c+=+i.q||1;const sh=typeof x2Chain==='function'?(x2Chain(i.shop)||i.shop):i.shop;if(sh){o.s[sh]=(o.s[sh]||0)+1;W[sh]=(W[sh]||0)+1}});
 return{prod:Object.values(P).filter(p=>p.c>=3).sort((a,b)=>b.c-a.c).slice(0,12),shops:Object.entries(W).sort((a,b)=>b[1]-a[1]).slice(0,5).map(x=>x[0])}}
async function prSearch(quiet){const T=prTop();if(!T.prod.length){if(!quiet)toast('Nog te weinig kassatickets om je vaste producten te kennen.');return}if(!(typeof x31Can==='function'&&x31Can())){if(!quiet)toast('Daarvoor is Claude nodig (API-sleutel in Instellingen).');return}
 if(!quiet)toast('Claude zoekt in de folders…');let r=null;try{r=await askJSON(`Zoek in de huidige folders en promoties (België) van deze winkels: ${T.shops.join(', ')||'mijn vaste supermarkten'}.
Kijk of er deze week of volgende week promoties zijn op deze producten die ik vaak koop (of een duidelijk vergelijkbaar product van hetzelfde merk):
${T.prod.map(p=>'- '+p.n).join('\n')}
Geef alleen JSON: [{"product":"naam uit mijn lijst","winkel":"","promo":"bv. 1+1 gratis, -30%, 2e aan halve prijs","geldig_tot":"JJJJ-MM-DD of leeg","bron":"url"}]. Alleen promoties die je echt vond; verzin niets. Lege lijst als er niets is.`,{maxTokens:2500,webSearch:true})}catch(e){if(!quiet)toast('Zoeken lukte niet'+(e&&e.message?': '+e.message:''));return}
 const L=(Array.isArray(r)?r:[]).filter(x=>x&&x.product&&x.promo).slice(0,20);const old=new Set(((S.cfg.promo||{}).L||[]).map(x=>x.product+'|'+x.winkel+'|'+x.promo));S.cfg.promo={d:today(),L};mark('cfg');renderAll();
 const nw=L.filter(x=>!old.has(x.product+'|'+x.winkel+'|'+x.promo));if(nw.length){const m=nw.length===1?`${nw[0].product}: ${nw[0].promo} bij ${nw[0].winkel}`:`${nw.length} promo's op producten die je vaak koopt`;try{x2Notify('promo'+today(),'Promo op wat je koopt',m)}catch(e){}if(!quiet)toast(m)}else if(!quiet)toast('Geen promo\'s gevonden op je vaste producten.')}
function prCard(){const T=prTop();if(!T.prod.length)return'';const P=S.cfg.promo||{};const on=!!S.cfg.promoAuto;
 return x2Card('🏷️ Promo\'s voor wat je koopt',`<p class="mut" style="margin:0 0 6px;font-size:13px">Claude zoekt in de folders van ${esc(T.shops.slice(0,3).join(', ')||'je winkels')} naar promo's op je ${T.prod.length} meest gekochte producten${P.d?` · laatst gezocht ${esc(dLbl(P.d))}`:''}.</p>
 ${(P.L||[]).length?P.L.map(x=>`<div style="padding:6px 0;border-top:1px dashed var(--line)"><b>${esc(x.product)}</b> · ${esc(x.promo)}<br><small class="mut">${esc(x.winkel||'')}${x.geldig_tot?' · tot '+esc(dLbl(x.geldig_tot)):''}${x.bron&&/^https?:/.test(x.bron)?` · <a href="${esc(x.bron)}" target="_blank" rel="noopener">bron</a>`:''}</small></div>`).join(''):P.d?'<p class="mut" style="margin:0">Geen promo\'s gevonden bij de laatste zoektocht.</p>':''}
 <div class="btns" style="margin-top:8px;flex-wrap:wrap"><button class="btn sec" id="prGo" style="min-height:36px">Nu zoeken</button><label style="display:flex;gap:6px;align-items:center;font-size:14px"><input type="checkbox" id="prAuto"${on?' checked':''}> Elke week zelf zoeken en een seintje geven</label></div>`)}
document.addEventListener('click',e=>{if(e.target.id==='prGo')prSearch(false)});
document.addEventListener('change',e=>{if(e.target.id==='prAuto'){S.cfg.promoAuto=e.target.checked?1:0;mark('cfg');toast(e.target.checked?'Claude zoekt elke week naar promo\'s':'Wekelijks zoeken uit')}});
let prTimer=0;function prWeekly(){if(prTimer||!S.cfg.promoAuto)return;const d=(S.cfg.promo||{}).d;if(d&&xDays(d,today())<7)return;if(!(typeof x31Can==='function'&&x31Can()))return;prTimer=setTimeout(()=>{prSearch(true).finally(()=>{prTimer=0})},15000)}

/* ===== 3. Wat-als-rekenaar ===== */
function waBuffer(){const g=(S.goal||[]).find(x=>/nood|buffer|reserve/i.test(x.n||''));if(g&&+g.d)return{v:+g.d,why:'je doel '+g.n};const fr=xAddMo(today(),-6);const exp=-sum(S.tx.filter(t=>t.d>=fr&&+t.a<0&&t.c!=='tr'&&t.c!=='set'),t=>+t.a)/6;return{v:Math.round(exp*3),why:'3 maanden uitgaven'}}
function waCalc(o){const days=365,F=x4Forecast(days);const td=today();const ev=[];const n=v=>+String(v||'').replace(',','.')||0;
 if(n(o.ka))ev.push({d:o.kd||td,a:-n(o.ka)});
 if(n(o.la)){ev.push({d:o.ld||td,a:n(o.la)});const m=n(o.lm),k=Math.round(n(o.ln));let d=xAddMo(o.ld||td,1);for(let i=0;i<k&&d<=xAddD(td,days);i++){ev.push({d,a:-m});d=xAddMo(d,1)}}
 if(n(o.aa)){let d=o.ad||td;while(d<=xAddD(td,days)){ev.push({d,a:-n(o.aa)});d=xAddMo(d,1)}}
 let extra=0;const P=F.P.map(([d,b])=>{ev.filter(e=>e.d===d).forEach(e=>extra+=e.a);return[d,b,b+extra]});
 const low=(i)=>P.reduce((a,p)=>p[i]<a[i]?p:a,P[0]);return{P,low0:low(1),low1:low(2),buf:waBuffer()}}
function waCard(){if(typeof x4Forecast!=='function'||!(typeof x4Liq==='function'&&x4Liq().length))return'';const o=S.cfg.wa||{};
 const inp=(id,ph,ty='text')=>`<input id="wa_${id}" type="${ty}" inputmode="${ty==='date'?'':'decimal'}" placeholder="${ph}" value="${esc(o[id]||'')}" style="min-height:38px;width:100%;box-sizing:border-box;min-width:0">`;
 let res='';const any=['ka','la','aa'].some(k=>+String(o[k]||'').replace(',','.'));if(any){try{const R=waCalc(o);const at=m=>{const d=xAddMo(today(),m);const p=R.P.find(x=>x[0]>=d)||R.P[R.P.length-1];return p};
  res=`<table style="width:100%;font-size:14px;margin-top:8px"><tr><th style="text-align:left"></th><th style="text-align:right">Zonder</th><th style="text-align:right">Met</th></tr>${[1,3,6,12].map(m=>{const p=at(m);return`<tr><td>Over ${m} maand${m>1?'en':''}</td><td style="text-align:right">${f2(p[1])}</td><td style="text-align:right"><b>${f2(p[2])}</b></td></tr>`}).join('')}
  <tr><td>Laagste punt</td><td style="text-align:right">${f2(R.low0[1])}</td><td style="text-align:right"><b>${f2(R.low1[2])}</b><br><small class="mut">${esc(dLbl(R.low1[0]))}</small></td></tr></table>
  <p style="margin:8px 0 0">${R.low1[2]<0?'⚠️ Je komt <b>in het rood</b> rond '+esc(dLbl(R.low1[0]))+'.':R.low1[2]<R.buf.v?`⚠️ Je zakt onder je buffer van ${f2(R.buf.v)} (${esc(R.buf.why)}).`:`✅ Je blijft boven je buffer van ${f2(R.buf.v)} (${esc(R.buf.why)}).`}</p><p class="mut" style="margin:4px 0 0;font-size:12px">Op basis van je rekeningen, vaste lasten, loon en je gewone uitgaven van de laatste 90 dagen. Geen financieel advies.</p>`}catch(e){res='<p class="mut">Berekenen lukte niet.</p>'}}
 return x2Card('🧮 Wat als…?',`<p class="mut" style="margin:0 0 6px;font-size:13px">Zie vooraf wat een grote aankoop, een lening of een nieuw abonnement doet met je vooruitblik en je buffer.</p>
  <div style="display:flex;flex-direction:column;gap:6px"><b>Grote aankoop</b><div style="display:grid;grid-template-columns:1fr 1fr;gap:6px">${inp('ka','Bedrag €')}<label style="font-size:12px">Datum${inp('kd','','date')}</label></div>
  <b>Lening</b><div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:6px">${inp('la','Bedrag €')}${inp('lm','Per maand €')}${inp('ln','Maanden')}</div><label style="font-size:12px">Vanaf${inp('ld','','date')}</label>
  <b>Nieuw abonnement</b><div style="display:grid;grid-template-columns:1fr 1fr;gap:6px">${inp('aa','Per maand €')}<label style="font-size:12px">Vanaf${inp('ad','','date')}</label></div>
  <div class="btns"><button class="btn" id="waGo" style="min-height:38px">Berekenen</button><button class="btn ghost" id="waClr" style="min-height:38px">Leegmaken</button></div></div>${res}`)}
document.addEventListener('click',e=>{if(e.target.id==='waGo'){const o={};['ka','kd','la','lm','ln','ld','aa','ad'].forEach(k=>{const el=$('wa_'+k);if(el&&el.value)o[k]=el.value});S.cfg.wa=o;mark('cfg');renderAll()}if(e.target.id==='waClr'){S.cfg.wa={};mark('cfg');renderAll()}});

/* ===== 4. Ontbrekende IBAN of tegenpartij aanvullen uit een gelijkaardige verrichting ===== */
const OGM_RE=/\+{3}\s*\d{3}\s*\/\s*\d{4}\s*\/\s*\d{5}\s*\+{3}|\*{3}\s*\d{3}\s*\/\s*\d{4}\s*\/\s*\d{5}\s*\*{3}/;
const ibOgm=t=>{const m=Object.values(t.x||{}).join(' ').match(OGM_RE);return m?m[0].replace(/\D/g,''):''};
const ibCp=t=>ibanN(t.cp||t.x?.['IBAN tegenpartij']||'');
/* alleen een echte naam telt: 'betaling', 'overschrijving', 'geldopname' ... zeggen niets over wie het geld kreeg */
const IB_GEN=/\b(betalingen|aankopen|overschrijvingen|overboeking|verrichting|transactie|storting|opname|geldopname|geldafhaling|afhaling|automaat|terminal|contactloos|contactless|kaartbetaling|betaalkaart|kosten|onbekend|onbekende|eur|euro|bedrag|rekening|instant|debit|credit|mastercard|atm|bank|begunstigde|opdrachtgever|schuldeiser|tegenpartij|zonder|geen|naam|web|mobile|banking|app|online)\b/g;
const ibNm=t=>{const k=normN(titleOf(t)).replace(IB_GEN,' ').replace(/\s+/g,' ').trim();return k.length>=3?k:''};
/* een kaartbetaling of geldopname heeft nooit een rekeningnummer van de winkel */
const ibCard=t=>/bancontact|maestro|\bvisa\b|mastercard|kaartbetaling|betaalkaart|debetkaart|met (?:de )?kaart|geldopname|geldafhaling|contactloos/i.test([t.n,t.on,...Object.values(t.x||{})].join(' '));
const ibKey=t=>{const k=ibNm(t);return k&&!ibCard(t)?(+t.a<0?'-':'+')+k+'|'+Math.abs(+t.a).toFixed(2):''};
function ibIdx(){const own=new Set(S.acc.flatMap(a=>[a.nr,...(a.nrs||[])]).filter(Boolean).map(ibanN));const byO=new Map(),byN=new Map();
 S.tx.forEach(t=>{if(t.x?.['IBAN aangevuld'])return;/* zelf aangevuld is geen bewijs */const ib=ibCp(t);if(!ib||own.has(ib)||!ibanOk(ib))return;const o=ibOgm(t);if(o){const s=byO.get(o)||new Set();s.add(ib);byO.set(o,s)}const k=ibKey(t);if(!k)return;const s2=byN.get(k)||new Map();s2.set(ib,(s2.get(ib)||0)+1);byN.set(k,s2)});return{byO,byN}}
function ibFind(t,I){const o=ibOgm(t);if(o&&I.byO.has(o)&&I.byO.get(o).size===1)return[[...I.byO.get(o)][0],'zelfde gestructureerde mededeling'];
 const k=ibKey(t),s=k&&I.byN.get(k);if(s&&s.size===1&&[...s.values()][0]>=2)return[[...s.keys()][0],'zelfde naam en terugkerend bedrag'];return null}
const ibDrop=t=>{delete t.x['IBAN tegenpartij'];delete t.x['IBAN aangevuld'];if(!Object.keys(t.x).length)delete t.x};
const IB_SRC='gelijkaardige verrichting';
/* eenmalig: rekeningnummers die alleen op het bedrag aangevuld waren weer weghalen */
function ibFix(){if(S.cfg.ibV===2)return 0;const I=ibIdx(),ms=new Set(),ids=new Set();S.tx.forEach(t=>{if(!t.x?.['IBAN aangevuld'])return;const h=ibFind(t,I);if(h&&h[0]===ibanN(t.x['IBAN tegenpartij']))return;ibDrop(t);ids.add(t.id);ms.add('tx-'+t.d.slice(0,7))});
 S.cfg.afQ=(S.cfg.afQ||[]).filter(q=>!(ids.has(q.id)&&q.src===IB_SRC&&q.ch.every(c=>c==='x')));S.cfg.ibV=2;mark('cfg',...ms);return ids.size}
function ibFill(){const I=ibIdx();let n=0;const ms=new Set();S.tx.forEach(t=>{if(ibCp(t)||!+t.a||t.c==='tr'||(S.cfg.ibNo||{})[t.id])return;const h=ibFind(t,I);if(!h)return;
  const before=afSnap(t);t.x=Object.assign({},t.x||{},{'IBAN tegenpartij':h[0],'IBAN aangevuld':h[1]});afQueue(t,before,IB_SRC);ms.add('tx-'+t.d.slice(0,7));n++});if(ms.size)mark(...ms);return n}
let ibLast=0;function ibAuto(){if(Date.now()-ibLast<60000)return;ibLast=Date.now();try{const w=ibFix(),n=ibFill();if(w){toast(`${w} aangevuld${w===1?' rekeningnummer':'e rekeningnummers'} weer weggehaald: alleen het bedrag was gelijk`);renderAll()}else if(n)toast(`${n} keer een IBAN aangevuld uit gelijkaardige verrichtingen — nakijken bij "Aanvullingen nakijken"`)}catch(e){console.warn(e)}}

/* ===== 5. Vage kaartbetalingen opzoeken ===== */
const VG_RE=/^(sumup|sum up|ccv|sq|square|zettle|izettle|paypal|mollie|pay\.nl|payconiq|stripe|adyen|worldline|sixpayments|six payments|lightspeed|myp|viva|cm\.com|ingenico|mypos)\b\s*[*_ ]?/i;
const vgKey=t=>String(t.on||t.n||'').toUpperCase().replace(/\s+/g,' ').replace(/\d{2}[-/.]\d{2}[-/.]\d{2,4}.*$/,'').trim().slice(0,40);
function vgList(){const M=S.cfg.vgMap||{},G={};S.tx.forEach(t=>{const raw=String(t.on||t.n||'');if(!VG_RE.test(raw)||t.nmTouched)return;const k=vgKey(t);if(M[k]||(S.cfg.vgNo||{})[k])return;const o=G[k]||(G[k]={k,n:0,a:0,ex:t});o.n++;o.a+=+t.a});return Object.values(G).sort((a,b)=>b.n-a.n).slice(0,25)}
function vgApply(){const M=S.cfg.vgMap||{};let n=0;S.tx.forEach(t=>{if(t.nmTouched||t.vg)return;const raw=String(t.on||t.n||'');if(!VG_RE.test(raw))return;const m=M[vgKey(t)];if(!m)return;if(!t.on)t.on=t.n;t.n=m.n;t.vg=1;if(m.c&&(!t.c||t.c===''))t.c=m.c;mark('tx-'+t.d.slice(0,7));n++});return n}
async function vgLookup(){const L=vgList();if(!L.length){toast('Geen vage kaartbetalingen om op te zoeken.');return}if(!(typeof x31Can==='function'&&x31Can())){toast('Daarvoor is Claude nodig (API-sleutel in Instellingen).');return}toast('Claude zoekt de zaken op…');
 let r=null;try{r=await askJSON(`Dit zijn omschrijvingen van kaartbetalingen uit mijn Belgische bankafschriften. Ze komen van betaalterminals (SumUp, CCV, Square, Zettle…) en bevatten een afgekorte naam van de zaak, soms met plaats.
Zoek online welke zaak het is, waar, en wat voor zaak. Zoek niet naar privépersonen; vind je niets betrouwbaars, laat zaak leeg. Verzin niets.
${L.map(x=>'- '+x.k).join('\n')}
Geef alleen JSON: [{"tekst":"exact zoals hierboven","zaak":"naam van de zaak","plaats":"","soort":"bv. bakkerij, frituur, kapper","categorie":"id uit de categorielijst of leeg"}]`,{maxTokens:2500,webSearch:true})}catch(e){toast('Opzoeken lukte niet'+(e&&e.message?': '+e.message:''));return}
 S.cfg.vgSug=(Array.isArray(r)?r:[]).filter(x=>x&&x.tekst&&x.zaak).slice(0,25);mark('cfg');renderAll();toast(S.cfg.vgSug.length?`${S.cfg.vgSug.length} zaken gevonden — kijk ze na`:'Claude vond geen betrouwbare gegevens.')}
function vgCard(){const L=vgList(),Sg=(S.cfg.vgSug||[]).filter(x=>L.some(l=>l.k===String(x.tekst).toUpperCase().trim()));if(!L.length&&!Sg.length)return'';
 return x2Card('🔍 Vage kaartbetalingen',`<p class="mut" style="margin:0 0 6px;font-size:13px">${L.length} betaalterminal-omschrijving${L.length===1?'':'en'} (SumUp, CCV, Square…) die de app niet thuisbrengt. Claude kan de zaak en plaats online opzoeken.</p>
  ${Sg.map((x,i)=>{const k=String(x.tekst).toUpperCase().trim();const c=x.categorie&&(typeof cat!=='function'||cat(x.categorie)||['inc','div','tr'].includes(x.categorie))?x.categorie:'';return`<div style="padding:6px 0;border-top:1px dashed var(--line)"><small class="mut">${esc(k)}</small><br><b>${esc(x.zaak)}</b>${x.plaats?' · '+esc(x.plaats):''}${x.soort?` <small class="mut">(${esc(x.soort)})</small>`:''}${c?`<br><small>Categorie: ${esc(catName(c))}</small>`:''}
   <div class="btns" style="margin:4px 0 0"><button class="btn sec" data-vgok="${esc(k)}" data-vgn="${esc(x.zaak+(x.plaats?' '+x.plaats:''))}" data-vgc="${esc(c)}" style="min-height:34px">Overnemen</button><button class="btn ghost" data-vgno="${esc(k)}" style="min-height:34px">Niet juist</button></div></div>`}).join('')}
  ${L.filter(l=>!Sg.some(x=>String(x.tekst).toUpperCase().trim()===l.k)).slice(0,8).map(l=>`<div style="padding:4px 0;border-top:1px dashed var(--line)"><span data-dtopen="${esc(l.ex.id)}" style="cursor:pointer">${esc(l.k)}</span> <small class="mut">· ${l.n}× · ${esc(f2(l.a))}</small></div>`).join('')}
  <div class="btns" style="margin-top:8px"><button class="btn sec" id="vgGo" style="min-height:36px">Opzoeken met Claude</button></div>`)}
document.addEventListener('click',e=>{if(e.target.id==='vgGo'){vgLookup();return}const b=e.target.closest&&e.target.closest('[data-vgok],[data-vgno]');if(!b)return;
 if(b.dataset.vgok){S.cfg.vgMap=S.cfg.vgMap||{};S.cfg.vgMap[b.dataset.vgok]={n:b.dataset.vgn,c:b.dataset.vgc||''};const n=vgApply();mark('cfg','tx');renderAll();toast(`Overgenomen voor ${n} verrichting${n===1?'':'en'}`)}
 else{S.cfg.vgNo=S.cfg.vgNo||{};S.cfg.vgNo[b.dataset.vgno]=1;mark('cfg');renderAll()}});

/* ===== 6. Zekerheid per categorie ===== */
function zkScore(){const G={};S.tx.forEach(t=>{if(!t.c||['tr','set'].includes(t.c)||!+t.a)return;const k=normN(titleOf(t));if(!k)return;const g=G[k]||(G[k]={n:0,c:{}});g.n++;g.c[t.c]=(g.c[t.c]||0)+1});
 const out=[];S.tx.forEach(t=>{if(!t.c||['tr','set','inc','div'].includes(t.c)||!+t.a||t.zkOk)return;let sc=50;const why=[];const k=normN(titleOf(t));const g=G[k];
  if(t.it&&t.it.length||t.r){sc+=20;why.push('bonnetje')}const p=S.pay&&S.pay.length&&typeof payOf==='function'?payOf(t.n):null;if(p&&p.c===t.c){sc+=35;why.push('begunstigde')}
  const r=S.rules.find(r=>r.k&&String(t.n||'').toLowerCase().includes(String(r.k).toLowerCase()));if(r){if(r.c===t.c){sc+=30;why.push('regel')}else{sc-=25;why.push('regel zegt '+catName(r.c))}}
  if(g&&g.n>=2){const share=(g.c[t.c]||0)/g.n;sc+=Math.round((share-0.5)*60);if(share<0.6)why.push(`maar ${Math.round(share*100)}% van gelijkaardige zo ingedeeld`)}else{sc-=10;why.push('enige met deze naam')}
  if(t.ai){sc-=5;why.push('door AI')}out.push({t,sc:Math.max(0,Math.min(100,sc)),why})});return out}
function zkCard(){const L=zkScore();if(!L.length)return'';const C={};L.forEach(x=>{const o=C[x.t.c]||(C[x.t.c]={n:0,s:0,low:0});o.n++;o.s+=x.sc;if(x.sc<50)o.low++});const D=L.filter(x=>x.sc<50).sort((a,b)=>a.sc-b.sc).slice(0,10);
 const rows=Object.entries(C).filter(([,o])=>o.n>=3).sort((a,b)=>a[1].s/a[1].n-b[1].s/b[1].n).slice(0,8);
 return x2Card('🎯 Zekerheid van je indeling',`<p class="mut" style="margin:0 0 6px;font-size:13px">Per categorie hoe zeker de indeling is (bonnetje, begunstigde, regels en gelijkaardige verrichtingen). Alleen de twijfelgevallen komen hieronder.</p>
  ${rows.map(([c,o])=>{const v=Math.round(o.s/o.n);return x2Row?x2Row(esc(catName(c)),`${v}%`,`${o.n} verrichtingen${o.low?` · ${o.low} twijfel`:''}`,v):`<div>${esc(catName(c))} · ${v}%</div>`}).join('')}
  ${D.length?`<h4 style="margin:10px 0 4px">Twijfelgevallen</h4>`+D.map(x=>`<div style="padding:6px 0;border-top:1px dashed var(--line)"><span data-dtopen="${esc(x.t.id)}" style="cursor:pointer"><b>${esc(titleOf(x.t))}</b> · ${esc(f2(x.t.a))} · ${esc(dLbl(x.t.d))}</span><br><small class="mut">${esc(catName(x.t.c))} · ${x.sc}% · ${esc(x.why.join(', '))}</small>
   <div class="btns" style="margin:4px 0 0;flex-wrap:wrap"><button class="btn ghost" data-zkok="${esc(x.t.id)}" style="min-height:34px">Klopt</button><select data-zkc="${esc(x.t.id)}" style="min-height:34px;max-width:210px">${catOpts(true).map(([v,l])=>`<option value="${esc(v)}"${v===x.t.c?' selected':''}>${esc(l)}</option>`).join('')}</select></div></div>`).join('')+`<div class="btns" style="margin-top:8px"><button class="btn sec" id="zkAi" style="min-height:36px">Laat Claude de twijfelgevallen indelen</button></div>`:'<p class="mut" style="margin:6px 0 0">Geen twijfelgevallen. 👍</p>'}`)}
async function zkAi(){const D=zkScore().filter(x=>x.sc<50).sort((a,b)=>a.sc-b.sc).slice(0,25);if(!D.length)return;if(!(typeof x31Can==='function'&&x31Can())){toast('Daarvoor is Claude nodig (API-sleutel in Instellingen).');return}toast('Claude deelt in…');
 let r=null;try{r=await askJSON(`Deel deze verrichtingen uit mijn budgetapp in. Gebruik de categorie-id's uit de categorielijst. Kies "?" als je het echt niet weet.
${D.map((x,i)=>`${i}: ${titleOf(x.t)} | ${x.t.a} EUR | nu: ${x.t.c} | ${String(Object.values(x.t.x||{}).join(' ')).slice(0,120)}`).join('\n')}
Geef alleen JSON: [{"i":0,"c":"id"}]`,{maxTokens:1500})}catch(e){toast('Lukte niet'+(e&&e.message?': '+e.message:''));return}
 let n=0,same=0;(Array.isArray(r)?r:[]).forEach(o=>{const x=D[+o.i];if(!x||!o.c||o.c==='?')return;if(!(typeof cat!=='function'||cat(o.c)||['inc','div','tr'].includes(o.c)))return;if(o.c===x.t.c){x.t.zkOk=1;same++}else{x.t.c=o.c;x.t.ai=1;n++}mark('tx-'+x.t.d.slice(0,7))});mark('tx');renderAll();toast(`Claude: ${same} bevestigd, ${n} aangepast`)}
document.addEventListener('click',e=>{if(e.target.id==='zkAi'){zkAi();return}const b=e.target.closest&&e.target.closest('[data-zkok]');if(!b)return;const t=S.tx.find(x=>x.id===b.dataset.zkok);if(t){t.zkOk=1;mark('tx-'+t.d.slice(0,7));renderAll()}});
document.addEventListener('change',e=>{const s=e.target.closest&&e.target.closest('[data-zkc]');if(!s)return;const t=S.tx.find(x=>x.id===s.dataset.zkc);if(t){t.c=s.value;t.zkOk=1;mark('tx-'+t.d.slice(0,7));renderAll();toast('Categorie aangepast')}});

/* ===== 7. Regels opschonen ===== */
function roList(){const R=S.rules.filter(r=>r.k&&r.c),low=s=>String(s||'').toLowerCase().trim(),out=[];const names=S.tx.map(t=>String(t.n||'').toLowerCase());
 const used=r=>names.filter(n=>n.includes(low(r.k))).length;const seen={};
 R.forEach(r=>{const k=low(r.k)+'|'+(r.min||'')+'|'+(r.max||'');if(seen[k]){const o=seen[k];out.push(o.c===r.c?{ty:'dubbel',a:o,b:r,txt:`Twee keer dezelfde regel "${r.k}"`}:{ty:'tegen',a:o,b:r,txt:`"${r.k}" staat zowel op ${catName(o.c)} als op ${catName(r.c)}`})}else seen[k]=r});
 R.forEach(a=>R.forEach(b=>{if(a===b||a.min||a.max||b.min||b.max)return;const ka=low(a.k),kb=low(b.k);if(ka!==kb&&kb.includes(ka)&&ka.length>=3){if(a.c===b.c)out.push({ty:'overbodig',a,b,txt:`"${b.k}" is overbodig: "${a.k}" vangt het al op (${catName(a.c)})`});else if(S.rules.indexOf(a)<S.rules.indexOf(b))out.push({ty:'overlap',a,b,txt:`"${b.k}" (${catName(b.c)}) wordt nooit gebruikt: "${a.k}" (${catName(a.c)}) staat eerst en past ook`})}}));
 /* ongebruikt: pas zinvol met genoeg verrichtingen */if(S.tx.length>=200)R.forEach(r=>{if(!used(r))out.push({ty:'ongebruikt',b:r,txt:`"${r.k}" past op geen enkele verrichting`})});
 const no=S.cfg.roNo||{},O={tegen:0,overlap:1,dubbel:2,overbodig:3,ongebruikt:4};return out.filter(x=>!no[x.ty+'|'+x.b.id]).sort((a,b)=>O[a.ty]-O[b.ty]).slice(0,20)}
function roCard(){const L=roList();if(!L.length)return'';return x2Card(`🧹 Regels opschonen (${L.length})`,`<p class="mut" style="margin:0 0 6px;font-size:13px">Dubbele, tegenstrijdige, overlappende of nooit gebruikte regels. Wissen gaat pas na een tweede tik.</p>`+
 L.map(x=>`<div style="padding:6px 0;border-top:1px dashed var(--line)">${x.ty==='tegen'?'⚠️ ':''}${esc(x.txt)}<div class="btns" style="margin:4px 0 0;flex-wrap:wrap">${x.ty==='tegen'?`<button class="btn ghost" data-rodel="${esc(x.a.id)}" style="min-height:34px">Hou ${esc(catName(x.b.c))}</button><button class="btn ghost" data-rodel="${esc(x.b.id)}" style="min-height:34px">Hou ${esc(catName(x.a.c))}</button>`:`<button class="btn ghost" data-rodel="${esc(x.b.id)}" style="min-height:34px">Regel "${esc(x.b.k)}" wissen</button>`}<button class="btn ghost" data-rono="${esc(x.ty+'|'+x.b.id)}" style="min-height:34px">Laten staan</button></div></div>`).join(''))}
document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('[data-rodel],[data-rono]');if(!b)return;if(b.dataset.rono){S.cfg.roNo=S.cfg.roNo||{};S.cfg.roNo[b.dataset.rono]=1;mark('cfg');renderAll();return}
 twice(b,'Zeker?',()=>{const i=S.rules.findIndex(r=>r.id===b.dataset.rodel);if(i<0)return;const r=S.rules.splice(i,1)[0];mark('rules');renderAll();toast('Regel gewist',()=>{S.rules.splice(i,0,r);mark('rules');renderAll()})})});

/* ===== plaatsen in de schermen ===== */
x3W('opschonen',()=>{const el=x2Box('opschonen','s17O');if(el)el.innerHTML=ntCard()+zkCard()+vgCard()+roCard()});
x3W('bonnetjes',()=>{const el=x2Box('bonnetjes','s17B');if(el)el.innerHTML=prCard()});
x3W('cashflow',()=>{const el=x2Box('cashflow','s17C');if(el)el.innerHTML=waCard()});
{const _ra=renderAll;renderAll=function(){try{if(vgApply())mark('tx')}catch(e){}const r=_ra.apply(this,arguments);try{prWeekly()}catch(e){}setTimeout(()=>{try{ibAuto()}catch(e){}},2000);return r}}
window.__mf&&Object.assign(window.__mf,{ntAdd,ntKey,ntCard,prTop,prCard,waCalc,waCard,ibFill,ibFix,vgList,vgApply,vgCard,zkScore,zkCard,roList,roCard});
