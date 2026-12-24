
/* ===== zakgeld, winkels, aangifte-checklist, herinnering afbetalingsplan ===== */
const x8Mo=(n)=>{const o=[];let m=today().slice(0,7);for(let i=0;i<n;i++){o.push(m);m=xAddMo(m+'-01',-1).slice(0,7)}return o};
/* 4 + 5: zakgeld */
function x8KidIn(k){const L=S.tx.filter(t=>(t.ac===k.id&&+t.a>0)||(t.c==='tr'&&t.to===k.id));const seen=new Set();return L.filter(t=>{const key=t.d+'|'+Math.abs(+t.a).toFixed(2);if(seen.has(key))return false;seen.add(key);return true})}
function x8Pocket(k){const IN=x8KidIn(k);const by={};IN.forEach(t=>{const v=Math.abs(+t.a).toFixed(2);(by[v]=by[v]||[]).push(t)});let best=null;
 Object.entries(by).forEach(([v,L])=>{const ms=new Set(L.map(t=>t.d.slice(0,7)));if(ms.size>=3&&(!best||ms.size>best.ms))best={a:+v,ms:ms.size,L}});if(!best)return null;
 const days=best.L.map(t=>+t.d.slice(8,10)).sort((a,b)=>a-b);const day=days[Math.floor(days.length/2)];const mo=today().slice(0,7);const got=IN.some(t=>t.d.slice(0,7)===mo&&Math.abs(Math.abs(+t.a)-best.a)<0.01);const late=!got&&+today().slice(8,10)>day+3;return{a:best.a,day,got,late,k}}
function x8KidCard(){const K=(typeof x7Kids==='function'?x7Kids():[]);if(!K.length)return'';return K.map(k=>{const M=x8Mo(6);const rows=M.map(m=>{const T=S.tx.filter(t=>t.ac===k.id&&t.d.startsWith(m));const inn=sum(x8KidIn(k).filter(t=>t.d.startsWith(m)),t=>Math.abs(+t.a));const out=-sum(T.filter(t=>+t.a<0&&t.c!=='tr'),t=>+t.a);const cat={};T.filter(t=>+t.a<0&&t.c!=='tr').forEach(t=>{const n=catName(t.c)||'Overig';cat[n]=(cat[n]||0)-+t.a});const top=Object.entries(cat).sort((a,b)=>b[1]-a[1]).slice(0,3).map(([n,v])=>`${esc(n)} ${f2(v)}`).join(' · ');return(inn||out)?x2Row(perLbl(m),`<span class="pos">+${f2(inn)}</span> / <span class="neg">−${f2(out)}</span>`,top||'geen uitgaven'):''}).join('');
 const p=x8Pocket(k);const pk=p?`<p style="margin:8px 0;padding:8px 10px;border-radius:12px;background:var(--bg3)">${p.late?'⚠️':'💶'} Vast zakgeld: <b>${f2(p.a)}</b> rond de ${p.day}e van de maand. ${p.got?'Deze maand al ontvangen.':p.late?'<b class="neg">Deze maand nog niet gestort.</b>':'Deze maand nog niet gestort.'}</p>`:`<p class="mut" style="font-size:13px">Vast zakgeld wordt herkend zodra hetzelfde bedrag 3 maanden op ${esc(k.n)} binnenkomt.</p>`;
 const pots=S.acc.filter(a=>a.who&&typeof x11KidName==='function'&&a.who===x11KidName(k));const pp=pots.length?`<p style="margin:8px 0 4px"><b>Potjes</b></p>${pots.map(a=>x2Row(esc(a.n),esc(f2(accVal(a))))).join('')}${x2Row('<b>Samen met de rekening</b>',`<b>${esc(f2(accVal(k)+sum(pots,a=>accVal(a))))}</b>`)}`:'';return x2Card(`👧 Zakgeld · ${esc(k.n)}`,pk+pp+(rows||'<p class="mut">Nog geen verrichtingen.</p>'))}).join('')}
function x8KidCheck(){try{(typeof x7Kids==='function'?x7Kids():[]).forEach(k=>{const p=x8Pocket(k);if(p&&p.late)x2Notify('zak'+k.id+today().slice(0,7),'Zakgeld nog niet gestort',`${f2(p.a)} voor ${k.n} kwam deze maand nog niet binnen (meestal rond de ${p.day}e).`)})}catch(e){}}
x3W('vermogen',()=>{const el=x2Box('vermogen','x8Kid');if(el)el.innerHTML=x8KidCard()});

/* 11: per winkel */
function x8Shops(){const fr=xAddMo(today(),-12);const G={};S.tx.filter(t=>t.d>=fr&&+t.a<0&&t.c!=='tr'&&t.c!=='set'&&(!t.ac||own(S.acc.find(a=>a.id===t.ac)||{}))).forEach(t=>{const n=titleOf(t);const k=normN(n);if(!k)return;const g=G[k]=G[k]||{n,L:[]};g.L.push(t)});
 return Object.values(G).filter(g=>g.L.length>=3).map(g=>{const tot=-sum(g.L,t=>+t.a);const ds=g.L.map(t=>t.d).sort();const span=Math.max(1,(pd(today())-pd(ds[0]))/(864e5*30.44));return{n:g.n,c:g.L.length,tot,avg:tot/g.L.length,pm:g.L.length/Math.min(12,Math.max(1,span)),last:ds[ds.length-1],cat:catName(g.L[g.L.length-1].c)||''}}).sort((a,b)=>b.tot-a.tot)}
function x8ShopCard(){const L=x8Shops();if(!L.length)return'';const sh=S.cfg.x8All?L.slice(0,40):L.slice(0,10);return x2Card('🛒 Per winkel (laatste 12 maanden)',sh.map(s=>x2Row(esc(s.n),`Ø ${f2(s.avg)}`,`${s.c}× · ${s.pm>=1?Math.round(s.pm*10)/10+'× per maand':'om de '+Math.round(1/s.pm)+' maanden'} · totaal ${f2(s.tot)} · laatst ${x4Dl(s.last)}${s.cat?' · '+esc(s.cat):''}`)).join('')+(L.length>10?`<div class="btns"><button class="btn ghost" id="x8ShAll">${S.cfg.x8All?'Minder tonen':'Alle '+Math.min(40,L.length)+' tonen'}</button></div>`:''))}
x3W('inzichten',()=>{const el=x2Box('inzichten','x8Shop');if(el)el.innerHTML=x8ShopCard()});
document.addEventListener('click',e=>{if(e.target.id==='x8ShAll'){S.cfg.x8All=!S.cfg.x8All;mark('cfg');R.inzichten()}});

/* 15: checklist aangifte */
function x8Check(y){y=String(y||(+x2Y()-(+today().slice(5,7)>=5?0:1)));const F=(typeof x3Fis==='function'?x3Fis(y):[])||[];const A=(S.cfg.att||{})[y]||{};const T=S.tx.filter(t=>t.d.startsWith(y));const txt=t=>x2Txt(t);const L=[];
 const add=(ok,need,lbl,hint)=>{if(need||ok)L.push({ok:!!ok,lbl,hint})};
 const wg=[...new Set(S.lb.filter(l=>l.per&&l.per.startsWith(y)).map(l=>l.wg||l.emp||'').filter(Boolean))];const f10=F.filter(x=>x.t==='281.10');
 add(f10.length,S.lb.some(l=>l.per&&l.per.startsWith(y))||T.some(t=>+t.a>0&&/loon|salaris|wedde/i.test(txt(t))),`Loonfiche 281.10${f10.length?` (${f10.length})`:''}`,f10.length?f10.map(x=>esc(x.wg||'')).join(', '):'Vraag ze aan je werkgever of zoek ze in MyMinfin');
 if(wg.length>f10.length&&f10.length)L.push({ok:false,lbl:'Nog een loonfiche?',hint:`Je had loonbrieven van ${wg.length} werkgevers, maar ${f10.length} fiche${f10.length>1?'s':''}`});
 add(F.some(x=>x.t==='281.13'),T.some(t=>+t.a>0&&/acv|abvv|aclvb|hvw|capac|werkloos|uitkering/i.test(txt(t))),'Fiche 281.13 werkloosheid','Bij je vakbond of de HVW');
 add(F.some(x=>x.t==='281.12'),T.some(t=>+t.a>0&&/ziekte|mutualiteit|cm uitkering|arbeidsongeschikt/i.test(txt(t))),'Fiche 281.12 ziekte-uitkering','Bij je ziekenfonds');
 add((A.ps||[]).length,T.some(t=>+t.a<0&&/pensioenspar/i.test(txt(t))),'Attest pensioensparen','Komt van je bank of verzekeraar, meestal in februari');
 add((A.lt||[]).length,T.some(t=>+t.a<0&&/levensverzekering|tak ?21|tak ?23|langetermijn/i.test(txt(t))),'Attest langetermijnsparen','Van je verzekeraar');
 add((A.gift||[]).length,T.some(t=>+t.a<0&&(x2IsSub(t.c,['Giften','Goede doelen'])||/gift|11\.11\.11|artsen zonder|unicef|rode kruis/i.test(txt(t)))),'Attesten giften','Alleen giften van € 40 of meer per instelling');
 add((A.vak||[]).length,T.some(t=>+t.a<0&&/vakbond|acv|abvv|aclvb/i.test(txt(t))),'Attest vakbondsbijdrage','Van je vakbond');
 add((A.kind||[]).length,T.some(t=>+t.a<0&&/kinderopvang|crèche|creche|opvang|speelplein|jeugdbeweging|kamp/i.test(txt(t))),'Attest kinderopvang (onder 14 jaar)','Van de opvang, het speelplein of de jeugdbeweging');
 add((A.ds||[]).length,T.some(t=>+t.a<0&&/dienstencheque|pluxee.*dienst|sodexo.*dienst/i.test(txt(t))),'Attest dienstencheques','Van Pluxee (Sodexo)');
 const vva=(S.cfg.vva||{})[y];add(vva&&(vva.length||Object.keys(vva).length),T.some(t=>+t.a<0&&/voorafbetaling/i.test(txt(t))),'Overzicht voorafbetalingen','In MyMinfin');
 const prev=String(+y-1);add(S.cfg.ajb&&(S.cfg.ajb[prev]||S.cfg.ajb[y]),true,`Aanslagbiljet van vorig jaar (inkomsten ${prev})`,'Handig om je aangifte na te kijken');
 return{y,L}}
function x8CheckCard(){const {y,L}=x8Check();if(!L.length)return'';const ok=L.filter(x=>x.ok).length;return x2Card(`✅ Checklist aangifte · inkomsten ${y}`,`<p class="mut" style="margin:0 0 6px">${ok} van ${L.length} klaar. Deel een ontbrekend attest of een fiche met de app, dan vinkt hij vanzelf af.</p>`+L.map(x=>x2Row(`${x.ok?'✅':'⬜'} ${esc(x.lbl)}`,'',x.hint||'')).join(''))}
x3W('belasting',()=>{const el=x2Box('belasting','x8Chk');if(el)el.innerHTML=x8CheckCard()});

/* 16: herinnering afbetalingsplan */
function x8AplDue(){const td=today(),lim=(()=>{const x=pd(td);x.setDate(x.getDate()+7);return x.getFullYear()+'-'+String(x.getMonth()+1).padStart(2,'0')+'-'+String(x.getDate()).padStart(2,'0')})();return plOf('inv').filter(i=>i.apl&&i.st!=='paid'&&i.due&&i.due>=td&&i.due<=lim).sort((a,b)=>a.due<b.due?-1:1)}
function x8AplCard(){const L=x8AplDue();if(!L.length)return'';return x2Card('⏰ Afbetalingsplan: termijn binnenkort',L.map(i=>`<div class="hb" style="grid-template-columns:minmax(0,1fr) auto;gap:8px"><span><b>${f2(Math.abs(+i.a))}</b> tegen ${x4Dl(i.due)}<br><small class="mut">${esc(i.nr||'')} · ${esc(i.ib||'')}</small><br><code style="font-size:13px">${esc(i.ogm||'')}</code></span><button class="btn ghost" data-x8cp="${esc(i.ogm||'')}" style="min-height:32px">Kopieer</button></div>`).join(''))}
function x8AplCheck(){try{x8AplDue().forEach(i=>x2Notify('apl7'+i.id,'Termijn afbetalingsplan',`${f2(Math.abs(+i.a))} tegen ${x4Dl(i.due)}. Mededeling ${i.ogm||''}`))}catch(e){}}
x3W('overzicht',()=>{const el=x2Box('overzicht','x8Apl',$('v-overzicht')?.querySelector('.card'));if(el)el.innerHTML=x8AplCard();x8AplCheck();x8KidCheck()});
document.addEventListener('click',e=>{const b=e.target.closest('[data-x8cp]');if(!b)return;const v=b.dataset.x8cp;const done=()=>toast('Mededeling gekopieerd');try{navigator.clipboard.writeText(v).then(done,()=>{prompt('Kopieer de mededeling',v)})}catch(_){prompt('Kopieer de mededeling',v)}});
Object.assign(window.__mf,{x8Pocket,x8Shops,x8Check,x8AplDue});
