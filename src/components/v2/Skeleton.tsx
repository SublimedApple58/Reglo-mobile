import React, { useEffect } from 'react';
import { StyleProp, View, ViewStyle } from 'react-native';
import Animated, { ReduceMotion, useAnimatedStyle, useSharedValue, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import { V2 } from '../../theme/v2';

/**
 * Skeleton v2 con la FORMA VERA del contenuto: blocchi `Bone` grigi tenui dentro
 * un `SkeletonPulse` che respira lentamente in opacità (nessuno spinner, nessun
 * luccichio che corre). All'arrivo dei dati: dissolvenza di 200 ms.
 */
export function SkeletonPulse({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  const o = useSharedValue(1);
  useEffect(() => {
    const t = { duration: 700, reduceMotion: ReduceMotion.Never };
    o.value = withRepeat(withSequence(withTiming(0.55, t), withTiming(1, t)), -1, false, undefined, ReduceMotion.Never);
  }, [o]);
  const a = useAnimatedStyle(() => ({ opacity: o.value }));
  return <Animated.View style={[style, a]}>{children}</Animated.View>;
}

export function Bone({ w, h, r = 8, style }: { w: number | `${number}%`; h: number | `${number}%`; r?: number; style?: StyleProp<ViewStyle> }) {
  return <View style={[{ width: w, height: h, borderRadius: r, backgroundColor: V2.fill }, style]} />;
}

/*
 * Forme pronte per `CascadeItem bones={…}` (piano 013, principio di Tiziano 16/12/2026): ricalcano le misure dei
 * componenti veri, così gli ossi cadono alle stesse quote del contenuto e la dissolvenza non sposta niente.
 * Il respiro e la dissolvenza li dà la `Cascade` (una sola per schermata): qui solo forme ferme.
 */

/** Una riga di testo: alta quanto la riga vera (`line`), l'osso al centro alto `h`. */
export function SkText({ w, line, h, style }: { w: number | `${number}%`; line: number; h: number; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[{ height: line, justifyContent: 'center' }, style]}>
      <Bone w={w} h={h} r={Math.min(6, h / 2)} />
    </View>
  );
}

/** Titolo di sezione 18/24 (`V2_TYPE.sectionTitle`). */
export function SkSectionTitle({ w = 232, style }: { w?: number | `${number}%`; style?: StyleProp<ViewStyle> }) {
  return <SkText w={w} line={24} h={16} style={style} />;
}

/** Volti tondi col nome sotto (striscia «Guidano con te»): volto `size`, 14 sopra, nome a 8 (riga 19). */
export function SkFaces({ n, size = 58, gap = 16 }: { n: number; size?: number; gap?: number }) {
  return (
    <View style={{ flexDirection: 'row', gap, paddingTop: 14, paddingBottom: 4 }}>
      {Array.from({ length: n }, (_, i) => (
        <View key={i} style={{ width: Math.max(64, size), alignItems: 'center' }}>
          <Bone w={size} h={size} r={size / 2} />
          <Bone w={40} h={11} r={5} style={{ marginTop: 12 }} />
        </View>
      ))}
    </View>
  );
}

const ROW_WIDTHS = ['48%', '56%', '40%', '52%', '44%', '58%'] as const;

/**
 * Riga di lista alta 76 con davanti un volto tondo (`avatar`, 48) o un riquadro (`thumb`, 64 raggio 12, come
 * `RowCard`) e due righe di testo. `i` sceglie la larghezza del nome (varia un po' fra le righe).
 */
export function SkRow({ i = 0, avatar = 48, thumb, lines = 2 }: { i?: number; avatar?: number; thumb?: number; lines?: 1 | 2 }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16, minHeight: 76 }}>
      {thumb ? <Bone w={thumb} h={thumb} r={12} /> : avatar ? <Bone w={avatar} h={avatar} r={avatar / 2} /> : null}
      <View style={{ flex: 1, gap: 8 }}>
        <Bone w={ROW_WIDTHS[i % ROW_WIDTHS.length]} h={15} r={6} />
        {lines === 2 ? <Bone w="62%" h={12} r={6} /> : null}
      </View>
    </View>
  );
}

/** `n` righe `SkRow` una sotto l'altra (lista che non c'è ancora). */
export function SkRows({ n = 6, avatar, thumb, lines }: { n?: number; avatar?: number; thumb?: number; lines?: 1 | 2 }) {
  return (
    <View>
      {Array.from({ length: n }, (_, i) => (
        <SkRow key={i} i={i} avatar={avatar} thumb={thumb} lines={lines} />
      ))}
    </View>
  );
}

/** Una card intera (in evidenza, mappa, copertina): un osso solo alto `h`. */
export function SkCard({ h, r = 20, style }: { h: number | `${number}%`; r?: number; style?: StyleProp<ViewStyle> }) {
  return <Bone w="100%" h={h} r={r} style={style} />;
}
