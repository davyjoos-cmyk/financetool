/* ---------- kassatickets van delhaize.be: zelf aanmelden, de app leest mee met de antwoorden van de website ----------
   De website heeft geen gedocumenteerde API. Daarom staan hier geen vaste adressen: x40Vang vangt de JSON- en pdf-antwoorden op
   die de site zelf ophaalt, en x40Lees herkent een ticket aan de inhoud (datum + totaal + artikelen). */
function x40Vang(mode){
 if(window.__mfVang)return;
 const L=[],SEEN=new Set(),REC=[],TPL=new Map(),FULL=new Set();let bezig=false,nZ=0,stopte=false;
 const send=o=>{if(o.z)nZ++;if(mode==='apk'){try{window.mfVang.postMessage(JSON.stringify(o))}catch(e){}}else if(!/^(p|s|klaar|leeg)$/.test(o.t)){L.push(o);knop()}};
 const BON=/receipt|ticket|kassa/i,GEZ=new Set();
 /* menu's, teksten en instellingen van de site zelf weglaten */
 const kaal=t=>{if(!/"(messageBundle|featureConfigurations|pageProps)"/.test(t))return t;try{return JSON.stringify(JSON.parse(t),(k,v)=>k==='messageBundle'||k==='featureConfigurations'||(k==='page'&&v&&typeof v==='object'&&v.page&&v.links)?undefined:v)}catch(e){return t}};
 const opVan=rq=>{let o='';try{o=new URL(rq.u,location.href).searchParams.get('operationName')||''}catch(e){}if(!o&&typeof rq.b==='string')o=(rq.b.match(/"operationName"\s*:\s*"(\w{1,80})"/)||[])[1]||'';return/^\w{1,80}$/.test(o)?o:''};
 const NIET=/\/(login|log-in|signin|sign-in|logout|oauth2?|token|auth|session|password|captcha)(\/|$)/i,WEL=/receipt|ticket|purchase|aankoop|transaction|basket|kassa/i;
 const DAT=/\b(19|20)\d{2}-?[01]\d-?[0-3]\d|\b[0-3]?\d[\/.-][01]?\d[\/.-](19|20)\d{2}\b|\b1[4-9]\d{8}(\d{3})?\b/;
 const scal=o=>{const r={};Object.keys(o).forEach(k=>{const v=o[k];if((typeof v==='string'||typeof v==='number')&&String(v).length>=4&&String(v).length<=200)r[k]=String(v)});return r};
 /* lijsten waarvan elk element een datum en een eigen nummer heeft: daar staan de andere tickets in */
 const lijsten=v=>{if(Array.isArray(v)){const E=v.filter(x=>x&&typeof x==='object'&&!Array.isArray(x)).map(scal);if(E.length>1&&E.every(e=>Object.values(e).some(s=>DAT.test(s)))){const ks=Object.keys(E[0]).filter(k=>/id$|number|nummer|code|key|ref|barcode|ticket|receipt/i.test(k)&&E.every(e=>e[k]&&e[k].length>=5)&&new Set(E.map(e=>e[k])).size===E.length);if(ks.length)REC.push({ks,E})}v.forEach(lijsten)}else if(v&&typeof v==='object')Object.values(v).forEach(lijsten)};
 const enc=encodeURIComponent;
 const leer=rq=>{if(!/^(GET|POST)$/.test(rq.m)||/\bmutation\b/i.test(rq.b||'')||(rq.b&&typeof rq.b!=='string'))return;const hay=rq.u+'\n'+(rq.b||'');
  REC.forEach((R,g)=>R.E.forEach(e=>R.ks.forEach(k=>{const v=e[k];if(!hay.includes(v)&&!hay.includes(enc(v)))return;const key=g+'|'+k;FULL.add(key+'|'+v);if(!TPL.has(key))TPL.set(key,{rq,e,k,R,key})})))};
 const b64=b=>new Promise((res,rej)=>{const r=new FileReader();r.onload=()=>res(String(r.result).split(',')[1]||'');r.onerror=rej;r.readAsDataURL(b)});
 const zie=async(rq,res,nieuw)=>{let p;try{p=new URL(rq.u,location.href)}catch(e){return}if(NIET.test(p.pathname))return;const ct=res.headers.get('content-type')||'',op=opVan(rq);
  /* alleen welke vraag de site stelde, niet het antwoord: helpt als er niets herkend wordt */
  {const g=p.host+p.pathname+'|'+op+'|'+res.status;if(/(^|\.)delhaize\.be$/.test(p.hostname)&&!/\.(js|css|svg|png|jpe?g|webp|woff2?)$/i.test(p.pathname)&&!GEZ.has(g)&&GEZ.size<150){GEZ.add(g);send({t:'k',u:p.host+p.pathname,op,m:rq.m,s:res.status,ct:ct.split(';')[0]})}}
  if(!res.ok)return;
  if(/pdf/i.test(ct)){if(nieuw)leer(rq);const b=await res.blob();if(b.size<4e6)send({t:'pdf',u:p.pathname,op,z:1,b:await b64(b)});return}
  if(!/json/i.test(ct))return;const t=kaal(await res.text());if(t.length<60||t.length>6e6)return;if(nieuw)leer(rq);
  const z=BON.test(p.pathname+' '+op);if(!z&&(!WEL.test(p.href+' '+(rq.b||'')+' '+t)||!DAT.test(t))||SEEN.has(t))return;SEEN.add(t);if(nieuw)try{lijsten(JSON.parse(t))}catch(e){}send({t:'r',u:p.host+p.pathname,op,...(z||/receipt|kass?aticket|kasticket/i.test(t)?{z:1}:{}),b:t})};
 const hd=h=>{const o={};try{new Headers(h||{}).forEach((v,k)=>o[k]=v)}catch(e){}return o};
 const of=window.fetch;
 window.fetch=async function(i,init){const R=typeof Request!=='undefined'&&i instanceof Request?i:null;let body=init&&init.body;if(R&&body==null&&!/^(GET|HEAD)$/.test(R.method)){try{body=await R.clone().text()}catch(e){}}
  const r=await of.apply(this,arguments);try{const rq={u:R?R.url:new URL(String(i),location.href).href,m:String((init&&init.method)||(R&&R.method)||'GET').toUpperCase(),h:hd((init&&init.headers)||(R&&R.headers)),b:body,c:(init&&init.credentials)||(R&&R.credentials)||'same-origin'};zie(rq,r.clone(),true).catch(()=>{})}catch(e){}return r};
 const X=XMLHttpRequest.prototype,xo=X.open,xs=X.send,xh=X.setRequestHeader;
 X.open=function(m,u){this.__mf={m:String(m).toUpperCase(),u:new URL(String(u),location.href).href,h:{}};return xo.apply(this,arguments)};
 X.setRequestHeader=function(k,v){if(this.__mf)this.__mf.h[k]=v;return xh.apply(this,arguments)};
 X.send=function(b){const q=this.__mf;if(q)this.addEventListener('load',()=>{try{q.b=b;q.c=this.withCredentials?'include':'same-origin';const ty=this.responseType;const body=ty===''||ty==='text'?this.responseText:ty==='json'?JSON.stringify(this.response):this.response;if(body==null||this.status<200||this.status>=300)return;zie(q,new Response(body,{status:200,headers:{'content-type':this.getResponseHeader('content-type')||''}}),true).catch(()=>{})}catch(e){}});return xs.apply(this,arguments)};
 const inPag=()=>{document.querySelectorAll('script[type="application/json"]').forEach(s=>{const t=kaal(s.textContent||'');if(t.length>60&&t.length<6e6&&WEL.test(t)&&DAT.test(t)&&!SEEN.has(t)){SEEN.add(t);try{lijsten(JSON.parse(t));send({t:'r',u:location.host+location.pathname,b:t})}catch(e){}}})};
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',inPag);else inPag();
 /* de andere tickets op dezelfde manier opvragen als het ticket dat je zelf opende; rustig, een voor een */
 const alles=async prog=>{if(bezig)return 0;bezig=true;let n=0;try{const W=[];TPL.forEach(T=>T.R.E.forEach(e=>{const id=T.key+'|'+e[T.k];if(!FULL.has(id))W.push({T,e,id})}));const M=W.slice(0,150);
  for(const w of M){const wis=s=>{if(!s)return s;Object.keys(w.T.e).filter(k=>w.e[k]&&w.e[k]!==w.T.e[k]).sort((a,b)=>w.T.e[b].length-w.T.e[a].length).forEach(k=>{s=s.split(enc(w.T.e[k])).join(enc(w.e[k])).split(w.T.e[k]).join(w.e[k])});return s};
   const q={...w.T.rq,u:wis(w.T.rq.u),b:wis(w.T.rq.b)};const o={method:q.m,headers:q.h,credentials:q.c};if(q.m==='POST'&&q.b!=null)o.body=q.b;
   let r=null;try{r=await of.call(window,q.u,o)}catch(e){}if(r&&(r.status===401||r.status===403||r.status===429)){stopte=true;break}if(r&&r.ok){FULL.add(w.id);await zie(q,r,false).catch(()=>{});n++}if(prog)prog(n,M.length);await new Promise(z=>setTimeout(z,400))}}finally{bezig=false}return n};
 /* het adres van de ticketpagina staat in de gegevens van de site */
 const naar=()=>{let u='';document.querySelectorAll('script[type="application/json"]').forEach(s=>{const m=(s.textContent||'').match(/"digitalReceiptsPage"\s*:\s*("[^"]{2,200}")/);if(m)try{u=JSON.parse(m[1])}catch(e){}});let d=null;try{d=new URL(u,location.origin)}catch(e){}if(!u||!d||d.protocol!=='https:'||!/(^|\.)delhaize\.be$/.test(d.hostname))return 0;location.href=d.href;return 1};
 /* --- de lijst zelf aflopen: maanden openklappen, één ticket openen en zo nodig ook de rest --- */
 const rust=ms=>new Promise(z=>setTimeout(z,ms)),wacht=async(fn,ms)=>{for(let t=0;t<ms;t+=150){if(fn())return true;await rust(150)}return false};
 const DD=/[0-3]?\d\/[01]?\d\/20\d{2}/g,EUR=/€\s?\d|\d\s?€/,KL='a[href],button,[role="button"]',MND=/^\s*(januari|februari|maart|april|mei|juni|juli|augustus|september|oktober|november|december|janvier|février|mars|avril|juin|juillet|août|septembre|octobre|novembre|décembre)\s+20\d{2}\s*$/i;
 const hoofd=()=>document.querySelector('main')||document.body,zicht=e=>e.getClientRects().length>0;
 /* een rij is het kleinste blok met precies één datum en een bedrag */
 const rijen=()=>{const C=[...hoofd().querySelectorAll('a,button,li,article,div,[role="button"]')].filter(e=>{const t=e.textContent||'';return t.length<250&&EUR.test(t)&&(t.match(DD)||[]).length===1&&zicht(e)});const S=new Set(C),weg=new Set();C.forEach(e=>{for(let p=e.parentElement;p;p=p.parentElement)if(S.has(p))weg.add(p)});const tel={};return C.filter(e=>!weg.has(e)).map(e=>{const k=e.textContent.replace(/\s+/g,' ').trim();tel[k]=(tel[k]||0)+1;return{e,k:k+'#'+tel[k]}})};
 const doel=e=>{const c=e.closest(KL);if(c)return c;const H=hoofd();/* nooit buiten het blok van dit ene ticket klikken */for(let p=e,i=0;p&&p!==H&&p!==document.body&&i<4&&(p.textContent||'').length<250&&((p.textContent||'').match(DD)||[]).length===1;p=p.parentElement,i++){const q=[...p.querySelectorAll(KL)].find(x=>!MND.test(x.textContent||''));if(q)return q}return e};
 const openMaanden=async()=>{const K=()=>{const A=[...hoofd().querySelectorAll('button,[role="button"],summary,h2,h3,h4')].filter(e=>MND.test(e.textContent||'')&&zicht(e));const m=new Map();A.forEach(e=>{const k=e.textContent.trim().toLowerCase(),b=e.closest('button,[role="button"],summary')||e.querySelector('button,[role="button"]')||e;if(!m.has(k))m.set(k,b)});return m};
  const gedaan=new Set();for(let r=0;r<60;r++){const w=[...K()].find(([k])=>!gedaan.has(k));if(!w)break;gedaan.add(w[0]);const b=w[1],a=(b.closest('[aria-expanded]')||b).getAttribute('aria-expanded');if(a==='true')continue;const n=rijen().length;send({t:'s',v:'Maand openen: '+w[0]});b.click();await wacht(()=>rijen().length!==n,a==='false'?4000:1500);if(rijen().length<n){b.click();await wacht(()=>rijen().length>=n,2000)}}};
 const klik=async r=>{const n=nZ;doel(r.e).click();const ok=await wacht(()=>nZ>n,8000);await rust(500);return ok};
 const terug=async u=>{if(location.href!==u){history.back();await wacht(()=>location.href===u&&rijen().length>0,8000);await rust(300)}else{const d=[...document.querySelectorAll('[role="dialog"]')].find(zicht);if(d){const x=[...d.querySelectorAll('button')].find(b=>/sluit|fermer|close/i.test((b.getAttribute('aria-label')||'')+b.textContent));if(x)x.click();else document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));await rust(400)}}};
 let loopt=false;const alleTickets=async()=>{if(loopt)return 0;loopt=true;const prog=(a,b)=>send({t:'p',n:a,m:b});const wo=window.open;/* opent de site een ticket in een nieuw venster, lees dat adres dan gewoon in */
  window.open=u=>{try{const x=new URL(String(u),location.href);if(x.protocol==='https:'&&/(^|\.)delhaize\.be$/.test(x.hostname))window.fetch(x.href,{credentials:'include'})}catch(e){}return null};
  try{let R=rijen();if(R.length){await openMaanden();R=rijen()}const u=location.href,gehad=new Set();
   if(!TPL.size&&R.length){send({t:'s',v:`${R.length} tickets gevonden, eerste openen…`});gehad.add(R[0].k);await klik(R[0])}
   let n=TPL.size?await alles(prog):0;
   if(!n&&!stopte&&R.length>1){const M=Math.min(R.length,150);await terug(u);for(let i=0;i<M;i++){let r=rijen().find(x=>!gehad.has(x.k));if(!r){await openMaanden();r=rijen().find(x=>!gehad.has(x.k))}if(!r)break;gehad.add(r.k);prog(gehad.size,M);if(await klik(r))n++;await terug(u)}}
   return n}finally{window.open=wo;loopt=false}};
 window.__mfVang={alles,naar,alleTickets,L,klaar:async()=>{if(!nZ&&!rijen().length){send({t:'leeg'});return 0}let n=0;try{n=await alleTickets()}catch(e){}send({t:'klaar',n});return n}};
 /* op de computer: een knop om alles als bestand te bewaren */
 let kn=null;function knop(){if(mode==='apk'||!document.body)return;if(!kn){kn=document.createElement('button');kn.type='button';kn.style.cssText='position:fixed;right:16px;bottom:16px;z-index:2147483647;padding:14px 18px;border:0;border-radius:12px;background:#0a2540;color:#fff;font:600 15px system-ui;cursor:pointer';kn.onclick=async()=>{kn.disabled=true;kn.textContent='Tickets ophalen…';await alleTickets();const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify({app:'mf-tickets',v:1,R:L})],{type:'application/json'}));a.download='delhaize-tickets.json';a.click();kn.disabled=false;knop()};document.body.appendChild(kn)}if(!bezig){const n=L.filter(x=>x.z).length;kn.textContent=n?`Tickets bewaren voor Mijn financiën (${n})`:'Open je lijst met tickets'}}
 if(mode!=='apk')knop();
}
const x40Script=mode=>`(${x40Vang.toString()})(${JSON.stringify(mode)});`;

/* --- tickets herkennen in onbekende JSON --- */
const X40DK=/date|datum|time|tijd|created|moment/i,X40NK=/^(name|naam|description|omschrijving|label|title|titel|(product|article|item|long|short|display)_?(name|description))$/i,X40TOTNO=/vat|tax|btw|tva|discount|saving|korting|reduction|remise|point|punt|quantity|count|number|aantal|sub_?total|deposit|unit|weight|gewicht|ecotax|before/i;
function x40Bedrag(v,k){if(v==null||typeof v==='boolean')return null;if(typeof v==='number')return isFinite(v)?(/cent/i.test(k||'')?v/100:v):null;
 if(typeof v==='string'){const s=v.trim();if(!/^[-−–+]?\s*(?:€|eur)?\s*[-−–]?\d[\d.,\s]*(?:€|eur)?\s*-?$/i.test(s)||s.length>16||/\d\s\d{1,2}$/.test(s))return null;const n=num(s);return n===''||!isFinite(+n)?null:/cent/i.test(k||'')?+n/100:+n}
 if(typeof v==='object'&&!Array.isArray(v)){const c=Object.keys(v).find(x=>/cent/i.test(x)&&typeof v[x]==='number');if(c)return v[c]/100;const q=['value','amount','bedrag','formattedValue','formatted'].find(x=>v[x]!=null);if(q)return x40Bedrag(v[q],k)}return null}
function x40Datum(v){let y='';if(typeof v==='number'){if(v>1.4e12&&v<2.2e12)y=ymd(new Date(v));else if(v>1.4e9&&v<2.2e9)y=ymd(new Date(v*1000));else if(v>20150101&&v<21000101)v=String(v);else return''}
 if(typeof v==='string'){let m=v.match(/^(20\d{2})-(\d{2})-(\d{2})/);if(m)y=/T.*(Z|[+-]\d{2}:?\d{2})$/.test(v)&&!isNaN(new Date(v))?ymd(new Date(v)):m[0];else if((m=v.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](20\d{2})\b/)))y=`${m[3]}-${m[2].padStart(2,'0')}-${m[1].padStart(2,'0')}`;else if((m=v.match(/^(20\d{2})(\d{2})(\d{2})(?:\d{4,6})?$/)))y=`${m[1]}-${m[2]}-${m[3]}`;else if(/^1[4-9]\d{11}$/.test(v))y=ymd(new Date(+v))}
 return/^20\d{2}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(y)?y:''}
/* velden van een object, ook die in kleine onderliggende objecten (kop, winkel, bedragen) */
function x40Vlak(o,d=2,p=''){let R=[];Object.keys(o).forEach(k=>{const v=o[k],q=p?p+'/'+k:k;if(v&&typeof v==='object'){if(Array.isArray(v))return;const a=x40Bedrag(v,k);if(a!=null)R.push([q,a,'a']);if(d>0)R=R.concat(x40Vlak(v,d-1,q))}else R.push([q,v])});return R}
const x40Naam=o=>{const pick=(x,d)=>{for(const k of Object.keys(x)){if(!X40NK.test(k))continue;let v=x[k];if(v&&typeof v==='object'&&!Array.isArray(v))v=v.nl||v.nl_BE||v['nl-BE']||v.fr||Object.values(v).find(z=>typeof z==='string');if(typeof v==='string'&&/[a-zà-ÿ]{2}/i.test(v))return v.trim()}if(d)for(const k of Object.keys(x)){const v=x[k];if(v&&typeof v==='object'&&!Array.isArray(v)&&/product|article|artikel|item/i.test(k)){const r=pick(v,0);if(r)return r}}return''};return pick(o,1)};
function x40Art(o){if(!o||typeof o!=='object'||Array.isArray(o))return null;const n=x40Naam(o);if(!n)return null;const V=x40Vlak(o,1);let q=1,w=0,lt=null,pr=null,up=null,dc=0;
 V.forEach(([k,v,t])=>{const l=k.split('/').pop(),a=x40Bedrag(v,k);if(a==null)return;if(t!=='a'&&/^(value|amount|cent\w*)$/i.test(l)&&k.includes('/'))return;
  if(/qty|quantity|aantal|^count$|pieces/i.test(l)){if(a>0)q=a;return}if(/weight|gewicht/i.test(l)){w=a;return}
  if(/discount|korting|saving|reduction|remise|promo/i.test(k)){if(a)dc=Math.max(dc,Math.abs(a));return}
  if(/vat|tax|btw|tva|percent|rate|point/i.test(k))return;
  if(/unit|per_?(kg|piece|stuk|unit)|stuk/i.test(l)){if(up==null)up=a}else if(/total|totaal/i.test(l)){if(lt==null||/line|net|incl/i.test(l))lt=a}else if(/price|prijs|amount|bedrag|paid|net|gross|bruto|netto/i.test(l)){if(pr==null)pr=a}});
 if(lt==null&&pr==null&&up==null)return null;return{n:n.slice(0,80),q,w,lt,pr,up,dc}}
/* alle artikelen onder een ticket, ook als ze per afdeling gegroepeerd zijn */
function x40Arts(o,d=0){let best=[];if(d>4||!o||typeof o!=='object')return best;Object.keys(o).forEach(k=>{const v=o[k];if(!v||typeof v!=='object'||/discount|promo|korting|payment|betaal|tender|coupon|voucher|vat|tax|btw|recommend|suggest/i.test(k))return;let A=[];
 if(Array.isArray(v)){const I=v.map(x40Art).filter(Boolean);A=v.length&&I.length>=v.length*.6?I:[];const G=v.flatMap(x=>x&&typeof x==='object'?x40Arts(x,d+1):[]);if(G.length>A.length)A=G}else A=x40Arts(v,d+1);if(A.length>best.length)best=A});return best}
function x40Kort(o){const R=[];const walk=(v,k,d)=>{if(!v||typeof v!=='object'||d>3)return;if(Array.isArray(v)){if(/discount|promo|korting|reduction|remise|coupon/i.test(k))v.forEach(x=>{if(!x||typeof x!=='object')return;const a=x40Vlak(x,1).filter(([p])=>/amount|value|total|bedrag|discount|korting|saving/i.test(p)&&!/percent|rate/i.test(p)).map(([p,y])=>x40Bedrag(y,p)).find(y=>y);if(a)R.push({n:x40Naam(x)||'',a:-Math.abs(a)})});return}Object.keys(v).forEach(q=>walk(v[q],q,d+1))};walk(o,'',0);return R}
function x40Betaal(o){let P=[];const walk=(v,k,d)=>{if(!v||typeof v!=='object'||d>3)return;if(Array.isArray(v)){if(/payment|betaal|tender|paid/i.test(k))v.forEach(x=>{if(!x||typeof x!=='object')return;const a=x40Vlak(x,1).filter(([p])=>/amount|value|total|bedrag/i.test(p)).map(([p,y])=>x40Bedrag(y,p)).find(y=>y);P.push({a:Math.abs(a||0),mc:/maaltijd|meal|repas|edenred|pluxee|sodexo|monizze/i.test(JSON.stringify(x))})});return}Object.keys(v).forEach(q=>walk(v[q],q,d+1))};walk(o,'',0);return P}
const x40R=v=>Math.round(v*100)/100;
function x40Ticket(o,ctx){const V=x40Vlak(o,2);const DS=V.filter(([k,v])=>X40DK.test(k)&&!/expir|valid|birth|geboorte|update|modified|eind|end|start/i.test(k)).map(([k,v])=>[k,x40Datum(v)]).filter(x=>x[1]&&x[1]<=today());if(!DS.length)return null;
 const d=(DS.find(([k])=>/purchase|transaction|receipt|ticket|aankoop|order/i.test(k))||DS[0])[1];if(/"(?:status|state)"\s*:\s*"[^"]*(cancel|annul|geannuleerd)/i.test(JSON.stringify(o).slice(0,20000)))return null;
 let T=V.filter(([k,v])=>/total|totaal|amount|bedrag|paid|betaald|price|sum/i.test(k)&&!X40TOTNO.test(k)).map(([k,v])=>({k,a:x40Bedrag(v,k)})).filter(x=>x.a!=null&&x.a>0);
 let A=x40Arts(o);const K=x40Kort(o);
 /* hele getallen zonder komma: dan staan de bedragen in cent */
 const all=A.flatMap(i=>[i.lt,i.pr,i.up].filter(x=>x!=null)).concat(T.map(t=>t.a));if(all.length>=3&&all.every(x=>Number.isInteger(x))&&Math.max(...all)>=100&&!V.some(([k])=>/cent/i.test(k))){A.forEach(i=>['lt','pr','up','dc'].forEach(k=>{if(i[k]!=null)i[k]/=100}));K.forEach(x=>x.a/=100);T.forEach(t=>t.a/=100)}
 const rank=t=>/to_?pay|te_?betalen|paid|betaald|grand|incl/i.test(t.k)?0:/total|totaal/i.test(t.k)?1:2;T.sort((a,b)=>rank(a)-rank(b));
 const F=[i=>i.lt??i.pr??(i.up??0)*(i.w||i.q),i=>i.pr??i.lt??(i.up??0)*(i.w||i.q),i=>(i.up??i.pr??i.lt??0)*(i.w||i.q)];let best=null;
 if(A.length)F.forEach((fn,fi)=>[0,1,2,3].forEach(m=>{const I=A.map(i=>({naam:i.n,bedrag:x40R(fn(i)),...(Number.isInteger(i.q)&&i.q>1?{aantal:i.q}:{})}));if(m&1)A.forEach(i=>{if(i.dc)I.push({naam:'Korting '+i.n,bedrag:-x40R(i.dc)})});if(m&2)K.forEach(k=>I.push({naam:('Korting '+k.n).trim(),bedrag:x40R(k.a)}));const s=x40R(sum(I,x=>x.bedrag));
  (T.length?T:[{a:s}]).forEach((t,ti)=>{const e=Math.abs(s-t.a);const sc=(e<0.015?0:1000+e)+ti*.1+fi*.01+m*.001;if(!best||sc<best.sc)best={sc,I,tot:x40R(t.a),ok:e<0.015,s}})}));
 const tot=best&&best.ok?best.tot:T.length?x40R(T[0].a):best?best.s:0;if(!tot||tot<=0)return null;
 let art=[];if(best){art=best.I.filter(x=>x.bedrag||!/^Korting/.test(x.naam));const df=x40R(tot-sum(art,x=>x.bedrag));if(Math.abs(df)>=.015)art.push({naam:'Nog na te kijken (niet goed gelezen)',bedrag:df})}
 const sh=V.find(([k,v])=>/store|shop|winkel|magasin|branch/i.test(k)&&/name|naam|label|description|city|stad/i.test(k)&&typeof v==='string'&&/[a-z]{3}/i.test(v))||V.find(([k,v])=>/^(store|shop|winkel)$/i.test(k)&&typeof v==='string'&&/[a-z]{3}/i.test(v));let w=sh?String(sh[1]).trim():'';
 const br=RC_BRAND.find(([r])=>r.test(w));if(!br&&ctx.dlz)w=('Delhaize '+w).trim();if(!w)w=(RC_BRAND.find(([r])=>r.test(JSON.stringify(o).slice(0,4000)))||[])[1]||'Winkel';if(w===w.toUpperCase())w=nice(w);
 return{winkel:w.slice(0,60),datum:d,totaal:tot,artikelen:art,_ok:!!(best&&best.ok),_bet:x40Betaal(o)}}
function x40Tekst(T){T=String(T).replace(/<br\s*\/?>|<\/(p|div|tr|li)>/gi,'\n').replace(/<[^>]+>/g,' ').replace(/&nbsp;/g,' ').replace(/&euro;/g,'€').replace(/&amp;/g,'&');let j=null;try{j=parseReceiptText(T)}catch(e){}j=x17Fix(j,T);if(!(+num(String(j.totaal||''))>0)||!j.datum||!(j.artikelen||[]).length)return null;if(/maaltcheq|maaltijdcheque|pluxee|edenred|monizze/i.test(T))j._bet=[{a:0,mc:true}];return j}
/* binnenste objecten eerst: een lijst van tickets is zelf geen ticket */
async function x40Json(root,ctx,out){const S0=[];const walk=(v,d)=>{if(d>14||v==null)return false;
  if(typeof v==='string'){if(v.length>80&&/^JVBERi0/.test(v)){S0.push(['pdf',v]);return true}if(v.length>80&&/\n|<br|<tr|<div/i.test(v)&&/tota+l/i.test(v)){const j=x40Tekst(v);if(j){out.push(j);return true}}if(v.length>40&&/^\s*[{[]/.test(v)){try{return walk(JSON.parse(v),d+1)}catch(e){}}return false}
  if(typeof v!=='object')return false;let hit=false;const kort=[];(Array.isArray(v)?v:Object.values(v)).forEach(x=>{const n=out.length;if(walk(x,d+1)){if(out.slice(n).some(r=>r.artikelen.length)||typeof x==='string')hit=true;else kort.push(...out.splice(n))}});
  if(hit){out.push(...kort);return true}if(Array.isArray(v)){out.push(...kort);return kort.length>0}
  const t=x40Ticket(v,ctx);if(t&&t.artikelen.length){out.push(t);return true}if(kort.length){out.push(...kort);return true}if(t&&/receipt|ticket|purchase|transaction|kassa|aankoop/i.test(ctx.u+' '+Object.keys(v).join(' '))){out.push(t);return true}return false};walk(root,0);
 for(const[,b]of S0){const j=await x40Pdf(b);if(j)out.push(j)}}
async function x40Pdf(b){try{const s=atob(String(b).replace(/\s/g,'')),u=new Uint8Array(s.length);for(let i=0;i<s.length;i++)u[i]=s.charCodeAt(i);return x40Tekst(x17Txt(await pdfLines(u.buffer)))}catch(e){return null}}
/* bestand of opgevangen antwoorden -> lijst van antwoorden; van een HAR alleen de antwoorden, nooit cookies of kopteksten */
function x40Bron(o){if(o&&o.app==='mf-tickets'&&Array.isArray(o.R))return o.R.filter(r=>r.t==='r'||r.t==='pdf').map(r=>({...r,u:(r.u||'')+(r.op?' '+r.op:''),dlz:true}));
 if(o&&o.log&&Array.isArray(o.log.entries))return o.log.entries.map(e=>{const c=e.response&&e.response.content||{};let u='';try{const p=new URL(e.request.url);u=p.host+p.pathname}catch(_){}if(!c.text)return null;const dlz=/(^|\.)delhaize\.be\//i.test(u);if(/pdf/i.test(c.mimeType||''))return c.encoding==='base64'?{t:'pdf',u,b:c.text,dlz}:null;if(!/json/i.test(c.mimeType||''))return null;let b=c.text;if(c.encoding==='base64'){try{b=new TextDecoder().decode(Uint8Array.from(atob(b),x=>x.charCodeAt(0)))}catch(_){return null}}return{t:'r',u,b,dlz}}).filter(Boolean);
 return[{t:'r',u:'',o,dlz:/delhaize/i.test(JSON.stringify(o).slice(0,200000))}]}
async function x40Lees(o){const out=[];for(const r of x40Bron(o)){if(r.t==='pdf'){const j=await x40Pdf(r.b);if(j)out.push(j);continue}let v=r.o;if(!v){try{v=JSON.parse(r.b)}catch(e){continue}}await x40Json(v,{u:r.u||'',dlz:r.dlz},out)}
 const M=new Map();out.forEach(j=>{j.totaal=x40R(Math.abs(+num(String(j.totaal))));const k=j.datum+'|'+j.totaal.toFixed(2),e=M.get(k);if(!e||j.artikelen.length&&(!e.artikelen.length||j._ok&&!e._ok))M.set(k,j)});return[...M.values()].sort((a,b)=>a.datum<b.datum?-1:1)}
function x40Bewaar(L){const r={new:0,link:0,dup:0,leeg:0,check:0};const H=new Set(S.cfg.bonH=S.cfg.bonH||[]);L.forEach(j=>{if(!j.artikelen.length){r.leeg++;return}const h='tk:'+j.datum+'|'+j.totaal.toFixed(2);if(H.has(h)){r.dup++;return}
  const P=j._bet||[],mc=P.filter(p=>p.mc),mcA=x40R(sum(mc,p=>p.a));let q=j,rest=0;
  if(mc.length&&(mc.length===P.length||mcA>=j.totaal-.01))q={...j,betaling:'Maaltijdcheques'};
  else if(mc.length&&mcA>0){rest=mcA;q={...j,totaal:x40R(j.totaal-mcA)}}
  const n0=S.tx.length,s=rcSave(q);if(s==='skip')return;r[s]++;H.add(h);S.cfg.bonH.push(h);if(s==='dup')return;if(!j._ok&&j.artikelen.some(a=>/^Nog na te kijken/.test(a.naam)))r.check++;
  /* deels met maaltijdcheques: de bank ziet alleen de rest, dus het chequedeel wordt een eigen verrichting */
  if(rest){const near=S.tx.some(t=>+t.a<0&&t.c!=='tr'&&!(t.it&&t.it.length)&&Math.abs(Math.abs(+t.a)-rest)<.005&&Math.abs(xDays(t.d,j.datum))<=3);if(!near){const a=S.acc.find(x=>x.t==='Maaltijdcheques');const t={id:uid(),d:j.datum,a:-rest,n:j.winkel+' (maaltijdcheques)',c:categorize(j.winkel,-rest)||'',...(a?{ac:a.id}:{}),x:{'Winkel (bonnetje)':j.winkel}};S.tx.push(t);mark('tx-'+t.d.slice(0,7))}}});
 if(S.cfg.bonH.length>3000)S.cfg.bonH=S.cfg.bonH.slice(-3000);S.cfg.tkAt=today();mark('cfg');return r}
/* alleen de vorm van de antwoorden, zonder namen, bedragen of nummers: om de lezer te kunnen bijstellen */
function x40Vorm(o){const mk=(v,d)=>{if(v===null)return null;if(Array.isArray(v))return v.length?[mk(v[0],d+1),`× ${v.length}`]:[];if(typeof v==='object'){if(d>9)return'…';const r={};let n=0;Object.keys(v).slice(0,80).forEach(k=>{const kk=/^[A-Za-z_$][A-Za-z_$-]{0,40}\d?$/.test(k)?k:'sleutel'+(++n);r[kk]=mk(v[k],d+1)});return r}
  if(typeof v==='string')return x40Datum(v)?'datum: '+v.replace(/\d/g,'0').replace(/[A-SU-Ya-y]/g,'x').slice(0,30):x40Bedrag(v)!=null?'bedrag: '+v.replace(/\d/g,'0'):/^\d+$/.test(v)?`cijfers(${v.length})`:`tekst(${v.length})`;return typeof v==='number'?(Number.isInteger(v)?`geheel(${String(Math.abs(v)).length})`:'kommagetal'):typeof v};
 const pad=u=>String(u||'').split('/').map(s=>/\d{3}|[^\w. -]|.{41}/.test(s)?'*':s).join('/');
 /* antwoorden over tickets eerst, elke vorm één keer, en elk antwoord begrensd: zo verdringt één grote pagina de rest niet */
 const Z=new Set(),A=[];x40Bron(o).map((r,i)=>({r,i,z:r.z||/receipt|ticket|kassa/i.test(r.u||'')?0:1})).sort((a,b)=>a.z-b.z||a.i-b.i).forEach(({r})=>{if(A.length>=12)return;let v=r.o;if(!v&&r.t!=='pdf'){try{v=JSON.parse(r.b)}catch(e){v='?'}}const w=r.t==='pdf'?'pdf':mk(v,0),s=JSON.stringify(w),k=pad(r.u)+s;if(Z.has(k))return;Z.add(k);A.push({pad:pad(r.u),vorm:s.length>9000?s.slice(0,9000)+'…':w})});
 const V=o&&Array.isArray(o.R)?[...new Set(o.R.filter(r=>r.t==='k').map(r=>[r.m,pad(r.u),r.op,r.s,r.ct].filter(Boolean).join(' ')))].slice(0,120):[];
 return JSON.stringify({versie:2,vragen:V,antwoorden:A})}
let x40Uit=null;
async function x40Verwerk(o,stil){const L=await x40Lees(o);if(stil&&!L.some(j=>j.artikelen.length))return null;const r=x40Bewaar(L);const n=r.new+r.link;const e=(k,a,b)=>`${k} ${k===1?a:b}`;
 const msg=!x40Bron(o).length?'Er kwamen geen tickets binnen. Meld je aan, open de lijst met je tickets en open er één.':!L.length?(x40Bron(o).some(r=>r.z)?'De website gaf tickets door, maar ik kon ze niet lezen.':'Er is nog geen ticket geopend. Meld je aan, tik bovenaan op ‘Mijn tickets’ en daarna op ‘Ophalen’.'):[n&&`${e(n,'ticket','tickets')} ingelezen${r.link?`, waarvan ${r.link} gekoppeld aan een betaling die er al stond`:''}.`,r.dup&&`${e(r.dup,'ticket stond','tickets stonden')} er al.`,r.leeg&&`${e(r.leeg,'ticket had','tickets hadden')} geen artikelen en ${r.leeg===1?'is':'zijn'} niet toegevoegd: open zo'n ticket op de website en probeer opnieuw.`,r.check&&`Bij ${r.check} klopt de som niet met het totaal: kijk de regel ‘Nog na te kijken’ na.`].filter(Boolean).join(' ');
 x40Uit={msg,r,vorm:!L.length||r.leeg||r.check?x40Vorm(o):''};toast(msg);try{renderAll()}catch(err){}return x40Uit}
async function x40File(f){let o=null;try{o=JSON.parse((await f.text()).replace(/^\uFEFF/,''))}catch(e){x40Uit={msg:'Dit bestand kon ik niet lezen.',vorm:''};toast(x40Uit.msg);try{renderAll()}catch(_){}return null}return x40Verwerk(o)}

/* --- in de app: resultaat van het Delhaize-venster ophalen --- */
const x40Apk=()=>!!(window.MF_APK&&window.Android&&window.Android.shopOpen);
window.__shop=async()=>{let s='';try{s=window.Android.shopTake()}catch(e){}if(!s)return;let o=null;try{o=JSON.parse(s)}catch(e){}if(o)await x40Verwerk(o)};
if(x40Apk())setTimeout(()=>window.__shop(),1200);
function x40Card(){const a=x40Apk(),u=x40Uit;const uit=u?`<p id="x40Msg" role="status" style="margin:0 0 10px"><b>${esc(u.msg)}</b></p>${u.vorm?`<div style="margin:0 0 10px"><button type="button" class="btn ghost" id="x40Vm">Opbouw kopiëren</button><p class="mut" style="font-size:13px;margin:6px 0 0">Plak die in je gesprek met Claude, dan kan de lezer aangepast worden. Er staan geen namen, bedragen of nummers in.</p></div>`:''}`:'';
 const file=`<label class="btn ghost" style="cursor:pointer">Bestand kiezen<input type="file" id="x40F" accept=".json,.har,application/json" hidden></label>`;
 const pc=`<ol style="margin:8px 0;padding-left:20px;font-size:14px"><li>Meld je op je computer aan op delhaize.be.</li><li>Open de ontwikkelaarstools (F12), kies Console en plak het script.</li><li>Open je lijst met tickets, zonder de pagina te herladen.</li><li>Klik rechtsonder op ‘Tickets bewaren’ en kies dat bestand hier.</li></ol><p class="mut" style="font-size:13px;margin:0 0 8px">Een HAR-bestand uit het tabblad Netwerk werkt ook. Daar zitten je aanmeldgegevens in, dus stuur het niet door en wis het na het inlezen.</p>`;
 return x2Card('🧾 Kassatickets van Delhaize',uit+(a?`<ol style="margin:0 0 10px;padding-left:20px;font-size:14px"><li>Meld je aan op delhaize.be.</li><li>Tik bovenaan op ‘Mijn tickets’, zodat je de lijst ziet.</li><li>Tik op ‘Ophalen’. De app opent de tickets zelf, je hoeft er niet op te klikken.</li></ol><div class="btns"><button type="button" class="btn" id="x40Go">Delhaize openen</button><button type="button" class="btn ghost" id="x40Off">Afmelden bij Delhaize</button></div><p class="mut" style="font-size:13px;margin:8px 0">Je wachtwoord typ je op de website zelf; de app bewaart het niet.</p><details><summary>Via je computer</summary>${pc}<div class="btns"><button type="button" class="btn ghost" id="x40Cp">Script kopiëren</button>${file}</div></details>`:`${pc}<div class="btns"><button type="button" class="btn" id="x40Cp">Script kopiëren</button>${file}</div>`))}
x3W('bonnetjes',()=>{const el=x2Box('bonnetjes','x40B','#bEmpty');if(!el)return;const op=el.querySelector('details')?.open;el.innerHTML=x40Card();if(op&&el.querySelector('details'))el.querySelector('details').open=true;
 const on=(id,fn)=>{const b=$(id);if(b)b.onclick=fn};on('x40Go',()=>{x40Uit=null;window.Android.shopOpen(x40Script('apk'))});on('x40Off',()=>{window.Android.shopOut();toast('Afgemeld bij Delhaize in deze app')});
 on('x40Cp',async()=>{toast(await copyTxt(x40Script('pc'))?'Script gekopieerd':'Kopiëren lukte niet')});on('x40Vm',async()=>{toast(await copyTxt(x40Uit.vorm)?'Opbouw gekopieerd':'Kopiëren lukte niet')});const f=$('x40F');if(f)f.onchange=()=>{const x=f.files[0];f.value='';if(x)x40File(x)}});
/* hetzelfde bestand via Importeren of Delen */
const x40Is=async f=>{if(/\.har$/i.test(f.name||''))return true;if(!/\.json$/i.test(f.name||''))return false;try{return/"app"\s*:\s*"mf-tickets"/.test(await f.slice(0,200).text())}catch(e){return false}};
document.addEventListener('change',e=>{const t=e.target;if(e.x40skip||t.id!=='csvFile'||!t.files||t.files.length!==1||!/\.(har|json)$/i.test(t.files[0].name||''))return;const f=t.files[0];if(!/\.har$/i.test(f.name)&&!/tickets/i.test(f.name))return;e.stopImmediatePropagation();x40Is(f).then(async ok=>{if(ok){t.value='';impEnd();const r=await x40File(f);if(r)$('impMsg').textContent=r.msg;return}const n=new Event('change',{bubbles:true});n.x40skip=true;t.dispatchEvent(n)})},true);
{const _om=onMulti;onMulti=async function(files){const rest=[];for(const f of[...files||[]]){if(await x40Is(f))await x40File(f);else rest.push(f)}if(!rest.length){mfRes=[];impEnd();return}return _om.call(this,rest)}}
Object.assign(window.__mf,{x40Vang,x40Script,x40Lees,x40Bewaar,x40Verwerk,x40Vorm,x40Bedrag,x40Datum});
