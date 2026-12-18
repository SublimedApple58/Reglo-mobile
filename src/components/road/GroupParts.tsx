import React from 'react';
import { Image, Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Svg, { Path } from 'react-native-svg';

import { SHEET_NIGHT, useSheetNight } from '../../theme/night';
import { Face } from '../v2';
import { V2, V2_TYPE, ab } from '../../theme/v2';
import { moto34Art, YARD_HERO_ART, YARD_SYMBOL } from '../../road/markerArt';
import { firstNameOf } from '../../road/group';
import * as Haptics from '../../utils/haptics';

/**
 * REG-801 Road di gruppo — pezzi condivisi dai fogli e dalle schermate
 * (anteprime approvate da Tiziano il 29/11/2026, `plans/road/reg-801/`).
 */

/**
 * v2 (13/12/2026) — riga di una persona del gruppo nei fogli di Road, come le
 * righe-persona di Airbnb («Messaggi», ospiti): niente card, volto 48, nome
 * 16/600, sotto il grigio 14; a destra il segno (spunta, «⋯», «È qui»).
 * Assente = volto e nome attenuati, resta premibile. Scura sopra Road di notte.
 */
export const GroupRowV2 = React.memo(function GroupRowV2({
  person,
  leading,
  title,
  subtitle,
  second,
  secondStrong,
  muted,
  trailing,
  onPress,
  selected,
  accessibilityLabel,
  testID,
}: {
  /** Volto; senza = nessun volto (es. «Nessuno alla guida»: cerchio grigio vuoto). */
  person?: { studentId: string; name: string } | null;
  /** Al posto del volto (piazzale: la moto 3D dell'allievo). */
  leading?: React.ReactNode;
  title: string;
  subtitle?: string | null;
  /** Seconda riga grigia (riepilogo: lo stato del pagellino); `secondStrong` = in nero, è da fare. */
  second?: string | null;
  secondStrong?: boolean;
  muted?: boolean;
  trailing?: React.ReactNode;
  onPress?: () => void;
  selected?: boolean;
  accessibilityLabel?: string;
  testID?: string;
}) {
  const night = useSheetNight();
  const body = (
    <>
      <View style={muted && s.rowDim}>
        {leading ? (
          leading
        ) : person ? (
          <Face userId={person.studentId} name={person.name} size={ab(48)} />
        ) : (
          <View style={[v.noFace, night && n.noFace]}>
            <Ionicons name="pause" size={20} color={night ? SHEET_NIGHT.ink : V2.ink} />
          </View>
        )}
      </View>
      <View style={s.rowMain}>
        <Text style={[v.title, night && n.ink, muted && (night ? n.ink4 : v.muted)]} numberOfLines={1}>{title}</Text>
        {subtitle ? <Text style={[v.sub, night && n.ink3]} numberOfLines={1}>{subtitle}</Text> : null}
        {second ? (
          <Text style={[v.sub, v.second, night && n.ink3, secondStrong && (night ? n.ink : v.strong)]} numberOfLines={1}>{second}</Text>
        ) : null}
      </View>
      {trailing}
    </>
  );
  if (!onPress) return <View style={v.row} testID={testID}>{body}</View>;
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [v.row, pressed && v.pressed]}
      accessibilityRole="button"
      accessibilityState={selected === undefined ? undefined : { selected }}
      accessibilityLabel={accessibilityLabel ?? [title, subtitle, second].filter(Boolean).join(', ')}
      testID={testID}
    >
      {body}
    </Pressable>
  );
});

const v = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: ab(16), paddingVertical: ab(10), minHeight: 44 },
  pressed: { opacity: 0.55 },
  noFace: { width: ab(48), height: ab(48), borderRadius: ab(24), backgroundColor: V2.fill, alignItems: 'center', justifyContent: 'center' },
  title: { ...V2_TYPE.rowTitle },
  muted: { color: V2.ink3 },
  sub: { ...V2_TYPE.rowDetail, fontSize: ab(14), lineHeight: ab(18), marginTop: 3 },
  second: { marginTop: 1 },
  strong: { color: V2.ink },
});

export type WhoPerson = { studentId: string; name: string; sub?: string | null };

/**
 * Riga di volti da scegliere (anello nero su quello scelto, nome sotto): in
 * «Segnala» l'allievo della segnalazione, nel pagellino l'allievo che si valuta.
 */
export const GroupWhoRow = React.memo(function GroupWhoRow({
  people,
  value,
  onChange,
  hint,
  style,
  faceSize,
}: {
  /** Diametro dei volti (default 48; pagellino di Road 56, tavola 7c del piano 020). */
  faceSize?: number;
  people: readonly WhoPerson[];
  value: string | null;
  onChange: (studentId: string) => void;
  /** A destra, in grigio (es. «Luca è alla guida»). */
  hint?: string | null;
  style?: StyleProp<ViewStyle>;
}) {
  const night = useSheetNight();
  return (
    <View style={[s.who, style]} accessibilityRole="radiogroup">
      {people.map((p) => {
        const on = p.studentId === value;
        return (
          <Pressable
            key={p.studentId}
            onPress={() => {
              if (on) return;
              Haptics.selectionAsync().catch(() => undefined);
              onChange(p.studentId);
            }}
            hitSlop={6}
            style={s.wp}
            accessibilityRole="radio"
            accessibilityState={{ selected: on }}
            accessibilityLabel={p.name}
            testID={`road-who-${p.studentId}`}
          >
            {/* v2: volto piatto; la scelta è un anello nero staccato di 2 (come i volti scelti di Airbnb). */}
            <View style={[s.ring, on && (night ? n.ringOn : s.ringOn)]}>
              <Face userId={p.studentId} name={p.name} size={faceSize ?? ab(48)} />
            </View>
            <Text style={[s.wpTx, night && n.ink3, on && (night ? n.ink : s.wpOn)]} numberOfLines={1}>
              {firstNameOf(p.name)}
            </Text>
            {p.sub ? <Text style={[s.wpSub, night && n.ink4]} numberOfLines={1}>{p.sub}</Text> : null}
          </Pressable>
        );
      })}
      {hint ? <Text style={[s.whoHint, night && n.ink3]} numberOfLines={2}>{hint}</Text> : null}
    </View>
  );
});

/** Volti sovrapposti (testata del gruppo): gli assenti attenuati. */
export const GroupAvatarStack = React.memo(function GroupAvatarStack({
  people,
  size = 34,
}: {
  people: ReadonlyArray<{ studentId: string; name: string; dim?: boolean }>;
  size?: number;
}) {
  return (
    <View style={s.stack}>
      {people.slice(0, 4).map((p, i) => (
        <View key={p.studentId} style={[s.stackItem, { marginLeft: i ? -10 : 0, borderRadius: size / 2 + 2 }, p.dim && s.dim]}>
          <Face userId={p.studentId} name={p.name} size={size} />
        </View>
      ))}
    </View>
  );
});

/** La moto 3D dell'allievo, nel colore del suo veicolo. */
export function GroupMoto({
  color,
  seed,
  size = 58,
  style,
}: {
  color?: string | null;
  seed?: string | null;
  size?: number;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[{ width: size, height: size, marginLeft: -6, marginRight: -2 }, style]}>
      <Image source={moto34Art(color, seed)} style={{ width: size, height: size }} resizeMode="contain" fadeDuration={0} />
    </View>
  );
}

/**
 * Hero del piazzale. Con l'illustrazione (`YARD_HERO_ART`) è un'immagine; finché
 * non c'è, la scena PROVVISORIA delle anteprime: lastra chiara in prospettiva,
 * scia tratteggiata, due birilli e la moto (oggetti 3D già approvati).
 */
export const YardHero = React.memo(function YardHero({ height = 260, style }: { height?: number; style?: StyleProp<ViewStyle> }) {
  if (YARD_HERO_ART) {
    return (
      <View style={[{ height }, style]} pointerEvents="none">
        <Image source={YARD_HERO_ART} style={{ width: '100%', height }} resizeMode="contain" fadeDuration={0} />
      </View>
    );
  }
  // Proporzioni delle anteprime (scena larga 346, alta 176 nel foglio).
  const k = height / 176;
  return (
    <View style={[{ height, alignItems: 'center' }, style]} pointerEvents="none" testID="road-yard-hero">
      <View style={{ width: 346 * k, height }}>
        <View
          style={[
            hero.slab,
            { left: 12 * k, right: 12 * k, top: 26 * k, height: 132 * k, borderRadius: 44 * k, transform: [{ perspective: 700 }, { rotateX: '38deg' }] },
          ]}
        >
          <Svg width="100%" height="100%" viewBox="0 0 300 150">
            <Path
              d="M22 112 C70 60 96 132 142 86 S212 52 258 70"
              fill="none"
              stroke="#FFFFFF"
              strokeWidth={5}
              strokeDasharray="12 12"
              strokeLinecap="round"
            />
          </Svg>
        </View>
        <View style={[hero.bush, { left: 44 * k, top: 26 * k, width: 38 * k, height: 34 * k, borderRadius: 19 * k }]} />
        <Image source={YARD_SYMBOL} style={{ position: 'absolute', left: 106 * k, top: 20 * k, width: 72 * k, height: 72 * k }} resizeMode="contain" fadeDuration={0} />
        <Image source={YARD_SYMBOL} style={{ position: 'absolute', left: 30 * k, top: 44 * k, width: 86 * k, height: 86 * k }} resizeMode="contain" fadeDuration={0} />
        <Image source={moto34Art('rosso')} style={{ position: 'absolute', right: 20 * k, top: 0, width: 138 * k, height: 138 * k }} resizeMode="contain" fadeDuration={0} />
      </View>
    </View>
  );
});

const hero = StyleSheet.create({
  slab: {
    position: 'absolute',
    backgroundColor: '#F3EBDE',
    borderWidth: 3,
    borderColor: 'rgba(255,255,255,0.9)',
    boxShadow: '0px 18px 26px -16px rgba(120,95,60,0.35)',
    overflow: 'hidden',
  },
  bush: { position: 'absolute', backgroundColor: '#63BB88' },
});

const s = StyleSheet.create({
  rowDim: { opacity: 0.45 },
  rowMain: { flex: 1, minWidth: 0 },
  who: { flexDirection: 'row', alignItems: 'flex-start', gap: 16, marginTop: 2, marginBottom: 16 },
  wp: { alignItems: 'center', gap: 5, maxWidth: 72 },
  ring: { padding: 2, borderRadius: 999, borderWidth: 2, borderColor: 'transparent' },
  ringOn: { borderColor: V2.ink },
  wpTx: { ...V2_TYPE.footnote },
  wpOn: { color: V2.ink, fontFamily: V2_TYPE.rowTitle.fontFamily },
  wpSub: { ...V2_TYPE.footnote, fontSize: 12, color: V2.ink3, marginTop: -3 },
  whoHint: { ...V2_TYPE.footnote, flex: 1, textAlign: 'right', marginTop: 17 },
  stack: { flexDirection: 'row' },
  stackItem: { borderWidth: 2, borderColor: '#FFFFFF', backgroundColor: '#FFFFFF' },
  dim: { opacity: 0.4 },
});

const n = StyleSheet.create({
  noFace: { backgroundColor: SHEET_NIGHT.surface },
  ringOn: { borderColor: SHEET_NIGHT.ink },
  ink: { color: SHEET_NIGHT.ink },
  ink3: { color: SHEET_NIGHT.ink3 },
  ink4: { color: SHEET_NIGHT.ink4 },
});
