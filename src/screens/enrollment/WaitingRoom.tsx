import React, { useEffect, useMemo } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { ClaySurface, Icon3D } from '../../components/clay';
import { DossierFixCard } from '../../components/fascicolo/DossierHomeEntry';
import { DossierHomeCard, DossierList, DossierRow, DossierSectionTitle } from '../../components/fascicolo/DossierParts';
import type { WaitingStage } from '../../fascicolo/enrollment';
import { redoRowTitle, type DossierFix } from '../../fascicolo/redo';
import { CLAY } from '../../theme/clay';
import { VITA_ART } from '../../theme/vitaArt';
import type { StudentDossierExtraDocument, StudentDossierItem } from '../../types/regloApi';
import { OnboardingExit } from '../onboarding/OnboardingExit';

/**
 * «In attesa di conferma» (10/12/2026, REG-865) — con il modulo Gestionale
 * acceso, finita la registrazione l'allievo NON entra nella home finché la
 * segreteria non approva il fascicolo. Aspetta qui: una schermata calda e
 * viva che dice a che punto è (tu → l'autoscuola controlla → ti dà il via),
 * mostra lo stato di ogni voce e, se qualcosa è tornato indietro o manca, lo
 * mette in cima con la sua CTA («Rifai la foto», «Continua»).
 * All'approvazione arriva la festa e si entra nella home (`EnrollmentFlow`).
 */

const NEVER = ReduceMotion.Never;
const BREATH = Easing.inOut(Easing.sin);

/** Un respiro lento, in loop: la sede e le icone galleggiano appena. Niente rimbalzi. */
function useBreath(durationMs: number) {
  const p = useSharedValue(0);
  useEffect(() => {
    p.value = withRepeat(withTiming(1, { duration: durationMs, easing: BREATH, reduceMotion: NEVER }), -1, true);
  }, [p, durationMs]);
  return p;
}

function Floating({
  breath,
  lift,
  style,
  children,
}: {
  breath: SharedValue<number>;
  lift: number;
  style?: object;
  children: React.ReactNode;
}) {
  const anim = useAnimatedStyle(() => ({ transform: [{ translateY: -lift * breath.value }] }));
  return <Animated.View style={[style, anim]}>{children}</Animated.View>;
}

/** La scena in alto: la sede dell'autoscuola (è lei che controlla), l'orologio, il fascicolo. Niente auto: qui non si parla di veicoli. */
function WaitingScene() {
  const slow = useBreath(2800);
  const slower = useBreath(3600);
  return (
    <View style={s.scene} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Floating breath={slower} lift={7} style={[s.sceneSide, s.sceneClock]}>
        <Icon3D source={VITA_ART.orologio} size={64} />
      </Floating>
      <Floating breath={slow} lift={5}>
        <Icon3D source={VITA_ART.edificio} size={156} />
      </Floating>
      <Floating breath={slower} lift={6} style={[s.sceneSide, s.sceneFolder]}>
        <Icon3D source={VITA_ART.cartellina} size={58} />
      </Floating>
    </View>
  );
}

// ── La linea dei tre momenti ────────────────────────────────────────────────

type Moment = { key: string; title: string; detail: string; state: 'done' | 'now' | 'next' };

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
    <View style={[s.mark, s.doneMark]}>
      <Svg width={12} height={12} viewBox="0 0 24 24">
        <Path d="M5 12.5 L10 17.5 L19 7" fill="none" stroke="#FFFFFF" strokeWidth={3.4} strokeLinecap="round" strokeLinejoin="round" />
      </Svg>
    </View>
  );
}

function Timeline({ moments }: { moments: Moment[] }) {
  return (
    <ClaySurface testID="waiting-timeline">
      {moments.map((m, i) => (
        <View key={m.key} style={s.moment} testID={`waiting-moment-${m.key}`}>
          <View style={s.rail}>
            {m.state === 'done' ? <DoneMark /> : m.state === 'now' ? <LiveDot /> : <View style={[s.mark, s.nextMark]} />}
            {i < moments.length - 1 ? <View style={[s.link, m.state === 'done' && s.linkDone]} /> : null}
          </View>
          <View style={[s.momentText, i < moments.length - 1 && s.momentGap]}>
            <Text style={[s.momentTitle, m.state === 'next' && s.momentTitleNext]}>{m.title}</Text>
            <Text style={s.momentDetail}>{m.detail}</Text>
          </View>
        </View>
      ))}
    </ClaySurface>
  );
}

/** Il nome di quello che manca: se del documento d'identità manca solo il permesso di soggiorno, si dice quello. */
const todoName = (item: StudentDossierItem) => {
  const open = item.issues.filter((i) => i.severity !== 'notice');
  return item.key === 'identity_document' && open.length > 0 && open.every((i) => i.field === 'residencePermit')
    ? 'Permesso di soggiorno'
    : item.title;
};

const count = (n: number) => (n === 1 ? 'Manca una cosa.' : `Mancano ${n} cose.`);

function momentsFor(stage: WaitingStage, school: string, left: number, guardianWaiting: boolean): Moment[] {
  const checks: Moment = {
    key: 'school',
    title: `${school} lo controlla`,
    detail: guardianWaiting ? 'Aspetta anche la firma del tuo genitore.' : 'Guarda documenti, foto e firma.',
    state: stage === 'review' ? 'now' : 'next',
  };
  const go: Moment = { key: 'go', title: 'Ti dà il via', detail: "Ti arriva una notifica ed entri nell'app.", state: 'next' };
  if (stage === 'fix') {
    return [
      { key: 'you', title: 'Sistema quello che è tornato indietro', detail: 'Poi torna in verifica da solo.', state: 'now' },
      { ...checks, title: `${school} ricontrolla` },
      go,
    ];
  }
  if (stage === 'complete') {
    return [{ key: 'you', title: 'Completa il fascicolo', detail: count(left), state: 'now' }, checks, go];
  }
  return [{ key: 'you', title: 'Hai inviato il fascicolo', detail: 'La tua parte è fatta.', state: 'done' }, checks, go];
}

export function WaitingRoom({
  name,
  school,
  items,
  extraDocuments = [],
  done,
  total,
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
  done: number;
  total: number;
  stage: WaitingStage;
  fixes: DossierFix[];
  onFix: () => void;
  onContinue: () => void;
  refreshing: boolean;
  onRefresh: () => void;
}) {
  const insets = useSafeAreaInsets();
  const who = school?.trim() || "L'autoscuola";
  const left = items.filter((i) => i.state === 'todo').length;
  const guardianWaiting = items.some((i) => i.key === 'guardian' && i.state === 'waiting');
  const moments = useMemo(() => momentsFor(stage, who, left, guardianWaiting), [stage, who, left, guardianWaiting]);

  const title =
    stage === 'fix' ? (fixes.length > 1 ? 'Alcune cose da sistemare' : 'Una cosa da sistemare') : stage === 'complete' ? (name ? `Ti manca poco, ${name}` : 'Ti manca poco') : 'In attesa di conferma';
  const subtitle =
    stage === 'fix'
      ? 'Appena la sistemi il fascicolo torna in verifica.'
      : stage === 'complete'
        ? `Finisci il fascicolo: poi lo guarda ${who} e ti dà il via.`
        : `${who} sta guardando il tuo fascicolo. Appena ti dà il via entri nell'app.`;

  const rejected = (item: StudentDossierItem) => (item.redo?.length ?? 0) > 0;
  const redoLine = (item: StudentDossierItem) =>
    (item.redo ?? [])
      .map((r) => r.reasons.map((x) => x.label).join(' · ') || r.note || '')
      .filter(Boolean)
      .join(' · ') || null;

  return (
    <View style={s.root}>
    <ScrollView
      style={s.root}
      contentContainerStyle={[s.content, { paddingTop: insets.top + 8, paddingBottom: Math.max(insets.bottom, 16) + 24 }]}
      showsVerticalScrollIndicator={false}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={CLAY.ink3} />}
      testID="waiting-room"
    >
      <WaitingScene />
      <Text style={s.title} accessibilityRole="header">
        {title}
      </Text>
      <Text style={s.subtitle}>{subtitle}</Text>

      <View style={s.body}>
        {stage === 'fix' ? <DossierFixCard fixes={fixes} onFix={onFix} /> : null}
        {stage === 'complete' ? (
          <DossierHomeCard
            done={done}
            total={total}
            onContinue={onContinue}
            line={`Da fare: ${items.filter((i) => i.state === 'todo').map(todoName).join(', ')}`}
          />
        ) : null}

        <Timeline moments={moments} />

        <DossierSectionTitle>Il tuo fascicolo</DossierSectionTitle>
        <DossierList>
          {items.map((item) => (
            <DossierRow
              key={item.key}
              title={redoRowTitle(item)}
              detail={rejected(item) ? redoLine(item) : item.detail}
              value={rejected(item) ? 'Da rifare' : item.state === 'done' ? null : (item.value ?? (item.state === 'todo' ? 'Da fare' : null))}
              strong={item.state === 'todo'}
              attention={rejected(item)}
              done={item.state === 'done'}
              onPress={rejected(item) && fixes.length > 0 ? onFix : item.state === 'todo' && stage === 'complete' ? onContinue : undefined}
              testID={`waiting-row-${item.key}`}
            />
          ))}
          {extraDocuments.map((d) => (
            <DossierRow
              key={d.requirement}
              title={d.label}
              detail={d.state === 'todo' && d.redo ? d.redo.reasons.map((x) => x.label).join(' · ') || d.redo.note || null : null}
              value={d.state === 'todo' ? 'Da rifare' : 'In verifica'}
              strong={d.state === 'todo'}
              attention={d.state === 'todo'}
              onPress={d.state === 'todo' && fixes.length > 0 ? onFix : undefined}
              testID={`waiting-row-${d.requirement}`}
            />
          ))}
        </DossierList>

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
  scene: { height: 176, alignItems: 'center', justifyContent: 'center', marginBottom: 6 },
  sceneSide: { position: 'absolute' },
  sceneClock: { left: 26, top: 22, transform: [{ rotate: '-8deg' }] },
  sceneFolder: { right: 30, top: 14, transform: [{ rotate: '9deg' }] },
  title: { fontSize: 32, lineHeight: 38, fontWeight: '600', letterSpacing: -0.9, color: CLAY.ink, paddingHorizontal: 4 },
  subtitle: { fontSize: 16, lineHeight: 22, color: CLAY.ink3, marginTop: 8, paddingHorizontal: 4 },
  body: { marginTop: 24, gap: 20 },
  moment: { flexDirection: 'row', gap: 14 },
  rail: { width: MARK, alignItems: 'center' },
  mark: { width: MARK, height: MARK, borderRadius: MARK / 2, alignItems: 'center', justifyContent: 'center' },
  doneMark: { backgroundColor: CLAY.ink },
  nextMark: { borderWidth: 2, borderColor: 'rgba(17,17,17,0.16)', width: 14, height: 14, borderRadius: 7, marginVertical: 4 },
  liveDot: { width: 12, height: 12, borderRadius: 6, backgroundColor: CLAY.ink },
  liveRing: { position: 'absolute', width: 12, height: 12, borderRadius: 6, backgroundColor: CLAY.ink },
  link: { flex: 1, width: 2, borderRadius: 1, backgroundColor: 'rgba(17,17,17,0.10)', marginVertical: 4, minHeight: 18 },
  linkDone: { backgroundColor: CLAY.ink },
  momentText: { flex: 1, minWidth: 0 },
  momentGap: { paddingBottom: 18 },
  momentTitle: { fontSize: 17, lineHeight: 22, fontWeight: '600', color: CLAY.ink, letterSpacing: -0.3 },
  momentTitleNext: { color: CLAY.ink3, fontWeight: '500' },
  momentDetail: { fontSize: 15, lineHeight: 20, color: CLAY.ink3, marginTop: 2 },
  exit: { marginTop: 8 },
});
