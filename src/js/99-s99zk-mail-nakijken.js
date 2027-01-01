/* ---------- facturen uit mail: eerst lezen, dan overzicht, dan pas bewaren ----------
   Bij het ophalen kiest de app zelf welke mails een factuur kunnen zijn; er gaat dan nog niets naar Claude. Die mails wachten op een lijst.
   Pas als jij ze nakijkt, haalt de app de bijlagen op, leest Claude ze (elke mail één keer) en krijg je hetzelfde overzicht als bij een gekozen pdf. */
const MQ={w:{},busy:0,stop:0,re:0},MQ_N=12;
function mqOn(){return!!(window.Android&&window.Android.mailDoc)&&!S.demo}
const mqKey=m=>String(hid(String(m.id||(m.from+'|'+m.subj+'|'+m.date))));
const MQ_W=/factuur|invoice|receipt|ontvangstbewijs|betaalbewijs|aanrekening|afrekening|creditnota|credit note|betaalverzoek|vervaldag|aanmaning|(?:uw|je|jouw|nieuwe|openstaande) rekening|rekening (?:nr|nummer|van)|te betalen|premie|aanslagbiljet|kostennota|facture|rechnung|doccle/i;
const mqBij=m=>(m.pn||[]).some(n=>/\.xml$/i.test(n)||/fact|invoice|inv[-_ \d]|rekening|receipt|creditn|aanslag|afrek|kostennota|nota/i.test(n));
/* een kanshebber: geen bank, geen reclame, en er is iets te lezen: een bijlage of een bedrag */
function mqCand(m){const t=String(m.subj||'')+'\n'+String(m.text||'').slice(0,12000),j=mlJunk(m);if(j==='bank'||(j&&!mqBij(m)))return false;if(mqBij(m))return true;if(!MQ_W.test(t))return false;return((m.pn||[]).length>0&&MQ_W.test(String(m.subj||'')+' '+String(m.text||'').slice(0,1500)))||/(?:€|eur)\s?\d|\d[.,]\d{2}\s?(?:€|eur)/i.test(t)&&(ML_TX.test(t)||ML_TXS.test(String(m.subj||'')))}
function mqPush(m){if(!m||!m.id)return false;const Q=S.cfg.mq=S.cfg.mq||[],D=S.cfg.mqD=S.cfg.mqD||[],k=mqKey(m);if(Q.some(q=>q.k===k)||D.includes(k))return false;Q.push({k,id:String(m.id),f:String(m.from||'').slice(0,120),s:String(m.subj||'').slice(0,140),d:/^\d{4}-\d{2}-\d{2}/.test(m.date||'')?m.date.slice(0,10):today(),pn:(m.pn||[]).slice(0,6)});Q.sort((a,b)=>a.d<b.d?1:-1);if(Q.length>400)Q.length=400;return true}
/* een nauwkeurig gelezen factuur van die afzender en dag: niet nog eens betalen om ze te lezen */
function mqHeb(m){const n=normN(x3Shop(m.from)).split(' ')[0],d=String(m.date||'').slice(0,10);return n.length>2&&plOf('inv').some(i=>(i.ai0||i.r)&&normN(i.lev).includes(n)&&Math.abs(xDays(i.d,d))<=5)}
function mqMeld(){const n=(S.cfg.mq||[]).length;if(n)x2Notify('mailq'+today(),`${nkN(n,'mail','mails')} met misschien een factuur`,'Kijk ze na, dan pas wordt er iets bewaard.')}
/* vroegere mails opnieuw bekijken: alleen kiezen wat op een factuur lijkt, de rest is al verwerkt */
{const _mi=x3MailIngest;x3MailIngest=function(list){if(!MQ.re||!mqOn()||!Array.isArray(list))return _mi.apply(this,arguments);let n=0;list.forEach(m=>{delete m.pdf;if(m.xml){delete m.xml}if(mqCand(m)&&!mqHeb(m)&&mqPush(m))n++});if(n)mark('cfg');MQ.n=(MQ.n||0)+n;return{n:0,inv:0,ord:0,lot:0,dou:0}}}
{const _m=window.__mail;window.__mail=function(){const re=MQ.re;try{return _m.apply(this,arguments)}finally{if(re){MQ.re=0;toast(MQ.n?`${nkN(MQ.n,'mail','mails')} erbij om na te kijken`:'Geen andere mails met een factuur gevonden');MQ.n=0}mqPaint()}}}
/* ---- ophalen ---- */
window.__mailD=(ok,j,id)=>{const w=MQ.w[id];if(!w)return;delete MQ.w[id];let o=null;try{o=ok?JSON.parse(j):null}catch(e){}o?w.ok(o):w.no(new Error(String(j||'ophalen lukte niet').slice(0,120)))};
function mqGet(id){return new Promise((ok,no)=>{MQ.w[id]={ok,no};setTimeout(()=>{if(MQ.w[id]){delete MQ.w[id];no(new Error('je mailbox antwoordt niet'))}},90000);try{window.Android.mailDoc(id)}catch(e){delete MQ.w[id];no(e)}})}
const mqU=b=>Uint8Array.from(atob(b),c=>c.charCodeAt(0)),mqNm=s=>String(s||'').replace(/[^\p{L}\d ._-]+/gu,' ').replace(/\s+/g,' ').trim();
/* wat er te lezen valt: het elektronische bestand is exact, dan de pdf, en anders de mail zelf */
async function mqFiles(q){const o=await mqGet(q.id),wie=mqNm(x3Shop(q.f)),F=[],zet=(f,n)=>{f.mail=q.k;f.mn=n;F.push(f)};
 for(const x of o.xml||[])try{const u=mqU(x.b),p=ublParse(new TextDecoder().decode(u));if(p&&p.a)zet(new File([u],`${wie} ${q.d} ${mqNm(x.n)}`,{type:'text/xml'}),x.n)}catch(e){}
 if(F.length)return F;const P=(o.pdf||[]),goed=P.filter(p=>!/voorwaarden|\bterms|conditions|privacy|herroep|retourform|brochure|folder|handleiding|manual/i.test(p.n));
 for(const p of(goed.length?goed:P).slice(0,3))zet(new File([mqU(p.b)],`${wie} ${q.d} ${mqNm(p.n).replace(/\.pdf$/i,'')}.pdf`,{type:'application/pdf'}),p.n);
 if(!F.length){const t=String(o.b||'').replace(/https?:\/\/\S+/g,' ').replace(/[ \t]+/g,' ').replace(/\n\s*\n+/g,'\n').trim(),f=new File([t],`${wie} ${q.d} ${mqNm(q.s)}`.slice(0,90)+'.txt',{type:'text/plain'});f.txt=`Van: ${q.f}\nOnderwerp: ${q.s}\nDatum van de mail: ${q.d}\n\n${t.slice(0,20000)}`;zet(f,'mail')}return F}
/* ---- lezen; het antwoord blijft bij de mail bewaard, zodat een tweede keer nakijken niets kost ---- */
async function mqLees(q,f){if(/\.xml$/i.test(f.name))return;const oud=q.j&&q.j[f.mn];if(oud){const T=f.txt?f.txt.split('\n'):(await pdfLines(await f.arrayBuffer())).filter(l=>l!=='<<pagina>>');CF.R.set(f,Promise.resolve({j:oud,T}));return}
 if(!cfOn()){CF.R.set(f,Promise.resolve(null));return}
 if(f.txt){let j=null;try{j=await Promise.race([sampleFn.json(cfPrompt('')+'\nDit is een e-mail. Is het geen factuur, aanrekening, ontvangstbewijs of officieel document, maar bijvoorbeeld reclame, een bestelbevestiging zonder betaalbewijs of een verzendbericht, kies dan soort "anders".\n---\n'+f.txt,{maxTokens:8000,model:'claude-sonnet-5-6',onlyClaude:1,cache:false}),new Promise((_,no)=>setTimeout(()=>no(new Error('geen antwoord')),120000))])}catch(e){CF.err=e&&(e.message||e.code)||'onbekende fout'}
  if(Array.isArray(j))j=j[0];if(j&&j.soort)j.soort=String(j.soort).toLowerCase().trim().replace(/\s+/g,'_');CF.R.set(f,Promise.resolve(j&&j.soort?{j,T:f.txt.split('\n')}:null))}else await cfFetch(f);
 const c=await CF.R.get(f);if(c)q.j={...(q.j||{}),[f.mn]:c.j}}
/* zonder Claude: de vaste regels op de tekst van de mail, en ook die vragen nu eerst bevestiging */
function mqRegel(f){const t=f.txt,a=x3Tot(t);if(!a||!ML_TX.test(t))return'Geen factuur herkend';const due=t.match(/(?:vervaldag|vervaldatum|uiterlijk|te betalen voor|due date)\s*:?\s*(\d{2})[\/.-](\d{2})[\/.-](\d{4})/i),q=(S.cfg.mq||[]).find(x=>x.k===f.mail)||{},nr=(t.match(/(?:factuur|invoice)\s*(?:nr\.?|nummer|number|no\.?|#)?\s*[:#]?\s*((?=[A-Z0-9-]*\d)[A-Z0-9][A-Z0-9-]{4,24})/i)||[])[1]||'';if(CO.it)CO.it.why='Alleen de mailtekst is gelezen, zonder Claude.';
 const r=invSave({lev:x3Shop(q.f),a,d:q.d||today(),nr,due:due?`${due[3]}-${due[2]}-${due[1]}`:'',ogm:cfOgm((t.match(/\+\+\+\s?\d{3}\/\d{4}\/\d{5}\s?\+\+\+/)||[])[0]),dom:/domicili[eë]ring|automatisch afgehouden/i.test(t)},'mail');return r?r.dup?`Factuur van ${r.inv.lev} (${f2(r.inv.a)}) stond er al`:`Factuur van ${r.inv.lev}: ${f2(r.inv.a)}`:'Geen factuur herkend'}
async function mqExec(f){if(!f.txt)return coMulti(f);const r=await cfRead(f);toast(r?r.msg:mqRegel(f))}
const MQ_NIET=/^(anders|bestelling|bankuittreksel|effecten)$/;
/* ---- nakijken ---- */
async function mqRun(L){if(MQ.busy)return;L=(L||(S.cfg.mq||[])).slice(0,MQ_N);if(!L.length)return;if(navigator.onLine===false){toast('Geen internet. De mails blijven op de lijst staan.');return}
 MQ.busy=1;MQ.stop=0;const F=[],leeg=[],fout=[];let n=0;await coWacht();const zeg=()=>{const e=$('mqP');if(e)e.innerHTML=`Mail ${Math.min(n+1,L.length)} van ${L.length}${x2Bar(n,L.length)}`};
 x32Sheet('Mails lezen','<p id="mqP" role="status"></p>',[['coStop','Annuleren','ghost']]);$('coStop').onclick=()=>x32Close();zeg();
 try{const wacht=[...L],een=async()=>{for(let q;(q=wacht.shift())&&$('coStop');){try{const X=await mqFiles(q);const G=[];for(const f of X){if(!$('coStop'))return;await mqLees(q,f);const c=await(CF.R.get(f)||null);if(!(c&&MQ_NIET.test(c.j.soort)))G.push(f)}delete q.e;G.length?F.push(...G):leeg.push(q)}catch(e){q.e=String(e&&e.message||e).slice(0,120);fout.push(q)}n++;zeg()}};
  await Promise.all([een(),een(),een()]);mark('cfg');if(!$('coStop')){toast('Gestopt, er is niets bewaard');return}x32Close();
  const weg=Q=>{const K=new Set(Q.map(q=>q.k));S.cfg.mq=(S.cfg.mq||[]).filter(q=>!K.has(q.k));S.cfg.mqD=[...(S.cfg.mqD||[]),...K].slice(-3000);mark('cfg')};
  F.sort((a,b)=>L.findIndex(q=>q.k===a.mail)-L.findIndex(q=>q.k===b.mail));weg(leeg);const r=F.length?await coFlow(F,mqExec,null):{ok:0};if(!r.stop)weg(L.filter(q=>!leeg.includes(q)&&!fout.includes(q)));
  if(!F.length||(!r.stop&&!r.ok&&!r.dup))toast(fout.length?`${nkN(fout.length,'mail','mails')} kon ik niet ophalen: ${fout[0].e}`:`Geen facturen gevonden in ${nkN(L.length,'mail','mails')}`)}
 catch(e){console.warn(e);toast('Mails nakijken lukte niet: '+String(e&&e.message||e).slice(0,100))}finally{MQ.busy=0;if($('x32W')&&$('coStop'))x32Close();mqPaint()}}
/* ---- kaartje bij Importen ---- */
const mqKost=n=>f2(Math.max(.05,n*.05));
function mqCard(){const Q=S.cfg.mq||[],n=Math.min(Q.length,MQ_N),nw=Q.slice(0,n).filter(q=>!q.j).length;if(!mqOn()||(!Q.length&&!S.cfg.mailAt))return'';
 return x2Card('📬 Mails om na te kijken',Q.length?`<p style="margin:0 0 8px">${nkN(Q.length,'mail lijkt','mails lijken')} op een factuur. Er is nog niets bewaard.</p><div class="btns" style="margin:0 0 8px"><button class="btn" id="mqGo" style="min-height:44px">${Q.length>n?`Eerste ${n} nakijken`:n===1?'Nakijken':`Alle ${n} nakijken`}</button></div><p class="mut" style="font-size:14px;margin:0 0 8px">${cfOn()?nw?`Claude leest ze dan, dat kost hooguit ongeveer ${mqKost(nw)}.`:'Claude las deze al, dit kost niets meer.':'Claude staat uit of heeft geen sleutel, dus de app leest ze zelf.'}</p><details><summary style="padding:11px 0;cursor:pointer">Welke mails?</summary>${Q.slice(0,60).map(q=>`<div style="display:grid;grid-template-columns:minmax(0,1fr) auto;gap:10px;align-items:center;border-top:1px solid var(--line);padding:8px 0"><span style="overflow-wrap:anywhere">${esc(q.s||'(geen onderwerp)')}<br><small class="mut">${esc(x3Shop(q.f))}, ${esc(dLbl(q.d))}${q.pn&&q.pn.length?', '+nkN(q.pn.length,'bijlage','bijlagen'):''}</small>${q.e?`<br><small class="neg">Niet opgehaald: ${esc(q.e)}</small>`:''}</span><button class="btn ghost" data-mqx="${esc(q.k)}" style="min-height:44px">Weglaten</button></div>`).join('')}${Q.length>60?`<p class="mut">En nog ${Q.length-60}.</p>`:''}</details>`:'<p style="margin:0">Geen mails die wachten.</p>')
  .replace(/<\/div>\s*$/,`<button class="lnk" id="mqRe" style="min-height:44px;text-align:left">Mails van het laatste jaar opnieuw bekijken</button></div>`)}
function mqPaint(){const e=$('mqC');if(!e)return;const o=e.querySelector('details')?.open;e.innerHTML=mqCard();if(o&&e.querySelector('details'))e.querySelector('details').open=true}
{const _r=rHub;rHub=function(){const r=_r.apply(this,arguments);if(S.demo||dhT!=='h')return r;const t=$('imTop');if(t&&!$('mqC')){const d=document.createElement('div');d.id='mqC';d.style.marginBottom='16px';t.after(d);try{d.innerHTML=mqCard()}catch(e){console.warn(e)}}return r}}
document.addEventListener('click',e=>{const t=e.target;if(t.id==='mqGo'){mqRun();return}if(t.id==='mqRe'){if(x3MailBusy||MQ.busy){toast('Er loopt al een zoektocht in je mail');return}MQ.re=1;MQ.n=0;x33Start(365);if(!x3MailBusy)MQ.re=0;else toast('Je mail wordt doorzocht. Dit kan even duren.');return}
 const x=t.closest&&t.closest('[data-mqx]');if(x){const q=(S.cfg.mq||[]).find(q=>q.k===x.dataset.mqx);if(!q)return;S.cfg.mq=S.cfg.mq.filter(y=>y!==q);S.cfg.mqD=[...(S.cfg.mqD||[]),q.k].slice(-3000);mark('cfg');mqPaint();toast('Mail weggelaten',()=>{S.cfg.mqD=S.cfg.mqD.filter(k=>k!==q.k);S.cfg.mq.push(q);S.cfg.mq.sort((a,b)=>a.d<b.d?1:-1);mark('cfg');mqPaint()})}});
X10V.mailq=['datahub','Mails om na te kijken'];if(!X10P.includes('mailq'))X10P.unshift('mailq');
{const _go=x10Go;x10Go=function(v,k){if(v==='datahub'&&/mails om na te kijken/i.test(k||'')){const ib=$('x6Inbox');if(ib)ib.hidden=true;dhT='h';if(view==='datahub')rHub();nvgGoTo('datahub','Mails om na te kijken');return}return _go.apply(this,arguments)}}
{const _s=ndSolved;ndSolved=function(x){if(/^mailq/.test(String(x&&x.k)))return!(S.cfg.mq||[]).length;return _s.apply(this,arguments)}}
window.__mf&&Object.assign(window.__mf,{MQ,mqOn,mqCand,mqPush,mqRun,mqCard,mqIn:l=>x3MailIngest(l)});
