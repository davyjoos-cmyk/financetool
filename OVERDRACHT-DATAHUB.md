# Overdracht: Data Hub en bankkoppeling

Bijgewerkt 30 december 2026, stand v1.0.283. Dit werk gebeurde in een aparte chat en gaat verder in de chat "Finance app". Alles staat op `main`; er is geen werk in uitvoering. De branch `data-hub-2` is oud en niet meer nodig.

## Waar staat wat
| Onderdeel | Bestand |
|---|---|
| Register van bronnen (`DHC`), adapters (`DHA`), status, historiek, frequentie, scherm (`rHub`, `dhDetail`) | `src/js/99-s99-datahub.js` |
| Wachtlijst (`dqA`, IndexedDB `mf-hub`), herkennen van dubbels, bankkoppeling (`eb…`), kostprijs Bitvavo, facturen in xml | `src/js/99-s99b-wachtlijst.js` |
| Saldocontrole (`sk…`), ophalen op de achtergrond met schakelaar (`bg…`), verouderde koersen (`vk…`) | `src/js/99-s99c-controle.js` |
| Subrekeningen zonder rekeningnummer herkennen, rekeningen van een kind gescheiden (`sr…`) | `src/js/99-s99d-subrekeningen.js` |
| `kidOf(a)`, `own(a)`, `uL(s)` (UTC naar eigen tijd) | `src/js/00-kern-basis.js` |
| Versleutelde sleutels, bank (alleen lezen), beurzen, dagelijkse taak | `Vault.java`, `Bank.java`, `Exchanges.java`, `SyncJob.java` |
| Terugkeerpagina voor de bank, via GitHub Pages (`main`, `/docs`) | `docs/bank.html` |

## Bevestigd met echte gegevens
- BNP Paribas Fortis en Revolut via Enable Banking: verrichtingen komen binnen.
- Bitvavo is gekoppeld volgens de to do.

## Nog niet bevestigd op een echt toestel
- Ophalen op de achtergrond: in Data Hub, Historiek hoort "op de achtergrond" te verschijnen. Werkt alleen bij hoogstens één dag tussen twee ophalingen.
- Opnieuw openen als Android de pagina stopte (`onRenderProcessGone`) en opnieuw tekenen na terugkeren.
- Waarschuwing voor de toestemming van de bank vervalt (hoogstens 180 dagen).

## Beslist
- Keytrade blijft via het inlezen van afschriften, niet via de bankkoppeling.
- De openbare ondertekensleutel blijft; een geheime sleutel niet meer voorstellen.
- Verrichtingen van de bank komen altijd eerst in de wachtlijst; de gebruiker voegt zelf toe.
- Alleen officiële API's en sleutels met leesrechten. Geen bankwachtwoorden bewaren.

## Kind gescheiden
- `kidOf(a)` geeft de kinderrekening waar een rekening bij hoort: zelf, via `sub` of via `who`. `own(a)` is dan onwaar.
- Overboekingen worden nooit voorgesteld tussen eigen rekeningen en die van het kind; wel binnen één groep.
- Geld aan het kind dat vroeger al als overboeking stond, is niet aangepast. Omzetten naar zakgeld kan alleen als voorstel dat eerst nagekeken wordt.

## Valkuilen
- `mark()` bewaart alles. Bij lange lijsten eerst de maanden verzamelen en één keer `mark(...M)` doen, anders loopt de app vast.
- Dubbels van de bank herkennen op `entry_reference`, nooit op `transaction_id`: dat verandert.
- Nieuwe modules moeten alfabetisch voor `99-start.js` komen.
- Tijdstippen staan in UTC; tonen met `uL()`.

## Mogelijk later, niet gevraagd
- Bitpanda, Coinbase, Binance, Trading 212, Interactive Brokers, Saxo.
- Aankopen en verkopen van KuCoin en Kraken (nu alleen het saldo).
