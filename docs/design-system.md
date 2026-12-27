# Reglo Mobile — Design System

> ## ⚠️ PRIORITÀ ASSOLUTA PER OGNI LAVORO DI FRONTEND (web, Aula, mobile) — Tiziano, 18/12/2026
> In quest'ordine, senza eccezioni, anche nel ritocco più piccolo:
> 1. **FLUIDITÀ.** Smoothness, zoom dove serve, nessuno scatto e nessun fotogramma fermo. Il tocco anima subito sul thread UI e il contenuto arriva dopo, in dissolvenza (150-200 ms). Le viste restano montate e i dati sono prefetchati. Niente skeleton se i dati ci sono già, e la transizione resta intatta anche quando mancano. Mai rimontaggi con key né cascate su tutte le righe al tocco.
> 2. **ESPERIENZA UTENTE.** Chiara, nativa, senza attese e senza passaggi inutili.
> 3. **DESIGN IDENTICO AD AIRBNB.** Si copia 1:1 la schermata Airbnb equivalente quando esiste. Se non esiste, si crea la nostra schermata usando il design system di Airbnb (misure, radius, tipografia, ombre, spazi, transizioni).
> Prima di dire che un lavoro di UI è pronto, registra ogni transizione toccata col bundle di produzione e controlla i fotogrammi. Gli scatti non li deve mai trovare Tiziano.

> **L'unico riferimento per la UI dell'app** (design system v2, «Airbnb per le
> autoscuole», dal 12/12/2026; piano `plans/design-system/001-design-system-v2.md`).
> Leggilo **prima** di scrivere codice UI. Token in `src/theme/v2.ts` e
> `src/theme/fonts.ts`, componenti in `src/components/v2/`.
> Il clay (REG-639) è superato: le schermate che lo usano ancora sono elencate
> in §5 e si portano qui quando si toccano, senza estenderlo.

Indice: §0 Principi · §1 Fondamenta (colore, tipografia, spazi, raggi, ombre,
icone) · §2 Componenti · §3 Pattern per schermata · §4 Movimento e
caricamento · §5 Migrazione e vecchi rimandi.

---

## 0. Principi

### 0.1 Regole comuni a tutte le piattaforme Reglo

> **Blocco condiviso.** Queste regole sono identiche nei design system di
> tutte le repo Reglo: `docs/design-system.md` della web app `reglo/` e
> dell'app `reglo-mobile/`, `docs/regole-ui.md` del CRM `reglo-crm/` e del
> sito `reglo-landing/`. Se ne cambi una, aggiornala in tutti e quattro i file
> nello stesso giro.
> Dove una regola più vecchia di questo documento dice altro, vince questo
> blocco.

1. **Premium, mai «AI slop».** La qualità premium viene prima dell'aderenza
   rigida al design system: se un componente esistente produce un risultato
   mediocre, si migliora il componente, non si accetta il risultato.
2. **Bianco e nero.** Sfondo bianco puro (al massimo un bianco appena caldo),
   mai grigi o crema come fondo pagina. Testi e CTA neri. Il colore arriva solo
   da icone 3D colorate e foto.
3. **Niente blu né navy.** I blu scuri diventano nero, gli azzurri grigi
   neutri. Restano solo le tinte già approvate dove portano un dato (es.
   verde/rosa/giallo delle categorie in agenda, stati verde/rosso/ambra).
4. **Niente pillole, tag, badge, eyebrow decorativi**, niente pallini colorati
   con scritte maiuscole, niente chip messi a caso. L'informazione secondaria
   va in righe discrete o nella gerarchia tipografica.
5. **Niente scritte superflue**: niente sottotitoli, didascalie o righe di
   servizio sopra o sotto gli elementi se non sono indispensabili.
6. **Gerarchia a 3 livelli.** Livello 1: UNA sola cosa protagonista per
   schermata, in una card grande, scelta con una scala di priorità. Livello 2:
   al massimo 1–2 card piccole. Livello 3: solo righe, sezioni e tipografia.
   Mai muri di card.
7. **La «vita» si dosa per importanza.** Nessuna pagina asettica, ma più cura,
   3D e vivacità alle schermate chiave, meno alle secondarie. Micro-copy
   caldo, stati vuoti illustrati, piccoli momenti di gioia; mai pacchiano.
8. **Animazioni: niente compare o sparisce di botto.** Ogni cambio di stato,
   card, foglio, banner e lista è animato. Veloci e fluide: **200–300 ms**,
   easing morbido, spring molto smorzate, **nessun overshoot o rimbalzo
   visibile**. Mai animazioni lente.
9. **«Riduci movimento» non spegne niente.** `prefers-reduced-motion` non deve
   spegnere né ridurre animazioni e transizioni. Niente `useReducedMotion` per
   decidere se animare, niente `MotionConfig reducedMotion="user"`, niente
   media query `prefers-reduced-motion` che azzerano o accorciano le
   animazioni.
10. **Caricamenti**: skeleton sobri nello stile del prodotto ovunque ci siano
    dati o immagini. Contenuti e foto entrano con una dissolvenza veloce.
    Immagini in cache, con placeholder.
11. **Raggio coerente di bottoni e CTA** in tutto il prodotto: nel dubbio, la
    CTA più tonda che abbiamo (capsula).
12. **Liste e selezioni pensate per numeri reali** (decine di allievi, tante
    auto, migliaia di autoscuole): ricerca, suggeriti, sezioni. Mai chip o
    segmenti che non scalano.
13. **Mockup di dispositivi** nei materiali: realistici al 100% oppure niente
    cornice. Mai mockup approssimativi.
14. **Una correzione di UI è un principio**: si applica a tutto il prodotto
    (pagine, flussi, dialog, drawer simili), non solo all'esempio segnalato.
15. **L'anteprima di design approvata è la fonte di verità**: l'implementazione
    è identica 1:1 (impaginazione, forme, ombre, spazi, proporzioni,
    animazioni), tranne gli elementi finti del mockup (dati, status bar, testi
    segnaposto).

### 0.2 Copia di Airbnb, la funzione prima

**Reglo deve sembrare Airbnb per le autoscuole** (Tiziano, 12/12/2026). Lo
**stile** si copia 1:1: misure, raggi, ombre, tipografia, spazi, componenti.
Prima di inventare un componente si guarda come lo fa Airbnb e si misura
(schermate a 3x → pt = px / 3; la misura del testo dall'altezza delle
maiuscole, il peso dallo spessore delle aste). Non «ispirato a»: uguale.
Riferimenti in `/tmp/hiro-anteprime/ui-v2/riferimenti/` (`airbnb-esplora`,
`-viaggio`, `-profilo`, `airbnb-1..8`, `set3/` profilo e «Modifica profilo»,
`caricamento/`).

Eccezioni volute: **il nostro colore** al posto del rosa (`#222` per CTA e
accenti, lime solo come riempimento), **la nostra tab bar nativa** liquid glass
(§2.14), **niente pillole né filtri a capsula con l'icona**, niente fondo crema.

**Misure Airbnb 1:1, mai più grandi** (Tiziano 12/12/2026: «noi tendiamo a
fare tutto troppo grande»). Ogni misura si prende col righello sulla cattura
Airbnb (390 pt di larghezza, 3x: pt = px / 3) e si riporta uguale: misure,
spazi, foto, corpi del testo. Si scala in proporzione alla larghezza dello
schermo con `ab()` (`src/theme/v2.ts`: `ab(n) = floor(n × larghezza / 390)` al
mezzo punto, ferma a 430) e **non si arrotonda mai per eccesso**. I testi si
misurano sulla **larghezza delle parole**: Figtree è più largo di Cereal, a
pari corpo verrebbe più grande. Prima di dire «fatto», si rimisura la cattura
nostra contro quella di Airbnb (stesso script, numeri a confronto).

La **funzione** viene prima: per ogni schermata si sceglie il pattern Airbnb
adatto a quello che l'utente fa lì (§3), mai una schermata Airbnb a caso.
Nessuna funzione esistente sparisce o diventa più lenta da raggiungere (stessi
tocchi o meno).

### 0.3 Regole fisse dell'app

- **Bianco, nero morbido, niente blu.** Fondo bianco, testo e CTA `#222`.
  Niente blu, navy, indaco né rosa nella UI. Il colore viene dalle icone 3D,
  dalle foto e dal lime usato come riempimento (§1.1).
- **Gerarchia a 3 livelli.** UNA cosa protagonista per schermata (la card con
  la cosa da fare e la sua CTA nera), al massimo 1–2 righe-card, il resto righe
  e tipografia. Lo stesso titolo non compare due volte (schermata, card,
  sezione). Una sola illustrazione, niente icone messe a decorare ai lati.
- **Niente card decorative.** Una card esiste solo se si tocca o se è l'unica
  protagonista con contenuto vero. Un riepilogo («5 guide · 5 h · fino alle
  17:30») è una riga discreta sotto il titolo, mai una card.
- **Niente pillole, badge, tag, eyebrow, pallini colorati.** Lo stato si dice
  con una parola o con un controllo (spunta, interruttore). Unica eccezione:
  l'etichetta sulla foto (`PhotoLabel`, §2.11), solo se vera e utile.
- **Niente grassetti sparsi**: il testo è regolare, il semibold sta nei titoli
  (§1.2).
- **Il motivo di una cosa rimandata sta nella schermata**: una frase in
  tipografia vicino a ciò che va rifatto, mai un riquadro colorato con la
  barretta né titolo più sottotitolo. «Da rifare» è in nero come tutto ciò che
  è da fare.
- **La «vita» si dosa per importanza** (Tiziano 28/10/2026): più cura e 3D
  nelle schermate chiave (Agenda, «Tu», dettaglio allievo, Disponibilità),
  meno nelle secondarie; nessuna pagina asettica (almeno un numero
  protagonista, una frase umana o un'icona 3D nello stato vuoto). Micro-copy
  caldo («Buongiorno», «Tutte fatte, buon resto di giornata»).
- **L'auto 3D (`car34Art`: dal 19/12/2026 la Fiat 500 rossa, vedi «Auto 3D» in §1.6) solo dove rappresenta un veicolo vero**
  (il veicolo della guida nella card «Prossima guida», Road, sezione veicoli),
  mai come decorazione e **mai negli stati vuoti**, nemmeno quelli delle guide
  (Tiziano 10/12/2026, ribadito il 16/12/2026). Al suo posto un'altra icona 3D
  adatta (Home vuota = `vita/volante`, Guide vuota = `icons3d-ai/leva`) o niente.
- **Nativo iOS prima di tutto**: form sheet nativi (§2.6), tab bar di sistema,
  gesti di sistema, haptic.
- **Misure di tocco**: voce toccabile alta almeno 44 e toccabile per intero;
  più voci in griglia a colonne di pari larghezza.
- **Mai un'interfaccia che lascia modificare e poi rifiuta**: ciò che il server
  non accetterebbe non si propone.

---

## 1. Fondamenta

### 1.1 Colore — `V2` in `src/theme/v2.ts`

| Token | Valore | Uso |
|---|---|---|
| `V2.ink` | `#222222` | testo, CTA primaria, spunte, interruttore acceso, voce accesa della tab bar |
| `V2.ink2` | `#6A6A6A` | testo grigio: sottotitoli, spiegazioni, **valori vuoti o segnaposto**, chevron |
| `V2.ink3` | `#929292` | terziario, testo spento, placeholder dei campi |
| `V2.inkOff` | `#B0B0B0` | etichetta di un bottone spento (su `V2.fill`), come «Avanti» spento di Airbnb (video del 16/12/2026, piano 011) |
| `V2.fill` / `fillPressed` | `#F2F2F2` / `#E8E8E8` | tondi grigi, bottoni secondari, binario del segmentato, skeleton |
| `V2.line` / `lineStrong` | `#EBEBEB` / `#DDDDDD` | divisori (solo FRA le righe: l'ultima riga di una lista non ha mai il filo sotto, `ListSection` e `DossierList`) e linee dei fogli / bordo dei bottoni bianchi, interruttore spento, filo fra i numeri |
| `V2.bg` | `#FFFFFF` | fondo pagina e superfici |
| `V2.brand` | `#C8F169` | **colore tema, solo riempimento**, 2–3 tocchi per schermata (avanzamento, punto «adesso», partenza del percorso). Mai sulle CTA, con UNA eccezione (§1.1.1); mai testo lime sul bianco. **Dove Airbnb usa il suo rosa** (distintivo sull'avatar, voce attiva, notifiche, elementi evidenziati) **noi usiamo il lime, sempre** (Tiziano 12/12/2026) |
| `V2.onBrand` | `#3D5A0B` | contenuto SOPRA il lime (icone, spunte, testo, etichetta delle CTA lime): **verde scuro**, mai nero né bianco (Tiziano 13/12/2026: il lime non tocca mai il nero, §1.1.0; prima era nero `#222`) |
| `V2.brandEdge` | `#9CCB3C` | lime un po' più scuro: filo di un pallino lime su fondo chiaro, partenza nelle miniature del percorso |
| `V2.brandSoft` / `onBrand` | `#E4F8B4` / `#3D5A0B` | un dato messo in luce, al massimo una volta per schermata |

**Badge delle notifiche** (piano 011, 16/12/2026): ogni conteggio di cose da leggere (badge della tab bar, pallino della campanella `InboxBellButton`, conteggio del banner `NotificationOverlay`) è il brand dal token: fondo `V2.brand`, numero 10–11/600 in `V2.onBrand` (mai bianco né nero), anello bianco 1,5 pt intorno (il brand non tocca il nero del glifo), cerchio 18 che si allarga a capsula oltre una cifra, «9+» oltre nove. Mai rosso: il rosso `V2.danger` resta solo per errori e azioni distruttive. Entra ed esce in dissolvenza 220 ms, il numero cambia incrociato 200 ms; segnate come lette, nessuno scatto d’altezza.

**Colore brand = UN solo valore** (Tiziano 14/12/2026): `BRAND` in `src/theme/brand.ts`. Le quattro voci qui sopra (`V2.brand`, `onBrand`, `brandEdge`, `brandSoft`) sono calcolate da lì con `brandTints()` (stessa tinta; più scuro, più chiaro e la tinta scura per il testo sopra, nelle proporzioni del lime), e `withAlpha()` dà la versione trasparente. Nessun componente scrive il lime a mano: badge della tab bar (anche quello nativo), traccia di Road, pallini, CTA «brand», stelle, «oggi» e «adesso» leggono il token. Cambiando `BRAND` cambia tutta l'app (prova del 14/12 con un arancio: `/tmp/hiro-anteprime/colore-brand/`). Restano fuori, perché il colore è dentro un'immagine o non è il marchio: l'illustrazione `assets/icons/chapters/chapter-06.png` (teoria, ha del lime dentro), la palette delle categorie dell'Agenda (`agendaColors.ts`: «Lime» `#84CC16` e le tinte 31–45 min / AM sono scelte dell'utente), i colori delle passate in `roadHistory.ts` e il verde dei parchi nelle mappe (`mapStyle.ts`, `MiniMapBackdrop`). Le icone 3D, le icone della tab bar, la splash e l'icona dell'app non hanno lime.
| `V2.danger` | `#C13515` | azioni distruttive («Elimina account», «Rimuovi») ed esito sbagliato del quiz (§ colori dell'esito) |
| `V2.dangerSoft` | `#FFF1EE` | fondo tenue della risposta sbagliata nel quiz (come `--danger-soft` della sala quiz web) |

**Colori dell'esito del quiz** (Tiziano 17/12/2026, `QuizSessionScreen`, costanti in `src/screens/quiz/quizUi.tsx`): gli stessi della sala quiz web (`components/sala-quiz/sala.module.css` di `reglo`), mai un verde generico.
- **Risposta giusta** (anche quella non scelta, quando hai sbagliato): fondo `V2.brandSoft`, filo 2 e testo `V2.onBrand`. Il lime non tocca il nero (§1.1.0).
- **Risposta sbagliata**: fondo `V2.dangerSoft`, filo 2 e testo `V2.danger`.
- **L'altra tessera**: bianca col suo filo grigio, testo `V2.ink3`.
- **Titolo dell'esito**: «Giusto» in `V2.onBrand`, «Sbagliato» in `V2.danger`; «· N di fila» grigio.
- **Tessere senza icone**: niente spunta né croce, solo il testo al centro (più pulito; la posizione del testo non cambia).
- Il colore entra in dissolvenza 200 ms su uno strato a parte col suo testo colorato; scossa sull'errore invariata. In esame la scelta resta il filo nero. La griglia delle schede resta neutra (niente lime sulle superate).

Valori **compilati in nero, vuoti o segnaposto in grigio** («Da aggiungere»).
Restano le tinte che portano un dato e che sceglie l'autoscuola: colori dei
blocchi in agenda («Aspetto agenda»), auto nel colore del veicolo, stelle del
pagellino.

#### 1.1.0 Il lime non tocca mai il nero (Tiziano 13/12/2026)

Il DS v2 copia Airbnb, che punta su chiaro, aria, freschezza. Lime a contatto col nero rende il tema cupo senza accorgersene. Regola per TUTTA l'app:
- **il lime non tocca mai il nero**: niente bordi, anelli, contorni, punti al centro né contenuto `#222` sopra il lime;
- **si accosta al bianco o a sfumature di sé stesso**: anello bianco, `brandEdge` (più scuro), `brandSoft` (più chiaro), `onBrand` (verde scuro), come i colori delle categorie in Agenda;
- **testo e icone sopra il lime: verde scuro `V2.onBrand` `#3D5A0B`** (circa 6:1 sul lime pieno), mai nero, mai bianco.

Se serve distinguere due pallini lime (partenza e arrivo) si usa un lime più scuro, non il nero. Le icone accese della tab bar non usano il lime: ognuna ha i suoi colori (§ set icone, Tiziano 13/12/2026).

#### 1.1.1 Lime sulle CTA: solo la barra d'azione fissa in fondo (Tiziano 13/12/2026)

Airbnb usa il suo rosa per UNA CTA: quella della barra fissa in fondo che porta a compimento l'azione chiave della schermata («Controlla la disponibilità», «Prenota» nella scheda annuncio, «Conferma e paga»). Altrove le sue CTA sono nere `#222` («Continua» nei momenti a tutta pagina, «Avanti» nel foglio Quando, «Salva» nei moduli). Noi facciamo lo stesso col lime: `Button variant="brand"` = lime pieno, testo verde scuro `V2.onBrand` `#3D5A0B`, mai bianco (1,3:1) e, dal 13/12/2026 sera, mai nero (§1.1.0; prima era `#222`, tavola 41c).

**Regola del lime, i due soli modi di usarlo** (riferimenti di Tiziano 13/12/2026, Airbnb qui non aiuta):
1. **Pieno** (`V2.brand`, brillante): CTA della barra fissa in fondo, tondino della foto, voce accesa. Testo sopra **verde scuro `V2.onBrand`** (§1.1.0), con **font, peso e misure identici alle CTA di Airbnb** (i riferimenti lime di Tiziano valgono solo per il colore): 16/600 semibold, alta 48, raggio 12, padding 24, larga almeno 130 (misurati a 3x su «Avanti» e «Ricerca», 13/12/2026). La larghezza minima 130 vale anche per la CTA nera `primary` nelle barre fisse (copia 1:1 di «Avanti»): è nel `Button` stesso, per ogni CTA grande primaria o lime. Le icone sopra sono verde scuro `V2.onBrand`.
2. **Chiaro** (`V2.brandSoft` `#E4F8B4`): etichetta tipo «NEWS» o dato messo in luce. Il testo sopra è **lo stesso verde ma scuro** (`V2.onBrand` `#3D5A0B`), mai nero e mai lime pieno. Un'etichetta resta un'eccezione: la regola «niente pillole decorative» vale sempre, si usa solo quando l'etichetta dice qualcosa che non sta nel titolo.

Mai testo lime sul bianco, mai lime a metà strada fra i due (niente trasparenze).

Domande per decidere, tutte e tre devono essere «sì»:
1. È in una **barra fissa in fondo** (non in una card, non in mezzo alla pagina, non in alto)?
2. È la **CTA principale** di quella barra (non «Annulla», non un secondario)?
3. **Compie l'azione chiave** per cui la schermata esiste (crea, prenota), non un passo intermedio, un salvataggio di modulo o una conferma di servizio?

Oggi: lime su «Continua» della barra della bozza in Agenda (crea la guida) e su «Conferma prenotazione» nel riepilogo della prenotazione dell'allievo (prenota). Tutto il resto nero, compresi «Salva» dei fogli, «Avanti/Continua» dei passi intermedi, «Metti qui» di Road, «Avvia guida» (sta in una card). Niente lime sparso altrove: al massimo una CTA lime per schermata, e solo in quella barra.


#### 1.1.2 Lime nei calendari e nelle mappe (13/12/2026, tavole 42 e 44)
Dove Airbnb mette il suo rosa nei calendari, noi il lime, in dosi piccole:
- **Oggi** (testata della settimana, «22» rosa del calendario host): tondo 28 lime pieno, cifra verde scuro `V2.onBrand` 16/600. La **selezione** (giorni scelti, intervallo) resta nera come in Airbnb, i **puntini** dei giorni con impegni restano neri.
- **Adesso** (settimana e giorno della scuola): filo `onBrand` 1,5 e pallino lime 10 col bordo `onBrand` 1,5.
- **Stelle del pagellino**: piene lime col bordo `onBrand`, vuote contorno `onBrand`.
- **Percorso Road di giorno** (tavola 92, 13/12/2026): linea **nera** `#222` col bordo bianco sulle mappe grandi; capi = partenza tondo lime con l'anello bianco (mai nero, §1.1.0), arrivo goccia nera con la bandiera a scacchi (`RouteEndView`). Nelle miniature SVG delle liste tracciato nero e capi lime pieni con l'anello bianco, senza punto al centro: partenza `brandEdge`, arrivo lime. Dietro il tracciato la mappa inventata `MiniMapBackdrop` (13/12/2026): fondo chiarissimo e tanto vuoto, una strada principale bianca larga, due sottili, una macchia di verde e un angolo d'acqua tenui; aria, mai una griglia. Vale per ogni miniatura di percorso, allievo e istruttore: UNA miniatura sola, `RouteThumb`/`RouteTile` di `src/components/studentLesson/RouteThumb.tsx` (64, angoli 12, piano 007; la vecchia `RouteThumbStatic` dell'istruttore è stata tolta il 14/12/2026). Nei fogli la mappa del percorso sta in `RouteMapFrame` (`src/components/road/RouteMapFrame.tsx`): a tutta larghezza, alta 236, niente angoli, tasto «espandi» tondo bianco 36 in basso a destra, uguale nel foglio della guida fatta dell'allievo, nel foglio «Percorso» dell'istruttore e nei riepiloghi di fine guida. Guida senza Road in lista = tessera della zona quasi vuota con il pin della casa identico ad Airbnb (#222, casa bianca). La guida in corso tiene i suoi capi (`RoadEndpointDot` classico).
- **Mappa della home di Road** (tavola 46 A, 13/12/2026): «sei qui» = pallino lime 18 con il bordo bianco 3 e il filo `onBrand` 1,5 (`MeDot`). Il **pin scelto** (il punto più segnalato) è NERO, come il pin del viaggio di Airbnb: disco nero 48 con il simbolo su bianco (sul ripiego Apple anche il nome sotto in nero 13/600 con l'alone bianco; su MapLibre nessuna scritta, vedi sotto); gli altri pin dischi bianchi 36. Niente aloni colorati (heatmap) in nessuna mappa di Road: home, mappa dei punti critici, dettaglio del punto e foglio «Road di <Nome>» (Tiziano 13/12: «solo pin puliti come la home»; `HeatHalo` eliminato). `HotspotPin` ha la stessa forma, col nome e gli errori sotto il pin scelto. Le mappe dei punti critici usano lo stesso stile attenuato della home (`mutedStandard`, niente edifici, `ANDROID_MUTED_STYLE`).
- **Mappe di Road su MapLibre** (13/12/2026, piano `plans/design-system/002-mappe-road-maplibre.md`, tavola 49 A): tutte le mappe di Road tranne la guida in corso (copertina della home, punti critici, dettaglio del punto, «Road di <Nome>», percorso di una guida finita, giro, «Sposta», «Aggiungi segnalazione», luogo della guida) sono vettoriali MapLibre con lo stile unico pastello di `src/road/mapStyle.ts` (tessere OpenFreeMap). **Nessuna scritta** sulla mappa: niente nomi di strade e luoghi, niente edifici né viette, nessuna etichetta sotto i pin o la sede (il nome sta nella lista o nel foglio). Inquadratura stretta sui punti. Pin = gli stessi dischi della home (scelto = disco nero 48, senza fumetto); soste solo col segno; zone solo con la linea rossa, senza alone; percorsi d'esame tratteggiati; i numeri delle tappe del giro restano. Logo e attribuzione **mai sulla mappa**: «© OpenStreetMap contributors · OpenFreeMap» sta nel foglio «Informazioni» della tab «Tu» (obbligo di licenza). Su un binario senza il modulo nativo ogni mappa torna a react-native-maps (Apple col velo). La **guida in corso** (`app/road/index.tsx`, `RoadLiveCar`, `RoadGuideOverlay`) resta su react-native-maps (Tiziano 13/12).
Il lime da solo sul bianco non si legge (1,3:1): ogni lime su bianco ha il bordo o il filo `onBrand`.
### 1.2 Tipografia — `V2_TYPE` e `V2_FONT`

**Font: Figtree** (`@expo-google-fonts/figtree`, `src/theme/fonts.ts`). Airbnb
Cereal è proprietario; Figtree è il gratuito più vicino (stessa larghezza sul
titolo di una card, «a» a due piani, «g» a un piano). Con un font caricato il
peso sta nel **nome della famiglia** (`V2_FONT.regular|medium|semibold|bold`),
mai `fontWeight` (su Android non sceglie il file).

**Pesi, misurati** sullo spessore delle aste delle schermate Airbnb (set 3,
12/12/2026; asta / corpo: righe di Airbnb 0,083 = Figtree 400, titoli 0,12 =
600, nome e numeri 0,14 = 700):

- **400** per tutto il testo: voci delle righe, corpo, valori, sottotitoli,
  righe grigie, «5 da pagare». **Niente grassetti dentro le righe.**
- **600** per i titoli: testata del foglio, titoli di sezione, titolo di una
  card o riga-card, etichette dei bottoni.
- **700** solo per il titolo grande della tab. La card protagonista (nome e
  numeri) è **600**, l'etichetta sotto i numeri **400**, le iniziali nel volto
  **500** (Tiziano 12/12/2026: a 700 la card era troppo pesante). Mai 800/900.

| Token | Misura / peso | Dove (Airbnb) |
|---|---|---|
| `largeTitle` | 29,5/700, interlinea 36 | titolo della tab («Profilo») |
| `heroName` | 25/600 | nome nella card protagonista («Tiziano») |
| `title` | 25/600, a sinistra | titolo di un foglio d'azione o di un dettaglio («Modifica posizione») |
| `sectionTitle` | 18/600 | titolo di sezione di una pagina o di un foglio («I miei timbri di viaggio», «Contatti») |
| `stat` | 20/600 | numero della card protagonista («7») |
| `headline` | 18/600 | titolo di sezione con la freccia tonda (Esplora), titolo di card bianca, intervallo della settimana in Agenda |
| `subhead` | 16/600 | titolo centrato nella testata di un foglio («Modifica profilo») |
| `bodyStrong` | 14/600 | titolo di una riga-card («Check-in») |
| `body` | 16/400 nero, interlinea 24 | voce di riga, corpo, valore compilato |
| `callout` | 16/400 grigio | sottotitolo, spiegazione («Cosa vorresti fare?»), valore vuoto |
| `meta` | 14/400 grigio | riga sotto una voce di lista («Prossima guida…», «5 da pagare») |
| `caption` | 13/600 | titolo sotto la foto di un carosello |
| `footnote` | 13/400 grigio | righe sotto la foto, sottotitolo di riga-card, città sotto il nome |
| `statLabel` | 12/400 | etichetta sotto il numero («viaggi») |
| `button` | 16/600 | CTA |
| `buttonSmall` | 14/600 | bottoni secondari, a capsula e piccoli («Mostra tutti», «Modifica») |

Tutti i corpi della tabella sono le misure di Airbnb a 390 pt e passano da
`ab()`. Il testo sotto le foto dei caroselli e il sottotitolo delle righe-card
restano a 13 (Tiziano 12/12/2026), anche se il righello su Airbnb dà 12. Cifre che cambiano: `fontVariant: ['tabular-nums']`.

### 1.3 Spazi

| Cosa | Misura | Dove |
|---|---|---|
| Margine laterale di pagina e fogli | 24 | `V2_GUTTER` |
| Bottoni in testata dal bordo | 16 | `V2_HEADER_INSET` |
| Titolo grande della tab | 66 sotto l'area sicura (comandi tondi a 6) | `TabPage` |
| Fra card in carosello e fra righe-card | 12 | `V2_GAP` |
| Fra sezioni di una pagina | 40 (titolo di sezione 22) · ~36 (sezione Esplora) | `ListSection`, `V2_SECTION_GAP` |
| Riga di lista | alta 72 (20 sopra e sotto), icona 24 + 16 al testo | `ListRow` |
| Testata di foglio · dalla linea del piede alla CTA | 60 · 16 | `FormSheet` |
| Fra bottoni impilati | 16 | foglio d'azione |

### 1.4 Raggi

| Raggio | Dove | Token |
|---|---|---|
| 24 | card protagonista | `V2_RADIUS_HERO` |
| 20 | card bianche, righe-card, foto e mappe in lista | `V2_RADIUS` |
| 12 | **CTA e bottoni a tutta larghezza** (non capsula, Tiziano 12/12/2026), bottoni piccoli, miniature, campi | `V2_CTA_RADIUS`, `V2_RADIUS_SMALL` |
| 10 | etichetta sulla foto | `PhotoLabel` |
| capsula | tondi (40), bottone testuale in testata («Modifica»), segmentato, interruttore, bottoncino «Modifica» sul volto | — |

### 1.5 Ombre e profondità — `V2_SHADOW`

La profondità dice **«questo si tocca» o «questo sta sopra»**, mai «questo è
importante». Niente clay: niente luci interne, riflessi o ombre interne; il 3D
sta solo nelle icone e nelle illustrazioni.

| Preset | Valori | Dove |
|---|---|---|
| `card` | filo 0/0/1 α.035 + 0/6/24 α.11 | superfici bianche sopra il fondo che si toccano: righe-card, pannelli, l'unica protagonista con contenuto vero |
| `float` | 0/1/3 α.05 + 0/8/24 α.12 | ciò che sta in primo piano: «+» che galleggia, bottoncino «Modifica» sul volto, X sopra una foto, barra fissa |
| `thumb` | 0/1/2 α.06 + 0/2/6 α.06 | cursore del segmentato, pallino dell'interruttore, etichetta sulla foto |

**Piatto**, senza ombra né bordo: foto e mappe in lista (comprese le card che
si aprono con lo zoom), titoli, righe di lista, bottoni, tab bar. Le card in
carosello restano piatte anche se in Airbnb hanno un'ombra leggerissima: lo
zoom nativo nasconde la sorgente e l'ombra sparirebbe e ricomparirebbe.

Tecnica: `boxShadow` nativo (array, al massimo 3 livelli); il nodo con l'ombra
ha `backgroundColor` e `borderRadius` propri e `overflow: 'hidden'` sta su un
figlio; mai animare un'ombra. Ombra tagliata: un antenato con `overflow:
'hidden'` (compensare con padding e margine negativo) o una cella di
`FlatList` successiva con fondo pieno (lo spazio per l'alone sta DENTRO la
cella con la card).

**Pulsanti flottanti** (Tiziano, 14/12/2026): un token unico `V2_SHADOW.fab` (corta, diffusa, leggera, come «Mappa» di Airbnb sopra la lista; niente bordo né volume finto) per «+ Nuovo» dell'Agenda, i tondi sopra foto e mappe (`IconButton onImage`) e i comandi tondi di Road. Su un pulsante animato l'ombra va su una vista interna ferma: sulla vista animata si perdeva. **Menu a tendina**: le voci arrivano fino al bordo e il fondo della voce premuta è ritagliato dal raggio del menu (clip interno, ombra fuori), come i menu nativi iOS.

### 1.6 Icone

**Icone a linea** (Ionicons `*-outline`, monocromatiche `#222`; 24 nelle
righe, 20 nei tondi): per i **comandi** (X, indietro, cerca, chevron, «+»,
centra, filtro) e a sinistra delle **righe di profilo e impostazioni** (Airbnb
«Modifica profilo»: icona 24, 16 al testo). Il chevron è grigio. Niente icone a
linea dentro card o etichette.
**Indietro e X sono nudi** (Tiziano 15/12/2026): niente tondo grigio dietro.
`BackArrow` (`src/components/v2/BackArrow.tsx`) è l'UNICA freccia indietro della
v2: chevron a linea `#222` (glifo 7 × 13, tratto 1,75, punte tonde), bersaglio
tattile 44 pt, glifo allineato al margine del titolo (il bersaglio si allarga a
destra). Fa coppia con `CloseX` (la X nuda dei fogli). Il tondo resta solo
per X e altri comandi in sovrimpressione (`IconButton onImage`, il «ingrandisci»
sulla mappa della guida fatta): tondo GRIGIO pieno 40 `#F2F2F2`, piatto, SENZA
ombra (Tiziano 16/12/2026: **mai bianco con l'ombra**). La freccia indietro invece
è SEMPRE nuda, anche sopra le copertine delle pagine zoom (bersaglio 44; `onImage`
di `BackArrow` non cambia più l'aspetto). Unica eccezione confermata: i comandi
tondi bianchi sulla mappa della guida Road in corso. `IconButton icon="chevron-back"` non si usa più.
**Cornetta del telefono** (Tiziano 13/12/2026): una sola sagoma morbida e
dritta (variante «c»), in due versioni di `LineIcon`: `phone` a linea nelle
righe (Profilo, «Tu», dettagli: lì le icone sono tutte a linea) e `phoneFill`
piena nei tondi grigi (`IconButton` «Chiama» del dettaglio guida).

**Icone 3D**: solo in due modi — **piccole** come miniatura di una riga-card
(§2.9: nella card bianca riquadro grigio `#F7F7F7` 64 raggio 12 con l'icona 40,
nella card-suggerimento grigia icona 48 sul fondo; **il PNG sempre col fondo
trasparente, mai un fondo bianco suo**: Tiziano 16/12/2026, «riquadro grigio sì,
fondo bianco del PNG no») e **grandi** (**170 pt**, misura di Airbnb: 510 px a 3x) al centro di un
momento a tutta pagina (stato vuoto, attesa, novità, momenti dei flussi, §3.4). Mai da sole in una card senza contenuto, mai ai lati
come decorazione, mai nelle card che si aprono (lì c'è la foto o la mappa).
Le loro animazioni proprie (il calendario che sfoglia, la porta che si apre)
arriveranno più avanti con dei video.

#### Icone 3D — regole, inventario e metodo

**Regole (Tiziano, 28/10/2026):**

0. **Prima di generare un'icona nuova, controlla se esiste già nella web
   app** (`../reglo/public/images/`: `nav/`, `menu/`, `settings/`, `3d/`,
   `road/`; sorgenti più grandi delle stesse in `../dashboard/images/`) e
   nella tabella «Icone condivise con la web app» qui sotto. Se c'è un
   equivalente si usa QUELLO (REG-672, Tiziano 30/10/2026), anche se una
   versione mobile esiste già.
1. **Meno icone possibili.** Un'icona c'è solo se porta informazione che il
   testo non dà, o dove il testo non ci sta (la mappa), o dove dà la «vita»
   dosata di §0.3. Una CTA nera non ha disegnino.
2. **Le icone che restano sono 3D di alta qualità, generate con l'AI in uno
   stile unico** (blocco STILE qui sotto). Mai icone di pacchetti pronti.
   **Microsoft Fluent 3D Emoji bandite e tolte dall'app**: mai riaggiungerle.
3. **Colori caldi, niente parti grandi nere, niente blu** (anche i cartelli
   che in Italia sono blu si rendono in bianco/nero/grigio o con un oggetto).
   Eccezione: le auto nel colore vero del veicolo.
4. **Sempre PNG TRASPARENTI** (RGBA, `@2x`/`@3x`), mai JPG né fondo bianco
   pieno: su una riga premuta il fondo bianco diventava un quadrato bianco
   («orrendo», giro pagamenti 28/10). L'ombra di contatto resta come velo
   semitrasparente che sfuma prima del bordo.
5. Icone monocromatiche (SF Symbols / Ionicons) solo per i comandi: X, cerca,
   chevron, indietro, «+», «centra», filtro. La tab bar resta a glifi.
6. `<Icon3D source={…} size={…} />`: solo `source`, mai `tintColor`.

**Icone condivise con la web app (REG-672, 30/10/2026)** — copie in
`assets/web/<stesso percorso di public/images>`, con `@2x`/`@3x` ricavate dal
PNG del web (mai ingrandite oltre la sorgente). Si cerca QUI prima di
generare. Il registro resta quello del set (`VITA_ART`, `MORALE_ART`,
`markerArt`, `lessonArt`): cambia solo il file.

| Mobile (chiave / punto d'uso) | File mobile | Web (`public/images/`) | Note |
|---|---|---|---|
| `VITA_ART.edificio` (Teoria) · `drive/sede-mancante` · `StudentSettingsSheet` | `web/settings/sede-autoscuola` 96 pt | `settings/sede-autoscuola.png` | nell'app SENZA l'auto parcheggiata (10/12/2026) |
| `VITA_ART.termometro` (Malattia) | `web/settings/malattia-icon` 84 pt | `settings/malattia-icon.png` | idem, fondo reso trasparente |
| `MORALE_ART.aeroplanino` (notifiche vuote) | `web/settings/notifica-inviata` 84 pt | `settings/notifica-inviata.png` | fondo bianco: solo su fondo bianco (`ClayEmpty`) |
| `ROAD_ASSETS.road` (emblema Road) | `web/nav/road-3d` 46 pt | `nav/road-3d.png` | emblema di prima: il segnaposto su strada della web (20/12/2026) NON piace a Tiziano, non usarlo |
| `KEY_ART` «Primo accesso» (`FirstAccessSteps`, passo numero) | `web/3d/chiave-3d` 72 pt | `3d/chiave-3d.png` | sorgente 264 px (@3x = 88 pt) |
| **Al contrario: dal mobile al web** (Tiziano 30/10) — auto Road 3/4 e dall'alto (10 tinte), stella, razzo | `assets/road/cars/auto-{34,su}-<tinta>` (@3x), `vita/stella@3x`, `icons-3d/rocket` | `road/cars/auto-{34,su}-<tinta>.png`, `menu/feedback-mid.png`, `menu/dai-un-boost.png` | sul web sono le copie dei PNG mobile (stessi file @3x): qui restano i file mobile |
| Capitoli teoria · `stat-quizzes` | `icons/chapters/`, `icons/stat-quizzes` | `3d/chapters/`, `road/f-alt.png` | già identici byte per byte |

**Restano mobile di proposito** (scelte di Tiziano 30/10): le 12 segnalazioni
Road `assets/road/f-*`, `s-*` (il web usa ancora le Fluent con il blu: semmai
si portano le mobile sul web); salvadanaio vuoto/pieno (il web ha solo il
maialino rosa vuoto a 176 px); TUTTE le auto (Road 3/4 e dall'alto;
`icons3d-ai/auto` è stata eliminata con REG-819, resta solo `car34Art`), la stella e il razzo — queste quattro
sono state portate anche nella web app al posto delle sue. Tutto il resto non
ha un equivalente sul web.

**Un concetto = una sola icona** (Tiziano, 14/12/2026). Mai due icone simili ma diverse per la stessa cosa:
prima di usarne una cerca quella già in uso per quel concetto e riusala. Tabella di riferimento:

| Concetto | Icona (l'unica) | Tolte il 14/12/2026 |
|---|---|---|
| Guida / volante | `vita/volante` (scuro; grigio = `volante-grigio` per lo stato non raggiunto) | `icons3d-ai/volante` (corona marrone e centro bianco): **bandito** |
| Le tue guide vuote (tab Guide) | `icons3d-ai/leva`, la leva del cambio (PNG 365 × 525 @3x dall'originale Gemini 2048, 16/12/2026) | l'auto con la «L» (§0), mai negli stati vuoti |
| Esame di teoria (e simulazione) | `vita/esame` (banco col computer e la sedia, da Tiziano il 14/12/2026; 96 pt) — SOLO l'esame di teoria, la simulazione e le voci generiche «Esame» | la cartellina con l'auto (stesso file, sostituita il 14/12), `icons/cta-exam`, tocco `morale/esame`, `icons3d-ai/esame` |
| Esame di guida | `vita/esame-guida` (`VITA_ART.esameGuida`: strada d'esame con la 500 bianca e i coni, Gemini 27/12/2026, piano allievi/005; spenta `timeline/esame-guida-spento`) — ovunque compaia l'esame di guida | il diorama di Road Exam (`road/exam/hero`, = capitolo 1 della teoria) e la postazione |
| Persone: allievi e guide di gruppo | `icons3d-ai/persone` (tre persone in piedi, da Tiziano il 14/12/2026; 96 pt) — l'unica | la vecchia `persone` (stesso file, sostituita il 14/12) |
| Pagellino | `vita/stella` (`VITA_ART.pagellino`) | prima la cartellina dell'esame |
| Contratto (fascicolo) | `icons3d-ai/cartellino`, foglio giallo firmato (`VITA_ART.contratto`, `WARM_ART.contratto`) | `icons3d-ai/contratto` (era la cartellina dell'esame), `vita/cartellina` nella card |
| Studio / teoria | `web/plan/icon-licenza` (libri) | `icons/study-books`, `icons/cta-practice` (tocco viola), `icons3d-ai/blocconote` (tappa Teoria in attesa) |
| Iscrizione / pratica / «Sistemato» | `icons3d-ai/timbro` (`VITA_ART.iscrizione`; tappa futura `timbro-grigio`) | `vita/cartellina` e `cartellina-grigio` (cartellina con la spunta, simile a quella dell'esame) |
| Tempo | `vita/orologio` | `icons/stat-countdown` |
| Attesa / tempo scaduto | `icons3d-ai/clessidra` (sala d'attesa, «Tempo scaduto», codice Aula scaduto, quiz in aula finito) | — |
| Ingresso chiuso / bloccato | `icons3d-ai/barriera-grande` (manutenzione, «Posto già preso», errori dell'Aula; `barriera` piccola nel QR istruttore) | — |
| Reglo Aula (quiz in classe) | `web/3d/aula-quiz-classe-3d` (lavagna col cartello e banco, dalla web app il 20/12/2026: SOLO il quiz che va, mai su un errore) | il telefono con la spunta verde (sul web resta solo per «Contatti», che nell'app ha la cornetta a linea) |
| Foglio rosa | `vita/foglio-rosa` (`VITA_ART.fogliorosa`: foglio rosa con graffetta, timbro con l'auto e sigillo dorato, Gemini 26/12/2026, piano allievi/005; 96 pt; prompt e grezzo in `.hiro-backup/timeline-005/gemini/`) | il tesserino col cordino (`vita/tessera`), usato come segnaposto solo nelle anteprime: `tessera` resta ai documenti d'identità |
| Crediti / pagamenti | `vita/salvadanaio` | `salvadanaio-ambra`, `salvadanaio-pieno` |
| Telefono | `icons3d-ai/telefono` | `vita/telefono` (smartphone), `web/nav/segretaria-3d` |
| Busta / email | `icons3d-ai/busta` | `vita/busta` |
| Lucchetto | `vita/lucchetto` | `icons3d-ai/lucchetto` (rosso) |
| Calendario | `quiz3d/calendario` (anche `WARM_ART.agenda` e la Home allievo, dal 17/12/2026, piano 015) | `icons3d-ai/agenda` e `web/nav/agenda-3d` (stessa immagine) |
| Certificato medico | `vita/certificato` (anche `WARM_ART.certificato` e la sala d'attesa dell'iscrizione, dal 17/12/2026) | `icons3d-ai/certificato` |
| Campanella | `web/menu/bell-gold` | `web/menu/bell-3d` (stessa immagine) |
| Chiave / patente | `web/3d/chiave-3d` e `icons3d-ai/chiavi` sono la stessa immagine | — |
| Telefono (comando) | cornetta `LineIcon phone` nelle righe, `phoneFill` nei tondi grigi | Ionicon `call-outline` nel tondo «Chiama» del dettaglio allievo |
| Disponibilità (comando) | `LineIcon clock` | Ionicon `time-outline` nel tondo della Home istruttore v2 |

**Inventario:**

| Set | File | Registro | Dove |
|---|---|---|---|
| «Vita» (rifatte in stile Airbnb il 17/12/2026, piano 015 fase 2: avvertenza, campanella, certificato senza scritte, lucchetto, moneta, orologio, salvadanaio, stella e `stella-hero` dallo stesso originale, tessera, volante scuro; stesse misure di prima, prompt in `plans/design-system/015-icone-3d-airbnb.md`) | `assets/vita/` volante, esame (= pagellino), stella, orologio, **salvadanaio** (76 pt; varianti ambra e «pieno» tolte il 14/12/2026), **tessera**, **cartellina** (REG-802, eroi degli step dell'onboarding allievo, 64 pt), **certificato** (REG-862, card del fascicolo, 64 pt; prima icona con la palette dell'8/12/2026), **lucchetto** (REG-812, password della registrazione); foto `cartina-road.jpg`, `sede-foto.jpg` | `src/theme/vitaArt.ts` (`VITA_ART`) | Agenda, foglio «Nuovo», Il mio gruppo, dettaglio allievo, Ore di guida, Pagellino, malattia, dettaglio guida («Com'è andata?», stella); **Pagamenti** (hero) e riga Pagamenti del dettaglio allievo (46 pt): salvadanaio = da riscuotere, pieno = tutto saldato |
| Road (stile Airbnb dal 19/12/2026, piano 021 fase 8) | `assets/road/`, 12 segnalazioni. Sette sono capitoli di Teoria della web app: precedenza 5, distanza 12, velocità 11, semaforo 7, parcheggio 16, svolta 14 (incrocio). Il resto è generato su Gemini il 19/12: stop senza scritte, rotonda, pedoni, specchietti, corsia, altro (post-it con la matita: il pin resta l'emblema). Esame: copertina = capitolo 1, bandiera generata. Piazzale: slalom = capitolo 9 (anche `YARD_SYMBOL`), frenata = capitolo 25; equilibrio, otto, partenza e `piazzale-hero` generati. Dall'alto: la 500 (`cars/auto-su-<colore>`) e la moto nuova (`motos/moto-su-<colore>`), 10 tinte col ricolore. Di 3/4 la 500 di `icons3d-ai/auto*`. Emblema da `assets/web/`. Prompt e grezzi: `.hiro-backup/021/gemini/` (fuori dal repo) | `src/road/markerArt.ts` | mappa, griglia segnalazioni, briefing, «Parti con» |
| Allievo / Allievi | `assets/icons3d-ai/` moto, persone, telefono, busta, agenda, scambio, blocconote, pin | `require` diretto, `src/utils/lessonArt.ts` | home allievo, gruppi, scambi, dettaglio allievo |
| Morale | `assets/morale/` espresso, piantina, trofeo (84 pt; rifatte in stile Airbnb il 17/12/2026); aeroplanino da `assets/web/` | `src/theme/moraleArt.ts` (`MORALE_ART`) | SOLO stati vuoti (`ClayEmpty`), traguardo ore |
| Web (REG-672) | `assets/web/` (tabella sopra) | registri dei set qui sopra | ovunque esista un equivalente nella web app |
| Quiz (stile Airbnb, 16/12) | `assets/quiz3d/` libri, ripasso, argomenti, calendario (pagina vuota); `assets/vita/esame.png` = la postazione d'esame (UNICA icona dell'esame); `assets/icons/chapters/chapter-01…03` (strada, pericolo, divieto) | `QUIZ_ART`, `chapterArt`, `ExamCalendar` in `src/screens/quiz/quizUi.tsx` | Home Quiz, schede, risultati, capitoli |
| Teoria (vecchie) | `assets/icons/chapters/chapter-04…25`, `review-retry`, `stat-*` | `chapterArt` | capitoli ancora da rifare (piano 015 fase 4); `review-retry`/`stat-*` non più usati |

**Formato:** segnalazioni 48 pt, righe 40 pt, «vita» 64 pt (64/128/192 px),
emblema 36 pt, auto 3/4 80×65 pt, auto dall'alto 30×46 pt. ~2–15 KB a file.

**Blocco STILE per Gemini (da incollare identico)** — stile Airbnb realistico, approvato da Tiziano il
16/12/2026 sulle 8 icone della Home Quiz (piano `plans/design-system/015-icone-3d-airbnb.md`), con la sua
correzione: colori un filo più accesi, come la busta della spesa di Airbnb:

```
Create ONE premium 3D icon image in EXACTLY the style and level of detail of Airbnb's 2025 app icons shown in the
attached reference images (luggage cart, globe, service bell, house, hot-air balloon, car rental, luggage,
groceries, "STARTS IN 7 DAYS" calendar). Match them closely: a single real-world object with realistic materials
(enamel-painted steel, brushed brass, paper, cardboard, cloth, glossy plastic, wood grain), many small believable
details, rich warm colors that are slightly more vivid and saturated, like the fresh vegetables, red apple and
kraft bag of the Airbnb groceries icon, soft diffused studio light from the top-left, gentle reflections, a soft
contact shadow just under the object. Three-quarter view from slightly above. Object centered and filling about
80% of a square 1:1 image, on a plain pure white #FFFFFF background, no floor plane, no frame, no border, no text
unless the subject asks for it. NOT cartoon, NOT flat, NOT simplified, NOT clay, NOT low-poly, no emoji style, no
faces. Mainly warm colors (reds, oranges, yellows, greens, wood, brass, kraft paper); no dominant blue anywhere;
never a mostly white, black or dark object. No logos, no watermark.
```

Poi, a capo, `Subject: …`: l'oggetto vero con i suoi materiali e i colori dei dettagli, chiuso SEMPRE da «No text, no letters anywhere.» (Tiziano 17/12/2026: niente scritte in inglese nelle icone; testo solo se è italiano e voluto, i numeri di un quadrante vanno detti a parte) (es. «an Italian road
warning sign … mounted on a short galvanized steel pole that stands on a small round concrete base»). I prompt
delle icone approvate sono nel piano 015.

> **Stile cambiato il 16/12/2026 (Tiziano: «le icone fanno schifo»).** Fino al 15/12 il blocco chiedeva oggetti
> «softly simplified» in plastica opaca, pochi pezzi lisci, con le 2 reference di Gabriele (`ref1.png`,
> `ref2.png`): uscivano icone giocattolo. Ora si copia il livello di dettaglio delle icone vere di Airbnb.
> Le icone vecchie si rifanno con questo blocco (piano 015).

**Reference di stile (allegarle a OGNI generazione):**
`docs/assets/icone-ref/airbnb-icone.png` (le icone 3D vere di Airbnb: Homes, Experiences, Services) e
`docs/assets/icone-ref/airbnb-calendario.png` (il calendario «Starts in 7 days» di Esplora). Le vecchie
`ref1.png`/`ref2.png` non si usano più.

**Metodo (approvato da Tiziano il 28/10/2026, aggiornato il 16/12/2026):**

1. **Gemini**, account Reglo, **una chat nuova per ogni immagine**: blocco
   STILE + `Subject: …` + **le 2 reference Airbnb** allegate. Si genera su bianco puro.
   Da un agente: `usa_il_mac` SENZA il parametro `app` (controllo completo da subito: col modo per app a metà
   chiede il passaggio e a Tiziano arriva un popup), prompt negli appunti (`pbcopy`) e incollato, un'icona
   per chiamata, file preso da `~/Downloads` per orario (`ls -ltT`), mai `mv`. Gemini rifiuta dopo ~15
   generazioni nella giornata.
2. **Se Gemini resta bloccato oltre 2 minuti** (generazione che non finisce,
   nessuna immagine), ci si ferma e si riprova **in una chat nuova**; non si
   aspetta oltre.
3. **PNG trasparente**: scontorno con gli strumenti in `docs/assets/icone-3d/`
   — `mask.swift` (soggetto ritagliato da macOS Vision) e `scontorna.py`
   (bianco → alfa fuori dal soggetto, ombra che sfuma ai bordi, 1x/@2x/@3x con
   ridimensionamento in alfa premoltiplicato, niente alone). Istruzioni in
   testa allo script. Su bianco il risultato è identico all'originale.
   Controllo: comporre l'icona su bianco, su `#F5F5F5` (riga premuta) e su
   scuro, e guardare che non resti fondo né alone.
3b. **Icone del percorso caldo** (`assets/icons3d-ai/`, registro `WARM_ART`
   in `src/flow/warm.tsx`): si scontornano su un **quadrato da 120 pt**
   (`scontorna.py … --pt 120`, quindi @3x = 360 px) e poi si **ritagliano al
   contorno dell'oggetto** (alfa > 8), tutte e tre le scale con lo stesso
   riquadro. In `WARM_ART` si scrivono `w`/`h` = larghezza e altezza del
   ritaglio divise per il lato del quadrato (es. 0.767 / 0.633): così `size`
   resta il lato del quadrato come nelle anteprime e le misure si copiano 1:1.
   Se cambi un'icona, ricalcola sempre `w`/`h`.
3c. **Ritaglio al contorno** (dal 16/12/2026, piano 015): `scontorna.py … --pt 300` (sorgente grande), poi
   `ritaglia.py sorgente@3x.png assets/<cartella>/<nome> --lato <pt>`: l'oggetto riempie il suo quadrato (4% d'aria)
   e si scrivono 1x/@2x/@3x in alfa premoltiplicato; `--libero` tiene le proporzioni dell'oggetto (il calendario).
   Se Vision non trova il soggetto (oggetti «a blocco», es. la strada) la maschera si fa a mano: pixel non
   bianchi + inviluppo convesso. Niente quantizzazione a 256 colori: sporca l'ombra (provato il 16/12).
3d. **Calendario dell'esame** (`assets/quiz3d/calendario.png`, `ExamCalendar` in `src/screens/quiz/quizUi.tsx`):
   pagina VUOTA generata come variante dell'approvato (4b); «TRA · N · GIORNI» si scrive sopra in Figtree 600
   (rosso `#E82D4B`, grigio `#5C5C59`) nelle posizioni misurate sull'immagine approvata, così i giorni cambiano
   da soli.
4. Le auto si generano UNA volta (rossa) e le altre tinte si ottengono
   ricolorando la carrozzeria (maschera sui rossi, esclusi vetri e gomme).
4b. **Varianti dello stesso oggetto** (es. salvadanaio → salvadanaio pieno,
   giro «memorabile» 28/10): chat nuova con le 2 reference **più l'icona già
   approvata come TERZA immagine**, e nel `Subject:` «the SAME <oggetto> as the
   third attached image (identical shape, colour, camera angle and size in
   frame), now …». Così forma, materiale e inquadratura restano identici e le
   due icone si scambiano senza salti.
5. **Anteprima** su tavola (grande · misura reale · su riga premuta), in una
   cartella temporanea fuori dal repo, e **ok del design** prima di metterla
   nell'app.

Gemini si usa dal browser con l'account Reglo; se la generazione passa da un
agente, serve un browser con quell'account aperto.

#### Copertine e auto (REG-793, 25/11/2026)

**Copertine delle sezioni allievo** (Home `home-quartiere`, Guide `guide-strada`;
vedi la copertina elastica in §3.6; `scambi-chiavi` tolta il 30/11/2026 con la tab «Passaguida»). Regole venute
dalle bocciature di Tiziano: scena a **pieno quadro** (niente diorama o isola
sul vuoto, niente fondo vuoto), **pochissimo grigio** (strade solo come nastri
crema, mai asfalto o piazzali), colori caldi dagli oggetti, soggetto **in basso
a sinistra/al centro** (in alto a destra c'è la campanella, in basso il foglio
che sale). Una scena per chat nuova su Gemini, 3 allegati: le 2 reference di
stile (`docs/assets/icone-ref/ref1.png`, `ref2.png`) + la copertina di Guide
(`assets/vita/guide-strada@3x.jpg`) come reference di **composizione**. Prompt
della Home (le altre scene cambiano solo la riga `Scene:`):

```
Premium 3D clay illustration in the spirit of Airbnb's 2025 app icons: real-world objects, softly simplified, friendly but adult, clean rounded shapes. Material: matte satin soft-touch clay, slightly puffy edges, generous rounded bevels. Light: bright warm morning sunlight from the top-left, golden and cheerful, soft ambient occlusion, short soft WARM shadows (peachy), never grey. Mood: lively, happy, a sunny "good morning", immersive.

Format and composition: wide landscape 3:2. The scene FILLS THE ENTIRE FRAME edge to edge, like the third attached image (a road that enters and leaves the frame): it is a close-up crop of a bigger world, seen from above at about 40 degrees. Lawns, roads, trees and flowers touch and run off all four edges of the image. NO diorama, NO island, NO floating platform, NO empty background, NO visible ground edge, no horizon. Keep the top-right corner a little calmer (only soft lawn, no tall or busy objects there) and keep the bottom strip simple (lawn or road) because it will be covered. Put the most important objects in the centre and left-centre.

Colours: vivid fresh leaf greens #2FA36B and #6CC08B for lawns and round trees, light warm cream #F1E9DD for roads and paths with white dashes, warm off-white #FAF7F2 for buildings, one signal red #E5484D car, touches of sunny yellow #F5C542 and warm orange #F5A524 (flowers, awnings, cones). Very little grey. No blue, no pink, no purple. Not photorealistic, no emoji style, no faces, no people, no logos, no watermark, no text.

Use the first two attached images as style reference for material and light, and the third image as reference for the full-frame composition.

Scene: a close-up of a cosy neighbourhood. In the centre-left a small friendly off-white driving-school building with a rounded roof edge and a sunny yellow striped awning, surrounded by round green trees and bushes that run off the left and bottom edges. A light cream street passes in front of it and leaves the frame on both sides; a red driving-school car with a small white roof sign showing a red letter L (the only letter allowed) is parked in front. Small orange and yellow flowers in the lawn. Green lawn fills the rest of the frame.
```

Dopo la generazione i verdi si **sbiadiscono** a mano (Tiziano: «troppo
accesa»): `python3 scripts/sbiadisci-verdi.py <in.jpg> <out.jpg>` (default
«molto forte»: saturazione dei verdi −58%, più chiari, tinta 8° verso il giallo
perché restino caldi; tocca solo 65°–175°, auto/tende/fiori restano uguali).
Poi 1x/@2x/@3x = 390/780/1170 px di larghezza, JPEG 82.

**Auto 3D di 3/4 = la Fiat 500 rossa** (piano 021 fase 6, Tiziano 19/12/2026): UN solo file,
`assets/icons3d-ai/auto{,@2x,@3x}.png`, ricavato da `reglo/public/images/3d/chapters/chapter-13.png`
(la versione web, mai la copia mobile `assets/icons/chapters/chapter-13.png`), ritagliato nella tela 80×65 della
vecchia auto. È la rossa. Le altre 9 tinte (`auto-<colore>`, fase 8, approvate da Tiziano il 19/12) si fanno in
locale, senza AI: `python3 -I scripts/auto500-colori.py assets/icons3d-ai/auto@3x.png assets/icons3d-ai`. Lo
script ricolora la carrozzeria tenendo luci e ombre, e cromature, fari, interni e stemma restano com'erano.
`car34Art(colore)` ha una riga per tinta.

Vista dall'alto della mappa (`carTopArt`, `assets/road/cars/auto-su-<colore>`, tela 30×46): la stessa 500, generata
su Gemini il 19/12/2026 con blocco STILE + 2 reference + `auto@3x` come terza immagine (regola 4b), «seen from
DIRECTLY ABOVE … front bumper at the top». Le tinte si fanno con lo stesso ricolore di `auto500-colori.py`, che
scrive `auto-su-<colore>`. La moto dall'alto (`motos/moto-su-<colore>`) è rifatta allo stesso modo dalla moto nuova
(`icons3d-ai/moto`), con `scripts/moto-colori.py`. La copertina `home-quartiere` resta com'è (Tiziano 19/12/2026).

**Auto 3D vecchia, SUPERATA il 19/12/2026** (`assets/road/cars/auto-34-<colore>`, file rimasti solo per la
storia): l'auto della copertina — clay tondeggiante, fari gialli, cartello
bianco a cuneo con la L rossa. Reference: il ritaglio dell'auto dalla copertina
(UN solo allegato). Prompt:

```
Create a 3D clay icon of the small red car in the attached image, on its own: a cute compact rounded car, red body, dark grey windows, round yellow headlights, dark grey bumper, dark round wheels, and a small white wedge sign on the roof with a red letter L. Soft matte clay material with rounded puffy edges, soft warm light from the top-left. Three-quarter front view from slightly above, the car facing left, whole car centered and filling most of the square frame. Plain pure white background, no floor, no shadow, nothing else.
```

Poi i 10 colori del backend (`CAR_COLOR_KEYS`) con
`python3 scripts/auto-colori.py <auto-rossa.png> assets/road/cars`: toglie il
bianco attorno (alfa morbida), ricolora solo la carrozzeria tenendo luci e
ombre. La carrozzeria si riconosce dalla **tinta**: rosso saturo (tinta PIL
≤14 o ≥245, saturazione ≥110, luminosità ≥60) + i riflessi rosati collegati;
così paraurti marrone, fari gialli, gomme scure e cartello crema restano
com'erano e la L (staccata dal corpo) resta rossa. Controllare sempre il
foglio coi 10 colori prima di copiare: se un pezzo nuovo del modello cambia
colore, va stretta la soglia. Lo script scrive i PNG con gli stessi nomi e la stessa tela (240×195 @3x, auto
appoggiata in basso): l'auto cambia in tutta l'app senza toccare il codice.

Auto attuale: generata il 26/11 al primo tentativo con questo prompt.

**Moto vista dall'alto (REG-753, 27/11/2026)** — segnaposto della mappa Road
nelle guide moto: blocco STILE + le 2 reference + `assets/icons3d-ai/moto@3x.png`
come terza immagine (regola 4b), `Subject:` «the SAME red motorcycle as the
third attached image … seen from DIRECTLY ABOVE … points straight UP, front
wheel at the top … no rider». Prompt completo in
`plans/road/reg-753-road-moto.md`. Poi i 10 colori con
`python3 scripts/moto-colori.py <moto-rossa.jpeg> assets/road/motos` (stessa
maschera di `auto-colori.py`, tela 90×138 @3x come l'auto vista dall'alto, moto
centrata). Generata al primo tentativo; ricolorazione pulita su tutti i colori.

**Note operative** (25/11): con l'operatore del Mac UNA immagine per chiamata;
dopo il download prendere solo il file di Download con l'orario di adesso
(`ls -ltT`) e copiarlo con `cp`, mai `mv`. Dopo ~15 generazioni in un giorno
Gemini può rifiutare tutto («I'm having a hard time…») senza avviso di quota:
riprovare più tardi.

---

## 2. Componenti — `src/components/v2/`

| Componente | Cosa | Sostituisce |
|---|---|---|
| `TabPage` | pagina di una tab: titolo 29,5/700 a 66 sotto l'area sicura, riga grigia, comandi tondi in alto a destra, fascia bianca sotto l'ora che sfuma (`HeaderFade`), trascina per aggiornare; senza `title` (Home Quiz, come Viaggi di Airbnb) il contenuto parte 12 sotto l'ora, senza titolo né barra | `ClayLargeTitleScroll` |
| `ListSection` / `ListRow` | righe di profilo e impostazioni (§2.1) | `ProfileSection`/`ProfileRow`, `ClayList`, `SettingsRows` |
| `Toggle` | interruttore (§2.4) | `ClayToggle`, `Switch` |
| `Button` | CTA e bottoni (§2.3) | `ClayButton` |
| `IconButton` | tondo 40 `#F2F2F2`, glifo 20 `#222`, nessuna ombra (`size="sm"` 28: freccia di sezione; `onImage`: in sovrimpressione, stesso tondo grigio, piatto, senza ombra; `bare`: NUDO come `CloseX`/`BackArrow`, niente tondo, bersaglio 44, opacità 0,5 al tocco: la doppia spunta «Segna tutte come lette» delle Notifiche, Tiziano 16/12/2026) | `ClayIconButton` |
| `Segmented` | selettore a più voci (§2.5) | `ClaySegmented` |
| `BackArrow` | l'unica freccia «indietro»: chevron nudo `#222`, bersaglio 44, glifo al margine del titolo (`place="sheet"`: al centro, di fronte alla `CloseX`; sempre nuda, anche sulle pagine zoom) (§1.6) | `IconButton icon="chevron-back"`, `ClayIconButton icon="back"` |
| `Moment` / `MomentBody` / `MomentPill` / `SchoolLine` / `SchoolMark` / `ConfettiBurst` | momento a tutta pagina v2 (icona 170 o volto 132, titolo 25/600, logo accanto al nome, riga 14, CTA fissa in fondo; tocco sulla pagina, «Esci», riga in fondo, linea del fascicolo), il centro da solo per il guscio dei percorsi, riga dell'autoscuola col logo, il solo segno dell'autoscuola (logo raggio 1/4 o iniziali su tondo grigio: 24 nei momenti, 16 nell'etichetta delle card, es. home in attesa), coriandoli B (§3.4) | `WarmMoments`, `Celebration`, `SchoolMark` nei momenti |
| `PhaseBars` / `phaseLabel` | fasi dell'iscrizione nei passi: «Documenti · 1 di 2» in riga grigia sopra il titolo, due tratti 4 sopra la CTA (scelta B, 15/12/2026) | `WarmPhaseTitle`, `WarmPhaseBar` |
| `FormSheet` | il foglio (§2.6) | `FormSheet` clay |
| `Face` | volto piatto (§2.7) | `Avatar` |
| `ProfileHeroCard` | card protagonista del Profilo (§2.8) | `ProfileHero` + `MonthHoursCard` |
| `Card` | `hero` (bianca, ombra `card`, raggio 24, padding 24: solo l'unica protagonista con contenuto vero) · `white` (con miniatura, raggio 20, padding 8) · `fill` (tenue piatta) · `plain` | `ClaySurface` |
| `RowCard` | riga-card (§2.9) | card clay con icona |
| `ZoomCard` / `ZoomDetail` | card piatta che si apre con lo zoom (§2.10, §4.1) | — |
| `PushPage` | pagina spinta da destra: freccia «indietro» nuda `BackArrow` (`page-back`) in alto a sinistra, comando opzionale a destra (`right`, es. «+»), titolo 26/600 a sinistra nel contenuto; quando passa sotto la barra entrano insieme titolo piccolo 16/600 e filo (principio dell'header). `footer` = barra d'azione fissa in fondo (es. «Salva» della Disponibilità allievo), che prende il posto della tab bar finché c'è; Veicoli, Luoghi, Pagellino, Aspetto, Ore di guida, I tuoi dati, Documenti, Disponibilità allievo | header nativo + `Screen`, `ClayLargeTitleScroll` |
| `TextField` | campo con etichetta piccola dentro il bordo (Airbnb «Modifica profilo»); lo `style` va all'input, i margini su un `View` attorno. Valore a una riga = `V2_INPUT_LINE` (16, alto 24, MAI lineHeight: su iOS taglia le code, 14/12/2026), anche in `PhoneField`. Cornice e filo nero sono strati a parte (`FieldChrome`), mai lo stile del riquadro: il filo nero da 2 entra ed esce in dissolvenza in 180 ms (anche passando da un campo all'altro, come Airbnb) e ogni bordo ha UN raggio solo — nel `FieldGroup` un riquadro raggio 12 ritagliato più una barra dritta sul filo fra i campi, che il nero copre (un bordo con raggi diversi per angolo su iOS lasciava un rettangolino grigio, 14/12/2026) | `ClayInput` |
| `FieldGroup` + `position` | più campi in UNA cornice raggio 12 con un filo in mezzo (Nome/Cognome, Email/Password, Airbnb «Completa la registrazione»); il campo acceso disegna il suo riquadro nero da 2. Mai raggi diversi per angolo su un campo con bordo: su iOS lasciano sbavature grigie | `ClayInput` affiancati |
| `PasswordReveal` | «Mostra»/«Nascondi» sottolineato dentro il campo password (`trailing`) | icona occhio |
| `FieldNote` | riga d'aiuto sotto il campo, 12 grigio (`tone="error"` rossa) | testo d'aiuto clay |
| `SelectField` | campo che si sceglie (data di nascita, valori in sola lettura): stessa cornice, freccia giù | `ClayField` |
| `TextLink` | link di testo: grigio + azione nera sottolineata 600 («Hai già un account? Accedi»), alto 44 | `ClayButton variant="secondary"` usato come link |
| `Radio` / `Checkbox` | scelta singola (cerchio pieno `#222`) / multipla, a destra della riga. Casella come Airbnb: 24, raggio 6, vuota col filo 1 `#B0B0B0`, piena = quadrato nero con la spunta bianca e NESSUN filo grigio attorno (il filo è uno strato sotto il nero che si spegne: su iOS il bordo di una vista sta sopra i figli, 14/12/2026) | segni fatti a mano, `GroupCheck` |
| `LoadingDots` / `BusyLabel` | tre puntini di caricamento (§4.3 punti 5–6); `BusyLabel` per i bottoni fatti a mano | `ActivityIndicator` |
| `PhotoLabel` | etichetta sulla foto (§2.11) | — |
| `SectionHeader` / `Carousel` | titolo di sezione 18/600 + freccia tonda 28 (solo se porta da qualche parte); carosello con margine 24, 12 fra le card, aggancio su ogni card, l'ultima sporge | — |
| `SkeletonPulse` + `Bone` | skeleton con la forma vera (§4.3) | spinner, `SkeletonBlock` |
| `Cascade` / `CascadeItem`, `useReveal`, `FadeInView` | caricamento (§4.2, §4.3) | `entering`, stagger |
| `PressableScale` | tocco che scala sul thread UI (solo transform) | `ClayPressable` |
| `V2_NATIVE_HEADER` | opzioni della testata nativa che collassa | `ClayLargeTitleScroll` |

### 2.1 Riga di lista — `ListRow`

Misure di Airbnb «Modifica profilo» (set 3):

- niente card; **icona a linea 24** a sinistra (facoltativa: profilo e
  impostazioni), **16 al testo**;
- voce **16/400 `#222`** (`body`), mai semibold; sotto, se serve, una riga
  `meta` 14 grigia (nera, sempre regolare, se c'è qualcosa da fare);
- a destra il **valore**: nero se compilato, grigio se vuoto o segnaposto
  (`valueEmpty`); poi il **chevron grigio** 20 se la riga apre qualcosa;
  **tutti i valori finiscono allo stesso bordo destro**, quello prima della
  colonna dei chevron, anche nelle righe senza chevron (lo spazio resta
  riservato); un valore troppo lungo si tronca coi puntini;
- **alta 72** (20 sopra e sotto), toccabile per intero, premuta = opacità;
- **filo `#EBEBEB`** fra le righe nelle liste da modificare e nelle
  impostazioni; nelle schede e nei dettagli in sola lettura si usano le
  righe di dettaglio (sotto), senza filo;
- interruttore a destra = `Toggle`; `danger` = testo e icona `#C13515`, solo
  per le azioni distruttive;
- sezione (`ListSection`) = titolo `sectionTitle` 18/600, 40 dal blocco sopra.

**Righe di dettaglio** (`ListSection detail`; misure del dettaglio del
soggiorno di Airbnb, set 4, col righello): per schede e dettagli (allievo,
guida, esame…), mentre Profilo e impostazioni restano col filo.

- **niente fili**: le righe sono separate solo dallo spazio, **passo 76**
  (16 sopra e sotto il testo);
- **voce 16/400 nera**, mai in grassetto, e sotto il **valore o la
  descrizione 16/400 grigia** (`rowDetail`, al massimo due righe), 23,5 fra le
  due righe; un `value` diventa la descrizione. Regola di Tiziano 13/12/2026:
  «testo 400 quasi ovunque, niente etichette in grassetto» (prima la voce era
  16/600), vale per tutte le righe `ListSection detail`;
- **icona a linea 24 allineata in alto** (alla prima riga), **16 dal testo**;
- niente chevron: tutta la riga si tocca;
- **dal blocco in alto (card protagonista) al primo titolo 44** (23,5 di
  margine + 16 della riga + 4,5 al bordo delle maiuscole);
- le righe di guida (`LessonHistoryRow`) seguono la stessa regola: data
  16/400 nera, istruttore 16 grigio, niente fili.

Informazioni a due colonne (Check-in / Check-out di Airbnb): riquadro grigio
`#F7F7F7` raggio 24, due colonne con la linea verticale `#DDDDDD` al centro,
titolo 16/600 e valori 16 (sinistra allineata a sinistra, destra a destra).
Componente da fare quando serve la prima volta (es. orario e luogo della guida).

«**Mostra tutte (N)**» sotto una lista accorciata: bottone grigio a tutta
larghezza che **apre un altro foglio SOPRA quello attuale** con l'elenco
completo (come Airbnb), nello stesso stile: testata vuota con la X, titolo
`title` nel contenuto (niente sottotitolo), righe senza fili, skeleton e cascata
(`LessonHistorySheet` è il modello).

Lista di persone (pattern Messaggi, Allievi; Tiziano 17/12/2026, piano 018 fase 5): volto `Face` 48 a
sinistra, nome 16/400, a destra sulla stessa riga l'ora/la data che conta 13 grigia (come l'ora di un
messaggio), riga `meta` 14 grigia sotto. **Niente chevron e niente fili**: la riga (alta 76) si tocca per intero.

### 2.2 Testata della tab e comandi in alto

- Titolo grande `largeTitle` 29,5/700 con la riga grigia `callout` sotto.
- Comandi in alto a destra come **tondi grigi 40** (`IconButton`), 16 dal
  bordo; un comando a parole è un **bottone testuale a capsula**
  (`Button size="pill" variant="secondary"`: alto 40, `#F2F2F2`, 14/600,
  «Modifica»), con la freccia «indietro» nuda a sinistra.
- Nelle sottopagine: testata nativa che collassa (`V2_NATIVE_HEADER`, oppure
  `ClayNavBar look="v2"` finché la pagina non è migrata): titolo piccolo
  16/600 centrato, linea `#EBEBEB` quando il contenuto passa sotto. La ricerca
  si apre nella barra (campo + «Annulla»), mai un campo grande nel corpo.

### 2.3 Bottoni — `Button`

| Variante | Aspetto | Esempio Airbnb |
|---|---|---|
| `primary`, `size="large"` | `#222` pieno, testo bianco 16/600, **alto 48, raggio 12**, a tutta larghezza meno 24+24 | «Fatto» |
| `secondary`, `size="medium"` | `#F2F2F2` pieno, testo `#222` 14/600, alto 40, raggio 12, a tutta larghezza | «Mostra tutti», «Modifica l'introduzione» |
| `outline`, `size="large"` | bianco, bordo 1 `#DDDDDD`, testo `#222` 16/600, alto 48, raggio 12 | «Aggiorna» nel foglio d'azione |
| `danger`, `size="large"` | bianco, bordo 1 e testo `#C13515` | «Rimuovi» |
| `secondary`, `size="pill"` | `#F2F2F2`, capsula alta 40, 14/600, largo quanto il testo | «Modifica» in alto a destra |
| `secondary`, `size="small"` | `#F2F2F2`, alto 40, raggio 12, largo quanto il testo | «Invita ospiti» |
| `plain` | solo testo `#222` sottolineato | «Annulla», «Scopri di più» |
| `brand` | lime pieno, testo verde scuro `V2.onBrand` | SOLO la CTA principale della barra fissa in fondo che compie l'azione chiave (§1.1.1): «Continua» della bozza in Agenda, «Conferma prenotazione» |

UNA primaria per schermata. Fra bottoni impilati 16. In attesa: l'etichetta
non cambia, al suo posto tre puntini (`LoadingDots`), mai uno spinner. Spento =
grigio tenue con testo terziario. Lime solo con `brand` (§1.1.1). Un comando secondario è un bottone
vero, mai un testo grigio.

### 2.4 Interruttore — `Toggle`

Binario 48 × 32 a capsula: acceso `#222`, spento `#DDDDDD`; pallino bianco 28
con ombra `thumb` e, **acceso, la spunta `#222` nel pallino** (Airbnb «I miei
timbri di viaggio»). Scorre in 220 ms (solo transform e colore), haptic di
selezione. `value: null` = stato non ancora letto: spento e fermo, niente
rotella. Mai lo `Switch` di sistema, mai giallo.

### 2.5 Selettore a più voci — `Segmented`

Capsula alta 40, binario `#F2F2F2`, cursore bianco a capsula con ombra `thumb`,
etichette 13 (grigie; nera 600 quella scelta). È IL selettore a più opzioni
dell'app (Airbnb non ne ha uno vero: è preso dai selettori di Esplora) e **si
trascina** come il segmentato di iOS (Tiziano 2/12/2026, REG-825): il cursore
segue il dito e al rilascio scatta sulla voce più vicina, sul thread UI. Il
**contenuto si aggiorna solo al rilascio** (`onChange` non parte durante il
trascinamento), il gesto si attiva solo in orizzontale (non ruba lo
scorrimento del foglio), **haptic leggero a ogni cambio di voce**, il tocco
resta. Le varianti (`PresenceSwitch` Presente/Assente con tinta tenue, nessuna
voce scelta, scelta che vale sulla risposta del server) si fanno sullo stesso
componente, mai a mano. Il segmentato nativo «glass» (`@expo/ui`) è tolto
(REG-828). Mai chip a griglia per scegliere: righe con spunta, stepper o
segmentato.

### 2.5bis Pill di filtro — `FilterPills` / `FilterPager`

**Due filtri diversi sulla stessa riga** (piano 018, Allievi, Tiziano 18/12/2026, come Messaggi di Airbnb
«Host · Non letti · Fase del viaggio ⌄»): quando una lista di persone si filtra per «di chi» e per una
categoria, niente foglio «Filtri» né schede: UNA riga di pill al margine del titolo. «Di chi» è una
pill-interruttore (`FilterToggle`: «I miei» accesa nera = solo i propri, spenta grigia = tutti; stesso tocco
e stessa dissolvenza delle pill, `motion` condiviso con `FilterPager`); la categoria è una pill-tendina
(`FilterMenuPill`: sempre scura, dice il valore con «⌄», un tocco apre il menu nativo di iOS col `Menu` di
SwiftUI e la spunta di sistema; Android: foglio delle opzioni). Un tocco per aprire, uno per scegliere.

**Variante «schede coi volti» (`look="tabs"`, piano 018 fase 6, Tiziano 17/12/2026)**: «La mia · Tutti»
dell'Agenda è come «Alloggi · Esperienze · Servizi» di Airbnb: sopra il volto (il proprio 34; per «Tutti» i
primi tre della scuola 26 sovrapposti, opzione `faces`), sotto la parola 12 (`medium` grigia `#6A6A6A`, scelta
`semibold` `#222`), lineetta nera 2 sotto quella scelta; volti delle non scelte al 55 %. Larghe 84, distanza 44,
centrate. Stesso tocco sul thread della UI e stessa dissolvenza 180 ms delle pill (`FilterMotion`), niente
cursore che scorre.

Le pill in cima a una pagina che scelgono QUALE elenco vedere: «Prendi · Cedi»
(Passaguida), «Fatte · In programma» (Guide), «La mia · Tutti» (Agenda). Sono
**filtri, non tab e non un segmentato** (Tiziano 15/12/2026). **Identiche alle
pill di Airbnb Messaggi** (video di Tiziano 18/12/2026, misurato fotogramma per
fotogramma; `FILTER_PILL`): alte 40, raggio pieno, 16 ai lati, testo 13 `medium`
(stessa larghezza di parola di Airbnb), distanza 8; quella scelta nera `#222` col
testo bianco, le altre grigie `#F0F0F0` col testo `#222`; **niente ombra, niente
contorno, niente scala al tocco** (mai lime; puntino lime `NewDot` solo sulla NON
scelta). La pill-tendina (`FilterMenuPill`) ha le stesse misure. File:
`src/components/v2/Capsules.tsx` (`FilterPills`, alias `Capsules`/`ScopeCapsules`)
e `src/components/v2/FilterPager.tsx`.

- **Solo tocco**: niente cursore che scorre, niente trascinamento (il
  trascinamento resta del `Segmented` col binario grigio, §2.5, che non
  cambia). Haptic leggero al tocco.
- **La pill cambia colore come su Airbnb** (`FILTER_FADE`): la vecchia schiarisce
  mentre la nuova scurisce, INSIEME, e si incrociano a metà; curva di una molla
  smorzata critica (ω ≈ 13,5 rad/s: 39 % a 100 ms, 75 % a 200, 91 % a 300, 97 %
  a 400, ferma a 520 ms), fatta con `withTiming` + easing della molla per avere
  una fine certa. I «180 ms» citati sotto sono la durata di prima. Ogni
  pill ha uno strato scuro, della sua stessa misura, che entra o
  esce solo in opacità (mai un'ombra su una vista che cambia misura). La
  dissolvenza parte dal tocco sul thread della UI; `onChange` arriva dopo come
  aggiornamento non urgente (`startTransition`). Niente stato «premuto» di React
  sulle pill: il suo ridisegno al rilascio cade sul primo fotogramma.
- **Il tocco parte sul thread della UI** (Tiziano 16/12/2026, «per niente
  fluido» → cambio di approccio): ogni pill è un `Gesture.Tap` che avvia da sé
  UN valore condiviso, `FilterMotion` (`from`/`to` + `t` 0→1, 180 ms). Da lui
  il colore delle pill (`filterLit`, `interpolateColor`) e l'opacità dei
  contenuti (`filterLayer`). Nessun ridisegno di React durante la corsa: su iOS
  Reanimated 4 manda gli stili animati attraverso l'albero delle viste e un
  commit a metà ferma i fotogrammi. Lo stato React (`onChange`: chi prende i
  tocchi, l'header) arriva a dissolvenza finita (`commit="end"`, `FilterPager`
  e Allievi); l'Agenda, che il contenuto lo cambia da sé, lo riceve subito
  (`commit="start"`). Niente stato «premuto» di React sulle pill. Contenuti in
  ordine fisso con fondo pieno: quello sotto resta pieno, quello sopra entra o
  esce; mai `zIndex` animato. Si verifica registrando il simulatore: 11-13
  fotogrammi in ~180 ms, nessuno spazio oltre ~33 ms durante la dissolvenza.
- **Il contenuto: `FilterPager`**. Un elenco per pill, ognuno col suo
  scorrimento, **sempre montati**; al tocco il nuovo entra in dissolvenza (180 ms)
  sopra il vecchio, o il vecchio esce da sopra quello nuovo (ordine fisso, fondo bianco); a fine
  corsa quello nascosto va a 0: mai un fotogramma vuoto e ciò che è uguale nei due (titolo) non si
  schiarisce. Vietate le due opacità incrociate (a metà tutto è al 50%) e gli
  `zIndex` delle pagine nello stesso genitore delle pill (contenitore loro con
  `collapsable={false}`, se no Fabric lo appiattisce e copre le pill). Vietato:
  contenuto in due tempi (fuori → render → dentro), `display: 'none'` (al
  ritorno ripartono le layout animation delle card con l'ombra), `data=[]`
  sulla FlatList nascosta (righe smontate e rimontate), un solo scroll per due
  elenchi (salti di altezza). Le pill scorrono col titolo grande e si fermano
  sotto la barra di stato (`HeaderFade` sotto); la loro posizione segue
  l'elenco visibile e durante la dissolvenza passa dall'uno all'altro.
  Uso: `<FilterPager options value onChange renderPage={(key, page) => …} />`,
  dove ogni pagina è un `Animated.ScrollView`/`Animated.FlatList` con
  `onScroll={page.onScroll}`, `paddingTop: page.contentTop` e `{page.slot}`
  sotto il titolo.
- Dove il contenuto è uno solo che cambia dati (la griglia dell'Agenda) si usano
  solo le `FilterPills` e la griglia ha la sua dissolvenza.

**Entrata nella sezione** (16/12/2026): al primo disegno si monta solo il contenuto della pill scelta; gli altri a interazioni finite (`InteractionManager`) o al tocco (`onPick`). Le righe, anche da cache, entrano solo a sezione a fuoco (`Cascade`): fino ad allora c'è lo skeleton nel posto delle righe, che poi sfuma in 200 ms (`useReveal`). Mai un vuoto sotto le pill. Lo skeleton ha la STESSA impalcatura della schermata vera (titolo di sezione, volti tondi col nome, righe) alle stesse quote: se un blocco può mancare, la sua presenza si prende dalla cache. La dissolvenza non sposta niente.

### 2.6 Foglio — `FormSheet` + `FORM_SHEET`

**Niente blocchi che si espandono dentro una pagina o un foglio** (Tiziano 12/12/2026): al loro posto UNA riga come il Profilo (icona, titolo, valore a destra, chevron, una riga grigia) che apre un foglio sopra. Esempio: «Pagellino» del dettaglio allievo → foglio «Pagellino» (voto grande, distribuzione a barre nere sottili su grigio, voci senza icona perché le scrive l'autoscuola).

**Regole ricavate dalle valutazioni di Airbnb (set 5, 12/12/2026, misurate sulla cattura a 3x):**
- **Barre di livello**: alte 4, tonde, nere su grigio `#E3E3E3`, una ogni 12 (passo), numero 12/400 a sinistra. Mai colorate né gialle.
- **Stelle**: solo nere e piccole (5 stelle = 50 pt di larghezza), in fila con la riga grigia («★★★★★ · 4 giorni fa»). Mai gialle, mai grandi da leggere.
- **Blocchi lunghi** (recensioni, note, testi di più righe): separati da un filo 1 pt `#EBEBEB` dentro i margini da 24, con aria sopra e sotto. Le righe semplici (§2.1) restano senza fili.
- **Testo lungo** (una nota, un commento): 16/400 **nero**, interlinea 24. Il grigio è solo per le righe di contorno (data, chi, quanti).
- **Chi ha scritto**: volto 40, nome 16/600, sotto una riga grigia 14.
- **Comandi di una sezione**: a destra del titolo della sezione, capsula bordata con freccia giù per ordinare/filtrare e bottone tondo bordato da 40 per cercare; un link secondario è grigio 14 sottolineato sotto il titolo.

**Niente sottotitolo sotto il titolo di un foglio** (Tiziano 12/12/2026): né il nome dell'allievo («Impostazioni · Aurora Costa») né conteggi («22 guide»). Il foglio si apre sopra la scheda di cui parla: il contesto è già lì.

**Un solo foglio per tutto** (Tiziano 28/10/2026): rotta con `FORM_SHEET` +
`<FormSheet>` (`src/components/SheetScaffold.tsx`; in v2 il `FormSheet` di
`src/components/v2`, cioè `look="v2"`). Misure di Airbnb «Modifica profilo»:

- **testata** alta 60: titolo 16/600 centrato (se c'è), **X nera SENZA tondo**
  (Tiziano 14/12/2026, foglio «Come arrivare» di Airbnb misurato @3x: glifo 35 px
  = 12 pt, tratto 1,5 con le punte tonde, centro a 36 pt dal bordo destro e a 30
  dal bordo alto del foglio); bersaglio tattile 44 (`CloseX`,
  `src/components/v2/CloseX.tsx`). Prima era una X in un tondo grigio 40: tolto;
- **linea `#EBEBEB` sotto la testata SOLO a contenuto scorso** (Tiziano
  12/12/2026, come Airbnb): a scroll 0 non c'è; compare in dissolvenza (200 ms)
  quando il contenuto passa sotto la testata e sparisce tornando in cima. Vale
  per tutti i fogli e le testate (è nel `FormSheet`);
- **fascia ferma senza filo = dissolvenza** (Tiziano 13/12/2026): dove il
  contenuto scorre sotto una fascia bianca ferma (pill di filtro di Guide e Passaguida,
  che stanno sotto il titolo e si fermano in cima scorrendo; fascia sotto l'ora di `TabPage`) non si taglia mai di netto: sotto la fascia
  c'è `HeaderFade` (`src/components/v2/HeaderFade.tsx`), 20 pt dal bianco pieno
  al trasparente, e le righe svaniscono morbide. Le testate col filo che
  compare scorrendo (fogli, header nativo) restano come sono;
- **mai un titolo che compare nella testata scorrendo**: nei fogli col nome
  grande nel contenuto (dettaglio allievo) la testata ha solo la X;
- **contenuto che scorre**, a 24 dai bordi; i titoli di sezione dentro il
  foglio sono `sectionTitle` 18/600 con la spiegazione `callout` sotto;
- **piede FISSO** con la linea `#EBEBEB` sopra e la **CTA nera a tutta
  larghezza, alta 48, raggio 12**, 16 sotto la linea;
- niente grabber; si chiude con la X, trascinando giù o toccando fuori.

**Riquadro a due colonne** (`InfoPair`, Airbnb «Check-in / Check-out», set 4):
fondo `#F7F7F7`, raggio 18, 24 ai lati e 20 sopra e sotto, filo verticale
`#DDDDDD`; titolo 16/600, valore 16/400 nero (grigio se vuoto), colonna di
destra allineata a destra. Per due dati affiancati di un dettaglio (Istruttore
/ Veicolo, Adesso / Nuova); mai per ripetere il titolo.

**Selettori nei fogli**: niente rotelle né blocchi che si aprono dentro il
foglio; data e ora con il selettore nativo compatto a destra della riga (iOS),
su Android la riga apre il dialogo di sistema. Una scelta multipla è una lista
di righe con la casella a destra, mai una griglia di caselle.

**Foglio d'azione** (scelta rapida aperta da una riga, Airbnb «Modifica
posizione»): niente testata a barra; X semplice in alto a destra, titolo
`title` 26/600 **a sinistra**, una riga `callout` grigia («Cosa vorresti
fare?»), poi i bottoni `outline` impilati a 16, quello distruttivo `danger`
per ultimo. Le azioni distruttive stanno qui, mai come bottoncino in testata.

**1. Presentazione della route** — un solo helper, `FORM_SHEET`
(`src/utils/sheetPresentation.ts`): `presentation: 'formSheet'`,
`sheetAllowedDetents: 'fitToContents'` (Android: detent alto), **niente grabber**,
fondo bianco in `contentStyle` (sotto il foglio non spunta mai il colore dello
stack). **Si chiude con la X, trascinando giù o toccando fuori** (Tiziano,
28/10/2026, REG-639 fluidità: prima era bloccato sulla sola X con
`gestureEnabled: false`, che NON va rimesso).

```tsx
// app/(tabs)/<stack>/_layout.tsx
<Stack.Screen name="my-sheet" options={FORM_SHEET} />
```

**2. Corpo del foglio** — un solo componente, `<FormSheet>`
(`src/components/SheetScaffold.tsx`):

```tsx
<FormSheet
  title="Parti con Sara"          // stringa o nodo
  subtitle="Patente B · 14ª guida"
  leading={<Avatar/> /* o chevron «indietro» */}
  cta={<Bottone/>}                 // ultima cosa del foglio
  contentKey={step}                // fogli a più passi: dissolvenza fra i passi
  onClose={...}                    // default router.back()
  busy={saving}                    // salvataggio in corso: il gesto non chiude
  dirty={hasChanges && !saving}    // modifiche non salvate: conferma prima di chiudere
  closeOnGesture                   // il gesto chiama onClose (es. riepilogo Road)
>
  {contenuto}
</FormSheet>
```

Cosa fa da solo, sempre uguale:
- **tre parti, come i fogli nativi di iOS** (Tiziano 28/10, seconda
  segnalazione: scorrendo il contenuto passava sopra il titolo e la CTA stava
  in fondo al contenuto, attaccata al bordo):
  - **testata FISSA e opaca** (bianca), con la linea sottile sotto;
  - **centro che scorre** (`ScrollView`, `contentInsetAdjustmentBehavior="never"`);
  - **footer FISSO con la CTA** (bianco, niente fascia grigia), linea sopra.
  **Altezza adattiva**: se tutto ci sta, niente scroll (il form sheet abbraccia
  il contenuto); se sfora, scorre solo il centro. Il centro ha un'altezza
  ESPLICITA = min(contenuto misurato, tetto − testata − footer), tetto =
  schermo − safe area alta − `SHEET_SYSTEM_BOTTOM` (34 da iOS 26: lo spazio
  che il foglio flottante aggiunge da sé). Trappole risolte, da non
  reintrodurre: (1) niente `flexShrink` sul centro (dentro un form sheet
  fitToContents collassava a pochi punti); (2) la radice e il guscio dello
  scroll hanno `collapsable={false}` e la testata è la PRIMA vista **senza
  `zIndex`**: react-native-screens cerca uno ScrollView fra i figli diretti
  del foglio o lungo la catena delle prime viste e gli forza il frame nativo a
  tutto il foglio (con `zIndex` Fabric monta la testata dopo e lo scroll
  finiva sotto la CTA). testID: `sheet-body`, `sheet-scroll`, `sheet-foot`;
- **intestazione** (misure Airbnb, «Modifica profilo»): alta 60, titolo
  16/600 centrato (`V2_TYPE.subhead`), **X nera senza tondo, bersaglio 44 a 14
  dal bordo destro** (`SheetCloseButton` = `CloseX`, anche nei fogli clay e di
  notte, dove è chiara; `GlassCloseButton` dei fogli fatti a mano usa la stessa),
  a sinistra uno spazio largo quanto la X (o `leading`). Le X sopra foto e mappe
  (visore, mappe di Road) stanno nel tondo grigio pieno, piatto e senza ombra (`IconButton onImage`, 16/12/2026); sotto la testata una
  linea `#EBEBEB` sempre visibile. Niente eyebrow sopra il titolo;
- **chiusura col gesto** (`useSheetDismissGuard`, anche esportato per i fogli
  fuori da `FormSheet`): trascinare giù / toccare fuori chiude; con `busy` il
  gesto e la X sono spenti e la chiusura via codice passa senza conferma; con
  `dirty` (e non `busy`) ogni chiusura (gesto, X, codice) chiede «Vuoi uscire
  senza salvare?» (Resta / Esci). Dopo un salvataggio riuscito si chiude SEMPRE
  con `useCloseSheet` (`dirty={changed && !closing}`, poi `close()`), mai con
  `router.back()` diretto (18/12/2026);
  con `closeOnGesture` il gesto esegue `onClose` (uscite con effetti). I fogli
  più alti dello schermo scorrono e UIKit non passa il trascinamento al
  foglio dal centro: trascinando dalla testata chiudono nativamente; tirati
  giù dal centro oltre l'inizio (64 pt) e rilasciati si chiudono, a rimbalzo
  finito (chiudere durante il rimbalzo lasciava il velo scuro piantato);
- **contenuto** che entra ed esce con dissolvenza morbida, l'altezza scivola
  (`utils/motion.ts`, niente rimbalzi, `ReduceMotion.Never`);
- **CTA (`cta`) nel footer fisso**, con la linea `#EBEBEB` sempre sopra: 16 sopra, poi solo `SHEET_BOTTOM` (0 da
  iOS 26, 18 prima — vedi «Layout interno» più sotto). **Mai `insets.bottom`.** Note e
  spiegazioni stanno nel contenuto, sopra; bottoni messi nei `children` invece
  che in `cta` scorrono col contenuto;
- fondo bianco, contenuto e CTA a 24 dai bordi (`V2_GUTTER`).

Parte fissa sopra una lista (REG-715): `fixedTop` (es. la mappa sopra l'elenco delle
segnalazioni) resta ferma fra testata e centro, con la linea «contenuto sotto» sotto di
lei; `listRef` dà la FlatList di `list` (es. `scrollToIndex`).

Fogli col titolo grande DENTRO il contenuto (scheda allievo: card con volto e
nome): la testata ha solo la X e **nessun titolo compare scorrendo** (Tiziano
12/12/2026; il vecchio `scrollTitle` di REG-826 è stato tolto dal `FormSheet`).

Liste a tutta larghezza dentro il foglio (righe native con divisori): un
contenitore con `marginHorizontal: -24` (vedi `drive/avvia.tsx`, `s.bleed`). La
ricerca sta nel contenuto, non in una testata sticky (il wrapper sticky di RN
rompe la riga titolo/X).

**iPad** (segnalazione Ricca, 06/11): lì il form sheet è una scheda centrata ad altezza massima
fissa (~650pt sull'iPad 10,9") che ignora `fitToContents`, e RN non la conosce: il contenuto
sforava e la CTA restava fuori (pagellino senza «Salva»). Su iPad `FORM_SHEET` è un **page sheet**
e `FormSheet` lo riempie come su Android (centro che scorre, CTA fissa in fondo con indicatore
home + 30pt). I fogli legacy (`SheetScaffold`) su iPad restano in alto nel page sheet.

**Notte sopra Road** (segnalazione Ricca 7, 07/11): lo stack `/road` fornisce `SheetNightContext`
(`src/theme/night.ts`) con la notte di Road (automatica o forzata da «Aspetto»). `FormSheet`,
`ClaySurface`, `ClayButton`, `ClayField`, `ClayList`/`ClayListRow`, `ClaySection`, `ClaySegmented`,
`ClayToggle`, `ClayIconButton`, `ClayStat`, `StarRating` e la barra «Fatto» della tastiera lo leggono
da soli: fondo `#1C1C1E`, superfici `#2C2C2E`, testo `#F2F2F2` / grigi chiari (`SHEET_NIGHT`), ombre
`SHEET_NIGHT_SHADOW`. Fuori da Road il contesto è sempre `false`: niente cambia. Un foglio nuovo dentro
`/road` con colori propri usa `useSheetNight()` per i suoi testi.

#### Layout interno, altezza adattiva e CTA in fondo

> **Regola Reglo (Tiziano, 27/10/2026) — vale per OGNI foglio.**
> - Il foglio è un **form sheet nativo** (`presentation: 'formSheet'` +
>   `sheetAllowedDetents: 'fitToContents'`), **alto quanto il contenuto**:
>   nessuno spazio bianco sotto l'ultima cosa.
> - Se il contenuto è lungo, **scorre il form sheet stesso**: la radice della
>   schermata è la `ScrollView` (meccanismo nativo del foglio, che arriva al
>   massimo dell'altezza e poi scorre). **Mai** una `View`/`ScrollView` interna
>   separata che scorre dentro un contenitore fisso (niente `hugScroll`,
>   niente scaffold con area di scroll interna).
> - **Mai page sheet per le liste lunghe**: la lunghezza non è un motivo per
>   passare a `presentation: 'modal'`. Le route `PAGE_SHEET` rimaste sono
>   storiche e si migrano quando si toccano.
> - Riferimento in codice: `app/(tabs)/home/manage-lesson-details.tsx`
>   (variante Road: radice `ScrollView` con testata, voci e CTA dentro).

Misure verificate su simulatore (iPhone 17 Pro, set. 2026) sul picker
`OptionsPickerSheet`, valide per ogni form sheet con CTA in fondo.

**Radice `ScrollView`: `contentInsetAdjustmentBehavior="never"`.** Con la
`ScrollView` come radice del foglio, iOS aggiunge da sé la safe area in fondo al
contenuto (comportamento `automatic`): sotto la CTA restavano ~50pt invece di 18
(«Parti con» di Road, 27/10/2026). Va spento su ogni radice di form sheet. La CTA
è l'**ultima cosa** del foglio: note e spiegazioni vanno sopra, mai sotto.

**iOS 26: il form sheet flottante ha già il suo respiro.** Da iOS 26 il foglio
aggiunge da sé ~33pt sotto il contenuto (misurato 27/10/2026, sia con radice
`View` sia `ScrollView`): sommarci il respiro fisso dava ~50pt sotto la CTA. Si usa
`SHEET_BOTTOM` (`src/utils/sheetPresentation.ts`): **0 da iOS 26, 18 prima**.

**La regola che costa più tempo: dentro un form sheet NON sommare `insets.bottom`.**
`useSafeAreaInsets()` restituisce la safe area della **finestra** (34pt, l'home
indicator), ma un `formSheet` hug-to-content **non arriva al bordo dello schermo**:
è già staccato per conto suo. Sommando le due cose la CTA resta a mezz'aria — nel
caso reale erano **52pt** di vuoto sotto il bottone. La safe area serve solo al
**page sheet** (`presentation: 'modal'`), che invece è a tutta altezza.

```tsx
// root dello sheet
{ paddingTop: 22, paddingBottom: scrollable ? Math.max(insets.bottom, 16) : 18 }
//                               ^ page sheet              ^ form sheet: respiro fisso
```

#### Picker su form sheet (store seed-and-callback)

Ogni sotto-input di un form NON si apre inline ma in una **route nativa** (Expo Router), seminata via store + callback. Pattern: il parent fa `store.set({ ...dati, onConfirm/onSelect })` poi `router.push('/(tabs)/home/<route>')`; la route legge lo store con `useSyncExternalStore`, e su conferma chiama la callback e fa `router.back()`. Vedi [[reference_native_formsheet]].

| Cosa | Route | Store | Presentazione |
|------|-------|-------|--------------|
| Data (calendario mesi) | `select-date` | `dayPickerStore` | `modal` |
| Ora | `time-picker` (in `home/`, `more/`, `notes/`, `role/`, `today/`, `settings/`) | `timePickerStore` | `formSheet` + `fitToContents` |

> **Un solo selettore dell'orario** (13/12/2026, tavola 43): tutte le route `time-picker` rendono `TimePickerSheet` (`src/components/v2/TimePickerSheet.tsx`); prima erano quattro versioni diverse. Form sheet v2: «Orario» centrato accanto alla X, le 24 ore in griglia come i giorni del calendario (scelta = tondo `#222` pieno, cifra bianca), i minuti nel `Segmented` trascinabile, «Conferma 09:30» nero nel piede, spento finché l'orario non cambia. Prop `exactMinutes` (solo `home/`, staff in Agenda): voce «Altro» per i minuti esatti; gli altri a quarti d'ora. Mai un selettore dell'orario nuovo: si apre questa route.
>
> **Orari spezzati** (07/11/2026): `home/time-picker` (guide, esami, blocchi, gruppi, malattia dello staff) ha il segmentato `00 · 15 · 30 · 45 · Altro`. «Altro» apre in dissolvenza (220 ms) il campo «Minuti esatti» (tastierino numerico, 2 cifre, 0–59) e, scelto il minuto, ne diventa l'etichetta («50»); la CTA dice «Scrivi i minuti» finché il campo è vuoto. Gli altri `time-picker` (disponibilità, veicoli, impostazioni) restano a quarti: il backend vuole le fasce a multipli di 30'. Web: `TimePickerInput freeInput` (reglo `docs/design-system.md`).

| Allievo (ricerca + lista, single) | `select-student` | `studentPickerStore` | `modal` |
| Allievi (ricerca + checkbox, MULTI) | `select-exam-students` | `examStudentsStore` | `modal` |
| Durata / Veicolo / Tipo / Aggiungi allievo | `select-options` (≤7 voci) / `select-options-long` (>7, scrollabile) — route scelta da `optionsPickerPath()` DOPO `optionsPickerStore.set()` | `optionsPickerStore` | `formSheet fitToContents` / `modal` (2026-07-07: il form sheet clippava le liste lunghe senza scroll) |

**Ricerca nel picker lungo (REG-617, 14/10/2026).** Oltre `PICKER_SEARCH_THRESHOLD` (**8**) voci il
foglio che scorre si porta dietro un campo di ricerca, da solo: `shouldShowPickerSearch(count,
scrollable)`. Due confini voluti:

- **Solo nella variante `scrollable`.** In un `fitToContents` il filtro cambierebbe l'altezza del
  foglio a ogni lettera, e quel foglio non si rimisura («Layout interno», §2.6).
- **Solo sopra la soglia.** Su una lista corta la ricerca è un ingombro che allontana la prima
  riga dal pollice; oltre, è il contrario — scorrere 256 allievi a mano non è una risposta.

Il campo è lo stesso di `select-student` (card bianca, bordo `#ECECEC`, radius 16, icona `search`
a sinistra, `clearButtonMode="while-editing"`): coerenza prima di originalità. La `ScrollView`
vuole `keyboardShouldPersistTaps="handled"`, altrimenti con la tastiera aperta il primo tocco su
una riga serve solo a chiuderla. Il confronto sta in `src/utils/peopleSearch.ts` — **senza accenti
né maiuscole, e a parole**: "rossi mario" trova "Mario Rossi". Lo stato vuoto lo decide chi apre
il picker (`emptyLabel`, default "Nessun risultato"), perché il foglio è condiviso: nel caso degli
allievi è "Nessun allievo trovato".
| Luogo (+ crea) | `manage-lesson-location` (+ `-location-form`) | `locationPickerStore` (+ `locationFormStore`) | `formSheet` + `fitToContents` |
| Impostazioni allievo (gruppo, pronto esame, luogo) | `student-settings` | `studentSettingsStore` | `formSheet` + `fitToContents` |

`OptionsPickerData` accetta anche `hint` (riga di servizio sotto il titolo), `confirmLabel`
(etichetta della CTA multipla) e `subtitle` per opzione. Per le misure interne dello sheet
(respiro, CTA ancorata in fondo) vedi «Layout interno» (§2.6).

Ogni foglio, anche con liste lunghe, è un **form sheet alto quanto il contenuto che scorre da sé** (regola Reglo, §2.6). Il **page sheet non si usa più per le liste lunghe**: quelli che ci sono ancora (`select-options-long`, `select-student`, …) vanno portati alla regola quando si toccano.

> **Corollario, costato un rilascio rotto il 23/09/2026 (REG-510).** In un form `SCROLL_SHEET` ci deve essere **un solo contenitore scrollabile**: quello dello `SheetScaffold`. Mettere accanto a lui un'altra `ScrollView` — anche solo **orizzontale**, come una barra filtri — li fa competere per l'altezza dentro la colonna flex: quella orizzontale collassa e il suo contenuto trabocca sopra l'header e la X. Titolo, filtri e lista vanno **dentro** lo scaffold e scorrono insieme, com'è in `StudentPaymentsScreen`.

> **Tastiera nei fogli (REG-664, 30/10/2026; iOS rifatto il 14/12/2026, piano 006).** iOS: il form sheet nativo sale da solo sopra la tastiera; lo scroll NON ha `automaticallyAdjustKeyboardInsets` (calcolava il margine prima che il foglio salisse: il contenuto scorreva via e restava un foglio vuoto, «Nuovo luogo»). Con la tastiera aperta `FormSheet` accorcia il proprio tetto dell'altezza della tastiera e, se il contenuto non ci sta, scorre fino al campo attivo (`useIosKeyboardHeight` in `SheetScaffold.tsx`). Il foglio resta SEMPRE un form sheet, mai una schermata intera. Android: `automaticallyAdjustKeyboardInsets` e `keyboardDismissMode="interactive"` (scorrere NON chiude la tastiera; la si trascina giù col dito). Su Android il foglio aggiunge in fondo uno spazio alto quanto la tastiera. Vale per ogni campo in ogni `FormSheet`: niente `KeyboardAvoidingView` o `keyboardDismissMode="on-drag"` nei singoli fogli, e niente `react-native-keyboard-controller` (modulo nativo: con un OTA farebbe crashare la 2.4.0).

### 2.7 Volto e foto profilo — `Face`

Volto piatto: `FaceInitial` dal primo fotogramma, SEMPRE montata, e sopra la foto
in dissolvenza quando c'è (`FadeImage` senza skeleton, cache in memoria e su disco;
piano 020 fase 7c, 18/12/2026: niente skeleton che poi viene sostituito, lasciava a
volte il tondo senza tinta). `UserPhotoCircle` (skeleton → foto o iniziali) resta solo
per i volti legacy. Senza foto, `FaceInitial` (Tiziano 18/12/2026, «come Airbnb»): UNA
sola iniziale del nome, 40% del diametro, 600, su una tinta TENUE scelta dalla
persona (`faceTintOf` in `src/theme/faceTints.ts`, FNV-1a sull'id: stesso
utente = stesso colore in Agenda, roster, Road, profilo, notifiche), iniziale
nella stessa tinta scura; niente blu né rosa, il lime è `brandSoft` col verde
`onBrand`. È l'UNICO tondo senza foto: lo usano `Face`, `EditableFace`,
`ProfilePhotoEditor`, le pill dell'Agenda (`Capsules`), i volti nei blocchi
(`EventFaces`) e il volto clay. Mai iniziali disegnate a mano. Niente ombra. Misure: 102
nella card protagonista (`HERO_FACE`), 48 nelle liste di persone, 58 nella
striscia dei volti. **Cambiare la foto** (Airbnb): nella card protagonista il
tondino lime 32 in basso a destra (§2.8); sui volti grandi da ~200 dei fogli
il **bottoncino bianco «Modifica»** con la fotocamera, a capsula, alto 36,
16/600, ombra `float`, sovrapposto al bordo basso del volto. Tocco su volto o bottoncino = scegli la foto.

### 2.8 Card protagonista del Profilo — `ProfileHeroCard`

Misurata col righello su `airbnb-profilo` (a 390 pt, poi `ab()`): bianca,
raggio 24, ombra `card`, larga 342 e alta 227. Colonna del volto larga 215:
volto 102 a 34 dal bordo alto, col **tondino della foto** (lime con la
fotocamera `V2.onBrand` verde scuro, §1.1; in basso a destra a filo del volto, dove Airbnb ha il
distintivo); nome `heroName` 25/600 con le maiuscole a 16 sotto il volto;
riga grigia 12/400 (l'autoscuola). Colonna dei numeri da 215 a 24 dal bordo
destro: `stat` 20/600, `statLabel` 12/400, passo 62, filo `#DDDDDD`; tutto
centrato in verticale. Verificata sulla cattura (12/12): alta 232 su 234,
volto 105 su 105, passo 64 su 64.
Numeri in arrivo = osso della loro misura. La colonna dei numeri si tocca e
apre il dettaglio con un push.

### 2.9 Riga-card — `RowCard`

**Una misura sola per tutte le righe-card dell'app** (Tiziano 15/12/2026,
misurata 1:1 su Airbnb Viaggi «Check-in», 1170 px = 390 pt): card raggio 20,
padding 8, alta ~80; posto della miniatura 64 a 12 dal testo. L'icona 3D è
**trasparente** e, secondo la card (bianca o suggerimento
grigia) va così: card bianca = **riquadro grigio `#F7F7F7` 64 raggio 12 con
l'icona 40**; card-suggerimento grigia = icona 48 sul fondo. Il box nel box della
card «fuori disponibilità» era il fondo BIANCO del PNG dentro il riquadro: il
riquadro grigio resta, il PNG è sempre trasparente (Tiziano 16/12/2026, dopo una
prova senza riquadro che non gli è piaciuta; vale anche per le miniature di
Road, `ChoiceRow`, Veicoli, griglie «Segnala»/piazzale e passi dell'attesa). Se la card si tocca: **chevron** 18 `#222` a destra. Foto/mappa: 64
raggio 12 con bordino bianco e ombra leggera, come una foto appoggiata. Poi
titolo `bodyStrong` 14/600 e 1–2 righe `footnote` 13 grigie; raggio 20,
padding 8, alta almeno 80, impilate a 12, ombra `card`. Due toni:
**confermata** (bianca) e **suggerimento** chiudibile (`tone="suggestion"`:
fondo `#F2F2F2`, bordo bianco 1, X grigia). Se apre un dettaglio: push nativo
da destra, perché la miniatura ha un'ombra sua e la card anche (criterio di §4.1). Mai riquadri attorno all'icona, né a mano né nel PNG.
**Scelta** (tab Passaguida «Cedi», piano 008, 15/12/2026): `trailing` = casella
tonda a destra (`Checkbox round`: 24, filo 1,5 `#B0B0B0`, piena = tondo nero con
la spunta); `selected` = filo nero 2 attorno alla card, strato a parte che entra
in dissolvenza (180 ms, l'ombra non si ricrea); `off` = card spenta che non si
tocca (opacità 0,45, niente ombra, filo `#EBEBEB`) col motivo come sottotitolo.
**Chevron** a destra (`trailing`) quando la card apre un passo (fascicolo, card
della home). La riga grigia è UNA; solo il motivo della segreteria fra
virgolette («Da sistemare», piano 009) ne prende due (`subtitleLines={2}`).

**Firma col dito** (Tiziano 15/12/2026, vale per ogni area di firma o disegno
col dito): mentre si firma la schermata NON scorre e il foglio non si chiude
trascinando: il dito dentro l'area muove solo il tratto. La pagina della firma
non scorre (`DossierStep scroll={false}`), il `PanResponder` non cede il gesto
(`onPanResponderTerminationRequest: () => false`); un pad dentro un foglio o in
una pagina che scorre blocca lo scroll e il pan del foglio per tutto il gesto.
Si prova con un tratto verticale lungo dentro l'area.

### 2.9quater Misure del video di Airbnb applicate ovunque (piano 011, 16/12/2026)

- **Passi di un percorso** (`FlowShell`, fascicolo): titolo 26/31 (`V2_STEP_TITLE`), riga grigia 17/25
  (`V2_STEP_SUBTITLE`), barra 2 pt, cambio passo a pagina intera (§4).
- **Secondario sotto una primaria** (formato CTA, `Button variant="secondary"` con `size="large"`): bianco col
  filo `#DDDDDD`, alto 48, 12 sotto la primaria (Airbnb «Scopri le ricompense»). Il secondario medio/piccolo
  (40, «Mostra tutti», affiancati) resta grigio pieno. `Moment` e passi del fascicolo usano il formato CTA.
- **Bottone spento**: etichetta `V2.inkOff` `#B0B0B0`.
- **Lasciate di proposito**: X nel tondo grigio (da noi X nuda, regola di Tiziano 14/12), CTA rosa sfumata (da
  noi nera/lime), «Avanti» compatto a destra (da noi CTA a tutta larghezza: le nostre etichette sono lunghe,
  «Fotografa la tessera»), entrata del contenuto dei fogli in sola dissolvenza (da noi la cascata §4.2).

### 2.9bis Card a filo — `Card tone="outline"` (piano 011, 16/12/2026)

Dentro un foglio o in una pagina bianca, quando un blocco va raccolto (il
«timbro» del foglio di Airbnb): filo 1 `lineStrong`, raggio 24, padding 24,
**mai ombra** (l'ombra è solo per le superfici che stanno sopra il fondo). Nei
fogli le card sono sempre a filo.

### 2.9ter-bis Foglio protagonista — `SheetHero` (piano 011, 16/12/2026)

Fogli di una DECISIONE o di un risultato con un'icona 3D (il foglio di Airbnb con la casetta): niente titolo in
testata, `SheetHero` in cima (icona ~100–140 centrata, titolo 40/46 600 centrato, riga grigia 18/24), poi le
righe di contorno grigie centrate, un filo, il resto; nel piede primaria nera, secondario bianco col filo a 12,
nota 13 grigia centrata. Usato da: «Entri in modalità Road?»
(guida singola e di gruppo), «Guida finita» di Road (volto 88 al posto dell'icona, `lead`).

**Rapporto icona/titolo** (misurato sul foglio di Airbnb con la casetta, Tiziano 16/12/2026, a 402 pt): casetta
VISIBILE 98×84, titolo 32,5 dalla cima delle lettere alte alla base, 29 fra icona e titolo, rapporto 2,58. Il nostro
titolo 40 misura 29 (già un po' più piccolo di Airbnb): icona VISIBILE alta ~75 e ~26 fra icona e titolo. Si misura
la parte piena dell'immagine, non il riquadro: le immagini 3D hanno margini trasparenti diversi (la moto è quadrata
e piena al 74 % in altezza, l'auto quasi piena), quindi riquadro e `artGap` si scelgono per immagine.

**Altezza ferma all'apertura**: un foglio protagonista si apre già alla sua altezza finale, coi dati pronti, senza
skeleton. Chi lo apre aspetta i dati (es. `waitLessonPlan` prima dell'invito Road, tetto 3 s); il foglio decide al
primo fotogramma quali righe ha e non ne aggiunge né toglie dopo. Verifica: video dell'apertura, la cima del foglio
si ferma una volta sola.

### 2.9ter Valutazione — `EvaluationHero` + `EvaluationRow` (piano 012, 16/12/2026)

Un solo modo di mostrare un pagellino: pagina della guida fatta e «Come stai
andando» (allievo), foglio «Pagellino» del dettaglio allievo (istruttore).
Modello: le **recensioni di un annuncio Airbnb** (misurate sulla cattura a 390 pt).
La stella 3D e la card bordata del piano 011 sono state tolte (Tiziano, 16/12).

- **Testa**: il **risultato in cifre grande** al centro («4,1», una cifra decimale
  con la virgola come «5,0» di Airbnb; `evaluationAverage`/`formatScore`) 70/78
  600, spaziatura −2,4 (Airbnb: cifre alte ~51 pt; peso 600, mai 700). Sotto, il
  **risultato in parole** 26/32 600 («Bene in 3 voci su 5»), poi una riga grigia
  16/22 con la scala e la **data una volta sola** («Media da 1 a 5 · ultimo voto
  il 14 dic»; nella guida fatta «Il pagellino di Marco · media da 1 a 5»).
  Niente icone, niente alloro, niente card: sta sul fondo bianco. Filo, poi le voci.
- **Voci** dalla più debole, ritmo delle liste di Airbnb: 20 sopra e sotto, filo
  `line` fra una voce e l'altra. Nome 16/400 a sinistra, **parola del voto a
  destra** 16/400 («Da rivedere», «Da rifinire» neri; «Bene» grigio; l'istruttore
  vede anche «· 2/5»). Barra di Airbnb da **4 pt**, riempimento `ink` #222 su
  binario `line`, capi tondi. Si riempie entrando (420 ms `V2_EASE`, 50 ms fra le
  voci, solo `scaleX`).
- **Mai** «Ultimo voto il …» su ogni voce. Sotto la voce solo «Prima 3/5, il 7
  dic» quando il voto è cambiato (istruttore). Niente stelle né distribuzione dei
  livelli. Nella pagina della guida sta sul fondo del foglio (niente card); nei
  fogli è il contenuto del foglio, senza CTA.

### 2.10 Card piatta che si apre — `ZoomCard`

Foto o mappa con angoli tondi (raggio 20) e il testo sotto (`caption` 13/600,
poi `footnote` 13 grigie, passo 19, 11 dalla foto, rientro 4), sul fondo:
nessun contenitore, nessuna ombra. In carosello: 165 × 157 (grande), 106 × 100
(piccola). Si apre con lo zoom (§4.1); la sorgente è SOLO la foto.

### 2.11 Etichetta sulla foto — `PhotoLabel`

Riquadro bianco in alto a sinistra della foto (10 dal bordo, 12 dall'alto),
raggio 10, testo 12/600 `#222`, ombra `thumb`. **Solo se dice qualcosa di vero
e utile** («Esame vicino», «Prima guida»), al massimo una per card e mai su
tutte. Niente colori né icone dentro. Si passa con `ZoomCard label`.

### 2.12 «C'è altro sotto» — `ClayScrollHint`

Componente da riusare in OGNI pagina che scorre e il cui contenuto può andare oltre lo schermo (riepiloghi, liste di scelte, moduli lunghi). File: `src/components/clay/ClayScrollHint.tsx`.

- **Cosa**: un cerchio bianco di 38 pt (ombra `V2_SHADOW.float`; tondo, non una capsula) con `chevron-down` 18 nero, in basso al centro del riquadro che scorre, 10 pt dal bordo.
- **Quando compare**: solo se sotto ci sono più di 24 pt di contenuto nascosto (`useScrollMore` misura riquadro, contenuto e posizione). Arrivati in fondo sparisce in dissolvenza (160 ms); se il contenuto ci sta tutto non compare mai.
- **Tocco**: porta in fondo (`scrollToEnd({ animated: true })`).
- **Movimento**: dondola di 4 pt in loop, 720 ms per verso, curva `inOut(sin)`. È l'unico movimento in loop ammesso su un comando: discreto, senza molle (resta la regola di §4), `ReduceMotion.Never`. Entra in dissolvenza (200 ms).
- **Uso**:

```tsx
const more = useScrollMore();
<View style={{ flex: 1 }}>
  <ScrollView ref={ref} {...more.scrollProps}>…</ScrollView>
  <ClayScrollHint visible={more.more} onPress={() => ref.current?.scrollToEnd({ animated: true })} />
</View>
```

- **Dove c'è già**: nel guscio del percorso unico (`FlowStep` in `src/flow/FlowShell.tsx`), quindi in tutti i passi lunghi di registrazione e onboarding, riepilogo compreso.
- **Non usarla** nei form sheet ad altezza adattiva (non scorrono) né sopra una CTA: sta nel riquadro che scorre, la CTA sta sotto.

### 2.13 Settimana a riquadri — `StudentWeekGrid`

Il disegno unico delle disponibilità dell'allievo: una griglia 7 giorni × 3 momenti. File in `src/components/studentAvailability/`.

- **Riquadro**: 52 pt di altezza, raggio 14, fondo `#F3F3F3`; pieno = `#222`. In `compact` (riepiloghi, sola lettura): 30 pt, raggio 9, senza orari sotto i momenti.
- **Intestazioni**: giorni in minuscolo («lun»… 13/600), momenti a sinistra (14/600) con le ore sotto (11,5 `ink4`). Sono comandi: il giorno riempie la colonna, il momento la riga; premuti prendono un fondo `rgba(17,17,17,0.06)`.
- **Orario preciso**: blocco nero più corto dentro il riquadro, in proporzione all'orario (mai sotto un terzo se è l'unico), raggio 9, con le ore in bianco 9,5/600 quando sono ore intere («15–17»). Più blocchi nello stesso riquadro restano senza scritta: il dettaglio è nella lista sotto.
- **Movimento**: 0,94 sotto il dito in 120 ms; il nero entra in dissolvenza e scala 0,86→1 in 220 ms, curva `FLOW_EASE`, senza rimbalzo, mai spento.
- **Aptica**: selezione per un riquadro, impatto leggero per riga, colonna e interruttore, avviso se il tocco non passa.
- **Niente pillole né badge**: il conteggio è una riga di testo («9 momenti scelti · tocca ancora per togliere»); gli orari precisi sono righe di lista (`ListRow`) con una × monocromatica, e l'ultima riga è sempre «Aggiungi un orario preciso» con un + monocromatico.
- **Composizioni pronte**: `StudentAvailabilityPicker` (interruttore + griglia + conteggio + orari precisi: l'editor, non rifarlo a mano), `StudentWeekCard` (card col titolo, «N momenti» e la griglia compatta), `StudentPreciseSheet` (foglio: sette lettere tonde da 40 pt per il giorno, rotelle «Dalle» / «Alle»).

### 2.14 Tab bar (iOS nativa Liquid Glass + `AppTabBar` su Android)

> **REG-800 (26/11/2026, approvato da Tiziano sulle anteprime v3) — vale questo, il resto della sezione è storico.**
>
> - **iOS = barra di sistema.** `NativeTabs` di expo-router (`expo-router/unstable-native-tabs`, `UITabBar` di react-native-screens 4.16) in `app/(tabs)/_layout.tsx`: su iOS 26 è il vetro Liquid Glass del sistema (capsula che galleggia, lente grigia sotto la voce attiva: è di sistema, non un nostro badge). Niente build nativa: il nativo c'era già, passa con l'OTA.
> - **Android = `AppTabBar`** (barra JS «B · vetro» di prima) con le stesse icone, disegnate in SVG (`SvgXml`).
> - **Set icone Reglo** — sorgente unica `src/theme/tabIconArt.ts` (griglia 28, tratto 1,8, terminali e giunti tondi, grammatica SF Symbols). Spenta: tratto grigio `#8E8E93`. Accesa: la stessa sagoma con i **suoi colori realistici**, piatti (casa mattone col tetto rosso, volante nero, tessera rosa, pin verde, campanella oro…). Ripresi da Tiziano il 13/12/2026 dopo la prova «lime + contorno nero» (12/12) e «lime + contorno verde scuro»: entrambe scartate. Niente blu (la maglia blu notte di «Allievi» ora è verde) e niente lime contro il nero. Dopo ogni modifica a `tabIconArt.ts` rigenera i PNG con `npx tsx scripts/build-tab-icons.ts`.
>
> | Voce | Icona | Accesa |
> |---|---|---|
> | Oggi (titolare) | sole | sole giallo, raggi arancio |
> | Agenda (istruttore, titolare) | calendario | foglio bianco, intestazione rossa, oggi in rosso |
> | Road (istruttore) | percorso con pin | strada asfalto, pin verde `#2FA65A` |
> | Allievi | due persone | visi rosa carne (quello dietro un filo più scuro), maglie blu notte `#1F2D4F` e grigio scuro `#48484A` |
> | Tu / Profilo (tutti) | patente | tessera rosa |
> | Home (allievo) | casetta | tetto rosso, corpo mattone |
> | Guide (allievo) | volante | nero |
> | Passaguida (allievo; «Scambi» fino al 30/11/2026) | biglietto | rosso, frecce bianche |
> | Quiz (allievo in teoria) | libro aperto | pagine crema, segnalibro rosso |
> | Notifiche (allievo in teoria) | campanella | oro |
>
> - **iOS, PNG:** le tab native vogliono immagini. `npx tsx scripts/build-tab-icons.ts` genera `assets/tab-icons/<chiave>.png` (spenta) e `<chiave>-on.png` (accesa) @1x/@2x/@3x da `tabIconArt` (rasterizza con `sharp` del repo web). Se cambi un disegno, rigenera. Mostrate a **colori originali** (non tinte dalla barra) grazie a `patches/expo-router+6.0.23.patch` (`imageSource` al posto di `templateSource`): icona spenta e accesa devono essere dello stesso tipo, per questo anche la spenta è un PNG già grigio.
> - **Etichette:** su iOS 26 il vetro disegna le etichette spente in nero di sistema (il colore grigio passato a `labelStyle` viene ignorato); accesa nero semibold. Android: grigio `#8E8E93` spenta, nero accesa.
> - **Voci per ruolo:** titolare Oggi · Agenda · [Road] · Allievi · Tu; istruttore Agenda · [Road] · Allievi · Tu; allievo in pratica Home · Guide · [Passaguida] · Profilo; allievo in teoria Quiz · Profilo · Notifiche (badge rosso solo con non lette). **Allievo in attesa o patentato (una voce sola): nessuna barra.** Se un allievo scende a una voce sola ad app aperta, su iOS resta la sola Home fino al riavvio (smontare la barra nativa a caldo manda in errore react-native-screens).
> - **Spazio in fondo (iOS), principio** (Tiziano 16/12/2026): il contenuto scorre SOTTO il vetro fino in fondo allo schermo, come Airbnb; niente fasce, sfondi o contenitori che lo tagliano all'altezza della barra. Lo spazio per l'ultimo elemento è solo aria in fondo allo scroll. TUTTE le radici stanno sotto il vetro (Oggi, Agenda, Road, Allievi, Tu; Home in pratica, teoria, attesa e patentato, Guide, Passaguida, Profilo, Notifiche, Disponibilità) → `useTabBarOverlap()` (lo fanno già `TabPage`, `HomeFrame`, `PushPage`). Le pagine `PushPage` si tengono l'aria da sé e NON vanno in `TAB_FULL_PAGES`: lì (spazio riservato dallo stack = fascia bianca) restano solo le pagine vecchie non migrate e quelle col piede fisso che copre la barra (`useTabPageReserve`). Fogli e modali coprono la barra da sé.
> - **Road e Agenda (iOS):** la «Torna in Road» galleggia sopra la barra nativa (SDK 54 non ha `bottomAccessory`); la barra del blocco fantasma dell'Agenda («Guida ⌄ · Continua») le sta sopra invece di prenderne il posto.
> - **Rimpicciolimento allo scroll:** `minimizeBehavior="onScrollDown"` è impostato ma con react-native-screens 4.16 non scatta (lo scroll delle nostre schermate non è quello che UIKit segue). Da riprovare con SDK 55.
> - Tocco sulla voce già attiva: torna in cima alla pila (comportamento nativo).

> **Reattività (28/10/2026):** la voce toccata si accende già al tocco (`onPressIn` → stato locale `pressedKey`), senza aspettare che la navigazione renderizzi la schermata nuova; si riallinea a `state.index` appena la navigazione è avvenuta, o si spegne se il tocco è annullato.

La capsula clay con la bolla in rilievo è stata bocciata il 28/10/2026 («sembra
la versione finta di quella nativa Apple»): non riproporla.

### 2.15 Haptic

`expo-haptics`: selezione a ogni voce del segmentato, dell'interruttore e dei
riquadri; impatto leggero sulle CTA e sui gesti che rilasciano; successo /
errore sull'esito di un'azione.

### 2.16 Menu nativi — `AgendaTitleMenu` e `InstructorMenuTrigger`

Un menu che compare su un elemento (scegliere la vista, le azioni su una persona) è SEMPRE il menu di sistema di
iOS, mai un `Modal` fatto a mano: chiudendosi, un `Modal` tiene fermo lo schermo ~200 ms (piano 018, 17/12/2026).

- **Al tocco** = `Menu` di SwiftUI da `@expo/ui` (modulo già nei binari, caricato in `SWIFT_UI` di
  `src/components/SFSymbol.tsx`, modificatori in `SWIFT_UI_MODIFIERS`): niente build nativa.
  - `AgendaTitleMenu` (`src/components/agenda/AgendaTitleMenu.tsx`): «dicembre ⌄» dell'Agenda, come «Mese ⌄» del
    Calendario di iOS. Etichetta in SwiftUI: Figtree 26/600 (`font({ family: 'Figtree-SemiBold' })`, `kerning`), con
    `fixedSize()` (senza, il testo sparisce) e `chevron.down` 16. Voci scelte = `Toggle` (spunta di sistema), gruppi
    in `Section` (linea fra i gruppi: prop `separated`), `buttonStyle('plain')`.
  - `InstructorMenuTrigger` (`src/components/schoolDay/InstructorMenu.tsx`): il menu dell'istruttore (testate delle
    colonne di «Tutti», nome nella settimana di un collega). L'etichetta è la vista RN di sempre dentro `RNHostView`;
    in testa il nome in una `Section` col titolo; ciò che faceva il tocco diventa la prima voce (`primaryLabel`).
- **A pressione lunga** (solo dove il tocco deve fare altro): `Menu` con `onPrimaryAction`, oppure `Link.Menu` di
  expo-router (il ripiego quando `SWIFT_UI` manca). Dentro `Link asChild` stile fisso e appiattito.
- **Android**: non c'è il menu di sistema; `AgendaTitleMenu` usa il menu a mano, `InstructorMenuTrigger` il foglio
  delle opzioni a pressione lunga.
- Voci: SF Symbols monocromatici, verbo o nome breve («Chiama», «Disponibilità», «Segna malattia»).

---

## 3. Pattern per schermata

Per ogni schermata si sceglie il pattern Airbnb adatto alla funzione (§0.2).
La tabella «schermata Reglo → pattern → perché» sta nel piano
`plans/design-system/001-design-system-v2.md`.

| Cosa fa l'utente | Pattern Airbnb | Forma |
|---|---|---|
| consultare, scorrere, scegliere fra tante cose | **Esplora** | sezioni con `SectionHeader` e caroselli di `ZoomCard` piatte |
| capire cosa succede oggi e i prossimi passi | **Viaggi** | timeline, righe-card bianche con miniatura o icona 3D, «+» bianco che galleggia |
| profilo e impostazioni | **Profilo** | `TabPage`, `ProfileHeroCard`, poi `ListSection`/`ListRow` con le icone a linea |
| trovare una persona | **Messaggi** | righe semplici con volto, ricerca, `Segmented` |
| azioni operative frequenti (presenze, prenotare, confermare, pagare) | **componenti rapidi** | form sheet nativo, foglio d'azione, CTA nera; anche se Airbnb non ha l'equivalente |

### 3.1 Profilo («Tu», Profilo allievo)

`TabPage` col titolo, la card protagonista coi numeri del mese (tocco → «Ore di
guida»), poi le sezioni di righe con l'icona a linea: Contatti, Autoscuola /
Lavoro, Preferenze, Account. «Esci» è una riga normale; «Elimina account» la
sola in rosso. Le modifiche si fanno in un foglio (un campo per foglio).

### 3.2 Agenda istruttore / titolare — componente rapido

Feature doc: [features/agenda-istruttore.md](features/agenda-istruttore.md).
La griglia settimanale resta (la vista Giorno a lista è stata bocciata il
29/10/2026). Testata v2 (13/12/2026, tavola fase6/31 sul calendario di
Airbnb Host): pill di filtro «La mia · Tutti» centrate in cima (solo titolare-
istruttore; `FilterPills`, §2.5bis: solo tocco, la pill scelta cambia colore in dissolvenza 180 ms), titolo «dicembre ⌄» 26/600 che apre il menu delle viste, orologio
e campanella tondi grigi 40, l'avviso «fuori disponibilità» come `RowCard`.
«Nuovo» è la capsula nera al centro sopra la tab bar.

- **Griglia** (v2, 13/12/2026, tavola fase6/31): striscia dei giorni come
  Airbnb Host (lettera 13 grigia, numero 18/500 nel cerchio 28, oggi nero,
  puntino sotto i giorni occupati), ora alta 48, ore «08» 12/600 nere,
  colonne bianche col filo `#F2F2F2`, **non disponibile `#F7F7F7`**, linea
  dell'ora nera. «Oggi» sta nel menu del titolo «mese ⌄».
- **Blocchi delle guide = resa «brillante»** (v2, 13/12/2026): fondo chiaro e
  vivo nella tinta scelta dall'autoscuola, nome e orario nella stessa tinta
  scura, ombra in tinta, niente bordo né barretta. Una sola funzione:
  `agendaBlockLook(hex)` in `src/utils/agendaColors.ts`
  ([agenda-block-colors.md](features/agenda-block-colors.md)). Il bordo del
  cambio automatico (REG-622) resta. Esami viola come il web, gruppi verde,
  gruppi moto ambra; annullata/assente: grigio; esame il giorno dopo: rosso.
  Blocchi istruttore (pausa, blocco, malattia, ferie): righine grigie,
  niente bordo, senza icona; la pausa tra guide si legge «Pausa». Dettagli in [features/agenda-block-colors.md](features/agenda-block-colors.md).
- **Colori = «Aspetto agenda»**: i blocchi usano **esattamente il colore scelto in «Aspetto agenda»** dall'autoscuola (anche blu/azzurro), nella resa «brillante» — decisione di Tiziano del 29/10 e del 12/12 («i colori devono rispettare i setting Aspetto agenda»). La regola `NEUTRAL_BLUE` provata la notte del 28/10 è stata eliminata.
- **Creazione dal tocco sulla griglia** (05/11/2026, anteprime W1 + C-b + v3
  approvate da Tiziano; dettagli in [features/quick-book.md](features/quick-book.md)):
  - **Bozza**: velo nella tinta del tipo (Guida = giallo delle guide, Di gruppo
    = verde foglia, Esame/Teoria/Blocca neutri) + contorno sottile 1.5, due
    pallini bianchi bordati (9 pt) agli angoli opposti: in alto a destra
    l'inizio, in basso a sinistra la fine. Presa in mano: velo più pieno,
    contorno più scuro, scala 1.02, il pallino trascinato cresce, compare la
    durata e a sinistra della griglia l'orario del bordo. Tocco sulla bozza = la
    toglie. Mai il rettangolo nero/grigio con le maniglie tonde al centro.
  - **Barra in basso** al posto della tab bar (la tab bar sfuma e scende di 10
    pt): bianca, filo sottile sopra, niente ombra. A sinistra il tipo «Guida ⌄»
    (17/600) e sotto «Ven 6 nov · 13:00 – 14:00» (13.5 grigio, fascia nera
    sottolineata); a destra UNA CTA nera «Continua» (`Button` v2, 48, raggio 12). Niente card flottante, niente icone 3D nella barra.
  - **«Cosa vuoi creare?»**: form sheet adattivo (X, niente grabber), righe
    alte 76 con l'oggetto 3D in una scatola 52×46, nome 17/600 + spiegazione
    14 grigia, spunta nera sul tipo scelto; il tocco applica e chiude.
- **«La mia · Tutti» (REG-794, 26/11/2026)**: il titolare-istruttore ha il
  selettore a due voci sotto il titolo (`Segmented`, REG-828); «Tutti»
  (e il titolare puro) è il **giorno della scuola**: una colonna per istruttore
  da 132 pt che scorre in orizzontale, ora 60 pt, colonna delle ore 44 pt e fila
  dei volti (volto 28 + «Sara B.» 13.5/600 + «9 guide» 11.5) ferme; striscia
  della settimana con il giorno a parole 19/600 e il giorno scelto nel cerchio
  nero 30. Blocchi: nome 12.5/600, orario 11/500, mezzo se acceso. Stessi
  colori della settimana. Dettagli: [features/giorno-della-scuola.md](features/giorno-della-scuola.md).
  La settimana con tutti gli istruttori nella stessa colonna è stata tolta.
- **«+»**: apre il foglio **«Nuovo»** (`home/add-action`): righe di solo testo
  (Guida, Guida di gruppo, Esame, Lezione teorica, Blocca un orario, Malattia),
  titolo + una riga che spiega, niente icone.

### 3.3 Allievi — pattern Messaggi

**Niente righe di servizio sotto i titoli grandi** (Tiziano 16/12/2026): sotto
il titolo di una sezione principale non va una riga di conteggi o di data
(«6 allievi · 1 guida con te…», «2 da leggere», la data sotto «Oggi»). Il titolo
sta da solo; i numeri, se servono, stanno nel contenuto (badge, pill, card).

Titolo grande senza riga sotto (Tiziano 16/12/2026: via «6 allievi · 1 guida con te…»), ricerca e «Il mio gruppo» come tondi grigi; «I miei · Tutti»
come pill di filtro `FilterPills` (Tiziano 16/12/2026: è un filtro, non un segmentato; due liste sempre montate in dissolvenza incrociata 180 ms, pill uniche sopra che scorrono col titolo); esame vicino come `RowCard`; poi le righe (§2.1, lista di persone) in due sezioni:
«Guidano con te questa settimana» (lista propria) o «Guidano questa settimana» («Tutti» e titolare), poi «Gli
altri» (17/12/2026: la striscia di volti è diventata la prima sezione, niente allievi ripetuti). A destra la
prossima guida («ven 18 · 15:00»); sotto «Con Marco» se l'allievo è di un altro istruttore (per il titolare
sempre), l'esame, «N da pagare» (nero da 3), altrimenti le ore di guida. Uguale per tutti i ruoli staff. Ricerca:
stesse righe in ordine alfabetico, «Nessun risultato» solo testo. Stato vuoto: `EmptyMoment page` con
`icons3d-ai/persone` 132, senza CTA, testo per ruolo (titolare: «Quando iscrivi un allievo alla tua autoscuola, lo
trovi qui.»; titolare-istruttore in «I miei»: «Nessun allievo tuo · Gli allievi della tua autoscuola sono in
«Tutti».»; istruttore: «Quando l'autoscuola ti assegna un allievo, lo trovi qui.»).

### 3.4 Stato vuoto e momenti a tutta pagina

**Modello unico** (piano 009, approvato da Tiziano il 15/12/2026), componente
`Moment` (`src/components/v2/Moment.tsx`): fondo bianco; icona 3D **170** al
centro; titolo 25/600 centrato, 32 sotto l'icona; una riga 14/400 grigia
(`#6A6A6A`), al massimo due; se c'entra un'autoscuola, `SchoolLine`: **logo 24
accanto al nome** (raggio 6), sempre il logo quando c'è, le iniziali su tondo
grigio chiaro solo se manca; CTA nera `#222` 48 raggio 12 **fissa in fondo**, il
secondario grigio 40 sotto. Niente card attorno, niente raggi, aloni, stelle
filanti, riquadri scuri del logo, capsule clay. Al massimo uno per schermata.
**Coriandoli** (`ConfettiBurst`, scelta B): una manciata (14) che cade e sparisce
in 1 s, solo opacità e transform; mai in loop. Vale anche per lo stato vuoto.

Ordine al centro (anteprime 009): icona, titolo, riga dell'autoscuola (16 sotto),
riga grigia (8 sotto). Entrata: cascata v2 (scala 0,95 → 1 e opacità, 280 ms).
Barra in alto 52 (comando a 16 dal bordo). Varianti, tutte su `Moment` (fase 6,
15/12/2026): **CTA** in fondo (Eccoti «Andiamo», Ci siamo «Entra», Fatto / A
posto così «Vai alla home»); **tocco sulla pagina** senza bottoni (`onPress`:
Inviato, Sistemato); **Rieccoti** (iscrizione e rientro nel guscio) ha il
timbro grigio e la CTA «Continua» e resta finché non si tocca (Tiziano 15/12/2026); **riga grigia 13** in fondo quando si chiude da
solo (`hint`, `fascicolo-fatto`) con la linea nera piena del fascicolo sotto la
barra (`track`); **«Esci» diretto** in alto a sinistra (`MomentPill`, sala
d'attesa) col secondario «Vedi il fascicolo» e tirare giù per aggiornare
(`refreshControl`); **volto** 132 al posto dell'icona (`hero` + `MOMENT_FACE`,
QR dell'istruttore: foto, iniziali su grigio solo senza foto) con la X nuda.
Icone: Eccoti = festa, Rieccoti / A posto così = timbro grigio, Inviato =
busta, Sistemato = timbro colorato, Ci siamo = chiavi, Fatto = trofeo, sala
d'attesa = clessidra o l'icona del passo che manca / da rifare. Il momento
**di fine percorso** (registrazione, primo accesso, onboarding: «Eccoti,
Sara!») è un momento vero: `runWelcome` (`src/flow/welcome.ts`) lo apre a
tutta pagina sopra il guscio, con logo, coriandoli e «Andiamo»; la sessione si
apre al tocco. Anche il «Rieccoti» del rientro nel guscio è un momento vero a
tutta pagina (`FlowProvider intro`, `runMoment({ resume: true })`). Restano
senza CTA solo le pause di passaggio del guscio (`MomentBody` dentro
`FlowShell`, la stella), che vanno avanti da sole.

### 3.4bis Stato vuoto dentro una tab (capsula ferma)

Ricognizione dei pattern di Airbnb del 16/12/2026 (tavola `pattern.png`: Esplora,
pannello «Dove?», Viaggi, Preferiti), scelta di Tiziano lo stesso giorno:

- **La capsula non si sposta mai.** Quando la pagina è vuota la capsula «Prenota
  una guida» (col «+») resta in cima, della sua misura, come «Inizia la ricerca»
  di Esplora: niente capsula al centro, più grande o duplicata da una CTA nera.
  Sotto va contenuto utile: il momento piccolo e il recente.
- **Il momento grande con un'azione sta solo nelle tab senza capsula.** In una tab
  con la capsula il momento non ha bottoni (l'azione è la capsula); nelle tab
  senza capsula il momento vuoto è icona, titolo e una riga, e la CTA c'è solo se
  l'azione non esiste già altrove in vista.
- **Componente** `EmptyMoment` (`src/components/v2/EmptyMoment.tsx`): icona 3D,
  titolo, una riga 14/400 grigia (al massimo due), centrati, nessuna entrata
  propria (entra con la sua `CascadeItem`). `page` = titolo 25/600 a 32
  dall'icona (Guide: leva alta 150, a ~80 sotto le pill); `compact` = titolo
  22/600 passo 27 a 14 (Home: volante 132 appoggiato a 12 sotto la capsula).
  Skeleton = `SkEmptyMoment` con la stessa forma quando la cache dice già «vuoto»
  (la forma si sceglie con `useBonesShape`: mai ossa che cambiano forma nel
  fotogramma in cui entra il contenuto).
- **Home allievo senza guide in programma** (si può prenotare): capsula in cima;
  volante, «Nessuna guida in programma», «Tocca «Prenota una guida» qui sopra.» +
  i crediti; poi «Le tue ultime guide» in righe (miniatura 64, «Gio 11 dic ·
  10:00 · 1 h», istruttore), poi gli eventuali suggerimenti (posti liberi,
  gruppi). **Guide** senza guide: le pill restano, il momento della leva in
  «Fatte» e in «In programma», senza bottone.
- **Home allievo che NON può prenotare** (Tiziano 16/12/2026, proposta 1 di
  `home-noprenota`): la capsula resta al suo posto e si **spegne** (filo
  `#EBEBEB` al posto dell'ombra, «+» e testo `#B0B0B0`, non si tocca: mai
  «Le tue guide» al suo posto). Sotto, lo stesso momento piccolo col motivo
  (icona del caso, titolo, una riga) e **al massimo un'azione GRIGIA**
  (`EmptyMoment action`, secondario 40 a tutta larghezza: «Chiama Marco» se c'è
  il telefono dell'istruttore, «Vedi i crediti»); poi le ultime guide. Casi:
  pausa per debito (salvadanaio), sospese dalla segreteria (lucchetto),
  crediti finiti (salvadanaio), percorso non attivato (timbro grigio), patente
  mancante (tessera), teoria (esame). **Eccezione**: con la prenotazione
  dall'app spenta e con «solo eccezioni» NON si spiega che le guide le fissa
  l'autoscuola: niente capsula (nemmeno spenta), solo il calendario,
  «Nessuna guida in programma» e una riga calda («Quando l'autoscuola ti fissa
  una guida, la trovi qui.»), senza CTA; sotto le ultime guide e, con
  le eccezioni, solo i posti liberi veri quando ci sono (niente elenco «Quando
  puoi prenotare tu»). Limite settimanale e priorità esami non chiudono:
  capsula accesa, cambia solo la prima riga del momento («Settimana al
  completo: prenoti dalla prossima.», «Alcuni giorni sono riservati a chi ha
  l'esame a breve.»).

### 3.5 Dettaglio

Da una card piatta: zoom, la foto diventa la copertina. Da una card bianca o da
una riga: push nativo da destra. Titolo del dettaglio `title` 26/600; ciò che
la card sapeva si vede subito, il resto ha lo skeleton. Le informazioni sono
**righe di dettaglio** (§2.1, `ListSection detail`): il dettaglio allievo è il
primo che le usa, tutti i dettagli e i fogli seguono la stessa regola.

### 3.6 Copertine

**Copertina elastica** (REG-661, 30/10, `src/components/clay/StretchyCover.tsx`): per le pagine con mappa o illustrazione in alto (home Road, Punti critici, allievo: Home `home-quartiere`, Guide `guide-strada`; Passaguida non ha copertina dal 30/11/2026). Ricetta in §1.6 «Copertine e auto». Le illustrazioni di copertina riempiono tutto il quadro (niente diorama sul vuoto), colori caldi e verdi sbiaditi, soggetto in basso a sinistra/centro: in alto a destra c'è la campanella. La copertina sta dietro lo scroll; copertina e foglio scorrono insieme; tirando giù la copertina si allarga ancorata in alto (niente vuoto bianco), scorrendo su sale a metà velocità. Con poco contenuto la copertina riempie lo spazio, il foglio arriva alla tab bar e lo scroll si ferma dove finisce il contenuto. Solo transform guidati dallo scroll; cambi di altezza in 220 ms senza rimbalzo.

### 3.7 Scegliere tra più date — card-slot delle Esperienze

**Guide di gruppo con posti liberi** dell'allievo (piano 016 fase 8, approvato da Tiziano il 17/12/2026,
`GroupLessonInvitesScreen` + `GroupInviteSheet`), copia del riferimento Airbnb «Upcoming availability» delle
Esperienze, misurato alla stessa scala:

- **Copertina**: l'illustrazione del concetto UNA volta sola, accanto al conto («3 guide con posti liberi», 16
  grigio; illustrazione 84). Niente riga descrittiva in più; l'illustrazione non si ripete nelle card.
- **Card**: bianca, **niente filo**, ombra morbida e larga (0 2 12 5% + 0 10 36 8%), raggio 28, contenuto
  **centrato**, a tutta larghezza in lista (il carosello lasciava mezza pagina vuota): giorno 17/600, orario 16
  grigio (senza durata), riga dei posti 13/600 nera («Ultimo posto» / «2 posti liberi»), poi la **nuvola di
  cerchi** (88 pt, posizioni e diametri misurati sul riferimento): volto dell'istruttore 51 (foto o iniziali),
  posti presi = cerchi grigi pieni anonimi `#DDDDDD` col bordino bianco, posti liberi = cerchi **tratteggiati**
  vuoti (`#C4C4C4`, 1,5, tratto 2,5). Niente pallini ●◎○, niente istruttore e auto in card, niente bottoni.
  Componente `SeatCloud` in `src/screens/groupInviteShared.tsx`.
- **Tocco**: `PressableScale` 0,98 (solo transform, l'ombra non si ricrea), poi **form sheet ad altezza
  adattiva** col dettaglio. Niente stato selezionato né barra fissa «scegli e conferma» (bocciati da Tiziano).
  Zoom escluso perché la card ha l'ombra (§4.1).
- **Foglio**: nuvola in alto, giorno 22/600, orario, posti; istruttore (volto 40) e auto (icona a linea) in righe
  discrete; footer con la CTA lime «Prendi il posto» e «Non mi interessa» (`Button variant="plain"`). Se non si può
  prendere, la frase del perché al posto delle CTA. Il foglio si chiude solo sulla risposta del server.
- **Skeleton** `SkInvite` (copertina + card con le stesse quote).

---

## 4. Movimento e caricamento

Regole di fondo: **niente compare o sparisce di botto**; 200–300 ms, curva unica
`V2_EASE` = `bezier(0.2, 0, 0, 1)`, **nessun rimbalzo**; si animano solo
transform e opacità, mai le ombre; **«Riduci movimento» non spegne niente**
(`ReduceMotion.Never` su ogni animazione, mai `useReducedMotion` per togliere).

| Token `V2_MOTION` | Durata (ms) | Cosa |
|---|---|---|
| `press` | 160 | tocco di card e righe (scala 0,98) e dei bottoni medi e piccoli (0,97) |
| `pressDimIn` / `pressDimOut` | 60 / 120 | tocco delle CTA grandi (`Button size="large"` → `PressableScale dim`): **niente scala**, uno strato si posa sotto la scritta e torna via: si scurisce il fondo, la scritta resta piena (nero 33% sulla primaria, 8% sul lime, 4% sul bianco). Misurato sul video di Airbnb (16/12/2026, piano 011): «Avanti» non cambia misura di un pixel, il fondo si scurisce (luminosità 30 → 20) in un fotogramma e torna in uno |
| `segment` | 220 | cursore del segmentato, interruttore |
| `fade` | 200 | skeleton → contenuto, dissolvenze |
| `enter` / `enterFast` | 280 / 200 | entrata a cascata (§4.2) |
| `zoomOpen` / `zoomClose` | 300 / 260 | zoom dalla card (Android) |
| pagina finale dei flussi (momento con CTA, `FlowShell`) | 700 `STEP_EASE` | entra **scorrendo da destra come un passo**, con la curva del cambio passo, mentre il passo esce a sinistra (Tiziano 16/12/2026, come Airbnb); dentro solo icona, titolo e righe in cascata leggera (`Moment enter="light"`: scala 0,98 + opacità, 280 ms, 50 ms fra un pezzo e l'altro). Prima: dissolvenza 200 ms |
| stelle (`StarRating`) | 100 | il pieno si accende in dissolvenza, **tutte insieme**: niente cascata, niente scala, niente rimpicciolimento al tocco (Airbnb: si riempiono in un fotogramma, video del 16/12/2026) |

### 4.1 Navigazione

**Regola generale (Tiziano 12/12/2026, come Airbnb): per passare da una
schermata all'altra ci sono SOLO tre modi, in quest'ordine di scelta.**

1. **Zoom**, ovunque ha senso e rende l'esperienza più fluida (card,
   anteprime, elementi che si aprono in un dettaglio). Si esclude solo dove
   il ritorno diventerebbe meno fluido: l'ombra della card sparisce e
   ricompare di scatto (card bianche con ombra, righe). Nel dubbio si prova
   sul simulatore guardando proprio il ritorno.
2. **Un altro foglio** (form sheet, `FORM_SHEET`).
3. **Push nativo da destra**, se nessuno dei due è adatto.

Ogni volta che si tocca una schermata o un foglio, per OGNI cosa che da lì si
apre si decide esplicitamente quale dei tre, ragionando come Airbnb, e lo si
scrive nel resoconto e nella tavola («da dove → verso cosa: quale, perché»).
Nessuna apertura si progetta senza questa riga.

**Le domande, nell'ordine** (valgono per righe, card, fogli e pagine):
1. *C'è un elemento che può diventare la cosa che si apre?* (una foto, una
   miniatura, una mappa, un numero, un'illustrazione che nel dettaglio
   ricompare più grande). Se sì, si valuta lo zoom **su quell'elemento**.
2. *Quell'elemento è piatto?* Lo zoom regge se ciò che si allarga non ha
   un'ombra propria. Conta l'elemento che si allarga, non il contenitore:
   una miniatura piatta dentro una riga, o i numeri piatti dentro una card
   bianca, possono fare lo zoom. Il contenitore e il testo restano fermi e
   sfumano. Non regge quando a doversi allargare sarebbe la card con l'ombra:
   al ritorno l'ombra ricomparirebbe di scatto.
3. *Il ritorno resta fluido?* Si guardano le due estremità: stesso disegno
   alla partenza e all'arrivo, niente che compare o sparisce di scatto alla
   fine. I comandi flottanti sfumano con la pagina, e i contenuti vivi (mappe,
   video) volano come immagine ferma.
4. Se lo zoom non c'è o non regge: **foglio** per un'azione o un dettaglio
   corto, **push** per una pagina lunga senza un elemento che la anticipi.

**Dentro un form sheet** (verificato sul simulatore 12/12/2026, «Percorso» →
mappa grande): zoom e push non si possono usare, perché la rotta spinta da un
foglio finisce nello stack SOTTO il foglio (la schermata compare dietro). Da
un foglio si apre solo un altro foglio. **Unica eccezione alla
regola delle tre aperture (approvata da Tiziano 12/12/2026)**: le mappe da
muovere col dito (mappa grande del percorso, «Sposta sulla mappa», il mirino
di «Aggiungi segnalazione») si aprono a tutto schermo (`fullScreenModal`, X
bianca in alto a sinistra come la mappa di Airbnb), perché in un foglio il
trascinamento della mappa e quello che chiude il foglio si contendono lo
stesso gesto.

**Righe che aprono un foglio**: la riga intera è il comando, con la freccia a
destra; niente «⋯» accanto (doppione: Tiziano 12/12, segnalazioni Road).


| Cosa | Movimento |
|---|---|
| Aprire un dettaglio da una card piatta | **zoom**: la foto si allarga e diventa la copertina. iOS: zoom nativo di iOS 18 (`Link.AppleZoom` sulla foto, `Link.AppleZoomTarget` sulla copertina), si torna coi gesti di sistema (trascinando giù la pagina rimpicciolisce sotto il dito e rientra; iOS non dà un haptic alla soglia né la segnala, quindi niente haptic nostro: deciso 14/12/2026, piano 007). **Mai lavoro pesante durante lo zoom** (piano 007): una mappa MapLibre in una pagina zoom si monta solo a transizione finita e a interfaccia ferma e si smonta all'inizio della chiusura (`useMapAfterTransition` in `src/road/useMapAfterTransition.ts`); durante lo zoom si vede il disegno del percorso (`RouteCoverArt`). MapLibre ha l'haptic spento (patch `patches/@maplibre+maplibre-react-native+11.5.2.patch`, serve la build nativa). Android: zoom Reanimated (rotta `transparentModal`; posizione, misura, raggio e ritaglio sul thread UI), si chiude con la X o trascinando giù o a destra, e rientra nella card |
| Aprire un dettaglio da una card bianca o da una riga | **zoom sull'elemento piatto** che il dettaglio mostra più grande (foto, miniatura, mappa, numeri), se c'è: il contenitore resta fermo. Senza un elemento così, **push nativo da destra**. Mai zoom della card intera con l'ombra: al ritorno l'ombra ricomparirebbe di scatto |
| Numeri della card profilo di Tu → «Ore di guida» | **zoom** (provato 12/12/2026, `23-zoom-*.png`): la sorgente è solo la colonna dei numeri, piatta DENTRO la card; l'ombra è della card, che resta ferma, quindi al ritorno non ricompare niente di scatto. iOS `Link.AppleZoom` (`ProfileHeroCard statsHref`), Android push |
| Azione rapida | **form sheet nativo** |
| Cambio tab | **nessuna animazione** |

Lo zoom vive in `src/components/v2/zoom/`: `ZoomCard` in lista (`id`, `href`,
`hero`, `footer`), `ZoomDetail` nella rotta con `ZOOM_DETAIL_OPTIONS`; card e
copertina disegnano la stessa illustrazione alla stessa misura. Riferimento:
`src/screens/dev/uiV2/`.

**Elementi flottanti** (Tiziano, 13/12/2026): mai uno sopra l'altro. **Barre d'azione temporanee in fondo** (bozza dell'Agenda, come «Ripristina / Avanti» di Airbnb): prendono il posto della tab bar, che scende e sfuma (220–250 ms) e torna allo stesso modo; la barra sta in fondo a tutta larghezza, bianca, filo sottile sopra, safe area rispettata, nessun buco. Si chiede con `useTabBarCover(true)` (`components/sheetPresence`). Quando compare una barra in fondo (es. la bozza dell'Agenda con «Continua»), il bottone flottante («Nuovo») sparisce in dissolvenza 200–250 ms e torna allo stesso modo alla chiusura, niente scatti. **Zoom nei passaggi di creazione**: no (la sorgente è nella griglia e l'arrivo è un form sheet; vedi tavola 41).

**Avvio dell'app** (piano 007, approvato da Tiziano il 14/12/2026): copia 1:1 dell'avvio di Airbnb. Bianco puro, il
logo Reglo 2D piatto (stessa forma del logo) in grigio tenue `#DDDDDD`, largo 70 pt, centrato e FERMO: niente logo che
gira, niente animazioni, niente colore (misure prese sull'avvio di Airbnb dell'iPhone di Tiziano: logo 69 × 74 pt su
390, `#DDDDDD`). La splash nativa (`app.json`: `assets/splash/reglo-splash-airbnb.png`, `imageWidth` 70) e
`LoadingScreen` sono la stessa immagine nello stesso punto e alla stessa misura. **Dal 16/12/2026 niente tappa in
mezzo** (la «rotella» prima dell'Agenda): la splash nativa resta sopra finché l'app è pronta e ha finito di disegnarsi
(`requestIdleCallback`, al massimo 600 ms), poi `AuthGate` chiama `hideSplash` e la splash sfuma (250 ms) direttamente
sull'Agenda o sulla Home già con i dati in cache. `LoadingScreen` è solo un velo bianco sotto la splash: mostra il logo,
in dissolvenza, solo se la splash se n'è andata per la rete di sicurezza (3 s, `src/utils/splash.ts`). La barra
di stato resta scura. Cambiare l'immagine della splash richiede una build nativa (sul simulatore si prova senza build
ricompilando solo `Assets.car` con `actool` e svuotando `Library/SplashBoard` dell'app).

### 4.2 Caricamento — entrata a cascata (Airbnb)

Video di Tiziano 12/12/2026 (`riferimenti/caricamento/`): l'**impalcatura**
(titolo, barre, segmentato, tab bar, segnaposto grigi) c'è subito e non si
anima; il **contenuto entra dall'alto in basso**: ogni blocco parte a scala
0,95 e trasparente e arriva a 1 e opaco in 280 ms, morbido e senza rimbalzo,
50 ms dopo il precedente. Con i dati già in cache è breve: 200 ms, scala 0,98,
30 ms fra uno e l'altro; mai uno scatto.

È UN comportamento solo: `<Cascade fast pending>` attorno alla pagina e
`<CascadeItem index>` attorno a ogni blocco (card, sezione, riga)
(`src/components/v2/reveal.tsx`, `V2_CASCADE`). Parte al primo arrivo sulla
schermata col contenuto pronto (le tab native si montano all'avvio), una volta
sola; un blocco montato dopo 700 ms (riga che entra scorrendo) compare subito;
oltre 8 blocchi il ritardo non cresce. Solo opacità e scala, niente layout
transitions, nessun rimontaggio. Ogni schermata migrata la usa.

### 4.3 Dati senza spinner

1. **Cache prima di tutto** (React Query + persister): l'ultimo dato subito,
   aggiornamento in silenzio.
2. **Nessun fetch al tocco**: i dati del dettaglio si preparano prima (prefetch
   quando la lista si carica), mai su `onPressIn`.
3. **Skeleton con la forma vera** (`SkeletonPulse` + `Bone`, blocchi `#F2F2F2`
   che respirano lentamente in opacità), nello stesso posto del contenuto; mai
   uno spinner a pagina o a sezione. Ciò che compare dopo entra con `FadeInView`.
   **PRINCIPIO (Tiziano, 18/12/2026) — un filtro che cambia una lista** (fase,
   «I miei / Tutti», durata…). SOSTITUISCE la regola «stesso ingresso del primo
   caricamento» scritta prima lo stesso giorno, che rifaceva skeleton e cascata a
   ogni tocco ed era percepita come lag.
   - **Dati già in memoria** (il caso normale): niente skeleton e niente cascata.
     Le liste restano montate e si passa dall'una all'altra con una dissolvenza
     incrociata calma di 150–200 ms, senza salti di altezza (`filterLayer`); per
     un filtro che cambia i dati della stessa lista (fase di Allievi) la lista
     sfuma via e rientra (~230 ms).
   - **Dati che mancano davvero**: stessa dissolvenza verso lo skeleton (identico
     alla prima apertura), poi lo skeleton sfuma nei dati quando arrivano (nuovo
     giro della `Cascade`, `round`, solo sui primi blocchi sullo schermo). Mai una
     `key` che rimonta la lista.
   - **La transizione della pill non si tocca MAI**: il colore parte sul thread
     della UI nel fotogramma del tocco; nessun lavoro JS pesante durante
     l'animazione (fetch, setState del genitore, montaggi, cascata su tutte le
     righe). Si fa prima (prefetch in sottofondo dei dati di tutti i filtri
     all'apertura della schermata) o dopo il primo fotogramma, non urgente
     (`afterFirstFrame` di `Capsules.tsx`); niente lavoro pesante in `onPick`.
     Se il filtro si sceglie da un menu, prima si chiude il menu.
   **PRINCIPIO (Tiziano, 16/12/2026, piano 013) — lo skeleton di Allievi
   ovunque**: ogni schermata o foglio che carica dati ha lo skeleton con la
   STESSA impalcatura della schermata vera, che c'è dal primo fotogramma, sta
   anche sopra i dati in cache finché la schermata non è a fuoco, e poi sfuma
   in 200 ms mentre il contenuto entra, SENZA spostare niente. Ciò che non si
   vede si monta dopo (`InteractionManager` o al tocco); nessun fotogramma
   oltre 40 ms all'entrata. Sistema UNICO, mai skeleton fatti a mano schermata
   per schermata: ogni blocco è un `<CascadeItem bones={…}>` con la forma presa
   da `Skeleton.tsx` (`SkSectionTitle`, `SkFaces`, `SkRow`/`SkRows` volto 48 o
   riquadro 64, `SkCard` (anche `top` per il margine interno), `SkText`; fase 2: `SkHero` per `ProfileHeroCard`,
   `SkListSection` per `ListSection`/`ListRow`, `SkThumbRow`/`SkThumbSection` per le righe di Road, `SkActionCard`
   per la card protagonista di Road, `SkNoticeRow` per le Notifiche, `SkListCard` per le liste clay). Le forme
   di riga crescono (`flexGrow`) sopra una riga vera più alta e restano centrate come lei. Un blocco che deve
   esserci al primo disegno legge i suoi dati da una query in cache persistita, mai da `useState` + fetch (se no
   arriva dopo lo skeleton e sposta tutto: era la card «fuori disponibilità» dell'Agenda). Senza contenuto gli ossi stanno al suo
   posto nel flusso; col contenuto (cache) gli stanno sopra, alle stesse quote.
   Respiro e dissolvenza li dà la `Cascade` (uno per schermata). Se un blocco
   può mancare, la sua presenza (e quante voci) si prende dalla cache.
   Riferimento: `InstructorNotesScreen`. (`useReveal` resta solo per le griglie
   dell'Agenda.)
   **Pagine spinte o a zoom con i dati in cache** (Tiziano 19/12/2026, piano 024): `<Cascade still>`. Se il
   contenuto c'è al primo disegno, niente ossi né cascata: è al suo posto dentro la transizione. Se manca, tutto
   come sopra. Le Home (tab) restano con la loro entrata (`fadeOnly`/`pop`). Usato nelle pagine del quiz allievo.
   Fase 3: `SkDetailRows` (righe di dettaglio con o senza icona/titolo), `SkRowCard`, `SkPill`, `SkStatBox`,
   `SkCtaRow` (piede dei fogli), `SkPickRows`, `SkBigNumber`, `SkBars`, `SkCover`, `SkToggleRow`, `SkSegmented`,
   `SkSettingRows`, `SkThumbRows`. Un blocco filtrato che ha gli ossi passa `bones={null}` (stessa struttura,
   niente rimontaggio del contenuto a fine dissolvenza); le sezioni fuori schermo si montano a entrata finita.
   Fase 5 (16/12/2026): le liste di scelta dei fogli sono `PickList` (`PickRow.tsx`: tre `SkPickRow` finché
   carica, poi ogni `PickRow` coi suoi ossi; `PickRowsSkeleton` non esiste più); il `contentKey` del foglio NON
   cambia fra caricamento e contenuto (rimonterebbe tutto), solo per vuoto/errore. Una lista che si ricarica sul
   posto (durata in «Posti liberi», periodo dei punti critici, «Riprova») passa `round` alla `Cascade`: lo
   skeleton torna su e la cascata riparte. Forme nuove: `SkPickRow`, `SkPickDay`, `SkField`, `SkInfoPair`,
   `SkInvite`, `SkOfferMoment`, `SkStatRow`, `SkDetailRows toggle`, `SkThumbRow round` (volto 48). Un modulo che
   aspetta i dati (Nuovo esame, Guida di gruppo nuova) mostra gli ossi del modulo vero, mai righe di scelta.
   Fase 4 (app allievo): `SkHomePrimary` (card protagonista della Home), `SkRail` (testata + tessere),
   `SkGuideDone`/`SkGuideUpcoming` (tab Guide), `SkRowCards` (Passaguida), `SkStatSection` (Home teoria),
   `SkPhotoGrid` (Documenti), `SkStudentAvailability` (editor delle disponibilità, sopra il contenuto);
   `SkListSection` ha `icon={false}` e `top`, e dentro una `PushPage` non mette il margine laterale (come
   `ListSection`). Una schermata con più elenchi (pill di filtro) ha una `Cascade` per elenco che resta montata.
   **Card o banner CONDIZIONALI in cima (Tiziano, 16/12/2026)**: NIENTE skeleton. La schermata si disegna senza;
   se poi i dati dicono che serve, il contenitore cresce da 0 alla misura della card in 250 ms (curva morbida,
   niente rimbalzo), il contenuto sotto scende con lui e la card entra in dissolvenza; sparendo fa il contrario;
   se c'è già al primo disegno (cache) è subito al suo posto. Componente unico `GrowIn`
   (`src/components/v2/GrowIn.tsx`): anima solo l'altezza del SUO contenitore (senza ombra), la card con
   l'ombra non cambia mai misura; il margine della card sta DENTRO `GrowIn`. Chi sta sotto e misura la propria
   altezza (`onLayout`) passa a React solo la misura ferma (griglia dell'Agenda: `onListLayout`, 120 ms dopo
   l'ultima), così la corsa non ridisegna niente. Dove: Agenda (fuori disponibilità, avviso d'errore), Oggi
   titolare (fuori disponibilità), Allievi (prossimo esame), Home teoria e Home in attesa (fascicolo).
4. **Foto** sempre con `FadeImage` (expo-image, memoria + disco, placeholder
   skeleton, dissolvenza 200 ms); volti con `UserPhotoCircle`.
5. **Bottoni in attesa — REGOLA FONDAMENTALE (Tiziano, 12/12/2026)**: lo stato
   di caricamento di TUTTE le CTA e i bottoni, primari e secondari («Salva»,
   «Metti qui», «Fatto», «Annulla», «No, grazie»…), sono i **tre puntini
   animati di Airbnb** al posto dell'etichetta, MAI una rotella
   (`ActivityIndicator`). Il bottone tiene la stessa misura: l'etichetta resta
   invisibile sotto i puntini. Componente unico `LoadingDots`
   (`src/components/v2/LoadingDots.tsx`), copia 1:1 della web app
   (`reglo/components/ui/loading-dots.tsx` + `@keyframes loading-dots-pulse`):
   puntini 7 con 6 fra l'uno e l'altro, ridotti a 0,85 nel bottone; giro da 1 s,
   0/80/100% scala 0,4 e opacità 0,35, al 40% scala 1 e opacità 1; ogni puntino
   0,16 s avanti al successivo; colore = colore del testo del bottone; «Riduci
   movimento» non li ferma. Già dentro `Button busy` (v2), `ClayButton loading`,
   il `Button loading` legacy e `ClaySegmented busy`; per un bottone fatto a
   mano si avvolge l'etichetta in `<BusyLabel busy color>`. Mai un bottone con
   la rotella, mai il cambio d'etichetta («Salvataggio…»).
6. **Un solo tipo di caricamento in tutta l'app** (Tiziano, 12/12/2026): anche
   le righe che si stanno scegliendo o salvando (chi guida, gruppo Road,
   segnalazione dal vivo, altri istruttori, scelta dell'autoscuola, presenze,
   interruttori come WhatsApp, foto profilo, ricerca indirizzi…) mostrano i
   tre puntini `LoadingDots` nel posto del segno di scelta, mai una rotella.
   Nei tondi piccoli (badge della foto, 34–40 pt) `size={4}`. I caricamenti di
   pagina o di sezione restano skeleton (punto 3). `ActivityIndicator` non si
   usa più per niente: le poche schermate vecchie che lo tengono come
   caricamento di pagina (quiz, scambi, crea esame…) passano a skeleton quando
   si rifanno.
7. **Fogli di dettaglio, standard unico per tutti i ruoli** (piano 022 C,
   19/12/2026; modello: il foglio della guida di gruppo dell'allievo,
   `home/group-lesson-detail`). Il foglio si apre già con l'impalcatura
   definitiva e non cambia più altezza:
   - `<Cascade pending={!dati}>` e un `CascadeItem` per blocco, SEMPRE montato,
     con `bones` e il contenuto vero come figlio solo quando c'è. Mai
     `!dati ? <CascadeItem bones/> : <>…</>`: smontare lo skeleton e montare
     blocchi nuovi che partono da opacità 0 dà un fotogramma bianco.
   - Lo skeleton si calcola dal seed che il foglio ha già (passata o futura,
     moto o auto, ruolo, sola lettura): stesse righe, stessa CTA in fondo del
     foglio vero. La CTA che dipende da dati in arrivo sta nel footer dal primo
     fotogramma, spenta finché il dato non c'è.
   - Dati dalla cache della lista o da un prefetch avviato al tocco, prima della
     navigazione (una sola richiesta, condivisa col foglio); alla riapertura il
     dato in memoria è subito a schermo e si aggiorna in silenzio.
   - Una riga che dipende da una seconda chiamata (es. il pagellino) entra con
     `GrowIn` (spazio che si apre e dissolvenza), mai di colpo.

### 4.4 Fluidità e prestazioni (regola permanente, Tiziano 29/10/2026)

> Lezioni di REG-639 «Road fluida» (commit 69cb0c3). Valgono per ogni schermata. Il metro di paragone è il foglio di dettaglio allievo: deve sentirsi tutto così.

1. **Il tocco anima, il contenuto segue.** Un tocco che anima (cursore, anello, segmentato) non ricostruisce mai liste o UI pesante nello stesso fotogramma. Prima parte l'animazione, poi il contenuto arriva come aggiornamento non urgente (`startTransition` o `InteractionManager.runAfterInteractions`) e compare in dissolvenza. Riferimento: `changeSegment` in `InstructorNotesScreen.tsx`.
2. **Le varianti che si alternano restano montate.** Filtri, allievo selezionato e simili restano montati e pronti: si nascondono (`display: 'none'`, opacità) o si sovrappongono in dissolvenza incrociata ad altezza fissa. Niente `key` che li rimontino.
3. **Liste lunghe solo con `FlatList`** (anche nei fogli: `FormSheet list`) e righe in `React.memo`. Niente `.map()` di decine di righe dentro una `ScrollView`.
4. **Niente `MapView` ripetute nelle liste.** Le miniature sono immagini salvate (`takeSnapshot` → `src/road/thumbCache.ts`). La mappa grande si monta una volta sola, in anticipo e a riposo.
5. **Niente layout transitions né entrate dal basso** (`FadeInDown`, stagger, `layout=`) su contenitori con ombre. Solo dissolvenze da 150–200 ms (`ROAD_FADE_IN`/`ROAD_FADE_OUT`, `CROSSFADE_TIMING` in `src/utils/motion.ts`).
   **Permanenti vs. accese per un istante** (REG-792, Tiziano 25/11/2026). Il divieto vale per le transizioni di layout **permanenti**, cioè un `layout=`/`entering`/`exiting` sempre montato che scatta a ogni rilayout, scroll o aggiornamento di rete. Sono ammesse quelle **accese per un istante** a cambio dati deciso, come il riordino delle prossime guide (`src/screens/allievoHome/homeMotion.ts`), a queste condizioni:
   - si accendono solo durante il cambio. Il render «armato» mette le props, poi i dati nuovi arrivano al fotogramma dopo e le props si tolgono a fine corsa (~450 ms);
   - i blocchi si muovono solo per traslazione e opacità. Le card con ombra non cambiano misura: restano ferme o si dissolvono;
   - un solo cambio semplice alla volta (una voce in più o in meno). Per tutto il resto, cioè primo caricamento e pull-to-refresh, niente coreografia;
   - il cambio parte a schermo e non dietro un foglio o un overlay (`useIsFocused`, `useBookingSuccessActive`).
   Le layout animations di Reanimated 4 su Fabric sono sincronizzate col commit: fanno il FLIP senza il fotogramma di scatto di un FLIP a mano.
   **Percorsi a passi** (REG-819, Tiziano 28/11/2026; rifatto il 16/12/2026 sul video della recensione di Airbnb, piano 011): fra un passo e l'altro testata e piede restano fermi e **la pagina intera scorre**: la vecchia esce dall'altra parte mentre la nuova entra, insieme, senza dissolvenza, come un push nativo (`STEP_SLIDE_MS` **700**, curva `STEP_EASE` = `bezier(0.25, 1, 0.5, 1)`, misurata sui fotogrammi del video di Airbnb a 60 fps il 16/12/2026: 14% della corsa a 17 ms, 50% a 117 ms, 85% a 250 ms, 98% a 450 ms, ferma a ~600 ms; decelerazione esponenziale senza overshoot. La curva di prima, 600 ms `bezier(0.22, 1, 0.36, 1)`, andava avanti del 15% a metà corsa). La linea di avanzamento è un filo di **2 pt**, binario `lineStrong` `#DDDDDD`, pieno `#222`, e avanza **insieme alla pagina, con la stessa curva** (`FLOW_BAR` = 700 ms `STEP_EASE`; nel video di Airbnb 50% a ~110 ms, 90% a ~270 ms, ferma a ~470 ms; prima 280 ms da sola, metà già a ~40 ms). Tempi e animazioni in `src/flow/motion.ts`, da non ricopiare altrove.
6. **Strati minimi sui componenti ripetuti.** Su iOS ogni voce di `boxShadow` costa uno strato in più e un rendering fuori schermo. Volti, righe e celle hanno una sola ombra esterna. Lucentezze e bordini vanno cotti in un'immagine fissa (`Avatar.tsx`). Le animazioni stanno solo dove c'è davvero una selezione.
7. **Schermate grandi in sezioni con `memo`**, con props stabili (`useCallback`, dati confrontati prima di `setState`). Niente timer che le ridisegnano e niente ricaricamento se a ogni focus arrivano dati identici.
8. **Nessun fetch al tocco.** I dati si caricano prima (warm-up all'avvio o al focus, cache di modulo) e al tocco sono già pronti. L'aggiornamento di rete arriva dopo, senza bloccare l'animazione.

10. **Forme che cambiano misura** (fluidità «Prenota una guida», Tiziano 14/12/2026): mai animare `width`/`height`/`top`/`left` né `borderRadius` di una card con ombra. Su iOS ogni cambio di misura di una vista con `boxShadow` ricrea i suoi strati d'ombra con una maschera (RN 0.83, `RCTViewComponentView`), a ogni fotogramma. Una card che si allunga è una finestra fissa (`overflow: hidden`, cima tonda) con dentro un foglio bianco fisso (fondo tondo) fatto salire: l'altezza visibile cambia con due `translateY` opposti, il contenuto è controspostato; la larghezza dello zoom è uno `scaleX` col contenuto controscalato. L'ombra sta su una vista a parte: esce in 60 ms, prende la misura nuova a fine corsa e rientra. Niente `BlurView` sotto un'opacità che cambia (un velo pieno sfuma e basta). Le misure che servono alla prima apertura si calcolano, non si misurano (una misura arriva a zoom partito e ridisegna tutto); il contenuto in `memo` con callback stabili, e i mesi del calendario oltre quello visibile montano a zoom finito (`src/screens/booking/BookingSearchPanel.tsx`, `MonthsCalendar` coi mesi in `memo`; movimento a molle in `docs/features/booking-search.md`).

9. **Liste lunghe**: FlashList 2 (`@shopify/flash-list`) o `FlatList`, righe
   `memo`; funzionano con la testata nativa (intestazione come prima cella).

---

## 5. Migrazione e vecchi rimandi

### 5.1 Cosa è ancora clay

Le schermate non ancora migrate usano `src/theme/clay.ts` (`CLAY`,
`CLAY_SHADOW`, `CLAY_CTA`), `src/theme/colors.ts` e i componenti `Clay*`
(`ClayButton`, `ClaySurface`, `ClayList`, `ClaySegmented`, `ClayToggle`,
`ClayEmpty`, `ClayLargeTitleScroll`, `SettingsRows`, `Avatar`…). Non si
estendono: quando una schermata si tocca, si porta su v2 con la tabella di §2
(colonna «Sostituisce») e il pattern di §3. Lo stato schermata per schermata è
nel piano `plans/design-system/001-design-system-v2.md`.

Fogli ancora su `SheetScaffold` legacy o su un preset vecchio:

**Da migrare** (ancora `SheetScaffold` legacy o un preset vecchio
`TALL_SHEET`/`HUG_SHEET`/`SCROLL_SHEET`/`PAGE_SHEET`) — sono soprattutto gli
**Allievi** (stack `notes/`) e le **route allievo**:
- condivisi Agenda/Allievi: `select-options` (`HUG_SHEET`),
  `select-options-long` (`PAGE_SHEET`), `student-settings`, `payment-history`
  (`HUG_SHEET`), `student-payments` (`PAGE_SHEET`) — in `home/` e in `notes/`;
  `notes/time-picker` (`HUG_SHEET`);
- Allievi: `notes/booking-rules` (`PAGE_SHEET`), `notes/limits`,
  `notes/extras` (`TALL_SHEET`);
- allievo: `home/lesson-detail`, `home/booking-flow`, `home/exam-detail`,
  `home/swap-detail`, `home/group-lesson-detail` (`TALL_SHEET`),
  `home/all-lessons` (`SCROLL_SHEET`), `settings/availability` (`TALL_SHEET`), `settings/le-tue-guide`
  (`SCROLL_SHEET`), `settings/time-picker` (`FORM_SHEET` dal 13/12/2026, `TimePickerSheet`);
- componenti: `LessonsOverview`, `PaymentHistorySheet`.

### 5.2 Vecchi rimandi

Codice e documenti citano ancora i paragrafi del documento di prima (fino al
12/12/2026). Corrispondenze:

| Prima | Ora |
|---|---|
| §0.0 regole comuni | §0.1 |
| §0.1, §0.13, §14 principi e regole solo mobile | §0.3 |
| §0.2 «vita» | §0.3 |
| §0.3, §0.4 token e volume clay; §1–§5, §12 | superati → §1 |
| §0.5 testata che collassa · copertina elastica | §2.2 · §3.6 |
| §0.6, §7.6, §13.2, §13.2.1 fogli e picker | §2.6 |
| §0.7 liste e scelte | §2.1, §2.4, §2.5 |
| §0.8, §8 animazioni | §4 |
| §0.9, §10 icone | §1.6 |
| §0.10, §6 componenti clay | §2 (colonna «Sostituisce»), §5.1 |
| §0.11 · §0.12 | §2.12 · §2.13 |
| §6.19 tab bar · §6.20 Agenda | §2.14 · §3.2 |
| §13.3 haptic | §2.15 |
| §15 fluidità | §4.4 |
| §V2.0 · §V2.1 · §V2.2 · §V2.3 · §V2.4 · §V2.5 · §V2.6 | §0.2 e §1 · §1 · §4.1 · §4.2–§4.3 · §2.2 · §2 · §1.5–§1.6 |
