import React, { useEffect, useRef, useState } from 'react';
import { ImageProps, ImageSourcePropType, ImageStyle, StyleProp, StyleSheet, View } from 'react-native';
import { Image, ImageContentFit, ImageLoadEventData } from 'expo-image';
import Animated, {
  Easing,
  ReduceMotion,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { useCachedPhotoUri } from '../services/photoDiskCache';
import { V2, V2_MOTION } from '../theme/v2';

/** Dispari: finisce sul grigio pieno (opacità 1). */
const SKELETON_HALF_CYCLES = 5;

const FIT: Record<NonNullable<ImageProps['resizeMode']>, ImageContentFit> = {
  cover: 'cover',
  contain: 'contain',
  stretch: 'fill',
  repeat: 'cover',
  center: 'scale-down',
  none: 'none',
};

/** Stessa foto anche con firma diversa (URL R2 firmati, rinnovati ogni ora). */
const cacheKeyOf = (uri: string) => (/^https?:\/\//.test(uri) ? uri.split('?')[0] : undefined);

/**
 * Foto che non compare mai a scatto (giro Road, Tiziano 28/10; fase 4 «zero
 * spinner» del design system v2): **expo-image** con cache su memoria e disco
 * (`memory-disk`, chiave senza la firma dell'URL), sotto lo skeleton v2 come
 * placeholder; la foto entra in dissolvenza di 200 ms appena è decodificata.
 * Se arriva dalla memoria (già vista in questa sessione) è subito lì, senza
 * dissolvenza. Le foto profilo passano anche dalla cache su file di
 * `photoDiskCache` (svuotata all'uscita dall'account).
 *
 * `private` (documenti dell'allievo): niente copie su disco, solo memoria.
 * «Riduci movimento» non spegne la dissolvenza (regola fissa).
 */
export function FadeImage({
  source,
  style,
  resizeMode = 'cover',
  skeleton = true,
  private: isPrivate = false,
  onError,
  testID,
}: {
  source: ImageSourcePropType;
  style?: StyleProp<ImageStyle>;
  resizeMode?: ImageProps['resizeMode'];
  skeleton?: boolean;
  private?: boolean;
  onError?: () => void;
  testID?: string;
}) {
  const remote = typeof source === 'object' && source && 'uri' in source ? source.uri : undefined;
  // Foto remota → file locale se già salvato (cache su disco, `photoDiskCache`).
  const cached = useCachedPhotoUri(isPrivate ? undefined : remote);
  const uri = isPrivate ? remote : cached;
  const opacity = useSharedValue(0);
  const [shown, setShown] = useState(false);

  // Nuova foto nello stesso posto: si riparte dallo skeleton. Solo a un cambio
  // vero (non al mount): se la foto è già in memoria `onLoad` può arrivare
  // prima dell'effetto e l'azzeramento la lascerebbe invisibile.
  const prevUri = useRef(uri);
  useEffect(() => {
    if (prevUri.current === uri) return;
    prevUri.current = uri;
    opacity.value = 0;
    setShown(false);
  }, [uri, opacity]);

  const anim = useAnimatedStyle(() => ({ opacity: opacity.value }));
  const flat = StyleSheet.flatten(style) ?? {};
  const radius = typeof flat.borderRadius === 'number' ? flat.borderRadius : 0;

  const onLoad = (e: ImageLoadEventData) => {
    if (e.cacheType === 'memory') {
      opacity.value = 1;
      setShown(true);
      return;
    }
    opacity.value = withTiming(1, V2_MOTION.fade, (done) => {
      if (done) runOnJS(setShown)(true);
    });
  };

  return (
    <View style={[style as object, s.wrap]} testID={testID}>
      {skeleton && !shown ? <SkeletonFill radius={radius} /> : null}
      {remote && !uri ? null : (
        <Animated.View style={[StyleSheet.absoluteFill, anim]}>
          <Image
            source={uri ? { uri, cacheKey: cacheKeyOf(remote ?? uri) } : source}
            cachePolicy={isPrivate ? 'memory' : 'memory-disk'}
            contentFit={FIT[resizeMode] ?? 'cover'}
            style={[StyleSheet.absoluteFill, { borderRadius: radius }]}
            onLoad={onLoad}
            onError={onError}
            accessibilityIgnoresInvertColors
          />
        </Animated.View>
      )}
    </View>
  );
}

/**
 * Skeleton v2 sobrio (fase 4): grigio tenue `V2.fill` che respira piano, riempie
 * il posto della foto. Respira al massimo ~4 s (5 mezzi cicli) e poi resta
 * fermo: mai un'animazione infinita per ogni volto in attesa (fluidità 29/10).
 */
export function SkeletonFill({ radius = 0 }: { radius?: number }) {
  const pulse = useSharedValue(0.55);
  useEffect(() => {
    pulse.value = withRepeat(
      withTiming(1, {
        duration: 760,
        easing: Easing.inOut(Easing.quad),
        reduceMotion: ReduceMotion.Never,
      }),
      SKELETON_HALF_CYCLES,
      true,
      undefined,
      ReduceMotion.Never,
    );
  }, [pulse]);
  const anim = useAnimatedStyle(() => ({ opacity: pulse.value }));
  return <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, s.skeleton, { borderRadius: radius }, anim]} />;
}

const s = StyleSheet.create({
  wrap: { overflow: 'hidden' },
  skeleton: { backgroundColor: V2.fill },
});
