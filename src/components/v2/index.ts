/**
 * Componenti base del design system v2 (plans/design-system/001, fase 2;
 * docs/design-system.md §V2). Piatti, nero `#222`, raggio unico 16, ombra
 * morbida solo su ciò che si tocca o sta sopra il fondo (§V2.6). Gli omonimi
 * clay restano finché le schermate non sono migrate (fase 5).
 */
export { PressableScale } from './PressableScale';
export { Button } from './Button';
export { IconButton } from './IconButton';
export { Segmented } from './Segmented';
export { SkeletonPulse, Bone } from './Skeleton';
export { Card } from './Card';
export { RowCard } from './RowCard';
export { FormSheet } from './FormSheet';
export { LoadingDots } from './LoadingDots';
export { V2_NATIVE_HEADER } from './nativeHeader';
export { ZoomCard, ZoomDetail, ZoomHero, ZOOM_DETAIL_OPTIONS, listReveal, useZoomGeometry } from './zoom';
export { useReveal, FadeInView } from './reveal';
