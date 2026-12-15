import React, { memo, startTransition, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, InteractionManager, Keyboard, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import { useRouter } from 'expo-router';
import { SvgXml } from 'react-native-svg';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  Easing,
  ReduceMotion,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { setTabBarBodyHeight } from './tabBarSpace';
import { RoadMiniBar } from './road/RoadMiniBar';
import { useAnySheetOpen, useTabBarCovered } from './sheetPresence';
import { tabIconKey } from './tabIcons';
import { TAB_PLUS_ID } from './TabPlusMenu';
import { TabMenu } from '../../modules/tab-menu/src';
import { useUnreadNotifications } from '../hooks/useUnreadNotifications';
import { TAB_ICON_COLOR, TAB_ICON_OFF, TAB_ICON_OUTLINE } from '../theme/tabIconArt';
import { V2, ab } from '../theme/v2';

/**
 * Tab bar dell'istruttore su iOS, nostra, come Linear (piano 010; riferimento
 * https://linear.app/now/linear-liquid-glass e le catture di Tiziano, misurate a 3x):
 * capsula alta 55 con sole icone, stretta attorno alle voci, e staccato a destra il
 * «+» tondo più piccolo che apre il menu NATIVO (modulo `tab-menu`, pulsante
 * trasparente sopra la vista `tab-nuovo`).
 *
 * Materiale sobrio, niente rifrazione: sfocatura di sistema (`UIVisualEffectView`
 * via expo-blur), velo bianco, sfumatura leggera dall'alto e un riflesso tenue sul
 * bordo; UNA ombra sottile. Con «Aumenta contrasto» compare il contorno pieno.
 *
 * Fluidità (tutto sul thread UI): indicatore, voce accesa, sollevamento e
 * trascinamento sono valori condivisi mossi dai gesti (worklet), solo `transform`
 * e `opacity`; nessun setState durante il gesto né al tocco (la voce accesa
 * cambia in dissolvenza fra due icone già montate); misure fisse, quindi niente
 * onLayout che rianima; il gesto si crea una volta sola. Il JS riceve solo la
 * navigazione e l'haptic. Animazioni 180–260 ms senza rimbalzi, anche con
 * «Riduci movimento».
 */

const H = ab(55);
/** Larghezza di una voce: stretta come chiede Tiziano (Linear ~67 su 55 di altezza, qui 58). */
const SLOT = ab(58);
const PLUS = H; // alto quanto la capsula (55)
const GAP = ab(12);
/** Il fondo tondo della voce accesa sta 3,5 pt dentro la capsula (catture Linear: alto 48). */
const INSET = 3.5;
const ICON = ab(26);
const EASE = Easing.bezier(0.25, 0.1, 0.25, 1);
const SNAP = { duration: 220, easing: EASE, reduceMotion: ReduceMotion.Never } as const;
const LIFT = { duration: 180, easing: EASE, reduceMotion: ReduceMotion.Never } as const;
const FADE = { duration: 160, easing: EASE, reduceMotion: ReduceMotion.Never } as const;
const HIDE = { duration: 230, easing: EASE, reduceMotion: ReduceMotion.Never } as const;

/** «Aumenta contrasto» di iOS (in RN: «darker system colors»). */
function useIncreaseContrast(): boolean {
  const [on, setOn] = useState(false);
  useEffect(() => {
    let alive = true;
    AccessibilityInfo.isDarkerSystemColorsEnabled?.().then((v) => alive && setOn(v)).catch(() => {});
    const sub = AccessibilityInfo.addEventListener('darkerSystemColorsChanged', (v: boolean) => setOn(v));
    return () => {
      alive = false;
      sub?.remove();
    };
  }, []);
  return on;
}

/** Tastiera aperta (iOS: «will», così la barra parte insieme alla tastiera). */
function useKeyboardOpen(): boolean {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const show = Keyboard.addListener('keyboardWillShow', () => setOpen(true));
    const hide = Keyboard.addListener('keyboardWillHide', () => setOpen(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  return open;
}

/** Il materiale di vetro sobrio, sotto a capsula e «+». Memo: non si ridisegna mai coi tocchi. */
const Glass = memo(function Glass({ radius, contrast }: { radius: number; contrast: boolean }) {
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { borderRadius: radius, overflow: 'hidden' }]}>
      <BlurView tint="systemChromeMaterialLight" intensity={100} style={StyleSheet.absoluteFill} />
      <View style={[StyleSheet.absoluteFill, st.veil]} />
      {/* Sfumatura leggera: un po' più chiaro in alto, per dare volume. */}
      <LinearGradient colors={GRADIENT} locations={GRADIENT_AT} style={StyleSheet.absoluteFill} />
      {/* Riflesso tenue sul bordo, più acceso in alto. */}
      <View style={[StyleSheet.absoluteFill, { borderRadius: radius }, contrast ? st.rimContrast : st.rim]} />
    </View>
  );
});
const GRADIENT = ['rgba(255,255,255,0.55)', 'rgba(255,255,255,0)'] as const;
const GRADIENT_AT = [0, 0.6] as const;

type Item = { key: string; name: string; label: string; icon: ReturnType<typeof tabIconKey>; badge: number };

/**
 * Icona di una voce: le due versioni (spenta a tratto, accesa a colori) sono montate
 * entrambe e si scambiano in dissolvenza leggendo `sel` sul thread UI.
 */
const TabIcon = memo(function TabIcon({
  icon,
  badge,
  index,
  sel,
  lifted,
}: {
  icon: Item['icon'];
  badge: boolean;
  index: number;
  sel: SharedValue<number>;
  lifted: SharedValue<number>;
}) {
  const liftStyle = useAnimatedStyle(() => {
    const up = lifted.value === index;
    return {
      transform: [{ translateY: withTiming(up ? -1.5 : 0, LIFT) }, { scale: withTiming(up ? 1.08 : 1, LIFT) }],
    };
  });
  const onStyle = useAnimatedStyle(() => ({ opacity: withTiming(sel.value === index ? 1 : 0, FADE) }));
  const offStyle = useAnimatedStyle(() => ({ opacity: withTiming(sel.value === index ? 0 : 1, FADE) }));
  return (
    <Animated.View style={[st.icon, liftStyle]}>
      <Animated.View style={[StyleSheet.absoluteFill, offStyle]}>
        <SvgXml xml={TAB_ICON_OUTLINE[icon]} width={ICON} height={ICON} color={TAB_ICON_OFF} />
      </Animated.View>
      <Animated.View style={[StyleSheet.absoluteFill, onStyle]}>
        <SvgXml xml={TAB_ICON_COLOR[icon]} width={ICON} height={ICON} color={TAB_ICON_OFF} />
      </Animated.View>
      {badge ? <View style={st.dot} /> : null}
    </Animated.View>
  );
});

export function LinearTabBar({ state, navigation, descriptors, hiddenTabs }: BottomTabBarProps & { hiddenTabs: Set<string> }) {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const unread = useUnreadNotifications();
  const contrast = useIncreaseContrast();

  const routes = state.routes;
  const items: Item[] = useMemo(
    () =>
      routes
        .filter((r) => !hiddenTabs.has(r.name) && r.name !== 'nuovo')
        .map((r) => ({
          key: r.key,
          name: r.name,
          label: String(descriptors[r.key]?.options.title ?? r.name),
          icon: tabIconKey(r.name, { staffApp: true, studentTeoria: false }),
          badge: r.name === 'inbox' ? unread : 0,
        })),
    // `descriptors` cambia a ogni navigazione: i titoli no, quindi non è una dipendenza.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [routes, hiddenTabs, unread],
  );
  const focusedName = routes[state.index]?.name;
  const focusedIdx = Math.max(0, items.findIndex((i) => i.name === focusedName));

  // Ciò che serve al JS dopo il gesto sta in ref: il gesto si crea una volta sola.
  const ref = useRef({ items, navigation, focusedName, focusedIdx });
  ref.current = { items, navigation, focusedName, focusedIdx };

  const x = useSharedValue(focusedIdx * SLOT);
  /** Voce accesa (icona a colori), mossa dal gesto prima ancora della navigazione. */
  const sel = useSharedValue(focusedIdx);
  /** Voce verso cui sta andando l'indicatore: evita di far ripartire l'animazione quando arriva la navigazione. */
  const target = useSharedValue(focusedIdx);
  const lifted = useSharedValue(-1);
  /** Voce della schermata in vista, letta dal gesto sul thread UI. */
  const focused = useSharedValue(focusedIdx);
  useEffect(() => {
    focused.value = focusedIdx;
  }, [focusedIdx, focused]);
  const count = useSharedValue(items.length);
  useEffect(() => {
    count.value = items.length;
  }, [items.length, count]);

  // Cambio di tab arrivato da fuori (link, notifica, «indietro»): l'indicatore ci va.
  // Se ci sta già andando (tocco o trascinamento) non si tocca: niente secondo avvio.
  useEffect(() => {
    if (target.value === focusedIdx) return;
    target.value = focusedIdx;
    sel.value = focusedIdx;
    x.value = withTiming(focusedIdx * SLOT, SNAP);
  }, [focusedIdx, target, sel, x]);

  // Chiamata a indicatore arrivato (vedi `land`): il cambio di schermata è un
  // aggiornamento non urgente (`startTransition`).
  // Se la navigazione non avviene (annullata, voce già attiva) l'indicatore torna
  // sulla voce vera: mai indicatore su una tab e schermata di un'altra.
  const go = useCallback((idx: number) => {
    const { items: list, navigation: nav, focusedName: current } = ref.current;
    const item = list[idx];
    if (!item) return;
    const event = nav.emit({ type: 'tabPress', target: item.key, canPreventDefault: true });
    if (item.name !== current && !event.defaultPrevented) {
      startTransition(() => nav.navigate(item.name as never));
    }
    setTimeout(() => {
      const real = ref.current.focusedIdx;
      if (target.value === real) return;
      target.value = real;
      sel.value = real;
      x.value = withTiming(real * SLOT, SNAP);
    }, 600);
  }, [target, sel, x]);

  // Allievi e Tu pronti prima del primo tocco: si precaricano quando l'app è a
  // riposo (con `freezeOnBlur` poi restano ferme finché non si aprono).
  useEffect(() => {
    let t: ReturnType<typeof setTimeout> | undefined;
    const task = InteractionManager.runAfterInteractions(() => {
      t = setTimeout(() => {
        for (const it of ref.current.items) {
          if (it.name !== ref.current.focusedName) (navigation as unknown as { preload: (name: string) => void }).preload(it.name);
        }
      }, 1200);
    });
    return () => {
      task.cancel();
      if (t) clearTimeout(t);
    };
    // Una volta sola all'avvio della barra.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const tick = useCallback(() => {
    void Haptics.selectionAsync();
  }, []);

  const startX = useSharedValue(0);
  const gesture = useMemo(() => {
    const idxAt = (px: number) => {
      'worklet';
      return Math.min(count.value - 1, Math.max(0, Math.floor((px - INSET) / SLOT)));
    };
    // La schermata cambia quando l'indicatore è arrivato: il commit della scena nuova
    // occupa il thread UI e, se arrivasse a metà corsa, l'indicatore salterebbe alla fine.
    // Tocco sulla voce già attiva (torna in cima): subito.
    const land = (i: number) => {
      'worklet';
      target.value = i;
      sel.value = i;
      if (i === focused.value) {
        x.value = withTiming(i * SLOT, SNAP);
        runOnJS(go)(i);
        return;
      }
      x.value = withTiming(i * SLOT, SNAP, (done) => {
        if (done) runOnJS(go)(i);
      });
    };
    const tap = Gesture.Tap()
      .maxDuration(600)
      .onBegin((e) => {
        lifted.value = idxAt(e.x);
      })
      .onEnd((e) => {
        land(idxAt(e.x));
      })
      .onFinalize(() => {
        lifted.value = -1;
      });
    // L'indicatore segue il dito e si aggancia alla voce più vicina (haptic a ogni voce).
    const pan = Gesture.Pan()
      .activeOffsetX([-6, 6])
      .onBegin((e) => {
        lifted.value = idxAt(e.x);
      })
      .onStart(() => {
        startX.value = x.value;
      })
      .onUpdate((e) => {
        const nx = Math.min((count.value - 1) * SLOT, Math.max(0, startX.value + e.translationX));
        x.value = nx;
        const i = Math.round(nx / SLOT);
        // Si scrive solo quando la voce cambia: le icone non ripartono a ogni frame.
        if (i !== lifted.value) {
          lifted.value = i;
          sel.value = i;
          runOnJS(tick)();
        }
      })
      .onEnd(() => {
        land(Math.round(x.value / SLOT));
      })
      .onFinalize(() => {
        lifted.value = -1;
      });
    return Gesture.Race(pan, tap);
  }, [go, tick, x, sel, target, lifted, count, startX, focused]);

  // Solo transform: la misura dell'indicatore è fissa (nessun layout a ogni frame).
  const indicatorStyle = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));

  // Fogli aperti, barra della bozza dell'Agenda e tastiera: la barra sfuma e scende
  // (230 ms, senza rimbalzi). Coi fogli sfuma soltanto: il foglio la copre già.
  const sheetOpen = useAnySheetOpen();
  const covered = useTabBarCovered();
  const keyboard = useKeyboardOpen();
  const slide = covered || keyboard;
  const hidden = sheetOpen || slide;
  const fade = useSharedValue(1);
  const drop = useSharedValue(0);
  useEffect(() => {
    fade.value = withTiming(hidden ? 0 : 1, slide || !hidden ? HIDE : { ...HIDE, duration: 150 });
    drop.value = withTiming(slide ? 60 : 0, HIDE);
  }, [hidden, slide, fade, drop]);
  const hideStyle = useAnimatedStyle(() => ({ opacity: fade.value, transform: [{ translateY: drop.value }] }));

  // Distanza dal fondo come la capsula di sistema di iOS 26 (21 pt con l'indicatore home).
  const bottomPad = insets.bottom > 0 ? Math.max(insets.bottom - 13, 8) : 12;
  // `useTabBarHeight` (modalità js) somma `max(insets.bottom, 8)`: qui l'altezza
  // sopra quella misura, così lo spazio riservato è esattamente la barra.
  const reserveBase = Math.max(insets.bottom, 8);
  const plusMenu = !!TabMenu;
  const capsuleW = items.length * SLOT + INSET * 2;
  // «Torna in Road»: larga quanto la pagina (margine 16), mai meno del gruppo capsula + «+»:
  // stretta come il gruppo il nome dell'allievo si troncava.
  const { width: winW } = useWindowDimensions();
  const miniW = Math.max(capsuleW + GAP + PLUS, winW - 32);

  return (
    <Animated.View
      pointerEvents={hidden ? 'none' : 'box-none'}
      style={[st.wrap, { paddingBottom: bottomPad }, hideStyle]}
      onLayout={(e) => setTabBarBodyHeight(e.nativeEvent.layout.height - reserveBase)}
    >
      {/* REG-700: guida in corso con Road ridotta → «Torna in Road» sopra la barra. */}
      <View style={[st.mini, { width: miniW }]} pointerEvents="box-none">
        <RoadMiniBar inset={0} />
      </View>
      <View style={st.row} pointerEvents="box-none">
        <View style={[st.capsule, st.shadow, { width: capsuleW }]}>
          <Glass radius={H / 2} contrast={contrast} />
          <GestureDetector gesture={gesture}>
            <View style={st.slots} accessibilityRole="tablist">
              <Animated.View pointerEvents="none" style={[st.indicator, indicatorStyle]} />
              {items.map((item, i) => (
                <View
                  key={item.key}
                  style={st.slot}
                  accessible
                  accessibilityRole="tab"
                  accessibilityLabel={item.label}
                  accessibilityState={{ selected: i === focusedIdx }}
                  onAccessibilityTap={() => go(i)}
                >
                  <TabIcon icon={item.icon} badge={item.badge > 0} index={i} sel={sel} lifted={lifted} />
                </View>
              ))}
            </View>
          </GestureDetector>
        </View>
        {/* Il «+»: lo stesso vetro, tondo, grigio come le voci spente. Il tocco lo prende il menu nativo
            (`TabPlusMenu`); senza il modulo apre il foglio «Nuovo» dell'Agenda. */}
        <View style={[st.plus, st.shadow]}>
          <Glass radius={PLUS / 2} contrast={contrast} />
          <Pressable
            testID={TAB_PLUS_ID}
            nativeID={TAB_PLUS_ID}
            accessible={!plusMenu}
            accessibilityRole="button"
            accessibilityLabel="Nuovo"
            onPress={plusMenu ? undefined : () => router.push('/(tabs)/home/add-action')}
            style={st.plusHit}
          >
            <View style={st.plusH} />
            <View style={st.plusV} />
          </Pressable>
        </View>
      </View>
    </Animated.View>
  );
}

const PLUS_STROKE = 1.6;
const PLUS_ARM = ab(14);

const st = StyleSheet.create({
  wrap: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  // Capsula e «+» insieme, al centro: la capsula non si allarga più fino ai bordi.
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: GAP },
  // «Torna in Road» centrata, a GAP sopra la capsula.
  mini: { alignSelf: 'center', marginBottom: GAP - 7 },
  capsule: { height: H, borderRadius: H / 2 },
  // UNA ombra sottile e larga: stacca il vetro dal contenuto senza disegnare un bordo.
  shadow: { boxShadow: [{ offsetX: 0, offsetY: 4, blurRadius: 18, spreadDistance: 0, color: 'rgba(0,0,0,0.11)' }] },
  veil: { backgroundColor: 'rgba(255,255,255,0.62)' },
  rim: { borderWidth: 1, borderColor: 'rgba(255,255,255,0.85)' },
  rimContrast: { borderWidth: 1, borderColor: V2.ink3 },
  slots: { flex: 1, flexDirection: 'row', paddingHorizontal: INSET },
  slot: { width: SLOT, alignItems: 'center', justifyContent: 'center' },
  icon: { width: ICON, height: ICON },
  indicator: {
    position: 'absolute',
    left: INSET,
    top: INSET,
    width: SLOT,
    height: H - INSET * 2,
    borderRadius: (H - INSET * 2) / 2,
    backgroundColor: V2.fillPressed,
  },
  dot: { position: 'absolute', top: -1, right: -3, width: 9, height: 9, borderRadius: 4.5, backgroundColor: V2.brand, borderWidth: 1.5, borderColor: V2.bg },
  plus: { width: PLUS, height: PLUS, borderRadius: PLUS / 2 },
  plusHit: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  plusH: { position: 'absolute', width: PLUS_ARM, height: PLUS_STROKE, borderRadius: PLUS_STROKE / 2, backgroundColor: TAB_ICON_OFF },
  plusV: { position: 'absolute', width: PLUS_STROKE, height: PLUS_ARM, borderRadius: PLUS_STROKE / 2, backgroundColor: TAB_ICON_OFF },
});
