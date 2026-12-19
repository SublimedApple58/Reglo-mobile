# 023 — Fuori disponibilità (proposta alternativa) e Home a freddo

Richiesta di Hiro dopo la prova della build sull'iPhone 12 (19/12/2026).

## Obiettivo

- **(L)** «Guide fuori disponibilità»: una versione ALTERNATIVA davvero diversa dalla (D) del piano 022 (layout,
  gerarchia, come si sceglie Mantieni/Cancella), ragionata come la farebbe Airbnb. Solo proposta: catture
  HIRO_SHOT in `/tmp/hiro-anteprime/023/`, niente commit.
- **(M)** Apertura a FREDDO della Home fluida come Airbnb (design-system §4.2, §2.9quater): impalcatura subito
  con lo skeleton della stessa forma, contenuti a cascata (scala 0,95→1 + opacità, 250-300 ms, sfalsati 40-60 ms),
  niente salti, fotogrammi vuoti, ondate o doppie entrate. Allievo PRATICA, allievo TEORIA, ISTRUTTORE.

## Fasi

1. Home ISTRUTTORE a freddo: cause nel codice e correzione (commit).
2. Home allievo PRATICA a freddo: cause e correzione (commit).
3. Home allievo TEORIA a freddo: cause e correzione (commit).
4. Proposta (L) per «Guide fuori disponibilità»: anteprima con catture, senza commit.

## Stato

- **Fatto**:
  - Fase 2, pratica `5bac743`: allievi, posti di gruppo, offerte e ultimo minuto passano da `useState` + fetch a
    query in cache persistita (prima l'id allievo arrivava dalla rete e guide/opzioni partivano dopo, in serie);
    il modello aspetta anche storico ed extra (`homeReady`, tetto 1,2 s a freddo senza cache) così la Home entra
    una volta sola; la fila «Prossime guide» è montata anche nello skeleton (impalcatura card + fila), con gli
    ossi alle quote vere (margine della sezione).
  - Fase 3, teoria `3d76660`: `RoleHomeScreen` aspetta il ripristino della cache (`useIsRestoring`); prima la
    fase valeva «PRATICA» per default e a freddo si montava la Home pratica e poi quella di teoria (doppia
    entrata, skeleton sbagliato).
  - Fase 1, istruttore `74fa45e`: l'idratazione dalla cache in `useLayoutEffect` (prima del primo fotogramma) e
    `fast` della cascata letto dalla cache dell'Agenda. Controllo veloce a freddo sul simulatore: dallo splash
    all'Agenda piena, nessun giro in più.
  - Fase 4, proposta (L): tavola HTML a 390 pt (Oggi | elenco | foglio della scelta) in `/tmp/hiro-anteprime/023/`
    e copia in `~/Developer/reglo/.hiro-backup/023/`. Non committata, in attesa di Tiziano.
  - Fase 5 (aggiunta 19/12, ok di Tiziano alla L), `eb0fc21`: elenco per giorno con istruttore della guida
    quando non è di chi guarda (titolare: sempre), foglio «Guida da decidere» (`out-of-availability-decide`),
    «Mantieni tutte» (approvazioni a blocchi di 5, poi giorni chiusi a cascata 60 ms e foglio), «Sposta» col
    foglio «Sposta guida» del piano 022 A (gruppo: durata e avviso agli iscritti), «Cancella» con conferma
    nativa. Controllo sul simulatore con dati finti in memoria (mock tolto prima del commit).
  - Build Release (staging) con M e L installata sull'iPhone 12 il 19/12 alle 9:12 (bundle delle 9:11) con
    `devicectl`: `expo run:ios` si è fermato di nuovo su «Connecting to: iPhone». App aperta.
  - 19/12: design della L (Guide fuori disponibilità) APPROVATO da Tiziano.
  - 19/12, feedback M («ombre che si sistemano dopo le card»), `9b78d1e`: la causa era che le card con ombra
    entravano con la scala della Cascade (transform sul contenitore con ombra) e dentro `GrowIn`/`SmoothSwap`,
    che in corsa ritagliavano (`overflow: hidden`) e liberavano l'ombra solo a fine corsa. Ora la Cascade delle
    tre Home è `fadeOnly`, il ritaglio ha 32 pt d'aria e il primo contenuto di `SmoothSwap` non fa la corsa.
    Build Release compilata alle 9:42 (xcodebuild, DerivedData); iPhone 12 «unavailable», quindi non installata.
- **In corso**: —
- **Prossimo passo**: Tiziano installa da link (fuori casa). Archivio Release staging (codice `3f3093d`)
  firmato col profilo development «*» del team (iPhone 12 + iPhone 16 Pro; senza `aps-environment`: niente push),
  pubblicato con itms-services sul progetto Vercel `reglo-prova-ff6db2a2` a percorso casuale (file e percorso in
  `~/Developer/reglo/.hiro-backup/023/`). Xcode non ha account collegati: niente profili nuovi né ad hoc.
  A prova finita: eliminare il progetto Vercel.
  - 19/12 pomeriggio, `b8ec9a8`: card protagonista col «pop» di Airbnb (`CascadeItem pop`), misurato sul video a
    60 fps: scala 0,72 e −4°, molla k 80 / c 9,3 (picco 1,04 e +0,5° a ~410 ms, ferma a ~750 ms), opacità
    250 ms ease-out. Su pratica (card protagonista) e teoria (`ExamHero` e card «rifai»); istruttore no (in
    alto c'è l'agenda, nessuna card protagonista). Nella pratica, senza modello, gli ossi della card ora stanno
    nel flusso (prima erano sopra un blocco alto 0 e la card spingeva giù la fila). Nuova IPA sullo stesso
    progetto Vercel, percorso nuovo (quello vecchio risponde 404).
- **Decisioni**: Hiro ha chiesto di fare il giro intero senza fermarsi fra le fasi. Pratica e teoria senza
  controllo sul simulatore (il simulatore era collegato come istruttore; un nuovo login allievo costava più del
  controllo): verificate con typecheck e lettura del codice. Tetto di 1,2 s sugli extra della Home pratica: oltre,
  la Home entra e l'extra arriva col suo `GrowIn` (attesa minima prima di tutto). (L) come anteprima HTML, non
  in app: su staging non ci sono guide fuori disponibilità e non si scrive.
- **File toccati**: questo piano; `src/screens/AllievoHomeScreen.tsx`, `src/screens/allievoHome/PracticeHome.tsx`,
  `src/screens/RoleHomeScreen.tsx`, `src/screens/IstruttoreHomeScreen.tsx`.
