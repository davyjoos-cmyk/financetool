/* ---------- Eén prognosemotor ----------
   Vertrekt van je direct beschikbare geld (kcNowAcc) en telt dag per dag:
   - gekend: vaste kosten (abonnementen), geplande terugkerende posten en openstaande facturen
   - aanname: terugkerend inkomen (loon, voorschot, kinderbijslag… per stroom herkend), jaarlijkse kosten en premies zoals vorig jaar
   - schatting: je dagelijkse uitgaven, uit je eigen spreiding van de laatste 6 maanden (25e, 50e en 75e percentiel)
   x4Forecast(days) blijft bestaan en geeft het normale scenario, zodat 'krap voor je loon' en 'wat als' dezelfde motor gebruiken. */

const FC_PCT=(L,p)=>{if(!L.length)return 0;const s=[...L].sort((a,b)=>a-b);const i=(s.length-1)*p,lo=Math.floor(i),hi=Math.ceil(i);return s[lo]+(s[hi]-s[lo])*(i-lo)};
const fcMonths=n=>{const out=[];let m=addM(today().slice(0,7),-1);for(let i=0;i<n;i++){out.unshift(m);m=addM(m,-1)}return out};
const fcDay=(m,dd)=>`${m}-${String(Math.min(dd,28)).padStart(2,'0')}`;
const FC_SKIP_IS=/^(Eindejaarspremie|Vakantiegeld|Verkoop van spullen|Terugbetalingen en cashback)$/;

/* terugkerende inkomsten: per tegenpartij en per moment in de maand (loon rond de 1e en voorschot rond de 15e zijn twee stromen) */
function fcIncStreams(){const ms=fcMonths(6),from=ms[0]+'-01',to=xAddD(today().slice(0,7)+'-01',-1);const liq=new Set(S.acc.filter(own).map(a=>a.id));
 const T=S.tx.filter(t=>t.c==='inc'&&+t.a>0&&t.d>=from&&t.d<=to&&(!t.ac||liq.has(t.ac))&&!FC_SKIP_IS.test(t.is||''));const G={};
 T.forEach(t=>{const k=normN(titleOf(t)).split(' ').slice(0,3).join(' ');if(!k)return;(G[k]=G[k]||[]).push(t)});const out=[];
 Object.entries(G).forEach(([k,L])=>{const days=L.map(t=>+t.d.slice(8,10)).sort((a,b)=>a-b);const C=[];days.forEach(d=>{const c=C.find(c=>Math.abs(c.m-d)<=6||Math.abs(c.m-d)>=25);if(c){c.d.push(d);c.m=FC_PCT(c.d,0.5)}else C.push({m:d,d:[d]})});
  C.forEach(c=>{const tx=L.filter(t=>c.d.includes(+t.d.slice(8,10)));const mo=new Set(tx.map(t=>t.d.slice(0,7)));if(mo.size<3)return;
   /* half december een afwijkend bedrag is de eindejaarspremie, geen stroom */
   const amts=tx.filter(t=>!(t.d.slice(5,7)==='12'&&+t.d.slice(8,10)>=11&&+t.d.slice(8,10)<=24&&tx.length>2&&Math.abs(+t.a-FC_PCT(tx.map(x=>+x.a),0.5))>FC_PCT(tx.map(x=>+x.a),0.5)*0.3)).map(t=>+t.a);
   out.push({n:titleOf(tx[tx.length-1]),day:Math.round(c.m),a:Math.round(FC_PCT(amts,0.5)*100)/100,mo:mo.size,last:tx.map(t=>t.d).sort().pop()})})});
 return out.sort((a,b)=>b.a-a.a)}
/* premies die eenmaal per jaar komen, zoals vorig jaar (alleen als ze vorig jaar binnenkwamen) */
function fcYearlyInc(fr,to){const out=[];const T=S.tx.filter(t=>t.c==='inc'&&+t.a>0&&/^(Eindejaarspremie|Vakantiegeld)$/.test(t.is||'')&&t.d>=xAddMo(today(),-13));
 T.forEach(t=>{let d=xAddMo(t.d,12);if(d>=fr&&d<=to&&!S.tx.some(u=>u.is===t.is&&u.d>xAddMo(t.d,9)))out.push({d,a:+t.a,n:t.is+' (zoals vorig jaar)',k:'premie',lab:'aanname'})});return out}
/* jaarlijkse kosten die geen abonnement zijn: dezelfde naam en ongeveer hetzelfde bedrag, telkens zo'n 12 maanden na elkaar */
function fcYearlyExp(){const sub=S.sub.map(s=>normN(s.n)).filter(Boolean);const G={};S.tx.filter(t=>x4Exp(t)&&t.d>=xAddMo(today(),-26)).forEach(t=>{const k=normN(titleOf(t));if(!k||k.length<4||sub.some(s=>k.includes(s)))return;(G[k]=G[k]||[]).push(t)});
 const out=[];Object.entries(G).forEach(([k,L])=>{if(L.length<2||L.length>3)return;L.sort((a,b)=>a.d<b.d?-1:1);const a=L[L.length-1],b=L[L.length-2];const gap=xDays(b.d,a.d);if(gap<330||gap>400)return;if(Math.abs(Math.abs(+a.a)-Math.abs(+b.a))>Math.max(5,Math.abs(+b.a)*0.25))return;out.push({k,n:titleOf(a),a:-Math.abs(+a.a),next:xAddMo(a.d,12)})});return out}
/* dagelijkse uitgaven per maand (zonder vaste kosten en jaarlijkse posten) */
function fcVarMonths(){const A=new Set(kcNowAcc().map(a=>a.id)),sub=S.sub.map(s=>normN(s.n)).filter(Boolean),yr=new Set(fcYearlyExp().map(y=>y.k));
 return fcMonths(6).map(m=>{const [f,t]=[m+'-01',xAddD(addM(m,1)+'-01',-1)];return sum(S.tx.filter(x=>x.d>=f&&x.d<=t&&(x4Exp(x)||+x.a<0&&rlUit(x))&&!rlVast(x)&&(!x.ac||A.has(x.ac))&&!sub.some(s=>normN(titleOf(x)).includes(s))&&!yr.has(normN(titleOf(x)))),x=>-+x.a)}).filter(v=>v>0)}

function fcRun(days){const td=today(),to=xAddD(td,days);const A=kcNowAcc();const bal=sum(A,a=>xBal(a));const ev=[];
 /* gekend */
 rlDue(xAddD(td,1),to).forEach(e=>ev.push(e));
 xRecDue(xAddD(td,1),to).forEach(r=>{if(r.a>0)ev.push({d:r.d,a:r.a,n:r.r.n||r.r.lev||'Gepland',k:'inkomen',lab:'gekend'})});
 rlSpaar(xAddD(td,1),to).forEach(e=>ev.push(e));
 /* aanname: terugkerend inkomen */
 const IS=fcIncStreams();const recIn=new Set(ev.filter(e=>e.a>0).map(e=>normN(e.n)));
 IS.forEach(s=>{if(recIn.has(normN(s.n)))return;let m=td.slice(0,7);let d=fcDay(m,s.day);if(d<=td||S.tx.some(t=>t.c==='inc'&&normN(titleOf(t)).split(' ').slice(0,3).join(' ')===normN(s.n).split(' ').slice(0,3).join(' ')&&t.d.slice(0,7)===m&&Math.abs(+t.d.slice(8,10)-s.day)<=6)){m=addM(m,1);d=fcDay(m,s.day)}
  for(let i=0;i<4&&d<=to;i++){ev.push({d,a:s.a,n:s.n,k:'inkomen',lab:'aanname'});m=addM(m,1);d=fcDay(m,s.day)}});
 /* nog geen loon herkend: wat je zelf bij je plan invulde */if(!IS.length&&!recIn.size)rlMaand(S.inc.map(i=>({n:i.n||'Inkomen',a:+i.a||0,dag:parseInt(i.dag)||25})),xAddD(td,1),to).forEach(e=>ev.push({...e,k:'inkomen',lab:'aanname'}));
 fcYearlyInc(xAddD(td,1),to).forEach(e=>ev.push(e));
 fcYearlyExp().forEach(y=>{if(y.next>td&&y.next<=to)ev.push({d:y.next,a:y.a,n:y.n+' (jaarlijks)',k:'jaarlijks',lab:'aanname'})});
 const shock=+String(S.cfg.fcShock||'').replace(',','.')||0;if(shock>0)ev.push({d:xAddD(td,1),a:-shock,n:'Onverwachte uitgave',k:'schok',lab:'scenario'});
 /* schatting: dagelijkse uitgaven */
 const VM=fcVarMonths();const fb=sum(S.tx.filter(t=>t.d>=xAddD(td,-90)&&t.d<=td&&x4Exp(t)&&(!t.ac||A.some(a=>a.id===t.ac))),t=>-+t.a)/3;
 /* nog geen uitgaven in je gegevens: dan je budgetten */const leeg=!VM.length&&!(fb>0);if(leeg)rlMaand(S.cats.filter(c=>c.g==='vast'&&!c.auto).map(c=>({n:c.n,a:-Math.max(0,(+c.b||0)-rlNodig(c.id)),dag:1})),xAddD(td,1),to).forEach(e=>ev.push({...e,k:'vast',lab:'aanname'}));
 const bv=leeg?sum(S.cats.filter(c=>c.g==='var'&&!c.p),c=>Math.max(0,budOf(c)-rlNodig(c.id))):0;
 const pm=leeg?{opt:bv,norm:bv,caut:bv}:VM.length>=3?{opt:FC_PCT(VM,0.25),norm:FC_PCT(VM,0.5),caut:FC_PCT(VM,0.75)}:{opt:fb,norm:fb,caut:fb*1.15};
 const per={opt:pm.opt/30.44,norm:pm.norm/30.44,caut:pm.caut/30.44};
 /* dag per dag; voorzichtig rekent zonder premies */
 const P=[];let b={opt:bal,norm:bal,caut:bal};const low={opt:{b:bal,d:td},norm:{b:bal,d:td},caut:{b:bal,d:td}};
 for(let i=0;i<=days;i++){const d=xAddD(td,i);const E=ev.filter(e=>e.d===d);for(const k of ['opt','norm','caut']){if(i)b[k]-=per[k];E.forEach(e=>{if(k==='caut'&&e.k==='premie')return;b[k]+=e.a});if(b[k]<low[k].b)low[k]={b:b[k],d}}P.push([d,b.opt,b.norm,b.caut])}
 const H={};[30,60,90].filter(h=>h<=days).forEach(h=>{const end=xAddD(td,h),E=ev.filter(e=>e.d<=end);H[h]={inc:sum(E.filter(e=>e.a>0),e=>e.a),fix:sum(E.filter(e=>e.a<0),e=>-e.a),vr:{opt:per.opt*h,norm:per.norm*h,caut:per.caut*h},end:P[h].slice(1)}});
 const main=IS[0]?{d:ev.filter(e=>e.k==='inkomen'&&e.n===IS[0].n).map(e=>e.d).sort()[0],a:IS[0].a}:null;
 return{P,bal,ev:ev.sort((a,b)=>a.d<b.d?-1:1),low,per,pm,VM,IS,H,main,acc:A,shock}}

/* volgend loon: de grootste terugkerende inkomstenstroom (zo telt een voorschot niet mee in het gemiddelde van het loon) */
{const _ns=x4NextSal;x4NextSal=function(){const IS=fcIncStreams();if(!IS.length)return _ns.apply(this,arguments);const s=IS[0],td=today();let m=td.slice(0,7),d=fcDay(m,s.day);const k=normN(s.n).split(' ').slice(0,3).join(' ');
 if(d<=td||S.tx.some(t=>t.c==='inc'&&t.d.slice(0,7)===m&&normN(titleOf(t)).split(' ').slice(0,3).join(' ')===k&&Math.abs(+t.d.slice(8,10)-s.day)<=6)){m=addM(m,1);d=fcDay(m,s.day)}return{d,a:s.a}}}
/* compatibel: oude functie geeft het normale scenario */
x4Forecast=function(days){const R=fcRun(days);return{P:R.P.map(p=>[p[0],p[2]]),bal:R.bal,low:R.low.norm,ns:R.main||x4NextSal(),var90:R.per.norm}};

/* kaart */
function fcCard(){if(!kcNowAcc().length)return'';const h=+S.cfg.fcH||90;const R=fcRun(90);const n=h+1,P=R.P.slice(0,n);
 const W=340,Hh=130,all=P.flatMap(p=>p.slice(1)),lo=Math.min(0,...all),hi=Math.max(1,...all);const X=i=>i/(n-1)*W,Y=v=>Hh-6-(v-lo)/(hi-lo||1)*(Hh-12);
 const line=j=>P.map((p,i)=>`${i?'L':'M'}${X(i).toFixed(1)},${Y(p[j]).toFixed(1)}`).join('');const band=P.map((p,i)=>`${i?'L':'M'}${X(i).toFixed(1)},${Y(p[1]).toFixed(1)}`).join('')+P.slice().reverse().map((p,i)=>`L${X(n-1-i).toFixed(1)},${Y(p[3]).toFixed(1)}`).join('')+'Z';
 const S2=R.H[h];const row=(l,a,b,c,tag)=>`<tr><td>${l}${tag?` <small class="mut">${tag}</small>`:''}</td><td style="text-align:right;white-space:nowrap">${a}</td><td style="text-align:right;white-space:nowrap"><b>${b}</b></td><td style="text-align:right;white-space:nowrap">${c}</td></tr>`;
 const lowRow=k=>`${f(R.low[k].b)}<br><small class="mut">${esc(dLbl(R.low[k].d))}</small>`;
 return x2Card('🔮 Prognose',`<div class="btns" style="margin:0 0 6px">${[30,60,90].map(x=>`<button class="btn ${x===h?'':'ghost'}" data-fch="${x}" style="min-height:34px;padding:0 12px">${x} dagen</button>`).join('')}</div>
 <svg viewBox="0 0 ${W} ${Hh}" style="width:100%;height:auto" role="img" aria-label="Prognose van je saldo, ${h} dagen">${lo<0?`<line x1="0" x2="${W}" y1="${Y(0)}" y2="${Y(0)}" stroke="var(--pink)" stroke-dasharray="4 4"/>`:''}<path d="${band}" fill="var(--sky)" opacity=".15"/><path d="${line(2)}" fill="none" stroke="var(--sky)" stroke-width="2"/></svg>
 <table style="width:100%;font-size:13px;margin-top:6px"><tr><th></th><th style="text-align:right;font-weight:400" class="mut">voorzichtig</th><th style="text-align:right">normaal</th><th style="text-align:right;font-weight:400" class="mut">optimistisch</th></tr>
 ${row('Nu',f(R.bal),f(R.bal),f(R.bal),'gemeten')}
 ${row('Inkomsten',f(S2.inc-sum(R.ev.filter(e=>e.k==='premie'&&e.d<=xAddD(today(),h)),e=>e.a)),f(S2.inc),f(S2.inc),'aanname')}
 ${row('Vaste kosten, facturen en sparen','−'+f(S2.fix),'−'+f(S2.fix),'−'+f(S2.fix),'gekend')}
 ${row('Dagelijkse uitgaven','−'+f(S2.vr.caut),'−'+f(S2.vr.norm),'−'+f(S2.vr.opt),'schatting')}
 ${row(`Over ${h} dagen`,f(S2.end[2]),f(S2.end[1]),f(S2.end[0]),'voorspelling')}
 ${row('Laagste punt (90 d)',lowRow('caut'),lowRow('norm'),lowRow('opt'),'')}</table>
 ${R.low.caut.b<0?`<p style="margin:8px 0 0">⚠️ In het voorzichtige scenario kom je rond <b>${esc(dLbl(R.low.caut.d))}</b> in het rood.</p>`:''}
 <div style="display:flex;gap:6px;align-items:center;margin-top:8px;font-size:14px"><label for="fcShock">Onverwachte uitgave</label><input id="fcShock" inputmode="decimal" placeholder="bv. 800" value="${esc(S.cfg.fcShock||'')}" style="width:100px;min-height:34px"><span class="mut">€</span></div>
 <p class="mut" style="font-size:12px;margin:6px 0 0">Gemeten = je saldo nu. Gekend = vaste kosten, leningen, afbetalingen en facturen met een datum, en je spaarplan. Aanname = terugkerend inkomen en jaarlijkse posten zoals de vorige keren. Schatting = je dagelijkse uitgaven, uit je eigen goede, gewone en dure maanden. <button class="lnk" data-fcwhy="1">Hoe berekend?</button></p>`)}
function fcSheet(){const R=fcRun(90);const lab={gekend:'gekend',aanname:'aanname',scenario:'scenario'};
 const yr=[...S.sub.filter(s=>+s.a&&!subUit(s)).map(s=>({n:s.n,v:Math.abs(+s.a)*({m:12,k:4,j:1,w:52}[s.f]??12)})),...fcYearlyExp().map(y=>({n:y.n+' (herkend)',v:-y.a}))].sort((a,b)=>b.v-a.v);
 x32Sheet('Hoe de prognose berekend wordt',`<p class="mut" style="margin:0 0 6px;font-size:13px">Startpunt: ${f2(R.bal)} op ${R.acc.map(a=>esc(a.n)).join(', ')||'je zichtrekeningen'}.</p>
 <b>Terugkerend inkomen (aanname)</b>${R.IS.length?R.IS.map(s=>`<div style="font-size:14px;padding:2px 0 2px 10px">${esc(s.n)} · ${f2(s.a)} rond de ${s.day}e <small class="mut">(${s.mo} van de laatste 6 maanden)</small></div>`).join(''):'<p class="mut" style="margin:0 0 0 10px;font-size:14px">Nog geen terugkerend inkomen herkend.</p>'}
 <b style="display:block;margin-top:8px">Dagelijkse uitgaven (schatting)</b><div style="font-size:14px;padding:2px 0 2px 10px">Per maand: voorzichtig ${f2(R.pm.caut)} · normaal ${f2(R.pm.norm)} · optimistisch ${f2(R.pm.opt)}<br><small class="mut">${R.VM.length>=3?`Uit ${R.VM.length} maanden: de dure, gewone en goedkope maand (75e, 50e en 25e percentiel), zonder vaste kosten en jaarlijkse posten.`:'Nog te weinig maanden: gemiddelde van de laatste 90 dagen (voorzichtig +15%).'}</small></div>
 <b style="display:block;margin-top:8px">De komende 90 dagen</b>${R.ev.slice(0,60).map(e=>`<div style="display:flex;justify-content:space-between;gap:8px;font-size:14px;padding:2px 0 2px 10px"><span>${esc(dLbl(e.d))} · ${esc(e.n)} <small class="mut">(${lab[e.lab]||e.lab})</small></span><span class="${e.a<0?'':'pos2'}">${f2(e.a)}</span></div>`).join('')||'<p class="mut" style="margin:0 0 0 10px">Geen gekende posten.</p>'}
 <b style="display:block;margin-top:8px">Jaarlijkse terugkerende kosten · ${f2(sum(yr,x=>x.v))} per jaar</b>${yr.slice(0,20).map(x=>`<div style="display:flex;justify-content:space-between;font-size:14px;padding:2px 0 2px 10px"><span>${esc(x.n)}</span><span>${f2(x.v)}</span></div>`).join('')}
 <p class="mut" style="font-size:12px;margin:8px 0 0">Voorzichtig rekent zonder premies (vakantiegeld, eindejaarspremie). Geen financieel advies.</p>`)}
document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('[data-fch],[data-fcwhy]');if(!b)return;if(b.dataset.fcwhy){fcSheet();return}S.cfg.fcH=+b.dataset.fch;mark('cfg');renderAll()});
document.addEventListener('change',e=>{if(e.target.id==='fcShock'){S.cfg.fcShock=e.target.value.trim();mark('cfg');renderAll()}});
x4FcCard=function(){return fcCard()};
/* ook in Vooruitblik, boven de wat-als-rekenaar */
x3W('cashflow',()=>{const el=x2Box('cashflow','fcC',$('s17C')||undefined);if(el)el.innerHTML=fcCard()});
window.__mf&&Object.assign(window.__mf,{fcRun,fcIncStreams,fcYearlyExp,fcVarMonths,fcCard,x4Forecast:d=>x4Forecast(d),x4NextSalT:()=>x4NextSal()});
