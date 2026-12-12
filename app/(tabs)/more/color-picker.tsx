import React, { useSyncExternalStore } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';

import { FormSheet, Radio } from '../../../src/components/v2';
import { colorPickerStore } from '../../../src/stores/colorPickerStore';
import { V2, V2_TYPE, ab } from '../../../src/theme/v2';
import { V2_FONT } from '../../../src/theme/fonts';

/**
 * v2 (12/12/2026): titolo a sinistra (la voce), il colore standard come riga
 * col cerchio di scelta, poi i colori a griglia (dato di prodotto: pallini
 * veri, scelto = anello nero piatto, nome sotto 12/400, scelto 600). Tocca →
 * applica e chiude.
 *
 * Prima: scelta del colore di una voce agenda — REG-639 clay: il form sheet unico.
 * Il «colore standard» è una riga di lista clay con la spunta; i colori sono
 * dati di prodotto e restano pallini colorati (scelto = anello nero). Tocca →
 * applica e chiude.
 */
export default function ColorPickerScreen() {
  const router = useRouter();
  const data = useSyncExternalStore(colorPickerStore.subscribe, colorPickerStore.get);
  if (!data) return <View style={s.empty} />;

  const { title, subtitle, currentHex, swatches, onSelect, resetLabel, resetHex } = data;
  const norm = (h: string | null) => (h ?? '').toUpperCase();
  const pick = (hex: string | null) => {
    onSelect(hex);
    router.back();
  };

  return (
    <FormSheet testID="color-picker-sheet">
      <Text style={s.title} accessibilityRole="header" numberOfLines={2}>{title}</Text>
      {subtitle ? <Text style={s.lead}>{subtitle}</Text> : null}
      <Pressable
        onPress={() => pick(null)}
        style={({ pressed }) => [s.resetRow, pressed && { opacity: 0.55 }]}
        accessibilityRole="radio"
        accessibilityState={{ selected: currentHex == null }}
        testID="color-picker-reset"
      >
        {resetHex ? <View style={[s.resetDot, { backgroundColor: resetHex }]} /> : null}
        <Text style={s.resetLabel}>{resetLabel ?? 'Colore standard'}</Text>
        <Radio on={currentHex == null} />
      </Pressable>

      <View style={s.grid}>
        {swatches.map((sw) => {
          const selected = norm(sw.hex) === norm(currentHex);
          return (
            <Pressable
              key={sw.hex}
              onPress={() => pick(sw.hex)}
              style={({ pressed }) => [s.swatchCell, pressed && { opacity: 0.7 }]}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              accessibilityLabel={sw.name}
            >
              <View style={[s.ring, selected && s.ringOn]}>
                <View style={[s.swatch, { backgroundColor: sw.hex }]} />
              </View>
              <Text style={[s.swatchName, selected && s.swatchNameOn]} numberOfLines={1}>
                {sw.name}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </FormSheet>
  );
}

const s = StyleSheet.create({
  empty: { backgroundColor: '#FFFFFF', height: 1 },
  title: { ...V2_TYPE.title },
  lead: { ...V2_TYPE.callout, marginTop: ab(4) },
  resetRow: { flexDirection: 'row', alignItems: 'center', gap: ab(12), minHeight: ab(56), marginTop: ab(16) },
  resetLabel: { ...V2_TYPE.body, flex: 1 },
  resetDot: { width: 24, height: 24, borderRadius: 12 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: ab(16), marginTop: ab(16) },
  swatchCell: { width: '25%', alignItems: 'center', gap: 6 },
  // Anello di selezione: nero, staccato dal pallino da 3pt di bianco.
  ring: { width: 54, height: 54, borderRadius: 27, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: 'transparent' },
  ringOn: { borderColor: V2.ink },
  swatch: { width: 42, height: 42, borderRadius: 21 },
  swatchName: { ...V2_TYPE.footnote, fontSize: 12, lineHeight: 16 },
  swatchNameOn: { color: V2.ink, fontFamily: V2_FONT.semibold },
});
