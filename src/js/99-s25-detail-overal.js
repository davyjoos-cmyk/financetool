/* ---------- Detailblad overal: rijen die een rekening, abonnement, tegenpartij of categorie noemen, openen de verrichtingen erachter ----------
   Werkt op naam: alleen als de naam exact overeenkomt, zodat een tik nooit iets anders toont dan de rij bedoelt. */
DL.q.acc=id=>{const a=S.acc.find(x=>x.id===id);const fr=xAddMo(today(),-12);const L=S.tx.filter(t=>t.ac===id&&t.d>=fr);return{t:(a?a.n:'Rekening')+' · laatste 12 maanden',L,how:'Alle verrichtingen op deze rekening van de laatste 12 maanden. Het saldo zelf zie je bij Vermogen.'}};
DL.q.sub=id=>{const s=S.sub.find(x=>x.id===id);const n=normN(s?s.n:'');const L=n.length>=3?S.tx.filter(t=>+t.a<0&&normN(titleOf(t)).includes(n)):[];return{t:(s?s.n:'Vaste kost')+' · betalingen',L,how:'Betalingen waarvan de naam overeenkomt met deze vaste kost.'}};
/* niets in de laatste maanden: dan alles met die naam, in plaats van een leeg venster */
DL.q.party=(k,months)=>{const A=S.tx.filter(t=>dlPK(titleOf(t))===k),fr=months?xAddMo(today(),-(+months)):'0000';let L=A.filter(t=>t.d>=fr);if(!L.length){L=A;months=0}return{t:(L[0]?titleOf(L[0]):k)+(months?` · laatste ${months} maanden`:''),L,how:'Alle verrichtingen met deze naam'+(months?` van de laatste ${months} maanden`:'')+'.'}};
DL.q.catyr=(id,y)=>{const ids=new Set([id,...S.cats.filter(c=>c.p===id).map(c=>c.id)]);const L=S.tx.filter(t=>t.d.startsWith(y)&&parts(t).some(x=>ids.has(x.c)));return{t:catName(id)+' · '+y,L,part:t=>sum(parts(t).filter(x=>ids.has(x.c)),x=>x.a),how:'Alle verrichtingen in deze categorie en haar subcategorieën in '+y+'.'}};
DL.q.emp=(y,w)=>{const n=decodeURIComponent(w);return{t:`${n} · ${y}`,L:S.tx.filter(t=>t.c==='inc'&&+t.a>0&&t.d.startsWith(y)&&x5EmpN(t)===n),how:`Alle inkomsten van deze afzender in ${y}, netto op je rekening.`}};
const dlPK=s=>normN(s||'').slice(0,40);
let dlPM=null,dlPMn=-1;const dlParties=()=>{if(dlPMn!==S.tx.length){dlPM=new Map();S.tx.forEach(t=>{const k=dlPK(titleOf(t));if(k)dlPM.set(k,(dlPM.get(k)||0)+1)});dlPMn=S.tx.length}return dlPM};
function dlLabel(r){const s=r.querySelector('span,.t>span,b');if(!s)return'';const n=s.childNodes[0];return(n&&n.nodeType===3?n.textContent:s.textContent).replace(/[⋯▾›]/g,'').replace(/\s+/g,' ').trim().replace(/^(\d{1,2}[ /.-](\d{1,2}|[a-z]{3,9})\.?([ /.-]\d{2,4})?|vandaag|morgen|gisteren)\s*[·:-]?\s*/i,'').replace(/\s*[·:-]\s*[-−]?€.*$/,'').trim()}
function dlDecorate(sec){if(!sec)return;const acc=new Map(S.acc.map(a=>[normN(a.n),a])),sub=new Map(S.sub.filter(s=>s.n).map(s=>[normN(s.n),s])),P=dlParties();
 sec.querySelectorAll('.hb,.hbars .r,.list li').forEach(r=>{if(r.dataset.dl||r.closest('[data-dl],[data-dtopen],[data-go],[data-dlid],[data-tx],[data-id],.sheet,#ckp,[role=dialog]')||r.querySelector('[data-dl],[data-dtopen],button,select,input,a'))return;const l=dlLabel(r);if(!l||l.length<3)return;const k=normN(l);
  const a=acc.get(k);if(a){dlMark(r,'acc|'+a.id,'Toon de verrichtingen op deze rekening');return}
  const s=sub.get(k);if(s){dlMark(r,'sub|'+s.id,'Toon de betalingen');return}
  const pk=dlPK(l);if((P.get(pk)||0)>=1&&!S.cats.some(c=>normN(c.n)===k)){dlMark(r,'party|'+pk+'|12','Toon de verrichtingen');return}})}
/* inzichten: jaaroverzicht per categorie */
x3W('inzichten',()=>{const sec=$('v-inzichten');const card=[...sec.querySelectorAll('.card')].find(c=>/Jaaroverzicht/.test(c.querySelector('h3')?.textContent||''));if(card){const y=(card.querySelector('h3').textContent.match(/20\d\d/)||[x2Y()])[0];card.querySelectorAll('.hb,.hbars .r').forEach(r=>{const l=dlLabel(r);const c=S.cats.find(c=>c.n===l&&!c.p);if(c)dlMark(r,'catyr|'+c.id+'|'+y)})}dlDecorate(sec)});
['overzicht','abonnementen','schulden','vermogen','cashflow','beleggingen','analyse','bonnetjes','loon','belasting','gedeeld','archief','planner','opschonen'].forEach(v=>x3W(v,()=>{try{dlDecorate($('v-'+v))}catch(e){console.warn(e)}}));
window.__mf&&Object.assign(window.__mf,{dlDecorate});

/* niet ingedeeld: een groep openen om de verrichtingen te zien en apart in te delen */
DL.q.uncat=k=>{const g=clUncat().find(g=>g.k===k);return{t:(g?g.ttl:'Niet ingedeeld')+' · niet ingedeeld',L:g?g.L:[]}};
