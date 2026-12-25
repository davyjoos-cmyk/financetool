/* ---------- sneller: zware berekeningen één keer per wijziging ---------- */
{const memo=(name,fn)=>function(){if(arguments.length)return fn.apply(this,arguments);const k='§'+name;if(SC.has(k))return SC.get(k);const v=fn.apply(this,arguments);SC.set(k,v);return v};
 dupCands=memo('dup',dupCands);
 if(typeof clScore==='function')clScore=memo('cls',clScore);
 const CN=new Map();const _cn=cleanName;cleanName=function(raw){const k=String(raw||'');let v=CN.get(k);if(v===undefined){v=_cn(raw);if(CN.size>20000)CN.clear();CN.set(k,v)}return v};
}
window.__mf.pd=pd;
