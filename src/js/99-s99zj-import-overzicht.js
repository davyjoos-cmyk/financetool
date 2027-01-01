/* ---------- documenten importeren: eerst een overzicht, dan pas bewaren ----------
   Elk document loopt eerst als proef op een kopie van je gegevens. Zo is precies te zien wat het zou veranderen, voor elke soort en zonder iets te bewaren.
   Pas na Bevestigen gebeurt hetzelfde op je echte gegevens, met je aanpassingen. Annuleren gooit alleen de proef weg. Je blijft op je scherm. */
const CO_N={att:'Attesten',ajb:'Gegevens van je aanslagbiljet',fis:'Fiscale fiches',adocs:'Documenten',wwm:'Werkloosheidsuitkeringen',bux:'BUX-overzicht'},CO_SKIP=/^(files|ntL|ntKind|bonH|docH|docIds|xmlSeen|mseen|lacc|mq|mqD|imp.*|lbNo|bxMail|nrs?|pn|seen.*)$/;
/* ---- wat verandert er? ---- */
function coSig(){const M={};['tx','pl','lb','sub','acc','docs','goal','debt'].forEach(k=>{M[k]=new Map((S[k]||[]).map(x=>[x.id,JSON.stringify(x)]))});M.cfg={};Object.keys(S.cfg).forEach(k=>{if(!CO_SKIP.test(k))M.cfg[k]=JSON.stringify(S.cfg[k])});return M}
const coTx=t=>`${titleOf(t)}, ${dLbl(t.d)}, ${f2(t.a)}`;
function coDiff(A){const B=coSig(),D=[],add=(t,go,main)=>D.push({t,go,main});const ch=k=>(S[k]||[]).map(x=>{const a=A[k].get(x.id),b=B[k].get(x.id);return a===b?null:{x,o:a&&JSON.parse(a)}}).filter(Boolean);
 ch('pl').forEach(({x,o})=>{const n={inv:'factuur',tax:'aanslagbiljet',rfd:'terugbetaling',gvh:'getuigschrift'}[x.k]||'planning',nm=x.lev||x.n||x.soort||'';const t=x.t&&S.tx.find(t=>t.id===x.t);
  if(!o)add(`Nieuw: ${n}${nm?' van '+nm:''}${t?`, gekoppeld aan je betaling van ${dLbl(t.d)}`:x.st==='paid'?', staat op betaald':''}`,x.k==='tax'?'belasting':'planner',1);else add(`Bijgewerkt: ${n}${nm?' van '+nm:''}${o.st!==x.st&&x.st==='paid'?', nu betaald':t&&o.t!==x.t?`, gekoppeld aan je betaling van ${dLbl(t.d)}`:''}`,'planner')});
 ch('lb').forEach(({x,o})=>add(`${o?'Bijgewerkt':'Nieuw'}: loonbrief ${mLbl(x.per)}`,'loon',!o));
 ch('sub').forEach(({x,o})=>add(o?`Vaste kost ${x.n}${Math.abs(+o.a-+x.a)>.004?`: ${f2(o.a)} wordt ${f2(x.a)}`:' bijgewerkt'}`:`Nieuwe vaste kost: ${x.n}, ${f2(x.a)}`,'abonnementen'));
 ch('acc').forEach(({x,o})=>add(o?`Rekening ${x.n} bijgewerkt`:`Nieuwe rekening: ${x.n}`,'vermogen'));
 const T=ch('tx'),nw=T.filter(y=>!y.o),up=T.filter(y=>y.o);nw.slice(0,4).forEach(y=>add('Nieuwe verrichting: '+coTx(y.x),'verrichtingen',1));if(nw.length>4)add(`En nog ${nkN(nw.length-4,'nieuwe verrichting','nieuwe verrichtingen')}`,'verrichtingen');
 up.slice(0,3).forEach(y=>add('Aangevuld: '+coTx(y.x),'verrichtingen'));if(up.length>3)add(`En nog ${nkN(up.length-3,'verrichting','verrichtingen')} aangevuld`,'verrichtingen');
 ['docs','goal','debt'].forEach(k=>ch(k).forEach(({x})=>add(`${{docs:'Document',goal:'Spaardoel',debt:'Schuld'}[k]}: ${x.n||x.t||''}`,k==='docs'?'archief':'vermogen')));
 const other=Object.keys(B.cfg).filter(k=>A.cfg[k]!==B.cfg[k]);other.forEach(k=>{if(CO_N[k])add(CO_N[k]+' bijgewerkt',k==='adocs'?'archief':k==='wwm'?'loon':'belasting')});return{D,cfg:other.length}}
/* ---- velden die je in het overzicht kunt aanpassen: genomen waar de app ze bewaart, dus voor elke weg hetzelfde ---- */
function coFld(F){const it=CO.it;if(!it||it.ask)return null;if(!it.F)it.F=F;return it.ed?Object.fromEntries(F.map(x=>[x.k,x.k in it.ed?it.ed[x.k]:x.v])):null}
{const _f=invSave;invSave=function(o){if(coIn&&o&&o.a){const a0=+o.a,q=coFld([{k:'lev',l:'Leverancier',v:o.lev||''},{k:'a',l:'Bedrag',t:'num',v:o.a},{k:'d',l:'Datum',t:'date',v:o.d||''},{k:'due',l:'Vervaldag',t:'date',v:o.due||''},{k:'nr',l:'Factuurnummer',v:o.nr||''}]);if(q){Object.assign(o,q);if(!cfEq(o.a,a0)){o.items=[];delete o.tot;delete o.pnr}}}return _f.apply(this,arguments)}}
{const _f=taxSave;taxSave=function(o){if(coIn&&o&&o.a!=null){const q=coFld([{k:'aj',l:'Aanslagjaar',v:String(o.aj||'')},{k:'bet',l:'Te betalen',t:'num',v:o.a<0?-o.a:0},{k:'ter',l:'Terug te krijgen',t:'num',v:o.a>0?o.a:0},{k:'due',l:'Te betalen vóór',t:'date',v:o.due||''}]);if(q){if(/^\d{4}$/.test(q.aj)&&q.aj!==String(o.aj)){o.aj=q.aj;o.inc=String(+q.aj-1)}o.a=q.ter?Math.abs(q.ter):-Math.abs(q.bet||0)||0;o.due=q.due}}return _f.apply(this,arguments)}}
{const _f=x3Save281;x3Save281=function(o){if(coIn&&o&&o.y){const b=!!o.bel,q=coFld([{k:'y',l:'Inkomstenjaar',v:String(o.y)},{k:'v',l:'Belastbaar bedrag',t:'num',v:o.bel||o.uit||0},{k:'bv',l:'Bedrijfsvoorheffing',t:'num',v:o.bv||0}]);if(q){if(/^\d{4}$/.test(q.y))o.y=q.y;o[b?'bel':'uit']=q.v;o.bv=q.bv}}return _f.apply(this,arguments)}}
{const _f=lbSave;lbSave=function(L){if(coIn&&L&&L.length===1&&L[0]&&!L[0].fout){const o=L[0],n=lbNorm(o),q=coFld([{k:'per',l:'Maand (JJJJ-MM)',v:n.per||''},{k:'bruto',l:'Brutoloon',t:'num',v:n.bruto||0},{k:'net',l:'Netto',t:'num',v:n.net||0},{k:'fnet',l:'Uitbetaald',t:'num',v:n.fnet||0}]);
 if(q){if(!cfEq(q.bruto,n.bruto)||!cfEq(q.net,n.net)||!cfEq(q.fnet,n.fnet))o.totalen={...(o.totalen||{}),bruto:q.bruto,netto:q.net,finaal_netto:q.fnet};if(q.per!==n.per&&/^\d{4}-\d{2}$/.test(q.per)){o.periode_van=q.per+'-01';o.periode_tot=q.per+'-28'}}}return _f.apply(this,arguments)}}
{const _f=rcSave;rcSave=function(j){if(coIn&&j){const q=coFld([{k:'winkel',l:'Winkel',v:j.winkel||''},{k:'totaal',l:'Totaal',t:'num',v:cfN(j.totaal)},{k:'datum',l:'Datum',t:'date',v:cfD(j.datum)}]);if(q)j={...j,...q}}return _f.call(this,j)}}
/* ---- tijdens een proef blijft alles buiten de kopie stil; tijdens het bewaren komt er één melding op het einde ---- */
{const _f=toast;toast=function(m){if(coIn){if(CO.it&&m)CO.it.T.push(String(m));return}return _f.apply(this,arguments)}}
{const _f=mark;mark=function(){if(coRun){SC.clear();txVer++;return}return _f.apply(this,arguments)}}
{const _f=renderAll;renderAll=function(){if(!coIn)return _f.apply(this,arguments)}}
Object.keys(R).forEach(k=>{const _f=R[k];R[k]=function(){if(!coRun)return _f.apply(this,arguments)}});
{const _f=imLog;imLog=function(){if(!coRun)return _f.apply(this,arguments)}}
{const _f=ntAdd;ntAdd=async function(){if(!coRun)return _f.apply(this,arguments)}}
{const _f=flush;flush=function(){if(!coRun)return _f.apply(this,arguments)}}
['put','del'].forEach(k=>{const _f=x12DB[k];x12DB[k]=function(){return coRun?Promise.resolve(null):_f.apply(this,arguments)}});
/* komt er net dan een mail of bankmelding binnen, dan wacht die even */
{const _f=pullNotifs;pullNotifs=function(){if(coRun){setTimeout(pullNotifs,1500);return}return _f.apply(this,arguments)}}
{const _f=window.__mailB;if(_f)window.__mailB=function(j){if(coRun){setTimeout(()=>window.__mailB(j),1000);return}return _f.apply(this,arguments)}}
{const _f=importDocs;importDocs=function(){const p=_f.apply(this,arguments);if(coIn)coW.push(p);return p}}
/* hetzelfde bestand maar één keer uitlezen: elke lezer vraagt het opnieuw, en een proef doet alles twee keer */
function coHash(b){const u=b instanceof Uint8Array?b:new Uint8Array(b);let h=2166136261,g=5381;for(let i=0;i<u.length;i++){h=Math.imul(h^u[i],16777619);g=(Math.imul(g,33)+u[i])|0}return u.length+'.'+(h>>>0)+'.'+(g>>>0)}
{const C=new Map(),_f=pdfLines;pdfLines=async function(buf){const k=coHash(buf);if(!C.has(k)){C.set(k,_f.call(this,buf));if(C.size>40)C.delete(C.keys().next().value)}let L;try{L=await C.get(k)}catch(e){C.delete(k);throw e}const o=L.slice();o.cols=L.cols;return o}}
const coMem=f=>{const C=new Map();return async function(file){const k=coIn?await x26Hash(file):'';if(!k)return f.apply(this,arguments);if(!C.has(k)){C.set(k,f.apply(this,arguments));if(C.size>12)C.delete(C.keys().next().value)}try{const r=await C.get(k);return r&&typeof r==='object'?structuredClone(r):r}catch(e){C.delete(k);throw e}}};
ocrText=coMem(ocrText);ocrReceipt=coMem(ocrReceipt);
function coAi(){const o=sampleFn;if(!o||o.co)return o;const C=new Map(),key=(p,op)=>JSON.stringify(p)+((op&&[].concat(op.images||[],op.docs||[]))||[]).map(f=>f&&f.size).join(),hit=(k,fn)=>{if(!C.has(k))C.set(k,fn());return C.get(k).then(r=>r&&typeof r==='object'?structuredClone(r):r)};
 const w=(p,op)=>hit('t'+key(p,op),()=>Promise.resolve(o(p,op)));Object.assign(w,o);w.co=1;if(o.json)w.json=(p,op)=>hit('j'+key(p,op),()=>Promise.resolve(o.json(p,op)));return w}
/* ---- één document uitvoeren, tot en met alles waar het nog op wacht ---- */
async function coRunOne(it,exec){CO.it=it;it.T=[];coW=[];it.cf=0;it.later=0;it.err='';$('impMsg').textContent='';csv=null;impRows=[];mfRes=[];try{await exec(it.f);while(coW.length)await Promise.allSettled(coW.splice(0))}catch(e){console.warn(e);it.err=String(e&&e.message||e).slice(0,140)}
 it.tx=Math.max(impRows.length,sum(mfRes,r=>r.tx.length),$('rvAcc')?1:0);const m=it.T.filter(t=>!/^Claude kon niet lezen/.test(t)).pop()||String($('impMsg').textContent||'').trim();it.msg=m;$('impMsg').textContent='';
 $('rvAcc')?.remove();$('mfBox')?.remove();$('impMap').hidden=true;$('mAcc').closest('.form').hidden=false;csv=null;impRows=[];mfRes=[]}
/* ---- de proef ---- */
async function coPlan(files,exec,stop){const I=files.map(f=>({f}));const real=S,sel=lbSel,ai=sampleFn,as=assetsNs,w=CO.ai||coAi();CO.real=real;const kopie=structuredClone(real);S=kopie;assetsNs=null;sampleFn=w;coRun=1;coIn=1;SC.clear();txVer++;
 try{for(const it of I){if(stop&&stop())break;const A=coSig();await coRunOne(it,exec);const{D,cfg}=coDiff(A);it.D=D;const no=/niet herkend|kon (?:dit |de )?\S* ?niet|geen (?:verrichtingen|leesbare|bruikbare|bedrag|tekst)|daar maakt de app niets van/i.test(it.msg);
  it.dup=!D.length&&!it.later&&/stond(?:en)? er al|staat er al|al ingelezen/i.test(it.msg);it.ok=!it.err&&!it.tx&&(D.length>0||it.dup||!!it.later||(!no&&!!it.msg&&(cfg>0||!!it.cf&&!!it.F)))}}
 finally{if(S===kopie)S=real;lbSel=sel;assetsNs=as;if(sampleFn===w)sampleFn=ai;coRun=0;coIn=0;CO.it=null;SC.clear();txVer++}return I}
/* ---- echt bewaren ---- */
async function coDoe(I,exec){const ai=sampleFn,w=CO.ai||coAi();sampleFn=w;coIn=1;try{for(const it of I){const A=coSig();await coRunOne(it,exec);it.D=coDiff(A).D;it.klaar=!it.err&&!it.later}}finally{if(sampleFn===w)sampleFn=ai;coIn=0;CO.it=null}}
/* niet bewaard: ook het bestand dat bij het kiezen al klaargezet was, gaat weg. Kwam het uit je map of Doccle, dan blijft het bij Nog te verwerken staan */
async function coWeg(f){for(let i=0;i<20&&x12Pend.some(r=>r.name===f.name&&!r.id);i++)await new Promise(r=>setTimeout(r,100));const P=x12Pend.filter(r=>r.name===f.name&&r.id);P.forEach(p=>{x12DB.del('files',p.id);S.cfg.files=x12Files().filter(x=>x.id!==p.id)});x12Pend=x12Pend.filter(r=>r.name!==f.name);if(P.length)mark('cfg');if(fdBusy)await ntAdd(f,'je bewaarde dit niet bij het ophalen')}
/* ---- het overzicht ---- */
function coSheet(I,O){return new Promise(ok=>{let uit=null;const one=I.length===1,nw=I.filter(x=>!x.dup);const fld=(x,i,k)=>{const v=x.t==='num'?(x.v?cfN(x.v).toFixed(2).replace('.',','):''):x.v||'';const alt=x.alt&&String(x.alt)!==String(x.v)&&!(x.t==='num'&&cfEq(x.alt,x.v));
   return`<label style="display:grid;gap:4px;margin:0 0 12px"><span>${esc(x.l)}</span><input data-cof="${i}:${k}" ${x.t==='date'?'type="date"':x.t==='num'?'inputmode="decimal"':''} value="${esc(v)}" style="min-height:44px">${alt?`<button type="button" class="lnk" data-coalt="${i}:${k}" style="min-height:44px;text-align:left">App las: ${esc(x.t==='num'?f2(x.alt):x.t==='date'?dLbl(x.alt)+' '+String(x.alt).slice(0,4):x.alt)}. Neem dit</button>`:''}</label>`};
  const html=I.map((it,i)=>`<div style="${i?'border-top:1px solid var(--line);padding-top:12px;':''}margin-bottom:12px"><label style="display:flex;gap:10px;align-items:flex-start;min-height:44px"><input type="checkbox" data-co="${i}" ${it.dup?'disabled':'checked'} ${one?'hidden':''} style="width:22px;height:22px;min-height:22px;margin-top:2px;flex:none;accent-color:var(--sky)"><span style="min-width:0;overflow-wrap:anywhere"><b>${esc(it.msg||'Document')}</b><br><span class="mut" style="font-size:14px">${esc(it.f.name||'')}</span></span></label>
   ${it.why?`<p class="neg" style="margin:6px 0">Kijk dit na: ${esc(it.why)}</p>`:''}${it.D.length?`<ul style="margin:6px 0 8px 18px;padding:0">${it.D.slice(0,6).map(d=>`<li style="overflow-wrap:anywhere">${esc(d.t)}</li>`).join('')}</ul>`:''}
   ${it.F&&!it.dup?`<details ${one||it.why?'open':''}><summary style="padding:11px 0;cursor:pointer">Gegevens aanpassen</summary><div style="margin-top:6px">${it.F.map((x,k)=>fld(x,i,k)).join('')}</div></details>`:''}</div>`).join('')+(O.length?`<p class="mut" style="margin:0">${nkN(O.length,'ander bestand komt','andere bestanden komen')} hierna aan de beurt.</p>`:'');
  x32Sheet(one?(nw.length?'Dit document bewaren?':'Dit document stond er al'):nw.length?`${nkN(I.length,'document','documenten')} bewaren?`:'Deze documenten stonden er al',html,nw.length?[['coOk','Bevestigen',''],['coNo','Annuleren','ghost']]:[['coNo','Sluiten','']]);
  /* de knoppen blijven in beeld, ook bij een lange lijst */{const c=$('x32W').firstElementChild,b=c.querySelector(':scope>.btns'),g=getComputedStyle(c);b.style.cssText+=`;position:sticky;bottom:-${g.paddingBottom};background:${g.backgroundColor};padding:10px 0 ${g.paddingBottom};margin-bottom:-${g.paddingBottom};border-top:1px solid var(--line)`}
  const w=$('x32W'),lab=()=>{const n=w.querySelectorAll('[data-co]:checked').length,b=$('coOk');if(!b)return;b.disabled=!n;b.textContent=one?'Bevestigen':`Bevestigen (${n})`};lab();
  w.onchange=e=>{if(e.target.dataset.co!=null)lab()};w.querySelector('#x32B').onclick=e=>{const b=e.target.closest('[data-coalt]');if(!b)return;const[i,k]=b.dataset.coalt.split(':'),x=I[i].F[k];w.querySelector(`[data-cof="${b.dataset.coalt}"]`).value=x.t==='num'?cfN(x.alt).toFixed(2).replace('.',','):x.alt;b.remove()};
  if(nw.length)$('coOk').onclick=()=>{uit=I.filter((it,i)=>w.querySelector(`[data-co="${i}"]`).checked);uit.forEach(it=>{const i=I.indexOf(it);if(!it.F)return;const ed={};it.F.forEach((x,k)=>{const v=w.querySelector(`[data-cof="${i}:${k}"]`).value.trim(),n=x.t==='num'?cfN(v):x.t==='date'?cfD(v):v,o=x.t==='num'?cfN(x.v):x.v||'';if(n!==o)ed[x.k]=n});it.ed=Object.keys(ed).length?ed:null});x32Close()};
  $('coNo').onclick=()=>x32Close();const ob=new MutationObserver(()=>{if($('x32W')===w)return;ob.disconnect();ok(uit)});ob.observe(document.body,{childList:true});if(window.__coAuto)setTimeout(()=>($('coOk')||$('coNo')).click(),0)})}
/* een tik naast het overzicht sluit het niet: zo raak je niets kwijt */
document.addEventListener('click',e=>{if(e.target.id==='x32W'&&($('coNo')||$('coStop'))){e.stopPropagation();e.preventDefault()}},true);
/* ---- de hele weg: lezen, proef, overzicht, bewaren. rest krijgt wat geen document is ---- */
const coDocKan=f=>!!f.mail||cfPdf(f)||ublIs(f)||/^image\//.test(f.type||'')||/\.(jpe?g|png|webp)$/i.test(f.name||'');
function coFlow(files,exec,rest){const p=CO.q.then(()=>coFlow1([...files],exec,rest));CO.q=p.catch(()=>{});return p}
async function coFlow1(files,exec,rest){const C=[],O=[],res={ok:0,no:0,F:[]};for(const f of files){let st=!coDocKan(f);if(!st&&cfPdf(f)){try{const L=await pdfLines(await f.arrayBuffer());st=cfStmt(L)&&!bxIs(L)}catch(e){}}(st?O:C).push(f)}
 let I=[];if(C.length){if(!coVrij())await coWacht();for(let i=0;i<C.length;i++){CO.pre=files.length>1?`Bestand ${files.indexOf(C[i])+1} van ${files.length}: `:'';await cfFetch(C[i])}CO.pre='';await coWacht();CO.ai=coAi();
  try{x32Sheet(C.length>1?'Documenten lezen':'Document lezen','<p class="mut">Even geduld…</p>',[['coStop','Annuleren','ghost']]);$('coStop').onclick=()=>x32Close();I=await coPlan(C,exec,()=>!$('x32W'));
   if(!$('x32W')){res.no=C.length;res.stop=1;await coEinde(res,files,'Niets bewaard');return res}
   const D=I.filter(x=>x.ok);res.dup=D.filter(x=>x.dup).length;I.filter(x=>!x.ok).forEach(x=>(x.tx||!D.length?O:res.x=res.x||[]).push(x.f));O.sort((a,b)=>files.indexOf(a)-files.indexOf(b));
   if(D.length&&(D.some(x=>!x.dup)||!fdBusy)){const nw=D.filter(x=>!x.dup),y0=scrollY;const sel=await coSheet(D,[...O,...(res.x||[])]);
    if(!sel&&nw.length){res.stop=1;for(const x of D)await coWeg(x.f);res.no=nw.length;await coEinde(res,files,'Geannuleerd, er is niets bewaard');return res}
    if(sel&&sel.length){await coDoe(sel,exec);const g=sel.filter(x=>x.klaar);res.ok=g.length;res.F=g.map(x=>x.f);res.no=D.filter(x=>!x.dup).length-g.length;for(const x of D)if(!x.klaar&&!x.later)await coWeg(x.f);renderAll();if(Math.abs(scrollY-y0)>2)window.scrollTo(0,y0);
     const go=(sel.length===1&&sel[0].go)||(g[0]&&(g[0].D.find(d=>d.main)||g[0].D[0]||{}).go)||'',lb=go==='loon'&&g[0]?S.lb[S.lb.length-1]:null,mis=sel.length-g.length;res.msg=g.length===1&&!mis?g[0].msg:`${nkN(g.length,'document','documenten')} bewaard${mis?`, ${mis} niet gelukt`:''}`;res.go=go;res.lb=lb&&lb.id}}
   else{if($('x32W'))x32Close();if(D.length)res.msg=D.length===1?D[0].msg:`${D.length} documenten stonden er al`;for(const x of D)await coWeg2(x.f)}
   for(const f of res.x||[])if(!f.mail)await ntAdd(f,'geen document of verrichtingen herkend')}
  finally{CO.pre=''}}
 if(O.length&&rest){/* wat Claude al las, niet nog eens vragen */const ai=sampleFn,w=CO.ai;if(w)sampleFn=w;try{await rest(O)}finally{if(w&&sampleFn===w)sampleFn=ai;CO.ai=null}if(res.msg)toast(res.msg);CO.back=null}else{CO.ai=null;await coEinde(res,files,res.msg||'')}return res}
/* een dubbel uit je map of Doccle hoeft nergens te blijven staan */
async function coWeg2(f){const b=fdBusy;fdBusy=false;try{await coWeg(f)}finally{fdBusy=b}}
/* uittreksels uit je map of Doccle: ook eerst bevestigen. Annuleren laat ze bij Nog te verwerken staan */
async function coUit(files,sn){const n=mfRes.length&&impRows.length?impRows.filter(x=>x.st==='new'||x.st==='merge').length:0;if(!n){if(mfRes.length){csv=null;$('impMap').hidden=true}return 0}
 const L=mfRes.filter(r=>r.tx&&r.tx.length);await coWacht();const ja=await new Promise(ok=>{let uit=false;x32Sheet(`${nkN(L.length,'uittreksel','uittreksels')} inlezen?`,`<p style="margin:0 0 10px"><b>${nkN(n,'nieuwe verrichting','nieuwe verrichtingen')}</b> uit ${esc(sn)}</p>`+L.slice(0,30).map(r=>{const d=r.tx.map(t=>t.d).filter(Boolean).sort(),a=S.acc.find(x=>x.id===r.ac);return`<div style="border-top:1px solid var(--line);padding:8px 0;overflow-wrap:anywhere"><b>${esc(r.name||r.n||r.f&&r.f.name||'Uittreksel')}</b><br><span class="mut" style="font-size:14px">${a?esc(a.n):r.ib?'Nieuwe rekening '+esc(ibanFmt(r.ib)):'Rekening niet herkend'}${d.length?`, ${esc(dLbl(d[0]))} tot ${esc(dLbl(d[d.length-1]))}`:''}, ${nkN(r.tx.length,'verrichting','verrichtingen')}</span></div>`}).join(''),[['coOk','Bevestigen',''],['coNo','Annuleren','ghost']]);
  const w=$('x32W');$('coOk').onclick=()=>{uit=true;x32Close()};$('coNo').onclick=()=>x32Close();const ob=new MutationObserver(()=>{if($('x32W')===w)return;ob.disconnect();ok(uit)});ob.observe(document.body,{childList:true});if(window.__coAuto)setTimeout(()=>$('coOk').click(),0)});
 if(ja){$('impGo').click();return n}const N=new Set(L.map(r=>r.name||r.n||r.f&&r.f.name));csv=null;impRows=[];mfRes=[];$('mfBox')?.remove();$('impMap').hidden=true;for(const f of files)if(N.has(f.name))await ntAdd(f,'je las dit uittreksel nog niet in');return-1}
const coVrij=()=>!$('x32W');
async function coWacht(){for(let i=0;i<1200&&!coVrij();i++)await new Promise(r=>setTimeout(r,500))}
/* klaar: terug naar waar je was */
async function coEinde(res,files,msg){if($('x32W')&&$('coStop'))x32Close();csv=null;impRows=[];mfRes=[];try{$('csvFile').value='';$('impMap').hidden=true;$('impMsg').textContent=msg||'';impEnd()}catch(e){}
 /* gedeeld vanuit een andere app: terug, tenzij je intussen zelf al ergens heen ging */const B=CO.back;CO.back=null;if(B&&files.some(f=>f.name===B.f)&&location.hash==='#verrichtingen')location.hash=B.h||'#overzicht';
 if(msg){if(res.ok&&res.go)toast(msg,()=>{if(res.lb&&S.lb.some(l=>l.id===res.lb))lbSel=res.lb;location.hash=res.go},'Bekijk');else toast(msg)}}
const coM0=onMulti,coP0=onPdf;
function coMulti(f){return coM0([f])}
onMulti=function(files){return coIn?coM0(files):coFlow(files,coMulti,L=>coM0(L))};
onPdf=function(file){return coIn?coP0(file):coFlow([file],coP0,L=>coP0(L[0]))};
window.__mf&&Object.assign(window.__mf,{coSig,coDiff,coM0,coP0,routeShare,x12DBk:()=>x12DB.keys('files'),x32Close:()=>x32Close()});
