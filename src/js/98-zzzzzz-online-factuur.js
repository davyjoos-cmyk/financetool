/* ---------- facturen en ontvangstbewijzen van online diensten (Engelstalig, bv. Anthropic, OpenAI, Stripe-facturen) ---------- */
const X30MON={january:1,february:2,march:3,april:4,may:5,june:6,july:7,august:8,september:9,october:10,november:11,december:12,jan:1,feb:2,mar:3,apr:4,jun:6,jul:7,aug:8,sep:9,sept:9,oct:10,nov:11,dec:12};
const X30CUR={'$':'USD','US$':'USD','€':'EUR','£':'GBP'};
const X30FB={USD:1.1,GBP:0.85};/* alleen als er nog geen ECB-koers is */
const x30Txt=L=>(typeof x17Txt==='function'?x17Txt(L):(L||[]).filter(l=>l!=='<<pagina>>').map(String).join('\n'));
function x30Is(L){const T=x30Txt(L).slice(0,6000);return/invoice (number|no\.?)|receipt (number|no\.?)/i.test(T)&&/(date paid|amount paid|amount due|date of issue|date due)/i.test(T)&&/(total|amount (paid|due))/i.test(T)}
function x30Date(s){const m=String(s).match(/([A-Za-z]{3,9})\.?\s+(\d{1,2}),?\s+(\d{4})/);const mo=m&&X30MON[m[1].toLowerCase()];if(mo)return`${m[3]}-${String(mo).padStart(2,'0')}-${String(m[2]).padStart(2,'0')}`;const n=String(s).match(/(\d{4})-(\d{2})-(\d{2})/);return n?n[0]:''}
function x30Amt(s){const m=String(s).match(/(US\$|\$|€|£)\s?(\d{1,3}(?:[,.\s]\d{3})*(?:[.,]\d{2})|\d+(?:[.,]\d{2})?)\s*(USD|EUR|GBP)?/i);if(!m)return null;let v=m[2].replace(/\s/g,'');
 v=/[.,]\d{2}$/.test(v)?v.slice(0,-3).replace(/[.,]/g,'')+'.'+v.slice(-2):v.replace(/[.,]/g,'');return{v:+v,cur:(m[3]||X30CUR[m[1]]||'USD').toUpperCase()}}
function x30Parse(L){const T=x30Txt(L),ls=T.split('\n').map(l=>l.replace(/\s+/g,' ').trim()).filter(Boolean),f=ls.join('\n');
 const rec=/^\s*receipt\b/im.test(f.slice(0,200))||/receipt number|date paid|amount paid/i.test(f);
 const nr=x28Get?x28Get(/invoice (?:number|no\.?)\s*:?\s*([A-Z0-9][A-Z0-9-]{3,40})/i,f):'';const rnr=x28Get?x28Get(/receipt (?:number|no\.?)\s*:?\s*([0-9][0-9-]{3,40})/i,f):'';
 const d=x30Date((f.match(/date paid\s*:?\s*([^\n]+)/i)||f.match(/date of issue\s*:?\s*([^\n]+)/i)||f.match(/paid on\s+([^\n]+)/i)||[])[1]||'');
 const tl=(ls.slice().reverse().find(l=>/^(amount paid|total)\b/i.test(l))||'');const am=x30Amt(tl)||x30Amt((f.match(/([$€£][\d.,]+)\s*(?:USD|EUR|GBP)?\s+(?:paid|due) on/i)||[])[1]||'');if(!am)return null;
 /* leverancier: eerste regel van het adresblok (vóór "Bill to"), anders bekende namen */
 let lev='';const bi=ls.findIndex(l=>/bill to/i.test(l));if(bi>=0){const c=ls[bi].split(/bill to/i)[0].trim();lev=c||''}
 if(!lev){const k=ls.find(l=>/\b(limited|ltd|inc\.?|llc|gmbh|b\.v\.|bv|sas|s\.a\.)\b/i.test(l)&&!/bill to|ship to/i.test(l));lev=k?k.split(/\s{2,}|bill to/i)[0]:''}
 lev=lev.replace(/,?\s*(limited|ltd\.?|inc\.?|llc|pbc|gmbh|b\.v\.)\s*$/i,'').replace(/\s+(ireland|europe|emea|uk|international)$/i,'').trim()||'Online dienst';
 const card=x28Get?x28Get(/((?:visa|mastercard|maestro|amex|american express)\s*[-–•·*]*\s*\d{4})/i,f):'';
 const items=[];ls.forEach(l=>{const m=l.match(/^(.{3,80}?)\s+(\d+)\s+(?:US\$|\$|€|£)\s?[\d.,]+\s+(?:\d+%\s+)?(?:US\$|\$|€|£)\s?([\d.,]+)$/);if(m&&!/subtotal|total|tax|vat/i.test(m[1]))items.push({n:m[1].trim(),a:+m[3].replace(',','')})});
 const vat=x28Get?x28Get(/(?:vat|btw|tax)[^\n$€£]*?(?:US\$|\$|€|£)\s?([\d.,]+)\s*$/im,f):'';
 return{lev,nr:nr||rnr,rnr,d:d||today(),fa:am.v,cur:am.cur,paid:rec,card,items,vat:vat?+vat.replace(',',''):0}}
function x30Eur(v,cur){if(cur==='EUR')return{a:v,est:false};let r=0;try{r=typeof fxRate==='function'?fxRate(cur):0}catch(e){}if(r&&r!==1)return{a:Math.round(v/r*100)/100,est:true};const fb=X30FB[cur];return{a:fb?Math.round(v/fb*100)/100:v,est:true}}
function x30Save(o){const e=x30Eur(o.fa,o.cur);const swc=S.cats.find(c=>c.n==='Software en cloud');
 const ex=plOf('inv').find(x=>o.nr&&x.nr===o.nr&&normN(x.lev)===normN(o.lev));
 if(ex){let ch=false,ch2=false;if(o.paid&&ex.st!=='paid'&&!ex.t){ex.st='paid';ex.pd=o.d;ch=true}if(o.card&&!ex.card){ex.card=o.card;ch2=true}if(o.rnr&&!ex.rnr){ex.rnr=o.rnr;ch2=true}if(ch||ch2)mark('pl');x30Link();return{dup:true,inv:ex,upd:ch}}
 const r=invSave({lev:o.lev,nr:o.nr,d:o.d,due:o.d,a:e.a,kc:swc?swc.id:'',items:o.items.length?o.items:null,btw:o.vat?String(o.vat):''},'pdf');if(!r||!r.inv)return null;const inv=r.inv;
 inv.cur=o.cur;inv.fa=o.fa;if(e.est)inv.aEst=1;if(o.card)inv.card=o.card;if(o.rnr)inv.rnr=o.rnr;if(o.paid&&!inv.t){inv.st='paid';inv.pd=o.d}delete inv.dueGuess;mark('pl');x30Link();return r}
/* betaling met de kaart in euro zoeken: bedrag ±8% (wisselkoers en kosten), tot 6 dagen later, naam van de dienst in de omschrijving */
function x30Link(){const L=plOf('inv').filter(x=>x.cur&&x.cur!=='EUR'&&!x.t&&+x.fa);if(!L.length)return 0;const used=new Set(plOf('inv').map(x=>x.t).filter(Boolean));let n=0;const ms=new Set();
 L.forEach(inv=>{const key=normN(inv.lev).split(' ')[0]||'#';const alt=/anthropic/i.test(inv.lev)?/anthropic|claude/i:/openai/i.test(inv.lev)?/openai|chatgpt/i:null;
  const C=S.tx.filter(t=>!used.has(t.id)&&!t.inv&&+t.a<0&&xDays(inv.d,t.d)>=-1&&xDays(inv.d,t.d)<=6&&Math.abs(Math.abs(+t.a)-inv.a)<=Math.max(0.6,inv.a*0.08)&&(normN(x2Txt(t)).includes(key)||(alt&&alt.test(x2Txt(t))))).sort((a,b)=>Math.abs(Math.abs(+a.a)-inv.a)-Math.abs(Math.abs(+b.a)-inv.a));
  const t=C[0];if(!t)return;inv.st='paid';inv.t=t.id;inv.pd=t.d;inv.a=Math.abs(+t.a);delete inv.aEst;t.inv=inv.id;used.add(t.id);if((!t.c||t.c==='ov')&&inv.c)t.c=inv.c;
  t.x=mergeX(t.x||{},{'Factuur':`${inv.lev} ${inv.nr}`.trim(),'Bedrag in vreemde munt':`${inv.fa.toFixed(2)} ${inv.cur}`});ms.add('tx-'+t.d.slice(0,7));n++});
 if(n)mark('pl',...ms);return n}
function x30Msg(r,o){if(!r)return'Op deze factuur vond ik geen bedrag.';const i=r.inv;const amt=`${o.fa.toFixed(2).replace('.',',')} ${o.cur}${o.cur!=='EUR'?` (± ${f2(i.a)})`:''}`;
 if(r.dup)return r.upd?`Factuur ${i.nr} van ${i.lev} stond er al; nu als betaald gemarkeerd${i.t?' en gekoppeld aan je kaartbetaling':''}.`:`Factuur ${i.nr} van ${i.lev} (${amt}) stond er al.`;
 return`${o.paid?'Ontvangstbewijs':'Factuur'} van ${i.lev}: ${amt}${i.st==='paid'?', betaald':''}${i.t?', gekoppeld aan je kaartbetaling':o.cur!=='EUR'?'. Zodra je kaartbetaling binnenkomt, koppel ik ze':''}.`}
async function x30Try(file){if(!(/\.pdf$/i.test(file.name||'')||file.type==='application/pdf'))return null;let L=null;try{L=await pdfLines(await file.arrayBuffer())}catch(e){return null}if(!x30Is(L))return null;const o=x30Parse(L);if(!o)return{msg:'Op deze factuur vond ik geen bedrag.'};const r=x30Save(o);return{msg:x30Msg(r,o),r,o}}
{const _op=onPdf;onPdf=async function(file){const x=await x30Try(file);if(!x)return _op.apply(this,arguments);try{$('impMsg').textContent=x.msg}catch(e){}toast(x.msg);try{renderAll()}catch(e){}}}
{const _ft=fileToTx;fileToTx=async function(file){const x=await x30Try(file);if(!x)return _ft.apply(this,arguments);try{toast(x.msg)}catch(e){}return{tx:[],note:x.r&&x.r.inv?'factuur '+x.r.inv.lev:'factuur'}}}
{const _ra=renderAll;renderAll=function(){try{x30Link()}catch(e){}return _ra.apply(this,arguments)}}
Object.assign(window.__mf,{x30Is,x30Parse,x30Save,x30Link});
