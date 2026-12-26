/* ---------- volledig Revolut-overzicht (pdf): per onderdeel naar de juiste rekening, met het saldo om in of uit te bepalen ---------- */
const RVO_MON={jan:1,feb:2,mrt:3,maa:3,apr:4,mei:5,jun:6,jul:7,aug:8,sep:9,okt:10,nov:11,dec:12};
const RVO_ROW=/^(\d{1,2}) (jan|feb|mrt|maa|apr|mei|jun|jul|aug|sep|okt|nov|dec)[a-z]*\.? (\d{4})\s+(?:(\d{1,2}) (?:jan|feb|mrt|maa|apr|mei|jun|jul|aug|sep|okt|nov|dec)[a-z]*\.? \d{4}\s+)?(.*)$/i;
const rvOb=(ob,k)=>{const x=ob.find(o=>o[0]===k);return x?x[1]:null};
const rvEur=s=>{const m=String(s).match(/-?€\s?-?[\d.]+,\d{2}/g)||[];return m.map(x=>+x.replace(/[€\s.]/g,'').replace(',','.'))};
function rvIs(L){const T=(L||[]).slice(0,4000).join('\n');return/Revolut/i.test(T)&&/Balansoverzicht/i.test(T)&&/Rekeningtransacties van|Transacties voor persoonlijke en groep Pockets|Transacties vanaf de rekening van/i.test(T)}
function rvParse(L){const out=[];let cur='',prod='',kid='',prev=null,row=null,ob=[],bo=false,kidN={};const ibs=[...new Set((L.join('\n').match(/IBAN\s+([A-Z]{2}\d{2}[A-Z0-9]{8,30})/g)||[]).map(x=>x.replace(/^IBAN\s+/,'')))];
 const close=()=>{if(row){out.push(row);row=null}};
 for(let i=0;i<L.length;i++){const l=String(L[i]).replace(/\s+/g,' ').trim();if(!l||l==='<<pagina>>')continue;
  if(/^Totaal\b/.test(l)&&!bo){close();cur=/€/.test(l)?'EUR':/\$/.test(l)?'USD':'X';prev=null;continue}
  let m;if(/^Rekeningtransacties van/i.test(l)){close();prod='main';kid='';prev=rvOb(ob,'main');continue}
  if(/^Transacties voor persoonlijke en groep Pockets/i.test(l)){close();prod='pockets';kid='';prev=rvOb(ob,'pockets');continue}
  if(/^Aanbetalingstransacties/i.test(l)){close();prod='deposito';kid='';prev=rvOb(ob,'deposito');continue}
  if((m=l.match(/^Transacties vanaf de rekening van (\S+) van (.+)$/i))){close();kid=m[1];const key=kid+'|'+m[2];kidN[key]=(kidN[key]||0)+1;prod=kidN[key]>1?'kidP':'kid';prev=rvOb(ob,prod);continue}
  if(/^Crypto staking-transacties|^Balansoverzicht/i.test(l)){close();prod=/^Balansoverzicht/i.test(l)?'':'skip';if(/^Balansoverzicht/i.test(l)){bo=true;ob=[];kidN={}}continue}
  if(bo&&(m=l.match(/^(Rekening \(Betaalrekening\)|Persoonlijke en groep Pockets|Deposito)\s+(-?€[\d.]+,\d{2})/))){ob.push([/Pocket/.test(m[1])?'pockets':/Deposito/.test(m[1])?'deposito':'main',rvEur(m[2])[0]]);continue}
  if(bo&&/^Totaal\b/.test(l)){bo=false;cur=/€/.test(l)?'EUR':'X';const seen={};ob=ob.map(([k,v])=>{seen[k]=(seen[k]||0)+1;return[seen[k]>1?'kid'+(k==='pockets'?'P':''):k,v]});prev=null;continue}
  if(cur!=='EUR'||!prod||prod==='skip')continue;
  if(/^(Verloren of gestolen|Revolut Bank UAB|©|Afschrift|Gegenereerd|Krijg direct|Scan de QR)/i.test(l)){close();continue}
  if((m=l.match(RVO_ROW))){close();const d=`${m[3]}-${String(RVO_MON[m[2].toLowerCase()]).padStart(2,'0')}-${m[1].padStart(2,'0')}`;const A=rvEur(m[5]);if(!A.length)continue;const desc=m[5].replace(/-?€\s?-?[\d.]+,\d{2}/g,'').replace(/\s+/g,' ').trim();
   const amt=Math.abs(A[0]),bal=A.length>=2?A[A.length-1]:null;let sign=0;if(bal!=null&&prev!=null){const dlt=Math.round((bal-prev)*100)/100;if(Math.abs(Math.abs(dlt)-amt)<0.011)sign=dlt>=0?1:-1}
   if(!sign)sign=/^(Betaling van|Overschrijving van|Geld toevoegen|Terugbetaling|Rente|Ontvangen|Van |From |Payment from|Cashback|Refund|Opname uit|Uit pocket|Van pocket)/i.test(desc)?1:-1;
   if(bal!=null)prev=bal;row={d,a:Math.round(sign*amt*100)/100,n:/\{to\}|\{from\}/.test(desc)?(/^(pockets|kidP)$/.test(prod)?(sign>0?'Naar pocket':'Uit pocket'):(sign>0?'Uit pocket':'Naar pocket')):desc.replace(/\{card\}/g,'').replace(/\s+/g,' ').trim()||'Revolut',xd:{'Originele tekst':l,'Revolut-onderdeel':prod==='kid'?'Rekening van '+kid:prod==='kidP'?'Pockets van '+kid:prod==='pockets'?'Pockets':prod==='deposito'?'Deposito':'Rekening'},_p:prod,_k:kid};continue}
  if(row){const k=l.match(/^(Transactie-ID|Van|Aan|Kaart|Referentie|Wisselkoers|Kosten):\s*(.*)$/i);if(k){const key=k[1].toLowerCase()==='van'||k[1].toLowerCase()==='aan'?'Tegenpartij':k[1];row.xd[key]=k[2].slice(0,160);if(key==='Tegenpartij'){const ib=k[2].match(/[A-Z]{2}\d{2}[A-Z0-9]{8,30}/);if(ib)row.xd['IBAN tegenpartij']=ib[0]}}else if(!row.xd['Transactie-ID']&&l.length<80&&!/€/.test(l))row.n=(row.n+' '+l).slice(0,120)}}
 close();return{tx:out,ibs}}
/* rekening per onderdeel: hoofdrekening via het rekeningnummer; pockets, deposito en kinderrekening als (sub)rekening */
function rvAccs(main){const inst=a=>/revolut/i.test((a.inst||'')+' '+a.n);const find=re=>S.acc.find(a=>inst(a)&&re.test(a.n)&&!a.closed);
 const mk=(n,t,extra)=>{const a={id:uid(),n,t,s:0,inst:'Revolut',...(main?{sub:main.id}:{}),...extra};S.acc.push(a);mark('acc');return a};
 return{pockets:()=>find(/pocket/i)||mk('Revolut pockets','Spaarrekening'),deposito:()=>find(/deposito|spaar|savings|vault/i)||mk('Revolut deposito','Spaarrekening'),kidP:k=>{const p=S.acc.find(a=>normN(a.n).includes(normN(k))&&(inst(a)||a.t==='Kindrekening')&&!a.closed&&a.t!=='Spaarrekening');return S.acc.find(a=>/pocket/i.test(a.n)&&normN(a.n).includes(normN(k))&&!a.closed)||mk(k+' Revolut pockets','Spaarrekening',{who:k,...(p?{sub:p.id}:{})})},kid:k=>S.acc.find(a=>normN(a.n).includes(normN(k))&&(inst(a)||a.t==='Kindrekening')&&!a.closed)||mk(k+' Revolut','Kindrekening',{who:k,sub:undefined})}}
{const _ft=fileToTx;fileToTx=async function(file){if(/\.pdf$/i.test(file.name||'')||file.type==='application/pdf'){let L=null;try{L=await pdfLines(await file.arrayBuffer())}catch(e){}
  if(L&&rvIs(L)){const r=rvParse(L);const main=r.ibs.map(i=>findAcc(i)).find(Boolean)||null;const A=rvAccs(main);const cnt={};
   const tx=r.tx.map(t=>{const o={d:t.d,a:t.a,n:t.n,xd:t.xd};if(t._p==='pockets')o.ac2=A.pockets().id;else if(t._p==='deposito')o.ac2=A.deposito().id;else if(t._p==='kid')o.ac2=A.kid(t._k).id;else if(t._p==='kidP')o.ac2=A.kidP(t._k).id;{const lb=t._p==='kid'?'rekening van '+t._k:t._p==='kidP'?'pockets van '+t._k:t._p==='main'?'rekening':t._p;cnt[lb]=(cnt[lb]||0)+1};return o});
   const ds=tx.map(t=>t.d).sort();return{tx,ib:r.ibs[0]||'',nrs:r.ibs,note:'Revolut: '+Object.entries(cnt).map(([k,v])=>`${v} ${k}`).join(', ')+' (euro; crypto en andere munten overgeslagen)',meta:ds.length?{from:ds[0],to:ds[ds.length-1]}:null}}}
 return _ft.apply(this,arguments)}}
/* één los Revolut-overzicht gedeeld: via de import per bestand, zodat elk onderdeel naar zijn eigen rekening gaat */
{const _op=onPdf;onPdf=async function(file){let L=null;try{L=await pdfLines(await file.arrayBuffer())}catch(e){}if(L&&rvIs(L)&&typeof onMulti==='function')return onMulti([file]);return _op.apply(this,arguments)}}
window.__mf&&Object.assign(window.__mf,{rvIs,rvParse});
