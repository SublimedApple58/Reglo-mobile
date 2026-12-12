# Agenda istruttore / titolare (clay v2, REG-639; «La mia · Tutti» REG-794)

La prima tab dell'app istruttore e titolare: guide, esami, guide di gruppo,
blocchi e disponibilità in **una sola vista, la Settimana** (la griglia oraria
lun–sab), come dopo REG-638. REG-639 ne ha rifatto lo stile (clay v2:
`docs/design-system.md` §0, riassunto in §6.20), non la struttura.

> Storia: la notte del 28/10 era stata aggiunta una vista Giorno a lista
> (`AgendaDayView` + `AgendaDayStrip`, commit `de4124a`) con la barretta di
> colore sui blocchi. Tiziano l'ha bocciata il 29/10: **solo Settimana**, blocchi
> a **riempimento pastello pieno** (commit `7361d96`). I componenti della vista
> Giorno sono stati eliminati; dove altri doc li citano, sono storici. Prima
> ancora (fino a REG-638) c'erano `itinCard`, `BookableBand`, `WeeklyOverview`,
> `WeeklyLiveCard`, `DayItinerary`, `home/day-detail`: tutti eliminati.

## File

| File | Ruolo |
|------|-------|
| `src/screens/IstruttoreHomeScreen.tsx` | La schermata: dati (bootstrap agenda, disponibilità, festivi, fuori disponibilità), testata clay, FAB «+», tutti i gestori di tocco (apri guida/esame/gruppo/blocco, creazione dal fantasma `handleCreateAt`). `ownerMode` = titolare puro: niente «+», ma dal 30/10 (REG-671) **crea dal fantasma** scegliendo l'istruttore nei fogli. |
| `src/screens/TitolareHomeScreen.tsx` | Wrapper: `<IstruttoreHomeScreen ownerMode />`. |
| `src/components/WeeklyAgendaView.tsx` | La griglia settimanale: settimane affiancate a scorrimento, colonne bianche col filetto, giorni in minuscolo, disponibilità come tinta appena accennata, blocchi istruttore neutri, linea dell'ora nera, link «Oggi» testuale, blocco fantasma per prenotare. L'intestazione dei giorni NON è tappabile (come prima). |
| `src/utils/agendaLook.ts` | Aspetto di un evento (un solo punto): `guideLook`, `EXAM_LOOK`, `GROUP_LOOK`, `GROUP_MOTO_LOOK`, `blockLabel`. Vedi [agenda-block-colors.md](agenda-block-colors.md). |
| `src/utils/agendaColors.ts` | Criterio colore (da «Aspetto agenda») + interruttore `AGENDA_BLOCK_BAR` (oggi `false`), `mixWithWhite`. |
| `app/(tabs)/home/add-action.tsx` | Foglio «Nuovo» del «+» (`FORM_SHEET` + `<FormSheet>`): `ClayList` di solo testo — Guida, Guida di gruppo (se `groupLessonsEnabled`), Esame, Lezione teorica, Blocca un orario, Malattia. Al tocco chiude e lancia l'azione a foglio chiuso (iOS +380 ms). Dati da `homeAddSheetStore`. |
| `app/(tabs)/home/quick-student.tsx` · `quick-guide.tsx` · `quick-block.tsx` | Creazione dal blocco fantasma della griglia (REG-671): [quick-book.md](quick-book.md). Il vecchio `quick-book` (segmentato) è stato tolto. |
| `src/components/InboxBellButton.tsx` (+ `AvailabilityButton`) | Campanella e orologio in testata (solo app istruttore, non `ownerMode`), cerchi bianchi clay `raiseSm`. Aprono `home/notifications` e `home/availability` come push (swipe indietro). Al tocco di un blocco l'Agenda chiede già il percorso Road della guida (`prefetchRoadForAppointment`). |

## La vista

**Testata** (stili `hd` in `IstruttoreHomeScreen`; design system v2 dal
12/12/2026, piano design-system 001 fase 6 — pattern «componente rapido»: la
griglia resta, cambia la testata): «Agenda» 32 bold Figtree con sotto il saluto
in grigio 15 (nella settimana di un istruttore: il suo nome 26 e «N guide in
questa settimana»); a destra orologio (Disponibilità) e campanella come tondi
grigi piatti da 40 (`AvailabilityButton`/`InboxBellButton` con `look="v2"`);
«La mia · Tutti» con il `Segmented` v2; errore; la card «Oggi»
(`AgendaTodayCard`, ora `RowCard` v2 con l'icona 3D del momento) e l'avviso
«N guide fuori disponibilità» (`RowCard` con la campanella 3D, sottotitolo
«Gestisci: spostale o tienile» → `home/out-of-availability`). Il «+» è il tondo
bianco da 48 che galleggia (ombra `float`) come in Viaggi di Airbnb. Margine 24.
Niente segmentato Giorno/Settimana: l'agenda si apre e resta sulla Settimana.

**Settimana** (`WeeklyAgendaView`):
- intestazione con l'intervallo («26 – 31 Ott») e il link testuale «Oggi»
  quando si è su un'altra settimana;
- giorni `lun`…`sab` in minuscolo, oggi nel cerchio nero, passati in grigio,
  festivi grigi barrati;
- colonne bianche separate da un filetto; la disponibilità è una tinta di fondo
  appena accennata (`rgba(17,17,17,0.028)`);
- **guide**: blocco a **fondo pieno in tinta pastello** (il colore scelto
  dall'autoscuola, ammorbidito da `softenTint`), **senza bordo** né barretta,
  **ombra morbida nella stessa tinta** (`tintShadow`), testo scuro. Cambio
  automatico: bordo REG-622 (impostazione di prodotto). Annullate/assenti: grigio
  tenue. Esame il giorno dopo: rosso pastello;
- esami: fondo bianco con ombra neutra; guide di gruppo: verde foglia pastello,
  gruppi moto: ambra pastello, ombra in tinta;
- blocchi istruttore (pausa, blocco, malattia, ferie): bianchi tratteggiati in
  grigio, senza icona; la pausa tra guide (`lesson_buffer`) si legge «Pausa»;
  lezione teorica piena;
- esami senza orario: card bianca clay sopra la griglia («Esame · giorno»);
- linea dell'ora nera sulla colonna di oggi;
- tocco/trascinamento su uno spazio libero → blocco fantasma → «Scegli i
  dettagli» → quick-book. **Dal 30/10 (REG-671)**: tocco → fantasma + card con i tipi in 3D → foglio del tipo ([quick-book.md](quick-book.md)).

**FAB «+»**: cerchio nero 56 col volume della CTA primaria
(`CLAY_CTA.primary`, `testID="agenda-fab"`) → foglio «Nuovo». Si nasconde mentre
è attiva la CTA del blocco fantasma (`onGhostActiveChange`).

## Quale agenda (REG-794, 26/11/2026)

- **Titolare-istruttore**: segmentato nativo **«La mia · Tutti»** (`NativeSegmented`) sotto il titolo. «La mia» = questa settimana; «Tutti» = il **giorno della scuola** a colonne-istruttore → [giorno-della-scuola.md](giorno-della-scuola.md).
- **Titolare puro**: sempre il giorno della scuola.
- Il tocco sul nome di una colonna apre la **settimana di quell'istruttore** (questa griglia, filtrata in memoria, con la sua disponibilità). In testata c'è l'indietro tondo, il volto, il nome e «N guide in questa settimana».
- La vecchia settimana «Tutti gli istruttori» (tutti nella colonna del giorno, iniziali nelle corsie) e il foglio «Quale agenda?» (`home/agenda-scope`) sono stati **tolti**. `agendaLanes` e `home/agenda-slot` («+N») restano, li usano entrambe le griglie.
- Il fantasma vive in `src/components/agenda/ghost.tsx`, condiviso col giorno della scuola. Nella settimana di un collega crea per quel collega.
- **Mai guide mancanti** (09/11): il server dà al massimo `limit` (400) impegni per richiesta; `getAgendaBootstrapComplete` (`src/services/agendaBootstrapPaged.ts`) chiede le pagine successive finché una pagina non torna piena (max 15 pagine).

## Flusso dati

```
IstruttoreHomeScreen
 ├─ useAgendaBootstrap(from/to = loadRange, instructorId per scope) ─► appointments, instructorBlocks, students, vehicles
 ├─ useAutoscuolaSettings / instructor settings / festivi ─────────────► settings, holidays
 ├─ disponibilità: 21 × getAvailabilitySlots (settimana prima, corrente, dopo) ─► weekAvailability[YYYY-MM-DD]
 └─ WeeklyAgendaView(appointments, instructorBlocks, holidays, anchorDate = selectedDate,
                     weekAvailabilityByDate = weekAvailability, onBookAt, …)
```

- Il bootstrap copre una finestra mobile (`loadRange`, ~7 giorni indietro fino
  all'orizzonte di prenotazione); la griglia filtra lato client.
- **Disponibilità per settimana (REG-639)**: l'effetto che scarica le 21
  giornate dipende da `selectedWeekKey` (il lunedì della settimana mostrata) e da
  `instructorId`, non da `selectedDate`. Il risultato si **fonde** con quello
  già in memoria (mai rimpiazzato, mai svuotato su errore).
- Lo swipe di settimana aggiorna `selectedDate` solo se cambia settimana
  (`onDateChange`).
- Gestori: `openLessonDrawer` (guida → `manage-lesson`, o `manage-group-lesson`
  se è una riga di gruppo), `openExamFromAgenda` (→ `exam-manage`, unione dei
  colleghi su tutte le righe, REG-585), `openGroupLessonManage`,
  `handlePressBlock`, `openQuickBookSheet`. Tutti i fogli di arrivo sono
  `FORM_SHEET` + `<FormSheet>` (design-system §13.2).

## Regole / gotcha

- Il titolare puro (`ownerMode`) dal 26/11 (REG-794 rilascio 2) agisce sulle
  guide come sul web: fogli senza `readOnly`, blocchi tappabili, Sposta,
  Scambia, Elimina, presenza. Niente FAB: crea dal fantasma, per la colonna
  toccata o scegliendo l'istruttore. Le richieste di «Oggi» (settimana di un
  istruttore, «La mia», malattia) arrivano da `ownerAgendaRequestStore`
  ([oggi-titolare.md](oggi-titolare.md)).
- Il colore dei blocchi passa SOLO da `agendaLook` (non duplicare la logica
  nella griglia).
- **Colori = «Aspetto agenda»**: i blocchi usano **esattamente il colore scelto in «Aspetto agenda»** dall'autoscuola (anche blu/azzurro), a fondo pastello pieno — decisione di Tiziano del 29/10 («i colori devono rispettare i setting Aspetto agenda»). La regola `NEUTRAL_BLUE` provata la notte del 28/10 è stata eliminata.

## Connessioni

- [quick-book.md](quick-book.md) — creazione dal blocco fantasma (REG-671).
- [agenda-block-colors.md](agenda-block-colors.md) — colore dei blocchi.
- [group-lessons.md](group-lessons.md), [exam-creation.md](exam-creation.md),
  [exam-outcome.md](exam-outcome.md), [lezione-teorica.md](lezione-teorica.md),
  [instructor-manage.md](instructor-manage.md) — i fogli che si aprono dall'agenda.
- [availability-editor.md](availability-editor.md) — fonte della tinta di
  disponibilità; si apre dall'orologio.
- [notifications.md](notifications.md) — campanella in testata.

- **Allievo assente scritto** (REG-785, 24/11/2026): il blocco `no_show` ha un grigio suo a piena opacità (`NO_SHOW_LOOK` in `utils/agendaLook`, nome leggibile; le annullate restano `MUTED_LOOK` a 0.7). «Assente» in rosso semantico (`NO_SHOW_INK`) prende il posto dell'orario nella seconda riga: in colonna stretta «10:00 · Assente» veniva tagliato. Nei blocchi senza seconda riga (30 min) un glifo `person-remove-outline` rosso davanti al nome. Corsie con le iniziali dell'istruttore invariate (niente posto). Niente pillole.
