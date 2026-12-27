import { Image, type ImageSourcePropType } from 'react-native';

/**
 * Misura di un'icona 3D nel suo posto (Tiziano 27/12/2026: la strada d'esame, larga e bassa, nel quadratino della
 * timeline sembrava minuscola accanto al volante). Le icone quadrate restano `side` × `side`; quelle più larghe che
 * alte (PNG ritagliato alle proporzioni dell'oggetto) si allargano fino a `maxW` con la stessa altezza massima, così
 * l'oggetto riempie il posto quanto le altre. Il riquadro intorno non cambia.
 */
export function iconFit(source: ImageSourcePropType, side: number, maxW: number) {
  const a = Image.resolveAssetSource(source as Parameters<typeof Image.resolveAssetSource>[0]);
  const r = a && a.width && a.height ? a.width / a.height : 1;
  if (r <= 1.02) return { width: side, height: side };
  const width = Math.min(maxW, side * r);
  return { width, height: width / r };
}
