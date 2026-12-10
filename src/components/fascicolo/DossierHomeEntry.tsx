import React, { memo, useCallback, useEffect, useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useQueryClient } from '@tanstack/react-query';
import { ClayButton, ClaySurface, Icon3D } from '../clay';
import { useSession } from '../../context/SessionContext';
import { enrollmentStore } from '../../fascicolo/enrollmentStore';
import { dossierFixes, fixLine, type DossierFix } from '../../fascicolo/redo';
import { useContinueDossier } from '../../fascicolo/useContinueDossier';
import { queryKeys } from '../../hooks/queries/queryKeys';
import { subscribePushIntent } from '../../services/pushNotifications';
import { CLAY } from '../../theme/clay';
import { VITA_ART } from '../../theme/vitaArt';
import type { StudentDossierItem } from '../../types/regloApi';
import { isStudent } from '../../utils/roles';
import { DossierHomeCard } from './DossierParts';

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

export const DossierFixCard = memo(function DossierFixCard({ fixes, onFix }: { fixes: DossierFix[]; onFix: () => void }) {
  return (
    <ClaySurface testID="home-dossier-fix">
      <View style={s.head}>
        <Icon3D source={VITA_ART.cartellina} size={64} />
        <View style={s.headText}>
          <Text style={s.title}>Da sistemare</Text>
          <Text style={s.line}>
            {fixes.length > 1 ? "L'autoscuola ti chiede di rifare alcune cose" : "L'autoscuola ti chiede di rifare una cosa"}
          </Text>
        </View>
      </View>
      <View style={s.list}>
        {fixes.map((fix, i) => (
          <View key={fix.step} style={[s.row, i > 0 && s.rowDivider]} testID={`home-dossier-fix-${fix.step}`}>
            <Text style={s.what}>{fix.what}</Text>
            <Text style={s.why}>{fixLine(fix)}</Text>
          </View>
        ))}
      </View>
      <ClayButton title="Sistema" compact onPress={onFix} testID="home-dossier-fix-cta" />
    </ClaySurface>
  );
});

export function DossierHomeEntry({ dossier }: { dossier: { done: number; total: number; items: StudentDossierItem[] } }) {
  const continueDossier = useContinueDossier();
  const fix = useFixDossier();
  const fixes = useMemo(() => dossierFixes(dossier.items), [dossier.items]);
  return fixes.length > 0 ? (
    <DossierFixCard fixes={fixes} onFix={fix} />
  ) : (
    <DossierHomeCard done={dossier.done} total={dossier.total} onContinue={continueDossier} />
  );
}

/**
 * Push «Una cosa da rifare» (`data.kind = fascicolo_redo`): il fascicolo si
 * rilegge subito, così in home compare «Da sistemare»; il tocco sulla notifica
 * apre direttamente i passi da rifare. Senza interfaccia: sta accanto alle
 * schermate, nel layout principale.
 */
export function DossierRedoPush() {
  const queryClient = useQueryClient();
  const { user, autoscuolaRole, activeCompanyId, status } = useSession();
  const student = status === 'ready' && isStudent(autoscuolaRole);
  const userId = user?.id;
  useEffect(() => {
    if (!student || !userId) return;
    return subscribePushIntent((intent, _data, tapped) => {
      if (intent !== 'fascicolo_redo') return;
      void queryClient.invalidateQueries({ queryKey: queryKeys.studentDossier(activeCompanyId) });
      if (tapped) void enrollmentStore.start({ userId, offset: 0, fix: true });
    });
  }, [activeCompanyId, queryClient, student, userId]);
  return null;
}

const s = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  headText: { flex: 1, minWidth: 0 },
  title: { fontSize: 22, fontWeight: '600', letterSpacing: -0.4, color: CLAY.ink },
  line: { fontSize: 15, lineHeight: 20, color: CLAY.ink3, marginTop: 3 },
  list: { marginTop: 14, marginBottom: 16 },
  row: { paddingVertical: 12, gap: 2 },
  rowDivider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: 'rgba(17,17,17,0.12)' },
  what: { fontSize: 17, lineHeight: 22, fontWeight: '600', color: CLAY.ink, letterSpacing: -0.3 },
  why: { fontSize: 15, lineHeight: 21, color: CLAY.ink2 },
});
