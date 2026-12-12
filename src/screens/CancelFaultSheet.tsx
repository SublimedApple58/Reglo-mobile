import React, { useSyncExternalStore } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';

import { FormSheet, ListRow, ListSection } from '../components/v2';
import { cancelFaultStore, type CancelFault } from '../stores/cancelFaultStore';
import { V2_TYPE, ab } from '../theme/v2';

/**
 * REG-587 — «Di chi è l'imprevisto?», quando lo staff annulla una guida oltre
 * il limite di preavviso (v2, 12/12/2026): titolo a sinistra, la frase sul
 * preavviso in grigio, poi due righe di dettaglio che si toccano per intero.
 * Nessuna risposta preselezionata. Il tocco chiude questo foglio e quello
 * della guida sotto (`dismiss(2)`) e annulla.
 */
export function CancelFaultSheet() {
  const router = useRouter();
  const data = useSyncExternalStore(cancelFaultStore.subscribe, cancelFaultStore.get);

  React.useEffect(() => () => cancelFaultStore.clear(), []);

  if (!data) return <View style={s.empty} />;

  const pick = (fault: CancelFault) => {
    const cb = data.onPick;
    router.dismiss(2);
    setTimeout(() => cb(fault), 260);
  };

  const leadText =
    data.countdownMinutes < 1
      ? 'La guida sta per iniziare:'
      : `${data.countdownMinutes === 1 || data.countdownMinutes === 60 ? 'Manca' : 'Mancano'} ${data.countdownLabel} alla guida di ${data.studentName}:`;

  const schoolSub =
    data.coverage === 'credit'
      ? `Nessuna penale: il credito torna a ${data.studentName}.`
      : data.coverage === 'money'
        ? `Nessuna penale: non addebitiamo nulla a ${data.studentName}.`
        : `Nessuna penale a carico di ${data.studentName}.`;

  return (
    <FormSheet testID="cancel-fault-sheet">
      <Text style={s.title} accessibilityRole="header">Di chi è l&apos;imprevisto?</Text>
      <Text style={s.lead}>{leadText} l&apos;annullamento è tardivo.</Text>
      <ListSection flush first detail style={s.rows}>
        <ListRow
          icon="person"
          label="Dell'allievo"
          subtitle="Vale la regola del preavviso. Decide il titolare."
          chevron
          onPress={() => pick('student')}
          testID="cancel-fault-student"
        />
        <ListRow
          icon="car"
          label="Dell'autoscuola"
          subtitle={schoolSub}
          chevron
          onPress={() => pick('school')}
          testID="cancel-fault-school"
        />
      </ListSection>
    </FormSheet>
  );
}

const s = StyleSheet.create({
  empty: { height: 1 },
  title: { ...V2_TYPE.title },
  lead: { ...V2_TYPE.callout, marginTop: ab(8) },
  rows: { marginTop: ab(16) },
});
