import { StyleSheet } from 'react-native';
import { V2, V2_RADIUS, V2_SHADOW } from '../../../theme/v2';

/**
 * La card che si allarga: bianca con l'ombra morbida `card` (la porta il
 * contenitore esterno, il ritaglio sta dentro: con overflow hidden l'ombra
 * sparirebbe). Copertina in alto, testo dentro.
 */
export const zoomCardStyles = StyleSheet.create({
  card: { borderRadius: V2_RADIUS, backgroundColor: V2.bg, ...V2_SHADOW.card },
  clip: { borderRadius: V2_RADIUS, overflow: 'hidden', backgroundColor: V2.bg },
});
