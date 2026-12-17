import React, { useRef, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, FadeOut, ReduceMotion, ZoomIn } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';

import * as Haptics from '../../utils/haptics';
import { V2 } from '../../theme/v2';
import { SWIFT_UI, SWIFT_UI_MODIFIERS } from '../SFSymbol';

const { buttonStyle, fixedSize, font, foregroundStyle, kerning, padding } = SWIFT_UI_MODIFIERS ?? ({} as NonNullable<typeof SWIFT_UI_MODIFIERS>);

export type AgendaTitleMenuItem = {
  key: string;
  label: string;
  checked?: boolean;
  /** Linea sottile sopra la voce. */
  separated?: boolean;
  onPress: () => void;
};

/**
 * Titolo dell'Agenda «dicembre ⌄» (v2, tavola 31): come «May ⌄» del calendario
 * di Airbnb Host, il tocco apre un menu sotto il titolo (Giorno · Settimana ·
 * Oggi). Non è un cambio di schermata: niente foglio né push, un menu che
 * compare in 160 ms (dissolvenza + leggero ingrandimento dall'angolo).
 */
export function AgendaTitleMenu(props: { title: string; items: AgendaTitleMenuItem[]; testID?: string }) {
  if (SWIFT_UI) return <NativeTitleMenu {...props} ui={SWIFT_UI} />;
  return <HandMenu {...props} />;
}

/*
 * Menu nativo al TOCCO (piano 018 fase 6, 17/12/2026): il `Menu` di SwiftUI (`@expo/ui`, modulo già nei binari
 * dalla 2.1.0, lo stesso di `SFSymbol`) apre il menu di sistema con un tocco solo, come «Mese ⌄» del Calendario
 * di iOS. Niente `Modal` a mano: chiudersi non tiene più fermo lo schermo (~200 ms). La voce scelta ha la spunta
 * di sistema (`Toggle` nel menu); «Oggi» sta in una sezione sotto la linea. Il titolo resta Figtree 26/600.
 */
function NativeTitleMenu({
  title,
  items,
  testID,
  ui,
}: {
  title: string;
  items: AgendaTitleMenuItem[];
  testID?: string;
  ui: NonNullable<typeof SWIFT_UI>;
}) {
  const { Host, Menu, Toggle, Button, Section, HStack, Text: SText, Image } = ui;
  const groups: AgendaTitleMenuItem[][] = [];
  for (const it of items) {
    if (it.separated || !groups.length) groups.push([]);
    groups[groups.length - 1].push(it);
  }
  const renderItem = (it: AgendaTitleMenuItem) =>
    it.checked != null ? (
      <Toggle key={it.key} label={it.label} isOn={it.checked} onIsOnChange={() => it.onPress()} />
    ) : (
      <Button key={it.key} label={it.label} onPress={it.onPress} />
    );
  return (
    <View style={s.titleRow} testID={testID} accessibilityLabel={`${title}, cambia vista`}>
      <Host matchContents>
        <Menu
          label={
            <HStack spacing={6} alignment="center">
              <SText
                modifiers={[font({ family: 'Figtree-SemiBold', size: 26 }), foregroundStyle(V2.ink), kerning(-0.4), fixedSize()]}
              >
                {title.toLowerCase()}
              </SText>
              <Image systemName="chevron.down" size={16} color={V2.ink} modifiers={[padding({ top: 3 })]} />
            </HStack>
          }
          modifiers={[buttonStyle('plain')]}
        >
          {groups.map((g, i) =>
            groups.length > 1 ? <Section key={`g${i}`}>{g.map(renderItem)}</Section> : g.map(renderItem),
          )}
        </Menu>
      </Host>
    </View>
  );
}

function HandMenu({ title, items, testID }: { title: string; items: AgendaTitleMenuItem[]; testID?: string }) {
  const ref = useRef<View>(null);
  const [anchor, setAnchor] = useState<{ x: number; y: number } | null>(null);

  const open = () => {
    ref.current?.measureInWindow((x, y, _w, h) => {
      Haptics.selectionAsync().catch(() => undefined);
      setAnchor({ x, y: y + h + 8 });
    });
  };
  const close = () => setAnchor(null);

  return (
    <>
      <Pressable
        ref={ref}
        onPress={open}
        accessibilityRole="button"
        accessibilityLabel={`${title}, cambia vista`}
        testID={testID}
        style={({ pressed }) => [s.titleRow, pressed && s.pressed]}
      >
        <Text style={s.title} numberOfLines={1}>{title}</Text>
        <Ionicons name="chevron-down" size={18} color={V2.ink} style={s.chev} />
      </Pressable>
      <Modal visible={anchor != null} transparent animationType="none" onRequestClose={close} statusBarTranslucent>
        {anchor ? (
          <View style={StyleSheet.absoluteFill}>
            <Animated.View entering={FadeIn.duration(140).reduceMotion(ReduceMotion.Never)} exiting={FadeOut.duration(120).reduceMotion(ReduceMotion.Never)} style={[StyleSheet.absoluteFill, s.dim]}>
              <Pressable style={StyleSheet.absoluteFill} onPress={close} accessibilityLabel="Chiudi il menu" />
            </Animated.View>
            <Animated.View
              entering={ZoomIn.duration(160).withInitialValues({ transform: [{ scale: 0.94 }] }).reduceMotion(ReduceMotion.Never)}
              exiting={FadeOut.duration(100).reduceMotion(ReduceMotion.Never)}
              style={[s.menu, { left: anchor.x, top: anchor.y }]}
              testID={testID ? `${testID}-menu` : undefined}
            >
              {/* Come i menu nativi iOS: le voci riempiono il menu fino al bordo e il
                  fondo della voce premuta è ritagliato dal raggio (ombra fuori, clip dentro). */}
              <View style={s.clip}>
              {items.map((it) => (
                <React.Fragment key={it.key}>
                  {it.separated ? <View style={s.sep} /> : null}
                  <Pressable
                    onPress={() => {
                      close();
                      it.onPress();
                    }}
                    accessibilityRole="menuitem"
                    accessibilityState={{ checked: !!it.checked }}
                    testID={testID ? `${testID}-${it.key}` : undefined}
                    style={({ pressed }) => [s.item, pressed && s.itemPressed]}
                  >
                    <Text style={[s.itemTx, it.checked && s.itemOn]}>{it.label}</Text>
                    {it.checked ? <Ionicons name="checkmark" size={20} color={V2.ink} /> : null}
                  </Pressable>
                </React.Fragment>
              ))}
              </View>
            </Animated.View>
          </View>
        ) : null}
      </Modal>
    </>
  );
}

const s = StyleSheet.create({
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', minHeight: 44 },
  pressed: { opacity: 0.55 },
  title: { fontSize: 26, lineHeight: 32, fontWeight: '600', letterSpacing: -0.4, color: V2.ink, textTransform: 'lowercase' },
  chev: { marginTop: 3 },
  dim: { backgroundColor: 'rgba(0,0,0,0.25)' },
  menu: {
    position: 'absolute',
    width: 230,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    boxShadow: [{ offsetX: 0, offsetY: 8, blurRadius: 28, spreadDistance: 0, color: 'rgba(0,0,0,0.18)' }],
    transformOrigin: 'top left',
  },
  clip: { borderRadius: 16, overflow: 'hidden' },
  item: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, minHeight: 50 },
  itemPressed: { backgroundColor: '#F7F7F7' },
  itemTx: { fontSize: 16, lineHeight: 20, fontWeight: '400', color: V2.ink },
  itemOn: { fontWeight: '600' },
  sep: { height: 1, backgroundColor: '#EBEBEB', marginVertical: 4 },
});
