import React, { useSyncExternalStore } from 'react';
import { StyleSheet, View } from 'react-native';

import { Cascade, CascadeItem, EvaluationHero, EvaluationRow, FormSheet, evaluationAverage, evaluationHeadline, formatScore, weakestFirst } from '../components/v2';
import { studentPagellinoStore } from '../stores/studentPagellinoStore';
import { V2, ab } from '../theme/v2';
import { evaluationLevelDate, type StudentEvaluationLevel } from '../utils/evaluationSheet';

/** «oggi», «ieri», «il 4 nov». */
const onDay = (d: string) => (d === 'oggi' || d === 'ieri' ? d : `il ${d}`);

/**
 * Foglio «Pagellino» del dettaglio allievo (istruttore). Piano 011 (notte del
 * 16/12/2026): stesso modello della valutazione dell'allievo (`Evaluation`),
 * come le recensioni di un annuncio Airbnb (piano 012): in testa la media
 * grande («3,6»), il risultato in parole («Bene in 3 voci su 5») e la scala in grigio;
 * sotto le voci dalla più debole, con la parola e il voto («Da rivedere · 2/5»),
 * la barra che si riempie, la data dell'ultimo voto e, solo se era diverso,
 * il voto di prima. Niente icone sulle voci (Tiziano 12/12: le voci le scrive
 * l'autoscuola), niente stelle.
 */
export function StudentPagellinoSheet() {
  const data = useSyncExternalStore(studentPagellinoStore.subscribe, studentPagellinoStore.get);
  const levels = data?.levels;
  const items = levels ? weakestFirst(levels.items) : [];
  // La scala del server; se non arriva, quella delle voci (come «Come stai andando»), così la riga grigia dice sempre «Media da 1 a 5».
  const max = levels?.scaleMax ?? evaluationAverage(items)?.max ?? null;
  // La data una volta sola, sotto il titolo (mai «Ultimo voto il …» su ogni voce).
  const latest = items.reduce<string | null>((m, i) => (i.lastAt && (!m || i.lastAt > m) ? i.lastAt : m), null);
  // Il numero grande: la media del server se c'è, altrimenti quella delle voci (sempre «3,6», come Airbnb).
  const score = levels?.average != null ? formatScore(levels.average) : evaluationAverage(items)?.value;
  const subtitle = [
    max ? `Media da 1 a ${max}` : null,
    latest ? `ultimo voto ${onDay(evaluationLevelDate(latest))}` : null,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <Cascade pending={!data}>
      <FormSheet testID="student-pagellino-sheet">
        {levels ? (
          <>
            <CascadeItem index={0}>
              <EvaluationHero score={score} title={evaluationHeadline(items)} subtitle={subtitle} style={s.hero} />
              <View style={s.rule} />
            </CascadeItem>
            {items.map((item, i) => (
              <CascadeItem key={item.itemId} index={i + 1}>
                <ItemRow item={item} index={i} last={i === items.length - 1} prev={data?.history.get(item.itemId)?.[1]} />
              </CascadeItem>
            ))}
          </>
        ) : null}
      </FormSheet>
    </Cascade>
  );
}

function ItemRow({
  item,
  index,
  last,
  prev,
}: {
  item: StudentEvaluationLevel;
  index: number;
  last: boolean;
  prev: { score: number; scaleMax: number; at: string | null } | undefined;
}) {
  // Solo quando il voto è cambiato: «Prima 3/5, il 7 dic». Altrimenti niente riga sotto.
  const before =
    prev && prev.score !== item.score
      ? `Prima ${prev.score}/${prev.scaleMax}${prev.at ? `, ${onDay(evaluationLevelDate(prev.at))}` : ''}`
      : null;
  return (
    <EvaluationRow index={index} last={last} label={item.label} score={item.score} scaleMax={item.scaleMax} before={before} showScore />
  );
}

const s = StyleSheet.create({
  hero: { paddingTop: ab(4) },
  rule: { height: StyleSheet.hairlineWidth * 2, backgroundColor: V2.line, marginTop: ab(32), marginBottom: ab(4) },
});
