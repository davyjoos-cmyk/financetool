/* ---------- kassaticket doorsturen naar de app Voorraad ----------
   Alleen winkel, datum en artikelen gaan mee: geen rekening, saldo, betaalwijze of notitie.
   Voorraad vraagt zelf per artikel bevestiging; hier verandert er niets. */
const nvKan=()=>!!(window.Android&&typeof window.Android.naarVoorraad==='function');
function nvTicket(t){const I=(t&&t.it||[]).map(i=>({n:String(i.n||'').slice(0,80),a:Math.round((+i.a||0)*100)/100,...(+i.q>1?{q:+i.q}:{})})).filter(i=>i.n&&!/^Nog na te kijken/i.test(i.n));
 if(!I.some(i=>i.a>0)||+t.a>=0)return null;return{app:'mf-ticket',v:1,id:String(t.id),shop:String((t.x&&t.x['Winkel (bonnetje)'])||t.n||'Winkel').slice(0,60),date:t.d,items:I.slice(0,100)}}
{const _d=dtOpen;dtOpen=function(id){const r=_d.apply(this,arguments);try{const t=S.tx.find(x=>x.id===id),B=$('x32B');if(t&&B&&nvKan()&&nvTicket(t)&&!B.querySelector('#nvGo')){B.insertAdjacentHTML('beforeend','<div class="btns" style="margin-top:8px"><button type="button" class="btn ghost" id="nvGo">Naar Voorraad</button></div>');
 $('nvGo').onclick=()=>{let ok=false;try{ok=window.Android.naarVoorraad(JSON.stringify(nvTicket(t)))===true}catch(e){}if(!ok)toast('Voorraad 1.1 of nieuwer is niet gevonden op dit toestel')}}}catch(e){}return r}}
window.__mf&&Object.assign(window.__mf,{nvTicket});
