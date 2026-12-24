/* ===== hetzelfde uittreksel nooit twee keer inlezen ===== */
const x14H={};
const x14Hex=b=>[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('');
document.addEventListener('change',e=>{if(e.target.id!=='csvFile'||!e.target.files)return;x14Seen=null;if($('x14N'))$('x14N').hidden=true;[...e.target.files].forEach(f=>{x14H[f.name]=f.arrayBuffer().then(b=>crypto.subtle.digest('SHA-256',b)).then(x14Hex).catch(()=>'')})},true);
const x14Known=()=>{const K=new Set(S.cfg.stmts||[]);S.imp.forEach(i=>{if(i.h)K.add('h:'+i.h);(i.nrs||[]).forEach(n=>{if(i.ac&&n)K.add('n:'+i.ac+'|'+n)})});return K};
const x14NrsSeen=(ac,nrs)=>{if(!ac||!nrs||!nrs.length)return false;const K=x14Known();return nrs.every(n=>K.has('n:'+ac+'|'+n))};
let x14Seen=null;
async function x14HashOf(name){try{return await x14H[name]}catch(e){return''}}
/* één bestand: alles als "al ingelezen" markeren */
{const _an=analyse;analyse=function(){const rows=_an.apply(this,arguments);x14Seen=null;try{if(mfRes&&mfRes.length)return rows;const name=csv&&csv.name||impMeta&&impMeta.name||'';const h=x14H[name+'#v'];const K=x14Known();const ac=(rows.find(r=>r.ac&&!String(r.ac).startsWith('+'))||{}).ac||($('mAcc')?.value&&!$('mAcc').value.startsWith('+')?$('mAcc').value:'');
  const prev=(h&&K.has('h:'+h))?S.imp.find(i=>i.h===h):(x14NrsSeen(ac,impMeta&&impMeta.nrs)?S.imp.find(i=>i.ac===ac&&(i.nrs||[]).some(n=>impMeta.nrs.includes(n))):null);
  if(h&&K.has('h:'+h)||prev){x14Seen={at:prev&&prev.at||'',f:prev&&prev.f||''};rows.forEach(r=>{if(r.st!=='bad'){r.st='dup';r.seenStmt=1}})}}catch(e){}return rows}}
{const _pv=preview;preview=function(){const r=_pv.apply(this,arguments);try{const m=$('impMsg');let n=$('x14N');if(!n&&m){n=document.createElement('p');n.id='x14N';n.style.cssText='margin:6px 0;padding:8px 10px;border-radius:12px;background:var(--bg3)';m.after(n)}if(n){n.hidden=!x14Seen;n.innerHTML=x14Seen?`✅ <b>Dit uittreksel is al ingelezen</b>${x14Seen.at?` op ${x4Dl(x14Seen.at)}`:''}. Uittreksels veranderen niet, dus er komt niets bij.`:''}}catch(e){}return r}}
document.addEventListener('change',async e=>{if(e.target.id!=='csvFile'||!e.target.files||e.target.files.length!==1)return;const f=e.target.files[0];const h=await x14HashOf(f.name);x14H[f.name+'#v']=h;if(h&&x14Known().has('h:'+h)&&csv&&!mfRes.length){try{preview()}catch(_){}}},true);
/* meerdere bestanden: bestanden die al ingelezen zijn, overslaan */
{const _mb=mfBuild;mfBuild=function(){try{const K=x14Known();mfRes.forEach(r=>{r._tx=r._tx||r.tx;const h=x14H[r.name+'#v'];const ac=typeof resolveAcc==="function"?resolveAcc(r.ac):r.ac;r.seen=!!(h&&K.has('h:'+h))||x14NrsSeen(ac,r.nrs);r.tx=r.seen?[]:r._tx})}catch(e){}const out=_mb.apply(this,arguments);try{const n=mfRes.filter(r=>r.seen).length;if(n){const m=$('impMsg');if(m)m.textContent+=` ${n} bestand${n===1?' was':'en waren'} al ingelezen en ${n===1?'wordt':'worden'} overgeslagen.`}}catch(e){}return out}}
{const _om=onMulti;onMulti=async function(files){await Promise.all([...files].map(async f=>{x14H[f.name+'#v']=await x14HashOf(f.name)}));return _om.apply(this,arguments)}}
/* bij bevestigen: nog eens nakijken (bv. als hetzelfde bestand intussen al werd ingelezen) en het uittreksel onthouden */
document.addEventListener('click',e=>{if(e.target.id!=='impGo'||!csv||typeof impRows==='undefined')return;try{const bySeq={},byK={};S.tx.forEach(t=>{const q=seqKey(t,t.oa??t.a);if(q)bySeq[q]=1;byK[dKey(t)]=(byK[dKey(t)]||0)+1});const used={};impRows.forEach(x=>{if(x.st!=='new')return;const q=seqKey(x,x.a);const k=dKey(x);if(q&&bySeq[q]){x.st='dup';return}if(byK[k]&&(used[k]||0)<byK[k]){used[k]=(used[k]||0)+1;x.st='dup'}})}catch(_){}
 x14Pend={single:!mfRes.length,name:csv&&csv.name||impMeta&&impMeta.name||'',files:mfRes.map(r=>r.name),n0:S.imp.length}},true);
let x14Pend=null;
document.addEventListener('click',e=>{if(e.target.id!=='impGo')return;setTimeout(()=>{const p=x14Pend;x14Pend=null;if(!p)return;const N=S.imp.slice(p.n0);S.cfg.stmts=S.cfg.stmts||[];N.forEach(i=>{const nm=p.single?p.name:(p.files.find(n=>String(n).slice(0,80)===i.f)||i.f);const h=x14H[nm+'#v'];if(h){i.h=h;S.cfg.stmts.push('h:'+h)}});(p.single?[p.name]:p.files).forEach(nm=>{const h=x14H[nm+'#v'];if(h&&!S.cfg.stmts.includes('h:'+h))S.cfg.stmts.push('h:'+h)});if(S.cfg.stmts.length>3000)S.cfg.stmts=S.cfg.stmts.slice(-3000);mark('imp','cfg')},50)});
Object.assign(window.__mf,{x14Known});
