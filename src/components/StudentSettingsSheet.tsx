import React, { useSyncExternalStore } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { studentSettingsStore } from '../stores/studentSettingsStore';
import { Cascade, CascadeItem, FormSheet, ListRow, ListSection } from './v2';
import { V2_TYPE, ab } from '../theme/v2';

/**
 * «Impostazioni» dell'allievo (design system v2, 12/12/2026): si apre dalla
 * capsula sotto la card della scheda allievo. Form sheet v2 con la testata
 * vuota (solo la X), titolo e nome dell'allievo nel contenuto, righe di
 * dettaglio (§2.1: icona a linea, titolo 16/600, descrizione grigia, niente
 * fili) con l'interruttore v2. Il seed arriva dalla scheda e si ripubblica a
 * ogni cambio, così gli interruttori controllati seguono il salvataggio.
 */
export function StudentSettingsSheet() {
  const data = useSyncExternalStore(studentSettingsStore.subscribe, studentSettingsStore.get);

  return (
    <Cascade pending={!data}>
      <FormSheet testID="student-settings-sheet">
        <CascadeItem index={0}>
          <Text style={s.title} accessibilityRole="header">Impostazioni</Text>
          {data?.studentName ? <Text style={s.name}>{data.studentName}</Text> : null}
        </CascadeItem>
        {data ? (
          <CascadeItem index={1} style={s.list}>
            <ListSection flush first detail>
              {data.group ? (
                <ListRow
                  key="gruppo"
                  icon="people"
                  label="Guide di gruppo"
                  subtitle={data.group.value ? 'Può partecipare' : 'Non può partecipare'}
                  toggle={{ value: data.group.value, busy: data.group.saving, onChange: data.group.onChange }}
                  testID="student-settings-group"
                />
              ) : null}
              {data.examReady ? (
                <ListRow
                  key="esame"
                  icon="flag"
                  label="Pronto per l’esame"
                  subtitle={data.examReady.value ? 'Segnato come pronto' : 'Non segnato'}
                  toggle={{ value: data.examReady.value, busy: data.examReady.saving, onChange: data.examReady.onChange }}
                  testID="student-settings-exam"
                />
              ) : null}
              {data.location ? (
                <ListRow
                  key="luogo"
                  icon="pin"
                  label={data.location.title ?? 'Luogo di default'}
                  subtitle={data.location.label}
                  onPress={data.location.onPress}
                  testID="student-settings-location"
                />
              ) : null}
            </ListSection>
            {data.extra ? <View>{data.extra}</View> : null}
          </CascadeItem>
        ) : null}
      </FormSheet>
    </Cascade>
  );
}

const s = StyleSheet.create({
  title: { ...V2_TYPE.title },
  name: { ...V2_TYPE.callout, marginTop: ab(4) },
  list: { marginTop: ab(16) },
});
