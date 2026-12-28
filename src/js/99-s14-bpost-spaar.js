/* ---------- bpost bank-uittreksels (nu BNP Paribas Fortis), ook spaarrekeningen ---------- */
/* eigen regelopbouw op positie: de standaardvolgorde van deze pdf's loopt door elkaar */
async function bpLayout(buf){const lib=await pdfLib();const doc=await lib.getDocument({data:new Uint8Array(buf)}).promise;const out=[];
 for(let p=1;p<=doc.numPages;p++){const pg=await doc.getPage(p);const vp=pg.getViewport({scale:1});const tc=await pg.getTextContent();const R=[];
  tc.items.forEach(it=>{const s=it.str;if(!s||!s.trim())return;const m=lib.Util.transform(vp.transform,it.transform);const x=m[4],y=-m[5],w=it.width||s.length*4;let r=R.find(r=>Math.abs(r.y-y)<2.5);if(!r){r={y,it:[]};R.push(r)}r.it.push({x,w,s})});
  R.sort((a,b)=>b.y-a.y).forEach(r=>{r.it.sort((a,b)=>a.x-b.x);let t='',end=null;r.it.forEach(i=>{if(end!=null){const g=i.x-end;t+=g>12?'   ':g>1.5?' ':''}t+=i.s;end=i.x+i.w});out.push(t.replace(/\s+$/,''))});out.push('<<pagina>>')}
 return out}
window.__mf&&Object.assign(window.__mf,{fileToTx:f=>fileToTx(f),bpLayout});
const bpNum=s=>+String(s).replace(/\./g,'').replace(',','.');
function bpIs(L){const T=(L||[]).slice(0,80).join('\n');return/bpost ?bank|BPOTBEB1/i.test(T)&&/Uittreksel\s+\d+/i.test(T)&&/(Vorig|Tussentijds|Nieuw) saldo/i.test(T)&&/^\d\d-\d\d\s+\d+\s+\d\d-\d\d\s/m.test(T)}
function bpParse(L){const tx=[],nrs=new Set(),bij={};let ib='',kind='',b0=null,b1=null,b1d='',cur=null,bnr=null,stm='';
 /* jaartal: uit 'Nieuw saldo op', of de datum van een kaartbetaling, of de bestandsnaam; daarna doortellen */
 const all=L.join('\n');const ns0=all.match(/Nieuw saldo op (\d\d)-(\d\d)-(\d{4})/);const cd0=all.match(/\s(\d\d)-(\d\d)-(20\d\d)\s+\d\d:\d\d/);
 L.forEach(raw=>{const l=String(raw).replace(/\s+$/,'').trim();let m;if(!l)return;
  if(l==='<<pagina>>'){cur=null;bnr=null;return}
  if(!ib&&(m=l.match(/IBAN\s+([A-Z]{2}\d{2}(?: ?\d{4}){3})/)))ib=m[1].replace(/\s/g,'');
  if(!kind&&(m=l.match(/^(.*?rekening.*?)\s{2,}EUR\b/i)))kind=m[1].replace(/\s+/g,' ').trim();
  if((m=l.match(/Uittreksel\s+(\d+)\s+Bijlage\s+(\d+)/i))){bnr=m[2];bij[bnr]=bij[bnr]||{};cur=null;return}
  if((m=l.match(/Uittreksel\s+(\d+)/i)))stm=m[1];
  if(bnr){if((m=l.match(/^(Tegenpartij|Terminal|Datum|Referentie|Bedrag)\s*:\s*(.+)$/)))bij[bnr][m[1]]=m[2].trim();return}
  if((m=l.match(/Vorig saldo\s*:\s*(-?[\d.]+,\d\d)/))&&b0==null)b0=bpNum(m[1]);
  if((m=l.match(/Nieuw saldo op (\d\d)-(\d\d)-(\d{4})\s*:\s*(-?[\d.]+,\d\d)/))){b1=bpNum(m[4]);b1d=`${m[3]}-${m[2]}-${m[1]}`;cur=null;return}
  if(/(Tussentijds saldo|^bpost|^RPR|^Deposito|^Informatiefiche|^Verricht\.)/i.test(l)){cur=null;return}
  if((m=l.match(/^(\d\d)-(\d\d)\s+(\d+)\s+(\d\d)-(\d\d)\s+(.*?)\s+(-?[\d.]+,\d\d)\s*EUR$/))){let d=m[6].trim(),bj=null;const k=d.match(/\s*=>\s*(\d+)$/);if(k){bj=k[1];d=d.slice(0,k.index).trim()}
   cur={dd:m[1],mm:+m[2],a:bpNum(m[7]),n:d,bj,xd:{'Omschrijving':d,'Volgnummer':m[3],...(stm?{'Uittreksel':stm}:{}),...(kind?{'Rekening':kind}:{})},_l:0};tx.push(cur);if(stm)nrs.add(stm);return}
  if(!cur)return;cur._l++;
  if((m=l.match(/^Referentie\s*:\s*(\S+)/))){cur.xd['Referentie']=m[1];return}
  if((m=l.match(/^Mededeling\s*:\s*(.*)$/))){if(m[1].trim())cur.xd['Mededeling']=m[1].trim().slice(0,200);return}
  if(/^Kaart nr\./i.test(l))return;
  if((m=l.match(/^(.*?)\s+(\d\d)-(\d\d)-(\d{4})\s+(\d\d:\d\d)$/))){const tp0=m[1].replace(/\s+/g,' ').trim();/* 'Datum & tijdstip:' is een etiket, geen winkel */if(tp0&&!/^datum\s*(?:&|en)\s*tijdstip\s*:?$|:\s*$/i.test(tp0))cur.xd['Tegenpartij']=tp0;cur.xd['Datum kaartbetaling']=`${m[4]}-${m[3]}-${m[2]} ${m[5]}`;cur._y=+m[4];cur._cm=+m[3];return}
  if((m=l.match(/^([A-Z]{2}\d{2}(?: ?[0-9A-Z]{4}){2,7}(?: ?[0-9A-Z]{1,4})?)(?:\s{2,}(.*))?$/))){cur.xd['IBAN tegenpartij']=m[1].replace(/\s/g,'');if(m[2])cur.xd['Referentie']=m[2].trim();return}
  if(cur._l<=3&&!cur.xd['Tegenpartij']&&!/\d{4}\s|,\d|\d+\/\d+/.test(l)){cur.xd['Tegenpartij']=l;return}
  if(/^\d{4}\s/.test(l)||/\d+\/\d+|,\d+/.test(l))return;/* adresregels niet bewaren */
  cur.xd['Mededeling']=((cur.xd['Mededeling']||'')+' '+l).trim().slice(0,200)});
 /* jaar toekennen */
 let y=ns0?+ns0[3]:cd0?+cd0[3]:new Date().getFullYear();const refM=ns0?+ns0[2]:cd0?+cd0[2]:12;
 if(tx.length&&tx[0].mm>refM&&ns0)y--;let pm=tx.length?tx[0].mm:0;
 const fc=tx.find(t=>t._y);if(fc&&!ns0){y=fc._cm>fc.mm?fc._y+1:fc._y;/* naar het begin terugrekenen */const back=tx.slice(0,tx.indexOf(fc)).some((t,i,a)=>i&&t.mm<a[i-1].mm);if(back)y--}
 tx.forEach(t=>{if(t.mm<pm-5)y++;pm=t.mm;t.d=`${y}-${String(t.mm).padStart(2,'0')}-${t.dd}`;
  if(t.bj&&bij[t.bj]){const B=bij[t.bj];if(B.Tegenpartij)t.xd['Tegenpartij']=B.Tegenpartij;if(B.Terminal)t.xd['Terminal']=B.Terminal;if(B.Datum)t.xd['Datum kaartbetaling']=B.Datum;if(B.Referentie)t.xd['Referentie']=B.Referentie}
  const tp=t.xd['Tegenpartij'];t.n=tp?tp+(/betaling|opneming|bancontact|maestro/i.test(t.n)?'':' · '+t.n):t.n;/* t.n blijft zoals de bank het schrijft (zo blijven dubbels herkenbaar) */if(tp){const c=tpClean(tp);t.xd['Tegenpartij']=c.n;if(c.term&&!t.xd['Terminal'])t.xd['Terminal']=c.term}
  delete t._l;delete t._y;delete t._cm;delete t.mm;delete t.dd;delete t.bj});
 const ds=tx.map(t=>t.d).sort();const yr=ds.length?ds[ds.length-1].slice(0,4):'';
 return{tx,ib,nrs:[...nrs].map(n=>yr+'-'+n),kind,meta:{bic:'BPOTBEB1',...(b0!=null?{b0}:{}),...(b1!=null?{b1,b1d}:{}),...(ds.length?{from:ds[0],to:ds[ds.length-1]}:{})}}}
{const _ft=fileToTx;fileToTx=async function(file){if(/\.pdf$/i.test(file.name||'')||file.type==='application/pdf'){let L=null;try{L=await bpLayout(await file.arrayBuffer())}catch(e){}
  if(L&&bpIs(L)){const r=bpParse(L);if(r.tx.length)return{tx:r.tx,ib:r.ib,nrs:r.nrs,note:'bpost bank'+(r.kind?' · '+r.kind:''),meta:r.meta}}}return _ft.apply(this,arguments)}}
{const _op=onPdf;onPdf=async function(file){let L=null;try{L=await bpLayout(await file.arrayBuffer())}catch(e){}if(L&&bpIs(L)&&typeof onMulti==='function')return onMulti([file]);return _op.apply(this,arguments)}}
window.__mf&&Object.assign(window.__mf,{bpIs,bpParse});
