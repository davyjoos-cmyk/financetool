/* ---------- loopbaanoverzicht en jaaruittreksel van de Rijksdienst/Federale Pensioendienst ---------- */
const X35AMT='(\\d{1,3}(?:[ \\u00a0\\u202f.]\\d{3})*,\\d{2})';
const x35N=s=>+String(s).replace(/[ \u00a0\u202f.]/g,'').replace(',','.');
function x35Is(L){const T=(typeof x17Txt==='function'?x17Txt(L):(L||[]).join('\n')).slice(0,20000);return/rijksdienst voor pensioenen|federale pensioendienst|mypension/i.test(T)&&/(loopbaanoverzicht|jaaruittreksel|overzicht van uw loopbaan)/i.test(T)&&/loon\s+in\s+euro|bron\s+van\s+gegevens|loon in\s*$|maatpersoon|dagen\s+inactiviteit/im.test(T)}
function x35Parse(L){const T=typeof x17Txt==='function'?x17Txt(L):(L||[]).join('\n');const ls=T.split('\n').map(l=>l.replace(/\s+/g,' ').trim()).filter(Boolean);
 const asOf=(T.match(/tot 31 december ((?:19|20)\d{2})/i)||T.match(/jaaruittreksel ((?:19|20)\d{2})/i)||[])[1]||'';const dt=(T.match(/\b(\d{2})\.(\d{2})\.((?:19|20)\d{2})\b/)||[]);
 const H='werknemer|arbeider|bediende|premie|contractueel|ambtenaar|leerling|student|uitzendkracht|huisarbeider|seizoen\\w*';
 /* loopbaanoverzicht: Jaar Hoedanigheid Loon Arbeidsdagen Dagen-inactiviteit Arbeidstijd */
 const rows=[];const reY=new RegExp(`^((?:19|20)\\d{2}) (${H})\\b(.*)$`,'i');
 ls.forEach(l=>{const m=l.match(reY);if(!m)return;let rest=m[3].trim();const tijd=(rest.match(/(\d+(?:,\d+)?\/\d+(?:,\d+)?)\s*$/)||[])[1]||'';if(tijd)rest=rest.slice(0,rest.lastIndexOf(tijd)).trim();
  const am=rest.match(new RegExp('^'+X35AMT));let loon=0;if(am){loon=x35N(am[1]);rest=rest.slice(am[0].length).trim()}const ints=(rest.match(/\b\d+\b/g)||[]).map(Number);
  let dagen=0,inact=0;if(!loon&&ints.length===1)inact=ints[0];else{dagen=ints[0]||0;inact=ints[1]||0}rows.push({j:m[1],h:m[2],loon,dagen,inact,tijd})});
 /* jaaruittreksel: Bron (werkgever) Hoedanigheid Loon ... en legende "code = NAAM" */
 const leg={};ls.forEach(l=>{const m=l.match(/^([\d-]{5,}|RJV|RSZ\w*)\s*=\s*(.+)$/i);if(m)leg[m[1]]=m[2].trim()});
 const yr=[];const reB=new RegExp(`^([\\d]{4,}-\\d{2}|RJV)\\s+(?:(${H})\\s+)?${X35AMT}(.*)$`,'i');ls.forEach(l=>{const m=l.match(reB);if(!m)return;let rest=m[4].trim();/* hoedanigheid staat vaak achteraan ('Werknemer', 'Premie') */const hm=rest.match(new RegExp(`\\b(${H})\\s*$`,'i'));let h=m[2]||'';if(hm){h=h||hm[1];rest=rest.slice(0,hm.index).trim()}
  /* uren met een maatpersoon ('296,5 38') omrekenen naar dagen in de zesdagenweek; anders zijn het dagen, eventueel gevolgd door dagen inactiviteit */const nums=(rest.match(/\d+(?:,\d+)?/g)||[]);let dagen=0,uren=0,inact=0;
  if(nums.length>=2&&/,/.test(nums[0])||nums.length>=2&&+nums[1].replace(',','.')>=20&&+nums[1].replace(',','.')<=40&&+nums[0].replace(',','.')>313){uren=+nums[0].replace(',','.');const mp=+nums[1].replace(',','.');dagen=mp?Math.round(uren/mp*6):0;inact=+(nums[2]||0)}else{dagen=+(nums[0]||0);inact=+(nums[1]||0)}
  yr.push({wg:leg[m[1]]||m[1],code:m[1],h,loon:x35N(m[3]),dagen,...(uren?{uren}:{}),...(inact?{inact}:{})})});
 return{asOf,dt:dt[3]?`${dt[3]}-${dt[2]}-${dt[1]}`:'',rows,yr,jy:(T.match(/jaaruittreksel ((?:19|20)\d{2})/i)||[])[1]||''}}
function x35Save(o){if(!o.rows.length&&!o.yr.length)return null;const C=S.cfg.career=S.cfg.career||{rows:[],yrs:{}};const before=JSON.stringify([C.rows,C.yrs]);
 if(o.rows.length){const ys=new Set(o.rows.map(r=>r.j));C.rows=C.rows.filter(r=>!ys.has(r.j)).concat(o.rows).sort((a,b)=>a.j<b.j?-1:1)}
 if(o.yr.length&&o.jy)C.yrs[o.jy]=o.yr;C.asOf=String(Math.max(+C.asOf||0,+o.asOf||0)||'');C.upd=o.dt||today();const dup=before===JSON.stringify([C.rows,C.yrs]);mark('cfg');return{dup,n:new Set(o.rows.map(r=>r.j)).size,jy:o.jy}}
async function x35Try(file){if(!(/\.pdf$/i.test(file.name||'')||file.type==='application/pdf'))return null;let L=null;try{L=await pdfLines(await file.arrayBuffer())}catch(e){return null}if(!x35Is(L))return null;const r=x35Save(x35Parse(L));
 if(!r)return{msg:'Dit pensioenoverzicht herkende ik, maar ik vond er geen jaren in.'};return{msg:r.dup?'Dit loopbaanoverzicht stond er al.':`Loopbaanoverzicht van de pensioendienst ingelezen${r.n?`: ${r.n} jaren`:''}${r.jy?` (jaaruittreksel ${r.jy} met werkgevers)`:''}. Je vindt het bij Loon › Loopbaan.`}}
{const _op=onPdf;onPdf=async function(file){const x=await x35Try(file);if(!x)return _op.apply(this,arguments);try{$('impMsg').textContent=x.msg}catch(e){}toast(x.msg);try{renderAll()}catch(e){}}}
{const _ft=fileToTx;fileToTx=async function(file){const x=await x35Try(file);if(!x)return _ft.apply(this,arguments);toast(x.msg);return{tx:[],note:'loopbaan'}}}
function x35Card(){const C=S.cfg.career;if(!C||!C.rows||!C.rows.length)return'';const Y={};C.rows.forEach(r=>{const y=Y[r.j]=Y[r.j]||{loon:0,dagen:0,inact:0,n:0};y.loon+=r.loon;y.dagen+=r.dagen;y.inact+=r.inact;y.n++});const ys=Object.keys(Y).sort();
 const full=ys.filter(y=>Y[y].dagen+Y[y].inact>=312*0.9).length,max=Math.max(...ys.map(y=>Y[y].loon))||1;const tot=sum(ys,y=>Y[y].loon),days=sum(ys,y=>Y[y].dagen);
 const last=C.yrs&&Object.keys(C.yrs).sort().pop();
 return x2Card('📜 Loopbaan (pensioendienst)',`<div class="kpis">${xk([['Jaren',String(ys.length),`${ys[0]}–${ys[ys.length-1]}`],['Volledige jaren',String(full),'≥ 90% van 312 dagen'],['Arbeidsdagen',days.toLocaleString('nl-BE'),'zesdagenweek']])}</div>
 <div class="scroll"><table class="pv" style="width:100%"><tr><th>Jaar</th><th style="text-align:right">Loon</th><th style="text-align:right">Dagen</th><th style="text-align:right">Inactief</th><th></th></tr>${ys.map(y=>`<tr><td>${y}${Y[y].n>1?` <small class="mut">${Y[y].n}×</small>`:''}</td><td style="text-align:right;white-space:nowrap">${esc(f2(Y[y].loon))}</td><td style="text-align:right">${Y[y].dagen||''}</td><td style="text-align:right">${Y[y].inact||''}</td><td style="width:30%"><span style="display:block;height:6px;border-radius:3px;background:var(--sky);width:${Math.round(Y[y].loon/max*100)}%"></span></td></tr>`).join('')}<tr><td><b>Totaal</b></td><td style="text-align:right;white-space:nowrap"><b>${esc(f2(tot))}</b></td><td style="text-align:right"><b>${days}</b></td><td></td><td></td></tr></table></div>
 ${last?`<details style="margin-top:8px"><summary>Werkgevers in ${last}</summary>${C.yrs[last].map(r=>`<div class="bl"><span>${esc(r.wg)}${r.h?` <small class="mut">${esc(r.h)}</small>`:''}</span><span>${esc(f2(r.loon))}${r.dagen?` · ${r.dagen} d`:''}</span></div>`).join('')}</details>`:''}
 <p class="mut" style="font-size:12px;margin:8px 0 0">Brutoloon waarop sociale bijdragen betaald werden, volgens je overzicht${C.asOf?` tot ${C.asOf}`:''}. Een recenter overzicht of jaaruittreksel van mypension.be vult de jaren aan.</p>`)}
x3W('loon',()=>{const el=x2Box('loon','x35L');if(el)el.innerHTML=x35Card()});
Object.assign(window.__mf,{x35Is,x35Parse,x35Save});
