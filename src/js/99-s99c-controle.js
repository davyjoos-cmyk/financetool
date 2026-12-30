/* ---------- saldocontrole: klopt de app met je bank, en zo niet, sinds wanneer (sk) ----------
   IJkpunten zijn saldi die de bank zelf gaf: begin- en eindsaldo van uittreksels, de bankkoppeling en wat je zelf invult.
   Per ijkpunt: (som van de verrichtingen tot die dag) - (saldo). Blijft dat verschil gelijk, dan klopt alles. Verspringt het, dan zit de fout ertussen. */
/* de dag waarop de bank boekte: BNP zet op het uittreksel de valutadatum, maar de bankreferentie begint met de boekingsdag */
function skD(t){const X=S.cfg.skX;if(X){if(X['t:'+t.id])return X['t:'+t.id];const q=ogRef(t.x,t);if(q&&X[q])return X[q]}const r=bnTx(t);if(r){const d='20'+r.slice(0,2)+'-'+r.slice(2,4)+'-'+r.slice(4,6);if(/^20\d\d-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(d)&&d>=t.d&&xDays(t.d,d)<=10)return d}return t.d}
const skC=v=>Math.round(v*100),skAmt=t=>skC(t.oa??+t.a);
function skAnchors(a){const M={},add=(d,v,p)=>{if(!d||v==null||v===''||isNaN(+v))return;const o=M[d]=M[d]||{};(o[p]=o[p]||new Set()).add(skC(+v))};
 S.imp.forEach(e=>{if(e.ac!==a.id)return;if(e.b1!=null)add(e.b1d||e.to,e.b1,1);if(e.b0!=null){if(e.b0d)add(e.b0d,e.b0,1);else if(!e.b1d&&e.from&&!S.cfg.skP?.[a.id]&&!/-EX-20\d\d-/i.test(e.f||''))/* zonder datum is de dag geraden; bij BNP staat er de valutadatum, dus niet bruikbaar */add(xAddD(e.from,-1),e.b0,1)}});
 (S.cfg.skM?.[a.id]||[]).forEach(x=>add(x.d,x.a,3));if(typeof dqA!=='undefined'){const G=dqMates(a.id);if(G.length&&G.every(q=>q.bh))Object.keys(G[0].bh).forEach(d=>{if(G.every(q=>q.bh[d]!=null))add(d,sum(G,q=>+q.bh[d]),2)})}
 /* saldi met hun echte datum, gelezen uit de bewaarde pdf's */Object.entries(S.cfg.skP?.[a.id]||{}).forEach(([d,v])=>add(d,v,1));
 /* twee verschillende saldi op één dag uit dezelfde bron: niet te gebruiken */
 return Object.entries(M).map(([d,o])=>{for(const p of[1,2,3])if(o[p]&&o[p].size===1)return{d,a:[...o[p]][0],p};return null}).filter(Boolean).sort((x,y)=>x.d<y.d?-1:1)}
/* verschil dat enkel komt door betalingen rond die dag die de bank vroeger of later boekte */
function skEdge(T,d,diff){const lo=xAddD(d,-6),hi=xAddD(d,3),B=T.filter(t=>t.bd>=lo&&t.bd<=d).map(t=>t.v),A=T.filter(t=>t.bd>d&&t.bd<=hi).map(t=>t.v);const two=(L,v)=>{for(let i=0;i<L.length;i++){if(L[i]===v)return true;for(let j=i+1;j<L.length;j++)if(L[i]+L[j]===v)return true}return false};
 if(two(B,diff)||two(A,-diff))return true;let s=0;const R=T.filter(t=>t.bd>=xAddD(d,-3)&&t.bd<=d).sort((x,y)=>x.bd<y.bd?1:-1);for(const t of R){s+=t.v;if(s===diff)return true}return false}
let skK='',skV={};
function skCheck(a){const k=txVer+'|'+S.imp.length+'|'+(typeof dqVer!=='undefined'?dqVer:0)+'|'+JSON.stringify(S.cfg.skM||{}).length;if(k!==skK){skK=k;skV={}}if(skV[a.id])return skV[a.id];
 const P=skAnchors(a);if(P.length<2)return skV[a.id]={n:P.length,bad:[]};const T=S.tx.filter(t=>t.ac===a.id&&t.c!=='set').map(t=>({t,bd:skD(t),v:skAmt(t)})).sort((x,y)=>x.bd<y.bd?-1:x.bd>y.bd?1:0);
 let i=0,s=0;const e=P.map(p=>{while(i<T.length&&T[i].bd<=p.d)s+=T[i++].v;return s-p.a});let base=e[0],from=0;const bad=[];let good=P[0].d;const ex=!!S.cfg.skP?.[a.id];/* met exacte saldodatums is een verschuiving maar goed als het verschil binnen enkele dagen weer weg is */
 const ok=j=>e[j]===base||(ex?P.some((p,k)=>k>j&&e[k]===base&&xDays(P[j].d,p.d)<=8):skEdge(T,P[j].d,e[j]-base));
 for(let j=1;j<P.length;j++){if(ok(j)){from=j;good=P[j].d;continue}/* één afwijkend punt met daarna weer een goed: geen echte fout */if((j+1<P.length&&ok(j+1))||(j+2<P.length&&ok(j+2)))continue;
  const df=e[j]-base,L=T.filter(t=>t.bd>P[from].d&&t.bd<=P[j].d).map(t=>t.t),last=j===P.length-1,fresh=last&&xDays(P[j].d,today())<=4;
  bad.push({a,d1:P[from].d,d2:P[j].d,diff:df/100,L,fresh,key:[a.id,P[from].d,P[j].d,df].join('|')});base=e[j];from=j}
 return skV[a.id]={n:P.length,bad:bad.filter(b=>!(S.cfg.skOk||{})[b.key]),good,to:P[P.length-1].d,first:P[0].d}}
/* de verrichtingen die niet op het uittreksel staan en samen precies het verschil verklaren, en hun tweelingzus die er wel op staat */
function skExtra(b){const N=S.cfg.skN;if(!N)return[];const v=skC(b.diff),no=b.L.filter(t=>N[t.id]),h=no.filter(t=>skAmt(t)===v);return h.length?h.slice(0,1):no.length&&sum(no,skAmt)===v?no:[]}
function skTwin(t,not){const N=S.cfg.skN||{};return S.tx.filter(u=>u!==t&&u.ac===t.ac&&u.c!=='set'&&skAmt(u)===skAmt(t)&&!N[u.id]&&!(not&&not.has(u.id))&&Math.abs(xDays(u.d,t.d))<=10).sort((p,q)=>(sameTx(q,titleOf(t))?1:0)-(sameTx(p,titleOf(t))?1:0)||Math.abs(xDays(p.d,t.d))-Math.abs(xDays(q.d,t.d)))[0]}
/* dezelfde betaling op een andere rekening van jou */
function skOther(t){if(t.c==='tr')return;return S.tx.filter(u=>u!==t&&u.ac&&u.ac!==t.ac&&u.c!=='tr'&&u.c!=='set'&&skAmt(u)===skAmt(t)&&Math.abs(xDays(u.d,t.d))<=5&&own(S.acc.find(a=>a.id===u.ac)||{})).sort((p,q)=>(sameTx(q,titleOf(t))?1:0)-(sameTx(p,titleOf(t))?1:0)||Math.abs(xDays(p.d,t.d))-Math.abs(xDays(q.d,t.d)))[0]}
/* waar kwam ze vandaan */
function skFrom(t){const s=t.src||'',f=t.sr&&t.sr.f||'';return s==='notif'?'Ze kwam uit een melding van je bankapp.':t.xs||s==='eb'?'Ze kwam via de bankkoppeling.':s==='rec'?'De app voegde ze zelf toe als terugkerende verrichting.':(t.it&&t.it.length)||t.r||t.x?.['Winkel (bonnetje)']?'Ze kwam van een kasticket.':s==='imp'?`Ze kwam uit een ingelezen bestand${f?` (${f})`:''}.`:!s?'Ze is met de hand ingevoerd.':''}
/* één verrichting die niet op het uittreksel staat: de waarschijnlijkste verklaring */
function skCause(t){const m=f2(Math.abs(+t.a)),h=`${titleOf(t)}, ${dLbl(t.d)}, ${m}: staat niet op het uittreksel van deze rekening. ${skFrom(t)}`,N=S.cfg.skN||{},o=skOther(t);
 if(o)return{s:`${h} Op ${accName(o.ac)} staat hetzelfde bedrag op ${dLbl(o.d)}. ${sameTx(o,titleOf(t))?'Dat is waarschijnlijk dezelfde betaling, dan mag deze weg.':'Kijk na of het dezelfde betaling is.'}`,L:[t,o]};
 const g=S.tx.filter(u=>u!==t&&u.ac===t.ac&&!N[u.id]&&u.c!=='tr'&&(+u.a<0)===(+t.a<0)&&skAmt(u)!==skAmt(t)&&Math.abs(xDays(u.d,t.d))<=3&&sameTx(u,titleOf(t))).sort((p,q)=>Math.abs(xDays(p.d,t.d))-Math.abs(xDays(q.d,t.d)))[0];
 if(g){const r=Math.abs(+t.a)-Math.abs(+g.a);return{s:`${h} Je bank boekte bij dezelfde zaak wel ${f2(Math.abs(+g.a))} op ${dLbl(g.d)}. ${r>0?`Misschien betaalde je de andere ${f2(r)} met cheques, of was dit eerst een hoger voorlopig bedrag.`:'Misschien was dit eerst een lager voorlopig bedrag.'}`,L:[t,g]}}
 return{s:`${h} Betaalde je met een andere rekening, cash of cheques? Tik ze aan en kies de juiste rekening.`,L:[t]}}
/* wat kan het zijn: dezelfde betaling twee keer, een bedrag te veel, of iets dat ontbreekt */
function skWhy(b){const v=skC(b.diff),same=b.L.filter(t=>skAmt(t)===v),tw=same.filter(t=>b.L.some(u=>u!==t&&skAmt(u)===v&&Math.abs(xDays(t.d,u.d))<=3)),m=f2(Math.abs(b.diff));
 /* na het nalezen van de pdf's weet de app wat op je uittreksels staat en wat niet */
 const N=S.cfg.skN,X=skExtra(b);
 if(X.length){const t=X[0],w=X.length===1&&skTwin(t);
  return w?{s:`${m} staat één keer op je uittreksels, maar twee keer in de app. Eén van deze twee mag weg.`,L:[t,w]}:X.length===1?skCause(t):{s:`Deze ${X.length} verrichtingen staan in de app, maar niet op het uittreksel van deze rekening.`,L:X}}
 if(!b.L.length)return{s:`Er staan geen verrichtingen in deze periode. Waarschijnlijk ontbreekt een uittreksel.`,L:[]};
 if(tw.length)return{s:`${m} staat misschien dubbel.`,L:tw};if(same.length&&!N)return{s:`Er is een verrichting van precies ${m} die misschien niet op deze rekening hoort.`,L:same};
 return{s:b.diff>0?`Er ontbreekt een uitgave van ${m}, of er staat ${m} te veel inkomsten.`:`Er ontbreekt ${m} aan inkomsten, of er staat ${m} te veel uitgaven.`,L:[]}}
const skAccs=()=>S.acc.filter(a=>own(a)&&!HOLD_T.includes(a.t)&&!a.closed);
function skRow(a){const r=skCheck(a);const st=r.n<2?['var(--mut)','Nog niet te controleren: twee saldi van je bank nodig']:!r.bad.length?['var(--green,#3ecf8e)',`Klopt van ${x4Dl(r.first)} tot ${x4Dl(r.to)}`]:['var(--pink)',`${r.bad.length} periode${r.bad.length===1?'':'s'} klop${r.bad.length===1?'t':'pen'} niet, de eerste vanaf ${x4Dl(r.bad[0].d1)}`];
 return`<div class="dhh"><i style="background:${st[0]}"></i><span><b>${esc(accLbl(a))}</b><small${r.bad.length?'':' class="mut"'}>${esc(st[1])}</small>${r.bad.length?`<button type="button" class="lnk" data-sk="${esc(a.id)}" style="font-size:14px;min-height:36px">Bekijk wat er niet klopt</button>`:''}</span></div>`}
function skHtml(){const A=skAccs().filter(a=>S.tx.some(t=>t.ac===a.id));return A.length?A.map(a=>({a,r:skCheck(a)})).sort((x,y)=>(y.r.bad.length?2:y.r.n>1?1:0)-(x.r.bad.length?2:x.r.n>1?1:0)).map(x=>skRow(x.a)).join(''):'<p class="mut" style="margin:0">Lees eerst een afschrift in.</p>'}
let skB=[];
function skOpen(id){const a=S.acc.find(x=>x.id===id);if(!a)return;skB=skCheck(a).bad;if(!skB.length){dhClose();return}
 dhSheet('Klopt niet: '+accLbl(a),`<p class="mut" style="margin:0 0 6px;font-size:13px">De app telt je verrichtingen op en vergelijkt met de saldi die je bank gaf.</p>${skB.slice(0,24).map((b,i)=>{const w=skWhy(b);return`<div class="dqm"><b>${esc(x4Dl(b.d1))} tot ${esc(x4Dl(b.d2))}</b><p style="margin:4px 0">${esc(w.s)}${b.fresh?' Dit is heel recent: misschien moet je bank nog iets boeken.':''}</p><div class="btns" style="margin-top:6px">${w.L.length?`<button type="button" class="btn" data-skl="${i}|v">Toon ${w.L.length===1?'de verrichting':'deze '+w.L.length}</button>`:''}${b.L.length?`<button type="button" class="btn ghost" data-skl="${i}|a">Alle ${b.L.length} in deze periode</button>`:`<button type="button" class="btn ghost" data-dh="go|files">Uittreksel importeren</button>`}<button type="button" class="btn ghost" data-skl="${i}|o">Negeren</button></div></div>`}).join('')}${skB.length>24?`<p class="mut">En nog ${skB.length-24} andere. Los eerst de oudste op.</p>`:''}`)}
document.addEventListener('click',e=>{const t=e.target.closest&&e.target.closest('[data-sk],[data-skl]');if(!t)return;if(t.dataset.sk)return skOpen(t.dataset.sk);const[i,c]=t.dataset.skl.split('|'),b=skB[+i];if(!b)return;
 if(c==='o'){S.cfg.skOk=S.cfg.skOk||{};S.cfg.skOk[b.key]=1;skK='';mark('cfg');skOpen(b.a.id);renderAll();toast('Genegeerd',()=>{delete S.cfg.skOk[b.key];skK='';mark('cfg');renderAll()});return}
 dhClose();const w=skWhy(b);dlShow({t:`${accLbl(b.a)} · ${x4Dl(b.d1)} tot ${x4Dl(b.d2)}`,L:c==='v'?w.L:b.L,how:w.s})});
/* saldo van de bankkoppeling onthouden, één per dag */
{const _i=dqIngest;dqIngest=async function(o,items){const r=await _i(o,items);const a=dqA[o.h];if(a&&o.bal&&o.bal.d){a.bh=a.bh||{};a.bh[o.bal.d]=o.bal.a;const K=Object.keys(a.bh).sort();if(K.length>400)delete a.bh[K[0]];skK='';await dqPut(a)}return r}}
/* zelf ingevuld saldo telt vanaf nu ook als ijkpunt */
document.addEventListener('click',e=>{const id=e.target.dataset&&e.target.dataset.rcg;if(!id)return;const v=num(document.querySelector(`[data-rcn="${CSS.escape(id)}"]`)?.value||'');if(v===''||isNaN(v))return;S.cfg.skM=S.cfg.skM||{};const L=S.cfg.skM[id]=(S.cfg.skM[id]||[]).filter(x=>x.d!==today());L.push({d:today(),a:v});if(L.length>60)L.shift();skK='';mark('cfg')},true);
x3W('planner',()=>{const c=[...document.querySelectorAll('#v-planner .card')].find(c=>/Saldo-afstemming/.test(c.querySelector(':scope>h3')?.textContent||''));if(!c||c.querySelector('.skA'))return;const p=c.querySelector(':scope>p');if(p)p.innerHTML='De app controleert zelf of je verrichtingen kloppen met de saldi van je bank.';const d=document.createElement('div');d.className='skA';d.innerHTML=skHtml()+'<p class="mut" style="font-size:13px;margin:14px 0 0">Zelf vergelijken: vul het saldo uit je bankapp in.</p>';(p||c.querySelector(':scope>h3')).after(d)});

/* ---------- op de achtergrond ophalen, met schakelaar (bg) ---------- */
const bgOk=()=>dhApk()&&!!window.Android.bgSet,bgOn=()=>!dhS.bgOff;let bgLast='';
async function bgPush(force){if(!bgOk())return;const ex=bgOn()?DHX.filter(k=>dhHas(k)&&!dhS.p[k]&&dhFreq(k)<=24):[],eb=[],seen=[];if(bgOn()&&ebKey()&&!dhS.p.eb&&dhFreq('eb')<=24)for(const s of dhS.eb){if(ebDays(s)<0)continue;for(const a of s.acc){if((a.cur&&a.cur!=='EUR')||dqA[a.h]?.off||!a.ok)continue;eb.push({u:a.u,h:a.h});const raw=await dqDB.get('raw',a.h).catch(()=>null)||{},lo=xAddD(today(),-14);
   Object.values(raw).forEach(i=>{const t=i.raw;if(!t||i.d<lo)return;const m=t.transaction_amount||{};seen.push(a.h+'|'+(t.entry_reference||[t.booking_date||'',m.amount||'',t.credit_debit_indicator||''].join('|')))})}}
 const j=JSON.stringify({on:bgOn(),off:!bgOn(),ex,eb,seen});if(j===bgLast&&!force)return;bgLast=j;try{window.Android.bgSet(j)}catch(e){}}
/* wat 's nachts opgehaald is, gaat door dezelfde weg als een gewone ophaling */
async function bgTake(){if(!bgOk())return;const o=dhTry(()=>JSON.parse(window.Android.bgRead()),{});if(!o||(!o.ex&&!o.eb))return;await dqReady;
 for(const[k,r]of Object.entries(o.ex||{})){if(!dhHas(k)||!(r.at>(S.cfg.exd?.[k]||0)))continue;try{await exResult(r);if(r.ok){S.cfg.exd[k]=r.at;dhS.ok[k]=r.at;if(dhS.h[0]&&dhS.h[0].s===k){dhS.h[0].at=r.at;dhS.h[0].m+=' (op de achtergrond)'}mark('cfg');dhSave()}}catch(e){console.warn(e)}}
 let nw=0,at=0;for(const[h,r]of Object.entries(o.eb||{})){const s=dhS.eb.find(s=>s.acc.some(a=>a.h===h)),ac=s&&s.acc.find(a=>a.h===h);if(!ac||dqA[h]?.off)continue;try{const q=await dqIngest({h,src:'eb',n:`${s.b}${ac.n?' '+ac.n:''}`,ib:ac.ib,bal:ebBal(r.bal,ymd(new Date(r.at)))},ebNorm(r.tx||[],ac.cur));nw+=q.n;at=Math.max(at,r.at)}catch(e){console.warn(e);return}}
 if(at>(dhS.ok.eb||0)){dhS.ok.eb=at;delete dhS.e.eb;dhS.h.unshift({s:'eb',at,ok:1,m:`${nw} opgehaald op de achtergrond`});dhSave()}
 try{window.Android.bgClear()}catch(e){}rHubIf();bgPush()}
function bgHtml(){if(!bgOk())return'';return`<div class="card" style="margin-top:16px"><label class="chk" style="display:flex;gap:12px;align-items:center;min-height:44px"><input type="checkbox" id="bgSw"${bgOn()?' checked':''} role="switch"> <span><b>Ophalen op de achtergrond</b><small class="mut" style="display:block;font-size:13px">${bgOn()?'Eén keer per dag, ook als de app dicht is. Je krijgt een melding als je bank iets nieuws heeft. Bronnen die je op minder dan één keer per dag zet, worden overgeslagen. Toevoegen doe je nog altijd zelf.':'Uitgeschakeld. Beurzen, bank en mail worden alleen opgehaald als je de app opent.'}</small></span></label>${bgOn()?'<p class="mut" style="font-size:13px;margin:8px 0 0">Komt er niets binnen? Zet bij de batterij-instellingen van je toestel deze app op "Geen beperkingen".</p>':''}</div>`}
document.addEventListener('change',e=>{if(e.target.dataset&&e.target.dataset.dhf){const id=e.target.dataset.dhf;setTimeout(()=>{bgPush();if(dhOpen===id)dhDetail(id,1)},60);return}if(e.target.id!=='bgSw')return;if(e.target.checked)delete dhS.bgOff;else dhS.bgOff=1;dhSave();bgPush(1);rHub();toast(bgOn()?'Achtergrond staat aan':'Achtergrond staat uit')});
{const _e=dhEnd;dhEnd=function(){const r=_e.apply(this,arguments);setTimeout(bgPush,500);return r}}
{const _c=dhCut;dhCut=function(){const r=_c.apply(this,arguments);bgPush();return r}}{const _c=ebCut;ebCut=async function(){const r=await _c.apply(this,arguments);bgPush();return r}}
document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('[data-dh^="p|"]');if(b)setTimeout(bgPush,50)});
if(bgOk()){setTimeout(()=>bgTake().finally(()=>bgPush()),1500);document.addEventListener('visibilitychange',()=>{if(!document.hidden)bgTake()})}

/* melding van een nieuwe bankverrichting opent meteen de wachtlijst */
if(typeof NVG_T!=='undefined')NVG_T.unshift([/bij je bank/i,'datahub']);
{const _n=nvgOpen;nvgOpen=function(id,t){if(+id===77011||/bij je bank/i.test(t||'')){dhT='w';location.hash='datahub';setTimeout(()=>rHub(),350);return}return _n.apply(this,arguments)}}
/* ---------- één plek voor koppelingen: de oude kaartjes verwijzen naar de Data Hub ---------- */
function ltGo(id){dhT='v';location.hash='datahub';setTimeout(()=>{rHub();if(id)dhDetail(id)},350)}
{const c=$('exCard');if(c){const keep=document.createElement('div');keep.hidden=true;[...c.children].forEach(x=>keep.appendChild(x));const h=document.createElement('h3');h.textContent='Beurzen koppelen';const p=document.createElement('p');p.className='mut';p.style.cssText='margin-top:0;font-size:14px';p.textContent='Beurzen koppel, ververs en verwijder je in de Data Hub.';const b=document.createElement('div');b.className='btns';b.innerHTML='<button type="button" class="btn ghost" data-lt="">Open de Data Hub</button>';c.append(h,p,b,keep)}}
x3W('instellingen',()=>{const el=$('x3S');if(el)el.innerHTML=x2Card('📬 Facturen en bestellingen uit je mail',`<p class="mut" style="margin:0;font-size:14px">${dhHas('mail')?'Gekoppeld'+(S.cfg.mailAt?', laatst gezocht '+esc(dhWhen(DHA.mail.last())):''):'Nog niet gekoppeld'}. Koppelen, zoeken en het verslag vind je in de Data Hub.</p><div class="btns"><button type="button" class="btn ghost" data-lt="mail">Mail openen in de Data Hub</button></div>`)});
document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('[data-lt]');if(b)ltGo(b.dataset.lt)});
delete DHA.mail.go;DHA.mail.form=()=>`<div class="ltM">${bgOk()&&!bgOn()?x3MailCard().replace('De app kijkt elke dag naar nieuwe mails.','Zoekt alleen als je de app opent: ophalen op de achtergrond staat uit.'):x3MailCard()}</div>`;
{const _d=dhDetail;dhDetail=function(id){const o=dhOpen==='mail'&&$('y48')?.open;const r=_d.apply(this,arguments);if(id==='mail'){if(o&&$('y48'))$('y48').open=true;try{x33Ui()}catch(e){}}return r}}
/* leest Claude op de achtergrond nog mails, dan schuift het verslag mee, maar niet terwijl je typt */
{const _r=renderAll;renderAll=function(){const r=_r.apply(this,arguments);if(dhOpen==='mail'&&!/^(INPUT|SELECT|TEXTAREA)$/.test(document.activeElement?.tagName||''))dhDetail('mail',1);return r}}
document.addEventListener('click',e=>{if(e.target.closest&&e.target.closest('#dhSheet .ltM')&&['x3MailSave','x33Stop','y48Wis','x33Go'].includes(e.target.id))setTimeout(()=>{if(dhOpen==='mail')dhDetail('mail',1)},120)});
{const _m=window.__mail;window.__mail=function(){const r=_m.apply(this,arguments);if(dhOpen==='mail')dhDetail('mail',1);return r}}

/* ---------- verouderde koersen (vk) ---------- */
/* dagen dat een koers oud mag zijn: crypto handelt altijd, effecten niet in het weekend of op feestdagen */
const VK_MAX={c:2,s:5};
function vkList(){const M={};let tot=0;S.acc.filter(a=>own(a)&&HOLD_T.includes(a.t)).forEach(a=>(a.h||[]).forEach(x=>{const c=up(x.c);if(!c||c==='EUR'||!(+x.q>0))return;const v=(hPrice(a,x)||0)*+x.q;tot+=v;const cx=isCx(a.t),p=(cx?S.px:S.sp)?.[c],d=p&&p.d;if(!(p&&+p.p>0)||!d||xDays(d,today())<=VK_MAX[cx?'c':'s'])return;const o=M[c]=M[c]||{c,n:!cx&&p.n||c,d,v:0};o.v+=v}));
 const L=Object.values(M).sort((a,b)=>b.v-a.v);return{L,tot,v:sum(L,x=>x.v)}}
function vkHtml(){const r=vkList();if(!r.L.length||S.demo)return'';const pc=r.tot>0?Math.round(r.v/r.tot*100):0;return`<div class="card" style="border:1px solid var(--warn,#f0b429)"><h3>Verouderde koersen</h3><p style="margin:0 0 6px">${r.L.length===1?'1 koers is':r.L.length+' koersen zijn'} niet recent${pc?`, samen ${pc}% van je beleggingen`:''}. Je vermogen kan dus afwijken.</p>${r.L.slice(0,8).map(x=>x2Row(esc(x.n),esc(f(x.v)),'koers van '+esc(x4Dl(x.d)))).join('')}${r.L.length>8?`<p class="mut" style="font-size:13px;margin:6px 0 0">En nog ${r.L.length-8} andere.</p>`:''}<div class="btns">${window.MF_APK?'<button type="button" class="btn ghost" data-vk="1">Koersen bijwerken</button>':''}</div></div>`}
['beleggingen','vermogen'].forEach(v=>x3W(v,()=>{const el=x2Box(v,'vk_'+v,$('v-'+v)?.children[1]||null);if(el)el.innerHTML=vkHtml()}));
document.addEventListener('click',e=>{if(e.target.dataset&&e.target.dataset.vk){e.target.disabled=true;e.target.textContent='Bezig…';DHA.koers.sync()}});
/* elke ophaling van koersen telt mee in de historiek, ook als een bron niets teruggeeft */
/* één keer inhaken: twee ophalingen tegelijk (koersen en een beurs) zaten elkaar vroeger in de weg */
const vkC=new Set();{const g=geckoPx,y=yahooPx,tel=(n,t)=>{vkC.forEach(R=>R.push([n,t]));return t};geckoPx=async function(){return tel('CoinGecko',await g.apply(this,arguments))};yahooPx=async function(){return tel('Yahoo',await y.apply(this,arguments))}}
{const b=$('pxFetch'),_o=b&&b.onclick;if(_o)b.onclick=async function(){dhBusy('koers');const R=[];vkC.add(R);try{await _o.apply(this,arguments)}finally{vkC.delete(R)}
 const N=R.map(([n,t])=>{const m=String(t||'').match(/(\d+) van (\d+)/);return{n,ok:m?+m[1]:0,of:m?+m[2]:1}});if(!N.length){delete dhB.koers;rHubIf();return}const z=N.filter(x=>!x.ok),txt=N.map(x=>`${x.n}: ${x.ok} van ${x.of}`).join(', ');dhEnd('koers',z.length<N.length,txt,{warn:z.length>0});try{if(view==='beleggingen'||view==='vermogen'){const el=$('vk_'+view);if(el)el.innerHTML=vkHtml()}}catch(e){}}}

/* ---- in de Data Hub ---- */
{const _r=rHub;rHub=function(){const r=_r.apply(this,arguments);if(dhT!=='v')return r;const el=$('dhBody');if(!el)return r;const d=document.createElement('div');d.innerHTML=`<div class="card" style="margin-top:16px"><h3>Klopt je saldo?</h3>${skHtml()}</div>${bgHtml()}`;const C=el.querySelectorAll(':scope>.card');(C[C.length-1]||el.lastElementChild).after(d);return r}}
{const s=document.createElement('style');s.textContent='#bgSw{width:24px;height:24px;flex:none;margin:0}.ltM .card{padding:0;background:none}.ltM .card>h3{display:none}#dhSheet #x3MailDel,#dhSheet #x3MailNow{display:none}.ltM{margin-bottom:12px}';document.head.appendChild(s)}
if(view==='datahub')rHub();
Object.assign(window.__mf,{nvgOpen:(...a)=>nvgOpen(...a),skCheck,skAnchors,skWhy,skOpen,bgPush,bgTake,vkList,uL,ltGo,dqIngest:(...a)=>dqIngest(...a),dhDetail:(...a)=>dhDetail(...a),rHub:()=>rHub(),dhCut:(...a)=>dhCut(...a),ebCut:(...a)=>ebCut(...a)});
