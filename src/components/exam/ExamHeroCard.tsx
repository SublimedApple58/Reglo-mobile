import React, { memo } from 'react';
import { StyleSheet, Text, View, type ImageSourcePropType, type ImageStyle } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { PressableScale } from '../v2/PressableScale';
import { V2, V2_PRESS_SCALE, V2_RADIUS_HERO, ab } from '../../theme/v2';
import { V2_FONT } from '../../theme/fonts';

/**
 * Card dell'esame prenotato in Home (REG-1005, scelta di Tiziano del 27/12/2026: «Foto 2»). Foto realistica bassa,
 * specchiata così il soggetto sta a destra, velo scuro da sinistra e testo bianco a sinistra su una zona calma.
 * - teoria: l'aula d'esame con le postazioni (`assets/vita/esame-teoria-foto.jpg`, Gemini, senza scritte);
 * - guida: la Panda della scuola guida su una via italiana (`assets/vita/esame-guida-foto.jpg`), inquadrata più
 *   larga e spinta a destra: l'auto non passa mai sotto il testo.
 * Testo 400, semibold solo nel titolo; niente CTA né pillole. Il tocco apre «Il tuo percorso».
 */

type Kind = 'theory' | 'driving';
const PHOTO: Record<Kind, ImageSourcePropType> = {
  theory: require('../../../assets/vita/esame-teoria-foto.jpg'),
  driving: require('../../../assets/vita/esame-guida-foto.jpg'),
};

const DAYS = ['Domenica', 'Lunedì', 'Martedì', 'Mercoledì', 'Giovedì', 'Venerdì', 'Sabato'];
const MONTHS = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];
const hm = (d: Date) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;

export type ExamHeroCardProps = {
  kind: Kind;
  /** null = esame da fissare. */
  startsAt: string | null;
  timeTbd?: boolean;
  place: string | null;
  onPress?: () => void;
  testID?: string;
};

export const ExamHeroCard = memo(function ExamHeroCard({ kind, startsAt, timeTbd, place, onPress, testID }: ExamHeroCardProps) {
  const title = kind === 'theory' ? 'Esame di teoria' : 'Esame di guida';
  const d = startsAt ? new Date(startsAt) : null;
  const when = d ? `${DAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]} · ${timeTbd ? 'ora da definire' : hm(d)}` : 'Data da fissare';
  const where = d ? place : "La fissa l'autoscuola";

  const body = (
    <View style={s.card}>
      <Image source={PHOTO[kind]} style={kind === 'driving' ? s.photoDriving : s.photo} contentFit="cover" transition={0} />
      <LinearGradient
        colors={['rgba(0,0,0,0.72)', 'rgba(0,0,0,0.4)', 'rgba(0,0,0,0)']}
        locations={[0, 0.5, 0.85]}
        start={{ x: 0, y: 0.5 }}
        end={{ x: 1, y: 0.5 }}
        style={StyleSheet.absoluteFill}
      />
      <View style={s.text}>
        <Text style={s.title} numberOfLines={1}>
          {title}
        </Text>
        <Text style={s.line} numberOfLines={1}>
          {when}
        </Text>
        {where ? (
          <Text style={s.line2} numberOfLines={1}>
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

const shadow = { textShadowColor: 'rgba(0,0,0,0.35)', textShadowRadius: 8, textShadowOffset: { width: 0, height: 1 } };

const s = StyleSheet.create({
  card: { height: ab(136), borderRadius: V2_RADIUS_HERO, overflow: 'hidden', backgroundColor: V2.fill },
  // Specchiata: il soggetto passa a destra, a sinistra resta la parte calma sotto il testo.
  photo: { ...StyleSheet.absoluteFillObject, transform: [{ scaleX: -1 }] } as ImageStyle,
  // Guida: foto più larga della card (allineata a sinistra) così l'auto, specchiata, finisce nel terzo destro.
  photoDriving: { position: 'absolute', top: 0, bottom: 0, left: 0, width: '150%', transform: [{ scaleX: -1 }] },
  text: { position: 'absolute', left: ab(20), right: ab(110), top: 0, bottom: 0, justifyContent: 'center' },
  title: { fontFamily: V2_FONT.semibold, fontSize: ab(22), lineHeight: ab(27), letterSpacing: -0.4, color: '#FFFFFF', ...shadow },
  line: { fontFamily: V2_FONT.regular, fontSize: ab(15), lineHeight: ab(20), letterSpacing: -0.2, color: '#FFFFFF', marginTop: ab(4), ...shadow },
  line2: { fontFamily: V2_FONT.regular, fontSize: ab(15), lineHeight: ab(20), letterSpacing: -0.2, color: 'rgba(255,255,255,0.88)', ...shadow },
});
