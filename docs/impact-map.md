# Component & Screen Impact Map — Reglo Mobile

When modifying a feature, read its connected features to verify nothing breaks.

## Shared Component → Screens

| Component | Used by screens | Notes |
|-----------|----------------|-------|
| `src/components/clay/*` (clay v2, REG-639: `ClayButton`, `ClayIconButton`, `ClaySurface`, `ClayList/Row`, `ClaySearchField`, `ClaySegmented`, `Avatar`, `ClayMapControls`, `ClayStat`, `Icon3D`, e dalla notte del 28/10 `ClaySection`, `ClayToggle`, `ClayField`, `ClayEmpty`) + `theme/clay.ts`, icone 3D in `src/road/markerArt.ts` e `src/theme/moraleArt.ts` (§0.9) | Road: `drive/index`, `drive/avvia`, `app/road/index`, `riepilogo`, `segnala`, `home/road-*`, `manage-lesson-details` (variante `road`); dal 28/10 notte **tutta l'app istruttore/titolare**: Agenda (`IstruttoreHomeScreen`, `WeeklyAgendaView`, ~30 fogli di `home/`), Disponibilità (`InstructorAvailabilityScreen`, `DefaultAvailabilityEditor`, `PublicationModeEditor`, fogli di `role/`), tab «Tu» e sottosezioni (`MoreScreen`, `SettingsScreen`, `InstructorHoursScreen`, `VehiclesScreen`, `LocationsScreen`, `EvaluationSheetScreen`, `AppearanceSettingsScreen`, fogli di `more/`), `NotificationInboxScreen`, `RoadLessonCard`; **tutti i fogli** via la X (`SheetCloseButton`/`GlassCloseButton` → `ClayIconButton`) (la tab bar `AppTabBar` NON è clay: resta T1 piatta) | Toccare un preset di `CLAY_SHADOW` o un componente cambia tutte queste schermate. `RoadPressable`/`RoadAvatar` sono alias di `ClayPressable`/`Avatar`. Regole in design-system §0. |
| `car34Art` (`src/road/markerArt.ts`) → `assets/road/cars/auto-34-<colore>{,@2x,@3x}.png` | allievo: Home (`AllievoHomeScreen`, `allievoHome/HomeSections`), `StudentGuideScreen`, `UpcomingLessonRow` («In programma»), `LessonSheetParts` (foglio guida e `LESSON_ART.auto` di `StudentDoneLessonSheet`), `LeaveLessonSheet`, `LessonReview`, «Eccoti» (momento del guscio `FlowShell`, `OnboardingProfileSteps`), patente e cambio (`OnboardingLicenseSteps`), `lessonArt.ts` (REG-819); istruttore/titolare: `RoadTabParts` (`RouteThumb`), `avvioParts`, `VehiclesScreen`, `createKinds` (agenda), `BookingForm`, `bookingExceptionParts`; `Icon3D` | REG-793 (26/11): l'auto della copertina Home. Sostituire i PNG (stessi nomi, tela 240×195 @3x, auto appoggiata in basso) cambia l'auto in TUTTE queste schermate senza toccare il codice. Ricetta e script dei colori in design-system §0.9 «Copertine e auto». |
| `src/components/SheetScaffold.tsx` (`FormSheet`, `useSheetDismissGuard`) + `src/utils/sheetPresentation.ts` (`FORM_SHEET`) | ~70 fogli `FORM_SHEET` in `home/`, `more/`, `role/`, `drive/`, `road/` | REG-639 fluidità: i fogli si chiudono trascinando giù / toccando fuori. Un foglio che salva deve passare `busy` (e `dirty` se perde modifiche); un foglio che chiude con effetti `closeOnGesture`. La testata fissa è trasparente a riposo. `useSheetAnticipate` (28/10): chi chiude contenuto in altezza annuncia i px all'inizio, il foglio si accorcia insieme (oggi solo Pagamenti); l'altezza annunciata vale finché la misura non la raggiunge, max 700 ms. |
| `src/components/v2/*` (design system v2, piano `plans/design-system/001`): `PushPage`, `FormSheet`, `ListRow`, `ProfileHeroCard` (`statsHref` = zoom ai numeri), `SettingRows` (`ToggleRow`, `ValueRow`, `Stepper`/`StepperRow`, `SearchField`, 12/12/2026) + `useCloseSheet` in `SheetScaffold` | Tu (pagine e fogli di `more/`), dettaglio allievo, Road allievo, «Il mio gruppo» (`ClusterSettingsScreen` + fogli `notes/booking-rules`, `booking-exceptions`, `limits`, `extras`, `group-students`, `time-picker` = quello di `more/`) | `ListSection detail` (13/12/2026): voce 16/400 nera + valore grigio, mai etichette in grassetto; cambiarla cambia tutte le righe di dettaglio dell'app. Margine laterale: `PushPage` e `FormSheet` v2 lo danno già (24) e lo dicono a `ListSection` con `PageGutterCtx`, che allora non ne aggiunge un altro; niente `paddingHorizontal` sulle righe. Fogli con `dirty` che chiudono dal codice: `dirty` legato a `!saving` oppure `useCloseSheet()`, altrimenti compare «Vuoi uscire senza salvare?» anche dopo Salva. «Il mio gruppo»: i fogli hanno una bozza loro e chiamano `clusterSettingsStore.onSave(patch)`; la pagina cambia solo a salvataggio riuscito. |
| `src/components/v2/MonthsCalendar.tsx` (calendario v2, il «Quando?» di Airbnb, 12/12/2026) + `ChoiceChips`; `ScrollableMonthsCalendar` ne è solo l'involucro | `more/hours-period`, `home/select-date` (e `today/select-date*`: Prenota, Blocco, Esame, Guida di gruppo, Malattia), `home/select-date-range`, calendario di `home/booking-flow`, `role/availability-exception` | Cambiare misure o colori qui cambia TUTTI i selettori di data. Giorni spenti = `isDisabled` (barrati); default = i giorni passati. L'intestazione dei giorni va nel `fixedTop` del foglio, i mesi nel contenuto; `useScrollToDay` apre sul giorno scelto. Data di nascita/documenti e «Sposta guida» restano col selettore nativo. |
| `src/components/FadeImage.tsx` + `src/services/userPhotos.ts` + `src/services/photoDiskCache.ts` (usati da `UserPhotoCircle` → `Avatar`) | tutti gli avatar (Allievi, Road, dettaglio allievo, picker, Tu), copertina sede (Disponibilità, Luoghi), foto profilo (Tu, Altro, editor), documenti (`DocumentViewer`, `private`) | Fase 4 v2 (12/12/2026): `FadeImage` usa **expo-image** (`cachePolicy="memory-disk"`, `cacheKey` = URL senza firma; `private` = solo memoria, per i documenti), skeleton v2 `V2.fill` come placeholder, dissolvenza 200 ms (nessuna se la foto è già in memoria). `clearPhotoDiskCache` svuota anche le cache di expo-image. Giro Road 28/10: `useUserPhotoUrl` restituisce `undefined` finché non si sa (skeleton), `null` senza foto. Mappa URL persistita in AsyncStorage `reglo.userPhotos.v1` (stale-while-revalidate); file foto in `cacheDirectory/photos/`. Entrambe svuotate all'uscita dall'account (`clearUserPhotoCache`). |
| `src/components/AppTabBar.tsx` + `src/components/tabBarSpace.ts` + `app/(tabs)/_layout.tsx` (`sceneStyle`, `FULL_PAGES`; REG-800: `NativeTabs` su iOS, `TabSceneContext`, `useTabStackOptions` in tutti gli `app/(tabs)/*/_layout.tsx`, `TAB_FULL_PAGES`, icone `tabIconArt`/`tabIcons`, patch expo-router) | tutte le schermate dentro le tab (tutti i ruoli); radici istruttore sotto il vetro: `IstruttoreHomeScreen` (FAB), `WeeklyAgendaView` (griglia), `drive/index`, `InstructorNotesScreen`, `MoreScreen` | Giro Road 28/10: barra in vetro sopra le schermate. Nuova pagina a schermo pieno (non foglio) nelle pile `home`/`drive`/`notes`/`more` → aggiungerla a `FULL_PAGES`, altrimenti il fondo finisce sotto la barra. Nuova radice istruttore che scorre → `useTabBarOverlap()` in fondo. Tab Road: `useInstructorTabs` (cache impostazioni finché `roadStore.roadKnown` è falso) + velo in `AuthGate`. REG-700: dentro la barra c'è `RoadMiniBar` (Road ridotta, `src/road/miniStore.ts` + `RoadController`): quando c'è, la barra è più alta e `useTabBarHeight`/`useTabBarOverlap` crescono con lei. REG-800 (iOS): barra nativa, la `RoadMiniBar` galleggia sopra, la barra del fantasma dell'Agenda sta sopra la barra; una pagina push nuova in qualsiasi stack di tab → `TAB_FULL_PAGES`. Vedi [features/tab-bar.md](features/tab-bar.md). |
| `src/utils/studentLessons.ts` + `src/hooks/useStudentSwaps.ts` + `src/hooks/useStudentLessonActions.ts` (REG-786) | `StudentGuideScreen`, `StudentDoneLessonSheet`, `StudentSwapsScreen` | Pagamento della guida = `isLessonUnpaid` (gemella del backend, `lessonPayments.ts`): se cambia la regola cambia anche «Da pagare» nella tab Guide. «Assente» = stesso rosso (`TONE.red.ink`) di `LessonHistoryRow` (REG-785, lì «Allievo assente»). Le route `guide/*` e `swaps/*` ri-esportano quelle di `home/`: un foglio di `home/` che apre altre route deve restare nello stack in cui è (vedi `home/lesson-detail` con `useSegments`). |
| `src/hooks/useStackBase.ts` | `DefaultAvailabilityEditor`, `PublicationModeEditor`, `InboxBellButton` | Fogli/route registrati in più stack (Disponibilità in `role/` e `home/`, notifiche in `home/` e `drive/`): una route nuova va aggiunta a tutti gli stack. |
| `src/components/clay/StretchyCover.tsx` (`useStretchyCover`, copertina elastica, REG-661) + `HeatHalo` in `src/components/road/RoadMapParts.tsx` | `drive/index` (home Road), `RoadHotspotsScreen` (REG-659, `parallax: 1`), allievo: `AllievoHomeScreen` (REG-793), `StudentGuideScreen`, `StudentSwapsScreen` | La copertina sta dietro lo scroll: con poco contenuto si allarga per portare il foglio alla tab bar. Un figlio nuovo della mappa va in un posto fisso (crash AIRMap). |
| `src/road/avvioFlow.ts` (`avvioStore`, cache `useRoadStudent` di `GET /road/students/[id]`) + `src/road/avvioParts.tsx` | `drive/avvia`, `drive/avvia-allievo`, `drive/avvia-parti`, `drive/index` («Entra in Road» → foglio 2), `StudentNotesDetailScreen` (riga «Road», chip «Percorso») e `StudentRoadSheet` (REG-663) | REG-662: i tre fogli si leggono la scelta dallo store; X = `router.dismissAll()` (chiude tutta la pila dello stack `drive`). La risposta di `/road/students/[id]` serve anche a REG-663. |
| REG-801 Road di gruppo: `src/road/group.ts`, `src/components/road/GroupParts.tsx` (`GroupRow`, `GroupWhoRow`, `GroupMoto`, `YardHero`), `roadStore` (`eligibleGroup`, `participants`, `turns`) | `home/road-group-*` (e `today/`), `home/manage-group-lesson` («Entra in Road»), `app/road/index` (testata e pannello di gruppo), `segnala`, `chi-guida`, `gruppo`, `piazzale-allievo`, `riepilogo` → `GroupSummary`, `resoconto`, `ripasso`, `manage-lesson-details` (riga dei volti, contenuto rimontato per `lesson.id`), `RoadRouteMap` (`segments`), `YardLive` | Il foglio `manage-lesson-details` ora si rimonta quando cambia la guida nello store: vale anche per home e note. `session.surface === 'yard'` = niente GPS (`attachAndTrack`, `resumeRoad`, `endRoad`). Cambiare un testo in `group.ts` cambia invito, liste, riepilogo e resoconto. |
| Mappe MapLibre di Road (piano design-system/002, 13/12/2026): `src/road/maplibre.ts` (`hasMapLibre`/`loadMapLibre`), `src/road/mapStyle.ts`, `src/components/road/RoadVectorMap.tsx`, viste dei pin di `RoadMapParts` | `drive/index` (copertina), `RoadHotspotsMapScreen`, `RoadHotspotSheet`, `StudentRoadSheet`, `RoadMiniMap` → `RoadRouteVectorMap` (riepilogo, resoconto, ripasso, «Percorso», fogli allievo, esame salvato, card della guida), `RoadPlanMap`, `road/sposta`, `RoadAddMarkerScreen`, `LessonPlaceCard`, `RoadArrowLayer`; attribuzione in `more/about` | Toccare lo stile o `RoadVectorMap` cambia tutte queste mappe. Mai `import` del pacchetto fuori da `maplibre.ts` (crash sui binari senza modulo). Ogni mappa tiene il ripiego react-native-maps. La guida in corso (`app/road/index`, `RoadLiveCar`, `RoadGuideOverlay`) NON usa MapLibre. Vedi [features/reglo-road.md](features/reglo-road.md) › «Mappe su MapLibre». |
| `src/road/roadStore.ts` (`useRoadState` / `useRoadSelector`) | mappa dal vivo (`useRoadState`), `useInstructorTabs` (tab), `RoadController`, `riepilogo`, `segnala`, `drive/index` (selettori) | `useRoadState` ridisegna a ogni fix GPS: usarlo solo per la mappa dal vivo. |
| `BottomSheet` | CreateExam, IstruttoreHome, InstructorManage, LocationPickerSheet, NotificationOverlay, OwnerInstructor, RescheduleAppointmentSheet, TitolareHome (8) | iOS + Android separate implementations. ClusterSettings + Vehicles migrated to formSheet routes. |
| `TimePickerSheet` (v2, 13/12/2026) | Tutte le route `time-picker` (home con `exactMinutes`, more, notes → more, role, today → role, settings) | L'unico selettore dell'orario: cambiarlo cambia Agenda, disponibilità, veicoli, «Il mio gruppo» e impostazioni dell'allievo insieme. Conferma = `timePickerStore.onConfirm` dopo `router.back()` (250 ms). |
| `TimePickerDrawer` | CreateExam, InstructorManage, OwnerInstructor, PublicationModeEditor, RescheduleAppointmentSheet, Settings (6) | Depends on BottomSheet. ClusterSettings + Vehicles now use the formSheet `time-picker` route (timePickerStore). |
| `src/utils/studentBookingPolicy.ts` (`resolveStudentBookingPolicy`, testi dei casi) + `MobileBookingOptions.bookingPolicy` | `AllievoHomeScreen` (stati home), `booking-flow` (sottotitolo ultimo minuto), `LastMinuteSheet`, `SlotOfferSheet`, `GroupLessonInvitesScreen` (frase quando non si può prendere il posto) | Il server decide (`booking-options`); il telefono legge e basta. Se cambia il contratto lato `reglo` (`docs/features/student-booking-exceptions.md`) cambia qui. Senza `bookingPolicy` (backend vecchio) si ricava da `appBookingActors`/`bookingBlocked`. |
| `NotificationOverlay` → rotte `home/slot-offer` e `home/last-minute` | push `slot_fill_offer` / `available_slots` (anche `lastMinute`), tap in Avvisi, apertura automatica | I vecchi BottomSheet «Slot liberato!», «Scegli un orario», «Già fatto!» e la `BookingCelebration` dell'overlay non ci sono più: il successo è dentro il foglio. |
| `CalendarDrawer` | CreateExam, IstruttoreHome (2; AllievoHome non lo usa più dal 10/11) | Depends on MiniCalendar + BottomSheet. (TitolareHome ora è un wrapper di IstruttoreHome.) |
| `RangesEditor` | InstructorManage, PublicationModeEditor, DefaultAvailabilityEditor, role/availability-exception (4) | Time range format changes break all availability UIs. Navy clock circle (no pink). |
| `SelectableChip` | CalendarNavigator, ClusterSettings, InstructorManage, Settings (4) | |
| `WeeklyAgendaView` | IstruttoreHome (anche TitolareHome): vista **Settimana** dell'Agenda (REG-639; REG-638 aveva tolto `WeeklyOverview`, `WeeklyLiveCard`, `DayItinerary` e `home/day-detail`) | Hour-grid week view. Colori blocchi via `getLessonLook` → `agendaLook.guideLook`, veicolo nei blocchi (REG-633) via `utils/agendaVehicle.ts`. Intestazione dei giorni non tappabile. Blocco fantasma → card dei tipi → `onCreateAt` (REG-671). Props `createKinds`, `carColor`, `ghostIgnoresEvents` (più istruttori sulla griglia), `ghostResetKey`. È l'unica vista dell'Agenda. |
| `src/utils/agendaLook.ts` (REG-639) | `WeeklyAgendaView`, `SchoolDayColumns` (REG-794) | Unico punto dell'aspetto degli eventi (resa «brillante», `agendaBlockShadow`, esami viola, gruppi verde/ambra, «Pausa»). Dipende da `agendaColors.ts` (`agendaBlockLook`); il colore è sempre quello di «Aspetto agenda». |
| `ClayAccountParts` (`SessionFace`, `ClayTextRow`, `AppVersionFooter`, `CLAY_DANGER`) | `MoreScreen` (solo il volto: la versione è nel foglio `more/about` dal 13/12/2026), `SettingsScreen` (anche `AppVersionFooter`), `AllievoAwaitingScreen`, `StudentProfileParts` (volto), più fogli per `CLAY_DANGER` | Volto della sessione, righe di solo testo (rosso solo per azioni distruttive), piè di pagina versione. `ProfileSummaryCard` e `ClayPageHeader` tolti in REG-966 (11/12/2026). |
| `MORALE_ART` (`src/theme/moraleArt.ts`, `assets/morale/`) | (espresso oggi non usato), `NotificationInboxScreen` (aeroplanino), `LocationsScreen` / `VehiclesScreen` (piantina), `InstructorHoursScreen` (trofeo), `home/exam-manage` (esame) | Icone 3D AI «di morale», solo stati vuoti / traguardi / testata esame (design-system §0.9). |
| `assets/icons3d-ai/*` (REG-639, sostituti delle Fluent eliminate) | `lessonArt.ts` (auto/moto), `AllievoHomeScreen`, `StudentNotesDetailScreen`, `StudentSettingsSheet`, `GroupLessonInvitesScreen`, `SwapOffersScreen`, `StudentMyNotesScreen`, `home/booking-flow`, `home/exam-detail` | `require` diretto, mai `tintColor`. Tabella in design-system §0.9. |
| «Oggi» del titolare (REG-794 rilascio 2): `OwnerTodayScreen`, `ownerToday/todayModel`, stack `app/(tabs)/today/` | Tab bar dei titolari (`_layout`, `AppTabBar`), `IstruttoreHomeScreen` (esegue `ownerAgendaRequestStore`), `AgendaTodayCard` (`mine`), `InstructorAvailabilityScreen` «per conto di» (`today/availability`), `home/sick-leave` (`forInstructorName` → `instructorId`, `kind` malattia/ferie), `useInstructorAbsences`, fogli Road (`roadSheetBase`), `home/out-of-availability` e `home/notifications` (riesportate in `today/`), `useTabBarOverlap` (anche titolari), `homeRouteFor` (avvio) | Toccare il bootstrap, `orderInstructors` o `useSchoolAvailability` cambia anche Oggi. Vedi [features/oggi-titolare.md](features/oggi-titolare.md). |
| `src/components/schoolDay/SchoolDayColumns.tsx` (v2 13/12) | `IstruttoreHomeScreen` (Giorno «La mia» `single` e «Tutti») | Una griglia per due viste: cambiarne misure o blocchi tocca entrambe. Colori da `agendaLook.ts`. |
| `src/components/v2/ChoiceRow.tsx` (v2 13/12) | `home/add-action` («Nuovo») | Riga di scelta dei fogli d'azione (miniatura 56 + 3D, voce 16, chevron), misure `ab()`. |
| `src/components/v2/PickRow.tsx` (v2 13/12) + `InfoPair` con `onPress` | `manage-lesson-instructor`, `manage-lesson-location`, `swap-lesson` (fogli della guida dell'Agenda) | Riga di scelta con il cerchio a destra (passo 64) come `OptionsPickerSheetV2`; `trailing` sostituisce il cerchio. `InfoPair` con `onPress` = colonne tappabili (Istruttore/Veicolo del foglio «Guida»). |
| `src/stores/lessonDetailsStore.ts` (`guide.agenda`, `instanceLessonDetailsStore`, 13/12) | `manage-lesson-details` aperto da Agenda, scheda allievo, Road; `IstruttoreHomeScreen.buildGuideData` | Il foglio «Guida» è uno solo per Agenda e scheda allievo. Ogni istanza tiene la sua copia: non leggere lo store comune dentro il foglio. `guide.agenda.onClosed` = l'Agenda smette di seguire la guida. |
| `src/components/TabSceneInsets.tsx` (13/12) | Ogni stack di tab (`app/(tabs)/*/_layout.tsx`) e `inbox.tsx` | iOS barra nativa: dentro la scena la safe area in basso comprende già la barra (83); qui torna quella della finestra (34), così `useTabBarOverlap`, lo spazio delle pagine negli stack e i piedi dei fogli non contano la barra due volte. Una tab nuova va avvolta qui. |
| `src/components/tabBarSpace.ts` → `useTabBarTopFromBottom` (13/12) | «Nuovo» dell'Agenda | Bordo della barra dal fondo della finestra; da usare per ciò che galleggia sopra la barra (non `useTabBarOverlap`, che dentro la scena nativa conta la barra due volte). |
| `src/components/agenda/ghost.tsx` (REG-794) | `WeeklyAgendaView`, `SchoolDayColumns` | Fantasma dell'agenda: bozza, superfici di tocco, barra «Continua», tipi (`AgendaCreateKind/Slot`). Parametrico (`GhostGeometry`, `GhostColumn`): cambiarlo tocca entrambe le griglie. `AgendaCreateSlot.instructorId` = colonna del giorno della scuola. |
| `src/components/schoolDay/*` (REG-794) | `IstruttoreHomeScreen` (scope «Tutti»), `OwnerTodayScreen` (`orderInstructors`, `mondayOf`, `toDateKey`) | Contratto `SchoolDayViewProps`; la vista si sceglie in `schoolDay/index.ts`. Legge `AutoscuolaSettings.agendaInstructorOrder` (ordine colonne del web, REG-449) e `useSchoolAvailability` (`agenda/availability` di REG-795, ripiego `availability/slots` sul 404). Crea con `bookingSheetStore.instructorFromColumn`, `blockSheetStore.presetInstructorId`, `groupLessonSheetStore.presetInstructorId` (→ `BookingForm`, `BlockForm`, `CreateGroupLessonScreen`). |
| `AgendaTodayCard` (`src/components/agenda/AgendaTodayCard.tsx`) | `IstruttoreHomeScreen` (1), `OwnerTodayScreen` (`mine`) | Card «Oggi» dell'Agenda (giro «memorabile»): la riga segue la giornata (prima/in corso/prossima/domani) e a giornata finita mostra l'espresso (`MORALE_ART`). Legge SOLO gli appuntamenti già caricati dall'agenda: «domani» compare solo se è nel range caricato. |
| `formatDrivingTime` / `withDrivingTime` (`src/utils/date.ts`, REG-839) | `formatLessonDuration` (stessa funzione), `weeklyLimit.weekMood`, `AgendaTodayCard`, `OwnerTodayScreen`, `today/instructor`, `StudentGuideScreen` (riepilogo «Guide fatte») | Un solo formato per le ore: cambiarlo cambia tutte queste righe; gemello web `formatLessonDuration` in `reglo/lib/autoscuole/lesson-duration.ts` |
| `MonthHoursCard` (`src/components/MonthHoursCard.tsx`) | `MoreScreen` («Tu») (1) | Ore del mese + barre delle settimane (etichette = giorni del mese coperti, «1–6», «7–13») + frase di confronto col mese prima allo stesso giorno (solo se positiva). Fa **tre** chiamate `useInstructorHours` (mese, mese fino a oggi, mese prima fino allo stesso giorno). Lo stesso confronto per settimana vive in `InstructorHoursScreen`. |
| `RouteThumb`, `SessionNumbers`, `BriefingLines` (`src/components/road/RoadTabParts.tsx`) | `drive/index` (Ultime guide), `drive/appena-finita` (`SessionNumbers`) (2) | `RouteThumb` con `carColor` = auto 3D (`car34Art`) quando la guida non ha un percorso disegnabile, altrimenti la mappa. REG-658: `drive/index` apre anche `drive/sede-mancante` (una volta per avvio, `headquarters: null`), dopo «Appena finita» (`pagellinoPrompt.shownRecently`). `SessionNumbers` dice le segnalazioni a parole («1 fatta bene · **1 da ripassare**»): cambiarlo cambia anche il foglio «Appena finita». |
| `VITA_ART.salvadanaio` / `salvadanaioPieno` | `StudentPaymentsScreen` (hero 76 pt), `StudentNotesDetailScreen` (riga Pagamenti 46 pt) | Coppia: stessa forma (pieno generato con il normale come terza reference, design-system §0.9). Normale = da riscuotere, pieno = tutto saldato. |
| `homeMotion.ts` (REG-792, `src/screens/allievoHome/`) | `AllievoHomeScreen`, `StudentGuideScreen` (vista «In programma»), `HomeSections` (NextLessonCard/HomeSmallCard `contentKey`) | `useHeldUpcoming` (vetrina che si aggiorna a schermo) + preset di layout animation |
| `src/feedback/*` (`showNotice`, `showProblem`, `openNews`, `replaceWithNews`) | `AllievoHomeScreen` (prenotazione), `home/swap-detail`, `SlotOfferSheet`, `LastMinuteSheet`; host in `app/_layout.tsx`, rotta `home/news` | Un solo toast globale in `FullWindowOverlay` (sopra i fogli nativi) e un solo foglio per ciò che chiude il flusso. Chi cambia `ToastNotice` cambia anche le 17 schermate che lo montano ancora a mano. Vedi `features/feedback.md`. |
| `src/utils/weeklyLimit.ts` (`fullWeekLine`, `fullWeekNews`, `weekMood`) + `DateAvailabilityMap.weeklyLimit` | `home/booking-flow` (giorni spenti e riga), `AllievoHomeScreen` (frase della settimana, «Settimana al completo»), `SlotOfferSheet`, `LastMinuteSheet` | Il dato arriva da `date-availability` (`reglo/lib/autoscuole/weekly-lessons.ts`); campo assente (backend vecchio o allievo esente) = nessun giorno spento, resta il rifiuto alla conferma. |
| `BookingSuccessOverlay` (REG-790) | `booking-review` (via AllievoHome `onConfirmBooking`), `swap-detail` (StudentSwaps, SwapOffers); host in `app/_layout.tsx` | `closeAndCelebrate(close, parola)`: il foglio si chiude subito, resta il quadratino; iOS `FullWindowOverlay`. `useBookingSuccessActive` lo legge la home allievo (REG-792: il riordino aspetta che sparisca) |
| `LessonReview` (REG-790) | `booking-review`, `swap-detail` | orario grande, righe istruttore · auto · sede, regole, errore |
| `LessonHistoryRow` (`src/components/student/`) | `StudentNotesDetailScreen` (ultime 5 + prossime), `LessonHistorySheet` (route `home/lesson-history`, `notes/lesson-history`, seed `lessonHistoryStore`) (2) | Riga guida in memo con le azioni dello storico (dettagli, esito esame, pagellino, Road). Riga data con la durata (REG-760): `formatLessonDuration` (`src/utils/date.ts`), usata anche da `LessonsOverview` e gemella del web `lib/autoscuole/lesson-duration.ts` — se cambi il formato, cambialo in tutti e due. Cambiarla cambia scheda e «Vedi tutte». Vedi [features/dettaglio-allievo.md](features/dettaglio-allievo.md). |
| `StarRating` | IstruttoreHome (input), StudentMyNotes (display), StudentNotesDetail (display) (3) | |
| `RescheduleAppointmentSheet` | IstruttoreHome (1) | Complex: BottomSheet + CalendarDrawer + TimePickerDrawer |
| `BookingForm` | `home/new-booking` (`variant="full"`), `home/quick-guide` (`variant="quick"`, REG-671) | Form prenotazione. Legge `bookingSheetStore` (REG-671: `presetStudentId`, `suggestions`, `outsideAvailability`, `instructorOptions`). La logica (conferme, veicoli, moto, multipla) è una sola: modificarla cambia ENTRAMBE le route. Lista allievi = solo fase **PRATICA** (REG-499), filtrata in `IstruttoreHomeScreen.bookingStudentOptions` → cambia per ENTRAMBE. **Conferme del backend (REG-509)**: le risposte con `code` in `CONFIRMABLE_CODES` (`WEEKLY_LIMIT_CONFIRM`, `LESSON_BUFFER_CONFIRM`) NON sono errori — `runBooking` le ripropone con Annulla/Procedi e rimanda la conferma come flag, accumulandola alle precedenti. ⚠️ **Ogni nuovo `code` di conferma aggiunto lato server va aggiunto a quell'elenco**, altrimenti finisce nell'alert generico «Errore … OK» che ha un solo bottone e l'azione diventa impossibile da app (era il bug REG-509).  **Prenotazione multipla (REG-608)**: `confirmMulti` fa prima una **prova a vuoto** (`checkInstructorBookingBatch`) e, se qualche data è occupata, apre `FollowCarConflictSheet` per scegliere l'auto al seguito sostitutiva **per data**; `entries[].followVehicleId` ha tre stati (assente = eredita, `null` = nessuna, id = quella). Toccare `batchSharedPayload()` cambia sia la prova a vuoto sia la creazione vera — sono la stessa cosa vista due volte. |
| `BlockForm` | `home/block-slot`, `home/theory-lesson` (`full`), `home/quick-block` (`quick`, REG-671) | Form blocca slot / lezione teorica. Legge `blockSheetStore` (`instructorOptions` per il titolare). Modificarlo cambia tutte le route. |
| `FollowCarConflictSheet` | `home/follow-car-conflict` (hug, 1-3 conflitti), `home/follow-car-conflict-long` (page sheet, 4+) (2) | Foglio «Auto al seguito occupata» della prenotazione multipla (REG-608). Legge `followCarConflictStore`; la scelta dell'auto riusa `optionsPickerStore` (foglio sopra foglio, nessun elenco annidato). ⚠️ La versione hug **non deve** contenere una ScrollView: `fitToContents` non la misura e il foglio si rompe — se il contenuto cresce, si passa alla rotta `-long`. Testi identici al gemello web `FollowCarConflictPane` (REG-613): cambiarne uno solo fa divergere le due piattaforme. |
| `MiniCalendar` | InstructorManage, OwnerInstructor, role/availability-exception + used by CalendarDrawer (4) | Navy selected/today/dot (no yellow/pink). |
| `InfoBanner` | BookingForm (`filled`), StudentNotesDetail (`quiet`) (2) | **Due forme per due mestieri**: `filled` contiene un controllo che si usa (sfondo pieno, icona nel cerchio, toggle a destra), `quiet` dice soltanto cosa stai guardando (niente riempimento, filetto sotto, occhiello + valore, freccia iOS senza sottolineatura). Le misure di `filled` sono quelle del banner «Prenotazione multipla» da cui nasce: **non spostarle**, o si sposta il form di prenotazione. Il movimento vive nel componente (tocco con scala + haptic, testi in dissolvenza sulla chiave del valore, freccia che ruota con `actionFlipped`, larghezza che scivola), quindi **entrambe le schermate lo ereditano**: cambiarlo le cambia tutte e due. |

## API Type → Screens

| Type | Used by (screen count) |
|------|----------------------|
| `AutoscuolaAppointmentWithRelations` | AllievoHome, IstruttoreHome, TitolareHome, InstructorManage, NotificationOverlay, RescheduleAppointmentSheet, notes screens, LessonsOverview (15) — since 2026-06-24 carries `followVehicle` (auto al seguito); a moto lesson reserves **2 vehicles** (moto + follow car). Since 2026-07-20 carries `cancelledAt/penaltyAmount/penaltyCutoffAt/lateCancellationAction` (dal ramo backend `light`), consumati da `LessonsOverview` segmento "Annullate". Since REG-399 carries `motoLessonType` (`'birilli'\|'strada'\|null`) — guide **individuali**: selettore in creazione (`BookingForm`), riga read-only `manage-lesson-details`, chip `StudentNotesDetailScreen`. Since REG-406 carries `groupLessonMotoType` (annotazione bootstrap agenda) per le guide di **gruppo moto** — selettore in creazione (`CreateGroupLessonScreen`), riga read-only `manage-group-lesson`, badge chip `DayItinerary`; vedi [features/moto-lesson-type.md](features/moto-lesson-type.md). Display it wherever `vehicle.name` is shown. |
| `InstructorClusterSettings` | Settings, InstructorAvailability, IstruttoreHome, InstructorNotes, CreateExam, ClusterSettings, InstructorManage, PublicationModeEditor (9) |
| `AutoscuolaSettings.agendaShowVehicle` (REG-633) | WeeklyAgendaView via `src/utils/agendaVehicle.ts`; scritto da `AppearanceSettingsScreen` (endpoint scoped `agenda-colors`). |
| `AutoscuolaSettings.agendaColor*` (`agendaColorCriterion`/`Overrides`/`Exceptions`) | `WeeklyAgendaView` via `src/utils/agendaLook.ts` → `src/utils/agendaColors.ts` — colore blocchi guida in agenda. Già nel payload di `GET /api/autoscuole/settings`. Vedi [features/agenda-block-colors.md](features/agenda-block-colors.md). |
| `AutoscuolaStudent` | NotificationOverlay, CreateExam, notes screens (7) |
| `AutoscuolaAppointment.manualPaymentStatus` / `creditApplied` / `paymentRequired` | `StudentPaymentsScreen`, `StudentNotesDetailScreen` (conteggio "da pagare") via `src/utils/lessonPayments.ts` (REG-450). **Solo ramo full** di `getAppointments`. Vedi [features/lesson-payments.md](features/lesson-payments.md). |
| `AutoscuolaAppointment.paymentHistory` (REG-637) | `StudentPaymentsScreen` (tocco sulla riga → foglio «Guida», REG-825) e `manage-lesson-details` (riga «Pagamento» con «Storico»). Solo staff, solo `getAppointments({ studentId })` ramo full. Regola gemella `src/utils/paymentHistory.ts` ↔ `reglo/components/pages/Autoscuole/LessonPaymentTrail.tsx`. |
| `AutoscuolaSettings.roadEnabled` + tipi `Road*` (REG-638) | `useRoadEnabled` (vale solo `=== true`) → `RoadController` (AuthGate), `IstruttoreHomeScreen` (live card), `app/road/*`, `lesson-detail` (allievo, `RoadDetail`). Contratto: `reglo/docs/features/reglo-road.md`. |
| `NotificationItem` | NotificationOverlay, NotificationInboxScreen, notificationStore (3) |

## Feature Adjacency

### Booking Flow
- → **Notifications**: booking success can trigger proposal/confirmation notifications
- → **Settings**: booking governance (limits, cutoff, actors) configured in settings
- → **Backend**: `createBookingRequest()`, `getAvailableSlots()`, `getBookingOptions()`

### Guide annullate (vista allievo)
- **Componente condiviso** `src/components/ledger/LedgerUI.tsx` (`LedgerFilterBar`, `StateGlyph`, `TONE`, stili `ledger`) usato da `StudentPaymentsScreen` **e** `LessonsOverview`. Toccarlo cambia ENTRAMBE le schermate. `formatEuro` accetta `number | string` perché i `Decimal` di Prisma arrivano come stringa: era la causa del crash REG-511, e sta qui perché ne esista una sola copia.
- **Componente condiviso** `LessonsOverview` (filtri Tutte | Programmate | Svolte | Annullate, REG-510) usato da 2 punti d'accesso: `home/all-lessons` (sheet seedato, card tappabili via `allLessonsStore`) e `settings/le-tue-guide` (Profilo allievo, non tappabili). Cambiare `LessonsOverview` impatta ENTRAMBE le route — **lo storico compare quindi in entrambe**, mentre la Home allievo resta senza guide passate (finestra −7 giorni, invariata).
- → **Booking Flow**: le "Programmate" sono le guide future dell'allievo; il tap sulla card home riapre il dettaglio guida.
- → **SettingsScreen** (Profilo allievo): la voce "Le tue guide" è nel `renderStudentContent`; toccare le righe del Profilo può nasconderla/spostarla.
- → **Backend (`reglo`)**: nessun endpoint nuovo — `getAppointments`/`useAppointments` con `status:'cancelled'` + `light`. Il segmento Annullate filtra `cancellationKind === 'manual_cancel'` (esclude `record_cleanup`/organizzative). Se cambiano i campi annullamento (`cancelledAt/penaltyCutoffAt/penaltyAmount/lateCancellationAction`) o i valori di `cancellationKind`, aggiornare badge + filtro.

### Availability Editor
- → **Booking Flow**: published availability determines bookable slots for students
- → **Settings**: `availabilityMode` toggle (default vs publication) lives in Settings (chosen there, NOT in the Disponibilità screen)
- → **Backend**: `setDailyAvailabilityOverride()`, `setRecurringAvailabilityOverride()`, `deleteDailyAvailabilityOverride()`, `createAvailabilitySlots()`, `publishWeek()`, `unpublishWeek()`
- **Live tree:** `app/(tabs)/role/` stack → `InstructorAvailabilityScreen` (shell, collapsible BlurView header) → `DefaultAvailabilityEditor` (Orari settimanali per-weekday + Eccezioni; full-stack `scheduleByDay`) or `PublicationModeEditor`. Exceptions edited via the `role/availability-exception` page-sheet (`availabilityExceptionStore`). `InstructorManageScreen` + its `AvailabilityEditor` are **legacy/unmounted** (React-Navigation `TabNavigator`, not in Expo Router tree).

### Swaps
- → **Notifications**: swap offers arrive via push → NotificationOverlay
- → **Booking Flow**: accepted swap changes student's schedule
- → **Settings**: swap enabled flag from company settings
- → **Backend**: `createSwapOffer()`, `respondSwapOffer()`, credit adjustments

### Notifications
- → **ALL features**: NotificationOverlay routes intents to all screens
- → **Agenda istruttore**: nell'app istruttore l'inbox si apre dalla campanella dell'Agenda; `NotificationInboxScreen` mostra l'indietro anche quando è la tab (`INSTRUCTOR`/`INSTRUCTOR_OWNER`). Notifiche raggruppate per giorno (`ClaySection`), stato vuoto `MORALE_ART.aeroplanino` (REG-639).
- → **Backend**: recovery endpoint, push token management
- → **Types**: `NotificationItem` union, `PersistedNotification`, notification store

### Settings
- → **Session & Auth**: «Esci» ed «Elimina account» per istruttore/titolare stanno entrambi nella sezione Account di «Tu» (`MoreScreen`, piano 008: la pagina Impostazioni staff non c'è più); l'allievo li tiene nel Profilo.
- → **Auth/Signup**: card "Codice di invito" in ClusterSettingsScreen; lo stesso codice è accettato dalla registrazione (`SignupSteps`, passo «Codice di invito», wire field `schoolCode`; REG-812) e assegna l'allievo all'istruttore
- → **Availability Editor**: availabilityMode toggle
- → **Instructor Manage**: cluster settings (durations, booking actors, limits)
- → **Backend**: `getAutoscuolaSettings()`, `updateInstructorSettings()`

### Modalità manutenzione (REG-773)
- → **Sessione / AuthGate**: `SessionContext.maintenance` decide se l'app intera è sostituita da `MaintenanceScreen`. Chi tocca `refreshMe`, `setAuthenticated` o il ramo di render di `AuthGate` deve tenere il gate (e la `<Slot/>` smontata in manutenzione).
- → **apiClient**: ogni risposta con `message: "COMPANY_MAINTENANCE"` scatena `refreshMe`. Non trasformare quel messaggio in un errore generico prima che arrivi qui.
- → **Notifications / push**: in manutenzione `registerPushToken` non parte; riparte allo sblocco (dipende da `state.maintenance`).
- → **Settings**: riga solo titolare nel gruppo Account → `more/maintenance`.
- ← **Backend** `GET /api/mobile/me` e login: campo `maintenance` per autoscuola (`describeMemberMaintenance` in reglo).

### Foto profilo + Firma allievo
- → **Profilo allievo** (REG-966): la foto si cambia dal bollino della testata del Profilo (`useProfilePhoto`); la firma si vede solo nel visore dei Documenti e si rifà dal fascicolo. `ProfilePhotoEditor` resta in `more/profile-edit` (staff) e `home/fascicolo-foto`
- → **Session**: `refreshMe()` dopo ogni upload; `user.photoUrl/signatureUrl` arrivano SOLO da `/api/mobile/me`
- → **API Layer**: `apiClient` ora supporta `FormData` (ogni futura modifica al client deve preservare il branch multipart)
- → **Backend web**: download originale/portale nel dettaglio allievo (vedi `reglo/docs/features/student-photo-signature.md`)
- ⚠️ **Build nativa richiesta**: `expo-image-picker` non è nel binario 2.1.0 → NO OTA finché non si builda con bump runtime

### Associazione istruttore via QR (REG-451)
- → **Settings**: riga "Scansiona QR" nel Profilo allievo.
- → **Root layout / AuthGate**: consuma il codice pendente del deep link; `+native-intent.tsx` è il primo file di riscrittura link dell'app (aggiungere lì eventuali altri deep link).
- → **Booking / cluster**: cambiare istruttore cambia le impostazioni effettive se è autonomo → invalidazione globale delle query.

### Pagellino di valutazione (REG-443)
- → **Dettagli guida**: la sezione vive dentro `home/manage-lesson-details`, sotto la valutazione complessiva; se il backend risponde `enabled:false` la schermata resta esattamente quella di prima
- → **StarRating**: ora accetta `total` (3 o 5). La valutazione complessiva continua a passare il default 5 — nessun call-site esistente cambia
- ⚠️ **`StudentNotesDetailScreen` legge gli allievi da `regloApi.getStudents()` → `/api/autoscuole/students`**, NON da `instructor-settings`. REG-458 ci e' inciampato: `lastObtainedLicense` era stato aggiunto a `instructor-settings`, il tipo mobile lo dichiarava sul tipo allievo, e la riga «Gia' conseguita» e' rimasta vuota **per tutti** dal rilascio (8/10) al fix (9/10). Il tipo che promette un campo non garantisce che l'endpoint lo mandi: contratto legato da `tests/e2e/reg458-students-obtained.spec.ts` nel repo web.
- → **Salvataggio**: `ManageLessonDetailsPayload.evaluations` attraversa i DUE opener del foglio (`IstruttoreHomeScreen`, `StudentNotesDetailScreen`): se ne aggiungi un terzo, ricordati di inoltrarlo o i voti si perdono in silenzio
- → **Backend**: contratto `GET /api/autoscuole/appointments/:id/evaluation` + campo `evaluations` nella PATCH dei dettagli (reglo `docs/features/evaluation-sheet.md`)
- → **Tu (MoreScreen)**: la riga "Pagellino" sta nella sezione Lavoro (istruttore) o Autoscuola (titolare), visibile a titolari E istruttori — chi cambia quel gate deve cambiare anche `saveEvaluationSheet` lato reglo, dove sta il permesso vero
- → **Configurazione**: `GET`/`PUT /api/autoscuole/evaluation-sheet` è lo stesso contratto del pane Impostazioni web; il salvataggio SOSTITUISCE l'elenco e ARCHIVIA le voci tolte — le costanti in `src/utils/evaluationSheet.ts` (scale, max 40, 60 caratteri, modello base) sono gemelle di quelle in `reglo/lib/autoscuole/evaluation-sheet.ts` e vanno cambiate insieme
- → **Form sheet nativi**: `evaluation-item` usa `HUG_SHEET` e le misure §13.2.1 del design system (testata 26/26 perché ha titolo+sottotitolo+bottoncini)

### Reglo Road (REG-638)
- **Punti critici (REG-646 → REG-666)**: `drive/punti-critici` (`RoadHotspotsMapScreen`, modale a tutto schermo: mappa + foglio lista; `hotspotMapStore` per il punto da inquadrare, usato anche dalla miniatura di `RoadHotspotSheet` e dalla copertina della tab Road) e `drive/punto-critico` (`RoadHotspotSheet`) leggono `src/road/hotspotsStore.ts`, scaldato dalla tab Road (`HotspotsEntry` in `drive/index`). Il foglio apre `drive/road-percorso` via `roadRouteMapStore`. `RoadMarkerPin` ha `onPress` (nel confronto del memo). Contratto: `reglo/docs/features/reglo-road.md` › Punti critici.
- **Giro della prossima guida (REG-649)**: `src/road/planStore.ts` (`GET /road/plan`) è letto da `drive/index` (riga nel briefing + tappe sulla mappa, pannello agenda), `drive/avvia`, `home/road-invite`, `home/manage-lesson-details` (tutti con `RoadPlanRow`, miniatura; REG-669) e scaldato da `RoadController`; `entryFlow.beginRoadEntry`, `road-privacy` e `enterRoadFree` mandano le tappe scelte (`plan`) a `POST /road/sessions` e `/road/free`. Tipi `RoadPlan*` in `regloApi.ts` = `reglo/lib/autoscuole/road/lesson-plan.ts`. REG-668: il giro modificato è per guida (`appointmentId`) e si salva su `GET/PUT/DELETE /road/plan/saved` (`prefetchSavedPlan`, `savePlanOverride`, `resetPlanOverride`); alla partenza il server lo usa e lo segna `plan.custom` (`roadGuide` non riottimizza).
- **Avvisi delle tappe (REG-650)**: `src/road/planAlerts.ts` gira in `roadStore.ingestPoints` (punti da `tracking.ts`) su `RoadSession.plan` salvato da REG-649; interruttore `planAlertsEnabled` da `/road/state` (`RoadController`); card in `app/road/index.tsx` (accanto ai toast di segnalazione e Road libero); esito in `app/road/riepilogo.tsx` da `planReached` di `POST /road/sessions/:id/end` (backend REG-648, raggio 40 m uguale a `PLAN_REACHED_M`).
- **Mappa del giro in Road (REG-652)**: `src/road/roadGuide.ts` chiama `POST /road/plan/route` (backend REG-648/653: `line`, `order`, `end`) e `GET /road/plan` (`studentHotspots`); `RoadGuideOverlay` usa `RoadMarkerPin` di `RoadMapParts` (anche di `RoadHotspotsScreen` REG-646, nuovo prop `hidden` opzionale) e sta nella MapView di `app/road/index.tsx` a posti fissi; l'ordine delle tappe (`guide.stops`) è anche quello degli avvisi di REG-650.
- **Riaggancio (REG-654)**: `src/road/reroute.ts` gira in `roadStore.ingestPoints` e usa `planProgress.reached` di REG-650 (ora calcolato anche con gli avvisi spenti); il ricalcolo chiama lo stesso `POST /road/plan/route` di REG-652 con `optimize: false` e le tappe rimaste (contratto backend REG-653: `stops: []` ammesso); `RoadGuideOverlay` ha il prop `skipped` e due Polyline in più.
- **Guide moto (REG-753)**: `isMotoRoadLesson` (`src/road/moto.ts`, da `RoadLesson.vehicle.licenseCategory` del backend) decide quadrante (`RoadMotoDial` al posto del cerchio velocità in `LiveControls`), moto 3D (`RoadLiveCar`/`RoadLiveCarMarker` prop `moto`, `motoTopArt`) e invito (`home/road-invite`). `beginRoadEntry` passa da `ensureMotoStrada` (Birilli: a Strada con PATCH `motoLessonType: 'strada'`, oppure parte come Birilli, oppure annulla): tocca tutti gli ingressi in Road (invito, `manage-lesson-details`, `drive/avvia-allievo`, `drive/avvia-parti`). I PNG `assets/road/motos/moto-su-*` si sostituiscono senza codice (`scripts/moto-colori.py`).
- **AuthGate** (`app/_layout.tsx`): il gruppo `road` è ammesso accanto a `(tabs)`; `RoadController` instrada su `/road` finché `roadStore.phase !== 'idle'`. Toccare l'AuthGate può buttare fuori da Road a metà guida.
- **Pagellino (REG-443)**: `manage-lesson-details` ha la variante `road` (solo pagellino, CTA nera) ed è registrato anche in `app/road/` (re-export) + `select-options(-long)`. Cambiare il foglio cambia anche il pagellino di Road; cambiare il calcolo «N voci su M» del riepilogo richiede `AppointmentEvaluation` (`getAppointmentEvaluation`).
- **IstruttoreHomeScreen** (WeeklyLiveCard rimossa il 28/10 con la vista settimana): prop `onEnterRoad` solo se la guida «In corso» è la `eligibleLesson` di `/road/state`.
- **lesson-detail (allievo)**: blocco «Il tuo percorso» solo per guide `completed`; il server decide visibilità (`studentNotesEnabled`).
- **entry.ts**: è il `main` del package e definisce il task GPS prima di Expo Router: rimuoverlo rompe il tracking in background.
- **Nativo**: `react-native-maps`, `expo-location`, `expo-task-manager`, `expo-keep-awake` → runtime 2.4.0; nessun OTA che li usi può andare ai binari 2.3.0.

### Exam Creation
- → **Booking Flow**: exam is a special appointment type
- → **Settings**: reads cluster config for student grouping
- → **Backend**: `createExam()`, `getStudents()`, `getInstructorSettings()`
- → **Pronto per l'esame**: il picker (`select-exam-students`) differenzia i pronti (badge + anello + ordine); flag non vincolante

### Esito esame (REG-513)
- → **Foglio esame istruttore** (`home/exam-manage`): pastiglia sulla riga + "Registra esito" nel menu •••. Non chiede il numero di patente (lo inserisce il web).
- → **Dettaglio allievo** (`StudentNotesDetailScreen`, rotte `home/student-detail` + `notes/[studentId]`): pastiglia dell'esito sulla riga dell'esame nello storico, toccabile per registrarlo/cambiarlo. Ricarica `loadData()` dopo il salvataggio (la fase in testa cambia insieme all'esito). Menu e regole condivisi in `src/utils/examOutcome.ts`.
- → **Picker allievo della prenotazione**: un **idoneo** porta l'allievo a PATENTATO, che il picker esclude (mostra solo PRATICA, REG-499). Chi segna un idoneo non troverà più quell'allievo fra i prenotabili.
- → **Pronto per l'esame**: `examReady` si azzera uscendo da PRATICA, quindi un idoneo lo spegne.

### Pronto per l'esame (exam-ready)
- → **Notes (istruttore)**: toggle in `StudentNotesDetailScreen` (solo PRATICA), `setStudentExamReady`
- → **Exam Creation**: badge "Pronto" nel picker + ordine pronti-in-cima
- → **Backend**: `PATCH /api/autoscuole/students/:id/exam-ready`; `AutoscuolaStudent.examReady`, `getInstructorSettings().students[].examReady`

### Group Lessons (manage)
- → **IstruttoreHome**: `openGroupLessonManage(groupLessonId)` opens `home/manage-group-lesson` (page sheet) from both the day-detail card and the hour-grid card (`openLessonDrawer` short-circuit on `type==='group_lesson'`). Refreshes via `loadData()` on `onChanged`.
- → **Pickers (reused)**: `manage-lesson-instructor` (instructorPickerStore), `select-options` (optionsPickerStore — veicolo / durata / aggiungi-allievo), `select-date` (dayPickerStore), `time-picker` (timePickerStore). Changing any of these shared picker stores/routes affects this modal too ⚠️ `OptionsPickerSheet` dal 14/10/2026 (REG-617) mostra **da solo** un campo di ricerca oltre le 8 voci, ma **solo nella variante `scrollable`**: chi aggiunge un picker lungo ce l'ha gratis, chi tocca il componente deve ricordare che un `fitToContents` non si rimisura a ogni lettera. Lo stato vuoto è per-chiamata (`emptyLabel`), perché il foglio serve allievi, veicoli e durate. Dal 27/10/2026 (REG-636) le voci possono avere `subtitleTone` (verde/arancio con pallino o icona scambio) e `trailingInitials`, e il foglio una `footnote` sotto la lista — usati dal picker moto dei gruppi, opzionali per tutti gli altri.
- → **Backend**: `getGroupLesson` (GET, now returns `participants[].notes`), `updateGroupLesson` (PATCH — applies to all participants), `cancelGroupLesson`, `add/removeGroupLessonParticipant`, `inviteToGroupLesson`, `getEligibleGroupLessonInvitees`, `getInstructors`, `getVehicles`.
- → **Notes (per-allievo, 2026-06-16)**: the roster (`manage-group-lesson-participants`) writes a per-student note via `updateAppointmentDetails(appointmentId, {notes})` on the seat appointment. The student reads it in **StudentMyNotes** (teal `group_lesson` card) — same `getAppointments` path, no new endpoint.
- → **Vehicles**: vehicle picker subtitle uses `plate` + `licenseCategory`; gated on `settings.vehiclesEnabled`.

### Instructor Manage
- → **Availability Editor**: overlaps in override management (MiniCalendar, RangesEditor)
- → **Notifications**: appointment changes trigger push
- → **Notes**: appointment editing includes notes/ratings
- → **Backend**: 15+ API functions (appointments, availability, settings)

### Agenda istruttore (REG-639 clay)
- → **Creazione dall'agenda (REG-671)**: blocco fantasma → card dei tipi → `handleCreateAt` → `home/quick-student` → `home/quick-guide` (Guida), `home/quick-block` (Blocca/Teoria), `home/create-exam`, `home/create-group-lesson`.
- → **Colori blocchi agenda**: `agendaLook` / `agendaColors` (vedi sotto).
- → **Availability Editor**: le finestre di disponibilità (21 × `getAvailabilitySlots`, ricaricate per **settimana**, non per giorno) disegnano la tinta di disponibilità della griglia; dopo una modifica alla disponibilità il focus ricarica i dati.
- → **Group Lessons / Exam Creation / Esito esame / Instructor Manage / Lezione teorica**: tutti i fogli di gestione si aprono da qui (`manage-lesson-details`, `exam-manage`, `manage-group-lesson`, `add-action` «Nuovo»), tutti `FORM_SHEET` + `<FormSheet>`.
- → **Notifications**: campanella (`InboxBellButton`) in testata nell'app istruttore; l'inbox ha l'indietro anche da tab.

### Colori blocchi agenda (criterio Aspetto)
- → **Agenda istruttore** ([agenda-istruttore.md](features/agenda-istruttore.md)): dal 29/10 (REG-639) il blocco è a fondo pastello pieno, senza bordo, con ombra morbida in tinta (`agendaLook.guideLook`) nella griglia `WeeklyAgendaView`; il colore è esattamente quello di «Aspetto agenda», blu compresi (Tiziano 29/10). Esami/gruppi/blocchi e stati annullata/assente non passano dal criterio. (`DayItinerary` / `itinCard` eliminati, storico.)
- → **Settings**: legge `agendaColor*` da `AutoscuolaSettings` (`GET /api/autoscuole/settings`). Lettura ovunque; **scrittura staff (istruttori + titolari)** dal pannello `AppearanceSettingsScreen` (`Altro → Aspetto agenda`, gate `isInstructor||isOwner`) via endpoint **scoped** `PATCH /api/autoscuole/agenda-colors` → `regloApi.updateAgendaColorSettings` + `setQueryData` sulla cache `useAutoscuolaSettings` (le agende rileggono). Il picker colori è `more/color-picker` (`colorPickerStore`). Backend scoped `updateAgendaColorSettings` (`canManageAgendaColors`) scrive solo i 3 campi → permesso allargato in sicurezza.
- → **Student moto experience / Vehicles**: le eccezioni usano `student.licenseCategory`/`transmission`/`examReady` + `isMotoLicenseCategory`. Se cambiano quei campi o gli hex/soglie web (`reglo/lib/autoscuole/agenda-color-criterion.ts`), aggiornare `src/utils/agendaColors.ts` in parallelo (palette duplicata client-side).
- → **Backend**: nessuna modifica (dati già esposti).

### Lezione teorica (agenda)
- **È un** `InstructorBlock` con `reason:"theory_lesson"` (endpoint `createInstructorBlock` riusato; nessun tipo/route nuovi)
- → **Quick-book**: condivide `BlockForm`/`blockSheetStore` (`kind`); NON nel segmentato quick-book (solo menu ＋)
- → **Instructor Manage / agenda**: rendering in `IstruttoreHomeScreen` (giornaliera + dot), `DayItinerary`, `WeeklyAgendaView` (`weeklyAgenda.BLOCK_PRESENTATION.theory`) — card piena in tinta, non muted
- → **Backend**: nessuna modifica; passa dai check di disponibilità esistenti

### Pagamenti guide (REG-450)
- → **Lista Allievi (`InstructorNotesScreen`)**: seconda riga con «N da pagare» (`isLessonUnpaid` sulle guide della lista, manuale da `getAutoscuolaSettings`); nero 600 solo da 3 guide in su. REG-840: con `lessonCreditUnit === 'minutes'` («Le guide si contano: a tempo») scrive «1 h 30 da pagare» (`unpaidLessonMinutes`, gemella di `lessonMinutes` web).
- → **Dettaglio allievo (`StudentNotesDetailScreen`)**: ci vive il blocco "Pagamenti" (visibile SOLO in modalità manuale) e da lì si apre `student-payments`. Chi tocca `loadData` deve continuare a riempire **`allAppointments`** (storico GREZZO, annullate comprese) e **`paymentSettings`**: la schermata pagamenti non fa fetch propri, legge solo il seed dello store. Se qualcuno rifiltra le annullate a monte, i filtri "Annullate" e le penali tardive spariscono in silenzio.
- → **Due stack**: `student-payments` è registrata in `home/_layout` E `notes/_layout` (la scheda allievo si apre da entrambi). Aggiungerne un terzo significa registrarla anche lì.
- **Regola gemella** `src/utils/lessonPayments.ts` ↔ `reglo/lib/autoscuole/unpaid-auto-block.ts` (`isCompanyManualMode`, `isLessonUnpaid`): stessa definizione di "guida da pagare" che alimenta badge web, contatore lista allievi e **blocco automatico prenotazioni per debito**. Vanno cambiate INSIEME.
- → **Guide annullate**: una annullata con `lateCancellationAction === 'charged'` e `manualPaymentStatus === 'unpaid'` è una guida **da pagare**. Se cambiano i valori di `lateCancellationAction`, aggiornare entrambe le copie.
- → **API Layer**: `manualPaymentStatus` arriva SOLO dal ramo **full** di `getAppointments` (il ramo `light` non lo seleziona) — una vista seedata `light` mostrerebbe tutto come non pagato. `lessonCreditsRequired` arriva da `GET /api/autoscuole/settings`.
- → **Session**: l'azione si disegna se `autoscuolaRole` è staff (OWNER / INSTRUCTOR_OWNER / INSTRUCTOR) — `canManageLessonPayments`. **Nessuna restrizione per guida**: dal 18/09/2026 anche l'istruttore segna le guide dei colleghi (l'incasso è amministrativo, non didattico). Se cambi questa regola, cambia anche la gemella BE `reglo/lib/autoscuole/lesson-payments.ts` + il suo test, o il pulsante compare e poi fallisce.
- → **Backend (`reglo`)**: `PATCH /api/autoscuole/appointments/:id/manual-payment` → azione `setManualPaymentStatus`, permesso scoped `canManageLessonPayments` (`lib/autoscuole/lesson-payments.ts`, unit-testato). I **crediti** restano owner/admin (`canManageStudentCredits`): "Copri con credito" del web NON è stato portato su mobile.

### Dettaglio allievo
- → **Pagamenti guide**, **Pagellino**, **Esito esame**, **Reglo Road**, **Percorsi patente**: tutte agganciate alle righe di `LessonHistoryRow`; il foglio `lesson-history` usa gli stessi handler via `lessonHistoryStore`. Vedi [features/dettaglio-allievo.md](features/dettaglio-allievo.md).

### Notes
- → **Instructor Manage**: notes are part of appointment detail editing
- → **Backend**: `getLatestStudentAppointmentNote()`, `updateAppointmentDetails()`

### Quiz Teoria
- → **Settings**: legge `quizSeats` / `phasesEnabled` / `autoAssignQuizOnSignup` via `/api/autoscuole/me`. Il legacy `quizEnabled` resta come fallback difensivo per backend più vecchi.
- → **Student Phase**: la tab `quiz` è visibile **solo** se `studentPhase === TEORIA && hasQuizAccess === true`. In AWAITING / PRATICA / PATENTATO la tab è nascosta.
- → **Tab Layout**: conditional quiz tab in `_layout.tsx`, con `hasQuizAccess` come segnale primario.
- → **Backend**: 7 API functions (chapters, sessions, answers, stats)
- → Self-contained: QuizContext holds session state, 3 screens

### Percorsi patente multipli (REG-458)
- **`useStudentPhase().obtainedLicenses`** (da `/api/autoscuole/me`) → `AllievoLicensedScreen`, che ora nomina la patente conseguita invece di un generico "hai concluso".
- **`obtainedLicenses`** sull'elemento `students` di **`/api/autoscuole/students`** (`regloApi.getStudents()`) → chip «ha già A2» sul fronte e riga «Già conseguita» sul retro della scheda di `StudentNotesDetailScreen`.
  ⚠️ **Era documentato (ed era scritto) su `/api/autoscuole/instructor-settings`, che quella schermata NON legge.** Il tipo mobile dichiarava il campo, il backend non lo mandava, TypeScript non poteva accorgersene: la riga è rimasta vuota **per tutti** dal rilascio (8/10) al fix (9/10). Lo stesso fatto esce da tre endpoint diversi (`/me` per l'allievo, `/students` per l'istruttore, i server action per il web): **prima di aggiungere un campo, verifica quale dei tre legge la schermata.**
  E non sono «tutte le conseguite» ma `licensesObtainedBeforeCurrent()`: in produzione 71 patentati su 72 hanno un percorso solo, e mandare anche quello voleva dire scrivere «ha già la B» accanto al chip «B · Manuale». Legato da `../reglo/tests/e2e/reg458-students-obtained.spec.ts`.
- Nuovo kind di notifica **`license_path_started`** (inbox + push). NON riusare `student_phase_change` per un riavvio: direbbe «le tue **prime** guide» a un patentato.
- REG-812: `PhaseTimeline` e le icone `assets/icons-3d/` sono state tolte; il percorso in `AllievoAwaitingScreen` è una `ClayList` con le icone del set attuale (fase fissa AWAITING).
- **Il filtro per percorso vive su quattro superfici** e il bug è ricomparso identico a ogni superficie dimenticata: web (`AutoscuoleStudentsPage`, `ConsorzioStudentDrawer`), app allievo (`LessonsOverview`), app istruttore (`StudentNotesDetailScreen`). Regola unica: `lessonsPathFilterId()` — gemello mobile in `src/utils/licensePaths.ts`, **da tenere allineato** col web (i test stanno solo lì).
- ⚠️ **Il movimento è parte del filtro, non una rifinitura.** In entrambe le liste la dissolvenza dipende da una **chiave** che deve contenere il percorso: in `LessonsOverview` la chiave della lista conteneva il tab ma non il percorso, e «Vedi tutte» faceva comparire le guide vecchie di scatto. Un solo movimento (l'altezza che scorre, `duration` + `easing`, **mai `springify()`**) e per il resto solo opacità: la versione con molle e cascate è stata bocciata a schermo. Dettagli e curve in `features/guide-annullate.md`.
- Backend: `../reglo/docs/features/license-paths.md`.

### Student Phase
- → **Quiz Teoria**: tab visibile solo in TEORIA + `hasQuizAccess`; CTA della home TEORIA portano direttamente al quiz.
- → **Booking Flow**: tab Agenda nascosta in AWAITING e TEORIA + booking server-side bloccato (messaggi distinti per AWAITING vs TEORIA).
- → **Tab Layout**:
  - AWAITING → solo `home` (niente settings, notes, quiz)
  - TEORIA → `home` + `quiz` (se `hasQuizAccess`) + eventualmente `notes`
  - PRATICA → `home` + `guide` + `swaps` (tab «Passaguida», se `swapEnabled`) + `settings` (REG-786; `home/swaps` resta per i link vecchi). `StudentSwapsScreen` legge `useStudentSwaps` + `useAppointments`: chi cambia `swapBlockReason`, `swapDetailStore` o il riepilogo `home/swap-detail` tocca anche la tab.
  - PATENTATO → solo `home`
- → **Notifications**: due `kinds` (`theory_exam_countdown`, `theory_quiz_inactivity`) inbox-only.
- → **Home routing**: `RoleHomeScreen` usa la fase per scegliere fra `AllievoAwaitingScreen`, `AllievoTheoryHomeScreen`, `AllievoHomeScreen`, `AllievoLicensedScreen`.
- → **Backend**: `GET /api/autoscuole/me` (arricchita di `phasesEnabled`, `hasQuizAccess`, `autoAssignQuizOnSignup`), `POST /api/mobile/auth/student-register` (decide fase + seat in transaction), `updateStudentPhase` + `grantQuizSeat` + `setAutoAssignQuizOnSignup` (tutte web/owner only).

### Recensione sugli store (REG-842)
- → **Tab Guide allievo**: `StudentGuideScreen` passa `completedCount` a `doneLessonStore`; `StudentDoneLessonSheet` chiede alla chiusura. Un nuovo opener del foglio senza `completedCount` non chiede mai (voluto: `home/lesson-detail` non lo passa).
- → **Student Phase**: `AllievoLicensedScreen` chiede alla prima visione (4 s). Se cambia il routing della fase PATENTATO, la richiesta va spostata con lei.
- → **Dettaglio allievo / foglio Guida** (`manage-lesson-details`, `saveSheet`): Presente salvato conta per l'istruttore. Se cambia `input.status` o il valore `checked_in`, cambia il conteggio.
- → **Reglo Road**: `src/road/pagellino.ts` conta il pagellino salvato online (non quello in coda offline).
- → **Build nativa**: `expo-store-review` è un modulo nativo; il servizio lo carica con `requireOptionalNativeModule`, quindi un OTA su binari senza modulo non crasha (no-op). Vedi [features/store-review.md](features/store-review.md).

### Locations
- → **Booking Flow / Instructor Manage**: i luoghi vengono scelti quando si prenota/crea una guida (`LocationPickerSheet`, `InlineLocationPicker`, `IstruttoreHomeScreen` chiamano anch'essi `getLocations`, ma non condividono ancora `useLocations`).
- → **Settings**: raggiungibile da "Altro" (istruttore/owner).
- → **Backend**: `getLocations`/`createLocation`/`updateLocation`/`deleteLocation`. Google Places via `EXPO_PUBLIC_GOOGLE_MAPS_API_KEY`.
- Form migrato da `BottomSheet` custom (`LocationFormSheet`, eliminato) a route formSheet `more/location-form` (store-driven).

### Instructor Hours
- → **Settings / Cluster**: la finestra "orario di lavoro" che definisce le ore *fuori orario* arriva dalle impostazioni istruttore/azienda.
- → **Backend**: `GET /api/autoscuole/instructor-hours` (settimanale + mensile). Hook cache-first `useInstructorHours` per settimana.

### Vehicles
- **Owner + Instructor condividono `VehiclesScreen`** (impl unica): `OwnerVehiclesScreen`/`InstructorVehiclesScreen` sono wrapper sottili; il route `more/vehicles` smista per ruolo. Lista flat (header large-title blur collassabile, righe icona+nome+targa, tap → form, `•••` → ActionSheet attiva/disattiva).
- Form migrato da `BottomSheet` + `TimePickerDrawer` a route formSheet `more/vehicle-form` (store `vehicleFormStore`, seed-and-callback `onChanged`) + route `more/time-picker` (`timePickerStore`).
- → **Backend**: `getVehicles`/`createVehicle`/`updateVehicle` (name/plate/status) e `deleteVehicle` (= soft-delete, status inattivo). Disponibilità via `get/create/deleteAvailabilitySlots` (`ownerType: 'vehicle'`), orizzonte `settings.availabilityWeeks`.
- → **Availability Editor / Booking**: la disponibilità del veicolo concorre agli slot prenotabili; cambia gli slot mostrati in prenotazione.
- **Veicolo fisso per istruttore (1:1, 2026-06-09)**: tutto in `more/vehicle-form` (sezione Veicoli, NON nei cluster). Titolare → picker "Istruttore assegnato" (`isOwner`, lista da `getInstructors`); istruttore → toggle "Assegna a me" (`session.instructorId`; bloccato se il veicolo è di un altro). Toggle `followsInstructorAvailability` nel form. BE riassegna automaticamente (rilascia il veicolo precedente dell'istruttore). → **Quick-book** (`IstruttoreHomeScreen`/`bookingSheetStore`): `defaultVehicleId` precompilato col veicolo fisso, modificabile. → **Backend** `updateVehicle({assignedInstructorId, followsInstructorAvailability})`.
- **Categorie patente (B/BE/AMQ/B1/C/CE/D/DE/AM/A1/A2/A + cambio, 2026-06-09, 2° mattone; quadricicli dal 03/10/2026 REG-588)**: veicolo = una categoria + un cambio (picker in `more/vehicle-form`, costanti `src/utils/license.ts`, badge in `VehiclesScreen`). L'idoneità dell'istruttore è **derivata dal veicolo** (nessun campo istruttore). Il percorso dell'allievo (`CompanyMember.licenseCategory/transmission`) lo imposta il **titolare da web** (no edit allievo su mobile); arriva in `StudentPhasePayload` come info. Matching BE **gated su `vehiclesEnabled`**. → **Tipi** `AutoscuolaVehicle`/`Create|UpdateVehicleInput`/`StudentPhasePayload`. → **Quick-book** invariato.

### Primo accesso (allievo creato col telefono)
- → **Session & Auth**: `firstAccessComplete` restituisce `AuthPayload` come il login → `applyAuthPayload`; se cambia la shape di `AuthPayload` aggiorna login, reset e primo accesso insieme.
- → **LoginScreen / passo del codice** (`SignupSteps`, «Mi ha già iscritto l'autoscuola»; dal piano 008 non più `AuthWelcomeScreen`): punti d'ingresso «Primo accesso»; il login riconosce `code: "ACTIVATION_REQUIRED"` e apre il flusso col numero.
- → **AuthGate** (`app/_layout.tsx`): `first-access`, `country-picker` e `student-day` in `allowedAuthLeaves`.
- → **Percorso unico / Registrazione** (REG-819): il Primo accesso gira su `src/flow` (`FirstAccessFlow`) e monta i passi del catalogo di `SignupSteps.tsx` (nome, email, password, data di nascita, disponibilità). Toccare quei passi, `FlowShell` o `buildSteps` cambia registrazione E Primo accesso.
- → **PhoneField** (`src/components/PhoneField.tsx`, condiviso): Primo accesso, `LoginScreen`, `PasswordResetScreen`; apre `(auth)/country-picker`. Cambiarlo tocca tutti e tre.
- → **Backend**: `POST /api/mobile/auth/first-access/{start,complete}`, login che accetta il telefono nel campo `email`. OTA-safe.

### Password Reset
- **`PasswordResetScreen`** (sheet iOS / inline Android): 3 step email o telefono→codice (sempre via email)→password, riusa `AuthField` + `ToastNotice` + un suo campo codice (la registrazione usa `CodeBoxes`, REG-812).
- → **Session & Auth**: usa `SessionContext.applyAuthPayload` per l'auto-login; se cambia la shape di `AuthPayload` aggiorna login + reset insieme.
- → **LoginScreen**: `onForgot` apre la route per piattaforma (`password-reset-sheet` / `password-reset`); entrambe in `allowedAuthLeaves` (`app/_layout.tsx`).
- → **Backend**: 3 route `POST /api/mobile/auth/password-reset/*`. OTA-safe (nessun modulo nativo nuovo).

### Onboarding allievo (REG-802, sostituisce il Phone Gate)
- **`app/onboarding`** — una rotta (`SessionFlow`, percorso unico) con i passi decisi dal server (`/api/mobile/me` → `onboarding.steps`); l'`AuthGate` (`app/_layout.tsx`) ci porta finché ce ne sono, PRIMA delle tab (e quindi prima del gate del percorso patente).
- → **Session & Auth**: `SessionContext.onboarding` (`resolveOnboarding`), letto anche dopo il login (`applyAuthPayload` chiama `/me` per gli allievi) e al ritorno in app dopo 30 min; `setOnboarding`. Chi cambia `MePayload`/`AuthPayload` o l'AuthGate deve preservarlo.
- → **Percorso unico (REG-819)**: `src/flow` (`buildSteps`, `FlowProvider`, `FlowShell`) è il motore di registrazione, Primo accesso e onboarding a sessione aperta (dal 28/11); cambiare l'ordine o le chiavi dei passi in `steps.ts`, il guscio o la bozza locale (`src/flow/draft.tsx`, AsyncStorage `reglo.flow.draft.*`) cambia tutti e tre. Chi aggiunge un campo sensibile a una bozza deve toglierlo in `pick`. Vedi [features/percorso-unico.md](features/percorso-unico.md).
- → **Disponibilità solo a chi prenota (REG-837)**: il passo `availability` c'è solo se il server lo chiede (`onboarding.steps`, `first-access/start` → `due`, `student-register/check` → `due` / `dueByLicense`). In registrazione dipende anche dalla patente scelta (`signupAvailabilityDue`, `SignupLicenseWatch`): chi tocca il passo «patente» o `buildSteps` guardi che il riepilogo non mostri né mandi le disponibilità quando il passo non c'è.
- → **First Access**: lo scheletro `FirstAccessStepScreen` non esiste più (il file tiene solo `fadeIn` / `fadeOut`, importati da molte schermate); il Primo accesso sta sul percorso unico, ha il passo `availability` e manda `availability` o `availabilityLater` a `first-access/complete`, quindi dopo non apre più l'onboarding.
- → **PhoneField**: `pickerHref` (il foglio «Prefisso» va registrato nello stack dove sta il campo), soglia +39 a 9 cifre, `formatNational`.
- → **Settings**: Profilo › Disponibilità = `StudentAvailabilityScreen` (pagina piena); `settingsStore` non ha più i campi delle disponibilità.
- → **Settimana a riquadri (REG-819)**: `StudentAvailabilityPicker` + `StudentWeekGrid` + `utils/studentGrid` sono l'UNICO editor delle disponibilità dell'allievo, montato da registrazione (`SignupSteps`), onboarding (`OnboardingAvailabilityStep`), Primo accesso (`SignupAvailabilityStep` dentro `FirstAccessFlow`) e Profilo (`StudentAvailabilityScreen`); `StudentWeekCard` sta nei riepiloghi (registrazione, onboarding) e nel foglio dello staff. Il foglio `StudentPreciseSheet` è la rotta `student-day` di quattro stack. Toccarne uno cambia tutti; il limite di orari distinti al giorno arriva dal server (`rules.maxPerDay`, 4 dal backend REG-819).
- → **Dettaglio allievo**: riga «Disponibilità» + foglio staff `student-availability` (stack home, notes, road).
- → **Backend**: `GET /api/mobile/me` (`onboarding`), `POST /api/autoscuole/me/onboarding`, `GET|PUT /api/autoscuole/me/availability`, `POST .../snooze`, `GET /api/autoscuole/students/:id/availability`. Vedi [features/onboarding-allievo.md](features/onboarding-allievo.md).

### License Path Gate (REG-410)
- **Percorso patente** (REG-812): non più `LicensePathGateScreen` nelle tab ma step `license` dell'onboarding (`SignupLicenseStep` + `SignupTransmissionStep` dentro `SessionFlow`, salvato da `save`); `(tabs)/_layout.tsx` tiene solo la rete di sicurezza che apre lo step se `needsLicensePath` arriva senza step.
- → **Student Phase**: `needsLicensePath` viaggia su `StudentPhasePayload` (`useStudentPhase`). Ortogonale alla fase: precede la home per-fase. Chi cambia `StudentPhasePayload`/`useStudentPhase`/`_layout.tsx` deve preservarlo.
- → **Session & Auth**: legge `activeCompanyId`, salva con `regloApi.setLicensePath` poi `invalidateQueries(studentPhase)` + `refreshMe()`; "Esci" usa `signOut`.
- → **Onboarding allievo (REG-802)**: viene prima (l'AuthGate porta in `app/onboarding` finché ci sono step). Vedi [features/license-path-gate.md](features/license-path-gate.md).
- → **Backend**: `GET /api/autoscuole/me` (`needsLicensePath`), `PATCH /api/autoscuole/me/license-path`, `student-register` (`selfRegistered`, niente seed licenza).
- ⚠️ Cambio prodotto (REG-410): il "Tipo di cambio" è **obbligatorio** (nessun default, CTA bloccata finché categoria+cambio non scelti).

## Cross-Repo Impact

When `../reglo/` backend changes:

| Backend change | Mobile files to update |
|---------------|----------------------|
| New/changed API response field | `src/types/regloApi.ts` + all consuming screens (grep for type) |
| New notification kind | `notifications.ts` types → `NotificationOverlay` handler → `NotificationInboxScreen` rendering |
| Changed endpoint URL/params | `src/services/regloApi.ts` function |
| New instructor setting | `InstructorClusterSettings` type + 9 consuming screens |
| Changed appointment status values | Status-dependent rendering in 14 files |
| New lesson type | `src/utils/lessonTypes.ts` + screens showing lesson type labels |
| Student phase model change | `src/types/regloApi.ts` (StudentPhasePayload), `useMyPhase`, `useStudentPhase`, `_layout.tsx`, `RoleHomeScreen` |
| New theory reminder push kind | `src/types/notifications.ts` + `NotificationInboxScreen` (title + subtitle; niente icona per tipo dal 28/10) |

### Group Lessons MOTO (kind="moto", 2026-06-25)
- → **Backend**: a moto group has a moto **fleet** + one shared **follow car**; each participant gets an auto-assigned moto (mixed categories OK). Types `GroupLesson.kind/followVehicle*/fleet`, `GroupLessonParticipant.vehicleName/licenseCategory`, `CreateGroupLessonInput.kind/vehicleIds/followVehicleId` (`src/types/regloApi.ts`). Service `createGroupLesson`/`updateGroupLesson` forward the new fields.
- → **CreateGroupLessonScreen**: Standard/Moto segmented toggle; moto = multi-picker fleet (`optionsPickerStore` multi) + follow-car picker; capacity = fleet size; follow car required when `settings.followCarRules` enables a fleet category. Management of participants stays on web.

### Student moto experience (UI moto-aware, 2026-06-26)
- → **Shared chooser** `src/utils/lessonArt.ts` (`lessonArtSource`/`heroArtSource`) + `src/utils/license.ts` (`isMotoLicenseCategory`). Used by: `AllievoHomeScreen` (hero/mini/empty/exam), `home/all-lessons`. Per-guide signal = `appointment.vehicle?.licenseCategory`; fallback = `useStudentPhase().licenseCategory`. Asset auto = `car34Art('rosso')` (REG-819: `icons3d-ai/auto` eliminata), moto = `assets/icons3d-ai/moto.png` (REG-639; le Fluent `fluent-car`/`fluent-motorcycle`/`fluent-racing` sono state eliminate).
- → **Tab Layout**: `_layout.tsx` computes `isStudentMoto` → `GlassTabBar.isStudentMoto` → Home icon `bicycle-outline` (Teoria override wins).
- → **Group Lessons (student view)**: `group-lesson-detail` shows self moto + follow car + "Guida di gruppo moto"; `GroupLessonInvitesScreen` shows "Ti verrà assegnata una moto" (needs backend `getGroupLessonInvites` → `kind`; type `GroupLessonInvite.kind`).
- Category `B` (auto) students: **unchanged** (default car branch everywhere).

### Guide obbligatorie (ore a minuti, REG-838)
- **Una sola regola, del server** (REG-838, dicembre 2026): 6 ore (`REQUIRED_DRIVING_HOURS`) guidate nel percorso in corso, ogni guida coi suoi minuti, a mezz'ore con tolleranza 5' per Road. L'app NON ricalcola l'obbligo del percorso in corso: lo legge da `GET /api/autoscuole/students/driving-progress` (`regloApi.getStudentsDrivingProgress(studentId?)`, tipo `StudentDrivingProgress`). Usata da `InstructorNotesScreen` (riga «2,5/6 h di guida», card esame «Mancano 3,5 ore all'obbligo») e `StudentNotesDetailScreen` (statistica «3,5 /6 h · obbligo guide»). Solo su un percorso chiuso o su «tutte le guide» la scheda conta in locale con `src/utils/mandatoryLessons.ts` (guide completate, stessa regola).
- **«Obbligatoria»** (stato nel foglio `home/manage-lesson-details` e nella lista delle guide sovrapposte, `timelineStatusConfig` in `IstruttoreHomeScreen`; anche `lessonBadge` di `weeklyAgenda.ts`) = solo il flag BE `mandatoryLesson` della guida. Prima del REG-838 era una regola locale («meno di 8 ore, guida di almeno 60'» da `/completed-hours`): tolta. `getStudentsCompletedHours` resta solo per le ore al volante del foglio Road «Con chi guidi?».
- **Giro «memorabile» (28/10/2026, scelta di Tiziano)**: il blocco «Guide obbligatorie» (barra, contatore «6 di 6») è stato TOLTO dal dettaglio allievo e l'anello «4/6» dal foglio «Gestisci guida». Dal REG-838 è tolto anche `studentProgress` dal `manageLessonStore` (contava guide, e a ogni apertura del foglio scaricava 500 guide per niente).
- **Gemella** di `reglo/lib/autoscuole/mandatory-lessons.ts` (dove stanno `studentDrivingProgress` e `mandatoryLessonIds`): le due copie vanno cambiate insieme.
- Prima del 2026-09-18 entrambe le schermate contavano tutte le guide completate/checked_in, comprese quelle da 30 minuti.

## Notifiche esame (REG-604)
- ← **Backend `exam-notifications.ts`**: i testi li decide il backend, l'app li mostra. `data.isExam` / `data.timeSet` nel payload di `appointment_rescheduled`, `appointment_cancelled`, `appointment_location_changed` e `exam_scheduled` servono all'inbox per non scrivere «00:00» su un esame senza orario
- → **`src/utils/examTime.ts`**: `examTimeIsTbd()` è il marcatore unico lato app (`!endsAt`). **Non** `isExamPlaceholder` in `weeklyAgenda.ts`, che è l'esame senza *allievi*
- → **Schermi allievo**: `AllievoHomeScreen`, `exam-detail`, `StudentNotesDetailScreen`, `NotificationInboxScreen`


> 28/10/2026 (REG-638): l'agenda istruttore/titolare ha solo la griglia (`WeeklyAgendaView`). `WeeklyOverview`, `WeeklyLiveCard`, `DayItinerary`, `home/day-detail` e `dayDetailStore` sono stati eliminati: dove sopra o nei feature doc compaiono, sono storici.
>
> 09/11/2026: «Tutti gli istruttori» — corsie affiancate nella griglia (`src/utils/agendaLanes.ts`, cella «+N» → `home/agenda-slot`) e filtro per istruttore. **Superato il 26/11 (REG-794)**: «Tutti» è il giorno della scuola a colonne-istruttore ([features/giorno-della-scuola.md](features/giorno-della-scuola.md)); `home/agenda-scope` e `agendaScopeSheetStore` eliminati.

> 28/10/2026 notte (REG-639): era tornata una vista **Giorno** a lista (`AgendaDayView` + `AgendaDayStrip`), bocciata ed eliminata il 29/10: l'Agenda è **solo la Settimana** (griglia clay, blocchi a fondo pastello pieno). Vedi [features/agenda-istruttore.md](features/agenda-istruttore.md). Le icone Fluent (`assets/icons/fluent-*.png`) sono state eliminate: dove i doc le citano, sono storiche.
| «Disponibilità di X» (REG-794): `InstructorAvailabilityScreen` con `instructorId`, `AbsencesSection`, `useInstructorAvailabilityMode`, `useInstructorAbsences`, `utils/absencePeriods` | Foglio istruttore di Oggi, settimana di un istruttore in Agenda (`AvailabilityButton`), `role/availability-exception` (più giorni, per tutti), `ScrollableMonthsCalendar` (`selectedDates`), `home/sick-leave` (ferie), `publishDayStore.subtitle` | Rotte backend B1 (`instructors/[id]/availability-mode`), `instructor-vacation`, `instructor-blocks`. Vedi [features/availability-editor.md](features/availability-editor.md). |

## REG-862/877 — Il tuo fascicolo (8/12/2026)
- `useMyDossier` → `GET /api/autoscuole/me/fascicolo` (backend `buildAppDossier`): se cambia la forma della risposta, aggiornare `StudentDossierPayload` e `DossierParts`.
- Le tre home allievo (`AllievoHomeScreen`, `AllievoTheoryHomeScreen`, `AllievoAwaitingScreen`) mostrano `DossierHomeCard` solo con `enabled: true` e fascicolo incompleto; nella home pratica il fascicolo è il primo gradino della scala della card protagonista.
- Passi del fascicolo (REG-853…): `TaxCardStep` usa `useDocumentReading` (REG-850, modulo nativo `document-scanner`), `PATCH /api/students/me/personal-data` e `/api/geo/*`; dopo il salvataggio invalida `studentDossier`. `IdentityDocumentStep` (REG-854) usa `/api/students/me/documents` (+ `uploads`, `identity`) e `useDocumentReading().lastPages` per caricare le foto. Il guscio `DossierStepShell` riusa `flow/motion` (REG-819): chi cambia i tempi del percorso unico cambia anche i passi.
- Certificato medico (REG-857, `MedicalCertificateStep`): usa `GET/PUT /api/students/me/medical-certificate` e `GET /api/students/me/medical-history` (backend REG-851/962) più il documento `medical_receipt` su `/api/students/me/documents`; dopo il salvataggio invalida `studentDossier`. Se il backend cambia il controllo del protocollo o il calcolo della scadenza, allineare `src/fascicolo/medicalCertificate.ts` e i suoi test.
- Contratto e privacy (REG-858, `ContractStep` + foglio `fascicolo-contratto-testo`): `GET/POST /api/students/me/contract` (backend REG-858: casella di conferma, registro firme di REG-861); invalida `studentDossier`. Voce `waiting` «In preparazione» senza contratto pubblicato.
- Genitore (REG-860, `GuardianStep`): `GET/PUT /api/students/me/guardian` e `POST …/guardian/link` (backend REG-860: link stabile e testo, niente SMS) → `Share.share`; invalida `studentDossier`. Il secondario di `DossierStepShell` ha `loading`: chi lo cambia controlli anche questo passo. Se il server cambia il controllo del nome, allineare `src/fascicolo/guardian.ts`. La pagina del genitore è web (REG-861).
- Foto e firma del fascicolo riusano `more/profile-edit` (`ProfilePhotoEditor`) e `settings/signature`: chi cambia quelle schermate controlli anche `home/fascicolo-foto` e `home/fascicolo-firma`.
- Quando arrivano i passi REG-853…860: aggiungere la schermata della voce in `dossierScreenFor` (la riga prende la freccia e può diventare protagonista).
- Push «correggi questo dato» (003 #20): `NotificationOverlay` deve portare a `dossierLink(voce, campo)`.

## REG-825 — foglio «Guida» unico (2/12/2026)
- `lessonDetailsStore.guide` è seminato solo da `StudentNotesDetailScreen.openDetails`; lo aprono la riga `LessonHistoryRow` (scheda e «Vedi tutte») e il registro Pagamenti (`studentPaymentsStore.onOpenLesson`). Chi cambia il seed controlli tutti e tre gli ingressi.
- `manage-lesson-details` ha tre vesti: `road` (solo pagellino), `guide` (foglio «Guida»), nessuna delle due (agenda, «Dettagli guida»). Registrato negli stack `home`, `notes`, `road`.
- `PresenceSwitch` è usato dal foglio «Guida» e da `manage-group-lesson-participants`.

## REG-850 — lettura dei documenti sul telefono (8/12/2026)
- `modules/document-scanner` è un modulo nativo locale: serve una build store (nuovo `runtimeVersion`). Il wrapper usa `requireOptionalNativeModule`, quindi sui binari di prima `isDocumentScannerAvailable()` è false e gli OTA non si rompono.
- → **Backend** `POST /api/documents/read` (`reglo/docs/features/lettura-documenti.md`): 403 a modulo Gestionale spento.
- ← **Fascicolo in app** (REG-853 tessera, REG-854 documento): usano `useDocumentReading` e `readingRows` per m05–m07.
- Fotocamera: lo scanner di sistema non usa `expo-camera`; il permesso fotocamera di iOS è già in `app.json`.


## Flusso unico (10/12/2026) — `docs/features/flusso-unico.md`

- **Percorso caldo (piano 008)**: `FlowWarm` (`src/flow/warm.tsx`) cambia l'aspetto dei passi del catalogo `SignupSteps` e dei passi del fascicolo solo col modulo Gestionale; `WaitingRoom` usa `WarmArt` e `SchoolLogo`. Toccare `warm.tsx` cambia registrazione, fascicolo e attesa insieme.
- **AuthGate** (`app/_layout.tsx`): nuovo ramo «iscrizione» dopo l'onboarding; legge `useMyDossier` (cancello) e `enrollmentStore`. Toccare l'ordine dei rami = riprovare registrazione, onboarding e home allievo.
- **Registrazione / Primo accesso / Onboarding** (`SignupSteps`, `FirstAccessSteps`, `SessionFlow`): a fine percorso accendono `enrollmentStore` se il modulo è acceso. `FlowProvider.tailSteps` allunga la linea; `FlowShell.onClose` è la X.
- **Passi del fascicolo** (`src/fascicolo/steps/*`): usati sia da soli (`home/fascicolo-*`) sia in fila (`EnrollmentFlow`). Le uscite passano da `useDossierExit`: mai `router.back()` diretto.
- **Home allievo** (`AllievoHomeScreen`, `AllievoTheoryHomeScreen`, `AllievoAwaitingScreen`): la card è `DossierHomeEntry` («Il tuo fascicolo» oppure «Da sistemare»).
- **«Il tuo fascicolo»** (`FascicoloScreen`): voci rimandate in cima e distinte; il tocco apre i passi da rifare.
- **Backend**: `gestionale` nel codice di invito e nel primo accesso; `redo`, `gate`, `approvedAt` nel fascicolo (REG-865).

### Profilo allievo (REG-966)
- → **Fascicolo**: `useMyProfileData` usa le stesse chiavi di cache dei passi (`personal-data`, `student-documents`, `medical-certificate`, `student-contract`); chi cambia quelle letture controlli anche `src/profile/`. La card «I tuoi dati / Documenti» c'è solo se `/api/autoscuole/me/fascicolo` dice modulo acceso.
- → **Contatti**: `profile-edit?campo=cellulare|nome` (un campo per foglio). Il nome solo a modulo spento: acceso il server risponde 403 `name_locked`.
- → **Avvisi WhatsApp**: la riga del Profilo usa `useWhatsAppAlerts` (stessa logica di `WhatsAppAlertsRow`).
- → **Profilo in attesa**: `AllievoAwaitingScreen` (volto in alto a destra) → `home/profilo`; `useProfileRoutes()` tiene le pagine figlie nello stack di partenza: una rotta nuova del profilo va aggiunta sia in `settings/` sia in `home/`.
- ← **Backend** `/api/mobile/me` e login (`firstName`/`lastName`), `/api/mobile/profile` (nome e cognome separati), `reglo/lib/user-name.ts`.

## Percorso caldo, momenti e home calda (piano 008, 11/12/2026)
- `src/flow/warm.tsx` (`WarmArt`, `WarmGlow`, `FlowWarm`) → passi di `SignupSteps`/fascicolo, `AuthWelcomeScreen`, `WarmMoments`.
- `src/components/fascicolo/WarmMoments.tsx` (`EccotiMoment`, `CiSiamoMoment`) → `EnrollmentFlow` (solo modulo Gestionale); usa `Confetti`/`Pop`/`Rise` di `Celebration.tsx`.
- `src/screens/allievoHome/WarmHome.tsx` → `AllievoAwaitingScreen` (fascicolo approvato, nessuna voce da rifare); dipende da `useMyDossier` (`enabled:false` a modulo spento = home di sempre).
