# 013 — Skeleton ovunque, uguale ad Allievi

Richiesta di Tiziano (16/12/2026, via Hiro): lo skeleton di Allievi diventa un PRINCIPIO per tutta l'app,
istruttore e allievo. Ogni schermata o foglio che carica dati ha uno skeleton con la STESSA impalcatura della
schermata vera, che:
- compare subito (primo disegno), anche sopra i dati in cache finché la schermata non è a fuoco;
- sfuma in 200 ms verso i dati senza spostare niente (ossi alle stesse quote del contenuto vero);
- convive col montaggio pigro di ciò che non si vede;
- nessun fotogramma oltre 40 ms all'entrata.
Un sistema unico (quello di Allievi), niente skeleton a mano schermata per schermata.
Commit solo in locale. Schermate allievo: rotte `app/dev/*` / forzatura locale nota, tolta subito dopo, mai in commit.

## Il sistema (fase 1)

- `Cascade` diventa anche il regista dello skeleton: sa quando la schermata è pronta (dati + primo fotogramma +
  fuoco) e guida UNA dissolvenza (ossi 1→0, 200 ms) per tutti i blocchi.
- `CascadeItem bones={…}`: ogni blocco porta la sua forma. Se il contenuto vero c'è (cache) gli ossi stanno
  SOPRA di lui, stesse quote; se non c'è ancora, gli ossi stanno nel flusso al suo posto. Così l'impalcatura è
  per costruzione quella vera.
- Forme pronte che ricalcano i componenti v2 con le loro misure: righe con avatar 48 (`ListRow`/allievi),
  `RowCard` (riquadro 64), `ListSection` (righe impostazioni), `ProfileHeroCard`, titolo di sezione 18/24,
  volti 58 col nome, card grande, `StatBox`, `PickRow`.
- Allievi si rifà sopra il sistema (stesso risultato di oggi) come prova.

## Elenco delle schermate (inventario 16/12)

Legenda stato oggi: R = useReveal (riferimento), M = skeleton a mano, C = solo cascata, S = spinner, N = niente.
«store» = foglio riempito da chi lo apre: pieno al primo fotogramma, niente skeleton (fuori elenco).

### Istruttore
| Schermata | File | Oggi | Fase |
|---|---|---|---|
| Allievi | `InstructorNotesScreen` | R | 1 |
| Agenda (settimana/giorno) | `IstruttoreHomeScreen` → `WeeklyAgendaView`, `SchoolDayColumns` | R | 2 (verifica) |
| Oggi titolare | `OwnerTodayScreen` | M legacy | 2 |
| Road | `app/(tabs)/drive/index.tsx` | M | 2 |
| Tu | `MoreScreen` | M | 2 |
| Notifiche | `NotificationInboxScreen` | N | 2 |
| Dettaglio allievo | `StudentNotesDetailScreen` | M fuori cascata | 3 |
| Storico guide | `LessonHistorySheet` | M | 3 |
| Pagamenti / Pagellino / Tipi guida / Impostazioni allievo / Disponibilità allievo | `PaymentHistorySheet`, `StudentPagellinoSheet`, `LessonTypesSheet`, `StudentSettingsSheet`, `StudentAvailabilityStaffSheet` | C (store) | 3 (verifica) |
| Road allievo | `StudentRoadSheet` | M | 3 |
| Disponibilità | `InstructorAvailabilityScreen` + editor | M | 3 |
| Ore | `InstructorHoursScreen` | M | 3 |
| Veicoli | `VehiclesScreen` | M | 3 |
| Luoghi | `LocationsScreen` | M | 3 |
| Pagellino (scheda) | `EvaluationSheetScreen` | M | 3 |
| Aspetto agenda | `AppearanceSettingsScreen` | M | 3 |
| Impostazioni cluster | `ClusterSettingsScreen` | M | 3 |
| Avvia guida / punti critici / punto critico / percorso | `drive/avvia`, `RoadHotspotsMapScreen`, `RoadHotspotSheet`, `home/road-percorso` | M | 5 |
| Fogli con scelta da lista (esame, guida di gruppo, luogo, istruttore, co-istruttori, gestisci gruppo) | `PickRowsSkeleton` | M condiviso | 5 |
| Guida di gruppo | `home/group-lesson-detail` | M | 5 |
| Gestisci esame | `home/exam-manage` | N | 5 |

### Allievo
| Schermata | File | Oggi | Fase |
|---|---|---|---|
| Home pratica | `PracticeHome` | M | 4 |
| Home teoria | `AllievoTheoryHomeScreen` | M | 4 |
| Guide | `StudentGuideScreen` | M | 4 |
| Passaguida | `StudentSwapsScreen` | M | 4 |
| Tu | `SettingsScreen` | M | 4 |
| Dati / Documenti | `ProfileDataScreen`, `ProfileDocumentsScreen` | M | 4 |
| Disponibilità | `StudentAvailabilityScreen` | M | 4 |
| Le tue guide | `LessonsOverview` | M | 4 |
| Argomenti / Schede esame / Griglia | `TopicListScreen`, `ExamSchedeListScreen`, `SchedaGridScreen` | M | 5 |
| Inviti guida di gruppo | `GroupLessonInvitesScreen` | M | 5 |
| Offerta posto / Last minute | `SlotOfferSheet`, `LastMinuteSheet` | M | 5 |
| Guida fatta | `StudentDoneLessonSheet` | M | 5 |
| Quiz (tab nascosta) | `QuizHomeScreen`, `QuizChaptersScreen`, `QuizResultsScreen` | S | 5 |

Fuori: onboarding, iscrizione, fascicolo (hanno i loro skeleton a passi), guida live `app/road/*` (mappa a
tutto schermo), fogli «store» e form.

## Fasi

1. Sistema unico (`Cascade` regista + `CascadeItem bones` + forme) e Allievi rifatto sopra; principio nel design system.
2. Tab istruttore: Agenda (verifica), Oggi titolare, Road, Tu, Notifiche.
3. Dettaglio allievo e i suoi fogli; sottosezioni di Tu istruttore.
4. App allievo: Home, Guide, Passaguida, Tu e sottosezioni, Le tue guide.
5. Il resto (fogli con liste, Road secondari, teoria, quiz) + tavola finale HIRO_SHOT (skeleton | dati) ed elenco coperto.

Ultima voce, dopo la fase 5 (Tiziano 16/12/2026): la rotella all'avvio dell'app prima dell'Agenda
(splash/`AuthGate`). Si guarda solo dopo la fase 5.

## Stato

- **Fatto**: inventario (sopra).
  - Fase 1 (e28a146): `Cascade` regista dello skeleton (respiro + dissolvenza 200 ms unici, `useCascade`),
    `CascadeItem bones` (nel flusso senza contenuto, sopra col contenuto), forme `SkText`, `SkSectionTitle`,
    `SkFaces`, `SkRow`, `SkRows`, `SkCard`; Allievi rifatto sopra. Principio in `docs/design-system.md` §4.3 punto 3.
  - Fase 2: forme nuove `SkHero`, `SkListSection`, `SkThumbRow`, `SkThumbSection`, `SkActionCard`, `SkNoticeRow`,
    `SkListCard`, `SkCard top`. Tu (hero + quattro sezioni, via gli ossi a mano dentro le righe), Road (card +
    punti critici + ultime guide, via lo skeleton a mano e il cambio di key «load»), Notifiche (titoli e righe con
    gli ossi; prima della lettura da SecureStore uno skeleton di un giorno al posto di «Nessuna notifica» che
    lampeggiava), Oggi titolare (via `SkeletonBlock` e `entering`; margini spostati sul blocco), Agenda: verifica
    fatta, la griglia (`useReveal`) è già pronta dalla cache al primo disegno; la card «fuori disponibilità» ora ha
    i suoi ossi e i dati da `useQuery` in cache persistita (prima `useState` + fetch: arrivava dopo e spingeva giù
    la griglia, misurato). Misure: Tu, Road, Notifiche 0 fotogrammi oltre 40 ms, ossi alle stesse quote del
    contenuto (righe di Tu 323/368/413/458 contro 324/369/413/458). Tavole in `/tmp/hiro-anteprime/skeleton-013/tavole/`.
  - Fase 3: forme nuove (vedi design-system §4.3), `CascadeItem` con struttura fissa quando ha `bones` (la
    miniatura Road lampeggiava per il rimontaggio a fine dissolvenza; `bones={null}` per i blocchi filtrati).
    Dettaglio allievo (Cascade su tutto il foglio, riga sotto il nome che tiene il posto, sezioni basse montate
    500 ms dopo i dati), `LessonHistorySheet`, `StudentRoadSheet`; sottosezioni di Tu: Veicoli, Ore (Cascade con
    `key={period}`), Luoghi, Pagellino, Aspetto agenda, Impostazioni cluster, Disponibilità (via gli skeleton a
    mano, `TotalLine` vuota sotto gli ossi del totale) e Pubblicazione (`key={weekStart}`). Misure: dettaglio
    allievo 50/53 ms (prima 100/88), Road allievo 0, Il mio gruppo 0, Disponibilità un fotogramma da 40 ms.
  - Card condizionali in cima (richiesta di Tiziano 16/12): `GrowIn` (crescita 250 ms dell'altezza, card in
    dissolvenza, niente skeleton) su Agenda (fuori disponibilità + avviso d'errore), Oggi titolare (corretto anche
    un commento fuori dalle graffe che era testo nel JSX), Allievi (prossimo esame), Home teoria e Home in attesa
    (fascicolo). Griglia Agenda: `setListH` solo a misura ferma. Misura video: crescita 7,66→8,16 s senza
    fotogrammi oltre 40 ms; tavola `tavole/6-card-agenda.png`. Non messe: Home pratica (la card protagonista c'è
    sempre, cambia tipo), Scambi (dentro il suo skeleton), tab Road (la card cambia, non compare).
  - Foglio «Entri in modalità Road?»: via le tre righe e il filo, altezza adattiva (`tavole/7-road-invite.png`).
  - Ritocco foglio «Entri in modalità Road?» (Tiziano 16/12, prima della fase 4): misurato contro il foglio Airbnb
    con la casetta (video `notte-1612/airbnb-flusso.mp4` a 83,5 s). Titolo non troppo grande (il nostro 29 pt di
    lettere alte contro 32,5 di Airbnb), moto piccola (67 visibili: riquadro dell'auto 112×91 su un'immagine quadrata):
    moto 102×102, auto 97×79, `artGap` per immagine → icona visibile ~75, 26 dal titolo (rapporto di Airbnb).
    Bug dell'altezza: il foglio si apriva con la riga del giro in skeleton che poi spariva (giro senza tappe);
    ora `RoadController` aspetta `waitLessonPlan` (tetto 3 s) e il foglio fissa la riga al primo fotogramma.
    Video: la cima del foglio si ferma a 328 pt e non si muove più. Tavola `tavole/9-road-invite-airbnb.png`.
  - Fase 4, parte 1 (codice, typecheck pulito, NON ancora provata sul simulatore): Home pratica (card protagonista
    + fila «Prossime guide»), Home teoria (`pending` sui dati del quiz: card e «I tuoi numeri» con gli ossi),
    Guide (una `Cascade` per pill, «Fatte» e «In programma»), Passaguida (una `Cascade` per pill), Tu allievo
    (come Tu istruttore, via gli ossi dentro le righe), I tuoi dati, Documenti, Disponibilità (picker dalla cache
    al primo fotogramma, ossi sopra), Le tue guide. Tolti tutti gli skeleton a mano (`HomeSkeleton`,
    `GuideSkeleton`, `PrendiSkeleton`, `CediSkeleton`, ossi in `SettingsScreen`).
  - Fase 4, parte 2 (verifica col video da allievo `allievo@reglo.it` su staging, 16/12): Home pratica, Guide
    (Fatte e In programma), Tu, Disponibilità, Le tue guide, I tuoi dati. Corretti: Home (tolta la fila «Prossime
    guide» d'ufficio senza dati: compariva e spariva per chi non ha altre guide), Le tue guide (lista e vuoto
    entravano con `entering` a fine salita del foglio, 650 ms: ora `CascadeItem` unico con gli ossi, `entering`
    solo ai cambi di filtro), Guide (gli ossi erano un blocco a parte che si smontava di colpo e il contenuto
    entrava con `entering`: ora una `Cascade` attorno alla lista, intestazione con i suoi ossi, righe a cascata).
    Misure: Tu ossi/righe 295/331/369/405 contro 295/332/370/407; Home ossi e card 106→231 contro 106→232;
    Disponibilità picker dalla cache al primo fotogramma; pill di Guide incrociate in 120 ms.
    Non provati (spenti per questo allievo): Passaguida (scambi spenti), Home teoria (allievo di pratica),
    Documenti. I tuoi dati: con il fascicolo spento il server non manda dati e la nota sale a fine dissolvenza
    (caso irraggiungibile dall'app: la riga c'è solo col fascicolo acceso). Tavole in `tav4/`.
- **Stallo preesistente**: le pagine spinte (`PushPage`) restano ferme 155–190 ms prima della spinta (montaggio
  della pagina, c'era già prima di questo piano): da guardare a parte.
- **Catture forzate saltate** per Veicoli, Luoghi, Pagellino, Aspetto agenda: il foglio Road si riapriva da solo.
- **In corso**: fase 4 CHIUSA (fde1eae, HIRO_FASE_FATTA 4/5) e approvata da Tiziano (16/12). Fatto anche (720a77c):
  in «Le tue guide» la pill «Programmate» è diventata «Future» e la riga sotto il titolo cambia sul posto con
  `SwapText` (`src/components/v2/SwapText.tsx`): dissolvenza incrociata vera (uscita 220 ms che sale di 5 pt,
  entrata 230 ms da 5 pt sotto, curva 0.4/0/0.2/1, il nuovo parte nello stesso istante), altezza fissa; il cambio
  del testo è rimandato di due fotogrammi perché nello stesso commit si monta la lista e l'animazione perdeva i
  primi fotogrammi (misurato: metà dissolvenza in 22 ms); `.delay()` sul Keyframe faceva comparire il testo di
  colpo (il ritardo sta nel keyframe). Sequenza `skeleton-013/tavole/12-swaptext-incrocio.png`.
  Tavola `skeleton-013/tavole/11-le-tue-guide-future-swap.png`.
  Capsula «Prenota una guida»: «+» al posto della lente (78cc0e3, `PlusGlyph`: stesso tratto 32/512 e stesso
  ingombro della lente Ionicons) in Home e nella capsula che diventa il pannello (questa vista solo nel codice:
  la rotta di prova apre un avviso, non il pannello).
  SwapText approvato da Tiziano (16/12).
  Stati vuoti IMPLEMENTATI (16/12, scelta di Tiziano: Home = proposta 1 di `home2.png`, Guide = A senza bottone
  di `guide2.png`): `EmptyMoment` + `SkEmptyMoment` + `useBonesShape` in `src/components/v2`; Home `book` = capsula
  in cima, volante 132 sotto, titolo, riga, «Le tue ultime guide» in righe (`DoneRow`), poi i suggerimenti; Guide =
  leva 150 in «Fatte» e «In programma». Regole scritte in design-system §0 (auto con la «L» mai negli stati vuoti)
  e §3.4bis (capsula ferma; momento grande con azione solo nelle tab senza capsula). Leva ri-esportata a 365 × 525
  @3x dall'originale Gemini 2048 (`~/Downloads/Gemini_Generated_Image_tap4nm…`, `warm.tsx` w/h aggiornati).
  Il volante scuro `vita/volante` NON ha un originale grande sul Mac (max 192 px @3x): resta 192, da decidere
  (rigenerare su Gemini o ingrandire con l'AI). Confronto tavola/app: `/tmp/hiro-anteprime/home-vuota/confronto.png`.
  Codice morto con l'auto: `HomeSections` `EmptyLessonCard`/`BookPrimaryCard` non usati da nessuno.
  Home «non può prenotare» IMPLEMENTATA (16/12, scelta di Tiziano: proposta 1 con l'eccezione per app spenta /
  solo eccezioni; regole in design-system §3.4bis e `docs/features/student-booking-exceptions.md`): `homeModel`
  `stop`/`none`, `entry.off`/null, `EmptyMoment action`, `SkEmptyMoment button`; confronti
  `/tmp/hiro-anteprime/home-noprenota/conf-1..4.png`. Ombra delle card suggerimento non più tagliata (anche Home teoria).
  Fase 5 (16/12, in autonomia per richiesta di Tiziano): `PickList` + `SkPickRow` (Luogo, Istruttore, Altri
  istruttori), `Cascade round` (lo skeleton riparte quando la lista si ricarica sul posto), «Posti liberi»
  (`SkPickDay`, round sulla durata), Nuovo esame e Guida di gruppo nuova (ossi del modulo: `SkDetailRows toggle`,
  `SkField`, `SkSegmented`), Guida di gruppo istruttore (`SkInfoPair`), Con chi guidi? (gruppi coi loro ossi,
  `SkThumbRow round`), foglio 2 dell'avvio Road, Punti critici (mappa, `round` sul periodo), Punto critico,
  Percorso (un albero solo per skeleton e dati), Guida di gruppo allievo, Inviti (`SkInvite`), Offerta posto
  (`SkOfferMoment`, round su «Riprova»), Guida fatta allievo (mappa e `SkStatRow`). Gestisci esame: dati dallo
  store, niente da caricare. Teoria e quiz (Argomenti, Schede esame, Griglia, Quiz) NON fatti qui: si rifanno da
  zero nel piano 014 con lo skeleton direttamente sulle schermate nuove. Catturati sul simulatore: Con chi guidi?,
  Punti critici (+ Punto critico coi dati); gli altri solo typecheck. Tavola `/tmp/hiro-anteprime/fase5/tavola-fase5.png`.
  Restano a mano (fuori inventario, da fare in un giro dopo): `AbsencesSection`, `vehicle-form`, `InstructorLinkScreen`,
  `BookingSearchPanel`, `RoadPlanCard`, un osso nel dettaglio allievo.
- **Prossimo passo**: piano 014 (Teoria e Quiz da zero), poi rotella all'avvio e codice quiz in «Tu».
- **Catture da allievo**: login `allievo@reglo.it` (riga 24 di `reglo/docs/STAGING.md`, istruttore riga 23) con la
  rotta `dev/auth?s=login` (nel form sheet Maestro non vede gli id); password con `xcrun simctl pbcopy` + pressione
  lunga sul campo + «Paste» a coordinate (14%,37%), appunti svuotati subito; MAI `maestro -e PASS=…` (finisce in chiaro
  in `maestro.log`). Dopo l'invio: `simctl terminate` + `launch` (il reload Metro riprende il link `dev/…`). I link
  diretti a `/settings/…` rendono la pagina radice della pila Profilo: si esce solo rilanciando l'app. Script:
  `skeleton-013/meas.sh` (tocco + striscia), `link.sh`, `burst.py`, `capture.sh` (tavole ossi/dati).
- **Come si applica a una schermata**: `<Cascade fast={!loading} pending={loading || !primoFotogramma}>`, ogni
  blocco `<CascadeItem index bones={<SkX …/>}>`; righe di lista: `bones={<SkRow i={i}/>}` sulla riga + un
  `<CascadeItem bones={<SkRows n/>}/>` senza figli finché le righe non ci sono; card da cache:
  `bones={<SkCard h="100%"/>}` col margine della card sul `CascadeItem` (o `SkCard top`); blocco che può mancare:
  decidere dalla cache, e i suoi dati in una query persistita. Forme mancanti si aggiungono in `Skeleton.tsx` con
  le misure del componente vero, mai nella schermata. Gli skeleton a mano vecchi si tolgono.
- **Misura**: `/tmp/hiro-anteprime/skeleton-013/entra.sh <tab> <nome> [reload]` (video, tocco Maestro, tre
  fotogrammi 200/350/600 ms e salti oltre 40 ms; `CROP=crop=…` per un'altra zona). Il vecchio `pill2/measure.py`
  cercava il fotogramma prima di aprire il video (salto al fotogramma chiave: immagini sbagliate); la copia in
  `skeleton-013/` cerca dopo. Ossi fermi per le catture: forzatura locale `pending = true` in `Cascade` (mai in commit).
- **Non provato sul simulatore**: Oggi titolare (l'account del simulatore è istruttore: niente tab Oggi), solo typecheck.
  Avvio dell'app: prima dell'Agenda c'è ancora una rotella (splash/AuthGate), fuori da questo piano: da segnalare.
- **Note**: `StudentNotesDetailScreen`, `useStaffSettings` (Tu istruttore), teoria/quiz, inviti, offerta posto
  non hanno cache (useState + fetch): lo skeleton c'è a ogni apertura. Schermate allievo: rotte `app/dev/*` (fuori
  dai commit; `dev/guide` ha `slow=1`), login allievo = uscire dalla sessione di Tiziano → chiedere prima.
- **Decisioni**: il sistema sta in `Cascade` perché quasi tutte le schermate v2 la usano già e conosce già
  dati e fuoco; gli ossi dentro il blocco = stesse quote per costruzione. Fase 2: le card bianche hanno negli ossi
  una cornice tenue al posto dell'ombra (l'impalcatura si legge, niente ombra che compare e sparisce); le schermate
  clay (Oggi titolare) prendono solo il sistema di skeleton, non il ridisegno v2 (quello vuole anteprime).
- **File toccati**: `src/components/v2/reveal.tsx`, `src/components/v2/Skeleton.tsx`, `src/components/v2/index.ts`,
  `src/components/v2/ProfileHeroCard.tsx` (`HERO_WHO_W`), `src/screens/InstructorNotesScreen.tsx`,
  `src/screens/MoreScreen.tsx`, `src/screens/NotificationInboxScreen.tsx`, `src/screens/OwnerTodayScreen.tsx`,
  `src/screens/IstruttoreHomeScreen.tsx`, `app/(tabs)/drive/index.tsx`, `docs/design-system.md`,
  `docs/features/oggi-titolare.md`; fase 3: `src/components/v2/GrowIn.tsx`, `src/components/WeeklyAgendaView.tsx`,
  `app/(tabs)/home/road-invite.tsx`, `src/screens/StudentNotesDetailScreen.tsx`, `LessonHistorySheet.tsx`,
  `StudentRoadSheet.tsx`, `AllievoTheoryHomeScreen.tsx`, `AllievoAwaitingScreen.tsx`, `VehiclesScreen.tsx`,
  `InstructorHoursScreen.tsx`, `LocationsScreen.tsx`, `EvaluationSheetScreen.tsx`, `AppearanceSettingsScreen.tsx`,
  `ClusterSettingsScreen.tsx`, `DefaultAvailabilityEditor.tsx`, `PublicationModeEditor.tsx`; ritocco Road: `src/road/planStore.ts`, `src/road/RoadController.tsx`, `src/components/v2/Evaluation.tsx`; fase 4: `allievoHome/PracticeHome.tsx`, `AllievoTheoryHomeScreen.tsx`, `StudentGuideScreen.tsx`, `StudentSwapsScreen.tsx`, `SettingsScreen.tsx`, `profile/ProfileDataScreen.tsx`, `profile/ProfileDocumentsScreen.tsx`, `StudentAvailabilityScreen.tsx`, `components/LessonsOverview.tsx`.
