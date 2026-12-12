import React, { useSyncExternalStore } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';

import { Button, FormSheet } from '../components/v2';
import { lessonActionsStore } from '../stores/guideSheetsStore';
import { V2_TYPE, ab } from '../theme/v2';

/**
 * Foglio d'azione (design system §2.6, Airbnb «Modifica posizione»): X in
 * alto, titolo 25/600 a sinistra (niente frase sotto, 12/12), poi i bottoni bordati
 * impilati a 16 con quello distruttivo per ultimo. Il tocco chiude il foglio
 * e poi esegue l'azione (che può aprire il suo foglio, es. «Sposta guida»).
 */
export function LessonActionsSheet() {
  const router = useRouter();
  const data = useSyncExternalStore(lessonActionsStore.subscribe, lessonActionsStore.get);
  if (!data) return <View style={s.empty} />;

  const pick = (key: string) => {
    const cb = data.onPick;
    router.back();
    // Il foglio si chiude prima: l'azione dopo, così un foglio nuovo sale pulito.
    setTimeout(() => cb(key), 350);
  };
  const ordered = [...data.actions.filter((a) => !a.danger), ...data.actions.filter((a) => a.danger)];

  return (
    <FormSheet testID="lesson-actions-sheet">
      <Text style={s.title} accessibilityRole="header">{data.title}</Text>
      {data.lead ? <Text style={s.lead}>{data.lead}</Text> : null}
      <View style={s.buttons}>
        {ordered.map((a) => (
          <Button
            key={a.key}
            label={a.label}
            variant={a.danger ? 'danger' : 'outline'}
            onPress={() => pick(a.key)}
            testID={`lesson-action-${a.key}`}
          />
        ))}
      </View>
    </FormSheet>
  );
}

const s = StyleSheet.create({
  empty: { height: 1 },
  title: { ...V2_TYPE.title },
  lead: { ...V2_TYPE.callout, marginTop: ab(8) },
  buttons: { marginTop: ab(24), gap: ab(16) },
});
