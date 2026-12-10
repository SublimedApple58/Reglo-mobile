import React, { memo, useCallback, useEffect, useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useQueryClient } from '@tanstack/react-query';
import { ClayButton, ClaySurface, Icon3D } from '../clay';
import { useSession } from '../../context/SessionContext';
import { enrollmentStore } from '../../fascicolo/enrollmentStore';
import { dossierFixes, extraRedos, fixCta, fixLine, fixNoteLine, type DossierFix } from '../../fascicolo/redo';
import { useContinueDossier } from '../../fascicolo/useContinueDossier';
import { queryKeys } from '../../hooks/queries/queryKeys';
import { notificationEvents } from '../../services/notificationEvents';
import { subscribePushIntent } from '../../services/pushNotifications';
import { CLAY } from '../../theme/clay';
import type { StudentDossierExtraDocument, StudentDossierItem } from '../../types/regloApi';
import { isStudent } from '../../utils/roles';
import { ATTENTION, DossierHomeCard } from './DossierParts';

/** La campanella oro della web app: l'autoscuola ti ha scritto. */
const BELL_ART = require('../../../assets/web/menu/bell-gold.png');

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
    <ClaySurface style={s.card} testID="home-dossier-fix">
      <View style={s.head}>
        <Icon3D source={BELL_ART} size={56} />
        <View style={s.headText}>
          <Text style={s.title}>Da sistemare</Text>
          <Text style={s.line}>
            {fixes.length > 1 ? "L'autoscuola ti ha rimandato indietro alcune cose" : "L'autoscuola ti ha rimandato indietro una cosa"}
          </Text>
        </View>
      </View>
      <View style={s.list}>
        {fixes.map((fix) => {
          const note = fixNoteLine(fix);
          return (
            <View key={fix.step} style={s.row} testID={`home-dossier-fix-${fix.step}`}>
              <View style={s.mark} />
              <View style={s.rowText}>
                <Text style={s.what}>{fix.what}</Text>
                <Text style={s.why}>{fixLine(fix)}</Text>
                {note ? <Text style={s.note}>{note}</Text> : null}
              </View>
            </View>
          );
        })}
      </View>
      <ClayButton title={fixCta(fixes)} onPress={onFix} testID="home-dossier-fix-cta" />
    </ClaySurface>
  );
});

export function DossierHomeEntry({
  dossier,
}: {
  dossier: { done: number; total: number; items: StudentDossierItem[]; extraDocuments?: StudentDossierExtraDocument[] };
}) {
  const continueDossier = useContinueDossier();
  const fix = useFixDossier();
  const fixes = useMemo(
    () => dossierFixes(dossier.items, extraRedos(dossier.extraDocuments)),
    [dossier.items, dossier.extraDocuments],
  );
  return fixes.length > 0 ? (
    <DossierFixCard fixes={fixes} onFix={fix} />
  ) : (
    <DossierHomeCard
      done={dossier.done}
      total={dossier.total}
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
  title: { fontSize: 22, fontWeight: '600', letterSpacing: -0.4, color: CLAY.ink },
  line: { fontSize: 15, lineHeight: 20, color: CLAY.ink3, marginTop: 3 },
  // Il filo d'ambra dice «guarda qui» senza allarmare: niente fondi colorati.
  card: { boxShadow: `0px 0px 0px 1.5px ${ATTENTION.ring}, 0px 10px 24px -14px rgba(17,17,17,0.28)` },
  list: { marginTop: 18, marginBottom: 20, gap: 16 },
  row: { flexDirection: 'row', gap: 12 },
  // Una tacca d'ambra a sinistra di ogni cosa da rifare.
  mark: { width: 3, borderRadius: 2, backgroundColor: ATTENTION.mark, alignSelf: 'stretch' },
  rowText: { flex: 1, minWidth: 0, gap: 2 },
  what: { fontSize: 17, lineHeight: 22, fontWeight: '600', color: CLAY.ink, letterSpacing: -0.3 },
  why: { fontSize: 16, lineHeight: 22, color: CLAY.ink },
  note: { fontSize: 15, lineHeight: 21, color: CLAY.ink3 },
});
