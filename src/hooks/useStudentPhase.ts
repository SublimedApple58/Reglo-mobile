import { useSession } from '../context/SessionContext';
import { useMyPhase } from './queries/useMyPhase';
import { isStudent as isStudentRole } from '../utils/roles';
import type { AutoscuolaStudentPhase, LicensePath, ObtainedLicense, StudentExamResult, StudentNextExam } from '../types/regloApi';

type UseStudentPhaseResult = {
  /** Effective phase for the current user. Defaults to PRATICA for students until data loads. Null for non-students. */
  phase: AutoscuolaStudentPhase | null;
  theoryExamAt: string | null;
  drivingExamAt: string | null;
  /**
   * Phases the autoscuola has enabled. Defaults to ['PRATICA'] (legacy) when
   * the backend response does not carry the field. Null for non-students.
   */
  phasesEnabled: Array<'TEORIA' | 'PRATICA'> | null;
  /**
   * Whether the student has been granted a nominal quiz license seat.
   * Drives the quiz tab visibility. False until data loads or for non-students.
   */
  hasQuizAccess: boolean;
  /**
   * Whether the autoscuola auto-assigns a quiz seat to every new sign-up.
   * Read-only from mobile (managed by the owner). False for non-students.
   */
  autoAssignQuizOnSignup: boolean;
  /** Pursued license path (category + transmission). Null until data loads / non-students. */
  licenseCategory: string | null;
  transmission: string | null;
  /**
   * REG-410 — true when a self-registered student still has to pick their own
   * license path at first access. Drives the blocking license-path gate. False
   * until data loads or for non-students.
   */
  needsLicensePath: boolean;
  /**
   * REG-458 — le patenti già conseguite, dalla più recente. Vuoto per chi è al
   * primo percorso. Serve a non raccontare all'allievo che sta ricominciando
   * da capo quando apre il secondo.
   */
  obtainedLicenses: ObtainedLicense[];
  /**
   * REG-458 — tutti i percorsi, dal più vecchio. Serve a "Le tue guide" per
   * capire quali guide sono del percorso in corso e quali di quelli prima.
   * Vuoto su backend vecchi → nessun filtro, come prima.
   */
  licensePaths: LicensePath[];
  /**
   * REG-1005 — il prossimo esame per tipo, dall'agenda (null se non c'è o se
   * il backend è di prima), gli esiti col tentativo e la scadenza del foglio rosa.
   */
  nextTheoryExam: StudentNextExam | null;
  nextDrivingExam: StudentNextExam | null;
  examResults: StudentExamResult[];
  pinkSheetExpiresAt: string | null;
  loading: boolean;
};

export const useStudentPhase = (): UseStudentPhaseResult => {
  const { autoscuolaRole } = useSession();
  const isStudent = isStudentRole(autoscuolaRole);
  const { data, isLoading } = useMyPhase();

  if (!isStudent) {
    return {
      phase: null,
      theoryExamAt: null,
      drivingExamAt: null,
      phasesEnabled: null,
      hasQuizAccess: false,
      autoAssignQuizOnSignup: false,
      licenseCategory: null,
      transmission: null,
      needsLicensePath: false,
      obtainedLicenses: [],
      licensePaths: [],
      nextTheoryExam: null,
      nextDrivingExam: null,
      examResults: [],
      pinkSheetExpiresAt: null,
      loading: false,
    };
  }

  // REG-1005: la data dell'esame viene dall'agenda (l'esame vero) quando il
  // backend la manda; sennò dalla pratica, come prima.
  const nextTheoryExam = data?.nextTheoryExam ?? null;
  const nextDrivingExam = data?.nextDrivingExam ?? null;
  return {
    phase: data?.phase ?? 'PRATICA',
    theoryExamAt: nextTheoryExam?.startsAt ?? data?.theoryExamAt ?? null,
    drivingExamAt: nextDrivingExam?.startsAt ?? data?.drivingExamAt ?? null,
    nextTheoryExam,
    nextDrivingExam,
    examResults: data?.examResults ?? [],
    pinkSheetExpiresAt: data?.pinkSheetExpiresAt ?? null,
    phasesEnabled: data?.phasesEnabled ?? ['PRATICA'],
    hasQuizAccess: Boolean(data?.hasQuizAccess),
    autoAssignQuizOnSignup: Boolean(data?.autoAssignQuizOnSignup),
    licenseCategory: data?.licenseCategory ?? null,
    transmission: data?.transmission ?? null,
    needsLicensePath: Boolean(data?.needsLicensePath),
    obtainedLicenses: data?.obtainedLicenses ?? [],
    licensePaths: data?.licensePaths ?? [],
    loading: isLoading,
  };
};
