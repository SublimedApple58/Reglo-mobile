import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { EvaluationHero, EvaluationRow, FormSheet, evaluationHeadline, weakestFirst } from '../../../src/components/v2';
import { guideLevelStore } from '../../../src/stores/guideLevelStore';
import { V2, V2_TYPE, ab } from '../../../src/theme/v2';
import { evaluationLevelDate } from '../../../src/utils/evaluationSheet';

/**
 * «Come stai andando»: tutte le voci del pagellino con l'ultimo voto (le più
 * deboli per prime). Piano 011 (16/12/2026): modello della valutazione v2
 * (`Evaluation`), come il foglio di Airbnb con l'icona protagonista: stella 3D,
 * titolo grande centrato col risultato in parole, riga grigia; sotto le voci
 * con la parola del voto e la barra che si riempie. FormSheet adattivo, senza CTA.
 * Per l'allievo ha preso il posto della pagina «Le mie note»: la nota e il
 * pagellino di ogni guida stanno nella pagina della guida.
 */
export default function GuideLevelSheet() {
  const [items] = useState(() => guideLevelStore.get() ?? []);
  const sorted = weakestFirst(items);
  return (
    <FormSheet testID="guide-level-sheet">
      <EvaluationHero
        title={evaluationHeadline(items)}
        subtitle="L'ultimo voto del tuo istruttore su ogni voce"
        style={s.hero}
      />
      <View style={s.rule} />
      {sorted.map((item, i) => (
        <EvaluationRow
          key={item.itemId}
          index={i}
          label={item.label}
          score={item.score}
          scaleMax={item.scaleMax}
          meta={item.lastAt ? `Ultimo voto ${onDay(evaluationLevelDate(item.lastAt))}` : null}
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
  rule: { height: StyleSheet.hairlineWidth * 2, backgroundColor: V2.line, marginTop: ab(28), marginBottom: ab(6) },
  // Il fondo lo danno FormSheet (22) e il foglio nativo: niente margine in più.
  foot: { ...V2_TYPE.meta, lineHeight: ab(20), marginTop: ab(14) },
});
