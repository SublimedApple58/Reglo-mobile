import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import {
  Alert,
  FlatList,
  FlatListProps,
  Keyboard,
  NativeScrollEvent,
  NativeSyntheticEvent,
  Platform,
  ScrollView,
  ScrollViewProps,
  StyleProp,
  StyleSheet,
  Text,
  TextInput,
  View,
  ViewStyle,
  useWindowDimensions,
} from 'react-native';
import Animated, { ReduceMotion, useAnimatedKeyboard, useAnimatedStyle, withTiming } from 'react-native-reanimated';
import { useNavigation, useRouter } from 'expo-router';
import { usePreventRemove } from '@react-navigation/native';

import { initialWindowMetrics, useSafeAreaInsets } from 'react-native-safe-area-context';
import { IS_PAD, SHEET_BOTTOM, SHEET_SYSTEM_BOTTOM } from '../utils/sheetPresentation';
import { useSheetPresence } from './sheetPresence';
import { CloseX } from './v2/CloseX';
import { PageGutterCtx } from './v2/List';
import { V2, V2_GUTTER, V2_TYPE } from '../theme/v2';
import { SHEET_NIGHT, useSheetNight } from '../theme/night';
import { SOFT_LAYOUT, SOFT_TEXT_IN, SOFT_TEXT_OUT, softEnter } from '../utils/motion';

/**
 * Accorciamento annunciato (Tiziano 28/10: il foglio deve accorciarsi INSIEME
 * alla riga che si chiude, non 0,3 s dopo). Chi sta per chiudere un pezzo di
 * contenuto in altezza chiama `anticipate(px)` all'INIZIO dell'animazione: il
 * foglio prende subito l'altezza finale, così il resize nativo del form sheet
 * parte con il collapse invece di aspettare la misura a collapse finito.
 */
const SheetAnticipateContext = createContext<(px: number) => void>(() => {});
export const useSheetAnticipate = () => useContext(SheetAnticipateContext);

/**
 * ─── FormSheet: IL form sheet di Reglo (design-system §13.2) ────────────────
 *
 * Struttura fissa, uguale per ogni foglio (come i fogli nativi di iOS):
 *   testata FISSA e opaca: [leading] titolo + sottotitolo · X in alto a destra
 *     (linea sottile sotto solo quando il contenuto ci scorre sotto)
 *   contenuto in uno scroll (entra/esce con dissolvenza, l'altezza scivola)
 *   footer FISSO con la CTA, poi solo SHEET_BOTTOM (mai insets.bottom)
 * Altezza adattiva: se tutto ci sta niente scroll; se sfora, scorre solo il
 * centro (REG-639 fluidità, dopo la segnalazione «il contenuto passa sopra il
 * titolo e la CTA è attaccata al bordo»).
 * Presentazione della route: `FORM_SHEET` (utils/sheetPresentation): formSheet,
 * fitToContents, niente grabber, fondo bianco. Si chiude con la X, trascinando
 * in basso o toccando fuori (Tiziano 28/10/2026, REG-639 fluidità).
 *
 * Chiusura col gesto — tre casi, decisi qui e non nei singoli fogli:
 * - `busy`: salvataggio in corso → il gesto non chiude (la X la blocca il foglio).
 * - `dirty`: modifiche non salvate → trascinando o con la X compare la conferma
 *   nativa «Vuoi uscire senza salvare?». Dopo un salvataggio riuscito il foglio
 *   deve mettere `dirty` a false PRIMA di `router.back()` (o tenerlo legato a
 *   `!saving`), altrimenti la conferma comparirebbe anche lì.
 * - `onClose` con effetti (es. riepilogo Road che esce dalla modalità): con
 *   `closeOnGesture` il gesto non chiude da sé ma chiama `onClose`.
 *
 * `contentKey`: quando cambia (es. passo di un foglio a più passi) il contenuto
 * fa una dissolvenza incrociata invece di cambiare di botto.
 */
export function FormSheet({
  title,
  subtitle,
  leading,
  onClose,
  cta,
  children,
  contentKey,
  testID,
  scrollProps,
  headerStyle,
  busy,
  dirty,
  closeOnGesture,
  footLine: showFootLine = true,
  list,
  listRef,
  fixedTop,
  look = 'clay',
}: {
  /**
   * Aspetto: `clay` (oggi, X bianca in rilievo) o `v2` (design system v2: X
   * piatta su cerchio grigio tenue, titolo `#222`). Struttura e gesti uguali.
   * Usare `FormSheet` di `components/v2`, che lo imposta.
   */
  look?: 'clay' | 'v2';
  // Niente titolo che compare nella testata scorrendo (Tiziano 12/12/2026):
  // un foglio col nome grande nel contenuto (scheda allievo) tiene la testata
  // con la sola X. Il vecchio `scrollTitle` (REG-826) è stato tolto.
  title?: React.ReactNode;
  subtitle?: React.ReactNode;
  /** A sinistra del titolo: avatar, chevron «indietro». */
  leading?: React.ReactNode;
  /** Default: `router.back()`. */
  onClose?: () => void;
  /** CTA (una o una colonna di bottoni): ultima cosa del foglio. */
  cta?: React.ReactNode;
  children?: React.ReactNode;
  contentKey?: string;
  testID?: string;
  scrollProps?: Omit<ScrollViewProps, 'style' | 'contentContainerStyle' | 'contentInsetAdjustmentBehavior'>;
  headerStyle?: StyleProp<ViewStyle>;
  /**
   * Liste lunghe (es. tutti gli allievi): al posto dello scroll una FlatList
   * virtualizzata nello stesso posto, con le stesse regole di altezza, bordi e
   * gesti. `children` va nell'intestazione della lista.
   */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  list?: Pick<FlatListProps<any>, 'data' | 'renderItem' | 'keyExtractor' | 'initialNumToRender' | 'maxToRenderPerBatch' | 'windowSize' | 'extraData' | 'getItemLayout' | 'onScrollToIndexFailed' | 'initialScrollIndex'>;
  /** Riferimento alla FlatList di `list` (es. `scrollToIndex`). */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  listRef?: React.Ref<FlatList<any>>;
  /**
   * Parte FISSA fra la testata e il centro che scorre (es. la mappa sopra
   * l'elenco delle segnalazioni, REG-715): resta ferma mentre l'elenco scorre.
   */
  fixedTop?: React.ReactNode;
  /** Operazione in corso: trascinare o toccare fuori non chiude. */
  busy?: boolean;
  /** Modifiche non salvate: prima di chiudere chiede conferma. */
  dirty?: boolean;
  /** Il gesto di chiusura esegue `onClose` invece di chiudere da sé. */
  closeOnGesture?: boolean;
  /**
   * v2: `false` toglie il filo sopra la CTA (e i 16 pt che lo accompagnano):
   * solo per i momenti con l'icona 3D grande, dove la CTA chiude il racconto
   * come in «Novità in Viaggi» di Airbnb (offerta, tavola 64).
   */
  footLine?: boolean;
}) {
  const router = useRouter();
  // Ricca 7: sopra Road di notte il foglio è scuro (`SheetNightContext`).
  const night = useSheetNight();
  // Android: finché il foglio è aperto la tab bar si toglie (non copre la CTA).
  useSheetPresence();
  const closeFn = onClose ?? (() => router.back());
  const release = useSheetDismissGuard({ busy, dirty, onGesture: closeOnGesture ? closeFn : undefined });
  // La X di un foglio con `closeOnGesture` non deve rientrare nel gesto.
  // Durante il salvataggio la X non chiude (il guard lascia passare le
  // chiusure mentre `busy`, solo quelle del codice devono arrivarci).
  const close = () => {
    if (busy) return;
    release();
    closeFn();
  };

  // Altezza adattiva (§13.2): il foglio abbraccia il contenuto; se sfora lo
  // schermo, scorre SOLO la parte centrale e testata e CTA restano ferme. Il
  // tetto è l'altezza massima del form sheet nativo: oltre, il sistema la
  // taglierebbe e la CTA finirebbe fuori.
  const { height: winH } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  // Dentro il form sheet la safe area può arrivare a 0 in alto (il foglio ha
  // la sua): il tetto si calcola sulla status bar vera del dispositivo, se no
  // un contenuto lungo porta il foglio fin sotto la status bar (X sopra la
  // batteria, Tiziano 12/12).
  const topInset = Math.max(insets.top, initialWindowMetrics?.insets.top ?? 0);
  // Tastiera (iOS, Tiziano 14/12/2026, «Nuovo luogo»): il form sheet nativo SALE DA SOLO sopra la tastiera.
  // Lo scroll non aggiunge il suo margine (`automaticallyAdjustKeyboardInsets` lo calcolava prima che il foglio
  // salisse: il contenuto scorreva via e restava un foglio vuoto). Con la tastiera aperta il tetto si accorcia
  // dello spazio che lei occupa; se il contenuto non ci sta più, scorre fino al campo attivo.
  const kb = useIosKeyboardHeight();
  const maxH = winH - topInset - SHEET_TOP_GAP - (kb > 0 ? kb : SHEET_SYSTEM_BOTTOM);
  // Il centro ha un tetto esplicito (tetto del foglio − testata − footer
  // misurati): con `flexShrink` lo scroll dentro un form sheet fitToContents
  // collassava a pochi punti.
  const [headH, setHeadH] = useState(0);
  const [footH, setFootH] = useState(0);
  const [topH, setTopH] = useState(0);
  const scrollMaxH = Math.max(120, maxH - headH - (fixedTop ? topH : 0) - (cta ? footH : 0));
  // Altezza del centro ESPLICITA = min(contenuto misurato, tetto): la misura
  // nativa dello ScrollView non si aggiornava quando il contenuto cresceva
  // dopo l'apertura (es. «Prenotazione multipla») e il contenuto finiva sotto
  // la CTA. Prima della misura: altezza naturale.
  const [innerH, setInnerH] = useState(0);
  const innerRef = useRef(0);
  innerRef.current = innerH;
  // Altezza annunciata (vedi `useSheetAnticipate`): vale finché la misura vera
  // non la raggiunge; rete di sicurezza a 700 ms.
  const [target, setTarget] = useState<number | null>(null);
  const targetTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const anticipate = useCallback((px: number) => {
    if (!(px > 0) || innerRef.current <= 0) return;
    setTarget((prev) => Math.max(0, (prev ?? innerRef.current) - px));
    clearTimeout(targetTimer.current);
    targetTimer.current = setTimeout(() => setTarget(null), 700);
  }, []);
  useEffect(() => {
    if (target !== null && innerH <= target + 1) setTarget(null);
  }, [innerH, target]);
  useEffect(() => () => clearTimeout(targetTimer.current), []);
  const shownInner = target !== null ? Math.min(innerH, target) : innerH;
  const bodyPad = BODY_PAD_TOP + (cta ? BODY_PAD_BOTTOM : BODY_PAD_BOTTOM_LAST);
  const scrollH = innerH > 0 ? Math.min(shownInner + bodyPad, scrollMaxH) : undefined;

  // `initialScrollIndex` di una FlatList monta all'offset 0 (spazio vuoto al posto delle righe saltate) e salta solo
  // dopo la misura: nel foglio che sale si vedevano 2–3 fotogrammi vuoti (piano allievi/005, fase 7). Con righe a
  // misura fissa l'offset si calcola prima: `contentOffset` nativo dal primo fotogramma e tutte le righe montate (liste
  // brevi), limitato al fondo come farebbe lo scorrimento.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const listMount = ((): FlatListProps<any> | undefined => {
    if (!list) return undefined;
    const { initialScrollIndex: idx, ...rest } = list;
    const n = Array.isArray(list.data) ? list.data.length : 0;
    if (!idx || !list.getItemLayout || n === 0 || n > 60) return list;
    const at = list.getItemLayout(list.data as ArrayLike<unknown>, idx);
    const last = list.getItemLayout(list.data as ArrayLike<unknown>, n - 1);
    const contentH = last.offset + last.length + bodyPad;
    const y = Math.max(0, Math.min(at.offset, contentH - scrollMaxH));
    return { ...rest, initialNumToRender: Math.max(list.initialNumToRender ?? 0, n), contentOffset: { x: 0, y } };
  })();

  // Linea sotto la testata solo a contenuto scorso; linea sopra il footer solo
  // se sotto c'è ancora contenuto (come le barre native di iOS).
  const scrollRef = useRef<ScrollView>(null);
  const contentRef = useRef<View>(null);
  // Il campo attivo resta in vista sopra la tastiera (dopo che il centro ha preso la sua altezza nuova).
  useEffect(() => {
    if (!isIOS || kb <= 0 || list) return;
    const t = setTimeout(() => {
      const input = TextInput.State.currentlyFocusedInput() as unknown as View | null;
      const content = contentRef.current;
      if (!input || !content || !scrollRef.current) return;
      input.measureLayout(content, (_x, y, _w, h) => {
        const top = y - KB_FIELD_MARGIN;
        const bottom = y + h + KB_FIELD_MARGIN + BODY_PAD_TOP;
        const view = viewH.current;
        const off = offsetY.current;
        if (top < off) scrollRef.current?.scrollTo({ y: Math.max(0, top), animated: true });
        else if (bottom > off + view) scrollRef.current?.scrollTo({ y: bottom - view, animated: true });
      }, () => undefined);
    }, 60);
    return () => clearTimeout(t);
  }, [kb, list]);
  const [scrolled, setScrolled] = useState(false);
  const [moreBelow, setMoreBelow] = useState(false);
  const viewH = useRef(0);
  const contentH = useRef(0);
  const offsetY = useRef(0);
  const updateEdges = () => {
    const nextScrolled = offsetY.current > 2;
    const nextBelow = contentH.current - (offsetY.current + viewH.current) > 2;
    setScrolled((v) => (v === nextScrolled ? v : nextScrolled));
    setMoreBelow((v) => (v === nextBelow ? v : nextBelow));
  };
  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    offsetY.current = e.nativeEvent.contentOffset.y;
    updateEdges();
    scrollProps?.onScroll?.(e);
  };
  // Fogli più alti dello schermo: il contenuto scorre e UIKit non passa il
  // trascinamento al foglio. Tirato giù oltre l'inizio e rilasciato = chiudi
  // (stesse regole del gesto nativo: `busy` no, `dirty` chiede conferma).
  const onScrollEndDrag = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    scrollProps?.onScrollEndDrag?.(e);
    if (busy || e.nativeEvent.contentOffset.y > -PULL_TO_CLOSE) return;
    // A rimbalzo finito: chiudere mentre lo scroll torna su lasciava il velo
    // scuro del foglio piantato sullo schermo.
    pendingClose.current = true;
    // Rete di sicurezza se iOS non manda la fine del rimbalzo.
    setTimeout(finishPendingClose, 450);
  };
  const pendingClose = useRef(false);
  const finishPendingClose = () => {
    if (!pendingClose.current) return;
    pendingClose.current = false;
    close();
  };
  const onMomentumScrollEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    scrollProps?.onMomentumScrollEnd?.(e);
    finishPendingClose();
  };
  // Linea sotto la testata SOLO a contenuto scorso, anche in v2 (Tiziano
  // 12/12/2026, come Airbnb): a scroll 0 non c'è, compare in dissolvenza
  // quando il contenuto passa sotto la testata e sparisce tornando in cima.
  const headLine = useAnimatedStyle(() => ({ opacity: withTiming(scrolled ? 1 : 0, { duration: 200, reduceMotion: ReduceMotion.Never }) }), [scrolled]);
  const footLine = useAnimatedStyle(() => ({ opacity: withTiming(moreBelow ? 1 : 0, { duration: 140 }) }), [moreBelow]);

  return (
    // `collapsable={false}` qui e sul guscio dello scroll, testata PRIMA vista
    // (senza zIndex): react-native-screens cerca uno ScrollView fra i figli
    // diretti del foglio o lungo la catena delle prime viste e gli forza il
    // frame nativo a tutto il foglio (lo scroll finiva sotto la CTA o alto
    // pochi punti). Così non lo trova e decide solo il layout.
    <View style={[fs.sheet, fillSheet && fs.sheetFill, night && fn.bg]} testID={testID} collapsable={false}>
      {/* Testata FISSA e opaca: titolo e X non scorrono mai. */}
      <View style={[fs.head, look === 'v2' && fs.headV2, night && fn.bg, headerStyle]} onLayout={(e) => setHeadH(e.nativeEvent.layout.height)}>
        {/* v2 (Airbnb): titolo centrato, quindi a sinistra lo stesso spazio della X. */}
        {/* Piano 020 fase 7c: di notte la STESSA struttura v2 (prima tornava al vecchio aspetto), cambiano solo i colori. */}
        {leading ?? (look === 'v2' ? <View style={fs.v2Spacer} /> : null)}
        <View style={fs.titles}>
          {typeof title === 'string' ? (
            <Text style={[fs.title, look === 'v2' && fs.titleV2, night && fn.title]} numberOfLines={2}>{title}</Text>
          ) : (
            title
          )}
          {typeof subtitle === 'string' ? (
            <Text style={[fs.subtitle, look === 'v2' && fs.subtitleV2, night && fn.subtitle]} numberOfLines={2}>{subtitle}</Text>
          ) : (
            subtitle
          )}
        </View>
        <SheetCloseButton onPress={close} night={night} />
        {fixedTop ? null : <Animated.View pointerEvents="none" style={[fs.headLine, look === 'v2' && fs.lineV2Color, night && fn.line, headLine]} />}
      </View>

      {fixedTop ? (
        <View style={[fs.fixedTop, look === 'v2' && fs.padV2, night && fn.bg]} onLayout={(e) => setTopH(e.nativeEvent.layout.height)}>
          {fixedTop}
          {/* La linea «contenuto sotto» sta sotto la parte fissa, non sotto il titolo. */}
          <Animated.View pointerEvents="none" style={[fs.headLine, look === 'v2' && fs.lineV2Color, night && fn.line, headLine]} />
        </View>
      ) : null}

      <View collapsable={false} style={fillSheet && fs.scrollFill} testID="sheet-body">
      {list ? (
        <FlatList
          {...(listMount as NonNullable<typeof listMount>)}
          ref={listRef}
          testID="sheet-scroll"
          style={fillSheet ? fs.scrollFill : scrollH !== undefined ? { height: scrollH } : { maxHeight: scrollMaxH }}
          contentContainerStyle={[fs.body, look === 'v2' && fs.padV2, cta ? null : fs.bodyLast]}
          contentInsetAdjustmentBehavior="never"
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="interactive"
          automaticallyAdjustKeyboardInsets={!isIOS}
          showsVerticalScrollIndicator={false}
          alwaysBounceVertical={false}
          ListHeaderComponent={<SheetAnticipateContext.Provider value={anticipate}><PageGutterCtx.Provider value={look === 'v2'}>{children}</PageGutterCtx.Provider></SheetAnticipateContext.Provider>}
          onLayout={(e) => {
            viewH.current = e.nativeEvent.layout.height;
            updateEdges();
          }}
          onContentSizeChange={(_w, h) => {
            contentH.current = h;
            // Il foglio abbraccia la lista finché ci sta (come lo scroll).
            const inner = Math.ceil(h - bodyPad);
            setInnerH((prev) => (prev === inner ? prev : inner));
            updateEdges();
          }}
          onScroll={onScroll}
          onScrollEndDrag={onScrollEndDrag}
          onMomentumScrollEnd={onMomentumScrollEnd}
          scrollEventThrottle={32}
        />
      ) : (
      <ScrollView
        ref={scrollRef}
        testID="sheet-scroll"
        style={fillSheet ? fs.scrollFill : scrollH !== undefined ? { height: scrollH } : { maxHeight: scrollMaxH }}
        contentContainerStyle={[fs.body, look === 'v2' && fs.padV2, cta ? null : fs.bodyLast]}
        // La safe area la gestisce il foglio: iOS non deve aggiungerla sotto.
        contentInsetAdjustmentBehavior="never"
        keyboardShouldPersistTaps="handled"
        // Tastiera (REG-664, QA Road 30/10: la nota restava sotto la tastiera e
        // scorrendo la tastiera si chiudeva). iOS: lo scroll si accorcia dell'area
        // coperta dalla tastiera e porta in vista il campo con il focus (lo fa
        // RN nativamente con questa prop); scorrere non chiude più la tastiera,
        // la si trascina giù col dito come in Note/Messaggi.
        // iOS dal 14/12/2026: niente margine automatico, il foglio sale da solo (vedi `useIosKeyboardHeight`).
        keyboardDismissMode="interactive"
        automaticallyAdjustKeyboardInsets={!isIOS}
        showsVerticalScrollIndicator={false}
        alwaysBounceVertical={false}
        {...scrollProps}
        onLayout={(e) => {
          viewH.current = e.nativeEvent.layout.height;
          updateEdges();
          scrollProps?.onLayout?.(e);
        }}
        onContentSizeChange={(w, h) => {
          contentH.current = h;
          updateEdges();
          scrollProps?.onContentSizeChange?.(w, h);
        }}
        onScroll={onScroll}
        onScrollEndDrag={onScrollEndDrag}
        onMomentumScrollEnd={onMomentumScrollEnd}
        scrollEventThrottle={32}
      >
        <Animated.View
          ref={contentRef}
          key={contentKey ?? 'content'}
          entering={contentKey ? SOFT_TEXT_IN : softEnter()}
          exiting={SOFT_TEXT_OUT}
          layout={SOFT_LAYOUT}
          onLayout={(e) => {
            const h = Math.ceil(e.nativeEvent.layout.height);
            setInnerH((prev) => (prev === h ? prev : h));
          }}
        >
          <SheetAnticipateContext.Provider value={anticipate}><PageGutterCtx.Provider value={look === 'v2'}>{children}</PageGutterCtx.Provider></SheetAnticipateContext.Provider>
        </Animated.View>
      </ScrollView>
      )}
      </View>

      {/* CTA FISSA nel footer del foglio: bianco, niente fascia grigia (§13.2.1). */}
      {cta ? (
        <View style={[fs.foot, look === 'v2' && fs.padV2, look === 'v2' && fs.footV2, look === 'v2' && !showFootLine && fs.footBare, night && fn.bg, IS_PAD && { paddingBottom: insets.bottom + PAD_FOOT_GAP }]} testID="sheet-foot" onLayout={(e) => setFootH(e.nativeEvent.layout.height)}>
          {showFootLine ? <Animated.View pointerEvents="none" style={[fs.footLine, look === 'v2' ? fs.lineV2 : footLine, night && fn.line]} /> : null}
          {cta}
        </View>
      ) : null}
      {/* Android: il foglio nativo non si sposta dalla tastiera; lo spazio in
          fondo alto quanto la tastiera spinge su centro e CTA (REG-664). */}
      {isAndroid ? <AndroidKeyboardSpacer /> : null}
    </View>
  );
}

const isIOS = Platform.OS === 'ios';
/** Aria sopra e sotto il campo attivo quando il foglio scorre per mostrarlo. */
const KB_FIELD_MARGIN = 16;

/** Altezza della tastiera su iOS (0 chiusa, sempre 0 su Android: lì c'è `AndroidKeyboardSpacer`). */
function useIosKeyboardHeight() {
  const [h, setH] = useState(0);
  useEffect(() => {
    if (!isIOS) return;
    const show = Keyboard.addListener('keyboardWillShow', (e) => setH(e.endCoordinates.height));
    const hide = Keyboard.addListener('keyboardWillHide', () => setH(0));
    return () => { show.remove(); hide.remove(); };
  }, []);
  return h;
}

function AndroidKeyboardSpacer() {
  const keyboard = useAnimatedKeyboard();
  const style = useAnimatedStyle(() => ({ height: keyboard.height.value }));
  return <Animated.View pointerEvents="none" style={style} />;
}

/**
 * La X dei form sheet: X nera senza tondo, bersaglio 44 (Tiziano 14/12/2026,
 * foglio «Come arrivare» di Airbnb; prima un tondo grigio). Identica in ogni
 * foglio; di notte (Road) chiara. Niente X «glass» di iOS 26.
 */
export function SheetCloseButton({ onPress, night = false }: { onPress: () => void; look?: 'clay' | 'v2'; night?: boolean }) {
  return <CloseX onPress={onPress} color={night ? SHEET_NIGHT.ink : V2.ink} testID="sheet-close" />;
}

/**
 * Chiusura col gesto di un form sheet (trascinare giù, toccare fuori), usata da
 * `FormSheet` e da chi presenta un foglio senza `FormSheet`.
 * - `busy`: il gesto è spento (`gestureEnabled: false` sulla route); le chiusure
 *   via codice (`router.back()` dopo il salvataggio) passano.
 * - `dirty`: ogni chiusura (gesto, X, codice) chiede conferma nativa, tranne
 *   mentre `busy` (la chiusura del codice a salvataggio riuscito passa).
 * - `onGesture`: il gesto non chiude da sé, chiama questa funzione (una volta).
 */
export function useSheetDismissGuard({
  busy,
  dirty,
  onGesture,
}: {
  busy?: boolean;
  dirty?: boolean;
  onGesture?: () => void;
}) {
  const navigation = useNavigation();
  const [released, setReleased] = useState(false);
  const onGestureRef = useRef(onGesture);
  onGestureRef.current = onGesture;

  useEffect(() => {
    if (busy === undefined) return;
    navigation.setOptions({ gestureEnabled: !busy });
  }, [busy, navigation]);

  const intercept = !!onGesture && !released;
  // Durante il salvataggio (`busy`) gesto e X sono spenti: l'unica chiusura
  // possibile è quella del codice a salvataggio riuscito, che deve passare
  // senza «Vuoi uscire senza salvare?» anche se `dirty` è ancora vero.
  const confirm = !!dirty && !busy;
  usePreventRemove(confirm || intercept, ({ data }) => {
    if (confirm) {
      Alert.alert('Vuoi uscire senza salvare?', 'Le modifiche andranno perse.', [
        { text: 'Resta', style: 'cancel' },
        { text: 'Esci', style: 'destructive', onPress: () => navigation.dispatch(data.action) },
      ]);
      return;
    }
    // Una volta sola: l'uscita vera (anche da un altro navigatore) deve passare.
    setReleased(true);
    onGestureRef.current?.();
  });

  return () => setReleased(true);
}

/**
 * Chiudere un foglio `dirty` dal codice (dopo «Conferma»/«Salva»): `close()`
 * spegne la guardia e il `router.back()` parte DOPO il render, altrimenti
 * `usePreventRemove` vede ancora `dirty` vero e chiede «Vuoi uscire senza
 * salvare?» (12/12/2026, picker multiplo e «Solo eccezioni»). Uso:
 * `const [closing, close] = useCloseSheet(); … dirty={changed && !closing}`.
 */
export function useCloseSheet(): [boolean, () => void] {
  const router = useRouter();
  const [closing, setClosing] = useState(false);
  useEffect(() => {
    if (closing) router.back();
  }, [closing, router]);
  return [closing, () => setClosing(true)];
}

/** Quanto tirare giù (pt, oltre l'inizio) un foglio che scorre per chiuderlo. */
const PULL_TO_CLOSE = 64;

// Margini interni del centro = spazio per le ombre clay (lo scroll ritaglia).
const BODY_PAD_TOP = 4;
const BODY_PAD_BOTTOM = 18;
const BODY_PAD_BOTTOM_LAST = 22 + SHEET_BOTTOM;
/**
 * iPad: il page sheet arriva al bordo dello schermo (niente respiro di
 * sistema come il form sheet flottante) e, aperto sopra un altro foglio,
 * scende di ~17pt: sotto la CTA servono indicatore home + margine.
 */
const PAD_FOOT_GAP = 30;

/** Margine di sicurezza sotto il bordo alto massimo del form sheet nativo. */
const SHEET_TOP_GAP = 12;

const fs = StyleSheet.create({
  sheet: { backgroundColor: '#FFFFFF' },
  // Android: detent fisso alto (`FORM_SHEET`), il foglio lo riempie.
  sheetFill: { flex: 1 },
  // Misure §13.2.1: testata 26 sopra, padding laterale 22.
  head: {
    flexDirection: 'row', alignItems: 'flex-start', gap: 12,
    paddingHorizontal: 22, paddingTop: 26, paddingBottom: 14,
    // Niente zIndex: Fabric monta le viste in ordine di zIndex e la testata
    // finirebbe dopo lo scroll; react-native-screens, che segue la prima vista,
    // troverebbe lo ScrollView e gli forzerebbe il frame a tutto il foglio.
    backgroundColor: '#FFFFFF',
  },
  fixedTop: { paddingHorizontal: 22, paddingBottom: 6, backgroundColor: '#FFFFFF' },
  headLine: { position: 'absolute', left: 0, right: 0, bottom: 0, height: StyleSheet.hairlineWidth, backgroundColor: 'rgba(17,17,17,0.12)' },
  titles: { flex: 1, minWidth: 0, justifyContent: 'center', minHeight: 40 },
  // REG-826: titolo piccolo a contenuto scorso, centrato sul foglio (la X è larga 40).
  title: { fontSize: 24, fontWeight: '600', color: '#222222', letterSpacing: -0.5, lineHeight: 28 },
  // v2 = foglio di Airbnb («Modifica profilo», set 3): testata alta 60 con la
  // linea `#EBEBEB` sempre sotto, tondo X da 40 a 16 dal bordo, titolo 16/600
  // centrato; piede con la linea sempre sopra e la CTA 16 sotto la linea.
  headV2: { paddingHorizontal: 14, paddingTop: 10, paddingBottom: 10, minHeight: 60, alignItems: 'center' },
  v2Spacer: { width: 44 },
  titleV2: { ...V2_TYPE.subhead, textAlign: 'center' },
  subtitleV2: { ...V2_TYPE.meta, textAlign: 'center', marginTop: 1 },
  lineV2: { opacity: 1, backgroundColor: V2.line, height: 1 },
  lineV2Color: { backgroundColor: V2.line, height: 1 },
  footV2: { paddingTop: 16 },
  footBare: { paddingTop: 0 },
  padV2: { paddingHorizontal: V2_GUTTER },
  subtitle: { fontSize: 15, fontWeight: '400', color: '#6A6A6A', marginTop: 3, lineHeight: 20 },
  // Android: il centro riempie il detent fisso fra testata e footer.
  scrollFill: { flex: 1 },
  // Margini interni = spazio per le ombre clay (lo scroll ritaglia ai bordi):
  // ~4 pt sopra, 22 di lato, ~24 sotto l'ultima card.
  body: { paddingHorizontal: 22, paddingTop: BODY_PAD_TOP, paddingBottom: BODY_PAD_BOTTOM },
  bodyLast: { paddingBottom: BODY_PAD_BOTTOM_LAST },
  foot: { paddingHorizontal: 22, paddingTop: 10, paddingBottom: SHEET_BOTTOM, backgroundColor: '#FFFFFF' },
  footLine: { position: 'absolute', left: 0, right: 0, top: 0, height: StyleSheet.hairlineWidth, backgroundColor: 'rgba(17,17,17,0.12)' },
});

/** Ricca 7: il foglio sopra Road di notte. */
const fn = StyleSheet.create({
  bg: { backgroundColor: SHEET_NIGHT.bg },
  title: { color: SHEET_NIGHT.ink },
  subtitle: { color: SHEET_NIGHT.ink3 },
  line: { backgroundColor: SHEET_NIGHT.hair },
});

/**
 * ─── Legacy ────────────────────────────────────────────────────────────────
 * `SheetScaffold` resta solo per i fogli non ancora migrati a `FormSheet`
 * (elenco in design-system §13.2). Non usarlo nei fogli nuovi.
 */

const isAndroid = Platform.OS === 'android';

/**
 * iPad (segnalazione Ricca, 06/11): lì `FORM_SHEET` è un page sheet (vedi
 * `utils/sheetPresentation`), alto quanto la scheda e non quanto il contenuto.
 * Come su Android il foglio la riempie: il centro scorre e la CTA resta fissa
 * in fondo, sempre toccabile.
 */
const fillSheet = isAndroid || IS_PAD;

/**
 * Body wrapper for native form sheets that use `TALL_SHEET` (see
 * `utils/sheetPresentation`).
 *
 * - iOS: renders exactly like before — an un-flexed container that the native
 *   `fitToContents` sheet hugs. Zero visual change.
 * - Android: fills the deterministic tall detent (`flex: 1`), scrolls the body,
 *   and pins `footer` to the bottom so the CTA is always reachable even when the
 *   content grows async (the OS never re-measures the sheet on Android).
 *
 * `keyboardAware` (Android only): lifts the whole sheet body — including the
 * pinned footer — above the on-screen keyboard via reanimated's
 * `useAnimatedKeyboard`. Enable it on sheets with a `TextInput` (the Android
 * native sheet does NOT move itself out of the keyboard's way like iOS does).
 *
 * Render any fixed header BEFORE this component; pass the scrollable content as
 * children and the sticky CTA/summary as `footer`.
 */
export function SheetScaffold({
  children,
  footer,
  style,
  contentContainerStyle,
  scrollEnabled = true,
  keyboardAware = false,
  fill = false,
}: {
  children: React.ReactNode;
  footer?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  contentContainerStyle?: StyleProp<ViewStyle>;
  scrollEnabled?: boolean;
  keyboardAware?: boolean;
  /**
   * Force the fill-scroll-pin layout on BOTH platforms. Use when the host is a
   * full-height PAGE_SHEET (not a content-hugging form sheet): the body must
   * scroll and the footer pin to the bottom on iOS too.
   */
  fill?: boolean;
}) {
  useSheetPresence();
  if (isAndroid || fill) {
    return <FillScaffold {...{ footer, style, contentContainerStyle, scrollEnabled, keyboardAware }}>{children}</FillScaffold>;
  }
  return (
    <View style={style}>
      <View style={contentContainerStyle}>{children}</View>
      {footer}
    </View>
  );
}

function FillScaffold({
  children, footer, style, contentContainerStyle, scrollEnabled, keyboardAware,
}: {
  children: React.ReactNode;
  footer?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  contentContainerStyle?: StyleProp<ViewStyle>;
  scrollEnabled: boolean;
  keyboardAware: boolean;
}) {
  const keyboard = useAnimatedKeyboard();
  // Push the whole sheet (scroll body + pinned footer) up by the keyboard height
  // so the focused input and the CTA stay visible. No-op when keyboardAware=false.
  const kbStyle = useAnimatedStyle(() => ({
    paddingBottom: keyboardAware ? keyboard.height.value : 0,
  }));

  return (
    <Animated.View style={[{ flex: 1 }, kbStyle, style]}>
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={contentContainerStyle}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
        showsVerticalScrollIndicator={false}
        scrollEnabled={scrollEnabled}
        // Android: RN ScrollView defaults nestedScrollEnabled=false, so the native
        // form sheet steals the vertical pan (drags/dismisses instead of scrolling
        // the body). Enabling it hands the gesture to this scroll view. No-op iOS.
        nestedScrollEnabled
      >
        {children}
      </ScrollView>
      {footer}
    </Animated.View>
  );
}
