/* ---------- snelheid: zware zoekacties maar één keer per herberekening (de cache wordt bij elke renderAll gewist) ---------- */
{const _t=trCands;trCands=function(){if(arguments.length)return _t.apply(this,arguments);const k='~trCands';if(SC.has(k))return SC.get(k).slice();const r=_t.apply(this,arguments);SC.set(k,r);return r.slice()}}
{const _d=dupCands;dupCands=function(){const k='~dupCands';if(SC.has(k))return SC.get(k).slice();const r=_d.apply(this,arguments);SC.set(k,r);return r.slice()}}
