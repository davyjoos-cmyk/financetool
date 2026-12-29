/* ---------- overdrachten tussen eigen rekeningen en naar exchanges: ook eenzijdig, ruimer koppelen, nakijken, rekeningen samenvoegen ---------- */
const X42EX=new RegExp('('+EXCH.map(e=>e.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('|')+'|revolut digital assets|bitvavo|payward|coinbase|kraken|binance|bybit|okx|crypto\\.com|foris dax|bitstamp|kucoin|bitpanda|coinmerce|finst|bitonic|bux crypto)','i');
const y42Nrs=a=>[a.nr,...(a.nrs||[])].filter(Boolean).map(x=>ibanN(x));
const y42Cp=t=>ibanN(t.cp||t.x?.['IBAN tegenpartij']||'');
function y42OwnMap(){const M=new Map();S.acc.forEach(a=>y42Nrs(a).forEach(i=>{if(i)M.set(i,a)}));return M}
/* naar wie gaat het geld: een eigen rekening (via IBAN) of een exchange (via naam) */
function y42Target(t,M){M=M||y42OwnMap();const ib=y42Cp(t);const a=ib&&M.get(ib);if(a&&a.id!==t.ac)return{a,why:'eigen rekening '+(a.n||'')};
 const txt=x2Txt(t);const m=txt.match(X42EX);if(m){const nm=m[1];const ex=S.acc.find(x=>x.id!==t.ac&&new RegExp(nm.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),'i').test([x.inst,x.n,...(x.alt||[])].join(' ')));return{a:ex||null,ex:nm,why:'exchange '+nm}}
 const own=S.acc.find(x=>x.id!==t.ac&&x.n&&x.n.length>=5&&!/^(zicht|spaar)rekening$/i.test(x.n)&&normN(txt).includes(normN(x.n)));if(own&&P_OWN.test(txt))return{a:own,why:'eigen rekening '+own.n};return null}
const y42Auto=t=>!t.c||t.c==='ov'||(t.c==='inc'&&+t.a>0);
function y42Apply(t,tg){t.pc=t.pc??(t.c||'');t.c='tr';t.tr1=1;const o=tg.a?tg.a.id:'';if(+t.a<0){t.fr=t.ac;t.to=o}else{t.fr=o;t.to=t.ac}if(tg.ex&&!tg.a)t.x={...(t.x||{}),[+t.a<0?'Naar':'Van']:tg.ex};mark('tx-'+t.d.slice(0,7))}
/* 1. eenzijdige overdrachten: de andere kant staat niet in de app */
function y42One(){const K=S.cfg.trKeep||{},M=y42OwnMap();let n=0;S.tx.forEach(t=>{if(t.c==='tr'||t.pr||t.sp&&t.sp.length||K[t.id]||t.c==='set'||!y42Auto(t)||!t.ac)return;const tg=y42Target(t,M);if(!tg)return;y42Apply(t,tg);n++});return n}
/* 3. ruimer koppelen: kleine verschillen (kosten, koers) en tot 7 dagen */
{const _tc=trCands;trCands=function(){const out=_tc.apply(this,arguments);try{const N=S.cfg.trNo||{},pool=S.acc.filter(a=>!HOLD_T.includes(a.t)),A=id=>pool.find(a=>a.id===id),M=y42OwnMap();const have=new Set(out.map(c=>c.t.id+'|'+c.u.id));
 const ids=new Set(S.tx.map(x=>x.id)),pids=new Set(pool.map(a=>a.id));const L=S.tx.filter(t=>t.ac&&pids.has(t.ac)&&!(t.sp&&t.sp.length)&&t.c!=='set'&&+t.a&&!(t.pr&&ids.has(t.pr)));
 /* snel: stortingen per dag ordenen, zodat elke uitgave alleen met stortingen binnen 7 dagen vergeleken wordt */
 const DN=t=>t._dn??(t._dn=Math.round(pd(t.d).getTime()/864e5));const B=new Map();L.forEach(u=>{if(+u.a>0){const k=DN(u);(B.get(k)||B.set(k,[]).get(k)).push(u)}});
 const near=t=>{const k=DN(t),r=[];for(let d=-7;d<=7;d++){const b=B.get(k+d);if(b)r.push(...b)}return r};
 L.forEach(t=>{if(!(+t.a<0))return;const ta=Math.abs(+t.a),tf=ta.toFixed(2),tk=DN(t);near(t).forEach(u=>{if(u.ac===t.ac||N[t.id+'|'+u.id]||have.has(t.id+'|'+u.id))return;const ua=+u.a;const diff=ta-ua;const dd=Math.abs(DN(u)-tk);
  if(!(Math.abs(diff)<0.005||diff<-0.005||diff>Math.max(0.5,ta*0.02))){
   const tg=y42Target(t,M),tu=y42Target(u,M);let sc=-1;const nm=(x,a)=>a&&a.n&&a.n.length>=4&&normN(x2Txt(x)).includes(normN(a.n));if(nm(t,A(u.ac))||nm(u,A(t.ac)))sc+=2;if(tg&&tg.a&&tg.a.id===u.ac||tu&&tu.a&&tu.a.id===t.ac)sc+=3;if(TRW.test(t.n)||TRW.test(u.n)||P_OWN.test(t.n)||P_OWN.test(u.n))sc+=1;if(t.c==='tr'||u.c==='tr')sc+=2;if(dd<=1)sc+=1;
   out.push({t,u,sc,dd,ap:!own(A(t.ac))||!own(A(u.ac)),fz:1});return}
  /* exacte bedragen die 4 tot 7 dagen later aankomen */
  if(Math.abs(ua).toFixed(2)!==tf||dd<=3)return;const tg=y42Target(t,M);let sc=0;if(tg&&tg.a&&tg.a.id===u.ac)sc+=3;if(TRW.test(t.n)||TRW.test(u.n))sc+=1;out.push({t,u,sc,dd,ap:!own(A(t.ac))||!own(A(u.ac)),fz:1})})});
 L.forEach(t=>{delete t._dn})}catch(e){console.warn(e)}return out}}
/* opgesplitste bedragen: één betaling die als twee stortingen aankomt (of omgekeerd) */
function y42Splits(){const pool=S.acc.filter(a=>!HOLD_T.includes(a.t)).map(a=>a.id),N=S.cfg.trNo||{};const L=S.tx.filter(t=>t.c!=='tr'&&!t.pr&&pool.includes(t.ac)&&+t.a);const out=[];
 L.filter(t=>+t.a<0&&Math.abs(+t.a)>=20).forEach(t=>{const ta=Math.abs(+t.a);const C=L.filter(u=>+u.a>0&&u.ac!==t.ac&&Math.abs(xDays(t.d,u.d))<=3&&+u.a<ta&&trDay(t,u)&&tpPair(t,u));for(let i=0;i<C.length&&out.length<30;i++)for(let j=i+1;j<C.length;j++){if(C[i].ac!==C[j].ac)continue;if(Math.abs(+C[i].a+ +C[j].a-ta)<0.011&&!N[t.id+'|'+C[i].id]){out.push({t,us:[C[i],C[j]]});return}}});return out}
/* 2. rekeningen leren: tegenrekeningen die vaak terugkomen en op een exchange of eigen rekening lijken */
function y42Learn(){const M=y42OwnMap(),no=S.cfg.notOwn||{},G={};S.tx.forEach(t=>{const ib=y42Cp(t);if(!ib||!ibanOk(ib)||M.has(ib)||no[ib])return;const txt=x2Txt(t);const ex=(txt.match(X42EX)||[])[1];const tw=TRW.test(txt)||P_OWN.test(txt);if(!ex&&!tw)return;const g=G[ib]=G[ib]||{ib,n:0,ex:'',nm:{},out:0,inn:0};g.n++;if(ex)g.ex=ex;const tp=String(t.x?.['Tegenpartij']||'').trim();if(tp)g.nm[tp]=(g.nm[tp]||0)+1;+t.a<0?g.out++:g.inn++});
 return Object.values(G).filter(g=>g.n>=2&&(g.ex||(g.out&&g.inn))).map(g=>({...g,name:g.ex||Object.entries(g.nm).sort((a,b)=>b[1]-a[1])[0]?.[0]||'Eigen rekening'})).sort((a,b)=>b.n-a.n).slice(0,15)}
/* 4 + 5. alles nakijken */
function y42Doubt(){const K=S.cfg.trKeep||{},M=y42OwnMap(),out=[];
 y42Learn().forEach(g=>out.push({k:'acc',g}));
 try{linkTr()}catch(e){}(trSug||[]).filter(c=>c.sc>=1&&c.t.c!=='tr'&&c.u.c!=='tr').slice(0,40).forEach(c=>out.push({k:'pair',c}));
 y42Splits().forEach(s=>out.push({k:'split',s}));
 S.tx.forEach(t=>{if(t.c==='tr'||t.pr||K[t.id]||t.c==='set'||y42Auto(t)||!t.ac)return;const tg=y42Target(t,M);if(tg)out.push({k:'one',t,tg})});return out}
let y42S=null;
function y42Open(){const auto=y42One();if(auto)try{renderAll()}catch(e){}const L=y42Doubt();if(!L.length){toast(auto?`${auto} overdrachten herkend; geen twijfelgevallen meer ✓`:'Geen twijfelgevallen ✓');return}y42S={L,i:0,ok:0,no:0,auto};y42Show()}
function y42Close(){$('y42W')?.remove();const s=y42S;y42S=null;try{renderAll()}catch(e){}if(s)toast(`${s.auto?s.auto+' vanzelf herkend, ':''}${s.ok} als overdracht bewaard, ${s.no} gelaten`)}
const y42Line=t=>{const a=S.acc.find(x=>x.id===t.ac);return`<div style="margin:2px 0"><b>${esc(f2(+t.a))}</b> <small class="mut">${esc(dLbl(t.d))} · ${esc(a?a.n:'?')}</small><br><span style="font-size:14px">${esc(titleOf(t))}</span>${t.x&&t.x['Mededeling']?`<br><small class="mut">${esc(String(t.x['Mededeling']).slice(0,80))}</small>`:''}</div>`};
function y42Show(){const s=y42S;if(!s)return;if(s.i>=s.L.length){y42Close();return}const it=s.L[s.i];let w=$('y42W');if(!w){w=document.createElement('div');w.id='y42W';w.setAttribute('role','dialog');w.setAttribute('aria-modal','true');w.style.cssText='position:fixed;inset:0;z-index:9999;background:rgba(0,0,0,.45);display:flex;align-items:flex-end;justify-content:center';document.body.appendChild(w)}
 let body='',b1='Overdracht',b2='Geen overdracht';
 if(it.k==='acc'){body=`<p style="margin:0 0 6px">Deze rekening komt ${it.g.n}× terug en lijkt van jou${it.g.ex?` (${esc(it.g.ex)})`:''}:</p><p style="margin:0"><b>${esc(ibanFmt(it.g.ib))}</b><br><small class="mut">${esc(it.g.name)} · ${it.g.out}× naartoe, ${it.g.inn}× vandaan</small></p>`;b1='Nieuwe rekening';b2='Niet van mij'}
 else if(it.k==='pair'){body=`<p style="margin:0 0 6px">Is dit geld van de ene naar de andere eigen rekening?</p>${y42Line(it.c.t)}<div style="text-align:center">⬇</div>${y42Line(it.c.u)}${Math.abs(Math.abs(+it.c.t.a)-(+it.c.u.a))>0.005?`<small class="mut">Verschil ${esc(f2(Math.abs(+it.c.t.a)-(+it.c.u.a)))} (kosten of koers)</small>`:''}`}
 else if(it.k==='split'){body=`<p style="margin:0 0 6px">Eén betaling die in twee delen aankwam?</p>${y42Line(it.s.t)}<div style="text-align:center">⬇</div>${it.s.us.map(y42Line).join('')}`}
 else{body=`<p style="margin:0 0 6px">Lijkt een overdracht naar ${esc(it.tg.why)}, maar staat als ${esc(it.t.c==='inc'?'inkomen':(S.cats.find(c=>c.id===it.t.c)||{}).n||it.t.c)}:</p>${y42Line(it.t)}`}
 w.innerHTML=`<div class="card" style="width:100%;max-width:560px;max-height:90vh;overflow:auto;border-radius:18px 18px 0 0;margin:0"><div style="display:flex;justify-content:space-between"><b>Overdrachten nakijken</b><span class="mut" style="font-size:13px">${s.i+1} van ${s.L.length}</span></div>${x9Bar(s.i,s.L.length)}<div style="margin-top:8px">${body}</div>
  <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:12px"><button class="btn ${it.k==='acc'?'ghost':''}" id="y42Y">${b1}</button>${it.k==='acc'?'<button class="btn" id="y42L">Bestaande rekening</button>':''}<button class="btn ghost" id="y42N">${b2}</button><button class="btn ghost" id="y42S">Overslaan</button><button class="lnk" id="y42Q">Stoppen</button></div></div>`;
 $('y42Y').onclick=()=>{y42Do(it,true);s.ok++;s.i++;y42Next()};$('y42N').onclick=()=>{y42Do(it,false);s.no++;s.i++;y42Next()};$('y42S').onclick=()=>{s.i++;y42Next()};$('y42Q').onclick=y42Close;const l=$('y42L');if(l)l.onclick=()=>naSheet(it.g.ib,it.g.name,()=>{s.ok++;s.i++;y42Next()})}
function y42Next(){const s=y42S;if(!s)return;/* items die door een vorige keuze al opgelost zijn, overslaan */while(s.i<s.L.length){const it=s.L[s.i];if(it.k==='pair'&&(it.c.t.pr||it.c.u.pr))s.i++;else if(it.k==='one'&&it.t.c==='tr')s.i++;else break}y42Show()}
function y42Do(it,yes){if(it.k==='acc'){if(yes){const a={id:uid(),n:it.g.ex||it.g.name,t:it.g.ex?'Crypto':'Zichtrekening',inst:it.g.ex||'',nr:ibanFmt(it.g.ib),s:0};if(a.t==='Crypto')a.h=[];S.acc.push(a);mark('acc');const n=y42One();if(n)toast(`Rekening bewaard: ${n} verrichtingen nu als overdracht`)}else{S.cfg.notOwn=S.cfg.notOwn||{};S.cfg.notOwn[it.g.ib]=1;mark('cfg')}return}
 if(it.k==='pair'){if(yes)doLink(it.c.t,it.c.u);else{S.cfg.trNo=S.cfg.trNo||{};S.cfg.trNo[it.c.t.id+'|'+it.c.u.id]=1;mark('cfg')}return}
 if(it.k==='split'){if(yes){[it.s.t,...it.s.us].forEach(x=>{x.pc=x.pc??(x.c||'');x.c='tr';x.fr=it.s.t.ac;x.to=it.s.us[0].ac;mark('tx-'+x.d.slice(0,7))});it.s.t.prs=it.s.us.map(u=>u.id)}else{S.cfg.trNo=S.cfg.trNo||{};it.s.us.forEach(u=>S.cfg.trNo[it.s.t.id+'|'+u.id]=1);mark('cfg')}return}
 if(yes)y42Apply(it.t,it.tg);else{S.cfg.trKeep=S.cfg.trKeep||{};S.cfg.trKeep[it.t.id]=1;mark('cfg')}}
/* elke keer na een import of wijziging: eenzijdige overdrachten vanzelf */
{const _ra=renderAll;renderAll=function(){let n=0;try{n=y42One()}catch(e){console.warn(e)}return _ra.apply(this,arguments)}}
/* rekeningen samenvoegen: één rekening met twee nummers (bv. Revolut met een Belgisch en een Litouws IBAN) */
function y42Merge(keepId,goneId){const A=S.acc.find(a=>a.id===keepId),B=S.acc.find(a=>a.id===goneId);if(!A||!B||A===B)return null;
 const nrs=new Set([...(A.nrs||[]),...y42Nrs(B)].map(x=>ibanFmt(x)));if(A.nr)nrs.delete(ibanFmt(A.nr));if(!A.nr&&nrs.size){A.nr=[...nrs][0];nrs.delete(A.nr)}A.nrs=[...nrs];
 const TA=S.tx.filter(t=>t.ac===A.id),key=t=>t.d+'|'+(+t.a).toFixed(2)+'|'+normN(titleOf(t)).slice(0,16);const KA=new Map();TA.forEach(t=>{const k=key(t);KA.set(k,(KA.get(k)||0)+1)});let moved=0,dup=0;const ms=new Set();
 S.tx.slice().forEach(t=>{if(t.ac!==B.id)return;const k=key(t);if(KA.get(k)){KA.set(k,KA.get(k)-1);S.tx.splice(S.tx.indexOf(t),1);dup++;ms.add('tx-'+t.d.slice(0,7));return}t.ac=A.id;moved++;ms.add('tx-'+t.d.slice(0,7))});
 S.tx.forEach(t=>{if(t.fr===B.id)t.fr=A.id;if(t.to===B.id)t.to=A.id;/* koppelingen tussen de twee nummers zijn geen overdracht meer */if(t.pr&&t.c==='tr'&&t.fr===A.id&&t.to===A.id){const u=S.tx.find(x=>x.id===t.pr);[t,u].filter(Boolean).forEach(x=>{delete x.pr;delete x.al;if(x.pc!=null){x.c=x.pc;delete x.pc}delete x.fr;delete x.to})}});
 (S.imp||[]).forEach(i=>{if(i.ac===B.id)i.ac=A.id});(S.sub||[]).forEach(x=>{if(x.ac===B.id)x.ac=A.id});(S.pl||[]).forEach(x=>{if(x.ac===B.id)x.ac=A.id});Object.keys(S.cfg).forEach(k=>{if(S.cfg[k]===B.id)S.cfg[k]=A.id});
 if(A.inst==null&&B.inst)A.inst=B.inst;S.acc.splice(S.acc.indexOf(B),1);mark('acc','cfg','imp','sub','pl',...ms);return{moved,dup}}
function y42MergeSug(){const pool=S.acc.filter(a=>!HOLD_T.includes(a.t)&&a.nr);const out=[];pool.forEach((a,i)=>pool.slice(i+1).forEach(b=>{const ia=normN((a.inst||'')+' '+a.n).split(' ')[0],ib=normN((b.inst||'')+' '+b.n).split(' ')[0];const ca=ibanN(a.nr).slice(0,2),cb=ibanN(b.nr).slice(0,2);if(ia&&ia===ib&&ca!==cb&&a.t===b.t)out.push([a,b])}));return out}
function y42Card(){const pool=S.acc.filter(a=>!HOLD_T.includes(a.t));const sug=y42MergeSug();/* houden mag ook een exchange zijn; laten verdwijnen alleen een rekening zonder posities */const opt=(sel,all)=>(all?S.acc:S.acc.filter(a=>!HOLD_T.includes(a.t)||!(a.h||[]).length&&!(a.tr||[]).length)).map(a=>`<option value="${a.id}"${a.id===sel?' selected':''}>${esc(a.n)}${a.nr?' · '+esc(ibanFmt(a.nr)):''}</option>`).join('');
 return x2Card('🔗 Rekeningen samenvoegen',`<p class="mut" style="margin:0 0 6px;font-size:13px">Is één rekening twee keer aangemaakt, bijvoorbeeld een Revolut-rekening met een Belgisch én een Litouws nummer? Voeg ze samen: alle verrichtingen komen op één rekening, dubbels verdwijnen en beide nummers worden herkend bij het importeren.</p>${sug.length?`<p style="margin:0 0 6px;font-size:14px">Lijkt samen te horen: <b>${esc(sug[0][0].n)}</b> en <b>${esc(sug[0][1].n)}</b></p>`:''}
  <label>Houden<select id="y42Ka">${opt(sug[0]?sug[0][0].id:'',1)}</select></label><label>Samenvoegen in de rekening hierboven<select id="y42Kb">${opt(sug[0]?sug[0][1].id:(pool[1]||{}).id)}</select></label><button class="btn ghost" id="y42Mg">Samenvoegen</button>`)}
function y42TrBtn(){return x2Card('⇄ Overdrachten nakijken',`<p class="mut" style="margin:0 0 6px;font-size:13px">Betalingen naar je eigen rekeningen en exchanges worden vanzelf als overdracht herkend, ook als de andere kant niet in de app staat. Twijfelgevallen kijk je hier in één keer na.</p><button class="btn" id="y42Go">Overdrachten nakijken</button>`)}
const y42Wire=()=>{const g=$('y42Go');if(g)g.onclick=y42Open;const m=$('y42Mg');if(m)m.onclick=()=>{const a=$('y42Ka').value,b=$('y42Kb').value;if(!a||!b||a===b){toast('Kies twee verschillende rekeningen');return}const A=S.acc.find(x=>x.id===a),B=S.acc.find(x=>x.id===b);if(!confirm(`“${B.n}” samenvoegen in “${A.n}”? De verrichtingen van ${B.n} komen op ${A.n}, dubbels worden verwijderd en ${B.n} verdwijnt.`))return;const r=y42Merge(a,b);renderAll();toast(`Samengevoegd: ${r.moved} verrichtingen overgezet, ${r.dup} dubbels verwijderd`)}};
x3W('vermogen',()=>{const el=x2Box('vermogen','y42V');if(el){el.innerHTML=y42TrBtn()+y42Card();y42Wire()}});
x3W('opschonen',()=>{const el=x2Box('opschonen','y42O');if(el){el.innerHTML=y42TrBtn();y42Wire()}});
Object.assign(window.__mf,{y42One,y42Target,y42Doubt,y42Learn,y42Splits,y42Merge,y42MergeSug,y42Open});
