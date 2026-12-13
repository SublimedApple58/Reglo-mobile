import React, { useEffect, useState } from 'react';
import { LessonsOverview } from '../../../src/components/LessonsOverview';
import { useSession } from '../../../src/context/SessionContext';
import { regloApi } from '../../../src/services/regloApi';
import type { AutoscuolaStudent } from '../../../src/types/regloApi';

const normalize = (v: string | null | undefined) => (v ?? '').trim().toLowerCase();

const findLinkedStudent = (
  students: AutoscuolaStudent[],
  user: { name: string | null; email: string } | null,
) => {
  if (!user) return null;
  const normalizedEmail = normalize(user.email);
  const normalizedName = normalize(user.name);
  const byEmail = students.find((s) => normalize(s.email) === normalizedEmail);
  if (byEmail) return byEmail;
  if (!normalizedName) return null;
  const byName = students.find(
    (s) => `${normalize(s.firstName)} ${normalize(s.lastName)}` === normalizedName,
  );
  return byName ?? null;
};

/**
 * Accesso durevole a "Le tue guide" dal Profilo (tab Impostazioni) dell'allievo,
 * così le guide annullate sono sempre raggiungibili anche senza guide future in
 * home. Modalità autonoma: risolve l'allievo collegato e passa lo studentId alla
 * vista condivisa, che carica programmate + annullate da sé.
 */
export default function LeTueGuideScreen() {
  const { user } = useSession();
  const [studentId, setStudentId] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const students = await regloApi.getStudents();
        const linked = findLinkedStudent(students, user);
        if (alive) setStudentId(linked?.id ?? null);
      } catch {
        // silenzioso: la vista mostra i propri stati vuoti/di caricamento
      }
    })();
    return () => { alive = false; };
  }, [user]);

  // v2 (piano 004): il foglio (X compresa) è tutto in `LessonsOverview`.
  return <LessonsOverview studentId={studentId} />;
}
