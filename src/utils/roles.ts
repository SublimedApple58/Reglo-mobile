export const isInstructor = (role: string | null | undefined): boolean =>
  role === 'INSTRUCTOR' || role === 'INSTRUCTOR_OWNER';

export const isOwner = (role: string | null | undefined): boolean =>
  role === 'OWNER' || role === 'INSTRUCTOR_OWNER';

export const isStudent = (role: string | null | undefined): boolean =>
  role === 'STUDENT';

/**
 * Prima schermata dopo l'avvio o il login: «Oggi» per i titolari (REG-794),
 * la home (Agenda per l'istruttore) per tutti gli altri.
 */
export const homeRouteFor = (role: string | null | undefined): '/(tabs)/today' | '/(tabs)/home' =>
  isOwner(role) ? '/(tabs)/today' : '/(tabs)/home';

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
      return isOwner(role);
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
