/* ---------- overboekingen: geld komt niet aan voor het vertrokken is ----------
   Een storting op dezelfde dag of later is normaal. Een storting 'voor' de afname kan alleen omdat een bank soms pas de volgende werkdag boekt. */
const tdN=d=>Math.round(Date.parse(String(d).slice(0,10)+'T00:00:00Z')/864e5);
/* staat de echte uitvoeringsdatum in de tekst van de bank, dan telt die (hoogstens een week voor de boeking) */
function tdReal(t){const b=t.x?.['Datum betaling'];if(b&&/^\d{4}-\d{2}-\d{2}$/.test(b)){const k=tdN(t.d)-tdN(b);if(k>0&&k<=7)return b}return t.d}
const tdHol={};
function tdWork(n){return tdHol[n]??(tdHol[n]=!x22BankClosed(new Date(n*864e5).toISOString().slice(0,10)))}
/* geeft {dd: hoe goed de datums passen (laag is beter), late: de bank boekte later}, of null als het niet kan */
function trDay(t,u){const a=tdN(tdReal(t)),b=tdN(tdReal(u));if(b>=a)return{dd:b-a,late:false};if(a-b>5)return null;let w=0;for(let n=b+1;n<=a;n++)if(tdWork(n))w++;return w<=1?{dd:1.5,late:true}:null}
{const _tc=trCands;trCands=function(){const out=_tc.apply(this,arguments);try{return out.map(c=>{const r=trDay(c.t,c.u);if(!r)return null;return{...c,dd:r.dd,late:r.late,sc:c.sc+(r.dd===0&&c.t.d!==c.u.d&&!c.fz?1:0)}}).filter(Boolean)}catch(e){console.warn(e);return out}}}
{const _r=rTrSug;rTrSug=function(){const r=_r.apply(this,arguments);try{const rows=$('trSugL')?[...$('trSugL').querySelectorAll('.it')]:[];trSug.slice(0,30).forEach((c,i)=>{const el=rows[i],bt=el&&el.querySelector('.bt');if(c.late&&bt)bt.insertAdjacentHTML('beforebegin',`<small class="hint" style="display:block">${esc(accName(c.t.ac))} boekte dit waarschijnlijk een werkdag later. Daarom lijkt het geld eerder aan te komen.</small>`)})}catch(e){}return r}}
window.__mf&&Object.assign(window.__mf,{trDay,trCands:()=>trCands(),rTrSug:()=>rTrSug()});
