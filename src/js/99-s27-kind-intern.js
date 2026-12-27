/* ---------- verrichtingen tussen de kinderrekening en haar pockets (bv. naar de pocket 'idk') zijn interne overboekingen, geen uitgaven ---------- */
const KT_DEF=['idk'];
const ktNames=()=>(Array.isArray(S.cfg.kidTr)?S.cfg.kidTr:KT_DEF).map(x=>normN(x)).filter(Boolean);
function ktAccs(){const K=new Set(S.acc.filter(a=>a.t==='Kindrekening').map(a=>a.id));S.acc.forEach(a=>{if(a.sub&&K.has(a.sub))K.add(a.id)});return K}
function ktHit(t,N){const T=' '+normN([t.n,typeof titleOf==='function'?titleOf(t):'',t.x?.['Tegenpartij']||''].join(' '))+' ';return N.some(n=>T.includes(' '+n+' '))}
function ktFix(){const N=ktNames();if(!N.length)return[];const K=ktAccs();if(!K.size)return[];const ch=[];
 S.tx.forEach(t=>{if(t.c==='tr'||!K.has(t.ac)||!ktHit(t,N))return;ch.push([t,t.c,t.sp]);t.c='tr';delete t.sp;mark('tx-'+String(t.d).slice(0,7))});return ch}
{let last=-1,busy=false;const _ra=renderAll;renderAll=function(){if(!busy&&S.tx.length!==last){busy=true;try{last=S.tx.length;const ch=ktFix();if(ch.length)setTimeout(()=>toast(`${ch.length} verrichting${ch.length===1?'':'en'} binnen de kinderrekening als overboeking gezet`,()=>{ch.forEach(([t,c,sp])=>{t.c=c;if(sp)t.sp=sp;mark('tx-'+String(t.d).slice(0,7))});S.cfg.kidTr=[];mark('cfg');renderAll()},'Ongedaan maken'),1200)}catch(e){console.warn(e)}busy=false}return _ra.apply(this,arguments)}}
window.__mf&&Object.assign(window.__mf,{ktFix,ktAccs});
