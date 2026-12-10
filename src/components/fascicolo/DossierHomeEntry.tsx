import React, { memo, useCallback, useEffect, useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useQueryClient } from '@tanstack/react-query';
import { ClayButton, ClaySurface, Icon3D } from '../clay';
import { useSession } from '../../context/SessionContext';
import { studentProgress } from '../../fascicolo/doneMoment';
import { enrollmentStore } from '../../fascicolo/enrollmentStore';
import { dossierFixes, extraRedos, fixCta, fixSentence, type DossierFix } from '../../fascicolo/redo';
import { useContinueDossier } from '../../fascicolo/useContinueDossier';
import { queryKeys } from '../../hooks/queries/queryKeys';
import { notificationEvents } from '../../services/notificationEvents';
import { subscribePushIntent } from '../../services/pushNotifications';
import { CLAY } from '../../theme/clay';
import { VITA_ART } from '../../theme/vitaArt';
import type { StudentDossierExtraDocument, StudentDossierItem } from '../../types/regloApi';
import { isStudent } from '../../utils/roles';
import { DossierHomeCard } from './DossierParts';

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

/**
 * La card «Da sistemare»: per ogni cosa rimandata il nome e la frase della
 * segreteria, in tipografia, poi la CTA. Niente fili colorati, barrette o
 * titoli doppi (Tiziano, 10/12). `bare` = sta in una schermata che dice già
 * «Una cosa da sistemare» (l'attesa): niente testata, il nome della cosa è il
 * titolo della card.
 */
export const DossierFixCard = memo(function DossierFixCard({
  fixes,
  onFix,
  bare = false,
}: {
  fixes: DossierFix[];
  onFix: () => void;
  bare?: boolean;
}) {
  const one = fixes.length === 1 ? fixes[0] : null;
  return (
    <ClaySurface testID="home-dossier-fix">
      {bare ? null : (
        <View style={s.head}>
          <Icon3D source={FIX_ART} size={56} />
          <View style={s.headText}>
            <Text style={s.title}>Da sistemare</Text>
            <Text style={s.line}>{one ? one.what : `${fixes.length} cose da rifare`}</Text>
          </View>
        </View>
      )}
      <View style={[s.list, bare && s.listBare]}>
        {one ? (
          <View style={s.item} testID={`home-dossier-fix-${one.step}`}>
            {bare ? <Text style={s.title}>{one.what}</Text> : null}
            <Text style={s.why}>{fixSentence(one)}</Text>
          </View>
        ) : (
          fixes.map((fix, i) => (
            <View key={fix.step} style={[s.item, i > 0 && s.itemNext]} testID={`home-dossier-fix-${fix.step}`}>
              <Text style={s.what}>{fix.what}</Text>
              <Text style={s.why}>{fixSentence(fix)}</Text>
            </View>
          ))
        )}
      </View>
      <ClayButton title={fixCta(fixes)} onPress={onFix} testID="home-dossier-fix-cta" />
    </ClaySurface>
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

const s = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  headText: { flex: 1, minWidth: 0 },
  title: { fontSize: 22, lineHeight: 28, fontWeight: '600', letterSpacing: -0.4, color: CLAY.ink },
  line: { fontSize: 15, lineHeight: 20, color: CLAY.ink3, marginTop: 3 },
  list: { marginTop: 18, marginBottom: 20 },
  listBare: { marginTop: 0 },
  item: { gap: 4 },
  // Più cose: un filo sottile fra l'una e l'altra.
  itemNext: { marginTop: 14, paddingTop: 14, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: 'rgba(17,17,17,0.14)' },
  what: { fontSize: 17, lineHeight: 22, fontWeight: '600', color: CLAY.ink, letterSpacing: -0.3 },
  why: { fontSize: 16, lineHeight: 22, color: CLAY.ink2 },
});
