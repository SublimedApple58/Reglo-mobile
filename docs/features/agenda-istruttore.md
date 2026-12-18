# Agenda istruttore / titolare (clay v2, REG-639; «La mia · Tutti» REG-794)

La prima tab dell'app istruttore e titolare: guide, esami, guide di gruppo,
blocchi e disponibilità. Dal v2 (13/12/2026, tavola fase6/31) due viste scelte
dal titolo «mese ⌄»: **Settimana** (all'apertura) e **Giorno**. REG-639 ne ha rifatto lo stile (clay v2:
`docs/design-system.md` §0, riassunto in §6.20), non la struttura.

> Storia (superata dal v2 del 13/12/2026, che riporta il Giorno in stile Airbnb
> Host, con blocchi pieni e senza barretta): la notte del 28/10 era stata aggiunta una vista Giorno a lista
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
| `src/components/WeeklyAgendaView.tsx` | La griglia settimanale: settimane affiancate a scorrimento, striscia dei giorni Airbnb, non disponibile in grigio, blocchi «brillanti», pause a righine, linea dell'ora nera, blocco fantasma per prenotare; prop `todayTick` per tornare a oggi. |
| `src/utils/agendaLook.ts` | Aspetto di un evento (un solo punto): `guideLook`, `EXAM_LOOK`, `GROUP_LOOK`, `GROUP_MOTO_LOOK`, `blockLabel`. Vedi [agenda-block-colors.md](agenda-block-colors.md). |
| `src/utils/agendaColors.ts` | Criterio colore (da «Aspetto agenda») e `agendaBlockLook(hex)`, l'unica funzione che dà fondo, testo e ombra di ogni blocco. |
| `src/components/v2/Capsules.tsx` (`ScopeCapsules`) · `AgendaTitleMenu.tsx` · `StripeFill.tsx` | Testata v2: capsule «La mia · Tutti», titolo «mese ⌄» col menu delle viste, righine delle pause. |
| `src/components/schoolDay/SchoolDayColumns.tsx` (+ `SchoolDayStrip.tsx`) | Vista **Giorno** v2 (tavola 31): `single` = «La mia» a una colonna a tutta larghezza; senza = «Tutti» a colonne-istruttore. Striscia L…D in cima. |
| `app/(tabs)/home/add-action.tsx` | Foglio «Nuovo» v2 (`FORM_SHEET` + `<FormSheet>` v2: titolo centrato 16/600, X nel tondo grigio da 40, altezza che segue il contenuto, niente grabber). Righe `ChoiceRow` (`src/components/v2/ChoiceRow.tsx`) come «Dove?» di Airbnb: miniatura 56 grigio tenue con l'oggetto 3D, voce 16 regolare, chevron, passo 72; misure in `ab()`. Guida (volante, sotto «Sulla <auto>»), Guida di gruppo (se `groupLessonsEnabled`), Esame, Lezione teorica, Blocca un orario, Malattia; niente sottotitoli di servizio. Al tocco chiude e lancia l'azione a foglio chiuso (iOS +380 ms). Dati da `homeAddSheetStore`. |
| `app/(tabs)/home/quick-student.tsx` · `quick-guide.tsx` · `quick-block.tsx` | Creazione dal blocco fantasma della griglia (REG-671): [quick-book.md](quick-book.md). Il vecchio `quick-book` (segmentato) è stato tolto. |
| `src/components/InboxBellButton.tsx` (+ `AvailabilityButton`) | Campanella e orologio in testata (solo app istruttore, non `ownerMode`), cerchi bianchi clay `raiseSm`. Aprono `home/notifications` e `home/availability` come push (swipe indietro). Al tocco di un blocco l'Agenda chiede già il percorso Road della guida (`prefetchRoadForAppointment`). |

## La vista

**Testata** (v2, 13/12/2026, tavola fase6/31 sul calendario di Airbnb Host;
stili `hd` in `IstruttoreHomeScreen`):
- in cima, solo per chi vede più istruttori (titolare-istruttore,
  `canSwitchScope`), le capsule **«La mia · Tutti»** centrate
  (`Capsules` in `src/components/v2/Capsules.tsx`, le stesse della tab Guide dell'allievo, trascinabili col dito: alte 40, raggio 20, distanza 12,
  15/500; scelta `#383838` col testo bianco e l'ombra, l'altra `#F2F2F2`; il
  colore passa in 160 ms). L'istruttore normale non le vede: solo le sue guide;
- poi il titolo **«dicembre ⌄»** 26/600 (il mese della settimana mostrata;
  l'anno solo se non è quello in corso) che al TOCCO apre il menu nativo di iOS
  (`src/components/agenda/AgendaTitleMenu.tsx`, piano 018 fase 6: `Menu` di
  SwiftUI via `@expo/ui`, modulo già nei binari; voce scelta con la spunta di
  sistema, «Oggi» in una sezione sotto la linea; titolo in Figtree 26/600 dentro
  il bottone nativo). Dove SwiftUI non disegna (Android, iOS < 17) resta il menu
  fatto a mano con dissolvenza + ingrandimento in 160 ms. In «La mia»: **Giorno** e **Settimana** (da Settimana a Giorno si
  apre oggi se la settimana è quella di oggi, se no il giorno scelto), più
  «Oggi» se non si è su oggi. In «Tutti» la vista è sempre Giorno; nella
  settimana di un collega sempre Settimana;
- a destra orologio (Disponibilità) e campanella, tondi grigi da 40
  (`look="v2"`). Niente più «Agenda», saluto né card «Oggi»
  (`AgendaTodayCard` è uscita dalla testata: la guida in corso si apre dal suo
  blocco). Resta l'avviso «N guide fuori disponibilità» (`RowCard`);
- nella settimana di un collega (focus): riga «← volto nome · settimana» sopra
  il titolo, l'orologio apre «Disponibilità di …».

**«Nuovo»**: capsula nera al centro, **24 pt sopra il bordo della tab bar**
come il bottone fisso di Airbnb (misurato sul «+» di Viaggi), alta 48, raggio
24, «+ Nuovo» 15/600 bianco, ombra `0 6 16 rgba(0,0,0,.2)`. La distanza viene
da `useTabBarTopFromBottom()` (`tabBarSpace.ts`): su iOS dentro la scena della
tab la safe area in basso comprende già la barra (83), quindi
`useTabBarOverlap()` (132) non va bene per ciò che galleggia sopra la barra;
`testID="agenda-fab"` → foglio «Nuovo» (`home/add-action`). Si nasconde col
blocco fantasma attivo, nel focus e per il titolare puro.

**Settimana** (`WeeklyAgendaView`, v2):
- striscia dei giorni (variante A, Tiziano 18/12/2026, misure del calendario
  dell'Host di Airbnb; `DayLetter`/`DayNumber` comuni a Giorno e Settimana):
  18 sopra, lettera 11 grigia, 8, numero 15/500 nel tondo da 32 (oggi lime con
  la cifra verde scuro), 12 sotto; passati grigi, festivi barrati; NESSUN
  puntino sotto i giorni (tolti ovunque); filo `#EBEBEB` sotto (in «Tutti» il
  filo sta solo sotto i nomi, `SchoolDayStrip divider={false}`). Nella
  settimana di un collega in testa il volto piatto v2 `Face` 32 (mai l'`Avatar`
  clay con ombra) e il nome 16/500. Nessuna intestazione
  «26 – 31 ott» né link «Oggi» (stanno nel titolo e nel suo menu);
- un'ora alta 48, colonna delle ore 44 con «08» 12/600 nero allineato a destra;
- colonne bianche separate da un filo `#F2F2F2`, righe delle ore `#EBEBEB`;
  **libero bianco, non disponibile grigio `#F7F7F7`** (il contrario di prima;
  settimana senza dati di disponibilità: tutto bianco);
- guide, esami e gruppi nella resa «brillante» (raggio 8, rientro 2, niente
  bordo, ombra in tinta): [agenda-block-colors.md](agenda-block-colors.md). In
  colonna stretta si legge il cognome (12/600) e sotto l'orario (11);
- pause e blocchi istruttore: righine grigie (`StripeFill`), niente bordo;
- esami senza orario: riga viola sopra la griglia («Esame · giorno»);
- linea dell'ora nera col pallino, tocco/trascinamento su uno spazio libero →
  blocco fantasma (REG-671, [quick-book.md](quick-book.md)).

**Giorno** (`SchoolDayView`, v2, tavola 31):
- striscia L…D come la Settimana, il giorno scelto nel cerchio nero; il tocco
  cambia giorno;
- un'ora alta 49, ore «08:00» 12/600 nere a destra in una colonna da 60,
  griglia fino a 18 dal bordo destro; non disponibile `#F7F7F7` (in «La mia»
  raggio 8), libero bianco;
- «La mia» (`single`): una colonna sola, blocchi grandi con nome 15/600 e sotto
  «10:00 – 11:00 · Manovre · Fiat Panda» 15/400 (padding 5/12); sotto i 44 pt
  tutto su una riga centrata;
- «Tutti»: fila dei volti (28, nome 12/600 sotto, «Tu» per sé) ferma in alto,
  colonne da 104 (tre in vista), scorrono in orizzontale; tocco sul volto =
  settimana di quell'istruttore;
- pause a righine (`StripeFill`), linea dell'ora 2 nera col pallino da 8.

## Quale agenda (REG-794, 26/11/2026)

- **Titolare-istruttore**: pillole **«La mia · Tutti»** (`ScopeCapsules` = `FilterPills`) sopra il titolo. «La mia» = questa settimana; «Tutti» = il **giorno della scuola** a colonne-istruttore → [giorno-della-scuola.md](giorno-della-scuola.md).
- **Cambio di vista senza scatti** (piano 018 fase 2, 17/12/2026). Le viste sono quattro (`AgendaPane`):
  `school` («Tutti»), `week` (la propria settimana), `myday` (il proprio giorno) e `focus` (la settimana di un
  collega). Ognuna sta nel suo slot (`AgendaViewSlot`). Al cambio la nuova entra sopra da opacità 0 a 1: 180 ms
  per ambito e collega, 220 ms per Giorno ↔ Settimana. La vecchia resta piena sotto e poi si nasconde. La vista
  che esce si calcola nel render (`paneTrack`), mai in un effetto.
  - **Viste montate**: le viste fra cui si passa restano montate e ferme quando non sono attive (`PaneBody`, che
    non si ridisegna). Restano montate Settimana e Giorno per l'istruttore, più «Tutti» per l'istruttore-titolare.
    Si montano dopo il primo disegno; ognuna tiene scroll e settimana. Il collega non resta montato.
  - **Dati per ambito**: `scopeData.personal` e `scopeData.all` (`sliceOfBootstrap`), così ogni vista mostra
    sempre i suoi e mai quelli dell'altro ambito in attesa della rete. Dopo ogni caricamento l'istruttore-titolare
    precarica l'altro ambito, con la stessa finestra e la stessa forza. All'avvio lo riprende dalla cache
    persistita, se c'è.
  - **Misura**: video a 60 fps col bundle di produzione (`expo start --no-dev --minify`). Dal rilascio del dito la
    dissolvenza parte subito, poi i fotogrammi sono regolari a 16 ms.
  - Giorno ↔ Settimana dal menu del titolo: col menu nativo (fase 6) non c'è più la chiusura del `Modal` fatto a
    mano che teneva fermo lo schermo ~200 ms (resta solo su Android).
- **Titolare puro**: sempre il giorno della scuola.
- Il tocco sul nome di una colonna apre la **settimana di quell'istruttore** (questa griglia, filtrata in memoria, con la sua disponibilità). In testata c'è l'indietro, il volto e il nome (dal 18/12/2026 niente «N guide in questa settimana» sotto: Tiziano, niente righe di servizio sotto nomi e intestazioni).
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
- Gestori: `openLessonDrawer` (guida → `manage-lesson-details`, o `manage-group-lesson`
  se è una riga di gruppo), `openExamFromAgenda` (→ `exam-manage`, unione dei
  colleghi su tutte le righe, REG-585), `openGroupLessonManage`,
  `handlePressBlock`, `openQuickBookSheet`. Tutti i fogli di arrivo sono
  `FORM_SHEET` + `<FormSheet>` (design-system §13.2).

## Foglio della guida (v2, fase Agenda-G, 13/12/2026)

Il blocco di una guida apre **lo stesso foglio «Guida» della scheda allievo**
(`home/manage-lesson-details`, REG-828/830): un solo posto per guida, niente
scrive al tocco, presenza/pagamento/pagellino/tipo/nota in attesa e un solo
«Salva». L'Agenda lo semina con `lessonDetailsStore.set(buildGuideData(...))`
(in `IstruttoreHomeScreen`), che aggiunge `guide.agenda` (`AgendaGuideExtras`):

- riga **Allievo** (tocco = scheda allievo, chiama e WhatsApp a destra);
- riquadro **Istruttore / Veicolo** tappabile (`InfoPair` con `onPress`):
  `manage-lesson-instructor`, il picker v2 `select-options` (auto) o
  `manage-lesson-vehicles` (moto); righe **Luogo** (`manage-lesson-location`,
  «Aggiungi luogo» = `manage-lesson-location-form`, lo stesso foglio del
  profilo) e **Durata** (`select-options` v2). Questi scrivono alla scelta,
  come prima; poi `refreshAndSyncDrawer` rilegge e il foglio aperto si
  aggiorna senza perdere ciò che è in attesa (reset solo se cambiano stato,
  nota o tipo dal server);
- **Il giro** (`RoadPlanRow look="v2"`, tocco = foglio `giro` v2) e
  **«Avvia con Road»** come CTA in fondo quando non c'è niente da salvare e la
  guida è `roadStore.eligible`; il percorso Road a guida finita come riga-card;
- **Tipo guida moto** in sola lettura; **«Obbligatoria»** nella riga di stato;
- «Altre azioni» con in più **Scambia guida** (`swap-lesson` v2).

Ogni foglio aperto tiene la sua copia dei dati
(`instanceLessonDetailsStore`): Agenda → scheda allievo → un'altra guida non
svuota il foglio di sotto. Tolti `manage-lesson.tsx`, `manage-lesson-correct`
e `correctOutcomeStore` (Presente/Assente immediati e «Correggi esito»
diventano il selettore «Presenza» + «Salva»). `manageLessonStore` resta solo
per il foglio «Veicoli» delle moto. Blocchi con `testID` `agenda-lesson-<id>`.

## Regole / gotcha

- Il titolare puro (`ownerMode`) dal 26/11 (REG-794 rilascio 2) agisce sulle
  guide come sul web: fogli senza `readOnly`, blocchi tappabili, Sposta,
  Scambia, Elimina, presenza. Crea dal fantasma (colonna toccata) o dal «+»
  della barra (piano 018, 17/12/2026: stesso `FabMenu` dell'istruttore con le
  azioni del titolare: «Guida» con la riga «Istruttore» da scegliere, «Esame»
  e «Malattia» dopo «Per quale istruttore?», gruppo/teoria/blocco con la loro
  riga Istruttore). «Oggi» non c'è più: campanella in testata, menu nativo
  sull'istruttore ([oggi-titolare.md](oggi-titolare.md)). Sotto la striscia
  dei giorni nessuna riga di servizio (Tiziano 18/12/2026: tolta «N su M in
  guida adesso · oggi …», senza sostituti).
- **Guide fuori disponibilità** (piano 018): una card sola per tutti; conta
  tutta la scuola per il titolare e in «Tutti», solo le proprie in «La mia»
  (prima l'istr.-titolare vedeva 7 anche in «La mia» invece di 1).
- **Menu sull'istruttore** (piano 018): un TOCCO sulla testata di una colonna
  di «Tutti» o sul nome nella settimana di un collega apre il menu nativo
  «Nome · stato» (dal 18/12/2026, fase 6: `Menu` di SwiftUI, niente build;
  prima a pressione lunga). Voci: «Settimana» (solo dalla testata: è ciò che
  faceva il tocco), Chiama (se c'è il telefono, non per sé), Disponibilità,
  Assenze, Segna malattia. Solo titolari (`ownerMode || canSwitchScope`).
  Android: pressione lunga → foglio delle opzioni. In attesa dell'ok di Tiziano
  (tavola `/tmp/hiro-anteprime/titolare/fase6/menu-istruttore/`).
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
