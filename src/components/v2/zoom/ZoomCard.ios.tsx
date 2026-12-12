import React from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import { Link } from 'expo-router';
import { PressableScale } from '../PressableScale';
import { PhotoLabel } from '../PhotoLabel';
import { zoomCardStyles as s } from './cardStyles';
import type { ZoomCardProps } from './types';
import { ZoomHero } from './ZoomHero';
import { listReveal, useZoomGeometry } from './zoomState';

/**
 * Card piatta che si apre con lo zoom — iOS: transizione NATIVA di iOS 18
 * (`Link.AppleZoom` di expo-router 55). La SORGENTE dello zoom è solo la foto
 * (figlia diretta di `Link.AppleZoom`, raggio 16 e ritaglio suoi): UIKit la
 * allarga nella copertina del dettaglio (`Link.AppleZoomTarget`) e al ritorno
 * la richiude su una vista che ha già gli angoli tondi. Il testo sta sotto,
 * fuori dallo zoom, e non si muove. Si torna coi gesti di sistema (trascinando
 * giù, dal bordo, col pizzico) o con la X.
 */
export const ZoomCard = React.memo(function ZoomCard({ href, hero, footer, accessibilityLabel, label, size, style, testID }: ZoomCardProps) {
  const geo = useZoomGeometry();
  const cardW = size?.w ?? geo.cardW;
  const imgH = size?.h ?? geo.imgH;
  const reveal = useAnimatedStyle(() => ({ opacity: listReveal.value }));
  return (
    <Animated.View style={[style, size && { width: cardW }, reveal]}>
      <Link href={href} asChild>
        <PressableScale accessibilityRole="button" accessibilityLabel={accessibilityLabel} testID={testID}>
          <Link.AppleZoom>
            {/* Il figlio di uno `Slot` di expo-router vuole uno stile solo, non un array. */}
            <View collapsable={false} style={StyleSheet.flatten([s.photo, { width: cardW, height: imgH }])}>
              <ZoomHero w={cardW} h={imgH}>
                {hero}
              </ZoomHero>
              {label ? <PhotoLabel label={label} maxWidth={cardW * 0.62} /> : null}
            </View>
          </Link.AppleZoom>
          {footer}
        </PressableScale>
      </Link>
    </Animated.View>
  );
});
