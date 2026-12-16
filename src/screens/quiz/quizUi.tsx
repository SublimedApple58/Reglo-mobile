import React from 'react';
import { Image, Platform, StyleSheet, View, type ImageSourcePropType } from 'react-native';
import { useZoomGeometry } from '../../components/v2';
import type { QuizSchedaSummary, QuizSessionMode } from '../../types/regloApi';
import { V2, ab } from '../../theme/v2';

/**
 * Pezzi comuni di Teoria e Quiz (piano 014): le icone (un concetto = un'icona, riusando quelle esistenti),
 * la copertina che si allarga con lo zoom, le parole degli stati.
 */

/** Zoom nativo (iOS 18+ via `Link.AppleZoom`); altrove expo-router fa un push normale. */
export const QUIZ_ZOOM = Platform.OS === 'ios';

/* eslint-disable @typescript-eslint/no-var-requires */
export const QUIZ_ART = {
  /** L'esame di teoria (stessa icona della Home in attesa e del percorso). */
  exam: require('../../../assets/vita/esame.png') as ImageSourcePropType,
  /** Studiare: i libri della teoria. */
  study: require('../../../assets/web/plan/icon-licenza.png') as ImageSourcePropType,
  /** Ripassare gli errori. */
  review: require('../../../assets/icons/review-retry.png') as ImageSourcePropType,
  /** Prova superata. */
  passed: require('../../../assets/morale/trofeo.png') as ImageSourcePropType,
  /** Prova non superata: si cresce ancora. */
  failed: require('../../../assets/morale/piantina.png') as ImageSourcePropType,
};

const CHAPTER_ICONS: Record<number, ImageSourcePropType> = {
  1: require('../../../assets/icons/chapters/chapter-01.png'),
  2: require('../../../assets/icons/chapters/chapter-02.png'),
  3: require('../../../assets/icons/chapters/chapter-03.png'),
  4: require('../../../assets/icons/chapters/chapter-04.png'),
  5: require('../../../assets/icons/chapters/chapter-05.png'),
  6: require('../../../assets/icons/chapters/chapter-06.png'),
  7: require('../../../assets/icons/chapters/chapter-07.png'),
  8: require('../../../assets/icons/chapters/chapter-08.png'),
  9: require('../../../assets/icons/chapters/chapter-09.png'),
  10: require('../../../assets/icons/chapters/chapter-10.png'),
  11: require('../../../assets/icons/chapters/chapter-11.png'),
  12: require('../../../assets/icons/chapters/chapter-12.png'),
  13: require('../../../assets/icons/chapters/chapter-13.png'),
  14: require('../../../assets/icons/chapters/chapter-14.png'),
  15: require('../../../assets/icons/chapters/chapter-15.png'),
  16: require('../../../assets/icons/chapters/chapter-16.png'),
  17: require('../../../assets/icons/chapters/chapter-17.png'),
  18: require('../../../assets/icons/chapters/chapter-18.png'),
  19: require('../../../assets/icons/chapters/chapter-19.png'),
  20: require('../../../assets/icons/chapters/chapter-20.png'),
  21: require('../../../assets/icons/chapters/chapter-21.png'),
  22: require('../../../assets/icons/chapters/chapter-22.png'),
  23: require('../../../assets/icons/chapters/chapter-23.png'),
  24: require('../../../assets/icons/chapters/chapter-24.png'),
  25: require('../../../assets/icons/chapters/chapter-25.png'),
};
/* eslint-enable @typescript-eslint/no-var-requires */

export const chapterArt = (n: number): ImageSourcePropType => CHAPTER_ICONS[n] ?? QUIZ_ART.study;

/** Fondo caldo delle copertine del quiz (lo stesso delle tessere della Home). */
export const QUIZ_COVER_BG = '#F7F6F3';

/**
 * Copertina del quiz alla misura del dettaglio (`W × heroH`): l'icona 3D al centro sul fondo caldo. La stessa
 * copertina, scalata da `ZoomHero`, è la foto della card: fra card e pagina l'immagine non cambia mai.
 */
export function QuizCover({ art, size = ab(150) }: { art: ImageSourcePropType; size?: number }) {
  const { W, heroH } = useZoomGeometry();
  return (
    <View style={[c.cover, { width: W, height: heroH }]}>
      <Image source={art} style={{ width: size, height: size }} resizeMode="contain" accessibilityIgnoresInvertColors />
    </View>
  );
}

const c = StyleSheet.create({
  cover: { backgroundColor: QUIZ_COVER_BG, alignItems: 'center', justifyContent: 'center' },
});

/** Come si chiama una prova, a parole. */
export const modeLabel = (mode: QuizSessionMode, n?: number | null): string => {
  switch (mode) {
    case 'SCHEDA_ESAME':
      return n ? `Scheda d'esame ${n}` : "Scheda d'esame";
    case 'SCHEDA':
      return n ? `Scheda ${n}` : 'Scheda di capitolo';
    case 'EXAM':
      return 'Simulazione';
    case 'PRACTICE':
      return 'Esercitazione';
    case 'REVIEW':
      return 'Ripasso degli errori';
    case 'CHAPTER':
      return 'Domande del capitolo';
    default:
      return 'Quiz';
  }
};

/** Stato di una scheda sotto il numero (Airbnb: parole, niente bollini). */
export const schedaStatus = (s: QuizSchedaSummary): string =>
  s.status === 'passed'
    ? 'Superata'
    : s.status === 'failed'
      ? s.errorCount === 1
        ? '1 errore'
        : `${s.errorCount ?? 0} errori`
      : s.status === 'in_progress'
        ? 'In corso'
        : 'Da fare';

/** «12 min», «1 min», «40 s». */
export const durationWords = (sec: number | null | undefined): string | null => {
  if (sec == null || sec <= 0) return null;
  if (sec < 60) return `${sec} s`;
  return `${Math.round(sec / 60)} min`;
};

/** «16 dic». */
export const shortDate = (iso: string | null): string | null => {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleDateString('it-IT', { day: 'numeric', month: 'short' }).replace('.', '');
};

/** Colori dell'esito, quelli di Airbnb: verde e rosso pieni solo per l'icona e il filo della tessera. */
export const QUIZ_RIGHT = '#008A05';
export const QUIZ_WRONG = V2.danger;
export const QUIZ_RIGHT_SOFT = '#F1F8F1';
export const QUIZ_WRONG_SOFT = '#FFF5F3';
