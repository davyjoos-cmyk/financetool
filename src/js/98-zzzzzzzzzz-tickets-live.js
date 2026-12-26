/* ---------- kassatickets: al lezen terwijl de volgende nog binnenkomen ---------- */
const x41Seen=new Set();let x41Busy=false,x41Final=false;const x41Tot={new:0,link:0,dup:0,fout:0,leeg:0,check:0,her:0};
const x41Key=r=>{const b=String(r&&r.b||'');return(r&&r.m?(r.m.d||'')+'|'+(r.m.t||''):'')+'|'+b.length+'|'+b.slice(0,48)+b.slice(-48)};
async function x41Run(){if(x41Busy)return;x41Busy=true;try{for(let g=0;g<400;g++){/* wacht tot een ander leeswerk klaar is */let w=0;while(x40Aan&&w++<600)await new Promise(z=>setTimeout(z,500));
  let s='';try{s=window.Android.shopTakeLive()}catch(e){}if(!s)break;let L=[];try{L=JSON.parse(s)}catch(e){}L=L.filter(r=>r&&!x41Seen.has(x41Key(r)));if(!L.length)continue;L.forEach(r=>x41Seen.add(x41Key(r)));
  const _t=toast;toast=()=>{};let u=null;try{u=await x40Verwerk({app:'mf-tickets',site:'delhaize',v:1,live:1,R:L})}catch(e){console.warn(e)}finally{toast=_t}
  if(u&&u.r)Object.keys(x41Tot).forEach(k=>x41Tot[k]+=+u.r[k]||0);x40Uit=null;try{if(view==='bonnetjes')R.bonnetjes()}catch(e){}}}
 finally{x41Busy=false}if(x41Final){x41Final=false;window.__shop()}}
window.__shopLive=()=>{x41Run()};
/* het volledige bestand na afloop: wat al gelezen is, niet nog eens tellen, en één samenvatting tonen */
{const _sh=window.__shop;window.__shop=async()=>{if(x41Busy){x41Final=true;return}return _sh()}}
{const _v=x40Verwerk;x40Verwerk=async function(o){if(!o||o.live||!x41Seen.size)return _v.apply(this,arguments);const R0=(o.R||[]).filter(r=>!(r&&r.t==='img'&&x41Seen.has(x41Key(r))));const pre={...x41Tot};
 const _t=toast;let last='';toast=m=>{last=m};let u=null;try{u=await _v.call(this,{...o,R:R0})}finally{toast=_t}
 const r=u&&u.r||{};const T={};Object.keys(pre).forEach(k=>T[k]=pre[k]+(+r[k]||0));Object.keys(x41Tot).forEach(k=>x41Tot[k]=0);x41Seen.clear();const n=T.new+T.link,e=(k,a,b)=>`${k} ${k===1?a:b}`;
 const msg=n||T.dup||T.fout||T.her?[n&&`${e(n,'ticket','tickets')} ingelezen${T.link?`, waarvan ${T.link} gekoppeld aan een betaling die er al stond`:''}.`,T.dup&&`${e(T.dup,'ticket stond','tickets stonden')} er al.`,T.her&&`Bij ${e(T.her,'ticket is','tickets zijn')} de afbeelding toegevoegd en opnieuw gelezen.`,T.fout&&`${e(T.fout,'afbeelding kon','afbeeldingen konden')} niet gelezen worden.`,o.vol&&'Er zijn nog tickets: tik nog eens op ‘Delhaize openen’ en ‘Ophalen’ voor de rest.',T.check&&`Bij ${T.check} klopt de som niet met het totaal: kijk ze na bij ‘Tickets na te kijken’ hieronder.`].filter(Boolean).join(' '):last;
 if(u){u.msg=msg;u.r=T}x40Uit=u;toast(msg);try{renderAll()}catch(e){}return u}}
Object.assign(window.__mf,{x41Run,x41Key,get x41Seen(){return x41Seen}});
let x41Done=0;{const _vo=x40Voort;x40Voort=function(){if(!x41Busy||!x40Bezig)return _vo.apply(this,arguments);const t=`Ticket ${x41Done+x40Bezig.i} lezen… intussen komen de volgende binnen.`,e=$('x40Pr');if(e)e.textContent=t;else if(view==='bonnetjes')try{R.bonnetjes()}catch(_){}}}
{const _r=x41Run;x41Run=async function(){if(!x41Busy&&!x41Seen.size)x41Done=0;return _r.apply(this,arguments)}}
{const _v=x40Verwerk;x40Verwerk=async function(o){const r=await _v.apply(this,arguments);if(o&&o.live)x41Done+=(o.R||[]).length;return r}}
