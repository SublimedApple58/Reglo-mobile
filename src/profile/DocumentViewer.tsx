import React, { useCallback, useMemo, useState } from 'react';
import { NativeScrollEvent, NativeSyntheticEvent, Platform, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import { Link, useLocalSearchParams, usePreventZoomTransitionDismissal, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Gesture, GestureDetector, ScrollView } from 'react-native-gesture-handler';
import Animated, {
  ReduceMotion,
  SharedValue,
  interpolate,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { FadeImage } from '../components/FadeImage';
import { useMyProfileData } from '../hooks/queries/useMyProfileData';
import { useTabBarCover } from '../components/sheetPresence';
import type { ProfileDoc, ProfileDocPage } from './profileDocs';
import { V2_FONT } from '../theme/fonts';

/** iOS: si arriva con lo zoom nativo dalla miniatura (push); Android: dissolvenza (`transparentModal`). */
const ZOOM = Platform.OS === 'ios';

const MAX_SCALE = 4;
const DOUBLE_TAP_SCALE = 2.5;
/** Oltre questa discesa (o questa velocità) il visore si chiude. */
const CLOSE_DRAG = 120;
const CLOSE_VELOCITY = 900;
const SPRING = { damping: 22, stiffness: 240, reduceMotion: ReduceMotion.Never } as const;

/**
 * REG-966 fase 3 — il visore a tutto schermo di un documento (anteprima 13).
 * Fondo nero, titolo al centro e X in alto; sotto i pallini Fronte/Retro e la
 * riga col numero e la scadenza. Si scorre tra le facce, si ingrandisce con
 * due dita o con un doppio tocco, si chiude con la X o trascinando giù.
 *
 * Legge dalla stessa cache del Profilo (`useMyProfileData`): niente attese
 * all'apertura. Solo Gesture Handler + Reanimated, nessun modulo nativo nuovo.
 *
 * Piano 004 fase 2: su iOS ci si arriva con lo ZOOM nativo dalla miniatura
 * (`Link.AppleZoomTarget` su tutto il visore) e si torna nella miniatura. Il
 * trascinamento di sistema è spento (`usePreventZoomTransitionDismissal`):
 * pizzico, scorrimento fra le facce e il nostro «trascina giù» non litigano.
 */
export function DocumentViewer() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const { doc: key } = useLocalSearchParams<{ doc?: string }>();
  const { docs, retryImages } = useMyProfileData();
  const doc = useMemo<ProfileDoc | null>(() => docs.find((d) => d.key === key) ?? null, [docs, key]);
  const pages = doc?.pages ?? [];

  const [index, setIndex] = useState(0);
  const [zoomed, setZoomed] = useState(false);
  const dragY = useSharedValue(0);

  // Lo zoom di sistema non chiude col trascinamento: lo fa il nostro gesto (che poi fa `back`, e lo zoom torna indietro).
  // Push dello stack: la tab bar si toglie finché il visore è aperto (come la mappa grande della guida).
  useTabBarCover(ZOOM);
  usePreventZoomTransitionDismissal(ZOOM ? { unstable_dismissalBoundsRect: { maxX: 1, maxY: 1 } } : undefined);

  const close = useCallback(() => {
    if (router.canGoBack()) router.back();
  }, [router]);

  const onScrollEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const next = Math.round(e.nativeEvent.contentOffset.x / width);
    if (next !== index) setIndex(next);
  };

  const backdrop = useAnimatedStyle(() => ({
    opacity: interpolate(Math.abs(dragY.value), [0, 400], [1, 0.25], 'clamp'),
  }));
  const chrome = useAnimatedStyle(() => ({
    opacity: interpolate(Math.abs(dragY.value), [0, 80], [1, 0], 'clamp'),
  }));

  const page: ProfileDocPage | undefined = pages[index];
  const caption = page?.label || (doc?.look === 'signature' ? doc.subtitle : '');

  const pagesView = (
    <ScrollView
      horizontal
      pagingEnabled
      scrollEnabled={!zoomed && pages.length > 1}
      showsHorizontalScrollIndicator={false}
      onMomentumScrollEnd={onScrollEnd}
      bounces={false}
    >
      {pages.map((p, i) => (
        <ZoomablePage
          key={`${p.url.split('?')[0]}-${i}`}
          page={p}
          signature={doc?.look === 'signature'}
          width={width}
          height={height}
          dragY={dragY}
          onZoom={setZoomed}
          onClose={close}
          onError={retryImages}
        />
      ))}
    </ScrollView>
  );

  return (
    <View style={[s.root, ZOOM && s.rootPush]} testID="document-viewer">
      <StatusBar style="light" />
      <Animated.View style={[StyleSheet.absoluteFill, s.black, backdrop]} />

      {/* Lo zoom arriva sulle pagine, con la misura esplicita: avvolgere la radice
          `flex: 1` lasciava il bersaglio nativo senza misura e il visore restava nero. */}
      {ZOOM ? (
        <Link.AppleZoomTarget>
          <View collapsable={false} style={{ width, height }}>
            {pagesView}
          </View>
        </Link.AppleZoomTarget>
      ) : (
        pagesView
      )}

      <Animated.View style={[s.header, { top: insets.top + 6 }, chrome]} pointerEvents="box-none">
        <Text style={s.title} numberOfLines={1}>
          {doc?.title ?? ''}
        </Text>
        <Pressable
          onPress={close}
          hitSlop={10}
          style={({ pressed }) => [s.close, pressed && s.closePressed]}
          accessibilityRole="button"
          accessibilityLabel="Chiudi"
          testID="document-viewer-close"
        >
          <Ionicons name="close" size={22} color="#FFFFFF" />
        </Pressable>
      </Animated.View>

      <Animated.View style={[s.footer, { bottom: Math.max(insets.bottom, 16) + 24 }, chrome]} pointerEvents="none">
        {pages.length > 1 ? (
          <View style={s.dots}>
            {pages.map((_, i) => (
              <View key={i} style={[s.dot, i === index && s.dotOn]} />
            ))}
          </View>
        ) : null}
        {caption ? <Text style={s.caption}>{caption}</Text> : null}
        {doc?.detail ? <Text style={s.detail}>{doc.detail}</Text> : null}
      </Animated.View>
    </View>
  );
}

function ZoomablePage({
  page,
  signature,
  width,
  height,
  dragY,
  onZoom,
  onClose,
  onError,
}: {
  page: ProfileDocPage;
  signature: boolean;
  width: number;
  height: number;
  dragY: SharedValue<number>;
  onZoom: (zoomed: boolean) => void;
  onClose: () => void;
  onError: () => void;
}) {
  const [zoomed, setZoomedLocal] = useState(false);
  const scale = useSharedValue(1);
  const savedScale = useSharedValue(1);
  const tx = useSharedValue(0);
  const ty = useSharedValue(0);
  const savedTx = useSharedValue(0);
  const savedTy = useSharedValue(0);

  const report = useCallback(
    (z: boolean) => {
      setZoomedLocal(z);
      onZoom(z);
    },
    [onZoom],
  );

  const gesture = useMemo(() => {
    const clampTo = (s: number) => {
      'worklet';
      const maxX = (width * (s - 1)) / 2;
      const maxY = (height * (s - 1)) / 2;
      return {
        x: Math.min(maxX, Math.max(-maxX, tx.value)),
        y: Math.min(maxY, Math.max(-maxY, ty.value)),
      };
    };

    const reset = () => {
      'worklet';
      scale.value = withSpring(1, SPRING);
      tx.value = withSpring(0, SPRING);
      ty.value = withSpring(0, SPRING);
      savedScale.value = 1;
      savedTx.value = 0;
      savedTy.value = 0;
      runOnJS(report)(false);
    };

    const pinch = Gesture.Pinch()
      .onUpdate((e) => {
        scale.value = Math.min(MAX_SCALE, Math.max(0.8, savedScale.value * e.scale));
      })
      .onEnd(() => {
        if (scale.value <= 1.02) {
          reset();
          return;
        }
        savedScale.value = scale.value;
        const c = clampTo(scale.value);
        tx.value = withSpring(c.x, SPRING);
        ty.value = withSpring(c.y, SPRING);
        savedTx.value = c.x;
        savedTy.value = c.y;
        runOnJS(report)(true);
      });

    const doubleTap = Gesture.Tap()
      .numberOfTaps(2)
      .maxDuration(300)
      .onEnd((e) => {
        if (savedScale.value > 1.02) {
          reset();
          return;
        }
        const s = DOUBLE_TAP_SCALE;
        const maxX = (width * (s - 1)) / 2;
        const maxY = (height * (s - 1)) / 2;
        const x = Math.min(maxX, Math.max(-maxX, (width / 2 - e.x) * (s - 1)));
        const y = Math.min(maxY, Math.max(-maxY, (height / 2 - e.y) * (s - 1)));
        scale.value = withSpring(s, SPRING);
        tx.value = withSpring(x, SPRING);
        ty.value = withSpring(y, SPRING);
        savedScale.value = s;
        savedTx.value = x;
        savedTy.value = y;
        runOnJS(report)(true);
      });

    // Ingrandito: il dito sposta l'immagine.
    const move = Gesture.Pan()
      .enabled(zoomed)
      .averageTouches(true)
      .onUpdate((e) => {
        tx.value = savedTx.value + e.translationX;
        ty.value = savedTy.value + e.translationY;
      })
      .onEnd(() => {
        const c = clampTo(scale.value);
        tx.value = withSpring(c.x, SPRING);
        ty.value = withSpring(c.y, SPRING);
        savedTx.value = c.x;
        savedTy.value = c.y;
      });

    // Non ingrandito: solo in verticale (l'orizzontale resta allo scorrimento tra le facce).
    const dismiss = Gesture.Pan()
      .enabled(!zoomed)
      .activeOffsetY([-12, 12])
      .failOffsetX([-16, 16])
      .onUpdate((e) => {
        dragY.value = e.translationY;
      })
      .onEnd((e) => {
        if (Math.abs(e.translationY) > CLOSE_DRAG || Math.abs(e.velocityY) > CLOSE_VELOCITY) {
          runOnJS(onClose)();
          return;
        }
        dragY.value = withSpring(0, SPRING);
      });

    return Gesture.Simultaneous(pinch, Gesture.Exclusive(doubleTap, move, dismiss));
  }, [zoomed, width, height, scale, savedScale, tx, ty, savedTx, savedTy, dragY, report, onClose]);

  const imageStyle = useAnimatedStyle(() => ({
    transform: [
      { translateY: dragY.value },
      { translateX: tx.value },
      { translateY: ty.value },
      { scale: scale.value },
    ],
  }));

  return (
    <GestureDetector gesture={gesture}>
      <View style={{ width, height }} collapsable={false}>
        <Animated.View style={[s.page, imageStyle]}>
          {signature ? (
            <View style={[s.signatureBox, { width: width - 48 }]}>
              <FadeImage source={{ uri: page.url }} style={s.fill} resizeMode="contain" skeleton={false} private onError={onError} />
            </View>
          ) : (
            <FadeImage
              source={{ uri: page.url }}
              style={{ width, height }}
              resizeMode="contain"
              skeleton={false}
              private
              onError={onError}
            />
          )}
        </Animated.View>
      </View>
    </GestureDetector>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: 'transparent' },
  rootPush: { backgroundColor: '#000000' },
  black: { backgroundColor: '#000000' },
  page: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  fill: { width: '100%', height: '100%' },
  signatureBox: { aspectRatio: 2, backgroundColor: '#FFFFFF', borderRadius: 6, overflow: 'hidden' },
  header: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 56,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { fontFamily: V2_FONT.semibold, fontSize: 16, color: '#FFFFFF', maxWidth: '64%', textAlign: 'center' },
  close: {
    position: 'absolute',
    right: 16,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  closePressed: { opacity: 0.6 },
  footer: { position: 'absolute', left: 24, right: 24, alignItems: 'center' },
  dots: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  dot: { width: 7, height: 7, borderRadius: 3.5, backgroundColor: 'rgba(255,255,255,0.35)' },
  dotOn: { backgroundColor: '#FFFFFF' },
  caption: { fontFamily: V2_FONT.semibold, fontSize: 14, color: '#FFFFFF' },
  detail: { fontFamily: V2_FONT.regular, fontSize: 13, color: 'rgba(255,255,255,0.6)', marginTop: 4, textAlign: 'center' },
});
