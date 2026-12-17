import { useQuery } from '@tanstack/react-query';
import { useSession } from '../../context/SessionContext';
import { regloApi } from '../../services/regloApi';
import type { AutoscuolaAppointmentWithRelations, AutoscuolaCase } from '../../types/regloApi';
import { REQUIRED_DRIVING_MINUTES } from '../../utils/mandatoryLessons';
import { isCompanyManualMode, isLessonUnpaid, unpaidLessonMinutes } from '../../utils/lessonPayments';
import { queryKeys, STALE_TIMES } from './queryKeys';

export type StudentsTabStudent = {
  id: string;
  firstName: string;
  lastName: string;
  phone?: string | null;
  assignedInstructorId?: string | null;
};
/** `total` = guide non annullate (per «Nessuna guida ancora»); obbligo dal server (REG-838). */
export type StudentsTabInfo = { total: number; doneMinutes: number; requiredMinutes: number };
/** Prossima guida e da pagare (a tempo, REG-840, in minuti). */
export type StudentsTabStep = { next: string | null; unpaid: number; unpaidMinutes: number; byTime: boolean };

/**
 * Tab «Allievi»: tutto quello che la lista mostra, già calcolato. Nella cache
 * persistita (fase 4 «zero spinner») finiscono SOLO questi riassunti, non le
 * 500 guide intere: il file resta piccolo e alla riapertura la lista è subito
 * lì, poi si aggiorna in silenzio.
 */
export type StudentsTabData = {
  students: StudentsTabStudent[];
  info: Record<string, StudentsTabInfo>;
  steps: Record<string, StudentsTabStep>;
  /** Prossimo esame (guida o teoria) per allievo. */
  exams: Record<string, string>;
  /** Minuti che mancano all'obbligo (card dell'esame). */
  remaining: Record<string, number>;
  /** Allievi con una guida mia (non annullata) in questa settimana. */
  weekIds: string[];
  /** Allievi con una guida (non annullata, di qualunque istruttore) in questa settimana: «Tutti» e titolare. */
  weekAllIds?: string[];
  /**
   * Con chi guida l'allievo (piano 018 fase 5, «Con Marco» nella riga): l'istruttore assegnato, altrimenti
   * quello della prossima guida, altrimenti dell'ultima. `name` = nome proprio. Assente nelle cache vecchie.
   */
  withOf?: Record<string, { id: string; name: string }>;
  autonomousMode: boolean;
};

/** Lunedì 00:00 → lunedì successivo, ora locale. */
function weekBounds(now = new Date()) {
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
  const end = new Date(start);
  end.setDate(end.getDate() + 7);
  return { start: start.getTime(), end: end.getTime() };
}

async function loadStudentsTab(instructorId: string | null): Promise<StudentsTabData> {
  const [bootstrap, appts, instrSettings, cases, companySettings, progress] = await Promise.all([
    regloApi.getAgendaBootstrap({
      ...(instructorId ? { instructorId } : {}),
      from: new Date(0).toISOString(),
      to: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString(),
      limit: 1,
    }),
    regloApi.getAppointments({ limit: 500 }),
    instructorId ? regloApi.getInstructorSettings().catch(() => null) : Promise.resolve(null),
    regloApi.getCases().catch(() => [] as AutoscuolaCase[]),
    regloApi.getAutoscuolaSettings().catch(() => null),
    regloApi.getStudentsDrivingProgress().catch(() => null),
  ]);

  const manualPayments = companySettings
    ? isCompanyManualMode({
        autoPaymentsEnabled: companySettings.autoPaymentsEnabled,
        lessonCreditFlowEnabled: companySettings.lessonCreditFlowEnabled,
        lessonCreditsRequired: companySettings.lessonCreditsRequired,
      })
    : false;
  const byTime = companySettings?.lessonCreditUnit === 'minutes';
  const prog = progress ?? {};
  const now = Date.now();
  const { start, end } = weekBounds();

  const info: Record<string, StudentsTabInfo> = {};
  const steps: Record<string, StudentsTabStep> = {};
  const week = new Set<string>();
  const weekAll = new Set<string>();
  // Nomi degli istruttori: dal bootstrap e dalle guide (prima parola = nome proprio).
  const firstName = (name: string | null | undefined) => (name ?? '').trim().split(/\s+/)[0] ?? '';
  const names = new Map<string, string>();
  for (const i of bootstrap.instructors ?? []) names.set(i.id, firstName(i.name));
  // Istruttore della prossima guida e dell'ultima fatta, per chi non ha un istruttore assegnato.
  const nextBy: Record<string, { t: number; id: string }> = {};
  const lastBy: Record<string, { t: number; id: string }> = {};
  // Tutte le guide, annullate comprese: le penali tardive sono da pagare.
  for (const a of appts as AutoscuolaAppointmentWithRelations[]) {
    if (a.instructorId && a.instructor?.name && !names.has(a.instructorId)) names.set(a.instructorId, firstName(a.instructor.name));
    const st = (a.status ?? '').trim().toLowerCase();
    const t = new Date(a.startsAt).getTime();
    const step = steps[a.studentId] ?? { next: null, unpaid: 0, unpaidMinutes: 0, byTime };
    if ((st === 'scheduled' || st === 'confirmed') && t > now && (!step.next || t < new Date(step.next).getTime())) {
      step.next = a.startsAt;
    }
    if (manualPayments && isLessonUnpaid(a, true)) {
      step.unpaid += 1;
      step.unpaidMinutes += unpaidLessonMinutes(a);
    }
    steps[a.studentId] = step;
    if (st === 'cancelled') continue;
    const cur = info[a.studentId] ?? {
      total: 0,
      doneMinutes: prog[a.studentId]?.completedMinutes ?? 0,
      requiredMinutes: prog[a.studentId]?.requiredMinutes ?? REQUIRED_DRIVING_MINUTES,
    };
    cur.total += 1;
    info[a.studentId] = cur;
    if (instructorId && a.instructorId === instructorId && t >= start && t < end) week.add(a.studentId);
    if (t >= start && t < end) weekAll.add(a.studentId);
    if (a.instructorId) {
      const book = t > now ? nextBy : lastBy;
      const cur = book[a.studentId];
      if (!cur || (t > now ? t < cur.t : t > cur.t)) book[a.studentId] = { t, id: a.instructorId };
    }
  }
  const withOf: Record<string, { id: string; name: string }> = {};
  for (const s of bootstrap.students) {
    const id = s.assignedInstructorId ?? nextBy[s.id]?.id ?? lastBy[s.id]?.id;
    const name = id ? names.get(id) : undefined;
    if (id && name) withOf[s.id] = { id, name };
  }

  const exams: Record<string, string> = {};
  for (const c of cases) {
    const d = c.drivingExamAt ?? c.theoryExamAt;
    if (d && new Date(d).getTime() > now && !exams[c.studentId]) exams[c.studentId] = d;
  }
  const remaining: Record<string, number> = {};
  for (const [id, p] of Object.entries(prog)) remaining[id] = p.remainingMinutes;

  return {
    students: bootstrap.students.map((s) => ({
      id: s.id,
      firstName: s.firstName,
      lastName: s.lastName,
      phone: s.phone ?? null,
      assignedInstructorId: s.assignedInstructorId ?? null,
    })),
    info,
    steps,
    exams,
    remaining,
    weekIds: [...week],
    weekAllIds: [...weekAll],
    withOf,
    autonomousMode: instrSettings?.autonomousMode ?? false,
  };
}

/**
 * Dati della tab «Allievi» (fase 4 «zero spinner»): subito dalla cache
 * persistita, aggiornati in silenzio a ogni ritorno sulla schermata e al
 * ritorno dell'app in primo piano. `isPending` solo alla primissima apertura.
 */
export function useStudentsTab() {
  const { activeCompanyId, instructorId } = useSession();
  return useQuery({
    queryKey: queryKeys.studentsTab(activeCompanyId, instructorId),
    queryFn: () => loadStudentsTab(instructorId),
    enabled: !!activeCompanyId,
    staleTime: STALE_TIMES.appointments,
    refetchOnMount: 'always',
  });
}
