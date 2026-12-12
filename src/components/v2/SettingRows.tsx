import React from 'react';
import { Pressable, StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { Toggle } from './Toggle';
import { V2, V2_TYPE, ab } from '../../theme/v2';
import { V2_FONT } from '../../theme/fonts';

/**
 * Righe delle impostazioni nei fogli v2 (12/12/2026), come le righe di
 * Airbnb in «Impostazioni» e nei filtri: titolo 16/600, descrizione grigia 16
 * sotto, comando a destra; niente fili né riquadri. Una sola implementazione
 * al posto delle `SettingToggleRow`/`SettingValueRow`/`SettingStepperRow` clay.
 */

/** Titolo + descrizione + interruttore. La riga intera non è un tocco: il comando è l'interruttore. */
export function ToggleRow({
  title,
  subtitle,
  value,
  onChange,
  testID,
}: {
  title: string;
  subtitle?: string | null;
  value: boolean;
  onChange: (v: boolean) => void;
  testID?: string;
}) {
  return (
    <View style={s.row}>
      <View style={s.texts}>
        <Text style={s.title}>{title}</Text>
        {subtitle ? <Text style={s.sub}>{subtitle}</Text> : null}
      </View>
      <Toggle value={value} onChange={onChange} label={title} testID={testID} />
    </View>
  );
}

/** Riga che apre un foglio: titolo, valore grigio sotto, freccia. La riga intera è il comando. */
export function ValueRow({
  title,
  value,
  empty,
  onPress,
  testID,
}: {
  title: string;
  value?: string | null;
  /** Il valore è un segnaposto («Scegli»): più chiaro. */
  empty?: boolean;
  onPress: () => void;
  testID?: string;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [s.row, pressed && s.pressed]}
      accessibilityRole="button"
      accessibilityLabel={value ? `${title}, ${value}` : title}
      testID={testID}
    >
      <View style={s.texts}>
        <Text style={s.title}>{title}</Text>
        {value ? <Text style={[s.sub, empty && s.subEmpty]}>{value}</Text> : null}
      </View>
      <Ionicons name="chevron-forward" size={20} color={V2.ink2} />
    </Pressable>
  );
}

/** Contatore − n + degli ospiti di Airbnb: cerchi bordati 32, il numero in mezzo. */
export function Stepper({
  value,
  min,
  max,
  onChange,
  format,
  label,
  testID,
}: {
  value: number;
  min: number;
  max: number;
  onChange: (v: number) => void;
  format?: (v: number) => string;
  label: string;
  testID?: string;
}) {
  const step = (d: number) => {
    const next = Math.min(max, Math.max(min, value + d));
    if (next === value) return;
    Haptics.selectionAsync().catch(() => {});
    onChange(next);
  };
  const btn = (d: number, off: boolean, icon: 'remove' | 'add', id: string) => (
    <Pressable
      onPress={() => step(d)}
      disabled={off}
      hitSlop={6}
      style={({ pressed }) => [s.stepBtn, off && s.stepBtnOff, pressed && s.pressed]}
      accessibilityRole="button"
      accessibilityLabel={`${d < 0 ? 'Meno' : 'Più'} ${label}`}
      testID={testID ? `${testID}-${id}` : undefined}
    >
      <Ionicons name={icon} size={16} color={off ? V2.line : V2.ink2} />
    </Pressable>
  );
  return (
    <View style={s.stepper} accessibilityRole="adjustable" accessibilityLabel={label} accessibilityValue={{ text: format ? format(value) : String(value) }}>
      {btn(-1, value <= min, 'remove', 'minus')}
      <Text style={s.stepValue} testID={testID ? `${testID}-value` : undefined}>
        {format ? format(value) : value}
      </Text>
      {btn(1, value >= max, 'add', 'plus')}
    </View>
  );
}

/** Titolo (+ descrizione) a sinistra, contatore a destra. */
export function StepperRow({
  title,
  subtitle,
  ...stepper
}: { title: string; subtitle?: string | null } & Omit<React.ComponentProps<typeof Stepper>, 'label'>) {
  return (
    <View style={s.row}>
      <View style={s.texts}>
        <Text style={s.title}>{title}</Text>
        {subtitle ? <Text style={s.sub}>{subtitle}</Text> : null}
      </View>
      <Stepper label={title} {...stepper} />
    </View>
  );
}

/** Campo di ricerca nei fogli: grigio tenue, lente a sinistra (la ricerca dei messaggi di Airbnb). */
export function SearchField(props: TextInputProps) {
  return (
    <View style={s.search}>
      <Ionicons name="search" size={18} color={V2.ink} />
      <TextInput
        placeholderTextColor={V2.ink3}
        returnKeyType="search"
        autoCapitalize="none"
        autoCorrect={false}
        clearButtonMode="while-editing"
        {...props}
        style={[s.searchInput, props.style]}
      />
    </View>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: ab(16), paddingVertical: ab(14), minHeight: 56 },
  pressed: { opacity: 0.55 },
  texts: { flex: 1, minWidth: 0 },
  title: { ...V2_TYPE.rowTitle },
  sub: { ...V2_TYPE.rowDetail, marginTop: 4 },
  subEmpty: { color: V2.ink3 },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: ab(12) },
  stepBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#B0B0B0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepBtnOff: { borderColor: V2.line },
  stepValue: { ...V2_TYPE.body, minWidth: 40, textAlign: 'center', fontVariant: ['tabular-nums'] },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    height: 48,
    borderRadius: 24,
    paddingHorizontal: 18,
    backgroundColor: '#F7F7F7',
  },
  searchInput: { flex: 1, fontFamily: V2_FONT.regular, fontSize: 16, color: V2.ink, paddingVertical: 0 },
});
