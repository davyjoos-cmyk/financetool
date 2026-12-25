/* ---------- mail: verder terug zoeken, met voortgang en stoppen ---------- */
let x33=null;
const X33R=[[90,'Laatste 90 dagen'],[365,'Laatste jaar'],[730,'Laatste 2 jaar'],[1825,'Laatste 5 jaar'],[0,'Alles']];
function x33Html(){if(!x33)return'';const pct=x33.total?Math.min(100,Math.round(x33.done/x33.total*100)):0;const t=x33.tot;
 const got=[t.inv&&`${t.inv} factu${t.inv===1?'ur':'ren'}`,t.ord&&`${t.ord} bestelling${t.ord===1?'':'en'}`,t.vint&&`${t.vint} Vinted`,t.lot&&`${t.lot} lotto`,t.dou&&`${t.dou} douane`].filter(Boolean).join(', ');
 return`<div id="x33P" style="margin:8px 0"><div style="display:flex;justify-content:space-between;font-size:14px"><span>${x33.total?`${x33.done.toLocaleString('nl-BE')} van ${x33.total.toLocaleString('nl-BE')} mails bekeken`:'Verbinden met je mailbox…'}</span><b>${x33.total?pct+'%':''}</b></div>
  <div style="height:8px;border-radius:4px;background:var(--line);overflow:hidden;margin:6px 0" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}"><div style="height:100%;width:${x33.total?pct:4}%;background:var(--sky);transition:width .3s${x33.total?'':';animation:x33p 1.2s ease-in-out infinite alternate'}"></div></div>
  <p class="mut" style="margin:0;font-size:13px">${x33.found} mails over aankopen gevonden${got?` · verwerkt: ${got}`:''}</p><button class="btn ghost" id="x33Stop" style="margin-top:6px;min-height:36px">Stoppen</button></div>`}
function x33Paint(){const box=$('x33Box');if(box)box.innerHTML=x33Html()}
function x33Start(days,quiet){if(!x3Mail()||x3MailBusy)return;try{if(!window.Android.mailHas()){toast('Vul eerst je e-mailadres en app-wachtwoord in');return}}catch(e){return}
 x33={days,quiet:!!quiet,done:0,total:0,found:0,tot:{n:0,inv:0,ord:0,lot:0,dou:0,vint:0},t0:Date.now()};window.__x32Cap=days===0||days>365?60:days>60?25:10;x3MailBusy=true;x33Ui();try{R[view]()}catch(e){}window.Android.mailCheck(days)}
window.__mailP=(done,total,found)=>{if(!x33)return;x33.done=done;x33.total=total;x33.found=found;x33Paint()};
window.__mailB=j=>{if(!x33)return;let L=[];try{L=JSON.parse(j)}catch(e){}if(!L.length)return;let r={};try{r=x3MailIngest(L)||{}}catch(e){console.warn(e)}Object.keys(x33.tot).forEach(k=>{x33.tot[k]+=+r[k]||0});mark('cfg');x33Paint()};
{const _m=window.__mail;window.__mail=(ok,j,stopped)=>{if(!x33)return _m(ok,j);const s=x33;x33=null;x3MailBusy=false;let L=[];try{L=JSON.parse(ok?j:'[]')}catch(e){}if(!ok){_m(ok,j);return}
 if(L.length){const r=x3MailIngest(L)||{};Object.keys(s.tot).forEach(k=>{s.tot[k]+=+r[k]||0})}S.cfg.mailAt=new Date().toISOString().slice(0,16).replace('T',' ');delete S.cfg.mailErr;S.cfg.mailFar=Math.max(+S.cfg.mailFar||0,s.days===0?99999:s.days);mark('cfg');
 const t=s.tot,got=[t.inv&&`${t.inv} factu${t.inv===1?'ur':'ren'}`,t.ord&&`${t.ord} bestelling${t.ord===1?'':'en'}`,t.vint&&`${t.vint} Vinted`,t.lot&&`${t.lot} lotto`,t.dou&&`${t.dou} douane`].filter(Boolean).join(', ');
 if(!s.quiet||got)toast(`${stopped?'Gestopt':'Klaar'}: ${s.done.toLocaleString('nl-BE')} mails bekeken, ${s.found} over aankopen${got?` · nieuw: ${got}`:' · niets nieuws'}`);try{renderAll()}catch(e){}}}
/* in het mailkaartje: keuze hoe ver terug + voortgang */
function x33Ui(){const b90=$('x3Mail90');if(!b90)return;if(!$('x33Sel')){const sel=document.createElement('select');sel.id='x33Sel';sel.setAttribute('aria-label','Hoe ver terug zoeken');sel.style.cssText='width:auto;min-height:40px';const far=+S.cfg.mailFar||0;sel.innerHTML=X33R.map(([d,l])=>`<option value="${d}"${(far?(d===0?far>=99999:d>far&&d===X33R.find(x=>x[0]>far)?.[0]):d===365)?' selected':''}>${l}</option>`).join('');
  b90.textContent='Zoeken';b90.before(sel);b90.id='x33Go'}
 let box=$('x33Box');if(!box){box=document.createElement('div');box.id='x33Box';(($('x33Go')||b90).closest('.btns')||b90.parentNode).after(box)}box.innerHTML=x33Html();
 const busy=!!x33;['x33Go','x3MailNow','x33Sel'].forEach(id=>{const e=$(id);if(e)e.disabled=busy});
 const far=+S.cfg.mailFar||0;if(far&&!$('x33Far')&&!busy){const p=document.createElement('p');p.id='x33Far';p.className='mut';p.style.cssText='font-size:13px;margin:4px 0 0';p.textContent=far>=99999?'Je hele mailbox werd al eens doorzocht.':`Al eens doorzocht tot ${far>=365?Math.round(far/365)+' jaar':far+' dagen'} terug.`;box.after(p)}}
document.addEventListener('click',e=>{const t=e.target;if(t.id==='x33Go'){e.stopImmediatePropagation();const d=+($('x33Sel')||{}).value||0;if(d===0||d>=1825){if(!confirm(d===0?'Je hele mailbox doorzoeken kan enkele minuten duren. Doorgaan?':'5 jaar mail doorzoeken kan enkele minuten duren. Doorgaan?'))return}x33Start(d);return}
 if(t.id==='x33Stop'){try{window.Android.mailStop()}catch(_){}t.disabled=true;t.textContent='Stoppen…'}},true);
x3W('instellingen',x33Ui);
const _x33css=document.createElement('style');_x33css.textContent='@keyframes x33p{from{margin-left:0}to{margin-left:96%}}';document.head.appendChild(_x33css);
window.__mf.x33Start=x33Start;Object.defineProperty(window.__mf,'x33',{get:()=>x33,configurable:true});
/* ook 'Nu zoeken' en de dagelijkse controle lopen via de voortgang (de app levert resultaten nu per blok) */
{const _r=x3MailRun;x3MailRun=function(days,quiet){if(!x3Mail()||x3MailBusy)return;try{if(!window.Android.mailHas()){if(!quiet)toast('Vul eerst je e-mailadres en app-wachtwoord in');return}}catch(e){return}x33Start(days||30,quiet)}}
