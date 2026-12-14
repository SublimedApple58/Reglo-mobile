# 006 — App istruttore: via i residui clay, campi di testo e tastiera nei fogli

Branch `feat/ui-v2-maplibre` (worktree `reglo-mobile-worktrees/ui-v2-maplibre`). Correzioni di Tiziano del 14/12/2026
dopo la prova dell'app istruttore sul suo iPhone (istruttore@reglo.it, staging). Catture in
`~/Developer/hiro/data/uploads/2026-12-14/*-foto-1797239986-{1..5}.jpg` (copie ridotte in `/tmp/hiro-anteprime/005/istr/`).

## Obiettivo

1. **Principio**: nell'app istruttore nessun foglio o componente resta in stile clay/3D. Tutto segue le regole v2
   di `docs/design-system.md` (Airbnb 1:1): titolo del foglio centrato, X nera nuda, CTA nera `#222` piatta con
   raggio 12, secondari in grigio pieno, selezioni come Airbnb, niente card fluttuanti, al massimo 2 righe accanto a
   un'icona 3D, foglio ad altezza adattiva. Esempi segnalati: «Guide fuori disponibilità» (foto 2), «Entri in
   modalità Road?» (foto 3), checkbox clay col bordo grigio spesso (foto 4). Il lavoro si fa ricorsivamente: agenda,
   fogli, Road, disponibilità, Tu e sottosezioni.
2. **Bug della tastiera** (foto 5): nel foglio nuovo luogo (`app/(tabs)/more/location-form.tsx`) il campo attivo
   sparisce quando compare la tastiera. Deve restare visibile sopra la tastiera in un form sheet nativo che scorre,
   senza ScrollView interne. Lo stesso va controllato in tutti gli altri fogli con campi.
3. **Campi di testo** (foto 1): il bordo nero di focus deve avere lo stesso raggio del campo e il testo non deve
   essere tagliato in basso. Altezza, padding e line-height vanno presi da Airbnb. Va verificato su tutti i campi
   dell'app.

## Fasi

1. **Campi di testo e tastiera** — `TextField`/`FieldGroup` v2 (raggio del focus, altezza, line-height); bug del
   foglio luogo; giro su tutti i fogli con campi.
2. **Inventario e fogli istruttore** — elenco completo di schermate, fogli e componenti clay raggiungibili
   dall'istruttore. Si portano a v2 agenda e i suoi fogli (fuori disponibilità, scambi, presenza, inviti Road,
   checkbox).
3. **Road, disponibilità, Tu** — il resto dell'inventario: Road (avvio, gruppo, piano, esame), disponibilità,
   veicoli, note, aspetto, luoghi, impostazioni.
4. **Verifica e build** — catture sul simulatore, confronto con Airbnb, righe HIRO_SHOT con ritagli in
   `/tmp/hiro-anteprime/005/`, aggiornamento di doc/design-system, una sola build Release sull'iPhone di Tiziano
   (staging), elenco delle modifiche.

## Stato

- **Fatto**:
  - ritocco «Prenota guida» del piano 005 (f21036f); ricognizione; piano.
  - **fase 1**: campi a una riga senza lineHeight (`V2_INPUT_LINE` in `TextField`, usato anche da `PhoneField`; ora
    il testo non è più tagliato) e filo nero del campo acceso nel `FieldGroup` con gli angoli della cornice (Accedi).
    `TimePickerSheet` (ora esatta) senza lineHeight. Tastiera nei fogli iOS: il `FormSheet` non usa più
    `automaticallyAdjustKeyboardInsets`, il foglio nativo sale da solo, il tetto si accorcia della tastiera e lo
    scroll porta in vista il campo attivo. «Nuovo luogo» ha il titolo centrato nella testata. Provati sul
    simulatore: Accedi (email e password), Nuovo luogo (nome, poi posizione precisa e indirizzo) e un foglio lungo di
    9 campi (rotte di prova locali `app/dev/luogo|luoghi|lungo.tsx`, mai in commit). Gli altri fogli con campi
    passano tutti da `FormSheet`; `LocationPickerSheet` e `SearchableSelect` non li usa nessuno.
  - **fase 2** (agenda e fogli): «Guide fuori disponibilità» (blocchi con filo al posto delle card, Cancella grigia /
    Mantieni nera alte 40), «Entri in modalità Road?» singola e di gruppo (niente card né sottotitolo, icona 3D con 2
    righe accanto, il resto sotto in grigio, CTA v2), «Prima di partire» (righe di dettaglio senza card),
    «Dove guidate oggi?» e «Chi c'è?» (`PickRow` con cerchio / casella, volti `Face`), riga del giro `RoadPlanRow` e
    `RoadPlanLine` solo v2 (anche errore e skeleton), selettore di opzioni sempre v2 (`OptionsPickerSheet` → V2, ricerca
    anche con `select-options-long`), casella `Checkbox` senza filo grigio attorno al nero, campanella e orologio
    della testata solo v2, `ClayNavBar look="v2"` con ricerca e «indietro» v2 (Allievi), via `PresenceSwitch` clay
    (non usato), via import clay inutile in `IstruttoreHomeScreen`. Provati sul simulatore con la rotta di prova
    locale `app/dev/istr.tsx` (dati finti, nessuna azione toccata; catture in `/tmp/hiro-anteprime/006/f2/`).
  - piano 005: testata del pannello «Prenota una guida» vuota, solo la X (commit a parte 345ad1e).
  - campi (richiesta di Tiziano, commit a parte 8923f5a): filo nero di focus in dissolvenza 180 ms (entrata,
    uscita, passaggio Email → Password) e angoli del `FieldGroup` senza il rettangolino grigio (`FieldChrome`:
    cornice e filo come strati a parte, un raggio solo per bordo). Verificato sul simulatore con video (fotogrammi
    ogni 16,7 ms) su Accedi e sulla rotta locale `app/dev/campi.tsx` (gruppo, singolo, errore, uscita dal campo).
  - **fase 3** (Road, disponibilità, Tu): tab Road con `ClayNavBar look="v2"`; fogli di Road senza sottotitolo
    in testata (riepilogo singolo e di gruppo, «Guida finita», «Segnala», «Chi guida adesso?», «Prova un percorso
    d'esame», «Il gruppo», piazzale, resoconto: le righe scendono nel contenuto in grigio); `GroupSummary`,
    `ExamSaved`, `RoadMarkersSheet`/`RoadMarkerRow` solo v2 (la correzione si apre toccando la riga, «⋯» tolto);
    `ExamCta` piatta; guida in corso solo stile (palette `DAY` v2, Figtree, ombre `V2_SHADOW.float`, bottoni del
    punto critico raggio 12); `GroupParts` v2 (`GroupWhoRow`/`GroupAvatarStack` con `Face`); via le parti clay
    morte (`RoadLessonCard`, righe di `avvioParts`, `RoadTabParts` tranne `trackRegion`, `GroupRow/Check/Tally`).
    Disponibilità: «Malattia/Ferie» senza sottotitolo (lo dicevano già le righe). Tu: «Profilo istruttore
    mancante» con `EmptyState`, `MaintenanceScreen` v2. Controllo dei tipi pulito, bundle iOS di Metro ok.
    Fogli di Road NON visti sul simulatore (servirebbe seminare `roadStore` in fase «riepilogo», che porta
    tutta l'app nello stack di Road): catture in fase 4.
- **In corso** (14/12, punto 4 della coda): Disponibilità fatta nel codice, NON ancora vista sul simulatore
  (alle 11:38 il simulatore era in uso da Tiziano: «Con chi guidi?» aperto, guida in bozza alle 17:00; niente
  catture senza il suo via). `DefaultAvailabilityEditor`: con la cache si parte coi dati (nessun fotogramma di
  skeleton); senza cache impalcatura (totale, binari, righe) e poi `Cascade`/`CascadeItem` (280 ms, 0,95 → 1,
  50 ms); barre `StripFill` che crescono (scala verticale + opacità, 40 ms fra i giorni). `InstructorAvailabilityScreen`:
  attesa della modalità con la STESSA impalcatura (`AvailabilitySkeleton`), via gli `entering` (layout animation),
  assenze in `FadeInView`. Non committato. Inventario delle altre schermate istruttore (script
  `scratchpad/loadscan.py`): senza cascata `drive/index` (tab Road), `more/vehicles`, `more/appearance`,
  `notes/cluster-settings`, `home/lesson-detail`, `group-lesson-detail`, `manage-group-lesson`, `done-lesson`,
  `exam-manage`, `create-exam`, `create-group-lesson`, `drive/avvia*`, `appena-finita`; da verificare una per una.
  Disponibilità committata (1025319). Poi, nel codice e non ancora viste: «Veicoli» (nuova query persistita
  `useVehicles`, righe a cascata), «Aspetto agenda» (cascata a 4 blocchi, cache già persistita), «Il mio gruppo»
  (`ClusterSettingsScreen`: cache di `useInstructorSettings` applicata prima del primo disegno, descrizioni in
  dissolvenza). `home/lesson-detail` e `done-lesson` sono dell'allievo: fuori. Restano: tab Road, guida di gruppo
  (dettaglio e gestione), gestione esame, crea esame / guida di gruppo, avvio di Road, «Guida finita».
  Fatto anche (commit a parte): `useCachedFetch` (impostazioni e veicoli dalla cache se freschi) in «Crea esame»,
  «Crea guida di gruppo» e nel «+» della gestione esame (prima: rete al tocco); «Con chi guidi?» (avvio di Road)
  con i gruppi di allievi a cascata al posto dello scheletro. Già a posto e lasciati: tab Road (store in memoria,
  scheletro e dissolvenze), guida di gruppo dettaglio/gestione (scheletro + `contentKey`), avvio 2–3, «Guida finita»
  (nessun caricamento). TUTTO da vedere sul simulatore col via di Tiziano, insieme alle correzioni a–c.
- **Fatto il 14/12 (fuori fase)**: build Release (005 + 006 fasi 1–3 + focus dei campi) installata sull'iPhone 12 di
  Tiziano su staging; correzione delle segnalazioni di Road verificata (si apre toccando la riga con «›», in
  `RoadMarkersSheet`, `road-percorso`, riepilogo, resoconto). Icone nuove (commit a parte): banco = `vita/esame`,
  tre persone = `icons3d-ai/persone`, scontorno con la maschera di Vision di Apple, bordo ristretto e colore
  dell'interno sul filo (niente alone), ombra morbida rifatta, 96 pt; lavoro in `/tmp/hiro-anteprime/006/icone/`.
  Vanno nella build successiva.
- **Prossimo passo**: i due bug dell'Agenda qui sotto, poi fase 4. Era: icone 3D nuove dal
  Desktop («icona esami.jpg» = banco col computer, «icona allievi o guida di gruppo.jpg» = tre persone; COPIARLE,
  mai spostarle o cancellarle), PNG trasparenti senza alone con l'ombra morbida; il banco sostituisce l'icona
  dell'esame ovunque (allievo e istruttore), le tre persone diventano l'unica icona per guide di gruppo e allievi
  (un concetto = una icona); solo come miniatura di riga-card o grandi a tutta pagina; elenco dei punti. Poi fase 4
  (catture, HIRO_SHOT, build Release sull'iPhone, elenco). Da guardare a vista: i
  fogli di Road della fase 3 (riepilogo, gruppo, esame, segnalazioni, piazzale, resoconto, segnala), la tab Road,
  la barra Allievi in ricerca, «Malattia», manutenzione. Prima: fase 3 fatta — Road (`app/(tabs)/drive/index.tsx` con `ClayNavBar` clay, `src/components/road/*`:
  `GroupSummary`, `GroupParts` (`GroupRow` clay), `ExamSaved`, `ExamLive`, `RoadTabParts`, `RoadLessonCard`,
  `RoadHotspotCard`, `RoadGuideOverlay` solo stile, `src/road/avvioParts.tsx`, `RoadMarkersSheet`), disponibilità
  (`InstructorAvailabilityScreen`, `PublicationModeEditor`, `more/availability-mode`), Tu (`InstructorVehiclesScreen`,
  `AppearanceSettingsScreen`, `MaintenanceScreen`, `more/*`). Da verificare a vista: la barra Allievi in ricerca
  (serve il login istruttore).
- **In coda per la fase 4, dopo le icone** (segnalazioni di Tiziano del 14/12, Agenda istruttore). Punti 1–3 FATTI il
  14/12 (menu ritagliato dal raggio, pallino dentro la colonna in Giorno e Settimana, token `V2_SHADOW.fab`); 4 e 5 da fare:
  1. Menu Giorno/Settimana sotto il titolo del mese: la riga evidenziata «Giorno» ha gli angoli dritti e sborda
     dagli angoli tondi del menu. L'evidenziazione va ritagliata dentro il raggio del menu (overflow hidden o
     stesso raggio sulle righe estreme), come i menu nativi iOS. Cattura:
     `/tmp/hiro-anteprime/006/segnalazioni/menu-vista.png`. Vale per TUTTI i menu a tendina.
  2. Linea dell'ora corrente: il pallino a sinistra è tagliato a metà dal bordo della colonna. Deve vedersi
     intero (niente clip: spostalo o lascia spazio). Cattura: `/tmp/hiro-anteprime/006/segnalazioni/pallino-ora.png`.
     Vale anche per la vista Settimana.
  3. Pulsante flottante «+ Nuovo» dell'Agenda istruttore: sembra schiacciato sulla griglia. Gli serve una sua ombra
     morbida da pulsante flottante, come quelli di Airbnb («Mappa» sopra la lista): corta, diffusa e leggera, senza
     bordo né volume finto. La stessa ombra va a TUTTI i pulsanti flottanti dell'app, come token unico in
     `src/theme/v2.ts` (§1.5 del design system). Cattura: `/tmp/hiro-anteprime/006/segnalazioni/nuovo-ombra.png`.
  4. Disponibilità istruttore: i dati compaiono di botto, senza skeleton e senza transizione. Serve subito
     l'impalcatura (titolo, riga delle ore, barre dei 7 giorni e righe «Ogni settimana» come skeleton sobri v2);
     poi i dati entrano a cascata come Airbnb (dissolvenza 250–300 ms, da circa 0,95 a 1, sfalsati 40–60 ms) e le
     barre crescono morbide. Se i dati sono già in cache, il ritorno è istantaneo, senza skeleton. Niente cambi di
     scatto né rotelle. Lo stesso principio va a TUTTE le schermate dell'app istruttore che caricano dati, con
     l'elenco dei punti da dare a Tiziano. Cattura: `/tmp/hiro-anteprime/006/segnalazioni/disponibilita.png`.
  5. App ALLIEVO, «Prenota una guida» (piano 005): il passaggio dal pannello con giorno e durata alla lista
     degli orari liberi è di botto. Va fatto come Airbnb dalla ricerca ai risultati: il pannello si richiude con la
     stessa molla nella capsula in alto («gio 24 dic · 60 min»); poi la lista entra a cascata (skeleton subito se gli
     orari non sono ancora arrivati, righe in dissolvenza 250–300 ms da 0,95 a 1, sfalsate 40–60 ms). Tornando
     indietro, il percorso inverso. Niente cambi di scatto. Cattura: `/tmp/hiro-anteprime/006/segnalazioni/prenota-orari.jpg`.
     FATTO nel codice (commit a parte, da vedere sul simulatore): `BookingSearchPanel` con `mode`
     search/toResults/results/toSearch e `morph` (CLOSE_SPRING all'andata, OPEN_SPRING al ritorno); `MorphCapsule`
     va dalla pila alla capsula della testata, la ricerca resta montata sotto (`SearchLayer`); orari con `Enter`
     (0,95→1, 280 ms, 50 ms sfalsati) e `SlotsSkeleton` finché non arrivano; indietro: righe fuori 160 ms, poi la
     capsula si riapre. Ricerca fallita o non partita → percorso inverso da sé.
  6. Agenda istruttore, BLOCCO PROVVISORIO (la bozza che compare toccando l'Agenda e si trascina): da RIDISEGNARE in
     v2 Airbnb. Niente bordi neri né volume clay; tinta lime chiaro con testo verde scuro (lime mai a contatto col
     nero); ombra corta e morbida SOLO mentre lo trascini; maniglie/segnali di trascinamento discreti; orario
     leggibile; testo 400, semibold solo dove serve. Prima 2 varianti nel codice vero (non HTML a parte), catturate
     sul simulatore col via di Tiziano (HIRO_SHOT: fermo e mentre lo trascini, ritagliate e pulite); si implementa
     la scelta SOLO dopo l'ok di Tiziano.
     Varianti PRONTE nel codice (commit a parte), interruttore `GHOST_VARIANT` in `src/components/agenda/ghost.tsx`
     (ora 'A'): A «barrette» = barretta di presa 18×3 `limeEdge` al centro in alto e in basso, tipo semibold e
     orario 400; B «pallini» = pallini bianchi con anello `limeEdge` agli angoli, orario semibold protagonista e
     tipo 400. Entrambe: `limeSoft` pieno (in mano `#D7F392`), testo `limeInk`, niente bordi, ombra corta solo in
     mano (`ghostLift`). Dopo la scelta: togliere la variante scartata e `draftLook` da `createKinds.ts`.
     AGGIUNTA (Tiziano 14/12): anche la BARRA della bozza. Fatta nel codice, da mostrare insieme alle varianti
     (HIRO_SHOT della barra intera): a sinistra l'orario semibold + giorno (e chi) a 400; sotto «Guida ⌄» (cambia
     tipo, si tiene: c'era già) · «Annulla» sottolineato (= `dismissGhost`); a destra la CTA lime «Continua».
     Il tocco su uno spazio vuoto con la bozza a schermo ora la CHIUDE (prima la faceva scivolare lì; si sposta
     trascinandola): `useGhostPage({ onDismiss })` in Settimana e Giorno della scuola. Uscita morbida: bozza in
     dissolvenza con scala 0,96 in 200 ms, barra che scende sfumando (220 ms, c'era già).
     BOCCIATE da Tiziano (14/12) le due varianti lime con maniglie: TOLTE. Al loro posto UNA bozza ghost neutra
     per tutti i tipi: grigio chiaro pieno (#F1F1F1, in mano #EBEBEB), contorno 1 pt tratteggiato grigio 28%,
     testo grigio scuro 400, nessuna maniglia (bordi alto/basso trascinabili con zone di tocco invisibili),
     ombra corta sempre + ombra in mano (`ghostLift`). Colonna stretta (Settimana): solo l'inizio («Guida
     13:30»), niente durata. In più (Tiziano 14/12) `GhostVeil`: velo bianco 60% sopra griglia, guide e linea
     dell'ora mentre c'è la bozza (sullo stesso `ghostBarShown` della barra, 200 ms). `draftLook` tolto da
     `createKinds.ts`. Bug corretto: tocco sul vuoto + secondo tocco ravvicinato lasciavano la barra senza
     bozza (l'effetto del «tick» arrivava dopo la nuova bozza): ora la pagina si spegne da sé (`selfDismiss`).
     Catture: `/tmp/hiro-anteprime/006/verifica/HIRO-ghost-{settimana,giorno}-{fermo,trascinato}.png`,
     `HIRO-barra-bozza.png`.
     STATO AL 14/12 ore 12:26 (interrotto, Tiziano chiude il Mac) — commit WIP:
     - FATTO nel codice: terza versione voluta da Tiziano = card BIANCA piena, bordo sottile grigio chiaro,
       ombra flottante più marcata di `fab` (`ghostRest`, in mano `ghostLift`), orario #222 semibold, «Guida» 400;
       VELO TOLTO (`GhostVeil` eliminato). Colonna larga (Giorno): testo 14/15 pt, durata in alto a destra.
     - FATTO: uscita bozza unificata (`page.dismiss` = `dismissHere`): tocco sulla bozza, tocco sul vuoto e
       «Annulla» chiudono bozza + barra + modalità. Verificato in Settimana (bozza → tocco bozza → tutto chiuso;
       tocco sul vuoto → tutto chiuso).
     - DA FARE: (1) ricontrollare in Giorno dopo un reload COMPLETO che posizione e orario della bozza coincidano
       (visto un disallineamento solo dopo hot reload, probabile artefatto); (2) ricatturare HIRO_SHOT fermo e
       trascinato in Giorno e Settimana con la card bianca (quelli in /tmp/.../verifica sono in parte della
       versione grigia: «settimana-fermo», «giorno-fermo» e «giorno-trascinato» sono già bianchi, manca
       «settimana-trascinato»); per il trascinato serve la forzatura locale `gLive.value = 1` (MAI in commit);
       (3) cambio Giorno/Settimana: oggi è dissolvenza fuori 110 + dentro 180 ms con un istante di GRIGLIA
       VUOTA in mezzo: farlo incrociato vero (le due viste sovrapposte); video `HIRO-giorno-settimana.mp4`;
       (4) resto delle verifiche: punto 4 (Disponibilità, Veicoli, Aspetto, Il mio gruppo, crea esame/gruppo,
       Con chi guidi), Prenota → orari (video), poi fase 4.
     RIPRESO il 14/12 sera (commit a parte):
     - (1) FATTO: cambio Giorno/Settimana a dissolvenza INCROCIATA vera (`AgendaViewSlot` in
       `IstruttoreHomeScreen`: la vista che esce resta piena sotto, quella che entra sale sopra 0→1 in 220 ms,
       a fine corsa la vecchia si smonta; `renderAgenda(view)`). Verificato a 2,4 s con forzatura locale: mai un
       fotogramma vuoto.
     - (2) FATTO: in Giorno, dopo reload completo, posizione e orario della bozza coincidono (13:15–14:15);
       tocco sulla bozza, tocco sul vuoto e «Annulla» chiudono bozza, barra e modalità («Nuovo» torna).
     - (3) FATTO: anteprime del ghost bianco in `/tmp/hiro-anteprime/ui-v2/ghost/` (giorno/settimana ×
       fermo/trascinato). IN ATTESA del parere di Tiziano prima di andare avanti.
     - Prossimo passo dopo l'ok: verifiche punto 4 e Prenota → orari (video), poi fase 4.
     - 14/12 sera, dopo: PATINA bianca 0,62 sul resto dell'agenda con la bozza (commit 5195318; `GhostVeil`
       in griglia, ore, intestazioni, striscia del Giorno; tocco = chiude; guardia 350 ms contro il doppio tocco
       patina+griglia); OMBRA della card avviso non più tagliata (commit 93f7b7e, `hd.wrap` zIndex 2).
     - MISURE agenda (coerenza con la card avviso 14/13): blocchi Giorno 13/600 + 12/400, ore 11/400 grigie,
       numeri dei giorni 15, lettere 11, testo largo del ghost 13/12. NON COMMITTATO, in attesa dell'ok:
       patch in /tmp/hiro-anteprime/ui-v2/agenda-misure/misure.patch. Il bordo del cambio automatico NON si tocca.
     - Secondo giro MISURE (Tiziano: ancora più piccole, coerenza interna): blocchi Giorno 12/600 + 11/400 = Settimana,
       ore 10/400 grigie e «10» al posto di «10:00» anche in Giorno, numero giorno 14 / lettera 10 con `DayNumber`
       comune (scelto = tondo lime, oggi = cifra verde scuro), non disponibile in Giorno squadrato con le linee
       delle ore sopra (come Settimana), pausa con filo grigio 1 pt `PAUSE_EDGE` (scelto sull'ombra, entrambe
       catturate). APPROVATO e committato (9e561ed).
     - 14/12 sera, VERIFICHE PUNTO 4 sul simulatore (staging, istruttore@reglo.it): Veicoli (senza cache scheletro →
       cascata; con cache subito), Aspetto agenda, Disponibilità (dall'orologio dell'Agenda), Il mio gruppo, Crea esame,
       «Con chi guidi?»: tutti pieni all'apertura. Corretti (16e98fc): sottotitolo di Veicoli che cambiava frase di
       colpo (`PushPage leadPending`: riga vuota, poi dissolvenza; anche schede di teoria); foglio «Guida di gruppo»
       con scheletro a ogni apertura perché aspettava `getStudents` dalla rete → parte dalla cache
       (`peekVehicles/peekInstructorSettings`), allievi completi dopo.
     - PRENOTA → ORARI (allievo6, staging, nessuna prenotazione): andata ok (capsula, scheletro ~1,5 s di rete, righe a
       cascata). Ritorno corretto (9ffeeb5): card vuota che si apriva col contenuto di colpo alla fine → card e ricerca
       incrociate 0 → 0,45; la freccia riapre il passo da cui è partita la ricerca. Video e catture in
       `/tmp/hiro-anteprime/ui-v2/verifica-p4/`. Simulatore rimesso su istruttore@reglo.it.
     - FASE 4 (14/12 sera): build Release unica (HEAD 598f1d9, staging) installata via Wi-Fi sull'iPhone 12
       (devicectl 5937A09E…, UDID 00008101-00091C842E0B001E): compilazione incrementale ok (0 errori), processo
       appeso su «Connecting to: iPhone» dopo l'installazione e chiuso a mano. Forzature locali (onboarding.ts,
       rotte app/dev non committate) tolte per la build e rimesse dopo, backup in
       ~/Developer/reglo/backups/006-build-forzature/. Tiziano la sta provando sul telefono.
     - Prossimo passo: le osservazioni di Tiziano sulla build; niente push/OTA senza suo via.
     - Attenzione catture: Maestro vuole percentuali INTERE; la card «1 guida fuori disponibilità» sta sotto
       il titolo: un tocco mancato apre il foglio con «Cancella/Mantieni» (mai toccarli; chiuso con la X).
- **Correzioni di Tiziano ai punti 1–3 (14/12), da fare PRIMA del resto del punto 4**: menu e «+ Nuovo» ok. a–c FATTE
  nel codice (commit a parte), da vedere sul simulatore col via di Tiziano: (a) `swapView` 110 ms fuori / 180 ms dentro,
  striscia dei giorni dentro la dissolvenza; (b) pallino 12 pt lime con anello bianco; (c) `EDGE_BLEED` 12 pt nello
  scroll orizzontale di `SchoolDayColumns` (la Settimana non taglia: colonne dentro lo scroll a tutta larghezza).
  a. Cambio fra vista Giorno e Settimana di scatto: va reso morbido e veloce (dissolvenza incrociata, 200–300 ms,
     senza overshoot, nessun salto di layout).
  b. Pallino verde dell'ora, in Giorno e in Settimana: niente bordo scuro, lime pieno (il lime non tocca mai lo scuro).
  c. Vista Giorno: la colonna degli eventi taglia a sinistra (blocco provvisorio tenuto premuto e trascinato, ombre,
     pallino). Trovare il clip e non tagliare niente a sinistra; controllare anche la Settimana.
- **Fuori ambito istruttore** (restano clay): `today/*` e `OwnerTodayScreen` (solo titolare), `home/swap-detail` e
  `LessonReview` (allievo), fascicolo, `RescheduleAppointmentSheet`/`InstructorManageScreen`/`TimePickerDrawer` (non
  montati da nessuno).
- **Build (fase 4)**: `set -a && . ./.env.development.local && set +a && npx expo run:ios --device
  00008101-00091C842E0B001E --configuration Release --no-bundler` (in Release `.env.development.local` non si legge:
  senza il `source` l'app punterebbe a prod). L'iPhone 12 di Tiziano si vede in Wi-Fi (`xcrun devicectl list
  devices`); va sbloccato per installare. Il 14/12 il processo è restato appeso dopo «Connecting to: iPhone» pur avendo
  installato: controllare l'app sul telefono e chiudere il processo a mano.
- **Decisioni**:
  - una sola build Release a fine fase 4 (Tiziano, 14/12);
  - prima le correzioni concrete (fase 1), poi il giro per principio (fasi 2–3);
  - tastiera iOS: niente inset automatici, il form sheet sale da solo (14/12, dopo la cattura a tutto schermo che era
    solo la rotta di prova aperta da un link).
- **File toccati**: fase 3: `app/(tabs)/drive/index|appena-finita.tsx`, `app/road/chi-guida|gruppo|percorsi-esame|piazzale-allievo|resoconto|riepilogo|segnala|index.tsx`, `app/(tabs)/home/sick-leave.tsx`, `src/components/road/{ExamCta,ExamLive,ExamSaved,GroupParts,GroupSummary,RoadCompass,RoadGuideOverlay,RoadHotspotCard,RoadMarkerList,RoadMotoDial,RoadNavCard,RoadTabParts,RoadCheckList,RoadMapParts,RoadPlanMap,RoadSentiment,YardLive,OsmCredit}.tsx` (via `RoadLessonCard`), `src/road/avvioParts.tsx`, `src/road/night.ts`, `src/screens/{RoadMarkersSheet,RoadGiroSheet,InstructorVehiclesScreen,MaintenanceScreen,InstructorAvailabilityScreen,PublicationModeEditor,AppearanceSettingsScreen}.tsx`, `docs/features/reglo-road.md`, `docs/impact-map.md`. Fase 2: `app/(tabs)/home/out-of-availability|road-invite|road-privacy|road-group-invite|road-group-surface|road-group-roster.tsx`, `src/components/road/RoadPlanCard.tsx`, `src/components/OptionsPickerSheet(V2).tsx`, `src/components/v2/Checkbox.tsx`, `src/components/InboxBellButton.tsx`, `src/components/ClayLargeTitle.tsx`, `src/components/PresenceSwitch.tsx`, `src/screens/IstruttoreHomeScreen.tsx`, `docs/design-system.md`. Fase 1: `src/components/v2/TextField.tsx`, `src/components/PhoneField.tsx`,
  `src/components/v2/TimePickerSheet.tsx`, `src/components/SheetScaffold.tsx`, `app/(tabs)/more/location-form.tsx`,
  `docs/design-system.md`.
- **Ricognizione (14/12)**: 96 file usano ancora `Clay*`/`CLAY_*` (molti lato allievo e fascicolo, fuori
  scope). Candidati istruttore: `app/(tabs)/home/out-of-availability.tsx`, `road-invite.tsx`,
  `road-group-invite|roster|surface.tsx`, `road-privacy.tsx`, `swap-detail.tsx`, `app/(tabs)/today/instructor.tsx`,
  `app/(tabs)/drive/index.tsx`, `src/screens/IstruttoreHomeScreen.tsx`, `InstructorAvailabilityScreen.tsx`,
  `InstructorNotesScreen.tsx`, `InstructorVehiclesScreen.tsx`, `AppearanceSettingsScreen.tsx`,
  `PublicationModeEditor.tsx`, `RoadMarkersSheet.tsx`, `src/components/road/*`, `src/road/avvioParts.tsx`,
  `PresenceSwitch`, `OptionsPickerSheet`, `LessonReview`, `MonthHoursCard`, `SettingsRows`, `InlineLocation*`.
  Checkbox: `manage-co-instructors`, `select-exam-students`, `notes/group-students`, `more/vehicle-form`.
