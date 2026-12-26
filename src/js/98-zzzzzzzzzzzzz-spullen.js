/* ---------- artikelen van Vinted, Temu, Amazon… verder indelen: schoenen, broeken, tablets, verlichting… ---------- */
{const NIEUW=[['trs','Truien, T-shirts en hemden'],['brk','Broeken en shorts'],['jur','Jurken en rokken'],['jas','Jassen en blazers'],['ond','Ondergoed, nacht- en badkleding'],['sch','Schoenen'],['acc','Tassen, sieraden en accessoires'],['tel','Telefoons, tablets en computers'],['avi','Beeld, geluid en smartwatches'],['ver','Verlichting'],['meu','Meubels en decoratie'],['keu','Keuken en huishoudtoestellen'],['ger','Gereedschap en doe-het-zelf'],['tui','Tuin en vijver'],['spe','Speelgoed en games'],['boe','Boeken, films en muziek'],['spo','Sport, fiets en kamperen'],['aut','Auto en onderdelen'],['vzk','Verzendkosten'],['kbk','Kopersbescherming en kosten']];
 const i=PG.findIndex(p=>p[0]==='el');PG.splice(i<0?PG.length:i,0,...NIEUW.map(([c,n])=>[c,n,'spul']));
 const kl=PG.find(p=>p[0]==='kl'),el=PG.find(p=>p[0]==='el');if(kl){kl[1]='Kleding (andere)';kl[2]='spul'}if(el)el[2]='spul';
 const ov=PGF.ov;delete PGF.ov;PGF.spul='Kleding en spullen';PGF.ov=ov;PGC.spul='#ff9fc0'}
/* volgorde telt: het meest bepalende woord eerst (voetbalschoenen zijn schoenen, een tafellamp is verlichting) */
const X44R=[['vzk',/verzendkost|verzending|shipping|livraison|leveringskost|bezorgkost/],['kbk',/kopersbescherming|vinted-kosten|servicekost|buyer protection|transactiekost/],
 ['avi',/koptelefoon|hoofdtelefoon|headset|headphone|oortjes|earbuds|airpods|speaker|luidspreker|soundbar|\btv\b|televisie|\bcamera|projector|beamer|smart ?watch|fitbit|garmin|ticwatch|mi band/],
 ['tel',/\btablets?\b|\bipad|smartphone|iphone|\bgsm\b|telefoon|galaxy (tab|s ?\d|a ?\d)|\bredmi|xiaomi (pad|\d)|laptop|macbook|chromebook|notebook|computer|\bpc\b|monitor|toetsenbord|keyboard|\bssd\b|raspberry|e-?reader|\bkobo\b|kindle|screen ?protector|phone case/],
 ['sch',/(?<!hand)schoen|sneaker|laars|laarzen|\bboots?\b|sandal|slipper|pantoffel|instapper|\bhakken\b|pumps|chaussure|\bbaskets\b|bottines|\bshoes?\b|schuhe|trainers|crocs|birkenstock|stiefel|clogs|espadrille|loafers/],
 ['ond',/ondergoed|onderbroek|boxer|\bslips?\b|\bbh\b|beha\b|lingerie|\bsok|kousen|panty|pyjama|nachtkle|badjas|zwembroek|zwemshort|bikini|badpak|chaussettes|\bsocks?\b/],
 ['jur',/jurk|\brok\b|rokje|\brobe\b|\bjupe\b|\bdress\b|skirt|kleedje|jumpsuit|\bkleid\b/],
 ['brk',/broek|\bjeans?\b|\bshorts?\b|legging|chino|pantalon|\bpants\b|trousers|\bhose\b|jogging|bermuda|\bcargo\b/],
 ['jas',/jas\b|jassen\b|\bjasje|jacket|\bjack\b(?! ?(&|and|en|n) ?jones)|\bveste\b|mantel|\bcoat\b|blazer|bodywarmer|parka|bomber|windbreaker|manteau|\bjacke\b|doudoune/],
 ['ver',/lamp|verlichting|\bled\b|led-?strip|lichtslinger|lichtketting|luminaire|lighting|spotlight|kroonluchter|plafonni/],
 ['trs',/trui|sweat|hoodie|\bvest\b|\bgilet\b|cardigan|t-?shirt|\btee\b|\bpolo|hemd|\bshirt|blouse|\bbloes|\btop\b|topje|\bpull\b(?! ?(&|and) ?bear)|pullover|chemise|longsleeve|\bjumper|singlet/],
 ['acc',/handtas|rugzak|schoudertas|\btas\b|\btassen\b|backpack|portefeuille|portemonnee|wallet|\briem\b|ceinture|\bbelt\b|sjaal|\bmuts\b|\bpet\b|\bcap\b|handschoen|zonnebril|ketting|armband|oorbel|\bring\b|horloge|juweel|sieraad|sacoche|\bsac\b/],
 ['keu',/\bpan\b|pannen|airfryer|koffiezet|koffiemachine|espressomachine|blender|\bmixer|\bmok(ken)?\b|\bborden\b|bestek|\bglazen\b|servies|waterkoker|toaster|stofzuiger|roomba|strijkijzer|keuken/],
 ['ger',/boormachine|schroe[fv]|gereedschap|\bzaag|\btang\b|\bhamer|multimeter|soldeer|\bboor|waterpas|\blijm|\bverf\b|schuurpapier|makita|dewalt/],
 ['el',/\bkabel|\busb\b|usb-?c|oplader|charger|adapter|hdmi|printer|filament|\bpla\b|petg|nozzle|arduino|esp32|sensor|zigbee|powerbank|\baccu\b|batterij|\bdrone|elektron/],
 ['tui',/\btuin|vijver|\bplant|bloempot|\bbbq|barbecue|parasol|grasmaai|hogedruk/],
 ['meu',/stoel|tafel|\bkast\b|kastje|\brek\b|zetel|\bbank\b|\bbed\b|matras|gordijn|tapijt|vloerkleed|spiegel|kussen|\bvaas|decor|poster|\bkader|fotolijst|dekbed|hoeslaken|plaid|wandplank|kerst(boom|bal|versier|krans|deco)/],
 ['spe',/\blego|playmobil|speelgoed|puzzel|\bpop\b|poppen|barbie|knuffel|\bspel\b|gezelschapsspel|nintendo|playstation|\bps[345]\b|xbox|\bgames?\b|pok[ée]mon|hot wheels|funko|jouet/],
 ['boe',/\bboek|\bbooks?\b|\blivre|\bstrips?\b|manga|\bdvd|blu-?ray|vinyl|\blp\b|\bcd\b/],
 ['spo',/fiets|\bbike|\bhelm\b|fitness|dumbbell|halter|yoga|voetbal|\btent\b|slaapzak|kampeer|zwembril|skate/],
 ['aut',/auto-?onderde|ruitenwisser|\bvelg|motorolie|dashcam|\bobd/],
 ['kl',/kleding|outfit|kostuum|\bmaat (xxs|xs|s|m|l|xl|xxl|xxxl|\d{2,3})\b|\bsize\b|\btaille\b/]];
const X44SUP=/delhaize|colruyt|\baldi\b|\blidl\b|\bokay\b|bio-?planet|carrefour|\bspar\b|albert heijn|jumbo|\bproxy\b|intermarch|\bcora\b|\bmatch\b|kruidvat|apotheek|bakker|slager|\bdi\b|foodello/i;
const x44Ruw=k=>{const s=' '+k+' ';for(const[g,re]of X44R)if(re.test(s))return g;return''};
/* eigen keuze gaat voor; in een supermarkt eerst de voeding, elders eerst de spullen */
{const _p=pgOf;pgOf=function(it,shop){const k=pgKey(it.n),m=S.cfg.pg&&S.cfg.pg[k];if(m&&PG.some(p=>p[0]===m))return m;if(+it.a<0)return _p(it);
  const winkel=shop!=null&&shop!==''&&!X44SUP.test(shop);const vast=it.g&&PG.some(p=>p[0]===it.g)?it.g:'';
  /* een ruwe groep van vroeger (Kleding, Elektronica, Overig) mag verfijnd worden, een andere keuze niet */
  if(vast&&!/^(kl|el|ov)$/.test(vast))return vast;const f=x44Ruw(k);if(winkel)return f||vast||_p(it);if(vast)return f||vast;const r=_p(it);return r&&!/^(kl|el)$/.test(r)?r:f||r}}
{const _b=bonItems;bonItems=function(){x44Eigen();const R=_b.apply(this,arguments);R.forEach(i=>{if(/^vinted\b/i.test(i.shop))i.shop='Vinted'});return R}}
/* eigen groepen */
function x44Eigen(){(S.cfg.pgOwn||[]).forEach(o=>{const p=PG.find(p=>p[0]===o.id);if(p)p[1]=o.n;else PG.splice(PG.findIndex(p=>p[0]==='kl'),0,[o.id,o.n,'spul'])})}
function x44Maak(n){n=String(n||'').replace(/\s+/g,' ').trim().slice(0,40);if(n.length<2)return'';const ex=PG.find(p=>p[1].toLowerCase()===n.toLowerCase());if(ex)return ex[0];const id='u'+uid();(S.cfg.pgOwn=S.cfg.pgOwn||[]).push({id,n});mark('cfg');x44Eigen();return id}
const x44Opt=cur=>`<option value="">Automatisch</option>${Object.entries(PGF).map(([f,l])=>[f,l]).sort((a,b)=>(b[0]==='spul')-(a[0]==='spul')).map(([f,l])=>`<optgroup label="${esc(l)}">${PG.filter(p=>p[2]===f).map(p=>`<option value="${p[0]}"${p[0]===cur?' selected':''}>${esc(p[1])}</option>`).join('')}</optgroup>`).join('')}<option value="+">+ Eigen groep maken…</option>`;
function x44Zet(k,v){S.cfg.pg=S.cfg.pg||{};if(v)S.cfg.pg[k]=v;else delete S.cfg.pg[k];mark('cfg');toast(v?`${pgLbl(v)} onthouden`:'De app kiest de groep weer zelf');rBon()}
/* in de lijst met alle artikelen: tik op de groep om ze te wijzigen */
function x44Deco(){const I=window.__bonI||[];[...$('bAll').querySelectorAll('tr[data-tx]')].forEach((tr,n)=>{const i=I[n],c=tr.cells[2];if(!i||!c||c.querySelector('button'))return;c.innerHTML=`<button type="button" class="linkb" data-pge="${esc(i.k)}" data-g="${esc(i.g)}" aria-label="Groep wijzigen, nu ${esc(pgLbl(i.g))}" style="background:none;border:0;padding:6px 0;min-height:36px;font:inherit;color:var(--sky);text-align:left;text-decoration:underline;cursor:pointer">${esc(pgLbl(i.g))}</button>`});
  $('bUnc').querySelectorAll('select[data-pgk]').forEach(s=>{s.innerHTML=x44Opt('').replace('>Automatisch<','>— kies —<')})}
{const _r=rBon;rBon=function(){const r=_r.apply(this,arguments);x44Deco();return r}}
x3W('bonnetjes',x44Deco);
$('bAll').addEventListener('click',e=>{const b=e.target.closest('[data-pge]');if(!b)return;e.stopPropagation();e.preventDefault();const s=document.createElement('select');s.dataset.x44=b.dataset.pge;s.setAttribute('aria-label','Productgroep');s.style.maxWidth='170px';s.innerHTML=x44Opt(b.dataset.g);b.replaceWith(s);s.focus()},true);
/* kiezen of typen in de rij mag de verrichting niet openen */
$('bAll').addEventListener('click',e=>{if(e.target.closest('[data-x44]'))e.stopPropagation()});
function x44Nieuw(s,k){const w=document.createElement('span');w.dataset.x44='';w.style.cssText='display:flex;gap:6px;align-items:center';w.innerHTML='<input maxlength="40" placeholder="Naam van je groep" aria-label="Naam van je groep" style="min-width:0;width:130px"><button type="button" class="btn">OK</button>';s.replaceWith(w);const i=w.querySelector('input');i.focus();const ok=()=>{const id=x44Maak(i.value);if(!id){toast('Geef een naam van minstens 2 letters');return}x44Zet(k,id)};w.querySelector('button').onclick=e=>{e.stopPropagation();ok()};i.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();ok()}}}
document.addEventListener('change',e=>{const s=e.target;if(s.dataset&&s.dataset.x44!=null&&s.tagName==='SELECT'){e.stopImmediatePropagation();if(s.value==='+')x44Nieuw(s,s.dataset.x44);else x44Zet(s.dataset.x44,s.value)}else if(s.dataset&&s.dataset.pgk!=null&&s.value==='+'){e.stopImmediatePropagation();x44Nieuw(s,s.dataset.pgk)}},true);
/* bij Vermogen, onder Vinted: waaraan ging het geld */
function x44Vint(){const y=today().slice(0,4);let I=bonItems(y+'-01-01',today()).filter(i=>i.shop==='Vinted'&&i.a>0),lab=y;if(!I.length){I=bonItems('1900-01-01',today()).filter(i=>i.shop==='Vinted'&&i.a>0);lab='Alles samen'}if(!I.length)return'';const G={};I.forEach(i=>{const o=G[i.g]=G[i.g]||{v:0,n:0};o.v+=i.a;o.n+=i.q});const E=Object.entries(G).sort((a,b)=>b[1].v-a[1].v),kost=g=>g==='vzk'||g==='kbk';
 return x2Card('🏷️ Wat je kocht op Vinted',`<p class="mut" style="margin:0 0 6px;font-size:13px">${esc(lab)}</p>${E.map(([g,o])=>x2Row(esc(pgLbl(g)),esc(f2(o.v)),kost(g)?'':`${o.n} ${o.n===1?'artikel':'artikelen'}`)).join('')}<div class="btns" style="margin-top:8px"><button type="button" class="btn ghost" id="x44Go">Artikelen bekijken en indelen</button></div>`)}
x3W('vermogen',()=>{const el=x2Box('vermogen','x44V');if(!el)return;el.innerHTML=x44Vint();const b=$('x44Go');if(b)b.onclick=()=>{bonState.s='Vinted';bonState.g='';$('bP').value=[...$('bP').options].some(o=>o.value==='all')?'all':$('bP').value;location.hash='bonnetjes';setTimeout(()=>{try{rBon();$('bAll').scrollIntoView({block:'center'})}catch(e){}},400)}});
/* bij Bonnetjes: hetzelfde voor alle winkels die geen supermarkt zijn (Action, Temu, Amazon, Ikea…) */
function x44Winkels(){const fr=xAddMo(today(),-12),W={};bonItems(fr,today()).forEach(i=>{if(!(i.a>0)||X44SUP.test(i.shop))return;const w=x2Chain(i.shop)||i.shop;if(X44SUP.test(w))return;const o=W[w]=W[w]||{v:0,G:{},s:i.shop};o.v+=i.a;const g=o.G[i.g]=o.G[i.g]||{v:0,n:0};g.v+=i.a;g.n+=i.q});const L=Object.entries(W).sort((a,b)=>b[1].v-a[1].v).slice(0,12);if(!L.length)return'';
 return x2Card('🏷️ Wat je kocht per winkel',`<p class="mut" style="margin:0 0 6px;font-size:13px">Laatste 12 maanden, zonder supermarkten. Een groep wijzig je onderaan bij ‘Alle artikelen’: tik op de groep.</p>${L.map(([w,o])=>`<details style="border-top:1px solid var(--line);padding:4px 0"><summary style="padding:8px 0;cursor:pointer"><b>${esc(w)}</b> · ${esc(f2(o.v))}</summary>${Object.entries(o.G).sort((a,b)=>b[1].v-a[1].v).map(([g,x])=>x2Row(esc(pgLbl(g)),esc(f2(x.v)),/^(vzk|kbk)$/.test(g)?'':`${x.n} ${x.n===1?'artikel':'artikelen'}`)).join('')}</details>`).join('')}`)}
x3W('bonnetjes',()=>{const el=x2Box('bonnetjes','x44W','#bEmpty');if(!el)return;const op=new Set([...el.querySelectorAll('details[open] b')].map(b=>b.textContent));el.innerHTML=x44Winkels();el.querySelectorAll('details').forEach(d=>{if(op.has(d.querySelector('b').textContent))d.open=true})});
Object.assign(window.__mf,{renderAll:()=>renderAll(),mark:(...k)=>mark(...k),x44Ruw,pgOf:(a,b)=>pgOf(a,b),x44Zet,x44Maak,bonItems:(a,b)=>bonItems(a,b),pgLbl});
