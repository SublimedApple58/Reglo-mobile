import React, { memo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { CLAY } from '../../theme/clay';

/** Le iniziali di un nome («Luca Bianchi» → «LB»). */
export const initialsOf = (name: string | null | undefined) => {
  const parts = (name ?? '').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '';
  return `${parts[0][0]}${parts.length > 1 ? parts[parts.length - 1][0] : ''}`.toUpperCase();
};

/**
 * REG-801 (Tiziano 29/11) — il segno della guida di gruppo per l'allievo, lo
 * stesso in home, in «In programma», nelle «Fatte» e nel foglio: una pila di
 * cerchi, il suo nero con le iniziali e i compagni grigi senza nome (l'allievo
 * non sa chi sono gli altri: dal server arriva solo quanti sono).
 */
export const GroupDots = memo(function GroupDots({
  count,
  initials,
  size = 24,
}: {
  /** In quanti sono, lui compreso (null = non si sa: lui e un compagno). */
  count: number | null | undefined;
  initials: string;
  size?: number;
}) {
  const total = Math.max(2, count ?? 2);
  const others = Math.min(3, total - 1);
  const ring = Math.max(1.5, size / 14);
  const box = size + ring * 2;
  const circle = { width: box, height: box, borderRadius: box / 2, borderWidth: ring };
  return (
    <View style={s.row} accessibilityLabel={`Guida di gruppo, in ${total}`}>
      <View style={[s.item, s.me, circle, { zIndex: 4 }]}>
        <Text style={[s.tx, { fontSize: size * 0.4 }]} allowFontScaling={false}>
          {initials}
        </Text>
      </View>
      {Array.from({ length: others }, (_, i) => (
        <View key={i} style={[s.item, s.other, circle, { marginLeft: -size * 0.32, zIndex: 3 - i }]} />
      ))}
    </View>
  );
});

/**
 * REG-801 — la striscia dei turni: l'uscita da sinistra a destra, i tratti in
 * cui guidava lui in nero (`mine` = frazioni 0–1 mandate dal server).
 */
export const TurnBar = memo(function TurnBar({ mine, height = 8 }: { mine: ReadonlyArray<readonly [number, number]>; height?: number }) {
  return (
    <View style={[s.bar, { height, borderRadius: height / 2 }]} accessibilityElementsHidden importantForAccessibility="no">
      {mine.map(([a, b], i) => (
        <View
          key={i}
          style={[s.turn, { left: `${a * 100}%`, width: `${Math.max(0.02, b - a) * 100}%`, borderRadius: height / 2 }]}
        />
      ))}
    </View>
  );
});

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  item: { alignItems: 'center', justifyContent: 'center', borderColor: '#FFFFFF' },
  me: { backgroundColor: CLAY.ink },
  other: { backgroundColor: '#D9D9D6' },
  tx: { color: '#FFFFFF', fontWeight: '600', letterSpacing: 0.2 },
  bar: { backgroundColor: 'rgba(17,17,17,0.10)', overflow: 'hidden' },
  turn: { position: 'absolute', top: 0, bottom: 0, backgroundColor: CLAY.ink },
});
