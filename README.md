# OCHE

Darts scorebord voor je telefoon.

Een installeerbare web-app (PWA) in de Arena-huisstijl: zwart, één felle kleur (volt) voor wie er aan de beurt is, grote cijfers die je vanaf de oche kunt lezen.

## Wat er nu in zit

- **X01**: 301, 501, 701 en 1001. Dubbel, master of enkel uit, direct of dubbel in. Legs of sets; bij sets wisselen de spelers om wie de set begint.
  - Uitgooiroute onder de stand, met de finishdubbel in volt.
  - Tik op de eerste pijl van de route om die aan te passen (enkel, dubbel, triple, 25, bull of mis), bijvoorbeeld als je eerste pijl net naast ging of als je liever via een ander nummer gaat. De rest van de route rekent zich opnieuw uit, of de app zegt dat het dan bust is of niet meer uit gaat. Bij de volgende beurt staat weer het advies.
  - Vier snelknoppen voor scores, zelf te kiezen in Profiel (standaard 100, 60, 45 en 26). "0, OK" voert een mis in.
  - Bust en onmogelijke scores (zoals 179) worden herkend. Een Bust-knop naast de invoer zet een mislukte uitgooipoging in één tik (of met de toets B).
  - Na elke invoer staat even "Naam: score" in beeld met een knop Herstel, zodat een tikfout meteen terug kan. Een score boven 180 krijgt een melding in plaats van stil te worden genegeerd.
  - Bij een finish komt één blad: met hoeveel pijlen en hoeveel daarvan op de dubbel, en dan Opslaan. Is er niets te kiezen, dan gaat het vanzelf. Een getypte bust vraagt net als de Bust-knop naar pijlen op de dubbel.
  - Kan er met jouw score een pijl op een dubbel zijn gegaan, dan vraagt de app hoeveel. Dat kijkt naar wat je gooide, niet alleen waar je stond: van 120 naar 80 kan nooit (je kwam niet onder de 41), van 100 naar 40 kan twee keer (T20, dan twee keer mis op D20). Zo is het uitgooipercentage per pijl.
  - Beurtenlijst per leg: tik op een eigen beurt om een typfout te herstellen. Een wijziging die verandert wie de leg uitgooit wordt geweigerd.
  - Met drie tot zes spelers staat de stand in een raster van twee kolommen, zodat het toetsenbord altijd past; naast elke naam staat de laatste beurt.
- **Cricket**: standaard en cut-throat, per pijl in te voeren, met enkel, dubbel en triple.
- **Tegen de computer**: tien niveaus als een ladder, van gemiddelde 20 tot 110. Bij het instellen kies je alleen een gemiddelde. Daarna zie je wie de app voor je loot; met één tik krijg je een ander. In totaal 42:
  - **Clubspelers** (20 tot en met 70), vijf per niveau. Hun naam zegt hoe ze gooien, en dat merk je: Jojo gooit de ene beurt honderd en de volgende elf, Bibber Bert gaat trillen zodra jij op een finish staat, Diesel Dennis wordt elke leg beter. Hun karakters staan in `src/game/roster.ts`.
  - **Topspelers** (80 tot en met 110): echte spelers, met Phil Taylor alleen op het hoogste niveau. Zij krijgen geen verzonnen uitspraken of zwakke plekken.
  - **Vorm van de dag**: elke bot is per wedstrijd iets beter of slechter dan normaal. Welke dag hij had, staat pas in de uitslag. Alleen Carla is altijd even goed.
  - De bot gooit echt: elke pijl wordt op een dartbord met de echte maten gesimuleerd, met een afwijking die bij de speler hoort. Alle afwijkingen zijn met simulaties zo afgesteld dat het gemiddelde in de uitslag klopt met het niveau; de tests bewaken dat.
  - Je haalt een niveau door iemand met dat gemiddelde te verslaan. Na een overwinning loot één knop een tegenstander op het volgende niveau. Je stand per tegenstander staat in Statistieken, en in Profiel geef je ze een eigen naam.
  - Terugdraaien gaat terug naar je eigen laatste beurt. De pijlen van de bot hangen af van de wedstrijd en de beurt, niet van het toeval van dat moment.
  - Bij Cricket staat per niveau de marks per ronde, en na de beurt van de bot staat even wat hij gooide (T20 · 19 · mis). Nummers die iedereen gesloten heeft, zijn niet meer aan te tikken.
- **Samen spelen of tegen de bot**: Samen spelen opent altijd met alleen mensen, ook als je vorige wedstrijd tegen een bot was (een bot toevoegen kan daar nog wel). Tegen de bot opent met één bot op het niveau dat je het laatst speelde. Bovenaan wissel je tussen X01 en Cricket; je spelers blijven staan en de app onthoudt welk spel je het laatst koos en met wie je het laatst samen speelde.
- **Snel starten**: één tik op Start en je gooit X01 in je eentje, met de X01-instellingen van de vorige keer. Alleen spelen telt mee voor je gemiddelde, finishes en beste leg, niet voor gewonnen en verloren.
- **Spelers instellen**: tot zes, mensen en bots door elkaar. Sleep een speler aan de puntjes naar een andere plek om de volgorde te wijzigen.
- **Bullen**: bij X01 en Cricket met twee of meer spelers gooit eerst iedereen één pijl op de bull. Je tikt op een dartbord in de echte kleuren aan waar je pijl zit; standaard zie je het hele bord, en met Ingezoomd een close-up rond de bull en terwijl je vinger erop ligt, laat een loep de plek drie keer zo groot zien. Wie het dichtst bij het midden zit, begint de eerste leg, de rest volgt op afstand. Zitten de beste pijlen allebei in de bull of allebei in de 25, of raakt niemand het bord, dan wordt er overgegooid in omgekeerde volgorde. Een bot gooit zijn eigen pijl, op zijn niveau. Bij het instellen kies je Bullen of Op volgorde; de keuze blijft bewaard. Revanche slaat het bullen over en wisselt gewoon van beginner. In de uitslag van het bullen staan alle pijlen per speler, ook die van het overgooien (bijvoorbeeld Bull · 25).
- **Training**, alleen of met twee tot zes spelers (zonder bot):
  - **Rond de klok**: 1 tot 20 op volgorde, op alles, alleen dubbels of alleen triples. Met sprongen (dubbel twee verder, triple drie) en afsluiten op de bull als je wilt. Is iemand rond, dan maakt de rest de ronde af, zodat iedereen even vaak gooide; de minste pijlen wint (bij gelijk de eerste in de volgorde).
  - **Bob's 27**: begin met 27, drie pijlen per dubbel van D1 tot D20 (en de bull). Raak telt erbij, niets raak gaat eraf, onder nul ligt eruit.
  - **121**: negen pijlen (drie beurten) om een finish uit te gooien, beginnend op 61, 81 of 121. Gelukt, dan één hoger; niet gelukt, dan één lager, nooit onder je begin. 10 of 20 pogingen. Je tikt Mis of uit in 3, 6 of 9 pijlen; de app toont de route. Meeste keer uit wint, dan de hoogste finish.
  - **Scoren**: 10 of 20 beurten op de T20, per beurt de score ingetikt (met je snelknoppen). Je ziet je gemiddelde, je hoogste beurt en je 60+, 100+, 140+ en 180's. Hoogste totaal wint.
  - Een balk met je nummers, pogingen of beurten laat zien waar je bent.
- **Party**, met de groep (Shanghai kan ook alleen):
  - **Shanghai**: 7, 10 of 20 rondes. Enkel, dubbel en triple in één beurt wint direct; bij gelijke stand beslist de bull.
  - **Killer**: iedereen krijgt een nummer. Eerst je eigen dubbel voor killer, daarna kost elke dubbel van een ander die een leven (je eigen dubbel kost jezelf er een). 3 of 5 levens. Elke tegel toont het nummer als dubbel (D14) en de levens; ligt iemand eruit, dan komt dat groot in beeld.
- **Terugdraaien**: elke beurt of pijl, ook na de winnende.
- **Uitslag**: vanuit jouw kant (Gewonnen of Verloren, jouw kolom gemarkeerd). Gemiddelde, eerste 9, uitgooipercentage, hoogste finish, beste leg, 180's, en een overzicht per leg. Met Revanche start je dezelfde wedstrijd opnieuw, met een andere beginner.
- **Stoppen en bewaren**: een wedstrijd die je halverwege stopt, kun je bewaren. De beurten tellen mee voor je cijfers, niet als winst of verlies. In Statistieken staat hij als gestopt, en met Verder spelen maak je hem alsnog af.
- **Persoonlijke records** (X01): gooi je je hoogste finish of beste leg, dan komt dat groot in beeld; in de uitslag staat ook je hoogste gemiddelde, met wat het was. Het vergelijkt met eerdere wedstrijden met dezelfde startscore en regels, vanaf drie wedstrijden.
- **Toernooi**: een knock-out. Alleen speel je om een van de acht bekers, van de Kroegbeker tot de Wereldbeker: kwartfinale, halve finale en finale tegen steeds sterkere bots (501, dubbel uit, tot 2, 3 en 4 legs). De app zet de beker klaar die bij je gemiddelde past. Met vrienden speel je met twee tot acht spelers om de Vriendenbeker; er wordt geloot en bots vullen de lege plekken. Wedstrijden tussen bots worden echt gegooid. Een lopend toernooi blijft bewaard.
- **Start, Statistieken en Profiel**: een tabbalk onderin. Op Start zie je je eigen gemiddelde en kies je samen spelen of tegen de bot. Statistieken toont je cijfers per spel (X01, Cricket, Training of Party) en periode (alles, 30 of 7 dagen): gemiddelde, eerste 9, uitgooi, scoreverdeling per leg, je finishes per bereik en welke je het vaakst uitgooit, marks per ronde, je hoogste score, pijlen per gewonnen leg, een grafiek per wedstrijd, je stand tegen vrienden (uit wedstrijden met z'n tweeën, met jullie gemiddeldes) en tegen de bots per gemiddelde (open een regel voor de namen) en je wedstrijden met winst of verlies. Bij 30 en 7 dagen zie je ook het verschil met de periode ervoor. Bij Training en Party per spel je beste en gemiddelde resultaat en je raakpercentage. Bij Training staat ook **Je dubbels**: een dartbord waarop elke dubbel helderder is naarmate je hem vaker raakt, met je drie beste en drie zwakste (vanaf negen pijlen per dubbel). Tik op een dubbel voor de aantallen. Het telt Bob's 27 en Rond de klok op dubbels; bij X01 weet de app niet op welke dubbel je mikte. In Profiel zet je je naam, zodat de app weet welke speler jij bent. Met **Deel de app** stuur je daar de link naar iemand anders; die krijgt een lege app met eigen gegevens.
- **Bewaren**: alles blijft op het toestel staan, er is geen account en geen server. Wedstrijden staan in IndexedDB, de database van de browser, zonder maximum: 20.000 wedstrijden nemen zo'n 7 MB in. De app vraagt de browser de gegevens blijvend te bewaren. Een lopende wedstrijd overleeft het sluiten van de app. Wedstrijden uit een oudere versie (in localStorage) verhuizen vanzelf mee.
  - Op een iPhone in Safari wijst Start erop de app op het beginscherm te zetten: Safari wist de gegevens van een website die je zeven dagen niet opent, een app op het beginscherm niet.
  - Vanaf tien wedstrijden herinnert Start je aan een back-up als je er nog geen hebt of de laatste ouder is dan dertig dagen.
- **Je gegevens** (in Profiel): maak een back-up als JSON-bestand (via het deelmenu naar Bestanden, mail of een cloudmap) en zet die op een ander toestel terug; wedstrijden die er al staan worden niet dubbel toegevoegd. Of exporteer alles als CSV voor Excel of Numbers, één regel per speler per wedstrijd.
- **Tijdens het spelen**: met de telefoon op zijn kant staat de stand links en het toetsenbord rechts; het scherm blijft aan en je voelt een korte tik bij elke invoer.
- **Toetsenbord**: werkt ook. Cijfers, Enter, Backspace, B voor bust en U om terug te draaien.

Nog niet: een eigen naam (OCHE is een werktitel), een caller met stem en een groot scherm voor de tv.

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
  - `party.ts`: Rond de klok, Bob's 27, Shanghai en Killer.
  - `training.ts`: 121 en Scoren.
  - `stats.ts`: cijfers.
  - `board.ts` en `bot.ts`: het dartbord, het werpmodel en hoe de bot mikt. `roster.ts` heeft de 42 tegenstanders. De niveaus zijn geijkt met simulaties van hele 501-wedstrijden.
  - Een wedstrijd is een lijst beurten of pijlen. De stand wordt daar telkens opnieuw uit berekend, dus terugdraaien is gewoon het laatste item weghalen.
- `src/store/`: opslag (`db.ts` voor de wedstrijden in IndexedDB, localStorage voor instellingen en de lopende wedstrijd), hulpfuncties per wedstrijd, en `backup.ts` voor back-up, terugzetten en CSV. Uitkomsten per wedstrijd worden onthouden, zodat statistiek over duizenden wedstrijden snel blijft.
- `src/ui/`: schermen (Home, Instellen, X01, Cricket, de vier spellen in `Games.tsx`, Uitslag, Statistieken, Profiel) en onderdelen.
- `src/styles/app.css`: de huisstijl als CSS-variabelen.
