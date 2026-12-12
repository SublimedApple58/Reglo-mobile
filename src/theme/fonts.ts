import * as Font from 'expo-font';
import { Figtree_400Regular, Figtree_500Medium, Figtree_600SemiBold, Figtree_700Bold } from '@expo-google-fonts/figtree';

/**
 * Font del design system v2 (fase 5 «Airbnb 1:1», 12/12/2026): **Figtree**, il
 * gratuito più vicino ad Airbnb Cereal (che non si può usare: è di Airbnb).
 * Misurato sui riferimenti: stessa larghezza di Cereal sul titolo di una card a
 * 18 pt (584 contro 580 px a 3x), «a» a due piani, «g» a un piano, forme tonde.
 * Pesi: Figtree è un gradino più leggero di Cereal (spessore delle aste
 * misurato sui riferimenti): il Medium di Cereal = Figtree 600, i titoli di
 * Cereal = Figtree 700, il testo normale = 400. Mai 800/900.
 *
 * Con un font caricato il peso è nel NOME della famiglia (su Android
 * `fontWeight` non sceglie il file): i token `V2_TYPE` usano `V2_FONT`.
 * Il caricamento parte all'avvio e dura pochi millisecondi (file nel bundle);
 * finché non c'è, il testo usa il font di sistema.
 */
export const V2_FONT = {
  regular: 'Figtree_400Regular',
  medium: 'Figtree_500Medium',
  semibold: 'Figtree_600SemiBold',
  bold: 'Figtree_700Bold',
} as const;

export const v2FontsReady = Font.loadAsync({
  [V2_FONT.regular]: Figtree_400Regular,
  [V2_FONT.medium]: Figtree_500Medium,
  [V2_FONT.semibold]: Figtree_600SemiBold,
  [V2_FONT.bold]: Figtree_700Bold,
}).catch(() => undefined);
