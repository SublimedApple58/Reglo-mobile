import React, { useEffect, useState, useSyncExternalStore } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { useRouter } from 'expo-router';

import { Button, Cascade, CascadeItem, Checkbox, FormSheet } from '../components/v2';
import { lessonTypesStore } from '../stores/guideSheetsStore';
import { V2_TYPE, ab } from '../theme/v2';

/**
 * Foglio «Tipo di guida» (v2, 12/12/2026): si apre dalla riga del foglio
 * «Guida». Una voce per riga (testo 16 a sinistra, casella a destra, tutta la
 * riga si tocca), come i filtri a scelta multipla di Airbnb: niente griglia di
 * caselle. Almeno un tipo resta sempre scelto. «Fatto» riporta la scelta nel
 * foglio «Guida» senza scrivere: salva il suo «Salva».
 */
export function LessonTypesSheet() {
  const router = useRouter();
  const data = useSyncExternalStore(lessonTypesStore.subscribe, lessonTypesStore.get);
  const [value, setValue] = useState<string[]>([]);
  useEffect(() => {
    if (data) setValue(data.value);
  }, [data]);

  const toggle = (v: string) => {
    if (!data?.editable) return;
    void Haptics.selectionAsync().catch(() => undefined);
    setValue((prev) => {
      if (prev.includes(v)) {
        const next = prev.filter((t) => t !== v);
        return next.length ? next : prev;
      }
      return [...prev, v];
    });
  };

  const done = () => {
    if (data?.editable) data.onDone(value);
    router.back();
  };

  return (
    <Cascade pending={!data}>
      <FormSheet
        testID="lesson-types-sheet"
        cta={data?.editable ? <Button label="Fatto" onPress={done} testID="lesson-types-done" /> : undefined}
      >
        <CascadeItem index={0}>
          <Text style={s.title} accessibilityRole="header">Tipo di guida</Text>
        </CascadeItem>
        <CascadeItem index={1} style={s.list}>
          {(data?.options ?? []).map((o) => {
            const on = value.includes(o.value);
            return (
              <Pressable
                key={o.value}
                onPress={() => toggle(o.value)}
                disabled={!data?.editable}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: on, disabled: !data?.editable }}
                accessibilityLabel={o.label}
                style={({ pressed }) => [s.row, pressed && s.pressed]}
                testID={`lesson-type-${o.value}`}
              >
                <Text style={s.label} numberOfLines={1}>{o.label}</Text>
                <View>
                  <Checkbox on={on} />
                </View>
              </Pressable>
            );
          })}
        </CascadeItem>
      </FormSheet>
    </Cascade>
  );
}

const s = StyleSheet.create({
  title: { ...V2_TYPE.title },
  list: { marginTop: ab(8) },
  // Riga alta 56 (≥ 44 di tocco), testo 16 nero, casella 24 a destra.
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: ab(16), minHeight: ab(56) },
  pressed: { opacity: 0.55 },
  label: { ...V2_TYPE.body, flex: 1 },
});
