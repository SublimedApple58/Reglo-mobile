# 015 — Icone 3D in stile Airbnb + Home Quiz C3

Avviato il 16/12/2026. Tiziano ha approvato le 8 icone nuove della Home Quiz («bellissimo, perfetto») e la
proposta C3 della Home Quiz. Le tavole sono `/tmp/hiro-anteprime/quiz-home/07-proposta-C3.png`, `08-icone-prima-dopo.png`
e `09-C3-icone-nuove.png`.

## Obiettivo

1. La Home Quiz diventa la variante **C3**:
   - **Esame fissato**: una sola card protagonista, «Tra N giorni · Esame di teoria · data», con il calendario 3D, la
     prontezza a barra sottile e il bottone nero «Simulazione d'esame».
   - **Esame non fissato**: niente card e niente calendario. In cima «Continua a studiare» con card grandi; la
     simulazione è una riga-card di livello 2 con la prontezza.
   - Poi «Allenati», i numeri, «Da migliorare» e «Le ultime prove».
   - Niente titolo «Quiz» e niente card del fascicolo.
2. Tutte le icone 3D dell'app si rifanno su Gemini nello stile Airbnb approvato: realistico e dettagliato, con
   colori un po' più accesi come la busta della spesa di Airbnb. Niente blu, PNG trasparente.
3. Un concetto ha una sola icona, che si riusa ovunque. La postazione d'esame sostituisce `assets/vita/esame.png` in
   tutta l'app.

## Perimetro delle icone (inventario del 16/12)

- **Fatte, approvate**: pericolo (cap. 2), strada (cap. 1), divieto (cap. 3), libri (studio/Esercitazione), ripasso,
  schedario (Tutti gli argomenti), postazione d'esame, calendario dell'esame.
- **`assets/vita`**: avvertenza, campanella, certificato, lucchetto, moneta, orologio, salvadanaio, stella (anche
  `stella-hero`), tessera, volante. `volante-grigio` non è usato.
- **`assets/icons3d-ai`**: agenda, barriera (anche `barriera-grande`), biglietto, busta, cartellino, chiavi, clessidra,
  festa, fotocamera, leva, moto, penna, persone, polaroid, scambio, telefono, timbro (anche `timbro-grigio`), torta.
  `certificato` è un doppione di quello di `vita`; `pin` non è usato.
- **`assets/morale`**: espresso, piantina, trofeo.
- **Capitoli della teoria** (`assets/icons/chapters/`): i capitoli dal 4 al 25.
- **Fuori perimetro**:
  - le icone condivise con la web app (`assets/web/`, REG-672): cambiarle solo sul mobile romperebbe la regola;
  - le auto, le moto e i segnali di Road: viste dall'alto per la mappa, eccezione di Road;
  - le varianti grigie, che si ricavano dalla colorata.

## Fasi

1. **Home Quiz C3 e icone del quiz**:
   - PNG trasparenti delle 8 icone in assets, `QUIZ_ART` e capitoli 1–3;
   - postazione d'esame al posto di `vita/esame.png`;
   - calendario con il numero sopra;
   - Home C3 nei due stati, senza la card del fascicolo;
   - §1.6 aggiornata col nuovo blocco STILE;
   - cattura nel simulatore e HIRO_SHOT.
2. **Icone di `vita` e `morale`** (13): generazione, scontorno, sostituzione e tavola prima|dopo.
3. **Icone di `icons3d-ai`** (18): come la fase 2.
4. **Capitoli della teoria 4–25** (22): come la fase 2.
5. **Chiusura**: tavola prima|dopo complessiva, docs e controllo nel simulatore delle schermate principali.

Gemini rifiuta dopo circa 15 generazioni al giorno, quindi le fasi 2–4 possono andare su più giorni.

## Stato

- **Fatto, fase 1 (17/12/2026)**:
  - le 8 icone sono nell'app: postazione d'esame in `assets/vita/esame.png` (170 pt, vale per tutta l'app),
    `assets/quiz3d/` (libri, ripasso, argomenti, calendario a pagina vuota), capitoli 1–3 con @2x/@3x;
  - `QUIZ_ART.topics` nuovo; `ExamCalendar` scrive «TRA · N · GIORNI» sopra la pagina vuota;
  - `QuizCover` da 150 a 200 (le icone ritagliate stanno al contorno);
  - `TabPage` ha il `title` facoltativo;
  - Home Quiz C3 nei due stati, senza la card del fascicolo (resta il momento di fine fascicolo);
  - design-system §1.6 aggiornato: nuovo blocco STILE con i colori più accesi, reference Airbnb in
    `docs/assets/icone-ref/airbnb-*.png`, `ritaglia.py`, calendario;
  - `docs/features/quiz-theory.md` aggiornato;
  - verificato nel simulatore (Sofia, staging): stato fissato con forzatura locale della data (tolta) e stato
    non fissato vero; tavola `/tmp/hiro-anteprime/quiz-home/10-C3-implementata.png`.
- **In corso**: niente, in attesa del via per la fase 2.
- **Prossimo passo**: fase 2. Generare su Gemini le icone di `assets/vita` (avvertenza, campanella, certificato,
  lucchetto, moneta, orologio, salvadanaio, stella, tessera, volante) e `assets/morale` (espresso, piantina,
  trofeo), con il blocco STILE di §1.6, il `Subject` dell'oggetto di oggi e le 2 reference Airbnb. Poi scontorno
  (`scontorna.py --pt 300`), `ritaglia.py` alla misura del file di oggi (controllare le dimensioni di ogni file e
  degli eventuali `w`/`h` in `vitaArt.ts`/`moraleArt.ts`) e tavola prima|dopo.
- **Decisioni**:
  - C3 approvata; le icone web e quelle di Road restano fuori;
  - un'icona per chat, con usa_il_mac a controllo completo e senza `app`;
  - il calendario si scrive in codice sopra la pagina vuota;
  - i PNG restano pieni, perché la quantizzazione sporca l'ombra: circa 0,3 MB per icona a 170 pt;
  - il carosello resta della misura Airbnb (165) in entrambi gli stati: l'anteprima aveva card da 118 con
    l'esame fissato;
  - la simulazione dalla Home apre le schede d'esame in push (niente zoom da una card con l'ombra).
- **File toccati**:
  - `src/screens/AllievoTheoryHomeScreen.tsx`, `src/screens/quiz/quizUi.tsx`, `src/components/v2/TabPage.tsx`;
  - `assets/quiz3d/*`, `assets/vita/esame*`, `assets/icons/chapters/chapter-0[1-3]*`;
  - `docs/design-system.md`, `docs/features/quiz-theory.md`, `docs/assets/icone-3d/ritaglia.py`,
    `docs/assets/icone-ref/airbnb-*.png`.
