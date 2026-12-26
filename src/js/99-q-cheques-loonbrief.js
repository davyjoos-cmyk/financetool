/* ---------- maaltijd- en ecocheques uit je loonbrieven: storting op de chequerekening, zodat de vervaldata kloppen ---------- */
function cqAcc(tp){let a=S.acc.find(x=>x.t===tp&&!x.closed);if(!a){a={id:uid(),n:tp,t:tp,s:0};S.acc.push(a);mark('acc')}return a}
function cqPass(){let n=0;(S.lb||[]).forEach(lb=>{const d=(/^\d{4}-\d{2}-\d{2}$/.test(lb.dt||'')?lb.dt:/^\d{4}-\d{2}-\d{2}$/.test(lb.to||'')?lb.to:(lb.per?lb.per+'-28':''));if(!d)return;const lbl=typeof mLbl==='function'?mLbl(lb.per):lb.per;
 const add=(tp,a,what)=>{a=Math.round(a*100)/100;if(!(a>0))return;if(S.tx.some(t=>t.lbc===lb.id+':'+tp))return;const ex=S.acc.find(x=>x.t===tp);if(ex&&S.tx.some(t=>t.ac===ex.id&&!t.lbc&&Math.abs(+t.a-a)<0.011&&Math.abs(xDays(t.d,d))<=20))return;const ac=cqAcc(tp);S.tx.push({id:uid(),d,a,n:`${tp} van je loonbrief ${lbl}`,c:'tr',ac:ac.id,fr:'',to:ac.id,lbc:lb.id+':'+tp,x:{'Van':'Loonbrief','Loonbrief':lbl,...(what?{'Aantal':what}:{})}});mark('tx-'+d.slice(0,7));n++};
 const mc=lb.mc||{};if(+mc.n>0){const v=Math.abs(+mc.g||0)+Math.abs(+mc.w||0);add('Maaltijdcheques',v,`${mc.n} cheques`)}
 const eco=[...(lb.L||[]),...(lb.wgr||[])].filter(l=>/eco ?-?cheque/i.test(l.o||'')).map(l=>Math.abs(+l.a||0)).filter(v=>v>0);if(eco.length)add('Ecocheques',Math.max(...eco),'')});return n}
{const _ra=renderAll;renderAll=function(){try{cqPass()}catch(e){console.warn(e)}return _ra.apply(this,arguments)}}
window.__mf&&Object.assign(window.__mf,{cqPass});
