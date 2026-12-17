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
- **Terugdraaien**: elke beurt of pijl, ook na de winnende.
- **Uitslag**: gemiddelde, eerste 9, uitgooipercentage, hoogste finish, beste leg, 180's, en een overzicht per leg. Met Revanche start je dezelfde wedstrijd opnieuw, met een andere beginner.
- **Bewaren**: alles blijft op het toestel staan. Een lopende wedstrijd overleeft het sluiten van de app.
- **Tijdens het spelen**: het scherm blijft aan en je voelt een korte tik bij elke invoer.
- **Toetsenbord**: werkt ook. Cijfers, Enter, Backspace, en U om terug te draaien.

Binnenkort: rond de klok, Shanghai, Killer, Bob's 27, trainingen, statistiek over tijd en bots.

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
  - Een wedstrijd is een lijst beurten of pijlen. De stand wordt daar telkens opnieuw uit berekend, dus terugdraaien is gewoon het laatste item weghalen.
- `src/store/`: opslag in localStorage en hulpfuncties per wedstrijd.
- `src/ui/`: schermen (Home, Instellen, X01, Cricket, Uitslag) en onderdelen.
- `src/styles/app.css`: de huisstijl als CSS-variabelen.
