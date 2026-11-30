# 001 — Un solo modo di dare le brutte notizie

> **Cosa è stato fatto (30/11/2026, branch `feat/errori-app`, non rilasciato):** fasi 1 e 2. Basi in `src/feedback/` (classificatore, Avviso globale sopra i fogli, Foglio di notizia); prenotazione allievo, scambio, posto liberato e ultimo minuto migrati; limite settimanale detto alla scelta del giorno (giorni delle settimane piene spenti, dato nuovo `weeklyLimit` da `date-availability`) e alla conferma («Settimana al completo», il bottone riapre il calendario); frase della home che conta anche le guide già fatte.
>
> **Decisioni di Tiziano:** sì ai due componenti; sì al dato dal server per le settimane future; dopo «Settimana al completo» il bottone riapre il calendario; la home mostra anche la guida già fatta («2 guide: una fatta e una mercoledì»).
>
> **Domanda aperta 1, chiusa:** l’Avviso sta sopra i form sheet nativi con `FullWindowOverlay` e il foglio sotto resta toccabile (simulatore iOS 26.2). Android da verificare.
>
> **Restano:** fasi 3, 4 e 5.

---

# Piano: un solo modo di dare le brutte notizie nell'app

30/11/2026 · solo `reglo-mobile` · nessun codice scritto. Letto su `master` (`c51cf32`).
I numeri del censimento vengono da ricerche nel codice: sono ordini di grandezza, non conteggi al pezzo.

## In breve

Oggi l'app ha **quattro modi** di dire che qualcosa è andato storto, scelti caso per caso. Propongo di ridurli a **due componenti**, più l'errore sotto il campo che resta com'è:

- **Avviso**: il toast che c'è già, montato una volta sola e disegnato sopra tutto, fogli compresi. Per ciò che si può riprovare.
- **Foglio di notizia**: il foglio «Crediti finiti» che c'è già, reso generico. Per ciò che chiude il flusso: si chiudono i fogli e si spiega.

L'`Alert` nativo resta solo per le domande («Annullare la guida?») e i permessi di sistema.

Da decidere prima delle anteprime: le tre domande in fondo.

## 1. Censimento: cosa c'è oggi

| Modo | Quanto | Dove soprattutto |
|---|---|---|
| **Toast** (`ToastNotice`) | ~150 chiamate, circa metà di errore; montato a mano in 17 schermate | Home allievo (14 errori), Home istruttore (13), Gestione istruttori (20), Scambi, Veicoli, Disponibilità, Impostazioni |
| **`Alert` nativo** | ~130 chiamate; circa metà sono errori, il resto domande di conferma | Form di prenotazione staff (14), partecipanti guida di gruppo (13), esame (10), Road (~30), creazione guida di gruppo ed esame |
| **Testo rosso nel foglio** | ~30 file, quasi ognuno col suo stile | Riepilogo prenotazione, scambio, sposta guida, posto liberato, fogli di luoghi/veicoli/regole |
| **Schermata d'errore dentro il foglio** | 2 fogli | Posto liberato, Last minute |
| **Foglio dedicato** | 1 caso | «Crediti finiti» (`home/credits-needed`) |

### App allievo

| Schermata | File | Oggi |
|---|---|---|
| Riepilogo prenotazione (il caso del limite) | `app/(tabs)/home/booking-review.tsx` + `AllievoHomeScreen.tsx:463-503` | testo rosso sopra il bottone (`ReviewError`); crediti finiti → chiude tutto e apre il foglio dedicato |
| Dettaglio scambio | `app/(tabs)/home/swap-detail.tsx` | testo rosso (`ReviewError`) |
| Posto liberato | `src/screens/SlotOfferSheet.tsx` | testo rosso + schermata d'errore nel foglio |
| Last minute | `src/screens/LastMinuteSheet.tsx` | testo **grigio** centrato + schermata d'errore |
| Home, annullo, assenza | `src/screens/AllievoHomeScreen.tsx`, `src/hooks/useStudentLessonActions.ts` | toast rosso; `Alert` per le domande |
| Scambi, Lascia una guida | `StudentSwapsScreen.tsx`, `SwapOffersScreen.tsx`, `LeaveLessonSheet.tsx` | toast; `Alert` «Non è stato possibile lasciarla» |
| Disponibilità, note | `StudentAvailabilityScreen.tsx`, `StudentMyNotesScreen.tsx` | toast |
| Guida di gruppo | `app/(tabs)/home/group-lesson-detail.tsx` | `Alert` «Errore / Operazione non riuscita» |
| Registrazione, primo accesso, onboarding | `src/screens/signup/`, `firstAccess/`, `onboarding/`, `src/flow/FlowShell.tsx` | testo rosso sotto il campo o sopra il bottone |
| Login, cambio password | `LoginScreen.tsx`, `PasswordResetScreen.tsx` | testo rosso + toast |

### App istruttore e titolare

| Schermata | File | Oggi |
|---|---|---|
| Nuova prenotazione, blocco, teoria | `src/components/booking/BookingForm.tsx`, `BlockForm.tsx` | `Alert` per tutto: campo mancante, limite, veicolo, errore del server |
| Sposta guida | `RescheduleAppointmentSheet.tsx`, `home/reschedule-lesson.tsx` | testo rosso |
| Agenda e gestione guida | `IstruttoreHomeScreen.tsx` | toast (13 errori) + 6 `Alert` + testo rosso |
| Guida di gruppo | `manage-group-lesson*.tsx`, `CreateGroupLessonScreen.tsx` | `Alert` «Errore / Impossibile…» (~20) |
| Esami | `exam-manage.tsx`, `exam-notes.tsx`, `exam-examiners.tsx`, `CreateExamScreen.tsx` | `Alert` «Errore» (~14) |
| Istruttori, veicoli, luoghi | `InstructorManageScreen.tsx`, `VehiclesScreen.tsx`, `LocationsScreen.tsx` | toast, più `Alert` sparsi |
| Fogli delle impostazioni | `more/vehicle-form.tsx`, `location-form.tsx`, `maintenance.tsx`, `notes/booking-rules.tsx`, `role/availability-exception.tsx` | testo rosso |
| Disponibilità, malattia, ferie | `InstructorAvailabilityScreen.tsx`, `DefaultAvailabilityEditor.tsx`, `PublicationModeEditor.tsx`, `home/sick-leave.tsx` | toast + `Alert` |
| Pagamenti, firma, foto | `StudentPaymentsScreen.tsx`, `settings/signature.tsx`, `ProfilePhotoEditor.tsx` | `Alert` «Non salvato / Riprova tra poco» |
| Road | `src/road/roadActions.ts` (25), `app/road/index.tsx`, `YardLive.tsx` | `Alert` nativo (GPS, guida non avviata, guida già chiusa) |

### Cosa non va, in tre righe

- Lo stesso rifiuto del server appare in tre forme diverse secondo il foglio da cui parte.
- Il messaggio è spesso «Errore» o «Operazione non riuscita», senza dire cosa fare.
- Errore di rete e rifiuto del server non si distinguono: quasi ovunque è «Controlla la connessione e riprova» anche quando la rete c'entra poco.

## 2. Quattro famiglie

| Famiglia | Esempi | Cosa deve succedere |
|---|---|---|
| **A. Chiude il flusso** | limite settimanale, crediti finiti, prenotazioni sospese, guida già chiusa o annullata da altri | si chiudono i fogli, si spiega, una sola azione |
| **B. Si può riprovare** | orario appena preso, veicolo occupato, salvataggio non riuscito | resto dove sono, i dati restano, capisco cosa cambiare |
| **C. Campo di un form** | targa mancante, password corta, ora di fine prima dell'inizio | resta sotto il campo |
| **D. Rete** | nessuna connessione, tempo scaduto | come B, ma con un testo solo, uguale ovunque |

Fuori da queste famiglie, e restano nativi:

- **Domande di conferma** («Eliminare il luogo?», «Uscire senza salvare?»): `Alert` nativo, è il gesto giusto su iOS.
- **Permessi di sistema** (posizione, fotocamera): `Alert` nativo.
- **«Vuoi procedere comunque?»** dello staff (limite superato, allievo sospeso): è una domanda, resta `Alert`.

## 3. I due componenti

### Avviso (famiglie B e D)

È `ToastNotice`, già bianco e nero dal 28/10. Tre cambi:

- **Uno solo per tutta l'app**, montato alla radice, chiamato con una funzione. Spariscono i 17 montaggi a mano e lo store ad hoc degli scambi.
- **Sopra tutto, fogli compresi**, sempre in alto sotto la status bar. Il foglio sotto resta aperto e fermo.
- **Un testo solo per la rete**: «Sei senza connessione. Riprova tra poco.»

Aspetto: scheda bianca clay leggera, un glifo monocromatico nero a sinistra, testo nero 15/500 su una o due righe. Nessun colore di fondo, nessuna etichetta. Il rosso `#C13515` solo sul glifo dell'errore.

Movimento: entra dall'alto in 220 ms, esce in 200 ms, curva morbida senza rimbalzo. Resta 3,6 s (di più se il testo è lungo), si toglie trascinandolo in su. Nessun `useReducedMotion`.

Aptica: avviso «warning» per un rifiuto, nessuna per la rete.

### Foglio di notizia (famiglia A)

È il foglio «Crediti finiti» reso generico: un `FormSheet` che abbraccia il contenuto.

- Contenuto: titolo corto, una o due righe che dicono perché e cosa fare, **un bottone nero**. X in alto a destra, niente maniglia.
- Comportamento: si chiude tutta la pila di fogli del flusso, poi si apre questo sulla schermata di partenza. È la sequenza che «Crediti finiti» fa già.
- Movimento: quello nativo del foglio. Aptica: «error», una volta, all'apertura.

### Errore di campo (famiglia C)

Resta sotto il campo con `ClayField`, che ha già la riga d'errore. Si allineano a quello i fogli che oggi usano un testo rosso scritto a mano. Gli `Alert` di «campo mancante» del form di prenotazione staff diventano errori sul campo.

### Regole d'uso

| Situazione | Componente |
|---|---|
| Non puoi andare avanti in questo flusso | Foglio di notizia |
| Puoi riprovare o cambiare una scelta | Avviso |
| È sbagliato o manca un campo | Sotto il campo |
| Manca la rete | Avviso, testo unico |
| Serve una risposta sì/no | `Alert` nativo |

Un punto solo decide quale usare: una funzione che legge l'errore del server (codice, stato, messaggio) e sceglie famiglia e testo. Le schermate non decidono più da sole.

Sparisce il testo rosso sopra i bottoni: `ReviewError`, l'errore di `FlowShell` a fine percorso, le schermate d'errore dentro i fogli.

## 4. Il limite settimanale

Tre momenti, dal più utile al paracadute.

**Sulla home** (oggi «Questa settimana hai una guida»):
> Questa settimana hai ancora una guida.

**Alla scelta del giorno**, se la settimana è piena: i giorni di quella settimana non si scelgono, e sopra il calendario una riga sola:
> Questa settimana hai già 2 guide, il massimo. Scegli un giorno dal 7 dicembre.

Il bottone «Prenota» non si blocca: la settimana dopo resta prenotabile.

**Alla conferma**, se il server rifiuta lo stesso (famiglia A, foglio di notizia):
> **Settimana al completo**
> Hai già 2 guide tra lunedì 30 novembre e domenica 6 dicembre. Contano anche quelle già fatte.
> Bottone: «Scegli un altro giorno»

Con il limite a ore i testi dicono «4 ore di guida» al posto di «2 guide».

## 5. Ordine dei lavori

1. **Basi**: i due componenti, la funzione che classifica gli errori, la regola nuova nel design system (sostituisce «mai toast nei fogli» del 28/10).
2. **Prenotazione allievo**: riepilogo, scambi, posto liberato, last minute, più il limite settimanale.
3. **Resto dell'app allievo**: home, disponibilità, guida di gruppo, registrazione.
4. **Istruttore e titolare**: form di prenotazione, guide di gruppo, esami, impostazioni.
5. **Road** per ultimo e a parte: si usa guidando e di notte, vuole la sua anteprima.

Ogni fase è un rilascio a sé. Anteprime prima di ogni fase, a partire dalla 1.

## Domande aperte

1. **Avviso sopra i fogli.** I fogli sono nativi e stanno sopra l'app: disegnare l'avviso sopra di loro richiede una finestra a parte. Va provato sul simulatore su iOS e Android prima di contarci. Se non regge, nei fogli l'avviso diventa una riga fissa sopra il bottone, uguale ovunque.
2. **Settimane future piene.** Il server dice all'app solo se è piena la settimana corrente. Per spegnere i giorni delle settimane successive serve un dato in più dal backend (piccola aggiunta in `reglo/`). Senza, l'avviso al calendario vale solo per questa settimana e per le altre resta il foglio alla conferma.
3. **Dopo «Settimana al completo»**: il bottone riapre il calendario, oppure basta «Ho capito» e si torna alla home?
