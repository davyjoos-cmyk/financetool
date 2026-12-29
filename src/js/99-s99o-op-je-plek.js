/* ---------- op je plek blijven na bewerken, bevestigen of sluiten ----------
   Bij elke tik onthouden we welke regels er rond je vinger staan. Wordt het scherm daarna opnieuw getekend, dan zetten we diezelfde regels weer op dezelfde hoogte.
   Scrol je zelf, of brengt een knop je bewust ergens heen, dan doet dit niets. */
const OP={a:null,t:[],in:0};
const OP_Q='[data-tx],[data-id],[data-nk],[data-nkl],[data-dtopen],[data-dl],[data-sk],[data-x12back],[data-eng],.card>h3,.card>h2';
const opKey=e=>{for(const k of['tx','id','nk','nkl','dtopen','dl','sk','x12back','eng'])if(e.dataset[k])return k+':'+e.dataset[k];const s=nvgKey(e.textContent);return s?'h:'+s:''};
const opStop=()=>{OP.t.forEach(clearTimeout);OP.t=[]};
const opOpen=()=>!!document.querySelector('#x32W,.sheet:not([hidden])');
function opMark(el){const sec=nvgSec();if(!sec||!el||!sec.contains(el))return;const y0=el.getBoundingClientRect().top,me=el.closest(OP_Q),row=el.closest('[data-tx],.nkR,.hb,.gap,.row,li,tr');const L=[];
 sec.querySelectorAll(OP_Q).forEach(e=>{if(e===me||(row&&row.contains(e)))return;const r=e.getBoundingClientRect();if(!r.height||r.bottom<-600||r.top>innerHeight+600)return;const k=opKey(e);if(k)L.push({k,top:r.top,w:Math.abs(r.top-y0)+(r.top>y0?300:0)})});
 L.sort((a,b)=>a.w-b.w);const self=me&&opKey(me);OP.a={v:view,y:scrollY,L:L.slice(0,14),self:self?{k:self,top:me.getBoundingClientRect().top}:null}}
function opFix(){const a=OP.a,sec=nvgSec();if(!a||a.v!==view||!sec||document.body.classList.contains('sheet-open'))return;const M={};sec.querySelectorAll(OP_Q).forEach(e=>{const k=opKey(e);if(!k)return;const r=e.getBoundingClientRect();if(r.height)(M[k]=M[k]||[]).push(r.top)});
 const near=o=>M[o.k]&&M[o.k].reduce((p,q)=>Math.abs(q-o.top)<Math.abs(p-o.top)?q:p);let d=null;for(const o of[...a.L,...(a.self?[a.self]:[])]){const t=near(o);if(t!=null){d=t-o.top;break}}
 const y=d==null?a.y:scrollY+d;if(Math.abs(scrollY-y)>2){OP.in++;nvgLock=Date.now()+300;try{window.scrollTo(0,Math.max(0,y))}finally{OP.in--}}}
function opSettle(){if(!OP.a||OP.a.v!==view)return;opStop();[0,40,110,220,450,900].forEach(ms=>OP.t.push(setTimeout(opFix,ms)))}
/* een tik legt de plek vast; zelf scrollen of een ander scherm maakt ze ongeldig */
document.addEventListener('pointerdown',e=>{opStop();if(!opOpen())opMark(e.target)},true);
document.addEventListener('click',e=>{if(!opOpen()&&e.target.closest){opStop();opMark(e.target)}},true);
['touchmove','wheel'].forEach(n=>addEventListener(n,()=>{opStop();if(!opOpen())OP.a=null},{passive:true,capture:true}));
addEventListener('hashchange',()=>{opStop();OP.a=null},true);
/* springt de app bewust ergens heen, dan laten we dat zo */
{const _s=window.scrollTo;window.scrollTo=function(){if(!OP.in){opStop();OP.a=null}return _s.apply(window,arguments)}}
{const _i=Element.prototype.scrollIntoView;Element.prototype.scrollIntoView=function(){if(!OP.in&&nvgSec()?.contains(this)){opStop();OP.a=null}OP.in++;try{return _i.apply(this,arguments)}finally{OP.in--}}}
/* elke hertekening van het scherm */
const opWrap=f=>function(){const sec=nvgSec(),v=view;if(sec&&OP.a&&sec.offsetHeight>innerHeight){sec.style.minHeight=sec.offsetHeight+'px';clearTimeout(OP.mh);OP.mh=setTimeout(()=>{sec.style.minHeight=''},1300)}OP.in++;let r;try{r=f.apply(this,arguments)}finally{OP.in--}if(view===v){if(OP.a)opFix();opSettle()}return r};
renderAll=opWrap(renderAll);Object.keys(R).forEach(k=>{R[k]=opWrap(R[k])});
{const _d=nkDraw;nkDraw=function(){const r=_d.apply(this,arguments);opSettle();return r}}
{const _c=closeSheet;closeSheet=function(){OP.in++;let r;try{r=_c.apply(this,arguments)}finally{OP.in--}opSettle();return r}}
try{history.scrollRestoration='manual'}catch(e){}

/* ---------- lijsten in een venster: na een aanpassing dezelfde lijst, op dezelfde plek ---------- */
let opDl=0;const opBox=()=>document.querySelector('#x32W>.card');
DL.q.raw=()=>({...DL.raw,L:DL.raw.L.filter(t=>S.tx.includes(t))});
document.addEventListener('scroll',e=>{if(e.target===opBox()&&document.querySelector('#x32B .dlR'))DL.y=e.target.scrollTop},true);
{const _o=dlOpen;dlOpen=function(spec){opDl++;try{return _o.apply(this,arguments)}finally{opDl--}}}
{const _s=dlShow;dlShow=function(Q){const nw=!opDl;if(nw){DL.raw=Q;DL.last='raw';DL.home=null}const same=!nw&&DL.ySpec===DL.last,y=same?DL.y||0:0;const r=_s.apply(this,arguments);DL.ySpec=DL.last;DL.y=y;const b=opBox();if(b&&y)b.scrollTop=y;return r}}
/* geopend vanuit 'Klopt niet': na het sluiten van de lijst kom je daar terug, ook op dezelfde plek */
document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('[data-skl]');if(!b||b.dataset.skl.endsWith('|o'))return;const id=skB[+b.dataset.skl.split('|')[0]]?.a.id,y=document.querySelector('#dhSheet .sheet-b')?.scrollTop||0;if(id)setTimeout(()=>{if(DL.last==='raw'&&$('x32W'))DL.home={id,y}},0)},true);
const opHome=()=>{const h=DL.home;if(!h)return;setTimeout(()=>{if(DL.home!==h||DL.ret||opOpen())return;DL.home=null;skOpen(h.id);const b=document.querySelector('#dhSheet .sheet-b');if(b)b.scrollTop=h.y},200)};
{const _c=x32Close;x32Close=function(){const det=!!$('dlBack')&&DL.last,l=DL.last;const r=_c.apply(this,arguments);
 /* detail dat je vanuit een lijst opende: sluiten, wissen of verplaatsen brengt je terug naar die lijst */
 if(det){setTimeout(()=>{if(!DL.ret&&DL.last===l&&!opOpen())dlOpen(l)},180);return r}opHome();return r}}
{const _c=closeSheet;closeSheet=function(){const r=_c.apply(this,arguments);if(!DL.ret)setTimeout(opHome,200);return r}}
addEventListener('hashchange',()=>{DL.home=null});
window.__mf&&Object.assign(window.__mf,{OP,dtOpen:(...a)=>dtOpen(...a),dlOpen:(...a)=>dlOpen(...a),dlShow:(...a)=>dlShow(...a),renderAll:()=>renderAll(),x32Close:()=>x32Close()});
