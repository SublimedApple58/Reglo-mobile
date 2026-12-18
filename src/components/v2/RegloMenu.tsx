import React, { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { BackHandler, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Animated, {
  Easing,
  ReduceMotion,
  makeMutable,
  measure,
  runOnJS,
  runOnUI,
  useAnimatedProps,
  useAnimatedStyle,
  withTiming,
  type AnimatedRef,
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import * as Haptics from '../../utils/haptics';
import { V2 } from '../../theme/v2';
import { V2_FONT } from '../../theme/fonts';

/**
 * Menu Reglo (piano 018, Tiziano 18/12/2026): il NOSTRO menu a tendina, identico su iOS e Android, al posto del
 * menu di sistema (iOS) e del foglio delle opzioni con «Conferma» (Android). Per ora SOLO sulla tendina della
 * fase degli Allievi; «dicembre ⌄» e il menu dell'istruttore restano nativi.
 *
 * Fluido davvero (Tiziano 18/12/2026, «troppo poco smooth» la prima versione):
 * - il menu è GIÀ MONTATO e invisibile prima del tocco (`prepareRegloMenu` quando la pill si monta o cambia
 *   valore): al tocco non si monta niente;
 * - all'apertura la pill si misura sul thread della UI (`measure`, sincrono) nello stesso worklet che fa partire
 *   l'animazione: nessuna misura asincrona, nessun setState né JS durante l'animazione;
 * - entra dall'angolo della pill (in alto a sinistra se si apre sotto, in basso a sinistra se sopra): scala
 *   0,9 → 1 + opacità, 210 ms, curva morbida senza rimbalzo; le righe sono dentro la card ed entrano con lei;
 * - si chiude in 150 ms; la scelta arriva alla schermata SOLO a chiusura finita (la lista sotto non cambia
 *   finché il menu è aperto o sta sfumando);
 * - sfondo trasparente (nessun velo, nessun lampo); tocco fuori, indietro di Android, «escape» di VoiceOver
 *   chiudono; card bianca raggio 16, UNA ombra morbida, righe 48, testo 16/400, la scelta 500 con la spunta;
 * - NIENTE `Modal` (alla chiusura ferma lo schermo ~200 ms) e niente `FullWindowOverlay` (lì le animazioni non si
 *   vedevano): uno strato sopra le tab nel layout radice, sempre montato, che non prende tocchi da chiuso.
 */

export type RegloMenuItem = {
  value: string;
  label: string;
  /** Linea SOTTO questa voce. */
  separatedAfter?: boolean;
};

export type RegloMenuSpec = {
  /** Chi lo usa (una pill): il menu preparato è uno solo alla volta. */
  id: string;
  items: RegloMenuItem[];
  selected: string | null;
  /** Arriva a chiusura finita, solo se la voce è diversa da quella scelta. */
  onPick: (value: string) => void;
  /**
   * Al TOCCO sulla voce (prima della chiusura), solo se diversa: per far partire SUBITO un'animazione sul thread
   * della UI (es. la lista che sfuma via) in parallelo alla chiusura. Niente stato React qui dentro.
   */
  onPickNow?: (value: string) => void;
  /** Titolo piccolo grigio in testa (facoltativo). */
  title?: string;
  /** Larghezza della card (default 220). */
  width?: number;
  /** Etichetta per VoiceOver/TalkBack (es. «Fase»). */
  label?: string;
};

/* ---------------- Stato condiviso (thread della UI) ---------------- */

const progress = makeMutable(0);
const isOpen = makeMutable(0);
const ax = makeMutable(0);
const ay = makeMutable(0);
const aw = makeMutable(0);
const ah = makeMutable(0);

/* ---------------- Menu preparato (JS, cambia solo fuori dalle animazioni) ---------------- */

let _spec: RegloMenuSpec | null = null;
let _jsOpen = false;
let _pending: string | null = null;
const _listeners = new Set<() => void>();
const emit = () => _listeners.forEach((fn) => fn());
const store = {
  subscribe(fn: () => void) {
    _listeners.add(fn);
    return () => {
      _listeners.delete(fn);
    };
  },
  get: () => _spec,
};

/** Monta (invisibile) il menu di questa pill. Mai mentre è aperto: si aggiorna dopo la chiusura. */
export function prepareRegloMenu(spec: RegloMenuSpec) {
  if (_jsOpen) return;
  _spec = spec;
  emit();
}

const OPEN_T = { duration: 210, easing: Easing.bezier(0.2, 0.8, 0.2, 1), reduceMotion: ReduceMotion.Never } as const;
const CLOSE_T = { duration: 150, easing: Easing.bezier(0.4, 0, 0.6, 1), reduceMotion: ReduceMotion.Never } as const;

let _onOpened: (() => void) | null = null;
let _onClosed: (() => void) | null = null;
const opened = () => _onOpened?.();
const closed = () => _onClosed?.();

/** Apre il menu preparato sotto (o sopra) la pill di `ref`. */
export function openRegloMenu(ref: AnimatedRef<View> | AnimatedRef<Animated.View>) {
  if (_jsOpen || !_spec) return;
  _jsOpen = true;
  _pending = null;
  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
  runOnUI(() => {
    'worklet';
    const m = measure(ref as AnimatedRef<View>);
    if (!m) return;
    ax.value = m.pageX;
    ay.value = m.pageY;
    aw.value = m.width;
    ah.value = m.height;
    isOpen.value = 1;
    progress.value = withTiming(1, OPEN_T, (done) => {
      if (done) runOnJS(opened)();
    });
  })();
}

function closeMenu(pick: string | null) {
  if (!_jsOpen) return;
  _pending = pick;
  runOnUI(() => {
    'worklet';
    if (!isOpen.value) return;
    isOpen.value = 0;
    progress.value = withTiming(0, CLOSE_T, (done) => {
      if (done) runOnJS(closed)();
    });
  })();
}

/* ---------------- Host ---------------- */

const ROW_H = 48;
const PAD_V = 6;
const SEP_H = 13; // 6 + 1 + 6
const TITLE_H = 30;
const GAP = 8; // fra la pill e la card
const EDGE = 16; // margine dai bordi dello schermo
const FROM = 0.9;

const cardHeight = (m: RegloMenuSpec) =>
  PAD_V * 2 +
  (m.title ? TITLE_H : 0) +
  m.items.length * ROW_H +
  m.items.filter((it, i) => it.separatedAfter && i < m.items.length - 1).length * SEP_H;

/** Montato una volta nel layout radice, sopra le tab. */
export function RegloMenuHost() {
  const spec = useSyncExternalStore(store.subscribe, store.get);
  const { width: screenW, height: screenH } = useWindowDimensions();
  // Solo per l'accessibilità, aggiornato a animazione FINITA (mai durante).
  const [a11yOpen, setA11yOpen] = useState(false);
  const specRef = useRef(spec);
  specRef.current = spec;

  useEffect(() => {
    _onOpened = () => setA11yOpen(true);
    _onClosed = () => {
      _jsOpen = false;
      setA11yOpen(false);
      const v = _pending;
      _pending = null;
      const sp = specRef.current;
      if (v != null && sp && v !== sp.selected) sp.onPick(v);
    };
    return () => {
      _onOpened = null;
      _onClosed = null;
    };
  }, []);

  // Indietro di Android: chiude il menu se è aperto, altrimenti lascia passare.
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (!_jsOpen) return false;
      closeMenu(null);
      return true;
    });
    return () => sub.remove();
  }, []);

  const w = spec?.width ?? 220;
  const h = spec ? cardHeight(spec) : 0;

  const touchProps = useAnimatedProps(() => ({ pointerEvents: isOpen.value ? ('auto' as const) : ('none' as const) }));

  const cardStyle = useAnimatedStyle(() => {
    const p = progress.value;
    const below = ay.value + ah.value + GAP + h <= screenH - EDGE || ay.value - GAP - h < EDGE;
    const top = below ? ay.value + ah.value + GAP : ay.value - GAP - h;
    const left = Math.max(EDGE, Math.min(ax.value, screenW - EDGE - w));
    const s = FROM + (1 - FROM) * p;
    // RN scala dal centro: lo spostamento tiene fermo l'angolo vicino alla pill (alto-sinistra o basso-sinistra).
    const dx = -(w / 2) * (1 - s);
    const dy = (below ? -1 : 1) * (h / 2) * (1 - s);
    return {
      // Dissolvenza sull'80% della corsa: il primo fotogramma è ancora velato (a 0,6 compariva già piena).
      opacity: Math.min(1, p / 0.8),
      transform: [{ translateX: left + dx }, { translateY: top + dy }, { scale: s }],
    };
  });

  const pick = useCallback((v: string) => {
    if (!_jsOpen) return;
    Haptics.selectionAsync().catch(() => undefined);
    const sp = specRef.current;
    if (sp && v !== sp.selected) sp.onPickNow?.(v);
    closeMenu(v);
  }, []);

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
      {/* Tocco fuori = chiude. Trasparente: lo schermo sotto resta com'è. Da chiuso non prende tocchi. */}
      <Animated.View style={StyleSheet.absoluteFill} animatedProps={touchProps}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={() => closeMenu(null)}
          accessible={a11yOpen}
          accessibilityRole="button"
          accessibilityLabel="Chiudi il menu"
        />
      </Animated.View>
      {spec ? (
        <Animated.View
          animatedProps={touchProps}
          style={[s.card, { width: w, height: h }, cardStyle]}
          accessibilityViewIsModal={a11yOpen}
          accessibilityElementsHidden={!a11yOpen}
          importantForAccessibility={a11yOpen ? 'yes' : 'no-hide-descendants'}
          onAccessibilityEscape={() => closeMenu(null)}
          accessibilityLabel={spec.label}
          testID="reglo-menu"
        >
          {spec.title ? <Text style={s.title}>{spec.title}</Text> : null}
          {spec.items.map((it, i) => (
            <React.Fragment key={it.value}>
              <MenuRow item={it} on={it.value === spec.selected} onPick={pick} />
              {it.separatedAfter && i < spec.items.length - 1 ? <View style={s.sep} /> : null}
            </React.Fragment>
          ))}
        </Animated.View>
      ) : null}
    </View>
  );
}

const MenuRow = React.memo(function MenuRow({
  item,
  on,
  onPick,
}: {
  item: RegloMenuItem;
  on: boolean;
  onPick: (v: string) => void;
}) {
  return (
    <Pressable
      onPress={() => onPick(item.value)}
      style={({ pressed }) => [s.row, pressed && s.rowPressed]}
      accessibilityRole="menuitem"
      accessibilityState={{ selected: on }}
      accessibilityLabel={item.label}
      testID={`reglo-menu-${item.value}`}
    >
      <Text style={[s.label, on && s.labelOn]} numberOfLines={1}>
        {item.label}
      </Text>
      {on ? <Check /> : null}
    </Pressable>
  );
});

function Check() {
  return (
    <Svg width={16} height={16} viewBox="0 0 16 16">
      <Path d="M3 8.5 6.5 12 13 4.5" fill="none" stroke={V2.ink} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

const s = StyleSheet.create({
  card: {
    position: 'absolute',
    top: 0,
    left: 0,
    opacity: 0,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    paddingVertical: PAD_V,
    boxShadow: [{ offsetX: 0, offsetY: 8, blurRadius: 28, spreadDistance: 0, color: 'rgba(0,0,0,0.16)' }] as never,
  },
  title: { fontFamily: V2_FONT.regular, fontSize: 13, lineHeight: TITLE_H - 12, color: V2.ink2, paddingHorizontal: 18, paddingTop: 8, paddingBottom: 4 },
  row: { height: ROW_H, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 18 },
  rowPressed: { backgroundColor: '#F7F7F7' },
  label: { flex: 1, fontFamily: V2_FONT.regular, fontSize: 16, lineHeight: 20, color: V2.ink },
  labelOn: { fontFamily: V2_FONT.medium },
  sep: { height: 1, backgroundColor: V2.line, marginVertical: 6 },
});
