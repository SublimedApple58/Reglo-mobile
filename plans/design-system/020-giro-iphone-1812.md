# 020 — Giro correzioni dalla prova di Tiziano sull'iPhone 12 (18/12/2026)

Fonte: `/tmp/hiro-anteprime/giro-iphone-1812/brief.md`. Priorità: fluidità, esperienza, design Airbnb (design system
v2). Tutti i ruoli (allievo, istruttore, titolare, istruttore-titolare). Commit solo locali, mai push/OTA.

## Fasi
1. **Agenda «Tutti», riga degli avatar degli istruttori**: incollata allo scroll orizzontale delle colonne, tutta sul
   thread della UI (niente setState durante lo scroll, avatar memo). Misura a video.
2. **Guide di gruppo, foglio dei partecipanti**: ripensato «come Airbnb» (stato e azione di ogni ragazzo a colpo
   d'occhio: presenza, nota, pagellino; gerarchia a 3 livelli, niente muro di card), con tutto ciò che si apre da lì.
   Prima anteprime HIRO_SHOT e via di Tiziano, poi codice.
3. **Bug «Salva» → «uscire senza salvare?»**: il guard di uscita non scatta dopo un salvataggio riuscito; controllo su
   tutti i fogli con `dirty` (18 file) e su Road.
4. **Pagellino nella lista «Allievi» della guida di gruppo** (contratto backend online su staging, reglo `0d35efd1`):
   `evaluation`/`outcomeBy`/`outcomeAt` letti in modo tollerante; media non arrotondata dal server → una cifra
   decimale con la virgola; `{ratedCount:0, average:null, scaleMax:null}` = compilato senza media; `null` = da
   compilare. Riprova sul simulatore (per vedere `outcomeBy` serve una presenza segnata di nuovo).
5. **Niente vibrazione all'apertura del dettaglio guida** (Tiziano 18/12 18:32): togliere l'haptic che parte all'arrivo
   dei dati dopo lo zoom (Guide, istruttore/titolare) e nei casi analoghi; l'haptic resta solo sui gesti dell'utente.
6. **Avatar senza foto**: 2-3 proposte in anteprima (HIRO_SHOT) da far approvare; poi UN componente in tutta l'app
   (foto con expo-image + dissolvenza, altrimenti avatar deterministico per persona).
7. **Road durante la guida**: guide di gruppo allineate a 2-3 e verificate; caccia ai bug dei salvataggi; schermate e
   fogli di Road in corso sul design system v2 (i tondi bianchi con ombra sulla mappa restano).
8. **Disponibilità, eccezione «Una volta»** (Tiziano 18/12 18:26): flusso lineare come «Ogni settimana» (data/e, poi
   sempre disponibile/indisponibile, fascia, luoghi; «Salva» solo a eccezione completa). Prima ricognizione e
   anteprime da far approvare, poi codice 1:1.
9. **Prova dei flag nativi di Reanimated** (scelta di Tiziano, 18/12): `IOS_SYNCHRONOUSLY_UPDATE_UI_PROPS` e
   `DISABLE_COMMIT_PAUSING_MECHANISM`. Misura a video prima e dopo (bundle di produzione) su Agenda «Tutti», menu fase
   di Allievi e pill di filtro; si tengono solo se migliorano senza rompere nulla, altrimenti si tolgono.
10. **Avvisi su WhatsApp dell'allievo** (Tiziano 18/12 18:33, ULTIMA prima della build): riattivato e mandato START,
    l'interruttore resta spento. Ricognizione (rilettura al ritorno in primo piano? opt-in registrato dal webhook in
    `reglo`?), parte mobile qui (rilettura, stato in attesa chiaro e animato); se il problema è nel backend, solo
    diagnosi e contratto per «Sviluppo Reglo».
11. **Build Release finale** sull'iPhone 12 di Tiziano (una sola, con i flag se la fase 9 li tiene). ✅ 18/12, staging.

## Stato
- **Fatto**: piano 019 chiuso (`89d63a7`); invito Road di nuovo acceso (tolta la forzatura).
  - Fase 1 (`SchoolDayColumns.tsx`). Causa misurata a video: la fila dei volti (tradotta da `scrollX`) restava ferma
    2-4 fotogrammi e poi saltava di 20-44 px, perché durante lo scroll `setFirstCol` faceva ridisegnare tutto (colonne
    nuove + teste con un `menu` nuovo a ogni disegno) e Reanimated mette in pausa i suoi aggiornamenti mentre React
    committa. Ora: finestra di colonne aggiornata solo a scorrimento finito (`onMomentumEnd`/`onEndDrag`), larga una
    schermata in più per lato; con poche colonne tutte montate e nessun lavoro allo scroll; fila dei volti in memo con
    i menu calcolati una volta. Video (prod, simulatore): testa e colonne insieme in 47 fotogrammi su 49 (2 diversi di
    1 px), nessun fermo > 34 ms durante lo scorrimento (prima fino a 62 ms).
  - Fase 2 lato app (variante A scelta da Tiziano il 18/12): roster a righe con lo stato
    (`seatMetaParts`, `PickRow subParts/person`), foglio del ragazzo `home/group-seat` (`groupSeatStore`) con un solo
    «Salva», nota e pagellino in attesa, lettura anticipata dei pagellini dal roster. `edit-notes` chiude con
    `useCloseSheet` (era il bug della fase 3 su questo foglio: `router.back()` con `dirty` ancora vero). Verificato sul
    simulatore (bundle di produzione, staging, SENZA salvare): roster, foglio, «Assente», avviso d'uscita con modifiche,
    nota in attesa senza avviso, pagellino con «Fatto». Video: cambio presenza 54 fotogrammi, max 35 ms (prima della
    correzione la riga Pagellino spariva e il foglio saltava con un fermo di 270 ms: ora resta montata); chiusura max
    42 ms; apertura con un fermo iniziale di 110 ms del form sheet nativo (il roster di oggi ne ha 210: è del
    meccanismo comune, non del foglio nuovo). Confronto con l'anteprima: `fase2/confronto.png`. Design approvato da
    Tiziano (variante A).
  - Fase 3. Guard di `FormSheet` (`useSheetDismissGuard`): mentre `busy` non chiede conferma (chiusura del codice a
    salvataggio riuscito) e la X non chiude. `useCloseSheet` in tutti i fogli con `dirty=` che chiudevano con
    `router.back()` dopo il salvataggio: `agenda-settings` (bug sicuro: `router.back()` subito dopo il salvataggio
    lanciato), `manage-lesson-details` (`dirty` senza `!saving`: Salva, «Fatto» del pagellino, Elimina definitivamente),
    `extras`, `limits`, `group-students` (lo `saving` tornava falso prima di chiudere: dipendeva dai tempi),
    `exam-notes`, `location-form` (anche Elimina), `maintenance`, `vehicle-form`, `booking-rules`, `profile-edit`,
    `StudentLocationsSheet`, `RoadGiroSheet` (aveva già la sua copia a mano dello stesso meccanismo). Già a posto:
    `edit-notes`, `group-seat`, `availability-mode`, `booking-exceptions`, `OptionsPickerSheetV2`. Road: l'unico foglio
    con `dirty` è `RoadGiroSheet`; il pagellino di Road è `manage-lesson-details`. Verificato sul simulatore (bundle di
    produzione, staging): «Salva» premuto davvero su `group-seat` (Federico Rizzo → Assente, poi di nuovo Presente; il
    pagellino 3,3/5 resta, il server cambia solo lo stato) e su `profile-edit` (cognome + «x», poi ripristinato): si
    chiudono senza avviso, chiusura max 42 ms; con modifiche non salvate la X mostra ancora l'avviso («Esci», niente
    scritto). Dati di staging come prima.
  - Fase 4. Roster e foglio del ragazzo leggono il contratto del server (reglo `0d35efd1`): `seatMetaParts` legge
    `p.evaluation` (`null` = «Pagellino da compilare» in nero, riepilogo = «Pagellino 3,3» o «Pagellino» se compilato
    senza media, campo assente = niente); `summarizeEvaluation` rifà la regola di `evaluationSummary` del server (le
    «non valutabili» non contano, scale miste → senza media, nessuna riga → null); `scaleMax` ora `number | null`.
    Verificato sul simulatore (bundle di produzione, staging, senza salvare): Antonio Sala «Presente · Pagellino da
    compilare · Nota», Federico Rizzo «Presente · Pagellino 3,3»; foglio di Federico «3 voci valutate», «3,3/5».
  - Fase 5. Causa: `sheetScreenListeners` (`src/utils/sheetHaptics.ts`, su tutti gli stack) vibrava a ogni
    `transitionEnd` con `closing: true`, ma native-stack lo manda (`onDisappear`) anche alla schermata che resta SOTTO
    un'apertura a pagina intera (push o zoom): il tick arrivava a fine zoom, ~0,5 s dopo il tocco. Ora la schermata
    coperta (con un'altra rotta sopra) tace; vibra solo chi se ne va. Vale per tutte le aperture con zoom/push
    dell'app (anche «Ore di guida» dalla card di «Tu», «Guide» dell'allievo). Verificato sul simulatore con un
    `console.error` temporaneo (tolto): zoom «Tu» → «Ore di guida» = SKIP; foglio «Nome» trascinato giù = TICK.
    Nessun haptic sull'arrivo dei dati in `manage-lesson-details`, `LessonsOverview`, `Segmented`/`Toggle`/
    `ClaySegmented` (vibrano solo ai gesti). Nota: chiudere con la X o con «indietro» non ha mai vibrato (la rotta è
    già tolta quando arriva l'evento): invariato.
  - Fase 7 a+b. Road riusa i fogli già sistemati: nota = `edit-notes` (scrive, poi `useCloseSheet`), pagellino =
    `manage-lesson-details` variante `road` (fase 3). L'unico foglio di Road con `dirty` è `RoadGiroSheet` (fase 3);
    segnalazioni (`RoadMarkerSheetV2`), piazzale, sposta, chi guida non hanno modifiche in attesa e salvano in coda.
    **Bug trovato e corretto**: pagellino di gruppo in Road, cambio di allievo dai volti in testa entro 0,7 s
    dall'ultimo voto → il timer di `useEvaluationAutosave` partiva con l'id del NUOVO allievo e i voti del precedente
    (voti sulla guida sbagliata), oppure la lettura del nuovo cancellava l'ultimo voto. Ora l'hook fissa posto e voti
    quando il timer parte e li manda subito al cambio di posto; il foglio accende l'autosalvataggio solo coi voti del
    posto mostrato (`evalLoadedFor`). Verificato con typecheck e `npm run test:road` (33/33); NON provato sul
    simulatore: serve una guida di gruppo Road in corso su staging e voti veri da scrivere.
  - Fase 7 c (anteprime prima|dopo di Road in corso, mappa e tondi bianchi invariati): IN PAUSA (Hiro 18/12 ~19:05:
    prima fasi 6 e 8). Metodo pronto per il «prima» senza scrivere su staging: file FORZATURA LOCALE importato in cima
    a `app/_layout.tsx` che fa restituire a `regloApi.getRoadState` (reale) una `activeSession` di gruppo finta
    (`mode:'group'`, `surface:'road'`, `lesson.group`, 3 allievi inventati), `getRoadSession` col dettaglio finto
    (participants, turns, markers, track) e «ok» finti alle scritture (`sendRoadPoints`, `add/update/removeRoadMarker`,
    `setRoadGroupParticipant`, `setRoadGroupDriver`); il RoadController riprende da solo la guida e apre Road. A fine
    catture: togliere l'import, rilanciare (senza sessione vera il controller spegne tracking e store). Mai «Termina».
  - Fase 6. `FaceInitial` (in `src/components/v2/Face.tsx`) + `src/theme/faceTints.ts`: una sola iniziale del nome
    (40% del diametro, 600, come Airbnb: verificato che Airbnb senza foto mostra la sola iniziale del nome; misure
    esatte non trovate in catture locali né online, proporzione dal riferimento noto), tinta tenue per persona
    (FNV-1a sull'id, 7 tinte della variante A: pesca, senape, salvia, lime del marchio con `onBrand`, ambra, oliva,
    terra; niente blu/rosa: il corallo della tavola è stato sostituito con l'ambra). Usato da `Face`, `EditableFace`
    (ora con la tinta dell'id, prima `userId=null`), `ProfilePhotoEditor`, `Capsules` (pill Agenda), `EventFaces`
    (blocchi), `clay/Avatar`. Restano a parte di proposito: `SchoolMark` (autoscuola, non persona), `GroupDots`
    (segno della guida di gruppo dell'allievo). `src/utils/avatarColors.ts` ora non lo usa più nessuno. Verificato sul
    simulatore: Agenda (pill «A», «Tutti» A·I·M, blocco gruppo F·A), «Tu» (card «A»), roster (A, F).
  - Fase 8. `app/(tabs)/role/availability-exception.tsx` con la variante B: `step` days/details; passo 1 calendario a
    tutto foglio + «Avanti» (spento senza giorni); passo 2 testata con la data («Mar 22 dic») o «N giorni» + elenco, e
    `BackArrow`; «Non disponibile / Disponibile» parte senza scelta (`onceAbsent` null; in modifica quella salvata);
    fasce/luoghi solo con «Disponibile»; «Salva» spento finché non sono completi giorni, scelta e fasce valide; nessuna
    riga di servizio. «Ogni settimana» invariata (pagina unica, «Orari diversi» già scelto, stato a parte
    `weeklyAbsent`). Modifica di un'eccezione: subito passo 2, senza freccia. Verificato sul simulatore (staging, senza
    salvare): passo 1 → 22 dic → «Avanti» → passo 2 senza scelta e «Salva» spento → «Disponibile» → fasce e «Salva»
    acceso; video col bundle di produzione: indietro e avanti in dissolvenza incrociata col foglio che cambia altezza,
    nessun buco durante il movimento. **Chiusura (18/12 ~19:25)**: il «fermo da 165 ms» NON è un fermo. Nuovi video
    (bundle di produzione): andata, ritorno, di nuovo andata e «Disponibile» senza intervalli > 26 ms durante il
    movimento; dopo l'ultimo fotogramma il foglio è già nella posizione finale e il fotogramma che segue (~230 ms dopo)
    differisce al massimo di 5 livelli su 255 (rumore del codec): il video non registra uno schermo fermo. Aria di 16
    sopra il calendario vista a schermo dopo il reload: a posto. **Aggiunto**: il foglio non aveva `dirty` (toccare
    fuori o la X con un giorno scelto chiudeva e perdeva tutto): ora `dirty` = giorni o disponibilità scelti (in
    modifica, un cambio) e chiusura dopo «Salva»/«Rimuovi» con `useCloseSheet`. Verificato: con 22 dic scelto la X
    mostra «Vuoi uscire senza salvare?»; foglio vuoto si chiude senza avviso.
- **Decisioni di Tiziano (18/12 ~19:05)**: fase 6 = avatar senza foto «come Airbnb» 1:1 (una sola iniziale, misura e
  peso del testo di Airbnb, da verificare sui riferimenti) con colore deterministico per persona nelle tinte TENUI
  della variante A (niente blu/rosa, lime mai col nero); niente altra anteprima. Fase 8 = variante **B a due passi**
  (giorni → «Avanti» → disponibilità, fasce, luoghi), «Disponibilità» senza scelta già fatta, «Salva» spento finché
  non è completa, niente righe di servizio.
- **Anteprime in attesa dell'ok di Tiziano (18/12 ~18:55)**: fase 6 `/tmp/hiro-anteprime/giro-iphone-1812/fase6/avatar.png`
  (A tinta tenue consigliata, B iniziale piena, C forma); fase 8 `/tmp/hiro-anteprime/giro-iphone-1812/fase8/eccezione.png`
  (oggi con le X; A stessa pagina di «Ogni settimana» consigliata, con «Disponibilità» senza scelta già fatta in
  entrambe le modalità; B a due passi). Difetto di oggi verificato: scelto un giorno, «Salva» salverebbe «Orari
  diversi 09–18, Tutti i luoghi» nascosto sotto il calendario. **Se passa la A** (Hiro 18/12): togliere la riga
  «Scegli i giorni e la disponibilità» sopra «Salva» (niente righe di servizio): basta il bottone spento.
- **Contratto backend NUOVO per l'altra chat (fase 4, 18/12)**: `outcomeBy`/`outcomeAt` dei posti di gruppo restano
  `null` perché `setGroupLessonSeatOutcome` (reglo `lib/actions/autoscuole.actions.ts` ~r. 12850) aggiorna solo
  `status`; la guida singola invece scrive `outcomeByUserId = membership.userId` e `outcomeAt = now` (~r. 6585). Serve
  lo stesso lì (e in «Segna tutti presenti», se passa da un'altra azione), quando l'esito cambia. L'app già lo legge:
  sotto «Presenza» comparirà «Andrea R. · data» senza altre modifiche.
- **Contratto backend chiesto all'altra chat (18/12)**: `GET /api/autoscuole/group-lessons/[id]`, su ogni
  `participants[]` `evaluation: { ratedCount, average, scaleMax } | null` (da `AutoscuolaAppointmentEvaluation` del
  posto) e `outcomeBy: { name } | null` + `outcomeAt` (come la guida singola). L'app li legge in modo tollerante.
- **In corso**: niente (fase 3 chiusa).
- **Ricognizione fase 2 (storica)**: oggi la riga dice solo la presenza (grigia) e mette la nota nella riga della patente; il tocco apre
  `lesson-actions` (bottoni outline senza stato); il pagellino del posto è `LessonDetailsSheet` (`lesson-pagellino`,
  legge da sé il voto con `getAppointmentEvaluation`); presenza scritta subito (`setGroupLessonSeatOutcome`), nota e
  pagellino salvati dai loro fogli. **Serve un campo dal server** (`reglo`, `getGroupLesson` in
  `lib/actions/autoscuole.actions.ts` ~r. 12500): per ogni partecipante pagellino compilato sì/no (e media), oggi
  assente → la fase 2 diventa full-stack (piccola, additiva, ramo web dedicato).
- **Fase 7c, anteprime (18/12 ~19:45, IN ATTESA dell'ok di Tiziano)**: tavola
  `/tmp/hiro-anteprime/giro-iphone-1812/fase7c/tavola-road-gruppo.png` (catture in `prima/`, «dopo» da `dopo.html`).
  Proposte: pannello con «Termina» secondario grigio di una riga (oggi va a capo in un riquadro col bordo); «•••» del
  gruppo = menu nativo (oggi avviso fatto a mano) e riga con «Pagellino da compilare»/«Pagellino 3,3»; pagellino con
  testata v2 centrata, stelle NERE (oggi verdi), media sotto il volto, «Salva» spento senza modifiche; nota «Nota per
  Giulia» con «Salva» fisso spento a campo vuoto; di notte i fogli con la stessa struttura v2 del giorno (oggi tornano
  al titolo 26 a sinistra); **bug**: Road ridotta in un gruppo dice «Guida con Guida» (`RoadMiniBar`,
  `lessonStudentName`) → «Guida di gruppo · Giulia alla guida · N min». Mock tolto (import e file), salvato nel ref
  `refs/hiro/020-7c-mock-blob` (`git show refs/hiro/020-7c-mock-blob > src/dev/forzaturaRoad.ts` + import in cima a
  `app/_layout.tsx`); aspetto di Road rimesso su «Notte» com'era; posizione simulata tolta. Niente scritto su staging.
- **Fase 10, WhatsApp (18/12 ~19:55)**. Parte mobile FATTA: dopo l'apertura di WhatsApp `useWhatsAppAlerts` va
  in attesa (condivisa fra schermate) e al ritorno rilegge ogni 2 s per 45 s; `WhatsAppWaitNote` (con `GrowIn`) dice
  «In attesa di WhatsApp» coi puntini, poi interruttore acceso + vibrazione di successo; senza conferma «Non è
  arrivato «START»: tocca e invialo» in nero. Verificato sul simulatore con un mock locale (tolto): attesa → acceso
  dopo 15 s, e caso a 45 s senza conferma; a riposo la riga è identica a prima. Video: due fermi da 53-60 ms ~6 s dopo
  il ritorno in primo piano, probabilmente le riletture dell'app al rientro, non della riga (da guardare nel giro
  finale). **Diagnosi backend (per «Sviluppo Reglo», `reglo` non toccato, letto da `origin/staging`)**:
  1. *Causa più probabile della prova di Tiziano*: la build sul suo iPhone punta a STAGING. Il numero Telnyx è uno
     solo e il suo webhook (`app/api/webhooks/whatsapp`) arriva a un ambiente solo (prod): lo START toglie la revoca
     nel DB di produzione, mai in quello di staging (che non ha un webhook suo, `environments.md` «NOT covered»).
     Su staging l'interruttore non si riaccende MAI. Verifica: log di prod `[whatsapp-webhook] consenso ripristinato
     (START)` all'ora della prova, con `utenteTrovato`.
  2. *Anche in prod*: `findUserByPhone` (`lib/autoscuole/whatsapp-consent.ts`) usa `findFirst` sul telefono. Se più
     utenti hanno lo stesso numero (account di prova, genitore e figlio, doppio account) START e STOP toccano solo
     il primo trovato, mentre l'app spegne quello in sessione (`setWhatsAppPreference(userId)`): la revoca resta.
     Contratto proposto: `recordWhatsAppOptIn`/`OptOut` aggiornano TUTTI gli utenti con quel numero (`updateMany`
     sulle tre forme), come già fa la revoca di Telnyx che vale per il numero, non per la persona.
  3. Numeri salvati con spazi o trattini (`333 123 4567`) non sono fra le tre forme cercate: `utenteTrovato: false`
     e niente cambia. Contratto: confronto sulle sole cifre (o normalizzazione E.164 in anagrafica).
  Perché c'è l'interruttore: Meta chiede l'opt-in esplicito per i messaggi di servizio e di rispettare lo STOP;
  Telnyx blocca il numero dopo uno STOP finché la persona non scrive START (nessuna API lo toglie). L'interruttore
  è il modo per revocare e riattivare dall'app.
- **PIANO CHIUSO (18/12 ~23:50): fase 11 fatta.** Prossimo passo: prova di Tiziano sull'iPhone 12 (vedi sotto);
  niente push, OTA o eas finché non lo chiede. Aperti fuori piano: riduzione di Road senza bianco (REG-700), diagnosi
  WhatsApp e contratto `outcomeBy` da girare all'altra chat, `WhatsAppAlertsRow.tsx` inutilizzato ma in doc, fermi
  della fase 10 al rientro in primo piano, `impact-map.md` senza il legame `Face` → schermate.
- **Fase 11 CHIUSA (18/12 ~23:50)**: via di Hiro sul disco (10 GB, blocco sotto i 4 GB), Tiziano sceglie STAGING.
  `pod install` (21 s, xcconfig coi flag di Reanimated tutti `false`), `build-guard.sh` riscritto, iPhone 12 UDID
  `00008101-00091C842E0B001E` (devicectl `5937A09E-…`). Build Release con `.env.development.local`
  (`https://staging.reglo.it/api`), `--no-bundler`: 0 errori, disco minimo 9,0 GB. Il lancio di Expo si è fermato
  su «device is locked» (controllo prima dell'installazione): sbloccato il telefono, installata l'app già pronta con
  `xcrun devicectl device install app <DerivedData>/Release-iphoneos/Reglo.app` e aperta con
  `xcrun devicectl device process launch … com.tiziano.developer.reglo-mobile`, processo vivo dopo 8 s. Niente
  rebuild. Disco a fine fase 7,7 GB (sopra i 6): DerivedData `Reglo-heycd…` tenuti (servono per reinstallare).
  Lezione: con il telefono bloccato `expo run:ios` non installa; a build fatta basta devicectl, senza rifarla.
  Da provare sul telefono: Agenda «Tutti» (scorrimento con la fila dei volti), pill «La mia · Tutti», menu del gruppo
  dai «•••» e menu fase di Allievi, pagellino di Road (stelle), foglio guida con «Salva» e chiusura senza avviso,
  volti senza foto (`FaceInitial`), avvisi WhatsApp al rientro in primo piano.
- **Fase 9 CHIUSA (18/12 ~22:30): flag NON tenuti.** Build Release con i flag (pod install, xcconfig
  `[...:true]`, incrementale, disco mai sotto 5,4 GB), stesse scene e stessi stati di partenza. Attenzione: il primo
  giro «Tutti» con i flag era finito su «La mia» (tocco non passato, scorrimenti = cambio settimana fino al 14):
  scartato e rifatto da «Tutti», giorno 18, verificato sui fotogrammi. Risultati con i flag: «Tutti» medio 17,6/18,0,
  p95 25,7/33,3, >34 ms 2/3, max 50/57 (senza: 17,5/17,4, p95 24,5/21,0, 2/2, max 57/53); pill 4 giri medio
  12,4/11,6/10,8/12,0, max 97/32/30/27 (senza: max 38/28; il 97 al passaggio a «Tutti» mentre entra la card); menu
  fase 16,0/15,6, max 18/23 (senza: 16,5/16,4, max 22/22). Nessun miglioramento chiaro, «Tutti» un filo peggio →
  flag tolti da `package.json`, `pod install` (xcconfig di nuovo `false`). Poi cancellati i DerivedData del progetto
  (`Reglo-heycd…`, verificato che fossero di questo worktree) e `ios/build` (prima della build per l'iPhone serve di
  nuovo `pod install`, che rigenera il codegen), simulatore spento, Metro già spento. **Fase 11 FERMA**: disco a
  9,4 GB dopo la pulizia (non i 10 richiesti; resto: simulatore 3,9 GB, cache Xcode comuni 1,3 GB, non toccati).
- **Fase 9, «prima» (18/12 ~22:05)**: Hiro autorizza a cancellare `ios/build` (fatto; dentro c'era anche il codegen
  di `pod install`: rigenerato con `pod install`, `Podfile.lock` invariato). Build Release sul simulatore SENZA flag
  riuscita, installata (sessione rimasta); i prodotti vanno in `~/Library/Developer/Xcode/DerivedData/Reglo-heycd…`
  (5,3 GB), non in `ios/build`. Metro spento (la Release ha il bundle dentro). Misure (`gap.py`: intervalli solo
  fra fotogrammi che cambiano lo schermo, 2 giri ciascuna, Maestro a punti): Agenda «Tutti», 4 scorrimenti
  orizzontali: medio 17,5/17,4 ms, p95 24,5/21,0, >34 ms 2/2 (53-57 ms, ai cambi di verso); pill «La mia · Tutti» ×4:
  medio 12,0/12,1, max 38/28, >34 1/0; menu fase di Allievi (apri e chiudi ×2): medio 16,5/16,4, max 22/22.
  **FERMA**: dopo la build il disco è a 6,8 GB, sotto i 9 → niente build con i flag senza l'ok di Hiro.
- **Fase 9, ricognizione (18/12 ~21:40)**: Reanimated 4.2.1; i flag statici si accendono in `package.json`
  (`"reanimated": { "staticFeatureFlags": { "IOS_SYNCHRONOUSLY_UPDATE_UI_PROPS": true,
  "DISABLE_COMMIT_PAUSING_MECHANISM": true } }`), letti da `scripts/reanimated_utils.rb` al `pod install`: servono
  `pod install` e una build nativa. Disco a 9,3 GB (ios/build = 3,5 GB di Debug simulatore, Pods 488 MB): una build
  Release (simulatore per la misura A/B, poi iPhone per la fase 11) ne consuma di più e porta sotto i 9 → FERMA in
  attesa di Hiro (regola: sotto i 9 GB fermarsi, non cancellare niente da soli).
- **7c CHIUSA davvero (18/12 ~21:40)**: Hiro sceglie A, menu nativo di iOS 26 com'è (la tavola era solo un richiamo);
  stelle approvate. Video col bundle di produzione (mock locale, poi tolto): tocco sui «•••» un solo intervallo da 38
  ms al dito giù, poi menu fitto; menu → pagellino nessun intervallo > 34 ms; le pause da 35-50 ms cadono a schermo
  fermo (differenza 2-5 su 255). Ritocchi in `42d6008`.
- **Ritocchi 7c chiesti da Hiro (18/12 ~21:35)**. (1) Menu del gruppo: ora si aggancia ai «•••» (bersaglio 44 a
  destra, prima era tutta la riga e il menu usciva in alto a sinistra coprendo la testata): stessa posizione della
  tavola, niente X. RESTA DIVERSO: iOS 26 (simulatore 26.2) disegna il menu nativo con le icone a SINISTRA e senza
  fili fra le voci; la tavola (disegnata a mano) le ha a destra. Un menu nativo con le icone a destra su iOS 26 non
  si ottiene: serve la scelta (tenere il nativo così, oppure un menu fatto a mano identico alla tavola, contro la
  regola «menu nativi» e con il rischio di fermo alla chiusura). (2) Stelle del pagellino da Road misurate alla
  stessa scala della tavola: glifo 28, passo 48 (a schermo 34 px su 298 come la tavola, il pagellino di Road è
  disegnato al 96%), fila rientrata di 5; 18×17 px contro 18×17 della tavola. Confronto:
  `/tmp/hiro-anteprime/giro-iphone-1812/fase7c/confronto-7c-fix.png` (copia in `.hiro-backup/020-7c/`). Video del
  tocco sui «•••» col bundle di produzione: da fare dopo la scelta sul menu (mock già tolto). Road di nuovo su Notte.
- **Disco (Hiro 18/12 ~21:30)**: 10 GB liberi; fase 9 senza chiedere a Tiziano: flag provati nella build Release,
  tenuti solo se più fluido a video; prima della build controllare spazio e uptime, sotto 9 GB fermarsi.
- **Prossimo passo (18/12 ~21:25)**: fase 7c in commit `87ea870` (HIRO_FASE_FATTA 7/11). Fase 9 (flag Reanimated
  `IOS_SYNCHRONOUSLY_UPDATE_UI_PROPS` / `DISABLE_COMMIT_PAUSING_MECHANISM`, build nativa): serve la scelta di
  Tiziano. Fase 11 (build Release sull'iPhone 12): disco a 5,2 GB, sotto i 10 → ferma finché Tiziano non libera
  spazio (non cancellare niente da soli). Lavoro a parte da proporre: riduzione di Road senza bianco (tab tenute
  montate sotto Road, oggi velo + rimontaggio, REG-700). Ancora aperti dalla nota precedente: diagnosi WhatsApp da
  girare all'altra chat, `WhatsAppAlertsRow.tsx` inutilizzato ma in doc, fermi della fase 10 al rientro in primo
  piano, contratto `setGroupLessonSeatOutcome` (outcomeBy), `impact-map.md` senza il legame `Face` → schermate.
- **Fase 7c CHIUSA (18/12 ~21:20)**. Dopo la nota sotto: «Chi guida adesso?» di notte e Road ridotta («Guida di
  gruppo · Giulia alla guida · 30 min») conformi alla tavola. Due correzioni in più trovate nelle prove: (1) nel
  pagellino di gruppo il tocco su un altro volto non cambiava allievo (bug di prima: la copia dello store del foglio,
  REG-828, scartava l'aggiornamento con un'altra guida) → `instanceLessonDetailsStore` segue `onPickPerson` e il
  foglio non si rimonta più (`key` fisso `road-group`); (2) il «G» senza tinta nella testata: `Face` ora disegna
  sempre `FaceInitial` e mette la foto sopra in dissolvenza (niente skeleton sostituito; vale per tutti i `Face`).
  Video col bundle di produzione: gruppo max 48 ms (dito giù), menu 167 ms di riconoscimento del menu nativo, poi
  pulito; pagellino e cambio volto nessun fermo in movimento; nota max 42 ms (tastiera compresa: il 103 ms non si
  ripete); Chi guida e Aspetto un fotogramma da 75 ms a inizio foglio nativo, con movimento minimo. **Aperto, fuori
  dalla 7c**: ridurre Road dà ~0,5-0,9 s di bianco e l'Agenda si ricompone a pezzi (velo + tab rimontate, REG-700),
  da rifare a parte. Confronto: `/tmp/hiro-anteprime/giro-iphone-1812/fase7c/confronto-7c.png` (copia in
  `~/Developer/reglo/.hiro-backup/020-7c/`). Ripristino fatto: Aspetto su Notte, mock e import tolti (ref
  `refs/hiro/020-7c-mock-blob`), `reload.js` tolto, reload. Doc: `reglo-road.md`, design-system §2.7.
- **Fase 7c, implementazione (18/12 ~20:50)**. Fatto:
  pannello con «Termina» grigio largo 124 (altezza 56 tenuta, «il resto non cambia»); «Il gruppo» con menu nativo
  senza testata (`participantMenuSpec`, `InstructorMenu` con titolo vuoto) e riga «Pagellino da compilare» /
  «Pagellino 3,3» (`pagellinoRosterLine`, test 33/33); pagellino da Road con testata «Pagellino», volti 56, media
  sotto il volto, passo delle voci ~77 (`voiceRoad`), «Salva» spento finché i voti sono quelli dell'apertura
  (verificato: un voto lo accende, toglierlo lo rispegne); stelle NERE in tutta l'app (`StarRating`, chiare di
  notte); nota «Nota per Giulia» (`look: 'header'`) con «Salva» fisso spento, riga grigia sotto il campo; fogli di
  notte con la struttura v2 (`SheetScaffold`); `RoadMiniBar` «Guida di gruppo · Giulia alla guida · N min» ed «Esame»
  (bug «Guida con Guida»). Fluidità: la nota si legge all'apertura del gruppo (`prefetchRoadNotes`), il fuoco del
  campo arriva a foglio fermo (`transitionEnd`): il fermo da 220 ms prima del foglio è sparito; resta un fotogramma
  da 103 ms all'avvio della tastiera nativa (da verificare). Menu → pagellino: nessun fermo durante il movimento.
  Il riavvio del Mac (20:40) ha svuotato /tmp: tavola recuperata dalla trascrizione (copia in
  `~/Developer/reglo/.hiro-backup/020-7c/`). Da fare: «Chi guida adesso?» di notte, barra ridotta, video, confronto
  affiancato, ripristino (aspetto Notte, via mock, `reload.js`), commit. Nota a parte: volto «G» della testata a
  volte vuoto dopo un reload (fuori dalla 7c, da guardare).
- **Prossimo passo** (18/12 ~20:00): fasi 8 (`7c5168e`) e 10 parte mobile (`334f147`) chiuse; tavola 7c mandata
  (`a4c5317`). Se Tiziano approva la tavola 7c: implementarla 1:1 in `app/road/*` (pannello di `app/road/index.tsx`
  con «Termina» secondario; `app/road/gruppo.tsx` con menu nativo `InstructorMenuTrigger` e riga pagellino;
  `pagellino`/`note` con testata v2; fogli notte con struttura v2 in `SheetScaffold` night; `RoadMiniBar` con
  «Guida di gruppo · <nome> alla guida · N min» ed «Esame» negli esami), poi video di ogni transizione col mock in
  `refs/hiro/020-7c-mock-blob`. Poi fase 9 (flag Reanimated, build nativa: chiedere disco > 10 GB) e fase 11.
  Diagnosi backend fase 10 da girare all'altra chat (se Hiro non l'ha già fatto).
- **Ambiente a fine sessione (18/12 ~19:20)**: fasi 6 (`6fff188`) e 8 (`4aaac98`) in commit; simulatore acceso sulla
  pagina Disponibilità di andrea.romano (staging), Metro prod acceso (`--no-dev --minify`, 8081): non spegnerli. Per
  vedere lo spazio di 16 sopra il calendario del foglio eccezione serve un reload via websocket.
- **Disco 18/12 ~18:40**: 3,8-6 GB liberi. Niente file grossi, registrazioni cancellate appena lette.
- **Ambiente a fine sessione (18/12 ~18:45)**: simulatore iPhone 17 Pro acceso sulla tab «Tu» di andrea.romano
  (staging, INSTRUCTOR_OWNER); Metro prod acceso da questo worktree (`--no-dev --minify`, porta 8081). Fase 3 in
  commit `4c1ff75`; dati di staging ripristinati (Federico Rizzo di nuovo «Presente», ora con `outcomeBy` Andrea
  Romano: utile per la fase 4).
- **Ambiente a fine sessione (18/12 ~18:25)**: simulatore acceso sul foglio «Allievi» della guida di gruppo delle
  15:00 (andrea.romano, staging); Metro prod acceso (`--no-dev --minify`, API staging, lanciato da una sessione
  precedente). Fase 2 in commit `3f3cf33`. Il campo `evaluation`/`outcomeBy` lo fa l'altra chat in `reglo`: qui non
  si tocca il repo web.
- **Disco**: 4,7 GB liberi il 18/12 sera (prima 8,5): per la build della fase 6/7 ne servono 10-15, liberare prima.
- **Da sapere**: Reanimated 4.2.1 ha i flag statici `IOS_SYNCHRONOUSLY_UPDATE_UI_PROPS` e
  `DISABLE_COMMIT_PAUSING_MECHANISM` (nativi, tutta l'app): toglierebbero alla radice la pausa durante i commit React.
  Non toccati: serve una scelta e una build nativa (domanda aperta a Tiziano).
- **Ambiente a fine sessione (18/12 ~17:05)**: simulatore iPhone 17 Pro acceso, Metro col bundle di produzione
  acceso (`--no-dev --minify`, API staging), app su Agenda «La mia» come andrea.romano. Lavoro della fase 1 in commit
  `6c7db05`; niente modifiche non committate mie. iPhone 12 di Tiziano: build Release installata da `89d63a7` (prima
  della fase 1); per la prossima build `npx expo run:ios --device 00008101-00091C842E0B001E --configuration Release
  --no-bundler` dopo `set -a && . ./.env.development.local && set +a` (l'id devicectl 5937A09E… non va bene a expo).
- **Decisioni**: lo schermo dell'iPhone in wifi non si può registrare da qui → misure a fotogramma sul simulatore
  (bundle di produzione), poi build Release sull'iPhone 12 per la prova di Tiziano (una build sola a fine fasi di
  codice, con disco > 8 GB). Fasi 2 e 4: niente codice prima del via sulle anteprime.
- **File toccati**: `src/components/schoolDay/SchoolDayColumns.tsx`, `src/road/RoadController.tsx` (solo tolta la forzatura).
  Fase 2: `app/(tabs)/home/group-seat.tsx` (nuovo), `manage-group-lesson-participants.tsx`, `edit-notes.tsx`,
  `home/_layout.tsx`, `src/stores/groupSeatStore.ts` (nuovo), `src/utils/groupSeat.ts` (nuovo),
  `src/components/v2/PickRow.tsx`, `src/types/regloApi.ts`, `docs/features/group-lessons.md`, `docs/impact-map.md`.
  Fase 3: `src/components/SheetScaffold.tsx`, `src/components/StudentLocationsSheet.tsx`, `src/screens/RoadGiroSheet.tsx`,
  `app/(tabs)/home/{exam-notes,manage-lesson-details}.tsx`,
  `app/(tabs)/more/{agenda-settings,location-form,maintenance,vehicle-form}.tsx`,
  `app/(tabs)/notes/{booking-rules,extras,group-students,limits}.tsx`, `app/(tabs)/settings/profile-edit.tsx`, `CLAUDE.md`.
