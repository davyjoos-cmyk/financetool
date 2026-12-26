/* ---------- bestelmails van webshops (osCommerce-stijl, zoals eSmokingSpain): alle artikelen, niet alleen de verzending ---------- */
const bmN=s=>+String(s).replace(/[€\s\u00a0]/g,'').replace(/\.(?=\d{3}(\D|$))/g,'').replace(',','.')||0;
const BM_P=/(-?\d{1,3}(?:[.\s]\d{3})*,\d{2}|-?\d+[.,]\d{2})\s?€|€\s?(-?\d{1,3}(?:[.\s]\d{3})*,\d{2}|-?\d+[.,]\d{2})/;
function bmIs(T){T=String(T||'');return/(order number|order ?nummer|n[uú]mero de pedido|pedido n|bestelnummer|bestelling nr)/i.test(T)&&/(date ordered|fecha del pedido|besteldatum|\bdatum\b)/i.test(T)&&/sub-?tota(a)?l/i.test(T)&&/\btota(a)?l\b/i.test(T)}
function bmParse(T,from){T=String(T||'');const ls=T.split('\n').map(l=>l.replace(/\s+/g,' ').trim()).filter(l=>l&&l!=='<<pagina>>');
 const nr=(T.match(/(?:order number|order ?nummer|n[uú]mero de pedido|bestelnummer)\s*:?\s*([A-Z0-9-]{3,20})/i)||[])[1]||'';
 const dm=T.match(/(?:date ordered|fecha del pedido|besteldatum|\bdatum)\s*:?\s*(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})/i);let d=dm?`${dm[3]}-${dm[2].padStart(2,'0')}-${dm[1].padStart(2,'0')}`:'';
 if(!d){const M2=T.match(/(?:besteldatum|\bdatum)\s*:?\s*(\d{1,2})\.?\s+(jan|feb|mrt|maa|apr|mei|jun|jul|aug|sep|okt|nov|dec)[a-z]*\.?\s+(\d{4})/i);const MM={jan:1,feb:2,mrt:3,maa:3,apr:4,mei:5,jun:6,jul:7,aug:8,sep:9,okt:10,nov:11,dec:12};if(M2)d=`${M2[3]}-${String(MM[M2[2].toLowerCase()]).padStart(2,'0')}-${M2[1].padStart(2,'0')}`}
 let i0=ls.findIndex(l=>/^(products|productos|producten)$/i.test(l)||/cant\.? ?producto|producto \(modelo\)|qty ?product/i.test(l));if(i0<0)return null;
 const A=[];let buf=[],tail=false,tot=0,sub=0;const hasP=ls.some(l=>/^\(.*\)$/.test(l));
 for(let i=i0+1;i<ls.length;i++){let l=ls[i];if(/^(payment method|forma de pago|betaalmethode)/i.test(l))break;
  if(!BM_P.test(l)&&i+1<ls.length&&/^€?\s?-?[\d.,]+\s?€?$/.test(ls[i+1])&&BM_P.test(ls[i+1])&&/(sub-?tota|^tota|verzend|bezorg|shipping|env[ií]o|korting|descuento)/i.test(l)){l=l+' '+ls[i+1];i++}
  if(/cant\.? ?producto|producto \(modelo\)|^precio$/i.test(l))continue;
  const pm=l.match(BM_P);const pr=pm?bmN(pm[1]||pm[2]):null;
  if(/^(i\.?v\.?a|vat|btw|tax)\b/i.test(l))continue;
  if(/sub-?tota(a)?l/i.test(l)){if(pr!=null)sub=pr;buf=[];continue}
  if(/^tota(a)?l\b/i.test(l)||/\btota(a)?l:/i.test(l)&&!/sub/i.test(l)){if(pr!=null)tot=pr;break}
  if(/^\(.*\)$/.test(l)){buf=[];tail=false;continue}
  if(pr!=null&&sub&&!/\d+\s?x\b/i.test(l)){/* na het subtotaal: verzending, korting, toeslag */if(!pr)continue;const lbl=l.replace(BM_P,'').replace(/[:\s]+$/,'').trim();
   const nm=/send|env[ií]o|shipping|verzend|correos|gls|dhl|ups|seur|mrw|transporte|porte/i.test(lbl)?'Verzending '+((lbl.match(/correos|gls|dhl|ups|seur|mrw|dpd|bpost|postnl/i)||[''])[0].toLowerCase().replace(/^./,c=>c.toUpperCase()).replace(/^(Gls|Dhl|Ups|Mrw|Dpd|Seur)$/,x=>x.toUpperCase())).trim():lbl.slice(0,60);A.push({naam:nm.trim()||'Verzending',bedrag:/descuento|discount|korting|cup[oó]n|coupon/i.test(lbl)?-Math.abs(pr):pr});continue}
  if(pr!=null){const q=+((l.match(/^(\d+)\s?x\b/i)||buf.join(' ').match(/(?:^|\s)(\d+)\s?x(?:\s|$)/i)||(buf.find(b=>/^\d{1,3}$/.test(b))||'').match(/^(\d+)$/)||[])[1])||1;
   let model=l.replace(BM_P,'').replace(/^(\d+)\s?x\s*/i,'').trim();const SPEC=b=>/^(sterkte|cylinder|cilinder|as|axis|add|addition|prisma|pd|sph|cyl)$/i.test(b)||/^[LR]\s+[+-]?\d/.test(b);let title;const bl=buf.filter(b=>!/^\d+\s?x$/i.test(b)&&!/^\d{1,3}$/.test(b));
   if(bl.some(SPEC)){const L2=bl.filter(b=>!SPEC(b));title=L2[0]||'';if(L2[1]&&L2[1].split(' ')[0]===title.split(' ')[0])title=L2[1];const lens=L2.slice(1).find(x=>x!==title&&/\d\.\d\b|flex|indoor|progress|multifoca|glazen|lens/i.test(x));if(lens)title+=' – '+lens}else title=bl.join(' ').trim();
   if(/^longfill longfill|flavor concentrate$/i.test(model)&&title)model='';let n=title||model;if(model&&title&&!normN(title).includes(normN(model)))n=title+' – '+model;
   n=n.replace(/\(\s*\)/g,' ').replace(/(longfill )+flavor concentrate\s*$/i,' ').replace(/\s+–\s*$/,'').replace(/\s+/g,' ').trim();if(n){A.push({naam:n.slice(0,80),bedrag:pr,...(q>1?{aantal:q}:{})})}buf=[];tail=hasP;continue}
  if(/^\d+\s?x\s+\S/i.test(l)&&!tail){buf.push(l.replace(/^\d+\s?x\s*/i,''));const q=l.match(/^(\d+)\s?x/i);if(q)buf.unshift(q[1]+'x');continue}
  if(tail&&!/^\d+\s?x/i.test(l)){/* regels na de prijs horen nog bij het vorige artikel */if(/^\(/.test(l)){tail=false;buf=[]}continue}
  buf.push(l)}
 const shop=(typeof x3Shop==='function'&&from?x3Shop(from):'')||(T.match(/\b([a-z0-9-]+)\.(es|com|be|nl|fr|de|eu)\b/i)||[])[1]||'Webshop';
 if(!A.length||!tot)return null;return{winkel:/esmoking/i.test(shop+T.slice(0,300))?'eSmokingSpain':shop,datum:d,totaal:tot,nr,artikelen:A}}
/* opslaan: nieuwe bon, of een bon met alleen kosten vervangen door alle artikelen */
function bmSave(j){if(!j)return'skip';const tot=+j.totaal,items=rcItemsOf(j).items;
 const t=S.tx.find(x=>x.it&&x.it.length&&Math.abs(Math.abs(+x.a)-tot)<0.005&&j.datum&&Math.abs(xDays(x.d,j.datum))<=4);
 if(t){const prod=t.it.filter(i=>+i.a>0&&!(typeof y47Non==='function'&&y47Non(i.n)));if(prod.length>=items.filter(i=>i.a>0&&!(typeof y47Non==='function'&&y47Non(i.n))).length)return'dup';
  t.it=items;t.x=t.x||{};t.x['Winkel (bonnetje)']=j.winkel;if(j.nr)t.x['Bestelnummer']=j.nr;mark('tx-'+t.d.slice(0,7));return'fix'}
 return rcSave(j)}
function bmMsg(r,j){const n=j.artikelen.filter(a=>a.bedrag>0&&!/^verzending/i.test(a.naam)).length;return r==='fix'?`Bestelling ${j.winkel}: ${n} artikelen aangevuld (stond er alleen met de kosten)`:r==='dup'?`Deze bestelling van ${j.winkel} stond er al`:r==='skip'?'':`Bestelling ${j.winkel}: ${n} artikelen, samen ${f2(j.totaal)}`}
{const _mi=x3MailIngest;x3MailIngest=function(list){const r=_mi.apply(this,arguments);try{(list||[]).forEach(m=>{const T=String(m&&m.text||'');if(!bmIs(T))return;const j=bmParse(T,m.from);if(!j)return;if(!j.datum&&m.date)j.datum=String(m.date).slice(0,10);const s=bmSave(j);if(s==='fix'||s==='new')toast(bmMsg(s,j))})}catch(e){console.warn(e)}return r}}
async function bmTry(file){if(!(/\.pdf$/i.test(file.name||'')||file.type==='application/pdf'))return null;let L=null;try{L=await pdfLines(await file.arrayBuffer())}catch(e){return null}const T=(typeof x17Txt==='function'?x17Txt(L):L.join('\n'));if(!bmIs(T))return null;
 const fr=(T.match(/^(.{2,40}?)\s*<[^>]+@[^>]+>/m)||[])[0]||'';const j=bmParse(T,fr);if(!j)return{msg:'Deze bestelling herkende ik, maar ik vond de artikelen niet.'};const s=bmSave(j);return{msg:bmMsg(s,j)||'Deze bestelling stond er al'}}
{const _op=onPdf;onPdf=async function(file){const x=await bmTry(file);if(!x)return _op.apply(this,arguments);try{$('impMsg').textContent=x.msg}catch(e){}toast(x.msg);try{renderAll()}catch(e){}}}
{const _ft=fileToTx;fileToTx=async function(file){const x=await bmTry(file);if(!x)return _ft.apply(this,arguments);toast(x.msg);return{tx:[],note:'bestelling'}}}
window.__mf&&Object.assign(window.__mf,{bmIs,bmParse,bmSave,bmIngest:(...a)=>x3MailIngest(...a)});
