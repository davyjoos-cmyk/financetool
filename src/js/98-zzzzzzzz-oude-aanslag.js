/* ---------- oudere aanslagbiljetten (tot ± 2010): ander formaat, en historiek in plaats van 'te betalen' ---------- */
{const _pt=parseTaxBill;parseTaxBill=function(L){const o=_pt.apply(this,arguments);try{const ls=docLines(L),all=ls.join('\n'),flat=all.replace(/[ \t]+/g,' ');
 /* tabel "Inkomstenjaar  Aanslagjaar (AJ)  Artikel  Gemeente" met de waarden op de volgende regel */
 const hi=ls.findIndex(l=>/inkomstenjaar/i.test(l)&&/aanslagjaar/i.test(l));if(hi>=0){for(let k=hi+1;k<Math.min(ls.length,hi+4);k++){const m=ls[k].match(/\b((?:19|20)\d{2})\b\D+\b((?:19|20)\d{2})\b/);if(m){if(!o.inc)o.inc=m[1];if(!o.aj)o.aj=m[2];break}}}
 if(!o.aj){const m=flat.match(/aanslagjaar\s*\(?\s*((?:19|20)\d{2})/i);if(m)o.aj=m[1]}if(!o.inc&&o.aj)o.inc=String(+o.aj-1);
 if(o.a==null){const m=flat.match(/(?:dient u ten laatste te betalen|door u ten laatste)\s+(?:op|v[oó]{1,2}r)\s+(\d{2}\/\d{2}\/\d{4})(?:[^€\d]{0,80})?(?:€\s*|te\s+betalen\s+)([\d.]+(?:,\d{1,2})?)/i)||flat.match(/door u ten laatste op\s+(\d{2}\/\d{2}\/\d{4})\s+te\s+betalen\s+([\d.]+,\d{2})/i);
  if(m){o.a=-Math.abs(+num(m[2]));if(!o.due)o.due=invDate(m[1])}
  else{const r=flat.match(/(?:terug te (?:geven|betalen) bedrag|wordt u terugbetaald|in uw voordeel|terug te krijgen)[^\d]{0,60}([\d.]+,\d{2})/i);if(r)o.a=Math.abs(+num(r[1]))}}
 /* "T E B E T A L E N  2.626,94" of "T E R U G T E B E T A L E N" (aanslagjaar 2009–2012) */
 const sp=flat.match(/t\s?e\s+b\s?e\s?t\s?a\s?l\s?e\s?n\s+([\d.]+,\d{2})/i);const tr=flat.match(/t\s?e\s?r\s?u\s?g\s+(?:t\s?e\s+)?(?:b\s?e\s?t\s?a\s?l\s?e\s?n|g\s?e\s?v\s?e\s?n|k\s?r\s?i\s?j\s?g\s?e\s?n)\s+([\d.]+,\d{2})/i);
 if(tr)o.a=Math.abs(+num(tr[1]));else if(sp)o.a=-Math.abs(+num(sp[1]));
 if(o.a==null){const m=flat.match(/ten laatste te betalen\s+(?:op|v[oó]{1,2}r)\s+\d{2}\/\d{2}\/\d{4}[\s\S]{0,300}?€\s*([\d.]+,\d{2})/i);if(m)o.a=-Math.abs(+num(m[1]))}
 if(!o.ogm){const m=flat.match(/gestructureerde mededeling\s*:?\s*(?:\+{3})?\s*(\d{3})\s*\/\s*(\d{4})\s*\/\s*(\d{5})/i);if(m)o.ogm=`+++${m[1]}/${m[2]}/${m[3]}+++`}
 /* "€ 4.310,6" (laatste cijfer afgeknipt op de eerste pagina): het juiste bedrag staat bij "te betalen" verderop */
 const exact=flat.match(/door u ten laatste op\s+\d{2}\/\d{2}\/\d{4}\s+te\s+betalen\s+([\d.]+,\d{2})/i);if(exact)o.a=-Math.abs(+num(exact[1]));
 if(!o.due){const m=flat.match(/ten laatste te betalen\s+(?:op|v[oó]{1,2}r)\s+(\d{2}\/\d{2}\/\d{4})/i);if(m)o.due=invDate(m[1])}
 if(!o.d){const vi=ls.findIndex(l=>/datum van/i.test(l)&&/verzending/i.test(l)||/verklaring kohier/i.test(l));if(vi>=0)for(let k=vi;k<Math.min(ls.length,vi+4);k++){const d=ls[k].match(/(\d{2}\/\d{2}\/\d{4})\D*$/);if(d){o.d=invDate(d[1]);break}}}
 if(!o.ogm)o.ogm=docOgm(all)||'';}catch(e){console.warn(e)}return o}}
/* een aanslagbiljet waarvan de vervaldag al meer dan een jaar voorbij is: historiek, niet meer 'te betalen' */
{const _ts=taxSave;taxSave=function(o){const r=_ts.apply(this,arguments);try{if(r&&!r.dup&&o&&o.due&&xDays(o.due,today())>365){r.x.st='ok';r.x.hist=1;const i=r.x.inv&&plOf('inv').find(v=>v.id===r.x.inv);if(i&&i.st!=='paid'){i.st='paid';i.hist=1;i.pd=o.due}mark('pl')}}catch(e){}return r}}
/* via Claude herkend aanslagbiljet: ook bewaren */
{const _s=x31Save;x31Save=function(j){const s=String(j&&j.soort||'').toLowerCase();if(/aanslag/.test(s)){const a=Math.abs(+num(String(j.bedrag??''))||0);const terug=/terug/i.test(String(j.samenvatting||''))||j.terug===true;const aj=String(j.aanslagjaar||'').match(/\d{4}/)?.[0]||String(j.samenvatting||'').match(/aanslagjaar\s*(\d{4})/i)?.[1]||'';
  const o={aj,inc:String(j.inkomstenjaar||'').match(/\d{4}/)?.[0]||(aj?String(+aj-1):''),soort:/onroerende/i.test(j.samenvatting||'')?'Onroerende voorheffing':/verkeers/i.test(j.samenvatting||'')?'Verkeersbelasting':'Personenbelasting',a:a?(terug?a:-a):0,due:/^\d{4}-\d{2}-\d{2}$/.test(j.vervaldag||'')?j.vervaldag:'',d:/^\d{4}-\d{2}-\d{2}$/.test(j.datum||'')?j.datum:'',ogm:String(j.ogm||''),ib:'',lev:'FOD Financiën'};
  const r=taxSave(o);if(!r)return{ok:false,msg:'Claude vond geen bedrag op dit aanslagbiljet.'};return{ok:true,msg:r.dup?`Dit aanslagbiljet (aanslagjaar ${o.aj}) stond er al.`:`Door Claude gelezen: aanslagbiljet ${o.soort.toLowerCase()} aanslagjaar ${o.aj}: ${o.a<0?f2(-o.a)+(r.x.hist?' (betaald, historiek)':' te betalen'):o.a>0?f2(o.a)+' terug':'geen saldo'}.`}}
 return _s.apply(this,arguments)}}
Object.assign(window.__mf,{parseTaxBill:(...a)=>parseTaxBill(...a),taxSave:(...a)=>taxSave(...a)});
