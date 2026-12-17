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

- **Fatto, fase 1 (17/12/2026)**: Home Quiz C3 e le 8 icone del quiz (commit b195096); tavola
  `/tmp/hiro-anteprime/quiz-home/10-C3-implementata.png`.
- **Fatto, fase 2 (17/12/2026, notte)**: 13 icone rifatte su Gemini (15 generazioni: il volante uscito color cuoio è
  stato rifatto scuro, il certificato rifatto senza la scritta «MEDICAL CERTIFICATE»), scontornate a 300 pt e
  ritagliate alle misure di prima: `vita/` avvertenza 64, campanella 43, certificato 64, lucchetto 64, moneta 44,
  orologio 64, salvadanaio 76, stella 64 + `stella-hero` 144 (stesso originale), tessera 64, volante 64; `morale/`
  espresso, piantina, trofeo 84. Nessun `w`/`h` da cambiare (`WARM_ART.volante` 1×1, `PracticeHome` tessera ratio 1).
  Tavola `/tmp/hiro-anteprime/fase2/tavola-prima-dopo.png`; sorgenti in `/tmp/hiro-anteprime/fase2/` (raw, hi, prompt).
  Docs: §1.6 (inventario + «No text, no letters»), impact-map (riga dei PNG di `vita`/`morale`, `vita/esame`).
- **Da far decidere a Tiziano (fase 2)**:
  - la stella è uscita su un piedistallo: somiglia a un premio, vicina al trofeo; si può rifare senza base domani;
  - la campanella era la copia della `bell-3d` della web app (REG-672): ora è diversa dal web. Tenerla (e semmai
    portarla sul web) o tornare a quella del web?
  - la campanella è alta e stretta: nel quadrato da 43 pt appare piccola come prima.
- **Feedback di Tiziano sulla fase 2 (17/12/2026)**: approvate 9 icone su 13. Campanella e piantina tornate a quelle di
  prima (ripristinate da git); la stella va rifatta (niente piedistallo né base, stella semplice dorata calda, pochi
  dettagli); il lucchetto va rifatto più semplice (1–2 materiali, niente chiave rossa). Per la fase 3: dettaglio
  realistico ma non sovraccarico, pochi colori, forme leggibili a 64 pt.
- **Fatto (17/12/2026, notte)**: card di «Continua a studiare» 1:1 all'anteprima C3: quadrate 118 con l'esame
  fissato e 200 senza, raggio 16, titolo 14/500 a 8, riga 13/17 su due righe (`QuizZoomCard rail`, `SkRail r`).
  Confronto `/tmp/hiro-anteprime/fase2/c3fix/confronto.png`. **Approvate da Tiziano così come sono** (17/12/2026):
  l'icona dentro la card resta al 60% (nell'anteprima 78%), non va ingrandita.
- **Fatto, fase 4 (17/12)**: capitoli 4–25 tutti in app e approvati (commit 6ee8019, 9228542, 7a48e7e, 1484401,
  562e81c e 12–15). Cap. 4 = disco ricolorato blu (versione A). Sorpasso (15): approvato, ma Tiziano vuole vedere
  un'alternativa più immediata (due auto, una che supera l'altra) → `altre/prompt/17-sorpasso.txt`, in coda.
- **Fatto, fase 3 riaperta (17/12)**: in app (commit «Altre icone in stile Airbnb»): cartellino, chiavi, festa,
  fotocamera, leva, moto, penna, polaroid, scambio, telefono, timbro + timbro-grigio (desaturato), torta (icons3d-ai);
  stella + stella-hero, lucchetto (vita); capitolo 15 = l'alternativa con le due auto (scelta di Tiziano). Riuso:
  agenda → `quiz3d/calendario`, certificato → `vita/certificato` (warm.tsx, PracticeHome, HomeSections,
  WaitingRoom; design-system tabella concetti). Clessidra: resta la VECCHIA (scelta di Tiziano).
- **In corso**: busta BIANCA col sigillo rosso, ricolorando la nuova (`altre/out/busta*`) senza rigenerarla; tavola
  della sola busta a Tiziano. Stella: Tiziano pensa di toglierla (usata come pagellino), per ora resta.
- **Prossimo passo**: finire i capitoli 16–25 (prompt pronti in `/tmp/hiro-anteprime/capitoli/prompt/`), tavole
  vecchia|nuova ogni 5–6. Nell'app NIENTE senza l'ok di Tiziano (cap. 4 colori e 12–15 ancora da guardare). Finiti i
  capitoli: tavola con TUTTE le altre icone 3D (icons3d-ai, stella, stella-hero, lucchetto), ognuna col suo nome, poi
  FERMARSI. Stella, stella-hero, lucchetto e `assets/icons3d-ai` NON si rigenerano finché Tiziano non dice quali.
  Ogni Subject chiuso da «No text, no letters anywhere.»; max ~15–20 generazioni al giorno.
- **Decisioni**:
  - niente scritte nelle icone (Tiziano 17/12): ogni Subject finisce con «No text, no letters anywhere.»;
  - il volante resta SCURO (corona nera), mai color cuoio;
  - C3 approvata; le icone web e quelle di Road restano fuori;
  - un'icona per chat, con usa_il_mac a controllo completo e senza `app`;
  - il calendario si scrive in codice sopra la pagina vuota;
  - i PNG restano pieni, perché la quantizzazione sporca l'ombra: circa 0,3 MB per icona a 170 pt;
  - SUPERATA (Tiziano 17/12/2026): il carosello è 1:1 all'anteprima, 118 con l'esame fissato e 200 senza;
  - la simulazione dalla Home apre le schede d'esame in push (niente zoom da una card con l'ombra).
- **File toccati**:
  - `src/screens/AllievoTheoryHomeScreen.tsx`, `src/screens/quiz/quizUi.tsx`, `src/components/v2/TabPage.tsx`;
  - `assets/quiz3d/*`, `assets/vita/esame*`, `assets/icons/chapters/chapter-0[1-3]*`;
  - `docs/design-system.md`, `docs/features/quiz-theory.md`, `docs/assets/icone-3d/ritaglia.py`,
    `docs/assets/icone-ref/airbnb-*.png`.
  - fase 2: `assets/vita/{avvertenza,campanella,certificato,lucchetto,moneta,orologio,salvadanaio,stella,stella-hero,tessera,volante}*`,
    `assets/morale/{espresso,piantina,trofeo}*`, `src/screens/bookingExceptionParts.tsx` (commento), `docs/impact-map.md`.

## Prompt della fase 2 (Subject; prima il blocco STILE di §1.6)

- **avvertenza**: an Italian road warning triangle sign: a glossy enamel-painted steel triangle with a thick bright red border and a warm sunny yellow face, a big black exclamation mark printed on it, rounded corners, small visible bolts and a slightly bevelled metal edge, standing on its own small fold-out steel stand. Many small realistic details.
- **campanella**: a classic polished brass hand bell (like a school bell or reception bell) with a turned dark walnut wooden handle on top, a warm golden shiny brass body with subtle reflections and fine engraved rings near the rim, the small brass clapper visible inside, slightly tilted as if ringing. Many small realistic details.
- **certificato**: a medical certificate: a cream paper sheet with a red cross emblem at the top, only thin grey placeholder lines instead of text and a simple dark brown ink squiggle as signature, an embossed gold seal with a red ribbon at the bottom corner, clipped to a warm coral-red clipboard with a brushed brass clip, with a doctor's stethoscope with green rubber tubing and polished steel chestpiece lying across it. No text, no letters, no words anywhere: no readable writing at all. Many small realistic details.
- **lucchetto**: a sturdy padlock: a warm brass and copper body with brushed metal finish, a polished steel shackle, a small keyhole, and a little brass key with a red silicone cap inserted in the lock, small engraved lines and screws on the body. Many small realistic details.
- **moneta**: one single thick golden euro-style coin standing slightly tilted on its edge, polished warm gold with a fine ridged rim and an embossed star in the middle, realistic metal reflections. Many small realistic details.
- **orologio**: a classic twin-bell mechanical alarm clock: a glossy tomato-red enamel body, two polished brass bells on top with a small brass hammer between them, a cream-coloured dial with clear black numbers 1 to 12 and black hands, a glass cover with a subtle reflection, small brass feet. No text and no letters anywhere, only the clock numerals. Many small realistic details.
- **salvadanaio**: a ceramic piggy bank in warm glossy coral pink, with a coin slot on its back and a shiny gold coin half inserted in the slot, small ears, a round snout and little legs, subtle glaze reflections. No text, no letters anywhere. Many small realistic details.
- **stella**: a single five-pointed star award: a chunky polished star made of warm golden-yellow enamel over brass, with soft rounded bevelled edges and a subtle faceted rim, slightly tilted, realistic metal reflections. No text, no letters anywhere. Many small realistic details.
- **tessera**: a personal ID card: a slightly thick plastic card in warm cream and terracotta-orange tones, with a small printed portrait photo of a generic person seen from behind or as a silhouette (no face details), a few printed grey bars instead of text, a small gold chip, attached to an orange woven lanyard clip with a brushed metal clasp. No text, no letters anywhere. Many small realistic details.
- **volante**: a modern car steering wheel with a DARK rim: deep charcoal-black perforated leather rim with contrasting warm orange stitching, brushed aluminium spokes with small multifunction buttons, a dark graphite centre hub (no logo), seen in three-quarter view. The rim and hub stay dark (this is the dark steering wheel), warmth only from the orange stitching and metal details. No text, no letters anywhere. Many small realistic details.
- **espresso**: an Italian espresso cup: a small glossy ceramic cup in warm terracotta orange on a matching saucer, full of espresso with a rich golden crema, a little silver teaspoon and a wrapped sugar sachet on the saucer, a thin wisp of steam. No text, no letters anywhere. Many small realistic details.
- **piantina**: a small potted plant: a terracotta clay pot with a slightly rough texture and a saucer, dark soil, a young plant with several glossy fresh green leaves of different sizes, one new leaf just unfurling. No text, no letters anywhere. Many small realistic details.
- **trofeo**: a classic trophy cup: a polished gold cup with two curved handles, fine engraved decoration on the rim, on a dark walnut wooden base with a small brass plate (no text). No text, no letters anywhere. Many small realistic details.
