# 005 — «Prenota una guida»: la capsula diventa il pannello, con molle

Obiettivo (Tiziano 14/12/2026): l'apertura e la chiusura della ricerca come Airbnb. La capsula della Home
DIVENTA davvero il pannello (card per card) e il pannello torna capsula, senza scambi né scatti; movimento
con molle a smorzamento critico, interrompibili, senza overshoot visibile; prova su iPhone vero in Release.

Ricognizione (14/12/2026):
- Nessun pacchetto pronto. Le shared element transitions di Reanimated sono attive di default solo dalla 4.8
  (servono React Native ≥ 0.87; noi 0.83 + Reanimated 4.2.1, dove sono sperimentali e spente) e sono fra
  schermate, non «componente → pannello». `react-native-screen-transitions` e i fork di
  `react-native-shared-element` idem (transizioni di stack). Si fa in casa.
- Oggi: rotta `booking-search` (transparentModal) sopra la Home, card finte, dissolvenza finale sulla
  capsula vera. Costi: montaggio della rotta al tocco, smontaggio alla chiusura, due capsule.
- Il livello sopra la tab bar nativa esiste già: `overlay` in `app/(tabs)/_layout.tsx` (NotificationOverlay).

## Fasi

1. **Pannello unico sopra le tab** — la ricerca non è più una rotta: un pannello montato nel livello sopra la
   tab bar, aperto/chiuso da uno store. Al tocco la capsula vera si nasconde nello stesso fotogramma in cui
   la card prende il suo posto; alla chiusura torna nello stesso fotogramma in cui la card sparisce (niente
   dissolvenza di scambio). Card 0 con quattro angoli indipendenti (niente `scaleX`: larghezza vera via
   ritagli), raggio e ombra della capsula a e = 0. Tutti i flussi di oggi restano: risultati, riepilogo
   (foglio), prenotazione fatta, crediti, settimana piena, indietro di Android.
2. **Molle** — apertura, chiusura e cambi di passo con molle a smorzamento critico (`withSpring`,
   `dampingRatio: 1`), interrompibili (X durante l'apertura riparte dalla velocità attuale), card per card
   leggermente sfalsate come Airbnb; velo e contenuto agganciati alla stessa molla.
3. **Prova sul telefono** — build Release locale sul device (`expo run:ios --configuration Release
   --device`), niente EAS cloud né submit; verifica 60/120 Hz e scatti con Instruments.

## Stato

- **Fatto**:
  - ricognizione pacchetti; piano;
  - **fase 1** (pannello sopra le tab, niente rotta; capsula e card una cosa sola; card 0 a quattro ritagli senza
    `scaleX`). Provata il 14/12 sul simulatore (staging, allievo6): apertura, Avanti, orari, riepilogo (si chiude
    con la X e torna agli orari), indietro alla ricerca, X. Il doppio tocco apriva due volte → `open()` ignorato
    se già aperto (071b7f0). «Settimana al completo» → «Scegli un altro giorno» riapriva senza origine (capsula
    finta, scatto alla chiusura) → la Home ricorda la misura della capsula (`setCapsuleRect`). Crediti finiti e
    settimana piena verificati SOLO leggendo il codice (`bookingSearch.dismiss()` + foglio/notizia).
  - **fase 2** (molle): `withSpring` a smorzamento critico per apertura (500), chiusura (450) e cambi di domanda
    (320); X a metà apertura = strada dell'apertura all'indietro con la velocità ereditata; card 1 e 2 sfalsate
    di 40 ms con molle proprie; ombre che rientrano a fine molla; tocchi alla Home durante la coda della chiusura.
    Corretto anche 1 px di salto della scritta allo scambio (`OriginPill` in coordinate di finestra).
    Verificata con video a 60 fps: nessun salto a fine chiusura né all'inversione. Doc in
    `docs/features/booking-search.md`, INDEX, impact-map, booking-flow, design-system.
- **Incidente 14/12**: una prova «crediti finiti» con forzatura locale non attiva (Fast Refresh non arrivato) ha
  prenotato davvero su staging (allievo6, lun 14/12 9:30). Annullata dall'app come allievo6; nessun credito
  toccato (`creditApplied` false, saldo 5, nessun movimento). Da allora: reload via websocket di Metro e niente
  conferme vere nelle prove.
- **In corso**: —
- **Da verificare**: indietro di Android; ruoli non allievo (il Host si monta solo se `isStudent`); resa vera sul
  telefono (fase 3).
- **Prossimo passo**: fase 3 — liberare spazio (serve il via di Tiziano sulle voci), poi
  `npx expo run:ios --device --configuration Release` sull'iPhone di Tiziano (id 00008101-00091C842E0B001E).
- **Decisioni**:
  - niente pacchetti (vedi ricognizione);
  - pannello nel livello sopra le tab (`BookingSearchHost` in `app/(tabs)/_layout.tsx`), non rotta;
  - capsula: ombra e corpo separati; l'ombra segue `searchProgress`, il corpo `capsuleHidden` (scambio nello stesso
    fotogramma, mai due capsule né nessuna);
  - raggio della card 0 animato (unica proprietà non transform, su viste senza ombra);
  - molle con `duration` + `dampingRatio: 1`, mai `overshootClamping` (chiude di colpo un'inversione);
  - la build Release richiede ~10–15 GB liberi: il 14/12 ce n'erano 3,9.
- **File toccati**: `src/flow/bookingSearch.ts` (nuovo), `src/flow/bookingOrigin.ts`,
  `src/screens/booking/BookingSearchPanel.tsx` (era `app/(tabs)/home/booking-search.tsx`), `app/(tabs)/_layout.tsx`,
  `app/(tabs)/home/_layout.tsx`, `src/screens/AllievoHomeScreen.tsx`, `src/screens/allievoHome/PracticeHome.tsx`,
  `docs/features/booking-search.md` (nuovo), `docs/INDEX.md`, `docs/impact-map.md`, `docs/features/booking-flow.md`,
  `docs/design-system.md`.
