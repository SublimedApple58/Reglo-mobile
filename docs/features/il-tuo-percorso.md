# «Il tuo percorso» — timeline delle tappe (piano allievi/005)

Timeline alla Viaggi di Airbnb: UN filo con le tappe principali dell'allievo, dall'iscrizione alla patente. Per l'allievo
è un form sheet aperto dalla Home (e dal Profilo); per istruttore e titolare è la sezione «Tappe» del dettaglio allievo,
con lo stesso foglio («Tappe di …»). Tavole approvate (giro 4) e regole in `plans/allievi/005-percorso-timeline.md`.

## Dati
- Endpoint (contratto per il backend: `plans/allievi/005-spec-timeline-backend.md`): `GET /api/autoscuole/me/timeline`
  (allievo) e `GET /api/autoscuole/students/[id]/timeline` (staff), stesso costruttore lato server. Risposta
  `TimelinePayload { now, paths: TimelinePath[] }` (tipi in `src/types/regloApi.ts`), lista GIÀ ordinata, una `next` per patente.
- Adattatore `src/services/timeline.ts`: l'app parla solo con lui. Endpoint assente (404/405/501): in `__DEV__` dati finti
  per fase (`timelineMock`), in produzione `null` → gli ingressi non si mostrano (Home in attesa: tornano le 4 righe di prima;
  dettaglio staff: torna la riga-card dell'esame). Quando l'endpoint esce non cambia altro.
- Endpoint vero (backend REG-1005, `reglo` a18799ad + 86cfe214), differenze dalla spec gestite in `sanitizeTimeline` e
  `timelineText.ts`: `theory_ready` non arriva (la tappa semplicemente non c'è; un kind sconosciuto si salta);
  `required_lessons` conta le ORE (0–6, anche mezz'ore, «4,5 ore su 6»), `missing` sempre null; `theory_lessons` arriva
  solo con almeno una presenza e `total = done` (si dice «Presente a 20 lezioni», senza totale); `license` può non avere
  `deadline` («Dopo l'esame di guida»); `driving_ready` futura = «La segna l'istruttore».
- Query `useMyTimeline` / `useStudentTimeline` (`src/hooks/queries/useTimeline.ts`), cache persistita, staleTime 2 min,
  chiavi `queryKeys.timelineMe/timelineStudent`.

## Pezzi
- `src/components/v2/Timeline.tsx`: `buildTimelineRows` (mesi, segni, tratti pieni/tratteggiati), `TimelineRowView` (memo,
  misura fissa 92/34 → `getItemLayout`), `TimelinePreview` (3 tappe: `around` per la Home, `goal` per lo staff),
  `openingIndex`, `timelineLayout`.
- `src/utils/timelineText.ts`: parole e icone per tappa (titolo + UNA riga; scadenze come attributo: «Valido fino al…»,
  «Esame entro il…»); icone spente in `assets/timeline/*-spento.png`. `timelineOpens`: si aprono solo esami e prima guida.
- `src/screens/TimelineSheet.tsx` (rotta `percorso` in home, notes, settings): `FormSheet` in modalità `list`
  (`initialScrollIndex` aggiunto al `Pick` di `SheetScaffold`), Segmented se più patenti, ossi se manca la cache.
- `src/stores/timelineSheetStore.ts`: solo il contesto (allievo/staff, titolo, apertura e presenza della guida per lo staff).
- `src/utils/timelineOpen.ts`: tocco → `exam-detail` (dall'appuntamento in cache o costruito dalla tappa) o `lesson-detail`
  (allievo, solo se la guida è in cache); staff → `manage-lesson-details` via `openDetails` della scheda. Sempre foglio
  sopra foglio, mai push né zoom. Rotte `exam-detail`/`lesson-detail` riesportate in notes e settings.
- `src/components/timeline/TimelineEntry.tsx`: `TimelineHomeSection` (sezione «Il tuo percorso →» col filo),
  `TimelineRowEntry` (riga-card; icona = la tappa citata, «Ultima tappa: …» / «Prossima tappa: …»), `useOpenTimeline`.

## Ingressi
| Dove | Cosa |
|---|---|
| Home in attesa (`AllievoAwaitingScreen`) | sezione col filo al posto delle 4 righe fisse |
| Home teoria (`AllievoTheoryHomeScreen`) | riga-card dopo «Allenati» (ultima tappa: l'esame sta nella card in cima) |
| Home pratica (`PracticeHome`) | sezione col filo SEMPRE, dopo «Prossime guide» (Home mezza vuota: sale sotto il momento) |
| Home patentato (`AllievoLicensedScreen`) | filo delle ultime tre; «Esci dall'app» in fondo allo schermo (`HomeFrame fill`) |
| Profilo (`SettingsScreen`, solo allievi) | riga-card sotto la card, prossima tappa |
| Dettaglio allievo staff (`StudentNotesDetailScreen`) | sezione «Tappe» (ultima, prossima, traguardo) + «Mostra tutte le tappe»; sostituisce la riga-card dell'esame. Da Road/Agenda «drive» anteprima senza tocchi |
| Tab Guide | invariata |

## Card dell'esame in Home (27/12/2026)
- Scelta di Tiziano dopo quattro giri (ruota in Home bocciata e salvata in `.hiro-backup/timeline-005/ruota-home.patch`;
  card a tinta piena, icona che esce dal bordo e foto piena scartate): `src/components/exam/ExamHeroCard.tsx`, «Foto 2».
  Foto realistica alta 136, specchiata (soggetto a destra), velo scuro da sinistra, testo bianco a sinistra: titolo
  22/600, «Giovedì 14 gennaio · 09:30» 15/400, luogo 15/400 al 88%. Niente CTA né pillole.
- Foto generate su Gemini, senza scritte (prompt e grezzi in `.hiro-backup/timeline-005/gemini/`):
  `assets/vita/esame-teoria-foto.jpg` (aula d'esame) e `assets/vita/esame-guida-foto.jpg` (Panda della scuola guida;
  inquadratura larga 150% così l'auto sta nel terzo destro e non passa mai sotto il testo).
- Dove: Home teoria al posto della vecchia card esame (con `nextTheoryExam`); Home pratica quando la principale è
  l'esame (`model.primary.kind === 'exam'`, campi `startsAt`/`timeTbd` aggiunti a `PrimaryCard`). Il tocco apre il
  foglio del percorso se c'è una timeline (`useHasTimeline`), altrimenti il dettaglio dell'esame.
- Ordine (mai riga-card simili attaccate): nella Home teoria «Simulazione d'esame» è una riga a sé dopo «Comincia a
  studiare»; nella Home pratica sotto la card c'è «Prossime guide», poi la sezione «Il tuo percorso».

## Icona dell'esame di guida
- Un concetto, un'icona (Tiziano 27/12/2026): l'esame di GUIDA ha `VITA_ART.esameGuida` (`assets/vita/esame-guida`,
  strada d'esame con la 500 bianca e i coni, Gemini; spenta `assets/timeline/esame-guida-spento.png`, grigio al 44,7%
  come le altre). La postazione `VITA_ART.esame` resta solo all'esame di teoria e alla simulazione.
- Usata in: tappa `driving_exam` della timeline (Home, foglio, Tappe dello staff), sala d'attesa (passo «Patente»),
  notifiche d'esame di guida (anche le vecchie senza `examKind`), card del prossimo esame nella lista allievi
  dell'istruttore, riga esame del dettaglio allievo (secondo il tipo), «Guida appena finita» di Road con esame.
- Il PNG è ritagliato alle proporzioni dell'oggetto (largo e basso, 1,24:1). Per riempire il posto quanto il volante
  si allarga con `iconFit` (`src/components/v2/iconFit.ts`): in `RowCard` fino a 52 × 40 nel riquadro da 64 (che non
  cambia), nelle notifiche 40 × 34, nella sala d'attesa 50 × 44, in «Guida appena finita» 136 × 112.
- Restano con la postazione le voci generiche «Esame» dell'Agenda (`add-action`, `createKinds`: il tipo si sceglie
  dopo) e «Prima la teoria» della Home pratica.

## Note
- `RowCard muted`: titolo grigio per le tappe future senza data (icona spenta la passa chi chiama).
- Catture del 27/12 col bundle di produzione e dati finti: `~/Developer/reglo/.hiro-backup/timeline-005/catture/`.
