# 016 — Guide di gruppo, allievo e istruttore, in design system v2

Richiesta di Tiziano (17/12/2026 notte, via Hiro, in autonomia: le scelte di design le prende Hiro, niente
approvazioni intermedie). Ripassare e rifare in v2/Airbnb TUTTA l'esperienza delle guide di gruppo sul mobile,
dai due ruoli. Solo commit locali, MAI push/OTA/prod. Backend `~/Developer/reglo/reglo` solo in lettura.

Regole date: misure Airbnb 1:1, niente pillole decorative, lime solo sulla CTA della barra fissa e mai a contatto
col nero, CTA `#222` coi tre puntini in caricamento, form sheet adattivo senza grabber con X nuda, freccia indietro
nuda, skeleton con la stessa impalcatura, animazioni veloci e morbide, gerarchia a 3 livelli con UNA protagonista,
icone 3D solo dove servono e riusando le esistenti (niente Gemini stanotte). Nessuna funzione sparisce o rallenta.
Bug funzionali (prenotazione, posti, valutazione): sistemarli e annotarli qui. Robatto: «guide moto» = SEMPRE
guide di gruppo moto. Anteprime prima|dopo ritagliate in `/tmp/hiro-anteprime/guide-gruppo/` (HIRO_SHOT).
Fine lavoro: simulatore e Metro ACCESI, app aperta sulla guida di gruppo lato allievo, riepilogo di cosa provare.

## Fasi

1. Dati di prova su staging (guide di gruppo future auto e moto, un allievo iscritto, uno con posti da prendere)
   e catture «prima» di ogni nodo dell'albero qui sotto, dai due ruoli; bug funzionali verificati sul codice.
2. Allievo, scoperta e presa del posto: dove e quando gli diciamo delle guide di gruppo (Home, notifica, offerta),
   pagina dei posti liberi, «Prendi il posto» / «Non mi interessa», guida non prendibile, vuoto.
3. Allievo, guida presa: card in Home e tab Guide, foglio della guida di gruppo (gemello del foglio guida singola),
   ritiro con penale, prima/durante (Road) /dopo (guida fatta, pagellino, storico).
4. Istruttore, creazione e agenda: «+» → nuova guida di gruppo (auto/moto), blocco in agenda e in «Oggi».
5. Istruttore, gestione: foglio della guida, Allievi (posti, presenze, aggiunta, inviti), azioni per allievo
   (presenza, pagellino, nota, moto, rimuovi), Road di gruppo, opt-in dal dettaglio allievo.
6. Verifica incrociata dei due ruoli sul simulatore, tavole prima|dopo, docs (`docs/features/group-lessons.md`,
   design-system), stato finale (app aperta sulla guida di gruppo dell'allievo), riepilogo.
7. (Riaperta 17/12 mattina, feedback di Tiziano lato allievo) La guida di gruppo si riconosce a colpo d'occhio
   ovunque anche quando non è la prossima; illustrazione della card dei posti liberi a misura Airbnb; via la card
   «Guide di gruppo» da Guide › In programma (In programma = solo le guide prese).
8. Pagina «Guide di gruppo» (posti liberi) memorabile, stile Esperienze di Airbnb: card protagonista con immagine
   grande, giorno e orario, istruttore col volto, posti a pallini anonimi, CTA. Prima 1–2 proposte, poi la scelta.

## Inventario ad albero (fase 1) — nodo → cosa si apre e come

Gate allievo: `settings.groupLessonsEnabled` (autoscuola) + `CompanyMember.groupLessonsOptIn` (allievo) + canale
`groupSeats` delle eccezioni di prenotazione + patente/veicolo idonei; `bookingBlocked` → guida visibile ma spenta.

### Allievo
- **Home pratica** (`PracticeHome` + `homeModel.ts`)
  - promo «Guida di gruppo <giorno> alle <ora>: N posti liberi» (modo `exceptions`) o «Guide di gruppo: N posti
    liberi per te» (modo `open`) → PUSH `group-lesson-invites` (pagina-lista: va a tutta pagina, ha il suo scroll).
  - protagonista «Guida di gruppo · domani» (la prossima guida può essere di gruppo) → FOGLIO `group-lesson-detail`
    (azione rapida/consultazione: dettaglio corto, si chiude trascinando).
  - «Le tue guide» (righe successive), «Tutte» → stessa logica.
- **Notifica `group_lesson_invite`** (banner `NotificationOverlay` + inbox) → PUSH `group-lesson-invites`.
- **Offerta di posto** (`SlotOfferSheet`) → PUSH `group-lesson-invites` dopo la chiusura.
- **Posti nelle guide di gruppo** (`GroupLessonInvitesScreen`, PushPage): una guida per blocco (giorno, orario,
  istruttore, veicolo/moto + tipo birilli/strada, posti liberi), «Non mi interessa» / «Prendi il posto» → toast;
  non prendibile = spenta con la frase del server; vuoto; pull-to-refresh.
- **Tab Guide** (`StudentGuideScreen`): riga della guida di gruppo (`GroupCluster` coi compagni anonimi) →
  FOGLIO `group-lesson-detail`; guida fatta → `guide/lesson` (StudentDoneLessonSheet, coi `GroupDots`/turni Road).
- **Foglio guida di gruppo** (`group-lesson-detail`, FormSheet): Inizio | Fine, posti occupati (anonimi),
  istruttore (+ colleghi), tipo moto, moto assegnata o «A rotazione», auto al seguito; «Ritira iscrizione» →
  conferma nativa con l'avviso della penale.
- **Durante**: Road dell'allievo (in guida di gruppo vede solo la sua parte).
- **Dopo**: foglio della guida fatta (percorso/esercizi, i suoi turni, presenza, pagellino dell'istruttore).

### Istruttore / titolare
- **Agenda** (`WeeklyAgendaView`, blocco `agenda-group-<id>`) e **Oggi** (`AgendaTodayCard`, giorno della scuola)
  → FOGLIO `manage-group-lesson`.
- **«+»** (`TabPlusMenu` / `add-action`) → «Guida di gruppo» → FOGLIO `create-group-lesson`
  (`CreateGroupLessonScreen`: Auto | Moto, giorno, ora, durata, istruttore, veicolo o flotta moto, auto al seguito,
  tipo moto, posti, allievi, «Apri i posti agli inviti») → picker a foglio (`select-date`, `time-picker`,
  `select-options`, `select-exam-students`).
- **Foglio guida di gruppo** (`manage-group-lesson`): titolo, stato, riquadro Istruttore | Veicolo (moto: Moto),
  «Allievi · n di m» → FOGLIO `manage-group-lesson-participants`; Giorno e ora, Altri istruttori
  (`manage-co-instructors`), Auto al seguito, Tipo moto, Posti, «Annulla guida di gruppo» (conferma nativa);
  CTA «Entra in Road» (`road-group-invite`).
- **Allievi** (`manage-group-lesson-participants`): una riga per allievo con la presenza → foglio d'azione
  `lesson-actions` (presenza, moto, nota `edit-notes`, scheda allievo, pagellino, rimuovi); «Aggiungi allievo»
  (picker con ricerca oltre 8), «Invita allievi idonei», «Segna tutti presenti».
- **Dettaglio allievo** (`StudentNotesDetailScreen`): interruttore «Guide di gruppo» (opt-in).

## Stato

- **FATTO 17/12 (commit locale, verificato sul simulatore su staging: con il ripiego spento la foto arriva lo stesso)**: REG-980 è in produzione, `getGroupLessonInvites` restituisce
  `instructorId: string | null` accanto a `instructorName`. Negli inviti alle guide di gruppo usare `instructorId`
  (foto e profilo dell'istruttore) al posto della ricerca per nome in `getInstructors()`, con ripiego sul nome se è
  null; tipo in `regloApi.ts`. Solo commit locale.
- **FATTO 17/12 (commit locale, approvato da Tiziano), criticità F rivista**: il fascicolo NON compare MAI in home (né Pratica né Teoria):
  fascicolo non completo/approvato = l'allievo resta nel cancello (/iscrizione, «In attesa»), mai «in home col
  fascicolo da finire»; per gli iscritti vale la scelta dell'autoscuola (gestionale/010, in fondo). Tolta anche la
  card «Hai ancora N guide di credito: fissa la prossima guida» (`homeModel` promo `book-more`, test aggiornato).
  Guida/esame protagonista, «Prenota una guida» sempre in cima. Tavola `/tmp/hiro-anteprime/criticita-f/
  tavola-criticita-f-v2.png`; forzature ANTEPRIMA-F tolte. Nello stesso commit, approvati: `DossierFixCard` a 1 riga e
  «Il tuo fascicolo» col timbro colorato (valgono in «In attesa» e nella pagina del fascicolo). Proposta (non fatta): «Rifai» dopo l'approvazione passa dal cancello (AuthGate
  `gated` anche con richieste di rifare aperte → /iscrizione stage `fix`), via il momento «Rifai» dentro la Home.
- **Da fare dopo il giro icone (nota del 17/12, criticità F del piano gestionale/010 §3)**: nella Home Pratica
  (`AllievoHomeScreen.tsx` ~r. 1040 e 1913–1923) la card del fascicolo incompleto prende il posto della card
  principale: spariscono prossima guida ed esame e, senza guide, anche «Prenota». Correzione (opzione 1): in Pratica e
  Teoria la protagonista resta la guida, il fascicolo scende sotto come riga/card piccola; protagonista solo nella
  Home «In attesa». Prima anteprima per Tiziano (HIRO_SHOT), poi codice. Commit solo locale (esce con la build nativa).
- **Fatto (ritocchi dopo il piano, 17/12, richiesti da Tiziano, commit locale)**: il pagellino del singolo posto si
  intitola «Pagellino di <nome>» (`pagellinoOnly.title`); «Annulla guida di gruppo» sparisce a guida finita (`ended`
  = dopo `endsAt`; resta tra inizio e fine). Decisioni di Tiziano: dati di prova su staging restano per ora; v2 resta
  sul branch (niente OTA né merge); B3, B4 e `instructorId` nell'invito li fa un altro terminale sul repo web.
- **Fatto (fase 8, 17/12, tavola C4 APPROVATA da Tiziano, commit locale)**: pagina «Guide di gruppo» dell'allievo.
  - Giri: A/B (card con foto grande / illustrazione) «ingombranti»; C (copertina con gli omini) ok solo per la
    copertina; C2 (slot col filo + selezione e barra fissa) «non pare Airbnb»; C3 (card del riferimento Airbnb
    «Upcoming availability», misurata alla stessa scala) design approvato; C4 = C3 + tocco che apre il form sheet.
  - Codice: `GroupLessonInvitesScreen` (copertina, card in memo, `PressableScale`, `openInvite` stabile),
    `groupInviteShared.tsx` (`SeatCloud`, formati, passaggio invito lista → foglio), `GroupInviteSheet.tsx` + rotta
    `app/(tabs)/home/group-invite.tsx` (FORM_SHEET), `SkInvite` rifatto. Regola in design-system §3.7.
  - Foto dell'istruttore: l'invito ha solo il nome, l'id viene da `getInstructors()`. Fix backend consigliato:
    `instructorId` nell'invito.
  - Tavole in `/tmp/hiro-anteprime/guide-gruppo/fase8/` (`tavola-c4.png`, `transizione.png`, `card-vs-card.png`).
  - **Dati di prova fase 8 su staging da togliere** (Autoscuola Reglo, creati come istruttore@reglo.it):
    `715f34d7…` ven 18/12 15–17 Andrea Romano, Fiat Panda (allievo9 + allievo27 iscritti) — **nascosta ad allievo8
    da un «Non mi interessa» registrato per errore durante le prove**: da ripulire insieme agli altri;
    `5f033c7a…` sab 19/12 9–11 Giulia Conti, Ford Fiesta (allievo9); `11d601b3…` mer 23/12 15–17 Luca Ferrari,
    Peugeot 208 (nessuno). Già annullate: `db1fe3bf…` (Clio), `b61911ba…` (Yaris).
- **Fatto (fase 7, 17/12 mattina, approvata da Tiziano «molto meglio», commit locale)**:
  - Home (`PracticeHome`): `LessonMedia` mostra per la guida di gruppo l'illustrazione «persone» (gruppo moto: la
    moto) al posto della foto dell'istruttore, quindi in tutte le tessere e righe della Home (Prossime guide, ultime
    guide, riga singola, guida fatta); etichetta bianca sulla foto «Di gruppo» / «Di gruppo · moto» / «Prossima · di
    gruppo»; via il «· g…» troncato sotto. Card principale con la guida di gruppo come prossima: le persone (o la
    moto) invece dell'auto.
  - Card suggerimento (`PromoCardView`, tutte le Home): illustrazione 90 pt in colonna 96 (prima 56 in 80).
  - Guide › In programma: card di gruppo con miniatura «persone» al posto della tessera data, titolo «Guida di
    gruppo con Chiara» (moto: «Guida di gruppo moto…»), sotto «Venerdì 18 dicembre · 10:00 – 12:00». Tolta la
    card «Guide di gruppo · N guide con posti liberi» e la sua query (l'invito resta in Home e nelle notifiche).
  - Guide › Fatte: guida di gruppo senza percorso con la miniatura «persone» al posto della zona.
  - Notifiche: già esplicite nel titolo («Guida di gruppo disponibile / fissata»), nessun intervento. L'allievo non
    ha un'agenda. Il foglio della guida dice già «Guida di gruppo» sotto il titolo.
  - Tavole `fase7/home-prima-dopo.png`, `fase7/in-programma-prima-dopo.png`, `fase7/fatte-prima-dopo.png`.
  - Doc: `docs/features/group-lessons.md` (come appare una guida di gruppo nelle liste dell'allievo).
  - Chiusura dell'app durante le catture (09:11): SIGSEGV in `XCTAutomationSupport` (lo strato iniettato da
    Maestro), stessa firma del crash delle 02:16; nessun frame dell'app né errore JS. Preesistente, non legato alle
    modifiche, solo con Maestro attivo. Accortezza: qualche secondo dopo un hot reload prima del tocco successivo.
- **Fatto (fase 6, 17/12 notte)**: giro dei due ruoli rifatto (istruttore: creazione, foglio, allievi, presenze,
  pagellino; allievo: home, foglio della guida di gruppo). `tsc` 0 errori, `homeModel.test` 15/15. Doc aggiornata
  in `docs/features/group-lessons.md` («v2, piano 016»); design system invariato (nessun token nuovo, solo l'icona
  `moto` in `LineIcon`). Tavola `finale.png`. Simulatore e Metro (pid 35693) accesi, app su allievo8 col foglio
  della guida di gruppo di ven 18/12 aperto. Niente push né OTA. **Piano chiuso** salvo le scelte di Tiziano.
- **Per Tiziano**: B4 (inviti moto a chi ha la B) e B3 lato server sono da fare nel backend; vedi «Bug trovati».
- **Fatto (fase 5, 17/12 notte)**: istruttore, gestione.
  - Foglio guida di gruppo (`manage-group-lesson`): niente vuoto sotto Istruttore | Veicolo (`ListSection first`);
    «Giorno e ora» (doppione del sottotitolo) diventa il comando «Sposta la guida · Giorno, ora e durata per tutti»,
    solo finché la guida non è iniziata; «Posti» sparisce a guida iniziata; icone distinte (Allievi `personCheck`,
    Altri istruttori `person`, Posti `people`). Guida finita con presenze da segnare: CTA nera «Segna le presenze»
    nel footer (apre gli allievi); «N presenze da segnare» resta solo sotto il titolo (non più ripetuto sui volti).
  - Allievi: «Presenza da segnare» al posto di «Da segnare»; a guida iniziata niente «Aggiungi allievo» né «Invita
    allievi idonei»; «Segna tutti presenti» diventa la CTA nera del footer e scrive SOLO i posti senza presenza, uno
    per uno con l'endpoint del singolo posto (B3 aggirato sul mobile): «Segna tutti presenti» / «Segna presenti gli
    altri N» / «Segna presente Federico».
  - Azioni del posto: «Pagellino» a guida iniziata e allievo non assente (B1): foglio `lesson-pagellino` in modo
    `pagellinoOnly` (niente autosave, che resta solo di Road) e «Salva» → `updateAppointmentDetails(seat,
    { evaluations })`, mai `sheet: true`. «Rimuovi dalla guida» solo prima dell'inizio.
  - Provato su staging (Autoscuola Reglo, istruttore@reglo.it, gruppo del 15/12): Martina segnata «Assente», poi
    «Segna presente Federico» → Federico presente e Martina resta assente; pagellino di Federico 4/5 su «Controllo
    del veicolo» salvato e riletto. Dati di prova rimasti così.
  - Tavole `fase5-prima-dopo.png` (le tavole tagliano il footer) e `fase5-b1-b3.png` (CTA, esito, pagellino).
  - Non fatto: il titolo del foglio pagellino del posto è «Pagellino» senza il nome (il sottotitolo in quel modo è
    nascosto dal componente); «Annulla guida di gruppo» resta anche a guida finita (il server la accetta).
- **Fatto (fase 4, 17/12 notte)**: istruttore, creazione (`CreateGroupLessonScreen`).
  - Niente vuoto sotto il segmentato (`ListSection first`: prima c'erano 40 di sezione + 12).
  - «Ora» da «Nuovo» di notte: prima delle 7 le 9 dello stesso giorno, dalle 20 le 9 del giorno dopo (prima «02:30»);
    un orario toccato in agenda resta quello.
  - Icona a linea `moto` nuova in `LineIcon` (ruote come le gomme dell'auto, sella e serbatoio) per la riga «Moto»
    (prima l'auto); «Allievi» con `personCheck` (prima la stessa icona di «Posti»).
  - Blocco in agenda e «Oggi»: lasciati come sono (stessa grammatica dell'esame: colore di «Aspetto agenda», n/posti,
    nomi; moto con l'icona birilli/strada).
  - «Da scegliere» resta nero: è la regola `subtitleTodo` (da fare = nero).
  - Tavola `fase4-prima-dopo.png`. Simulatore loggato come istruttrice.
- **Fatto (fase 3, 17/12 notte)**: allievo, guida presa.
  - Foglio `group-lesson-detail` GEMELLO della singola: titolo = il giorno, sotto «Guida di gruppo · Domani» (moto:
    «Guida di gruppo moto», iniziata: «In corso»); Inizio | Fine; `PersonRow` col volto e il telefono
    dell'istruttore (colleghi: «Con …»); posti a pallini anonimi; tipo moto, mezzo («L'auto della guida» / «La tua
    moto»), luogo `PlaceRow`; riga della penale come la singola («Puoi ritirarti senza penale fino a …»). I dati del
    posto arrivano dal seed (`groupLessonStudentStore.seat`, nuovo): titolo, orari, istruttore e luogo subito, solo
    posti e mezzo aspettano il dettaglio di gruppo.
  - **B2 sistemato**: «Ritira iscrizione» solo prima dell'inizio (dopo il server rifiuta: non si propone).
  - Tab Guide «In programma»: riga-card suggerimento «Guide di gruppo · 1 guida con posti liberi» (icona `persone`)
    → pagina dei posti; query `['groupLessonInvites', id, 'count']` (il server filtra opt-in/canale/idoneità), che
    la pagina dei posti invalida dopo una risposta (e `appointments` se ha preso il posto).
  - Decisione: i pallini dei posti restano (dicono i posti vuoti, la pila `GroupDots` no); `GroupDots` resta nelle
    righe e nelle card.
  - Guida fatta e Road di gruppo lato allievo: già v2 e corretti in fase 1 (nessun intervento).
  - Tavola `fase3-prima-dopo.png`.
- **Fatto (fase 2, 17/12 notte)**: pagina «Guide di gruppo» dell'allievo e le sue entrate.
  - Pagina (`GroupLessonInvitesScreen`): sottotitolo che conta le GUIDE («1 guida con posti liberi», prima «1 posto
    che puoi prendere»: `invitesLead`); per ogni guida giorno, orario, poi l'istruttore come l'host di Airbnb
    (`Face` 40 + «Con Nome» 16 nero, mezzo e tipo moto grigi sotto), posti 16 nero a 16, bottoni invariati.
    Skeleton `SkInvite` con la stessa impalcatura (volto + righe).
  - Notifica (inbox): apre la pagina con `focus`=guida e `at`=inizio; quella guida va in cima; se non c'è più
    (piena, scaduta, non adatta) una riga grigia «La guida di gruppo di lunedì 21 dicembre non è più disponibile per
    te.» (anche nel vuoto). Copre sul mobile il sintomo di B4.
  - Home: card «Guide di gruppo» con la stessa frase nei due modi (`groupPromoTitle` in `homeModel.ts`): prima guida
    con giorno, ora e posti, poi «, e un'altra guida» / «, e altre N guide» (prima «1 posto libero per te» contava
    le guide). Test `tests/home/homeModel.test.ts` aggiornati (15/15).
  - Catture: `/tmp/hiro-anteprime/guide-gruppo/dopo/` (a01, a03, a07) e tavola `fase2-prima-dopo.png`.
  - Simulatore loggato come allievo8.
- **Fatto (fase 1)**: ricognizione (docs mobile, codice dei due ruoli, backend), inventario qui sopra.
  Dati di prova su staging, «Autoscuola Reglo» `655e408a…`, istruttrice Chiara Marino (`istruttore@reglo.it`),
  tutte create via API come lei (script `gl-seed.sh` / `gl-invite.sh` nello scratchpad della sessione):
  - `b89acec0…` auto, mar 15/12 15–17, Fiat Panda, 3 posti: allievo8 + allievo9 (passata: presenze e pagellino);
  - `84e8d5cf…` auto, ven 18/12 10–12, Fiat Panda, 4 posti: allievo8 (Martina Caruso) + allievo9 (la guida presa);
  - `d82de0e5…` moto birilli, lun 21/12 9–12, Honda CB500F + Yamaha MT-07 + QA A1, 3 posti: allievo5; inviti aperti;
  - `f79ccc46…` auto, mar 22/12 10–12, Citroën C3, 3 posti: allievo9; inviti aperti (allievo8 la vede).
  Catture «prima» in `/tmp/hiro-anteprime/guide-gruppo/prima/` (a01–a07 allievo8, i01–i11 istruttrice).
  Simulatore ora loggato come istruttrice. Maestro: SOLO tocchi a punti (il tocco per testo fa cadere l'app
  dentro `XCTAutomationSupport`, crash del 17/12 02:16).
- **Cosa ho visto (da sistemare nelle fasi)**:
  - Allievo: Home ok (protagonista «Guida di gruppo · domani», riga «Guide di gruppo: 1 posto libero per te»).
    Pagina posti: «1 posto che puoi prendere» sopra «2 posti liberi su 3» (conta guide, dice posti); blocco
    senza respiro, testo grigio a 2 livelli. Foglio guida di gruppo: titolo «Guida di gruppo» invece del giorno
    (la singola ha il giorno), istruttore senza volto né telefono, niente luogo (il posto ha la sede), pallini
    propri invece di `GroupDots`, «Ritira iscrizione» anche a guida iniziata (B2). Tab Guide «In programma»: nessun
    accenno ai posti liberi. Guida fatta: ok, niente compagni (giusto).
  - Notifiche: allievo8 (patente B) ha l'invito alla guida MOTO del 21/12 che poi non trova (B4, inbox di recupero).
  - Istruttore: foglio guida di gruppo con un vuoto sotto il riquadro Istruttore | Veicolo, «Giorno e ora» che
    ripete il sottotitolo, stessa icona per Allievi e Altri istruttori; guida finita con «2 presenze da segnare»
    senza protagonista né CTA. Allievi: «Da segnare» (regola: «Presenza da segnare»), «Invita allievi idonei» e
    «Aggiungi allievo» anche a guida passata, «Segna tutti presenti» grigio in cima. Azioni del posto: niente
    pagellino (B1), «Rimuovi dalla guida» anche a guida passata. Creazione: vuoto sotto il segmentato, icona auto
    per la moto, «Ora 02:30» di notte.
- **In corso**: —
- **Prossimo passo**: nessuno nel piano (fasi 1–8 fatte): pulizia dei dati di prova su staging (fasi 1 e 8) col via di Tiziano. Rilascio (OTA) solo col via di Tiziano. Per vederla: login allievo8 (vedi metodo
  sopra: `dev/auth?s=login`, email con `inputText`, password con `simctl pbcopy` + pressione lunga + «Paste» a
  14%,37%, «Accedi» a 50%,39%, poi `terminate`+`launch`; appunti svuotati).
- **Decisioni**: piano nuovo 016 (nessun piano esistente sulle guide di gruppo v2; il v2 parziale del 13–14/12 è
  in `docs/features/group-lessons.md` §v2).
- **Backend (letto, `reglo/` A = `autoscuole.actions.ts`, AV = `autoscuole-availability.actions.ts`)**: la lista
  posti dell'allievo (`getGroupLessonInvites`, AV:5966) è vuota se manca l'opt-in, se il canale `group_seat` è
  chiuso o se `groupLessonsDiscoveryEnabled === false`; `groupLessonsEnabled` blocca solo creazione e agenda.
  Presa del posto in transazione con `FOR UPDATE` («Posti esauriti.» se piena). Ritiro rifiutato a guida iniziata
  («La guida è già iniziata.»). Presenze: endpoint di gruppo `attendance` (present → `checked_in`/`completed`,
  absent → `no_show`). Pagellino: per posto con `PATCH appointments/[seat]` `evaluations` (MAI `sheet:true` sui posti
  di gruppo: con una presenza passa dal saldo Stripe delle guide singole). Allievo rimosso o guida annullata: il
  server non avvisa l'allievo.
- **Bug trovati**:
  - B1 (mobile, funzione mancante) Fuori da Road l'istruttore non può compilare il pagellino di un allievo di una
    guida di gruppo: il foglio d'azione del posto non ha la voce. → fase 5, riusando il foglio di Road
    (`updateAppointmentDetails`, niente `sheet:true`).
  - B2 (mobile) Il foglio della guida di gruppo dell'allievo propone «Ritira iscrizione» anche a guida iniziata o
    passata: il server rifiuta. → fase 3 (non si propone ciò che il server non accetta).
  - B3 (backend, solo annotato) «Segna tutti presenti» (`{all:true}`) sovrascrive anche i posti già «Assente» e
    non ha limite d'orario (A:12775). → fase 5: sul mobile si segnano solo i posti senza presenza, uno per uno.
  - B4 — PER TIZIANO (backend, non toccato). **Invito moto a chi ha la patente B**: l'inbox di recupero
    (`reglo/app/api/autoscuole/notifications/route.ts`, ciclo `glInvites` ~r. 288) controlla la patente solo con
    `gl.vehicle && !vehicleServesLicense(...)`, ma le guide moto non hanno `vehicle` (hanno la flotta
    `fleetVehicles`): il filtro salta e allievo8 (B) vede l'invito alla moto del 21/12, che poi la lista
    (filtrata bene) non mostra. Fix proposto: per `gl.kind === "moto"` includere `fleetVehicles.vehicle` nella query
    e usare `eligibleForMotoGroup({ fleet, student })` (+ il controllo REG-419 di categoria esatta) come fa l'invio
    in `autoscuole-availability.actions.ts` ~r. 5309. Stesso controllo del broadcast: salta anche lì se
    `vehiclesEnabled` è spento (giusto: senza veicoli non si sa). Sul mobile ora la pagina dice «non è più
    disponibile per te» invece di tacere.
  - B4 (backend, solo annotato) aggiunta dallo staff sui gruppi auto senza blocco di riga (A:12014): una presa
    contemporanea può superare i posti; l'inbox di recupero manda inviti moto anche a chi non è idoneo; la presa
    copia la nota della guida sul posto (AV:5690). Da girare al backend, non toccati stanotte (repo in sola lettura).
- **File toccati**: questo piano; fase 2: `src/screens/GroupLessonInvitesScreen.tsx`,
  `app/(tabs)/home/group-lesson-invites.tsx`, `src/screens/NotificationInboxScreen.tsx`,
  `src/screens/allievoHome/homeModel.ts`, `src/components/v2/Skeleton.tsx` (`SkInvite`), `tests/home/homeModel.test.ts`;
  fase 3: `app/(tabs)/home/group-lesson-detail.tsx`, `src/stores/groupLessonStudentStore.ts`,
  `src/screens/AllievoHomeScreen.tsx`, `src/hooks/useStudentLessonActions.ts`, `src/screens/StudentGuideScreen.tsx`;
  fase 4: `src/screens/CreateGroupLessonScreen.tsx`, `src/components/v2/LineIcon.tsx`;
  fase 5: `app/(tabs)/home/manage-group-lesson.tsx`, `app/(tabs)/home/manage-group-lesson-participants.tsx`;
  fase 7: `src/screens/allievoHome/PracticeHome.tsx`, `src/screens/StudentGuideScreen.tsx`;
  fase 6: `docs/features/group-lessons.md`.
