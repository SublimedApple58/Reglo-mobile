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
**Fatto**: Fase 1 — ricognizione (backend: nessun endpoint di storico unito; app: `ExamTimeline`, `RowCard`, dettagli
esistenti) e proposta con 2 impaginazioni in `/tmp/hiro-anteprime/reg-1005/timeline/`.
**In corso**: niente.
**Prossimo passo**: aspettare la scelta di Tiziano (impaginazione 1 «Itinerario» o 2 «In arrivo · Già fatto», ingressi,
card della Home), poi scrivere il contratto per Sviluppo Reglo (Fase 3).
**Decisioni**: (proposte, da confermare) il backend dà UN endpoint già unito e ordinato (una chiamata, query persistita,
prefetch: fluidità); l'app non compone 6 chiamate. Guide e simulazioni dello stesso giorno: le simulazioni si raggruppano in
una riga per giorno. I pagamenti non sono righe: «Da pagare» sta nella riga della guida.
**File toccati**: solo questo piano.
