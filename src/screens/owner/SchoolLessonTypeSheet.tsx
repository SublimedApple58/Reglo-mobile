import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, ReduceMotion } from 'react-native-reanimated';
import { useLocalSearchParams } from 'expo-router';
import { Button, FormSheet, GrowIn, ListRow, Segmented } from '../../components/v2';
import { SheetToggle } from '../../owner/SettingsGroup';
import { useCloseSheet } from '../../components/SheetScaffold';
import { timeSteps, usePickOne, useSaveSchoolSettings, useSchoolSettings, type LessonPolicyType, type LessonTypeConstraint } from '../../owner/schoolSettings';
import { WeekdayPicker } from '../../owner/WeekdayPicker';
import { LESSON_TYPES, hhmm } from './SchoolLessonTypesScreen';
import { V2, V2_TYPE, ab } from '../../theme/v2';

const DEFAULT: LessonTypeConstraint = { daysOfWeek: [1, 2, 3, 4, 5], startMinutes: 9 * 60, endMinutes: 18 * 60 };
const toMin = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));

/** Regole di un tipo di guida: obbligatoria, e quando si fa (sempre o in una fascia). Un «Salva». */
export function SchoolLessonTypeSheet() {
  const { type } = useLocalSearchParams<{ type?: string }>();
  const t = LESSON_TYPES.find((x) => x.value === type) ?? LESSON_TYPES[0];
  const { settings: s } = useSchoolSettings();
  const save = useSaveSchoolSettings();
  const pickOne = usePickOne();
  const [initial] = useState(() => {
    const c = s?.lessonTypeConstraints?.[t.value] ?? null;
    return { required: (s?.lessonRequiredTypes ?? []).includes(t.value), window: !!c, c: c ?? DEFAULT };
  });
  const [draft, setDraft] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [closing, close] = useCloseSheet();

  const sameDays = [...draft.c.daysOfWeek].sort().join() === [...initial.c.daysOfWeek].sort().join();
  const changed =
    draft.required !== initial.required ||
    draft.window !== initial.window ||
    (draft.window && (!sameDays || draft.c.startMinutes !== initial.c.startMinutes || draft.c.endMinutes !== initial.c.endMinutes));
  const invalid = draft.window && (!draft.c.daysOfWeek.length || draft.c.endMinutes <= draft.c.startMinutes);

  const pickTime = (which: 'start' | 'end') =>
    pickOne({
      title: which === 'start' ? 'Dalle' : 'Alle',
      options: (which === 'start' ? timeSteps('00:00', '23:30', 30) : timeSteps('00:30', '23:30', 30)).map((v) => ({ value: v, label: v })),
      selected: hhmm(which === 'start' ? draft.c.startMinutes : draft.c.endMinutes),
      onPick: (v) => setDraft((d) => ({ ...d, c: { ...d.c, [which === 'start' ? 'startMinutes' : 'endMinutes']: toMin(v) } })),
    });

  const onSave = async () => {
    if (invalid) return;
    setBusy(true);
    const req = new Set<LessonPolicyType>(s?.lessonRequiredTypes ?? []);
    if (draft.required) req.add(t.value);
    else req.delete(t.value);
    const ok = await save({
      lessonRequiredTypes: [...req],
      lessonTypeConstraints: { ...(s?.lessonTypeConstraints ?? {}), [t.value]: draft.window ? { ...draft.c, daysOfWeek: [...draft.c.daysOfWeek].sort() } : null },
    });
    setBusy(false);
    if (ok) close();
  };

  return (
    <FormSheet
      busy={busy}
      dirty={changed && !closing}
      cta={
        changed || busy ? (
          <Animated.View entering={FadeIn.duration(200).reduceMotion(ReduceMotion.Never)}>
            <Button label="Salva" onPress={() => void onSave()} busy={busy} disabled={invalid} />
          </Animated.View>
        ) : undefined
      }
    >
      <Text style={s2.title} accessibilityRole="header">{t.label}</Text>
      <SheetToggle
        title="Obbligatoria"
        subtitle="L'allievo deve farne almeno una prima dell'esame."
        value={draft.required}
        onChange={(v) => setDraft((d) => ({ ...d, required: v }))}
      />
      <Text style={s2.section}>Quando si fa</Text>
      <Segmented<'always' | 'window'>
        options={[
          { value: 'always', label: 'A ogni ora' },
          { value: 'window', label: 'In una fascia' },
        ]}
        value={draft.window ? 'window' : 'always'}
        onChange={(v) => setDraft((d) => ({ ...d, window: v === 'window' }))}
      />
      <GrowIn show={draft.window}>
        <View style={s2.days}>
          <WeekdayPicker value={draft.c.daysOfWeek} onChange={(days) => setDraft((d) => ({ ...d, c: { ...d.c, daysOfWeek: days } }))} />
        </View>
        <ListRow label="Dalle" value={hhmm(draft.c.startMinutes)} onPress={() => pickTime('start')} />
        <ListRow label="Alle" value={hhmm(draft.c.endMinutes)} onPress={() => pickTime('end')} />
        {invalid ? <Text style={s2.warn}>{draft.c.daysOfWeek.length ? "L'orario di fine viene dopo quello d'inizio." : 'Scegli almeno un giorno.'}</Text> : null}
      </GrowIn>
    </FormSheet>
  );
}

const s2 = StyleSheet.create({
  title: { ...V2_TYPE.title, marginBottom: ab(4) },
  section: { ...V2_TYPE.sectionTitle, marginTop: ab(24), marginBottom: ab(12) },
  days: { marginTop: ab(20), marginBottom: ab(4) },
  warn: { ...V2_TYPE.meta, color: V2.ink, marginTop: ab(4) },
});
