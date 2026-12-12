import { StyleSheet } from 'react-native';
import { V2, V2_RADIUS } from '../../../theme/v2';

/**
 * Card dello zoom = card PIATTA (§V2.6, regola «zoom solo su card piatte»,
 * Tiziano 12/12/2026): solo la foto/mappa con gli angoli tondi, il testo sotto
 * sul fondo, nessun contenitore bianco e nessuna ombra. Lo zoom parte e torna
 * su questa vista, che ha già raggio e ritaglio: nessun fotogramma squadrato,
 * nessuna ombra che ricompare di scatto.
 */
export const zoomCardStyles = StyleSheet.create({
  photo: { borderRadius: V2_RADIUS, overflow: 'hidden', backgroundColor: V2.fill },
});
