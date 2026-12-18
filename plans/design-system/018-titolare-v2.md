# 018 — Titolare e istruttore-titolare nel design system v2

**Obiettivo**: portare TUTTO ciò che vedono il titolare (OWNER) e l'istruttore-titolare (INSTRUCTOR_OWNER) allo
stesso livello v2 di allievo e istruttore (docs/design-system.md: Airbnb copiato 1:1, nativo iOS, zoom/foglio/push
motivati §4.1, skeleton §4.3, una sola protagonista, niente card fluttuanti né pillole, X e freccia nude, lime solo
nella barra fissa, testi giusti per il ruolo). Criterio fisso: «come lo farebbe Airbnb?».

Origine: Tiziano 17/12/2026 sera, entrato in prod come istruttore-titolare (Gianluca Mancassola) sulla build
locale `feat/ui-v2-maplibre`. Catture sue in `/tmp/hiro-anteprime/titolare/tiziano/` (1 Oggi, 2 More rotto,
3 Allievi vuoto); le mie da titolare su staging (titolare@reglo.it, Autoscuola Reglo) in
`/tmp/hiro-anteprime/titolare/oggi/` (01 Oggi, 02 foglio istruttore, 03 settimana istruttore, 04 Agenda tutti,
05 Allievi, 06 Tu).

## Le tab per ruolo (`app/(tabs)/_layout.tsx`, `useInstructorTabs`, `src/utils/roles.ts`)

| Ruolo | Tab | Etichette iOS |
|---|---|---|
| OWNER | Oggi · Agenda · Allievi · Tu | sì |
| INSTRUCTOR_OWNER | Oggi · Agenda · Road (se attiva) · Allievi · Tu (+ «+» fino all'8cebe1d) | no (sole icone, «come Linear») |
| INSTRUCTOR (confronto) | Agenda · Road · Allievi · Tu · «+» | no |

Avvio e «indietro» Android su «Oggi» per entrambi i titolari (`homeRouteFor`).

## Inventario (albero) e stato v2

Legenda: ✅ v2 · ◐ misto · ✗ vecchio/rotto · ? da verificare a schermo.

- **Barra delle tab, istruttore-titolare** ✗ ROTTA (fix d'emergenza fatto, vedi Stato): 6 voci → iOS crea il «More» di
  sistema; con le etichette nascoste le righe di «More» sono icone senza testo e «Tu» (logout, cambio ruolo) finiva lì.
- **Oggi** `today/index` → `OwnerTodayScreen` ◐
  - Testata `ClayLargeTitleScroll` + «Buonasera, Nome» + campanella `InboxBellButton` (senza `look="v2"`) ✗
  - Hero `SchoolNowCard` (`OwnerTodayScreen.tsx:261-300`): `ClaySurface`, pesi a mano, colori CLAY ✗.
    «Oggi / Nessuna guida | Tutte fatte | N su M al lavoro», riga «Oggi 1 guida · 1 h, 1 già fatta», lista «Tra poco».
  - `AgendaTodayCard mine` (solo istr.-titolare, `AgendaTodayCard.tsx:127-129`) «Oggi nessuna guida tua /
    Giornata libera in agenda» ✗ DOPPIONE dell'hero (stesso volante, stessa notizia, due card fluttuanti una sopra l'altra).
  - RowCard «N guide fuori disponibilità» → `today/out-of-availability` (foglio) ✅ (ma la stessa card c'è anche in Agenda).
  - Sezione «Istruttori» `ClayList` in card con ombra, avatar a colori, «(tu)» ✗ (lista dentro card fluttuante).
    - riga → `today/instructor` (foglio) ✗: `FormSheet` clay di `SheetScaffold`, `ClayButton` con gradiente/ombra,
      `ClayList` in card dentro il foglio, «La sua giornata», Chiama, Disponibilità, Segna malattia, Assenze,
      CTA «Vedi la settimana di Istruttore» (nome tagliato: solo il nome di battesimo).
      - Disponibilità / Assenze → `today/availability` (push, `InstructorAvailabilityScreen forId`) ✅; sotto-fogli
        `availability-exception`, `publish-day`, `time-picker`, `select-*` ?
      - Segna malattia → Agenda + `home/sick-leave` ✅
      - Settimana → Agenda centrata sull'istruttore (barra con `BackArrow`) ✅
  - Campanella → `today/notifications` (`NotificationInboxScreen`) ✅
- **Agenda** `home/index` → `RoleHomeScreen` ◐
  - OWNER: `TitolareHomeScreen` = `IstruttoreHomeScreen ownerMode`: sempre «Tutti» (colonne per istruttore), niente
    «Nuovo», niente orologio/campanella, creazione con pressione lunga + istruttore da scegliere.
  - INSTRUCTOR_OWNER: Agenda dell'istruttore con «La mia · Tutti» (`FilterPills`), orologio, campanella, «Nuovo».
  - **«La mia» ↔ «Tutti» ✗ SCATTO** (`IstruttoreHomeScreen.tsx:881-885`, `renderAgenda :2422-2546`): opacità a 0,35 e
    ritorno in 240 ms, poi cambio di TIPO di griglia (`WeeklyAgendaView` ↔ `SchoolDayView`: smonta e rimonta, scroll e
    settimana persi), la striscia dei giorni compare/sparisce (tutto scende/sale), il titolo cambia data, i dati vecchi
    restano a schermo finché arrivano i nuovi (nella «Tutti» si vedono per un attimo solo le proprie guide, poi salto);
    la dissolvenza `timelineFadeSV` è impostata ma non usata; la cache del nuovo ambito non viene usata. Contro §4.4 e
    §2.5bis (filtri = `FilterPager`, contenuti montati, dissolvenza incrociata).
  - Card «N guide fuori disponibilità» in cima ◐ (doppione con Oggi).
  - Menu del titolo mese `AgendaTitleMenu` = `Modal` fatto a mano ✗; foglio «gruppo» (cluster) `NativePageSheet` con
    peso 800 e badge ✗; fallback «Profilo istruttore mancante / Il tuo account non e ancora collegato» con `Screen`+`Card`
    vecchi e accento mancante ✗.
  - Guida → `home/manage-lesson-details` e tutti i sotto-fogli ✅; gruppo, esame, slot, `create-kind`, `quick-*` ✅;
    `new-booking` / `block-slot` ?
  - Commenti «SOLA LETTURA» in `TitolareHomeScreen` falsi (il titolare agisce) — solo codice.
- **Road** `drive/index` (solo istr.-titolare con Road) ◐: `ClayNavBar look="v2"` e `StretchyCover` clay; testi
  da istruttore («Le tue ultime guide», «Allievo e auto li scegli alla partenza»: giusti per chi guida, da rivedere solo
  se il titolare non guida). Fogli di Road fuori da questo piano (già in Road), salvo testi.
- **Allievi** `notes/index` → `InstructorNotesScreen` ◐
  - Testata `ClayNavBar look="v2"` (non `TabPage`) ◐; titolare: tutti gli allievi, niente pill; istr.-titolare: i suoi
    (pill «I miei · Tutti» solo in modalità autonoma).
  - Stato vuoto ✗: volante + «Ancora nessun allievo / Quando l'autoscuola ti assegna un allievo, lo trovi qui.»
    (`InstructorNotesScreen.tsx:443`) SBAGLIATO per il titolare (è lui l'autoscuola) e brutto (icona centrata, vuoto).
  - Righe ✅ (avatar, «1 da pagare» in nero come cosa da fare); scheda allievo `notes/[studentId]` e sotto-fogli ✅,
    `road-*` ?
- **Tu** `more/index` → `MoreScreen` ✅ (TabPage, ProfileHeroCard, ListSection)
  - Sezione «Autoscuola» (titolare): Agenda ✅, Veicoli ✅, Luoghi ✅, Pagellino ✅, Aspetto agenda ✅,
    «Modalità manutenzione» ✅; Preferenze; Account (Esci, Elimina) ✅. `profile-edit` ?
  - istr.-titolare: in più ore di guida (`instructor-hours`) ✅ e «Disponibilità» ✅.

Testi da correggere per il ruolo: Allievi vuoto (sopra); «Oggi nessuna guida tua» doppione; «non e» senza accento;
CTA «Vedi la settimana di <solo nome>».

## Fasi

1. **Ricognizione** (questo documento). Fatta.
2. **Agenda «La mia» ↔ «Tutti» fluida** (fix rotto): griglie montate e dissolvenza incrociata, niente salto della
   striscia/titolo, dati del nuovo ambito pronti (cache) prima della dissolvenza, mai dati dell'altro ambito a
   schermo. Prova a video (ffprobe) come §4.4, su tutti i ruoli (istruttore, istr.-titolare, titolare).
3. **Barra dell'istr.-titolare senza «Oggi»** (decisione di Tiziano 17/12): barra = Agenda · Road (se attiva) ·
   Allievi · Tu · «+» (5 voci, niente «More»); il «+» torna col suo menu nativo (guida, di gruppo, esame, teoria,
   blocca orario, malattia) e sparisce il «Nuovo» doppione dell'Agenda (`FabMenu ownPlus`). Ciò che di utile c'era in
   «Oggi» (stato della scuola adesso, guide fuori disponibilità, istruttori e il loro foglio: disponibilità, assenze,
   malattia, chiama, settimana) va nella vista di oggi dell'Agenda, senza perdere nessuna funzione. Avvio e
   «indietro» Android sull'Agenda. Barre coerenti per tutti: titolare puro (oggi Oggi · Agenda · Allievi · Tu con
   etichette: da allineare o motivare), istruttore. Anteprime prima (dove finisce ogni pezzo di «Oggi», catture di
   oggi con la X).
4. ~~**Foglio istruttore** (`today/instructor`) in v2~~ — **CADE** (Tiziano 17/12): le sue funzioni vanno nel menu
   nativo della testata dell'istruttore in Agenda (fase 3).
5. **Allievi**: redesign da zero alla Airbnb (testata `TabPage`, ricerca, skeleton). Stato vuoto (Tiziano 17/12):
   niente CTA né proposte, solo una schermata BELLA come Airbnb coi testi giusti per il ruolo (il titolare È
   l'autoscuola: mai «quando l'autoscuola ti assegna…»), nessuna card fluttuante, icona 3D solo se ha senso (mai
   l'auto rossa con la L).
6. **Agenda del titolare, resti**: menu del mese nativo (il `Modal` a mano tiene fermo ~200 ms il cambio Giorno ↔
   Settimana, misurato in fase 2: vale per TUTTI gli istruttori), foglio gruppo v2, fallback profilo mancante, card fuori
   disponibilità (una casa sola), creazione con pressione lunga del titolare puro (verifica).
7. **Road e Tu per l'istr.-titolare**: testi per chi è anche titolare, `ClayNavBar` → testata v2 se si tocca.
8. **Verifica finale** a schermo dei due ruoli, ramo per ramo (regola «ramo intero»), confronto affiancato con le
   anteprime approvate; doc (`docs/features/`, impact-map, design-system se nasce un pattern).

Ogni fase di UI: anteprima prima (frontend-design + ui-ux-pro-max), ok di Tiziano, poi codice 1:1.

## Stato

- **Fatto (17/12 19:40, fix d'emergenza, commit 8cebe1d)**: Tiziano bloccato sull'iPhone (logout e cambio ruolo in
  «Tu», finita nel «More» rotto). Per l'istr.-titolare niente «+» nella tab bar (`hidden={!instructorApp || ownerApp}`,
  `TabPlusMenu` solo istruttore): 5 voci, niente «More»; il «Nuovo» dell'Agenda torna per lui (`FabMenu ownPlus`), stesse
  azioni. Build Release prod da copia pulita `reglo-mobile-worktrees/build-prod-ios` (8cebe1d, bundle senza staging/
  FORZATURE) installata in wireless sull'iPhone 12. NON provato a schermo come istr.-titolare (nessun account così su
  staging): da confermare con Tiziano.
- **Fatto (17/12, fase 1)**: inventario sopra, da codice + catture di Tiziano + catture mie da titolare su staging.
- **Fatto (17/12, decisione 2 approvata)**: su STAGING `andrea.romano@reglo.it` (userId 9df5b176-…) in Autoscuola
  Reglo (655e408a-…) promosso a `INSTRUCTOR_OWNER`: unico campo toccato `CompanyMember.autoscuolaRole` (era
  `INSTRUCTOR`; `updatedAt` invariato). Backup in
  `~/Developer/reglo/reglo-mobile-worktrees/backup-staging-018/andrea-romano-companymember.json`. **A fine lavoro
  RIMETTERLO**: `update "CompanyMember" set "autoscuolaRole"='INSTRUCTOR' where "companyId"='655e408a-72f4-4595-839b-9b92b1170d9e'
  and "userId"='9df5b176-bf06-4109-ba66-0d804222bcd8'` (in transazione, poi rilettura).
- **Fatto (17/12, fase 2)**: Agenda «La mia» ↔ «Tutti» fluida (`IstruttoreHomeScreen`). Dati per ambito
  (`scopeData.personal/all`, `sliceOfBootstrap`), l'altro ambito precaricato dopo ogni caricamento e ripreso dalla
  cache all'avvio. Quattro viste (`AgendaPane`) in slot con dissolvenza incrociata; quelle fra cui si passa restano
  montate e ferme (`PaneBody`); la vista che esce è calcolata nel render; la settimana di un collega tiene il suo
  istruttore mentre esce. Tolti il calo d'opacità al cambio d'ambito e `timelineFadeSV` (inutilizzato). Provato su
  staging come istr.-titolare (andrea.romano), titolare (titolare@) e istruttore (istruttore@). Video col bundle di
  produzione: dissolvenza dal rilascio del dito, fotogrammi regolari a 16 ms. Doc: `agenda-istruttore.md`
  («Cambio di vista senza scatti»), `giorno-della-scuola.md`. Catture e video in `/tmp/hiro-anteprime/titolare/fase2/`.
- **Visto in fase 2, va in fase 6**: Giorno ↔ Settimana dal menu del titolo resta fermo ~200 ms per la chiusura del
  `Modal` a mano di `AgendaTitleMenu` (anche per l'istruttore semplice, già prima) → menu nativo.
- **Fatto (17/12 21:05, fase 3, anteprime)**: sei tavole in `/tmp/hiro-anteprime/titolare/fase3/` (1 «Oggi»
  istr.-titolare con X, 2 Agenda «Tutti» prima/dopo, 3 istruttore dalla testata, 4 barre dei tre ruoli, 5 «Oggi»
  titolare con X, 6 Agenda titolare prima/dopo); sorgenti HTML in `src/`.
- **Decisioni di Tiziano sulla fase 3 (17/12 sera)**: (1) approvata per l'istr.-titolare. I componenti che si spostano
  sono GLI STESSI, mai copie rifatte (es. la card fuori disponibilità è un componente solo in ogni vista e ruolo).
  (2) Titolare puro: variante A, sole icone + «+»; «Guida» ed «Esame» chiedono per quale istruttore. (3) Testata
  dell'istruttore col menu nativo (Chiama · Disponibilità · Assenze · Segna malattia): il foglio `today/instructor` va
  via e **la fase 4 cade**. Fix del conteggio fuori disponibilità (in «Tutti» e per il titolare tutta la scuola, in «La
  mia» le proprie). (4) Prima di toccarli nel codice, anteprime in `/tmp/hiro-anteprime/titolare/fase3b/`: blocchi
  delle guide di gruppo in agenda (da ripensare, «anti-Airbnb»), blocco dell'esame, 2-3 alternative alle pill «La mia
  / Tutti» con pro/contro e la preferita.
- **Fatto (17/12 21:45, fase 3, anteprime fase3b)**: in `/tmp/hiro-anteprime/titolare/fase3b/` (sorgenti `src/`):
  `1-guide-di-gruppo.png` (oggi / A «Volti» preferita / B «Solo parole»), `2-esame.png` (oggi / A viola coi volti
  preferita / B bianco in rilievo), `3-la-mia-tutti.png` (oggi pill / A schede alla Airbnb coi volti e sottolineatura
  preferita / B nel menu nativo del mese come Calendario iOS / C segmented nativo). NON ancora nel codice: aspettano
  la scelta di Tiziano.
- **Fatto (17/12 21:45, fase 3, codice)**: «Oggi» via per tutti (`hiddenTabs`, `today/index` = redirect, `homeRouteFor`
  → home, `tabAllowedFor('today')` falso, Android `initialRouteName="home"`); sole icone e «+» nativo per i tre ruoli
  staff (`staffApp`); `FabMenu` anche per il titolare puro con azioni sue (Guida con riga «Istruttore» — aggiunta
  anche ai «Dettagli» del foglio completo di `BookingForm`, prima c'era solo nel rapido —, Esame e Malattia dopo «Per
  quale istruttore?», gruppo/teoria/blocco con `instructorOptions`); campanella in testata per i titolari, orologio no
  per il titolare puro; `SchoolStatusLine` (stesso `todayModel`); `headSub` visibile (`HEAD_H` 72); menu nativo
  `InstructorMenuTrigger` (`Link.Menu`) su testate e nome nella settimana di un collega: Chiama · Disponibilità ·
  Assenze · Segna malattia; conteggio fuori disponibilità per ambito (istr.-titolare «La mia» 1, «Tutti» 7); campanella
  del titolare → `home/notifications`. Tolti `OwnerTodayScreen`, `today/instructor`, `ownerTodayInstructorStore`,
  `ownerAgendaRequestStore`, `AgendaTodayCard`. Verificato sul simulatore (staging): andrea.romano (istr.-titolare:
  barra, conteggi 1/7, riga di stato, testate affiancate, menu da testata e da nome, Disponibilità del collega si
  apre, tocco = settimana), titolare@ (sole icone + «+», campanella, «+» → Esame chiede l'istruttore e apre «Nuovo
  esame», «+» → Guida con riga Istruttore, menu con Chiama), istruttore@ (nessuna regressione: niente pill, 4 sue,
  «+» invariato). Niente salvato su staging. Doc: `oggi-titolare.md` (riscritta: dove è finito ogni pezzo), INDEX,
  impact-map, `agenda-istruttore.md`, `giorno-della-scuola.md`, `tab-bar.md`.
- **Visto in fase 3, da decidere/fare dopo**: (a) il menu nativo dell'istruttore si apre a PRESSIONE LUNGA
  (`Link.Menu`); aperto al tocco servirebbe codice nativo (build) → proposto in fase 6 col menu del mese. (b) Per il
  titolare puro il foglio scelta allievo si chiama ancora «Con chi guidi?» (lui non guida): testo da sistemare in fase 6.
- **Fatto (17/12 22:20, fase 5, anteprime)**: via alla fase 5 ricevuto. Tre tavole in `/tmp/hiro-anteprime/titolare/fase5/`
  (sorgenti `src/gen5.mjs` + `render5.mjs`, catture «prima» in `cat/`, da istruttore@ su staging): `1-lista.png` (oggi
  con le X / dopo istruttore / dopo titolare / skeleton), `2-ricerca.png`, `3-stato-vuoto.png` (oggi ricostruito dal
  codice / titolare A / istr.-titolare «I miei» vuoto / istruttore / titolare B a icona a linea). Proposta: pattern
  Messaggi di Airbnb, `TabPage`, striscia dei volti → prima sezione «Guidano con te questa settimana» (niente doppioni),
  via chevron e fili, prossima guida in alto a destra come l'ora di un messaggio; titolare: sezione «Guidano questa
  settimana» per tutta la scuola + «Con Marco» nella riga (serve `weekIds` anche senza `instructorId` e il nome
  dell'istruttore assegnato nei riassunti di `useStudentsTab`); vuoto = `EmptyMoment page` con `icons3d-ai/persone` e
  testi per ruolo; «nessun risultato» solo testo; zoom no (il dettaglio è un form sheet). Catture prima di titolare e
  istr.-titolare non fatte (cambio account lungo): la differenza è descritta nelle note.
- **Decisioni di Tiziano sulla fase 5 (17/12 sera)**: approvate lista a sezioni, righe senza frecce né fili, «Con
  Marco»; valgono per TUTTI i ruoli staff (istruttore puro compreso) e per la ricerca. Stato vuoto: A (persone 3D) coi
  testi per ruolo proposti.
- **Fatto (17/12 22:30, fase 5, codice)**: `InstructorNotesScreen` riscritta (sezioni «Guidano (con te) questa
  settimana» / «Gli altri», righe Messaggi con la prossima guida a destra, «Con …», ricerca alfabetica, «Nessun
  risultato» solo testo, `EmptyMoment` persone coi testi per ruolo; tolta la striscia di volti); `useStudentsTab`
  aggiunge `weekAllIds` e `withOf` (facoltativi: le cache vecchie restano valide). Testata: resta `ClayNavBar look="v2"`
  (stesso aspetto della `TabPage`), perché ricerca nella barra e due `FlatList` con le pill non stanno nello
  `ScrollView` di `TabPage`: scostamento dall'anteprima (punto 4), solo tecnico, a schermo identico. Verificato sul
  simulatore su staging: istruttore@ (I miei, Tutti con «Con …», ricerca, nessun risultato), titolare@, andrea.romano
  (istr.-titolare, non autonomo su staging: niente pill), stato vuoto con forzatura locale tolta prima del commit,
  allievo@ (Home invariata, nessuna tab Allievi). Confronti anteprima | app in
  `/tmp/hiro-anteprime/titolare/fase5/finale/confronto-1.png` e `confronto-2.png`. Doc: `notes.md`, design-system
  §2.1 e §3.3. Il simulatore è rimasto loggato come allievo@.
- **Scelte di Tiziano sulle anteprime fase3b (17/12 sera) = PRIMO LAVORO DELLA FASE 6**: blocco guide di gruppo A
  (volti + puntini dei posti liberi); blocco esame A (viola coi volti); «La mia / Tutti» in Agenda A (schede alla Airbnb
  coi volti e sottolineatura). Le pill «I miei / Tutti» di Allievi (istr.-titolare e istruttore autonomo) vanno
  allineate alla stessa scelta A.
- **Fatto (17/12 22:45, fase 6 parte 1, scelte fase3b)**: `EventFaces` (`src/components/agenda/EventFaces.tsx`) nei
  blocchi di gruppo ed esame di settimana, giorno «Tutti» e giorno «La mia»; `FilterPills look="tabs"` (opzione
  `faces`) per «La mia · Tutti» dell'Agenda. Verificato su staging con andrea.romano (istr.-titolare): gruppo del
  18/12 nelle tre viste, schede nei due stati. Esame: nessun esame su staging, stesso componente (non visto con dati
  veri). Confronti in `/tmp/hiro-anteprime/titolare/fase6/finale/`. Le pill «I miei / Tutti» di Allievi NON sono
  ancora allineate: confluiscono nella fase 5b (feedback di Tiziano sotto), dove il filtro di Allievi si ridisegna.
- **Feedback di Tiziano sulla fase 5 (17/12 sera) = fase 5b, prima del resto della fase 6**: (1) via le sezioni
  «Guidano (con te) questa settimana», lista unica; (2) istruttore puro: solo allievi nella fase guide (niente
  patentati né solo teoria); (3) titolare e istr.-titolare vedono tutti con un filtro per stato «full Airbnb» →
  verificare gli stati reali in codice/API (backend eventuale alla chat web), poi anteprime 2-3 proposte in
  `/tmp/hiro-anteprime/titolare/fase5b/` e fermarsi.
- **Fatto (17/12 23:00, fase 5b, anteprime)**: stati verificati: `studentPhase` (AWAITING/TEORIA/PRATICA/PATENTATO) è
  su ogni allievo del bootstrap dell'agenda (`listDirectoryStudents`, tutti i ruoli) e in prod è coerente coi percorsi
  (222 percorsi conseguiti = PATENTATO): NIENTE backend. Anteprime in `/tmp/hiro-anteprime/titolare/fase5b/`
  (`1-lista-unica.png`, `2-filtro-fase.png`, sorgenti `src/`, generatore `gen5b.mjs` nello scratchpad): lista unica
  ordinata per prossima guida poi alfabetica; istruttore solo PRATICA; filtro A pill (preferita: «In guida · In
  teoria · Patentati · In attesa · Tutti», istr.-titolare con «I miei» in testa), B schede coi glifi, C foglio filtri.
  In attesa della scelta di Tiziano.
- **Fatto (17/12 23:05)**: fase 6 parte 1 APPROVATA da Tiziano. Allievi: lista unica per tutti i ruoli (prossima
  guida poi alfabetico), istruttore solo fase PRATICA (`StudentsTabStudent.phase`); tolti `weekIds`/`weekAllIds`.
  Agenda: «dicembre ⌄» = menu nativo SwiftUI al TOCCO (`@expo/ui` `Menu`, niente build: ExpoUI già nei binari, come
  `SFSymbol`), ripiego a mano su Android. «Quale allievo guida?» nel foglio scelta allievo per il titolare puro (non
  verificato a schermo: serve il login titolare). Verificati su staging con andrea.romano: menu, Giorno, lista Allievi.
- **Tiziano sul filtro Allievi**: non ha scelto; i filtri sono DUE (fase + «I miei / Tutti» dell'istr.-titolare) →
  ricerca vera su come Airbnb combina più filtri, catture in `/tmp/hiro-anteprime/titolare/fase5b/airbnb/`, 1-2
  combinazioni copiate, tavola Airbnb | Reglo per titolare e istr.-titolare, poi stop.
- **Fatto (17/12 23:20)**: tolte data/ora della prossima guida dalle righe di Allievi (Tiziano), lista in ordine
  alfabetico (02b473a). Ricerca Airbnb vera: catture in `/tmp/hiro-anteprime/titolare/fase5b/airbnb/` (newsroom 2025,
  release host 2024 «Messaggi» con «Host · Non letti · Fase del viaggio ⌄», airbnb.it da telefono: pill rapide + foglio
  «Filtri» con «Cancella tutto · Mostra oltre 1.000 alloggi»). Tavola `3-due-filtri-come-airbnb.png` (generatore
  `gen5c.mjs` nello scratchpad): A come Messaggi (una riga: «I miei» interruttore + «In guida ⌄» a tendina col menu
  nativo; titolare solo la tendina; partenza «In guida») PREFERITA; B come Esplora (schede «I miei · Tutti» coi volti +
  tondo filtri e foglio «Filtri»). In attesa della scelta.
- **Fatto (18/12 01:30, fase 5b)**: Tiziano ha scelto la B. Istr.-titolare: schede «I miei · Tutti» coi volti (stesso
  `FilterPills look="tabs"` dell'Agenda); titolare puro: niente schede; istruttore invariato. Tondo dei filtri → form
  sheet `notes/filters` (`Segmented look="outline"` trascinabile, «Cancella tutto», «Mostra N allievi»); parte da «In
  guida», puntino solo con un'altra fase, «Cancella tutto» → «In guida», scelta in `studentsFilterStore` (resta
  tornando sulla sezione). Provato su staging con andrea.romano e titolare@ (puro). Anche il foglio di scelta allievo
  della «Nuova guida» (`home/select-student`) ora dice «Quale allievo guida?» al titolare puro (verificato a schermo).
  Tavola anteprima | app in `/tmp/hiro-anteprime/titolare/fase5b/finale/B-anteprima-vs-app.png`. Il simulatore è ora
  loggato come titolare@. Una volta, alla prima apertura dei Filtri, la lista sotto è passata a «Tutti» da sola: non
  riprodotto in altri 3 tentativi (anche dopo reload).
- **Fatto (18/12 02:05, fase 6)**: menu dell'istruttore al TOCCO (`InstructorMenuTrigger` → `Menu` di SwiftUI con
  l'etichetta RN in `RNHostView`, ripiego `Link.Menu`): dalla testata di «Tutti» prima voce «Settimana» (ciò che faceva
  il tocco), dal nome nella settimana di un collega senza. Provato su staging da titolare@ (menu, «Settimana»,
  «Disponibilità»). Voce §2.16 «Menu nativi» nel design system (`AgendaTitleMenu` + `InstructorMenuTrigger`). Tavola
  `/tmp/hiro-anteprime/titolare/fase6/menu-istruttore/menu-istruttore-al-tocco.png`: IN ATTESA dell'ok (cambia il
  gesto: il tocco non apre più subito la settimana). Se no: `onPrimaryAction` = settimana, menu a pressione lunga.
  Da allineare dopo l'ok: la riga «Menu nativo su un elemento» del CLAUDE.md della repo (dice ancora pressione lunga).
- **Fatto (18/12 02:20, fase 6, tecnico)**:
  - **Foglio «gruppo» (cluster)**: era codice morto (`clusterDrawerAppts` non veniva mai riempito: nessun tocco lo
    apriva; i gruppi veri aprono il foglio guida di gruppo, già v2). Tolto: `NativePageSheet` con «N guide
    contemporanee», il suo stato e due stili orfani.
  - **Card fuori disponibilità, una casa sola**: già così dopo la fase 3 (una `RowCard` nell'Agenda, un foglio
    `home/out-of-availability`). Tolta la copia `today/out-of-availability` (riesportava lo stesso foglio, nessuno la apriva).
  - **Creazione a pressione lunga del titolare puro**: verificata su staging (titolare@): la bozza va nella colonna
    tenuta premuta, la barra dice di chi è («Ven 18 dic · M…», nome tagliato come prima); «Annulla», niente scritto.
- **Agenda senza profilo istruttore (APPROVATA da Tiziano 18/12, nel ramo)**: `EmptyMoment` a pagina bianca, clessidra
  3D, «Agenda non ancora pronta» + «Il tuo account non è collegato a un profilo istruttore. Chiedi alla tua autoscuola
  di collegarlo: poi qui trovi le tue guide.» (tavola `/tmp/hiro-anteprime/titolare/fase6/profilo-mancante/profilo-mancante.png`),
  identica all'anteprima, presa dal ref `refs/hiro/018-profilo-proposta-blob`. Tolti `Screen`, `Card` e gli stili
  `emptyState`/`emptyText` rimasti senza uso.
- **Menu al tocco**: Tiziano non l'ha bocciato, resta com'è (18/12). Bocciata invece la riga di servizio sotto i giorni
  («0 su 7 in guida adesso · oggi 3 guide · 5 h»): da togliere del tutto, per tutti i ruoli, senza sostituti.
  Principio: niente scritte di servizio non indispensabili.
- **Fatto (18/12, fase 6)**: riga di servizio tolta (1927cd9): via `SchoolStatusLine` e `todayModel` (cartella
  `ownerToday/`), nessun'altra riga simile sotto le strisce dei giorni (`WeeklyAgendaView` non ne ha).
- **Allievi: la B è BOCCIATA (Tiziano 18/12), si passa alla A «come Messaggi»**: una riga sola, istr.-titolare
  «I miei» pill-interruttore (`FilterToggle` in `Capsules.tsx`, accesa = i suoi, spenta = tutta la scuola, stesso
  `motion` delle due liste) + pill della fase «In guida ⌄» (`src/components/v2/FilterMenuPill.tsx`, `Menu` di
  SwiftUI al tocco: «Tutte le fasi», linea, In guida · In teoria · Patentati · In attesa; Android foglio delle
  opzioni); titolare puro solo la pill della fase; istruttore invariato. Tolti: schede coi volti in Allievi, tondo e
  foglio `notes/filters`, puntino, riga «N allievi in guida», `Segmented look="outline"` (tornato com'era prima di
  e01692c), `StudentsTabData.instructors`, il seme dello store. Restano: partenza «In guida», lista unica, niente
  data/ora a destra, istruttore puro solo fase guide, «Quale allievo guida?» nella Nuova guida.
- **Fatto (18/12, fase 6)**: Allievi A nel codice (b71bc58); spazio fra le pill e la prima riga come l'anteprima
  (`ownerPillsSlot`, 20 sotto).
- **Tiziano (18/12, arrabbiato): solo volto e nome**. Principio per TUTTA l'app: niente righe di stato o di servizio
  sotto nomi, titoli e intestazioni se non indispensabili. **Fatto** nell'Agenda (giorno, settimana, settimana di un
  collega; titolare e istr.-titolare): testate delle colonne senza «1 guida»/«Libero»/«Malattia»/«Ferie» (`headSub`
  tolto, `HEAD_H` 72 → 62); settimana di un collega senza «N guide in questa settimana» (`focusWeekLabel`,
  `gridAppointments`, `hd.focusSub` tolti); titolo del menu al tocco solo il nome (`instructorMenu(id)` senza `daySub`).
  La settimana e il giorno «La mia» non avevano altre righe del genere. Catture e tavole in
  `/tmp/hiro-anteprime/titolare/fase6/riga-e-allievi-a/` (`agenda-solo-nome.png`, `A-anteprima-vs-app.png`).
- **Incidente staging (18/12 ~10:41) — RIPRISTINATO 18/12 ~11:15 (via di Hiro)**: tre tocchi a punti finiti nel
  foglio «Altri istruttori» (salva a ogni tocco) della guida di gruppo `715f34d7-b822-4752-8571-488a5d9b4e00` (oggi
  15:00, di Andrea Romano) avevano aggiunto Istruttore Prova e Luca Ferrari. Stato di prima ricostruito: cattura delle
  10:41 (Giulia già spuntata, Luca no, mentre si salvava Istruttore Prova). Il 17/12 alle 09:55 il gruppo aveva 3 posti
  e 0 co-istruttori: posti 4 e Giulia li ha messi qualcun altro dopo (il foglio manda solo `coInstructorIds`, i posti
  non li tocca). Ripristino: tolte solo quelle due righe da `AutoscuolaGroupLessonInstructor` (transazione con controllo
  «esattamente 2»; backup in `reglo-mobile-worktrees/backup-staging-018/gruppo-715f34d7-coistruttori-prima-del-ripristino.csv`).
  Riletto: co-istruttori = Giulia Conti, posti 4, scheduled, principale e 2 allievi invariati. `updatedAt` resta
  09:41:10 (il valore di prima non si conosce). Avviso nel doc `group-lessons.md`. Da ora: catture prima di OGNI tocco.
- **Feedback di Tiziano sulle due tavole (18/12, nessuna approvata)**: (1) Agenda: avatar della settimana di un collega
  piatto, senza ombra, come Airbnb; via i puntini sotto i giorni (ovunque nella striscia); nomi degli istruttori più
  piccoli, più aria: riprogettare la fascia «striscia dei giorni + testate» misurando i calendari/date picker di
  Airbnb, 1-2 varianti affiancate al riferimento, niente codice. (2) Allievi A: «I miei» come interruttore non si
  capisce; proporre 2 modi chiari (pill a tendina «I miei ⌄» con menu nativo I miei / Tutta la scuola, oppure due
  pill «I miei» «Tutti»), con lo stato «tutti» leggibile a colpo d'occhio; anteprima statica titolare e
  istr.-titolare, niente codice.
- **Tiziano (18/12, dopo)**: valuta un menu NOSTRO uguale su iOS e Android al posto di quelli nativi (filtro, «dicembre
  ⌄», menu istruttore). Ricerca: nessuna cattura pubblica del menu «Fase del viaggio» aperto; documentato solo che il
  DLS di Airbnb ha ogni componente per iOS, Android e web. Oggi su Android i nostri tre menu sono tre cose diverse
  (`Modal` a mano, foglio delle opzioni con «Conferma», pressione lunga + foglio).
- **Fatto (18/12, anteprime)** in `/tmp/hiro-anteprime/titolare/fase6/fascia-e-filtro/`: `agenda-fascia.png` (rif. Airbnb,
  oggi, A «colonne ariose» preferita, B «in riga», settimana del collega con volto piatto) e `allievi-tutti.png`
  (rif. Airbnb, proposta 1 «I miei ⌄», proposta 2 «I miei» «Tutti» preferita, titolare, menu Reglo vs nativo su iOS e
  Android, pro e contro). Sorgenti: `tavola-agenda.html`, `tavola-allievi.html`.
- **Scelte di Tiziano (18/12)**: fascia A (campanella invariata), Allievi proposta 2, menu Reglo custom solo sulla
  fase degli Allievi («dicembre ⌄» e menu istruttore restano nativi).
- **Fatto (18/12)**: `02f5966` fascia A (striscia senza puntini 11/15 nel tondo 32, testate 74 con nome 12, filo solo
  sotto i nomi in «Tutti», volto piatto `Face` nella settimana del collega). `8e368e5` Allievi: pill «I miei»
  «Tutti» (`FilterPills align="inline" off="outline"`, aspetto/animazione PROVVISORI) + menu Reglo
  (`RegloMenu.tsx`), rifatto dopo «troppo poco smooth»: pre-montato, `measure` sul thread UI, 210/150 ms,
  scelta dopo la chiusura; verificato a 60 fps col bundle di produzione su iOS. Video e fotogrammi in
  `/tmp/hiro-anteprime/titolare/fase6/menu-reglo/`. Android NON provato (nessun emulatore acceso).
- **Fatto (18/12, pomeriggio)**: `4111a16` poi `e3102a5`: un filtro che ricarica una lista (fase, «I miei/Tutti»)
  rifà l'ingresso del primo caricamento con lo stesso codice (`Cascade` con chiave `loadRound`; `Cascade round`
  azzerata nel disegno, vale anche per «Posti liberi»). `575d7ff`: pill di filtro identiche ad Airbnb Messaggi
  (video di Tiziano in `/tmp/hiro-anteprime/pill-airbnb/`): 40, 16 ai lati, testo 13, distanza 8, #222 senza ombra,
  grigio #F0F0F0, curva a molla 520 ms; tolta la variante a contorno. App lasciata su Allievi con andrea.romano.
- **Prossimo passo**: giudizio di Tiziano su pill e ingresso; poi prova Android del menu Reglo. Dopo l'ok: codice; CLAUDE.md riga «Menu nativo su un
  elemento» (menu al tocco); `HIRO_FASE_FATTA: 6/8`. Il principio «niente righe sotto nomi e titoli» va poi portato
  nel resto dell'app (giro da proporre).
- **Decisioni di Tiziano (17/12)**: (1) barra dell'istr.-titolare: si toglie «Oggi», torna il «+» → fase 3, dopo la
  fase 2 (stessi file ma punti diversi: prima la 2, poi la 3). (2) account istr.-titolare temporaneo su staging: ok
  (fatto, vedi sopra). (3) Allievi vuoto: niente CTA, solo bello e coi testi giusti → fase 5.
- **Decisioni**: fix d'emergenza = togliere il «+» e non mostrare le etichette, perché le righe del «More» di sistema e
  la navigazione dentro di esso (react-native-screens) non erano verificabili in fretta; così nessuna voce finisce
  nel «More» e nessuna azione si perde.
- **File toccati**: `app/(tabs)/_layout.tsx`, `src/screens/IstruttoreHomeScreen.tsx` (fix d'emergenza e fase 2);
  `docs/features/agenda-istruttore.md`, `docs/features/giorno-della-scuola.md` (fase 2); questo piano. Fase 3:
  `app/(tabs)/_layout.tsx`, `app/(tabs)/today/{index,_layout}.tsx`, `src/utils/roles.ts`,
  `src/components/NotificationOverlay.tsx`, `src/components/schoolDay/{InstructorMenu.tsx (nuovo),SchoolDayColumns.tsx,
  types.ts,index.ts}`, `src/components/ownerToday/SchoolStatusLine.tsx` (nuovo), `src/components/booking/BookingForm.tsx`,
  `src/screens/{IstruttoreHomeScreen,TitolareHomeScreen}.tsx`; cancellati `OwnerTodayScreen`, `today/instructor`,
  `ownerTodayInstructorStore`, `ownerAgendaRequestStore`, `AgendaTodayCard`; doc `oggi-titolare.md`, `tab-bar.md`,
  `agenda-istruttore.md`, `giorno-della-scuola.md`, `INDEX.md`, `impact-map.md`. Fase 5:
  `src/screens/InstructorNotesScreen.tsx`, `src/hooks/queries/useStudentsTab.ts`, `docs/features/notes.md`,
  `docs/design-system.md` (§2.1, §3.3).
