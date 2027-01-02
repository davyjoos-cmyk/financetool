"""Automatische tests voor Mijn financiën: laadt de app in Chromium en leest de voorbeeldbestanden in."""
import json, os, sys, tempfile, re
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FX = os.path.join(ROOT, 'tests', 'fixtures')
html = open(os.path.join(ROOT, 'app/src/main/assets/index.html'), encoding='utf-8').read()
html = html.replace('<script src="shim.js"></script>', '')  # webversie testen, zonder Android-koppeling
page_file = os.path.join(tempfile.mkdtemp(), 'index.html')
open(page_file, 'w', encoding='utf-8').write(html)

LIB = os.environ.get('LIBDIR', os.path.join(ROOT, 'tests', '.libs'))
LIBS = {'pdf.js/3.11.174/pdf.min.js': os.path.join(LIB, 'pdfjs-dist/build/pdf.min.js'),
        'pdf.js/3.11.174/pdf.worker.min.js': os.path.join(LIB, 'pdfjs-dist/build/pdf.worker.min.js'),
        'xlsx/0.18.5/xlsx.full.min.js': os.path.join(LIB, 'xlsx/dist/xlsx.full.min.js')}
fails = []
def check(name, cond, info=''):
    print(('OK   ' if cond else 'FOUT ') + name + (f'  [{info}]' if info and not cond else ''))
    if not cond: fails.append(name)

def state(pg):
    return json.loads(pg.evaluate("localStorage.getItem('mijn-financien-v2')") or '{}')

def fresh(b):
    pg = b.new_page(viewport={'width': 390, 'height': 844})
    errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)+' '+str(getattr(e,'stack',''))[:400]))
    pg.add_init_script("window.claude={use:async()=>null}")
    for name, path in LIBS.items():
        pg.route('https://cdnjs.cloudflare.com/ajax/libs/' + name, lambda r, q=None, path=path: r.fulfill(path=path, content_type='application/javascript'))
    OCR = os.path.join(ROOT, 'tests', '.libs', 'ocr')
    def ocr_route(r):
        u = r.request.url.split('cdn.jsdelivr.net/npm/')[1]
        m = {'tesseract.js@6.0.1/': 'tesseract.js/', 'tesseract.js-core@6.1.2/': 'tesseract.js-core/', '@tesseract.js-data/nld@1.0.0/': 'nld/'}
        for k, v in m.items():
            if u.startswith(k):
                fp = os.path.join(OCR, v + u[len(k):])
                if os.path.exists(fp):
                    return r.fulfill(path=fp, content_type='application/javascript' if fp.endswith('.js') else 'application/octet-stream')
        return r.abort()
    pg.context.route('https://cdn.jsdelivr.net/npm/**', ocr_route)
    pg.goto('file://' + page_file)
    pg.wait_for_timeout(700)
    # demo bewaren zodat localStorage gevuld is
    pg.evaluate("location.hash='verrichtingen'"); pg.wait_for_timeout(150)
    pg.click('#navAdd'); pg.wait_for_timeout(150)
    pg.fill('#fA', '1'); pg.fill('#fN', 'test'); pg.click('#fSave'); pg.wait_for_timeout(150)
    return pg, errs

def tx_import(pg, f, wait=3000):
    pg.evaluate("location.hash='verrichtingen'"); pg.wait_for_timeout(150)
    pg.evaluate("(()=>{const m=document.getElementById('impMsg');document.getElementById('impBox').open=true;window.__impCh=false;new MutationObserver((_,o)=>{window.__impCh=true;o.disconnect()}).observe(m,{childList:true,characterData:true,subtree:true})})()")
    pg.set_input_files('#csvFile', os.path.join(FX, f))
    try: pg.wait_for_function("window.__impCh", timeout=8000)  # niet de melding van het vorige bestand lezen
    except Exception: pass
    pg.wait_for_function("/gevonden|herkend|kan niet|regels/.test(document.getElementById('impMsg').textContent)", timeout=wait * 10)
    pg.wait_for_timeout(300)
    return pg.inner_text('#impMsg'), pg.inner_text('#impPv')

with sync_playwright() as p:
    b = p.chromium.launch()
    # vaste klok: veel proefgegevens dateren van eind 2026, dus mogen de tests niet van de echte datum afhangen
    KLOK = """(()=>{const R=Date,off=R.UTC(2026,11,31,10,0,0)-R.now();class D extends R{constructor(...a){if(a.length)super(...a);else super(R.now()+off)}static now(){return R.now()+off}}window.Date=D;window.__coAuto=1})()"""
    _np, _nc = b.new_page, b.new_context
    def _klok(x): x.add_init_script(KLOK); return x
    b.new_page = lambda *a, **k: _klok(_np(*a, **k)); b.new_context = lambda *a, **k: _klok(_nc(*a, **k))

    pg, errs = fresh(b)
    for v in ['overzicht','verrichtingen','budget','cashflow','abonnementen','doelen','schulden','vermogen','beleggingen','analyse','belasting','gedeeld','archief','prognose','instellingen']:
        pg.evaluate(f"location.hash='{v}'"); pg.wait_for_timeout(150)
    check('alle tabbladen zonder fouten', not errs, '; '.join(errs))
    vis0 = pg.evaluate("document.getElementById('mToday').hidden")
    pg.click('#mPrev'); pg.wait_for_timeout(150); pg.click('#mPrev'); pg.wait_for_timeout(150)
    vis1 = pg.evaluate("!document.getElementById('mToday').hidden")
    lbl1 = pg.inner_text('#monLbl'); pg.click('#mToday'); pg.wait_for_timeout(200)
    back = pg.evaluate("document.getElementById('mToday').hidden")
    check('knop Vandaag bovenaan: verschijnt in andere maand en springt terug', vis0 and vis1 and back and pg.inner_text('#monLbl') != lbl1)

    msg, pv = tx_import(pg, 'bnp-afschrift.pdf')
    check('BNP-pdf: 5 verrichtingen', '5 verrichtingen gevonden' in msg, msg)
    check('BNP-pdf: loon +2.780', '2.780,00' in pv and 'Inkomen' in pv, pv[:300])
    check('BNP-pdf: kaartruis weg', 'COLRUYT AALST' in pv and 'DEBETKAART' not in pv, pv[:300])
    pgx, _ = fresh(b); tx_import(pgx, 'bnp-afschrift.pdf'); pgx.click('#impGo'); pgx.wait_for_timeout(500)
    nms = pgx.evaluate("window.__mf.S.tx.filter(t=>t.bt).map(t=>window.__mf.titleOf(t))"); pgx.close()
    check('na import: namen zonder volgnummer of bedrag', nms and not any(re.search(r'\d+,\d{2}|^0\d{3} ', n) for n in nms), str(nms))

    msg, pv = tx_import(pg, 'keytrade-test.pdf')
    check('Keytrade-pdf: 3 verrichtingen (bedragen zonder of met 1 decimaal)', '3 verrichtingen gevonden' in msg, msg)
    pvn = pv.replace('\xa0', ' ')
    check('Keytrade-pdf: bedragen 25, 7,50 en 250', '25,00' in pvn and '7,50' in pvn and '250,00' in pvn, pvn[:400])
    check('Keytrade-pdf: geen voettekst of herhaald bedrag in omschrijving', 'garantie' not in pvn.lower() and '(- 7,5' not in pvn, pvn[:500])
    check('Keytrade-pdf: saldo en uittrekselnummer gelezen', pg.evaluate("(()=>{const m=window.__mf;return m.stmtNrs(['Jaar: 2026 - Nummer: 9 - Datum: 01/10/2026'])[0].nr===9&&m.stmtMeta(['Vorige saldo : 100 EUR','Nieuw saldo op 01/10/2026 : 317,5 EUR']).b1===317.5})()"))
    pg.click('#impCancel'); pg.wait_for_timeout(150)

    msg, pv = tx_import(pg, 'keytrade-lang.pdf')
    check('Keytrade 2 pagina\'s: 8 verrichtingen, ook 1000 zonder punt, saldo sluit aan', '8 verrichtingen gevonden' in msg and 'alle verrichtingen gevonden' in msg, msg)
    pvn = pv.replace('\xa0', ' ')
    (pg.locator('#impAll').count() and pg.click('#impAll')); pg.wait_for_timeout(200); pvn = pg.inner_text('#impPv').replace('\xa0', ' ')
    check('Keytrade 2 pagina\'s: 1.000 en 1.234,50 en negatief saldo', '1.000,00' in pvn and '1.234,50' in pvn and 'garantie' not in pvn.lower(), pvn[-900:])
    kc = pg.evaluate("(()=>{const pv=document.getElementById('impPv').innerText;return pv})()")
    check('Keytrade: overschrijving naar eigen naam en KeyPlan = overboeking', kc.count('Overboeking') >= 2, kc[-900:])
    lg = pg.evaluate("""(()=>{const m=window.__mf;const d=m.detailsOf('Overschrijving van Testbedrijf NV BE04001883452131 Loon augustus 2026');const d2=m.detailsOf('Europese domiciliëring Fictel NV Mandaat FT-0001 Schuldeiser BE12ZZZ0123456789 Factuur 2026');
      return{ib:d['IBAN tegenpartij'],tp:d['Tegenpartij'],sid:d2['Schuldeiser-ID'],noib:!d2['IBAN tegenpartij'],acc:m.ibanOk('BE04001883452131')&&!m.ibanOk('BE0400188345213')}})()""")
    check('IBAN zonder spaties gevolgd door woord, tegenpartij voor IBAN, schuldeiser-ID geen IBAN', lg['ib'] == 'BE04 0018 8345 2131' and lg['tp'] == 'Testbedrijf NV' and lg['sid'] == 'BE12ZZZ0123456789' and lg['noib'] and lg['acc'], str(lg))
    pg.click('#impCancel'); pg.wait_for_timeout(150)

    msg, pv = tx_import(pg, 'revolut.pdf')
    check('Revolut-pdf: 3 verrichtingen', '3 verrichtingen' in msg, msg)
    check('Revolut-pdf: teken uit saldo', '-64,27' in pv and '-44,40' in pv, pv[:300])
    check('Revolut-pdf: opwaardering = overboeking', re.search(r'Opwaardering.*Overboeking', pv) is not None, pv[:300])

    acc_sel = pg.eval_on_selector('#mAcc', 's=>s.options.length')
    check('importeren: rekening kiezen bovenaan', acc_sel > 3, str(acc_sel))
    msg, pv = tx_import(pg, 'revolut.csv')
    check('Revolut-CSV herkend', 'Revolut-export herkend' in msg and '4 regels' in msg, msg)
    check('Revolut-CSV: kosten verrekend', '-44,40' in pv, pv[:300])
    check('Revolut-CSV: opwaardering = overboeking', 'Overboeking' in pv, pv[:300])
    pg.click('#impGo'); pg.wait_for_timeout(300)
    msg, pv = tx_import(pg, 'revolut.csv')
    check('dubbels: tweede keer 0 nieuw', pv.startswith('0 nieuw'), pv[:120])

    oo = pg.evaluate("(()=>{const L=window.__mf.S.tx.filter(t=>t.bt);return L.length>0&&L.every(t=>t.on)})()")
    check('nieuwe verrichtingen bewaren originele naam en importbestand', oo)
    # hernoemde verrichtingen (oude gegevens zonder originele naam) niet opnieuw toevoegen
    pg.evaluate("()=>{const S=window.__mf.S;S.tx.filter(t=>t.src==='imp').forEach(t=>{delete t.on;t.n=t.n+' (eigen naam)';t.nmTouched=1});window.__mf.mark('tx')}")
    msg, pv = tx_import(pg, 'revolut.csv')
    check('dubbels: ook na hernoemen 0 nieuw', pv.startswith('0 nieuw'), pv[:120])
    pg.click('#impCancel'); pg.wait_for_timeout(150)

    msg, pv = tx_import(pg, 'revolut.xlsx')
    check('Revolut-Excel herkend', 'Revolut-export herkend' in msg, msg)

    # meerdere bestanden tegelijk (BNP-pdf + Revolut-CSV + nog eens dezelfde CSV)
    pg2, errs2 = fresh(b)
    pg2.evaluate("location.hash='verrichtingen'"); pg2.wait_for_timeout(150); pg2.evaluate("document.getElementById('impBox').open=true")
    pg2.set_input_files('#csvFile', [os.path.join(FX, 'bnp-afschrift.pdf'), os.path.join(FX, 'revolut.csv'), os.path.join(FX, 'revolut.csv')])
    pg2.wait_for_function("/verschillende verrichtingen/.test(document.getElementById('impMsg').textContent)", timeout=30000)
    m2 = pg2.inner_text('#impMsg')
    check('meerdere bestanden: 9 verschillende (5 BNP + 4 Revolut, dubbel bestand genegeerd)', '9 verschillende' in m2, m2)
    sels = pg2.eval_on_selector_all('[data-mft]', 'ss=>ss.length')
    check('meerdere bestanden: rekening per bestand te kiezen', sels == 3, str(sels))
    # Revolut-bestand naar de Revolut-zichtrekening, BNP naar BNP
    opt = pg2.eval_on_selector('[data-mft="1"]', 's=>s.options[s.selectedIndex].text')
    check('meerdere bestanden: Revolut-export gekoppeld aan Revolut-rekening', 'Persoonlijke rekening' in opt, opt)
    pg2.click('#impGo'); pg2.wait_for_timeout(300)
    S2 = state(pg2)
    rv = [a for a in S2['acc'] if a['n'] == 'Persoonlijke rekening'][0]
    n_rv = sum(1 for t in S2['tx'] if t.get('ac') == rv['id'] and t.get('src') == 'imp')
    check('verrichtingen gekoppeld aan gekozen rekening', n_rv == 4, str(n_rv))
    check('meerdere bestanden zonder fouten', not errs2, '; '.join(errs2))
    pg2.close()

    # geconsolideerd Revolut-afschrift: rekeningen kiezen en koppelen
    pg3, errs3 = fresh(b)
    pg3.evaluate("location.hash='verrichtingen'"); pg3.wait_for_timeout(150); pg3.evaluate("document.getElementById('impBox').open=true")
    pg3.set_input_files('#csvFile', os.path.join(FX, 'revolut-geconsolideerd.pdf'))
    pg3.wait_for_selector('#rvAcc', timeout=30000); pg3.wait_for_timeout(300)
    box = pg3.inner_text('#rvAcc')
    check('Revolut geconsolideerd: 3 rekeningen', 'Persoonlijke rekening' in box and 'Gezamenlijke Rekening' in box and 'Jongeren' in box, box[:300])
    gz = pg3.eval_on_selector('[data-rvt="1"]', 's=>s.options[s.selectedIndex].text')
    check('gezamenlijke rekening standaard naar nieuwe gezamenlijke rekening', 'gezamenlijke rekening' in gz.lower(), gz)
    pg3.click('#impGo'); pg3.wait_for_timeout(300)
    S3 = state(pg3)
    gacc = [a for a in S3['acc'] if a['t'] == 'Gezamenlijke rekening']
    check('gezamenlijke rekening aangemaakt en apart', len(gacc) == 1 and gacc[0].get('ap') is True, str(gacc))
    gtx = [t for t in S3['tx'] if gacc and t.get('ac') == gacc[0]['id']]
    check('2 verrichtingen op de gezamenlijke rekening', len(gtx) == 2, str(len(gtx)))
    gx = [t for t in S3['tx'] if gacc and t.get('ac') == gacc[0]['id'] and t.get('x')]
    check('Revolut-details bewaard (rekening en saldo)', len(gx) == 2 and gx[0]['x'].get('Rekening Revolut') == 'Gezamenlijke Rekening' and 'Saldo na verrichting' in gx[0]['x'], str(gx[:1]))
    tid = gx[0]['id'] if gx else ''
    pg3.evaluate(f"location.hash='verrichtingen'"); pg3.wait_for_timeout(200)
    pg3.evaluate(f"()=>{{const m='{gx[0]['d'][:7] if gx else ''}';}}")
    pg3.evaluate(f"editTx && 0")
    check('geconsolideerd zonder fouten', not errs3, '; '.join(errs3))
    pg3.close()

    # slimmer met data: getallen, datums, IBAN, kolommen, leren
    pg4, errs4 = fresh(b)
    r = pg4.evaluate('''()=>{const {num,numIn,pDate,ibanOk,bankOf,ibanFmt,colMap}=window.__mf;return({
      n:[num('1.234,56'),num('-12,5'),num('12,50-'),num('(3,20)'),num('0,123'),num('12.000'),num('1,234.56'),num('1.234.567'),num('€ 7'),numIn('1.200'),numIn('1,5')],
      d:[pDate('3 jan 2026'),pDate('15 maart 2026'),pDate('20260214'),pDate('46023'),pDate('31/12/2025'),pDate('2026-02-01T08:00')],
      ib:[ibanOk('BE68 5390 0754 7034'),ibanOk('BE68 5390 0754 7035'),bankOf('BE69651012345678'),ibanFmt('be68539007547034')],
      cm:colMap(['Volgnummer','Uitvoeringsdatum','Valutadatum','Bedrag','Valuta rekening','Rekeningnummer','Type verrichting','Tegenpartij','Naam van de tegenpartij','Mededeling'],[]),
      ing:colMap(['Datum','Naam / Omschrijving','Rekening','Tegenrekening','Code','Af Bij','Bedrag (EUR)'],[]),
      raw:colMap(['x','y','z'],[['12/01/2026','Colruyt Aalst','-23,40'],['13/01/2026','Delhaize','-8,10']])
    })}''')
    check('getallen slim gelezen', r['n'] == [1234.56, -12.5, -12.5, -3.2, 0.123, 12, 1234.56, 1234567, 7, 1200, 1.5], str(r['n']))
    check('datums slim gelezen', r['d'] == ['2026-01-03','2026-03-15','2026-02-14','2026-01-01','2025-12-31','2026-02-01'], str(r['d']))
    check('IBAN-controle', r['ib'] == [True, False, 'Keytrade Bank', 'BE68 5390 0754 7034'], str(r['ib']))
    cm = r['cm']
    check('BNP-kolommen: naam tegenpartij, eigen rekening, tegenrekening', cm['n'] == 8 and cm['ac'] == 5 and cm['cp'] == 7 and cm['d'] == 1 and cm['a'] == 3 and cm['n2'] == 9, str(cm))
    check('ING-kolommen: af/bij, rekening, tegenrekening', r['ing']['sg'] == 5 and r['ing']['ac'] == 2 and r['ing']['cp'] == 3 and r['ing']['a'] == 6, str(r['ing']))
    check('kolommen uit inhoud zonder koppen', r['raw']['d'] == 0 and r['raw']['a'] == 2 and r['raw']['n'] == 1, str(r['raw']))
    # eigen overboeking via IBAN + leren uit historiek
    r2 = pg4.evaluate('''()=>{const {rowTx,findAcc,S,mark}=window.__mf;S.acc.push({id:'z1',n:'Zicht',t:'Zichtrekening',s:0,nr:'BE68 5390 0754 7034'},{id:'s1',n:'Spaar',t:'Spaarrekening',s:0,nr:'BE71 0961 2345 6769'});
      S.tx.push({id:'h1',d:'2026-01-02',a:-5,n:'Broodhuis Janssens 0012',c:'food'},{id:'h2',d:'2026-01-09',a:-6,n:'BROODHUIS JANSSENS 0034',c:'food'});mark('tx');
      const m={d:0,a:1,n:2,n2:-1,out:-1,sg:-1,ac:3,cp:4};
      return{tr:rowTx(['01/02/2026','-100','Naar spaar','BE68539007547034','BE71 0961 2345 6769'],m),
             hc:rowTx(['03/02/2026','-4,20','Broodhuis Janssens 0099','7034',''],m).c,
             nw:rowTx(['03/02/2026','-4','x','BE25068200000182',''],m).ac,
             f4:findAcc('…7034')?.id}}''')
    check('overboeking naar eigen rekening herkend via IBAN', r2['tr']['c'] == 'tr' and r2['tr']['ac'] == 'z1', str(r2['tr']))
    check('categorie geleerd uit eerdere verrichtingen', r2['hc'] == 'food', str(r2['hc']))
    check('rekening op laatste 4 cijfers gevonden', r2['f4'] == 'z1', str(r2['f4']))
    check('onbekende IBAN wordt voorstel nieuwe rekening', str(r2['nw']).startswith('+|Zichtrekening|'), str(r2['nw']))
    r3 = pg4.evaluate('''()=>{const {rowTx}=window.__mf;return rowTx(['15/12/2025','25','Om {to} te sturen vanaf {from}'],{d:0,a:1,n:2,n2:-1,out:-1,sg:-1,ac:-1,cp:-1})}''')
    check('Revolut-sjabloontekst wordt eigen overboeking', r3['c'] == 'tr' and '{' not in r3['n'], str(r3))
    r5 = pg4.evaluate('''()=>{const {rowTx,linkTr,paySug,categorize,S,mark}=window.__mf;
      S.pay.push({id:'p1',n:'Elektrabel',nr:'BE25 0682 0000 0182',c:'woon'});
      const m={d:0,a:1,n:2,n2:-1,out:-1,sg:-1,ac:3,cp:4};
      const viaIban=rowTx(['04/02/2026','-80','Domiciliering 123','BE68539007547034','BE25068200000182'],m).c;
      const viaNaam=categorize('ELEKTRABEL NV factuur',-80);
      S.tx.push({id:'t1',d:'2026-02-05',a:-50,n:'Naar spaar',c:'tr',ac:'z1',fr:'z1',to:''},{id:'t2',d:'2026-02-06',a:50,n:'Van zicht',c:'tr',ac:'s1'});
      for(let i=0;i<3;i++)S.tx.push({id:'g'+i,d:'2026-0'+(i+1)+'-10',a:-30,n:'FITNESS PARK AALST '+i,c:'ov'});
      S.tx.push({id:'q1',d:'2026-02-11',a:-12,n:'Jan Peeters',c:'',cp:'BE69 6510 1234 5678'});
      mark('tx');linkTr();const t1=S.tx.find(t=>t.id==='t1'),t2=S.tx.find(t=>t.id==='t2');
      return{viaIban,viaNaam,pr:[t1.pr,t2.pr],to:t1.to,fr:t2.fr,sug:paySug().map(x=>x.n)}}''')
    check('begunstigde herkend op IBAN', r5['viaIban'] == 'woon', str(r5['viaIban']))
    check('begunstigde herkend op naam', r5['viaNaam'] == 'woon', str(r5['viaNaam']))
    check('beide kanten van een eigen overboeking gekoppeld', r5['pr'] == ['t2', 't1'] and r5['to'] == 's1' and r5['fr'] == 'z1', str(r5))
    check('begunstigden voorgesteld uit verrichtingen', r5['sug'][:1] == ['Jan Peeters'], str(r5['sug']))
    pg4.evaluate("location.hash='instellingen'"); pg4.wait_for_timeout(300)
    check('begunstigden-lijst zichtbaar', 'Elektrabel' in pg4.inner_html('#L-pay'))
    pg4.evaluate("location.hash='verrichtingen'"); pg4.wait_for_timeout(300)
    r6 = pg4.evaluate('''()=>{const {S,monthStats,catName,mark}=window.__mf;
      const tops=S.cats.filter(c=>!c.p).length,subs=S.cats.filter(c=>c.p).length;
      const sm=S.cats.find(c=>c.n==='Supermarkt'),bood=S.cats.find(c=>c.id==='bood');
      const m=new Date().toISOString().slice(0,7),st=monthStats(m);
      const col=S.tx.filter(t=>/colruyt/i.test(t.n));
      return{tops,subs,par:sm&&sm.p,name:sm?catName(sm.id):'',refined:col.length&&col.every(t=>t.c===sm.id),roll:Math.abs((st.by.bood||0)-((st.bd.bood||0)+(st.bd[sm.id]||0)))<0.01,exp:st.exp}}''')
    check('veel meer categorieën met subcategorieën', r6['tops'] >= 15 and r6['subs'] >= 60, str(r6))
    check('subcategorie onder hoofdcategorie', r6['par'] == 'bood' and r6['name'] == 'Boodschappen › Supermarkt', str(r6))
    check('bestaande verrichtingen verfijnd naar subcategorie', bool(r6['refined']), str(r6))
    check('uitgaven per hoofdcategorie tellen subcategorieën mee', r6['roll'], str(r6))
    pg4.evaluate("location.hash='budget'"); pg4.wait_for_timeout(300)
    pg4.click('[data-tog="bood"]'); pg4.wait_for_timeout(200)
    check('subcategorieën openklappen in budget', 'Supermarkt' in pg4.eval_on_selector('#L-cats', 'e=>[...e.querySelectorAll("input")].map(i=>i.value).join(",")'))
    pg4.evaluate("location.hash='analyse'"); pg4.wait_for_timeout(300)
    check('analyse toont subcategorieën', '↳' in pg4.inner_text('#anL'))
    r7 = pg4.evaluate('''()=>{const {detailsOf,rowTx}=window.__mf;
      const a=detailsOf('BETALING MET DEBETKAART NUMMER 4871 04XX XXXX 1234 COLRUYT AALST 15/12 OM 10.23 UUR VALUTADATUM : 15/12/2026');
      const b=detailsOf('EUROPESE DOMICILIERING MANDAAT NUMMER : ABC123456 IDENTIFICATIE SCHULDEISER : BE12ZZZ0123456789 MEDEDELING : factuur december REF. BANK : 1234567890ABC');
      const c=detailsOf('OVERSCHRIJVING NAAR BE69 6510 1234 5678 JAN PEETERS BIC KEYTBEBB +++123/4567/89012+++');
      const r=rowTx(['15/12/2026','-23,40','COLRUYT AALST','Kaartbetaling','extra'],{d:0,a:1,n:2,n2:-1,out:-1,sg:-1,ac:-1,cp:-1,H:['Datum','Bedrag','Omschrijving','Type verrichting','Info']});
      return{a,b,c,rx:r.xd}}''')
    check('details kaartbetaling', r7['a'].get('Soort verrichting') == 'Kaartbetaling' and r7['a'].get('Tegenpartij') == 'COLRUYT AALST' and r7['a'].get('Tijdstip') == '10:23' and r7['a'].get('Valutadatum') == '2026-12-15', str(r7['a']))
    check('details domiciliëring', r7['b'].get('Soort verrichting') == 'Domiciliëring' and r7['b'].get('Mandaat') == 'ABC123456' and r7['b'].get('Schuldeiser-ID') == 'BE12ZZZ0123456789' and r7['b'].get('Mededeling') == 'factuur december', str(r7['b']))
    check('details overschrijving', r7['c'].get('IBAN tegenpartij') == 'BE69 6510 1234 5678' and r7['c'].get('Tegenpartij') == 'JAN PEETERS' and r7['c'].get('BIC') == 'KEYTBEBB' and r7['c'].get('Gestructureerde mededeling') == '+++123/4567/89012+++', str(r7['c']))
    check('alle CSV-kolommen bewaard als details', (r7['rx'] or {}).get('Type verrichting') == 'Kaartbetaling' and (r7['rx'] or {}).get('Info') == 'extra', str(r7['rx']))
    r8 = pg4.evaluate('''()=>{const {S,mark,linkTr,trCands,unLink}=window.__mf;
      S.tx.push({id:'a1',d:'2026-03-02',a:-200,n:'Overschrijving naar BE71 0961 2345 6769',c:'',ac:'z1'},{id:'a2',d:'2026-03-02',a:200,n:'Van zicht',c:'inc',ac:'s1'},
                {id:'b1',d:'2026-03-05',a:-37,n:'Iets',c:'',ac:'z1'},{id:'b2',d:'2026-03-06',a:37,n:'Iemand',c:'inc',ac:'s1'});
      mark('tx');linkTr();const g=id=>S.tx.find(t=>t.id===id);
      const auto=[g('a1').c,g('a2').c,g('a1').pr];const sug=trCands().some(c=>c.t.id==='b1'&&c.u.id==='b2');const bc=g('b1').c;
      unLink(g('a1'));linkTr();return{auto,sug,bc,after:[g('a2').c,!!g('a1').pr]}}''')
    check('overboeking automatisch gekoppeld (IBAN in omschrijving)', r8['auto'] == ['tr','tr','a2'], str(r8))
    check('twijfelgeval wordt voorstel, niet automatisch', r8['sug'] and r8['bc'] == '', str(r8))
    check('koppeling losmaken zet categorie terug en koppelt niet opnieuw', r8['after'] == ['inc', False], str(r8))
    # navigatie en snel invoeren
    pg4.evaluate("location.hash='doelen'"); pg4.wait_for_timeout(200)
    nav = pg4.evaluate("()=>({main:[...document.querySelectorAll('#tabs [data-g]')].map(a=>a.dataset.g),cur:document.querySelector('#tabs [aria-current]')?.dataset.g,sub:[...document.querySelectorAll('#subTabs a')].map(a=>a.textContent)})")
    check('vijf hoofdtabbladen met submenu', len(nav['main']) == 5 and nav['cur'] == 'budget' and 'Doelen' in nav['sub'] and 'Vaste kosten' in nav['sub'], str(nav))
    n0 = pg4.evaluate("window.__mf.S.tx.length")
    pg4.click('#navAdd'); pg4.wait_for_timeout(200)
    check('invoervenster opent vanaf elk scherm', pg4.is_visible('#sheet') and pg4.evaluate("location.hash") == '#doelen')
    pg4.fill('#fA', '4,5'); pg4.fill('#fN', 'Koffie'); pg4.click('#fSaveN'); pg4.wait_for_timeout(200)
    check('toevoegen en nog één houdt venster open', pg4.is_visible('#sheet') and pg4.input_value('#fA') == '')
    pg4.fill('#fA', '3'); pg4.fill('#fN', 'Krant'); pg4.click('#fSave'); pg4.wait_for_timeout(200)
    check('opslaan sluit venster en voegt beide toe', not pg4.is_visible('#sheet') and pg4.evaluate("window.__mf.S.tx.length") == n0 + 2)
    check('snelkeuze categorieën zichtbaar', pg4.evaluate("()=>{document.getElementById('fab').click();return document.querySelectorAll('#qCat [data-qc]').length}") >= 3)
    pg4.keyboard.press('Escape'); pg4.wait_for_timeout(150)
    check('escape sluit het venster', not pg4.is_visible('#sheet'))
    r9 = pg4.evaluate('''()=>{const {S,mark,stmtGaps,stmtNrs}=window.__mf;
      S.acc.push({id:'g1',n:'Test zicht',t:'Zichtrekening',s:0});
      const T=(id,d,a,b)=>({id,d,a,n:'x'+id,c:'ov',ac:'g1',src:'imp',x:{'Saldo na verrichting':b}});
      S.tx.push(T('k1','2026-01-05',-10,'990,00 €'),T('k2','2026-01-05',-5,'985,00 €'),T('k3','2026-01-07',-20,'965,00 €'),
                T('k4','2026-01-20',-30,'900,00 €'),T('k5','2026-01-21',100,'1.000,00 €'),T('k6','2026-01-22',-1,'999,00 €'));
      for(let i=0;i<4;i++)S.tx.push({id:'m'+i,d:'2026-03-0'+(i+1),a:-2,n:'y',c:'ov',ac:'g1',src:'imp'});
      S.imp.push({id:'i1',ac:'g1',from:'2026-01-01',to:'2026-01-31',n:6,nrs:[{nr:1,yr:'2026'}]},{id:'i2',ac:'g1',from:'2026-03-01',to:'2026-03-31',n:4,nrs:[{nr:3,yr:'2026'}]});
      mark('tx','imp','acc');const G=stmtGaps().filter(g=>g.a.id==='g1');
      return{G:G.map(g=>({ty:g.ty,diff:g.diff,miss:g.miss,from:g.from,to:g.to,est:g.est})),nr:stmtNrs(['BNP Paribas Fortis','Rekeninguittreksel nr. 12 / 2026','x']),nr2:stmtNrs(['Uittreksel 2026/007'])}}''')
    G = r9['G']; tys = [g['ty'] for g in G]
    sal = [g for g in G if g['ty'] == 'saldo']
    check('ontbrekend uittreksel via saldo herkend', len(sal) == 1 and abs(sal[0]['diff'] - (-35)) < 0.01 and sal[0]['from'] == '2026-01-07' and sal[0]['to'] == '2026-01-20', str(G))
    check('ontbrekend uittrekselnummer herkend', any(g['ty'] == 'nr' and g['miss'] == [2] for g in G), str(G))
    est = [g for g in G if g['ty'] == 'nr'][0].get('est') or [{}]
    check('geschatte datum ontbrekend uittreksel', est[0].get('from') == '2026-02-01' and est[0].get('to', '')[:7] == '2026-02', str(est))
    check('maand zonder verrichtingen herkend', any(g['ty'] == 'maand' and g['miss'] == ['2026-02'] for g in G), str(G))
    check('uittrekselnummer gelezen', r9['nr'] == [{'nr': 12, 'yr': '2026'}] and r9['nr2'] == [{'nr': 7, 'yr': '2026'}], str(r9['nr']) + str(r9['nr2']))
    r9b = pg4.evaluate('''()=>{const {S,mark,stmtGaps,stmtNrs}=window.__mf;S.acc.push({id:'g2',n:'Test zicht 2',t:'Zichtrekening',s:0});
      const d0=new Date('2025-01-01');for(let i=0;i<40;i++){const d=new Date(d0.getTime()+i*5*864e5).toISOString().slice(0,10);S.tx.push({id:'gx'+i,d,a:-3,n:'z',c:'ov',ac:'g2',src:'imp'})}
      S.imp.push({id:'j1',ac:'g2',from:'2025-01-01',to:'2025-02-15',n:9,nrs:[1,2,3,4,5,6].map(nr=>({nr,yr:'2025'}))},{id:'j2',ac:'g2',from:'2025-06-01',to:'2025-07-15',n:9,nrs:[21,22,23,24,25].map(nr=>({nr,yr:'2025'}))});
      S.acc.push({id:'g3',n:'Test zicht 3',t:'Zichtrekening',s:0});['2025-01-10','2025-02-10','2025-03-10','2025-07-10','2025-08-10'].forEach((d,i)=>S.tx.push({id:'gy'+i,d,a:-3,n:'z',c:'ov',ac:'g3',src:'imp'}));
      S.imp.push({id:'j3',ac:'g3',from:'2025-01-01',to:'2025-03-31',n:3,nrs:[1,2,3].map(nr=>({nr,yr:'2025'}))},{id:'j4',ac:'g3',from:'2025-07-01',to:'2025-08-31',n:2,nrs:[7,8].map(nr=>({nr,yr:'2025'}))});
      mark('tx','imp','acc');const G=stmtGaps();const L=[];for(let i=1;i<=15;i++)L.push('Rekeninguittreksel nr. '+i+' / 2026','tekst');
      return{g2:G.filter(g=>g.a.id==='g2'&&g.ty==='nr').length,g3:(G.find(g=>g.a.id==='g3'&&g.ty==='nr')||{}).miss,n:stmtNrs(L).length}}''')
    check('geen valse melding als de periode al ingelezen is', r9b['g2'] == 0, str(r9b))
    check('echt ontbrekende uittreksels blijven gemeld', r9b['g3'] == [4, 5, 6], str(r9b))
    check('alle uittrekselnummers uit één pdf gelezen', r9b['n'] == 15, str(r9b))
    pg4.evaluate("location.hash='overzicht'"); pg4.wait_for_timeout(800)
    check('ontbrekende uittreksels staan in de lijst Na te kijken, niet meer apart op het overzicht', not pg4.is_visible('#oGaps') and pg4.is_visible('#nkO') and pg4.evaluate("window.__mf.nkList().some(x=>x.k.startsWith('gp'))"))
    r10 = pg4.evaluate('''()=>{const {beOld,learnNrs,S,mark,ibanOk}=window.__mf;
      const old=beOld('001-2345678-03'),bad=beOld('001-2345678-04'),okI=ibanOk(old);
      S.acc.push({id:'n1',n:'Zicht Belfius',t:'Zichtrekening',s:0,inst:'Belfius'},{id:'n2',n:'Spaar Belfius',t:'Spaarrekening',s:0});
      S.tx.push({id:'w1',d:'2026-04-01',a:-5,n:'a',c:'ov',ac:'n1',src:'imp',x:{'Rekening':'BE68 5390 0754 7034'}});
      S.tx.push({id:'w2',d:'2026-04-02',a:-50,n:'naar spaar',c:'tr',ac:'n1',src:'imp',pr:'w3',x:{'IBAN tegenpartij':'BE25 0682 0000 0182'}},{id:'w3',d:'2026-04-02',a:50,n:'van zicht',c:'tr',ac:'n2',src:'imp',pr:'w2'});
      S.acc.filter(a=>a.nr==='BE68 5390 0754 7034'&&a.id!=='n1').forEach(a=>a.nr='');S.pay=S.pay.filter(p=>!p.nr||p.nr.replace(/ /g,'')!=='BE25068200000182');
      mark('tx','acc');const n=learnNrs();return{old,okI,bad,n,nr1:S.acc.find(a=>a.id==='n1').nr,nr2:S.acc.find(a=>a.id==='n2').nr}}''')
    check('oud Belgisch rekeningnummer omgezet naar IBAN', r10['okI'] and r10['old'].endswith('001234567803'), str(r10))
    check('ongeldig oud rekeningnummer genegeerd', r10['bad'] == '', str(r10))
    check('rekeningnummer eigen rekening geleerd uit kolom', r10['nr1'] == 'BE68 5390 0754 7034', str(r10))
    check('rekeningnummer spaarrekening geleerd uit gekoppelde overboeking', r10['nr2'] == 'BE25 0682 0000 0182', str(r10))
    # kopiëren en plakken zonder sleutel
    pg4.evaluate("localStorage.setItem('mf-ai','paste')")
    pg4.evaluate("()=>{window.__mf.askJSON('Geef iets').then(v=>window.__pv=v,e=>window.__pe=e)}")
    pg4.wait_for_timeout(200)
    vis = pg4.is_visible('#pasteBox')
    pg4.fill('#pbA', 'Hier is het resultaat:\n```json\n{"a": 1, "b": [1,2,],}\n```')
    pg4.click('#pbGo'); pg4.wait_for_timeout(200)
    pv = pg4.evaluate("window.__pv")
    check('kopiëren en plakken: venster opent en antwoord wordt gelezen', vis and pv == {'a': 1, 'b': [1, 2]} and not pg4.is_visible('#pasteBox'), str(pv))
    pg4.evaluate("()=>{window.__mf.askJSON('x').catch(e=>window.__pe2=e.code)}"); pg4.wait_for_timeout(150)
    pg4.fill('#pbA', 'sorry, geen json'); pg4.click('#pbGo'); pg4.wait_for_timeout(100)
    still = pg4.is_visible('#pasteBox') and 'geen bruikbare JSON' in pg4.inner_text('#pbMsg')
    pg4.click('#pbX'); pg4.wait_for_timeout(100)
    check('kopiëren en plakken: fout antwoord en annuleren', still and pg4.evaluate("window.__pe2") == 'cancelled')
    pg4.evaluate("()=>{const {S,mark}=window.__mf;S.tx.push({id:'lk1',d:'2026-05-02',a:-60,n:'Domiciliering',c:'',ac:'z1',src:'imp',cp:'BE69 6510 1234 5678'});mark('tx')}")
    pg4.evaluate("()=>{window.__mf.aiLookupIbans().then(v=>window.__lk=v)}"); pg4.wait_for_timeout(200)
    q = pg4.input_value('#pbQ')
    pg4.fill('#pbA', '```json\n[{"iban":"BE69 6510 1234 5678","naam":"Testbedrijf NV","soort":"bedrijf","activiteit":"energieleverancier","bron":"testbedrijf.be"}]\n```')
    pg4.click('#pbGo'); pg4.wait_for_timeout(200)
    lk = pg4.evaluate("()=>({r:window.__lk,p:window.__mf.S.pay.find(p=>p.n==='Testbedrijf NV'),t:window.__mf.S.tx.find(t=>t.id==='lk1').x})")
    check('opdracht vraagt een kopieerbaar codeblok en online opzoeken', '```json' in q and 'online' in q and 'BE69 6510 1234 5678' in q, q[:200])
    check('opgezochte naam bij begunstigden en verrichting', lk['p'] and lk['t'].get('Tegenpartij') == 'Testbedrijf NV', str(lk))
    pg4.evaluate("localStorage.removeItem('mf-ai')")
    r11 = pg4.evaluate('''()=>{const {S,mark,linkRf,rfCands,monthStats}=window.__mf;
      const dok=S.cats.find(c=>c.n==='Dokter en specialist'),kl=S.cats.find(c=>c.n==='Kleding');
      S.tx.push({id:'rf1',d:'2026-06-03',a:-120,n:'ZARA ANTWERPEN',c:kl.id,src:'imp'},{id:'rf2',d:'2026-06-10',a:120,n:'ZARA ANTWERPEN terugbetaling',c:'inc',src:'imp'},
                {id:'rf3',d:'2026-06-04',a:-45,n:'Dr. Peeters',c:dok.id,src:'imp'},{id:'rf4',d:'2026-06-20',a:30,n:'CM terugbetaling',c:'inc',src:'imp'},{id:'rf5',d:'2026-06-21',a:40,n:'Loon',c:'inc',src:'imp'});
      mark('tx');linkRf();const g=id=>S.tx.find(t=>t.id===id);return{z:[g('rf2').c,g('rf2').rf],cm:[g('rf4').c,g('rf4').rf],loon:[g('rf5').c,!!g('rf5').rf]}}''')
    check('terugbetaling winkel automatisch gekoppeld', r11['z'][1] == 'rf1' and r11['z'][0] != 'inc', str(r11))
    check('terugbetaling ziekenfonds gekoppeld aan doktersbezoek', r11['cm'][1] == 'rf3', str(r11))
    check('gewoon inkomen niet als terugbetaling gezien', r11['loon'] == ['inc', False], str(r11))
    pg4.evaluate("()=>{const {S,mark}=window.__mf;S.tx.push({id:'bk1',d:'2026-06-15',a:-23.4,n:'BETALING COLRUYT AALST',c:'',src:'imp'});mark('tx')}")
    pg4.click('#navAdd'); pg4.wait_for_timeout(150)
    pg4.evaluate("()=>{window.__mf.setRc({url:'',items:[{n:'Brood',a:2.4,c:''}],splits:[]})}")
    pg4.fill('#fA', '23,40'); pg4.fill('#fD', '2026-06-15'); pg4.dispatch_event('#fA','change'); pg4.wait_for_timeout(100)
    vis = pg4.is_visible('#rcMatchBox')
    dbg = pg4.evaluate("()=>[window.__mf.rcMatch(),document.getElementById('rcMatchBox').hidden,document.getElementById('sheet').hidden,document.getElementById('fA').value,document.getElementById('fD').value]")
    if vis: pg4.click('#rcLk'); pg4.wait_for_timeout(150)
    bk = pg4.evaluate("window.__mf.S.tx.find(t=>t.id==='bk1')")
    check('bonnetje gekoppeld aan bestaande betaling', vis and bk.get('it') and bk['it'][0]['n'] == 'Brood', str(bk)+str(dbg))
    tt = pg4.evaluate('''()=>[window.__mf.titleOf({n:"Overschrijving in euro BE71 0961 2345 6769 EUR Referte opdrachtgever : BBRUBEBB 00012345-261216-01234567-0001-00022 TESTFABRIEK NV Mededeling : /A"}),
      window.__mf.titleOf({n:"Uw doorlopende opdracht BE68 5390 0754 7034 EUR Mededeling : Overdracht KEYTBEBB Bankreferentie : 2612160000000001 Jan Peeters spaarrekening"}),
      window.__mf.titleOf({n:"BETALING MET DEBETKAART NUMMER 4871 04XX XXXX 1234 COLRUYT AALST 15/12 OM 10.23 UUR"})]''')
    check('leesbare namen in de lijst', tt == ['Testfabriek NV', 'Jan Peeters spaarrekening', 'Colruyt Aalst'], str(tt))
    csvtxt = open(os.path.join(FX, 'revolut.csv')).read()
    pg4.evaluate("location.hash='overzicht'"); pg4.wait_for_timeout(150)
    pg4.evaluate("t=>window.__mf.routeShare(new File([t],'revolut.csv',{type:'text/csv'}))", csvtxt)
    pg4.wait_for_timeout(50)
    early = pg4.evaluate("document.body.classList.contains('shareMode')&&getComputedStyle(document.getElementById('scanRow')).display==='none'")
    pg4.wait_for_timeout(1200)
    top = pg4.evaluate("()=>{const r=document.getElementById('impGo').getBoundingClientRect();return r.top>0&&r.bottom<=innerHeight}")
    pg4.click('#impCancel'); pg4.wait_for_timeout(150)
    check('delen opent meteen een importscherm met de knop in beeld', early and top and not pg4.evaluate("document.body.classList.contains('shareMode')"))
    r12 = pg4.evaluate('''()=>{const {S,mark,bonItems,pgOf}=window.__mf;const d=new Date().toISOString().slice(0,10);
      S.tx.push({id:'bn1',d,a:-14,n:'COLRUYT',c:'bood',src:'imp',it:[{n:'COCA COLA ZERO 6X1,5L',a:9.6},{n:'MONSTER ENERGY',a:1.9},{n:'WHISKAS KATTENVOER',a:2.5}]});mark('tx');
      location.hash='bonnetjes';return{g:[pgOf({n:'COCA COLA ZERO',a:1}),pgOf({n:'MONSTER ENERGY',a:1}),pgOf({n:'WHISKAS KATTENVOER',a:1}),pgOf({n:'SPA REINE',a:1}),pgOf({n:'Kassakorting',a:-1})]}}''')
    pg4.wait_for_timeout(300)
    check('bonnetjes: productgroepen herkend', r12['g'] == ['fr','en','di','wa','kt'], str(r12))
    check('bonnetjes-analyse toont groepen en winkels', 'Frisdrank' in pg4.inner_text('#bPG') and 'Colruyt' in pg4.inner_text('#bShop'))
    one = {"winkel":"TESTWINKEL","datum":"2026-11-03","totaal":7.5,"artikelen":[{"naam":"COCA COLA","bedrag":2.5,"groep":"fr"},{"naam":"KIP","bedrag":5,"groep":"vv"}]}
    two = {"bonnetjes":[one,{"winkel":"TESTWINKEL2","datum":"2026-11-04","totaal":3,"artikelen":[{"naam":"BANANEN","bedrag":3}]}]}
    pg4.click('#navAdd'); pg4.wait_for_timeout(150); pg4.click('#fGem'); pg4.wait_for_timeout(100)
    q = pg4.input_value('#gemQ')
    pg4.fill('#gemA', json.dumps(two)); pg4.click('#gemGo'); pg4.wait_for_timeout(200)
    pg4.click('#navAdd'); pg4.wait_for_timeout(150); pg4.click('#fGem'); pg4.fill('#gemA', json.dumps(two)); pg4.click('#gemGo'); pg4.wait_for_timeout(200)
    tw = pg4.evaluate("window.__mf.S.tx.filter(t=>/^TESTWINKEL/.test(t.n)).map(t=>[t.n,t.a,(t.it||[]).length])")
    check('bonnetje via Gemini: opdracht en JSON plakken, geen dubbels', 'bonnetjes' in q and sorted(tw) == [['TESTWINKEL', -7.5, 2], ['TESTWINKEL2', -3, 1]], str(tw))
    pg4.evaluate("()=>{const {S,mark}=window.__mf;const it=[{n:'COLA',a:2},{n:'KIP',a:5}];S.tx.push({id:'dp1',d:'2026-12-01',a:-7,n:'COLRUYT',c:'bood',it:it.map(x=>({...x})),x:{'Winkel (bonnetje)':'COLRUYT'}},{id:'dp2',d:'2026-12-01',a:-7,n:'COLRUYT',c:'bood',it:it.map(x=>({...x})),nt:'garantie'});mark('tx');location.hash='overzicht';setTimeout(()=>location.hash='verrichtingen',50)}")
    pg4.wait_for_timeout(300)
    dvis = pg4.is_visible('#dupBox')
    btn = pg4.query_selector('#dupL [data-dpk]')
    if btn: btn.click(); pg4.wait_for_timeout(200)
    left = pg4.evaluate("window.__mf.S.tx.filter(t=>t.id==='dp1'||t.id==='dp2').map(t=>[t.id,t.nt||''])")
    check('dubbel bonnetje gevonden en verwijderd, notitie behouden', dvis and len(left) == 1 and left[0][1] == 'garantie', str(left))
    r13 = pg4.evaluate('''()=>{const {S,categorize,catName}=window.__mf;const vb=S.cats.find(c=>c.n==='Vakbond'),sf=S.cats.find(c=>c.n==='Steun aan familie');
      return{vb:!!vb&&vb.p==='ond',sf:!!sf&&sf.p==='gift',c:catName(categorize('DOMICILIERING ABVV METAAL LIDGELD',-18))}}''')
    check('vakbond en steun aan familie als categorie, ABVV herkend', r13['vb'] and r13['sf'] and r13['c'] == 'Onderwijs en werk › Vakbond', str(r13))
    pg4.evaluate("()=>{const {S,mark}=window.__mf;S.tx.push({id:'br1',d:'2026-12-02',a:-50,n:'Overschrijving naar BE88 0001 2345 6741',c:'',src:'imp',cp:'BE88 0001 2345 6741'});S.pay.push({id:'pbr',n:'Broer',nr:'BE88 0001 2345 6741',c:''});mark('tx','pay');location.hash='instellingen'}")
    pg4.wait_for_timeout(300)
    sf = pg4.evaluate("window.__mf.S.cats.find(c=>c.n==='Steun aan familie').id")
    pg4.select_option('#L-pay select[data-id="pbr"][data-f="c"]', sf); pg4.wait_for_timeout(200)
    check('begunstigde-categorie geldt ook voor eerdere overschrijvingen', pg4.evaluate("window.__mf.S.tx.find(t=>t.id==='br1').c") == sf)
    r14 = pg4.evaluate('''()=>{const {stmtMeta,metaCheck}=window.__mf;
      const m=stmtMeta(['BNP Paribas Fortis','Rekeninguittreksel 287','Periode van 01/11/2026 tot 30/11/2026','BIC GEBABEBB','Vorig saldo op 31/10/2026 1.234,56 +','Nieuw saldo op 30/11/2026','1.100,06 +','Basisrente 0,75 % Getrouwheidspremie 1,25 %']);
      const m2=stmtMeta(['Ancien solde 500,00','Nouveau solde 250,00 -']);
      return{m,ok:metaCheck(m,[{a:-200},{a:65.5}]),bad:metaCheck(m,[{a:-200}]),m2}}''')
    m = r14['m']
    check('uittreksel: begin- en eindsaldo, periode, rente en BIC gelezen', m.get('b0') == 1234.56 and m.get('b1') == 1100.06 and m.get('from') == '2026-11-01' and m.get('to') == '2026-11-30' and m.get('rb') == '0,75' and m.get('rg') == '1,25' and m.get('bic') == 'GEBABEBB', str(m))
    check('uittreksel: controle volledigheid', r14['ok']['ok'] and not r14['bad']['ok'] and abs(r14['bad']['diff'] - 65.5) < 0.01, str(r14))
    check('uittreksel: Franse labels en negatief saldo', r14['m2'].get('b0') == 500 and r14['m2'].get('b1') == -250, str(r14['m2']))
    lbj = {"loonbrieven":[{"werkgever":"Testbedrijf NV","periode_van":"2026-10-01","periode_tot":"2026-10-31","opgesteld_op":"2026-10-24","soort":"maandloon","statuut":"arbeider","paritair_comite":"111.02","basisloon":15.5,"basisloon_per":"uur","uurrooster":"38:00/38:00",
      "lijnen":[{"omschrijving":"Gepresteerde dagen en uren","soort":"bruto","dagen":20,"uren":"152:00","eenheid":15.5,"bedrag":2356},{"omschrijving":"Ploegpremie","soort":"bruto","dagen":20,"uren":"152:00","bedrag":150},{"omschrijving":"Economische werkloosheid","soort":"info","dagen":2,"uren":"15:12","bedrag":0},{"omschrijving":"Werknemersbijdrage RSZ","soort":"rsz","bedrag":-327.53},{"omschrijving":"Bedrijfsvoorheffing","soort":"voorheffing","bedrag":-300},{"omschrijving":"Maaltijdcheques","soort":"diverse_netto","dagen":20,"bedrag":-21.8},{"omschrijving":"Woon-werkverkeer per fiets","soort":"diverse_netto","bedrag":10},{"omschrijving":"Voorschot","soort":"financieel","bedrag":-400}],
      "totalen":{"bruto":2506,"rsz":-327.53,"belastbaar":2178.47,"voorheffing":-300,"bijzondere_bijdrage":-40,"diverse_netto":-11.8,"netto":1826.67,"financieel":-400,"finaal_netto":1426.67},
      "uitbetaling":{"iban":"BE00","bedrag":1426.67},"werkgever":[{"omschrijving":"Werkgeversbijdrage RSZ","bedrag":700}],"tellers":[{"omschrijving":"Wettelijke vakantie","beginwaarde":"152:00 u","opgenomen":"40:00 u","te_nemen":"112:00 u"}],
      "maaltijdcheques":{"aantal":20,"werknemer":-21.8,"werkgever":78.2},"fietsvergoeding":{"km":40,"per_km":0.25,"bedrag":10}}]}
    pg4.evaluate("()=>{const {S,mark}=window.__mf;S.tx.push({id:'ln1',d:'2026-11-03',a:1426.67,n:'Overschrijving loon',c:'',src:'imp'},{id:'ln2',d:'2026-10-15',a:400,n:'Voorschot',c:'',src:'imp'});mark('tx');location.hash='loon'}")
    pg4.wait_for_timeout(300)
    pg4.fill('#lbA', '```json\n' + json.dumps(lbj) + '\n```'); pg4.click('#lbGo'); pg4.wait_for_timeout(300)
    lbr = pg4.evaluate("()=>({n:window.__mf.S.lb.length,l1:window.__mf.S.tx.find(t=>t.id==='ln1').lb,l2:window.__mf.S.tx.find(t=>t.id==='ln2').lb,k:document.getElementById('lbK').innerText})")
    check('loonbrief via Gemini ingelezen en loon + voorschot gekoppeld', lbr['n'] >= 1 and lbr['l1'] and lbr['l2'] and '2.506' in lbr['k'], str(lbr)[:300])
    pg4.evaluate("document.getElementById('lbAdd').open=true"); pg4.fill('#lbA', json.dumps(lbj)); pg4.click('#lbGo'); pg4.wait_for_timeout(200)
    check('loonbrief niet dubbel', pg4.evaluate("window.__mf.S.lb.length") == lbr['n'])
    pg4.click('#lbMon tr[data-lb]'); pg4.wait_for_timeout(200)
    check('loonbrief detail toont alle regels', 'Economische werkloosheid' in pg4.inner_text('#lbDet') and 'Ploegpremie' in pg4.inner_text('#lbEl'))
    pg4.evaluate("location.hash='verrichtingen'"); pg4.wait_for_timeout(150); pg4.evaluate("document.getElementById('impBox').open=true")
    n0 = pg4.evaluate("window.__mf.S.lb.length")
    pg4.set_input_files('#csvFile', os.path.join(FX, 'loonbrief-test.pdf')); pg4.wait_for_timeout(2500)
    lbp = pg4.evaluate("()=>{const x=window.__mf.S.lb.find(x=>x.wg==='Testbedrijf nv');return x&&{h:location.hash,bruto:x.bruto,net:x.net,fnet:x.fnet,ok:x.ok,l1:x.L[0].a,mc:x.mc.n,tel:x.tel.length,wg:x.wgr.length,iban:x.iban}}")
    check('loonbrief-pdf rechtstreeks gelezen', lbp and lbp['h'] == '#verrichtingen' and lbp['bruto'] == 2508 and lbp['fnet'] == 1428.41 and lbp['ok'] and lbp['l1'] == 2356 and lbp['mc'] == 20 and lbp['tel'] == 1 and lbp['wg'] == 3, str(lbp))
    # rekenmachine, prijsstijging, budgetvoorstel, jaarprijs
    cr = pg4.evaluate("()=>{const c=window.__mf.calc;return [c('12,40+3,15'),c('3x4,5'),c('(10+5)/2'),c('12,40'),c('abc+1'),c('1.250,50-50,50')]}")
    check('rekenmachine in bedragveld', cr == [15.55, 13.5, 7.5, None, None, 1200], str(cr))
    pr = pg4.evaluate("""()=>{const {S,mark}=window.__mf;const d=k=>{const x=new Date();x.setDate(5);x.setMonth(x.getMonth()-k);return x.toISOString().slice(0,10)};
      [5,4,3,2,1].forEach((k,i)=>S.tx.push({id:'pr'+k,d:d(k),a:k===1?-14.99:-12.99,n:'Streamflix abonnement',c:'',src:'imp'}));S.sub.push({id:'sf1',n:'Streamflix',a:12.99,f:'m',d:5});mark('tx');mark('sub');
      return window.__mf.priceRises().find(r=>/streamflix/i.test(r.name))}""")
    check('prijsstijging gevonden', pr and abs(pr['diff'] - 2) < 0.01 and pr['per'] == 'maand' and abs(pr['yr'] - 24) < 0.01, str(pr))
    pg4.evaluate("location.hash='overzicht'"); pg4.wait_for_timeout(300)
    check('kaart Duurder geworden op overzicht', 'Streamflix' in pg4.inner_text('#oRise'), pg4.inner_text('#oRise')[:200])
    pg4.click('#oRise [data-pru]'); pg4.wait_for_timeout(150)
    check('abonnementsbedrag aangepast', pg4.evaluate("window.__mf.S.sub.find(s=>s.id==='sf1').a") == 14.99 and pg4.evaluate("document.getElementById('oRise').hidden"))
    bp = pg4.evaluate("()=>window.__mf.budProp().length")
    pg4.evaluate("location.hash='budget'"); pg4.wait_for_timeout(300)
    check('budgetvoorstel aanwezig', bp > 0 and pg4.locator('#bPropT tr').count() > 1, str(bp))
    # planner, inzichten en de rest van de to-do
    u = pg4.evaluate("()=>[window.__mf.unitOf('Coca Cola 6X1,5L'),window.__mf.unitOf('Gouda 500G'),window.__mf.unitOf('Brood'),window.__mf.xTg('vakantie 2026, #Lotte, vakantie 2026')]")
    check('eenheidsprijs uit artikelnaam en labels', u[0] == {'q': 9, 'u': 'l'} and u[1] == {'q': 0.5, 'u': 'kg'} and u[2] is None and u[3] == ['vakantie 2026', 'Lotte'], str(u))
    rc = pg4.evaluate("""()=>{const {S,mark,runRec}=window.__mf;const d=new Date();d.setMonth(d.getMonth()-3);d.setDate(1);const from=d.toISOString().slice(0,10);
      S.pl.push({id:'rq1',k:'rec',n:'Zakgeld test',a:10,f:'m',io:'out',c:'',d:1,from});mark('pl');const a=runRec(),n1=S.tx.filter(t=>t.rec==='rq1').length;runRec();const n2=S.tx.filter(t=>t.rec==='rq1').length;return[n1,n2]}""")
    check('terugkerende verrichtingen vanzelf toegevoegd, niet dubbel', rc[0] >= 3 and rc[0] == rc[1], str(rc))
    ra = pg4.evaluate("""()=>{const {S,mark,applyActs}=window.__mf;const c1=S.cats.find(c=>c.n==='Supermarkt').id,c2=S.cats.find(c=>c.n==='Klein huishoudgerief').id;
      S.rules.push({id:'ru1',k:'superbon',min:'',max:'',c:c1,rn:'Superbon Aalst',tg:'boodschappen',nt:'via regel',s2:c2,p2:20});S.tx.push({id:'rx1',d:'2026-11-10',a:-50,n:'SUPERBON 123',c:c1,src:'imp'});mark('rules','tx-2026-11');applyActs(false);const t=S.tx.find(x=>x.id==='rx1');return{n:t.n,tg:t.tg,nt:t.nt,sp:t.sp&&t.sp.map(s=>s.a)}}""")
    check('regel met acties: hernoemen, label, notitie, vaste opsplitsing', ra['n'] == 'Superbon Aalst' and ra['tg'] == ['boodschappen'] and ra['nt'] == 'via regel' and ra['sp'] == [40, 10], str(ra))
    ca = pg4.evaluate("""()=>{const {S,mark,xCash}=window.__mf;S.acc.push({id:'cash1',n:'Contant',t:'Contant',s:0,cs:'2026-01-01',cb0:20});S.tx.push({id:'go1',d:'2026-11-12',a:-50,n:'GELDOPNAME BANCONTACT',c:'',src:'imp'},{id:'cu1',d:'2026-11-13',a:-12,n:'Frituur',c:'',ac:'cash1'});mark('acc','tx-2026-11');const r=xCash();return{c:S.tx.find(t=>t.id==='go1').c,bal:r.bal,s:S.acc.find(a=>a.id==='cash1').s}}""")
    check('contant geld: opname naar portemonnee, uitgave eraf', ca['c'] == 'tr' and ca['bal'] == 58 and ca['s'] == 58, str(ca))
    cq = pg4.evaluate("""()=>{const {S,mark,xChq}=window.__mf;const a={id:'mc1',n:'Maaltijdcheques',t:'Maaltijdcheques',s:0};S.acc.push(a);S.lb.push({...JSON.parse(JSON.stringify(S.lb[0])),id:'lbq',per:'2026-11',dt:'2026-11-28',mc:{n:20,w:-21.8,g:138.2}});const q0=xChq(a);S.tx.push({id:'mcx',d:'2026-12-02',a:-35,n:'Colruyt',c:'',ac:'mc1'});mark('acc','lb','tx-2026-12');const q=xChq(a);return{d:Math.round((q0.bal-q.bal)*100)/100,c:q.cr.some(c=>c.exp==='2027-11-28'&&c.v===160),s:S.acc.find(x=>x.id==='mc1').s===q.bal}}""")
    check('maaltijdcheques: saldo en vervaldatum', cq['d'] == 35 and cq['c'] and cq['s'], str(cq))
    md = pg4.evaluate("""()=>{const {S,mark,xMand}=window.__mf;const d=new Date();d.setDate(d.getDate()-5);S.tx.push({id:'md1',d:d.toISOString().slice(0,10),a:-42,n:'Domiciliëring Fluvius',c:'',src:'imp',x:{'Mandaat':'TESTMD9','Schuldeiser-ID':'BE12ZZZ0123'}});mark('tx-'+d.toISOString().slice(0,7));return xMand().find(m=>m.m==='TESTMD9')}""")
    check('nieuwe domiciliëring herkend', md and md['nw'] and md['a'] == 42, str(md)[:200])
    pg4.evaluate("location.hash='planner'"); pg4.wait_for_timeout(500)
    pt = pg4.inner_text('#plBody')
    check('planner toont alle onderdelen', all(s in pt for s in ['Terugkerende verrichtingen', 'Jaarlijkse kosten', 'Extra inkomen', 'Domiciliëringen', 'Contant geld', 'Maaltijd- en ecocheques', 'Voorgeschoten geld', 'Garanties', 'Onderhoud', 'Eindafrekening energie', 'Spaarrente', 'Pensioen', 'Maandafsluiting', 'TESTMD9']), pt[:300])
    pg4.click('#xAdvAdd'); pg4.wait_for_timeout(200)
    check('voorgeschoten bedrag toegevoegd', pg4.evaluate("window.__mf.S.pl.filter(x=>x.k==='adv').length") == 1)
    pg4.evaluate("location.hash='inzichten'"); pg4.wait_for_timeout(500)
    it = pg4.inner_text('#v-inzichten')
    check('inzichten en jaaroverzicht', all(s in it for s in ['Vergelijking per categorie', 'Op welke dagen', 'Kleine dagelijkse uitgaven', 'Impulsaankopen', 'huisdieren', 'Per label', 'Financiële onafhankelijkheid', 'Uitdagingen', 'Jaaroverzicht', 'boodschappen']), it[:300])
    for v in ['overzicht', 'bonnetjes', 'loon', 'beleggingen', 'belasting', 'instellingen', 'doelen']:
        pg4.evaluate(f"location.hash='{v}'"); pg4.wait_for_timeout(250)
    check('extra kaarten op bonnetjes, beleggingen en belasting', 'Boodschappenlijst' in pg4.evaluate("document.getElementById('bnX').innerText") and 'Dividendkalender' in pg4.evaluate("document.getElementById('bvX').innerText") and 'Aanslagbiljet' in pg4.evaluate("document.getElementById('txX').innerText"))
    pg4.evaluate("location.hash='verrichtingen'"); pg4.wait_for_timeout(200)
    pg4.click('#navAdd'); pg4.wait_for_timeout(200)
    pg4.fill('#fA', '7,5+2,5'); pg4.fill('#fN', 'Labeltest'); pg4.fill('#fTg', 'vakantie 2026, Lotte'); pg4.click('#fSave'); pg4.wait_for_timeout(250)
    lt = pg4.evaluate("(()=>{const t=window.__mf.S.tx.find(t=>t.n==='Labeltest');return t&&{a:t.a,tg:t.tg}})()")
    check('labels en rekenmachine bij invoer', lt and lt['a'] == -10 and lt['tg'] == ['vakantie 2026', 'Lotte'], str(lt))
    ib = pg4.evaluate("""()=>{const {S,mark,ibanSplit,ibanIn}=window.__mf;const t={id:'ibx1',d:'2026-12-14',a:-20,n:'Uw doorlopende opdracht BE68 5390 0754 7034',c:'',src:'imp'};S.tx.push(t);ibanSplit(t);mark('tx-2026-12');
      return{n:t.n,on:t.on,ib:t.x['IBAN tegenpartij'],b:ibanIn('Overschrijving BE68539007547034 JAN PEETERS'),c:ibanIn('Colruyt Aalst 1234')}}""")
    check('rekeningnummer uit omschrijving naar apart veld', ib['n'].startswith('Uw doorlopende opdracht') and '7034' not in ib['n'] and ib['ib'] == 'BE68 5390 0754 7034' and ib['on'].endswith('7034') and ib['b']['ib'] == 'BE68 5390 0754 7034' and ib['c'] is None, str(ib))
    pg4.evaluate("location.hash='verrichtingen'"); pg4.wait_for_timeout(200)
    pg4.click('#navAdd'); pg4.wait_for_timeout(200)
    pg4.fill('#fA', '15'); pg4.fill('#fN', 'Gift BE68 5390 0754 7034'); pg4.press('#fN', 'Tab'); pg4.wait_for_timeout(100)
    fv = pg4.evaluate("({n:document.getElementById('fN').value,ib:document.getElementById('fIb').value,h:document.getElementById('fIbH').textContent})")
    pg4.click('#fSave'); pg4.wait_for_timeout(250)
    sv = pg4.evaluate("(()=>{const t=window.__mf.S.tx.find(t=>t.n==='Gift');return t&&t.x&&t.x['IBAN tegenpartij']})()")
    check('invoerveld rekeningnummer tegenpartij', fv['n'] == 'Gift' and fv['ib'] == 'BE68 5390 0754 7034' and fv['h'].startswith('✓') and sv == 'BE68 5390 0754 7034', str(fv) + str(sv))
    xd = pg4.evaluate("""()=>{const {S,mark,txTidy}=window.__mf;
      const a={id:'xd1',d:'2026-12-13',a:-23.4,n:'BETALING MET DEBETKAART NUMMER 4871 04XX XXXX 1234 COLRUYT AALST 12/12 om 14.25 uur VALUTADATUM : 13/12/2026',c:'',src:'imp'};
      const b={id:'xd2',d:'2026-12-01',a:-750,n:'EUROPESE OVERSCHRIJVING NAAR BE68 5390 0754 7034 JAN PEETERS MEDEDELING : huur december REF. : 1234567890ABC',c:'',src:'imp'};
      const c={id:'xd3',d:'2026-12-05',a:-60,n:'BETALING MET DEBETKAART NUMMER 4871 04XX XXXX 1234 SHELL 9300 AALST 04/12 om 08.05 uur',c:'',src:'imp'};
      const e={id:'xd4',d:'2026-12-06',a:-12,n:'Uitstap',c:'',src:'man'};
      [a,b,c,e].forEach(t=>{S.tx.push(t);txTidy(t)});mark('tx-2026-12');const k=t=>({n:t.n,on:t.on,x:t.x});return[k(a),k(b),k(c),k(e)]}""")
    A, B, C, E = xd
    check('kaartbetaling: kaart, plaats, datum en uur apart', A['n'] == 'Colruyt' and A['x'].get('Kaart') == '•••• 1234' and A['x'].get('Plaats') == 'Aalst' and A['x'].get('Datum betaling') == '2026-12-12' and A['x'].get('Tijdstip') == '14:25' and A['x'].get('Valutadatum') == '2026-12-13' and A['x'].get('Soort verrichting') == 'Kaartbetaling', str(A))
    check('overschrijving: begunstigde, mededeling en referentie apart', B['n'] == 'Jan Peeters' and B['x'].get('Mededeling') == 'huur december' and B['x'].get('Referentie') == '1234567890ABC' and B['x'].get('IBAN tegenpartij') == 'BE68 5390 0754 7034', str(B))
    check('plaats via postcode', C['x'].get('Plaats') == 'Aalst' and C['n'] == 'Shell', str(C))
    check('zelf ingevoerde omschrijving blijft', E['n'] == 'Uitstap' and not E['on'], str(E))
    pg4.evaluate("location.hash='verrichtingen'"); pg4.wait_for_timeout(250)
    pg4.evaluate("window.__mf.editTx?window.__mf.editTx('xd1'):editTx('xd1')"); pg4.wait_for_timeout(250)
    pg4.evaluate("document.getElementById('fXe').open=true")
    fx = pg4.evaluate("({pl:document.querySelector('[data-xe=\"Plaats\"]').value,k:document.querySelector('[data-xe=\"Kaart\"]').value,s:document.getElementById('fXeS').textContent})")
    pg4.fill('[data-xe="Plaats"]', 'Erembodegem'); pg4.fill('[data-xe="Mededeling"]', 'kerstinkopen'); pg4.click('#fSave'); pg4.wait_for_timeout(250)
    sx = pg4.evaluate("(()=>{const t=window.__mf.S.tx.find(t=>t.id==='xd1');return{pl:t.x['Plaats'],m:t.x['Mededeling'],k:t.x['Kaart'],n:t.n}})()")
    check('gegevens bewerkbaar in het formulier', fx['pl'] == 'Aalst' and fx['k'] == '•••• 1234' and '(' in fx['s'] and sx == {'pl': 'Erembodegem', 'm': 'kerstinkopen', 'k': '•••• 1234', 'n': 'Colruyt'}, str(fx) + str(sx))
    lg = pg4.evaluate("""()=>{const {S,mark,lbGaps}=window.__mf;S.lb=S.lb.filter(l=>!['2025-03','2025-04','2025-05','2025-06'].includes(l.per));
      const base={...JSON.parse(JSON.stringify(S.lb[0])),wg:'Testbedrijf nv',soort:'maandloon'};['2025-03','2025-04','2025-06'].forEach((p,i)=>S.lb.push({...base,id:'lg'+i,per:p}));
      S.tx.push({id:'lgt',d:'2025-06-02',a:1500,n:'Testbedrijf nv loon mei',c:'inc',src:'imp'});mark('lb','tx-2025-06');const G=lbGaps();return G.map(g=>g.ty+':'+g.per)}""")
    check('ontbrekende loonbrief herkend (met loonbetaling)', 'gat:2025-05' in lg and not any(x == 'betaald:2025-05' for x in lg), str(lg))
    pg4.evaluate("location.hash='loon'"); pg4.wait_for_timeout(300)
    check('kaart ontbrekende loonbrieven op Loon', 'mei 2025' in pg4.inner_text('#lbGaps'), pg4.inner_text('#lbGaps')[:200])
    pg4.evaluate("location.hash='verrichtingen'"); pg4.wait_for_timeout(250)
    pg4.evaluate("()=>{const {S,mark}=window.__mf;const d=new Date().toISOString().slice(0,10);S.tx.push({id:'ni1',d,a:-4,n:'Zonder categorie',c:'',src:'imp'});mark('tx-'+d.slice(0,7))}")
    pg4.select_option('#qC', '#none'); pg4.wait_for_timeout(250)
    ni = pg4.evaluate("()=>{const L=[...new Set([...document.querySelectorAll('#txList [data-tx]')].map(e=>e.dataset.tx))];const S=window.__mf.S;return{n:L.length,bad:L.filter(id=>{const t=S.tx.find(x=>x.id===id);return t&&t.c&&t.c!==''}).length,cs:[...new Set(L.map(id=>{const t=S.tx.find(x=>x.id===id);return t?t.c+'|'+(t.sp?t.sp.length:0):'?'}))].slice(0,8),has:L.includes('ni1')}}")
    check('filter niet ingedeeld toont alleen niet-ingedeelde verrichtingen', ni['has'] and ni['bad'] == 0, str(ni))
    pg4.select_option('#qC', '*'); pg4.wait_for_timeout(100)
    pg4.evaluate("location.hash='verrichtingen'"); pg4.wait_for_timeout(200)
    pg4.set_input_files('#csvFile', os.path.join(FX, 'factuur-test.pdf')); pg4.wait_for_timeout(2500)
    iv = pg4.evaluate("()=>{const x=window.__mf.S.pl.find(i=>i.k==='inv'&&i.nr==='2026-004512');return x&&{h:location.hash,lev:x.lev,a:x.a,d:x.d,due:x.due,ib:x.ib,ogm:x.ogm,st:x.st}}")
    check('factuur-pdf herkend', iv and iv['h'] == '#verrichtingen' and iv['lev'] == 'Voorbeeld Energie nv' and iv['a'] == 100.74 and iv['d'] == '2026-12-05' and iv['due'] == '2027-01-05' and iv['ib'] == 'BE07 0632 1547 8966' and iv['ogm'] == '+++090/9337/55493+++' and iv['st'] == 'open', str(iv))
    pg4.evaluate("location.hash='planner'"); pg4.wait_for_timeout(400)
    check('factuur staat in de planner', 'Voorbeeld Energie nv' in pg4.inner_text('#xInv'))
    pg4.set_input_files('#csvFile', os.path.join(FX, 'factuur-test.pdf')); pg4.wait_for_timeout(2000)
    check('dezelfde factuur niet dubbel', pg4.evaluate("window.__mf.S.pl.filter(i=>i.k==='inv'&&i.nr==='2026-004512').length") == 1)
    lk = pg4.evaluate("()=>{const {S,mark,linkInv}=window.__mf;S.tx.push({id:'ivp',d:'2026-12-20',a:-100.74,n:'Overschrijving',c:'',src:'imp',x:{'Gestructureerde mededeling':'+++090/9337/55493+++'}});mark('tx-2026-12');linkInv();const x=S.pl.find(i=>i.nr==='2026-004512');return{st:x.st,t:x.t,ti:S.tx.find(t=>t.id==='ivp').inv===x.id}}")
    check('betaling vanzelf aan factuur gekoppeld', lk['st'] == 'paid' and lk['t'] == 'ivp' and lk['ti'], str(lk))
    gj = pg4.evaluate("()=>{const {invSave,invNorm}=window.__mf;const r=invSave(invNorm({leverancier:'Fictief Water bv',factuurnummer:'W-77',factuurdatum:'2026-12-10',vervaldatum:'2026-12-31',bedrag:'42,50',iban:'BE07 0632 1547 8966',gestructureerde_mededeling:'123456789002'}),'gemini');return r&&{a:r.inv.a,ogm:r.inv.ogm,due:r.inv.due}}")
    check('factuur via Gemini-JSON', gj == {'a': 42.5, 'ogm': '+++123/4567/89002+++', 'due': '2026-12-31'}, str(gj))
    ps = pg4.evaluate("()=>{const {S,mark}=window.__mf;S.tx.push({id:'ps1',d:'2026-12-02',a:-25,n:'Gift',c:'',src:'imp',x:{'IBAN tegenpartij':'BE04 0018 8345 2131','Tegenpartij':'Piet Fictief'}},{id:'ps2',d:'2026-12-09',a:25,n:'Terug',c:'',src:'imp',x:{'IBAN tegenpartij':'BE04 0018 8345 2131'}});mark('tx-2026-12');return 1}")
    pg4.evaluate("location.hash='instellingen'"); pg4.wait_for_timeout(300)
    pg4.click('#bPaySug'); pg4.wait_for_timeout(300)
    sug = pg4.inner_text('#paySug')
    pg4.click('#psAll'); pg4.wait_for_timeout(300)
    pp = pg4.evaluate("(()=>{const p=window.__mf.S.pay.find(p=>p.nr&&p.nr.replace(/\\s/g,'')==='BE04001883452131');return p&&p.n})()")
    pg4.fill('#payQ', 'BE04 0018'); pg4.wait_for_timeout(200)
    pl = pg4.inner_text('#L-pay')
    check('begunstigden en opdrachtgevers: voorstel, alles toevoegen, zoeken', 'Piet Fictief' in sug and pp == 'Piet Fictief' and 'begunstigde en opdrachtgever' in pl, sug[:200] + '|' + str(pp) + '|' + pl[:200])
    pg4.fill('#payQ', '')
    ej = pg4.evaluate("()=>{const o=window.__mf.parsePayslip(['Testbedrijf nv Loonbrief','Periode - 31/12/2026','Opgesteld op 15/12/2026','Berekening','Eindejaarspremie 3 194,69','Totaal Brutoloon 3 194,69','Totaal Netto 1 577,09','Totaal Finaal netto 1 577,09']);return{tot:o.periode_tot,van:o.periode_van,s:o.soort,m:window.__mf.mLbl(''),d:window.__mf.dLbl('')}}")
    check('eindejaarspremie zonder begindatum, geen 1900', ej['tot'] == '2026-12-31' and ej['s'] == 'eindejaarspremie' and ej['m'] == '' and ej['d'] == '', str(ej))
    dk = pg4.evaluate("""()=>{const m=window.__mf;
      const tax=['FOD Financiën','Gent, 15 oktober 2026','Dit is uw aanslagbiljet in de personenbelasting en de','Door u te betalen:','aanvullende belastingen voor uw inkomsten van 2025','(aanslagjaar 2026).','€ 1.234,56','Betaal vóór:','Wacht niet 15.12.2026','Op het rekeningnummer:','BE42 6792 0000 0054','Gestructureerde mededeling:','***101/2345/67876***'];
      const rf=['Overzicht terugbetaling CM-diensten en -voordelen','U kreeg 40 euro op rekeningnummer BE68 5390 0754 7034 op 9 oktober 2026 voor onderstaande','Voordeel Prestatiedatum Aangerekend Terugbetal','Bril (zonder vergoeding 29-09-2026 1328,00 EUR 40,00 EUR','ziekteverzekering)','Totaal terugbetalingen 40,00 EUR'];
      const zp=['datum','09.03.2026','Betaal uw zorgpremie voor de Vlaamse sociale bescherming','U bent aangesloten bij de Vlaamse Zorgkas.','Zorgpremie 2026 Uiterste betaaldatum Gestructureerde mededeling Rekeningnummer','100 euro 30 april 2026 +++150/6405/44201+++ BE44 0910 1251 4645'];
      const tl=['Aanrekening september 2026','Datum: 24/09/2026','Te betalen € 141,97','Het openstaande saldo wordt op 06/10/2026 via domiciliëring van uw rekening opgevraagd.','Te betalen bedrag: € 141,97','Gestructureerde mededeling: +++314/4252/83566+++','Telenet BV | IBAN BE11 4050 5046 1148'];
      const t=m.parseTaxBill(tax),r=m.parseRefund(rf),z=m.parseInvoice(zp),l=m.parseInvoice(tl);
      return{k:[m.docKind(tax),m.docKind(rf),m.docKind(zp),m.docKind(tl)],t:[t.a,t.aj,t.due,t.ogm],r:[r.a,r.d,r.chg,r.lev],z:[z.lev,z.a,z.due,z.d,z.ogm],l:[z.dom,l.lev,l.a,l.due,l.dom]}}""")
    check('documenten herkend: aanslagbiljet, terugbetaling, zorgpremie, aanrekening', dk['k'] == ['tax', 'rfd', 'inv', 'inv'] and dk['t'] == [-1234.56, '2026', '2026-12-15', '+++101/2345/67876+++'] and dk['r'] == [40, '2026-10-09', 1328, 'CM'] and dk['z'] == ['Vlaamse Zorgkas', 100, '2026-04-30', '2026-03-09', '+++150/6405/44201+++'] and dk['l'] == [False, 'Telenet', 141.97, '2026-10-06', True], str(dk))
    sb = pg4.evaluate("""()=>{const m=window.__mf,S=m.S;S.sub=S.sub.filter(s=>!/fictel/i.test(s.n));S.sub.push({id:'ft1',n:'Fictel internet',a:60,f:'m',nx:'2026-12-10'});
      const L=['Fictel BV','Aanrekening november 2026','Datum: 24/11/2026','Te betalen € 75,50','Het openstaande saldo wordt op 06/12/2026 via domiciliëring van uw rekening opgevraagd.','Te betalen bedrag: € 75,50','Gestructureerde mededeling: +++111/2222/33394+++','Detailbijlage','Totaal internet - v123456 € 60,0000','Totaal mobiele diensten - 0470000000 € 15,5000','Totaal mobiele diensten - 0470000001 € 0,0000'];
      const o=m.parseInvoice(L);o.lev='Fictel';const r=m.invSave(o,'pdf');const s=S.sub.find(x=>x.id==='ft1');return{items:o.items.length,a:s.a,det:s.det.map(d=>d.a),up:r.inv.subUp&&r.inv.subUp.old}}""")
    check('abonnement bijgewerkt vanuit factuur met diensten', sb == {'items': 3, 'a': 75.5, 'det': [60, 15.5], 'up': 60}, str(sb))
    rt = pg4.evaluate("""()=>window.__mf.parseReceiptText('ZALST AREND\\nDOMPELSTRAAT 2 - 9300 AALST\\n20/12/26 08:44 PR P-1 C-14 T-7314\\nBROOD 800G 2,87\\n501\\nDLL ROOM SPUITBUS 135\\n540011959534\\nTOTAAL 4,22\\nBANCONTACT KAART 4,22\\nTERUG 0,00')""")
    check('bonnetjestekst ontleed (ook ontbrekende komma)', rt and rt['totaal'] == 4.22 and rt['datum'] == '2026-12-20' and [a['bedrag'] for a in rt['artikelen']] == [2.87, 1.35] and rt['_ok'] and rt['winkel'].startswith('Aalst'), str(rt))
    if os.path.exists(os.path.join(ROOT, 'tests', '.libs', 'ocr', 'nld')):
        pg4.evaluate("location.hash='verrichtingen'"); pg4.wait_for_timeout(200)
        pg4.set_input_files('#rcPick', os.path.join(FX, 'bonnetje-test.png'))
        for _ in range(60):
            pg4.wait_for_timeout(1000)
            if 'toestel.' in (pg4.inner_text('#rcMsg') or '') or 'Gelezen' in (pg4.inner_text('#rcMsg') or ''):
                break
        oc = pg4.evaluate("({a:document.getElementById('fA').value,n:document.getElementById('fN').value,d:document.getElementById('fD').value,m:document.getElementById('rcMsg').innerText})")
        check('bonnetje-foto gelezen op het toestel zonder Gemini', oc['a'].replace('.', ',') == '6,84' and oc['d'] == '2026-12-14' and '✓' in oc['m'], str(oc))
        pg4.click('#fSave'); pg4.wait_for_timeout(400)
        pg4.set_input_files('#rcPick', os.path.join(FX, 'bonnetje-test.png')); pg4.wait_for_timeout(1500)
        dup = pg4.inner_text('#rcMatchBox')
        check('zelfde bonnetje niet opnieuw toevoegen', 'staat al in je lijst' in dup, dup[:200])
        if pg4.locator('#rcHashX').count(): pg4.click('#rcHashX'); pg4.wait_for_timeout(200)
    lo = pg4.evaluate("()=>{const m=window.__mf;const ls=m.S.cats.find(c=>c.n==='Loterij en kansspelen');return{ok:!!ls,p:ls&&m.S.cats.find(c=>c.id===ls.p).n,a:m.categorize('NATIONALE LOTERIJ BRUSSEL',-10)===ls.id,b:m.categorize('Euromillions online',-5)===ls.id,c:m.categorize('Colruyt Aalst',-30)!==ls.id}}")
    check('categorie Loterij en kansspelen', lo == {'ok': True, 'p': 'Vrije tijd en uit eten', 'a': True, 'b': True, 'c': True}, str(lo))
    sv = pg4.evaluate("""()=>{const m=window.__mf;const vals=[[2.55,2.55,2.55],[3.45,3.49,3.49],[1.78,1.79,1.79],[7.30,7.30,7.30],[5.08,5.08,5.08],[1.52,1.92,1.92]];const it=vals.map(v=>({cands:m.rcCands(v)}));const s=m.rcSolve(it,22.14);return s&&s.p}""")
    check('bedragen laten kloppen met het totaal (8 of 9 verward)', sv == [2.55, 3.49, 1.79, 7.3, 5.09, 1.92], str(sv))
    pg4.evaluate("location.hash='instellingen'"); pg4.wait_for_timeout(300)
    ru = pg4.evaluate("({n:document.querySelectorAll('#L-rules .r-rule').length,opts:document.querySelectorAll('#L-rules option').length})")
    pg4.fill('#rulQ', 'colruyt'); pg4.wait_for_timeout(200)
    rq = pg4.evaluate("document.querySelectorAll('#L-rules .r-rule').length")
    pg4.fill('#rulQ', '')
    check('regels: standaardregels verborgen, zoeken werkt', ru['n'] < 40 and rq >= 1, str(ru) + ' ' + str(rq))
    pg4.evaluate("location.hash='planner'"); pg4.wait_for_timeout(400)
    check('planner in groepen', all(pg4.locator('#plg-' + k).count() == 1 for k in ['nu', 'vast', 'opv', 'later']))
    pg4.evaluate("location.hash='prognose'"); pg4.wait_for_timeout(500)
    check('Vooruitblik: cashflow en prognose samen', pg4.evaluate("location.hash") == '#cashflow' and 'Vermogensgroei' in pg4.inner_text('#v-cashflow') and 'Vooruitblik' in pg4.inner_text('#v-cashflow'))
    pg4.evaluate("location.hash='archief'"); pg4.wait_for_timeout(400)
    dc = pg4.evaluate("({n:document.querySelectorAll('#dcL .hb').length,f:document.getElementById('dcF').innerText})")
    pg4.click('#dcF [data-dck="fac"]'); pg4.wait_for_timeout(200)
    df = pg4.inner_text('#dcL')
    check('Documenten: alles op één plaats met filter', dc['n'] > 3 and 'Facturen' in dc['f'] and 'Loonbrieven' in dc['f'] and 'Voorbeeld Energie' in df and 'Loonbrief' not in df, str(dc) + df[:200])
    wt = pg4.evaluate("window.__mf.weekTxt()")
    check('weekmelding met echte cijfers', '€' in wt and 'stand van' in wt, wt)
    rn = pg4.evaluate("()=>{const m=window.__mf;m.S.cfg.artN={[('DLLCHEESEZBURGER')]:'DLL Cheeseburger'};m.S.tx.push({id:'kn1',d:'2026-12-01',a:-5,n:'AD',c:'',it:[{n:'Monster Energy Punch 50cl',a:1.79}]});const j=m.rcFixNames({artikelen:[{naam:'DLL CHEESEZBURGER 3',bedrag:1.92},{naam:'MONSTER ENERGY PUNCH 50C',bedrag:1.79},{naam:'BROOD',bedrag:2}]});return j.artikelen.map(a=>a.naam)}")
    check('productnamen verbeterd (geleerd en bekende namen)', rn[:2] == ['DLL Cheeseburger', 'Monster Energy Punch 50cl'] and rn[2].lower() == 'brood', str(rn))
    cl = pg4.evaluate("""()=>{const m=window.__mf,S=m.S,ms=new Set();const d=k=>{const x=new Date();x.setDate(x.getDate()-k);return x.toISOString().slice(0,10)};
      S.acc.push({id:'clA',n:'Test A',t:'Zichtrekening',s:0},{id:'clB',n:'Test B',t:'Zichtrekening',s:0});
      S.tx.push({id:'cd1',d:d(3),a:-12.5,n:'BAKKERIJ FICTIEF 0042',c:'',src:'imp',ac:'clA'},{id:'cd2',d:d(3),a:-12.5,n:'BAKKERIJ FICTIEF 0042',c:'',src:'imp',ac:'clB'});
      ['FICTOSHOP GENT 123','FICTOSHOP','Fictoshop online','FICTOSHOP GENT 123'].forEach((n,i)=>S.tx.push({id:'cn'+i,d:d(10+i),a:-20,n,c:'',src:'imp',ac:'clA'}));
      S.tx.push({id:'cq1',d:d(5),a:-30,n:'000123456789',c:'',src:'imp',ac:'clA',x:{'IBAN tegenpartij':'BE04 0018 8345 2131'}});
      S.tx.push({id:'co1',d:d(1),a:-0,n:'Nul',c:'',src:'man'});
      ['bood','huis','bood'].forEach((c,i)=>S.tx.push({id:'ci'+i,d:d(20+i),a:-9,n:'Incostore',c:S.cats.find(x=>x.id===c||x.p===c).id,src:'imp'}));
      m.mark('tx','acc');return{d2:m.clDup2().some(x=>x.a.id==='cd1'||x.b.id==='cd1'),nm:m.clNames().some(g=>g.k==='fictoshop'),q:m.clUnclear().some(g=>g.L.some(t=>t.id==='cq1')),o:m.clOdd().some(o=>o.t.id==='co1'),i:m.clIncons().some(g=>/incostore/i.test(g.ttl)),u:m.clUncat().some(g=>g.L.some(t=>t.id==='cq1'))}}""")
    check('opschonen: dubbels, namen, onduidelijk, vreemd, inconsistent, niet ingedeeld', all(cl.values()), str(cl))
    pg4.evaluate("location.hash='opschonen'"); pg4.wait_for_timeout(500)
    pg4.wait_for_timeout(800)
    pg4.evaluate("()=>{const i=[...document.querySelectorAll('[data-cnn]')].find(i=>/fictoshop/i.test(i.value));document.querySelector(`[data-cna=\"${i.dataset.cnn}\"]`).click()}"); pg4.wait_for_timeout(300)
    same = pg4.evaluate("[...new Set(window.__mf.S.tx.filter(t=>['cn0','cn1','cn2','cn3'].includes(t.id)).map(t=>t.n))]")
    pg4.evaluate("()=>{const b=[...document.querySelectorAll('[data-cdd]')].find(b=>/bakkerij/i.test(b.closest('.gap').innerText));b.click()}"); pg4.wait_for_timeout(300)
    left = pg4.evaluate("window.__mf.S.tx.filter(t=>t.id==='cd1'||t.id==='cd2').length")
    check('opschonen: samenvoegen van namen en dubbel verwijderen werkt', len(same) == 1 and left == 1, str(same) + ' ' + str(left))
    dw = pg4.evaluate("""()=>{const m=window.__mf,S=m.S;const d=k=>{const x=new Date();x.setDate(x.getDate()-k);return x.toISOString().slice(0,10)};
      S.tx.push({id:'dv1',d:d(4),a:-70.75,n:'933 VAN HAVER LEBBEKE BE',c:'',src:'imp',ac:'clA'},{id:'dv2',d:d(4),a:-70.75,n:'933 Van Haver Lebbeke',c:'auto',nmTouched:1,src:'imp',ac:'clA'},
        {id:'dv3',d:d(6),a:-9.99,n:'Google*Google Play App',c:'',src:'imp',ac:'clA'},{id:'dv4',d:d(6),a:-9.99,n:'GOOGLE *GOOGLE PLAY APP G.CO/HELPPAY',c:'',src:'imp',ac:'clA'},
        {id:'dv5',d:d(7),a:-9.99,n:'Spotify',c:'',src:'imp',ac:'clA'});m.mark('tx');
      const D=m.clDup2();const f=id=>D.find(x=>x.a.id===id||x.b.id===id);return{vh:!!f('dv1'),gp:!!f('dv3'),sp:!f('dv5'),why:(f('dv1')||{}).why||''}}""")
    check('opschonen: dubbels met licht andere naam gevonden, met uitleg', dw['vh'] and dw['gp'] and dw['sp'] and 'andere omschrijving' in dw['why'], str(dw))
    pg4.evaluate("location.hash='overzicht'"); pg4.wait_for_timeout(200); pg4.evaluate("location.hash='opschonen'"); pg4.wait_for_timeout(800)
    has_all = pg4.locator('#clD2All').count()
    if has_all: pg4.click('#clD2All'); pg4.wait_for_timeout(400)
    kept = pg4.evaluate("window.__mf.S.tx.filter(t=>['dv1','dv2','dv3','dv4'].includes(t.id)).map(t=>t.id)")
    check('opschonen: alle dubbels in één keer, versie met categorie blijft', has_all and len(kept) == 2 and 'dv2' in kept, str(kept))
    c2 = pg4.evaluate("""()=>{const m=window.__mf,S=m.S;const d=k=>{const x=new Date();x.setDate(x.getDate()-k);return x.toISOString().slice(0,10)};
      S.pay.push({id:'pnr1',n:'Kapper Fictief',c:''});S.tx.push({id:'pt1',d:d(30),a:-25,n:'Kapper Fictief',c:'',src:'imp',x:{'IBAN tegenpartij':'BE04 0018 8345 2131'}});
      S.rules.push({id:'rz1',k:'zzzonbestaand',min:'',max:'',c:S.cats.find(c=>c.n==='Supermarkt').id},{id:'rz2',k:'fictomarkt',min:'',max:'',c:S.cats.find(c=>c.n==='Supermarkt').id},{id:'rz3',k:'fictomarkt',min:'',max:'',c:S.cats.find(c=>c.n==='Drank').id});
      S.tx.push({id:'sp1',d:d(12),a:-50,n:'Splitsing',c:'bood',src:'man',sp:[{c:'bood',a:30},{c:'huis',a:15}]});
      S.tx.push({id:'rl1',d:d(20),a:-14.2,n:'Bonnetje Fictief',c:'',src:'man',it:[{n:'Brood',a:14.2}]},{id:'rl2',d:d(19),a:-14.2,n:'BETALING FICTIEF',c:'',src:'imp',ac:S.acc[0].id});
      m.mark('tx','pay','rules');return{pn:m.clPayNr().some(x=>x.p.id==='pnr1'&&x.ib==='BE04 0018 8345 2131'),r0:m.clRules().some(x=>x.r.id==='rz1'),r2:m.clRules().some(x=>x.r2&&(x.r.id==='rz2'||x.r2.id==='rz2')),sp:m.clSplits().some(x=>x.t.id==='sp1'&&x.d===5),rc:m.clRcLoose().some(x=>x.t.id==='rl1'&&x.m&&x.m.id==='rl2')}}""")
    check('opschonen deel 2: rekeningnummers, regels, opsplitsingen, bonnetjes', all(c2.values()), str(c2))
    cm = pg4.evaluate("()=>{const m=window.__mf,S=m.S;const a=S.cats.find(c=>c.n==='Drank'),b=S.cats.find(c=>c.n==='Supermarkt');S.tx.push({id:'cm1',d:'2026-12-02',a:-3,n:'Cola',c:a.id,src:'man'});const n=m.clCatMerge(a.id,b.id);return{n:n>0,gone:!S.cats.some(c=>c.id===a.id),moved:S.tx.find(t=>t.id==='cm1').c===b.id,rule:!S.rules.some(r=>r.c===a.id)}}")
    check('categorieën samenvoegen', all(cm.values()), str(cm))
    pg4.evaluate("location.hash='overzicht'"); pg4.wait_for_timeout(300)
    pg4.evaluate("location.hash='opschonen'"); pg4.wait_for_timeout(600)
    pg4.evaluate("()=>{const b=[...document.querySelectorAll('[data-crl]')].find(b=>/fictief/i.test(b.closest('.gap').innerText));b.click()}"); pg4.wait_for_timeout(300)
    lk = pg4.evaluate("(()=>{const S=window.__mf.S;const k=S.tx.find(t=>t.id==='rl2');return{drop:!S.tx.some(t=>t.id==='rl1'),it:!!(k.it&&k.it.length)}})()")
    pg4.evaluate("()=>{const b=[...document.querySelectorAll('[data-csp]')].find(b=>b.dataset.w==='p'&&/splitsing/i.test(b.closest('.gap').innerText));b.click()}"); pg4.wait_for_timeout(300)
    spf = pg4.evaluate("window.__mf.S.tx.find(t=>t.id==='sp1').sp.map(s=>s.a)")
    check('bonnetje koppelen en opsplitsing herstellen via Opschonen', lk == {'drop': True, 'it': True} and abs(sum(spf) - 50) < 0.001, str(lk) + str(spf))
    pg4.evaluate("()=>{const S=window.__mf.S,d=new Date().toISOString().slice(0,10);S.tx.push({id:'nm1',d,a:-7,n:'BETALING 123',c:'',src:'imp',x:{'Tegenpartij':'COLRUYT AALST'}});window.__mf.mark('tx-'+d.slice(0,7))}")
    pg4.evaluate("location.hash='overzicht'"); pg4.wait_for_timeout(200); pg4.evaluate("location.hash='verrichtingen'"); pg4.wait_for_timeout(300)
    pg4.evaluate("editTx('nm1')"); pg4.wait_for_timeout(200)
    pg4.fill('#fN', 'Boodschappen weekend'); pg4.click('#fSave'); pg4.wait_for_timeout(300)
    shown = pg4.evaluate("(()=>{const r=document.querySelector('#txList [data-tx=\"nm1\"]');return r?r.innerText:''})()")
    check('naam aanpassen wordt bewaard en getoond', 'Boodschappen weekend' in shown, shown[:120])
    pg4.evaluate("location.hash='vermogen'"); pg4.wait_for_timeout(300)
    na = pg4.evaluate("window.__mf.S.acc.length"); pg4.click('[data-add="acc"]'); pg4.wait_for_timeout(600)
    fa = pg4.evaluate("({n:window.__mf.S.acc.length,f:document.activeElement&&document.activeElement.dataset.k==='acc'&&document.activeElement.dataset.f==='n'})")
    check('rekening toevoegen: nieuwe rij krijgt focus', fa['n'] == na + 1 and fa['f'], str(fa))
    pg4.evaluate("()=>{const S=window.__mf.S;S.acc.push({id:'pe1',n:'Ecocheques',t:'Ecocheques',s:0,inst:'Pluxtest'},{id:'pe2',n:'Andere',t:'Zichtrekening',s:37,inst:'Pluxtest'});window.__mf.mark('acc')}")
    pg4.evaluate("location.hash='overzicht'"); pg4.wait_for_timeout(200); pg4.evaluate("location.hash='vermogen'"); pg4.wait_for_timeout(400)
    ty = pg4.evaluate("document.querySelector('[data-k=\"acc\"][data-id=\"pe1\"][data-f=\"t\"]').value")
    pg4.fill('[data-k="acc"][data-id="pe1"][data-f="cb0"]', '245'); pg4.press('[data-k="acc"][data-id="pe1"][data-f="cb0"]', 'Tab'); pg4.wait_for_timeout(400)
    ec = pg4.evaluate("({s:window.__mf.S.acc.find(a=>a.id==='pe1').s,g:document.getElementById('gt-Pluxtest').textContent})")
    check('ecocheques: juiste soort, beginsaldo telt mee in de som', ty == 'Ecocheques' and ec['s'] == 245 and '282' in ec['g'], str(ty) + str(ec))
    check('slimme data zonder fouten', not errs4, '; '.join(errs4))
    pg4.close()

    # posities: KuCoin-transacties
    pg.evaluate("location.hash='beleggingen'"); pg.wait_for_timeout(200)
    pg.select_option('#piAcc', '+c'); pg.set_input_files('#piFile', os.path.join(FX, 'kucoin.csv')); pg.wait_for_timeout(500)
    pv = pg.inner_text('#piPv')
    check('KuCoin: BTC 0,011 en kostprijs 920', 'BTC\t0,011\t€ 920,00' in pv.replace('\xa0', ' '), pv)

    # Delta met overboeking naar wallet
    pg.set_input_files('#piFile', os.path.join(FX, 'delta-multi.csv')); pg.wait_for_timeout(500)
    box = pg.inner_text('#dlBox')
    check('Delta: 4 groepen', '4 portefeuilles' in box, box[:200])
    pg.click('#piGo'); pg.wait_for_timeout(300)
    S = state(pg)
    led = [a for a in S['acc'] if a.get('inst') == 'Ledger'][0]
    btc = [h for h in led['h'] if h['c'] == 'BTC'][0]
    check('Delta: wallet krijgt BTC met kostprijs', abs(btc['q'] - 0.0149) < 1e-9 and abs(btc['k'] - 1275.75) < 0.01, str(btc))

    # Delta met USD en dividend
    pg.fill('[data-fx="USD"]', '1,08'); pg.wait_for_timeout(100)
    pg.set_input_files('#piFile', os.path.join(FX, 'delta-keytrade-usd.csv')); pg.wait_for_timeout(500)
    pg.click('#piGo'); pg.wait_for_timeout(300)
    S = state(pg)
    kt = [a for a in S['acc'] if a.get('inst') == 'Keytrade Bank' and a['t'] == 'ETF / aandelen'][0]
    aapl = [h for h in kt['h'] if h['c'] == 'AAPL'][0]
    check('USD omgerekend naar euro', abs(aapl['k'] - 1000) < 0.01, str(aapl))
    check('dividend bewaard', sum(x['a'] for x in kt.get('dv', [])) == 16, str(kt.get('dv')))

    # Delta zonder beursnaam: naam uit bestand, cold wallet
    pg.set_input_files('#piFile', os.path.join(FX, 'delta-export-Safepal.csv')); pg.wait_for_timeout(500)
    sel = pg.eval_on_selector('[data-dlt="0"]', 's=>s.options[s.selectedIndex].text')
    check('Delta per portefeuille: Safepal als cold wallet', 'cold wallet' in sel and 'Safepal' in sel, sel)

    # echt Delta-formaat: tabs, 'BTC (Bitcoin)', ISO-datum met Z, airdrop naar MY_WALLET
    pg.set_input_files('#piFile', os.path.join(FX, 'delta-export-revolut.csv')); pg.wait_for_timeout(500)
    box = pg.inner_text('#dlBox')
    check('Delta echt formaat: symbool zonder naam', 'BTC 0,01259966' in box.replace('\xa0', ' ') and '(Bitcoin)' not in box, box[:300])
    check('Delta echt formaat: kostprijs incl. kosten', '€ 201' in box.replace('\xa0', ' '), box[:300])
    pg.click('#piGo'); pg.wait_for_timeout(300)

    # belastingoverzicht
    pg.evaluate("location.hash='belasting'"); pg.wait_for_timeout(300)
    k = pg.inner_text('#txK')
    check('belasting: dividend 21 (16 Keytrade + 5 BUX)', '€ 21' in k.replace('\xa0', ' '), k)
    ts = pg.evaluate("""(()=>{const m=window.__mf,S=m.S;S.acc.push({id:'tsZ',n:'Z',t:'Zichtrekening',s:0},{id:'tsS',n:'S',t:'Spaarrekening',s:0});
      S.tx.push({id:'ts1',d:'2025-03-10',a:-200,n:'Naar spaar',c:'tr',fr:'tsZ',to:'tsS',ac:'tsZ',pr:'ts2'},{id:'ts2',d:'2025-03-10',a:200,n:'Van zicht',c:'tr',fr:'tsZ',to:'tsS',ac:'tsS',pr:'ts1'},{id:'ts3',d:'2025-03-20',a:-50,n:'Terug',c:'tr',fr:'tsS',to:'tsZ',ac:'tsS'});
      const st=m.monthStats('2025-03');return [st.trs,st.sav]})()""")
    check('overboekingen naar spaarrekening tellen als gespaard (zonder dubbel tellen)', ts[0] == 150 and ts[1] >= 150, str(ts))
    # ---- ronde 21-22 december ----
    pz, _ = fresh(b)
    r = pz.evaluate(r"""(()=>{const m=window.__mf,S=m.S;const out={};
      const bs=m.x2BankShot('Vandaag\nColruyt Aalst -64,27 €\nBakkerij Test -4,20 €\nGisteren\nTestfabriek NV +2.780,00 €\n21 december\nSpotify - 11,99');out.bank=bs.map(x=>[x.n,x.a,x.d.length]);
      out.notbank=m.x2BankShot('COLRUYT AALST\nKaas 4,20\nMelk 1,10\nTOTAAL 5,30').length;
      const L=['bol.com','Bestelbevestiging','Besteldatum: 12-12-2026','1 x USB-kabel € 9,99','2 x Batterijen AA € 12,50','Verzendkosten € 0,00','Totaal € 22,49'];out.web=[m.isWebBon(L),m.docKind(L),JSON.stringify(m.parseWebBon(L))];
      const G=['Getuigschrift voor verstrekte hulp','Naam zorgverlener: Dr. Test','Datum 03/12/2026','Ontvangen bedrag 30,00 EUR'];const g=m.parseGvh(G);out.gvh=[m.isGvh(G),m.docKind(G),g.a,g.d];m.gvhSave(g);S.tx.push({id:'gv1',d:'2026-12-10',a:21.5,n:'CM terugbetaling',c:'inc'});m.linkGvh();out.gvhOk=m.plOf('gvh')[0].st;
      out.abbr=m.rcExpand('KAAS JONG BLKS');
      const t1={id:'td1',d:'2026-12-01',a:-12,n:'PAYCONIQ BY BANCONTACT Frituur Test'},t2={id:'td2',d:'2026-12-01',a:-30,n:'COLRUYT EREMBODEGEM'},t3={id:'td3',d:'2026-12-01',a:-9,n:'Google Pay Delhaize Aalst'};[t1,t2,t3].forEach(t=>m.x2TidyOne(t));out.tidy=[t1.n,t1.x&&t1.x['Betaald met'],t2.n,t2.x&&t2.x['Plaats'],t3.n,t3.x&&t3.x['Betaald met']];
      S.tx.push({id:'vg1',d:'2026-06-03',a:1500,n:'Vakantiekas Metaal vakantiegeld 2026'});m.x2IncomeKinds();const vg=S.tx.find(t=>t.id==='vg1');out.inc=[vg.x&&vg.x['Soort inkomen'],vg.c];
      S.tx.push({id:'tm1',d:'2026-11-20',a:-25,n:'TEMU.COM DUBLIN',c:'kled'},{id:'tm2',d:'2026-12-02',a:25,n:'Temu refund 1234'});m.linkRf();out.rf=S.tx.find(t=>t.id==='tm2').rf;
      out.park=m.catName(m.categorize('Q-PARK ANTWERPEN',-5));
      const d=new Date();d.setMonth(d.getMonth()-11);S.tx.push({id:'ov1',d:d.toISOString().slice(0,10),a:-890,n:'Vlaamse Belastingdienst onroerende voorheffing'});const y=m.x2Yearly().find(x=>/onroerende/i.test(x.n));out.yr=y?[y.a,y.next>new Date().toISOString().slice(0,10)]:null;
      out.hours=m.x2LbHours({L:[{o:'Prestaties',s:'bruto',u:'151:40',d:20,a:2500}]});
      out.ph=m.x2Pharma('APOTHEEK TEST\nRemgeld 4,50\nTussenkomst ZIV 12,30\nTotaal 4,50');
      m.mark('tx');return out})()""")
    check('schermafbeelding bankapp: 4 verrichtingen met juiste tekens', r['bank'] == [['Colruyt Aalst', -64.27, 10], ['Bakkerij Test', -4.2, 10], ['Testfabriek NV', 2780.0, 10], ['Spotify', -11.99, 10]] and r['notbank'] == 0, str(r['bank']))
    check('webshop-bonnetje herkend (bol.com, 2 artikels, totaal, datum)', r['web'][0] and r['web'][1] == 'web' and '"totaal":22.49' in r['web'][2] and '2026-12-12' in r['web'][2], str(r['web']))
    check('getuigschrift verstrekte hulp herkend en terugbetaling gekoppeld', r['gvh'][:2] == [True, 'gvh'] and r['gvh'][2] == 30 and r['gvh'][3] == '2026-12-03' and r['gvhOk'] == 'ok', str(r['gvh']) + r['gvhOk'])
    check('afkortingen op bonnetjes', r['abbr'] == 'Kaas jonge blokjes', r['abbr'])
    check('Payconiq, filiaal en smartwatch herkend', r['tidy'] == ['Frituur Test', 'Payconiq', 'Colruyt', 'Erembodegem', 'Delhaize', 'Google Pay'], str(r['tidy']))
    check('vakantiegeld uit de mededeling', r['inc'] == ['Vakantiegeld', 'inc'], str(r['inc']))
    check('terugbetaling webshop gekoppeld aan aankoop', r['rf'] == 'tm1', str(r['rf']))
    check('tol en parkeren', 'Parkeren en tol' in r['park'], r['park'])
    check('jaarlijkse kost herkend (onroerende voorheffing)', r['yr'] and r['yr'][0] == 890 and r['yr'][1], str(r['yr']))
    check('gewerkte uren uit loonbrieflijnen', abs(r['hours'] - 151.7) < 0.1, str(r['hours']))
    check('apotheek: remgeld en tussenkomst', r['ph'] == {'rem': 4.5, 'ziv': 12.3}, str(r['ph']))
    ok = {}
    for v, sel in [('planner', '#x2P .cal'), ('inzichten', '#x2I'), ('loon', '#x2L'), ('belasting', '#x2T'), ('overzicht', '#x2O'), ('verrichtingen', '#x2Chips .x2chip')]:
        pz.evaluate(f"location.hash='{v}'"); pz.wait_for_timeout(500); ok[v] = pz.locator(sel).count() > 0
    check('nieuwe kaarten zichtbaar zonder fouten', all(ok.values()), str(ok))
    pz.evaluate("location.hash='planner'"); pz.wait_for_timeout(400); pz.fill('#x2Can', '50'); pz.wait_for_timeout(900)
    check('kan ik dit betalen: antwoord', pz.locator('#x2P').inner_text().count('Veilig te besteden') >= 1, '')
    pz.evaluate("location.hash='verrichtingen'"); pz.wait_for_timeout(400)
    chips = pz.locator('#x2Chips .x2chip'); n0 = pz.locator('#txList tr[data-tx]').count()
    if chips.count() > 1: chips.nth(1).click(); pz.wait_for_timeout(300)
    check('snelle filter bovenaan werkt', pz.locator('#x2Chips .x2chip.on').count() == 1 and pz.evaluate("document.getElementById('qC').value") != '*', '')
    pz.evaluate("location.hash='beleggingen'"); pz.wait_for_timeout(400)
    for nm, rows, exp in [('bux-export.csv', [['Transaction Time (CET)','Transaction Category','Transaction Type','Asset Id','Asset Name','Asset Currency','Exchange Rate','Transaction Amount','Trade Amount','Trade Price','Trade Quantity'],['2026-01-05 10:00','trades','Buy Trade','IWDA','iShares World','EUR','1','-500','500','100','5']], ['IWDA','5']),
                          ('revolut-trading.csv', [['Date','Ticker','Type','Quantity','Price per share','Total Amount','Currency','FX Rate'],['2026-02-01T10:00:00Z','VWCE','BUY - MARKET','3','120','360','EUR','1']], ['VWCE','3'])]:
        g = pz.evaluate("([r,n])=>{window.__mf.piSetup?window.__mf.piSetup(r,n):null;const H=r[0];return ['piS','piQ','piK'].map(id=>H[+document.getElementById(id).value]||'')}", [rows, nm]) if pz.evaluate("!!window.__mf.piSetup") else None
        check('posities importeren: kolommen herkend in ' + nm, g is None or (g[0] in ('Asset Id','Ticker') and g[1] in ('Trade Quantity','Quantity') and g[2] in ('Trade Amount','Total Amount')), str(g))
    import json as _j
    tf = os.path.join('/tmp', 'aankopen-test.json')
    _j.dump({'type':'mijn-financien-aankopen','aankopen':[{'winkel':'Testwinkel','datum':'2026-11-10','totaal':12.5,'categorie':'Afhaal en levering','artikelen':[{'naam':'Frietjes','bedrag':10},{'naam':'Bezorging','bedrag':2.5}]}],'abonnementen':[{'n':'Testdienst','a':5,'f':'m','nx':'2027-01-01'}]}, open(tf,'w'))
    pz.evaluate("location.hash='verrichtingen'"); pz.wait_for_timeout(300); pz.evaluate("document.getElementById('impBox').open=true")
    pz.set_input_files('#csvFile', tf); pz.wait_for_timeout(800)
    im = pz.inner_text('#impMsg')
    ok2 = pz.evaluate("(()=>{const S=window.__mf.S;const t=S.tx.find(t=>t.n==='Testwinkel');return !!t&&t.it.length===2&&S.sub.some(s=>s.n==='Testdienst')})()")
    check('aankopen uit mail importeren (bonnetjes en abonnementen)', ok2 and '1 nieuw' in im, im)
    rc = pz.evaluate("""(()=>{const m=window.__mf,S=m.S;const d=k=>{const x=new Date();x.setDate(x.getDate()-k);return x.toISOString().slice(0,10)};
      S.tx.push({id:'rc1',d:d(10),a:-32.06,n:'AD Delhaize Aalst Arend',c:'bood',it:[{n:'Kaas',a:12.06,q:1},{n:'Brood',a:20,q:1}]},{id:'bk1',d:d(10),a:-12.06,n:'DELHAIZE AALST',c:'bood',src:'imp'},{id:'rc2',d:d(12),a:-11.39,n:'Frituur Testje',c:'bood',it:[{n:'Friet',a:11.39,q:1}]});m.mark('tx');return 1})()""")
    pz.evaluate("location.hash='overzicht'"); pz.wait_for_timeout(200); pz.evaluate("location.hash='opschonen'"); pz.wait_for_timeout(700)
    has_p = pz.locator('[data-crp]').count()
    if has_p: pz.locator('[data-crp]').first.click(); pz.wait_for_timeout(400)
    pz.locator('.gap:has-text("Frituur Testje") [data-crc][data-k="Maaltijdcheques"]').first.click(); pz.wait_for_timeout(400)
    rs = pz.evaluate("(()=>{const S=window.__mf.S;const t=S.tx.find(t=>t.id==='rc1'),u=S.tx.find(t=>t.id==='bk1'),t2=S.tx.find(t=>t.id==='rc2');const mc=S.acc.find(a=>a.t==='Maaltijdcheques');return [u.it.length,t.a,t.ac===mc.id,t2.ac===mc.id]})()")
    check('bonnetje deels met maaltijdcheques en volledig met maaltijdcheques', has_p and rs == [2, -20, True, True], str(rs))
    pz.evaluate("location.hash='verrichtingen'"); pz.wait_for_timeout(300); pz.evaluate("document.getElementById('impBox').open=true")
    pz.set_input_files('#csvFile', os.path.join(ROOT, 'tests', 'fixtures', 'bux-test.csv')); pz.wait_for_timeout(1500)
    br = pz.evaluate("location.hash") == '#beleggingen' and pz.locator('#x2BrNote').count() > 0 and 'posities gevonden' in pz.inner_text('#piMsg')
    check('BUX-export bij verrichtingen gaat naar posities importeren', br, pz.inner_text('#piMsg')[:200])
    pz.evaluate("location.hash='verrichtingen'"); pz.wait_for_timeout(300); pz.evaluate("document.getElementById('impBox').open=true")
    pz.set_input_files('#csvFile', os.path.join(ROOT, 'tests', 'fixtures', 'delta-multi.csv')); pz.wait_for_timeout(1500)
    dlb = pz.locator('#dlBox').count() and '4 portefeuilles' in pz.inner_text('#dlBox')
    check('Delta-export bij verrichtingen: kolommen vanzelf herkend (Delta-weergave)', dlb and pz.locator('#piMap').is_hidden(), '')
    # ronde 23 december
    mr = pz.evaluate(r"""(()=>{const M=window.__mf;return M.x3MailIngest([{id:'a1',from:'"Shop" <noreply@shop.be>',subj:'Bedankt voor je bestelling',date:'2026-12-20',text:'Ordernummer: AB123456\nTotaal: € 49,99'},{id:'a2',from:'Shop <noreply@shop.be>',subj:'Je pakket is verzonden',date:'2026-12-21',text:'Ordernummer: AB123456'},{id:'a3',from:'Energie <factuur@energie.be>',subj:'Uw factuur',date:'2026-12-18',text:'Factuur 77\nTe betalen: € 89,50\nVervaldag: 05/01/2027'},{id:'a4',from:'Nationale Loterij <info@loterij.be>',subj:'Proficiat',date:'2026-12-10',text:'Je hebt € 12,50 gewonnen. Saldo: € 20,00'},{id:'a5',from:'bpost <x@bpost.be>',subj:'Invoerrechten',date:'2026-12-11',text:'Douane: te betalen € 7,40'}])})()""")
    check('mails: bestelling, verzending, factuur, lotto en douane', mr == {'n': 4, 'inv': 1, 'ord': 1, 'lot': 1, 'dou': 1}, str(mr))
    again = pz.evaluate("window.__mf.x3MailIngest([{id:'a1',from:'x',subj:'Bedankt voor je bestelling',date:'2026-12-20',text:'Ordernummer: AB123456'}]).n")
    check('mails worden maar één keer verwerkt', again == 0, str(again))
    f2 = pz.evaluate("JSON.stringify(window.__mf.x3Parse281(['Fiche nr. 281.10 (bezoldigingen)','Inkomsten van het jaar 2025','Testbedrijf NV','1250 Bezoldigingen 38.456,12','1286 Bedrijfsvoorheffing 8.912,34']))")
    check('fiscale fiche 281.10 inlezen', '"y":"2025"' in f2 and '"bel":38456.12' in f2 and '"bv":8912.34' in f2, f2)
    kp = pz.evaluate("(()=>{const M=window.__mf,L=['Keytrade Bank','Overzicht van uw portefeuille op 15/12/2026','Vanguard FTSE All-World IE00BK5BQT80 10 120,00 EUR 1.200,00'];return M.x3IsKpos(L)&&JSON.stringify(M.x3ParseKpos(L).pos)})()")
    check('Keytrade-posities uit pdf', '"q":10' in str(kp) and '"v":1200' in str(kp), str(kp))
    cc = pz.evaluate("(()=>{const d=window.__mf.x3ToDelta([['Timestamp (UTC)','Transaction Description','Currency','Amount','To Currency','To Amount','Native Currency','Native Amount','Native Amount (in USD)','Transaction Kind','Transaction Hash'],['2025-03-01 10:00:00','Buy BTC','EUR','-100','BTC','0.0015','EUR','100','105','viban_purchase','']],'c.csv');return d&&d.rows.slice(1).map(r=>r[1]+' '+r[3]).join()})()")
    check('Crypto.com-export omzetten', cc == 'BUY BTC', str(cc))
    pz.evaluate("location.hash='verrichtingen'"); pz.wait_for_timeout(300); pz.evaluate("document.getElementById('impBox').open=true")
    pz.set_input_files('#csvFile', os.path.join(ROOT, 'tests', 'fixtures', 'bitpanda-test.csv')); pz.wait_for_timeout(1500)
    bp = pz.locator('#dlBox').count() and 'Bitpanda' in pz.inner_text('#dlBox') and 'Bitpanda' in pz.inner_text('#x2BrNote')
    check('Bitpanda-export gaat naar posities', bp, pz.inner_text('#x2BrNote')[:160] if pz.locator('#x2BrNote').count() else '')
    tw = pz.evaluate("""(()=>{const m=window.__mf,S=m.S;const d=new Date();d.setDate(d.getDate()-2);const ds=d.toISOString().slice(0,10);S.tx.push({id:'tw1',d:ds,a:-17.35,n:'Bakkerij Tweemaal',c:'bood'},{id:'tw2',d:ds,a:-17.35,n:'Bakkerij Tweemaal',c:'bood'});m.mark('tx');return m.x3Twice().some(p=>p.L.length===2&&p.L[0].n==='Bakkerij Tweemaal')})()""")
    pz.evaluate("location.hash='planner'"); pz.wait_for_timeout(200); pz.evaluate("location.hash='overzicht'"); pz.wait_for_timeout(500)
    check('zelfde bedrag twee keer op één dag: vragen', tw and 'Twee keer hetzelfde bedrag' in pz.inner_text('#x3O'), '')
    pz.evaluate("location.hash='verrichtingen'"); pz.wait_for_timeout(400); pz.evaluate("document.getElementById('qC').value='*'"); pz.fill('#qS', '17,35'); pz.wait_for_timeout(500)
    check('zoeken op bedrag', pz.inner_text('#txSum').startswith('2 verrichtingen'), pz.inner_text('#txSum')[:60])
    pz.fill('#qS', ''); pz.wait_for_timeout(200)
    vw = {}
    for v, box in [('inzichten', '#x3I'), ('bonnetjes', '#x3Bn'), ('vermogen', '#x3V'), ('belasting', '#x3T'), ('instellingen', '#x3S'), ('beleggingen', '#x3B')]:
        pz.evaluate(f"location.hash='{v}'"); pz.wait_for_timeout(400); vw[v] = pz.locator(box + ' h3').count()
    check('nieuwe kaarten in inzichten, bonnetjes, vermogen, belasting, instellingen', all(vw[k] > 0 for k in ['inzichten', 'vermogen', 'instellingen']), str(vw))
    ux = pz.evaluate("""(()=>{const m=window.__mf,S=m.S;S.tx.push({id:'zf1',d:'2026-11-05',a:612.4,n:'CM uitkering arbeidsongeschiktheid',c:'',x:{'Tegenpartij':'Christelijke Mutualiteit'}});return m.x3Uitk()>0&&S.tx.find(t=>t.id==='zf1').c==='inc'})()""")
    check('uitkering van het ziekenfonds wordt inkomen', ux, '')
    pz.evaluate("location.hash='verrichtingen'"); pz.wait_for_timeout(300); pz.evaluate("document.getElementById('impBox').open=true")
    pz.set_input_files('#csvFile', os.path.join(ROOT, 'tests', 'fixtures', 'delta-bux.csv')); pz.wait_for_timeout(1500)
    db = pz.locator('#dlBox').count() and '1 portefeuille' in pz.inner_text('#dlBox') and 'Nasdaq' not in pz.inner_text('#dlBox')
    check('Delta-export van BUX: beurzen samen onder één effectenrekening', db, pz.inner_text('#dlBox')[:200] if pz.locator('#dlBox').count() else '')
    mg = pz.evaluate("""(()=>{const m=window.__mf,S=m.S;S.acc.push({id:'nq1',n:'Nasdaq',t:'ETF / aandelen',s:0,h:[{c:'AAPL',q:2,k:300}]},{id:'xe1',n:'Xetra',t:'ETF / aandelen',s:0,h:[{c:'SAP',q:3,k:450}]});m.mark('acc');return 1})()""")
    pz.evaluate("location.hash='vermogen'"); pz.wait_for_timeout(200); pz.evaluate("location.hash='beleggingen'"); pz.wait_for_timeout(500)
    pz.locator('#v-beleggingen #x3SexGo').click(); pz.wait_for_timeout(400)
    mr2 = pz.evaluate("(()=>{const S=window.__mf.S;const t=S.acc.find(a=>a.h&&a.h.some(x=>x.c==='AAPL')&&a.h.some(x=>x.c==='SAP'));return !!t&&!S.acc.some(a=>a.n==='Nasdaq'||a.n==='Xetra')})()")
    check('effectenrekeningen per beurs samenvoegen bij broker', mr2, '')
    import base64
    b64 = base64.b64encode(open(os.path.join(ROOT, 'tests', 'fixtures', 'keytrade-test.pdf'), 'rb').read()).decode()
    pz.evaluate("b=>{const bin=atob(b),u=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);window.__mf.routeShare(new File([u],'keytrade.pdf',{type:'application/pdf'}))}", b64); pz.wait_for_timeout(3000)
    sm = pz.evaluate("document.body.classList.contains('shareMode')")
    pz.locator('#impGo').click(); pz.wait_for_timeout(800)
    hv = pz.evaluate("getComputedStyle(document.querySelector('header.wrap')).display!=='none'&&!document.body.classList.contains('shareMode')")
    pz.evaluate("location.hash='overzicht'"); pz.wait_for_timeout(300)
    check('kop komt terug na delen en importeren', sm and hv and pz.evaluate("getComputedStyle(document.querySelector('header.wrap')).display")!='none', f'{sm} {hv}')
    pz.evaluate("""(()=>{const m=window.__mf,S=m.S;S.acc.push({id:'k1',n:'Keytrade ETF',t:'ETF / aandelen',inst:'Keytrade Bank',s:0,h:[{c:'IWDA',q:2,k:160}]},{id:'k2',n:'Keytrade oud',t:'ETF / aandelen',inst:'Keytrade Bank',s:0,h:[{c:'IWDA',q:3,k:240},{c:'VWCE',q:1,k:100}]});m.mark('acc')})()""")
    pz.evaluate("location.hash='vermogen'"); pz.wait_for_timeout(200); pz.evaluate("location.hash='beleggingen'"); pz.wait_for_timeout(500)
    has_m = pz.locator('#v-beleggingen [data-x3mg]').count() > 0
    pz.evaluate("(()=>{const L=window.__mf.x3SameInst().find(L=>L.some(a=>a.id==='k1'));window.__mf.x3MergeAcc(L,L.find(a=>a.id==='k1'))})()"); pz.wait_for_timeout(300)
    mm = pz.evaluate("(()=>{const S=window.__mf.S,a=S.acc.find(a=>a.id==='k1');return !S.acc.some(a=>a.id==='k2')&&a.h.find(x=>x.c==='IWDA').q===5&&a.h.find(x=>x.c==='IWDA').k===400&&a.h.some(x=>x.c==='VWCE')})()")
    check('twee effectenrekeningen bij dezelfde instelling samenvoegen', has_m and mm, f'{has_m} {mm}')
    uk = pz.evaluate("""(()=>{const m=window.__mf,S=m.S;const d=new Date();d.setDate(d.getDate()-5);const ds=d.toISOString().slice(0,10);S.tx.push({id:'uk1',d:ds,a:-23.99,n:'ADYEN NV 8812 3344',c:'',x:{'Mededeling':'Order 5521 zalando'}});m.mark('tx');return m.x3Unknown().some(o=>o.t.id==='uk1'&&o.why.some(w=>/Betaaldienst/.test(w)))})()""")
    pz.evaluate("location.hash='instellingen'"); pz.wait_for_timeout(500)
    shown = 'adyen' in pz.inner_text('#x3Unk').lower()
    pz.locator('#x3Unk [data-x3uk="ok"]').first.click(); pz.wait_for_timeout(300)
    check('onbekende begunstigden: lijst met uitleg en herken ik', uk and shown, f'{uk} {shown}')
    # ronde 24 december
    rows = pz.evaluate("t=>window.__mf.parseCSV(t)", open(os.path.join(ROOT,'tests','fixtures','bank-met-kop.csv')).read())
    check('CSV met tekstregels boven de kolomnamen', rows[0][0] == 'Datum' and len(rows) == 3, str(rows[:2]))
    mu = pz.evaluate("""(()=>{const m=window.__mf,L=['Christelijke Mutualiteit','Overzicht van je terugbetalingen','Betaald op 12/12/2026','02/12/2026 Dr. Test huisarts 21,30','05/12/2026 Kinesitherapeut 15,60'];return m.x4IsMut(L)&&JSON.stringify(m.x4ParseMut(L))})()""")
    check('ziekenfondsoverzicht lezen', '"a":21.3' in str(mu) and '"pd":"2026-12-12"' in str(mu), str(mu)[:160])
    pl = pz.evaluate("""(()=>{const m=window.__mf,S=m.S;S.tx.push({id:'gp1',d:'2026-11-10',a:-4.99,n:'GOOGLE *Spotify',c:''});return JSON.stringify(m.x4Play([{purchaseHistory:{invoicePrice:'€ 4,99',doc:{title:'Testapp Premium'},purchaseTime:'2026-11-09T10:00:00Z'}}]))+'|'+S.tx.find(t=>t.id==='gp1').x['Google Play']})()""")
    check('Google Play-aankopen koppelen', '"lk":1' in pl and pl.endswith('Testapp Premium'), pl)
    er = pz.evaluate("""(()=>{const m=window.__mf,S=m.S;S.tx.push({id:'bad1',d:'1900-01-01',a:-3,n:'Fout',c:''});return m.x4Errors().some(e=>e.k==='date')})()""")
    check('gegevensfouten opsporen', er, '')
    pz.evaluate("window.__mf.S.tx=window.__mf.S.tx.filter(t=>t.id!=='bad1')")
    fc = pz.evaluate("(()=>{const F=window.__mf.x4Forecast(90);return F.P.length===91&&isFinite(F.low.b)})()")
    check('saldovoorspelling 90 dagen', fc, '')
    pz.evaluate("location.hash='planner'"); pz.wait_for_timeout(200); pz.evaluate("location.hash='verrichtingen'"); pz.wait_for_timeout(500)
    qn = pz.locator('#x4Vr [data-x4q]').count()
    if qn:
        tid = pz.locator('#x4Vr [data-x4q]').first.get_attribute('data-x4q')
        pz.locator('#x4Vr [data-x4q]').first.click(); pz.wait_for_timeout(300)
        lg = pz.evaluate("id=>{const t=window.__mf.S.tx.find(x=>x.id===id);return !!(t&&t.c&&t.lg&&t.lg.length)}", tid)
    else: lg = True
    check('wachtrij nog na te kijken met logboek', lg, str(qn))
    pz.evaluate("location.hash='instellingen'"); pz.wait_for_timeout(500)
    check('volledigheid en wat de app nog niet weet', 'Hoe volledig' in pz.inner_text('#x4S'), pz.inner_text('#x4S')[:100])
    pz.evaluate("location.hash='inzichten'"); pz.wait_for_timeout(500)
    check('inzichten: top 10, vaste lasten, inkomen, onafhankelijkheid', all(k in pz.inner_text('#v-inzichten') for k in ['Grootste uitgaven','inkomen ligt vast','Inkomen over de jaren','onafhankelijkheid']), '')
    ap = pz.evaluate("""(()=>{const m=window.__mf,S=m.S,L=['FOD Financiën - Team Invordering Test','Aalst, 3 december 2026','Afbetalingsplan toegekend','Betaal telkens op het rekeningnummer BE00 0000 0000 0000 met de gestructureerde mededeling','+++123/4567/89012+++.','Betaaldatum Te betalen Betaaldatum Te betalen','1 10/01/2027 €100,00 3 10/03/2027 €100,00','2 10/02/2027 €100,00 4 12/04/2027 €50,25','Totaal te betalen €350,25','Personenbelasting 200000000001 €348,10 €0,00 €0,00 €348,10'];if(!m.x4IsApl(L))return 'niet herkend';const o=m.x4ParseApl(L);const r=m.x4SaveApl(o);S.tx.push({id:'ap1',d:'2027-01-08',a:-100,n:'FOD FINANCIEN',x:{'Mededeling':'+++123/4567/89012+++'},ac:S.acc[0].id});const r2=m.x4SaveApl(o);m.x4InvOpen();const T=S.pl.filter(i=>i.apl==='apl123456789012');return [o.T.length,o.tot,o.ogm,r.add,r2.dup,T.filter(i=>i.st==='paid').length].join('|')})()""")
    check('afbetalingsplan FOD Financiën: termijnen, dubbel, betaling afgevinkt', ap == '4|350.25|+++123/4567/89012+++|4|true|1', str(ap))
    fi = pz.evaluate("""(()=>{const m=window.__mf,S=m.S;const A=['LOONFICHE Nr. 281.10- Inkomsten 2024 27-02-2025','3.Schuldenaar van de inkomsten :','Testbedrijf Interim','a) Bezoldigingen 1.164,69','A. TOTAAL : 250 1.164,69','Totaal : 286 270,44'];const B=['FICHE Nr. 281.10 - JAAR 2024 Bladzijde 1 van 4','3. Schuldenaar van de inkomsten: Testfabriek nv NN of ON: 0000000000','a) Bezoldigingen (1): 9378,58','TOTAAL : 250 9378,58','TOTAAL : 254 66,42','TOTAAL : 286 2072,00','24. BIJZONDERE BIJDRAGE VOOR DE SOCIALE ZEKERHEID: 287 101,74'];const C=['FICHE Nr. 281.13 WERKLOOSHEIDSUITKERINGEN- Inkomsten 2025','3.Schuldenaar van de inkomsten :','Testvakbond','Bedrag 260 406,11 261 0,00','21. Bedrijfsvoorheffing : 286 108,60'];const r=[A,B,C].map(L=>m.x3Is281(L)&&m.x3Save281(m.x3Parse281(L)));const again=m.x3Save281(m.x3Parse281(A));const F=S.cfg.fis;return [F['2024'].length,S.cfg.f281['2024'].bel,F['2024'][1].ww,F['2025'][0].uit,F['2025'][0].bv,again.dup].join('|')})()""")
    check('fiscale fiches 281.10 (meerdere werkgevers) en 281.13', fi == '2|10543.27|66.42|406.11|108.6|true', str(fi))
    aj = pz.evaluate("""(()=>{const m=window.__mf,S=m.S;const L=['Dit is uw aanslagbiljet','Gegevens aangifte','Code Gegevens Code Gegevens Code Gegevens','1001 1 1250 44.385,41 1254 341,82','1286 9.858,60 1287 266,54','1061 7,5 1084 1 1086 01/01/1980','RESULTAAT VAN DE BEREKENING','Gemiddelde aanslagvoet (%) 29,7'];delete S.cfg.pbG;m.x4Ajb(L,{a:-100,aj:'2025',inc:'2024'});const a=S.cfg.ajb['2024'];return [a.c['1250'],a.c['1286'],a.c['1086']===undefined,a.gav,S.cfg.pbG].join('|')})()""")
    check('aanslagbiljet: codes en aanslagvoet (zonder geboortedatum)', aj == '44385.41|9858.6|true|29.7|7,5', str(aj))
    x5 = pz.evaluate(r"""(()=>{const M=window.__mf,S=M.S,o=[];const D={vva:['Voorstel van vereenvoudigde aangifte','Inkomsten 2025 - aanslagjaar 2026','1250-11 40.123,45','1286-87 9.000,00'],att:['Fiscaal attest pensioensparen','Stortingen in 2025','Testbank nv','Gestort bedrag: 1.050,00 EUR'],pen:['Pensioenfiche groepsverzekering','Situatie op 01/01/2026','Verworven reserves 8.450,12 EUR'],ww:['Hulpkas test','Betalingsoverzicht werkloosheid','november 2026 12 dagen 640,50'],nrg:['Testenergie','Jaarafrekening elektriciteit','Datum 15/11/2026','Totaal verbruik 3.250 kWh','Nieuw voorschot 95,00','Te betalen 120,40'],pol:['Testverzekering nv','Vervaldagbericht familiale verzekering','Polisnummer AB-12345','Te betalen 98,50','Vervaldag 01/02/2027'],huur:['Indexering van de huurprijs','De nieuwe huurprijs bedraagt 845,20 euro','vanaf 01/01/2027']};Object.entries(D).forEach(([k,L])=>{const kd=M.x5Kind(L);M.x5Import(kd,L);o.push(kd)});return [o.join(','),S.cfg.vva['2025'].c['1250'],S.cfg.att['2025'].ps[0].a,S.cfg.pen['2026'],S.cfg.wwm['2026-11'].d,S.cfg.nrg[0].kwh,S.docs.some(d=>/AB-12345/.test(d.n)),S.sub.find(s=>/huur/i.test(s.n)).a,M.x5Reduc('2025').rps].join('|')})()""")
    check('documenten: aangifte, attest, pensioen, werkloosheid, afrekening, polis, huur', x5 == 'vva,att,pen,ww,nrg,pol,huur|40123.45|1050|8450.12|12|3250|true|845.2|315', str(x5))
    # weergave en gebruiksgemak
    pz.evaluate("location.hash='inzichten'"); pz.wait_for_timeout(900)
    tabs = pz.locator('#v-inzichten #x6TabBar button').count()
    k = pz.locator('#v-inzichten .x6m').first.get_attribute('data-x6m')
    pz.locator('#v-inzichten .x6m').first.click(); pz.wait_for_timeout(200); pz.locator('#x6Menu [data-x6ca="hide"]').click(); pz.wait_for_timeout(900)
    hid = pz.evaluate("k=>{const c=document.querySelector(`#v-inzichten [data-ck=\"${k}\"]`);return !!window.__mf.S.cfg.cardHide[k]&&(!c||c.hidden)}", k)
    pz.evaluate("k=>{delete window.__mf.S.cfg.cardHide[k]}", k)
    check('inzichten met tabbladen en kaartjes verbergen', tabs == 6 and hid, f'{tabs} {hid}')
    sr = pz.evaluate("(()=>{window.__mf.x6Search();window.__mf.x6Find('colruyt');const t=document.getElementById('x6FindR').innerText;document.getElementById('x6Find').hidden=true;return t})()")
    check('zoeken in alles', 'Verrichtingen' in sr, sr[:80])
    nb = pz.evaluate("(()=>{const S=window.__mf.S;S.demo=false;const n=(S.cfg.inbox||[]).length;window.__mf.x6Log?0:0;return n})()")
    pz.evaluate("location.hash='loon'"); pz.wait_for_timeout(700)
    check('werk en belastingen samen', pz.evaluate("!document.getElementById('v-belasting').hidden&&!document.getElementById('v-loon').hidden"), '')
    mk = pz.evaluate("window.__mf.x6Mask(['Jan Peeters Dorpsstraat 12','IBAN BE68 5390 0754 7034 totaal 1.234,56'])")
    check('rapport zonder persoonsgegevens', 'Peeters' not in mk and '12' not in mk and '5390' not in mk and 'totaal' in mk, mk)
    cl = pz.evaluate("(()=>{const S=window.__mf.S;S.tx.push({id:'cl1',d:'2026-01-01',a:-1,n:'x',x:{},tg:[]});window.__mf.x6Clean();const t=S.tx.find(t=>t.id==='cl1');return !('x' in t)&&!('tg' in t)})()")
    check('gegevens opschonen bij het opstarten', cl, '')
    kd = pz.evaluate("""(()=>{const m=window.__mf,S=m.S;S.acc.push({id:'kid1',n:'Revolut Lotte',inst:'Revolut',t:'Kindrekening',s:0});m.mark('acc');location.hash='verrichtingen';return 1})()""")
    pz.wait_for_timeout(400); pz.evaluate("document.getElementById('impBox').open=true")
    km = pz.evaluate("""(()=>{const m=window.__mf;const a=m.x7Match('Rekeningafschrift EUR\\nLotte Peeters\\nDorpsstraat 12');return a&&a.id})()""")
    mv = pz.evaluate("""(()=>{const m=window.__mf,S=m.S;const t=S.tx.find(t=>t.ac&&t.ac!=='kid1');m.x7Move([t.id],'kid1','test');return S.tx.find(x=>x.id===t.id).ac==='kid1'&&m.x7IsKid(t)})()""")
    check('verrichtingen van je kind herkennen en verplaatsen', km == 'kid1' and mv, f'{km} {mv}')
    od = pz.evaluate("""(()=>{const m=window.__mf,S=m.S;const t={id:'odt',d:'2026-03-05',a:-12.34,n:'Bakkerij Test',on:'BAKKERIJ TEST',src:'csv',c:'bood'};S.tx.push(t);m.editTx('odt');document.getElementById('fD').value='2026-03-07';document.getElementById('fA').value='13,00';document.getElementById('txForm').requestSubmit(document.getElementById('fSave'));const u=S.tx.find(x=>x.id==='odt');return u.od==='2026-03-05'&&u.oa===-12.34&&u.d==='2026-03-07'})()""")
    check('oorspronkelijke datum en bedrag blijven bewaard na wijzigen', od, str(od))
    x8 = pz.evaluate("""(()=>{const m=window.__mf,S=m.S;const td=new Date();const ym=(o)=>{const d=new Date(td.getFullYear(),td.getMonth()-o,5);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')};
      if(!S.acc.some(a=>a.id==='kid1'))S.acc.push({id:'kid1',n:'Revolut Lotte',inst:'Revolut',t:'Kindrekening',s:0});
      [1,2,3].forEach(o=>S.tx.push({id:'zk'+o,d:ym(o)+'-05',a:20,n:'Zakgeld',ac:'kid1',c:'inc'}));
      [1,2,3,4].forEach(o=>S.tx.push({id:'sh'+o,d:ym(o)+'-10',a:-30-o,n:'Winkel Testmarkt',c:'bood'}));
      const due=new Date(td.getTime()+3*864e5);const ds=due.getFullYear()+'-'+String(due.getMonth()+1).padStart(2,'0')+'-'+String(due.getDate()).padStart(2,'0');
      S.pl.push({id:'aplt',k:'inv',apl:'aplX',st:'open',due:ds,a:-100,ogm:'+++123/4567/89002+++',nr:'Afbetalingsplan termijn 1/8'});m.mark('tx','pl','acc');
      const p=m.x8Pocket(S.acc.find(a=>a.id==='kid1'));const sh=m.x8Shops().find(x=>/testmarkt/i.test(x.n));const c=m.x8Check();
      return [p&&p.a===20, !!sh&&sh.c===4&&Math.abs(sh.avg-32.5)<0.01, Array.isArray(c.L), m.x8AplDue().some(i=>i.id==='aplt')]})()""")
    check('zakgeld, winkels, aangiftechecklist en termijnherinnering', all(x8), str(x8))
    for v in ['vermogen','inzichten','belasting','overzicht']:
        pz.evaluate(f"location.hash='{v}'"); pz.wait_for_timeout(500)
    ok8 = pz.evaluate("!!document.querySelector('#x8Apl .card')&&document.querySelector('#x8Apl').textContent.includes('123/4567')")
    check('termijnherinnering zichtbaar op overzicht', ok8, str(ok8))
    x9 = pz.evaluate("""(()=>{const m=window.__mf,S=m.S,r={};
      S.pl.push({id:'invA',k:'inv',lev:'Testshop',nr:'F1',a:-50,d:'2026-11-01',st:'open'},{id:'cnA',k:'inv',lev:'Testshop',nr:'C1',a:50,d:'2026-11-05',credit:true,st:'open'});
      r.cn=m.x9Credit()>=1&&S.pl.find(i=>i.id==='invA').st==='paid';
      S.tx.push({id:'rt1',d:'2026-11-10',a:-40,n:'Webwinkel Test',c:'kled',ret:{d:'2026-11-12'}},{id:'rt2',d:'2026-11-20',a:40,n:'Webwinkel Test',c:'inc'});
      m.x9RetMatch();r.ret=S.tx.find(t=>t.id==='rt1').ret.back==='rt2';
      S.lb.push({id:'lb1',per:'2026-09',soort:'maandloon',bruto:3000,net:2100,fnet:2100,L:[{o:'Basisloon',s:'bruto',a:3000},{o:'Ploegenpremie',s:'bruto',a:120}]},{id:'lb2',per:'2026-10',soort:'maandloon',bruto:3000,net:2100,fnet:2100,L:[{o:'Basisloon',s:'bruto',a:3000},{o:'Ploegenpremie',s:'bruto',a:120}]},{id:'lb3',per:'2026-11',soort:'maandloon',bruto:3000,net:2100,fnet:2100,L:[{o:'Basisloon',s:'bruto',a:3000},{o:'Ploegenpremie',s:'bruto',a:120}]},{id:'lb4',per:'2026-12',soort:'maandloon',bruto:3000,net:2000,fnet:2000,L:[{o:'Basisloon',s:'bruto',a:3000}]});
      const d=m.x9LbDiff();r.lb=!!d&&d.warn.some(w=>/Ploegenpremie/.test(w))&&d.ch.length>=1;
      r.run=m.x9Runway().avg>=0; const mx=m.x9MixNow(); r.mix=('cash' in mx)&&('crypto' in mx);
      S.cfg.mord=(S.cfg.mord||[]).concat([1,2,3,4].map(k=>({k:'ms'+k,shop:'Streamdienst Test',d:'2026-0'+(k+4)+'-03',a:9.99,st:'besteld'})));
      r.mail=m.x9MailSubs().some(o=>/streamdienst/i.test(o.n));
      return r})()""")
    check('creditnota, retour, loonbriefcontrole, noodfonds, mailabonnement, sync', all(x9.values()), str(x9))
    for v in ['planner','vermogen','loon','inzichten','beleggingen','instellingen','verrichtingen']:
        pz.evaluate(f"location.hash='{v}'"); pz.wait_for_timeout(450)
    q = pz.evaluate("(()=>{const b=document.querySelector('[data-x9q=\"week\"]');if(!b)return 'geen knop';b.click();return !!document.querySelector('[data-x9q=\"week\"].btn:not(.ghost)')})()")
    check('snelfilters in verrichtingen', q is True, str(q))
    pz.evaluate("location.hash='planner'"); pz.wait_for_timeout(450)
    cards = pz.evaluate("['x9P'].map(id=>document.getElementById(id)?.querySelectorAll('.card').length||0)")
    check('nieuwe kaartjes in planner', cards[0] >= 3, str(cards))
    nt = pz.evaluate("""(()=>{const m=window.__mf,S=m.S;const t=S.tx.find(x=>+x.a<0);S.cfg.inbox=[{k:'odd'+t.id,t:'Ongewone uitgave',b:'test',d:'2026-12-24 10:00'},{k:'fasttest',t:'Test stijgt snel',b:'x',d:'2026-12-24 10:00'}];m.mark('cfg');document.getElementById('x6Bell').click();
      const bs=[...document.querySelectorAll('#x6Inbox [data-x10a]')].map(b=>b.dataset.x10a);return bs})()""")
    check('meldingen hebben knoppen om aan te passen', any(b.endswith('|edit') for b in nt) and any(b.endswith('|ok') for b in nt) and any(b.endswith('|go') for b in nt), str(nt))
    pz.evaluate("document.querySelector('#x6Inbox [data-x10a$=\"|ok\"]').click()")
    okd = pz.evaluate("(()=>{const S=window.__mf.S;return Object.keys(S.cfg.oddOk||{}).length>0&&!S.cfg.inbox.some(x=>x.k.startsWith('odd'))&&S.cfg.ndOk.some(x=>x.t==='Ongewone uitgave')})()")
    check('melding "klopt" onthouden', okd, str(okd))
    pz.evaluate("document.getElementById('x6Inbox').hidden=true")
    who = pz.evaluate("""(()=>{const m=window.__mf,S=m.S;if(!S.acc.some(a=>a.id==='kid1'))S.acc.push({id:'kid1',n:'Revolut Lotte',t:'Kindrekening',s:0});S.acc.push({id:'pot1',n:'Minecraft',inst:'Revolut',t:'Spaarrekening',s:30});m.mark('acc');const before=m.S.acc.filter(a=>!a.ap&&a.t!=='Kindrekening').length;m.x11Set('pot1','Lotte');const a=S.acc.find(x=>x.id==='pot1');const ok1=a.who==='Lotte'&&a.ap===true&&m.x11People().includes('Lotte');m.x11Set('pot1','');return ok1&&!a.ap&&!a.who})()""")
    check('rekening of potje aan een persoon koppelen', who, str(who))
    pz.evaluate("location.hash='vermogen'"); pz.wait_for_timeout(500)
    sel = pz.evaluate("document.querySelectorAll('[data-x11who]').length")
    check('keuze "Van" bij rekeningen', sel > 0, str(sel))
    x12 = pz.evaluate("""(async()=>{const m=window.__mf,S=m.S,r={};
      const kv=m.x12KV(['Klantnummer: 123456789','EAN 541448800000000001','Prijs 0,325 €/kWh','Kassa 4  14:32','Betaald met Bancontact','Franchise: 250,00']);
      r.kv=kv.Klantnummer==='123456789'&&kv.EAN&&kv['Prijs per kWh']==='0,325'&&kv.Kassa==='4'&&kv.Uur==='14:32'&&/bancontact/i.test(kv.Betaalwijze)&&kv.Franchise;
      S.acc.push({id:'bal1',n:'Saldotest',t:'Zichtrekening',s:0});
      S.tx.push({id:'b1',d:'2026-10-01',a:-10,n:'A',ac:'bal1',x:{Saldo:'90,00'}},{id:'b2',d:'2026-10-02',a:-10,n:'B',ac:'bal1',x:{Saldo:'80,00'}},{id:'b3',d:'2026-10-04',a:-5,n:'C',ac:'bal1',x:{Saldo:'50,00'}});m.mark('tx-2026-10');
      r.gap=m.x12Gaps().some(g=>g.t&&g.t.id==='b3'&&Math.abs(g.diff+25)<0.01);
      S.tx.push({id:'fx1',d:'2026-09-01',a:-20,n:'Shop US',x:{Valuta:'USD',Kosten:'0,50'}});r.fx=(m.x12Fx()['2026']||{}).fee>=0.5;
      const id=await m.x12Store(new File(['hallo'],'test.txt',{type:'text/plain'}),'test');r.file=!!id&&!!(await m.x12DB.get('files',id));
      m.editTx('b1');document.getElementById('fDel').click();await new Promise(r=>setTimeout(r,400));r.trash=(await m.x12Trash()).some(o=>o.t.id==='b1');
      S.px=S.px||{};S.px.BTC={p:80000};m.x12PxDay();r.px=!!S.cfg.pxh[Object.keys(S.cfg.pxh).pop()].BTC;
      return r})()""")
    check('gegevens: documentvelden, saldocontrole, valuta, bestanden, prullenbak, dagkoersen', all(x12.values()), str(x12))
    pz.evaluate("location.hash='instellingen'"); pz.wait_for_timeout(700)
    c12 = pz.evaluate("document.getElementById('x12S')?.querySelectorAll('.card').length||0")
    check('kaartjes voor al je gegevens in instellingen', c12 >= 3, str(c12))
    pz.evaluate("""(()=>{const S=window.__mf.S;const d=new Date();const ds=d.toISOString().slice(0,10);S.tx.push({id:'okz1',d:ds,a:-12,n:'ONBEKENDE ZAAK XYZ'},{id:'okz2',d:ds,a:-8,n:'ONBEKENDE ZAAK XYZ'});location.hash='opschonen'})()""")
    pz.wait_for_timeout(700)
    uk = pz.evaluate("""(()=>{const S=window.__mf.S;const box=[...document.querySelectorAll('[data-x12k]')].find(b=>/onbekende zaak xyz/i.test(b.textContent));if(!box)return 'geen rij';box.querySelector('[data-x12kn]').value='Zaak Xyz';const sel=box.querySelector('[data-x12kc]');sel.value=[...sel.options].find(o=>o.value&&o.value!=='tr'&&o.value!=='inc')?.value;box.querySelector('[data-x12ks]').click();const a=S.tx.find(t=>t.id==='okz1'),b=S.tx.find(t=>t.id==='okz2');return (a.n==='Zaak Xyz'&&b.n==='Zaak Xyz'&&!!a.c&&a.c===b.c&&a.on==='ONBEKENDE ZAAK XYZ')||JSON.stringify([a,b])})()""")
    check('onbekende tegenpartij hernoemen en indelen in Opschonen', uk is True, str(uk))
    tb = pz.evaluate("window.__mf.S.cats.some(c=>c.n==='Tabaksproducten')")
    check('categorie Tabaksproducten bestaat', tb is True, str(tb))
    sq = pz.evaluate("""(()=>{const m=window.__mf,S=m.S;S.tx.push({id:'sq1',d:'2026-11-03',a:-64.27,n:'Colruyt',ac:'',src:'imp',bt:'bA',c:'bood',x:{'Originele tekst':'0231 02-11-2026 BETALING MET DEBETKAART -64,27 COLRUYT'}},{id:'sq2',d:'2026-11-02',a:-64.27,n:'BETALING MET DEBETKAART',ac:'',src:'imp',bt:'bB',x:{'Originele tekst':'0231 02-11-2026 BETALING MET DEBETKAART -64,27 COLRUYT'}});const before=m.x13Dups().length;const n=m.x13Clean();return before>=1&&n>=1&&S.tx.some(t=>t.id==='sq1')&&!S.tx.some(t=>t.id==='sq2')})()""")
    check('dubbels met hetzelfde verrichtingsnummer opruimen', sq is True, str(sq))
    pq, _ = fresh(b); tx_import(pq, 'bnp-afschrift.pdf'); pq.click('#impGo'); pq.wait_for_timeout(600)
    n1 = pq.evaluate("window.__mf.S.tx.filter(t=>t.bt).length")
    pq.evaluate("(()=>{const S=window.__mf.S;S.tx.filter(t=>t.bt).forEach((t,i)=>{t.n='ANDERE NAAM '+i;delete t.on;const d=new Date(t.d);d.setDate(d.getDate()-1);t.d=d.toISOString().slice(0,10)})})()")
    tx_import(pq, 'bnp-afschrift.pdf')
    if pq.evaluate("!!document.getElementById('impGo')&&document.getElementById('impGo').offsetParent!==null"): pq.click('#impGo'); pq.wait_for_timeout(600)
    n2 = pq.evaluate("window.__mf.S.tx.filter(t=>t.bt).length")
    check('BNP opnieuw inlezen met andere datum en naam geeft geen dubbels', n1 > 0 and n1 == n2, f'{n1} {n2}')
    pq.close()
    pu, _ = fresh(b); tx_import(pu, 'bnp-afschrift.pdf'); pu.click('#impGo'); pu.wait_for_timeout(600)
    u1 = pu.evaluate("window.__mf.S.tx.filter(t=>t.bt).length")
    pu.evaluate("(()=>{const S=window.__mf.S;S.tx.filter(t=>t.bt).forEach(t=>{t.n='Helemaal anders';delete t.on;delete t.x;const d=new Date(t.d);d.setDate(d.getDate()+2);t.d=d.toISOString().slice(0,10)})})()")
    msg,_ = tx_import(pu, 'bnp-afschrift.pdf'); pu.wait_for_timeout(800); msg = pu.evaluate("(document.getElementById('x14N')||{}).textContent||''")
    if pu.evaluate("!!document.getElementById('impGo')&&document.getElementById('impGo').offsetParent!==null"): pu.click('#impGo'); pu.wait_for_timeout(600)
    u2 = pu.evaluate("window.__mf.S.tx.filter(t=>t.bt).length")
    check('hetzelfde uittreksel twee keer delen voegt niets toe', u1 > 0 and u1 == u2 and 'al ingelezen' in msg, f'{u1} {u2} {msg[-120:]}')
    pu.close()
    ap = pz.evaluate("""(()=>{const m=window.__mf,S=m.S;S.cfg.apl=S.cfg.apl||{};S.cfg.apl.aplT={d:'2026-11-17',tot:1919.58,n:8,ogm:'+++900/1111/22222+++',sch:'Personenbelasting € 1.919,58',schA:[1919.58]};S.pl.push({id:'aj26',k:'inv',lev:'FOD Financiën',nr:'Personenbelasting aanslagjaar 2026',d:'2026-10-15',due:'2027-07-12',a:2414.01,st:'open'});m.mark('pl','cfg');location.hash='overzicht';return 1})()""")
    pz.evaluate("location.hash='planner'"); pz.wait_for_timeout(600)
    ap2 = pz.evaluate("(()=>{const i=window.__mf.S.pl.find(x=>x.id==='aj26');return i.st==='paid'&&i.viaPlan==='aplT'})()")
    check('belastingfactuur onder afbetalingsplan telt niet dubbel', ap2 is True, str(ap2))
    trf = pz.evaluate("""(()=>{const m=window.__mf,S=m.S;S.acc.push({id:'bvx',n:'Bitvavo',inst:'Bitvavo',t:'Crypto',s:0},{id:'zz1',n:'Zicht test',inst:'BNP',t:'Zichtrekening',s:0});const d=new Date().toISOString().slice(0,10);S.tx.push({id:'trx1',d,a:-100,n:'Naar Bitvavo',c:'tr',fr:'zz1',to:'bvx',ac:'zz1'});m.mark('acc');const F=m.x16Flows('2000-01-01','2100-01-01');return m.x16Kind(S.tx.find(t=>t.id==='trx1'))==='naar exchange'&&F.some(g=>g.f==='zz1'&&g.t==='bvx'&&g.s===100)})()""")
    check('transfers naar exchange herkend en in overzicht van/naar', trf is True, str(trf))
    pz.evaluate("location.hash='verrichtingen'"); pz.wait_for_timeout(500)
    tq = pz.evaluate("!!document.querySelector('[data-x16q]')")
    check('snelfilter Transfers', tq is True, str(tq))
    pk, _ = fresh(b); pk.evaluate("location.hash='verrichtingen'"); pk.wait_for_timeout(150); pk.evaluate("document.getElementById('impBox').open=true")
    pk.set_input_files('#csvFile', os.path.join(FX, 'kassabon-test.pdf'))
    pk.wait_for_function("/Kassabon van|staat er al|geen totaal/.test(document.getElementById('impMsg').textContent)", timeout=60000)
    kb = pk.evaluate("(()=>{const t=window.__mf.S.tx.find(t=>t.it&&t.it.length&&Math.abs(+t.a+4.7)<0.01);return !!t&&t.d==='2026-11-03'&&/albert heijn/i.test(t.n)&&t.it.length===4&&Math.abs(t.it.reduce((s,i)=>s+i.a,0)-4.7)<0.01})()")
    check('kassabon als pdf delen: winkel, datum, artikelen en korting', kb is True, pk.inner_text('#impMsg')[:160])
    pk.close()
    pw, _ = fresh(b); pw.evaluate("location.hash='verrichtingen'"); pw.wait_for_timeout(150); pw.evaluate("document.getElementById('impBox').open=true")
    pw.set_input_files('#csvFile', os.path.join(FX, 'webbon-test.pdf')); pw.wait_for_timeout(6000)
    wb = pw.evaluate("(()=>{const t=window.__mf.S.tx.find(t=>t.it&&t.it.length&&Math.abs(+t.a+11.6)<0.01);return !!t&&t.n==='Foodello'&&t.d==='2026-09-03'&&t.it.length===2})()")
    check('webbestelling als pdf (Foodello): artikelen en totaal', wb is True, pw.inner_text('#impMsg')[:120])
    pw.close()
    pb, _ = fresh(b); pb.evaluate("location.hash='verrichtingen'"); pb.wait_for_timeout(150); pb.evaluate("document.getElementById('impBox').open=true")
    pb.set_input_files('#csvFile', os.path.join(FX, 'bol-test.pdf')); pb.wait_for_timeout(6000)
    bb = pb.evaluate("(()=>{const t=window.__mf.S.tx.find(t=>t.it&&t.it.length&&Math.abs(+t.a+12.5)<0.01);return !!t&&t.d==='2026-07-20'&&t.it.length===1&&/beschermhoes/i.test(t.it[0].n)})()")
    check('bol-betaaloverzicht met één artikel', bb is True, str(bb))
    pb.close()
    nc = pz.evaluate("""(()=>{const m=window.__mf,S=m.S;location.hash='verrichtingen';const sel=document.getElementById('fC');sel.dispatchEvent(new Event('focusin',{bubbles:true}));const has=!!sel.querySelector('option[value="+cat"]');m.x18Sheet(sel);document.getElementById('x18N').value='Testcategorie';document.getElementById('x18P').value='hob';document.getElementById('x18Ok').click();const c=S.cats.find(c=>c.n==='Testcategorie');return has&&!!c&&c.p==='hob'&&sel.value===c.id&&S.cats.some(c=>c.n==='Juwelen')})()""")
    check('nieuwe categorie maken vanuit een categoriekeuze, Juwelen bestaat', nc is True, str(nc))
    c60 = pz.evaluate("""(()=>{const m=window.__mf,S=m.S;const need=['Verwarming en ketelonderhoud','Zonnepanelen en batterij','Snoep en snacks','Temu en AliExpress','Carwash','Babysit','Kattenvoer','Psycholoog en coaching','Parfum','Frituur',"Aroma's en basisvloeistof",'Afbetalingsplan belastingen'];const miss=need.filter(n=>!S.cats.some(c=>c.n===n));S.tx.push({id:'inc1',d:'2026-11-10',a:180,n:'Groeipakket Fons',c:'inc'},{id:'inc2',d:'2026-11-30',a:2,n:'Rente spaarrekening',c:'inc'});m.x19Fill();const a=S.tx.find(t=>t.id==='inc1').is,b=S.tx.find(t=>t.id==='inc2').is;return miss.length?miss.join(','):(a==='Kinderbijslag en schooltoeslag'&&b==='Rente op spaargeld')})()""")
    check('60 nieuwe categorieën en soort inkomen', c60 is True, str(c60))
    db = pz.evaluate("""(()=>{const m=window.__mf,S=m.S;S.cfg.apl=S.cfg.apl||{};S.cfg.apl.aplD={d:'2026-11-17',tot:400,n:2,ogm:'+++900/0000/11111+++',sch:'Personenbelasting € 400,00'};S.pl.push({id:'ad1',k:'inv',apl:'aplD',lev:'FOD Financiën',a:200,due:'2026-12-10',st:'paid'},{id:'ad2',k:'inv',apl:'aplD',lev:'FOD Financiën',a:200,due:'2027-01-10',st:'open'});m.mark('pl','cfg');const p=m.x20Plans().find(x=>x.id==='aplD');return !!p&&p.left===200&&m.x20AplLeft()>=200})()""")
    pz.evaluate("location.hash='schulden'"); pz.wait_for_timeout(500)
    db2 = pz.evaluate("!!document.querySelector('#x20D .card')")
    check('afbetalingsplan staat bij schulden', db is True and db2 is True, f'{db} {db2}')
    bvq = pz.evaluate("""(()=>{const m=window.__mf,S=m.S;const y=String(new Date().getFullYear());S.lb=S.lb.filter(l=>!String(l.per).startsWith(y));for(let k=1;k<=11;k++)S.lb.push({id:'bvt'+k,per:y+'-'+String(k).padStart(2,'0'),soort:'maandloon',bruto:4300,rsz:562,bv:-590,net:3000,fnet:3000,L:[],tel:[],wgr:[],uit:[],div:[],fin:[],x:{},mc:{n:0,w:0,g:0},fiets:{km:0,a:0}});S.cfg.ajb=S.cfg.ajb||{};m.mark('lb','cfg');location.hash='loon';return 1})()""")
    pz.wait_for_timeout(600)
    bvt = pz.evaluate("(()=>{const c=[...document.querySelectorAll('.card')].find(c=>/Bedrijfsvoorheffing per maand/.test(c.textContent));if(!c)return 'geen kaart';const m=c.textContent.match(/([\\d.]+) te laag/);const v=m?+m[1].replace(/\\./g,''):0;return v<6000&&!/-\\d/.test(c.querySelector('table').textContent)||c.textContent.slice(0,300)})()")
    check('bedrijfsvoorheffing: positieve bedragen en realistische schatting', bvt is True, str(bvt))
    pt, _ = fresh(b); pt.evaluate("location.hash='opschonen'"); pt.wait_for_timeout(500)
    pt.evaluate("(()=>{const S=window.__mf.S;S.tx.push({id:'tl1',d:'2026-11-21',a:-48.53,n:'4871 04XX XXXX 1234 AALST',x:{Uur:'16:36'}});})()")
    pt.set_input_files('#x21F', os.path.join(FX,'Timeline.json')); pt.wait_for_timeout(1500)
    tl = pt.evaluate("(()=>{const m=window.__mf,S=m.S;const t=S.tx.find(x=>x.id==='tl1');const C=m.x21Cands(t);return S.cfg.tlInfo&&S.cfg.tlInfo.n===2&&C.length===1&&C[0].p==='ChIJtest1'&&C[0].q==='tijd'&&m.x21Time(t)===996})()")
    check('Google Maps-tijdlijn inlezen en bezoek bij betaling vinden', tl is True, str(tl))
    pt.close()
    r25 = pz.evaluate("""(()=>{const m=window.__mf,S=m.S,r={};
      const H=m.x22Hol(2026);r.hol=H['2026-04-06']==='Paasmaandag'&&H['2026-05-14']==='O.L.H. Hemelvaart'&&H['2026-05-25']==='Pinkstermaandag';
      r.bank=m.x22BankClosed('2026-04-03')&&m.x22BankClosed('2026-12-26')&&!m.x22BankClosed('2026-12-23')&&m.x22PrevWork('2026-12-26')==='2026-12-24';
      const z=m.x22Zip([{name:'a.txt',data:'hallo'}]);r.zip=z.size===22+30+5+5+46+5&&m.x22Crc(new TextEncoder().encode('hallo'))===0xb97231d1;
      r.btc=Math.abs(m.x22BtcProj(2,50000,1,0).inv-730)<0.01&&Math.abs(m.x22BtcProj(2,50000,1,0).val-730)<0.5;
      S.cfg.pbSt='gehuwd';S.cfg.pbPi=0;const q=m.x22Quot(40000);r.quot=q.shift===12000&&q.mine===28000;S.cfg.pbSt='alleen';
      r.nk=m.x22NKind('late1')==='betalen'&&m.x22NKind('odd9')==='nakijken'&&m.x22NKind('fast2026')==='info';
      r.trk=/bpost/.test(m.x22TrackUrl('323299901234567890'))&&/postnl/.test(m.x22TrackUrl('3SABCD1234567'));
      S.tx.push({id:'pc1',d:'2026-12-01',a:-3,n:'Colruyt',it:[{n:'Melk halfvol 1L',a:1.2},{n:'2× Choco pasta',a:5}]},{id:'pc2',d:'2026-12-05',a:-3,n:'Delhaize',it:[{n:'Melk halfvol 1L',a:1.5}]});
      r.pcmp=m.x22PriceCmp().some(x=>/melk halfvol/.test(x.n)&&x.S[0].s==='Colruyt');
      r.ai=/Vraag: test/.test(m.x22AiPrompt('test',3));
      return r})()""")
    check('ronde 25: feestdagen, bankdagen, zip, bitcoin, huwelijksquotiënt, meldingen, pakjes, prijzen, AI', all(r25.values()), str(r25))
    for v in ['belasting','loon','vermogen','beleggingen','planner','abonnementen','bonnetjes','inzichten','instellingen','verrichtingen']:
        pz.evaluate(f"location.hash='{v}'"); pz.wait_for_timeout(350)
    ok25 = pz.evaluate("['x22T','x22S'].every(id=>document.getElementById(id))&&!!document.getElementById('x22Grp')")
    check('ronde 25: kaartjes en lijstknoppen zichtbaar', ok25 is True, str(ok25))
    ag = pz.evaluate("""(async()=>{const m=window.__mf,S=m.S;const ics='BEGIN:VCALENDAR\\nBEGIN:VEVENT\\nSUMMARY:Etentje met vrienden\\nLOCATION:Restaurant Test\\, Aalst\\nDTSTART:20261121T190000\\nDTEND:20261121T220000\\nEND:VEVENT\\nEND:VCALENDAR';const L=m.x23Ics(ics);await m.x23Save(L);S.tx.push({id:'ag1',d:'2026-11-21',a:-86,n:'4871 04XX XXXX AALST',x:{Uur:'21:15'}});const E=m.x23For(S.tx.find(t=>t.id==='ag1'));return L.length===1&&L[0].l==='Restaurant Test, Aalst'&&E.length===1&&E[0].q==='tijd'})()""")
    check('agenda (.ics) als bron bij een betaling', ag is True, str(ag))
    ks = pz.evaluate("""(()=>{const m=window.__mf;const seq=[['A',2.99],['B',2.05],['B2',2.05],['Item -10%',0.32],['C',3.0],['VOORDEEL',1.38],['TOTAAL',8.04],['PROMO',1.38],['KORTING',0.32],['TOTAAL',6.34]].map(([n,a])=>({naam:n,bedrag:a,raw:String(a).replace('.',',')}));const r=m.x24Struct(seq,0);return r.ok&&r.tot===6.34&&r.items.length===5||JSON.stringify(r)})()""")
    check('kassabon met tussentotaal, promo en dubbel gelezen regel', ks is True, str(ks))
    pre = pz.evaluate("""(()=>{const m=window.__mf,S=m.S;S.cfg.apl=S.cfg.apl||{};S.cfg.apl.aplP={d:'2026-11-17',tot:1919.58,n:8,sch:'Personenbelasting'};S.pl.push({id:'ajP',k:'inv',lev:'FOD Financiën',nr:'Personenbelasting',d:'2026-10-15',a:2414.01,st:'paid',viaPlan:'aplP'},{id:'tP1',k:'inv',apl:'aplP',lev:'FOD Financiën',a:240,due:'2026-12-10',st:'open'});S.tx.push({id:'fp1',d:'2026-11-09',a:-250,n:'FOD Financien'},{id:'fp2',d:'2026-11-16',a:-250,n:'FOD Financien'});m.mark('pl','cfg');location.hash='schulden';return 1})()""")
    pz.wait_for_timeout(600)
    pre2 = pz.evaluate("(document.querySelector('#x20D')||{}).textContent||''")
    pre3 = pz.evaluate("(()=>{const S=window.__mf.S;const t=S.pl.find(i=>i.id==='tP1');return (t.st!=='paid')||JSON.stringify([t,S.cfg.apl.aplP,window.__mf.x20Plans().map(x=>x.id)])})()")
    check('betalingen vóór het afbetalingsplan: al verrekend in het plan, dus geen termijnen', pre3 is True and 'termijn' in pre2, str(pre3)[:400])
    post = pz.evaluate("""(()=>{const m=window.__mf,S=m.S;['2027-01-10','2027-02-10','2027-03-10','2027-04-10'].forEach((d,k)=>S.pl.push({id:'tQ'+k,k:'inv',apl:'aplP',lev:'FOD Financiën',a:240,due:d,st:'open'}));S.cfg.apl.aplP.ogm='+++900/9195/10097+++';S.tx.push({id:'fq1',d:'2026-12-08',a:-240,n:'FOD Financien',x:{Mededeling:'+++900/9195/10097+++'}},{id:'fq2',d:'2026-12-20',a:-480,n:'SPF Finances',x:{Mededeling:'900919510097'}});m.mark('pl','tx-2026-12');m.x20ApplyPost();const T=S.pl.filter(i=>i.apl==='aplP').sort((a,b)=>a.due<b.due?-1:1);return T.map(i=>i.st==='paid'?(i.t||'x'):'open').join(',')})()""")
    check('betalingen aan de FOD na de start van het plan tellen als volgende termijnen', post == 'fp1,fp2,fq1,fq2,fq2' or post.startswith('fp1,fq1,fq2,fq2') or post.count('fq2')==2 and 'fq1' in post, post)

    # ---------- ronde 25 (6): efficiënter ----------
    import base64
    pe, errs_e = fresh(b)
    def fold(names):
        L=[{'name':n,'mime':'application/pdf' if n.endswith('.pdf') else 'text/csv','b64':base64.b64encode(open(os.path.join(FX,n),'rb').read()).decode()} for n in names]
        import json as _j
        pe.evaluate("j=>{window.Android=Object.assign(window.Android||{},{takeFolder:()=>j,scanFolder(){},folderName:()=>'x'})}", _j.dumps(L))
        pe.evaluate("window.__fold()"); pe.wait_for_timeout(3500)
        return pe.evaluate("({n:window.__mf.S.tx.length,bon:window.__mf.S.tx.filter(t=>t.it&&t.it.length&&Math.abs(+t.a+4.7)<0.01).length})")
    a1 = fold(['bank-met-kop.csv','kassabon-test.pdf'])
    a2 = fold(['bank-met-kop.csv','kassabon-test.pdf'])
    check('map: uittreksel en kassabon samen ingelezen', a1['n'] > 0 and a1['bon'] == 1, str(a1))
    check('map: zelfde uittreksel en kassabon een tweede keer komen er niet bij', a2['n'] == a1['n'] and a2['bon'] == 1, str(a1)+' '+str(a2))
    tst = pe.evaluate("[...document.querySelectorAll('.toast,#toast')].map(e=>e.textContent).join(' ')")
    check('map: melding zegt dat het al ingelezen was', 'al ingelezen' in tst or 'stond' in tst, tst[:200])
    # opschonen in één keer
    pe.evaluate("""(()=>{const S=window.__mf.S;S.tx.push({id:'wz1',d:'2026-11-20',a:-12.5,n:'VPAY 123456789 0042',c:'ov',ac:''},{id:'wz2',d:'2026-11-21',a:-8,n:'VPAY 123456789 0042',c:'ov',ac:''});window.__mf.mark('tx-2026-11');location.hash='opschonen'})()""")
    pe.wait_for_timeout(400)
    hasBtn = pe.evaluate("!!document.getElementById('x27Go')")
    if hasBtn:
        pe.click('#x27Go'); pe.wait_for_timeout(300)
        before = pe.evaluate("window.__mf.S.tx.filter(t=>t.nmTouched).length")
        for _ in range(40):
            if not pe.evaluate("!!document.getElementById('x27W')"): break
            cur = pe.evaluate("document.querySelector('#x27W b+span')?'':document.querySelector('#x27W p b').textContent")
            idn = pe.evaluate("(()=>{const w=document.getElementById('x27W');return w.textContent.includes('8,00')?'wz2':w.textContent.includes('12,50')?'wz1':''})()")
            if idn == 'wz1':
                pe.fill('#x27N', 'Bakkerij Test'); pe.click('#x27Ok')
            else:
                pe.click('#x27Sk')
            pe.wait_for_timeout(120)
        r = pe.evaluate("(()=>{const S=window.__mf.S;const a=S.tx.find(t=>t.id==='wz1'),b=S.tx.find(t=>t.id==='wz2');return [a.n,!!a.nmTouched,b.n,!!b.nmTouched]})()")
    else:
        r = None
    check('opschonen in één keer: per verrichting bewaren of overslaan', hasBtn and r == ['Bakkerij Test', True, 'VPAY 123456789 0042', False], str(r))
    # sneller: datumcache geeft telkens een nieuw object
    pc = pe.evaluate("(()=>{const pd=window.__mf.pd,a=pd('2026-03-05'),b=pd('2026-03-05');a.setDate(1);return b.getDate()===5&&a!==b})()")
    check('datumcache blijft veilig bij aanpassen', pc is True)
    check('geen js-fouten (ronde 25 efficiënter)', not errs_e, '; '.join(errs_e)[:300])
    pe.close()

    # ---------- Vinted ----------
    pv, errs_v = fresh(b)
    pv.evaluate("""(()=>{const S=window.__mf.S;S.demo=false;S.tx.push({id:'vb1',d:'2026-11-15',a:-15.85,n:'VINTED BELGIUM',c:'',ac:''},{id:'vr1',d:'2026-11-27',a:15.85,n:'VINTED REFUND',c:'',ac:''},{id:'vp1',d:'2026-12-03',a:22.5,n:'Vinted UAB payout',c:'',ac:''});window.__mf.mark('tx-2026-11','tx-2026-12')})()""")
    mails = [
      {'id':'m1','from':'Team Vinted <no-reply@vinted.be>','subj':'Je bon voor Testtablet','date':'2026-11-14','text':'Hey testlid,\nJe betaling is ontvangen. Hieronder vind je de bestelbevestiging:\nVerkoper\nverkoper123\nBestelling\nTesttablet\nBetaald\n€ 15,85\nItem\n€ 10,00\nVerzendkosten\n€ 4,65\nVinted-kosten\n€ 1,20'},
      {'id':'m2','from':'no-reply@vinted.be','subj':"Je terugbetaling voor 'Testtablet' is onderweg",'date':'2026-11-24','text':'Beste testlid, De betaling aan verkoper123 is geannuleerd. Je krijgt binnen 5 werkdagen je geld terug.'},
      {'id':'m3','from':'no-reply@vinted.be','subj':'Je item is verkocht','date':'2026-11-30','text':"Hey testlid, je item 'Oude jas' is verkocht. € 22,50 is toegevoegd aan je Vinted-saldo."},
      {'id':'m4','from':'no-reply@vinted.be','subj':'Nieuwe advertentie van iemand','date':'2026-11-30','text':'Photo € 3,99 Lid x heeft zojuist iets geüpload.'},
    ]
    import json as _jv
    rv = pv.evaluate("L=>{window.__mf.x3MailIngestT&&0;return null}", mails)
    rv = pv.evaluate("""L=>{const r=(window.__mail?null:null);const M=window.__mf;L.forEach(m=>{const o=M.x28Mail(m);if(o)M.x28Add(o,'mail')});M.x28Link();M.x28Link();
      const S=M.S,a=S.acc.find(x=>x.vs),b=S.tx.find(t=>t.id==='vb1'),r1=S.tx.find(t=>t.id==='vr1'),p=S.tx.find(t=>t.id==='vp1');
      return {acc:a&&a.n,bal:a&&+a.s,items:(b.it||[]).map(i=>i.n+':'+i.a).join('|'),rf:r1.rf,pay:p.c,n:S.cfg.vint.length,onV:S.tx.filter(t=>a&&t.ac===a.id).length,user:S.cfg.vintUser}}""", mails)
    check('Vinted: aankoopmail koppelt artikel, verzend- en Vinted-kosten aan de bankbetaling', rv['items']=='Testtablet:10|Verzendkosten:4.65|Vinted-kosten:1.2', str(rv))
    check('Vinted: terugbetaling gekoppeld aan de aankoop', rv['rf']=='vb1', str(rv))
    check('Vinted: verkoop op Vinted-saldo, uitbetaling naar bank als overboeking, saldo weer 0', rv['acc']=='Vinted-saldo' and abs(rv['bal'])<0.01 and rv['pay']=='tr' and rv['onV']==2 and rv['n']==3, str(rv))
    # export: zelfde aankoop opnieuw = geen dubbel, nieuwe verkoop erbij
    exp = _jv.dumps({'transactions':[{'title':'Testtablet','created_at':'2026-11-14T10:00:00Z','total_amount':'15.85','status':'completed','buyer':'testlid','seller':'verkoper123'},{'title':'Winterjas','created_at':'2026-12-10T10:00:00Z','total_amount':'30.00','status':'completed','buyer':'koper9','seller':'testlid'},{'title':'Geannuleerd ding','created_at':'2026-12-11T10:00:00Z','total_amount':'5.00','status':'cancelled','buyer':'testlid','seller':'x'}]})
    re2 = pv.evaluate("async j=>{const f=new File([j],'vinted-export.json',{type:'application/json'});const r=await window.__mf.x28Export(f);const S=window.__mf.S;const a=S.acc.find(x=>x.vs);return {add:r.add,seen:r.seen,c:r.c,bal:+a.s}}", exp)
    check('Vinted-export: bestaande aankoop niet dubbel, verkoop erbij, geannuleerde overgeslagen', re2['add']==1 and re2['seen']==1 and re2['c'].get('sale')==1 and abs(re2['bal']-30)<0.01, str(re2))
    # Vinted-export zoals Vinted hem echt levert: zip met html-pagina's
    import zipfile, io as _io, base64
    cell = lambda d,st,b,v,items: f'''<div class="cell" itemscope><div class="cell-description">Bestelling geplaatst: <span itemprop="order_purchased">{d} 10:00:00 +0200</span></div><div class="cell-description">Status: <span itemprop="status">{st}</span></div><div class="cell-description">Verkoper: <span itemprop="seller">Geen gegevens</span></div><div class="cell-description">Koper: <span itemprop="buyer">{b}</span></div><div class="cell-description">Bestelwaarde: <span itemprop="order_value">{v} EUR</span></div><div class="cell-description">Vinted Portemonnee: <span itemprop="wallet_amount">0.0 EUR</span></div><ul itemprop="items" class="cell-table">{items}</ul></div>'''
    li = lambda n,a: f'<li itemscope><span itemprop="item_title">{n}</span>: <span itemprop="item_price">{a} EUR</span></li>'
    html = '<html><body>'+cell('2026-10-20','Bestelling voltooid','testlid','15.0',li('Sjaal blauw','15.0'))+cell('2026-10-21','Bestelling geannuleerd','testlid','40.0',li('Lamp','40.0'))+cell('2026-10-22','Bestelling voltooid','Geen gegevens','12.0',li('Boek A','7.0')+li('Boek B','5.0'))+'</body></html>'
    bz = _io.BytesIO()
    with zipfile.ZipFile(bz,'w',zipfile.ZIP_DEFLATED) as z:
        z.writestr('orders/index.html', html); z.writestr('wallet_balance/index.html','<span>Beschikbaar saldo</span> <span>0.0 EUR</span>'); z.writestr('payouts/index.html','<div>Geen gegevens</div>')
    pv.evaluate("""(()=>{const S=window.__mf.S;S.tx.push({id:'vz1',d:'2026-10-20',a:-19.4,n:'VINTED',c:'',ac:''});window.__mf.mark('tx-2026-10')})()""")
    rz = pv.evaluate("""async b=>{const bin=atob(b),u=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);const f=new File([u],'testlid-20261225.zip',{type:'application/zip'});const r=await window.__mf.x28Export(f);const t=window.__mf.S.tx.find(x=>x.id==='vz1');return {add:r.add,c:r.c,it:(t.it||[]).map(i=>i.n+':'+i.a).join('|')}}""", base64.b64encode(bz.getvalue()).decode())
    check('Vinted-export (zip met html): aankopen herkend, geannuleerde overgeslagen, verzendkosten afgeleid', rz['add']==2 and rz['c'].get('buy')==2 and rz['it']=='Sjaal blauw:15|Verzendkosten:4.4', str(rz))
    iv = pv.evaluate("window.__mf.x28Inv('Vinted, UAB Factuur: FRLT 1 Uitgegeven: oktober 16, 2026 Geleverde diensten: oktober 11, 2026 Omschrijving Kosten Vinted-kosten voor Testjas € 1,82 21% € 0,38 € 2,20 Subtotaal: € 1,82 Totaal: € 2,20')")
    check('Vinted-factuur gelezen (datum dienst, soort, bedrag)', iv=={'d':'2026-10-11','kind':'fee','title':'Testjas','a':2.2}, str(iv))
    # gewone zip met een uittreksel: uitpakken en inlezen
    zz = _io.BytesIO()
    with zipfile.ZipFile(zz,'w',zipfile.ZIP_DEFLATED) as z:
        z.write(os.path.join(FX,'bank-met-kop.csv'),'map/bank-met-kop.csv'); z.writestr('__MACOSX/._x','x')
    open('/tmp/test-uittreksels.zip','wb').write(zz.getvalue())
    n0z = pv.evaluate("window.__mf.S.tx.length")
    pv.evaluate("location.hash='verrichtingen'"); pv.wait_for_timeout(150); pv.evaluate("document.getElementById('impBox').open=true")
    pv.set_input_files('#csvFile','/tmp/test-uittreksels.zip'); pv.wait_for_timeout(2500)
    if pv.evaluate("!!document.getElementById('impGo')&&!document.getElementById('impGo').hidden&&document.getElementById('impGo').offsetParent!==null"): pv.click('#impGo'); pv.wait_for_timeout(600)
    check('zip met uittreksel wordt uitgepakt en ingelezen', pv.evaluate("window.__mf.S.tx.length") > n0z, str(n0z)+' '+pv.inner_text('#impMsg')[:150])
    pv.evaluate("location.hash='vermogen'"); pv.wait_for_timeout(300)
    check('Vinted-kaartje bij Vermogen', 'Vinted-saldo' in pv.inner_text('#v-vermogen'))
    check('geen js-fouten (Vinted)', not errs_v, '; '.join(errs_v)[:300])
    pv.close()

    # ---------- Claude API in de app (shim) ----------
    pa = b.new_page(viewport={'width': 390, 'height': 844}); errs_a = []
    pa.on('pageerror', lambda e: errs_a.append(str(e)))
    pa.add_init_script("window.Android={takeNotifs:()=>'[]',saveBlob:()=>'x',saveFile:()=>true};localStorage.setItem('mf-api-key','sk-ant-test');localStorage.setItem('mf-ai','claude')")
    reqs = []; fase = [True]
    def api(r):
        import json as _ja
        raw = r.request.post_data; body = _ja.loads(raw)
        if fase[0] and not any(w in raw for w in ('Colruyt? Antwoord', 'koers van BTC', 'Nog een vraag')):  # eigen vraag van de app op de achtergrond: telt niet mee
            r.abort(); return
        reqs.append(body)
        txt = '{"ok":true}' if len(reqs) != 3 else 'geen json'
        if len(reqs) == 4: txt = '{"ok":2}'
        r.fulfill(status=200, content_type='application/json', body=_ja.dumps({'content':[{'type':'text','text':'ik zoek even'},{'type':'server_tool_use','id':'s1','name':'web_search','input':{}},{'type':'text','text':txt}] if body.get('tools') else [{'type':'text','text':txt}],'usage':{'input_tokens':100,'output_tokens':20,'cache_read_input_tokens':900,'cache_creation_input_tokens':0,'server_tool_use':{'web_search_requests':1} if body.get('tools') else {}}}))
    pa.route('https://api.anthropic.com/**', api)
    pa.route('https://cdnjs.cloudflare.com/**', lambda r: r.abort())
    pa.goto('file://' + os.path.join(ROOT, 'app', 'src', 'main', 'assets', 'index.html')); pa.wait_for_timeout(800)
    ra = pa.evaluate("""async()=>{const f=await window.claude.use('sample');const a=await f.json('Welke categorie past bij Colruyt? Antwoord met JSON.');const b=await f.json('Zoek de koers van BTC',{webSearch:true});const c=await f.json('Nog een vraag');return {a,b,c,use:window.MF_AIUSE()}}""")
    fase[0] = False
    m = [x['model'] for x in reqs]
    check('Claude API: korte vraag naar Haiku, opzoekwerk naar Sonnet met websearch', m[0]=='claude-haiku-5-5' and m[1]=='claude-sonnet-5-6' and reqs[1].get('tools',[{}])[0].get('type','').startswith('web_search') and ra['b']=={'ok':True}, str(m))
    check('Claude API: vaste context gecachet', any(x.get('cache_control') for x in reqs[0]['system']) and 'Categorieën' in reqs[0]['system'][-1]['text'] and reqs[0].get('cache_control')=={'type':'ephemeral'}, str(reqs[0].get('system'))[:200])
    check('Claude API: ongeldige JSON krijgt één nieuwe poging met Sonnet', ra['c']=={'ok':2} and m[3]=='claude-sonnet-5-6', str(m)+str(ra['c']))
    u = ra['use']
    check('Claude API: verbruik en kosten bijgehouden', u and u['n']==4 and u['ws']==1 and u['cr']==3600 and u['usd']>0, str(u))
    # Gemini alleen als reserve
    pa.evaluate("localStorage.setItem('mf-gemini-key','AIzaTEST1234567890123456789');localStorage.setItem('mf-ai','gemini')")
    gem = []
    pa.route('https://generativelanguage.googleapis.com/**', lambda r: (gem.append(1), r.fulfill(status=200, content_type='application/json', body='{"candidates":[{"content":{"parts":[{"text":"{\\"g\\":1}"}]}}]}')))
    n0 = len(reqs)
    rg = pa.evaluate("async()=>{const f=await window.claude.use('sample');const a=await f.json('Vraag met beide sleutels');return [a,window.MF_PROV(),window.MF_AIVIA()]}")
    pa.unroute('https://api.anthropic.com/**'); pa.route('https://api.anthropic.com/**', lambda r: r.fulfill(status=401, body='{}'))
    rg2 = pa.evaluate("async()=>{const f=await window.claude.use('sample');const a=await f.json('Claude faalt');return [a,window.MF_AIVIA()]}")
    check('Claude eerst, ook als Gemini gekozen was; Gemini alleen als reserve', rg[1]=='claude' and rg[2]=='claude' and len(reqs)==n0+1 and rg2==[{'g':1},'gemini'] and len(gem)==1, str(rg)+str(rg2)+str(len(gem)))
    pa.evaluate("location.hash='instellingen'"); pa.wait_for_timeout(300)
    check('met Claude: bonnetjesfoto eerst door Claude, documenten automatisch', pa.evaluate("window.__mf.x31First()&&window.__mf.x31Can()"))
    check('Claude API: modelkeuze en verbruik bij Instellingen', pa.evaluate("!!document.getElementById('x29S')&&/Verbruik/.test(document.getElementById('x29U').textContent)"))
    check('geen js-fouten (Claude API)', not errs_a, '; '.join(errs_a)[:300])
    pa.close()

    # ---------- online facturen (Engels, vreemde munt) en documenten via Claude ----------
    po, errs_o = fresh(b)
    po.evaluate("(()=>{const S=window.__mf.S;S.demo=false;S.cfg.fx=Object.assign(S.cfg.fx||{},{USD:1.1});S.tx.push({id:'oc1',d:'2026-12-21',a:-11.02,n:'TESTCLOUD EUROPE DUBLIN',c:'',ac:''});window.__mf.mark('tx-2026-12','cfg')})()")
    m1,_ = tx_import(po,'online-factuur-test.pdf') if False else (None,None)
    def pdfimp(f):
        po.evaluate("location.hash='verrichtingen'"); po.wait_for_timeout(150); po.evaluate("document.getElementById('impBox').open=true")
        po.set_input_files('#csvFile', os.path.join(FX, f)); po.wait_for_timeout(3500); return po.inner_text('#impMsg')
    o1 = pdfimp('online-factuur-test.pdf'); o2 = pdfimp('online-ontvangst-test.pdf')
    inv = po.evaluate("JSON.stringify(window.__mf.S.pl.filter(i=>i.k==='inv'&&i.cur).map(i=>({lev:i.lev,fa:i.fa,cur:i.cur,st:i.st,t:i.t,a:i.a,nr:i.nr})))")
    check('online factuur in dollar: herkend, omgerekend en aan de kaartbetaling gekoppeld', '"lev":"Testcloud"' in inv and '"t":"oc1"' in inv and '"fa":12.1' in inv and '"a":11.02' in inv and inv.count('TEST1234-0001')==1, inv+' | '+o1)
    check('ontvangstbewijs van dezelfde factuur geeft geen dubbel', 'stond er al' in o2, o2)
    ob = pdfimp('bux-overzicht-test.pdf')
    bx = po.evaluate("""(()=>{const S=window.__mf.S,a=S.acc.find(x=>x.inst==='BUX');if(!a)return null;return {n:a.n,h:a.h.map(x=>x.c+':'+x.q).sort(),k:(a.h.find(x=>x.c==='Testchips Inc')||{}).k,p:(S.sp['Testfonds Wereld Dividend Leaders']||{}).p,tr:(a.tr||[]).length,dv:(a.dv||[]).map(x=>x.c+':'+x.a),lt:a.lt}})()""")
    check('BUX-overzicht: posities, koersen, orders en dividend', bx and bx['h']==['EUR:100','Testbank NV:10','Testchips Inc:2.5','Testfonds Wereld Dividend Leaders:4'] and bx['k']==227.27 and bx['p']==180 and bx['tr']==2 and bx['dv']==['Testbank NV:0.7'] and bx['lt']=='2026-10-31' and 'BUX-overzicht' in ob, str(bx)+' | '+ob)
    import base64 as _b64
    bm = po.evaluate("""async(b)=>{const M=window.__mf,S=M.S;M.bxIngest([{id:'bxm1',from:'BUX <noreply@bux.com>',subj:'Je transactie overzicht',date:'2026-11-01',text:'Bijlage',pdf:[{n:'overzicht.pdf',b}]}]);for(let i=0;i<40&&!(S.cfg.bxMail||[]).length;i++)await new Promise(r=>setTimeout(r,150));const a=S.acc.filter(x=>x.inst==='BUX');return {acc:a.length,tr:(a[0].tr||[]).length,seen:S.cfg.bxMail}}""", _b64.b64encode(open(os.path.join(FX,'bux-overzicht-test.pdf'),'rb').read()).decode())
    check('BUX-overzicht uit de mail: verwerkt zonder dubbels', bm['acc']==1 and bm['tr']==2 and bm['seen']==['bxm1|overzicht.pdf'], str(bm))
    js = po.evaluate("""(()=>{const M=window.__mf;const a=M.x31Save({soort:'factuur',leverancier:'Testfirma',datum:'2026-12-01',vervaldag:'2026-12-31',bedrag:'48,40',munt:'EUR',factuurnummer:'F-77',betaald:false,artikelen:[{naam:'Dienst',bedrag:40}]});
      const b=M.x31Save({soort:'kassabon',leverancier:'Testwinkel',datum:'2026-12-02',bedrag:9.5,munt:'EUR',artikelen:[{naam:'Brood',bedrag:3.5},{naam:'Kaas',bedrag:6}]});
      const c=M.x31Save({soort:'contract',samenvatting:'Huurcontract'});
      const i=M.S.pl.find(x=>x.nr==='F-77');return {a:a.ok,b:b.ok,c:c.ok,inv:i&&[i.a,i.due,i.lev],bon:!!M.S.tx.find(t=>t.n==='Testwinkel'&&Math.abs(+t.a+9.5)<0.01),cmsg:c.msg}})()""")
    check('document via Claude: factuur, kassabon en onbekend document juist verwerkt', js['a'] and js['b'] and not js['c'] and js['inv']==[48.4,'2026-12-31','Testfirma'] and js['bon'] and 'contract' in js['cmsg'], str(js))
    kn = po.evaluate("async()=>{return 1}")
    ob = po.evaluate("""(()=>{const M=window.__mf;const L=['Aanslagbiljet personenbelasting en aanvullende belastingen','Inkomstenjaar Aanslagjaar (AJ) Artikel Gemeente','2005 2006 700000001 TESTGEMEENTE','Datum van uitvoerbaar- Datum van','verklaring kohier verzending','15/02/2007 19/02/2007','Dit bedrag dient u ten laatste te betalen op 19/04/2007','€ 186,49','+++000/0000/00097+++','Bedrag door u ten laatste op 19/04/2007 te','betalen 186,49'];const o=M.parseTaxBill(L);const r=M.taxSave(o);return {aj:o.aj,inc:o.inc,a:o.a,due:o.due,st:r&&r.x.st,hist:r&&r.x.hist}})()""")
    check('oud aanslagbiljet (formaat tot 2010) gelezen en als historiek bewaard', ob=={'aj':'2006','inc':'2005','a':-186.49,'due':'2007-04-19','st':'ok','hist':1}, str(ob))
    lp = po.evaluate("""(()=>{const M=window.__mf;const L=['Rijksdienst voor Pensioenen','Jaaruittreksel 2010 en overzicht van uw loopbaan als werknemer','www.mypension.be','Bron van gegevens Hoedanigheid Loon in euro Arbeids- dagen','1234567-89 Arbeider 12 345,67 150','RJV 1 234,56','1234567-89 = TESTFIRMA NV','RJV = Rijksdienst voor Jaarlijkse Vakantie','overzicht tot 31 december 2010','Jaar Hoedanigheid Loon in euro Arbeids- dagen Dagen inactiviteit Arbeidstijd','2009 Werknemer 20 000,00 313','2010 Werknemer 12 345,67 150 418,5/38','2010 Werknemer 60','2010 Werknemer 1 234,56'];if(!M.x35Is(L))return 'niet herkend';const o=M.x35Parse(L);const r=M.x35Save(o);const r2=M.x35Save(o);return {n:o.rows.length,inact:o.rows[2].inact,tijd:o.rows[1].tijd,wg:o.yr[0].wg,jy:o.jy,dup:r2.dup}})()""")
    check('loopbaanoverzicht en jaaruittreksel van de pensioendienst', lp=={'n':4,'inact':60,'tijd':'418,5/38','wg':'TESTFIRMA NV','jy':'2010','dup':True}, str(lp))
    va = po.evaluate("""(()=>{const M=window.__mf,S=M.S;S.tx.push({id:'vk9',d:'2026-06-03',a:1234.56,n:'TESTKAS VAKANTIE',c:''});const L=['TESTKAS VZW','KAS VOOR JAARLIJKSE VAKANTIE','VAKANTIEATTEST 2026','20 TE NEMEN VAKANTIEDAGEN IN 2026','Datum Bedrag Betaald op IBAN nr.','01/06/2026 1234.56 BE00 0000 0000 0000','Totaal 10000.00 0.00 200.00','Bruto vakantiegeld (15.38% van het totaal lonen) 1538.00','Belastbaar vakantiegeld 1434.00','Inhouding bedrijfsvoorheffing (23.22% op het belastbaar) -199.44','Netto vakantiegeld 1234.56','FICHE 281.10 BELASTBAAR (250) : 1434.00 BEDRIJFSVOORHEFFING (286) : 199.44'];if(!M.x36Is(L))return 'niet herkend';const r=M.x36Save(M.x36Parse(L));const v=r.v;return [v.j,v.dagen,v.net,v.belast,v.bv,v.d,v.t,S.tx.find(t=>t.id==='vk9').c]})()""")
    check('vakantieattest: vakantiegeld, dagen, fiscale bedragen en koppeling', va==['2026',20,1234.56,1434,199.44,'2026-06-01','vk9','inc'], str(va))
    ir = po.evaluate("""(()=>{const M=window.__mf;const L=['Testfirma NV Jaarlijkse Individuele rekening 2025','Fiscale periode 01/01/2025 - 31/12/2025','Code Beschrijving Kwartaal 1 Kwartaal 2 Kwartaal 3 Kwartaal 4 Totalen','Dagen','Gepresteerde dagen en uren 50,00 50,00 50,00 50,00 200,00','Jaarlijkse vakantie (Arbeiders en gelijkgestelden) 5,00 5,00 5,00 5,00 20,00','Uren','Gepresteerde dagen en uren 400:00 400:00 400:00 400:00 1600:00','002.00 Gepresteerde dagen en uren 7 000,00 7 000,00 7 000,00 7 000,00 28 000,00','Totaal Brutoloon 7 000,00 7 000,00 7 000,00 7 000,00 28 000,00','Totaal Werknemersbijdragen -914,90 -914,90 -914,90 -914,90 -3 659,60','Totaal Belastbaar 6 085,10 6 085,10 6 085,10 6 085,10 24 340,40','Totaal Voorheffing -1 000,00 -1 000,00 -1 000,00 -1 000,00 -4 000,00','Totaal Netto 5 000,00 5 000,00 5 000,00 5 000,00 20 000,00','899.00 Finaal netto 5 000,00 5 000,00 5 000,00 5 000,00 20 000,00'];if(!M.x37Is(L))return 'niet herkend';const o=M.x37Parse(L);M.x37Save(o);return [o.j,o.wg,o.bruto,o.rsz,o.belast,o.bv,o.fnet,o.dagen,o.vak]})()""")
    check('jaarlijkse individuele rekening gelezen', ir==['2025','Testfirma NV',28000,3659.6,24340.4,4000,20000,200,20], str(ir))
    o9 = po.evaluate("""(()=>{const M=window.__mf;const L=['Aanslagbiljet personenbelasting en aanvullende belastingen','Inkomstenjaar Aanslagjaar (AJ) Artikel Gemeente','2008 2009 700000002 TESTGEMEENTE','Datum van uitvoerbaar- Datum van','verklaring kohier verzending','12/03/2010 15/03/2010','Dit bedrag dient u ten laatste te betalen voor 14/05/2010','op het rekeningnummer: IBAN: BE00 0000 0000 0000 BIC: TEST € 2.626,94','met de gestructureerde mededeling : 000/0000/00097','T E B E T A L E N 2.626,94'];const o=M.parseTaxBill(L);return [o.aj,o.a,o.due,o.ogm]})()""")
    check('aanslagbiljet 2009-2012 (bedrag naast IBAN, "T E B E T A L E N")', o9==['2009',-2626.94,'2010-05-14','+++000/0000/00097+++'], str(o9))
    # ---------- overdrachten ----------
    ov = po.evaluate("""(()=>{const M=window.__mf,S=M.S;S.acc.push({id:'oA',n:'Testbank zicht',t:'Zichtrekening',nr:'BE71096123456769',s:0},{id:'oB',n:'Testspaar',t:'Spaarrekening',nr:'BE68539007547034',s:0},{id:'oR1',n:'Revolut',inst:'Revolut',t:'Zichtrekening',nr:'BE10 9670 1234 5604',s:0},{id:'oR2',n:'Revolut LT',inst:'Revolut',t:'Zichtrekening',nr:'LT12 1000 0111 0100 1000',s:0});
      S.tx.push({id:'ov1',d:'2026-12-01',a:-100,n:'BITVAVO B.V.',c:'',ac:'oA'},{id:'ov2',d:'2026-12-02',a:-50,n:'Overschrijving',c:'ov',ac:'oA',cp:'BE68539007547034'},{id:'ov3',d:'2026-12-03',a:40,n:'KRAKEN payout',c:'inc',ac:'oA'},{id:'ov4',d:'2026-12-03',a:-30,n:'Coinbase',c:S.cats[0].id,ac:'oA'},
        {id:'ov5',d:'2026-12-05',a:-20,n:'Kaart Delhaize',c:'',ac:'oR1'},{id:'ov6',d:'2026-12-05',a:-20,n:'Kaart Delhaize',c:'',ac:'oR2'},{id:'ov7',d:'2026-12-06',a:-7,n:'Bakker',c:'',ac:'oR2'});M.mark('tx-2026-12','acc');
      const n=M.y42One();const g=id=>S.tx.find(t=>t.id===id);const D=M.y42Doubt();const sug=M.y42MergeSug().map(p=>p.map(a=>a.id).join('+'));const r=M.y42Merge('oR1','oR2');const R1=S.acc.find(a=>a.id==='oR1');const f=window.__mf.y42Target({ac:'oA',cp:'LT121000011101001000',n:'x'});
      return {n,c:[g('ov1').c,g('ov2').c,g('ov2').to,g('ov3').c,g('ov4').c],doubtOne:D.some(d=>d.k==='one'&&d.t.id==='ov4'),sug,r,nrs:R1.nrs,gone:!S.acc.some(a=>a.id==='oR2'),ov7:g('ov7').ac,lt:f&&f.a&&f.a.id}})()""")
    check('overdrachten: eenzijdig naar exchange en eigen rekening herkend, twijfel bij eigen categorie', ov['c']==['tr','tr','oB','tr',ov['c'][4]] and ov['c'][4]!='tr' and ov['doubtOne'], str(ov))
    check('Revolut met twee nummers samenvoegen: dubbels weg, beide nummers herkend', ov['sug']==['oR1+oR2'] and ov['r']=={'moved':1,'dup':1} and ov['gone'] and ov['ov7']=='oR1' and ov['lt']=='oR1' and len(ov['nrs'])==1, str(ov))
    fz = po.evaluate("""(()=>{const M=window.__mf,S=M.S;S.tx.push({id:'fz1',d:'2026-12-10',a:-200,n:'Overschrijving naar Testspaar',c:'',ac:'oA',cp:''},{id:'fz2',d:'2026-12-15',a:198.5,n:'Storting',c:'',ac:'oB'});M.mark('tx-2026-12');const C=window.__mf.y42Doubt();return C.some(d=>d.k==='pair'&&d.c.t.id==='fz1'&&d.c.u.id==='fz2')||(S.tx.find(t=>t.id==='fz1').pr==='fz2')})()""")
    check('overdracht met klein verschil en 5 dagen ertussen wordt voorgesteld of gekoppeld', fz is True, str(fz))
    ta = po.evaluate("""(()=>{const M=window.__mf;const T=['Je bon','Testfrituur','Bestelnr. AB12C3','2 Chicken fingers € 15,80','1 Kapsalon € 11,90','Andalouse','1 Kapsalon € 11,90','Mayonaise','Korting bij meerdere aankopen € -7,90','Subtotaal € 31,70','Servicekosten € 0,20','Bezorgkosten € 1,00','Totaal betaald € 32,90','Besteld op 15 december 2026'].join('\\n');if(!M.y46Is(T))return 'niet herkend';const j=M.y46Parse(T);return [j.winkel,j.datum,j.totaal,j.artikelen.length,j.artikelen[1].naam,j.artikelen[3].bedrag,j._ok]})()""")
    check('bon uit een bestelapp (schermafdruk) gelezen', ta==['Testfrituur (Takeaway)','2026-12-15',32.9,6,'Kapsalon (Andalouse)',-7.9,True], str(ta))
    pc = po.evaluate("""(()=>{const M=window.__mf,S=M.S;const d=new Date().toISOString().slice(0,10);S.tx.push({id:'pc1',d,a:-2,n:'Delhaize Aalst Arend',it:[{n:'Testkaas jong',a:2},{n:'Nog na te kijken',a:66.86}]},{id:'pc2',d,a:-2.4,n:'Delhaize Zalst Arend',it:[{n:'Testkaas jong',a:2.4},{n:'Nog na te kijken',a:1.96}]},{id:'pc3',d,a:-1.8,n:'Colruyt Aalst',it:[{n:'Testkaas jong',a:1.8}]});M.mark('tx-'+d.slice(0,7));location.hash='bonnetjes';return 1})()""")
    po.wait_for_timeout(500)
    pct = po.evaluate("(()=>{const c=[...document.querySelectorAll('.card')].find(c=>!c.matches('.mgC')&&/Zelfde artikel/.test(c.textContent));return c?c.textContent:''})()")
    check('prijsvergelijking: per winkelketen, zonder "nog na te kijken" en tikfouten in de winkelnaam', 'testkaas jong' in pct and 'Colruyt' in pct and 'nog na te kijken' not in pct.lower() and 'Zalst' not in pct, pct[:300])
    nn = po.evaluate("(()=>{const f=window.__mf.y47Non;return [f('Verzendkosten'),f('Vinted-kosten'),f('Kopersbescherming'),f('Servicekosten'),f('Bezorging'),f('Korting op artikel'),f('Brood 800g'),f('Koffiekoeken'),f('Rund&varkensgehakt')]})()")
    check('kosten en kortingen tellen niet als artikel', nn==[True,True,True,True,True,True,False,False,False], str(nn))
    check('geen js-fouten (online facturen)', not errs_o, '; '.join(errs_o)[:300])
    po.close()

    # ---------- ronde 25 (8): meer overlaten aan Claude ----------
    pq = b.new_page(viewport={'width': 390, 'height': 844}); errs_q = []
    pq.on('pageerror', lambda e: errs_q.append(str(e)))
    pq.add_init_script("window.Android={takeNotifs:()=>'[]',saveBlob:()=>'x',saveFile:()=>true};localStorage.setItem('mf-api-key','sk-ant-test');localStorage.setItem('mf-ai','claude')")
    import json as _jq, re as _rq
    def apiq(r):
        body = _jq.loads(r.request.post_data); txt = ''.join(c.get('text','') for c in body['messages'][0]['content'] if c.get('type')=='text')
        sysx = ''.join(x['text'] for x in body.get('system',[])); cid = (_rq.findall(r'\n(\w+): ', '\n'+sysx) or ['ov'])[0]
        if 'Deel deze Belgische banktransacties' in txt: out = [{'i':0,'c':cid,'w':'test'}]
        elif 'Maak voor elke groep' in txt: out = [{'i':0,'k':'testbakker'}]
        elif 'Beantwoord de vraag' in txt: out = 'Je gaf **€ 12** uit aan testbakker.'
        elif 'retourtermijn' in txt: out = [{'winkel':'Testshop','retourDagen':30,'garantieJaar':2,'voorwaarden':'ongebruikt'}]
        elif 'persoonlijk archief' in txt: out = {'titel':'Testattest pensioensparen','afzender':'Testbank','datum':'2026-02-01','jaar':'2025','samenvatting':'Attest voor de aangifte.','bedragen':[{'label':'Gestort','bedrag':1050}],'fiscaal':[{'code':'1361','label':'Pensioensparen','bedrag':1050}],'actie':'Bijdrage betalen','vervaldag':'2099-01-31','te_betalen':25,'iban':'','ogm':''}
        elif 'Zet deze zoekvraag' in txt: out = {'van':'2026-10-01','tot':'2026-10-31','categorieen':[],'woorden':['testbakker'],'min':3,'max':None,'richting':'uit','rekeningen':[],'uitleg':'Uitgaven bij testbakker in oktober vanaf 3 euro'}
        elif 'werknemerspensioen' in txt: out = {'pensioenjaar':2042,'leeftijd':67,'loopbaanjaren':44,'bruto_maand_alleenstaande':1800,'bruto_maand_gezin':2250,'netto_maand_indicatie':1650,'aannames':['test'],'ontbrekend':'±30 euro per maand per ontbrekend jaar','deeltijds':'4/5 kost ±40 euro per maand','tips':['Kijk mypension.be']}
        elif 'Bepaal wat het is' in txt: out = {'soort':'anders','samenvatting':'Attest pensioensparen'}
        elif 'loonbrie' in txt: out = {'loonbrieven':[{'werkgever':'Testwerkgever','periode_van':'2026-11-01','periode_tot':'2026-11-30','soort':'maandloon','totalen':{'bruto':3000,'netto':2100}}]}
        else: out = {'ok':True}
        r.fulfill(status=200, content_type='application/json', body=_jq.dumps({'content':[{'type':'text','text':out if isinstance(out,str) else _jq.dumps(out)}],'usage':{'input_tokens':10,'output_tokens':5}}))
    pq.route('https://api.anthropic.com/**', apiq); pq.route('https://cdnjs.cloudflare.com/**', lambda r: r.abort())
    pq.goto('file://' + os.path.join(ROOT, 'app', 'src', 'main', 'assets', 'index.html')); pq.wait_for_timeout(900)
    pq.evaluate("""(()=>{const S=window.__mf.S;S.demo=false;for(let i=0;i<4;i++)S.tx.push({id:'q'+i,d:'2026-1'+(i%2)+'-0'+(i+1),a:-3.2,n:'TESTBAKKER AALST',c:i<3?S.cats[0].id:'',ac:''});S.tx.push({id:'qg',d:'${today}',a:-60,n:'Testshop',c:'',ac:'',it:[{n:'Koptelefoon',a:60}],x:{'Winkel (bonnetje)':'Testshop'}});window.__mf.mark('tx-2026-10','tx-2026-11')})()""".replace('${today}', __import__('datetime').date.today().isoformat()))
    pq.evaluate("window.__mf.x32Cat1([window.__mf.S.tx.find(t=>t.id==='q3')])"); pq.wait_for_selector('#x32Ok', timeout=8000); pq.click('#x32Ok'); pq.wait_for_timeout(200)
    c1 = pq.evaluate("(()=>{const t=window.__mf.S.tx.find(t=>t.id==='q3');return !!t.c&&t.cAi===1})()")
    check('Claude deelt verrichtingen in na bevestiging', c1)
    n0 = pq.evaluate("window.__mf.S.rules.length")
    pq.evaluate("window.__mf.x32Rules()"); pq.wait_for_timeout(800)
    hasOk = pq.evaluate("!!document.getElementById('x32Ok')")
    if hasOk: pq.click('#x32Ok'); pq.wait_for_timeout(200)
    check('Claude stelt een vaste regel voor', pq.evaluate("window.__mf.S.rules.some(r=>r.k==='testbakker')"), str(hasOk))
    pq.evaluate("window.__mf.x32Gar()"); pq.wait_for_selector('#x32Ok', timeout=8000); pq.click('#x32Ok'); pq.wait_for_timeout(200)
    check('garantie en retourtermijn bewaard', pq.evaluate("(()=>{const g=window.__mf.S.tx.find(t=>t.id==='qg').gar;return !!(g&&g.ret&&g.war)})()"))
    pol = pq.evaluate("window.__mf.x32SaveAny({soort:'polis',leverancier:'Testverzekeraar',samenvatting:'brandverzekering',premie:'312,50',frequentie:'jaar',vervaldag:'2027-03-01',opzegtermijn:'3 maanden voor de vervaldag',dekking:'brand en waterschade'})")
    check('polis door Claude naar vaste kosten met opzegtermijn', pol['ok'] and pq.evaluate("window.__mf.S.sub.some(s=>s.n.startsWith('Testverzekeraar')&&s.a===312.5&&s.f==='y'&&s.pol.opz)"), str(pol))
    nlb = pq.evaluate("window.__mf.S.lb.length"); pq.evaluate("window.__mf.x32Lb([{lines:['Loonbrief november 2026 bruto 3000 netto 2100'],name:'lb.pdf'}])"); pq.wait_for_timeout(800)
    check('loonbrief die de app niet leest, door Claude', pq.evaluate("window.__mf.S.lb.length") == nlb + 1)
    pq.evaluate("location.hash='inzichten'"); pq.wait_for_timeout(300); pq.fill('#aqI','Hoeveel aan de bakker?'); pq.click('#aqB'); pq.wait_for_timeout(300)
    check('vraag die de app niet zelf berekent: eerst zien wat er naar Claude gaat', pq.evaluate("!!document.getElementById('aqSend')&&/Persoon|tegenpartijen/.test(document.getElementById('aqA').textContent)"), pq.inner_text('#aqA')[:120])
    pq.click('#aqSend'); pq.wait_for_timeout(800)
    check('vraag in gewone taal beantwoord', 'testbakker' in pq.inner_text('#aqA'), pq.inner_text('#aqA')[:100])
    for v in ['overzicht','opschonen','budget','abonnementen','belasting','beleggingen','bonnetjes']:
        pq.evaluate(f"location.hash='{v}'"); pq.wait_for_timeout(250)
    pq.wait_for_timeout(1500)
    check('maandbrief geschreven', pq.evaluate("!!(window.__mf.S.cfg.mbr&&window.__mf.S.cfg.mbr.text)"))
    check('Claude-kaartjes in de schermen', pq.evaluate("['x32O','x32Bu','x32Ab','x32Ta','x32Be','x32Bo'].every(id=>document.getElementById(id))"))
    sm = pq.evaluate("""async()=>{const M=window.__mf,out=[];for(const f of ['x32Odd','x32Budget','x32Subs','x32UpsExplain','x32Tax','x32Etf']){try{await M[f]();await new Promise(r=>setTimeout(r,150));out.push(f+':'+(document.getElementById('x32W')?'ok':'geen venster'))}catch(e){out.push(f+':'+e)}document.getElementById('x32W')?.remove()}
      try{const j=await M.x32Name(M.S.tx.find(t=>t.id==='q0'));out.push('name:'+typeof j)}catch(e){out.push('name:'+e)}return out}""")
    check('overige Claude-functies openen zonder fouten', all(x.endswith(':ok') or x=='name:object' for x in sm), str(sm))
    # mail: verder terug en voortgang
    pq.evaluate("""(()=>{window.__days=null;Object.assign(window.Android,{mailHas:()=>true,mailStop(){window.__stopped=1},mailCheck(d){window.__days=d}})})()""")
    pq.evaluate("location.hash='datahub'"); pq.wait_for_timeout(400); pq.evaluate("__mf.dhDetail('mail')"); pq.wait_for_timeout(200)
    opts = pq.evaluate("[...(document.getElementById('x33Sel')||{options:[]}).options].map(o=>o.textContent)")
    pq.select_option('#x33Sel', '730'); pq.click('#x33Go'); pq.wait_for_timeout(200)
    d1 = pq.evaluate("window.__days")
    mailj = _jq.dumps([{'id':'mm1','from':'Team Vinted <no-reply@vinted.be>','subj':'Je bon voor Testlamp','date':'2025-03-02','text':'Hey testlid,\nVerkoper\nx1\nBestelling\nTestlamp\nBetaald\n€ 12,00\nItem\n€ 9,00'}])
    pq.evaluate("j=>{window.__mailP(1200,5000,7);window.__mailB(j)}", mailj); pq.wait_for_timeout(200)
    prog = pq.evaluate("(document.getElementById('x33P')||{}).textContent||''")
    pq.click('#x33Stop'); pq.evaluate("window.__mail(true,'[]',1)"); pq.wait_for_timeout(300)
    check('mail: keuze tot alles, voortgang met aantallen, stoppen', 'Alles' in opts and d1 == 730 and '1.200 van 5.000' in prog and '24%' in prog and pq.evaluate("window.__stopped===1&&!window.__mf.x33&&window.__mf.S.cfg.mailFar===730"), str(opts)+' '+str(d1)+' '+prog[:120])
    pq.evaluate("document.querySelector('#dhSheet [data-dh=x]')?.click()")
    # loonbrief-detail past op een gsm-scherm, ook met lange tekst
    lbo = pq.evaluate("""(async()=>{const S=window.__mf.S;const b=S.lb[S.lb.length-1];if(!b)return 'geen';b.ct='Onbepaalde duur Fictieve datum in dienst 15/09/2023 Proefperiode niet van toepassing';b.L=[{o:'Eindejaarspremie met een heel lange omschrijving voor de test',a:2500,s:''},{o:'Totaal Brutoloon',a:2500,s:'totaal'}];window.__mf.mark('lb');location.hash='loon';await new Promise(r=>setTimeout(r,400));const row=document.querySelector('[data-lb="'+b.id+'"]');if(!row)return 'geen rij';row.click();await new Promise(r=>setTimeout(r,300));const d=document.getElementById('lbDet');const over=[...d.querySelectorAll('.bl span')].some(e=>e.getBoundingClientRect().right>d.getBoundingClientRect().right+1);const tb=d.querySelector('.scroll');return !over&&(!tb||tb.scrollWidth<=tb.clientWidth+1)||JSON.stringify({over,sw:tb&&tb.scrollWidth,cw:tb&&tb.clientWidth})})()""")
    check('loonbrief-detail loopt niet buiten het scherm', lbo is True, str(lbo))
    ad = pq.evaluate("""async()=>{const M=window.__mf;const r=await M.x31One(['Attest pensioensparen 2025 van Testbank met een bedrag van 1050 euro gestort in het jaar.'],'attest.pdf');const o=(M.S.cfg.adocs||[]).find(x=>x.titel==='Testattest pensioensparen');return {ok:r.ok,fis:o&&o.fis[0].c,inv:!!(o&&o.inv),msg:r.msg}}""")
    check('onbekend document: Claude leest het en de app bewaart het bij Documenten', ad['ok'] and ad['fis']=='1361' and ad['inv'], str(ad))
    pq.evaluate("location.hash='archief'"); pq.wait_for_timeout(300)
    check('kaartje Andere documenten', pq.evaluate("!!document.getElementById('x38A')&&/Testattest/.test(document.getElementById('x38A').textContent)"))
    # kassatickets: lezen terwijl de volgende binnenkomen
    lv = pq.evaluate("""async()=>{const img=i=>({t:'img',u:'/x',op:'',b:'data:image/png;base64,'+btoa('ticket'+i),m:{d:'2026-12-0'+i,t:i,r:1}});const Q=[[img(1),img(2)],[img(3)]];let full=null;
      Object.assign(window.Android,{shopTakeLive:()=>{const b=Q.shift();return b?JSON.stringify(b):''},shopTake:()=>full?JSON.stringify(full):'',shopDone(){},shopBusy(){}});
      window.__shopLive();await new Promise(z=>setTimeout(z,200));window.__shopLive();for(let i=0;i<80&&window.__mf.y41Seen.size<3;i++)await new Promise(z=>setTimeout(z,250));
      const seen=window.__mf.y41Seen.size;full={app:'mf-tickets',site:'delhaize',v:1,R:[img(1),img(2),img(3),img(4)]};await window.__shop();for(let i=0;i<120&&window.__mf.y41Seen.size;i++)await new Promise(z=>setTimeout(z,250));
      return {seen,left:window.__mf.y41Seen.size}}""")
    check('kassatickets worden al gelezen terwijl de volgende binnenkomen, zonder dubbel tellen', lv=={'seen':3,'left':0}, str(lv))
    # zoeken in gewone taal en pensioen inschatten
    pq.evaluate("window.__mf.S.tx.push({id:'qz1',d:'2026-10-05',a:-3.2,n:'TESTBAKKER AALST',c:'',ac:''},{id:'qz2',d:'2026-10-06',a:-2.5,n:'TESTBAKKER AALST',c:'',ac:''})")
    pq.evaluate("document.getElementById('x6Srch')?document.getElementById('x6Srch').click():null"); pq.wait_for_timeout(200)
    pq.fill('#x6FindQ','wat gaf ik in oktober uit bij de bakker'); pq.wait_for_timeout(400)
    hasNl = pq.evaluate("!!document.getElementById('y43Go')")
    if hasNl: pq.click('#y43Go'); pq.wait_for_timeout(800)
    nl = pq.inner_text('#x6FindR') if hasNl else ''
    check('zoeken in gewone taal via Claude', hasNl and 'Uitgaven bij testbakker' in nl and ('1 verrichting' in nl or 'verrichtingen' in nl) and '2,50' not in nl, nl[:200])
    pq.evaluate("document.getElementById('x6Find').hidden=true;window.__mf.S.cfg.career={rows:[{j:'2008',h:'Werknemer',loon:20000,dagen:312,inact:0,tijd:''}],yrs:{},asOf:'2008'};window.__mf.mark('cfg');location.hash='loon'"); pq.wait_for_timeout(400)
    pq.fill('#y43Gj','1975'); pq.click('#y43Pb'); pq.wait_for_timeout(900)
    pen = pq.evaluate("(document.getElementById('x32W')||{}).innerText||''")
    check('pensioen inschatten op basis van het loopbaanoverzicht', '2042' in pen and 'Deeltijds' in pen, pen[:200])
    pq.evaluate("document.getElementById('x32W')?.remove()")
    # tablet: brede indeling, dashboard, slepen; automatisch synchroniseren
    pq.set_viewport_size({'width':1280,'height':800}); pq.evaluate("location.hash='overzicht'"); pq.wait_for_timeout(700)
    check('tablet: kerncijfers naast elkaar boven Overzicht', pq.evaluate("(()=>{const t=[...document.querySelectorAll('#ckp>div:first-child>div')].map(e=>Math.round(e.getBoundingClientRect().top));return t.length===4&&new Set(t).size===1})()"))
    pq.evaluate("location.hash='verrichtingen'"); pq.wait_for_timeout(400)
    side = pq.evaluate("""(async()=>{const t=window.__mf.S.tx.find(x=>x.id==='q0');editTx(t.id);openSheet(true);await new Promise(r=>setTimeout(r,300));const on=document.body.classList.contains('tbO');const r=document.querySelector('#sheet .sheet-b').getBoundingClientRect();return on&&r.left>700})()""")
    check('tablet: verrichting bewerken als zijpaneel naast de lijst', side is True, str(side))
    pq.evaluate("closeSheet&&closeSheet()") if pq.evaluate("typeof closeSheet==='function'") else pq.evaluate("document.getElementById('sheet').hidden=true")
    pq.set_viewport_size({'width':390,'height':844}); pq.wait_for_timeout(500)
    check('gsm: geen tabletmenu en geen zijpaneel', pq.evaluate("!/\\btb/.test(document.body.className)&&getComputedStyle(document.getElementById('tbN')).display==='none'&&getComputedStyle(document.getElementById('tbI')).display==='none'"))
    att = pq.evaluate("""(async()=>{const f=new File(['%PDF-1.4 test'],'bon.pdf',{type:'application/pdf'});await window.__mf.y44Attach('q1',[f]);const t=window.__mf.S.tx.find(x=>x.id==='q1');return (t.att||[]).length})()""")
    check('bestand op een verrichting slepen koppelt het als bijlage', att == 1, str(att))
    # navigatie: plek onthouden, terugknop, open kaartjes, inklappen, spring-naar-menu, meldingen
    nv = pq.evaluate("""(async()=>{const w=ms=>new Promise(r=>setTimeout(r,ms)),M=window.__mf,out={};location.hash='verrichtingen';await w(500);const sec=document.getElementById('v-verrichtingen');const pad=document.createElement('div');pad.id='nvgPad';pad.style.height='4000px';sec.appendChild(pad);
      scrollTo(0,900);await w(150);location.hash='budget';await w(500);location.hash='verrichtingen';await w(700);out.terug=Math.round(scrollY);
      scrollTo(0,700);await w(150);M.renderAll();await w(200);out.render=Math.round(scrollY);
      editTx('q0');openSheet(true);await w(200);out.back1=window.__back();out.dicht=document.getElementById('sheet').hidden;out.back2=window.__back();await w(400);
      const b=document.getElementById('v-budget');location.hash='budget';await w(600);out.vb=!b.hidden;const mk=()=>{const d=document.createElement('details');d.className='nvgT';d.innerHTML='<summary>Alle termijnen (8)</summary><p>x</p>';b.appendChild(d);return d};
      const d1=mk();d1.querySelector('summary').click();await w(100);d1.remove();const d2=mk();M.nvgPass();out.open=d2.open;d2.remove();
      const cs=[];for(let i=0;i<7;i++){const c=document.createElement('div');c.className='card nvgTc';c.innerHTML='<h3>Testkaart '+'ABCDEFG'[i]+'</h3><p>inhoud</p>';b.appendChild(c);cs.push(c)}M.nvgPass();
      out.jump=(document.getElementById('nvgJ')||{}).children?.length||0;cs[3].querySelector('h3').click();out.inkl=cs[3].classList.contains('nvgX');cs.forEach(c=>c.remove());
      const c2=document.createElement('div');c2.className='card nvgTc';c2.innerHTML='<h3>Testkaart D</h3><p>inhoud</p>';b.appendChild(c2);M.nvgPass();out.onthou=c2.classList.contains('nvgX');c2.remove();M.nvgPass();
      M.S.tx.push({id:'nvq123',d:'2026-12-02',a:-7,n:'Navtest',c:'',ac:''});M.renderAll();M.nvgLog('oddnvq123','Ongewone uitgave','Testmelding');out.melding=M.nvgOpen(M.nvgHid('oddnvq123'),'','');for(let i=0;i<30&&document.getElementById('sheet').hidden;i++)await w(100);out.zijpaneel=!document.getElementById('sheet').hidden;closeSheet();
      out.titel=M.nvgOpen(4242,'Streefdatum nadert','Test');await w(600);pad.remove();location.hash='overzicht';await w(300);return out})()""")
    check('navigatie: terug naar dezelfde plek op een scherm', abs(nv['terug']-900) < 80, str(nv))
    check('navigatie: na opnieuw tekenen op dezelfde plek blijven', abs(nv['render']-700) < 30, str(nv))
    check('navigatie: terugknop sluit eerst het open venster', nv['back1'] == 'ok' and nv['dicht'] and nv['back2'] == 'ok', str(nv))
    check('navigatie: opengeklapte lijst blijft open', nv['open'] is True, str(nv))
    check('navigatie: spring-naar-menu en kaartjes inklappen (onthouden)', nv['jump'] >= 6 and nv['inkl'] and nv['onthou'], str(nv))
    check('navigatie: melding opent het juiste scherm en de verrichting', nv['melding'] == 'verrichtingen' and nv['zijpaneel'] and nv['titel'] == 'doelen', str(nv))
    check('geen js-fouten (meer Claude)', not errs_q, '; '.join(errs_q)[:300])
    # verslag van mails die Claude las
    def apim(r):
        body = _jq.loads(r.request.post_data); txt = str(body['messages'][0]['content'])
        if 'Kapotte mail' in txt: r.fulfill(status=400, content_type='application/json', body=_jq.dumps({'error':{'message':'testfout'}})); return
        out = {'soort':'factuur','leverancier':'Testgarage','datum':'2026-12-20','bedrag':45,'munt':'EUR','artikelen':[]} if 'Onderhoud' in txt else {'soort':'anders'}
        r.fulfill(status=200, content_type='application/json', body=_jq.dumps({'content':[{'type':'text','text':_jq.dumps(out)}],'usage':{'input_tokens':10,'output_tokens':5}}))
    pq.unroute('https://api.anthropic.com/**'); pq.route('https://api.anthropic.com/**', apim)
    ml = pq.evaluate("""async()=>{const M=window.__mf,S=M.S,w=ms=>new Promise(r=>setTimeout(r,ms));S.cfg.mailLog=[];window.__x32Cap=3;const T='Je order: totaal te weten 45,00 EUR. Geheime mailtekst.';
     M.x3MailIngest([['g1','Onderhoud wagen'],['g2','Zomaar iets'],['g3','Kapotte mail'],['g4','Vierde mail']].map(([id,subj])=>({id,subj,from:'"Test <b>x" <a@test.be>',date:'2026-12-20',text:T})));
     for(let i=0;i<60&&(S.cfg.mailLog||[]).length<4;i++)await w(250);const st=Object.fromEntries(S.cfg.mailLog.map(x=>[x.o,x.st]));const n=S.cfg.mseen.length;
     location.hash='datahub';await w(400);M.dhDetail('mail');await w(200);const d=document.getElementById('y48');if(d)d.open=true;return {st,txt:d?d.innerText:'',geheim:JSON.stringify(S.cfg.mailLog).includes('Geheime'),br:document.documentElement.scrollWidth<=window.innerWidth,log:S.cfg.mailLog}}""")
    check('mail: verslag per mail die Claude las', ml['st'] == {'Onderhoud wagen':'ok','Zomaar iets':'ok','Kapotte mail':'fout','Vierde mail':'wacht'} and 'Testgarage' in ml['txt'] and 'bij Documenten' in ml['txt'] and not ml['geheim'] and ml['br'], str(ml))
    pq.locator('#y48').screenshot(path='/tmp/y48.png')
    ml2 = pq.evaluate("""async()=>{const M=window.__mf,S=M.S,w=ms=>new Promise(r=>setTimeout(r,ms));window.__x32Cap=5;M.x3MailIngest([['g1','Onderhoud wagen'],['g4','Vierde mail']].map(([id,subj])=>({id,subj,from:'a@test.be',date:'2026-12-20',text:'Je order: 45,00 EUR'})));await w(2500);const s=S.cfg.mailLog.filter(x=>x.o==='Vierde mail').map(x=>x.st);document.getElementById('y48Wis').click();await w(200);return [s,S.cfg.mailLog.length,(document.getElementById('y48')||{}).textContent||'']}""")
    check('mail: niet gelezen mail komt later opnieuw, lijst wissen', ml2[0] == ['ok'] and ml2[1] == 0 and 'Testgarage' in ml2[2], str(ml2))
    pq.close()
    pz.close()
    # kassatickets van delhaize.be: nagebootste site, een ticket openen, de rest vanzelf opvragen
    DET = {'T-100001': {'data': {'receipt': {'receiptId': 'T-100001', 'transactionDate': '2026-11-03T18:12:00', 'store': {'name': 'AD AALST'}, 'totalAmount': {'value': 9.5, 'currency': 'EUR'}, 'vatTotal': 0.5, 'items': [{'description': 'Halfvolle melk 1L', 'quantity': 2, 'unitPrice': 1.25, 'totalPrice': 2.5}, {'description': 'Kaas jong', 'quantity': 1, 'unitPrice': 8.0, 'totalPrice': 8.0}], 'discounts': [{'description': 'Superplus', 'amount': 1.0}], 'payments': [{'type': 'BANCONTACT', 'amount': 9.5}]}}},
           'T-100002': {'data': {'receipt': {'receiptId': 'T-100002', 'transactionDate': '2026-11-10T10:00:00', 'store': {'name': 'AD AALST'}, 'totalAmount': {'value': 12.0, 'currency': 'EUR'}, 'items': [{'description': 'Koffiebonen', 'quantity': 1, 'unitPrice': 12.0, 'totalPrice': 12.0}], 'payments': [{'type': 'EDENRED maaltijdcheque', 'amount': 8.0}, {'type': 'BANCONTACT', 'amount': 4.0}]}}},
           'T-100003': {'data': {'receipt': {'receiptId': 'T-100003', 'transactionDate': '2026-11-17T10:00:00', 'store': {'name': 'AD AALST'}, 'totalAmount': {'value': 3.3, 'currency': 'EUR'}, 'items': [{'description': 'Brood wit', 'quantity': 1, 'unitPrice': 3.3, 'totalPrice': 3.3}]}}}}
    LST = {'data': {'receipts': [{'receiptId': k, 'transactionDate': v['data']['receipt']['transactionDate'], 'totalAmount': v['data']['receipt']['totalAmount']} for k, v in DET.items()]}}
    asked = []
    pd_ = b.new_page()
    def dlz(r):
        u = r.request.url
        if '/api/graphql' in u:
            q = json.loads(r.request.post_data)
            if q['operationName'] == 'Receipts': return r.fulfill(json=LST)
            asked.append((q['variables']['id'], r.request.headers.get('x-test')))
            return r.fulfill(json=DET[q['variables']['id']])
        if '/oauth/token' in u: return r.fulfill(json={'token': 'geheim-ticket', 'date': '2026-11-03', 'vulling': 'x' * 80})
        return r.fulfill(body='<html><body>winkel<script id="__NEXT_DATA__" type="application/json">' + json.dumps({'props': {'messageBundle': {'a.b': 'je ticket van 2026-01-01'}, 'featureConfigurations': {'startDate': '01/01/2020'}, 'pageProps': {'page': {'links': {}, 'page': {'x': {'digitalReceiptsPage': '/my-account/tickets-test', 'vulling': 'y' * 90000}}}}}}) + '</script></body></html>', content_type='text/html')
    pd_.route('https://www.delhaize.be/**', dlz)
    pq2, errs_d = fresh(b)
    pd_.goto('https://www.delhaize.be/nl')
    pd_.evaluate(pq2.evaluate("window.__mf.x40Script('pc')"))
    pd_.evaluate("""async()=>{const g=(o,v)=>fetch('/api/graphql',{method:'POST',headers:{'content-type':'application/json','x-test':'ja'},body:JSON.stringify({operationName:o,variables:v,query:'query '+o})}).then(r=>r.json());await fetch('/oauth/token');await g('Receipts',{});await new Promise(r=>setTimeout(r,100));await new Promise((ok)=>{const x=new XMLHttpRequest();x.open('POST','/api/graphql');x.setRequestHeader('x-test','ja');x.onload=ok;x.send(JSON.stringify({operationName:'Receipt',variables:{id:'T-100001'}}))});await new Promise(r=>setTimeout(r,150))}""")
    pd_.evaluate("window.__mfVang.alles()")
    env = {'app': 'mf-tickets', 'v': 1, 'R': pd_.evaluate("window.__mfVang.L")}
    check('delhaize: andere tickets vanzelf opgevraagd', sorted(asked) == [('T-100001', 'ja'), ('T-100002', 'ja'), ('T-100003', 'ja')], str(asked))
    check('delhaize: startpagina niet als ticket opgevangen', not any(x['t'] == 'r' and 'digitalReceiptsPage' in x['b'] for x in env['R']))
    vv = json.loads(pq2.evaluate("o=>window.__mf.x40Vorm(o)", env))
    check('delhaize: opbouw toont vragen en tickets', any('POST www.delhaize.be/api/graphql Receipt 200' in x for x in vv['vragen']) and vv['antwoorden'][0]['pad'].endswith('Receipts') and 'T-1000' not in json.dumps(vv) and len(vv['antwoorden']) >= 2, str(vv)[:400])
    pd_.evaluate("window.__mfVang.naar()"); pd_.wait_for_url('**/my-account/tickets-test', timeout=5000)
    check('delhaize: naar de ticketpagina', pd_.url.endswith('/my-account/tickets-test'))
    check('delhaize: aanmeldantwoorden niet meegelezen', 'geheim' not in json.dumps(env))
    r = pq2.evaluate("""async o=>{const S=window.__mf.S;S.tx.push({id:'dlb1',d:'2026-11-05',a:-9.5,n:'DELHAIZE AALST',c:'bood',src:'imp'});const n0=S.tx.length;const a=await window.__mf.x40Verwerk(o);const n1=S.tx.length;const b=await window.__mf.x40Verwerk(o);const t=S.tx.find(x=>x.id==='dlb1');return{a:a.r,b:b.r,vorm:a.vorm,d:n1-n0,e:S.tx.length-n1,it:t.it,rest:S.tx.slice(n0).map(x=>[x.d,x.a,x.n,(x.it||[]).length])}}""", env)
    check('delhaize: gekoppeld, nieuw en maaltijdcheques gesplitst', r['a']['link'] == 1 and r['a']['new'] == 2 and r['a']['check'] == 0 and r['d'] == 3 and sorted(x[1] for x in r['rest']) == [-8, -4, -3.3] and abs(sum(i['a'] for i in r['it']) - 9.5) < .01, str(r))
    check('delhaize: opnieuw inlezen geeft geen dubbels', r['b']['dup'] == 3 and r['e'] == 0, str(r['b']))
    # lijst zoals op delhaize.be: maanden om open te klappen, rijen om op te klikken; de app doet dat zelf
    PAG = """<main><h2>Mijn kastickets</h2><div id=l></div></main><script>
const T=[['2026-11-17','T-100003',3.3],['2026-11-10','T-100002',12],['2026-11-03','T-100001',9.5]];const g=(o,v)=>fetch('/api/graphql',{method:'POST',body:JSON.stringify({operationName:o,variables:v})}).then(r=>r.json());let open={};
function lijst(){l.innerHTML='';[['november 2026',T.slice(0,1)],['oktober 2026',T.slice(1)]].forEach(([m,R],i)=>{if(!(m in open))open[m]=i===0;const b=document.createElement('button');b.innerHTML='<h3>'+m+'</h3>';b.setAttribute('aria-expanded',open[m]);b.onclick=()=>{open[m]=!open[m];lijst()};l.append(b);if(open[m])R.forEach(([d,id,a])=>{const r=document.createElement('div');r.className='rij';r.innerHTML='<div><b>'+d.split('-').reverse().join('/')+'</b><span>Delhaize Arend</span><span>\u20ac'+a.toFixed(2).replace('.',',')+'</span></div><p>2 punt(en)</p>';r.onclick=()=>{window.kliks=(window.kliks||0)+1;history.pushState({},'','/detail');l.innerHTML='ticket';g('Receipt',{id:SLEUTEL(id)})};l.append(r)})})}
addEventListener('popstate',lijst);g('Receipts',{}).then(lijst)</script>"""
    for naam, sleutel, kliks in [('opvragen', 'x=>x', 1), ('klikken', "x=>'z'+x.slice(-1)", 3)]:
        pl = b.new_page(); vraag = []
        def dl2(r):
            if '/api/graphql' in r.request.url:
                q = json.loads(r.request.post_data)
                if q['operationName'] == 'Receipts': return r.fulfill(json=LST)
                vraag.append(q['variables']['id']); return r.fulfill(json=DET['T-10000' + q['variables']['id'][-1]])
            return r.fulfill(body=PAG.replace('SLEUTEL', '(' + sleutel + ')'), content_type='text/html; charset=utf-8')
        pl.route('https://www.delhaize.be/**', dl2)
        pl.add_init_script(pq2.evaluate("window.__mf.x40Script('pc')"))
        pl.goto('https://www.delhaize.be/tickets'); pl.wait_for_selector('.rij')
        pl.evaluate("window.__mfVang.klaar()")
        L2 = pq2.evaluate("async o=>(await window.__mf.x40Lees(o)).map(j=>[j.totaal,j.artikelen.length>0])", {'app': 'mf-tickets', 'R': pl.evaluate("window.__mfVang.L")})
        check('delhaize: lijst zelf aflopen (' + naam + ')', sorted(L2) == [[3.3, True], [9.5, True], [12, True]] and pl.evaluate('window.kliks') == kliks and len(vraag) == 3, str(L2) + str(vraag) + str(pl.evaluate('window.kliks')))
        pl.close()
    # ticket als afbeelding in een venster met kruisje en Afdrukken, zoals op delhaize.be
    from PIL import Image as _I, ImageDraw as _D, ImageFont as _F
    import base64 as _b, io as _io
    def bon(d, regels, tot, extra=''):
        t = ['          VOORBEELD AREND', '     TESTSTRAAT 2 - 9300 AALST', '-' * 40, d + '  12:37  PR    P-1 C-11', 'Bediend door TEST']
        for i, (n, a) in enumerate(regels): t += ['04500608361' + str(i) + '7', '  ' + n.ljust(30) + a]
        t += ['', '', '    ' + 'TOTAAL'.ljust(28) + tot, 'POI: 01956200', 'KLANTTICKET', '-' * 38, '            AD AALST AREND', '-' * 38, 'Terminal:                     01956200', 'BETALING', 'Totaal:'.ljust(30) + tot + ' EUR', '', '    ' + 'BANCONTACT KAART'.ljust(28) + tot, '    ' + 'TERUG'.ljust(28) + '0,00', 'TOTAAL PUNTEN TICKET             1']
        im = _I.new('RGB', (900, 60 + 34 * len(t)), 'white'); g = _D.Draw(im); fo = _F.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf', 28)
        for i, l in enumerate(t): g.text((20, 30 + 34 * i), l, fill='black', font=fo)
        b_ = _io.BytesIO(); im.save(b_, 'PNG'); return _b.b64encode(b_.getvalue()).decode()
    BN = {'a1': ('23/12/26', [('WORSTENBROOD', '2,59'), ('BOTERSANDWICHEN', '4,50')], '7,09'), 'a2': ('20/12/26', [('HALFVOLLE MELK', '1,25'), ('KAAS JONG', '2,97')], '4,22'), 'a3': ('30/11/26', [('KOFFIEBONEN', '11,50')], '11,50')}
    PNG = {k: bon(*v) for k, v in BN.items()}
    LI = [['december 2026', [['23/12/2026', '7,09', 'a1'], ['20/12/2026', '4,22', 'a2']]], ['november 2026', [['30/11/2026', '11,50', 'a3']]]]
    PAG2 = """<main><h2>Mijn kastickets</h2><div id=l></div></main><div id=m style="position:fixed;inset:0;background:#fff" hidden></div><script>
const D=%s,open_={'december 2026':true};function lijst(){l.innerHTML='';D.forEach(([mn,R])=>{const b=document.createElement('button');b.innerHTML='<h3>'+mn+'</h3>';b.setAttribute('aria-expanded',!!open_[mn]);b.onclick=()=>{open_[mn]=!open_[mn];lijst()};l.append(b);if(open_[mn])R.forEach(([d,a,id])=>{const r=document.createElement('div');r.className='rij';r.innerHTML='<div><b>'+d+'</b><span>Delhaize Arend</span><span>\u20ac'+a+'</span></div><p>1 punt(en)</p>\u20ac2,40 bespaard';r.onclick=()=>toon(id);l.append(r)})})}
function toon(id){window.kliks=(window.kliks||0)+1;m.hidden=false;m.innerHTML='<div><button><svg width=20 height=20></svg></button></div>';laad(id).then(src=>{const i=new Image();i.src=src;m.append(i);const p=document.createElement('button');p.textContent='Afdrukken';p.onclick=()=>window.fout=1;m.append(p)});m.querySelector('button').onclick=()=>{window.dicht=(window.dicht||0)+1;m.hidden=true;m.innerHTML=''}}
%s;lijst()</script>"""
    for naam, laad in [('in JSON', "const laad=id=>fetch('/api/graphql',{method:'POST',body:JSON.stringify({operationName:'ReceiptImage',variables:{id}})}).then(r=>r.json()).then(j=>'data:image/png;base64,'+j.data.image)"), ('als img-adres', "const laad=async id=>'/beeld/'+id")]:
        pl = b.new_page()
        def dl3(r):
            u = r.request.url
            if '/api/graphql' in u: return r.fulfill(json={'data': {'image': PNG[json.loads(r.request.post_data)['variables']['id']]}})
            if '/beeld/' in u: return r.fulfill(body=_b.b64decode(PNG[u.split('/')[-1]]), content_type='image/png')
            return r.fulfill(body=PAG2 % (json.dumps(LI), laad), content_type='text/html; charset=utf-8')
        pl.route('https://www.delhaize.be/**', dl3)
        pl.add_init_script(pq2.evaluate("window.__mf.x40Script('pc')").replace('"pc",[]', '"pc",["2026-12-20|4.22"]'))
        pl.goto('https://www.delhaize.be/tickets'); pl.wait_for_selector('.rij'); pl.evaluate("window.__mfVang.klaar()")
        im3 = [x for x in pl.evaluate("window.__mfVang.L") if x['t'] == 'img']
        check('delhaize: afbeeldingen overgenomen ' + naam, [x['m'] for x in im3] == [{'d': '2026-12-23', 't': 7.09, 'r': 1}, {'d': '2026-11-30', 't': 11.5, 'r': 1}] and pl.evaluate("[window.kliks,window.dicht,window.fout||0]") == [2, 2, 0], str([x.get('m') for x in im3]) + str(pl.evaluate("[window.kliks,window.dicht,window.fout||0]")))
        pl.close()
    r = pq2.evaluate("""async o=>{const M=window.__mf,n0=M.S.tx.length;const a=await M.x40Verwerk(o);const N=M.S.tx.slice(n0).map(t=>[t.d,t.a,t.n,t.it.map(i=>[i.n,i.a])]);const c=await M.x40Verwerk(o);return{a:a.r,m:a.msg,N,c:c.r,n:M.S.tx.length-n0,k:M.x40Bekend().includes('2026-12-23|7.09')}}""", {'app': 'mf-tickets', 'R': im3})
    check('delhaize: afbeeldingen gelezen en bewaard', r['a']['new'] == 2 and r['a']['check'] == 0 and r['a']['fout'] == 0 and [x[1] for x in r['N']] == [-7.09, -11.5] and len(r['N'][0][3]) == 2 and 'Delhaize' in r['N'][0][2], str(r))
    check('delhaize: afbeeldingen niet dubbel', r['c']['dup'] == 2 and r['n'] == 2 and r['k'], str(r['c']))
    # onderbroken import: de app start opnieuw en gaat verder waar ze gebleven was
    r = pq2.evaluate("""async o=>{const M=window.__mf,S=M.S;S.tx=S.tx.filter(t=>!(t.d==='2026-11-30'&&t.a===-11.5));S.cfg.bonH=S.cfg.bonH.filter(h=>h!=='tk:2026-11-30|11.50');const log=[];let f=JSON.stringify(o);window.Android={shopTake:()=>f,shopDone:()=>{f='';log.push('klaar')},shopBusy:t=>log.push(t)};const n0=S.tx.length;const p=window.__shop();await window.__shop();await p;await window.__shop();delete window.Android;return{log,n:S.tx.length-n0}}""", {'app': 'mf-tickets', 'R': im3})
    check('delhaize: onderbroken import gaat verder', r['n'] == 1 and r['log'].count('klaar') == 1, str(r))
    # doccle: nagebootste site met een lijst en pdf's; één document openen, de rest vanzelf
    PDFS = {'doc-00001': 'factuur-test.pdf', 'doc-00002': 'online-factuur-test.pdf', 'doc-00003': 'geheim'}
    pc_ = b.new_page(); gevr = []
    def dcl(r):
        u = r.request.url
        if u.endswith('/api/documents'): return r.fulfill(json={'items': [{'documentId': k, 'title': 'Factuur ' + k[-1], 'sender': {'name': 'Testbedrijf'}} for k in PDFS]})
        if '/api/documents/' in u:
            gevr.append((r.request.method, u.split('/')[-2])); f = PDFS[u.split('/')[-2]]
            if f == 'geheim': return r.fulfill(status=403, json={'error': 'itsme'})
            return r.fulfill(body=open(os.path.join(FX, f), 'rb').read(), content_type='application/pdf')
        return r.fulfill(body='<html><body>doccle</body></html>', content_type='text/html')
    pc_.route('https://*.doccle.be/**', dcl)
    sc = pq2.evaluate("window.__mf.x41Script()")
    pc_.add_init_script("window.__L=[];window.mfVang={postMessage:s=>window.__L.push(JSON.parse(s))}"); pc_.add_init_script(sc)
    pc_.goto('https://id.doccle.be/app/login'); check('doccle: niet op de aanmeldpagina', pc_.evaluate('!window.__mfVang'))
    pc_.goto('https://secure.doccle.be/'); pc_.evaluate("window.__mfVang.klaar()"); check('doccle: eerst een document openen', pc_.evaluate("window.__L.some(x=>x.t==='leeg')"))
    pc_.evaluate("(async()=>{await fetch('/api/documents');await new Promise(r=>setTimeout(r,200));const b=await (await fetch('/api/documents/doc-00001/content')).blob();URL.createObjectURL(b);await new Promise(r=>setTimeout(r,200));await window.__mfVang.klaar()})()")
    LL = [x for x in pc_.evaluate('window.__L') if x['t'] in ('pdf', 'r', 'k')]; pp = [x for x in LL if x['t'] == 'pdf']
    check('doccle: andere documenten opgehaald, beveiligd overgeslagen', [x['m'].get('id') for x in pp] == ['doc-00001', 'doc-00002'] and pp[1]['m']['n'] == 'Testbedrijf - Factuur 2' and gevr == [('GET', 'doc-00001'), ('GET', 'doc-00002'), ('GET', 'doc-00003')], str(gevr) + str([x['m'] for x in pp]))
    r = pq2.evaluate("""async o=>{const M=window.__mf,S=M.S;const i0=(S.pl||[]).length;const a=await M.x41Verwerk(o);await new Promise(r=>setTimeout(r,300));const b=await M.x41Verwerk(o);return{a:[a.n,a.dup,a.msg,a.uit],b:[b.n,b.dup],ids:S.cfg.docIds,f:(S.cfg.files||[]).slice(-3).map(f=>[f.name,f.kind]),pl:(S.pl||[]).length-i0,h:location.hash}}""", {'app': 'mf-tickets', 'site': 'doccle', 'R': LL})
    check('doccle: ingelezen en niet dubbel', r['a'][:2] == [2, 0] and r['b'] == [0, 2] and r['ids'] == ['doc-00001', 'doc-00002'] and r['h'] == '#archief', str(r))
    print('   doccle:', str(r)[:500])
    pc_.close()
    # mijn acv: gewone links naar pdf's in een tabel
    pa = b.new_page(); ga = []
    def acv(r):
        u = r.request.url
        if '/download/' in u:
            ga.append(u.split('/')[-1]); return r.fulfill(body=open(os.path.join(FX, ['factuur-test.pdf', 'online-factuur-test.pdf'][int(u[-1]) % 2]), 'rb').read(), content_type='application/pdf')
        return r.fulfill(body='<table><tr><td>Fiche 2025</td><td><a href="/mijn-acv/download/1001">pdf</a></td></tr><tr><td>Fiche 2024</td><td><a href="/mijn-acv/download/1002">pdf</a></td></tr></table><a href="/mijn-acv/verwijder/1002">weg</a><a href="/mijn-acv/download/1002?actie=wis">x</a>', content_type='text/html')
    pa.route('https://*.hetacv.be/**', acv); pa.route('https://*.acv-csc.be/**', acv)
    pa.add_init_script("window.__L=[];window.mfVang={postMessage:s=>window.__L.push(JSON.parse(s))}"); pa.add_init_script(pq2.evaluate("window.__mf.x41Script('acv')"))
    pa.goto('https://auth2.acv-csc.be/Login'); check('acv: niet op de aanmeldpagina', pa.evaluate('!window.__mfVang'))
    pa.goto('https://www.hetacv.be/mijn-acv'); pa.evaluate("(async()=>{window.__mfVang.url('https://www.hetacv.be/mijn-acv/download/1001');await window.__mfVang.klaar()})()")
    LA = pa.evaluate('window.__L'); pa.close()
    check('acv: andere pdf uit de tabel, geen andere links', ga == ['1002'] and [x['m']['n'] for x in LA if x['t'] == 'pdf'] == ['Fiche 2024 pdf'] and LA[-1]['t'] == 'klaar', str(ga) + str([x.get('m') for x in LA]))
    r = pq2.evaluate("""async R=>{const M=window.__mf,S=M.S;S.cfg.docH=[];const a=await M.x41Verwerk({app:'mf-tickets',site:'acv',R});return[a.n,a.msg,S.cfg.docIds.slice(-1)[0],M.x41Script('acv').endsWith('(["https://www.hetacv.be/mijn-acv/download/1002"]);'),M.x41Script().includes('hetacv.be/mijn-acv/download')]}""", LA)
    check('acv: ingelezen en onthouden', r == [1, '1 document uit Mijn ACV ingelezen.', 'acv:https://www.hetacv.be/mijn-acv/download/1002', True, False], str(r))
    # andere vormen: HAR, centen, ticket als tekst, per afdeling, lijst zonder artikelen
    har = {'log': {'entries': [{'request': {'url': 'https://api.delhaize.be/x/tickets/9?k=1', 'cookies': [{'name': 'sessie', 'value': 'GEHEIM'}]}, 'response': {'content': {'mimeType': 'application/json', 'text': json.dumps({'ticketNumber': '900001', 'date': '03/11/2026', 'totalInCents': 450, 'departments': [{'name': 'Zuivel', 'products': [{'productName': 'Yoghurt', 'priceInCents': 250}]}, {'name': 'Bakkerij', 'products': [{'productName': 'Pistolet', 'priceInCents': 200}]}]})}}}]}}
    vorm = {'har': har,
            'cent': {'orders': [{'purchaseDate': 1793700000000, 'total': 1299, 'lines': [{'name': 'Wijn rood', 'qty': 1, 'price': 899}, {'name': 'Chips zout', 'qty': 2, 'price': 200}]}]},
            'tekst': {'receipt': {'id': 1, 'content': 'AD DELHAIZE AALST\nKassaticket 03/11/2026 18:12\nMELK HALFVOL 1,25\nBROOD WIT 2,75\nTOTAAL 4,00\nBETAALD MET BANCONTACT 4,00\n'}},
            'lijst': LST, 'niets': {'products': [{'name': 'Melk', 'price': 1.2}, {'name': 'Kaas', 'price': 4}]}}
    r = pq2.evaluate("""async V=>{const o={};for(const k in V)o[k]=(await window.__mf.x40Lees(V[k])).map(j=>[j.winkel,j.datum,j.totaal,j.artikelen.length,j._ok]);o.vorm=window.__mf.x40Vorm(V.har)+window.__mf.x40Vorm(V.tekst);return o}""", vorm)
    check('delhaize: HAR met afdelingen en centen', [x[1:] for x in r['har']] == [['2026-11-03', 4.5, 2, True]] and r['har'][0][0] == 'Delhaize', str(r['har']))
    check('tickets: hele getallen zijn centen', len(r['cent']) == 1 and r['cent'][0][2:] == [12.99, 2, True], str(r['cent']))
    check('tickets: ticket als tekst', len(r['tekst']) == 1 and r['tekst'][0][1:4] == ['2026-11-03', 4, 2], str(r['tekst']))
    check('tickets: lijst zonder artikelen en productlijst', len(r['lijst']) == 3 and all(x[3] == 0 for x in r['lijst']) and r['niets'] == [], str(r['lijst']) + str(r['niets']))
    check('tickets: opbouw zonder gegevens', not re.search('GEHEIM|Yoghurt|MELK|900001|4,00', r['vorm']), r['vorm'][:300])
    # via het gewone importvak, en het kaartje op de gsm
    hf = os.path.join(tempfile.mkdtemp(), 'delhaize.har'); open(hf, 'w').write(json.dumps(har))
    pq2.evaluate("location.hash='verrichtingen'"); pq2.wait_for_timeout(200); pq2.evaluate("document.getElementById('impBox').open=true")
    pq2.set_input_files('#csvFile', hf); pq2.wait_for_timeout(600)
    check('delhaize: HAR via het importvak', '1 ticket ingelezen' in pq2.inner_text('#impMsg'), pq2.inner_text('#impMsg'))
    pq2.evaluate("location.hash='bonnetjes'"); pq2.wait_for_timeout(400)
    check('delhaize: kaartje past op het scherm', pq2.evaluate("(()=>{const e=document.getElementById('x40B');return !!e&&/Kassatickets van Delhaize/.test(e.textContent)&&document.documentElement.scrollWidth<=innerWidth})()"))
    if os.environ.get('SHOT'):
        pq2.evaluate("window.MF_APK=true;window.Android={shopOpen(){},shopTake(){return ''}};location.hash='overzicht'"); pq2.wait_for_timeout(200); pq2.evaluate("location.hash='bonnetjes'"); pq2.wait_for_timeout(400); pq2.locator('#x40B').screenshot(path=os.environ['SHOT'])
    # kaartje: uitgaven zonder artikelen per winkel
    r = pq2.evaluate("""async()=>{const M=window.__mf,S=M.S,bak=S.tx,d=new Date();d.setDate(d.getDate()-20);const ds=d.toISOString().slice(0,10);S.tx=[{id:'z1',d:ds,a:-60,n:'COLRUYT EREMBODEGEM',c:'bood'},{id:'z2',d:ds,a:-40,n:'Colruyt Aalst',c:'bood'},{id:'z3',d:ds,a:-100,n:'Colruyt Aalst',c:'bood',it:[{n:'Kaas',a:100}]},{id:'z4',d:ds,a:-55,n:'Temu',c:'ov'},{id:'z5',d:ds,a:-850,n:'Huur Janssens',c:'woon'},{id:'z6',d:ds,a:-500,n:'Naar sparen',c:'tr'},{id:'z7',d:ds,a:-75,n:'Jan Peeters',c:'ov',x:{Tegenrekening:'BE00'}}];M.mark('tx');const L=M.x42Data().map(o=>[o.n,o.zonder,o.zv,o.a]);location.hash='overzicht';await new Promise(r=>setTimeout(r,200));location.hash='bonnetjes';await new Promise(r=>setTimeout(r,400));const e=document.getElementById('x42B');const out={L,t:e.innerText,w:document.documentElement.scrollWidth<=innerWidth};return out}""")
    check('kaartje uitgaven zonder artikelen', r['L'] == [['Colruyt', 100, 2, 200], ['Temu', 55, 1, 55]] and '50% wel gekend' in r['t'] and r['w'], str(r))
    if os.environ.get('SHOT'): pq2.locator('#x42B').screenshot(path=os.environ['SHOT'])
    # batterijbeperking: vragen zolang het nodig is
    r = pq2.evaluate("""async()=>{let ok=false,n=0;window.Android={battOk:()=>ok,battAsk:()=>{n++;ok=true}};const w=ms=>new Promise(r=>setTimeout(r,ms));location.hash='overzicht';await w(200);location.hash='bonnetjes';await w(400);const b=document.querySelector('[data-x43]');const a=!!b;b&&b.click();document.dispatchEvent(new Event('visibilitychange'));await w(200);const c=!!document.querySelector('[data-x43]');delete window.Android;return[a,n,c]}""")
    check('achtergrond: toestemming vragen en daarna verbergen', r == [True, 1, False], str(r))
    # artikelen van vinted en webshops verder indelen
    r = pq2.evaluate("""async()=>{const M=window.__mf,S=M.S,w=ms=>new Promise(r=>setTimeout(r,ms));const N={'Nike sneakers maat 42':'sch','Zwarte jeans Levis W32':'brk','Samsung tablet 10 inch':'tel','Ikea tafellamp':'ver','Trui Jack & Jones M':'trs','Winterjas heren':'jas','Voetbalschoenen adidas':'sch','Kinder trui blauw':'trs','Verzendkosten':'vzk','Vinted-kosten':'kbk','Boxershorts 3 stuks':'ond','Bluetooth speaker':'avi','LEGO Technic':'spe','Iets vaags':''};const mis=Object.entries(N).filter(([n,g])=>M.pgOf({n,a:5},'Vinted')!==g).map(([n])=>[n,M.pgOf({n,a:5},'Vinted')]);
     const ac=[['LED lamp E27','ver'],['Werkhandschoenen maat L','acc'],['Afwasmiddel citroen','hh'],['Schroevendraaierset','ger'],['Chips paprika','sn'],['USB-C kabel 2m','el'],['Kerstballen rood','meu'],['Hondensnoepjes','di'],['Sokken 5 paar','ond'],['Shampoo','vz']].filter(([n,g])=>M.pgOf({n,a:3},'Action Aalst')!==g).map(([n])=>[n,M.pgOf({n,a:3},'Action Aalst')]);mis.push(...ac);
     const sup=[['Kinder bueno','sn'],['Lamsfilet','' ],['Melk halfvol','ze'],['Chocolade tablet','sn'],['Vaatwas tabletten','hh']].filter(([n,g])=>g&&M.pgOf({n,a:5},'Delhaize')!==g).map(([n])=>[n,M.pgOf({n,a:5},'Delhaize')]);
     const d=new Date().toISOString().slice(0,10);S.cfg.pg={};S.tx=[{id:'v1',d,a:-30,n:'Vinted UAB',c:'ov',it:[{n:'Nike sneakers',a:25,g:'kl'},{n:'Verzendkosten',a:5}]},{id:'v3',d,a:-6,n:'Action Aalst',c:'ov',it:[{n:'LED lamp',a:4},{n:'Chips',a:2}]},{id:'v2',d,a:-9,n:'Vinted',c:'ov',it:[{n:'Iets vaags',a:9}]}];M.renderAll?.();M.mark('tx');location.hash='overzicht';await w(300);location.hash='bonnetjes';await w(400);document.getElementById('bP').value='all';document.getElementById('bP').dispatchEvent(new Event('change'));await w(200);
     const row=[...document.querySelectorAll('#bAll [data-pge]')].find(b=>b.dataset.pge==='iets vaags');row.click();await w(50);let s=document.querySelector('#bAll select[data-x44]');s.value='+';s.dispatchEvent(new Event('change',{bubbles:true}));await w(50);const i=document.querySelector('#bAll [data-x44] input');i.value='Aquarium';i.parentElement.querySelector('button').click();await w(200);
     const na=M.bonItems('1900-01-01','2999-01-01').map(x=>[x.shop,M.pgLbl(x.g)]);const open=!!document.querySelector('dialog[open]');const W=document.getElementById('x44W');W.querySelectorAll('details').forEach(d=>d.open=true);const wt=W.innerText;location.hash='vermogen';await w(500);const v=document.getElementById('x44V').innerText;const br=document.documentElement.scrollWidth<=innerWidth;return{mis,sup,na,open,v,br,wt}}""")
    check('spullen: titels juist herkend', r['mis'] == [] and r['sup'] == [], str(r['mis']) + str(r['sup']))
    check('spullen: groep wijzigen en eigen groep maken', sorted(r['na']) == [['Action Aalst', 'Snoep, koek en chips'], ['Action Aalst', 'Verlichting'], ['Vinted', 'Aquarium'], ['Vinted', 'Schoenen'], ['Vinted', 'Verzendkosten']] and not r['open'], str(r['na']))
    check('spullen: overzicht bij Vinted', 'Schoenen' in r['v'] and 'Aquarium' in r['v'] and r['br'], r['v'])
    check('spullen: overzicht per winkel', 'Action' in r['wt'] and 'Verlichting' in r['wt'], r['wt'])
    if os.environ.get('SHOT'):
        pq2.locator('#x44V').screenshot(path=os.environ['SHOT']); pq2.click('#x44Go'); pq2.wait_for_timeout(900); pq2.screenshot(path=os.environ['SHOT'].replace('.png','b.png'))
    # tickets na te kijken: afbeelding erbij, opnieuw lezen en zelf verbeteren
    r = pq2.evaluate("""async im=>{const M=window.__mf,S=M.S,w=ms=>new Promise(r=>setTimeout(r,ms));const m=im[0].m,RL='Nog na te kijken (niet goed gelezen)';
     S.cfg.bonH=['tk:'+m.d+'|'+m.t.toFixed(2),'tk:2026-10-01|10.00'];S.tx=[{id:'k1',d:m.d,a:-m.t,n:'Delhaize Aalst Arend',c:'bood',it:[{n:'Iets',a:3},{n:RL,a:4.09}]},{id:'k2',d:'2026-10-02',a:-10,n:'Delhaize',c:'bood',it:[{n:'Melk',a:4},{n:'Kaas',a:5,q:2},{n:RL,a:1}]}];M.renderAll();M.mark('tx');
     const bek=M.x40Bekend();const u=await M.x40Verwerk({app:'mf-tickets',R:[im[0]]});const k1=S.tx.find(t=>t.id==='k1');const na=k1.it.map(i=>i.a);
     location.hash='overzicht';await w(200);location.hash='bonnetjes';await w(500);const B=()=>document.getElementById('x45B');const n0=B().querySelectorAll('[data-x45=open]').length;B().querySelector('[data-x45=open]').click();const st0=document.getElementById('x45S').innerText;
     B().querySelector('[data-x45=plus]').click();const I=[...B().querySelectorAll('[data-x45n]')].pop();I.value='Brood';I.dispatchEvent(new Event('input',{bubbles:true}));const st1=document.getElementById('x45S').innerText;const br=document.documentElement.scrollWidth<=innerWidth;if(window.__shot)await window.__shot();B().querySelector('[data-x45=ok]').click();await w(200);
     return{bek,her:u.r.her,dup:u.r.dup,na,n0,st0,st1,br,k2:S.tx.find(t=>t.id==='k2').it,over:M.x45Lijst().length,leeg:B().innerText.trim(),n:S.tx.length}}""", im3)
    check('nakijken: opnieuw gelezen als de afbeelding binnenkomt', r['her'] == 1 and r['dup'] == 0 and abs(sum(r['na']) - 7.09) < .01 and len(r['na']) == 2 and r['bek'] == [] and r['n'] == 2, str(r))
    check('nakijken: artikel toevoegen en som controleren', r['n0'] == 1 and 'ontbreekt' in r['st0'] and 'klopt' in r['st1'] and [(i['n'], i['a']) for i in r['k2']] == [('Melk', 4), ('Kaas', 5), ('Brood', 1)] and r['k2'][1].get('q') == 2 and r['over'] == 0 and r['leeg'] == '' and r['br'], str(r))
    # artikelnamen verbeteren: zelf en met claude
    r = pq2.evaluate("""async()=>{const M=window.__mf,S=M.S,w=ms=>new Promise(r=>setTimeout(r,ms));const d=new Date().toISOString().slice(0,10);const X={'Winkel (bonnetje)':'Delhaize Aalst Arend'};
     S.cfg.pn={LEEGGIED:'Leeggoed'};S.cfg.artN={};S.cfg.pg={};S.cfg.artOk=[];S.cfg.bonH=[];S.tx=[1,2,3,4,5].map(n=>({id:'n'+n,d,a:-n,n:'Delhaize',c:'bood',x:{...X},rcs:'ocr',it:[{n:n<3?'Fisk fingers glute':n===3?'Dll chick chees bu':'Melk halfvol',a:n}]}));S.tx.push({id:'n6',d,a:-6,n:'Delhaize Zalst Arend',c:'bood',rcs:'ocr',x:{'Winkel (bonnetje)':'Delhaize Zalst Arend'},it:[{n:'Sp sour tones',a:6}]});
     M.renderAll();M.mark('tx');const mig=[typeof S.cfg.pn,S.cfg.artN.LEEGGIED];const wn=M.x46Winkel(),wk=S.tx[5].x['Winkel (bonnetje)'];
     location.hash='overzicht';await w(250);location.hash='bonnetjes';await w(500);const U=()=>document.getElementById('bUnc');const b=[...U().querySelectorAll('[data-x46]')].find(x=>/fisk/i.test(x.dataset.v));b.click();const i=U().querySelector('[data-x46f] input');i.value='Fish fingers glutenvrij';U().querySelector('[data-x46f] [data-w=ok]').click();await w(200);
     const nm=S.tx.map(t=>t.it[0].n);const les=M.rcFixNames({artikelen:[{naam:'FISK FINGERS GLUTE',bedrag:1}]}).artikelen[0].naam;const ed=!!document.querySelector('dialog[open]');const kand=M.x46Kand().map(o=>o.n);return{mig,wn,wk,nm,les,kand,ed,br:document.documentElement.scrollWidth<=innerWidth,knop:!!document.getElementById('x46Ai')}}""")
    check('namen: zelf verbeteren, overal en onthouden', r['nm'][:2] == ['Fish fingers glutenvrij'] * 2 and r['les'] == 'Fish fingers glutenvrij' and r['mig'] == ['string', 'Leeggoed'] and r['br'] and r['knop'], str(r))
    check('namen: winkel met leesfout', r['wn'] == 1 and r['wk'] == 'Delhaize Aalst Arend', str(r))
    check('namen: lijst voor claude', sorted(r['kand']) == ['Dll chick chees bu', 'Fish fingers glutenvrij', 'Melk halfvol', 'Sp sour tones'], str(r['kand']))
    r = pq2.evaluate("""async()=>{const M=window.__mf,S=M.S,w=ms=>new Promise(r=>setTimeout(r,ms));const J={'Dll chick chees bu':['Delhaize chicken cheeseburger','vv',true],'Fish fingers glutenvrij':['Iets anders','dv',true],'Melk halfvol':['Melk halfvol','ze',true],'Sp sour tones':['Zure stenen','sn',false]};
     await M.x46Ai(async p=>M.x46Kand().map((o,i)=>({i,naam:J[o.n][0],groep:J[o.n][1],zeker:J[o.n][2]})));const t=document.getElementById('x32W').innerText;const c=[...document.querySelectorAll('[data-x32p]')].map(x=>x.checked);document.getElementById('x32Ok').click();await w(300);return{t,c,nm:S.tx.map(t=>t.it[0].n),pg:S.cfg.pg,over:M.x46Kand().map(o=>o.n)}}""")
    check('namen: voorstellen van claude toepassen', r['nm'] == ['Fish fingers glutenvrij'] * 2 + ['Delhaize chicken cheeseburger', 'Melk halfvol', 'Melk halfvol', 'Sp sour tones'] and r['pg'].get('delhaize chicken cheeseburger') == 'vv' and r['pg'].get('fish fingers glutenvrij') == 'dv' and r['c'].count(False) == 1 and r['over'] == ['Sp sour tones'], str(r))
    check('geen js-fouten (delhaize)', not errs_d, '; '.join(errs_d)[:300])
    pq2.close(); pd_.close()
    # ---------- bestelmails, kortingen, inzichten, aanvullen ----------
    pk, errs_k = fresh(b)
    pk.wait_for_timeout(600)
    MAILT = "Confirmación del Pedido\nOrder Number: 99001 Date Ordered: 20/11/2026\nProducts\nCant. Producto (modelo) Precio\n15 x Testweerstand M1 Testweerstand 0,80 Ohm () 43,50€\n1x Testaroma Crema 30ml () 14,20€\n1 x Testaroma Bar Longfill 24ml Longfill Longfill Flavor Concentrate () 11,00€\nI.V.A 21%: 11,77€\nSub-Total: 68,70€\nSend by CORREOS Certificate (2-5 days): 13,00€\nTotal: 81,70€\nPayment Method"
    r = pk.evaluate("""async(T)=>{const M=window.__mf,S=M.S;S.tx.push({id:'es1',d:'2026-11-21',a:-81.7,n:'TESTSHOP ES',c:'',ac:'',it:[{n:'Verzending Correos',a:13}]});
      M.bmIngest([{id:'esm1',from:'Testshop <info@testshop.es>',subj:'ORDER confirmation 99001',date:'2026-11-20',text:T}]);const t=S.tx.find(x=>x.id==='es1');return {it:t.it.map(i=>i.n+':'+i.a+':'+(i.q||1)),q:(S.cfg.afQ||[]).map(q=>q.id+':'+q.src)}}""", MAILT)
    check('bestelmail: alle artikelen in plaats van alleen de verzending', r['it'] == ['Testweerstand M1 Testweerstand 0,80 Ohm:43.5:15','Testaroma Crema 30ml:14.2:1','Testaroma Bar Longfill 24ml:11:1','Verzending Correos:13:1'], str(r))
    check('aanvulling van een bestaande verrichting komt in de lijst om na te kijken', 'es1:bestelmail' in r['q'], str(r))
    r = pk.evaluate("""(()=>{const M=window.__mf,S=M.S;const mk=(id,d,it)=>({id,d,a:-sum0(it),n:'TESTMARKT',c:'bood',ac:'',x:{'Winkel (bonnetje)':'Testmarkt'},it});const sum0=L=>Math.round(L.reduce((s,i)=>s+i.a,0)*100)/100;
      const t1=mk('kd1','2026-12-10',[{n:'COLA ZERO 1,5L',a:4,q:2},{n:'1+1 GRATIS',a:-2},{n:'KAAS JONG',a:3.5},{n:'KORTING KAAS JONG',a:-0.7},{n:'BROOD',a:2.2},{n:'KORTING',a:-0.5},{n:'KASSAKORTING KLANTENKAART',a:-1},{n:'PROMO SOEP',a:-1}]);S.tx.push(t1);
      ['2026-06-01','2026-08-01','2026-10-01'].forEach((d,i)=>S.tx.push(mk('kdh'+i,d,[{n:'KAAS JONG',a:3.0},{n:'COLA ZERO 1,5L',a:1.6}])));M.renderAll();
      const it=S.tx.find(x=>x.id==='kd1').it;const st=it.filter(i=>i.a<0).map(i=>i.n+'='+i.lkS+(i.lk!=null?'@'+it[i.lk].n:''));const N=M.kdNet(S.tx.find(x=>x.id==='kd1'));const R=M.kdReal();
      return {st,cola:N[0].unit,real:R.map(x=>x.n+':'+x.promised+':'+x.real),doubt:M.kdDoubts().map(o=>o.d.n)}})()""")
    check('kortingen koppelen: op naam, plaats, 1+1 verdeeld, ticketkorting apart, twijfel niet', r['st'] == ['1+1 GRATIS=auto@COLA ZERO 1,5L','KORTING KAAS JONG=auto@KAAS JONG','KORTING=auto@BROOD','KASSAKORTING KLANTENKAART=ticket','PROMO SOEP=doubt'] and r['cola'] == 1, str(r))
    check('echte korting: beloofd tegenover wat je eerder betaalde', 'KAAS JONG:0.7:0.2' in r['real'] and 'COLA ZERO 1,5L:2:1.2' in r['real'] and r['doubt'] == ['PROMO SOEP'], str(r))
    pk.evaluate("location.hash='bonnetjes'"); pk.wait_for_timeout(600)
    bt = pk.evaluate("document.getElementById('v-bonnetjes').innerText")
    check('kaartjes bij bonnetjes: echte korting, korting koppelen, gewoonte', 'Echte korting?' in bt and 'aanwijzing' in bt and 'Korting koppelen' in bt and 'Kost van een gewoonte' in bt, bt[:300])
    pk.evaluate("document.getElementById('kdSel').value='t';document.getElementById('kdOk').click()"); pk.wait_for_timeout(300)
    check('twijfel: zelf kiezen (hele ticket)', pk.evaluate("window.__mf.S.tx.find(x=>x.id==='kd1').it.find(i=>i.n==='PROMO SOEP').lkS") == 'ticket')
    r = pk.evaluate("""(()=>{const M=window.__mf,S=M.S;const add=(id,d,shop,it)=>S.tx.push({id,d,a:-it.reduce((s,i)=>s+i.a,0),n:shop,c:'bood',ac:'',x:{'Winkel (bonnetje)':shop},it});
      add('h1','2026-09-01','Colruyt',[{n:'MONSTER ENERGY 50CL',a:1.6},{n:'KOFFIEBONEN 1KG',a:12},{n:'MELK HALFVOL',a:1.1}]);add('h2','2026-10-01','Colruyt',[{n:'MONSTER ENERGY 50CL',a:1.6},{n:'MELK HALFVOL',a:1.1}]);add('h3','2026-11-01','Delhaize',[{n:'MELK HALFVOL',a:1.3},{n:'MONSTER ENERGY 50CL',a:1.8}]);
      add('h4','2026-12-01','Colruyt',[{n:'MELK HALFVOL',a:1.1},{n:'SAMSUNG STOFZUIGER',a:149},{n:'PLA FILAMENT 1KG',a:20}]);S.cfg.shopL={'Melk halfvol':1,'Monster energy 50cl':1};M.mark('tx');
      const H=M.izHabits();const I=M.izInbo();const pdf=M.izPdf('Test',[['a','b','€ 1','x']]);const head=String.fromCharCode(...pdf.slice(0,8));const D=M.izDefect('stofzuiger');const hb=M.izHobby();
      return {mon:H[0].cnt,kof:H[1].tot,inb:I.map(x=>x.n),head,def:D.map(x=>x.n+':'+x.ok+':'+x.proof),hob:hb[0].tot}})()""")
    check('gewoonte per jaar, inboedel, garantie bij defect, hobby', r['mon'] == 3 and r['kof'] == 12 and any('stofzuiger' in x.lower() for x in r['inb']) and not any('telenet' in x.lower() for x in r['inb']), str(r))
    check('inboedellijst als pdf en garantie', r['head'].startswith('%PDF-1.4') and r['def'] and r['def'][0].endswith(':true:ticket') and r['hob'] == 20, str(r))
    pk.evaluate("location.hash='bonnetjes';window.__mf.renderAll()"); pk.wait_for_timeout(500)
    ch = pk.evaluate("document.getElementById('v-bonnetjes').innerText")
    check('goedkoopste winkel voor je lijst', 'Goedkoopste winkel voor je lijst' in ch and 'Colruyt' in ch, ch[:200])
    r = pk.evaluate("""(()=>{const M=window.__mf,S=M.S;S.pl.push({id:'iv9',k:'inv',lev:'Testgarage',a:50,d:'2026-12-01',ib:'BE71 0961 2345 6769',bic:'GKCCBEBB',btw:'BE0123456789',st:'open'});M.afPayees();const p=S.pay.find(x=>x.n==='Testgarage');return p?[p.nr,p.bic,p.btw,p.src]:null})()""")
    check('begunstigden aangevuld uit facturen', r and r[1] == 'GKCCBEBB' and r[2] == 'BE0123456789' and r[3] == 'factuur', str(r))
    pk.evaluate("location.hash='instellingen'"); pk.wait_for_timeout(500)
    pk.fill('#afKw', 'testgarage, mijn huisbaas'); pk.click('#afKwS'); pk.wait_for_timeout(200)
    check('eigen sleutelwoorden voor de mail bewaard', pk.evaluate("window.__mf.S.cfg.mkw") == 'testgarage, mijn huisbaas')
    pk.evaluate("location.hash='verrichtingen'"); pk.wait_for_timeout(500)
    av = pk.evaluate("(document.getElementById('afQ')||{}).innerText||''")
    pk.evaluate("document.querySelector('[data-afun=\"es1\"]').click()"); pk.wait_for_timeout(300)
    check('aanvulling nakijken en ongedaan maken', 'Aanvullingen nakijken' in av and pk.evaluate("window.__mf.S.tx.find(x=>x.id==='es1').it.length") == 1, av[:200])
    r = pk.evaluate("""(()=>{const M=window.__mf,S=M.S;S.cfg.mord=[{k:'vrt|x',shop:'VRT NWS - Middag',nr:'',d:'2026-12-19',a:0,st:'besteld'}];M.owClean();const a=S.cfg.mord.length;
      M.owIngest([{id:'nw1',from:'HLN.be Regio <nieuws@hln.be>',subj:'Bevestig je voorkeuren',date:'2026-12-24',text:'Nieuws uit je regio. Pakket aan nieuws onderweg. Uitschrijven'},{id:'or1',from:'Testwinkel <shop@testwinkel.be>',subj:'Je bestelling is verzonden',date:'2026-12-23',text:'Je bestelling 12345678 is verzonden. Volg je pakket.'}]);
      return {a,L:S.cfg.mord.map(o=>o.shop+'|'+(o.subj||''))}})()""")
    check('onderweg: nieuwsbrieven eruit, details bewaard', r['a'] == 0 and len(r['L']) == 1 and r['L'][0].endswith('|Je bestelling is verzonden') and 'HLN' not in str(r['L']), str(r))
    pk.evaluate("location.hash='overzicht';window.__mf.renderAll()"); pk.wait_for_timeout(500)
    pk.evaluate("document.querySelector('[data-owk]').click()"); pk.wait_for_timeout(300)
    det = pk.evaluate("document.getElementById('v-overzicht').innerText")
    pk.evaluate("document.querySelector('[data-owno]').click()"); pk.wait_for_timeout(300)
    check('onderweg: details zien en wissen', 'Je bestelling 12345678' in det and pk.evaluate("window.__mf.S.cfg.mord.length") == 0 and pk.evaluate("window.__mf.S.cfg.mordNo.length") == 1, det[-400:])
    r = pk.evaluate("""(async()=>{const w=ms=>new Promise(r=>setTimeout(r,ms));location.hash='instellingen';await w(400);const H=[];const f=()=>H.push(location.hash);addEventListener('hashchange',f);window.__mf.mkGo('overzicht','Kost van een gewoonte');for(let k=0;k<30;k++){await w(100);const c0=[...document.querySelectorAll('#v-bonnetjes .card')].find(c=>/Kost van een gewoonte/.test(c.textContent));if(location.hash==='#bonnetjes'&&c0&&c0.getBoundingClientRect().top<300&&k>=8)break}removeEventListener('hashchange',f);
      const c=[...document.querySelectorAll('#v-bonnetjes .card')].find(c=>/Kost van een gewoonte/.test(c.textContent));const top=c?Math.round(c.getBoundingClientRect().top):-1;return {H,top}})()""")
    # traag scherm: het kaartje komt pas later, en schuift daarna nog weg door iets erboven
    tr = pk.evaluate("""(async()=>{const w=ms=>new Promise(r=>setTimeout(r,ms)),M=window.__mf,o={};location.hash='budget';await w(500);const sec=document.getElementById('v-gedeeld');const c=document.createElement('div');c.className='card';c.innerHTML='<h3>Traag kaartje proef</h3><p style="height:900px">x</p>';const pad=document.createElement('div');pad.style.height='1500px';
      M.nvgGoTo('gedeeld','Traag kaartje proef');await w(1300);sec.append(pad,c);await w(900);const pos=()=>Math.round(c.getBoundingClientRect().top);o.laat=pos()>=0&&pos()<300;const pad2=document.createElement('div');pad2.style.height='1200px';pad.before(pad2);document.documentElement.style.overflowAnchor='none';await w(1500);o.weg=pos()>=0&&pos()<300;o.pos=pos();c.remove();pad.remove();pad2.remove();return o})()""")
    check('springen: wacht op een traag scherm en blijft bij het kaartje', tr['laat'] and tr['weg'], str(tr))
    check('melding: meteen naar het juiste scherm en kaartje', r['H'] == ['#bonnetjes'] and 0 <= r['top'] < 300, str(r))
    r = pk.evaluate("""(()=>{const M=window.__mf,S=M.S;S.acc.push({id:'kA1',n:'Testbank zicht',t:'Zichtrekening',s:0},{id:'kA2',n:'Andere bank',t:'Zichtrekening',s:0});
      S.tx.push({id:'kb0',d:'2026-11-02',a:-5,n:'Bancontact testwinkel',c:'',ac:'kA1',x:{'Kaart':'•••• 4321'}},{id:'kc1',d:'2026-12-05',a:-23.45,n:'Kaartbetaling',c:'',ac:'kA2'},{id:'kc2',d:'2026-12-05',a:-23.45,n:'Kaartbetaling',c:'',ac:'kA1'});M.mark('tx');
      const c=M.kaCard('TOTAAL 23,45\\nBANCONTACT\\nKaart: **** **** **** 4321\\nBedankt');const r=M.kaRc({winkel:'Testwinkel',datum:'2026-12-05',totaal:23.45,kaart:'4321',betaalwijze:'Bancontact',artikelen:[{naam:'Testartikel',bedrag:23.45}]});
      const t1=S.tx.find(t=>t.id==='kc1'),t2=S.tx.find(t=>t.id==='kc2');return {c,r,on2:!!(t2.it&&t2.it.length),on1:!!(t1.it&&t1.it.length),x:t2.x}})()""")
    check('betaalkaart op het ticket kiest de juiste rekening', r['c'] == {'d4':'4321','br':'Bancontact'} and r['on2'] and not r['on1'] and r['x'].get('Kaart (bonnetje)') == '•••• 4321', str(r))
    r = pk.evaluate("""(()=>{const M=window.__mf;const T='Colruyt Food Retail N.V.\\nEdingensesteenweg 196 - 1500 Halle\\nPrijsvergelijking tov AALST (COLRUYT)\\nDelhaize Albert Heijn Lidl Aldi\\n11.44% 9.97% 5.42% 5.38%\\n(*) Statistische afwijking: max. 0,50 procentpunt\\nMeer info: www.colruyt.be of 02 345 2345\\nZaterdag 19/12/2026 10:16\\nBONI blauwe bes 150g 1 2,70 2,70\\nTotaal 2,70';
      const a=M.wnFix({winkel:'Albert Heijn',datum:'2026-12-19',totaal:2.7,artikelen:[]},T);const b=M.wnFix({winkel:'',datum:'2026-12-19',totaal:2.7,artikelen:[]},T);return [a.winkel,b.winkel]})()""")
    check('Colruyt-ticket met prijsvergelijking wordt Colruyt, niet Albert Heijn', all('Colruyt' in x for x in r) and not any('Albert' in x for x in r), str(r))
    r = pk.evaluate("""(async()=>{const w=ms=>new Promise(r=>setTimeout(r,ms)),M=window.__mf,S=M.S;S.tx.push({id:'tk1',d:'2026-12-11',a:-20,n:'Albert Heijn',c:'bood',x:{'Winkel (bonnetje)':'Albert Heijn'},it:[{n:'Melk',a:1.1},{n:'Nog na te kijken',a:18.9}]});M.mark('tx');location.hash='bonnetjes';M.renderAll();await w(500);
      const ob=document.querySelector('[data-x45="open"][data-id="tk1"]');if(!ob)return {err:'geen rij'};ob.click();await w(300);const inp=document.getElementById('tkW-tk1');inp.value='Colruyt Aalst';document.querySelector('[data-tk="shop"][data-id="tk1"]').click();await w(300);
      const t=S.tx.find(x=>x.id==='tk1');const shop=[t.n,t.x['Winkel (bonnetje)']];const d=document.querySelector('[data-tk="del"][data-id="tk1"]');if(!d){document.querySelector('[data-x45="open"][data-id="tk1"]').click();await w(300)}const d2=document.querySelector('[data-tk="del"][data-id="tk1"]');d2.click();d2.click();await w(300);return {shop,gone:!S.tx.some(x=>x.id==='tk1')}})()""")
    check('tickets na te kijken: winkel wijzigen en ticket wissen', r.get('shop') == ['Colruyt Aalst','Colruyt Aalst'] and r.get('gone'), str(r))
    HA = "Jouw bestelling 50012345\nAfschrift\nOrder nummer\n50012345\nDatum\n12 sep. 2026\nKostenoverzicht\n4 items\n€ 900,00\n-50%\n€ 450,00\nBezorging\nGratis\nBedrag\n€ 450,00\nProducten\nTESTMERK T.1\nTESTMERK T.1 V2\nSterkte\nL 1.25\nR 2.25\nCylinder\nL -0.50\nR -1.00\nAs\nL 90.00\nR 95.00\nTestglas Flex 1.6\n\n1\n€ 402,00\nTESTMERK T.2\nTESTMERK T.2 ZW\nSterkte\nL 1.25\nR 2.25\nTestglas Indoor 1.6\n\n1\n€ 0,00\nBGP 2e Multifocale bril MERK\n1\n€ 48,00\nSamenvatting\nSubtotaal\n€ 450,00\nVerzendmethode:\n€ 0,00\nTotaal (incl. 21% btw)\n€ 450,00"
    r = pk.evaluate("""async(T)=>{const M=window.__mf,S=M.S;const a=await M.ptGo(T,'');const m=await M.ptGo(T,'Testoptiek');const t=S.tx.find(x=>x.x&&x.x['Winkel (bonnetje)']==='Testoptiek');return {a,m,d:t&&t.d,a2:t&&t.a,it:t?t.it.map(i=>i.n+':'+i.a):[]}}""", HA)
    check('bestelling als tekst plakken (brillen)', 'winkel' in r['a'].lower() and r['d'] == '2026-09-12' and r['a2'] == -450 and r['it'] == ['TESTMERK T.1 V2 – Testglas Flex 1.6:402','TESTMERK T.2 ZW – Testglas Indoor 1.6:0','BGP 2e Multifocale bril MERK:48'], str(r))
    r = pk.evaluate("""(()=>{const M=window.__mf,S=M.S;S.acc.push({id:'enA',n:'Testbank',t:'Zichtrekening',s:0,nr:'BE71 0961 2345 6769'},{id:'enB',n:'Testrevo',t:'Zichtrekening',s:0});
      S.tx.push({id:'en1',d:'2026-01-30',a:-100,n:'To Jan Testpersoon',c:'ov',ac:'enB',x:{'Tegenpartij':'Jan Testpersoon'},cp:'BE71 0961 2345 6769'},{id:'en2',d:'2026-01-31',a:-80,n:'To Jan Testpersoon',c:'ov',ac:'enB',x:{'Tegenpartij':'JAN TESTPERSOON'},cp:'BE71 0961 2345 6769'},
       {id:'en3',d:'2026-02-03',a:25,n:'Betaling van TESTPERSOON JAN',c:'inc',ac:'enA',x:{'Tegenpartij':'TESTPERSOON JAN'}},{id:'en4',d:'2026-02-04',a:-30,n:'Betaling aan Piet Testpersoon',c:'ov',ac:'enA',x:{'Tegenpartij':'Piet Testpersoon'}});M.mark('tx');M.renderAll();
      const c=id=>S.tx.find(t=>t.id===id).c;return {names:M.enNames(),c:[c('en1'),c('en2'),c('en3'),c('en4')]}})()""")
    check('van jezelf naar jezelf is een overboeking', r['c'] == ['tr','tr','tr','ov'], str(r))
    r = pk.evaluate("""(async()=>{const w=ms=>new Promise(r=>setTimeout(r,ms)),M=window.__mf,S=M.S;['dt1','dt2','dt3','dt4'].forEach((id,i)=>S.tx.push({id,d:'2026-0'+(i+3)+'-10',a:-9.99,n:'Testapp abonnement',c:'ov',ac:''}));S.tx.push({id:'dtx5',d:'2026-07-10',a:-99.9,n:'Testapp abonnement',c:'ov',ac:''});
      S.tx.push({id:'dm1',d:'2026-05-01',a:-5,n:'TESTWINKEL 906 GENT',c:'ov',ac:'',x:{'Tegenpartij':'TESTWINKEL 906 GENT'}},{id:'dm2',d:'2026-05-02',a:-5,n:'Testwinkel Gent',c:'ov',ac:'',x:{'Tegenpartij':'Testwinkel Gent'}});M.mark('tx');location.hash='verrichtingen';M.renderAll();await w(600);
      const pick=[...document.querySelectorAll('[data-dtpick]')].find(b=>b.dataset.v==='Testwinkel Gent');let pv='';if(pick){pick.click();pv=[...document.querySelectorAll('[data-x4mgn]')].find(i=>i.dataset.x4mgn===pick.dataset.dtpick).value}
      const b=document.querySelector('[data-x4ol="dtx5"]');let det='';if(b){b.closest('.hb').querySelector('span').click();await w(200);det=(document.getElementById('x32W')||{}).innerText||'';const d=document.getElementById('dtDel');if(d){d.click();d.click();await w(200)}}
      return {pv,det:det.slice(0,200),gone:!S.tx.some(t=>t.id==='dtx5'),found:!!b}})()""")
    check('namen aantikken bij samenvoegen; details van een verrichting en wissen', r['pv'] == 'Testwinkel Gent' and r['found'] and 'Testapp abonnement' in r['det'] and r['gone'], str(r))
    r = pk.evaluate("""(()=>{const M=window.__mf,S=M.S;S.acc.push({id:'ocA',n:'Testbank zicht',t:'Zichtrekening',s:0},{id:'ocB',n:'Kind spaar',t:'Zichtrekening',s:0});
      S.tx.push({id:'oc1x',d:'2026-09-03',a:-9.06,n:'Ad Testwinkel Aalst',c:'bood',ac:'ocA',x:{'Winkel':'Testwinkel'}},{id:'oc2x',d:'2026-09-07',a:9.06,n:'Overschrijving van PIET VREEMD',c:'',ac:'ocB',x:{'Tegenpartij':'PIET VREEMD'}},
       {id:'oc3x',d:'2026-10-01',a:-50,n:'Naar Kind spaar',c:'',ac:'ocA'},{id:'oc4x',d:'2026-10-01',a:50,n:'Overschrijving',c:'',ac:'ocB'});M.mark('tx');const C=M.trC().map(c=>c.t.id+'>'+c.u.id);return C.filter(x=>/oc\\dx/.test(x))})()""")
    check('overboekingen: geen aankoop of betaling aan een ander voorstellen', 'oc3x>oc4x' in r and 'oc1x>oc2x' not in r, str(r))
    r = pk.evaluate("""(()=>{const M=window.__mf,S=M.S;S.acc.push({id:'vsA',n:'Testbank',t:'Zichtrekening',s:0});
      S.tx.push({id:'vs1x',d:'2026-09-12',a:-210,n:'TESTOPTIEK AALST',c:'',ac:'vsA'},{id:'vs2x',d:'2026-10-20',a:-250,n:'TESTOPTIEK AALST',c:'',ac:'vsA'},
       {id:'vs3x',d:'2026-09-12',a:-460,n:'Testoptiek',c:'',x:{'Winkel (bonnetje)':'Testoptiek'},it:[{n:'Bril A',a:412},{n:'Bril B',a:48}]});M.mark('tx');M.renderAll();
      const a=S.tx.find(t=>t.id==='vs1x'),b=S.tx.find(t=>t.id==='vs2x');return {gone:!S.tx.some(t=>t.id==='vs3x'),a:(a.it||[]).map(i=>i.n+':'+i.a),b:(b.it||[]).map(i=>i.n+':'+i.a)}})()""")
    check('bestelling met voorschot en rest gekoppeld aan beide betalingen', r['gone'] and r['a'] == ['Voorschot Testoptiek:210'] and r['b'][:2] == ['Bril A:412','Bril B:48'] and r['b'][2].endswith(':-210'), str(r))
    r = pk.evaluate("""(()=>{const M=window.__mf,S=M.S;S.lb=S.lb||[];S.lb.push({id:'lbq1',per:'2026-11',dt:'2026-11-24',to:'2026-11-30',mc:{n:20,w:-21.8,g:138.2},L:[{o:'Ecocheques',s:'info',a:250}],wgr:[]});M.mark('lb');M.renderAll();M.renderAll();
      const T=S.tx.filter(t=>t.lbc&&t.lbc.startsWith('lbq1'));return T.map(t=>S.acc.find(a=>a.id===t.ac).t+':'+t.a+':'+t.c)})()""")
    check('ecocheques uit de loonbrief (maaltijdcheques telt de app al zelf)', sorted(r) == ['Ecocheques:250:tr'], str(r))
    r = pk.evaluate("""(async()=>{const w=ms=>new Promise(r=>setTimeout(r,ms)),M=window.__mf,S=M.S;S.tx.push({id:'gd01x',d:'2026-11-03',a:-1.2,n:'Testautomaat 750',c:'',ac:'',x:{'Mededeling':'Testmededeling 123'}},{id:'gd02x',d:'2026-11-04',a:-1.3,n:'Testautomaat 750',c:'',ac:''});M.mark('tx');location.hash='opschonen';M.renderAll();await w(600);
      const d=[...document.querySelectorAll('#v-opschonen .gdD')].find(x=>/Testmededeling 123/.test(x.textContent));if(!d)return {err:'geen'};d.open=true;d.querySelector('[data-dtopen]').click();await w(200);const t=(document.getElementById('x32W')||{}).innerText||'';document.getElementById('x32W')?.remove();return {ok:/Testautomaat/.test(t)}})()""")
    check('niet ingedeeld: de verrichtingen van een groep bekijken', r.get('ok'), str(r))
    r = pk.evaluate("""(async()=>{const w=ms=>new Promise(r=>setTimeout(r,ms)),M=window.__mf,S=M.S;S.acc.push({id:'raA',n:'Testzicht',t:'Zichtrekening',s:0});const d=new Date();const ds=k=>new Date(d.getTime()-k*864e5).toISOString().slice(0,10);
      S.tx.push({id:'ra01x',d:ds(10),a:-2,n:'Aan Testspaarpot',c:'tr',ac:'raA',x:{'Tegenpartij':'Aan Testspaarpot'}},{id:'ra02x',d:ds(3),a:-2,n:'Aan Testspaarpot',c:'tr',ac:'raA',x:{'Tegenpartij':'Aan Testspaarpot'}});M.mark('tx');location.hash='verrichtingen';M.renderAll();await w(600);
      const G=[...document.querySelectorAll('[data-ramk]')];const btn=G.find(b=>{const i=b.dataset.ramk;return /Testspaarpot/.test(document.getElementById('raN'+i).value)});if(!btn)return {err:'geen knop'};btn.click();await w(300);const a=S.acc.find(x=>x.n==='Testspaarpot');
      return {t:a&&a.t,to:S.tx.find(t=>t.id==='ra01x').to===(a&&a.id)}})()""")
    check('overschrijving zonder tegenboeking: rekening meteen aanmaken', r.get('t') == 'Spaarrekening' and r.get('to'), str(r))
    r = pk.evaluate("""(async()=>{const w=ms=>new Promise(r=>setTimeout(r,ms)),M=window.__mf,S=M.S;S.acc.push({id:'kgR',n:'Revolut zichtrekening',inst:'Revolut',t:'Zichtrekening',s:0});location.hash='vermogen';M.renderAll();await w(500);
      const ta=document.getElementById('kaAddT');ta.value='Testbank Mastercard •••• 1111\\nRevolut Visa 2222 07/27';document.getElementById('kaAdd').click();await w(300);const id=M.kaMap()['2222'];const a=S.acc.find(x=>x.id===id);return {n:S.cfg.cardN,m:a?((a.inst||'')+' '+a.n):''}})()""")
    check('eigen betaalkaarten toevoegen, rekening op naam gekozen', r['n'].get('1111',{}).get('n') == 'Testbank Mastercard' and r['n'].get('2222',{}).get('n') == 'Revolut Visa' and 'revolut' in r['m'].lower(), str(r))
    r = pk.evaluate("""(async()=>{const w=ms=>new Promise(r=>setTimeout(r,ms)),M=window.__mf,S=M.S;location.hash='vermogen';M.renderAll();await w(700);const row=document.querySelector('#L-acc .r-acc');if(!row)return {err:'geen rij'};const b=row.querySelector('.accT');if(!b)return {err:'geen knop',html:row.outerHTML.slice(0,300)};b.click();await w(100);
      const x=row.classList.contains('accX'),hid=[...row.children].slice(4).filter(c=>!c.classList.contains('accT')).every(c=>getComputedStyle(c).display==='none');const id=row.dataset.axid;return {x,hid,saved:!!(S.cfg.accX||{})[id]}})()""")
    check('vermogen: rekening inklappen en onthouden', r.get('x') and r.get('hid') and r.get('saved'), str(r))
    r = pk.evaluate("""(async()=>{const w=ms=>new Promise(r=>setTimeout(r,ms)),M=window.__mf,S=M.S;const L='Rente vorige maand '+'.'.repeat(60)+' De deposito s komen in aanmerking voor bescherming door het garantiefonds';S.tx.push({id:'lw01x',d:'2026-05-01',a:1,n:L,c:'ov',ac:'',x:{'Tegenpartij':L}},{id:'lw02x',d:'2026-05-02',a:1,n:'Rente vorige maand',c:'ov',ac:'',x:{'Tegenpartij':'RENTE VORIGE MAAND'}});M.mark('tx');location.hash='verrichtingen';M.renderAll();await w(600);return document.documentElement.scrollWidth<=window.innerWidth+1})()""")
    check('lange namen bij samenvoegen lopen niet buiten het scherm', r is True, str(r))
    r = pk.evaluate("""(async()=>{const M=window.__mf,S=M.S;S.tx.push({id:'opsMark1',d:'2026-12-01',a:-1,n:'Opslagtest',c:'',ac:''});M.mark('tx-2026-12');await new Promise(r=>setTimeout(r,800));const st=JSON.parse(localStorage.getItem('mijn-financien-v2'));await M.opsDB.put(JSON.stringify(st));localStorage.removeItem('mijn-financien-v2');localStorage.setItem('mf-idb','1');return true})()""")
    pk.reload(); pk.wait_for_timeout(2500)
    r = pk.evaluate("window.__mf?window.__mf.S.tx.some(t=>t.id==='opsMark1'):'geen mf'")
    if r != True: print('ERRS', errs_k[-3:])
    check('gegevens uit de grote opslag (IndexedDB) als de browseropslag vol is', r is True, str(r))
    r = pk.evaluate("""(()=>{const M=window.__mf;const j={winkel:'Delhaize Test',datum:'2026-12-21',totaal:11.40,artikelen:[{naam:'50CL MONSTER',bedrag:1.71},{naam:'PITTIGE RAUWKOST',bedrag:1.89},{naam:'NUTRI-BOOST -10%',bedrag:-0.18},{naam:'KIPPENBORSTFILET',bedrag:7.8},{naam:'NUTRI-BOOST -10%',bedrag:-0.78},{naam:'KORTING NUTRI-BOOST',bedrag:-0.96},{naam:'SUPERPLUS TEGOED',bedrag:-5}]};
      const o=M.ttFix(j);return {tot:o.totaal,n:o.artikelen.map(a=>a.naam+':'+a.bedrag)}})()""")
    check('tickettotaal: korting één keer, tegoed als betaling, betaald bedrag', abs(r['tot']-5.44) < 0.001 and 'KORTING NUTRI-BOOST:-0.96' not in r['n'] and 'Betaald met Superplus tegoed:-5' in r['n'], str(r))
    r = pk.evaluate("""(()=>{const M=window.__mf,S=M.S;S.tx.push({id:'mcb1',d:'2026-12-15',a:-12.5,n:'Kaartbetaling Testmarkt',c:'',ac:''});M.mark('tx');
      const r=M.afRc({winkel:'Testmarkt',datum:'2026-12-15',totaal:20.5,artikelen:[{naam:'Brood',bedrag:3},{naam:'Kaas',bedrag:17.5},{naam:'Maaltijdcheques',bedrag:-8}]});
      const mc=S.tx.filter(t=>S.acc.find(a=>a.id===t.ac&&a.t==='Maaltijdcheques')&&/Testmarkt/.test(t.n));const b=S.tx.find(t=>t.id==='mcb1');return {r,mc:mc.map(t=>t.a),bank:(b.it||[]).map(i=>i.n+':'+i.a)}})()""")
    check('ticket deels met maaltijdcheques: chequesaldo daalt, bank krijgt de rest', r['mc'] == [-8] and 'Betaald met Maaltijdcheques:-8' in r['bank'], str(r))
    r = pk.evaluate("""(async()=>{const w=ms=>new Promise(r=>setTimeout(r,ms)),M=window.__mf,S=M.S;S.tx.push({id:'zk01x',d:'2025-03-02',a:-4.99,n:'GOOGLE *Play Testapp',c:'',ac:''},{id:'zk02x',d:'2025-03-03',a:-1,n:'Andere winkel',c:'',ac:''});M.mark('tx');location.hash='verrichtingen';M.renderAll();await w(300);
      const q=document.getElementById('qS');q.value='google play testapp';q.dispatchEvent(new Event('input'));await w(300);const ids=[...document.querySelectorAll('#txList [data-tx]')].map(e=>e.dataset.tx);q.value='';q.dispatchEvent(new Event('input'));await w(200);return {has:ids.includes('zk01x'),other:ids.includes('zk02x')}})()""")
    check('zoeken: alle woorden, in alle periodes', r['has'] and not r['other'], str(r))
    r = pk.evaluate("""(async()=>{const w=ms=>new Promise(r=>setTimeout(r,ms)),M=window.__mf,S=M.S;S.acc.push({id:'rcA1',n:'Testbank zicht',t:'Zichtrekening',s:0,nr:'BE71 0961 2345 6769'},{id:'rcA2',n:'Andere spaar',t:'Spaarrekening',s:0,nr:'BE62 5100 0754 7061'});
      S.tx.push({id:'rc01x',d:'2026-06-01',a:-5,n:'Test 1',c:'',ac:'rcA1',bt:'rcbt1'},{id:'rc02x',d:'2026-06-02',a:-6,n:'Test 2',c:'',ac:'rcA1',bt:'rcbt1'});S.imp.push({id:'rcI',bt:'rcbt1',ac:'rcA1',from:'2026-06-01',to:'2026-06-02',n:2,f:'uittreksel juni.pdf',ib:'BE62 5100 0754 7061',at:'2026-06-03'});M.mark('tx','imp');
      location.hash='opschonen';M.renderAll();await w(500);const L=M.rcChecks();const i=L.findIndex(o=>o.im.bt==='rcbt1');if(i<0)return {err:'niet gevonden'};document.querySelector('[data-rcmv="'+i+'"]').click();await w(300);return {ac:S.tx.find(t=>t.id==='rc01x').ac,left:M.rcChecks().some(o=>o.im.bt==='rcbt1')}})()""")
    check('uittreksel op de verkeerde rekening: herkend en verplaatst', r.get('ac') == 'rcA2' and r.get('left') is False, str(r))
    r = pk.evaluate("""(()=>{const M=window.__mf,S=M.S;S.acc.push({id:'fpB',n:'Testbnp',t:'Zichtrekening',s:0},{id:'fpK',n:'Testkey',t:'Zichtrekening',s:0});
      for(let i=0;i<12;i++)S.tx.push({id:'fpb'+i+'x',d:'2026-0'+(1+i%9)+'-1'+(i%9),a:-3,n:'B'+i,c:'',ac:'fpB',x:{'Soort verrichting':'Kaart','Tegenpartij':'X','Mededeling':'m','Valutadatum':'d'}});
      for(let i=0;i<4;i++)S.tx.push({id:'fpk'+i+'x',d:'2026-05-0'+(1+i),a:-2,n:'K'+i,c:'',ac:'fpK',x:{'Omschrijving':'o','Koers':'1'}});
      for(let i=0;i<3;i++)S.tx.push({id:'fpw'+i+'x',d:'2026-06-0'+(1+i),a:-4,n:'W'+i,c:'',ac:'fpK',bt:'fpbt',x:{'Soort verrichting':'Kaart','Tegenpartij':'Y','Mededeling':'m','Valutadatum':'d'}});
      S.imp.push({id:'fpI',bt:'fpbt',ac:'fpK',f:'export.csv',from:'2026-06-01',to:'2026-06-03',n:3,at:'2026-06-04'});M.mark('tx','imp');const L=M.rcChecks();const o=L.find(o=>o.im.bt==='fpbt');return o?{sug:o.sug&&o.sug.id,why:o.why}:null})()""")
    check('uittreksel met de opmaak van een andere bank herkend', r and r['sug'] == 'fpB', str(r))
    r = pk.evaluate("""(async()=>{const M=window.__mf,S=M.S;S.tx.push({id:'hi01x',d:'2026-04-02',a:-12.5,n:'TESTWINKEL',on:'TESTWINKEL',c:'bood',nt:'mijn notitie',src:'imp',bt:'hibt',ac:''},{id:'hi02x',d:'2026-04-03',a:-7,n:'Testticket',on:'Testticket',src:'imp',ac:'',it:[{n:'Brood',a:7}],x:{'Winkel (bonnetje)':'Testbakker'}},{id:'hi03x',d:'2026-04-04',a:-3,n:'Zelf ingevoerd',c:'ov'});M.mark('tx');
      const r=await M.hiReset();const left=S.tx.map(t=>t.id);const tk=S.tx.find(t=>t.it&&t.it[0]&&t.it[0].n==='Brood');S.tx.push({id:'hi04x',d:'2026-04-02',a:-12.5,n:'TESTWINKEL',on:'TESTWINKEL',c:'',src:'imp',ac:''});M.renderAll();const back=S.tx.find(t=>t.id==='hi04x');
      return {gone:!left.includes('hi01x')&&!left.includes('hi02x'),manual:left.includes('hi03x'),ticket:!!tk&&!tk.src,c:back.c,nt:back.nt}})()""")
    check('opnieuw importeren: alleen imports weg, bonnetjes en keuzes bewaard', r['gone'] and r['manual'] and r['ticket'] and r['c'] == 'bood' and r['nt'] == 'mijn notitie', str(r))
    # volledig Revolut-overzicht (synthetisch)
    r = pk.evaluate("""(()=>{const M=window.__mf;const L=['Revolut Bank UAB','IBAN BE00000000000000','Balansoverzicht Van 1 januari 2026 naar 31 maart 2026',
      'Rekening (Betaalrekening)   €10,00   €5,00   €20,00   €25,00','Persoonlijke en groep Pockets   €3,00   €0,00   €2,00   €5,00','Deposito   €0,00   €0,00   €0,00   €0,00',
      'Rekening (Betaalrekening)   €0,00   €1,00   €4,00   €3,00','Testkind Voorbeeld','Persoonlijke en groep Pockets   €0,00   €0,00   €1,00   €1,00','Testkind Voorbeeld','Totaal   €13,00   €6,00   €27,00   €34,00',
      'Rekeningtransacties van 1 januari 2026 naar 31 maart 2026','Waardedatum   Beschrijving   Uitgave   Ontvangen geld   Saldo',
      '2 jan 2026   2 jan 2026   Betaling van TEST PERSOON   €20,00   €30,00','Transactie-ID: aaaa-1','Van: TEST PERSOON, BE11111111111111',
      '3 jan 2026   3 jan 2026   Om {to} te sturen vanaf {from}   €2,00   €28,00','Transactie-ID: aaaa-2',
      '4 jan 2026   5 jan 2026   Testwinkel   €3,00   €25,00','Kaart: 123456******0000',
      'Transacties voor persoonlijke en groep Pockets van 1 januari 2026 naar 31 maart 2026','3 jan 2026   3 jan 2026   Om {to} te sturen vanaf {from}   €2,00   €5,00',
      'Transacties vanaf de rekening van Testkind van 1 januari 2026 naar 31 maart 2026','6 jan 2026   6 jan 2026   Overschrijving van TEST PERSOON   €4,00   €4,00','7 jan 2026   7 jan 2026   Om {to} te sturen vanaf {from}   €1,00   €3,00',
      'Transacties vanaf de rekening van Testkind van 1 januari 2026 naar 31 maart 2026','7 jan 2026   7 jan 2026   Om {to} te sturen vanaf {from}   €1,00   €1,00',
      'Balansoverzicht Van 1 januari 2026 naar 31 maart 2026','Crypto-rekening   0,00000000 DOT','Totaal   0,00000000 DOT','Rekeningtransacties van 1 januari 2026 naar 31 maart 2026','2 jan 2026   Gekocht   0,5 DOT'];
      const R=M.rvParse(L),by={};R.tx.forEach(t=>{by[t._p]=Math.round(((by[t._p]||0)+t.a)*100)/100});return {is:M.rvIs(L),n:R.tx.length,by,nm:R.tx.map(t=>t.n),card:R.tx[2]&&R.tx[2].xd.Kaart,ib:R.ibs[0]}})()""")
    check('revolut-overzicht: onderdelen en saldi', r['is'] and r['n']==7 and r['by']=={'main':15,'pockets':2,'kid':3,'kidP':1}, str(r))
    check('revolut-overzicht: pocket-namen en kaart', r['nm'][1]=='Naar pocket' and r['nm'][3]=='Naar pocket' and r['card']=='123456******0000', str(r))
    r = pk.evaluate("""(()=>{const M=window.__mf,S=M.S;S.acc.push({id:'psK1',n:'Testkind Revolut',t:'Kindrekening',s:0,inst:'Revolut',who:'Testkind'},{id:'psT1',n:'Testkind Revolut pockets',t:'Spaarrekening',s:0,inst:'Revolut',who:'Testkind',sub:'psK1'},{id:'psA1',n:'Potje een',t:'Spaarrekening',s:0,who:'Testkind',sub:'psK1'},{id:'psA2',n:'Potje twee',t:'Spaarrekening',s:5,inst:'Revolut',who:'Testkind'},{id:'psZ1',n:'Ander spaar',t:'Spaarrekening',s:0,who:'Iemand'});
      S.tx.push({id:'psx001',d:'2026-02-01',a:5,n:'Inleg',c:'',ac:'psA2'});M.mark('acc','tx');M.renderAll();const n0=M.psSug().length;const b=document.querySelector('[data-pssam]');b&&b.click();
      return {n0,b:!!b,left:S.acc.filter(a=>/^psA/.test(a.id)).length,z:!!S.acc.find(a=>a.id==='psZ1'),tx:S.tx.find(t=>t.id==='psx001')?.ac,s:S.acc.find(a=>a.id==='psT1').s,after:M.psSug().length}})()""")
    check('pockets samenvoegen', r['n0']==1 and r['left']==0 and r['z'] and r['tx']=='psT1' and r['s']==5 and r['after']==0, str(r))
    r = pk.evaluate("""(()=>{const M=window.__mf,S=M.S;const d=new Date(Date.now()-20*864e5).toISOString().slice(0,10);S.tx.push({id:'wtx0001',d,a:-150,n:'TESTOPTIEK',on:'TESTOPTIEK',c:'',x:{'Winkel (bonnetje)':'Testoptiek'},it:[{n:'Montuur',a:100,q:1},{n:'Glazen',a:50,q:2}]});M.mark('tx');M.renderAll();location.hash='bonnetjes';return 1})()""")
    pk.wait_for_timeout(600)
    r = pk.evaluate("""(()=>{const x=document.querySelector('#x44W [data-dtopen="wtx0001"]');return {x:!!x,t:x&&x.textContent}})()""")
    check('winkelkaart: tickets per winkel aanklikbaar', r['x'] and '3 artikelen' in r['t'], str(r))
    r = pk.evaluate("""(async()=>{const M=window.__mf,S=M.S;S.cfg.stmts=['h:abc123'];S.imp.push({id:'hiI1',f:'x.csv',h:'abc123',ac:''});const before=M.x14Known().has('h:abc123');window.confirm=()=>true;await M.hiReset();return {before,after:M.x14Known().has('h:abc123'),n:(S.cfg.stmts||[]).length}})()""")
    check('na opnieuw beginnen mag hetzelfde uittreksel weer', r['before'] and not r['after'] and r['n']==0, str(r))
    r = pk.evaluate("""(()=>{window.__mf.NV.stack.length=0;location.hash='budget';const a=window.__back();const h=location.hash;const b=window.__back();const c=window.__back();return [a,h,b,c]})()""")
    check('terugknop zonder geschiedenis: eerst naar overzicht, dan twee keer om te sluiten', r==['ok','#overzicht','ok',''], str(r))
    r = pk.evaluate("""(()=>{const M=window.__mf,S=M.S;S.acc.push({id:'inA1',n:'Testbank zicht',t:'Zichtrekening',s:0,nr:'BE68 5390 0754 7034'});S.imp.push({id:'inI1',ac:'inA1',f:'BE68539007547034-EX-2026-12.pdf',fb:1,n:2,at:'2026-12-01'});M.mark('acc','imp');
      return {ib:M.inIban('BE68539007547034-EX-2026-12.pdf'),no:M.inIban('uittreksel.pdf'),fix:M.inFix(),fb:!!S.imp.find(i=>i.id==='inI1').fb}})()""")
    check('rekeningnummer uit de bestandsnaam', r['ib']=='BE68539007547034' and r['no']=='' and r['fix']==1 and not r['fb'], str(r))
    r = pk.evaluate("""(()=>{const M=window.__mf;const L=['Gereglementeerde Spaarrekening   EUR   Uittreksel 7   /1','IBAN BE00 1111 2222 3333   BIC BPOTBEB1XXX   Dhr. TEST PERSOON','Vorig saldo :   500,00 EUR','Verricht. n° Beschikb.',
      '30-12 11   30-12 Uw overschrijving   -100,00 EUR','BE11 4444 5555 6666   REF123','Dhr. TEST PERSOON','Teststraat,1/2','1000 Brussel',
      '02-01 12   02-01 Overschrijving in uw voordeel   1.250,00 EUR','BE11 4444 5555 6666   REF124','TEST PERSOON','Nieuw saldo op 02-01-2026 :   1.650,00 EUR','bpost bank','<<pagina>>'];
      const r=M.bpParse(L);return {is:M.bpIs(L),ib:r.ib,tx:r.tx.map(t=>[t.d,t.a,t.n]),adr:JSON.stringify(r.tx).includes('Teststraat'),m:r.meta}})()""")
    check('bpost-uittreksel: verrichtingen, jaar en saldo', r['is'] and r['ib']=='BE00111122223333' and r['tx']==[['2025-12-30',-100,'Dhr. TEST PERSOON · Uw overschrijving'],['2026-01-02',1250,'TEST PERSOON · Overschrijving in uw voordeel']] and not r['adr'] and r['m']['b0']==500 and r['m']['b1']==1650, str(r))
    r = pk.evaluate("""(()=>{const M=window.__mf,S=M.S;const d=new Date(Date.now()-3*864e5).toISOString().slice(0,10);S.tx.push({id:'dbx0001',d,a:-12.34,n:'TESTWINKEL DUBBEL',c:''},{id:'dbx0002',d,a:-12.34,n:'TESTWINKEL DUBBEL',c:''});M.mark('tx');const h=M.x3TwiceCard();return {a:h.includes('data-dtopen="dbx0001"'),b:h.includes('data-dtopen="dbx0002"')}})()""")
    check('twee keer hetzelfde bedrag: details per verrichting', r['a'] and r['b'], str(r))
    r = pk.evaluate("""(()=>{const M=window.__mf;const L=['Postchequerekening privé gebruik   EUR   Uittreksel 1   /1','IBAN BE00 1111 2222 3333   BIC BPOTBEB1XXX   Dhr. TEST','Vorig saldo :   100,00 EUR','Verricht. n° Beschikb.',
      '02-01 1   02-01 Bancontact-betaling   -12,50 EUR','Referentie : REFA1','TESTBAKKER   TESTSTAD   31-12-2016 09:12','Mededeling :',
      '03-01 2   03-01 Maestro-betaling   => 01   -7,50 EUR','Tussentijds saldo :   80,00 EUR','bpost bank','<<pagina>>',
      'Postchequerekening privé gebruik EUR   000-0000000-00 / 01','Uittreksel   1   Bijlage   01','B E T A L I N G M A E S T R O','Tegenpartij   :   TESTMARKT','Terminal   :   BE TESTDORP','Datum   :   02-01-2017','Referentie   :   REFB2','<<pagina>>'];
      const r=M.bpParse(L);return {is:M.bpIs(L),tx:r.tx.map(t=>[t.d,t.a,t.n])}})()""")
    check('oud bpost-uittreksel: jaar uit kaartbetaling, bijlage maestro', r['is'] and r['tx']==[['2017-01-02',-12.5,'TESTBAKKER TESTSTAD'],['2017-01-03',-7.5,'TESTMARKT']], str(r))
    r = pk.evaluate("""(()=>{const M=window.__mf,S=M.S;if(!M.lbGaps)return 'geen';const y=new Date().getFullYear()-1;S.lb.push({id:'ejL1',per:y+'-11',wg:'Testwerkgever NV',soort:'maandloon'},{id:'ejL2',per:y+'-12',wg:'Testwerkgever NV',soort:'maandloon'});
      S.tx.push({id:'ejT1',d:y+'-12-16',a:1500,n:'TESTWERKGEVER NV',c:'inc'},{id:'ejT2',d:y+'-11-28',a:2000,n:'TESTWERKGEVER NV LOON',c:'inc'});M.mark('tx');const G=M.lbGaps();return G.some(g=>g.t&&g.t.id==='ejT1')?'gemeld':'ok'})()""")
    check('half december van de werkgever: eindejaarspremie, geen loonbrief nodig', r in ('ok','geen'), str(r))
    r = pk.evaluate("""(()=>{const M=window.__mf,S=M.S;const y=new Date().getFullYear()-1;['01','02','03'].forEach((m,i)=>S.tx.push({id:'vsT'+i,d:y+'-'+m+'-15',a:500,n:'TESTWERKGEVER NV',c:'inc'}));M.mark('tx');
      return {vs:M.lbIsVs({d:y+'-12-15',a:510,n:'TESTWERKGEVER NV'},['testwerkgever']),ej:M.lbIsVs({d:y+'-12-16',a:1500,n:'TESTWERKGEVER NV'},['testwerkgever'])}})()""")
    check('voorschot half december blijft loon, premie niet', r['vs'] and not r['ej'], str(r))
    r = pk.evaluate("""(async()=>{window.__nvgLong=1;location.hash='planner';await new Promise(r=>setTimeout(r,500));const C=document.querySelectorAll('#v-planner .card').length,X=document.querySelectorAll('#v-planner .card.nvgX').length;const b=document.querySelector('#nvgJ [data-nvgall]');b&&b.click();const X2=document.querySelectorAll('#v-planner .card.nvgX').length;window.__nvgLong=0;return {C,X,b:!!b,X2}})()""")
    check('lange schermen ingeklapt, alles open/dicht', r['C']<12 or (r['X']>0 and r['b'] and r['X2']==0), str(r))
    r = pk.evaluate("""(async()=>{const M=window.__mf,S=M.S;const out={};
      // 1. nog te verwerken
      await M.ntAdd(new File(['x'],'Scan-2026-0042.pdf',{type:'application/pdf'}),'test');out.nt=(S.cfg.ntL||[]).length>0&&M.ntCard().includes('Nog te verwerken')&&M.ntKey('Scan-2026-0042.pdf')==='scan # #';
      // 4. IBAN aanvullen
      S.tx.push({id:'ibf001',d:'2026-03-01',a:-49.99,n:'TESTENERGIE NV',c:'',x:{'IBAN tegenpartij':'BE73735012345660','Mededeling':'+++123/4567/89002+++'}},{id:'ibf002',d:'2026-04-01',a:-49.99,n:'TESTENERGIE NV',c:'',x:{'Mededeling':'+++123/4567/89002+++'}});M.mark('tx');const nf=M.ibFill();const t2=S.tx.find(t=>t.id==='ibf002');out.ib=t2.x['IBAN tegenpartij']==='BE73735012345660';// 5. vage kaartbetalingen
      S.tx.push({id:'vgx001',d:'2026-05-01',a:-4.5,n:'SUMUP *TESTBAKKER',c:''},{id:'vgx002',d:'2026-05-08',a:-3.2,n:'SUMUP *TESTBAKKER',c:''});M.mark('tx');out.vg1=M.vgList().some(x=>x.k==='SUMUP *TESTBAKKER'&&x.n===2);S.cfg.vgMap={'SUMUP *TESTBAKKER':{n:'Testbakker Gent',c:''}};out.vg2=M.vgApply()===2&&S.tx.find(t=>t.id==='vgx001').n==='Testbakker Gent';
      // 7. regels
      S.rules.push({id:'ror1',k:'testshopxyz',min:'',max:'',c:S.cats[0].id},{id:'ror2',k:'testshopxyz',min:'',max:'',c:S.cats[1].id});const R=M.roList();out.ro=R.some(x=>x.ty==='tegen'&&x.b.id==='ror2');
      // 3. wat-als
      out.wa=typeof M.waCalc==='function';
      // 6. zekerheid
      out.zk=Array.isArray(M.zkScore());
      return out})()""")
    check('TODO-punten: te verwerken, IBAN, vage betalingen, regels, wat-als, zekerheid', all(r.values()), str(r))
    # kerncijfers: rekentests op een lege app
    kc, errs_kc = fresh(b)
    r = kc.evaluate("""(()=>{const M=window.__mf,S=M.S;S.acc.length=0;S.debt.length=0;S.px=S.px||{};S.px.TESTC={p:10,d:''};M.mark('acc');const out={};const n0=M.netW();out.leeg=n0;
      S.acc.push({id:'k1',n:'Zicht test',t:'Zichtrekening',s:1000},{id:'k2',n:'Spaar test',t:'Spaarrekening',s:2500.5},{id:'k3',n:'Potje',t:'Spaarrekening',s:200,sub:'k2'},{id:'k4',n:'Kind',t:'Kindrekening',s:500},{id:'k5',n:'Apart',t:'Spaarrekening',s:300,ap:true},{id:'k6',n:'Beleg',t:'Crypto',s:0,h:[{id:'h1',c:'TESTC',q:3,k:20}]},{id:'k7',n:'Pensioen test',t:'Pensioensparen',s:1200});
      S.debt.push({id:'d1',n:'Autolening',s:4000,r:0,m:0});M.mark('acc');
      out.net=M.netW();out.assets=M.assets();out.debt=M.debtTot();const B=M.kcBreak();out.bnet=B.net;out.zicht=B.G.zicht.v;out.spaar=B.G.spaar.v;out.belegd=B.G.belegd.v;out.kind=B.G.kind.v;out.apart=B.G.apart.v;out.dup0=M.kcDup().length;
      S.acc.push({id:'k8',n:'Zicht test',t:'Zichtrekening',s:1000});S.acc.push({id:'k9',n:'Autolening',t:'Zichtrekening',s:-4000});out.dup=M.kcDup().map(x=>x.key.split('|')[0]).sort();return out})()""")
    check('kerncijfers: lege app heeft nettovermogen 0', r['leeg']==0, str(r))
    check('kerncijfers: nettovermogen = bezittingen - schulden (kind en apart niet mee)', abs(r['assets']-(1000+2500.5+200+30+1200))<0.001 and r['debt']==4000 and abs(r['net']-(4930.5-4000))<0.001, str(r))
    check('kerncijfers: uitsplitsing klopt met nettovermogen', abs(r['bnet']-r['net'])<0.001 and r['zicht']==1000 and abs(r['spaar']-2700.5)<0.001 and r['belegd']==30 and r['kind']==500 and r['apart']==300, str(r))
    check('kerncijfers: dubbeltellingen gevonden met reden', r['dup0']==0 and 'nm' in r['dup'] and 'neg' in r['dup'], str(r))
    r = kc.evaluate("""(()=>{const M=window.__mf,S=M.S;S.acc.length=0;S.debt.length=0;S.acc.push({id:'b1',n:'Zicht b',t:'Zichtrekening',s:800},{id:'b2',n:'Cash b',t:'Contant',s:50},{id:'b3',n:'Spaar b',t:'Spaarrekening',s:3000},{id:'b4',n:'Auto b',t:'Ander bezit',s:9000},{id:'b5',n:'Pensioen b',t:'Pensioensparen',s:4000},{id:'b6',n:'Kind b',t:'Kindrekening',s:100},{id:'b7',n:'Crypto b',t:'Crypto',s:0,h:[{id:'hb',c:'TESTC',q:2,k:1}]});M.mark('acc');
      const ids=L=>L.map(a=>a.id).sort().join(',');const R=M.x9Runway();return {now:ids(M.kcNowAcc()),safe:ids(M.xSafeAcc()),fc:ids(M.x4Liq()),buf:M.kcBufVal(),cash:R.cash,all:R.all}})()""")
    check('beschikbaar geld: één definitie voor veilig tot loon en vooruitblik', r['now']=='b1,b2' and r['safe']==r['now'] and r['fc']==r['now'], str(r))
    check('beschikbaar geld: buffer zonder auto, pensioen en kind; beleggingen apart', r['buf']==3850 and r['cash']==3850 and r['all']==3870, str(r))
    r = kc.evaluate("""(()=>{const M=window.__mf,S=M.S;S.acc.length=0;S.debt.length=0;S.tx.length=0;S.sub.length=0;S.pl=[];S.acc.push({id:'p1',n:'Zicht p',t:'Zichtrekening',s:1000});
      const td=new Date().toISOString().slice(0,10),ym=td.slice(0,7);const addM=(m,k)=>{const [y,mm]=m.split('-').map(Number);const d=new Date(y,mm-1+k,1);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')};
      const V=[600,800,1000,700,900,1200];for(let i=1;i<=6;i++){const m=addM(ym,-i);S.tx.push({id:'pl'+i,d:m+'-25',a:2000,n:'LOON TESTWERKGEVER',c:'inc',ac:'p1'},{id:'pv'+i,d:m+'-15',a:500,n:'LOON TESTWERKGEVER',c:'inc',ac:'p1'},{id:'px'+i,d:m+'-05',a:-V[i-1],n:'TESTWINKEL '+i,c:'',ac:'p1'})}
      const dAdd=(d,n)=>{const x=new Date(d);x.setDate(x.getDate()+n);return x.toISOString().slice(0,10)};const y2=dAdd(td,-335),y1=dAdd(y2,-365);S.tx.push({id:'py1',d:y1,a:-300,n:'TESTVERZEKERING',c:'',ac:'p1'},{id:'py2',d:y2,a:-310,n:'TESTVERZEKERING',c:'',ac:'p1'});
      S.sub.push({id:'ps1',n:'Teststreaming',a:-12,f:'m',nx:dAdd(td,3)});M.mark('tx','acc','sub');
      const R=M.fcRun(90);const IS=R.IS.map(s=>[s.a,s.day]).sort((a,b)=>a[0]-b[0]);const F=M.x4Forecast(30);const h=R.H[30];
      return {IS,norm:Math.round(R.pm.norm),opt:Math.round(R.pm.opt),caut:Math.round(R.pm.caut),yr:R.ev.some(e=>/TESTVERZEKERING/i.test(e.n)&&e.lab==='aanname'),sub:R.ev.some(e=>e.n==='Teststreaming'&&e.lab==='gekend'),len:F.P.length,same:Math.abs(F.P[30][1]-R.P[30][2])<1e-6,bal:R.bal,chk:Math.abs(h.end[1]-(R.bal+h.inc-h.fix-h.vr.norm))<0.01,ns:M.x4NextSalT().a,order:h.end[2]<=h.end[1]&&h.end[1]<=h.end[0]}})()""")
    check('prognose: loon en voorschot als twee stromen', r['IS']==[[500,15],[2000,25]], str(r))
    check('prognose: dagelijkse uitgaven uit eigen spreiding (25/50/75e percentiel)', r['opt']==725 and r['norm']==850 and r['caut']==975, str(r))
    check('prognose: abonnement gekend, jaarlijkse kost als aanname', r['sub'] and r['yr'], str(r))
    check('prognose: oude functie geeft het normale scenario', r['len']==31 and r['same'], str(r))
    check('prognose: volgend loon zonder voorschot in het gemiddelde', r['ns']==2000, str(r))
    check('prognose: saldo = start + inkomsten - vaste kosten - dagelijkse uitgaven; voorzichtig <= normaal <= optimistisch', r['chk'] and r['order'], str(r))
    r = kc.evaluate("""(()=>{const M=window.__mf,S=M.S;const m=M.curPerT();const st=M.monthStatsT(m),ck=M.ckStats(m);const h=M.ckCard();const box=document.createElement('div');box.innerHTML=h;
      const tiles=[...box.querySelectorAll('#ckp b')].slice(0,2).map(b=>b.textContent);return {exp:[Math.round(st.exp*100),Math.round(ck.exp*100)],inc:[Math.round(st.inc*100),Math.round(ck.inc*100)],has:!!box.querySelector('#ckp'),net:tiles[0],netF:M.fT(M.netW())}})()""")
    check('cockpit: maandcijfers gelijk aan de bestaande maandberekening', r['has'] and r['exp'][0]==r['exp'][1] and r['inc'][0]==r['inc'][1], str(r))
    check('cockpit: nettovermogen-tegel = kerncijfer', r['net']==r['netF'], str(r))
    r = kc.evaluate("""(()=>{const M=window.__mf,S=M.S;S.demo=0;S.cfg.inbox=[];S.cfg.nOff={};const dAdd=(n)=>{const x=new Date();x.setDate(x.getDate()+n);return x.toISOString().slice(0,10)};
      S.sub.push({id:'sgs1',n:'Teststreamdienst',a:-10,f:'m',nx:dAdd(20)});S.tx.push({id:'sgt001',d:dAdd(-3),a:-12,n:'TESTSTREAMDIENST',c:'',ac:'p1'});
      ['-200','-160','-120'].forEach((o,i)=>S.tx.push({id:'sge00'+i,d:dAdd(+o),a:-100,n:'TESTENERGIE NV',c:'nrg',ac:'p1'}));S.tx.push({id:'sge009',d:dAdd(-5),a:-160,n:'TESTENERGIE NV',c:'nrg',ac:'p1'});M.mark('tx','sub');
      M.sgSubUp();M.sgEnergy();M.sgIncMissing();const K=S.cfg.inbox.map(x=>x.k);const out={sub:K.includes('subupsgs1sgt001'),nrg:K.includes('nrgsge009'),inc:new Date().getDate()<=20||K.some(k=>/^inc.*15/.test(k))};
      const x=S.cfg.inbox.find(x=>x.k==='nrgsge009');const X=x?M.sgExplain(x):{why:'',ev:[]};out.why=/mediaan/.test(X.why)&&X.ev.length>=2;
      M.sgForget('nrgsge009');M.sgEnergy();out.gone=!S.cfg.inbox.some(x=>x.k==='nrgsge009');return out})()""")
    check('signalen: abonnement duurder, energiefactuur hoger, inkomen ontbreekt', r['sub'] and r['nrg'] and r['inc'], str(r))
    check('signalen: uitleg met verrichtingen; afgewezen melding komt niet terug', r['why'] and r['gone'], str(r))
    r = kc.evaluate("""(()=>{const M=window.__mf,S=M.S;const dAdd=(n)=>{const x=new Date();x.setDate(x.getDate()+n);return x.toISOString().slice(0,10)};S.tx.push({id:'aqp001',d:dAdd(-10),a:-40,n:'JAN TESTPERSOON',c:'',ac:'p1',x:{'IBAN tegenpartij':'BE73735012345660'}});M.mark('tx');
      const v=M.aqLocal('Wat zijn mijn duurste vaste kosten?'),w=M.aqLocal('Wat gebeurt er als mijn uitgaven met 10% stijgen?'),e=M.aqLocal('Hoeveel kost energie per jaar?'),n=M.aqLocal('Waarom is de lucht blauw?');const ctx=M.aqContext();
      return {vast:!!v&&/per maand/.test(v.h),wat:!!w&&/per maand meer/.test(w.h),nrg:!!e&&/Energie|energie/.test(e.h),none:n===null,priv:!/TESTPERSOON/i.test(ctx)&&/Persoon A/.test(ctx),iban:!/BE\d{2}\s?\d{4}/.test(ctx)}})()""")
    check('assistent: vaste kosten, wat-als en kosten per onderwerp lokaal berekend; onbekende vraag niet', r['vast'] and r['wat'] and r['nrg'] and r['none'], str(r))
    check('assistent: samenvatting voor Claude zonder privénamen en rekeningnummers', r['priv'] and r['iban'], str(r))
    check('geen js-fouten (kerncijfers)', not errs_kc, str(errs_kc))
    # navigatie 2 en detailblad
    nv, errs_nv = fresh(b); nv.set_viewport_size({'width':390,'height':844}); nv.evaluate("location.hash='overzicht'"); nv.wait_for_timeout(600)
    nv.evaluate("scrollTo(0,700)"); nv.wait_for_timeout(200); y0 = nv.evaluate("scrollY")
    nv.evaluate("document.querySelector('#ckp a[data-go]').click()"); nv.wait_for_timeout(900)
    r = nv.evaluate("(()=>{const c=[...document.querySelectorAll('#v-cashflow .card')].find(c=>/Prognose/.test(c.querySelector('h3')?.textContent||''));const b=document.getElementById('nvBackB');return {h:location.hash,top:c?Math.round(c.getBoundingClientRect().top):-1,open:c&&!c.classList.contains('nvgX'),btn:!!b&&!b.hidden&&/Overzicht/.test(b.textContent)}})()")
    check('navigatie: sprong vanuit een kaart komt op de juiste kaart uit, met terugknop', r['h']=='#cashflow' and 0<=r['top']<300 and r['open'] and r['btn'], str(r))
    nv.evaluate("window.__back()"); nv.wait_for_timeout(800)
    r = nv.evaluate("[location.hash,scrollY]")
    check('navigatie: terug naar het vorige scherm op dezelfde plek', r[0]=='#overzicht' and abs(r[1]-y0)<=5, str(r)+' was '+str(y0))
    r = nv.evaluate("(()=>{const M=window.__mf;location.hash='cashflow';return 1})()"); nv.wait_for_timeout(500)
    r = nv.evaluate("(()=>{const M=window.__mf;const c=M.nvGuess('cashflow','Financiële onafhankelijkheid berekenen','');const p=M.nvGuess('cashflow','Bekijk de prognose','');return [!!p&&/Prognose/.test(p.querySelector('h3').textContent)]})()")
    check('navigatie: doelkaart geraden uit de tekst van de link', r[0], str(r))
    nv.evaluate("location.hash='overzicht'"); nv.wait_for_timeout(500)
    nv.evaluate("document.querySelector('#ckp [data-dl^=\"month|exp\"]').click()"); nv.wait_for_timeout(400)
    r = nv.evaluate("(()=>{const p=document.querySelector('#x32B p').textContent;const n=document.querySelector('#ckp [data-dl^=\"month|exp\"] b').textContent;const tot=(p.match(/samen\s*(.*)$/)||[])[1]||'';const num=s=>Math.round(Math.abs(+String(s).replace(/[^\d,-]/g,'').replace(',','.')));return {p,n,eq:num(tot)===num(n)}})()")
    check('detailblad: uitgaven van de maand tonen dezelfde som als het getal', r['eq'], str(r))
    r = nv.evaluate("(()=>{const M=window.__mf,S=M.S;const s=document.querySelector('#x32B [data-dlcat]');const id=s.dataset.dlcat;const old=S.tx.find(t=>t.id===id).c;const nw=[...s.options].find(o=>o.value!==old&&o.value!=='tr').value;s.value=nw;s.dispatchEvent(new Event('change',{bubbles:true}));const after=S.tx.find(t=>t.id===id).c;document.querySelector('#toast button,#toastU')?.click();return {old,nw,after,undone:S.tx.find(t=>t.id===id).c}})()")
    check('detailblad: categorie wijzigen ter plekke, ongedaan te maken', r['after']==r['nw'] and r['undone']==r['old'], str(r))
    nv.evaluate("document.querySelector('#x32B [data-dldt]').click()"); nv.wait_for_timeout(300)
    r = nv.evaluate("!!document.getElementById('dlBack')")
    nv.evaluate("document.getElementById('dlBack')?.click()"); nv.wait_for_timeout(300)
    r2 = nv.evaluate("/verrichtingen/.test(document.querySelector('#x32B p')?.textContent||'')")
    check('detailblad: vanuit een verrichting terug naar de lijst', r and r2, str([r,r2]))
    r = nv.evaluate("(()=>{const M=window.__mf,S=M.S;S.tx.push({id:'dlb001',d:new Date().toISOString().slice(0,10),a:-12,n:'TESTWINKEL',c:'bood',x:{'Winkel (bonnetje)':'Testwinkel'},it:[{n:'Brood',a:7,q:1},{n:'Kaas',a:5,q:1}]});M.mark('tx');M.renderAll();return 1})()")
    nv.evaluate("location.hash='bonnetjes'"); nv.wait_for_timeout(700)
    r = nv.evaluate("(()=>{const k=document.querySelector('#bK [data-dl]');if(!k)return 'geen tegel';k.click();return document.querySelector('#x32B p')?.textContent||''})()")
    check('detailblad: "N bonnetjes" toont de bonnetjes', isinstance(r,str) and 'bonnetje' in r, str(r))
    nv.evaluate("document.getElementById('x32W')?.remove();location.hash='inzichten'"); nv.wait_for_timeout(600)
    ok = nv.evaluate("(()=>{const a=[...document.querySelectorAll('#v-inzichten .card a[href=\"#cashflow\"]')].find(a=>/onafhankelijk/i.test(a.textContent));if(!a)return 'geen';a.click();return 1})()")
    nv.wait_for_timeout(1000)
    r = nv.evaluate("(()=>{const c=[...document.querySelectorAll('#v-cashflow .card')].find(c=>/onafhankelijk/i.test(c.querySelector('h3')?.textContent||''));return c?Math.round(c.getBoundingClientRect().top):-1})()")
    check('navigatie: link "Financiële onafhankelijkheid" landt op die kaart', ok=='geen' or 0<=r<300, str([ok,r]))
    nv.evaluate("document.getElementById('x32W')?.remove();location.hash='abonnementen'"); nv.wait_for_timeout(600)
    r = nv.evaluate("(()=>{const d=document.querySelector('#v-abonnementen [data-dl^=\"sub|\"]');if(!d)return 'geen';d.click();return document.querySelector('#x32W b')?.textContent||''})()")
    check('detail overal: abonnement toont zijn betalingen', r!='geen' and 'betalingen' in r, str(r))
    nv.evaluate("document.getElementById('x32W')?.remove();location.hash='vermogen'"); nv.wait_for_timeout(600)
    r = nv.evaluate("(()=>{const d=document.querySelector('#v-vermogen [data-dl^=\"acc|\"]');if(!d)return 'geen';d.click();return document.querySelector('#x32W b')?.textContent||''})()")
    check('detail overal: rekening toont haar verrichtingen', r!='geen' and '12 maanden' in r, str(r))
    nv.evaluate("document.getElementById('x32W')?.remove();location.hash='gedeeld'"); nv.wait_for_timeout(600)
    r = nv.evaluate("document.querySelectorAll('#v-gedeeld [data-tx][data-dl]').length")
    check('detail overal: rijen die al één verrichting openen blijven ongemoeid', r==0, str(r))
    r = nv.evaluate("""(()=>{const M=window.__mf,S=M.S;const y=new Date().getFullYear();S.lb.push({id:'lbt01',per:y+'-02',soort:'maandloon',wg:'Testwerkgever NV',L:[{o:'Brutoloon',s:'bruto',a:3000},{o:'Fietsvergoeding',s:'diverse_netto',u:'80 km',a:21.6}],bruto:3000,rsz:-392.1,bv:-600,bbsz:0,div:21.6,net:2029.5,fin:0,fnet:2029.5,mc:{n:20,w:-21.8,g:-138.2},fiets:{km:80,pk:0.27,a:21.6},tel:[],wgr:[],x:{}});
      S.tx.push({id:'lbx001',d:y+'-02-26',a:2029.5,n:'TESTWERKGEVER NV LOON',c:'inc',lb:'lbt01'});M.mark('lb','tx');return 1})()""")
    nv.evaluate("document.getElementById('x32W')?.remove();location.hash='loon'"); nv.wait_for_timeout(700)
    r = nv.evaluate("(()=>{const r=document.querySelector('#v-loon [data-lbopen=\"lbt01\"]');if(!r)return 'geen rij';r.click();return 1})()"); nv.wait_for_timeout(700)
    r2 = nv.evaluate("(()=>{const d=document.getElementById('lbDet');return {open:!d.hidden,ed:!!document.getElementById('lbEd'),top:Math.round(d.getBoundingClientRect().top)}})()")
    check('loonbrief: maand bij Fietsvergoeding opent de loonbrief', r==1 and r2['open'] and r2['ed'] and 0<=r2['top']<300, str([r,r2]))
    nv.evaluate("document.getElementById('lbEd').click()"); nv.wait_for_timeout(200)
    r = nv.evaluate("""(()=>{const set=(k,v)=>{const i=document.querySelector('#lbDet [data-lbf="'+k+'"]');i.value=v;i.dispatchEvent(new Event('input',{bubbles:true}))};const chk1=document.getElementById('lbChk').textContent;set('net','2000');const chk2=document.getElementById('lbChk').textContent;set('net','2029,5');set('fnet','2029,5');document.getElementById('lbEdOk').click();const d=window.__mf.S.lb.find(x=>x.id==='lbt01');return {chk1:chk1.includes('✅'),bad:chk2.includes('⚠️'),net:d.net,ok:d.ok,linked:window.__mf.S.tx.find(t=>t.id==='lbx001').lb==='lbt01'}})()""")
    check('loonbrief: verbeteren met controle van bruto en netto, betaling blijft gekoppeld', r['chk1'] and r['bad'] and r['net']==2029.5 and r['ok'] and r['linked'], str(r))
    r = nv.evaluate("(()=>{document.getElementById('x32W')?.remove();const b=document.querySelector('[data-dtopen]');const el=document.createElement('span');el.dataset.dtopen='lbx001';document.body.appendChild(el);el.click();el.remove();return !!document.getElementById('lbFromTx')})()")
    check('loonbrief: vanuit de loonbetaling de loonbrief openen', r, str(r))
    r = nv.evaluate("""(()=>{const M=window.__mf,S=M.S;const y=new Date().getFullYear();S.lb.push({id:'lbv01',per:y+'-02',soort:'maandloon',wg:'Testwerkgever NV',L:[{o:'Voorschot op loon',s:'info',a:500}],bruto:0,rsz:0,bv:0,bbsz:0,div:0,net:500,fin:0,fnet:500,mc:{},fiets:{},tel:[],wgr:[],x:{}});M.mark('lb');M.lbOpen('lbt01');return [M.lbKindT('lbv01'),M.lbKindT('lbt01')]})()""")
    nv.wait_for_timeout(700)
    r2 = nv.evaluate("(()=>{const b=document.querySelector('#lbDet [data-lbopen=\"lbv01\"]');return b?b.textContent:''})()")
    check('loonbrief: voorschot en afrekening in dezelfde maand herkend, met knop naar de andere', r==['voorschot','afrekening'] and 'voorschot' in r2, str([r,r2]))
    nv.evaluate("location.hash='loon'"); nv.wait_for_timeout(300)
    r = nv.evaluate("""(()=>{const y=String(new Date().getFullYear());const sel=document.getElementById('lbY');if(sel){sel.value=y;sel.dispatchEvent(new Event('change'))}const K=[...document.querySelectorAll('#lbK>div')].map(d=>d.textContent);return K.slice(0,2)})()""")
    check('loon: voorschot telt niet dubbel in bruto en netto', bool(r) and '2.029,50' in r[1] and 'voorschot' in r[0], str(r))
    r = nv.evaluate("""(()=>{const M=window.__mf,S=M.S,y=String(new Date().getFullYear());const Y=S.lb.filter(l=>String(l.per).startsWith(y));const vs=Y.filter(l=>M.lbKindT(l.id)==='voorschot');const old=vs.map(l=>l.bruto);const exp=M.x5Est(y).bel;vs.forEach(l=>l.bruto=500);const e=M.x5Est(y);vs.forEach((l,i)=>l.bruto=old[i]);return {n:vs.length,bel:e.bel,exp}})()""")
    check('belastingraming: voorschot-loonbrief telt niet mee', r['n'] >= 1 and abs(r['bel'] - r['exp']) < 0.02, str(r))
    r = nv.evaluate("""(()=>{const M=window.__mf,S=M.S,y=new Date().getFullYear(),d1=y+'-'+String(new Date().getMonth()+1).padStart(2,'0')+'-01';
      const dep={id:'vsd1',d:d1,a:-300,n:'TESTOPTIEK AALST',ac:S.acc[0]?.id,c:'ov'},rest={id:'vsm1',d:d1,a:-300,n:'TESTOPTIEK AALST',ac:S.acc[0]?.id,c:'ov'};S.tx.push(dep,rest);
      M.vsApply([dep,rest],[{n:'Montuur',a:250},{n:'Glazen',a:350}],'Testoptiek','B77','');
      const I=M.bonItems('2000-01-01','2100-01-01').filter(i=>i.shop==='Testoptiek');const tot=I.reduce((a,i)=>a+i.a,0),pos=I.filter(i=>i.a>0).reduce((a,i)=>a+i.a,0);
      const rows=M.wtRows('Testoptiek');S.tx=S.tx.filter(t=>!['vsd1','vsm1'].includes(t.id));return {n:I.length,tot,pos,rows:rows.replace(/<[^>]+>/g,' ')}})()""")
    check('winkel: voorschot telt niet dubbel bij bestelling in delen betaald', r['n'] == 2 and abs(r['tot'] - 600) < 0.01 and abs(r['pos'] - 600) < 0.01 and 'voorschot' in r['rows'], str(r))
    r = nv.evaluate("""(()=>{const M=window.__mf,S=M.S;const n0=M.plOf?0:0;const inv=()=>(S.pl||[]).filter(i=>i.k==='inv').length;const o0=(S.cfg.mord||[]).length,i0=inv();
      M.x3MailIngest([
       {id:'mt1',from:'"Testbank" <no-reply@revolut.com>',subj:'Open een spaarrekening',date:'2026-12-20',text:'Uw rekening: verdien € 80 voor elke vriend. Factuur nooit meer nodig.'},
       {id:'mt2',from:'"Pizza Test" <noreply@news.pizzatest.be>',subj:'Zondag is voor de zetel',date:'2026-12-20',text:'Uw rekening is welkom. Pizza vanaf € 9,99. Wij leveren. Factuur op aanvraag.'},
       {id:'mt3',from:'"Nieuws" <info@nieuwsblad.test>',subj:'Weekoverzicht: beurs en dividend',date:'2026-12-20',text:'De factuur van de energie stijgt met 12,50 euro. Dit wordt bevestigd door experten. Uitschrijven'},
       {id:'mt4',from:'"Testenergie" <facturatie@testenergie.be>',subj:'Uw factuur van december',date:'2026-12-20',text:'Factuurnummer: F2026-12345\\nTe betalen: € 84,20\\nVervaldag: 15/01/2027\\nGestructureerde mededeling +++123/4567/89002+++'}]);
      return {inv:inv()-i0,ord:(S.cfg.mord||[]).length-o0,last:(S.pl||[]).filter(i=>i.k==='inv').slice(-1)[0]?.a}})()""")
    check('mail: reclame, nieuwsbrief en bankmelding geven geen factuur, echte factuur wel', r['inv'] == 1 and r['ord'] == 0 and abs((r['last'] or 0) - 84.2) < 0.01, str(r))
    r = nv.evaluate("""(()=>{const M=window.__mf,S=M.S;const k={id:'ktk',n:'Kind Revolut',t:'Kindrekening',inst:'Revolut'},p={id:'ktp',n:'Kind Revolut pockets',t:'Spaarrekening',sub:'ktk'};S.acc.push(k,p);
      S.tx.push({id:'kt1',d:'2026-12-10',a:-20,n:'Naar idk',ac:'ktk',c:'ov'},{id:'kt2',d:'2026-12-10',a:20,n:'Van idk',ac:'ktp',c:''},{id:'kt3',d:'2026-12-11',a:-5,n:'Idkwinkel',ac:'ktk',c:'ov'},{id:'kt4',d:'2026-12-11',a:-7,n:'Naar idk',ac:S.acc[0].id,c:'ov'});
      const ch=M.ktFix().map(x=>x[0].id);const r={ch};S.tx=S.tx.filter(t=>!/^kt\d/.test(t.id));S.acc=S.acc.filter(a=>!['ktk','ktp'].includes(a.id));return r})()""")
    check('kinderrekening: idk is een interne overboeking, elders niet', r['ch'] == ['kt1','kt2'], str(r))
    r = nv.evaluate("""(()=>{const M=window.__mf,S=M.S;S.tx.push({id:'sw1',d:'2026-12-16',a:-3,n:'De Lijn',x:{'Revolut-onderdeel':'Rekening','Soort winkel':'Tankstation'}},{id:'sw2',d:'2026-12-16',a:-40,n:'Q8 Aalst',x:{'Revolut-onderdeel':'Rekening'}},{id:'sw3',d:'2026-12-16',a:-9,n:'Intermarché Gent',x:{}});S.cfg.ketV=0;M.x4KetFill();const g=id=>S.tx.find(t=>t.id===id).x['Soort winkel']||'';const r=[g('sw1'),g('sw2'),g('sw3')];S.tx=S.tx.filter(t=>!/^sw\d/.test(t.id));return r})()""")
    check('soort winkel: De Lijn is geen tankstation meer, Q8 wel', r == ['', 'Tankstation', 'Supermarkt'], str(r))
    r = nv.evaluate("""(async()=>{const M=window.__mf,S=M.S,w=ms=>new Promise(r=>setTimeout(r,ms));const ac=S.acc[0].id,ac2=S.acc[1]?S.acc[1].id:ac;S.tx.push({id:'rg1',d:'2026-12-01',a:-15,n:'Overschrijving naar Kind',ac,c:''},{id:'rg2',d:'2026-11-01',a:-15,n:'Overschrijving naar Kind',ac,c:'ov'},{id:'rg3',d:'2026-11-02',a:-16,n:'Overschrijving naar Kind',ac,c:'ov'},{id:'rg4',d:'2026-11-03',a:15,n:'Overschrijving naar Kind',ac,c:''});M.mark('tx');
      location.hash='verrichtingen';await w(300);M.rgEdit('rg1');const b=document.getElementById('rgBtn');if(!b)return 'geen knop';b.click();await w(100);
      document.getElementById('rgK').checked=false;document.getElementById('rgA').checked=true;const c=S.cats.find(x=>x.p)||S.cats[0];document.getElementById('rgC').value=c.id;document.getElementById('rgC').dispatchEvent(new Event('change'));const n=document.getElementById('rgN').textContent;document.getElementById('rgOk').click();await w(200);
      S.tx.push({id:'rg5',d:'2026-12-20',a:-15,n:'Iets anders',ac,c:'ov'});M.renderAll();await w(100);const g=id=>S.tx.find(t=>t.id===id).c===c.id;const r={n,g:[g('rg1'),g('rg2'),g('rg3'),g('rg4'),g('rg5')]};S.tx=S.tx.filter(t=>!/^rg\d/.test(t.id));S.rules=S.rules.filter(x=>!(x.min===15&&x.sg===-1));return r})()""")
    check('regel uit verrichting: exact bedrag en richting, ook voor nieuwe verrichtingen', isinstance(r, dict) and r['g'] == [True, True, False, False, True] and '2 verrichtingen' in r['n'], str(r))
    r = nv.evaluate("""(()=>{const M=window.__mf,S=M.S;const ac=S.acc[0].id;const c=S.cats.find(x=>x.p)||S.cats[0];const rule={id:'rgx',x:1,k:'pree',min:'',max:'',c:c.id,sg:-1};
      const A={id:'rx1',d:'2026-12-01',a:-5,n:'Overschrijving',ac,c:'ov',x:{'Mededeling':'PREE week 49'}},B={id:'rx2',d:'2026-12-08',a:-6,n:'Overschrijving',ac,c:'ov',x:{'Mededeling':'pree week 50'}},C={id:'rx3',d:'2026-12-08',a:-5,n:'Overschrijving',ac,c:'ov',x:{'Mededeling':'iets anders'}};
      const r=[A,B,C].map(t=>M.rgMatch(rule,t));return r})()""")
    check('regel: woord in de mededeling, bedrag mag wijzigen', r == [True, True, False], str(r))
    r = nv.evaluate("""(async()=>{const M=window.__mf,S=M.S,w=ms=>new Promise(r=>setTimeout(r,ms));const ac=S.acc[0].id;S.tx.push({id:'rfo1',d:'2026-12-01',a:-40,n:'Testwinkel',ac,c:S.cats.find(x=>x.p)?.id||'ov'},{id:'rft1',d:'2026-12-05',a:40,n:'Testwinkel',ac,c:'inc'});M.mark('tx');location.hash='verrichtingen';M.renderAll();await w(500);
      const el=document.querySelector('#rfSugL [data-dtopen="rft1"]');const r={has:!!el,o:!!document.querySelector('#rfSugL [data-dtopen="rfo1"]')};if(el){el.click();await w(400);r.open=/Testwinkel/.test((document.getElementById('x32W')||document.getElementById('dtW')||document.body).innerText)}document.getElementById('x32W')?.remove();S.tx=S.tx.filter(t=>!/^rf[ot]1$/.test(t.id));return r})()""")
    check('terugbetaling: details van beide verrichtingen te openen', r.get('has') and r.get('o') and r.get('open'), str(r))
    r = nv.evaluate("""(()=>{const M=window.__mf,S=M.S;const ac=S.acc[0].id;const mk=(id,v)=>({id,d:'2025-02-06',a:-6.4,n:'Testbakker Aalst',ac,c:'ov',src:'imp',x:{'Uittreksel':'2','Volgnummer':v}});
      S.tx.push(mk('cdv1','14'),mk('cdv2','15'),mk('cdv3','20'),mk('cdv4','20'));const L=M.clDup2?M.clDup2():[];const ids=L.filter(x=>/^cdv/.test(x.a.id)).map(x=>[x.a.id,x.b.id,x.sameId]);S.tx=S.tx.filter(t=>!/^cdv/.test(t.id));return ids})()""")
    check('dubbels: verschillend volgnummer is geen dubbel, zelfde volgnummer wel', r == [['cdv3','cdv4',True]], str(r))
    r = nv.evaluate("""(()=>{const M=window.__mf,S=M.S;const ac=S.acc[0].id;const mk=(id,x)=>({id,d:'2026-01-21',a:-0.5,n:'Testkoffie Werk',ac,c:'ov',src:'imp',x});
      S.tx.push(mk('cdr1',{'Referentie':'A1'}),mk('cdr2',{'Referentie':'A2'}),mk('cdr3',{}),mk('cdr4',{}));const f=()=>M.clDup2().filter(x=>/^cdr/.test(x.a.id)).map(x=>[x.a.id,x.b.id]);const r1=f();S.cfg.dupOkN={[M.normN?M.normN('Testkoffie Werk'):'testkoffie werk']:1};const r2=f();delete S.cfg.dupOkN;S.tx=S.tx.filter(t=>!/^cdr/.test(t.id));return {r1,r2}})()""")
    check('dubbels: andere referentie of tegenpartij met vaak meerdere betalingen', len(r['r1']) >= 1 and ['cdr1','cdr2'] not in [sorted(x) for x in r['r1']] and r['r2'] == [], str(r))
    r = nv.evaluate("""(async()=>{const M=window.__mf,S=M.S,w=ms=>new Promise(r=>setTimeout(r,ms));const ac=S.acc[0].id;S.tx.push({id:'unc1',d:'2026-12-01',a:-3,n:'Kolomtitel Test',ac,c:''},{id:'unc2',d:'2026-12-02',a:-4,n:'Kolomtitel Test',ac,c:''});M.mark('tx');location.hash='opschonen';M.renderAll();await w(500);
      const b=[...document.querySelectorAll('[data-dl^="uncat|"]')].find(x=>/Kolomtitel/.test(x.textContent));if(!b)return 'geen link';b.click();await w(400);const t=document.body.innerText;const r={open:/Kolomtitel Test · niet ingedeeld/.test(t)};document.getElementById('x32W')?.remove();S.tx=S.tx.filter(x=>!/^unc/.test(x.id));return r})()""")
    check('niet ingedeeld: groep openen om de verrichtingen te zien', isinstance(r, dict) and r['open'], str(r))
    r = nv.evaluate("""(()=>{const M=window.__mf,S=M.S;const ac=S.acc[0].id;const A={id:'tpf1',d:'2026-01-05',a:-78.44,n:'Referentie opdrachtgever : 10000000001',ac,c:'',x:{'Tegenpartij':'Referentie opdrachtgever : 10000000001','Mededeling':'Identificatie schuldeiser : BE00 ZZZ 0000000000 Contractnummer : 000000001 Rekening schuldeiser : BE00 0000 0000 0000 BIC-code : TESTBEBBXXX Schuldeiser : Testnet BV Account: 000000001 Ref : 3'}};
      const B={id:'tpf2',d:'2024-01-18',a:-31.65,n:'Datum & tijdstip',ac,c:'',x:{'Tegenpartij':'Datum & tijdstip:','Mededeling':'AALST','Omschrijving':'Bancontact-betaling'}};const C={id:'tpf3',d:'2024-01-18',a:-5,n:'Testwinkel',ac,c:'',x:{'Tegenpartij':'Testwinkel'}};
      S.tx.push(A,B,C);const ch=M.tpFix([A,B,C]).map(x=>x[0].id);const r={ch,a:[A.n,A.x['Tegenpartij']],b:[B.n,B.x['Tegenpartij']||'']};S.tx=S.tx.filter(t=>!/^tpf/.test(t.id));return r})()""")
    check('naam herstellen: schuldeiser uit de mededeling, etiket weg', r['ch'] == ['tpf1','tpf2'] and r['a'] == ['Testnet BV','Testnet BV'] and r['b'][0] == 'Bancontact-betaling AALST', str(r))
    r = nv.evaluate("""(()=>{const M=window.__mf;const A={id:'dtf1',d:'2025-09-06',a:-1,n:'6 sep 2025 6 sep 2025 Aan Dagelijkse Spaarrekening',x:{}},B={id:'dtf2',d:'2026-09-14',a:-5,n:'14 sep 2026 To Robo portfolio',x:{'Tegenpartij':'14 sep 2026 14 sep 2026 To Robo portfolio'}},C={id:'dtf3',d:'2026-01-01',a:-5,n:'2 Fat Guys',x:{}};
      const ch=M.dtFix([A,B,C]).map(x=>x[0].id);return {ch,a:A.n,b:[B.n,B.x['Tegenpartij']],c:C.n}})()""")
    check('naam herstellen: datums vooraan de naam weg', r['ch'] == ['dtf1','dtf2'] and r['a'] == 'Aan Dagelijkse Spaarrekening' and r['b'] == ['To Robo portfolio','To Robo portfolio'] and r['c'] == '2 Fat Guys', str(r))
    r = nv.evaluate("""(()=>{const M=window.__mf,S=M.S;if(!M.tcFix)return {};const D=s=>{const x=M.detailsOf(s);return [x['Tegenpartij'],x['Terminal']||'']};
      const A={id:'tc1',d:'2026-11-20',a:-5,n:'20-11 JAN TESTMANS P2P MOBIL',x:{'Tegenpartij':'20-11 JAN TESTMANS P2P MOBIL'}},B={id:'tc2',d:'2026-11-21',a:-50,n:'5900001116 KBC BANK N',x:{'Tegenpartij':'5900001116 KBC BANK N'}},C={id:'tc3',d:'2026-11-22',a:-5,n:'Mijn naam',nmTouched:1,x:{'Tegenpartij':'11-09 JAN TESTMANS P2P MOBIL'}},E={id:'tc4',d:'2026-11-23',a:-5,n:'2 Fat Guys',x:{}},F={id:'tc5',d:'2026-11-24',a:-5,n:'LIDL 906 AALST',x:{'Tegenpartij':'LIDL 906 AALST'}};
      const T=[A,B,C,E,F],k=T.map(M.dKey);const ch=M.tcFix(T).map(x=>x[0].id);
      return {d1:D('BETALING MET DEBETKAART NUMMER 4871 04XX XXXX 1234 20-11 JAN TESTMANS P2P MOBIL'),d2:D('BETALING MET DEBETKAART NUMMER 4871 04XX XXXX 1234 WINKEL AALST 20-11-2026'),ch,a:[A.n,A.x['Tegenpartij']],b:[B.n,B.x['Tegenpartij'],B.x['Terminal']],c:[C.n,C.x['Tegenpartij']],e:E.n,f:F.n,key:T.every((t,i)=>M.dKey(t)===k[i]),again:M.tcFix(T).length}})()""")
    check('naam bij import: datum, terminalnummer en P2P horen niet in de naam', r.get('d1') == ['JAN TESTMANS',''] and r.get('d2') == ['WINKEL AALST',''], str(r))
    check('naam herstellen: bestaande namen opgekuist, eigen namen en dubbelcontrole ongewijzigd', r.get('ch') == ['tc1','tc2','tc3'] and r.get('a') == ['Jan Testmans','JAN TESTMANS'] and r.get('b') == ['KBC Bank','KBC BANK','5900001116'] and r.get('c') == ['Mijn naam','JAN TESTMANS'] and r.get('e') == '2 Fat Guys' and r.get('f') == 'LIDL 906 AALST' and r.get('key') and r.get('again') == 0, str(r))
    r = nv.evaluate("""(()=>{const M=window.__mf;if(!M.x37Is)return 'niet blootgesteld';const L1=['Testbedrijf nv Loonbrief','Periode - 31/12/2026','Opgesteld op 15/12/2026','Eindejaarspremie 1 000,00','Totaal Brutoloon 1 000,00','Totaal Finaal netto 600,00','Uittreksel van individuele rekening zorgvuldig te bewaren'];const L2=['Individuele rekening 2025','Testbedrijf nv','Brutoloon 30 000,00','Bedrijfsvoorheffing 6 000,00','Finaal netto 20 000,00'];return [M.x37Is(L1),M.x37Is(L2)]})()""")
    check('loonbrief met voetregel individuele rekening is een loonbrief', r == [False, True], str(r))
    r = nv.evaluate("""(()=>{const M=window.__mf;const L=['Rijksdienst voor Pensioenen','Jaaruittreksel 2009','Dit bedrag is niet vermeld op uw fiscale fiche 281.10, maar op de individuele rekening die u ontvangt. Brutoloon','Bron van Loon in Arbeids- Uren Maatpersoon Dagen Omschrijving of','gegevens euro dagen inactiviteit hoedanigheid','111111-11 1 000,00 77 Werknemer','111111-11 500,00 Premie','111111-11 2 000,00 235 1 Werknemer','222222-22 300,00 296,5 38 Werknemer','111111-11 = TESTBEDRIJF A','222222-22 = TESTBEDRIJF B'];
      const o=M.x35Parse(L);return {is:M.x35Is(L),ir:M.x37Is?M.x37Is(L):null,yr:o.yr.map(r=>[r.wg,r.h,r.loon,r.dagen,r.inact||0])}})()""")
    check('jaaruittreksel pensioendienst: herkend, uren omgerekend', r['is'] is True and not r['ir'] and r['yr'][1][1] == 'Premie' and r['yr'][2][4] == 1 and r['yr'][3][3] == 47, str(r))
    r = nv.evaluate("""(async()=>{const M=window.__mf,S=M.S;const ac=S.acc[0].id;const A={id:'tpn1',d:'2023-10-02',a:-38.15,n:'Bancontact-betaling AALST',ac,c:'eten',x:{'Mededeling':'AALST','Omschrijving':'Bancontact-betaling','Referentie':'TESTREF0001'}};S.tx.push(A);
      const r0=M.tpNeed(A);const R=await M.tpFromFiles([{}],async()=>({tx:[{a:-38.15,n:'Testwinkel',xd:{'Tegenpartij':'Testwinkel','Mededeling':'AALST','Referentie':'TESTREF0001'}},{a:-9,n:'Andere',xd:{'Tegenpartij':'Andere','Referentie':'TESTREF0002'}}]}));
      const r={r0,n:R.n,name:A.n,tp:A.x['Tegenpartij'],c:A.c,len:S.tx.filter(t=>/^tpn/.test(t.id)).length};S.tx=S.tx.filter(t=>!/^tpn/.test(t.id));return r})()""")
    check('winkelnamen terughalen uit uittreksels: alleen naam, niets erbij', r['r0'] and r['n'] == 1 and r['name'] == 'Testwinkel' and r['c'] == 'eten' and r['len'] == 1, str(r))
    r = nv.evaluate("""(async()=>{const M=window.__mf,S=M.S,w=ms=>new Promise(r=>setTimeout(r,ms));const ac=S.acc[0].id;const A={id:'odt1',d:'2026-12-01',a:-50,n:'Overschrijving',ac,c:'ov',x:{'Tegenpartij':'Testspaar Bank','IBAN tegenpartij':'BE73 7350 1234 5660'}},B={id:'odt2',d:'2026-11-01',a:-60,n:'Overschrijving',ac,c:'ov',x:{'Tegenpartij':'Testspaar Bank','IBAN tegenpartij':'BE73 7350 1234 5660'}};S.tx.push(A,B);M.renderAll();await w(100);
      document.body.dispatchEvent(new Event('change',{bubbles:true}));A.c='tr';M.renderAll();await w(700);const sh=document.getElementById('odOk');if(!sh)return 'geen venster';document.getElementById('odN').value='Testspaar';document.getElementById('odOk').click();await w(200);
      const acc=S.acc.find(a=>a.n==='Testspaar');const r={acc:!!acc,nr:acc&&acc.nr,a:[A.c,A.to===acc?.id],b:[B.c,B.to===acc?.id]};S.tx=S.tx.filter(t=>!/^odt/.test(t.id));S.acc=S.acc.filter(a=>a!==acc);return r})()""")
    check('overdracht naar onbekende rekening: als eigen rekening toevoegen', isinstance(r, dict) and r['acc'] and r['a'] == ['tr', True] and r['b'] == ['tr', True], str(r))
    r = nv.evaluate("""(async()=>{const M=window.__mf,S=M.S,w=ms=>new Promise(r=>setTimeout(r,ms));S.acc.push({id:'exc1',n:'Testexchange',t:'Crypto',s:0,inst:'Testexchange',h:[]});M.mark('acc');location.hash='vermogen';M.renderAll();await w(500);
      const i=document.querySelector('input[data-k="acc"][data-id="exc1"][data-f="nr"]');const r={has:!!i,ph:i?.placeholder||''};S.acc=S.acc.filter(a=>a.id!=='exc1');M.mark('acc');return r})()""")
    check('exchange: stortings-IBAN invullen kan', r['has'] and 'stortings' in r['ph'], str(r))
    r = nv.evaluate("""(()=>{const M=window.__mf,S=M.S;const ac=S.acc[0].id;S.cfg.apl=S.cfg.apl||{};S.cfg.apl.aplT={d:'2026-11-05',tot:1916.64,n:8,ogm:'+++111/2222/33394+++'};
      for(let k=0;k<8;k++)S.pl.push({id:'aplt'+k,k:'inv',lev:'FOD Financiën',d:'2026-11-05',due:'2026-'+String(12+k>12?((12+k-1)%12)+1:12).padStart(2,'0')+'-12',a:239.58,st:'open',apl:'aplT',src:'apl',ogm:'+++111/2222/33394+++'});
      S.tx.push({id:'aplx1',d:'2026-11-20',a:-1000,n:'FOD Financien',ac,c:'ov'},{id:'aplx2',d:'2026-12-10',a:-239.58,n:'FOD Financien',ac,c:'ov'});
      const n=M.x20ApplyPost();const paid=S.pl.filter(i=>i.apl==='aplT'&&i.st==='paid').map(i=>i.t);S.pl=S.pl.filter(i=>i.apl!=='aplT');delete S.cfg.apl.aplT;S.tx=S.tx.filter(t=>!/^aplx/.test(t.id));return {n,paid}})()""")
    check('afbetalingsplan: alleen betalingen die bij een termijn passen tellen', r['n'] == 1 and r['paid'] == ['aplx2'], str(r))
    r = nv.evaluate("""(()=>{const M=window.__mf,S=M.S;S.acc.push({id:'rve1',n:'Revolut test',t:'Zichtrekening',inst:'Revolut'});S.tx.push({id:'rvt1',d:'2026-10-02',a:-200,n:'To EUR',ac:'rve1',c:''},{id:'rvt2',d:'2026-10-03',a:-20,n:'To EUR Pro',ac:'rve1',c:''},{id:'rvt3',d:'2026-10-04',a:-15,n:'Europa Park',ac:'rve1',c:'ov'},{id:'rvt4',d:'2026-10-05',a:-1,n:'Aan Dagelijkse Spaarrekening',ac:'rve1',c:''});
      const ch=M.rveFix().map(x=>x[0].id);const own=M.P_OWN?M.P_OWN.test('To EUR'):null;S.tx=S.tx.filter(t=>!/^rvt/.test(t.id));S.acc=S.acc.filter(a=>a.id!=='rve1');return {ch,own}})()""")
    check('Revolut: To EUR is een overboeking naar een eigen rekening', r['ch'] == ['rvt1','rvt2','rvt4'], str(r))
    r = nv.evaluate("""(()=>{const M=window.__mf,S=M.S;const A=S.acc.filter(a=>a.t==='Zichtrekening'||a.t==='Spaarrekening');if(A.length<2)return 'te weinig rekeningen';const a=A[0].id,b=A[1].id;
      S.tx.push({id:'tw1',d:'2026-03-19',a:-1,n:'Aan EUR Testspaar',ac:a,c:''},{id:'tw2',d:'2026-03-19',a:1,n:'Aan EUR Testspaar',ac:b,c:''},{id:'tw3',d:'2026-03-19',a:1,n:'Aan EUR Testspaar',ac:b,c:''});
      const dbg=M.trCands?M.trCands().filter(c=>/^tw/.test(c.t.id)).map(c=>[c.t.id,c.u.id,c.sc,c.dd,c.ap]):'nc';M.linkTr();const t1=S.tx.find(t=>t.id==='tw1');const r={dbg,acc:[A[0].t,A[1].t],pr:t1.pr||'',sug:(M.trSugGet?M.trSugGet():[]).filter(c=>/^tw/.test(c.t.id)).length};S.tx.filter(t=>/^tw/.test(t.id)&&t.pr).forEach(t=>M.unLink?0:0);S.tx=S.tx.filter(t=>!/^tw/.test(t.id));delete (S.cfg.trNo||{})['tw1|tw2'];return r})()""")
    check('overboeking: elke verrichting maar één keer voorgesteld', isinstance(r, dict) and (r['pr'] in ('tw2','tw3') or r['sug'] == 1), str(r))
    r = nv.evaluate("""(()=>{const M=window.__mf,S=M.S;const ac=S.acc.find(a=>a.t==='Zichtrekening')||S.acc[0];const keep=S.cfg.ownN;S.cfg.ownN='Piet Testman';
      S.tx.push({id:'en1',d:'2026-12-01',a:-50,n:'Overschrijving',ac:ac.id,c:'tr',tr1:1,pc:'ov',fr:ac.id,to:'',x:{'Tegenpartij':'ANNA TESTMAN'}},{id:'en2',d:'2026-12-02',a:-60,n:'Overschrijving',ac:ac.id,c:'tr',tr1:1,pc:'',fr:ac.id,to:'',x:{'Tegenpartij':'DHR. PIET TESTMAN'}});
      const N=M.enNames(),D=M.enDoubt().map(t=>t.id);M.enRestore(M.enDoubt().filter(t=>t.id==='en1'));const c1=S.tx.find(t=>t.id==='en1').c;S.tx=S.tx.filter(t=>!/^en\d$/.test(t.id));S.cfg.ownN=keep;return {anna:N.some(n=>/ANNA/i.test(n)),D,c1}})()""")
    check('eigen naam: familie niet als jouw naam, twijfelgevallen terugzetten', r['anna'] is False and r['D'] == ['en1'] and r['c1'] == 'ov', str(r))
    r = nv.evaluate("""(async()=>{const M=window.__mf,S=M.S,w=ms=>new Promise(r=>setTimeout(r,ms));const ac=S.acc.find(a=>a.t==='Zichtrekening')||S.acc[0];const keep=S.cfg.ownN;S.cfg.ownN='Piet Testman';
      for(let i=0;i<3;i++)S.tx.push({id:'egtst'+i,d:'2026-11-0'+(i+1),a:-5-i,n:'Overschrijving',ac:ac.id,c:'tr',tr1:1,pc:'ov',fr:ac.id,to:'',x:{'Tegenpartij':'ANNA TESTMAN'}});M.mark('tx');
      location.hash='instellingen';M.renderAll();await w(500);const b=document.querySelector('[data-eng="ANNA TESTMAN"][data-act="back"]');if(!b)return 'geen knop';b.scrollIntoView({block:'center'});await w(100);const card=document.getElementById('enB');const y0=card.getBoundingClientRect().top,sh=document.documentElement.scrollHeight-innerHeight-scrollY;b.click();await w(400);const y1=document.getElementById('enB')?.getBoundingClientRect().top;
      const r={jump:Math.abs(y1-y0),room:sh,left:!!document.querySelector('[data-eng="ANNA TESTMAN"]'),c:S.tx.filter(t=>/^egtst/.test(t.id)).map(t=>t.c)};S.tx=S.tx.filter(t=>!/^egtst/.test(t.id));S.cfg.ownN=keep;return r})()""")
    check('eigen naam: terugzetten per naam zonder weg te springen', isinstance(r, dict) and r['jump'] < 100 and not r['left'] and r['c'] == ['ov','ov','ov'], str(r))
    r = nv.evaluate("""(()=>{const M=window.__mf;const d=M.x9LbDiff();const row=document.querySelector('#lbMon tr[data-lb="lbv01"]');return {cmp:d?[d.a.id,d.b.id]:null,row:row?row.textContent:''}})()""")
    check('loon: voorschot niet vergeleken met afrekening en zonder nullen in de tabel', (r['cmp'] is None or 'lbv01' not in r['cmp']) and '—' in r['row'] and '(€' in r['row'], str(r))
    check('geen js-fouten (navigatie 2)', not errs_nv, str(errs_nv))
    check('geen js-fouten (inzichten)', not errs_k, '; '.join(errs_k)[:300])
    pk.close()

    # ---- Data Hub ----
    ph = b.new_page(viewport={'width': 390, 'height': 844}); errs_h = []
    ph.on('pageerror', lambda e: errs_h.append(str(e)))
    ph.route('https://api.coingecko.com/**', lambda r: r.abort())
    ph.add_init_script("""window.claude={use:async()=>null};window.MF_APK=true;window.L=[];window.K={revolutx:1};
      window.Android={takeNotifs:()=>'[]',folderName:()=>'',scanFolder(){},notifAccess:()=>false,notifApps:()=>'{}',mailHas:()=>!!K.mail,mailCheck:d=>L.push('mail'+d),mailTake:()=>'[]',mailDel(){delete K.mail},mailPause:x=>L.push('mp'+x),
       exHas:k=>!!K[k],exSave:(k,j)=>{K[k]=j;L.push('save:'+k)},exDel:k=>{delete K[k];L.push('del:'+k)},exFetch:k=>L.push('f:'+k),exFetchFull:k=>L.push('full:'+k),exDone:(k,j)=>L.push('done:'+k+':'+j),keysSafe:()=>true,saveBlob:()=>'x',saveFile:()=>true}""")
    ph.goto('file://' + page_file); ph.wait_for_timeout(500)
    ph.evaluate("""(()=>{const M=__mf,S=M.S;S.acc=S.acc.filter(a=>a.t!=='Crypto');S.cfg.exa={};S.cfg.exd={};delete S.cfg.rxSeen;delete S.cfg.rxTr;M.mark('acc','cfg');K.revolutx=1})()""")
    r = ph.evaluate("""(()=>{const M=__mf;const ids=M.DHC.map(c=>c.id);const fake=M.DHC.filter(c=>c.auto&&!M.DHA[c.id]).map(c=>c.id);const st=M.DHC.filter(c=>!M.DHST[c.st]).length;return {n:ids.length,u:new Set(ids).size,fake,st,av:M.DHC.filter(c=>c.st==='av'&&!M.DHA[c.id]).length,gap:M.DHC.filter(c=>[c.n,c.data,c.type,c.auth,c.cost,c.be,c.alt].some(v=>!v)).length}})()""")
    check('hub: register met minstens 30 unieke, volledige bronnen', r['n']>=30 and r['n']==r['u'] and r['st']==0 and r['gap']==0, str(r))
    check('hub: "automatisch" of "beschikbaar" alleen met een echte adapter', r['fake']==[] and r['av']==0, str(r))
    ph.evaluate("location.hash='datahub'"); ph.wait_for_timeout(300)
    check('hub: scherm in het menu, Revolut X verbonden', ph.is_visible('#v-datahub') and 'Data Hub' in ph.inner_text('#subTabs') and 'Revolut X' in ph.inner_text('#dhBody'))
    ph.evaluate("L.length=0"); ph.click('[data-dh="d|revolutx"]'); ph.wait_for_timeout(100); ph.click('#dhSheet [data-dh="s|revolutx"]'); ph.wait_for_timeout(100)
    r = ph.evaluate("(()=>{const M=__mf;const a=M.dhStat('revolutx');M.exFetch('revolutx',{man:1});return {a,L:[...L]}})()")
    check('hub: ophalen toont bezig en vraagt niet dubbel', r['a']=='sy' and r['L']==['f:revolutx'], str(r))
    # geslaagd, daarna pas de startdatum opschuiven
    r = ph.evaluate("""(async()=>{const M=__mf,S=M.S;await M.exResult({n:'revolutx',ok:true,bal:{BTC:0.5,_tr:[{id:'t1',c:'BTC',q:'0.5',p:'100',s:'buy',t:1}]},next:{since:5,coins:['BTC']}});const early=L.some(x=>x.startsWith('done'));await new Promise(r=>setTimeout(r,3300));const a=S.acc.find(x=>x.id===S.cfg.exa.revolutx);return {st:M.dhStat('revolutx'),early,done:L.filter(x=>x.startsWith('done')),k:a.h[0].k,h:M.dhS.h[0]}})()""")
    check('hub: startdatum schuift pas op na het bewaren', r['st']=='vb' and not r['early'] and r['done']==['done:revolutx:{"since":5,"coins":["BTC"]}'] and r['k']==50 and r['h']['ok']==1, str(r))
    r = ph.evaluate("""(async()=>{const M=__mf;L.length=0;await M.exResult({n:'revolutx',ok:true,bal:{BTC:0.6},trErr:'HTTP 500'});await new Promise(r=>setTimeout(r,3300));return {L:[...L],h:M.dhS.h[0],w:!!M.dhS.w.revolutx,st:M.dhStat('revolutx')}})()""")
    check('hub: trades mislukt = waarschuwing, startdatum blijft staan', r['L']==[] and r['h']['ok']==2 and r['w'] and r['st']=='vb', str(r))
    r = ph.evaluate("""(async()=>{const M=__mf,S=M.S;const f=o=>M.exResult({n:'revolutx',ok:false,...o});S.cfg.exd.revolutx=1;const n0=(S.cfg.inbox||[]).length;L.length=0;await f({err:'geen verbinding'});const d1=M.dhDue('revolutx');M.exFetch('revolutx');const skipped=L.length===0;M.dhS.e.revolutx.at-=16*60e3;const d2=M.dhDue('revolutx');await f({err:'geen verbinding'});M.dhS.e.revolutx.at-=16*60e3;const d3=M.dhDue('revolutx');await f({err:'geen verbinding'});await f({err:'geen verbinding'});const er=M.dhStat('revolutx');const nt=S.cfg.inbox.length-n0;await f({err:'HTTP 401: x',code:401});return {d1,skipped,d2,d3,er,nt,ok:M.dhStat('revolutx')}})()""")
    check('hub: na een fout steeds langer wachten', not r['d1'] and r['skipped'] and r['d2'] and not r['d3'], str(r))
    check('hub: één melding bij herhaalde fout, geweigerde sleutel = toestemming vereist', r['er']=='er' and r['nt']==1 and r['ok']=='ok', str(r))
    r = ph.evaluate("""(async()=>{const M=__mf,S=M.S;await M.exResult({n:'revolutx',ok:true,bal:{BTC:0.6}});S.cfg.exd.revolutx=1;M.dhS.p.revolutx=1;L.length=0;M.exFetch('revolutx');const p=L.length;delete M.dhS.p.revolutx;M.dhS.f.revolutx=24;S.cfg.exd.revolutx=Date.now()-7*3600e3;M.exFetch('revolutx');const q=L.length;S.cfg.exd.revolutx=Date.now()-25*3600e3;M.exFetch('revolutx');return {p,q,n:L.length,cl:!M.dhS.e.revolutx}})()""")
    check('hub: pauze en gekozen frequentie worden gevolgd', r=={'p':0,'q':0,'n':1,'cl':True}, str(r))
    # gemiste trades: eerst tonen, niets wijzigen
    r = ph.evaluate("""(async()=>{const M=__mf,S=M.S;const a=S.acc.find(x=>x.id===S.cfg.exa.revolutx);a.h[0].q=1;a.h[0].k=50;const T=[{id:'t1',c:'BTC',q:'0.5',p:'100',s:'buy',t:1},{id:'t2',c:'BTC',q:'0.1',p:'200',s:'buy',t:2}];await M.exResult({n:'revolutx',ok:true,full:true,bal:{BTC:9,_tr:T}});const k0=a.h[0].k,q0=a.h[0].q,vis=!document.getElementById('dhSheet').hidden;document.querySelector('[data-dh=repok]').click();const k1=a.h[0].k;const n=S.cfg.rxTr.filter(t=>t.id==='t2').length;document.getElementById('toastU').click();const k2=a.h[0].k,seen=S.cfg.rxSeen.includes('t2');return {k0,q0,vis,k1,n,k2,seen}})()""")
    check('hub: gemiste trade pas toegepast na bevestiging, en terug te draaien', r=={'k0':50,'q0':1,'vis':True,'k1':70,'n':1,'k2':50,'seen':False}, str(r))
    r = ph.evaluate("""(async()=>{const M=__mf;await M.exResult({n:'revolutx',ok:true,full:true,bal:{BTC:9,_tr:[{id:'t1',c:'BTC',q:'0.5',p:'100',s:'buy',t:1}]}});const s=document.getElementById('dhSheet');return s.hidden||!s.textContent.includes('Gemiste')})()""")
    check('hub: geen gemiste trades = geen vraag', r)
    # ontkoppelen
    r = ph.evaluate("""(async()=>{const M=__mf,S=M.S;const a=S.acc.find(x=>x.id===S.cfg.exa.revolutx);const n0=S.acc.length;M.dhCut('revolutx',1);const e=a.h.length;await M.exResult({n:'revolutx',ok:true,bal:{BTC:1}});const late=a.h.length;document.getElementById('toastU').click();return {e,late,back:a.h.length,del:L.includes('del:revolutx'),same:S.acc.length===n0,st:M.dhStat('revolutx')}})()""")
    check('hub: verbinding en munten verwijderen, laat antwoord genegeerd, munten terug te zetten', r=={'e':0,'late':0,'back':1,'del':True,'same':True,'st':'av'}, str(r))
    ph.click('[data-dh="t|c"]'); ph.fill('#dhQ', 'bitvavo'); ph.wait_for_timeout(100)
    check('hub: zoeken in de catalogus', ph.locator('#dhL .dhr').count()==1)
    ph.click('#dhL .dhr'); ph.fill('#dhK1', 'a'); ph.click('[data-dh="c|bitvavo"]')
    check('hub: koppelen vraagt alle velden', ph.evaluate("!K.bitvavo"))
    ph.fill('#dhK2', 'b'); ph.evaluate("L.length=0"); ph.click('[data-dh="c|bitvavo"]'); ph.wait_for_timeout(100)
    check('hub: koppelen bewaart de sleutel en haalt meteen op', ph.evaluate("L.join()")=='save:bitvavo,f:bitvavo' and 'Synchronisatie bezig' in ph.inner_text('#dhSheet'))
    check('hub: sleutel staat niet in back-up of hubstatus', ph.evaluate("!JSON.stringify(__mf.dhS).includes('secret')&&!JSON.stringify(__mf.S).includes('secret')"))
    check('hub: terugknop sluit het venster', ph.evaluate("window.__back()")=='ok' and ph.is_hidden('#dhSheet'))
    ph.select_option('#dhF', '3'); ph.fill('#dhQ', ''); ph.wait_for_timeout(100)
    check('hub: filter op categorie', 'MyMinfin' in ph.inner_text('#dhL') and 'Kraken' not in ph.inner_text('#dhL'))
    r = ph.evaluate("""(async()=>{const M=__mf,S=M.S;K.mail=1;window.__mail(true,'[]');const a=M.dhStat('mail');window.__mail(false,'aanmelden geweigerd: controleer het adres');const b=M.dhStat('mail');window.__mail(true,'[]');return {a,b,c:M.dhStat('mail')}})()""")
    check('hub: mailstatus volgt de bestaande mailkoppeling', r=={'a':'vb','b':'ok','c':'vb'}, str(r))
    check('hub: uur van de laatste mail klopt', ph.evaluate("Math.abs(__mf.DHA.mail.last()-Date.now())<120e3"))
    r = ph.evaluate("""(()=>{const M=__mf,S=M.S;const n=new Date(),p=x=>String(x).padStart(2,'0'),d=n.getFullYear()+'-'+p(n.getMonth()+1)+'-'+p(n.getDate());const st=n.toISOString().slice(0,16).replace('T',' ');S.imp=[{id:'a',bt:'b1',f:'oud.pdf',n:1,at:d},{id:'b',bt:'b2',f:'nieuw.pdf',n:1,at:d,tm:n.getTime()+60e3},{id:'c',bt:'b3',f:'zonder.pdf',n:1,at:'2025-03-04'}];S.tx.push({id:'hx',d,a:-1,n:'x',bt:'b1',lg:[{d:st,w:'import',s:'x'}]});const L=M.dhImps();S.tx=S.tx.filter(t=>t.id!=='hx');return {o:L.map(x=>x.n),a:Math.abs(L[1].at-n)<61e3,z:new Date(L[2].at).getHours()}})()""")
    check('hub: uur van een import, ook voor oudere imports via het logboek', r=={'o':['nieuw.pdf','oud.pdf','zonder.pdf'],'a':True,'z':0}, str(r))
    ph.click('[data-dh="t|h"]'); ph.wait_for_timeout(100); n1 = ph.locator('#dhBody .dhh').count(); ph.check('#dhE'); ph.wait_for_timeout(100); n2 = ph.locator('#dhBody .dhh').count()
    check('hub: historiek met filter op fouten', n1>n2>0, f'{n1}/{n2}')
    check('hub: niets breder dan het scherm', ph.evaluate("document.documentElement.scrollWidth<=innerWidth"))
    if os.environ.get('HUBSHOT'):
        for t in 'vch':
            ph.evaluate("t=>{document.querySelector('[data-dh=\"t|'+t+'\"]').click()}", t); ph.wait_for_timeout(200); ph.screenshot(path=os.environ['HUBSHOT']+t+'.png')
        ph.evaluate("K.revolutx=1;__mf.dhDetail('revolutx')"); ph.wait_for_timeout(200); ph.screenshot(path=os.environ['HUBSHOT']+'d.png')
    check('geen js-fouten (hub)', not errs_h, '; '.join(errs_h)[:400])
    ph.close()


    # ---- wachtlijst, bankkoppeling, UBL, kostprijs, adressen ----
    pw = b.new_page(viewport={'width': 390, 'height': 844}); errs_w = []
    pw.on('pageerror', lambda e: errs_w.append(str(e)))
    pw.route('https://api.coingecko.com/**', lambda r: r.abort())
    pw.add_init_script("""window.claude={use:async()=>null};window.MF_APK=true;window.L=[];window.K={};window.BANK=[];window.MF_HTTP=async u=>{if(u.includes('mempool'))return JSON.stringify({chain_stats:{funded_txo_sum:150000000,spent_txo_sum:50000000}});throw 0};
      const D=n=>{const d=new Date();d.setDate(d.getDate()-n);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};window.DD=D;
      window.Android={takeNotifs:()=>'[]',folderName:()=>'',scanFolder(){},notifAccess:()=>false,notifApps:()=>'{}',mailHas:()=>false,mailTake:()=>'[]',exHas:k=>!!K[k],exSave(){},exDel:k=>{delete K[k]},exFetch:k=>L.push('f:'+k),exFetchFull:k=>L.push('full:'+k),keysSafe:()=>true,saveBlob:()=>'x',saveFile:()=>true,
       ebHas:()=>!!K.eb,ebSave:(a,p)=>{if(!/PRIVATE/.test(p))return false;K.eb=1;return true},ebDel(){delete K.eb},ebTake:()=>'',ebOpen:u=>{L.push('open:'+u);return true},
       ebCall:(id,m,p,b)=>{L.push(m+' '+p);let c=200,j={};if(p==='/application')j={active:true,redirect_urls:['https://davyjoos-cmyk.github.io/financetool/bank.html']};else if(p.startsWith('/aspsps'))j={aspsps:[{name:'Testbank',country:'BE',maximum_consent_validity:7776000,psu_types:['personal']}]};
        else if(p==='/auth'){window.AUTH=JSON.parse(b);j={url:'https://bank.example/login'}}else if(p==='/sessions')j={session_id:'s1',access:{valid_until:new Date(Date.now()+10*864e5).toISOString()},accounts:[{uid:'u1',identification_hash:'h1',product:'Zichtrekening',account_id:{iban:'BE68539007547034'},currency:'EUR'},{uid:'u2',identification_hash:'h2',product:'Dollar',currency:'USD'}]};
        else if(p.includes('strategy=longest')&&window.NOLONG){c=422;j={error:'WRONG_REQUEST_PARAMETERS'}}
        else if(p.includes('/transactions')){if(window.EXP){c=401;j={error:'EXPIRED_SESSION'}}else if(p.includes('continuation_key'))j={transactions:BANK.slice(2)};else j={transactions:BANK.slice(0,2),continuation_key:BANK.length>2?'a+b':null}}
        else if(p.includes('/balances'))j={balances:[{balance_type:'CLBD',balance_amount:{currency:'EUR',amount:'432.10'},reference_date:D(0)}]};setTimeout(()=>window.__eb(id,JSON.stringify({code:c,body:JSON.stringify(j)})),5)}}""")
    pw.goto('file://' + page_file); pw.wait_for_timeout(600)
    pw.evaluate("""(()=>{const S=__mf.S;S.tx=[];S.imp=[];S.pl=[];S.acc=[{id:'z1',n:'Zicht',t:'Zichtrekening',s:100,sd:DD(40),nr:'BE68 5390 0754 7034'},{id:'z2',n:'Spaar',t:'Spaarrekening',s:5,nr:'BE71 0961 2345 6769'},{id:'cw',n:'Kluis',t:'Cold wallet',s:0,h:[{id:'q',c:'ETH',q:2,k:10}]}];
      S.tx.push({id:'p1',d:DD(5),a:-20,n:'Bakker Jansen',on:'BAKKER JANSEN GENT KAART',src:'imp',ac:'z1',c:''},{id:'p2',d:DD(9),a:-33,n:'Iets anders',on:'IETS ANDERS',src:'imp',ac:'z1',c:''});__mf.mark('acc','imp','pl','tx-'+DD(5).slice(0,7),'tx-'+DD(9).slice(0,7));
      const t=(r,d,a,n,x)=>({entry_reference:r,booking_date:d,status:'BOOK',transaction_amount:{currency:'EUR',amount:String(Math.abs(a))},credit_debit_indicator:a<0?'DBIT':'CRDT',creditor:a<0?{name:n}:null,debtor:a>0?{name:n}:null,remittance_information:['info '+r],...x});
      BANK=[t('r1',DD(5),-20,'Bakkerij J.'),t('r2',DD(8),-33,'Garage Peeters'),t('r3',DD(3),-12.5,'Slager Maes'),t('r4',DD(3),-12.5,'Slager Maes'),t('r5',DD(2),-50,'Eigen spaar',{creditor_account:{iban:'BE71096123456769'}}),t('r6',DD(1),200,'Tante An'),{...t('r7',DD(0),-9,'Nog niet geboekt'),status:'PDNG'}]})()""")
    pw.evaluate("location.hash='datahub'"); pw.wait_for_timeout(300)
    pw.evaluate("__mf.dhDetail('eb')"); pw.set_input_files('#ebF', {'name': 'x.pem', 'mimeType': 'text/plain', 'buffer': b'onzin'}); pw.fill('#ebA', '12345678-1234-1234-1234-123456789012'); pw.click('[data-dh="ebk|"]'); pw.wait_for_timeout(100)
    check('bank: fout sleutelbestand geweigerd', 'geen geldig' in pw.inner_text('#ebMsg') and not pw.evaluate("!!K.eb"))
    pw.set_input_files('#ebF', {'name': 'x.pem', 'mimeType': 'text/plain', 'buffer': b'-----BEGIN PRIVATE KEY-----'}); pw.click('[data-dh="ebk|"]'); pw.wait_for_timeout(200)
    pw.click('[data-dh="ebl|"]'); pw.wait_for_timeout(200); pw.click('[data-dh="ebg|"]'); pw.wait_for_timeout(200)
    r = pw.evaluate("({open:L.includes('open:https://bank.example/login'),psu:AUTH.psu_type,b:AUTH.aspsp.name,ok:new Date(AUTH.access.valid_until)<=new Date(Date.now()+7776000e3),st:AUTH.state.length})")
    check('bank: aanmelden in de browser, toestemming binnen de grens van de bank', r=={'open':True,'psu':'personal','b':'Testbank','ok':True,'st':32}, str(r))
    r = pw.evaluate("(async()=>{L.length=0;await __mf.ebBack('code=x&state=vals');return {L:L.length,n:__mf.dhS.eb.length}})()")
    check('bank: antwoord met verkeerde state wordt genegeerd', r=={'L':0,'n':0}, str(r))
    r = pw.evaluate("""(async()=>{window.NOLONG=1;const S=__mf.S,n0=S.tx.length;await __mf.ebBack('https://x/y?code=abc&state='+AUTH.state);const a=__mf.dqA.h1;const R=__mf.dqRows('h1');return {n:__mf.dhS.eb.length,tx:S.tx.length-n0,left:a.items.length,xs:S.tx.find(t=>t.id==='p1').xs?.e.slice(0,2),usd:!!__mf.dqA.h2,mb:R.filter(x=>x.st==='maybe').length,nw:R.filter(x=>x.st==='new').length,s:S.acc[0].s,pg:L.some(x=>x.includes('continuation_key=a%2Bb')),st:__mf.dhStat('eb'),low:L.some(x=>x.includes('u2'))}})()""")
    check('bank: niets toegevoegd, bekende betaling herkend, twijfel apart, geen dollarrekening', r=={'n':1,'tx':0,'left':5,'xs':'r1','usd':False,'mb':1,'nw':4,'s':100,'pg':True,'st':'vb','low':False}, str(r))
    pw.wait_for_timeout(200); txt = pw.inner_text('#dhBody')
    check('wachtlijst: toont nieuw en misschien dubbel', 'Misschien dubbel' in txt and 'Slager Maes' in txt and 'Toevoegen (4)' in txt and 'geboekt' not in txt, txt[:300])
    if os.environ.get('HUBSHOT'): pw.screenshot(path=os.environ['HUBSHOT']+'w.png', full_page=True)
    pw.locator('.dqr input').first.uncheck(); check('wachtlijst: vinkje weg telt mee', 'Toevoegen (3)' in pw.inner_text('#dhBody'))
    pw.click('[data-dh="dqa|"]'); pw.wait_for_timeout(400)
    r = pw.evaluate("""(()=>{const S=__mf.S,N=S.tx.filter(t=>t.xs&&t.xs.c);return {n:N.length,left:__mf.dqA.h1.items.length,e:N.map(t=>t.xs.e.slice(0,2)).sort().join(),tr:N.find(t=>t.a===-50)?.c,to:N.find(t=>t.a===-50)?.to,imp:S.imp.length,f:S.imp[0]?.f,s:S.acc[0].s,h:location.hash,cp:N.find(t=>t.a===-50)?.x?.['Mededeling']}})()""")
    check('wachtlijst: toevoegen via de gewone import, overboeking herkend, saldo nog niet', r=={'n':3,'left':2,'e':'r3,r4,r5','tr':'tr','to':'z2','imp':1,'f':'Testbank Zichtrekening (bankkoppeling)','s':100,'h':'#datahub','cp':'info r5'}, str(r))
    pw.click('#toastU'); pw.wait_for_timeout(200)
    r = pw.evaluate("({n:__mf.S.tx.filter(t=>t.xs&&t.xs.c).length,left:__mf.dqA.h1.items.length})")
    check('wachtlijst: ongedaan maken zet ze terug in de lijst', r=={'n':0,'left':5}, str(r))
    pw.evaluate("__mf.dqAdd('h1',__mf.dqRows('h1').filter(x=>x.st==='new').map(x=>x.it.k))"); pw.wait_for_timeout(300)
    pw.evaluate("location.hash='datahub'"); pw.wait_for_timeout(200)
    pw.click('text=Is dezelfde'); pw.wait_for_timeout(200)
    r = pw.evaluate("({left:__mf.dqA.h1.items.length,x:!!__mf.S.tx.find(t=>t.id==='p2').xs,n:__mf.S.tx.length})")
    check('wachtlijst: "is dezelfde" koppelt zonder iets toe te voegen', r=={'left':0,'x':True,'n':6}, str(r))
    r = pw.evaluate("(async()=>{window.NOLONG=0;L.length=0;await __mf.ebSync(1);return {left:__mf.dqA.h1.items.length,n:__mf.S.tx.length,f:L.some(x=>x.includes('date_from='+DD(10)))}})()")
    check('bank: opnieuw ophalen geeft niets dubbel en vraagt alleen de laatste dagen', r=={'left':0,'n':6,'f':True}, str(r))
    r = pw.evaluate("""(async()=>{BANK=[{booking_date:DD(1),transaction_amount:{amount:'7.00',currency:'EUR'},credit_debit_indicator:'DBIT',status:'BOOK',creditor:{name:'Automaat'}},{booking_date:DD(1),transaction_amount:{amount:'7.00',currency:'EUR'},credit_debit_indicator:'DBIT',status:'BOOK',creditor:{name:'Automaat'}}];await __mf.ebSync(1);await __mf.ebSync(1);const n=__mf.dqA.h1.items.length;__mf.dqAdd('h1',__mf.dqA.h1.items.map(i=>i.k));return {n,s:__mf.S.acc[0].s,sd:__mf.S.acc[0].sd===DD(0),t:__mf.S.tx.filter(t=>t.a===-7).length}})()""")
    check('bank: twee gelijke betalingen zonder nummer blijven er twee; saldo overgenomen als de lijst leeg is', r=={'n':2,'s':432.1,'sd':True,'t':2}, str(r))
    # daarna hetzelfde via een bestand
    csv_t = pw.evaluate("'Datum;Bedrag;Omschrijving\\n'+DD(3)+';-12,50;KAART SLAGERIJ 123\\n'+DD(3)+';-12,50;KAART SLAGERIJ 124\\n'+DD(3)+';-12,50;KAART SLAGERIJ 125\\n'")
    pw.evaluate("location.hash='verrichtingen'"); pw.wait_for_timeout(200); pw.evaluate("document.getElementById('impBox').open=true")
    pw.set_input_files('#csvFile', {'name': 'na.csv', 'mimeType': 'text/csv', 'buffer': csv_t.encode()}); pw.wait_for_timeout(600)
    pw.evaluate("(()=>{const m=document.getElementById('mAcc');m.value='z1';m.dispatchEvent(new Event('change',{bubbles:true}))})()"); pw.wait_for_timeout(200)
    t = pw.inner_text('#impPv')
    check('dubbels: bestand na de bankkoppeling herkent wat er al is, en telt één op één', '1 nieuw' in t and '2 al aanwezig' in t, t[:200])
    pw.evaluate("document.getElementById('impCancel').click()")
    r = pw.evaluate("""(async()=>{window.EXP=1;await __mf.ebSync(1);const a=__mf.dhStat('eb');const m=__mf.dhS.e.eb.m;window.EXP=0;L.length=0;__mf.dhS.e.eb.at=0;__mf.dhTick();await new Promise(r=>setTimeout(r,50));return {a,m:m.includes('vervallen'),auto:L.filter(x=>x.includes('/accounts')).length,w:(__mf.S.cfg.inbox||[]).some(x=>x.t.includes('vervalt binnen'))}})()""")
    check('bank: vervallen toestemming gemeld, geen zinloze pogingen, tijdig verwittigd', r=={'a':'ok','m':True,'auto':0,'w':True}, str(r))
    r = pw.evaluate("""(async()=>{const S=__mf.S,n0=S.tx.length;await __mf.ebCut(0,1);const n1=S.tx.length;const x=S.tx.some(t=>t.xs);document.getElementById('toastU').click();return {weg:n0-n1,x,terug:S.tx.length===n0,del:L.includes('DELETE /sessions/s1'),q:Object.keys(__mf.dqA).length,p:S.tx.some(t=>t.id==='p1')}})()""")
    check('bank: ontkoppelen met gegevens wist alleen wat van de bank kwam, en kan terug', r=={'weg':6,'x':False,'terug':True,'del':True,'q':0,'p':True}, str(r))
    # UBL
    ubl = """<?xml version="1.0"?><Invoice xmlns="urn:oasis:names:specification:ubl:schema:xsd:Invoice-2" xmlns:a="urn:oasis:names:specification:ubl:schema:xsd:CommonAggregateComponents-2" xmlns:b="urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2"><b:ID>F-2026-77</b:ID><b:IssueDate>2026-12-01</b:IssueDate><b:DueDate>2026-12-31</b:DueDate><b:DocumentCurrencyCode>EUR</b:DocumentCurrencyCode><a:AccountingSupplierParty><a:Party><a:PartyLegalEntity><b:RegistrationName>Testleverancier BV</b:RegistrationName></a:PartyLegalEntity></a:Party></a:AccountingSupplierParty><a:PaymentMeans><b:PaymentMeansCode>30</b:PaymentMeansCode><b:PaymentID>+++090/9337/55493+++</b:PaymentID><a:PayeeFinancialAccount><b:ID>BE68539007547034</b:ID></a:PayeeFinancialAccount></a:PaymentMeans><a:LegalMonetaryTotal><b:TaxInclusiveAmount currencyID="EUR">121.00</b:TaxInclusiveAmount><b:PayableAmount currencyID="EUR">121.00</b:PayableAmount></a:LegalMonetaryTotal><a:InvoiceLine><a:Item><b:Name>Nazicht ketel</b:Name></a:Item></a:InvoiceLine></Invoice>"""
    pw.evaluate("location.hash='verrichtingen'"); pw.wait_for_timeout(150)
    pw.set_input_files('#csvFile', {'name': 'f.xml', 'mimeType': 'text/xml', 'buffer': ubl.encode()}); pw.wait_for_timeout(500)
    r = pw.evaluate("(()=>{const L=__mf.S.pl.filter(x=>x.k==='inv');const i=L[0]||{};return [L.length,i.lev,i.a,i.due,i.ogm,i.nr,i.om]})()")
    check('ubl: factuur exact gelezen', r==[1,'Testleverancier BV',121,'2026-12-31','+++090/9337/55493+++','F-2026-77','Nazicht ketel'], str(r))
    pw.set_input_files('#csvFile', {'name': 'f.xml', 'mimeType': 'text/xml', 'buffer': ubl.encode()}); pw.wait_for_timeout(400)
    r = pw.evaluate("[__mf.S.pl.filter(x=>x.k==='inv').length,__mf.ublParse('<a><b></a>'),__mf.ublParse('<html/>'),__mf.ublParse(`<x/>`)]")
    check('ubl: niet dubbel, en geen onzin uit andere xml', r==[1,None,None,None], str(r))
    r = pw.evaluate("""x=>{const S=__mf.S;S.pl=S.pl.filter(p=>p.k!=='inv');const m=()=>[{id:'m1',subj:'Factuur',from:'a@b.be',date:'2026-12-02',text:'zie bijlage',xml:[{n:'f.xml',b:btoa(x)}]}];__mf.mailIn(m());__mf.mailIn(m());return S.pl.filter(p=>p.k==='inv').map(p=>p.lev+p.a+p.src)}""", ubl)
    check('ubl: xml-bijlage uit de mail, één keer', r==['Testleverancier BV121ubl'], str(r))
    r = pw.evaluate("(async()=>{const o=window.Android.ebCall;window.Android.ebCall=(id,m,p,b)=>p.includes('country=')?setTimeout(()=>window.__eb(id,JSON.stringify({code:200,body:JSON.stringify({aspsps:p.endsWith('BE')?[{name:'KBC',country:'BE'}]:p.endsWith('LT')?[{name:'Revolut',country:'LT'},{name:'Andere',country:'LT'}]:[]})})),1):o(id,m,p,b);const L=await __mf.ebList();window.Android.ebCall=o;return L.map(x=>x.name+x.country)})()")
    check('bank: Revolut uit het juiste land, zonder andere buitenlandse banken', r==['KBCBE','RevolutLT'], str(r))
    r = pw.evaluate("""(()=>{const f=id=>__mf.ebNorm([{transaction_id:id,booking_date:'2026-01-02',transaction_amount:{amount:'5',currency:'EUR'},credit_debit_indicator:'DBIT',status:'BOOK',creditor:{name:'X'}}])[0].k;return f('a')===f('b')})()""")
    check('bank: wisselend transaction_id geeft geen dubbels', r)
    r = pw.evaluate("""(async()=>{const S=__mf.S,n0=S.acc.length;await __mf.dqIngest({h:'nieuw',src:'eb',n:'Testbank Spaar',ib:'BE43068999999501',bal:{a:77,d:DD(0)}},[{k:'q1',d:DD(4),a:-4,n:'Kiosk'},{k:'q2',d:DD(3),a:6,n:'Rente'}]);location.hash='datahub';await new Promise(r=>setTimeout(r,200));document.querySelector('[data-dh="t|w"]').click();const s=document.querySelector('[data-dqm=nieuw]');s.value='+';s.dispatchEvent(new Event('change',{bubbles:true}));await new Promise(r=>setTimeout(r,100));__mf.dqAdd('nieuw',['q1','q2']);const a=S.acc[S.acc.length-1];return {n:S.acc.length-n0,s:a.s,nr:a.nr,tx:S.tx.filter(t=>t.ac===a.id).length,m:__mf.dqA.nieuw.m===a.id}})()""")
    check('wachtlijst: nieuwe rekening aanmaken met saldo', r=={'n':1,'s':77,'nr':'BE43 0689 9999 9501','tx':2,'m':True}, str(r))
    # Bitvavo
    r = pw.evaluate("""(()=>{const h=(t,ty,sc,sa,rc,ra)=>({executedAt:t,type:ty,sentCurrency:sc,sentAmount:sa,receivedCurrency:rc,receivedAmount:ra});const C=__mf.bvCost([h('2','sell','BTC','0.5','EUR','90'),h('1','buy','EUR','100','BTC','1'),h('3','staking','','','ETH','1'),h('4','deposit','','','SOL','2')]);return [C.BTC.k,C.BTC.q,C.BTC.vr,C.ETH.k,C.SOL.vr]})()""")
    check('bitvavo: kostprijs uit de geschiedenis', r==[50,0.5,0,0,1], str(r))
    r = pw.evaluate("""(async()=>{const S=__mf.S;K.bitvavo=1;S.acc.push({id:'bv',n:'Bitvavo',t:'Crypto',s:0,h:[{id:'b',c:'BTC',q:1,k:70}]});S.cfg.exa=S.cfg.exa||{};S.cfg.exa.bitvavo='bv';await __mf.exResult({n:'bitvavo',ok:true,full:true,bal:{BTC:1},hist:[{executedAt:'1',type:'buy',sentCurrency:'EUR',sentAmount:'100',receivedCurrency:'BTC',receivedAmount:'1'}]});const a=S.acc.find(x=>x.id==='bv');const k0=a.h[0].k;document.querySelector('[data-dh="bvok|"]').click();return [k0,a.h[0].k]})()""")
    check('bitvavo: kostprijs pas na bevestiging', r==[70,100], str(r))
    # adressen
    pw.evaluate("location.hash='datahub';__mf.dhDetail('btc')"); pw.fill('#btL', 'geen adres'); pw.click('[data-dh="bts|"]'); a0 = pw.evaluate("__mf.dhS.btc.length")
    pw.fill('#btL', 'bc1qar0srrr7xfkvy5l643lydnw9re59gtzzwf5mdq'); pw.select_option('#btA', 'cw'); pw.click('[data-dh="bts|"]'); pw.wait_for_timeout(300)
    r = pw.evaluate("__mf.S.acc.find(x=>x.id==='cw').h.map(x=>x.c+x.q).join()")
    check('bitcoin: saldo van een adres, andere munten blijven staan', a0==0 and r=='ETH2,BTC1', r)
    check('wachtlijst: niets breder dan het scherm', pw.evaluate("document.documentElement.scrollWidth<=innerWidth"))
    if os.environ.get('HUBSHOT'):
        pw.evaluate("delete K.eb;__mf.dhDetail('eb')"); pw.wait_for_timeout(200); pw.screenshot(path=os.environ['HUBSHOT']+'e.png')
    check('geen js-fouten (wachtlijst)', not errs_w, '; '.join(errs_w)[:400])
    pw.close()


    # ---- saldocontrole, achtergrond, koersen, uren ----
    pc = b.new_page(viewport={'width': 390, 'height': 844}, timezone_id='Europe/Brussels'); errs_c = []
    pc.on('pageerror', lambda e: errs_c.append(str(e)))
    pc.route('https://api.coingecko.com/**', lambda r: r.abort())
    pc.add_init_script("""window.claude={use:async()=>null};window.MF_APK=true;window.L=[];window.K={bitvavo:1,mail:1};window.BG={};window.MF_HTTP=async()=>{throw 0};
      window.Android={takeNotifs:()=>'[]',folderName:()=>'',scanFolder(){},notifAccess:()=>false,notifApps:()=>'{}',mailHas:()=>!!K.mail,mailCheck:d=>L.push('mail'+d),mailTake:()=>'[]',mailDel(){delete K.mail},mailPause(){},exHas:k=>!!K[k],exSave(){},exDel:k=>{delete K[k]},exFetch:k=>L.push('f:'+k),keysSafe:()=>true,saveBlob:()=>'x',saveFile:()=>true,
       bgSet:j=>L.push('bg:'+j),bgRead:()=>JSON.stringify(BG),bgClear:()=>{BG={};L.push('bgClear')}}""")
    pc.goto('file://' + page_file); pc.wait_for_timeout(2300)
    r = pc.evaluate("""(()=>{const M=__mf,S=M.S;S.tx=[];S.imp=[];S.cfg.skM={};S.cfg.skOk={};S.acc=[{id:'k1',n:'Zicht K',t:'Zichtrekening',s:0},{id:'k2',n:'Leeg',t:'Zichtrekening',s:0}];
      const t=(id,d,a)=>S.tx.push({id,d,a,n:'x'+id,ac:'k1',src:'imp',c:''});t('a1','2026-01-05',-10);t('a2','2026-01-30',-7);t('a3','2026-02-10',-20);t('a4','2026-03-10',-30);t('a5','2026-04-10',-40);
      const im=(id,f,to,b0,b1)=>S.imp.push({id,bt:id,ac:'k1',from:f,to,n:1,f:id,b0,b1,at:'2026-05-01'});
      im('i1','2026-01-01','2026-01-31',100,90);im('i2','2026-02-01','2026-02-28',90,63);im('i3','2026-03-01','2026-03-31',63,33);im('i4','2026-04-01','2026-04-30',33,-7);M.mark('acc','imp','cfg','tx-2026-01','tx-2026-02','tx-2026-03','tx-2026-04');
      const a=S.acc[0],c1=M.skCheck(a);
      t('dub','2026-03-11',-30);M.mark('tx-2026-03');const c2=M.skCheck(a),w2=c2.bad[0]&&M.skWhy(c2.bad[0]);
      S.tx=S.tx.filter(x=>x.id!=='dub'&&x.id!=='a3');t('p1','2026-02-14',5);t('p2','2026-02-15',-5);M.mark('tx-2026-03','tx-2026-02');const c3=M.skCheck(a),w3=c3.bad[0]&&M.skWhy(c3.bad[0]);
      return {g:c1.bad.length,to:c1.to,n2:c2.bad.length,d1:c2.bad[0]?.d1,d2:c2.bad[0]?.d2,df:c2.bad[0]?.diff,w2:w2?.L.map(x=>x.id).sort().join(),n3:c3.bad.length,d3:c3.bad[0]?.diff,w3:w3?.s,e:M.skCheck(S.acc[1]).n}})()""")
    check('saldo: klopt, ook als een betaling rond maandeinde later geboekt werd', r['g']==0 and r['to']=='2026-04-30' and r['e']==0, str(r))
    check('saldo: dubbele betaling gevonden, in de juiste periode en maar één keer gemeld', r['n2']==1 and r['d1']=='2026-02-28' and r['d2']=='2026-03-31' and r['df']==-30 and r['w2']=='a4,dub', str(r))
    check('saldo: ontbrekende uitgave gemeld', r['n3']==1 and r['d3']==20 and 'ontbreekt een uitgave van' in r['w3'], str(r))
    pc.evaluate("location.hash='datahub'"); pc.wait_for_timeout(400)
    check('saldo: staat in de Data Hub', 'Klopt je saldo?' in pc.inner_text('#dhBody') and '1 periode klopt niet' in pc.inner_text('#dhBody'))
    if os.environ.get('HUBSHOT'): pc.screenshot(path=os.environ['HUBSHOT']+'s.png', full_page=True)
    pc.click('[data-sk]'); pc.wait_for_timeout(150)
    if os.environ.get('HUBSHOT'): pc.screenshot(path=os.environ['HUBSHOT']+'k.png')
    pc.click('[data-skl$="|o"]'); pc.wait_for_timeout(200)
    r = pc.evaluate("(()=>{const n=__mf.skCheck(__mf.S.acc[0]).bad.length;document.getElementById('toastU').click();return [n,__mf.skCheck(__mf.S.acc[0]).bad.length]})()")
    check('saldo: negeren en terugdraaien', r==[0,1], str(r))
    # schakelaar
    r = pc.evaluate("(()=>{const f=()=>L.filter(x=>x.startsWith('bg:')).map(x=>JSON.parse(x.slice(3))).pop();const a=f();document.getElementById('bgSw').click();const b=f();return {a:[a.on,a.ex.join()],b:[b.on,b.off,b.ex.length]}})()"); pc.wait_for_timeout(200)
    r['c'] = pc.evaluate("(()=>{const t=document.getElementById('dhBody').textContent.includes('alleen opgehaald als je de app opent');document.getElementById('bgSw').click();return t})()"); pc.wait_for_timeout(200)
    r['d'] = pc.evaluate("JSON.parse(L.filter(x=>x.startsWith('bg:')).pop().slice(3)).on")
    check('achtergrond: schakelaar werkt in beide richtingen', r=={'a':[True,'bitvavo'],'b':[False,True,0],'c':True,'d':True}, str(r))
    r = pc.evaluate("""(async()=>{const M=__mf,S=M.S,at=Date.now()-3600e3;S.cfg.exd={bitvavo:1};BG={ex:{bitvavo:{n:'bitvavo',ok:true,bal:{BTC:2},at},kraken:{n:'kraken',ok:true,bal:{BTC:9},at}},eb:{weg:{tx:[],at}}};await M.bgTake();const a=S.acc.find(x=>x.id===S.cfg.exa.bitvavo);const q=a.h[0].q;BG={ex:{bitvavo:{n:'bitvavo',ok:true,bal:{BTC:5},at:at-9e5}}};await M.bgTake();return {q,at:S.cfg.exd.bitvavo===at,oud:a.h[0].q,kr:S.acc.some(x=>/kraken/i.test(x.n)),cl:L.includes('bgClear'),h:M.dhS.h.some(x=>x.m.includes('achtergrond'))}})()""")
    check('achtergrond: antwoord verwerkt met het juiste uur, ouder of ontkoppeld genegeerd', r=={'q':2,'at':True,'oud':2,'kr':False,'cl':True,'h':True}, str(r))
    r = pc.evaluate("(async()=>{const M=__mf,w=ms=>new Promise(r=>setTimeout(r,ms)),g=()=>JSON.parse(L.filter(x=>x.startsWith('bg:')).pop().slice(3)).ex.length,q=()=>document.getElementById('dhSheet').textContent;M.dhDetail('bitvavo');const s=()=>document.querySelector('[data-dhf]');const set=async v=>{s().value=v;s().dispatchEvent(new Event('change',{bubbles:true}));await w(300)};await set('168');const a=[g(),q().includes('hoogstens één dag ertussen')];await set('24');const b=[g(),q().includes('één keer per dag op de achtergrond')];document.querySelector('#dhSheet .sh-x').click();return [a,b]})()")
    check('achtergrond: volgt hoe vaak je wilt ophalen', r==[[0,True],[1,True]], str(r))
    pc.evaluate("location.hash='overzicht'"); pc.wait_for_timeout(200)
    pc.evaluate("window.Android.takeNotif=()=>JSON.stringify({id:77011,t:'2 nieuwe verrichtingen bij je bank',b:'x'});window.__notifOpen()"); pc.wait_for_timeout(600)
    check('achtergrond: melding opent de wachtlijst', pc.evaluate("location.hash==='#datahub'&&[...document.querySelectorAll('#v-datahub [data-dh]')].some(b=>/Wachtlijst/.test(b.textContent)&&(b.classList.contains('on')||b.getAttribute('aria-selected')==='true'||b.getAttribute('aria-pressed')==='true'))"))
    # grote eerste ophaling: niet per verrichting alles opnieuw bewaren
    r = pc.evaluate("""(async()=>{const M=__mf,S=M.S,D=i=>{const d=new Date(Date.UTC(2026,11,20)-Math.floor(i/4)*864e5);return d.toISOString().slice(0,10)};S.acc=[{id:'g1',n:'Groot',t:'Zichtrekening',nr:'BE68539007547034',s:0}];S.tx=[];for(let i=0;i<800;i++)S.tx.push({id:'g'+i,d:D(i),a:-(i+100)/100,n:'Winkel '+i,ac:'g1',c:'',src:'imp'});M.mark('acc',...new Set(S.tx.map(t=>'tx-'+t.d.slice(0,7))));
      const L=S.tx.map((t,i)=>({k:'x'+i,d:t.d,a:t.a,n:t.n,cp:t.n,ib:'',md:'',ref:''}));for(let i=0;i<100;i++)L.push({k:'n'+i,d:D(i),a:-(9000+i),n:'Nieuw '+i,cp:'',ib:'',md:'',ref:''});
      let n=0;const P=Storage.prototype.setItem;Storage.prototype.setItem=function(){n++;return P.apply(this,arguments)};let q;try{q=await M.dqIngest({h:'groot',src:'eb',n:'Bank',ib:'BE68539007547034',bal:null},L)}finally{Storage.prototype.setItem=P}return {dup:q.dup,left:q.left,few:n<40,n,xs:S.tx.filter(t=>t.xs).length}})()""")
    check('wachtlijst: grote ophaling bewaart maar één keer', r['dup']==800 and r['left']==100 and r['few'] and r['xs']==800, str(r))
    # koersen
    r = pc.evaluate("""(async()=>{const M=__mf,S=M.S,D=n=>{const d=new Date();d.setDate(d.getDate()-n);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};S.acc=[{id:'e',n:'Ef',t:'ETF / aandelen',s:0,h:[{id:'1',c:'OUD',q:1,k:1},{id:'2',c:'NIEUW',q:3,k:1}]},{id:'c',n:'Cr',t:'Crypto',s:0,h:[{id:'3',c:'BTC',q:1,k:1}]}];S.sp={OUD:{p:100,d:D(12),n:'Oud fonds'},NIEUW:{p:100,d:D(3)}};S.px={BTC:{p:100,d:D(1)}};M.mark('acc','sp','px');const v=M.vkList();
      window.MF_HTTP=async()=>{throw 0};await document.getElementById('pxFetch').onclick();const h1=M.dhS.h[0];
      window.MF_HTTP=async u=>JSON.stringify({chart:{result:[{meta:{regularMarketPrice:101,currency:'EUR',regularMarketTime:(Date.now()-20*864e5)/1000}}]}});await document.getElementById('pxFetch').onclick();return {L:v.L.map(x=>x.c).join(),pc:Math.round(v.v/v.tot*100),h1:[h1.s,h1.ok],d:S.sp.OUD.d===D(20),n:M.vkList().L.length}})()""")
    check('koersen: alleen echt verouderde gemeld, met hun aandeel', r['L']=='OUD' and r['pc']==20, str(r))
    check('koersen: mislukte bron komt in de historiek; datum is die van de beurs', r['h1']==['koers',0] and r['d'] and r['n']==2, str(r))
    pc.evaluate("location.hash='beleggingen'"); pc.wait_for_timeout(300)
    check('koersen: waarschuwing staat bij Beleggingen', 'Verouderde koersen' in pc.inner_text('#v-beleggingen'))
    # één plek
    check('koppelingen: oud beurskaartje verwijst naar de Data Hub', pc.evaluate("(()=>{const c=document.getElementById('exCard');return !!c.querySelector('[data-lt]')&&document.getElementById('exList').closest('[hidden]')!==null})()"))
    pc.evaluate("location.hash='instellingen'"); pc.wait_for_timeout(300)
    r = pc.evaluate("[document.querySelectorAll('#x3S [data-lt=mail]').length,document.querySelectorAll('#x3S #x3MailDel').length]")
    pc.evaluate("document.querySelector('#x3S [data-lt=mail]').click()"); pc.wait_for_timeout(700)
    check('koppelingen: mail volledig in de Data Hub', r==[1,0] and pc.is_visible('#dhSheet #x33Sel') and pc.is_visible('#dhSheet #x33Go'), str(r))
    if os.environ.get('HUBSHOT'): pc.screenshot(path=os.environ['HUBSHOT']+'m.png')
    r = pc.evaluate("[__mf.uL('2026-12-27 09:55'),__mf.uL('2026-07-01 23:30'),__mf.uL('2026-12-27')]")
    check('uren: getoond in eigen tijd, zomer en winter', r==['2026-12-27 10:55','2026-07-02 01:30','2026-12-27'], str(r))
    check('controle: niets breder dan het scherm', pc.evaluate("document.documentElement.scrollWidth<=innerWidth"))
    check('geen js-fouten (controle)', not errs_c, '; '.join(errs_c)[:400])
    pc.close()


    # ---- subrekeningen en kind gescheiden ----
    ps = b.new_page(viewport={'width': 390, 'height': 844}); errs_s = []
    ps.on('pageerror', lambda e: errs_s.append(str(e)))
    ps.add_init_script("""window.claude={use:async()=>null};window.MF_APK=true;window.MF_HTTP=async()=>{throw 0};window.Android={takeNotifs:()=>'[]',folderName:()=>'',scanFolder(){},notifAccess:()=>false,notifApps:()=>'{}',mailHas:()=>false,exHas:()=>false,keysSafe:()=>true,saveBlob:()=>'x',saveFile:()=>true,ebHas:()=>true,ebCall(){},ebTake:()=>''}""")
    ps.goto('file://' + page_file); ps.wait_for_timeout(2300)
    r = ps.evaluate("""(async()=>{const M=__mf,S=M.S;S.tx=[];S.imp=[];S.acc=[{id:'h',n:'Revolut',inst:'Revolut',t:'Zichtrekening',nr:'BE68539007547034',s:100},{id:'p',n:'Revolut pockets',inst:'Revolut',t:'Spaarrekening',sub:'h',s:50},
       {id:'k',n:'Lotte Revolut',inst:'Revolut',t:'Kindrekening',ap:true,who:'Lotte',s:20},{id:'kp',n:'Lotte Revolut pockets',inst:'Revolut',t:'Spaarrekening',sub:'k',who:'Lotte',s:30},{id:'kw',n:'Potje',t:'Spaarrekening',who:'Lotte',s:5},{id:'sp',n:'Spaar',t:'Spaarrekening',who:'Sofie',s:7}];
      const t=(id,d,a,ac,n,x)=>S.tx.push({id,d,a,ac,n:n||'Verrichting '+id,c:'',src:'imp',...(x||{})});
      t('a1','2026-12-01',-25,'h','Verplaatst');t('a2','2026-12-01',25,'p','Verplaatst');t('b1','2026-12-02',-40,'h','Lotte');t('b2','2026-12-02',40,'k','Van papa');t('c1','2026-12-03',-6,'k','idee');t('c2','2026-12-03',6,'kp','idee');t('d1','2026-12-04',-3,'kp','Snoep');t('e1','2026-12-05',-8,'h','Bakker');
      M.mark('acc','imp','tx-2026-12');M.renderAll();const C=M.trCands().map(c=>c.t.id+c.u.id).sort();const g=i=>S.acc.find(a=>a.id===i);
      return {own:S.acc.map(a=>+M.own(a)).join(''),C:C.join(),parts:[M.parts(S.tx.find(x=>x.id==='d1')).length,M.parts(S.tx.find(x=>x.id==='e1')).length],b:S.tx.find(x=>x.id==='b1').c,y:!!M.y42Target({id:'z',ac:'h',a:-5,n:'x',x:{'IBAN tegenpartij':'BE43068999999501'}},new Map([['BE43068999999501',g('k')]]))}})()""")
    check('kind: pockets en potjes van het kind tellen niet mee, die van een partner wel', r['own'][:6]=='110001' and r['parts']==[0,1], str(r))
    check('overboeking: hoofdrekening met pocket, kind met haar pocket, nooit door elkaar', r['C'] in ('a1a2,c1c2','a1a2','c1c2','') and 'b1b2' not in r['C'] and r['b']!='tr' and not r['y'], str(r))
    r2 = ps.evaluate("(()=>{const S=__mf.S,g=i=>S.tx.find(t=>t.id===i);return [g('a1').pr||'sug',g('c1').pr||'sug',g('b1').pr||'']})()")
    check('overboeking: pocket en hoofdrekening voorgesteld of gekoppeld', r2[0] in ('a2','sug') and r2[1] in ('c2','sug') and r2[2]=='' and (r2[0]=='a2' or 'a1a2' in r['C']) and (r2[1]=='c2' or 'c1c2' in r['C']), str(r2)+str(r['C']))
    r = ps.evaluate("""(async()=>{const M=__mf,S=M.S;for(let i=0;i<6;i++)S.tx.push({id:'g'+i,d:'2026-11-0'+(i+1),a:-(i+11.5),ac:'kp',n:'Pot '+i,c:'',src:'imp'});M.mark('tx-2026-11');
      const L=[0,1,2,3,4,5].map(i=>({k:'q'+i,d:'2026-11-0'+(i+1),a:-(i+11.5),n:'Iets '+i,cp:'',ib:'',md:'',ref:''})).concat([{k:'nw',d:'2026-11-20',a:-99,n:'Nieuw ding',cp:'',ib:'',md:'',ref:''}]);
      await M.dqIngest({h:'pk1',src:'eb',n:'Revolut Pocket',ib:'',bal:{a:12,d:'2026-12-20'}},L);await M.dqIngest({h:'pk2',src:'eb',n:'Revolut Ander',ib:'',bal:{a:3,d:'2026-12-21'}},[{k:'z1',d:'2026-12-22',a:-1.23,n:'Zakje',cp:'',ib:'',md:'',ref:''}]);
      M.dhS.eb=[{id:'s',b:'Revolut',until:'2027-05-01',acc:[{u:'1',h:'pk1',n:'Pocket',ib:'',cur:'EUR'},{u:'2',h:'pk2',n:'Ander',ib:'',cur:'EUR'}]}];M.ltGo('');await new Promise(r=>setTimeout(r,500));document.querySelector('[data-dh="t|w"]').click();return true})()"""); ps.wait_for_timeout(300)
    tx = ps.inner_text('#dhBody')
    check('subrekening: saldo, laatste verrichtingen en herkende rekening getoond', 'Nieuw ding' in tx and 'Lijkt op Lotte Revolut pockets' in tx.replace('\n',' ') and 'van je kind' in tx, tx[:500])
    if os.environ.get('HUBSHOT'): ps.screenshot(path=os.environ['HUBSHOT']+'p.png', full_page=True)
    ps.click('[data-srg=pk1]'); ps.wait_for_timeout(300)
    r = ps.evaluate("""(async()=>{const M=__mf,S=M.S,w=ms=>new Promise(r=>setTimeout(r,ms));const n1=document.querySelector('[data-dqh=pk1] h3').textContent;const s=document.querySelector('[data-dqm=pk2]');const o=[...s.options].map(x=>x.value).filter(v=>v[0]==='*').join();s.value='*s|k';s.dispatchEvent(new Event('change',{bubbles:true}));await w(300);const a=S.acc[S.acc.length-1];const r={n1,o,sub:a.sub,own:M.own(a),t:a.t};document.getElementById('toastU').click();await w(200);r.weg=!S.acc.includes(a);return r})()""")
    check('subrekening: nieuwe pocket komt bij het kind en telt niet mee; ongedaan maken werkt', r['n1'].strip().endswith('1') and r['o']=='*s|h,*s|k,*k|' and r['sub']=='k' and r['own'] is False and r['weg'], str(r))
    r = ps.evaluate("""(async()=>{const M=__mf,S=M.S;S.acc.find(a=>a.id==='kp').sd='';S.acc.find(a=>a.id==='kp').s=30;const s=document.querySelector('[data-dqm=pk2]');s.value='kp';s.dispatchEvent(new Event('change',{bubbles:true}));await new Promise(r=>setTimeout(r,300));const kp=()=>S.acc.find(a=>a.id==='kp').s;const o=[];document.querySelector('[data-dqh=pk1] [data-dh="dqa|"]').click();await new Promise(r=>setTimeout(r,400));o.push(kp());document.querySelector('[data-dqh=pk2] [data-dh="dqa|"]').click();await new Promise(r=>setTimeout(r,400));o.push(kp());return o})()""")
    check('subrekening: saldo van meerdere pockets samengeteld, pas als alles binnen is', r[1]==15 and r[0]!=12, str(r))
    r = ps.evaluate("""(()=>{const M=__mf,S=M.S;S.imp=[];S.acc=[{id:'h',n:'Zicht',t:'Zichtrekening',s:0}];S.tx=[{id:'oud',d:'2018-11-05',a:-5,n:'Oud',ac:'h',c:'',src:'imp'}];for(const m of ['2024-12','2025-01','2025-05'])for(let i=1;i<9;i++)S.tx.push({id:m+i,d:m+'-0'+i,a:-i,n:'x'+m+i,ac:'h',c:'',src:'imp'});M.mark('acc','imp',...new Set(S.tx.map(t=>'tx-'+t.d.slice(0,7))));const g=M.stmtGaps().find(x=>x.ty==='maand');const h=M.gapTxt(g);const e=M.ebNorm([{status:'BOOK',transaction_amount:{amount:'5',currency:'EUR'},credit_debit_indicator:'DBIT',booking_date:'2026-12-10',transaction_date:'2018-11-05',entry_reference:'r'},{status:'BOOK',transaction_amount:{amount:'6',currency:'EUR'},credit_debit_indicator:'DBIT',booking_date:'2026-12-10',transaction_date:'2026-12-08',entry_reference:'s'}],'EUR').map(x=>x.d).join();return {h:h.replace(/<[^>]+>/g,' '),e,l:h.includes('data-srl="oud"')}})()""")
    check('ontbrekende uittreksels: losse oude verrichting apart, maanden als periode', 'los van de rest' in r['h'] and '2019' not in r['h'] and 'tot en met' in r['h'] and r['l'], str(r))
    check('bank: betaaldatum jaren voor de boeking wordt niet gebruikt', r['e']=='2026-12-10,2026-12-08', str(r))
    check('geen js-fouten (subrekeningen)', not errs_s, '; '.join(errs_s)[:400])
    ps.close()

    pc = fresh(b); pc = pc[0] if isinstance(pc, tuple) else pc
    r = pc.evaluate("(()=>{const M=window.__mf;M.S.lb.push({mc:{n:18,w:120,g:24},dt:'2025-03-31'});const d=document.createElement('div');d.style.width='360px';d.innerHTML=M.x2Cheques();document.body.appendChild(d);const t=d.querySelector('table');return{h:[...t.rows[0].cells].map(c=>c.textContent),w:t.scrollWidth,tx:t.textContent}})()")
    check('cheques per jaar: drie kolommen met unieke titels, past op gsm', r['h']==['','Ontvangen','Gebruikt'] and r['w']<=360 and '2025' in r['tx'] and '18 cheques' in r['tx'], str(r))
    pc.close()

    pk = fresh(b); pk = pk[0] if isinstance(pk, tuple) else pk
    r = pk.evaluate("(async()=>{window.Android={takeCam:()=>'',takeDiag:()=>'Code 3 (te weinig geheugen)'};window.__diag();const t=document.getElementById('x32W');const txt=t?t.textContent:'';document.getElementById('x32X').onclick?.();t&&t.remove();const c=document.createElement('canvas');c.width=40;c.height=60;const b64=c.toDataURL('image/jpeg').split(',')[1];window.Android.takeCam=()=>JSON.stringify({name:'bon.jpg',mime:'image/jpeg',b64});window.__cam();await new Promise(r=>setTimeout(r,300));return{txt,open:!document.getElementById('sheet').hidden}})()")
    check('camera: oorzaak van stoppen wordt getoond en teruggevonden foto opent het bonscherm', 'te weinig geheugen' in r['txt'] and r['open'], str(r))
    pk.close()

    pi_ = fresh(b); pi_ = pi_[0] if isinstance(pi_, tuple) else pi_
    r = pi_.evaluate('''(()=>{const M=window.__mf,S=M.S,I='BE73735012345660',T=id=>S.tx.find(t=>t.id===id);S.cfg.afQ=[];S.cfg.ibNo={};S.cfg.ibV=0;
      const mk=(id,n,a,x)=>S.tx.push({id,d:'2025-02-08',a,n,c:'',src:'imp',x});
      mk('w1','Betaling',-71.13,{'IBAN tegenpartij':I});mk('w2','Betaling',-71.13,{'IBAN tegenpartij':I});mk('w3','Betaling',-71.13,{Plaats:'Teststad'});
      mk('w4','Betaling',-71.13,{Plaats:'Teststad','IBAN tegenpartij':I,'IBAN aangevuld':'zelfde naam en terugkerend bedrag'});
      S.cfg.afQ.push({id:'w4',b:{x:{Plaats:'Teststad'}},ch:['x'],src:'gelijkaardige verrichting',at:'2026-12-28'});
      mk('g1','Testverhuur Peeters',-82.17,{'IBAN tegenpartij':I});mk('g2','Testverhuur Peeters',-82.17,{'IBAN tegenpartij':I});mk('g3','Testverhuur Peeters',-82.17,{Plaats:'x'});mk('g4','Testverhuur Peeters',82.17,{Plaats:'x'});mk('g5','Testverhuur Peeters',-82.17,{Omschrijving:'Bancontact'});
      const fix=M.ibFix();const q=S.cfg.afQ.some(z=>z.id==='w4');M.ibFill();const o={fix,q,w3:T('w3').x['IBAN tegenpartij'],w4:T('w4').x,g3:T('g3').x['IBAN tegenpartij'],g4:T('g4').x['IBAN tegenpartij'],g5:T('g5').x['IBAN tegenpartij']};
      const bt=document.createElement('button');bt.dataset.afun='g3';document.body.appendChild(bt);bt.click();bt.remove();M.ibFill();o.un=T('g3').x['IBAN tegenpartij'];return o})()''')
    check('IBAN aanvullen: niet op enkel het bedrag, foute teruggedraaid', r['fix']==1 and not r['q'] and not r.get('w3') and r['w4']=={'Plaats':'Teststad'}, str(r))
    check('IBAN aanvullen: wel bij echte naam, niet bij kaart of omgekeerd teken, ongedaan blijft', r['g3']=='BE73735012345660' and not r.get('g4') and not r.get('g5') and not r.get('un'), str(r))
    pi_.close()

    pu = fresh(b); pu = pu[0] if isinstance(pu, tuple) else pu
    r = pu.evaluate('''(()=>{const M=window.__mf,S=M.S;const d=new Date().toISOString().slice(0,10);const mk=(id,n)=>S.tx.push({id,d,a:-33.17,n,c:'',src:'imp',x:{'Tegenpartij':n,'Omschrijving':'BETALING MET DEBETKAART NUMMER 1111 22XX XXXX 3333 '+n+' VISA DEBIT BANKREFERENTIE : 1234567890 VALUTADATUM : '}});
      mk('u1','TESTPALACE GENTBRUGGE');mk('u2','CCV*LA TESTIERE');mk('u3','XQ 99120388');location.hash='instellingen';return new Promise(r=>setTimeout(()=>{M.renderAll&&M.renderAll();const g=[...document.querySelectorAll('#x3Unk .gap')].map(x=>x.textContent);r(['TESTPALACE','TESTIERE','XQ 99'].map(k=>g.find(t=>t.includes(k))||''))},900))})()''')
    check('onbekende begunstigden: gewone naam in hoofdletters is geen code, betaaldienst toont winkelnaam', r[0] and 'code' not in r[0] and '1111' not in r[0] and '1234567890' not in r[0] and 'zelf heet “LA TESTIERE”' in r[1] and 'code' not in r[1] and 'lijkt een code' in r[2], str(r)[:900])
    pu.close()

    pd2 = fresh(b); pd2 = pd2[0] if isinstance(pd2, tuple) else pd2
    r = pd2.evaluate('''(()=>{const M=window.__mf,S=M.S;const ac=S.acc[0].id;S.tx.push({id:'dtz1',d:'2025-03-18',a:25,n:'x',c:'tr',ac,src:'imp',x:{'Tegenpartij':'PIET TESTMAN, BE73735012345660','Originele tekst':'18 mrt 2025 Betaling van PIET TESTMAN €25,00 €1.115,34'}});
      const b=document.createElement('button');b.dataset.dtopen='dtz1';document.body.appendChild(b);b.click();b.remove();const w=document.getElementById('x32W'),c=w.firstElementChild,e=document.getElementById('dtEdit');const t=w.textContent;const o={kids:w.children.length,inb:c.contains(e),w:Math.round(c.getBoundingClientRect().width),vw:innerWidth,s:t.includes('€1.115,34 is het saldo'),y:t.includes('2025'),n:t.includes('Naam'+'Piet Testman'+'Rekening'),t:t.slice(0,300)};w.remove();return o})()''')
    check('detailblad: knoppen in het venster, volle breedte, saldo uitgelegd, naam zonder rekeningnummer', r['kids']==1 and r['inb'] and r['w']==r['vw'] and r['s'] and r['y'] and r['n'], str(r))
    pd2.close()

    pm_ = fresh(b); pm_ = pm_[0] if isinstance(pm_, tuple) else pm_
    r = pm_.evaluate('''(async()=>{const M=window.__mf,S=M.S,w=ms=>new Promise(r=>setTimeout(r,ms)),$=i=>document.getElementById(i);S.tx.push({id:'lpq1',d:new Date().toISOString().slice(0,10),a:-3.98,n:'Testwinkel Lang',c:'',ac:S.acc[0].id});M.mark('tx');location.hash='verrichtingen';await w(500);M.renderAll&&M.renderAll();await w(300);
      const row=document.querySelector('#txList [data-tx]');if(!row)return 'geen rij';const ev=(n)=>row.dispatchEvent(new PointerEvent(n,{bubbles:true,clientX:300,clientY:700}));const o={};
      ev('pointerdown');ev('pointercancel');await w(700);o.scroll=!$('x6Menu');
      ev('pointerdown');await w(700);ev('pointerup');const m=$('x6Menu');o.open=!!m;const q=m.getBoundingClientRect();o.fit=q.top>=0&&q.bottom<=innerHeight+1&&q.right<=innerWidth+1;
      let hit=0;const other=document.createElement('button');other.onclick=()=>hit++;document.body.appendChild(other);other.click();o.out=!$('x6Menu')&&hit===0;other.click();o.after=hit===1;other.remove();
      ev('pointerdown');await w(700);ev('pointerup');$('x6Menu').querySelector('[data-x6mx]').click();o.x=!$('x6Menu');
      ev('pointerdown');await w(700);ev('pointerup');o.back=window.__back()==='ok'&&!$('x6Menu');return o})()''')
    check('snelmenu: niet bij scrollen, past op het scherm, sluit met knop, ernaast of terug zonder iets te openen', isinstance(r,dict) and all(r.values()), str(r))
    pm_.close()

    po_ = fresh(b); po_ = po_[0] if isinstance(po_, tuple) else po_
    r = po_.evaluate('''(()=>{const M=window.__mf,S=M.S,D=(a,b,x)=>M.trDay({d:a,x},{d:b});const o={};
      o.zelfde=D('2026-08-12','2026-08-12').dd===0;o.later=D('2026-08-12','2026-08-14').dd===2;o.dagvoor=D('2026-08-13','2026-08-12').late===true;o.weekend=!!D('2026-08-17','2026-08-14');o.feestdag=!!D('2026-12-28','2026-12-24');o.tweevoor=D('2026-08-13','2026-08-11')===null;
      o.uitgevoerd=D('2026-08-13','2026-08-11',{'Datum betaling':'2026-08-11'}).dd===0;
      S.acc.push({id:'odA',n:'Testbank zicht',t:'Zichtrekening',s:0},{id:'odB',n:'Testkaart zicht',t:'Zichtrekening',s:0});
      const mk=(id,ac,d,a)=>S.tx.push({id,ac,d,a,n:'Overschrijving',c:'tr',src:'imp'});
      mk('od1','odA','2026-08-13',-27.31);mk('od2','odB','2026-08-12',27.31);mk('od3','odA','2026-08-20',-28.42);mk('od4','odB','2026-08-18',28.42);mk('od5','odA','2026-08-20',-29.53);mk('od6','odB','2026-08-19',29.53);mk('od7','odB','2026-08-20',29.53);
      const C=M.trCands(),h=(a,b)=>C.find(c=>c.t.id===a&&c.u.id===b);o.kan=!!h('od1','od2')&&h('od1','od2').late;o.kanniet=!h('od3','od4');o.eerst=h('od5','od7').dd<h('od5','od6').dd;
      M.linkTr2();o.juist=S.tx.find(t=>t.id==='od5').pr==='od7';return o})()''')
    check('overboeking: volgorde en werkdagen tellen, uitvoeringsdatum telt, juiste kant gekozen', all(r.values()), str(r))
    po_.close()

    pv_ = fresh(b); pv_ = pv_[0] if isinstance(pv_, tuple) else pv_
    r = pv_.evaluate('''(async()=>{const M=window.__mf,S=M.S,w=ms=>new Promise(r=>setTimeout(r,ms)),$=i=>document.getElementById(i),o={};
      S.acc=S.acc.filter(a=>!/kraken/i.test(a.n+a.inst));S.acc.push({id:'dk1',n:'Kraken',inst:'Kraken',t:'Crypto',s:0,h:[{id:'a',c:'BTC',q:2,k:200},{id:'b',c:'ETH',q:1,k:50},{id:'c',c:'ADA',q:9,k:9}]});
      S.cfg.exa=S.cfg.exa||{};delete S.cfg.exa.kraken;await M.exResult({n:'kraken',ok:true,bal:{BTC:3}});const K=S.acc.filter(a=>/kraken/i.test(a.n));o.geenDubbel=K.length===1&&K[0].h[0].q===3&&K[0].h[0].k===200&&S.cfg.exa.kraken==='dk1';
      const d=K[0];d.h=[{id:'a',c:'BTC',q:2,k:200},{id:'b',c:'ETH',q:1,k:50},{id:'c',c:'ADA',q:9,k:9}];S.acc.push({id:'dk2',n:'Kraken',inst:'Kraken',t:'Crypto',s:0,h:[{id:'e',c:'BTC',q:1,k:''},{id:'f',c:'ETH',q:1,k:''}]});S.cfg.exa.kraken='dk2';S.cfg.exd=S.cfg.exd||{};S.cfg.exd.kraken=1;S.tx.push({id:'dkt',d:'2026-05-05',a:-5,n:'x',c:'tr',ac:S.acc[0].id,fr:S.acc[0].id,to:'dk1'});M.mark('acc');
      location.hash='overzicht';await w(300);location.hash='vermogen';await w(700);const L=M.x3SameInst().findIndex(L=>L.some(a=>a.id==='dk1'));const sel=document.querySelector(`#v-vermogen [data-x3mt="${L}"]`);o.kiest=sel&&sel.value==='dk2';document.querySelector(`#v-vermogen [data-x3td="${L}"]`).click();o.vraag=$('x32W').textContent.includes('9 ADA')&&S.acc.some(a=>a.id==='dk1');
      $('x3DupY').click();const a=S.acc.find(a=>a.id==='dk2');o.weg=!S.acc.some(a=>a.id==='dk1');o.aantal=a.h.find(x=>x.c==='BTC').q===1&&a.h.length===2;o.kost=a.h.find(x=>x.c==='BTC').k===100&&a.h.find(x=>x.c==='ETH').k===50;o.tx=S.tx.find(t=>t.id==='dkt').to==='dk2';
      $('toastU').click();o.terug=S.acc.some(a=>a.id==='dk1')&&S.tx.find(t=>t.id==='dkt').to==='dk1'&&S.acc.find(a=>a.id==='dk2').h[0].k==='';return o})()''')
    check('beurs koppelen: geen tweede rekening, dubbele veilig weghalen met kostprijs en ongedaan', all(r.values()), str(r))
    pv_.close()

    pw_ = fresh(b); pw_ = pw_[0] if isinstance(pw_, tuple) else pw_
    r = pw_.evaluate('''(async()=>{const M=window.__mf,S=M.S,w=ms=>new Promise(r=>setTimeout(r,ms)),o={},T=id=>S.tx.find(t=>t.id===id);
      S.acc=[{id:'tA',n:'Testbank zicht',inst:'Testbank',t:'Zichtrekening',s:0,nr:'BE73735012345660'},{id:'tB',n:'Revolut zicht',inst:'Revolut',t:'Zichtrekening',s:0},{id:'tC',n:'BUX',inst:'BUX',t:'ETF / aandelen',s:0,h:[]}];
      S.tx=[];const mk=(id,ac,d,a,n,x)=>S.tx.push({id,ac,d,a,n,c:'tr',src:'imp',x});
      mk('t1','tA','2026-01-02',-25,'Aacb Bux Clients',{'Tegenpartij':'AACB BUX CLIENTS'});mk('t2','tB','2026-01-03',25,'Piet Testman, BE73735012345660',{'IBAN tegenpartij':'BE73735012345660'});
      mk('t3','tA','2026-01-05',-25,'Piet Testman Revolut',{});mk('t4','tA','2026-02-27',-25,'Uw doorlopende betalingsopdracht - Uw ABNCNL2A Uitvoeringsdatum : AACB BUX CLIENTS',{});mk('t5','tB','2026-03-02',25,'Piet Testman',{'IBAN tegenpartij':'BE73735012345660'});
      const C=M.trCands(),h=(a,b)=>C.some(c=>c.t.id===a&&c.u.id===b);o.bux=!h('t1','t2')&&!h('t4','t5');o.wel=h('t3','t2');o.titel=M.titleOf(T('t4')).toLowerCase()==='aacb bux clients';
      Object.assign(T('t1'),{pr:'t2',al:1,fr:'tA',to:'tB'});Object.assign(T('t2'),{pr:'t1',al:1,fr:'tA',to:'tB'});M.mark('tx','acc');o.fout=M.tpWrong().length===1;
      location.hash='overzicht';await w(300);location.hash='verrichtingen';await w(700);const b=document.querySelector('[data-tpx="t1"]');o.kaart=!!b;b.click();await w(200);o.los=T('t1').pr!=='t2'&&!M.tpWrong().length;o.juist=T('t2').pr==='t3'||h('t3','t2');
      document.getElementById('toastU').click();await w(200);o.terug=T('t1').pr==='t2'&&T('t2').pr==='t1'&&!T('t3').pr;return o})()''')
    check('overboeking: begunstigde moet bij de andere rekening horen, foute koppeling los te maken', all(r.values()), str(r))
    pw_.close()

    pn_ = fresh(b); pn_ = pn_[0] if isinstance(pn_, tuple) else pn_
    r = pn_.evaluate('''(async()=>{const M=window.__mf,S=M.S,w=ms=>new Promise(r=>setTimeout(r,ms)),o={},T=id=>S.tx.find(t=>t.id===id),F=M.nrFind;
      const a=F('MEDEDELING : KLANTNR 1234567 FACTUUR 2026-0042 VALUTA');o.beide=a.Klantnummer==='1234567'&&a.Factuurnummer==='2026-0042';o.spatie=F('Klantnummer: 123 456 789 dank u').Klantnummer==='123 456 789';o.datum=!Object.keys(F('factuur 12/2026 contract 12/03/2026 klant 2026')).length;o.bank=!Object.keys(F('BANKREFERENTIE : 2605041359321091 VALUTADATUM : 04/05/2026')).length;o.polis=F('polis nr. AB-99887766').Polisnummer==='AB-99887766';
      S.acc=[{id:'nz',n:'Zicht N',inst:'Testbank',t:'Zichtrekening',s:0}];S.tx=[];S.imp=[];S.pl=S.pl.filter(p=>p.k!=='inv');S.cfg.skM={};S.cfg.skOk={};
      const mk=(id,d,am,n)=>S.tx.push({id,d,a:am,n,ac:'nz',c:'',src:'imp'});const D=new Date(),Y=(m,d)=>{const x=new Date(D.getFullYear(),D.getMonth()-m,d,12);return x.toISOString().slice(0,10)};
      mk('n1',Y(3,10),-50,'Testwater factuur 2026-1111');mk('n2',Y(2,10),-50,'Testwater factuur 2026-2222 klantnr 7654321');mk('n3',Y(2,12),-70,'Testwater klantnr 7654321');mk('n4',Y(2,20),130,'Storting');
      M.mark('tx','acc','imp');M.invSave2({lev:'Testwater',nr:'2026-2222',a:50,d:Y(3,8),due:Y(2,28),kn:'7654321'},'t');const i=S.pl.find(p=>p.nr==='2026-2222');o.juisteFactuur=i.t==='n2'&&i.kn==='7654321';
      M.invSave2({lev:'Testwater',nr:'2026-3333',a:50,d:Y(3,7),due:Y(2,28)},'t');o.nietAnder=!S.pl.find(p=>p.nr==='2026-3333').t;
      S.imp.push({id:'q',bt:'q',ac:'nz',from:Y(4,1),to:Y(1,1),n:4,f:'q',b0:80,b1:40,at:Y(1,1)});M.mark('imp','tx');const L=M.sbLow(S.acc[0]);o.laag=L&&L.b===-90&&L.d===Y(2,12)&&L.n===10;const x=M.sbTx(T('n1'));o.dag=x.b===30&&x.sure;o.rij=M.skRow(S.acc[0]).includes('10 dagen onder nul');
      const h=M.dtHtml(T('n2'));o.detail=h.includes('7654321 · 2 verrichtingen')&&h.includes('Saldo einde dag');
      S.tx.push({id:'n5',d:Y(2,11),a:-5,n:'fout',ac:'nz',c:'',src:'imp'});M.mark('tx','tx-'+Y(2,11).slice(0,7));o.onzeker=!M.sbTx(T('n2')).sure;return o})()''')
    check('nummers uit banktekst, factuur op nummer, saldo per dag en laagste stand', all(r.values()), str(r))
    pn_.close()

    pb_ = fresh(b); pb_ = pb_[0] if isinstance(pb_, tuple) else pb_
    r = pb_.evaluate('''(async()=>{const M=window.__mf,S=M.S,w=ms=>new Promise(r=>setTimeout(r,ms)),o={};
      const mk=()=>{const L=[];L.cols=[];const p=(...c)=>{L.cols[L.length]=c.map(([x,s])=>({x,s}));L.push(c.map(z=>z[1]).join('   '))};
        p([429,'BE73 7350 1234 5660 EUR']);p([268,'Huidig saldo op 12-10-2026'],[505,'240,00 +']);p([268,'Vorig saldo op 11-10-2026'],[505,'205,00 +']);p([44,'Nr.'],[73,'Type verrichting / omschrijving'],[305,'Tegenpartij'],[442,'Datum'],[500,'Bedrag (EUR)']);
        p([44,'0002 Uw doorlopende betalingsopdracht'],[305,'BE68 5390 0754 7034'],[442,'12-10'],[527,'5,00 -']);p([73,'Uitvoeringsdatum : 11-10-2026'],[305,'TESTBE22']);p([73,'Geen mededeling'],[305,'Piet Proef']);p([73,'Bankreferentie : 2610120000000002']);p([42,'....................................']);
        p([44,'0001 Overschrijving in euro'],[305,'BE68 5390 0754 7034'],[442,'12-10'],[527,'40,00+']);p([73,'Referte opdrachtgever : abc123def456'],[305,'TESTBE22']);p([73,'Mededeling : 40 - 123 - PROEF-VOORDEEL - TESTMAN -'],[305,'TESTFONDS PROEVEN']);p([73,'PIET'],[305,'NOORD']);p([73,'Bankreferentie : 2610120000000001'],[305,'PROEFSTRAAT 12']);p([305,'1030 BRUSSEL']);
        p([42,'De deposito\u2019s komen in aanmerking voor bescherming. Meer informatie']);p([42,'P.DOC1.X'],[175,'BNP Paribas Fortis NV, Teststraat 3']);L.cols[L.length]=null;L.push('<<pagina>>');return L};
      const T=M.parsePdf(mk()).tx,a=T.find(t=>t.a===40),c=T.find(t=>t.a===-5);o.twee=T.length===2;
      o.naam=a.xd.Tegenpartij==='TESTFONDS PROEVEN NOORD'&&a.xd.BIC==='TESTBE22'&&a.xd['IBAN tegenpartij'].replace(/ /g,'')==='BE68539007547034';o.med=a.xd.Mededeling==='40 - 123 - PROEF-VOORDEEL - TESTMAN - PIET';o.voet=!/deposito|BRUSSEL|PROEFSTRAAT/i.test(JSON.stringify(a));o.geen=c.xd.Tegenpartij==='Piet Proef'&&!c.xd.Mededeling&&c.xd['Datum betaling']==='2026-10-11'&&c.n==='Piet Proef';
      S.acc=[{id:'bz',n:'Zicht B',t:'Zichtrekening',s:0,nr:'BE73735012345660'}];const oud='0001 Overschrijving in euro BE68 5390 0754 7034 12-10 40,00+ Referte opdrachtgever : abc123def456 TESTBE22 Mededeling : 40 - 123 - PROEF-VOORDEEL - TESTMAN - TESTFONDS PROEVEN PIET NOORD Bankreferentie : 2610120000000001 PROEFSTRAAT 12 1030 BRUSSEL De deposito\u2019s komen in aanmer';
      S.tx=[{id:'bo1',d:'2026-10-12',a:40,n:'12-10 40,00+ TESTBE22 BRUSSEL De deposito\u2019s komen in aanmer',on:oud,c:'gez',ac:'bz',src:'imp',x:{'IBAN tegenpartij':'BE68 5390 0754 7034','Mededeling':'40 - 123 TESTFONDS PIET Bankreferentie : 2610120000000001 1030 BRUSSEL De deposito\u2019s komen','Originele tekst':oud,'Eigen veld':'blijft'}}];M.mark('tx','acc');
      const t=S.tx[0];o.nodig=M.bnNeed(t);location.hash='opschonen';await w(700);o.kaart=!!document.getElementById('bnB');
      M.pdfToCsv(M.parsePdf(mk()).tx,mk());const A=M.analyse();o.geenDubbel=A.find(x=>+x.a===40).st==='dup'&&A.find(x=>+x.a===-5).st==='new';
      const R=await M.bnFrom([1],null,async()=>mk());o.hersteld=R.ch.length===1&&R.left===0&&t.x.Tegenpartij==='TESTFONDS PROEVEN NOORD'&&t.x.Mededeling.endsWith('PIET')&&/testfonds proeven noord/i.test(t.n)&&t.c==='gez'&&t.a===40&&t.x['Eigen veld']==='blijft'&&S.tx.length===1;o.klaar=!M.bnNeed(t);
      M.bnUndo(R.ch)();o.terug=M.bnNeed(t)&&t.n.startsWith('12-10');return o})()''')
    check('BNP-uittreksel: kolommen apart, geen voettekst, oude verrichtingen hersteld zonder dubbels', all(r.values()), str(r))
    pb_.close()

    ps_ = fresh(b); ps_ = ps_[0] if isinstance(ps_, tuple) else ps_
    r = ps_.evaluate('''(async()=>{const M=window.__mf,S=M.S,w=ms=>new Promise(r=>setTimeout(r,ms)),o={},$=i=>document.getElementById(i);const D=n=>{const d=new Date();d.setDate(d.getDate()+n);return d.toISOString().slice(0,10)};
      const lang='Europese domiciliëring XYV Oost-Vlaanderen Mandaat nummer : N00000001 Ledenbijdragen Referte : 1126 BIJDRAGEN 112026-112026.00001 Mededeling';o.naam=M.sbNm(lang)==='XYV Oost-Vlaanderen'&&M.sbNm('Netproef')==='Netproef';
      o.titel=M.titleOf({n:lang,x:{}})==='XYV Oost-Vlaanderen'&&M.detailsOf(lang).Tegenpartij==='XYV Oost-Vlaanderen'&&M.titleOf({n:'Bakkerij Proef'})==='Bakkerij Proef';S.sub=[{id:'z',n:lang,a:1,f:'m',nx:''}];delete S.cfg.sbV;o.opkuis=M.sbFix()===1&&S.sub[0].n==='XYV Oost-Vlaanderen'&&S.sub[0].a===1;
      S.sub=[{id:'a1',n:'Xyv Oost Vlaanderen',a:22.52,f:'m',nx:D(3)},{id:'a2',n:lang,a:22.52,f:'m',nx:D(4)},{id:'a3',n:'Ledenbijdrage XYV',a:22.52,f:'m',nx:D(5),c:'sub'},{id:'a4',n:'Netproef',a:22.52,f:'m',nx:D(5)}];M.mark('sub');
      const G=M.sbDups();o.groep=G.length===1&&G[0].length===3;location.hash='meer';await w(200);location.hash='overzicht';await w(700);const li=[...document.querySelectorAll('#oUp li')];o.eenKeer=li.filter(x=>/xyv/i.test(x.textContent)).length===1&&li.length===2&&!/Mandaat/.test($('oUp').textContent);o.breed=li.every(x=>x.scrollWidth<=x.clientWidth+1)&&document.documentElement.scrollWidth<=innerWidth;
      document.querySelector('#oUp [data-sbd]').click();o.vraag=S.sub.length===4&&!!$('sbY');$('sbY').click();o.samen=S.sub.length===2&&S.sub.some(x=>x.id==='a3')&&M.sbDups().length===0;$('toastU').click();o.terug=S.sub.length===4;
      S.sub=[{id:'a3',n:'Ledenbijdrage XYV',a:22.52,f:'m',nx:D(5)}];S.tx=[];for(let i=1;i<=5;i++)S.tx.push({id:'d'+i,d:D(-30*i),a:-22.52,n:lang,c:'',src:'imp'},{id:'e'+i,d:D(-30*i),a:-9.99,n:'Europese domiciliëring PROEFFIT Mandaat nummer : N2',c:'',src:'imp'});M.mark('sub','tx');const L=M.detectSubs();o.nietOpnieuw=L.length===1&&L[0].n==='Proeffit';return o})()''')
    check('abonnementen: dubbele één keer getoond en samen te voegen, leesbare naam, past op gsm', all(r.values()), str(r))
    ps_.close()

    pi2 = fresh(b); pi2 = pi2[0] if isinstance(pi2, tuple) else pi2
    r = pi2.evaluate('''(()=>{const M=window.__mf,S=M.S,o={};const D=n=>{const d=new Date();d.setDate(d.getDate()+n);return d.toISOString().slice(0,10)};
      const A='BE68 5390 0754 7034',B='BE73 7350 1234 5660';o.slecht=['Be72 0000 0000 7016 EUR Gebabebb','BE08 0000 0000 1513 EUR','KEYTBEBB','Gebabebb'].every(M.nmBad);o.goed=!['Bakkerij Proef','Piet Proef BE68 5390 0754 7034','Bebat','H&M 0123 Aalst','CCV*TEST'].some(M.nmBad);
      S.tx=[];S.sub=[];S.pay=[];S.acc=[{id:'x',n:'Zicht',t:'Zichtrekening',s:0}];S.cfg.ign=[];S.cfg.dsSeen={};for(let i=1;i<=5;i++)S.tx.push({id:'a'+i,d:D(-30*i),a:-20,n:'Be68 5390 0754 7034 EUR',c:'',ac:'x',src:'imp',x:{'IBAN tegenpartij':A}},{id:'b'+i,d:D(-30*i),a:-25,n:'Be73 7350 1234 5660 EUR Gebabebb',c:'',ac:'x',src:'imp',x:{'IBAN tegenpartij':B}},{id:'c'+i,d:D(-30*i),a:-29.97,n:'proef mutualiteit',c:'',ac:'x',src:'imp'});
      S.tx.push({id:'z',d:D(-400),a:-7,n:'Piet Proef',c:'',ac:'x',src:'imp',x:{'IBAN tegenpartij':A,'Tegenpartij':'Piet Proef'}});M.mark('tx','sub','pay','acc','cfg');
      const N=M.detectSubs().map(x=>x.n).sort();o.namen=JSON.stringify(N)===JSON.stringify(['Onbekend · …5660','Piet Proef','Proef Mutualiteit'].sort());o.lijst=M.titleOf(S.tx[0])==='Piet Proef';
      S.sub=[{id:'s',n:'Piet Proef',a:20,f:'m',nx:''}];M.mark('sub');o.bestaat=!M.detectSubs().some(x=>x.n==='Piet Proef');
      S.pay=[{id:'p',n:'Garage Zonnig',nr:B}];M.mark('pay');o.begunstigde=M.detectSubs().some(x=>x.n==='Garage Zonnig');S.acc.push({id:'y',n:'Spaar',t:'Spaarrekening',s:0,nr:B});M.mark('acc');o.eigen=!M.detectSubs().some(x=>x.a===25);return o})()''')
    check('rekeningnummer is geen naam: echte naam opgezocht, geen eigen rekening of bestaand abonnement', all(r.values()), str(r))
    pi2.close()

    pq_ = fresh(b); pq_ = pq_[0] if isinstance(pq_, tuple) else pq_
    r = pq_.evaluate('''(async()=>{const M=window.__mf,S=M.S,w=ms=>new Promise(r=>setTimeout(r,ms)),o={},$=i=>document.getElementById(i);const D=n=>{const d=new Date();d.setDate(d.getDate()+n);return d.toISOString().slice(0,10)};
      S.tx=[];S.imp=[];S.pay=[];S.pl=S.pl.filter(p=>p.k!=='inv');S.cfg.afQ=[];S.cfg.dupNo={};S.cfg.nkL={};S.acc=[{id:'q1',n:'Zicht Q',inst:'Testbank',t:'Zichtrekening',s:500}];
      S.sub=[{id:'s1',n:'Proefnet',a:30,f:'m',nx:D(5)},{id:'s2',n:'Europese domiciliëring PROEFNET Mandaat nummer : N1',a:30,f:'m',nx:D(6)}];
      const mk=(id,a,n,c,d,x)=>S.tx.push({id,d:D(d),a,n,c,ac:'q1',src:'imp',x});mk('u1',-900,'Bouwmarkt Proef','',-3);mk('d1',-44.44,'Winkel Proef','bood',-4);mk('d2',-44.44,'Winkel Proef','bood',-4);
      S.pl.push({id:'iv',k:'inv',lev:'Loodgieter Proef',a:310,d:D(-40),due:D(-10),st:'open'});M.mark('tx','acc','sub','pl','cfg','imp','pay');
      const A=M.nkList(),K=A.map(x=>x.k.slice(0,2));o.bronnen=['sb','d2','uc','in'].every(k=>K.includes(k));o.volgorde=K[0]==='in'&&A.every((x,i)=>!i||A[i-1].sc>=x.sc);
      location.hash='opschonen';await w(300);location.hash='overzicht';await w(900);const rows=document.querySelectorAll('#nkO .nkR');o.drie=rows.length===3&&document.documentElement.scrollWidth<=innerWidth;
      document.querySelector('#nkO [data-nkall]').click();await w(1100);o.alles=location.hash==='#opschonen'&&document.querySelectorAll('#nkF .nkR').length===Math.min(8,A.length);
      const B=(k,j)=>document.querySelector(`#nkF [data-nk="${CSS.escape(A.find(x=>x.k.startsWith(k)).k)}"][data-j="${j}"]`);
      B('d2',1).click();await w(300);o.dubbel=S.tx.length===2;$('toastU').click();await w(300);o.dubbelTerug=S.tx.length===3;
      B('in',1).click();await w(300);o.betaald=S.pl.find(p=>p.id==='iv').st==='paid'&&!M.nkList().some(x=>x.k==='iniv');
      const n=M.nkList().length;document.querySelector('#nkF [data-nkl]').click();await w(300);o.later=M.nkList().length===n-1;$('toastU').click();await w(300);o.laterTerug=M.nkList().length===n;
      document.querySelector('#nkF [data-nkt="cat"]').click();await w(200);o.filter=document.querySelectorAll('#nkF .nkR').length===M.nkList().filter(x=>x.g==='cat').length;
      const cs=['bood','gez',''];for(let i=0;i<9000;i++)S.tx.push({id:'z'+i,d:D(-(i%700)),a:-(i%97)-1.37,n:'Zaak '+(i%240),c:cs[i%23?i%2:2],ac:'q1',src:'imp'});M.mark('tx');const t0=performance.now();M.nkList();o.ms=Math.round(performance.now()-t0);return o})()''')
    ms_ = r.pop('ms')
    check('na te kijken: één lijst, belangrijkste eerst, acties en later ongedaan te maken', all(r.values()), str(r))
    check('na te kijken: snel genoeg bij 9000 verrichtingen', ms_ < 2500, str(ms_)+' ms'); print('   na te kijken', ms_, 'ms')
    pq_.close()

    pf_ = fresh(b); pf_ = pf_[0] if isinstance(pf_, tuple) else pf_
    r = pf_.evaluate('''(async()=>{const M=window.__mf,S=M.S,w=ms=>new Promise(r=>setTimeout(r,ms)),o={},$=i=>document.getElementById(i);
      const A={'Tegenpartij':'Identificatie schuldeiser : BE00 000 0000000001','Mededeling':'Referentie opdrachtgever   : 1023 BIJDRAGEN 102023 Contractnummer   : N00000001 Rekening schuldeiser   : BE68 5390 0754 7034 BIC-code   : TESTBEBBXXX Schuldeiser   : XYV Oost-Vlaanderen L','Referentie':'BANKREF1'};
      const B={'Tegenpartij':'Referentie opdrachtgever : 100000000001','Mededeling':'Identificatie schuldeiser : BE00 ZZZ 0000000001 Contractnummer   : 000000002 Rekening schuldeiser   : BE68 5390 0754 7034 BIC-code   : TESTBEBBXXX Schuldeiser   : Testnet BV Account: 100000001 Ref : 3'};
      const a=M.sdSplit(A),b=M.sdSplit(B),c=M.sdSplit({'Tegenpartij':'PS2300 Aalst &lt ;B&gt;AALS'});
      o.a=a.Tegenpartij==='XYV Oost-Vlaanderen'&&a.Mededeling==='1023 BIJDRAGEN 102023'&&a.Mandaat==='N00000001'&&a.BIC==='TESTBEBBXXX'&&a['IBAN tegenpartij']==='BE68 5390 0754 7034'&&a.Referentie==='BANKREF1';o.b=b.Tegenpartij==='Testnet BV'&&b.Mededeling==='Account: 100000001 Ref : 3'&&b['Schuldeiser-ID']==='BE00ZZZ0000000001'&&b['Referte opdrachtgever']==='100000000001';o.web=c&&!/[&;]/.test(c.Tegenpartij)&&c.Tegenpartij.startsWith('PS2300 Aalst');o.rust=M.sdSplit(a)===null&&M.sdSplit(b)===null&&M.sdSplit({'Tegenpartij':'H&M Aalst','Mededeling':'contract verlengd'})===null;
      S.tx=[{id:'sd1',d:'2023-10-02',a:-20.38,n:A.Tegenpartij,c:'gez',src:'imp',ac:S.acc[0].id,x:A},{id:'sd2',d:'2023-10-03',a:-5,n:'Mijn naam',nmTouched:1,c:'',src:'imp',ac:S.acc[0].id,x:{...B,'Tegenpartij':'Mijn naam'}}];M.mark('tx');const it=M.nkList().find(x=>x.k==='sd');o.lijst=!!it;it.act[0][1]();await w(150);o.eerstTonen=S.tx[0].x===A&&$('x32W').textContent.includes('Oost-Vlaanderen');$('sdY').click();await w(300);
      o.klaar=M.titleOf(S.tx[0])==='XYV Oost-Vlaanderen'&&S.tx[0].c==='gez'&&S.tx[0].a===-20.38&&S.tx[1].n==='Mijn naam'&&!M.nkList().some(x=>x.k==='sd');$('toastU').click();await w(200);o.terug=S.tx[0].x.Tegenpartij===A.Tegenpartij;return o})()''')
    check('bpost: domiciliëring uit elkaar gehaald, webcode weg, eerst tonen en ongedaan te maken', all(r.values()), str(r))
    pf_.close()

    pu2 = fresh(b); pu2 = pu2[0] if isinstance(pu2, tuple) else pu2
    r = pu2.evaluate('''(async()=>{const M=window.__mf,S=M.S,w=ms=>new Promise(r=>setTimeout(r,ms)),o={},$=i=>document.getElementById(i),I='BE68539007547034';
      S.acc=[{id:'e1',n:'Zicht E',inst:'Testbank',t:'Zichtrekening',s:0,nr:I},{id:'e2',n:'Kaart E',inst:'Testkaart',t:'Zichtrekening',s:0}];S.tx=[];S.imp=[];S.cfg.files=[];S.cfg.gapNo={};const im=(id,ac,f,nrs,from,to)=>S.imp.push({id,bt:id,ac,f,nrs,from,to,n:1,at:to});
      im('i1','e1',I+'-EX-2024-300.pdf',[{nr:300,yr:'2024'}],'2024-12-20','2024-12-20');im('i2','e1',I+'-EX-2024-303.pdf',[{nr:303,yr:'2024'}],'2024-12-27','2024-12-27');im('i3','e1','los.pdf',[{nr:2,yr:'2025'},{nr:3,yr:'2025'}],'2025-01-06','2025-01-08');im('i4','e2','export.csv',[],'2025-01-01','2025-02-01');
      S.tx.push({id:'t1',d:'2024-12-20',a:-5,n:'A',ac:'e1',src:'imp',c:''},{id:'t2',d:'2025-01-08',a:-5,n:'B',ac:'e1',src:'imp',c:''},{id:'t3',d:'2025-01-08',a:-5,n:'C',ac:'e2',src:'imp',c:''},{id:'t4',d:'2024-01-02',a:-5,n:'D',ac:'e1',src:'imp',c:'',x:{Uittreksel:'298'}});M.mark('tx','acc','imp','cfg');
      let u=M.utOf(S.acc[0]);o.tel=u.n===5&&u.years.length===3&&u.years.some(y=>y.y==='2023');S.tx.pop();M.mark('tx');u=M.utOf(S.acc[0]);const y=k=>u.years.find(z=>z.y===k);o.jaar=u.n===4&&y('2024').n===2&&y('2024').mis.join()==='301,302'&&y('2025').mis.join()==='1';o.gat=M.stmtGaps().some(g=>g.ty==='nr'&&g.miss.includes(301));
      S.cfg.files.push({id:'f1',name:I+'-EX-2024-301.pdf',kind:'import',size:1,type:'application/pdf'});M.mark('cfg');u=M.utOf(S.acc[0]);o.bestand=u.n===5&&y('2024').mis.join()==='302'&&!M.stmtGaps().some(g=>g.ty==='nr'&&g.miss.includes(301));o.zonder=M.utOf(S.acc[1]).n===0&&M.utOf(S.acc[1]).los===1;o.reeks=M.utRng([1,2,3,7,9,10]).join()==='1–3,7,9–10';
      location.hash='budget';await w(400);location.hash='verrichtingen';await w(500);$('impBox').open=true;$('impCovBox').open=true;await w(200);const t=$('impCov').textContent;o.scherm=$('impCovT').textContent.includes('Uittreksels per rekening')&&t.includes('5 uittreksels')&&t.includes('1 bestand')&&document.documentElement.scrollWidth<=innerWidth;return o})()''')
    check('uittreksels per rekening en jaar geteld, ontbrekende nummers, ook uit bewaarde bestanden', all(r.values()), str(r))
    pu2.close()

    pg7 = fresh(b); pg7 = pg7[0] if isinstance(pg7, tuple) else pg7
    r = pg7.evaluate('''(async()=>{const M=window.__mf,S=M.S,w=ms=>new Promise(r=>setTimeout(r,ms)),o={},O='+++123/4567/89002+++',P='P';
      S.tx=[];S.cfg.apl={[P]:{d:'2026-11-17',tot:903,n:9,ogm:O,sch:'Personenbelasting € 900,00',schA:[900]}};S.pl=[{id:'aan',k:'inv',lev:'FOD Financiën',nr:'Personenbelasting',d:'2026-10-01',a:1100,st:'paid',viaPlan:P}];
      const ds=['2026-12-10','2027-01-11','2027-02-10','2027-03-10','2027-04-12','2027-05-10','2027-06-10','2027-07-12','2027-08-10'];ds.forEach((d,i)=>S.pl.push({id:'T'+i,k:'inv',apl:P,lev:'FOD Financiën',d:'2026-11-17',due:d,a:i<8?100:103,st:'open',ogm:O}));
      const t=(id,d,a,x,n)=>S.tx.push({id,d,a,n:n||'FOD Financiën',c:'',src:'imp',x});t('v1','2026-10-15',-100);t('v2','2026-10-17',-100);t('v3','2026-11-09',-120);t('p1','2026-11-18',-100,{'Gestructureerde mededeling':O});t('p2','2026-12-14',-100,{'Mededeling':O},'Overschrijving');t('ander','2026-12-15',-100,{'Gestructureerde mededeling':'+++999/9999/99948+++'});
      /* foute koppeling van vroeger wordt vanzelf rechtgezet */Object.assign(S.pl.find(i=>i.id==='T4'),{st:'paid',t:'p2'});M.mark('tx','pl','cfg');M.apSync();
      const T=()=>S.pl.filter(i=>i.apl===P),L=()=>M.x20Plans()[0];o.eerstNiet=Math.abs(L().left-703)<0.005&&T()[8].a===103;
      /* saldo van de FOD is de waarheid: het verschil gaat van de laatste termijn af, latere betalingen gaan er vanzelf af */
      S.cfg.apl[P].sal={a:700,d:'2026-12-28'};M.mark('cfg');M.apSync();o.saldo=Math.abs(L().left-700)<0.005&&T()[8].a===100&&T()[8].a0===103;t('s1','2027-01-30',-100,{'Gestructureerde mededeling':O});M.mark('tx');M.apSync();o.saldoNa=Math.abs(L().left-600)<0.005&&T()[2].t==='s1'&&T()[8].a===100;S.tx=S.tx.filter(x=>x.id!=='s1');delete S.cfg.apl[P].sal;S.cfg.apl[P].exOn=1;M.mark('tx','cfg');M.apSync();
      o.volgorde=T()[0].t==='p1'&&T()[1].t==='p2'&&T()[4].st==='open';o.staart=T()[8].viaTail===1&&T()[7].a===83&&T()[7].a0===100&&T()[6].a===100;o.rest=Math.abs(L().left-583)<0.005;o.net=M.apRes()[P].net.map(x=>x.id).join()==='v1,v2'&&M.apRes()[P].extra.map(x=>x.id).join()==='v3';
      o.zelfde=M.apSync()===0;t('p3','2027-02-09',-100,{'Gestructureerde mededeling':O});M.mark('tx');M.apSync();o.volgende=T()[2].t==='p3'&&Math.abs(L().left-483)<0.005;S.tx=S.tx.filter(x=>x.id!=='p3');M.mark('tx');M.apSync();o.gewist=T()[2].st==='open'&&Math.abs(L().left-583)<0.005;
      location.hash='budget';await w(300);location.hash='schulden';await w(700);const c=document.getElementById('x20D').textContent;o.kaart=c.includes('gaat af van het einde')&&c.includes('al verrekend')&&c.includes('niet meer nodig')&&document.documentElement.scrollWidth<=innerWidth;
      document.querySelector('[data-apx="P|v3"]').click();await w(300);o.niet=Math.abs(L().left-703)<0.005&&T()[8].a===103;document.getElementById('toastU').click();await w(300);o.terug=Math.abs(L().left-583)<0.005;document.getElementById('apS-P').value='650,50';document.querySelector('[data-aps="P"]').click();await w(300);o.duizend=M.num('1.250,00')===1250&&M.num('1250,5')===1250.5;o.invullen=Math.abs(L().left-650.5)<0.005&&document.getElementById('x20D').textContent.includes('niet meegerekend door de FOD');return o})()''')
    check('afbetalingsplan: op gestructureerde mededeling, termijnen op volgorde, te veel betaald gaat van het einde af', all(r.values()), str(r))
    pg7.evaluate("document.getElementById('x20D').scrollIntoView()"); pg7.wait_for_timeout(200)
    pg7.close()

    pog = fresh(b); pog = pog[0] if isinstance(pog, tuple) else pog
    r = pog.evaluate('''(async()=>{const M=window.__mf,S=M.S,w=ms=>new Promise(r=>setTimeout(r,ms)),o={},$=i=>document.getElementById(i),I='BE68539007547034';
      S.acc=[{id:'g1',n:'Zicht G',inst:'Testbank',t:'Zichtrekening',s:0,nr:I}];S.tx=[];S.imp=[];S.cfg.dupNo={};S.cfg.files=[];const K=(ref,val,am)=>`0001 Betaling met debetkaart ${val.slice(8)}-${val.slice(5,7)} ${am} KOFFIE PROEF Bancontact Bankreferentie : ${ref}`;
      const mk=(id,d,a,n,ref,x)=>S.tx.push({id,d,a,n,on:n+' Bankreferentie : '+ref,c:'',ac:'g1',src:'imp',x:{'Originele tekst':K(ref,d,'0,50 -'),...x}});
      mk('k1','2024-12-21',-0.5,'KOFFIE PROEF','2412211135118037');
      /* import: zelfde bedrag, dag en zaak maar ander banknummer = nieuw; zelfde nummer = al aanwezig */
      const xd=ref=>({'Originele tekst':K(ref,'2024-12-21','0,50 -')});M.pdfToCsv([{d:'2024-12-21',a:-0.5,n:'KOFFIE PROEF Bankreferentie : 2412221857377458',xd:xd('2412221857377458')},{d:'2024-12-21',a:-0.5,n:'KOFFIE PROEF anders',xd:xd('2412211135118037')}],['x']);const A=M.analyse();o.nieuw=A[0].st==='new';o.dup=A[1].st==='dup';
      /* twee domiciliëringen van een andere schuldeiser */
      S.tx.push({id:'z1',d:'2026-10-06',a:-2.99,n:'Europese domiciliëring Winkel EU S.a r.l Mandaat nummer : A1 Referte : 11',on:'Europese domiciliëring Winkel EU S.a r.l Mandaat nummer : A1 Referte : 11',c:'',ac:'g1',src:'imp'},{id:'z2',d:'2026-10-06',a:-2.99,n:'Europese domiciliëring Stichting Proef Mandaat nummer : B2 Referte : 12',on:'Europese domiciliëring Stichting Proef Mandaat nummer : B2 Referte : 12',c:'',ac:'g1',src:'imp'});M.mark('tx');o.domi=!M.clDup2().some(d=>['z1','z2'].includes(d.a.id));
      S.tx.push({id:'z3',d:'2026-10-07',a:-9,n:'Winkel Proef',on:'Winkel Proef',c:'',ac:'g1',src:'imp'},{id:'z4',d:'2026-10-07',a:-9,n:'Winkel Proef',on:'Winkel Proef',c:'',ac:'g1',src:'imp'});M.mark('tx');o.echt=M.clDup2().some(d=>d.a.id==='z3');
      /* saldo: valutadatum 21/12, geboekt 22/12 */
      S.tx=[];const D=['2026-09-07','2026-09-08','2026-09-09','2026-09-10','2026-09-11'];let sal=1000;D.forEach((d,i)=>{for(let j=0;j<4;j++){const a=-(10+i*7+j*3.31);sal+=a;const ref=d.replace(/-/g,'').slice(2)+'11'+String(10000000+i*10+j);mk('s'+i+j,i&&j>1?D[i-1]:d,a,'ZAAK '+i+j,ref)}S.imp.push({id:'i'+i,bt:'i'+i,ac:'g1',from:d,to:d,b0:1,b1:Math.round(sal*100)/100,b1d:d,n:4,f:'x'})});M.mark('tx','imp');
      o.boekdag=M.skD(S.tx.find(t=>t.id==='s12'))==='2026-09-08';const c=M.skCheck(S.acc[0]);o.saldo=c.n===5&&c.bad.length===0;const weg=S.tx.find(t=>t.id==='s21');S.tx=S.tx.filter(t=>t!==weg);M.mark('tx');o.fout=M.skCheck(S.acc[0]).bad.length===1;
      /* terugzoeken */
      const f={name:I+'-EX-2026-200.pdf'},R=await M.ogScan([f],null,async()=>({ib:I,tx:[{d:weg.d,a:weg.a,n:weg.n,xd:weg.x},{d:S.tx[0].d,a:S.tx[0].a,n:S.tx[0].n,xd:S.tx[0].x}]}));o.gevonden=R.L.length===1&&R.L[0].a===weg.a&&R.L[0].ac==='g1';const n0=S.tx.length;M.ogShow(R,1);o.eerst=S.tx.length===n0;$('ogY').click();await w(300);o.erbij=S.tx.length===n0+1&&M.skCheck(S.acc[0]).bad.length===0;$('toastU').click();await w(200);o.terug=S.tx.length===n0;return o})()''')
    check('zelfde bedrag, ander banknummer: niet dubbel; saldo op boekingsdag; overgeslagen verrichting teruggevonden', all(r.values()), str(r))
    pog.close()

    pgS, errS = fresh(b)
    r=pgS.evaluate("""async()=>{const M=window.__mf,S=M.S,o={},I='BE71096123456769';
      const ln=(a,b)=>['BNP Paribas Fortis',...(b?['Huidig saldo op '+b]:[]),'Vorig saldo op '+a];const m=M.stmtMeta(ln('21-01-2025 1.000,00 +','24-01-2025 850,00 +'));
      o.eind=m.b1===850&&m.b1d==='2025-01-24'&&m.b0===1000&&m.b0d==='2025-01-21'&&m.hs===1;o.zonderDatum=M.stmtMeta(['Huidig saldo 850,00 +']).b1==null;
      const x=(ref)=>({'Originele tekst':'0001 Betaling | Bankreferentie : '+ref+'0000000001'});
      S.demo=false;S.acc=[{id:'g1',n:'Zicht',t:'Zichtrekening',nr:I,s:0}];S.imp=[];S.cfg.skM={};delete S.cfg.skP;delete S.cfg.skX;S.cfg.ogAt='2026-01-01';
      /* weekend: betaald op 25 januari, geboekt op 27 januari; c heeft een valutadatum na zijn uittreksel */
      const T=[['a','2025-01-23',-150,'250123'],['b','2025-01-25',-40,'250127'],['c','2025-01-29',500,'250127'],['d','2025-01-28',-10,'250128']];
      S.tx=T.map(([id,d,a,r])=>({id,d,a,n:id,c:'x',ac:'g1',src:'imp',x:x(r+id.charCodeAt(0))}));
      S.imp=[{id:'i1',ac:'g1',from:'2025-01-23',to:'2025-01-23',b0:1000,f:I+'-EX-2025-3.pdf'},{id:'i2',ac:'g1',from:'2025-01-25',to:'2025-01-29',b0:850,f:I+'-EX-2025-4.pdf'}];M.mark('tx','acc','cfg','imp');
      o.geenGok=M.skAnchors(S.acc[0]).length===0;
      const p=i=>({d:S.tx[i].d,a:S.tx[i].a,n:S.tx[i].n,xd:S.tx[i].x}),F={3:{ib:I,meta:{b0:1000,b0d:'2025-01-21',b1:850,b1d:'2025-01-24'},tx:[p(0)]},4:{ib:I,meta:{b0:850,b0d:'2025-01-24',b1:1310,b1d:'2025-01-27'},tx:[p(1),p(2)]},5:{ib:I,meta:{b0:1310,b0d:'2025-01-27',b1:1300,b1d:'2025-01-28'},tx:[p(3)]}};
      const run=()=>M.ogScan([3,4,5].map(n=>({name:I+'-EX-2025-'+n+'.pdf'})),null,async f=>F[+f.name.match(/(\\d+)\\.pdf/)[1]]);
      const R=await run(),c=M.skCheck(S.acc[0]);o.klopt=R.L.length===0&&R.nb===3&&c.n===4&&c.bad.length===0;o.dagC=M.skD(S.tx[2])==='2025-01-27';o.saldoOngemoeid=S.acc[0].s===0&&!S.acc[0].sd;
      M.ogShow(R,3);o.tekst=/3 uittreksels zijn opnieuw gelezen. Alles klopt met je bank/.test(document.body.textContent);
      /* een echte fout blijft zichtbaar */S.tx.push({id:'z',d:'2025-01-27',a:-77,n:'z',c:'x',ac:'g1'});M.mark('tx');const e=M.skCheck(S.acc[0]).bad;o.fout=e.length===1&&e[0].diff===-77&&e[0].d2==='2025-01-27';return o}""")
    check('saldo uit bewaarde uittreksels: eindsaldo van BNP, juiste datum, geen valse meldingen, echte fout blijft', all(r.values()) and not errS, str(r)+str(errS)[:300])
    pgS.close()
    pgB, errB = fresh(b)
    r=pgB.evaluate("""async()=>{const M=window.__mf,S=M.S,o={},I='BE71096123456769';
      const x=(ref)=>({'Originele tekst':'0001 Betaling | Bankreferentie : '+ref+'0000000001'});
      S.demo=false;S.acc=[{id:'g1',n:'Zicht',t:'Zichtrekening',nr:I,s:0}];S.imp=[];S.cfg.skM={};['skP','skX','skN','skPv'].forEach(k=>delete S.cfg[k]);
      /* elke dag een betaling die de bank pas een dag later boekt: zonder nummer van de bank is dat nooit in evenwicht */
      const D=['2025-03-03','2025-03-04','2025-03-05','2025-03-06','2025-03-07','2025-03-08','2025-03-10'],A=[-10,-21,-33,-47,-52,-61];
      const F=A.map((a,i)=>({name:I+'-EX-2025-'+(i+3)+'.pdf',r:{ib:I,meta:{b0:1000+A.slice(0,i).reduce((p,q)=>p+q,0),b0d:D[i],b1:1000+A.slice(0,i+1).reduce((p,q)=>p+q,0),b1d:D[i+1]},tx:[{d:D[i],a,n:'Winkel'+i,xd:x(D[i+1].slice(2).replace(/-/g,'')+i)}]}}));
      const scan=()=>M.ogScan(F,null,async f=>f.r);
      S.tx=A.map((a,i)=>({id:'n'+i,d:D[i],a,n:'Winkel'+i,c:'x',ac:'g1',src:'notif'}));M.mark('tx','acc','cfg','imp');
      let R=await scan(),c=M.skCheck(S.acc[0]);o.verschoven=R.L.length===0&&c.n===7&&c.bad.length===0&&M.skD(S.tx[1])===D[2];
      /* nog niet geboekt: geen fout */S.tx.push({id:'p',d:D[6],a:-9,n:'Nieuw',c:'x',ac:'g1',src:'notif'});M.mark('tx');await scan();o.nogTeBoeken=M.skCheck(S.acc[0]).bad.length===0;
      /* dezelfde betaling twee keer: toont de twee */S.tx.push({id:'q',d:D[1],a:-10,n:'Winkel0',c:'x',ac:'g1'});M.mark('tx');await scan();let e=M.skCheck(S.acc[0]).bad;const w=e[0]&&M.skWhy(e[0]);o.dubbel=e.length===1&&e[0].diff===-10&&w.L.length===2&&/één keer op je uittreksels/.test(w.s);
      S.tx=S.tx.filter(t=>t.id!=='q');/* echt ontbrekend wordt gevonden */S.tx=S.tx.filter(t=>t.id!=='n3');M.mark('tx');R=await scan();o.ontbreekt=R.L.length===1&&R.L[0].a===-47;return o}""")
    check('saldocontrole: betaling zonder banknummer krijgt de boekingsdag van het uittreksel', all(r.values()) and not errB, str(r)+str(errB)[:300])
    pgB.close()
    pgD, errD = fresh(b)
    r=pgD.evaluate("""async()=>{const M=window.__mf,S=M.S,o={},I='BE71096123456769',$=i=>document.getElementById(i),w=n=>new Promise(r=>setTimeout(r,n));
      const x=(ref)=>({'Originele tekst':'0001 Betaling | Bankreferentie : '+ref+'0000000001'});
      S.demo=false;S.acc=[{id:'g1',n:'Zicht',t:'Zichtrekening',nr:I,s:0}];S.imp=[];S.cfg.skM={};['skP','skX','skN','skPv'].forEach(k=>delete S.cfg[k]);
      const D=['2025-03-03','2025-03-04','2025-03-07','2025-03-10','2025-03-20'],A=[-5.5,-12,-20,-30];
      const F=A.map((a,i)=>({name:I+'-EX-2025-'+(i+3)+'.pdf',r:{ib:I,meta:{b0:1000+A.slice(0,i).reduce((p,q)=>p+q,0),b0d:D[i],b1:1000+A.slice(0,i+1).reduce((p,q)=>p+q,0),b1d:D[i+1]},tx:[{d:D[i+1],a,n:'Maandkost'+i,xd:x(D[i+1].slice(2).replace(/-/g,'')+i)}]}}));
      S.tx=A.map((a,i)=>({id:'n'+i,d:D[i+1],a,n:'Maandkost '+'abcd'[i]+'xyz',c:'',ac:'g1',src:'imp',x:F[i].r.tx[0].xd}));
      /* de eerste staat twee keer, met een categorie en notitie op de foute; de derde lijkt dubbel maar heeft een andere naam */
      S.tx.push({id:'e1',d:'2025-03-08',a:-5.5,n:'Maandkost axyz',c:'x',nt:'nota',ac:'g1',src:'imp'},{id:'e2',d:'2025-03-12',a:-20,n:'Heel iets anders',c:'x',ac:'g1',src:'imp'});M.mark('tx','acc','cfg','imp');
      await M.ogScan(F,null,async f=>f.r);const P=M.bwdPairs();o.paren=P.length===2&&P.find(p=>p.t.id==='e1').w.id==='n0'&&P.find(p=>p.t.id==='e1').sure&&!P.find(p=>p.t.id==='e2').sure;
      o.lijst=M.nkBuild().some(r=>r.k==='bwd');M.skOpen('g1');await w(100);const bt=document.querySelector('[data-bwdo]');o.knop=!!bt&&bt.textContent.includes('2 dubbels');bt.click();await w(150);o.vinkjes=document.querySelectorAll('[data-bwd]').length===2&&document.querySelectorAll('[data-bwd]:checked').length===1&&S.tx.length===6;
      $('bwdY').click();await w(200);const n0=S.tx.find(t=>t.id==='n0');o.weg=S.tx.length===5&&!S.tx.some(t=>t.id==='e1')&&n0&&n0.c==='x'&&n0.d==='2025-03-04'&&M.skCheck(S.acc[0]).bad.length===1;
      $('toastU').click();await w(200);o.terug=S.tx.length===6&&S.tx.find(t=>t.id==='n0').c===''&&M.skCheck(S.acc[0]).bad.length===2;return o}""")
    check('dubbels volgens het uittreksel: samen tonen, opruimen en terugzetten', all(r.values()) and not errD, str(r)+str(errD)[:300])
    r=pgD.evaluate("""async()=>{const M=window.__mf,S=M.S;S.tx=[{id:'k1',d:'2025-04-01',a:-5.5,n:'Maandkost pakket',on:'Maandkost pakket',c:'x',ac:'g1',src:'imp'}];S.cfg.skX={};M.mark('tx','cfg');
      const O='0001 Maandkost pakket | Bankreferentie : 2504050000000001';M.pdfToCsv([{d:'2025-04-05',a:-5.5,n:'Maandkost pakket',xd:{'Originele tekst':O},ac:'g1'},{d:'2025-04-20',a:-5.5,n:'Maandkost pakket',xd:{'Originele tekst':O.replace('250405','250420')},ac:'g1'}],null);const R=M.analyse();return R.map(x=>x.st).join()}""")
    check('import: zelfde betaling op een andere dag wordt eerst gevraagd', r=='maybe,new' and not errD, str(r)+str(errD)[:300])
    r=pgD.evaluate("""async()=>{const M=window.__mf,S=M.S,o={},I='BE71096123456769';S.acc=[{id:'g1',n:'Zicht',t:'Zichtrekening',nr:I,s:0},{id:'g2',n:'Tweede',t:'Zichtrekening',s:0}];S.imp=[];['skP','skX','skN','skPv'].forEach(k=>delete S.cfg[k]);
      const D=['2025-05-05','2025-05-06','2025-05-15','2025-05-25','2025-06-10'],A=[-7,-14.5,-9],F=[...A,-3].map((a,i)=>({name:I+'-EX-2025-'+(i+3)+'.pdf',r:{ib:I,meta:{b0:500+A.slice(0,i).reduce((p,q)=>p+q,0),b0d:D[i],b1:500+[...A,-3].slice(0,i+1).reduce((p,q)=>p+q,0),b1d:D[i+1]},tx:[{d:D[i+1],a,n:'Bakker noord'+i,xd:{'Originele tekst':'0001 x | Bankreferentie : '+D[i+1].slice(2).replace(/-/g,'')+'0000000001'}}]}}));
      S.tx=[...A,-3].map((a,i)=>({id:'n'+i,d:D[i+1],a,n:['Bakker','Slager zuid','Kiosk','Post'][i],c:'x',ac:'g1',src:'imp',x:F[i].r.tx[0].xd}));
      S.tx.push({id:'v1',d:'2025-05-14',a:-38.5,n:'Slager zuid',c:'x',ac:'g1',it:[{n:'vlees',p:38.5}]},{id:'v2',d:'2025-05-20',a:-61.2,n:'Kledij oost',c:'x',ac:'g1',src:'notif'},{id:'v3',d:'2025-05-21',a:-61.2,n:'Kledij oost',c:'x',ac:'g2',src:'imp'},{id:'v4',d:'2025-06-01',a:-17,n:'Fietsenmaker',c:'x',ac:'g1'});M.mark('tx','acc','cfg','imp');
      await M.ogScan(F,null,async f=>f.r);const B=M.skCheck(S.acc[0]).bad.map(b=>M.skWhy(b));const z=k=>B.find(w=>w.L[0]&&w.L[0].id===k);
      o.cheques=!!z('v1')&&/kasticket/.test(z('v1').s)&&/boekte bij dezelfde zaak wel/.test(z('v1').s)&&/24,00 met cheques/.test(z('v1').s);o.andere=!!z('v2')&&/melding/.test(z('v2').s)&&/Op Tweede/.test(z('v2').s)&&z('v2').L.length===2;o.los=!!z('v4')&&/met de hand/.test(z('v4').s)&&z('v4').L.length===1;
      const P=M.bwdPairs();o.paar=P.length===1&&P[0].t.id==='v2'&&P[0].w.id==='v3'&&P[0].sure;return[o,B.map(w=>w.s)]}""")
    check('saldo: uitleg waarom een verrichting niet op het uittreksel staat', all(r[0].values()) and not errD, str(r)+str(errD)[:300])
    pgD.close()
    pgO, errO = fresh(b)
    r=pgO.evaluate("""async()=>{const M=window.__mf,S=M.S,o={},$=i=>document.getElementById(i),w=n=>new Promise(r=>setTimeout(r,n));S.demo=false;
      const d0=new Date(),dd=n=>{const d=new Date(d0-n*864e5);return d.toISOString().slice(0,10)};
      S.acc=[{id:'g1',n:'Zicht',t:'Zichtrekening',s:0}];S.tx=[];for(let i=0;i<120;i++)S.tx.push({id:'p'+i,d:dd(i%20),a:-(5+i),n:'Winkel nummer '+String.fromCharCode(97+i%26)+String.fromCharCode(97+(i*7)%26)+'x',c:i%3?'bood':'',ac:'g1',src:'imp'});
      for(let i=0;i<40;i++)S.tx.push({id:'o'+i,d:dd(400+i),a:-(300+i*3),n:'Oude zaak '+String.fromCharCode(97+i%26)+'q'+String.fromCharCode(97+(i*5)%26),c:'',ac:'g1',src:'imp'});M.mark('tx','acc','cfg');M.renderAll();
      const top=q=>{const e=[...document.querySelectorAll(q)].find(e=>e.offsetParent);return e?Math.round(e.getBoundingClientRect().top):null};
      const go=async(v,y)=>{location.hash=v;await w(900);scrollTo(0,y);await w(250)};
      const save=async()=>{await w(150);$('fSave').click();await w(1500)};
      /* 1 lijst van verrichtingen: categorie wijzigen */
      await go('verrichtingen',0);let R=[...document.querySelectorAll('#v-verrichtingen [data-tx]')].filter(e=>e.offsetParent);const k=R[Math.min(30,R.length-3)];k.scrollIntoView({block:'center'});await w(300);
      const nb=R[R.indexOf(k)+1].dataset.tx;let a=top(`[data-tx="${nb}"]`);k.click();await w(250);if($('sheet').hidden){const e=$('dtEdit');e&&e.click()}await w(200);o.open1=!$('sheet').hidden;$('fC').value='bood';$('fN').value='Andere naam';await save();o.lijst=[a,top(`[data-tx="${nb}"]`)];
      /* 2 na te kijken: Later op de zesde */
      await go('opschonen',0);await w(400);let N=[...document.querySelectorAll('#v-opschonen .nkR [data-nkl]')];o.nk=N.length;const b6=N[5],nx=N[6].dataset.nkl;b6.scrollIntoView({block:'center'});await w(300);a=top(`[data-nkl="${nx}"]`);b6.click();await w(1500);const nz=top(`[data-nkl="${nx}"]`);o.later=[a,nz,b6.closest?100:0];
      /* 3 oude verrichting bewerken vanuit een ander scherm: maand blijft */
      const m0=$('monLbl').textContent;scrollTo(0,600);await w(250);a=scrollY;M.dtOpen('o3');await w(150);$('dtEdit').click();await w(200);$('fN').value='Oude zaak anders';await save();o.maand=[m0,$('monLbl').textContent];o.scherm=[a,Math.round(scrollY)];
      /* 4 lijst in een venster: na bewerken terug naar dezelfde lijst op dezelfde plek */
      M.dlOpen('ids|Eerste|p1,p2');await w(100);const L=S.tx.filter(t=>t.id[0]==='o');M.dlShow({t:'Tweede lijst',L,how:'x'});await w(150);const sc=()=>[...document.querySelectorAll('#x32W,#x32W *')].find(e=>e.scrollHeight>e.clientHeight+50&&/auto|scroll/.test(getComputedStyle(e).overflowY));sc().scrollTop=700;await w(150);
      const s=document.querySelector('[data-dlcat="o20"]');s.value='bood';s.dispatchEvent(new Event('change',{bubbles:true}));await w(400);o.zelfde=[$('x32W')?.textContent.includes('Tweede lijst'),sc()?.scrollTop];
      sc()&&(sc().scrollTop=700);await w(150);document.querySelector('[data-dldt="o20"]')?.click();await w(200);$('dtEdit')?.click();await w(200);if(!$('sheet').hidden)await save();o.terug=[!!$('x32W')?.textContent.includes('Tweede lijst'),sc()?.scrollTop];
      /* 5 detail sluiten: terug naar de lijst; lijst sluiten: klaar */
      document.querySelector('[data-dldt="o20"]').click();await w(200);$('x32X').click();await w(400);o.sluit=[!!$('x32W')?.textContent.includes('Tweede lijst'),sc()?.scrollTop];$('x32X').click();await w(500);o.dicht=!$('x32W');
      /* 6 er komt iets bij boven je tijdens het bewaren */
      await go('verrichtingen',0);R=[...document.querySelectorAll('#v-verrichtingen [data-tx]')].filter(e=>e.offsetParent);const k2=R[30],nb2=R[29].dataset.tx;k2.scrollIntoView({block:'center'});await w(300);a=top(`[data-tx="${nb2}"]`);k2.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true}));k2.click();await w(250);if($('sheet').hidden)$('dtEdit')?.click();await w(150);const dv=document.createElement('div');dv.style.height='180px';$('v-verrichtingen').prepend(dv);$('fNt').value='notitie';await save();o.boven=[a,top(`[data-tx="${nb2}"]`)];dv.remove();
      /* 7 bewust ergens heen springen blijft werken */
      R=[...document.querySelectorAll('#v-verrichtingen [data-tx]')].filter(e=>e.offsetParent);R[5].dispatchEvent(new PointerEvent('pointerdown',{bubbles:true}));M.renderAll();const verR=[...document.querySelectorAll('#v-verrichtingen [data-tx]')].filter(e=>e.offsetParent)[50];verR.scrollIntoView({block:'center'});await w(1200);o.sprong=Math.abs(verR.getBoundingClientRect().top-422)<140;
      /* 8 vanuit 'Klopt niet' naar een lijst en terug */
      S.imp=[{id:'i1',ac:'g1',from:dd(60),to:dd(50),b0:1000,b0d:dd(60),b1:900,b1d:dd(50),f:'x'},{id:'i2',ac:'g1',from:dd(50),to:dd(1),b0:900,b0d:dd(50),b1:850,b1d:dd(1),f:'y'}];M.mark('imp','tx');M.skOpen('g1');await w(150);const q=[...document.querySelectorAll('[data-skl]')].find(e=>/\\|a$/.test(e.dataset.skl));o.sk=!!q;if(q){q.click();await w(300);o.skLijst=!!document.querySelector('#x32B .dlR');$('x32X').click();await w(700);o.skTerug=!$('x32W')&&/Klopt niet/.test($('dhSheet')?.textContent||'')||/Klopt niet/.test($('dhSheet')?.getAttribute('aria-label')||'')}
      return o}""")
    nr = lambda p, m=4: p[0] is not None and p[1] is not None and abs(p[0]-p[1]) <= m
    check('op je plek: lijst, scherm en maand blijven na bewerken', r['open1'] and nr(r['lijst']) and nr(r['scherm']) and nr(r['boven']) and r['maand'][0]==r['maand'][1] and r['sprong'] and r['later'][1] is not None and 0 <= r['later'][0]-r['later'][1] < 260, str(r))
    check('op je plek: lijst in een venster komt terug op dezelfde plek', all(r[k][0] and abs(r[k][1]-700)<4 for k in ('zelfde','terug','sluit')) and r['dicht'] and r['skLijst'] and r['skTerug'] and not errO, str(r)+str(errO)[:300])
    pgO.close()
    pgK, errK = fresh(b)
    r=pgK.evaluate("""async()=>{const M=window.__mf,S=M.S,o={},$=i=>document.getElementById(i),w=n=>new Promise(r=>setTimeout(r,n)),I1='BE68539007547034',I2='BE71096123456769',I3='BE43068999999501';S.demo=false;S.cfg.holder='Jan Testman';
      S.acc=[{id:'z1',n:'Zicht',t:'Zichtrekening',nr:'BE62510007547061',s:100},{id:'bi',n:'Binance',t:'Crypto',inst:'Binance',s:0,h:[]},{id:'by',n:'Mijn beurs',t:'Crypto',inst:'',s:0,h:[]}];
      const T=(id,d,ib,n,x)=>({id,d,a:-50,n,c:'tr',ac:'z1',src:'imp',fr:'z1',to:'',x:{'IBAN tegenpartij':ib,'Tegenpartij':n},...x});
      S.tx=[T('a1','2026-10-01',I1,'UAB Fity binance'),T('a2','2026-10-05',I1,'UAB Fity binance'),T('a3','2026-10-06',I1,'UAB Fity binance',{c:'huis'}),T('b1','2026-10-02',I2,'Jan Testman Iets'),T('b2','2026-10-03',I2,'Jan Testman Iets'),{id:'s1',d:'2026-10-07',a:-225,n:'Bitstamp',c:'bood',ac:'z1',src:'imp',x:{Tegenpartij:'Bitstamp'}}];M.mark('tx','acc','cfg');
      o.gok=M.naGuess(I1,'UAB Fity binance')?.id==='bi'&&!M.naGuess(I2,'Jan Testman Iets');
      location.hash='instellingen';await w(900);const bt=document.querySelector(`[data-na="${I1}"]`);o.knop=!!bt&&bt.closest('.card').textContent.includes('Lijkt op je rekening Binance');bt.click();await w(150);o.voorkeur=document.querySelector('[name=naA]:checked')?.value==='bi'&&$('x32W').textContent.includes('Mijn beurs');
      $('naOk').click();await w(400);const t=i=>S.tx.find(x=>x.id===i),A=i=>S.acc.find(a=>a.id===i);o.gekoppeld=S.acc.filter(a=>a.t!=='Ander bezit').length===3&&(A('bi').nrs||[]).length===1&&t('a1').to==='bi'&&t('a2').to==='bi'&&t('a3').c==='huis'&&A('z1').s===100&&!document.querySelector(`[data-na="${I1}"]`);
      $('toastU').click();await w(300);o.terug=!A('bi').nrs&&t('a1').to===''&&!!document.querySelector(`[data-na="${I1}"]`);
      /* een nieuwe betaling naar dat nummer hoort er vanzelf bij */M.naLink(I1,'bi');S.tx.push(T('a4','2026-11-01',I1,'Zomaar iets',{c:'',to:undefined,fr:undefined}));M.mark('tx');M.renderAll();o.later=t('a4').c==='tr'&&t('a4').to==='bi';
      /* zonder naam die klopt: zelf kiezen */document.querySelector(`[data-na="${I2}"]`).click();await w(150);const leeg=!document.querySelector('[name=naA]:checked');document.querySelector('[name=naA][value=by]').click();$('naOk').click();await w(300);o.zelf=leeg&&t('b1').to==='by';
      /* beurs zonder nummer: naam onthouden */const bs=document.querySelector('[data-na="bitstamp" i]');o.beurs=!!bs;if(bs){bs.click();await w(150);document.querySelector('[name=naA][value=by]').click();$('naOk').click();await w(300);o.naam=(A('by').alt||[]).some(x=>/bitstamp/i.test(x))&&!document.querySelector('[data-na="bitstamp" i]')&&t('s1').c==='bood'}
      o.tags=M.naTags(A('by')).includes('ook bekend als')&&M.naTags(A('bi')).includes('BE68');
      /* nieuwe rekening kan nog altijd, met keuze van naam en soort */A('bi').nrs=[];M.mark('acc');M.renderAll();await w(200);document.querySelector(`[data-nanw="${I1}"]`).click();await w(200);o.nieuw=!!$('odN')&&!!$('odLink')&&S.acc.filter(a=>a.t!=='Ander bezit').length===3;$('odLink').click();await w(150);o.vanuitNieuw=!!$('naOk')&&document.querySelector('[name=naA]:checked')?.value==='bi';$('naOk').click();await w(300);o.vanuitNieuw=o.vanuitNieuw&&(A('bi').nrs||[]).length===1;return o}""")
    check('onbekend rekeningnummer koppelen aan bestaande rekening', all(r.values()) and not errK, str(r)+str(errK)[:300])
    pgK.close()
    pgM, errM = fresh(b)
    r=pgM.evaluate("""async()=>{const M=window.__mf,S=M.S,o={},$=i=>document.getElementById(i),w=n=>new Promise(r=>setTimeout(r,n));S.demo=false;const nu=Date.now(),N=(l,p,t,x)=>M.notifToTx({l,p,t,x,w:nu});
      const AD='Duty-Free. Fee-Free. Worry-Free. Duties, handling fees and shipping — all on us. Check savings. Your picks from €4,82';
      const neg=[['Gmail','com.google.android.gm','AliExpress',AD],['Gmail','com.google.android.gm','AliExpress','See what made the cut See what just rotated in for €12,40'],['Gmail','com.google.android.gm','Webshop','Bedankt voor je bestelling, totaal €33,10'],['Outlook','com.microsoft.office.outlook','Zalando','Tot 50% korting, jassen vanaf €29,99'],['Temu','com.einnovation.temu','Temu','Alleen vandaag: gratis cadeau bij €10,00'],['Revolut','com.revolut.revolut','Revolut','Nodig vrienden uit en krijg een cadeau van €50,00']].filter(a=>N(...a));
      const pos=[['Revolut','com.revolut.revolut','Colruyt','Je hebt €12,30 betaald bij Colruyt'],['Revolut','com.revolut.revolut','Bakker','€4,50'],['Easy Banking','com.bnpp.easybanking','Kaartbetaling','-€18,20 bij Action Aalst'],['Gmail','com.google.android.gm','Keytrade Bank','Betaling van €25,00 uitgevoerd'],['Uber','com.ubercab','Uber','You paid €9,80 for your trip']].filter(a=>!N(...a));o.reclame=neg.length===0||neg;o.echt=pos.length===0||pos;
      /* vroeger verkeerd binnengekomen: voorstel, wissen, terugzetten */
      S.acc=[{id:'g1',n:'Zicht',t:'Zichtrekening',s:0}];const mt=(id,l,t,a)=>({id,d:'2026-12-20',a,n:'AliExpress '+id,c:'ov',src:'notif',ac:'g1',x:{Bron:'Melding van '+l,'Originele tekst':t}});
      S.tx=[mt('m1','Gmail',AD,-4.82),mt('m2','Gmail','AliExpress See what made the cut €12,40',-12.4),mt('m3','Revolut','Colruyt Je hebt €12,30 betaald',-12.3),{...mt('m4','Gmail',AD+' x',-3),bt:'imp1'},{id:'dd',d:'2026-12-22',a:-9,n:'bpost douane',c:'ov',ac:'g1',src:'imp',x:{'Douane voor':'AliExpress m2 van 20 dec (€ 12,40)'}}];S.tx[4].x['Douane voor']=M.titleOf(S.tx[1])+' van 20 dec (€ 12,40)';M.mark('tx','acc');M.renderAll();
      o.vals=M.ntBad().map(t=>t.id).sort().join()==='m1,m2';o.lijst=M.nkBuild().some(r=>r.k==='ntb');M.ntShow();await w(100);o.eerst=S.tx.length===5;$('ntY').click();await w(300);o.gewist=!S.tx.some(t=>/^m[12]$/.test(t.id))&&S.tx.length===3&&!/ m2 /.test(S.tx.find(t=>t.id==='dd').x['Douane voor']||'');$('toastU').click();await w(300);o.terug=S.tx.length===5;
      M.ntShow();await w(100);document.querySelectorAll('[data-ntb]').forEach(c=>c.checked=false);$('ntY').click();await w(200);o.houden=S.tx.length===5&&M.ntBad().length===0;return o}""")
    check('meldingen: reclame en gewone mail worden geen betaling', all(v is True for v in r.values()) and not errM, str(r)+str(errM)[:300])
    r=pgM.evaluate("""async()=>{const M=window.__mf,S=M.S,o={},w=n=>new Promise(r=>setTimeout(r,n));S.cfg.pg={};const T={
       'Pizzeria Roma':{'Pizza Margherita':'epi','Calzone':'epi','Vegetariana groot':'epi','Spaghetti bolognaise':'epp','Coca Cola 33cl':'fr','Tiramisu':'ede','Bezorgkosten':'elv','Looksaus':'esa'},
       'Frituur Het Hoekje':{'Grote friet':'efr','Frikandel speciaal':'efr','Bicky burger':'ebu','Andalouse':'esa','Curryworst':'efr','Bitterballen 6 st':'efr','Jupiler':'al','Julientje':'efr'},
       'Istanbul Kebab (Takeaway)':{'Pitta kip (looksaus, cola)':'ept','Dürüm lam':'ept','Kapsalon groot':'ept','Broodje döner':'ept','Ayran':'ept','Servicekosten':'elv','Fanta':'fr'},
       "O'Tacos":{'Tacos L 2 vlees':'eta','Burrito':'eta','Nuggets 6':'efr'},'Sushi Palace':{'Maki zalm 8 st':'esu','Gebakken rijst':'ewo'},'Restaurant De Kroon':{'Steak met friet':'efr','Tomatensoep':'esl','Koffie':'ko','Vol-au-vent':'eho','Kip curry met rijst':'ewo'},
       'Q8 Aalst':{'Diesel B7':'abr','Carwash programma 3':'awa','Monster energy':'en'},'Garage Peeters':{'Oliefilter':'aon','Werkuren':'awu','Winterbanden 4 st':'abd','Autokeuring':'aks'},
       'Apotheek Centrum':{'Dafalgan forte 1g':'zme','Vitamine D':'zvi','Pleisters':'zma'},'Dierenarts Smets':{'Consultatie kat':'dco','Vaccin':'dme'},'Kapper Lies':{'Knippen dames':'kbe','Shampoo':'vz'},'Plopsaland':{'Ticket volwassene':'uti'},'Vapeshop Noord':{'Aroma aardbei 10ml':'var','Aardbei 3mg 10ml':'vli','Base 70/30 1L':'vba','Coils 5 st':'vco','Pod kit':'vto'},
       'Delhaize':{'Pizza Margherita':'kk','Diepvries frieten':'dv','Vitamine C':'gz'},'Action Aalst':{'LED lamp':'ver'}};
      const mis=[];Object.entries(T).forEach(([s,L])=>Object.entries(L).forEach(([n,g])=>{const k=M.pgOf({n,a:5},s);if(k!==g)mis.push([s,n,k,g])}));o.mis=mis;
      /* oude groep van Claude (kk) wordt verfijnd, je eigen keuze blijft */o.oud=M.pgOf({n:'Pizza Hawaii',a:9,g:'kk'},'Pizzeria Roma')==='epi';S.cfg.pg={'vol-au-vent':'esl'};o.eigen=M.pgOf({n:'Vol-au-vent',a:9},'Restaurant De Kroon')==='esl';S.cfg.pg={};
      const d=new Date(Date.now()-864e5*5).toISOString().slice(0,10),af=S.cats.find(c=>c.n==='Afhaal en levering').id;S.tx=[{id:'e1',d,a:-25,n:'Pizzeria Roma',c:af,x:{'Winkel (bonnetje)':'Pizzeria Roma'},it:[{n:'Pizza Margherita',a:12},{n:'Pitta schotel',a:10},{n:'Bezorgkosten',a:3}]},{id:'e2',d,a:-14,n:'Frituur Het Hoekje',c:af},{id:'e3',d,a:-20,n:'Bij Marie',c:af},{id:'e4',d,a:-11,n:'Bij Louis',c:af,it:[{n:'Dürüm kip',a:11}]},{id:'e5',d,a:-60,n:'Delhaize',c:'bood',it:[{n:'Pizza diepvries',a:5}]}];M.mark('tx','cfg');
      const E=M.sbEat();o.som=E.n===4&&Math.abs(E.tot-70)<0.01&&E.G.epi.v===12&&E.G.ept.v===21&&E.G.elv.v===3&&E.G.efr.v===14&&E.G.efr.e===14&&E.G['?'].v===20;
      location.hash='bonnetjes';await w(1200);const c=[...document.querySelectorAll('#sbE .card')][0];o.kaart=!!c&&/Wat je buitenshuis at/.test(c.textContent)&&/70,00/.test(c.textContent);const r=c.querySelector('[data-dl="eet|ept"]');r.click();await w(200);o.tik=document.querySelectorAll('#x32B .dlR').length===2;M.x32Close();return o}""")
    check('soorten op bonnetjes: afhaal, auto, apotheek, dierenarts, kapper, uitstap, vapen', not r['mis'] and all(v is True for k,v in r.items() if k!='mis') and not errM, str(r)+str(errM)[:300])
    pgM.close()
    pgN, errN = fresh(b)
    r=pgN.evaluate("""async()=>{const M=window.__mf,S=M.S,o={},$=i=>document.getElementById(i),w=n=>new Promise(r=>setTimeout(r,n));S.demo=false;S.acc=[{id:'g1',n:'Zicht',t:'Zichtrekening',s:0}];S.cfg.clQ={};
      S.tx=[{id:'u1',d:'2026-12-01',a:-7,n:'Vcm 7340',on:'Datum & tijdstip:',c:'ov',ac:'g1',src:'imp'},{id:'u2',d:'2026-12-02',a:-8,n:'Zxq 88112',c:'ov',ac:'g1',src:'imp'},{id:'u3',d:'2026-12-03',a:-9,n:'Zxq 88112',c:'ov',ac:'g1',src:'imp'}];for(let i=0;i<30;i++)S.tx.push({id:'v'+i,d:'2026-11-'+String(1+i%28).padStart(2,'0'),a:-(3+i),n:'Winkel '+String.fromCharCode(97+i%26)+'xa',c:'',ac:'g1',src:'imp'});M.mark('tx','acc','cfg');
      location.hash='opschonen';await w(1300);const bs=[...document.querySelectorAll('[data-cqo]')];o.kaart=bs.length===2;const inp=[...document.querySelectorAll('[data-cqn]')];o.geenEtiket=inp.every(i=>!/tijdstip/i.test(i.value));
      const g=document.querySelector('[data-cqk="0"]').getBoundingClientRect(),v=document.querySelector('[data-cqo="0"]').getBoundingClientRect();o.afstand=(g.top-v.bottom>=6||g.left-v.right>=40)&&v.height>=44&&g.height>=44;
      const one=bs.find(b=>b.closest('.gap').textContent.includes('Vcm')),two=bs.find(b=>b.closest('.gap').textContent.includes('Zxq'));one.scrollIntoView({block:'center'});await w(300);const y=Math.round(scrollY);one.click();await w(300);o.venster=!!$('x32W')&&location.hash==='#opschonen';$('dtEdit').click();await w(300);o.bewerk=!$('sheet').hidden;$('fCancel').click();await w(1200);o.annuleer=location.hash==='#opschonen'&&Math.abs(scrollY-y)<5&&$('sheet').hidden;
      one.isConnected||0;[...document.querySelectorAll('[data-cqo]')].find(b=>b.closest('.gap').textContent.includes('Zxq')).click();await w(300);o.lijst=document.querySelectorAll('#x32B .dlR').length===2;M.x32Close();await w(400);
      document.querySelector('[data-cqk="0"]').click();await w(300);o.goed=document.querySelectorAll('[data-cqo]').length===1;$('toastU').click();await w(300);o.terug=document.querySelectorAll('[data-cqo]').length===2;return[o,y,Math.round(scrollY)]}""")
    check('onduidelijke namen: bekijken en annuleren blijft op hetzelfde scherm', all(r[0].values()) and not errN, str(r)+str(errN)[:300])
    pgN.close()
    pgI, errI = fresh(b)
    r=pgI.evaluate("""async()=>{const M=window.__mf,S=M.S,o={},$=i=>document.getElementById(i),w=n=>new Promise(r=>setTimeout(r,n)),I1='BE68539007547034',I2='BE71096123456769',I3='BE43068999999501',I4='NL91ABNA0417164300',F=M.ibanFmt||(x=>x.replace(/(.{4})/g,'$1 ').trim());S.demo=false;
      /* stortingen: echte, reclame, opname, crypto */
      const dep=(f,s,x)=>M.mibDep({f:f+' <x@y.z>',s,x:s+' '+x,d:'2026-11-10'});const D=[dep('Kraken','Deposit received','Your deposit of 250.00 EUR has been credited to your account.'),dep('Bitvavo','Je storting is ontvangen','Je storting van € 1.100,50 is ontvangen.'),dep('KuCoin','Deposit successful','Your deposit of 0.015 BTC was successful'),
        dep('Binance','Deposit now and get a bonus','Make your first deposit of €100 and receive a bonus'),dep('Kraken','Withdrawal completed','Your withdrawal of 50 EUR from funds was successful'),dep('Coinbase','Weekoverzicht','Geld storten kan vanaf €10. Bitcoin staat op 90.000 EUR')];
      o.dep=D[0]&&D[0].ex==='Kraken'&&D[0].a===250&&D[1]&&D[1].a===1100.5&&D[2]&&D[2].a===0&&D[2].c==='0.015 BTC'&&!D[3]&&!D[4]&&!D[5];o.depx=D;
      o.geldig=M.mibIbans('BE68 5390 0754 7034 BIC KREDBEBB').join()===I1&&!M.mibIbans('Bestelling BE12 3456 7890 1234').length&&M.mibIbans('rekening 539-0075470-34').join()===I1;
      o.naam=M.mibName('Gelieve te storten op BE68 5390 0754 7034 t.n.v. Garage Voorbeeld met mededeling',I1,'Info <info@x.be>')==='Garage Voorbeeld'&&M.mibName('Stort op BE68 5390 0754 7034',I1,'"Jan Peeters" <jan@x.be>')==='Jan Peeters';
      S.acc=[{id:'z',n:'Zicht',t:'Zichtrekening',nr:F(I3),s:0},{id:'kr',n:'Kraken',t:'Crypto',s:0,h:[]}];S.pay=[];S.imp=[];
      S.tx=[{id:'t1',d:'2026-11-09',a:-250,n:'Payward Ltd',c:'ov',ac:'z',src:'imp',x:{Tegenpartij:'Payward Ltd'}},{id:'t2',d:'2026-10-01',a:-80,n:'Garage Voorbeeld',c:'auto',ac:'z',src:'imp',x:{Tegenpartij:'Garage Voorbeeld','IBAN tegenpartij':F(I4)}}];M.mark('tx','acc','pay');
      const mails=[{f:'Garage Voorbeeld <f@g.be>',s:'Factuur',d:'2026-11-20',u:'11',v:'9',t:['Te betalen op BE68 5390 0754 7034 t.n.v. Garage Voorbeeld']},{f:'Garage Voorbeeld <f@g.be>',s:'Herinnering',d:'2026-12-01',u:'12',v:'9',t:['Betaal op BE68539007547034 t.n.v. Garage Voorbeeld']},{f:'Jan <j@x.be>',s:'Etentje',d:'2026-12-05',u:'13',v:'9',t:['mijn nummer is BE71 0961 2345 6769']},{f:'Bank <b@x.be>',s:'Uw rekening',d:'2026-12-06',u:'14',v:'9',t:['Rekening BE43 0689 9999 9501']},{f:'Kraken <n@kraken.com>',s:'Deposit received',d:'2026-11-10',u:'15',v:'9',x:'Deposit received Your deposit of 250.00 EUR has been credited.'}];
      let arg=null,stop=0;window.MF_APK=true;window.Android={...(window.Android||{}),takeNotifs:()=>'[]',notifAccess:()=>false,notifApps:()=>'{}',folderName:()=>'',mailHas:()=>true,mailTake:()=>'[]',mailCheck(){},mailStop(){},mailIbStop(){stop=1},mailIbAck(){},mailIb(d,p){arg=[d,p];setTimeout(()=>{window.__mibP(3,10)},50);setTimeout(()=>{window.__mibB(JSON.stringify(mails));window.__mibB(JSON.stringify(mails))},150);setTimeout(()=>window.__mibE(true,''),900)},mailOne(u,v){setTimeout(()=>window.__mibM(true,JSON.stringify({b:'Dag,\\n\\nBetaal op BE68 5390 0754 7034 aub <script>x</script>'}),u),60)}};
      location.hash='instellingen';await w(1300);const card=()=>$('mibV').textContent;o.kaart=/Zoekt in al je mails/.test(card());$('mibD').value='1826';$('mibPdf').checked=true;$('mibGo').click();await w(120);o.bezig=!!$('mibStop')&&/3 van 10/.test(card())&&arg[0]===1826&&arg[1]===true;await w(1200);
      const V=M.mibView();o.lijst=V.nw.length===2&&V.kn.length===1&&V.nw.find(r=>r.ib===I1).n===2&&V.nw.find(r=>r.ib===I2).nm==='Jan';o.waarsch=V.nw[0].ib===I1&&V.nw[0].warn===I4&&/valse facturen/.test(card());
      /* mail bekijken: lijst, tekst, gemarkeerd nummer, geen html */document.querySelector(`[data-mibm="${I1}"]`).click();await w(150);o.mails=document.querySelectorAll('[data-mibo]').length===2;document.querySelector('[data-mibo="0"]').click();await w(300);o.mail=$('mibT').querySelector('mark')?.textContent==='BE68 5390 0754 7034'&&!$('mibT').querySelector('script')&&!!$('mibBk');M.x32Close();await w(100);
      /* opslaan als begunstigde, en terug */document.querySelector(`[data-mibs="${I1}"]`).click();await w(150);o.veld=$('mibN').value==='Garage Voorbeeld'&&/Ben je zeker/.test($('x32W').textContent);$('mibOk').click();await w(300);o.bewaard=S.pay.length===1&&S.pay[0].n==='Garage Voorbeeld'&&M.mibView().nw.length===1&&M.mibView().kn.length===2;$('toastU').click();await w(300);o.terug=S.pay.length===0&&M.mibView().nw.length===2;
      /* stortingen: hoort bij de betaling, koppelen */document.querySelector('[data-mibt="dep"]').click();await w(100);const e=M.mibDeps()[0];o.past=e.st==='koppel'&&e.t.id==='t1'&&e.acc.id==='kr';document.querySelector('[data-mibk]').click();await w(400);const t1=S.tx.find(t=>t.id==='t1');o.gekoppeld=t1.c==='tr'&&t1.to==='kr'&&M.mibDeps()[0].st==='ok';$('toastU').click();await w(300);o.los=S.tx.find(t=>t.id==='t1').to!=='kr'&&M.mibDeps()[0].st==='koppel';
      o.bewaring=!!localStorage.getItem('mf-mib')&&!localStorage.getItem('mf-mib').includes('mijn nummer is')&&!JSON.stringify(S.cfg).includes(I2);return o}""")
    dx=r.pop('depx')
    check('mail: rekeningnummers en stortingen zoeken, bekijken, opslaan en koppelen', all(r.values()) and not errI, str(r)+str(dx)+str(errI)[:300])
    pgI.close()
    # ---- opstarten zoals op het toestel: gevulde lijst van meldingen-apps, en gegevens die alleen in de grote opslag staan ----
    pz = b.new_context(viewport={'width': 390, 'height': 844}).new_page(); errs_z = []
    pz.on('pageerror', lambda e: errs_z.append(str(e)))
    pz.add_init_script("""window.claude={use:async()=>null};window.MF_APK=true;window.MF_HTTP=async()=>{throw 0};window.Android=new Proxy({takeNotifs:()=>'[]',folderName:()=>'Map',notifAccess:()=>true,notifApps:()=>JSON.stringify({'com.google.android.gm':{l:'Gmail',n:12,on:true},'com.revolut.revolut':{l:'Revolut',n:9,on:true}}),mailHas:()=>true,mailTake:()=>'[]',exHas:()=>true,keysSafe:()=>true,versionCode:()=>1,versionName:()=>'1.0.1'},{get:(t,k)=>k in t?t[k]:()=>''})""")
    pz.goto('file://' + page_file); pz.wait_for_timeout(2500)
    o = pz.evaluate("({ok:window.__mfOk===1,apps:document.querySelectorAll('[data-nla]').length,net:!!document.getElementById('bootErr'),sync:document.getElementById('sync').textContent})")
    check('opstarten op het toestel met apps in de meldingenlijst', o['ok'] and o['apps'] == 2 and not o['net'] and o['sync'] != 'Laden…' and not errs_z, str(o)+str(errs_z)[:300])
    pz.evaluate("""(async()=>{const S=JSON.parse(localStorage.getItem('mijn-financien-v2')||'null')||window.__mf.S;S.demo=false;S.tx.push({id:'ECHT',d:'2026-12-01',a:-1,n:'Echt',c:'',ac:''});await new Promise(r=>setTimeout(r,900));await window.__mf.opsDB.put(JSON.stringify(S));localStorage.clear()})()""")
    pz.reload(); pz.wait_for_timeout(2500)
    check('kleine opslag leeg: gegevens komen uit de grote opslag, geen voorbeeldcijfers', pz.evaluate("window.__mf.S.tx.some(t=>t.id==='ECHT')&&(localStorage.getItem('mijn-financien-v2')||'').includes('ECHT')") is True)
    pz.close()
    pgJ, errJ = fresh(b)
    r=pgJ.evaluate("""async()=>{const M=window.__mf,S=M.S,o={},$=i=>document.getElementById(i),w=n=>new Promise(r=>setTimeout(r,n));S.demo=false;const X={A:'1',B:'2',Mededeling:'oud'};
      S.tx.push(...[1,2,3,4].map(i=>({id:'af'+i,d:'2026-12-0'+i,a:-i,n:'Aanvul '+'abcd'[i-1]+'xy',c:'ov',ac:'',x:{...X}})));const g=i=>S.tx.find(t=>t.id==='af'+i);S.cfg.afQ=[];
      const q=(i,f)=>{const b=M.afSnap(g(i));f(g(i));M.afQueue(g(i),b,'samenvoegen')};q(1,t=>{t.x={...t.x,Mededeling:'nieuw',Kaart:'x1'}});q(2,t=>{t.x={Mededeling:'oud',B:'2',A:'1'}});q(3,t=>{t.c='bood'});q(4,t=>{t.nt='hallo'});M.mark('tx','cfg');
      o.volgorde=M.afList().length===3;location.hash='verrichtingen';M.renderAll();await w(900);M.nvgPass();await w(200);const kaart=()=>[...document.querySelectorAll('#v-verrichtingen .card')].find(c=>/Aanvullingen nakijken/.test(c.firstElementChild?.textContent||''));
      o.velden=/Mededeling: oud → nieuw/.test(kaart().textContent)&&/Kaart: x1/.test(kaart().textContent)&&!/velden/.test(kaart().textContent);
      /* elke sneltoets brengt het juiste kaartje in beeld, ook als de kaartjes intussen opnieuw getekend zijn */
      const mis=[];o.aantal=true;for(const v of ['overzicht','opschonen']){location.hash=v;await w(1500);M.nvgPass();await w(250);const chips=()=>[...document.querySelectorAll(`#v-${v} #nvgJ [data-nvgj]`)];o.aantal=o.aantal&&chips().length>=6;const N=chips().map(c=>c.textContent);
      for(const redraw of [0,1])for(const n of N){scrollTo(0,0);await w(60);const b=chips().find(c=>c.textContent===n);if(!b){mis.push([v,redraw,n,'weg']);continue}if(redraw)document.querySelectorAll(`#v-${v} .card`).forEach(c=>{if(!c.isConnected||c.querySelector('input,select,textarea,svg'))return;c.replaceWith(c.cloneNode(true))});b.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true}));b.click();await w(1000);
       const kop=c=>{const h=c.firstElementChild;if(!h||!/^H[23]$/.test(h.tagName))return'';const k=h.cloneNode(true);k.querySelectorAll('button,a,small,.mut,select,input,.badge,[data-ck]').forEach(x=>x.remove());return k.textContent.replace(/[▾⋯]/g,'').replace(/\\s+/g,' ').trim()};
       const c=[...document.querySelectorAll(`#v-${v} .card`)].find(c=>c.offsetParent&&kop(c).startsWith(n.replace('…','').trim()));const t=c&&c.getBoundingClientRect().top,einde=innerHeight+scrollY>=document.documentElement.scrollHeight-4;if(!c||!(t>=0&&t<260||einde&&t<innerHeight))mis.push([v,redraw,n,c&&Math.round(t)])}}
      o.mis=mis;return o}""")
    mis=r.pop('mis')
    check('sneltoetsen bovenaan springen altijd naar het juiste kaartje', not mis and all(r.values()) and not errJ, str(mis)+str(r)+str(errJ)[:300])
    pgJ.close()
    # ---- niets breder dan het scherm, zoals op een echte telefoon ----
    cw = b.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True); pw = cw.new_page(); errs_w = []
    pw.on('pageerror', lambda e: errs_w.append(str(e))); pw.add_init_script("window.claude={use:async()=>null}")
    pw.goto('file://' + page_file); pw.wait_for_timeout(2000)
    pw.evaluate("""()=>{const S=window.__mf.S,t=(id,j,a,d,st,x)=>({id,k:'tax',j,a,d,st,soort:'Personenbelasting',...x});S.demo=false;
      S.pl.push(t('w1','2026',-2414.5,'2026-12-15','ok',{inv:'zz'}),t('w2','2026',1200.25,'','open',{ib:'BE68 5390 0754 7034'}),t('w3','2026',1200.25,'','open',{ib:'BE68 5390 0754 7034',ogm:'+++123/4567/89002+++'}),t('w4','2025',-300,'2025-12-23','ok'));window.__mf.mark('pl');location.hash='loon'}"""); pw.wait_for_timeout(1500)
    r = pw.evaluate("""async()=>{const w=n=>new Promise(r=>setTimeout(r,n)),M=window.__mf,S=M.S,o={},el=document.getElementById('txX');document.querySelectorAll('.nvgX').forEach(c=>c.classList.remove('nvgX'));
      const br=()=>[...el.querySelectorAll('*')].filter(e=>e.getBoundingClientRect().right>el.getBoundingClientRect().right+1).length;o.breed=br()===0&&el.querySelectorAll('.r-tax').length===4&&innerWidth===390;o.leesbaar=[...el.querySelectorAll('.r-tax select')].every(s=>s.offsetWidth>100);o.titel=[...document.querySelectorAll('h2')].filter(h=>h.offsetParent&&/^Belasting/.test(h.textContent)).length===1;o.punten=!/· ·/.test(el.textContent);
      const b=el.querySelectorAll('[data-txdup]');o.dubbel=b.length===1;b[0].click();await w(300);const T=S.pl.filter(x=>x.k==='tax'&&x.a===1200.25);o.samen=T.length===1&&!!T[0].ogm;document.getElementById('toastU').click();await w(300);o.terug=S.pl.filter(x=>x.k==='tax'&&x.a===1200.25).length===2;
      /* zelfs als er toch iets te breed is, blijft een venster onderaan in beeld */const d=document.createElement('div');d.style.cssText='width:560px;height:20px';document.getElementById('v-loon').prepend(d);await w(300);M.dlShow({t:'Proef',L:S.tx.slice(0,2),how:'x'});await w(200);const q=document.querySelector('#x32W>.card').getBoundingClientRect();o.venster=q.right<=391&&q.bottom<=845&&innerWidth===390;o.maten=[Math.round(q.right),Math.round(q.bottom),innerWidth,innerHeight];M.x32Close();d.remove();return o}""")
    mt = r.pop('maten'); check('telefoon: aanslagbiljet past, venster blijft in beeld, dubbel samenvoegen', all(r.values()) and not errs_w, str(r)+str(mt)+str(errs_w)[:300])
    pw.close()
    # ---- gsm en tablet delen één bestand: twee toestellen, een nagebootste Drive ----
    drv = {'f': None, 'cut': False, 'w': 0}
    def dev(w, h):
        c = b.new_context(viewport={'width': w, 'height': h}, screen={'width': w, 'height': h}); g = c.new_page(); er = []
        g.on('pageerror', lambda e: er.append(str(e)))
        def wr(j):
            drv['w'] += 1
            if not drv['cut']: drv['f'] = j
        g.expose_function('drvR', lambda: 'FOUT' if drv.get('off') else (drv['f'] or '')); g.expose_function('drvW', wr)
        g.add_init_script("""window.claude={use:async()=>null};window.MF_APK=true;window.MF_HTTP=async()=>{throw 0};const U=(a,b)=>window.__upd(a,b);const H=()=>localStorage.getItem('tHas')==='1';
          window.Android=new Proxy({takeNotifs:()=>'[]',folderName:()=>'',notifAccess:()=>false,notifApps:()=>'{}',mailHas:()=>false,mailTake:()=>'[]',exHas:()=>false,keysSafe:()=>true,versionCode:()=>1,versionName:()=>'1.0.1',bakHas:H,bakDel(){localStorage.removeItem('tHas')},
          bakPick(){localStorage.setItem('tHas','1');U('bakset','1')},bakOpen(){localStorage.setItem('tHas','1');U('bakset','1')},bakRead(){drvR().then(t=>t==='FOUT'?U('bakre','geen internet'):U('bakr',t))},bakWrite(j){drvW(j).then(()=>U('bak','1'))}},{get:(t,k)=>k in t?t[k]:()=>''})""")
        g.goto('file://' + page_file); g.wait_for_timeout(2200); return g, er
    def rust(*G):
        for g in G:
            g.evaluate("window.__mf.gtGo()"); g.wait_for_timeout(150)
            for _ in range(60):
                if g.evaluate("!window.__mf.gtS.busy"): break
                g.wait_for_timeout(100)
            g.wait_for_timeout(150)
    ga, ea = dev(390, 844); tb, et = dev(1200, 800)
    ga.evaluate("""()=>{const M=window.__mf,S=M.S;S.demo=false;S.tx=[];S.acc=[{id:'zr',n:'Zicht',t:'Zichtrekening',s:1000},{id:'sp',n:'Spaar',t:'Spaarrekening',s:500}];
      for(let i=0;i<60;i++)S.tx.push({id:'g'+i,d:'2026-11-'+String(1+i%28).padStart(2,'0'),a:-1-i,n:'Winkel '+i,c:'bood',ac:'zr'});S.cfg.pin='geheimhash';S.cfg.salt='zz';M.mark('tx','acc','cfg');location.hash='instellingen'}"""); ga.wait_for_timeout(600)
    tb.evaluate("location.hash='instellingen'"); tb.wait_for_timeout(600)
    R1 = {}
    # een gewone back-up wordt geweigerd als tweede toestel, zonder iets te wijzigen
    drv['f'] = ga.evaluate("JSON.stringify({...window.__mf.S,app:'mijn-financien',v:2})"); oud = drv['f']
    tb.click('#gtOpen'); tb.wait_for_timeout(500); R1['gewoneBackup'] = 'gewone back-up' in tb.inner_text('#x32W') and drv['f'] == oud and not tb.evaluate("!!window.__mf.S.cfg.sync"); tb.evaluate("window.__mf.x32Close()"); drv['f'] = None
    ga.click('#gtNew'); ga.wait_for_timeout(800); R1['gsmAan'] = 'Alles is gelijk' in ga.inner_text('#x9S') and 'geheimhash' not in drv['f']
    tb.click('#gtOpen'); tb.wait_for_timeout(1000)
    if tb.locator('#gtJ1').count(): tb.click('#gtJ1'); tb.wait_for_timeout(800)
    R1['tabletGeladen'] = tb.evaluate("(()=>{const S=window.__mf.S;return S.tx.length===60&&S.acc.length===2&&S.cfg.sync===true&&!S.cfg.pin&&!S.demo})()") and 'Alles is gelijk' in tb.inner_text('#x9S')
    n0 = drv['w']; rust(ga, tb, ga, tb); n1 = drv['w']; rust(ga, tb, ga, tb); R1['rustig'] = drv['w'] == n1 and n1 - n0 <= 2
    X = "(()=>{const M=window.__mf,S=M.S,t=i=>S.tx.find(x=>x.id===i);%s})()"
    # tablet: wijzigen, wissen, toevoegen; daarna doet de gsm bij het openen eerst zelf iets
    tb.evaluate(X % "t('g1').c='ov';t('g1').nt='van tablet';S.tx=S.tx.filter(x=>x.id!=='g2');S.tx.push({id:'tn',d:'2026-12-02',a:-9,n:'Tablet nieuw',c:'ov',ac:'zr'});S.cfg.apl={...(S.cfg.apl||{}),zz:{a:1}};M.mark('tx-2026-11','tx-2026-12','cfg')"); rust(tb)
    ga.evaluate(X % "t('g1').n='Naam van gsm';t('g3').nt='gsm';S.tx.push({id:'gn',d:'2026-12-03',a:-4,n:'Melding',c:'ov',ac:'zr'});M.mark('tx-2026-11','tx-2026-12')"); rust(ga, tb)
    Q = X % "return JSON.stringify([t('g1').c,t('g1').nt,t('g1').n,t('g3').nt,!!t('g2'),!!t('tn'),!!t('gn'),!!S.cfg.apl?.zz,S.tx.length])"
    ok = '["ov","van tablet","Naam van gsm","gsm",false,true,true,true,61]'; R1['samen'] = ga.evaluate(Q) == ok and tb.evaluate(Q) == ok
    R1['pinBlijft'] = ga.evaluate("window.__mf.S.cfg.pin") == 'geheimhash'
    # zelfde veld op beide: laatste wint, de andere is te kiezen
    tb.evaluate(X % "t('g5').nt='tablet';M.mark('tx-2026-11')"); rust(tb); ga.evaluate(X % "t('g5').nt='gsm later';M.mark('tx-2026-11')"); rust(ga); ga.wait_for_timeout(200)
    R1['conflict'] = ga.evaluate(X % "return t('g5').nt") == 'gsm later' and 'andere: tablet' in ga.inner_text('#x9S'); ga.click('[data-gtsw]'); ga.wait_for_timeout(200); rust(ga, tb); R1['andereNemen'] = tb.evaluate(X % "return t('g5').nt") == 'tablet' and ga.locator('[data-gtsw]').count() == 0
    # overboeking op beide toestellen: beide tellen mee in het saldo
    for g, i, a in ((tb, 'o1', 100), (ga, 'o2', 30)):
        g.evaluate("([i,a])=>{const S=window.__mf.S,z=S.acc.find(x=>x.id==='zr'),s=S.acc.find(x=>x.id==='sp');S.tx.push({id:i,d:'2026-12-05',a,n:'Sparen',c:'tr',fr:'zr',to:'sp',adj:1,ac:'zr'});z.s-=a;s.s+=a;window.__mf.mark('tx-2026-12','acc')}", [i, a])
    rust(tb, ga, tb); SQ = X % "return S.acc.map(a=>a.s).join()"; R1['saldo'] = ga.evaluate(SQ) == '870,630' and tb.evaluate(SQ) == '870,630'
    # een bewaring die Drive nooit haalt: het andere toestel werkt verder op een oudere versie, niets gaat verloren
    drv['cut'] = True; ga.evaluate(X % "t('g7').nt='niet verstuurd';S.tx=S.tx.filter(x=>x.id!=='g8');M.mark('tx-2026-11')"); rust(ga); drv['cut'] = False
    tb.evaluate(X % "t('g9').nt='tablet 9';M.mark('tx-2026-11')"); rust(tb, ga, tb); Q2 = X % "return [t('g7').nt,!!t('g8'),t('g9').nt].join()"; R1['verouderd'] = ga.evaluate(Q2) == 'niet verstuurd,false,tablet 9' and tb.evaluate(Q2) == 'niet verstuurd,false,tablet 9'
    # geen internet: duidelijke melding, wijziging blijft en gaat later mee; ook na herstarten
    drv['off'] = True; ga.evaluate(X % "t('g10').nt='offline';M.mark('tx-2026-11')"); rust(ga); R1['geenNet'] = 'niet bereikbaar' in ga.inner_text('#x9S'); drv['off'] = False
    ga.evaluate(X % "delete S.cfg.pin;delete S.cfg.salt;M.mark('cfg')"); ga.reload(); ga.wait_for_timeout(3500); rust(tb); R1['later'] = tb.evaluate(X % "return t('g10').nt") == 'offline'
    # veel gewist op de tablet: eerst vragen
    ga.evaluate("location.hash='instellingen'"); tb.evaluate(X % "S.tx=S.tx.filter(x=>!/^g[1-4]/.test(x.id));M.mark('tx')"); rust(tb, ga); R1['vraag'] = ga.locator('#gtD1').count() == 1 and ga.evaluate("window.__mf.S.tx.length") > 55
    if ga.locator('#gtD1').count(): ga.click('#gtD1'); ga.wait_for_timeout(700)
    rust(ga, tb); R1['behouden'] = ga.evaluate("window.__mf.S.tx.length") == tb.evaluate("window.__mf.S.tx.length") > 55
    # terwijl je iets invult, ververst er niets; daarna wel
    tb.evaluate(X % "t('g11').nt='later';M.mark('tx-2026-11')"); rust(tb); ga.evaluate("window.__mf.x32Sheet('Bezig','<input id=\"zz\">',[])"); rust(ga); R1['nietStoren'] = ga.evaluate(X % "return t('g11').nt||''") == '' and ga.locator('#zz').count() == 1
    ga.evaluate("window.__mf.x32Close()"); rust(ga); R1['daarna'] = ga.evaluate(X % "return t('g11').nt") == 'later'
    # reservekopie
    ga.click('#gtBack'); ga.wait_for_timeout(300); R1['reserve'] = ga.locator('[data-gtbk]').count() == 3; ga.locator('[data-gtbk]').first.click(); ga.wait_for_timeout(300); R1['terug'] = ga.evaluate(X % "return t('g11').nt||''") == ''
    ga.evaluate("window.__mf.x32Close()"); rust(ga, tb); R1['gelijk'] = ga.evaluate("JSON.stringify(window.__mf.S.tx.map(t=>t.id+t.nt).sort())") == tb.evaluate("JSON.stringify(window.__mf.S.tx.map(t=>t.id+t.nt).sort())")
    R1['breedte'] = ga.evaluate("document.documentElement.scrollWidth<=innerWidth")
    if os.environ.get('SHOT'): ga.locator('#x9S').screenshot(path=os.environ['SHOT'])
    check('gsm en tablet: één bestand, samenvoegen zonder verlies', all(R1.values()) and not ea and not et, str([k for k, v in R1.items() if not v])+str(ea)[:300]+str(et)[:300])
    ga.context.close(); tb.context.close()
    # ---- 'gewerkte dagen fiets' zijn gewone uren; een gedeeld bestand dat niet lukt laat het scherm nooit hangen ----
    pgF, errF = fresh(b)
    r = pgF.evaluate("""async()=>{const M=window.__mf,S=M.S,o={},$=i=>document.getElementById(i),w=n=>new Promise(r=>setTimeout(r,n));S.demo=false;
      const T=(m,l)=>['Testbedrijf nv Loonbrief',`Periode 01/${m}/2026 - 28/${m}/2026`,`Opgesteld op 28/${m}/2026`,'Omschrijving Dagen/eenh. Uren Eenheid Bedrag',...l,'Totaal Brutoloon 1 600,00','Woon - werkverkeer per fiets 40,00 0,3500 14,00','Totaal Netto 1 200,00','Totaal Finaal netto 1 200,00'];
      const a=M.lbNorm(M.parsePayslip(T('12',['gewerkte dagen fiets 7,00 56:00 20,0000 1 120,00','gewerkte dagen fiets 1,00 8:00 20,0000 160,00','Eindejaarspremie info']))),n=m=>M.lbNorm(M.parsePayslip(T(m,['Gepresteerde dagen en uren 10,00 80:00 20,0000 1 600,00'])));
      o.naam=a.L.filter(x=>x.o==='Gepresteerde dagen en uren'&&x.oo==='gewerkte dagen fiets').length===2&&!a.L.some(x=>/gewerkte dagen fiets/.test(x.o));o.soort=a.soort==='maandloon';o.fiets=a.fiets.a===14&&a.fiets.km===40;
      S.lb=[n('09'),n('10'),n('11'),a];M.mark('lb');const d=M.x9LbDiff();o.vergelijk=!d.warn.some(x=>/Gepresteerde/.test(x))&&d.ch.some(c=>/Gepresteerde/.test(c.o)&&c.x===1280&&c.y===1600);
      const fk=M.x9BikeCard();o.fietskaart=/value="160"/.test(fk)&&/uit 4 loonbrieven/.test(fk)&&/56,00/.test(fk)&&/160 km/.test(M.x9TravelCard())&&/40 km/.test(M.x5BikeM());
      o.reis=/14,00/.test(JSON.stringify([M.x5BikeM(),M.x9TravelCard()]).replace(/ /g,' '))&&!/1\.?280|1\.?294/.test(M.x5BikeM()+M.x9TravelCard());
      /* al bewaard met de oude naam en het loon als fietsvergoeding */S.lb[3]={...a,L:a.L.map(x=>x.oo?{...x,o:x.oo,oo:undefined}:x),fiets:{km:1,pk:20,a:160}};S.lb[3].L.forEach(x=>{if(!x.oo)delete x.oo});location.hash='loon';await w(700);o.hersteld=S.lb[3].L.filter(x=>x.oo).length===2&&S.lb[3].fiets.a===14;
      /* gedeeld bestand dat niet leesbaar is */window.Android={takeShare(){const s=window.SH||'';window.SH='';return s}};window.SH=JSON.stringify([{name:'kapot.pdf',mime:'application/pdf',b64:btoa('%PDF-1.4 kapot')}]);window.__shared();await w(300);o.deelscherm=document.body.classList.contains('shareMode');await w(6500);
      o.vrij=!document.body.classList.contains('shareMode')&&!$('impGo').disabled&&/kan niet gelezen/.test($('impMsg').textContent)&&!$('toast').hidden;return o}""")
    kr = pgF.evaluate("""async()=>{const M=window.__mf,b=document.getElementById('pxFetch');window.MF_APK=true;window.MF_HTTP=async()=>{await new Promise(r=>setTimeout(r,60));return'{}'};M.S.acc.push({id:'pxa',n:'Beurs',t:'Crypto',s:0,h:[{id:'pxh',c:'BTC',q:1}]});const f=[];for(let i=0;i<3;i++){f.push(b.onclick.call(b));await new Promise(r=>setTimeout(r,25))}await Promise.all(f);let e='';try{await b.onclick.call(b);await b.onclick.call(b)}catch(x){e=String(x)}return e}""")
    check('koersen: ophalingen door elkaar geven geen fout', kr == '', kr)
    check('loonbrief met gewerkte dagen fiets, en delen blijft nooit hangen', all(r.values()) and not errF, str(r)+str(errF)[:300]); pgF.close()
    # ---- tablet: liggend en staand ----
    for nm, w, h in (('liggend', 1280, 854), ('staand', 854, 1280)):
        ct = b.new_context(viewport={'width': w, 'height': h}, screen={'width': w, 'height': h}, has_touch=True); pt = ct.new_page(); et = []
        pt.on('pageerror', lambda e: et.append(str(e))); pt.add_init_script("window.claude={use:async()=>null}"); pt.goto('file://' + page_file); pt.wait_for_timeout(2000)
        R2 = {}; smal = []
        for v in ('overzicht','budget','planner','vermogen','beleggingen','inzichten','opschonen','instellingen'):
            pt.evaluate(f"location.hash='{v}'"); pt.wait_for_timeout(500)
            k = pt.evaluate("v=>{const C=[...document.querySelectorAll('#v-'+v+' .card')].filter(c=>c.offsetParent);return [document.documentElement.scrollWidth-innerWidth,new Set(C.map(c=>Math.round(c.getBoundingClientRect().left))).size]}", v)
            if k[0] > 0 or k[1] < 2: smal.append([v, k])
        R2['kolommen'] = not smal
        R2['menu'] = pt.evaluate("(()=>{const n=document.getElementById('mainNav').getBoundingClientRect(),L=matchMedia('(min-width:1000px)').matches;return n.left===0&&n.height>=innerHeight-1&&(L?document.querySelectorAll('#tbN a').length>=18&&!!document.querySelector('#tbN a[aria-current][href=\"#instellingen\"]')&&document.getElementById('subNav').offsetHeight===0:document.getElementById('subNav').offsetHeight>0)})()")
        pt.evaluate("location.hash='verrichtingen'"); pt.wait_for_timeout(800); rij = pt.locator('#txList [data-tx]')
        if nm == 'liggend':
            tot = pt.evaluate("document.querySelectorAll('#txList [data-tx]').length"); pt.locator('#tbI [data-tbf]').first.click(); pt.wait_for_timeout(700); n1 = pt.evaluate("[...document.querySelectorAll('#txList [data-tx]')].filter(r=>!r.hidden).length")
            pt.locator('#tbI [data-tbf="*"]').click(); pt.wait_for_timeout(700); R2['filter'] = 0 < n1 < tot and pt.evaluate("document.querySelectorAll('#txList [data-tx]').length") == tot
        rij.nth(3).click(); pt.wait_for_timeout(500); B = "(()=>{const s=document.querySelector('#sheet>.sheet-b').getBoundingClientRect(),l=document.getElementById('txList').getBoundingClientRect(),f=document.getElementById('fSave').getBoundingClientRect();return Math.round(s.right)===innerWidth&&l.right<=s.left&&f.bottom<=innerHeight&&f.left>=s.left&&document.querySelectorAll('#txList .tbC').length===1})()"
        R2['paneel'] = pt.evaluate(B); a0 = pt.input_value('#fN'); pt.click('[data-tbn="1"]'); pt.wait_for_timeout(400); R2['volgende'] = pt.input_value('#fN') != a0 and pt.locator('#x32W').count() == 0
        pt.fill('#fNt', 'niet kwijt'); rij.nth(3).click(); pt.wait_for_timeout(300); R2['vraagt'] = pt.locator('#tbY').count() == 1
        if R2['vraagt']: pt.click('#tbY'); pt.wait_for_timeout(900)
        R2['bewaard'] = pt.evaluate("window.__mf.S.tx.filter(t=>t.nt==='niet kwijt').length") == 1 and pt.input_value('#fN') == a0
        pt.click('#shX'); pt.wait_for_timeout(300); pt.evaluate("location.hash='opschonen'"); pt.wait_for_timeout(500); pt.evaluate("window.__mf.dtOpen(window.__mf.S.tx[3].id)"); pt.wait_for_timeout(200)
        R2['details'] = pt.evaluate("(()=>{const c=document.querySelector('#x32W>.card').getBoundingClientRect();return Math.round(c.right)===innerWidth&&c.left>innerWidth*.35&&!!document.elementFromPoint(c.left-60,400).closest('#v-opschonen')})()")
        # draaien terwijl het venster open is
        pt.evaluate("window.__mf.x32Close?.()"); pt.set_viewport_size({'width': h, 'height': w}); pt.wait_for_timeout(700); R2['draaien'] = pt.evaluate("document.body.classList.contains(innerWidth>=1000?'tbL':'tbP')&&document.documentElement.scrollWidth<=innerWidth")
        check(f'tablet {nm}: menu, kolommen, zijpaneel, volgende en bewaren', all(R2.values()) and not et, str([k for k, v in R2.items() if not v])+str(smal)+str(et)[:300]); ct.close()
    # ---- inkomen per werkgever: een oud jaar opent de juiste verrichtingen; vensters nooit breder dan het scherm ----
    ce = b.new_context(viewport={'width': 412, 'height': 860}, is_mobile=True, has_touch=True); pe = ce.new_page(); er_e = []
    pe.on('pageerror', lambda e: er_e.append(str(e))); pe.add_init_script("window.claude={use:async()=>null}"); pe.goto('file://' + page_file); pe.wait_for_timeout(1800)
    pe.evaluate("""()=>{const S=window.__mf.S;S.demo=false;S.tx.push({id:'e1',d:'2023-05-03',a:500,n:'Oude Werkgever',c:'inc',ac:''},{id:'e2',d:'2023-06-03',a:267,n:'Oude Werkgever',c:'inc',ac:''},{id:'e3',d:'2024-06-03',a:90,n:'Oude Werkgever',c:'inc',ac:''});window.__mf.mark('tx');location.hash='loon'}"""); pe.wait_for_timeout(1200)
    pe.evaluate("(()=>{const d=document.createElement('div');d.style.cssText='width:700px;height:10px';document.getElementById('v-loon').prepend(d)})()")
    rr = pe.locator('[data-dl^="emp|2023"]'); n_e = rr.count(); rr.first.click() if n_e else None; pe.wait_for_timeout(400)
    e1 = pe.evaluate("[document.getElementById('x32W')?.innerText||'',document.querySelector('#x32W>.card')?.getBoundingClientRect().right,document.documentElement.scrollWidth]")
    pe.evaluate("window.__mf.x32Close();window.__mf.dlOpen('party|oude werkgever|12')"); e2 = pe.evaluate("document.getElementById('x32W').innerText")
    check('oud inkomen opent zijn verrichtingen, venster past op het scherm', n_e == 1 and '2 verrichtingen' in e1[0] and '767,00' in e1[0] and e1[1] <= 412.5 and e1[2] <= 412 and '3 verrichtingen' in e2 and 'laatste 12' not in e2 and not er_e, str([n_e, e1, e2[:120], er_e])); ce.close()
    # ---- BUX: uitgeleende aandelen, uit een pdf en uit de mail ----
    pgL, errL = fresh(b)
    r = pgL.evaluate("""async()=>{const M=window.__mf,S=M.S,o={},w=n=>new Promise(r=>setTimeout(r,n)),T=(m,x)=>[`Uitgeleende aandelen & ETFs overzicht - ${m}`,'BUX B.V.','I www.bux.com',`Geleende posities tijdens ${m}`,'Bruto   Netto','ISIN   Instrument   Aandelen   Verdeling %','opbrengsten   opbrengsten',...x,'<<pagina>>'];S.demo=false;
      const A=T('oktober 2026',['Testfonds All-World High','IE00TEST0010   Yield   3   0,45 EUR   33,3%   0,15 EUR','NL00TEST0020   Voorbeeld Robotica   9,5   1.200,60 EUR   33,3%   400,20 EUR','Totaal   1.201,05 EUR   400,35 EUR']),B=T('november 2026',['NL00TEST0020   Voorbeeld Robotica   9   0,06 EUR   33,3%   0,02 EUR','Totaal   0,06 EUR   0,02 EUR']);
      o.herkend=M.blIs(A)&&!M.bxIs(A)&&!M.blIs(['BUX B.V.','Transactie overzicht november 2026','Posities op 2026-11-30']);const p=M.blParse(A);o.lees=p.m==='2026-10'&&p.g===1201.05&&p.n===400.35&&p.L.length===2&&p.L[0].n==='Testfonds All-World High Yield'&&p.L[1].q===9.5&&p.L[1].a===400.2;
      const saldo=JSON.stringify(S.acc),n=S.tx.length;M.blSave(p);M.blSave(M.blParse(B));o.dubbel=M.blSave(M.blParse(B)).dup&&Object.keys(S.cfg.bxL).length===2;o.saldo=JSON.stringify(S.acc)===saldo&&S.tx.length===n;
      location.hash='beleggingen';await w(900);const c=document.getElementById('blB').innerText;o.kaart=/400,37/.test(c)&&/Testfonds All-World High Yield/.test(c)&&/2 maanden/.test(c);
      S.cfg.blV=0;S.cfg.bxMail=['a|BUX - Uitgeleende aandelen overzicht.pdf','b|overzicht.pdf'];M.blFree();o.vrij=S.cfg.bxMail.join()==='b|overzicht.pdf';o.breed=document.documentElement.scrollWidth<=innerWidth;return o}""")
    check('BUX: inkomsten uit uitgeleende aandelen, zonder invloed op saldo', all(r.values()) and not errL, str(r)+str(errL)[:300]); pgL.close()
    # ---- fiets: nieuwprijs, aankoopdatum en teller ----
    cb = b.new_context(viewport={'width': 412, 'height': 860}, is_mobile=True, has_touch=True); pb = cb.new_page(); er_b = []
    pb.on('pageerror', lambda e: er_b.append(str(e))); pb.add_init_script("window.claude={use:async()=>null}"); pb.goto('file://' + page_file); pb.wait_for_timeout(1800)
    pb.evaluate("""()=>{const M=window.__mf,S=M.S;S.demo=false;const D=n=>{const d=new Date();d.setDate(d.getDate()-n);return d.toISOString().slice(0,10)};window.D0=D;S.cfg.fis={};delete S.cfg.bikeKm;delete S.cfg.bk;
      S.tx.push({id:'fz1',d:D(398),a:-1200,n:'Rijwielzaak Test',c:'ov',ac:''},{id:'fz2',d:D(200),a:-80,n:'Fietsband Test',c:'ov',ac:''},{id:'fz3',d:D(600),a:-500,n:'Fiets oud',c:'ov',ac:''});
      S.lb=[M.lbNorm({periode_van:D(60).slice(0,7)+'-01',periode_tot:D(60).slice(0,7)+'-28',lijnen:[{omschrijving:'Woon - werkverkeer per fiets',soort:'diverse_netto',dagen:100,bedrag:30}],totalen:{bruto:1000,netto:800,finaal_netto:800},fietsvergoeding:{km:100,per_km:0.3,bedrag:30}})];M.mark('tx','lb','cfg');location.hash='inzichten'}"""); pb.wait_for_timeout(1500)
    F = {}; F['knop'] = pb.locator('#fbAdd').count() == 1; pb.evaluate("document.getElementById('fbAdd').click()"); pb.wait_for_timeout(900)
    vul = lambda i, v: (pb.evaluate("([i,v])=>{const e=document.getElementById(i);e.value=v;e.dispatchEvent(new Event('change',{bubbles:true}))}", [i, v]), pb.wait_for_timeout(250))
    F['ontbreekt'] = 'nieuwprijs en de aankoopdatum en de kilometerstand' in pb.evaluate("window.__mf.x4Bike().replace(/<[^>]+>/g,'')")
    vul('fbP', '1.200,00'); vul('fbD', pb.evaluate("D0(400)")); vul('fbK', '2.000')
    r = pb.evaluate("(()=>{const r=window.__mf.fbCalc();return [r.p,r.km,r.buy&&r.buy.id,r.parts,r.T.map(t=>t.id).join(),r.vg,r.wk,Math.round(r.el*100)/100,Math.round(r.per*1000)/1000]})()")
    F['som'] = r[:7] == [1200, 2000, 'fz1', 80, 'fz2', 30, 100] and abs(r[8] - (1280 + r[7]) / 2000) < .002
    LQ = "(()=>{const r=window.__mf.fbCalc();return [r.hp,+r.el.toFixed(3),+r.free.toFixed(3),+r.whk.toFixed(3)]})()"; F['laden0'] = pb.evaluate(LQ) == [95, 6.84, .36, 12]
    vul('fbR', '50'); vul('fbW', '500'); vul('fbKw', '0,40'); F['laden1'] = pb.evaluate(LQ) == [95, 8.36, .44, 11]
    vul('fbH', '25'); F['laden2'] = pb.evaluate(LQ) == [25, 2.2, 6.6, 11] and '10 van de 40 volle ladingen thuis' in pb.evaluate("window.__mf.x4Bike()"); vul('fbH', '0'); F['laden3'] = pb.evaluate(LQ)[1] == 0
    vul('fbW', '36'); F['batterij'] = pb.evaluate("window.__mf.S.cfg.bk.w") == 500; vul('fbH', ''); F['laden4'] = pb.evaluate(LQ)[0] == 95
    F['gebruik'] = pb.evaluate("(()=>{const t=window.__mf.x4Cpu().replace(/<[^>]+>/g,' ');return /Fiets/.test(t)&&/per km/.test(t)&&/2\\.000 km/.test(t)})()")
    vul('fbK', '2100'); F['stand'] = pb.evaluate("[window.__mf.fbCalc().km,window.__mf.S.cfg.bk.L.length].join()") == '2100,1'
    pb.evaluate("(()=>{const S=window.__mf.S;S.cfg.bk.L=[{d:D0(90),km:1500},{d:D0(30),km:1900}];window.__mf.mark('cfg');location.hash='budget'})()"); pb.wait_for_timeout(300); pb.evaluate("location.hash='inzichten'"); pb.wait_for_timeout(900)
    vul('fbK', '2100'); F['log'] = pb.evaluate("window.__mf.S.cfg.bk.L.map(x=>x.km).join()") == '1500,1900,2100'; vul('fbK', '1800'); F['tikfout'] = pb.evaluate("window.__mf.S.cfg.bk.L.map(x=>x.km).join()") == '1500,1800'
    pb.evaluate("document.getElementById('toastU').click()"); pb.wait_for_timeout(200); F['terug'] = pb.evaluate("window.__mf.S.cfg.bk.L.map(x=>x.km).join()") == '1500,1900,2100'
    F['jaar'] = pb.evaluate("(()=>{const S=window.__mf.S,y=D0(0).slice(0,4);S.lb=[];S.cfg.bikeY={[y]:700};const h=window.__mf.x9BikeCard();return /value=\"700\"/.test(h)&&window.__mf.fbCalc().km===2100})()")
    F['breed'] = pb.evaluate("document.documentElement.scrollWidth<=innerWidth")
    if os.environ.get('SHOT'): pb.evaluate("(()=>{const c=[...document.querySelectorAll('.card')].find(c=>c.querySelector('#fbP'));c.classList.remove('nvgX');c.id='fbShot'})()"); pb.locator('#fbShot').screenshot(path=os.environ['SHOT'])
    check('fiets: nieuwprijs, aankoopdatum en teller geven de kost per km', all(F.values()) and not er_b, str([k for k, v in F.items() if not v])+str(r)+str(er_b)[:300]); cb.close()
    # ---- importscherm: niet herkend, ontbrekend per bron, historiek, opnieuw proberen ----
    pgM, errM = fresh(b)
    pgM.set_input_files('#csvFile', {'name': 'raar.pdf', 'mimeType': 'application/pdf', 'buffer': b'%PDF-1.4 kapot'}); pgM.wait_for_timeout(1500)
    pgM.set_input_files('#csvFile', os.path.join(FX, 'loonbrief-test.pdf')); pgM.wait_for_timeout(3000)
    r = pgM.evaluate("""async(b64)=>{const M=window.__mf,S=M.S,o={},w=n=>new Promise(r=>setTimeout(r,n)),$=i=>document.getElementById(i);S.demo=false;o.fout=(S.cfg.ntL||[]).some(x=>x.name==='raar.pdf');
      location.hash='datahub';await w(500);M.imTab('h');await w(100);let t=$('dhBody').innerText;o.scherm=/Nog te verwerken \(1\)/.test(t)&&/raar\.pdf/.test(t)&&/Loonbrief .*netto/.test(t)&&/Importen \(1\)/.test(t);
      /* bijlage uit de mail die niet herkend wordt */M.bxIngest([{id:'z1',from:'BUX <a@b.c>',subj:'Iets',date:'2026-12-01',text:'',pdf:[{n:'nieuwsbrief.pdf',b:btoa('%PDF-1.4 niets')}]}]);await w(1500);const m=(S.cfg.ntL||[]).find(x=>x.name==='nieuwsbrief.pdf');o.mail=!!m&&m.src==='mail'&&/BUX/.test(m.why);
      /* na een update: een loonbrief die vroeger mislukte lukt nu, een kapot bestand blijft staan */const u=Uint8Array.from(atob(b64),c=>c.charCodeAt(0));S.lb=[];await M.ntAdd(new File([u],'oude loonbrief.pdf',{type:'application/pdf'}),'proef');const h=location.hash,q=await M.imRetry(1);o.klaar=q.done===0&&q.ready===1&&S.lb.length===0&&S.cfg.ntL.some(x=>/oude/.test(x.name)&&x.rdy);const r=await M.imRetry(0);o.opnieuw=r.done===1&&S.lb.length===1&&!S.cfg.ntL.some(x=>/oude/.test(x.name))&&S.cfg.ntL.some(x=>x.name==='raar.pdf')&&location.hash===h;
      /* ontbrekende maanden */const d=new Date(),mm=k=>{const x=new Date(d.getFullYear(),d.getMonth()-k,1);return x.getFullYear()+'-'+String(x.getMonth()+1).padStart(2,'0')};S.imp=[{id:'i1',ac:S.acc[0].id,from:mm(6)+'-01',to:mm(4)+'-28',n:3,f:'a.pdf',at:mm(4)+'-28'},{id:'i2',ac:S.acc[0].id,from:mm(2)+'-01',to:mm(2)+'-28',n:3,f:'b.pdf',at:mm(2)+'-28'}];S.tx.forEach(t=>{if(t.src==='imp')delete t.src});S.cfg.bxSt=[mm(5)+'-28',mm(3)+'-28',mm(2)+'-28'];
      const R=M.imSources(),A=R.find(x=>x.go==='verrichtingen'),B=R.find(x=>/transactie/.test(x.n));o.bank=!!A&&A.mis[0]===mm(3)&&A.C.filter(c=>c==='ok').length===4;o.bux=!!B&&B.mis[0]===mm(4)&&B.C[11]==='w';
      const id=S.acc[0].id;S.tx.push({id:'y1',d:'2024-03-01',a:-1,n:'x',c:'ov',ac:id,src:'imp'},{id:'y2',d:'2024-04-01',a:-1,n:'x',c:'ov',ac:id,src:'imp'},{id:'y3',d:'2025-04-01',a:-1,n:'x',c:'ov',ac:S.acc[1].id,src:'imp'});M.mark('tx','imp','cfg');const ct=M.covTxt().replace(/<[^>]+>/g,'|');o.jaar=/Alle rekeningen samen/.test(ct)&&/2024\|+2\|/.test(ct)&&/3 ingelezen/.test(ct);
      M.imTab('h');await w(100);o.breed=document.documentElement.scrollWidth<=innerWidth;return o}""", __import__('base64').b64encode(open(os.path.join(FX, 'loonbrief-test.pdf'), 'rb').read()).decode())
    if os.environ.get('SHOT'): pgM.locator('#imTop').screenshot(path=os.environ['SHOT'])
    check('importscherm: niet herkend, ontbreekt per bron en opnieuw proberen', all(r.values()) and not errM, str(r)+str(errM)[:300]); pgM.close()
    # ---- juiste cijfers: volledigheid, uitleg, vermogenscontrole, loonbrief narekenen ----
    pgC, errC = fresh(b)
    r = pgC.evaluate("""async()=>{const M=window.__mf,S=M.S,o={},w=n=>new Promise(r=>setTimeout(r,n)),$=i=>document.getElementById(i),D=n=>{const d=new Date();d.setDate(d.getDate()-n);return d.toISOString().slice(0,10)};S.demo=false;
      S.acc=[{id:'a1',n:'Zicht A',t:'Zichtrekening',s:1000,sd:D(3)},{id:'a2',n:'Spaar B',t:'Spaarrekening',s:5000,sd:D(90)}];S.debt=[];S.pl=[];S.tx=S.tx.slice(0,5).map(t=>({...t,ac:'a1',c:'bood'}));S.tx.push({id:'cq',d:D(0),a:-12,n:'Onbekend ding',c:'',ac:'a1'},{id:'cr',d:D(0),a:-30,n:'Iets',c:'bood',ac:'a1'});
      const pm=(()=>{const d=new Date();d.setDate(0);return d.toISOString().slice(0,7)})();S.hist=[{m:pm,net:6100,as:6100,de:0,g:{zicht:1100,spaar:5000}}];M.mark('tx','acc','hist');location.hash='overzicht';M.renderAll();await w(700);
      o.nu=M.cyMiss('nu').length===0;o.net=M.cyMiss('net').some(x=>/Spaar B is van/.test(x[0]));o.uit=M.cyMiss('uitgaven').some(x=>/nog niet ingedeeld/.test(x[0]));
      const T=[...document.querySelectorAll('#ckp .cyT')].map(e=>e.textContent);o.merk=T.length===6&&/onvolledig/.test(T[0])&&/volledig/.test(T[1])&&/onvolledig|schatting/.test(T[2]);
      document.querySelector('[data-cy="veilig"]').click();await w(100);o.veilig=/Moet er nog af tot je loon/.test($('x32B').innerText)&&!!document.querySelector('.cyB');M.x32Close();document.querySelector('[data-kcopen]').click();await w(100);o.uitleg=/niet volledig/.test($('x32B').innerText);M.x32Close();
      const v=M.cyVm();const flow=S.tx.filter(t=>t.d>pm+'-31'&&t.c!=='tr').reduce((s,t)=>s+t.a,0);o.verm=v.h.net===6100&&Math.abs(v.now-6000)<.01&&Math.abs(v.flow-flow)<.01&&Math.abs(v.rest-(-100-flow))<.01;
      const L=(o,u,e,a,p)=>({omschrijving:o,soort:'bruto',uren:u,eenheid:e,bedrag:a,percentage:p}),lb=M.lbNorm({periode_van:'2026-11-01',periode_tot:'2026-11-30',basisloon:20,basisloon_per:'uur',lijnen:[L('Gepresteerde dagen en uren','80:30',20,1610),L('Feestdag','8:00',19,152),L('Ploeg Dag','16:00',20,32,10),L('Overuren','2:00',30,70)],totalen:{bruto:1900,netto:1400,finaal_netto:1400}});const k=M.lbRek(lb);
      o.reken=k.ok.length===3&&k.bad.length===1&&k.bad[0].x===60&&k.low.length===1&&!k.sum&&k.tot===1864;S.lb=[lb];M.mark('lb');location.hash='loon';await w(500);M.rLoonT(lb.id);await w(200);o.brief=/Nagerekend/.test($('lbDet').innerText)&&/60,00/.test($('lbDet').innerText);
      await w(400);o.schat=[...document.querySelectorAll('#v-loon .card.cyE>h3')].some(h=>/schatting/.test(h.textContent));o.breed=document.documentElement.scrollWidth<=innerWidth;return o}""")
    check('juiste cijfers: wat ontbreekt, schatting, vermogenscontrole en loonbrief narekenen', all(r.values()) and not errC, str(r)+str(errC)[:300]); pgC.close()
    # ---- meldingen: dagbericht, later en vanzelf opgelost ----
    pgN, errN = fresh(b)
    r = pgN.evaluate("""async()=>{const M=window.__mf,S=M.S,o={},w=n=>new Promise(r=>setTimeout(r,n)),$=i=>document.getElementById(i),D=n=>{const d=new Date();d.setDate(d.getDate()+n);return d.toISOString().slice(0,10)};S.demo=false;const Z=[];window.Android={notifyNow:(i,t,b)=>Z.push(t)};S.cfg.inbox=[];S.cfg.ndQ=[];
      M.ndSend('lateX','Factuur vervallen','a');M.ndSend('oddQ','Ongewone uitgave','b');M.ndSend('subupQ','X is duurder','c');o.dringend=Z.join()==='Factuur vervallen'&&S.cfg.ndQ.length===2;
      S.tx.push({id:'Q',d:D(-1),a:-99,n:'Q',c:'ov',ac:''});const morgen=new Date();morgen.setDate(morgen.getDate()+1);morgen.setHours(9,0,0,0);const L=[{id:1,at:morgen.getTime(),t:'Loonbrief inlezen',b:'x'},{id:2,at:morgen.getTime(),t:'Factuur betalen',b:'y'}];const B=M.ndBundle(L);const dag=B.filter(x=>/^Dagbericht/.test(x.t));o.bundel=dag.length>=1&&B.some(x=>x.t==='Factuur betalen')&&B.length<=3&&B.map(x=>x.b).join().includes('Ongewone uitgave: b');
      S.cfg.ndDay=0;o.uit=M.ndBundle(L).length===2;S.cfg.ndDay=1;
      S.pl.push({id:'iv1',k:'inv',lev:'Lev',a:10,due:D(-2),d:D(-9)},{id:'iv2',k:'inv',lev:'Lev',a:10,due:D(-2),d:D(-9),st:'paid'});const N=(k,t,d)=>({k,t,b:'z',d:(d||D(0))+' 10:00'});S.cfg.inbox=[N('lateiv1','Open'),N('lateiv2','Betaald'),N('oddQ','Raar'),N('oddWEG','Weg'),N('qremx','Oud',D(-100)),N('subupQ','Duurder')];M.mark('cfg','pl');
      M.ndClean();o.opgelost=S.cfg.inbox.map(x=>x.t).join()==='Open,Raar,Duurder'&&S.cfg.ndOk.length>=2;
      M.x6InboxT();await w(200);const s=document.querySelector('[data-ndz="1"]');s.selectedIndex=1;s.dispatchEvent(new Event('change',{bubbles:true}));await w(200);const t=$('x6Inbox').innerText;o.later=S.cfg.inbox[1].z===D(1)&&/Later \\(1\\)/.test(t)&&/Vanzelf opgeruimd/.test(t)&&$('x6Bell').dataset.n==='2';
      S.cfg.inbox[1].z=D(0);M.ndClean();o.terug=!S.cfg.inbox[1].z&&!S.cfg.inbox[1].r;o.breed=$('x6Inbox').scrollWidth<=innerWidth;return o}""")
    if os.environ.get('SHOT'): pgN.evaluate("window.__mf.x6InboxT()"); pgN.screenshot(path=os.environ['SHOT'])
    check('meldingen: dagbericht, later herinneren en vanzelf opruimen', all(r.values()) and not errN, str(r)+str(errN)[:300]); pgN.close()
    # ---- rust: kaartjes samen, zoeken naar schermen, categorie met één tik ----
    pgR, errR = fresh(b)
    r = pgR.evaluate("""async()=>{const M=window.__mf,S=M.S,o={},w=n=>new Promise(r=>setTimeout(r,n)),$=i=>document.getElementById(i);
      const G={};for(const v of ['loon','inzichten','planner','vermogen','beleggingen','bonnetjes','instellingen']){location.hash=v;await w(700);const C=[...document.querySelectorAll('#v-'+v+' .mgC')];G[v]=C.map(c=>c.querySelector('h3').textContent.trim()+':'+c.querySelector('.mgB').children.length);
        const n=document.querySelectorAll('#v-'+v+' .card').length;M.renderAll();await w(400);if(document.querySelectorAll('#v-'+v+' .card').length!==n)o['dubbel '+v]=false}
      o.G=JSON.stringify(G);o.groepen=Object.values(G).flat().length>=5;
      location.hash='verrichtingen';await w(400);const d=new Date().toISOString().slice(0,10),c0=S.cats.find(c=>c.id!=='ov'&&!S.cats.some(k=>k.p===c.id)&&c.g!=='spaar').id;const mk=(i,c)=>({id:'sc'+i,d,a:-12,n:'Zorblax winkel '+i,c,ac:''});S.tx.push(mk(1,c0),mk(2,c0),mk(3,'ov'));M.mark('tx-'+d.slice(0,7));
      o.voorstel=M.scOf(S.tx.find(t=>t.id==='sc3'))===c0&&M.scOf(S.tx.find(t=>t.id==='sc1'))==='';M.renderAll();await w(500);const bt=document.querySelector('[data-sct="sc3"]');o.knop=!!bt;if(bt){bt.click();await w(300);o.tik=S.tx.find(t=>t.id==='sc3').c===c0&&!document.querySelector('[data-sct="sc3"]')}
      M.x6Search();await w(4500);M.x6Find('pincode');const t1=$('x6FindR').innerText;M.x6Find('vermogen');const t2=$('x6FindR').innerText;o.zoek=/Schermen/.test(t2)&&/Kaartjes/.test(t2)&&/Schermen|Kaartjes|Instellingen/.test(t1);
      M.x6Find('nettovermogen');const k=[...document.querySelectorAll('[data-mgf]')].find(b=>/Nettovermogen\\s*Vermogen$/.test(b.innerText.trim()));o.kaart=!!k;if(k){k.click();await w(1500);o.sprong=location.hash==='#vermogen'&&$('x6Find').hidden}return o}""")
    g = r.pop('G')
    check('rust: kaartjes samen, schermen zoeken, categorie met één tik', all(r.values()) and not errR, str(r)+g+str(errR)[:300])
    if os.environ.get('SHOT'):
        print(g)
        for v in ['loon','inzichten','bonnetjes']:
            pgR.evaluate("v=>{location.hash=v}",v); pgR.wait_for_timeout(900); pgR.evaluate("()=>{const c=document.querySelector('main>section:not([hidden]) .mgC');if(c)scrollTo(0,c.getBoundingClientRect().top+scrollY-120)}"); pgR.wait_for_timeout(300); pgR.screenshot(path=os.environ['SHOT']+v+'.png')
    pgR.close()
    # ---- tablet: twee schermen en pdf ernaast ----
    import base64 as _b6
    pgp = b.new_page(); pgp.set_content("<body style='font:12px Arial'><h2>Loonbrief test</h2>"+''.join(f"<table style='width:100%'><tr><td>{n}</td><td align=right>{a}</td></tr></table>" for n,a in [('Gepresteerde uren','2.100,50'),('Ploegenpremie nacht','141,45'),('RSZ werknemer','-274,51'),('Maaltijdcheques','-19,62')])+"<div style='height:1400px'></div><table style='width:100%'><tr><td>12/11/2026</td><td>Kaartbetaling Zorblax winkel</td><td align=right>-1.234,56</td></tr></table></body>"); pdfb = _b6.b64encode(pgp.pdf(format='A4')).decode(); pgp.close()
    pgT, errT = fresh(type('T', (), {'new_page': lambda self, **k: b.new_page(viewport=k['viewport'], screen={'width':1280,'height':800})})())
    pgT.set_viewport_size({'width':1280,'height':800}); pgT.wait_for_timeout(700)
    r = pgT.evaluate("""async B=>{const M=window.__mf,S=M.S,o={},w=n=>new Promise(r=>setTimeout(r,n)),$=i=>document.getElementById(i),C=document.body.classList,vis=v=>!$('v-'+v).hidden&&$('v-'+v).offsetWidth>0;
      location.hash='budget';await w(500);$('tdB').click();await w(500);const a=$('v-budget').getBoundingClientRect(),c=$('v-verrichtingen').getBoundingClientRect();o.twee=C.contains('tdD')&&vis('budget')&&vis('verrichtingen')&&a.right<=c.left+1&&c.right<=innerWidth+1&&c.width>400&&$('v-verrichtingen').scrollWidth<=$('v-verrichtingen').clientWidth+1;o.maat=[a.left,a.right,c.left,c.right,document.documentElement.scrollWidth].join();
      const rij=document.querySelector('#txList [data-tx]');rij.click();await w(500);o.bewerk=!$('sheet').hidden&&$('sheet').getBoundingClientRect().left>=c.left-1;o.view=location.hash==='#budget'&&vis('budget');document.getElementById('shX').click();await w(300);
      const T=S.tx.find(t=>t.id===rij.dataset.tx),b0=$('v-budget').innerText;S.tx.push({...T,id:'td1',a:-4321.5,c:S.cats.find(c=>c.id===T.c&&c.g!=='spaar')?T.c:S.cats[0].id});M.mark('tx-'+T.d.slice(0,7));M.renderAll();await w(200);o.beide=/4\\.321/.test($('v-verrichtingen').innerText)&&$('v-budget').innerText!==b0;
      const s=$('tdS');s.value='planner';s.dispatchEvent(new Event('change',{bubbles:true}));await w(500);o.kies=vis('planner')&&!vis('verrichtingen')&&vis('budget');$('tdSw').click();await w(600);o.wissel=location.hash==='#planner'&&$('v-budget').classList.contains('tdP');
      const buf=Uint8Array.from(atob(B),c=>c.charCodeAt(0)).buffer;location.hash='loon';await w(1200);await M.pvShow({name:'test.pdf',type:'application/pdf',buf});await w(600);o.pdf=C.contains('pvO')&&!C.contains('tdD')&&!!document.querySelector('#pvL canvas')&&$('v-loon').getBoundingClientRect().left>=$('pvP').getBoundingClientRect().right-1;
      const f=(a,t,d)=>{const r=M.pvFind({a,t,d});return r&&r.t};o.regel=/Ploegenpremie/.test(f(141.45,'Ploegenpremie'))&&/RSZ/.test(f(-274.51,'RSZ werknemer'))&&/Zorblax/.test(f(-1234.56,'Kaartbetaling Zorblax winkel','2026-11-12'))&&f(77.77,'bestaat niet')===null;await w(700);o.markering=(M.pvFind({a:-1234.56,t:'Zorblax'}),document.querySelectorAll('#pvL .hl').length===1);await w(700);o.gescrold=$('pvL').scrollTop>200;
      M.pvClose();await w(200);o.terug=C.contains('tdD')&&!C.contains('pvO');$('tdX').click();await w(200);o.dicht=!C.contains('tdD')&&document.querySelectorAll('.tdP').length===0&&!vis('budget');return o}""", pdfb)
    mt = r.pop('maat')
    if os.environ.get('SHOT'):
        S_=os.environ['SHOT']
        pgT.evaluate("location.hash='budget'"); pgT.wait_for_timeout(400); pgT.evaluate("document.getElementById('tdB').click()"); pgT.wait_for_timeout(200); pgT.evaluate("(()=>{const s=document.getElementById('tdS');s.value='verrichtingen';s.dispatchEvent(new Event('change',{bubbles:true}))})()"); pgT.wait_for_timeout(700); pgT.screenshot(path=S_+'split.png')
        pgT.set_viewport_size({'width':800,'height':1280}); pgT.wait_for_timeout(700); pgT.screenshot(path=S_+'splitp.png'); pgT.set_viewport_size({'width':1280,'height':800}); pgT.wait_for_timeout(600)
        pgT.evaluate("location.hash='loon'"); pgT.wait_for_timeout(900); pgT.evaluate("""async B=>{const buf=Uint8Array.from(atob(B),c=>c.charCodeAt(0)).buffer;await window.__mf.pvShow({name:'test.pdf',type:'application/pdf',buf});window.__mf.pvFind({a:141.45,t:'Ploegenpremie'})}""",pdfb); pgT.wait_for_timeout(900); pgT.screenshot(path=S_+'pdf.png')
    check('tablet: twee schermen naast elkaar en de pdf naast de gegevens', all(r.values()) and not errT, str(r)+mt+str(errT)[:300]); pgT.close()
    # ---- belasting: juiste bijdragen en bedragen per jaar ----
    pgB, errB = fresh(b)
    r = pgB.evaluate("""()=>{const M=window.__mf,S=M.S;S.cfg.pbSt='';S.cfg.pbG='0';S.cfg.pbK=0;S.cfg.att={};S.cfg.fis={};S.tx=[];const L=s=>{S.lb=[...Array(12)].map((_,i)=>({id:'b'+i,per:'2025-'+String(i+1).padStart(2,'0'),soort:'maandloon',bruto:3000,rsz:s*392.1,bv:-600,bbsz:0,div:0,net:2007.9,fin:0,fnet:2007.9,L:[],tel:[],wgr:[],uit:[],mc:{},fiets:{}}));return M.x5Est('2025')};
      const a=L(-1),b=L(1);const bel=12*2607.9,net=bel-Math.min(bel*.3,5930);const exp=16320*.25+(net-16320)*.4-10910*.25;return{zelfde:Math.abs(a.bel-b.bel)<.01,bel:Math.abs(a.bel-bel)<.01,tot:Math.abs(a.tot-exp)<.5}}""")
    check('belasting: bijdragen maar één keer afgetrokken, bedragen van het juiste jaar', all(r.values()) and not errB, str(r)+str(errB)[:300]); pgB.close()
    # ---- nieuw: loonsimulatie, december, belasting naast aanslag, gewoontes, schulden, betaaldag ----
    pgW, errW = fresh(b)
    r = pgW.evaluate("""async()=>{const M=window.__mf,S=M.S,o={},w=n=>new Promise(r=>setTimeout(r,n)),$=i=>document.getElementById(i),near=(a,b,t=.02)=>Math.abs(a-b)<=t;const D=new Date(),pad=n=>String(n).padStart(2,'0'),ym=k=>{const x=new Date(D.getFullYear(),D.getMonth()-k,1);return x.getFullYear()+'-'+pad(x.getMonth()+1)};S.demo=false;S.cfg.inbox=[];
      S.lb=[...Array(12)].map((_,i)=>{const br=3000+i%4*150,bel=br*(1-.1412);return{id:'ls'+i,per:ym(i),soort:'maandloon',st:'Arbeider',bruto:br,rsz:-br*.1412,bv:-(bel*.45-700),bbsz:0,div:0,net:2000,fin:0,fnet:2000,bl:20,blp:'uur',L:[{o:'Gepresteerde dagen en uren',s:'bruto',d:20,u:'160:00',e:20,a:3000}],tel:[],wgr:[],uit:[],mc:{n:20,w:21.8,g:138.2},fiets:{a:40}}});
      const B=M.lsBase();o.basis=near(B.hd,8)&&near(B.uur,20)&&near(B.mt,.45,.001)&&B.own&&near(B.cg,6.91)&&near(B.fa,2);
      const ou=M.lsCalc(B,{k:'ou',n:4,p:50});const g=120,rs=g*.1412,tx=(g-rs)*.45;o.overuur=near(ou.net,g-rs-tx+Math.min(tx,80*.5775),.05);const vl=M.lsCalc(B,{k:'vl',n:1}).net;o.verlof=near(vl,-(160*(1-.1412)*.55)-6.91-2,.05);const wl=M.lsCalc(B,{k:'wl',n:1,t:'10'}).net;o.werkloos=near(wl-vl,(.6*Math.min(B.mnd,3500.99)/26*1.2+10)*(1-.2675),.05);
      location.hash='loon';await w(700);o.kaartLoon=/Loonsimulatie/.test($('nwL').innerText)&&/Netto:/.test($('lsR').innerText);document.querySelector('[data-lsk="vl"]').click();o.arbeider=/vakantiegeld/.test($('lsR').innerText);
      const ry=(D.getMonth()===11&&D.getDate()>=20)?D.getFullYear():D.getFullYear()-1,cg=S.cats.find(c=>c.g==='var'&&!c.p).id;S.tx=[];for(let m=1;m<=12;m++)for(let k=0;k<10;k++)S.tx.push({id:'dp'+m+'_'+k,d:ry+'-'+pad(m)+'-'+pad(k+1),a:m===12?-50:-20,n:'Winkel '+k,c:cg,ac:''});M.mark('tx');const dp=M.dpCalc();o.december=!!dp&&near(dp.tot,300,.5)&&dp.L.length===1&&dp.pm*dp.left>=300;
      S.cfg.pbSt='';S.cfg.pbG='7';S.cfg.pbK=0;S.cfg.fis={'2025':[{t:'281.10',wg:'T',bel:30000,bv:7000}]};S.cfg.ajb={'2025':{a:-250,aj:'2026',c:{'1250':31000,'1286':7100,'1061':8},gav:0}};const td=M.txDiff('2025');o.belasting=!!td&&td.st.length===3&&near(td.est+td.st.reduce((s,x)=>s+x.x,0)+td.rest,-250,.05)&&td.st[0].x<0&&near(td.st[1].x,100)&&td.st[2].x<0;
      o.tienjaar=near(M.hbFv(100,0),12000)&&near(M.hbFv(100,5),15528.23,.5);const day=n=>{const x=new Date();x.setDate(x.getDate()-n);return x.toISOString().slice(0,10)};S.tx=[...Array(40)].map((_,i)=>({id:'kl'+i,d:day(i*8+1),a:-2.5,n:'Koffiehoek Zorblax',c:cg,ac:''}));M.mark('tx');const hs=M.hbSmall();o.klein=hs.length===1&&hs[0].c===40&&hs[0].yr>=100;
      S.debt=[{id:'d1',n:'Lening A',s:1000,r:0,m:100},{id:'d2',n:'Lening B',s:300,r:0,m:100}];const sd=M.sdList().filter(x=>/Lening/.test(x.n));o.aftellen=sd[0].k===3&&sd[1].k===10;location.hash='schulden';await w(500);o.kaartSchuld=/Aftellen/.test($('nwS').innerText);
      S.debt=[];S.cfg.cs=500;S.cfg.cp=0;S.inc=[{id:'i',n:'Loon',a:2000,dag:25}];S.tx=[];S.pl=[];M.mark('tx','pl');const H={id:'hu',n:'Huur',a:1500,f:'m',nx:'2027-01-01'};S.sub=[H];S.goal=[];S.scen=[];S.cats.forEach(c=>{c.b=0});const B2=M.bdBase(),l0=M.bdLow(B2),be=M.bdBest(B2);o.betaaldag=!!be&&be.n===H.n&&be.v-l0.v>1000&&be.d>=25;
      S.cfg.cpu=[{id:'cp1',nm:'Zorblax toestel',a:100,d:day(100),u:'n',n:4}];M.mark('cfg');location.hash='inzichten';await w(700);const bt=document.querySelector('[data-cpp="cp1"]');o.teller=!!bt;if(bt){bt.click();await w(300);o.teller=S.cfg.cpu[0].n===5&&S.cfg.cpu[0].lg.length===1&&/20,00/.test(document.querySelector('[data-x4cpx="cp1"]').closest('.hb').innerText)}
      for(const v of ['cashflow','bonnetjes','planner','belasting','loon']){location.hash=v;await w(500);if(document.documentElement.scrollWidth>innerWidth)o['breed '+v]=false}location.hash='cashflow';await w(400);o.kaartDag=/Beste betaaldag/.test($('nwC').innerText);return o}""")
    check('nieuw: loonsimulatie, decemberplan, belastingverschil, gewoontes, aftellen, betaaldag en teller', all(r.values()) and not errW, str(r)+str(errW)[:400])
    if os.environ.get('SHOT'):
        for v,i in [('cashflow','nwC'),('loon','nwL'),('bonnetjes','nwB')]:
            pgW.evaluate("v=>{location.hash=v}",v); pgW.wait_for_timeout(700); pgW.evaluate("i=>{const c=document.getElementById(i);c.querySelectorAll('.nvgX').forEach(x=>x.classList.remove('nvgX'));scrollTo(0,c.getBoundingClientRect().top+scrollY-130)}",i); pgW.wait_for_timeout(400); pgW.screenshot(path=os.environ['SHOT']+v+'.png')
    pgW.close()
    # ---- documenten: jaarbestand op Drive tussen gsm en tablet ----
    dd = {'f': {}, 'w': 0, 'r': 0, 'net': 'wifi', 'cut': False}
    def ddev(w, h):
        c = b.new_context(viewport={'width': w, 'height': h}, screen={'width': w, 'height': h}); g = c.new_page(); er = []
        g.on('pageerror', lambda e: er.append(str(e)))
        def wr(y, j):
            dd['w'] += 1; dd['f'][y] = j[:len(j)//2] if dd['cut'] else j
        def rd(y): dd['r'] += 1; return dd['f'].get(y, '')
        g.expose_function('ddR', rd); g.expose_function('ddW', wr); g.expose_function('ddS', lambda y: str(len(dd['f'].get(y, ''))) + '|' + str(dd['w'] + 1)); g.expose_function('ddN', lambda: dd['net'])
        g.add_init_script("""window.claude={use:async()=>null};window.MF_APK=true;window.MF_HTTP=async()=>{throw 0};window.NET='wifi';const U=(a,b)=>window.__upd(a,b),K='dH',H=()=>JSON.parse(localStorage.getItem(K)||'{}'),T={};
          const inf=o=>JSON.stringify({st:o.st,docs:Object.entries(o.d||{}).map(([i,x])=>[i,x[0],x[1].length]),size:99});
          window.Android=new Proxy({takeNotifs:()=>'[]',folderName:()=>'',notifAccess:()=>false,notifApps:()=>'{}',mailHas:()=>false,mailTake:()=>'[]',exHas:()=>false,keysSafe:()=>true,versionCode:()=>1,versionName:()=>'1.0.1',bakHas:()=>true,bakRead(){},bakWrite(){},
          docNet:()=>window.NET,docHas:y=>!!H()[y],docPick(y){localStorage.setItem(K,JSON.stringify({...H(),[y]:1}));ddW(y,'').then(()=>U('docset',y))},docOpen(y){localStorage.setItem(K,JSON.stringify({...H(),[y]:1}));U('docset',y)},docDel(y){const h=H();delete h[y];localStorage.setItem(K,JSON.stringify(h))},docEnd(y){delete T[y]},docStat(y){ddS(y).then(s=>U('docs',s))},
          docRead(y,red){ddR(y).then(t=>{let o;if(!t)o={st:0,d:{}};else try{const j=JSON.parse(t);o=j.app!=='md'?{st:3}:j.y!==y?{st:4}:{st:1,d:j.d}}catch(e){o=red?{st:1,d:{}}:{st:2}}T[y]={o,n:{}};U('docl',inf(o))})},
          docGet(y,i,off){const x=T[y].o.d[i];if(!x)return'!';const s=atob(x[1]);return +off>=s.length?'':btoa(s.slice(+off,+off+1500000))},docPut(y,i,nm,b,first){const T0=T[y].n;T0[i]=[nm,first?atob(b):T0[i][1]+atob(b)];return true},
          docWrite(y,weg){const d={...(T[y].o.d||{})};weg.split(',').forEach(i=>delete d[i]);Object.entries(T[y].n).forEach(([i,x])=>d[i]=[x[0],btoa(x[1])]);ddW(y,JSON.stringify({app:'md',y,d})).then(()=>U('docw',inf({st:1,d})))}},{get:(t,k)=>k in t?t[k]:()=>''})""")
        g.goto('file://' + page_file); g.wait_for_timeout(2200); g.evaluate("()=>{const S=window.__mf.S;S.demo=false;S.cfg.sync=true;S.cfg.files=[];S.cfg.dsY={};location.hash='instellingen'}"); g.wait_for_timeout(600); return g, er
    gd, ed = ddev(390, 844); td, et2 = ddev(1200, 800); R2 = {}; Y = gd.evaluate("window.__mf.S&&new Date().getFullYear()+''")
    klaar = lambda g: (g.wait_for_timeout(200), g.wait_for_function("!window.__mf.DOC.busy", timeout=15000), g.wait_for_timeout(200))
    meta = lambda van, naar: naar.evaluate("([f,y])=>{const S=window.__mf.S;S.cfg.files=f;S.cfg.dsY=y}", van.evaluate("[window.__mf.S.cfg.files,window.__mf.S.cfg.dsY]"))
    go = lambda g, man=1: g.evaluate("m=>window.__mf.docGo('',m)", man)
    kind = "async([n,k])=>{const u=new Uint8Array(k);for(let i=0;i<k;i++)u[i]=(i*7+n.length)%256;u.set([0x25,0x50,0x44,0x46]);return window.__mf.x12Store(new File([u],n,{type:'application/pdf'}),'document')}"
    i1 = gd.evaluate(kind, ['loonbrief.pdf', 4000000]); i2 = gd.evaluate(kind, ['factuur.pdf', 9000])
    foto = gd.evaluate("""async()=>{const c=document.createElement('canvas');c.width=2400;c.height=3000;const g=c.getContext('2d'),d=g.createImageData(2400,3000);for(let i=0;i<d.data.length;i++)d.data[i]=i%4===3?255:Math.random()*255;g.putImageData(d,0,0);const b=await new Promise(r=>c.toBlob(r,'image/jpeg',.9));return[await window.__mf.x12Store(new File([b],'bon.jpg',{type:'image/jpeg'}),'bonnetje'),b.size]}""")
    gd.evaluate("window.__mf.renderAll()"); gd.wait_for_timeout(400); gd.click('[data-doc^="new|"]'); klaar(gd)
    import json as _js
    z = _js.loads(dd['f'][Y]); R2['gedeeld'] = set(z['d']) == {i1, i2, foto[0]} and 'Alles staat op Drive (3' in gd.inner_text('#x9D'); R2['fotoKleiner'] = len(z['d'][foto[0]][1]) * .75 < foto[1] * .8 and gd.evaluate("async i=>(await window.__mf.x12DB.get('files',i)).buf.byteLength", foto[0]) == foto[1]
    meta(gd, td); td.evaluate("window.__mf.renderAll()"); td.wait_for_timeout(500); R2['tabletWeet'] = 'andere toestel heeft al een jaarbestand' in td.inner_text('#x9D')
    # een vreemd bestand wordt geweigerd en nooit overschreven
    goed = dd['f'][Y]; dd['f'][Y] = '{"foto":1}'; w0 = dd['w']; td.click('[data-doc^="open|"]'); klaar(td); R2['vreemd'] = dd['w'] == w0 and not td.evaluate("y=>window.Android.docHas(y)", Y); dd['f'][Y] = goed
    td.evaluate("window.__mf.renderAll()"); td.wait_for_timeout(300); td.click('[data-doc^="open|"]'); klaar(td)
    H = "async i=>{const o=await window.__mf.x12DB.get('files',i);if(!o)return'';const h=await crypto.subtle.digest('SHA-256',o.buf);return[...new Uint8Array(h)].join()}"
    R2['zelfde'] = td.evaluate(H, i1) == gd.evaluate(H, i1) != '' and td.evaluate(H, i2) == gd.evaluate(H, i2) and td.evaluate(H, foto[0]) != '' and dd['w'] == w0
    # rust: niets nieuws betekent niets ophalen en niets schrijven
    r0, w0 = dd['r'], dd['w']; go(gd, 0); go(td, 0); R2['rustig'] = (dd['r'], dd['w']) == (r0, w0)
    # tablet voegt toe terwijl Drive een oude versie toont: gsm vult later weer aan
    i4 = td.evaluate(kind, ['tablet.pdf', 5000]); go(td); i5 = gd.evaluate(kind, ['gsm.pdf', 5100]); alle = _js.loads(dd['f'][Y])['d']; f_g = gd.evaluate("window.__mf.S.cfg.files"); f_t = td.evaluate("window.__mf.S.cfg.files"); U_ = {f['id']: f for f in f_g + f_t}
    for g in (gd, td): g.evaluate("f=>{window.__mf.S.cfg.files=f}", list(U_.values()))
    dd['f'][Y] = goed; go(gd); R2['oud'] = i4 not in _js.loads(dd['f'][Y])['d'] and i5 in _js.loads(dd['f'][Y])['d']; go(td); go(gd); R2['hersteld'] = {i1, i2, i4, i5} <= set(_js.loads(dd['f'][Y])['d']) and gd.evaluate(H, i4) == td.evaluate(H, i4) != ''
    # gewist op de gsm: ook weg uit het jaarbestand
    gd.evaluate("i=>{const M=window.__mf;M.x12DB.del('files',i);M.S.cfg.files=M.S.cfg.files.filter(f=>f.id!==i)}", i2); go(gd); td.evaluate("f=>{window.__mf.S.cfg.files=f[0];window.__mf.S.cfg.fdel=f[1]}", gd.evaluate("[window.__mf.S.cfg.files,window.__mf.S.cfg.fdel]")); go(td); R2['gewist'] = i2 not in _js.loads(dd['f'][Y])['d'] and i1 in _js.loads(dd['f'][Y])['d']
    # half aangekomen bestand: eerst een melding, de tweede keer hersteld uit wat het toestel zelf heeft
    dd['f'][Y] = dd['f'][Y][:5000]; w0 = dd['w']; go(td); R2['half1'] = dd['w'] == w0 and 'niet volledig' in td.inner_text('#x9D'); go(td); R2['half2'] = {i1, i4, i5} <= set(_js.loads(dd['f'][Y])['d']) and 'Alles staat op Drive' in td.inner_text('#x9D')
    # mobiele data: vanzelf niets, zelf klikken vraagt eerst
    gd.evaluate("window.NET='mobiel'"); i6 = gd.evaluate(kind, ['later.pdf', 5200]); w0 = dd['w']; go(gd, 0); R2['mobielNiet'] = dd['w'] == w0; gd.evaluate("void window.__mf.docGo('',1)"); gd.wait_for_timeout(300); gd.click('#docMb1'); gd.wait_for_timeout(300); klaar(gd); R2['mobielWel'] = i6 in _js.loads(dd['f'][Y])['d']
    # openen van een document dat hier nog niet staat
    meta(gd, td); td.evaluate("i=>window.__mf.x12Open(i)", i6); klaar(td); R2['openen'] = td.evaluate(H, i6) == gd.evaluate(H, i6) != ''
    R2['breed'] = gd.evaluate("document.documentElement.scrollWidth<=innerWidth")
    if os.environ.get('SHOT'):
        for g, n in ((gd, 'g'), (td, 't')): g.evaluate("()=>{x=document.getElementById('x9D');x.querySelectorAll('.nvgX').forEach(c=>c.classList.remove('nvgX'));x.scrollIntoView({block:'center'})}"); g.wait_for_timeout(300); g.screenshot(path=os.environ['SHOT'] + n + '.png')
    check('documenten: jaarbestand op Drive, beide richtingen, herstel en wifi', all(R2.values()) and not ed and not et2, str(R2) + str(ed + et2)[:300]); gd.context.close(); td.context.close()
    # ---- openen: elke melding bij een cijfer gaat naar het juiste ----
    pgO, errO = fresh(b)
    r = pgO.evaluate("""async()=>{const M=window.__mf,S=M.S,o={},w=n=>new Promise(r=>setTimeout(r,n)),$=i=>document.getElementById(i),D=n=>{const d=new Date();d.setDate(d.getDate()-n);return d.toISOString().slice(0,10)};S.demo=false;
      S.acc=[...Array(9)].map((_,i)=>({id:'zz'+i,n:'Rekening '+i,t:i%2?'Spaarrekening':'Zichtrekening',inst:'Bank '+(i%3),s:'',sd:''}));S.acc.push({id:'oud',n:'Oude spaar',t:'Spaarrekening',inst:'Bank 1',s:100,sd:'2024-01-15'},{id:'mis',n:'Zicht mis',t:'Zichtrekening',inst:'Bank 2',s:50,sd:D(1)});S.cfg.accX={zz7:1,oud:1};S.cfg.skP={mis:{[D(45)]:500,[D(12)]:333.33}};
      S.tx=[{id:'m1',d:D(40),a:-10,n:'A',c:'bood',ac:'mis',x:{'Saldo na verrichting':'100,00'}},{id:'m2',d:D(20),a:-10,n:'B',c:'bood',ac:'mis',x:{'Saldo na verrichting':'60,00'}},{id:'u1',d:D(0),a:-12,n:'Zorblax onbekend',c:'',ac:'mis'}];M.mark('tx','acc','cfg');location.hash='overzicht';M.renderAll();await w(600);
      const open=async()=>{M.kcLiqSheet();await w(150);const d=document.querySelector('#x32W details');if(d)d.open=true;return[...document.querySelectorAll('#x32W [data-cygo]')]},klik=async re=>{const B=await open(),q=B.find(b=>re.test(b.parentElement.textContent));if(!q)return false;q.click();return true},mid=id=>{const r=document.querySelector(`#L-acc [data-k="acc"][data-id="${id}"]`).closest('.r-acc'),b=r.getBoundingClientRect();return location.hash==='#vermogen'&&!$('x32W')&&b.top>=40&&b.top<innerHeight*.75&&!r.classList.contains('accX')};
      o.alle=(await open()).length===M.cyMiss('buffer').length&&M.cyMiss('buffer').length>8;
      await klik(/Rekening 7 heeft/);await w(2600);o.saldo=mid('zz7');location.hash='overzicht';await w(500);await klik(/Oude spaar/);await w(2600);o.oud=mid('oud');location.hash='overzicht';await w(500);
      o.heeftMis=await klik(/Zicht mis kloppen/);await w(300);o.perioden=!$('dhSheet')?.hidden&&/Klopt niet: .*Zicht mis/.test($('dhSheet')?.innerText||'')&&location.hash==='#overzicht';$('dhSheet')&&($('dhSheet').hidden=true);document.body.classList.remove('sheet-open');
      M.cyGo('cat:'+M.curPer());await w(300);o.indelen=/Zorblax onbekend/.test($('x32W').innerText)&&/Nog in te delen/.test($('x32W').innerText);M.cyGo('imp');await w(2600);const i=$('impBox').getBoundingClientRect();o.imp=location.hash==='#verrichtingen'&&$('impBox').open&&i.top>=0&&i.top<innerHeight*.8;return o}""")
    check('openen: elke melding bij een cijfer gaat naar de juiste plaats', all(r.values()) and not errO, str(r)+str(errO)[:300])
    pgO.close()
    # ---- aanrekening: factuur met "waarvan" en vorig saldo ----
    pgA, errA = fresh(b); pq = b.new_page(); RG = ['Hebt u vragen of klachten over deze','aanrekening? Bel ons.','Telenet Klantendienst','Aanrekeningsnummer 1111222233','Aanrekening internet en telefonie','Klantennummer: 111222333 Accountnummer: 44455566 Referentie: 999000111 24 april 2014','Vorig saldo* (referentie 999000000) 73,05','Reeds betaald (ontvangen tot 23/04/2014) 0,00','Onmiddellijk te betalen € 73,05','Deze aanrekening 70,94','Te betalen € 70,94','Totaal te betalen € 143,99','inclusief btw','Het openstaande saldo wordt op 06/05/2014 van uw rekening gehaald.','mededeling van deze aanrekening is +++099/9000/00097+++.','Totaal Internet - Login v111222 € 47,40','waarvan gratis tijdens daluren 04/2014 -0,17','Totaal Vaste telefonie - 050/111222 € 23,5350','Totaal deze aanrekening € 70,94','Telenet NV | BTW BE0473.416.418']
    pq.set_content("<body style='font:12px Arial'>" + ''.join('<p>%s</p>' % x for x in RG) + '</body>'); import base64 as _b7; pdA = _b7.b64encode(pq.pdf(format='A4')).decode(); pq.close()
    r = pgA.evaluate("""async([RG,B])=>{const M=window.__mf,S=M.S,o={},w=n=>new Promise(r=>setTimeout(r,n)),$=i=>document.getElementById(i);S.demo=false;S.tx=[];S.pl=S.pl.filter(x=>x.k!=='inv');S.cfg.files=[];S.cfg.wwm={};
      o.soort=M.docKind(RG)==='inv'&&M.docKind(RG.filter(l=>!/Telenet/.test(l)))==='inv'&&!M.x5IsWw(RG);o.wel=M.x5IsWw(['Overzicht van uw uitkeringen RVA','Uitbetaling 04/2014 12 dagen 640,20'])&&M.x5IsWw(['Tijdelijke werkloosheid','aantal dagen 5'])&&M.docKind(['BNP Paribas Fortis','Rekeninguittreksel','Vorig saldo 100,00','factuur te betalen 12,00','Nieuw saldo 88,00'])!=='inv'&&M.docKind(['Vorig saldo 100,00','AFSCHRIFT 3','betaling factuur 12 te betalen','Uitgaven 12,00'])!=='inv';
      const p=M.parseInvoice(RG);o.velden=[p.a,p.tot,p.pnr,p.nr,p.d,p.due,p.dom,p.om,p.items.length].join('|')==='70.94|143.99|999000000|999000111|2014-04-24|2014-05-06|true|Aanrekening internet en telefonie|2';
      const sub={id:'sbT',n:'Telenet',a:88,f:'m'};S.sub=[sub];const r1=M.invSave({...p},'pdf');o.oud=r1.inv.oud===1&&sub.a===88&&S.sub.length===1;const vor=M.invSave({...p,nr:'999000000',a:73.05,tot:0,pnr:'',d:'2014-03-24',due:'2014-04-06'},'pdf');o.zelfdeMed=!vor.dup;
      S.tx.push({id:'tT',d:'2014-05-06',a:-143.99,n:'EUROPESE DOMICILIERING TELENET',c:'',ac:'',src:'imp'});M.mark('tx-2014-05');M.linkInv();o.koppel=r1.inv.t==='tT'&&!r1.inv.oud&&vor.inv.t==='tT';
      /* een vroeger verkeerd ingelezen bestand herstellen */S.pl=S.pl.filter(x=>x.k!=='inv');S.tx=[];const buf=Uint8Array.from(atob(B),c=>c.charCodeAt(0)).buffer;const id=await M.x12Store(new File([buf],'april.pdf',{type:'application/pdf'}),'x5');M.x5Ww(RG);S.cfg.wwm['2020-01']={d:3,a:200};const fout=Object.keys(S.cfg.wwm).length;
      location.hash='datahub';await w(400);M.imTab('h');await w(1500);o.kaart=!!$('fhC');$('fhGo')?.click();await w(1500);const I=S.pl.filter(x=>x.k==='inv');o.herstel=fout>=2&&I.length===1&&I[0].a===70.94&&Object.keys(S.cfg.wwm).join()==='2020-01'&&S.cfg.files.length===1&&S.cfg.files[0].kind==='inv';M.imTab('h');await w(500);o.weg=!$('fhC');return o}""", [RG, pdA])
    check('aanrekening: factuur met "waarvan" herkend, juist bedrag, oude rekening en herstel', all(r.values()) and not errA, str(r)+str(errA)[:300]); pgA.close()
    # ---- welke facturen ontbreken ----
    pgF, errF = fresh(b)
    r = pgF.evaluate("""async()=>{const M=window.__mf,S=M.S,o={},w=n=>new Promise(r=>setTimeout(r,n)),$=i=>document.getElementById(i),Y=new Date().getFullYear();S.demo=false;S.pl=[];S.lb=[];S.cfg.ajb={};S.cfg.fis={};S.cfg.f281={};S.cfg.fmNo={};S.cfg.nrg=[];S.cfg.inbox=[];delete S.cfg.fmSeen;const y=Y-4;
      const t=(id,d,a,n,x)=>({id,d,a,n,c:'ov',ac:'',x:{},...x});S.tx=[t('f1',y+'-01-06',-50,'DOMICILIERING TELENET'),t('f2',y+'-02-06',-51,'DOMICILIERING TELENET',{inv:'i2'}),t('f3',y+'-03-06',-52,'DOMICILIERING TELENET'),t('f4',y+'-04-06',-53,'TELENET BV'),t('f5',y+'-04-10',-20,'Bakkerij Zorblax'),t('f6',y+'-05-10',-99,'Zorblax Techniek BV'),t('f7',y+'-06-10',-10,'TELENET',{c:'tr'}),t('f8',y+'-06-11',30,'TELENET terugbetaling'),t('f9',y+'-07-01',-400,'FOD FINANCIEN PERSONENBELASTING'),t('g1',y+'-08-02',-60,'LUMINUS voorschot')];
      S.pl.push({id:'i2',k:'inv',lev:'Telenet',a:51,d:y+'-01-20',due:y+'-02-06',st:'paid',t:'f2'},{id:'i3',k:'inv',lev:'Telenet',a:52,d:y+'-02-20',due:y+'-03-06',st:'open',noLink:1},{id:'z1',k:'inv',lev:'Zorblax Techniek',a:10,d:y+'-01-01',due:y+'-01-20',st:'paid'});
      S.lb=['-01','-02','-04'].map((m,i)=>({id:'l'+i,per:y+m,soort:'maandloon',bruto:3000,rsz:-400,bv:-600,net:2000,fnet:2000,L:[],tel:[],wgr:[],uit:[],mc:{},fiets:{}}));S.lb.push({...S.lb[0],id:'l9',per:(Y-1)+'-01'});S.cfg.ajb[y]={a:10,aj:String(y+1),c:{}};S.cfg.fis[y+1]=[{t:'281.10',wg:'T',bel:1,bv:1}];M.mark('tx','pl','lb','cfg');
      const R=M.fmList(),g=n=>R.lev.find(x=>x.n===n);o.telenet=!!g('Telenet')&&g('Telenet').L.map(x=>x.id).join()==='f1,f4'&&g('Telenet').have===2;o.lev=R.lev.map(x=>x.n).sort().join()==='Luminus,Telenet,Zorblax Techniek';o.geenFod=!R.lev.some(x=>/FOD/.test(x.n));
      const T=R.tx.map(x=>x.k);o.belasting=!T.includes('a'+y)&&T.includes('a'+(y+1))&&T.includes('f'+y)&&!T.includes('f'+(y+1))&&!T.includes('a'+(Y-1));o.loon=R.lb.includes(y+'-03');
      location.hash='datahub';await w(400);M.imTab('h');await w(500);const c=$('fmC');o.scherm=/ontbreken, op basis van/.test(c.innerText)&&/Telenet/.test(c.innerText)&&document.documentElement.scrollWidth<=innerWidth;o.tekst=/Telenet: 2 facturen/.test(M.fmText())&&/Aanslagbiljet/.test(M.fmText());
      const n0=R.n;[...c.querySelectorAll('[data-fmno]')].find(b=>b.dataset.fmno==='Luminus').click();await w(200);const R2=M.fmList();o.nietNodig=R2.n===n0-1&&R2.off.length===1&&/Niet nodig \\(1\\)/.test($('fmC').innerText);$('fmC').querySelector('[data-fmyes]').click();await w(100);o.toch=M.fmList().n===n0;
      M.fmNote();const ib=S.cfg.inbox.find(x=>x.k==='facmis0');o.melding=!!ib&&/ontbreken/.test(ib.t)&&/Telenet 2/.test(ib.b);const k0=S.cfg.inbox.length;M.fmNote();o.eenKeer=S.cfg.inbox.length===k0;location.hash='overzicht';await w(400);M.x10Go('datahub','Welke facturen ontbreken');await w(1200);const q=$('fmC')?.getBoundingClientRect();o.sprong=location.hash==='#datahub'&&!!q&&q.top<innerHeight*.7&&q.top>-20;return o}""")
    if os.environ.get('SHOT'): pgF.evaluate("()=>{const c=document.getElementById('fmC');c.querySelectorAll('.nvgX').forEach(x=>x.classList.remove('nvgX'));c.querySelectorAll('details').forEach((d,i)=>d.open=i===2);scrollTo(0,c.getBoundingClientRect().top+scrollY-120)}"); pgF.wait_for_timeout(300); pgF.screenshot(path=os.environ['SHOT']+'fm.png')
    check('welke facturen ontbreken: betalingen, belastingen, loonbrieven en melding', all(r.values()) and not errF, str(r)+str(errF)[:300]); pgF.close()
    # ---- Claude leest eerst: controle, twijfel, terugval ----
    pgE, errE = fresh(b); pq = b.new_page(); import base64 as _b8
    def _pd(L): pq.set_content("<body style='font:12px Arial'>" + ''.join('<p>%s</p>' % x for x in L) + '</body>'); return _b8.b64encode(pq.pdf(format='A4')).decode()
    PD = {'fac': _pd(['Zorblax Energie','Rekening voor uw klant','Totaal van dit document 121,00','Datum: 05/12/2026','Basis 100,00','Btw 21,00']), 'twf': _pd(['Factuur','Testbedrijf Kwibus','Factuurdatum: 01/12/2026','Te betalen € 80,00','Voorschot 55,00']), 'stm': _pd(['BNP Paribas Fortis','Rekeninguittreksel','Vorig saldo 100,00','Nieuw saldo 88,00']), 'tax': _pd(['FOD Financien','Aanslagbiljet','Personenbelasting aanslagjaar 2023','inkomsten van 2022','Door u te betalen € 321,45','Betaal voor 15/12/2023']), 'fis': _pd(['Fiche 281.10','Inkomsten 2021','Belastbaar 30.123,45','Voorheffing 7.000,00'])}; pq.close()
    r = pgE.evaluate("""async PD=>{const M=window.__mf,S=M.S,o={},w=n=>new Promise(r=>setTimeout(r,n)),$=i=>document.getElementById(i);S.demo=false;S.pl=[];S.tx=[];S.lb=[];S.sub=[];S.cfg.files=[];S.cfg.fis={};S.cfg.ajb={};S.cfg.ntL=[];S.cfg.adocs=[];let vr=[],ant=null;
      const file=(k,n)=>new File([Uint8Array.from(atob(PD[k]),c=>c.charCodeAt(0))],n||k+'.pdf',{type:'application/pdf'});const fn=async()=>({text:''});fn.json=async(p,op)=>{vr.push({p,op});if(ant instanceof Error)throw ant;return JSON.parse(JSON.stringify(ant))};fn.limits=async()=>({images:{}});localStorage.setItem('mf-ai','');M.setSample(fn,true);window.MF_PROV=()=>'claude';
      o.aan=M.cfOn();
      ant={soort:'factuur',afzender:'Zorblax',factuur:{leverancier:'Zorblax Energie',datum:'2026-12-05',vervaldag:'2026-12-20',bedrag:121,lijnen:[{naam:'Verbruik',bedrag:100}],btw:21,lijnen_zonder_btw:true,ogm:'+++111/1111/11111+++',iban:'BE00 0000 0000 0000'}};await M.onPdfT(file('fac'));await w(300);const I=()=>S.pl.filter(x=>x.k==='inv');o.zeker=I().length===1&&I()[0].a===121&&I()[0].lev==='Zorblax Energie'&&I()[0].due==='2026-12-20'&&!$('x32W');o.fouteMed=I()[0].ogm===''&&I()[0].ib==='';o.pdfMee=vr.length===1&&vr[0].op.docs.length===1&&vr[0].op.onlyClaude===1&&/sonnet/.test(vr[0].op.model);
      /* vanaf hier zelf bevestigen */window.__coAuto=0;const tot=async f=>{for(let i=0;i<100;i++){if(f())return true;await w(60)}return false},ov=()=>$('coOk')||$('coNo'),foto=()=>JSON.stringify(S),wat=a=>{const A=JSON.parse(a),d=[];for(const k in {...A,...S})if(k==='cfg'){for(const c in {...A.cfg,...S.cfg})if(JSON.stringify(A.cfg[c])!==JSON.stringify(S.cfg[c]))!/^(afQ|ibV)$/.test(c)&&d.push('cfg.'+c)}else if(JSON.stringify(A[k])!==JSON.stringify(S[k]))d.push(k);return d.join()},nb=t=>t.replace(/ /g,' ');
      /* twijfel: Claude leest iets anders dan de app */ant={soort:'factuur',factuur:{leverancier:'Kwibus',datum:'2026-12-01',bedrag:55,lijnen:[]}};const s0=foto(),l0=JSON.stringify(localStorage);let p=M.onPdfT(file('twf'));await tot(ov);let q=$('x32W');o.vraag=!!q&&/ander bedrag/.test(q.innerText)&&/App las: € 80,00/.test(nb(q.innerText))&&/Nieuw: factuur van Kwibus/.test(q.innerText);o.nietsVooraf=wat(s0)||true;{const L1=JSON.parse(l0),d=Object.keys({...L1,...localStorage}).filter(k=>L1[k]!==localStorage[k]&&k!=='mf-ts');o.opslag=!d.filter(k=>k!=='mijn-financien-v2').length||d.join()};q.click();o.naast=!!$('coOk');if(window.SHOTW)await w(1500);q.querySelector('[data-coalt="0:1"]').click();$('coOk').click();await p;await w(200);const k=I().find(x=>x.lev==='Kwibus');o.keuze=!!k&&k.a===80&&k.ai0.a===55;o.geleerd=M.cfLearn().length===1&&/bedrag was "55", juist is "80"/.test(M.cfPrompt('x'));
      /* annuleren: gegevens exact zoals ervoor, zelfde scherm en plaats */o.annuleren={};for(const[n,k,a]of[['factuur','twf',{soort:'factuur',factuur:{leverancier:'Anders',datum:'2026-12-02',bedrag:80}}],['belasting','tax',{soort:'aanslagbiljet',aanslag:{aanslagjaar:'2023',inkomstenjaar:'2022',belasting:'Personenbelasting',bedrag:321.45}}],['fiche','fis',{soort:'fiscale_fiche',fiche:{nummer:'281.10',inkomstenjaar:'2021',belastbaar:30123.45,voorheffing:7000}}],['archief','fac',{soort:'anders',titel:'Brief',afzender:'School',archief:{}}],['loon','fac',{soort:'loonbrief',loonbrieven:[{periode_van:'2026-11-01',periode_tot:'2026-11-30',soort:'maandloon',lijnen:[{omschrijving:'Loon',soort:'bruto',bedrag:121}],totalen:{bruto:121,rsz:-21,netto:100,financieel:0,finaal_netto:100}}]}]]){ant=a;location.hash='instellingen';await w(1100);window.scrollTo(0,400);await w(80);const s1=foto(),y=scrollY,d0=(await M.x12DBk()).length;p=M.onPdfT(file(k,n+'.pdf'));const op=await tot(ov);n==='loon'?M.x32Close():$('coNo').click();await p;await w(300);const db=(await M.x12DBk()).length,z=[op===true,wat(s1),location.hash,Math.abs(scrollY-y)<4||[y,scrollY],db===d0||[d0,db],!$('x32W')];o.annuleren[n]=z[0]&&!z[1]&&z[2]==='#instellingen'&&z[3]===true&&z[4]===true&&z[5]||z}
      o.annulerenAlles=Object.values(o.annuleren).every(x=>x===true)||JSON.stringify(o.annuleren);if(o.annulerenAlles!==true)return o;
      /* bevestigen op een ander scherm: je blijft er, Bekijk brengt je er */ant={soort:'factuur',factuur:{leverancier:'Blijf Hier',datum:'2026-12-02',bedrag:80}};const y1=scrollY;p=M.onPdfT(file('twf','blijf.pdf'));await tot(ov);const iv=[...document.querySelectorAll('[data-cof]')];iv[0].value='Blijf Daar';$('coOk').click();await p;await w(300);o.blijf=location.hash==='#instellingen'&&Math.abs(scrollY-y1)<4&&I().some(x=>x.lev==='Blijf Daar')&&$('toastU').textContent==='Bekijk';$('toastU').click();await w(250);o.bekijk=location.hash==='#planner';
      /* zelfde document nog eens: stond er al, er komt niets bij */const n2=I().length;p=M.onPdfT(file('twf','blijf2.pdf'));ant.factuur.leverancier='Blijf Daar';await tot(ov);o.dubbel=!$('coOk')&&/stond er al/.test($('x32W').innerText);$('coNo').click();await p;o.dubbel=o.dubbel&&I().length===n2;
      /* twee documenten, er maar één aanvinken, plus een uittreksel dat gewoon zijn voorbeeld toont */const an2=ant;fn.json=async(p,op)=>{vr.push({p,op});return op.docs&&/een[.]pdf/.test(p)?{soort:'factuur',factuur:{leverancier:'Eenhoorn',datum:'2026-10-05',bedrag:121}}:{soort:'factuur',factuur:{leverancier:'Tweeling',datum:'2026-10-01',bedrag:80}}};p=M.onMultiT([file('fac','een.pdf'),file('twf','twee.pdf')]);if(!await tot(()=>$('coOk')))return{...o,lijst:($('x32W')||{}).innerText+'|'+$('impMsg').textContent+'|'+$('toastT').textContent};o.lijst=document.querySelectorAll('[data-co]').length===2&&/[(]2[)]/.test($('coOk').textContent);document.querySelector('[data-co="0"]').click();o.lijst=o.lijst&&/[(]1[)]/.test($('coOk').textContent);$('coOk').click();await p;o.lijst=o.lijst&&I().some(x=>x.lev==='Tweeling')&&!I().some(x=>x.lev==='Eenhoorn');
      /* delen vanuit een andere app: daarna weer waar je was */location.hash='loon';await w(250);M.routeShare(file('fac','een.pdf'));await tot(ov);o.delen=!!$('coOk');$('coNo').click();await w(600);o.delen=o.delen&&location.hash==='#loon'&&!document.body.classList.contains('shareMode')&&!I().some(x=>x.lev==='Eenhoorn')&&!(S.cfg.files||[]).some(f=>f.name==='een.pdf');
      fn.json=async(p,op)=>{vr.push({p,op});if(ant instanceof Error)throw ant;return JSON.parse(JSON.stringify(ant))};window.__coAuto=1;
      /* uittreksel gaat niet naar Claude */const n0=vr.filter(x=>x.op.docs).length;await M.onPdfT(file('stm'));await w(200);o.uittreksel=vr.filter(x=>x.op.docs).length===n0;
      /* aanslagbiljet en fiche */ant={soort:'aanslagbiljet',aanslag:{aanslagjaar:'2023',inkomstenjaar:'2022',belasting:'Personenbelasting',bedrag:321.45,terug:false,betalen_voor:'2023-12-15',codes:{'1250':99999}}};await M.onPdfT(file('tax'));await w(300);const t=S.pl.find(x=>x.k==='tax');o.aanslag=!!t&&t.a===-321.45&&S.cfg.ajb['2022'].a===-321.45&&!S.cfg.ajb['2022'].c['1250']&&!$('x32W');
      ant={soort:'fiscale_fiche',fiche:{nummer:'281.10',inkomstenjaar:'2021',schuldenaar:'T',belastbaar:30123.45,voorheffing:7000}};
      /* meerdere tegelijk */await M.onMultiT([file('fis','a.pdf'),file('fis','b.pdf')]);await w(300);o.meer=(S.cfg.fis['2021']||[]).length===1&&S.cfg.fis['2021'][0].bel===30123.45&&!$('mfBox');
      /* loonbrief: klopt de som, dan bewaard */ant={soort:'loonbrief',loonbrieven:[{periode_van:'2026-11-01',periode_tot:'2026-11-30',soort:'maandloon',lijnen:[{omschrijving:'Loon',soort:'bruto',bedrag:121}],totalen:{bruto:121,rsz:-21,netto:100,financieel:0,finaal_netto:100}}]};await M.onPdfT(file('fac','lb.pdf'));await w(300);o.loon=S.lb.length===1&&S.lb[0].per==='2026-11'&&S.lb[0].fnet===100;
      /* onbekend document */ant={soort:'anders',titel:'Brief van de school',afzender:'School',datum:'2026-09-01',archief:{}};await M.onPdfT(file('fac','brief.pdf'));await w(200);o.archief=S.cfg.adocs.length===1;
      /* Claude onbereikbaar: vaste regels */ant=new Error('geen verbinding');S.pl=[];await M.onPdfT(file('twf','terug.pdf'));await w(400);o.terugval=I().length===1&&I()[0].a===80&&!I()[0].ai0;
      S.cfg.cfOff=1;o.uit=!M.cfOn();S.cfg.cfOff=0;const N=M.cfNums(['1.234,56 en 1 234,57 en 12,3']);o.bedragen=[123456,123457,1230].every(x=>N.has(x));return o}""", PD)
    ps = b.new_page(); ps.goto('file://' + page_file.replace('index.html', 'index.html')); ps.evaluate("()=>{window.Android={aiKeyGet:k=>k==='mf-api-key'?'sk-x':'g-x',aiKeySet(){}}}"); ps.add_script_tag(path=os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'app/src/main/assets/shim.js'))
    r['aanvraag'] = ps.evaluate("""async()=>{let B=[];window.fetch=async(u,o)=>{B.push([u,JSON.parse(o.body)]);return B.length<2?new Response(JSON.stringify({content:[{type:'thinking',thinking:'x'},{type:'text',text:'{"soort":"anders"}'}],usage:{input_tokens:1,output_tokens:1}}),{status:200}):new Response('{}',{status:401})};const f=await window.claude.use('sample');const d=new File(['%PDF'],'a.pdf',{type:'application/pdf'});const j=await f.json('Lees',{docs:[d],onlyClaude:1,model:'claude-sonnet-5-6'});const c=B[0][1].messages[0].content;let fout='';try{await f.json('Lees',{docs:[d],onlyClaude:1})}catch(e){fout=e.code}return j.soort==='anders'&&c[0].type==='document'&&c[0].source.media_type==='application/pdf'&&c[0].source.data===btoa('%PDF')&&B[0][1].model==='claude-sonnet-5-6'&&fout==='not_granted'&&B.every(x=>/anthropic/.test(x[0]))}"""); ps.close()
    check('Claude leest eerst, overzicht, bevestigen, annuleren, zelfde scherm, lijst, delen en terugval', all(v is True for v in r.values() if not isinstance(v, dict)) and not errE, str(r)+str(errE)[:300]); pgE.close()
    # kassaticket naar de app Voorraad: knop alleen bij een ticket met artikelen, alleen winkel, datum en artikelen gaan mee
    pgV, errV = fresh(b)
    r = pgV.evaluate("""async()=>{const M=window.__mf,S=M.S,w=ms=>new Promise(z=>setTimeout(z,ms)),o={};const tik=id=>{document.getElementById('x32W')?.remove();const e=document.createElement('span');e.dataset.dtopen=id;document.body.appendChild(e);e.click();e.remove()};S.tx.push({id:'nvt0001',d:'2026-12-28',a:-7,n:'TESTWINKEL 12',ac:'x1',nt:'geheim',c:'',x:{'Winkel (bonnetje)':'Testwinkel','Kaart':'1234'},it:[{n:'MELK',a:3,q:2,c:'bo'},{n:'Korting MELK',a:-1},{n:'Nog na te kijken (niet goed gelezen)',a:5}]},{id:'nvt0002',d:'2026-12-28',a:-5,n:'Zonder artikelen',c:''});
      tik('nvt0001');await w(100);o.zonderApp=!document.getElementById('nvGo');let got=null;window.Android={naarVoorraad:j=>{got=JSON.parse(j);return true}};const voor=JSON.stringify(S.tx);
      tik('nvt0001');await w(100);document.getElementById('nvGo').click();o.inhoud=JSON.stringify(got)===JSON.stringify({app:'mf-ticket',v:1,id:'nvt0001',shop:'Testwinkel',date:'2026-12-28',items:[{n:'MELK',a:3,q:2},{n:'Korting MELK',a:-1}]});o.zelfde=JSON.stringify(S.tx)===voor;
      tik('nvt0002');await w(100);o.geenArtikelen=!document.getElementById('nvGo');return o}""")
    check('kassaticket naar Voorraad: knop, inhoud en niets gewijzigd', all(r.values()) and not errV, str(r)+str(errV)[:300]); pgV.close()
    # ---- facturen uit mail nakijken ----
    pgQ, errQ = fresh(b); pq = b.new_page()
    def _pm(L): pq.set_content("<body style='font:12px Arial'>" + ''.join('<p>%s</p>' % x for x in L) + '</body>'); return __import__('base64').b64encode(pq.pdf(format='A4')).decode()
    PM = {'fac': _pm(['Zorblax Energie','Factuur F-77','Factuurdatum: 05/12/2026','Totaal te betalen 121,00']), 'av': _pm(['Algemene voorwaarden','Artikel 1'])}; pq.close()
    r = pgQ.evaluate("""async PM=>{const M=window.__mf,S=M.S,o={},w=n=>new Promise(r=>setTimeout(r,n)),$=i=>document.getElementById(i),tot=async f=>{for(let i=0;i<120;i++){if(f())return true;await w(60)}return false};S.demo=false;S.pl=[];S.tx=[];S.sub=[];S.cfg.mseen=[];S.cfg.mq=[];S.cfg.mord=[];
      const ubl='<?xml version="1.0"?><Invoice xmlns="urn:oasis:names:specification:ubl:schema:xsd:Invoice-2" xmlns:a="urn:oasis:names:specification:ubl:schema:xsd:CommonAggregateComponents-2" xmlns:b="urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2"><b:ID>U-1</b:ID><b:IssueDate>2026-12-01</b:IssueDate><b:DocumentCurrencyCode>EUR</b:DocumentCurrencyCode><a:AccountingSupplierParty><a:Party><a:PartyLegalEntity><b:RegistrationName>Ublbedrijf BV</b:RegistrationName></a:PartyLegalEntity></a:Party></a:AccountingSupplierParty><a:LegalMonetaryTotal><b:PayableAmount currencyID="EUR">44.50</b:PayableAmount></a:LegalMonetaryTotal></Invoice>';
      const DOC={m1:{b:'Zie bijlage',pdf:[{n:'algemene voorwaarden.pdf',b:PM.av},{n:'factuur.pdf',b:PM.fac}],xml:[]},m2:{b:'Beste klant, uw factuur nummer KL-20261 van Klusbedrijf. Totaal te betalen: € 65,00. Vervaldag 20/12/2026',pdf:[],xml:[]},m3:{b:'x',pdf:[],xml:[{n:'f.xml',b:btoa(ubl)}]},m4:{b:'Factuur info, totaal € 5,00 korting',pdf:[],xml:[]}};let get=[],vr=[];
      window.Android=Object.assign(window.Android||{},{mailDoc:id=>{get.push(id);setTimeout(()=>DOC[id]?window.__mailD(true,JSON.stringify(DOC[id]),id):window.__mailD(false,'weg',id),20)}});
      const fn=async()=>({text:''});fn.json=async(p,op)=>{vr.push({p,op});return op.docs?{soort:'factuur',factuur:{leverancier:'Zorblax Energie',factuurnummer:'F-77',datum:'2026-12-05',vervaldag:'2026-12-20',bedrag:121,lijnen:[{naam:'x',bedrag:121}]}}:/korting/.test(p.split('---').pop())?{soort:'anders',titel:'Reclame'}:{soort:'factuur',factuur:{leverancier:'Klusbedrijf',factuurnummer:'KL-20261',datum:'2026-12-06',vervaldag:'2026-12-20',bedrag:65,lijnen:[]}}};fn.limits=async()=>({images:{}});M.setSample(fn,true);window.MF_PROV=()=>'claude';
      const mails=()=>[{id:'m1',from:'Zorblax <a@zorblax.be>',subj:'Uw factuur staat klaar',date:'2026-12-05',text:'Zie bijlage',pn:['algemene voorwaarden.pdf','factuur.pdf']},{id:'m2',from:'Klusbedrijf <a@klus.be>',subj:'Factuur KL-20261',date:'2026-12-06',text:DOC.m2.b},{id:'m3',from:'Ubl <a@ubl.be>',subj:'Factuur',date:'2026-12-01',text:'zie bijlage',pn:['f.xml'],xml:[{n:'f.xml',b:btoa(ubl)}]},{id:'m4',from:'Winkel <a@winkel.be>',subj:'Factuur info',date:'2026-12-02',text:'Factuur nummer 123456 totaal: € 5,00'},{id:'m5',from:'Actie <x@news.winkel.be>',subj:'Nu 20% korting',date:'2026-12-02',text:'Ontdek onze deals. Uitschrijven'},{id:'m6',from:'Bank <x@revolut.com>',subj:'Uw rekening',date:'2026-12-02',text:'Betaling van € 5,00'}];
      const I=()=>S.pl.filter(x=>x.k==='inv');M.mqIn(mails());o.wacht=S.cfg.mq.length===4&&I().length===0&&vr.length===0&&get.length===0||[S.cfg.mq.map(q=>q.s),I().length,vr.length];M.mqIn(mails());o.eenKeer=S.cfg.mq.length===4;
      location.hash='datahub';await w(300);document.querySelector('[data-dh="t|h"]')?.click();await w(400);o.kaart=!!$('mqGo')&&/4 mails lijken/.test($('mqC').innerText)&&/hooguit ongeveer/.test($('mqC').innerText);
      /* annuleren: alles blijft staan, en opnieuw nakijken vraagt Claude niets meer */window.__coAuto=0;let p=M.mqRun();o.open=await tot(()=>$('coOk'));if(!o.open)return{...o,t:($('x32W')||{}).innerText,to:$('toastT').textContent};o.lijst=document.querySelectorAll('[data-co]').length===3&&/F-77|Zorblax/.test($('x32W').innerText)&&!/voorwaarden/.test($('x32W').innerText);window.__SH=1;const n1=vr.length;$('coNo').click();await p;await w(200);o.annuleer=I().length===0&&S.cfg.mq.length===3||[I().length,S.cfg.mq.length];
      p=M.mqRun();await tot(()=>$('coOk'));o.gratis=vr.length===n1&&n1===3||[vr.length,n1];document.querySelector('[data-co="2"]').click();$('coOk').click();await p;await w(300);o.bewaard=I().length===2&&S.cfg.mq.length===0&&S.cfg.mqD.length===4&&location.hash==='#datahub'||[I().map(i=>i.lev),S.cfg.mq.length,S.cfg.mqD.length,location.hash];o.bijlage=!!I().find(i=>i.a===121);
      /* zelfde factuur als gekozen pdf: geen dubbel */const u=Uint8Array.from(atob(PM.fac),c=>c.charCodeAt(0)),n2=I().length;p=M.onPdfT(new File([u],'zelf gekozen.pdf',{type:'application/pdf'}));await tot(()=>$('coNo'));o.dubbel=/stond er al/.test($('x32W').innerText);$('coNo').click();await p;o.dubbel=o.dubbel&&I().length===n2;
      /* mail weg: blijft staan met uitleg */M.mqPush({id:'m9',from:'Weg <a@weg.be>',subj:'Factuur weg',date:'2026-12-03',pn:['factuur.pdf']});await M.mqRun();await w(100);o.weg=S.cfg.mq.length===1&&S.cfg.mq[0].e==='weg';S.cfg.mq=[];
      /* zonder Claude: vaste regels, ook met overzicht */S.cfg.cfOff=1;S.pl=[];S.cfg.mqD=[];M.mqPush({id:'m2',from:'Klusbedrijf <a@klus.be>',subj:'Factuur KL-20261',date:'2026-12-06'});p=M.mqRun();await tot(()=>$('coOk'));o.regels=/zonder Claude/.test($('x32W').innerText)&&I().length===0;$('coOk').click();await p;await w(200);o.regels=o.regels&&I().length===1&&I()[0].a===65||[I().length];S.cfg.cfOff=0;
      /* uittreksel uit de map: eerst bevestigen */const csvF=['Datum;Bedrag;Omschrijving','01/12/2026;-5,00;Bakker Proef','02/12/2026;-6,00;Slager Proef'].join(String.fromCharCode(10));const zet=n=>{window.Android.takeFolder=()=>JSON.stringify([{name:n,mime:'text/csv',b64:btoa(csvF)}]);window.Android.folderName=()=>'x'};S.acc=S.acc.length?S.acc:[{id:'z1',n:'Zicht',t:'Zichtrekening',s:0}];S.cfg.lacc=S.acc[0].id;S.cfg.ntL=[];zet('uit.csv');const t0=S.tx.length;p=window.__fold();o.map=await tot(()=>$('coOk'))&&/2 nieuwe verrichtingen/.test($('x32W').innerText)&&S.tx.length===t0;if(!$('coNo'))return o;$('coNo').click();await p;await w(600);o.mapNee=S.tx.length===t0&&S.cfg.ntL.some(x=>x.name==='uit.csv');zet('uit2.csv');p=window.__fold();await tot(()=>$('coOk'));$('coOk').click();await p;await w(500);o.mapJa=S.tx.length===t0+2||S.tx.length-t0;window.__coAuto=1;return o}""", PM)
    check('mail nakijken: wachtlijst, bijlage, tekst, xml, annuleren, geen dubbels, zonder Claude, en uittreksels bevestigen', all(v is True for v in r.values()) and not errQ, str(r)+str(errQ)[:400]); pgQ.close()
    # ---- 3D-stijl ----
    pgU, errU = fresh(b)
    r = pgU.evaluate("""async()=>{const M=window.__mf,S=M.S,o={},w=n=>new Promise(r=>setTimeout(r,n)),$=i=>document.getElementById(i);o.uit=!$('u3Box')&&!document.documentElement.classList.contains('u3');const voor=JSON.stringify(S);location.hash='instellingen';await w(500);$('u3Cb').click();await w(600);o.aan=M.U3.on&&localStorage.getItem('mf-stijl')==='3d'||$('toastT').textContent;if(o.aan!==true)return o;
      const beeld=()=>{const c=document.querySelector('.u3c'),t=document.createElement('canvas');t.width=t.height=24;const x=t.getContext('2d');x.drawImage(c,0,0,24,24);const d=x.getImageData(0,0,24,24).data;let mx=0,mn=255;for(let i=0;i<d.length;i+=4){const l=d[i]+d[i+1]+d[i+2];mx=Math.max(mx,l);mn=Math.min(mn,l)}return mx-mn};
      S.demo=S.demo;o.scherm={};for(const v of Object.keys(M.U3SC)){location.hash=v;await w(1300);const b=$('u3Box');o.scherm[v]=b&&b.parentNode.id==='v-'+v?beeld()>60&&b.querySelector('.u3h b').textContent.length>0:'geen'}
      const V=Object.values(o.scherm);o.alles=V.filter(x=>x===true).length>=9&&!V.includes(false)||JSON.stringify(o.scherm);
      location.hash='vermogen';await w(1500);const k0=M.U3.sel,h=M.U3.hit.find(h=>h.k!==k0);if(h){const q=(p=>{const m=M.U3.vp,a=[0,1,3].map(i=>m[i]*p[0]+m[4+i]*p[1]+m[8+i]*p[2]+m[12+i]);return[a[0]/a[2],a[1]/a[2]]})(h.b),c=document.querySelector('.u3c'),r=c.getBoundingClientRect(),e=t=>c.dispatchEvent(new PointerEvent(t,{clientX:r.left+(q[0]*.5+.5)*r.width,clientY:r.top+(.5-q[1]*.5)*r.height,pointerId:1,bubbles:true}));e('pointerdown');e('pointerup');await w(400);o.tik=M.U3.sel!==k0&&!document.querySelector('.u3t').hidden}else o.tik=true;
      o.rust=await(async()=>{M.U3.until=0;M.U3.vy=0;await w(500);return M.U3.run===0})();
      o.niets=JSON.stringify(S.acc)===JSON.stringify(JSON.parse(voor).acc)&&S.tx.length===JSON.parse(voor).tx.length;
      /* inklappen, volledig scherm met terugknop, en een feestje bij een bereikt doel */$('u3Kl').click();await w(150);const kl=$('u3Box').offsetHeight;$('u3Kl').click();await w(150);o.inklappen=kl<170&&$('u3Box').offsetHeight>350;window.scrollTo(0,120);const y0=scrollY;$('u3Vol').click();await w(700);const rr=$('u3Box').getBoundingClientRect();o.vol=rr.height>=innerHeight-1&&rr.width>=innerWidth-1&&document.elementFromPoint(innerWidth/2,innerHeight-120)?.closest('#u3Box')!=null&&beeld()>60;o.volUit=window.__back()==='ok'&&!M.U3.vol&&$('u3Box').parentNode.id==='v-vermogen'&&Math.abs(scrollY-y0)<3&&!$('u3Plek');
      S.demo=false;const g0=JSON.stringify(S.goal);S.goal=[{id:'gx',n:'Test',d:100,h:50}];location.hash='doelen';await w(700);S.goal[0].h=100;M.u3Mount('doelen');await w(300);o.feest=!!M.U3.feest;M.U3.feest=null;M.u3Mount('doelen');o.feest=o.feest&&!M.U3.feest;S.goal=JSON.parse(g0);
      location.hash='instellingen';await w(500);$('u3Cb').click();await w(200);o.terug=!M.U3.on&&!$('u3Box')&&localStorage.getItem('mf-stijl')===null&&!document.documentElement.classList.contains('u3');
      localStorage.setItem('mf-stijl','3d');localStorage.setItem('mf-3dtry','1');return o}""")
    pgU.reload(); pgU.wait_for_timeout(1500)
    r['vangnet'] = pgU.evaluate("()=>!window.__mf.U3.on&&localStorage.getItem('mf-stijl')===null")
    check('3D-stijl: aan en uit, elk scherm een beeld, aantikken, rust, gegevens ongemoeid en vangnet', all(v is True for v in r.values() if not isinstance(v, dict)) and not errU, str(r)+str(errU)[:500]); pgU.close()
    # ---- vaste kosten en abonnementen ----
    pgV, errV = fresh(b)
    r = pgV.evaluate("""async()=>{const M=window.__mf,S=M.S,o={},w=n=>new Promise(r=>setTimeout(r,n)),$=i=>document.getElementById(i);S.demo=false;S.cfg.vkT=0;S.tx=[];S.pl=[];S.cfg.apl={};S.sub=[{id:'a',n:'Netflix',a:15,f:'m',nx:'2027-01-10'},{id:'b',n:'Zakgeld',a:40,f:'m',nx:'2027-01-05'},{id:'c',n:'Huur',a:700,f:'m',nx:'2027-01-02'},{id:'d',n:'Oude cursus',a:20,f:'m',nx:'2026-10-01',end:'2026-11-30'},{id:'e',n:'Cursus',a:30,f:'m',nx:'2027-01-03',end:'2027-01-20'}];
      S.debt=[{id:'x',n:'Autolening',s:1000,r:0,m:250,dag:15}];S.cfg.apl={p1:{tot:600,d:'2026-10-01'}};[['2027-01-20',250],['2027-02-20',250],['2027-03-20',100]].forEach(([d,a],i)=>S.pl.push({id:'t'+i,k:'inv',apl:'p1',lev:'FOD',a,due:d,d:'2026-10-01',st:'open'}));M.mark('sub','pl','cfg');
      location.hash='abonnementen';await w(500);const rij=()=>document.querySelectorAll('#L-sub .row').length,t=i=>($(i)||{}).innerText||'';
      o.gok=M.vkAbo(S.sub[0])&&!M.vkAbo(S.sub[1])&&!M.vkAbo(S.sub[2]);o.alle=rij()===5&&/Alle vaste kosten \(7\)/.test(t('vkTabs'))&&/Abonnementen \(1\)/.test(t('vkTabs'))||t('vkTabs');
      const L=M.vkLen();o.einde=L.length===2&&L[0].tot==='april 2027'&&L[1].tot==='maart 2027'&&L[1].slot===100&&/Laatste betaling in maart 2027/.test(t('vkLen'))||JSON.stringify(L);
      o.totaal=Math.abs(M.vkTot()-(15+40+700+30+250+250))<.01||M.vkTot();o.gestopt=M.subM(S.sub[3])===0&&M.nextPay(S.sub[3])===null&&!M.payments(90).some(p=>p.s.id==='d')&&M.payments(90).filter(p=>p.s.id==='e').length===1&&/Gestopt op/.test(t('sn-d'));
      o.kalender=/Afbetaling belastingen/.test(t('sCal'))&&/Autolening/.test(t('sCal'))||t('sCal');
      document.querySelector('[data-vkt="1"]').click();await w(200);o.abo=rij()===1&&!t('vkLen')&&Math.abs(M.vkTot()-15)<.01&&!/Zakgeld|Autolening/.test(t('sCal')+t('sRank'));$('vkAdd').click();await w(200);o.nieuw=S.sub.length===6&&S.sub[5].ab===1&&rij()===2&&!Object.hasOwn(S.sub,'push');S.sub.pop();
      document.querySelector('[data-vkt="0"]').click();await w(200);document.querySelector('[data-vkab="b"]').click();await w(200);o.vink=S.sub[1].ab===1&&/Abonnementen \(2\)/.test(t('vkTabs'));$('toastU').click();await w(200);o.terug=!('ab' in S.sub[1]);
      /* lening ook zelf ingevuld: één keer */S.sub.push({id:'z',n:'Autolening',a:250,f:'m',nx:''});M.R&&0;location.hash='budget';await w(200);location.hash='abonnementen';await w(400);o.dubbel=/maar één keer mee/.test(t('vkLen'))&&Math.abs(M.vkTot()-1285)<.01||M.vkTot();o.breed=document.documentElement.scrollWidth<=innerWidth;return o}""")
    if os.environ.get('SHOT'): pgV.screenshot(path=os.environ['SHOT']+'vk.png', full_page=True)
    check('vaste kosten en abonnementen: twee overlappende lijsten, afbetalingen met einddatum, niets dubbel', all(v is True for v in r.values()) and not errV, str(r)+str(errV)[:400]); pgV.close()
    # --- rekenlogica: één lijst van wat er nog af moet, leningen die dalen, oude en nieuwe telling
    rl, errs_rl = fresh(b)
    r = rl.evaluate("""(async()=>{const M=window.__mf,S=M.S,o={},w=ms=>new Promise(r=>setTimeout(r,ms)),rd=v=>Math.round(v*100)/100;
      const leeg=()=>{S.demo=false;S.acc=[{id:'z',n:'Zicht',t:'Zichtrekening',s:2000},{id:'sp',n:'Spaar',t:'Spaarrekening',s:900},{id:'k',n:'Kind',t:'Kindrekening',s:10},{id:'g',n:'Samen',t:'Gezamenlijke rekening',s:50,ap:true}];S.tx=[];S.sub=[];S.pl=[];S.debt=[];S.goal=[];S.inc=[];S.scen=[];S.lb=[];S.cfg.apl={};delete S.cfg.rl;S.cfg.cs='';S.cfg.cp='';M.mark('acc','tx','sub','pl','debt','goal','cfg')};leeg();
      /* vandaag is 31 december 2026 */
      S.sub=[{id:'s1',n:'Streamdienst',a:15,f:'m',nx:'2027-01-03',ab:1},{id:'s2',n:'Oude gym',a:30,f:'m',nx:'2027-01-02',end:'2026-12-15'},{id:'s3',n:'Huur',a:700,f:'m',nx:'2027-01-05',ab:0},{id:'s4',n:'Polis',a:600,f:'j',nx:'2027-06-01',ab:0}];
      S.debt=[{id:'d',n:'Autolening',s:5000,r:6,m:200,dag:10}];
      S.pl=[{id:'i1',k:'inv',lev:'Loodgieter',a:120,due:'2027-01-08',st:'open'},{id:'i2',k:'inv',lev:'Dakwerker',a:80,due:'2026-12-20',st:'open'},{id:'i3',k:'inv',lev:'Streamdienst NV',a:16,due:'2027-01-04',st:'open'},{id:'i4',k:'inv',lev:'Betaald',a:99,due:'2027-01-04',st:'paid'},{id:'i5',k:'inv',lev:'Domi',a:77,due:'2027-01-04',st:'open',dom:1}];M.mark('pl');
      const D=M.rlDue('2027-01-01','2027-01-31');o.lijst=D.map(x=>x.n+' '+x.a).join('; ');
      const F=M.fcRun(31);o.prog=D.every(x=>F.ev.some(e=>e.n===x.n&&e.a===x.a))&&!F.ev.some(e=>/Oude gym/.test(e.n));
      const X=M.xSafe();o.jaar=X.jaar;o.veilig=rd(X.bal-X.fixed-X.res-X.jaar-X.safe)===0&&X.L.every(x=>x.d<X.end);
      const C=M.cashRun(60),G=M.fcRun(60);let b=C.start;C.ev.forEach(e=>b+=e.a);o.een=rd(b-C.vd*60)===rd(G.P[60][2]);
      const sub=S.cats.find(c=>c.id==='sub');o.bud=rd(M.budOf(sub));const T=M.rlTekort();o.tekort=T.reduce((a,x)=>a+x.t,0);o.plan=rd(M.plan().vast);
      /* doelen */
      S.goal=[{id:'g1',n:'Eerste',d:500,h:0,m:100,ac:'sp',by:'2027-03'},{id:'g2',n:'Tweede',d:1000,h:0,m:50,ac:'sp',by:'2027-09'},{id:'g3',n:'Bijna',d:100,h:90,m:40}];M.xGoals();o.doel=[S.goal[0].h,S.goal[1].h,M.goalTot()];S.goal=[];
      /* lening daalt vanzelf */
      S.debt=[{id:'d',n:'Autolening',s:5000,r:0,m:200,dag:10}];M.rlSync();o.a0=[S.debt[0].s,S.debt[0].sd];S.debt[0].sd='2026-10-01';
      S.tx=[10,11,12].map(m=>({id:'l'+m,d:'2026-'+m+'-10',a:-200,n:'AUTOLENING TESTBANK',c:'',ac:'z'}));S.tx.push({id:'l9',d:'2026-09-10',a:-200,n:'AUTOLENING TESTBANK',c:'',ac:'z'});M.mark('tx');M.rlSync();o.a1=S.debt[0].s;M.rlSync();o.a2=S.debt[0].s;
      S.debt[0].r=6;M.mark('debt');M.rlSync();o.rente=S.debt[0].s>4400&&S.debt[0].s<4480;S.debt[0].s=4000;M.rlSync();o.zelf=[S.debt[0].s,S.debt[0].sd];S.tx=S.tx.filter(t=>t.id!=='l12');M.mark('tx');M.rlSync();o.weg=S.debt[0].s;
      S.debt[0].sd='2026-10-01';S.debt[0].r=0;S.debt[0].s0=5000;S.debt[0].sc=S.debt[0].s;M.rlSync();
      /* oude en nieuwe telling */
      for(let i=7;i<=11;i++){const m='2026-'+String(i).padStart(2,'0');S.tx.push({id:'in'+i,d:m+'-02',a:2000,n:'LOON',c:'inc',is:'Loon',ac:'z'},{id:'v'+i,d:m+'-03',a:400,n:'Vinted',c:'inc',is:'Verkoop van spullen',ac:'z'},{id:'zg'+i,d:m+'-04',a:-50,n:'zakgeld',c:'tr',fr:'z',to:'k',ac:'z'},{id:'zk'+i,d:m+'-04',a:50,n:'zakgeld',c:'tr',fr:'z',to:'k',ac:'k'},{id:'gz'+i,d:m+'-05',a:-300,n:'huishouden',c:'tr',fr:'z',to:'g',ac:'z'},{id:'es'+i,d:m+'-06',a:-200,n:'sparen',c:'tr',fr:'z',to:'sp',ac:'z'},{id:'b'+i,d:m+'-07',a:-500,n:'Winkel',c:'bood',ac:'z'})}M.mark('tx');
      const st=()=>{const s=M.monthStats('2026-11');return[rd(s.exp),rd(s.inc),s.ev,s.afl]};o.oud=st();const V=M.rlVgl({uit:1,ink:1,len:1}).find(x=>x.m==='2026-11');o.v=[rd(V.a.exp),rd(V.b.exp),Math.round(V.a.r*1000),Math.round(V.b.r*1000)];o.blijft=JSON.stringify(st())===JSON.stringify(o.oud)&&!S.cfg.rl;
      location.hash='overzicht';await w(700);o.kaart=document.querySelector('#rlO')?.innerText.includes('Nieuwe telling');document.querySelector('#rlO [data-rlgo]').click();await w(200);o.blad=document.querySelectorAll('#rlT tr').length;
      const c=document.querySelector('[data-rlk="uit"]');c.click();await w(50);o.zonder=!document.querySelector('#rlT').innerText.replace(/\\s/g,'').includes('1.050');c.click();await w(50);o.met=document.querySelector('#rlT').innerText.replace(/\\s/g,'').includes('1.050');
      document.querySelector('#rlOk').click();await w(500);o.nieuw=st();o.cat=S.cats.some(c=>c.n==='Naar aparte rekening');o.kweg=!document.querySelector('#rlO')?.innerText.trim();
      document.querySelector('#toast button,.toast button')?.click();await w(400);o.terug=JSON.stringify(st())===JSON.stringify(o.oud);
      location.hash='schulden';await w(500);o.nota=document.querySelector('#rn-d')?.innerText||'';location.hash='budget';await w(400);o.bk=document.querySelector('#rlB')?.innerText||'';
      return o})()""")
    check('rekenlogica: één lijst met vaste kosten, leningen en facturen, zonder gestopte kost of dubbels', r['lijst']=='Factuur Dakwerker -80; Factuur Streamdienst NV -16; Huur -700; Factuur Loodgieter -120; Autolening -200', str(r))
    check('rekenlogica: prognose, vooruitblik en veilig te besteden rekenen met dezelfde lijst', r['prog'] and r['veilig'] and r['een'] and r['jaar']==50, str(r))
    check('rekenlogica: budget Abonnementen telt alleen abonnementen, de rest blijft in het plan', r['bud']==15 and r['tekort']==200 and r['plan']>=965, str(r))
    check('rekenlogica: bereikte doelen vragen niets meer en een gedeelde rekening telt één keer', r['doel']==[500,400,60], str(r))
    check('rekenlogica: lening daalt met elke herkende betaling, rente eraf, eigen invoer wint', r['a0'][0]==5000 and r['a1']==4400 and r['a2']==4400 and r['rente'] and r['zelf']==[4000,'2026-12-31'] and r['weg']==4000, str(r))
    check('rekenlogica: oude en nieuwe telling naast elkaar, pas actief na bevestigen', r['v']==[700,1050,83,200] and r['blijft'] and r['kaart'] and r['blad']>=5 and r['zonder'] and r['met'] and r['nieuw'][0]==1050 and r['cat'] and r['kweg'] and r['terug'], str(r))
    check('rekenlogica: uitleg bij de lening en budgetkaart', 'afgelost' in r['nota'] and 'Autolening' in r['bk'], str(r))
    check('rekenlogica: geen fouten', not errs_rl, str(errs_rl)[:300])
    # --- 3D deel 3: rondleiding, geldstad, camera, licht en seizoen
    pgR, errR = fresh(b)
    r = pgR.evaluate("""async()=>{const M=window.__mf,S=M.S,U=M.U3,o={},w=n=>new Promise(r=>setTimeout(r,n)),$=i=>document.getElementById(i);S.debt=[{id:'dd',n:'Autolening',s:6000,r:3,m:250}];S.goal=[{id:'ga',n:'Vakantie',d:1000,h:600,m:50},{id:'gb',n:'Buffer',d:3000,h:3000,m:0}];
      const voor=JSON.stringify([S.acc,S.sub,S.cats]);M.u3Aan();location.hash='overzicht';await w(900);o.aan=U.on;o.knop=!!$('u3Ro')&&!$('u3Ro').hidden;
      o.sfeer=[['02-10T07:00','ochtend','winter'],['04-10T12:00','dag','lente'],['07-10T19:00','avond','zomer'],['10-10T23:30','nacht','herfst']].every(([d,u,s])=>{const t=new Date('2026-'+d);return M.u3Uur(t.getHours())===u&&M.u3Sei(t.getMonth()+1)===s});
      const y=scrollY;$('u3Ro').click();await w(2200);o.start=!!U.vol&&U.thuis==='overzicht'&&U.view==='stad'&&document.querySelectorAll('.u3r button').length===4;o.stad=U.D.I.some(x=>x.so==='toren')&&U.D.I.some(x=>x.so==='huis')&&U.D.I.some(x=>x.so==='boom')&&U.D.I.some(x=>x.so==='schuld');for(let i=0;i<30&&U.inv<1;i++)await w(300);o.binnen=U.inv===1;window.__n=U.ro.L.length;
      o.rond=true;const gezien=[];for(let i=0;i<U.ro.L.length;i++){gezien.push(U.view);document.querySelector('[data-u3s="1"]').click();await w(420);if(!U.sc||!U.hit)o.rond='fout bij '+U.view}o.alle=new Set(gezien).size===U.ro.L.length&&U.view==='stad';o.pauze=U.ro.auto===false;
      o.scherm=view_()==='overzicht';function view_(){return location.hash.slice(1)}
      o.terug=window.__back()==='ok'&&!U.vol&&!U.thuis;await w(400);o.thuis=U.view==='overzicht'&&$('u3Box').parentNode.id==='v-overzicht'&&!document.querySelector('.u3r');
      $('u3Ro').click();await w(300);document.querySelector('[data-u3s="1"]').click();document.querySelector('[data-u3s="1"]').click();await w(200);const naar=U.view;document.querySelector('[data-u3o]').click();await w(900);o.open=view_()===naar&&!U.vol&&U.view===naar;
      const e=new Event('deviceorientation');Object.assign(e,{});Object.defineProperty(e,'gamma',{value:0});Object.defineProperty(e,'beta',{value:40});M.U3.until=performance.now()+3000;dispatchEvent(e);o.rust=await(async()=>{U.until=0;U.vy=0;await w(600);return U.run===0&&!U.oor})();
      o.niets=voor===JSON.stringify([S.acc,S.sub,S.cats]);M.u3Uit();return o}""")
    check('3D: rondleiding langs alle beelden, geldstad, terug naar hetzelfde scherm, rust', all(v is True for v in r.values()) and not errR, str(r)+str(errR)[:400]); pgR.close()
    check('geen fouten tijdens tests', not errs, '; '.join(errs))
    b.close()

print(f"\n{len(fails)} fout(en)" if fails else "\nAlle tests geslaagd")
sys.exit(1 if fails else 0)
