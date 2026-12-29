/* ---------- events ---------- */
const NEW={inc:()=>({id:uid(),n:'',a:''}),cats:()=>({id:uid(),n:'',g:'var',b:''}),sub:()=>({id:uid(),n:'',a:'',f:'m',nx:''}),goal:()=>({id:uid(),n:'',d:'',h:'',m:'',by:''}),debt:()=>({id:uid(),n:'',s:'',r:'',m:''}),acc:()=>({id:uid(),n:'',inst:'',t:'Zichtrekening',s:''}),rules:()=>({id:uid(),k:'',min:'',max:'',c:''}),pay:()=>({id:uid(),n:'',nr:'',c:''}),scen:()=>({id:uid(),n:'',a:'',d:today()}),dca:()=>({id:uid(),ac:S.acc.find(a=>HOLD_T.includes(a.t))?.id||'',c:'',a:'',f:'m',l:today()}),docs:()=>({id:uid(),n:'',t:'Garantie',p:'',e:'',a:'',r:''})};
document.addEventListener('input',e=>{
 const t=e.target;
 if(t.dataset.p){const v=num(t.value);S.proj[t.dataset.p]=v;mark('proj');uPrognose();return}
 const CF={dX:['dx',uStrat],cfS:['cs',uCash],cfP:['cp',uCash],shDef:['sp',rShared],pinMin:['lm',null],cSd:['sd',null]};
 if(CF[t.id]){const[k,fn]=CF[t.id];S.cfg[k]=num(t.value);if(k==='sd'&&S.cfg.sd!==''){S.cfg.sd=Math.min(28,Math.max(1,Math.round(S.cfg.sd)))}mark('cfg');if(k==='sd'){cur=curPer();($('monLbl').textContent=perLbl(cur),syncToday())}fn&&fn();return}
 if(t.id==='shName'){S.cfg.pn=t.value;mark('cfg');applyPn();rShared();return}
 if(t.dataset.px!=null){const v=num(t.value);S.px[t.dataset.px]={p:v,d:''};mark('px');uVermogen();uBel();return}
 if(t.dataset.fx!=null){S.cfg.fx=S.cfg.fx||{};S.cfg.fx[t.dataset.fx]=num(t.value);mark('cfg');return}
 if(t.dataset.tob!=null){S.cfg.tob=S.cfg.tob||{...TOB0};S.cfg.tob[t.dataset.tob]=num(t.value);mark('cfg');uBelasting();return}
 if(t.dataset.spx!=null){const v=num(t.value);S.sp[t.dataset.spx]={...(S.sp[t.dataset.spx]||{}),p:v,d:''};mark('sp');uVermogen();uBel();return}
 if(t.dataset.hid){const a=S.acc.find(x=>x.id===t.dataset.acc),c=a?.h?.find(x=>x.id===t.dataset.hid);if(!c)return;c[t.dataset.f]=t.dataset.n?num(t.value):t.value.toUpperCase().trim();mark('acc');uVermogen();return}
 const k=t.dataset.k;if(!k)return;const row=S[k].find(x=>x.id===t.dataset.id);if(!row)return;
 let v=t.dataset.b?t.checked:t.dataset.n?numIn(t.value):t.value;if(t.dataset.f==='dag'&&v!=='')v=Math.min(31,Math.max(1,Math.round(v)));if(t.dataset.f==='r'&&v!==''&&v>100)t.setCustomValidity('Rente in % per jaar');else t.setCustomValidity('');row[t.dataset.f]=v;mark(k);
 if((k==='acc'||k==='pay')&&t.dataset.f==='nr'){const e=$('nrh-'+row.id);if(e)e.innerHTML=nrHint(row);return}
 if(k==='pay')return;U[view]&&U[view]();
});
document.addEventListener('change',e=>{if(e.target.dataset.sps){const c=e.target.dataset.sps;S.sp[c]={...(S.sp[c]||{}),s:e.target.value};mark('sp');uBel();return}if(e.target.dataset.k==='cats'&&e.target.dataset.f==='p'){const c=cat(e.target.dataset.id);if(c&&kids(c.id).length){c.p='';toast('Een categorie met subcategorieën kan zelf geen subcategorie zijn');}SC.clear();rBudget();return}
 if(e.target.dataset.k==='pay'&&e.target.dataset.f==='nr'){const p=S.pay.find(x=>x.id===e.target.dataset.id);if(p){p.nr=ibanOk(p.nr)?ibanFmt(p.nr):String(p.nr||'').trim();const o=p.nr&&findAcc(p.nr);if(o)toast('Dit is je eigen rekening '+(o.n||'')+': die hoort niet bij begunstigden');mark('pay');rPay()}return}
 if(e.target.dataset.k==='pay'&&(e.target.dataset.f==='c'||e.target.dataset.f==='n')){const p=S.pay.find(x=>x.id===e.target.dataset.id);if(p&&p.c){const ms=new Set();let n=0;S.tx.forEach(t=>{if(t.c==='tr'||t.sp)return;if(!(!t.c||t.c==='ov'||(t.c==='inc'&&+t.a<0)||(cat(t.c)&&cat(p.c)&&catP(t.c)?.id===catP(p.c)?.id&&t.c!==p.c&&!cat(t.c).p)))return;if(payOf(t.n,[t.cp,t.x?.['IBAN tegenpartij']].filter(Boolean))!==p)return;if(p.c==='inc'&&+t.a<0)return;t.c=p.c;n++;ms.add('tx-'+t.d.slice(0,7))});if(n){mark(...ms);toast(`${n} bestaande verrichting${n===1?'':'en'} in ${catName(p.c)} gezet`)}}rPay();return}
 if(e.target.dataset.k==='acc'&&e.target.dataset.f==='nr'){const a=S.acc.find(x=>x.id===e.target.dataset.id);if(a){if(ibanOk(a.nr)){a.nr=ibanFmt(a.nr);if(!String(a.inst||'').trim()&&bankOf(a.nr)){a.inst=bankOf(a.nr);toast('Instelling ingevuld: '+a.inst)}}else a.nr=String(a.nr||'').trim();const dup=a.nr&&S.acc.find(y=>y!==a&&y.nr&&ibanN(y.nr)===ibanN(a.nr));if(dup)toast('Dit nummer staat ook bij '+(dup.n||TLBL(dup.t)));mark('acc');rVermogen()}return}
 if(e.target.dataset.k==='acc'&&(e.target.dataset.f==='inst'||e.target.dataset.f==='ap')){rVermogen();return}if(e.target.id==='cfN'){S.cfg.cn=+e.target.value;mark('cfg');uCash();return}if(e.target.dataset.k==='cats'&&view==='budget')uBudget();if(e.target.dataset.k==='acc'&&e.target.dataset.f==='t'){const a=S.acc.find(x=>x.id===e.target.dataset.id);if(a&&HOLD_T.includes(a.t)&&!a.h)a.h=[];if(a&&(a.t==='Kindrekening'||a.t==='Gezamenlijke rekening'))a.ap=true;mark('acc');rVermogen()}if(e.target.dataset.hid&&e.target.dataset.f==='c')rPx()});
let undo=null;
function toast(msg,fn,label){$('toastT').textContent=msg;$('toastU').hidden=!fn;$('toastU').textContent=label||'Ongedaan maken';undo=fn;$('toast').hidden=false;clearTimeout(toast.t);toast.t=setTimeout(()=>{$('toast').hidden=true;undo=null},6000)}
$('toastU').onclick=()=>{undo&&undo();undo=null;$('toast').hidden=true};
document.addEventListener('click',e=>{
 const tg=e.target.closest('[data-tog]');if(tg){const id=tg.dataset.tog;openC.has(id)?openC.delete(id):openC.add(id);rBudget();return}
 const as=e.target.closest('[data-addsub]');if(as){const p=as.dataset.addsub,n={id:uid(),n:'',p};S.cats.push(n);openC.add(p);mark('cats');rBudget();document.querySelector(`[data-k="cats"][data-id="${n.id}"][data-f="n"]`)?.focus();return}
 const a=e.target.closest('[data-add]');
 if(a){const k=a.dataset.add,it=NEW[k]();S[k].push(it);mark(k);R[view]();const inp=document.querySelector(`[data-k="${k}"][data-id="${it.id}"]:not([type=hidden])`);if(inp){const row=inp.closest('.row')||inp.parentElement;row.scrollIntoView({block:'center',behavior:'smooth'});row.style.transition='background .8s';row.style.background='rgba(143,211,255,.18)';setTimeout(()=>{row.style.background=''},1600);setTimeout(()=>inp.focus({preventScroll:true}),350);toast(k==='acc'?'Nieuwe rekening toegevoegd: vul naam en soort in':'Toegevoegd')}else{const r=$('L-'+k)?.lastElementChild;r&&r.querySelector('input')?.focus()}return}
 const d=e.target.closest('[data-del]');
 if(d){const k=d.dataset.del,i=S[k].findIndex(x=>x.id===d.dataset.id);if(i<0)return;const [it]=S[k].splice(i,1);
  if(k==='cats'){const K=S.cats.filter(c=>c.p===it.id);if(K.length&&!confirm(`${it.n} heeft ${K.length} subcategorieën. Die worden losse hoofdcategorieën. Doorgaan?`)){S.cats.splice(i,0,it);return}K.forEach(c=>{delete c.p;c.g=it.g||'var'});if(it.p){const ms=new Set();S.tx.forEach(t=>{if(t.c===it.id){t.c=it.p;ms.add('tx-'+t.d.slice(0,7))}(t.sp||[]).forEach(s=>{if(s.c===it.id){s.c=it.p;ms.add('tx-'+t.d.slice(0,7))}})});S.rules.forEach(r=>{if(r.c===it.id)r.c=it.p});if(ms.size)mark(...ms);mark('rules')}}
  mark(k);R[view]();toast(`${it.n||it.k||'Regel'} verwijderd`,()=>{S[k].splice(i,0,it);mark(k);R[view]()});return}
 const da=e.target.closest('[data-dadd]');
 if(da){const s=detectSubs().find(x=>x.k===da.dataset.dadd);if(s){S.sub.push({id:uid(),n:s.n,a:s.a,f:'m',nx:s.nx});mark('sub');rAbon();toast(`${s.n} toegevoegd aan je abonnementen`)}return}
 const di=e.target.closest('[data-dign]');
 if(di){S.cfg.ign.push(di.dataset.dign);mark('cfg');rDetect();toast('Genegeerd',()=>{S.cfg.ign=S.cfg.ign.filter(k=>k!==di.dataset.dign);mark('cfg');rDetect()});return}
 const df=e.target.closest('[data-docf]');
 if(df){docTarget=df.dataset.docf;$('docFile').click();return}
 const ha=e.target.closest('[data-hadd]');
 if(ha){const a=S.acc.find(x=>x.id===ha.dataset.hadd);if(!a)return;a.h=a.h||[];if(!a.h.length&&+a.s){a.h.push({id:uid(),c:'EUR',q:+a.s});a.s=0}a.h.push({id:uid(),c:'',q:''});mark('acc');rVermogen();$('H-'+a.id).lastElementChild?.querySelector('input')?.focus();return}
 const hd=e.target.closest('[data-hdel]');
 if(hd){const a=S.acc.find(x=>x.id===hd.dataset.hdel);const i=a?.h?.findIndex(x=>x.id===hd.dataset.id);if(i==null||i<0)return;const[it]=a.h.splice(i,1);mark('acc');rVermogen();toast(`${it.c||'Munt'} verwijderd`,()=>{a.h.splice(i,0,it);mark('acc');rVermogen()});return}
 const h=e.target.closest('[data-delh]');
 if(h){const i=S.hist.findIndex(x=>x.m===h.dataset.delh);const [it]=S.hist.splice(i,1);mark('hist');R[view]();toast('Momentopname verwijderd',()=>{S.hist.push(it);mark('hist');R[view]()});return}
 const g=e.target.closest('[data-dep]');
 if(g){const x=S.goal.find(y=>y.id===g.dataset.dep),inp=$('gd-'+g.dataset.dep),v=num(inp.value);if(!x||!v)return inp.focus();x.h=Math.round(((+x.h||0)+v)*100)/100;inp.value='';
  const c=S.cats.find(c=>c.id==='sav');const tx=c?{id:uid(),d:today(),a:-v,n:x.n,c:'sav'}:null;if(tx)S.tx.push(tx);
  mark('goal',...(tx?['tx-'+tx.d.slice(0,7)]:[]));rDoelen();toast(`${f2(v)} gestort op ${x.n}`,()=>{x.h=Math.round(((+x.h||0)-v)*100)/100;if(tx)S.tx=S.tx.filter(t=>t.id!==tx.id);mark('goal',...(tx?['tx-'+tx.d.slice(0,7)]:[]));rDoelen()});return}
 const r=e.target.closest('[data-tx]');if(r){editTx(r.dataset.tx)}
});
document.addEventListener('keydown',e=>{const r=e.target.closest?.('[data-tx]');if(r&&(e.key==='Enter'||e.key===' ')){e.preventDefault();editTx(r.dataset.tx)}});
$('mPrev').onclick=()=>{cur=addM(cur,-1);if(view==='verrichtingen'&&!editId)$('fD').value='';renderAll()};
$('mNext').onclick=()=>{cur=addM(cur,1);if(view==='verrichtingen'&&!editId)$('fD').value='';renderAll()};
$('mToday').onclick=()=>{cur=curPer();if(view==='verrichtingen'&&!editId)$('fD').value='';renderAll();if(view==='verrichtingen'){const d=today(),r=[...document.querySelectorAll('[data-tx]')].map(e=>({e,t:S.tx.find(t=>t.id===e.dataset.tx)})).find(o=>o.t&&o.t.d<=d);if(r)r.e.scrollIntoView({block:'center'})}else scrollTo(0,0)};
$('monLbl').onclick=()=>{if(cur!==curPer())$('mToday').click()};
let keepOpen=false,catTouched=false;
function openSheet(edit){const sh=$('sheet');$('shT').textContent=edit?'Verrichting wijzigen':'Nieuwe verrichting';$('fSaveN').hidden=!!edit;$('fScan').hidden=!!edit;$('fGem').hidden=false;
 if(!edit){$('fAc').value=$('fAc').value||S.cfg.lac2||'';catTouched=false}renderQ();
 if(sh.hidden){sh.hidden=false;document.body.classList.add('sheet-open');try{history.pushState({sh:1},'')}catch(e){}}
 setTimeout(()=>{edit?$('shT').focus?.():$('fA').focus()},60)}
function closeSheet(fromPop){const sh=$('sheet');if(sh.hidden)return;sh.hidden=true;document.body.classList.remove('sheet-open');editId=null;if(!fromPop&&history.state&&history.state.sh){try{history.back()}catch(e){}}}
window.addEventListener('popstate',()=>{if(!$('sheet').hidden)closeSheet(true)});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('sheet').hidden){resetForm();closeSheet()}});
$('sheetBg').onclick=()=>{resetForm();closeSheet()};$('shX').onclick=()=>{resetForm();closeSheet()};
const newTx=()=>{resetForm();openSheet()};
$('fab').onclick=newTx;$('navAdd').onclick=newTx;
$('fGem').onclick=()=>gemOpen();$('scanGem').onclick=()=>{resetForm();openSheet();gemOpen()};
$('gemCopy').onclick=async()=>{let ok=false;try{await navigator.clipboard.writeText($('gemQ').value);ok=true}catch(e){$('gemQ').select();try{ok=document.execCommand('copy')}catch(e2){}}toast(ok?'Opdracht gekopieerd. Deel nu je foto met je AI-app en plak de opdracht erbij.':'Selecteer de tekst en kopieer ze zelf')};
$('gemPaste').onclick=async()=>{try{$('gemA').value=await navigator.clipboard.readText()}catch(e){toast('Houd je vinger in het vak en kies Plakken');$('gemA').focus()}};
$('gemGo').onclick=()=>{let j;try{j=pJSON($('gemA').value)}catch(e){$('gemMsg').textContent='Hier staat geen bruikbare JSON in. Kopieer het codeblok uit je AI-app in zijn geheel.';return}
 const L=Array.isArray(j)?j:Array.isArray(j.bonnetjes)?j.bonnetjes:[j];const ok=L.filter(b=>b&&!b.fout);if(!ok.length){$('gemMsg').textContent=(L[0]&&L[0].fout)?'AI: '+L[0].fout:'Geen bonnetje gevonden in dit antwoord.';return}
 if(ok.length===1&&!editId){$('gemBox').hidden=true;clearRc();rc={url:'',items:[],splits:[]};rcApply(ok[0]);return}
 if(ok.length===1&&editId){rc=rc||{url:'',items:[],splits:[]};rcApply(ok[0]);$('gemBox').hidden=true;return}
 const r={new:0,link:0,skip:0,dup:0};ok.forEach(b=>r[rcSave(b)]++);$('gemBox').hidden=true;resetForm();closeSheet();R[view]();toast(`${ok.length} bonnetjes verwerkt: ${r.new} nieuw, ${r.link} gekoppeld aan een bestaande betaling${r.dup?`, ${r.dup} stond${r.dup===1?'':'en'} er al`:''}${r.skip?`, ${r.skip} zonder bedrag overgeslagen`:''}`)};
$('fSaveN').onclick=()=>{keepOpen=true;$('txForm').requestSubmit($('fSave'))};
function renderQ(){if(!$('fAc').options.length||$('fAc').dataset.v!==String(S.acc.length)){const v=$('fAc').value;$('fAc').innerHTML=accOpts(v,{none:'— geen —'});$('fAc').dataset.v=String(S.acc.length)}
 $('lAc').hidden=txT==='tr';const td=today(),yd=ymd(new Date(Date.now()-864e5));$('qDate').querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',$('fD').value===(b.dataset.qd==='0'?td:yd)));
 if(txT==='tr'){$('qCat').innerHTML='';return}const from=ymd(new Date(Date.now()-120*864e5)),cnt={};S.tx.forEach(t=>{if(t.d<from||!t.c||t.c==='tr'||t.c==='set'||(txT==='in')!==(+t.a>0))return;cnt[t.c]=(cnt[t.c]||0)+1});
 let top=Object.entries(cnt).sort((a,b)=>b[1]-a[1]).map(x=>x[0]).filter(c=>c==='inc'||c==='div'||cat(c)).slice(0,6);if(!top.length)top=txT==='in'?['inc']:S.cats.filter(c=>!c.p&&c.g==='var').slice(0,5).map(c=>c.id);
 $('qCat').innerHTML=top.map(c=>`<button type="button" data-qc="${esc(c)}" aria-pressed="${$('fC').value===c}"><span class="dot" style="--c:${catCol(c)}"></span>${esc(cat(c)?.p?cat(c).n:catName(c))}</button>`).join('')}
$('qCat').addEventListener('click',e=>{const b=e.target.closest('[data-qc]');if(!b)return;$('fC').value=b.dataset.qc;catTouched=true;renderQ()});
$('qDate').addEventListener('click',e=>{const b=e.target.closest('[data-qd]');if(!b)return;$('fD').value=b.dataset.qd==='0'?today():ymd(new Date(Date.now()-864e5));renderQ()});
$('fC').addEventListener('change',()=>{catTouched=true;renderQ()});$('fD').addEventListener('change',()=>{renderQ();showRcMatch()});$('fA').addEventListener('change',showRcMatch);
$('fN').addEventListener('change',()=>{if(editId||catTouched||txT==='tr')return;const n=$('fN').value.trim().toLowerCase();if(!n)return;const last=[...S.tx].reverse().find(t=>String(t.n||'').trim().toLowerCase()===n&&t.c&&t.c!=='tr');
 const c=last?last.c:categorize($('fN').value,txT==='in'?1:-1);if(c&&[...$('fC').options].some(o=>o.value===c)){$('fC').value=c}if(last&&last.ac&&!$('fAc').value)$('fAc').value=last.ac;renderQ()});
$('txType').onclick=e=>{const b=e.target.closest('button');if(b)setType(b.dataset.t)};
function fIbHint(){const v=$('fIb').value.trim(),e=$('fIbH');if(!e)return;if(!v){e.textContent='';return}if(!ibanOk(v)){e.textContent='⚠ Dit lijkt geen geldig rekeningnummer';return}const o=findAcc(v),p=payOf('',[v]);e.textContent='✓ '+[bankOf(v),o?'jouw rekening '+(o.n||''):'',p?p.n:''].filter(Boolean).join(' · ')}
$('fIb').addEventListener('input',fIbHint);$('fIb').addEventListener('change',()=>{if(ibanOk($('fIb').value))$('fIb').value=ibanFmt($('fIb').value);fIbHint()});
$('fN').addEventListener('change',()=>{const r=ibanIn($('fN').value);if(r&&!$('fIb').value.trim()){$('fIb').value=r.ib;fIbHint();const rest=($('fN').value.slice(0,r.at)+' '+$('fN').value.slice(r.at+r.len)).replace(/\s{2,}/g,' ').trim();if(rest.length>=3)$('fN').value=rest}});
$('fN').addEventListener('change',()=>{const c=categorize($('fN').value,num($('fA').value)||null);if(c&&!editId){$('fC').value=c;setType(c==='inc'?'in':'out');$('fC').value=c}});
$('txForm').addEventListener('submit',e=>{e.preventDefault();
 const v=numIn($('fA').value);if(!v||!$('fD').value){$('fA').focus();return}
 const tr=txT==='tr',d=$('fD').value,n=$('fN').value.trim();
 if(tr&&$('fF').value&&$('fF').value===$('fT').value){toast('Kies twee verschillende rekeningen');return}
 const data=tr?{a:Math.abs(v),c:'tr',fr:$('fF').value,to:$('fT').value,adj:$('fAdj').checked&&!!($('fF').value||$('fT').value)}:{a:(txT==='in'?1:-1)*Math.abs(v),c:$('fC').value,fr:undefined,to:undefined,adj:undefined};
 Object.assign(data,{d,n,nt:$('fNt').value.trim()||undefined,tg:xTg($('fTg').value).length?xTg($('fTg').value):undefined});if(!tr){const ac=$('fAc').value;if(ac)data.ac=ac;else if(editId)data.ac=undefined}
 if(rc&&!editId&&!tr){const dp=rcDup();if(dp&&!confirm(`Dit bonnetje staat al in je lijst (${titleOf(dp)}, ${dLbl(dp.d)}, ${f2(dp.a)}). Toch nog eens toevoegen?`))return;const m=rcMatch();if(m&&confirm(`Er staat al een betaling van ${f2(m.a)} op ${dLbl(m.d)} (${m.n}). Bonnetje daaraan koppelen in plaats van een nieuwe verrichting te maken?`)){attachRc(m);return}}
 if(rc){if(rc.asset)data.r=rc.asset;if(rc.rh)data.rh=rc.rh;if(rc.src)data.rcs=rc.src;if(rc.items?.length)data.it=rc.items.slice(0,60).map(({_o,...i})=>i)}
 {const raw=$('fIb').value.trim(),ibv=raw.replace(/\s/g,'').toUpperCase(),old=editId?S.tx.find(x=>x.id===editId):null;const base=fXeRead({...(old?.x||{})});if(old&&$('fN').value.trim()!==String(old.n||''))data.nmTouched=1;if(ibv)base['IBAN tegenpartij']=ibanOk(ibv)?ibanFmt(ibv):raw;else delete base['IBAN tegenpartij'];data.x=Object.keys(base).length?base:undefined;if(old&&old.cp)data.cp=ibv&&ibanOk(ibv)?ibanFmt(ibv):undefined}
 data.sp=undefined;data.sh=undefined;
 {const old=editId?S.tx.find(x=>x.id===editId):null;const ch=[];if(old){if(+old.a!==+data.a)ch.push(`bedrag ${f2(old.a)} → ${f2(data.a)}`);if(old.c!==data.c)ch.push(`categorie ${catName(old.c)||'—'} → ${catName(data.c)||'—'}`);if(String(old.n||'')!==String(data.n||''))ch.push('naam aangepast');if(old.d!==data.d)ch.push(`datum ${old.d} → ${data.d}`);data.lg=(old.lg||[]).concat(ch.length?[{d:new Date().toISOString().slice(0,16).replace('T',' '),w:'jij',s:ch.join(', ').slice(0,80)}]:[]).slice(-8)}else data.lg=[{d:new Date().toISOString().slice(0,16).replace('T',' '),w:'jij',s:'zelf ingevoerd'}]}
 if(!tr&&$('fSpOn').checked){const ps=spRows.filter(r=>r.c&&+r.a).map(r=>({c:r.c,a:Math.round(Math.abs(+r.a)*100)/100}));const diff=Math.round((Math.abs(v)-sum(ps,r=>r.a))*100)/100;if(ps.length<2){toast('Vul minstens twee delen in');return}if(Math.abs(diff)>0.005){toast(diff>0?`Nog ${f2(diff)} te verdelen`:`${f2(-diff)} te veel verdeeld`);return}data.sp=ps;data.c=ps[0].c}
 if(!tr&&$('fShOn').checked){const pc=Math.min(100,Math.max(0,+num($('fShP').value)||0));data.sh={by:$('fShBy').value,p:pc}}
 const wasEdit=!!editId;if(editId){const t=S.tx.find(x=>x.id===editId);const old=t.d.slice(0,7);if(t.src&&t.src!=='notif'){if(t.od==null&&t.d!==data.d)t.od=t.d;if(t.oa==null&&+t.a!==+data.a)t.oa=t.a}const oldC=t.c;applyAdj({...t},-1);Object.assign(t,data);for(const k in t)if(t[k]===undefined)delete t[k];applyAdj(t,1);mark('tx-'+old,'tx-'+d.slice(0,7));
  const kw=suggestKw(t.n);if(!tr&&t.c&&t.c!==oldC&&kw&&!S.rules.some(r=>r.k&&String(t.n).toLowerCase().includes(String(r.k).toLowerCase())&&r.c===t.c))toast(`Voortaan ‘${kw}’ als ${catName(t.c)}?`,()=>{S.rules.push({id:uid(),k:kw,min:'',max:'',c:t.c});mark('rules');let n=0;const ms=new Set();S.tx.forEach(x=>{if(x.id!==t.id&&String(x.n).toLowerCase().includes(kw)&&x.c!==t.c&&x.c!=='tr'&&!x.sp){x.c=t.c;n++;ms.add('tx-'+x.d.slice(0,7))}});mark(...ms);rVerrichtingen();toast(`Regel gemaakt${n?` en ${n} andere verrichtingen aangepast`:''}`)},'Regel maken');else toast('Verrichting bijgewerkt')}
 else{const t={id:uid(),...data};for(const k in t)if(t[k]===undefined)delete t[k];S.tx.push(t);applyAdj(t,1);mark('tx-'+d.slice(0,7));toast(`${tr?'Overboeking van '+f2(t.a):f2(t.a)} toegevoegd`,()=>{applyAdj(t,-1);S.tx=S.tx.filter(x=>x.id!==t.id);mark('tx-'+d.slice(0,7));rVerrichtingen()})}
 /* bij bewerken blijf je in de periode waar je was; alleen een nieuwe verrichting springt naar haar maand */
 if(!wasEdit&&perOf(d)!==cur){cur=perOf(d);($('monLbl').textContent=perLbl(cur),syncToday())}
 {const keep=keepOpen;keepOpen=false;const dd=$('fD').value,ac=$('fAc').value;if(!tr&&ac)S.cfg.lac2=ac;resetForm();if(keep){$('fD').value=dd;$('fAc').value=ac;renderQ();$('fA').focus()}else closeSheet();R[view]()}
});
$('fCancel').onclick=()=>{resetForm();closeSheet()};
$('fDel').onclick=()=>{const i=S.tx.findIndex(x=>x.id===editId);if(i<0)return;const[t]=S.tx.splice(i,1);applyAdj(t,-1);mark('tx-'+t.d.slice(0,7));resetForm();closeSheet();R[view]();toast('Verrichting verwijderd',()=>{S.tx.push(t);applyAdj(t,1);mark('tx-'+t.d.slice(0,7));rVerrichtingen()})};
$('qS').oninput=rVerrichtingen;$('qC').onchange=rVerrichtingen;
$('snap').onclick=()=>{const m=ym(new Date());S.hist=S.hist.filter(x=>x.m!==m);S.hist.push({m,net:netW(),as:assets(),de:debtTot()});mark('hist');uVermogen();toast(`Momentopname van ${mLbl(m)} opgeslagen`)};
$('shSettle').onclick=e=>twice(e.currentTarget,'Verrekenen',()=>{const b=shareBal();if(Math.abs(b)<0.01)return;const t={id:uid(),d:today(),a:b,c:'set',n:b>0?`${pn()} betaalde terug`:`Terugbetaald aan ${pn()}`};S.tx.push(t);mark('tx-'+t.d.slice(0,7));rShared();toast('Verrekend',()=>{S.tx=S.tx.filter(x=>x.id!==t.id);mark('tx-'+t.d.slice(0,7));rShared()})});
$('pFill').onclick=()=>{S.proj.s='';S.proj.m='';mark('proj');rPrognose()};

$('pxFetch').onclick=async()=>{const cs=coinsUsed(),ss=symsUsed();if(!cs.length&&!ss.length){$('pxMsg').textContent='Voeg eerst posities toe.';return}
 if(window.MF_APK){let m=[];if(cs.length)m.push(await geckoPx(cs));if(ss.length)m.push(await yahooPx(ss));$('pxMsg').textContent=m.filter(Boolean).join(' ');return}
 if(!sampleFn){$('pxMsg').textContent='Opzoeken kan hier niet; vul de koersen zelf in.';return}
 const b=$('pxFetch');b.disabled=true;$('pxMsg').textContent='Koersen opzoeken…';
 try{const j=await sampleFn.json(`Zoek de actuele koers in euro (EUR) van deze beleggingen. Cryptomunten: ${cs.join(', ')||'geen'}. Effecten (beurssymbool of ISIN): ${ss.join(', ')||'geen'}. Reken koersen in andere munten om naar euro. Antwoord met alleen JSON: {"crypto":{"BTC":88000.5},"effecten":{"VWCE.DE":142.3},"_bronnen":["https://…"]}`,{webSearch:true,cache:false});
  let n=0;cs.forEach(c=>{const v=+(j?.crypto?.[c]);if(v>0){S.px[c]={p:Math.round(v*1e6)/1e6,d:today()};n++}});ss.forEach(c=>{const v=+(j?.effecten?.[c]);if(v>0){S.sp[c]={...(S.sp[c]||{}),p:Math.round(v*100)/100,d:today()};n++}});mark('px','sp');rVermogen();uBel();
  const src=(Array.isArray(j?._bronnen)?j._bronnen:[]).filter(u=>/^https:\/\//.test(u)).slice(0,3);
  $('pxMsg').innerHTML=`${n} van ${cs.length+ss.length} koersen bijgewerkt via het web. Controleer ze even.${src.length?' Bronnen: '+src.map(u=>`<a href="${esc(u)}" style="color:var(--sky)">${esc(new URL(u).hostname)}</a>`).join(', '):''}`;
 }catch(e){$('pxMsg').textContent=e?.code==='not_granted'?'Opzoeken is niet toegestaan; vul de koersen zelf in.':'Opzoeken lukte niet; vul de koersen zelf in of probeer later opnieuw.'}
 b.disabled=false};
async function yahooPx(ss){if(!window.MF_HTTP)return'';const get=async u=>JSON.parse(await window.MF_HTTP(u));const fx={EUR:1};let n=0;
 const rate=async cur=>{if(fx[cur]!=null)return fx[cur];try{const j=await get('https://query1.finance.yahoo.com/v8/finance/chart/EUR'+cur+'=X?range=1d&interval=1d');fx[cur]=+j.chart.result[0].meta.regularMarketPrice||0}catch(e){fx[cur]=0}return fx[cur]};
 for(const c of ss){try{let sym=c;if(/^[A-Z]{2}[A-Z0-9]{9}\d$/.test(c)){const s=await get('https://query2.finance.yahoo.com/v1/finance/search?q='+encodeURIComponent(c)+'&quotesCount=1&newsCount=0');sym=s.quotes?.[0]?.symbol;if(!sym)continue}
  const j=await get('https://query1.finance.yahoo.com/v8/finance/chart/'+encodeURIComponent(sym)+'?range=1d&interval=1d');const m=j.chart.result[0].meta;let p=+m.regularMarketPrice,cur=String(m.currency||'EUR');
  if(cur==='GBp'||cur==='GBX'){p/=100;cur='GBP'}if(cur!=='EUR'){const r=await rate(cur);if(!r)continue;p=p/r}
  if(p>0){S.sp[c]={...(S.sp[c]||{}),p:Math.round(p*100)/100,d:m.regularMarketTime>0?ymd(new Date(m.regularMarketTime*1000)):today(),n:m.longName||m.shortName||S.sp[c]?.n||''};n++}}catch(e){}}
 mark('sp');rVermogen();uBel();return`${n} van ${ss.length} effectenkoersen bijgewerkt via Yahoo Finance.`}

/* ---------- Revolut X ---------- */
let mcpNs=null;(async()=>{try{mcpNs=await claude.use('mcp');if(mcpNs)$('rxSync').hidden=false}catch(e){}})();
$('rxSync').onclick=async()=>{const b=$('rxSync');b.disabled=true;$('pxMsg').textContent='Saldo’s ophalen uit Revolut X…';
 try{let res;try{res=await mcpNs.callTool('Revolut X','revx_get_balances',{convert_to:'EUR'})}catch(e){if(e?.code&&e.code!=='invalid_request')throw e;const srv=await mcpNs.server('Revolut X');res={payload:await srv.revx_get_balances({convert_to:'EUR'})}}
  let d=res?.payload??res;if(typeof d==='string')d=JSON.parse(d);if(!d?.data&&Array.isArray(res?.content)){const t=res.content.find(c=>c.type==='text');if(t)d=JSON.parse(t.text)}
  const rows=Array.isArray(d?.data)?d.data:[];if(!rows.length)throw{code:'empty'};
  let a=S.acc.find(x=>isCx(x.t)&&/revolut\s*x/i.test((x.inst||'')+' '+(x.n||'')));if(!a){a={id:uid(),n:'Revolut X',inst:'Revolut X',t:'Crypto',s:0,h:[]};S.acc.push(a)}
  const old={};(a.h||[]).forEach(x=>old[up(x.c)]=x);
  a.h=rows.map(r=>{const c=up(r.currency),q=+r.total||0,v=+r.total_target_curr||0;if(c!=='EUR'&&q>0&&v>0)S.px[c]={p:v/q,d:today()};return{id:old[c]?.id||uid(),c,q,k:old[c]?.k??''}}).filter(x=>x.q);
  mark('acc','px');rVermogen();uBel();$('pxMsg').textContent=`${a.h.length} posities en koersen bijgewerkt uit Revolut X (waarde ${f(accVal(a))}).`}
 catch(e){$('pxMsg').textContent=e?.code==='not_granted'||e?.code==='server_not_connected'?'Geen toegang tot je Revolut X-connector.':'Ophalen uit Revolut X lukte niet; probeer later opnieuw.'}finally{b.disabled=false}};


/* ---------- Delta (eToro) export ---------- */
const dClean=s=>up(String(s||'').replace(/\s*\([^)]*\)\s*$/,''));
function deltaParse(rows,fname){const pf=String(fname||'').replace(/\.[a-z]+$/i,'').replace(/delta|export|portfolio|transactions?|[_\-]+|\d{4}[-_]?\d{2}[-_]?\d{2}|\(\d+\)/gi,' ').replace(/\s+/g,' ').trim();const hi=rows.findIndex(r=>r.some(c=>/^way$/i.test(String(c).trim()))&&r.some(c=>/^base amount$/i.test(String(c).trim())));if(hi<0)return null;
 const H=rows[hi].map(x=>String(x).trim().toLowerCase()),ix=n=>H.indexOf(n);
 const iD=ix('date'),iW=ix('way'),iBA=ix('base amount'),iBC=ix('base currency (name)'),iBT=ix('base type'),iQA=ix('quote amount'),iQC=ix('quote currency'),iEx=ix('exchange'),iFr=ix('sent/received from'),iTo=ix('sent to'),iFA=ix('fee amount'),iFC=ix('fee currency (name)'),iBr=ix('broker');
 if(iW<0||iBA<0||iBC<0)return null;
 const R=rows.slice(hi+1).filter(r=>r.some(c=>String(c).trim())).sort((a,b)=>String(a[iD]||'')<String(b[iD]||'')?-1:1);
 const G={},nonEur=new Set(),DV={},TRD={};let skipped=0;const TR=(g,d,c,w,v)=>{if(!v)return;(TRD[g]=TRD[g]||[]).push({d,c,w,v:Math.round(v*100)/100})};
 const gName=r=>{const br=String(iBr>=0?r[iBr]||'':'').trim(),ex=String(iEx>=0?r[iEx]||'':'').trim();if(br)return br;if(ex&&X3SEX.test(ex))return pf&&!X3SEX.test(pf)?pf:'Effectenrekening';return ex||pf||'Wallet'};const LD={};
 const pos=(g,c,type)=>{const grp=G[g]=G[g]||{name:g,types:{},P:{}};grp.types[type]=(grp.types[type]||0)+1;return grp.P[c]=grp.P[c]||{c,q:0,k:0}};
 const take=(p,q)=>{if(p.q>0){p.k-=p.k/p.q*Math.min(q,p.q)}p.q-=q;if(p.q<=1e-12){p.q=Math.max(p.q,0);if(p.q===0)p.k=0}};
 R.forEach(r=>{const w=String(r[iW]||'').toUpperCase().trim(),c=dClean(r[iBC]),type=String(iBT>=0?r[iBT]:'').toUpperCase()||'CRYPTO',q=Math.abs(+num(String(r[iBA]))||0),qa=iQA>=0?Math.abs(+num(String(r[iQA]))||0):0,qc=iQC>=0?dClean(r[iQC]):'';
  if(w==='DIVIDEND'&&c){const g0=gName(r);const v=qa||q;const vc=qa?qc:(type==='FIAT'?c:qc);DV[g0]=DV[g0]||[];DV[g0].push({d:String(r[iD]||'').slice(0,10),c,a:Math.round(toEur(v,vc)*100)/100});if(vc&&vc!=='EUR'){seeFx(vc);if(!fxRate(vc))nonEur.add(vc)}return}
  if(!c||!q||type==='FIAT'){skipped++;return}
  if(qa&&qc&&qc!=='EUR'){seeFx(qc);if(!fxRate(qc))nonEur.add(qc)}
  const qaE=qa&&qc?toEur(qa,qc):qa;
  const g=gName(r);const dd=String(iD>=0?r[iD]:'').slice(0,10);if(/^\d{4}-\d{2}-\d{2}$/.test(dd)&&(!LD[g]||dd>LD[g]))LD[g]=dd;const fa=iFA>=0?Math.abs(+num(String(r[iFA]))||0):0,fc=iFC>=0?dClean(r[iFC]):'';
  if(w==='BUY'){const p=pos(g,c,type);p.q+=q;p.k+=qaE;if(fa){if(fc===c)p.q-=fa;else p.k+=toEur(fa,fc)}TR(g,dd,c,'B',qaE)}
  else if(w==='SELL'){const p=pos(g,c,type);take(p,q);if(fa&&fc===c)take(p,fa);TR(g,dd,c,'S',qaE)}
  else if(w==='DEPOSIT'){const p=pos(g,c,type);p.q+=q;p.k+=qaE}
  else if(w==='WITHDRAW'){const p=pos(g,c,type);take(p,q+(fa&&fc===c?fa:0))}
  else if(w==='TRANSFER'){const from=String(iFr>=0?r[iFr]:'').trim()||g,to=String(iTo>=0?r[iTo]:'').trim()||'Wallet';const a=pos(from,c,type);const k=a.q>0?a.k/a.q*Math.min(q,a.q):0;take(a,q);const b=pos(to,c,type);b.q+=q-(fa&&fc===c?fa:0);b.k+=k}
  else skipped++});
 const COLD=/wallet|ledger|trezor|metamask|cold|safepal|satoshi|exodus|trust|phantom|tangem|defi/i,STK=/bux|robinhood|mexem|etoro|degiro|keytrade|bolero|saxo|trade republic|lynx|interactive|bpost|bnp|fortis|belfius|kbc|ing|argenta/i;
 const groups=Object.values(G).map(g=>({name:g.name,ld:LD[g.name]||'',dv:DV[g.name]||[],tr:TRD[g.name]||[],t:STK.test(g.name)&&!(g.types.CRYPTO>((g.types.STOCK||0)+(g.types.FUND||0)))?'ETF / aandelen':(g.types.STOCK||0)+(g.types.FUND||0)+(g.types.INDEX||0)>(g.types.CRYPTO||0)?'ETF / aandelen':COLD.test(g.name)?'Cold wallet':'Crypto',pos:Object.values(g.P).map(p=>({c:p.c,q:Math.round(p.q*1e8)/1e8,k:p.k>0.005?Math.round(p.k*100)/100:''})).filter(p=>p.q>1e-9)})).filter(g=>g.pos.length).sort((a,b)=>b.pos.length-a.pos.length);
 return{groups,skipped,nonEur:[...nonEur]}}
const DALIAS=[[/bpost/i,'BNP Paribas Fortis'],[/bux/i,'BUX'],[/^revolut( import)?$/i,'Revolut'],[/crypto\.?com/i,'Crypto.com']];
const dInst=n=>{for(const[re,v]of DALIAS)if(re.test(n))return v;return n};
function deltaShow(d){pi.delta=d;$('piMap').hidden=true;$('piAi').hidden=true;$('piGo').hidden=!d.groups.length;
 const norm=s=>String(s||'').toLowerCase().replace(/[^a-z0-9]/g,'');
 const accFor=g=>{const gi=dInst(g.name),ok=a=>HOLD_T.includes(a.t);return S.acc.find(a=>ok(a)&&(norm(a.inst).includes(norm(g.name))||norm(a.n).includes(norm(g.name))))||S.acc.find(a=>ok(a)&&g.t===a.t&&norm(a.inst)===norm(gi))||S.acc.find(a=>ok(a)&&norm(g.name).includes(norm(a.inst))&&norm(a.inst).length>3)};
 const opts=(g)=>{const a=accFor(g);return S.acc.filter(x=>HOLD_T.includes(x.t)).map(x=>`<option value="${esc(x.id)}"${a&&a.id===x.id?' selected':''}>${esc(x.n+(x.inst&&x.inst!==x.n?' · '+x.inst:''))}</option>`).join('')+['ETF / aandelen','Crypto','Cold wallet'].map(t=>`<option value="+${t}"${!a&&g.t===t?' selected':''}>+ nieuwe ${esc(TLBL(t).toLowerCase())} “${esc(g.name)}”${dInst(g.name)!==g.name?' bij '+esc(dInst(g.name)):''}</option>`).join('')};
 const box=document.createElement('div');box.id='dlBox';box.innerHTML=`<p style="font-size:14px;margin:10px 0 6px"><b>Delta-export herkend</b> — ${d.groups.length} portefeuille${d.groups.length===1?'':'s'}. Kies per groep naar welke rekening de posities gaan; bestaande posities op die rekening worden vervangen.</p>`+
  d.groups.map((g,i)=>`<div class="card" style="padding:10px 12px;margin:8px 0"><label style="display:flex;gap:10px;align-items:center"><input type="checkbox" data-dlg="${i}" checked style="width:20px;height:20px;min-height:20px;accent-color:var(--sky)"><b>${esc(g.name)}</b> <span class="mut" style="font-size:13px">${g.pos.length} posities${g.ld?' · laatste verrichting '+esc(new Date(g.ld).toLocaleDateString('nl-BE',{day:'numeric',month:'short',year:'numeric'})):''}</span></label>
   <select data-dlt="${i}" aria-label="Doelrekening voor ${esc(g.name)}" style="margin-top:6px">${opts(g)}</select>
   <div class="mut" style="font-size:13px;margin-top:4px">${g.pos.slice(0,12).map(p=>`${esc(p.c)} ${esc(String(p.q).replace('.',','))}${p.k!==''?' ('+esc(f(p.k))+')':''}`).join(' · ')}${g.pos.length>12?' …':''}</div></div>`).join('')+
  (d.nonEur.length?`<p class="mut" style="font-size:13px">Let op: sommige aankopen staan in ${esc(d.nonEur.join(', '))}; die bedragen worden als euro overgenomen als kostprijs.</p>`:'')+(d.skipped?`<p class="mut" style="font-size:13px">${d.skipped} regels overgeslagen (fiat, dividend of onvolledig).</p>`:'');
 $('dlBox')?.remove();$('piMap').before(box);$('piMsg').textContent='Controleer en tik op Posities overnemen.'}
function deltaApply(){const d=pi.delta,made=[];const before=JSON.parse(JSON.stringify(S.acc));
 d.groups.forEach((g,i)=>{if(!document.querySelector(`[data-dlg="${i}"]`)?.checked)return;const tv=document.querySelector(`[data-dlt="${i}"]`)?.value||'';let a=S.acc.find(x=>x.id===tv);
  if(!a){const gi=dInst(g.name);a={id:uid(),n:gi!==g.name?g.name+' (beleggingen)':g.name,inst:gi,t:tv.startsWith('+')?tv.slice(1):g.t,s:0,h:[]};S.acc.push(a)}if(g.ld)a.lt=g.ld;const old={};(a.h||[]).forEach(x=>old[up(x.c)]=x);
  addTrades(a,g.tr);addDivs(a,g.dv);
  const cash=(a.h||[]).filter(x=>up(x.c)==='EUR');a.h=[...g.pos.map(p=>({id:old[p.c]?.id||uid(),c:p.c,q:p.q,k:p.k!==''?p.k:(old[p.c]?.k??'')})),...cash];made.push(a.n)});
 mark('acc');fillPiAcc();rPx();uBel();$('dlBox')?.remove();$('piGo').hidden=true;$('piMsg').textContent=`Posities overgenomen in ${made.join(', ')}. Werk de koersen bij om de waarde te zien.`;pi=null;
 toast('Delta-posities overgenomen',()=>{S.acc=before;mark('acc');fillPiAcc();uBel()})}


/* ---------- transacties, dividend, DCA, wisselkoersen ---------- */
function addTrades(a,L){if(!L||!L.length)return;a.tr=a.tr||[];const k=new Set(a.tr.map(x=>x.d+'|'+x.c+'|'+x.w+'|'+x.v));L.forEach(x=>{const kk=x.d+'|'+x.c+'|'+x.w+'|'+x.v;if(x.d&&!k.has(kk)){a.tr.push(x);k.add(kk)}});if(a.tr.length>3000)a.tr=a.tr.slice(-3000)}
function addDivs(a,L){if(!L||!L.length)return;a.dv=a.dv||[];const k=new Set(a.dv.map(x=>x.d+'|'+x.c+'|'+x.a));L.forEach(x=>{const kk=x.d+'|'+x.c+'|'+x.a;if(x.d&&x.a&&!k.has(kk)){a.dv.push(x);k.add(kk)}})}
const DCAF={d:['per dag',1],w:['per week',7],m:['per maand',0]};
function rDca(){const accs=S.acc.filter(a=>HOLD_T.includes(a.t));
 $('L-dca').innerHTML=S.dca.map(x=>`<div class="row r-dca"><select aria-label="Rekening" data-k="dca" data-id="${x.id}" data-f="ac">${accs.map(a=>`<option value="${esc(a.id)}"${a.id===x.ac?' selected':''}>${esc(a.n)}</option>`).join('')}</select><input aria-label="Symbool" placeholder="BTC" data-k="dca" data-id="${x.id}" data-f="c" value="${esc(x.c)}" style="text-transform:uppercase">${nr('dca',x,'a','Bedrag')}${sel('dca',x,'f',Object.entries(DCAF).map(([k,v])=>[k,v[0]]),'Frequentie')}${del('dca',x)}<div class="note">Verwerkt t/m ${esc(x.l?dLbl(x.l):'—')}</div></div>`).join('')||'<p class="mut" style="font-size:13px">Nog geen spaarplannen.</p>';uDca()}
const dcaMonth=x=>(+x.a||0)*(x.f==='d'?365/12:x.f==='w'?52/12:1);
function uDca(){const t=sum(S.dca,dcaMonth);$('dcaTot').textContent=t?`Samen ${f(t)} per maand · ${f(t*12)} per jaar`:''}
function dcaPeriods(x,to){const out=[];if(!x.l)return out;let d=pd(x.l);const end=pd(to);let g=0;while(g++<2000){if(x.f==='d')d.setDate(d.getDate()+1);else if(x.f==='w')d.setDate(d.getDate()+7);else d.setMonth(d.getMonth()+1);if(d>end)break;out.push(ymd(d))}return out}
$('dcaRun').onclick=()=>{let n=0,miss=[];const before=JSON.parse(JSON.stringify(S.acc)),bd=JSON.parse(JSON.stringify(S.dca));
 S.dca.forEach(x=>{const a=S.acc.find(y=>y.id===x.ac),c=up(x.c),amt=+x.a||0;if(!a||!c||!amt)return;const P=dcaPeriods(x,today());if(!P.length)return;const pr=isCx(a.t)?px(c):spx(c);if(!pr){miss.push(c);return}
  a.h=a.h||[];let hh=a.h.find(y=>up(y.c)===c);if(!hh){hh={id:uid(),c,q:0,k:0};a.h.push(hh)}hh.q=Math.round(((+hh.q||0)+amt*P.length/pr)*1e8)/1e8;hh.k=Math.round(((+hh.k||0)+amt*P.length)*100)/100;addTrades(a,P.map(d=>({d,c,w:'B',v:amt})));x.l=P[P.length-1];n+=P.length});
 mark('acc','dca');rDca();uBel();toast(n?`${n} aankopen verwerkt`+(miss.length?` · geen koers voor ${miss.join(', ')}`:''):miss.length?`Eerst koersen bijwerken voor ${miss.join(', ')}`:'Niets te verwerken',n?()=>{S.acc=before;S.dca=bd;mark('acc','dca');rDca();uBel()}:null)};
function rFx(){const cs=[...new Set(['USD',...(S.cfg.fxs||[]).filter(c=>!/^(USDT|USDC|BUSD|FDUSD|DAI)$/.test(c))])];S.cfg.fx=S.cfg.fx||{};
 $('fxList').innerHTML=cs.map(c=>`<div class="r-h" style="grid-template-columns:90px minmax(0,1fr) minmax(0,1fr)"><b>${esc(c)}</b><input class="num" inputmode="decimal" aria-label="Wisselkoers ${esc(c)}" data-fx="${esc(c)}" value="${S.cfg.fx[c]?nv(S.cfg.fx[c]):''}" placeholder="bv. 1,08"><span class="mut" style="font-size:12px">${S.cfg.fxd?'bijgewerkt '+esc(dLbl(S.cfg.fxd)):'zelf ingevuld'}</span></div>`).join('')}
$('fxFetch').onclick=async()=>{const cs=[...new Set(['USD',...(S.cfg.fxs||[]).filter(c=>!/^(USDT|USDC|BUSD|FDUSD|DAI)$/.test(c))])];$('fxMsg').textContent='Wisselkoersen ophalen…';let n=0;
 try{if(window.MF_HTTP){for(const c of cs){try{const j=JSON.parse(await window.MF_HTTP('https://query1.finance.yahoo.com/v8/finance/chart/EUR'+c+'=X?range=1d&interval=1d'));const r=+j.chart.result[0].meta.regularMarketPrice;if(r>0){S.cfg.fx[c]=Math.round(r*1e4)/1e4;n++}}catch(e){}}}
  else if(sampleFn){const j=await sampleFn.json(`Geef de actuele wisselkoers: hoeveel ${cs.join(', ')} krijg je voor 1 euro? Antwoord met alleen JSON, bv. {"USD":1.08}.`,{webSearch:true,cache:false});cs.forEach(c=>{const r=+j?.[c];if(r>0){S.cfg.fx[c]=Math.round(r*1e4)/1e4;n++}})}
  S.cfg.fxd=today();mark('cfg');rFx();$('fxMsg').textContent=`${n} wisselkoersen bijgewerkt.`}catch(e){$('fxMsg').textContent='Ophalen lukte niet; vul ze zelf in.'}};

/* ---------- belasting ---------- */
const TOB0={Aandeel:0.35,ETF:0.12,Fonds:1.32,Obligatie:0.12};
function txYears(){const ys=new Set([String(new Date().getFullYear())]);S.tx.forEach(t=>ys.add(t.d.slice(0,4)));S.acc.forEach(a=>(a.tr||[]).concat(a.dv||[]).forEach(x=>x.d&&ys.add(x.d.slice(0,4))));return[...ys].sort().reverse()}
function rBelasting(){const v=$('txY').value;$('txY').innerHTML=txYears().map(y=>`<option${y===v?' selected':''}>${y}</option>`).join('');uBelasting()}
function uBelasting(){const y=$('txY').value||String(new Date().getFullYear());const inY=d=>String(d||'').startsWith(y);const T=S.tx.filter(t=>inY(t.d));
 const pen=T.filter(t=>t.a<0&&/pensioensparen|pensioenspaar|pension saving|pensioenfonds/i.test(t.n||''));const penSum=-sum(pen,t=>t.a);
 const rente=T.filter(t=>t.a>0&&(t.c==='div'||/rente|intrest|interest/i.test(t.n||''))&&!/dividend/i.test(t.n||''));const renteSum=sum(rente,t=>t.a);
 const divTx=T.filter(t=>t.a>0&&/dividend/i.test(t.n||''));const divAcc=S.acc.flatMap(a=>(a.dv||[]).filter(x=>inY(x.d)).map(x=>({...x,acc:a.n})));const divSum=sum(divTx,t=>t.a)+sum(divAcc,x=>x.a);
 S.cfg.tob=S.cfg.tob||{...TOB0};const byS={};S.acc.filter(a=>a.t==='ETF / aandelen').forEach(a=>(a.tr||[]).filter(x=>inY(x.d)).forEach(x=>{const s=S.sp[up(x.c)]?.s||'ETF';byS[s]=(byS[s]||0)+(+x.v||0)}));
 const tob=sum(Object.entries(byS),([s,v])=>v*(+S.cfg.tob[s]||0)/100);
 $('txK').innerHTML=[['Pensioensparen',f(penSum),`${pen.length} stortingen`],['Rente',f(renteSum),''],['Dividend',f(divSum),''],['Beurstaks (schatting)',f(tob),'op effecten']].map(([a,b,c])=>`<div><span>${a}</span><b>${b}</b><small>${esc(c)}</small></div>`).join('');
 $('txPen').innerHTML=pen.length?`<ul class="list">${pen.slice(0,12).map(t=>`<li><span>${esc(dLbl(t.d))} · ${esc(t.n)}</span><b class="num">${f2(-t.a)}</b></li>`).join('')}</ul>`:'<p class="mut">Geen stortingen gevonden. De app zoekt verrichtingen met ‘pensioensparen’ in de omschrijving.</p>';
 $('txDiv').innerHTML=`<div class="hb"><span>Rente</span><span></span><span class="num">${f2(renteSum)}</span></div><div class="hb"><span>Dividend (bank)</span><span></span><span class="num">${f2(sum(divTx,t=>t.a))}</span></div><div class="hb"><span>Dividend (brokers)</span><span></span><span class="num">${f2(sum(divAcc,x=>x.a))}</span></div>`+(divAcc.length?`<p class="mut" style="font-size:13px">${esc([...new Set(divAcc.map(x=>x.acc))].join(', '))}</p>`:'')+'<p class="mut" style="font-size:13px;margin-bottom:0">Ken je de ingehouden roerende voorheffing? Die kun je voor de vrijstelling op spaarrente en dividend terugvragen; kijk de grenzen van dat jaar na.</p>';
 $('txTob').innerHTML=Object.keys(byS).length?Object.entries(byS).map(([s,v])=>`<div class="hb"><span>${esc(s)}</span><span class="mut">${f(v)} gekocht/verkocht</span><span class="num">${f2(v*(+S.cfg.tob[s]||0)/100)}</span></div>`).join(''):'<p class="mut">Geen aankopen of verkopen van effecten in dit jaar. Die komen mee bij een import van transacties (Delta, broker-export) of via een spaarplan.</p>';
 if(!$('tobRates').contains(document.activeElement))$('tobRates').innerHTML=Object.keys(TOB0).map(s=>`<label>${s} %<input class="num" inputmode="decimal" data-tob="${s}" value="${nv(S.cfg.tob[s])}"></label>`).join('');
 const insts=[...new Set(S.acc.map(a=>String(a.inst||'').trim()).filter(Boolean))];S.cfg.frn=S.cfg.frn||{};
 $('txFor').innerHTML=insts.map(i=>{const def=/revolut|bux|finst|kucoin|bitvavo|binance|coinbase|kraken|crypto\.com|bitpanda|robinhood|etoro|mexem|okx|bybit|gate|bitstamp|coinmerce|safepal|satoshi|degiro|trade republic/i.test(i)&&!/keytrade|bnp|fortis|belfius|kbc|argenta|ing/i.test(i);const on=S.cfg.frn[i]??def;return`<label style="display:flex;gap:10px;align-items:center;min-height:36px"><input type="checkbox" data-frn="${esc(i)}"${on?' checked':''} style="width:18px;height:18px;min-height:18px;accent-color:var(--sky)"> ${esc(i)}</label>`}).join('')||'<p class="mut">Geef je rekeningen eerst een instelling onder Vermogen.</p>'}
$('txY').onchange=uBelasting;
document.addEventListener('change',e=>{if(e.target.dataset.frn!=null){S.cfg.frn=S.cfg.frn||{};S.cfg.frn[e.target.dataset.frn]=e.target.checked;mark('cfg')}});

/* ---------- posities importeren ---------- */
let pi=null;
function fillPiAcc(){const L=S.acc.filter(a=>HOLD_T.includes(a.t));const v=$('piAcc').value;$('piAcc').innerHTML=L.map(a=>`<option value="${esc(a.id)}">${esc((a.n||TLBL(a.t))+(a.inst&&a.inst!==a.n?' · '+a.inst:''))}</option>`).join('')+'<option value="+s">+ Nieuwe effectenrekening</option><option value="+c">+ Nieuwe crypto-exchange</option><option value="+w">+ Nieuwe cold wallet</option>';if(v)$('piAcc').value=v}
const piGuess=(H,re)=>Math.max(-1,H.findIndex(x=>re.test(String(x).toLowerCase())));
function piSetup(rows,name){let hi=rows.findIndex(r=>r.filter(c=>/[a-z]/i.test(String(c))).length>=2);if(hi<0)hi=0;
 const H=rows[hi].map((x,i)=>String(x).trim()||'Kolom '+(i+1));pi={H,rows:rows.slice(hi+1).filter(r=>r.some(c=>String(c).trim())),name};
 const o=['<option value="-1">—</option>',...H.map((x,i)=>`<option value="${i}">${esc(x)}</option>`)].join('');['piS','piQ','piK','piT','piD'].forEach(id=>$(id).innerHTML=o);
 $('piD').value=piGuess(H,/(date|datum|time|tijd)/);{const a=S.acc.find(x=>x.id===$('piAcc').value);if(a?.lt&&+$('piT').value>=0){const d=pd(a.lt);d.setDate(d.getDate()+1);$('piFrom').value=ymd(d);$('piMode').value='a'}}
 $('piS').value=piGuess(H,/^(symbol|ticker|asset id|asset|munt|coin|currency|valuta|instrument|isin|pair|markt|product|name|naam|fonds)/);
 $('piQ').value=piGuess(H,/^(quantity|aantal|amount|balance|total|hoeveelheid|holding|units|stuks|filled amount|filled|trade quantity|qty)/);
 $('piK').value=piGuess(H,/^trade amount$/)>=0?piGuess(H,/^trade amount$/):piGuess(H,/(cost|kost|invested|ingelegd|aankoopwaarde|purchase value|book value|filled volume|trade amount|total value|total amount|totaal bedrag|transaction amount)/);
 $('piT').value=piGuess(H,/^(side|type|richting|soort|transaction type|order type|operation|actie)/);
 const pf=/bux/i.test(name)?'BUX':/kucoin/i.test(name)?'KuCoin':/finst/i.test(name)?'Finst':/revolut/i.test(name)?'Revolut X':/keytrade/i.test(name)?'Keytrade Bank':'';
 if(pf){const m=S.acc.find(a=>HOLD_T.includes(a.t)&&((a.inst||'')+(a.n||'')).toLowerCase().includes(pf.toLowerCase()));if(m)$('piAcc').value=m.id}
 $('piMap').hidden=false;$('piGo').hidden=false;$('piAi').hidden=!canAsk();piPreview()}
function piAgg(){if(!pi)return[];if(pi.pos)return pi.pos;const g=id=>{const i=+$(id).value;return i};const iS=g('piS'),iQ=g('piQ'),iK=g('piK'),iT=g('piT');if(iS<0||iQ<0)return[];const P={},TRS=[],DVS=[];const iD=+$('piD').value,from=$('piFrom').value;let lt='';
 pi.rows.forEach(r=>{let c=up(r[iS]);if(!c)return;if(iD>=0){const ds=String(r[iD]||'');const dd=/^\d{4}-\d{2}-\d{2}/.test(ds)?ds.slice(0,10):pDate(ds);if(from&&dd&&dd<from)return;if(dd&&dd>lt)lt=dd}let qcur='';if(/[-\/]/.test(c)&&!/^[A-Z]{2}[A-Z0-9]{9}\d$/.test(c)){const pr=c.split(/[-\/]/);c=pr[0];qcur=pr[1]||''}let q=Math.abs(+num(String(r[iQ]))||0),k=iK>=0?Math.abs(+num(String(r[iK]))||0):0;if(!q)return;if(qcur&&qcur!=='EUR'){seeFx(qcur);k=toEur(k,qcur)}const rd=iD>=0?(String(r[iD]||'').match(/^\d{4}-\d{2}-\d{2}/)?.[0]||pDate(String(r[iD]||''))):'';
  const t=iT>=0?String(r[iT]||'').toLowerCase():'';let sg=1,kc=1;
  if(t){if(/sell|verkoop|verkocht|sold|withdraw|opname|send|verzonden|uitgaand|out/.test(t)){sg=-1;kc=/sell|verkoop|verkocht|sold/.test(t)?-1:0}else if(/buy|koop|aankoop|bought|purchase/.test(t)){sg=1;kc=1}else if(/deposit|storting|receive|ontvangen|reward|staking|airdrop|dividend|interest|rente|bonus|in/.test(t)){sg=1;kc=0}else if(/fee|kosten/.test(t)){sg=-1;kc=0}}
  else{const raw=+num(String(r[iQ]))||0;if(raw<0)sg=-1}
  const p=P[c]=P[c]||{c,q:0,k:0};p.q+=sg*q;p.k+=kc*k;if(kc&&k&&rd)TRS.push({d:rd,c,w:kc>0?'B':'S',v:Math.round(k*100)/100});if(/dividend/.test(t)&&k&&rd)DVS.push({d:rd,c,a:Math.round(k*100)/100})});pi.lt=lt;pi.trs=TRS;pi.dvs=DVS;
 return Object.values(P).map(p=>({c:p.c,q:Math.round(p.q*1e8)/1e8,k:p.k>0?Math.round(p.k*100)/100:''})).filter(p=>Math.abs(p.q)>1e-9)}
function piPreview(){const P=piAgg();$('piPv').innerHTML='<tr><th>Symbool</th><th class="num">Aantal</th><th class="num">Kostprijs</th></tr>'+P.slice(0,40).map(p=>`<tr><td>${esc(p.c)}</td><td class="num">${esc(String(p.q).replace('.',','))}</td><td class="num">${p.k===''?'—':esc(f2(p.k))}</td></tr>`).join('')+(P.length>40?`<tr><td colspan="3" class="mut">… en ${P.length-40} meer</td></tr>`:'');$('piMsg').textContent=P.length?`${P.length} posities gevonden${pi.pos?' door '+aiName():''}. Controleer en neem over.`:'Kies de kolommen voor symbool en aantal.'}
['piS','piQ','piK','piT','piD','piFrom'].forEach(id=>$(id).addEventListener('change',()=>{if(pi)pi.pos=null;if(id==='piFrom'&&$('piFrom').value)$('piMode').value='a';piPreview()}));
$('piFile').addEventListener('change',async e=>{const file=e.target.files[0];e.target.value='';if(!file)return;$('piMap').hidden=true;$('piGo').hidden=true;$('piAi').hidden=true;$('piMsg').textContent='Bestand lezen…';
 try{let rows;if(/\.pdf$/i.test(file.name)||file.type==='application/pdf'){const L=await pdfLines(await file.arrayBuffer());pi={H:[],rows:[],name:file.name,text:L.filter(l=>l!=='<<pagina>>').join('\n')};$('piMap').hidden=true;$('piAi').hidden=!canAsk();$('piMsg').textContent='Een pdf met posities laat je best door een AI lezen.';if(autoAI())piAi();return}
  if(/\.xlsx?$/i.test(file.name)||/spreadsheet|ms-excel/.test(file.type))rows=await xlsxRows(file);
  else{const t=(await file.text()).replace(/^\uFEFF/,'');const tt=t.trim();if(tt.startsWith('[')||tt.startsWith('{')){const j=JSON.parse(tt);const arr=Array.isArray(j)?j:(j.data||j.items||j.balances||j.positions||[]);const keys=[...new Set(arr.flatMap(o=>Object.keys(o||{})))];rows=[keys,...arr.map(o=>keys.map(k=>o?.[k]==null?'':String(o[k])))]}else rows=parseCSV(t)}
  if(!rows||rows.length<2){$('piMsg').textContent='Dit bestand bevat geen leesbare regels.';return}
  $('dlBox')?.remove();const dl=deltaParse(rows,file.name);if(dl){pi={H:[],rows:[],name:file.name};deltaShow(dl);return}
  pi=null;piSetup(rows,file.name);pi.text=rows.slice(0,400).map(r=>r.join(' ; ')).join('\n')}
 catch(err){$('piMsg').textContent='Dit bestand kan niet gelezen worden.'}});
async function piAi(){if(!pi?.text)return;$('piAi').disabled=true;$('piMsg').textContent=aiMode()==='paste'?'Kopieer de opdracht naar je AI-app…':'Claude leest het bestand…';
 try{const j=await askJSON(`Hieronder staat een export van een beleggingsplatform, bank of cryptobeurs (bestand: ${pi.name}). Bepaal de huidige posities. Is het een lijst met transacties (aankopen, verkopen, stortingen, opnames), tel ze dan op tot het huidige aantal per symbool en de netto kostprijs in euro. Antwoord met alleen JSON:
[{"symbool":"VWCE.DE of BTC","aantal":1.5,"kostprijs":1234.56}]
Gebruik voor effecten het beurssymbool (of de ISIN als er geen symbool is), voor crypto het muntsymbool. Laat kostprijs leeg ("") als die onbekend is. Cash in euro als symbool "EUR".
Inhoud:
${pi.text.slice(0,60000)}`,{cache:false});
  pi.pos=(Array.isArray(j)?j:[]).map(x=>({c:up(x.symbool),q:+x.aantal||0,k:x.kostprijs===''||x.kostprijs==null?'':Math.round((+x.kostprijs||0)*100)/100})).filter(x=>x.c&&x.q);$('piMap').hidden=false;$('piGo').hidden=!pi.pos.length;piPreview()}
 catch(e){$('piMsg').textContent=e?.code==='not_granted'?'Claude mag dit bestand niet lezen.':'Claude kon het bestand niet lezen; probeer opnieuw.'}finally{$('piAi').disabled=false}}
$('piAi').onclick=piAi;
$('piGo').onclick=()=>{if(pi?.delta)return deltaApply();const P=piAgg();if(!P.length)return;let id=$('piAcc').value,a=S.acc.find(x=>x.id===id);
 if(!a){const t=id==='+c'?'Crypto':id==='+w'?'Cold wallet':'ETF / aandelen';const nm=/bux/i.test(pi.name)?'BUX':/kucoin/i.test(pi.name)?'KuCoin':/finst/i.test(pi.name)?'Finst':/revolut/i.test(pi.name)?'Revolut X':t==='Cold wallet'?'Cold wallet':'Nieuwe rekening';a={id:uid(),n:nm,inst:nm==='Nieuwe rekening'?'':nm,t,s:0,h:[]};S.acc.push(a)}
 const before=JSON.parse(JSON.stringify(a.h||[]));const old={};(a.h||[]).forEach(x=>old[up(x.c)]=x);
 if($('piMode').value==='r')a.h=P.map(p=>({id:old[p.c]?.id||uid(),c:p.c,q:p.q,k:p.k!==''?p.k:(old[p.c]?.k??'')}));
 else{a.h=a.h||[];P.forEach(p=>{const o=a.h.find(x=>up(x.c)===p.c);if(o){o.q=Math.round(((+o.q||0)+p.q)*1e8)/1e8;if(p.k!=='')o.k=Math.round(((+o.k||0)+p.k)*100)/100}else a.h.push({id:uid(),c:p.c,q:p.q,k:p.k})})}
 if(pi.lt&&(!a.lt||pi.lt>a.lt))a.lt=pi.lt;if(pi.trs)addTrades(a,pi.trs);if(pi.dvs)addDivs(a,pi.dvs);mark('acc');fillPiAcc();$('piAcc').value=a.id;rPx();uBel();$('piMsg').textContent=`${P.length} posities overgenomen in ${a.n}. Werk de koersen bij om de waarde te zien.`;$('piMap').hidden=true;$('piGo').hidden=true;pi=null;
 toast('Posities overgenomen',()=>{a.h=before;mark('acc');uBel()})};


async function geckoPx(cs){if(!cs.length)return'';const b=$('pxFetch');b.disabled=true;$('pxMsg').textContent='Koersen ophalen bij CoinGecko…';
 const api='https://api.coingecko.com/api/v3/',cl=c=>String(c).toUpperCase().replace(/[^A-Z0-9]/g,''),wait=ms=>new Promise(r=>setTimeout(r,ms));
 const ID={BTC:'bitcoin',ETH:'ethereum',SOL:'solana',XRP:'ripple',ADA:'cardano',DOGE:'dogecoin',DOT:'polkadot',LINK:'chainlink',UNI:'uniswap',LTC:'litecoin',BCH:'bitcoin-cash',XLM:'stellar',VET:'vechain',SUI:'sui',USDC:'usd-coin',USDT:'tether',CRO:'crypto-com-chain',GT:'gatechain-token',WLD:'worldcoin-wld',XVS:'venus',BNB:'binancecoin',TRX:'tron',AVAX:'avalanche-2',MATIC:'matic-network',POL:'polygon-ecosystem-token',ATOM:'cosmos',SHIB:'shiba-inu',PEPE:'pepe',NEAR:'near',APT:'aptos',ARB:'arbitrum',OP:'optimism',ALGO:'algorand',HBAR:'hedera-hashgraph',ICP:'internet-computer',FIL:'filecoin',AAVE:'aave',INJ:'injective-protocol',KAS:'kaspa',TON:'the-open-network',SFP:'safepal',PLA:'playdapp',KCS:'kucoin-shares',FTM:'fantom',SAND:'the-sandbox',MANA:'decentraland',GRT:'the-graph',CHZ:'chiliz',EGLD:'elrond-erd-2',XTZ:'tezos',EOS:'eos',QNT:'quant-network',RNDR:'render-token',RENDER:'render-token',FET:'fetch-ai',TAO:'bittensor',ONDO:'ondo-finance',SEI:'sei-network',TIA:'celestia',JUP:'jupiter-exchange-solana',BONK:'bonk',WIF:'dogwifcoin',FLOKI:'floki',TRUMP:'official-trump',MELANIA:'melania-meme',EURC:'euro-coin',DAI:'dai',PAXG:'pax-gold',XMR:'monero',ETC:'ethereum-classic',HYPE:'hyperliquid',ENA:'ethena',CAKE:'pancakeswap-token',S:'sonic-3',IMX:'immutable-x',STX:'blockstack',LDO:'lido-dao',MKR:'maker',CRV:'curve-dao-token',KAVA:'kava',ZEC:'zcash',DASH:'dash',NEO:'neo',IOTA:'iota',ROSE:'oasis-network',ONE:'harmony',ZIL:'zilliqa',BAT:'basic-attention-token',ENJ:'enjincoin',AXS:'axie-infinity',GALA:'gala',APE:'apecoin',FLR:'flare-networks',XDC:'xdce-crowd-sale',CFX:'conflux-token',JASMY:'jasmycoin',SXP:'swipe',TWT:'trust-wallet-token'};
 let n=0;const got=new Set();
 try{const ids=[...new Set(cs.map(c=>ID[cl(c)]).filter(Boolean))];
  for(let k=0;k<ids.length;k+=100){const j=await (await fetch(api+'simple/price?vs_currencies=eur&ids='+encodeURIComponent(ids.slice(k,k+100).join(',')))).json();cs.forEach(c=>{const id=ID[cl(c)],v=+j?.[id]?.eur;if(id&&v>0&&!got.has(c)){S.px[c]={p:v,d:today()};got.add(c);n++}})}
  let rest=cs.filter(c=>!got.has(c));const sy=[...new Set(rest.map(cl).filter(Boolean))];
  for(let k=0;k<sy.length;k+=25){try{const j=await (await fetch(api+'simple/price?vs_currencies=eur&symbols='+encodeURIComponent(sy.slice(k,k+25).join(',').toLowerCase()))).json();rest.forEach(c=>{const v=+j?.[cl(c).toLowerCase()]?.eur;if(v>0&&!got.has(c)){S.px[c]={p:v,d:today()};got.add(c);n++}})}catch(_){}}
  rest=cs.filter(c=>!got.has(c));
  for(const c of rest.slice(0,15)){try{$('pxMsg').textContent=`${c} zoeken bij CoinGecko…`;const s=await (await fetch(api+'search?query='+encodeURIComponent(cl(c)))).json();const coin=(s.coins||[]).find(x=>String(x.symbol).toUpperCase()===cl(c));if(!coin){await wait(1200);continue}const q=await (await fetch(api+'simple/price?vs_currencies=eur&ids='+encodeURIComponent(coin.id))).json();const v=+q?.[coin.id]?.eur;if(v>0){S.px[c]={p:v,d:today()};got.add(c);n++}await wait(1200)}catch(_){}}
  mark('px');rVermogen();uBel();b.disabled=false;const miss=cs.filter(c=>!got.has(c));return`${n} van ${cs.length} cryptokoersen bijgewerkt via CoinGecko.${miss.length?` Niet gevonden: ${miss.slice(0,12).join(', ')}${miss.length>12?'…':''}. Vul die zelf in of probeer later opnieuw (CoinGecko beperkt het aantal opvragingen per minuut).`:''}`}
 catch(e){mark('px');b.disabled=false;return n?`${n} van ${cs.length} cryptokoersen bijgewerkt; daarna weigerde CoinGecko (te veel opvragingen). Probeer over een minuut opnieuw.`:'Cryptokoersen ophalen lukte niet — controleer je internetverbinding of probeer over een minuut opnieuw.'}}
if(window.MF_APK){$('pxFetch').hidden=false;$('apiCard').hidden=false}
setTimeout(()=>{try{aiSt()}catch(e){}},400);


/* ---------- app-updates (Android) ---------- */
const REPO='davyjoos-cmyk/financetool';
const ghTok=()=>'';
let upd=null;
const AV=()=>{try{return{c:+window.Android.versionCode()||0,n:String(window.Android.versionName()||'')}}catch(e){return{c:0,n:''}}};
function sheet(t,b,btns,bar){$('usT').textContent=t;$('usB').innerHTML=b;$('usBar').hidden=!bar;$('usBtns').innerHTML=btns.map(([id,l,c])=>`<button class="btn ${c||''}" data-us="${id}">${l}</button>`).join('');$('updSheet').hidden=false}
const closeUpd=()=>{$('updSheet').hidden=true};
async function checkUpd(manual){const b=$('upd');if(manual){b.textContent='Zoeken…';b.disabled=true}
 try{const tok=ghTok();const r=await fetch(`https://api.github.com/repos/${REPO}/releases/latest`,{headers:{Accept:'application/vnd.github+json',...(tok?{Authorization:'Bearer '+tok}:{})}});
  if(r.status===404||r.status===401||r.status===403){upd=null;b.classList.remove('new');b.textContent='Update';if(manual)sheet('Updates niet gevonden','GitHub gaf geen release terug. Probeer het later opnieuw.',[['close','Sluiten','ghost']]);return}
  const j=await r.json();const n=parseInt(String(j.tag_name||'').split('.').pop())||0;const a=(j.assets||[]).find(x=>/\.apk$/i.test(x.name));
  upd={n,tag:String(j.tag_name||''),url:a?.url||'',size:a?.size||0,body:String(j.body||'')};try{localStorage.setItem('mf-upd-checked',today())}catch(e){}
  const v=AV();$('verTxt').textContent=`Geïnstalleerd: ${v.n||'?'} · nieuwste op GitHub: ${upd.tag}`;
  if(n>v.c&&a){b.classList.add('new');b.textContent='Update '+upd.tag;if(manual)askInstall()}else{b.classList.remove('new');b.textContent='Update';if(manual)toast(`Je hebt de nieuwste versie (${v.n})`)}
 }catch(e){if(manual)toast('Zoeken lukte niet — ben je online?')}finally{b.disabled=false}}
function askInstall(){if(!upd)return;sheet(`Versie ${esc(upd.tag)} installeren?`,`${esc(upd.body)}<br><br>Grootte ${Math.max(1,Math.round(upd.size/1024))} kB. Je gegevens blijven behouden.`,[['go','Installeren'],['close','Later','ghost']])}
function startInstall(){let ok=true;try{ok=!!window.Android.canInstall()}catch(e){}
 if(!ok){sheet('Toestemming nodig','Sta eenmalig toe dat <b>Mijn financiën</b> apps mag installeren. Zet de schakelaar aan, kom terug en tik nogmaals op Installeren.',[['perm','Naar instellingen'],['go','Installeren'],['close','Later','ghost']]);return}
 sheet(`Versie ${esc(upd.tag)} downloaden`,'Even geduld…',[],true);$('usP').style.width='0%';window.Android.installUpdate(upd.url,ghTok())}
window.__upd=(type,msg)=>{if(type==='progress'){$('usP').style.width=Math.max(2,+msg||0)+'%';$('usB').textContent=`Downloaden… ${Math.round(+msg||0)}%`}
 else if(type==='installing')sheet('Installeren','Android vraagt je zo om de update te bevestigen. De app sluit en start opnieuw in de nieuwe versie.',[['close','Sluiten','ghost']]);
 else if(type==='error')sheet('Update mislukt',esc(msg||'Onbekende fout'),[['go','Opnieuw proberen'],['close','Sluiten','ghost']])};
$('usBtns').addEventListener('click',e=>{const a=e.target.dataset.us;if(a==='close')closeUpd();if(a==='go')startInstall();if(a==='perm'){try{window.Android.openInstallSettings()}catch(_){}}if(a==='set'){closeUpd();location.hash='instellingen'}});
$('upd').onclick=()=>{if(upd&&upd.n>AV().c&&upd.url)askInstall();else checkUpd(true)};
$('ghCheck').onclick=()=>checkUpd(true);
let shareQ=null;
function impLoading(msg){const b=$('impBox');b.open=true;b.classList.add('busy');$('impGo').disabled=true;$('impGo').textContent='Bezig met lezen…';$('impCnt').textContent='';$('impMsg').innerHTML=`<span class="impload"><i aria-hidden="true"></i>${esc(msg)}</span>`;window.scrollTo(0,0)}
function impEnd(){document.body.classList.remove('shareMode');$('impBox').classList.remove('busy');$('impGo').disabled=false;$('impGo').textContent='Importeren';$('impCnt').textContent=''}
function routeShare(file){if(locked){shareQ=file;return}
 const files=Array.isArray(file)?file:[file];const isImg=f=>/^image\//.test(f.type)&&!/svg/.test(f.type);const docs=files.filter(f=>!isImg(f)),imgs=files.filter(isImg);
 if(docs.length){document.body.classList.add('shareMode');impLoading(docs.length>1?`${docs.length} bestanden worden gelezen…`:`${docs[0].name} wordt gelezen…`)}
 location.hash='verrichtingen';setTimeout(()=>{if(docs.length){const dt=new DataTransfer();docs.forEach(f=>dt.items.add(f));$('impBox').open=true;$('csvFile').files=dt.files;$('csvFile').dispatchEvent(new Event('change'));window.scrollTo(0,0)}
  else if(imgs.length>1){x3Bulk(imgs)}else if(imgs.length){const dt=new DataTransfer();dt.items.add(imgs[0]);resetForm();$('rcPick').files=dt.files;$('rcPick').dispatchEvent(new Event('change'));toast('Bonnetje ontvangen')}},120)}
window.__shared=()=>{let j='';try{j=window.Android.takeShare()}catch(e){}if(!j)return;try{const o=JSON.parse(j);const mk=o=>{const bin=atob(o.b64),u=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);return new File([u],o.name||'gedeeld',{type:o.mime||''})};routeShare(Array.isArray(o)?o.map(mk):mk(o))}catch(e){toast('Gedeeld bestand kon niet gelezen worden')}};
if(window.MF_APK&&window.Android){setTimeout(()=>window.__shared(),700);$('upd').hidden=false;$('updCard').hidden=false;const v=AV();$('verTxt').textContent=`Geïnstalleerd: ${v.n||'?'}`;setTimeout(()=>checkUpd(false),1500)}
$('apiSave').onclick=()=>{const v=$('apiKey').value.trim();if(!/^sk-ant-/.test(v)){toast('Dat lijkt geen Claude API-sleutel');return}try{localStorage.setItem('mf-api-key',v)}catch(e){}$('apiKey').value='';toast('Sleutel opgeslagen op dit toestel');refreshCaps().then(aiSt)};
$('apiDel').onclick=()=>{try{localStorage.removeItem('mf-api-key')}catch(e){}toast('Sleutel verwijderd');refreshCaps();aiSt()};
const lsG=k=>{try{return localStorage.getItem(k)||''}catch(e){return''}};
function aiSt(){const o=window.MF_APK?[['claude','Claude met sleutel (Gemini alleen als reserve)'],['paste','Kopiëren en plakken in je AI-app']]:[['auto','Ingebouwde Claude'],['paste','Kopiëren en plakken in je AI-app']];$('aiProv').innerHTML=o.map(([v,l])=>`<option value="${v}">${l}</option>`).join('');$('apiSt').textContent=lsG('mf-api-key')?'ingesteld ✓':'niet ingesteld';$('gemSt').textContent=lsG('mf-gemini-key')?'ingesteld ✓':'niet ingesteld';{const m=lsG('mf-ai');$('aiProv').value=m==='gemini'?'claude':m||(window.MF_APK?(lsG('mf-api-key')||lsG('mf-gemini-key')?'claude':'paste'):'auto')}if(!$('aiProv').value)$('aiProv').value=window.MF_APK?'paste':'auto'}
const aiName=()=>aiMode()==='paste'?'je AI-app':window.MF_APK&&window.MF_PROV?(window.MF_PROV()==='gemini'?'Gemini':'Claude'):'Claude';
$('gemSave').onclick=()=>{const v=$('gemKey').value.trim();if(!/^AIza[\w-]{20,}$/.test(v)){toast('Dat lijkt geen Gemini API-sleutel (begint met AIza)');return}try{localStorage.setItem('mf-gemini-key',v);if(lsG('mf-ai')==='gemini')localStorage.setItem('mf-ai','claude')}catch(e){}$('gemKey').value='';toast(lsG('mf-api-key')?'Gemini-sleutel opgeslagen: alleen als reserve als Claude niet lukt':'Gemini-sleutel opgeslagen: wordt gebruikt tot je een Claude-sleutel invult');refreshCaps().then(aiSt)};
$('gemDel').onclick=()=>{try{localStorage.removeItem('mf-gemini-key')}catch(e){}toast('Gemini-sleutel verwijderd');refreshCaps().then(aiSt)};
$('aiProv').onchange=()=>{const v=$('aiProv').value;try{v==='auto'?localStorage.removeItem('mf-ai'):localStorage.setItem('mf-ai',v)}catch(e){}refreshCaps().then(aiSt);toast(v==='paste'?'Je kopieert de opdracht zelf naar je AI-app':v==='auto'?'De ingebouwde Claude wordt gebruikt':(v==='gemini'?'Gemini':'Claude')+' wordt gebruikt'+((v==='gemini'?lsG('mf-gemini-key'):lsG('mf-api-key'))?'':' zodra je hieronder een sleutel invult'))};
$('bFile').addEventListener('change',async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;$('io').value=await f.text();$('bLoad').click()});

/* ---------- automatische back-up (Android) ---------- */
async function autoBackup(force){if(!window.MF_APK||S.demo)return;if(S.cfg.ab===false&&!force)return;const last=S.cfg.abd||'';
 if(!force&&last&&(pd(today())-pd(last))/864e5<7)return;try{const d=await claude.use('downloads');if(!d)return;await d.save({filename:`mijn-financien-backup-${today()}.json`,data:backup()});S.cfg.abd=today();mark('cfg');rInstAb()}catch(e){}}
function rInstAb(){if(!window.MF_APK)return;$('abRow').hidden=false;$('abOn').checked=S.cfg.ab!==false;$('abTxt').textContent=S.cfg.abd?'· laatste: '+dLbl(S.cfg.abd):''}
$('abOn').onchange=()=>{S.cfg.ab=$('abOn').checked;mark('cfg');if(S.cfg.ab)autoBackup(true)};
if(window.MF_APK){rInstAb();setTimeout(()=>autoBackup(false),6000)}


/* ---------- Android: meldingen, vingerafdruk, widget ---------- */
const APKB=window.MF_APK&&window.Android&&window.Android.schedule;
const hid=s=>{let h=0;for(const ch of String(s))h=(h*31+ch.charCodeAt(0))|0;return Math.abs(h)%2000000000+1};
function at9(d){const x=new Date(d);x.setHours(9,0,0,0);return x.getTime()}
function scheduleNotifs(){if(!APKB||!S.cfg.nt||S.demo)return;const L=[];
 payments(45).forEach(p=>{const d=new Date(p.d);d.setDate(d.getDate()-1);L.push({id:hid('p'+p.s.id+ymd(p.d)),at:at9(d),t:'Betaling morgen',b:`${p.s.n}: ${f2(p.s.a)}`})});
 S.docs.filter(d=>d.e).forEach(d=>[30,7].forEach(n=>{const x=pd(d.e);x.setDate(x.getDate()-n);L.push({id:hid('d'+d.id+n),at:at9(x),t:`${DOCT.includes(d.t)?d.t:'Document'} loopt af over ${n} dagen`,b:d.n||'Archief'})}));
 S.goal.filter(g=>g.by).forEach(g=>{const x=pd(g.by+'-01');x.setDate(x.getDate()-14);L.push({id:hid('g'+g.id),at:at9(x),t:'Streefdatum nadert',b:`${g.n}: nog ${f((+g.d||0)-(+g.h||0))}`})});
 {const now=new Date();for(let k=0;k<3;k++){const d=new Date(now.getFullYear(),now.getMonth()+k,3);if(d.getTime()<Date.now())continue;L.push({id:hid('imp'+ymd(d)),at:at9(d),t:'Afschriften inlezen',b:`Lees je afschriften van ${mLbl(ymd(new Date(d.getFullYear(),d.getMonth()-1,1)).slice(0,7))} in, dan blijft je overzicht volledig.`})}}
 {const now=new Date();for(let k=0;k<3;k++){const d=new Date(now);d.setDate(d.getDate()+((7-d.getDay())%7)+7*k);d.setHours(19,0,0,0);if(d.getTime()<Date.now())continue;L.push({id:hid('wk'+ymd(d)),at:d.getTime(),t:'Je week in cijfers',b:k===0?weekTxt():'Bekijk wat je deze week uitgaf tegenover je budget.'})}}
 {const now=new Date();for(let k=0;k<3;k++){const d=new Date(now.getFullYear(),now.getMonth()+k,8);if(d.getTime()<Date.now()||!S.lb.length||S.lb.some(l=>l.per===ym(new Date(d.getFullYear(),d.getMonth()-1,1))))continue;L.push({id:hid('lb'+ymd(d)),at:at9(d),t:'Loonbrief inlezen',b:'Deel je loonbrief van vorige maand met de app.'})}}
 plOf('inv').filter(x=>x.st!=='paid'&&!x.dom&&!x.credit&&x.due).forEach(x=>{const d=pd(x.due);const d3=new Date(d);d3.setDate(d3.getDate()-3);L.push({id:hid('inv3'+x.id),at:at9(d3),t:'Factuur betalen',b:`${x.lev}: ${f2(x.a)} vóór ${dLbl(x.due)}`});L.push({id:hid('inv0'+x.id),at:at9(d),t:'Factuur vervalt vandaag',b:`${x.lev}: ${f2(x.a)}`})});
 {const l=bkLast();const due=l?xAddD(l,30):today();const d=pd(due<today()?xAddD(today(),1):due);L.push({id:hid('bk'+due),at:at9(d),t:'Tijd voor een back-up',b:'Deel een back-up naar bv. Google Drive, zodat je gegevens veilig zijn als je telefoon stuk gaat.'})}
 plOf('war').filter(w=>w.to).forEach(w=>{const x=pd(w.to);x.setDate(x.getDate()-30);L.push({id:hid('war'+w.id),at:at9(x),t:'Garantie loopt af over 30 dagen',b:w.n||'Garantie'})});
 plOf('mt').filter(m=>m.d&&+m.iv).forEach(m=>{const x=pd(xAddMo(m.d,+m.iv));x.setDate(x.getDate()-7);L.push({id:hid('mt'+m.id+m.d),at:at9(x),t:`Onderhoud ${m.o||''}`.trim(),b:`${m.n||'Onderhoud'} over een week`})});
 plOf('tax').filter(x=>x.st!=='ok'&&x.d&&+x.a<0).forEach(x=>{const d=pd(x.d);d.setDate(d.getDate()-7);L.push({id:hid('tax'+x.id),at:at9(d),t:'Belasting betalen',b:`${f2(-x.a)} uiterlijk op ${dLbl(x.d)}`})});
 try{S.acc.filter(a=>a.t==='Maaltijdcheques'||a.t==='Ecocheques').forEach(a=>{const q=xChq(a);if(q.nx){const d=pd(q.nx.exp);d.setDate(d.getDate()-14);L.push({id:hid('chq'+a.id+q.nx.exp),at:at9(d),t:`${a.t} vervallen binnenkort`,b:`${f2(q.nx.rest)} vervalt op ${dLbl(q.nx.exp)}`})}})}catch(e){}
 try{const td=today();S.cfg.ntD=S.cfg.ntD||{};xShort().forEach(x=>{const k='sh'+x.a.id+td;if(!S.cfg.ntD[k]){S.cfg.ntD[k]=1;window.Android.notifyNow(hid(k),'Tekort dreigt',`${x.a.n}: ${f2(x.b)} op de rekening, ${f2(x.need)} aan betalingen deze week`)}});xMand().filter(m=>m.nw).forEach(m=>{const k='md'+m.m;if(!S.cfg.ntD[k]){S.cfg.ntD[k]=1;window.Android.notifyNow(hid(k),'Nieuwe domiciliëring',`${m.name}: ${f2(m.a)}`)}});Object.keys(S.cfg.ntD).forEach(k=>{if(k.startsWith('sh')&&!k.endsWith(td))delete S.cfg.ntD[k]})}catch(e){}
 try{priceRises().slice(0,3).forEach(r=>{S.cfg.prN=S.cfg.prN||{};if(!S.cfg.prN[r.key]){S.cfg.prN[r.key]=1;window.Android.notifyNow(hid('pr'+r.key),'Duurder geworden',`${r.name}: ${f2(r.p0)} → ${f2(r.la)} per ${r.per}`)}})}catch(e){}
 try{window.Android.schedule(JSON.stringify(L.filter(x=>x.at>Date.now()).sort((a,b)=>a.at-b.at).slice(0,60)))}catch(e){}
 const m=curPer(),st=monthStats(m);S.cfg.nb=S.cfg.nb||{};let ch=false;
 S.cats.filter(c=>c.g==='var').forEach(c=>{const b=c.ro?avail(c,m):budOf(c),s=st.by[c.id]||0,k=m+c.id;if(b&&s>b&&!S.cfg.nb[k]){S.cfg.nb[k]=1;ch=true;try{window.Android.notifyNow(hid('b'+k),'Boven budget',`${c.n}: ${f(s)} van ${f(b)}`)}catch(e){}}});
 if(ch)mark('cfg')}
function widgetPush(){if(!APKB||S.demo)return;try{const st=monthStats(curPer()),pl=plan();const dl=Math.max(1,Math.round((pd(per(curPer())[1])-pd(today()))/864e5));const left=sum(S.cats.filter(c=>c.g==='var'),c=>(c.ro?avail(c,curPer()):budOf(c))-(st.by[c.id]||0));
 window.Android.updateWidget(JSON.stringify({l1:left>=0?'Vandaag nog te besteden':'Boven budget',v1:left>=0?f(left/dl):f(-left),...(S.cfg.wg==='safe'&&xSafe()?{l2:'Veilig tot je loon',v2:f(xSafe().safe)}:{l2:'Nettovermogen',v2:f(netW())}),u:'bijgewerkt '+new Date().toLocaleString('nl-BE',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})}))}catch(e){}}
let ntT=null;function apkRefresh(){if(!APKB)return;clearTimeout(ntT);ntT=setTimeout(()=>{scheduleNotifs();widgetPush()},1500)}
function rNt(){if(!APKB)return;$('ntCard').hidden=false;$('ntOn').checked=!!S.cfg.nt;let cb=false;try{cb=window.Android.canBio()}catch(e){}$('bioRow').hidden=!cb;$('bioOn').checked=!!S.cfg.bio;$('bioOn').disabled=!S.cfg.pin;$('bioTxt').textContent=cb?(S.cfg.pin?'':'Stel eerst een pincode in; die blijft je reserve.'):''}
$('ntOn').onchange=()=>{if($('ntOn').checked){try{window.Android.askNotif()}catch(e){}}else{S.cfg.nt=false;mark('cfg');try{window.Android.schedule('[]')}catch(e){}}};
$('bioOn').onchange=()=>{S.cfg.bio=$('bioOn').checked;mark('cfg')};
$('lkBio').onclick=()=>{try{window.Android.authBio()}catch(e){}};
{const prev=window.__upd;window.__upd=(type,msg)=>{
 if(type==='notif'){S.cfg.nt=msg==='1';mark('cfg');rNt();if(S.cfg.nt){scheduleNotifs();toast('Meldingen staan aan')}else toast('Meldingen zijn niet toegestaan in Android');return}
 if(type==='bio'){if(msg==='ok'&&locked){locked=false;$('lock').hidden=true;lastAct=Date.now();if(shareQ){const f0=shareQ;shareQ=null;setTimeout(()=>routeShare(f0),50)}}return}
 prev&&prev(type,msg)}}
if(APKB){rNt();setTimeout(()=>{scheduleNotifs();widgetPush()},2500)}


/* ---------- automatisch importeren (Android) ---------- */
const AND=window.MF_APK&&window.Android&&window.Android.takeNotifs;
const N_AMT=/([+-])?\s?€\s?(\d{1,3}(?:[.\s]\d{3})*(?:,\d{2}|\.\d{2}))|([+-])?(\d{1,3}(?:[.\s]\d{3})*(?:,\d{2}|\.\d{2}))\s?(?:€|EUR)/i;
function notifToTx(o){const t=(String(o.t||'')+' '+String(o.x||'')).replace(/\s+/g,' ').trim();
 if(/saldo|balance|limiet|aanbieding|promo|cashback|verificatie|bevestig|aanmeld|login|code|wachtwoord|rente|interest/i.test(t)&&!/betaald|paid|spent|uitgegeven|ontvangen|received|afgeschreven/i.test(t))return null;
 if(!ntPay(String(o.l||'')+' '+String(o.p||''),t))return null;
 const m=t.match(N_AMT);if(!m)return null;const v=+num((m[2]||m[4]||'').replace(/\s/g,''));if(!v)return null;const sg=m[1]||m[3]||'';
 const inc=sg==='+'||(sg!=='-'&&/ontvangen|received|gestort|storting|terugbetaling|refund|teruggestort|bijgeschreven|credited|added|money in|payment from|betaling van/i.test(t)&&!/betaald|paid|spent|uitgegeven|afgeschreven|debited|aankoop|purchase/i.test(t));
 let n='';const mm=t.replace(m[0],' ').match(/\b(?:bij|at|aan|to|naar|van|from|in)\s+([A-Za-zÀ-ÿ0-9&'*][^.,!?\n€]{1,50})/i);n=(mm?mm[1]:String(o.t||'')).replace(/\s+(op|on|om|at)\s+\d.*$/i,'').trim().slice(0,60)||String(o.l||'Melding');
 const a=inc?v:-v,d=ymd(new Date(+o.w||Date.now()));const lab=String(o.l||'')+' '+String(o.p||'');
 const acc=S.acc.find(x=>own(x)&&x.t==='Zichtrekening'&&(/revolut/i.test(lab)?/revolut/i.test((x.inst||'')+x.n):/easy|bnp|fortis/i.test(lab)?/bnp|fortis/i.test((x.inst||'')+x.n):/keytrade/i.test(lab)&&/keytrade/i.test((x.inst||'')+x.n)));
 let c=P_OWN.test(n)?'tr':categorize(n,a);if(!c&&a>0)c='inc';const xd=mergeX(detailsOf(t),{'Bron':'Melding van '+(String(o.l||o.p||'bankapp').trim()),'Tijdstip melding':new Date(+o.w||Date.now()).toLocaleTimeString('nl-BE',{hour:'2-digit',minute:'2-digit'})},{'Originele tekst':t});return{id:uid(),d,a,n,c,src:'notif',...(acc?{ac:acc.id}:{}),...(xd?{x:xd}:{})}}
function pullNotifs(){if(!AND||!S.cfg.nl||S.demo)return;let q=[];try{q=JSON.parse(window.Android.takeNotifs()||'[]')}catch(e){}if(!q.length)return;
 const have=new Set(S.tx.map(dKey)),added=[],ms=new Set();q.forEach(o=>{const t=notifToTx(o);if(!t)return;const k=dKey(t);if(have.has(k))return;have.add(k);S.tx.push(t);added.push(t.id);ms.add('tx-'+t.d.slice(0,7))});
 if(!added.length)return;mark(...ms);if(view==='verrichtingen')rVerrichtingen();else R[view]&&R[view]();
 toast(`${added.length} verrichting${added.length===1?'':'en'} uit meldingen`,()=>{const s=new Set(added);S.tx=S.tx.filter(t=>!s.has(t.id));mark(...ms);R[view]&&R[view]()})}
function rAuto(){if(!AND)return;$('aiCard').hidden=false;let acc=false;try{acc=window.Android.notifAccess()}catch(e){}
 $('nlState').textContent=acc?'Toegang tot meldingen staat aan.':'Toegang tot meldingen staat nog uit.';$('nlAccess').hidden=acc;$('nlOn').checked=!!S.cfg.nl;
 let apps={};try{apps=JSON.parse(window.Android.notifApps()||'{}')}catch(e){}const E=Object.entries(apps).sort((a,b)=>b[1].n-a[1].n);
 $('nlApps').innerHTML=E.length?E.map(([p,a])=>`<label style="display:flex;gap:10px;align-items:center;min-height:36px"><input type="checkbox" data-nla="${esc(p)}"${a.on?' checked':''} style="width:18px;height:18px;min-height:18px;accent-color:var(--sky)"> ${esc(a.l||p)} <span class="mut" style="font-size:12px">${a.n} meldingen met een bedrag${NT_MAIL.test(a.l+' '+p)?' · enkel betaalberichten van je bank':''}</span></label>`).join(''):`<p class="mut" style="font-size:13px">${acc?'Nog geen meldingen met een bedrag gezien. Zodra je bankapp er een stuurt, verschijnt die hier.':''}</p>`;
 let fn='';try{fn=window.Android.folderName()}catch(e){}$('fdState').textContent=fn?`Gevolgde map: ${fn}`:'Nog geen map gekozen.';$('fdScan').hidden=$('fdStop').hidden=!fn;$('fdPick').textContent=fn?'Andere map kiezen':'Map kiezen'}
$('nlAccess').onclick=()=>{try{window.Android.openNotifAccess()}catch(e){}};
$('nlOn').onchange=()=>{S.cfg.nl=$('nlOn').checked;mark('cfg');if(S.cfg.nl)pullNotifs()};
document.addEventListener('change',e=>{const p=e.target.dataset.nla;if(p!=null){try{window.Android.setNotifApp(p,e.target.checked)}catch(_){}}});
$('fdPick').onclick=()=>{try{window.Android.pickFolder()}catch(e){}};
$('fdScan').onclick=()=>{$('fdState').textContent='Map controleren…';try{window.Android.scanFolder()}catch(e){}};
$('fdStop').onclick=()=>{try{window.Android.clearFolder()}catch(e){}rAuto();toast('Map wordt niet meer gevolgd')};
let fdBusy=false;
async function folderFiles(){let j='';try{j=window.Android.takeFolder()}catch(e){}let L=[];try{L=JSON.parse(j||'[]')}catch(e){}if(!L.length)return;
 const files=L.map(o=>{const bin=atob(o.b64),u=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);return new File([u],o.name,{type:o.mime||''})});
 fdBusy=true;location.hash='verrichtingen';await new Promise(r=>setTimeout(r,150));$('impBox').open=true;await onMulti(files);
 const n=mfRes.length&&impRows.length?impRows.filter(x=>x.st==='new'||x.st==='merge').length:0;if(n)$('impGo').click();else if(mfRes.length){csv=null;$('impMap').hidden=true}
 const seen=mfRes.filter(r=>r.seen).length,B=(typeof x26Last!=='undefined'&&x26Last)||{n:0,dup:0,link:0};
 const bits=[mfRes.length?`${n} verrichtingen toegevoegd`:'',seen?`${seen} uittreksel${seen===1?' was':'s waren'} al ingelezen`:'',B.n?`${B.n} kassabon${B.n===1?'':'nen'} verwerkt${B.link?` (${B.link} aan een betaling gekoppeld)`:''}`:'',B.dup?`${B.dup} kassabon${B.dup===1?' stond':'nen stonden'} er al`:''].filter(Boolean);
 toast(`${files.length} nieuw${files.length===1?' bestand':'e bestanden'} uit je map: ${bits.join(', ')||'niets nieuws'}`);fdBusy=false}
window.__fold=folderFiles;
const EX=[['kucoin','KuCoin',true],['bitvavo','Bitvavo',false],['kraken','Kraken',false],['revolutx','Revolut X',false]];
function rEx(){if(!AND)return;$('exCard').hidden=false;S.cfg.exa=S.cfg.exa||{};const accs=S.acc.filter(a=>isCx(a.t));
 $('exList').innerHTML=EX.map(([k,l,pp])=>{let has=false;try{has=window.Android.exHas(k)}catch(e){}const def=S.cfg.exa[k]||accs.find(a=>((a.inst||'')+' '+a.n).toLowerCase().includes(k))?.id||'';
  return`<div class="card" style="padding:10px 12px;margin:8px 0;background:var(--bg3)"><b>${l}</b> <span class="mut" style="font-size:13px">${has?'gekoppeld':'niet gekoppeld'}${S.cfg.exd?.[k]?' · bijgewerkt '+esc(new Date(S.cfg.exd[k]).toLocaleString('nl-BE',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})):''}</span>
   ${has?'':`<div class="form" style="margin-top:6px"><label>API-sleutel<input type="password" autocomplete="off" id="exk-${k}"></label><label>${k==='revolutx'?'Privésleutel (Ed25519, PEM)':'Geheim'}<input type="password" autocomplete="off" id="exs-${k}"></label>${k==='revolutx'?'<p class="mut" style="font-size:12px;grid-column:1/-1;margin:0">Maak een sleutelpaar, zet de publieke sleutel in de Revolut X-webapp en kies daar alleen leesrechten. Plak hier de privésleutel. De app haalt saldi en je trades van het laatste jaar op (voor de kostprijs) en daarna elke dag de nieuwe.</p>':''}${pp?`<label>Wachtwoordzin<input type="password" autocomplete="off" id="exp-${k}"></label>`:''}</div>`}
   <div class="form" style="margin-top:6px"><label>Naar rekening<select data-exa="${k}"><option value="">+ nieuwe crypto-exchange “${l}”</option>${accs.map(a=>`<option value="${esc(a.id)}"${a.id===def?' selected':''}>${esc(a.n)}</option>`).join('')}</select></label></div>
   <div class="btns">${has?`<button class="btn ghost" data-exf="${k}">Ophalen</button><button class="btn warn" data-exd="${k}">Ontkoppelen</button>`:`<button class="btn ghost" data-exs="${k}">Koppelen</button>`}</div></div>`}).join('')}
document.addEventListener('click',e=>{const s=e.target.dataset.exs,fx=e.target.dataset.exf,d=e.target.dataset.exd;
 if(s){const key=$('exk-'+s).value.trim(),sec=$('exs-'+s).value.trim(),pp=$('exp-'+s)?.value.trim()||'';if(!key||!sec||(s==='kucoin'&&!pp)){toast('Vul alle velden in');return}try{window.Android.exSave(s,JSON.stringify({key,secret:sec,pass:pp}))}catch(_){}rEx();exFetch(s)}
 if(fx)exFetch(fx);if(d){twice(e.target,'Ontkoppelen',()=>{try{window.Android.exDel(d)}catch(_){}rEx();toast('Ontkoppeld')})}});
document.addEventListener('change',e=>{const k=e.target.dataset.exa;if(k!=null){S.cfg.exa=S.cfg.exa||{};S.cfg.exa[k]=e.target.value;mark('cfg')}});
function exFetch(k){$('exMsg').textContent=`${EX.find(x=>x[0]===k)?.[1]||k} ophalen…`;try{window.Android.exFetch(k)}catch(e){}}
$('exAll').onclick=()=>EX.forEach(([k])=>{let has=false;try{has=window.Android.exHas(k)}catch(e){}if(has)exFetch(k)});
async function exResult(r){const nm=EX.find(x=>x[0]===r.n)?.[1]||r.n;if(!r.ok){$('exMsg').textContent=`${nm}: ${r.err||'ophalen mislukt'}. Controleer de sleutel (alleen lezen) en of je IP-beperking hebt ingesteld.`;return}
 S.cfg.exa=S.cfg.exa||{};let a=S.acc.find(x=>x.id===S.cfg.exa[r.n]);/* bestaat er al precies één rekening voor deze beurs, dan die gebruiken (het keuzevak toont ze ook al als gekozen) */if(!a&&S.cfg.exa[r.n]!==''){const w=nm.toLowerCase().replace(/\s/g,''),C=S.acc.filter(x=>x.t==='Crypto'&&!x.closed&&((x.inst||'')+' '+x.n).toLowerCase().replace(/\s/g,'').includes(w));if(C.length===1){a=C[0];S.cfg.exa[r.n]=a.id}}if(!a){a={id:uid(),n:nm,inst:nm,t:'Crypto',s:0,h:[]};S.acc.push(a);S.cfg.exa[r.n]=a.id}
 const old={};(a.h||[]).forEach(x=>old[up(x.c)]=x);const B=r.bal||{};a.h=Object.entries(B).filter(([,q])=>+q>0).map(([c,q])=>({id:old[up(c)]?.id||uid(),c:up(c),q:Math.round(+q*1e8)/1e8,k:old[up(c)]?.k??''}));
 {const T=Array.isArray(B._tr)?B._tr:[];if(T.length){S.cfg.rxSeen=S.cfg.rxSeen||[];const first=!S.cfg.rxSeen.length,seen=new Set(S.cfg.rxSeen);let nt=0;T.sort((x,y)=>x.t-y.t).forEach(t=>{if(!t.id||seen.has(t.id))return;seen.add(t.id);S.cfg.rxSeen.push(t.id);const x=a.h.find(y=>y.c===up(t.c));if(!x)return;if(first&&+old[x.c]?.k>0)return;const q=+t.q||0,p=+t.p||0;if(t.s==='sell'){const tot=+x.q+q;if(+x.k&&tot>0)x.k=Math.round(+x.k*(1-q/tot)*100)/100}else{x.k=Math.round(((+x.k||0)+q*p)*100)/100}nt++});if(S.cfg.rxSeen.length>20000)S.cfg.rxSeen=S.cfg.rxSeen.slice(-15000);if(nt)toast(`Revolut X: ${nt} trades verwerkt in de kostprijs`)}}
 S.cfg.exd=S.cfg.exd||{};S.cfg.exd[r.n]=Date.now();mark('acc','cfg');const cs=a.h.map(x=>x.c).filter(c=>c!=='EUR');let pm='';if(cs.length)pm=await geckoPx(cs);rEx();uBel();$('exMsg').textContent=`${nm}: ${a.h.length} munten bijgewerkt (${f(accVal(a))}). ${pm||''}`}
if(AND){{const prev=window.__upd;window.__upd=(type,msg)=>{
 if(type==='folder'){if(+msg>0&&!fdBusy)folderFiles();else if(view==='instellingen')rAuto();if(+msg<0)toast('De gevolgde map kon niet gelezen worden; kies ze opnieuw');return}
 if(type==='folderset'){rAuto();if(msg){toast('Map gekozen: '+msg);try{window.Android.scanFolder()}catch(e){}}return}
 if(type==='ex'){try{exResult(JSON.parse(msg))}catch(e){}return}
 prev&&prev(type,msg)}}
 rAuto();rEx();
 setTimeout(()=>{pullNotifs();try{if(window.Android.folderName())window.Android.scanFolder()}catch(e){}
  EX.forEach(([k])=>{let has=false;try{has=window.Android.exHas(k)}catch(e){}if(has&&Date.now()-(S.cfg.exd?.[k]||0)>6*3600e3)exFetch(k)})},3000);
 document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'){pullNotifs();rAuto();try{if(window.Android.folderName())window.Android.scanFolder()}catch(e){}}})}

