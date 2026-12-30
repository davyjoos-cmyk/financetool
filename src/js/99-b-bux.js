/* ---------- BUX: maandelijks transactie-overzicht (pdf, ook uit je mail) ---------- */
const bxN=s=>+String(s).replace(/[+\s\u00a0]/g,'').replace(/\./g,'').replace(',','.')||0;
const bxTxt=L=>(typeof x17Txt==='function'?x17Txt(L):(L||[]).filter(l=>l!=='<<pagina>>').map(String).join('\n'));
function bxIs(L){const T=bxTxt(L).slice(0,6000);return/BUX B\.?V\.?|bux\.com/i.test(T)&&/transactie ?overzicht/i.test(T)&&/(Posities op|Order overzicht|Accountwaarde op)/i.test(T)}
function bxParse(L){const ls=bxTxt(L).split('\n').map(l=>l.replace(/\s+/g,' ').trim()).filter(Boolean);const T=ls.join('\n');
 const d=(T.match(/Accountwaarde op (20\d{2}-\d{2}-\d{2})/i)||T.match(/Posities op (20\d{2}-\d{2}-\d{2})/i)||[])[1]||today();
 const cash=bxN((T.match(/Cashsaldo ([\d.,]+) EUR/i)||[])[1]||0),tot=bxN((T.match(/Totale waarde ([\d.,]+) EUR/i)||[])[1]||0);
 const NUM='([\\d.,]+)',row=new RegExp(`^(.*?) ?${NUM} ${NUM} (EUR|USD|GBP|CHF) ${NUM} (EUR|USD|GBP|CHF) ${NUM} EUR$`);
 const pos=[];let sec='',pre='',last=null,app=null;
 ls.forEach(l=>{if(/^Posities op/i.test(l)){sec='p';return}if(/^Order overzicht/i.test(l)){sec='o';return}if(/^Cash Dividend overzicht/i.test(l)){sec='d';return}if(/^Stock Dividend/i.test(l)){sec='';return}
  if(sec!=='p'||/^Belegging Positie|^Transactie overzicht/i.test(l))return;if(/^Totaal\b/i.test(l)){sec='';return}
  const m=l.match(row);if(m){let name=((pre?pre+' ':'')+m[1]).trim();
   if(!name&&app){app.r.n=app.r.n.slice(0,-(app.t.length+1));name=app.t}pre='';app=null;last={n:name,q:bxN(m[2]),ap:bxN(m[3]),apc:m[4],cp:bxN(m[5]),cpc:m[6],v:bxN(m[7])};if(name)pos.push(last);return}
  if(/\d,\d/.test(l)&&!/[a-z]{3}/i.test(l.replace(/\b(EUR|USD|GBP|CHF)\b/g,''))){last=null;app=null;return}
  if(last&&!pre&&last._a!==1&&!/\d/.test(l)){last.n+=' '+l;last._a=1;app={r:last,t:l};last=null;return}app=null;pre=l;last=null});
 /* koers van de dollar afleiden uit de posities zelf */
 const rates=pos.filter(p=>p.cpc!=='EUR'&&p.q&&p.cp&&p.v>1).map(p=>p.v/(p.q*p.cp)).sort((a,b)=>a-b);const fx=rates.length?rates[rates.length>>1]:0;const eur=(a,c)=>c==='EUR'?a:fx?a*fx:0;
 const P=pos.filter(p=>p.n&&p.q>0&&p.v>=0.01).map(p=>({c:p.n.slice(0,60),n:p.n.slice(0,60),q:p.q,p:Math.round(p.v/p.q*10000)/10000,v:p.v,k:Math.round(eur(p.q*p.ap,p.apc)*100)/100}));
 const trs=[],dvs=[];
 ls.forEach(l=>{let m=l.match(/^(Koop|Verkoop) ([\d.,]+) x (.+?) (20\d{2}-\d{2}-\d{2}) [\d:]{8} ([\d.,]+) (EUR|USD) ([\d.,]+) EUR$/i);if(m){trs.push({d:m[4],c:m[3].trim().slice(0,60),w:/^koop/i.test(m[1])?'B':'S',v:bxN(m[7]),q:bxN(m[2])});return}
  m=l.match(/^(.+?) (20\d{2}-\d{2}-\d{2}) [\d:]{8} ([\d.,]+) \+?([\d.,]+) (EUR|USD|GBP) \+?([\d.,]+) (?:EUR|USD|GBP) \+?([\d.,]+) (?:EUR|USD|GBP)$/);if(m){const a=Math.round(eur(bxN(m[7]),m[5])*100)/100;if(a>0)dvs.push({d:m[2],c:m[1].trim().slice(0,60),a,b:Math.round(eur(bxN(m[4]),m[5])*100)/100,tax:Math.round(eur(bxN(m[6]),m[5])*100)/100})}});
 return{d,cash,tot,pos:P,trs,dvs,fx}}
function bxSave(o){if(!o||(!o.pos.length&&!o.trs.length))return null;const L=S.acc.filter(a=>a.t==='ETF / aandelen'&&/bux/i.test((a.inst||'')+' '+a.n));
 let a=L.find(x=>/effectenrekening/i.test(x.n))||L[0];if(!a){a={id:uid(),n:'BUX effectenrekening',t:'ETF / aandelen',inst:'BUX',s:0,h:[]};S.acc.push(a)}
 S.cfg.bxSt=S.cfg.bxSt||[];const dup=S.cfg.bxSt.includes(o.d);const before=JSON.stringify(a.h||[]);
 if(!a.lt||o.d>=a.lt){const old=a.h||[];a.h=o.pos.map(p=>{const e=old.find(x=>up(x.c)===up(p.c));return{id:e?.id||uid(),c:p.c,q:p.q,k:p.k||e?.k||''}});
  if(o.cash>0){const e=old.find(x=>up(x.c)==='EUR');a.h.push({id:e?.id||uid(),c:'EUR',q:o.cash})}
  o.pos.forEach(p=>{S.sp[p.c]={...(S.sp[p.c]||{}),p:p.p,d:o.d,n:p.n,s:S.sp[p.c]?.s||(/etf|ishares|vanguard|xtrackers|amundi|spdr|lyxor|ucits|vaneck/i.test(p.n)?'ETF':'Aandeel')}});a.lt=o.d}
 if(typeof addTrades==='function')addTrades(a,o.trs);if(typeof addDivs==='function')addDivs(a,o.dvs);
 if(!dup){S.cfg.bxSt.push(o.d);S.cfg.bxSt=S.cfg.bxSt.slice(-60)}mark('acc','sp','cfg');return{a,dup,n:o.pos.length,v:o.tot||sum(o.pos,p=>p.v)+o.cash,t:o.trs.length,dv:o.dvs.length,undo:before}}
function bxMsg(r,o){if(!r)return'Dit BUX-overzicht herkende ik, maar ik vond er geen posities of orders in.';
 return `${r.dup?'Dit BUX-overzicht stond er al, bijgewerkt':'BUX-overzicht van '+(typeof dLbl==='function'?dLbl(o.d):o.d)+' ingelezen'}: ${r.n} posities, samen ${f2(r.v)}${r.t?`, ${r.t} ${r.t===1?'order':'orders'}`:''}${r.dv?`, ${r.dv} dividend${r.dv>1?'en':''}`:''}. Je vindt het bij Beleggingen.`}
async function bxTry(file){if(!(/\.pdf$/i.test(file.name||'')||file.type==='application/pdf'))return null;let L=null;try{L=await pdfLines(await file.arrayBuffer())}catch(e){return null}if(!bxIs(L))return null;const o=bxParse(L);const r=bxSave(o);return{msg:bxMsg(r,o),r}}
{const _op=onPdf;onPdf=async function(file){const x=await bxTry(file);if(!x)return _op.apply(this,arguments);try{$('impMsg').textContent=x.msg}catch(e){}toast(x.msg);try{renderAll()}catch(e){}}}
{const _ft=fileToTx;fileToTx=async function(file){const x=await bxTry(file);if(!x)return _ft.apply(this,arguments);toast(x.msg);return{tx:[],note:'bux'}}}
/* pdf-bijlagen uit de mail (alleen overzichten zoals dat van BUX) */
{const _mi=x3MailIngest;x3MailIngest=function(list){try{(list||[]).forEach(m=>{const P=m&&m.pdf;if(!P||!P.length)return;delete m.pdf;S.cfg.bxMail=S.cfg.bxMail||[];
  P.forEach(async p=>{const k=(m.id||'')+'|'+p.n;if(S.cfg.bxMail.includes(k))return;try{const bin=atob(p.b),u=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);
   const x=await bxTry(new File([u],p.n||'bijlage.pdf',{type:'application/pdf'}));S.cfg.bxMail.push(k);S.cfg.bxMail=S.cfg.bxMail.slice(-200);mark('cfg');if(!x){ntSrc='mail';try{await ntAdd(new File([u],p.n||'bijlage.pdf',{type:'application/pdf'}),`bijlage bij een mail${m.from?' van '+String(m.from).replace(/<.*/,'').trim().slice(0,40):''}: niet herkend`)}finally{ntSrc=''}}if(x){toast(x.msg);try{renderAll()}catch(e){}}}catch(e){console.warn(e)}})})}catch(e){console.warn(e)}return _mi.apply(this,arguments)}}
window.__mf&&Object.assign(window.__mf,{bxLines:b=>pdfLines(b),bxIs,bxParse,bxSave,bxTry,bxIngest:(...a)=>x3MailIngest(...a)});
