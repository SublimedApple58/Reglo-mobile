# Guide di gruppo (Group lessons) — mobile

## What it does
Mobile side of the **Guide di gruppo** module (1 istruttore + 1 veicolo + fino a 3 o 4 allievi, 3–4h). Optional module, gated on `settings.groupLessonsEnabled` (backend `CompanyService.limits`). Istruttore/titolare creano e gestiscono le guide di gruppo dall'agenda; l'allievo riceve un invito e si iscrive.

## Accent / design

> **REG-639 clay (29/10/2026) — agenda istruttore oggi.** Nella griglia
> settimanale (`WeeklyAgendaView`, unica vista dell'Agenda) la guida di gruppo è
> **un solo blocco a fondo pastello pieno verde foglia** (`#2FA36B` ammorbidito,
> `GROUP_LOOK` in `src/utils/agendaLook.ts`), senza bordo né barretta, con
> ombra morbida nella stessa tinta; i gruppi **moto** sono **ambra pastello**
> (`#F5A524`, `GROUP_MOTO_LOOK`). Testo scuro: posti «N/capienza», orario e nomi
> quando c'è spazio. **Niente icona** (le Fluent sono state eliminate), niente teal
> saturo, niente pallini posti in agenda. Tap → `manage-group-lesson`, ora
> `FORM_SHEET` + `<FormSheet>` come `manage-group-lesson-participants` e
> `create-group-lesson`. Lato allievo l'icona «persone» è la nuova AI
> `assets/icons3d-ai/persone.png` (`AllievoHomeScreen`,
> `GroupLessonInvitesScreen`). Il resto della sezione descrive il look
> precedente (teal/arancio, `DayItinerary`), dove non contraddetto.

Card gemella dell'esame ma con **accento teal/emerald** (icona 3D Fluent `fluent-people.png`, eliminata il 28/10):
- surface `#ECFDF5`, ombra `#10B981`, label/icona `#0F766E`/`#047857`, indicatore posti (quadratini pieni/vuoti).
- Esame = viola, Guida singola = navy, **Guida di gruppo = teal**. Mono-navy per tutto il resto.
- Preview design approvata: `plans/frontend/010-group-lessons-preview.html` (+ `.png`).

## Key files
- **Tipi** `src/types/regloApi.ts`: `GroupLesson`, `GroupLessonInvite`, `GroupLessonParticipant`, `GroupLessonInvitee`, `CreateGroupLessonInput`; `AutoscuolaAppointment.groupLessonId`; `AutoscuolaStudent.groupLessonsOptIn`; `AutoscuolaSettings.groupLessonsEnabled`.
- **Service** `src/services/regloApi.ts`: `getGroupLessons`, `getGroupLesson` (single, GET `/api/autoscuole/group-lessons/{id}`), `createGroupLesson`, `updateGroupLesson` (PATCH same URL — startsAt/endsAt/instructorId/vehicleId applies to all; notes container-only), `cancelGroupLesson`, `add/removeGroupLessonParticipant`, `inviteToGroupLesson`, `getEligibleGroupLessonInvitees`, `getGroupLessonInvites`, `respondGroupLessonInvite`, `updateStudentGroupLessonOptIn`.
- **Agenda (rendering)**:
  - `src/utils/weeklyAgenda.ts` — `DayGroupLessonGroup` + `groupLessonGroups` (participant appts `type==='group_lesson'` grouped by `groupLessonId`; capacity dalla riga (`groupLessonCapacity`, fallback `GROUP_LESSON_CAPACITY=3`)), `'group'` density segment, count in `daySummary`/`weekTotals`.
  - `src/components/DayItinerary.tsx` — `groupCard` (teal, Fluent people icon, seats indicator) + `onOpenGroupLesson`.
  - `src/components/WeeklyOverview.tsx` — `segGroup` (`#10B981`).
  - `src/stores/dayDetailStore.ts` + `app/(tabs)/home/day-detail.tsx` — `onOpenGroupLesson`.
  - `src/screens/IstruttoreHomeScreen.tsx` — `timelineStatusConfig` teal "GRUPPO" badge for `type==='group_lesson'`; `openGroupLessonManage(groupLessonId)` loads the instructor+vehicle lists then seeds `groupLessonManageStore` and pushes the `manage-group-lesson` page sheet; wired from **both** the day-detail card (`onOpenGroupLesson`) and the hour-grid card (`openLessonDrawer` short-circuits when `type==='group_lesson' && groupLessonId`); `openCreateGroupLesson`; FAB → add-action row "Guida di gruppo" (gated on `settings.groupLessonsEnabled`).
- **Gestione istruttore** (NEW): "Gestisci guida di gruppo" page sheet, design piatto clonato da `manage-lesson` (overline + titolo + meta + state-pill teal · ring centrale teal `posti/capienza` label "POSTI" · righe piatte Istruttore/Veicolo · toolbar flottante).
  - `app/(tabs)/home/manage-group-lesson.tsx` (route `presentation:'modal'` page sheet) — carica il detail via `getGroupLesson`, auto-save su selezione istruttore/veicolo (`updateGroupLesson`, vale per tutti), CTA 3D "Partecipanti" → roster sheet, **Sposta** = foglio `reschedule-lesson` condiviso (piano 022, vedi sotto) + cestino (`cancelGroupLesson`, conferma `Alert`). Niente "Luogo" (non gestito per i gruppi lato web). **La riga "Note" contenitore è stata rimossa (2026-06-16)**: le note sono ora **per-allievo** nel roster.
  - `app/(tabs)/home/manage-group-lesson-participants.tsx` (route `formSheet` content-hugging, X no-grabber, no ScrollView) — roster: ogni riga allievo è **tappabile per la nota per-allievo** (sotto il nome: anteprima nota o "Aggiungi nota" come cue teal) → `notesEditorStore` → `edit-notes` → `updateAppointmentDetails(appointmentId, {notes})` → ricarica `getGroupLesson`; rimozione con **✕ grigia discreta** (`removeGroupLessonParticipant`); riga "Aggiungi allievo" → picker idonei (`getEligibleGroupLessonInvitees` → `select-options` → `addGroupLessonParticipant`), **con la ricerca per nome quando gli idonei sono più di 8** (REG-617: su un’autoscuola vera sono qualche centinaio — vedi `design-system.md` §7.6, `emptyLabel: "Nessun allievo trovato"`); bottone "Invita allievi idonei · N posti" (`inviteToGroupLesson`), che ora conferma con **"Invito inviato a N allievi"** — un `Alert` e non un toast, perché questo è un form sheet e un toast ancorato alla safe area della finestra resterebbe a mezz’aria. `GroupLessonParticipant.notes` arriva da `getGroupLesson`.
  - Store: `src/stores/groupLessonManageStore.ts` (seed: groupLessonId + instructors + vehicles + vehiclesEnabled + onChanged/onClosed) e `src/stores/groupLessonParticipantsStore.ts` (seed: groupLessonId + lesson + onChanged). Riusa i picker esistenti `manage-lesson-instructor` (istruttore), `select-options` (veicolo/durata/aggiungi-allievo), `select-date` (data), `time-picker` (ora).
- **Creazione** `src/screens/CreateGroupLessonScreen.tsx` + route `app/(tabs)/home/create-group-lesson.tsx` (formSheet) + `src/stores/groupLessonSheetStore.ts`. Reuses `select-date`, `time-picker`, `select-options` (durata/veicolo/istruttore), `select-exam-students` (multi-select allievi). Allievi pre-inseribili = opted-in + license-compatibile col veicolo scelto. Toggle "Apri i posti agli inviti" → `inviteToGroupLesson` dopo la create.
- **Opt-in allievo** `src/screens/StudentNotesDetailScreen.tsx` — toggle "Guide di gruppo" (mostrato se `groupLessonsEnabled`) → `updateStudentGroupLessonOptIn`. Standalone (fuori dalla flip-card per non confliggere col gesto).
- **Invito allievo** `src/screens/GroupLessonInvitesScreen.tsx` + route `app/(tabs)/home/group-lesson-invites.tsx` (solo STUDENT), aperta dalla Home e dalla notifica `group_lesson_invite`. Dal 17/12/2026 (piano 016 fase 8, regola in design-system §3.7):
  - `PushPage` «Guide di gruppo»; copertina con l'illustrazione «persone» una sola volta accanto al conto («3 guide con posti liberi», «Per ora non puoi prenderli»: `invitesLead`).
  - Una card per guida, copia della card «Upcoming availability» delle Esperienze Airbnb: bianca con ombra morbida, raggio 28, centrata; giorno, orario, «Ultimo posto» / «N posti liberi», nuvola di cerchi (`SeatCloud` in `src/screens/groupInviteShared.tsx`: volto dell'istruttore, posti presi grigi pieni, liberi tratteggiati). Card in `memo`, tocco `PressableScale` 0,98.
  - Tocco → form sheet `src/screens/GroupInviteSheet.tsx` (rotta `app/(tabs)/home/group-invite.tsx`, FORM_SHEET adattivo): nuvola, giorno e orario protagonisti, posti, istruttore (foto o iniziali) e auto/moto in righe, CTA lime «Prendi il posto» e «Non mi interessa» → `respondGroupLessonInvite` (la `respond` della lista, passata con `setGroupInviteSheet`); il foglio si chiude solo se il server risponde bene, la lista toglie la guida e mostra il toast («Ci sei! Ti abbiamo iscritto alla guida.» / «Va bene, non te la riproponiamo.»). «Non mi interessa» è definitivo: il server nasconde quella guida a quell'allievo.
  - Guida che l'allievo non può prendere (`bookable === false`): card spenta con la frase del server; nel foglio la frase al posto delle CTA.
  - Foto dell'istruttore: l'invito ha solo il nome, l'id si ricava da `getInstructors()` (fix backend consigliato: `instructorId` nell'invito).
  - Caricamento con `SkInvite` (copertina + card); vuoto = `EmptyState` «Nessun posto libero, per ora»; tirare giù ricarica.
- **CTA home allievo** `src/screens/AllievoHomeScreen.tsx` — riga-CTA "Guide di gruppo" (gemella di "Scambi", icona Fluent people, badge **teal** = conteggio inviti via `getGroupLessonInvites`), tap → `home/group-lesson-invites`. Gated su `groupLessonsEligible = settings.groupLessonsEnabled && selectedStudent.groupLessonsOptIn` (solo allievi abilitati e opt-in).
- **Guide di gruppo ISCRITTE — card home allievo + ritiro** (NEW, 2026-06-10):
  - **Regola (dal 2026-11-13, segnalazione Robatto): la «Prossima guida» della home allievo include anche le guide di gruppo.** `AllievoHomeScreen.tsx` unisce `upcoming` (singole, senza esami) e `upcomingGroupLessons` in `allUpcoming`, in ordine di inizio: `nextLesson = allUpcoming[0]`. Da `allUpcoming` vengono anche la lista «Le tue guide» (`allUpcoming.slice(1, 4)`), il link «Tutte» (`allUpcoming.length > 1`), la frase sotto il nome, la card compatta sotto l'esame e la vista Tutte le guide. Se la prossima è di gruppo la card dice «Guida di gruppo», senza iniziali. Il tocco passa da `openAnyLessonDetail`, che apre `group-lesson-detail` per le guide di gruppo e `lesson-detail` per le singole. Prima `nextLesson` guardava solo `upcoming`: chi aveva solo posti di gruppo (le moto di Robatto) leggeva «Nessuna guida in programma» con la guida di gruppo subito sotto.
  - *(Storico 2026-06-10, superato dalla regola sopra per la prossima guida)* `AllievoHomeScreen.tsx` — gli appuntamenti `type==='group_lesson'` erano **esclusi** dall'hero/mini (`upcoming`) e mostrati in una **sezione teal dedicata** (`upcomingGroupLessons`): card full-width modellata sulla card guida-di-gruppo dell'agenda istruttore (`#ECFDF5`, label `#0F766E`, **pallini posti** `#10B981`/vuoti `#BDEAD6`, time-forward). I posti (`filled/capacity`) sono caricati per id via `getGroupLesson` (poche guide → `groupSeats` state); senza dati la card va senza pallini. Tap → `openGroupLessonDetail` semina `groupLessonStudentStore` e pusha `home/group-lesson-detail`.
  - `app/(tabs)/home/group-lesson-detail.tsx` (route **`presentation:'formSheet'` content-hugging** — `fitToContents`, no grabber, no ScrollView, root senza `flex:1`) + `src/stores/groupLessonStudentStore.ts` — **sheet allievo**, stile clonato dal "Gestisci guida" istruttore ma **minimale**: kicker teal "Guida di gruppo" + **orario in risalto** (`heroClock` 30px) + giorno/durata. Posti come **pallini grandi anonimi** (niente nomi degli altri allievi — `getGroupLesson` è student-safe), righe piatte Istruttore/Veicolo sola lettura, bottone "Ritira iscrizione" in fondo al flusso. **Niente** banner crediti, **niente** state-pill posti, **niente** banda arancione (richiesta utente: meno colore). **Skeleton fedele a dissolvenza**: ogni campo dinamico (orario, giorno, pallini posti, nomi istruttore/veicolo) è un `Slot` ad **altezza fissa** che mostra uno `SkeletonBlock` shimmer finché i dati non arrivano, poi fa **cross-fade** (`FadeIn`) del valore — altezza stabile → niente salto del detent, comparsa morbida. CTA "Ritira iscrizione" (destructive) → conferma `Alert` con **avviso penale** se entro il `penaltyCutoffHoursPreset` → `regloApi.withdrawFromGroupLesson(groupLessonId)` → `onChanged` (invalida le query) + `router.back()`.
  - `regloApi.withdrawFromGroupLesson(groupLessonId)` → `POST /api/autoscuole/group-lessons/{id}/withdraw`.
- **Notifiche** `src/types/notifications.ts` (kind `group_lesson_invite`), `src/screens/NotificationInboxScreen.tsx` (title/subtitle — icona `people-outline` e theme teal tolti col clay del 28/10; tap → `home/group-lesson-invites`). Recovery dal BE `/api/autoscuole/notifications`.

## Pagamento
La guida di gruppo **non scala crediti**: ogni partecipante ha un appointment "da pagare" (`paymentRequired`, `paymentStatus="pending"`, `manualPaymentStatus="unpaid"`) al **prezzo di una guida normale** (`lessonPrice60`, nessun prezzo dedicato). La gestione del pagamento è **solo backend/web** (il titolare addebita/archivia): l'app mobile **non mostra più** pagamenti né importi all'allievo (pagamenti in-app rimossi).

**Ritiro / rimozione (decisione A, 2026-06-10)**: si riusa la logica delle guide normali (lato backend). Ritiro/rimozione **prima del cutoff** = posto liberato senza addebito; **dopo il cutoff o a guida avvenuta** = resta "da pagare" e finisce nelle *cancellazioni tardive* (il titolare addebita/archivia). Il posto liberato fa **re-broadcast** dell'invito; il ritiro dell'allievo notifica l'istruttore. Dettagli backend: `reglo/docs/features/group-lessons.md`.

## Note / limiti noti
- *(Storico pre-REG-638/639; oggi vedi «Accent / design» sopra: un blocco per gruppo nella griglia settimanale, raggruppato per `groupLessonId`.)* Sia la vista **giornaliera** (hour-grid, `IstruttoreHomeScreen` `timelineItems`/`renderRow` kind `groupLesson`) sia la **settimanale** (day-detail sheet) collassano i partecipanti in **una sola card** per guida (teal, icona 3D Fluent people, **niente nome allievo**, pallini posti `count/capacity`, card più grande di una guida normale). Tap → "Gestisci guida di gruppo" page sheet.
- Le guide di gruppo **vuote** (0 partecipanti) ora compaiono anche in agenda: il bootstrap backend (`getAutoscuolaAgendaBootstrapAction`) sintetizza una riga `gl-empty:<glId>` (fonte unica web+mobile); `weeklyAgenda.ts` e `IstruttoreHomeScreen.timelineItems` escludono le righe `gl-empty:` dal conteggio (mostrano `0/3`). Così sono gestibili/annullabili anche senza iscritti.
- **Capienza configurabile 3 o 4** (2026-06-12): riga "Capienza" nel form di creazione e nella sheet di gestione (auto-save, il BE rifiuta sotto gli iscritti attuali). Le card agenda (giorno/settimana/griglia) leggono la capienza reale dall'annotazione BE `groupLessonCapacity` sulle righe (fallback 3); le UI allievo (inviti, card home, detail sheet) erano già dinamiche su `capacity` dal payload.

## Note / limiti noti (segue)
- **Creazione nel passato con conferma** (2026-07-15): `CreateGroupLessonScreen.openDatePicker` usa `allowPast: true` (+ `monthsBack: 3`) → giorni passati selezionabili; `handleCreate` mostra un `Alert.alert` nativo ("Annulla"/"Crea comunque", helper inline `confirmedPast`) se lo start è nel passato. Il BE non blocca le guide di gruppo passate, quindi nessun flag viene inviato. Gemello del flusso guide autonome (`BookingForm`, vedi `quick-book.md`).

## Connected features
- Backend `reglo/docs/features/group-lessons.md`, `vehicles` (patenti → filtro invitabili), `notifications` (kind nuovo), pagamenti.

## Capienza libera + turni moto + colore arancio (2026-07-06)

- **Capienza libera 1–12 per entrambi i tipi** (prima 3/4, e per moto = flotta): picker 1–12 in `CreateGroupLessonScreen` (riga Capienza ora visibile anche per moto) e in `manage-group-lesson.tsx` (opzioni sotto gli iscritti marcate non disponibili); il fleet picker non forza più `capacity: values.length`.
- **Turni moto**: gli allievi possono superare le moto in flotta — eligibilità = solo gerarchia (una moto in flotta che serva il percorso), assegnazione best-effort. Partecipante senza moto → roster "Moto a rotazione" (`manage-group-lesson-participants.tsx`), detail allievo "A rotazione con il gruppo" (`group-lesson-detail.tsx`).
- **Colore arancio guide moto** (stesso stile del teal): bg `#FFF4EA`, ombra/accento `#F97316`, testo `#C2410C`, posto libero `#FCD9B8`. Il BE annota `groupLessonKind` sulle righe agenda (tipo in `types/regloApi.ts`). Superfici: `DayItinerary` (groupCardMoto), `WeeklyAgendaView` (`GROUP_MOTO_LOOK`, label "Gruppo moto"), timeline `IstruttoreHomeScreen` (glKind), sezione guide di gruppo in `AllievoHomeScreen` (kind da `getGroupLesson`).

## Moto group lessons (kind="moto", 2026-06-25)
A second flavour: a **fleet of motos** + **one shared follow car**; each participant rides their **own** moto (mixed A1/A2/A allowed) — the moto is **auto-assigned** by the backend on enrol. (Dal 2026-07-06 l'eligibilità è gerarchia-only e l'assegnazione best-effort — vedi sezione sopra.)
- **Types** (`src/types/regloApi.ts`): `GroupLesson.kind/followVehicleId/followVehicleName/fleet`, `GroupLessonParticipant.vehicleName/licenseCategory`, `CreateGroupLessonInput.kind/vehicleIds/followVehicleId`.
- **Create** (`CreateGroupLessonScreen`): Standard/Moto segmented toggle; moto → multi-picker "Moto della guida" (fleet) + "Auto al seguito" picker **sempre facoltativo (2026-07-06)**: se le regole la richiedono, il BE la assegna automaticamente alla prima iscrizione (placeholder "Automatica alla 1ª iscrizione").
- **Manage (mobile) — moto-aware (2026-06-26):** `manage-group-lesson.tsx` branches on `lesson.kind === 'moto'`: title "**Guida di gruppo moto**"; the single editable "Veicolo" row (which showed "Nessun veicolo" for moto, since the container `vehicleId` is null) is replaced by **"Moto della guida"** (fleet — multi-picker over moto vehicles → `updateGroupLesson({vehicleIds, capacity: n})`, capacity follows fleet size) + **"Auto al seguito"** (single picker over category-B cars, "Nessuna" clears → `updateGroupLesson({followVehicleId})`). The generic 3/4 capacity row is hidden for moto (implicit = fleet size). Reads `lesson.fleet` + `followVehicleName` from `getGroupLesson`. The participants roster (`manage-group-lesson-participants.tsx`) shows under each student the **license they're pursuing** ("Patente A2", from `participants[].licenseCategory` = assigned vehicle category) + the assigned moto for moto groups.
- **Student view — moto-aware (2026-06-26):** the enrolled student never sees a shared lesson vehicle (there is none — it's a fleet). `group-lesson-detail.tsx` now branches on `lesson.kind === 'moto'`: kicker "**Guida di gruppo moto**", vehicle row relabelled "**La tua moto**" showing the self participant's assigned moto (`participants.find(p => !!p.studentId).vehicleName`, fallback "Da assegnare" since it's assigned at enrol), plus an "**Auto al seguito**" row from `followVehicleName`. The invites list (`GroupLessonInvitesScreen`) shows "**Ti verrà assegnata una moto**" (`bicycle-outline`) for `kind === 'moto'` instead of a vehicle name — requires the backend `getGroupLessonInvites` to expose `kind` (added in `reglo/lib/actions/autoscuole-availability.actions.ts`; mirrored on `GroupLessonInvite.kind`). See `student-moto-experience.md`.

## Tipo guida moto birilli/strada (REG-406, 2026-08-27)
Le guide di gruppo **moto** (`kind="moto"`) hanno ora il **tipo guida moto** (birilli/strada), condiviso da tutta la guida (container `AutoscuolaGroupLesson.motoLessonType`, backend già in prod). Stessa UX delle guide moto individuali (REG-399): **selettore in creazione** (`CreateGroupLessonScreen`, Row → picker in modalità Moto → `createGroupLesson({motoLessonType})`), **riga read-only in gestione** (`manage-group-lesson.tsx`, branch moto), **badge chip in agenda** sulla card gruppo-moto (`DayItinerary`, da `weeklyAgenda.DayGroupLessonGroup.motoLessonType` ← `appt.groupLessonMotoType`). Il tipo si sceglie solo in creazione su mobile; l'edit vive sul web. Tipi: `GroupLesson.motoLessonType`, `CreateGroupLessonInput.motoLessonType`, `AutoscuolaAppointment.groupLessonMotoType`. Doc completa: [moto-lesson-type.md](moto-lesson-type.md). ⚠️ Badge su `IstruttoreHomeScreen` (hour-grid) e `WeeklyAgendaView` = follow-up dopo OK design.

### Visibilità lato ALLIEVO (segnalazione Robatto, 2026-09-02)
Prima l'allievo NON vedeva birilli/strada (solo istruttore/back-office). Ora sì, in tre punti: **inviti** (`GroupLessonInvitesScreen` → `GroupLessonInvite.motoLessonType`, esposto dal BE `getGroupLessonInvites`) per scegliere a quale iscriversi; **dettaglio** guida di gruppo (`app/(tabs)/home/group-lesson-detail.tsx` → `getGroupLesson().motoLessonType`, riga "Tipo guida"); **home** (`AllievoHomeScreen`, card guida prenotata → `AutoscuolaAppointment.groupLessonMotoType`, chip compatto). Icone/etichette da `src/utils/motoLessonType.ts`. **Guide moto INDIVIDUALI** (stesso giro): l'allievo vede birilli/strada in **home** (hero card della prossima guida, chip nel footer) e nel **dettaglio** (`app/(tabs)/home/lesson-detail.tsx`, riga "Tipo guida"). Il BE ha aggiunto `motoLessonType` al `select` del ramo `light` di `getAutoscuolaAppointmentsFiltered` (usato dalla home allievo). Le mini-card restano senza (compatte).

## Card disabilitata per allievo bloccato (REG-421, 2026-08-29)
La lista studente `GroupLessonInvitesScreen` distingue **due** casi (backend REG-419/420):
- **Allievo bloccato** (`bookingBlocked`): la guida **compare ma disabilitata**. Il backend `getGroupLessonInvites` ritorna l'item con **`bookable: false`** (`GroupLessonInvite.bookable?`, additivo — assente ⇒ `true`, retro-compat); la card usa superficie muted (`cardBlocked`) + pill rossa "🔒 Prenotazioni sospese" + nota "Contatta la segreteria", **senza CTA** (niente `respondGroupLessonInvite` → nessun toast d'errore generico al tap).
- **Allievo non-eleggibile moto esatta** (REG-419, setting ON): la guida **non compare** — filtrata lato backend, nessuna modifica mobile.

Backend: `reglo/lib/actions/autoscuole-availability.actions.ts` (`getGroupLessonInvites`, flag `bookable`; `countOnly`/badge resta 0 per i bloccati). Vedi `reglo/docs/features/group-lessons.md`.

## Più istruttori — estetica blocchi in TUTTE le viste (REG-585, 2026-10-02)
Le tre viste agenda dell'istruttore (`more/agenda-view.tsx`: `day` / `week` / `grid`) hanno **renderer diversi**, quindi ogni modifica estetica ai blocchi gruppo/esame va fatta in **tre** posti:

| Vista | Blocchi | File |
|---|---|---|
| Giornaliera | timeline `renderRow` kind `examGroup`/`groupLesson` | `src/screens/IstruttoreHomeScreen.tsx` |
| Settimanale | parole per giorno + **sheet del giorno** | `src/components/WeeklyOverview.tsx` + `src/components/DayItinerary.tsx` |
| Griglia | rettangoli nella griglia oraria | `src/components/WeeklyAgendaView.tsx` |

Allineamento fatto (palette = web app): badge tipo `GRUPPO` / `GRUPPO MOTO` / `ESAME` (pill bordo + fondo tenue + testo in tinta), titoli `#115E59` (gruppo) / `#9A3412` (moto) / `#4C1D95` (esame), gruppo moto `#FFEDD5`, esame in griglia da indaco a **lavanda** (`#F5F0FF` / `#6D28D9`), pallini posto `#0F766E`/`#A7D8CE` (moto `#C2410C`/`#FCD9B8`). Segnale "condivisa": icona catena + `con <collega>` (`src/utils/coInstructors.ts` → `sharedWithNames` + `formatSharedWith`), con i propri panni esclusi via `myInstructorId` (`effectiveInstructorId`, assente per il titolare e per la vista "tutti"). In griglia il nome del collega compare solo se il blocco è alto almeno 52px (una riga da 1h = `ROW_H` 56). **Dal 19/12/2026 (piano 021) i blocchi di gruppo ed esame dell'Agenda NON hanno più la catena in alto a destra** (a Tiziano non piaceva): il collega si vede aprendo il dettaglio.

**Trappole (costate due giri):**
- `WeeklyOverview.DayWords` contava solo guide ed esami → un giorno di **soli gruppi** si leggeva "Libero tutto il giorno". Ora `groupLessonCount` entra nel conteggio e ha la sua parola teal.
- Lo sheet `exam-manage` legge i co-istruttori dal **seed** (`examManageStore`), non dall'API: i seed di vista settimanale e griglia non li passavano → "Altri accompagnatori: Nessuno" aprendo lo stesso esame da là. Ogni `openExamManage` deve passare `coInstructors`.
- Il join dei co-istruttori sta su **ogni riga-allievo** dell'esame, non solo sulla prima: si usa `unionCoInstructors(appts)` (stessa trappola di REG-589 lato web). `DayExamGroup`/`DayGroupLessonGroup` in `src/utils/weeklyAgenda.ts` portano `instructorId`/`instructorName`/`coInstructors` — qualunque campo nuovo sugli appuntamenti va **ri-aggiunto a mano** su questi gruppi.

### Vista griglia: colonne da ~39pt utili (correzione 2026-10-02)
`colW = (screenWidth - 32 - 8 - 3*5) / 6` → **~56pt** per colonna, meno 4 di offset, 10 di padding e 3 di bordo = **~39pt di contenuto**. Lì dentro non ci sta nessuna parola: primo giro i blocchi mostravano "Grup👥" ed "Esam🎓" (l'icona era `position:'absolute'` e si stampava SOPRA il titolo, quindi nemmeno un'ellissi) più "⟲ 09:…" e "Gabrie…" tagliati. Ora il blocco è **icona-first**, in due righe:

```
┌────────────┐
│ 👥 2/3     │  icona tipo + conteggio (la catena «condivisa» tolta il 19/12/2026)
│ 09:00      │  orario (height ≥ 40)
└────────────┘
```

**Stile della card — identico al web e alla giornaliera** (confronto fatto sulle costanti, non a occhio):

| | web `.agenda-card` + blocco griglia | giornaliera mobile `examGroupCard` | griglia mobile `eventCard` |
|---|---|---|---|
| bordo | nessuno (esplicito in `globals.css`: "la separazione è solo STRUTTURALE, niente bordo") | nessuno | ~~`borderWidth: 1.5` saturato~~ → nessuno |
| raggio | `rounded-[8px]` | 22 (card larga quanto lo schermo) | ~~13~~ → **8**, come il web |
| ombra | `0 6px 16px rgba(accento, .22)` | `shadowColor` accento, `.22` / 14 / y5 / elev 4 | ~~`#0D0D16` .10 / 8 / y3 / elev 2~~ → accento, `.22` / 14 / y5 / elev 4 |
| sfondo | `#F5F0FF` / `#ECFDF5` / `#FFEDD5` | idem | idem |
| accento ombra | `rgba(139,92,246 / 16,185,129 / 249,115,22, .22)` | `#8B5CF6` / `#10B981` / `#F97316` | idem, `LOOK.shadow` inline |

Il bordo da 1.5 era la vera differenza percepita: faceva sembrare il blocco un chip ritagliato invece di una card appoggiata. L'unico scostamento voluto è il raggio: 22 su un blocco da 52pt lo trasformerebbe in una pillola, e il **web stesso** sulla griglia usa 8.

**Nomi degli allievi nello spazio che avanza:** un gruppo di 3 ore è alto 168pt e ne usava 38. `EventStudentNames` riempie il resto con i **nomi di battesimo**, una riga da 11pt ciascuno, `slots = floor((height - 40) / 11)`; se non ci stanno tutti l'ultima riga diventa `+N`.

Regole da rispettare in quella vista: **niente testo di tipo** (lo dicono colore + icona), niente `position:'absolute'` sopra il testo, ogni Text `numberOfLines={1}` con `flexShrink` dove compete con un'icona. I gruppi **moto** usano direttamente l'icona di birilli/strada (`MOTO_LESSON_TYPE_ICON`) al posto della pill bianca con la parola, che veniva tagliata. Badge testuali `GRUPPO`/`ESAME` e riga "con &lt;collega&gt;": solo giornaliera e sheet del giorno, dove la larghezza c'è.

**Ombra invisibile in griglia — `overflow: 'hidden'` (2026-10-02).** I valori d'ombra erano giusti ma i blocchi restavano piatti: su iOS RN traduce `overflow: 'hidden'` in `clipsToBounds` → `layer.masksToBounds`, che ritaglia **anche l'ombra** (disegnata fuori dai bounds). Ombra e clipping non possono stare sulla stessa view. Soluzione: guscio esterno con `shadow*` e raggio, `View` interna con `overflow: 'hidden'` + padding (`eventInner` raggio 8, `lessonInner` raggio 13 — il raggio dell'interno deve combaciare con quello del guscio). Valeva anche per i blocchi guida individuali.

**Sheet esame: niente principale = niente sezione (2026-10-02).** `exam-manage.tsx` montava il blocco istruttori dentro `{seed.instructorName ? … : null}`. Un esame può nascere **senza principale** (`instructorId` null) e avere comunque dei co-istruttori: in quel caso spariva tutto il blocco e gli accompagnatori non erano né visibili né modificabili. Non era un componente diverso per vista — lo sheet è lo stesso da giornaliera, settimanale e griglia. Ora la sezione c'è sempre, con "Non assegnato" quando manca il principale. `updateExamEventSchema` ha `instructorId` `.optional().nullable()`, quindi salvare i soli `coInstructorIds` funziona anche senza principale. **Resta scoperto:** il principale non è assegnabile da mobile (solo da web) — la riga è informativa.

**Presentazione dello sheet esame:** `TALL_SHEET` (`src/utils/sheetPresentation.ts`), cioè form sheet adattivo — iOS `fitToContents`, Android detent `[0.92]` + `SheetScaffold` che scrolla il corpo e inchioda il footer. Era `presentation: 'modal'` (page sheet a tutta altezza), da cui il mare di vuoto sotto gli allievi. Con `fitToContents` il root **non** deve avere `flex: 1` né una `ScrollView` propria: vedi `docs/design-system.md` §"Modali adattivi". Icone di riga: 3D Fluent (`fluent-clock`, `fluent-id-card`, `fluent-people`) al posto dei glifi Ionicons.

Assegnazione dei colleghi da mobile: foglio `home/manage-co-instructors.tsx` (+ `coInstructorPickerStore`), aperto da `manage-group-lesson.tsx` ("Altri istruttori") e `exam-manage.tsx` ("Altri accompagnatori"). Backend: `reglo/docs/features/group-lessons.md`.

> ⚠️ **Il foglio «Altri istruttori» / «Altri accompagnatori» salva a OGNI tocco**, senza CTA né conferma: ogni casella
> manda subito `updateGroupLesson({ coInstructorIds })` (o l'equivalente dell'esame), e il backend cancella e ricrea
> tutte le righe dei co-istruttori (`deleteMany` + `create`, senza date: dopo non si ricostruisce lo stato di prima
> dal DB). Nelle catture e nelle prove sul simulatore non toccare mai a punti dentro questo foglio. Se si apre per
> sbaglio, chiudilo con la X e controlla in sola lettura `AutoscuolaGroupLessonInstructor`. Il 18/12/2026 tre tocchi
> di Maestro hanno aggiunto due co-istruttori a una guida di gruppo su staging (piano 018; rimessi a mano).

## Moto per partecipante (REG-636, 2026-10-27)
Nel roster `app/(tabs)/home/manage-group-lesson-participants.tsx` dei gruppi **moto** la moto di ogni allievo è un **chip** tappabile sotto il nome (capsula arancio `#FFF4EA`/`#C2410C` con icona moto, grigia con ↻ se «A rotazione»). La riga meta «Patente · moto» non c'è più nei gruppi moto; la nota si apre dalla matita o dalla sua anteprima. Backend: `setGroupLessonParticipantMoto` (vedi `reglo/docs/features/group-lessons.md`).

- **Picker**: il form sheet condiviso `select-options` (`optionsPickerStore`, selezione singola): SOLO moto della guida compatibili con la patente dell'allievo (attuale → libere «Libera» in verde → di un altro «Con Luca B. · scambio» in arancio con le sue iniziali in coda) + «A rotazione»; nota in fondo per le moto escluse. Moto libera / rotazione → salvataggio diretto (spinner sul chip, poi refetch, niente optimistic). Moto di un altro → `Alert` nativo di conferma («Scambiare le moto con X?» / «Dare a Y la moto di X?» + «X passerà ad A rotazione: non può guidare la …»), presentato ~450 ms dopo, a sheet chiuso.
- **Regole**: `src/utils/groupMoto.ts` = mirror di `planMotoChange` / `motoChoicesForSeat` del backend + `describeMotoSwap` (stesso testo del web). Il server ricalcola tutto sotto lock e vuole lo scambio confermato.
- **Titolare in modalità titolare** (`readOnly`): nei gruppi moto la card «Partecipanti» di `manage-group-lesson.tsx` diventa tappabile («scegli le moto») e apre il roster con `motoOnly: true` (`groupLessonParticipantsStore`): solo i chip moto — niente presenze, note, rimozioni, aggiunte, inviti.
- **Tipi/API**: `GroupLessonParticipant.vehicleId` / `studentLicenseCategory` / `studentTransmission` (additivi); `regloApi.setGroupLessonParticipantMoto(groupLessonId, { appointmentId, vehicleId, swapWithAppointmentId })` → `POST /api/autoscuole/group-lessons/[id]/participant-moto`.
- **`OptionsPickerSheet`** (condiviso) ha 3 campi opzionali nuovi, inerti per gli altri picker: `OptionItem.subtitleTone` (`success` | `accent`), `OptionItem.trailingInitials`, `OptionsPickerData.footnote`.

## Reglo Road sulle guide di gruppo (REG-801, approvato il 30/11/2026; OTA da fare DOPO backend e migrazione in prod)

La guida di gruppo di adesso si avvia in Road dall'invito o da «Entra in Road» nel foglio `manage-group-lesson` (quando è `roadStore.eligibleGroup`). Presenze: «Chi c'è?» prima di partire, poi «È qui» / «Ha finito» in guida (stati del posto come qui: `checked_in`, `no_show`, `completed`). Pagellino e nota restano sul posto di ogni allievo. Dettagli in [reglo-road.md](reglo-road.md) › «Road per le guide di gruppo».

## Regola: per l'allievo i compagni sono anonimi

L'allievo non sa MAI chi sono gli altri iscritti a una guida di gruppo: né nomi, né foto, né iniziali. Vale ovunque, prima e dopo la guida.
- **Dal server arriva solo quanti sono**: `getGroupLesson` a un allievo restituisce i posti degli altri mascherati (`studentId: ""`, `studentName: null`); la lista guide porta `groupLessonFilled`; il resoconto Road del suo posto (`GET /road/appointments/:posto`) porta solo la sua parte più `outing` (giro, durata, `present`, i suoi turni), senza nomi, segnalazioni o turni altrui.
- **In app**: i compagni sono cerchi grigi senza nome (`GroupDots` / `GroupCluster` in `src/components/studentLesson/GroupDots.tsx`); con un volto compaiono solo l'istruttore e l'allievo stesso. Dettagli in [student-tabs.md](student-tabs.md).
- Chi aggiunge una schermata o un campo per l'allievo in una guida di gruppo NON deve mostrare né chiedere al server l'identità degli altri. Lo staff (istruttore, titolare) vede tutti.

## v2 (design system v2, fase Agenda-I, 13/12/2026)
- `manage-group-lesson`: titolo grande, stato in nero quando ci sono presenze da segnare, riquadro Istruttore | Veicolo (moto: Moto) toccabile, riga «Allievi · n di m» coi volti sovrapposti (come l'esame) → foglio Allievi, righe Giorno e ora (ex «Sposta»), Altri istruttori, Posti (ex Capienza, solo valori ≥ iscritti), «Annulla guida di gruppo». CTA solo «Entra in Road».
- `manage-group-lesson-participants` (titolo «Allievi»): **dal 18/12/2026 (piano 020 fase 2, variante A)** una riga per allievo (volto 48, alta 76) con lo stato in una riga sotto il nome (`seatMetaParts` in `src/utils/groupSeat.ts`, `PickRow subParts`): a guida iniziata «Presente · Pagellino 4,2 · Nota» (moto: anche la moto), prima «Patente B (auto) · Nota»; in nero solo ciò che è da fare («Presenza da segnare», «Pagellino da compilare»). Il pagellino viene dal server, `participants[].evaluation` (`{ ratedCount, average, scaleMax } | null`, reglo `0d35efd1`, solo staff; piano 020 fase 4): `null` = «Pagellino da compilare»; riepilogo = «Pagellino 3,3» (media non arrotondata dal server, l'app mostra una cifra decimale con la virgola) o solo «Pagellino» se compilato senza media (sole voci «non valutabili» o scale miste); senza il campo (backend vecchio) la riga non ne parla. Il foglio del ragazzo fa lo stesso conto del server sui voti in attesa (`summarizeEvaluation`: le «non valutabili» non contano, «3,3/5» a destra, «Nessuna voce valutabile» se compilato senza voti). ⚠️ `outcomeBy`/`outcomeAt` del posto oggi restano `null` per le presenze segnate dalla guida di gruppo: `setGroupLessonSeatOutcome` scrive solo `status` (contratto chiesto al backend); l'app ripiega su «Presente»/«Assente». Il tocco apre il **foglio del ragazzo** `home/group-seat` (store `groupSeatStore`): nome grande + volto, righe di dettaglio Presenza (`Segmented`, «Nome · data» se il server manda `outcomeBy`/`outcomeAt` del posto), Pagellino (sempre montata a guida iniziata; per un assente «Non serve, è assente», niente tocco: nessun salto d'altezza), Moto (gruppi moto, apre la scelta del roster che salva da sé con lo scambio), Nota, Scheda allievo, e prima della guida «Rimuovi dalla guida» (rosso, avviso nativo del roster). Niente scrive al tocco: presenza, nota (`edit-notes` mette in attesa) e pagellino (`lesson-pagellino` con `pagellinoOnly.draft/onDone`, «Fatto») partono con UN «Salva» → `setGroupLessonSeatOutcome` + `updateAppointmentDetails(posto, { notes, evaluations })`, MAI `sheet: true`. Il roster legge in anticipo il pagellino dei posti (`getAppointmentEvaluation`, dopo le interazioni) per il foglio del ragazzo. Il foglio d'azione `lesson-actions` qui non si usa più. Il titolare in sola lettura del gruppo moto apre direttamente la scelta moto.
- `CreateGroupLessonScreen`: segmentato «Auto | Moto», righe con icona, ora proposta alla mezz'ora successiva.
- Blocco in agenda: testID `agenda-group-<groupLessonId>`.
- Colore del blocco (13/12/2026): niente più verde/ambra fissi; `groupLook` usa il colore di «Aspetto agenda» del primo posto (durata della guida intera o patente, con le eccezioni), ricetta brillante della tavola 34. Verde/ambra restano solo come riserva per un gruppo senza posti.

## v2, piano 016 (17/12/2026, `plans/design-system/016-guide-di-gruppo-v2.md`)

**Allievo**
- Home: la card dei posti liberi ha una sola frase per le due modalità (`groupPromoTitle` in `allievoHome/homeModel.ts`).
- Pagina «Guide di gruppo» (`GroupLessonInvitesScreen`): conta le guide, non i posti. L'istruttore è mostrato con il volto.
  - Dalla notifica (`focus`/`at`) la guida cercata va in cima.
  - Se quella guida non c'è più: «La guida di gruppo di … non è più disponibile per te.»
- Tab Guide: ~~riga «Guide di gruppo» sotto «In programma»~~ tolta in fase 7: «In programma» = solo le guide prese;
  l'invito ai posti liberi sta in Home e nelle notifiche.
- **Come appare una guida di gruppo nelle liste (fase 7, approvata da Tiziano 17/12)**: si riconosce a colpo d'occhio
  anche quando non è la prossima, come Airbnb distingue un'esperienza da una casa (niente pillole o eyebrow).
  - Immagine sua: l'illustrazione 3D «persone» (`assets/icons3d-ai/persone.png`; gruppo moto: `moto.png`) al posto
    della foto dell'istruttore o della tessera data/zona. In Home passa da `LessonMedia` (`PracticeHome.tsx`), quindi
    vale per Prossime guide, ultime guide, righe e card principale (dove sostituisce l'auto).
  - Home, «Prossime guide»: etichetta bianca sulla foto «Di gruppo» / «Di gruppo · moto» / «Prossima · di gruppo».
  - Guide › In programma (`UpcomingCard` in `StudentGuideScreen`): miniatura «persone», titolo «Guida di gruppo con
    Nome» (moto: «Guida di gruppo moto…»), sotto «Venerdì 18 dicembre · 10:00 – 12:00». Le singole restano con data.
  - Guide › Fatte: senza percorso Road la miniatura è «persone»; il titolo dice «Martedì 15 · di gruppo».
  - Notifiche: già esplicite nel titolo («Guida di gruppo disponibile / fissata»).
  - Card suggerimento (`PromoCardView`, ogni Home): illustrazione 90 pt in colonna 96, protagonista (prima 56).
- Foglio della guida di gruppo (`group-lesson-detail`): gemello della guida singola.
  - Titolo col giorno; istruttore, veicolo e luogo presi dal posto (`groupLessonStudentStore.seat`); compagni anonimi.
  - «Ritira iscrizione» solo prima dell'inizio: dopo, il server lo rifiuta.

**Istruttore**
- Creazione: «Nuovo» di notte propone le 9 invece di un orario notturno; icona `moto` per la riga «Moto».
- Foglio della guida di gruppo:
  - «Sposta la guida» e «Posti» solo prima dell'inizio.
  - **«Sposta la guida» = lo stesso foglio delle guide singole** (piano 022, Tiziano 19/12/2026):
    `RescheduleLessonSheet` (`home/reschedule-lesson`) con `rescheduleStore` che porta `submit`
    (`updateGroupLesson`, sposta tutti gli iscritti; gli avvisi li manda il server), `durations` (riga «Durata» col
    `Segmented` 1–4 h) e la riga «I N allievi iscritti riceveranno un avviso.». Prima era una catena di tre fogli
    (giorno → ora → durata) che non funzionava: `select-date` chiama `onSelect` e poi `router.back()`, e quel
    `back` chiudeva il foglio dell'ora appena aperto. Regola: mai aprire un foglio dentro la callback di un
    selettore che si chiude da solo.
  - Guida finita con presenze da segnare: CTA nera «Segna le presenze».
- Allievi:
  - Le presenze mancanti si leggono «Presenza da segnare».
  - A guida iniziata spariscono «Aggiungi allievo», «Invita allievi idonei» e «Rimuovi dalla guida».
  - La CTA «Segna tutti presenti» (o «… gli altri N», o «Segna presente Nome») scrive solo i posti senza presenza, uno per uno: il `{ all: true }` del server sovrascriverebbe gli «Assente».
- Azioni del posto: «Pagellino» si apre in `lesson-pagellino`, modo `pagellinoOnly`.
  - Si salva con «Salva» tramite `updateAppointmentDetails(seat, { evaluations })`.
  - Mai `sheet: true` sui posti di gruppo.

**Backend da sistemare (annotato nel piano, non toccato)**
- L'inbox di recupero manda inviti moto anche a chi ha solo la patente B.
- `{ all: true }` sovrascrive le assenze già segnate.
- Aggiunta dello staff senza blocco di riga.

### Ritocchi istruttore (17/12/2026, piano 016)
- Pagellino del singolo posto (azioni del posto → «Pagellino»): titolo «Pagellino di <nome>» (`pagellinoOnly.title` in `lessonDetailsStore`).
- Foglio guida di gruppo (`manage-group-lesson`): «Annulla guida di gruppo» solo finché la guida non è finita (`endsAt` passato = sparisce).
