# Notifications

## What it does
Push notification handling, intent routing, persistent inbox with 30-day expiry.

## Key files
- `src/components/NotificationOverlay.tsx` — always-on overlay, mounted at `app/(tabs)/_layout.tsx`: inbox/badge, push intents, apre i fogli (non disegna più fogli propri: solo il toast)
- `src/screens/SlotOfferSheet.tsx` (rotta `app/(tabs)/home/slot-offer.tsx`) — foglio «Si è liberato un posto»
- `src/screens/LastMinuteSheet.tsx` (rotta `app/(tabs)/home/last-minute.tsx`) — foglio «Posti liberi a breve» / «Posti liberi» di un giorno
- `src/screens/bookingExceptionParts.tsx` — pezzi condivisi dei due fogli (date a parole, righe chiave/valore, successo «È tua»)
- `src/screens/NotificationInboxScreen.tsx` — inbox rendering
- `src/types/notifications.ts` — NotificationItem union, PersistedNotification
- `src/services/notificationStore.ts` — SecureStore persistence, read/dismissed flags
- `src/services/pushNotifications.ts` — Expo Push token management, intent extraction

## Push flow
1. `registerPushToken()` → Expo token → register with backend
2. `expo-notifications` handlers: foreground + tap
3. Intent extracted from `data.kind`
4. Stored in SecureStore, surfaced via `peekLaunchPushIntent()`
5. NotificationOverlay consumes intent → routes to UI

## Notification kinds and handlers
| Kind | UI | Action |
|------|-----|--------|
| `waitlist` (push `slot_fill_offer`) | **Rotta `/(tabs)/home/slot-offer?offerId=…`** (FORM_SHEET) | `respondWaitlistOffer()` accept («Prendi questa guida») / decline («No, grazie»). Vedi «Fogli dell'allievo» sotto |
| `swap` | **Navigates to `/(tabs)/home/swaps`** (no drawer) | Handled in the Scambi section |
| `confirmation` | **Navigates to `/(tabs)/home/swaps`** (no drawer) | Swap-accepted; tracked for inbox/badge only |
| `available_slots` | **Rotta `/(tabs)/home/last-minute`** (FORM_SHEET) | con `data.lastMinute: true` → finestra «ultimo minuto»; senza → `?date=` del giorno della push. `createBookingRequest()` |
| `holiday_declared` | Toast | Acknowledge |
| `weekly_absence` | Toast | Acknowledge |
| `sick_leave_cancelled` | Toast | Acknowledge |
| `appointment_rescheduled` | Toast | Acknowledge |
| `appointment_cancelled` | Toast | Acknowledge |
| `availability_published` | Toast + route | Route to home/booking |
| `exam_scheduled` | Inbox (nessun drawer) | **REG-604**. Esame fissato (`reason: "created"`) o orario appena definito (`reason: "time_set"`): un solo kind, il titolo del push distingue. Niente da accettare → solo posta, come `appointment_rescheduled` |
| `appointment_created` | Inbox (nessun drawer) | **REG-758**. Lo staff (o l'assistente vocale) ha fissato una o più guide: il backend le raggruppa in un avviso solo (`count`, `startsAt` = la prima). Titolo «Guida fissata» / «N guide fissate», sottotitolo «La prima: …». Id **stabile** `created_<appointmentId>` sia nella push sia nel recupero (niente doppioni). Il recupero lo manda solo se `getNotifications` dichiara `supports=appointment_created`: le build vecchie mostrerebbero una riga vuota |
| `student_booked` | Inbox (nessun drawer) | **REG-742**, solo istruttori (anche INSTRUCTOR_OWNER). Un suo allievo si è preso una guida (app, posto liberato, iscrizione a una guida di gruppo) e l'autoscuola ha acceso la riga «Nuova prenotazione» sul web. Titolo «Mario Rossi ha prenotato» / «… si è iscritto» col volto dell'allievo (`personOf`), sottotitolo `whenLabel` (gruppo: «Guida di gruppo · …»). Id **stabile** `student_booked_<appointmentId>` nella push e nel recupero. Il recupero lo manda solo se `getNotifications` dichiara `supports=…,student_booked` (lista separata da virgole, accettata dal backend da REG-742) |
| `student_cancellation` | Inbox + tocco che apre la scheda dell'allievo | **Piano titolare/001 fase 4**, solo titolare. Un allievo ha annullato una sua guida futura: le stesse righe della campanella del web (`AutoscuolaNotification`), solo dal recupero (nessuna push), solo se `getNotifications` dichiara `supports=…,student_cancellation`. Titolo «Mario Rossi ha annullato» col volto, sottotitolo `whenLabel` · istruttore. Id `student_cancellation_<id riga>`; letto/non letto resta del telefono. Vedi [app-titolare.md](app-titolare.md) |
| `lesson_edited_by_colleague` | Inbox + tocco che apre la guida | **REG-830**, solo istruttori. Un collega ha salvato il foglio di una sua guida. Titolo «Guida di <allievo> modificata», testo come la push (`src/utils/lessonEdited.ts`, specchio di `lessonEditedText` nel backend); la riga ha una riga in più (titolo 2, testo 3) perché è una frase intera. Id stabile `lesson_edited_by_colleague_<editId>` → push e recupero non fanno doppioni. Tocco (push o riga) → `openEditedLesson` → scheda allievo con `openLesson` → foglio di quella guida. `subscribePushIntent` ora passa `tapped` (terzo argomento): arrivata = solo elenco, toccata = si apre. A app chiusa l'intento di lancio lo consuma l'overlay istruttore |
| `exam_ready_nudge` | Inbox (Toast) | **Owner-only**. Handler owner-gated in `NotificationOverlay` (`isOwner`). "N allievi pronti per l'esame". Id stabile `exam_ready_nudge_{companyId}` → dedup push/recovery. Overlay ora renderizza anche per titolare PURO (guard rilassato + prop `isOwner` da `_layout.tsx`). |

## «Orario da definire» (REG-604)

Un esame può non avere orario: l'autoscuola fissa la data e comunica la
convocazione a voce. Il backend salva `startsAt` alla **mezzanotte** come
segnaposto e lascia `endsAt` a `null`, quindi chi formatta `startsAt` senza
guardare `endsAt` scrive «00:00». Succedeva in sei punti dell'app allievo.

`src/utils/examTime.ts` → `examTimeIsTbd(appt)`, `EXAM_TIME_TBD`.

| File | Cosa mostrava |
|---|---|
| `AllievoHomeScreen.tsx` | chip ⏱ dell'hero esame e card esame compatta |
| `app/(tabs)/home/exam-detail.tsx` | l'ora grande dell'hero viola (dal 14/12/2026 foglio v2: riquadro Giorno · Ora) |
| `StudentNotesDetailScreen.tsx` | la timeline del pagellino |
| `NotificationInboxScreen.tsx` | *«Spostata al gio 08 ott · 00:00»* |

L'inbox non legge il testo del push: ricostruisce il sottotitolo da
`data.isExam` e `data.timeSet`. Entrambi sono **opzionali** — le notifiche già
in posta da prima del rilascio non li hanno, e in quel caso si comporta come
sempre.

> ⚠️ **Non confondere con `isExamPlaceholder`** (`src/utils/weeklyAgenda.ts`),
> che è `type === 'esame' && !studentId`: quello è l'esame senza **allievi**,
> un altro concetto. Le scritte «Orario da definire» degli schermi istruttore
> sono attaccate a quello. Il marcatore giusto qui è **`!endsAt`**.

**Non toccati**: gli schermi istruttore/titolare, dove «Orario da definire»
funzionava già. `components/LessonsOverview.tsx` e `agendaLessons` /
`visibleAgendaLessons` in `AllievoHomeScreen` formattano l'orario ma sono
**codice morto** (mai importati / mai renderizzati): fuori perimetro.

## Inbox features
- **v2 (fase Agenda-N, 13/12/2026)** — `NotificationInboxScreen` è una `PushPage` per tutti (istruttore, allievo, tab con `noBack`): titolo «Notifiche» senza riga sotto (Tiziano 16/12/2026: via «2 da leggere / Tutte lette», righe di servizio sotto i titoli grandi tolte; il conto lo dà il badge), «Segna tutte come lette» in alto a destra; giorni come titoli di sezione, righe senza card come i messaggi Airbnb (volto 48 se c'è una persona, titolo 16 600 da leggere / 400 grigio letta, dettaglio 14, ora a destra), scorri a sinistra = elimina; vuoto = illustrazione + «Nessuna notifica». Non più FlatList virtualizzata per l'allievo (l'inbox è corta). Il blocco qui sotto descrive la versione clay.
- **Scorri per eliminare (piano 022 J, 19/12/2026, tutti i ruoli)** — la riga è `SwipeToDelete` (`src/components/v2/SwipeToDelete.tsx`): tocco e trascinamento sono gesti di gesture-handler in gara (prima un `Pressable` di RN dentro lo `Swipeable` faceva aprire la notifica con lo swipe). Il trascinamento parte a 10 pt in orizzontale e annulla il tocco; 10 pt in verticale prima = scorre la pagina. La riga, a tutta larghezza, segue il dito; oltre il 40 % (o con uno scatto) haptic e «Elimina» rosso armato; al rilascio esce a sinistra e il suo spazio si chiude sul thread UI (260 ms), poi esce dai dati. L'ultima riga di un giorno chiude il giorno intero (titolo compreso, `useCollapse`). Pressione lunga = tocco. VoiceOver: azione «Elimina». Via le `LinearTransition`/`FadeOut` di Reanimated sulle righe.
- **Lette senza scatti (piano 007, 14/12/2026)** — segnare come letta (una o tutte) anima tutto in ~250 ms senza overshoot: titolo 600 nero → 400 grigio incrociati, volto al 60 %, il bottone «Segna tutte» sfuma, righe eliminate: vedi «Scorri per eliminare» sopra (prima dissolvenza + `LinearTransition`). Badge della campanella (`InboxBellButton`) e della tab Android (`AppTabBar`) entrano/escono in dissolvenza e il numero cambia incrociato; il badge nativo della tab iOS lo disegna il sistema.
- **Lette, rifinitura (piano 011, 16/12/2026)** — misurato sui fotogrammi: (1) nella tab (`noBack`) la barra conteneva solo il doppio segno di spunta e, sparendo, si abbassava a 0 facendo salire la lista: ora `PushPage` tiene la barra alta almeno 44 e il bottone resta montato e svanisce in opacità (`pointerEvents` spenti); (2) le due dissolvenze del titolo erano staccate e con easeOut il titolo passava per il bianco a metà corsa: ora il titolo 600 diventa prima grigio (solo colore, 0–55 %), poi grigio su grigio si scambia col 400 (45–100 %), curva `inOut(quad)` 280 ms: il nero cala sempre, mai due scritte nere sfasate. Righe ferme al pixel per tutta la transizione.
- **Clay v2 (REG-639 notte, 28/10/2026, commit `302f679`)** — `NotificationInboxScreen`:
  - testata come l'Agenda: titolo grande «Notifiche» + riga grigia («Hai
    aggiornamenti da leggere» / «Sei in pari»), «Segna tutte come lette» =
    `ClayIconButton` con `checkmark-done` a destra (solo se ci sono non lette);
  - **indietro** (`ClayIconButton` «back», `testID="inbox-back"`) sempre quando
    la schermata è spinta, e **anche quando è la tab** nell'app istruttore
    (`INSTRUCTOR` / `INSTRUCTOR_OWNER`): lì «Notifiche» non è nella barra, si
    apre dalla campanella dell'Agenda (`InboxBellButton`). Torna indietro o, se
    non c'è storia, a `/(tabs)/home`;
  - **campanella = push nello stack corrente** (REG-639 fluidità, 28/10/2026):
    `home/notifications` dall'Agenda, `drive/notifications` dalla tab Road
    (`useStackBase`), così si chiude con lo swipe indietro nativo; prima saltava
    alla tab nascosta `inbox`. Anche la bolla di `NotificationOverlay` per
    l'istruttore apre `home/notifications`; le righe premute hanno gli angoli
    della card (ritaglio di `ClayList`, `clayRowPadding` + `markClayRow`);
  - **raggruppate per giorno**: una `ClaySection` per giorno («Oggi», «Ieri»,
    poi «Lunedì 26 ottobre», `groupByDay`) con dentro una `ClayList` delle card;
    `ScrollView` semplice (non più `Animated.FlatList`), niente blur;
  - via le icone per tipo (`ICON_MAP`) e le chip colorate: le righe sono solo
    testo (titolo + sottotitolo + ora); swipe per eliminare con l'azione
    «Elimina» in rosso `#C13515` (unico colore);
  - stato vuoto = `ClayEmpty` con l'icona di morale **aeroplanino**
    (`MORALE_ART.aeroplanino`), «Nessuna notifica». Il vecchio
    `fluent-bell.png` è stato eliminato.
- *(Storico, prima del 28/10)* Design-system layout: sticky blur header (back + "Notifiche" + "Segna tutte"), off-white, `Animated.FlatList`, per-kind tinted icon chips (`THEME` map), Fluent `fluent-bell.png` empty state. No beige.
- Tap routing: swap/confirmation → `/(tabs)/home/swaps`; `group_lesson_invite` → `/(tabs)/home/group-lesson-invites`; `opensDrawer()` kinds (`waitlist`, `available_slots`) → `emitOpenDrawer` → l'overlay apre la rotta del foglio.
- Swipeable cards (right-swipe dismisses)
- Mark as read / mark all read
- 30-day expiry with optional expiresAt override
- Per-user scoped in SecureStore

## Removed overlay drawers (gradual BottomSheet phase-out)
- **Swap drawer** + **"Affare fatto!" (swap-accepted confirmation) drawer** removed from `NotificationOverlay`. Both `swap` and `confirmation` are swap-related → inbox tap routes to `/(tabs)/home/swaps`, never a drawer. `openDrawerForItem`/auto-open early-return on `swap`/`confirmation`. `confirmations` list is kept (inbox/badge only).
- **"Troppo tardi!" (expired)** drawer removed; dal 10/11/2026 anche il toast «Offerta non più disponibile» e il drawer «Già fatto!» (`staleDrawerKind`): ci pensa il foglio `slot-offer`.

## Fogli dell'allievo (prenotazione «solo eccezioni», 10/11/2026)

I tre BottomSheet fatti a mano dell'overlay — «Slot liberato!», «Scegli un
orario», «Già fatto!» — e la `BookingCelebration` dell'overlay sono stati tolti.
Al loro posto due rotte FORM_SHEET dello stack `home/`
(`docs/features/student-booking-exceptions.md`):

- **`slot-offer`** (`SlotOfferSheet`) — parametri `offerId` (+ `studentId`,
  `startsAt`, `endsAt`, `expiresAt`, `accepted=1` come suggerimenti). Si apre:
  push `slot_fill_offer` a caldo (ricevuta o toccata) e a freddo
  (`data.offerId`, `data.startsAt`), tocco in posta (`waitlist`: id offerta =
  `data.id`, dal recupero server l'id in posta è `waitlist_<id>`), apertura
  automatica con una sola non letta ancora valida, card della home. Si apre
  SEMPRE, anche se l'offerta non c'è più: è il foglio a dire «Per un soffio!»,
  «Tempo scaduto», «sei già in guida» o «È tua» (prima: toast «Offerta non più
  disponibile» / drawer «Già fatto!»).
- **`last-minute`** (`LastMinuteSheet`) — push `available_slots`: con
  `lastMinute` la finestra dell'ultimo minuto; senza (prenotazione aperta) lo
  stesso foglio su `?date=` del giorno della push. Scelta motivata: il flusso
  completo della home (`booking-flow`) vive nello store della home e chiede
  durata/tipo/istruttore; per «si sono liberati posti giovedì» basta scegliere
  l'orario, come faceva «Scegli un orario».

Doppie aperture: la stessa push arriva due volte (ricevuta in primo piano +
toccata) e l'apertura automatica può chiedere lo stesso foglio:
`shouldOpen(key)` in overlay apre una volta ogni 60 s per offerta / giorno.
Le offerte accettate stanno in SecureStore `reglo_accepted_notification_ids`
(le scrive `SlotOfferSheet`, le legge l'overlay prima di aprire).
`available_slots` in posta ora può portare anche `lastMinute: true`.

Restano custom: `CalendarDrawer` (Modal) e il `TimePickerDrawer` legacy degli
schermi istruttore. Il kind `proposal` non esiste più (né drawer né handler).

## Adding a new notification kind (full checklist)
1. `src/types/notifications.ts` — add to NotificationItem union + standalone data type
2. `src/components/NotificationOverlay.tsx` — add handler in subscribePushIntent
3. `src/screens/NotificationInboxScreen.tsx` — add to getTitle(), getSubtitle(), and opensDrawer() if it should open a drawer (ICON_MAP/THEME non esistono più dal 28/10, REG-639)
4. `../reglo/app/api/autoscuole/notifications/route.ts` — add recovery query
5. `../reglo/` action file — invio via `notifyAutoscuolaUser()` (mai `sendAutoscuolaPushToUsers()` diretto); se il kind va solo alle build nuove, aggiungilo a `supports` in `getNotifications` (`regloApi.ts`, lista separata da virgole)

## Connected features
- **ALL features** — NotificationOverlay routes intents to all screens
- **Backend** — recovery endpoint, push token management

## REG-865/866 — notifiche del fascicolo (10/12/2026)

`fascicolo_redo` e `fascicolo_approved`: tipi in `src/types/notifications.ts` (`DossierRedoData`, `DossierApprovedData`), titolo e sottotitolo in `NotificationInboxScreen`, tocco su `fascicolo_redo` → `useFixDossier()` (passi da rifare). La push la ascolta `DossierRedoPush` (`components/fascicolo/DossierHomeEntry.tsx`), non `NotificationOverlay`: rilegge il fascicolo e chiede il recupero dell'elenco dal server. Vedi [flusso-unico.md](flusso-unico.md).

## REG-981 — via a fascicolo incompleto e revoca (17/12/2026)

- `fascicolo_approved` può portare `incomplete: true` (`DossierApprovedData`): in elenco il sottotitolo diventa «Puoi entrare nell'app. Nel fascicolo manca ancora qualcosa: lo trovi in home.».
- Kind nuovo `fascicolo_revoked` (`DossierRevokedData` in `src/types/notifications.ts`): titolo «Accesso sospeso», sottotitolo «L'autoscuola ha sospeso il tuo accesso: completa il fascicolo per rientrare.». Dichiarato in `supports` di `getNotifications` (`regloApi.ts`).
- Push: le ascolta `DossierRedoPush` (non `NotificationOverlay`), come gli altri kind del fascicolo: rilegge il fascicolo e l'elenco dal server; il tocco non apre niente di suo, il cancello porta in home o alla schermata di blocco. In elenco il tocco su `fascicolo_approved`/`fascicolo_revoked` rilegge il fascicolo e porta alla home (da lì l'AuthGate decide).
- Recupero e invio sono del backend (`reglo`, REG-981). Vedi [flusso-unico.md](flusso-unico.md).

## REG-1005 — esame respinto ed esami per tipo (26/12/2026)

- Kind nuovo `exam_failed` (`ExamFailedData`: `appointmentId`, `examKind`, `startsAt`, `attempt?`), dichiarato in `supports`. Push gestita in `NotificationOverlay` (ruolo allievo): in posta con id `exam_failed_<appuntamento>`, lo stesso del recupero dal server (niente doppioni); il tocco (push o riga) apre `home/exam-detail` dall’appuntamento in cache, poi dalla fase dell’allievo in cache (`openExamFromNotification`, `src/utils/examNotification.ts`), sennò la Home. Titolo in posta «Esame di teoria: si riprova» / «Esame di guida: si riprova» (copia del testo della push del backend), sottotitolo «Esame del …».
- `examKind` opzionale in `exam_scheduled`, `appointment_rescheduled`, `appointment_cancelled`: titoli «Esame di teoria fissato/spostato/annullato»; senza (posta di prima) resta «Esame …». Vedi [exam-kind.md](exam-kind.md).
