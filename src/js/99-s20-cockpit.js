/* ---------- Overzicht als cockpit ----------
   Bovenaan in één blok: hoe sta ik ervoor, wat kan ik uitgeven, deze maand tegenover vorige, wat komt eraan, en wat vraagt aandacht.
   Alle cijfers komen uit de bestaande motoren: kerncijfers (nettovermogen, beschikbaar), de prognosemotor en de maandcijfers.
   De oude kaarten blijven eronder staan; alleen het oude cijferblok bovenaan maakt plaats. */

/* maandcijfers tot op dezelfde dag, zodat je eerlijk vergelijkt met vorige maand */
function ckStats(m,upto){const tx=mtx(m).filter(t=>!upto||t.d<=upto),by={};let inc=0;
 tx.forEach(t=>parts(t).forEach(x=>{if(x.c==='inc'||x.c==='div')inc+=x.a;else by[x.c]=(by[x.c]||0)-x.a}));
 let exp=0;const top={};for(const k in by){if(catG(k)==='spaar'||k==='tr'||k==='set')continue;exp+=by[k];const c=cat(k),p=c&&c.p&&cat(c.p)?c.p:k;top[p]=(top[p]||0)+by[k]}return{inc,exp,top}}
function ckMonth(){const m=curPer(),pm=addM(m,-1),[s,e]=per(m);const td=today();const el=Math.max(0,xDays(s,td)),len=Math.max(1,xDays(s,e));
 const cur=ckStats(m),prev=ckStats(pm,xAddD(per(pm)[0],el));const pl=typeof plan==="function"?plan():null;const bud=pl?pl.vast+pl.var:0;
 const ch=[...new Set([...Object.keys(cur.top),...Object.keys(prev.top)])].map(k=>({k,d:(cur.top[k]||0)-(prev.top[k]||0),c:cur.top[k]||0})).filter(x=>Math.abs(x.d)>=20).sort((a,b)=>Math.abs(b.d)-Math.abs(a.d)).slice(0,3);
 return{m,cur,prev,bud,pace:Math.min(1,el/len),ch,dl:Math.max(1,xDays(td,e))}}
function ckCol(spent,bud,pace){if(!bud)return'var(--sky)';const r=spent/bud;return r>1?'var(--pink)':r>pace+0.1?'var(--warn,#f0b429)':'var(--green,#3ecf8e)'}
const ckDelta=(a,b,inv)=>{const d=a-b;if(Math.abs(d)<1)return'<small class="mut">gelijk aan vorige maand</small>';const good=inv?d<0:d>0;return`<small style="color:${good?'var(--green,#3ecf8e)':'var(--pink)'}">${d>0?'+':'−'}${f(Math.abs(d))} t.o.v. vorige maand</small>`};

function ckSignals(F,M){const out=[];const dup=kcDup().length;
 if(F.low.caut.b<0)out.push(['neg',`In het voorzichtige scenario kom je rond ${dLbl(F.low.caut.d)} in het rood.`,'cashflow|Prognose']);
 if(M.bud&&M.cur.exp>M.bud)out.push(['neg',`Je zit ${f(M.cur.exp-M.bud)} boven je maandbudget.`,'#budget']);
 else if(M.bud&&M.cur.exp>M.bud*(M.pace+0.1))out.push(['warn',`Je geeft sneller uit dan gepland: ${Math.round(M.cur.exp/M.bud*100)}% van je budget na ${Math.round(M.pace*100)}% van de maand.`,'#budget']);
 if(dup)out.push(['warn',`${dup} mogelijk dubbel geteld in je nettovermogen.`,'kc']);
 (S.cfg.inbox||[]).filter(x=>!x.r).sort((a,b)=>(typeof sgPri==='function'?sgPri(a)-sgPri(b):0)).slice(0,3).forEach(x=>out.push(['',`${x.t}${x.b?' — '+x.b:''}`,'bel']));
 return out.slice(0,3)}

function ckCard(){if(!S.acc.length&&!S.tx.length)return'';const F=fcRun(30),M=ckMonth();const net=netW();const now=sum(kcNowAcc(),a=>xBal(a));
 const last=[...S.hist].sort((a,b)=>a.m<b.m?-1:1).filter(x=>x.m<ym(new Date())).pop();const dNet=last?net-last.net:null;
 const safe=typeof xSafe==='function'?xSafe():null;const avg=x9Avg(6),buf=kcBufVal();const nf=avg>0?buf/avg:0;const dup=kcDup().length;
 const tile=(lbl,val,sub,attr)=>`<div ${attr||''} style="background:var(--bg2);border:1px solid var(--line);border-radius:12px;padding:10px 12px;min-width:0${attr?';cursor:pointer':''}"><span class="mut" style="font-size:13px;display:block">${lbl}</span><b style="display:block;font-size:22px;font-weight:500;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-variant-numeric:tabular-nums">${val}</b><small style="font-size:12px">${sub}</small></div>`;
 const up=F.ev.filter(e=>e.d<=xAddD(today(),14)&&(e.lab==='gekend'||e.k==='inkomen')).slice(0,6);const sig=ckSignals(F,M);
 const sp=M.cur.exp,bud=M.bud,col=ckCol(sp,bud,M.pace),w=bud?Math.min(100,sp/bud*100):0;
 return`<div class="card" id="ckp" style="margin-top:12px">
 <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px">
  ${tile('Nettovermogen',f(net),dup?`<span style="color:var(--warn,#f0b429)">⚠️ ${dup} mogelijk dubbel</span>`:dNet==null?'<span class="mut">hoe berekend?</span>':`<span style="color:${dNet>=0?'var(--green,#3ecf8e)':'var(--pink)'}">${dNet>=0?'+':'−'}${f(Math.abs(dNet))}</span> <span class="mut">sinds ${mLbl(last.m,{month:'short'})}</span>`,'data-kcopen="1" role="button" tabindex="0"')}
  ${tile('Direct beschikbaar',f(now),'<span class="mut">zicht en contant</span>','data-kcliq="1" role="button" tabindex="0"')}
  ${tile('Veilig te besteden',safe?f(Math.max(0,safe.safe)):'–',safe?`<span class="mut">${f(Math.max(0,safe.perDay))} per dag tot ${dLbl(safe.end)}</span>`:'<span class="mut">stel je loondag in</span>','data-cy="veilig" role="button" tabindex="0"')}
  ${tile('Noodbuffer',nf?String(Math.floor(nf*10)/10).replace('.',',')+' mnd':'–',`<span class="mut">${rlNoodT()||f(buf)+' zicht en spaar'}</span>`,'data-kcliq="1" role="button" tabindex="0"')}
 </div>
 <h4 style="margin:14px 0 4px;display:flex;justify-content:space-between"><span>Deze maand</span><a href="#budget" style="font-size:13px;font-weight:400">Budget</a></h4>
 <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:4px 12px"><div data-dl="month|inc|${M.m}" role="button" tabindex="0" style="cursor:pointer"><span class="mut" style="font-size:13px">Inkomsten ›</span><br><b class="num">${f(M.cur.inc)}</b><br>${ckDelta(M.cur.inc,M.prev.inc)}${rlEvT([monthStats(M.m)],1)}</div><div data-dl="month|exp|${M.m}" role="button" tabindex="0" style="cursor:pointer"><span class="mut" style="font-size:13px">Uitgaven ›</span><br><b class="num">${f(sp)}</b><br>${ckDelta(sp,M.prev.exp,1)}${rlAflT([monthStats(M.m)],1)}</div></div>
 ${bud?`<div style="margin:8px 0 2px;font-size:13px;display:flex;justify-content:space-between"><span>${f(sp)} van ${f(bud)} budget</span><span class="mut">${Math.round(M.pace*100)}% van de maand voorbij</span></div><div style="position:relative;height:10px;border-radius:5px;background:var(--bg3,rgba(255,255,255,.08))"><div style="height:10px;border-radius:5px;width:${w}%;background:${col}"></div><div style="position:absolute;top:-3px;left:${M.pace*100}%;width:2px;height:16px;background:var(--mut)" title="waar je nu zou moeten zitten"></div></div>`:''}
 ${M.ch.length?`<p style="margin:8px 0 0;font-size:13px"><span class="mut">Grootste verschillen:</span> ${M.ch.map(x=>`<span data-dl="catmtd|${esc(x.k)}|${M.m}|${today()}" role="button" tabindex="0" style="cursor:pointer;text-decoration:underline dotted">${esc(catName(x.k))}</span> <span style="color:${x.d>0?'var(--pink)':'var(--green,#3ecf8e)'}">${x.d>0?'+':'−'}${f(Math.abs(x.d))}</span>`).join(' · ')}</p>`:''}
 <h4 style="margin:14px 0 4px;display:flex;justify-content:space-between"><span>Komende 14 dagen</span><a href="#cashflow" data-go="cashflow|Prognose" style="font-size:13px;font-weight:400">Vooruitblik</a></h4>
 ${up.length?up.map(e=>`<div ${e.k==='inkomen'?`data-dl="stream|${esc(e.n)}"`:e.k==='vast'?`data-go="abonnementen|${esc(e.n)}"`:e.k==='lening'||e.k==='plan'?`data-go="schulden|${esc(e.n)}"`:e.k==='factuur'?'data-go="planner|Facturen"':e.k==='spaar'?'data-go="doelen|"':''} role="button" tabindex="0" style="cursor:pointer;display:flex;justify-content:space-between;gap:8px;font-size:14px;padding:3px 0"><span style="min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(dLbl(e.d))} · ${esc(e.n)}${e.lab==='aanname'?' <small class="mut">verwacht</small>':''}</span><b class="num" style="flex:none;white-space:nowrap;font-weight:500;${e.a>0?'color:var(--green,#3ecf8e)':''}">${f2(e.a)}</b></div>`).join(''):'<p class="mut" style="margin:0;font-size:14px">Niets gepland.</p>'}
 <p style="margin:6px 0 0;font-size:13px">Over 30 dagen naar verwachting <b>${f(F.P[30][2])}</b> op je zichtrekeningen${F.low.norm.b<F.bal?` · laagste punt ${f(F.low.norm.b)} rond ${esc(dLbl(F.low.norm.d))}`:''}.</p>
 ${sig.length?`<h4 style="margin:14px 0 4px">Aandacht</h4>`+sig.map(([c,t,go])=>`<div data-ckgo="${go}" role="button" tabindex="0" style="cursor:pointer;padding:6px 8px;margin:4px 0;border-radius:8px;border-left:3px solid ${c==='neg'?'var(--pink)':c==='warn'?'var(--warn,#f0b429)':'var(--sky)'};background:var(--bg2);font-size:14px">${esc(t)}</div>`).join(''):'<p class="mut" style="margin:12px 0 0;font-size:13px">✅ Niets dat nu aandacht vraagt.</p>'}
 </div>`}
document.addEventListener('click',e=>{const g=e.target.closest&&e.target.closest('[data-ckgo]');if(!g)return;const v=g.dataset.ckgo;if(v==='kc')kcSheet();else if(v==='bel'){try{x6Inbox()}catch(err){}}else if(v.includes('|')){const [a,b]=v.split('|');nvgGoTo(a,b)}else nvgGoTo(v.replace('#',''),null)});
x3W('overzicht',()=>{const sec=$('v-overzicht');if(!sec)return;let el=$('ckW');if(!el){el=document.createElement('div');el.id='ckW';const k=$('oKpi');k.parentNode.insertBefore(el,k)}try{el.innerHTML=ckCard();$('oKpi').style.display=el.innerHTML?'none':''}catch(err){console.warn('cockpit',err);el.innerHTML='';$('oKpi').style.display=''}});
window.__mf&&Object.assign(window.__mf,{ckMonth,ckStats,ckCard,ckSignals,curPerT:()=>curPer(),monthStatsT:m=>monthStats(m),fT:v=>f(v)});
