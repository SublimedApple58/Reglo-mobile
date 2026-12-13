import React, { useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import { FormSheet } from '../../../src/components/v2';
import { ScoreRow } from '../../../src/components/studentLesson/V2LessonParts';
import { guideLevelStore } from '../../../src/stores/guideLevelStore';
import { V2_TYPE, ab } from '../../../src/theme/v2';
import { evaluationLevelDate } from '../../../src/utils/evaluationSheet';
import { scoreWord } from '../../../src/utils/studentLessons';

/**
 * «Come stai andando»: tutte le voci del pagellino con l'ultimo voto, in
 * parole e a segmenti (le più deboli per prime). FormSheet v2 ad altezza
 * adattiva, senza CTA (tavola 90, 13/12/2026): testata al centro, righe di
 * dettaglio senza fili, «Da rivedere» in nero e «Bene» in grigio, barre nere.
 * Per l'allievo in pratica ha preso il posto della pagina «Le mie note»: la
 * nota e il pagellino di ogni guida stanno nella pagina della guida.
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
      {sorted.map((item) => (
        <ScoreRow key={item.itemId} label={item.label} score={item.score} scaleMax={item.scaleMax} date={evaluationLevelDate(item.lastAt)} />
      ))}
      <Text style={s.foot}>È l'ultimo voto del tuo istruttore su ogni voce. La nota di ogni guida la trovi aprendo la guida.</Text>
    </FormSheet>
  );
}

const s = StyleSheet.create({
  // Il fondo lo danno FormSheet (22) e il foglio nativo: niente margine in più.
  foot: { ...V2_TYPE.meta, lineHeight: ab(20), marginTop: ab(10) },
});
