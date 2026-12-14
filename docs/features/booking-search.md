# «Prenota una guida» — il pannello della ricerca (allievo)

Piano: `plans/design-system/005-prenota-pannello-molle.md` (dopo il 004 fase 6). Contenuto e domande (Quando ·
Cosa · Con chi, orari nella stessa schermata) in [booking-flow.md](booking-flow.md) § «Ricerca a tutto schermo».

## Cosa fa
La capsula «Prenota una guida» della Home allievo DIVENTA la card «Quando?» (come Airbnb) e, chiudendo, la card
torna capsula. Non è una rotta: è un pannello montato sopra la tab bar.

## File
- `src/flow/bookingSearch.ts` — store `bookingSearch` (`open`, `closing`, `closed`, `dismiss`) e i valori condivisi
  `searchProgress` (la molla del pannello, 0 = capsula, 1 = aperto) e `capsuleHidden` (la capsula vera è nascosta).
- `src/flow/bookingOrigin.ts` — dove sta la capsula: misura al tocco (`setBookingOrigin`, vale 1,5 s) oppure la
  misura ferma della Home (`setCapsuleRect`, finché la Home è montata) per le riaperture senza tocco.
- `src/screens/booking/BookingSearchPanel.tsx` — `BookingSearchHost` (montato in `app/(tabs)/_layout.tsx` solo per
  l'allievo) e il pannello: pila di card, `Motion` (altezze ai cambi di domanda), `StepCard`, `OriginPill`, `Results`.
- `src/screens/allievoHome/PracticeHome.tsx` — la capsula: ombra e corpo separati; l'ombra segue `searchProgress`,
  il corpo `capsuleHidden`.
- `src/screens/AllievoHomeScreen.tsx` — `openBookingFlow` → `bookingSearch.open()`; prenotazione fatta, crediti
  finiti e settimana piena → `bookingSearch.dismiss()` (chiusura senza animazione: un foglio o la festa prendono il
  posto della ricerca).

## Movimento (regole)
- Solo transform e opacità nei fotogrammi; l'unica altra proprietà animata è il raggio della card 0 (senza ombra).
  La card 0 è l'incrocio di quattro ritagli fissi spostati: larghezza e altezza visibili cambiano senza `scaleX`.
- Molle a smorzamento critico (`withSpring`, `dampingRatio: 1`, `duration` percepita: apertura 500, chiusura 450,
  cambio di domanda 320). Reanimated le tara per spegnersi a 1,5 × `duration` con un residuo di ~1/10.000: niente
  scattino all'arrivo. **Mai `overshootClamping`**: con una chiusura partita a metà apertura chiuderebbe di colpo.
- Interrompibili: la X a metà apertura ripercorre all'indietro la strada dell'apertura (`shut = 0`) partendo dalla
  velocità attuale; solo da aperto del tutto (`> 0,999`) tutte le card rientrano nella capsula (`shut = 1`).
- Card dopo la prima sfalsate di 40 ms, ognuna con la sua molla (`p1`, `p2`).
- Scambio capsula ↔ card nello stesso fotogramma: `capsuleHidden = 1` dopo il primo fotogramma del pannello,
  `= 0` nel callback di fine molla di chiusura. La scritta della capsula (`OriginPill`) sta alla radice del pannello
  in coordinate di finestra: dentro la pila si arrotondava diversamente e allo scambio saltava di 1 px.
- Mentre la molla di chiusura si spegne (`bookingSearch.closing()`), il pannello non prende tocchi: la Home
  risponde subito. Il pannello è `memo` così il cambio di `pointerEvents` non lo ridisegna.
- `open()` con il pannello già aperto non fa nulla (doppio tocco: la misura della capsula è asincrona).
- Ricerca → orari (piano 006): la pila si richiude nella capsula (`MorphCapsule`, `CLOSE_SPRING`), sotto lo
  scheletro e poi gli orari a cascata. Ricerca e card della capsula si incrociano in dissolvenza (0 → 0,45 della
  corsa): tornando la card sfuma mentre cresce e il contenuto vero la sostituisce, mai una card vuota con il contenuto
  che arriva di colpo alla fine. La freccia riapre il passo da cui è partita la ricerca (`searchedFrom`); una ricerca
  fallita riapre «Quando».

## Verifica
- Video del simulatore (`xcrun simctl io booted recordVideo`), fotogrammi ffmpeg a 60 fps e differenze PIL sulla
  zona della capsula: a fine chiusura nessun salto, scritta identica a quella vera.
- In sviluppo il reload si fa via websocket di Metro (`{version:2, method:'reload'}` su `ws://localhost:8081/message`):
  `curl -X POST /reload` non ricarica e il Fast Refresh non sempre arriva: prima di provare una modifica, ricaricare
  e controllare che giri davvero.
- Maestro non vede gli elementi di `booking-review` mentre il pannello è aperto (i tocchi funzionano): usare i punti.
