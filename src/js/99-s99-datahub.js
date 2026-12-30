/* ---------- Data Hub: register van bronnen, status, planning, historiek en herstel (dh) ----------
   Een nieuwe bron toevoegen = één regel in DHC. Een bron die echt ophaalt, krijgt daarnaast een adapter in DHA:
   {has, sync, last, next, busy, del, dels, go}. De rest (status, pauze, wachttijd na een fout, historiek) doet de hub zelf. */
const DH_K='mf-hub';
/* per toestel bewaard, los van je gegevens: sleutels en verbindingen horen ook bij één toestel */
const dhS=(()=>{let o={};try{o=JSON.parse(localStorage.getItem(DH_K)||'{}')||{}}catch(e){}return Object.assign({p:{},f:{},e:{},w:{},ok:{},h:[]},o)})();
const dhSave=()=>{if(dhS.h.length>200)dhS.h.length=200;try{localStorage.setItem(DH_K,JSON.stringify(dhS))}catch(e){}};
const DHST={vb:['Verbonden','var(--green,#3ecf8e)'],sy:['Synchronisatie bezig','var(--sky)'],er:['Fout','var(--pink)'],ok:['Toestemming vereist','var(--warn,#f0b429)'],av:['Beschikbaar','var(--sky)'],hm:['Handmatige import','var(--mut)'],no:['Niet ondersteund','var(--mut)']};
const DHCAT=['Banken en betalen','Beleggen','Crypto','Overheid','Energie en telecom','Documenten en winkels','Koersen en cijfers'];
/* id, naam, categorie, status zonder verbinding, gegevens, type, API (1/0), authenticatie, automatisch (1/0), kosten en beperkingen, België, alternatief of uitleg */
const DHC=[
['bnp','BNP Paribas Fortis',0,'hm','Saldo en verrichtingen','PDF-afschrift',1,'itsme of kaartlezer, via Enable Banking',0,'Rechtstreekse koppeling via Enable Banking is gepland; toestemming geldt meestal hoogstens 180 dagen','Ja','Deel je afschrift als pdf met de app'],
['revolut','Revolut',0,'hm','Verrichtingen per rekening','CSV, Excel of pdf',1,'In de Revolut-app, via Enable Banking',0,'Per munt een aparte rekening; alleen euro wordt ingelezen','Ja','Deel je afschrift met de app'],
['keytrade','Keytrade Bank',0,'hm','Verrichtingen en effecten','PDF of CSV',1,'Via Enable Banking',0,'Je effecten zitten niet in de bankkoppeling','Ja','Deel je afschrift met de app'],
['banken','KBC, Belfius, ING, Argenta, Crelan',0,'hm','Saldo en verrichtingen','CSV of pdf',1,'Via Enable Banking',0,'Koppeling gepland; KBC en Crelan geven geen kredietkaarten door','Ja','Importeer een CSV of pdf'],
['notif','Bankmeldingen op je gsm',0,'av','Betalingen zodra je bank-app ze meldt','Meldingen van Android',0,'Toestemming in Android',1,'Gratis; alleen wat in de melding staat','Ja','Aan te zetten bij Instellingen'],
['wise','Wise',0,'hm','Verrichtingen','CSV',1,'Via Enable Banking',0,'Volledige historiek alleen kort na de toestemming','Ja','Importeer een CSV'],
['paypal','PayPal',0,'hm','Verrichtingen','CSV',1,'Via Enable Banking',0,'Toestemming geldt hoogstens 180 dagen','Ja','Importeer een CSV'],
['gocardless','GoCardless Bank Account Data',0,'no','Bankrekeningen','API',1,'Niet van toepassing',0,'Neemt geen nieuwe gebruikers meer aan','Ja','Enable Banking'],
['bux','BUX',1,'hm','Posities, orders en dividend','PDF-overzicht of CSV',0,'Niet van toepassing',0,'Geen publieke API gevonden','Ja','Het maandoverzicht wordt herkend, ook uit je mail'],
['degiro','DEGIRO',1,'hm','Transacties','CSV',0,'Niet van toepassing',0,'Geen officiële publieke API','Ja','Importeer een CSV bij Beleggingen'],
['bolero','Bolero',1,'hm','Posities','Excel',0,'Niet van toepassing',0,'Geen publieke API gevonden','Ja','Importeer een Excel bij Beleggingen'],
['ibkr','Interactive Brokers',1,'hm','Transacties en posities','CSV',1,'Leestoken, hoogstens 1 jaar geldig',0,'Rapporten met koersen van het einde van de dag; koppeling nog niet gebouwd','Ja','Importeer een CSV bij Beleggingen'],
['saxo','Saxo',1,'hm','Transacties en posities','Excel',1,'OAuth',0,'OpenAPI mag voor eigen gebruik; koppeling nog niet gebouwd','Ja','Importeer een Excel bij Beleggingen'],
['t212','Trading 212',1,'hm','Orders, dividend en posities','CSV',1,'API-sleutel met leesrechten',0,'Bèta, alleen Invest; koppeling nog niet gebouwd','Ja','Importeer een CSV bij Beleggingen'],
['traderep','Trade Republic',1,'hm','Transacties','CSV',0,'Niet van toepassing',0,'API alleen voor partijen met een vergunning','Ja','Importeer een CSV bij Beleggingen'],
['revolutx','Revolut X',2,'av','Saldi, trades en kostprijs','API',1,'API-sleutel en Ed25519-sleutel, alleen lezen',1,'Gratis; trades van het laatste jaar','Ja','CSV'],
['bitvavo','Bitvavo',2,'av','Saldi','API',1,'API-sleutel, alleen lezen',1,'Gratis; trades nog niet','Ja','CSV'],
['kucoin','KuCoin',2,'av','Saldi','API',1,'API-sleutel met wachtwoordzin, alleen lezen',1,'Gratis; trades nog niet','Ja','CSV'],
['kraken','Kraken',2,'av','Saldi','API',1,'API-sleutel, alleen lezen',1,'Gratis; trades nog niet','Ja','CSV'],
['binance','Binance',2,'hm','Saldi en trades','CSV',1,'API-sleutel, alleen lezen',0,'Koppeling nog niet gebouwd; voorwaarden voor België na te kijken','Na te kijken','Importeer een CSV bij Beleggingen'],
['coinbase','Coinbase',2,'hm','Saldi en trades','CSV',1,'API-sleutel, alleen lezen',0,'Koppeling nog niet gebouwd','Ja','Importeer een CSV bij Beleggingen'],
['bitpanda','Bitpanda',2,'hm','Saldi en trades','CSV',1,'API-sleutel, alleen lezen',0,'Koppeling nog niet gebouwd','Ja','Importeer een CSV bij Beleggingen'],
['cryptocom','Crypto.com',2,'hm','Trades','CSV',1,'API-sleutel, alleen voor de Exchange',0,'De gewone app geeft alleen een CSV','Ja','Importeer een CSV bij Beleggingen'],
['finst','Finst',2,'hm','Posities','Export',0,'Niet van toepassing',0,'Geen publieke API gevonden','Ja','Importeer een export bij Beleggingen'],
['btc','Bitcoin-adressen en Ledger',2,'hm','Saldo','Export uit je wallet',1,'Openbaar adres, geen sleutel',0,'Koppeling gepland; de gebruikte dienst ziet je adres','Ja','Vul je saldo in of importeer een export'],
['metamask','MetaMask',2,'hm','Saldo','CSV',1,'Openbaar adres',0,'Koppeling nog niet gebouwd','Ja','Importeer een CSV'],
['minfin','MyMinfin',3,'hm','Aanslagbiljet, fiches','PDF',1,'itsme, alleen op de website',0,'API vraagt registratie als onderneming','Ja','Deel de pdf met de app'],
['ebox','eBox',3,'hm','Overheidsdocumenten','PDF',0,'itsme, alleen op de website',0,'Geen API voor particuliere apps gevonden','Ja','Deel de pdf met de app'],
['mypension','MyPension',3,'hm','Pensioenraming','PDF',0,'itsme, alleen op de website',0,'Geen API voor particuliere apps gevonden','Ja','Deel de pdf met de app'],
['acv','Mijn ACV',3,'hm','Attesten en brieven','Website, niet officieel',0,'Je meldt zelf aan op de site',0,'Geen officiële koppeling; synchroniseert nooit vanzelf','Ja','Deel de pdf met de app'],
['fluvius','Fluvius',4,'hm','Verbruik','CSV',1,'itsme, alleen op de website',0,'API vraagt een contract en certificaat voor organisaties','Vlaanderen','Download je verbruik bij Mijn Fluvius'],
['energie','Engie, Luminus, Eneco',4,'hm','Facturen','PDF of mail',0,'Niet van toepassing',0,'Geen API voor klanten gevonden','Ja','Facturen komen binnen via je mail of als pdf'],
['telecom','Proximus, Orange, Telenet',4,'hm','Facturen','PDF of mail',0,'Niet van toepassing',0,'Geen API voor klanten gevonden','Ja','Facturen komen binnen via je mail of als pdf'],
['mail','E-mail',5,'av','Facturen, bestellingen en bijlagen','IMAP (Gmail en andere)',1,'App-wachtwoord',1,'Gratis; één keer per dag en als je zelf zoekt','Ja','Deel een pdf met de app'],
['map','Gevolgde map',5,'av','Afschriften, facturen en bonnetjes','Map op je toestel',0,'Toestemming in Android',1,'Gratis; kijkt telkens als je de app opent','Ja','Kies de bestanden zelf'],
['files','Bestanden importeren',5,'hm','PDF, CSV, Excel, JSON, zip en foto\u2019s','Bestand',0,'Niet nodig',0,'Gratis','Ja','Delen vanuit een andere app kan ook'],
['doccle','Doccle',5,'hm','Facturen en documenten','Website, niet officieel',0,'Je meldt zelf aan op de site',0,'Geen officiële koppeling; synchroniseert nooit vanzelf','Ja','Deel de pdf met de app'],
['delhaize','Delhaize-kassatickets',5,'hm','Tickets met artikelen','Website, niet officieel',0,'Je meldt zelf aan op de site',0,'Geen officiële koppeling; synchroniseert nooit vanzelf','Ja','Foto van je kassaticket'],
['peppol','Peppol en UBL',5,'no','Elektronische facturen','XML-bestand',0,'Niet van toepassing',0,'Peppol loopt tussen ondernemingen; UBL-bestanden inlezen is gepland','Ja','Deel de pdf met de app'],
['koers','Koersen: CoinGecko en Yahoo',6,'av','Crypto, aandelen en ETF\u2019s','API',1,'Geen sleutel nodig',1,'CoinGecko: gratis met een limiet. Yahoo is geen officiële API en kan stoppen','Ja','Vul een koers zelf in'],
['ecb','Wisselkoersen van de ECB',6,'av','Referentiekoersen','API (Frankfurter)',1,'Geen sleutel nodig',1,'Gratis; één koers per werkdag','Ja','Vul een koers zelf in'],
['statbel','Statbel en Nationale Bank',6,'no','Inflatie en rente','Open data',1,'Geen sleutel nodig',0,'Koppeling nog niet gebouwd; geen persoonlijke gegevens','Ja','Geen'],
['alphav','Alpha Vantage',6,'no','Aandelen en wisselkoersen','API',1,'Gratis sleutel',0,'25 oproepen per dag gratis; koppeling nog niet gebouwd','Ja','Koersen van Yahoo']
].map(([id,n,cat,st,data,type,api,auth,auto,cost,be,alt])=>({id,n,cat,st,data,type,api,auth,auto,cost,be,alt}));
const dhC=id=>DHC.find(c=>c.id===id);
const dhTry=(fn,d)=>{try{const r=fn();return r==null?d:r}catch(e){return d}};
const dhApk=()=>!!(window.MF_APK&&window.Android);
const dhTs=v=>{if(!v)return 0;if(typeof v==='number')return v;const t=new Date(String(v).replace(' ','T')).getTime();return isNaN(t)?0:t};
const DH_FREQ=[[6,'Om de 6 uur'],[12,'Om de 12 uur'],[24,'Eén keer per dag'],[72,'Om de 3 dagen'],[168,'Eén keer per week']];
/* wat er bij 'Hoe vaak' staat; op de achtergrond gebeurt hoogstens één keer per dag */
const dhBgT=id=>!dhApk()||!window.Android.bgSet||dhS.bgOff?'Ophalen gebeurt als je de app opent.':dhFreq(id)>24?'Ophalen gebeurt als je de app opent. Op de achtergrond kan alleen bij hoogstens één dag ertussen.':'Ophalen gebeurt als je de app opent, en één keer per dag op de achtergrond.';
const dhFreq=id=>+dhS.f[id]||(DHA[id]&&DHA[id].def)||6;
/* na een fout steeds langer wachten: 15 minuten, 1 uur, 6 uur */
const dhWait=n=>[15,60,360][Math.min(n,3)-1]*60e3;
const DHX=EX.map(x=>x[0]);
const DHA={
 ...Object.fromEntries(DHX.map(k=>[k,{ex:1,has:()=>dhApk()&&dhTry(()=>window.Android.exHas(k),false),last:()=>S.cfg.exd?.[k]||0,sync:()=>exFetch(k,{man:1}),freq:1,pause:1,del:1,go:['beleggingen','Beurzen koppelen']}])),
 mail:{has:()=>x3Mail()&&dhTry(()=>window.Android.mailHas(),false),last:()=>/* staat in UTC bewaard */S.cfg.mailAt?dhTs(S.cfg.mailAt+'Z'):0,sync:()=>x3MailRun(30),every:24,busy:()=>x3MailBusy,pause:1,del:1,go:['instellingen','mail']},
 map:{has:()=>dhApk()&&!!dhTry(()=>window.Android.folderName(),''),last:()=>dhS.ok.map||0,sync:()=>{dhS.ok.map=Date.now();dhSave();window.Android.scanFolder();rHubIf()},onOpen:1,go:['instellingen','map volgen']},
 notif:{has:()=>dhApk()&&!!S.cfg.nl&&dhTry(()=>window.Android.notifAccess(),false),last:()=>0,onOpen:1,live:1,go:['instellingen','bankmelding']},
 koers:{has:()=>!!(window.MF_HTTP&&!S.demo&&S.acc.some(a=>a.h&&a.h.some(x=>x.c&&x.c!=='EUR'))),last:()=>dhTs(S.cfg.pxAt),sync:()=>{S.cfg.pxAt=Date.now();mark('cfg');$('pxFetch').click();toast('Koersen worden bijgewerkt')},every:12,pause:1,go:['beleggingen','koers']},
 ecb:{has:()=>!!S.cfg.fxR,last:()=>dhTs(S.cfg.fxAt),sync:async()=>{const o=S.cfg.fxAt;S.cfg.fxAt=0;dhBusy('ecb');const t0=Date.now();await x22Fx();const ok=S.cfg.fxAt>=t0;if(!ok)S.cfg.fxAt=o;dhEnd('ecb',ok,ok?'Koersen van '+x4Dl(S.cfg.fxR.d):'geen verbinding')},every:20},
 files:{last:()=>(dhImps()[0]||{}).at||0,go:['verrichtingen','import']},
 doccle:{go:['archief','doccle']},acv:{go:['archief','doccle']},delhaize:{last:()=>dhTs(S.cfg.tkAt),go:['bonnetjes','delhaize']}
};
const dhHas=id=>{const a=DHA[id];return!!(a&&a.has&&dhTry(a.has,false))};
const dhB={};
const dhIsBusy=id=>{const t=dhB[id];if(t&&Date.now()-t<10*60e3)return true;const a=DHA[id];return!!(a&&a.busy&&dhTry(a.busy,false))};
function dhStat(id){const c=dhC(id);{const v=DHA[id];if(v&&v.via)return dhTry(v.on,false)?dhStat(v.via):c.st}if(dhIsBusy(id))return'sy';if(dhHas(id)){const e=dhS.e[id];return e?(e.auth?'ok':'er'):'vb'}return c.st}
function dhNext(id){const a=DHA[id];if(!a||!dhHas(id))return'';if(dhS.p[id])return'Op pauze';if(dhIsBusy(id))return'Nu bezig';if(a.live)return'Meteen bij elke melding';if(a.onOpen)return'Als je de app opent';
 const e=dhS.e[id],every=(a.freq?dhFreq(id):a.every)*3600e3,last=dhTry(a.last,0);const at=e&&e.auth&&!a.ex?0:e&&a.freq?e.at+dhWait(e.n):last?last+every:0;return!at||at<=Date.now()?'Als je de app opent':dhWhen(at)}
const dhWhen=t=>{if(!t)return'Nog nooit';const d=new Date(t),k=ymd(d),h=d.toLocaleTimeString('nl-BE',{hour:'2-digit',minute:'2-digit'}),td=today();return(k===td?'Vandaag':k===xAddD(td,-1)?'Gisteren':k===xAddD(td,1)?'Morgen':d.toLocaleDateString('nl-BE',{day:'numeric',month:'short',...(k.slice(0,4)===td.slice(0,4)?{}:{year:'numeric'})}))+(h==='00:00'?'':' om '+h)};
function dhBusy(id){dhB[id]=Date.now();rHubIf()}
/* einde van een synchronisatie: status, historiek en (bij herhaling) één melding */
function dhEnd(id,ok,msg,o={}){const t0=dhB[id];delete dhB[id];const at=Date.now();
 dhS.h.unshift({s:id,at,ok:ok?(o.warn?2:1):0,m:String(msg||'').slice(0,200),...(t0?{ms:at-t0}:{})});
 if(ok){dhS.ok[id]=at;delete dhS.e[id];if(o.warn)dhS.w[id]={at,m:String(msg).slice(0,200)};else delete dhS.w[id]}
 else{const p=dhS.e[id];const e=dhS.e[id]={at,n:(p?p.n:0)+1,m:String(msg||'ophalen mislukt').slice(0,200),...(o.auth?{auth:1}:{}),k:p&&p.k||at};
  if(e.n===3||(e.auth&&!(p&&p.auth)))try{x2Notify('hub'+id+e.k+(e.auth?'a':''),`${dhC(id).n}: ${e.auth?'toestemming nodig':'ophalen lukt niet'}`,e.m)}catch(x){}}
 dhSave();rHubIf()}
const dhAuthErr=r=>+r.code===401||+r.code===403||/invalid.?(api|key|sign)|api.?key|signature|permission denied|KC-API/i.test(String(r.err||''));

/* ---- beurzen: pauze, tijdstip, wachttijd en dubbele aanvragen; daarna pas de oude code ---- */
let dhTap=0;document.addEventListener('click',e=>{if(e.target.closest&&e.target.closest('[data-exf],[data-exs],#exAll'))dhTap=Date.now()},true);
function dhDue(k){const e=dhS.e[k];if(e)return Date.now()-e.at>=dhWait(e.n);return Date.now()-(S.cfg.exd?.[k]||0)>=dhFreq(k)*3600e3}
{const _f=exFetch;exFetch=function(k,o){const man=!!(o&&o.man)||Date.now()-dhTap<1500;if(dhIsBusy(k)){if(man)toast(`${dhC(k)?.n||k} is al bezig`);return}
 if(!man&&(dhS.p[k]||!dhDue(k)))return;dhBusy(k);return _f(k)}}
{const _r=exResult;exResult=async function(r){const k=r.n,c=dhC(k);if(!c)return _r(r);
 /* intussen ontkoppeld: het antwoord mag geen rekening meer aanmaken */
 if(dhApk()&&!dhTry(()=>window.Android.exHas(k),true)){delete dhB[k];rHubIf();return}
 if(r.full)return dhRepair(r);
 const before=(S.cfg.rxSeen||[]).length;
 try{await _r(r)}catch(e){dhEnd(k,false,'verwerken mislukt: '+(e.message||e));return}
 if(!r.ok){dhEnd(k,false,r.err||'ophalen mislukt',{auth:dhAuthErr(r)});return}
 const a=S.acc.find(x=>x.id===S.cfg.exa?.[k]),n=a&&a.h?a.h.length:0,nt=k==='revolutx'?(S.cfg.rxSeen||[]).length-before:0;
 const sk=(r.skip||[]).join(', ');
 if(r.trErr)dhEnd(k,true,`${n} munten bijgewerkt, maar de trades lukten niet (${r.trErr}). Ze worden volgende keer opnieuw opgehaald`,{warn:1});
 else{dhEnd(k,true,`${n} munten bijgewerkt${nt>0?`, ${nt} nieuwe trades`:''}${sk?`. Geen trades in euro voor ${sk}`:''}`);
  /* de startdatum schuift pas op als alles bewaard is */
  if(r.next&&dhApk()&&window.Android.exDone)setTimeout(()=>{try{window.Android.exDone(k,JSON.stringify(r.next))}catch(e){}},3000)}}}
function dhTick(){if(!dhApk()||document.hidden||S.demo)return;DHX.forEach(k=>{if(dhHas(k))exFetch(k)})}
if(dhApk()){setInterval(dhTick,10*60e3);document.addEventListener('visibilitychange',()=>{if(!document.hidden)setTimeout(dhTick,2500)})}

/* ---- mail en koersen ---- */
{const _m=window.__mail;window.__mail=(ok,j,st)=>{const n=ok?dhTry(()=>JSON.parse(j).length,0):0;const r=_m(ok,j,st);dhEnd('mail',!!ok,ok?`${n} mail${n===1?'':'s'} gelezen${st?', door jou gestopt':''}`:String(j||'zoeken mislukt'),{auth:!ok&&/aanmelden geweigerd|niet meer leesbaar/i.test(String(j))});return r}}
{const _m=x3MailRun;x3MailRun=function(d,q){if(q&&dhS.p.mail)return;const b=x3MailBusy;const r=_m(d,q);if(!b&&x3MailBusy)dhBusy('mail');return r}}
{const _p=x22AutoPx;x22AutoPx=function(){if(!dhS.p.koers)return _p()}}

/* ---- gemiste trades van Revolut X: eerst tonen wat ontbreekt, dan pas toepassen ---- */
function dhMissing(T){const seen=new Set(S.cfg.rxSeen||[]);const L=T.filter(t=>t.id&&!seen.has(t.id)).sort((a,b)=>a.t-b.t);const a=S.acc.find(x=>x.id===S.cfg.exa?.revolutx),by={};
 L.forEach(t=>{const c=up(t.c),x=(a&&a.h||[]).find(y=>up(y.c)===c);const o=by[c]=by[c]||{c,n:0,buy:0,sell:0,from:x?+x.k||0:0,to:x?+x.k||0:0,q:x?+x.q||0:0,held:!!x};o.n++;const q=+t.q||0,p=+t.p||0;
  if(t.s==='sell'){o.sell++;const tot=o.q+q;if(o.to&&tot>0)o.to=o.to*(1-q/tot)}else{o.buy++;o.to+=q*p}});
 Object.values(by).forEach(o=>o.to=Math.round(o.to*100)/100);return{L,by:Object.values(by)}}
let dhRep=null;
function dhRepair(r){delete dhB[r.n];if(!r.ok||r.trErr){dhEnd(r.n,false,r.err||r.trErr,{auth:dhAuthErr(r)});toast('Controle lukte niet: '+(r.err||r.trErr));return}
 const M=dhMissing(r.bal&&r.bal._tr||[]);dhS.h.unshift({s:r.n,at:Date.now(),ok:1,m:`Controle op gemiste trades: ${M.L.length} gevonden`});dhSave();
 if(!M.L.length){rHubIf();toast('Er ontbreken geen trades van het laatste jaar');return}
 dhRep=M;dhSheet('Gemiste trades',`<p style="margin-top:0">${M.L.length} trade${M.L.length===1?'':'s'} van het laatste jaar ${M.L.length===1?'staat':'staan'} nog niet in de app. Er is nog niets gewijzigd.</p>${M.by.map(o=>x2Row(esc(o.c),o.held?`${f2(o.from)} → <b>${f2(o.to)}</b>`:'niet meer in bezit',`${o.buy?o.buy+' × gekocht':''}${o.buy&&o.sell?', ':''}${o.sell?o.sell+' × verkocht':''}`)).join('')}
  <p class="mut" style="font-size:13px">De bedragen zijn je kostprijs voor en na.${M.by.some(o=>o.sell)?' Bij verkopen is dit een benadering.':''} Heb je de kostprijs intussen zelf verbeterd, pas dit dan niet toe: dan zou hij dubbel tellen.</p>
  <div class="btns"><button class="btn" data-dh="repok">Toepassen</button><button class="btn ghost" data-dh="x">Niet toepassen</button></div>`)}
function dhRepOk(){const M=dhRep;dhRep=null;if(!M)return;const a=S.acc.find(x=>x.id===S.cfg.exa?.revolutx);const bk=JSON.stringify([a&&a.h,S.cfg.rxSeen,S.cfg.rxTr]);
 M.by.forEach(o=>{const x=a&&(a.h||[]).find(y=>up(y.c)===o.c);if(x)x.k=o.to});S.cfg.rxSeen=(S.cfg.rxSeen||[]).concat(M.L.map(t=>t.id));
 const have=new Set((S.cfg.rxTr||[]).map(t=>t.id));S.cfg.rxTr=(S.cfg.rxTr||[]).concat(M.L.filter(t=>!have.has(t.id)).map(t=>({id:t.id,d:ymd(new Date(+t.t||Date.now())),c:up(t.c),q:+t.q||0,p:+t.p||0,s:t.s}))).sort((x,y)=>x.d<y.d?-1:x.d>y.d?1:0);
 mark('acc','cfg');dhClose();renderAll();toast('Kostprijs bijgewerkt',()=>{const b=JSON.parse(bk);if(a)a.h=b[0];if(b[1])S.cfg.rxSeen=b[1];else delete S.cfg.rxSeen;if(b[2])S.cfg.rxTr=b[2];else delete S.cfg.rxTr;mark('acc','cfg');renderAll()})}

/* ---- scherm ---- */
let dhT='v',dhQ='',dhF='',dhErr=0;
const rHubIf=()=>{if(view==='datahub'&&!(document.activeElement&&document.activeElement.id==='dhQ'))rHub();if(dhOpen&&!$('dhSheet')?.querySelector('input:focus,textarea:focus,select:focus')&&!$('ebF')&&!$('btL'))dhDetail(dhOpen,1)};
const dhTag=k=>{const[l,c]=DHST[k];return`<span class="dhs"><i style="background:${c}"></i>${l}</span>`};
const dhBtn=(c,l,k)=>`<button type="button" class="btn ${k||'ghost'}" data-dh="${c}">${l}</button>`;
const dhConn=()=>DHC.filter(c=>dhHas(c.id));
function dhRow(c,live){const id=c.id,a=DHA[id],s=dhStat(id);const e=dhS.e[id],w=dhS.w[id],l=a&&a.last?dhTry(a.last,0):0;
 return`<button type="button" class="dhr" data-dh="d|${id}"><span><b>${esc(c.n)}</b><small class="mut">${live?`Laatst: ${a.live||(a.onOpen&&!l)?'als er iets nieuws is':esc(dhWhen(l))}<br>Volgende: ${esc(dhNext(id))}`:esc(c.data)}</small>${live&&(e||w)?`<small style="color:${e?'var(--pink)':'var(--warn,#f0b429)'}">${esc((e||w).m)}</small>`:''}</span>${dhTag(s)}</button>`}
function rHub(){const el=$('dhBody');if(!el)return;const L=dhConn(),bad=L.filter(c=>dhS.e[c.id]);
 let h=`<div class="dht" role="tablist">${[['v','Bronnen'],['w','Wachtlijst'+(dqN()?` (${dqN()})`:'')],['c','Catalogus'],['h','Importen'+(imOpen()?` (${imOpen()})`:'')]].map(([k,l])=>`<button type="button" role="tab" aria-selected="${dhT===k}" data-dh="t|${k}">${l}</button>`).join('')}</div>`;
 if(dhT==='v'){const safe=dhApk()&&window.Android.keysSafe?dhTry(()=>window.Android.keysSafe(),null):null,sy=L.filter(c=>DHA[c.id].sync&&!dhS.p[c.id]);
  h+=`<div class="card"><h3>Verbonden bronnen <span class="mut" style="font-weight:400">${L.length}</span></h3>${bad.length?`<p style="margin:0 0 8px;color:var(--pink)">${bad.length} bron${bad.length===1?' heeft':'nen hebben'} aandacht nodig.</p>`:''}${L.length?[...bad,...L.filter(c=>!bad.includes(c))].map(c=>dhRow(c,1)).join(''):`<p class="mut" style="margin:0">Er is nog niets verbonden.${dhApk()?' Kies een bron in de catalogus.':' Koppelen kan alleen in de app op je gsm of tablet.'}</p>`}
   <div class="btns">${sy.length?dhBtn('all','Alles ophalen',' '):''}${dhBtn('t|c','Bron toevoegen')}</div></div>
   <div class="card" style="margin-top:16px"><h3>Laatste bestanden</h3>${dhImps().slice(0,5).map(dhHist).join('')||'<p class="mut" style="margin:0">Nog geen bestanden ingelezen.</p>'}<div class="btns">${dhBtn('go|files','Bestand importeren')}</div></div>
   ${safe==null?'':`<p class="mut" style="font-size:13px">${safe?'🔒 Je sleutels en mailwachtwoord staan versleuteld op dit toestel, buiten je back-ups.':'⚠️ Dit toestel kon je sleutels niet versleutelen. Ze staan wel in de afgeschermde opslag van de app, buiten je back-ups.'}</p>`}`}
 if(dhT==='w')h+=dqView();
 if(dhT==='c')h+=`<div class="form" style="margin-bottom:12px"><label>Zoeken<input id="dhQ" type="search" placeholder="Naam of soort gegevens" value="${esc(dhQ)}" autocomplete="off"></label><label>Categorie<select id="dhF"><option value="">Alle categorieën</option>${DHCAT.map((c,i)=>`<option value="${i}"${dhF===String(i)?' selected':''}>${c}</option>`).join('')}</select></label></div><div id="dhL">${dhCat()}</div>`;
 if(dhT==='h'){const H=[...dhS.h.map(x=>({...x,n:x.n||dhC(x.s)?.n||x.s})),...dhImps()].sort((a,b)=>b.at-a.at).filter(x=>!dhErr||x.ok!==1).slice(0,120);
  h+=`<div class="card"><h3>Wat er binnenkwam</h3><label class="chk" style="display:flex;gap:10px;align-items:center;margin-bottom:6px"><input type="checkbox" id="dhE"${dhErr?' checked':''}> Alleen fouten en waarschuwingen</label>${H.map(dhHist).join('')||`<p class="mut" style="margin:0">${dhErr?'Geen fouten of waarschuwingen.':'Nog geen historiek. Ze begint bij de volgende synchronisatie of import.'}</p>`}</div>`}
 el.innerHTML=h}
/* moment van een import: bewaard sinds v1.0.212; bij oudere imports uit het logboek van de verrichtingen (daar in UTC) */
function dhImpTm(){const need=new Set((S.imp||[]).filter(i=>i.at&&!i.tm&&i.bt).map(i=>i.bt)),M={};if(need.size)for(const t of S.tx){if(!need.has(t.bt)||M[t.bt])continue;const l=(t.lg||[]).find(x=>/^import/i.test(x.w||''));if(l)M[t.bt]=dhTs(l.d+'Z')}
 return i=>i.tm||(M[i.bt]&&ymd(new Date(M[i.bt]))===i.at?M[i.bt]:0)||dhTs(i.at+'T00:00')}
function dhImps(){const tm=dhImpTm();return(S.demo?[]:S.imp||[]).filter(i=>i.at).map(i=>({s:'files',n:i.f||'Bestand',at:tm(i),ok:1,m:`${i.n||0} verrichtingen${i.from&&i.to?`, ${x4Dl(i.from)} tot ${x4Dl(i.to)}`:''}`})).sort((a,b)=>b.at-a.at)}
const dhHist=x=>`<div class="dhh"><i style="background:${x.ok===1?'var(--green,#3ecf8e)':x.ok===2?'var(--warn,#f0b429)':'var(--pink)'}" role="img" aria-label="${x.ok===1?'Gelukt':x.ok===2?'Waarschuwing':'Fout'}"></i><span><b>${esc(x.n)}</b><small class="mut">${esc(dhWhen(x.at))}</small><small>${esc(x.m)}</small></span></div>`;
function dhCat(){const q=dhQ.trim().toLowerCase();const L=DHC.filter(c=>(dhF===''||c.cat===+dhF)&&(!q||(c.n+' '+c.data+' '+c.type+' '+DHCAT[c.cat]+' '+DHST[dhStat(c.id)][0]).toLowerCase().includes(q)));
 return DHCAT.map((n,i)=>{const G=L.filter(c=>c.cat===i);return G.length?`<div class="card" style="margin-bottom:14px"><h3>${n}</h3>${G.map(c=>dhRow(c)).join('')}</div>`:''}).join('')||'<p class="mut">Geen bron gevonden.</p>'}

/* ---- venster met details en instellingen ---- */
let dhOpen='';
function dhSheet(t,b){let el=$('dhSheet');if(!el){el=document.createElement('div');el.id='dhSheet';el.className='sheet';el.setAttribute('role','dialog');el.setAttribute('aria-modal','true');document.body.appendChild(el)}el.setAttribute('aria-label',t);
 el.innerHTML=`<div class="sheet-bg" data-dh="x"></div><div class="sheet-b"><div class="sh-top"><h3 style="margin:0">${esc(t)}</h3><button type="button" class="sh-x" data-dh="x" aria-label="Sluiten">×</button></div>${b}</div>`;el.hidden=false;document.body.classList.add('sheet-open')}
function dhClose(){dhOpen='';const el=$('dhSheet');if(el){el.hidden=true;el.innerHTML=''}document.body.classList.remove('sheet-open')}
function dhDetail(id,keep){const c=dhC(id),a=DHA[id]||{},has=dhHas(id),s=dhStat(id),y=keep?$('dhSheet')?.querySelector('.sheet-b')?.scrollTop:0;dhOpen=id;const e=dhS.e[id],w=dhS.w[id],l=a.last?dhTry(a.last,0):0;
 const F=[['Categorie',DHCAT[c.cat]],['Gegevens',c.data],['Verbinding',c.type],['API beschikbaar',c.api?'Ja':'Nee'],['Aanmelden',c.auth],['Automatisch',c.auto?'Ja':a.via?'Ja, via Enable Banking':'Nee'],['Beperkingen',c.cost],['Beschikbaar in België',c.be],['Alternatief',c.alt],...(has?[['Laatst gelukt',a.live?'Bij elke melding':dhWhen(l)],['Volgende',dhNext(id)]]:l?[['Laatste import',dhWhen(l)]]:[])];
 const accs=S.acc.filter(x=>isCx(x.t)),cur=S.cfg.exa?.[id]||accs.find(x=>((x.inst||'')+' '+x.n).toLowerCase().includes(id))?.id||'';
 let b=`<p style="margin:0 0 8px">${dhTag(s)}${dhS.p[id]&&has?' <span class="mut">· op pauze</span>':''}</p>${has&&(e||w)?`<p style="margin:0 0 8px;color:${e?'var(--pink)':'var(--warn,#f0b429)'}">${esc((e||w).m)}</p>`:''}`;
 if(has){b+=`<div class="btns" style="margin:0 0 12px">${a.sync?dhBtn('s|'+id,s==='sy'?'Bezig…':'Nu ophalen',' '):''}${a.pause?dhBtn('p|'+id,dhS.p[id]?'Hervatten':'Pauzeren'):''}${a.go&&!a.ex?dhBtn('go|'+id,'Instellingen'):''}</div>`;
  if(a.ex)b+=`<div class="form"><label>Naar rekening<select data-exa="${id}"><option value="">+ nieuwe rekening</option>${accs.map(x=>`<option value="${esc(x.id)}"${x.id===cur?' selected':''}>${esc(x.n)}</option>`).join('')}</select></label><label>Hoe vaak<select data-dhf="${id}">${DH_FREQ.map(([h,t])=>`<option value="${h}"${h===dhFreq(id)?' selected':''}>${t}</option>`).join('')}</select></label></div><p class="mut" style="font-size:13px;margin:6px 0 12px">${dhBgT(id)}</p>`;
  else if(a.freq)b+=`<div class="form"><label>Hoe vaak<select data-dhf="${id}">${DH_FREQ.map(([h,t])=>`<option value="${h}"${h===dhFreq(id)?' selected':''}>${t}</option>`).join('')}</select></label></div><p class="mut" style="font-size:13px;margin:6px 0 12px">${dhBgT(id)}</p>`;
  if(a.form)b+=a.form();
  if(id==='bitvavo'&&window.Android.exFetchFull)b+=`<div class="btns" style="margin:0 0 12px">${dhBtn('bvk|','Kostprijs nakijken')}</div>`;
  if(id==='revolutx'&&window.Android.exFetchFull)b+=`<div class="btns" style="margin:0 0 12px">${dhBtn('rep','Zoek gemiste trades')}</div>`}
 else if(a.ex){b+=dhApk()?`<p class="mut" style="font-size:13px;margin:0 0 8px">Maak bij ${esc(c.n)} een sleutel met <b>alleen leesrechten</b>: niet handelen, niet opnemen. Door te koppelen geef je de app toestemming om je ${id==='revolutx'?'saldi en trades':'saldi'} op te halen. De sleutel blijft op dit toestel.</p>
  <div class="form"><label>API-sleutel<input type="password" id="dhK1" autocomplete="off"></label><label>${id==='revolutx'?'Privésleutel (Ed25519, PEM)':'Geheim'}<input type="password" id="dhK2" autocomplete="off"></label>${id==='kucoin'?'<label>Wachtwoordzin<input type="password" id="dhK3" autocomplete="off"></label>':''}</div><div class="btns" style="margin-bottom:12px">${dhBtn('c|'+id,'Koppelen',' ')}</div>`:'<p class="mut">Koppelen kan alleen in de app op je gsm of tablet.</p>'}
 else if(a.form)b+=a.form();
 else if(a.via)b+=`<div class="btns" style="margin:0 0 12px">${dhBtn('d|'+a.via,dhStat(id)===c.st?'Rechtstreeks koppelen':'Koppeling beheren',' ')}${dhBtn('go|files','Bestand importeren')}</div>`;
 else if(a.go)b+=`<div class="btns" style="margin:0 0 12px">${dhBtn('go|'+id,c.st==='av'?'Verbinden':'Openen',' ')}</div>`;
 else if(c.st==='hm')b+=`<div class="btns" style="margin:0 0 12px">${dhBtn('go|'+(c.cat===1||c.cat===2?'pos':'files'),'Bestand importeren',' ')}</div>`;
 b+=`<dl class="dhd">${F.map(([k,v])=>`<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>`;
 const H=dhS.h.filter(x=>x.s===id).slice(0,8);if(H.length)b+=`<h3 style="margin:16px 0 4px">Historiek</h3>${H.map(x=>dhHist({...x,n:x.ok===1?'Gelukt':x.ok===2?'Gedeeltelijk gelukt':'Mislukt'})).join('')}`;
 if(has&&a.del)b+=`<div class="btns" style="margin-top:16px"><button type="button" class="btn warn" data-dh="del|${id}">Verbinding verwijderen</button></div>`;
 dhSheet(c.n,b);if(y)$('dhSheet').querySelector('.sheet-b').scrollTop=y}
function dhDel(id){const c=dhC(id),a=DHA[id],ac=a.ex&&S.acc.find(x=>x.id===S.cfg.exa?.[id]),n=ac&&ac.h?ac.h.length:0;dhOpen='';
 dhSheet('Verbinding verwijderen',`<p style="margin-top:0">${esc(c.n)} wordt losgekoppeld en ${id==='mail'?'je app-wachtwoord':'de sleutel'} wordt van dit toestel gewist. ${id==='mail'?'Facturen en bestellingen die al ingelezen zijn, blijven staan.':'Wis de sleutel daarna ook bij de beurs zelf.'}</p><div class="btns" style="display:grid">${dhBtn('dc|'+id,n?'Alleen de verbinding':'Verwijderen','warn')}${n?dhBtn('dd|'+id,`Ook de ${n} munten op ${esc(ac.n)}`,'warn'):''}${dhBtn('d|'+id,'Annuleren')}</div>`)}
function dhCut(id,data){try{if(id==='mail'){window.Android.mailDel();delete S.cfg.mailAt;delete S.cfg.mailErr}else window.Android.exDel(id)}catch(e){toast('Verwijderen lukte niet');return}
 delete dhB[id];['p','f','e','w','ok'].forEach(k=>delete dhS[k][id]);dhS.h.unshift({s:id,at:Date.now(),ok:1,m:data?'Verbinding en munten verwijderd':'Verbinding verwijderd'});dhSave();if(id==='mail')try{window.Android.mailPause(false)}catch(e){}
 let un=null;if(id!=='mail'){const bk=JSON.stringify({h:S.acc.find(x=>x.id===S.cfg.exa?.[id])?.h,a:S.cfg.exa?.[id],d:S.cfg.exd?.[id],s:S.cfg.rxSeen,t:S.cfg.rxTr});if(S.cfg.exd)delete S.cfg.exd[id];
  if(data){const a=S.acc.find(x=>x.id===S.cfg.exa?.[id]);if(a)a.h=[];if(id==='revolutx'){delete S.cfg.rxSeen;delete S.cfg.rxTr}
   un=()=>{const b=JSON.parse(bk),x=S.acc.find(y=>y.id===b.a);if(x&&b.h)x.h=b.h;if(id==='revolutx'){if(b.s)S.cfg.rxSeen=b.s;if(b.t)S.cfg.rxTr=b.t}mark('acc','cfg');renderAll()}}}
 mark('acc','cfg');dhClose();rEx();renderAll();toast(data?'Verbinding en munten verwijderd':'Verbinding verwijderd',un,'Munten terugzetten')}
function dhGo(id){dhClose();if(id==='files'){location.hash='verrichtingen';setTimeout(()=>{const b=$('impBox');if(b){b.open=true;b.scrollIntoView({block:'start'})}},350);return}
 if(id==='pos'){location.hash='beleggingen';setTimeout(()=>$('piFile')?.closest('.card')?.scrollIntoView({block:'start'}),350);return}
 const g=DHA[id]&&DHA[id].go;if(g)x10Go(g[0],g[1])}
document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('[data-dh]');if(!b)return;const[c,id]=b.dataset.dh.split('|');
 if(c==='t'){dhT=id;rHub();scrollTo(0,0)}else if(c==='d')dhDetail(id);else if(c==='x'){dhRep=null;dhClose()}
 else if(c==='s'){if(!dhIsBusy(id))DHA[id].sync()}
 else if(c==='all')dhConn().forEach(x=>{const a=DHA[x.id];if(a.sync&&!dhS.p[x.id]&&!dhIsBusy(x.id))a.sync()});
 else if(c==='p'){if(dhS.p[id])delete dhS.p[id];else dhS.p[id]=1;dhSave();if(id==='mail')try{window.Android.mailPause(!!dhS.p[id])}catch(x){}rHubIf();if(!dhS.p[id])dhTick()}
 else if(c==='c'){const v=i=>$(i)?.value.trim()||'',k=v('dhK1'),s=v('dhK2'),p=v('dhK3');if(!k||!s||(id==='kucoin'&&!p)){toast('Vul alle velden in');return}try{window.Android.exSave(id,JSON.stringify({key:k,secret:s,pass:p}))}catch(x){toast('Koppelen lukte niet');return}delete dhS.e[id];dhSave();rEx();exFetch(id,{man:1});dhDetail(id);rHub()}
 else if(c==='go')dhGo(id);else if(c==='del')dhDel(id);else if(c==='dc')dhCut(id,0);else if(c==='dd')dhCut(id,1);
 else if(c==='rep'){if(dhIsBusy('revolutx'))return;dhBusy('revolutx');toast('Trades van het laatste jaar ophalen…');try{window.Android.exFetchFull('revolutx')}catch(x){delete dhB.revolutx}}
 else if(c==='repok')dhRepOk()});
document.addEventListener('input',e=>{if(e.target.id==='dhQ'){dhQ=e.target.value;$('dhL').innerHTML=dhCat()}});
document.addEventListener('change',e=>{const t=e.target;if(t.id==='dhF'){dhF=t.value;$('dhL').innerHTML=dhCat()}else if(t.id==='dhE'){dhErr=t.checked?1:0;rHub()}else if(t.dataset&&t.dataset.dhf){dhS.f[t.dataset.dhf]=+t.value;dhSave();rHubIf()}});
/* nieuwe sleutel via het oude kaartje: oude fout vergeten */
document.addEventListener('click',e=>{const k=e.target.dataset&&(e.target.dataset.exs||e.target.dataset.exd);if(k&&dhS.e[k]){delete dhS.e[k];dhSave()}},true);
{const _b=window.__back;window.__back=function(){const el=$('dhSheet');if(el&&!el.hidden){dhRep=null;dhClose();return'ok'}return _b?_b():''}}
X10V.hub=['datahub','Verbonden bronnen'];X10V.hubq=['datahub','Wachtlijst'];X10P.unshift('hubq','hub');
{const _g=x10Go;x10Go=function(v,k){if(v==='datahub'){dhT=k==='Wachtlijst'?'w':'v';if(view==='datahub')rHub()}return _g(v,k)}}
{const s=document.createElement('style');s.textContent=`
.dht{display:flex;gap:4px;background:var(--bg2);border-radius:12px;padding:4px;margin-bottom:16px}
.dht button{flex:1;min-height:44px;border:0;border-radius:9px;background:none;color:var(--mut);font-weight:600;cursor:pointer;padding:6px 2px;font-size:14px;line-height:1.2}
.dht button[aria-selected=true]{background:var(--bg3);color:var(--ink)}
.dhr{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:10px;align-items:center;width:100%;text-align:left;background:none;border:0;border-top:1px solid var(--line);color:inherit;padding:10px 0;min-height:52px;cursor:pointer}
.dhr small{display:block;font-size:13px;line-height:1.35}
.dhr .dhs{max-width:112px;text-align:right;justify-content:flex-end}
.dhs{display:inline-flex;align-items:center;gap:6px;font-size:13px}
.dhs i,.dhh>i{flex:none;width:9px;height:9px;border-radius:50%}
.dhh{display:grid;grid-template-columns:9px minmax(0,1fr);gap:10px;border-top:1px solid var(--line);padding:9px 0}
.dhh>i{margin-top:8px}.dhh b{overflow-wrap:anywhere}.dhh small{display:block;font-size:13px}
.dhd{margin:0}.dhd div{display:grid;grid-template-columns:minmax(0,2fr) minmax(0,3fr);gap:10px;border-top:1px solid var(--line);padding:8px 0;font-size:14px}
.dhd dt{color:var(--mut)}.dhd dd{margin:0}`;document.head.appendChild(s)}
if(view==='datahub'||location.hash==='#datahub')show();
Object.assign(window.__mf,{DHC,DHA,dhImps,DHST,dhS,dhStat,dhNext,dhDue,dhEnd,dhMissing,dhRepair,dhRepOk,rHub,dhDetail,dhTick,dhCut,exFetch:(...a)=>exFetch(...a),exResult:r=>exResult(r)});
