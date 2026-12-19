import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, ReduceMotion } from 'react-native-reanimated';
import { useRouter } from 'expo-router';
import { useCloseSheet } from './SheetScaffold';

import type { OptionsPickerData } from '../stores/optionsPickerStore';
import { Button, Checkbox, Face, FormSheet, Radio, SearchField } from './v2';
import { V2, V2_TYPE, ab } from '../theme/v2';
import * as Haptics from '../utils/haptics';

/**
 * v2 (12/12/2026) del picker di opzioni (`select-options`), come le scelte
 * dei filtri di Airbnb: titolo a sinistra, una riga per opzione (nome 16,
 * sotto in grigio), a destra il cerchio di scelta (una sola) o la casella
 * (più d'una). Scelta singola: il tocco sceglie e chiude. Scelta multipla:
 * «Conferma» compare alla prima modifica. Niente fili, niente pillole.
 */
export function OptionsPickerSheetV2({ data, forceSearch = false }: { data: OptionsPickerData; forceSearch?: boolean }) {
  const router = useRouter();
  const [picked, setPicked] = useState<string[]>(data.selected);
  const [closing, close] = useCloseSheet();
  // Oltre le 8 voci la ricerca in testa (come il picker clay, REG-617), ma
  // solo quando si cercano persone: per numeri e durate non serve.
  const [query, setQuery] = useState('');
  const searchable = forceSearch || (data.options.length > 8 && data.options.some((o) => o.leadingUserId || o.leadingInitials));
  const needle = query.trim().toLowerCase();
  const shown = needle ? data.options.filter((o) => `${o.label} ${o.subtitle ?? ''}`.toLowerCase().includes(needle)) : data.options;
  const changed = data.multi && (picked.length !== data.selected.length || picked.some((v) => !data.selected.includes(v)));

  const press = (value: string) => {
    if (!data.multi) {
      data.onConfirm([value]);
      router.back();
      return;
    }
    Haptics.selectionAsync().catch(() => {});
    setPicked((prev) => (prev.includes(value) ? prev.filter((v) => v !== value) : [...prev, value]));
  };

  return (
    <FormSheet
      title={data.title}
      testID="options-picker"
      dirty={changed && !closing}
      cta={
        changed && picked.length ? (
          <Animated.View entering={FadeIn.duration(220).reduceMotion(ReduceMotion.Never)}>
            <Button
              label={data.confirmLabel ?? 'Conferma'}
              onPress={() => {
                data.onConfirm(picked);
                close();
              }}
              testID="options-picker-confirm"
            />
          </Animated.View>
        ) : undefined
      }
    >
      {data.hint ? <Text style={s.lead}>{data.hint}</Text> : null}
      {searchable ? <SearchField value={query} onChangeText={setQuery} placeholder="Cerca" /> : null}
      {searchable && shown.length === 0 ? <Text style={s.none}>{data.emptyLabel ?? 'Nessun risultato'}</Text> : null}
      <View style={s.list}>
        {shown.map((o) => {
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
              {o.leadingUserId || o.leadingInitials ? <Face userId={o.leadingUserId ?? null} name={o.label} size={ab(48)} /> : null}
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

const s = StyleSheet.create({
  lead: { ...V2_TYPE.callout, marginBottom: ab(8) },
  list: {},
  row: { flexDirection: 'row', alignItems: 'center', gap: ab(16), minHeight: ab(64), paddingVertical: ab(12) },
  pressed: { opacity: 0.55 },
  texts: { flex: 1, minWidth: 0 },
  label: { ...V2_TYPE.body },
  sub: { ...V2_TYPE.meta, marginTop: 2 },
  none: { ...V2_TYPE.callout, textAlign: 'center', paddingVertical: ab(24) },
  foot: { ...V2_TYPE.meta, marginTop: ab(16) },
});
