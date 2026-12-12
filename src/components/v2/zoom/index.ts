/**
 * Zoom dalla card (design system v2, §V2.2). Le schermate usano solo questi:
 * `ZoomCard` in lista, `ZoomDetail` nella rotta del dettaglio con
 * `ZOOM_DETAIL_OPTIONS`. iOS = zoom nativo di iOS 18 (`*.ios.tsx`), Android =
 * zoom Reanimated: la scelta la fa Metro per piattaforma.
 */
export { ZoomCard } from './ZoomCard';
export { ZoomDetail } from './ZoomDetail';
export { ZoomHero } from './ZoomHero';
export { ZOOM_DETAIL_OPTIONS } from './options';
export { listReveal, useZoomGeometry } from './zoomState';
export type { ZoomCardProps, ZoomDetailProps } from './types';
