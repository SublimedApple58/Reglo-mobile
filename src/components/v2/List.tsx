import React from 'react';
import { Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { V2, V2_GUTTER, V2_TYPE } from '../../theme/v2';

/**
 * Righe semplici del Profilo e delle impostazioni di Airbnb (§V2.0, pattern
 * «Profilo»): niente card, niente icone, voce 17 regular `#222` (misure di
 * tocco: alta almeno 56, toccabile per intero), sottotitolo 15 grigio, valore
 * grigio a destra, chevron sottile, filo `#EBEBEB` fra le righe. Sezione =
 * titolo 18 bold (`headline`) a 32 dal blocco sopra.
 */
export function ListSection({ title, children, first }: { title?: string; children: React.ReactNode; first?: boolean }) {
  const rows = React.Children.toArray(children).filter(Boolean);
  return (
    <View style={[s.section, first && s.sectionFirst]}>
      {title ? (
        <Text style={s.title} accessibilityRole="header">
          {title}
        </Text>
      ) : null}
      {rows.map((row, i) => (
        <View key={(React.isValidElement(row) && row.key) || i}>
          {i > 0 ? <View style={s.line} /> : null}
          {row}
        </View>
      ))}
    </View>
  );
}

export function ListRow({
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
}: {
  label: string;
  subtitle?: React.ReactNode;
  /** Sottotitolo nero: c'è qualcosa da fare. */
  subtitleTodo?: boolean;
  value?: string | null;
  onPress?: () => void;
  noChevron?: boolean;
  danger?: boolean;
  disabled?: boolean;
  /** Interruttore a destra; `null` = stato non ancora letto (spento e fermo, niente rotella). */
  toggle?: { value: boolean | null; busy?: boolean; onChange: (v: boolean) => void };
  testID?: string;
}) {
  const body = (
    <>
      <View style={s.texts}>
        <Text style={[s.label, danger && s.danger]} numberOfLines={1}>
          {label}
        </Text>
        {subtitle == null || subtitle === '' ? null : typeof subtitle === 'string' ? (
          <Text style={[s.sub, subtitleTodo && s.subTodo]} numberOfLines={1}>
            {subtitle}
          </Text>
        ) : (
          <View style={s.subNode}>{subtitle}</View>
        )}
      </View>
      {value ? (
        <Text style={s.value} numberOfLines={1}>
          {value}
        </Text>
      ) : null}
      {toggle ? (
        <Switch
          value={!!toggle.value}
          disabled={toggle.value === null || toggle.busy}
          onValueChange={toggle.onChange}
          trackColor={{ true: V2.ink, false: V2.lineStrong }}
          ios_backgroundColor={V2.lineStrong}
          accessibilityLabel={label}
          testID={testID ? `${testID}-toggle` : undefined}
        />
      ) : onPress && !noChevron ? (
        <Ionicons name="chevron-forward" size={18} color={V2.ink} />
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
      style={({ pressed }) => [s.row, pressed && s.pressed, disabled && s.disabled]}
      accessibilityRole="button"
      accessibilityLabel={label}
      testID={testID}
    >
      {body}
    </Pressable>
  );
}

const s = StyleSheet.create({
  section: { paddingHorizontal: V2_GUTTER, marginTop: 32 },
  sectionFirst: { marginTop: 0 },
  title: { ...V2_TYPE.headline, marginBottom: 4 },
  line: { height: StyleSheet.hairlineWidth * 2, backgroundColor: V2.line },
  row: { flexDirection: 'row', alignItems: 'center', minHeight: 56, paddingVertical: 14, gap: 12 },
  pressed: { opacity: 0.55 },
  disabled: { opacity: 0.45 },
  texts: { flex: 1, minWidth: 0 },
  label: { ...V2_TYPE.body, fontSize: 17, lineHeight: 22, letterSpacing: -0.3 },
  danger: { color: '#C13515' },
  sub: { ...V2_TYPE.callout, marginTop: 2 },
  subTodo: { color: V2.ink, fontFamily: V2_TYPE.bodyStrong.fontFamily },
  subNode: { marginTop: 6 },
  value: { ...V2_TYPE.callout, fontSize: 17, lineHeight: 22, flexShrink: 1, maxWidth: '62%' },
});
