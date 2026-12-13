import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { V2_TYPE, ab } from '../../theme/v2';
import { Radio } from './Radio';
import { Bone, SkeletonPulse } from './Skeleton';

/**
 * v2 (13/12/2026) — una riga di scelta dentro un foglio, come le scelte dei
 * filtri di Airbnb e come `OptionsPickerSheetV2`: a sinistra (facoltativo) il
 * volto o la miniatura, il nome 16 e sotto il grigio, a destra il cerchio di
 * scelta. Alta almeno 64, toccabile per intero. `trailing` sostituisce il
 * cerchio (es. l'orario nello «Scambia»).
 */
export function PickRow({
  label,
  sub,
  leading,
  on,
  trailing,
  onPress,
  testID,
}: {
  label: string;
  sub?: string | null;
  leading?: React.ReactNode;
  on?: boolean;
  trailing?: React.ReactNode;
  onPress: () => void;
  testID?: string;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [s.row, pressed && s.pressed]}
      accessibilityRole={trailing ? 'button' : 'radio'}
      accessibilityState={trailing ? undefined : { selected: !!on }}
      accessibilityLabel={label}
      testID={testID}
    >
      {leading}
      <View style={s.texts}>
        <Text style={s.label} numberOfLines={2}>{label}</Text>
        {sub ? <Text style={s.sub} numberOfLines={2}>{sub}</Text> : null}
      </View>
      {trailing ?? <Radio on={!!on} />}
    </Pressable>
  );
}

/** Caricamento della lista: tre righe di scheletro alla misura delle vere. */
export function PickRowsSkeleton({ leading }: { leading?: boolean }) {
  return (
    <SkeletonPulse>
      {[0, 1, 2].map((i) => (
        <View key={i} style={s.row}>
          {leading ? <Bone w={ab(48)} h={ab(48)} r={ab(24)} /> : null}
          <View style={s.texts}>
            <Bone w="55%" h={ab(16)} />
            <Bone w="35%" h={ab(13)} style={{ marginTop: ab(6) }} />
          </View>
          <Bone w={24} h={24} r={12} />
        </View>
      ))}
    </SkeletonPulse>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: ab(16), minHeight: ab(64), paddingVertical: ab(12) },
  pressed: { opacity: 0.55 },
  texts: { flex: 1, minWidth: 0 },
  label: { ...V2_TYPE.body },
  sub: { ...V2_TYPE.meta, marginTop: 2 },
});
