import React, { useRef, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, FadeOut, ReduceMotion, ZoomIn } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';

import * as Haptics from '../../utils/haptics';
import { V2 } from '../../theme/v2';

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
export function AgendaTitleMenu({ title, items, testID }: { title: string; items: AgendaTitleMenuItem[]; testID?: string }) {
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
