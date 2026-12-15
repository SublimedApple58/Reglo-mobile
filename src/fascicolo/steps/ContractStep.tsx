import React, { useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import * as Application from 'expo-application';
import * as Device from 'expo-device';
import { Bone, Checkbox, SkeletonPulse } from '../../components/v2';
import { useSession } from '../../context/SessionContext';
import { queryKeys } from '../../hooks/queries/queryKeys';
import { RegloApiError } from '../../services/apiClient';
import { regloApi } from '../../services/regloApi';
import { V2_FONT } from '../../theme/fonts';
import { V2 } from '../../theme/v2';
import * as Haptics from '../../utils/haptics';
import { STUDENT_CONSENT_TEXT_SHORT } from '../contract';
import { useDossierExit } from '../dossierFlow';
import { DossierStep, DossierStepShell, useStepDirection } from './DossierStepShell';
import { DossierRow } from '../../components/fascicolo/DossierParts';

/**
 * REG-858 — «Contratto e privacy» (anteprima m12, T-1.16). Decisione del 9/12:
 * niente codice SMS. Anteprima 009/fascicolo 11: la riga «Contratto e
 * privacy» apre il testo in un form sheet che scorre da sé, la casella di conferma
 * accende «Firma». La firma va nel registro di REG-861 (versioni, impronta del
 * testo, IP e dispositivo).
 *
 * Contratto non ancora pubblicato dall'autoscuola: come la pagina del genitore
 * (15), lo si dice e la firma non si propone; la voce aspetta senza bloccare.
 */

const PROGRESS = 0.92;
export const contractQueryKey = (companyId: string | null | undefined) => ['student-contract', companyId] as const;

const deviceLine = () =>
  [Device.modelName, `${Platform.OS === 'ios' ? 'iOS' : 'Android'} ${Device.osVersion ?? ''}`.trim(), `Reglo ${Application.nativeApplicationVersion ?? ''}`.trim()]
    .filter(Boolean)
    .join(' · ');

const errorText = (e: unknown) => {
  const payload = e instanceof RegloApiError ? (e.payload as { error?: string } | null) : null;
  return payload?.error ?? 'Non siamo riusciti a firmare. Riprova.';
};

export function ContractStep() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { activeCompanyId } = useSession();
  const direction = useStepDirection();
  const exit = useDossierExit();
  const queryKey = contractQueryKey(activeCompanyId);
  const query = useQuery({
    queryKey,
    queryFn: () => regloApi.getMyContract(),
    enabled: !!activeCompanyId,
    refetchOnMount: 'always',
  });
  const [accepted, setAccepted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Si parte dalla risposta fresca: il contratto può essere appena stato pubblicato o cambiato.
  const data = query.isFetchedAfterMount ? query.data : undefined;
  const contract = data?.contract ?? null;

  const sign = async () => {
    if (!accepted || !contract) return;
    setBusy(true);
    setError(null);
    try {
      await regloApi.signMyContract({ device: deviceLine() });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey }),
        queryClient.invalidateQueries({ queryKey: queryKeys.studentDossier(activeCompanyId) }),
      ]);
      exit.done();
    } catch (e) {
      // Già firmato (es. da un altro telefono): il fascicolo si aggiorna e si esce.
      if (e instanceof RegloApiError && (e.payload as { code?: string } | null)?.code === 'signed') {
        await queryClient.invalidateQueries({ queryKey: queryKeys.studentDossier(activeCompanyId) });
        exit.done();
        return;
      }
      setError(errorText(e));
      setBusy(false);
    }
  };

  const openText = () => router.push(exit.sheet('contratto-testo'));

  if (!data) {
    return (
      <DossierStepShell
        stepKey="contract-loading"
        direction={direction}
        progress={PROGRESS}
        onBack={exit.leave}
        onClose={exit.close}
        cta={{ title: 'Firma', onPress: () => undefined, disabled: true, testID: 'contract-cta' }}
      >
        <DossierStep title="Contratto e privacy" testID="contract-loading">
          {/* La forma vera della riga tipo Profilo che arriva. */}
          <SkeletonPulse style={[s.skRow, s.block]}>
            <Bone w={24} h={24} r={6} />
            <View style={s.skTx}>
              <Bone w="56%" h={14} />
              <Bone w="24%" h={12} />
            </View>
          </SkeletonPulse>
        </DossierStep>
      </DossierStepShell>
    );
  }

  if (!contract) {
    return (
      <DossierStepShell
        stepKey="contract-waiting"
        direction={direction}
        progress={PROGRESS}
        onBack={exit.leave}
        onClose={exit.close}
        cta={{ title: exit.inFlow ? 'Continua' : 'Fatto', onPress: exit.done, testID: 'contract-cta' }}
      >
        <DossierStep
          title="Contratto e privacy"
          subtitle="L'autoscuola sta preparando il contratto. Lo firmi appena è pronto."
          testID="contract-waiting"
        />
      </DossierStepShell>
    );
  }

  // Anteprima 009/fascicolo 11: riga tipo Profilo alta 72 (riga del fascicolo) che apre il testo nel suo foglio.
  const card = (
    <DossierRow icon="document" title="Contratto e privacy" detail={contract.pages} onPress={openText} testID="contract-open" />
  );

  if (data.signed) {
    const when = data.signedAt ? new Date(data.signedAt).toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: 'numeric' }) : null;
    return (
      <DossierStepShell
        stepKey="contract-signed"
        direction={direction}
        progress={PROGRESS}
        onBack={exit.leave}
        onClose={exit.close}
        cta={{ title: exit.inFlow ? 'Continua' : 'Fatto', onPress: exit.done, testID: 'contract-cta' }}
      >
        <DossierStep title="Contratto firmato" subtitle={when ? `L'hai firmato il ${when}.` : null} testID="contract-signed">
          <View style={s.block}>{card}</View>
        </DossierStep>
      </DossierStepShell>
    );
  }

  return (
    <DossierStepShell
      stepKey="contract-sign"
      direction={direction}
      progress={PROGRESS}
      onBack={exit.leave}
      onClose={exit.close}
      cta={{ title: 'Firma', onPress: sign, loading: busy, disabled: !accepted, testID: 'contract-cta' }}
    >
      <DossierStep
        title="Ultima firma, promesso"
        subtitle="Leggi il contratto e l'informativa, poi firma."
        error={error}
        testID="contract-step"
      >
        <View style={s.block}>
        {card}
        <Pressable
          onPress={() => {
            Haptics.selectionAsync().catch(() => undefined);
            setAccepted((v) => !v);
            setError(null);
          }}
          disabled={busy}
          accessibilityRole="checkbox"
          accessibilityState={{ checked: accepted, disabled: busy }}
          accessibilityLabel={STUDENT_CONSENT_TEXT_SHORT}
          style={({ pressed }) => [s.check, pressed && s.pressed]}
          testID="contract-accept"
        >
          <Checkbox on={accepted} />
          <Text style={s.checkTx}>{STUDENT_CONSENT_TEXT_SHORT}</Text>
        </Pressable>
        </View>
      </DossierStep>
    </DossierStepShell>
  );
}

// Anteprima 009/fascicolo 11: «Ho letto e accetto» alta 56, toccabile per intero, casella v2 e testo 16.
const s = StyleSheet.create({
  // 16 fra sottotitolo e riga (il passo ne mette 24), 8 fra riga e casella: come l'anteprima.
  block: { marginTop: -8 },
  skRow: { flexDirection: 'row', alignItems: 'center', gap: 16, minHeight: 72 },
  skTx: { flex: 1, gap: 6 },
  check: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, marginTop: 8 },
  pressed: { opacity: 0.55 },
  checkTx: { flex: 1, fontFamily: V2_FONT.regular, fontSize: 16, lineHeight: 22, color: V2.ink },
});
