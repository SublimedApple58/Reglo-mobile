import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { EvaluationHero, EvaluationRow, FormSheet, evaluationAverage, evaluationHeadline, weakestFirst } from '../../../src/components/v2';
import { guideLevelStore } from '../../../src/stores/guideLevelStore';
import { V2, V2_TYPE, ab } from '../../../src/theme/v2';
import { evaluationLevelDate } from '../../../src/utils/evaluationSheet';

/**
 * «Come stai andando»: tutte le voci del pagellino con l'ultimo voto (le più
 * deboli per prime). Piano 011 (16/12/2026): modello della valutazione v2
 * (`Evaluation`), come le recensioni di un annuncio Airbnb (piano 012): media
 * grande, risultato in parole, riga grigia; sotto le voci con la parola del
 * voto e la barra sottile che si riempie. FormSheet adattivo, senza CTA.
 * Per l'allievo ha preso il posto della pagina «Le mie note»: la nota e il
 * pagellino di ogni guida stanno nella pagina della guida.
 */
export default function GuideLevelSheet() {
  const [items] = useState(() => guideLevelStore.get() ?? []);
  const sorted = weakestFirst(items);
  // La data una volta sola, sotto il titolo: l'ultimo voto più recente (mai ripetuta su ogni voce).
  const avg = evaluationAverage(items);
  const latest = items.reduce<string | null>((m, i) => (i.lastAt && (!m || i.lastAt > m) ? i.lastAt : m), null);
  return (
    <FormSheet testID="guide-level-sheet">
      <EvaluationHero
        score={avg?.value}
        title={evaluationHeadline(items)}
        subtitle={[avg ? `Media da 1 a ${avg.max}` : null, latest ? `ultimo voto ${onDay(evaluationLevelDate(latest))}` : null]
          .filter(Boolean)
          .join(' · ')}
        style={s.hero}
      />
      <View style={s.rule} />
      {sorted.map((item, i) => (
        <EvaluationRow
          key={item.itemId}
          index={i}
          last={i === sorted.length - 1}
          label={item.label}
          score={item.score}
          scaleMax={item.scaleMax}
        />
      ))}
      <Text style={s.foot}>La nota di ogni guida la trovi aprendo la guida.</Text>
    </FormSheet>
  );
}

const onDay = (d: string) => (d === 'oggi' || d === 'ieri' ? d : `il ${d}`);

const s = StyleSheet.create({
  hero: { paddingTop: ab(4) },
  // Filo fra la testa e le voci, come quello del foglio di Airbnb sopra le sezioni.
  rule: { height: StyleSheet.hairlineWidth * 2, backgroundColor: V2.line, marginTop: ab(32), marginBottom: ab(4) },
  // Il fondo lo danno FormSheet (22) e il foglio nativo: niente margine in più.
  foot: { ...V2_TYPE.meta, lineHeight: ab(20), marginTop: ab(16), textAlign: 'center' },
});
