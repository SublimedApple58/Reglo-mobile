import React, { useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text } from 'react-native';

import type { AutoscuolaAppointmentWithRelations, InstructorBlock } from '../../types/regloApi';
import type { AvailWindow, SchoolAvailability, SchoolInstructor } from '../schoolDay/types';
import { toDateKey } from '../schoolDay/schoolDayModel';
import { V2 } from '../../theme/v2';
import { withDrivingTime } from '../../utils/date';
import { buildInstructorsToday, buildSchoolNow } from './todayModel';

const guide = (n: number) => `${n} guid${n === 1 ? 'a' : 'e'}`;

/**
 * Piano 018 fase 3: lo stato della scuola che stava nella card di «Oggi» del
 * titolare, ora una riga grigia sotto i giorni dell'Agenda «Tutti». Stesso
 * modello (`buildInstructorsToday` / `buildSchoolNow`), nessun conto rifatto.
 * Oggi: «2 su 3 in guida adesso · oggi 6 guide · 6 h, 1 già fatta»; gli altri
 * giorni solo guide e ore.
 */
export function SchoolStatusLine({
  date,
  instructors,
  appointments,
  blocks,
  availability,
}: {
  date: Date;
  instructors: SchoolInstructor[];
  appointments: AutoscuolaAppointmentWithRelations[];
  blocks: InstructorBlock[];
  availability: SchoolAvailability;
}) {
  // «Adesso» cambia ogni minuto, come la linea dell'ora nella griglia.
  const [nowMs, setNowMs] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNowMs(Date.now()), 60_000);
    return () => clearInterval(t);
  }, []);
  const now = useMemo(() => new Date(nowMs), [nowMs]);
  const isToday = date.toDateString() === now.toDateString();
  // Per un altro giorno il modello lavora su quel giorno (a mezzogiorno): servono solo guide e minuti.
  const ref = useMemo(() => {
    if (isToday) return now;
    const d = new Date(date);
    d.setHours(12, 0, 0, 0);
    return d;
  }, [isToday, now, date]);

  const school = useMemo(() => {
    const key = toDateKey(ref);
    const windowsById: Record<string, AvailWindow[] | undefined> = {};
    for (const ins of instructors) windowsById[ins.id] = availability[ins.id]?.[key];
    return buildSchoolNow(buildInstructorsToday(instructors, appointments, blocks, windowsById, ref), ref);
  }, [instructors, availability, appointments, blocks, ref]);

  if (!instructors.length) return null;

  if (!isToday) {
    return (
      <Text style={st.line} numberOfLines={1} testID="school-status">
        {school.totalLessons ? withDrivingTime(guide(school.totalLessons), school.totalMinutes) : 'Nessuna guida'}
      </Text>
    );
  }
  if (!school.totalLessons) {
    return <Text style={st.line} numberOfLines={1} testID="school-status">Nessuna guida oggi</Text>;
  }
  const strong = school.allDone ? 'Tutte fatte' : `${school.busyNow} su ${school.working} in guida adesso`;
  const parts = [
    `${withDrivingTime(`oggi ${guide(school.totalLessons)}`, school.totalMinutes)}${
      school.doneLessons && !school.allDone ? `, ${school.doneLessons} già fatt${school.doneLessons === 1 ? 'a' : 'e'}` : ''
    }`,
  ];
  if (school.examNow.length) parts.push(`${school.examNow.join(' e ')} ${school.examNow.length === 1 ? 'è' : 'sono'} all'esame`);
  return (
    <Text style={st.line} numberOfLines={2} testID="school-status">
      <Text style={st.strong}>{strong}</Text>
      {` · ${parts.join(' · ')}`}
    </Text>
  );
}

const st = StyleSheet.create({
  line: { paddingHorizontal: 24, paddingTop: 4, paddingBottom: 10, fontSize: 14, lineHeight: 19, color: V2.ink2 },
  strong: { color: V2.ink },
});
