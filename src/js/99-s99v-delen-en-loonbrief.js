/* ---------- bestand delen: het scherm mag nooit blijven hangen; gewerkte dagen op de loonbrief ---------- */
{const _op=onPdf;onPdf=async function(){try{return await _op.apply(this,arguments)}catch(e){console.warn(e);$('impMsg').textContent='Dit bestand kon niet verwerkt worden: '+String(e&&e.message||e).slice(0,140)}}}
let shT0=0,shTxt='',shN=0;
/* elke seconde kijken zolang een gedeeld bestand gelezen wordt: is er niets meer bezig en ook niets te importeren, dan komt de gewone app terug, met de melding erbij */
function shTick(){const B=document.body.classList;if(!B.contains('shareMode')||locked){shT0=0;shN=0;return}const t=$('impMsg').textContent.trim();if(t!==shTxt||!shT0){shTxt=t;shT0=Date.now();shN=0}
 if(csv||impRows.length||$('rvAcc')||$('mfBox')||$('x32W')){shT0=Date.now();return}
 const busy=!!document.querySelector('#impMsg .impload')||/…$|lezen…|leest het|pagina \d+ van|Bestand \d+ van/i.test(t);
 if(!busy&&++shN>=3){impEnd();shT0=0;if(t){$('impBox').open=true;toast(t.slice(0,160))}return}
 if(busy&&Date.now()-shT0>45000){impEnd();shT0=0;$('impBox').open=true;toast('Het lezen duurt langer dan normaal. Je kunt gewoon verder; lukt het niet, deel het bestand dan opnieuw.')}}
setInterval(shTick,1000);
/* loonbrieven die al ingelezen zijn: zelfde naam voor de gewerkte uren, en die uren niet als fietsvergoeding tellen */
function lbFix(){let n=0;(S.lb||[]).forEach(l=>{const had=(l.L||[]).filter(x=>!x.oo&&lbWerk(x).oo);if(!had.length)return;n++;
  /* stond het loonbedrag als fietsvergoeding, dan de echte regel nemen */if(l.fiets&&had.some(x=>Math.abs((+x.a||0)-(+l.fiets.a||0))<.005)){const f=(l.L||[]).find(x=>/fiets/i.test(x.o)&&+x.a);l.fiets=f?{km:+f.d||0,pk:+f.e||0,a:+f.a}:{km:0,pk:0,a:0}}});if(n)mark('lb');return n}
try{if(!S.demo)lbFix()}catch(e){console.warn(e)}
{const _r=R.loon;R.loon=function(){try{if(!S.demo)lbFix()}catch(e){}return _r.apply(this,arguments)}}
window.__mf&&Object.assign(window.__mf,{shTick,lbFix,lbWerk,lbNorm,x9TravelCard,x9BikeCard,x5BikeM});
