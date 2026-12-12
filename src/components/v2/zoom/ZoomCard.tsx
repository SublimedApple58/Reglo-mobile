import React, { useEffect, useRef } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import { useRouter } from 'expo-router';
import { PressableScale } from '../PressableScale';
import { zoomCardStyles as s } from './cardStyles';
import type { ZoomCardProps } from './types';
import { ZoomHero } from './ZoomHero';
import { hiddenId, listReveal, Rect, useZoomGeometry, zoomCards, zoomOrigin } from './zoomState';

/**
 * Card che si apre con lo zoom — ANDROID (e ripiego): lo zoom lo fa
 * `ZoomDetail` con Reanimated partendo dal rettangolo misurato qui al tocco.
 * Su iOS vale `ZoomCard.ios.tsx` (zoom nativo di sistema).
 */
export const ZoomCard = React.memo(function ZoomCard({ id, href, hero, footer, onPressIn, accessibilityLabel, style, testID }: ZoomCardProps) {
  const router = useRouter();
  const ref = useRef<View>(null);
  const { cardW, imgH } = useZoomGeometry();
  const hide = useAnimatedStyle(() => ({ opacity: hiddenId.value === id ? 0 : listReveal.value }));
  // Si misura il contenitore che NON scala al tocco: la card premuta è al 98%
  // e il dettaglio partirebbe da un rettangolo un filo più piccolo.
  const measure = (cb: (r: Rect | null) => void) => {
    const node = ref.current;
    if (!node) return cb(null);
    node.measureInWindow((x, y, w, h) => cb({ x, y, w, h }));
  };
  const measureRef = useRef(measure);
  measureRef.current = measure;
  useEffect(() => zoomCards.register(id, (cb) => measureRef.current(cb)), [id]);
  const open = () =>
    measure((r) => {
      if (!r) return;
      zoomOrigin.set(r);
      router.push(href);
    });
  return (
    <View style={style}>
      <View ref={ref} collapsable={false}>
        <PressableScale onPressIn={onPressIn} onPress={open} accessibilityRole="button" accessibilityLabel={accessibilityLabel} testID={testID}>
          <Animated.View style={[s.card, hide]}>
            <View style={s.clip}>
              <ZoomHero w={cardW} h={imgH}>
                {hero}
              </ZoomHero>
              {footer}
            </View>
          </Animated.View>
        </PressableScale>
      </View>
    </View>
  );
});
