import type { ImageSourcePropType } from 'react-native';
import type { AuthPayload } from '../types/regloApi';
import type { FlowMoment } from './FlowContext';

/** La festa 3D dei momenti d'arrivo (piano 009, anteprima 01). */
export const WELCOME_ART: ImageSourcePropType = require('../../assets/icons3d-ai/festa.png');

/** L'autoscuola appena aperta dalla risposta di login (nome e logo), o solo il nome che si conosceva già. */
export function payloadSchool(payload: AuthPayload | null, fallbackName?: string | null) {
  const company = payload?.companies.find((c) => c.id === payload.activeCompanyId) ?? null;
  const name = company?.name ?? fallbackName ?? null;
  return name ? { name, logoUrl: company?.logoUrl ?? null } : null;
}

type RunMoment = (options: FlowMoment & { advance?: boolean; hold?: boolean; minMs?: number }) => Promise<void>;

/**
 * «Eccoti, Sara!» in fondo a registrazione, primo accesso e onboarding.
 * - Si entra nella home: è il momento vero a tutta pagina (`Moment`): festa
 *   170, logo accanto al nome dell'autoscuola, coriandoli B, «Andiamo» nera.
 *   Si risolve al tocco su «Andiamo» (poi si apre la sessione).
 * - Si continua coi documenti (modulo Gestionale): un attimo di passaggio con
 *   la stessa festa, perché subito dopo arriva l'«Eccoti» dell'iscrizione con la sua CTA.
 */
export async function runWelcome(
  runMoment: RunMoment,
  { name, school, continues }: { name: string; school: { name: string; logoUrl?: string | null } | null; continues: boolean },
): Promise<void> {
  const title = name ? `Eccoti, ${name}!` : 'Eccoti!';
  if (continues) {
    await runMoment({ title, art: WELCOME_ART, advance: false, hold: true, minMs: 700 });
    return;
  }
  await new Promise<void>((resolve, reject) => {
    runMoment({
      title,
      art: WELCOME_ART,
      school: school ? { ...school, after: ' ti aspetta' } : null,
      subtitle: school ? undefined : 'Si parte.',
      cta: { label: 'Andiamo', onPress: resolve },
      confetti: true,
      advance: false,
      hold: true,
      minMs: 0,
    }).catch(reject);
  });
}
