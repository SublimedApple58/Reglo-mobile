import React, { useEffect, useMemo, useState } from 'react';
import {
  ImageSourcePropType,
  Pressable,
  RefreshControlProps,
  ScrollView,
  StyleProp,
  StyleSheet,
  Text,
  View,
  ViewStyle,
  useWindowDimensions,
} from 'react-native';
import Animated, {
  Easing,
  Keyframe,
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon3D } from '../clay/Icon3D';
import { FadeImage } from '../FadeImage';
import { initialsOf } from '../../road/format';
import { V2, V2_GUTTER, V2_TYPE, ab } from '../../theme/v2';
import { V2_FONT } from '../../theme/fonts';
import { Button } from './Button';

/**
 * Il momento a tutta pagina v2 (design-system §3.4, piano 009 approvato il
 * 15/12/2026, anteprime `/tmp/hiro-anteprime/009/01…12`): fondo bianco, icona
 * 3D 170 al centro (o un volto 132), titolo 25/600, la riga dell'autoscuola
 * col logo accanto al nome, una riga 14 grigia, la CTA nera 48 fissa in fondo e
 * il secondario grigio 40 sotto (16 fra i due). Niente raggi, aloni, stelle
 * filanti, capsule, icone attorno.
 *
 * - `top`: un comando in alto (es. «Esci» della sala d'attesa, `MomentPill`, o la X).
 * - `onPress`: si tocca la pagina per andare avanti (Rieccoti, Inviato, Sistemato).
 * - `hint`: senza bottoni, la riga grigia piccola in fondo («Tocca per tornare al fascicolo»).
 * - `track`: la linea nera piena del fascicolo sotto la barra (momento `fascicolo-fatto`).
 * - `confetti`: la manciata di coriandoli (scelta B) quando il momento entra.
 * - `refreshControl`: tirare giù per aggiornare (sala d'attesa).
 */
export const MOMENT_ART = ab(170);
/** Il volto protagonista (QR dell'istruttore), come la foto dell'alloggio nei momenti di Airbnb. */
export const MOMENT_FACE = ab(132);

type MomentSchool = { name: string; logoUrl?: string | null; after?: string } | null | undefined;

export function Moment({
  art,
  hero,
  title,
  line,
  school,
  cta,
  secondary,
  top,
  onPress,
  pressLabel,
  hint,
  track,
  confetti,
  refreshControl,
  enter = 'block',
  testID,
}: {
  /**
   * Entrata del centro: `block` (default) tutto insieme in scala 0,95; `light` icona, titolo e righe in
   * cascata leggera (scala 0,98, 50 ms fra l'uno e l'altro): la pagina finale dei flussi, che entra già
   * scorrendo come un passo (Tiziano 16/12/2026, come Airbnb).
   */
  enter?: 'block' | 'light';
  art?: ImageSourcePropType;
  /** Al posto dell'icona 3D: un volto (`Face` a `MOMENT_FACE`). */
  hero?: React.ReactNode;
  title: string;
  /** Una riga (al massimo due) 14 grigia sotto il titolo e sotto la riga dell'autoscuola. */
  line?: React.ReactNode;
  /** La riga dell'autoscuola: logo accanto al nome (`after` = il resto della frase, grigio). */
  school?: MomentSchool;
  cta?: { label: string; onPress: () => void; busy?: boolean; testID?: string } | null;
  secondary?: { label: string; onPress: () => void; disabled?: boolean; testID?: string } | null;
  top?: React.ReactNode;
  onPress?: () => void;
  pressLabel?: string;
  hint?: string | null;
  track?: boolean;
  confetti?: boolean;
  refreshControl?: React.ReactElement<RefreshControlProps>;
  testID?: string;
}) {
  const insets = useSafeAreaInsets();
  const bottom = Math.max(insets.bottom, ab(16)) + ab(8);
  const body = <MomentBody art={art} hero={hero} title={title} line={line} school={school} enter={enter} />;
  const content = (
    <>
      {top ? <View style={s.top}>{top}</View> : <View style={s.topEmpty} />}
      {track ? <View style={s.track} /> : null}
      {refreshControl ? (
        <ScrollView style={s.fill} contentContainerStyle={s.scroll} showsVerticalScrollIndicator={false} refreshControl={refreshControl}>
          {body}
        </ScrollView>
      ) : (
        <View style={s.fill}>{body}</View>
      )}
      {cta || secondary ? (
        <View style={[s.foot, { paddingBottom: bottom }]}>
          {cta ? <Button label={cta.label} onPress={cta.onPress} busy={cta.busy} testID={cta.testID ?? 'moment-cta'} /> : null}
          {secondary ? (
            <Button
              label={secondary.label}
              variant="secondary"
              disabled={secondary.disabled}
              onPress={secondary.onPress}
              testID={secondary.testID ?? 'moment-secondary'}
            />
          ) : null}
        </View>
      ) : hint ? (
        <Text style={[s.hint, { paddingBottom: bottom }]}>{hint}</Text>
      ) : null}
      {confetti ? <ConfettiBurst /> : null}
    </>
  );
  if (onPress) {
    return (
      <Pressable
        style={[s.root, { paddingTop: insets.top }]}
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={pressLabel ?? title}
        testID={testID}
      >
        {content}
      </Pressable>
    );
  }
  return (
    <View style={[s.root, { paddingTop: insets.top }]} testID={testID}>
      {content}
    </View>
  );
}

/**
 * Il centro del momento (icona o volto, titolo, riga dell'autoscuola, riga
 * grigia), senza barra né bottoni: lo usa anche il momento di pausa dentro il
 * guscio dei percorsi (`FlowShell`). Entra con la cascata v2: scala 0,95 → 1 e
 * opacità, 280 ms, senza rimbalzo.
 */
export function MomentBody({
  art,
  hero,
  title,
  line,
  school,
  style,
  enter = 'block',
}: {
  art?: ImageSourcePropType;
  hero?: React.ReactNode;
  title: string;
  line?: React.ReactNode;
  school?: MomentSchool;
  style?: StyleProp<ViewStyle>;
  /** Vedi `Moment`: `light` = cascata leggera di icona, titolo e righe. */
  enter?: 'block' | 'light';
}) {
  const light = enter === 'light';
  // In cascata leggera ogni pezzo entra da sé, 50 ms dopo il precedente; altrimenti il blocco intero.
  const piece = (i: number) => (light ? lightEnter(i) : undefined);
  return (
    <Animated.View entering={light ? undefined : ENTER} style={[s.body, style]}>
      <Animated.View entering={piece(0)}>{hero ?? (art ? <Icon3D source={art} size={MOMENT_ART} /> : null)}</Animated.View>
      <Animated.Text entering={piece(1)} style={s.title} accessibilityRole="header">
        {title}
      </Animated.Text>
      {school ? (
        <Animated.View entering={piece(2)}>
          <SchoolLine name={school.name} logoUrl={school.logoUrl} after={school.after} style={s.school} />
        </Animated.View>
      ) : null}
      {line ? (
        <Animated.Text entering={piece(school ? 3 : 2)} style={[s.line, school ? s.lineAfterSchool : null]}>
          {line}
        </Animated.Text>
      ) : null}
    </Animated.View>
  );
}

/** Il comando testuale in alto («Esci» della sala d'attesa, come la pagina d'invito di Airbnb): capsula grigia 40. */
export function MomentPill({ label, onPress, testID }: { label: string; onPress: () => void; testID?: string }) {
  return <Button label={label} variant="secondary" size="pill" onPress={onPress} testID={testID} />;
}

/**
 * Il segno dell'autoscuola: il logo (raggio 1/4) o, senza logo, le iniziali su
 * tondo grigio chiaro. 24 nella riga dei momenti, 16 nell'etichetta delle card.
 */
export function SchoolMark({ name, logoUrl, size = ab(24) }: { name: string; logoUrl?: string | null; size?: number }) {
  const [failed, setFailed] = useState(false);
  return logoUrl && !failed ? (
    <FadeImage
      source={{ uri: logoUrl }}
      style={{ width: size, height: size, borderRadius: size / 4 }}
      resizeMode="contain"
      onError={() => setFailed(true)}
    />
  ) : (
    <View style={[s.initials, { width: size, height: size, borderRadius: size / 2 }]}>
      <Text style={[s.initialsText, { fontSize: Math.max(7, Math.round(size * 0.42)) }]}>{initialsOf(name)}</Text>
    </View>
  );
}

/**
 * La riga dell'autoscuola (regola fissa: dove c'è il logo, SEMPRE il logo):
 * logo 24 raggio 6 accanto al nome nero, poi il resto della frase grigio
 * («Autoscuola Reglo ti aspetta»). Senza logo, le iniziali su tondo grigio
 * chiaro (mai il riquadro scuro).
 */
export function SchoolLine({
  name,
  logoUrl,
  after,
  style,
}: {
  name: string;
  logoUrl?: string | null;
  after?: string;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[s.schoolRow, style]}>
      <SchoolMark name={name} logoUrl={logoUrl} />
      <Text style={s.schoolText} numberOfLines={1}>
        <Text style={s.schoolName}>{name}</Text>
        {after ?? ''}
      </Text>
    </View>
  );
}

/**
 * Coriandoli, scelta B di Tiziano (15/12/2026): una manciata (14) che cade
 * dall'alto e sparisce in 1 s, poi niente. Solo transform e opacità, mai in
 * loop, «Riduci movimento» non li spegne.
 */
export function ConfettiBurst({ count = 14, seed = 7 }: { count?: number; seed?: number }) {
  const { width, height } = useWindowDimensions();
  const t = useSharedValue(0);
  useEffect(() => {
    t.value = withTiming(1, { duration: 1000, easing: Easing.out(Easing.quad), reduceMotion: ReduceMotion.Never });
  }, [t]);
  const pieces = useMemo(() => {
    let x = seed;
    const rnd = () => {
      x = (x * 9301 + 49297) % 233280;
      return x / 233280;
    };
    return Array.from({ length: count }, (_, i) => ({
      key: i,
      left: 16 + rnd() * (width - 32),
      top: height * (0.12 + rnd() * 0.18),
      fall: height * (0.12 + rnd() * 0.16),
      spin: (rnd() - 0.5) * 540,
      delay: rnd() * 0.25,
      color: CONFETTI[i % CONFETTI.length],
    }));
  }, [count, seed, width, height]);
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {pieces.map(({ key, ...p }) => (
        <Piece key={key} t={t} {...p} />
      ))}
    </View>
  );
}

function Piece({
  t,
  left,
  top,
  fall,
  spin,
  delay,
  color,
}: {
  t: SharedValue<number>;
  left: number;
  top: number;
  fall: number;
  spin: number;
  delay: number;
  color: string;
}) {
  const style = useAnimatedStyle(() => {
    const k = Math.min(1, Math.max(0, (t.value - delay) / (1 - delay)));
    return {
      opacity: k <= 0 ? 0 : k < 0.15 ? k / 0.15 : 1 - Math.max(0, (k - 0.55) / 0.45),
      transform: [{ translateY: fall * k }, { rotate: `${spin * k}deg` }],
    };
  });
  return <Animated.View style={[s.piece, { left, top, backgroundColor: color }, style]} />;
}

const CONFETTI = ['#F4B740', '#E8603C', '#F28C28', '#7BB661', '#F6D365', '#E9A3B5'];
const ENTER = new Keyframe({
  0: { opacity: 0, transform: [{ scale: 0.95 }] },
  100: { opacity: 1, transform: [{ scale: 1 }], easing: Easing.bezier(0.22, 1, 0.36, 1) },
})
  .duration(280)
  .reduceMotion(ReduceMotion.Never);

/** Cascata leggera (pagina finale dei flussi): scala 0,98 e opacità, 280 ms, 50 ms fra un pezzo e l'altro. */
const lightEnter = (i: number) =>
  new Keyframe({
    0: { opacity: 0, transform: [{ scale: 0.98 }] },
    100: { opacity: 1, transform: [{ scale: 1 }], easing: Easing.bezier(0.2, 0, 0, 1) },
  })
    .delay(i * 50)
    .duration(280)
    .reduceMotion(ReduceMotion.Never);

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: V2.bg },
  fill: { flex: 1 },
  scroll: { flexGrow: 1 },
  // Anteprime 009: barra 52 sotto l'ora, comando a 16 dal bordo.
  top: { height: ab(52), paddingHorizontal: ab(16), flexDirection: 'row', alignItems: 'center' },
  topEmpty: { height: ab(52) },
  track: { height: 2, marginHorizontal: V2_GUTTER, borderRadius: 1, backgroundColor: V2.ink },
  body: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: V2_GUTTER, paddingBottom: ab(40) },
  title: { ...V2_TYPE.title, textAlign: 'center', marginTop: ab(32) },
  line: { ...V2_TYPE.meta, lineHeight: ab(20), textAlign: 'center', marginTop: ab(8), maxWidth: ab(320) },
  lineAfterSchool: { marginTop: ab(8) },
  school: { marginTop: ab(16) },
  hint: { fontFamily: V2_FONT.regular, fontSize: 13, lineHeight: 18, color: V2.ink3, textAlign: 'center' },
  // Primaria e secondario a 12 l'uno dall'altro, come il foglio di Airbnb (piano 011).
  foot: { paddingHorizontal: V2_GUTTER, gap: ab(12) },
  schoolRow: { flexDirection: 'row', alignItems: 'center', gap: ab(8), maxWidth: '100%' },
  initials: { backgroundColor: V2.fill, alignItems: 'center', justifyContent: 'center' },
  initialsText: { fontFamily: V2_FONT.medium, color: V2.ink },
  schoolText: { ...V2_TYPE.meta, lineHeight: ab(20), flexShrink: 1 },
  schoolName: { color: V2.ink },
  piece: { position: 'absolute', width: 7, height: 11, borderRadius: 2 },
});
