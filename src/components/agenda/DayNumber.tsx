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
  // Variante A della fascia «giorni + istruttori» (Tiziano 18/12/2026, misure del calendario dell'Host di Airbnb):
  // lettera 11 grigia, 8 di aria, numero 15/500 nel tondo da 32. Niente puntini sotto (via ovunque).
  letter: { fontSize: 11, lineHeight: 14, fontWeight: '400', color: V2.ink2, letterSpacing: 0.2 },
  circle: { width: 32, height: 32, borderRadius: 16, marginTop: 8, alignItems: 'center', justifyContent: 'center' },
  circleOn: { backgroundColor: V2.brand },
  num: { fontSize: 15, lineHeight: 20, fontWeight: '500', color: V2.ink, fontVariant: ['tabular-nums'] },
  numOn: { color: V2.onBrand, fontWeight: '600' },
  past: { color: V2.ink2 },
  strike: { color: '#B0B0B0', textDecorationLine: 'line-through' },
});
