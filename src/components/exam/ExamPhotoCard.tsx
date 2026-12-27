import React, { memo } from 'react';
import { StyleSheet, Text, View, type ImageSourcePropType } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { PressableScale } from '../v2/PressableScale';
import { V2, V2_PRESS_SCALE, V2_RADIUS_HERO, V2_SHADOW, ab } from '../../theme/v2';
import { V2_FONT } from '../../theme/fonts';

/**
 * Card dell'esame prenotato in Home (REG-1005, 27/12/2026: rifatta da zero «in totale stile Airbnb», con una foto).
 * Tre varianti da far scegliere a Tiziano (anteprime in `/tmp/hiro-anteprime/card-esame/`):
 * - `A` «Viaggio»: card bianca, foto grande incassata in alto (3:2, angoli tondi), sotto titolo, data e ora, luogo
 *   (la card dell'esperienza nei Viaggi di Airbnb);
 * - `B` «Foto piena»: la foto è la card, titolo e data in bianco su una sfumatura scura in basso;
 * - `C` «Calendario»: foto a fascia con il tondo lime del giorno a cavallo (lo stesso tondo della timeline), sotto
 *   titolo e ora · luogo (il giorno sta nel tondo e non si ripete).
 * Il tocco apre il foglio «Il tuo percorso». Testo 400, semibold solo nel titolo; niente pillole, niente CTA.
 */

export type ExamPhotoVariant = 'A' | 'B' | 'C';
/** Variante in uso (la sceglie Tiziano; le anteprime la cambiano da qui). */
export const examPhotoCard: { variant: ExamPhotoVariant } = { variant: 'A' };

const PHOTO: Record<'theory' | 'driving', ImageSourcePropType> = {
  // Foto vera della sede con l'auto davanti. Per la teoria servirà una foto sua (aula d'esame): da generare.
  theory: require('../../../assets/vita/sede-foto.jpg'),
  driving: require('../../../assets/vita/sede-foto.jpg'),
};

const DAYS = ['Domenica', 'Lunedì', 'Martedì', 'Mercoledì', 'Giovedì', 'Venerdì', 'Sabato'];
const DAYS_SHORT = ['Dom', 'Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab'];
const MONTHS = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];
const hm = (d: Date) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;

export type ExamPhotoCardProps = {
  kind: 'theory' | 'driving';
  /** null = esame da fissare. */
  startsAt: string | null;
  timeTbd?: boolean;
  place: string | null;
  onPress?: () => void;
  variant?: ExamPhotoVariant;
  testID?: string;
};

export const ExamPhotoCard = memo(function ExamPhotoCard({
  kind,
  startsAt,
  timeTbd,
  place,
  onPress,
  variant = examPhotoCard.variant,
  testID,
}: ExamPhotoCardProps) {
  const title = kind === 'theory' ? 'Esame di teoria' : 'Esame di guida';
  const d = startsAt ? new Date(startsAt) : null;
  const time = d ? (timeTbd ? 'Ora da definire' : hm(d)) : null;
  const day = d ? `${DAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]}` : 'Data da fissare';
  const where = d ? place : "La fissa l'autoscuola";
  const photo = PHOTO[kind];
  const label = [title, day, time, where].filter(Boolean).join(', ');

  let body: React.ReactNode;
  if (variant === 'B') {
    body = (
      <View style={b.card}>
        <Image source={photo} style={StyleSheet.absoluteFill} contentFit="cover" transition={0} />
        <LinearGradient colors={['rgba(0,0,0,0)', 'rgba(0,0,0,0.62)']} locations={[0.35, 1]} style={StyleSheet.absoluteFill} />
        <View style={b.text}>
          <Text style={b.title} numberOfLines={1}>
            {title}
          </Text>
          <Text style={b.line} numberOfLines={1}>
            {[day, time].filter(Boolean).join(' · ')}
          </Text>
          {where ? (
            <Text style={b.line2} numberOfLines={1}>
              {where}
            </Text>
          ) : null}
        </View>
      </View>
    );
  } else if (variant === 'C') {
    body = (
      <View style={a.card}>
        <Image source={photo} style={c.photo} contentFit="cover" transition={0} />
        <View style={c.row}>
          <View style={c.tondoRing}>
            <View style={[c.tondo, !d && c.tondoOff]}>
              <Text style={[c.wd, !d && c.offText]}>{d ? DAYS_SHORT[d.getDay()] : ''}</Text>
              <Text style={[c.num, !d && c.offText]}>{d ? d.getDate() : '?'}</Text>
            </View>
          </View>
          <View style={c.text}>
            <Text style={a.title} numberOfLines={1}>
              {title}
            </Text>
            <Text style={a.line} numberOfLines={1}>
              {d ? [d.getDate() + ' ' + MONTHS[d.getMonth()], time].join(' · ') : 'Data da fissare'}
            </Text>
            {where ? (
              <Text style={a.line2} numberOfLines={1}>
                {where}
              </Text>
            ) : null}
          </View>
        </View>
      </View>
    );
  } else {
    body = (
      <View style={a.card}>
        <Image source={photo} style={a.photo} contentFit="cover" transition={0} />
        <View style={a.text}>
          <Text style={a.title} numberOfLines={1}>
            {title}
          </Text>
          <Text style={a.line} numberOfLines={1}>
            {[day, time].filter(Boolean).join(' · ')}
          </Text>
          {where ? (
            <Text style={a.line2} numberOfLines={1}>
              {where}
            </Text>
          ) : null}
        </View>
      </View>
    );
  }

  if (!onPress) return <View testID={testID}>{body}</View>;
  return (
    <PressableScale onPress={onPress} scale={V2_PRESS_SCALE.card} accessibilityRole="button" accessibilityLabel={label} testID={testID}>
      {body}
    </PressableScale>
  );
});

const PAD = ab(8);
const R_PHOTO = ab(16);

// A — misure della card dell'esperienza nei Viaggi di Airbnb (trips25, 390 pt): card 24, foto incassata 8 con raggio 16
// e proporzione 3:2, titolo 22/600, righe 16/400.
const a = StyleSheet.create({
  card: { backgroundColor: V2.bg, borderRadius: V2_RADIUS_HERO, padding: PAD, ...V2_SHADOW.card },
  photo: { width: '100%', aspectRatio: 3 / 2, borderRadius: R_PHOTO, backgroundColor: V2.fill },
  text: { paddingHorizontal: ab(12), paddingTop: ab(14), paddingBottom: ab(12) },
  title: { fontFamily: V2_FONT.semibold, fontSize: ab(22), lineHeight: ab(27), letterSpacing: -0.4, color: V2.ink },
  line: { fontFamily: V2_FONT.regular, fontSize: ab(16), lineHeight: ab(22), letterSpacing: -0.2, color: V2.ink, marginTop: ab(4) },
  line2: { fontFamily: V2_FONT.regular, fontSize: ab(16), lineHeight: ab(22), letterSpacing: -0.2, color: V2.ink2 },
});

const b = StyleSheet.create({
  card: { width: '100%', aspectRatio: 1.05, borderRadius: V2_RADIUS_HERO, overflow: 'hidden', backgroundColor: V2.fill },
  text: { position: 'absolute', left: ab(20), right: ab(20), bottom: ab(20) },
  title: { fontFamily: V2_FONT.semibold, fontSize: ab(26), lineHeight: ab(31), letterSpacing: -0.5, color: '#FFFFFF' },
  line: { fontFamily: V2_FONT.regular, fontSize: ab(16), lineHeight: ab(22), letterSpacing: -0.2, color: '#FFFFFF', marginTop: ab(4) },
  line2: { fontFamily: V2_FONT.regular, fontSize: ab(16), lineHeight: ab(22), letterSpacing: -0.2, color: 'rgba(255,255,255,0.82)' },
});

const T = ab(58);
const c = StyleSheet.create({
  photo: { width: '100%', aspectRatio: 2.1, borderRadius: R_PHOTO, backgroundColor: V2.fill },
  row: { flexDirection: 'row', paddingHorizontal: ab(12), paddingBottom: ab(12) },
  // Il tondo sta a cavallo del bordo della foto, con l'anello bianco (il lime non tocca il nero).
  tondoRing: { width: T + 6, height: T + 6, borderRadius: (T + 6) / 2, backgroundColor: V2.bg, padding: 3, marginTop: -(T / 2) },
  tondo: { flex: 1, borderRadius: T / 2, backgroundColor: V2.brand, alignItems: 'center', justifyContent: 'center' },
  tondoOff: { backgroundColor: V2.fill },
  wd: { fontFamily: V2_FONT.regular, fontSize: ab(12), lineHeight: ab(14), color: V2.onBrand },
  num: { fontFamily: V2_FONT.semibold, fontSize: ab(20), lineHeight: ab(23), color: V2.onBrand },
  offText: { color: V2.ink2 },
  text: { flex: 1, paddingLeft: ab(12), paddingTop: ab(12) },
});
