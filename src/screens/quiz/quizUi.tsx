import React from 'react';
import { Image, Platform, StyleSheet, Text, View, type ImageSourcePropType } from 'react-native';
import { useZoomGeometry } from '../../components/v2';
import type { QuizSchedaSummary, QuizSessionMode } from '../../types/regloApi';
import { V2, ab } from '../../theme/v2';
import { V2_FONT } from '../../theme/fonts';

/**
 * Pezzi comuni di Teoria e Quiz (piano 014): le icone (un concetto = un'icona, riusando quelle esistenti),
 * la copertina che si allarga con lo zoom, le parole degli stati.
 */

/** Zoom nativo (iOS 18+ via `Link.AppleZoom`); altrove expo-router fa un push normale. */
export const QUIZ_ZOOM = Platform.OS === 'ios';

/* eslint-disable @typescript-eslint/no-var-requires */
// Icone 3D in stile Airbnb (piano 015, approvate da Tiziano il 16/12/2026): un concetto = una sola icona.
export const QUIZ_ART = {
  /** L'esame di teoria: la postazione d'esame, la stessa in tutta l'app (`assets/vita/esame.png`). */
  exam: require('../../../assets/vita/esame.png') as ImageSourcePropType,
  /** Studiare / Esercitazione: la pila di libri. */
  study: require('../../../assets/quiz3d/libri.png') as ImageSourcePropType,
  /** Ripassare gli errori: la cartellina col quiz corretto in rosso. */
  review: require('../../../assets/quiz3d/ripasso.png') as ImageSourcePropType,
  /** Tutti gli argomenti: lo schedario coi divisori colorati. */
  topics: require('../../../assets/quiz3d/argomenti.png') as ImageSourcePropType,
  /** Prova superata. */
  passed: require('../../../assets/morale/trofeo.png') as ImageSourcePropType,
  /** Prova non superata: si cresce ancora. */
  failed: require('../../../assets/morale/piantina.png') as ImageSourcePropType,
  /** Reglo Aula (piano 025): la lavagna col cartello e il banco del quiz in classe, la stessa icona della web app (20/12/2026). */
  aula: require('../../../assets/web/3d/aula-quiz-classe-3d.png') as ImageSourcePropType,
};
const CALENDAR_ART = require('../../../assets/quiz3d/calendario.png') as ImageSourcePropType;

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
export function QuizCover({ art, size = ab(200) }: { art: ImageSourcePropType; size?: number }) {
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

/** Proporzioni del calendario 3D (larghezza / altezza del PNG ritagliato al contorno). */
const CAL_RATIO = 120 / 128;
/**
 * Il calendario 3D dell'esame (come «Starts in 7 days» di Airbnb) con i giorni scritti sopra la pagina vuota:
 * «TRA · 23 · GIORNI», «TRA · 1 · GIORNO», il giorno stesso «ESAME · OGGI». Posizioni e colori misurati
 * sull'immagine approvata con le scritte (piano 015): Figtree 600, rosso #E82D4B, grigio #5C5C59.
 */
export function ExamCalendar({ days, width }: { days: number; width: number }) {
  const h = width / CAL_RATIO;
  const today = days <= 0;
  const top = today ? 'ESAME' : 'TRA';
  const mid = today ? 'OGGI' : String(days);
  const bottom = today ? '' : days === 1 ? 'GIORNO' : 'GIORNI';
  const small = h * 0.092;
  const big = h * (today ? 0.17 : mid.length > 2 ? 0.26 : 0.35);
  const line = (cx: number, cy: number, size: number, color: string, text: string) => (
    <Text
      style={[
        cal.t,
        {
          left: width * cx - width * 0.35,
          width: width * 0.7,
          top: h * cy - size * 0.62,
          fontSize: size,
          lineHeight: size * 1.24,
          color,
        },
      ]}
      numberOfLines={1}
      allowFontScaling={false}
    >
      {text}
    </Text>
  );
  return (
    <View style={{ width, height: h }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Image source={CALENDAR_ART} style={{ width, height: h }} resizeMode="contain" accessibilityIgnoresInvertColors />
      {line(0.557, 0.331, small, '#5C5C59', top)}
      {line(0.579, 0.544, big, '#E82D4B', mid)}
      {bottom ? line(0.599, 0.79, small, '#5C5C59', bottom) : null}
    </View>
  );
}

const cal = StyleSheet.create({
  t: { position: 'absolute', textAlign: 'center', fontFamily: V2_FONT.semibold, letterSpacing: 0.2 },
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
    case 'TOPIC':
      return 'Quiz del tema';
    case 'AULA':
      return 'Quiz in aula';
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

/**
 * Colori dell'esito, gli stessi della sala quiz web (Tiziano 17/12/2026): giusta = fondo brand chiaro, filo e testo
 * brand scuro (mai nero sul lime, mai un verde generico); sbagliata = fondo rosa tenue, filo e testo rosso.
 * Tutto dai token: il brand da `BRAND`, il rosso da `V2.danger`.
 */
export const QUIZ_RIGHT = V2.onBrand;
export const QUIZ_WRONG = V2.danger;
export const QUIZ_RIGHT_SOFT = V2.brandSoft;
export const QUIZ_WRONG_SOFT = V2.dangerSoft;
