# Tab bar — iOS nativa Liquid Glass + set icone Reglo (REG-800)

Regole visive e tabella delle icone: `docs/design-system.md` §6.19. Qui i file e il funzionamento.

## Come funziona

- `app/(tabs)/_layout.tsx` decide la barra (`TabBarKind`):
  - **iOS → `native`**: `NativeTabs` di `expo-router/unstable-native-tabs` (UITabBar di react-native-screens 4.16; su iOS 26 il vetro Liquid Glass di sistema). Le voci sono `NativeTabs.Trigger` nell'ordine `TAB_ORDER`, solo quelle visibili (la prima visibile è la tab d'avvio). Icone `Icon src={{ default, selected }}` dai PNG, etichetta `Label`, badge `Badge` su Notifiche solo con non lette.
  - **Android → `js`**: `Tabs` con `AppTabBar` (barra JS), come prima, con gli stessi disegni in SVG.
  - **Una voce sola (allievo in attesa/patentato) → `none`**: `Tabs` senza barra, scena con la sola safe area in fondo.
  - Su iOS la barra nativa, una volta montata, resta fino al riavvio anche se si scende a una voce sola (smontarla a caldo fa scattare `assertExactlyOneFocusedTab` di react-native-screens).
- `TabSceneContext` (in `src/components/tabBarSpace.ts`) porta il tipo di barra e le radici «sotto il vetro» alle schermate.
- Icone: `src/theme/tabIconArt.ts` (SVG, sorgente unica) → Android `SvgXml`; iOS PNG in `assets/tab-icons/` generati da `scripts/build-tab-icons.ts`, mappati in `src/components/tabIcons.ts` (`TAB_ICON_PNG`, `tabIconKey`).
- `patches/expo-router+6.0.23.patch`: le immagini delle tab native vanno come `imageSource` (colori originali) invece di `templateSource` (tinta della barra). Tutto JS → passa con l'OTA, niente build nativa.

## Spazio sotto la barra (iOS)

- Radici sotto il vetro (`underGlass`: Oggi, Road, Allievi, Tu, Guide, Passaguida; Home tranne allievo in teoria/attesa/patentato) → `useTabBarOverlap()` (con la barra nativa vale per tutti i ruoli).
- Pagine push negli stack delle tab → `useTabStackOptions(tab, STACK_OPTIONS)` in ogni `app/(tabs)/<tab>/_layout.tsx`, lista `TAB_FULL_PAGES`. **Una pagina push nuova va aggiunta lì.**
- Tab senza stack (`inbox.tsx`) → `useTabRootPadding`.
- Altezza barra nativa: `NATIVE_TAB_BAR_BODY` (49) + safe area + eventuale «Torna in Road».

## Road e Agenda

- `RoadMiniBar` (REG-700) su iOS galleggia sopra la barra nativa (`NativeRoadMiniBar` nel layout), la sua altezza entra in `useTabBarHeight` (`setTabBarMiniHeight`).
- Barra del blocco fantasma (`src/components/agenda/ghost.tsx`): con la barra nativa non la copre, le sta sopra (`bottom = barOverlap`).
- `NotificationOverlay`: la campanella del titolare apre `home/notifications` (piano 018: «Oggi» non c'è più; la tab Notifiche è nascosta e con la barra nativa una tab nascosta non si apre).

## Limiti noti

- Etichette spente: su iOS 26 nere di sistema (il grigio di `labelStyle` è ignorato).
- `minimizeBehavior="onScrollDown"` non scatta con react-native-screens 4.16 (da riprovare con SDK 55, che ha anche `bottomAccessory` per la «Torna in Road»).
- Con NativeTabs tutte le tab visibili si montano all'avvio (le JS erano pigre).
- In build di sviluppo un cambio composto delle voci ad app aperta (es. ruolo forzato da istruttore a titolare) ha fatto scattare l'asserzione di react-native-screens (solo `!NDEBUG`); un inserimento semplice («Oggi» che compare) no.

## File

`app/(tabs)/_layout.tsx`, `app/(tabs)/*/_layout.tsx`, `app/(tabs)/inbox.tsx`, `src/components/AppTabBar.tsx`, `src/components/tabBarSpace.ts`, `src/components/tabIcons.ts`, `src/theme/tabIconArt.ts`, `assets/tab-icons/*`, `scripts/build-tab-icons.ts`, `patches/expo-router+6.0.23.patch`, `src/components/agenda/ghost.tsx`, `src/components/NotificationOverlay.tsx`, `src/components/TabPlusMenu.tsx`, `app/(tabs)/nuovo.tsx`, `modules/tab-menu/*`.

## Istruttore su iOS: sole icone e «+» staccato (come Linear, 15/12/2026)

- Istruttore, titolare-istruttore e titolare puro (`staffApp = instructorApp || ownerApp`, piano 018 17/12/2026): `Label hidden` su ogni voce, il nome resta a VoiceOver con `unstable_nativeProps.tabBarItemAccessibilityLabel`; per tutti e tre c'è il «+» con `TabPlusMenu`. Solo l'allievo ha le etichette. «Oggi» (`today`) è sempre in `hiddenTabs`: barra titolare puro = Agenda · Allievi · Tu + «+»; istr.-titolare = Agenda · Road · Allievi · Tu + «+» (5 voci, niente «More»). Avvio e indietro Android sull'Agenda (`homeRouteFor` → `/(tabs)/home`, `initialRouteName="home"`).
- A destra, staccato, il «+»: tab `nuovo` con `role="search"` (iOS 26 la mette da sola fuori dalla capsula, stessa altezza), icona PNG nostra `assets/tab-icons/nuovo.png` (`TAB_PLUS_ICON` in `tabIconArt.ts`: bracci 14 pt su tela 28, tratto 1,8, grigio `TAB_ICON_OFF` delle voci a riposo, `renderingMode="original"`; Tiziano 16/12/2026: prima era l'SF `plus` nero, più grande), `tabBarItemTestID="tab-nuovo"`. Per gli altri ruoli è `hidden`; su Android `href: null` (resta il «Nuovo» dell'Agenda).
- Il tocco non apre la schermata: il modulo nativo locale `modules/tab-menu` (Swift, `TabMenuModule`) trova nella `UITabBar` la vista con `accessibilityIdentifier == "tab-nuovo"` e le posa sopra un `UIButton` trasparente con `showsMenuAsPrimaryAction`: il `UIMenu` di sistema (vetro, nasce dal pulsante). Ogni mezzo secondo controlla che il pulsante sia ancora lì (UIKit può ricreare le voci). Le voci arrivano da JS, la scelta torna come evento `onSelect`.
- `src/components/TabPlusMenu.tsx`: voci (Guida · separatore · Guida di gruppo se attive · Esame · Lezione teorica · Blocca un orario · Malattia; Guida solo se l'istruttore può prenotare), SF Symbols a linea. Le azioni sono quelle dell'Agenda: `FabMenu` di `IstruttoreHomeScreen` tiene sempre aggiornato `homeAddSheetStore`; scelta da un'altra tab = il modulo `tab-menu` porta subito la barra sull'Agenda in nativo (stessa strada di un tocco sulla voce: `shouldSelect`/`didSelect` del delegato di react-native-screens, voce trovata per `tabBarItemTestID` `tab-home` passato con `setHomeTab`) e la voce si apre a `onWillAppear` nativo della tab `home` (l'Agenda è la tab a schermo, il foglio sale sopra di lei), mai a tempo; se l'Agenda compare prima che arrivi la scelta, la voce parte subito (finestra 1 s). Da una schermata sopra l'Agenda (es. Notifiche) o su binari senza `setHomeTab`: `router.navigate` e la voce parte a `transitionEnd` della pila dell'Agenda (`app/(tabs)/home/index.tsx`) o a `onWillAppear`. Una voce in attesa da più di 2 s si lascia cadere. Mai lanciare la voce insieme al cambio tab da JS: il foglio si presenta male (prova del 16/12/2026). Tempi misurati (16/12/2026, simulatore): tocco→foglio con `onDidAppear` ~1,15 s; con il cambio nativo + `onWillAppear` il foglio parte a ~0,55 s ed è su a ~1 s; dall'Agenda ~0,3 s. Il «+» resta sempre visibile (nasconderlo fuori dall'Agenda fa allargare di scatto la capsula, 16/12/2026). Con il menu nativo l'Agenda non mostra il suo bottone «Nuovo» (`nativeTabPlus`).
- La tab `nuovo` non si seleziona mai: `patches/react-native-screens+4.23.0.patch` fa rispondere NO a `shouldSelectViewController` per la voce con `accessibilityIdentifier == "tab-nuovo"`. Bug del 15/12: un tocco prima che il menu fosse agganciato (avvio) la selezionava → schermata bianca e lente al posto del «+». Il modulo controlla anche che il suo pulsante riceva davvero il tocco al centro del «+» (hit test), non solo che sia in finestra.
- Segnalazione del 16/12/2026 mattina («il + non fa nulla», app di debug rimasta aperta dalla notte dopo molti reload JS): non riprodotta. Il binario installato (01:02) contiene `setHomeTab`/`switched`, JS e nativo allineati, nessun commit della notte tocca menu o barra. Con lldb: dopo un reload JS il pulsante del menu è sul «+» visibile (62×62), riceve il tocco e ha tutte le voci; menu e voci funzionano da Agenda, Road, Allievi e Tu, anche dopo reload. Nel processo di allora i log mostrano tocchi senza apertura del menu, poi un minuto dopo il menu si apre: se ricapita, prima di tutto lldb sul pulsante (`UIButton` figlio del `_UITabButton` con `tab-nuovo`) e sulle copie 48×48 del «+» dentro `_UITabBarPlatterView` nascosta (barra rimpicciolita), che NON hanno l'identificativo.
- Rete di sicurezza: su un binario senza il modulo la tab `nuovo` prende il fuoco e `app/(tabs)/nuovo.tsx` torna all'Agenda e apre il foglio `home/add-action` di sempre. **Il modulo è nativo: serve la build, l'OTA da solo non basta.**
- Badge: l'istruttore non ha tab con badge (le notifiche sono nella campanella dell'Agenda). `NativeRoadMiniBar` invariata.
- Build Debug locale: se il link fallisce con simboli `DebugStringConvertible` mancanti, in `ios/Pods/React-Core-prebuilt` è rimasta la variante Release di React Native: va rimessa quella debug (`ios/Pods/ReactNativeCore-artifacts/reactnative-core-<ver>-debug.tar.gz`).

## Guardia di ruolo delle tab (REG-821, 1/12/2026)

Una tab nascosta dalla barra (`href: null`, `hiddenTabs`) resta una rotta vera. Su Android il tasto indietro, col default `backBehavior="firstRoute"`, portava alla prima voce dichiarata, cioè «Oggi» del titolare: ci finivano anche l'allievo e l'istruttore, e vedevano i dati di tutta la scuola.

- `Tabs` ha `backBehavior="initialRoute"`: indietro torna alla tab d'avvio del ruolo (`home`, o `today` per i titolari) e da lì esce dall'app.
- Ogni tab riservata ha la guardia nel suo `_layout.tsx`: `useTabRoleGate('<tab>')` (`src/components/TabRoleGate.tsx`), che rimanda alla home del ruolo prima che lo stack monti. Le regole sono in `tabAllowedFor` (`src/utils/roles.ts`): `today` solo titolari; `role`, `drive`, `notes`, `more` solo staff; `guide`, `swaps` solo allievo. `home`, `settings`, `quiz`, `inbox` sono di tutti.
- Una tab nuova riservata a un ruolo va aggiunta a `GuardedTab` e il suo layout deve chiamare la guardia.
- Lato server le rotte dello staff rifiutano l'allievo con 403 (`agenda/bootstrap`, `appointments/out-of-availability`).
