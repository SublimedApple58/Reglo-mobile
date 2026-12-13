import { useSegments } from 'expo-router';

/**
 * REG-966 — il profilo si apre da due stack: la tab Profilo (`settings/`) e,
 * per chi è in attesa e non ha quella tab, lo stack della Home
 * (`home/profilo`). Le pagine figlie stanno nello stesso stack da cui si è
 * partiti.
 */
export function useProfileRoutes() {
  const segments = useSegments() as string[];
  const base = segments[1] === 'home' ? '/(tabs)/home' : '/(tabs)/settings';
  return {
    edit: `${base}/profile-edit`,
    dati: `${base}/profilo-dati`,
    documenti: `${base}/profilo-documenti`,
    viewer: `${base}/documento-visore`,
    contractText: `${base}/fascicolo-contratto-testo`,
    about: `${base}/about`,
  };
}
