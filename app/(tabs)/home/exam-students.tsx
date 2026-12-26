import React, { useSyncExternalStore } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Button, Face, FormSheet, PickRow } from '../../../src/components/v2';
import { examStudentsSheetStore } from '../../../src/stores/examStudentsSheetStore';
import type { AutoscuolaAppointmentWithRelations } from '../../../src/types/regloApi';
import { V2, V2_TYPE, ab } from '../../../src/theme/v2';
import { V2_FONT } from '../../../src/theme/fonts';
import { asExamOutcome, EXAM_OUTCOME_LABELS } from '../../../src/utils/examOutcome';

const nameOf = (a: AutoscuolaAppointmentWithRelations) =>
  `${a.student?.firstName ?? ''} ${a.student?.lastName ?? ''}`.trim() || 'Allievo';

/**
 * Proposta A (13/12/2026) — gli allievi dell'esame in un foglio a parte,
 * come gli ospiti di una prenotazione Airbnb: volto, nome, a destra l'esito
 * in grigio («Da registrare» in nero a esame finito). Tocco sulla riga = il
 * foglio d'azione (esito, scheda, rimuovi). «Aggiungi allievi» in fondo.
 */
export default function ExamStudentsScreen() {
  const data = useSyncExternalStore(examStudentsSheetStore.subscribe, examStudentsSheetStore.get);
  if (!data) return <View style={s.empty} />;
  return (
    <FormSheet
      title="Allievi"
      testID="exam-students-sheet"
      cta={data.readOnly ? undefined : <Button label="Aggiungi allievi" variant="secondary" onPress={data.onAdd} testID="exam-students-add" />}
    >
      {data.appts.length === 0 ? <Text style={s.none}>Nessun allievo</Text> : null}
      {data.appts.map((a) => {
        // REG-1005: anche «Assente».
        const recorded = asExamOutcome(a.examOutcome);
        const outcome = recorded ? EXAM_OUTCOME_LABELS[recorded] : data.started ? 'Da registrare' : null;
        return (
          <PickRow
            key={a.id}
            leading={<Face userId={a.student?.id ?? a.studentId} name={nameOf(a)} size={ab(48)} />}
            label={nameOf(a)}
            trailing={outcome ? <Text style={[s.outcome, outcome === 'Da registrare' && s.todo]}>{outcome}</Text> : <View />}
            onPress={() => data.onPick(a)}
            testID="exam-students-row"
          />
        );
      })}
      {data.luck ? <Text style={s.luck}>{data.luck}</Text> : null}
    </FormSheet>
  );
}

const s = StyleSheet.create({
  empty: { backgroundColor: V2.bg, height: 1 },
  none: { ...V2_TYPE.callout, paddingVertical: ab(8) },
  outcome: { ...V2_TYPE.callout },
  todo: { fontFamily: V2_FONT.semibold, color: V2.ink },
  luck: { ...V2_TYPE.meta, marginTop: ab(8) },
});
