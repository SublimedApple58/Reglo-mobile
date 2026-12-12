import React, { useEffect, useRef } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import { useRouter } from 'expo-router';
import { PressableScale } from '../PressableScale';
import { PhotoLabel } from '../PhotoLabel';
import { zoomCardStyles as s } from './cardStyles';
import type { ZoomCardProps } from './types';
import { ZoomHero } from './ZoomHero';
import { hiddenId, listReveal, Rect, useZoomGeometry, zoomCards, zoomOrigin } from './zoomState';

/**
 * Card piatta che si apre con lo zoom — ANDROID (e ripiego): lo zoom lo fa
 * `ZoomDetail` con Reanimated partendo dal rettangolo della FOTO misurato qui
 * al tocco (il testo resta in lista). Durante lo zoom si nasconde solo la foto.
 * Su iOS vale `ZoomCard.ios.tsx` (zoom nativo di sistema).
 */
export const ZoomCard = React.memo(function ZoomCard({ id, href, hero, footer, accessibilityLabel, label, size, style, testID }: ZoomCardProps) {
  const router = useRouter();
  const ref = useRef<View>(null);
  const geo = useZoomGeometry();
  const cardW = size?.w ?? geo.cardW;
  const imgH = size?.h ?? geo.imgH;
  const list = useAnimatedStyle(() => ({ opacity: listReveal.value }));
  const hide = useAnimatedStyle(() => ({ opacity: hiddenId.value === id ? 0 : 1 }));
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
    <Animated.View style={[style, size && { width: cardW }, list]}>
      <PressableScale onPress={open} accessibilityRole="button" accessibilityLabel={accessibilityLabel} testID={testID}>
        <Animated.View ref={ref} collapsable={false} style={[s.photo, { width: cardW, height: imgH }, hide]}>
          <ZoomHero w={cardW} h={imgH}>
            {hero}
          </ZoomHero>
          {label ? <PhotoLabel label={label} maxWidth={cardW * 0.62} /> : null}
        </Animated.View>
        {footer}
      </PressableScale>
    </Animated.View>
  );
});
