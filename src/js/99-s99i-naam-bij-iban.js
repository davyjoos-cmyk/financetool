/* ---------- een rekeningnummer of bankcode is geen naam: de naam opzoeken die bij dat rekeningnummer hoort ---------- */
const NB_BIC='GEBABEBB|KREDBEBB|BBRUBEBB|GKCCBEBB|KEYTBEBB|ARSPBE22|AXABBE22|NICABEBB|CTBKBEBX|TRIOBEBB|HBKABE22|REVOLT21|REVOBEB2|BPOTBEB1|VDSPBE91|CREGBEBB|CPHBBE75|EURBBE99|MEDBBEB1|FVLBBE22|TRWIBEB1|PCHQBEBB|BKCPBEB1|JVBABE22|NTSBDEB1|INGBNL2A|ABNANL2A|ABNCNL2A|RABONL2U|BUNQNL2A';
const NB_BRE=new RegExp('\\b(?:'+NB_BIC+')(?:[A-Z0-9]{3})?\\b','gi'),NB_IB=/\b[A-Z]{2}\d{2}(?:\s?[A-Z0-9]{4}){2,7}(?:\s?[A-Z0-9]{1,3})?\b/gi;
function nmBad(s){s=String(s||'').trim();if(!s)return true;if(!/[A-Z]{2}\d{2}/i.test(s)&&!s.replace(NB_BRE,'').trim().length)return true;NB_BRE.lastIndex=0;const ib=s.match(/\b[A-Z]{2}\d{2}(?:\s?\d{4}){3}\b/i);if(!ib&&!NB_BRE.test(s)){NB_BRE.lastIndex=0;return false}NB_BRE.lastIndex=0;const r=s.replace(/\b[A-Z]{2}\d{2}(?:\s?\d{4}){3}\b/gi,' ').replace(NB_IB,' ').replace(NB_BRE,' ').replace(/\b(?:eur|bic|iban|naar|van|aan|uw|doorlopende|betalingsopdracht|opdracht|overschrijving|in|euro)\b/gi,' ').replace(/[^a-zà-ÿ]/gi,'');return r.length<3}
const nbIb=t=>{const v=ibanN(t.x?.['IBAN tegenpartij']||t.cp||'');if(ibanOk(v))return v;const m=ibansIn(String(t.on||t.n||''))[0];return m&&ibanOk(m)?ibanN(m):''};
/* eerst wat je zelf bij Begunstigden bewaarde, dan je eigen rekeningen, dan de naam uit een andere betaling naar hetzelfde nummer */
let nbK='',nbM=new Map();
function nbName(ib){if(!ib)return'';const k=txVer+'|'+S.tx.length+'|'+S.pay.length+'|'+S.acc.length;if(k!==nbK){nbK=k;nbM=new Map();const C=new Map();S.tx.forEach(t=>{const n=t.nmTouched&&t.n||t.x?.['Tegenpartij'];if(!n||!okName(n)||nmBad(n)||XGEN.test(n))return;const i=nbIb(t);if(!i)return;const o=C.get(i)||C.set(i,{}).get(i),q=nice(n);o[q]=(o[q]||0)+(t.nmTouched?50:1)});C.forEach((o,i)=>nbM.set(i,Object.entries(o).sort((a,b)=>b[1]-a[1])[0][0]))}
 const p=S.pay.find(p=>p.nr&&ibanN(p.nr)===ib&&p.n&&!nmBad(p.n));if(p)return p.n;const a=S.acc.find(a=>y42Nrs(a).includes(ib));if(a&&a.n)return a.n;return nbM.get(ib)||''}
{const _t=titleOf;titleOf=function(t){const r=_t(t);if(t.nmTouched||!nmBad(r))return r;const ib=nbIb(t),n=nbName(ib);if(n)return n;const m=t.x?.['Mededeling'];if(m&&okName(m)&&!nmBad(m)&&!/bankreferentie/i.test(m))return nice(m).slice(0,90);return ib?'Onbekend · …'+ib.slice(-4):r}}
/* sleutel om vaste betalingen te groeperen */
const nbKey=t=>{const n=titleOf(t);return/^Onbekend · /.test(n)?'iban '+nbIb(t).toLowerCase():normKey(n)};
const nbOwn=t=>{const i=nbIb(t);return!!i&&S.acc.some(a=>y42Nrs(a).includes(i))};
window.__mf&&Object.assign(window.__mf,{nmBad,nbName,titleOf:t=>titleOf(t)});
