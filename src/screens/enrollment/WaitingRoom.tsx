import React, { useEffect } from 'react';
import { ActionSheetIOS, Alert, Platform, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, ReduceMotion, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { ClayIconButton } from '../../components/clay';
import { Button } from '../../components/v2/Button';
import { SchoolLogo } from '../../components/SchoolMark';
import { Confetti } from '../../components/fascicolo/Celebration';
import { DossierList, DossierRow, DossierSectionTitle } from '../../components/fascicolo/DossierParts';
import type { EnrollStep, EnrollStepKey, WaitingStage } from '../../fascicolo/enrollment';
import { fixCta, fixSentence, redoRowTitle, type DossierFix } from '../../fascicolo/redo';
import { WarmArt, type WarmArtName } from '../../flow/warm';
import { useSession } from '../../context/SessionContext';
import { CLAY } from '../../theme/clay';
import type { StudentDossierExtraDocument, StudentDossierItem } from '../../types/regloApi';

/**
 * «In attesa di conferma» (REG-865) — con il modulo Gestionale acceso, finita
 * la registrazione l'allievo NON entra nella home finché la segreteria non
 * approva il fascicolo. Aspetta qui.
 *
 * Piano 008, tavola 9 (approvata da Tiziano l'11/12/2026): i tre stati sono un
 * MOMENTO a pagina piena, senza card né righe. L'oggetto 3D grande al centro
 * (quello che manca, la clessidra dell'attesa, la cosa da rifare), il titolo,
 * una riga col LOGO dell'autoscuola, la CTA. Le righe del fascicolo stanno nel
 * foglio «Vedi il fascicolo» (bottone secondario vero, e «…» in alto con
 * «Esci»). Su «Da sistemare» niente allarmi: le parole della segreteria e
 * «Niente di grave». All'approvazione arriva la festa (`EnrollmentFlow`).
 */

const NEVER = ReduceMotion.Never;
const BREATH = Easing.inOut(Easing.sin);

/** L'oggetto al centro: galleggia appena, in loop. Niente rimbalzi. */
function Hero({ art, size }: { art: WarmArtName; size: number }) {
  const p = useSharedValue(0);
  useEffect(() => {
    p.value = withRepeat(withTiming(1, { duration: 3200, easing: BREATH, reduceMotion: NEVER }), -1, true);
  }, [p]);
  const anim = useAnimatedStyle(() => ({ transform: [{ translateY: -5 * p.value }] }));
  return (
    <Animated.View style={anim} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <WarmArt name={art} size={size} />
    </Animated.View>
  );
}

/** L'oggetto e il nome di ogni passo, come nei passi caldi. */
const STEP_ART: Record<EnrollStepKey, WarmArtName> = {
  tax: 'fotocamera',
  document: 'fotocamera',
  permit: 'fotocamera',
  residence: 'busta',
  photo: 'polaroid',
  signature: 'penna',
  medical: 'certificato',
  guardian: 'telefono',
  contract: 'contratto',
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

type Moment = { art: WarmArtName; size: number; title: string; line: React.ReactNode; cta: string | null; confetti: boolean };

function momentFor(
  stage: WaitingStage,
  steps: readonly EnrollStep[],
  fixes: readonly DossierFix[],
  name: string | null,
  school: React.ReactNode,
  guardianWaiting: boolean,
): Moment {
  if (stage === 'fix') {
    const one = fixes.length === 1 ? fixes[0] : null;
    const key = fixed(fixes[0]?.step);
    return {
      art: key ? STEP_ART[key] : 'fotocamera',
      size: 200,
      title: one ? fixCta(fixes) : 'Alcune cose da sistemare',
      line: (
        <>
          {one ? `«${fixSentence(one)}»` : `${fixes.map((f) => f.what).join(', ')}.`}
          {'\nNiente di grave, ci vuole un attimo.'}
        </>
      ),
      cta: fixCta(fixes),
      confetti: false,
    };
  }
  if (stage === 'complete') {
    const key = steps.length === 1 ? fixed(steps[0]) : null;
    return {
      art: key ? STEP_ART[key] : 'busta',
      size: 200,
      title: key ? `Manca solo\n${STEP_WHAT[key]}` : name ? `Ti manca poco, ${name}` : 'Ti manca poco',
      line: <>{'Poi il fascicolo parte da solo\nverso '}{school}.</>,
      cta: (key && STEP_CTA[key]) || 'Continua',
      confetti: false,
    };
  }
  return {
    art: 'clessidra',
    size: 210,
    title: 'Fascicolo inviato!',
    line: guardianWaiting ? (
      <>{'Manca la firma del tuo genitore,\npoi lo guarda '}{school}.</>
    ) : (
      <>{school}{' lo sta guardando.\nTi avvisiamo noi.'}</>
    ),
    cta: null,
    confetti: true,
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
      title={rejected(item) ? redoRowTitle(item) : item.state === 'todo' ? todoName(item) : item.title}
      detail={rejected(item) ? null : item.detail}
      value={rejected(item) ? 'Da rifare' : item.state === 'done' ? null : (item.value ?? (item.state === 'todo' ? 'Da fare' : null))}
      strong={item.state === 'todo' || rejected(item)}
      done={item.state === 'done'}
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
              <DossierRow key={d.requirement} title={d.label} value="Da rifare" strong testID={`waiting-row-${d.requirement}`} />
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
              <DossierRow key={d.requirement} title={d.label} value="In verifica" testID={`waiting-row-${d.requirement}`} />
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
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { signOut } = useSession();
  const who = school?.trim() || "L'autoscuola";
  const guardianWaiting = items.some((i) => i.key === 'guardian' && i.state === 'waiting');
  const schoolName = <Text style={s.lineStrong}>{who}</Text>;
  const m = momentFor(stage, steps, fixes, name, schoolName, guardianWaiting);

  const openDossier = () => router.push('/iscrizione/fascicolo');
  const exit = () =>
    Alert.alert("Esci dall'account", 'Vuoi davvero uscire?', [
      { text: 'Annulla', style: 'cancel' },
      { text: 'Esci', style: 'destructive', onPress: () => signOut().catch(() => undefined) },
    ]);
  // Menu di sistema (foglio azioni nativo su iOS, Alert su Android): nessun componente a mano.
  const more = () => {
    if (Platform.OS === 'ios') {
      ActionSheetIOS.showActionSheetWithOptions(
        { options: ['Vedi il fascicolo', 'Esci', 'Annulla'], destructiveButtonIndex: 1, cancelButtonIndex: 2 },
        (i) => (i === 0 ? openDossier() : i === 1 ? exit() : undefined),
      );
      return;
    }
    Alert.alert('', undefined, [
      { text: 'Vedi il fascicolo', onPress: openDossier },
      { text: 'Esci', style: 'destructive', onPress: exit },
      { text: 'Annulla', style: 'cancel' },
    ]);
  };

  return (
    <View style={s.root} testID="waiting-room">
      {m.confetti ? <Confetti count={24} /> : null}
      <View style={[s.nav, { paddingTop: insets.top + 6 }]}>
        <ClayIconButton
          icon={<Ionicons name="ellipsis-horizontal" size={20} color={CLAY.ink} />}
          onPress={more}
          accessibilityLabel="Altro"
          testID="waiting-more"
        />
      </View>
      <ScrollView
        style={s.root}
        contentContainerStyle={s.content}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={CLAY.ink3} />}
      >
        <View style={s.center} testID={`waiting-${stage}`}>
          <Hero art={m.art} size={m.size} />
          <Text style={s.title} accessibilityRole="header">
            {m.title}
          </Text>
          <View style={s.logoLine}>
            <SchoolLogo logoUrl={schoolLogoUrl} name={who} size={36} />
            <Text style={s.line}>{m.line}</Text>
          </View>
        </View>
      </ScrollView>
      <View style={[s.foot, { paddingBottom: Math.max(insets.bottom, 16) + 18 }]}>
        {m.cta ? (
          <Button label={m.cta} onPress={stage === 'fix' ? onFix : onContinue} testID="waiting-cta" />
        ) : null}
        {/* Secondario v2: grigio pieno, mai bianco bordato. */}
        <Button label="Vedi il fascicolo" variant="secondary" onPress={openDossier} testID="waiting-dossier" />
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#FFFFFF' },
  nav: { flexDirection: 'row', justifyContent: 'flex-end', paddingHorizontal: 20, zIndex: 3 },
  content: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: 28, paddingBottom: 8 },
  center: { alignItems: 'center' },
  title: {
    fontSize: 36,
    lineHeight: 40,
    fontWeight: '600',
    letterSpacing: -0.6,
    color: CLAY.ink,
    textAlign: 'center',
    marginTop: 34,
  },
  logoLine: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 14, maxWidth: '100%' },
  line: { flexShrink: 1, fontSize: 17, lineHeight: 23, color: CLAY.ink3 },
  lineStrong: { color: CLAY.ink, fontWeight: '500' },
  foot: { paddingHorizontal: 20, gap: 10 },
  rows: { gap: 24 },
  section: { gap: 16 },
});
