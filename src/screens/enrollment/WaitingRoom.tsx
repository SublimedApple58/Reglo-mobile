import React from 'react';
import { Alert, ImageSourcePropType, RefreshControl, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Moment, MomentPill } from '../../components/v2';
import { DOSSIER_ICON, DossierList, DossierRow, DossierSectionTitle } from '../../components/fascicolo/DossierParts';
import type { EnrollStep, EnrollStepKey, WaitingStage } from '../../fascicolo/enrollment';
import { fixCta, fixSentence, redoRowTitle, type DossierFix } from '../../fascicolo/redo';
import { useSession } from '../../context/SessionContext';
import { V2 } from '../../theme/v2';
import type { StudentDossierExtraDocument, StudentDossierItem } from '../../types/regloApi';

/**
 * «In attesa di conferma» (REG-865) — con il modulo Gestionale acceso, finita
 * la registrazione l'allievo NON entra nella home finché la segreteria non
 * approva il fascicolo. Aspetta qui.
 *
 * Piano 009, anteprime 08–10 (approvate da Tiziano il 15/12/2026): i tre stati
 * sono il momento v2 (`Moment`): l'icona 3D 170 al centro (la clessidra
 * dell'attesa, quello che manca, la cosa da rifare), il titolo, la riga col
 * LOGO accanto al nome dell'autoscuola, una riga grigia, la CTA nera e «Vedi il
 * fascicolo» grigio. «Esci» diretto in alto a sinistra (come la pagina d'invito
 * di Airbnb), poi lo stesso avviso. Su «Da sistemare» niente allarmi: le parole
 * della segreteria fra virgolette e «Niente di grave». Niente coriandoli: è
 * un'attesa. All'approvazione arriva la festa (`EnrollmentFlow`).
 */

const icon = {
  fotocamera: require('../../../assets/icons3d-ai/fotocamera.png'),
  busta: require('../../../assets/icons3d-ai/busta.png'),
  polaroid: require('../../../assets/icons3d-ai/polaroid.png'),
  penna: require('../../../assets/icons3d-ai/penna.png'),
  certificato: require('../../../assets/icons3d-ai/certificato.png'),
  telefono: require('../../../assets/icons3d-ai/telefono.png'),
  contratto: require('../../../assets/icons3d-ai/cartellino.png'),
  clessidra: require('../../../assets/icons3d-ai/clessidra.png'),
} satisfies Record<string, ImageSourcePropType>;

/** L'icona di ogni passo, come nei passi. */
const STEP_ART: Record<EnrollStepKey, ImageSourcePropType> = {
  tax: icon.fotocamera,
  document: icon.fotocamera,
  permit: icon.fotocamera,
  residence: icon.busta,
  photo: icon.polaroid,
  signature: icon.penna,
  medical: icon.certificato,
  guardian: icon.telefono,
  contract: icon.contratto,
};
const STEP_WHAT: Record<EnrollStepKey, string> = {
  tax: 'la tessera sanitaria',
  document: 'il documento',
  permit: 'il permesso di soggiorno',
  residence: 'la residenza',
  photo: 'la foto',
  signature: 'la firma',
  medical: 'il certificato',
  guardian: 'il genitore',
  contract: 'il contratto',
};
const STEP_CTA: Partial<Record<EnrollStepKey, string>> = {
  medical: 'Fotografa il certificato',
  photo: 'Fai la foto',
  signature: 'Firma',
  tax: 'Fotografa la tessera',
  document: 'Fotografa il documento',
};
const fixed = (step: EnrollStep | undefined): EnrollStepKey | null =>
  step && !step.startsWith('other:') ? (step as EnrollStepKey) : null;

/** «ti chiede di rifarla / rifarlo»: il pronome dall'articolo di quello che si rifà («La foto», «Il documento»). */
function redoAfter(fixes: readonly DossierFix[]): string {
  if (fixes.length !== 1) return ' ti chiede qualche ritocco';
  const what = fixes[0].what.trim().toLowerCase();
  const pronoun = /^la /.test(what) ? 'la' : /^le /.test(what) ? 'le' : /^(i |gli )/.test(what) ? 'li' : 'lo';
  return ` ti chiede di rifar${pronoun}`;
}

type WaitingMoment = { art: ImageSourcePropType; title: string; after: string; line: string; cta: string | null };

function momentFor(
  stage: WaitingStage,
  steps: readonly EnrollStep[],
  fixes: readonly DossierFix[],
  name: string | null,
  guardianWaiting: boolean,
): WaitingMoment {
  if (stage === 'fix') {
    const one = fixes.length === 1 ? fixes[0] : null;
    const key = fixed(fixes[0]?.step);
    return {
      art: key ? STEP_ART[key] : icon.fotocamera,
      title: one ? fixCta(fixes) : 'Alcune cose da sistemare',
      after: redoAfter(fixes),
      line: `${one ? `«${fixSentence(one)}»` : `${fixes.map((f) => f.what).join(', ')}.`}\nNiente di grave, ci vuole un attimo.`,
      cta: fixCta(fixes),
    };
  }
  if (stage === 'complete') {
    const key = steps.length === 1 ? fixed(steps[0]) : null;
    return {
      art: key ? STEP_ART[key] : icon.busta,
      title: key ? `Manca solo\n${STEP_WHAT[key]}` : name ? `Ti manca poco, ${name}` : 'Ti manca poco',
      after: key ? ' aspetta solo questo' : ' aspetta solo questi',
      line: 'Poi il fascicolo parte da solo.',
      cta: (key && STEP_CTA[key]) || 'Continua',
    };
  }
  return {
    art: icon.clessidra,
    title: 'Fascicolo inviato',
    after: guardianWaiting ? ' aspetta la firma del tuo genitore' : ' lo sta guardando',
    line: guardianWaiting ? 'Poi lo guarda. Ti avvisiamo noi.' : 'Ti avvisiamo noi appena ha finito.',
    cta: null,
  };
}

/** Il nome di quello che manca: se del documento d'identità manca solo il permesso di soggiorno, si dice quello. */
const todoName = (item: StudentDossierItem) => {
  const open = item.issues.filter((i) => i.severity !== 'notice');
  return item.key === 'identity_document' && open.length > 0 && open.every((i) => i.field === 'residencePermit')
    ? 'Permesso di soggiorno'
    : item.title;
};

/** Le righe del fascicolo, nel foglio «Vedi il fascicolo»: prima quello che tocca all'allievo, poi i fatti. */
export function WaitingDossierRows({
  items,
  extraDocuments = [],
}: {
  items: readonly StudentDossierItem[];
  extraDocuments?: readonly StudentDossierExtraDocument[];
}) {
  const rejected = (item: StudentDossierItem) => (item.redo?.length ?? 0) > 0;
  const open = items.filter((i) => i.state === 'todo').sort((a, b) => Number(rejected(b)) - Number(rejected(a)));
  const closed = items.filter((i) => i.state !== 'todo');
  const extraOpen = extraDocuments.filter((d) => d.state === 'todo');
  const extraClosed = extraDocuments.filter((d) => d.state !== 'todo');
  const row = (item: StudentDossierItem) => (
    <DossierRow
      key={item.key}
      icon={DOSSIER_ICON[item.key]}
      title={rejected(item) ? redoRowTitle(item) : item.state === 'todo' ? todoName(item) : item.title}
      detail={rejected(item) ? null : item.detail}
      // Anteprima 009 iscrizione/03: in «Da fare» solo la voce (la sezione lo dice già); nei «Fatti» il valore grigio.
      value={rejected(item) ? 'Da rifare' : item.state === 'todo' ? null : item.value}
      strong={item.state === 'todo' || rejected(item)}
      done={item.state === 'done'}
      closed={item.state !== 'todo' && !rejected(item)}
      testID={`waiting-row-${item.key}`}
    />
  );
  return (
    <View style={s.rows}>
      {open.length || extraOpen.length ? (
        <View style={s.section}>
          <DossierSectionTitle>Da fare</DossierSectionTitle>
          <DossierList>
            {open.map(row)}
            {extraOpen.map((d) => (
              <DossierRow key={d.requirement} icon="document" title={d.label} value="Da rifare" strong testID={`waiting-row-${d.requirement}`} />
            ))}
          </DossierList>
        </View>
      ) : null}
      {closed.length || extraClosed.length ? (
        <View style={s.section}>
          <DossierSectionTitle>Fatti</DossierSectionTitle>
          <DossierList>
            {closed.map(row)}
            {extraClosed.map((d) => (
              <DossierRow key={d.requirement} icon="document" title={d.label} value="In verifica" testID={`waiting-row-${d.requirement}`} />
            ))}
          </DossierList>
        </View>
      ) : null}
    </View>
  );
}

export function WaitingRoom({
  name,
  school,
  schoolLogoUrl,
  items,
  steps,
  stage,
  fixes,
  onFix,
  onContinue,
  refreshing,
  onRefresh,
}: {
  name: string | null;
  school: string | null;
  schoolLogoUrl: string | null;
  items: readonly StudentDossierItem[];
  /** I passi che toccano ancora all'allievo (`enrollmentPlan`). */
  steps: readonly EnrollStep[];
  stage: WaitingStage;
  fixes: DossierFix[];
  onFix: () => void;
  onContinue: () => void;
  refreshing: boolean;
  onRefresh: () => void;
}) {
  const router = useRouter();
  const { signOut } = useSession();
  const who = school?.trim() || "L'autoscuola";
  const guardianWaiting = items.some((i) => i.key === 'guardian' && i.state === 'waiting');
  const m = momentFor(stage, steps, fixes, name, guardianWaiting);

  const openDossier = () => router.push('/iscrizione/fascicolo');
  // «Esci» diretto (anteprima 08): un tocco, poi l'avviso di sistema.
  const exit = () =>
    Alert.alert("Esci dall'account", 'Vuoi davvero uscire?', [
      { text: 'Annulla', style: 'cancel' },
      { text: 'Esci', style: 'destructive', onPress: () => signOut().catch(() => undefined) },
    ]);

  return (
    <View style={s.root} testID="waiting-room">
      <Moment
        art={m.art}
        title={m.title}
        school={{ name: who, logoUrl: schoolLogoUrl, after: m.after }}
        line={m.line}
        top={<MomentPill label="Esci" onPress={exit} testID="waiting-exit" />}
        cta={m.cta ? { label: m.cta, onPress: stage === 'fix' ? onFix : onContinue, testID: 'waiting-cta' } : null}
        secondary={{ label: 'Vedi il fascicolo', onPress: openDossier, testID: 'waiting-dossier' }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={V2.ink3} />}
        testID={`waiting-${stage}`}
      />
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: V2.bg },
  // Anteprima 009 iscrizione/03: «Da fare» a 8 dalla testata del foglio (il titolo di sezione porta 36 sopra), sezioni a 36.
  rows: { marginTop: -32 },
  section: {},
});
