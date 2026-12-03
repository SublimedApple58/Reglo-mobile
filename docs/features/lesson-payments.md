> **REG-828 (3/12/2026): il foglio Pagamenti dell'app istruttore non esiste più.** Le guide da pagare stanno nella sezione «Da pagare» della scheda allievo e si segnano pagate dentro il foglio «Guida» (vedi `dettaglio-allievo.md`). Le sezioni qui sotto che descrivono `StudentPaymentsScreen` sono storiche.

> **REG-830 (dicembre 2026)**: nel foglio «Guida» il pagamento non scrive più al tocco. «Segna come pagata» / «Segna da pagare» restano in attesa e partono col «Salva» unico; vedi `dettaglio-allievo.md`.

# Pagamenti guide (REG-450) — lato istruttore/titolare

## What it does

Replica su mobile il registro guide filtrabile del **dettaglio allievo web**
(`AutoscuoleStudentsPage`, tab "Guide"): le guide raggruppate per stato con la
possibilità di segnarne una come **pagata** / **da pagare**.

Solo staff: istruttori e titolari. L'allievo non vede nulla di tutto questo —
la sua vista pagamenti è un'altra feature (`payments` tab, Stripe).

## REG-825 (2/12/2026): il tocco sulla riga apre il foglio «Guida» unico

Il registro resta com'è, **casella sulla riga compresa** (decisione di Tiziano). Cambia solo il tocco sulla riga: non apre più il foglio del solo pagamento (`PaymentHistorySheet`, tolto con il suo store e le rotte `payment-history`) ma il foglio «Guida» della scheda allievo (`studentPaymentsStore.onOpenLesson` → `openDetails` di `StudentNotesDetailScreen`), dove stanno presenza, pagamento con lo storico, nota e tipo. Il pagamento scritto da lì torna qui con `onPaymentWritten` → `absorbWrite`, la stessa uscita della casella (riga che esce dal filtro, numero che cambia). Le sezioni qui sotto che parlano del foglio «Guida» del pagamento descrivono com'era prima. «Completata» nello stato a parole è diventata «Presente». Dettagli: [dettaglio-allievo.md](dettaglio-allievo.md).

## Key files

| File | Ruolo |
|---|---|
| `src/screens/StudentPaymentsScreen.tsx` | La schermata: hero col salvadanaio, segmentato nativo, righe guida in card clay per mese, casella pagata |
| `assets/vita/salvadanaio*.png` (`VITA_ART.salvadanaio` / `salvadanaioPieno`) | Icone 3D dell'hero e della riga del dettaglio allievo |
| `src/components/PaymentsFilter.tsx` | Segmentato nativo iOS (`@expo/ui`) con ripiego clay |
| `src/components/PaymentHistorySheet.tsx` + `src/stores/paymentHistoryStore.ts` | Foglio «Guida»: stato, storico pagamento, CTA «Segna pagata / da pagare» |
| `src/stores/studentPaymentsStore.ts` | Seed-and-callback (lezioni + settings + ruolo + `onChanged`) |
| `src/utils/lessonPayments.ts` | **Gemello** della regola backend (vedi sotto) |
| `app/(tabs)/home/student-payments.tsx` | Route stack home |
| `app/(tabs)/notes/student-payments.tsx` | Route stack notes (stessa schermata) |
| `src/screens/StudentNotesDetailScreen.tsx` | Blocco "Pagamenti" + `openPayments` + `allAppointments` |
| `src/services/regloApi.ts` | `setManualPaymentStatus(appointmentId, status)` |

## La regola "da pagare" — copia gemella del backend

`src/utils/lessonPayments.ts` è la copia riga-per-riga di
`reglo/lib/autoscuole/unpaid-auto-block.ts`. **Le due copie vanno cambiate
insieme**: la stessa definizione alimenta il badge del dettaglio allievo web, il
contatore della lista allievi e il **blocco automatico delle prenotazioni per
debito**. Se divergono, l'app conta guide diverse dal backend.

**Modalità manuale** (`isCompanyManualMode`) — l'autoscuola incassa a mano:

```
(!autoPaymentsEnabled && !lessonCreditFlowEnabled)
|| (lessonCreditFlowEnabled && !lessonCreditsRequired)
```

Fuori da questa modalità il concetto di "segna pagata" non esiste: il blocco
"Pagamenti" della scheda allievo **non compare** e la schermata è in sola
lettura (i soldi passano dalla sezione Pagamenti del web).
`lessonCreditsRequired` assente = `true` (default BE).

**Guida da pagare** (`isLessonUnpaid`):

```
cancellationKind !== 'record_cleanup' &&
!creditApplied && manualPaymentStatus !== 'paid' && (
   (status ∈ {completed, checked_in} && manualMode)
|| (status ∈ {cancelled, no_show} && lateCancellationAction === 'charged'
                                  && manualPaymentStatus === 'unpaid')
)
```

Cioè: **solo guide effettuate** non saldate, oppure **penali tardive addebitate**.
Mai le future programmate (anche se marcate `unpaid`), mai quelle coperte da credito,
mai quelle **rimosse dallo storico** dal titolare (`record_cleanup`, REG-634: anche
se conservano una penale addebitata). Gemello di `reglo/lib/autoscuole/lesson-unpaid.ts`.

## Testata «memorabile» (REG-639, 28/10/2026)

In modalità manuale la testata dice subito cosa fare:
- **hero**: numero grande + «guide da pagare», sotto in grigio la più vecchia
  («La più vecchia è di mer 23 settembre»), a destra il **salvadanaio** 3D 76 pt;
- **frase che guida** sopra la lista: «Spunta la casella quando Serena ti
  paga» (solo se c'è da pagare, la guida si può segnare e il filtro non è
  «Pagate»); in fondo resta «Tocca una guida per vedere chi l'ha segnata e quando»;
- **tutto saldato**: spuntata l'ultima, l'hero passa a «Tutto saldato ·
  Serena è in pari, niente da riscuotere» col **salvadanaio pieno**;
- **apertura**: se ci sono guide da pagare il filtro parte da «Da pagare»
  (calcolato dal seed dello store al montaggio), altrimenti da «Tutte»;
  «Da pagare» vuoto = nessuno stato vuoto sotto il segmentato (lo dice già
  l'hero con il salvadanaio pieno);
- **mesi vecchi piegati**: in «Tutte», i mesi prima del mese scorso senza
  nessuna guida da pagare finiscono sotto «Mostra agosto e prima» (si apre al
  tocco, per la sessione del foglio).

In sola lettura resta la nota «L'autoscuola incassa dalla sezione Pagamenti…»,
senza hero né salvadanaio.

## Feedback della casella (28/10/2026, dopo la segnalazione di Tiziano)

Prima la riga spariva di botto e un toast «Guida segnata come pagata.» con la
barretta verde compariva in mezzo al foglio. Ora (modello Promemoria di iOS,
tutto in `StudentPaymentsScreen`, durate in testa al file):
- **tocco**: haptic leggero, spinner dentro la casella finché risponde il BE
  (niente optimistic update);
- **risposta**: la casella si riempie di nero con la spunta (scala 0.6→1,
  160 ms, senza rimbalzo) + haptic `success`;
- **uscita dal filtro** (pagata in «Da pagare», tolta in «Pagate»): la riga
  resta 200 ms (`HOLD_MS`), poi si chiude in altezza in 240 ms (`Collapse`);
  righe, card, mesi e piede salgono insieme. Se era l'ultima del mese si chiude
  il mese intero; se era l'ultima in assoluto si chiudono anche la frase guida
  e il piede;
- **numero e salvadanaio** cambiano quando la riga comincia a chiudersi, nello
  stesso tempo (`FadeSwap`: esce 90 ms, entra 150 ms), così numero e righe
  dicono sempre la stessa cosa;
- **annullare**: ritoccare la casella finché la riga è lì, o da «Pagate»;
- **errore**: `Alert` nativo, la casella resta com'era. Nessun toast nel foglio.
- **il foglio si accorcia INSIEME alla riga**: all'inizio del collapse
  `Collapse` chiama `useSheetAnticipate()(altezza)` (da `SheetScaffold`), il
  `FormSheet` prende subito l'altezza finale e il resize nativo del form sheet
  parte con la chiusura (prima arrivava ~0,3 s dopo, a misura finita).

**Dettaglio allievo** (`StudentNotesDetailScreen`): la riga «Pagamenti» ha
«N guide da pagare» in nero 600 (in pari: «In pari, niente da riscuotere» in
grigio) e il salvadanaio 46 pt (pieno se in pari). **Lista Allievi**
(`InstructorNotesScreen`): «N da pagare» nella seconda riga, in nero 600 solo
da `DUE_STRONG_FROM` (3) in su, sotto in grigio; il conteggio usa la stessa
`isLessonUnpaid` ma sulle guide caricate dalla lista (`getAppointments` limit
500, annullate comprese).

## Filtri

Controllo **segmentato nativo iOS** sotto il numero grande (`PaymentsFilterSegmented`,
`src/components/PaymentsFilter.tsx`, `@expo/ui` SwiftUI — già nel binario 2.4.0;
ripiego `ClaySegmented` su Android / iOS < 17). Scelto da Tiziano il 28/10/2026
fra due alternative (l'altra era un menu nativo in testata). **Tre voci al
massimo**, così stanno in larghezza:

| Modalità | Voci | Predicati |
|---|---|---|
| Manuale | Tutte · Da pagare · Pagate | — · `isLessonUnpaid(l, manualMode)` · `!creditApplied && manualPaymentStatus === 'paid'` |
| Sola lettura | Tutte · Future · Annullate | — · `status ∈ {scheduled, confirmed}` e `startsAt > now` · `status ∈ {cancelled, no_show}` |

In modalità manuale «Future» e «Annullate» non sono più filtri: restano in
«Tutte» («Programmata», e in grigio). «Completate» è sparito. **Differenza
voluta rispetto al web**: il web ordina le non pagate in cima; qui le righe sono
raggruppate per mese in ordine cronologico inverso. Il «quante da pagare» resta
nel numero grande in testa.

## La riga (REG-639, giro pagamenti 28/10/2026)

Righe in **card clay** (`ClayList`), una card per mese con titolo di sezione
normale (`ClaySection`, mai MAIUSCOLETTO). Solo testo, bianco/nero: via glifi
tondi colorati, pallino «Pagata · data · persona» e chip «⏱ 2 ›».

| Zona | Contenuto |
|---|---|
| Titolo | `Mer 17 · 15:00` (grigio se annullata senza penale) |
| Sottotitolo | tipo guida (o "Guida di gruppo" / "Annullata tardi") · `Addebitata` se la cancellazione tardiva è stata trattenuta (REG-780: niente importo) · istruttore |
| Destra | **UN solo segnale**: la casella se la guida si può segnare, altrimenti lo stato a parole |

**La casella** (guide con `canToggleLessonPayment` e `canManagePayments`):
vuota = da pagare, nera piena con la spunta = pagata. **Tocco = scrittura**
(spinner nella casella, poi toast e haptic di successo sulla risposta del BE);
si torna indietro toccandola di nuovo. Prima era un anello da tenere premuto
900 ms (REG-450): «cosa fa il cerchio» non era chiaro, ora è una casella come
in Promemoria. Sotto la lista una nota grigia lo dice.

**Stato a parole** (righe senza casella): `Da pagare` (nero 600: è quella che
conta), `A credito`, `Pagata`, `Annullata`/`Assente`, `Esame`, `Completata`,
`Programmata` (grigio).

**Tocco sulla riga** → foglio «Guida» (`payment-history`, `FORM_SHEET` in
entrambi gli stack): titolo data e ora, sottotitolo come la riga, «Stato»,
sezione «Storico pagamento» (eventi dal più recente, etichetta estesa + data ·
ora · persona) e, se la guida si può segnare, la CTA «Segna pagata / Segna da
pagare» (scrive, poi chiude il foglio).

VoiceOver: la casella è un `checkbox` con etichetta d'azione, la riga un
bottone che apre il dettaglio. Niente più menu di ripiego né suggerimento
«tieni premuto» (`HoldRing` non è più usato qui).

Nessun optimistic update (convenzione del repo): si scrive solo ciò che il BE ha
risposto (`res.manualPaymentStatus`), poi `onChanged` fa ricaricare la scheda
allievo sotto.

## API

| Chiamata | Note |
|---|---|
| `GET /api/autoscuole/appointments?studentId=…&limit=500` | **Ramo full** (niente `light`): è l'unico che restituisce `manualPaymentStatus`. Già usata dalla scheda allievo, nessuna chiamata nuova. |
| `GET /api/autoscuole/settings` | `autoPaymentsEnabled`, `lessonCreditFlowEnabled`, `lessonCreditsRequired`. Già caricata dalla scheda allievo. |
| `PATCH /api/autoscuole/appointments/:id/manual-payment` | **Nuova** (REG-450). Body `{ status: 'paid' \| 'unpaid' \| null }`. |

⚠️ La schermata **non fa fetch propri**: riceve tutto dal seed dello store. Chi
cambia `loadData` in `StudentNotesDetailScreen` deve continuare a passare
`allAppointments` (storico **grezzo**, annullate comprese) e `paymentSettings`.

## Connected features

- **Notes / dettaglio allievo** — il blocco "Pagamenti" vive in
  `StudentNotesDetailScreen`; la schermata si apre da entrambi gli stack.
- **Guide annullate** — le annullate con penale addebitata sono guide da pagare.
- **Backend (`reglo`)** — `docs/features/payments.md`, regola gemella in
  `lib/autoscuole/unpaid-auto-block.ts`.

## Storico pagamento — chi e quando (REG-637)

Ogni guida della lista porta `paymentHistory` (dal più recente), che il BE manda
**solo allo staff** e solo sulla lista guide di un allievo
(`getAppointments({ studentId })`, ramo FULL). Eventi: `paid` / `unpaid` /
`cleared` (gesti manuali) e `credit_applied` / `credit_refunded` (dal ledger
crediti). Guide segnate prima di REG-637: storico vuoto → nessuna riga.

- **Non sta più sotto la riga** (REG-639 giro pagamenti): chi/quando e lo
  storico vivono nel foglio «Guida», aperto dal tocco su qualsiasi riga.
- **Foglio «Guida»**: rotta `payment-history` in ENTRAMBI gli stack (home +
  notes), `FORM_SHEET` + `<FormSheet>`. Seed via `paymentHistoryStore`
  (`lessonLabel`, `lessonSubtitle`, `stateLabel`, `events`, `action`),
  catturato al mount.
- Dopo «Segna pagata» il BE restituisce `paymentEvent`: si mette in testa allo
  storico locale (`patched`) senza rileggere.

Etichette, colori e `lastEventMatchesState` in `src/utils/paymentHistory.ts`:
copia gemella di `reglo/components/pages/Autoscuole/LessonPaymentTrail.tsx`,
cambiarle insieme.


**REG-784 (24/11/2026):** `isLessonUnpaid` conta anche, fuori dal pagamento manuale, le guide singole fatte con `manualPaymentStatus: "unpaid"` (prenotate dallo staff senza crediti coi crediti obbligatori). Gruppi ed esami esclusi. Gemello di `reglo/lib/autoscuole/lesson-unpaid.ts`.
