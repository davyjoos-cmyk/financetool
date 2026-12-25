/* ---------- Vinted: aankopen en verkopen uit mail en uit de Vinted-export, Vinted-saldo als rekening ---------- */
const X28EUR='€\\s*(\\d{1,5}(?:[.,]\\d{1,2})?)';
const x28N=v=>{const n=+num(String(v==null?'':v).replace(/[€\s]/g,''));return isFinite(n)?Math.round(n*100)/100:0};
const x28Get=(re,s)=>{const m=String(s).match(re);return m?m[1].trim():''};
function x28Acc(make){let a=S.acc.find(x=>x.vs);if(!a&&make){a={id:uid(),n:'Vinted-saldo',t:'Ander bezit',s:0,vs:1};S.acc.push(a);mark('acc')}return a}
const x28Key=o=>o.k+'|'+Math.round(Math.abs(o.a)*100)+'|'+normN(o.title||'').slice(0,24);
/* één mail van Vinted lezen */
function x28Mail(m){const subj=String(m.subj||''),txt=String(m.text||'').replace(/\r/g,''),all=subj+'\n'+txt,from=String(m.from||'');
 if(!/vinted/i.test(from+' '+subj))return null;const d=/^\d{4}-\d{2}-\d{2}/.test(m.date||'')?m.date.slice(0,10):today();
 const u=x28Get(/^(?:hey|beste|hallo|hoi|hi)\s+([^\s,]+),/im,txt);if(u&&!/^(lid|klant)$/i.test(u))S.cfg.vintUser=u;
 const flat=all.replace(/\s+/g,' ');
 if(/^je bon voor\b/i.test(subj)||/bestelbevestiging/i.test(flat)&&/\bbetaald\b/i.test(flat)){
  const a=x28N(x28Get(new RegExp('betaald\\s*'+X28EUR,'i'),flat));if(!a)return null;
  const title=x28Get(/bestelling\s+(.+?)\s+betaald\b/i,flat)||subj.replace(/^je bon voor\s*/i,'');
  return{k:'buy',d,a,title:title.slice(0,90),seller:x28Get(/verkoper\s+(\S+)/i,flat),item:x28N(x28Get(new RegExp('\\bitems?\\s*'+X28EUR,'i'),flat)),ship:x28N(x28Get(new RegExp('verzendkosten\\s*'+X28EUR,'i'),flat)),fee:x28N(x28Get(new RegExp('(?:vinted-kosten|kopersbescherming|servicekosten)\\s*'+X28EUR,'i'),flat))}}
 if(/terugbetaling|refund/i.test(subj)&&/onderweg|terug|geannuleerd|refund/i.test(flat)){const title=x28Get(/['‘’"]([^'‘’"]{2,90})['‘’"]/,subj);const a=x28N(x28Get(new RegExp(X28EUR),flat));return{k:'refund',d,a,title}}
 if(/(overgemaakt|uitbetaald|uitbetaling|opgenomen|withdraw).{0,80}(bank|rekening)|naar je bankrekening/i.test(flat)){const a=x28N(x28Get(new RegExp(X28EUR),flat));if(!a)return null;return{k:'out',d,a,title:'Uitbetaling naar je bank'}}
 if(/(is verkocht|heb je verkocht|heeft (?:je|jouw) (?:item|artikel).{0,80}gekocht|toegevoegd aan je (?:vinted-)?saldo|op je (?:vinted-)?saldo gezet|staat op je (?:vinted-)?saldo|you sold|has been sold|transactie is voltooid|bestelling is voltooid)/i.test(flat)&&!/feedback|favoriet|prijsverlaging|nieuwe advertentie/i.test(subj)){
  const a=x28N(x28Get(new RegExp('(?:saldo|ontvang(?:en|t)?|verdiend|bedrag|totaal)[^€]{0,40}'+X28EUR,'i'),flat)||x28Get(new RegExp(X28EUR),flat));if(!a)return null;
  const title=x28Get(/['‘’"]([^'‘’"]{2,90})['‘’"]/,all)||x28Get(/(?:item|artikel)\s+(.{2,60}?)\s+(?:is|werd)\s+verkocht/i,flat)||'Verkoop';return{k:'sale',d,a,title}}
 return null}
/* opslaan zonder dubbels: zelfde soort, bedrag en titel binnen 4 dagen telt als één */
function x28Add(o,src){if(!o||(!o.a&&o.k!=='refund'))return false;S.cfg.vint=S.cfg.vint||[];const k=x28Key(o),tk=normN(o.title||'').slice(0,18);const same=x=>x.k===o.k&&Math.abs(xDays(x.d,o.d))<=4&&(x28Key(x)===k||(o.k==='buy'&&tk.length>=4&&normN(x.title||'').slice(0,18)===tk));const ex=S.cfg.vint.find(same);if(ex){if(o.src2==='export'&&!ex.items&&!ex.item&&o.items)ex.items=o.items;return false}S.cfg.vint.push({...o,src,id:uid()});if(S.cfg.vint.length>2000)S.cfg.vint=S.cfg.vint.slice(-1800);return true}
/* koppelen aan de verrichtingen */
function x28Link(){if(!S.cfg.vsInit&&!S.demo){S.cfg.vsInit=1;x28Acc(true);mark('cfg')}const V=S.cfg.vint||[];if(!V.length)return 0;let n=0;const ms=new Set();const touch=t=>ms.add('tx-'+t.d.slice(0,7));const used=new Set(V.map(o=>o.t).filter(Boolean));
 const isV=t=>/vinted/i.test(x2Txt(t));const acc=V.some(o=>o.k==='sale'||o.k==='out')?x28Acc(true):x28Acc(false);
 V.filter(o=>o.k==='buy'&&!o.t).forEach(o=>{const lo=o.a-0.011,hi=(o.max||o.a)+0.011;const C=S.tx.filter(t=>!used.has(t.id)&&+t.a<0&&t.ac!==(acc&&acc.id)&&Math.abs(+t.a)>=lo&&Math.abs(+t.a)<=hi&&xDays(o.d,t.d)>=-1&&xDays(o.d,t.d)<=6&&isV(t)).sort((a,b)=>Math.abs(Math.abs(+a.a)-o.a)-Math.abs(Math.abs(+b.a)-o.a)||Math.abs(xDays(o.d,a.d))-Math.abs(xDays(o.d,b.d)));const t=C[0];if(!t)return;o.t=t.id;used.add(t.id);if(o.max&&!o.ship){const rest=Math.round((Math.abs(+t.a)-o.a)*100)/100;if(rest>0.004)o.ship=rest}
  if(!(t.it&&t.it.length)){const it=[];if(o.items&&o.items.length)o.items.forEach(x=>it.push({n:x.n,a:x.a}));else if(o.item)it.push({n:o.title||'Artikel',a:o.item});if(o.ship)it.push({n:'Verzendkosten',a:o.ship});if(o.fee)it.push({n:'Vinted-kosten',a:o.fee});if(!it.length)it.push({n:o.title||'Artikel',a:o.a});t.it=it}
  t.x=mergeX(t.x||{},{'Vinted-artikel':o.title||'',...(o.seller?{'Verkoper (Vinted)':o.seller}:{})});touch(t);n++});
 V.filter(o=>o.k==='refund'&&!o.t).forEach(o=>{const b=V.filter(x=>x.k==='buy'&&x.t&&(!o.title||normN(x.title).includes(normN(o.title).slice(0,20))||normN(o.title).includes(normN(x.title).slice(0,20)))).sort((a,b)=>a.d<b.d?1:-1)[0];const bt=b&&S.tx.find(t=>t.id===b.t);if(!bt)return;
  const t=S.tx.find(t=>!used.has(t.id)&&+t.a>0&&!t.rf&&Math.abs(+t.a-Math.abs(+bt.a))<0.011&&xDays(o.d,t.d)>=-1&&xDays(o.d,t.d)<=14&&isV(t));if(!t)return;o.t=t.id;used.add(t.id);doRf(t,bt);n++});
 if(acc){const have=new Set(S.tx.filter(t=>t.ac===acc.id&&t.vk).map(t=>t.vk));
  V.filter(o=>(o.k==='sale'||o.k==='out')&&!have.has(o.id)).forEach(o=>{const t=o.k==='sale'?{id:uid(),d:o.d,a:o.a,n:'Vinted: '+(o.title||'verkoop'),c:'inc',is:'Verkoop van spullen',ac:acc.id,vk:o.id,src:o.src||'mail'}:{id:uid(),d:o.d,a:-o.a,n:'Vinted: uitbetaling naar je bank',c:'tr',ac:acc.id,vk:o.id,src:o.src||'mail'};S.tx.push(t);touch(t);n++});
  /* geld van Vinted op je bankrekening dat geen terugbetaling is: dat is een uitbetaling van je saldo */
  const refundIds=new Set(V.filter(o=>o.k==='refund'&&o.t).map(o=>o.t));
  S.tx.filter(t=>+t.a>0&&t.ac!==acc.id&&!t.rf&&!refundIds.has(t.id)&&t.c!=='tr'&&isV(t)&&!t.vOut).forEach(t=>{const buy=V.find(o=>o.k==='buy'&&Math.abs(o.a-(+t.a))<0.011&&xDays(o.d,t.d)>=0&&xDays(o.d,t.d)<=30);if(buy)return;
   const out=S.tx.find(x=>x.ac===acc.id&&+x.a<0&&Math.abs(Math.abs(+x.a)-(+t.a))<0.011&&Math.abs(xDays(x.d,t.d))<=7);t.pc=t.pc??(t.c||'');t.c='tr';t.vOut=1;touch(t);if(!out){const o={id:uid(),d:t.d,a:-(+t.a),n:'Vinted: uitbetaling naar je bank',c:'tr',ac:acc.id,vk:'b'+t.id,src:'bank'};S.tx.push(o);touch(o)}n++});
  const bal=Math.round(sum(S.tx.filter(t=>t.ac===acc.id&&t.c!=='set'),t=>+t.a)*100)/100;if(Math.abs((+acc.s||0)-bal)>0.004){acc.s=bal;mark('acc')}}
 if(ms.size)mark(...ms);return n}
/* mails: vóór de gewone verwerking */
{const _mi=x3MailIngest;x3MailIngest=function(list){let v=0;try{(list||[]).forEach(m=>{const o=x28Mail(m);if(o&&x28Add(o,'mail'))v++});if(v){mark('cfg');x28Link()}}catch(e){console.warn(e)}const r=_mi.apply(this,arguments);if(r&&v){r.n=(r.n||0)+v;r.vint=v}return r}}
{const _ra=renderAll;renderAll=function(){try{x28Link()}catch(e){console.warn(e)}return _ra.apply(this,arguments)}}
/* ---------- Vinted-export (zip, json of csv) ---------- */
async function x28Unzip(buf,only){const u=new Uint8Array(buf),dv=new DataView(buf);let e=-1;for(let i=u.length-22;i>=Math.max(0,u.length-70000);i--)if(dv.getUint32(i,true)===0x06054b50){e=i;break}if(e<0)return[];
 const n=dv.getUint16(e+10,true);let p=dv.getUint32(e+16,true);const out=[];
 for(let k=0;k<n;k++){if(dv.getUint32(p,true)!==0x02014b50)break;const meth=dv.getUint16(p+10,true),cs=dv.getUint32(p+20,true),nl=dv.getUint16(p+28,true),xl=dv.getUint16(p+30,true),cl=dv.getUint16(p+32,true),lo=dv.getUint32(p+42,true);const name=new TextDecoder().decode(u.subarray(p+46,p+46+nl));p+=46+nl+xl+cl;
  if(/\/$/.test(name)||/(^|\/)(__MACOSX|\.)/.test(name)||!/\.(json|csv|txt|html?|pdf|xlsx?|ics|jpe?g|png|webp)$/i.test(name)||(only&&!only(name)))continue;const ln=dv.getUint16(lo+26,true),lx=dv.getUint16(lo+28,true);const data=u.subarray(lo+30+ln+lx,lo+30+ln+lx+cs);let bytes=null;
  try{if(meth===0)bytes=data.slice();else if(meth===8&&typeof DecompressionStream!=='undefined'){const s=new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'));bytes=new Uint8Array(await new Response(s).arrayBuffer())}}catch(err){}if(bytes)out.push({name,bytes,get txt(){return new TextDecoder().decode(this.bytes)}})}return out}
const X28KD=/date|datum|created|time|tijd|paid_at|updated/i,X28KA=/total|amount|price|bedrag|prijs|betaald|paid|net|saldo|value/i,X28KT=/title|item|artikel|name|naam|description|omschrijving/i;
function x28Recs(name,txt){const out=[];const role=s=>/sold|sale|seller_?order|verkoop|verkocht|payout|withdraw|uitbetal|wallet|saldo|balance|earning/i.test(s)?'sale':/purchas|bought|buyer_?order|aankoop|gekocht|order|bestel/i.test(s)?'buy':'';
 const push=(o,path)=>{const ks=Object.keys(o);const kd=ks.find(k=>X28KD.test(k)&&/\d{4}/.test(String(o[k])));const ka=ks.find(k=>X28KA.test(k)&&x28N(typeof o[k]==='object'&&o[k]?(o[k].amount??o[k].value):o[k]));if(!kd||!ka)return;
  const st=JSON.stringify(o).toLowerCase();if(/"(?:status|state)"\s*:\s*"[^"]*(cancel|annul|refund|terugbetaal|failed|mislukt)/.test(st))return;
  const raw=o[ka];const a=x28N(typeof raw==='object'&&raw?(raw.amount??raw.value):raw);const dm=String(o[kd]).match(/(\d{4})-(\d{2})-(\d{2})|(\d{2})[\/.-](\d{2})[\/.-](\d{4})/);if(!dm||!a)return;const d=dm[1]?`${dm[1]}-${dm[2]}-${dm[3]}`:`${dm[6]}-${dm[5]}-${dm[4]}`;
  const kt=ks.find(k=>X28KT.test(k)&&typeof o[k]==='string'&&o[k].length>1&&!/^\d/.test(o[k]));const me=String(S.cfg.vintUser||'').toLowerCase();
  let k=role(path+' '+ks.join(' '))||role(name);const sel=String(o.seller||o.seller_login||o.verkoper||'').toLowerCase(),buy=String(o.buyer||o.buyer_login||o.koper||'').toLowerCase();if(me&&sel===me)k='sale';else if(me&&buy===me)k='buy';
  if(/payout|withdraw|uitbetal|opname/i.test(path+' '+ks.join(' ')+' '+st.slice(0,200))&&!/sold|verkocht/i.test(path))k='out';if(!k)return;
  out.push({k,d,a:Math.abs(a),title:kt?String(o[kt]).slice(0,90):'',seller:sel||''})};
 const walk=(v,path)=>{if(Array.isArray(v))v.forEach((x,i)=>walk(x,path));else if(v&&typeof v==='object'){push(v,path);Object.entries(v).forEach(([k,x])=>{if(x&&typeof x==='object')walk(x,path+'/'+k)})}};
 const t=String(txt).replace(/^\uFEFF/,'').trim();
 if(t.startsWith('{')||t.startsWith('[')){try{walk(JSON.parse(t),name)}catch(e){}}
 else{const R=parseCSV(t);if(R.length>1){const H=R[0].map(h=>String(h).trim());R.slice(1).forEach(r=>{const o={};H.forEach((h,i)=>o[h]=r[i]);push(o,name)})}}
 return out}
const X28MON={januari:1,februari:2,maart:3,april:4,mei:5,juni:6,juli:7,augustus:8,september:9,oktober:10,november:11,december:12,january:1,february:2,march:3,may:5,june:6,july:7,august:8,october:10};
const x28Hd=s=>{const m=String(s).match(/(\d{4})-(\d{2})-(\d{2})/);return m?m[0]:''};
function x28Orders(html){const doc=new DOMParser().parseFromString(html,'text/html');const out=[];
 doc.querySelectorAll('.cell[itemscope]').forEach(c=>{const g=k=>(c.querySelector(`[itemprop="${k}"]`)?.textContent||'').replace(/\s+/g,' ').trim();const d=x28Hd(g('order_purchased'));if(!d)return;
  const items=[...c.querySelectorAll('li[itemscope]')].map(li=>({n:(li.querySelector('[itemprop="item_title"]')?.textContent||'').trim().slice(0,90),a:x28N((li.querySelector('[itemprop="item_price"]')?.textContent||'').replace(/EUR/i,''))})).filter(x=>x.n);
  const nd=v=>/^geen gegevens$/i.test(v)?'':v;out.push({d,st:g('status'),val:x28N(g('order_value').replace(/EUR/i,'')),wal:x28N(g('wallet_amount').replace(/EUR/i,'')),seller:nd(g('seller')),buyer:nd(g('buyer')),items})});return out}
function x28Inv(T){const f=String(T).replace(/\s+/g,' ');const dt=re=>{const m=f.match(re);const mo=m&&X28MON[m[1].toLowerCase()];return mo?`${m[3]}-${String(mo).padStart(2,'0')}-${String(m[2]).padStart(2,'0')}`:''};
 const d=dt(/geleverde diensten:?\s*([a-z]+)\s+(\d{1,2}),?\s+(\d{4})/i)||dt(/uitgegeven:?\s*([a-z]+)\s+(\d{1,2}),?\s+(\d{4})/i);if(!d)return null;
 const kind=/verzendkosten voor/i.test(f)?'ship':/(kopersbescherming|vinted-kosten|servicekosten) voor/i.test(f)?'fee':'';if(!kind)return null;
 const tt=x28Get(/(?:verzendkosten|kopersbescherming|vinted-kosten|servicekosten) voor\s+['‘’]?([^€]{2,120})/i,f).replace(/['‘’]\s*$/,'').trim();
 return{d,kind,title:tt,a:x28N(x28Get(new RegExp('(?<!sub)totaal:?\\s*'+X28EUR,'i'),f))}}
async function x28Export(file){let parts=[];const buf=await file.arrayBuffer();const u=new Uint8Array(buf);
 if(u[0]===0x50&&u[1]===0x4b)parts=await x28Unzip(buf,n=>!/photos\//i.test(n));else parts=[{name:file.name||'',bytes:u,get txt(){return new TextDecoder().decode(u)}}];
 let add=0,seen=0;const c={buy:0,sale:0,out:0};const put=o=>{if(x28Add(o,'export')){add++;c[o.k]=(c[o.k]||0)+1}else seen++};
 const oh=parts.find(p=>/(^|\/)orders\/index\.html?$/i.test(p.name));
 if(oh){const O=x28Orders(oh.txt).filter(o=>!/geannuleerd|cancel/i.test(o.st));
  const names={};O.forEach(o=>[o.buyer,o.seller].forEach(n=>{if(n)names[n]=(names[n]||0)+1}));const me=S.cfg.vintUser||Object.entries(names).sort((a,b)=>b[1]-a[1])[0]?.[0]||'';if(me&&!S.cfg.vintUser)S.cfg.vintUser=me;
  const wal=parts.find(p=>/wallet_balance\/index/i.test(p.name)),pay=parts.find(p=>/payouts\/index/i.test(p.name));const noSales=(!wal||/beschikbaar saldo\s*0[.,]0/i.test(wal.txt.replace(/<[^>]+>/g,' ').replace(/\s+/g,' ')))&&(!pay||/geen gegevens/i.test(pay.txt.replace(/<[^>]+>/g,' ')));
  /* facturen van Vinted (kopersbescherming en verzending) bij de juiste bestelling */
  const INV=[];if(typeof pdfLines==='function')for(const p of parts.filter(p=>/invoices\/.*\.pdf$/i.test(p.name))){try{const r=x28Inv(x17Txt(await pdfLines(p.bytes.buffer.slice(p.bytes.byteOffset,p.bytes.byteOffset+p.bytes.byteLength))));if(r)INV.push(r)}catch(e){}}
  O.forEach(o=>{const k=me&&o.seller===me?'sale':me&&o.buyer===me?'buy':noSales?'buy':'';if(!k)return;const title=o.items.map(x=>x.n).join(', ').slice(0,90)||'Vinted-bestelling';
   if(k==='sale'){put({k,d:o.d,a:o.val,title});return}
   const pre=o.items.map(x=>normN(x.n).slice(0,12)).filter(x=>x.length>=4);const mine=INV.filter(v=>!v.used&&xDays(o.d,v.d)>=-1&&xDays(o.d,v.d)<=14&&(pre.some(q=>normN(v.title).startsWith(q)||normN(v.title).slice(0,12)===q)));mine.forEach(v=>v.used=1);
   const fee=sum(mine.filter(v=>v.kind==='fee'),v=>v.a),ship=sum(mine.filter(v=>v.kind==='ship'),v=>v.a);const items=[...o.items];if(ship)items.push({n:'Verzendkosten',a:Math.round(ship*100)/100});if(fee)items.push({n:'Kopersbescherming',a:Math.round(fee*100)/100});
   const a=Math.round((o.val+fee+ship)*100)/100;put({k:'buy',d:o.d,a,max:ship?a:Math.round((a+15)*100)/100,title,items,fee,ship,src2:'export'})})}
 parts.filter(p=>/\.(json|csv|txt)$/i.test(p.name)||(!oh&&!/\.(html?|pdf)$/i.test(p.name))).forEach(p=>x28Recs(p.name,p.txt).forEach(put));
 if(add)mark('cfg');const l=x28Link();return{add,seen,c,linked:l,files:parts.length}}
async function x28ImportFile(file){toast('Vinted-export lezen…');let r=null;try{r=await x28Export(file)}catch(e){toast('Dit bestand kon ik niet lezen als Vinted-export');return null}
 if(!r.add&&!r.seen){toast('Geen aankopen of verkopen gevonden in dit bestand. Stuur het eventueel door, dan pas ik de herkenning aan.');return r}
 try{renderAll()}catch(e){}toast(`Vinted: ${r.c.buy||0} aankopen, ${r.c.sale||0} verkopen${r.c.out?`, ${r.c.out} uitbetalingen`:''} toegevoegd${r.seen?` · ${r.seen} stonden er al`:''}`);return r}
const x28IsExp=f=>/vinted/i.test(f.name||'')&&/\.(zip|json|csv)$/i.test(f.name||'');
async function x28IsExpA(f){if(x28IsExp(f))return true;if(!/\.zip$/i.test(f.name||'')&&f.type!=='application/zip')return false;try{const b=await f.arrayBuffer();const L=await x28Unzip(b,n=>/(^|\/)orders\/index\.html?$/i.test(n));return L.length>0}catch(e){return false}}
/* gewone zip (bv. uittreksels, facturen of bonnetjes samen): uitpakken en alles inlezen */
const X34MIME={pdf:'application/pdf',csv:'text/csv',txt:'text/plain',json:'application/json',xlsx:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',xls:'application/vnd.ms-excel',ics:'text/calendar',jpg:'image/jpeg',jpeg:'image/jpeg',png:'image/png',webp:'image/webp',htm:'text/html',html:'text/html'};
async function x34Files(f){const P=await x28Unzip(await f.arrayBuffer());return P.map(p=>{const n=p.name.split('/').pop();const ext=(n.split('.').pop()||'').toLowerCase();return new File([p.bytes],n,{type:X34MIME[ext]||''})}).filter(x=>!/\.html?$/i.test(x.name))}
async function x34Zip(f){let L=[];try{L=await x34Files(f)}catch(e){}if(!L.length){toast('In deze zip vond ik geen bestanden die de app kan lezen');return}
 const img=L.filter(x=>/^image\//.test(x.type)),docs=L.filter(x=>!/^image\//.test(x.type));toast(`Zip uitgepakt: ${L.length} bestand${L.length===1?'':'en'}`);
 if(docs.length){try{await onMulti(docs)}catch(e){console.warn(e)}}if(img.length){if(img.length>1)x3Bulk(img);else onReceipt(img[0])}}
{const _om=onMulti;onMulti=async function(files){const L0=[...files||[]],V=[],rest=[];const L=[];for(const f of L0){if(/\.zip$/i.test(f.name||'')&&!(await x28IsExpA(f))){try{const X=await x34Files(f);X.filter(x=>!/^image\//.test(x.type)).forEach(x=>L.push(x))}catch(e){}}else L.push(f)}for(const f of L)((await x28IsExpA(f))?V:rest).push(f);for(const f of V)await x28ImportFile(f);if(!rest.length){mfRes=[];return}return _om.call(this,rest)}}
document.addEventListener('change',e=>{if(e.x28skip||e.target.id!=='csvFile'||!e.target.files||e.target.files.length!==1)return;const f=e.target.files[0];if(!x28IsExp(f)&&!/\.zip$/i.test(f.name||''))return;if(x28IsExp(f)){e.stopImmediatePropagation();x28ImportFile(f);e.target.value='';return}
 /* zip zonder 'vinted' in de naam: eerst kijken of het een Vinted-export is */
 e.stopImmediatePropagation();const inp=e.target;x28IsExpA(f).then(ok=>{if(ok){x28ImportFile(f);inp.value=''}else{inp.value='';x34Zip(f)}})},true);
/* kaartje bij Vermogen */
function x28Card(){const a=x28Acc(false),V=S.cfg.vint||[];const b=V.filter(o=>o.k==='buy'),s=V.filter(o=>o.k==='sale');const y=today().slice(0,4);
 const tb=sum(b.filter(o=>o.d.startsWith(y)),o=>o.a),ts=sum(s.filter(o=>o.d.startsWith(y)),o=>o.a),open=b.filter(o=>!o.t).length;
 return x2Card('👕 Vinted',`<p style="margin:0 0 6px">Vinted-saldo: <b>${f2(a?+a.s||0:0)}</b>${a?'':' <small class="mut">(de rekening komt er vanzelf bij je eerste verkoop)</small>'}</p>
  <p class="mut" style="margin:0 0 8px;font-size:14px">${y}: ${b.filter(o=>o.d.startsWith(y)).length} aankopen voor ${f2(tb)}, ${s.filter(o=>o.d.startsWith(y)).length} verkopen voor ${f2(ts)}${open?` · ${open} aankoop${open===1?'':'en'} wacht${open===1?'':'en'} nog op de betaling van je bank`:''}</p>
  <div class="btns"><label class="btn ghost" style="cursor:pointer">Vinted-export inlezen<input type="file" id="x28F" accept=".zip,.json,.csv" hidden></label>${a?'':'<button class="btn ghost" id="x28Mk">Rekening Vinted-saldo maken</button>'}</div>
  <p class="mut" style="font-size:13px;margin:8px 0 0">Aankopen en terugbetalingen haal ik uit je mails van Vinted en uit de export. Aankopen betaal je met je bank of kaart: die verrichting krijgt het artikel, de verzendkosten en de Vinted-kosten erbij. Verkopen komen op je Vinted-saldo; een uitbetaling naar je bank telt als overboeking tussen eigen rekeningen.</p>`)}
x3W('vermogen',()=>{const el=x2Box('vermogen','x28V');if(!el)return;el.innerHTML=x28Card();const f=$('x28F');if(f)f.onchange=async()=>{if(f.files[0])await x28ImportFile(f.files[0])};const mk=$('x28Mk');if(mk)mk.onclick=()=>{x28Acc(true);renderAll();toast('Rekening Vinted-saldo gemaakt (saldo € 0,00)')}});
Object.assign(window.__mf,{x34Files,x34Zip,x28Orders,x28Inv,x28Mail,x28Add,x28Link,x28Export,x28Recs,x28Unzip,x28Acc});
