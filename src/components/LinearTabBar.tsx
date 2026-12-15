import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AccessibilityInfo, LayoutChangeEvent, Pressable, StyleSheet, View } from 'react-native';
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
 * capsula alta 55 con sole icone e, staccato a destra, il «+» tondo della stessa
 * altezza che apre il menu NATIVO (modulo `tab-menu`, pulsante trasparente sopra
 * la vista `tab-nuovo`).
 *
 * Materiale sobrio, niente rifrazione: sfocatura di sistema (`UIVisualEffectView`
 * via expo-blur), velo bianco, sfumatura leggera dall'alto e un riflesso tenue sul
 * bordo; ombra sottile. Con «Aumenta contrasto» compare il contorno pieno.
 * La voce accesa sta su un fondo tondo che si trascina col dito e si aggancia
 * (haptic leggero a ogni voce); al tocco la voce si solleva appena. Animazioni
 * 180–260 ms senza rimbalzi, anche con «Riduci movimento».
 */

const H = ab(55);
const PLUS = ab(55);
const GAP = ab(13);
const SIDE = ab(27);
/** Il fondo tondo della voce accesa sta 3,5 pt dentro la capsula (catture Linear: alto 48). */
const INSET = 3.5;
const ICON = ab(26);
const EASE = Easing.bezier(0.25, 0.1, 0.25, 1);
const SNAP = { duration: 260, easing: EASE, reduceMotion: ReduceMotion.Never } as const;
const LIFT = { duration: 180, easing: EASE, reduceMotion: ReduceMotion.Never } as const;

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

/** Il materiale di vetro sobrio: sotto a capsula e «+». */
function Glass({ radius, contrast }: { radius: number; contrast: boolean }) {
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { borderRadius: radius, overflow: 'hidden' }]}>
      <BlurView tint="systemChromeMaterialLight" intensity={100} style={StyleSheet.absoluteFill} />
      <View style={[StyleSheet.absoluteFill, st.veil]} />
      {/* Sfumatura leggera: un po' più chiaro in alto, per dare volume. */}
      <LinearGradient colors={['rgba(255,255,255,0.55)', 'rgba(255,255,255,0)']} locations={[0, 0.6]} style={StyleSheet.absoluteFill} />
      {/* Riflesso tenue sul bordo, più acceso in alto. */}
      <View style={[StyleSheet.absoluteFill, { borderRadius: radius }, contrast ? st.rimContrast : st.rim]} />
    </View>
  );
}

type Item = { key: string; name: string; label: string; icon: ReturnType<typeof tabIconKey>; badge: number };

function TabIcon({ item, index, focused, lifted }: { item: Item; index: number; focused: boolean; lifted: SharedValue<number> }) {
  const style = useAnimatedStyle(() => {
    const up = lifted.value === index;
    return {
      transform: [
        { translateY: withTiming(up ? -1.5 : 0, LIFT) },
        { scale: withTiming(up ? 1.08 : 1, LIFT) },
      ],
    };
  });
  return (
    <Animated.View style={style}>
      <SvgXml xml={focused ? TAB_ICON_COLOR[item.icon] : TAB_ICON_OUTLINE[item.icon]} width={ICON} height={ICON} color={TAB_ICON_OFF} />
      {item.badge > 0 ? <View style={st.dot} /> : null}
    </Animated.View>
  );
}

export function LinearTabBar({ state, navigation, descriptors, hiddenTabs }: BottomTabBarProps & { hiddenTabs: Set<string> }) {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const unread = useUnreadNotifications();
  const contrast = useIncreaseContrast();

  const items: Item[] = useMemo(
    () =>
      state.routes
        .filter((r) => !hiddenTabs.has(r.name) && r.name !== 'nuovo')
        .map((r) => ({
          key: r.key,
          name: r.name,
          label: String(descriptors[r.key]?.options.title ?? r.name),
          icon: tabIconKey(r.name, { staffApp: true, studentTeoria: false }),
          badge: r.name === 'inbox' ? unread : 0,
        })),
    [state.routes, hiddenTabs, descriptors, unread],
  );
  const focusedName = state.routes[state.index]?.name;
  const focusedIdx = Math.max(0, items.findIndex((i) => i.name === focusedName));

  // Voce toccata: si accende al tocco, senza aspettare la schermata nuova.
  const [shown, setShown] = useState(focusedIdx);
  useEffect(() => setShown(focusedIdx), [focusedIdx]);

  const slotW = useSharedValue(0);
  const x = useSharedValue(0);
  const lifted = useSharedValue(-1);
  const count = useSharedValue(items.length);
  useEffect(() => {
    count.value = items.length;
  }, [items.length, count]);

  useEffect(() => {
    if (slotW.value > 0) x.value = withTiming(focusedIdx * slotW.value, SNAP);
  }, [focusedIdx, slotW, x]);

  const onRowLayout = (e: LayoutChangeEvent) => {
    const w = e.nativeEvent.layout.width / Math.max(1, items.length);
    const first = slotW.value === 0;
    slotW.value = w;
    if (first) x.value = focusedIdx * w;
    else x.value = withTiming(focusedIdx * w, SNAP);
  };

  const go = useCallback(
    (idx: number) => {
      const item = items[idx];
      if (!item) return;
      setShown(idx);
      const event = navigation.emit({ type: 'tabPress', target: item.key, canPreventDefault: true });
      if (item.name !== focusedName && !event.defaultPrevented) navigation.navigate(item.name as never);
    },
    [items, navigation, focusedName],
  );
  const tick = useCallback(() => {
    void Haptics.selectionAsync();
  }, []);

  const startX = useSharedValue(0);
  const lastIdx = useSharedValue(0);
  const gesture = useMemo(() => {
    const idxAt = (px: number) => {
      'worklet';
      if (slotW.value <= 0) return 0;
      return Math.min(count.value - 1, Math.max(0, Math.floor(px / slotW.value)));
    };
    const tap = Gesture.Tap()
      .maxDuration(600)
      .onBegin((e) => {
        lifted.value = idxAt(e.x);
      })
      .onEnd((e) => {
        const i = idxAt(e.x);
        x.value = withTiming(i * slotW.value, SNAP);
        runOnJS(go)(i);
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
        lastIdx.value = Math.round(x.value / Math.max(1, slotW.value));
      })
      .onUpdate((e) => {
        const max = (count.value - 1) * slotW.value;
        const nx = Math.min(max, Math.max(0, startX.value + e.translationX));
        x.value = nx;
        const i = Math.round(nx / Math.max(1, slotW.value));
        lifted.value = i;
        if (i !== lastIdx.value) {
          lastIdx.value = i;
          runOnJS(tick)();
        }
      })
      .onEnd(() => {
        const i = Math.round(x.value / Math.max(1, slotW.value));
        x.value = withTiming(i * slotW.value, SNAP);
        runOnJS(go)(i);
      })
      .onFinalize(() => {
        lifted.value = -1;
      });
    return Gesture.Race(pan, tap);
  }, [go, tick, slotW, x, lifted, count, startX, lastIdx]);

  const indicatorStyle = useAnimatedStyle(() => ({
    width: Math.max(0, slotW.value - INSET * 2),
    transform: [{ translateX: x.value + INSET }],
  }));

  // Fogli aperti e barra della bozza dell'Agenda: la barra sfuma e scende (come AppTabBar).
  const sheetOpen = useAnySheetOpen();
  const covered = useTabBarCovered();
  const hidden = sheetOpen || covered;
  const hideStyle = useAnimatedStyle(() => ({
    opacity: withTiming(hidden ? 0 : 1, { duration: covered ? 230 : hidden ? 150 : 230, easing: EASE, reduceMotion: ReduceMotion.Never }),
    transform: [{ translateY: withTiming(covered ? 60 : 0, { duration: 230, easing: EASE, reduceMotion: ReduceMotion.Never }) }],
  }));

  // Distanza dal fondo come la capsula di sistema di iOS 26 (21 pt con l'indicatore home).
  const bottomPad = insets.bottom > 0 ? Math.max(insets.bottom - 13, 8) : 12;
  // `useTabBarHeight` (modalità js) somma `max(insets.bottom, 8)`: qui l'altezza
  // sopra quella misura, così lo spazio riservato è esattamente la barra.
  const reserveBase = Math.max(insets.bottom, 8);
  const plusMenu = !!TabMenu;

  return (
    <Animated.View
      pointerEvents={hidden ? 'none' : 'box-none'}
      style={[st.wrap, { paddingBottom: bottomPad }, hideStyle]}
      onLayout={(e) => setTabBarBodyHeight(e.nativeEvent.layout.height - reserveBase)}
    >
      {/* REG-700: guida in corso con Road ridotta → «Torna in Road» sopra la barra. */}
      <RoadMiniBar />
      <View style={st.row} pointerEvents="box-none">
        <View style={[st.capsule, st.shadow]}>
          <Glass radius={H / 2} contrast={contrast} />
          <GestureDetector gesture={gesture}>
            <View style={st.slots} onLayout={onRowLayout} accessibilityRole="tablist">
              <Animated.View pointerEvents="none" style={[st.indicator, indicatorStyle]} />
              {items.map((item, i) => (
                <View
                  key={item.key}
                  style={st.slot}
                  accessible
                  accessibilityRole="tab"
                  accessibilityLabel={item.label}
                  accessibilityState={{ selected: i === shown }}
                  onAccessibilityTap={() => go(i)}
                >
                  <TabIcon item={item} index={i} focused={i === shown} lifted={lifted} />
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

const PLUS_STROKE = 2.2;
const PLUS_ARM = ab(22);

const st = StyleSheet.create({
  wrap: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  row: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: SIDE, gap: GAP },
  capsule: { flex: 1, height: H, borderRadius: H / 2 },
  // Ombra sottile e larga: stacca il vetro dal contenuto senza disegnare un bordo.
  shadow: { boxShadow: [{ offsetX: 0, offsetY: 4, blurRadius: 18, spreadDistance: 0, color: 'rgba(0,0,0,0.10)' }, { offsetX: 0, offsetY: 0, blurRadius: 1, spreadDistance: 0, color: 'rgba(0,0,0,0.06)' }] },
  veil: { backgroundColor: 'rgba(255,255,255,0.62)' },
  rim: { borderWidth: 1, borderColor: 'rgba(255,255,255,0.85)' },
  rimContrast: { borderWidth: 1, borderColor: V2.ink3 },
  slots: { flex: 1, flexDirection: 'row' },
  slot: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  indicator: { position: 'absolute', left: 0, top: INSET, bottom: INSET, borderRadius: (H - INSET * 2) / 2, backgroundColor: V2.fillPressed },
  dot: { position: 'absolute', top: -1, right: -3, width: 9, height: 9, borderRadius: 4.5, backgroundColor: V2.brand, borderWidth: 1.5, borderColor: V2.bg },
  plus: { width: PLUS, height: PLUS, borderRadius: PLUS / 2 },
  plusHit: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  plusH: { position: 'absolute', width: PLUS_ARM, height: PLUS_STROKE, borderRadius: PLUS_STROKE / 2, backgroundColor: TAB_ICON_OFF },
  plusV: { position: 'absolute', width: PLUS_STROKE, height: PLUS_ARM, borderRadius: PLUS_STROKE / 2, backgroundColor: TAB_ICON_OFF },
});
