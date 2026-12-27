/* ---------- Detailblad: elk totaal opent de verrichtingen of bonnetjes erachter ----------
   Eén venster voor alle plaatsen: bovenaan som en uitleg (zelfde regels als het getal waarop je tikte),
   per regel tik voor het bewerkvenster, categorie wijzigen ter plekke, en een selectie in één keer aanpassen (ongedaan te maken). */

const DL={q:{},last:null,from:0};
/* zoekopdrachten: naam → functie die { titel, lijst, uitleg } teruggeeft */
DL.q.cat=(id,m)=>{const [s,e]=per(m||curPer());const ids=new Set([id,...S.cats.filter(c=>c.p===id).map(c=>c.id)]);const L=mtx(m||curPer()).filter(t=>parts(t).some(x=>ids.has(x.c)));return{part:t=>sum(parts(t).filter(x=>ids.has(x.c)),x=>x.a),t:catName(id)+' · '+mLbl(m||curPer()),L,how:'Alle verrichtingen in deze categorie en haar subcategorieën, in deze periode. Een opgesplitste verrichting telt alleen met haar deel.'}};
DL.q.catmtd=(id,m,upto)=>{const ids=new Set([id,...S.cats.filter(c=>c.p===id).map(c=>c.id)]);const L=mtx(m).filter(t=>t.d<=upto&&parts(t).some(x=>ids.has(x.c)));return{part:t=>sum(parts(t).filter(x=>ids.has(x.c)),x=>x.a),t:catName(id)+' · '+mLbl(m)+' tot '+dLbl(upto),L,how:'Tot op dezelfde dag van de maand, zoals in de vergelijking.'}};
DL.q.month=(kind,m,upto)=>{const ok=x=>kind==='inc'?(x.c==='inc'||x.c==='div'):(x.c!=='inc'&&x.c!=='div'&&x.c!=='tr'&&x.c!=='set'&&catG(x.c)!=='spaar');const L=mtx(m).filter(t=>(!upto||t.d<=upto)&&parts(t).some(ok));return{part:t=>sum(parts(t).filter(ok),x=>x.a),t:(kind==='inc'?'Inkomsten':'Uitgaven')+' · '+mLbl(m),L,how:kind==='inc'?'Alle inkomsten in deze periode.':'Alle uitgaven in deze periode, zonder overboekingen tussen je rekeningen en zonder sparen.'}};
DL.q.bon=()=>{const [a,b]=bonRange();const I=bonItems(a,b).filter(i=>(!bonState.s||i.shop===bonState.s)&&(!bonState.g||(bonState.g==='-'?!i.g:i.g===bonState.g)));const ids=new Set(I.map(i=>i.id));return{t:'Bonnetjes · '+dLbl(a<'1901'?'':a)+' – '+dLbl(b),L:S.tx.filter(t=>ids.has(t.id)),kind:'bon',how:'De bonnetjes die meetellen met de filters bovenaan (periode, winkel, productgroep).'}};
DL.q.shopgrp=(shop,g)=>{const I=bonItems(xAddMo(today(),-12),today()).filter(i=>i.a>0&&(x2Chain(i.shop)||i.shop)===shop&&(i.g||'')===(g||''));const ids=new Set(I.map(i=>i.id));return{t:`${shop} · ${pgLbl(g)}`,L:S.tx.filter(t=>ids.has(t.id)),kind:'bon',items:I,how:'Bonnetjes van de laatste 12 maanden met artikelen in deze groep. De groep van een artikel wijzig je bij Alle artikelen.'}};
DL.q.inckind=(k,y)=>{const L=S.tx.filter(t=>t.c==='inc'&&+t.a>0&&t.d.startsWith(y)&&(t.is||'Niet ingedeeld')===k);return{t:`${k} · ${y}`,L,how:'De soort inkomen wijzig je in het bewerkvenster, onder de categorie Inkomen.'}};
DL.q.stream=(n)=>{const k3=normN(n).split(' ').slice(0,3).join(' ');const L=S.tx.filter(t=>t.c==='inc'&&+t.a>0&&normN(titleOf(t)).split(' ').slice(0,3).join(' ')===k3);return{t:n,L,how:'Eerdere betalingen van deze afzender; de prognose verwacht er een volgende.'}};
DL.q.ids=(title,csv)=>{const set=new Set(String(csv||'').split(','));return{t:title||'Verrichtingen',L:S.tx.filter(t=>set.has(t.id))}};

function dlOpen(spec){const [q,...a]=String(spec).split('|');const fn=DL.q[q];if(!fn)return;DL.last=spec;const R=fn(...a);dlShow(R)}
function dlShow(R){const L=[...R.L].sort((a,b)=>a.d<b.d?1:-1);const val=t=>R.part?R.part(t):+t.a;const tot=sum(L,val);const opts=catOpts(true);const acc=id=>S.acc.find(a=>a.id===id)?.n||'';
 const row=t=>`<div class="dlR" data-dlid="${esc(t.id)}" style="display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:4px 8px;align-items:center;padding:6px 0;border-top:1px dashed var(--line)">
  <input type="checkbox" data-dlsel="${esc(t.id)}" aria-label="Selecteren" style="width:18px;height:18px;min-height:18px">
  <span data-dldt="${esc(t.id)}" style="cursor:pointer;min-width:0"><b style="display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(titleOf(t))}</b><small class="mut">${esc(dLbl(t.d))}${acc(t.ac)?' · '+esc(acc(t.ac)):''}${R.kind==='bon'&&t.it?` · ${t.it.length} artikel${t.it.length===1?'':'en'}`:''}</small></span>
  <span class="num" style="text-align:right">${esc(f2(val(t)))}${R.part&&Math.abs(val(t)-(+t.a))>0.005?`<br><small class="mut">deel van ${esc(f2(+t.a))}</small>`:''}</span>
  <span></span><select data-dlcat="${esc(t.id)}" style="grid-column:2/4;min-height:32px;font-size:13px">${opts.map(([v,l])=>`<option value="${esc(v)}"${v===t.c?' selected':''}>${esc(l)}</option>`).join('')}</select></div>`;
 x32Sheet(R.t,`<p style="margin:0 0 2px;font-size:15px"><b>${L.length} ${R.kind==='bon'?(L.length===1?'bonnetje':'bonnetjes'):(L.length===1?'verrichting':'verrichtingen')}</b> · samen ${esc(f2(tot))}</p>${R.how?`<p class="mut" style="margin:0 0 6px;font-size:12px">${esc(R.how)}</p>`:''}
  <div id="dlBulk" hidden style="position:sticky;top:0;z-index:2;background:var(--card,#12233a);padding:6px 0;display:flex;gap:6px;flex-wrap:wrap;align-items:center;border-bottom:1px solid var(--line)"><b id="dlN" style="font-size:13px"></b><select id="dlBC" style="min-height:32px;font-size:13px;max-width:190px"><option value="">Categorie voor selectie…</option>${opts.map(([v,l])=>`<option value="${esc(v)}">${esc(l)}</option>`).join('')}</select><button class="btn ghost" id="dlTr" style="min-height:32px;padding:2px 10px">Is een overboeking</button></div>
  ${L.slice(0,300).map(row).join('')||'<p class="mut">Geen verrichtingen.</p>'}${L.length>300?`<p class="mut" style="font-size:12px">De eerste 300 van ${L.length}.</p>`:''}<p class="mut" style="font-size:12px;margin:8px 0 0">Tik op een naam om alles te bewerken, te wissen of naar een andere rekening te verplaatsen.</p>`)}
/* aanpassen met ongedaan maken */
function dlSet(ids,fn,msg){const T=S.tx.filter(t=>ids.includes(t.id));if(!T.length)return;const before=T.map(t=>({t,c:t.c,sp:t.sp?JSON.parse(JSON.stringify(t.sp)):undefined}));T.forEach(fn);T.forEach(t=>mark('tx-'+t.d.slice(0,7)));mark('tx');renderAll();if(DL.last)dlOpen(DL.last);
 toast(msg,()=>{before.forEach(b=>{b.t.c=b.c;if(b.sp===undefined)delete b.t.sp;else b.t.sp=b.sp;mark('tx-'+b.t.d.slice(0,7))});mark('tx');renderAll();if(DL.last)dlOpen(DL.last)})}
const dlSelIds=()=>[...document.querySelectorAll('#x32B [data-dlsel]:checked')].map(c=>c.dataset.dlsel);
document.addEventListener('change',e=>{const c=e.target.closest&&e.target.closest('[data-dlcat]');if(c){const id=c.dataset.dlcat,v=c.value;dlSet([id],t=>{t.c=v;delete t.sp},`Categorie: ${catName(v)}`);return}
 if(e.target.matches&&e.target.matches('[data-dlsel]')){const n=dlSelIds().length;const b=$('dlBulk');if(b){b.hidden=!n;$('dlN').textContent=n+' geselecteerd'}return}
 if(e.target.id==='dlBC'&&e.target.value){const ids=dlSelIds(),v=e.target.value;dlSet(ids,t=>{t.c=v;delete t.sp},`${ids.length} verrichting${ids.length===1?'':'en'} naar ${catName(v)}`)}});
document.addEventListener('click',e=>{if(e.target.id==='dlTr'){const ids=dlSelIds();dlSet(ids,t=>{t.c='tr';delete t.sp},`${ids.length} als overboeking`);return}
 const d=e.target.closest&&e.target.closest('[data-dldt]');if(d){DL.from=1;dtOpen(d.dataset.dldt);return}
 const o=e.target.closest&&e.target.closest('[data-dl]');if(o&&!e.target.closest('select,input,button:not([data-dl]),a:not([data-dl])')){e.preventDefault();dlOpen(o.dataset.dl)}});
/* vanuit het detailvenster terug naar de lijst */
{const _d=dtOpen;dtOpen=function(id){const r=_d.apply(this,arguments);try{if(DL.from&&DL.last){const B=$('x32B');if(B&&!B.querySelector('#dlBack'))B.insertAdjacentHTML('afterbegin','<button class="lnk" id="dlBack" style="margin:0 0 6px">← Terug naar de lijst</button>')}}catch(e){}DL.from=0;return r}}
document.addEventListener('click',e=>{if(e.target.id==='dlBack'&&DL.last)dlOpen(DL.last)});
{const _c=closeSheet;closeSheet=function(){const back=DL.last&&DL.ret;const r=_c.apply(this,arguments);if(back){DL.ret=0;setTimeout(()=>dlOpen(DL.last),120)}return r}}
document.addEventListener('click',e=>{if(e.target.closest&&e.target.closest('#x32B')&&$('dlBack')&&/bewerk/i.test(e.target.textContent||''))DL.ret=1},true);

/* koppelen aan bestaande getallen */
const dlMark=(el,spec,lbl)=>{if(!el||el.dataset.dl)return;el.dataset.dl=spec;el.setAttribute('role','button');el.setAttribute('tabindex','0');el.style.cursor='pointer';el.title=lbl||'Toon de verrichtingen'};
x3W('overzicht',()=>{const m=curPer();document.querySelectorAll('#oCats .hb').forEach(r=>{const n=r.querySelector('span')?.textContent.trim();const c=S.cats.find(c=>c.n===n&&!c.p);if(c){dlMark(r,'cat|'+c.id+'|'+m);const s=r.querySelector('.num');if(s&&!s.querySelector('.dlA'))s.insertAdjacentHTML('beforeend',' <span class="dlA mut" aria-hidden="true">›</span>')}})});
x3W('budget',()=>{S.cats.forEach(c=>{const el=$('cs-'+c.id);if(el)dlMark(el,'cat|'+c.id+'|'+curPer())})});
x3W('bonnetjes',()=>{const K=document.querySelectorAll('#bK>div');[0,1].forEach(i=>dlMark(K[i],'bon','Toon de bonnetjes'));
 const W=$('x44W');if(W)W.querySelectorAll('details').forEach(d=>{const shop=d.querySelector('summary b')?.textContent;if(!shop)return;d.querySelectorAll(':scope>.hb').forEach(r=>{const l=r.querySelector('span')?.childNodes[0]?.textContent?.trim();const g=(typeof PG!=='undefined'?PG.find(p=>p[1]===l):null);dlMark(r,'shopgrp|'+shop+'|'+(g?g[0]:''),'Toon de bonnetjes')})})});
x3W('inzichten',()=>{const card=[...document.querySelectorAll('#v-inzichten .card')].find(c=>/Inkomen per soort/.test(c.querySelector('h3')?.textContent||''));if(!card)return;const y=S.cfg.x19Y||x2Y();card.querySelectorAll('.hb').forEach(r=>{const k=r.querySelector('span')?.childNodes[0]?.textContent?.trim();if(k&&k!=='Samen')dlMark(r,'inckind|'+k+'|'+y)})});
window.__mf&&Object.assign(window.__mf,{dlOpen,dlShow,DL});
