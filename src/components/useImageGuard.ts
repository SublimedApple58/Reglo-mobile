import { useCallback, useState } from 'react';
import { Image, Platform, type ImageLoadEventData, type ImageSourcePropType, type NativeSyntheticEvent } from 'react-native';

/** Quante volte al massimo si rimonta la stessa immagine. */
const MAX_REMOUNTS = 2;
/** Scarto ammesso fra le proporzioni attese e quelle arrivate. */
const TOLERANCE = 0.1;

/**
 * Rete di sicurezza contro le «immagini scambiate» su iOS
 * (docs/features/immagini-scambiate.md).
 *
 * React Native riusa le viste native delle immagini. Se una vista viene
 * riusata mentre l'immagine di prima è ancora in arrivo, quella può finirci
 * sopra in ritardo: a schermo compare l'immagine di un'altra schermata. Quando
 * succede, alla vista nuova arriva un `onLoad` con le misure dell'immagine
 * sbagliata. Qui lo si riconosce dalle proporzioni (attese: quelle del file
 * impacchettato) e si rimonta l'immagine con una `key` nuova, così la vista
 * nativa riparte dal file giusto.
 *
 * Vale solo per le immagini impacchettate (`require`), di cui si conoscono le
 * misure. Uso: `<Image key={guard.key} onLoad={guard.onLoad} … />`.
 */
export function useImageGuard(source: ImageSourcePropType, onLoad?: () => void) {
  const [remounts, setRemounts] = useState(0);

  const handleLoad = useCallback(
    (event: NativeSyntheticEvent<ImageLoadEventData>) => {
      // Solo iOS: il riuso delle viste con l'immagine in ritardo è lì.
      const expected =
        Platform.OS === 'ios' && typeof source === 'number' && remounts < MAX_REMOUNTS
          ? Image.resolveAssetSource(source)
          : null;
      const got = event.nativeEvent?.source;
      if (expected?.width && expected.height && got?.width && got.height) {
        const want = expected.width / expected.height;
        const have = got.width / got.height;
        if (Math.abs(have - want) / want > TOLERANCE) {
          // Immagine di un'altra vista: non è un vero caricamento, si rimonta.
          // Dopo MAX_REMOUNTS non si controlla più: `onLoad` arriva comunque a chi lo aspetta.
          setRemounts((n) => n + 1);
          return;
        }
      }
      onLoad?.();
    },
    [source, onLoad, remounts],
  );

  return { key: `img-${remounts}`, onLoad: handleLoad };
}
