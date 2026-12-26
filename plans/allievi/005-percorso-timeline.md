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
**In corso**: niente.
**Prossimo passo**: aspettare la scelta di Tiziano su lista tappe, ingresso allievo (A/B), ingresso staff (A/B) e icona.
Poi: icona in `assets/icons3d-ai/foglio-rosa` + riga nella tabella «Un concetto = una sola icona»; Fase 3 contratto per
Sviluppo Reglo SOLO con le tappe scelte (item {id, kind, at|null, temporal, title, subtitle, outcome, attempt,
ref{type,id}}, risposta {items, now}; un endpoint per l'allievo e uno per lo staff, stesso costruttore).
**Decisioni**: (proposte, da confermare) il backend dà UN endpoint già unito e ordinato (una chiamata, query persistita,
prefetch: fluidità); l'app non compone 6 chiamate. Guide e simulazioni dello stesso giorno: le simulazioni si raggruppano in
una riga per giorno. I pagamenti non sono righe: «Da pagare» sta nella riga della guida. Righe-card: massimo 2 righe
(titolo + una riga, troncata). Un solo tondo lime: il prossimo giorno con qualcosa (Airbnb usa il rosa per il giorno in
corso); gli altri tondi grigi #F2F2F2 col numero grigio; pallino grigio 12 per la seconda riga dello stesso giorno. La card
della Home resta la A (stessa card in testa alla pagina nella proposta 2, «Indicazioni» al posto di «Get directions»).
**File toccati**: solo questo piano.
