/* ---------- Signalen met uitleg ----------
   Bouwt verder op de bestaande meldingen (x2Notify → bel, soorten aan/uit, actieknoppen):
   1. elke melding krijgt 'Waarom?': wat er gebeurde, op basis van welke verrichtingen, en een knop 'Niet meer melden'
   2. een melding die je wist of afwijst, komt niet terug
   3. drie ontbrekende detectoren: verwacht inkomen ontbreekt, energiefactuur hoger dan gewoonlijk, abonnement duurder */

/* soorten: nieuwe sleutels bij de juiste groep */
try{X22NT.betalen[1]=new RegExp(X22NT.betalen[1].source.replace(')','|subup)'));X22NT.nakijken[1]=new RegExp(X22NT.nakijken[1].source.replace(')','|inc|nrg)'))}catch(e){}
const SG_PRI={betalen:0,nakijken:1,info:2};
const sgPri=x=>SG_PRI[x22NKind(x.k)]??2;

/* afgewezen of gewiste meldingen blijven weg */
{const _l=x6Log;x6Log=function(k){const no=S.cfg.sgNo||{};if(no[k])return;return _l.apply(this,arguments)}}
function sgForget(k){S.cfg.sgNo=S.cfg.sgNo||{};S.cfg.sgNo[k]=today();const ks=Object.keys(S.cfg.sgNo);if(ks.length>800)ks.slice(0,ks.length-800).forEach(x=>delete S.cfg.sgNo[x]);S.cfg.inbox=(S.cfg.inbox||[]).filter(x=>x.k!==k);mark('cfg')}
document.addEventListener('click',e=>{const ib=e.target.closest&&e.target.closest('[data-x6in]');if(!ib)return;const x=(S.cfg.inbox||[])[+ib.dataset.x6in];if(x&&x.r){S.cfg.sgNo=S.cfg.sgNo||{};S.cfg.sgNo[x.k]=today()}},true);

/* uitleg per melding */
let sgIdx=null,sgIdxN=-1;const sgTx=id=>{if(sgIdxN!==S.tx.length){sgIdx=new Map(S.tx.map(t=>[t.id,t]));sgIdxN=S.tx.length}return sgIdx.get(id)};
function sgTxIn(k){for(let L=4;L<=24&&L<k.length;L++){const t=sgTx(k.slice(-L));if(t)return t}return null}
const sgName=n=>normN(n||'').slice(0,14);
function sgSame(t,n){const k=sgName(n||titleOf(t));return S.tx.filter(x=>x!==t&&sgName(titleOf(x))===k).sort((a,b)=>a.d<b.d?1:-1)}
function sgExplain(x){const k=String(x.k||''),p=(['subup','late','soon','fast','odd','low','inc','nrg','b80','ds','yr'].find(q=>k.startsWith(q)))||'';let why='',ev=[];const t=sgTxIn(k);
 try{
  if(p==='odd'&&t){const L=S.tx.filter(x4Exp).map(u=>-+u.a).sort((a,b)=>a-b);const p90=L[Math.floor(L.length*0.9)]||0;why=`${titleOf(t)} kwam vóór de laatste 2 weken nooit voor in je verrichtingen, en ${f2(-+t.a)} is meer dan 90% van al je uitgaven (die liggen meestal onder ${f2(p90)}).`;ev=[t]}
  else if((p==='late'||p==='soon')){const i=plOf('inv').find(q=>k.endsWith(q.id));if(i){why=`Factuur van ${i.lev||'?'} voor ${f2(Math.abs(+i.a))}, vervaldag ${dLbl(i.due)}${p==='late'?', nog niet als betaald gezien.':'.'}`;const m=S.tx.find(u=>u.id===i.t);if(m)ev=[m]}}
  else if(p==='ds'){const n=k.slice(2);const L=S.tx.filter(u=>normN(titleOf(u)).includes(n.slice(0,14))).sort((a,b)=>a.d<b.d?1:-1).slice(0,6);why=`Dezelfde tegenpartij kwam ${L.length} keer terug, telkens ongeveer een maand na elkaar, maar staat nog niet bij je vaste kosten.`;ev=L}
  else if(p==='yr'){const L=S.tx.filter(u=>k.includes(normN(titleOf(u)))&&normN(titleOf(u)).length>=4).sort((a,b)=>a.d<b.d?1:-1).slice(0,4);why='Deze betaling kwam vorig jaar rond dezelfde tijd. De app verwacht ze opnieuw.';ev=L}
  else if(p==='fast'){const c=S.cats.find(c=>k.endsWith(c.id));if(c)why=`Je uitgaven aan ${c.n} sinds 1 januari stijgen sneller dan je inkomen, vergeleken met dezelfde periode vorig jaar. ${x.b||''}`}
  else if(p==='b80'){why=x.b?`${x.b}. Het budget is per maand; de app vergelijkt met hoeveel van de maand al voorbij is.`:''}
  else if(p==='low'){const R=fcRun(45);why=`Volgens de prognose (normaal scenario) zak je tot ${f2(R.low.norm.b)} rond ${dLbl(R.low.norm.d)}: je saldo nu ${f2(R.bal)}, plus verwacht inkomen, min vaste kosten en je gewone dagelijkse uitgaven (${f2(R.per.norm)} per dag).`}
  else if(p==='inc'){why=x.b||''}
  else if(p==='nrg'&&t){const L=sgSame(t).filter(u=>+u.a<0).slice(0,6);const med=FC_PCT(L.map(u=>-+u.a),0.5);why=`Je betaalde ${f2(-+t.a)} aan ${titleOf(t)}. De vorige ${L.length} keer was dat gemiddeld (mediaan) ${f2(med)}. Een eindafrekening, een hoger voorschot of een fout zijn mogelijke oorzaken.`;ev=[t,...L.slice(0,4)]}
  else if(p==='subup'&&t){why=x.b?x.b+'. Pas het bedrag bij Vaste kosten aan als dit de nieuwe prijs is.':'';ev=[t]}
  else if(t){ev=[t];const L=sgSame(t).slice(0,3);if(L.length)ev.push(...L)}
 }catch(err){console.warn(err)}
 return{why:why||x.b||'',ev}}
{const _ib=x6Inbox;x6Inbox=function(){const r=_ib.apply(this,arguments);try{const L=S.cfg.inbox||[];document.querySelectorAll('#x6Inbox [data-x6in]').forEach(b=>{const i=+b.dataset.x6in,x=L[i];if(!x)return;const row=b.closest('.hb');if(!row||row.dataset.sg)return;row.dataset.sg=1;
  const btn=document.createElement('button');btn.type='button';btn.className='lnk';btn.dataset.sgwhy=i;btn.textContent='Waarom?';btn.style.cssText='font-size:13px;grid-column:1/-1;justify-self:start;margin:-2px 0 4px';(row.nextElementSibling&&row.nextElementSibling.classList.contains('x10a')?row.nextElementSibling:row).after(btn)})}catch(e){}return r}}
document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('[data-sgwhy]');if(b){const x=(S.cfg.inbox||[])[+b.dataset.sgwhy];if(!x)return;const nx=b.nextElementSibling;if(nx&&nx.classList.contains('sgW')){nx.remove();return}const X=sgExplain(x);const d=document.createElement('div');d.className='sgW';d.style.cssText='grid-column:1/-1;margin:0 0 8px;padding:8px 10px;border-radius:8px;background:var(--bg2);font-size:14px';
  d.innerHTML=`<p style="margin:0 0 4px">${esc(X.why||'Geen extra uitleg beschikbaar.')}</p>${X.ev.length?`<small class="mut">Op basis van:</small>`+X.ev.slice(0,6).map(t=>`<div data-dtopen="${esc(t.id)}" style="cursor:pointer;display:flex;justify-content:space-between;gap:8px;padding:2px 0"><span style="min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(dLbl(t.d))} · ${esc(titleOf(t))}</span><span>${esc(f2(+t.a))}</span></div>`).join(''):''}<div class="btns" style="margin:6px 0 0"><button class="btn ghost" data-sgno="${esc(x.k)}" style="min-height:32px;padding:2px 10px">Niet meer melden</button></div>`;b.after(d);return}
 const n=e.target.closest&&e.target.closest('[data-sgno]');if(n){sgForget(n.dataset.sgno);try{x6Badge()}catch(_){}x6Inbox();toast('Deze melding komt niet meer terug')}});

/* nieuwe detectoren */
function sgIncMissing(){const td=today(),m=td.slice(0,7),d=+td.slice(8,10);const pm=addM(m,-1);fcIncStreams().forEach(s=>{if(d<=s.day+5)return;const k3=normN(s.n).split(' ').slice(0,3).join(' ');const got=mm=>S.tx.some(t=>t.c==='inc'&&+t.a>0&&t.d.slice(0,7)===mm&&normN(titleOf(t)).split(' ').slice(0,3).join(' ')===k3&&Math.abs(+t.d.slice(8,10)-s.day)<=6);
 if(got(pm)&&!got(m))x2Notify('inc'+k3.replace(/\s/g,'')+s.day+m,'Verwacht inkomen ontbreekt',`${s.n} (${f2(s.a)}) kwam ${s.mo} van de laatste 6 maanden rond de ${s.day}e, deze maand nog niet. Misschien zijn je afschriften nog niet ingelezen.`)})}
function sgEnergy(){const td=today();S.tx.filter(t=>t.d>=xAddD(td,-45)&&+t.a<0&&(t.c==='nrg'||catP(t.c)?.id==='nrg')).forEach(t=>{const L=sgSame(t).filter(u=>+u.a<0&&u.d>=xAddMo(td,-13)&&u.d<t.d);if(L.length<3)return;const med=FC_PCT(L.map(u=>-+u.a),0.5);const a=-+t.a;if(a>med*1.3&&a-med>=20)x2Notify('nrg'+t.id,'Energiefactuur hoger dan gewoonlijk',`${titleOf(t)}: ${f2(a)}, meestal ${f2(med)} (${x3Pct((a-med)/med)}).`)})}
function sgSubUp(){const td=today();S.sub.forEach(s=>{const n=normN(s.n||'');if(n.length<4||!+s.a)return;const t=S.tx.filter(x=>+x.a<0&&x.d>=xAddD(td,-45)&&normN(titleOf(x)).includes(n)).sort((a,b)=>a.d<b.d?1:-1)[0];if(!t)return;const was=Math.abs(+s.a),now=-+t.a;if(now>was*1.05&&now-was>=1)x2Notify('subup'+s.id+t.id,`${s.n} is duurder`,`${f2(now)} afgeschreven op ${dLbl(t.d)}, je abonnement staat op ${f2(was)} (${x3Pct((now-was)/was)})`)})}
let sgLast=0;{const _ra=renderAll;renderAll=function(){const r=_ra.apply(this,arguments);if(Date.now()-sgLast>600000){sgLast=Date.now();setTimeout(()=>{try{sgIncMissing();sgEnergy();sgSubUp();x6Badge()}catch(e){console.warn(e)}},2500)}return r}}
window.__mf&&Object.assign(window.__mf,{sgExplain,sgForget,sgIncMissing,sgEnergy,sgSubUp,sgPri,x6LogT:(k,t,b)=>x6Log(k,t,b)});
