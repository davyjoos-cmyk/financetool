/* ---------- wachtlijst en dubbels over bronnen heen (dq) ----------
   Een bron levert verrichtingen aan met dqIngest(rekening, lijst). Niets komt in je gegevens tot jij het aanvaardt.
   Toevoegen loopt door de gewone import: zelfde categorieën, overboekingen, regels, importlijst en "ongedaan maken". */
const dqDB=(()=>{let p=null;const open=()=>p||(p=new Promise((res,rej)=>{try{const r=indexedDB.open('mf-hub',1);r.onupgradeneeded=()=>['q','raw'].forEach(s=>r.result.createObjectStore(s));r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)}catch(e){rej(e)}}));
 const tx=(s,m,fn)=>open().then(d=>new Promise((res,rej)=>{const t=d.transaction(s,m);const q=fn(t.objectStore(s));t.oncomplete=()=>res(q&&q.result);t.onerror=t.onabort=()=>rej(t.error)}));
 return{get:(s,k)=>tx(s,'readonly',o=>o.get(k)),all:s=>tx(s,'readonly',o=>o.getAll()),put:(s,k,v)=>tx(s,'readwrite',o=>o.put(v,k)),del:(s,k)=>tx(s,'readwrite',o=>o.delete(k))}})();
/* per rekening: {h, src, n, ib, items:[], seen:[], bal:{a,d}, m:rekening in de app, off} */
const dqA={};let dqVer=0,dqC={},dqReady=dqDB.all('q').then(L=>{(L||[]).forEach(a=>{if(a&&a.h)dqA[a.h]=a});dqBump()}).catch(()=>{});
const dqBump=()=>{dqVer++;dqC={};rHubIf()};
const dqPut=a=>dqDB.put('q',a.h,JSON.parse(JSON.stringify(a)));
const dqAcc=a=>{const x=a.m&&!String(a.m).startsWith('+')?S.acc.find(y=>y.id===a.m):null;if(x)return x.id;if(a.m&&String(a.m).startsWith('+')){const f=a.ib&&findAcc(a.ib);return f?f.id:a.m}const f=a.ib&&findAcc(a.ib);return f?f.id:''};
const dqN=()=>Object.values(dqA).reduce((s,a)=>s+(a.off?0:a.items.length),0);
/* zelfde rekening en bedrag uit een ándere bron: eerst alle treffers op dezelfde dag, dan pas tot 3 dagen verschil */
function dqCross(rows){const hub=csv&&csv.dq,mv=$('mAcc')?.value||'';const taken=new Set(rows.flatMap(x=>[x.dupOf&&x.dupOf.id,x.m&&x.m.id]).filter(Boolean));
 const ra=x=>x.ac?x.ac:(csv&&csv.acc==null&&mv?mv:'');const key=(ac,a)=>ac+'|'+(+a).toFixed(2);
 if(hub){const E={};S.tx.forEach(t=>{if(t.xs&&t.xs.h===hub.h)E[t.xs.e]=t});rows.forEach(x=>{const it=hub.L[x.i],t=it&&E[it.k];if(t&&x.st!=='bad'){x.st='dup';x.dupOf=t;delete x.m;taken.add(t.id)}})}
 const N=rows.filter(x=>x.st==='new'&&ra(x)&&!String(ra(x)).startsWith('+'));if(!N.length)return rows;
 const want=new Set(N.map(x=>key(ra(x),x.a))),I={};
 S.tx.forEach(t=>{if(!t.ac||taken.has(t.id)||t.c==='set')return;if(hub?(t.xs&&t.xs.h===hub.h):!(t.xs&&t.xs.c))return;const k=key(t.ac,t.oa??t.a);if(want.has(k))(I[k]=I[k]||[]).push(t)});
 const dd=(t,x)=>Math.abs(Math.round((pd(t.od||t.d)-pd(x.d))/864e5));const free=(x,n)=>(I[key(ra(x),x.a)]||[]).filter(t=>!taken.has(t.id)&&dd(t,x)<=n).sort((p,q)=>dd(p,x)-dd(q,x));
 const like=(t,x)=>[x.n,x.xd&&x.xd['Tegenpartij'],x.xd&&x.xd['Originele tekst']].filter(Boolean).some(n=>sameTx(t,n));
 const hit=(x,t)=>{taken.add(t.id);x.st='dup';x.dupOf=t};
 N.forEach(x=>{const F=free(x,0);const t=F.find(t=>like(t,x))||null;if(t)hit(x,t)});
 N.forEach(x=>{if(x.st!=='new')return;const t=free(x,0)[0];if(t)hit(x,t)});
 N.forEach(x=>{if(x.st!=='new')return;const t=free(x,3).find(t=>like(t,x));if(t)hit(x,t)});
 N.forEach(x=>{if(x.st!=='new')return;const t=free(x,3)[0];if(t){taken.add(t.id);x.st='maybe';x.m=t;x.take=false;x.xsrc=1}});
 return rows}
{const _an=analyse;analyse=function(){const rows=_an.apply(this,arguments);try{return dqCross(rows)}catch(e){console.warn(e);return rows}}}
const dqXd=i=>JSON.stringify(Object.fromEntries(Object.entries({'Tegenpartij':i.cp,'IBAN tegenpartij':i.ib&&ibanOk(i.ib)?ibanFmt(i.ib):i.ib,'Mededeling':i.md,'Referentie':i.ref,'Originele tekst':[i.cp,i.md].filter(Boolean).join(' · ')}).filter(([,v])=>v)));
const dqCsv=(a,L)=>({h:['Datum','Bedrag','Omschrijving','Soort'],rows:L.map(i=>[i.d,String(i.a).replace('.',','),i.n,i.ib&&findAcc(i.ib)&&own(findAcc(i.ib))?'tr':'',dqAcc(a),dqXd(i),i.ib||'']),src:'pdf',hint:3,acc:4,xc:5,dq:{h:a.h,L}});
const dqMap={d:0,a:1,n:2,n2:-1,out:-1,sg:-1,ac:-1,cp:6,h:3,ai:4,xc:5,H:null};
/* de rijen met hun oordeel, zonder iets te wijzigen */
function dqRows(h){const a=dqA[h];if(!a)return[];const c=dqC[h];if(c&&c.v===txVer&&c.n===a.items.length)return c.R;if(!dqAcc(a))return a.items.map((it,i)=>({i,it,d:it.d,a:it.a,n:it.n,c:'',st:'new'}));
 const k=csv,mr=mapRow,mf=mfRes;let R=[];try{csv=dqCsv(a,a.items);mfRes=[];mapRow=r=>rowTx(r,dqMap);R=analyse()}finally{csv=k;mapRow=mr;mfRes=mf}
 R.forEach(x=>{x.it=a.items[x.i];if(x.st==='maybe'&&x.it.f){x.st='new';delete x.m}});dqC[h]={v:txVer,n:a.items.length,R};return R}
const dqXs=(a,it,c)=>({s:a.src,h:a.h,e:it.k,at:Date.now(),...(c?{c:1}:{})});
/* mark() bewaart telkens alles: bij een lange lijst dus eerst alle maanden verzamelen in M en één keer bewaren */
function dqLink(a,t,it,M){if(t.xs&&t.xs.h!==a.h)return;t.xs={...dqXs(a,it),...(t.xs&&t.xs.c?{c:1}:{})};const k='tx-'+t.d.slice(0,7);if(M)M.add(k);else mark(k)}
function dqDrop(a,its){const s=new Set(its);a.items=a.items.filter(i=>!s.has(i));const K=new Set(a.seen);its.forEach(i=>K.add(i.k));a.seen=[...K]}
/* wat zeker al in de app staat, verdwijnt vanzelf uit de lijst; er wordt alleen een verwijzing naar de bron bijgezet */
function dqSettle(h){const a=dqA[h];if(!a||!dqAcc(a))return 0;const D=dqRows(h).filter(x=>x.st==='dup');if(!D.length)return 0;const M=new Set();D.forEach(x=>x.dupOf&&dqLink(a,x.dupOf,x.it,M));if(M.size)mark(...M);dqDrop(a,D.map(x=>x.it));dqBump();return D.length}
async function dqIngest(o,items){await dqReady;const a=dqA[o.h]=Object.assign(dqA[o.h]||{h:o.h,items:[],seen:[]},{src:o.src,n:o.n,ib:o.ib||'',...(o.bal?{bal:o.bal}:{})});const have=new Set([...a.seen,...a.items.map(i=>i.k)]);
 const nw=items.filter(i=>i&&i.k&&i.d&&+i.a&&!have.has(i.k));const raw={...(await dqDB.get('raw',o.h).catch(()=>null)||{})};nw.forEach(i=>{raw[i.k]=i});
 /* eerst het origineel bewaren, dan pas de wachtlijst: mislukt dit, dan komt alles de volgende keer opnieuw */
 await dqDB.put('raw',o.h,raw);a.items=a.items.concat(nw.map(({raw,...i})=>i)).sort((x,y)=>x.d<y.d?1:x.d>y.d?-1:0);dqBump();const dup=dqSettle(o.h);await dqPut(a);return{n:nw.length,dup,left:a.items.length}}
/* aanvaarden via de gewone import */
function dqAdd(h,keys){const a=dqA[h],ac=a&&dqAcc(a);if(!a)return;if(!ac){toast('Kies eerst naar welke rekening dit moet');return}if(csv){toast('Rond eerst je andere import af');return}
 const K=new Set(keys),R=dqRows(h).filter(x=>K.has(x.it.k)&&(x.st==='new'||x.st==='merge'));if(!R.length){toast('Niets aangevinkt');return}
 const nws=R.filter(x=>x.st==='new'),mg=R.filter(x=>x.st==='merge').map(x=>[x.m,x.it]),before=new Set(S.tx.map(t=>t.id)),hash=location.hash;
 csv=dqCsv(a,R.map(x=>x.it));mfRes=[];impMeta={name:`${a.n} (bankkoppeling)`,nrs:[],ib:a.ib||'',meta:null};impRows=R.map((x,i)=>({...x,i}));$('impGo').disabled=false;$('impGo').click();
 const N=S.tx.filter(t=>!before.has(t.id)),used=new Set(),M=new Set();nws.forEach(x=>{const t=N.find(t=>!used.has(t)&&t.on===x.n&&(t.od||t.d)===x.d&&Math.abs((t.oa??+t.a)-x.a)<0.005)||N.find(t=>!used.has(t)&&Math.abs(+(t.oa??t.a)-x.a)<0.005);if(t){used.add(t);t.xs=dqXs(a,x.it,1);M.add('tx-'+t.d.slice(0,7))}});
 mg.forEach(([t,it])=>dqLink(a,t,it,M));if(M.size)mark(...M);const its=R.map(x=>x.it);if(!a.m||String(a.m).startsWith('+')){const f=a.ib&&findAcc(a.ib);if(f)a.m=f.id;else if(N[0])a.m=N[0].ac}
 dqDrop(a,its);let bk=null;if(!a.items.length)bk=dqBal(a);dqPut(a);dqBump();if(location.hash!==hash)location.hash=hash;if(view==='datahub')rHub();
 /* ongedaan maken zet ze terug in de wachtlijst */
 const u=undo;if(u&&N.length)undo=()=>{u();const s=new Set(its.map(i=>i.k));a.seen=a.seen.filter(k=>!s.has(k));a.items=a.items.concat(its).sort((x,y)=>x.d<y.d?1:-1);if(bk)bk();mg.forEach(([t])=>{delete t.xs});dqPut(a);dqBump();renderAll()}}
/* saldo van de bank overnemen, pas als er niets meer wacht */
function dqBal(a){const x=S.acc.find(y=>y.id===dqAcc(a));if(!x||!a.bal||HOLD_T.includes(x.t)||(x.sd&&x.sd>a.bal.d))return null;const o={s:x.s,sd:x.sd};x.s=a.bal.a;x.sd=a.bal.d;mark('acc');return()=>{x.s=o.s;if(o.sd)x.sd=o.sd;else delete x.sd;mark('acc')}}
function dqSkip(h,keys){const a=dqA[h],K=new Set(keys),L=a.items.filter(i=>K.has(i.k));if(!L.length)return;const its=a.items.slice(),seen=a.seen.slice();dqDrop(a,L);dqPut(a);dqBump();toast(`${L.length} overgeslagen`,()=>{a.items=its;a.seen=seen;dqPut(a);dqBump()})}
/* alles van de bron opnieuw nakijken, uit de bewaarde originelen */
async function dqRedo(h){const a=dqA[h],raw=await dqDB.get('raw',h).catch(()=>null)||{};a.seen=[];a.items=Object.values(raw).map(({raw,...i})=>i).sort((x,y)=>x.d<y.d?1:-1);dqBump();const d=dqSettle(h);await dqPut(a);toast(a.items.length?`${a.items.length} om na te kijken`:`Alles staat al in de app (${d} nagekeken)`)}
async function dqForget(h){delete dqA[h];await dqDB.del('q',h).catch(()=>{});await dqDB.del('raw',h).catch(()=>{});dqBump()}

/* ---- scherm ---- */
const dqOff=new Set();let dqMax={};
const dqAccSel=a=>`<label>Naar rekening<select data-dqm="${esc(a.h)}"><option value="">Kies een rekening</option>${S.acc.filter(x=>!HOLD_T.includes(x.t)).map(x=>`<option value="${esc(x.id)}"${dqAcc(a)===x.id?' selected':''}>${esc(accLbl(x))}</option>`).join('')}<option value="+"${String(a.m||'').startsWith('+')?' selected':''}>+ nieuwe rekening</option><option value="-"${a.off?' selected':''}>Niet inlezen</option></select></label>`;
function dqView(){const L=Object.values(dqA).filter(a=>!a.off&&a.items.length);if(!L.length)return`<div class="card"><h3>Wachtlijst</h3><p class="mut" style="margin:0">Er wacht niets. Nieuwe verrichtingen van je bank komen eerst hier, zodat jij beslist wat erbij komt.</p></div>`;
 return L.map(a=>{const ac=dqAcc(a),R=dqRows(a.h),mb=R.filter(x=>x.st==='maybe'),nw=R.filter(x=>x.st==='new'||x.st==='merge'),max=dqMax[a.h]||60,on=nw.filter(x=>!dqOff.has(x.it.k)).length,x=S.acc.find(y=>y.id===ac);
  const row=r=>`<label class="dqr"><input type="checkbox" data-dqk="${esc(r.it.k)}"${dqOff.has(r.it.k)?'':' checked'}><span><b>${esc(r.n||r.it.n)}</b><small class="mut">${esc(x4Dl(r.d))}${r.c?' · '+esc(catName(r.c)):''}${r.st==='merge'?' · hoort bij je bonnetje of melding':''}</small></span><span class="num">${esc(f2(r.a))}</span></label>`;
  return`<div class="card" style="margin-bottom:16px" data-dqh="${esc(a.h)}"><h3>${esc(a.n)} <span class="mut" style="font-weight:400">${a.items.length}</span></h3><div class="form">${dqAccSel(a)}</div>${a.bal?`<p class="mut" style="font-size:13px;margin:8px 0 0">Saldo bij de bank: ${esc(f2(a.bal.a))}${x&&x.s!==''&&x.s!=null?`, in de app: ${esc(f2(xBal(x)))}`:''}. Het saldo wordt overgenomen als deze lijst leeg is.</p>`:''}
   ${!ac?'<p style="margin:10px 0 0">Kies een rekening om te zien wat nieuw is.</p>':`${mb.length?`<h3 style="margin:16px 0 4px">Misschien dubbel</h3>${mb.map(r=>`<div class="dqm"><span><b>${esc(r.n)}</b> · ${esc(x4Dl(r.d))} · ${esc(f2(r.a))}</span><small class="mut">Lijkt op: ${esc(titleOf(r.m))} · ${esc(x4Dl(r.m.d))}</small><div class="btns" style="margin-top:6px">${dhBtn('dqs|'+esc(r.it.k),'Is dezelfde')}${dhBtn('dqn|'+esc(r.it.k),'Is een andere')}</div></div>`).join('')}`:''}
   ${nw.length?`<h3 style="margin:16px 0 4px">Nieuw</h3>${nw.slice(0,max).map(row).join('')}${nw.length>max?`<div class="btns">${dhBtn('dqx|','Toon er meer ('+(nw.length-max)+')')}</div>`:''}<div class="btns dqb">${dhBtn('dqa|',`Toevoegen (${on})`,' ')}${dhBtn('dqo|','Overslaan')}</div>`:''}`}</div>`}).join('')}
const dqKeys=h=>dqRows(h).filter(x=>(x.st==='new'||x.st==='merge')&&!dqOff.has(x.it.k)).map(x=>x.it.k);
document.addEventListener('change',e=>{const t=e.target;if(!t.dataset)return;if(t.dataset.dqk){if(t.checked)dqOff.delete(t.dataset.dqk);else dqOff.add(t.dataset.dqk);const c=t.closest('[data-dqh]');const b=c.querySelector('[data-dh="dqa|"]');if(b)b.textContent=`Toevoegen (${dqKeys(c.dataset.dqh).length})`;return}
 if(t.dataset.dqm!=null){const a=dqA[t.dataset.dqm];if(!a)return;delete a.off;if(t.value==='-'){a.off=1}else a.m=t.value==='+'?`+|Zichtrekening|${a.n.replace(/\|/g,' ')}|${a.ib||''}`:t.value;dqBump();const n=dqSettle(a.h);dqPut(a);if(n)toast(`${n} ${n===1?'stond er al en is':'stonden er al en zijn'} overgeslagen`);t.blur();rHubIf()}});
document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('[data-dh^="dq"]');if(!b)return;const i=b.dataset.dh.indexOf('|'),c=b.dataset.dh.slice(0,i),k=b.dataset.dh.slice(i+1),h=b.closest('[data-dqh]')?.dataset.dqh;const a=dqA[h];if(!a)return;
 if(c==='dqa')dqAdd(h,dqKeys(h));else if(c==='dqo')twice(b,'Overslaan',()=>dqSkip(h,dqKeys(h)));else if(c==='dqx'){dqMax[h]=(dqMax[h]||60)+200;rHub()}
 else{const r=dqRows(h).find(x=>x.it.k===k);if(!r)return;if(c==='dqs'){dqLink(a,r.m,r.it);dqDrop(a,[r.it]);dqPut(a);dqBump()}else{const it=a.items.find(x=>x.k===k);it.f=1;dqPut(a);dqBump()}}});

/* ---------- bankkoppeling via Enable Banking, alleen lezen (eb) ---------- */
const EB_URL='https://davyjoos-cmyk.github.io/financetool/bank.html';
dhS.eb=dhS.eb||[];/* [{id, b:bank, until, acc:[{u,h,n,ib,cur}]}] - geen sleutels */
const ebOk=()=>dhApk()&&!!window.Android.ebCall,ebKey=()=>ebOk()&&dhTry(()=>window.Android.ebHas(),false);
let ebI=0;const ebQ={};window.__eb=(id,s)=>{const f=ebQ[id];delete ebQ[id];if(f)f(s)};
const ebCall=(m,p,b)=>new Promise((res,rej)=>{const id='e'+(++ebI);const to=setTimeout(()=>{delete ebQ[id];rej({msg:'geen antwoord van Enable Banking'})},120e3);
 ebQ[id]=s=>{clearTimeout(to);let r={},j=null;try{r=JSON.parse(s);j=r.body?JSON.parse(r.body):{}}catch(e){}if(r.code>=200&&r.code<300&&j)return res(j);const er=String(j&&(j.error||j.code)||''),ms=String(j&&(j.message||j.detail)||r.err||'');
  rej({code:r.code,er,msg:!r.code?(r.err||'geen verbinding'):/EXPIRED_SESSION|REVOKED|CLOSED|INVALID_ACCESS/i.test(er)?'je toestemming is vervallen, koppel de bank opnieuw':/RATE_LIMIT/i.test(er)||r.code===429?'je bank laat vandaag geen verdere aanvragen toe':r.code===401||r.code===403?'Enable Banking weigert de sleutel of de toestemming':`${ms||er||'fout'} (${r.code})`.slice(0,180),auth:/EXPIRED_SESSION|REVOKED|CLOSED|INVALID_ACCESS/i.test(er)||r.code===401||r.code===403,rate:/RATE_LIMIT/i.test(er)||r.code===429})};window.Android.ebCall(id,m,p,b?JSON.stringify(b):'')});
/* één verrichting van de bank naar het gemeenschappelijke model */
function ebNorm(L,cur){const seen={};return L.filter(t=>t&&(!t.status||t.status==='BOOK')).map(t=>{const m=t.transaction_amount||{};if((m.currency||cur||'EUR')!=='EUR')return null;const v=Math.abs(+m.amount||0),out=t.credit_debit_indicator==='DBIT'||(!t.credit_debit_indicator&&+m.amount<0),a=Math.round((out?-v:v)*100)/100;
  const bd=t.booking_date||t.value_date||t.transaction_date||'',p=out?t.creditor:t.debtor,pa=out?t.creditor_account:t.debtor_account,md=[].concat(t.remittance_information||[]).map(x=>String(x||'').trim()).filter(Boolean).join(' ').replace(/\s+/g,' ').slice(0,300),cp=String(p&&p.name||'').replace(/\s+/g,' ').trim().slice(0,100);
  /* alleen entry_reference is blijvend; transaction_id kan bij elke ophaling anders zijn */const ref=String(t.entry_reference||''),ib=String(pa&&pa.iban||''),n=(cp||md||String((t.bank_transaction_code||{}).description||'')||'Verrichting').slice(0,140);
  /* geen vast nummer van de bank: dag, bedrag en tekst, met een volgnummer voor gelijke verrichtingen */
  let k=[ref||'~',bd,a.toFixed(2),ref?'':(ib+cp+md).toLowerCase().replace(/[^a-z0-9]/g,'').slice(0,80)].join('|');const c=seen[k]=(seen[k]||0)+1;if(c>1)k+='#'+c;
  return{k,d:t.transaction_date&&t.transaction_date<=bd?t.transaction_date:bd,a,n,cp,ib,md,ref:String(t.reference_number||t.entry_reference||''),raw:t}}).filter(x=>x&&x.d&&x.a)}
const ebBal=(B,d)=>{B=B||[];const b=['CLBD','ITBD','CLAV','ITAV','XPCD'].map(t=>B.find(x=>x.balance_type===t)).find(Boolean)||B[0];return b&&b.balance_amount&&(b.balance_amount.currency||'EUR')==='EUR'?{a:+b.balance_amount.amount,d:b.reference_date&&b.reference_date<=d?b.reference_date:d}:null};
async function ebPull(s,ac,first){let all=[],ck='',i=0,q=first?['strategy=longest']:['date_from='+xAddD(today(),-10)];const get=()=>ebCall('GET',`/accounts/${ac.u}/transactions?${q.concat(ck?['continuation_key='+encodeURIComponent(ck)]:[]).join('&')}`);
 do{let j;try{j=await get()}catch(e){/* niet elke bank kent 'zo lang mogelijk': dan de gewone periode */if(!first||ck||!q.length||!(e.code===400||e.code===422)||e.auth)throw e;q=[];j=await get()}all=all.concat(j.transactions||[]);ck=j.continuation_key||''}while(ck&&++i<200);if(ck)throw{msg:'te veel pagina\u2019s van de bank'};
 let bal=null;try{bal=ebBal((await ebCall('GET',`/accounts/${ac.u}/balances`)).balances,today())}catch(e){if(e.auth)throw e}
 return{L:ebNorm(all,ac.cur),bal}}
async function ebSync(man){if(!dhS.eb.length||dhIsBusy('eb'))return;dhBusy('eb');let nw=0,dup=0;const err=[];let auth=false;
 for(const s of dhS.eb)for(const ac of s.acc){if(ac.cur&&ac.cur!=='EUR')continue;if(dqA[ac.h]&&dqA[ac.h].off)continue;if(s.until&&new Date(s.until)<new Date()){auth=true;if(!err.includes(s.b+': toestemming vervallen'))err.push(s.b+': toestemming vervallen');continue}
  try{const r=await ebPull(s,ac,!ac.ok);const o=await dqIngest({h:ac.h,src:'eb',n:`${s.b}${ac.n?' '+ac.n:''}`,ib:ac.ib,bal:r.bal},r.L);nw+=o.n;dup+=o.dup;ac.ok=Date.now();dhSave()}catch(e){if(e.auth)auth=true;err.push(`${s.b}${ac.ib?' …'+ac.ib.slice(-4):''}: ${e.msg||e.message||'fout'}`);if(e.rate)break}}
 const left=dqN(),t=`${nw} opgehaald${dup?`, ${dup} ${dup===1?'stond':'stonden'} er al`:''}${left?`, ${left} om na te kijken`:''}`;
 if(err.length&&!nw)dhEnd('eb',false,[...new Set(err)].join('; '),{auth});else dhEnd('eb',true,err.length?`${t}. Niet gelukt: ${[...new Set(err)].join('; ')}`:t,{warn:err.length>0});
 if(nw&&left&&!man)try{x2Notify('hubq'+today(),`${left} verrichtingen om na te kijken`,'Open de wachtlijst in de Data Hub.')}catch(e){}else if(man)toast(err.length?'Niet alles lukte, zie Data Hub':t)}
/* koppelen */
const ebErr=m=>{const el=$('ebMsg');if(el){el.textContent=m;el.hidden=!m}else toast(m)};
let ebBanks=null;
/* Revolut en PayPal werken in België vanuit een ander land; staan ze niet in de Belgische lijst, dan daar halen */
async function ebList(){const get=async c=>((await ebCall('GET','/aspsps?country='+c)).aspsps||[]).filter(x=>!x.psu_types||x.psu_types.includes('personal')).map(x=>({...x,country:x.country||c}));const L=await get('BE');
 for(const[re,c]of[[/^revolut/i,'LT'],[/^paypal/i,'LU']])if(!L.some(x=>re.test(x.name)))try{L.push(...(await get(c)).filter(x=>re.test(x.name)))}catch(e){}
 return L.sort((x,y)=>x.name.localeCompare(y.name))}
async function ebSave(){const f=$('ebF')?.files?.[0],id=($('ebA')?.value||'').trim().toLowerCase();if(!f||!/^[0-9a-f-]{36}$/.test(id)){ebErr('Kies het sleutelbestand en vul de Application ID in.');return}const pem=await f.text();$('ebF').value='';if(!dhTry(()=>window.Android.ebSave(id,pem),false)){ebErr('Dit is geen geldig sleutelbestand (.pem).');return}
 ebErr('Controleren…');try{const j=await ebCall('GET','/application');if(j.active===false){ebErr('De sleutel klopt, maar je toepassing is nog niet actief. Koppel eerst je rekeningen bij Enable Banking (stap 3) en probeer opnieuw.');return}const U=j.redirect_urls||[];if(U.length&&!U.includes(EB_URL)){ebErr('Het terugkeeradres bij Enable Banking is anders. Zet daar precies het adres uit stap 2.');return}}catch(e){if(e.auth){window.Android.ebDel();ebErr('Enable Banking herkent deze sleutel niet. Hij is niet bewaard.')}else ebErr('Controle lukte niet: '+e.msg);return}
 dhDetail('eb')}
async function ebStart(){const b=(ebBanks||[]).find(x=>x.name===$('ebB')?.value);if(!b)return;ebErr('Aanmeldpagina openen…');const st=[...crypto.getRandomValues(new Uint8Array(16))].map(x=>x.toString(16).padStart(2,'0')).join('');const max=Math.min(+b.maximum_consent_validity||15552000,15552000);
 try{const j=await ebCall('POST','/auth',{access:{valid_until:new Date(Date.now()+max*1000-3600e3).toISOString()},aspsp:{name:b.name,country:b.country||'BE'},state:st,redirect_url:EB_URL,psu_type:'personal'});if(!/^https:\/\//.test(j.url||''))throw{msg:'geen aanmeldpagina ontvangen'};dhS.ebp={st,b:b.name,at:Date.now()};dhSave();if(!window.Android.ebOpen(j.url))throw{msg:'je browser kon niet openen'};ebErr('Meld je aan in je browser. Daarna kom je terug in de app.')}catch(e){ebErr('Lukte niet: '+(e.msg||e.message))}}
/* antwoord van de bank: alleen aanvaard als het hoort bij de aanvraag van dit toestel */
async function ebBack(q){const P=new URLSearchParams(String(q||'').replace(/^[^?]*\?/,'')),w=dhS.ebp;if(!P.get('code')&&!P.get('error'))return;if(!w||P.get('state')!==w.st||Date.now()-w.at>3600e3){toast('Dit antwoord hoort niet bij een lopende koppeling. Begin opnieuw in de Data Hub.');return}
 delete dhS.ebp;dhSave();if(P.get('error')){toast('Koppelen geannuleerd: '+String(P.get('error_description')||P.get('error')).slice(0,100));return}location.hash='datahub';toast(`${w.b} koppelen…`);
 try{const j=await ebCall('POST','/sessions',{code:P.get('code')});const acc=(j.accounts||[]).map(a=>typeof a==='string'?{u:a,h:a}:{u:a.uid,h:a.identification_hash||a.uid,n:String(a.product||a.name||'').slice(0,40),ib:a.account_id&&a.account_id.iban||'',cur:a.currency||'EUR'}).filter(a=>a.u);
  if(!acc.length)throw{msg:'er kwamen geen rekeningen door. Voeg ze eerst toe op enablebanking.com, bij je toepassing onder Link accounts, en probeer dan opnieuw'};dhS.eb=dhS.eb.filter(s=>{if(s.b!==w.b)return true;s.acc.forEach(o=>{const n=acc.find(x=>x.h===o.h);if(n&&o.ok)n.ok=o.ok});return false});dhS.eb.push({id:j.session_id,b:w.b,until:j.access&&j.access.valid_until||'',acc});delete dhS.e.eb;dhSave();rHub();
  /* meteen de volledige historiek: na ongeveer een uur geven veel banken nog maar 90 dagen */
  await ebSync(1);dhT='w';dhClose();rHub()}catch(e){dhEnd('eb',false,`${w.b}: ${e.msg||e.message}`,{auth:e.auth});toast('Koppelen lukte niet: '+(e.msg||e.message))}}
window.__bank=()=>{const q=dhTry(()=>window.Android.ebTake(),'');if(q)ebBack(q)};if(ebOk())setTimeout(()=>window.__bank(),1200);
const ebDays=s=>s.until?Math.floor((new Date(s.until)-Date.now())/864e5):999;
async function ebCut(i,data){const s=dhS.eb[i];if(!s)return;try{await ebCall('DELETE','/sessions/'+s.id)}catch(e){}const H=new Set(s.acc.map(a=>a.h));dhS.eb.splice(i,1);if(!dhS.eb.length){delete dhS.e.eb;delete dhS.w.eb}dhS.h.unshift({s:'eb',at:Date.now(),ok:1,m:`${s.b}: verbinding ${data?'en ingelezen verrichtingen ':''}verwijderd`});dhSave();for(const h of H)await dqForget(h);
 let un=null;if(data){const D=S.tx.filter(t=>t.xs&&t.xs.c&&H.has(t.xs.h)),ms=[...new Set(D.map(t=>'tx-'+t.d.slice(0,7)))];S.tx=S.tx.filter(t=>!D.includes(t));if(ms.length)mark(...ms);un=()=>{S.tx=S.tx.concat(D);mark(...ms);renderAll()}}
 {const M=new Set();S.tx.forEach(t=>{if(t.xs&&H.has(t.xs.h)&&!t.xs.c){delete t.xs;M.add('tx-'+t.d.slice(0,7))}});if(M.size)mark(...M)}dhClose();renderAll();toast(`${s.b} ontkoppeld`,un,'Verrichtingen terugzetten')}
function ebForm(){if(!ebOk())return'<p class="mut">Je bank koppelen kan alleen in de app op je gsm of tablet.</p>';const msg='<p id="ebMsg" role="status" style="margin:10px 0 0" hidden></p>';
 if(!ebKey())return`<p style="margin:0 0 8px">Enable Banking is een Europese dienst met vergunning die je bankgegevens leest, gratis voor je eigen rekeningen. De app kan alleen lezen, nooit betalen.</p><ol class="ebs"><li>Maak een account op <b>enablebanking.com</b> en voeg bij API applications een toepassing toe. Kies <b>Production</b>.</li><li>Zet als terugkeeradres:<br><code>${EB_URL}</code> <button type="button" class="lnk" data-dh="ebu|">Kopiëren</button></li><li>Koppel daar je rekeningen met <b>Link accounts</b>.</li><li>Kies hieronder het gedownloade .pem-bestand en vul de Application ID in.</li></ol><div class="form"><label>Sleutelbestand<input type="file" id="ebF" accept=".pem,application/x-pem-file,application/octet-stream,text/plain"></label><label>Application ID<input id="ebA" autocomplete="off" autocapitalize="off" placeholder="00000000-0000-…"></label></div><div class="btns">${dhBtn('ebk|','Bewaren en controleren',' ')}</div>${msg}<p class="mut" style="font-size:13px;margin:10px 0 16px">De sleutel wordt versleuteld op dit toestel bewaard. Verwijder daarna het bestand uit je downloads.</p>`;
 return`${dhS.eb.map((s,i)=>`<div class="dqm"><b>${esc(s.b)}</b><small class="mut">${s.acc.length} rekening${s.acc.length===1?'':'en'} · toestemming ${ebDays(s)<0?'vervallen':'nog '+ebDays(s)+' dagen'}</small>${s.acc.map(ac=>{const a=dqA[ac.h];return ac.cur&&ac.cur!=='EUR'?`<small class="mut">${esc(ac.ib||ac.n)}: ${esc(ac.cur)}, wordt niet ingelezen</small>`:a?`<div class="form" style="margin-top:6px"><span style="font-size:14px">${esc(ac.n||'Rekening')}${ac.ib?' …'+esc(ac.ib.slice(-4)):''}</span>${dqAccSel(a)}</div><button type="button" class="lnk" style="font-size:13px" data-dh="ebr|${esc(ac.h)}">Opnieuw nakijken</button>`:''}).join('')}<div class="btns" style="margin-top:6px"><button type="button" class="btn warn" data-dh="ebx|${i}">Ontkoppelen</button></div></div>`).join('')}
  <h3 style="margin:14px 0 6px">${dhS.eb.length?'Nog een bank of toestemming vernieuwen':'Kies je bank'}</h3>${ebBanks?`<div class="form"><label>Bank<select id="ebB">${ebBanks.map(b=>`<option${/bnp paribas fortis/i.test(b.name)?' selected':''}>${esc(b.name)}</option>`).join('')}</select></label></div><p class="mut" style="font-size:13px;margin:6px 0 0">Door verder te gaan geef je toestemming om saldo en verrichtingen te lezen, hoogstens 180 dagen. Je meldt aan in je gewone browser; de app ziet je bankgegevens om aan te melden nooit.</p><div class="btns">${dhBtn('ebg|','Naar mijn bank',' ')}</div>`:`<div class="btns">${dhBtn('ebl|','Banken tonen')}</div>`}${msg}
  <details style="margin-top:12px"><summary>Kwam je niet terug in de app?</summary><label>Plak het adres van de pagina<input id="ebP" autocomplete="off"></label><div class="btns">${dhBtn('ebp|','Verder')}${dhBtn('ebz|','Sleutel wissen')}</div></details>`}
document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('[data-dh^="eb"]');if(!b)return;const[c,v]=b.dataset.dh.split('|');
 if(c==='ebu'){navigator.clipboard?.writeText(EB_URL).then(()=>toast('Adres gekopieerd'),()=>toast('Kopiëren lukte niet'))}else if(c==='ebk')ebSave();else if(c==='ebg')ebStart();
 else if(c==='ebl'){b.disabled=true;ebList().then(L=>{ebBanks=L;if(dhOpen==='eb')dhDetail('eb',1)}).catch(x=>{b.disabled=false;ebErr('Lukte niet: '+x.msg)})}
 else if(c==='ebp'){const q=$('ebP').value.trim();if(!/[?&](code|error)=/.test(q)){ebErr('In dit adres zit geen antwoord van je bank.');return}ebBack(q)}
 else if(c==='ebr')dqRedo(v);
 else if(c==='ebz')twice(b,'Sleutel wissen',()=>{if(dhS.eb.length){toast('Ontkoppel eerst je banken');return}window.Android.ebDel();dhDetail('eb')});
 else if(c==='ebx'){const s=dhS.eb[+v],H=s.acc.map(a=>a.h),n=S.tx.filter(t=>t.xs&&t.xs.c&&H.includes(t.xs.h)).length;dhOpen='';dhSheet(s.b+' ontkoppelen',`<p style="margin-top:0">De toestemming wordt ingetrokken en de wachtlijst van deze bank gewist.</p><div class="btns" style="display:grid">${dhBtn('eby|'+v,'Alleen de verbinding','warn')}${n?dhBtn('ebw|'+v,`Ook de ${n} ingelezen verrichtingen`,'warn'):''}${dhBtn('d|eb','Annuleren')}</div>`)}
 else if(c==='eby')ebCut(+v,0);else if(c==='ebw')ebCut(+v,1)});

/* ---- inpassen in het register ---- */
DHC.unshift({id:'eb',n:'Je bank, via Enable Banking',cat:0,st:'av',data:'Saldo en verrichtingen',type:'API',api:1,auth:'itsme of je bank-app, in je browser',auto:1,cost:'Gratis voor je eigen rekeningen; toestemming om de 180 dagen vernieuwen',be:'BNP Paribas Fortis, Keytrade, Revolut, KBC, Belfius, ING, Argenta, Crelan, Beobank, vdk, PayPal en andere',alt:'Deel je afschrift als pdf met de app'});
DHA.eb={has:()=>ebKey()&&dhS.eb.length>0,last:()=>dhS.ok.eb||0,sync:()=>ebSync(1),freq:1,def:12,pause:1,form:ebForm};
const ebOf=re=>()=>dhS.eb.some(s=>re.test(s.b))&&ebKey();
[['bnp',/bnp|fortis/i],['revolut',/revolut/i],['keytrade',/keytrade/i],['banken',/kbc|belfius|^ing\b|argenta|crelan|cbc/i],['wise',/wise/i],['paypal',/paypal/i]].forEach(([id,re])=>{const c=dhC(id);c.cost=c.cost.replace(/(Rechtstreekse )?[Kk]oppeling (via Enable Banking is )?gepland[;,] ?/,'').replace(/^./,x=>x.toUpperCase());DHA[id]={via:'eb',on:ebOf(re)}});

/* ---------- kostprijs van Bitvavo uit de volledige geschiedenis ---------- */
function bvCost(H){const C={},g=c=>C[c]=C[c]||{c,q:0,k:0,n:0,vr:0};H.slice().sort((a,b)=>String(a.executedAt)<String(b.executedAt)?-1:1).forEach(x=>{const rc=up(x.receivedCurrency),sc=up(x.sentCurrency),ra=+x.receivedAmount||0,sa=+x.sentAmount||0,ty=x.type;
  if(ty==='withdrawal_cancelled'){if(rc&&rc!=='EUR'&&ra)g(rc).q+=ra;return}
  if(sc&&sc!=='EUR'&&sa){const o=g(sc);if(o.q>0){o.k=Math.max(0,o.k*(1-Math.min(1,sa/o.q)));o.q=Math.max(0,o.q-sa)}o.n++}
  if(rc&&rc!=='EUR'&&ra){const o=g(rc);o.q+=ra;o.n++;if(ty==='buy'&&sc==='EUR')o.k+=sa;else if(ty==='buy'||ty==='deposit'||ty==='external_transferred_funds'||ty==='internal_transfer'||/manually/.test(ty))o.vr=1}});
 Object.values(C).forEach(o=>o.k=Math.round(o.k*100)/100);return C}
let bvP=null;
function bvShow(r){delete dhB.bitvavo;if(!r.ok||!r.hist){dhEnd('bitvavo',false,r.err||'geen geschiedenis ontvangen',{auth:dhAuthErr(r)});toast('Kostprijs nakijken lukte niet: '+(r.err||'geen geschiedenis'));return}
 const C=bvCost(r.hist),a=S.acc.find(x=>x.id===S.cfg.exa?.bitvavo);dhS.h.unshift({s:'bitvavo',at:Date.now(),ok:1,m:`Kostprijs nagekeken op ${r.hist.length} verrichtingen`});dhSave();rHubIf();
 bvP=(a&&a.h||[]).filter(x=>C[up(x.c)]&&Math.abs((+x.k||0)-C[up(x.c)].k)>=0.01).map(x=>({c:up(x.c),from:+x.k||0,to:C[up(x.c)].k,vr:C[up(x.c)].vr||Math.abs(C[up(x.c)].q-x.q)>Math.max(1e-6,x.q*0.01)}));
 if(!bvP.length){toast('Je kostprijzen kloppen met Bitvavo');return}
 dhSheet('Kostprijs van Bitvavo',`<p style="margin-top:0">Berekend uit ${r.hist.length} verrichtingen. Er is nog niets gewijzigd. Vink aan wat je wilt overnemen.</p>${bvP.map((o,i)=>`<label class="dqr"><input type="checkbox" data-bv="${i}"${o.vr?'':' checked'}><span><b>${esc(o.c)}</b><small class="mut">${o.vr?'Onzeker: deels van elders gestort, dus zonder aankoopprijs':'Volledig bij Bitvavo gekocht'}</small></span><span class="num">${f2(o.from)} → <b>${f2(o.to)}</b></span></label>`).join('')}<div class="btns">${dhBtn('bvok|','Overnemen',' ')}${dhBtn('x','Niets wijzigen')}</div>`)}
function bvOk(){const a=S.acc.find(x=>x.id===S.cfg.exa?.bitvavo),P=bvP||[];bvP=null;if(!a)return;const bk=JSON.stringify(a.h);let n=0;document.querySelectorAll('#dhSheet [data-bv]').forEach(c=>{if(!c.checked)return;const o=P[+c.dataset.bv],x=a.h.find(y=>up(y.c)===o.c);if(x){x.k=o.to;n++}});dhClose();if(!n)return;mark('acc');renderAll();toast(`${n} kostprij${n===1?'s':'zen'} overgenomen`,()=>{a.h=JSON.parse(bk);mark('acc');renderAll()})}
{const _r=exResult;exResult=async function(r){if(r&&r.n==='bitvavo'&&r.full)return bvShow(r);return _r(r)}}

/* ---------- Bitcoin-adressen: alleen het openbare saldo ---------- */
dhS.btc=dhS.btc||[];const btOk=s=>/^(bc1[a-z0-9]{25,62}|[13][a-km-zA-HJ-NP-Z1-9]{25,34})$/.test(s);
async function btSync(){if(!dhS.btc.length||dhIsBusy('btc'))return;const a=S.acc.find(x=>x.id===dhS.btcA);if(!a){dhEnd('btc',false,'kies eerst een rekening');return}dhBusy('btc');let sat=0;try{for(const ad of dhS.btc){const j=JSON.parse(await window.MF_HTTP('https://mempool.space/api/address/'+ad)),c=j.chain_stats;if(!c||typeof c.funded_txo_sum!=='number')throw 0;sat+=c.funded_txo_sum-c.spent_txo_sum}}catch(e){dhEnd('btc',false,'geen antwoord van mempool.space');return}
 const q=Math.round(sat)/1e8;a.h=a.h||[];const x=a.h.find(y=>up(y.c)==='BTC');if(x)x.q=q;else if(q>0)a.h.push({id:uid(),c:'BTC',q,k:''});mark('acc');dhEnd('btc',true,`${String(q).replace('.',',')} BTC op ${dhS.btc.length} adres${dhS.btc.length===1?'':'sen'}`);try{renderAll()}catch(e){}}
function btForm(){if(!window.MF_HTTP)return'<p class="mut">Dit kan alleen in de app op je gsm of tablet.</p>';const A=S.acc.filter(x=>isCx(x.t));return`<p class="mut" style="font-size:13px;margin:0 0 8px">Plak alleen openbare adressen, nooit je herstelwoorden. De dienst mempool.space ziet welke adressen je opvraagt. Het aantal BTC op de gekozen rekening wordt telkens vervangen door dit saldo.</p><div class="form"><label>Rekening<select id="btA"><option value="">Kies een rekening</option>${A.map(x=>`<option value="${esc(x.id)}"${x.id===dhS.btcA?' selected':''}>${esc(x.n)}</option>`).join('')}</select></label></div><label style="display:grid;gap:4px;font-size:13px;margin-top:8px">Adressen, één per regel<textarea id="btL" rows="3" autocomplete="off" autocapitalize="off" spellcheck="false">${esc(dhS.btc.join('\n'))}</textarea></label><div class="btns" style="margin-bottom:12px">${dhBtn('bts|','Bewaren en ophalen',' ')}</div>`}
{const c=dhC('btc');Object.assign(c,{st:'av',type:'API (mempool.space)',auto:1,cost:'Gratis; de dienst ziet welke adressen je opvraagt. Per adres, geen hele wallet',data:'Saldo in BTC'});DHA.btc={has:()=>dhS.btc.length>0&&!!window.MF_HTTP,last:()=>dhS.ok.btc||0,sync:btSync,freq:1,def:24,pause:1,form:btForm}}
document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('[data-dh="bvok|"],[data-dh="bts|"],[data-dh="bvk|"]');if(!b)return;if(b.dataset.dh==='bvok|')return bvOk();
 if(b.dataset.dh==='bvk|'){if(dhIsBusy('bitvavo'))return;dhBusy('bitvavo');toast('Geschiedenis ophalen bij Bitvavo…');try{window.Android.exFetchFull('bitvavo')}catch(x){delete dhB.bitvavo}return}
 const L=[...new Set($('btL').value.split(/\s+/).filter(Boolean))],bad=L.filter(x=>!btOk(x));if(bad.length){toast(`Geen geldig Bitcoin-adres: ${bad[0].slice(0,14)}…`);return}if(L.length&&!$('btA').value){toast('Kies een rekening');return}dhS.btc=L;dhS.btcA=$('btA').value;dhSave();if(L.length)btSync();dhDetail('btc');rHub()});

/* ---------- elektronische facturen: UBL en Peppol (xml) ---------- */
function ublParse(txt){let D;try{D=new DOMParser().parseFromString(String(txt).replace(/^\uFEFF/,''),'application/xml')}catch(e){return null}if(!D||D.getElementsByTagName('parsererror').length)return null;let r=D.documentElement;if(!/^(Invoice|CreditNote)$/.test(r.localName)){r=[...D.getElementsByTagNameNS('*','Invoice'),...D.getElementsByTagNameNS('*','CreditNote')][0];if(!r)return null}
 const kid=(n,...p)=>{let c=n;for(const k of p){c=c&&[...c.children].find(x=>x.localName===k)}return c||null},tx=(...p)=>{const e=kid(r,...p);return e?e.textContent.trim():''},all=(n,k)=>[...n.children].filter(x=>x.localName===k);
 const sup=kid(r,'AccountingSupplierParty','Party'),st=(...p)=>{const e=sup&&kid(sup,...p);return e?e.textContent.trim():''},tot=kid(r,'LegalMonetaryTotal'),am=k=>{const e=tot&&kid(tot,k);return e?+e.textContent:NaN},pay=all(r,'PaymentMeans'),pv=(...p)=>{for(const x of pay){const e=kid(x,...p);if(e&&e.textContent.trim())return e.textContent.trim()}return''};
 const cur=tx('DocumentCurrencyCode')||'EUR',due=tx('DueDate')||pv('PaymentDueDate'),full=am('TaxInclusiveAmount'),open=am('PayableAmount'),a=Math.abs(open||full||0),pid=pv('PaymentID'),g=pid.replace(/\D/g,''),ib=pv('PayeeFinancialAccount','ID'),code=pv('PaymentMeansCode'),L=all(r,r.localName==='CreditNote'?'CreditNoteLine':'InvoiceLine');
 return{cur,a:Math.round(a*100)/100,paid:!open&&full>0,credit:r.localName==='CreditNote',nr:tx('ID').slice(0,40),d:tx('IssueDate').slice(0,10),due:due.slice(0,10),lev:(st('PartyLegalEntity','RegistrationName')||st('PartyName','Name')||'Factuur').slice(0,60),btw:st('PartyTaxScheme','CompanyID'),ib:ibanOk(ib)?ibanFmt(ib):'',bic:'',dom:/^(49|59)$/.test(code),ogm:g.length===12&&/^[\s+*\/\d]+$/.test(pid)?`+++${g.slice(0,3)}/${g.slice(3,7)}/${g.slice(7)}+++`:'',med:g.length===12?'':pid.slice(0,80),om:L.map(l=>{const e=kid(l,'Item','Name');return e?e.textContent.trim():''}).filter(Boolean).slice(0,3).join(', ').slice(0,80)}}
const ublIs=f=>/\.xml$/i.test(f.name||'')||/^(text|application)\/xml$/.test(f.type||'');
async function ublFiles(L){const M=[];let ok=0;for(const f of L){const o=ublParse(await f.text());if(!o||!o.a){M.push(`${f.name}: geen UBL-factuur`);continue}if(o.cur!=='EUR'){M.push(`${f.name}: factuur in ${o.cur}, vul ze zelf in`);continue}const r=invSave(o,'ubl');if(!r)continue;ok++;if(r.dup){M.push(`Factuur van ${r.inv.lev} (${f2(r.inv.a)}) stond er al`);continue}if(o.paid&&r.inv.st!=='paid'){r.inv.st='paid';r.inv.pd=o.d}mark('pl');M.push(`Factuur van ${r.inv.lev}: ${f2(r.inv.a)}${r.inv.st==='paid'?', betaald':r.inv.due?', te betalen vóór '+dLbl(r.inv.due):''}`)}
 try{impEnd()}catch(e){}renderAll();toast(M.length>2?`${ok} van ${L.length} facturen gelezen`:M.join('. '));return M}
document.addEventListener('change',e=>{const t=e.target;if(t.id!=='csvFile'||!t.files||t.files.length!==1||!ublIs(t.files[0]))return;e.stopImmediatePropagation();const f=t.files[0];ublFiles([f]).then(()=>{t.value='';location.hash='planner'})},true);
{const _om=onMulti;onMulti=async function(files){const L=[...files||[]],X=L.filter(ublIs);if(!X.length)return _om.call(this,L);await ublFiles(X);const R=L.filter(f=>!ublIs(f));if(!R.length){mfRes=[];return}return _om.call(this,R)}}
{const i=$('csvFile');if(i&&!/xml/.test(i.accept))i.accept+=',.xml,text/xml,application/xml';const c=dhC('peppol');Object.assign(c,{n:'Elektronische facturen (UBL en Peppol)',st:'hm',cost:'Gratis. Peppol zelf loopt tussen ondernemingen; je opent het bestand dat je kreeg',alt:'Deel de pdf met de app'});DHA.peppol={go:['verrichtingen','import']}}

/* xml-facturen als bijlage in de mail: eerst het exacte bestand, dan pas de tekst van de mail */
{const _mi=x3MailIngest;x3MailIngest=function(list){let n=0;try{(Array.isArray(list)?list:[]).forEach(m=>{const X=m&&m.xml;if(!X||!X.length)return;delete m.xml;const seen=S.cfg.xmlSeen=S.cfg.xmlSeen||[];X.forEach(p=>{const k=(m.id||'')+'|'+p.n;if(seen.includes(k))return;let o=null;try{o=ublParse(new TextDecoder().decode(Uint8Array.from(atob(p.b),c=>c.charCodeAt(0))))}catch(e){}seen.push(k);if(!o||!o.a||o.cur!=='EUR')return;const r=invSave(o,'ubl');if(r&&!r.dup){n++;if(o.paid&&r.inv.st!=='paid'){r.inv.st='paid';r.inv.pd=o.d}}});if(seen.length>300)S.cfg.xmlSeen=seen.slice(-300);mark('cfg','pl')})}catch(e){console.warn(e)}const r=_mi.apply(this,arguments);if(r&&typeof r==='object'&&n){r.n=(+r.n||0)+n;r.inv=(+r.inv||0)+n}return r}}

/* ---- planning van bank en adressen, en verwittigen voor de toestemming vervalt ---- */
const dqDue=id=>{const e=dhS.e[id];if(dhS.p[id]||!dhHas(id)||(e&&e.auth))return false;return e?Date.now()-e.at>=dhWait(e.n):Date.now()-(dhS.ok[id]||0)>=dhFreq(id)*3600e3};
{const _t=dhTick;dhTick=function(){_t();if(document.hidden||S.demo)return;if(dqDue('eb'))ebSync();if(dqDue('btc'))btSync();dhS.eb.forEach(s=>{const d=ebDays(s);if(d<=14)try{x2Notify('hubt'+s.id+(d<0?'x':''),`${s.b}: toestemming ${d<0?'vervallen':'vervalt binnen '+d+' dagen'}`,'Vernieuw ze in de Data Hub.')}catch(e){}})}}
if(dhApk())setTimeout(dhTick,9000);
{const s=document.createElement('style');s.textContent=`
.dqr{display:grid;grid-template-columns:24px minmax(0,1fr) auto;gap:10px;align-items:center;border-top:1px solid var(--line);padding:8px 0;min-height:48px;cursor:pointer}
.dqr input{width:22px;height:22px;min-height:22px;accent-color:var(--sky)}.dqr b,.dqm b{overflow-wrap:anywhere}.dqr small,.dqm small{display:block;font-size:13px}
.dqm{border-top:1px solid var(--line);padding:10px 0}.dqb{position:sticky;bottom:calc(72px + env(safe-area-inset-bottom));background:var(--bg2);padding:10px 0}
.ebs{margin:0 0 12px;padding-left:20px}.ebs li{margin:6px 0}.ebs code{overflow-wrap:anywhere;font-size:13px}`;document.head.appendChild(s)}
Object.assign(window.__mf,{dhTick:()=>dhTick(),dqA,dqIngest,dqRows,dqAdd,dqSkip,dqRedo,dqSettle,dqN,ebNorm,ebBack,ebSync,ebCut,bvCost,btSync,ublParse,ublFiles,ebList,mailIn:l=>x3MailIngest(l),dqReady});
