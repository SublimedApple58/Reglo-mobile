import React, { startTransition, useCallback, useEffect, useId, useRef } from 'react';
import Animated, { useAnimatedRef } from 'react-native-reanimated';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';

import * as Haptics from '../../utils/haptics';
import { optionsPickerStore } from '../../stores/optionsPickerStore';
import { V2_FONT } from '../../theme/fonts';
import { SWIFT_UI, SWIFT_UI_MODIFIERS } from '../SFSymbol';
import { FILTER_PILL } from './Capsules';
import { openRegloMenu, prepareRegloMenu } from './RegloMenu';

const { buttonStyle } = SWIFT_UI_MODIFIERS ?? ({} as NonNullable<typeof SWIFT_UI_MODIFIERS>);

export type FilterMenuOption<T extends string> = {
  value: T;
  /** Nel menu. */
  label: string;
  /** Sulla pill quando è scelta (default `label`). */
  short?: string;
  /** Linea del menu SOTTO questa voce (es. «Tutte le fasi» separata dalle fasi). */
  separatedAfter?: boolean;
};

/**
 * Pill-TENDINA (piano 018, Allievi variante A «come Messaggi di Airbnb», «Fase del viaggio ⌄», Tiziano 18/12/2026):
 * scura come una pill scelta, dice il valore («In guida ⌄»); un tocco apre il menu nativo di iOS (`Menu` di
 * SwiftUI, lo stesso di «dicembre ⌄» dell'Agenda) con la spunta sulla voce scelta, un tocco per scegliere.
 * La pill è RN (stesse misure di `FilterPills`); sopra, a filo, il `Host` col menu prende il tocco.
 * Senza SwiftUI (Android): il foglio delle opzioni con le stesse voci (`pickerPath`, nello stack della tab).
 */
export function FilterMenuPill<T extends string>({
  options,
  value,
  onChange,
  onPickNow,
  pickerTitle,
  pickerPath,
  testID,
  menu = 'native',
}: {
  /**
   * `reglo`: il NOSTRO menu (`RegloMenu`), identico su iOS e Android (Tiziano 18/12/2026, per ora solo Allievi).
   * `native`: menu di SwiftUI su iOS, foglio delle opzioni su Android.
   */
  menu?: 'native' | 'reglo';
  options: Array<FilterMenuOption<T>>;
  value: T;
  onChange: (v: T) => void;
  /** Menu Reglo: al tocco sulla voce, prima della chiusura (solo animazioni sul thread della UI, niente stato). */
  onPickNow?: (v: T) => void;
  /** Titolo del foglio di ripiego (Android). */
  pickerTitle: string;
  /** Rotta del foglio delle opzioni nello stack della tab (es. `/(tabs)/notes/select-options`). */
  pickerPath: string;
  testID?: string;
}) {
  const router = useRouter();
  const current = options.find((o) => o.value === value) ?? options[0];
  const text = current ? current.short ?? current.label : '';

  const pick = useCallback(
    (v: T) => {
      if (v === value) return;
      Haptics.selectionAsync().catch(() => undefined);
      onChange(v);
    },
    [onChange, value],
  );

  const pillRef = useAnimatedRef<View>();
  const menuId = useId();
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const onPickNowRef = useRef(onPickNow);
  onPickNowRef.current = onPickNow;
  // Menu Reglo GIÀ MONTATO prima del tocco (invisibile): al tocco solo l'animazione sul thread della UI.
  const prepare = useCallback(() => {
    prepareRegloMenu({
      id: menuId,
      items: options.map((o) => ({ value: o.value, label: o.label, separatedAfter: o.separatedAfter })),
      selected: value,
      label: pickerTitle,
      width: 200,
      onPick: (v) => {
        const o = options.find((x2) => x2.value === v);
        if (o) startTransition(() => onChangeRef.current(o.value));
      },
      onPickNow: (v) => {
        const o = options.find((x2) => x2.value === v);
        if (o) onPickNowRef.current?.(o.value);
      },
    });
  }, [menuId, options, value, pickerTitle]);
  useEffect(() => {
    if (menu === 'reglo') prepare();
  }, [menu, prepare]);
  const pill = (
    <View style={s.cap} pointerEvents="none">
      <Text style={s.tx} numberOfLines={1}>{text}</Text>
      <Ionicons name="chevron-down" size={14} color="#FFFFFF" style={s.chev} />
    </View>
  );

  if (menu === 'reglo') {
    return (
      <Pressable
        // Se un'altra pill aveva preparato il suo menu, si riprepara al dito giù (prima del rilascio).
        onPressIn={prepare}
        onPress={() => openRegloMenu(pillRef)}
        testID={testID}
        accessibilityRole="button"
        accessibilityLabel={`${pickerTitle}: ${text}`}
        accessibilityHint="Apre il menu"
        hitSlop={4}
      >
        <Animated.View ref={pillRef} collapsable={false}>
          {pill}
        </Animated.View>
      </Pressable>
    );
  }

  if (SWIFT_UI) {
    const { Host, Menu, Toggle, Section, RNHostView } = SWIFT_UI;
    const groups: Array<Array<FilterMenuOption<T>>> = [[]];
    for (const o of options) {
      groups[groups.length - 1].push(o);
      if (o.separatedAfter) groups.push([]);
    }
    return (
      <View testID={testID} accessibilityRole="button" accessibilityLabel={`${text}, cambia`} collapsable={false}>
        {pill}
        <Host style={StyleSheet.absoluteFill}>
          <Menu
            label={
              <RNHostView>
                <View style={s.fill} pointerEvents="none" />
              </RNHostView>
            }
            modifiers={[buttonStyle('plain')]}
          >
            {groups
              .filter((g) => g.length)
              .map((g, i) => (
                <Section key={`g${i}`}>
                  {g.map((o) => (
                    <Toggle key={o.value} label={o.label} isOn={o.value === value} onIsOnChange={() => pick(o.value)} />
                  ))}
                </Section>
              ))}
          </Menu>
        </Host>
      </View>
    );
  }

  const openPicker = () => {
    Haptics.selectionAsync().catch(() => undefined);
    optionsPickerStore.set({
      title: pickerTitle,
      options: options.map((o) => ({ value: o.value, label: o.label })),
      selected: [value],
      multi: false,
      look: 'v2',
      onConfirm: (values) => {
        const v = options.find((o) => o.value === values[0])?.value;
        if (v) pick(v);
      },
    });
    router.push(pickerPath as never);
  };

  return (
    <Pressable
      onPress={openPicker}
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={`${text}, cambia`}
      hitSlop={4}
      style={({ pressed }) => pressed && s.pressed}
    >
      {pill}
    </Pressable>
  );
}

const s = StyleSheet.create({
  cap: {
    height: FILTER_PILL.height,
    paddingLeft: FILTER_PILL.paddingHorizontal,
    paddingRight: FILTER_PILL.paddingHorizontal - 4,
    borderRadius: FILTER_PILL.radius,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: FILTER_PILL.on,
  },
  tx: { fontFamily: V2_FONT.medium, fontSize: FILTER_PILL.fontSize, lineHeight: FILTER_PILL.lineHeight, color: '#FFFFFF' },
  chev: { marginTop: 1 },
  fill: { flex: 1, backgroundColor: 'transparent' },
  pressed: { opacity: 0.55 },
});
