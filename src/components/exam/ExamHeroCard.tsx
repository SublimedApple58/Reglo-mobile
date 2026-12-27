import React, { memo } from 'react';
import { StyleSheet, Text, View, type ImageSourcePropType } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { PressableScale } from '../v2/PressableScale';
import { V2, V2_PRESS_SCALE, V2_RADIUS_HERO, V2_SHADOW, ab } from '../../theme/v2';
import { V2_FONT } from '../../theme/fonts';

/**
 * Card dell'esame prenotato in Home (REG-1005, 27/12/2026, secondo giro). Tiziano: la B di prima era troppo
 * gigante, vuota e colorata. Due strade compatte, due varianti ciascuna, da far scegliere a lui:
 * - icona 3D: `i1` card bianca con l'icona grande che esce dal bordo in alto a destra; `i2` tinta appena accennata
 *   con l'icona dietro il bordo destro, tagliata dalla card, accanto al titolo;
 * - foto realistica (Gemini, senza scritte): `f1` foto piena con il velo in basso e il testo bianco; `f2` foto più
 *   bassa con il velo da sinistra e il testo bianco a sinistra.
 * Teoria = postazione d'esame (`vita/esame` / foto dell'aula), guida = `vita/esame-guida` (strada d'esame con l'auto
 * e i coni, generata il 27/12) / foto dell'auto su strada. Testo 400, semibold solo nel titolo; niente CTA né pillole.
 * Il tocco apre «Il tuo percorso».
 */

export type ExamHeroVariant = 'i1' | 'i2' | 'f1' | 'f2';
/** Variante in uso (la sceglie Tiziano; le anteprime la cambiano da qui). */
export const examHeroCard: { variant: ExamHeroVariant } = { variant: 'i1' };

type Kind = 'theory' | 'driving';
const ICON: Record<Kind, ImageSourcePropType> = {
  theory: require('../../../assets/vita/esame.png'),
  driving: require('../../../assets/vita/esame-guida.png'),
};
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
  variant?: ExamHeroVariant;
  testID?: string;
};

export const ExamHeroCard = memo(function ExamHeroCard({
  kind,
  startsAt,
  timeTbd,
  place,
  onPress,
  variant = examHeroCard.variant,
  testID,
}: ExamHeroCardProps) {
  const title = kind === 'theory' ? 'Esame di teoria' : 'Esame di guida';
  const d = startsAt ? new Date(startsAt) : null;
  const when = d ? `${DAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]} · ${timeTbd ? 'ora da definire' : hm(d)}` : 'Data da fissare';
  const where = d ? place : "La fissa l'autoscuola";

  const text = (light: boolean, style?: object) => (
    <View style={style}>
      <Text style={[s.title, light && s.onPhoto]} numberOfLines={1}>
        {title}
      </Text>
      <Text style={[s.line, light && s.onPhoto]} numberOfLines={1}>
        {when}
      </Text>
      {where ? (
        <Text style={[s.line2, light && s.onPhoto2]} numberOfLines={1}>
          {where}
        </Text>
      ) : null}
    </View>
  );

  let body: React.ReactNode;
  if (variant === 'f1' || variant === 'f2') {
    const side = variant === 'f2';
    body = (
      <View style={[s.photoCard, side && s.photoCardLow]}>
        {/* f2: foto specchiata, così il soggetto (monitor, auto) sta a destra e il testo su una zona calma. */}
        <Image source={PHOTO[kind]} style={[StyleSheet.absoluteFill, side && s.mirror]} contentFit="cover" transition={0} />
        {side ? (
          <LinearGradient
            colors={['rgba(0,0,0,0.72)', 'rgba(0,0,0,0.4)', 'rgba(0,0,0,0)']}
            locations={[0, 0.5, 0.85]}
            start={{ x: 0, y: 0.5 }}
            end={{ x: 1, y: 0.5 }}
            style={StyleSheet.absoluteFill}
          />
        ) : (
          <LinearGradient
            colors={['rgba(0,0,0,0)', 'rgba(0,0,0,0.38)', 'rgba(0,0,0,0.74)']}
            locations={[0.15, 0.5, 1]}
            style={StyleSheet.absoluteFill}
          />
        )}
        {text(true, side ? s.photoTextSide : s.photoText)}
      </View>
    );
  } else if (variant === 'i2') {
    body = (
      <View style={[s.card, s.tint]}>
        <Image source={ICON[kind]} style={s.iconBehind} contentFit="contain" transition={0} />
        {text(false, s.textLeft)}
      </View>
    );
  } else {
    body = (
      <View style={s.outWrap}>
        <View style={[s.card, s.white]}>{text(false, s.textLeft)}</View>
        {/* Fuori dalla card (che ha l'ombra): esce dal bordo in alto senza essere tagliata. */}
        <Image source={ICON[kind]} style={s.iconOut} contentFit="contain" transition={0} pointerEvents="none" />
      </View>
    );
  }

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

const H = ab(124);
const OUT = ab(26);

const s = StyleSheet.create({
  card: { height: H, borderRadius: V2_RADIUS_HERO, justifyContent: 'center' },
  white: { backgroundColor: V2.bg, ...V2_SHADOW.card },
  // Tinta appena accennata dal brand (mai una campitura): il testo resta il nero morbido, il lime non è pieno.
  tint: { backgroundColor: '#F6FAEC', overflow: 'hidden' },
  textLeft: { paddingLeft: ab(20), paddingRight: ab(128) },
  outWrap: { marginTop: OUT },
  iconOut: { position: 'absolute', right: ab(4), top: -OUT, width: ab(132), height: ab(132) },
  iconBehind: { position: 'absolute', right: -ab(26), top: -ab(6), width: ab(156), height: ab(156) },

  photoCard: { height: ab(168), borderRadius: V2_RADIUS_HERO, overflow: 'hidden', backgroundColor: V2.fill },
  photoCardLow: { height: ab(136) },
  photoText: { position: 'absolute', left: ab(20), right: ab(20), bottom: ab(16) },
  photoTextSide: { position: 'absolute', left: ab(20), right: ab(110), top: 0, bottom: 0, justifyContent: 'center' },

  title: { fontFamily: V2_FONT.semibold, fontSize: ab(22), lineHeight: ab(27), letterSpacing: -0.4, color: V2.ink },
  line: { fontFamily: V2_FONT.regular, fontSize: ab(15), lineHeight: ab(20), letterSpacing: -0.2, color: V2.ink, marginTop: ab(4) },
  line2: { fontFamily: V2_FONT.regular, fontSize: ab(15), lineHeight: ab(20), letterSpacing: -0.2, color: V2.ink2 },
  mirror: { transform: [{ scaleX: -1 }] },
  onPhoto: { color: '#FFFFFF', textShadowColor: 'rgba(0,0,0,0.35)', textShadowRadius: 8, textShadowOffset: { width: 0, height: 1 } },
  onPhoto2: { color: 'rgba(255,255,255,0.88)', textShadowColor: 'rgba(0,0,0,0.35)', textShadowRadius: 8, textShadowOffset: { width: 0, height: 1 } },
});
