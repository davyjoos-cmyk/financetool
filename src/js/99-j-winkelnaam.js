/* ---------- winkel op het ticket: de uitgever, niet de winkels uit een prijsvergelijking (zoals bij Colruyt) ---------- */
const WN_CMP=/prijsvergelijking[\s\S]{0,1500}?(statistische afwijking[^\n]*|meer info[^\n]*)(\n|$)/gi;
const wnClean=T=>String(T||'').replace(WN_CMP,'\n');
{const _fx=x17Fix;x17Fix=function(j,T){const C=wnClean(T);const low=C.toLowerCase();let best=null;X17SHOP.forEach((e,i)=>{const p=low.indexOf(e[0]);if(p>=0&&(!best||p<best.p))best={p,i}});
 if(j&&j.winkel&&best&&!String(j.winkel).toLowerCase().includes(X17SHOP[best.i][1].toLowerCase())&&wnClean(T)!==String(T||'')&&/albert heijn|delhaize|lidl|aldi/i.test(j.winkel)&&!low.includes(String(j.winkel).toLowerCase()))j.winkel='';
 if(!best||best.i===0)return _fx.call(this,j,C);const keep=X17SHOP.slice();const e=X17SHOP.splice(best.i,1)[0];X17SHOP.unshift(e);try{return _fx.call(this,j,C)}finally{X17SHOP.length=0;keep.forEach(x=>X17SHOP.push(x))}}}
{const _rp=rcPrompt;rcPrompt=function(){return _rp.apply(this,arguments)+'\nDe winkel is de uitgever van het ticket (logo, adres, btw-nummer bovenaan), niet een winkel die genoemd wordt in een prijsvergelijking op het ticket.'}}
/* eenmalig: tickets met Colruyt-huismerken die als Albert Heijn binnenkwamen */
function wnMig(){if(S.cfg.wnMig)return 0;S.cfg.wnMig=1;let n=0;S.tx.forEach(t=>{const w=t.x&&t.x['Winkel (bonnetje)'];if(!/albert heijn/i.test(w||'')||!t.it)return;if(t.it.filter(i=>/^(boni|everyday)\b/i.test(String(i.n||''))).length<2)return;t.x['Winkel (bonnetje)']=String(w).replace(/albert heijn/i,'Colruyt');if(/albert heijn/i.test(t.n||''))t.n=String(t.n).replace(/albert heijn/i,'Colruyt');n++;mark('tx-'+t.d.slice(0,7))});mark('cfg');return n}
{const _ra=renderAll;renderAll=function(){try{const n=wnMig();if(n)setTimeout(()=>toast(`${n} Colruyt-ticket${n>1?'s':''} stond${n>1?'en':''} als Albert Heijn: aangepast`),1500)}catch(e){}return _ra.apply(this,arguments)}}
window.__mf&&Object.assign(window.__mf,{wnFix:(j,T)=>x17Fix(j,T),wnClean,wnMig});
