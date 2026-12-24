# Le tue guide (vista allievo)

> Prima si chiamava "Guide annullate": dal 23/09/2026 (REG-510) la vista copre
> **tutto lo storico**, non solo gli annullamenti.

## Cosa fa
Vista "Le tue guide" lato **allievo** con quattro filtri: **Tutte · Future ·
Svolte · Non svolte** (dal 24/12/2026: «Tutte» e il totale contano solo
svolte e in programma; annullate e assenti stanno insieme in «Non svolte»). Raggruppate per mese (più recenti in alto), con badge di
stato e — per le annullate — lo stato della penale (tardiva / addebitata / non
addebitata).

## File chiave
- `src/components/LessonsOverview.tsx` — componente condiviso (segmentato + liste + badge). Prop: `studentId`, `seededUpcoming?`, `onOpenDetail?`.
- `app/(tabs)/home/all-lessons.tsx` — accesso dalla **home** (sheet, `TALL_SHEET`): legge `allLessonsStore` (seed + callback), card programmate **tappabili** → `onOpenDetail`.
- `app/(tabs)/settings/le-tue-guide.tsx` — accesso **durevole** dal Profilo allievo (tab Impostazioni): modalità **autonoma**, card programmate **non** tappabili. Registrato in `app/(tabs)/settings/_layout.tsx` (`TALL_SHEET`).
- `src/screens/SettingsScreen.tsx` — voce **"Le tue guide"** nel `renderStudentContent` (dal REG-786 solo FUORI dalla fase pratica: in pratica le guide stanno nella tab Guide, `student-tabs.md`) (gruppo preferenze, sopra Disponibilità), route `settings/le-tue-guide`. L'allievo non vede `MoreScreen`/"Altro".
- `src/stores/allLessonsStore.ts` — store seed-and-callback della home; ora porta anche `studentId` (serve al segmento Annullate per il fetch storico).
- `src/types/regloApi.ts` — `AutoscuolaAppointment` esteso con `cancelledAt`, `penaltyAmount`, `penaltyCutoffAt`, `lateCancellationAction`.

## Design (v2, piano 004, 13/12/2026)
`FormSheet` v2 con la X nel tondo grigio (le rotte `home/all-lessons` e `settings/le-tue-guide` non hanno più una X propria), filtri come pill di filtro (`FilterPills` in una riga che scorre da bordo a bordo se non ci sta, dal 24/12/2026; le quattro liste e le quattro righe di conteggio restano montate una sopra l'altra e si incrociano in dissolvenza guidata dal `FilterMotion` sul thread della UI, ~200 ms; l'altezza segue la lista scelta a dissolvenza finita), mesi come titoli di sezione, guide come righe col filo (`ListRow`): data · ora · durata, sotto luogo · istruttore; lo stato («Annullata», «Assente») apre la riga grigia solo in «Non svolte». Caricamento = ossa delle righe.

## Comportamento
- **Una sola query** (REG-510) per tutto: `useAppointments` con `from` a −36 mesi,
  `to` a +84 giorni, `light`, `limit:400`. I quattro filtri lavorano sullo stesso
  risultato, quindi **cambiare filtro è istantaneo** — ed è la condizione perché
  la transizione si possa animare: con le query pigre di prima ogni cambio
  sarebbe stato interrotto da uno spinner. Per un allievo sono decine di righe.
- **Future** (fino al 16/12/2026 «Programmate»): futuro con status `scheduled/confirmed/checked_in/pending_review`.
  In home le seedate (`seededUpcoming`) dipingono la lista al primo frame,
  mentre lo storico arriva.
- **Svolte**: `status === 'completed'`.
- **Non svolte** (dal 24/12/2026, prima «Annullate»): in un filtro e un
  conteggio solo (decisione di Tiziano) le annullate dall'allievo
  (`cancellationKind === 'manual_cancel'`: fuori le rimozioni amministrative
  `record_cleanup` e gli annullamenti organizzativi della scuola, regola
  invariata da prima di REG-510) e le assenze (`no_show`). Qui la riga grigia
  si apre con lo stato («Annullata» / «Assente»). «Annullate» come nome non
  andava: un'assenza non è un annullamento.
- **Tutte** (dal 24/12/2026): solo svolte + in programma; le non svolte no.

## Perché lo storico non si vedeva (REG-510)
Segnalato da Scuola Guida Ricca come «le guide importate dal vecchio gestionale
non si vedono, quelle normali sì». **L'inserimento retroattivo non c'entrava**:
sui dati di produzione le 16 guide "normali" e le 11 importate erano tutte
`completed` e passate, identiche a parte `createdAt`, che nessuna query guarda.

La causa era la **finestra temporale**: la Home dell'allievo chiede da
`oggi − 7 giorni`, e questa vista non chiedeva mai guide passate. Le "normali"
si vedevano solo perché erano tutte dell'ultima settimana — passati otto giorni
sarebbero sparite anche quelle.

Il backend serviva già tutto: `getAutoscuolaAppointmentsFiltered` non ha limiti
di data e forza `studentId = utente` per gli allievi. **Nessuna modifica lato
server.**

## Stile: lo stesso di Pagamenti
Dal 23/09 la vista usa il **linguaggio del registro**, condiviso con
`StudentPaymentsScreen` ed estratto in `src/components/ledger/LedgerUI.tsx`:

- `LedgerFilterBar` — filtri con **contatore** accanto all'etichetta, pastiglia
  che scivola, contatori in cross-fade. Scorre in orizzontale: col contatore le
  voci non stanno in una riga fissa senza troncare le parole.
- `StateGlyph` — pastiglia tonda a sinistra che dice lo stato a colpo d'occhio
  (orologio programmata · spunta svolta · X annullata/non presentato · tocco
  esame), al posto dei badge pieni.
- Titolo della riga: giorno · ora d'inizio · durata («Mer 16 set · 16:00 · 1 h»,
  REG-760) con `formatLessonDuration` di `src/utils/date.ts`; senza `endsAt`
  la durata non compare.
- Stato come **testo colorato a destra**, una parola sola. Il dettaglio della
  penale ("Annullata tardi · Addebitata") va nella riga sotto.
- REG-780 (2026-11-24): **niente importi in euro** nell'app. `formatEuro` è stato
  tolto. Era nato per il crash REG-511: `penaltyAmount` è un `Decimal` che via
  JSON arriva come stringa; se un importo dovesse tornare, va riscritto
  tenendone conto.

> Chi aggiunge una terza lista di questo tipo parte da `LedgerUI`, non copia.

## Animazioni
Reanimated, tempi dal design system:
- **indicatore del filtro** che scorre sotto la pillola attiva (spring
  damping 22 / stiffness 240, lo stesso degli sheet);
- **transizione della lista** in dissolvenza al cambio filtro (`key={tab}`);
- **entrata a cascata** delle card (`FadeInDown`, 28 ms per riga, **fermata a
  10 righe**: oltre, l'ultima card arriverebbe mezzo secondo dopo la prima e
  sembrerebbe lentezza, non ritmo);
- **feedback aptico** leggero al cambio filtro (`Haptics.selectionAsync`).

I quattro filtri stanno in **una riga non scorrevole**, pillole compatte che si
dividono lo spazio: una voce fuori schermo è una voce che nessuno trova.
- **Modalità autonoma** (`le-tue-guide.tsx`): risolve l'allievo collegato via `regloApi.getStudents()` + `findLinkedStudent` (match per email, poi per nome) e passa lo `studentId` alla vista condivisa.

## Badge
| Condizione | Badge |
|-----------|-------|
| `status === 'completed'` | **"Svolta"** (verde) |
| `status === 'no_show'` | **"Non presentato"** (rosso) |
| futura e programmata | **"In programma"** (blu) |
| `cancelledAt > penaltyCutoffAt` | **"Annullamento tardivo"** (ambra) |
| tardiva **e** `lateCancellationAction === 'charged'` | **"Addebitata"** (scuro; da REG-780 senza importo) |
| tardiva **e** `lateCancellationAction === 'dismissed'` | **"Non addebitata"** (verde) |
| non tardiva | **"Annullata"** (grigio) |

## API / dati
- Nessun nuovo endpoint: riusa `useAppointments` / `getAppointments` con `status:'cancelled'` + `light:true`. I campi annullamento arrivano dal ramo **`light`** di `getAutoscuolaAppointmentsFiltered` lato backend (`cancelledAt/penaltyAmount/penaltyCutoffAt/lateCancellationAction`). Vedi `reglo/docs/features/appointments.md` e `penalties.md`.

## Connected features
- **Booking Flow** — le guide programmate sono le stesse dell'agenda allievo; card home tappabili aprono il dettaglio guida.
- **Backend (`reglo`)** — semantica cancellazioni: `manual_cancel` (annullamento allievo, con preavviso/penale), `record_cleanup` (pulizia storico owner, esclusa da questa vista).
- **Home allievo** — **non** toccata da REG-510: la Home resta com'era (finestra
  `oggi − 7 giorni`, nessuno storico). Lo storico vive qui.

## Il percorso patente (REG-458)

Le guide **non** hanno una colonna che dica a quale percorso appartengono: si
ricava dalla data, confrontandola con lo `startedAt` dei percorsi che
`/api/autoscuole/me` ora restituisce (`licensePaths`, tutti, non solo i
conseguiti). La regola sta in `src/utils/licensePaths.ts` ed è il **gemello** di
`lib/autoscuole/license-paths.ts` nel repo web, dove è coperta dai test: se
cambia una, cambiano entrambe. Un allievo che vede sull'app un insieme di guide
diverso da quello che la segreteria vede sul gestionale è peggio del bug che
questo codice risolve.

Tre regole:

1. **Con meno di due percorsi non si filtra e la riga non compare.** È il caso
   di quasi tutti gli allievi.
2. **Il default è il percorso in corso.** Chi ha preso la A2 e ha appena
   iniziato la B non deve ritrovarsi l'esame della A2 in cima a "Le tue guide".
3. Le guide precedenti **non spariscono**: la riga dice quante sono e «Vedi
   tutte» le riporta. Anche lo stato vuoto lo dice, invece di un "Nessuna guida"
   che sarebbe una bugia.

Il filtro si applica **alla fonte** (`everything` → `all`), quindi conteggi,
sotto-filtri e le programmate seedate dalla home lo rispettano tutti.

> Bug del 2026-10-09: l'app mostrava a `marco@reglo.it` (Autoscuola Maltese)
> l'esame del 2/9 e la guida del 24/9, entrambi del percorso A2 conseguito,
> dentro il percorso B appena avviato. Il gemello lato web è descritto in
> `reglo/docs/features/license-paths.md`.

## La stessa regola nella scheda ISTRUTTORE

`StudentNotesDetailScreen` (dettaglio allievo lato istruttore) usa lo stesso
`src/utils/licensePaths.ts`, con i percorsi che arrivano da
`/api/autoscuole/students` (`licensePaths`, presente solo per chi ne ha più di
uno). Il filtro si applica **alla fonte**: `rawAppointments` resta grezzo,
`appointments` è il derivato filtrato, e ogni consumatore a valle eredita il
filtro — storico guide, contatore dell'obbligo (per percorso, come da decisione
di prodotto), voto medio, ore guidate.

⚠️ `allAppointments` resta **non filtrato** di proposito: alimenta il blocco
pagamenti, e i crediti sono dell'allievo, non del percorso. Se un domani filtri
anche quello, un allievo che riparte si vede azzerare i debiti.

La riga di contesto usa `src/components/InfoBanner.tsx`, variante `quiet`:
niente riempimento, un filetto sotto, occhiello maiuscolo (11/700/1.2, come il
`sectionLabel` della schermata) sopra il valore in evidenza (15/700, come
`tlTime`), e l'azione con la freccia di iOS — **senza sottolineatura**, che è
un'abitudine del web.

La variante `filled` è il banner "Prenotazione multipla" del form di
prenotazione, da cui il componente nasce: sfondo pieno, icona nel cerchio, un
toggle a destra. **Due forme per due mestieri**: `filled` contiene un controllo
che si usa, `quiet` dice soltanto cosa stai guardando. Riempire di grigio una
riga che informa la farebbe pesare quanto una che si usa, e su una scheda già
densa diventa una macchia.

### Il movimento del filtro (2026-10-10)

Il filtro era corretto ma **scattava**: testi sostituiti di colpo, guide che
comparivano e sparivano senza transizione, la sezione che saltava a una nuova
altezza, e nessun feedback al tocco su una riga che invece è un controllo.

⚠️ **Questa sezione è stata riscritta due volte, e la seconda versione è quella
giusta.** La prima stesura metteva molle, spostamenti, cascate per riga e una
freccia che ruotava: a schermo la scheda **ondeggiava** e sembrava un
giocattolo. Bocciata («animazioni totalmente esagerate, sembra il parco
giochi»). Serve per capire il criterio: su una scheda densa di dati il
movimento va speso **una volta sola**, dove un salto si vedrebbe.

**Un solo movimento vero**: toccando «Vedi tutto» lo storico si apre o si
chiude e **l'altezza scorre**, così quello che sta sotto scivola invece di
saltare. Tutto il resto è opacità.

| Dove | Cosa | Curva / durata |
|---|---|---|
| Storico guide (istruttore) e lista guide (allievo) | l'altezza scorre quando il filtro aggiunge o toglie righe | `LinearTransition.duration(240).easing(Easing.out(Easing.cubic))` |
| `InfoBanner` (entrambe le forme) | testi che cambiano valore | dissolvenza 160ms, chiave sul valore |
| Storico guide | contenuto che si sostituisce | dissolvenza 180ms, chiave sul percorso |
| Numeri della scheda, contatore obbligo, frase di stato | dissolvenza sul cambio di percorso | 160ms |
| Barra dell'obbligo | cambio di tinta, **tutti i segmenti insieme** | 160ms |
| Tocco | il solo velo di `opacity` 0.6, come ogni altra riga tappabile | — |

⚠️ **`duration` + `easing`, mai `springify()`.** La molla è precisamente quello
che faceva ondeggiare: una lista che rimbalza a ogni cambio di filtro è il
difetto, non la cura.

⚠️ **Per far scorrere l'altezza serve un involucro a identità stabile.** Una
transizione di layout su un nodo che **si rimonta** (la chiave cambia) non ha
niente da interpolare: salterebbe. Quindi l'involucro con `layout` sta fuori e
la chiave, con la sua dissolvenza, sta dentro.

**Fuori, deliberatamente**: cascata e scaglionamento delle righe (entrata,
uscita, ordine di apparizione), scala al tocco, rotazione della freccia,
riempimento a scaglioni della barra dell'obbligo, scivolamento della larghezza
della riga di contesto.

⚠️ **La cascata per riga che si vede in «Le tue guide» cambiando percorso non è
di questo lavoro**: è l'entrata preesistente della lista (`FadeInDown` a 26ms
per riga), la stessa che parte a ogni cambio di tab. Da quando il percorso è
nella chiave della lista, parte anche lì.

**«Riduci movimento»**: restano le sole dissolvenze — che movimento non sono.
Lo scorrimento dell'altezza si disattiva da sé (`ReduceMotion.System` è il
default delle transizioni di layout); le dissolvenze sono marcate
`ReduceMotion.Never` **di proposito**, altrimenti Reanimated le salterebbe e lo
scatto tornerebbe esattamente dov'era.

Lo stesso difetto era in `LessonsOverview` (app allievo) per la stessa
ragione: la chiave della lista conteneva il tab ma **non** il percorso, quindi
«Vedi tutte» faceva comparire le guide vecchie di scatto. È il terzo caso in
cui questo bug ricompare su una superficie dimenticata.
