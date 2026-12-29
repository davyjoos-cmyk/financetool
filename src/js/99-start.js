/* --- kop altijd zichtbaar op de gsm --- */
{const hd=document.querySelector('header.wrap');const setH=()=>{document.documentElement.style.setProperty('--hh',(matchMedia('(max-width:760px)').matches?hd.offsetHeight:0)+'px')};let lastC=null;
 const onS=()=>{const room=document.documentElement.scrollHeight-innerHeight;const c=lastC?scrollY>8:(scrollY>40&&room>160);if(c!==lastC){lastC=c;hd.classList.toggle('compact',c);setH()}};addEventListener('scroll',onS,{passive:true});addEventListener('resize',setH);try{new ResizeObserver(setH).observe(hd,{box:'border-box'})}catch(e){}setH();onS();
 addEventListener('hashchange',()=>{if(!location.hash.includes('/'))setTimeout(()=>{if(!document.querySelector('.sheet:not([hidden])'))scrollTo(0,0)},0)})}

addEventListener('offline',()=>setSync('Offline — wijzigingen blijven op dit toestel','#a9c3dd'));addEventListener('online',()=>{try{if(dirty&&dirty.size)flush();else if(remoteReady)setSync('Gesynchroniseerd','#8fd3ff')}catch(e){}});
Object.assign(window.__mf,{mlJunk,ML_TX,x6Find,x6Search,x6Clean,x6Mask,x6Decor,x6Snaps,x6Restore,x6TxAct,x6Theme,x6Unk,x5Kind,x5Import,x5Vva,x5Att,x5Pen,x5Ww,x5Nrg,x5Pol,x5Huur,x5Est,x5Corr,x5Reduc,x5BvCard,x5FodCard,x5AttCard,x5VvaCard,x5EmpCard,x5WwCard,x5BikeM,x5DocsCard,x5NrgCard,x5Offset,x4Ajb,x4PlanCover,x4Ww,x3Fis,x3Parse281,x3Save281,x3Is281,x4IsApl,x4ParseApl,x4SaveApl,x4AplCard,x4Errors,x4Forecast,x4NextSal,x4ParseMut,x4IsMut,x4SaveMut,x4Play,x4Unk:0,x4Twice:0,x4LinkRc,x4KetFill,x4RealName,x4Gaps,x4Brief,x4Ask,x4Odd,x4Spread,x4Pnl,x4Dca,x4Top,x4Vast,x4IncEvo,x4Goals,x4Shop,x4Wrapped,x4Fire,x4Owed,x4TaxDocs,x4Complete,x4NewAcc,x4Expected,x4Queue,x4Merge,x4NoBon,x4Pair,x4InvOpen,x4Outlier,x4ImpHist,x4Cash,x4Know,x4Monthly,x4DivCal,x4Custody,x4Cpu,x4Bike,x4Pond,x4Pets,x4Faster,x4EomCard,x4FcCard,x4LowCheck,x4Quarter,x4KidSave,x4OwnTr,x4CatchUp,x3Unknown,x3SameInst,x3MergeAcc,routeShare,parseCSV,x3MailIngest,x3ToDelta,x3Parse281,x3Save281,x3Is281,x3IsKpos,x3ParseKpos,x3SaveKpos,x3Robo,x3Uitk,x3Douane,x3Twice,x3Schaal,x3TaxEst,x3Score,x3Huis,x3Mandje,x3PriceUp,x3Infl,x3Korting,x3Visits,x3Eco,x3Rente,x3Lotto,x3Kids,x3China,x3Vinted,x3Afval,x3TandOpt,x3Maf,x3Doccle,x3Bulk});
Object.assign(window.__mf,{x2IsBroker,x2BrokerRoute,x2ImportPurchases,piSetup,x2BankShot,parseWebBon,isWebBon,isGvh,parseGvh,gvhSave,linkGvh,x2TidyAll,x2TidyOne,x2IncomeKinds,rcExpand,x2Yearly,x2B80,x2Forgot,x2NewSubs,x2LbHours,x2Shop,rfKey,x2Pharma,x2Events,docKind,detectSubs,x2Cheques,x2Loon,plOf});
if(S.cfg.pin)lockNow();
/* online synchroniseren bestaat alleen in de webversie; in de app niet proberen */
if(window.Android||typeof claude==='undefined'){try{setSync('Alleen op dit toestel bewaard','#a9c3dd')}catch(e){}}else initSync();
window.__mfOk=1;
}

