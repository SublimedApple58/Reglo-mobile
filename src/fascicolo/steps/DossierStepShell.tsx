import React, { createContext, useContext, useEffect, useRef } from "react";
import {
  Keyboard,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { StatusBar } from "expo-status-bar";
import Animated, {
  Easing,
  FadeIn,
  FadeOut,
  ReduceMotion,
  useAnimatedReaction,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  type SharedValue,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { BackArrow, Button, CloseX, TextLink } from "../../components/v2";
import { PhaseBars, phaseLabel } from "../../components/v2/PhaseBars";
import {
  FLOW,
  FLOW_BAR,
  flowTiming,
  heroEntering,
  stageEntering,
  stageExiting,
} from "../../flow/motion";
import { V2, V2_GUTTER, V2_HEADER_INSET, V2_STEP_SUBTITLE, V2_STEP_TITLE, V2_TYPE, ab } from "../../theme/v2";
import { useDossierFlow } from "../dossierFlow";
import { useIsRequestStep, useRedoNotice } from "../redoNotice";
import type { WarmArtName } from "../../flow/warm";

/**
 * I passi del fascicolo (REG-853…860) nel guscio v2 (piano 009, anteprime
 * approvate il 15/12/2026), lo stesso della registrazione (`FlowShell`):
 * freccia «indietro» e X nude in alto, il contenuto (fase in riga grigia sopra
 * il titolo 25/600), in basso la barra di avanzamento come filo (o i tratti
 * delle fasi nell'iscrizione), la CTA nera 48 e il secondario come link. Come il percorso unico (REG-819) il guscio
 * resta fermo e si muove solo il contenuto (24 pt + dissolvenza, `flow/motion`).
 *
 * Il passo a schermo si dichiara con una `stepKey`: quando cambia, il vecchio
 * esce e il nuovo entra nel verso di `direction` (+1 avanti, −1 indietro).
 */

const KEYBOARD_EASING = Easing.bezier(0.2, 0.8, 0.2, 1);
const KEYBOARD_GAP = 12;

export type StepCta = {
  title: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
  testID?: string;
};

/** «Da sistemare»: la frase della segreteria si mostra solo sulla prima schermata del passo, non a ogni fase. */
const NoticeCtx = createContext<string | null>(null);

/**
 * Il motivo per cui la segreteria ha rimandato il passo: la sua frase, in
 * tipografia, messa dal passo sotto la foto da rifare. Niente riquadri,
 * barrette o titoli (Tiziano, 10/12): fa parte del passo.
 */
export function RedoReason({ style }: { style?: object }) {
  const reason = useContext(NoticeCtx);
  if (!reason) return null;
  return (
    <Text style={[s.reason, style]} accessibilityRole="alert" testID="dossier-step-reason">
      {reason}
    </Text>
  );
}

export function useStepDirection() {
  // Nel percorso unico il passo può arrivare anche da «indietro».
  const flow = useDossierFlow();
  return useSharedValue<number>(flow?.enterDirection ?? 1);
}

export function DossierStepShell({
  stepKey,
  direction,
  progress,
  onBack,
  onClose,
  cta,
  secondary,
  children,
}: {
  stepKey: string;
  direction: SharedValue<number>;
  /** 0–1: dove sta l'allievo nel fascicolo (valori delle anteprime). */
  progress: number;
  /** Senza: «indietro» spento (es. mentre si legge). */
  onBack?: () => void;
  onClose: () => void;
  cta: StepCta;
  /** Il secondario sotto la CTA, come link («Scrivi i dati a mano», «Correggi»); `lead` = la frase grigia prima. */
  secondary?: (StepCta & { lead?: string; button?: boolean }) | null;
  children: React.ReactNode;
}) {
  const insets = useSafeAreaInsets();
  // Flusso unico: in fila con gli altri passi la linea è quella comune e
  // riparte dal valore del passo prima (il guscio si rimonta, la linea no).
  const flow = useDossierFlow();
  const line = flow ? flow.progress : progress;

  const fill = useSharedValue(flow ? flow.fromProgress : line);
  useEffect(() => {
    fill.value = withTiming(line, FLOW_BAR);
  }, [fill, line]);
  // Uscita verso il passo dopo: il contenuto scorre via come fra due schermate dello stesso passo.
  const firstKey = useRef(stepKey);
  const redoNotice = useRedoNotice();
  const requestStep = useIsRequestStep();
  const notice = redoNotice && stepKey === firstKey.current ? redoNotice : null;
  const leaving = flow?.leaving;
  // Il passo nuovo si monta mentre l'uscita del passo prima vale ancora 1 (26/12/2026, piano 018): segue l'uscita solo
  // dopo averla vista tornare a 0, così nasce visibile. Senza, in Release lo stile prendeva l'opacità 0 al montaggio e
  // non vedeva l'azzeramento: il secondo passo del percorso restava bianco.
  const armed = useSharedValue(leaving && leaving.value !== 0 ? 0 : 1);
  useAnimatedReaction(
    () => (leaving ? leaving.value : 0),
    (t) => {
      if (t === 0 && armed.value === 0) armed.value = 1;
    },
  );
  const leaveStyle = useAnimatedStyle(() => {
    const t = leaving && armed.value === 1 ? leaving.value : 0;
    return { opacity: 1 - t, transform: [{ translateX: -FLOW.shift * t * (flow ? flow.leaveDirection.value : 1) }] };
  });
  // Piano 008: in fila nel percorso, l'intestazione a tre tratti con la fase.
  const phase = flow?.phase;
  const phaseFill = useSharedValue(phase ? phase.fromFill : 0);
  useEffect(() => {
    if (phase) phaseFill.value = withTiming(phase.fill, FLOW_BAR);
  }, [phaseFill, phase]);
  const fillStyle = useAnimatedStyle(() => ({
    transform: [{ scaleX: fill.value }],
  }));

  const backOn = useSharedValue(onBack ? 1 : 0);
  useEffect(() => {
    backOn.value = withTiming(onBack ? 1 : 0, flowTiming(FLOW.chromeMs));
  }, [backOn, onBack]);
  const backStyle = useAnimatedStyle(() => ({ opacity: backOn.value }));

  // Le CTA salgono CON la tastiera (stessa regola del percorso unico).
  const restBottom = Math.max(insets.bottom, 16) + 8;
  const lift = useSharedValue(0);
  useEffect(() => {
    if (Platform.OS !== "ios") return;
    const moveTo = (to: number, duration?: number) => {
      lift.value = withTiming(to, {
        duration: duration || 250,
        easing: KEYBOARD_EASING,
        reduceMotion: ReduceMotion.Never,
      });
    };
    const show = Keyboard.addListener("keyboardWillShow", (e) =>
      moveTo(
        Math.max(0, e.endCoordinates.height - restBottom + KEYBOARD_GAP),
        e.duration,
      ),
    );
    const hide = Keyboard.addListener("keyboardWillHide", (e) =>
      moveTo(0, e.duration),
    );
    return () => {
      show.remove();
      hide.remove();
    };
  }, [lift, restBottom]);
  const liftStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: -lift.value }],
  }));
  const keyboardSpace = useAnimatedStyle(() => ({ height: lift.value }));

  const busy = Boolean(cta.loading);

  return (
    <View style={[s.root, { paddingTop: insets.top }]}>
      <StatusBar style="dark" />
      {/* Testata fissa e opaca, solo i comandi (freccia e X nude): il contenuto ci scorre sotto, mai sopra. */}
      <View style={s.head}>
        <View style={s.bar}>
          <Animated.View
            style={backStyle}
            pointerEvents={onBack ? "auto" : "none"}
          >
            <BackArrow
              onPress={() => !busy && onBack?.()}
              testID="dossier-step-back"
            />
          </Animated.View>
          <CloseX
            onPress={() => !busy && onClose()}
            testID="dossier-step-close"
          />
        </View>
      </View>

      <Animated.View style={[s.stage, leaveStyle]}>
        <Animated.View
          key={stepKey}
          entering={stageEntering(direction)}
          exiting={stageExiting(direction)}
          style={s.layer}
        >
          <NoticeCtx.Provider value={notice}>{children}</NoticeCtx.Provider>
        </Animated.View>
      </Animated.View>

      {Platform.OS === "ios" ? <Animated.View style={keyboardSpace} /> : null}

      {/* Piede: la barra (o i tratti delle fasi) è il suo filo superiore, poi la CTA che resta al suo posto. */}
      <Animated.View style={[s.foot, Platform.OS === "ios" && liftStyle]}>
        {phase ? (
          <PhaseBars phase={phase.phase} fill={phaseFill} />
        ) : requestStep ? (
          // Piano 018 (Tiziano 26/12): una richiesta a sé della segreteria non ha percorso, quindi niente linea di
          // avanzamento; resta il filo sottile sopra il piede fisso, come nei fogli.
          <View style={s.hairline} />
        ) : (
          <View style={s.track}>
            <Animated.View style={[s.fill, fillStyle]} />
          </View>
        )}
        <View style={[s.bottom, { paddingBottom: restBottom }]}>
          <Button
            label={cta.title}
            onPress={cta.onPress}
            busy={cta.loading}
            disabled={cta.disabled || cta.loading}
            testID={cta.testID ?? "dossier-step-cta"}
          />
          {secondary ? (
            <Animated.View
              key={secondary.title}
              entering={SECONDARY_IN}
              exiting={SECONDARY_OUT}
            >
              {secondary.button ? (
                // Secondario vero (un'azione, non un'uscita: «Condividi di nuovo»): formato CTA bianco col filo,
                // come il secondario del foglio di Airbnb (piano 011).
                <Button
                  label={secondary.title}
                  variant="secondary"
                  onPress={secondary.onPress}
                  busy={secondary.loading}
                  disabled={secondary.disabled || busy || secondary.loading}
                  style={s.secondaryButton}
                  testID={secondary.testID ?? "dossier-step-secondary"}
                />
              ) : (
              <TextLink
                text={secondary.lead}
                action={secondary.title}
                size="sm"
                onPress={secondary.onPress}
                disabled={secondary.disabled || busy || secondary.loading}
                style={s.link}
                testID={secondary.testID ?? "dossier-step-secondary"}
              />
              )}
            </Animated.View>
          ) : null}
        </View>
      </Animated.View>
    </View>
  );
}

/** Con `revealTo="title"`: aria tra la testata e il titolo. */
const TITLE_GAP = 16;

const SECONDARY_IN = FadeIn.duration(220)
  .easing(KEYBOARD_EASING)
  .reduceMotion(ReduceMotion.Never);
const SECONDARY_OUT = FadeOut.duration(150).reduceMotion(ReduceMotion.Never);
const ERROR_IN = FadeIn.duration(200).reduceMotion(ReduceMotion.Never);
const ERROR_OUT = FadeOut.duration(150).reduceMotion(ReduceMotion.Never);

/**
 * Il contenuto di un passo v2: nell'iscrizione la fase in riga grigia 14
 * («Documenti · 1 di 2»), poi titolo 25/600, sottotitolo 16 grigio, corpo.
 * Niente icona 3D (§1.6: il 3D sta nei momenti e nelle righe-card): `art` si
 * ignora; `hero` resta per un logo o un volto.
 */
export function DossierStep({
  art,
  hero,
  title,
  titleStyle,
  subtitle,
  children,
  error,
  revealKey,
  revealTo = "end",
  scroll = true,
  testID,
}: {
  /**
   * false = la pagina non scorre mai (passo della firma). Regola di Tiziano
   * (15/12/2026): mentre si firma la schermata resta ferma, il dito dentro
   * l'area muove solo il tratto.
   */
  scroll?: boolean;
  /** Quando cambia (es. compaiono i suggerimenti dell'ultimo campo) lo scroll porta il fondo in vista. */
  revealKey?: unknown;
  /**
   * `end` (default): il fondo in vista. `title`: il titolo sotto la testata e
   * l'icona tutta nascosta, mai tagliata a metà (m11 con la tastiera aperta).
   * Finché `revealKey` c'è, in fondo resta lo spazio per arrivarci; quando
   * torna vuoto lo scroll torna in cima.
   */
  revealTo?: "end" | "title";
  /** Non si mostra più (v2, piano 009): resta perché i passi lo passano ancora; si toglie con la fase 7. */
  art?: WarmArtName;
  hero?: React.ReactNode;
  title: string;
  /** m05: il titolo sta sotto la miniatura, a 22 pt. */
  titleStyle?: object;
  subtitle?: string | null;
  children?: React.ReactNode;
  error?: string | null;
  testID?: string;
}) {
  const ref = useRef<ScrollView>(null);
  const titleY = useRef(0);
  const phase = useDossierFlow()?.phase;
  const toTitle = revealTo === "title";
  useEffect(() => {
    if (error)
      setTimeout(() => ref.current?.scrollToEnd({ animated: true }), 60);
  }, [error]);
  useEffect(() => {
    if (!revealKey) {
      if (toTitle) ref.current?.scrollTo({ y: 0, animated: true });
      return;
    }
    const t = setTimeout(
      () =>
        toTitle
          ? ref.current?.scrollTo({ y: Math.max(0, titleY.current - TITLE_GAP), animated: true })
          : ref.current?.scrollToEnd({ animated: true }),
      80,
    );
    return () => clearTimeout(t);
  }, [revealKey, toTitle]);
  return (
    <ScrollView
      ref={ref}
      style={s.flex}
      contentContainerStyle={s.content}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
      scrollEnabled={scroll}
      bounces={scroll}
      testID={testID}
    >
      {hero ? (
        <Animated.View entering={heroEntering} style={s.hero}>
          {hero}
        </Animated.View>
      ) : null}
      {phase ? <Text style={s.phase}>{phaseLabel(phase.phase)}</Text> : null}
      <Text
        style={[s.title, titleStyle]}
        onLayout={(e) => {
          titleY.current = e.nativeEvent.layout.y;
        }}
      >
        {title}
      </Text>
      {subtitle ? <Text style={s.subtitle}>{subtitle}</Text> : null}
      {children ? <View style={s.body}>{children}</View> : null}
      {error ? (
        <Animated.Text
          entering={ERROR_IN}
          exiting={ERROR_OUT}
          style={s.error}
          testID="dossier-step-error"
        >
          {error}
        </Animated.Text>
      ) : null}
      {toTitle && revealKey ? <View style={{ height: titleY.current }} /> : null}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: V2.bg },
  flex: { flex: 1 },
  // Stesse misure del guscio della registrazione (`FlowShell`): barra 58, rientro 16.
  bar: {
    height: ab(58),
    paddingHorizontal: V2_HEADER_INSET,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    zIndex: 2,
  },
  head: { backgroundColor: V2.bg, zIndex: 3, elevation: 3 },
  // Ritaglia il contenuto: quello che scorre in su sparisce sotto la testata.
  stage: { flex: 1, overflow: "hidden" },
  layer: { ...StyleSheet.absoluteFillObject },
  content: { paddingHorizontal: V2_GUTTER, paddingTop: ab(12), paddingBottom: ab(24) },
  hero: { marginBottom: ab(16), alignSelf: "flex-start" },
  phase: { ...V2_TYPE.meta, lineHeight: ab(20), marginBottom: ab(6) },
  // La frase della segreteria: nera e un filo più grande del testo di servizio, così si nota senza riquadri.
  reason: { fontSize: 16, lineHeight: 22, fontWeight: "500", color: V2.ink, letterSpacing: -0.2, marginTop: -4, marginHorizontal: 4 },
  // Passi come quelli della recensione di Airbnb (piano 011): titolo 26/31, riga grigia 17/25.
  title: { ...V2_TYPE.title, ...V2_STEP_TITLE },
  subtitle: { ...V2_TYPE.callout, ...V2_STEP_SUBTITLE, marginTop: ab(8) },
  body: { marginTop: ab(24), gap: ab(16) },
  error: { ...V2_TYPE.meta, color: V2.danger, marginTop: ab(16) },
  foot: { backgroundColor: V2.bg },
  track: { height: 2, backgroundColor: V2.lineStrong, overflow: "hidden" },
  hairline: { height: StyleSheet.hairlineWidth, backgroundColor: V2.line },
  fill: { height: 2, width: "100%", backgroundColor: V2.ink, transformOrigin: "left" },
  bottom: { paddingHorizontal: V2_GUTTER, paddingTop: ab(16), gap: ab(4), backgroundColor: V2.bg },
  link: { minHeight: 44, justifyContent: "center" },
  secondaryButton: { marginTop: 8 },
});
