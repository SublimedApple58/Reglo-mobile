import React, { useEffect, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { LinearGradient } from 'expo-linear-gradient';
import * as Application from 'expo-application';
import * as Device from 'expo-device';
import Animated, { Easing, useAnimatedProps, useAnimatedStyle, useSharedValue, withTiming, ReduceMotion } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { SkeletonBlock } from '../../components/Skeleton';
import { useSession } from '../../context/SessionContext';
import { queryKeys } from '../../hooks/queries/queryKeys';
import { RegloApiError } from '../../services/apiClient';
import { regloApi } from '../../services/regloApi';
import { CLAY, CLAY_SHADOW } from '../../theme/clay';
import * as Haptics from '../../utils/haptics';
import { STUDENT_CONSENT_TEXT_SHORT } from '../contract';
import { useDossierExit } from '../dossierFlow';
import { DossierStep, DossierStepShell, useStepDirection } from './DossierStepShell';
import { RowChevron } from './StepParts';

/**
 * REG-858 — «Contratto e privacy» (anteprima m12, T-1.16). Decisione del 9/12:
 * niente codice SMS. Come g03 del genitore (approvata): la card del contratto
 * apre il testo in un form sheet che scorre da sé, la casella di conferma
 * accende «Firma». La firma va nel registro di REG-861 (versioni, impronta del
 * testo, IP e dispositivo).
 *
 * Contratto non ancora pubblicato dall'autoscuola: come la pagina del genitore
 * (15), lo si dice e la firma non si propone; la voce aspetta senza bloccare.
 */

const PROGRESS = 0.92;
export const contractQueryKey = (companyId: string | null | undefined) => ['student-contract', companyId] as const;

const EASE = Easing.bezier(0.33, 1, 0.68, 1);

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
  const { activeCompanyId, companies, user } = useSession();
  const school = companies.find((c) => c.id === activeCompanyId)?.name ?? null;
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
          <View style={[s.card, CLAY_SHADOW.raise]}>
            <SkeletonBlock width={54} height={36} radius={8} />
            <View style={s.cardTx}>
              <SkeletonBlock width="60%" height={15} />
              <SkeletonBlock width="30%" height={12} />
            </View>
          </View>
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

  const card = (
    <Pressable
      onPress={openText}
      style={({ pressed }) => [s.card, CLAY_SHADOW.raise, pressed && s.pressed]}
      accessibilityRole="button"
      accessibilityLabel={`Contratto e privacy, ${contract.pages}. Leggi`}
      testID="contract-open"
    >
      <MiniDoc />
      <View style={s.cardTx}>
        <Text style={s.cardTitle}>Contratto e privacy</Text>
        <Text style={s.cardSub}>{contract.pages}</Text>
      </View>
      <RowChevron />
    </Pressable>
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
          {card}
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
      <DossierStep art="contratto" title="Ultima firma, promesso" error={error} testID="contract-step">
        <ContractPage
          title={contract.docs[0]?.title ?? 'Contratto'}
          who={[school, user?.name].filter(Boolean).join(' · ')}
          count={contract.docs.length}
          onPress={openText}
        />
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
          style={s.check}
          testID="contract-accept"
        >
          <CheckBox on={accepted} />
          <Text style={s.checkTx}>{STUDENT_CONSENT_TEXT_SHORT}</Text>
        </Pressable>
      </DossierStep>
    </DossierStepShell>
  );
}

// Tavola 8: le righe della pagina, [larghezza %, spazio sopra] come nell'anteprima (0 = riga vuota).
const PAGE_LINES: [number, number][] = [
  [100, 14], [94, 7], [98, 7], [70, 7], [0, 7], [100, 14], [96, 7], [90, 7],
  [99, 7], [60, 7], [0, 14], [97, 7], [100, 7], [92, 7], [80, 7], [40, 14],
];

/**
 * Piano 008, tavola 8 — la prima pagina del contratto vista dall'alto: titolo
 * del primo documento, autoscuola · allievo, righe e «1 di N». Il tocco apre
 * il testo (lo stesso foglio di prima).
 */
function ContractPage({ title, who, count, onPress }: { title: string; who: string; count: number; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [s.page, pressed && s.pressed]}
      accessibilityRole="button"
      accessibilityLabel={`${title}, ${count} documenti. Leggi`}
      testID="contract-open"
    >
      <Text style={s.pageTitle} numberOfLines={1}>{title.toUpperCase()}</Text>
      {who ? <Text style={s.pageWho} numberOfLines={1}>{who}</Text> : null}
      {PAGE_LINES.map(([w, mt], i) => (
        <View key={i} style={[s.pageLine, { width: `${w}%`, marginTop: mt }]} />
      ))}
      <Text style={s.pageCount}>{`1 di ${count}`}</Text>
    </Pressable>
  );
}

/** Miniatura del documento (`.mini` dell'anteprima g03), 54 × 36. */
function MiniDoc() {
  return (
    <View style={s.mini} accessibilityElementsHidden>
      <LinearGradient colors={['#F3F1EC', '#E6E2DA']} start={{ x: 0.33, y: 0 }} end={{ x: 0.67, y: 1 }} style={StyleSheet.absoluteFill} />
      <View style={s.miniPhoto} />
      <View style={[s.miniLine, { top: 10 }]} />
      <View style={[s.miniLine, { top: 16 }]} />
      <View style={[s.miniLine, { top: 22, backgroundColor: 'rgba(17,17,17,0.10)' }]} />
    </View>
  );
}

const CHECK_PATH = 'M6.6 12.6 L10.4 16.3 L17.6 8.2';
const CHECK_LEN = 17.4;
const AnimatedPath = Animated.createAnimatedComponent(Path);

/** Casella 24 pt (misure di tocco del mobile): il nero entra e il segno si traccia in 200 ms. */
function CheckBox({ on }: { on: boolean }) {
  const p = useSharedValue(on ? 1 : 0);
  useEffect(() => {
    p.value = withTiming(on ? 1 : 0, { duration: 200, easing: EASE, reduceMotion: ReduceMotion.Never });
  }, [on, p]);
  const fill = useAnimatedStyle(() => ({ opacity: p.value }));
  const stroke = useAnimatedProps(() => ({ strokeDashoffset: CHECK_LEN * (1 - p.value) }));
  return (
    <View style={s.box}>
      <Animated.View style={[s.boxFill, fill]}>
        <Svg width={24} height={24} viewBox="0 0 24 24">
          <AnimatedPath
            d={CHECK_PATH}
            fill="none"
            stroke="#FFFFFF"
            strokeWidth={2.8}
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeDasharray={[CHECK_LEN, CHECK_LEN]}
            animatedProps={stroke}
          />
        </Svg>
      </Animated.View>
    </View>
  );
}

const s = StyleSheet.create({
  page: {
    height: 300,
    marginTop: -2,
    paddingVertical: 24,
    paddingHorizontal: 22,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    overflow: 'hidden',
    boxShadow: [
      { offsetX: 0, offsetY: 22, blurRadius: 40, spreadDistance: -20, color: 'rgba(0,0,0,0.4)' },
      { offsetX: 0, offsetY: 0, blurRadius: 0, spreadDistance: 1, color: 'rgba(0,0,0,0.07)' },
    ],
  },
  pageTitle: { fontSize: 11, fontWeight: '600', letterSpacing: 0.2, color: CLAY.ink },
  pageWho: { fontSize: 10, fontWeight: '500', color: CLAY.ink3, marginTop: 4 },
  pageLine: { height: 5, borderRadius: 3, backgroundColor: 'rgba(17,17,17,0.1)' },
  pageCount: { position: 'absolute', right: 16, bottom: 14, fontSize: 13, fontWeight: '600', color: CLAY.ink3 },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    minHeight: 76,
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderRadius: 22,
    backgroundColor: '#FFFFFF',
  },
  pressed: { transform: [{ scale: 0.985 }] },
  cardTx: { flex: 1, minWidth: 0, gap: 4 },
  cardTitle: { fontSize: 17, fontWeight: '500', color: CLAY.ink, letterSpacing: -0.3 },
  cardSub: { fontSize: 15, color: CLAY.ink3 },
  mini: {
    width: 54,
    height: 36,
    borderRadius: 8,
    overflow: 'hidden',
    boxShadow: [{ offsetX: 0, offsetY: 0, blurRadius: 0, spreadDistance: 1, color: 'rgba(0,0,0,0.06)' }],
  },
  miniPhoto: { position: 'absolute', left: 6, top: 7, width: 13, height: 20, borderRadius: 3, backgroundColor: '#D3CDC2' },
  miniLine: { position: 'absolute', left: 24, width: 22, height: 3, borderRadius: 2, backgroundColor: 'rgba(17,17,17,0.14)' },
  check: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, minHeight: 44, paddingTop: 2 },
  box: {
    width: 24,
    height: 24,
    borderRadius: 8,
    marginTop: 1,
    overflow: 'hidden',
    boxShadow: [{ offsetX: 0, offsetY: 0, blurRadius: 0, spreadDistance: 1.5, color: 'rgba(17,17,17,0.28)', inset: true }],
  },
  boxFill: { ...StyleSheet.absoluteFillObject, backgroundColor: CLAY.ink, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  checkTx: { flex: 1, fontSize: 17, lineHeight: 23, color: CLAY.ink2, letterSpacing: -0.3 },
});
