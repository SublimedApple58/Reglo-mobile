# Il tuo fascicolo — card in home e schermata (REG-862, REG-877)

> Dal 10/12/2026 i passi stanno anche in fila dentro la registrazione, con l'attesa della conferma e le voci rimandate: vedi [flusso-unico.md](flusso-unico.md).

Gestionale Fase 1, T-1.20 (card «Il tuo fascicolo: 5 di 8» + cosa manca) e
T-1.37 (link diretto a ogni campo). Fonte di verità: anteprime approvate
REG-844, `plans/gestionale/anteprime-approvate/reg-844/` (m01, m02–m03, m13),
riprodotte 1:1 tranne dati e tab/status bar.

**Visibile solo con il modulo «Gestionale» acceso** (backend:
`limits.gestionaleEnabled`). A modulo spento `GET /api/autoscuole/me/fascicolo`
risponde `{ enabled: false }` (e un backend vecchio senza la rotta viene
trattato uguale): nessuna card, nessuna schermata, home identica a prima.

## Dati
`useMyDossier` (`src/hooks/queries/useMyDossier.ts`, TanStack, 30 s,
`refetchOnMount: 'always'` così il conteggio si aggiorna al ritorno dalla foto o
dalla firma) → `regloApi.getMyDossier` → `StudentDossierPayload`
(`src/types/regloApi.ts`). Le voci e gli stati li calcola il backend
(`buildAppDossier`, `../reglo/docs/features/controlli-allievo.md`): otto voci,
`done`/`todo`/`waiting`/`review`, riga di dettaglio, parola a destra, `fields` e
`issues[].field`.

## Dove compare
- **Home pratica** (`AllievoHomeScreen`): fascicolo da completare = card
  protagonista (livello 1, sopra esame e prossima guida), senza la frase del
  saluto sotto il nome. L'attesa del fascicolo blocca anche lo skeleton
  (`dataReady`), così la card non entra a scatti.
- **Home teoria** (`AllievoTheoryHomeScreen`): solo la card del fascicolo.
- **In attesa** (`AllievoAwaitingScreen`): card del fascicolo + la seconda card
  di m01 (`DossierSchoolCard`): «<Autoscuola> · Ti dà il via appena il
  fascicolo è completo», con freccia (il tocco apre il fascicolo: gli allievi
  non hanno una schermata dell'autoscuola). Regola di Tiziano 9/12/2026: c'è
  solo finché il fascicolo non è completo **e** il via non è stato dato, cioè
  solo in attesa; a chi è già in teoria o pratica non compare.
- «Continua» → `/(tabs)/home/fascicolo`.

## Schermata (`src/screens/FascicoloScreen.tsx`)
v2 (piano 009, fase 7, anteprime `fascicolo/01` e `02`): pagina spinta `PushPage`
(freccia nuda, titolo 26/600, riga grigia «4 di 7 · arriva da solo
all'autoscuola»). La prossima cosa da fare (`dossierHero`) è UNA riga-card
`RowCard` (riquadro grigio 64 con l'icona 3D 40, titolo 14/600, riga 13 grigia,
chevron). Con qualcosa rimandato dalla segreteria al suo posto c'è «Da
sistemare» (`DossierFixCard`): riga-card con l'icona del passo, «Rifai la foto»
e il motivo fra virgolette su due righe; la voce rimandata sta anche in cima a
«Da fare» con «Da rifare» in nero sotto. «Da fare» e «Fatti» = righe tipo
Profilo (`DossierRow`: icona a linea 24 `DOSSIER_ICON`, voce 16/400, riga
grigia 14 sotto, valore grigio a destra fino al 55%, chevron solo nelle righe
da fare, filo `#EBEBEB` fra le righe (mai sotto l'ultima); le voci chiuse («Fatti») stanno su UNA riga col valore breve grigio a destra (`DossierRow closed`: `value`, altrimenti la prima parte di `detail` prima del «·»), come le anteprime 009; i «Fatti» si toccano ancora ma senza
chevron né spunta). Scheletro v2 a forma di pagina. La card della home
(`DossierHomeCard`) è la stessa riga-card col timbro grigio.

Voci che si aprono oggi: solo **foto e firma** (le schermate di sempre, aperte
dalla home: `home/fascicolo-foto` = `more/profile-edit` in form sheet,
`home/fascicolo-firma` = `settings/signature` a tutto schermo). Le altre
arrivano con i passi REG-853…860: fino ad allora niente freccia e niente tocco.

## Link diretti (REG-877, `src/fascicolo/links.ts`)
`/(tabs)/home/fascicolo/<voce>?campo=<campo>`, con la voce in italiano
(`dati-anagrafici`, `codice-fiscale`, `documento`, `residenza`, `foto-e-firma`,
`certificato-medico`, `contratto`, `genitore`) e il campo come nei `fields` del
backend (es. `signature`). Da URL di sistema:
`com.tiziano.developer.reglo-mobile:///home/fascicolo/contratto?campo=contract`.
La rotta `fascicolo/[voce]` apre la schermata della voce se c'è (sopra il
fascicolo); altrimenti mostra il fascicolo, scorre fino alla riga e la segna
con un velo che si dissolve dopo 1,8 s. È la destinazione degli avvisi
«correggi questo dato» di 003 #20 (push con `voce` e `campo`: da agganciare in
`NotificationOverlay` quando arriva il tipo di notifica).

## Passi del fascicolo (REG-853…860, branch `feat/gestionale-app`)

Ogni voce si compila in un passo a tutto schermo (`fullScreenModal` nella pila della home), riprodotto 1:1 dalle anteprime REG-844 m04–m12. Guscio comune `src/fascicolo/steps/DossierStepShell.tsx`: «indietro» e X in alto, la linea di avanzamento del fascicolo (valori delle anteprime), contenuto che scorre di 24 pt e dissolve (`flow/motion`, stessi tempi del percorso unico REG-819, `ReduceMotion.Never`), CTA nera e bottone bianco in basso che salgono con la tastiera. Pezzi in `StepParts.tsx` (cornice da inquadrare, miniatura della tessera, righe «etichetta · valore», skeleton).

### REG-853 — tessera sanitaria e codice fiscale (m04–m06)
- Rotta `home/fascicolo-tessera` (`TaxCardStep`): ci portano le voci «Codice fiscale» e «Dati anagrafici» (tranne il campo cittadinanza, che arriva col passo della residenza REG-855).
- m04 «Fotografa la tessera sanitaria» → scanner di sistema (`useDocumentReading`, REG-850) → m05 miniatura e skeleton mentre il telefono legge e `POST /api/documents/read` interpreta (niente AI, niente immagini sul server) → m06 «Sono giusti?».
- «Scrivi i dati a mano» e «Correggi» (nessuna anteprima, proposta approvata): la lista di m06 con le righe modificabili — nome, cognome, codice fiscale a campo; data a ruota che si apre sotto la riga; luogo dal foglio `home/fascicolo-luogo` (comuni validi alla data di nascita e stati esteri dall'elenco ufficiale, `/api/geo/comuni` e `/api/geo/stati-esteri`, mai testo libero); sesso su `ClaySegmented`.
- Binario senza scanner (o simulatore): «Fotografa la tessera» porta alla scrittura a mano. Lettura fallita: idem, con quello che c'è. Scanner annullato: si resta su m04.
- Si salva solo con la conferma: `PATCH /api/students/me/personal-data` con tutti i campi della tessera e `confirm: true` (logica pura in `src/fascicolo/taxCard.ts`, test in `tests/dossier/tax-card.test.ts`). Errori del server (codice fiscale, comune) sotto la lista. Poi si aggiorna il fascicolo e si torna indietro.

### REG-854 — documento d'identità (m07)
- Rotta `home/fascicolo-documento` (`IdentityDocumentStep`), dalla voce «Documento d'identità» (il permesso di soggiorno avrà il suo passo).
- Tipo su `ClaySegmented` (carta d'identità, patente, passaporto; cambiarlo azzera foto e dati). Davanti e dietro (passaporto: una pagina sola), una faccia per volta con lo scanner di sistema (`useDocumentReading`, `maxPages: 1`); la faccia fatta mostra la foto con la spunta nera, quella da fare la card col «+», mentre si legge lo skeleton. Toccare una faccia la rifà.
- «Numero» e «Scade il» compaiono dopo la prima foto: letti dal telefono (REG-850), correggibili sulla riga (campo e ruota della data). La CTA dice la prossima cosa («Fotografa il davanti», «Fotografa il retro»), poi «Salva».
- «Salva»: le foto nuove salgono su R2 con l'URL firmato (`uploadDocumentImage`, `POST /api/students/me/documents/uploads`), poi `PUT /api/students/me/documents/identity` con tipo, chiavi, numero, scadenza, lettura e `confirm: true` (logica pura in `src/fascicolo/identityDocument.ts`, test in `tests/dossier/identity-document.test.ts`). Il documento già salvato si ricarica da `GET /api/students/me/documents`.
- Binario senza scanner: la fotocamera di sempre (`expo-image-picker`), numero e scadenza a mano.

### REG-855 — residenza e cittadinanza (m08)
- Rotta `home/fascicolo-residenza` (`ResidenceStep`), dalla voce «Residenza» e dai «Dati anagrafici» quando manca la cittadinanza.
- «Dove abiti»: comune dall'elenco ufficiale (solo comuni di oggi, `/api/geo/comuni?uso=residenza`) con i suggerimenti sotto il campo (lettere cercate in grassetto, sigla a destra); indirizzo (il toponimo del Ministero, «Via», «Piazza»…, si separa da solo), civico, CAP. Sotto, «Cittadinanza» (senza anteprima): «Italiana» o uno stato dall'elenco (`/api/geo/stati-esteri`), salvata col codice ISO a tre lettere. Il luogo di nascita, anche all'estero, sta nel passo della tessera.
- «Continua» (spento finché manca qualcosa) salva con `PATCH /api/students/me/personal-data` e `confirm: true` (logica pura in `src/fascicolo/residence.ts`, test in `tests/dossier/residence.test.ts`). Campi: `StepField` (etichetta, campo incavato, bordo nero col fuoco) e `SuggestionRow` in `StepParts.tsx`.

### REG-856 — foto e firma (m09)
- Rotta `home/fascicolo-foto-firma` (`PhotoSignatureStep`): la voce «Foto e firma» e i link `?campo=photo|signature` aprono questo passo (prima andavano dritti alle schermate di sempre).
- Il cerchio del viso (132) mostra la foto del profilo (`user.photoUrl`), altrimenti il viso disegnato; la card della firma (alta 170) mostra la firma salvata (`user.signatureUrl`) sulla linea, altrimenti «Firma qui». Il bottone tondo («rifai», «+» se manca) e il tocco aprono le schermate di sempre: `home/fascicolo-foto` (foto del profilo) e `home/fascicolo-firma` (pad), che salvano da sole e rileggono `/me`.
- La CTA porta a ciò che manca («Fai la foto», «Firma»), poi «Continua» aggiorna il fascicolo e torna indietro.
- v2 (piano 009, fase 7, anteprima `fascicolo/07`): due righe tipo Profilo «La tua foto» e «La tua firma» (icona a linea, o la miniatura quando c'è); `home/fascicolo-foto` è il passo della foto a tutto schermo (`PhotoStep`): il foglio «Modifica profilo» (nome, cellulare, WhatsApp) non si apre più dal fascicolo (Tiziano 15/12/2026), quei dati stanno nel Profilo.
- Firma (`SignatureStep`): la pagina non scorre mai mentre si firma (`DossierStep scroll={false}`, regola di Tiziano 15/12/2026); riquadro bianco col filo `#DDDDDD`, «Firma qui», «Cancella» sottolineato in basso a destra, «Usa questa firma» spenta finché non firmi.
- Testata dei passi: fissa e opaca, il contenuto le scorre sotto (anche con la tastiera aperta).

### REG-857 — certificato medico (m10, si può rimandare)
- Rotta `home/fascicolo-certificato` (`MedicalCertificateStep`), aperta dalla voce «Certificato medico». Niente AI.
- m10: icona 3D `VITA_ART.certificato`, cornice 0,86 al 62%, «Fotografa la ricevuta» (scanner di sistema, una pagina; senza modulo la fotocamera) e «Più tardi» (chiude: il promemoria lo manda il server).
- Dopo la foto: miniatura della ricevuta accanto al campo «Protocollo» (maiuscolo, 4–40 tra lettere, cifre, `/ . -`), `ClaySegmented` Medico/Commissione, riga «Visita del» (ruota, mai nel futuro, fino a 12 mesi fa). La scadenza la calcola il server.
- Anamnestico (REG-962): lo verifica a mano la segreteria; qui solo la riga «Certificato anamnestico · Manca» finché non c'è la spunta.
- «Salva»: foto su R2 → `PUT /api/students/me/documents/medical_receipt` (confermata) → `PUT /api/students/me/medical-certificate` (`caseId` solo con più pratiche aperte). Logica pura in `src/fascicolo/medicalCertificate.ts` (test in `tests/dossier/medical-certificate.test.ts`).

### m13 — il momento finale (REG-862)

- `app/(tabs)/home/fascicolo-fatto.tsx` (transparentModal in dissolvenza, 250 ms): `Moment` v2 (piano 009, anteprima 11): linea del fascicolo piena e nera (`track`), trofeo 170, «Fatto, Sara», riga, coriandoli B, in fondo la riga grigia «Tocca per tornare al fascicolo» (`hint`). Nessun bottone: si chiude da solo dopo 3,8 s o con un tocco e torna dov'era.
- Lo apre `useDoneMoment` (`src/fascicolo/useDoneMoment.ts`), montato in «Il tuo fascicolo» e nelle due home dell'allievo: solo la schermata in primo piano, solo nel passaggio da «qualcosa da fare» a «niente» (`shouldShowDoneMoment`), una volta sola (conteggio fuori dai componenti). Chi riapre un fascicolo già finito non lo rivede.
- Riga (`doneMomentLine`, `src/fascicolo/doneMoment.ts`, test in `tests/dossier/done-moment.test.ts`): manca la firma del genitore (testo dell'anteprima), manca il contratto in preparazione, mancano entrambi, in verifica dalla segreteria, completo.
- Una voce rimandata (certificato medico «Più tardi») resta da fare: il momento arriva quando la si chiude.

### REG-858 — contratto e privacy (m12, senza codice SMS)

- Decisione del 9/12: niente codice. `ContractStep` (`app/(tabs)/home/fascicolo-contratto.tsx`): titolo «Contratto e privacy», la card «Contratto e privacy · N pagine» apre il testo nel form sheet `fascicolo-contratto-testo` (FORM_SHEET + `FormSheet`, scorre da sé; stessa query, nessuna attesa). Casella 24 pt «Ho letto il contratto e l'informativa privacy e li accetto.» che accende «Firma». Dopo la firma si torna al fascicolo.
- Minorenne: sottotitolo «tu firmi la tua parte, il genitore la sua». La firma del genitore resta la voce «Firma del genitore»: se manca, non blocca.
- Contratto non pubblicato dall'autoscuola: «L'autoscuola sta preparando il contratto. Lo firmi appena è pronto.» con «Fatto»; la voce nel fascicolo è «In preparazione» (in attesa, non è la card protagonista).
- Server: `GET/POST /api/students/me/contract` (`{ accept: true, device }`); 409 `signed` = già firmato (si torna al fascicolo). Testo «Markdown semplice» letto riga per riga da `src/fascicolo/contract.ts` (`parseContract`, test in `tests/dossier/contract.test.ts`).

### REG-860 — genitore dei minorenni (m11)
- Rotta `home/fascicolo-genitore` (`GuardianStep`), aperta dalla voce «Firma del genitore» (c'è solo per i minorenni). Decisione 7.6: il genitore entra da un link senza account.
- **Decisione di Tiziano del 9/12: niente SMS nostri.** Il link lo manda l'allievo con la condivisione del telefono (`Share.share` di React Native, niente modulo nativo nuovo).
- m11: icona 3D `VITA_ART.busta`, «Serve un genitore», «Mandagli un link: firma dal telefono, senza scaricare niente.», **solo «Nome e cognome»** (il cellulare non serve più). Con la tastiera su il contenuto scorre sotto la testata fino al titolo (`DossierStep revealTo="title"`). «Manda il link» si accende solo con nome e cognome validi come sul server; salva e apre subito la condivisione con il testo del server («Per la mia iscrizione a Autoscuola … serve la tua firma: <link>»).
- «Link pronto per Marco» (senza anteprima, accanto a m11; «pronto» e non «mandato»: su Android l'app non sa se l'allievo l'ha inviato): «Mandalo a Marco: appena firma, il fascicolo va da solo all'autoscuola.», riga «Genitore» che riapre il nome (CTA «Salva», stesso link, senza condividere di nuovo), CTA «Fatto» e secondario **«Condividi di nuovo»**, sempre attivo: lo stesso link, scadenza spostata a 30 giorni. Annullare la condivisione non è un errore. A firma fatta: «Firmato da Marco», niente comandi; la voce del fascicolo è «In verifica» finché la segreteria non guarda la firma, e «Contratto e privacy» risulta fatto (firma del genitore).
- Server (REG-860 web): `GET/PUT /api/students/me/guardian` (`{ name }` → `{ guardian, share: { url, text } }`), `POST /api/students/me/guardian/link` (stesso link). Lo stato si prende sempre dalla risposta fresca (`refetchOnMount: 'always'`, si parte solo con `isFetchedAfterMount`), mai dalla cache. Voce del fascicolo in attesa: «In attesa della firma di Marco».
- Solo minorenni: la voce la mette il server solo sotto i 18 anni (sulla data di oggi). Il link `home/fascicolo/genitore` (push, avvisi) apre il passo solo se la voce è nel fascicolo fresco; il passo stesso si chiude se il server risponde `required: false` (resta visibile solo una firma già fatta). Se l'allievo compie 18 anni a metà, la voce sparisce dal fascicolo e il passo non si apre più.
- Logica pura in `src/fascicolo/guardian.ts` (test in `tests/dossier/guardian.test.ts`).

## Momento finale (m13)
`DossierDoneMoment` in `src/components/fascicolo/DossierParts.tsx` (auto 3D
rossa, «Fatto, <nome>», frase; pop 300 ms da 0.86): pronto, si aggancia alla
fine dell'ultimo passo quando ci sono i passi.

## File
- `src/fascicolo/steps/*` (guscio, pezzi, `TaxCardStep`, `IdentityDocumentStep`, `ResidenceStep`, `PhotoSignatureStep`, `MedicalCertificateStep`, `GuardianStep`), `app/(tabs)/home/fascicolo-foto-firma.tsx`, `app/(tabs)/home/fascicolo-certificato.tsx`, `app/(tabs)/home/fascicolo-genitore.tsx`, `src/fascicolo/medicalCertificate.ts`, `src/fascicolo/guardian.ts`, `src/fascicolo/taxCard.ts`, `src/fascicolo/residence.ts`, `app/(tabs)/home/fascicolo-residenza.tsx`, `src/fascicolo/identityDocument.ts`, `src/fascicolo/uploadDocumentImage.ts`, `app/(tabs)/home/fascicolo-documento.tsx`, `src/stores/birthPlacePickerStore.ts`, `app/(tabs)/home/fascicolo-tessera.tsx`, `app/(tabs)/home/fascicolo-luogo.tsx`
| File | Ruolo |
|---|---|
| `src/components/fascicolo/DossierParts.tsx` | card home, card dell'autoscuola, card protagonista, righe e lista, titoli di sezione, momento finale, `DOSSIER_ART` |
| `src/screens/FascicoloScreen.tsx` | schermata |
| `src/fascicolo/links.ts` | link diretti, schermate delle voci, voce protagonista, testi delle card |
| `src/hooks/queries/useMyDossier.ts` | dati |
| `app/(tabs)/home/fascicolo/index.tsx`, `[voce].tsx`, `fascicolo-foto.tsx`, `fascicolo-firma.tsx` | rotte (registrate in `app/(tabs)/home/_layout.tsx`) |
| `assets/vita/certificato*.png` | icona 3D del certificato medico (Gemini 8/12/2026, palette nuova di §0.9) |

## Dopo il via (REG-981, 17/12/2026)
Il via si dà anche a fascicolo incompleto e si può togliere. In home le card del fascicolo vengono da `homeDossierState` (`src/fascicolo/access.ts`) sul contratto `access`/`outstanding`; la revoca blocca l'app su `DossierPausedScreen`. I passi aperti dalla home mostrano il motivo della segreteria (`src/fascicolo/redoNotice.tsx`).

**Voce ≠ passo**: due voci del fascicolo possono aprire lo stesso passo (`stepOfItem`: «Dati anagrafici» e «Codice fiscale» → `tax`). Nelle liste (schermata di blocco, «In attesa», righe della home) la chiave React è la voce (`PausedItem.key`, `DossierHomeState.missing[].key` = `todo:<voce>` / `redo:<passo>`), mai il passo; quando si mettono in fila i passi da fare si tolgono i doppioni. Trovato coi dati veri di staging (17/12/2026). Tutto in [flusso-unico.md](flusso-unico.md#via-a-fascicolo-incompleto-e-revoca-del-via-reg-981-17122026).

## «Da rifare» aperto da notifica e home (26/12/2026)
- «Una cosa da rifare» (push `fascicolo_redo` e riga delle Notifiche) apre il percorso in modo `fix` **solo se** il fascicolo ha davvero voci da rifare (`hasDossierFixes` in `src/fascicolo/access.ts`; `useFixDossier` restituisce `false` se non apre). La push aspetta il fascicolo riletto; la riga delle Notifiche legge la cache. Fascicolo spento per l'app (modulo spento o già iscritto «da non disturbare», REG-872) = si resta dove si è; tutto già rifatto = dalla riga si apre «Il tuo fascicolo». Prima si apriva `/iscrizione` sullo skeleton e si richiudeva da sola (prod 26/12, allieva già iscritta con «Chiedi di rifare» fatto dal web).
- «Rifai la firma» dalla home apre `home/fascicolo-firma-passo` (`SignatureStep` in `StepRedoNotice`, col motivo); `home/fascicolo-firma` resta il pad orizzontale di Profilo › Firma.
- Documenti in più (`other:<chiave>`) dalla home: `home/fascicolo-altro?requisito=other:<chiave>` (`ExtraDocumentStep` in `StepRedoNotice`), via `dossierStepRoute`.

## Già iscritti «da non disturbare»: solo le richieste della segreteria (piano 018, 26/12/2026)
Piano `plans/design-system/018-richieste-gia-iscritti.md`, contratto di «Sviluppo Reglo» in
`reglo/plans/gestionale/012-fascicolo-richieste-singole.md` (worktree `students-pending-photo`), tavola approvata
da Tiziano il 26/12/2026.

- **Contratto**: l'app chiede `GET /api/autoscuole/me/fascicolo?supports=requests` (`getMyDossier`). Un già iscritto
  con almeno una richiesta aperta riceve `enabled: true` + `scope: "requests"`: `items`, `extraDocuments` e
  `outstanding` hanno SOLO le voci chieste. Le cose da caricare stanno in `outstanding.todo[]` con `target`,
  `requestedAt`, `requestedBy`, `note`, `message`; con `scope: "full"` gli stessi campi sono null se nessuno l'ha
  chiesta. Una voce rifatta o caricata esce subito; senza richieste aperte si torna a `{ enabled: false }`. Le app
  senza il parametro continuano a ricevere `{ enabled: false }`.
- **Logica pura** (`src/fascicolo/requests.ts`, test `tests/dossier/requests.test.ts`):
  - `dossierRequests`: prima le cose da rifare, poi quelle da caricare nell'ordine dei passi, i documenti in più in
    fondo. Il passo si ricava da `target` (`stepOfTarget`), mai da `key`. Una richiesta per passo.
  - `requestsHomeState`: una voce = la card della richiesta («Carica il certificato medico» e la nota fra
    virgolette); da 2 in su = UNA card di riepilogo «N cose da sistemare» (su una riga, come la variante B approvata) con i nomi delle voci e il timbro
    di «Ti mancano X». Etichetta «Te lo chiede la segreteria», mai righe sotto. La scala resta `dossierSlot`:
    protagonista, oppure card sotto una guida o un esame vicini.
  - **Percorso breve** (Tiziano 26/12/2026): da 2 richieste in su il tocco sul riepilogo (`useOpenDossierStep` di
    `DossierHomeEntry`, Home Pratica e Teoria) apre `home/fascicolo-richieste` → `RequestsFlow`: i soli passi chiesti
    (`requestsRunSteps`, ordine del fascicolo normale `ENROLL_ORDER`, documenti in più in fondo) nello stesso
    `StepsRunner` di `EnrollmentFlow` senza fasi (`phases={false}`), con la linea unica del guscio (metà al passo 1
    di 2, piena al 2), motivo per passo da `requestNoticeOf` e fogli di Home (`homeSheet`). Salvato un passo si va
    dritti al successivo; dopo l'ultimo il `Moment` «Inviato, Nome» (busta, 2,2 s o un tocco) e si torna in Home.
    La X esce subito senza conferma: ogni passo ha già salvato, la card mostra le voci rimaste. Una richiesta sola
    = passo a sé come prima. Il guscio (`DossierStepShell`) segue l'uscita del passo prima solo dopo averla vista
    tornare a 0 (`armed`): senza, in Release il secondo passo nasceva a opacità 0 e restava bianco.
  - `requestStepFor`, `requestOpensStep`: il passo di una push, di una riga o di un link diretto solo se quella
    richiesta è ancora aperta, altrimenti la Home.
  - `redoNotificationTitle`/`Body`, `activatedNotificationBody`: i testi delle notifiche.
- **Mai percorso con `scope: "requests"`**: `hasDossierFixes` = false, `enrollmentOpening({ requests })` = `leave`;
  `useContinueDossier` porta alla Home; le rotte `fascicolo/` e `fascicolo/[voce]` non mostrano l'elenco: aprono il
  passo chiesto oppure tornano alla Home.
- **Notifiche**: `fascicolo_redo` con `data.requestKind` (`redo` | `missing`; assente = `redo`). Il titolo è «Una
  cosa da rifare» o «Una cosa da caricare», il testo è `message` del server. Il tocco (push e riga) passa da
  `useOpenDossierRequest` (`DossierHomeEntry.tsx`) e va al passo a sé sopra la Home. `fascicolo_activated` («Completa
  il tuo fascicolo», `data.mode` full | partial) rilegge il fascicolo e porta alla Home; è dichiarato in `supports`
  del recupero.
- **Passo di una richiesta**: la rotta lo avvolge in `StepRedoNotice`, che dà il motivo (frase della cosa da rifare,
  oppure nota o frase del server della cosa da caricare) e `useIsRequestStep()`: `DossierStepShell` non mostra la linea
  del percorso, resta il filo sottile sopra il piede. Il certificato mostra il motivo anche nella prima schermata,
  prima della foto.
- **«Inviato»**: quando la richiesta del passo si chiude salvando (il passo rilegge il fascicolo prima di chiudersi),
  `StepRedoNotice` lo segna (`src/fascicolo/requestSent.ts`). Se era l'ultima, al ritorno in primo piano
  `useHomeDossierState` (Home Pratica e Teoria) mostra per 1,8 s la card «Fatto · Inviato · La segreteria lo
  ricontrolla», poi la lascia andare. Niente momento a pagina intera (`useDoneMoment` salta lo `scope: "requests"`).
  Una disattivazione del fascicolo non passa di qui: la card se ne va e basta.
- **Fluidità**: le card del fascicolo nelle due Home sono sempre montate in `GrowIn`; il cambio di testo da una
  richiesta all'altra passa da `SmoothSwap` (chiave = il titolo; in Pratica `primaryKey` = `redo:<titolo>`).
- **Aperto**: Profilo › Documenti a fascicolo spento dipende da come rispondono le letture dei documenti (domanda di
  Hiro a «Sviluppo Reglo»): oggi `useMyProfileData` le fa solo a fascicolo acceso.
