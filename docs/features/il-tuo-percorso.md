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
- `src/components/v2/TimelineWheel.tsx` (fase 8, 27/12): la RUOTA della Home. Le stesse righe del foglio (`TimelineRowView`),
  senza mesi, altezza fissa 168; la card corrente protagonista, prima e dopo a scala 0,84 con lo stesso spazio fra le card del
  foglio (mai attaccate), solo un accenno dentro la dissolvenza di 44 sopra e sotto. Mai attaccata a una riga-card della stessa forma (Tiziano 27/12): teoria = la
  «Simulazione d'esame» scende dopo «Comincia a studiare»; pratica con esame = il blocco fascicolo scende dopo «Prossime guide».
  Il filo lo disegna la ruota (`Spine`), le righe senza i loro pezzi. Gesto RNGH `Pan` a attivazione manuale + `Tap`
  (Exclusive), tutto sul thread UI: trascinamento a scatti di una tappa (molla), sulla prima/ultima verso fuori il gesto
  fallisce e scorre la Home; il tocco apre il foglio. Haptic di selezione a ogni tappa.
- `src/components/timeline/TimelineEntry.tsx`: `TimelineHomeSection` (sezione «Il tuo percorso →» con la ruota), `useHasTimeline`,
  `TimelineRowEntry` (riga-card; icona = la tappa citata, «Ultima tappa: …» / «Prossima tappa: …»), `useOpenTimeline`.

## Ingressi
| Dove | Cosa |
|---|---|
| Home in attesa (`AllievoAwaitingScreen`) | sezione con la ruota al posto delle 4 righe fisse |
| Home teoria (`AllievoTheoryHomeScreen`) | esame fissato + timeline: la ruota AL POSTO della card esame, poi «Comincia a studiare», poi «Simulazione d'esame»; senza esame: riga-card dopo «Allenati» |
| Home pratica (`PracticeHome`) | card `exam` + timeline: la ruota in cima al posto della card esame (fascicolo dopo «Prossime guide»); altrimenti la ruota dopo «Prossime guide» |
| Home patentato (`AllievoLicensedScreen`) | ruota ferma sull'ultima tappa; «Esci dall'app» in fondo allo schermo (`HomeFrame fill`) |
| Profilo (`SettingsScreen`, solo allievi) | riga-card sotto la card, prossima tappa |
| Dettaglio allievo staff (`StudentNotesDetailScreen`) | sezione «Tappe» (ultima, prossima, traguardo) + «Mostra tutte le tappe»; sostituisce la riga-card dell'esame. Da Road/Agenda «drive» anteprima senza tocchi |
| Tab Guide | invariata |

## Note
- `RowCard muted`: titolo grigio per le tappe future senza data (icona spenta la passa chi chiama).
- Catture del 27/12 col bundle di produzione e dati finti: `~/Developer/reglo/.hiro-backup/timeline-005/catture/`.
