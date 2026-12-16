# Piano 012 — coda del 16/12/2026 mattina (Tiziano via Hiro)

Obiettivo: chiudere le richieste arrivate dopo la notte (piano 011), nell'ordine dato da Tiziano. Solo commit locali, niente push/OTA/EAS.

## Fasi

1. **Allievi: «I miei · Tutti» come pill di filtro** — `FilterPills` (componente unico di Prendi/Cedi, Fatte/In programma), niente cursore né trascinamento; pill scelta in dissolvenza; lista in dissolvenza incrociata 150–200 ms, sempre montata, senza salti di altezza. HIRO_SHOT ritagliato sulle pill.
2. **Card «1 guida fuori disponibilità» + caccia ai box nel box** — riga-card Airbnb (miniatura 3D piccola trasparente, niente riquadri dietro, titolo + una riga, chevron); poi in tutta l'app ogni icona 3D con fondo bianco/grigio dietro e ogni box nel box. Elenco dei punti sistemati, HIRO_SHOT prima|dopo.
3. **Notifiche: doppia spunta nuda** — come X e freccia indietro (componente unico, bersaglio 44 pt), niente tondo grigio.
4. **Valutazione (allievo) e pagellino (istruttore)** — bocciati: niente card bordata che avvolge; sezione valutazioni di un annuncio Airbnb (risultato grande in tipografia, righe nome · valore · barra sottile, separatori sottili); via la stella 3D arancione. Misure da Airbnb 1:1.
5. **«+» della barra nativa (per ULTIMO)** — senza reload né rilancio: log stream + click del mouse di Tiziano, causa vera, fix, prova col mouse.

## Stato

- **Fatto**: «+» grigio e più piccolo (c72aced, PNG `assets/tab-icons/nuovo.png`). Prove Maestro del menu ok da Agenda/Road/Allievi/Tu (ma Maestro non riproduce il guasto).
- **In corso**: fase 1.
- **Prossimo passo**: fase 1 in `src/screens/InstructorNotesScreen.tsx` (oggi `Segmented` + una `Animated.FlatList` con `ClayNavBar`).
- **Decisioni**: il «+» per ultimo (contrordine di Tiziano 16/12).
- **Indizio sul «+» (11:35, pid 50437, senza reload)**: `vc4.tabBarItem.accessibilityIdentifier = tab-nuovo` ma NESSUN `_UITabButton` porta l'identificativo (tutti `axid=-`), quindi `findTabButton` non trova il «+», il pulsante del menu non c'è e il click va al `_UITabButton` di sistema (tab che non si seleziona per la patch). Hit (350,822) = `_UITabButton 0x11ea75800` dentro `_UITabBarPlatterView.ContentView`. Prima (pid 14520) il bottone 62×62 aveva `tab-nuovo`. Da capire quando UIKit lo copia sul bottone (e perché ora no: icona PNG `src` al posto di `sf`? avvio a freddo?). Fix probabile: trovare il bottone per posizione/indice della voce (`tabBarItem` → vista) invece che per `accessibilityIdentifier` del bottone.
- **File toccati**: `app/(tabs)/_layout.tsx`, `src/theme/tabIconArt.ts`, `scripts/build-tab-icons.ts`, `src/components/tabIcons.ts`, `docs/features/tab-bar.md`.
