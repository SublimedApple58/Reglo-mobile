import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { Button, IconButton } from './v2';
import { V2, V2_TYPE, ab } from '../theme/v2';
import { SOFT_LAYOUT, SOFT_SWAP_IN, SOFT_SWAP_OUT } from '../utils/motion';

export type TimeRange = { startMinutes: number; endMinutes: number; locationId?: string | null };

export type RangesEditorProps = {
  ranges: TimeRange[];
  onChange: (ranges: TimeRange[]) => void;
  onPickTime: (index: number, field: 'start' | 'end') => void;
  onAddRange: () => void;
  disabled?: boolean;
  /**
   * REG-705c: con la disponibilità per luogo, sotto «Fascia N» c'è il luogo
   * (nome, o «Tutti i luoghi») che apre la scelta. Assente = editor di prima.
   */
  locationLabel?: (range: TimeRange) => string | null;
  onPickLocation?: (index: number) => void;
};

const pad = (n: number) => String(n).padStart(2, '0');
const fmtMin = (m: number) => pad(Math.floor(m / 60)) + ':' + pad(m % 60);

/**
 * Fasce orarie — v2 (fase Agenda-M, 13/12/2026): una riga per fascia senza
 * card («Fascia 1» 16/600, sotto il luogo se serve), inizio e fine come due
 * campi v2 (filo grigio, raggio 12) premibili, la X nel tondo grigio piccolo
 * per toglierla; «Aggiungi fascia» bottone secondario. Usato da Disponibilità
 * (publish-day, availability-exception) e da InstructorManageScreen.
 */
export default function RangesEditor({ ranges, onChange, onPickTime, onAddRange, disabled = false, locationLabel, onPickLocation }: RangesEditorProps) {
  const canRemove = ranges.length > 1;

  return (
    <Animated.View layout={SOFT_LAYOUT} style={styles.container}>
      {ranges.map((range, index) => (
        <RangeRow
          key={index}
          index={index}
          range={range}
          disabled={disabled}
          onPickTime={onPickTime}
          onRemove={canRemove ? () => onChange(ranges.filter((_, i) => i !== index)) : undefined}
          location={onPickLocation ? { label: locationLabel?.(range) ?? null, onPress: () => onPickLocation(index) } : undefined}
        />
      ))}
      <Button label="Aggiungi fascia" variant="secondary" size="medium" onPress={onAddRange} disabled={disabled} style={styles.add} testID="range-add" />
    </Animated.View>
  );
}

function RangeRow({
  index,
  range,
  disabled,
  onPickTime,
  onRemove,
  location,
}: {
  index: number;
  range: TimeRange;
  disabled: boolean;
  onPickTime: (index: number, field: 'start' | 'end') => void;
  onRemove?: () => void;
  location?: { label: string | null; onPress: () => void };
}) {
  return (
    <Animated.View entering={SOFT_SWAP_IN} exiting={SOFT_SWAP_OUT} style={styles.row}>
      <View style={styles.labelCol}>
        <Text style={styles.label}>Fascia {index + 1}</Text>
        {location ? (
          <Pressable
            onPress={location.onPress}
            disabled={disabled}
            hitSlop={8}
            style={({ pressed }) => [styles.locRow, pressed && styles.pressed]}
            accessibilityRole="button"
            accessibilityLabel={`Luogo della fascia ${index + 1}, ${location.label ?? 'Tutti i luoghi'}`}
            testID={`range-location-${index}`}
          >
            <Text style={styles.loc} numberOfLines={1}>{location.label ?? 'Tutti i luoghi'}</Text>
            <Ionicons name="chevron-forward" size={13} color={V2.ink2} />
          </Pressable>
        ) : null}
      </View>
      <TimeValue value={fmtMin(range.startMinutes)} label={`Inizio fascia ${index + 1}`} onPress={() => onPickTime(index, 'start')} disabled={disabled} />
      <Text style={styles.dash}>–</Text>
      <TimeValue value={fmtMin(range.endMinutes)} label={`Fine fascia ${index + 1}`} onPress={() => onPickTime(index, 'end')} disabled={disabled} />
      {onRemove ? <IconButton icon="close" size="sm" onPress={onRemove} label={`Rimuovi fascia ${index + 1}`} style={styles.remove} /> : null}
    </Animated.View>
  );
}

function TimeValue({ value, label, onPress, disabled }: { value: string; label: string; onPress: () => void; disabled: boolean }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [styles.time, pressed && styles.pressed]}
      accessibilityRole="button"
      accessibilityLabel={`${label}, ${value}`}
    >
      <Text style={styles.timeText}>{value}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {},
  row: { flexDirection: 'row', alignItems: 'center', gap: ab(8), minHeight: ab(72), paddingVertical: ab(10) },
  labelCol: { flex: 1, minWidth: 0 },
  label: { ...V2_TYPE.rowTitle },
  locRow: { flexDirection: 'row', alignItems: 'center', gap: 2, marginTop: 2, alignSelf: 'flex-start', maxWidth: '100%' },
  loc: { ...V2_TYPE.meta, flexShrink: 1 },
  time: { height: ab(48), minWidth: ab(76), borderRadius: 12, borderWidth: 1, borderColor: '#B0B0B0', paddingHorizontal: ab(12), alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.55 },
  timeText: { ...V2_TYPE.body, color: V2.ink, fontVariant: ['tabular-nums'] },
  dash: { ...V2_TYPE.callout },
  remove: { marginLeft: ab(4) },
  add: { alignSelf: 'flex-start', marginTop: ab(12) },
});
