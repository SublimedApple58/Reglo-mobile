import React, { useEffect, useState, useSyncExternalStore } from 'react';
import { StyleSheet, Text } from 'react-native';
import { useRouter } from 'expo-router';

import { Face, FormSheet, PickList, PickRow } from '../../../src/components/v2';
import { instructorPickerStore } from '../../../src/stores/instructorPickerStore';
import { regloApi } from '../../../src/services/regloApi';
import type { AutoscuolaInstructor } from '../../../src/types/regloApi';
import { V2_TYPE, ab } from '../../../src/theme/v2';

/**
 * «Istruttore» — v2 (13/12/2026), aperto dal riquadro Istruttore del foglio
 * «Guida» dell'Agenda (foglio sopra foglio: dentro un form sheet si aprono solo
 * fogli). Titolo a sinistra, un istruttore per riga col suo volto 48 e il
 * cerchio di scelta; il tocco sceglie, scrive e chiude (come prima).
 */
export default function ManageLessonInstructorScreen() {
  const router = useRouter();
  const data = useSyncExternalStore(instructorPickerStore.subscribe, instructorPickerStore.get);
  const [list, setList] = useState<AutoscuolaInstructor[] | null>(null);

  useEffect(() => {
    let cancelled = false;
    regloApi
      .getInstructors()
      .then((items) => { if (!cancelled) setList(items ?? []); })
      .catch(() => { if (!cancelled) setList([]); });
    return () => { cancelled = true; };
  }, []);

  const active = (list ?? []).filter((it) => it.status !== 'inactive');
  const state = list === null ? 'loading' : active.length === 0 ? 'empty' : 'list';

  return (
    <FormSheet title="Istruttore" contentKey={state === 'empty' ? 'empty' : 'list'} testID="manage-lesson-instructor-sheet">
      {state === 'empty' ? (
        <Text style={s.empty}>Nessun istruttore attivo.</Text>
      ) : (
        <PickList loading={state === 'loading'} leading>
        {active.map((it) => (
          <PickRow
            key={it.id}
            leading={<Face userId={it.userId ?? null} name={it.name} size={ab(48)} />}
            label={it.name}
            on={it.id === data?.selectedInstructorId}
            onPress={() => {
              data?.onSelect(it);
              router.back();
            }}
            testID={`instructor-option-${it.id}`}
          />
        ))}
        </PickList>
      )}
    </FormSheet>
  );
}

const s = StyleSheet.create({
  empty: { ...V2_TYPE.callout, paddingVertical: ab(16) },
});
