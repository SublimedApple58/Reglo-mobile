# Prenotazione allievi «solo eccezioni» (mobile)

Backend: `../reglo/docs/features/student-booking-exceptions.md` (branch
`feat/prenotazione-eccezioni`, non rilasciato). Anteprime approvate da Tiziano:
`/tmp/hiro-anteprime/prenotazione-eccezioni/` (mob-1…8).

## Cosa fa
L'autoscuola decide quando l'allievo prenota dall'app: **aperta** (prenota
liberamente), **solo eccezioni** (prenota da solo solo in casi precisi),
**disattiva**. Le eccezioni sono tre:

| Eccezione | Chiave | Dove la vede l'allievo |
|---|---|---|
| Un altro allievo annulla la sua guida | `slotFill` | push `slot_fill_offer` → foglio «Si è liberato un posto» |
| Si libera un posto in una guida di gruppo | `groupSeats` | «Posti liberi» in home → `group-lesson-invites` |
| Posti vuoti nelle prossime N ore | `lastMinute` (+ `lastMinuteHours`) | push `available_slots` con `lastMinute` / home → foglio «Posti liberi a breve» |

Il telefono non decide niente: legge lo stato dal server.

## Contratto `bookingPolicy`
`GET /api/autoscuole/booking-options` → `MobileBookingOptions.bookingPolicy`
(`src/types/regloApi.ts`):

```ts
{
  mode: 'open' | 'exceptions' | 'closed',
  hold: null | 'blocked' | 'awaiting' | 'theory' | 'license_missing',
  exceptions: { slotFill, groupSeats, lastMinute, lastMinuteHours },
  lastMinuteUntil: ISO | null, // fine della finestra «ultimo minuto»
}
```

Lettura unica in `src/utils/studentBookingPolicy.ts`:
`resolveStudentBookingPolicy(options)` (ripiego sui campi storici
`appBookingActors`/`bookingBlocked` se il backend è vecchio) aggiunge
`canBookFreely` e `canTakeSomething`; `bookingExceptionCases`,
`bookingExceptionsLead`, `bookingHoldMessage` danno i testi condivisi.

Push `available_slots`: `data.date` e, nell'ultimo minuto, `data.lastMinute:
true` + `data.lastMinuteHours`. Push `slot_fill_offer`: `data.offerId`,
`data.slotId`, `data.startsAt`. Recupero posta (`kind: 'waitlist'`): `data.id`,
`data.slot.{startsAt,endsAt}`, `data.expiresAt`.

## File
| File | Ruolo |
|---|---|
| `src/utils/studentBookingPolicy.ts` | stato della prenotazione + testi |
| `app/(tabs)/home/slot-offer.tsx` → `src/screens/SlotOfferSheet.tsx` | foglio «Si è liberato un posto» (FORM_SHEET) |
| `app/(tabs)/home/last-minute.tsx` → `src/screens/LastMinuteSheet.tsx` | foglio «Posti liberi a breve» / «Posti liberi» di un giorno (FORM_SHEET) |
| `src/screens/bookingExceptionParts.tsx` | date a parole, offerte accettate in SecureStore, invalidazione dopo la prenotazione; righe chiave/valore, stato centrato e successo «È tua» (cartina + mezzo) restano solo per «Posti liberi a breve» (`LastMinuteSheet`); dal 14/12/2026 in v2 (righe senza card col filo, piano 004 fase 5) |
| `src/components/NotificationOverlay.tsx` | apre i due fogli da push (calde e fredde), posta, apertura automatica |
| `app/(tabs)/home/_layout.tsx` | registra `slot-offer` e `last-minute` come `FORM_SHEET` |

## Flussi

### «Si è liberato un posto» (`slot-offer?offerId=…`)
Parametri: `offerId` (obbligatorio) e, come suggerimenti, `studentId`,
`startsAt`, `endsAt`, `expiresAt`, `accepted=1`. L'offerta si carica con
`getWaitlistOffers(studentId)` filtrando per id.

v2 (tavola 64, approvata da Tiziano il 13/12/2026; `/tmp/hiro-anteprime/ui-v2/offerta/`):
form sheet v2 ad altezza adattiva, senza grabber. Mentre l'offerta è aperta,
chiudere il foglio (trascinarlo giù, toccare fuori, la X) vale «No, grazie»
(`closeOnGesture` + `onClose = decline`: tre puntini su «No, grazie», poi si
chiude).

| Stato | Quando | Forma |
|---|---|---|
| caricamento | all'apertura | ossa della stessa forma del momento, CTA spenta |
| offerta | trovata e non scaduta | momento: biglietto 3D (`assets/icons3d-ai/biglietto.png`) 132, «Si è liberato un posto» 22/600, riga grigia con giorno e ora e sotto «con Nome, alla Sede» (istruttore solo se l'allievo è legato a uno), «Scade tra N minuti» con la barra 200 × 4 che si svuota (lineare fino a `expiresAt`, su UI thread); CTA lime «Prendi questa guida» + «No, grazie» testo sottolineato; niente filo sopra la CTA (`FormSheet footLine={false}`) |
| presa | `respondWaitlistOffer(accept)` → `accepted: true` | il foglio si chiude e resta il quadratino «È tua!» (`closeAndCelebrate`, lo stesso di «Prenotata») |
| già preso | non più nell'elenco (senza altre cause) o `accepted: false` / «Slot non disponibile» | momento della tavola 65: barriera 3D 132, «Posto già preso», una riga (il perché + quanti posti restano), CTA nera «Vedi i posti liberi» (un posto: lo apre; più posti: il foglio passa a «Posti liberi» con fino a 3 `ListRow` con freccia: altre offerte, guide di gruppo aperte, primo posto dell'ultimo minuto di oggi). Nessun posto: «Chiudi» nero |
| scaduto | `expiresAt` passato (anche a foglio aperto) o «Offerta non più valida» a tempo scaduto | momento della tavola 65: clessidra 3D, «Tempo scaduto», «Il posto restava aperto 15 minuti. Al prossimo ti avvisiamo subito.», «Chiudi» nero |
| sovrapposto | guida dell'allievo che si sovrappone, o l'accept risponde «Hai già una guida…» | il perché in una riga nera, «Chiudi» |
| riaperta dopo averla presa | SecureStore `reglo_accepted_notification_ids` + guida trovata | «La guida è tua»: Inizio | Fine, Istruttore, Veicolo, Punto di ritrovo, «Chiudi» |

Il server toglie dall'elenco le offerte scadute, prese, sovrapposte e già
risposte: il PERCHÉ si ricava dai suggerimenti della notifica e dalle guide
dell'allievo. Un'offerta già accettata (SecureStore
`reglo_accepted_notification_ids`) riapre il riepilogo «La guida è tua». «No, grazie» =
`respondWaitlistOffer(decline)` e chiude. Bottoni con i tre puntini, mai cambio
etichetta; nessun optimistic update; transizioni fra stati in dissolvenza
(`contentKey` di `FormSheet`, titolo con `SOFT_SWAP_IN`). Il successo mette la
cartina come `leading` assoluto della testata (la X resta sopra, il centro
trasparente la lascia sfumare sotto il titolo).

### «Posti liberi a breve» (`last-minute`)
- Senza parametri: giorni da oggi a `bookingPolicy.lastMinuteUntil` (o +N ore),
  `getAvailableSlots` per giorno in parallelo (il server filtra già la
  finestra), sezioni «Oggi», «Domani», «Giovedì 13».
- `?date=YYYY-MM-DD`: un giorno solo (push `available_slots` della
  prenotazione aperta), titolo «Posti liberi», sottotitolo con la data.
- Segmentato delle durate se più di una (`bookingSlotDurations`); elenco a
  spunta, una scelta, prima voce già scelta; `FormSheet list` (FlatList, un
  elemento per giorno, righe memo); scheletro; stato vuoto (espresso).
  Dal 14/12/2026 in v2 (piano 004 fase 5): form sheet v2 con intestazione
  centrata, `Segmented` v2, righe `PickRow` col cerchio, `PickRowsSkeleton`,
  `EmptyState`, CTA `Button` v2.
- CTA «Prenota oggi alle 18:00» → `createBookingRequest({ selectedStartsAt,
  locationId })` come la home; `matched` → successo «È tua» nel foglio;
  non `matched` → avviso e ricarica.

Dopo ogni prenotazione riuscita: invalidate `appointments`,
`autoscuola-settings`, `booking-options` + `notificationEvents.emitDataChanged()`
e `requestRefresh()` (come `invalidateAllData` della home).

## Limiti del backend (oggi)
- L'offerta (`AutoscuolaWaitlistOfferWithSlot`) non porta istruttore né
  veicolo: si conoscono solo dopo l'accettazione (assegnazione). Nel foglio
  dell'offerta le righe sono Istruttore (solo se legato) e Luogo.
- `AvailableSlot` non porta istruttore né veicolo: sotto l'orario c'è il luogo
  (con più luoghi) o la durata, non «Sara Bianchi · Yamaha MT-03».
- La push `slot_fill_offer` non porta `endsAt` né `expiresAt`: aperta dalla
  push, un'offerta sparita si classifica senza la scadenza (i casi «sovrapposto»
  e «scaduto» si riconoscono meglio dalla posta).

## Connessioni
- `notifications.md` — l'overlay apre questi fogli.
- `booking-flow.md` — stessa `createBookingRequest`, stessi `slotLocation*`.
- Guide di gruppo — «Per un soffio!» rimanda a `group-lesson-invites`.

## Home allievo a tre livelli (REG-784 v6, approvata da Tiziano il 24/11/2026)
Regola di Tiziano: «priorità n.1 card grande; le cose un po' meno importanti card più piccole; le cose molto meno importanti niente card». Anteprime `/tmp/hiro-anteprime/reg-784/v6/`.
- **Livello 1 — UNA card grande**, la prima che vale in quest'ordine: esame prenotato (`ExamHeroCard`, viola, invariata) > prossima guida (`NextLessonCard`) > prenotazioni in pausa (`PausedCard`) > crediti finiti (`CreditsPrimaryCard`, salvadanaio su bianco) > posto liberato (`LiveOfferCard`) > prenota (`BookPrimaryCard`, bottone `home-book` dentro la card) > stato vuoto (`EmptyLessonCard`).
- **Livello 2 — al massimo UNA card piccola** (`HomeSmallCard`, ritaglio/icona a sinistra + due righe):
  - sotto l'esame: la prossima guida; la cosa dopo ancora entra come riga in fondo alla stessa card («Prenotazioni in pausa», «Crediti finiti · Ricarica in segreteria»); la prenotazione è la CTA sotto (REG-786);
  - sotto la prossima guida: pausa o crediti finiti (salvadanaio piccolo `PiggyCoin`, tocco → foglio `credits-needed`).
- **Livello 3 — righe piatte** (`FlatRow`, filo sottile, niente card): «Prenota una guida» solo col posto liberato come card grande, Posti liberi (il posto liberato quando non è la card grande), Quando puoi prenotare tu, Altro.
- **REG-786** (Tiziano 25/11, giro v2): «Prenota guida» è la CTA primaria `BookCta`: bottone nero a tutta larghezza in un blocco a sé sotto la card principale (o sotto la card piccola della prossima guida con l'esame), mai dentro la card né attaccato all'esame, + «Hai N guide di credito». «Le tue guide», «Ultime guide» e «Il tuo percorso» sono passate nella tab Guide, gli Scambi nella loro tab (`student-tabs.md`).
- Stessa distanza (18 pt) tra intestazione e card grande in tutti gli stati, esame compreso.
- Skeleton con la stessa forma: blocco della card grande + righe.

## Home vuota: si può prenotare ma non c'è niente in programma (Tiziano 16/12/2026, design-system §3.4bis)
- `homeModel` dà `primary.kind === 'book'` (con `credits` = «Hai 3 guide di credito.» o null). `PracticeHome` NON disegna la card: la capsula «+ Prenota una guida» resta in cima (non si sposta) e sotto c'è `EmptyMoment` compatto: volante `vita/volante` 132 a 12 sotto la capsula, «Nessuna guida in programma», «Tocca «Prenota una guida» qui sopra.» + i crediti. Niente CTA nera.
- Poi «Le tue ultime guide» in RIGHE (`DoneRow`: miniatura 64 col percorso Road o foto/zona, «Gio 11 dic · 10:00 · 1 h», istruttore; zoom sulla miniatura col percorso), le ultime due, testata con chevron → tutte le guide fatte; poi i suggerimenti (posti liberi, gruppi).
- Skeleton: `SkEmptyMoment` (osso tondo del volante) quando il modello in cache dice già «vuoto», altrimenti `SkHomePrimary`; forma scelta con `useBonesShape`.
- Limite settimanale (`weeklyBookingLimit.reached` → `weeklyFull`) e priorità esami (`blockedByExamPriority` → `examDaysReserved`): capsula accesa, cambia solo la prima riga del momento.

## Home quando l'allievo NON può prenotare (Tiziano 16/12/2026, design-system §3.4bis, tavole `/tmp/hiro-anteprime/home-noprenota/`)
Supera, per la Home senza guide in programma, le card grandi di «tre livelli» (pausa, crediti, vuoto) e la sezione «Quando puoi prenotare tu».
- `primary.kind === 'stop'` (capsula spenta, `entry.off`): pausa per debito (`hold = blocked` + `unpaid`, «Chiama Marco»), sospese dalla segreteria (`hold = blocked` senza debito, lucchetto, «Chiama Marco»; la data di fine del blocco a tempo NON arriva all'app, scelta di Tiziano: niente modifica al backend), crediti finiti (`lessonCredits.insufficient`, «Vedi i crediti» → foglio `credits-needed`), percorso non attivato (`awaiting`), teoria (`theory`), patente mancante (`license_missing`, nessuna azione: in app non c'è dove sceglierla). «Chiama» solo con il telefono dell'istruttore assegnato (la segreteria non ha un telefono nell'app).
- `primary.kind === 'none'` (`entry` null, niente capsula): `mode` closed o exceptions. Solo calendario + «Nessuna guida in programma» + la riga «Quando l'autoscuola ti fissa una guida, la trovi qui.» (Tiziano 16/12/2026), poi ultime guide e i posti liberi veri (offerte, gruppi, ultimo minuto). Niente testo che spiega che le guide le fissa l'autoscuola, niente `promoNote`.
- Con una guida in programma o l'esame la protagonista resta quella; pausa e crediti scendono fra i suggerimenti come prima, la capsula è spenta (o assente con closed/exceptions).
- Test: `npm run test:home` (`tests/home/homeModel.test.ts`).

## Home con l'esame (approvata da Tiziano il 10/11/2026, anteprime 1i/1j)
- Con un esame prenotato la card protagonista è SEMPRE l'esame (`ExamHeroCard` in `src/screens/allievoHome/ExamHomeCards.tsx`): numero grande, una riga «4 dic · 9:30 · sede» (puntini se lunga), linea Oggi→Esame con un pallino per ogni guida fissata prima dell'esame.
- La prossima guida scende nella card piccola (vedi «tre livelli» sopra). Frase sotto il nome: «Manca poco all'esame.».
- Misure: inset 20 pt per entrambe le card; side-bearing delle cifre compensato con `DIGIT_BEARING` (misurato a 64 pt peso 600, font di sistema).
