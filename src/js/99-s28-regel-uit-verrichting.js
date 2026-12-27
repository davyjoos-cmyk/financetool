/* ---------- regel maken vanuit een geopende verrichting: op naam, exact bedrag, rekening en richting ---------- */
/* naam, tegenpartij én mededeling of referentie: zo vind je ook een woord dat alleen in de mededeling staat */
const rgTxt=t=>[t.n,t.on,t.x?.['Tegenpartij'],t.x?.['Mededeling'],t.x?.['Referentie'],t.x?.['Omschrijving'],t.x?.['Gestructureerde mededeling'],t.x?.['Originele tekst']].filter(Boolean).join(' ').toLowerCase();
function rgMatch(r,t){if(!r||!r.c||t.c==='tr'&&r.c!=='tr'||t.sp&&t.sp.length)return false;const s=rgTxt(t),v=Math.abs(+t.a||0);
 if(r.k&&!s.includes(String(r.k).toLowerCase()))return false;if(r.min!==''&&r.min!=null&&v<+r.min-0.004)return false;if(r.max!==''&&r.max!=null&&v>+r.max+0.004)return false;
 if(r.ac&&t.ac!==r.ac)return false;if(r.sg&&Math.sign(+t.a)!==r.sg)return false;return!!(r.k||r.min!==''&&r.min!=null||r.ac)}
/* regels met rekening of richting kent de gewone categorisering niet (die weet de rekening niet): na elke import toepassen op nieuwe verrichtingen */
const rgExt=()=>S.rules.filter(r=>r.ac||r.sg||r.x);
function rgApply(ids){const R=rgExt();if(!R.length)return 0;let n=0;const ms=new Set();S.tx.forEach(t=>{if(ids&&!ids.has(t.id))return;const r=R.find(r=>rgMatch(r,t));if(!r||t.c===r.c)return;t.c=r.c;n++;ms.add('tx-'+String(t.d).slice(0,7))});if(n)mark(...ms);return n}
{let seen=null,busy=false;const _ra=renderAll;renderAll=function(){if(!busy){busy=true;try{if(!seen)seen=new Set(S.tx.map(t=>t.id));else if(S.tx.length&&S.tx.some(t=>!seen.has(t.id))){const nw=new Set(S.tx.filter(t=>!seen.has(t.id)).map(t=>t.id));nw.forEach(i=>seen.add(i));rgApply(nw)}}catch(e){console.warn(e)}busy=false}return _ra.apply(this,arguments)}}
function rgSheet(id){const t=S.tx.find(x=>x.id===id);if(!t)return;const kw=suggestKw(t.n)||String(t.n||'').toLowerCase().slice(0,30);const v=Math.abs(+t.a);const acc=S.acc.find(a=>a.id===t.ac);
 const opts=catOpts(true).map(([i,n])=>`<option value="${esc(i)}"${i===(t.c||'')?' selected':''}>${esc(n)}</option>`).join('');
 x32Sheet('⚙️ Regel maken',`<p class="mut" style="margin:0 0 8px;font-size:13px">Kies waarop de regel let; alle aangevinkte voorwaarden moeten kloppen. Laat het bedrag uit als het later kan veranderen. Nieuwe verrichtingen die overeenkomen krijgen voortaan deze categorie.</p>
  <label class="chk"><input type="checkbox" id="rgK"${kw?' checked':''}> Naam, mededeling of referentie bevat</label><input id="rgKv" value="${esc(kw)}" aria-label="Woord in de naam">
  <label class="chk"><input type="checkbox" id="rgA"> Bedrag is precies ${esc(f2(v))}</label>
  ${acc?`<label class="chk"><input type="checkbox" id="rgAc"> Alleen op ${esc(acc.n)}</label>`:''}
  <label class="chk"><input type="checkbox" id="rgS" checked> Alleen ${+t.a<0?'uitgaven':'inkomsten'}</label>
  <label>Categorie<select id="rgC">${opts}</select></label>
  <p id="rgN" class="mut" style="margin:8px 0 0"></p>
  <label class="chk"><input type="checkbox" id="rgAll" checked> Ook de bestaande verrichtingen aanpassen</label>`,[['rgOk','Regel opslaan'],['rgNo','Annuleren','ghost']]);
 const rule=()=>{const r={id:uid(),x:1,k:$('rgK').checked?String($('rgKv').value||'').trim().toLowerCase():'',min:'',max:'',c:$('rgC').value};if($('rgA').checked){r.min=v;r.max=v}if($('rgAc')?.checked)r.ac=t.ac;if($('rgS').checked)r.sg=Math.sign(+t.a)||-1;return r};
 const upd=()=>{const r=rule();const ok=r.k||r.min!==''||r.ac;const L=ok?S.tx.filter(x=>rgMatch(r,x)):[];const ch=L.filter(x=>x.c!==r.c);$('rgN').textContent=!ok?'Kies minstens naam, bedrag of rekening.':`${L.length} verrichting${L.length===1?'':'en'} passen hierbij, waarvan ${ch.length} nu een andere categorie ${ch.length===1?'heeft':'hebben'}.`;$('rgOk').disabled=!ok};
 ['rgK','rgKv','rgA','rgAc','rgS','rgC'].forEach(i=>{const e=$(i);if(e){e.oninput=upd;e.onchange=upd}});upd();
 $('rgNo').onclick=x32Close;
 $('rgOk').onclick=()=>{const r=rule();if(!(r.k||r.min!==''||r.ac))return;const L=S.tx.filter(x=>rgMatch(r,x)&&x.c!==r.c);const old=L.map(x=>[x,x.c]);S.rules.unshift(r);mark('rules');let n=0;const ms=new Set();if($('rgAll').checked)L.forEach(x=>{x.c=r.c;n++;ms.add('tx-'+String(x.d).slice(0,7))});if(ms.size)mark(...ms);x32Close();try{closeSheet()}catch(e){}renderAll();
  toast(`Regel opgeslagen${n?`, ${n} verrichting${n===1?'':'en'} aangepast`:''}`,()=>{S.rules=S.rules.filter(x=>x.id!==r.id);mark('rules');const m2=new Set();old.forEach(([x,c])=>{x.c=c;m2.add('tx-'+String(x.d).slice(0,7))});if(m2.size)mark(...m2);renderAll()},'Ongedaan maken')}}
/* knop in het bewerkscherm van een verrichting */
{const _et=editTx;editTx=function(id){const r=_et.apply(this,arguments);try{let b=$('rgBtn');if(!b){b=document.createElement('button');b.type='button';b.id='rgBtn';b.className='btn ghost';b.textContent='⚙️ Regel maken';b.style.marginTop='8px';$('fx')?.appendChild(b)}b.hidden=false;b.onclick=()=>rgSheet(editId)}catch(e){console.warn(e)}return r}}
{const _rf=resetForm;resetForm=function(){const r=_rf.apply(this,arguments);const b=$('rgBtn');if(b)b.hidden=true;return r}}
window.__mf&&Object.assign(window.__mf,{rgMatch,rgApply,rgSheet,rgEdit:id=>editTx(id)});
