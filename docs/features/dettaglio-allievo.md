# Dettaglio allievo (foglio istruttore / titolare)

## Un solo elenco guide, un solo foglio «Guida» (REG-825, 2/12/2026)

Stesso principio della web dopo REG-823/824. Anteprime approvate in `/tmp/hiro-anteprime/reg-825/` (non restano nel repo).

- **Riga guida in sola lettura** (`LessonHistoryRow`): data · ora · durata; istruttore · veicolo · tipo su una riga; una terza riga grigia con ciò che c'è dentro (km ed errori di Road, «pagellino 4,2», inizio della nota fra «»); in nero solo ciò che c'è da fare («Da pagare», «Presenza da segnare», «Esito da registrare»). Una guida in pari non dice niente; l'assenza resta «Allievo assente» in rosso. Niente matita, niente pagellino apribile, niente chip Road, niente «Registra esito» nella riga. **Il tocco apre il foglio «Guida».** `lessonNeedsPresence` (stesso file) = `pending_review` oppure guida singola finita senza esito.
- **Foglio «Guida»** = `manage-lesson-details` seminato con `guide` (`lessonDetailsStore`): titolo data e ora, poi nell'ordine riga «Percorso Road» (→ `road-percorso`), pagellino (riga chiusa «Da compilare · N voci» se non ha voti, aperto se ne ha), «Presenza» (`PresenceSwitch`), «Pagamento», «Nota», «Tipo di guida» a caselle piccole, CTA «Salva».
  - **Presenza e pagamento scrivono subito** (spinner sul controllo, UI solo sulla risposta del BE, `onChanged` fa ricaricare la scheda). **Nota e tipo** restano con «Salva» (spento finché non cambia niente). Il pagellino si salva da solo come prima (REG-727), appena la presenza è «Presente».
  - «Pagamento»: da pagare = CTA nera compatta «Segna pagata»; pagata = «Pagata il 2 dic», chi l'ha segnata, «Storico» (solo con almeno 2 eventi, si apre nel foglio) e «Segna da pagare». Predicati di `lessonPayments.ts`, come il registro. Compare solo se la guida è da pagare, pagata o a credito.
  - Esami: riga «Esito» con «Registra esito» (`recordOutcome` della scheda; `lessonDetailsStore.patchExam` aggiorna il foglio aperto).
  - Tutto ciò che sta sopra la nota si chiude mentre si scrive (l'altezza si misura sul contenuto, non sul guscio animato).
- **Senza `guide`** lo stesso foglio è «Dettagli guida» dell'agenda (pagellino, nota, tipo): presenza e pagamento lì non ci sono, la presenza resta nei bottoni di «Gestisci guida».
- **`PresenceSwitch`** (`src/components/PresenceSwitch.tsx`): IL selettore della presenza, incassato, verde tenue su «Presente» e rosa tenue su «Assente» (`PRESENCE_TONE`, stessi valori della web). Usato anche dai partecipanti delle guide di gruppo (`compact`).
- **Selettori trascinabili** (Tiziano 2/12/2026): `ClaySegmented` è IL selettore a più opzioni dell'app e si trascina come il segmentato di iOS (Gesture Handler + Reanimated sul thread UI, scatto 200 ms senza rimbalzo, haptic a ogni cambio di voce, `onChange` solo al rilascio; il tocco resta; il gesto parte solo in orizzontale). `PresenceSwitch` è lo stesso componente con le tinte (`tone`), lo stato senza scelta (`value: null`) e `deferred` + `busy` (la scelta vale sulla risposta del BE: cursore attenuato con lo spinner, torna indietro se la scrittura fallisce). Un selettore nuovo si fa con `ClaySegmented`, mai a mano. `NativeSegmented` e `PaymentsFilterSegmented` su iOS sono il segmentato di sistema; altrove ripiegano su `ClaySegmented`.
- **Card Road compatta** al posto della riga «Road»: miniatura dell'ultimo percorso (`RouteThumb`), tre numeri, «Dove sbaglia» in una riga (i primi tre punti non superati). Apre lo stesso foglio «Road di …», che **tiene «Le sue guide»** (decisione di Tiziano).
- **Parole**: «Presenza da segnare» al posto di «Da confermare» e «Presente» al posto di «Completata» nella testata di «Gestisci guida» e nel registro Pagamenti. I riquadri dell'agenda (`timelineStatusConfig`, `lessonBadge`) non sono stati toccati.
- Tolti: `PaymentHistorySheet`, `paymentHistoryStore`, le rotte `payment-history` (home, notes, road). `RoadHistoryChip` resta nel file ma non è più usato dalla scheda.

Il foglio che si apre toccando un allievo (tab Allievi, agenda). Form sheet nativo alto quanto il contenuto (`FORM_SHEET` + `FormSheet`), scorre da sé solo se supera lo schermo. CTA fissa in fondo: chiama + «Scrivi su WhatsApp».

## Ordine delle sezioni (Tiziano, 29/10/2026)

1. **Intestazione**: volto 88 pt, nome, patente in corso («B · Manuale · ha già A2»).
1b. **Esame prenotato** (Road novembre R6, Tiziano 10/11/2026): card nel **viola dell'esame** (`CLAY_EXAM` in `src/theme/clay.ts`, stessi valori della card esame dell'agenda web) subito sotto il nome: «Esame di guida · tra 4 giorni», giorno, ora (o «Orario da definire»), luogo, esaminatori (REG-640). Si prende l'esame **più vicino** tra appuntamenti `type: esame` e date della pratica (`drivingExamAt`/`theoryExamAt`); a parità di giorno vince l'appuntamento. Non è toccabile: il foglio esame vuole tutte le righe del gruppo, che qui non ci sono.
2. **Allievo**: telefono (tocco = chiama), email (tocco = mail), patenti già conseguite, luogo abituale. Skeleton a due righe finché carica.
3. **Da fare**: Pagamenti («N guide da pagare», solo in modalità manuale) + Impostazioni in una lista; **Prossime guide** (solo future, dalla più vicina, max 5 + «Vedi tutte»).
4. **Andamento**: scheda «Percorso» (solo con più percorsi, REG-458), tre numeri (guide fatte · pagellino · ore), pagellino apribile.
5. **Storico guide**: solo guide già svolte (senza le assenze), le **ultime 5** + riga «Vedi tutte (N)».
6. **Non svolte · N** (24/12/2026, stesso criterio del web): assenze (`no_show`) e annullate dall'allievo (`manual_cancel`, da `allAppointments`, stesso percorso mostrato) in una sezione sola, mai sommate allo storico né ai totali («Tutti i percorsi (N)» conta solo svolte e in programma). Ultime 5 + «Mostra tutte (N)». Nella riga l'assenza dice «Allievo assente» in rosso, l'annullata «Annullata dall'allievo» in grigio (non in «Da pagare», che non cambia).

«Vedi tutte» apre il form sheet `lesson-history` (`?kind=past|upcoming|unpaid|missed`): FlatList virtualizzata, righe piatte sullo sfondo, stesse azioni della scheda.

## File

| File | Ruolo |
|------|-------|
| `src/screens/StudentNotesDetailScreen.tsx` | Il foglio: carica tutto all'apertura (`loadData`), divide prossime/storico, tiene handler e stato. Rotte `home/student-detail`, `notes/[studentId]`. |
| `src/components/student/LessonHistoryRow.tsx` | Riga guida in `memo`, in sola lettura (REG-825, vedi sopra): data con ora d'inizio e durata (REG-760), istruttore · veicolo · tipo, riga grigia del contenuto, cose da fare in nero, «Allievo assente» in rosso (REG-785). Usata dalla scheda e dal foglio intero. |
| `src/screens/LessonHistorySheet.tsx` | Foglio «Tutte le guide» (`FormSheet list`). |
| `app/(tabs)/{home,notes}/lesson-history.tsx` | Route, registrata in entrambi gli stack (`FORM_SHEET`). |
| `src/stores/lessonHistoryStore.ts` | Seed del foglio: elenchi + handler. La scheda lo ripubblica a ogni ricarica, così il foglio aperto si aggiorna dopo un salvataggio. |

## Regole

- Fluidità §15 del design system: niente transizioni di layout né `key` che rimontano lo storico; solo dissolvenze 180 ms; nessun fetch al tocco (i dati sono quelli del caricamento).
- Durata nella riga data (REG-760, 20/11/2026): `formatLessonDuration` in `src/utils/date.ts` («45 min», «1 h», «1 h 30»), gemella di quella web in `reglo/lib/autoscuole/lesson-duration.ts`. Niente durata senza `endsAt` (esame da fissare). Scartata la variante con l'intervallo «22:07 – 23:07 · 1 h»: troppo lunga accanto alla matita.
- Allievo assente nella riga (REG-785, 24/11/2026): prima una guida con allievo assente sembrava svolta (Ricca la vedeva solo da web). Data e dettagli più chiari (`ink3`/`ink4`) e sotto glifo `person-remove-outline` + «Allievo assente» in rosso semantico; niente pillola; dissolvenza 240 ms solo se l'assenza arriva a riga montata. Le annullate NON si mostrano nello storico (decisione di Tiziano): `loadData` le toglie da `appointments` (restano in `allAppointments` per i pagamenti).
- Nuove azioni sulle guide vanno nel foglio «Guida» (`manage-lesson-details` + `guide` di `lessonDetailsStore`), non nella riga: la riga resta in sola lettura. La scheda le semina in `openDetails`, passato anche al seed di «Vedi tutte» e al registro Pagamenti (`onOpen`, `onOpenLesson`).
- Data di nascita e altri dati anagrafici non arrivano da `/api/autoscuole/students`: per mostrarli serve prima il backend.

## Luoghi dell'allievo (REG-705, 2026-11-03)
Con «Disponibilità per luogo» accesa sull'autoscuola (`settings.availabilityByLocation`
e almeno 2 luoghi) la riga «Luogo di default» del foglio Impostazioni allievo
diventa **«Luoghi»** (nomi separati da virgola, «Tutti i luoghi» se vuoto) e apre
il form sheet `student-locations` (`src/components/StudentLocationsSheet.tsx`,
seed `src/stores/studentLocationsStore.ts`, route in `home/` e `notes/`, `FORM_SHEET`).
- Scelta multipla con cerchio clay a destra; sotto il nome «Principale» o «Rendi
  principale» (solo sui luoghi scelti), altrimenti l'indirizzo.
- «Salva» solo con modifiche (`dirty` chiede conferma alla chiusura, `busy` blocca
  il gesto): `setStudentLocations` poi, se serve, `setStudentDefaultLocation`.
  La scheda si aggiorna sulla risposta del backend (niente optimistic update).
- API: `regloApi.setStudentLocations` → `PUT /api/autoscuole/students/[id]/locations`;
  `StudentProfile.locationIds`. Spenta la funzione, resta il picker del luogo di default.

## Aperta da Road (Road novembre R5, Tiziano 10/11/2026)

In guida il volto e il nome dell'allievo nel pannello di Road (`app/road/index.tsx`, `road-student`) aprono **questa stessa scheda, completa** (contatti, pagamenti, impostazioni, luoghi, Road, storico), come form sheet sopra la mappa: il GPS è un task in background e la mappa resta montata sotto, quindi la guida continua.

- Rotta: `app/road/allievo.tsx` (re-export di `home/student-detail`).
- **Navigazione**: `RoadController` riporta alla mappa tutto ciò che si apre fuori dallo stack `/road`. Per questo ogni foglio che la scheda apre è registrato **anche** in `app/road/_layout.tsx` (stesse presentazioni della home): `lesson-history`, `manage-lesson-details`, `student-settings`, `student-payments`, `payment-history`, `student-locations`, `select-options(-long)`, `road-allievo`, `road-percorso`, `road-segnalazioni`, `road-map`. Le rotte si costruiscono con `src/utils/studentSheetRoute.ts` (`studentSheetStack(segments)` → `home` | `notes` | `drive` | `road`; `studentSheetHref(stack, name)`), usato da questa scheda, `StudentPaymentsScreen`, `StudentRoadSheet`, `road-percorso` e `openRoadPercorso`. **Un foglio nuovo aperto dalla scheda va registrato anche in `/road`.**
- **Notte**: questi fogli non hanno una variante scura; dentro Road sono avvolti in `dayOnly` (`src/road/daySheet.tsx`, `SheetNightContext` = false) e restano chiari anche quando Road è in notte.

## Disponibilità (REG-802)
Nella lista «Allievo» la riga **Disponibilità** col riassunto per giorno («Lun sera · Mer mattina e pomeriggio · +2») o «Non ancora indicate»; apre il foglio in sola lettura `student-availability` (`StudentAvailabilityStaffSheet`: settimana, giorni con fasce e orari, data della conferma, «Non vincolano le prenotazioni»). I dati arrivano con `loadData` (`regloApi.getStudentAvailability`), nessuna richiesta al tocco; il foglio è registrato negli stack `home`, `notes` e `road`. Vedi [onboarding-allievo.md](onboarding-allievo.md).

## REG-826 — guide con Road riconoscibili e titolo piccolo nella barra (dicembre 2026)

- **Miniatura del percorso nella riga** (`LessonHistoryRow`, scheda e «Vedi tutte»): le guide con un percorso Road hanno a destra, prima della freccia, la miniatura 64 col tracciato, la stessa delle righe dell'allievo (`RouteTile` in `src/components/studentLesson/RouteThumb.tsx`, dal 14/12/2026).
- **Tracciato in SVG, nessuna mappa** (§15): linea nera su un fondo chiaro con un reticolo di strade bianche decorativo (uguale per tutte le miniature, non è la mappa vera), sempre centrata e con lo stesso margine, in dissolvenza (180 ms). Uguale su iOS e Android, niente rete né file su disco. Lo snapshot della mappa è stato scartato: Apple Maps non nasconde i nomi dei luoghi da JS e nella miniatura restavano pezzi di etichette. Il «Percorso Road» nel foglio Guida resta la mappa di `RouteThumb`.
- **«0,0 km»**: se Road è partito ma non c'è un percorso da disegnare (`trackRegion` in `RoadTabParts.tsx` restituisce null: meno di due punti o sotto ~50 m) la riga non mostra né km né miniatura; errori e pagellino restano.
- **Testata con la sola X** (Tiziano 12/12/2026): scorrendo non compare nessun titolo; il `scrollTitle` di REG-826 è stato tolto dal `FormSheet`.

## REG-828 — una sola cosa protagonista nel foglio «Guida», «Da pagare» in cima (dicembre 2026)

- **Foglio «Guida»** (`manage-lesson-details`): sotto il «Percorso Road» c'è un solo protagonista. Guida da pagare (e chi guarda può segnarla) → card col salvadanaio e CTA nera «Segna come pagata». Altrimenti, pagellino da compilare → card con la stella e CTA «Compila il pagellino». Con tutto fatto restano due righe calme: «Pagellino» (media e barrette, la freccia lo apre) e «Pagamento» («Pagata il …», «Segna da pagare» in grigio; un tocco sulla riga apre lo storico di chi ha segnato e quando).
- **Pagellino in un foglio a parte**: `lesson-pagellino` (stack home, notes, road) monta lo stesso componente con `lessonPagellinoStore` e il seme `pagellinoOnly` (solo le voci, come da Road ma senza la coda offline di Road). Si salva da solo come prima; alla chiusura il foglio «Guida» rilegge il riepilogo. Vale anche per «Dettagli guida» dell'agenda.
- **Scheda allievo**: via la riga «Pagamenti» e il foglio Pagamenti (`StudentPaymentsScreen`, `studentPaymentsStore`, `PaymentsFilter`, rotte `student-payments`). Le guide da pagare stanno nella sezione «Da pagare» sopra lo «Storico guide» (le 5 più recenti, poi «Vedi tutte» → `lesson-history?kind=unpaid`), comprese le penali delle annullate tardi; nello storico della scheda non si ripetono. Si segna pagata solo dentro la guida: la casella sulla riga non esiste più.
- **Selettori**: il segmentato nativo «glass» (`NativeSegmented`) è rimosso. Agenda («La mia · Tutti») e Disponibilità (modalità per un istruttore) usano `ClaySegmented`.

## REG-830 — «Salva» unico, guide dei colleghi, storico della presenza (dicembre 2026)

Foglio «Guida» (`app/(tabs)/home/manage-lesson-details.tsx`, aperto dalla scheda con `guide`).

- **Niente scrive al tocco.** Presenza (`esito`), pagamento (`payPending`) e pagellino restano in attesa nel foglio; «Salva» manda tutto con `regloApi.saveLessonSheet` (`PATCH /api/autoscuole/appointments/:id` con `sheet: true`), solo i campi cambiati. «Salva» è spento finché non c'è niente da salvare; uscire con modifiche in attesa chiede conferma (presenza, pagamento e pagellino compresi).
- **Card in evidenza con la sua CTA nera** (come REG-828; Tiziano 3/12: non secondarie). «Segna come pagata» e «Compila il pagellino» restano primarie ma non scrivono: mettono in attesa. Solo «Segna da pagare» è secondario. Segnata pagata, la card scende alla riga «Pagamento · Pagata oggi» e il pagellino NON sale a card (`payPending !== 'paid'`). Cambiare la presenza azzera il pagamento in attesa: dipende da lei.
- **Pagellino.** Il foglio `lesson-pagellino` non scrive: parte dai voti in attesa (`pagellinoOnly.draft`) e con «Fatto» li riporta (`onDone`). Il salvataggio automatico (`useEvaluationAutosave`) resta solo per il pagellino aperto da Road.
- **Guida di un collega.** Il BE risponde 409 con `code: 'OTHER_INSTRUCTOR_CONFIRM'` e il nome dell'istruttore: avviso nativo «Guida di <nome>» / «Questa guida non l'hai fatta tu. Vuoi salvare lo stesso?» («Annulla», «Salva»), poi si rimanda con `confirmOtherInstructor`. È il BE a decidere chi è «un collega»: titolare e titolare-istruttore non vedono l'avviso.
- **Storico.** Sotto «Presenza» c'è sempre «Nome · data» (`lesson.outcomeBy`, `lesson.outcomeAt`); sparisce mentre la si sta cambiando. Assente sulle guide segnate prima del REG-830 o in automatico.
- **Dalla notifica.** La scheda accetta `openLesson=<id guida>` e apre da sé il foglio di quella guida (`src/utils/openEditedLesson.ts`).
- «Dettagli guida» dell'agenda (senza `guide`) salva ancora con `onSaveDetails`; anche lì il pagellino torna dal foglio con «Fatto».


## Pagellino (v2, 12/12/2026)

Una riga «Pagellino» (voto medio a destra, «Da allenare: …» in grigio) apre il foglio `student-pagellino` (`src/screens/StudentPagellinoSheet.tsx`, seed `src/stores/studentPagellinoStore.ts`, rotte in home, notes e road). Il foglio: voto grande, «Livelli delle voci» a barre, voci dalla più debole con barra, data dell'ultimo voto e fino a 3 voti precedenti (`studentEvaluationHistory` in `src/utils/evaluationSheet.ts`). Nessuna icona sulle voci: le voci sono dell'autoscuola, senza chiave stabile.

## Foglio «Guida» v2 (12/12/2026, proposta A approvata)

Modellato sul dettaglio di una prenotazione in Viaggi di Airbnb (form sheet, niente copertina):
- testa: giorno corto 25/600 («Mer 4 nov», `formatShortDay`), sotto orario e durata 16 grigio (`formatTimeRange`), poi la riga di stato (stato in grigio, in nero 600 solo ciò che è da fare);
- riquadro grigio a due colonne Istruttore / Veicolo (`InfoPair`, v2); card «Percorso Road» con la miniatura SVG;
- righe di dettaglio senza fili: Presenza (segmentato v2 grigio, vuoto finché non si segna), Pagamento → `lesson-payment-history` (stato, «Segna come pagata»/«Segna da pagare», storico), Pagellino → `lesson-pagellino`, Esito (esami), Tipo di guida → `lesson-types`, Nota → `lesson-note`, Altre azioni → `lesson-actions` (foglio d'azione: Sposta → `reschedule-lesson`, Elimina → `cancel-fault` o conferma nativa);
- niente scrive al tocco (REG-830): i fogli riportano il valore e «Salva» compare in fondo solo alla prima modifica.
I fogli `lesson-types`, `lesson-note`, `lesson-actions`, `reschedule-lesson`, `cancel-fault` sono registrati negli stack home, notes e road (seed in `src/stores/guideSheetsStore.ts`, `rescheduleStore`, `cancelFaultStore`).
