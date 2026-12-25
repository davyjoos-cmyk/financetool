/* ---------- opschonen in één keer: onduidelijke namen achter elkaar, niets automatisch opslaan ---------- */
function x27Items(){const Q=clUnclear();const out=[];Q.forEach(g=>g.L.forEach(t=>out.push({g,t})));return out.sort((a,b)=>a.t.d<b.t.d?1:-1)}
function x27Sug(it){const{g,t}=it;if(g.sug)return{v:g.sug,src:'🏦 naam van de begunstigde of tegenpartij',all:true};
 try{const C=typeof x21Cands==='function'?x21Cands(t):[];const v=C.find(c=>x21Name(c));if(v){const tm=new Date(v.s).toTimeString().slice(0,5);return{v:x21Name(v),src:`📍 uit je tijdlijn: ${v.q==='tijd'?'op dat moment':'die dag'} om ${tm} bij ${x21Name(v)}`,all:false}}}catch(e){}
 try{const E=typeof x23For==='function'?x23For(t):[];if(E.length){const e=E[0];return{v:String(e.t).slice(0,60),src:`📅 uit je agenda: ${e.t}${e.l?' ('+e.l+')':''}`,all:false}}}catch(e){}
 return{v:'',src:'Geen voorstel gevonden: vul zelf een naam in of sla over.',all:false}}
let x27S=null;
async function x27Open(){try{if(typeof x21Load==='function')await x21Load()}catch(e){}try{if(typeof x23Load==='function')await x23Load()}catch(e){}
 const L=x27Items();if(!L.length){toast('Geen onduidelijke namen meer ✓');return}x27S={L,i:0,ok:0,skip:0,ms:new Set()};x27Show()}
function x27Close(msg){$('x27W')?.remove();const s=x27S;x27S=null;if(s&&s.ms.size)mark(...s.ms);try{renderAll()}catch(e){}if(msg)toast(msg)}
function x27Show(){const s=x27S;if(!s)return;while(s.i<s.L.length&&s.L[s.i].t.nmTouched)s.i++;
 if(s.i>=s.L.length){x27Close(`Klaar: ${s.ok} bewaard, ${s.skip} overgeslagen`);return}
 const it=s.L[s.i],t=it.t,sg=x27Sug(it),others=it.g.L.filter(x=>x!==t&&!x.nmTouched).length;
 let w=$('x27W');if(!w){w=document.createElement('div');w.id='x27W';w.setAttribute('role','dialog');w.setAttribute('aria-modal','true');w.style.cssText='position:fixed;inset:0;z-index:9999;background:rgba(0,0,0,.45);display:flex;align-items:flex-end;justify-content:center';document.body.appendChild(w)}
 const ac=(S.acc||[]).find(a=>a.id===t.ac);
 w.innerHTML=`<div class="card" style="width:100%;max-width:560px;max-height:90vh;overflow:auto;border-radius:18px 18px 0 0;margin:0">
  <div style="display:flex;justify-content:space-between;align-items:center"><b>Namen nakijken</b><span class="mut" style="font-size:13px">${s.i+1} van ${s.L.length}</span></div>
  ${x9Bar(s.i,s.L.length)}
  <p style="margin:10px 0 2px"><b>${esc(titleOf(t))}</b></p>
  <p class="mut" style="margin:0;font-size:14px">${esc(dLbl(t.d))} · ${esc(f2(+t.a))}${ac?' · '+esc(ac.n||''):''}${it.g.why?' · '+esc(it.g.why):''}</p>
  ${t.x&&t.x['Mededeling']?`<p class="mut" style="margin:4px 0 0;font-size:13px">${esc(String(t.x['Mededeling']).slice(0,120))}</p>`:''}
  <p style="margin:10px 0 4px;font-size:14px">${esc(sg.src)}</p>
  <input id="x27N" value="${esc(sg.v)}" placeholder="Nieuwe naam" aria-label="Nieuwe naam">
  ${others?`<label class="mut" style="font-size:13px;display:flex;gap:6px;align-items:center;margin-top:6px"><input type="checkbox" id="x27A" ${sg.all?'checked':''} style="width:16px;height:16px;min-height:16px"> ook voor de ${others} andere met dezelfde naam</label>`:''}
  <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:12px"><button class="btn" id="x27Ok">Bewaren</button><button class="btn ghost" id="x27Ed">Aanpassen</button><button class="btn ghost" id="x27Sk">Overslaan</button><button class="lnk" id="x27Q">Stoppen</button></div></div>`;
 $('x27Ok').onclick=()=>{const v=$('x27N').value.trim();if(!v){toast('Vul een naam in of kies Overslaan');return}const L=$('x27A')?.checked?it.g.L.filter(x=>!x.nmTouched):[t];
  L.forEach(x=>{if(!x.on)x.on=x.n;x.n=v;x.nmTouched=1;if(x.x&&x.x['Tegenpartij']&&clBad(x.x['Tegenpartij']))x.x['Tegenpartij']=v;s.ms.add('tx-'+x.d.slice(0,7))});s.ok+=L.length;s.i++;x27Show()};
 $('x27Sk').onclick=()=>{s.skip++;s.i++;x27Show()};
 $('x27Ed').onclick=()=>{const id=t.id;x27Close();location.hash='verrichtingen';setTimeout(()=>{editTx(id);openSheet(true)},200)};
 $('x27Q').onclick=()=>x27Close(s.ok?`${s.ok} bewaard`:'');
 setTimeout(()=>$('x27N')?.focus(),30)}
{const _rc=rClean;rClean=function(){_rc.apply(this,arguments);try{x27Btn()}catch(e){console.warn(e)}}}
function x27Btn(){const h=[...document.querySelectorAll('#clBody h3')].find(e=>/Onduidelijke namen/.test(e.textContent));if(!h||$('x27Go'))return;const n=clUnclear().reduce((a,g)=>a+g.L.length,0);if(!n)return;
 const b=document.createElement('button');b.id='x27Go';b.className='btn';b.style.cssText='margin:4px 0 8px';b.textContent=`Alles in één keer nakijken (${n})`;b.onclick=x27Open;h.after(b)}
Object.assign(window.__mf,{x27Open,x27Items,x27Sug});
x3W('opschonen',()=>x27Btn());
