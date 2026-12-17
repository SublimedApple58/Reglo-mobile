export const isInstructor = (role: string | null | undefined): boolean =>
  role === 'INSTRUCTOR' || role === 'INSTRUCTOR_OWNER';

export const isOwner = (role: string | null | undefined): boolean =>
  role === 'OWNER' || role === 'INSTRUCTOR_OWNER';

export const isStudent = (role: string | null | undefined): boolean =>
  role === 'STUDENT';

/**
 * Prima schermata dopo l'avvio o il login: la home per tutti (Agenda per
 * istruttori e titolari). «Oggi» dei titolari non è più una tab (piano 018).
 */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export const homeRouteFor = (_role?: string | null): '/(tabs)/home' => '/(tabs)/home';

/**
 * REG-821 — ogni ruolo resta nelle sue tab. Le tab fuori ruolo sono nascoste
 * dalla barra ma restano rotte vere: il tasto indietro di Android o un link
 * ci arrivavano lo stesso (un allievo finiva su «Oggi» del titolare).
 * `home`, `settings`, `quiz` e `inbox` sono di tutti: cambiano contenuto col ruolo.
 */
export type GuardedTab = 'today' | 'role' | 'drive' | 'notes' | 'more' | 'guide' | 'swaps';

export const tabAllowedFor = (tab: GuardedTab, role: string | null | undefined): boolean => {
  switch (tab) {
    case 'today':
      // Piano 018: «Oggi» non è più di nessuno (si torna all'Agenda).
      return false;
    case 'role':
    case 'drive':
    case 'notes':
    case 'more':
      return isOwner(role) || isInstructor(role);
    case 'guide':
    case 'swaps':
      return isStudent(role);
  }
};
