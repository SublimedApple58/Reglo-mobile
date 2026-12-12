import React from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import { Link } from 'expo-router';
import { PressableScale } from '../PressableScale';
import { zoomCardStyles as s } from './cardStyles';
import type { ZoomCardProps } from './types';
import { ZoomHero } from './ZoomHero';
import { listReveal, useZoomGeometry } from './zoomState';

/**
 * Card che si apre con lo zoom — iOS: transizione NATIVA di iOS 18
 * (`Link.AppleZoom` di expo-router 55). La card intera diventa la copertina
 * del dettaglio (`Link.AppleZoomTarget` in `ZoomDetail.ios.tsx`); si torna coi
 * gesti di sistema: trascinando giù, dal bordo, col pizzico, o con la X.
 */
export const ZoomCard = React.memo(function ZoomCard({ href, hero, footer, onPressIn, accessibilityLabel, style, testID }: ZoomCardProps) {
  const { cardW, imgH } = useZoomGeometry();
  const reveal = useAnimatedStyle(() => ({ opacity: listReveal.value }));
  return (
    <View style={style}>
      <Link href={href} asChild>
        <Link.AppleZoom>
          <PressableScale onPressIn={onPressIn} accessibilityRole="button" accessibilityLabel={accessibilityLabel} testID={testID}>
            <Animated.View style={[s.card, reveal]}>
              <View style={s.clip}>
                <ZoomHero w={cardW} h={imgH}>
                  {hero}
                </ZoomHero>
                {footer}
              </View>
            </Animated.View>
          </PressableScale>
        </Link.AppleZoom>
      </Link>
    </View>
  );
});
