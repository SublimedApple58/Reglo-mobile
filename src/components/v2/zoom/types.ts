import type { ReactNode } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import type { Href } from 'expo-router';

export type ZoomCardProps = {
  /** Identifica la card: lo stesso `id` lo riceve il `ZoomDetail`. */
  id: string;
  /** Rotta del dettaglio (nel layout: `options={ZOOM_DETAIL_OPTIONS}`). */
  href: Href;
  /**
   * Copertina disegnata alla misura del dettaglio (`W × heroH` di
   * `useZoomGeometry`): nella card è scalata e ritagliata, così fra card e
   * dettaglio l'immagine non cambia mai.
   */
  hero: ReactNode;
  /** Testo sotto la copertina, dentro la card. */
  footer: ReactNode;
  /** Al tocco (prima del rilascio): il posto per il prefetch del dettaglio. */
  onPressIn?: () => void;
  accessibilityLabel: string;
  /** Spazi esterni (margini, distanza fra le card). */
  style?: StyleProp<ViewStyle>;
  testID?: string;
};

export type ZoomDetailProps = {
  id: string;
  /** La stessa copertina della card, a `W × heroH`. */
  hero: ReactNode;
  /** Il testo della card: su Android sfuma via nei primi istanti dello zoom. */
  cardFooter: ReactNode;
  /** Il contenuto del dettaglio sotto la copertina. */
  children: ReactNode;
};
