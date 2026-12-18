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

## Stato
- **Fatto**: piano 019 chiuso (`89d63a7`); invito Road di nuovo acceso (tolta la forzatura).
  - Fase 1 (`SchoolDayColumns.tsx`). Causa misurata a video: la fila dei volti (tradotta da `scrollX`) restava ferma
    2-4 fotogrammi e poi saltava di 20-44 px, perché durante lo scroll `setFirstCol` faceva ridisegnare tutto (colonne
    nuove + teste con un `menu` nuovo a ogni disegno) e Reanimated mette in pausa i suoi aggiornamenti mentre React
    committa. Ora: finestra di colonne aggiornata solo a scorrimento finito (`onMomentumEnd`/`onEndDrag`), larga una
    schermata in più per lato; con poche colonne tutte montate e nessun lavoro allo scroll; fila dei volti in memo con
    i menu calcolati una volta. Video (prod, simulatore): testa e colonne insieme in 47 fotogrammi su 49 (2 diversi di
    1 px), nessun fermo > 34 ms durante lo scorrimento (prima fino a 62 ms).
- **In corso**: fase 2 (non iniziata).
- **Prossimo passo**: fase 2 = ricognizione di `app/(tabs)/home/manage-group-lesson-participants.tsx` e di ciò che apre
  (edit-notes, lesson-pagellino, lesson-actions, picker), poi 2-3 anteprime HIRO_SHOT del foglio partecipanti «come
  Airbnb» in `/tmp/hiro-anteprime/giro-iphone-1812/`, con la tavola «oggi con la X». Niente codice prima del via.
- **Da sapere**: Reanimated 4.2.1 ha i flag statici `IOS_SYNCHRONOUSLY_UPDATE_UI_PROPS` e
  `DISABLE_COMMIT_PAUSING_MECHANISM` (nativi, tutta l'app): toglierebbero alla radice la pausa durante i commit React.
  Non toccati: serve una scelta e una build nativa.
- **Decisioni**: lo schermo dell'iPhone in wifi non si può registrare da qui → misure a fotogramma sul simulatore
  (bundle di produzione), poi build Release sull'iPhone 12 per la prova di Tiziano (una build sola a fine fasi di
  codice, con disco > 8 GB). Fasi 2 e 4: niente codice prima del via sulle anteprime.
- **File toccati**: `src/components/schoolDay/SchoolDayColumns.tsx`, `src/road/RoadController.tsx` (solo tolta la forzatura).
