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

- **Fatto**: ricognizione pacchetti; piano; **fase 1** (pannello sopra le tab, niente rotta; capsula e card una cosa
  sola; card 0 a quattro ritagli senza `scaleX`, raggio dalla capsula a 24). Verificata sul simulatore: apertura e
  chiusura fluide, a fine chiusura la zona capsula si ferma senza salto (diff fotogramma 0,48 → 0,01).
- **In corso**: —
- **Da verificare (fase 1)**: provato solo apri/chiudi. Mancano: risultati/orari, riepilogo, prenotazione fatta
  (`bookingSearch.dismiss()` + festa), crediti finiti, settimana piena (riapre il calendario), indietro di Android,
  doppio tocco veloce sulla capsula, ruoli non allievo (il Host si monta solo se `isStudent`).
- **Prossimo passo**: fase 2 — sostituire `withTiming(EASE)` di `open` e `MOVE` in
  `src/screens/booking/BookingSearchPanel.tsx` con `withSpring` a smorzamento critico (dampingRatio 1, niente
  overshoot), X a metà apertura che riparte dalla velocità attuale, card sfalsate.
- **Decisioni**:
  - niente pacchetti (vedi ricognizione);
  - pannello nel livello sopra le tab (`BookingSearchHost` in `app/(tabs)/_layout.tsx`), non rotta;
  - capsula: ombra e corpo separati; l'ombra segue `searchProgress`, il corpo `capsuleHidden` (scambio nello stesso
    fotogramma, mai due capsule né nessuna);
  - raggio della card 0 animato (unica proprietà non transform, su viste senza ombra);
  - la build Release richiede ~10–15 GB liberi: il 14/12 ce n'erano 3,9 (da liberare prima della fase 3).
- **File toccati**: `src/flow/bookingSearch.ts` (nuovo), `src/screens/booking/BookingSearchPanel.tsx` (era
  `app/(tabs)/home/booking-search.tsx`), `app/(tabs)/_layout.tsx`, `app/(tabs)/home/_layout.tsx`,
  `src/screens/AllievoHomeScreen.tsx`, `src/screens/allievoHome/PracticeHome.tsx`.
