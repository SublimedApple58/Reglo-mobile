import React, { useCallback, useState } from 'react';
import { Platform, Pressable, StyleSheet, View, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import { Link, useRouter } from 'expo-router';
import type { SFSymbol } from 'sf-symbols-typescript';

import * as Haptics from '../../utils/haptics';
import { optionsPickerPath, optionsPickerStore } from '../../stores/optionsPickerStore';
import { SWIFT_UI, SWIFT_UI_MODIFIERS } from '../SFSymbol';

const { buttonStyle } = SWIFT_UI_MODIFIERS ?? ({} as NonNullable<typeof SWIFT_UI_MODIFIERS>);

/*
 * Menu dell'istruttore al TOCCO (piano 018 fase 6, 18/12/2026): il `Menu` di SwiftUI (`@expo/ui`, già nei binari,
 * lo stesso di «dicembre ⌄» in `AgendaTitleMenu`) apre il menu di sistema con un tocco. L'etichetta è la vista RN di
 * sempre (volto e nome) dentro `RNHostView`. Nel menu: in testa il nome (sezione col titolo), poi l'azione del tocco
 * di prima se c'è (`primaryLabel`, es. «Settimana di Marco»), poi Chiama · Disponibilità · Assenze · Segna malattia.
 */
function NativeTapMenu({
  menu,
  onPress,
  primaryLabel,
  style,
  testID,
  accessibilityLabel,
  ui,
  children,
}: {
  menu: InstructorMenuSpec;
  onPress?: () => void;
  primaryLabel?: string;
  style?: StyleProp<ViewStyle>;
  testID?: string;
  accessibilityLabel?: string;
  ui: NonNullable<typeof SWIFT_UI>;
  children: React.ReactNode;
}) {
  const { Host, Menu, Button, Section, RNHostView } = ui;
  const flat = StyleSheet.flatten(style) ?? {};
  // La posizione resta al guscio RN (`Host`); il contenuto (righe, padding, allineamento) va dentro l'etichetta.
  const { position, top, left, right, bottom, width, height, flex, margin, marginLeft, marginRight, marginTop, marginBottom, ...inner } = flat;
  const outer = { position, top, left, right, bottom, width, height, flex, margin, marginLeft, marginRight, marginTop, marginBottom };
  return (
    <View style={outer} testID={testID} accessibilityLabel={accessibilityLabel} accessibilityRole="button">
    <Host style={s.fill}>
      <Menu
        label={
          <RNHostView>
            <View style={[inner, s.fill]} pointerEvents="none">
              {children}
            </View>
          </RNHostView>
        }
        modifiers={[buttonStyle('plain')]}
      >
        {menu.title ? (
          <Section title={menu.title}>
            {primaryLabel && onPress ? <Button label={primaryLabel} systemImage="calendar" onPress={onPress} /> : null}
            {menu.actions.map((a) => (
              <Button key={a.key} label={a.title} systemImage={a.icon} role={a.destructive ? 'destructive' : 'default'} onPress={a.onPress} />
            ))}
          </Section>
        ) : (
          // Titolo vuoto = solo le voci, senza testata (Road, «Il gruppo»: piano 020 fase 7c).
          menu.actions.map((a) => (
            <Button key={a.key} label={a.title} systemImage={a.icon} role={a.destructive ? 'destructive' : 'default'} onPress={a.onPress} />
          ))
        )}
      </Menu>
    </Host>
    </View>
  );
}

const s = StyleSheet.create({ fill: { flex: 1 } });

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
  /** In testa al menu: solo il nome («Marco Bianchi»; niente stato del giorno, Tiziano 18/12/2026). Vuoto = nessuna testata. */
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
  /**
   * Menu al tocco (iOS, SwiftUI): ciò che faceva il tocco diventa la prima voce del menu, con questa parola
   * («Settimana di Marco»). Senza, il tocco apre solo il menu.
   */
  primaryLabel?: string;
  children: React.ReactNode;
};

export function InstructorMenuTrigger({ menu, onPress, primaryLabel, children, style, ...pressable }: Props) {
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

  if (menu?.actions.length && SWIFT_UI) {
    return (
      <NativeTapMenu menu={menu} onPress={onPress} primaryLabel={primaryLabel} style={style} testID={pressable.testID} accessibilityLabel={pressable.accessibilityLabel} ui={SWIFT_UI}>
        {children}
      </NativeTapMenu>
    );
  }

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
