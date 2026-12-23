import React from 'react';
import { useRouter } from 'expo-router';
import { Cascade, CascadeItem, GrowIn, ListRow, PushPage, SkListSection } from '../../components/v2';
import { SettingsGroup } from '../../owner/SettingsGroup';
import { useSaveSchoolSettings, useSchoolSettings, type LessonPolicyType, type LessonTypeConstraint } from '../../owner/schoolSettings';
import { daysText } from '../../owner/WeekdayPicker';

export const LESSON_TYPES: Array<{ value: LessonPolicyType; label: string }> = [
  { value: 'manovre', label: 'Manovre' },
  { value: 'urbano', label: 'Urbano' },
  { value: 'extraurbano', label: 'Extraurbano' },
  { value: 'notturna', label: 'Notturna' },
  { value: 'autostrada', label: 'Autostrada' },
  { value: 'parcheggio', label: 'Parcheggio' },
  { value: 'altro', label: 'Altro' },
];

export const hhmm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;

export const typeSummary = (required: boolean, c: LessonTypeConstraint | null | undefined) =>
  `${required ? 'Obbligatoria' : 'Facoltativa'} · ${c ? `${daysText(c.daysOfWeek)}, ${hhmm(c.startMinutes)}–${hhmm(c.endMinutes)}` : 'a ogni ora'}`;

/**
 * Tipi di guida (titolare) — «Policy tipi guida» del web. Spenta: una riga.
 * Accesa: «almeno una per tipo obbligatorio» e una riga per tipo che apre il
 * foglio `school-lesson-type` (obbligatoria, giorni e orario, un «Salva»).
 */
export function SchoolLessonTypesScreen() {
  const router = useRouter();
  const { settings: s, pending } = useSchoolSettings();
  const save = useSaveSchoolSettings();
  const enabled = !!s?.lessonPolicyEnabled;
  const required = s?.lessonRequiredTypes ?? [];

  return (
    <PushPage title="Tipi di guida" testID="school-lesson-types">
      <Cascade still pending={pending}>
        <CascadeItem index={0} bones={<SkListSection first title={false} rows={[2, 2]} />}>
          <SettingsGroup
            first
            items={[
              {
                key: 'enabled',
                node: (
                  <ListRow
                    label="Regole per tipo di guida"
                    subtitle={enabled ? 'Quali tipi sono obbligatori e in che orari si fanno.' : 'Spenta: ogni tipo si prenota a ogni ora e nessuno è obbligatorio.'}
                    subtitleLines={2}
                    toggle={{ value: enabled, onChange: (v) => void save({ lessonPolicyEnabled: v }) }}
                    testID="school-policy"
                  />
                ),
              },
              {
                key: 'required',
                show: enabled,
                node: (
                  <ListRow
                    label="Almeno una guida per tipo obbligatorio"
                    subtitle="Prima dell'esame ogni allievo fa almeno una guida di ogni tipo obbligatorio."
                    subtitleLines={2}
                    toggle={{ value: !!s?.lessonRequiredTypesEnabled, onChange: (v) => void save({ lessonRequiredTypesEnabled: v }) }}
                  />
                ),
              },
            ]}
          />
        </CascadeItem>
        <CascadeItem index={1} bones={<SkListSection rows={[2, 2, 2, 2]} />}>
          <GrowIn show={enabled}>
          <SettingsGroup
            title="Tipi"
            items={LESSON_TYPES.map((t) => ({
              key: t.value,
              node: (
                <ListRow
                  label={t.label}
                  subtitle={typeSummary(required.includes(t.value), s?.lessonTypeConstraints?.[t.value])}
                  onPress={() => router.push({ pathname: '/(tabs)/more/school-lesson-type', params: { type: t.value } } as never)}
                  testID={`school-type-${t.value}`}
                />
              ),
            }))}
          />
          </GrowIn>
        </CascadeItem>
      </Cascade>
    </PushPage>
  );
}
