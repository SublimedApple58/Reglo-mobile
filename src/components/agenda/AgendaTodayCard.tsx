import React, { useMemo } from 'react';
import { StyleSheet } from 'react-native';
import { RowCard } from '../v2/RowCard';
import { VITA_ART } from '../../theme/vitaArt';
import { MORALE_ART } from '../../theme/moraleArt';
import type { AutoscuolaAppointmentWithRelations, InstructorBlock } from '../../types/regloApi';
import { withDrivingTime } from '../../utils/date';

const sameDay = (a: Date, b: Date) =>
  a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
const hhmm = (d: Date) => d.toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' });

/**
 * Card «Oggi» in testa all'Agenda (direzione D · Mix, REG-639; dal 12/12 riga-card
 * v2 di Viaggi, piano design-system 001 fase 6): calendario 3D,
 * quante guide oggi e una riga umana che segue la giornata (giro «memorabile»):
 * la prima con chi, quella in corso e quando finisce, la prossima, la pausa; a
 * giornata finita l'espresso e, se è già in agenda, domani. Solo dati già
 * caricati dall'agenda: nessuna chiamata in più. Giornata vuota = volante 3D e
 * «giornata libera».
 *
 * Con `onOpenLesson` (Agenda v2, regola «niente card decorative» del 12/12):
 * la card esiste SOLO se c'è una guida in corso o in arrivo oggi; titolo =
 * quella guida, riga sotto = il riepilogo del giorno, il tocco la apre. Senza
 * guide da fare non si mostra niente (il saluto sotto il titolo basta).
 */
export function AgendaTodayCard({
  appointments,
  instructorBlocks,
  instructorId,
  now,
  mine,
  onPress,
  onOpenLesson,
}: {
  appointments: AutoscuolaAppointmentWithRelations[];
  instructorBlocks: InstructorBlock[];
  instructorId: string;
  now: Date;
  /** In «Oggi» del titolare-istruttore (REG-794): «Le tue guide: 5». */
  mine?: boolean;
  /** Con il tocco compare la freccia (da «Oggi» porta all'Agenda «La mia»). */
  onPress?: () => void;
  /** Agenda v2: card solo con la guida in corso o la prossima, che apre. */
  onOpenLesson?: (lesson: AutoscuolaAppointmentWithRelations) => void;
}) {
  const { count, minutes, line, done, target, main: focusLine } = useMemo(() => {
    const live = (s: string | null | undefined) => {
      const v = (s ?? '').toLowerCase();
      return v !== 'cancelled' && v !== 'no_show';
    };
    // Una guida di gruppo ha un posto per allievo: conta una volta sola.
    const lessonsOn = (day: Date) => {
      const seen = new Set<string>();
      return appointments
        .filter((a) => a.instructorId === instructorId && a.type !== 'esame' && live(a.status) && sameDay(new Date(a.startsAt), day))
        .filter((a) => {
          const key = a.groupLessonId ?? a.id;
          if (seen.has(key)) return false;
          seen.add(key);
          return true;
        })
        .sort((a, b) => +new Date(a.startsAt) - +new Date(b.startsAt));
    };
    /** «con Marco», «di gruppo»: chi c'è, in due parole. */
    const who = (a: AutoscuolaAppointmentWithRelations) =>
      a.groupLessonId ? ' di gruppo' : a.student?.firstName ? ` con ${a.student.firstName}` : '';
    const lessons = lessonsOn(now);
    if (!lessons.length) return { count: 0, minutes: 0, line: 'Giornata libera in agenda', done: false, target: null, main: '' };
    // REG-639 «memorabile»: la riga segue la giornata, chi e quando.
    const current = lessons.find((a) => {
      const start = new Date(a.startsAt);
      const end = a.endsAt ? new Date(a.endsAt) : new Date(+start + 60 * 60 * 1000);
      return start <= now && now < end;
    });
    const next = lessons.find((a) => new Date(a.startsAt) > now);
    const pause = instructorBlocks
      .filter((b) => b.instructorId === instructorId && b.reason === 'lesson_buffer')
      .map((b) => new Date(b.startsAt))
      .filter((d) => sameDay(d, now) && d > now)
      .sort((a, b) => +a - +b)[0];
    let main: string;
    if (current) {
      const end = current.endsAt ? new Date(current.endsAt) : new Date(+new Date(current.startsAt) + 60 * 60 * 1000);
      main = `Ora${who(current) || ' in guida'}, finisce alle ${hhmm(end)}`;
    } else if (next && next === lessons[0]) main = `La prima alle ${hhmm(new Date(next.startsAt))}${who(next)}`;
    else if (next) main = `La prossima alle ${hhmm(new Date(next.startsAt))}${who(next)}`;
    else {
      const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
      const t = lessonsOn(tomorrow);
      main = t.length
        ? `Tutte fatte. Domani ${t.length === 1 ? '1 guida' : `${t.length} guide`}, la prima alle ${hhmm(new Date(t[0].startsAt))}`
        : 'Tutte fatte, buon resto di giornata';
    }
    // REG-839 — le ore accanto al numero: senza fine, un'ora (come sopra).
    const minutes = lessons.reduce((sum, a) => {
      const start = +new Date(a.startsAt);
      const end = a.endsAt ? +new Date(a.endsAt) : start + 60 * 60 * 1000;
      return sum + Math.max(0, Math.round((end - start) / 60_000));
    }, 0);
    return {
      count: lessons.length,
      minutes,
      line: pause && next && !current ? `${main} · pausa alle ${hhmm(pause)}` : main,
      done: !current && !next,
      target: current ?? next ?? null,
      main,
    };
  }, [appointments, instructorBlocks, instructorId, now]);

  if (onOpenLesson) {
    if (!target) return null;
    const summary = withDrivingTime(`Oggi ${count} guid${count === 1 ? 'a' : 'e'}`, minutes);
    return (
      <RowCard
        icon={VITA_ART.orologio}
        title={focusLine}
        subtitle={summary}
        onPress={() => onOpenLesson(target)}
        style={s.card}
        testID="agenda-today-card"
      />
    );
  }

  // Design system v2 (fase 6): riga-card di Viaggi con l'icona 3D del momento.
  const title = mine
    ? (count ? withDrivingTime(`Le tue guide: ${count}`, minutes) : 'Oggi nessuna guida tua')
    : (count ? withDrivingTime(`Oggi ${count} guid${count === 1 ? 'a' : 'e'}`, minutes) : 'Oggi nessuna guida');
  return (
    <RowCard
      icon={done ? MORALE_ART.espresso : count ? VITA_ART.orologio : VITA_ART.volante}
      title={title}
      subtitle={line}
      onPress={onPress}
      style={s.card}
      testID="agenda-today-card"
    />
  );
}

const s = StyleSheet.create({
  card: { marginTop: 16 },
});
