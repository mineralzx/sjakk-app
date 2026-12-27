# Oppdrag: bygg en sjakk-app som lærer bort sjakk

Du skal bygge en web-app (PWA) som lærer bort sjakk og tilpasser alt til nivået til spilleren. All tekst i appen skal være på norsk bokmål. Kode, filnavn og commits skal være på engelsk.

**Start slik:**

1. Lagre hele denne teksten som `SPEC.md` i prosjektet.
2. Lag en kort `CLAUDE.md` med kommandoer, mappestruktur og reglene under «Arbeidsmåte».
3. Bygg **kun Fase 1**. Stopp, forklar kort hva som er laget og hvordan jeg tester det, og vent på at jeg skriver «neste fase».

## Målet

Spilleren tar en kort nivåtest. Appen anslår ELO, finner svakheter og velger deretter puzzles, leksjoner, åpninger og bot-styrke som passer. Tilpasningen er det viktigste i appen. Den skal fungere godt før det legges til mer innhold.

Appen skal fungere for alle fra helt nybegynner (kan ikke reglene) til rundt 2000 ELO.

## Teknologi

| Del | Valg |
|---|---|
| Grunnmur | React + TypeScript (strict) + Vite |
| Sjakkregler | `chess.js`. Skriv aldri egne regler for lovlige trekk, matt eller patt |
| Brett | `react-chessboard` (versjon 5, les dokumentasjonen, API-et er endret fra v4) |
| Bots og analyse | `stockfish` fra npm, varianten `lite-single` |
| Lagring | IndexedDB via `dexie` |
| Installering på mobil | `vite-plugin-pwa` |
| Tester | Vitest, og Playwright for de viktigste flytene |
| Hosting | GitHub Pages via GitHub Actions |

Ingen innlogging, backend eller database på server nå. Legg lagringen bak ett grensesnitt (`src/storage/`), slik at Supabase kan legges til senere uten å skrive om resten.

### Stockfish

- Kjør motoren i en Web Worker, slik at skjermen aldri fryser. Kommuniser med UCI-protokollen.
- Bruk `stockfish-*-lite-single.js` og tilhørende `.wasm`. Den er på under 2 MB og trenger ikke spesielle COOP/COEP-headere, som GitHub Pages ikke lar oss sette. Ikke bruk full-versjonen, som er på nesten 100 MB.
- Last motoren først når den trengs.
- Pakken har lisensen GPL-3.0. Legg ved lisensteksten, lenk til kildekoden i «Om appen», og gi prosjektet lisensen GPL-3.0. Si fra til meg hvis jeg ber om å lukke koden eller selge appen, for da må lisensen vurderes først.

### Puzzles fra Lichess

- Kilde: https://database.lichess.org/#puzzles (`lichess_db_puzzle.csv.zst`, flere millioner puzzles). Sjekk lisensen på siden og krediter Lichess i «Om appen».
- Felter: `PuzzleId,FEN,Moves,Rating,RatingDeviation,Popularity,NbPlays,Themes,GameUrl,OpeningTags,DailyDate`. Kontroller mot kolonnene i filen, siden formatet kan endres.
- **Viktig:** FEN viser stillingen *før* motstanderens trekk. Det første trekket i `Moves` spilles automatisk av motstanderen. Spilleren skal finne det andre trekket, og derfra veksler det.
- Trekkene er i UCI-format (`e2e4`, `e7e8q`).
- Er puzzlen en «matt i 1», skal alle trekk som gir matt godtas, ikke bare det i fasiten.
- Lag skriptet `scripts/build-puzzles` som leser filen som en strøm og velger ut omtrent 20 000 gode puzzles: høy `Popularity`, mange `NbPlays`, lav `RatingDeviation`, og jevn fordeling på rating (400–2400) og tema.
- Lagre utvalget som små JSON-filer delt på rating, og last bare dem som trengs. Den store råfilen skal ligge i `.gitignore`.

## Funksjoner

### 1. Nivåtest

- Spør først: «Kan ikke reglene», «Kan reglene», «Spiller av og til», «Spiller mye». Den som har rating fra Lichess eller Chess.com, kan skrive den inn som startpunkt.
- «Kan ikke reglene» hopper over testen og går rett til regelkurset.
- Ellers: omtrent 12 puzzles som blir vanskeligere ved riktig svar og lettere ved feil, med blandede temaer. Ha med knappen «Vet ikke».
- Resultatet vises som et anslag med usikkerhet, for eksempel «omtrent 1150 (±150)», sammen med to styrker og to ting å øve på.
- Skriv tydelig at tallet er appens eget anslag, og at det ikke er det samme som FIDE-, Lichess- eller Chess.com-rating.

### 2. Tilpasning

- Bruk Glicko-2 med egen rating for puzzles totalt, for hvert tema og for partier mot bots.
- Velg puzzles slik at spilleren løser omtrent 70–80 %.
- Fordeling i en vanlig økt: omtrent 50 % på nivå, 30 % svake temaer og 20 % repetisjon av tidligere feil.
- Gi feilede puzzles tilbake etter 1, 3, 7 og 21 dager.
- Samle logikken i `src/adaptive/` som rene funksjoner uten UI, med gode enhetstester.

### 3. Puzzles

- Moduser: «Anbefalt for deg», «Velg tema» og «Repeter feil».
- Temaer: gaffel, binding, spidd, avdekket angrep, dobbeltsjakk, fjerning av forsvarer, matt i 1, 2 og 3, matt på bakerste rad, stigematt og sluttspill.
- Hint i to steg: først hvilken brikke, så hvilket felt. Bruk av hint gir ingen ratingøkning.
- Etter en puzzle: vis løsningen trekk for trekk og hvilket tema den handlet om.

### 4. Kurs

Korte, interaktive leksjoner der spilleren gjør trekk på brettet. Hver leksjon har forklaring, et eksempel, 3–5 oppgaver og en kort oppsummering.

- **Regler:** brikkene, sjakk, matt, patt, rokade, en passant, bondeforvandling.
- **Tidligspill:** sentrum, utvikling, kongesikkerhet, vanlige feil.
- **Midtspill:** brikkeverdi og bytter, aktive brikker, bondestruktur, åpne linjer, hvordan lage en plan.
- **Taktikk:** én leksjon per hovedtema i puzzles.
- **Matt:** stigematt (to tårn), dronning og konge, tårn og konge, matt på bakerste rad.
- **Sluttspill:** kvadratregelen, opposisjon, konge og bonde mot konge, Lucena og Philidor.

Innholdet ligger som datafiler i `src/content/`, slik at jeg kan endre det uten å røre koden. Alle stillinger og trekk skal valideres automatisk med `chess.js` i en test. Sjekk også med Stockfish at trekk som kalles «best» faktisk er gode, og at mattoppgaver er matt.

### 5. Åpninger

- Start med italiensk, dronninggambit og London for hvit, og siciliansk, Caro-Kann, 1...e5 og kongeindisk for svart.
- For hver åpning: idé, hovedlinje, 2–4 varianter, typiske planer og vanlige feller.
- Treningsmodus: spilleren gjør trekkene, appen svarer og forklarer *hvorfor* trekket spilles. Linjer repeteres med samme system som puzzles.
- Anbefal færre og enklere åpninger til lave nivåer.

### 6. Bots

- 8 bots fra nybegynner til sterk, med norske fornavn og hver sin spillestil i beskrivelsen. Appen foreslår én som passer.
- Bruk `UCI_LimitStrength` og `UCI_Elo` for de sterke. Les det gyldige området fra svaret på kommandoen `uci`, ikke hardkod det.
- Stockfish går ikke lavt nok for nybegynnere. Under minimum: hent flere kandidattrekk med `MultiPV` og velg vektet tilfeldig, slik at boten gjør menneskelige feil, men ikke helt meningsløse trekk.
- Kall bot-ELO «omtrentlig» i appen.
- Spilleren kan velge farge, angre trekk, be om hint og gi opp.
- Etter partiet: vis de tre viktigste feilene, hva som var bedre, og en knapp til puzzles om samme tema.

### 7. Videoer (valgfritt for spilleren)

- Leksjoner og åpninger kan ha YouTube-lenker fra `src/content/videos.json`, som jeg fyller ut selv.
- **Ikke finn på videolenker.** Mangler det en lenke, vis en knapp som åpner et YouTube-søk på temaet.
- Åpne videoer i ny fane, uten innbygging.

### 8. Hjem og fremgang

- Hjem viser én tydelig hovedknapp: «Dagens økt» (omtrent 10 minutter: puzzles, repetisjon og én leksjon).
- Fremgang viser rating over tid, styrke per tema og fullførte leksjoner.
- Eksport og import av fremgang som JSON-fil, siden data i nettleseren kan bli slettet.

## Design

- Laget for mobil først, men skal også være bra på PC. Brettet skal være så stort som mulig, og knapper lette å nå med tommelen.
- Rolig og moderne uttrykk, med lys og mørk modus.
- Bunnmeny: Hjem, Puzzles, Lær, Spill, Fremgang.
- Støtt både dra-og-slipp og trykk-trykk for å flytte. Vis lovlige trekk, siste trekk og sjakk tydelig.
- Ikke bruk bare farge for å vise riktig og feil. Bruk også ikon og tekst.
- Lag egen design. Ikke kopier logo, brikker eller utseende fra Chess.com eller Lichess.

## Faser

| Fase | Innhold | Ferdig når |
|---|---|---|
| 1 | Oppsett, brett, puzzle-skript, puzzle-spiller, publisering på GitHub Pages | Jeg kan løse ekte Lichess-puzzles på mobilen |
| 2 | Nivåtest, tilpasning, repetisjon, lagring | To spillere på ulikt nivå får tydelig ulike puzzles |
| 3 | Bots og analyse etter partiet | Jeg kan spille et helt parti uten at appen henger |
| 4 | Regelkurs, strategi, taktikk, matt og sluttspill | Alle stillinger består den automatiske testen |
| 5 | Åpningstrener og videolenker | Jeg kan øve og repetere alle åpningene |
| 6 | Dagens økt, fremgang, eksport, offline og finpuss | Appen kan installeres og brukes uten nett |

## Arbeidsmåte

- Gjør én fase om gangen, og stopp etter hver.
- Før du sier at noe er ferdig: kjør typesjekk, tester og bygg, og se på appen i mobilbredde (390 px).
- Bruk Git med små, tydelige commits. Spør meg før du oppretter et GitHub-repo, og før første push. Si også fra om at gratis GitHub Pages normalt krever at repoet er offentlig.
- Husk `base` i Vite-konfigurasjonen, ellers virker ikke filstier på GitHub Pages. Det gjelder også Stockfish- og puzzle-filene.
- Velg enkle løsninger, og legg ikke til biblioteker uten god grunn.
- Er noe uklart, men lett å endre senere: velg selv og fortell meg hva du valgte. Spør bare når det er vanskelig å gjøre om.
- Er du usikker på et sjakkfaglig poeng, sjekk det med Stockfish i stedet for å gjette.

Begynn nå med Fase 1.
