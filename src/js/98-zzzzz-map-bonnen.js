/* ---------- gevolgde map: uittreksels én kassabonnen, met strenge controle op dubbels ---------- */
const x26Hash=async f=>{try{return x14Hex(await crypto.subtle.digest('SHA-256',await f.arrayBuffer()))}catch(e){return''}};
let x26Last=null;
const x26IsImg=f=>/^image\//.test(f.type||'')||/\.(jpe?g|png|webp)$/i.test(f.name||'');
async function x26Bon(f){let lines=null;if(x26IsImg(f))return{img:1};if(!(/\.pdf$/i.test(f.name||'')||f.type==='application/pdf'))return null;
 try{lines=await pdfLines(await f.arrayBuffer())}catch(e){return null}const T=x17Txt(lines);if(!x17IsBon(T)||isPayslip(lines))return null;return{T}}
{const _om=onMulti;onMulti=async function(files){files=[...files||[]];x26Last={n:0,dup:0,link:0,skip:0};
 /* altijd de vingerafdruk van de inhoud zelf nemen, ook voor bestanden uit de map */
 files.forEach(f=>{x14H[f.name]=x26Hash(f)});
 const rest=[];S.cfg.bonH=S.cfg.bonH||[];const H=new Set(S.cfg.bonH);let ch=false;
 for(const f of files){let b=null;try{b=await x26Bon(f)}catch(e){}if(!b){rest.push(f);continue}
  const h=await x26Hash(f);if(h&&H.has(h)){x26Last.dup++;continue}
  let j=null;try{if(b.img){if(typeof ocrReceipt!=='function'){x26Last.skip++;continue}$('impMsg').textContent=`Kassabon ${f.name} lezen op je toestel…`;j=await ocrReceipt(f)}else{j=x17Fix(parseReceiptText(b.T),b.T)}}catch(e){j=null}
  if(!j||!(+num(String(j.totaal||''))>0)){x26Last.skip++;continue}
  const res=rcSave(j);if(res==='dup')x26Last.dup++;else if(res==='new'||res==='link'){x26Last.n++;if(res==='link')x26Last.link++}else x26Last.skip++;
  if(h&&res!=='skip'){H.add(h);S.cfg.bonH.push(h);ch=true}}
 if(ch){if(S.cfg.bonH.length>3000)S.cfg.bonH=S.cfg.bonH.slice(-3000);mark('cfg')}
 if(x26Last.n||x26Last.dup){const L=x26Last;try{$('impMsg').textContent=`${L.n?`🧾 ${L.n} kassabon${L.n===1?'':'nen'} verwerkt`:''}${L.n&&L.dup?', ':''}${L.dup?`${L.dup} kassabon${L.dup===1?' stond':'nen stonden'} er al (niet opnieuw toegevoegd)`:''}.`}catch(e){}if(!rest.length)try{renderAll()}catch(e){}}
 if(!rest.length){mfRes=[];return}
 return _om.call(this,rest)}}
/* ook een enkele kassabon twee keer delen: vingerafdruk onthouden */
{const _op=onPdf;onPdf=async function(file){let b=null,h='';try{b=await x26Bon(file);if(b)h=await x26Hash(file)}catch(e){}
 if(b&&h&&(S.cfg.bonH||[]).includes(h)){const m='Deze kassabon is al ingelezen, er komt niets bij.';try{$('impMsg').textContent=m}catch(e){}toast(m);return}
 const r=await _op.apply(this,arguments);if(b&&h){S.cfg.bonH=S.cfg.bonH||[];if(!S.cfg.bonH.includes(h)){S.cfg.bonH.push(h);mark('cfg')}}return r}}
Object.assign(window.__mf,{x26Bon,x26Hash});Object.defineProperty(window.__mf,'x26Last',{get:()=>x26Last,configurable:true});
