import React from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Extrapolation, interpolate, useAnimatedRef, useAnimatedStyle, useScrollViewOffset } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Link, useRouter } from 'expo-router';
import { V2 } from '../../../theme/v2';
import { IconButton } from '../IconButton';
import type { ZoomDetailProps } from './types';
import { useZoomGeometry } from './zoomState';

/**
 * Dettaglio che nasce dalla card — iOS: lo zoom è quello NATIVO di iOS 18
 * (`Link.AppleZoom` sulla card, qui `Link.AppleZoomTarget` sulla copertina).
 * La schermata è un push normale dello stack: si torna coi gesti di sistema
 * (trascinando giù, dal bordo sinistro, col pizzico) o con la X.
 */
export function ZoomDetail({ hero, children }: ZoomDetailProps) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { W, heroH } = useZoomGeometry();
  const scrollRef = useAnimatedRef<Animated.ScrollView>();
  const scrollY = useScrollViewOffset(scrollRef);
  // Quando la copertina passa sotto la barra di stato compare una fascia
  // bianca con la linea sottile: il testo non finisce sotto l'orologio.
  const statusBar = useAnimatedStyle(() => ({
    opacity: interpolate(scrollY.value, [heroH - insets.top - 64, heroH - insets.top - 24], [0, 1], Extrapolation.CLAMP),
  }));
  return (
    <View style={s.root}>
      <Animated.ScrollView
        ref={scrollRef}
        scrollEventThrottle={16}
        contentInsetAdjustmentBehavior="never"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: insets.bottom + 32 }}
      >
        <Link.AppleZoomTarget>
          <View style={StyleSheet.flatten([s.hero, { width: W, height: heroH }])}>{hero}</View>
        </Link.AppleZoomTarget>
        {children}
      </Animated.ScrollView>
      <Animated.View pointerEvents="none" style={[s.statusBar, { height: insets.top }, statusBar]} />
      <View style={[s.close, { top: insets.top + 8 }]}>
        <IconButton icon="close" onImage onPress={() => router.back()} label="Chiudi" />
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: V2.bg },
  hero: { overflow: 'hidden', backgroundColor: V2.fill },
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
