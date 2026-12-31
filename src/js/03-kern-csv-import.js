/* ---------- CSV-import ---------- */
let csv=null;
function parseCSV(t){t=t.replace(/^﻿/,'');const first=t.split(/\r?\n/).find(l=>l.trim())||'';const sep=[';',',','\t'].map(s=>[s,first.split(s).length]).sort((a,b)=>b[1]-a[1])[0][0];
 const rows=[];let row=[],cell='',q=false;for(let i=0;i<t.length;i++){const ch=t[i];
  if(q){if(ch==='"'){if(t[i+1]==='"'){cell+='"';i++}else q=false}else cell+=ch}
  else if(ch==='"')q=true;else if(ch===sep){row.push(cell);cell=''}else if(ch==='\n'||ch==='\r'){if(ch==='\r'&&t[i+1]==='\n')i++;row.push(cell);if(row.some(c=>c.trim()))rows.push(row);row=[];cell=''}else cell+=ch}
 row.push(cell);if(row.some(c=>c.trim()))rows.push(row);return rows}
const MONN={jan:1,feb:2,mrt:3,maa:3,mar:3,apr:4,avr:4,mei:5,may:5,mai:5,jun:6,juin:6,jul:7,juil:7,aug:8,aou:8,'aoû':8,sep:9,okt:10,oct:10,nov:11,dec:12,'déc':12};
function pDate(s){s=String(s??'').trim();let m;
 if(m=s.match(/^(\d{1,2})\.?\s+([a-zéû]{3,})\.?\s+(\d{4})/i)){const w=m[2].toLowerCase(),mo=MONN[w.slice(0,4)]||MONN[w.slice(0,3)];if(mo)return`${m[3]}-${p2(mo)}-${p2(m[1])}`}
 if(m=s.match(/^(20\d{2})(\d{2})(\d{2})$/))return`${m[1]}-${m[2]}-${m[3]}`;
 if(/^\d{5}(\.\d+)?$/.test(s)&&+s>30000&&+s<60000)return new Date(Date.UTC(1899,11,30)+Math.floor(+s)*864e5).toISOString().slice(0,10);
 if(m=s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/))return`${m[1]}-${p2(m[2])}-${p2(m[3])}`;
 if(m=s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})/)){const y=m[3].length===2?'20'+m[3]:m[3];return`${y}-${p2(m[2])}-${p2(m[1])}`}return''}
function guess(h,re){return h.findIndex(x=>re.test(String(x).toLowerCase()))}
const MCOLS=['mD','mA','mN','mN2','mOut','mSg','mAc','mCp'];
function colMap(H,rows){const h=H.map(x=>String(x).toLowerCase().trim());const gp=(...res)=>{for(const re of res){const i=h.findIndex(x=>re.test(x));if(i>=0)return i}return-1};
 const m={d:gp(/boekingsdatum/,/uitvoeringsdatum/,/^datum$/,/^date$/,/datum|date|started|completed/),a:gp(/^bedrag$/,/^bedrag/,/^amount$/,/amount|bedrag/),
  n:gp(/naam (van de )?tegenpartij/,/counterparty name|naam tegenpartij/,/^omschrijving$/,/description|omschrijving/,/^tegenpartij$|counterparty|naam|name/),
  n2:gp(/vrije mededeling/,/mededeling|communicatie/,/details|memo|reference/),out:-1,
  sg:gp(/^af ?\/? ?bij$|debet ?\/ ?credit|^d\/c$|^teken$|^dc$/),ac:gp(/^rekeningnummer$/,/^rekening$|^eigen rekening$|^account( number)?$|^iban$/),cp:gp(/rekening tegenpartij|tegenrekening|counterparty (iban|account)|iban tegenpartij/,/^tegenpartij$/)};
 if(m.a<0){m.a=gp(/^credit$|^bij$|^inkomsten$|money in|paid in/);m.out=gp(/^debet$|^debit$|^af$|^uitgaven$|money out|paid out/)}
 const R=rows.slice(0,40).filter(r=>r&&r.some(c=>String(c??'').trim())),cnt=(i,fn)=>R.filter(r=>fn(String(r[i]??'').trim())).length,idx=H.map((_,i)=>i),half=Math.max(1,R.length/2);
 const best=(fn,ex)=>{let b=-1,bs=0;idx.forEach(i=>{if(ex.includes(i))return;const s=fn(i);if(s>bs){bs=s;b=i}});return b};
 if(m.d<0){const i=best(i=>cnt(i,v=>!!pDate(v)),[]);if(i>=0&&cnt(i,v=>!!pDate(v))>=half)m.d=i}
 if(m.a<0){const ok=v=>/^[-+(−]?[\d.,\s€]+\)?-?$/.test(v)&&/[.,]\d{1,2}\)?-?$/.test(v)&&!pDate(v);const i=best(i=>cnt(i,ok),[m.d]);if(i>=0&&cnt(i,ok)>=half)m.a=i}
 if(m.n<0){const i=best(i=>R.reduce((s,r)=>{const v=String(r[i]??'');return s+(/[a-z]{3}/i.test(v)&&!ibansIn(v).length?v.length:0)},0),[m.d,m.a]);m.n=i}
 if(m.n2===m.n)m.n2=-1;if(m.cp===m.n)m.cp=-1;if(m.ac===m.cp||m.ac===m.n)m.ac=-1;m.H=H;return m}
function rowTx(r,m){const g=i=>i==null||i<0?'':String(r[i]??'').trim();let n=[g(m.n),g(m.n2)].filter(Boolean).filter((x,i,A)=>A.indexOf(x)===i).join(' · ').replace(/\s+/g,' ').slice(0,140);
 let a=num(g(m.a));const tpl=P_TPL.test(n);if(tpl)n=fixN(n,a);const o=m.out>=0?num(g(m.out)):'';if(o!==''&&o!==0&&(a===''||a===0))a=-Math.abs(o);
 if(a!==''&&m.sg>=0){const s=g(m.sg);if(/^(af|d|db|dt|debet|debit|-|uit|out)$/i.test(s))a=-Math.abs(a);else if(/^(bij|c|cr|credit|\+|in)$/i.test(s))a=Math.abs(a)}
 const d=pDate(g(m.d)),hc=m.h!=null&&m.h>=0?g(m.h):'',pool=S.acc.filter(x=>!HOLD_T.includes(x.t));
 let ac=m.ai!=null&&m.ai>=0?g(m.ai):'';if(!ac&&m.ac>=0){const v=g(m.ac);const f=findAcc(v,pool);if(f)ac=f.id;else if(ibanOk(v))ac=newAccVal(v)}
 let c=hc||(tpl?'tr':categorize(n,a===''?null:a));
 const cps=[g(m.cp),...ibansIn(n)].filter(Boolean),self=ac&&!ac.startsWith('+')?ac:'';let ta='',cp='';
 for(const x of cps){const f=findAcc(x,pool);if(f&&f.id!==self){if(own(f)||!hc){ta=f.id}break}if(!f&&!cp&&ibanOk(x))cp=ibanFmt(x)}
 if(!hc&&ta&&own(S.acc.find(z=>z.id===ta)))c='tr';else if(!hc&&!tpl&&c!=='tr'){const p=payOf(n,cps);if(p&&p.c&&(p.c!=='inc'||a>0))c=p.c}
 if(!c&&a>0)c='inc';
 let xj=null;if(m.xc!=null&&m.xc>=0&&g(m.xc)){try{xj=JSON.parse(g(m.xc))}catch(e){}}
 const rawc={};if(m.H)m.H.forEach((hd,i)=>{if([m.d,m.a,m.h,m.ai,m.xc].includes(i))return;const v=g(i);if(v&&String(hd||'').trim())rawc[String(hd).trim()]=v});
 const xd=mergeX(xj,detailsOf(m.H?Object.values(rawc).join(' '):''),cp?{'IBAN tegenpartij':cp}:{},rawc);
 return{d,a,n,c,ac,ta:c==='tr'?ta:'',cp,xd}}
const learnNr={};
function autoAcc(text){const ib=ibansIn(text);if(!ib.length)return null;/* het rekeningnummer van het uittreksel zelf: het eerste, of het vaakst herhaalde; niet zomaar een eigen rekening die als tegenpartij voorkomt */const cmp=String(text||'').replace(/\s+/g,'').toUpperCase();const cnt=i=>{const k=String(i).replace(/\s+/g,'').toUpperCase();let n=0,p=0;while((p=cmp.indexOf(k,p))>=0){n++;p+=k.length}return n};const top=ib.slice().sort((a,b)=>cnt(b)-cnt(a))[0];const hit=findAcc(ib[0])||(cnt(top)>=3&&cnt(top)>cnt(ib[0])?findAcc(top):null);if(!hit&&impMeta)impMeta.ib=ib[0];if(hit){$('mAcc').value=hit.id;return hit}if($('mAcc').dataset.touched)return hit;const bk=bankOf(ib[0]),cand=S.acc.filter(a=>own(a)&&!a.nr&&a.t==='Zichtrekening'&&bk&&String(a.inst||a.n||'').toLowerCase().includes(bk.toLowerCase().split(' ')[0]));
 if(cand.length===1){$('mAcc').value=cand[0].id;$('impMsg').dataset.nrh=`Rekeningnummer ${ibanFmt(ib[0])} wordt bij “${cand[0].n||TLBL(cand[0].t)}” bewaard.`;return cand[0]}
 const v=newAccVal(ib[0]);$('mAcc').insertAdjacentHTML('beforeend',`<option value="${esc(v)}">+ nieuwe zichtrekening ${esc(ibanFmt(ib[0]))}${bk?' ('+esc(bk)+')':''}</option>`);$('mAcc').value=v;return null}


const P_TPL=/\{(?:to|from|name|amount)\}/i;
const fixN=(n,a)=>P_TPL.test(String(n||''))?(+a>0?'Ontvangen van eigen Revolut-rekening':'Verstuurd naar eigen Revolut-rekening'):n;
const P_OWN=/\{(?:to|from)\}|^(?:to|from|naar|van|aan|uit)\s+eur(?:\s|$)|keyplan|revolut digital assets|opwaardering|top-?up|exchanged to|gewisseld naar|naar (eur )?spaar|to (eur )?savings|pocket|kluis|vault/i;
function revolut(rows,hi){const H=rows[hi].map(x=>String(x).trim().toLowerCase());const f=re=>H.findIndex(x=>re.test(x));
 const iE=f(/^(completed date|voltooiingsdatum|einddatum|datum voltooid)/),iB=f(/^(balance|saldo)$/),iD=f(/^(started date|startdatum|begindatum|datum gestart)/),iA=f(/^(amount|bedrag)$/),iS=f(/^(state|staat|status)$/),iC=f(/^(currency|valuta|munt)$/),iN=f(/^(description|beschrijving|omschrijving)$/),iF=f(/^(fee|kosten|vergoeding)$/),iT=f(/^(type|soort)$/),iP=f(/^product$/);
 if(iD<0||iA<0||iS<0||iC<0||iN<0)return null;let skipC=0,skipS=0;const out=[];
 rows.slice(hi+1).forEach(r=>{const st=String(r[iS]||'').toUpperCase();if(!st)return;if(/REVERT|DECLIN|FAIL|PENDING|TERUG|GEWEIGERD|MISLUKT|BEHANDELING|IN AFWACHTING/.test(st)){skipS++;return}
  const cur=String(r[iC]||'EUR').toUpperCase();if(cur!=='EUR'){skipC++;return}
  const a=Math.round(((+num(String(r[iA]))||0)-(iF>=0?(+num(String(r[iF]))||0):0))*100)/100;if(!a)return;
  const ty=iT>=0?String(r[iT]||'').toUpperCase():'',pr=iP>=0?String(r[iP]||'').toLowerCase():'';
  const own=/TOPUP|TOP-UP|EXCHANGE|OPWAARDERING|WISSEL/.test(ty)||(pr&&!/^(current|huidig|betaalrekening)/.test(pr));
  const G=i=>i>=0?String(r[i]??'').trim():'';out.push([String(r[iD]||'').slice(0,10),String(a),G(iN),own||P_OWN.test(G(iN))?'tr':'',G(iT),G(iP),G(iD),G(iE),iF>=0&&+num(G(iF))?G(iF)+' €':'',G(iB)?G(iB)+' €':''])});
 return{rows:[['Datum','Bedrag','Omschrijving','Categorie','Soort (Revolut)','Product','Gestart','Voltooid','Kosten','Saldo na verrichting'],...out],skipC,skipS}}
async function xlsxRows(file){const X=await loadXlsx();const wb=X.read(await file.arrayBuffer(),{type:'array',cellDates:true});const sh=wb.Sheets[wb.SheetNames[0]];
 return X.utils.sheet_to_json(sh,{header:1,raw:true,defval:''}).map(r=>r.map(v=>v instanceof Date?ymd(v):typeof v==='number'?String(v):String(v??'')))}
function accOpts(sel,{news=[],none='— niet koppelen —'}={}){const L=S.acc.filter(a=>CASH_T.includes(a.t)&&a.t!=='Pensioensparen'&&a.t!=='Ander bezit');const G={};L.forEach(a=>{const k=a.inst||'Zonder instelling';(G[k]=G[k]||[]).push(a)});
 return(none!=null?`<option value="">${esc(none)}</option>`:'')+Object.entries(G).map(([g,A])=>`<optgroup label="${esc(g)}">${A.map(a=>`<option value="${esc(a.id)}"${a.id===sel?' selected':''}>${esc(accLbl(a))} · ${esc(TLBL(a.t).toLowerCase())}${own(a)?'':' (apart)'}</option>`).join('')}</optgroup>`).join('')+news.map(([v,l])=>`<option value="${esc(v)}"${v===sel?' selected':''}>${esc(l)}</option>`).join('')}
function guessAcc(text){const t=String(text||'').toLowerCase(),L=S.acc.filter(a=>own(a)&&a.t==='Zichtrekening');const m=re=>L.find(a=>re.test(((a.inst||'')+' '+(a.n||'')).toLowerCase()));
 return(/revolut/.test(t)&&m(/revolut/))||(/(bnp|fortis|easy ?banking|bpost)/.test(t)&&m(/bnp|fortis/))||(/keytrade/.test(t)&&m(/keytrade/))||(/belfius/.test(t)&&m(/belfius/))||(/kbc/.test(t)&&m(/kbc/))||null}
function fillMAcc(){const v=$('mAcc').value||S.cfg.lacc||'';$('mAcc').innerHTML=accOpts(v)}
function afterRows(rows){{const cv=x3ToDelta(rows,impMeta?.name||'');window.x3BrLbl=cv?cv.lbl:'';if(cv?x2BrokerRoute(cv.rows,cv.name):x2BrokerRoute(rows,impMeta?.name||''))return}fillMAcc();{const g=guessAcc((pi?.name||'')+' '+rows.slice(0,3).flat().join(' '));if(g&&!$('mAcc').dataset.touched)$('mAcc').value=g.id}
 if(rows.length<2){$('impMsg').textContent='Dit bestand bevat geen leesbare regels.';return}
 let hi=rows.findIndex(r=>r.some(c=>/datum|date|bedrag|amount/i.test(String(c))));if(hi<0)hi=0;
 let note='';const rv=revolut(rows,hi);
 if(rv){rows=rv.rows;hi=0;note=`Revolut-export herkend${rv.skipS?` · ${rv.skipS} geannuleerd of in behandeling overgeslagen`:''}${rv.skipC?` · ${rv.skipC} in een andere munt dan EUR overgeslagen`:''}. Opwaarderingen, wissels en spaarpotjes worden overboekingen. `}
 csv={h:rows[hi].map((x,i)=>String(x).trim()||'Kolom '+(i+1)),rows:rows.slice(hi+1),hint:rv?3:null};
 const o=['<option value="-1">—</option>',...csv.h.map((x,i)=>`<option value="${i}">${esc(x)}</option>`)].join('');
 MCOLS.forEach(id=>$(id).innerHTML=o);const cm=colMap(csv.h,csv.rows);[['mD','d'],['mA','a'],['mN','n'],['mN2','n2'],['mOut','out'],['mSg','sg'],['mAc','ac'],['mCp','cp']].forEach(([id,k])=>$(id).value=cm[k]);
 $('mMore').hidden=!!rv;$('mMore').open=[cm.out,cm.sg,cm.ac,cm.cp].some(i=>i>=0);
 {const hit=autoAcc(rows.slice(0,60).flat().join(' '));if(cm.ac>=0)$('mAcc').closest('.form').querySelector('.hint').textContent='voor regels waarvan de rekening niet herkend wordt'}
 $('impMap').hidden=false;$('impMsg').textContent=`${note}${csv.rows.length} regels gevonden. Controleer de kolommen.`;preview()
}


/* ---------- meerdere bestanden tegelijk ---------- */
function rowsToTx(rows){let hi=rows.findIndex(r=>r.some(c=>/datum|date|bedrag|amount/i.test(String(c))));if(hi<0)hi=0;const rv=revolut(rows,hi);
 if(rv)return{tx:rv.rows.slice(1).map(r=>({d:pDate(r[0])||r[0],a:+num(r[1]),n:r[2],h:r[3]})).filter(t=>t.d&&t.a),note:'Revolut'};
 const H=rows[hi].map(x=>String(x).trim()),body=rows.slice(hi+1),m=colMap(H,body);
 if(m.d<0||m.a<0)return{tx:[],note:'kolommen niet herkend'};
 const ib=ibansIn(rows.slice(0,hi+1).flat().join(' '))[0]||(m.ac>=0?ibansIn(String(body[0]?.[m.ac]||''))[0]:'');
 return{tx:body.map(r=>{const x=rowTx(r,m);return{d:x.d,a:+x.a,n:x.n,h:x.c==='tr'?'tr':'',ac2:x.ac,xd:x.xd}}).filter(t=>t.d&&t.a),ib}}
async function fileToTx(file){const nm=file.name||'';
 if(/\.pdf$/i.test(nm)||file.type==='application/pdf'){const L=await pdfLines(await file.arrayBuffer());if(isPayslip(L))return{tx:[],payslip:L,note:'loonbrief'};{const k=docKind(L);if(k&&k!=='lb')return{tx:[],doc:L,kind:k,note:k};}const nrs=stmtNrs(L);if(isRevolutPdf(L)){const accs=parseRevolutPdf(L);const main=accs.find(a=>/persoonlijke rekening|personal|hoofd|main/i.test(a.name)&&a.cur==='EUR')||accs[0];return{tx:main?main.tx:[],note:main?'Revolut, '+main.name:'Revolut'}}const r=parsePdf(L);const meta=stmtMeta(L),ck=metaCheck(meta,r.tx);return{tx:r.tx,note:[r.amb?`${r.amb} zonder +/−`:'',ck?(ck.ok?'✓ sluit aan':'⚠ verschil '+f2(ck.diff)):''].filter(Boolean).join(', '),ib:ibansIn(L.slice(0,40).join(' '))[0]||'',nrs,meta}}
 if(/\.xlsx?$/i.test(nm)||/spreadsheet|ms-excel/.test(file.type))return rowsToTx(await xlsxRows(file));
 let t=(await file.text()).replace(/^\uFEFF/,'');const tt=t.trim();
 if(tt.startsWith('[')||tt.startsWith('{')){const j=JSON.parse(tt);const arr=Array.isArray(j)?j:(j.transactions||j.transacties||j.tx||j.items||j.data||[]);const keys=[...new Set(arr.flatMap(o=>Object.keys(o||{})))];return rowsToTx([keys,...arr.map(o=>keys.map(k=>o?.[k]==null?'':String(o[k])))])}
 return rowsToTx(parseCSV(t))}
function importPayslips(list,only=true){let nw=0,dup=0,lk=0,bad=0;const okL=[];list.forEach(f=>{const o=parsePayslip(f.lines);if(!o.totalen.bruto&&!o.totalen.netto){bad++;return}okL.push(o)});
 if(okL.length){const r=lbSave(okL);nw=r.nw;dup=r.dup;lk=r.lk}
 const msg=(nw?`${nw} loonbrie${nw===1?'f':'ven'} ingelezen${lk?`, ${lk} betaling${lk===1?'':'en'} op je rekening gekoppeld`:''}`:'')+(dup?`${nw?', ':''}${dup===1&&okL.length===1?(()=>{const n=lbNorm(okL[0]);const w=n.soort==='eindejaarspremie'?'de eindejaarspremie':n.soort==='vakantiegeld'?'het vakantiegeld':'de loonbrief';return`${w} van ${mLbl(n.per)||'deze periode'} stond er al (${f2(n.fnet)})`})():dup+' stond'+(dup===1?'':'en')+' er al'}`:'')+(bad?`${nw||dup?'. ':''}${bad} loonbrie${bad===1?'f':'ven'} kon de app niet lezen (met een Claude-sleutel bij Instellingen gebeurt dat automatisch)`:'');
 const NL=okL.map(o=>lbNorm(o));const last=S.lb.find(x=>NL.some(n=>n.per===x.per&&n.soort===x.soort&&Math.abs((+x.fnet||0)-(+n.fnet||0))<0.011))||S.lb.filter(x=>NL.some(n=>n.per===x.per)).pop();if(last&&last.ok===false)toast('Let op: de totalen van deze loonbrief kloppen niet helemaal. Kijk ze na.');
 if(only){csv=null;impRows=[];$('csvFile').value='';$('impMsg').textContent='';impEnd();lbSel=last?last.id:'';location.hash='loon';setTimeout(()=>{if(bad&&!nw){$('lbAdd').open=true;$('lbMsg').textContent=msg}toast(msg||'Geen loonbrief gevonden');if(last){const s=$('lbY'),y=String(last.per).slice(0,4);if(s&&[...s.options].some(o=>o.value===y)&&s.value!==y){s.value=y;lbSel=last.id;rLoon()}setTimeout(()=>{const d=$('lbDet');if(d&&!d.hidden)d.scrollIntoView({block:'start'})},200)}},150)}else toast(msg)}
let mfRes=[];
async function onMulti(files){const psl=[],invL=[];$('rvAcc')?.remove();$('mfBox')?.remove();$('impMap').hidden=true;$('impAi').hidden=true;mfRes=[];
 for(let i=0;i<files.length;i++){const f=files[i];$('impMsg').innerHTML=`Bestand ${i+1} van ${files.length} lezen: ${esc(f.name)}…<br>${x2Bar(i,files.length)}`;
  try{const r=await fileToTx(f);if(r.cf)continue;if(r.payslip){psl.push({name:f.name,lines:r.payslip});continue}if(r.doc){invL.push({name:f.name,lines:r.doc,file:f,kind:r.kind});continue}const hit=r.ib&&findAcc(r.ib);const g=hit||guessAcc(f.name+' '+(r.note||'')+' '+r.tx.slice(0,5).map(t=>t.n).join(' '));if(r.ib&&g&&!g.nr&&!hit)learnNr[g.id]=r.ib;mfRes.push({name:f.name,meta:r.meta||null,nrs:r.nrs||[],tx:r.tx,note:r.note,ib:r.ib,ac:g?.id||(r.ib?newAccVal(r.ib):'')||$('mAcc').value||S.cfg.lacc||''})}catch(e){mfRes.push({name:f.name,tx:[],note:'niet gelezen',ac:''})}}
 if(psl.length)importPayslips(psl,!mfRes.length&&!invL.length);if(invL.length)await importDocs(invL);if(!mfRes.length)return;
 const box=document.createElement('div');box.id='mfBox';box.className='card';box.style.margin='12px 0';
 box.innerHTML='<b>Per bestand: naar welke rekening?</b>'+mfRes.map((r,i)=>`<div style="border-top:1px solid var(--line);padding:8px 0"><span style="font-size:14px">${esc(r.name)}</span> <span class="mut" style="font-size:13px">· ${r.tx.length} verrichtingen${r.note?' ('+esc(r.note)+')':''}</span><select data-mft="${i}" style="margin-top:4px" aria-label="Rekening voor ${esc(r.name)}">${accOpts(r.ac,{news:r.ib&&!findAcc(r.ib)?[[newAccVal(r.ib),`+ nieuwe zichtrekening ${ibanFmt(r.ib)}${bankOf(r.ib)?' ('+bankOf(r.ib)+')':''}`]]:[]})}</select>${r.tx.some(t=>t.ac2)?(()=>{const C={};r.tx.forEach(t=>{const k=t.ac2||'';C[k]=(C[k]||0)+1});const nm=id=>id?(S.acc.find(a=>a.id===id)?.n||'nieuwe rekening'):'de gekozen rekening hierboven';return`<small class="hint">Verdeeld volgens het afschrift:</small><ul style="margin:4px 0 0 18px;padding:0;font-size:14px">${Object.entries(C).sort((a,b)=>b[1]-a[1]).map(([k,n])=>`<li>${esc(nm(k))}: ${n} verrichting${n===1?'':'en'}</li>`).join('')}</ul>`})():''}</div>`).join('');
 $('impMap').before(box);box.addEventListener('change',e=>{const i=e.target.dataset.mft;if(i!=null){mfRes[i].ac=e.target.value;mfBuild()}});mfBuild()}
function mfBuild(){const all=[];mfRes.forEach(r=>{const cnt={};r.tx.forEach(t=>{const k=dKey(t);cnt[k]=(cnt[k]||0)+1});const seen={};all.forEach(t=>{const k=dKey(t);seen[k]=(seen[k]||0)+1});r.tx.forEach(t=>{const k=dKey(t);if((seen[k]||0)<cnt[k]){all.push({...t,ac:t.ac2||r.ac||'-'});seen[k]=(seen[k]||0)+1}})});
 all.sort((a,b)=>a.d<b.d?-1:1);pdfToCsv(all.map(t=>({...t,ac:t.ac==='-'?'':t.ac})).map(t=>t.ac?t:{...t,ac:''}),null);csv.acc=4;$('mAcc').closest('.form').hidden=true;$('impAi').hidden=true;
 $('impMsg').textContent=`${mfRes.length} bestanden, ${all.length} verschillende verrichtingen. Kies per bestand de rekening en controleer het voorbeeld.`}

/* ---------- pdf-afschriften ---------- */
const PDFJS='https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/';
const loadJs=src=>new Promise((res,rej)=>{const s=document.createElement('script');s.src=src;s.onload=res;s.onerror=rej;document.head.appendChild(s)});
async function pdfLib(){if(window.pdfjsLib)return window.pdfjsLib;await loadJs(PDFJS+'pdf.worker.min.js');await loadJs(PDFJS+'pdf.min.js');window.pdfjsLib.GlobalWorkerOptions.workerSrc=PDFJS+'pdf.worker.min.js';return window.pdfjsLib}
async function pdfLines(buf){const L=await pdfLib();const doc=await L.getDocument({data:buf,isEvalSupported:false}).promise;const out=[];/* per regel ook de kolommen met hun plaats op het blad */out.cols=[];
 for(let p=1;p<=doc.numPages;p++){if(doc.numPages>5&&p%5===1)$('impMsg').textContent=`PDF lezen… pagina ${p} van ${doc.numPages}`;const pg=await doc.getPage(p);const tc=await pg.getTextContent();const rows=[];
  tc.items.forEach(it=>{if(!it.str||!it.str.trim())return;const x=it.transform[4],y=it.transform[5];let r=rows.find(r=>Math.abs(r.y-y)<2.5);if(!r){r={y,it:[]};rows.push(r)}r.it.push({x,s:it.str,w:it.width||0})});
  rows.sort((a,b)=>b.y-a.y).forEach(r=>{r.it.sort((a,b)=>a.x-b.x);let line='',end=null;const co=[];r.it.forEach(i=>{const g=end==null||i.x-end>12;if(end!=null&&g)line+='   ';else if(end!=null&&i.x-end>1.5){line+=' ';co[co.length-1].s+=' '}line+=i.s;if(g)co.push({x:i.x,s:i.s});else co[co.length-1].s+=i.s;end=i.x+i.w});if(line.trim()){out.cols[out.length]=co;out.push(line.trim())}});
  out.push('<<pagina>>')}
 return out}
const P_AMT=/([+-]?\s?(?:€\s?)?[+-]?(?:\d{1,3}(?:[.,\u202f\u00a0 ]\d{3})+|\d+)[.,]\d{2})(\s?[+-])?(?:\s*(?:EUR|€))?\s*$/;
const P_DT=/(?:^|\s)(\d{1,2})[\/.-](\d{1,2})(?:[\/.-](\d{2,4}))?(?=\s|$)/;
const MON={jan:1,feb:2,mrt:3,maa:3,mar:3,apr:4,mei:5,may:5,jun:6,jul:7,aug:8,sep:9,okt:10,oct:10,nov:11,dec:12};
function findDate(l){let m=l.match(P_DT);if(m)return{i:m.index,p:[m[1],m[2],m[3]]};
 m=l.match(/(?:^|\s)(\d{1,2})\s+(jan|feb|mrt|maa|mar|apr|mei|may|jun|jul|aug|sep|okt|oct|nov|dec)[a-z]*\.?\s+(\d{4})/i);if(m)return{i:m.index,p:[m[1],MON[m[2].toLowerCase().slice(0,3)],m[3]]};
 m=l.match(/(?:^|\s)(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+(\d{1,2}),?\s+(\d{4})/i);if(m)return{i:m.index,p:[m[2],MON[m[1].toLowerCase().slice(0,3)],m[3]]};return null}
function amtVal(m){const raw=m[1].replace(/[\s€\u202f\u00a0]/g,''),sg=(m[2]||'').trim();const v=+num(raw.replace(/^[+-]+/,''));return{v,neg:raw.startsWith('-')||sg==='-',pos:raw.startsWith('+')||sg==='+'}}
const P_IN=/storting|overschrijving van|ontvangen|terugbetaling|loon|wedde|groeipakket|kinderbijslag|rente|intrest|creditering|in uw voordeel|top-?up|opwaardering|payment from|betaling van|geld toegevoegd|money added|refund/i;
function amtNorm(l){if(typeof l!=='string'||l==='<<pagina>>')return l;return l.replace(/(^|\s)([+-])\s?(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d{1,2}))?\s*(EUR|€)\s*$/i,(m,b,s,i,d,c)=>`${b}${s} ${i},${(d||'').padEnd(2,'0')} ${c.toUpperCase()}`).replace(/(:\s*)(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d))?\s*(EUR|€)\s*$/i,(m,b,i,d,c)=>`${b}${i},${(d||'').padEnd(2,'0')} ${c.toUpperCase()}`)}
function parsePdf(lines){lines=lines.map(amtNorm);const all=lines.join(' ');const ys={};(all.match(/\b20\d\d\b/g)||[]).forEach(y=>ys[y]=(ys[y]||0)+1);const yr=Object.entries(ys).sort((a,b)=>b[1]-a[1])[0]?.[0]||String(new Date().getFullYear());
 const skip=/saldo|balance|pagina|page \d|blz\.|uittreksel|statement|rekeningnummer|totaal|total|overzicht|^iban|^bic|vorige|nieuwe stand/i;const tx=[];let cur=null,amb=0,prevBal=null;
 for(const l of lines){if(l==='<<pagina>>'){cur=null;continue}
  const m1=l.match(P_AMT),dt=findDate(l);
  if(m1&&dt&&dt.i<m1.index&&!/saldo|totaal|balance|total/i.test(l)){
   let a=amtVal(m1),bal=null;const rest=l.slice(0,m1.index).replace(/\s+$/,'');const m2=rest.match(P_AMT);
   if(m2&&m2.index>dt.i){bal=a.v*(a.neg?-1:1);a=amtVal(m2);var cut=m2.index}else var cut=m1.index;
   if(!a.v)continue;let[dd,mm,y]=dt.p;y=y||yr;if(String(y).length===2)y='20'+y;const d=`${y}-${p2(mm)}-${p2(dd)}`;if(isNaN(pd(d)))continue;
   let n=l.slice(0,cut).replace(P_DT,' ').replace(/\b\d{1,2}[\/.-]\d{1,2}(?:[\/.-]\d{2,4})?\b/g,' ').replace(/\b\d{1,2}\s+[a-z]{3,4}\.?\s+\d{4}\b/i,' ').replace(/\b[a-z]{3}\s+\d{1,2},?\s+\d{4}\b/i,' ').replace(/^\s*\d{1,5}\s+/,'').replace(/\s+/g,' ').trim();
   let neg=a.neg,pos=a.pos;
   if(!neg&&!pos&&bal!=null&&prevBal!=null&&Math.abs(Math.abs(bal-prevBal)-a.v)<0.011){neg=bal<prevBal;pos=!neg}
   if(!neg&&!pos){amb++;neg=!P_IN.test(n)}
   if(bal!=null)prevBal=bal;
   cur={d,a:neg?-a.v:a.v,n,x:0,s:neg||pos,raw:l.replace(/\s+/g,' ').trim(),dr:(l.slice(0,cut)+' '+l.slice(m1.index+m1[0].length)).replace(/\s+/g,' ').trim(),bal};tx.push(cur);continue}
  const sb=l.match(/(?:saldo|balance)[^0-9€-]*([+-]?\s?€?\s?\d{1,3}(?:[.,\u202f\u00a0 ]\d{3})*[.,]\d{2})/i);if(sb){const v=+num(sb[1].replace(/[\s€\u202f\u00a0]/g,''));if(!isNaN(v))prevBal=/-/.test(sb[1])?-Math.abs(v):v}
  if(/nieuw(e)? (saldo|stand)|eindsaldo|slotsaldo|saldo op het einde|garantie(stelsel|fonds)|garantiedesdepots|de deposito.?s komen|depositogarantie|^p\.doc\d|^\.{10,}|\b(rpr|btw|bic|ondernemingsnummer)\b.*\d|www\.|@[a-z]/i.test(l)){cur=null;continue}
  if(cur&&/^\(\s*[+-]?\s?[\d.,]+\s*(eur|€)\s*\)$/i.test(l.trim()))continue;
  if(cur&&cur.x<8&&!skip.test(l)&&!findDate(l.slice(0,14))){if(cur.x<3)cur.n=(cur.n+' '+l.replace(/\s+/g,' ')).trim();cur.raw+=' '+l.replace(/\s+/g,' ').trim();cur.dr+=' '+l.replace(/\s+/g,' ').trim();cur.x++}}
 tx.forEach(t=>{t.xd=mergeX(detailsOf(t.dr||t.raw),t.bal!=null?{'Saldo na verrichting':f2(t.bal)}:{},{'Originele tekst':t.raw});delete t.raw;delete t.dr;delete t.bal;t.n=t.n.replace(/\b\d{1,2}[\/.-]\d{1,2}[\/.-]\d{2,4}\b/g,' ').replace(/(betaling|aankoop) met (debet|bancontact|maestro|krediet)?kaart( nummer)?[\s\dX*]*/i,'').replace(/\bom \d{1,2}[.:h]\d{2}( uur)?/i,'').replace(/\bkaart(nummer)? [\dX* ]{6,}/i,'').replace(/\s+/g,' ').trim().slice(0,140)||'Verrichting';if(!t.s&&P_IN.test(t.n)&&t.a<0)t.a=-t.a;delete t.s});
 return{tx,amb}}

/* ---------- ontbrekende uittreksels ---------- */
let impMeta={name:'',nrs:[]};
const AMT='(-?\\s?\\d{1,3}(?:[.\\s\\u202f]\\d{3})*,\\d{2}|-?\\s?\\d{1,3}(?:,\\d{3})*\\.\\d{2}|-?\\d+,\\d{2})\\s*(€|EUR)?\\s*(-|\\+|D|C|Db|Cr)?(?![\\d])';
function stmtMeta(L){const T=(Array.isArray(L)?L:[]).filter(l=>l!=='<<pagina>>').map(amtNorm);const m={};
 const grab=(labels,key)=>{const re=new RegExp('(?:'+labels+')[^\\d\\-]{0,40}?(?:(\\d{1,2}[\\/.\\-]\\d{1,2}[\\/.\\-]\\d{2,4})[^\\d\\-]{0,12})?'+AMT,'i');
  for(let i=0;i<T.length;i++){const l=T[i];if(!new RegExp('(?:'+labels+')','i').test(l))continue;let x=l.match(re);if(!x&&T[i+1])x=(l+' '+T[i+1]).match(re);if(x){let v=num(x[2].replace(/\s/g,''));if(v==='')continue;if(/^(-|D|Db)$/i.test(x[4]||''))v=-Math.abs(v);m[key]=v;if(x[1])m[key+'d']=pDate(x[1].replace(/[.\-]/g,'/'));return}}};
 grab('vorige? saldo|beginsaldo|begin ?saldo|openingssaldo|startsaldo|saldo begin|saldo bij aanvang|vorige stand|ancien solde|solde initial|solde pr[ée]c[ée]dent|opening balance|previous balance','b0');
 grab('nieuw saldo|eindsaldo|eind ?saldo|slotsaldo|saldo einde|saldo op het einde|nieuwe stand|nouveau solde|solde final|closing balance|new balance','b1');
 /* BNP noemt het eindsaldo 'Huidig saldo op <dag>'; het telt als controlepunt, je rekeningsaldo wordt er niet door gewijzigd */
 if(m.b1==null){grab('huidig saldo op','b1');if(m.b1!=null){if(m.b1d)m.hs=1;else delete m.b1}}
 grab('totaal debet|totaal uitgaven|total d[ée]bit|totaal af|total debit|money out','td');grab('totaal credit|totaal inkomsten|total cr[ée]dit|totaal bij|total credit|money in','tc');
 const all=T.slice(0,80).join(' ');let x;
 if(x=all.match(/(?:periode|period|p[ée]riode|van|du)\s*:?\s*(\d{1,2}[\/.\-]\d{1,2}[\/.\-]\d{2,4})\s*(?:tot|t\/m|tot en met|-|–|au|à|to)\s*(\d{1,2}[\/.\-]\d{1,2}[\/.\-]\d{2,4})/i)){m.from=pDate(x[1].replace(/[.\-]/g,'/'));m.to=pDate(x[2].replace(/[.\-]/g,'/'))}
 if(x=all.match(/(?:basisrente|rentevoet|taux de base|interest rate)\s*:?\s*([\d.,]+)\s*%/i))m.rb=x[1].replace('.',',');
 if(x=all.match(/(?:getrouwheidspremie|prime de fid[ée]lit[ée]|loyalty)\s*:?\s*([\d.,]+)\s*%/i))m.rg=x[1].replace('.',',');
 if(x=all.match(/\bBIC\s*:?\s*([A-Z]{6}[A-Z0-9]{2}(?:[A-Z0-9]{3})?)\b/))m.bic=x[1];
 if(x=all.match(/(?:kredietlimiet|limiet|overschrijdingslimiet|limite)\s*:?\s*(?:EUR|€)?\s*([\d.]+,\d{2})/i))m.lim=num(x[1]);
 return m}
function metaCheck(m,tx){if(m.b0==null||m.b1==null)return null;const s=Math.round(tx.reduce((a,t)=>a+(+t.a||0),0)*100)/100,diff=Math.round((m.b1-m.b0-s)*100)/100;return{s,diff,ok:Math.abs(diff)<0.01}}
function metaTxt(m,tx){if(!m||!Object.keys(m).length)return'';const P=[];if(m.from&&m.to)P.push(`${dLbl(m.from)} – ${dLbl(m.to)}`);if(m.b0!=null)P.push(`beginsaldo ${f2(m.b0)}`);if(m.b1!=null)P.push(`eindsaldo ${f2(m.b1)}`);
 const c=tx&&metaCheck(m,tx);let s=P.join(' · ');if(c)s+=c.ok?' · ✓ alle verrichtingen gevonden':` · ⚠ verschil ${f2(c.diff)}: er ontbreken verrichtingen of de app las er een verkeerd`;if(m.rb)s+=` · rente ${m.rb}%${m.rg?' + '+m.rg+'% getrouwheidspremie':''}`;return s}
function stmtNrs(L){const t=(Array.isArray(L)?L:[]).filter(l=>l!=='<<pagina>>').join('\n'),out=[];
 const re=/(?:rekening)?(?:uittreksel|afschrift|extrait|statement)\s*(?:nr\.?|nummer|n[°o]\.?|no\.?|#)?\s*:?\s*(?:(20\d{2})\s*[\/-]\s*(\d{1,4})|(\d{1,4})\s*(?:[\/-]\s*(20\d{2}))?)(?!\d)/gi;let m;
 while((m=re.exec(t))&&out.length<400){const nr=+(m[2]||m[3]),yr=m[1]||m[4]||'';if(nr>0&&nr<1000&&!out.some(o=>o.nr===nr&&o.yr===yr))out.push({nr,yr})}
 if(!out.length){const k=t.match(/jaar\s*:?\s*(20\d{2})\s*[-–,]?\s*nummer\s*:?\s*(\d{1,4})(?!\d)/i);if(k&&+k[2]>0&&+k[2]<1000)out.push({nr:+k[2],yr:k[1]})}return out}
const balOf=t=>{const v=t.x&&t.x['Saldo na verrichting'];if(!v)return null;const n=num(String(v).replace(/[^\d,.\-−]/g,''));return n===''?null:+n};
async function aiHeader(lines){if(!canAsk()||!lines||!lines.length)return null;const txt=lines.filter(l=>l!=='<<pagina>>').slice(0,80).join('\n').slice(0,7000);
 try{const r=await askJSON(`Dit is het begin van een bankafschrift. Geef alleen JSON: {"iban":"","rekeningnummer":"","bank":"","uittreksel":"","jaar":"","van":"YYYY-MM-DD","tot":"YYYY-MM-DD"}. iban en rekeningnummer zijn van de rekening waarvan dit het afschrift is (niet van tegenpartijen). Laat leeg wat er niet staat.\n\n${txt}`);
  const ib=ibanOk(r?.iban)?ibanN(r.iban):(beOld(r?.rekeningnummer||'')||'');return{ib,nr:+r?.uittreksel>0?{nr:+r.uittreksel,yr:String(r.jaar||String(r.tot||'').slice(0,4)||'')}:null}}catch(e){return null}}
async function aiHeaderIf(lines,force){if(impMeta?.ib||ibansIn(lines.slice(0,60).join(' ')).length)return;if(!autoAI()&&!force){$('impMsg').insertAdjacentHTML('beforeend',' <button type="button" class="lnk" id="impNr">Rekeningnummer laten zoeken door je AI-app</button>');$('impNr').onclick=()=>aiHeaderIf(lines,true);return}const was=$('impMsg').textContent;$('impMsg').textContent=was+` ${aiName()} zoekt het rekeningnummer…`;
 let r=null;try{r=await aiHeader(lines)}catch(e){}$('impMsg').textContent=was;if(!r)return;if(r.nr&&impMeta&&!impMeta.nrs.length)impMeta.nrs=[r.nr];if(r.ib){autoAcc('IBAN '+r.ib);$('impMsg').textContent=was+` Rekeningnummer ${ibanFmt(r.ib)} gevonden door ${aiName()}.`;if(csv)preview()}}
async function aiFillDetails(onp){const L=S.tx.filter(t=>t.src==='imp'&&!(t.x&&t.x['Tegenpartij']&&t.x['Soort verrichting'])&&!(t.x&&t.x['Aangevuld door'])&&String((t.x&&t.x['Originele tekst'])||t.n||'').length>=12).slice(-240);let done=0,ms=new Set();
 const BS=aiMode()==='paste'?120:40;for(let i=0;i<L.length;i+=BS){if(aiMode()==='paste'&&i>0)break;const B=L.slice(i,i+BS);onp&&onp(i,L.length,BS);let r;try{r=await askJSON(`Hieronder staan omschrijvingen van bankverrichtingen (België). Haal per regel de gegevens eruit. Geef alleen JSON: [{"i":0,"tegenpartij":"","iban":"","soort":"kaartbetaling | overschrijving | domiciliëring | geldopname | storting | terugbetaling | kosten | rente | andere","mededeling":""}]. Laat leeg wat er niet staat; verzin niets.\n\n`+B.map((t,j)=>`${j}: ${String((t.x&&t.x['Originele tekst'])||t.n).slice(0,300)}`).join('\n'))}catch(e){if(e&&(e.code==='not_granted'||e.code==='cancelled'))throw e;continue}
  (Array.isArray(r)?r:[]).forEach(o=>{const t=B[+o.i];if(!t)return;const ib=ibanOk(o.iban)?ibanFmt(o.iban):'';const so=String(o.soort||'').trim();const add={'Tegenpartij':String(o.tegenpartij||'').trim().slice(0,70),'IBAN tegenpartij':ib,'Soort verrichting':so&&so!=='andere'?so[0].toUpperCase()+so.slice(1):'','Mededeling':String(o.mededeling||'').trim().slice(0,200)};
   if(!Object.values(add).some(Boolean))return;t.x=mergeX(t.x||{},add,{'Aangevuld door':aiName()});if(ib&&!t.cp&&!findAcc(ib))t.cp=ib;done++;ms.add('tx-'+t.d.slice(0,7))})}
 if(ms.size)mark(...ms);return{done,tot:L.length}}
function ibanTodo(){const pool=S.acc.filter(a=>!HOLD_T.includes(a.t)),G={};
 S.tx.forEach(t=>{if(t.c==='tr')return;const ib=ibanN(t.cp||t.x?.['IBAN tegenpartij']||'');if(!ibanOk(ib)||findAcc(ib,pool))return;const p=S.pay.find(q=>q.nr&&ibanN(q.nr)===ib);if(p&&p.n)return;const g=G[ib]=G[ib]||{ib,n:0,in:0,out:0,names:{},tx:[]};g.n++;+t.a>0?g.in++:g.out++;const nm=t.x?.['Tegenpartij'];if(nm)g.names[nm]=(g.names[nm]||0)+1;g.tx.push(t)});
 return Object.values(G).sort((a,b)=>b.n-a.n).slice(0,60)}
async function aiLookupIbans(){const L=ibanTodo();if(!L.length)return{done:0,tot:0};
 const r=await askJSON(`Hieronder staan IBAN-nummers van tegenpartijen uit mijn eigen bankafschriften (België), met de naam zoals die op het afschrift stond als die er was. Zoek online van welk bedrijf, welke overheidsdienst of organisatie elk rekeningnummer is (bijvoorbeeld via facturen, websites of betaalinstructies) en wat ze doen. Zoek niet naar privépersonen: is het rekeningnummer van een particulier of vind je niets betrouwbaars, laat naam dan leeg. Verzin niets.
Geef een JSON-lijst: [{"iban":"BE…","naam":"","soort":"bedrijf | overheid | organisatie | onbekend","activiteit":"korte omschrijving, bv. energieleverancier","bron":"website waar je het vond"}]

`+L.map(g=>`${ibanFmt(g.ib)}${Object.keys(g.names).length?' · op afschrift: '+Object.keys(g.names).slice(0,2).join(' / '):''} · ${g.out?g.out+'× betaald':''}${g.in&&g.out?', ':''}${g.in?g.in+'× ontvangen':''}`).join('\n'),{webSearch:true,cache:false});
 let done=0;const ms=new Set();(Array.isArray(r)?r:[]).forEach(o=>{const ib=ibanN(o.iban||'');const g=L.find(x=>x.ib===ib);const nm=String(o.naam||'').trim().slice(0,70);if(!g||!nm||/onbekend|particulier|privé/i.test(nm))return;
  let p=S.pay.find(q=>q.nr&&ibanN(q.nr)===ib);if(!p){p={id:uid(),n:nm,nr:ibanFmt(ib),c:categorize(nm,g.out>=g.in?-1:1)||''};S.pay.push(p)}else if(!p.n)p.n=nm;
  g.tx.forEach(t=>{t.x=mergeX(t.x||{},{'Tegenpartij':nm,'IBAN tegenpartij':ibanFmt(ib)},{'Opgezocht':[o.activiteit,o.bron].filter(Boolean).join(' · ').slice(0,200)});if(!t.cp)t.cp=ibanFmt(ib);ms.add('tx-'+t.d.slice(0,7))});done++});
 if(done){mark('pay',...ms)}return{done,tot:L.length}}
$('bLook').onclick=async()=>{const b=$('bLook');b.disabled=true;const n=ibanTodo().length;if(!n){$('fillMsg').textContent='Er zijn geen rekeningnummers van tegenpartijen zonder naam.';b.disabled=false;return}
 $('fillMsg').textContent=aiMode()==='paste'?`Kopieer de opdracht met ${n} rekeningnummer${n===1?'':'s'} naar je AI-app (die zoekt online).`:`${aiName()} zoekt ${n} rekeningnummer${n===1?'':'s'} online op…`;
 try{const r=await aiLookupIbans();$('fillMsg').textContent=`${r.done} van ${r.tot} rekeningnummers herkend als bedrijf of organisatie en bij je begunstigden gezet.`}catch(e){$('fillMsg').textContent=e?.code==='cancelled'?'Opzoeken geannuleerd.':'Opzoeken lukte niet: '+(e?.message||'onbekende fout')}b.disabled=false};
$('bFill').onclick=async()=>{const b=$('bFill');b.disabled=true;const n=learnNrs();let msg=n?`${n} rekeningnummer${n===1?'':'s'} gevonden. `:'Geen nieuwe rekeningnummers gevonden in je gegevens. ';
 if(canAsk()){try{const r=await aiFillDetails((i,t,bs)=>{$('fillMsg').textContent=msg+(aiMode()==='paste'?`Kopieer de opdracht voor verrichting ${i+1}–${Math.min(i+bs,t)} van ${t} naar je AI-app.`:`${aiName()} bekijkt verrichting ${i+1}–${Math.min(i+bs,t)} van ${t}…`)});msg+=r.tot?`${r.done} van ${r.tot} verrichtingen aangevuld door ${aiName()}.${aiMode()==='paste'&&r.tot>120?' Tik nog eens op Nu aanvullen voor de volgende reeks.':''}`:'Alle geïmporteerde verrichtingen hebben al details.'}catch(e){msg+=e?.code==='cancelled'?'AI-aanvulling geannuleerd.':`${aiName()} kon niet gebruikt worden: ${e?.message||'onbekende fout'}.`}}
 $('fillMsg').textContent=msg;b.disabled=false;learnNrs();linkTr()};
function learnNrs(){const pool=S.acc.filter(a=>!HOLD_T.includes(a.t)),miss=pool.filter(a=>!a.nr&&a.t!=='Ander bezit');if(!miss.length)return 0;let n=0;const OWNK=/^(rekening|rekeningnummer|rekening ?nr\.?|eigen rekening|account|account number|iban|rekening opdrachtgever)$/i;
 miss.forEach(a=>{const C={};const add=(ib,w)=>{ib=ibanN(ib);if(ibanOk(ib))C[ib]=(C[ib]||0)+w};
  S.imp.filter(e=>e.ac===a.id&&e.ib).forEach(e=>add(e.ib,3));
  S.tx.forEach(t=>{if(t.ac===a.id&&t.x)for(const k in t.x)if(OWNK.test(k.trim()))ibansIn(t.x[k]).forEach(i=>add(i,1));
   if(t.c==='tr'&&t.pr&&t.ac!==a.id){const u=S.tx.find(x=>x.id===t.pr);if(u&&u.ac===a.id){const i=t.x?.['IBAN tegenpartij']||t.cp;if(i)add(i,2)}}});
  const E=Object.entries(C).sort((x,y)=>y[1]-x[1]);if(!E.length)return;if(E[1]&&E[1][1]===E[0][1])return;const ib=E[0][0];if(findAcc(ib,pool))return;a.nr=ibanFmt(ib);if(!a.inst&&bankOf(ib))a.inst=bankOf(ib);n++});
 if(n)mark('acc');return n}
function priceRises(){const from=ymd(new Date(Date.now()-460*864e5)),G={},N=S.cfg.prNo||{};
 S.tx.forEach(t=>{if(t.d<from||+t.a>=0||t.c==='tr'||t.c==='set'||(t.sp&&t.sp.length)||(t.it&&t.it.length))return;const ib=ibanN(t.cp||t.x?.['IBAN tegenpartij']||'');const k=ibanOk(ib)?'i:'+ib:'n:'+normN(titleOf(t));if(k.length<5)return;(G[k]=G[k]||[]).push(t)});
 const out=[];Object.entries(G).forEach(([k,L])=>{if(L.length<3)return;L.sort((a,b)=>a.d<b.d?-1:1);const iv=[];for(let i=1;i<L.length;i++)iv.push((pd(L[i].d)-pd(L[i-1].d))/864e5);const md=iv.slice().sort((a,b)=>a-b)[Math.floor(iv.length/2)];
  const per=md>=24&&md<=38?'maand':md>=80&&md<=100?'kwartaal':md>=340&&md<=390?'jaar':md>=6&&md<=8?'week':'';if(!per)return;
  const last=L[L.length-1],prev=L.slice(-4,-1).map(t=>Math.abs(+t.a));if(prev.length<2)return;const p0=prev[prev.length-1],spread=(Math.max(...prev)-Math.min(...prev))/p0;if(spread>0.03)return;
  const la=Math.abs(+last.a),diff=la-p0;if(diff<Math.max(0.5,p0*0.02))return;if((pd(today())-pd(last.d))/864e5>120)return;const key=k+'|'+last.id;if(N[key])return;
  const sub=S.sub.find(s=>s.n&&(titleOf(last).toLowerCase().includes(s.n.toLowerCase())||s.n.toLowerCase().includes(titleOf(last).toLowerCase().split(' ')[0])));
  out.push({key,name:titleOf(last),per,p0,la,diff,pct:diff/p0*100,d:last.d,yr:diff*({week:52,maand:12,kwartaal:4,jaar:1}[per]),sub})});return out.sort((a,b)=>b.yr-a.yr)}
function rImpRem(){const el=$('oImp'),td=today(),m=td.slice(0,7),pm=addM(m,-1);const acc=S.acc.filter(a=>!HOLD_T.includes(a.t)&&S.tx.some(t=>t.ac===a.id&&t.src==='imp'));
 const lastImp=[...S.imp.map(e=>e.to),...S.tx.filter(t=>t.src==='imp').map(t=>t.d)].sort().pop()||'';const day=+td.slice(8,10);const show=acc.length&&day<=10&&lastImp<pm+'-25'&&S.cfg.irNo!==m;
 el.hidden=!show;if(!show)return;el.innerHTML=`<h3>🗓️ Nieuwe maand</h3><p style="margin:4px 0">Lees je afschriften van ${esc(mLbl(pm))} in. Laatst ingelezen tot ${esc(lastImp?dLbl(lastImp):'nooit')}.</p><div class="btns" style="margin:6px 0"><a class="btn" href="#verrichtingen" data-openimp="1">Importeren</a><button class="btn ghost" id="irNo">Later</button></div>`;
 $('irNo').onclick=()=>{S.cfg.irNo=m;mark('cfg');el.hidden=true};el.querySelector('[data-openimp]').onclick=()=>setTimeout(()=>{const b=$('impBox');if(b){b.open=true;b.scrollIntoView({block:'start'})}},250)}
function rRises(el){const R=priceRises();el.hidden=!R.length;if(!R.length){el.innerHTML='';return}
 el.innerHTML=`<h3>📈 Duurder geworden</h3>`+R.slice(0,8).map((r,i)=>`<div class="gap"><p><b>${esc(r.name)}</b>: ${esc(f2(r.p0))} → ${esc(f2(r.la))} per ${r.per} (+${Math.round(r.pct)}%), dat is ${esc(f(r.yr))} per jaar meer. <span class="mut">Sinds ${esc(dLbl(r.d))}.</span></p><div class="btns" style="margin:4px 0">${r.sub&&Math.abs((+r.sub.a||0)-r.la)>0.005?`<button class="btn ghost" data-pru="${i}">Bedrag bij ${esc(r.sub.n)} aanpassen</button>`:''}<button class="lnk" data-prn="${i}">Gezien</button></div></div>`).join('');
 el.onclick=e=>{const b=e.target.closest('[data-pru],[data-prn]');if(!b)return;const r=R[+(b.dataset.pru??b.dataset.prn)];if(b.dataset.pru!=null){r.sub.a=r.la;mark('sub');toast(`${r.sub.n} staat nu op ${f2(r.la)}`)}S.cfg.prNo=S.cfg.prNo||{};S.cfg.prNo[r.key]=1;mark('cfg');rRises(el)}}
function stmtGaps(){const out=[],N=S.cfg.gapNo||{},td=today();const addDy=(d,n)=>ymd(new Date(pd(d).getTime()+n*864e5));
 S.acc.filter(a=>!HOLD_T.includes(a.t)).forEach(a=>{const T=S.tx.filter(t=>t.ac===a.id&&t.src==='imp');const L=S.imp.filter(e=>e.ac===a.id);if(!T.length&&!L.length)return;
  const push=(k,o)=>{if(!N[k])out.push({a,k,...o})};
  // 1. saldo sluit niet aan tussen twee dagen
  const days={};T.forEach(t=>{(days[t.d]=days[t.d]||[]).push(t)});let prev=null;
  Object.keys(days).sort().forEach(d=>{const D=days[d],B=D.map(balOf);if(B.some(b=>b==null)){prev=null;return}const sm=Math.round(D.reduce((s,t)=>s+(+t.a),0)*100)/100;
   const st=D.map((t,i)=>Math.round((B[i]-(+t.a))*100)/100).find(s=>B.some(b=>Math.abs(b-(s+sm))<0.005));if(st==null){prev=null;return}
   if(prev){const diff=Math.round((st-prev.b)*100)/100;if(Math.abs(diff)>=0.01)push(a.id+'|s|'+prev.d+'|'+d,{ty:'saldo',from:prev.d,to:d,diff})}prev={d,b:Math.round((st+sm)*100)/100}});
  // 2. uittrekselnummers
  const yOf=(o,e)=>{if(o.yr)return o.yr;const fy=(e.from||e.to||'').slice(0,4),ty=(e.to||'').slice(0,4);return fy&&ty&&fy!==ty&&o.nr>=26?fy:ty};const cov=[...L.map(e=>[e.from,e.to]),...(()=>{const ds=T.map(t=>t.d).sort();const r=[];let s=null,p=null;ds.forEach(d=>{if(!s){s=p=d;return}if((pd(d)-pd(p))/864e5<=10)p=d;else{r.push([s,p]);s=p=d}});if(s)r.push([s,p]);return r})()].filter(x=>x[0]&&x[1]).sort((x,y)=>x[0]<y[0]?-1:1);const covered=(a0,b0)=>{let c=a0;for(const[x,y]of cov){if(x>addDy(c,3))break;if(y>=c)c=addDy(y,1);if(c>b0)return true}return c>b0};
  const byY={};L.forEach(e=>(e.nrs||[]).forEach(o=>{const y=yOf(o,e);(byY[y]=byY[y]||new Set()).add(o.nr)}));
  const span={};L.forEach(e=>(e.nrs||[]).forEach(o=>{const y=yOf(o,e),k=y+'|'+o.nr;const c=span[k]||{from:e.from,to:e.to};if(e.from<c.from)c.from=e.from;if(e.to>c.to)c.to=e.to;span[k]=c}));
  const addD=(d,n)=>ymd(new Date(pd(d).getTime()+Math.round(n)*864e5));
  Object.entries(byY).forEach(([y,s])=>{const v=[...s].sort((p,q)=>p-q),miss=[];for(let i=v[0];i<v[v.length-1]&&miss.length<24;i++)if(!s.has(i))miss.push(i);if(!miss.length)return;
   const est=miss.map(m=>{const lo=v.filter(x=>x<m).pop(),hi=v.find(x=>x>m),A=span[y+'|'+lo],B=span[y+'|'+hi];if(!A||!B)return{nr:m};const gap=(pd(B.from)-pd(A.to))/864e5-1,per=gap/(hi-lo-1);if(per<1)return{nr:m,from:addD(A.to,1),to:addD(B.from,-1)};return{nr:m,from:addD(A.to,1+(m-lo-1)*per),to:addD(A.to,(m-lo)*per)}});
   const still=est.filter(x=>!(x.from&&x.to&&covered(x.from,x.to)));if(!still.length)return;miss.length=0;still.forEach(x=>miss.push(x.nr));est.length=0;est.push(...still);
   push(a.id+'|n|'+y+'|'+miss.join(','),{ty:'nr',yr:y,miss,est})});
  // 2b. beginsaldo sluit niet aan op eindsaldo vorig uittreksel
  {const E=L.filter(e=>e.b0!=null&&e.b1!=null).sort((x,y)=>x.from<y.from?-1:1);for(let i=1;i<E.length;i++){const p=E[i-1],c=E[i];const diff=Math.round((c.b0-p.b1)*100)/100;if(Math.abs(diff)>=0.01&&c.from>p.to)push(a.id+'|b|'+p.id+'|'+c.id,{ty:'stand',from:p.to,to:c.from,diff,pb:p.b1,cb:c.b0})}}
  // 3. maanden zonder verrichtingen
  if(T.length){const ms=new Set(T.map(t=>t.d.slice(0,7)));const sorted=[...ms].sort();const span=(()=>{let n=0,m=sorted[0];while(m<=sorted[sorted.length-1]&&n<240){n++;m=addM(m,1)}return n})();
   if(T.length/Math.max(1,ms.size)>=3){let m=sorted[0];const miss=[];while(m<sorted[sorted.length-1]){if(!ms.has(m)&&!L.some(e=>e.from.slice(0,7)<=m&&e.to.slice(0,7)>=m))miss.push(m);m=addM(m,1)}if(miss.length)push(a.id+'|m|'+miss.join(','),{ty:'maand',miss})}
   // 4. nog niet bijgewerkt
   const last=[...T.map(t=>t.d),...L.map(e=>e.to)].sort().pop();const age=(pd(td)-pd(last))/864e5;const dens=T.filter(t=>t.d>=addDy(last,-180)).length/6;if(span>=2&&age>40&&dens>=2)push(a.id+'|o|'+last.slice(0,7),{ty:'oud',last})}});
 return out}
/* opeenvolgende maanden als één periode */
const gapRng=L=>{const o=[];[...L].sort().forEach(m=>{const l=o[o.length-1];if(l&&addM(l[1],1)===m)l[1]=m;else o.push([m,m])});return o};
function gapTxt(g){const n=esc(accLbl(g.a));const ML=m=>esc(mLbl(m));const D=d=>esc(pd(d).toLocaleDateString('nl-BE',{day:'numeric',month:'short',year:'numeric'}));const Z=(a,b)=>`<br><small class="hint">🔎 Zoek in je bankapp: ${D(a)} – ${D(b)}</small>`;
 const lastDay=m=>ymd(new Date(+m.slice(0,4),+m.slice(5,7),0));
 if(g.ty==='saldo'){const a=ymd(new Date(pd(g.from).getTime()+864e5)),b=ymd(new Date(pd(g.to).getTime()-864e5));return`<b>${n}</b>: tussen ${esc(dLbl(g.from))} en ${esc(dLbl(g.to))} ontbreken ${g.diff<0?'uitgaven':'inkomsten'} voor ${esc(f2(Math.abs(g.diff)))} (netto). Het saldo sluit daar niet aan.`+(a<=b?Z(a,b):Z(g.from,g.to))}
 if(g.ty==='stand'){const a=ymd(new Date(pd(g.from).getTime()+864e5)),b=ymd(new Date(pd(g.to).getTime()-864e5));return`<b>${n}</b>: het vorige uittreksel eindigde op ${esc(f2(g.pb))}, het volgende begint op ${esc(f2(g.cb))}. Daartussen ontbreken ${g.diff<0?'uitgaven':'inkomsten'} voor ${esc(f2(Math.abs(g.diff)))} (netto).`+(a<=b?Z(a,b):Z(g.from,g.to))}
 if(g.ty==='nr')return`<b>${n}</b>: uittreksel ${g.miss.join(', ')}${g.yr?' van '+esc(g.yr):''} ${g.miss.length===1?'ontbreekt':'ontbreken'}.`+(g.est||[]).filter(x=>x.from).map(x=>`<br><small class="hint">🔎 Uittreksel ${x.nr}: ongeveer ${D(x.from)} – ${D(x.to)}</small>`).join('');
 if(g.ty==='maand')return`<b>${n}</b>: geen verrichtingen in ${gapRng(g.miss).map(([p,q])=>p===q?ML(p):addM(p,1)===q?ML(p)+' en '+ML(q):ML(p)+' tot en met '+ML(q)).join(', ')}. Afschrift vergeten?`+gapRng(g.miss).map(([p,q])=>Z(p+'-01',lastDay(q))).join('');
 const a=ymd(new Date(pd(g.last).getTime()+864e5));return`<b>${n}</b>: ingelezen tot ${esc(dLbl(g.last))}. De afschriften daarna ontbreken nog.`+Z(a,today())}
function rGaps(el,max){const G=stmtGaps();el.hidden=!G.length;if(!G.length){el.innerHTML='';return}
 el.innerHTML=`<h3>Ontbrekende uittreksels <a href="#verrichtingen" data-openimp="1">Importeren</a></h3>`+G.slice(0,max||8).map((g,i)=>`<div class="gap"><p>${gapTxt(g)}</p><button class="lnk" data-gapno="${esc(g.k)}">Klopt, negeren</button></div>`).join('')+(G.length>(max||8)?`<p class="mut" style="font-size:13px">en nog ${G.length-(max||8)} andere.</p>`:'')}
function covTxt(){const A=S.acc.filter(a=>!HOLD_T.includes(a.t)&&(S.imp.some(e=>e.ac===a.id)||S.tx.some(t=>t.ac===a.id&&t.src==='imp')));$('impCovT').textContent=`Ingelezen per rekening (${A.length})`;if(!A.length)return'';
 return'<div class="cov">'+A.map(a=>{const T=S.tx.filter(t=>t.ac===a.id&&t.src==='imp').map(t=>t.d),L=S.imp.filter(e=>e.ac===a.id);const ds=[...T,...L.flatMap(e=>[e.from,e.to])].sort();const nr=L.flatMap(e=>e.nrs||[]).map(o=>o.nr);return`<div class="hb" style="grid-template-columns:minmax(0,1fr) auto"><span>${esc(accLbl(a))}<br><small class="mut">${L.length} import${L.length===1?'':'s'}${nr.length?` · laatste uittreksel ${Math.max(...nr)}`:''}${a.sd&&a.s!==''&&a.s!=null?` · saldo ${esc(f2(a.s))} op ${esc(dLbl(a.sd))}`:''}${a.rente?` · rente ${esc(a.rente)}%`:''}</small></span><span class="num" style="font-size:14px">${ds.length?esc(dLbl(ds[0]))+' – '+esc(dLbl(ds[ds.length-1])):''}</span></div>`}).join('')+'</div>'}
document.addEventListener('click',e=>{const b=e.target.closest('[data-gapno]');if(b){S.cfg.gapNo=S.cfg.gapNo||{};S.cfg.gapNo[b.dataset.gapno]=1;mark('cfg');R[view]();toast('Genegeerd',()=>{delete S.cfg.gapNo[b.dataset.gapno];mark('cfg');R[view]()});return}
 const o=e.target.closest('[data-openimp]');if(o){setTimeout(()=>{$('impBox').open=true;$('impBox').scrollIntoView({block:'start'})},120)}});

/* ---------- loonbrieven ---------- */
function lbPrompt(){return`Je krijgt één of meer Belgische loonbrieven (pdf of foto). Haal ALLE informatie eruit, regel per regel, zonder iets weg te laten of te verzinnen.
Laat deze persoonsgegevens WEG: rijksregisternummer, geboortedatum en adres van de werknemer.
Bedragen als getal in euro (punt als decimaal), inhoudingen als negatief getal zoals op de loonbrief. Uren als tekst "uu:mm". Datums als YYYY-MM-DD.
Geef JSON in deze vorm, met één object per loonbrief:
{"loonbrieven":[{
 "werkgever":"","ondernemingsnummer":"","sociaal_secretariaat":"","periode_van":"","periode_tot":"","opgesteld_op":"","soort":"maandloon | voorschot | afrekening | eindejaarspremie | vakantiegeld | andere",
 "statuut":"arbeider | bediende","functie":"","paritair_comite":"","loongroep":"","afdeling":"","contract":"","datum_in_dienst":"","uurrooster":"","basisloon":0,"basisloon_per":"uur | maand","fiscale_situatie":"","personen_ten_laste":"",
 "lijnen":[{"omschrijving":"","soort":"bruto | rsz | belastbaar | voorheffing | bijzondere_bijdrage | diverse_netto | financieel | totaal | info","dagen":0,"uren":"","eenheid":0,"percentage":0,"bedrag":0}],
 "totalen":{"bruto":0,"rsz":0,"belastbaar":0,"voorheffing":0,"bijzondere_bijdrage":0,"diverse_netto":0,"netto":0,"financieel":0,"finaal_netto":0},
 "uitbetaling":{"iban":"","bedrag":0},
 "werkgever":[{"omschrijving":"","bedrag":0}],
 "tellers":[{"omschrijving":"","beginwaarde":"","opgenomen":"","te_nemen":""}],
 "maaltijdcheques":{"aantal":0,"werknemer":0,"werkgever":0},
 "fietsvergoeding":{"km":0,"per_km":0,"bedrag":0},
 "extra":{"label":"waarde"}
}]}
- lijnen: elke regel uit de berekening, ook regels zonder bedrag (bv. economische werkloosheid of vakantie met alleen dagen/uren). Zet totaalregels met soort "totaal".
- werkgever: bijdragen en verminderingen die de werkgever betaalt (werkgeversbijdrage RSZ, structurele vermindering, patronale tussenkomst …).
- extra: alles wat nergens anders past.

BELANGRIJK: zet het volledige resultaat in één codeblok dat begint met \`\`\`json en eindigt met \`\`\`, zodat ik het met de kopieerknop in één keer kan kopiëren. Geen tekst voor of na het codeblok.`}
const hm=s=>{const m=String(s||'').match(/(\d+):(\d{2})/);return m?+m[1]+(+m[2])/60:(+String(s||'').replace(',','.')||0)};
const isPayslip=L=>{const t=L.slice(0,80).join(' ');return/loonbrief|fiche de paie|bulletin de (?:paie|salaire)|loonstrook/i.test(t)&&/bedrijfsvoorheffing|pr[ée]compte professionnel|brutoloon|salaire brut/i.test(L.join(' '))};
function parsePayslip(Lall){const L=Lall.filter(l=>l!=='<<pagina>>').map(l=>l.replace(/\s+/g,' ').trim()).filter(Boolean),all=L.join('\n');const D=s=>{const m=String(s||'').match(/(\d{2})\/(\d{2})\/(\d{4})/);return m?`${m[3]}-${m[2]}-${m[1]}`:''};
 const g=(re,i=1)=>{const m=all.match(re);return m?m[i].trim():''};const NUMT=/^-?\d+(?:[.,]\d+)?$|^\d+:\d{2}$/;
 const wgl=L.slice(0,12).find(l=>/\b(nv|bv|bvba|sa|srl|cv|vzw|bvba)\b\.?/i.test(l)&&!/partena|secretariaat|zetel/i.test(l))||L.find(l=>/\bLoonbrief\b/i.test(l))||'';
 const o={werkgever:wgl.replace(/\s*Loonbrief.*$/i,'').replace(/^.*?\b(?=[A-Z][\w&.'-]*\s+(?:nv|bv|bvba|sa|srl|cv|vzw)\b)/i,'').trim(),ondernemingsnummer:g(/Ondernemingsnr\.?:?\s*([\d.]+)/i),sociaal_secretariaat:g(/\b(Partena|SD ?Worx|Securex|Acerta|Liantis|Group ?S|Easypay|UCM|Attentia)\b/i),
  periode_van:D(g(/Periode\s*(\d{2}\/\d{2}\/\d{4})/i)),periode_tot:D(g(/Periode\s*(?:\d{2}\/\d{2}\/\d{4})?\s*-\s*(\d{2}\/\d{2}\/\d{4})/i)),opgesteld_op:D(g(/Opgesteld op\s*(\d{2}\/\d{2}\/\d{4})/i)),
  statuut:g(/^(Arbeider|Bediende|Ouvrier|Employ[ée])\b/im).toLowerCase(),functie:g(/Functie\s+(.+?)\s+Geboortedatum/i)||g(/^Functie\s+(.+)$/im),paritair_comite:g(/Paritair comit[ée]\s*([\d.]+)/i),loongroep:g(/Loongroep:?\s*([^\n]+)/i),
  afdeling:g(/Afdelingsnr\.?\s+(.+?)\s+Mindervalide/i),contract:g(/Contract type\s+(.+?)\s+Valide/i)||g(/Contract type\s+([^\n]+)/i),datum_in_dienst:D(g(/Datum in dienst\s*(\d{2}\/\d{2}\/\d{4})/i)),uurrooster:g(/Uurrooster\s*([\d:\/]+)/i),
  fiscale_situatie:g(/Fiscale situatie\s+([A-Za-zÀ-ÿ \-]+?)(?:\s{2,}|$)/im),lijnen:[],totalen:{},uitbetaling:{},werkgever_info:[],tellers:[],maaltijdcheques:{},fietsvergoeding:{},extra:{}};
 const bl=g(/Basisloon\s*€?\s*([\d.,]+)/i);if(bl){o.basisloon=+num(bl);o.basisloon_per=o.basisloon<200?'uur':'maand'}
 const tl=all.match(/Personen ten laste[^\n]*\n?[^\n]*Valide\s+(\d+)\s+(\d+)\s+(\d+)/i);if(tl)o.personen_ten_laste=`kinderen ${tl[1]}, andere ${tl[2]}, andere >66 ${tl[3]}`;
 // berekening
 let i0=L.findIndex(l=>/^Omschrijving\s+Dagen/i.test(l)),sec='bruto';const iE=L.findIndex(l=>/Te betalen op IBAN|Finaal netto/i.test(l));
 for(let i=i0+1;i0>=0&&i<L.length;i++){const l=L[i];if(/^Te betalen op IBAN/i.test(l))break;if(/Bijkomende informatie|Uittreksel van individuele/i.test(l))break;
  const tk=l.split(' ');let k=tk.findIndex(t=>/\d/.test(t)&&NUMT.test(t.replace(/^-/,'-')));if(k<0){if(/[a-z]{3}/i.test(l)&&i<(iE<0?L.length:iE))o.lijnen.push({omschrijving:l,soort:'info'});continue}
  const desc=tk.slice(0,k).join(' ').trim();if(!desc||!/[a-z]{3}/i.test(desc))continue;const nums=tk.slice(k);let amt=null,rest=nums.slice();
  const last=nums[nums.length-1];if(/^-?\d{1,3}(?:\.\d{3})*,\d{2}$|^-?\d+,\d{2}$/.test(last)&&!/^\d+,\d{4}$/.test(last)){let a=last,pre=nums[nums.length-2];rest=nums.slice(0,-1);
   const unit=nums.find(t=>/^\d+,\d{4}$/.test(t)),hrs=nums.find(t=>/^\d+:\d{2}$/.test(t));
   if(pre&&/^-?\d{1,3}$/.test(pre)){const cand=pre+last.replace(/^-/,'');const pnum=Math.abs(+num(cand)),beforePre=nums[nums.length-3];const unitOk=unit&&hrs&&Math.abs(hm(hrs)*+num(unit)-pnum)<1.5;
    if(!beforePre||unitOk){a=(pre.startsWith('-')?'-':'')+cand.replace(/^-/,'');rest=nums.slice(0,-2)}}
   amt=+num(a.replace(/\s/g,''))}
  const dg=rest.find(t=>/^\d+,\d{2}$/.test(t)),ur=rest.find(t=>/^\d+:\d{2}$/.test(t)),un=rest.find(t=>/^\d+,\d{3,4}$/.test(t));
  const low=desc.toLowerCase();let s=sec;
  if(/^totaal brutoloon/.test(low)){o.totalen.bruto=amt;s='totaal';sec='rsz'}else if(/^totaal werknemersbijdragen/.test(low)){o.totalen.rsz=amt;s='totaal';sec='belastbaar'}else if(/^totaal belastbaar/.test(low)){o.totalen.belastbaar=amt;s='totaal';sec='voorheffing'}
  else if(/^totaal voorheffing/.test(low)){o.totalen.voorheffing=amt;s='totaal';sec='diverse_netto'}else if(/^totaal diverse netto/.test(low)){o.totalen.diverse_netto=amt;s='totaal'}else if(/^totaal netto/.test(low)){o.totalen.netto=amt;s='totaal';sec='financieel'}
  else if(/^totaal financi/.test(low)){o.totalen.financieel=amt;s='totaal'}else if(/^totaal finaal netto/.test(low)){o.totalen.finaal_netto=amt;s='totaal'}
  else if(/werknemersbijdrage rsz|persoonlijke bijdrage rsz|rsz-bijdrage/.test(low))s='rsz';else if(/belastbaar/.test(low))s='belastbaar';else if(/bedrijfsvoorheffing/.test(low))s='voorheffing';else if(/bijzondere bijdrage/.test(low)){s='bijzondere_bijdrage';o.totalen.bijzondere_bijdrage=amt}
  else if(sec==='bruto'&&amt==null)s='info';
  if(/maaltijdcheque/.test(low)&&amt!=null){o.maaltijdcheques.aantal=dg?+num(dg):0;o.maaltijdcheques.werknemer=amt}
  if(/fiets/.test(low)&&sec!=='bruto'&&amt!=null){o.fietsvergoeding={km:dg?+num(dg):0,per_km:un?+num(un):0,bedrag:amt}}
  o.lijnen.push({omschrijving:desc,soort:s,dagen:dg?+num(dg):0,uren:ur||'',eenheid:un?+num(un):0,bedrag:amt??0})}
 const ib=all.match(/IBAN:?\s*([A-Z]{2}\d{2}(?: ?\d{4}){2,4})\s+(-?\d{1,3}(?: \d{3})*,\d{2})/);if(ib){o.uitbetaling={iban:ibanFmt(ib[1]),bedrag:+num(ib[2].replace(/\s/g,''))}}
 // bijkomende informatie (werkgever) en tellers
 const j0=L.findIndex(l=>/Bijkomende informatie/i.test(l));if(j0>=0)for(let i=j0+1;i<L.length;i++){const l=L[i];if(/^Omschrijving\b/i.test(l))continue;if(/^\d{4}\/\d+|Partena|Uittreksel van individuele|Maatschappelijke zetel/i.test(l))break;
  const T=l.match(/(.+?)\s+(\d+[:,]\d{2}\s*(?:u|d|dagen|uren)?)\s+(\d+[:,]\d{2}\s*(?:u|d|dagen|uren)?)\s+(\d+[:,]\d{2}\s*(?:u|d|dagen|uren)?)$/i);let left=l;
  if(T){let td=T[1];const W=td.match(/^(.+?)\s(-?\d{1,3}(?: \d{3})*,\d{2})\s+(.+)$/);if(W){left=W[1]+' '+W[2];td=W[3]}else left='';o.tellers.push({omschrijving:td.trim(),beginwaarde:T[2].trim(),opgenomen:T[3].trim(),te_nemen:T[4].trim()})}
  const W2=left.match(/^(.+?)\s(-?\d{1,3}(?: \d{3})*,\d{2})$/);if(W2){const a=+num(W2[2].replace(/\s/g,''));o.werkgever_info.push({omschrijving:W2[1].trim(),bedrag:a});if(/patronale tussenkomst maaltijd|werkgeverstussenkomst maaltijd/i.test(W2[1]))o.maaltijdcheques.werkgever=a}}
 if(/eindejaarspremie|prime de fin d'ann[ée]e/i.test(all)&&!/gepresteerde|gewerkte dagen/i.test(all))o.soort='eindejaarspremie';else if(/vakantiegeld|p[ée]cule de vacances/i.test(all)&&!/gepresteerde|gewerkte dagen/i.test(all))o.soort='vakantiegeld';else o.soort='maandloon';
 o.werkgever_lijst=o.werkgever_info;return o}
/* 'gewerkte dagen fiets' in het brutodeel zijn gewone gewerkte uren (de werkgever noemt ze zo op dagen dat je met de fiets kwam): zelfde naam als de andere maanden, tekst van de loonbrief bewaard in oo */
const lbWerk=x=>{if(x&&x.s==='bruto'&&/fiets/i.test(x.o||'')&&/gewerkt|gepresteerd|arbeid/i.test(x.o)){x.oo=x.o;x.o='Gepresteerde dagen en uren'}return x};
/* fietskilometers op een loonbrief: ze staan in de kolom dagen/eenheden, soms als '48 km' */
const lbKm=l=>+(l.fiets||{}).km||sum((l.L||[]).filter(x=>x.s!=='bruto'&&/fiets|rijwiel|pedelec/i.test(x.o||'')),x=>{const m=String(x.u||'').match(/^(\d+(?:[.,]\d+)?)\s*(?:km)?$/i);return m?+m[1].replace(',','.'):+x.d||0});
function lbNorm(o){const N=v=>{const x=+num(String(v??''));return isNaN(x)||x===''?0:+x};const T=o.totalen||{};const per=(o.periode_tot||o.periode_van||o.opgesteld_op||'').slice(0,7);
 const L=(Array.isArray(o.lijnen)?o.lijnen:[]).map(l=>({o:String(l.omschrijving||'').slice(0,90),s:String(l.soort||'info').toLowerCase(),d:N(l.dagen),u:String(l.uren||''),e:N(l.eenheid),p:N(l.percentage),a:N(l.bedrag)})).filter(l=>l.o).map(lbWerk);
 const lb={id:uid(),per,from:o.periode_van||'',to:o.periode_tot||'',dt:o.opgesteld_op||'',soort:String(o.soort||'maandloon'),wg:typeof o.werkgever==='string'?o.werkgever:'',ondnr:String(o.ondernemingsnummer||''),ss:String(o.sociaal_secretariaat||''),
  st:String(o.statuut||''),fn:String(o.functie||''),pc:String(o.paritair_comite||''),lg:String(o.loongroep||''),afd:String(o.afdeling||''),ct:String(o.contract||''),ind:String(o.datum_in_dienst||''),ur:String(o.uurrooster||''),bl:N(o.basisloon),blp:String(o.basisloon_per||''),fs:String(o.fiscale_situatie||''),tl:String(o.personen_ten_laste||''),
  L,bruto:N(T.bruto),rsz:N(T.rsz),bel:N(T.belastbaar),bv:N(T.voorheffing),bbsz:N(T.bijzondere_bijdrage),div:N(T.diverse_netto),net:N(T.netto),fin:N(T.financieel),fnet:N(T.finaal_netto),
  iban:String(o.uitbetaling?.iban||''),uit:N(o.uitbetaling?.bedrag),wgr:(Array.isArray(o.werkgever_lijst)?o.werkgever_lijst:Array.isArray(o.werkgever)?o.werkgever:[]).map(w=>({o:String(w.omschrijving||''),a:N(w.bedrag)})).filter(w=>w.o),
  tel:(Array.isArray(o.tellers)?o.tellers:[]).map(t=>({o:String(t.omschrijving||''),b:String(t.beginwaarde||''),g:String(t.opgenomen||''),r:String(t.te_nemen||'')})).filter(t=>t.o),
  mc:{n:N(o.maaltijdcheques?.aantal),w:N(o.maaltijdcheques?.werknemer),g:N(o.maaltijdcheques?.werkgever)},fiets:{km:N(o.fietsvergoeding?.km),pk:N(o.fietsvergoeding?.per_km),a:N(o.fietsvergoeding?.bedrag)},x:o.extra&&typeof o.extra==='object'?o.extra:{}};
 if(!lb.bruto)lb.bruto=sum(L.filter(l=>l.s==='bruto'),l=>l.a);if(!lb.fnet)lb.fnet=lb.uit||lb.net+lb.fin;lb.inDiv=!!(lb.bbsz&&Math.abs(lb.bruto+lb.rsz+lb.bv+lb.div-lb.net)<0.05);lb.ok=!!(lb.bruto&&lb.net&&(lb.inDiv||Math.abs(lb.bruto+lb.rsz+lb.bv+lb.bbsz+lb.div-lb.net)<0.05)&&Math.abs(lb.net+lb.fin-lb.fnet)<0.05);delete lb.x.rijksregisternummer;return lb}
function lbLink(lb){const ms=new Set();let n=0;const end=lb.to||lb.per+'-28',pos=S.tx.filter(t=>+t.a>0&&!t.lb);
 const near=(amt,from,to)=>pos.filter(t=>Math.abs(+t.a-amt)<0.01&&t.d>=from&&t.d<=to).sort((a,b)=>Math.abs(pd(a.d)-pd(end))-Math.abs(pd(b.d)-pd(end)))[0];
 const addD=(d,k)=>ymd(new Date(pd(d).getTime()+k*864e5));const lbl=mLbl(lb.per);
 const m=lb.fnet>0&&near(lb.fnet,addD(end,-10),addD(end,20));if(m){m.lb=lb.id;if(!m.c||m.c==='ov')m.c='inc';m.x=mergeX(m.x||{},{'Loonbrief':`${lb.soort!=='maandloon'?lb.soort+' ':''}${lbl}`,'Brutoloon':f2(lb.bruto)});ms.add('tx-'+m.d.slice(0,7));n++}
 (lb.L||[]).filter(l=>l.s==='financieel'&&l.a<0).forEach(l=>{const v=near(-l.a,lb.from||lb.per+'-01',end);if(v){v.lb=lb.id;if(!v.c||v.c==='ov')v.c='inc';v.x=mergeX(v.x||{},{'Loonbrief':`${l.o} ${lbl}`});ms.add('tx-'+v.d.slice(0,7));n++}});
 if(ms.size)mark(...ms);return n}
function lbSave(list){let nw=0,dup=0,lk=0;list.forEach(o=>{if(!o||o.fout)return;const lb=lbNorm(o);if(!lb.per)return;const ex=S.lb.find(x=>x.per===lb.per&&x.soort===lb.soort&&Math.abs(x.fnet-lb.fnet)<0.01);if(ex){dup++;return}S.lb.push(lb);nw++;lk+=lbLink(lb)});S.lb.sort((a,b)=>a.per<b.per?-1:1);if(nw)mark('lb');return{nw,dup,lk}}
let lbSel='';
function rLoon(){$('lbQ').value=lbPrompt();const L=S.lb;$('lbEmpty').hidden=!!L.length;$('lbBody').hidden=!L.length;if(!L.length){$('lbAdd').open=true;return}
 const ys=[...new Set(L.map(x=>x.per.slice(0,4)))].sort().reverse();const cy=$('lbY').value&&ys.includes($('lbY').value)?$('lbY').value:ys[0];$('lbY').innerHTML=ys.map(y=>`<option${y===cy?' selected':''}>${y}</option>`).join('');
 const Y=L.filter(x=>x.per.startsWith(cy));/* een voorschot-loonbrief vermeldt alleen de storting; die zit al in de afrekening (financiële inhouding), dus niet nog eens meetellen in bruto, inhoudingen en netto */const Yt=Y.filter(x=>typeof lbKind!=='function'||lbKind(x)!=='voorschot'),nVs=Y.length-Yt.length,S2=k=>sum(Yt,x=>+x[k]||0);const bruto=S2('bruto'),rsz=S2('rsz'),bv=S2('bv'),bbsz=S2('bbsz'),div=sum(Yt,x=>(+x.div||0)-(x.inDiv?(+x.bbsz||0):0)),net=S2('net'),fnet=sum(Y,x=>+x.fnet||0);
 const hrs=sum(Y,x=>sum(x.L.filter(l=>/gepresteerd/i.test(l.o)),l=>hm(l.u))),last=Y[Y.length-1];
 $('lbK').innerHTML=[['Bruto',f2(bruto),`${Yt.length} loonbrie${Yt.length===1?'f':'ven'}${nVs?` + ${nVs} voorschot${nVs===1?'':'ten'}`:''}`],['Netto',f2(net),`gemiddeld ${f2(Yt.length?net/Yt.length:0)} per ${nVs?'maand':'brief'}`],['Ingehouden',f2(-(rsz+bv+bbsz)),bruto?`${Math.round(-(rsz+bv+bbsz)/bruto*100)}% van je bruto`:''],['Bedrijfsvoorheffing',f2(-bv),'voor je belastingaangifte'],['Basisloon',last&&last.bl?f2(last.bl)+(last.blp==='maand'?' per maand':' per uur'):'—',last?`${last.pc?'PC '+last.pc+' · ':''}${last.fn||last.st||''}`:''],['Gepresteerd',hrs?Math.round(hrs)+' uur':'—','gewerkte uren dit jaar']].map(([a,b,c])=>`<div><span>${a}</span><b>${b}</b><small>${esc(c)}</small></div>`).join('');
 $('lbSplit').innerHTML=hb([{l:'Brutoloon',v:bruto,c:'#9aa8b8'},{l:'RSZ werknemer',v:-rsz,p:bruto?Math.round(-rsz/bruto*100):0,c:'#ff8fa8'},{l:'Bedrijfsvoorheffing',v:-bv,p:bruto?Math.round(-bv/bruto*100):0,c:'#ff5c8a'},{l:'Bijzondere bijdrage soc. zekerheid',v:-bbsz,p:bruto?Math.round(-bbsz/bruto*100):0,c:'#ffd27a'},{l:'Diverse netto (cheques, fiets …)',v:div,c:'#c9a7ff'},{l:'Netto',v:net,p:bruto?Math.round(net/bruto*100):0,c:'#7fe0c2'}]);
 const el={},days={};Y.forEach(x=>x.L.forEach(l=>{if(l.s==='bruto'&&l.a){el[l.o]=(el[l.o]||0)+l.a}if(l.d||l.u){const k=l.o;const r=days[k]=days[k]||{d:0,h:0};r.d+=l.d;r.h+=hm(l.u)}}));
 $('lbEl').innerHTML=hb(Object.entries(el).sort((a,b)=>b[1]-a[1]).map(([o,v])=>({l:o,v,p:bruto?Math.round(v/bruto*100):0})))||'<p class="mut">—</p>';
 $('lbDays').innerHTML=Object.entries(days).filter(([o])=>!/^ploeg/i.test(o)).sort((a,b)=>b[1].d-a[1].d).map(([o,r])=>`<div class="bl"><span>${esc(o)}</span><span>${r.d?String(r.d).replace('.',',')+' d':''}${r.h?' · '+Math.round(r.h)+' u':''}</span></div>`).join('')||'<p class="mut">—</p>';
 const mcN=sum(Y,x=>(x.mc||{}).n||0),mcW=sum(Y,x=>Math.abs((x.mc||{}).w||0)),mcG=sum(Y,x=>Math.abs((x.mc||{}).g||0)),fkm=sum(Y,x=>(x.fiets||{}).km||0),fa=sum(Y,x=>(x.fiets||{}).a||0);
 $('lbAdv').innerHTML=[mcN?`<div class="bl"><span>Maaltijdcheques</span><span>${mcN} stuks</span><small>${mcW+mcG?`waarde ${f2(mcW+mcG)} · ${f2((mcW+mcG)/mcN)} per cheque · jouw bijdrage ${f2(mcW)}, werkgever ${f2(mcG)}`:''}</small></div>`:'',fa?`<div class="bl"><span>Fietsvergoeding woon-werk</span><span>${esc(f2(fa))}</span><small>${fkm?Math.round(fkm)+' km':''}${fkm&&fa?' · '+f2(fa/fkm)+' per km':''}</small></div>`:'',...Object.entries(Y.reduce((o,x)=>{x.L.filter(l=>l.s==='diverse_netto'&&!/maaltijd|fiets/i.test(l.o)).forEach(l=>o[l.o]=(o[l.o]||0)+l.a);return o},{})).map(([o,v])=>`<div class="bl"><span>${esc(o)}</span><span>${esc(f2(v))}</span></div>`)].join('')||'<p class="mut">—</p>';
 $('lbCnt').innerHTML=last&&last.tel.length?`<p class="mut" style="font-size:13px;margin-top:0">Volgens de loonbrief van ${esc(mLbl(last.per))}.</p>`+last.tel.map(t=>`<div class="bl"><span>${esc(t.o)}</span><span>${esc(t.r||'')} over</span><small>begin ${esc(t.b)} · opgenomen ${esc(t.g)}</small></div>`).join(''):'<p class="mut">Geen tellers op je laatste loonbrief.</p>';
 const wg={};Y.forEach(x=>x.wgr.forEach(w=>wg[w.o]=(wg[w.o]||0)+w.a));const wgRsz=sum(Object.entries(wg).filter(([o])=>/werkgeversbijdrage|patronale bijdrage|loonmatiging/i.test(o)),([,v])=>v);
 $('lbEmp').innerHTML=Object.entries(wg).map(([o,v])=>`<div class="bl"><span>${esc(o)}</span><span>${esc(f2(v))}</span></div>`).join('')+(wgRsz?`<div class="bl"><span><b>Loonkost (bruto + werkgeversbijdragen)</b></span><span><b>${esc(f2(bruto+wgRsz))}</b></span><small>Ruwe schatting: zonder vakantiegeld en verzekeringen die niet op de loonbrief staan.</small></div>`:'')||'<p class="mut">—</p>';
 $('lbMon').innerHTML='<tr><th>Maand</th><th style="text-align:right">Bruto</th><th style="text-align:right">RSZ</th><th style="text-align:right">Voorheffing</th><th style="text-align:right">Netto</th><th style="text-align:right">Uitbetaald</th></tr>'+Y.map(x=>{const vs=!Yt.includes(x),d=v=>vs&&!+v?'<span class="mut">—</span>':esc(f2(v));return`<tr data-lb="${x.id}" style="cursor:pointer"${vs?' class="mut"':''}><td>${esc(mLbl(x.per,{month:'short',year:'numeric'}))}${x.soort!=='maandloon'?' <small class="mut">'+esc(x.soort)+'</small>':''}</td><td style="text-align:right">${d(x.bruto)}</td><td style="text-align:right">${d(x.rsz)}</td><td style="text-align:right">${d(x.bv)}</td><td style="text-align:right"${vs?' title="Zit al in het netto van de afrekening"':''}>${vs?'<span class="mut">('+esc(f2(x.net))+')</span>':esc(f2(x.net))}</td><td style="text-align:right"><b>${esc(f2(x.fnet))}</b>${S.tx.some(t=>t.lb===x.id)?' ✓':''}${x.ok===false?' <span title="Totalen kloppen niet: kijk de loonbrief na">⚠</span>':''}</td></tr>`}).join('')+`<tr><td><b>Totaal</b></td><td style="text-align:right"><b>${esc(f2(bruto))}</b></td><td style="text-align:right">${esc(f2(rsz))}</td><td style="text-align:right">${esc(f2(bv))}</td><td style="text-align:right">${esc(f2(net))}</td><td style="text-align:right"><b>${esc(f2(fnet))}</b></td></tr>`;
 const d=S.lb.find(x=>x.id===lbSel);$('lbDet').hidden=!d;if(d){const kv=(k,v)=>v?`<div class="bl"><span class="mut">${k}</span><span>${esc(v)}</span></div>`:'';
  $('lbDet').innerHTML=`<h3>Loonbrief ${esc(mLbl(d.per))}${d.soort!=='maandloon'?' · '+esc(d.soort):''}</h3>`+kv('Werkgever',d.wg)+kv('Periode',d.from&&d.to?dLbl(d.from)+' – '+dLbl(d.to):'')+kv('Opgesteld op',d.dt?dLbl(d.dt):'')+kv('Statuut en functie',[d.st,d.fn].filter(Boolean).join(' · '))+kv('Paritair comité',d.pc)+kv('Loongroep',d.lg)+kv('Uurrooster',d.ur)+kv('Basisloon',d.bl?f2(d.bl)+(d.blp==='maand'?' per maand':' per uur'):'')+kv('Fiscale situatie',d.fs)+kv('Personen ten laste',d.tl)+kv('In dienst sinds',d.ind?dLbl(d.ind):'')+kv('Contract',d.ct)+kv('Sociaal secretariaat',d.ss)+
   (()=>{const hd=d.L.some(l=>l.d),hu=d.L.some(l=>l.u),he=d.L.some(l=>l.e);const R='text-align:right;white-space:nowrap';return`<div class="scroll"><table class="pv" style="margin-top:10px;width:100%;table-layout:auto"><tr><th>Omschrijving</th>${hd?`<th style="${R}">Dagen</th>`:''}${hu?`<th style="${R}">Uren</th>`:''}${he?`<th style="${R}">Eenheid</th>`:''}<th style="${R}">Bedrag</th></tr>${d.L.map(l=>`<tr${l.s==='totaal'?' style="font-weight:600"':''}><td style="white-space:normal;overflow-wrap:anywhere">${esc(l.o)}${l.oo?`<br><small class="mut">op je loonbrief: ${esc(l.oo)}</small>`:''}</td>${hd?`<td style="${R}">${l.d?String(l.d).replace('.',','):''}</td>`:''}${hu?`<td style="${R}">${esc(l.u||'')}</td>`:''}${he?`<td style="${R}">${l.e?String(l.e).replace('.',','):''}</td>`:''}<td style="${R}">${l.a?esc(f2(l.a)):''}</td></tr>`).join('')}</table></div>`})()+
   (Object.keys(d.x||{}).length?'<h3 style="margin-top:14px">Extra</h3>'+Object.entries(d.x).map(([k,v])=>kv(esc(k),typeof v==='object'?JSON.stringify(v):String(v))).join(''):'')+`<div class="btns"><button class="btn warn" id="lbDel">Loonbrief verwijderen</button></div>`;
  $('lbDel').onclick=()=>{if(!confirm('Deze loonbrief verwijderen?'))return;S.tx.forEach(t=>{if(t.lb===d.id){delete t.lb;mark('tx-'+t.d.slice(0,7))}});S.lb=S.lb.filter(x=>x!==d);lbSel='';mark('lb');rLoon()}}}
$('lbY').addEventListener('change',()=>{lbSel='';rLoon()});
$('lbMon').addEventListener('click',e=>{const r=e.target.closest('[data-lb]');if(!r)return;lbSel=lbSel===r.dataset.lb?'':r.dataset.lb;rLoon();if(lbSel)$('lbDet').scrollIntoView({block:'start',behavior:'smooth'})});
$('lbCopy').onclick=async()=>{let ok=false;try{await navigator.clipboard.writeText($('lbQ').value);ok=true}catch(e){$('lbQ').select();try{ok=document.execCommand('copy')}catch(e2){}}toast(ok?'Opdracht gekopieerd. Deel nu je loonbrief met je AI-app en plak de opdracht erbij.':'Selecteer de tekst en kopieer ze zelf')};
$('lbPaste').onclick=async()=>{try{$('lbA').value=await navigator.clipboard.readText()}catch(e){toast('Houd je vinger in het vak en kies Plakken');$('lbA').focus()}};
$('lbGo').onclick=()=>{let j;try{j=pJSON($('lbA').value)}catch(e){$('lbMsg').textContent='Hier staat geen bruikbare JSON in. Kopieer het codeblok uit je AI-app in zijn geheel.';return}
 const list=Array.isArray(j)?j:Array.isArray(j.loonbrieven)?j.loonbrieven:[j];const r=lbSave(list);$('lbA').value='';
 $('lbMsg').textContent=r.nw?`${r.nw} loonbrie${r.nw===1?'f':'ven'} toegevoegd${r.lk?`, ${r.lk} betaling${r.lk===1?'':'en'} op je rekening gekoppeld`:''}${r.dup?`, ${r.dup} stond${r.dup===1?'':'en'} er al`:''}.`:r.dup?'Deze loonbrief staat er al.':'Geen loonbrief gevonden in dit antwoord.';if(r.nw){$('lbAdd').open=false;toast($('lbMsg').textContent)}rLoon()};

/* ---------- bonnetjes: productgroepen ---------- */
const PG=[['gf','Groenten en fruit','voed'],['vv','Vlees en vis','voed'],['vk','Vleeswaren en kaas','voed'],['ze','Zuivel en eieren','voed'],['br','Brood en bakkerij','voed'],['ob','Ontbijt en beleg','voed'],['vr','Voorraadkast (pasta, rijst, conserven)','voed'],['sz','Sauzen en kruiden','voed'],['sn','Snoep, koek en chips','voed'],['dv','Diepvries','voed'],['kk','Kant-en-klaar en maaltijden','voed'],
 ['fr','Frisdrank','drank'],['en','Energiedrank','drank'],['wa','Water','drank'],['sa','Sappen','drank'],['ko','Koffie en thee','drank'],['al','Alcohol','drank'],
 ['hh','Huishouden en schoonmaak','huis'],['vz','Verzorging en hygiëne','huis'],['bb','Baby en kind','huis'],['gz','Gezondheid en apotheek','huis'],['di','Dierenvoeding en -verzorging','dier'],
 ['el','Elektronica en hobby','ov'],['va','Vapen en e-liquid','ov'],['tb','Tabak','ov'],['kl','Kleding en schoenen','ov'],['sg','Statiegeld en zakjes','ov'],['kt','Kortingen','ov'],['ov','Overig','ov']];
const PGF={voed:'Voeding',drank:'Dranken',huis:'Huishouden en verzorging',dier:'Dieren',ov:'Overig'};
const PGC={voed:'#7fe0c2',drank:'#8fd3ff',huis:'#ffd27a',dier:'#c9a7ff',ov:'#9aa8b8'};
const PGK=[['en',/monster|red ?bull|\bburn\b|rockstar|energy ?drink|\bnalu\b|\bprime\b|powerade|gatorade/],['al',/\bbier\b|jupiler|stella|leffe|duvel|westmalle|kriek|\bwijn\b|\bvin\b|cava|prosecco|champagne|vodka|\bgin\b|whisk[ey]|\brum\b|cider|aperitief|porto|martini/],
 ['fr',/coca|\bcola\b|pepsi|fanta|sprite|7 ?up|seven ?up|ice ?tea|lipton|schweppes|tonic|oasis|orangina|limonade|fuze|dr\.? ?pepper|frisdrank|tropico|bubbles|\bsoda\b|ginger ale/],['wa',/\bspa\b|chaudfontaine|\bbru\b|evian|vittel|\bwater\b|perrier|pellegrino|contrex|hepar/],['sa',/\bsap\b|appelsap|sinaassap|\bjus\b|juice|tropicana|smoothie|minute maid|innocent/],
 ['ko',/koffie|\bcafe\b|café|nespresso|douwe|lavazza|senseo|dolce gusto|\bthee\b|\btea\b|pickwick|capsules|koffiebonen|espresso/],
 ['va',/e-?liquid|\baroma\b|nicotine|nic ?shot|booster|\bcoil|\bpods?\b|\bvape\b|\bpg\b|\bvg\b/],['tb',/sigaret|tabak|marlboro|camel|vloeitjes/],
 ['di',/hond|\bkat\b|katten|kattenvoer|hondenvoer|whiskas|felix|pedigree|sheba|purina|gourmet|kattenbak|kattengrit|strooisel|dierenvoed|vogelzaad|kippenvoer|brokken|snoepjes hond/],
 ['bb',/luier|pampers|babyvoed|billendoek|zuigfles|nutrilon|olvarit/],['gz',/paracetamol|dafalgan|ibuprofen|vitamine|pleister|apotheek|siroop|neusspray|\bzalf\b|perdolan|magnesium/],
 ['vz',/shampoo|douche|\bzeep\b|tandpasta|tandenborstel|\bdeo|scheer|gillette|nivea|\bdove\b|crème|creme|lotion|maandverband|tampon|watten|make-?up|parfum|haarverf|zakdoek|kleenex|scheermes|mondwater|conditioner/],
 ['hh',/wasmiddel|afwas|dreft|vaatwas|toiletpapier|wc-?papier|keukenrol|keukenpapier|vuilniszak|afvalzak|schoonmaak|ontkalker|allesreiniger|spons|aluminiumfolie|folie|batterij|\blamp|wasverzachter|lenor|ariel|\bdash\b|persil|javel|mr\.? ?proper|swiffer|kaars|wasparels|bleek|ontstopper|vaatdoek/],
 ['sg',/statiegeld|leeggoed|vidange|draagtas|\btasje|zakje|herbruikbare zak|\btas\b/],
 ['vv',/\bkip\b|kippen|kalkoen|\brund|varken|gehakt|hamburger|braadworst|\bworst|steak|biefstuk|\bspek|\blam\b|zalm|tonijn|\bvis\b|garnaal|scampi|mosselen|kabeljauw|pangasius|schnitzel|cordon|ribbetjes|kotelet|filet pur|stoofvlees|blinde vink|vleesbrood|gyros/],
 ['vk',/\bham\b|salami|kipfilet|préparé|prepare|paté|\bpate\b|\bkaas|gouda|emmental|\bbrie\b|mozzarella|parmez|feta|cheddar|charcuterie|boulette|americain|filet d'anvers|smeerkaas|geraspte/],
 ['ze',/\bmelk\b|chocomelk|cecemel|yoghurt|yogurt|\bboter|\broom\b|room |eieren|\beier|\bkwark|platte kaas|danone|alpro|actimel|\bvla\b|pudding|margarine|skyr|danio|activia/],
 ['br',/brood|stokbrood|baguette|pistolet|croissant|koffiekoek|\bwrap|toast|beschuit|bakkerij|sandwich|ciabatta|piccolo|krentenbol/],
 ['ob',/\bchoco\b|nutella|confituur|\bjam\b|cornflakes|muesli|granola|havermout|\bhoning|speculoospasta|ontbijtgranen|kellogg|special k|chocopasta|hagelslag/],
 ['sz',/mayonaise|\bmayo\b|ketchup|mosterd|\bsaus|pesto|kruiden|\bpeper|\bzout\b|bouillon|dressing|andalouse|samurai|tabasco|sojasaus|curry/],
 ['dv',/diepvries|frozen|surgel|frieten|\bfriet|ijsblokjes|kroketten|groenten mix diepvries/],
 ['sn',/chips|lay'?s|pringles|doritos|snoep|chocola|\bkoek|biscuit|cookie|wafel|\bijs\b|ijsje|magnum|haribo|m&m|twix|\bmars\b|snickers|kinder|nootjes|\bnoten|popcorn|kauwgom|chewing|\bleo\b|\btuc\b|delacre|milka|cote d'or|côte d'or|galler|bounty|kitkat|oreo|speculoos|pralines|drop\b/],
 ['kk',/pizza|lasagne|maaltijd|sushi|quiche|kant-?en-?klaar|\bwok|ready|croque|bolognaise|vol-au-vent|stoemp|panini|soep\b/],
 ['vr',/pasta|spaghetti|macaroni|penne|tagliatelle|\brijst|noedel|\bbloem\b|suiker|\bolie\b|olijfolie|azijn|conserv|\bblik|\bbonen|erwten|\bmais\b|tomatenpuree|passata|\bmeel\b|couscous|quinoa|linzen|kikkererwten|crackers|paneermeel/],
 ['gf',/appel|\bpeer|peren|banaan|banan|tomaat|tomat|\bsla\b|salade|komkommer|wortel|\bui\b|uien|paprika|courgette|broccoli|bloemkool|spinazie|aardappel|patat|champignon|druif|druiven|aardbei|citroen|sinaas|mandarijn|clementine|kiwi|ananas|avocado|\bprei|witloof|\bfruit|groente|bessen|meloen|knoflook|radijs|selder|venkel|mango|frambo|limoen|nectarine|pruim|kers/],
 ['el',/\bkabel|\busb\b|oplader|filament|\bpla\b|petg|\bsd ?kaart|elektron|adapter|hdmi|printer/],['kl',/t-?shirt|\bsokken|\bbroek|\bschoen|jas\b|trui|ondergoed|pyjama/]];
const pgKey=n=>String(n||'').toLowerCase().replace(/\s+\d+([.,]\d+)?\s*(x|st|stuks?|kg|g|gr|l|cl|ml)\b.*$/,'').replace(/\s+/g,' ').trim();
function pgOf(it){const k=pgKey(it.n);const m=S.cfg.pg&&S.cfg.pg[k];if(m)return m;if(it.g&&PG.some(p=>p[0]===it.g))return it.g;if(+it.a<0&&/korting|promo|actie|reductie|bon\b|kassakorting|-\d/i.test(it.n))return'kt';const s=' '+k+' ';for(const[g,re]of PGK)if(re.test(s))return g;return+it.a<0?'kt':''}
const pgLbl=g=>(PG.find(p=>p[0]===g)||[,'Niet ingedeeld'])[1],pgFam=g=>(PG.find(p=>p[0]===g)||[,,'ov'])[2];
/* bestelling in delen betaald: de factuur bevat de volle prijs plus een minlijn 'Voorschot betaald op …'; het voorschot zelf staat als aparte betaling met één lijn 'Voorschot …'. Beide weglaten, anders telt het voorschot dubbel (per winkel, per groep). */
const BI_DED=/^voorschot betaald op\b/i,BI_DEP=/^voorschot\b/i;
function biDeps(){const M=new Map();S.tx.forEach(t=>{(t.it||[]).forEach(i=>{if(+i.a<0&&BI_DED.test(String(i.n||''))){const k=normN(t.x?.['Winkel (bonnetje)']||'');const o=M.get(k)||{nr:new Set(),any:false};const nr=t.x?.['Bestelnummer'];if(nr)o.nr.add(nr);else o.any=true;M.set(k,o)}})});return M}
function biIsDep(t,M){if(!t.it||t.it.length!==1||!(+t.it[0].a>0)||!BI_DEP.test(String(t.it[0].n||''))||BI_DED.test(String(t.it[0].n||'')))return false;const o=M.get(normN(t.x?.['Winkel (bonnetje)']||''));if(!o)return false;const nr=t.x?.['Bestelnummer'];return nr?o.nr.has(nr):(o.any||o.nr.size>0)}
function bonItems(from,to){const out=[];const DM=biDeps();S.tx.forEach(t=>{if(!(t.it&&t.it.length)||t.d<from||t.d>to)return;if(DM.size&&biIsDep(t,DM))return;const shop=nice(t.x?.['Winkel (bonnetje)']||titleOf(t));t.it.forEach(i=>{const a=+i.a||0;if(!a)return;if(a<0&&BI_DED.test(String(i.n||'')))return;const g=pgOf(i,shop);out.push({t,id:t.id,d:t.d,shop,n:String(i.n||'').trim(),k:pgKey(i.n),a,q:+i.q>0?+i.q:1,g,f:g?pgFam(g):'ov'})})});return out}
function bonRange(){const v=$('bP').value,td=today(),m=td.slice(0,7);let a,b=td;
 if(v==='m')a=m+'-01';else if(v==='pm'){const pm=addM(m,-1);a=pm+'-01';b=ymd(new Date(+pm.slice(0,4),+pm.slice(5,7),0))}else if(v==='y')a=td.slice(0,4)+'-01-01';else if(v==='py'){const y=+td.slice(0,4)-1;a=y+'-01-01';b=y+'-12-31'}else if(v==='all')a='1900-01-01';else if(v==='c'){a=$('bFrom').value||'1900-01-01';b=$('bTo').value||td}else a=addM(m,-(+v-1))+'-01';return[a,b]}
const hb=(rows,o={})=>{const mx=Math.max(1,...rows.map(r=>Math.abs(r.v)));return'<div class="hbars">'+rows.map(r=>`<div class="r"${r.key!=null?` data-${o.attr}="${esc(r.key)}" role="button" tabindex="0" aria-pressed="${r.on?'true':'false'}"`:''}><div class="t"><span>${esc(r.l)}</span><span>${esc(f2(r.v))}${r.p!=null?` · ${r.p}%`:''}</span></div><div class="b"><i style="width:${Math.max(2,Math.abs(r.v)/mx*100)}%;--c:${r.c||'var(--sky)'}"></i></div>${r.s?`<small>${esc(r.s)}</small>`:''}</div>`).join('')+'</div>'};
let bonState={g:'',s:''};
function rBon(){const[from,to]=bonRange();$('bFromL').hidden=$('bToL').hidden=$('bP').value!=='c';
 const ALL=bonItems(from,to);const shops=[...new Set(ALL.map(i=>i.shop))].sort();
 $('bS').innerHTML='<option value="">Alle winkels</option>'+shops.map(s=>`<option${s===bonState.s?' selected':''}>${esc(s)}</option>`).join('');
 const gs=[...new Set(ALL.map(i=>i.g))];$('bG').innerHTML='<option value="">Alle productgroepen</option>'+PG.filter(p=>gs.includes(p[0])).map(p=>`<option value="${p[0]}"${p[0]===bonState.g?' selected':''}>${esc(p[1])}</option>`).join('')+(gs.includes('')?`<option value="-"${bonState.g==='-'?' selected':''}>Niet ingedeeld</option>`:'');
 const I=ALL.filter(i=>(!bonState.s||i.shop===bonState.s)&&(!bonState.g||(bonState.g==='-'?!i.g:i.g===bonState.g)));
 $('bEmpty').hidden=!!ALL.length;$('bBody').hidden=!ALL.length;if(!ALL.length)return;
 const tot=sum(I,i=>i.a),recs=new Set(I.map(i=>i.id)),disc=-sum(I.filter(i=>i.a<0),i=>i.a);
 const groc=-sum(S.tx.filter(t=>t.d>=from&&t.d<=to&&+t.a<0&&(t.c==='bood'||cat(t.c)?.p==='bood')),t=>+t.a);
 $('bK').innerHTML=[['Op bonnetjes',f2(tot),`${recs.size} bonnetje${recs.size===1?'':'s'}`],['Gemiddeld per bonnetje',f2(recs.size?tot/recs.size:0),`${I.length} artikelen`],['Winkels',String(new Set(I.map(i=>i.shop)).size),`${esc(dLbl(from<'1901'?(I.map(i=>i.d).sort()[0]||from):from))} – ${esc(dLbl(to))}`],['Kortingen',f2(disc),groc?`bonnetjes dekken ${Math.min(100,Math.round(sum(ALL,i=>i.a)/groc*100))}% van je boodschappen`:'']].map(([a,b,c])=>`<div><span>${a}</span><b>${b}</b><small>${c}</small></div>`).join('');
 const by=(key,L=I)=>{const o={};L.forEach(i=>{const k=key(i);const r=o[k]=o[k]||{v:0,c:0,q:0,ids:new Set()};r.v+=i.a;r.c++;r.q+=i.q;r.ids.add(i.id)});return Object.entries(o)};
 const pct=v=>tot?Math.round(v/tot*100):0;
 $('bPG').innerHTML=hb(by(i=>i.g).sort((a,b)=>b[1].v-a[1].v).map(([g,r])=>({key:g||'-',on:bonState.g===(g||'-'),l:pgLbl(g),v:r.v,p:pct(r.v),s:`${r.q} stuk${r.q===1?'':'s'}`,c:PGC[g?pgFam(g):'ov']})),{attr:'bg'});
 $('bFam').innerHTML=hb(by(i=>i.f).sort((a,b)=>b[1].v-a[1].v).map(([f,r])=>({l:PGF[f],v:r.v,p:pct(r.v),c:PGC[f]})));
 const WD=['zondag','maandag','dinsdag','woensdag','donderdag','vrijdag','zaterdag'],wd=Array(7).fill(0);I.forEach(i=>wd[pd(i.d).getDay()]+=i.a);
 $('bWd').innerHTML=hb([1,2,3,4,5,6,0].map(k=>({l:WD[k],v:wd[k]})));
 $('bShop').innerHTML=hb(by(i=>i.shop).sort((a,b)=>b[1].v-a[1].v).slice(0,15).map(([s,r])=>({key:s,on:bonState.s===s,l:s,v:r.v,p:pct(r.v),s:`${r.ids.size} bezoek${r.ids.size===1?'':'en'} · gemiddeld ${f2(r.v/r.ids.size)}`})),{attr:'bs'});
 const prods=by(i=>i.k).map(([k,r])=>{const L=I.filter(i=>i.k===k);return{k,n:nice(L[L.length-1].n),g:L[0].g,...r,L}}).filter(p=>!(typeof y47Non==='function'&&y47Non(p.n)));
 const line=(p,extra)=>`<div class="bl"><span>${esc(p.n)}</span><span>${extra}</span><small>${esc(pgLbl(p.g))} · ${p.q} stuk${p.q===1?'':'s'} · gemiddeld ${esc(f2(p.v/p.q))} per stuk</small></div>`;
 $('bTop').innerHTML=prods.filter(p=>p.v>0).sort((a,b)=>b.v-a.v).slice(0,15).map(p=>line(p,esc(f2(p.v)))).join('')||'<p class="mut">Niets.</p>';
 $('bFreq').innerHTML=prods.filter(p=>p.v>0).sort((a,b)=>b.ids.size-a.ids.size||b.q-a.q).slice(0,15).map(p=>line(p,`${p.ids.size}× · ${esc(f2(p.v))}`)).join('')||'<p class="mut">Niets.</p>';
 const pe=prods.filter(p=>p.ids.size>=3).map(p=>{const L=[...p.L].filter(i=>i.a>0).sort((a,b)=>a.d<b.d?-1:1);if(L.length<3)return null;const u=i=>i.a/i.q,f0=u(L[0]),l0=u(L[L.length-1]);return{...p,f0,l0,ch:f0?(l0-f0)/f0*100:0,mn:Math.min(...L.map(u)),mx:Math.max(...L.map(u))}}).filter(Boolean).sort((a,b)=>Math.abs(b.ch)-Math.abs(a.ch)).slice(0,15);
 $('bPrice').innerHTML=pe.map(p=>`<div class="bl"><span>${esc(p.n)}</span><span class="${p.ch>0.5?'up':p.ch<-0.5?'down':''}">${p.ch>0?'+':''}${Math.round(p.ch)}%</span><small>${esc(f2(p.f0))} → ${esc(f2(p.l0))} per stuk · laagste ${esc(f2(p.mn))}, hoogste ${esc(f2(p.mx))}</small></div>`).join('')||'<p class="mut" style="font-size:14px">Nog te weinig herhaalaankopen.</p>';
 const ms=[...new Set(I.map(i=>i.d.slice(0,7)))].sort(),fams=Object.keys(PGF).filter(f=>I.some(i=>i.f===f));
 $('bMon').innerHTML=`<tr><th>Maand</th>${fams.map(f=>`<th style="text-align:right">${esc(PGF[f])}</th>`).join('')}<th style="text-align:right">Totaal</th></tr>`+ms.map(m=>{const M=I.filter(i=>i.d.startsWith(m));return`<tr><td>${esc(mLbl(m,{month:'short',year:'numeric'}))}</td>${fams.map(f=>`<td style="text-align:right">${esc(f2(sum(M.filter(i=>i.f===f),i=>i.a)))}</td>`).join('')}<td style="text-align:right"><b>${esc(f2(sum(M,i=>i.a)))}</b></td></tr>`}).join('');
 const unc=[...new Map(ALL.filter(i=>!i.g).map(i=>[i.k,i])).values()];$('bUncC').hidden=!unc.length;
 const opts='<option value="">— kies —</option>'+Object.entries(PGF).map(([f,l])=>`<optgroup label="${esc(l)}">${PG.filter(p=>p[2]===f).map(p=>`<option value="${p[0]}">${esc(p[1])}</option>`).join('')}</optgroup>`).join('');
 $('bUnc').innerHTML=unc.slice(0,80).map(i=>`<div class="unc"><span>${esc(nice(i.n))} <small class="mut">· ${esc(i.shop)}</small></span><select data-pgk="${esc(i.k)}" aria-label="Productgroep voor ${esc(i.n)}">${opts}</select></div>`).join('')+(unc.length>80?`<p class="mut" style="font-size:13px">en nog ${unc.length-80}.</p>`:'');
 const q=$('bQ').value.trim().toLowerCase(),A=I.filter(i=>!q||i.n.toLowerCase().includes(q)||i.shop.toLowerCase().includes(q)||pgLbl(i.g).toLowerCase().includes(q)).sort((a,b)=>a.d<b.d?1:-1);
 $('bAll').innerHTML='<tr><th>Datum</th><th>Artikel</th><th>Groep</th><th>Winkel</th><th style="text-align:right">Bedrag</th></tr>'+A.slice(0,300).map(i=>`<tr data-tx="${i.id}"><td>${esc(dLbl(i.d))}</td><td>${esc(nice(i.n))}${i.q>1?` <small class="mut">×${i.q}</small>`:''}</td><td>${esc(pgLbl(i.g))}</td><td>${esc(i.shop)}</td><td style="text-align:right">${esc(f2(i.a))}</td></tr>`).join('')+(A.length>300?`<tr><td colspan="5" class="mut">en nog ${A.length-300} artikelen; verfijn je zoekopdracht of exporteer.</td></tr>`:'');
 window.__bonI=A}
['bP','bFrom','bTo'].forEach(id=>$(id).addEventListener('change',()=>rBon()));
$('bS').addEventListener('change',()=>{bonState.s=$('bS').value;rBon()});$('bG').addEventListener('change',()=>{bonState.g=$('bG').value;rBon()});$('bQ').addEventListener('input',()=>rBon());
$('v-bonnetjes').addEventListener('click',e=>{const g=e.target.closest('[data-bg]'),s=e.target.closest('[data-bs]');if(g){bonState.g=bonState.g===g.dataset.bg?'':g.dataset.bg;rBon()}else if(s){bonState.s=bonState.s===s.dataset.bs?'':s.dataset.bs;rBon()}});
$('bUnc').addEventListener('change',e=>{const k=e.target.dataset.pgk;if(k==null||!e.target.value)return;S.cfg.pg=S.cfg.pg||{};S.cfg.pg[k]=e.target.value;mark('cfg');toast(`${pgLbl(e.target.value)} onthouden`);rBon()});
$('bAi').onclick=async()=>{const[from,to]=bonRange();const U=[...new Set(bonItems('1900-01-01','2999-12-31').filter(i=>!i.g).map(i=>i.n))].slice(0,150);if(!U.length)return;
 try{const r=await askJSON(`Deel deze artikelen van Belgische kassabonnetjes in bij één productgroep. Groepen (gebruik de code):\n${PG.map(p=>p[0]+' = '+p[1]).join('\n')}\nGeef een JSON-lijst: [{"naam":"exact zoals hieronder","groep":"code"}]\n\n${U.join('\n')}`);let n=0;S.cfg.pg=S.cfg.pg||{};(Array.isArray(r)?r:[]).forEach(o=>{if(o&&PG.some(p=>p[0]===o.groep)&&o.naam){S.cfg.pg[pgKey(o.naam)]=o.groep;n++}});if(n){mark('cfg');toast(`${n} artikelen ingedeeld`)}rBon()}catch(e){if(e?.code!=='cancelled')toast('Indelen lukte niet: '+(e?.message||''))}};
$('bCsv').onclick=()=>{const A=window.__bonI||[];const q=v=>{v=String(v??'');return/[;"\n]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v};const rows=[['Datum','Winkel','Artikel','Aantal','Bedrag','Productgroep','Soort'],...A.map(i=>[i.d,i.shop,i.n,i.q,String(i.a).replace('.',','),pgLbl(i.g),PGF[i.f]||''])];dl('bonnetjes-'+today()+'.csv','\uFEFF'+rows.map(r=>r.map(q).join(';')).join('\n'))};

