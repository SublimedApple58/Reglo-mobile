import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, ReduceMotion } from 'react-native-reanimated';
import { useRouter } from 'expo-router';

import type { OptionsPickerData } from '../stores/optionsPickerStore';
import { Button, Checkbox, FormSheet } from './v2';
import { V2, V2_TYPE, ab } from '../theme/v2';

/**
 * v2 (12/12/2026) del picker di opzioni (`select-options`), come le scelte
 * dei filtri di Airbnb: titolo a sinistra, una riga per opzione (nome 16,
 * sotto in grigio), a destra il cerchio di scelta (una sola) o la casella
 * (più d'una). Scelta singola: il tocco sceglie e chiude. Scelta multipla:
 * «Conferma» compare alla prima modifica. Niente fili, niente pillole.
 */
export function OptionsPickerSheetV2({ data }: { data: OptionsPickerData }) {
  const router = useRouter();
  const [picked, setPicked] = useState<string[]>(data.selected);
  const changed = data.multi && (picked.length !== data.selected.length || picked.some((v) => !data.selected.includes(v)));

  const press = (value: string) => {
    if (!data.multi) {
      data.onConfirm([value]);
      router.back();
      return;
    }
    setPicked((prev) => (prev.includes(value) ? prev.filter((v) => v !== value) : [...prev, value]));
  };

  return (
    <FormSheet
      testID="options-picker"
      dirty={changed}
      cta={
        changed && picked.length ? (
          <Animated.View entering={FadeIn.duration(220).reduceMotion(ReduceMotion.Never)}>
            <Button
              label={data.confirmLabel ?? 'Conferma'}
              onPress={() => {
                data.onConfirm(picked);
                router.back();
              }}
              testID="options-picker-confirm"
            />
          </Animated.View>
        ) : undefined
      }
    >
      <Text style={s.title} accessibilityRole="header">{data.title}</Text>
      {data.hint ? <Text style={s.lead}>{data.hint}</Text> : null}
      <View style={s.list}>
        {data.options.map((o) => {
          const on = data.multi ? picked.includes(o.value) : data.selected.includes(o.value);
          return (
            <Pressable
              key={o.value}
              onPress={() => press(o.value)}
              style={({ pressed }) => [s.row, pressed && s.pressed]}
              accessibilityRole={data.multi ? 'checkbox' : 'radio'}
              accessibilityState={data.multi ? { checked: on } : { selected: on }}
              accessibilityLabel={o.label}
              testID={`option-${o.value}`}
            >
              <View style={s.texts}>
                <Text style={s.label} numberOfLines={2}>{o.label}</Text>
                {o.subtitle ? <Text style={s.sub} numberOfLines={2}>{o.subtitle}</Text> : null}
              </View>
              {data.multi ? <Checkbox on={on} /> : <Radio on={on} />}
            </Pressable>
          );
        })}
      </View>
      {data.footnote ? <Text style={s.foot}>{data.footnote}</Text> : null}
    </FormSheet>
  );
}

/** Cerchio di scelta di Airbnb: filo grigio; scelto = anello nero spesso. */
function Radio({ on }: { on: boolean }) {
  return <View style={[s.radio, on && s.radioOn]} />;
}

const s = StyleSheet.create({
  title: { ...V2_TYPE.title },
  lead: { ...V2_TYPE.callout, marginTop: ab(8) },
  list: { marginTop: ab(16) },
  row: { flexDirection: 'row', alignItems: 'center', gap: ab(16), minHeight: ab(64), paddingVertical: ab(12) },
  pressed: { opacity: 0.55 },
  texts: { flex: 1, minWidth: 0 },
  label: { ...V2_TYPE.body },
  sub: { ...V2_TYPE.meta, marginTop: 2 },
  radio: { width: 24, height: 24, borderRadius: 12, borderWidth: 1.5, borderColor: '#B0B0B0' },
  radioOn: { borderWidth: 7, borderColor: V2.ink },
  foot: { ...V2_TYPE.meta, marginTop: ab(16) },
});
