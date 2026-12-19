# OCHE

Darts scorebord voor je telefoon. Jij gooit. Wij tellen.

Een installeerbare web-app (PWA) in de Arena-huisstijl: zwart, één felle kleur (volt) voor wie er aan de beurt is, grote cijfers die je vanaf de oche kunt lezen.

## Wat er nu in zit

- **X01**: 301, 501, 701 en 1001. Dubbel, master of enkel uit, direct of dubbel in. Legs of sets.
  - Uitgooiroute onder de stand, met de finishdubbel in volt.
  - Vier snelknoppen voor scores, zelf te kiezen in Profiel (standaard 180, 100, 60 en 45). "0, OK" voert een mis in.
  - Bust en onmogelijke scores (zoals 179) worden herkend.
  - Bij een finish vraagt de app met hoeveel pijlen, zodat gemiddelde en beste leg kloppen.
  - Stond je op een finish, dan vraagt de app hoeveel pijlen er op de dubbel gingen. Zo is het uitgooipercentage per pijl. In Profiel kun je die vraag uitzetten.
  - Beurtenlijst per leg: tik op een eigen beurt om een typfout te herstellen. Een wijziging die verandert wie de leg uitgooit wordt geweigerd.
  - Met drie tot zes spelers staat de stand in een raster van twee kolommen, zodat het toetsenbord altijd past.
- **Cricket**: standaard en cut-throat, per pijl in te voeren, met enkel, dubbel en triple.
- **Tegen de computer**: voeg in Instellen een bot toe, niveau 1 (gemiddelde rond 20) tot 10 (rond 110). De bot gooit echt: elke pijl wordt op een dartbord met de echte maten gesimuleerd, gericht op T20 of op de uitgooiroute, met een afwijking die bij het niveau hoort. Je ziet zijn pijlen een voor een, rustig of snel (in te stellen in Profiel). Terugdraaien gaat terug naar je eigen laatste beurt, en de bot gooit daarna precies hetzelfde: zijn pijlen hangen af van de wedstrijd en de beurt, niet van het toeval van dat moment. Bij Cricket staat per niveau de marks per ronde.
- **Terugdraaien**: elke beurt of pijl, ook na de winnende.
- **Uitslag**: vanuit jouw kant (Gewonnen of Verloren, jouw kolom gemarkeerd). Gemiddelde, eerste 9, uitgooipercentage, hoogste finish, beste leg, 180's, en een overzicht per leg. Met Revanche start je dezelfde wedstrijd opnieuw, met een andere beginner.
- **Start, Statistiek en Profiel**: een tabbalk onderin. Op Start zie je je eigen gemiddelde en kies je samen spelen of tegen de bot. Statistiek toont je cijfers per spel (X01 of Cricket) en periode (alles, 30 of 7 dagen): gemiddelde, eerste 9, uitgooi, scoreverdeling per leg, marks per ronde, een grafiek per wedstrijd en je wedstrijden met winst of verlies. In Profiel zet je je naam, zodat de app weet welke speler jij bent.
- **Bewaren**: alles blijft op het toestel staan. Een lopende wedstrijd overleeft het sluiten van de app.
- **Tijdens het spelen**: het scherm blijft aan en je voelt een korte tik bij elke invoer.
- **Toetsenbord**: werkt ook. Cijfers, Enter, Backspace, en U om terug te draaien.

Binnenkort: rond de klok, Shanghai, Killer, Bob's 27, trainingen en statistiek over tijd.

## Ontwikkelen

```bash
npm install
npm run dev        # lokale server
npm test           # spelregels (vitest)
npm run typecheck
npm run build      # productie-build in dist/
node scripts/icons.mjs   # app-iconen opnieuw maken uit public/icon.svg (Playwright nodig)
```

## Opbouw

- `src/game/`: spelregels zonder UI.
  - `checkout.ts`: uitgooiroutes.
  - `x01.ts` en `cricket.ts`: telling.
  - `stats.ts`: cijfers.
  - `board.ts` en `bot.ts`: het dartbord, het werpmodel en hoe de bot mikt. De niveaus zijn geijkt met simulaties van 501-legs.
  - Een wedstrijd is een lijst beurten of pijlen. De stand wordt daar telkens opnieuw uit berekend, dus terugdraaien is gewoon het laatste item weghalen.
- `src/store/`: opslag in localStorage en hulpfuncties per wedstrijd.
- `src/ui/`: schermen (Home, Instellen, X01, Cricket, Uitslag) en onderdelen.
- `src/styles/app.css`: de huisstijl als CSS-variabelen.
