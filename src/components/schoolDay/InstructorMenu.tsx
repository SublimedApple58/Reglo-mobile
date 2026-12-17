import React, { useCallback, useState } from 'react';
import { Platform, Pressable, StyleSheet, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import { Link, useRouter } from 'expo-router';
import type { SFSymbol } from 'sf-symbols-typescript';

import * as Haptics from '../../utils/haptics';
import { optionsPickerPath, optionsPickerStore } from '../../stores/optionsPickerStore';

/**
 * Piano 018 fase 3 (Tiziano 17/12/2026): le funzioni del vecchio foglio
 * istruttore di «Oggi» (Chiama, Disponibilità, Assenze, Segna malattia) stanno
 * in un menu nativo sull'istruttore: testata della colonna in «Tutti», nome
 * nella sua settimana. Il tocco fa quel che faceva (la sua settimana), tenere
 * premuto apre il menu (UIContextMenu di iOS, via `Link.Menu` di expo-router).
 * Su Android, dove il menu nativo non c'è, tenere premuto apre il foglio delle
 * opzioni con le stesse voci.
 */
export type InstructorMenuAction = {
  key: string;
  title: string;
  /** SF Symbol (iOS). */
  icon: SFSymbol;
  destructive?: boolean;
  onPress: () => void;
};

export type InstructorMenuSpec = {
  /** In testa al menu: nome e stato del giorno («Marco Bianchi · 3 guide»). */
  title: string;
  actions: InstructorMenuAction[];
};

const PRESSED = { opacity: 0.55 };

/** Dopo la chiusura di un foglio prima di aprirne un altro (due presentazioni insieme si annullano). */
const AFTER_SHEET_MS = 450;

type Props = Omit<PressableProps, 'onPress' | 'onLongPress' | 'style'> & {
  /** Stile fisso: dentro `Link` lo `Slot` non accetta stili a funzione né array. */
  style?: StyleProp<ViewStyle>;
  menu: InstructorMenuSpec | null | undefined;
  onPress?: () => void;
  children: React.ReactNode;
};

export function InstructorMenuTrigger({ menu, onPress, children, style, ...pressable }: Props) {
  const router = useRouter();
  // Velo del tocco a mano (stile fisso, vedi `style`).
  const [pressed, setPressed] = useState(false);
  // Appiattito: lo `Slot` di expo-router non accetta array di stili.
  const boxStyle = StyleSheet.flatten([style, pressed && PRESSED]);
  const feedback = { onPressIn: () => setPressed(true), onPressOut: () => setPressed(false) };
  const openFallback = useCallback(() => {
    if (!menu?.actions.length) return;
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    optionsPickerStore.set({
      title: menu.title,
      options: menu.actions.map((a) => ({ value: a.key, label: a.title })),
      selected: [],
      multi: false,
      look: 'v2',
      onConfirm: (values) => {
        const action = menu.actions.find((a) => a.key === values[0]);
        if (action) setTimeout(action.onPress, AFTER_SHEET_MS);
      },
    });
    router.push(optionsPickerPath());
  }, [menu, router]);

  if (!menu?.actions.length || Platform.OS !== 'ios') {
    return (
      <Pressable {...pressable} {...feedback} style={boxStyle} onPress={onPress} onLongPress={menu?.actions.length ? openFallback : undefined}>
        {children}
      </Pressable>
    );
  }

  return (
    // `href` serve solo al componente: il tocco non naviga (preventDefault), fa `onPress`.
    <Link
      href="/(tabs)/home"
      asChild
      onPress={(e) => {
        e.preventDefault();
        onPress?.();
      }}
    >
      <Link.Trigger>
        <Pressable {...pressable} {...feedback} style={boxStyle}>{children}</Pressable>
      </Link.Trigger>
      <Link.Menu title={menu.title}>
        {menu.actions.map((a) => (
          <Link.MenuAction key={a.key} icon={a.icon} destructive={a.destructive} onPress={a.onPress}>
            {a.title}
          </Link.MenuAction>
        ))}
      </Link.Menu>
    </Link>
  );
}
