# Mijn financiën – Android-app

Android-versie van de webapp "Mijn financiën". De app draait volledig op je toestel
(WebView) en bewaart je gegevens lokaal.

## APK bouwen met GitHub (gratis, zonder Android Studio)

1. Maak op github.com een nieuwe **privé** repository, bv. `mijn-financien-apk`.
2. Zet de inhoud van deze map erin:
   ```
   git init
   git add .
   git commit -m "Mijn financiën Android"
   git branch -M main
   git remote add origin https://github.com/<jouw-naam>/mijn-financien-apk.git
   git push -u origin main
   ```
3. Open het tabblad **Actions**. De workflow "APK bouwen" start vanzelf (± 3–5 minuten).
4. Open **Releases** (rechts op de repo-pagina) en download `mijn-financien.apk`. (Of: Actions → run → artifact **mijn-financien-apk**.)
5. Zet de APK op je gsm en open hem. Sta "Installeren uit onbekende bronnen" toe als
   Android daarom vraagt.

Een update bouwen: vervang `app/src/main/assets/index.html`, verhoog `versionCode`
in `app/build.gradle` en push opnieuw. Omdat elke build met dezelfde sleutel
(`app/release.keystore`) ondertekend is, installeert een nieuwe APK als update en blijven
je gegevens behouden. Houd de repository privé: die sleutel hoort bij jou.

## Wat werkt anders dan in Claude

| Functie | In Claude | In de Android-app |
|---|---|---|
| Opslag | In je Claude-account, op alle toestellen | Alleen op dit toestel |
| Bonnetjes lezen | Via je Claude-abonnement | Met je eigen API-sleutel (Instellingen), anders handmatig |
| Bonfoto's en documenten | In Claude | In de app; ‘Bestand openen’ zet een kopie in Downloads |
| Cryptokoersen | Claude zoekt op het web | Rechtstreeks via CoinGecko |
| Back-up, CSV, Excel, agenda | Download | Opgeslagen in Downloads/Mijn financien |
| Camera | Via Claude | Via je camera-app; foto's komen ook in Afbeeldingen/Mijn financien |

**Belangrijk:** als je de app verwijdert, verdwijnen je gegevens. Maak geregeld een
back-up (Instellingen → Back-up downloaden). Android neemt app-gegevens normaal ook mee
in je Google-back-up.

Overzetten van Claude naar de app: in Claude → Instellingen → Back-up downloaden, dan in
de app → Instellingen → Back-up uit bestand.
