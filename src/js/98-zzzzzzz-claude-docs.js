/* ---------- documenten die de app zelf niet herkent: automatisch door Claude laten lezen ---------- */
/* bonnetjesfoto's: met Claude eerst Claude (sneller en nauwkeuriger), anders op het toestel */
const x31First=()=>{try{return aiMode()==='sample'&&sampleImg&&(!window.MF_APK||(window.MF_PROV&&window.MF_PROV()==='claude'))}catch(e){return false}};
const x31Can=()=>{try{return aiMode()==='sample'}catch(e){return false}};
const x31Txt=L=>(typeof x17Txt==='function'?x17Txt(L):(L||[]).map(String).join('\n')).replace(/[ \t]+/g,' ').trim();
async function x31Ask(T,name){const P=`Je krijgt de tekst van een document dat iemand in zijn budgetapp wil importeren${name?` (bestand: ${name})`:''}. Bepaal wat het is en haal de gegevens eruit.
Antwoord met alleen JSON in deze vorm:
{"soort":"factuur|ontvangstbewijs|creditnota|kassabon|uittreksel|loonbrief|aanslagbiljet|contract|anders","samenvatting":"één korte zin","leverancier":"naam van de firma of winkel","datum":"JJJJ-MM-DD","vervaldag":"JJJJ-MM-DD of leeg","bedrag":0.00,"munt":"EUR","factuurnummer":"","ogm":"+++123/4567/89012+++ of leeg","iban":"","betaald":true,"artikelen":[{"naam":"","bedrag":0.00}],"categorie":"id uit de categorielijst of leeg","aanslagjaar":"","inkomstenjaar":"","terug":false}
Is het reclame, een nieuwsbrief, een aanbod, een melding van een bank of beurs (zoals een overschrijving die je zelf deed of een rentewijziging), of staat er geen echt te betalen of betaald bedrag voor een aankoop op? Antwoord dan soort "anders" en bedrag 0.
Bij een aanslagbiljet: soort "aanslagbiljet", bedrag = te betalen of terug te krijgen saldo, terug = true als je geld terugkrijgt.
Bedrag = het totaal dat betaald werd of betaald moet worden, inclusief btw, als positief getal. "betaald" is true als het document zegt dat het al betaald is (ontvangstbewijs, kassabon, 'paid', 'betaald'). Laat velden leeg als ze er niet in staan; verzin niets. Persoonsgegevens (naam, adres, rijksregisternummer) neem je niet over.
---
${String(T).slice(0,30000)}`;return askJSON(P,{maxTokens:3000})}
function x31Save(j){if(!j||typeof j!=='object')return{ok:false,msg:'Claude kon dit document niet lezen.'};const s=String(j.soort||'').toLowerCase(),a=Math.abs(+num(String(j.bedrag??''))||0),cur=String(j.munt||'EUR').toUpperCase().slice(0,3),d=/^\d{4}-\d{2}-\d{2}$/.test(j.datum||'')?j.datum:today(),lev=String(j.leverancier||'').slice(0,80);
 const items=(Array.isArray(j.artikelen)?j.artikelen:[]).map(x=>({n:String(x.naam||'').slice(0,80),a:Math.abs(+num(String(x.bedrag??''))||0)})).filter(x=>x.n&&x.a);const cat=S.cats.some(c=>c.id===j.categorie)?j.categorie:'';
 if(s==='kassabon'&&a){const r=rcSave({winkel:lev||'Bonnetje',datum:d,totaal:a,categorie:cat,artikelen:items.map(x=>({naam:x.n,bedrag:x.a}))});return{ok:r!=='skip',msg:r==='dup'?`Deze kassabon van ${lev} stond er al.`:r==='link'?`🧾 Kassabon van ${lev} (${f2(a)}) door Claude gelezen en aan je betaling gekoppeld.`:`🧾 Kassabon van ${lev} (${f2(a)}) door Claude gelezen.`}}
 if(/factuur|ontvangstbewijs|creditnota/.test(s)&&a&&lev){
  if(cur!=='EUR'&&typeof x30Save==='function'){const o={lev,nr:String(j.factuurnummer||''),rnr:'',d,fa:a,cur,paid:!!j.betaald,card:'',items,vat:0};const r=x30Save(o);return{ok:!!r,msg:'Door Claude gelezen: '+x30Msg(r,o)}}
  const r=invSave({lev,nr:String(j.factuurnummer||''),d,due:/^\d{4}-\d{2}-\d{2}$/.test(j.vervaldag||'')?j.vervaldag:(j.betaald?d:''),a,credit:s==='creditnota',ogm:String(j.ogm||''),ib:ibanOk(ibanN(j.iban||''))?ibanFmt(ibanN(j.iban)):'',items,kc:cat},'ai');if(!r)return{ok:false,msg:'Claude vond geen bedrag op dit document.'};
  if(j.betaald&&!r.dup&&r.inv.st!=='paid'){r.inv.st='paid';r.inv.pd=d;mark('pl')}
  return{ok:true,msg:r.dup?`Deze factuur van ${lev} stond er al.`:`Door Claude gelezen: ${s==='creditnota'?'creditnota':s==='ontvangstbewijs'?'ontvangstbewijs':'factuur'} van ${lev}, ${f2(a)}${r.inv.st==='paid'?', betaald':r.inv.due?', te betalen vóór '+dLbl(r.inv.due):''}${r.inv.t?', gekoppeld aan je betaling':''}.`}}
 return{ok:false,msg:`Claude herkende dit als ${s||'een onbekend document'}${j.samenvatting?': '+String(j.samenvatting).slice(0,120):''}. Daar maakt de app niets van aan.`}}
async function x31One(lines,name){const T=x31Txt(lines||[]);if(T.length<30)return{ok:false,msg:'Dit document bevat geen leesbare tekst (scan).'};try{return x31Save(await x31Ask(T,name))}catch(e){return{ok:false,msg:'Claude kon dit document niet lezen'+(e&&e.message?': '+e.message:'')+'.'}}}
async function x31Many(list){for(const f of list||[]){if(!f)continue;const r=await x31One(f.lines,f.name);toast(r.msg)}try{renderAll()}catch(e){}}
/* pdf die niets herkenbaars bevat (geen uittreksel, factuur, bon, loonbrief …): meteen naar Claude */
function x31Unknown(L){try{const T=x31Txt(L);if(T.length<30)return false;if(docKind(L))return false;if(typeof x30Is==='function'&&x30Is(L))return false;if(typeof x17IsBon==='function'&&x17IsBon(T))return false;if(typeof isRevolutPdf==='function'&&isRevolutPdf(L))return false;const r=parsePdf(L);return!(r&&r.tx&&r.tx.length)}catch(e){return false}}
async function x31Pre(file){if(ntNoAi||!x31Can()||!(/\.pdf$/i.test(file.name||'')||file.type==='application/pdf'))return null;let L=null;try{L=await pdfLines(await file.arrayBuffer())}catch(e){return null}if(!x31Unknown(L))return null;try{$('impMsg').textContent='Dit document herkent de app niet; Claude leest het…'}catch(e){}return x31One(L,file.name)}
{const _op=onPdf;onPdf=async function(file){const r=await x31Pre(file);if(!r)return _op.apply(this,arguments);try{$('impMsg').textContent=r.msg}catch(e){}toast(r.msg);try{renderAll()}catch(e){}}}
{const _ft=fileToTx;fileToTx=async function(file){const r=await x31Pre(file);if(!r)return _ft.apply(this,arguments);toast(r.msg);return{tx:[],note:r.ok?'door Claude gelezen':'niet herkend'}}}
Object.assign(window.__mf,{x31Save,x31Unknown,x31One,x31First,x31Can});
/* met Claude in de app zijn de handmatige kopieer-en-plak-knoppen overbodig */
function x31Hide(){const on=x31Can();['scanGem','fGem','invGem'].forEach(id=>{const e=$(id);if(e)e.hidden=on})}
{const _ra=renderAll;renderAll=function(){const r=_ra.apply(this,arguments);try{x31Hide()}catch(e){}return r}}
document.addEventListener('click',e=>{if(e.target.closest&&e.target.closest('#navAdd'))setTimeout(()=>{try{x31Hide()}catch(_){}},50)});
