# 022 — Sposta guida di gruppo, standard di caricamento dei fogli, «Guide fuori disponibilità»

Segnalazioni di Tiziano del 19/12/2026 (via Hiro), dopo la build Release del piano 021.

## Obiettivo
- (A) Spostare una guida di gruppo funziona, con lo stesso foglio «Sposta guida» delle guide normali.
- (C) Il caricamento del foglio della guida di gruppo (skeleton subito, dati in dissolvenza) diventa lo standard di
  tutti i fogli di dettaglio.
- (D) Il foglio «Guide fuori disponibilità» va in stile Airbnb v2: righe che escono morbide e stato vuoto in
  dissolvenza.

## Fasi
1. (A) Sposta guida di gruppo con `RescheduleLessonSheet`. Regole del gruppo: tutti gli iscritti spostati insieme,
   avviso a loro (lo manda il server), durata modificabile. Prima e dopo con HIRO_SHOT e video a fotogrammi.
1b. (E) Fogli di selezione multipla degli allievi (esame, guida di gruppo e gli altri): la riga scelta resta al suo
   posto e cambia solo la spunta (transizione veloce, haptic leggero). Niente riordino né liste rimontate; elenco
   degli altri fogli dov'era lo stesso riordino.
2. (C) Pattern unico di caricamento dei fogli di dettaglio, applicato a tutti i fogli che non lo usano, con l'elenco
   dei fogli toccati e i video.
3. (D) «Guide fuori disponibilità»: analisi, rifacimento, video, HIRO_SHOT.

## Stato
- **Fatto**:
  - (B) via la nota sulle icone Road vecchie del web (`e4d05fd`).
  - Fase 1 (A) `b22008f`. Prima/dopo: `/tmp/hiro-anteprime/prova-iphone-1812/022-A-sposta-gruppo-prima-dopo.png`,
    copia in `.hiro-backup/022/`.
  - Video col bundle di produzione nel simulatore, rotta di prova FORZATURA tolta: due soli buchi, a movimento
    finito, fotogrammi uguali.
- **In corso**: fase 1b (E), poi le fasi 2 e 3.
- **Causa del calendario rotto (A)**: in `manage-group-lesson.tsx` `openSposta` incatena tre fogli (giorno → ora →
  durata), aprendo il successivo dentro la callback del precedente. `select-date` chiama `onSelect` e SUBITO dopo
  `router.back()`: il `back` chiude il foglio dell'ora appena aperto, e la catena si spezza al primo tocco.
- **Prossimo passo**: `RescheduleLessonSheet` generico, cioè `rescheduleStore` con `submit` e `durations`
  opzionali; `openSposta` passa da lì.
- **Decisioni**: si riusa lo stesso foglio, che riceve un `submit` per il gruppo (`updateGroupLesson`). La durata
  resta una riga del foglio solo per il gruppo, perché il vecchio flusso la permetteva e nessuna funzione deve
  sparire.
- **File toccati**: `src/stores/rescheduleStore.ts`, `src/screens/RescheduleLessonSheet.tsx`,
  `app/(tabs)/home/manage-group-lesson.tsx`.
