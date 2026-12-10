import React, { useEffect, useMemo } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View, type ImageSourcePropType } from 'react-native';
import Animated, {
  Easing,
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { Icon3D } from '../../components/clay';
import { BELL_ART, DossierFixCard } from '../../components/fascicolo/DossierHomeEntry';
import { DossierHomeCard, DossierList, DossierRow, DossierSectionTitle } from '../../components/fascicolo/DossierParts';
import { studentProgress } from '../../fascicolo/doneMoment';
import type { WaitingStage } from '../../fascicolo/enrollment';
import { redoRowTitle, type DossierFix } from '../../fascicolo/redo';
import { CLAY } from '../../theme/clay';
import { VITA_ART } from '../../theme/vitaArt';
import type { StudentDossierExtraDocument, StudentDossierItem } from '../../types/regloApi';
import { OnboardingExit } from '../onboarding/OnboardingExit';

/**
 * «In attesa di conferma» (10/12/2026, REG-865) — con il modulo Gestionale
 * acceso, finita la registrazione l'allievo NON entra nella home finché la
 * segreteria non approva il fascicolo. Aspetta qui.
 *
 * Gerarchia (Tiziano, 10/12): UNA cosa principale in card grande, quando c'è
 * qualcosa da fare («Il tuo fascicolo · Continua» oppure la cosa da rifare con
 * la sua CTA). I tre momenti (tu → l'autoscuola controlla → ti dà il via) sono
 * righe semplici, non una seconda card. Niente testi doppi: quello che dice il
 * titolo non lo ripetono card, righe e sezioni. Una sola illustrazione in
 * cima, senza decorazioni ai lati e senza auto (l'auto sta solo dove si parla
 * di veicoli). All'approvazione arriva la festa e si entra nella home
 * (`EnrollmentFlow`).
 */

const NEVER = ReduceMotion.Never;
const BREATH = Easing.inOut(Easing.sin);

/** L'illustrazione in cima, una sola: galleggia appena, in loop. Niente rimbalzi. */
function Hero({ art }: { art: ImageSourcePropType }) {
  const p = useSharedValue(0);
  useEffect(() => {
    p.value = withRepeat(withTiming(1, { duration: 3200, easing: BREATH, reduceMotion: NEVER }), -1, true);
  }, [p]);
  const anim = useAnimatedStyle(() => ({ transform: [{ translateY: -5 * p.value }] }));
  return (
    <Animated.View style={[s.hero, anim]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Icon3D source={art} size={80} />
    </Animated.View>
  );
}

// ── I tre momenti, a righe ──────────────────────────────────────────────────

type Moment = { key: string; title: string; detail?: string | null; state: 'done' | 'now' | 'next' };

/** Il punto del momento in corso: un anello che si allarga e svanisce, piano. */
function LiveDot() {
  const p = useSharedValue(0);
  useEffect(() => {
    p.value = withRepeat(withTiming(1, { duration: 1800, easing: Easing.out(Easing.quad), reduceMotion: NEVER }), -1, false);
  }, [p]);
  const ring = useAnimatedStyle(() => ({ opacity: 0.32 * (1 - p.value), transform: [{ scale: 1 + 1.5 * p.value }] }));
  return (
    <View style={s.mark}>
      <Animated.View style={[s.liveRing, ring]} />
      <View style={s.liveDot} />
    </View>
  );
}

function DoneMark() {
  return (
    <View style={s.mark}>
      <Svg width={18} height={18} viewBox="0 0 24 24">
        <Path d="M5 12.5 L10 17.5 L19 7" fill="none" stroke={CLAY.ink} strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" />
      </Svg>
    </View>
  );
}

/** Righe semplici sulla pagina: niente card attorno (la card è una sola, quella con la cosa da fare). */
function Moments({ moments }: { moments: Moment[] }) {
  return (
    <View style={s.moments} testID="waiting-timeline">
      {moments.map((m, i) => (
        <View key={m.key} style={s.moment} testID={`waiting-moment-${m.key}`}>
          <View style={s.rail}>
            {m.state === 'done' ? <DoneMark /> : m.state === 'now' ? <LiveDot /> : <View style={[s.mark, s.nextMark]} />}
            {i < moments.length - 1 ? <View style={s.link} /> : null}
          </View>
          <View style={[s.momentText, i < moments.length - 1 && s.momentGap]}>
            <Text style={[s.momentTitle, m.state === 'now' && s.momentTitleNow, m.state === 'next' && s.momentTitleNext]}>{m.title}</Text>
            {m.detail ? <Text style={s.momentDetail}>{m.detail}</Text> : null}
          </View>
        </View>
      ))}
    </View>
  );
}

/** Il nome di quello che manca: se del documento d'identità manca solo il permesso di soggiorno, si dice quello. */
const todoName = (item: StudentDossierItem) => {
  const open = item.issues.filter((i) => i.severity !== 'notice');
  return item.key === 'identity_document' && open.length > 0 && open.every((i) => i.field === 'residencePermit')
    ? 'Permesso di soggiorno'
    : item.title;
};

function momentsFor(stage: WaitingStage, school: string, guardianWaiting: boolean): Moment[] {
  const go: Moment = { key: 'go', title: "Ti dà il via ed entri nell'app", state: 'next' };
  if (stage === 'fix') {
    return [{ key: 'you', title: 'Tocca a te', state: 'now' }, { key: 'school', title: `${school} ricontrolla`, state: 'next' }, go];
  }
  if (stage === 'complete') {
    return [{ key: 'you', title: 'Completa il fascicolo', state: 'now' }, { key: 'school', title: `${school} lo controlla`, state: 'next' }, go];
  }
  return [
    { key: 'you', title: 'Hai inviato il fascicolo', state: 'done' },
    {
      key: 'school',
      title: `${school} lo controlla`,
      // Solo quello che il titolo non dice già.
      detail: guardianWaiting ? 'Aspetta anche la firma del tuo genitore.' : null,
      state: 'now',
    },
    go,
  ];
}

export function WaitingRoom({
  name,
  school,
  items,
  extraDocuments = [],
  stage,
  fixes,
  onFix,
  onContinue,
  refreshing,
  onRefresh,
}: {
  name: string | null;
  school: string | null;
  items: readonly StudentDossierItem[];
  /** REG-965: i documenti in più rimandati o in verifica. */
  extraDocuments?: readonly StudentDossierExtraDocument[];
  stage: WaitingStage;
  fixes: DossierFix[];
  onFix: () => void;
  onContinue: () => void;
  refreshing: boolean;
  onRefresh: () => void;
}) {
  const insets = useSafeAreaInsets();
  const who = school?.trim() || "L'autoscuola";
  const guardianWaiting = items.some((i) => i.key === 'guardian' && i.state === 'waiting');
  const moments = useMemo(() => momentsFor(stage, who, guardianWaiting), [stage, who, guardianWaiting]);

  const many = fixes.length > 1;
  const title =
    stage === 'fix' ? (many ? 'Alcune cose da sistemare' : 'Una cosa da sistemare') : stage === 'complete' ? (name ? `Ti manca poco, ${name}` : 'Ti manca poco') : 'In attesa di conferma';
  // Una riga sola, e solo quello che il resto della schermata non dice.
  const subtitle =
    stage === 'fix'
      ? `${who} ti chiede di ${many ? 'rifarle' : 'rifarla'}.`
      : stage === 'complete'
        ? null
        : 'La tua parte è fatta. Ti avvisiamo con una notifica.';
  const art = stage === 'fix' ? BELL_ART : stage === 'complete' ? VITA_ART.cartellina : VITA_ART.orologio;

  const rejected = (item: StudentDossierItem) => (item.redo?.length ?? 0) > 0;
  const progress = studentProgress(items);
  // Prima quello che tocca all'allievo (le cose rimandate in cima), poi quello che ha già fatto:
  // anche le voci «In verifica» o in attesa del genitore, che la sua parte l'hanno avuta.
  const open = items.filter((i) => i.state === 'todo').sort((a, b) => Number(rejected(b)) - Number(rejected(a)));
  const closed = items.filter((i) => i.state !== 'todo');
  const extraOpen = extraDocuments.filter((d) => d.state === 'todo');
  const extraClosed = extraDocuments.filter((d) => d.state !== 'todo');
  const row = (item: StudentDossierItem) => (
    <DossierRow
      key={item.key}
      title={rejected(item) ? redoRowTitle(item) : item.state === 'todo' ? todoName(item) : item.title}
      // Il motivo sta nella card in cima: nella riga non si ripete.
      detail={rejected(item) ? null : item.detail}
      value={rejected(item) ? 'Da rifare' : item.state === 'done' ? null : (item.value ?? (item.state === 'todo' ? 'Da fare' : null))}
      strong={item.state === 'todo' || rejected(item)}
      done={item.state === 'done'}
      onPress={rejected(item) && fixes.length > 0 ? onFix : item.state === 'todo' && stage === 'complete' ? onContinue : undefined}
      testID={`waiting-row-${item.key}`}
    />
  );

  return (
    <View style={s.root}>
      <ScrollView
        style={s.root}
        contentContainerStyle={[s.content, { paddingTop: insets.top + 20, paddingBottom: Math.max(insets.bottom, 16) + 24 }]}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={CLAY.ink3} />}
        testID="waiting-room"
      >
        <Hero art={art} />
        <Text style={s.title} accessibilityRole="header">
          {title}
        </Text>
        {subtitle ? <Text style={s.subtitle}>{subtitle}</Text> : null}

        <View style={s.body}>
          {/* La sola card della schermata: la cosa da fare, con la sua CTA. In verifica non c'è niente da fare: nessuna card. */}
          {stage === 'fix' ? <DossierFixCard fixes={fixes} onFix={onFix} bare /> : null}
          {stage === 'complete' ? <DossierHomeCard done={progress.done} total={progress.total} onContinue={onContinue} art={false} /> : null}

          <Moments moments={moments} />

          {open.length || extraOpen.length ? (
            <>
              <DossierSectionTitle>Da fare</DossierSectionTitle>
              <DossierList>
                {open.map(row)}
                {extraOpen.map((d) => (
                  <DossierRow
                    key={d.requirement}
                    title={d.label}
                    value="Da rifare"
                    strong
                    onPress={fixes.length > 0 ? onFix : undefined}
                    testID={`waiting-row-${d.requirement}`}
                  />
                ))}
              </DossierList>
            </>
          ) : null}
          {closed.length || extraClosed.length ? (
            <>
              <DossierSectionTitle>Fatti</DossierSectionTitle>
              <DossierList>
                {closed.map(row)}
                {extraClosed.map((d) => (
                  <DossierRow key={d.requirement} title={d.label} value="In verifica" testID={`waiting-row-${d.requirement}`} />
                ))}
              </DossierList>
            </>
          ) : null}

          <View style={s.exit}>
            <OnboardingExit />
          </View>
        </View>
      </ScrollView>
      {/* Sotto l'ora e la batteria il contenuto che scorre non si deve vedere. */}
      <View style={[s.statusCover, { height: insets.top }]} pointerEvents="none" />
    </View>
  );
}

const MARK = 22;
const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#FFFFFF' },
  content: { paddingHorizontal: 20 },
  statusCover: { position: 'absolute', top: 0, left: 0, right: 0, backgroundColor: '#FFFFFF' },
  hero: { alignSelf: 'flex-start', marginLeft: 2, marginBottom: 16 },
  title: { fontSize: 32, lineHeight: 38, fontWeight: '600', letterSpacing: -0.9, color: CLAY.ink, paddingHorizontal: 4 },
  subtitle: { fontSize: 16, lineHeight: 22, color: CLAY.ink3, marginTop: 8, paddingHorizontal: 4 },
  body: { marginTop: 24, gap: 20 },
  moments: { paddingHorizontal: 6, paddingVertical: 4 },
  moment: { flexDirection: 'row', gap: 14 },
  rail: { width: MARK, alignItems: 'center' },
  mark: { width: MARK, height: MARK, borderRadius: MARK / 2, alignItems: 'center', justifyContent: 'center' },
  nextMark: { borderWidth: 2, borderColor: 'rgba(17,17,17,0.16)', width: 14, height: 14, borderRadius: 7, marginVertical: 4 },
  liveDot: { width: 12, height: 12, borderRadius: 6, backgroundColor: CLAY.ink },
  liveRing: { position: 'absolute', width: 12, height: 12, borderRadius: 6, backgroundColor: CLAY.ink },
  link: { flex: 1, width: 2, borderRadius: 1, backgroundColor: 'rgba(17,17,17,0.10)', marginVertical: 3, minHeight: 12 },
  momentText: { flex: 1, minWidth: 0 },
  momentGap: { paddingBottom: 14 },
  momentTitle: { fontSize: 17, lineHeight: 22, fontWeight: '500', color: CLAY.ink, letterSpacing: -0.3 },
  momentTitleNow: { fontWeight: '600' },
  momentTitleNext: { color: CLAY.ink3 },
  momentDetail: { fontSize: 15, lineHeight: 20, color: CLAY.ink3, marginTop: 2 },
  exit: { marginTop: 8 },
});
