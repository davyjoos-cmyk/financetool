/* ---------- gsm en tablet gelijk houden via één bestand op je eigen Drive ----------
   Elk toestel houdt zijn eigen kopie. Bij elke ronde: eerst het bestand lezen, vergelijken met de laatste gezamenlijke stand,
   per verrichting en per veld samenvoegen, en pas daarna bewaren. In het bestand staat wat elk toestel al gezien heeft (vv),
   zodat een verouderde versie van Drive nooit nieuwere gegevens overschrijft. */
const GT_OWN=['sync','wAt','wDev','sBase','lDirty','pin','salt','lm','bio','bakAt','bakErr','bakOk','bakOkT','uiBig','uiLight','uiHc','mailAt','mailErr','seenVer'];
const GT_REC=['tx','acc','pl','sub','goal','pay','imp','cats','docs','lb','rules'];
const GT_F={n:'naam',nt:'notitie',c:'categorie',a:'bedrag',d:'datum',ac:'rekening'};
const gtDev=()=>{try{let d=localStorage.getItem('mfDev');if(!d){d=uid();localStorage.setItem('mfDev',d)}return d}catch(e){return'x'}};
const gtMe=()=>Math.min(screen.width,screen.height)>=600?'Tablet':'Gsm';
const gtMeta=()=>{let m={};try{m=JSON.parse(localStorage.getItem('mf-gt')||'{}')||{}}catch(e){}m.vv=m.vv||{};m.by=m.by||{};m.cf=m.cf||[];return m};
const gtPut=m=>{try{const d=+gtMeta().dirty||0;if(d>(+m.dirty||0))m.dirty=d;localStorage.setItem('mf-gt',JSON.stringify(m))}catch(e){}};
const gtDB=(()=>{let p=null;const open=()=>p||(p=new Promise((ok,no)=>{const r=indexedDB.open('mf-gelijk',1);r.onupgradeneeded=()=>r.result.createObjectStore('k');r.onsuccess=()=>ok(r.result);r.onerror=()=>{p=null;no(r.error)}}));
 return{get:async k=>{const d=await open();return new Promise((ok,no)=>{const q=d.transaction('k').objectStore('k').get(k);q.onsuccess=()=>ok(q.result);q.onerror=()=>no(q.error)})},put:async(k,v)=>{const d=await open();return new Promise((ok,no)=>{const t=d.transaction('k','readwrite');t.objectStore('k').put(v,k);t.oncomplete=()=>ok();t.onerror=()=>no(t.error);t.onabort=()=>no(t.error)})}}})();
const gtOn=()=>{try{return!!(S&&S.cfg&&S.cfg.sync&&window.MF_APK&&window.Android&&window.Android.bakRead&&window.Android.bakHas())}catch(e){return false}};
/* ---- vergelijken en samenvoegen ---- */
const gtObj=x=>!!x&&typeof x==='object'&&!Array.isArray(x);
function gtEq(a,b){if(a===b)return true;if(a==null||b==null)return a===b||a==null&&b==null&&a===b;if(typeof a!=='object'||typeof b!=='object')return false;if(Array.isArray(a)!==Array.isArray(b))return false;
 if(Array.isArray(a)){if(a.length!==b.length)return false;for(let i=0;i<a.length;i++)if(!gtEq(a[i],b[i]))return false;return true}
 for(const k in a)if(a[k]!==undefined&&!gtEq(a[k],b[k]))return false;for(const k in b)if(b[k]!==undefined&&a[k]===undefined)return false;return true}
function gtNorm(o){const r=JSON.parse(JSON.stringify(o));['demo','app','v','syn'].forEach(k=>delete r[k]);r.cfg=r.cfg||{};GT_OWN.forEach(k=>delete r.cfg[k]);return r}
const gtIds=a=>a.every(x=>gtObj(x)&&x.id!=null)&&new Set(a.map(x=>x.id)).size===a.length;
/* b = laatste gezamenlijke stand, l = hier, r = ander toestel; undefined = bestaat niet */
function gtM3(b,l,r,q){if(gtEq(l,r))return l;if(b!==undefined&&gtEq(b,l))return r;if(b!==undefined&&gtEq(b,r))return l;if(l===undefined)return r;if(r===undefined)return l;
 if(gtObj(l)&&gtObj(r)){const B=gtObj(b)?b:{},o={};new Set([...Object.keys(r),...Object.keys(l)]).forEach(k=>{const v=gtM3(B[k],l[k],r[k],{...q,p:[...q.p,k]});if(v!==undefined)o[k]=v});return o}
 if(Array.isArray(l)&&Array.isArray(r)){const B=Array.isArray(b)?b:[];
  if(gtIds(l)&&gtIds(r)&&gtIds(B)){const mb=new Map(B.map(x=>[x.id,x])),ml=new Map(l.map(x=>[x.id,x])),mr=new Map(r.map(x=>[x.id,x])),o=[];
   r.forEach(x=>{const v=gtM3(mb.get(x.id),ml.get(x.id),x,{...q,rec:x.id,p:[...q.p,x.id]});if(v!==undefined)o.push(v)});l.forEach(x=>{if(mr.has(x.id))return;const v=gtM3(mb.get(x.id),x,undefined,q);if(v!==undefined)o.push(v)});return o}
  if(!q.rec||[...l,...r,...B].every(x=>x===null||typeof x!=='object')){const K=x=>JSON.stringify(x),sb=new Set(B.map(K)),sl=new Set(l.map(K)),sr=new Set(r.map(K));return r.filter(x=>sl.has(K(x))||!sb.has(K(x))).concat(l.filter(x=>!sr.has(K(x))&&!sb.has(K(x))))}}
 const v=q.late==='l'?l:r;q.cf&&q.cf.push({p:q.p,v,o:q.late==='l'?r:l});return v}
/* wat overboekingen aan de saldo's veranderden */
function gtEff(s){const E={};(s.tx||[]).forEach(t=>{if(t.c==='tr'&&t.adj){if(t.fr)E[t.fr]=(E[t.fr]||0)-+t.a;if(t.to)E[t.to]=(E[t.to]||0)+ +t.a}});return E}
function gtMerge(b,l,r,late){const cf=[],m=gtM3(b,l,r,{late,cf,p:[]});m.cfg=m.cfg||{};
 /* dezelfde bankverrichting (zelfde referentie) op beide toestellen ingelezen: één keer houden */
 const bi=new Set((b&&b.tx||[]).map(t=>t.id)),li=new Set((l.tx||[]).map(t=>t.id)),ri=new Set((r.tx||[]).map(t=>t.id)),R=new Map(),ref=t=>{const f=bnRef(JSON.stringify(t.x||'')+' '+(t.r||''));return f?[f,(+t.a).toFixed(2),t.ac||''].join('|'):''};
 (m.tx||[]).forEach(t=>{if(ri.has(t.id)&&!li.has(t.id)&&!bi.has(t.id)&&t.c!=='tr'){const k=ref(t);if(k)R.set(k,t.id)}});
 if(R.size)m.tx=m.tx.filter(t=>!(li.has(t.id)&&!ri.has(t.id)&&!bi.has(t.id)&&t.c!=='tr'&&R.has(ref(t))));
 /* saldo: overboekingen van beide toestellen tellen allebei mee */
 const by=s=>new Map((s&&s.acc||[]).map(a=>[a.id,a])),ab=by(b),al=by(l),ar=by(r),eb=gtEff(b||{}),el=gtEff(l),er=gtEff(r),em=gtEff(m);
 (m.acc||[]).forEach(a=>{const B=ab.get(a.id),L=al.get(a.id),Q=ar.get(a.id);if(!B||!L||!Q||typeof L.s!=='number'||typeof Q.s!=='number'||typeof B.s!=='number'||L.s===B.s||Q.s===B.s||L.s===Q.s)return;const e=(o)=>o[a.id]||0,pure=(x,ex)=>Math.abs((x.s-B.s)-(e(ex)-e(eb)))<.005;
  const useR=pure(L,el)?true:pure(Q,er)?false:late!=='l';a.s=Math.round(((useR?Q.s+e(em)-e(er):L.s+e(em)-e(el)))*1e8)/1e8;for(let i=cf.length;i--;)if(cf[i].p[0]==='acc'&&cf[i].p[1]===a.id&&cf[i].p[2]==='s')cf.splice(i,1)});
 return{m,cf:cf.filter(c=>c.p.length===3&&(c.p[0]==='tx'||c.p[0]==='acc')&&GT_F[c.p[2]]).map(c=>({k:c.p[0],id:c.p[1],f:c.p[2],v:c.v,o:c.o}))}}
/* ---- toestand ---- */
const gtS={busy:0,again:0,T:0,to:0,load:0,open:0,force:0,ask:0,ackT:0,err:''};
const gtLe=(a,b)=>Object.keys(a).every(k=>(+a[k]||0)<=(+b[k]||0));
const gtMax=(a,b)=>{const o={...a};for(const k in b)o[k]=Math.max(+o[k]||0,+b[k]||0);return o};
const gtSnaps=async()=>{try{return(await gtDB.get('snaps'))||[]}catch(e){return[]}};
async function gtSnap(vv,o){const L=await gtSnaps();L.push({vv,j:JSON.stringify(o)});await gtDB.put('snaps',L.slice(-4))}
function gtEnd(err){clearTimeout(gtS.to);gtS.busy=0;const m=gtMeta();if(err){m.err=String(err).slice(0,180)}else if(err===''){delete m.err;m.ok=gtS.t0||Date.now()}gtPut(m);gtPaint();if(gtS.again){gtS.again=0;gtSoon(3000)}}
function gtSoon(ms){clearTimeout(gtS.T);gtS.T=setTimeout(gtGo,ms==null?8000:ms)}
function gtGo(){clearTimeout(gtS.T);if(!gtOn()||gtS.ask)return;if(gtS.busy){gtS.again=1;return}gtS.busy=1;gtS.t0=Date.now();gtS.to=setTimeout(()=>gtEnd('Drive antwoordt niet. Kijk of je internet hebt.'),60000);gtPaint();try{window.Android.bakRead()}catch(e){gtEnd('Lezen lukte niet')}}
/* niet onder je handen vernieuwen terwijl je iets invult */
let gtKeyT=0;document.addEventListener('input',()=>{gtKeyT=Date.now()},true);
const gtTyping=()=>{const a=document.activeElement;return!!(a&&/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)&&a.type!=='checkbox'&&Date.now()-gtKeyT<60000)||!!document.querySelector('.sheet:not([hidden]),#x32W')||(typeof impRows!=='undefined'&&impRows.length>0)};
function gtApply(m){gtS.load=1;try{const own={};GT_OWN.forEach(k=>{if(S.cfg&&S.cfg[k]!==undefined)own[k]=S.cfg[k]});const old=txMonths();const n=JSON.parse(JSON.stringify(m));Object.keys(S).forEach(k=>{if(!(k in n))delete S[k]});Object.assign(S,n);Object.assign(S.cfg,own);S.cfg.sync=true;S.demo=false;
  mark('cfg','acc','pl','sub','goal','pay','imp','cats','docs',...new Set([...old,...txMonths()].map(x=>'tx-'+x)))}finally{gtS.load=0}renderAll()}
async function gtSafe(){const L=(await gtDB.get('safe').catch(()=>null))||[];L.push({at:Date.now(),n:S.tx.length,j:JSON.stringify(S)});await gtDB.put('safe',L.slice(-3))}
async function gtWrite(m,o){const vv={...m.vv,[gtDev()]:(+m.vv[gtDev()]||0)+1},at=Date.now();await gtSnap(vv,o);m.vv=vv;m.by[gtDev()]={at,nm:gtMe()};gtPut(m);gtS.ackT=1;window.Android.bakWrite(JSON.stringify({...o,demo:false,app:'mijn-financien',v:2,syn:{vv,by:m.by,at}}))}
function gtRefuse(t){gtS.open=0;S.cfg.sync=false;mark('cfg');try{window.Android.bakDel()}catch(e){}gtEnd(t);x32Sheet('Dit bestand kan niet',`<p style="margin:0">${esc(t)}</p>`,[])}
async function gtGot(txt){if(!gtS.busy)return;const join0=gtS.open;let o=null;try{o=JSON.parse(txt)}catch(e){}
 try{const m=gtMeta(),me=gtDev(),L=gtNorm(S),SN=await gtSnaps();const good=o&&o.app==='mijn-financien'&&Array.isArray(o.tx);
  if(!good){if(join0)return gtRefuse(o?'Dit is geen bestand van deze app. Kies het bestand dat je op je gsm gemaakt hebt.':'Dit bestand is nog leeg of onleesbaar. Wacht tot je gsm "Alles is gelijk" toont en probeer opnieuw.');if(o)return gtEnd('Het gekozen bestand is niet van deze app. Kies een ander bestand.');gtS.force=0;await gtWrite(m,L);return}
  if(!o.syn||!o.syn.vv){if(join0)return gtRefuse('Dit is een gewone back-up. Zet op je andere toestel eerst "Gelijk houden" aan, wacht tot daar "Alles is gelijk" staat, en kies het bestand dan opnieuw.');if(SN.length&&!gtS.force)return gtEnd('Je andere toestel schrijft gewone back-ups in dit bestand. Zet daar ook "Gelijk houden" aan, met de nieuwste versie van de app.');gtS.force=0;await gtWrite(m,L);return}
  const rv=o.syn.vv,rat=+o.syn.at||0,R=gtNorm(o);const by={...m.by};Object.entries(o.syn.by||{}).forEach(([d,x])=>{if(!by[d]||+x.at>+by[d].at)by[d]=x});m.by=by;gtS.force=0;
  if(join0||!SN.length&&!m.vv[me]){/* eerste keer op dit toestel */const own=!S.demo&&S.tx.length>0&&!gtEq(L,R);if(own&&!gtS.how){gtJoinAsk(R);return}const how=gtS.how;gtS.how='';gtS.open=0;await gtSafe();
   if(how==='samen'){const g=gtMerge(undefined,L,R,'r');gtApply(g.m);m.vv=gtMax(m.vv,rv);await gtWrite(m,gtNorm(S))}else{gtApply(R);await gtSnap(rv,R);m.vv={...rv};gtPut(m);gtEnd('')}toast(`Gegevens van je andere toestel geladen: ${S.tx.length} verrichtingen`);return}
  const last=SN[SN.length-1],same=last&&gtEq(JSON.parse(last.j),L);
  if(gtLe(rv,m.vv)){/* niets nieuws op Drive */if(gtLe(m.vv,rv)&&same){gtPut(m);return gtEnd('')}if(gtEq(L,R)&&gtLe(m.vv,rv)){gtPut(m);return gtEnd('')}await gtWrite(m,L);return}
  let b;for(let i=SN.length;i--;)if(gtLe(SN[i].vv,rv)){b=JSON.parse(SN[i].j);break}
  const late=(+m.dirty||0)>rat?'l':'r';let g=gtMerge(b,L,R,late);const mi=new Set(g.m.tx.map(t=>t.id)),gone=b?L.tx.filter(t=>!mi.has(t.id)&&b.tx.some(x=>x.id===t.id)):[];
  if(gone.length>Math.max(20,L.tx.length*.02)&&gtS.del!=='ja'){if(gtS.del==='nee'){const G=new Set(gone.map(t=>t.id));b.tx=b.tx.filter(t=>!G.has(t.id));g=gtMerge(b,L,R,late)}else return gtDelAsk(gone.length)}
  gtS.del='';const chg=!gtEq(g.m,L);if(chg&&gtTyping()){gtEnd();gtSoon(5000);return}
  /* is hier intussen nog iets gewijzigd, dan opnieuw beginnen */if(!gtEq(gtNorm(S),L)){gtEnd();gtSoon(500);return}
  if(chg){await gtSafe();gtApply(g.m)}if(g.cf.length)m.cf=g.cf.map(c=>({...c,at:Date.now()})).concat(m.cf).slice(0,20);m.vv=gtMax(m.vv,rv);
  const N=gtNorm(S);if(gtEq(N,R)&&gtLe(m.vv,rv)){await gtSnap(m.vv,R);gtPut(m);gtEnd('')}else await gtWrite(m,N);
  if(chg){const w=Object.entries(by).filter(([d])=>d!==me).sort((a,b)=>b[1].at-a[1].at)[0];toast(g.cf.length?`Bijgewerkt. ${nkN(g.cf.length,'veld','velden')} op beide toestellen gewijzigd: zie Instellingen`:`Bijgewerkt met je ${w?String(w[1].nm).toLowerCase():'andere toestel'}`)}
 }catch(e){console.warn(e);gtEnd('Gelijk houden lukte niet: '+(e&&e.message||e))}}
function gtAsk(t,h,B){gtEnd();gtS.ask=1;x32Sheet(t,h,B.map(([id,l,c])=>[id,l,c]));const stop=f=>()=>{gtS.ask=0;x32Close();f&&f();gtPaint()};B.forEach(([id,,,f])=>{$(id).onclick=stop(f)});
 const w=$('x32W');new MutationObserver((_,ob)=>{if(!w.isConnected){ob.disconnect();if(gtS.ask){gtS.ask=0;gtSoon(5*60*1000)}}}).observe(document.body,{childList:true})}
function gtJoinAsk(R){gtAsk('Op dit toestel staan al gegevens',`<p style="margin:0 0 8px">Hier staan ${nkN(S.tx.length,'verrichting','verrichtingen')}, in het bestand ${nkN(R.tx.length,'verrichting','verrichtingen')}. Wat wil je doen?</p><p class="mut" style="margin:0;font-size:14px">Van wat hier staat, wordt eerst een reservekopie gemaakt.</p>`,[['gtJ1','Bestand overnemen','',()=>{gtS.how='over';gtS.open=1;gtGo()}],['gtJ2','Samenvoegen','ghost',()=>{gtS.how='samen';gtS.open=1;gtGo()}],['gtJ3','Annuleren','ghost',()=>{gtS.open=0;S.cfg.sync=false;mark('cfg');try{window.Android.bakDel()}catch(e){}}]])}
function gtDelAsk(n){gtAsk('Veel verrichtingen gewist',`<p style="margin:0">Op je andere toestel zijn ${n} verrichtingen gewist. Moeten ze hier ook weg?</p>`,[['gtD1','Behouden','',()=>{gtS.del='nee';gtGo()}],['gtD2','Hier ook wissen','ghost',()=>{gtS.del='ja';gtGo()}]])}
/* ---- wanneer ---- */
{const _mk=mark;mark=function(...k){const r=_mk.apply(this,k);if(!gtS.load&&gtOn()&&!gtS.own){const m=gtMeta();m.dirty=Date.now();gtPut(m);gtSoon()}return r}}
{const _br=x4BakRun;x4BakRun=function(){if(gtOn()){gtGo();return}return _br.apply(this,arguments)}}
if(window.MF_APK){const prev=window.__upd;window.__upd=(type,msg)=>{if(type==='bakr'){gtGot(msg);return}if(type==='bakre'){if(gtS.open){gtRefuse('Het bestand kon niet gelezen worden: '+msg);return}gtEnd('Drive is niet bereikbaar: '+msg);return}
  if(type==='bakset'&&(gtS.open||gtS.first||S.cfg.sync)){if(msg){S.cfg.sync=true;gtS.force=gtS.open?0:1;mark('cfg');gtGo()}else gtS.open=0;gtS.first=0;gtPaint();return}
  if(type==='bak'){gtS.own=1;try{prev&&prev(type,msg)}finally{gtS.own=0}if(gtS.ackT){gtS.ackT=0;gtEnd(msg==='1'?'':'Bewaren op Drive lukte niet: '+String(msg).slice(1))}return}prev&&prev(type,msg)};
 setTimeout(gtGo,1500);setInterval(()=>{if(!document.hidden)gtGo()},5*60*1000);
 /* bij het verlaten van de app meteen bewaren, bij het openen meteen kijken */
 document.addEventListener('visibilitychange',()=>{if(!gtOn())return;if(!document.hidden||(+gtMeta().dirty||0)>(+gtMeta().ok||0))gtGo()})}
/* ---- kaartje ---- */
const gtWhen=t=>new Date(t).toLocaleString('nl-BE',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
const gtVal=(c,v)=>v==null||v===''?'leeg':c.f==='c'?(cat(v)?.n||v):c.f==='a'?f2(+v):c.f==='ac'?accName(v):String(v);
const gtRec=c=>(c.k==='tx'?S.tx:S.acc).find(x=>x.id===c.id);
function gtCard(){if(!window.MF_APK)return'';let has=false;try{has=window.Android.bakHas()}catch(e){}const m=gtMeta(),me=gtDev(),on=!!(S.cfg.sync&&has),open=on&&(+m.dirty||0)>(+m.ok||0),T='📱 Gsm en tablet gelijk houden',bt='min-height:44px';
 if(!on)return x2Card(T,`<p style="margin:0 0 8px">Beide toestellen gebruiken één bestand op je Google Drive.</p><p style="margin:0 0 4px"><b>1. Op je gsm</b>, met je gegevens:</p><div class="btns" style="margin:0 0 12px"><button class="btn" id="gtNew" style="${bt}">${has?'Gelijk houden aanzetten':'Nieuw bestand maken'}</button></div><p style="margin:0 0 4px"><b>2. Daarna op je tablet:</b></p><div class="btns" style="margin:0 0 8px"><button class="btn ghost" id="gtOpen" style="${bt}">Bestand van mijn gsm kiezen</button></div><p class="mut" style="margin:0;font-size:14px">Kies in het venster <b>Drive</b>, met hetzelfde Google-account op beide toestellen.</p>${m.err?`<p class="neg" style="margin:8px 0 0">${esc(m.err)}</p>`:''}`);
 const st=gtS.busy?'Bezig met vergelijken…':m.err?`<span class="neg">⚠️ ${esc(m.err)}</span>`:open?'Nog niet alles bewaard, dit gebeurt zo meteen.':'✓ Alles is gelijk met het bestand op Drive';
 const D=Object.entries(m.by).sort((a,b)=>b[1].at-a[1].at);
 const C=m.cf.map((c,i)=>({c,i,r:gtRec(c)})).filter(x=>x.r);
 return x2Card(T,`<p style="margin:0 0 8px" role="status">${st}</p>${m.ok?x2Row('Laatst vergeleken',esc(gtWhen(m.ok))):''}${D.map(([d,x])=>x2Row(`${esc(x.nm)}${d===me?' (dit toestel)':''}: laatste wijziging`,esc(gtWhen(x.at)))).join('')}${D.length<2?'<p class="mut" style="margin:8px 0 0">Kies nu op je tablet, op dit zelfde scherm, het bestand van je gsm.</p>':''}
 ${C.length?`<p style="margin:14px 0 4px"><b>Op beide toestellen gewijzigd</b></p>${C.map(({c,i,r})=>`<div style="border-top:1px solid var(--line);padding:10px 0"><b>${esc(c.k==='tx'?titleOf(r):r.n)}</b><br><span>${GT_F[c.f]}: ${esc(gtVal(c,c.v))} <span class="mut">(andere: ${esc(gtVal(c,c.o))})</span></span><div style="display:flex;gap:12px;flex-wrap:wrap;margin-top:8px"><button class="btn ghost" data-gtok="${i}" style="${bt}">Is goed</button>${['n','nt','c'].includes(c.f)&&c.v!=='tr'&&c.o!=='tr'?`<button class="btn ghost" data-gtsw="${i}" style="${bt}">Andere nemen</button>`:''}</div></div>`).join('')}`:''}
 <div class="btns" style="margin-top:12px"><button class="btn" id="gtNow" style="${bt}">Nu vergelijken</button><button class="btn ghost" id="gtBack" style="${bt}">Reservekopie</button><button class="btn ghost" id="gtOff" style="${bt}">Uitzetten</button></div><p class="mut" style="margin:10px 0 0;font-size:14px">Bonnetjes en pdf's deel je met het kaartje hieronder. Je pincode, beurssleutels en mailwachtwoord blijven op elk toestel apart.</p>`)}
function gtPaint(){const el=$('x9S');if(el&&view==='instellingen')try{el.innerHTML=gtCard()}catch(e){console.warn(e)}}
x3W('instellingen',()=>{const el=x2Box('instellingen','x9S');if(el)el.innerHTML=gtCard()});
async function gtBackShow(){const L=((await gtDB.get('safe').catch(()=>null))||[]).slice().reverse();x32Sheet('Reservekopie terugzetten',L.length?`<p style="margin:0 0 8px">Zo stonden je gegevens op dit toestel vóór het samenvoegen.</p>${L.map((x,i)=>`<div class="hb" style="grid-template-columns:minmax(0,1fr) auto;gap:8px"><span>${esc(gtWhen(x.at))}<br><small class="mut">${x.n} verrichtingen</small></span><button class="btn ghost" data-gtbk="${i}" style="min-height:44px">Terugzetten</button></div>`).join('')}<p class="mut" style="margin:10px 0 0;font-size:14px">Ook je andere toestel krijgt dan deze gegevens.</p>`:'<p style="margin:0">Er is nog geen reservekopie. Die wordt gemaakt vóór er gegevens van je andere toestel binnenkomen.</p>',[]);
 $('x32B').onclick=e=>{const b=e.target.closest('[data-gtbk]');if(!b)return;const cur=gtNorm(S);x32Close();const put=o=>{gtApply(gtNorm(o));mark('cfg')};put(JSON.parse(L[+b.dataset.gtbk].j));toast('Reservekopie teruggezet',()=>put(cur))}}
document.addEventListener('click',e=>{const t=e.target,A=window.Android;if(t.id==='gtNew'){if(A.bakHas()){S.cfg.sync=true;gtS.force=1;mark('cfg');gtGo();gtPaint()}else{gtS.first=1;try{A.bakPick()}catch(_){gtS.first=0}}return}
 if(t.id==='gtOpen'){gtS.open=1;try{A.bakOpen()}catch(_){gtS.open=0;toast('Installeer eerst de nieuwste versie')}return}if(t.id==='gtNow'){gtGo();return}if(t.id==='gtBack'){gtBackShow();return}
 if(t.id==='gtOff'){S.cfg.sync=false;mark('cfg');gtPaint();toast('Gelijk houden staat uit. Je gegevens blijven op beide toestellen.',()=>{S.cfg.sync=true;mark('cfg');gtGo();gtPaint()});return}
 const k=t.closest&&t.closest('[data-gtok],[data-gtsw]');if(!k)return;const m=gtMeta(),i=+(k.dataset.gtok??k.dataset.gtsw),c=m.cf[i];if(!c)return;if(k.dataset.gtsw!=null){const r=gtRec(c);if(r){if(c.o===undefined)delete r[c.f];else r[c.f]=c.o;mark(c.k==='tx'?'tx-'+r.d.slice(0,7):'acc')}}const n=gtMeta();n.cf.splice(i,1);gtPut(n);gtPaint()});
window.__mf&&Object.assign(window.__mf,{x32Sheet,gtMerge,gtNorm,gtEq,gtGo,gtMeta,gtS,gtOn});
