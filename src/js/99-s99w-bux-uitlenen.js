/* ---------- BUX: maandoverzicht van uitgeleende aandelen en ETF's (pdf, ook uit je mail) ----------
   Alleen ter informatie: het bedrag komt niet in een saldo en niet bij je inkomsten, want BUX zet het zelf bij je cash. */
const BL_M={januari:1,january:1,februari:2,february:2,maart:3,march:3,april:4,mei:5,may:5,juni:6,june:6,juli:7,july:7,augustus:8,august:8,september:9,oktober:10,october:10,november:11,december:12};
const blPer=T=>{const m=T.match(/(?:uitgeleende|geleende posities|lent|lending)[^\n]{0,60}?\b([a-z]{3,9}) (20\d{2})\b/i),n=m&&BL_M[m[1].toLowerCase()];return n?`${m[2]}-${String(n).padStart(2,'0')}`:''};
const blIs=L=>{const T=bxTxt(L).slice(0,6000);return/BUX B\.?V\.?|bux\.com/i.test(T)&&/uitgeleende aandelen|stock lending overview|lent (?:shares|stocks)/i.test(T)&&!!blPer(T.replace(/[ \t]+/g,' '))};
function blParse(L){const ls=bxTxt(L).split('\n').map(l=>l.replace(/\s+/g,' ').trim()).filter(Boolean),o={m:blPer(ls.join('\n')),g:null,n:null,L:[]};let on=false,pre='';
 for(const l of ls){if(/^(Geleende posities|Lent positions)/i.test(l)){on=true;continue}if(!on)continue;if(/^(Bruto|Netto|ISIN|opbrengsten|Gross|Net)\b/i.test(l)){pre='';continue}
  const t=l.match(/^Tota(?:al|l) ([\d.,]+) EUR ([\d.,]+) EUR/i);if(t){o.g=bxN(t[1]);o.n=bxN(t[2]);break}
  const m=l.match(/^([A-Z]{2}[A-Z0-9]{9}\d) (?:(.+?) )?([\d.,]+) ([\d.,]+) EUR ([\d.,]+) ?% ([\d.,]+) EUR$/);if(m){o.L.push({i:m[1],n:[pre,m[2]].filter(Boolean).join(' ').slice(0,80)||m[1],q:bxN(m[3]),g:bxN(m[4]),p:bxN(m[5]),a:bxN(m[6])});pre='';continue}
  pre=/^[A-Z]/.test(l)&&l.length<70?(pre?pre+' ':'')+l:''}
 const r=v=>Math.round(v*100)/100;if(o.g==null)o.g=r(sum(o.L,x=>x.g));if(o.n==null)o.n=r(sum(o.L,x=>x.a));return o}
function blSave(o){if(!o.m||(!o.L.length&&!o.n&&!o.g))return null;const B=S.cfg.bxL=S.cfg.bxL||{},dup=!!B[o.m];B[o.m]={g:o.g,n:o.n,L:o.L};mark('cfg');return{dup}}
{const _bt=bxTry;bxTry=async function(file){if(/\.pdf$/i.test(file.name||'')||file.type==='application/pdf'){let L=null;try{L=await pdfLines(await file.arrayBuffer())}catch(e){return null}
  if(blIs(L)){const o=blParse(L),r=blSave(o);return{msg:r?`Uitgeleende aandelen bij BUX, ${mLbl(o.m)}: ${f2(o.n)} netto${r.dup?' (stond er al)':''}. Je vindt het bij Beleggingen.`:'Dit BUX-overzicht van uitgeleende aandelen herkende ik, maar ik vond er geen bedragen in.',r}}}
 return _bt.apply(this,arguments)}}
/* deze bijlagen werden vroeger overgeslagen en toch als bekeken onthouden: vrijgeven, zodat zoeken in je mail ze alsnog leest */
function blFree(){if(S.cfg.blV)return;const M=S.cfg.bxMail||[];S.cfg.bxMail=M.filter(k=>!/uitgeleend|lending|\blent\b|bijlage\.pdf$/i.test(k));S.cfg.blV=1;mark('cfg')}
/* ---- kaartje ---- */
let blY='';
function blCard(){const B=S.cfg.bxL||{},K=Object.keys(B).sort().reverse();let mail=false;try{mail=!!(window.MF_APK&&window.Android.mailHas())}catch(e){}
 if(!K.length&&!(mail&&S.acc.some(a=>/\bbux\b/i.test((a.inst||'')+' '+a.n))))return'';
 const bt=mail?`<div class="btns" style="margin-top:10px"><button type="button" class="btn ghost" id="blGo" style="min-height:44px"${x3MailBusy?' disabled':''}>${x3MailBusy?'Bezig met zoeken…':'Vroegere maanden zoeken in je mail'}</button></div>`:'';
 if(!K.length)return x2Card('🤝 Inkomsten uit uitlenen (BUX)',`<p style="margin:0">Nog geen maandoverzicht van uitgeleende aandelen ingelezen.</p>${bt}`);
 const Y=[...new Set(K.map(k=>k.slice(0,4)))],y=Y.includes(blY)?blY:Y[0],M=K.filter(k=>k.startsWith(y)),P={};M.forEach(k=>B[k].L.forEach(x=>{const p=P[x.i]=P[x.i]||{n:x.n,a:0,g:0,m:0};p.a+=x.a;p.g+=x.g;p.m++}));const T=sum(M,k=>+B[k].n||0),G=sum(M,k=>+B[k].g||0);
 return x2Card('🤝 Inkomsten uit uitlenen (BUX)',`${Y.length>1?`<label style="display:block;margin:0 0 8px">Jaar <select id="blY" style="width:auto;min-height:40px">${Y.map(v=>`<option${v===y?' selected':''}>${v}</option>`).join('')}</select></label>`:''}<p style="margin:0 0 8px"><b>${esc(f2(T))}</b> netto in ${y} · bruto ${esc(f2(G))}</p>
 <p style="margin:0 0 4px"><b>Per maand</b></p>${M.map(k=>x2Row(esc(mLbl(k)),esc(f2(B[k].n)),`bruto ${esc(f2(B[k].g))} · ${nkN(B[k].L.length,'positie','posities')} uitgeleend`)).join('')}
 <p style="margin:12px 0 4px"><b>Per aandeel of ETF</b></p>${Object.values(P).sort((a,b)=>b.a-a.a||b.g-a.g).map(p=>x2Row(esc(p.n),esc(f2(p.a)),`${nkN(p.m,'maand','maanden')} · bruto ${esc(f2(p.g))}`)).join('')}
 <p class="mut" style="margin:10px 0 0;font-size:14px">Telt niet mee in je saldo of inkomsten: BUX zet het bedrag zelf bij je cash. Door afronding kan de som per ETF een cent verschillen.</p>${bt}`)}
x3W('beleggingen',()=>{const el=x2Box('beleggingen','blB');if(el)el.innerHTML=blCard()});
document.addEventListener('change',e=>{if(e.target.id==='blY'){blY=e.target.value;$('blB').innerHTML=blCard()}});
document.addEventListener('click',e=>{if(e.target.id!=='blGo')return;blFree();x3MailRun(730);const b=$('blB');if(b)b.innerHTML=blCard()});
try{if(!S.demo)blFree()}catch(e){console.warn(e)}
window.__mf&&Object.assign(window.__mf,{blIs,blParse,blSave,blCard,blFree});
