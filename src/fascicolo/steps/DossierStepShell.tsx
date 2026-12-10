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
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  type SharedValue,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ClayButton, ClayIconButton } from "../../components/clay";
import {
  FLOW,
  flowTiming,
  heroEntering,
  stageEntering,
  stageExiting,
} from "../../flow/motion";
import { CLAY } from "../../theme/clay";
import { useDossierFlow } from "../dossierFlow";

/**
 * I passi del fascicolo (REG-853…860), riprodotti 1:1 dalle anteprime REG-844
 * (m04–m12): «indietro» e X in alto, la linea di avanzamento del fascicolo,
 * il contenuto, le CTA in basso. Come il percorso unico (REG-819) il guscio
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

/** «Da sistemare»: il motivo si mostra solo sulla prima schermata del passo, non a ogni fase. */
const NoticeCtx = createContext<{ title: string; text: string | null } | null>(null);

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
  /** Bottone bianco sotto la CTA («Scrivi i dati a mano», «Correggi»). */
  secondary?: StepCta | null;
  children: React.ReactNode;
}) {
  const insets = useSafeAreaInsets();
  // Flusso unico: in fila con gli altri passi la linea è quella comune e
  // riparte dal valore del passo prima (il guscio si rimonta, la linea no).
  const flow = useDossierFlow();
  const line = flow ? flow.progress : progress;

  const fill = useSharedValue(flow ? flow.fromProgress : line);
  useEffect(() => {
    fill.value = withTiming(line, flowTiming(FLOW.barMs));
  }, [fill, line]);
  // Uscita verso il passo dopo: il contenuto scorre via come fra due schermate dello stesso passo.
  const firstKey = useRef(stepKey);
  const notice = flow?.notice && stepKey === firstKey.current ? flow.notice : null;
  const leaving = flow?.leaving;
  const leaveStyle = useAnimatedStyle(() => {
    const t = leaving ? leaving.value : 0;
    return { opacity: 1 - t, transform: [{ translateX: -FLOW.shift * t * (flow ? flow.leaveDirection.value : 1) }] };
  });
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
      {/* Testata fissa e opaca: il contenuto ci scorre sotto, mai sopra (anche con la tastiera). */}
      <View style={s.head}>
        <View style={s.bar}>
          <Animated.View
            style={backStyle}
            pointerEvents={onBack ? "auto" : "none"}
          >
            <ClayIconButton
              icon="back"
              accessibilityLabel="Indietro"
              onPress={() => !busy && onBack?.()}
              testID="dossier-step-back"
            />
          </Animated.View>
          <ClayIconButton
            icon="close"
            accessibilityLabel="Chiudi"
            onPress={() => !busy && onClose()}
            testID="dossier-step-close"
          />
        </View>
        <View style={s.track}>
          <Animated.View style={[s.fill, fillStyle]} />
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

      <Animated.View
        style={[
          s.bottom,
          { paddingBottom: restBottom },
          Platform.OS === "ios" && liftStyle,
        ]}
      >
        <ClayButton
          title={cta.title}
          onPress={cta.onPress}
          loading={cta.loading}
          disabled={cta.disabled}
          testID={cta.testID ?? "dossier-step-cta"}
        />
        {secondary ? (
          <Animated.View
            key={secondary.title}
            entering={SECONDARY_IN}
            exiting={SECONDARY_OUT}
          >
            <ClayButton
              variant="secondary"
              title={secondary.title}
              onPress={secondary.onPress}
              loading={secondary.loading}
              disabled={secondary.disabled || busy}
              testID={secondary.testID ?? "dossier-step-secondary"}
            />
          </Animated.View>
        ) : null}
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

/** Il contenuto di un passo: icona 3D (64), titolo 30, sottotitolo 16, corpo. */
export function DossierStep({
  hero,
  title,
  titleStyle,
  subtitle,
  children,
  error,
  revealKey,
  revealTo = "end",
  testID,
}: {
  /** Quando cambia (es. compaiono i suggerimenti dell'ultimo campo) lo scroll porta il fondo in vista. */
  revealKey?: unknown;
  /**
   * `end` (default): il fondo in vista. `title`: il titolo sotto la testata e
   * l'icona tutta nascosta, mai tagliata a metà (m11 con la tastiera aperta).
   * Finché `revealKey` c'è, in fondo resta lo spazio per arrivarci; quando
   * torna vuoto lo scroll torna in cima.
   */
  revealTo?: "end" | "title";
  hero?: React.ReactNode;
  title: string;
  /** m05: il titolo sta sotto la miniatura, a 22 pt. */
  titleStyle?: object;
  subtitle?: string | null;
  children?: React.ReactNode;
  error?: string | null;
  testID?: string;
}) {
  const notice = useContext(NoticeCtx);
  const ref = useRef<ScrollView>(null);
  const titleY = useRef(0);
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
      testID={testID}
    >
      {notice ? (
        <View style={s.notice} accessibilityRole="alert" testID="dossier-step-notice">
          <View style={s.noticeMark} />
          <View style={s.noticeBody}>
            <Text style={s.noticeTitle}>{notice.title}</Text>
            {notice.text ? <Text style={s.noticeText}>{notice.text}</Text> : null}
          </View>
        </View>
      ) : null}
      {hero ? (
        <Animated.View entering={heroEntering} style={s.hero}>
          {hero}
        </Animated.View>
      ) : null}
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
  root: { flex: 1, backgroundColor: "#FFFFFF" },
  flex: { flex: 1 },
  bar: {
    height: 56,
    paddingHorizontal: 20,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    zIndex: 2,
  },
  track: {
    height: 2,
    marginHorizontal: 20,
    borderRadius: 1,
    backgroundColor: "rgba(17,17,17,0.08)",
    overflow: "hidden",
    zIndex: 2,
  },
  fill: {
    height: 2,
    width: "100%",
    backgroundColor: CLAY.ink,
    transformOrigin: "left",
  },
  head: { backgroundColor: "#FFFFFF", zIndex: 3, elevation: 3 },
  // Ritaglia il contenuto: quello che scorre in su sparisce sotto la testata.
  stage: { flex: 1, overflow: "hidden" },
  layer: { ...StyleSheet.absoluteFillObject },
  content: { paddingHorizontal: 24, paddingTop: 28, paddingBottom: 24 },
  hero: { marginBottom: 18, alignSelf: "flex-start" },
  // Il motivo della segreteria, ben visibile in cima: bianco, filo e tacca d'ambra (l'unico
  // colore di attenzione del fascicolo, vedi `ATTENTION` in DossierParts). Chiaro, non allarmante.
  notice: {
    flexDirection: "row",
    gap: 12,
    marginBottom: 22,
    paddingVertical: 16,
    paddingHorizontal: 16,
    borderRadius: 20,
    backgroundColor: "#FFFFFF",
    boxShadow: "0px 0px 0px 1.5px rgba(245,158,11,0.55), 0px 8px 18px -10px rgba(17,17,17,0.22)",
  },
  noticeMark: { width: 3, borderRadius: 2, backgroundColor: "#F59E0B", alignSelf: "stretch" },
  noticeBody: { flex: 1, minWidth: 0, gap: 4 },
  noticeTitle: { fontSize: 18, lineHeight: 24, fontWeight: "600", color: CLAY.ink, letterSpacing: -0.3 },
  noticeText: { fontSize: 16, lineHeight: 22, color: CLAY.ink2 },
  title: {
    fontSize: 30,
    lineHeight: 36,
    fontWeight: "600",
    color: CLAY.ink,
    letterSpacing: -0.8,
  },
  subtitle: { fontSize: 16, lineHeight: 22, color: CLAY.ink3, marginTop: 8 },
  body: { marginTop: 28, gap: 18 },
  error: {
    fontSize: 14.5,
    lineHeight: 20,
    fontWeight: "500",
    color: "#C13515",
    marginTop: 16,
  },
  bottom: {
    paddingHorizontal: 24,
    paddingTop: 10,
    gap: 12,
    backgroundColor: "#FFFFFF",
  },
});
