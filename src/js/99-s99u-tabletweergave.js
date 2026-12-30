/* ---------- tabletweergave: menu links, twee kolommen, lijst met zijpaneel; liggend en staand ----------
   tb = tablet, tbL = liggend (breed menu + vast zijpaneel), tbP = staand (smal menu, paneel als je iets opent).
   Er wordt naar het scherm zelf gekeken en niet naar de hoogte van het venster, zodat het toetsenbord niets doet verspringen. */
{const st=document.createElement('style');st.textContent=`
body.tb{--tbR:86px;--tbW:380px;padding-left:var(--tbR)}
body.tbL{--tbR:206px;--tbW:400px}
html:has(body.tb){scroll-padding-top:64px}
body.tb .wrap{max-width:none}
body.tb main{max-width:1500px;margin:0 auto;padding-bottom:40px}
body.tb .view{padding:14px 0}
body.tb .fab{display:none}
/* kop: één smalle balk die blijft staan */
body.tb header.wrap{position:sticky;top:0;z-index:7;background:var(--bg);display:flex;align-items:center;justify-content:space-between;gap:12px;padding-top:6px;padding-bottom:6px;min-height:56px;box-sizing:border-box;border-bottom:1px solid var(--line)}
body.tb header.wrap h1{display:none}
body.tb header.wrap #sync{order:-1;min-width:0;margin:0}
body.tb header.wrap .x6hb{width:44px;min-height:44px}
body.tb header.wrap .mon button{min-width:44px;min-height:44px}
/* menu links */
body.tb nav#mainNav{position:fixed;left:0;top:0;bottom:0;right:auto;width:var(--tbR);border:0;border-right:1px solid var(--line);overflow-y:auto;z-index:9;box-sizing:border-box;padding-top:env(safe-area-inset-top);scrollbar-width:none}
body.tbP #tabs{flex-direction:column;padding:8px 4px;gap:6px}
body.tbP #tabs a{flex:none;flex-direction:column;gap:4px;padding:10px 2px;font-size:12px;border:0;border-left:3px solid transparent;border-radius:0 10px 10px 0;min-height:60px;justify-content:center;align-items:center}
body.tbP #tabs a[aria-current]{border-color:var(--pink);background:var(--bg2)}
body.tbP #tabs .navadd{display:flex;order:-1;align-items:center;justify-content:center;align-self:center;flex:none;width:56px;height:56px;margin:0 0 8px;border:0;border-radius:18px;background:var(--pink);color:#fff;font-size:30px;line-height:1;cursor:pointer}
body.tbP .subnav{top:56px}
body.tbL #tabs,body.tbL .subnav{display:none!important}
#tbN{display:none}
body.tbL #tbN{display:flex;flex-direction:column;min-height:100%;box-sizing:border-box;padding:8px}
#tbN button{flex:none;min-height:48px;border:0;border-radius:14px;background:var(--pink);color:#fff;font:inherit;font-weight:700;margin-bottom:8px;cursor:pointer}
#tbN a{flex:1 1 auto;min-height:36px;max-height:46px;box-sizing:border-box;padding:4px 10px;border:0;border-left:3px solid transparent;border-radius:0 10px 10px 0;gap:10px;font-size:15px}
#tbN a svg{width:18px;height:18px}
#tbN a.tbS{padding-left:41px}
#tbN a[aria-current]{background:var(--bg2);border-color:var(--pink);color:var(--ink);font-weight:600}
#tbN i{flex:none;height:1px;background:var(--line);margin:4px 6px}
/* kaartjes in twee kolommen; titels, tabellen en formulieren over de volle breedte */
body.tb .view:not(#v-verrichtingen):not(#v-instellingen),body.tb #v-instellingen .x6gb{column-count:2;column-gap:14px}
body.tb .view:not(#v-verrichtingen):not(#v-instellingen) .card,body.tb #v-instellingen .x6gb .card{break-inside:avoid;display:flow-root;width:100%;box-sizing:border-box;margin:0 0 14px!important}
body.tb .view:not(#v-verrichtingen):not(#v-instellingen) .card .card{margin:8px 0!important}
body.tb .kpis b{font-size:26px}
body.tb .card .pos{grid-template-columns:minmax(0,1fr) minmax(0,1fr)}body.tb .card .pos>*{overflow-wrap:anywhere;white-space:normal}
body.tb .card .scroll{max-width:100%}
body.tb .view:not(#v-verrichtingen):not(#v-instellingen)>*:not(.card):not(:has(.card)):not(:empty),body.tb .view>#ckW,body.tb #v-budget details.card,body.tb .view>.tbA{column-span:all}
body.tb .grid{display:contents}
body.tb .hero{font-size:34px;margin:4px 0 10px}
body.tb .sh{flex-wrap:nowrap;margin-bottom:12px}body.tb .sh .tot{flex:none}
body.tb #v-verrichtingen>.sh p{display:none}
body.tb #ckp [style*="space-between"]{gap:10px}
/* overzicht: kerncijfers naast elkaar */
body.tb #ckp{column-count:2;column-gap:28px}
body.tbL #ckp{column-count:3}
body.tb #ckp>div:first-child{column-span:all;grid-template-columns:repeat(4,minmax(0,1fr))!important;margin-bottom:6px}
body.tb #ckp>h4{break-after:avoid}body.tb #ckp>div,body.tb #ckp>p{break-inside:avoid}
/* zijpaneel */
body.tbO main,body.tbO header.wrap,body.tbO .subnav{margin-right:var(--tbW)}
body.tbO{overflow:auto!important}
body.tbO #sheet{inset:0 auto 0 calc(100vw - var(--tbW));width:var(--tbW);z-index:20;align-items:stretch}
body.tbO #sheet .sheet-bg,body.tbO #sheet .grab{display:none}
body.tbO #sheet>.sheet-b{height:100%;max-height:none;border-radius:0;box-shadow:none;border-left:1px solid var(--line);animation:none;box-sizing:border-box;padding-bottom:0}
body.tbO #sheet .sh-top{position:sticky;top:-6px;z-index:3;background:var(--bg);padding:4px 0}
body.tbO #txForm>.btns:last-of-type{grid-column:1/-1;position:sticky;bottom:0;z-index:3;background:var(--bg);padding:10px 0 14px;border-top:1px solid var(--line);display:flex;flex-wrap:wrap;gap:8px}
body.tbO #txForm #fSave{flex:1 1 120px}body.tbO #txForm #fGem{order:9}
body.tbP.tbO header.wrap #sync{display:none}body.tbP.tbO header.wrap .top,body.tbP.tbO header.wrap .top>div{flex-wrap:nowrap!important}
#tbNx{display:none;margin-left:auto}
body.tbO #tbNx:not([hidden]){display:flex;gap:4px}
#tbNx button{width:44px;height:44px;border:1px solid var(--line);border-radius:12px;background:var(--bg2);color:var(--ink);font-size:22px;line-height:1;cursor:pointer}
#tbNx button:disabled{opacity:.35}
body.tb #txList tr.tbC>td{background:var(--bg3)}
#tbI{display:none}
body.tbO #tbI{display:block;position:fixed;top:0;right:0;bottom:0;width:var(--tbW);box-sizing:border-box;overflow:auto;padding:16px;border-left:1px solid var(--line);background:var(--bg);z-index:8}
#tbI .tbR{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:4px 10px;width:100%;text-align:left;font:inherit;color:inherit;background:none;border:0;border-top:1px solid var(--line);padding:9px 4px;min-height:48px;cursor:pointer;align-items:center}
#tbI .tbR .tr{grid-column:1/-1;height:6px;border-radius:3px;background:var(--bg3);overflow:hidden}#tbI .tbR .tr i{display:block;height:100%;background:var(--c,var(--sky))}
/* details van een verrichting en lijsten: rechts, de rest blijft bruikbaar */
body.tb #x32W.tbW{background:none!important;pointer-events:none;align-items:stretch!important;justify-content:flex-end!important}
body.tb #x32W.tbW>.card{pointer-events:auto;width:440px!important;max-width:calc(100vw - var(--tbR) - 40px)!important;max-height:none!important;border-radius:0!important;border-left:1px solid var(--line);box-shadow:-10px 0 34px #0008;box-sizing:border-box}
body.tb #x32W:not(.tbW){align-items:center!important}body.tb #x32W:not(.tbW)>.card{border-radius:18px!important}
body.tb #toast{left:calc(50% + var(--tbR)/2);bottom:20px;z-index:30}body.tbO #toast{left:calc(50% + (var(--tbR) - var(--tbW))/2);max-width:calc(100vw - var(--tbR) - var(--tbW) - 24px)}
body.shareMode.tb{padding-left:0}
body.tb #nvBackB{left:calc(var(--tbR) + 14px)!important;bottom:20px!important}
body.tbO #txForm>.btns .btn{padding-left:12px;padding-right:12px}`;document.head.appendChild(st)}
const tbIs=()=>Math.min(screen.width,screen.height)>=560&&innerWidth>=761,tbLs=()=>tbIs()&&innerWidth>=1000;
/* ---- menu ---- */
{const n=document.createElement('div');n.id='tbN';$('mainNav').appendChild(n);n.addEventListener('click',e=>{if(e.target.closest('#tbAdd'))newTx()})}
function tbNav(){const n=$('tbN');if(!tbLs())return;n.innerHTML='<button type="button" id="tbAdd">+ Verrichting</button>'+NAVG.map(([k,l,vs,ic],gi)=>{const svg=`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${ic}"/></svg>`;
 return(gi>1?'<i></i>':'')+vs.map((v,i)=>`<a href="#${v}"${v===view?' aria-current="page"':''}${!i&&k!=='meer'?'':' class="tbS"'}>${!i&&k!=='meer'?svg:''}<span>${esc(vLbl(v))}</span></a>`).join('')}).join('')}
/* ---- lijst links, bewerken rechts ---- */
const tbOpen=()=>{const s=$('sheet');return!!s&&!s.hidden};
function tbSide(){const B=document.body.classList,on=tbIs(),ls=tbLs();B.toggle('tb',on);B.toggle('tbL',ls);B.toggle('tbP',on&&!ls);B.toggle('tbO',on&&view==='verrichtingen'&&!B.contains('shareMode')&&(ls||tbOpen()));tbMark()}
const tbRows=()=>[...document.querySelectorAll('#txList [data-tx]')].filter(r=>!r.hidden&&r.offsetParent);
{const d=document.createElement('div');d.id='tbNx';d.innerHTML='<button type="button" data-tbn="-1" aria-label="Vorige verrichting">‹</button><button type="button" data-tbn="1" aria-label="Volgende verrichting">›</button>';$('shX').before(d);const i=document.createElement('aside');i.id='tbI';i.setAttribute('aria-label','Samenvatting van de lijst');document.body.appendChild(i)}
function tbMark(){const id=tbOpen()?editId:null;document.querySelectorAll('#txList tr.tbC').forEach(r=>{if(r.dataset.tx!==id)r.classList.remove('tbC')});const R=document.body.classList.contains('tbO')&&id?tbRows():[],i=R.findIndex(r=>r.dataset.tx===id);$('tbNx').hidden=i<0;if(i<0)return;R[i].classList.add('tbC');const[a,b]=$('tbNx').children;a.disabled=i===0;b.disabled=i===R.length-1}
/* niets kwijtraken als je op een andere regel tikt terwijl je aan het wijzigen was */
const tbForm=()=>JSON.stringify([[...document.querySelectorAll('#txForm input:not([type=file]),#txForm select,#txForm textarea')].map(e=>e.type==='checkbox'?e.checked:e.value),[...document.querySelectorAll('#txType [aria-pressed]')].map(b=>b.getAttribute('aria-pressed'))]);
let tbBase='',tbT=0;
{const _e=editTx;editTx=function(){const r=_e.apply(this,arguments);tbBase=tbForm();clearTimeout(tbT);tbT=setTimeout(()=>{if(!tbTouched)tbBase=tbForm()},250);tbTouched=false;tbSide();const b=document.querySelector('#sheet>.sheet-b');if(b&&document.body.classList.contains('tbO'))b.scrollTop=0;return r}}
let tbTouched=false;['input','change','click'].forEach(k=>$('sheet').addEventListener(k,e=>{if(!e.target.closest('#tbNx'))tbTouched=true},true));
const tbDirty=()=>tbOpen()&&tbTouched&&(editId?tbForm()!==tbBase:!!$('fA').value.trim());
function tbTo(id){const go=()=>{editTx(id);const r=document.querySelector(`#txList [data-tx="${CSS.escape(id)}"]`);if(r){const q=r.getBoundingClientRect();if(q.top<70||q.bottom>innerHeight-20)r.scrollIntoView({block:'center'})}};if(!tbDirty()){go();return}
 x32Sheet('Eerst bewaren?','<p style="margin:0">Je hebt deze verrichting gewijzigd, maar nog niet bewaard.</p>',[['tbY','Bewaren'],['tbNo','Niet bewaren','ghost'],['tbB','Terug','ghost']]);
 $('tbB').onclick=x32Close;$('tbNo').onclick=()=>{x32Close();resetForm();go()};$('tbY').onclick=()=>{x32Close();$('fSave').click();setTimeout(()=>{if(!tbOpen()&&!$('x32W'))go()},350)}}
document.addEventListener('click',e=>{const T=e.target;if(!T.closest||!document.body.classList.contains('tbO'))return;const n=T.closest('[data-tbn]');if(n){e.preventDefault();const R=tbRows(),i=R.findIndex(r=>r.dataset.tx===editId),r=R[i+ +n.dataset.tbn];if(r)tbTo(r.dataset.tx);return}
 const r=T.closest('#txList [data-tx]');if(!r||!tbOpen()||r.dataset.x6lp||T.closest('button,a,input,select'))return;if(tbDirty()&&r.dataset.tx!==editId){e.preventDefault();e.stopPropagation();tbTo(r.dataset.tx)}},true);
new MutationObserver(tbSide).observe($('sheet'),{attributes:true,attributeFilter:['hidden']});
/* ---- samenvatting naast de lijst (liggend) ---- */
function tbInfo(){const el=$('tbI');if(!el||view!=='verrichtingen'||!tbLs())return;const M=new Map(S.tx.map(t=>[t.id,t])),L=tbRows().map(r=>M.get(r.dataset.tx)).filter(Boolean),top=id=>{let c=cat(id),g=0;while(c&&c.p&&g++<5)c=cat(c.p);return c?c.id:id||''},G={};let inn=0,uit=0;
 const add=(c,a)=>{const k=top(c);const g=G[k]||(G[k]={a:0,n:0});g.a-=a;g.n++};
 L.forEach(t=>{if(t.c==='tr'||t.c==='set')return;if(+t.a>0)inn+=+t.a;else uit-=+t.a;if(+t.a<0){if(t.sp&&t.sp.length){const sg=t.sp.reduce((s,x)=>s+Math.abs(+x.a||0),0);t.sp.forEach(x=>add(x.c,-Math.abs(+x.a||0)));if(-t.a-sg>.01)add(t.c,+t.a+sg)}else add(t.c,+t.a)}});
 const K=Object.entries(G).filter(([,g])=>g.a>.005).sort((a,b)=>b[1].a-a[1].a),mx=K[0]?.[1].a||1,q=$('qC').value,fil=q&&q!=='*'||$('qS').value.trim();const big=L.filter(t=>+t.a<0&&t.c!=='tr'&&t.c!=='set').sort((a,b)=>a.a-b.a).slice(0,5);
 el.innerHTML=`<h3 style="margin:0 0 4px">In deze lijst</h3><p class="mut" style="margin:0 0 10px">${nkN(L.length,'verrichting','verrichtingen')} · uit <b class="num">${f2(uit)}</b> · in <b class="num">${f2(inn)}</b></p>${fil?'<button type="button" class="btn ghost" data-tbf="*" style="min-height:44px;margin-bottom:10px">Alles tonen</button>':''}
 ${K.length?`<h4 style="margin:6px 0 4px">Uitgaven per categorie</h4>${K.slice(0,12).map(([k,g])=>`<button type="button" class="tbR" data-tbf="${esc(k||'#none')}"><span style="overflow-wrap:anywhere">${esc(cat(k)?cat(k).n:k?catName(k):'Niet ingedeeld')} <small class="mut">${g.n}×</small></span><b class="num">${f2(g.a)}</b><span class="tr"><i style="width:${Math.max(2,g.a/mx*100)}%;--c:${catCol(k)}"></i></span></button>`).join('')}`:''}
 ${big.length>1?`<h4 style="margin:18px 0 4px">Grootste uitgaven</h4>${big.map(t=>`<button type="button" class="tbR" data-tbt="${esc(t.id)}"><span style="overflow-wrap:anywhere">${esc(titleOf(t))}<br><small class="mut">${esc(dLbl(t.d))}</small></span><b class="num">${f2(-t.a)}</b></button>`).join('')}`:''}<p class="mut" style="margin:16px 0 0;font-size:14px">Tik op een verrichting om ze hier te bewerken.</p>`}
$('tbI').addEventListener('click',e=>{const b=e.target.closest('[data-tbf],[data-tbt]');if(!b)return;if(b.dataset.tbt){tbTo(b.dataset.tbt);return}const s=$('qC'),v=b.dataset.tbf;if(v==='*')$('qS').value='';if(![...s.options].some(o=>o.value===v))return;s.value=v;s.dispatchEvent(new Event('input',{bubbles:true}));s.dispatchEvent(new Event('change',{bubbles:true}))});
let tbIT=0;const tbSoon=()=>{clearTimeout(tbIT);tbIT=setTimeout(()=>{try{tbInfo();tbMark()}catch(e){console.warn(e)}},180)};
new MutationObserver(tbSoon).observe($('txList'),{childList:true,subtree:true,attributes:true,attributeFilter:['hidden','style']});
/* ---- details rechts in plaats van over het scherm ---- */
{const _x=x32Sheet;x32Sheet=function(){const w=_x.apply(this,arguments);$('x32W')?.classList.remove('tbW');return w}
 const side=f=>function(){const r=f.apply(this,arguments);if(tbIs()&&$('x32W'))$('x32W').classList.add('tbW');return r};dtOpen=side(dtOpen);dlShow=side(dlShow)}
/* ---- wisselen, draaien ---- */
{const _s=show;show=function(){const r=_s.apply(this,arguments);if($('x32W')?.classList.contains('tbW'))x32Close();tbNav();tbSide();return r};removeEventListener('hashchange',_s);addEventListener('hashchange',()=>{if($('x32W')?.classList.contains('tbW'))x32Close();tbNav();tbSide();tbSoon()})}
let tbW=innerWidth,tbRT=0;const tbTurn=()=>{clearTimeout(tbRT);tbRT=setTimeout(()=>{const was=document.body.className;tbNav();tbSide();if(Math.abs(innerWidth-tbW)<40&&was===document.body.className)return;tbW=innerWidth;/* een open formulier blijft staan zoals het is */if(!tbOpen())try{R[view]()}catch(e){}tbSoon()},150)};
addEventListener('resize',tbTurn);addEventListener('orientationchange',()=>setTimeout(tbTurn,250));
/* een kaartje dat door het in- of uitklappen naar de andere kolom gaat, blijft in beeld */
document.addEventListener('click',e=>{const h=e.target.closest&&e.target.closest('.card.nvgC>h3:first-child,.card.nvgC>h2:first-child');if(!h||!tbIs())return;const y=h.getBoundingClientRect().top;requestAnimationFrame(()=>{const q=h.getBoundingClientRect();if(q.top<60||q.top>innerHeight-60)scrollBy(0,q.top-Math.max(70,Math.min(y,innerHeight-200)))})});
tbNav();tbSide();
window.__mf&&Object.assign(window.__mf,{tbSide,tbInfo,tbTo,tbDirty,dtOpen,dlShow});
