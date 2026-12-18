import React, { useCallback, useEffect, useRef } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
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
  /** Aria fra i bersagli da 44 (sovrascrive quella di default; Road, tavola 7c: 2 → passo 46). */
  gap?: number;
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
// Stelle NERE come Airbnb (Tiziano; piano 020 fase 7c, 18/12/2026: erano lime
// col bordo verde). Piena = nero morbido, vuota = solo il contorno nero,
// l'ultimo voto = grigio chiaro col contorno nero. Di notte gli stessi in chiaro.
const STAR_COLOR = V2.ink;
const STAR_EDGE = V2.ink;
/** L'ultimo voto, chiaro, sotto il pieno. */
const STAR_GHOST = V2.lineStrong;
const STAR_EMPTY_COLOR = V2.ink;
const STAR_NIGHT = '#F2F2F2';
const STAR_GHOST_NIGHT = 'rgba(242,242,242,0.24)';
const STAR_COLOR_GOLD = '#FACC15';
const STAR_EMPTY_COLOR_GOLD = '#E7E7EC';
/** R2: oro tenue dell'ultimo voto (stesso valore del web). */
const STAR_GHOST_GOLD = 'rgba(250,204,21,0.34)';

/** Ritardo fra una stella e l'altra quando il voto si accende "a cascata".
 *  12ms: si legge come una cascata, non come un'attesa — su 5 stelle l'ultima
 *  parte dopo 48ms invece di 104. */
/** Dissolvenza del pieno: tutte le stelle insieme (Airbnb: un fotogramma). */
const STAR_FADE_MS = 100;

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
 * Una stella. Il pieno è un secondo glifo sovrapposto a quello vuoto e si
 * accende in dissolvenza (100 ms). Piano 011 (video di Airbnb misurato il
 * 16/12/2026): le stelle di Airbnb si riempiono TUTTE insieme in un fotogramma,
 * senza cascata, senza scala e senza rimpicciolirsi al tocco; qui lo stesso,
 * con la dissolvenza minima della regola «niente compare di botto» (§4).
 */
const Star = ({ index, filled, ghosted = false, size, filledColor, emptyColor, ghostColor, edgeColor, onPress }: StarProps) => {
  const fill = useSharedValue(filled ? 1 : 0);
  const wasFilled = useRef(filled);

  useEffect(() => {
    if (filled === wasFilled.current) return;
    wasFilled.current = filled;
    if (filled) {
      fill.value = withTiming(1, { duration: STAR_FADE_MS, easing: Easing.out(Easing.quad), reduceMotion: ReduceMotion.Never });
    } else {
      fill.value = withTiming(0, { duration: STAR_FADE_MS, reduceMotion: ReduceMotion.Never });
    }
  }, [filled, fill]);

  const fillStyle = useAnimatedStyle(() => ({ opacity: fill.value }));

  const glyph = (
    <View>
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
    </View>
  );

  if (!onPress) return <View style={styles.staticTarget}>{glyph}</View>;

  return (
    <Pressable
      onPress={onPress}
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
  gap: gapProp,
  readOnly = false,
  total = 5,
  tone = 'navy',
  ghost = null,
}: StarRatingProps) => {
  // Ricca 7: nei fogli di Road di notte le stelle sono chiare sul fondo scuro.
  const night = useSheetNight();
  const filledColor = tone === 'gold' ? STAR_COLOR_GOLD : night ? STAR_NIGHT : STAR_COLOR;
  const emptyColor = tone === 'gold' ? STAR_EMPTY_COLOR_GOLD : night ? STAR_NIGHT : STAR_EMPTY_COLOR;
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
  const gap = gapProp ?? (size >= 30 ? Math.round(size * 0.35) : 0);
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
          ghostColor={tone === 'gold' ? STAR_GHOST_GOLD : night ? STAR_GHOST_NIGHT : STAR_GHOST}
          edgeColor={tone === 'gold' ? undefined : night ? STAR_NIGHT : STAR_EDGE}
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
