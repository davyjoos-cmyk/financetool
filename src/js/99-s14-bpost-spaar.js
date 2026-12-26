/* ---------- bpost bank-uittreksels (nu BNP Paribas Fortis), ook spaarrekeningen ---------- */
/* eigen regelopbouw op positie: de standaardvolgorde van deze pdf's loopt door elkaar */
async function bpLayout(buf){if(!window.pdfjsLib&&typeof ensurePdfJs==='function')await ensurePdfJs();const doc=await pdfjsLib.getDocument({data:new Uint8Array(buf)}).promise;const out=[];
 for(let p=1;p<=doc.numPages;p++){const pg=await doc.getPage(p);const vp=pg.getViewport({scale:1});const tc=await pg.getTextContent();const R=[];
  tc.items.forEach(it=>{const s=it.str;if(!s||!s.trim())return;const m=pdfjsLib.Util.transform(vp.transform,it.transform);const x=m[4],y=-m[5],w=it.width||s.length*4;let r=R.find(r=>Math.abs(r.y-y)<2.5);if(!r){r={y,it:[]};R.push(r)}r.it.push({x,w,s})});
  R.sort((a,b)=>b.y-a.y).forEach(r=>{r.it.sort((a,b)=>a.x-b.x);let t='',end=null;r.it.forEach(i=>{if(end!=null){const g=i.x-end;t+=g>12?'   ':g>1.5?' ':''}t+=i.s;end=i.x+i.w});out.push(t.replace(/\s+$/,''))});out.push('<<pagina>>')}
 return out}
window.__mf&&Object.assign(window.__mf,{fileToTx:f=>fileToTx(f),bpLayout});
const bpNum=s=>+String(s).replace(/\./g,'').replace(',','.');
function bpIs(L){const T=(L||[]).slice(0,60).join('\n');return/bpost ?bank|BPOTBEB1/i.test(T)&&/Uittreksel\s+\d+/i.test(T)&&/Nieuw saldo op \d\d-\d\d-\d{4}/i.test(T)}
function bpParse(L){const tx=[],nrs=[];let ib='',kind='',b0=null,b1=null,b1d='',page=[];
 const flush=()=>{if(!page.length)return;const ns=page.join('\n').match(/Nieuw saldo op (\d\d)-(\d\d)-(\d{4})\s*:\s*(-?[\d.]+,\d\d)/);const yr=ns?+ns[3]:new Date().getFullYear(),mo=ns?+ns[2]:12;
  const u=page.join('\n').match(/Uittreksel\s+(\d+)/);if(u)nrs.push(yr+'-'+u[1]);const vs=page.join('\n').match(/Vorig saldo\s*:\s*(-?[\d.]+,\d\d)/);if(vs&&b0==null)b0=bpNum(vs[1]);if(ns){b1=bpNum(ns[4]);b1d=`${ns[3]}-${ns[2]}-${ns[1]}`}
  let cur=null;page.forEach(l=>{let m;
   if((m=l.match(/^(\d\d)-(\d\d)\s+(\d+)\s+(\d\d)-(\d\d)\s+(.*?)\s+(-?[\d.]+,\d\d)\s*EUR$/))){const y=+m[2]>mo?yr-1:yr;cur={d:`${y}-${m[2]}-${m[1]}`,a:bpNum(m[7]),n:m[6].trim(),xd:{'Omschrijving':m[6].trim(),'Volgnummer':m[3],...(u?{'Uittreksel':u[1]}:{}),...(kind?{'Rekening':kind}:{})},_l:0};tx.push(cur);return}
   if(/^(Nieuw saldo|Deposito|Informatiefiche|bpost|RPR)/i.test(l)){cur=null;return}
   if(!cur)return;cur._l++;
   if((m=l.match(/^([A-Z]{2}\d{2}(?: ?[0-9A-Z]{4}){2,7}(?: ?[0-9A-Z]{1,4})?)(?:\s{2,}(.*))?$/))){cur.xd['IBAN tegenpartij']=m[1].replace(/\s/g,'');if(m[2])cur.xd['Referentie']=m[2].trim();return}
   if(cur._l<=3&&!cur.xd['Tegenpartij']&&!/\d{4}\s|,\d/.test(l)){cur.xd['Tegenpartij']=l.trim();return}
   if(/^\d{4}\s/.test(l)||/\d+\/\d+|,\d+/.test(l))return;/* adresregels niet bewaren */
   cur.xd['Mededeling']=((cur.xd['Mededeling']||'')+' '+l.trim()).trim().slice(0,200)});page=[]};
 L.forEach(l=>{l=String(l).replace(/\s+$/,'');if(l==='<<pagina>>'){flush();return}let m;if(!ib&&(m=l.match(/IBAN\s+([A-Z]{2}\d{2}(?: ?\d{4}){3})/)))ib=m[1].replace(/\s/g,'');if(!kind&&(m=l.match(/^(.*?(?:rekening|Rekening)[^ ]*)\s{2,}EUR\b/)))kind=m[1].trim();page.push(l.trim())});flush();
 tx.forEach(t=>{const tp=t.xd['Tegenpartij'];if(tp)t.n=tp+' · '+t.n;delete t._l});const ds=tx.map(t=>t.d).sort();
 return{tx,ib,nrs,kind,meta:{bic:'BPOTBEB1',...(b0!=null?{b0}:{}),...(b1!=null?{b1,b1d}:{}),...(ds.length?{from:ds[0],to:ds[ds.length-1]}:{})}}}
{const _ft=fileToTx;fileToTx=async function(file){if(/\.pdf$/i.test(file.name||'')||file.type==='application/pdf'){let L=null;try{L=await bpLayout(await file.arrayBuffer())}catch(e){}
  if(L&&bpIs(L)){const r=bpParse(L);if(r.tx.length)return{tx:r.tx,ib:r.ib,nrs:r.nrs,note:'bpost bank'+(r.kind?' · '+r.kind:''),meta:r.meta}}}return _ft.apply(this,arguments)}}
{const _op=onPdf;onPdf=async function(file){let L=null;try{L=await bpLayout(await file.arrayBuffer())}catch(e){}if(L&&bpIs(L)&&typeof onMulti==='function')return onMulti([file]);return _op.apply(this,arguments)}}
window.__mf&&Object.assign(window.__mf,{bpIs,bpParse});
