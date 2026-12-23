import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Face } from '../components/v2';
import { V2, V2_TYPE } from '../theme/v2';

/**
 * Riga con volto (Messaggi di Airbnb, la stessa riga di «Allievi»): volto 48, nome 16/400, riga grigia 14/400 sotto,
 * a destra un valore facoltativo (ore). In memo: le righe non si ridisegnano quando cambia il resto della pagina.
 */
export const PersonRow = React.memo(function PersonRow({
  id,
  userId,
  name,
  sub,
  value,
  onOpen,
  testID,
}: {
  id: string;
  userId: string | null | undefined;
  name: string;
  sub?: string | null;
  value?: string | null;
  onOpen: (id: string) => void;
  testID?: string;
}) {
  return (
    <Pressable
      onPress={() => onOpen(id)}
      style={({ pressed }) => [s.row, pressed && s.pressed]}
      accessibilityRole="button"
      accessibilityLabel={name}
      testID={testID}
    >
      <Face userId={userId ?? id} name={name} size={48} />
      <View style={s.texts}>
        <Text style={s.name} numberOfLines={1}>
          {name}
        </Text>
        {sub ? (
          <Text style={s.sub} numberOfLines={1}>
            {sub}
          </Text>
        ) : null}
      </View>
      {value ? (
        <Text style={s.value} numberOfLines={1}>
          {value}
        </Text>
      ) : null}
    </Pressable>
  );
});

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 16, minHeight: 76, paddingVertical: 14 },
  pressed: { opacity: 0.55 },
  texts: { flex: 1, minWidth: 0 },
  name: { ...V2_TYPE.body },
  sub: { ...V2_TYPE.meta, marginTop: 2 },
  value: { ...V2_TYPE.body, color: V2.ink, fontVariant: ['tabular-nums'] },
});
