import React from 'react';
import { V2 } from '../theme/v2';
import { LoadingDots } from '../components/v2/LoadingDots';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { CLAY, CLAY_SHADOW } from '../theme/clay';
import { CLAY_ROW_PRESSED } from '../components/clay/ClayList';
import { ClayToggle } from '../components/clay/ClayToggle';

/**
 * REG-966 — i pezzi del Profilo allievo con le misure dell'anteprima
 * approvata (plans/gestionale/007, anteprime 03–15): card bianca a raggio 28,
 * righe alte 62 con testo a 17, valore grigio a destra, chevron sottile,
 * separatori interni. Lo scroll ha già 20 di margine: la card esce di 4 per
 * stare a 16 dal bordo, i titoli rientrano di 4 per stare a 24.
 */

export const PROFILE_DANGER = '#C13515';
const INK3 = '#6A6A6A';
const HAIR = 'rgba(17,17,17,0.07)';

export function ProfileChevron() {
  return (
    <Svg width={9} height={15} viewBox="0 0 9 15">
      <Path d="M1.5 1.5l6 6-6 6" fill="none" stroke="#BDBDBD" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

export function ProfileCard({ children }: { children: React.ReactNode }) {
  const rows = React.Children.toArray(children).filter(Boolean);
  return (
    <View style={[s.card, CLAY_SHADOW.raise]}>
      <View style={s.clip}>
        {rows.map((row, i) => (
          <View key={(React.isValidElement(row) && row.key) || i}>
            {i > 0 ? <View style={s.divider} /> : null}
            {row}
          </View>
        ))}
      </View>
    </View>
  );
}

export function ProfileSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View>
      <Text style={s.sectionTitle} accessibilityRole="header">
        {title}
      </Text>
      {children}
    </View>
  );
}

type RowProps = {
  label: string;
  subtitle?: React.ReactNode;
  /** Sottotitolo in nero e più pieno: c'è qualcosa da fare. */
  subtitleTodo?: boolean;
  value?: string | null;
  onPress?: () => void;
  /** Riga premibile senza chevron (Esci, Elimina account). */
  noChevron?: boolean;
  danger?: boolean;
  disabled?: boolean;
  /** Interruttore a destra; `null` = stato ancora da leggere (rotella). */
  toggle?: { value: boolean | null; busy?: boolean; onChange: (v: boolean) => void };
  testID?: string;
};

export function ProfileRow({
  label,
  subtitle,
  subtitleTodo,
  value,
  onPress,
  noChevron,
  danger,
  disabled,
  toggle,
  testID,
}: RowProps) {
  const body = (
    <>
      <View style={s.texts}>
        <Text style={[s.label, danger && s.danger]} numberOfLines={1}>
          {label}
        </Text>
        {subtitle == null || subtitle === '' ? null : typeof subtitle === 'string' ? (
          <Text style={[s.subtitle, subtitleTodo && s.subtitleTodo]} numberOfLines={1}>
            {subtitle}
          </Text>
        ) : (
          <View style={s.subtitleNode}>{subtitle}</View>
        )}
      </View>
      {value ? (
        <Text style={s.value} numberOfLines={1}>
          {value}
        </Text>
      ) : null}
      {toggle ? (
        toggle.value === null || toggle.busy ? (
          <View style={s.toggleSpin}>
            <LoadingDots color={INK3} />
          </View>
        ) : (
          <ClayToggle value={toggle.value} onValueChange={toggle.onChange} accessibilityLabel={label} testID={testID ? `${testID}-toggle` : undefined} />
        )
      ) : onPress && !noChevron ? (
        <ProfileChevron />
      ) : null}
    </>
  );
  if (!onPress || toggle) {
    return (
      <View style={s.row} testID={testID}>
        {body}
      </View>
    );
  }
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [s.row, pressed && CLAY_ROW_PRESSED, disabled && s.disabled]}
      accessibilityRole="button"
      accessibilityLabel={label}
      testID={testID}
    >
      {body}
    </Pressable>
  );
}

/** Riga di sola lettura dei dati: etichetta grigia sopra, valore sotto. */
export function ProfileFieldRow({ label, value, testID }: { label: string; value: string; testID?: string }) {
  return (
    <View style={s.row} testID={testID}>
      <View style={s.texts}>
        <Text style={s.fieldLabel}>{label}</Text>
        <Text style={s.label} selectable>
          {value}
        </Text>
      </View>
    </View>
  );
}

export function ProfileNote({ children, top = 10 }: { children: React.ReactNode; top?: number }) {
  return <Text style={[s.note, { paddingTop: top }]}>{children}</Text>;
}

const s = StyleSheet.create({
  card: { marginHorizontal: -4, backgroundColor: CLAY.surface, borderRadius: 28 },
  clip: { borderRadius: 28, overflow: 'hidden' },
  divider: { position: 'absolute', top: 0, left: 24, right: 20, height: 1, backgroundColor: HAIR, zIndex: 1 },
  sectionTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: V2.ink,
    letterSpacing: -0.3,
    paddingHorizontal: 4,
    marginTop: 30,
    marginBottom: 12,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 62,
    paddingTop: 12,
    paddingBottom: 12,
    paddingLeft: 24,
    paddingRight: 20,
  },
  disabled: { opacity: 0.5 },
  texts: { flex: 1, minWidth: 0 },
  label: { fontSize: 17, fontWeight: '400', color: V2.ink, letterSpacing: -0.2 },
  danger: { color: PROFILE_DANGER },
  subtitle: { fontSize: 15, color: INK3, marginTop: 2 },
  subtitleTodo: { color: V2.ink, fontWeight: '600' },
  subtitleNode: { marginTop: 6 },
  fieldLabel: { fontSize: 15, color: INK3, marginBottom: 2 },
  value: { fontSize: 17, color: INK3, marginRight: 8, flexShrink: 1, maxWidth: '62%' },
  toggleSpin: { width: 51, height: 31, alignItems: 'center', justifyContent: 'center' },
  note: { fontSize: 13, lineHeight: 18, color: INK3, paddingHorizontal: 4 },
});
