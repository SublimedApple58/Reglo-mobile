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
4. **Foglio istruttore** (`today/instructor`) in v2 (`FormSheet look="v2"`, righe dettaglio senza card, CTA nera 48,
   nome intero) e verifica dei suoi rami (disponibilità, eccezioni, assenze, malattia).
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
- **In corso**: niente, fase 2 finita, aspetto il via per la fase 3.
- **Prossimo passo**: fase 3 (barra dell'istr.-titolare senza «Oggi», «+» in barra, contenuti utili di «Oggi» nella
  vista di oggi dell'Agenda): prima anteprime di dove finisce ogni pezzo di «Oggi» + catture di oggi con la X.
- **Decisioni di Tiziano (17/12)**: (1) barra dell'istr.-titolare: si toglie «Oggi», torna il «+» → fase 3, dopo la
  fase 2 (stessi file ma punti diversi: prima la 2, poi la 3). (2) account istr.-titolare temporaneo su staging: ok
  (fatto, vedi sopra). (3) Allievi vuoto: niente CTA, solo bello e coi testi giusti → fase 5.
- **Decisioni**: fix d'emergenza = togliere il «+» e non mostrare le etichette, perché le righe del «More» di sistema e
  la navigazione dentro di esso (react-native-screens) non erano verificabili in fretta; così nessuna voce finisce
  nel «More» e nessuna azione si perde.
- **File toccati**: `app/(tabs)/_layout.tsx`, `src/screens/IstruttoreHomeScreen.tsx` (fix d'emergenza e fase 2);
  `docs/features/agenda-istruttore.md`, `docs/features/giorno-della-scuola.md` (fase 2); questo piano.
