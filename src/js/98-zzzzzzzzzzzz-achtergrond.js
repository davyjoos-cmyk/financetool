/* ---------- doorwerken op de achtergrond: toestemming vragen als Android de batterij van de app beperkt ---------- */
const x43Nodig=()=>{try{return!!(window.Android&&window.Android.battOk&&!window.Android.battOk())}catch(e){return false}};
const x43Card=()=>x43Nodig()?x2Card('🔋 Doorwerken op de achtergrond',`<p style="margin:0 0 10px">Android beperkt deze app nu op de achtergrond. Sta het toe, dan loopt het ophalen en lezen van tickets en documenten door terwijl je iets anders doet.</p><div class="btns"><button type="button" class="btn" data-x43>Toestaan</button></div>`):'';
['bonnetjes','archief'].forEach(v=>x3W(v,()=>{const el=x2Box(v,'x43'+v,v==='bonnetjes'?'#bEmpty':'#x38A');if(el)el.innerHTML=x43Card()}));
document.addEventListener('click',e=>{if(e.target.closest('[data-x43]'))window.Android.battAsk()});
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&(view==='bonnetjes'||view==='archief')&&document.querySelector('[data-x43]')&&!x43Nodig())try{R[view]()}catch(e){}});
