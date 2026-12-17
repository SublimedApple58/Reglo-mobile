import React, { memo, useCallback, useEffect, useMemo } from 'react';
import type { ImageSourcePropType } from 'react-native';
import { useQueryClient } from '@tanstack/react-query';
import { RowCard } from '../v2';
import { useSession } from '../../context/SessionContext';
import { studentProgress } from '../../fascicolo/doneMoment';
import { enrollmentStore } from '../../fascicolo/enrollmentStore';
import { dossierFixes, extraRedos, fixCta, fixSentence, type DossierFix } from '../../fascicolo/redo';
import { useContinueDossier } from '../../fascicolo/useContinueDossier';
import { queryKeys } from '../../hooks/queries/queryKeys';
import { notificationEvents } from '../../services/notificationEvents';
import { subscribePushIntent } from '../../services/pushNotifications';
import { VITA_ART } from '../../theme/vitaArt';
import type { StudentDossierExtraDocument, StudentDossierItem } from '../../types/regloApi';
import { isStudent } from '../../utils/roles';
import { CardChevron, DossierHomeCard } from './DossierParts';
import type { EnrollStepKey } from '../../fascicolo/enrollment';

/** «Da sistemare»: l'avvertenza, non la campanella (la campanella vuol dire notifica). */
export const FIX_ART = VITA_ART.avvertenza;

/**
 * La card del fascicolo in home (flusso unico, 10/12/2026). Di solito è «Il
 * tuo fascicolo · Continua», che rientra nel percorso della registrazione.
 * Quando la segreteria ha rimandato indietro qualcosa (REG-865) al suo posto
 * c'è «Da sistemare»: cosa va rifatto e perché, e un tocco apre solo quei
 * passi, in fila.
 */

/** Apre il percorso sui soli passi rimandati. */
export function useFixDossier() {
  const { user } = useSession();
  return useCallback(() => {
    if (user?.id) void enrollmentStore.start({ userId: user.id, offset: 0, fix: true });
  }, [user?.id]);
}

/** L'icona 3D del passo da rifare (anteprima 009 fascicolo/02: la foto = polaroid). */
const FIX_STEP_ART: Record<EnrollStepKey, ImageSourcePropType> = {
  tax: VITA_ART.tessera,
  document: VITA_ART.tessera,
  permit: VITA_ART.tessera,
  residence: VITA_ART.edificio,
  photo: require('../../../assets/icons3d-ai/polaroid.png'),
  signature: require('../../../assets/icons3d-ai/penna.png'),
  medical: VITA_ART.certificato,
  guardian: VITA_ART.telefono,
  contract: VITA_ART.contratto,
};
const fixArt = (fix: DossierFix) => (fix.step.startsWith('other:') ? VITA_ART.tessera : FIX_STEP_ART[fix.step as EnrollStepKey]);

/**
 * «Da sistemare» (anteprima 009 fascicolo/02): UNA riga-card al posto della
 * prossima cosa da fare. Icona 3D del passo (niente triangolo d'avviso),
 * titolo = cosa si fa («Rifai la foto»), sotto il motivo della segreteria fra
 * virgolette (fino a 2 righe); più cose = i loro nomi. Il tocco apre i passi da
 * rifare, in fila. `bare` resta per la schermata d'attesa (non cambia niente).
 */
export const DossierFixCard = memo(function DossierFixCard({
  fixes,
  onFix,
}: {
  fixes: DossierFix[];
  onFix: () => void;
  bare?: boolean;
}) {
  const one = fixes.length === 1 ? fixes[0] : null;
  return (
    <RowCard
      icon={fixArt(fixes[0])}
      title={fixCta(fixes)}
      subtitle={one ? `«${fixSentence(one)}»` : fixes.map((f) => f.what).join(' · ')}
      // Card con icona 3D: al massimo titolo + UNA riga (Tiziano 17/12/2026); il motivo intero si legge aprendo.
      subtitleLines={1}
      onPress={onFix}
      trailing={<CardChevron />}
      testID="home-dossier-fix"
    />
  );
});

export function DossierHomeEntry({
  dossier,
  bare = false,
}: {
  dossier: { items: StudentDossierItem[]; extraDocuments?: StudentDossierExtraDocument[] };
  /** La schermata dice già «Una cosa da sistemare» nel titolo: la card non lo ripete. */
  bare?: boolean;
}) {
  const continueDossier = useContinueDossier();
  const fix = useFixDossier();
  const fixes = useMemo(
    () => dossierFixes(dossier.items, extraRedos(dossier.extraDocuments)),
    [dossier.items, dossier.extraDocuments],
  );
  const progress = studentProgress(dossier.items);
  return fixes.length > 0 ? (
    <DossierFixCard fixes={fixes} onFix={fix} bare={bare} />
  ) : (
    <DossierHomeCard
      done={progress.done}
      total={progress.total}
      onContinue={continueDossier}
      waiting={
        dossier.items.some((i) => i.state === 'todo')
          ? null
          : dossier.items.some((i) => i.key === 'guardian' && i.state === 'waiting')
            ? 'aspetta il genitore'
            : 'in verifica'
      }
    />
  );
}

/**
 * Le push del fascicolo (REG-865). «Una cosa da rifare» (`fascicolo_redo`): il
 * fascicolo si rilegge subito, così compare «Da sistemare» (in attesa di
 * conferma o in home), e il tocco sulla notifica apre direttamente i passi da
 * rifare. «Fascicolo approvato» (`fascicolo_approved`) e il cambio di fase: si
 * rilegge il cancello. Senza interfaccia: sta accanto alle schermate, nel
 * layout principale.
 */
export function DossierRedoPush() {
  const queryClient = useQueryClient();
  const { user, autoscuolaRole, activeCompanyId, status } = useSession();
  const student = status === 'ready' && isStudent(autoscuolaRole);
  const userId = user?.id;
  useEffect(() => {
    if (!student || !userId) return;
    return subscribePushIntent((intent, _data, tapped) => {
      // «Fascicolo approvato» (o il cambio di fase che lo approva): il cancello si rilegge e si entra nella home.
      if (intent === 'fascicolo_approved' || intent === 'student_phase_change') {
        void queryClient.invalidateQueries({ queryKey: queryKeys.studentDossier(activeCompanyId) });
        // L'elenco notifiche si rilegge dal server: la riga arriva da lì.
        if (intent === 'fascicolo_approved') notificationEvents.requestRefresh();
        return;
      }
      if (intent !== 'fascicolo_redo') return;
      void queryClient.invalidateQueries({ queryKey: queryKeys.studentDossier(activeCompanyId) });
      notificationEvents.requestRefresh();
      if (tapped) void enrollmentStore.start({ userId, offset: 0, fix: true });
    });
  }, [activeCompanyId, queryClient, student, userId]);
  return null;
}
