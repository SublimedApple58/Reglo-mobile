import React, { memo } from 'react';
import { StyleSheet, Text, View, type ImageSourcePropType } from 'react-native';
import { Image } from 'expo-image';
import { PressableScale } from '../v2/PressableScale';
import { V2, V2_PRESS_SCALE, V2_RADIUS_HERO, ab } from '../../theme/v2';
import { V2_FONT } from '../../theme/fonts';

/**
 * Card dell'esame prenotato in Home (REG-1005, 27/12/2026). Tiziano ha scelto la «B»: card tutta visiva a piena
 * superficie, titolo grande sopra il fondo; al posto della foto l'icona 3D grande protagonista.
 * - teoria: la scrivania d'esame (`assets/vita/esame.png`, la stessa di tutta l'app);
 * - guida: il diorama della strada d'esame di Road Exam (`assets/road/exam/hero.png`, già l'icona dell'esame di guida
 *   nel foglio esame di Road).
 * Fondo in tinta piena morbida: `lime` (brandSoft, testo verde scuro onBrand: il lime non tocca mai il nero) o
 * `warm` (albicocca, testo nella stessa tinta scura, come i blocchi dell'Agenda). Niente ombra, niente CTA, niente
 * pillole; testo 400, semibold solo nel titolo. Il tocco apre «Il tuo percorso».
 */

export type ExamHeroTone = 'lime' | 'warm';
/** Tono in uso (lo sceglie Tiziano; le anteprime lo cambiano da qui). */
export const examHeroCard: { tone: ExamHeroTone } = { tone: 'lime' };

const ICON: Record<'theory' | 'driving', ImageSourcePropType> = {
  theory: require('../../../assets/vita/esame.png'),
  driving: require('../../../assets/road/exam/hero.png'),
};

const TONE: Record<ExamHeroTone, { bg: string; title: string; line: string }> = {
  lime: { bg: V2.brandSoft, title: V2.onBrand, line: V2.onBrand },
  warm: { bg: '#FCE6D4', title: '#4A2511', line: '#7A4A2A' },
};

const DAYS = ['Domenica', 'Lunedì', 'Martedì', 'Mercoledì', 'Giovedì', 'Venerdì', 'Sabato'];
const MONTHS = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];
const hm = (d: Date) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;

export type ExamHeroCardProps = {
  kind: 'theory' | 'driving';
  /** null = esame da fissare. */
  startsAt: string | null;
  timeTbd?: boolean;
  place: string | null;
  onPress?: () => void;
  tone?: ExamHeroTone;
  testID?: string;
};

export const ExamHeroCard = memo(function ExamHeroCard({
  kind,
  startsAt,
  timeTbd,
  place,
  onPress,
  tone = examHeroCard.tone,
  testID,
}: ExamHeroCardProps) {
  const c = TONE[tone];
  const title = kind === 'theory' ? 'Esame di teoria' : 'Esame di guida';
  const d = startsAt ? new Date(startsAt) : null;
  const when = d
    ? `${DAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]} · ${timeTbd ? 'ora da definire' : hm(d)}`
    : 'Data da fissare';
  const where = d ? place : "La fissa l'autoscuola";

  const body = (
    <View style={[s.card, { backgroundColor: c.bg }]}>
      <Image source={ICON[kind]} style={s.icon} contentFit="contain" transition={0} />
      <View style={s.text}>
        <Text style={[s.title, { color: c.title }]} numberOfLines={1}>
          {title}
        </Text>
        <Text style={[s.line, { color: c.line }]} numberOfLines={1}>
          {when}
        </Text>
        {where ? (
          <Text style={[s.line, s.place, { color: c.line }]} numberOfLines={1}>
            {where}
          </Text>
        ) : null}
      </View>
    </View>
  );

  if (!onPress) return <View testID={testID}>{body}</View>;
  return (
    <PressableScale
      onPress={onPress}
      scale={V2_PRESS_SCALE.card}
      accessibilityRole="button"
      accessibilityLabel={[title, when, where].filter(Boolean).join(', ')}
      testID={testID}
    >
      {body}
    </PressableScale>
  );
});

const ICON_SIZE = ab(176);

const s = StyleSheet.create({
  card: { height: ab(312), borderRadius: V2_RADIUS_HERO, overflow: 'hidden' },
  // L'icona grande protagonista, in alto a destra un filo fuori asse (come la foto della B), mai sotto il testo.
  icon: { position: 'absolute', top: ab(18), right: ab(14), width: ICON_SIZE, height: ICON_SIZE },
  text: { position: 'absolute', left: ab(20), right: ab(20), bottom: ab(20) },
  title: { fontFamily: V2_FONT.semibold, fontSize: ab(28), lineHeight: ab(33), letterSpacing: -0.6 },
  line: { fontFamily: V2_FONT.regular, fontSize: ab(16), lineHeight: ab(22), letterSpacing: -0.2, marginTop: ab(6) },
  place: { marginTop: 0, opacity: 0.85 },
});
