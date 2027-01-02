/* ---------- bonnetje lezen op het toestel (zonder Gemini) ---------- */
const OCR_CDN={js:'https://cdn.jsdelivr.net/npm/tesseract.js@6.0.1/dist/tesseract.min.js',worker:'https://cdn.jsdelivr.net/npm/tesseract.js@6.0.1/dist/worker.min.js',core:'https://cdn.jsdelivr.net/npm/tesseract.js-core@6.1.2',lang:'https://cdn.jsdelivr.net/npm/@tesseract.js-data/nld@1.0.0/4.0.0_best_int'};
const OCR_OPTS=location.host==='appassets.androidplatform.net'?[{js:'/ocr/tesseract.min.js',worker:location.origin+'/ocr/worker.min.js',core:location.origin+'/ocr/core',lang:location.origin+'/ocr/lang'},OCR_CDN]:[OCR_CDN];
let ocrW=null;
const ocrScript=src=>new Promise((res,rej)=>{if(window.Tesseract)return res();const s=document.createElement('script');s.src=src;s.onload=res;s.onerror=()=>{s.remove();rej(new Error('ocr-load'))};document.head.appendChild(s)});
async function ocrWorker(){if(ocrW)return ocrW;let last;for(const o of OCR_OPTS){try{await ocrScript(o.js);ocrW=await Promise.race([window.Tesseract.createWorker('nld',1,{workerPath:o.worker,corePath:o.core,langPath:o.lang,gzip:true}),new Promise((_,rej)=>setTimeout(()=>rej(new Error('ocr-timeout')),45000))]);return ocrW}catch(e){last=e;console.warn('ocr',o.worker,e)}}throw last||new Error('ocr')}
async function ocrPrep(file){const img=await createImageBitmap(file);const w=img.width,sc=w<1400?Math.min(3,1400/w):Math.min(1,2200/w);const c=document.createElement('canvas');c.width=Math.round(w*sc);c.height=Math.round(img.height*sc);const x=c.getContext('2d');x.imageSmoothingQuality='high';x.filter='grayscale(1) contrast(1.15)';x.drawImage(img,0,0,c.width,c.height);return c}
async function ocrText(file){const w=await ocrWorker();const c=await ocrPrep(file);const r=await Promise.race([w.recognize(c),new Promise((_,rej)=>setTimeout(()=>rej(new Error('ocr-timeout')),90000))]);return r.data.text||''}
const lev1=(a,b)=>{if(Math.abs(a.length-b.length)>1)return 9;let i=0,j=0,e=0;while(i<a.length&&j<b.length){if(a[i]===b[j]){i++;j++;continue}if(++e>1)return e;if(a.length>b.length)i++;else if(b.length>a.length)j++;else{i++;j++}}return e+(a.length-i)+(b.length-j)};
function fixCityWords(s){return String(s).split(/\s+/).map(w=>{const lw=w.toLowerCase();if(lw.length<4||XCITY.includes(lw))return w;const c=XCITY.find(x=>!x.includes(' ')&&x.length>=4&&lev1(lw,x)===1);return c?nice(c):w}).join(' ')}
const RC_BRAND=[[/colruyt/i,'Colruyt'],[/\bokay\b/i,'Okay'],[/bio-?planet/i,'Bio-Planet'],[/delhaize/i,'Delhaize'],[/\baldi\b/i,'Aldi'],[/\blidl\b/i,'Lidl'],[/carrefour/i,'Carrefour'],[/albert heijn/i,'Albert Heijn'],[/intermarch/i,'Intermarché'],[/\bspar\b/i,'Spar'],[/jumbo/i,'Jumbo'],[/kruidvat/i,'Kruidvat'],[/\baction\b/i,'Action'],[/\bhema\b/i,'Hema'],[/brico/i,'Brico'],[/gamma\b/i,'Gamma'],[/makro/i,'Makro'],[/zeeman/i,'Zeeman'],[/trafic/i,'Trafic'],[/\bmatch\b/i,'Match'],[/den ?haan/i,'Den Haan'],[/\bdi\b.*drogist|\bdi\b/i,'DI']];
const RC_SKIP=/totaal|subtotaal|sub-totaal|\bbtw\b|\btva\b|bancontact|maestro|\bvisa\b|mastercard|payconiq|\bterug\b|wisselgeld|contant|cash|\bkaart\b|saldo|punten|klantkaart|aantal artikelen|te betalen|betaald|eur\s*$|wereldline|worldline|terminal|merchant|transactie|autorisatie|periode/i;
function parseReceiptText(text){const L=String(text||'').split(/\n/).map(l=>l.replace(/[|‘’`]/g,' ').replace(/\s+/g,' ').trim()).filter(Boolean);if(L.length<3)return null;
 const AM=/(-?\d{1,4}[,.]\d{2})\s*(?:€|eur|[A-D]|\*)?$/i,A=s=>{const m=s.match(AM);return m?+m[1].replace(',','.'):null};
 let ti=L.findIndex(l=>/^(totaal|te betalen|totaal te betalen|total|totale|a payer)\b/i.test(l)&&A(l)!=null);if(ti<0)ti=L.findIndex(l=>/totaal|total|te betalen/i.test(l)&&A(l)!=null);const tot=ti>=0?A(L[ti]):null;if(tot==null||tot<=0)return null;
 let d='';for(const l of L){const m=l.match(/\b(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{2,4})\b/);if(m){let y=+m[3];if(y<100)y+=2000;if(+m[2]>=1&&+m[2]<=12&&+m[1]>=1&&+m[1]<=31&&y>=2015&&y<=2100){d=`${y}-${p2(+m[2])}-${p2(+m[1])}`;break}}}
 const head=L.slice(0,Math.max(ti,1)).join(' ');const br=RC_BRAND.find(([r])=>r.test(L.join(' ').slice(0,3000)));let shop=L.find(l=>/[a-z]{3}/i.test(l)&&!/^\d/.test(l)&&!/^(tel|btw|ondernemings)/i.test(l))||'Bonnetje';shop=fixCityWords(shop.replace(/[^\p{L}\d &'.-]/gu,'').trim()).toLowerCase().replace(/(^|[\s-])\p{L}/gu,m=>m.toUpperCase());if(br&&!shop.toLowerCase().includes(br[1].toLowerCase()))shop=br[1]+' '+shop;
 const items=[],maybe=[];for(let i=0;i<ti;i++){const l=L[i];if(RC_SKIP.test(l)||/^(tel|btw|ondernemings|bediend|kassa|ticket|datum)/i.test(l))continue;const q=l.match(/^(\d+)\s*[xX*]\s*(\d+[,.]\d{2})\s+(-?\d+[,.]\d{2})\s*[A-D]?$/);
  if(q&&i>0&&/[a-z]{3}/i.test(L[i-1])&&A(L[i-1])==null&&!RC_SKIP.test(L[i-1])){items.push({n:L[i-1].slice(0,60),a:+q[3].replace(',','.'),q:+q[1]});continue}
  if(q&&items.length){const it=items[items.length-1];it.q=+q[1];it.a=+q[3].replace(',','.');continue}
  const a=A(l);if(a!=null){const n=l.replace(AM,'').replace(/\s+\d+[,.]\d{2}\s*$/,'').trim();if(/[a-z]{3}/i.test(n)&&!/^\d{6,}$/.test(n)){items.push({n:n.slice(0,60),a:/korting|promo|reductie|actie/i.test(n)&&a>0?-a:a})}continue}
  const m2=l.match(/^(.*[a-z]{3}.*?)\s+(\d{3,5})$/i);if(m2&&!/\d{6,}/.test(l))maybe.push({n:m2[1].slice(0,60),a:+m2[2]/100})}
 let s=sum(items,i=>i.a);if(Math.abs(s-tot)>0.01&&maybe.length&&Math.abs(s+sum(maybe,x=>x.a)-tot)<0.011){items.push(...maybe);s=tot}
 return{winkel:shop.slice(0,60),datum:d,totaal:tot,artikelen:items.map(i=>({naam:i.n,bedrag:Math.round(i.a*100)/100,...(i.q>1?{aantal:i.q}:{})})),_ok:Math.abs(s-tot)<=0.011,_som:Math.round(s*100)/100}}
/* tweede lezing: bedragen apart lezen en laten kloppen met het totaal */
let ocrD=null;
async function ocrDigits(){if(ocrD)return ocrD;await ocrWorker();const o=OCR_OPTS.find(x=>x.worker)||OCR_CDN;let last;for(const op of OCR_OPTS){try{ocrD=await window.Tesseract.createWorker('nld',1,{workerPath:op.worker,corePath:op.core,langPath:op.lang,gzip:true});await ocrD.setParameters({tessedit_char_whitelist:'0123456789,-',tessedit_pageseg_mode:'7'});return ocrD}catch(e){last=e}}throw last}
async function ocrPass(w,canvas){const {data}=await w.recognize(canvas,{},{blocks:true,text:true});const L=[];(data.blocks||[]).forEach(b=>(b.paragraphs||[]).forEach(p=>(p.lines||[]).forEach(l=>L.push({t:String(l.text||'').replace(/[|‘’`]/g,' ').replace(/\s+/g,' ').trim(),words:(l.words||[]).map(x=>({t:x.text,b:x.bbox}))}))));return{text:data.text||'',lines:L.filter(l=>l.t)}}
const RC_AM=/(-?\d{1,4}[,.]\d{2})\s*(?:€|eur|[A-D]|\*)?$/i;
function rcItemLines(lines,tot){const out=[];const A=s=>{const m=s.match(RC_AM);return m?+m[1].replace(',','.'):null};let ti=lines.findIndex(l=>/^(totaal|te betalen|totaal te betalen|total)\b/i.test(l.t)&&A(l.t)!=null);if(ti<0)ti=lines.length;
 for(let i=0;i<ti;i++){const l=lines[i].t;if(RC_SKIP.test(l)||/^(tel|btw|ondernemings|bediend|kassa|ticket|datum)/i.test(l))continue;const a=A(l);if(a==null)continue;const n=l.replace(RC_AM,'').replace(/\s+\d+[,.]\d{2}\s*$/,'').trim();if(!/[a-z]{3}/i.test(n))continue;const w=lines[i].words.filter(x=>/\d[,.]\d{2}/.test(x.t)).pop();out.push({n:n.slice(0,60),a,b:w?w.b:null})}return out}
const rcKey=s=>String(s).toUpperCase().replace(/[^A-Z]/g,'');
const dice=(a,b)=>{a=rcKey(a);b=rcKey(b);if(a.length<2||b.length<2)return a===b?1:0;const g=s=>{const m=new Map();for(let i=0;i<s.length-1;i++){const k=s.slice(i,i+2);m.set(k,(m.get(k)||0)+1)}return m};const A=g(a),B=g(b);let n=0;for(const[k,v]of A)n+=Math.min(v,B.get(k)||0);return 2*n/(a.length+b.length-2)};
function rcMerge(A,B){const res=A.map(x=>({n:x.n,vals:[x.a],bs:x.b?[x.b]:[]}));let pos=0;B.forEach(y=>{let bi=-1,bs=0;res.forEach((r,i)=>{const s=dice(r.n,y.n);if(s>bs){bs=s;bi=i}});if(bs>=0.55&&!res[bi]._m){res[bi].vals.push(y.a);const odd=s=>(String(s).match(/[^A-Za-z0-9 &'.,\/+%-]/g)||[]).length+(String(s).match(/[A-Za-z]\d[A-Za-z]/g)||[]).length;if(odd(y.n)<odd(res[bi].n))res[bi].n=y.n;if(y.b)res[bi]._b2=y.b;res[bi]._m=1;pos=bi+1}else{res.splice(pos,0,{n:y.n,vals:[y.a],bs:[],_b2:y.b,_new:1});pos++}});res.forEach(r=>delete r._m);return res}
const RC_PAIR={'89':1,'39':1.5,'59':1.5,'38':1.5,'68':1.5,'56':2,'35':2,'08':2,'17':2,'27':3,'09':2.5,'69':2};
const RC_CONF={};Object.entries(RC_PAIR).forEach(([k,c])=>{(RC_CONF[k[0]]=RC_CONF[k[0]]||[]).push([k[1],c]);(RC_CONF[k[1]]=RC_CONF[k[1]]||[]).push([k[0],c])});
function rcCands(vals){const C=new Map(),n=vals.length;const add=(v,c)=>{v=Math.round(v*100)/100;const k=v.toFixed(2);const cc=c-(/9$/.test(k)?0.6:0);if(!C.has(k)||C.get(k)>cc)C.set(k,cc)};const cnt={};vals.forEach(v=>{const k=(+v).toFixed(2);cnt[k]=(cnt[k]||0)+1});
 Object.entries(cnt).forEach(([k,c])=>add(+k,(n-c)*1));Object.keys(cnt).forEach(k=>{const s=k.replace('.','');for(let i=Math.max(0,s.length-3);i<s.length;i++){for(const[r,pc]of RC_CONF[s[i]]||[]){const t=s.slice(0,i)+r+s.slice(i+1);add(+t/100,1.2+pc+(n-cnt[k]))}}});return[...C].map(([k,c])=>({v:+k,c}))}
function rcSolve(items,tot){const T=Math.round(tot*100);let dp=new Map([[0,{c:0,p:[]}]]);for(const it of items){const nd=new Map();for(const[s,st]of dp){for(const cd of it.cands){const ns=s+Math.round(cd.v*100);if(ns>T+100)continue;const nc=st.c+cd.c,ex=nd.get(ns);if(!ex||ex.c>nc)nd.set(ns,{c:nc,p:st.p.concat(cd.v)})}}dp=nd;if(dp.size>30000)dp=new Map([...dp].sort((a,b)=>a[1].c-b[1].c).slice(0,30000))}return dp.get(T)||null}
async function ocrCropVal(dw,src,b){if(!b)return null;const pad=6,x=Math.max(0,b.x0-pad),y=Math.max(0,b.y0-pad),w=Math.min(src.width-x,b.x1-b.x0+2*pad),h=Math.min(src.height-y,b.y1-b.y0+2*pad);if(w<4||h<4)return null;const k=Math.max(2,Math.min(4,90/h));const c=document.createElement('canvas');c.width=Math.round(w*k)+40;c.height=Math.round(h*k)+40;const x2=c.getContext('2d');x2.fillStyle='#fff';x2.fillRect(0,0,c.width,c.height);x2.imageSmoothingQuality='high';x2.drawImage(src,x,y,w,h,20,20,Math.round(w*k),Math.round(h*k));const {data}=await dw.recognize(c);const m=String(data.text||'').match(/-?\d{1,4},\d{2}/);return m?+m[0].replace(',','.'):null}

/* productnamen van gelezen bonnetjes verbeteren */
function rcKnown(){const m=new Map();const from=xAddD(today(),-730);S.tx.forEach(t=>{if(t.d<from||t.rcs==='ocr'||!(t.it&&t.it.length))return;t.it.forEach(i=>{const n=String(i.n||'').trim();if(n.length<3)return;m.set(n,(m.get(n)||0)+1)})});Object.values(S.cfg.artN||{}).forEach(n=>m.set(n,(m.get(n)||0)+3));return[...m].map(([n,c])=>({n,c,k:rcKey(n)}))}
function rcFixNames(j){if(!j||!j.artikelen)return j;const pn=S.cfg.artN||{},K=rcKnown();let fixed=0;j.artikelen.forEach(a=>{const k=rcKey(a.naam);a._o=a.naam;if(pn[k]){a.naam=pn[k];fixed++;return}if(!K.length||k.length<4)return;let best=null,bs=0;K.forEach(x=>{const s=dice(a.naam,x.n);if(s>bs||(s===bs&&best&&x.c>best.c)){bs=s;best=x}});if(best&&bs>=0.72&&best.n!==a.naam){a.naam=best.n;fixed++}});j._names=fixed;return j}
async function ocrReceipt(file){const w=await ocrWorker();const cv=await ocrPrep(file);const P1=await Promise.race([ocrPass(w,cv),new Promise((_,rej)=>setTimeout(()=>rej(new Error('ocr-timeout')),90000))]);const j=parseReceiptText(P1.text);if(j)Object.defineProperty(j,'_text',{value:P1.text,enumerable:false});if(!j||j._ok)return j;
 try{const bw=document.createElement('canvas');bw.width=cv.width;bw.height=cv.height;const bx=bw.getContext('2d');bx.drawImage(cv,0,0);const im=bx.getImageData(0,0,bw.width,bw.height),d=im.data;for(let i=0;i<d.length;i+=4){const v=d[i]>150?255:0;d[i]=d[i+1]=d[i+2]=v}bx.putImageData(im,0,0);
  const P2=await ocrPass(w,bw);const A=rcItemLines(P1.lines),B=rcItemLines(P2.lines);const M=rcMerge(A.length>=B.length?A:B,A.length>=B.length?B:A);const dw=await ocrDigits();
  for(const r of M){const b=r.bs[0]||r._b2;const v=await ocrCropVal(dw,cv,b);if(v!=null)r.vals.push(v,v)}
  M.forEach(r=>r.cands=rcCands(r.vals));const sol=rcSolve(M,j.totaal);
  if(sol&&sol.c<=M.length*1.2+6){const fixed=[];const arts=M.map((r,i)=>{const v=sol.p[i];const first=r.vals[0];if(Math.abs(v-first)>0.004)fixed.push(`${r.n} ${f2(first)} → ${f2(v)}`);return{naam:r.n,bedrag:v}});return{...j,artikelen:arts,_ok:true,_som:j.totaal,_fix:fixed}}
  const best=M.map(r=>{const c=r.cands.slice().sort((a,b)=>a.c-b.c)[0];return{naam:r.n,bedrag:c?c.v:r.vals[0]}});const s=Math.round(sum(best,x=>x.bedrag)*100)/100;if(Math.abs(s-j.totaal)<=0.011)return{...j,artikelen:best,_ok:true,_som:s,_fix:[]};
  if(best.length>=j.artikelen.length)return{...j,artikelen:best,_ok:false,_som:s}}catch(e){console.warn('ocr2',e)}return j}


async function onReceipt(file){if(!file)return;if($('sheet').hidden){resetForm();openSheet()}clearRc();rc={url:URL.createObjectURL(file),items:[],splits:[]};showRc(rc.url);const mine=rc;
 {const rh=await rcHash(file);if(rc!==mine)return;rc.rh=rh;const ex=rh&&S.tx.find(t=>t.rh===rh);if(ex){const el=$('rcMatchBox');if(el){el.hidden=false;el.innerHTML=`<p style="margin:6px 0">⚠ Deze foto staat al in je lijst: <b>${esc(titleOf(ex))}</b> · ${esc(dLbl(ex.d))} · ${esc(f2(ex.a))}</p><div class="btns" style="margin:0 0 6px"><button type="button" class="btn" id="rcHashX">Niet opnieuw toevoegen</button><button type="button" class="btn ghost" id="rcHashGo">Toch lezen</button></div>`;const go=await new Promise(r=>{$('rcHashX').onclick=()=>r(false);$('rcHashGo').onclick=()=>r(true)});if(rc!==mine)return;if(!go){clearRc();resetForm();closeSheet();toast('Niet opnieuw toegevoegd');return}el.hidden=true;el.innerHTML=''}}}
 if(assetsNs){assetsNs.upload(file).then(r=>{mine.asset=r.id;if(mine.onAsset){mine.onAsset();mine.onAsset=null}if(rc===mine){renderRcInfo()}}).catch(()=>{if(rc===mine){rc.assetErr=1;renderRcInfo();if(!$('rcPaste'))$('rcMsg').insertAdjacentHTML('beforeend','<small class="hint" style="display:block">De foto kon niet bewaard worden; de gegevens wel.</small>')}})}
 const cf=typeof x31First==='function'&&x31First();
 if(S.cfg.ocr!==false&&!cf){rc.reading=true;renderRcInfo();$('rcMsg').textContent='Bonnetje lezen op je toestel… (de eerste keer duurt dit wat langer)';let j=null;try{j=rcFixNames(await ocrReceipt(file))}catch(e){console.warn('ocr',e)}if(rc!==mine)return;rc.reading=false;
  if(j&&j.totaal&&j.artikelen.length){rcApply(j);rc.src='ocr';(rc.items||[]).forEach((it,ix)=>{const a=j.artikelen[ix];if(a&&a._o)it._o=a._o});$('rcMsg').innerHTML=(j._ok?'✓ Gelezen op je toestel'+(j._fix&&j._fix.length?` · ${j._fix.length} bedrag${j._fix.length===1?'':'en'} verbeterd zodat het totaal klopt<br><small class="hint">${esc(j._fix.join(' · '))}</small><br>`:'. '):`⚠ Gelezen op je toestel, maar de artikelen tellen op tot ${esc(f2(j._som))} en het totaal is ${esc(f2(j.totaal))}. `)+'Controleer en tik op '+(editId?'Opslaan':'Toevoegen')+'.'+(aiMode()==='paste'||sampleImg?' <button type="button" class="lnk" id="rcAiAlt">Toch laten lezen door '+(aiMode()==='paste'?'je AI-app':'Claude')+'</button>':'');const alt=$('rcAiAlt');if(!alt)return;await new Promise(r=>alt.onclick=r);if(rc!==mine)return}
  else renderRcInfo()}
 if(aiMode()==='paste'){renderRcInfo();$('rcMsg').innerHTML='<div class="btns" style="margin:0 0 6px"><button type="button" class="btn" id="rcPaste">🤖 Laat je AI-app het bonnetje lezen</button></div><small class="hint">'+(S.cfg.ocr!==false?'Lezen op je toestel lukte niet. ':'')+'Of vul de gegevens hieronder zelf in.</small>';await new Promise(r=>$('rcPaste').onclick=r);if(rc!==mine)return}
 else if(!sampleImg){renderRcInfo();$('rcMsg').textContent='Vul de gegevens zelf in.';return}
 rc.reading=true;renderRcInfo();$('rcMsg').textContent=cf?'Claude leest het bonnetje…':'';
 const prompt=rcPrompt(false);
 try{const j=await askJSON(prompt,{images:[file]});if(rc!==mine)return;rc.reading=false;
  if(!j||j.fout){rc.err=j?.fout?String(j.fout):'Kon het bonnetje niet lezen.';renderRcInfo();return}
  rcApply(j);if(cf)$('rcMsg').textContent='✓ Gelezen door Claude';
 }catch(e){if(rc!==mine)return;
  /* Claude lukt niet (bv. geen internet): dan toch op het toestel lezen */
  if(cf&&S.cfg.ocr!==false){$('rcMsg').textContent='Claude lukte niet; bonnetje lezen op je toestel…';try{const j2=rcFixNames(await ocrReceipt(file));if(rc!==mine)return;if(j2&&j2.totaal&&j2.artikelen.length){rc.reading=false;rcApply(j2);rc.src='ocr';$('rcMsg').textContent='✓ Gelezen op je toestel (Claude was niet bereikbaar)';return}}catch(_){}if(rc!==mine)return}
  rc.reading=false;rc.err=e?.code==='not_granted'||e?.code==='sampling_disabled'?'Claude mag dit bonnetje niet lezen; vul het zelf in.':e?.code==='rate_limited'?'Even te veel aanvragen; probeer straks opnieuw.':e?.code==='image_rejected'?'Deze foto wordt niet aanvaard; probeer een andere.':'Lezen lukte niet; vul het zelf in of probeer opnieuw.';renderRcInfo()}
}
['rcCam','rcPick'].forEach(id=>$(id).addEventListener('change',e=>{const F=[...e.target.files];if(F.length>1&&!e.target.dataset.x3one)x3Bulk(F);else onReceipt(F[0]);e.target.value='';delete e.target.dataset.x3one}));

/* ---------- budget ---------- */
function budProp(){const m=curPer().slice(0,7),ms=[1,2,3,4,5,6].map(k=>addM(m,-k)),st=ms.map(x=>monthStats(x));const has=st.filter(s=>s.n>0).length;if(has<2)return[];
 return S.cats.filter(c=>!c.p&&!c.auto&&c.g!=='spaar').map(c=>{const v=st.map(s=>s.by[c.id]||0),avg=sum(v,x=>x)/has,mx=Math.max(...v);const step=avg<50?5:avg<300?10:25;const pr=avg>0?Math.ceil(avg/step)*step:0;return{c,avg,mx,pr,cur:+c.b||0}}).filter(r=>r.avg>=1||r.cur)}
function rBudProp(){const P=budProp();$('bProp').hidden=!P.length;if(!P.length)return;
 $('bPropT').innerHTML='<tr><th></th><th>Categorie</th><th style="text-align:right">Nu</th><th style="text-align:right">Gemiddeld</th><th style="text-align:right">Voorstel</th></tr>'+P.map((r,i)=>`<tr><td><input type="checkbox" data-bp="${i}" ${r.cur?'':'checked'} style="width:18px;height:18px;min-height:18px;accent-color:var(--sky)" aria-label="Voorstel voor ${esc(r.c.n)} overnemen"></td><td>${esc(r.c.n)}<br><small class="mut">hoogste maand ${esc(f(r.mx))}</small></td><td style="text-align:right">${r.cur?esc(f(r.cur)):'—'}</td><td style="text-align:right">${esc(f(r.avg))}</td><td style="text-align:right"><b>${esc(f(r.pr))}</b></td></tr>`).join('');
 $('bPropGo').onclick=()=>{let n=0;document.querySelectorAll('[data-bp]').forEach(cb=>{if(!cb.checked)return;const r=P[+cb.dataset.bp];if(r.pr>0){r.c.b=r.pr;n++}});if(n){mark('cats');SC.clear();rBudget();toast(`${n} budget${n===1?'':'ten'} ingesteld`)}}}
const openC=new Set();
function rBudget(){try{rBudProp()}catch(e){}
 $('L-inc').innerHTML=S.inc.map(x=>`<div class="row r-inc">${txt('inc',x,'n','Bron','Bron, bv. loon')}${nr('inc',x,'a','Bedrag per maand','€ per maand')}${nr('inc',x,'dag','Dag van de maand','dag 1–31')}${del('inc',x)}</div>`).join('');
 const row=c=>{const K=kids(c.id),op=openC.has(c.id);return`<div class="row r-cat">${txt('cats',c,'n','Hoofdcategorie','bv. Boodschappen')}${sel('cats',c,'g',Object.entries(GRP),'Groep')}${c.auto?`<span class="ro" title="Automatisch uit ${c.id==='sub'?'je vaste kosten':'doelen'}" id="cb-${c.id}"></span>`:nr('cats',c,'b','Budget per maand','€ budget')}<span class="ro" id="cs-${c.id}"></span>${c.auto||c.id==='ov'?'<span class="del" aria-hidden="true"></span>':del('cats',c)}<div class="meter"><i id="cm-${c.id}"></i></div><div class="note" style="display:flex;flex-wrap:wrap;gap:6px 14px;align-items:center;margin-top:0"><button class="lnk" data-tog="${c.id}" aria-expanded="${op}">${op?'▾':'▸'} ${K.length?K.length+' subcategorie'+(K.length===1?'':'ën'):'Subcategorieën'}</button>${c.auto?'':`<label style="display:flex;gap:8px;align-items:center"><input type="checkbox" style="width:18px;min-height:18px;height:18px;accent-color:var(--sky)" data-k="cats" data-id="${c.id}" data-f="ro" data-b="1"${c.ro?' checked':''}> Potje: overschot of tekort meenemen</label>`}</div></div>`+(op?K.map(k=>`<div class="row r-scat"><span class="mut" aria-hidden="true">↳</span>${txt('cats',k,'n','Subcategorie van '+c.n,'bv. Supermarkt')}${sel('cats',k,'p',S.cats.filter(x=>!x.p).map(x=>[x.id,x.n]),'Valt onder')}<span class="ro" id="cs-${k.id}"></span>${del('cats',k)}</div>`).join('')+`<button class="add" data-addsub="${c.id}" style="margin:2px 0 8px 26px">+ Subcategorie bij ${esc(c.n||'deze categorie')}</button>`:'')};
 $('L-cats').innerHTML=S.cats.filter(c=>!c.p||!cat(c.p)).map(row).join('');
 uBudget();
}
function uBudget(){
 const pl=plan(),st=monthStats(cur);
 $('bFree').textContent=f(pl.free);$('bFree').className=pl.free<0?'neg':'';
 const parts=[['Vaste kosten',pl.vast,'#8fd3ff'],['Variabel',pl.var,'#4f8fc0'],['Sparen en beleggen',pl.spaar,'#ff5c8a'],['Vrij',Math.max(pl.free,0),'#1d4a77']];const tot=Math.max(pl.inc,pl.vast+pl.var+pl.spaar)||1;
 $('bBar').innerHTML=parts.map(([n,v,c])=>v>0?`<i style="width:${v/tot*100}%;background:${c}" title="${n}"></i>`:'').join('');
 $('bLeg').innerHTML=`<span style="--c:transparent">Inkomen ${f(pl.inc)}</span>`+parts.map(([n,v,c])=>`<span style="--c:${c}">${n} ${f(v)}</span>`).join('');
 S.cats.forEach(c=>{const s=st.by[c.id]||0,b=c.p?0:c.ro?avail(c,cur):budOf(c);const e=$('cs-'+c.id);if(!e)return;if(c.p){e.textContent=s?f(s):'';return}e.textContent=f(s)+(c.ro?' · '+f(b-s):'');e.style.color=b&&s>b?'var(--pink)':'';if(c.auto)$('cb-'+c.id).textContent=f(b);const m=$('cm-'+c.id);m.style.width=(b?Math.min(1,s/b):0)*100+'%';m.className=b&&s>b?'over':''});
 $('bNow').innerHTML=[['Binnengekomen',st.inc,pl.inc],['Uitgegeven',st.exp,pl.vast+pl.var],['Gespaard en belegd',st.sav,pl.spaar]].map(([n,v,b])=>`<div class="hb"><span>${n}</span><div class="tr"><i style="width:${b?Math.min(1,v/b)*100:0}%"></i></div><span class="num">${f(v)}<small class="mut"> / ${f(b)}</small></span></div>`).join('')+`<p class="mut" style="font-size:13px;margin-bottom:0">${esc(mLbl(cur))} · ${st.n} verrichtingen</p>`;
}

/* ---------- abonnementen ---------- */
function rAbon(){
 $('L-sub').innerHTML=vkL().map(x=>`<div class="row r-sub">${txt('sub',x,'n','Naam','bv. Netflix')}${nr('sub',x,'a','Bedrag','€ per keer')}${sel('sub',x,'f',Object.entries(FR).map(([k,v])=>[k,v[0]]),'Frequentie')}${dt('sub',x,'nx','Volgende betaling')}${del('sub',x)}<div class="note" id="sn-${x.id}"></div>${vkRij(x)}</div>`).join('');
 uAbon();
}
function uAbon(){
 rDetect();
 const t=vkTot();$('sTot').textContent=f(t);$('sTotY').textContent=`per maand · ${f(t*12)} per jaar`;
 S.sub.forEach(x=>{const e=$('sn-'+x.id);if(!e)return;const n=nextPay(x);e.textContent=`${f(subM(x)*12)} per jaar${x.f!=='m'?' · '+f(subM(x))+' per maand':''}${x.f==='w'?' · '+f(subM(x)*12/52)+' per week':''}${n?' · volgende op '+n.toLocaleDateString('nl-BE',{weekday:'short',day:'numeric',month:'long'}):''}`;if(x.det&&x.det.length){const d=document.createElement('div');d.style.cssText='margin-top:4px;font-size:13px';d.innerHTML=`<span class="mut">Volgens de factuur van ${esc(dLbl(x.invD||''))}:</span> `+x.det.map(i=>`${esc(i.n)}${i.id&&/^0\d{8,9}$/.test(i.id)?' '+esc(i.id):''} <b>${esc(f2(i.a))}</b>`).join(' · ')+(x.dupNote?`<br><span class="neg">Staat ook als: ${esc(x.dupNote)}. Verwijder die als het dezelfde kost is, anders tel je het dubbel.</span>`:'');e.appendChild(d)}});
 const r=vkRang();const mx=Math.max(1,...r.map(x=>subM(x)*12));
 $('sRank').innerHTML=r.map(x=>`<div class="hb"><span>${esc(x.n)}</span><div class="tr"><i style="width:${subM(x)*12/mx*100}%"></i></div><span class="num">${f(subM(x)*12)}</span></div>`).join('')||'<p class="mut">Nog niets ingevuld.</p>';
 const p=payments(60);$('sCal').innerHTML=p.map(x=>`<li><span>${esc(x.d.toLocaleDateString('nl-BE',{weekday:'short',day:'numeric',month:'short'}))} · ${esc(x.s.n)}</span><b class="num">${f2(x.s.a)}</b></li>`).join('')||'<li class="mut">Vul een volgende betaaldatum in om de kalender te vullen.</li>';
}

/* ---------- doelen ---------- */
function rDoelen(){
 $('L-goal').innerHTML=S.goal.map(x=>`<div class="row r-goal">${txt('goal',x,'n','Doel','bv. Noodfonds')}${nr('goal',x,'d','Doelbedrag','€ doel')}${nr('goal',x,'h','Nu gespaard','€ nu')}${nr('goal',x,'m','Per maand','€/maand')}${dt('goal',x,'by','Streefdatum','month')}${del('goal',x)}
  <div class="meter"><i id="gm-${x.id}" style="background:var(--pink)"></i></div>
  <div class="note" style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:space-between"><span id="gn-${x.id}"></span>${x.ac?`<small class="mut">Volgt het saldo van ${esc(accName(x.ac))}</small>`:`<span style="display:flex;gap:6px;align-items:center"><input inputmode="decimal" placeholder="Bedrag" aria-label="Bedrag storten" id="gd-${x.id}" style="width:110px"><button class="btn ghost" data-dep="${x.id}">Storten</button></span>`}</div><div class="note"><label class="mut" style="font-size:13px;display:flex;gap:6px;align-items:center;flex-wrap:wrap">Volgt saldo van ${sel('goal',x,'ac',xAccOpts(a=>own(a)&&!HOLD_T.includes(a.t)||a.t==='Spaarrekening'),'Rekening van dit doel')}</label></div></div>`).join('');
 uDoelen();
}
function uDoelen(){try{xGoals()}catch(e){}
 $('gTot').textContent=f(goalTot());
 S.goal.forEach(x=>{const d=+x.d||0,h=+x.h||0,m=+x.m||0,el=$('gm-'+x.id),n=$('gn-'+x.id);if(!el)return;
  el.style.width=(d?Math.min(h/d,1)*100:0)+'%';const pct=d?Math.round(h/d*100):0;let t='';
  if(!d)t='Vul een doelbedrag in';else if(h>=d)t=`Bereikt — ${pct}%`;
  else{t=`${pct}% · nog ${f(d-h)}`;if(m>0)t+=` · klaar rond ${inMonths(Math.ceil((d-h)/m))}`;
   if(x.by){const mm=(pd(x.by+'-01').getFullYear()-new Date().getFullYear())*12+pd(x.by+'-01').getMonth()-new Date().getMonth();t+=mm>0?` · voor ${mLbl(x.by)} is ${f((d-h)/mm)} per maand nodig`+(m&&m<(d-h)/mm?' (meer dan je nu inlegt)':''):' · streefdatum is voorbij'}}
  n.textContent=t});
}

/* ---------- schulden ---------- */
function rSchulden(){
 $('L-debt').innerHTML=S.debt.map(x=>`<div class="row r-debt">${txt('debt',x,'n','Lening','bv. Autolening')}${nr('debt',x,'s','Openstaand saldo','€ open')}${nr('debt',x,'r','Rente per jaar','% per jaar')}${nr('debt',x,'m','Aflossing per maand','€/maand')}${nr('debt',x,'dag','Dag van de maand','dag 1–31')}${del('debt',x)}<div class="note" id="dn-${x.id}"></div></div>`).join('');
 uSchulden();
}
function uSchulden(){
 $('dTot').textContent=f(debtTot());
 S.debt.forEach(x=>{const e=$('dn-'+x.id);if(!e)return;const p=payoff(x);e.textContent=!(+x.s)?'Afbetaald':!p?'De aflossing dekt de rente niet — zo raakt deze lening nooit afbetaald.':`Afbetaald rond ${inMonths(p.n)} (${p.n} maanden) · totale rente ${f(p.int)}`;e.style.color=p||!(+x.s)?'':'var(--pink)'});
 uStrat();
 const o=[...S.debt].filter(x=>+x.s>0).sort((a,b)=>(+b.r||0)-(+a.r||0));
 $('dOrder').innerHTML=o.length?`<p class="mut" style="margin-top:0">Lawinemethode: los extra af op de lening met de hoogste rente, dat kost in totaal het minst. Sneeuwbal: eerst de kleinste schuld, voor sneller resultaat.</p><ol>${o.map(x=>`<li>${esc(x.n)} — ${String(+x.r||0).replace('.',',')}% op ${f(x.s)}</li>`).join('')}</ol><p class="mut" style="font-size:13px">Maandelijkse aflossingen samen: ${f(debtPay())}.</p>`:'<p class="mut">Geen openstaande schulden.</p>';
}

function simDebt(order,extra){let L=S.debt.filter(x=>+x.s>0).map(x=>({id:x.id,n:x.n,b:+x.s,r:(+x.r||0)/1200,m:+x.m||0}));if(!L.length)return null;L=order(L);let n=0,int=0;const done={};
 while(L.some(x=>x.b>0.005)&&n<1200){n++;let pool=extra;L.forEach(x=>{if(x.b<=0.005){pool+=x.m;return}const i=x.b*x.r;int+=i;x.b+=i;const pay=Math.min(x.m,x.b);x.b-=pay;pool+=x.m-pay});
  for(const x of L){if(pool<=0)break;if(x.b>0.005){const pay=Math.min(pool,x.b);x.b-=pay;pool-=pay}}L.forEach(x=>{if(x.b<=0.005&&!done[x.id])done[x.id]=n})}
 return n>=1200?null:{n,int,done}}
function uStrat(){const x=+num($('dX').value)||0;if(document.activeElement!==$('dX'))$('dX').value=S.cfg.dx===''?'':String(S.cfg.dx).replace('.',',');
 const av=simDebt(L=>L.sort((a,b)=>b.r-a.r),x),sn=simDebt(L=>L.sort((a,b)=>a.b-b.b),x),base=simDebt(L=>L,0);
 if(!av){$('dStrat').innerHTML=S.debt.some(d=>+d.s>0)?'<p class="neg">Met deze aflossingen raken niet alle leningen afbetaald.</p>':'<p class="mut">Geen openstaande schulden.</p>';return}
 const row=(n,r)=>`<div class="hb" style="grid-template-columns:minmax(0,10em) minmax(0,1fr) auto"><span>${n}</span><span class="mut">${r.n} mnd · klaar ${esc(inMonths(r.n))}</span><span class="num">${f(r.int)} rente</span></div>`;
 $('dStrat').innerHTML=(base?row('Zonder extra',base):'')+row('Lawine (hoogste rente)',av)+row('Sneeuwbal (kleinste saldo)',sn)+(base&&x?`<p class="mut" style="font-size:13px;margin-bottom:0">Met ${f(x)} extra per maand bespaar je ${f(base.int-Math.min(av.int,sn.int))} aan rente en ben je ${base.n-Math.min(av.n,sn.n)} maanden sneller klaar.</p>`:'')}

/* ---------- vermogen ---------- */
const CALC_T=['Contant','Maaltijdcheques','Ecocheques'];
const TOPTS=['Zichtrekening','Spaarrekening','Gezamenlijke rekening','Kindrekening','Contant','Maaltijdcheques','Ecocheques','ETF / aandelen','Crypto','Cold wallet','Pensioensparen','Pensioen (groepsverzekering)','Ander bezit'].map(t=>[t,TLBL(t)]);
const nv=(v)=>v===''||v==null?'':esc(String(v).replace('.',','));
function holdRows(x){const cx=isCx(x.t);return`<div class="r-h hd"><span>${cx?'Munt':'Symbool/ISIN'}</span><span class="num">Aantal</span><span class="num">Kostprijs €</span><span class="num">Waarde</span><span></span></div>`+(x.h||[]).map(c=>`<div class="r-h"><input aria-label="${cx?'Munt':'Symbool'}" placeholder="${cx?'BTC':'VWCE.DE'}" data-acc="${x.id}" data-hid="${c.id}" data-f="c" value="${esc(c.c)}" style="text-transform:uppercase"><input class="num" inputmode="decimal" aria-label="Aantal" placeholder="Aantal" data-acc="${x.id}" data-hid="${c.id}" data-f="q" data-n="1" value="${nv(c.q)}"><input class="num" inputmode="decimal" aria-label="Kostprijs" placeholder="${up(c.c)==='EUR'?'—':'0'}" data-acc="${x.id}" data-hid="${c.id}" data-f="k" data-n="1" value="${nv(c.k)}"><span class="ro" id="hv-${c.id}"></span><button class="del" data-hdel="${x.id}" data-id="${c.id}" aria-label="Verwijder positie">×</button></div>`).join('')}
function nrHint(x){const v=String(x.nr||'').trim();if(!v||x.t==='Cold wallet')return'';if(/^[A-Z]{2}\d{2}/i.test(ibanN(v)))return ibanOk(v)?'<span style="color:var(--sky)">✓ geldige IBAN</span>':'<span class="neg">IBAN klopt niet, controleer de cijfers</span>';return v.replace(/\D/g,'').length>=4?'herkend op de laatste cijfers':'<span class="neg">minstens 4 cijfers</span>'}
function accRow(x){const hh=HOLD_T.includes(x.t),hv=hh&&x.h&&x.h.length;
 return`<div class="row r-acc">${txt('acc',x,'n',isCx(x.t)?'Exchange of wallet':'Naam van de rekening',isCx(x.t)?'bv. KuCoin of Ledger':'Naam, bv. Zicht BNP')}${sel('acc',x,'t',TOPTS,'Soort')}${hv?`<span class="ro" id="av-${x.id}"></span>`:CALC_T.includes(x.t)?`<span class="ro num" title="Berekend">${esc(f2(+x.s||0))}</span>`:nr('acc',x,'s','Saldo','€ saldo')}${del('acc',x)}
  <div class="note" style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-top:0">${CALC_T.includes(x.t)?`<span>Beginsaldo</span><input class="num" inputmode="decimal" style="width:110px;min-height:36px" aria-label="Beginsaldo" data-k="acc" data-id="${x.id}" data-f="cb0" data-n="1" value="${x.cb0!=null&&x.cb0!==''?nv(x.cb0):''}" placeholder="€ op ${x.cs?dLbl(x.cs):'vandaag'}"><small class="hint">${x.t==='Contant'?'Saldo = beginsaldo + geldopnames − contante uitgaven.':`Saldo = beginsaldo + oplading${x.t==='Maaltijdcheques'?'en uit je loonbrieven':'en'} − betalingen met deze rekening${x.cs?' vanaf '+esc(dLbl(x.cs)):''}.`}</small>`:''}${CALC_T.includes(x.t)||x.t==='Ander bezit'?'':`<span>${x.t==='Cold wallet'?'Adres':HOLD_T.includes(x.t)?'Storten op':'Nummer'}</span><input style="width:230px;min-height:36px" aria-label="${x.t==='Cold wallet'?'Walletadres (optioneel)':HOLD_T.includes(x.t)?'IBAN waarop je geld stort (optioneel)':'IBAN of rekeningnummer (optioneel)'}" data-k="acc" data-id="${x.id}" data-f="nr" value="${esc(x.nr||'')}" placeholder="${x.t==='Cold wallet'?'walletadres, optioneel':HOLD_T.includes(x.t)?'stortings-IBAN, optioneel':'IBAN of nummer, bv. BE68 5390 0754 7034'}" autocomplete="off" spellcheck="false"><small id="nrh-${x.id}" class="hint">${nrHint(x)}</small>${typeof naTags==='function'?naTags(x):''}`}<span>Instelling</span><input list="dlI" style="width:170px;min-height:36px" aria-label="Instelling" data-k="acc" data-id="${x.id}" data-f="inst" value="${esc(x.inst||'')}" placeholder="bv. Keytrade Bank">
  <label style="display:flex;gap:6px;align-items:center"><input type="checkbox" style="width:18px;height:18px;min-height:18px;accent-color:var(--sky)" data-k="acc" data-id="${x.id}" data-f="ap" data-b="1"${x.ap||x.t==='Kindrekening'?' checked':''}${x.t==='Kindrekening'?' disabled':''}> Apart houden</label>${typeof x11WhoSel==='function'?x11WhoSel(x):''}
  ${!hv&&(hh||x.t==='Pensioensparen')?`<span>Ingelegd</span><input class="num" inputmode="decimal" style="width:110px;min-height:36px" aria-label="Ingelegd bedrag" data-k="acc" data-id="${x.id}" data-f="in" data-n="1" value="${nv(x.in)}" placeholder="0">`:''}<span id="ar-${x.id}"></span>${x.lt?`<span>Transacties t/m ${esc(new Date(x.lt).toLocaleDateString('nl-BE',{day:'numeric',month:'short',year:'numeric'}))}</span>`:''}</div>
  ${hh?`<div class="hold"><div id="H-${x.id}">${holdRows(x)}</div><button class="add" data-hadd="${x.id}" style="margin-top:4px">+ ${isCx(x.t)?'Munt of EUR-saldo':'Positie of cash (EUR)'}</button></div>`:''}</div>`}
function instGroups(){const g={};S.acc.forEach(a=>{const k=!own(a)?'~apart':(String(a.inst||'').trim()||'~geen');(g[k]=g[k]||[]).push(a)});
 return Object.entries(g).sort((a,b)=>a[0].startsWith('~')-b[0].startsWith('~')||(a[0]==='~apart')-(b[0]==='~apart')||sum(b[1],accVal)-sum(a[1],accVal))}
const gName=k=>k==='~apart'?'Apart gehouden (niet meegeteld)':k==='~geen'?'Zonder instelling':k;
function rVermogen(){
 $('L-acc').innerHTML=instGroups().map(([k,L])=>`<h3 class="grp">${esc(gName(k))}<span id="gt-${esc(k.replace(/[^a-z0-9]/gi,'_'))}"></span></h3>`+L.map(accRow).join('')).join('')+`<datalist id="dlI">${INSTS.map(e=>`<option value="${esc(e)}">`).join('')}</datalist>`;
 uVermogen();
}
function coinsUsed(){return[...new Set(S.acc.filter(a=>isCx(a.t)).flatMap(a=>(a.h||[]).map(x=>up(x.c))).filter(c=>c&&c!=='EUR'))].sort()}
function symsUsed(){return[...new Set(S.acc.filter(a=>a.t==='ETF / aandelen').flatMap(a=>(a.h||[]).map(x=>up(x.c))).filter(c=>c&&c!=='EUR'))].sort()}
function rPx(){const row=(c,o,attr)=>`<div class="r-h" style="grid-template-columns:90px minmax(0,1fr) minmax(0,1fr)"><b>${esc(c)}</b><input class="num" inputmode="decimal" aria-label="Koers ${esc(c)}" ${attr}="${esc(c)}" value="${o?.p?nv(o.p):''}" placeholder="koers"><span class="mut" style="font-size:12px">${o?.d?'bijgewerkt '+esc(dLbl(o.d)):'zelf ingevuld'}</span></div>`;
 $('pxList').innerHTML=coinsUsed().map(c=>row(c,S.px[c],'data-px')).join('')||'<p class="mut" style="font-size:13px">Nog geen munten.</p>';
 $('spList').innerHTML=symsUsed().map(c=>row(c,S.sp[c],'data-spx')).join('')||'<p class="mut" style="font-size:13px">Nog geen effecten.</p>'}
function rendTxt(v,k){return k?`${v-k>=0?'+':''}${f(v-k)} (${((v-k)/k*100).toFixed(1).replace('.',',')}%)`:''}
function uVermogen(){autoSnap();
 $('aNet').textContent=f(netW());$('aSub').textContent=`netto · ${f(assets())} bezit − ${f(debtTot())} schuld${apartTot()?` · ${f(apartTot())} apart`:''}`;
 const by={};S.acc.filter(a=>own(a)&&accVal(a)>0).forEach(a=>by[TLBL(a.t)]=(by[TLBL(a.t)]||0)+accVal(a));const tot=sum(Object.values(by),v=>v)||1;
 $('aBar').innerHTML=Object.entries(by).map(([t,v])=>`<i style="width:${v/tot*100}%;background:${TCOL[t]||'#888'}" title="${esc(t)}"></i>`).join('');
 $('aLeg').innerHTML=Object.entries(by).map(([t,v])=>`<span style="--c:${TCOL[t]||'#888'}">${esc(t)} ${f(v)} · ${Math.round(v/tot*100)}%</span>`).join('');
 S.acc.forEach(a=>{const r=$('ar-'+a.id);if(r){const v=accVal(a),k=a.h&&a.h.length?sum(a.h,x=>up(x.c)==='EUR'?x.q:x.k):+a.in||0;r.textContent=k&&HOLD_T.concat('Pensioensparen').includes(a.t)?'Rendement '+rendTxt(v,k):'';r.style.color=k&&v<k?'var(--pink)':'var(--sky)'}
  const e=$('av-'+a.id);if(e)e.textContent=f(accVal(a));
  (a.h||[]).forEach(c=>{const v=$('hv-'+c.id);if(v){const p=hPrice(a,c);v.textContent=p?f2(hVal(a,c)):'geen koers';v.style.color=p&&+c.k&&hVal(a,c)<+c.k?'var(--pink)':''}})});
 const gs=instGroups(),gm=Math.max(1,...gs.map(([,L])=>Math.abs(sum(L,accVal))));
 gs.forEach(([k,L])=>{const e=$('gt-'+k.replace(/[^a-z0-9]/gi,'_'));if(e)e.textContent=f(sum(L,accVal))});
 $('aInst').innerHTML=gs.map(([k,L])=>{const v=sum(L,accVal);return`<div class="hb"><span>${esc(gName(k).replace(' (niet meegeteld)',''))}</span><div class="tr"><i style="width:${Math.max(0,v)/gm*100}%;background:${k==='~apart'?'#7fe0c2':'var(--sky)'}"></i></div><span class="num">${f(v)}</span></div>`}).join('')||'<p class="mut">Nog geen rekeningen.</p>';
 drawNet($('aChart'));
 const h=[...S.hist].sort((a,b)=>a.m<b.m?1:-1);
 $('aHist').innerHTML=h.map((x,i)=>{const p=h[i+1];const d=p?x.net-p.net:null;return`<li><span>${esc(mLbl(x.m))}</span><span class="num">${f(x.net)} ${d==null?'':`<small class="${d<0?'neg':'mut'}">${d>=0?'+':''}${f(d)}</small>`} <button class="del" data-delh="${esc(x.m)}" aria-label="Verwijder momentopname">×</button></span></li>`}).join('')||'<li class="mut">Nog geen momentopnames.</li>';
 if(view==='beleggingen')uBel();
}

/* ---------- beleggingen ---------- */
function positions(){const P={};S.acc.filter(a=>own(a)&&HOLD_T.includes(a.t)).forEach(a=>(a.h||[]).forEach(x=>{const c=up(x.c);if(!c)return;const cx=isCx(a.t),key=(cx?'c:':'s:')+c;
 const s=c==='EUR'?'Cash':cx?'Crypto':(S.sp[c]?.s||'ETF');const p=P[key]=P[key]||{c,cx,s,q:0,k:0,v:0,pl:{}};const v=hVal(a,x);p.q+=+x.q||0;p.k+=c==='EUR'?(+x.q||0):(+x.k||0);p.v+=v;const pn=a.inst||a.n||'?';p.pl[pn]=(p.pl[pn]||0)+v}));return Object.values(P).sort((a,b)=>b.v-a.v)}
function rBel(){rPx();uBel();fillPiAcc();rDca();rFx();if(typeof rEx==='function')rEx()}
function uBel(){const P=positions(),tv=sum(P,p=>p.v),tk=sum(P.filter(p=>p.k&&p.v&&p.c!=='EUR'),p=>p.k),tvk=sum(P.filter(p=>p.k&&p.v&&p.c!=='EUR'),p=>p.v);
 $('bvTot').textContent=f(tv);$('bvSub').textContent=`waarde over ${new Set(S.acc.filter(a=>own(a)&&HOLD_T.includes(a.t)).map(a=>a.inst||a.n)).size} platformen`;
 $('bvK').innerHTML=[['Kostprijs',f(tk),tk?'van posities met kostprijs en koers':'vul kostprijs in per positie'],['Rendement',tk?(tvk-tk>=0?'+':'')+f(tvk-tk):'–',tk?((tvk-tk)/tk*100).toFixed(1).replace('.',',')+'%':''],['Dividend dit jaar',f(sum(S.acc.flatMap(a=>(a.dv||[]).filter(x=>String(x.d).startsWith(String(new Date().getFullYear())))),x=>x.a)+sum(S.tx.filter(t=>t.c==='div'&&t.a>0&&t.d.startsWith(String(new Date().getFullYear()))&&/dividend/i.test(t.n||'')),t=>t.a)),''],['Zonder koers',String(P.filter(p=>p.c!=='EUR'&&!p.v&&p.q).length),'posities']].map(([a,b,c],i)=>`<div><span>${a}</span><b class="${i===1&&tvk<tk?'neg':''}">${b}</b><small>${esc(c)}</small></div>`).join('');
 const bar=(o,col)=>{const E=Object.entries(o).filter(([,v])=>v>0).sort((a,b)=>b[1]-a[1]),m=Math.max(1,...E.map(x=>x[1]));return E.map(([n,v])=>`<div class="hb"><span>${esc(n)}</span><div class="tr"><i style="width:${v/m*100}%;background:${col}"></i></div><span class="num">${f(v)} · ${tv?Math.round(v/tv*100):0}%</span></div>`).join('')||'<p class="mut">Nog geen beleggingen.</p>'};
 const bs={},bp={};P.forEach(p=>{bs[p.s]=(bs[p.s]||0)+p.v;for(const k in p.pl)bp[k]=(bp[k]||0)+p.pl[k]});
 $('bvSoort').innerHTML=bar(bs,'var(--sky)');$('bvPlat').innerHTML=bar(bp,'var(--pink)');
 $('bvPos').innerHTML=P.filter(p=>p.q||p.v).map(p=>{const r=p.k&&p.v&&p.c!=='EUR'?p.v-p.k:null;return`<div class="pos"><span><b>${esc(p.c)}</b> <span class="mut">${esc(Object.keys(p.pl).join(', '))}</span><br>${p.cx||p.c==='EUR'?`<small class="mut">${esc(p.s)}</small>`:`<select data-sps="${esc(p.c)}" aria-label="Soort ${esc(p.c)}" style="min-height:32px;padding:2px 6px;width:auto;font-size:13px">${SOORT.filter(s=>s!=='Crypto'&&s!=='Cash').map(s=>`<option${s===p.s?' selected':''}>${s}</option>`).join('')}</select>`}</span><span class="num">${p.c==='EUR'?'':(+p.q.toFixed(8)).toLocaleString('nl-BE',{maximumFractionDigits:8})}</span><span class="num">${p.v?f2(p.v):'<span class="mut">geen koers</span>'}</span><span class="num ${r<0?'neg':''}">${r==null?'':rendTxt(p.v,p.k)}</span></div>`}).join('')||'<p class="mut">Voeg onder Vermogen een effectenrekening, crypto-exchange of cold wallet toe, of importeer posities hieronder.</p>';
 const cx=S.acc.filter(a=>own(a)&&isCx(a.t)).map(a=>[(a.n||'Exchange')+(a.t==='Cold wallet'?' (wallet)':''),accVal(a)]).sort((a,b)=>b[1]-a[1]);const cm=Math.max(1,...cx.map(x=>x[1]));const ct=sum(cx,x=>x[1]);
 $('cxBars').innerHTML=cx.length?cx.map(([n,v])=>`<div class="hb"><span>${esc(n)}</span><div class="tr"><i style="width:${v/cm*100}%;background:var(--pink)"></i></div><span class="num">${f(v)}</span></div>`).join('')+`<p class="mut" style="font-size:13px;margin-bottom:0">Samen ${f(ct)} · ${assets()?Math.round(ct/assets()*100):0}% van je bezit</p>`:'<p class="mut">Nog geen crypto.</p>';
 if(document.activeElement?.dataset?.px==null&&document.activeElement?.dataset?.spx==null)rPx()}
/* ---------- prognose ---------- */
function rPrognose(){const P=S.proj;[['pS','s'],['pM','m'],['pR','r'],['pI','i'],['pY','y']].forEach(([id,k])=>{if(document.activeElement!==$(id))$(id).value=P[k]===''||P[k]==null?'':String(P[k]).replace('.',',')});uPrognose()}
const invested=()=>sum(S.acc.filter(a=>own(a)&&(HOLD_T.includes(a.t)||a.t==='Pensioensparen')),accVal);
function sim(s,m,r,y){const out=[[0,s,s]];let v=s,inl=s;for(let k=1;k<=y*12;k++){v=v*(1+r/1200)+m;inl+=m;if(k%12===0)out.push([k/12,v,inl])}return out}
function uPrognose(){
 const P=S.proj,s=P.s===''?invested():+P.s,m=P.m===''?goalTot():+P.m,r=+P.r||0,inf=+P.i||0,y=Math.min(60,Math.max(1,+P.y||20));
 $('pS').placeholder=String(Math.round(invested()));$('pM').placeholder=String(Math.round(goalTot()));
 const d=sim(s,m,r,y),L=d[d.length-1],real=L[1]/Math.pow(1+inf/100,y);
 $('pKpi').innerHTML=[['Waarde na '+y+' jaar',f(L[1]),''],['In euro van vandaag',f(real),`bij ${String(inf).replace('.',',')}% inflatie`],['Totale inleg',f(L[2]),''],['Waarvan groei',f(L[1]-L[2]),L[1]?Math.round((L[1]-L[2])/L[1]*100)+'% van de waarde':'']].map(([a,b,c])=>`<div><span>${a}</span><b>${b}</b><small>${c}</small></div>`).join('');
 lineChart($('pChart'),[{pts:d.map(x=>[x[0],x[1]]),c:'#8fd3ff',fill:1,dot:1},{pts:d.map(x=>[x[0],x[1]/Math.pow(1+inf/100,x[0])]),c:'#4f8fc0'},{pts:d.map(x=>[x[0],x[2]]),c:'#ff5c8a'}],{labels:d.map(x=>x[0]?x[0]+' j':'nu')});
 const pl=plan(),yearly=(pl.vast+pl.var)*12,target=yearly*25;
 let k=0,v=s;if(target>0)while(v<target&&k<720){v=v*(1+r/1200)+m;k++}
 $('pFire').innerHTML=`<p style="margin-top:0">Met je huidige budget van ${f(yearly)} per jaar ligt je doelbedrag rond <b>${f(target)}</b> (25 × je jaaruitgaven).</p><p class="mut" style="margin-bottom:0">${target<=0?'Vul eerst je budget in.':k>=720?'Met deze inleg en dit rendement haal je dat niet binnen 60 jaar.':`Met ${f(m)} per maand en ${String(r).replace('.',',')}% rendement zou je dat bedrag halen rond ${inMonths(k)} — zonder rekening te houden met inflatie of belastingen.`}</p>`;
}

/* ---------- instellingen ---------- */
function payTx(p){const pn=p.n&&p.n.trim().length>=3?p.n.trim().toLowerCase():'';return S.tx.filter(t=>{if(t.c==='tr')return false;const ib=t.x?.['IBAN tegenpartij']||t.cp;if(p.nr&&ib&&findAcc(ib,[p]))return true;return pn&&(String(t.n||'').toLowerCase().includes(pn)||String(t.x?.['Tegenpartij']||'').toLowerCase().includes(pn))})}
function payStat(p){const L=payTx(p);if(!L.length)return'nog geen verrichtingen gevonden';const y=String(new Date().getFullYear()),Y=L.filter(t=>t.d.startsWith(y));const out=L.filter(t=>+t.a<0).length,inn=L.length-out;const rol=out&&inn?'begunstigde en opdrachtgever':inn?'opdrachtgever':'begunstigde';const last=L.map(t=>t.d).sort().pop();return`${rol} · ${L.length} verrichting${L.length===1?'':'en'}${Y.length?` · dit jaar ${f2(sum(Y,t=>+t.a))}`:''} · laatst ${dLbl(last)}`}
function rPay(){const q=($('payQ')?.value||'').trim().toLowerCase(),qd=q.replace(/\s/g,'');const L=S.pay.filter(x=>!q||String(x.n||'').toLowerCase().includes(q)||(qd&&ibanN(x.nr||'').toLowerCase().includes(qd))).sort((a,b)=>String(a.n||'').localeCompare(String(b.n||''),'nl'));if($('payCnt'))$('payCnt').textContent=S.pay.length?`${S.pay.length} in je lijst${q?`, ${L.length} gevonden`:''}`:'';$('L-pay').innerHTML=L.map(x=>`<div class="row r-pay">${txt('pay',x,'n','Naam van de begunstigde','Naam, bv. Elektrabel')}<input aria-label="IBAN of rekeningnummer van de begunstigde" title="IBAN of rekeningnummer" data-k="pay" data-id="${x.id}" data-f="nr" value="${esc(x.nr||'')}" placeholder="IBAN, optioneel" autocomplete="off" spellcheck="false">${sel('pay',x,'c',[['','Geen vaste categorie'],...catOpts(true).filter(([v])=>v&&v!=='tr')],'Categorie')}${del('pay',x)}<div class="note"><small id="nrh-${x.id}" class="hint">${nrHint(x)}</small>${x.nr?' · ':''}<small class="hint">${esc(payStat(x))}</small></div></div>`).join('')||'<p class="mut" style="font-size:14px">Nog geen begunstigden.</p>'}
function paySug(){const pool=S.acc.filter(a=>!HOLD_T.includes(a.t)),G={};
 S.tx.forEach(t=>{if(t.c==='tr'||t.c==='set'||!t.n)return;const cp=ibanOk(t.x?.['IBAN tegenpartij']||'')?t.x['IBAN tegenpartij']:t.cp;const nm=t.x?.['Tegenpartij']&&okName(t.x['Tegenpartij'])?t.x['Tegenpartij']:t.n;if(payOf(nm,cp?[cp]:[]))return;const key=cp?'i:'+ibanN(cp):'n:'+normN(nm);if(key==='n:'||key.length<5)return;if(cp&&findAcc(cp,pool))return;(G[key]=G[key]||[]).push({...t,n:nm})});
 return Object.entries(G).filter(([k,L])=>k.startsWith('i:')?L.length>=1:L.length>=3).map(([k,L])=>{const nm={},cs={};L.forEach(t=>{const b=String(t.n).split(' · ')[0].replace(/\s+\d[\d\s/.-]*$/,'').trim().slice(0,40);nm[b]=(nm[b]||0)+1;if(t.c&&t.c!=='inc'||+t.a>0&&t.c)cs[t.c]=(cs[t.c]||0)+1});
  const top=o=>Object.entries(o).sort((a,b)=>b[1]-a[1])[0]?.[0]||'';return{n:top(nm),nr:k.startsWith('i:')?ibanFmt(k.slice(2)):'',c:top(cs),k:L.length,s:sum(L,t=>+t.a)}}).filter(x=>x.n).sort((a,b)=>!!b.nr-!!a.nr||b.k-a.k).slice(0,60)}
let PS=[];
function rPaySug(){PS=paySug();$('paySug').innerHTML=PS.length?`<p class="mut" style="font-size:13px">Vaak terugkerend en nog geen begunstigde. Tik op + om toe te voegen; naam en categorie kun je daarna aanpassen.</p><div class="btns" style="margin:4px 0 8px"><button class="btn ghost" id="psAll">Alle ${PS.length} toevoegen</button></div>`+PS.map((x,i)=>`<div class="hb" style="grid-template-columns:minmax(0,1fr) auto 44px"><span>${esc(x.n)}<br><small class="mut">${x.nr?esc(x.nr)+' · ':''}${x.k}× · ${esc(f2(x.s))}${x.c?' · '+esc(catName(x.c)):''}</small></span><span></span><button class="add" data-psa="${i}" aria-label="Voeg ${esc(x.n)} toe" style="margin:0">+</button></div>`).join(''):'<p class="mut" style="font-size:14px">Geen nieuwe voorstellen. Importeer afschriften met een kolom tegenrekening om begunstigden op IBAN te vinden.</p>'}
function ruleStd(x){return!xHasAct(x)&&(x.min===''||x.min==null)&&(x.max===''||x.max==null)&&CRULES.some(([k])=>k===String(x.k||'').toLowerCase())}
function ruleList(){const q=($('rulQ')?.value||'').trim().toLowerCase(),all=$('rulAll')?.checked;const L=S.rules.filter(x=>q?(String(x.k||'').toLowerCase().includes(q)||catName(x.c).toLowerCase().includes(q)):(all||!ruleStd(x)));const n=S.rules.filter(ruleStd).length;if($('rulCnt'))$('rulCnt').textContent=`${S.rules.length-n} eigen regel${S.rules.length-n===1?'':'s'} · ${n} standaardregels${q?` · ${L.length} gevonden`:all?'':' (verborgen)'}`;return L.slice(0,q||all?300:200)}
function rInst(){rPay();$('L-rules').innerHTML=ruleList().map(x=>`<div class="row r-rule">${txt('rules',x,'k','Woord in de omschrijving','woord, bv. colruyt')}${nr('rules',x,'min','Vanaf bedrag','€ vanaf')}${nr('rules',x,'max','Tot bedrag','€ tot')}${sel('rules',x,'c',catOpts(true),'Categorie')}${del('rules',x)}<details class="note" style="grid-column:1/-1"${xHasAct(x)?' open':''}><summary class="mut" style="cursor:pointer;font-size:13px">Acties${xHasAct(x)?' ✓':''}: hernoemen, label, notitie, opsplitsen</summary><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:6px;margin-top:6px">${txt('rules',x,'rn','Nieuwe naam','hernoemen naar…')}${txt('rules',x,'tg','Labels','labels, bv. auto')}${txt('rules',x,'nt','Notitie','notitie toevoegen')}${sel('rules',x,'s2',[['','Niet opsplitsen'],...catOpts(false).filter(o=>o[0])],'Deel naar categorie')}${nr('rules',x,'p2','Percentage naar die categorie','% bv. 20')}</div></details></div>`).join('');
 if(typeof rNt==='function')rNt();if(typeof rAuto==='function')rAuto();$('cSd').value=sd();$('pinMin').value=S.cfg.lm||5;const on=!!S.cfg.pin;$('pinTxt').textContent=on?'Pincode staat aan. De app vergrendelt bij openen en na een tijd zonder gebruik.':'Een pincode houdt meekijkers buiten op je gsm of tablet. Je gegevens zelf zijn al beschermd door je Claude-login.';$('pinOff').hidden=!on;$('pinSet').textContent=on?'Pincode wijzigen':'Pincode instellen'}

/* ---------- gedeeld ---------- */
const pn=()=>S.cfg.pn||'Partner';
function applyPn(){document.querySelectorAll('.pn').forEach(e=>e.textContent=e.tagName==='OPTION'?pn():pn())}
function shareBal(){let b=0;S.tx.forEach(t=>{if(t.sh){const a=Math.abs(+t.a||0),p=(+t.sh.p||0)/100;b+=t.sh.by==='p'?-a*(1-p):a*p}else if(t.c==='set')b-=+t.a||0});return Math.round(b*100)/100}
function rShared(){
 if(document.activeElement!==$('shName'))$('shName').value=S.cfg.pn||'';if(document.activeElement!==$('shDef'))$('shDef').value=S.cfg.sp??50;
 const b=shareBal();$('shHead').innerHTML=Math.abs(b)<0.01?'Jullie staan quitte':b>0?`${esc(pn())} is je <em>${f2(b)}</em> verschuldigd`:`Je bent ${esc(pn())} <em class="neg">${f2(-b)}</em> verschuldigd`;
 $('shSettle').hidden=Math.abs(b)<0.01;
 const L=S.tx.filter(t=>t.sh||t.c==='set').sort((a,b)=>a.d<b.d?1:-1).slice(0,40);
 $('shL').innerHTML=L.map(t=>{if(t.c==='set')return`<li><span>${esc(dLbl(t.d))} · Verrekening</span><b class="num">${f2(t.a)}</b></li>`;const a=Math.abs(+t.a),p=(+t.sh.p||0)/100;const d=t.sh.by==='p'?-a*(1-p):a*p;
  return`<li data-tx="${t.id}" style="cursor:pointer"><span>${esc(dLbl(t.d))} · ${esc(t.n||catName(t.c))}<br><small class="mut">${f2(a)} betaald door ${t.sh.by==='p'?esc(pn()):'jou'} · ${Math.round(p*100)}% voor ${esc(pn())}</small></span><b class="num ${d<0?'neg':''}">${d>=0?'+':''}${f2(d)}</b></li>`}).join('')||'<li class="mut">Nog geen gedeelde verrichtingen.</li>'}

/* ---------- archief ---------- */
function rDocs(){
 $('L-docs').innerHTML=S.docs.map(x=>{const n=x.e?Math.round((pd(x.e)-pd(today()))/864e5):null;
  return`<div class="row r-doc">${txt('docs',x,'n','Titel','bv. Autoverzekering')}${sel('docs',x,'t',DOCT.map(t=>[t,t]),'Soort')}${txt('docs',x,'p','Leverancier','bv. AG Insurance')}${dt('docs',x,'e','Einddatum')}${nr('docs',x,'a','Bedrag','€ per jaar')}${del('docs',x)}
  <div class="note" style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-top:0">${x.r?`<a href="/_blob/${esc(x.r)}" target="_blank" rel="noopener" style="color:var(--sky)">Bestand openen</a>`:''}${assetsNs?`<button class="btn ghost" data-docf="${x.id}" style="min-height:36px;padding:4px 12px">${x.r?'Ander bestand':'Bestand toevoegen'}</button>`:''}${n==null?'':n<0?`<span>Verlopen sinds ${esc(dLbl(x.e))}</span>`:n<=60?`<span class="neg">Loopt af over ${n} dagen</span>`:`<span>Nog ${n} dagen</span>`}</div></div>`}).join('')||'<p class="mut">Nog geen documenten.</p>'}
let docTarget=null;
$('docFile').addEventListener('change',async e=>{const file=e.target.files[0];e.target.value='';const d=S.docs.find(x=>x.id===docTarget);if(!file||!d||!assetsNs)return;toast('Bestand opslaan…');try{const r=await assetsNs.upload(file);d.r=r.id;mark('docs');rDocs();toast('Bestand bewaard')}catch(err){toast(err?.code==='unsupported_type'?String(err.message||'Dit bestandstype kan niet'):'Opslaan mislukt')}});

/* ---------- cashflow ---------- */
function cashEvents(days){
 const t0=pd(today()),end=new Date(t0);end.setDate(end.getDate()+days);const ev=[];const k=1+(+S.cfg.cp||0)/100;
 const monthly=(day,a,n,kind)=>{if(!a)return;const d=new Date(t0.getFullYear(),t0.getMonth(),1);for(let g=0;g<8;g++){const last=new Date(d.getFullYear(),d.getMonth()+1,0).getDate();const x=new Date(d.getFullYear(),d.getMonth(),Math.min(day,last));if(x>t0&&x<=end)ev.push({d:x,a,n,k:kind});d.setMonth(d.getMonth()+1)}};
 S.inc.forEach(i=>monthly(parseInt(i.dag)||25,(+i.a||0)*k,i.n||'Inkomen','in'));
 S.debt.filter(x=>+x.s>0).forEach(x=>monthly(parseInt(x.dag)||1,-(+x.m||0),x.n||'Lening','debt'));
 monthly(sd(),-goalTot(),'Spaar- en beleggingsinleg','sav');
 S.cats.filter(c=>c.g==='vast'&&!c.auto).forEach(c=>monthly(1,-(+c.b||0),c.n,'vast'));
 payments(days).forEach(p=>{if(p.d>t0)ev.push({d:p.d,a:-(+p.s.a||0),n:p.s.n,k:'sub'})});
 S.scen.forEach(s=>{const d=s.d&&pd(s.d);if(d&&d>t0&&d<=end&&+s.a)ev.push({d,a:+s.a,n:s.n||'Scenario',k:'scen'})});
 return ev.sort((a,b)=>a.d-b.d)}
function rCash(){$('L-scen').innerHTML=S.scen.map(x=>`<div class="row r-sc">${txt('scen',x,'n','Omschrijving','bv. Vakantie')}${nr('scen',x,'a','Bedrag','€ (min = uitgave)')}${dt('scen',x,'d','Datum')}${del('scen',x)}</div>`).join('');
 [['cfS','cs'],['cfP','cp']].forEach(([id,k])=>{if(document.activeElement!==$(id))$(id).value=S.cfg[k]===''?'':String(S.cfg[k]).replace('.',',')});$('cfN').value=String(S.cfg.cn||90);uCash()}
function uCash(){
 const auto=sum(S.acc.filter(a=>own(a)&&a.t==='Zichtrekening'),accVal);$('cfS').placeholder=String(Math.round(auto));
 const start=S.cfg.cs===''?auto:+S.cfg.cs,days=+S.cfg.cn||90,ev=cashEvents(days);
 const varDay=sum(S.cats.filter(c=>c.g==='var'),budOf)*12/365;
 const t0=pd(today()),pts=[],lab=[];let bal=start,lo={v:start,d:t0},ei=0;
 for(let i=0;i<=days;i++){const d=new Date(t0);d.setDate(d.getDate()+i);if(i)bal-=varDay;while(ei<ev.length&&ev[ei].d<=d){bal+=ev[ei].a;ei++}pts.push([i,bal]);lab.push(d.toLocaleDateString('nl-BE',{day:'numeric',month:'short'}));if(bal<lo.v)lo={v:bal,d}}
 $('cfK').innerHTML=[['Saldo nu',f(start),S.cfg.cs===''?'som van je zichtrekeningen':'zelf ingevuld'],['Laagste punt',f(lo.v),lo.d.toLocaleDateString('nl-BE',{day:'numeric',month:'long'})],['Na '+days+' dagen',f(bal),(bal-start>=0?'+':'')+f(bal-start)]].map(([a,b,c],i)=>`<div><span>${a}</span><b class="${i&&(i===1?lo.v:bal)<0?'neg':''}">${b}</b><small>${esc(c)}</small></div>`).join('');
 lineChart($('cfChart'),[{pts,c:lo.v<0?'#ff5c8a':'#8fd3ff',fill:1,dot:1}],{labels:lab});
 $('cfL').innerHTML=ev.slice(0,25).map(e=>`<li><span>${esc(e.d.toLocaleDateString('nl-BE',{day:'numeric',month:'short'}))} · ${esc(e.n)}</span><b class="num ${e.a>0?'':'mut'}">${e.a>0?'+':''}${f(e.a)}</b></li>`).join('')+`<li class="mut" style="font-size:13px">Daarnaast ${f(varDay)} per dag aan variabele uitgaven.</li>`}

/* ---------- analyse ---------- */
function anMonths(){const v=$('anP').value,c=curPer();if(v==='y'){const y=c.slice(0,4),out=[];for(let m=y+'-01';m<=c;m=addM(m,1))out.push(m);return out}return[...Array(+v)].map((_,i)=>addM(c,i-(+v)+1))}
function rAnalyse(){
 const ms=anMonths(),st=ms.map(m=>({m,...monthStats(m)}));const by={},bs={};st.forEach(s=>{for(const k in s.by){if(catG(k)==='spaar')continue;if(cat(k)?.p&&cat(cat(k).p))bs[k]=(bs[k]||0)+s.by[k];else by[k]=(by[k]||0)+s.by[k]}});
 const tot=sum(Object.values(by),v=>Math.max(v,0)),inc=sum(st,s=>s.inc),exp=sum(st,s=>s.exp),sav=sum(st,s=>s.sav);
 $('anK').innerHTML=[['Uitgaven',f(exp),f(exp/ms.length)+' per maand'],['Inkomsten',f(inc),f(inc/ms.length)+' per maand'],['Gespaard en belegd',f(sav),inc?Math.round(sav/inc*100)+'% van je inkomen':''],['Over',f(inc-exp-sav),'']].map(([a,b,c])=>`<div><span>${a}</span><b>${b}</b><small>${esc(c)}</small></div>`).join('');
 const rows=Object.entries(by).filter(([,v])=>v>0).sort((a,b)=>b[1]-a[1]);let ang=-Math.PI/2,g='';
 rows.forEach(([k,v])=>{const a=v/tot*Math.PI*2;if(a>=Math.PI*2-1e-6){g+=`<circle cx="100" cy="100" r="70" fill="none" stroke="${catCol(k)}" stroke-width="34"/>`;return}const x1=100+70*Math.cos(ang),y1=100+70*Math.sin(ang);ang+=a;const x2=100+70*Math.cos(ang),y2=100+70*Math.sin(ang);g+=`<path d="M${x1.toFixed(2)} ${y1.toFixed(2)} A70 70 0 ${a>Math.PI?1:0} 1 ${x2.toFixed(2)} ${y2.toFixed(2)}" fill="none" stroke="${catCol(k)}" stroke-width="34"/>`});
 $('anD').innerHTML=(g||'<circle cx="100" cy="100" r="70" fill="none" stroke="#143a63" stroke-width="34"/>')+`<text x="100" y="96" text-anchor="middle" style="fill:#fff;font-size:20px">${esc(f(tot))}</text><text x="100" y="116" text-anchor="middle">totaal</text>`;
 $('anL').innerHTML=rows.map(([k,v])=>`<div><span style="--c:${catCol(k)}">${esc(catName(k))}</span><span class="num">${f(v)} · ${Math.round(v/tot*100)}%</span></div>`+Object.entries(bs).filter(([s,x])=>cat(s).p===k&&x>0).sort((a,b)=>b[1]-a[1]).map(([s,x])=>`<div style="padding-left:22px;font-size:13px"><span class="mut">↳ ${esc(cat(s).n)}</span><span class="num mut">${f(x)} · ${Math.round(x/v*100)}%</span></div>`).join('')).join('')||'<p class="mut">Geen uitgaven in deze periode.</p>';
 const opts=rows.flatMap(([k])=>[k,...Object.keys(bs).filter(s=>cat(s).p===k&&bs[s]>0)]);const sel0=$('anC').value;$('anC').innerHTML=opts.map(k=>`<option value="${esc(k)}">${cat(k)?.p?'\u00a0\u00a0\u00a0↳ '+esc(cat(k).n):esc(catName(k))}</option>`).join('');if(opts.includes(sel0))$('anC').value=sel0;
 const ck=$('anC').value,vals=st.map(s=>s.by[ck]||0),mx=Math.max(1,...vals),bud=cat(ck)?budOf(cat(ck)):0;
 $('anT').innerHTML=st.map((s,i)=>`<div><small class="num">${f(vals[i])}</small><div class="pr"><i style="height:${vals[i]/mx*100}%;width:min(28px,60%);background:${vals[i]>bud&&bud?'var(--pink)':'var(--sky)'}"></i></div><small>${esc(mLbl(s.m,{month:'short'}))}</small></div>`).join('');
 const top={},[s0]=per(ms[0]),[,e0]=per(ms[ms.length-1]);S.tx.filter(t=>t.d>=s0&&t.d<e0).forEach(t=>parts(t).forEach(q=>{if(q.a<0&&catG(q.c)!=='spaar'){const k=String(t.n||'Zonder omschrijving').trim();top[k]=(top[k]||0)-q.a}}));
 const tr=Object.entries(top).sort((a,b)=>b[1]-a[1]).slice(0,10),tm=Math.max(1,...tr.map(x=>x[1]));
 $('anTop').innerHTML=tr.map(([n,v])=>`<div class="hb"><span>${esc(n)}</span><div class="tr"><i style="width:${v/tm*100}%"></i></div><span class="num">${f(v)}</span></div>`).join('')||'<p class="mut">Geen uitgaven.</p>';
 $('anM').innerHTML='<tr><th>Maand</th><th class="num">In</th><th class="num">Uit</th><th class="num">Gespaard</th><th class="num">Over</th></tr>'+st.slice().reverse().map(s=>{const o=s.inc-s.exp-s.sav;return`<tr><td>${esc(mLbl(s.m,{month:'short',year:'numeric'}))}</td><td class="num">${f(s.inc)}</td><td class="num">${f(s.exp)}</td><td class="num">${f(s.sav)}</td><td class="num ${o<0?'neg':''}">${f(o)}</td></tr>`}).join('')}
$('anP').onchange=rAnalyse;$('anC').onchange=rAnalyse;

/* ---------- abonnementen herkennen ---------- */
const normKey=n=>String(n||'').toLowerCase().replace(/[0-9]+/g,' ').replace(/[^a-zà-ÿ& ]+/g,' ').trim().split(/\s+/).filter(w=>w.length>1).slice(0,3).join(' ');
function detectSubs(){const from=addM(ym(new Date()),-12)+'-01',G={};
 S.tx.filter(t=>t.d>=from&&+t.a<0&&t.c!=='tr'&&t.c!=='set'&&t.c!=='inc'&&(!t.c||t.c==='ov'||t.c==='sub'||catG(t.c)==='var')).forEach(t=>{if(nbOwn(t))return;const k=nbKey(t);if(k)(G[k]=G[k]||[]).push(t)});
 const subWords=S.sub.map(s=>String(s.n).toLowerCase().split(/\s+/).filter(w=>w.length>=4));
 return Object.entries(G).map(([k,L])=>{const months=new Set(L.map(t=>t.d.slice(0,7)));if(months.size<3)return null;const am=L.map(t=>Math.abs(+t.a)).sort((a,b)=>a-b),med=am[am.length>>1];if(am.filter(a=>Math.abs(a-med)<=med*.15).length<3)return null;
  const ks=[...new Set([k,...L.map(t=>normKey(t.n))])];/* ook wat je vroeger onder de oude naam wegklikte */if(ks.some(x=>x&&S.cfg.ign.includes(x))||subWords.some(ws=>ws.some(w=>k.includes(w))))return null;const last=L.reduce((a,t)=>t.d>a.d?t:a);const nx=pd(last.d);nx.setMonth(nx.getMonth()+1);{const cap=titleOf(last);var nmL=cap===cap.toLowerCase()?cap.replace(/(^|\s)\p{L}/gu,m=>m.toUpperCase()):cap}return{k,ks,n:nmL,a:Math.round(med*100)/100,nx:ymd(nx),c:months.size}}).filter(Boolean).sort((a,b)=>b.a-a.a)}
function rDetect(){const L=detectSubs();$('sDet').innerHTML=L.map(s=>`<div class="hb" style="grid-template-columns:minmax(0,1fr) auto auto"><span>${esc(s.n)}<br><small class="mut">${s.c} maanden · ±${f2(s.a)}</small></span><button class="btn ghost" data-dadd="${esc(s.k)}" style="min-height:36px;padding:4px 10px">Toevoegen</button><button class="del" data-dign="${esc(s.k)}" aria-label="Negeren">×</button></div>`).join('')||'<p class="mut">Niets nieuws gevonden.</p>'}

/* ---------- formulier: splitsen en delen ---------- */
let spRows=[];
function rSp(){const on=$('fSpOn').checked;$('fSp').hidden=!on;if(!on)return;if(!spRows.length)spRows=[{c:$('fC').value||'',a:''},{c:'',a:''}];
 $('fSpRows').innerHTML=spRows.map((r,i)=>`<div class="r-sp"><select data-spi="${i}" data-spf="c" aria-label="Categorie deel ${i+1}">${catOpts(false).map(([v,l])=>`<option value="${esc(v)}"${v===r.c?' selected':''}>${esc(l)}</option>`).join('')}</select><input class="num" inputmode="decimal" data-spi="${i}" data-spf="a" aria-label="Bedrag deel ${i+1}" value="${r.a===''?'':esc(String(r.a).replace('.',','))}" placeholder="0,00"><button type="button" class="del" data-spdel="${i}" aria-label="Verwijder deel">×</button></div>`).join('');uSp()}
function uSp(){const tot=Math.abs(+num($('fA').value)||0),s=sum(spRows,r=>r.a),rest=Math.round((tot-s)*100)/100;$('fSpRest').textContent=rest===0?'Verdeling klopt':rest>0?`Nog ${f2(rest)} te verdelen`:`${f2(-rest)} te veel`;$('fSpRest').style.color=rest===0?'var(--sky)':'var(--pink)'}
$('fSpOn').onchange=rSp;$('fShOn').onchange=()=>{$('fSh').hidden=!$('fShOn').checked};
$('fSpAdd').onclick=()=>{const tot=Math.abs(+num($('fA').value)||0),rest=Math.round((tot-sum(spRows,r=>r.a))*100)/100;spRows.push({c:'',a:rest>0?rest:''});rSp()};
$('fSp').addEventListener('input',e=>{const i=e.target.dataset.spi;if(i==null)return;spRows[i][e.target.dataset.spf]=e.target.dataset.spf==='a'?num(e.target.value):e.target.value;uSp()});
$('fSp').addEventListener('change',e=>{const i=e.target.dataset.spi;if(i!=null&&e.target.dataset.spf==='c')spRows[i].c=e.target.value});
$('fSp').addEventListener('click',e=>{const d=e.target.closest('[data-spdel]');if(d){spRows.splice(+d.dataset.spdel,1);rSp()}});
$('fA').addEventListener('input',()=>{if($('fSpOn').checked)uSp()});
$('fA').addEventListener('change',()=>{const cv=calc($('fA').value);if(cv!=null){$('fA').value=String(Math.abs(cv)).replace('.',',');toast('Uitgerekend: '+f2(Math.abs(cv)))}const v=numIn($('fA').value);if(v!==''&&Math.abs(v)>=1000)$('fA').value=String(Math.abs(v)).replace('.',',')});

/* ---------- pincode ---------- */
async function hash(s){const b=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s));return[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('')}
let lastAct=Date.now(),locked=false,recMode=false;
function lockNow(){if(!S.cfg.pin)return;locked=true;recMode=false;$('lock').hidden=false;{let cb=false;try{cb=!!(window.MF_APK&&S.cfg.bio&&window.Android.canBio())}catch(e){}$('lkBio').hidden=!cb;if(cb)setTimeout(()=>{try{window.Android.authBio()}catch(e){}},300)}$('lkMsg').textContent='Voer je pincode in';$('lkIn').value='';$('lkIn').setAttribute('inputmode','numeric');setTimeout(()=>$('lkIn').focus(),50)}
async function tryUnlock(){const v=$('lkIn').value.trim();if(!v)return;const ok=recMode?(await hash(S.cfg.salt+'rec'+v.toUpperCase()))===S.cfg.rec:(await hash(S.cfg.salt+v))===S.cfg.pin;
 if(ok){locked=false;$('lock').hidden=true;lastAct=Date.now();if(typeof shareQ!=='undefined'&&shareQ){const f=shareQ;shareQ=null;setTimeout(()=>routeShare(f),50)}if(recMode){S.cfg.pin='';S.cfg.rec='';mark('cfg');toast('Pincode uitgezet — stel eventueel een nieuwe in');location.hash='instellingen'}}else{$('lkMsg').textContent=recMode?'Onjuiste herstelcode':'Onjuiste pincode';$('lkIn').value=''}}
$('lkGo').onclick=tryUnlock;$('lkIn').addEventListener('keydown',e=>{if(e.key==='Enter')tryUnlock()});
$('lkRec').onclick=()=>{recMode=true;$('lkMsg').textContent='Voer de herstelcode in die je kreeg bij het instellen';$('lkIn').value='';$('lkIn').setAttribute('inputmode','text');$('lkIn').focus()};
['pointerdown','keydown'].forEach(ev=>document.addEventListener(ev,()=>{if(!locked)lastAct=Date.now()},{passive:true}));
setInterval(()=>{if(!locked&&S.cfg.pin&&Date.now()-lastAct>(+S.cfg.lm||5)*60000)lockNow()},15000);
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&!locked&&S.cfg.pin&&Date.now()-lastAct>(+S.cfg.lm||5)*60000)lockNow()});
$('pinSet').onclick=async()=>{const v=$('pinNew').value.trim();if(!/^\d{4,8}$/.test(v)){toast('Kies 4 tot 8 cijfers');return}
 const salt=crypto.getRandomValues(new Uint32Array(2)).join('-'),rc=[...crypto.getRandomValues(new Uint8Array(5))].map(b=>'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[b%32]).join('')+'-'+[...crypto.getRandomValues(new Uint8Array(5))].map(b=>'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[b%32]).join('');
 S.cfg.salt=salt;S.cfg.pin=await hash(salt+v);S.cfg.rec=await hash(salt+'rec'+rc);mark('cfg');$('pinNew').value='';rInst();
 $('pinRec').textContent=`Je herstelcode: ${rc} — schrijf ze op. Ze wordt maar één keer getoond.`;toast('Pincode ingesteld')};
$('pinOff').onclick=e=>twice(e.currentTarget,'Pincode uitzetten',()=>{S.cfg.pin='';S.cfg.rec='';mark('cfg');$('pinRec').textContent='';rInst();toast('Pincode uitgezet')});

/* ---------- agenda en Excel ---------- */
$('bIcs').onclick=()=>{const L=S.sub.filter(s=>s.nx&&+s.a);if(!L.length){toast('Vul eerst een volgende betaaldatum in');return}
 const icsEsc=s=>String(s).replace(/[\\;,]/g,m=>'\\'+m).replace(/\n/g,' ');const st=new Date().toISOString().replace(/[-:]/g,'').slice(0,15)+'Z';
 const rr={m:'FREQ=MONTHLY',k:'FREQ=MONTHLY;INTERVAL=3',j:'FREQ=YEARLY',w:'FREQ=WEEKLY'};
 const ev=L.filter(s=>nextPay(s)).map(s=>{const d=ymd(nextPay(s)).replace(/-/g,'');return['BEGIN:VEVENT','UID:'+s.id+'@mijn-financien','DTSTAMP:'+st,'DTSTART;VALUE=DATE:'+d,'RRULE:'+(rr[s.f]||rr.m)+(s.end?';UNTIL='+s.end.replace(/-/g,''):''),'SUMMARY:'+icsEsc(`${s.n} – ${f2(s.a)}`),'BEGIN:VALARM','ACTION:DISPLAY','DESCRIPTION:'+icsEsc(s.n+' wordt morgen betaald'),'TRIGGER:-P1D','END:VALARM','END:VEVENT'].join('\r\n')});
 dl('abonnementen.ics',['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Mijn financien//NL',...ev,'END:VCALENDAR'].join('\r\n'))};
function loadXlsx(){return new Promise((res,rej)=>{if(window.XLSX)return res(window.XLSX);const s=document.createElement('script');s.src='https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js';s.onload=()=>res(window.XLSX);s.onerror=rej;document.head.appendChild(s)})}
$('bXlsx').onclick=async()=>{toast('Excel-bestand maken…');try{const X=await loadXlsx();const wb=X.utils.book_new();const add=(n,rows)=>X.utils.book_append_sheet(wb,X.utils.aoa_to_sheet(rows),n);
 add('Verrichtingen',[['Datum','Bedrag','Omschrijving','Categorie','Van','Naar','Gedeeld','Gesplitst','Notitie','Tegenpartij','IBAN tegenpartij','Mededeling','Details'],...[...S.tx].sort((a,b)=>a.d<b.d?-1:1).map(t=>[t.d,+t.a,t.n||'',catName(t.c),t.c==='tr'?accName(t.fr):'',t.c==='tr'?accName(t.to):'',t.sh?`${t.sh.p}% ${pn()}, betaald door ${t.sh.by==='p'?pn():'ik'}`:'',t.sp?t.sp.map(s=>catName(s.c)+' '+s.a).join('; '):'',t.nt||'',t.x?.['Tegenpartij']||'',t.x?.['IBAN tegenpartij']||'',t.x?.['Mededeling']||t.x?.['Gestructureerde mededeling']||'',t.x?Object.entries(t.x).filter(([k])=>k!=='Originele tekst').map(([k,v])=>k+': '+v).join(' | '):''])]);
 add('Budget',[['Categorie','Groep','Budget per maand','Besteed '+perLbl(cur)],...S.cats.map(c=>[catName(c.id),GRP[catG(c.id)]||'',c.p?'':budOf(c),monthStats(cur).by[c.id]||0])]);
 add('Vaste kosten',[['Naam','Bedrag','Frequentie','Per maand','Volgende betaling','Abonnement','Einddatum'],...S.sub.map(s=>[s.n,+s.a||0,(FR[s.f]||FR.m)[0],subM(s),s.nx&&nextPay(s)?ymd(nextPay(s)):'',vkAbo(s)?'Ja':'Neen',s.end||''])]);
 add('Vermogen',[['Rekening','Soort','Waarde','Ingelegd'],...S.acc.map(a=>[a.n,TLBL(a.t),accVal(a),+a.in||'']),...S.debt.map(d=>[d.n,'Schuld',-(+d.s||0),''])]);
 add('Doelen',[['Doel','Doelbedrag','Nu','Per maand','Streefdatum'],...S.goal.map(g=>[g.n,+g.d||0,+g.h||0,+g.m||0,g.by||''])]);
 add('Archief',[['Titel','Soort','Leverancier','Einddatum','Bedrag'],...S.docs.map(d=>[d.n,d.t,d.p,d.e,+d.a||''])]);
 const out=X.write(wb,{type:'array',bookType:'xlsx'});await dl(`financien-${today()}.xlsx`,new Blob([out],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}),'Excel kan hier niet gedownload worden; gebruik de CSV- of back-upknop.')}catch(e){toast('Excel maken lukte niet')}};

/* ---------- render ---------- */
const R={belasting:rBelasting,beleggingen:rBel,overzicht:rOverzicht,verrichtingen:rVerrichtingen,budget:rBudget,cashflow:()=>{rCash();try{rPrognose()}catch(e){console.warn(e)}},analyse:rAnalyse,bonnetjes:rBon,loon:rLoon,gedeeld:rShared,archief:rDocs,abonnementen:rAbon,doelen:rDoelen,schulden:rSchulden,vermogen:rVermogen,instellingen:rInst,planner:rPlanner,inzichten:rInz,opschonen:rClean,datahub:()=>{try{rHub()}catch(e){console.warn(e)}}};
{const w=(k,fn)=>{const o=R[k];R[k]=()=>{o();try{fn()}catch(e){console.warn(e)}}};w('bonnetjes',rBonX);w('loon',rLoonX);w('beleggingen',rBelX);w('belasting',rTaxX);w('instellingen',rCatStyle);w('archief',rDocsAll)}
const U={belasting:uBelasting,beleggingen:()=>{uBel();uDca()},cashflow:()=>{uCash();try{uPrognose()}catch(e){}},archief:()=>{},gedeeld:rShared,budget:uBudget,abonnementen:uAbon,doelen:uDoelen,schulden:uSchulden,vermogen:uVermogen,prognose:uPrognose,overzicht:rOverzicht};
let view='overzicht';
const vLbl=k=>(VIEWS.find(v=>v[0]===k)||[,k])[1];const grpOf=v=>NAVG.find(g=>g[2].includes(v))||NAVG[0];const lastIn={};
$('tabs').innerHTML=NAVG.map(([k,l,vs,ic],i)=>(i===2?'<button class="navadd" id="navAdd" aria-label="Nieuwe verrichting">+</button>':'')+`<a href="#${vs[0]}" data-g="${k}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${ic}"/></svg><span>${l}</span></a>`).join('');
$('tabs').addEventListener('click',e=>{const a=e.target.closest('[data-g]');if(!a)return;const g=NAVG.find(x=>x[0]===a.dataset.g);const to=lastIn[g[0]]||g[2][0];if(to!==g[2][0]){e.preventDefault();location.hash=to}});
function show(){try{xDaily()}catch(e){}if(location.hash==='#prognose'){location.replace('#cashflow');return}const h=location.hash.slice(1);view=R[h]?h:'overzicht';VIEWS.forEach(([k])=>{$('v-'+k).hidden=k!==view});
 const g=grpOf(view);lastIn[g[0]]=view;document.querySelectorAll('#tabs [data-g]').forEach(a=>a.dataset.g===g[0]?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current'));
 $('subNav').hidden=g[2].length<2;if(g[2].length>1){$('subTabs').innerHTML=g[2].map(k=>`<a href="#${k}"${k===view?' aria-current="page"':''}>${esc(vLbl(k))}</a>`).join('');$('subTabs').querySelector('[aria-current]')?.scrollIntoView({inline:'nearest',block:'nearest'})}
 R[view]();$('fab').hidden=false}
const TRW=/overschrijving|overboeking|transfer|virement|naar |van |eigen rekening|spaar|opwaardering|top-?up|storting|instant/i;
function trCands(){const N=S.cfg.trNo||{},pool=S.acc.filter(a=>!HOLD_T.includes(a.t)),A=id=>pool.find(a=>a.id===id);
 const L=S.tx.filter(t=>t.ac&&A(t.ac)&&!(t.sp&&t.sp.length)&&t.c!=='set'&&+t.a&&!(t.pr&&S.tx.some(u=>u.id===t.pr)));
 const pos={};L.forEach(t=>{if(+t.a>0){const k=Math.abs(+t.a).toFixed(2);(pos[k]=pos[k]||[]).push(t)}});
 const ment=(t,a)=>{const s=(String(t.n||'')+' '+Object.values(t.x||{}).join(' ')).toLowerCase(),dg=s.replace(/\D/g,''),nd=a.nr?ibanN(a.nr).replace(/\D/g,''):'';return!!(((a.nrs||[]).some(x=>ibansIn(s).includes(ibanN(x))))||(a.nr&&(ibansIn(s).includes(ibanN(a.nr))||(nd.length>=6&&dg.includes(nd.slice(-6)))))||(a.n&&a.n.length>=4&&s.includes(a.n.toLowerCase()))||(a.inst&&a.inst.length>=4&&s.includes(a.inst.toLowerCase().split(' ')[0])))};
 const spec=t=>t.c&&!['tr','inc','ov',''].includes(t.c)&&catG(t.c)!=='spaar';
 const out=[];L.filter(t=>+t.a<0).forEach(t=>{(pos[Math.abs(+t.a).toFixed(2)]||[]).forEach(u=>{if(u.ac===t.ac||N[t.id+'|'+u.id])return;const dd=Math.abs((pd(u.d)-pd(t.d))/864e5);if(dd>3)return;
  const at=A(t.ac),au=A(u.ac);let sc=0;if(t.c==='tr'||u.c==='tr')sc+=3;if(ment(t,au)||ment(u,at))sc+=2;if(TRW.test(t.n)||TRW.test(u.n)||P_OWN.test(t.n)||P_OWN.test(u.n))sc+=1;if(dd===0)sc+=1;if(spec(t))sc-=2;if(spec(u))sc-=2;
  out.push({t,u,sc,dd,ap:!own(at)||!own(au)})})});return out}
function doLink(t,u,auto){[t,u].forEach(x=>{if(x.c!=='tr'){x.pc=x.c||'';x.c='tr'}x.fr=t.ac;x.to=u.ac;x.adj=false});t.pr=u.id;u.pr=t.id;if(auto){t.al=u.al=1}mark('tx-'+t.d.slice(0,7),'tx-'+u.d.slice(0,7))}
function unLink(t){const u=S.tx.find(x=>x.id===t.pr);[t,u].filter(Boolean).forEach(x=>{delete x.pr;delete x.al;if(x.pc!=null){x.c=x.pc;delete x.pc;delete x.fr;delete x.to;delete x.adj}mark('tx-'+x.d.slice(0,7))});if(u){S.cfg.trNo=S.cfg.trNo||{};const o=+t.a<0?t:u,i=o===t?u:t;S.cfg.trNo[o.id+'|'+i.id]=1;mark('cfg')}}
let trSug=[];
const RFW=/terugbetaling|terugstorting|refund|retour|remboursement|creditnota|credit nota|tegemoetkoming|terug ontvangen|chargeback/i,MUTW=/mutualiteit|ziekenfonds|\bcm\b|christelijke mutualiteit|helan|solidaris|liberale mutualiteit|neutrale ziekenfonds|partena|vnz|ozb|hospitalisatie|dkv|ag insurance/i;
function rfKey(t){const tp=String(t.x?.['Tegenpartij']||'').toLowerCase().trim();return(tp||normN(String(t.n||'').replace(new RegExp(RFW.source,'gi'),' '))).split(' ').slice(0,2).join(' ')}
function rfCands(){const N=S.cfg.rfNo||{},gez=new Set(S.cats.filter(c=>c.id==='gez'||c.p==='gez').map(c=>c.id));
 const pos=S.tx.filter(t=>+t.a>0&&!t.rf&&t.c!=='tr'&&t.c!=='set'&&t.c!=='div'&&!(t.sp&&t.sp.length)),neg=S.tx.filter(t=>+t.a<0&&t.c&&t.c!=='tr'&&t.c!=='set'&&catG(t.c)!=='spaar');
 const out=[],AL={},NT=new Map(),NK=new Map(),NI=new Map();S.tx.forEach(x=>{if(x.rf)AL[x.rf]=(AL[x.rf]||0)+(+x.a||0)});neg.forEach(o=>{NT.set(o,pd(o.d).getTime())});
 const nk=o=>{let v=NK.get(o);if(v===undefined){v=rfKey(o);NK.set(o,v)}return v},ni=o=>{let v=NI.get(o);if(v===undefined){v=ibanN(o.cp||o.x?.['IBAN tegenpartij']||'');NI.set(o,v)}return v};
 pos.forEach(t=>{const txt=String(t.n||'')+' '+Object.values(t.x||{}).join(' '),kw=RFW.test(txt),mut=MUTW.test(txt),k=rfKey(t),ib=ibanN(t.cp||t.x?.['IBAN tegenpartij']||''),tt=pd(t.d).getTime();
  neg.forEach(o=>{const dd=(tt-NT.get(o))/864e5;if(dd<0||dd>(mut?150:90))return;if(N[o.id+'|'+t.id])return;const oa=Math.abs(+o.a),ta=+t.a;if(ta>oa+0.005)return;
   const already=AL[o.id]||0;if(ta+already>oa+0.005)return;
   const same=(k.length>=3&&k===nk(o))||(ib&&ibanOk(ib)&&ni(o)===ib);let sc=0;
   if(same)sc+=2;if(kw)sc+=2;if(Math.abs(ta-oa)<0.005)sc+=1;if(mut&&gez.has(o.c))sc+=2;if(!same&&!(mut&&gez.has(o.c)))return;if(t.c&&t.c!=='inc'&&t.c!==o.c&&!gez.has(o.c))sc-=1;
   out.push({t,o,sc,dd})})});return out}
function doRf(t,o,auto){t.pc=t.pc??(t.c||'');t.rf=o.id;t.c=o.c;if(auto)t.rfa=1;mark('tx-'+t.d.slice(0,7))}
function unRf(t){const o=t.rf;delete t.rf;delete t.rfa;if(t.pc!=null){t.c=t.pc;delete t.pc}S.cfg.rfNo=S.cfg.rfNo||{};if(o)S.cfg.rfNo[o+'|'+t.id]=1;mark('tx-'+t.d.slice(0,7),'cfg')}
let rfSug=[];
function linkRf(){const C=rfCands(),used=new Set();let n=0;const best={};C.forEach(c=>{(best[c.t.id]=best[c.t.id]||[]).push(c)});
 Object.values(best).forEach(L=>{L.sort((a,b)=>b.sc-a.sc||a.dd-b.dd);const c=L[0];if(c.sc>=4&&!(L[1]&&L[1].sc===c.sc)){doRf(c.t,c.o,true);used.add(c.t.id);n++}});
 rfSug=Object.values(best).filter(L=>!used.has(L[0].t.id)).map(L=>L.sort((a,b)=>b.sc-a.sc||a.dd-b.dd)[0]).filter(c=>c.sc>=2).slice(0,30);return n}
function linkTr(){const C=trCands(),used=new Set();let n=0;
 const byT={};C.forEach(c=>{(byT[c.t.id]=byT[c.t.id]||[]).push(c);(byT[c.u.id]=byT[c.u.id]||[]).push(c)});
 C.filter(c=>c.sc>=3&&!c.ap).sort((a,b)=>b.sc-a.sc||a.dd-b.dd).forEach(c=>{if(used.has(c.t.id)||used.has(c.u.id))return;/* een 'rivaal' die een exacte kopie is (zelfde rekening, dag, bedrag en naam) is geen echte keuze: dan mag gekoppeld worden; de kopie verschijnt daarna bij de dubbels */const twin=(x,y)=>x.id!==y.id&&x.ac===y.ac&&x.d===y.d&&+x.a===+y.a&&normN(x.on||x.n)===normN(y.on||y.n);const rivals=[...byT[c.t.id],...byT[c.u.id]].filter(o=>o!==c&&!used.has(o.t.id)&&!used.has(o.u.id)&&o.sc>=c.sc&&o.dd<=c.dd&&!((o.t===c.t||twin(o.t,c.t))&&(o.u===c.u||twin(o.u,c.u))));if(rivals.length)return;used.add(c.t.id);used.add(c.u.id);doLink(c.t,c.u,true);n++});
 {/* elke verrichting maar één keer voorstellen: de beste combinatie eerst */const seen=new Set();trSug=C.filter(c=>!used.has(c.t.id)&&!used.has(c.u.id)&&c.sc>=0).sort((a,b)=>b.sc-a.sc||a.dd-b.dd).filter(c=>{if(seen.has(c.t.id)||seen.has(c.u.id))return false;seen.add(c.t.id);seen.add(c.u.id);return true})}return n}
const trFr=t=>t.fr||(+t.a<0?t.ac:'')||'',trTo=t=>t.to||(+t.a>0?t.ac:'')||'';
function fixNames(){if(S.cfg.tp2)return;S.cfg.tp2=1;const ms=new Set();S.tx.forEach(t=>{if(!t.x||!('Tegenpartij' in t.x))return;const v=t.x['Tegenpartij'];if(okName(v)&&!/referte|uitvoeringsdatum|bankreferentie/i.test(v))return;const c=cleanName(t.x['Originele tekst']||t.n);if(okName(c))t.x['Tegenpartij']=c;else delete t.x['Tegenpartij'];ms.add('tx-'+t.d.slice(0,7))});if(ms.size&&!S.demo)mark(...ms,'cfg')}
function fixTpl(){fixNames();const ms=new Set();S.tx.forEach(t=>{if(P_TPL.test(String(t.n||''))){t.n=fixN(t.n,t.a);if(!t.c||t.c==='inc')t.c='tr';ms.add('tx-'+String(t.d).slice(0,7))}});if(ms.size)mark(...ms)}
function renderAll(){SC.clear();norm();fixTpl();linkTr();linkRf();migCats();learnNrs();applyPn();$('monLbl').textContent=perLbl(cur);syncToday();R[view]()}
function syncToday(){const b=$('mToday');if(b)b.hidden=cur===curPer()}
window.addEventListener('hashchange',()=>{show();window.scrollTo({top:0})});
new ResizeObserver(()=>{if(view==='overzicht')drawNet($('oNet'));if(view==='vermogen')drawNet($('aChart'));if(view==='cashflow'){uCash();try{uPrognose()}catch(e){}}}).observe(document.body);

