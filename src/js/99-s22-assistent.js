/* ---------- Een assistent die eerst zelf rekent ----------
   Veelgestelde vragen beantwoordt de app exact op het toestel, met de motoren van de kerncijfers en de prognose.
   Alleen als dat niet lukt, gaat een kleine, vooraf zichtbare samenvatting naar Claude: totalen per categorie,
   vaste kosten en totalen per soort rekening, zonder rekeningnummers en zonder namen van privépersonen.
   De assistent wijzigt nooit iets. */

const AQ_MON=['januari','februari','maart','april','mei','juni','juli','augustus','september','oktober','november','december'];
const AQ_SYN={auto:['auto','wagen','brandstof','tanken','benzine','diesel','garage','autokeuring','keuring','verkeersbelasting','parkeren','autoverzekering','laadpaal','esso','shell','q8','lukoil','dats 24'],dieren:['dier','dierenarts','kat','katten','hond','honden','dierenvoeding','zooplus','tom & co','tom&co','aveve'],boodschappen:['boodschap','supermarkt','colruyt','delhaize','lidl','aldi','albert heijn','carrefour'],energie:['energie','elektriciteit','gas','water','engie','luminus','eneco','fluvius','totalenergies']};
const aqN=s=>normN(s||'');
/* periode uit de vraag */
function aqPeriod(q){const td=today(),y=+td.slice(0,4);let m;
 if(/vorige maand/.test(q)){const p=addM(curPer(),-1);const [s,e]=per(p);return{s,e:xAddD(e,-1),lbl:'vorige maand'}}
 if(/deze maand/.test(q)){const [s]=per(curPer());return{s,e:td,lbl:'deze maand'}}
 if(/vorig jaar/.test(q))return{s:`${y-1}-01-01`,e:`${y-1}-12-31`,lbl:String(y-1)};
 if(/dit jaar/.test(q))return{s:`${y}-01-01`,e:td,lbl:`${y} tot nu`};
 if((m=q.match(/\b(20\d\d)\b/)))return{s:`${m[1]}-01-01`,e:`${m[1]}-12-31`,lbl:m[1]};
 const mi=AQ_MON.findIndex(n=>new RegExp('\\b'+n+'\\b').test(q));if(mi>=0){let yy=y;if(mi+1>+td.slice(5,7))yy--;const mm=String(mi+1).padStart(2,'0');return{s:`${yy}-${mm}-01`,e:xAddD(addM(`${yy}-${mm}`,1)+'-01',-1),lbl:`${AQ_MON[mi]} ${yy}`}}
 return null}
/* onderwerp: categorieën en zoekwoorden */
function aqTopic(q){const m=q.match(/(?:aan|voor|kost(?:en|te)?|mijn|de|het)\s+(?:mijn\s+|de\s+|het\s+)?([a-zà-ÿ&' ]{3,30}?)(?:\s+(?:jaarlijks|per jaar|per maand|uitgegeven|betaald|gekost|in|dit|vorig|vorige|deze|sinds)\b|[?.!]|$)/);if(!m)return null;
 const w=m[1].trim().replace(/^(de|het|een)\s+/,'');if(!w||/^(geld|uitgaven|vaste kosten|cashflow|maand|jaar)$/.test(w))return null;const k=aqN(w);
 const syn=AQ_SYN[Object.keys(AQ_SYN).find(x=>k.includes(x)||x.includes(k))]||[k];
 const W=n=>' '+n+' ';const cats=S.cats.filter(c=>{const n=W(aqN(c.n));return syn.some(s=>{const z=aqN(s);return z.length>=3&&n.includes(' '+z)})||(k.length>=3&&n.includes(' '+k))});const ids=new Set(cats.map(c=>c.id));S.cats.forEach(c=>{if(c.p&&ids.has(c.p))ids.add(c.id)});
 return{w,ids,syn:syn.map(aqN)}}
const aqIn=(t,T)=>{if(T.ids.size)return T.ids.has(t.c);const txt=' '+aqN(titleOf(t)+' '+(t.x?Object.values(t.x).join(' '):''))+' ';return T.syn.some(s=>s.length>=3&&txt.includes(' '+s+' '))};
const aqOut=(s,e)=>S.tx.filter(t=>t.d>=s&&t.d<=e&&+t.a<0&&t.c!=='tr'&&t.c!=='set'&&catG(t.c)!=='spaar');
const aqRows=L=>L.slice(0,8).map(t=>`<div data-dtopen="${esc(t.id)}" style="cursor:pointer;display:flex;justify-content:space-between;gap:8px;font-size:13px;padding:1px 0"><span style="min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(dLbl(t.d))} · ${esc(titleOf(t))}</span><span>${esc(f2(+t.a))}</span></div>`).join('');
const aqMoSub=s=>subUit(s)?0:Math.abs(+s.a||0)*({m:12,k:4,j:1,w:52}[s.f]??12)/12;

const AQ=[
 /* waar meer uitgegeven */
 {re:/waar.*(meer|minder).*(uitgegeven|uitgeven)|wat.*(verschil|veranderd)/,run(q){const M=ckMonth();const all=[...new Set([...Object.keys(M.cur.top),...Object.keys(M.prev.top)])].map(k=>({k,d:(M.cur.top[k]||0)-(M.prev.top[k]||0),a:M.cur.top[k]||0,b:M.prev.top[k]||0})).filter(x=>Math.abs(x.d)>=5).sort((a,b)=>b.d-a.d);
  const up=all.filter(x=>x.d>0).slice(0,5),dn=all.filter(x=>x.d<0).slice(-3).reverse();
  return{h:`Deze maand ${f(M.cur.exp)} uitgegeven, vorige maand tot dezelfde dag ${f(M.prev.exp)} (${M.cur.exp>=M.prev.exp?'+':'−'}${f(Math.abs(M.cur.exp-M.prev.exp))}).`,b:(up.length?`<b>Meer:</b>`+up.map(x=>`<div style="font-size:14px">${esc(catName(x.k))}: ${f(x.a)} <span style="color:var(--pink)">(+${f(x.d)})</span></div>`).join(''):'')+(dn.length?`<b>Minder:</b>`+dn.map(x=>`<div style="font-size:14px">${esc(catName(x.k))}: ${f(x.a)} <span style="color:var(--green,#3ecf8e)">(−${f(-x.d)})</span></div>`).join(''):''),how:'Vergeleken tot op dezelfde dag van de maand, zonder overboekingen en sparen.'}}},
 /* duurste vaste kosten */
 {re:/abonnement/,run(){const L=S.sub.filter(s=>+s.a&&vkAbo(s)&&!subUit(s)).map(s=>({s,m:aqMoSub(s)})).sort((a,b)=>b.m-a.m);if(!L.length)return{h:'Je hebt nog geen abonnementen aangeduid bij Vaste kosten.',b:''};const tot=sum(L,x=>x.m);return{h:`Je ${L.length} abonnementen kosten samen ${f(tot)} per maand (${f(tot*12)} per jaar).`,b:L.slice(0,8).map(x=>`<div style="display:flex;justify-content:space-between;font-size:14px"><span>${esc(x.s.n)}</span><span>${f2(x.m)}/maand</span></div>`).join(''),how:'Alleen wat bij Vaste kosten als abonnement is aangeduid.'}}},
 {re:/(duurste|grootste|hoogste).*vaste|vaste kosten/,run(){const L=[...S.sub.filter(s=>+s.a&&!subUit(s)),...vkLen().filter(x=>!x.dub)].map(s=>({s,m:aqMoSub(s)})).sort((a,b)=>b.m-a.m);if(!L.length)return{h:'Je hebt nog geen vaste kosten ingevuld.',b:''};const tot=sum(L,x=>x.m);
  return{h:`Je vaste kosten zijn samen ${f(tot)} per maand (${f(tot*12)} per jaar).`,b:L.slice(0,8).map(x=>`<div style="display:flex;justify-content:space-between;font-size:14px"><span>${esc(x.s.n)}</span><span>${f2(x.m)}/maand · ${f(x.m*12)}/jaar</span></div>`).join(''),how:'Je vaste kosten, met je afbetalingen erbij; jaarlijkse en kwartaalbetalingen zijn omgerekend per maand.'}}},
 /* hoeveel gespaard */
 {re:/hoeveel.*(gespaard|overgehouden|opzij gezet)/,run(q){const P=aqPeriod(q)||{s:`${+today().slice(0,4)-1}-01-01`,e:`${+today().slice(0,4)-1}-12-31`,lbl:String(+today().slice(0,4)-1)};
  const T=S.tx.filter(t=>t.d>=P.s&&t.d<=P.e);let inc=0,exp=0,sav=0;T.forEach(t=>parts(t).forEach(x=>{if(x.c==='inc'||x.c==='div')inc+=x.a;else if(x.c==='tr'||x.c==='set'){}else if(catG(x.c)==='spaar')sav-=x.a;else exp-=x.a}));
  const left=inc-exp;if(!T.length)return{h:`Er staan geen verrichtingen van ${P.lbl} in de app.`,b:''};return{h:`In ${P.lbl} hield je ${f(left)} over: ${f(inc)} inkomsten min ${f(exp)} uitgaven.`,b:`<div style="font-size:14px">Daarvan expliciet gespaard of belegd (spaarcategorieën): ${f(sav)}.</div>`,how:'Overboekingen tussen je eigen rekeningen tellen niet mee als inkomen of uitgave.'}}},
 /* veilig opzij zetten */
 {re:/hoeveel.*(veilig|kan ik).*(opzij|sparen|spaar|beleggen|leggen)/,run(){const IS=fcIncStreams();const inc=sum(IS,s=>s.a);const fix=sum(S.sub.filter(s=>+s.a),aqMoSub);const VM=fcVarMonths();if(!inc||VM.length<3)return{h:'Daarvoor heeft de app minstens 3 maanden met inkomsten en uitgaven nodig.',b:''};
  const caut=FC_PCT(VM,0.75),norm=FC_PCT(VM,0.5),lo=Math.max(0,inc-fix-caut),hi=Math.max(0,inc-fix-norm);const avg=x9Avg(6),buf=kcBufVal(),nf=avg?buf/avg:0;
  return{h:`Ongeveer ${f(lo)} tot ${f(hi)} per maand.`,b:`<div style="font-size:14px">Terugkerend inkomen ${f(inc)} − vaste kosten ${f(fix)} − dagelijkse uitgaven ${f(caut)} (dure maand) tot ${f(norm)} (gewone maand).</div>${nf<3?`<div style="font-size:14px;margin-top:4px">⚠️ Je buffer dekt nu ${String(Math.floor(nf*10)/10).replace('.',',')} maanden; vul die eerst aan tot 3 maanden (nog ${f(Math.max(0,avg*3-buf))}).</div>`:''}`,how:'Premies (vakantiegeld, eindejaarspremie) tellen niet mee. Geen financieel advies.'}}},
 /* wat als uitgaven X% stijgen */
 {re:/(wat|hoe).*(als|gebeurt).*(uitgaven|kosten).*?(\d+)\s*%|(\d+)\s*%.*(meer|stijg).*(uitgaven|kosten)/,run(q){const p=+(q.match(/(\d+)\s*%/)||[])[1]/100||0.1;const R=fcRun(90);const fixM=sum(S.sub.filter(s=>+s.a),aqMoSub);const extraM=(R.pm.norm+fixM)*p;
  const end=h=>R.P[h][2]-extraM*h/30.44;const low=Math.min(...R.P.map((x,i)=>x[2]-extraM*i/30.44));
  return{h:`Dan geef je ongeveer ${f(extraM)} per maand meer uit.`,b:`<div style="font-size:14px">Over 30 dagen: ${f(end(30))} in plaats van ${f(R.P[30][2])}.<br>Over 90 dagen: ${f(end(90))} in plaats van ${f(R.P[90][2])}.<br>Laagste punt: ${f(low)}${low<0?' ⚠️ in het rood':''}.</div>`,how:`Normaal scenario van de prognose, met ${Math.round(p*100)}% meer op je dagelijkse uitgaven (${f(R.pm.norm)}/maand) en vaste kosten (${f(fixM)}/maand).`}}},
 /* hoeveel kost / uitgegeven aan X */
 {re:/(hoeveel|wat).*(kost|kosten|uitgegeven|uitgaf|betaald|gekost|gaf .*uit|geef .*uit)/,run(q){const T=aqTopic(q);if(!T)return null;const P=aqPeriod(q)||{s:xAddMo(today(),-12),e:today(),lbl:'de laatste 12 maanden'};const L=aqOut(P.s,P.e).filter(t=>aqIn(t,T)).sort((a,b)=>a.a-b.a);
  if(!L.length)return{h:`Geen uitgaven gevonden voor "${esc(T.w)}" in ${P.lbl}.`,b:'',how:`Gezocht in categorieën en omschrijvingen met: ${T.syn.slice(0,8).join(', ')}.`};const tot=-sum(L,t=>+t.a);const mo=Math.max(1,xDays(P.s,P.e)/30.44);
  const first=S.tx.reduce((m,t)=>t.d<m?t.d:m,'9999');const from=first>P.s?first:P.s;const mo2=Math.max(1,xDays(from,P.e)/30.44);
  return{h:`${T.w[0].toUpperCase()+T.w.slice(1)}: ${f(tot)} in ${P.lbl}${mo2>=2?` (gemiddeld ${f(tot/mo2)} per maand)`:''}.`,b:`<small class="mut">Grootste posten (${L.length} in totaal):</small>${aqRows(L)}<button class="lnk" data-dl="ids|${esc(T.w)}|${L.map(t=>t.id).join(',')}" style="margin-top:4px">Alle ${L.length} tonen en verbeteren ›</button>`,how:(T.ids.size?`Alle uitgaven in de categorieën ${[...T.ids].slice(0,5).map(catName).join(', ')}.`:`Gezocht in omschrijvingen met: ${T.syn.slice(0,8).join(', ')}.`)+(first>P.s?` Je gegevens beginnen pas op ${dLbl(first)}.`:'')}}}
,
 /* nettovermogen */
 {re:/vermogen|hoeveel (bezit ik|ben ik waard)/,run(){const B=kcBreak();return{h:`Je nettovermogen is ${f(B.net)}.`,b:`<div style="font-size:14px">${f(B.assets)} bezittingen − ${f(B.debt)} schulden. <button class="lnk" data-kcopen="1">Uitsplitsing</button></div>`,how:'Kinderrekeningen en rekeningen die je apart houdt tellen niet mee.'}}}
];
function aqLocal(q0){const q=String(q0||'').toLowerCase().trim();for(const r of AQ){if(r.re.test(q)){try{const a=r.run(q);if(a)return a}catch(e){console.warn('assistent',e)}}}return null}

/* samenvatting voor Claude: klein en zonder privénamen */
const AQ_BIZ=/\b(bv|nv|bvba|srl|sa|vzw|cv|comm\.?v|shop|store|market|bank|verzeker|energie|telecom|proximus|telenet|orange|base|colruyt|delhaize|lidl|aldi|carrefour|action|bol|amazon|zalando|ikea|kruidvat|apotheek|tankstation|garage|restaurant|frituur|bakker|slager|kapper|ziekenfonds|mutualiteit|fod|stad|gemeente|provincie|vlaams|federale)\b/i;
function aqPrivate(n){const s=String(n||'').trim();if(!s||AQ_BIZ.test(s)||/\d|[*_@]/.test(s))return false;return/^(dhr\.?|mevr\.?|mr\.?|mevrouw|meneer)?\s*[A-Za-zÀ-ÿ'’-]+(\s+[A-Za-zÀ-ÿ'’-]+){1,3}$/i.test(s)&&s.split(/\s+/).length<=4}
function aqContext(n){const ms=fcMonths(n||12),T={},P={};let pi=0;S.tx.forEach(t=>{const p=t.d.slice(0,7);if(!ms.includes(p)||t.c==='tr'||t.c==='set')return;parts(t).forEach(x=>{const c=x.c==='inc'?'Inkomen':catName(cat(x.c)?.p||x.c);T[p]=T[p]||{};T[p][c]=(T[p][c]||0)+x.a})});
 const cp={};S.tx.filter(t=>t.d>=ms[0]+'-01'&&+t.a<0&&t.c!=='tr').forEach(t=>{let n=titleOf(t);if(aqPrivate(n)){P[n]=P[n]||('Persoon '+String.fromCharCode(65+(pi++%26)));n=P[n]}cp[n]=(cp[n]||0)+(+t.a)});
 const top=Object.entries(cp).sort((a,b)=>a[1]-b[1]).slice(0,15).map(([k,v])=>`${k}: ${v.toFixed(0)}`);const B=kcBreak();
 return`Per maand en categorie (negatief = uitgave):\n${Object.entries(T).map(([p,o])=>p+': '+Object.entries(o).map(([c,v])=>`${c} ${v.toFixed(0)}`).join(', ')).join('\n')}\nGrootste tegenpartijen (${ms.length} maanden): ${top.join('; ')}\nVermogen per soort: ${Object.values(B.G).filter(g=>g.k!=='kind'&&g.k!=='apart').map(g=>`${KC_LBL[g.k]} ${g.v.toFixed(0)}`).join('; ')}; schulden ${B.debt.toFixed(0)}\nVaste kosten: ${S.sub.filter(s=>+s.a).map(s=>`${s.n} ${aqMoSub(s).toFixed(0)}/maand`).join('; ')}`}

/* kaart */
function aqCard(){return x2Card('💬 Stel een vraag over je geld',`<p class="mut" style="margin:0 0 6px;font-size:13px">Bv. "Waar gaf ik deze maand meer uit?", "Wat zijn mijn duurste vaste kosten?", "Hoeveel heb ik vorig jaar gespaard?", "Hoeveel kost mijn auto?", "Wat als mijn uitgaven met 10% stijgen?", "Hoeveel kan ik veilig opzijzetten?"</p>
 <div style="display:flex;gap:6px"><input id="aqI" placeholder="Je vraag" aria-label="Vraag over je geld" enterkeyhint="send"><button class="btn" id="aqB">Vraag</button></div><div id="aqA" aria-live="polite"></div>`)}
function aqAsk(q){const out=$('aqA');if(!out)return;if(!q){toast('Typ eerst een vraag');return}const a=aqLocal(q);
 if(a){out.innerHTML=`<div style="margin-top:8px"><p style="margin:0 0 4px;font-size:16px"><b>${a.h}</b></p>${a.b||''}${a.how?`<p class="mut" style="font-size:12px;margin:6px 0 0">📱 Berekend op je toestel. ${esc(a.how)}</p>`:'<p class="mut" style="font-size:12px;margin:6px 0 0">📱 Berekend op je toestel.</p>'}</div>`;return}
 const ctx=aqContext();const can=typeof x32On==='function'&&x32On();
 out.innerHTML=`<div style="margin-top:8px"><p style="margin:0 0 4px">De app kan deze vraag niet zelf uitrekenen.</p>${can?`<details style="font-size:13px"><summary>Wat er naar Claude gaat (${ctx.length} tekens)</summary><pre style="white-space:pre-wrap;font-size:11px;max-height:220px;overflow:auto">${esc(ctx)}</pre><small class="mut">Geen rekeningnummers, geen saldo per rekening, privépersonen vervangen door "Persoon A, B…".</small></details><div class="btns" style="margin-top:6px"><button class="btn" id="aqSend">Vraag het aan Claude</button></div>`:'<p class="mut" style="font-size:13px;margin:0">Met een Claude-sleutel (Instellingen) kan je zo\'n vraag aan Claude stellen.</p>'}</div>`;
 const b=$('aqSend');if(b)b.onclick=async()=>{b.disabled=true;b.textContent='Claude denkt na…';try{const r=await x32Text(`Beantwoord de vraag van de gebruiker over zijn eigen financiën, kort en concreet, in het Nederlands (Vlaams), met bedragen uit de gegevens hieronder. Staat het antwoord er niet in, zeg dat dan. Geef geen beleggings- of fiscaal advies.\nVraag: ${q}\n\n${ctx}`,{maxTokens:1200});out.innerHTML=`<div style="margin-top:8px">${x32Md(r)}<p class="mut" style="font-size:12px;margin:6px 0 0">🤖 Antwoord van Claude op basis van de samenvatting hierboven.</p></div>`}catch(e){out.innerHTML=`<p class="neg">${esc(typeof x32Err==='function'?x32Err(e):String(e))}</p>`}}}
document.addEventListener('click',e=>{if(e.target.id==='aqB')aqAsk(($('aqI')?.value||'').trim())});
document.addEventListener('keydown',e=>{if(e.target.id==='aqI'&&e.key==='Enter')aqAsk(e.target.value.trim())});
/* de oude Claude-vraagkaart maakt plaats voor deze, die ook zonder sleutel werkt */
x32QCard=function(){return''};
/* ook de maandbrief en andere Claude-vragen krijgen voortaan deze beperkte samenvatting */
x32Data=function(months){return aqContext(months)};
x3W('inzichten',()=>{const el=x2Box('inzichten','aqC');if(el&&!el.querySelector('#aqI'))el.innerHTML=aqCard()});
window.__mf&&Object.assign(window.__mf,{aqLocal,aqContext,aqPrivate,aqPeriod,aqTopic});
