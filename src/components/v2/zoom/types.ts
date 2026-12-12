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
  /**
   * Testo sotto la foto, sul fondo (card piatta: niente contenitore). Resta in
   * lista durante lo zoom. Mai fetch al tocco: i dati del dettaglio si
   * preparano prima (cache, prefetch al caricamento della lista).
   */
  footer: ReactNode;
  accessibilityLabel: string;
  /** Etichetta sulla foto (`PhotoLabel`): solo se vera e utile («Esame vicino»). */
  label?: string;
  /**
   * Misura della foto. Default: a tutta larghezza. Nei caroselli
   * `V2_CAROUSEL.large` (165 × 157) o `.small` (106 × 100).
   */
  size?: { w: number; h: number };
  /** Spazi esterni (margini, distanza fra le card). */
  style?: StyleProp<ViewStyle>;
  testID?: string;
};

export type ZoomDetailProps = {
  id: string;
  /** La stessa copertina della card, a `W × heroH`. */
  hero: ReactNode;
  /** Il contenuto del dettaglio sotto la copertina. */
  children: ReactNode;
};
