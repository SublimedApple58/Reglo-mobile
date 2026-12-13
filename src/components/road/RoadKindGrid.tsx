import React from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { markerArt } from '../../road/markerArt';
import { V2, V2_RADIUS_SMALL, V2_TYPE, ab } from '../../theme/v2';
import { SHEET_NIGHT, useSheetNight } from '../../theme/night';

export type RoadKindItem = { kind: string; label: string };

/**
 * v2 (12/12/2026) — la scelta del tipo di segnalazione come la scelta del
 * tipo di alloggio di Airbnb («Quale di queste opzioni descrive meglio…»):
 * riquadri piatti a tre colonne con il filo grigio, raggio 12, l'icona in alto
 * a sinistra e il nome 14 sotto; quello scelto ha il filo nero da 2. Un tocco
 * sceglie. Niente ombre, niente quadrati clay.
 */
export function RoadKindGrid({
  items,
  value,
  onPick,
  disabled,
  pendingKind,
  testIDPrefix = 'road-kind',
}: {
  items: RoadKindItem[];
  value?: string | null;
  onPick: (kind: string) => void;
  disabled?: boolean;
  /** Il tipo appena toccato che si sta salvando: resta scelto, gli altri si spengono. */
  pendingKind?: string | null;
  testIDPrefix?: string;
}) {
  const night = useSheetNight();
  return (
    <View style={s.grid}>
      {items.map((item) => {
        const on = pendingKind ? item.kind === pendingKind : item.kind === value;
        const off = !!pendingKind && !on;
        return (
          <Pressable
            key={item.kind}
            onPress={() => onPick(item.kind)}
            disabled={disabled}
            style={({ pressed }) => [s.tile, night && sn.tile, on && s.tileOn, on && night && sn.tileOn, off && s.off, pressed && s.pressed]}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            accessibilityLabel={item.label}
            testID={`${testIDPrefix}-${item.kind}`}
          >
            <Image source={markerArt(item.kind)} style={s.img} resizeMode="contain" />
            <Text style={[s.label, night && sn.ink]} numberOfLines={2}>{item.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const GAP = ab(12);

const s = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: GAP },
  tile: {
    width: `${(100 - 2) / 3}%` as const,
    flexGrow: 1,
    flexBasis: '30%',
    maxWidth: '32%',
    minHeight: ab(96),
    borderRadius: V2_RADIUS_SMALL,
    borderWidth: 1,
    borderColor: V2.lineStrong,
    padding: ab(14),
    justifyContent: 'space-between',
    backgroundColor: V2.bg,
  },
  // Scelto: filo nero da 2 (il padding perde 1 pt per non far saltare il contenuto).
  tileOn: { borderWidth: 2, borderColor: V2.ink, padding: ab(14) - 1 },
  off: { opacity: 0.4 },
  pressed: { transform: [{ scale: 0.97 }] },
  img: { width: ab(32), height: ab(32) },
  label: { ...V2_TYPE.meta, color: V2.ink, marginTop: ab(10) },
});

// Sopra Road di notte (`SheetNightContext`).
const sn = StyleSheet.create({
  ink: { color: SHEET_NIGHT.ink },
  tile: { backgroundColor: SHEET_NIGHT.surface, borderColor: '#48484A' },
  tileOn: { borderColor: SHEET_NIGHT.ink },
});
