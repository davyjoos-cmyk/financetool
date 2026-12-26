/* ---------- gsm en tablet automatisch gelijk houden: zonder vraag laden als hier niets veranderde, samenvoegen bij een conflict ---------- */
let y45Loading=false;
{const _mk=mark;mark=function(...k){const r=_mk.apply(this,k);try{if(S.cfg&&S.cfg.sync&&!y45Loading&&!(k.length===1&&k[0]==='cfg'))S.cfg.lDirty=Date.now()}catch(e){}return r}}
/* sneller wegschrijven (15 s in plaats van 45 s) */
{const _w=x9SyncWrite;x9SyncWrite=function(){if(!(S.cfg.sync&&window.MF_APK&&window.Android&&window.Android.bakHas&&window.Android.bakHas()))return;clearTimeout(x9SyncT);x9SyncT=setTimeout(()=>{try{S.cfg.wAt=Date.now();S.cfg.wDev=x9Dev();S.cfg.sBase=S.cfg.wAt;delete S.cfg.lDirty;window.Android.bakWrite(backup())}catch(e){}},15000)}}
const X45ARR=['tx','acc','pl','sub','goal','pay','imp','cats','docs','lb','rules'];
function y45Merge(o){const out={};X45ARR.forEach(k=>{const R=Array.isArray(o[k])?o[k]:null,L=Array.isArray(S[k])?S[k]:null;if(!R&&!L)return;if(!R||!L){out[k]=R||L;return}
  const ids=new Set(R.map(x=>x&&x.id).filter(Boolean));out[k]=R.concat(L.filter(x=>x&&x.id&&!ids.has(x.id)))});return out}
function y45Load(o,how){const cur=JSON.stringify(S);const keep={sync:S.cfg.sync};y45Loading=true;try{const mg=how==='merge'?y45Merge(o):null;Object.keys(S).forEach(k=>{if(!(k in o))delete S[k]});delete o.app;delete o.v;Object.assign(S,o);if(mg)Object.assign(S,mg);S.demo=false;Object.assign(S.cfg,keep);S.cfg.sBase=+(o.cfg&&o.cfg.wAt)||Date.now();
  if(how!=='merge')delete S.cfg.lDirty;mark('cfg','acc','pl','sub','goal','pay','imp','cats','docs',...txMonths().map(m=>'tx-'+m))}finally{y45Loading=false}if(how==='merge'){S.cfg.lDirty=Date.now();x9SyncWrite()}renderAll();return cur}
x9SyncGot=function(txt){let o;try{o=JSON.parse(txt)}catch(e){return}if(!o||o.app!=='mijn-financien'||!Array.isArray(o.tx))return;const rAt=+(o.cfg&&o.cfg.wAt)||0,base=+S.cfg.sBase||+S.cfg.wAt||0;
 if(!rAt||rAt<=base+2000||(o.cfg.wDev===x9Dev()&&base))return;const dirty=+S.cfg.lDirty||0;const dt=new Date(rAt).toLocaleString('nl-BE',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
 const undo=cur=>()=>{const c=JSON.parse(cur);y45Loading=true;Object.keys(S).forEach(k=>delete S[k]);Object.assign(S,c);mark('cfg','acc','pl','sub','goal','pay','imp','cats','docs',...txMonths().map(m=>'tx-'+m));y45Loading=false;renderAll()};
 if(!dirty||dirty<base){const cur=y45Load(o,'replace');toast(`Bijgewerkt met je andere toestel (${dt})`,undo(cur));return}
 /* hier én op het andere toestel gewijzigd: samenvoegen, niets gaat verloren; daarna kiezen kan nog */
 const cur=y45Load(o,'merge');try{x2Notify('sync'+rAt,'Gsm en tablet samengevoegd',`Op beide toestellen werd iets gewijzigd. Alles is samengevoegd; dubbel nakijken kan bij Opschonen.`)}catch(e){}
 toast(`Beide toestellen wijzigden iets: samengevoegd (${dt})`,undo(cur),'Ongedaan maken')};
/* af en toe kijken of het andere toestel iets bewaarde, zolang de app open staat */
if(window.MF_APK)setInterval(()=>{if(!document.hidden&&S.cfg&&S.cfg.sync)try{x9SyncRead()}catch(e){}},5*60*1000);
Object.assign(window.__mf,{y45Merge,x9SyncGot:t=>x9SyncGot(t)});
