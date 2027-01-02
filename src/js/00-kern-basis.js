
{
const LKEY='mijn-financien-v2',OLD='mijn-financien-v1';
/* welke meldingen een betaling kunnen zijn (zie 99-s99q); staat hier omdat de lijst van apps al tijdens het opstarten getekend wordt */
const NT_BANK=/revolut|easy ?banking|bnp|fortis|keytrade|\bkbc\b|\bcbc\b|belfius|argenta|\bing\b|ingbank|bunq|\bn26\b|\bwise\b|crelan|beobank|\bvdk\b|\baxa\b|paypal|payconiq|bancontact|\bwero\b|google wallet|walletnfcrel|google pay/i;
const NT_MAIL=/gmail|outlook|android\.gm\b|\bmail\b|e-?mail|proton|thunderbird|\bk-?9\b|yahoo|hotmail|telenet webmail/i;
const NT_DONE=/\b(?:betaald|afgeschreven|gedebiteerd|gecrediteerd|bijgeschreven|gestort|overgeschreven|teruggestort|uitgegeven|debited|credited)\b|betaling (?:van|aan|bij|geslaagd|ontvangen|uitgevoerd|gelukt)|(?:geld|overschrijving|storting) (?:ontvangen|van)|(?:you(?:'ve| have)? |heb(?:t)? )(?:paid|spent|sent|received|betaald|ontvangen)|\bpaid\b.{0,30}\b(?:at|to)\b|\bspent\b.{0,30}\bat\b|payment (?:of|to|from|received|successful|completed|sent)|purchase (?:of|at)|received .{0,25}from|refund/i;
const NT_AD=/korting|cadeau|gratis|\bwin\b|\bdeals?\b|aanbieding|promo|\bsale\b|bespaar|voordeel|coupon|voucher|\bsavings?\b|\boff\b|\bfree\b|duty-free|worry-free|ontdek|discover|\bshop now\b|made the cut|rotated in|just dropped|laatste kans|last chance|nieuwsbrief|newsletter|vanaf €|starting (?:at|from)|as low as|unsubscribe|uitschrijven|black friday|tot \d+ ?%|\d+ ?% /i;
/* zoeken: alle woorden moeten ergens voorkomen (naam, originele tekst, details, notitie, tags, artikelen, categorie, rekening), hoofdletters en accenten tellen niet */
const qNorm=s=>String(s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
function qMatch(t,q){const W=qNorm(q).split(/\s+/).filter(Boolean);if(!W.length)return true;const a=(typeof S!=='undefined'&&S&&S.acc||[]).find(x=>x.id===t.ac);
 const H=qNorm([t.n,t.on,typeof titleOf==='function'?titleOf(t):'',t.nt,(t.tg||[]).map(g=>'#'+g).join(' '),t.x?Object.values(t.x).join(' '):'',(t.it||[]).map(i=>i.n+' '+(i.nt||'')).join(' '),typeof catName==='function'?catName(t.c):'',a?a.n:'',t.cp||''].join(' '));return W.every(w=>H.includes(w))}
const NAVG=[['overzicht','Overzicht',['overzicht'],'M3 12l9-8 9 8M5 10v10h5v-6h4v6h5V10'],['verrichtingen','Verrichtingen',['verrichtingen'],'M4 6h16M4 12h16M4 18h10'],['budget','Budget',['budget','planner','abonnementen','doelen','schulden','cashflow'],'M4 20V10M10 20V4M16 20v-7M22 20H2'],['vermogen','Vermogen',['vermogen','beleggingen'],'M3 7h18v12H3zM3 11h18M7 15h3'],['meer','Meer',['analyse','inzichten','opschonen','bonnetjes','loon','belasting','gedeeld','archief','datahub','instellingen'],'M5 12h.01M12 12h.01M19 12h.01']];
const VIEWS=[['overzicht','Overzicht'],['verrichtingen','Verrichtingen'],['budget','Budget'],['cashflow','Vooruitblik'],['abonnementen','Vaste kosten'],['doelen','Doelen'],['schulden','Schulden'],['vermogen','Vermogen'],['beleggingen','Beleggingen'],['analyse','Analyse'],['bonnetjes','Bonnetjes'],['loon','Loon'],['belasting','Belasting'],['gedeeld','Gedeeld'],['archief','Documenten'],['planner','Planner'],['inzichten','Inzichten'],['opschonen','Opschonen'],['datahub','Data Hub'],['instellingen','Instellingen']];
const PAL=['#8fd3ff','#ff5c8a','#4f8fc0','#ffb3c8','#c9e9ff','#2f6aa0','#ffd27a','#7fe0c2','#b49cff','#ff8f6b','#6fb7e8','#e07fb0','#9db8d3'];
const TYPES=['Zichtrekening','Spaarrekening','ETF / aandelen','Crypto','Pensioensparen','Pensioen (groepsverzekering)','Contant','Maaltijdcheques','Ecocheques','Ander bezit'];
const TCOL={'Zichtrekening':'#c9e9ff','Spaarrekening':'#8fd3ff','ETF / aandelen':'#4f8fc0','Effectenrekening':'#4f8fc0','Cold wallet':'#b49cff','Kindrekening':'#7fe0c2','Gezamenlijke rekening':'#b49cff','Crypto-exchange':'#ff5c8a','Crypto':'#ff5c8a','Pensioensparen':'#ffb3c8','Pensioen (groepsverzekering)':'#ffb3c8','Contant':'#7fe0c2','Maaltijdcheques':'#ffd27a','Ecocheques':'#9be7a0','Ander bezit':'#2f6aa0'};
const FR={m:['per maand',1,1],k:['per kwartaal',1/3,3],j:['per jaar',1/12,12],w:['per week',52/12,0]};
const GRP={vast:'Vaste kosten',var:'Variabel',spaar:'Sparen en beleggen'};
const SECS=['pl','inc','cats','sub','goal','debt','acc','hist','rules','pay','imp','lb','proj','px','cfg','docs','scen','sp','dca'];
const HOLD_T=['ETF / aandelen','Crypto','Cold wallet'];const isCx=t=>t==='Crypto'||t==='Cold wallet';
const INSTS=['Keytrade Bank','BNP Paribas Fortis','Revolut','Revolut X','BUX','Finst','KuCoin','Bitvavo','Crypto.com','Bitpanda','Kraken','Binance','Binance DeFi','Coinbase','Bitstamp','Gate.io','OKX','Bybit','Coinmerce','Robinhood','Mexem','eToro','SafePal','Wallet of Satoshi','Ledger','Trezor','Cold wallet'];
const SOORT=['Aandeel','ETF','Fonds','Obligatie','Crypto','Cash'];
const CFG0={sd:1,pn:'',sp:50,ign:[],dx:'',cs:'',cp:'',cn:90,lm:5,pin:'',rec:'',salt:''};
const DOCT=['Garantie','Verzekeringspolis','Contract','Factuur','Overig'];
const TLBL=t=>t==='Crypto'?'Crypto-exchange':t==='ETF / aandelen'?'Effectenrekening':t;
const EXCH=['Revolut X','Bitvavo','KuCoin','Crypto.com','Bitpanda','Finst','Bitonic','Robinhood','Kraken','Binance','Coinbase','Bitstamp','Gate.io','OKX','Bybit','Coinmerce'];
const $=id=>document.getElementById(id);
const uid=()=>Math.random().toString(36).slice(2,9);
const p2=n=>String(n).padStart(2,'0');
/* tijdstippen worden in UTC bewaard en hier in de eigen tijd getoond */
function uL(s){const m=String(s||'').match(/^(\d{4}-\d{2}-\d{2}) (\d{2}:\d{2})$/);if(!m)return String(s||'');const d=new Date(m[1]+'T'+m[2]+'Z');return isNaN(d)?s:ymd(d)+' '+p2(d.getHours())+':'+p2(d.getMinutes())}
const ymd=d=>d.getFullYear()+'-'+p2(d.getMonth()+1)+'-'+p2(d.getDate());
const ym=d=>d.getFullYear()+'-'+p2(d.getMonth()+1);
const PDC=new Map();const pd=s=>{s=String(s);let v=PDC.get(s);if(v===undefined){const[a,b,c]=s.split('-').map(Number);v=new Date(a,(b||1)-1,c||1).getTime();if(PDC.size>20000)PDC.clear();PDC.set(s,v)}return new Date(v)};
const today=()=>ymd(new Date());
const addM=(m,n)=>{const d=pd(m+'-01');d.setMonth(d.getMonth()+n);return ym(d)};
const mLbl=(m,o={month:'long',year:'numeric'})=>/^\d{4}-\d{2}/.test(String(m||''))?pd(String(m).slice(0,7)+'-01').toLocaleDateString('nl-BE',o):'';
const dLbl=s=>/^\d{4}-\d{2}-\d{2}/.test(String(s||''))?pd(s).toLocaleDateString('nl-BE',{day:'numeric',month:'short'}):'';
const eur=new Intl.NumberFormat('nl-BE',{style:'currency',currency:'EUR',maximumFractionDigits:0});
const eur2=new Intl.NumberFormat('nl-BE',{style:'currency',currency:'EUR'});
const f=v=>eur.format(Math.round(+v||0));
const f2=v=>eur2.format(+v||0);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const sum=(a,fn)=>a.reduce((t,x)=>t+(+fn(x)||0),0);
const num=s=>{s=String(s??'').replace(/[€$£%\s\u00a0']/g,'').replace(/[−–]/g,'-').replace(/^(EUR|USD)|(EUR|USD)$/i,'');if(s==='')return'';let neg=false;if(/^\(.*\)$/.test(s)){neg=true;s=s.slice(1,-1)}if(/^[\d.,]+-$/.test(s)){neg=true;s=s.slice(0,-1)}s=s.replace(/^\+/,'');
 if(/^-?\d{1,3}(\.\d{3}){2,}(,\d+)?$/.test(s))s=s.replace(/\./g,'').replace(',','.');else if(/^-?\d{1,3}(,\d{3}){2,}(\.\d+)?$/.test(s))s=s.replace(/,/g,'');else if(/\d\.\d{3},\d+$/.test(s))s=s.replace(/\./g,'').replace(',','.');else if(/\d,\d{3}\.\d+$/.test(s))s=s.replace(/,/g,'');else s=s.replace(',','.');
 const v=parseFloat(s);return isNaN(v)?'':neg?-Math.abs(v):v};
function calc(s){const t=String(s??'').replace(/[€\s]/g,'');if(!/[+*\/x×]|\d-\d/.test(t)||!/^[\d.,+\-*\/x×()]+$/.test(t))return null;const tk=t.replace(/[x×]/g,'*').match(/\d[\d.,]*|[+\-*\/()]/g);if(!tk)return null;let i=0;
 const nb=()=>{const v=tk[i++];if(v==='('){const r=ex();i++;return r}if(v==='-')return-nb();const n=num(v);if(n==='')throw 0;return+n};const te=()=>{let r=nb();while(tk[i]==='*'||tk[i]==='/'){const o=tk[i++],b=nb();r=o==='*'?r*b:r/b}return r};const ex=()=>{let r=te();while(tk[i]==='+'||tk[i]==='-'){const o=tk[i++],b=te();r=o==='+'?r+b:r-b}return r};
 try{const r=ex();return i===tk.length&&isFinite(r)?Math.round(r*100)/100:null}catch(e){return null}}
const numIn=s=>{const c=calc(s);if(c!=null)return c;const t=String(s??'').trim().replace(/[€\s]/g,'');return/^-?[1-9]\d{0,2}\.\d{3}$/.test(t)?num(t.replace('.','')):num(s)};

/* ---------- uitgebreide categorielijst ---------- */
const CTREE=[
 ['woon','Wonen','vast',['Huur of woonlening','Onderhoud en herstellingen','Meubels en inrichting','Tuin en vijver','Schoonmaak','Syndicus en gemeenschappelijke kosten','Verwarming en ketelonderhoud','Afval en containerpark','Beveiliging en alarm','Verhuis']],
 ['nrg','Energie en water','vast',['Elektriciteit','Gas of stookolie','Water','Netkosten en meters','Zonnepanelen en batterij']],
 ['verz','Verzekeringen','vast',['Brand en familiale','Autoverzekering','Hospitalisatie','Leven en schuldsaldo','Rechtsbijstand','Reisverzekering']],
 ['sub','Abonnementen','vast',['Internet en tv','Gsm','Streaming','Software en cloud','Kranten en tijdschriften','Lidmaatschappen']],
 ['fin','Financieel','vast',['Aflossing leningen','Bankkosten','Belastingen','Boetes en GAS','Kosten beurzen en brokers','Interesten en kosten van kredieten','Afbetalingsplan belastingen','Notaris en juridisch','Administratie en post','Bankkaarten en jaarkosten']],
 ['bood','Boodschappen','var',['Supermarkt','Bakker en slager','Drogisterij','Drank','Tabaksproducten','Markt en hoevewinkel','Snoep en snacks','Energiedrank en frisdrank','Koffie en thee','Diepvries','Online boodschappen']],
 ['huis','Huishouden','var',['Huishoudtoestellen','Klein huishoudgerief','Gereedschap en doe-het-zelf','Wasserij en strijk','Schoonmaakproducten','Robotstofzuiger en -maaier','Elektriciteit en verlichting','Temu en AliExpress','Bol en Amazon','Tweedehands']],
 ['auto','Auto en vervoer','var',['Brandstof','Laden elektrisch','Onderhoud en banden','Parkeren en tol','Openbaar vervoer','Fiets en e-bike','Verkeersbelasting en keuring','Taxi en deelmobiliteit','Auto lease of afbetaling','Carwash','Autoaccessoires','E-bike onderdelen en ombouw','Rijbewijs en documenten']],
 ['kind','Kinderen','var',['School','Opvang en kampen','Zakgeld','Kleding kinderen','Hobby en sport kinderen','Speelgoed','Verjaardagen kinderen','Schoolreizen en uitstappen','Gsm en abonnement kind','Babysit']],
 ['dier','Dieren','var',['Voeding','Dierenarts','Verzorging en speelgoed','Opvang','Kattenvoer','Hondenvoer','Kattenbakvulling','Kippenvoer en hok','Vijvervissen en vijververzorging']],
 ['gez','Gezondheid','var',['Dokter en specialist','Apotheek','Tandarts','Optiek','Kinesist en therapie','Ziekenfonds','Hospitalisatie eigen bijdrage','Psycholoog en coaching','Vitaminen en supplementen']],
 ['kled','Kleding en verzorging','var',['Kleding','Schoenen','Juwelen','Kapper','Verzorgingsproducten','Parfum','Horloges','Wassen en stomen']],
 ['vrij','Vrije tijd en uit eten','var',['Restaurant en café','Afhaal en levering','Uitstappen en cinema','Sport en fitness','Evenementen en festivals','Boeken en games','Loterij en kansspelen','Broodjes en lunch op het werk','Frituur','Pretparken','Zwembad','Concerten','Games en in-app aankopen']],
 ['hob','Hobby','var',['Elektronica en gadgets','Smart home','3D-printen','DIY en knutselen','E-liquid en vapen','Muziek en media','Urbex en fotografie','Tractorgroep en vereniging','Filament en printeronderdelen',"Aroma's en basisvloeistof",'Vapes en coils','Raspberry Pi en servers','Muziek maken en apps']],
 ['reis','Reizen','var',['Vervoer','Verblijf','Activiteiten','Eten onderweg']],
 ['gift','Cadeaus en giften','var',['Cadeaus','Steun aan familie','Goede doelen','Feesten']],
 ['ond','Onderwijs en werk','var',['Vakbond','Opleidingen en cursussen','Werkmateriaal','Beroepskosten']],
 ['ov','Overig','var',['Contant geld','Onvoorzien']],
 ['sav','Sparen en beleggen','spaar',['Spaarrekening','ETF en aandelen','Crypto','Pensioensparen','Spaarpotten']]];
const CRULES=[['temu','Temu en AliExpress'],['aliexpress','Temu en AliExpress'],['bol.com','Bol en Amazon'],['amazon','Bol en Amazon'],['vinted','Tweedehands'],['marktplaats','Tweedehands'],['2dehands','Tweedehands'],['tweedehands','Tweedehands'],['carwash','Carwash'],['car wash','Carwash'],['frituur','Frituur'],['frietkot','Frituur'],['friterie','Frituur'],['plopsa','Pretparken'],['walibi','Pretparken'],['bobbejaanland','Pretparken'],['efteling','Pretparken'],['zwembad','Zwembad'],['ticketmaster','Concerten'],['sportpaleis','Concerten'],['playstation','Games en in-app aankopen'],['google play','Games en in-app aankopen'],['nintendo','Games en in-app aankopen'],['notaris','Notaris en juridisch'],['advocaat','Notaris en juridisch'],['bpost','Administratie en post'],['afbetalingsplan','Afbetalingsplan belastingen'],['zooplus','Kattenvoer'],['kattenbak','Kattenbakvulling'],['kattenvoer','Kattenvoer'],['hondenvoer','Hondenvoer'],['kippenvoer','Kippenvoer en hok'],['vijver','Vijvervissen en vijververzorging'],['ici paris','Parfum'],['douglas','Parfum'],['parfum','Parfum'],['horloge','Horloges'],['stomerij','Wassen en stomen'],['wassalon','Wassen en stomen'],['containerpark','Afval en containerpark'],['recyclagepark','Afval en containerpark'],['verhuis','Verhuis'],['zonnepane','Zonnepanelen en batterij'],['ketelonderhoud','Verwarming en ketelonderhoud'],['verwarming','Verwarming en ketelonderhoud'],['alarm','Beveiliging en alarm'],['kruidvat','Verzorgingsproducten'],['holland & barrett','Vitaminen en supplementen'],['psycholoog','Psycholoog en coaching'],['rijbewijs','Rijbewijs en documenten'],['babysit','Babysit'],['raspberry','Raspberry Pi en servers'],['kiwi electronics','Raspberry Pi en servers'],['filament','Filament en printeronderdelen'],['creality','Filament en printeronderdelen'],['aroma','Aroma\'s en basisvloeistof'],['geekvape','Vapes en coils'],['vaporesso','Vapes en coils'],['juwel','Juwelen'],['bijou','Juwelen'],['goudsmid','Juwelen'],['pandora','Juwelen'],['juwelier','Juwelen'],['choice juwelen','Juwelen'],['zeli','Juwelen'],['tabakszaak','Tabaksproducten'],['tabakswinkel','Tabaksproducten'],['tabac ','Tabaksproducten'],['tabak ','Tabaksproducten'],['sigaren','Tabaksproducten'],['sigaretten','Tabaksproducten'],['tobacco','Tabaksproducten'],['smokers','Tabaksproducten'],['cigar','Tabaksproducten'],['colruyt','Supermarkt'],['delhaize','Supermarkt'],['aldi','Supermarkt'],['lidl','Supermarkt'],['carrefour','Supermarkt'],['okay','Supermarkt'],['albert heijn','Supermarkt'],['spar ','Supermarkt'],['kruidvat','Drogisterij'],['di ','Drogisterij'],['bakkerij','Bakker en slager'],['slagerij','Bakker en slager'],['beenhouwerij','Bakker en slager'],
 ['q8','Brandstof'],['shell','Brandstof'],['totalenergies','Brandstof'],['esso','Brandstof'],['lukoil','Brandstof'],['dats 24','Brandstof'],['gabriels','Brandstof'],['allego','Laden elektrisch'],['ionity','Laden elektrisch'],['fastned','Laden elektrisch'],['nmbs','Openbaar vervoer'],['sncb','Openbaar vervoer'],['de lijn','Openbaar vervoer'],['parking','Parkeren en tol'],['interparking','Parkeren en tol'],['4411','Parkeren en tol'],['q-park','Parkeren en tol'],['qpark','Parkeren en tol'],['indigo','Parkeren en tol'],['apcoa','Parkeren en tol'],['be-mobile','Parkeren en tol'],['bemobile','Parkeren en tol'],['easypark','Parkeren en tol'],['yellowbrick','Parkeren en tol'],['parkmobile','Parkeren en tol'],['parkeermeter','Parkeren en tol'],['parkeren','Parkeren en tol'],['telepass','Parkeren en tol'],['viapass','Parkeren en tol'],['liefkenshoek','Parkeren en tol'],['tunnel','Parkeren en tol'],['peage','Parkeren en tol'],['péage','Parkeren en tol'],['sanef','Parkeren en tol'],['autoroute','Parkeren en tol'],['vignet','Parkeren en tol'],['asfinag','Parkeren en tol'],['maut','Parkeren en tol'],['autokeuring','Verkeersbelasting en keuring'],
 ['apotheek','Apotheek'],['pharmacie','Apotheek'],['tandarts','Tandarts'],['pearle','Optiek'],['hans anders','Optiek'],['mutualiteit','Ziekenfonds'],['cm ','Ziekenfonds'],['helan','Ziekenfonds'],['solidaris','Ziekenfonds'],['dierenarts','Dierenarts'],['zooplus','Voeding'],['tom&co','Verzorging en speelgoed'],['maxi zoo','Voeding'],
 ['ikea','Meubels en inrichting'],['jysk','Meubels en inrichting'],['brico','Gereedschap en doe-het-zelf'],['gamma','Gereedschap en doe-het-zelf'],['hubo','Gereedschap en doe-het-zelf'],['action','Klein huishoudgerief'],['hema','Klein huishoudgerief'],['coolblue','Huishoudtoestellen'],['vanden borre','Huishoudtoestellen'],['krefel','Huishoudtoestellen'],
 ['engie','Elektriciteit'],['luminus','Elektriciteit'],['eneco','Elektriciteit'],['totalenergies power','Elektriciteit'],['bolt energie','Elektriciteit'],['fluvius','Netkosten en meters'],['de watergroep','Water'],['farys','Water'],['pidpa','Water'],
 ['telenet','Internet en tv'],['proximus','Internet en tv'],['orange','Gsm'],['mobile vikings','Gsm'],['base ','Gsm'],['netflix','Streaming'],['disney','Streaming'],['spotify','Streaming'],['streamz','Streaming'],['youtube','Streaming'],['google one','Software en cloud'],['icloud','Software en cloud'],['microsoft','Software en cloud'],['anthropic','Software en cloud'],['openai','Software en cloud'],
 ['mcdonald','Afhaal en levering'],['quick ','Afhaal en levering'],['takeaway','Afhaal en levering'],['deliveroo','Afhaal en levering'],['uber eats','Afhaal en levering'],['kinepolis','Uitstappen en cinema'],['basic-fit','Sport en fitness'],['jims','Sport en fitness'],['fitness','Sport en fitness'],['steam','Boeken en games'],['bol.com','Boeken en games'],['standaard boekhandel','Boeken en games'],
 ['zara','Kleding'],['h&m','Kleding'],['primark','Kleding'],['c&a','Kleding'],['vinted','Kleding'],['zalando','Kleding'],['torfs','Schoenen'],['kapper','Kapper'],['kapsalon','Kapper'],
 ['aliexpress','Elektronica en gadgets'],['temu','Elektronica en gadgets'],['amazon','Elektronica en gadgets'],['bambu','3D-printen'],['creality','3D-printen'],['esmoking','E-liquid en vapen'],['nom nomz','E-liquid en vapen'],
 ['booking.com','Verblijf'],['airbnb','Verblijf'],['ryanair','Vervoer'],['brussels airlines','Vervoer'],['tui ','Vervoer'],['fod financi','Belastingen'],['myminfin','Belastingen'],['belastingen','Belastingen'],['bankkosten','Bankkosten'],['beheerskosten','Bankkosten'],
 ['geldopname','Contant geld'],['bancontact geldopname','Contant geld'],['atm ','Contant geld'],['unicef','Goede doelen'],['nationale loterij','Loterij en kansspelen'],['loterie nationale','Loterij en kansspelen'],['national lottery','Loterij en kansspelen'],['lotto','Loterij en kansspelen'],['euromillions','Loterij en kansspelen'],['euro millions','Loterij en kansspelen'],['win for life','Loterij en kansspelen'],['subito','Loterij en kansspelen'],['keno','Loterij en kansspelen'],['krasbiljet','Loterij en kansspelen'],['napoleon games','Loterij en kansspelen'],['napoleonsports','Loterij en kansspelen'],['ladbrokes','Loterij en kansspelen'],['unibet','Loterij en kansspelen'],['bwin','Loterij en kansspelen'],['betfirst','Loterij en kansspelen'],['betcenter','Loterij en kansspelen'],['circus.be','Loterij en kansspelen'],['starcasino','Loterij en kansspelen'],['golden palace','Loterij en kansspelen'],['casino','Loterij en kansspelen'],['e-lotto','Loterij en kansspelen'],['abvv','Vakbond'],['fgtb','Vakbond'],['acv-csc','Vakbond'],['acv puls','Vakbond'],['acv metea','Vakbond'],['aclvb','Vakbond'],['cgslb','Vakbond'],['bbtk','Vakbond'],['vakbond','Vakbond'],['syndicale premie','Vakbond'],['vakbondspremie','Vakbond'],['artsen zonder grenzen','Goede doelen'],['11.11.11','Goede doelen']];
function migCats(){if(S.cats.length&&!S.cfg.ct4&&S.cfg.ct2){S.cfg.ct4=1;addTree();const ls=S.cats.find(c=>c.n==='Loterij en kansspelen');let n=0;const ms=new Set();if(ls)S.tx.forEach(t=>{if(t.c&&t.c!=='ov'&&t.c!==ls.p&&!(cat(t.c)&&cat(t.c).n==='Onvoorzien'))return;if(t.sp&&t.sp.length)return;const c=categorize(t.n+' '+(t.x?.['Tegenpartij']||''),t.a);if(c===ls.id){t.c=c;n++;ms.add('tx-'+t.d.slice(0,7))}});if(!S.demo){mark('cats','cfg',...ms);if(n)setTimeout(()=>toast(`Categorie Loterij en kansspelen toegevoegd, ${n} verrichting${n===1?'':'en'} ingedeeld`),900)}}if(S.cfg.ct2&&!S.cfg.ct3&&S.cats.length){S.cfg.ct3=1;addTree();if(!S.demo){mark('cats','rules','cfg');refineSubs()}else refineSubs(true);return}if(S.cfg.ct2)return;S.cfg.ct3=1;S.cfg.ct2=1;if(S.demo){addTree();refineSubs(true);saveLocal();return}const r=addTree();mark('cats','rules','cfg');const k=refineSubs();if(r.n)setTimeout(()=>toast(`${r.n} categorieën en subcategorieën toegevoegd${k?`, ${k} verrichtingen verfijnd`:''}. Pas ze aan bij Budget.`),900)}
function refineSubs(quiet){let n=0;const ms=new Set();S.tx.forEach(t=>{const fx=x=>{if(!x.c||!kids(x.c).length)return;const c=categorize(t.n,t.a);if(c&&cat(c)?.p===x.c){x.c=c;n++;ms.add('tx-'+t.d.slice(0,7))}};fx(t);(t.sp||[]).forEach(fx)});if(ms.size){if(!quiet)mark(...ms);SC.clear();txVer++}return n}
function addTree(){let n=0;const low=s=>String(s||'').trim().toLowerCase();
 CTREE.forEach(([id,nm,g,subs])=>{let P=cat(id)||S.cats.find(c=>!c.p&&low(c.n)===low(nm));if(!P){P={id:cat(id)?uid():id,n:nm,g,b:''};if(id==='sub'||id==='sav')P.auto=1;const i=S.cats.findIndex(c=>c.id==='ov');S.cats.splice(id==='ov'||id==='sav'||i<0?S.cats.length:i,0,P);n++}
  subs.forEach(sn=>{if(low(P.n)===low(sn)||S.cats.some(c=>c.p===P.id&&low(c.n)===low(sn)))return;const ex=S.cats.find(c=>!c.p&&low(c.n)===low(sn)&&c.id!==P.id&&!kids(c.id).length&&!c.auto);if(ex){if(!+ex.b&&!ex.ro){ex.p=P.id;delete ex.g}return}S.cats.push({id:uid(),n:sn,p:P.id});n++})});
 const ov=cat('ov');if(ov){S.cats=S.cats.filter(c=>c!==ov);const si=S.cats.findIndex(c=>c.id==='sav');S.cats.splice(si<0?S.cats.length:si,0,ov)}
 let r=0;CRULES.forEach(([k,sn])=>{if(S.rules.some(x=>low(x.k)===low(k)&&!(cat(x.c)&&!cat(x.c).p&&kids(x.c).some(c=>low(c.n)===low(sn)))))return;const sc=S.cats.find(c=>c.p&&low(c.n)===low(sn));if(!sc)return;const ex=S.rules.find(x=>low(x.k)===low(k));if(ex){ex.c=sc.id}else S.rules.push({id:uid(),k,min:'',max:'',c:sc.id});r++});
 return{n,r}}
/* ---------- voorbeelddata ---------- */
function demo(){
 let seed=7;const rnd=()=>{seed=(seed*16807)%2147483647;return seed/2147483647};
 const cats=[
  {id:'woon',n:'Wonen',g:'vast',b:850},{id:'nrg',n:'Energie en water',g:'vast',b:190},{id:'verz',n:'Verzekeringen',g:'vast',b:95},
  {id:'sub',n:'Abonnementen',g:'vast',auto:1},{id:'bood',n:'Boodschappen',g:'var',b:480},{id:'auto',n:'Auto en vervoer',g:'var',b:220},
  {id:'dier',n:'Dieren',g:'var',b:120},{id:'hob',n:'Hobby',g:'var',b:60},{id:'vrij',n:'Vrije tijd en uit eten',g:'var',b:80},
  {id:'kled',n:'Kleding',g:'var',b:40},{id:'gez',n:'Gezondheid',g:'var',b:40},{id:'ov',n:'Overig',g:'var',b:30},{id:'sav',n:'Sparen en beleggen',g:'spaar',auto:1}];
 const t0=new Date(),cm=ym(t0),td=today(),tx=[];
 const add=(m,day,a,n,c)=>{const d=m+'-'+p2(day);if(d<=td)tx.push({id:uid(),d,a:Math.round(a*100)/100,n,c})};
 for(let k=-5;k<=0;k++){const m=addM(cm,k);
  add(m,25,2780,'Loon','inc');add(m,10,180,'Groeipakket','inc');
  add(m,1,-850,'Huur','woon');add(m,5,-(170+rnd()*50),'Energieleverancier','nrg');add(m,3,-95,'Verzekering','verz');
  add(m,6,-85,'Telenet internet','sub');add(m,8,-35,'Proximus mobiel','sub');add(m,15,-14,'Streaming','sub');
  ['Colruyt','Delhaize','Aldi','Lidl','Colruyt','Delhaize','Aldi','Colruyt'].forEach((s,i)=>add(m,2+i*3.4|0,-(35+rnd()*60),s,'bood'));
  ['Q8','Shell','TotalEnergies'].forEach((s,i)=>add(m,4+i*9,-(55+rnd()*20),s,'auto'));
  add(m,12,-(40+rnd()*30),'Zooplus','dier');add(m,9,-11.99,'Spotify','ov');if(k<0){const g=tx.find(t=>t.d===m+'-09'&&t.n==='Colruyt')||tx.filter(t=>t.c==='bood'&&t.d.startsWith(m))[2];if(g)g.sh={by:'ik',p:50}}add(m,21,-64,'Gemeenschappelijke boodschappen','bood');{const t=tx[tx.length-1];if(t&&t.n.startsWith('Gemeen'))t.sh={by:'p',p:50}}add(m,22,-(20+rnd()*25),'Tom&Co','dier');
  add(m,14,-(25+rnd()*60),'AliExpress','hob');add(m,19,-(30+rnd()*40),'Restaurant','vrij');add(m,27,-(15+rnd()*25),'Cinema','vrij');
  if(rnd()>.5)add(m,17,-(30+rnd()*50),'Vinted','kled');if(rnd()>.6)add(m,20,-(15+rnd()*20),'Apotheek','gez');
  add(m,26,-200,'Revolut ETF','sav');add(m,26,-150,'Spaarrekening','sav');add(m,28,-61,'Revolut X BTC','sav');add(m,26,-80,'Vakantiepot','sav');if(k>-3)tx.push(...[{id:uid(),d:m+'-12',a:100,n:'Naar Bitvavo',c:'tr',fr:'',to:'',adj:false}].filter(t=>t.d<=td));
 }
 const hist=[];let net=23500;for(let k=-6;k<=-1;k++){net+=300+Math.round(rnd()*500);hist.push({m:addM(cm,k),net,as:net+9200,de:9200-(-k)*0})}
 const nx=(day,mo=0)=>{const d=new Date(t0.getFullYear(),t0.getMonth()+mo,day);if(ymd(d)<td)d.setMonth(d.getMonth()+1);return ymd(d)};
 return{demo:true,
  inc:[{id:uid(),n:'Loon (netto)',a:2780,dag:25},{id:uid(),n:'Groeipakket',a:180,dag:10}],
  cats,tx,
  sub:[{id:uid(),n:'Telenet internet en tv',a:85,f:'m',nx:nx(6)},{id:uid(),n:'Proximus mobiel',a:35,f:'m',nx:nx(8)},{id:uid(),n:'Streaming',a:14,f:'m',nx:nx(15)},{id:uid(),n:'Cloud-opslag',a:30,f:'j',nx:nx(3,4)},{id:uid(),n:'Domeinnaam en hosting',a:60,f:'j',nx:nx(20,7)},{id:uid(),n:'Autoverzekering',a:142,f:'k',nx:nx(1,2)}],
  goal:[{id:uid(),n:'Noodfonds (6 maanden)',d:12000,h:7400,m:150,by:''},{id:uid(),n:'ETF-DCA',d:25000,h:6200,m:200,by:''},{id:uid(),n:'BTC-spaarplan (€2/dag)',d:5000,h:1300,m:61,by:''},{id:uid(),n:'Vakantie',d:2000,h:650,m:80,by:ym(new Date(t0.getFullYear(),t0.getMonth()+8,1))}],
  debt:[{id:uid(),n:'Autolening',s:9200,r:4.9,m:310,dag:5},{id:uid(),n:'Lening woninginrichting',s:2400,r:7.5,m:120,dag:15}],
  acc:[{id:uid(),n:'Zichtrekening',inst:'BNP Paribas Fortis',t:'Zichtrekening',s:1850},{id:uid(),n:'Spaarrekening',inst:'Keytrade Bank',t:'Spaarrekening',s:7400},{id:uid(),n:'Persoonlijke rekening',inst:'Revolut',t:'Zichtrekening',s:310},
   {id:uid(),n:'Kindrekening',inst:'Revolut',t:'Kindrekening',s:420,ap:true},
   {id:uid(),n:'BUX-portefeuille',inst:'BUX',t:'ETF / aandelen',s:0,h:[{id:uid(),c:'VWCE.DE',q:18,k:2100},{id:uid(),c:'IWDA.AS',q:10,k:880},{id:uid(),c:'EUR',q:35}]},
   {id:uid(),n:'Effectenrekening',inst:'Keytrade Bank',t:'ETF / aandelen',s:0,h:[{id:uid(),c:'ASML.AS',q:2,k:1250}]},
   {id:uid(),n:'Revolut X',inst:'Revolut X',t:'Crypto',s:0,h:[{id:uid(),c:'BTC',q:0.0142,k:950},{id:uid(),c:'EUR',q:18}]},{id:uid(),n:'Finst',inst:'Finst',t:'Crypto',s:0,h:[{id:uid(),c:'ETH',q:0.21,k:520},{id:uid(),c:'SOL',q:1.8,k:260},{id:uid(),c:'EUR',q:45}]},
   {id:uid(),n:'Hardware wallet',inst:'Ledger',t:'Cold wallet',s:0,h:[{id:uid(),c:'BTC',q:0.02,k:1100}]},
   {id:uid(),n:'Pensioensparen',inst:'BNP Paribas Fortis',t:'Pensioensparen',s:5600},{id:uid(),n:'Auto',inst:'',t:'Ander bezit',s:14000}],
  hist,
  rules:[['colruyt','bood'],['delhaize','bood'],['aldi','bood'],['lidl','bood'],['q8','auto'],['shell','auto'],['totalenergies','auto'],['telenet','sub'],['proximus','sub'],['netflix','sub'],['spotify','sub'],['zooplus','dier'],['tom&co','dier'],['revolut x','sav'],['dividend','div'],['intrest','div'],['nettorente','div'],['bux','sav'],['bitvavo','tr'],['kucoin','tr'],['eigen rekening','tr'],['apotheek','gez'],['vinted','kled'],['aliexpress','hob'],['temu','hob']].map(([k,c])=>({id:uid(),k,c})),
  proj:{s:'',m:'',r:6,i:2,y:20},px:{BTC:{p:88000,d:''},ETH:{p:3100,d:''},SOL:{p:190,d:''}},sp:{'VWCE.DE':{p:142,d:'',s:'ETF'},'IWDA.AS':{p:104,d:'',s:'ETF'},'ASML.AS':{p:690,d:'',s:'Aandeel'}},cfg:{...CFG0,pn:'Partner'},dca:[],
  docs:[{id:uid(),n:'Wasmachine',t:'Garantie',p:'Krefel',e:ymd(new Date(t0.getFullYear(),t0.getMonth()+1,t0.getDate()+10)),a:649,r:''},{id:uid(),n:'Brandverzekering woning',t:'Verzekeringspolis',p:'Verzekeraar',e:ymd(new Date(t0.getFullYear()+1,2,1)),a:420,r:''},{id:uid(),n:'Energiecontract',t:'Contract',p:'Energieleverancier',e:ymd(new Date(t0.getFullYear(),t0.getMonth()+4,1)),a:'',r:''}],
  scen:[{id:uid(),n:'Autokeuring en onderhoud',a:-380,d:ymd(new Date(t0.getFullYear(),t0.getMonth()+1,18))},{id:uid(),n:'Eindejaarspremie',a:900,d:ymd(new Date(t0.getFullYear(),t0.getMonth(),t0.getDate()+6))}]};
}
const blank=()=>({inc:[],cats:[{id:'sub',n:'Abonnementen',g:'vast',auto:1},{id:'ov',n:'Overig',g:'var',b:0},{id:'sav',n:'Sparen en beleggen',g:'spaar',auto:1}],tx:[],sub:[],goal:[],debt:[],acc:[],hist:[],rules:[],pay:[],imp:[],lb:[],proj:{s:'',m:'',r:6,i:2,y:20},px:{},sp:{},cfg:{...CFG0},docs:[],scen:[]});

/* ---------- laden / migreren ---------- */
let S=null;
try{S=JSON.parse(localStorage.getItem(LKEY))}catch(e){}
if(!S||!S.cats){
 let o=null;try{o=JSON.parse(localStorage.getItem(OLD))}catch(e){}
 if(o&&o.inc&&!o.demo){
  S=blank();S.inc=o.inc.map(x=>({id:uid(),n:x.n,a:x.a}));
  (o.exp||[]).forEach(x=>S.cats.splice(-1,0,{id:uid(),n:x.n,g:x.c==='vast'?'vast':'var',b:x.b}));
  S.sub=(o.sub||[]).map(x=>({id:uid(),n:x.n,a:x.a,f:x.f||'m',nx:''}));
  S.goal=(o.goal||[]).map(x=>({id:uid(),n:x.n,d:x.d,h:x.h,m:x.m,by:''}));
  (o.acc||[]).forEach(x=>+x.s<0?S.debt.push({id:uid(),n:x.n,s:-x.s,r:0,m:0}):S.acc.push({id:uid(),n:x.n,t:TYPES.includes(x.t)?x.t:'Ander bezit',s:x.s}));
 }else{S=demo();window.__mfLeeg=1}
}
function norm(){S.cfg={...CFG0,...(S.cfg||{})};if(!Array.isArray(S.cfg.ign))S.cfg.ign=[];['pl','docs','scen','rules','pay','imp','lb','hist','sub','goal','debt','acc','inc','tx','dca'].forEach(k=>{if(!Array.isArray(S[k]))S[k]=[]});if(!S.px)S.px={};if(!S.sp||Array.isArray(S.sp))S.sp={};if(!S.proj)S.proj={s:'',m:'',r:6,i:2,y:20}}
norm();
/* coRun: proefrun van een import op een kopie, daarvan wordt niets bewaard. coIn: import bezig. coW: waarop ze nog moet wachten */
let coRun=0,coIn=0,coW=[];
const saveLocal=()=>{if(coRun)return;try{localStorage.setItem(LKEY,JSON.stringify(S))}catch(e){}};

/* ---------- sync ---------- */
let db=null,uidU=null,dirty=new Set(),syncT=null,writing=false,remoteReady=false;
const setSync=(t,c)=>{$('sync').textContent=t;$('sync').style.setProperty('--sync',c);try{document.documentElement.style.setProperty('--sync',c);if(t==='Gesynchroniseerd'){const n=new Date(),s=n.toLocaleTimeString('nl-BE',{hour:'2-digit',minute:'2-digit'});localStorage.setItem('mf-lastsync',n.toLocaleDateString('nl-BE',{day:'numeric',month:'short'})+' '+s);$('sync').dataset.t=' · '+s}else delete $('sync').dataset.t;const d=$('x3SyncDot');if(d){d.title=t;d.setAttribute('aria-label','Synchronisatie: '+t)}}catch(e){}$('setSync').textContent=t==='Gesynchroniseerd'?'Je gegevens worden privé bewaard in je Claude-account en zijn op al je toestellen hetzelfde. Niemand anders kan ze lezen.':t};
const docPath=k=>'data/users/'+uidU+'/'+k;
function mark(...ks){SC.clear();if(ks.some(k=>String(k).startsWith('tx')))txVer++;S.demo=false;if(typeof apkRefresh==='function')apkRefresh();ks.forEach(k=>dirty.add(k));saveLocal();if(db&&remoteReady){clearTimeout(syncT);syncT=setTimeout(flush,700);setSync('Opslaan…','#ffd27a')}}
const txMonths=()=>[...new Set(S.tx.map(t=>t.d.slice(0,7)))];
async function flush(){
 if(writing||!db)return;writing=true;
 try{
  while(dirty.size){const k=dirty.values().next().value;dirty.delete(k);
   let data;
   if(k.startsWith('tx-')){const m=k.slice(3);const items=S.tx.filter(t=>t.d.startsWith(m));data={items}}
   else data={items:S[k]};
   if(k.startsWith('tx-')&&!data.items.length)await db.doc(docPath(k)).delete();
   else await db.doc(docPath(k)).set(data);
  }
  setSync('Gesynchroniseerd','#8fd3ff');
 }catch(e){setSync('Opslaan mislukt — staat wel op dit toestel','#ff5c8a');console.warn(e)}
 writing=false;if(dirty.size)flush();
}
function fromDocs(docs){
 const n=blank();n.cats=[];n.tx=[];
 docs.forEach(d=>{const id=d.id??d.ref?.id;const v=d.data()||{};if(!id)return;
  if(id.startsWith('tx-'))n.tx.push(...(v.items||[]));else if(SECS.includes(id))n[id]=v.items??n[id];});
 if(!n.cats.length)n.cats=blank().cats;
 n.cfg={...CFG0,...(Array.isArray(n.cfg)?{}:n.cfg||{})};
 return n;
}
function pushAll(){SECS.forEach(k=>dirty.add(k));txMonths().forEach(m=>dirty.add('tx-'+m));flush()}
async function initSync(){
 const timer=setTimeout(()=>{if(!remoteReady)setSync('Alleen op dit toestel bewaard','#a9c3dd')},10000);
 try{
  db=await claude.use('db');const user=await claude.use('user');
  if(!db||!user){clearTimeout(timer);db=null;setSync('Alleen op dit toestel bewaard','#a9c3dd');return}
  uidU=await user.id();
  const col=db.collection('data/users/'+uidU);
  const snap=await col.get();clearTimeout(timer);
  if(snap.docs.length){S=fromDocs(snap.docs);S.demo=false;saveLocal();remoteReady=true;renderAll();setSync('Gesynchroniseerd','#8fd3ff')}
  else if(!snap.metadata?.fromCache){remoteReady=true;if(!S.demo)pushAll();else setSync('Klaar om te synchroniseren — je eerste wijziging wordt opgeslagen','#8fd3ff')}
  else{setSync('Offline — wijzigingen blijven op dit toestel','#a9c3dd');remoteReady=true}
  col.onSnapshot(s=>{
   if(s.metadata?.hasPendingWrites||s.metadata?.fromCache||dirty.size||writing||!s.docs.length)return;
   const a=document.activeElement;if(a&&/INPUT|SELECT|TEXTAREA/.test(a.tagName))return;
   const n=fromDocs(s.docs);if(JSON.stringify(strip(n))!==JSON.stringify(strip(S))){S=n;S.demo=false;saveLocal();renderAll()}
  });
 }catch(e){clearTimeout(timer);console.warn(e);db=null;setSync('Alleen op dit toestel bewaard','#a9c3dd')}
}
const strip=o=>{const c={...o};delete c.demo;c.tx=[...(c.tx||[])].sort((a,b)=>a.id<b.id?-1:1);return c};

/* ---------- berekeningen ---------- */
let SC=new Map();
const sd=()=>Math.min(28,Math.max(1,parseInt(S.cfg?.sd)||1));
const per=m=>[m+'-'+p2(sd()),addM(m,1)+'-'+p2(sd())];
const curPer=()=>{const d=new Date();return d.getDate()<sd()?addM(ym(d),-1):ym(d)};
const perLbl=m=>{if(sd()===1)return mLbl(m);const[s,e]=per(m);const ed=pd(e);ed.setDate(ed.getDate()-1);return dLbl(s)+' – '+dLbl(ymd(ed))};
const perOf=d=>{const m=d.slice(0,7);return +d.slice(8,10)<sd()?addM(m,-1):m};
let cur=curPer();
const cat=id=>S.cats.find(c=>c.id===id);
const catP=id=>{const c=cat(id);return c&&c.p&&cat(c.p)?cat(c.p):c};
const catG=id=>catP(id)?.g;
const kids=id=>S.cats.filter(c=>c.p===id);
const catIn=(id,p)=>id===p||cat(id)?.p===p;
const catName=id=>{if(id==='tr')return'Overboeking';if(id==='inc')return'Inkomen';if(id==='div')return'Dividend en rente';const c=cat(id);if(!c)return'Niet ingedeeld';const p=c.p&&cat(c.p),ic=(p||c).ic?(p||c).ic+' ':'';return p?`${ic}${p.n} › ${c.n}`:ic+c.n};
const catCol=id=>{if(id==='inc')return'#8fd3ff';if(id==='div')return'#7fe0c2';if(id==='tr')return'#a9c3dd';const P=catP(id);if(P&&P.col)return P.col;const i=S.cats.filter(c=>!c.p).findIndex(c=>c.id===P?.id);return i<0?'#555':PAL[i%PAL.length]};
/* een vaste kost met een einddatum telt niet meer mee zodra die voorbij is */
const subUit=s=>!!(s.end&&s.end<today());
const subM=s=>subUit(s)?0:(+s.a||0)*(FR[s.f]||FR.m)[1];
const subTot=()=>sum(S.sub,subM);
/* een bereikt doel vraagt niets meer, en de laatste inleg is nooit meer dan wat nog ontbreekt */
const goalM=(x,k=0)=>{const m=+x.m||0,d=+x.d||0;return d>0?Math.min(m,Math.max(0,d-(+x.h||0)-k*m)):m};
const goalTot=()=>sum(S.goal,x=>goalM(x));
const debtTot=()=>sum(S.debt,x=>x.s)+(typeof x20AplLeft==='function'?x20AplLeft():0);
const debtPay=()=>sum(S.debt,x=>x.m);
const budOf=c=>c.auto?(c.id==='sub'?sum(S.sub.filter(vkAbo),subM):c.id==='sav'?goalTot():0):(+c.b||0);
const mtx=m=>{const[s,e]=per(m);return S.tx.filter(t=>t.d>=s&&t.d<e)};
function parts(t){if(t.c==='tr'||t.c==='set')return[];if(t.ac){const a=S.acc.find(x=>x.id===t.ac);if(a&&!own(a))return[]}const sg=Math.sign(+t.a)||-1;let ps=t.sp&&t.sp.length?t.sp.map(s=>({c:s.c,a:sg*Math.abs(+s.a||0)})):[{c:t.c,a:+t.a||0}];if(t.sh){const k=1-(+t.sh.p||0)/100;ps=ps.map(x=>({c:x.c,a:x.a*k}))}return ps}
const SAVT=/^(Spaarrekening|ETF \/ aandelen|Effectenrekening|Crypto|Crypto-exchange|Cold wallet|Pensioensparen)$/;
function trSav(tx){let s=0;const A=id=>id&&S.acc.find(a=>a.id===id);const isS=a=>a&&own(a)&&SAVT.test(a.t),isL=a=>a&&own(a)&&!SAVT.test(a.t)&&a.t!=='Ander bezit';
 tx.forEach(t=>{if(t.c!=='tr')return;const pair=t.pr&&S.tx.some(u=>u.id===t.pr);if(pair&&+t.a>0)return;const f=A(t.fr),to=A(t.to),v=Math.abs(+t.a||0);if(isL(f)&&isS(to))s+=v;else if(isS(f)&&isL(to))s-=v});return s}
function monthStats(m){
 if(SC.has(m))return SC.get(m);
 const tx=mtx(m),by={};let inc=0;
 let div=0;tx.forEach(t=>parts(t).forEach(x=>{if(x.c==='inc'||x.c==='div'){inc+=x.a;if(x.c==='div')div+=x.a}else by[x.c]=(by[x.c]||0)-x.a}));
 const bd={...by};for(const k in bd){const c=cat(k);if(c&&c.p&&cat(c.p))by[c.p]=(by[c.p]||0)+bd[k]}
 let exp=0,sav=0;for(const k in bd){(catG(k)==='spaar')?sav+=bd[k]:exp+=bd[k]}
 const trs=trSav(tx);sav+=trs;
 const r={inc,exp,sav,trs,by,bd,div,n:tx.length,...rlExtra(tx)};SC.set(m,r);return r;
}
function avail(c,m){const b=budOf(c);if(!c.ro)return b;const first=S.tx.reduce((a,t)=>t.d<a?t.d:a,'9999');if(first==='9999')return b;let mm=perOf(first),carry=0,g=0;if(mm<addM(m,-12))mm=addM(m,-12);while(mm<m&&g++<13){carry+=b-(monthStats(mm).by[c.id]||0);mm=addM(mm,1)}return b+carry}
const px=c=>c==='EUR'?1:(+S.px?.[c]?.p||0);
const up=c=>String(c||'').toUpperCase().trim();
const fxRate=cur=>{cur=up(cur);if(!cur||cur==='EUR')return 1;const F=S.cfg.fx||{};const r=+F[cur]||(/^(USDT|USDC|BUSD|FDUSD|DAI)$/.test(cur)?+F.USD:0);return r||0};
const toEur=(v,cur)=>{const r=fxRate(cur);return r?v/r:v};
const seeFx=cur=>{cur=up(cur);if(!cur||cur==='EUR')return;S.cfg.fxs=S.cfg.fxs||[];if(!S.cfg.fxs.includes(cur)){S.cfg.fxs.push(cur);mark('cfg')}};
const spx=c=>+S.sp?.[c]?.p||0;
const hPrice=(a,x)=>{const c=up(x.c);return c==='EUR'?1:isCx(a.t)?px(c):spx(c)};
const hVal=(a,x)=>(+x.q||0)*hPrice(a,x);
const accVal=a=>HOLD_T.includes(a.t)&&a.h&&a.h.length?sum(a.h,x=>hVal(a,x)):(+a.s||0);
/* van welk kind is deze rekening? De kindrekening zelf, een pocket eronder, of een rekening op naam van het kind. Leeg = niet van een kind */
function kidOf(a){if(!a)return'';if(a.t==='Kindrekening')return a.id;const K=x=>x&&x.t==='Kindrekening';if(a.sub){const p=S.acc.find(x=>x.id===a.sub);if(K(p))return p.id;if(p)return''}const w=a.who&&a.who!=='Samen'?normN(a.who):'';if(w.length<3)return'';const p=S.acc.find(x=>K(x)&&(' '+normN((x.who||'')+' '+(x.kn||'')+' '+(x.n||''))+' ').includes(' '+w+' '));return p?p.id:''}
const own=a=>!a.ap&&!kidOf(a);
const ibanN=s=>String(s||'').replace(/[\s.\-]/g,'').toUpperCase();
const IBLEN={BE:16,NL:18,DE:22,FR:27,LU:20,GB:22,ES:24,IT:27,LT:20,IE:22,AT:20,CH:21,PT:25,PL:28,DK:18,FI:18,SE:24,NO:15,MT:31,EE:20,LV:21,CY:28,GR:27,HR:21,SI:19,SK:24,CZ:24,HU:28,RO:24,BG:22};
function ibanOk(s){const v=ibanN(s);if(!/^[A-Z]{2}\d{2}[A-Z0-9]{10,30}$/.test(v))return false;if(IBLEN[v.slice(0,2)]&&v.length!==IBLEN[v.slice(0,2)])return false;if(/^[A-Z]{2}\d{2}ZZZ/.test(v))return false;const r=(v.slice(4)+v.slice(0,4)).replace(/[A-Z]/g,c=>c.charCodeAt(0)-55);let m=0;for(const ch of r)m=(m*10+ +ch)%97;return m===1}
const ibanFmt=s=>ibanN(s).replace(/(.{4})/g,'$1 ').trim();
const IBAN_RE=/\b[A-Z]{2}\d{2}(?: ?[A-Z0-9]{4}){2,7}(?: ?[A-Z0-9]{1,3})?\b/g;
function beOld(s){const d=String(s).replace(/\D/g,'');if(d.length!==12)return'';const c=+d.slice(10),r=+d.slice(0,10)%97||97;if(r!==c)return'';const n=BigInt(d+'111400');const ck=98n-n%97n;return'BE'+String(ck).padStart(2,'0')+d}
const ibansIn=t=>{const out=[];String(t||'').replace(/(?:rekening|rek\.?|account|nr\.?|nummer)\s*:?\s*(\d{3}-\d{7}-\d{2})\b/gi,(m,o)=>{const i=beOld(o);if(i&&!out.includes(i))out.push(i);return m});(String(t||'').toUpperCase().match(IBAN_RE)||[]).forEach(m=>{const tk=m.trim().split(/\s+/);let hit='';for(let k=tk.length;k>=1&&!hit;k--){const c=tk.slice(0,k).join('');if(c.length>=15&&ibanOk(c))hit=c}if(!hit){const f=tk.join(''),L0=IBLEN[f.slice(0,2)];if(L0){if(f.length>=L0&&ibanOk(f.slice(0,L0)))hit=f.slice(0,L0)}else for(let L=Math.min(34,f.length);L>=15&&!hit;L--){const c=f.slice(0,L);if(ibanOk(c))hit=c}}if(hit&&!out.includes(hit))out.push(hit)});return out};
function bankOf(s){const v=ibanN(s);if(/^LT\d{2}325/.test(v))return'Revolut';if(!v.startsWith('BE')||!ibanOk(v))return'';const c=+v.slice(4,7);
 if(c===651)return'Keytrade Bank';if(c===967)return'Wise';if(c===905)return'Revolut';if(c<=49||(c>=140&&c<=149)||(c>=200&&c<=299))return'BNP Paribas Fortis';if((c>=50&&c<=99)||(c>=550&&c<=560))return'Belfius';if((c>=400&&c<=499)||(c>=730&&c<=749))return'KBC';if((c>=300&&c<=399)||c===630||c===631)return'ING';if(c===973||c===979)return'Argenta';if(c===103)return'Crelan';return''}
function findAcc(s,pool){pool=pool||S.acc.filter(a=>!HOLD_T.includes(a.t));const raw=String(s||'').trim();if(!raw)return null;const v=ibanN(raw),dg=raw.replace(/\D/g,''),D=a=>ibanN(a.nr).replace(/\D/g,'');
 return pool.find(a=>a.nr&&ibanN(a.nr)===v)||pool.find(a=>(a.nrs||[]).some(x=>ibanN(x)===v))||(dg.length>=4&&!/[a-z]{3}/i.test(raw)?pool.find(a=>a.nr&&D(a).endsWith(dg))||(dg.length>=8?pool.find(a=>a.nr&&D(a).length>=8&&dg.endsWith(D(a).slice(-8))):null):null)||pool.find(a=>a.n&&a.n.trim().toLowerCase()===raw.toLowerCase())||null}
const accLbl=a=>{if(!a)return'';const n=String(a.n||TLBL(a.t)).replace(/[\uFFFD\uFFFC]+/g,'').replace(/\s{2,}/g,' ').trim()||TLBL(a.t);const tail=a.nr?(ibanOk(a.nr)?ibanN(a.nr).slice(-4):String(a.nr)):'';return n+(tail&&!n.replace(/\s/g,'').includes(tail.replace(/\s/g,''))?' · '+(ibanOk(a.nr)?'…'+tail:tail):'')};
const newAccVal=ib=>`+|Zichtrekening|${bankOf(ib)||'Rekening'} ${ibanN(ib).slice(-4)}|${ibanN(ib)}`;
let txVer=0,_hc=null,_hv=-1;
const NNC=new Map();const normN0=s=>String(s||'').toLowerCase().replace(/\b[a-z]{2}\d{2}(?: ?[a-z0-9]{4}){2,7}\b/g,' ').replace(/\d[\d.,:/\-]*/g,' ').replace(/[^a-zà-ÿ&]+/g,' ').replace(/\b(betaling|aankoop|bancontact|maestro|visa|debetkaart|kaart|via|met|naar|van|aan|op|de|het|een|nr|ref|referentie|mededeling|europese|domiciliering|overschrijving|instantoverschrijving|payment|card|to|from|bij|uw|valutadatum|datum|uur)\b/g,' ').replace(/\s+/g,' ').trim().split(' ').filter(w=>w.length>1).slice(0,3).join(' ');
const normN=s=>{const k=String(s||'');let v=NNC.get(k);if(v===undefined){v=normN0(k);if(NNC.size>50000)NNC.clear();NNC.set(k,v)}return v};
function histCat(n,a){if(_hv!==txVer||!_hc){_hc={};S.tx.forEach(t=>{if(!t.c||t.c==='tr'||t.c==='set'||t.sp)return;const k=normN(t.n);if(k.length<3)return;const kk=(+t.a>0?'+':'-')+k;const o=_hc[kk]=_hc[kk]||{};o[t.c]=(o[t.c]||0)+1});_hv=txVer}
 const k=normN(n);if(k.length<3)return'';const sg=a==null||a===''?['-','+']:[+a>0?'+':'-'];for(const s of sg){const o=_hc[s+k];if(!o)continue;const E=Object.entries(o).sort((x,y)=>y[1]-x[1]),tot=E.reduce((q,x)=>q+x[1],0);if(E[0][1]>=2&&E[0][1]/tot>=.7)return E[0][0]}return''}
const CASH_T=['Zichtrekening','Spaarrekening','Kindrekening','Gezamenlijke rekening','Pensioensparen','Ander bezit'];
const accName=id=>S.acc.find(a=>a.id===id)?.n||'Andere rekening';
const assets=()=>sum(S.acc.filter(own),accVal);
const apartTot=()=>sum(S.acc.filter(a=>!own(a)),accVal);
const netW=()=>assets()-debtTot();
const plan=()=>{const inc=sum(S.inc,x=>x.a);const g={vast:0,var:0,spaar:0};S.cats.forEach(c=>g[c.g]=(g[c.g]||0)+budOf(c));/* vaste kosten waarvoor nog geen budget is: toch meetellen */const nb=sum(rlTekort(),x=>x.t);g.vast+=nb;return{inc,...g,free:inc-g.vast-g.var-g.spaar}};
function nextPay(s){if(!s.nx)return null;let d=pd(s.nx);const t=pd(today());let g=0;while(d<t&&g++<600){const fr=FR[s.f]||FR.m;if(fr[2])d.setMonth(d.getMonth()+fr[2]);else d.setDate(d.getDate()+7)}return s.end&&ymd(d)>s.end?null:d}
function payments(days){const out=[],t=pd(today()),end=new Date(t);end.setDate(end.getDate()+days);
 S.sub.forEach(s=>{let d=nextPay(s);let g=0;while(d&&d<=end&&!(s.end&&ymd(d)>s.end)&&g++<60){out.push({d:new Date(d),s});const fr=FR[s.f]||FR.m;if(fr[2])d.setMonth(d.getMonth()+fr[2]);else d.setDate(d.getDate()+7)}});
 return out.sort((a,b)=>a.d-b.d)}
function payoff(x){const b0=+x.s||0,r=(+x.r||0)/1200,m=+x.m||0;if(b0<=0)return{n:0,int:0};if(m<=b0*r)return null;let b=b0,n=0,int=0;while(b>0.005&&n<1200){const i=b*r;int+=i;b=b+i-m;n++}return{n,int}}
const inMonths=n=>{const d=new Date();d.setMonth(d.getMonth()+n);return d.toLocaleDateString('nl-BE',{month:'long',year:'numeric'})};
function suggestKw(n){const w=String(n||'').toLowerCase().replace(/[^a-z0-9à-ÿ&.\s-]/g,' ').split(/\s+/).filter(x=>x.length>=4&&!/^(betaling|aankoop|kaart|debetkaart|overschrijving|domiciliering|naar|van|met|nummer|bancontact|europese|europe|payment|card)$/.test(x)&&!/\d{3,}/.test(x));return w[0]||''}
function payOf(n,cps){for(const x of cps||[]){const p=findAcc(x,S.pay.filter(p=>p.nr));if(p)return p}const s=String(n||'').toLowerCase();return S.pay.filter(p=>p.n&&p.n.trim().length>=3&&s.includes(p.n.trim().toLowerCase())).sort((a,b)=>b.n.length-a.n.length)[0]||null}
function categorize(n,a){{const p=S.pay&&S.pay.length?payOf(n):null;if(p&&p.c&&(p.c!=='inc'||a==null||+a>0))return p.c}const s=String(n||'').toLowerCase(),v=Math.abs(+a||0);const r=S.rules.find(r=>{if(!r.k&&r.min===''&&r.max===''||!r.c)return false;if(r.ac)return false;if(r.sg&&a!=null&&Math.sign(+a)!==r.sg)return false;if(r.k&&!s.includes(String(r.k).toLowerCase()))return false;if(a!=null&&r.min!==''&&r.min!=null&&v<+r.min)return false;if(a!=null&&r.max!==''&&r.max!=null&&v>+r.max)return false;return!!(r.k||a!=null)});return r?r.c:histCat(n,a)}

/* ---------- grafiek ---------- */
function lineChart(svg,series,opt={}){
 const W=svg.clientWidth||600,H=+svg.getAttribute('height'),pr=10,pt=12,pb=26;const fa=v=>{const a=Math.abs(v),s=v<0?'−':'';return a>=1e6?`${s}€ ${String(Math.round(a/1e5)/10).replace('.',',')} mln`:a>=1e4?`${s}€ ${Math.round(a/1000)}k`:f(v).replace(/\s/g,' ')};let pl=58;
 const all=series.flatMap(s=>s.pts.map(p=>p[1]));if(!all.length){svg.innerHTML=`<text x="0" y="${H/2}">Nog geen gegevens</text>`;return}
 let lo=Math.min(0,...all),hi=Math.max(...all);if(hi===lo)hi=lo+1;pl=Math.max(44,Math.min(90,12+7.2*Math.max(...[0,1,2,3].map(k=>fa(lo+(hi-lo)*k/3).length))));
 const n=Math.max(...series.map(s=>s.pts.length));
 const X=i=>pl+(n<2?0:i*(W-pl-pr)/(n-1)),Y=v=>pt+(hi-v)/(hi-lo)*(H-pt-pb);
 let g='';
 for(let k=0;k<=3;k++){const v=lo+(hi-lo)*k/3,y=Y(v);g+=`<line x1="${pl}" x2="${W-pr}" y1="${y}" y2="${y}" stroke="#21466f"/><text x="${pl-8}" y="${y+4}" text-anchor="end">${esc(fa(v))}</text>`}
 const lab=opt.labels||[];const step=Math.ceil(n/Math.max(2,Math.floor((W-pl)/70)));
 lab.forEach((l,i)=>{if(i%step===0||i===n-1)g+=`<text x="${X(i)}" y="${H-6}" text-anchor="${i===0?'start':i===n-1?'end':'middle'}">${esc(l)}</text>`});
 series.forEach(s=>{const d=s.pts.map((p,i)=>(i?'L':'M')+X(i).toFixed(1)+' '+Y(p[1]).toFixed(1)).join(' ');
  if(s.fill)g+=`<path d="${d} L${X(s.pts.length-1)} ${Y(lo)} L${X(0)} ${Y(lo)}Z" fill="${s.c}" opacity=".15"/>`;
  g+=`<path d="${d}" fill="none" stroke="${s.c}" stroke-width="2.5" stroke-linejoin="round"/>`;
  const l=s.pts[s.pts.length-1];if(l&&s.dot)g+=`<circle cx="${X(s.pts.length-1)}" cy="${Y(l[1])}" r="4.5" fill="${s.c}"/>`});
 svg.innerHTML=g;
}

/* ---------- invoerhelpers ---------- */
const txt=(k,x,fl,lb,ph=lb)=>`<input aria-label="${lb}" title="${lb}" placeholder="${ph}" data-k="${k}" data-id="${x.id}" data-f="${fl}" value="${esc(x[fl])}">`;
const nr=(k,x,fl,lb,ph='0')=>`<input class="num" inputmode="decimal" aria-label="${lb}" title="${lb}" placeholder="${ph}" data-k="${k}" data-id="${x.id}" data-f="${fl}" data-n="1" value="${x[fl]===''||x[fl]==null?'':esc(String(x[fl]).replace('.',','))}">`;
const sel=(k,x,fl,opts,ph)=>`<select aria-label="${ph}" data-k="${k}" data-id="${x.id}" data-f="${fl}">${opts.map(([v,l])=>`<option value="${esc(v)}"${v===x[fl]?' selected':''}>${esc(l)}</option>`).join('')}</select>`;
const dt=(k,x,fl,ph,type='date')=>`<input type="${type}" aria-label="${ph}" data-k="${k}" data-id="${x.id}" data-f="${fl}" value="${esc(x[fl]||'')}">`;
const del=(k,x)=>`<button class="del" data-del="${k}" data-id="${x.id}" aria-label="Verwijder ${esc(x.n||x.k||'')}">×</button>`;
const catOpts=(withInc)=>[...(withInc?[['inc','Inkomen'],['div','Dividend en rente'],['tr','Overboeking eigen rekening']]:[]),...S.cats.filter(c=>!c.p||!cat(c.p)).flatMap(c=>[[c.id,c.n],...kids(c.id).map(k=>[k.id,'\u00a0\u00a0\u00a0↳ '+k.n])]),['','Niet ingedeeld']];

/* ---------- overzicht ---------- */
function autoSnap(){if(S.demo)return;const m=ym(new Date()),v={m,net:Math.round(netW()),as:Math.round(assets()),de:Math.round(debtTot())};try{const G=kcBreak().G;v.g={};for(const k in G)if(k!=='kind'&&k!=='apart')v.g[k]=Math.round(G[k].v)}catch(x){}const e=S.hist.find(x=>x.m===m);if(!e||e.net!==v.net||e.as!==v.as||!e.g){S.hist=S.hist.filter(x=>x.m!==m);S.hist.push(v);mark('hist')}}
function rOverzicht(){autoSnap();try{rGaps($('oGaps'),5)}catch(e){}try{rRises($('oRise'))}catch(e){}try{rImpRem()}catch(e){}try{rOvX()}catch(e){}
 const st=monthStats(cur),pl=plan(),left=st.inc-st.exp-st.sav,isNow=cur===curPer();
 const budExp=pl.vast+pl.var,hasTx=st.n>0;
 const h=$('oHead');
 if(!hasTx)h.innerHTML=`Nog geen verrichtingen in ${esc(mLbl(cur,{month:'long'}))}`;
 else if(isNow){const bl=budExp-st.exp;h.innerHTML=bl>=0?`Nog <em>${f(bl)}</em> budget over in ${esc(mLbl(cur,{month:'long'}))}`:`Je zit <em class="neg">${f(-bl)}</em> boven budget in ${esc(mLbl(cur,{month:'long'}))}`}
 else if(left>=0)h.innerHTML=`Je houdt in ${esc(mLbl(cur,{month:'long'}))} <em>${f(left)}</em> over`;
 else h.innerHTML=`Je gaf in ${esc(mLbl(cur,{month:'long'}))} <em class="neg">${f(-left)}</em> meer uit dan er binnenkwam`;
 $('demoNote').hidden=!S.demo;
 const liquid=kcBufVal();
 const avgX=x9Avg(6),monthly=avgX>0?avgX:budExp+debtPay();const nf=monthly?liquid/monthly:0;
 const last=[...S.hist].sort((a,b)=>a.m<b.m?-1:1).filter(x=>x.m<ym(new Date())).pop();
 const dNet=last?netW()-last.net:null;
 const K=[['Inkomsten',f(st.inc),`gepland ${f(pl.inc)}`],['Uitgaven',f(st.exp),`budget ${f(budExp)}`],['Gespaard en belegd',f(st.sav),rlPctT([st])+(st.trs?` · ${f(st.trs)} via overboekingen`:'')],
  ['Nettovermogen',f(netW()),dNet==null?'':(dNet>=0?'+':'')+f(dNet)+' sinds '+mLbl(last.m,{month:'short'})],['Noodbuffer',nf?String(Math.floor(nf*10)/10).replace('.',',')+' mnd':'–',`${f(liquid)} op zicht en spaar${avgX>0?'':' (op basis van je budget)'}`]];
 $('oKpi').innerHTML=K.map(([a,b,c])=>`<div><span>${a}</span><b>${b}</b><small>${esc(c)}</small></div>`).join('');
 const rows=S.cats.filter(c=>!c.p&&c.g!=='spaar').map(c=>({c,s:st.by[c.id]||0,b:budOf(c)})).filter(r=>r.s||r.b).sort((a,b)=>b.s-a.s);
 const mx=Math.max(1,...rows.map(r=>Math.max(r.s,r.b)));
 const un=st.by['']||0;
 $('oCats').innerHTML=rows.map(r=>`<div class="hb"><span>${esc(r.c.n)}</span><div class="tr"><i class="${r.b&&r.s>r.b?'over':''}" style="width:${r.s/mx*100}%"></i>${r.b?`<u style="left:${r.b/mx*100}%"></u>`:''}</div><span class="num">${f(r.s)}<small class="mut"> / ${f(r.b)}</small></span></div>`).join('')+(un?`<p class="mut" style="font-size:13px">${f(un)} nog niet ingedeeld — <a href="#verrichtingen" style="color:var(--sky)">indelen</a></p>`:'')+'<p class="mut" style="font-size:13px;margin-bottom:0">Het witte streepje is je budget.</p>';
 const ms=[...Array(6)].map((_,i)=>addM(cur,i-5)).map(m=>({m,...monthStats(m)}));const m6=Math.max(1,...ms.map(x=>Math.max(x.inc,x.exp)));
 $('o6').innerHTML=ms.map(x=>`<div><div class="pr"><i style="height:${x.inc/m6*100}%" title="Inkomsten ${f(x.inc)}"></i><i style="height:${x.exp/m6*100}%" title="Uitgaven ${f(x.exp)}"></i></div><small>${esc(mLbl(x.m,{month:'short'}))}</small></div>`).join('');
 drawNet($('oNet'));
 const al=[];
 rows.filter(r=>r.b&&r.s>r.b).forEach(r=>al.push(['',`${esc(r.c.n)} zit ${f(r.s-r.b)} boven budget.`]));
 if(isNow){const dl=Math.max(1,Math.round((pd(per(cur)[1])-pd(today()))/864e5));const varLeft=sum(S.cats.filter(c=>c.g==='var'),c=>budOf(c)-(st.by[c.id]||0));
  al.push([varLeft>=0?'ok':'',varLeft>=0?`Nog ${f(varLeft)} variabel budget voor ${dl} dagen: ongeveer ${f(varLeft/dl)} per dag.`:`Je variabele budget is ${f(-varLeft)} overschreden.`])}
 if(pl.free<0)al.push(['',`Je plan is ${f(-pl.free)} per maand te krap: je budget, abonnementen en spaarinleg zijn hoger dan je inkomen.`]);
 else if(pl.free>0)al.push(['ok',`${f(pl.free)} van je maandinkomen heeft nog geen bestemming in je budget.`]);
 if(monthly&&nf<3)al.push(['',`Je noodbuffer dekt minder dan 3 maanden aan vaste en variabele kosten.`]);
 {const t=pd(today()),ws=new Date(t);ws.setDate(t.getDate()-((t.getDay()+6)%7));const wsS=ymd(ws);let wk=0;S.tx.filter(x=>x.d>=wsS&&x.d<=today()).forEach(x=>parts(x).forEach(q=>{if(q.c!=='inc'&&catG(q.c)==='var')wk-=q.a}));const wb=pl.var*12/52;if(isNow&&wb)al.push([wk<=wb?'ok':'',`Deze week ${f(wk)} variabel uitgegeven van ongeveer ${f(wb)} per week.`])}
 S.docs.filter(d=>d.e).forEach(d=>{const n=Math.round((pd(d.e)-pd(today()))/864e5);if(n>=0&&n<=60)al.push(['',`${esc(DOCT.includes(d.t)?d.t:'Document')} ‘${esc(d.n||'zonder titel')}’ loopt af over ${n} dagen.`])});
 {const b=shareBal();if(Math.abs(b)>=1)al.push(['ok',b>0?`${esc(pn())} is je ${f2(b)} verschuldigd.`:`Je bent ${esc(pn())} ${f2(-b)} verschuldigd.`])}
 const soon=payments(7);if(soon.length)al.push(['ok',`Deze week: ${soon.map(p=>esc(p.s.n)+' '+f(p.s.a)).join(', ')}.`]);
 $('oAlerts').innerHTML=al.map(([c,t])=>`<div class="alert ${c}">${t}</div>`).join('')||'<p class="mut">Alles in orde.</p>';
 const up=payments(30);
 $('oUp').innerHTML=up.slice(0,7).map(p=>`<li><span>${esc(dLbl(ymd(p.d)))} · ${esc(p.s.n)}</span><b class="num">${f2(p.s.a)}</b></li>`).join('')||'<li class="mut">Geen betalingen met een datum in de komende 30 dagen.</li>';
 $('oGoals').innerHTML=S.goal.map(g=>{const p=+g.d?Math.min(1,(+g.h||0)/g.d):0;return`<div class="hb"><span>${esc(g.n)}</span><div class="tr"><i style="width:${p*100}%;background:var(--pink)"></i></div><span class="num">${Math.round(p*100)}%</span></div>`}).join('')||'<p class="mut">Nog geen doelen.</p>';
}
function netSeries(){const h=[...S.hist].sort((a,b)=>a.m<b.m?-1:1).filter(x=>x.m!==ym(new Date()));h.push({m:ym(new Date()),net:netW()});return h}
function drawNet(svg){const h=netSeries();lineChart(svg,[{pts:h.map(x=>[x.m,x.net]),c:'#8fd3ff',fill:1,dot:1}],{labels:h.map(x=>mLbl(x.m,{month:'short'}))})}

/* ---------- verrichtingen ---------- */
let txT='out',editId=null,rc=null;
function setType(t){txT=t;$('txType').querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.t===t));fillCatSel();if(typeof renderQ==='function'&&$('fAc'))setTimeout(renderQ,0);
 const tr=t==='tr';$('lC').hidden=tr;$('fx').hidden=tr;$('lF').hidden=$('lT').hidden=$('lAdj').hidden=!tr;
 if(t==='in')$('fC').value='inc';else if(!tr&&($('fC').value==='inc'||$('fC').value==='tr'))$('fC').value=S.cats.find(c=>c.id==='bood')?.id||S.cats[0]?.id||''}
function fillCatSel(){const v=$('fC').value;$('fC').innerHTML=catOpts(true).filter(([a])=>a!=='tr').map(([a,b])=>`<option value="${esc(a)}">${esc(b)}</option>`).join('');if(v)$('fC').value=v;
 const q=$('qC').value;$('qC').innerHTML='<option value="*">Alle categorieën</option><option value="#bon">Met bonnetje</option>'+catOpts(true).map(([a,b])=>`<option value="${esc(a||'#none')}">${esc(b)}</option>`).join('')+S.acc.filter(a=>S.tx.some(t=>t.ac===a.id)).map(a=>`<option value="@${esc(a.id)}">Rekening: ${esc(a.n)}</option>`).join('');$('qC').value=q||'*';
 const ao=['<option value="">Andere rekening</option>',...S.acc.map(a=>`<option value="${esc(a.id)}">${esc(a.n||TLBL(a.t))}</option>`)].join('');
 ['fF','fT'].forEach(id=>{const o=$(id).value;$(id).innerHTML=ao;$(id).value=o})}
function resetForm(){editId=null;$('txForm').reset();if($('gemBox'))$('gemBox').hidden=true;$('fNt').value='';$('fTg').value='';$('fIb').value='';$('fIbH').textContent='';showX(null);$('fD').value=cur===curPer()?today():per(cur)[0];spRows=[];$('fShP').value=S.cfg.sp||50;$('fSave').textContent='Toevoegen';$('fCancel').hidden=$('fDel').hidden=true;setType('out');$('fC').value=S.cats.find(c=>c.id==='bood')?.id||S.cats[0]?.id||'';$('fAdj').checked=true;clearRc()}
function addBal(id,v){const a=S.acc.find(x=>x.id===id);if(!a||!v)return;
 if(a.t==='Crypto'&&a.h&&a.h.length){let e=a.h.find(x=>String(x.c).toUpperCase()==='EUR');if(!e){e={id:uid(),c:'EUR',q:0};a.h.push(e)}e.q=Math.round(((+e.q||0)+v)*100)/100}
 else a.s=Math.round(((+a.s||0)+v)*100)/100}
function applyAdj(t,sign){if(!t||t.c!=='tr'||!t.adj)return;addBal(t.fr,-t.a*sign);addBal(t.to,t.a*sign);mark('acc')}
function rTrSug(){const L=trSug.slice(0,30);$('trSugBox').hidden=!L.length;if(!L.length)return;
 $('trSugT').textContent=`⇄ ${L.length} mogelijke overboeking${L.length===1?'':'en'} tussen je rekeningen`;
 $('trSugL').innerHTML=L.map((c,i)=>`<div class="it"><b>${esc(f2(Math.abs(c.t.a)))}</b> · ${esc(accName(c.t.ac))} → ${esc(accName(c.u.ac))}<br><span class="mut"><span role="button" tabindex="0" data-dtopen="${esc(c.t.id)}" style="cursor:pointer;text-decoration:underline dotted;text-underline-offset:3px">${esc(dLbl(c.t.d))}: ${esc(c.t.n||'')}</span> · <span role="button" tabindex="0" data-dtopen="${esc(c.u.id)}" style="cursor:pointer;text-decoration:underline dotted;text-underline-offset:3px">${esc(dLbl(c.u.d))}: ${esc(c.u.n||'')}</span></span>${c.ap?'<br><small class="hint">Een van beide rekeningen houd je apart: gekoppeld telt dit niet meer als uitgave.</small>':''}<div class="bt"><button class="btn" data-trl="${i}">Koppelen</button><button class="btn ghost" data-trn="${i}">Geen overboeking</button></div></div>`).join('');
 $('trSugL').onclick=e=>{const b=e.target.closest('button');if(!b)return;const c=L[+(b.dataset.trl??b.dataset.trn)];if(!c)return;if(b.dataset.trl!=null){doLink(c.t,c.u);toast('Gekoppeld als eigen overboeking',()=>{unLink(c.t);rVerrichtingen()})}else{S.cfg.trNo=S.cfg.trNo||{};S.cfg.trNo[c.t.id+'|'+c.u.id]=1;mark('cfg')}rVerrichtingen()}}
const rich=t=>(t.src==='imp'?8:t.src==='notif'?4:0)+(t.r?3:0)+(t.it&&t.it.length?2:0)+(t.nt?1:0)+(t.x?1:0);
function dupCands(){const N=S.cfg.dupNo||{},G={};S.tx.forEach(t=>{if(t.c==='tr'||t.pr||!+t.a)return;const k=Math.abs(+t.a).toFixed(2);(G[k]=G[k]||[]).push(t)});const out=[];
 const man=x=>x.src!=='imp'&&x.src!=='notif';const DN=x=>Math.round(pd(x.d).getTime()/864e5);
 Object.values(G).forEach(L0=>{if(L0.length<2||!L0.some(man))return;/* gesorteerd op dag: alleen buren binnen 1 dag vergelijken */const L=L0.map(t=>[DN(t),t]).sort((x,y)=>x[0]-y[0]);for(let i=0;i<L.length;i++)for(let j=i+1;j<L.length&&L[j][0]-L[i][0]<=1;j++){const a=L[i][1],b=L[j][1];if(Math.sign(+a.a)!==Math.sign(+b.a))continue;if(N[a.id+'|'+b.id]||N[b.id+'|'+a.id])continue;
  const dd=Math.abs((pd(a.d)-pd(b.d))/864e5);if(dd>1)continue;if(!man(a)&&!man(b))continue;
  const ia=(a.it||[]).map(x=>x.n).join('|'),ib=(b.it||[]).map(x=>x.n).join('|'),sameIt=ia&&ia===ib,sameName=titleOf(a).toLowerCase()===titleOf(b).toLowerCase();
  if(!sameIt&&!(sameName&&(a.it&&a.it.length||b.it&&b.it.length||a.r||b.r||!man(a)||!man(b))))continue;const keep=rich(a)>=rich(b)?a:b,drop=keep===a?b:a;out.push({keep,drop,sure:sameIt||(sameName&&dd===0)})}});
 return out.sort((x,y)=>y.sure-x.sure).slice(0,30)}
function mergeDrop(keep,drop){if(!keep.r&&drop.r)keep.r=drop.r;if(!(keep.it&&keep.it.length)&&drop.it&&drop.it.length)keep.it=drop.it;if(!keep.nt&&drop.nt)keep.nt=drop.nt;if(!keep.sp&&drop.sp)keep.sp=drop.sp;if((!keep.c||keep.c==='ov')&&drop.c)keep.c=drop.c;if(drop.x)keep.x=mergeX(keep.x||{},drop.x);
 const i=S.tx.indexOf(drop);if(i>=0){S.tx.splice(i,1);applyAdj(drop,-1)}mark('tx-'+keep.d.slice(0,7),'tx-'+drop.d.slice(0,7))}
function rDupSug(){const L=dupCands();$('dupBox').hidden=!L.length;if(!L.length)return;$('dupT').textContent=`⚠ ${L.length} mogelijke dubbele verrichting${L.length===1?'':'en'}`;
 $('dupL').innerHTML=L.map((c,i)=>`<div class="it"><b>${esc(titleOf(c.keep))}</b> · ${esc(f2(c.keep.a))}<br><span class="mut"><span role="button" tabindex="0" data-dtopen="${esc(c.keep.id)}" style="cursor:pointer;text-decoration:underline dotted;text-underline-offset:3px">${esc(dLbl(c.keep.d))}</span> en <span role="button" tabindex="0" data-dtopen="${esc(c.drop.id)}" style="cursor:pointer;text-decoration:underline dotted;text-underline-offset:3px">${esc(dLbl(c.drop.d))}</span> · ${c.sure?'zelfde bonnetje':'zelfde bedrag'}${c.keep.src==='imp'?' · één komt uit je afschrift':''}</span><div class="bt"><button class="btn" data-dpk="${i}">Dubbel verwijderen</button><button class="btn ghost" data-dpn="${i}">Geen dubbel</button></div></div>`).join('');
 $('dupL').onclick=e=>{const b=e.target.closest('button');if(!b)return;const c=L[+(b.dataset.dpk??b.dataset.dpn)];if(!c)return;
  if(b.dataset.dpk!=null){const snap=JSON.parse(JSON.stringify(c.keep)),drop=c.drop;mergeDrop(c.keep,drop);toast('Dubbele verrichting verwijderd',()=>{Object.keys(c.keep).forEach(k=>delete c.keep[k]);Object.assign(c.keep,snap);S.tx.push(drop);applyAdj(drop,1);mark('tx-'+drop.d.slice(0,7),'tx-'+c.keep.d.slice(0,7));rVerrichtingen()},'Ongedaan maken')}
  else{S.cfg.dupNo=S.cfg.dupNo||{};S.cfg.dupNo[c.keep.id+'|'+c.drop.id]=1;mark('cfg')}rVerrichtingen()}}
function rRfSug(){const L=rfSug;$('rfSugBox').hidden=!L.length;if(!L.length)return;$('rfSugT').textContent=`↩ ${L.length} mogelijke terugbetaling${L.length===1?'':'en'}`;
 $('rfSugL').innerHTML=L.map((c,i)=>`<div class="it"><span role="button" tabindex="0" data-dtopen="${esc(c.t.id)}" style="cursor:pointer;text-decoration:underline dotted;text-underline-offset:3px"><b>+${esc(f2(c.t.a))}</b> ${esc(c.t.n||'')} · ${esc(dLbl(c.t.d))}</span><br><span class="mut">terug van <span role="button" tabindex="0" data-dtopen="${esc(c.o.id)}" style="cursor:pointer;text-decoration:underline dotted;text-underline-offset:3px">${esc(c.o.n||'')} · ${esc(dLbl(c.o.d))} · ${esc(f2(c.o.a))}</span> · ${esc(catName(c.o.c))}</span><div class="bt"><button class="btn" data-rfl="${i}">Koppelen</button><button class="btn ghost" data-rfn="${i}">Geen terugbetaling</button></div></div>`).join('');
 $('rfSugL').onclick=e=>{const b=e.target.closest('button');if(!b)return;const c=L[+(b.dataset.rfl??b.dataset.rfn)];if(!c)return;if(b.dataset.rfl!=null){doRf(c.t,c.o);toast('Gekoppeld als terugbetaling',()=>{unRf(c.t);rVerrichtingen()})}else{S.cfg.rfNo=S.cfg.rfNo||{};S.cfg.rfNo[c.o.id+'|'+c.t.id]=1;mark('cfg')}rVerrichtingen()}}
function rVerrichtingen(){
 linkTr();linkRf();rTrSug();rRfSug();rDupSug();try{$('impCov').innerHTML=covTxt();rGaps($('impGaps'),20)}catch(e){}fillCatSel();if(!csv)fillMAcc();if(!editId&&!$('fD').value)resetForm();
 const q=$('qS').value.trim().toLowerCase(),qc=$('qC').value;const qa=/^-?€?\s?\d{1,6}(?:[.,]\d{1,2})?$/.test(q.replace(/\s/g,''))&&/[.,]\d|^\d{2,}$/.test(q)?Math.abs(+num(q)):null;
 const unc=t=>t.c!=='tr'&&t.c!=='set'&&!(t.sp&&t.sp.length)&&(!t.c||(!cat(t.c)&&t.c!=='inc'&&t.c!=='div'));
 let tx=(qa!=null?S.tx.filter(t=>Math.abs(Math.abs(+t.a)-qa)<0.005||(t.sp||[]).some(s=>Math.abs(Math.abs(+s.a)-qa)<0.005)||(t.it||[]).some(i=>Math.abs(Math.abs(+i.a)-qa)<0.005)):(q||S.cfg.txAll?S.tx:mtx(cur))).filter(t=>(qc==='*'||(qc==='#none'?unc(t):qc==='#bon'?!!t.r:qc[0]==='@'?t.ac===qc.slice(1):catIn(t.c,qc)||(t.sp||[]).some(s=>catIn(s.c,qc))))&&(!q||qa!=null||qMatch(t,q))).sort((a,b)=>a.d<b.d?1:a.d>b.d?-1:0);
 {const ids=new Set(tx.map(t=>t.id));tx=tx.filter(t=>!(t.c==='tr'&&t.pr&&+t.a>0&&ids.has(t.pr)))}
 const nt=tx.filter(t=>t.c!=='tr'),ins=sum(nt.filter(t=>t.a>0),t=>t.a),outs=-sum(nt.filter(t=>t.a<0),t=>t.a),trL=tx.filter(t=>t.c==='tr'),trs=sum(trL,t=>Math.abs(t.a));
 $('txSum').innerHTML=`<span>${tx.length} verrichtingen</span><span>In <b>${f2(ins)}</b></span><span>Uit <b>${f2(outs)}</b></span><span>Saldo <b>${f2(ins-outs)}</b></span>${trs?`<span title="Telt niet mee als inkomen of uitgave">⇄ ${trL.length} eigen overboeking${trL.length===1?'':'en'} <b>${f2(trs)}</b></span>`:''}${q?'':`<button type="button" class="btn sec" style="min-height:34px;padding:0 10px;font-size:13px" id="txAllB" aria-pressed="${!!S.cfg.txAll}">${S.cfg.txAll?'📅 Alle periodes':'📅 Alleen '+esc($('monLbl')?.textContent||'deze periode')}</button>`}`;
 let lastD='';$('txList').innerHTML=tx.map(t=>{const tr=t.c==='tr';const rfO=t.rf&&S.tx.find(x=>x.id===t.rf),rfB=S.tx.filter(x=>x.rf===t.id);const xtra=(rfO?`<div class="txnote" style="font-style:normal">↩ terugbetaling van ${esc(rfO.n)} (${esc(dLbl(rfO.d))})${t.rfa?' · automatisch':''}</div>`:'')+(rfB.length?`<div class="txnote" style="font-style:normal">↩ ${esc(f2(sum(rfB,x=>+x.a)))} terugbetaald · netto ${esc(f2(+t.a+sum(rfB,x=>+x.a)))}</div>`:'')+(t.pc!=null&&t.al?`<div class="txnote" style="font-style:normal">⇄ automatisch gekoppeld, was ${esc(catName(t.pc))}</div>`:'')+(t.tg&&t.tg.length?`<div class="txnote" style="font-style:normal">${t.tg.map(g=>'<span class="tag" style="margin:0 4px 0 0">#'+esc(g)+'</span>').join('')}</div>`:'')+(t.nt?`<div class="txnote">${esc(t.nt.length>90?t.nt.slice(0,90)+'…':t.nt)}</div>`:'');const side=id=>{if(id)return accLbl(S.acc.find(a=>a.id===id))||accName(id);const ib=t.x?.['IBAN tegenpartij']||t.cp;return ib?ibanN(ib).slice(0,4)+' …'+ibanN(ib).slice(-4):'andere rekening'};const sub=tr?(typeof x16Sub==='function'?x16Sub(t,side):`⇄ ${esc(side(trFr(t)))} → ${esc(side(trTo(t)))}`)+(t.pr?' · beide kanten':''):t.c==='set'?'Verrekening met '+esc(pn()):(t.sp&&t.sp.length?'Gesplitst: '+t.sp.map(s=>esc(catName(s.c))).join(', '):esc(catName(t.c)))+(t.ac?' · '+esc(accName(t.ac)):'')+(t.sh?` · gedeeld, betaald door ${t.sh.by==='p'?esc(pn()):'jou'}`:'');
  const dh=t.d!==lastD?(lastD=t.d,`<tr class="dh"><td colspan="2">${esc(pd(t.d).toLocaleDateString('nl-BE',{weekday:'long',day:'numeric',month:'long'}))}</td></tr>`):'';const tt=titleOf(t);
  return dh+`<tr data-tx="${t.id}" tabindex="0" title="${esc(t.n)}"><td><div class="tt">${tt?esc(tt):`<span class="mut">${tr?'Overboeking':'Zonder omschrijving'}</span>`}${t.r||(t.it&&t.it.length)?'<span class="tag">BON</span>':''}${t.nt?' <span aria-label="heeft notitie">📝</span>':''}</div><div class="c"><span class="chip" style="--c:${catCol(t.c)}"></span>${sub}</div>${xtra}</td><td class="a ${tr?'mut':t.a>0?'plus':''}">${tr?'⇄ ':t.a>0?'+':''}${f2(tr?Math.abs(t.a):t.a)}</td></tr>`}).join('')||`<tr><td class="mut" style="cursor:default">Geen verrichtingen in ${esc(mLbl(cur))}${q||qc!=='*'?' met deze filter':''}.</td></tr>`;
 $('dlTg').innerHTML=xTags().slice(0,80).map(n=>`<option value="${esc(n)}">`).join('');$('dlN').innerHTML=[...new Set([...S.pay.map(p=>p.n),...S.tx.map(t=>t.n)].filter(Boolean))].slice(0,250).map(n=>`<option value="${esc(n)}">`).join('');
}
function showLk(t){const el=$('fLk');if(!t){el.hidden=true;el.innerHTML='';return}
 if(t.rf||S.tx.some(x=>x.rf===t.id)){const o=t.rf&&S.tx.find(x=>x.id===t.rf),B=S.tx.filter(x=>x.rf===t.id);el.hidden=false;
  el.innerHTML=o?`<p style="margin:8px 0">↩ Terugbetaling van <b>${esc(o.n)}</b> (${esc(dLbl(o.d))}, ${esc(f2(o.a))}). Telt in ${esc(catName(o.c))} en maakt die uitgave kleiner.</p><div class="btns" style="margin:0 0 8px"><button type="button" class="btn ghost" id="bUnRf">Koppeling losmaken</button></div>`:`<p style="margin:8px 0">↩ Hiervan kwam ${esc(f2(sum(B,x=>+x.a)))} terug: ${B.map(x=>esc(x.n)+' ('+esc(dLbl(x.d))+')').join(', ')}. Netto ${esc(f2(+t.a+sum(B,x=>+x.a)))}.</p>`;
  if(o)$('bUnRf').onclick=()=>{unRf(t);toast('Koppeling losgemaakt');resetForm();closeSheet();rVerrichtingen()};if(o||!t.pr)return}const u=t.pr&&S.tx.find(x=>x.id===t.pr);
 if(u){el.hidden=false;el.innerHTML=`<p style="margin:8px 0">⇄ ${t.al?'Automatisch gekoppeld':'Gekoppeld'} met de tegenboeking op <b>${esc(accName(u.ac))}</b> (${esc(dLbl(u.d))}, ${esc(f2(u.a))}).</p><div class="btns" style="margin:0 0 8px"><button type="button" class="btn ghost" id="bUnlk">Koppeling losmaken</button></div>`;$('bUnlk').onclick=()=>{unLink(t);toast('Koppeling losgemaakt');resetForm();rVerrichtingen()};return}
 const C=trCands().filter(c=>c.t===t||c.u===t).sort((a,b)=>b.sc-a.sc||a.dd-b.dd).slice(0,4);if(!C.length){el.hidden=true;el.innerHTML='';return}
 el.hidden=false;el.innerHTML='<p style="margin:8px 0">Is dit een overboeking naar je eigen rekening? Koppel met de tegenboeking:</p>'+C.map((c,i)=>{const o=c.t===t?c.u:c.t;return`<div class="btns" style="margin:0 0 8px;align-items:center"><button type="button" class="btn ghost" data-lk="${i}">Koppel met ${esc(accName(o.ac))} · ${esc(dLbl(o.d))}</button><span class="mut" style="font-size:13px">${esc(o.n||'')}</span></div>`}).join('');
 el.onclick=e=>{const b=e.target.closest('[data-lk]');if(!b)return;const c=C[+b.dataset.lk];doLink(c.t,c.u);toast('Gekoppeld als eigen overboeking');resetForm();rVerrichtingen()}}
function showX(t){showLk(t);try{fXeRender(t)}catch(e){console.warn(e)}const x=t&&t.x,ks=x?Object.keys(x).filter(k=>!XEK.includes(k)&&k!=='IBAN tegenpartij'):[];$('fXd').hidden=!ks.length;if(!ks.length){$('fXl').innerHTML='';return}
 const fv=v=>/^\d{4}-\d{2}-\d{2}$/.test(v)?pd(v).toLocaleDateString('nl-BE'):v;
 const RL=k=>k==='Tegenpartij'?(+t.a>0?'Opdrachtgever':'Begunstigde'):k==='IBAN tegenpartij'?(+t.a>0?'IBAN opdrachtgever':'IBAN begunstigde'):k;
 $('fXl').innerHTML=ks.map((k,i)=>k==='Originele tekst'?`<dt class="full">${esc(k)}</dt><dd class="full raw">${esc(x[k])}</dd>`:`<dt>${esc(RL(k))}</dt><dd class="${/bedrag|saldo|kosten|koers/i.test(k)?'v':''}">${esc(fv(x[k]))} ${k==='Tegenpartij'?`<button type="button" data-xn="${i}" title="Gebruik als omschrijving">Als omschrijving</button>`:/iban|referentie|mededeling|mandaat|schuldeiser/i.test(k)?`<button type="button" data-xc="${i}" aria-label="Kopieer ${esc(k)}">Kopieer</button>`:''}</dd>`).join('');
 $('fXl').onclick=e=>{const b=e.target.closest('button');if(!b)return;const v=x[ks[+(b.dataset.xn??b.dataset.xc)]];if(b.dataset.xn!=null){$('fN').value=v;toast('Omschrijving aangepast, vergeet niet op te slaan')}else{navigator.clipboard?.writeText(v).then(()=>toast('Gekopieerd'),()=>toast(v))}}}
function editTx(id){const t=S.tx.find(x=>x.id===id);if(!t)return;editId=id;clearRc();setType(t.c==='tr'?'tr':t.a>0?'in':'out');$('fA').value=String(Math.abs(t.a)).replace('.',',');$('fD').value=t.d;if(t.c!=='tr')$('fC').value=t.c;else{$('fF').value=trFr(t)||'';$('fT').value=trTo(t)||'';$('fAdj').checked=!!t.adj}$('fN').value=t.n;$('fNt').value=t.nt||'';$('fTg').value=(t.tg||[]).join(', ');$('fIb').value=t.x?.['IBAN tegenpartij']||(ibanOk(t.cp)?ibanFmt(t.cp):'');fIbHint();showX(t);$('fSave').textContent='Opslaan';$('fCancel').hidden=$('fDel').hidden=false;
 spRows=(t.sp||[]).map(s=>({...s}));$('fSpOn').checked=!!spRows.length;rSp();$('fShOn').checked=!!t.sh;$('fSh').hidden=!t.sh;if(t.sh){$('fShBy').value=t.sh.by;$('fShP').value=String(t.sh.p).replace('.',',')}
 if(t.r){rc={asset:t.r,items:t.it||[],keep:true};showRc('/_blob/'+t.r);renderRcInfo()}
 $('fAc').value=t.ac||'';openSheet(true)}

/* ---------- bonnetjes ---------- */
let sampleFn=null,assetsNs=null,sampleImg=false;
async function refreshCaps(){try{sampleFn=await claude.use('sample');if(sampleFn){const l=await sampleFn.limits().catch(()=>null);sampleImg=!!l?.images;$('pxFetch').hidden=!(l?.webSearch||window.MF_APK)}}catch(e){}
 try{assetsNs=await claude.use('assets')}catch(e){}
 if(!sampleImg&&!assetsNs){$('scanRow').hidden=true}}
refreshCaps();
function clearRc(){if(rc?.url)URL.revokeObjectURL(rc.url);rc=null;$('rcBox').hidden=true;if($('rcMatchBox')){$('rcMatchBox').hidden=true;$('rcMatchBox').innerHTML=''}$('rcMsg').textContent='';$('rcInfo').innerHTML=''}
function showRc(src){$('rcImg').src=src;$('rcLink').href=src;$('rcBox').hidden=false}
function renderRcInfo(){if(!rc)return;const it=rc.items||[],sp=(rc.splits||[]).filter(s=>+s.a);
 $('rcInfo').innerHTML=`${rc.reading?'<p class="mut" style="margin:0">Bonnetje lezen…</p>':''}${rc.err?`<p class="neg" style="margin:0">${esc(rc.err)}</p>`:''}${it.length?`<b style="font-size:14px">${it.length} artikelen</b>${rc.src==='ocr'?' <small class="mut">· tik op een naam om ze te verbeteren</small>':''}<ul>${it.slice(0,60).map((i,ix)=>`<li data-rci="${ix}" style="cursor:pointer">${esc(i.n)} <span class="mut">${f2(i.a)}</span>${i.nt?` <small class="mut">· ${esc(i.nt)}</small>`:''} <button type="button" class="lnk" data-rcn="${ix}" style="font-size:12px">${i.nt?'✎':'+ notitie'}</button></li>`).join('')}</ul>`:''}${sp.length>1?`<p style="font-size:14px;margin:6px 0">Verdeling: ${sp.map(s=>esc(catName(s.c))+' '+f2(s.a)).join(' · ')} — overgenomen in ‘Opsplitsen’ hieronder.</p>`:''}${!rc.reading&&!it.length&&!rc.err?'<p class="mut" style="margin:0">Foto bijgevoegd.</p>':''}<p class="mut" style="font-size:12px;margin:6px 0 0">${rc.asset?'Foto wordt bewaard bij de verrichting.':assetsNs?'Foto opslaan…':'Foto kan hier niet bewaard worden.'}</p>`}
document.addEventListener('click',e=>{const li=e.target.closest('#rcInfo [data-rci]');if(!li||!rc||!rc.items)return;const it=rc.items[+li.dataset.rci];if(!it)return;const nv=prompt('Naam van dit artikel',it.n);if(nv==null)return;const v=nv.trim().slice(0,80);if(!v||v===it.n)return;const orig=it._o||it.n;it.n=v;if(rc.src==='ocr'){S.cfg.artN=S.cfg.artN||{};S.cfg.artN[rcKey(orig)]=v;mark('cfg')}renderRcInfo()});
function rcMatch(){const v=numIn($('fA').value),d=$('fD').value;if(v===''||!d||editId)return null;const a=Math.abs(+v);
 return S.tx.filter(t=>!t.r&&!(t.it&&t.it.length)&&t.c!=='tr'&&+t.a<0&&Math.abs(Math.abs(+t.a)-a)<0.005&&Math.abs((pd(t.d)-pd(d))/864e5)<=3).sort((x,y)=>Math.abs(pd(x.d)-pd(d))-Math.abs(pd(y.d)-pd(d)))[0]||null}
function attachRc(t){const mine=rc;if(!mine)return;const apply=()=>{if(mine.asset)t.r=mine.asset;if(mine.rh)t.rh=mine.rh;if(mine.items?.length)t.it=mine.items.slice(0,60);if(mine.splits&&mine.splits.length>1&&!t.sp&&Math.abs(sum(mine.splits,s=>s.a)-Math.abs(+t.a))<0.02){t.sp=mine.splits.map(s=>({...s}));t.c=t.sp[0].c}const c=$('fC').value;if(c&&(!t.c||t.c==='ov'))t.c=c;const nt=$('fNt').value.trim();if(nt&&!t.nt)t.nt=nt;const st=$('fN').value.trim();if(st&&st.toLowerCase()!==String(t.n||'').toLowerCase())t.x=mergeX(t.x||{},{'Winkel (bonnetje)':st});mark('tx-'+t.d.slice(0,7))};
 apply();if(!mine.asset&&assetsNs&&!mine.assetErr)mine.onAsset=apply;toast(`Bonnetje gekoppeld aan ${t.n} van ${dLbl(t.d)}`);clearRc();resetForm();closeSheet();R[view]()}
function rcDup(){const v=numIn($('fA').value),d=$('fD').value;if(v===''||!d||editId)return null;const a=Math.abs(+v),shop=normN($('fN').value||'').split(' ')[0]||'#';const hasRc=t=>(t.it&&t.it.length)||t.r||t.rh||t.x?.['Winkel (bonnetje)'];
 return S.tx.find(t=>hasRc(t)&&Math.abs(Math.abs(+t.a)-a)<0.005&&Math.abs((pd(t.d)-pd(d))/864e5)<=1)||S.tx.find(t=>hasRc(t)&&Math.abs(Math.abs(+t.a)-a)<0.005&&Math.abs((pd(t.d)-pd(d))/864e5)<=7&&shop.length>=3&&normN(titleOf(t)+' '+(t.x?.['Winkel (bonnetje)']||'')).includes(shop))||null}
async function rcHash(file){try{const b=await crypto.subtle.digest('SHA-256',await file.arrayBuffer());return[...new Uint8Array(b)].slice(0,16).map(x=>x.toString(16).padStart(2,'0')).join('')}catch(e){return''}}
function showRcMatch(){const el=$('rcMatchBox');if(!el)return;const dp=rcc_on()?rcDup():null;if(dp){el.hidden=false;el.innerHTML=`<p style="margin:6px 0">⚠ Dit bonnetje staat al in je lijst: <b>${esc(titleOf(dp))}</b> · ${esc(dLbl(dp.d))} · ${esc(f2(dp.a))}</p><div class="btns" style="margin:0 0 6px"><button type="button" class="btn" id="rcDupX">Niet opnieuw toevoegen</button></div>`;$('rcDupX').onclick=()=>{clearRc();resetForm();closeSheet();toast('Niet opnieuw toegevoegd')};return}const m=rcc_on()?rcMatch():null;el.hidden=!m;if(!m){el.innerHTML='';return}
 el.innerHTML=`<p style="margin:6px 0">🧾 Deze betaling staat al in je lijst: <b>${esc(m.n)}</b> · ${esc(dLbl(m.d))} · ${esc(f2(m.a))}</p><div class="btns" style="margin:0 0 6px"><button type="button" class="btn" id="rcLk">Bonnetje aan deze verrichting koppelen</button></div><small class="hint">Zo komt dezelfde betaling niet twee keer in je lijst.</small>`;$('rcLk').onclick=()=>attachRc(m)}
const rcc_on=()=>!!rc&&!editId;
function rcPrompt(multi){const cats=S.cats.filter(c=>catG(c.id)!=='spaar').map(c=>`${c.id} = ${catName(c.id)}`).join('\n');
 const one='{"winkel":"naam winkel","datum":"YYYY-MM-DD of leeg","totaal":12.34,"categorie":"id","artikelen":[{"naam":"tekst","aantal":1,"bedrag":1.23,"categorie":"id","groep":"code"}],"opsplitsing":[{"categorie":"id","bedrag":12.34}]}';
 return`Je ${multi?'krijgt één of meer foto\'s van kassabonnen of facturen':'leest een foto van een kassabon of factuur'} (België/Nederland). Haal de gegevens eruit.
Categorieën (gebruik alleen deze id's):
${cats}
Vandaag is ${today()}.
${multi?`Antwoord met JSON in deze vorm, met één object per bonnetje:\n{"bonnetjes":[${one}]}`:`Antwoord met alleen JSON in deze vorm:\n${one}`}
- totaal = het betaalde eindbedrag in euro, als positief getal, na kortingen.
- artikelen: elke regel met prijs (kortingen als negatief bedrag); laat weg als onleesbaar. bedrag = totaal van die regel, aantal = aantal stuks (1 als het er niet staat).
- groep = productgroep van het artikel, één van: ${PG.map(p=>p[0]+' ('+p[1]+')').join(', ')}.
- opsplitsing: som per categorie, samen gelijk aan het totaal.
- Is iets geen kassabon, geef dan {"fout":"korte uitleg"}${multi?' voor dat bonnetje':''}.${multi?'\n\nBELANGRIJK: zet het volledige resultaat in één codeblok dat begint met ```json en eindigt met ```, zodat ik het met de kopieerknop in één keer kan kopiëren. Geen tekst voor of na het codeblok.':''}`}
function rcApply(j){if(!rc)rc={url:'',items:[],splits:[]};
  const ok=id=>S.cats.some(c=>c.id===id)?id:'';
  rc.items=(Array.isArray(j.artikelen)?j.artikelen:[]).map(i=>({n:String(i.naam||'').slice(0,80),a:+num(String(i.bedrag))||0,c:ok(i.categorie),...(+i.aantal>1?{q:+i.aantal}:{}),...(PG.some(p=>p[0]===i.groep)?{g:i.groep}:{})})).filter(i=>i.n).slice(0,80);
  rc.splits=(Array.isArray(j.opsplitsing)?j.opsplitsing:[]).map(s=>({c:ok(s.categorie),a:Math.round((+num(String(s.bedrag))||0)*100)/100})).filter(s=>s.c&&s.a);
  rc.shop=String(j.winkel||'').slice(0,80);
  if(!editId)setType('out');
  const tot=+num(String(j.totaal));if(tot)$('fA').value=String(Math.abs(tot)).replace('.',',');
  if(/^\d{4}-\d{2}-\d{2}$/.test(j.datum||'')&&j.datum<=today()&&j.datum>'2000')$('fD').value=j.datum;
  if(rc.shop)$('fN').value=rc.shop;
  const c=ok(j.categorie)||categorize(rc.shop,tot);if(c)$('fC').value=c;
  if(rc.splits.length>1){spRows=rc.splits.map(s=>({...s}));$('fSpOn').checked=true;rSp()}
  $('rcMsg').textContent='Gelezen — controleer en tik op '+(editId?'Opslaan':'Toevoegen')+'.';if(rc.url)renderRcInfo();else $('rcBox').hidden=true;showRcMatch();
}
function rcItemsOf(j){const ok=id=>S.cats.some(c=>c.id===id)?id:'';return{ok,items:(Array.isArray(j.artikelen)?j.artikelen:[]).map(i=>({n:String(i.naam||'').slice(0,80),a:+num(String(i.bedrag))||0,c:ok(i.categorie),...(+i.aantal>1?{q:+i.aantal}:{}),...(PG.some(p=>p[0]===i.groep)?{g:i.groep}:{})})).filter(i=>i.n).slice(0,80),splits:(Array.isArray(j.opsplitsing)?j.opsplitsing:[]).map(s=>({c:ok(s.categorie),a:Math.round((+num(String(s.bedrag))||0)*100)/100})).filter(s=>s.c&&s.a)}}
function rcSave(j){const{ok,items,splits}=rcItemsOf(j);const tot=Math.abs(+num(String(j.totaal))||sum(items,i=>i.a));if(!tot)return'skip';const d=/^\d{4}-\d{2}-\d{2}$/.test(j.datum||'')&&j.datum<=today()?j.datum:today();const shop=String(j.winkel||'Bonnetje').slice(0,80);
 if(S.tx.some(t=>t.it&&t.it.length&&Math.abs(Math.abs(+t.a)-tot)<0.005&&Math.abs((pd(t.d)-pd(d))/864e5)<=1))return'dup';
 const m=S.tx.find(t=>!t.r&&!(t.it&&t.it.length)&&t.c!=='tr'&&+t.a<0&&Math.abs(Math.abs(+t.a)-tot)<0.005&&Math.abs((pd(t.d)-pd(d))/864e5)<=3);
 if(m){m.it=items;if(splits.length>1&&!m.sp&&Math.abs(sum(splits,s=>s.a)-tot)<0.02){m.sp=splits;m.c=splits[0].c}else if(!m.c||m.c==='ov')m.c=ok(j.categorie)||m.c;m.x=mergeX(m.x||{},{'Winkel (bonnetje)':shop});mark('tx-'+m.d.slice(0,7));return'link'}
 const t={id:uid(),d,a:-tot,n:shop,c:ok(j.categorie)||categorize(shop,-tot)||'',it:items,x:{'Winkel (bonnetje)':shop}};if(splits.length>1&&Math.abs(sum(splits,s=>s.a)-tot)<0.02){t.sp=splits;t.c=splits[0].c}S.tx.push(t);mark('tx-'+d.slice(0,7));return'new'}
function gemOpen(){const b=$('gemBox');b.hidden=false;$('gemQ').value=rcPrompt(true);$('gemA').value='';$('gemMsg').textContent='';b.scrollIntoView({block:'start'})}
