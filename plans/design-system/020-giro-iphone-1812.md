# 020 — Giro correzioni dalla prova di Tiziano sull'iPhone 12 (18/12/2026)

Fonte: `/tmp/hiro-anteprime/giro-iphone-1812/brief.md`. Priorità: fluidità, esperienza, design Airbnb (design system
v2). Tutti i ruoli (allievo, istruttore, titolare, istruttore-titolare). Commit solo locali, mai push/OTA.

## Fasi
1. **Agenda «Tutti», riga degli avatar degli istruttori**: incollata allo scroll orizzontale delle colonne, tutta sul
   thread della UI (niente setState durante lo scroll, avatar memo). Misura a video.
2. **Guide di gruppo, foglio dei partecipanti**: ripensato «come Airbnb» (stato e azione di ogni ragazzo a colpo
   d'occhio: presenza, nota, pagellino; gerarchia a 3 livelli, niente muro di card), con tutto ciò che si apre da lì.
   Prima anteprime HIRO_SHOT e via di Tiziano, poi codice.
3. **Bug «Salva» → «uscire senza salvare?»**: il guard di uscita non scatta dopo un salvataggio riuscito; controllo su
   tutti i fogli con `dirty` (18 file) e su Road.
4. **Avatar senza foto**: 2-3 proposte in anteprima (HIRO_SHOT) da far approvare; poi UN componente in tutta l'app
   (foto con expo-image + dissolvenza, altrimenti avatar deterministico per persona).
5. **Road durante la guida**: guide di gruppo allineate a 2-3 e verificate; caccia ai bug dei salvataggi; schermate e
   fogli di Road in corso sul design system v2 (i tondi bianchi con ombra sulla mappa restano).
6. **Prova dei flag nativi di Reanimated** (scelta di Tiziano, 18/12): `IOS_SYNCHRONOUSLY_UPDATE_UI_PROPS` e
   `DISABLE_COMMIT_PAUSING_MECHANISM`. Misura a video prima e dopo (bundle di produzione) su Agenda «Tutti», menu fase
   di Allievi e pill di filtro; si tengono solo se migliorano senza rompere nulla, altrimenti si tolgono.
7. **Build Release finale** sull'iPhone 12 di Tiziano (una sola, con i flag se la fase 6 li tiene).

## Stato
- **Fatto**: piano 019 chiuso (`89d63a7`); invito Road di nuovo acceso (tolta la forzatura).
  - Fase 1 (`SchoolDayColumns.tsx`). Causa misurata a video: la fila dei volti (tradotta da `scrollX`) restava ferma
    2-4 fotogrammi e poi saltava di 20-44 px, perché durante lo scroll `setFirstCol` faceva ridisegnare tutto (colonne
    nuove + teste con un `menu` nuovo a ogni disegno) e Reanimated mette in pausa i suoi aggiornamenti mentre React
    committa. Ora: finestra di colonne aggiornata solo a scorrimento finito (`onMomentumEnd`/`onEndDrag`), larga una
    schermata in più per lato; con poche colonne tutte montate e nessun lavoro allo scroll; fila dei volti in memo con
    i menu calcolati una volta. Video (prod, simulatore): testa e colonne insieme in 47 fotogrammi su 49 (2 diversi di
    1 px), nessun fermo > 34 ms durante lo scorrimento (prima fino a 62 ms).
  - Fase 2 lato app (variante A scelta da Tiziano il 18/12): roster a righe con lo stato
    (`seatMetaParts`, `PickRow subParts/person`), foglio del ragazzo `home/group-seat` (`groupSeatStore`) con un solo
    «Salva», nota e pagellino in attesa, lettura anticipata dei pagellini dal roster. `edit-notes` chiude con
    `useCloseSheet` (era il bug della fase 3 su questo foglio: `router.back()` con `dirty` ancora vero). Verificato sul
    simulatore (bundle di produzione, staging, SENZA salvare): roster, foglio, «Assente», avviso d'uscita con modifiche,
    nota in attesa senza avviso, pagellino con «Fatto». Video: cambio presenza 54 fotogrammi, max 35 ms (prima della
    correzione la riga Pagellino spariva e il foglio saltava con un fermo di 270 ms: ora resta montata); chiusura max
    42 ms; apertura con un fermo iniziale di 110 ms del form sheet nativo (il roster di oggi ne ha 210: è del
    meccanismo comune, non del foglio nuovo). Confronto con l'anteprima: `fase2/confronto.png`.
- **Contratto backend chiesto all'altra chat (18/12)**: `GET /api/autoscuole/group-lessons/[id]`, su ogni
  `participants[]` `evaluation: { ratedCount, average, scaleMax } | null` (da `AutoscuolaAppointmentEvaluation` del
  posto) e `outcomeBy: { name } | null` + `outcomeAt` (come la guida singola). L'app li legge in modo tollerante.
- **In corso**: niente (fase 2 chiusa lato app; il pagellino nel roster comparirà col campo del server).
  Ricognizione: oggi la riga dice solo la presenza (grigia) e mette la nota nella riga della patente; il tocco apre
  `lesson-actions` (bottoni outline senza stato); il pagellino del posto è `LessonDetailsSheet` (`lesson-pagellino`,
  legge da sé il voto con `getAppointmentEvaluation`); presenza scritta subito (`setGroupLessonSeatOutcome`), nota e
  pagellino salvati dai loro fogli. **Serve un campo dal server** (`reglo`, `getGroupLesson` in
  `lib/actions/autoscuole.actions.ts` ~r. 12500): per ogni partecipante pagellino compilato sì/no (e media), oggi
  assente → la fase 2 diventa full-stack (piccola, additiva, ramo web dedicato).
- **Prossimo passo**: fase 3 = controllare il guard `dirty` negli altri fogli con `dirty=` (cercare `router.back()`
  dopo un salvataggio senza `useCloseSheet`/`closing`) e in Road; `edit-notes` è già sistemato. Quando il backend ha il
  campo: riprova del roster con il pagellino («Pagellino da compilare» / «Pagellino 4,2»).
- **Ambiente a fine sessione (18/12 ~18:25)**: simulatore acceso sul foglio «Allievi» della guida di gruppo delle
  15:00 (andrea.romano, staging); Metro prod acceso (`--no-dev --minify`, API staging, lanciato da una sessione
  precedente). Fase 2 in commit `3f3cf33`. Il campo `evaluation`/`outcomeBy` lo fa l'altra chat in `reglo`: qui non
  si tocca il repo web.
- **Disco**: 4,7 GB liberi il 18/12 sera (prima 8,5): per la build della fase 6/7 ne servono 10-15, liberare prima.
- **Da sapere**: Reanimated 4.2.1 ha i flag statici `IOS_SYNCHRONOUSLY_UPDATE_UI_PROPS` e
  `DISABLE_COMMIT_PAUSING_MECHANISM` (nativi, tutta l'app): toglierebbero alla radice la pausa durante i commit React.
  Non toccati: serve una scelta e una build nativa (domanda aperta a Tiziano).
- **Ambiente a fine sessione (18/12 ~17:05)**: simulatore iPhone 17 Pro acceso, Metro col bundle di produzione
  acceso (`--no-dev --minify`, API staging), app su Agenda «La mia» come andrea.romano. Lavoro della fase 1 in commit
  `6c7db05`; niente modifiche non committate mie. iPhone 12 di Tiziano: build Release installata da `89d63a7` (prima
  della fase 1); per la prossima build `npx expo run:ios --device 00008101-00091C842E0B001E --configuration Release
  --no-bundler` dopo `set -a && . ./.env.development.local && set +a` (l'id devicectl 5937A09E… non va bene a expo).
- **Decisioni**: lo schermo dell'iPhone in wifi non si può registrare da qui → misure a fotogramma sul simulatore
  (bundle di produzione), poi build Release sull'iPhone 12 per la prova di Tiziano (una build sola a fine fasi di
  codice, con disco > 8 GB). Fasi 2 e 4: niente codice prima del via sulle anteprime.
- **File toccati**: `src/components/schoolDay/SchoolDayColumns.tsx`, `src/road/RoadController.tsx` (solo tolta la forzatura).
  Fase 2: `app/(tabs)/home/group-seat.tsx` (nuovo), `manage-group-lesson-participants.tsx`, `edit-notes.tsx`,
  `home/_layout.tsx`, `src/stores/groupSeatStore.ts` (nuovo), `src/utils/groupSeat.ts` (nuovo),
  `src/components/v2/PickRow.tsx`, `src/types/regloApi.ts`, `docs/features/group-lessons.md`, `docs/impact-map.md`.
