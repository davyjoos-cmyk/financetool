# Mijn financiën

Persoonlijke financiële app voor Android: budget, verrichtingen, bonnetjes,
abonnementen, doelen, schulden, crypto en vermogen, allemaal op je eigen toestel.
De app is een WebView-omhulsel rond dezelfde pagina als de webversie in Claude.

## Installeren

1. Open op je gsm **[Releases](../../releases/latest)** en download `mijn-financien.apk`.
2. Open het bestand. Sta "Installeren uit onbekende bronnen" toe voor je browser of
   bestandsbeheerder als Android daarom vraagt.

## Updaten

Tik in de app bovenaan op **Update**. De app zoekt de nieuwste release op GitHub,
downloadt ze en laat Android de update installeren; je gegevens blijven behouden.
Staat er een nieuwe versie klaar, dan kleurt de knop roze met het versienummer.

Bij de eerste update vraagt Android om toe te staan dat Mijn financiën apps mag
installeren.

Handmatig kan ook: download de nieuwe APK bij Releases en open ze.

## Wat de app kan

- **Overzicht** – wat je deze maand overhoudt, kerncijfers, signalen (boven budget,
  budget per dag, aflopende contracten, wie wie wat verschuldigd is), komende betalingen.
- **Verrichtingen** – uitgaven, inkomsten en overboekingen tussen eigen rekeningen
  (past de saldo's aan), splitsen over categorieën, gedeelde kosten, zoeken en filteren.
  Import van rekeningafschriften als pdf (BNP Paribas Fortis, Revolut…), Excel, CSV of JSON —
  Revolut-exports worden herkend, ook het geconsolideerde pdf-afschrift met keuze per rekening (geannuleerde en vreemde munten overgeslagen, kosten verrekend, opwaarderingen als overboeking), met automatische categorieën via regels en
  controle op dubbele verrichtingen.
- **Delen met** – kies in een andere app (bankapp, galerij, bestanden) ‘Delen’ →
  Mijn financiën: een pdf-afschrift, Excel- of CSV-bestand gaat naar de import, een foto wordt een bonnetje.
- **Bonnetjes** – foto met de camera of uit de galerij. Met een Claude API-sleutel
  worden winkel, datum, totaal en artikelen automatisch ingevuld en verdeeld.
- **Kassatickets van Delhaize** – meld je in de app aan op delhaize.be, open Mijn tickets en tik op
  Ophalen: de app klapt de maanden open, opent de tickets zelf en leest de antwoorden van de website mee. Op de computer kan het
  met een script in de console of een HAR-bestand. Dit is geen officiële koppeling: past Delhaize de site aan, dan kan het stoppen.
- **Documenten uit Doccle en Mijn ACV** – meld je in de app aan op de site, open één document en tik op Ophalen. De app neemt de pdf over,
  probeert ook de andere documenten uit de lijst en leest ze in zoals je andere documenten. Geen officiële koppeling.
- **Budget** – per categorie, met potjes die overschot of tekort meenemen, en een
  maand die op je loondag kan beginnen.
- **Cashflow** – verwacht saldo tot 6 maanden vooruit, met scenario's.
- **Abonnementen** – betaalkalender, herkenning van terugkerende betalingen,
  export naar je agenda (.ics) met herinnering.
- **Doelen** – streefbedrag en -datum, benodigde inleg per maand, storten.
- **Schulden** – einddatum en rente per lening, lawine- en sneeuwbalmethode vergelijken.
- **Vermogen** – rekeningen gegroepeerd per instelling (Keytrade, BNP Paribas Fortis, Revolut,
  BUX, Finst, KuCoin, cold wallet…), kindrekening apart, maandelijkse momentopnames.
- **Beleggingen** – aandelen, ETF's, fondsen en crypto over alle platformen en wallets:
  waarde, kostprijs, rendement, verdeling per soort en per platform. Koersen via Yahoo
  Finance (effecten) en CoinGecko (crypto); import van posities of transacties uit
  Delta (eToro, verdeeld per platform en wallet), BUX, KuCoin, Finst, Revolut X enz.
- **Spaarplannen (DCA)** – vaste aankopen per dag, week of maand, die je met één tik verwerkt.
- **Belasting** – per jaar pensioensparen, rente, dividend, schatting van de beurstaks en je
  buitenlandse rekeningen, als voorbereiding op je aangifte (geen fiscaal advies).
- **Analyse** – uitgaven per categorie, verloop, grootste posten, overzicht per maand.
- **Gedeeld** – kosten delen met partner of huisgenoot en verrekenen.
- **Archief** – garanties, polissen en contracten met einddatum en bestand.
- **Prognose** – groei van je inleg en de 4%-vuistregel.
- **Data Hub** – alle bronnen op één plek: wat verbonden is, laatste en volgende synchronisatie, fouten, historiek en
  een catalogus die eerlijk zegt wat automatisch kan en wat niet. Per bron pauzeren, tijdstip kiezen of verwijderen.
  Je bank koppelen kan via Enable Banking (alleen lezen, met je eigen sleutel): nieuwe verrichtingen komen eerst in een
  wachtlijst. `docs/bank.html` is de pagina waarmee je na het aanmelden terugkeert in de app. UBL-facturen (xml) worden gelezen.
- **Instellingen** – back-up (JSON, samenvoegen of vervangen), wekelijkse automatische back-up,
  export naar CSV en Excel, pincode met herstelcode en vingerafdruk, meldingen,
  wisselkoersen, regels voor categorieën (die de app ook zelf voorstelt).
- **Widget** – op je startscherm: wat je vandaag nog kunt uitgeven en je nettovermogen.

## Gegevens en privacy

- Alles staat **alleen op je toestel**. Er is geen server en geen account.
- Als je de app verwijdert, zijn je gegevens weg. Maak geregeld een back-up via
  Instellingen → Back-up downloaden. Android neemt app-gegevens normaal ook mee in je
  Google-back-up.
- Exports komen in `Downloads/Mijn financien`, camerafoto's van bonnetjes ook in
  `Afbeeldingen/Mijn financien`.
- API-sleutels en het mailwachtwoord staan versleuteld op het toestel (sleutelopslag van Android) en zitten niet in je back-up.
  Bonnetjes en afschrifttekst gaan dan naar de gekozen dienst: Claude kost een paar eurocent
  per scan, Gemini heeft een gratis tegoed (aistudio.google.com).
- Rekeningnummers worden herkend uit afschriften (IBAN en oud formaat 000-0000000-00),
  uit CSV-kolommen en uit gekoppelde overboekingen; lukt dat niet, dan zoekt de AI ze.
- Koersen worden opgehaald bij CoinGecko (alleen de muntsymbolen worden verstuurd).

## Overzetten vanuit de webversie in Claude

In Claude → Instellingen → **Back-up downloaden**, dan in de app →
Instellingen → **Back-up uit bestand**.

## Verschil met de webversie

| | Webversie in Claude | Android-app |
|---|---|---|
| Opslag | Je Claude-account, op al je toestellen | Alleen dit toestel |
| Bonnetjes lezen | Inbegrepen | Met eigen API-sleutel |
| Bestanden | In Claude | In de app, ‘openen’ zet een kopie in Downloads |
| Koersen | Claude zoekt op het web | CoinGecko |

## Tests

Bij elke push draait eerst `tests/test_app.py`: de app wordt in Chromium geladen en
leest de voorbeeldbestanden in `tests/fixtures` in (BNP- en Revolut-afschriften, Revolut-CSV
en -Excel, KuCoin, Delta). Pas als alle tests slagen, wordt de APK gebouwd.

## Bouwen

Elke push naar `main` (behalve wijzigingen aan `.md`-bestanden) bouwt via GitHub
Actions een ondertekende APK en zet die als nieuwe release online. Het versienummer
volgt het runnummer, dus elke build installeert als update.

Opbouw van het project:

```
src/app.html                     de pagina (met plaatshouders voor stijl en code)
src/css/app.css                  de stijl
src/js/*.js                      de code, per onderdeel (00-06 kern, 50-99 uitbreidingen)
tools/build.py                   voegt alles samen tot één bestand
app/src/main/assets/index.html   de gebouwde app (zelfde pagina als de webversie)
app/src/main/assets/shim.js      koppeling naar Android: opslag, downloads, bonnetjes
app/src/main/java/.../MainActivity.java   WebView, camera, bestanden, Downloads, updates
app/release.keystore             publieke ondertekensleutel
.github/workflows/build.yml      bouwen en releasen
```

Een nieuwe versie van de pagina: pas de bestanden in `src/` aan en voer
`python3 tools/build.py` uit. Dat schrijft `financien.html` (webversie) en
`app/src/main/assets/index.html` (met `<script src="shim.js"></script>` voor de APK).
De APK wordt ondertekend met de **publieke** sleutel `app/release.keystore`
(wachtwoord in `app/build.gradle`), zodat bouwen zonder instellingen werkt en elke
nieuwe versie als update installeert. Wie meer zekerheid wil, zet een eigen sleutel in
de secrets `KEYSTORE_B64` (base64) en `KS_PASS`; die gaan dan voor. Let op: een andere
sleutel betekent één keer de app verwijderen en opnieuw installeren (back-up vooraf).
Lokaal bouwen: `./gradlew assembleRelease` (JDK 17, Android SDK 35).
