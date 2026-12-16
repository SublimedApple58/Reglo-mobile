import React, { useCallback, useEffect, useRef } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
  ReduceMotion,
} from 'react-native-reanimated';

import { ImpactFeedbackStyle, impactAsync } from '../utils/haptics';
import { useSheetNight } from '../theme/night';
import { V2 } from '../theme/v2';

type StarRatingProps = {
  value: number | null;
  onChange?: (rating: number) => void;
  size?: number;
  readOnly?: boolean;
  /**
   * Quante stelline mostrare. Default 5 (valutazione complessiva della guida).
   * Le voci del pagellino usano la scala scelta dall'autoscuola (3 o 5).
   */
  total?: number;
  /**
   * Colore delle stelline piene. Il default resta navy (design system mono-navy).
   * "gold" è usato SOLO dal pagellino (REG-443): scelta esplicita di prodotto
   * per tenerlo identico al web, dove le stelline sono gialle.
   */
  tone?: 'navy' | 'gold';
  /**
   * Road novembre R2: l'ultimo voto dell'allievo (il suo «livello»), disegnato
   * in oro tenue finché in questa guida non si vota (variante B di Tiziano).
   * Solo aspetto: non è un valore e non arriva a `onChange`.
   */
  ghost?: number | null;
};

// Brand palette monocromatica navy: resta il default ovunque. UNICA eccezione,
// voluta, il pagellino di valutazione (REG-443), che deve essere identico al
// web — vedi docs/features/evaluation-sheet.md.
// Lime (Tiziano 13/12/2026): la stella piena è lime con il bordo verde scuro
// (`V2.onBrand`): il lime da solo sul bianco non si legge (1,3:1). Vuota = solo
// il contorno verde scuro; l'ultimo voto = lime chiaro col contorno.
const STAR_COLOR = V2.brand;
const STAR_EDGE = V2.onBrand;
/** L'ultimo voto, chiaro, sotto il pieno. */
const STAR_GHOST = V2.brandSoft;
const STAR_EMPTY_COLOR = V2.onBrand;
const STAR_COLOR_GOLD = '#FACC15';
const STAR_EMPTY_COLOR_GOLD = '#E7E7EC';
/** R2: oro tenue dell'ultimo voto (stesso valore del web). */
const STAR_GHOST_GOLD = 'rgba(250,204,21,0.34)';

/** Ritardo fra una stella e l'altra quando il voto si accende "a cascata".
 *  12ms: si legge come una cascata, non come un'attesa — su 5 stelle l'ultima
 *  parte dopo 48ms invece di 104. */
const CASCADE_MS = 12;

type StarProps = {
  index: number;
  filled: boolean;
  /** R2: stella dell'ultimo voto (oro tenue sotto il pieno). */
  ghosted?: boolean;
  size: number;
  filledColor: string;
  emptyColor: string;
  ghostColor: string;
  /** Contorno sopra il pieno e sull'ultimo voto (lime: verde scuro). */
  edgeColor?: string;
  onPress?: () => void;
};

/**
 * Una stella. Il pieno è un secondo glifo sovrapposto a quello vuoto: si accende
 * in opacità + scala invece di cambiare colore di colpo, e la riga si riempie
 * a cascata da sinistra, così il voto si "vede scorrere" invece di apparire.
 */
const Star = ({ index, filled, ghosted = false, size, filledColor, emptyColor, ghostColor, edgeColor, onPress }: StarProps) => {
  const scale = useSharedValue(1);
  const fill = useSharedValue(filled ? 1 : 0);
  const wasFilled = useRef(filled);

  useEffect(() => {
    if (filled === wasFilled.current) return;
    wasFilled.current = filled;
    if (filled) {
      const delay = index * CASCADE_MS;
      // Niente overshoot né molle (regola v2): la stella si accende in
      // dissolvenza e la scala del pieno va da 0,8 a 1, morbida.
      fill.value = withDelay(delay, withTiming(1, { duration: 200, easing: Easing.bezier(0.25, 0.1, 0.25, 1), reduceMotion: ReduceMotion.Never }));
    } else {
      // Spegnersi è un gesto minore: niente molla, solo una dissolvenza.
      fill.value = withTiming(0, { duration: 200, reduceMotion: ReduceMotion.Never });
    }
  }, [filled, index, fill, scale]);

  const wrapStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  const fillStyle = useAnimatedStyle(() => ({
    opacity: fill.value,
    transform: [{ scale: 0.8 + fill.value * 0.2 }],
  }));

  const glyph = (
    <Animated.View style={wrapStyle}>
      <Ionicons name={ghosted ? 'star' : 'star-outline'} size={size} color={ghosted ? ghostColor : emptyColor} />
      {ghosted && edgeColor ? (
        <View style={styles.fillLayer}>
          <Ionicons name="star-outline" size={size} color={edgeColor} />
        </View>
      ) : null}
      <Animated.View style={[styles.fillLayer, fillStyle]}>
        <Ionicons name="star" size={size} color={filledColor} />
        {edgeColor ? (
          <View style={styles.fillLayer}>
            <Ionicons name="star-outline" size={size} color={edgeColor} />
          </View>
        ) : null}
      </Animated.View>
    </Animated.View>
  );

  if (!onPress) return <View style={styles.staticTarget}>{glyph}</View>;

  return (
    <Pressable
      onPress={onPress}
      onPressIn={() => {
        scale.value = withTiming(0.86, { duration: 90, easing: Easing.out(Easing.quad), reduceMotion: ReduceMotion.Never });
      }}
      onPressOut={() => {
        scale.value = withTiming(1, { duration: 200, easing: Easing.bezier(0.25, 0.1, 0.25, 1), reduceMotion: ReduceMotion.Never });
      }}
      hitSlop={{ top: 8, bottom: 8, left: 4, right: 4 }}
      style={styles.touchTarget}
    >
      {glyph}
    </Pressable>
  );
};

export const StarRating = ({
  value,
  onChange,
  size = 24,
  readOnly = false,
  total = 5,
  tone = 'navy',
  ghost = null,
}: StarRatingProps) => {
  const filledColor = tone === 'gold' ? STAR_COLOR_GOLD : STAR_COLOR;
  // Ricca 7: nei fogli di Road di notte la stella vuota è un grigio chiaro tenue.
  const night = useSheetNight();
  const emptyColor = night ? 'rgba(242,242,242,0.24)' : tone === 'gold' ? STAR_EMPTY_COLOR_GOLD : STAR_EMPTY_COLOR;
  const stars = Array.from({ length: Math.max(1, total) }, (_, i) => i + 1);
  const currentValue = value ?? 0;
  const interactive = !readOnly && !!onChange;

  const handlePress = useCallback(
    (star: number) => {
      // Stesso tocco del resto dell'app (impactAsync Light sulle azioni):
      // il voto si sente, non solo si vede.
      void impactAsync(ImpactFeedbackStyle.Light).catch(() => {});
      onChange?.(star === currentValue ? 0 : star);
    },
    [currentValue, onChange],
  );

  // Stelle grandi (inserimento del voto): aria fra una e l'altra come Airbnb (38 pt a passo 67).
  const gap = size >= 30 ? Math.round(size * 0.35) : 0;
  return (
    <View style={[styles.container, gap ? { gap } : null]}>
      {stars.map((star) => (
        <Star
          key={star}
          index={star - 1}
          filled={star <= currentValue}
          ghosted={currentValue === 0 && !!ghost && star <= ghost}
          size={size}
          filledColor={filledColor}
          emptyColor={emptyColor}
          ghostColor={tone === 'gold' ? STAR_GHOST_GOLD : STAR_GHOST}
          edgeColor={tone === 'gold' || night ? undefined : STAR_EDGE}
          onPress={interactive ? () => handlePress(star) : undefined}
        />
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  touchTarget: {
    minWidth: 44,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  staticTarget: {
    paddingHorizontal: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fillLayer: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
