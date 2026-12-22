# Colori blocchi agenda (criterio Aspetto)

Le card delle **guide individuali normali** nell'agenda istruttore/titolare
prendono il colore dal criterio company (`durata` default | `patente`), con
colori personalizzati per voce (override) ed eccezioni pre-costruite. Il criterio
si imposta dal pannello **Aspetto** — sul web e da mobile (staff:
`Altro → Aspetto agenda`), con la stessa action. È la replica mobile di
`reglo/docs/features/appearance-settings.md`.

> **Resa «brillante» (v2, 13/12/2026, tavola fase6/34 approvata da Tiziano).**
> Il colore resta **esattamente quello di «Aspetto agenda»**, blu compreso, ma
> non più slavato: fondo chiaro e vivo, nome e orario nella stessa tinta, scuri
> e leggibili, ombra in tinta. Il modello è il **blocco esame della web app**
> (`reglo/components/pages/Autoscuole/AutoscuoleAgendaPage.tsx`: fondo
> `#F5F0FF`, niente bordo, titolo violet-700, orario violet-500, ombra viola).
> **Tutti i colori passano da una sola funzione**: `agendaBlockLook(hex)` in
> `src/utils/agendaColors.ts`. `softenTint`, `AGENDA_BLOCK_BAR` e la barretta
> non esistono più (bocciati: «molto morti», 12/12).

## Origine dati (nessuna modifica backend)

- Il setting arriva già nella risposta di `GET /api/autoscuole/settings`
  (`getAutoscuolaSettings` → `AutoscuolaSettingsData`): campi
  `agendaColorCriterion`, `agendaColorOverrides`, `agendaColorExceptions`.
  Prima il mobile non li tipizzava/consumava; ora sì.
- I dati per-guida sono già su `AutoscuolaAppointmentWithRelations`:
  `student.licenseCategory` / `student.transmission` / `student.examReady` +
  `vehicle` → bastano per criterio `patente` e per tutte le eccezioni.

## Files

| File | Ruolo |
|------|------|
| `src/types/regloApi.ts` | Campi `agendaColorCriterion?/Overrides?/Exceptions?` su `AutoscuolaSettings` + tipi `AgendaColorCriterion`, `AgendaColorOverrides`, `AgendaColorExceptions` |
| `src/utils/agendaColors.ts` | Porta 1:1 di `reglo/lib/autoscuole/agenda-color-criterion.ts`: entries durata/patente (stessi hex/soglie), eccezioni (`exam_ready`/`moto`), contrassegno guide automatiche (REG-622), normalizzatori, `resolveAgendaColorConfig(settings)`, `resolveGuideBlockStyle(ctx, config)` (output stile RN: `{ backgroundColor, shadowColor }`) |
| `src/utils/agendaLook.ts` | **REG-639**: `guideLook(appt, config)` → `{ bar, wash, text, sub, ring, muted, glow }`, unico punto dell'aspetto di una guida (`bar` sempre `null`); `agendaBlockShadow(glow)` = l'ombra dei blocchi; `EXAM_LOOK` (viola `#8B5CF6`), `GROUP_LOOK` (verde `#2FA36B`), `GROUP_MOTO_LOOK` (ambra `#F5A524`), tutti da `agendaBlockLook`; `blockLabel` («Pausa» per `lesson_buffer`; un blocco generico mostra il suo titolo `reason` come sul web, «Bloccato» solo se vuoto — segnalazione Ricca 11/12/2026, test in `tests/agenda/`). Nei blocchi con titolo scritto a mano il titolo va a capo solo tra parole e prende il posto dell'orario (`src/components/agenda/BlockTitle.tsx`, impaginazione pura in `src/utils/blockTitleLayout.ts`): se una parola non entra il testo scende fino al 75%, oltre si tronca con «…»; corsie strette = iniziali, come prima. Vale nella settimana (`WeeklyAgendaView`) e nel giorno della scuola (`SchoolDayColumns`) |
| `src/components/WeeklyAgendaView.tsx` | **Vista Settimana** (griglia oraria, l'unica vista dell'Agenda): `getLessonLook` è un adattatore di `guideLook` (fondo = `wash`, testo `text`/`sub`, ombra `agendaBlockShadow(glow)`, niente bordo né barretta). Config via `useAutoscuolaSettings` in `WeekPage` |
| ~~`DayItinerary.tsx`~~ / ~~timeline `itinCard` di `IstruttoreHomeScreen`~~ | Eliminati con REG-638 (28/10): storico |
| `src/screens/AppearanceSettingsScreen.tsx` + `app/(tabs)/more/appearance.tsx` | **Pannello "Aspetto agenda"** (staff, scrittura): design editoriale/flat (no card-in-card) — criterio come **segmented control**, liste piatte con divisori inset, **pallini colore VIVI** (`vividHex`, non il fondo chiaro del blocco), eccezioni con **`ToggleSwitch`** custom (no Switch RN) + badge conteggio attive. Testo minimo (niente caption/descrizioni). Auto-save via `regloApi.updateAgendaColorSettings` + `setQueryData` + `ToastNotice`/rollback |
| `src/stores/colorPickerStore.ts` + `app/(tabs)/more/color-picker.tsx` | Swatch picker formSheet (palette curata `AGENDA_SWATCHES` = 16 swatch del web) + "Colore standard" (reset override), seed-and-callback |
| `src/screens/MoreScreen.tsx` | Voce **"Aspetto agenda"** in `Altro` → gate `isInstructor \|\| isOwner` (staff) |
| `src/services/regloApi.ts` | `updateAgendaColorSettings(input)` → `PATCH /api/autoscuole/agenda-colors` (solo i 3 campi `agendaColor*`) |
| `reglo/lib/actions/autoscuole-settings.actions.ts` + `reglo/app/api/autoscuole/agenda-colors/route.ts` | **Backend scoped** `updateAgendaColorSettings` + route `PATCH`: staff-gated (`canManageAgendaColors`), valida/normalizza i 3 campi, scrive `limits`, invalida cache Redis (AGENDA+SETTINGS), ritorna i settings risolti |

**Una superficie agenda** (anche in `ownerMode`, `TitolareHome` = wrapper): la griglia settimanale (`WeeklyAgendaView`) via `agendaLook.guideLook`. (Fino al 28/10 c'erano anche la timeline `itinCard` e `DayItinerary`; la vista Giorno `AgendaDayView` è durata una notte.)

## Comportamento

- **Criterio `durata`**: bucket per minuti (≤30, ≤45, ≤60, ≤90, >90) — stesse
  soglie/hex del web.
- **Criterio `patente`**: colore per patente della guida risolta
  dall'allievo (`licenseTagForStudent`: categoria + suffisso " autom." se
  `transmission === 'automatic'`). Il suffisso NON cambia colore: "B autom." è
  una B (REG-622, la distingue il bordo).
  Una voce per ogni patente (REG-461: anche CE/C1/C1E, DE/D1/D1E, CQC, ADR;
  REG-766: CQC merci col colore della C, CQC persone `cqcp` con quello della D);
  le sotto-categorie ereditano colore e override della madre C/D finché non
  personalizzate (`resolveColorOverride`, usato anche dai pallini di
  `AppearanceSettingsScreen`).
- **Eccezioni** (vincono sul criterio, prima che matcha, ordine registry; solo
  se attive e pertinenti al criterio):
  - `exam_ready` (OFF, entrambi i criteri): `student.examReady` → viola.
  - `moto` (OFF, entrambi): `isMotoLicenseCategory(student.licenseCategory)` →
    arancio.
- **Guide automatiche: bordo, non colore (REG-622, 2026-10-18)**. Prima c'era
  il ciano (eccezione `automatic` / voce `autom`); ora la guida tiene il colore
  normale e, se `automaticLessonMarker` è acceso (default sì), prende
  `borderWidth` 2 + `borderColor` (nero `#111111` o `automaticLessonMarkerColor`).
  Match: `vehicle.transmission` o `student.transmission === 'automatic'`
  (`automaticMarkerColorFor`). Solo guide individuali; nella griglia vale anche
  sopra il rosso `examNextDay`. Niente badge. Il backend risolve già l'eredità
  dai setting vecchi; se i campi mancano (backend vecchio) resta acceso. Nella
  schermata Aspetto agenda: sezione "GUIDE AUTOMATICHE" (toggle + riga "Colore
  del bordo" che apre `more/color-picker` con reset "Nero (standard)").
- **Override**: hex scelto dal titolare (namespace `durata`/`patente`/`eccezioni`)
  → passa dalla stessa resa «brillante» dei default (`agendaBlockLook`, sotto).
- Le guide **annullate/assenti** (`cancelled`/`no_show`) NON vengono tinte
  (restano nel look grigio dello stato). Gli **esami** nella timeline giornaliera
  (`config.isExam`) sono esclusi dalla tinta criterio.
- **Griglia oraria (deviazione voluta):** i blocchi usavano un proprio palette
  di stato (navy/ambra/rosso). Ora: annullata/assente → grigio, `examNextDay` →
  rosso (segnale di priorità mantenuto SOPRA il criterio), altrimenti criterio.
  Rimosso l'ambra "oltre le 6 obbligatorie" (`mandatoryLesson === false`) — non
  esiste nel criterio web.
- Se i settings non sono ancora arrivati → default `durata` + eccezioni di
  default (nessuna regressione, look storico dei bucket).

## Fuori scope

- **Vista allievo** (`AllievoHomeScreen`): mostra le guide dell'allievo stesso,
  non è l'agenda scuola → nessuna tinta criterio.
- **Editing su mobile**: dal pannello "Aspetto agenda" (`Altro → Aspetto agenda`),
  gestibile dallo **staff** dell'autoscuola — **titolari E istruttori** (non
  allievi). Usa un endpoint **scoped**: `PATCH /api/autoscuole/agenda-colors` →
  action `updateAgendaColorSettings` (gate `canManageAgendaColors` = admin |
  owner | instructor) che scrive **solo** i 3 campi `agendaColor*` — così
  allargare il permesso resta sicuro (nessun altro setting sensibile
  raggiungibile). Il web continua a usare `updateAutoscuolaSettings` (owner) sullo
  stesso JSON `limits` → dati coerenti; la **visibilità del pannello web** resta
  owner (follow-up se si vuole esporlo agli istruttori anche lì).

## Sync col web

Se cambiano hex/soglie/eccezioni o si aggiunge un criterio in
`reglo/lib/autoscuole/agenda-color-criterion.ts`, aggiornare in parallelo
`src/utils/agendaColors.ts` (palette duplicata client-side per scelta). Gli
hex-sorgente restano allineati; il mobile li rende con `agendaBlockLook`, che
segue il blocco esame della web app (sotto).

## Veicolo nei blocchi (REG-633)

Setting dell'autoscuola `agendaShowVehicle` (spento di default; conta solo con
`vehiclesEnabled`), stesso JSON `limits` del web. Acceso, le guide mostrano il
**nome** del mezzo (mai la targa), troncato con ellissi; guida moto = «Moto +
moto extra + Auto al seguito», come la timeline giornaliera della home.

| File | Ruolo |
|------|------|
| `src/utils/agendaVehicle.ts` | `agendaVehicleLabel(appt)` (mirror di `reglo/lib/autoscuole/agenda-vehicle-label.ts`) + `showVehicleOnBlocks(settings)` |
| `src/components/DayItinerary.tsx` | Card guida: riga propria sotto nome e durata, allineata al nome, con icona auto/moto (`car-side`/`motorbike`; moto = patente moto dell'allievo, auto al seguito o moto extra). Accanto al badge di tipo non ci stava: il primo giro «1h · Fiat Pa…» era illeggibile |
| `src/components/WeeklyAgendaView.tsx` | Griglia: terza riga `lessonVehicle` sotto l'orario, solo nei blocchi alti ≥50pt (un'ora o più); nei blocchi bassi non c'è spazio in colonne da ~52pt |
| `src/screens/AppearanceSettingsScreen.tsx` | Sezione «VEICOLO» con `ToggleSwitch`, visibile solo col modulo veicoli; salva via `updateAgendaColorSettings({ agendaShowVehicle })` |

La timeline giornaliera della home (`itinCard`) mostrava già il veicolo sempre
e resta così. Allievo escluso. Esami (raggruppati) e guide di gruppo (card con
i posti) non mostrano il veicolo.

## Resa «brillante»: `agendaBlockLook(hex)`

Da un hex qualsiasi (voce di default, override del titolare, esame, gruppo)
escono quattro colori, calcolati in **OKLCH** con la stessa luce per tutte le
tinte (così un giallo e un blu sembrano ugualmente chiari) e messi in cache:

| Uscita | L | C | Uso |
|---|---|---|---|
| `fill` | 0.90 | 0.085 | fondo del blocco (22/12/2026: prima 0.958/0.036, tinte quasi uguali) |
| `ink` | 0.42 | 0.20 | nome (12/600 in settimana) — contrasto ≥ 6.2 sul fondo |
| `sub` | 0.47 | 0.17 | orario, veicolo, nomi del gruppo — contrasto ≥ 5.0 |
| `glow` | 0.62 | 0.18, alpha 0.24 | ombra in tinta |

- La tonalità (H) è quella dell'hex di partenza; se il colore non sta nello
  spazio sRGB la saturazione scende a passi di 0.002 finché ci sta.
- **Grigi restano grigi, i pastelli no** (22/12/2026): si guarda il croma
  RELATIVO (C diviso il massimo possibile a quella luce e tinta). Sotto 0.12 è
  un grigio, sopra 0.30 tinta piena, in mezzo k = t² (smoothstep semplice).
  Così un pastello scelto dal web (#E3EEFF) resta azzurro pieno e un ardesia
  (#64748B) resta quasi grigio. Prima la soglia era sul croma assoluto (0.06)
  e spegneva i pastelli.
- **Ombra** (`agendaBlockShadow(glow)` in `src/utils/agendaLook.ts`, come
  `.agenda-card` del web): `0 0 3px rgba(15,23,42,.10)` + `0 4px 12px glow`.
- Raggio 8, niente bordo; solo le guide automatiche hanno il bordo (`ring`,
  REG-622).

**Priorità (in `guideLook`):**
1. `no_show` → grigio con testo scuro (`NO_SHOW_LOOK`, «Assente» in `NO_SHOW_INK`);
   `cancelled` → tenue (`MUTED_LOOK`, fondo `#F3F3F3`, testo grigio);
2. `examNextDay` → `agendaBlockLook('#E11D48')` (rosso), più il bordo automatiche;
3. eccezioni attive (`exam_ready`, `moto`) → poi criterio `durata`|`patente`
   (`resolveGuideBlockStyle` → `agendaBlockStyle`);
4. nessuno stile risolto → ardesia `#64748B` su fondo bianco.

Esami, gruppi e blocchi istruttore NON passano dal criterio: esami viola
`#8B5CF6` (come il web), gruppi verde `#2FA36B`, gruppi moto ambra `#F5A524`,
sempre da `agendaBlockLook`. Pause e blocchi istruttore: righine grigie a 45°
(`src/components/agenda/StripeFill.tsx`), niente bordo, testo grigio; la
lezione teorica è un blocco bianco pieno con l'ombra neutra.

Il pannello «Aspetto agenda» mostra i pallini col colore pieno della voce
(`vividHex`); `previewColor` dà il fondo del blocco (`fill`).

**Colori = «Aspetto agenda» (decisione di Tiziano, 29/10 e 12/12/2026).** Mai
cambiare palette, impostazioni o web per «evitare il blu»: il divieto del blu
vale solo per la UI che decidiamo noi e per i dati di esempio delle anteprime.

## Guide di gruppo (13/12/2026)
Il blocco della guida di gruppo segue la stessa regola delle guide: colore di «Aspetto agenda» del primo posto (con la durata della guida intera), resa brillante della tavola 34, via `groupLook` in `src/utils/agendaLook.ts`. Verde/ambra (`GROUP_LOOK`, `GROUP_MOTO_LOOK`) restano solo come riserva per un gruppo senza posti.

### Volti nei blocchi di gruppo ed esame (piano 018 fase 6, 17/12/2026, anteprime fase3b A)
Un componente solo, `EventFaces` (`src/components/agenda/EventFaces.tsx`), in settimana (`WeeklyAgendaView`), giorno di «Tutti» e giorno di «La mia» (`SchoolDayColumns` → `EventBlock`):
- **Gruppo**: «Gruppo» (giorno largo «Guida di gruppo»), l'ora («15:00 · 2 di 3» nel giorno di «Tutti»; «15:00 – 17:00 · 1 posto libero su 3» / «al completo» nel giorno largo), poi i volti sovrapposti (19, nel giorno largo 26: foto o iniziali nella tinta su bianco velato, anello nel colore del fondo) e i posti liberi come puntini tenui nella tinta (solo nei giorni, non in settimana); nel giorno largo anche i nomi. Niente più icona e «2/4» in testa, se non in colonna stretta.
- **Esame**: stessa forma, viola fisso (`EXAM_LOOK`): «Esame» / «Esame di guida», «09:00 · 3 allievi», volti di chi va all'esame. I nomi in colonna (`EventStudentNames`) sono stati tolti.
- I volti compaiono solo se il blocco è alto abbastanza (`eventFacesMinHeight`: in settimana da ~1 h); in colonna stretta (`narrow`) restano icona e numero.
- Misure del testo: restano quelle comuni dei blocchi (12/600 e 11), non le 15 della tavola del giorno largo (regola del 14/12: giorno e settimana uguali).
