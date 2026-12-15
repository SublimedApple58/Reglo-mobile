# 010 — Tab bar istruttore iOS nostra, come Linear — ABBANDONATO (15/12/2026)

Obiettivo: sull'iPhone dell'istruttore (anche titolare-istruttore) la barra di sistema lascia il posto a una barra
nostra come quella di Linear (https://linear.app/now/linear-liquid-glass): capsula ~55 pt con sole icone, «+» tondo
staccato della stessa altezza che apre il menu NATIVO (UIMenu, già approvato). Android, titolare puro e allievo invariati.

Riferimento misurato (catture Linear di Tiziano, 3x): capsula alta 55 pt, «+» 56 pt, ~13 pt fra capsula e «+»,
~27 pt dai bordi; tab attiva su fondo tondo ~48 pt di altezza.

Materiale (dall'articolo di Linear): sfocatura di sistema (`UIVisualEffectView`) + leggera sfumatura + riflesso tenue,
niente rifrazione; ombra sottile. Con «Aumenta contrasto» contorno pieno. Tocco: l'elemento si solleva appena.
Indicatore trascinabile col dito che si aggancia, haptic leggero. Animazioni 200–300 ms senza rimbalzi, anche con
«Riduci movimento». VoiceOver come oggi. Colori dai token, niente pillole né etichette.

## Fasi

1. **Barra nuova dal vero + anteprima**: componente `LinearTabBar`, «+» col menu nativo (modulo `tab-menu` esteso alle
   viste RN), barra JS sull'iPhone dell'istruttore. Anteprima sul simulatore «oggi | nuova» + menu aperto. STOP per l'ok.
2. **Spazio e casi**: spazio sotto la barra in tutte le schermate dell'istruttore (`tabBarSpace` modalità `js` su iOS),
   mini barra Road sopra la barra, barra che si nasconde (bozza Agenda, tastiera), Aumenta contrasto, VoiceOver.
3. **Verifica, docs e pulizia**: giro completo sul simulatore, docs (tab-bar, design system), commit.

## Stato

- **Fatto**:
  - Punto di ritorno = commit 3915ad8 + tag locale `tabbar-nativa` (barra nativa con il fix del «+»).
  - Fase 1: `src/components/LinearTabBar.tsx` (capsula 55, «+» 55 grigio `TAB_ICON_OFF`, vetro sobrio expo-blur +
    velo + sfumatura + riflesso sul bordo, ombra sottile; indicatore su fondo tondo trascinabile con aggancio e haptic;
    voce che si solleva al tocco; contorno con «Aumenta contrasto»; VoiceOver con voci `tab`); agganciata in
    `app/(tabs)/_layout.tsx` per l'istruttore su iOS (barKind `js`, `TabPlusMenu` anche nella strada JS); il modulo
    `tab-menu` trova il «+» anche fra le viste RN. Provati sul simulatore: menu nativo dal «+», tocco su «Allievi»,
    trascinamento fino all'Agenda. Anteprime in `/tmp/hiro-anteprime/tabbar-linear/`.
  - Correzioni fase 1 (15/12, dopo «non male»): fluidità (gesto, indicatore, voce accesa e sollevamento tutti
    sul thread UI; niente setState al tocco; indicatore solo transform a misura fissa; gesto creato una volta;
    niente secondo avvio dell'animazione all'arrivo della navigazione; UNA ombra; vetro memo), «+» più piccolo
    (cerchio 55 come la capsula, segno 14 a tratto 1,6: Tiziano voleva più piccola solo l'icona), capsula stretta attorno alle voci (voce 58 invece di ~70, capsula ~245 invece di 277, altezza 55),
    gruppo capsula + «+» al centro. Anteprime rifatte con la stessa inquadratura (vecchie in `v1/`).
  - «+» 55×55 con l'icona piccola approvato da Tiziano (15/12).
  - Icone del menu del «+» (15/12): prima un set colorato (tavole 04–07), scartato da Tiziano («stonano con il design
    system alla Airbnb»); approvate le icone a linea come Airbnb (tavola 08): griglia 24, tratto 1,5 misurato su
    Airbnb, monocromatiche, stessi soggetti (auto di lato, due persone, cartellina con spunta, lavagna col segnale,
    orologio con ×, termometro). Sorgente `src/theme/plusMenuArt.ts`, PNG @3x (22 pt) in base64 generati da
    `scripts/build-plus-menu-icons.ts` in `src/theme/plusMenuIcons.ts`; il modulo `tab-menu` li mostra a rendering
    template (`imageTemplate`, default vero: colore del testo di sistema), SF Symbol solo di riserva. Build Debug
    fatta, menu aperto senza crash, cattura `09-menu-airbnb.png`.
  - Fase 2 (15/12): verificato sul simulatore che lo spazio in fondo misurato dalla barra (76 pt: capsula 55 + 21
    dal fondo, più la «Torna in Road» quando c'è) basta: Agenda (l'ultima ora sta sopra il vetro), Allievi, Tu, Road.
    Nessuna schermata da correggere: la strada JS lo riserva già (`sceneStyle` + `useTabBarOverlap`). «Torna in Road»
    sopra la capsula, larga quanto la pagina meno 16 per lato (stretta come il gruppo troncava il nome), a 12 dalla
    capsula. Bozza dell'Agenda: la barra (con la mini barra) sfuma e scende di 60 in 230 ms, come oggi. Tastiera: ora la
    barra sfuma e scende con `keyboardWillShow`/`WillHide` (230 ms, senza rimbalzi). Catture «oggi | nuova» in
    `/tmp/hiro-anteprime/tabbar-linear/fase2/` (01–06).
  - Fase 2 approvata da Tiziano (15/12). Fase 3 SOSPESA finché Tiziano non decide se tenere la barra Linear.
  - Fluidità del cambio tab (15/12, richiesta di Tiziano: «lagga»). Cause trovate: a ogni cambio tutte le tab
    montate rifacevano il render (descrittori sempre nuovi, `sceneStyle` nuovo); Allievi e Tu si montavano al
    primo tocco; la navigazione partiva nello stesso fotogramma del tocco e il commit della scena (~150–250 ms in
    Debug) fermava il thread UI a metà corsa, così l'indicatore saltava alla fine. Correzioni: `freezeOnBlur` sulle
    tab (non Road, che si prepara da sola in background); Allievi e Tu precaricati a riposo (`navigation.preload`);
    l'indicatore corre (220 ms) e la schermata cambia a corsa finita con `startTransition`; tocco sulla voce già
    attiva subito; se la navigazione non avviene l'indicatore torna sulla voce vera. Video: indicatore a 60 fps
    senza salti, poi la scena nuova dopo ~180–250 ms (Debug).
- **ABBANDONATO (15/12/2026, decisione di Tiziano)**: si lascia perdere la barra Linear e si torna alla tab bar
  NATIVA del tag `tabbar-nativa`, con un commit di revert locale (niente reset del ramo). Tornati come al tag:
  `LinearTabBar.tsx` (eliminato), in `app/(tabs)/_layout.tsx` la scelta `linearBar`, il suo `TabPlusMenu` e i
  `freezeOnBlur` (la barra nativa passa da `NativeTabs`, non li usa), `RoadMiniBar` senza `inset`, nel modulo
  `tab-menu` la ricerca del «+» fra le viste RN. Tenute: le icone a linea del menu nativo del «+»
  (`plusMenuArt.ts`, `plusMenuIcons.ts`, `scripts/build-plus-menu-icons.ts`, campo `image`/`imageTemplate` del
  modulo). Verificato sul simulatore: barra nativa, menu del «+» con le icone a linea, bozza dell'Agenda che nasconde
  la barra, «Torna in Road» sopra la barra nativa. Build nativa non rifatta: il binario installato ha già le icone
  e la ricerca tolta con la barra nativa non trovava niente.
- Dopo il revert (15/12): il «+» nativo a volte non rispondeva. Causa: UIKit riusa i pulsanti della barra quando
  le tab cambiano e il pulsante del menu restava su un'altra voce (il controllo periodico vedeva solo che «riceveva
  i tocchi»). `TabMenuModule.swift`: si riaggancia se la vista che lo ospita non è più il «+», si toglie se il «+»
  non c'è, controllo ogni 0,2 s. Build Debug rifatta e installata; verificato dopo vari cambi di tab.
- Provato e NON tenuto (in attesa di Tiziano): «+» solo nell'Agenda con `hidden` sulla tab `nuovo`. Su iOS 26 il «+»
  sparisce ~0,5 s dopo il cambio e la capsula si allarga di scatto a tutta larghezza (icone che saltano, un
  fotogramma con la selezione sbagliata). Cattura `/tmp/hiro-anteprime/tabbar-linear/plus/salto-capsula.png`.
- **In corso**: niente. Fase 3 non si fa.
- **16/12/2026, decisione di Tiziano**: il «+» resta sempre visibile. Una voce scelta fuori dall'Agenda passa prima all'Agenda (cambio tab nativo) e si apre solo a `onDidAppear` della tab (o `transitionEnd` della pila), niente timeout (`daf1820`). Provato da Road, Allievi, Tu e Notifiche con Esame, Guida, Malattia, Lezione teorica, Blocca un orario, Guida di gruppo.
- **Prossimo passo**: nessuno (piano abbandonato). Restava da: fase 3 (giro completo, docs tab-bar e design system, pulizia). Da provare ancora a mano:
  tastiera a schermo (il simulatore usa la tastiera del Mac: ⌘K per mostrarla, non inviabile da qui), «Aumenta
  contrasto» e VoiceOver.
- **Decisioni**:
  - Si riusa la strada della barra JS di Android (`Tabs` + `tabBar`, `tabBarSpace` `js`): spazio in fondo e mini barra
    Road ci sono già, si cambia solo il componente su iOS istruttore.
  - Materiale con `expo-blur` (`UIVisualEffectView`) + `expo-linear-gradient`, niente shader: il riflesso è un bordo
    chiaro.
  - Il «+» resta il menu nativo del modulo `tab-menu` (pulsante trasparente sopra la vista RN `tab-nuovo`); senza il
    modulo (binario vecchio) il tocco apre il foglio `home/add-action`. Il sollevamento al tocco del «+» lo fa iOS
    aprendo il menu (la vista RN non riceve il tocco).
  - Distanza dal fondo come la capsula di sistema (21 pt con l'indicatore home); lo spazio riservato è l'altezza vera.
  - Icone del menu in base64 nel bundle JS (non asset nativi): si aggiornano via OTA e il nativo le ha subito,
    senza caricare file. Un binario senza il campo `image` (modulo vecchio) mostra i simboli di sistema; il passaggio
    a template ha richiesto una build nativa (la build della prima versione le forzava a colori originali).
  - Proporzioni: la cattura di Linear (390 pt) misura capsula 266×55 (voce ~67), quasi come la nostra di prima
    (277×55); Tiziano la vuole molto più stretta: voce 58, capsula a misura delle voci, gruppo centrato.
- **Note per il ritorno alla barra nativa** (tag `tabbar-nativa`): il «+» va rimpicciolito e reso dello stesso grigio
  delle icone non selezionate (oggi è più scuro, a Tiziano non piace).
- **Limite noto**: chi entra come istruttore dopo essere stato in un altro ruolo nella stessa sessione tiene la barra
  già montata fino al riavvio (regola REG-800 sullo smontaggio della barra nativa).
- **File toccati**: `src/components/LinearTabBar.tsx`, `app/(tabs)/_layout.tsx`, `modules/tab-menu/ios/TabMenuModule.swift`,
  `modules/tab-menu/src/index.ts`, `src/components/TabPlusMenu.tsx`, `src/theme/plusMenuArt.ts`, `src/theme/plusMenuIcons.ts`,
  `scripts/build-plus-menu-icons.ts`, `src/components/road/RoadMiniBar.tsx`.
- **Da sapere per ripartire**:
  - Build Debug per il simulatore: `xcodebuild -workspace ios/Reglo.xcworkspace -scheme Reglo -configuration Debug
    -destination id=2D305CE3-F154-4B63-89C3-45A3B9D41A1C -derivedDataPath ios/build/dd -quiet build`, poi
    `xcrun simctl install booted ios/build/dd/Build/Products/Debug-iphonesimulator/Reglo.app`. Serve a ogni modifica di
    `modules/tab-menu` o delle patch native; il resto va col Metro già acceso.
  - Se il link fallisce con simboli `DebugStringConvertible` mancanti: in `ios/Pods/React-Core-prebuilt` c'è React
    Native Release; rimettere `ios/Pods/ReactNativeCore-artifacts/reactnative-core-0.83.10-debug.tar.gz`.
  - Il tocco di Maestro al centro del «+» dura abbastanza da scegliere anche la voce del menu sotto il dito: per
    fotografare il menu aperto toccare il bordo del «+». Con la barra Linear: «+» al bordo 86%,93%; voci a 19%
    (Agenda), 49% (Allievi), 64% (Tu), y 94%. Con la barra nativa: 15%, 50%, 66%, y 94%. A 93%,96% si finisce
    fuori dal «+» (l'app va in secondo piano o si apre la bozza dell'Agenda).
  - Le icone del menu si rigenerano con `npx tsx scripts/build-plus-menu-icons.ts` dopo ogni modifica a
    `src/theme/plusMenuArt.ts` (solo JS, niente build). Cambiare `modules/tab-menu` richiede la build Debug.
  - Catture «oggi»: la barra nativa si riattiva in locale con `linearBar = false && …` in `app/(tabs)/_layout.tsx`;
    la «Torna in Road» si forza in `RoadMiniBar` con un `return <Bar …/>`. Sono FORZATURE LOCALI: toglierle
    prima del commit. Ricarica JS: messaggio `reload` sul websocket `ws://localhost:8081/message`.
  - Tastiera a schermo nel simulatore: serve ⌘K sul simulatore (osascript non può inviare tasti da qui).
  - Nella scheda di un allievo c'è «Scrivi su WhatsApp»; in «Tu» ci sono «Esci», «Elimina account» e interruttori:
    scorrere lì con swipe lenti (600 ms) e con un controllo a ogni passo.
  - Simulatore: utente istruttore già loggato (staging), Metro sulla 8081 avviato da un'altra sessione: non spegnerli.
