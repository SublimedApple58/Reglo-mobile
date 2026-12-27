# 005 — «Il tuo percorso»: la timeline alla Viaggi di Airbnb (allievo e staff)

Nato dalla variante B della card d'esame di REG-1005 (26/12/2026): a Tiziano piace moltissimo lo stile, ma non in cima alla
Home. Vuole capire DOVE usarla: un registro delle cose principali già successe e di quelle in arrivo, come Viaggi di Airbnb,
anche nel dettaglio allievo dell'app staff. Lavoro a sé, separato dall'OTA di REG-1005 (che aspetta).

## Obiettivo
Una timeline unica per allievo: giorno della settimana sopra un tondo con il numero, filo verticale, righe-card con icona 3D
(massimo 2 righe di testo), il passato sopra e il futuro sotto, che si apre su «oggi». Il tocco su una riga apre il dettaglio
che esiste già. Per l'allievo come pagina propria; per istruttore e titolare come sezione del dettaglio allievo.

## Fasi
1. **Ricognizione e proposta prodotto** (senza codice): eventi nei dati, cosa è principale per ruolo, dove sta nella UI,
   cosa riusare, contratto backend, 2 impaginazioni con la reference Airbnb affiancata.
2. **Scelta di Tiziano** su impaginazione, ingressi e card d'esame della Home (REG-1005).
3. **Contratto backend** a «Sviluppo Reglo»: `GET me/timeline` e `GET students/[id]/timeline`, stesso costruttore.
4. **Componente `Timeline`** in `src/components/v2` (generalizza `ExamTimeline`): righe a misura fissa, `FlatList`,
   apertura su oggi senza salti, skeleton della stessa impalcatura.
5. **Pagina allievo** «Il tuo percorso» + ingressi scelti.
6. **Sezione staff** nel dettaglio allievo (`StudentNotesDetailScreen`).
7. **Chiusura**: tsc, test, catture col bundle di produzione, video delle transizioni, docs, commit. OTA solo col via.
8. **Ruota in Home (UI vera)** (27/12, dopo l'anteprima approvata `/tmp/hiro-anteprime/ruota-percorso/`): componente
   `TimelineWheel` (righe del foglio, senza mesi, vicine più piccole e sfumate, Reanimated sul thread UI), al posto della
   card esame in Home (teoria e pratica) e dell'anteprima statica; catture dei 3 casi sui dati di staging + video.

## Stato
**Fatto**: Fase 1 (commit 80f6c221, solo questo piano; nessun codice toccato). Ricognizione:
- Backend (sola lettura): nessun endpoint di storico unito. Dati con data già esposti: `me` (esami `nextTheoryExam`/
  `nextDrivingExam`/`examResults`, foglio rosa, `licensePaths`), `GET appointments` (guide, pagellino, annullate),
  `me/theory-attendance` (solo presenze), `quiz/stats.recentSessions` (solo ultime 10), `mobile/payments/history`,
  `me/fascicolo` (`approvedAt`, `confirmedAt`). Staff: `students/[id]/profile` (register.lessons con pagamenti, note,
  esiti), `students/[id]/quiz`, `road/students/[id]/history`. Mancano: storico cambi di fase (solo fase attuale),
  storico completo simulazioni, lezioni di teoria future per allievo, data d'iscrizione per l'allievo, rate.
- App: dettaglio staff = `StudentNotesDetailScreen` (sezioni Prossime guide / Storico guide / Non svolte da sostituire
  col «Diario»; «Percorso» è già il nome del Segmented delle patenti). Allievo: nessuna lista esiti esami né pagamenti.
  Riuso: `ExamTimeline` (ExamUpcoming.tsx) da generalizzare, `RowCard`, `RouteTile`, dettagli esistenti (guida fatta
  zoom, lesson-detail, exam-detail, quiz-results, manage-lesson-details).
- Anteprime (HTML + Playwright, sorgente `/tmp/hiro-anteprime/reg-1005/timeline/src/gen.py` + `shot.js`, icone e Figtree
  copiati lì): 01-proposta-1-itinerario.png, 02-proposta-2-in-arrivo-gia-fatto.png, 03-staff-dettaglio-allievo.png,
  ognuna con Viaggi di Airbnb (Trips-tab-US.jpg, scala ×1,696) affiancato.
**Risposte di Tiziano (26/12 sera)**: (1) NON ogni guida: solo le tappe principali; impaginazione 2 «In arrivo · Già fatto»
adattata a poche tappe. (2) Card della Home e REG-1005 NON si toccano (si ricollegano dopo; niente OTA). Ingressi da
proporre guardando come Airbnb apre Viaggi. (3) Icona del foglio rosa NUOVA su Gemini.
**Giro 2 fatto (26/12 sera, nessun codice)**: tavole in `/tmp/hiro-anteprime/timeline/` (copia in
`~/Developer/reglo/.hiro-backup/timeline-005/tavole/`, sorgente `src/gen.py` + `shot.js` anche lì):
- `t0-tappe.png`: 12 tappe. Teoria: iscrizione (timbro), fascicolo completo (cartellino), lezioni di teoria (libri),
  pronto per l'esame di teoria (trofeo), esame di teoria per tentativo (esame). Guida: foglio rosa (NUOVA), prima guida
  (volante), guide obbligatorie (auto 500), pronto per l'esame di guida (bandiera, SOLO staff: segnale interno), esame di
  guida, scadenza del foglio rosa (futura), patente (chiavi; futura senza data, icona grigia). Fuori: singole guide, quiz,
  simulazioni, lezioni, pagamenti, cambi di fase. Mancano nell'API: data d'iscrizione, regola «pronto per la teoria» (oggi
  solo ultime 10 simulazioni), guide obbligatorie da verificare (tipo di guida delle svolte).
- `t1-pagina.png`: pagina «Il tuo percorso» (pratica e teoria) accanto a Viaggi; senza card in testa (la Home è fuori).
- Airbnb verificato (newsroom 2025/2026 + 9to5mac): Viaggi è una TAB e l'itinerario è la sua radice (2025) o un foglio
  trascinabile sopra la mappa DENTRO la tab (2026); il passato sta nel Profilo, card «Past trips» sotto la card del
  profilo, che apre una pagina in push (come «Connections»). Reference in `/tmp/hiro-anteprime/timeline/airbnb-ref/`.
- Ingressi allievo: `t2` A (consigliata) = riga-card «Il tuo percorso» sotto la card coi numeri del Profilo (posto di «Past
  trips»), icona = prossima tappa → push (`PushPage`, tab bar visibile). `t3` B = quinta tab «Percorso» (come Viaggi; costa
  una tab per cose che cambiano di rado, icona della tab da fare).
- Ingressi staff: `t4` A (consigliata) = la riga-card dell'esame che c'è già nel dettaglio (oggi non si tocca) prende il
  chevron e apre il foglio «Tappe di …» (foglio sopra il foglio, come «Vedi tutte»); senza esame dice l'ultima tappa.
  `t5` B = sezione «Tappe» nella scheda (prossima + ultima, «Mostra tutte le tappe» → stesso foglio), la card esame sparisce.
- `t6-icona-foglio-rosa.png`: icona Gemini al primo colpo (blocco STILE + 2 reference), scontornata 96 pt; grezzo, prompt
  e PNG in `~/Developer/reglo/.hiro-backup/timeline-005/gemini/`. Non ancora in `assets/` (prima l'ok del design).
**Risposte di Tiziano al giro 2 (26/12 notte)**: 12 tappe ok, ma VIA «In arrivo · Già fatto»: UN filo continuo senza
titoli (passate tondo grigio pieno, prossima lime, future senza data pallino vuoto + icona grigia, apertura sulla prossima,
solo i mesi come divisori). Allievo: NIENTE tab, la timeline è un FORM SHEET; ingressi per fase (Home senza toccare la card
esame REG-1005, tab Guide in pratica, riga nel Profilo). Staff: scelta la B (sezione «Tappe» + «Mostra tutte le tappe» →
stesso foglio). Icona del foglio rosa APPROVATA.
**Giro 3 fatto (26/12 notte, nessun codice della timeline)**:
- Icona: `assets/vita/foglio-rosa{,@2x,@3x}.png` + `VITA_ART.fogliorosa` + riga nella tabella icone (commit ca105398). Il
  tesserino (`vita/tessera`) nel codice NON era mai usato per il foglio rosa (solo documenti d'identità; era il segnaposto
  delle mie anteprime); l'unico posto col foglio rosa disegnato era la tappa «Foglio rosa» dell'attesa, che aveva il
  volante: ora ha l'icona nuova (commit 2af8c999).
- Tavole in `/tmp/hiro-anteprime/timeline/` (copia in `.hiro-backup/timeline-005/tavole/giro3/`, sorgente `src/gen3.py`;
  giro 2 spostato in `giro2/`): `g0-filo` (foglio, filo pieno fino alla prossima e tratteggiato dopo, tondo vuoto per le
  future con data), `g1-attesa` (la sezione «Il tuo percorso» a 4 righe diventa il filo, titolo con «›» → foglio),
  `g2-teoria` (riga-card sotto «Allenati», dice l'ultima tappa: l'esame è già nella card sopra), `g3-pratica-guide`
  (riga-card sotto «Come stai andando»; la Home della pratica non cambia), `g4-patentato` (riga-card sotto i
  complimenti, foglio aperto in fondo, tutto grigio), `g5-profilo` (riga-card sotto la card coi numeri, come «Past
  trips»), `g6-staff` (sezione «Tappe»: ultima fatta, prossima, traguardo + «Mostra tutte le tappe»; la riga-card esame
  del dettaglio entra nelle Tappe).
**Risposte di Tiziano al giro 3 (27/12)**: filo unico ok (da rifinire: tocco per tappa, ordine vero della pratica,
scadenze come attributo, casi limite). Ingressi ok: attesa (sezione = filo), teoria (riga-card sotto «Allenati»), Profilo
(riga-card sotto i numeri, per tutti). Cambiano: patentato = anteprima del filo in Home come in attesa; pratica = niente
card gemella in Guide, ingresso in Home. Sezione «Tappe» dello staff approvata.
**Giro 4 fatto (27/12, nessun codice)**: tavole `h0-tocco`, `h1-casi`, `h2-patentato`, `h3-pratica` in
`/tmp/hiro-anteprime/timeline/` (copia `.hiro-backup/timeline-005/tavole/giro4/`, sorgente `src/gen4.py`).
- Tocco: dal foglio solo foglio sopra foglio; chevron solo su esame di teoria e di guida (exam-detail, ogni tentativo)
  e prima guida (lesson-detail per l'allievo, manage-lesson-details per lo staff); tutte le altre tappe sono righe ferme.
  Mai zoom (righe-card con ombra), mai push (finirebbe sotto il foglio).
- Ordine: fatte per data, future con data per data, future senza data in fondo nell'ordine della pratica. La scadenza
  del foglio rosa non è più una tappa: «Valido fino al…»/«Scaduto il…» nella riga del foglio rosa e «Esame entro il…»
  sul traguardo. Stesso giorno sotto un solo giorno (pallino piccolo, causa poi effetto). Ogni tentativo è una tappa.
  Prossima senza data = pallino lime e icona a colori. Più patenti = un filo per patente col Segmented. Importati
  senza date = pallino grigio pieno «prima di Reglo» in cima. Esame senza ora = «Ora da definire».
- Patentato: sezione «Il tuo percorso ›» con le ultime tre tappe sotto i complimenti → foglio aperto in fondo.
- Pratica: riga-card sotto la card protagonista della Home (prossima tappa; con l'esame protagonista dice l'ultima
  tappa); tab Guide torna com'è oggi.
**Giro 4 approvato (26/12)** con «Esci dall'app» in fondo per il patentato; aggiunta di Tiziano: in PRATICA un pezzo di
filo già aperto (tavola i0) → scelto: SEMPRE, dopo «Prossime guide».
**Fase 3 fatta (27/12)**, insieme a 4, 5, 6 (Hiro: «fai tutto di fila»):
- Spec backend `plans/allievi/005-spec-timeline-backend.md` (commit 17eeb6bf) da passare a «Sviluppo Reglo».
- Mobile (commit 92daa647 + fix «Prima guida» senza guida in scheda): tipi, adattatore `src/services/timeline.ts`
  (404 → dati finti in `__DEV__`, null in produzione), query, `Timeline.tsx`, foglio `percorso` (home/notes/settings),
  ingressi per fase, sezione «Tappe» staff. Doc `docs/features/il-tuo-percorso.md`.
- Verifica: tsc pulito; catture col bundle di produzione e dati finti (titolare di staging nel simulatore, Home allievo da
  una rotta di prova FORZATURA LOCALE, tolta; ref `refs/hiro/005-catture-blob`), affiancate alle tavole:
  `/tmp/hiro-anteprime/timeline/j1-pratica.png`, `j2-patentato-attesa.png`, `j3-foglio.png`, `j4-staff.png` (copie in
  `~/Developer/reglo/.hiro-backup/timeline-005/catture/`). Simulatore ripristinato (app e dati) e spento.
- NON catturati: Home teoria e Profilo (riga-card): con l'account titolare non si montano; non registrato il video delle
  transizioni (Fase 7).
**Risposte di Tiziano (27/12)**: catture j1–j4 APPROVATE; freccia tonda accanto ai titoli (confermata); «Pronto per
l'esame» sempre al maschile (confermato). Domanda sull'esame non prenotato: nella Home non c'è card (teoria: protagonista
«Continua a studiare»; pratica: la card esame c'è solo con l'esame); nella timeline la riga è «Esame di teoria» /
«Esame di guida» con sotto «Lo fissa l'autoscuola» (lime e a colori se è la prossima tappa, sennò grigia).
**Fase 7 fatta (27/12)**: tsc pulito, `test:road` 38/38. Bundle di produzione (export:embed + hermesc sulla Reglo.app,
dati finti locali, nessuna scrittura, niente prod) sul simulatore 2D305CE3: tavole `/tmp/hiro-anteprime/timeline/`
`k1-teoria.png` (Home teoria con la riga-card + foglio), `k2-profilo.png` (Profilo + foglio), `k3-esame-non-prenotato.png`
(teoria e guida senza data); copie e video in `~/Developer/reglo/.hiro-backup/timeline-005/catture/fase7/`. Verifica
veloce dei video (fotogrammi che cambiano): il foglio sale senza salti e si ferma già sulla tappa giusta; dalla Home teoria,
a cache fredda, il corpo del foglio resta vuoto per 2–3 fotogrammi prima che compaia la lista (dal Profilo, a cache calda,
c'è subito). Simulatore ripristinato (app originale) e spento; forzature tolte.
**Design approvato (27/12)**: Tiziano ha approvato anche k1–k3 (Home teoria, Profilo, esame non prenotato). Il lato
mobile della timeline è CHIUSO. Fix della lista del foglio fatto (commit daf14bfc): `FormSheet` calcola l'offset da
`getItemLayout`, lo passa come `contentOffset` nativo e monta tutte le righe; righe presenti dal primo fotogramma.
Anteprime: `/tmp/hiro-anteprime/timeline/` cancellata; tutto (tavole, catture j e k, video, reference Airbnb, sorgenti
delle tavole, patch della forzatura `forzatura005.patch`) sta in `~/Developer/reglo/.hiro-backup/timeline-005/`.
**Fase 8 fatta (27/12)**: ruota `TimelineWheel` (commit bc6d4645) in Home teoria/pratica al posto della card esame, e
nelle Home attesa/patentato/pratica al posto dell'anteprima statica. Bundle di produzione su staging (export:embed + hermesc,
nessuna scrittura) sul simulatore 2D305CE3 con le timeline VERE dell'endpoint staff di staging di 3 allievi di Autoscuola
Reglo (teoria 3269d472, guida b3a26e64, nessun esame 06f997cc); staging non ha esami futuri: nei due casi «prenotato» la
data dell'esame è spostata in locale al 14/1/2027 (forzatura, mai sul server). Verificato: trascinamento a scatti con la
Home ferma, all'ultima tappa il gesto passa alla Home (scorre), tocco = foglio invariato. Catture e video in
`/tmp/hiro-anteprime/ruota-ui-vera/` (copia in `.hiro-backup/timeline-005/catture/fase8/`), forzatura in
`.hiro-backup/timeline-005/forzatura005-ruota.patch`. Simulatore ripristinato e spento, niente Metro.
**Ritocchi 27/12 (commit afef2a30)**: ruota alta 148 (vicine a 0,84, infilate sotto la corrente); mai attaccata a una
riga-card: teoria «Simulazione d'esame» dopo «Comincia a studiare», pratica con esame blocco fascicolo dopo «Prossime guide».
Catture v2 a schermo intero con la tab bar vera dell'allievo (ruolo allievo forzato in locale su tutta l'app, patch
`.hiro-backup/timeline-005/forzatura005-ruota-v2.patch`) in `/tmp/hiro-anteprime/ruota-ui-vera/v2-*.png`.
**v3 (27/12, dopo la v2 bocciata)**: la v2 si troncava di netto (lo zIndex delle righe le portava sopra le sfumature) e
stringeva gli spazi (vicine infilate sotto). Ora: area 168, vicine a 0,84 con lo stesso spazio fra le card del foglio,
sfumatura 44 sopra e sotto (zIndex sopra le righe). Riordino della Home tenuto. Catture `v3-*.png`.
**Ruota tolta (27/12, decisione di Tiziano)**: codice salvato in `.hiro-backup/timeline-005/ruota-home.patch`, Home
come prima della ruota (6b617b9c). Nuova card esame con la foto `src/components/exam/ExamPhotoCard.tsx` (fabbcbc8),
tre varianti A «Viaggio» / B «Foto piena» / C «Calendario»; tocco → foglio del percorso. Teoria: «Simulazione
d'esame» riga a sé dopo «Comincia a studiare». Catture in `/tmp/hiro-anteprime/card-esame/` (copia in backup).
**Card B con l'icona 3D (27/12)**: Tiziano sceglie la B ma senza foto: `src/components/exam/ExamHeroCard.tsx`
(e0317a60), card a piena superficie, icona 3D 176 in alto a destra, titolo 28/600, toni `lime` (brandSoft + onBrand)
e `warm` (#FCE6D4, testo marrone). Teoria = scrivania `vita/esame.png`, guida = diorama `road/exam/hero.png`.
Catture `b3d-*` in `/tmp/hiro-anteprime/card-esame/` (copia in backup).
**Secondo giro card (27/12)**: la B a tinta piena era «gigante, vuota, colorata». Ora quattro varianti compatte in
`ExamHeroCard` (`i1` bianca con l'icona che esce dal bordo, `i2` tinta accennata con l'icona dietro il bordo, `f1`
foto con velo in basso, `f2` foto più bassa specchiata con velo da sinistra). Generate su Gemini: icona
`vita/esame-guida` (strada d'esame con la 500 e i coni: il diorama di Road era il capitolo 1 della teoria) e due
foto senza scritte `vita/esame-teoria-foto.jpg`, `vita/esame-guida-foto.jpg`; prompt e grezzi in
`.hiro-backup/timeline-005/gemini/`. Catture `it2-*`.
**Scelta finale (27/12)**: Tiziano sceglie la «Foto 2». `ExamHeroCard` ha solo quella (foto specchiata, velo da
sinistra; guida inquadrata al 150% così l'auto sta nel terzo destro). L'icona `vita/esame-guida` diventa l'icona
dell'esame di guida in tutta l'app (`VITA_ART.esameGuida`, spenta `timeline/esame-guida-spento`): timeline, sala
d'attesa, notifiche, lista allievi, dettaglio allievo, fine guida Road. Doc aggiornate (feature + tabella icone del
design system). Catture `finale-home-teoria/guida.png`.
**Ritocchi (27/12)**: card dei capitoli senza «Cap. N ·», solo le schede su una riga (carosello «Comincia a
studiare», «Tutti gli argomenti»); la strada d'esame ritagliata alle sue proporzioni e allargata con `iconFit`
(RowCard, notifiche, sala d'attesa, fine Road). Catture `v2-*` in `/tmp/hiro-anteprime/card-esame/`.
**In corso**: niente.
**Prossimo passo**: ok di Tiziano sulle due Home finali; poi merge di origin/master (dopo REG-1004) e OTA solo col via.
**Decisioni**: il backend dà UN endpoint già unito e ordinato (una chiamata, query persistita,
prefetch: fluidità); l'app non compone 6 chiamate. Guide e simulazioni dello stesso giorno: le simulazioni si raggruppano in
una riga per giorno. I pagamenti non sono righe: «Da pagare» sta nella riga della guida. Righe-card: massimo 2 righe
(titolo + una riga, troncata). Un solo tondo lime: il prossimo giorno con qualcosa (Airbnb usa il rosa per il giorno in
corso); gli altri tondi grigi #F2F2F2 col numero grigio; pallino grigio 12 per la seconda riga dello stesso giorno. La card
della Home resta la A (stessa card in testa alla pagina nella proposta 2, «Indicazioni» al posto di «Get directions»).
Fase 3: il foglio si apre con `initialScrollIndex` sulla riga prima della prossima tappa (con poche tappe arriva in fondo);
il titolo di sezione usa la freccia tonda delle altre sezioni della Home (non il «›» disegnato nelle tavole), per coerenza.
**File toccati**: questo piano e la spec; `assets/vita/foglio-rosa*.png`, `assets/timeline/*`, `src/theme/vitaArt.ts`,
`docs/design-system.md`, `docs/features/il-tuo-percorso.md`, `docs/INDEX.md`, `docs/impact-map.md`, `src/types/regloApi.ts`,
`src/services/{regloApi,timeline}.ts`, `src/hooks/queries/{queryKeys,useTimeline}.ts`, `src/components/v2/{Timeline,RowCard}.tsx`,
`src/components/SheetScaffold.tsx` (anche `contentOffset` al posto di `initialScrollIndex`), `src/components/timeline/TimelineEntry.tsx`, `src/screens/{TimelineSheet,
AllievoAwaitingScreen,AllievoTheoryHomeScreen,AllievoLicensedScreen,SettingsScreen,StudentNotesDetailScreen}.tsx`,
`src/screens/allievoHome/PracticeHome.tsx`, `src/stores/timelineSheetStore.ts`, `src/utils/{timelineText,timelineOpen}.ts`,
`app/(tabs)/{home,notes,settings}/_layout.tsx` + `percorso.tsx`, `notes|settings/exam-detail.tsx`, `settings/lesson-detail.tsx`.
