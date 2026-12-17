# OCHE

Darts scorebord voor je telefoon. Jij gooit. Wij tellen.

Een installeerbare web-app (PWA) in de Arena-huisstijl: zwart, één felle kleur (volt) voor wie er aan de beurt is, grote cijfers die je vanaf de oche kunt lezen.

## Wat er nu in zit

- **X01**: 301, 501, 701 en 1001. Dubbel, master of enkel uit, direct of dubbel in. Legs of sets.
  - Uitgooiroute onder de stand, met de finishdubbel in volt.
  - Snelle toetsen voor 180, 140, 100 en 60.
  - Bust en onmogelijke scores (zoals 179) worden herkend.
  - Bij een finish vraagt de app met hoeveel pijlen, zodat gemiddelde en beste leg kloppen.
- **Cricket**: standaard en cut-throat, per pijl in te voeren, met enkel, dubbel en triple.
- **Tegen de computer**: voeg in Instellen een bot toe, niveau 1 (gemiddelde rond 20) tot 10 (rond 110). De bot gooit echt: elke pijl wordt op een dartbord met de echte maten gesimuleerd, gericht op T20 of op de uitgooiroute, met een afwijking die bij het niveau hoort. Je ziet zijn pijlen een voor een. Terugdraaien gaat terug naar je eigen laatste beurt.
- **Terugdraaien**: elke beurt of pijl, ook na de winnende.
- **Uitslag**: gemiddelde, eerste 9, uitgooipercentage, hoogste finish, beste leg, 180's, en een overzicht per leg. Met Revanche start je dezelfde wedstrijd opnieuw, met een andere beginner.
- **Start, Statistiek en Profiel**: een tabbalk onderin. Op Start zie je je eigen gemiddelde en kies je samen spelen of tegen de bot. Statistiek toont je cijfers en een grafiek van je gemiddelde per wedstrijd. In Profiel zet je je naam, zodat de app weet welke speler jij bent.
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
