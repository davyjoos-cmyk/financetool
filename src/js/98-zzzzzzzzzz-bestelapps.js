/* ---------- schermafdrukken van bestelapps (Takeaway / Just Eat, Uber Eats, Deliveroo): rechtstreeks delen ---------- */
/* donkere schermafdrukken omkeren zodat het lezen op het toestel lukt */
{const _p=ocrPrep;ocrPrep=async function(file){const c=await _p.apply(this,arguments);try{const x=c.getContext('2d');const w=c.width,h=c.height;const d=x.getImageData(0,0,w,h).data;let s=0,n=0;for(let i=0;i<d.length;i+=4*97){s+=d[i];n++}if(n&&s/n<110){x.globalCompositeOperation='difference';x.fillStyle='#fff';x.fillRect(0,0,w,h);x.globalCompositeOperation='source-over'}}catch(e){}return c}}
const Y46MON={januari:1,februari:2,maart:3,april:4,mei:5,juni:6,juli:7,augustus:8,september:9,oktober:10,november:11,december:12};
function y46Is(T){return/(je bon|bestelnr\.?|bestelnummer|order(nummer)?\s*#)/i.test(T)&&/(totaal betaald|totaal|total)/i.test(T)&&/(bezorgkosten|servicekosten|levering|takeaway|just eat|uber eats|deliveroo|besteld op)/i.test(T)}
function y46Parse(T){const ls=String(T).split('\n').map(l=>l.replace(/\s+/g,' ').trim()).filter(Boolean);const AM=/(-?)\s*€\s*(-?\d{1,4}[.,]\d{2})\s*$/;const val=m=>(m[1]==='-'||/^-/.test(m[2])?-1:1)*Math.abs(+m[2].replace(',','.'));
 let shop='',i0=ls.findIndex(l=>/^je bon$|^bon$|^receipt$/i.test(l));if(i0>=0&&ls[i0+1]&&!AM.test(ls[i0+1]))shop=ls[i0+1];if(!shop){const b=ls.findIndex(l=>/bestelnr|bestelnummer/i.test(l));if(b>0)shop=ls[b-1]}shop=shop.replace(/[^\p{L}\p{N} '&.-]/gu,'').trim();
 const app=/uber eats/i.test(T)?'Uber Eats':/deliveroo/i.test(T)?'Deliveroo':'Takeaway';
 const items=[];let tot=0;const extra=/^(korting|subtotaal|servicekosten|bezorgkosten|leveringskosten|fooi|tip|totaal|kleine bestelling|verpakking|statiegeld)/i;
 for(let k=0;k<ls.length;k++){const l=ls[k],m=l.match(AM);if(!m)continue;const label=l.replace(AM,'').trim();const v=val(m);
  if(/^totaal( betaald)?$|^total$/i.test(label)){tot=Math.abs(v);continue}if(/^subtotaal/i.test(label))continue;
  if(extra.test(label)){items.push({naam:label,bedrag:v});continue}
  const q=label.match(/^(\d+)\s*[x×]?\s+(.+)$/);let naam=q?q[2]:label;const aantal=q?+q[1]:1;
  /* de regel(s) eronder zonder bedrag zijn keuzes (saus, formaat) */
  const opt=[];for(let n=k+1;n<ls.length&&n<=k+3;n++){if(AM.test(ls[n])||/^(\d+)\s+\S/.test(ls[n])||extra.test(ls[n])||/besteld op/i.test(ls[n]))break;opt.push(ls[n])}if(opt.length)naam+=' ('+opt.join(', ')+')';
  items.push({naam:(aantal>1?aantal+'× ':'')+naam,bedrag:v,...(aantal>1?{aantal}:{})})}
 const dm=T.match(/besteld op\s+(\d{1,2})\s+([a-z]+)\s+(\d{4})/i);const mo=dm&&Y46MON[dm[2].toLowerCase()];const datum=mo?`${dm[3]}-${String(mo).padStart(2,'0')}-${String(dm[1]).padStart(2,'0')}`:'';
 const nr=(T.match(/bestel(?:nr\.?|nummer)\s*:?\s*([A-Z0-9-]{4,})/i)||[])[1]||'';
 if(!tot)tot=Math.round(items.reduce((s,i)=>s+i.bedrag,0)*100)/100;const som=Math.round(items.reduce((s,i)=>s+i.bedrag,0)*100)/100;
 const cat=S.cats.find(c=>/afhaal|take ?away|levering|fastfood|restaurant|uit eten/i.test(c.n));
 return{winkel:shop?`${shop} (${app})`:app,datum,totaal:tot,artikelen:items,bestelnr:nr,categorie:cat?cat.id:'',_ok:Math.abs(som-tot)<0.02,betaling:''}}
{const _pr=parseReceiptText;parseReceiptText=function(T){try{if(y46Is(T)){const j=y46Parse(T);if(j.totaal&&j.artikelen.length)return j}}catch(e){console.warn(e)}return _pr.apply(this,arguments)}}
Object.assign(window.__mf,{y46Is,y46Parse});
/* kosten, kortingen en leeggoed zijn geen artikelen: niet in boodschappenlijst, prijzen, inflatie of artikeloverzichten */
const Y47NON=/^(\d+\s*[x×]\s*)?(verzend|vinted|kopersbescherming|service|bezorg|levering|leverings|transactie|betaal|admin|dossier|reservatie|kleine bestelling|verpakking|fooi|tip\b|korting|actie|bonus|voordeel|promo|coupon|waardebon|cadeaubon|statiegeld|leeggoed|vrijgave|retour|nog na te kijken|niet goed gelezen|subtotaal|totaal|btw|tegoed|afronding|zegel|spaarpunt)/i;
const y47Non=n=>Y47NON.test(String(n||'').replace(/^[\s\-–•*]+/,'').trim());
{const _r=rBonX;rBonX=function(){const _b=bonItems;bonItems=function(){const r=_b.apply(this,arguments);return Array.isArray(r)?r.filter(i=>!y47Non(i.n)):r};try{return _r.apply(this,arguments)}finally{bonItems=_b}}}
window.__mf.y47Non=y47Non;
