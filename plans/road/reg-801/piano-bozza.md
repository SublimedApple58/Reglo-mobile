# Piano REG-801: Road per le guide di gruppo

> **BOZZA, non ancora approvato** (29/11/2026). Fase 1: solo piano, nessun codice scritto.

Ho letto `INDEX.md`, `impact-map.md` e le doc di Road, guide di gruppo, tipo guida moto e pagellino in entrambi i worktree.

## Da dove si parte

- Oggi Road esclude i gruppi in modo esplicito (`isRoadEligibleLesson`) e ha una sessione per guida (`RoadSession.appointmentId` unico).
- Una guida di gruppo è un contenitore più una riga-posto per allievo. Presenze, nota e pagellino sono già per posto, quindi per allievo.
- **Gruppo auto**: una sola auto, gli allievi si alternano alla guida, l'istruttore è a bordo. Il GPS del telefono vale per tutti, quindi il convoglio non esiste. Serve sapere chi guida adesso.
- **Gruppo moto**: ogni allievo sulla sua moto, l'istruttore nell'auto al seguito. Il convoglio esiste solo qui, e solo se il telefono dell'allievo condivide la posizione.
- Il precedente più vicino è Road Exam: una sessione per più righe, ancorata a una di esse, con `mode` e `startedById`.

Per questo propongo due blocchi. Il **blocco A** (segnalazioni e resoconto per allievo) funziona col solo telefono dell'istruttore, in auto e in moto. Il **blocco B** (convoglio) riguarda solo le moto e dipende dall'app dell'allievo.

## 1. Fisso o configurabile

- **Blocco A: fisso.** Con Road e guide di gruppo accesi c'è e basta, come Road libero e REG-753.
- **Blocco B: un interruttore, spento di default.** «Posizione degli allievi nelle guide di gruppo moto» in Impostazioni › Reglo Road (`limits.roadGroupConvoyEnabled`, nessuna migrazione). È il primo caso in cui tracciamo il telefono dell'allievo, anche minorenne (AM, A1).
- In più serve il consenso del singolo allievo: informativa al primo uso e permesso di sistema «Mentre usi l'app».
- Cosa vede l'allievo a guida finita resta sotto «Mostra note e percorsi nell'app allievi», già esistente.

## 2. Chi vede cosa

| Chi | Durante | Dopo |
|---|---|---|
| **Istruttore, app** | Una sola sessione per l'uscita. Testata «Gruppo · 3 allievi». In auto: «Alla guida: Luca», con cambio turno. In moto: le moto di chi condivide e l'avviso se qualcuno si stacca. «Segnala» chiede prima l'allievo, poi il tipo. | Riepilogo a persone: per ognuno km, segnalazioni, pagellino e nota. Ripasso un allievo alla volta. |
| **Allievo, app** | Niente in auto. In moto, se il convoglio è acceso: una schermata «Guida in corso · posizione condivisa con l'istruttore», senza interazioni. Mai nomi, posizioni o errori degli altri. | Nel dettaglio della sua guida di gruppo «Il tuo percorso», con solo le sue segnalazioni. In auto il tratto dei suoi turni, in moto la sua traccia (o quella dell'auto al seguito se non condivideva). |
| **Titolare, web** | «Dal vivo»: un mezzo per gruppo («Marco · Gruppo 3»), in moto anche le moto che condividono. «Oggi» include i gruppi. | «Storico»: una riga per uscita. Dettaglio con selettore a tab sottolineate «Tutti · Luca · Marta». Tab Road della scheda allievo e punti critici contano le segnalazioni dell'allievo giusto. |
| **Titolare, app** | Il titolare-istruttore usa Road come un istruttore. Il titolare puro resta com'è oggi (Road dal vivo solo sul web). | «Road di <allievo>» include le uscite di gruppo, senza schermate nuove. |

## 3. Piattaforme

- **Backend**: migrazione solo additiva e un ritocco al job di manutenzione, quindi `migrate` e `trigger:deploy:prod` al rilascio. In dettaglio:
  - `RoadSession.mode = "group"` e `groupLessonId`;
  - `RoadMarker.studentId`;
  - una tabella dei turni;
  - per il blocco B, una tabella dei punti per partecipante;
  - il job chiude le sessioni di gruppo dimenticate e applica la conservazione a 12 mesi alle tabelle nuove.
- **Web**: Dal vivo, Oggi, Storico, dettaglio, scheda allievo, un interruttore.
- **Mobile istruttore** (iOS e Android) e **mobile allievo**.
- **Build nativa**: obiettivo solo OTA su runtime 2.4.2, come REG-753. Resta da verificare, prima del blocco B, che il testo del permesso posizione su iOS vada bene anche per l'allievo. Se va cambiato serve una build.

## 4. Cosa si riusa

- **Tutto il motore**: tracking, code offline, uploader, calamita OSM, traccia pulita, chiusura senza rete, notte, suoni, Road ridotta.
- **Da Road Exam**: sessione su più righe, `startedById`, ripresa se già avviata.
- **Da REG-753**: quadrante «Cruscotto», moto 3D dall'alto in 10 colori, riga «Al seguito in <auto>», domanda Birilli/Strada.
- **Dai gruppi**: presenze (`setGroupLessonSeatOutcome`), nota e pagellino per posto, roster, anonimato degli altri partecipanti.
- **Fogli e viste**: «Segnala», foglio «Segnalazione», «Tutte le segnalazioni», ripasso, `RoadRouteMap`, dettaglio web, `alignLessonEndToRoad` (applicato a contenitore e posti).
- **Asset**: non ne prevedo di nuovi. Ci sono già moto e auto 3D, `persone.png`, avatar con foto. Lo confermo alle anteprime, controllando prima la web app.
- **Fuori dalla prima versione**: giro della prossima guida e avvisi dei punti critici in gruppo. In auto si potrebbero agganciare a chi guida, come sotto-task successivo.

## 5. Casi limite

- **Allievo senza GPS o senza app**: il blocco A non ne ha bisogno. Nel convoglio compare nella lista come «Posizione non condivisa», senza moto sulla mappa e senza avvisi. Il suo resoconto usa la traccia dell'auto al seguito.
- **Allievo che non apre l'app**: iOS non permette di accendere il GPS da una notifica. L'allievo deve aprire l'app e toccare «Condividi» prima di partire. Il convoglio è quindi «al meglio possibile», mai un requisito per partire.
- **Qualcuno si stacca** (solo moto su strada): oltre circa 300 m dall'auto al seguito per 20 s, oppure segnale fermo da 60 s. Card in alto «Marta è rimasta indietro · 420 m», vibrazione e suono già esistente; al tocco la mappa inquadra entrambi. Un avviso per episodio, si riarma al rientro. Spento in Birilli. Soglie da tarare su strada.
- **Assenti**: all'avvio un foglio «Chi c'è?» con tutti presenti di default. Presente porta il posto a `checked_in`, assente a `no_show`. Gli assenti non compaiono in «Segnala» e non hanno resoconto. Si corregge anche a guida in corso.
- **Chi finisce prima**: «Ha finito» sul singolo chiude il suo resoconto a quell'ora e lo toglie da «Segnala». La sessione continua. «Termina guida» chiude tutti i presenti come `completed`.
- **Chi arriva tardi o viene aggiunto dopo**: entra dal roster, il suo resoconto parte da lì.
- **Gruppo vuoto**: niente Road.
- **Più istruttori sullo stesso gruppo**: una sola sessione, la avvia il primo. Il collega vede «Road avviata da Marco» e non ne apre una seconda.
- **Segnalazione senza allievo**: non ammessa. In auto il default è chi guida, in moto l'ultimo scelto.
- **Birilli**: stessa domanda di REG-753, senza obbligo di passare a Strada.

## 6. Sotto-task

Ogni sotto-task con interfaccia parte da anteprime da approvare prima del codice.

**Blocco A: per allievo, col solo telefono dell'istruttore**

| # | Sotto-task | Punti |
|---|---|---|
| 1 | Backend: sessione di gruppo (migrazione, idoneità, avvio e ripresa, presenze all'avvio, fine con agenda allineata) | 3 |
| 2 | Backend: segnalazioni per allievo, turni, dettaglio filtrato per allievo, punti critici sull'allievo giusto | 3 |
| 3 | App istruttore: ingresso dal blocco gruppo e dall'invito, foglio «Chi c'è?», domanda Birilli | 2 |
| 4 | App istruttore: dal vivo (testata gruppo, «Alla guida» e cambio turno, «Segnala» con scelta allievo, «Ha finito») | 3 |
| 5 | App istruttore: riepilogo a persone, pagellino e ripasso per allievo | 3 |
| 6 | App allievo: «Il tuo percorso» nel dettaglio della guida di gruppo | 2 |
| 7 | Web: gruppi in Dal vivo, Oggi, Storico | 2 |
| 8 | Web: dettaglio con selettore allievo e tab Road della scheda allievo | 3 |

**Blocco B: convoglio moto**

| # | Sotto-task | Punti |
|---|---|---|
| 9 | Backend: interruttore, punti per partecipante, posizioni nel dal vivo, conservazione 12 mesi | 3 |
| 10 | App allievo: informativa, permesso, schermata «Guida in corso», invio con coda offline | 3 |
| 11 | App istruttore: moto del convoglio sulla mappa, avviso «si è staccato», inquadra tutti | 3 |
| 12 | Web: moto del convoglio in Dal vivo, traccia propria nel dettaglio | 2 |
| 13 | Doc, prova su strada e rilascio | 1 |

Totale 33 punti. Il blocco A (21) si può rilasciare da solo.

## Domande aperte

1. **Convoglio subito o seconda uscita?** Io rilascerei prima il blocco A e poi il B: il B dipende dagli allievi che aprono l'app prima di salire in moto, e traccia anche minorenni. Ti va bene l'interruttore spento di default più il consenso del singolo?
2. **Gruppi auto: il modello «chi guida adesso» è giusto?** Sto assumendo che gli allievi si alternino al volante della stessa auto e che l'allievo, dopo, veda solo il tratto dei suoi turni. Se preferisci che veda tutta l'uscita, i turni servono solo per le segnalazioni e il sotto-task 2 si alleggerisce.
3. **Gruppi moto in Birilli (il caso Robatto): Road serve davvero lì?** In piazzale mappa e convoglio non dicono niente, restano utili solo segnalazioni e pagellino per allievo. Posso lasciare la domanda di REG-753 oppure proporre in Birilli una Road senza mappa. Decide anche l'ordine dei sotto-task.

## Nota sulle doc

- Consultate: `INDEX.md` e `impact-map.md` dei due repo, `reglo-road.md`, `group-lessons.md`, `moto-lesson-type.md`, `evaluation-sheet.md`, `oggi-titolare.md`, `student-tabs.md`. Sono accurate e sono bastate per il piano.
- Lacuna: in `reglo/docs/features/group-lessons.md` le «Behaviour notes» dicono ancora capienza fissa a 3 su mobile, superata dalla capienza 1–12. La correggo quando tocco la doc.
- A piano approvato lo salvo come `plans/road/011-road-gruppo.md` nel worktree web.
