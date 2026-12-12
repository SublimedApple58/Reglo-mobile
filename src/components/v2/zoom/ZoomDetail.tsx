import React, { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Extrapolation,
  interpolate,
  runOnJS,
  useAnimatedRef,
  useAnimatedStyle,
  useScrollViewOffset,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { V2, V2_GUTTER, V2_MOTION, V2_RADIUS, V2_SHADOW } from '../../../theme/v2';
import { IconButton } from '../IconButton';
import type { ZoomDetailProps } from './types';
import { hiddenId, useZoomGeometry, zoomCards, zoomOrigin } from './zoomState';

const clamp = Extrapolation.CLAMP;
/** Oltre questa distanza (o con uno slancio) il trascinamento chiude. */
const DISMISS_DIST = 110;
const DISMISS_VELOCITY = 700;

/**
 * Dettaglio che nasce dalla card — ANDROID (e ripiego): zoom fatto da noi con
 * Reanimated (su iOS vale `ZoomDetail.ios.tsx`, zoom nativo).
 *
 * `p` va da 0 (rettangolo della card) a 1 (tutto schermo) sul thread UI:
 * posizione, misura e raggio del contenitore, altezza della copertina e scala
 * dell'illustrazione. Il testo della card sfuma via nella prima metà, il
 * contenuto del dettaglio arriva nella seconda. Si chiude con la X o
 * trascinando giù (dall'inizio dello scroll) o verso destra: il dettaglio
 * segue il dito rimpicciolendo, e lasciato oltre la soglia rientra nella card
 * (dov'è ADESSO; se non è più in lista, dissolvenza).
 */
export function ZoomDetail({ id, hero, cardFooter, children }: ZoomDetailProps) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { W, H, cardW, imgH, heroH } = useZoomGeometry();
  const start = useMemo(() => zoomOrigin.get() ?? { x: V2_GUTTER, y: H * 0.3, w: cardW, h: imgH + 80 }, [H, cardW, imgH]);
  // Rettangolo della card: quello del tocco, rimisurato alla chiusura.
  const ox = useSharedValue(start.x);
  const oy = useSharedValue(start.y);
  const ow = useSharedValue(start.w);
  const oh = useSharedValue(start.h);
  const fade = useSharedValue(1);

  const p = useSharedValue(0);
  const dx = useSharedValue(0);
  const dy = useSharedValue(0);
  // Offset letto dalla vista nativa (il gestore `onScroll` non arriva quando lo
  // ScrollView sta dentro il gesto `Native` di Gesture Handler).
  const scrollRef = useAnimatedRef<Animated.ScrollView>();
  const scrollY = useScrollViewOffset(scrollRef);
  const dragBase = useSharedValue(0);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    hiddenId.value = id;
    p.value = withTiming(1, V2_MOTION.zoomOpen, (done) => {
      if (done) runOnJS(setOpen)(true);
    });
    // La card in lista riappare solo quando il dettaglio non c'è più: se
    // riapparisse prima, per qualche frame si vedrebbero due testi.
    return () => {
      hiddenId.value = '';
    };
  }, [id, p]);

  const finish = () => router.back();
  const close = () => {
    setOpen(false);
    zoomCards.measure(id, (r) => {
      if (!r || r.y > H || r.y + r.h < 0) {
        fade.value = withTiming(0, V2_MOTION.fade, (done) => {
          if (done) runOnJS(finish)();
        });
        return;
      }
      ox.value = r.x;
      oy.value = r.y;
      ow.value = r.w;
      oh.value = r.h;
      dx.value = withTiming(0, V2_MOTION.zoomClose);
      dy.value = withTiming(0, V2_MOTION.zoomClose);
      p.value = withTiming(0, V2_MOTION.zoomClose, (done) => {
        if (done) runOnJS(finish)();
      });
    });
  };

  // ─── Geometria animata ─────────────────────────────────────────────────────
  const frame = useAnimatedStyle(() => {
    const dist = Math.max(dx.value, dy.value, 0);
    const shrink = interpolate(dist, [0, 320], [1, 0.8], clamp);
    return {
      opacity: fade.value,
      left: interpolate(p.value, [0, 1], [ox.value, 0]),
      top: interpolate(p.value, [0, 1], [oy.value, 0]),
      width: interpolate(p.value, [0, 1], [ow.value, W]),
      height: interpolate(p.value, [0, 1], [oh.value, H]),
      borderRadius: Math.max(interpolate(p.value, [0, 1], [V2_RADIUS, 0]), interpolate(dist, [0, 60], [0, 28], clamp)),
      transform: [{ translateX: dx.value * 0.55 }, { translateY: dy.value * 0.55 }, { scale: shrink }],
    };
  });
  // La card in lista è bianca: il riquadro parte bianco e i suoi angoli li
  // ritaglia `frame`. L'ombra della card resta sotto all'inizio e si spegne
  // mentre si allarga.
  const frameShadow = useAnimatedStyle(() => ({
    opacity: fade.value * interpolate(p.value, [0, 0.5], [1, 0], clamp),
    left: interpolate(p.value, [0, 1], [ox.value, 0]),
    top: interpolate(p.value, [0, 1], [oy.value, 0]),
    width: interpolate(p.value, [0, 1], [ow.value, W]),
    height: interpolate(p.value, [0, 1], [oh.value, H]),
  }));
  const heroBox = useAnimatedStyle(() => ({ height: interpolate(p.value, [0, 1], [imgH, heroH]) }));
  const art = useAnimatedStyle(() => {
    const w = interpolate(p.value, [0, 1], [ow.value, W]);
    const h = interpolate(p.value, [0, 1], [imgH, heroH]);
    return { left: (w - W) / 2, top: (h - heroH) / 2, transform: [{ scale: w / W }] };
  });
  const cardText = useAnimatedStyle(() => ({ opacity: interpolate(p.value, [0, 0.35], [1, 0], clamp) }));
  const body = useAnimatedStyle(() => ({ opacity: interpolate(p.value, [0.45, 1], [0, 1], clamp) }));
  const chrome = useAnimatedStyle(() => ({ opacity: interpolate(p.value, [0.6, 1], [0, 1], clamp) }));
  // Scorrendo, quando la copertina passa sotto la barra di stato compare una
  // fascia bianca con la linea sottile: il testo non finisce sotto l'orologio.
  const statusBar = useAnimatedStyle(() => ({
    opacity: interpolate(scrollY.value, [heroH - insets.top - 64, heroH - insets.top - 24], [0, 1], clamp),
  }));
  const backdrop = useAnimatedStyle(() => ({
    opacity: fade.value * interpolate(p.value, [0, 1], [0, 1]) * interpolate(Math.max(dx.value, dy.value, 0), [0, 320], [1, 0.4], clamp),
  }));

  // ─── Gesti: scroll nativo + trascinamento per chiudere ───────────────────
  const native = Gesture.Native();
  const haptic = () => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
  const pan = Gesture.Pan()
    .enabled(open)
    .activeOffsetX(14)
    .activeOffsetY(14)
    .failOffsetX(-14)
    .simultaneousWithExternalGesture(native)
    .onStart(() => {
      dragBase.value = 0;
    })
    .onUpdate((e) => {
      const horizontal = e.translationX > Math.abs(e.translationY);
      if (horizontal) {
        dx.value = Math.max(0, e.translationX);
        return;
      }
      // In verticale si chiude solo dall'inizio dello scroll; se il contenuto
      // era scorso, il trascinamento conta da quando arriva in cima.
      if (scrollY.value > 0.5 && dy.value === 0) {
        dragBase.value = e.translationY;
        return;
      }
      dy.value = Math.max(0, e.translationY - dragBase.value);
    })
    .onEnd((e) => {
      const dist = Math.max(dx.value, dy.value);
      const v = Math.max(e.velocityX, dy.value > 0 ? e.velocityY : 0);
      if (dist > DISMISS_DIST || (dist > 30 && v > DISMISS_VELOCITY)) {
        runOnJS(haptic)();
        runOnJS(close)();
      } else {
        dx.value = withTiming(0, V2_MOTION.zoomClose);
        dy.value = withTiming(0, V2_MOTION.zoomClose);
      }
    });

  return (
    <View style={StyleSheet.absoluteFill}>
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, s.backdrop, backdrop]} />
      <Animated.View pointerEvents="none" style={[s.frameShadow, frameShadow]} />
      <GestureDetector gesture={pan}>
        <Animated.View style={[s.frame, frame]}>
          <GestureDetector gesture={native}>
            <Animated.ScrollView
              ref={scrollRef}
              scrollEventThrottle={16}
              scrollEnabled={open}
              bounces={false}
              showsVerticalScrollIndicator={false}
              contentContainerStyle={{ paddingBottom: insets.bottom + 32 }}
            >
              <Animated.View style={[s.hero, heroBox]}>
                <Animated.View style={[{ position: 'absolute', width: W, height: heroH }, art]}>{hero}</Animated.View>
              </Animated.View>
              <View style={{ width: W }}>
                <Animated.View pointerEvents="none" style={[s.cardText, { width: cardW }, cardText]}>
                  {cardFooter}
                </Animated.View>
                <Animated.View style={body}>{children}</Animated.View>
              </View>
            </Animated.ScrollView>
          </GestureDetector>
          <Animated.View pointerEvents="none" style={[s.statusBar, { height: insets.top }, statusBar]} />
          <Animated.View style={[s.close, { top: insets.top + 8 }, chrome]}>
            <IconButton icon="close" onImage onPress={close} label="Chiudi" />
          </Animated.View>
        </Animated.View>
      </GestureDetector>
    </View>
  );
}

const s = StyleSheet.create({
  backdrop: { backgroundColor: 'rgba(0,0,0,0.18)' },
  frame: { position: 'absolute', overflow: 'hidden', backgroundColor: V2.bg },
  frameShadow: { position: 'absolute', borderRadius: V2_RADIUS, backgroundColor: V2.bg, ...V2_SHADOW.card },
  hero: { overflow: 'hidden', backgroundColor: V2.fill },
  cardText: { position: 'absolute', top: 0, left: 0 },
  close: { position: 'absolute', right: 16 },
  statusBar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    backgroundColor: V2.bg,
    borderBottomWidth: 0.5,
    borderBottomColor: V2.line,
  },
});
