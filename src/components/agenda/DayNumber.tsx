import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { V2 } from '../../theme/v2';

/**
 * Lettera + numero del giorno nelle striscie dell'Agenda (Giorno e Settimana: stesso componente, stessi stati,
 * Tiziano 14/12/2026). Scelto = tondo lime pieno con la cifra verde scuro (in Settimana il giorno «scelto» è oggi);
 * oggi non scelto = cifra verde scuro senza tondo; passato grigio; festivo barrato. Il lime non tocca il nero.
 */
export function DayLetter({ letter, holiday }: { letter: string; holiday?: boolean }) {
  return <Text style={[s.letter, holiday && s.strike]}>{letter}</Text>;
}

export function DayNumber({ n, selected, today, past, holiday }: {
  n: number; selected?: boolean; today?: boolean; past?: boolean; holiday?: boolean;
}) {
  return (
    <View style={[s.circle, selected && s.circleOn]}>
      <Text style={[s.num, past && !selected && !today && s.past, holiday && !selected && s.strike, (selected || today) && s.numOn]}>
        {n}
      </Text>
    </View>
  );
}

const s = StyleSheet.create({
  // Scala della card avviso (14/13): lettera 10, numero 14.
  letter: { fontSize: 10, lineHeight: 13, fontWeight: '400', color: V2.ink2 },
  circle: { width: 26, height: 26, borderRadius: 13, marginTop: 6, alignItems: 'center', justifyContent: 'center' },
  circleOn: { backgroundColor: V2.brand },
  num: { fontSize: 14, lineHeight: 18, fontWeight: '500', color: V2.ink, fontVariant: ['tabular-nums'] },
  numOn: { color: V2.onBrand, fontWeight: '600' },
  past: { color: V2.ink2 },
  strike: { color: '#B0B0B0', textDecorationLine: 'line-through' },
});
