/* ---------- fiets: nieuwprijs, aankoopdatum en kilometerteller; kost per km over de hele levensduur ----------
   S.cfg.bk = {p: nieuwprijs, d: aankoopdatum, L: [{d, km}]} (stand van de teller telkens als je ze invult) */
const FB_RE=/\bfiets|e-?bike|\bvelo\b|bafang|veloci|tweewieler/i;
const fbGet=()=>S.cfg.bk||{};
const fbLog=()=>(fbGet().L||[]).filter(x=>x&&x.d&&+x.km>=0).slice().sort((a,b)=>a.d<b.d?-1:a.d>b.d?1:a.km-b.km);
const fbKm=()=>{const L=fbLog();return L.length?+L[L.length-1].km:+S.cfg.bikeKm||0};
/* kilometers in één jaar: alleen als er een stand bij het begin van dat jaar is (of de fiets toen nieuw was) */
function fbYear(y){const L=fbLog(),b=fbGet(),inY=L.filter(x=>x.d.startsWith(y));if(!inY.length)return 0;const pr=L.filter(x=>x.d<y+'-01-01').pop(),st=b.d&&b.d.startsWith(y)?0:pr&&pr.d>=(+y-1)+'-12-01'?+pr.km:null;return st==null?0:Math.max(0,inY[inY.length-1].km-st)}
/* de betaling van de fiets zelf: ongeveer het bedrag, rond de aankoopdatum; telt dan niet nog eens bij onderdelen */
function fbBuy(){const b=fbGet();if(!(+b.p>0)||!b.d)return null;const C=S.tx.filter(t=>+t.a<0&&t.c!=='tr'&&Math.abs(-t.a-b.p)<=Math.max(1,b.p*.02)&&t.d>=xAddD(b.d,-45)&&t.d<=xAddD(b.d,45));return C.sort((x,y)=>(FB_RE.test(x2Txt(y))-FB_RE.test(x2Txt(x)))||Math.abs(xDays(x.d,b.d))-Math.abs(xDays(y.d,b.d)))[0]||null}
function fbCalc(){const b=fbGet(),p=+b.p||0,d=b.d||'',km=fbKm(),buy=fbBuy(),td=today(),N=v=>+String(v).replace(',','.')||0;
 const T=S.tx.filter(t=>+t.a<0&&t.c!=='tr'&&t!==buy&&(!d||t.d>=d)&&(FB_RE.test(x2Txt(t))||x2IsSub(t.c,['Fiets en e-bike'])||(t.tg||[]).some(g=>/fiets|e-?bike/i.test(g)))),parts=-sum(T,t=>+t.a);
 const el=km*.012*(N(S.cfg.kwh??'0,30')||.3);
 /* vergoeding per jaar: loonbrieven, of de fiscale fiche als die meer vermeldt; in het aankoopjaar alleen loonbrieven vanaf de aankoop */
 const Y={};S.lb.forEach(l=>{if(!l.per||d&&l.per.slice(0,7)<d.slice(0,7))return;const y=l.per.slice(0,4),o=Y[y]=Y[y]||{a:0,km:0};o.a+=+(l.fiets||{}).a||0;o.km+=lbKm(l)});
 Object.entries(S.cfg.fis||{}).forEach(([y,L])=>{if(d&&y<=d.slice(0,4))return;const w=sum([].concat(L||[]),x=>+x.ww||0),o=Y[y]=Y[y]||{a:0,km:0};if(w>o.a)o.a=w});
 const vg=sum(Object.values(Y),o=>o.a),wk=sum(Object.values(Y),o=>o.km),cost=p+parts+el,mnd=d?Math.max(1,xDays(d,td)/30.4375):0;
 return{p,d,km,buy,T,parts,el,vg,wk,cost,per:km?cost/km:0,net:km?(cost-vg)/km:0,mnd,car:N(S.cfg.carKm??'0,35')||.35}}
x4Bike=function(){const r=fbCalc();if(!S.cfg.bk&&!r.T.length&&!r.km&&!S.lb.some(l=>lbKm(l)>0))return'';const L=fbLog(),i='min-height:44px;width:100%;box-sizing:border-box',n0=v=>Math.round(v).toLocaleString('nl-BE'),miss=[!r.p&&'de nieuwprijs',!r.d&&'de aankoopdatum',!r.km&&'de kilometerstand'].filter(Boolean),win=(r.car-r.net)*r.km;
 return x2Card('🚲 E-bike: kost per km',`<div class="form" style="grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:8px"><label>Nieuwprijs<input inputmode="decimal" id="fbP" value="${r.p?esc(String(r.p).replace('.',',')):''}" placeholder="bv. 1500" style="${i}"></label><label>Aangekocht op<input type="date" id="fbD" max="${today()}" value="${esc(r.d)}" style="${i}"></label><label>Totaal op de teller (km)<input inputmode="numeric" id="fbK" value="${r.km?Math.round(r.km):''}" placeholder="bv. 3200" style="${i}"></label><label>Auto per km (alles in)<input inputmode="decimal" id="x4CarKm" value="${esc(String(S.cfg.carKm??'0,35').replace('.',','))}" style="${i}"></label></div>
 ${miss.length?`<p style="margin:10px 0 0">Vul nog ${esc(miss.join(' en '))} in.</p>`:''}
 ${r.km&&r.p?`<div class="kpis">${xk([['Per km',f2(r.per),'aankoop, onderdelen, stroom'],...(r.vg?[['Na fietsvergoeding',f2(r.net),'per km']]:[]),...(r.mnd?[['Per maand',n0(r.km/r.mnd)+' km',`in ${n0(r.mnd)} maanden`]]:[])])}</div>`:''}
 ${r.p?x2Row('Nieuwprijs',esc(f2(r.p)),r.buy?`betaling gevonden: ${esc(titleOf(r.buy))}, ${esc(dLbl(r.buy.d))}`:r.d?'geen betaling met dit bedrag gevonden':''):''}
 ${r.T.length?x2Row('Onderdelen en onderhoud',esc(f2(r.parts)),`${nkN(r.T.length,'betaling','betalingen')}${r.d?' sinds de aankoop':''}`).replace('<div class="hb"','<div class="hb" role="button" tabindex="0" data-dl="fiets"').replace('style="','style="cursor:pointer;'):''}
 ${r.km?x2Row('Stroom om te laden',esc(f2(r.el)),'geschat: 12 Wh per km'):''}${r.vg?x2Row('Fietsvergoeding van je werkgever',esc('− '+f2(r.vg)),r.d?'sinds de aankoop':'uit loonbrieven en fiscale fiches'):''}
 ${r.km&&r.wk?x2Row('Woon-werk volgens je loonbrieven',esc(n0(r.wk)+' km'),r.wk<=r.km?`de overige ${esc(n0(r.km-r.wk))} km reed je voor jezelf`:'meer dan je teller: kijk de stand na'):''}
 ${r.km&&r.p?`<p style="margin:10px 0 0">${win>=0?`Met de auto had je ongeveer <b class="pos2">${esc(f(win))}</b> meer betaald.`:`Vanaf ongeveer <b>${r.car*r.km>0&&r.car-r.el/r.km>0?esc(n0((r.p+r.parts-r.vg)/(r.car-r.el/r.km))):'?'} km</b> is je fiets goedkoper dan de auto.`}</p>`:''}
 ${L.length>1?`<details style="margin-top:10px"><summary style="cursor:pointer;min-height:44px;display:flex;align-items:center">Eerdere kilometerstanden (${L.length})</summary>${L.map((x,k)=>[x,L[k-1]]).reverse().slice(0,24).map(([x,q])=>x2Row(esc(dLbl(x.d)),esc(n0(x.km)+' km'),q?`+${n0(x.km-q.km)} km`:'')).join('')}</details>`:''}
 <p class="mut" style="font-size:14px;margin:10px 0 0">Vul af en toe je nieuwe tellerstand in, dan daalt de kost per km mee.</p>`)};
DL.q.fiets=()=>({t:'Fiets: onderdelen en onderhoud',L:fbCalc().T,how:'Betalingen met fiets, e-bike of Bafang in de naam, met het label fiets of in de categorie Fiets en e-bike, vanaf de aankoop. De fiets zelf telt hier niet mee.'});
/* ook bij Kost per gebruik: de fiets per km */
{const _c=x4Cpu;x4Cpu=function(){const h=_c.apply(this,arguments),r=fbCalc(),i=h.indexOf('</h3>');if(i<0)return h;const row=r.p&&r.km?`<div class="hb" style="grid-template-columns:minmax(0,1fr) auto;gap:8px"><span>Fiets<br><small class="mut">${esc(f(r.p))}${r.d?` sinds ${esc(dLbl(r.d))}`:''} · ${esc(Math.round(r.km).toLocaleString('nl-BE'))} km</small></span><span class="num" style="font-size:14px">${esc(f2(r.per))}<br><small class="mut">per km</small></span></div>`:`<div class="btns" style="margin:0 0 8px"><button type="button" class="btn ghost" id="fbAdd" style="min-height:44px">🚲 Fiets toevoegen, per km</button></div>`;return h.slice(0,i+5)+row+h.slice(i+5)}}
/* ---- invullen ---- */
function fbSet(fn,msg){const old=S.cfg.bk?JSON.parse(JSON.stringify(S.cfg.bk)):null;S.cfg.bk=S.cfg.bk||{};if(!S.cfg.bk.L)S.cfg.bk.L=[];fn(S.cfg.bk);mark('cfg');x4Re('inzichten');toast(msg,()=>{if(old)S.cfg.bk=old;else delete S.cfg.bk;mark('cfg');x4Re('inzichten')})}
document.addEventListener('change',e=>{const t=e.target,id=t.id;if(id==='fbP'){const v=Math.abs(+num(t.value))||0;fbSet(b=>{b.p=v},v?'Nieuwprijs bewaard':'Nieuwprijs gewist')}
 else if(id==='fbD'){if(t.value&&t.value>today()){toast('Deze datum ligt in de toekomst');x4Re('inzichten');return}fbSet(b=>{b.d=t.value},'Aankoopdatum bewaard')}
 else if(id==='fbK'){const v=+String(t.value).trim().replace(/[.,]\d{1,2}$/,'').replace(/\D/g,'')||0;if(!v){x4Re('inzichten');return}const was=fbKm();
  /* een lagere stand is een verbetering van een tikfout: hogere standen vervallen */fbSet(b=>{const L=fbLog().filter(x=>x.d!==today()&&+x.km<=v);b.L=L.concat([{d:today(),km:v}])},was&&v>was?`${(v-was).toLocaleString('nl-BE')} km erbij`:'Kilometerstand bewaard')}});
document.addEventListener('click',e=>{if(e.target.id==='fbAdd'){S.cfg.bk=S.cfg.bk||{L:[]};mark('cfg');x4Re('inzichten');setTimeout(()=>nvgGoTo('inzichten','E-bike: kost per km'),60)}});
window.__mf&&Object.assign(window.__mf,{fbCalc,fbYear,x4Bike:()=>x4Bike(),x4Cpu:()=>x4Cpu()});
