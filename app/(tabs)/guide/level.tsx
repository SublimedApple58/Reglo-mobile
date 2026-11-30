import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { FormSheet } from '../../../src/components/SheetScaffold';
import { guideLevelStore } from '../../../src/stores/guideLevelStore';
import { CLAY } from '../../../src/theme/clay';
import { evaluationLevelDate } from '../../../src/utils/evaluationSheet';
import { scoreWord } from '../../../src/utils/studentLessons';

const AMBER = '#F5A524';
const AMBER_INK = '#A86200';

/**
 * PROVA (feat/guide-allievo) — «Come stai andando»: tutte le voci del
 * pagellino con l'ultimo voto, in parole e a segmenti. Prende il posto della
 * pagina «Le mie note» per l'allievo in pratica: la nota e il pagellino di
 * ogni guida stanno nel foglio della guida.
 */
export default function GuideLevelSheet() {
  const [items] = useState(() => guideLevelStore.get() ?? []);
  const good = items.filter((i) => scoreWord(i.score, i.scaleMax) === 'Bene').length;
  const sorted = [...items].sort((a, b) => a.score / a.scaleMax - b.score / b.scaleMax);
  return (
    <FormSheet
      testID="guide-level-sheet"
      title="Come stai andando"
      subtitle={
        good === items.length ? 'Bene in tutte le voci' : `Bene in ${good} ${good === 1 ? 'voce' : 'voci'} su ${items.length}`
      }
    >
      <View style={s.rows}>
        {sorted.map((item, k) => {
          const word = scoreWord(item.score, item.scaleMax);
          const weak = word !== 'Bene';
          const total = Math.min(5, Math.max(1, item.scaleMax));
          const filled = Math.round((item.score / item.scaleMax) * total);
          return (
            <View key={item.itemId} style={[s.row, k > 0 && s.divider]} accessibilityLabel={`${item.label}: ${word}`}>
              <View style={s.text}>
                <Text style={[s.label, weak && s.labelWeak]} numberOfLines={1}>
                  {item.label}
                </Text>
                <Text style={[s.sub, weak && s.subWeak]}>
                  {word} · {evaluationLevelDate(item.lastAt)}
                </Text>
              </View>
              <View style={s.seg}>
                {Array.from({ length: total }, (_, i) => (
                  <View key={i} style={[s.cell, i < filled && (weak ? s.cellAmber : s.cellInk)]} />
                ))}
              </View>
            </View>
          );
        })}
      </View>
      <Text style={s.foot}>È l'ultimo voto del tuo istruttore su ogni voce. La nota di ogni guida la trovi aprendo la guida.</Text>
    </FormSheet>
  );
}

const s = StyleSheet.create({
  rows: { marginTop: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 62, paddingVertical: 10 },
  divider: { borderTopWidth: 0.5, borderTopColor: 'rgba(17,17,17,0.12)' },
  text: { flex: 1, minWidth: 0 },
  label: { fontSize: 16, color: CLAY.ink },
  labelWeak: { fontWeight: '600' },
  sub: { fontSize: 13.5, color: CLAY.ink3, marginTop: 2 },
  subWeak: { color: AMBER_INK },
  seg: { flexDirection: 'row', gap: 4 },
  cell: { width: 22, height: 8, borderRadius: 4, backgroundColor: '#ECEBE8' },
  cellInk: { backgroundColor: '#1E1E1E' },
  cellAmber: { backgroundColor: AMBER },
  foot: { fontSize: 13, lineHeight: 18, color: CLAY.ink3, marginTop: 14 },
});
