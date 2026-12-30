/* ---------- Navigatie 2: terug naar waar je was, en sprongen die op de juiste kaart uitkomen ----------
   1. geschiedenis: elke schermwissel onthoudt scherm en scrollpositie; terug (veeg of knop) brengt je daar exact terug
   2. een zwevende knop "← <vorig scherm>" na een sprong vanuit een kaart
   3. klik je in een kaart op iets dat naar een ander scherm gaat, dan zoekt de app de kaart die erbij hoort, klapt ze open en scrollt ernaartoe
   4. nvgGoTo(view, doel): één functie voor alle sprongen (kaarttitel, selector of 'tx:<id>') */

const NV_NAMES={overzicht:'Overzicht',verrichtingen:'Verrichtingen',budget:'Budget',abonnementen:'Abonnementen',doelen:'Doelen',schulden:'Schulden',vermogen:'Vermogen',cashflow:'Vooruitblik',beleggingen:'Beleggingen',analyse:'Analyse',bonnetjes:'Bonnetjes',loon:'Werk en loon',belasting:'Belastingen',gedeeld:'Gedeeld',archief:'Documenten',planner:'Planner',opschonen:'Opschonen',inzichten:'Inzichten',instellingen:'Instellingen'};
const nvName=v=>NV_NAMES[v]||(document.querySelector(`a[href="#${v}"]`)?.textContent.trim())||v;
const NV={stack:[],cur:null,popping:0,lastClick:null,jumpAt:0};
NV.cur=(location.hash||'#overzicht').slice(1)||'overzicht';
/* klik onthouden: waar kwam de sprong vandaan */
document.addEventListener('click',e=>{const el=e.target.closest&&e.target.closest('a,button,[role=button],[data-ckgo],[data-x10main]');if(!el)return;const inNav=!!el.closest('#mainNav,#tabs,header,#nvgJ,nav');NV.lastClick={v:view,y:scrollY,t:Date.now(),txt:(el.textContent||'').trim().slice(0,120),card:el.closest('.card')?.querySelector(':scope>h3,:scope>h2')?.textContent||'',nav:inNav}},true);
addEventListener('hashchange',()=>{const h=(location.hash||'').slice(1);if(!h||h.includes('/'))return;const prev=NV.cur;if(h===prev)return;
 if(!NV.popping&&prev){const lc=NV.lastClick;const y=lc&&lc.v===prev&&Date.now()-lc.t<1500?lc.y:(nvgPos[prev]||0);NV.stack.push({v:prev,y});if(NV.stack.length>30)NV.stack.shift()}NV.popping=0;NV.cur=h;
 const c=NV.lastClick;const fromContent=c&&Date.now()-c.t<800&&!c.nav;if(fromContent)NV.jumpAt=Date.now();nvBtn();
 const isScreen=c&&normN(c.txt.replace(/[→›»]/g,''))===normN(nvName(h));if(fromContent&&!NV.target&&!isScreen){const tgt=nvGuess(h,c.txt,c.card);if(tgt)setTimeout(()=>nvShow(h,tgt),520)}NV.target=null});
/* terug */
function nvBack(){const e=NV.stack.pop();if(!e)return false;NV.popping=1;nvgPos[e.v]=e.y;NV.jumpAt=0;if(e.v===NV.cur){nvgGo(e.y);nvBtn();return true}location.hash=e.v;setTimeout(nvBtn,60);return true}
{const inner=window.__back;window.__back=function(){const r=nvgBack();if(r)return r;const box=$('impBox'),go=$('impGo');if(box&&!box.hidden&&go&&go.offsetParent)return inner();if(nvBack())return'ok';return inner()}}
/* zwevende terugknop: tot een minuut na een sprong vanuit een kaart */
function nvBtn(){let b=$('nvBackB');const e=NV.stack[NV.stack.length-1];const show=e&&e.v!==NV.cur&&Date.now()-NV.jumpAt<60000;
 if(!show){if(b)b.hidden=true;return}if(!b){b=document.createElement('button');b.id='nvBackB';b.type='button';b.style.cssText='position:fixed;left:12px;bottom:calc(88px + env(safe-area-inset-bottom,0px));z-index:60;border:1px solid var(--line);background:var(--card,#12233a);color:inherit;border-radius:22px;padding:8px 14px;font-size:14px;box-shadow:0 4px 14px rgba(0,0,0,.35);max-width:60vw;white-space:nowrap;overflow:hidden;text-overflow:ellipsis';b.onclick=()=>nvBack();document.body.appendChild(b)}
 b.textContent='← '+nvName(e.v);b.setAttribute('aria-label','Terug naar '+nvName(e.v));b.hidden=false;clearTimeout(nvBtn._t);nvBtn._t=setTimeout(nvBtn,61000-(Date.now()-NV.jumpAt))}
/* doelkaart raden uit de tekst waarop je tikte (en de kaart waar je vandaan kwam) */
const NV_STOP=new Set(['alle','naar','bekijk','bekijken','hoe','dit','berekend','meer','toon','tonen','open','openen','deze','jouw','mijn','van','voor','met','per','dag','dagen','maand','nog','wat','waar','niet','zijn','heeft','hebt','over','tot','sinds']);
const nvTok=s=>normN(String(s||'').replace(/[\d€.,%→←›»]+/g,' ')).split(' ').filter(w=>w.length>=4&&!NV_STOP.has(w));
function nvCards(v){const sec=$('v-'+v);return sec?[...sec.querySelectorAll('.card')].filter(c=>{const h=c.querySelector(':scope>h3,:scope>h2');return h&&!c.closest('.sheet,[role=dialog]')}):[]}
function nvGuess(v,txt,card){const C=nvCards(v);if(!C.length)return null;const score=toks=>{let best=null,bs=0;C.forEach(c=>{const t=normN(c.querySelector(':scope>h3,:scope>h2').textContent);const s=toks.filter(w=>t.includes(w)).reduce((a,w)=>a+w.length,0);if(s>bs){bs=s;best=c}});return bs>=4?best:null};
 return score(nvTok(txt))||score(nvTok(card))}
/* kaart tonen: openklappen, uitklapblokken open, onder de vaste balk scrollen, kort oplichten */
function nvShow(v,c){if(!c||!c.isConnected||view!==v)return false;if(c.classList.contains('nvgX')){c.classList.remove('nvgX');const o=nvgSt('nvgK');o[nvgCKey(c)]=0;nvgPut('nvgK',o,600)}try{nvgMarkOpen(c)}catch(e){}
 let p=c.parentElement;while(p){if(p.tagName==='DETAILS')p.open=true;p=p.parentElement}const h=(document.querySelector('header.wrap')||{}).offsetHeight||0;nvgLock=Date.now()+900;scrollTo(0,Math.max(0,c.getBoundingClientRect().top+scrollY-h-10));c.classList.remove('nvgHl');void c.offsetWidth;c.classList.add('nvgHl');return true}
/* één functie voor alle sprongen */
function nvgGoTo(v,tgt){if(tgt&&String(tgt).startsWith('tx:')){const id=String(tgt).slice(3);if(typeof dtOpen==='function'&&dtOpen(id))return true}
 NV.target=tgt||'-';NV.jumpAt=Date.now();const find=()=>{if(!tgt)return null;if(tgt instanceof Element)return tgt;const s=String(tgt);if(/^[#.\[]/.test(s)){const e=document.querySelector(`#v-${v} ${s}`)||document.querySelector(s);return e&&(e.closest('.card')||e)}return mkFind(v,s)||nvGuess(v,s,'')};
 /* is het scherm nog niet volledig getekend, dan even wachten; schuift het kaartje daarna nog weg, dan meegaan, tenzij je intussen zelf iets aanraakt */
 const my=nvgGoTo.n=(nvgGoTo.n||0)+1,t0=Date.now(),mine=()=>my===nvgGoTo.n&&view===v&&!(nvgGoTo.tap>t0+50)&&!document.querySelector('.sheet:not([hidden]),#x32W');
 const stay=()=>[250,600,1100,1800].forEach(ms=>setTimeout(()=>{if(!mine())return;const c=find();if(!c||!c.offsetParent)return;const h=(document.querySelector('header.wrap')||{}).offsetHeight||0,d=c.getBoundingClientRect().top-h-10,end=innerHeight+scrollY>=document.documentElement.scrollHeight-4;if(Math.abs(d)>80&&!(d>0&&end)){nvgLock=Date.now()+900;scrollBy(0,d)}},ms));
 const go=(k=0)=>{const c=find();if(!c&&tgt&&k<15&&mine()){setTimeout(()=>go(k+1),160);return}if(c){nvShow(v,c);stay();const inner=typeof tgt==='string'&&/^[#.\[]/.test(tgt)?document.querySelector(`#v-${v} ${tgt}`):null;if(inner){let p=inner.parentElement;while(p){if(p.tagName==='DETAILS')p.open=true;p=p.parentElement}}}else{nvgLock=Date.now()+600;scrollTo(0,0)}nvBtn()};
 if(view===v){if(!NV.popping&&NV.cur)NV.stack.push({v,y:scrollY});go();return true}const lc=NV.lastClick;if(lc&&lc.v===view)NV.lastClick={...lc,t:Date.now()};nvgPos[v]=0;location.hash=v;setTimeout(()=>go(),520);return true}
['pointerdown','wheel','touchmove'].forEach(k=>addEventListener(k,()=>{nvgGoTo.tap=Date.now()},{passive:true,capture:true}));
/* bestaande sprongen via de bel gebruiken voortaan dezelfde weg */
{const _x=x10Go;x10Go=function(vw,kw){NV.target=kw||'-';NV.jumpAt=Date.now();return _x.apply(this,arguments)}}
/* knoppen in de cockpit en elders die een doel meegeven */
document.addEventListener('click',e=>{const a=e.target.closest&&e.target.closest('[data-go]');if(!a)return;e.preventDefault();const [v,...t]=a.dataset.go.split('|');nvgGoTo(v,t.join('|')||null)});
window.__mf&&Object.assign(window.__mf,{nvgGoTo,nvBack,nvGuess,NV,nvStack:()=>NV.stack.slice()});
