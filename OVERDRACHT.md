# Overdracht: kassatickets, Doccle, ACV, artikelnamen en mailverslag

Bijgewerkt 26 december 2026. Dit werk gebeurde in een aparte chat en gaat verder in de chat "Finance app".

Data Hub en bankkoppeling: zie [OVERDRACHT-DATAHUB.md](OVERDRACHT-DATAHUB.md).

## Klaar
| Onderdeel | Module in `src/js` | Sinds |
|---|---|---|
| Tickets van Delhaize ophalen via de website | `98-zzzzzzzzz-winkeltickets.js` (x40) | 1.0.152 |
| Doccle- en ACV-documenten importeren | `98-zzzzzzzzzz-doccle.js` (x41) | 1.0.153 |
| Kaartje: uitgaven zonder artikelen | `98-zzzzzzzzzzz-zonder-artikelen.js` (x42) | 1.0.153 |
| Import loopt door op de achtergrond | `98-zzzzzzzzzzzz-achtergrond.js` (x43), `TicketService.java` | 1.0.153 |
| Fijnere soorten, eigen groepen, "Wat je kocht per winkel" | `98-zzzzzzzzzzzzz-spullen.js` (x44) | 1.0.154 |
| Kaartje "Tickets na te kijken" | `98-zzzzzzzzzzzzzz-nakijken.js` (x45) | 1.0.155 |
| Productnamen verbeteren, zelf of met Claude | `98-zzzzzzzzzzzzzzz-artikelnamen.js` (x46) | 1.0.161 |
| Verslag per mail die Claude las | `98-zzzzzzzzzzzzzzzz-mail-verslag.js` (y48) | volgende build |

## Nog niet op een echt toestel of echte account bevestigd
- Doccle- en ACV-import
- doorlopen op de achtergrond
- namen verbeteren met een echte Claude-sleutel, en het mailverslag

Delhaize is wel bevestigd: 71 tickets gelezen, waarvan 4 met een afwijkend totaal.

## Voorgesteld, nog geen antwoord
- Wachtrij om meerdere website-imports na elkaar te starten (nu: één tegelijk)

## Afspraken
- MyMinfin hoeft niet.
- Na wijzigingen alleen de APK bouwen; het web-artifact niet bijwerken tenzij gevraagd.
- Geen echte bonnen, uittreksels of namen in deze openbare repo.
- Het script op Doccle en ACV betaalt, deelt en verwijdert nooit iets.
- Geleerde productnamen staan in `S.cfg.artN` (niet `S.cfg.pn`, dat is de naam van de partner).
- Nieuwe modules krijgen een eigen voorvoegsel; x40 tot x46, y47 en y48 zijn bezet.
