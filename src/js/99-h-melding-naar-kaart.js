/* ---------- melding aantikken: meteen naar het juiste scherm en kaartje, zonder langs andere schermen te springen ---------- */
function mkFind(v,kw){const sec=$('v-'+v);if(!sec)return null;const k=String(kw||'').toLowerCase();if(!k)return null;return[...sec.querySelectorAll('.card')].find(c=>(c.querySelector('h3,h2')?.textContent||'').toLowerCase().includes(k))||null}
x10Go=function(vw,kw){const ib=$('x6Inbox');if(ib)ib.hidden=true;const all=['overzicht','planner','abonnementen','budget','inzichten','vermogen','beleggingen','loon','belasting','bonnetjes','opschonen','instellingen','archief','analyse','verrichtingen','cashflow','doelen','schulden','gedeeld'];
 const views=vw&&$('v-'+vw)?[vw,...all.filter(v=>v!==vw)]:all;let target=vw&&$('v-'+vw)?vw:'overzicht';
 /* eerst stil zoeken: het scherm wordt op de achtergrond opgebouwd, zonder ernaartoe te gaan */
 if(kw){for(const v of views){if(v!==view&&R[v]){try{R[v]()}catch(e){}}if(mkFind(v,kw)){target=v;break}}}
 const go=()=>{const c=mkFind(target,kw);if(!c)return;c.classList.remove('nvgX');const h=(document.querySelector('header.wrap')||{}).offsetHeight||0;scrollTo(0,Math.max(0,c.getBoundingClientRect().top+scrollY-h-10));c.classList.remove('nvgHl');void c.offsetWidth;c.classList.add('nvgHl')};
 try{nvgPos[target]=0}catch(e){}if(view===target){go();return}location.hash=target;setTimeout(go,500)};
window.__mf&&Object.assign(window.__mf,{mkGo:(...a)=>x10Go(...a)});
