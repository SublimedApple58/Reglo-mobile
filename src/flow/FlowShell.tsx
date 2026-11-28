import React, { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import {
  BackHandler,
  Keyboard,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
  type ImageSourcePropType,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useNavigation } from 'expo-router';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  Easing,
  FadeIn,
  FadeOut,
  ReduceMotion,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ClayButton, ClayIconButton, Icon3D } from '../components/clay';
import { car34Art } from '../road/markerArt';
import { CLAY } from '../theme/clay';
import { useFlow, type FlowChrome } from './FlowContext';
import {
  FLOW,
  flowTiming,
  heroEntering,
  momentArtEntering,
  momentLineEntering,
  stageEntering,
  stageExiting,
} from './motion';
import type { FlowStep as FlowStepModel } from './steps';

/**
 * REG-819 — il guscio del percorso unico. Resta FERMO da un passo all'altro:
 * «indietro», linea di avanzamento e CTA non entrano e non escono mai. Si
 * muove solo il contenuto (scorre di 24 pt e dissolve, vedi `motion.ts`).
 *
 * Il momento di pausa («Ci siamo quasi, Sara») prende il posto del contenuto
 * dentro lo stesso guscio: la linea non si azzera, «indietro» e CTA dissolvono.
 *
 * Uso: `<FlowProvider steps={…}><FlowShell render={(step) => …} /></FlowProvider>`,
 * dove `render` restituisce per ogni passo un `<FlowStep>`.
 */

/** Respiro fra la CTA e la tastiera aperta. */
const KEYBOARD_GAP = 12;
/** Curva vicina a quella della tastiera di iOS: parte svelta, si posa senza rimbalzo. */
const KEYBOARD_EASING = Easing.bezier(0.2, 0.8, 0.2, 1);
/** Auto del momento di pausa: quella della home allievo. */
const MOMENT_ART = car34Art('rosso');
/** Barra in alto più la linea di avanzamento. */
const BAR_H = 58;

const errorIn = FadeIn.duration(200).reduceMotion(ReduceMotion.Never);
const errorOut = FadeOut.duration(150).reduceMotion(ReduceMotion.Never);

export function FlowShell({
  render,
  momentArt = MOMENT_ART,
}: {
  /** La schermata di un passo (un `<FlowStep>`). */
  render: (step: FlowStepModel) => React.ReactNode;
  momentArt?: ImageSourcePropType;
}) {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const flow = useFlow();
  const { step, index, progress, direction, moment, canGoBack, back, chrome, getChrome, skipMoment, keyboardHolder } = flow;
  const inMoment = moment !== null;

  // Linea di avanzamento: una sola per tutto il percorso, non si azzera mai.
  const fill = useSharedValue(progress ?? 0);
  useEffect(() => {
    fill.value = withTiming(progress ?? 0, flowTiming(FLOW.barMs));
  }, [fill, progress]);
  const fillStyle = useAnimatedStyle(() => ({ transform: [{ scaleX: fill.value }] }));

  // Nel momento di pausa il guscio resta: «indietro», X e CTA dissolvono soltanto.
  const chromeOpacity = useSharedValue(inMoment ? 0 : 1);
  useEffect(() => {
    chromeOpacity.value = withTiming(inMoment ? 0 : 1, flowTiming(FLOW.chromeMs));
  }, [chromeOpacity, inMoment]);
  const chromeStyle = useAnimatedStyle(() => ({ opacity: chromeOpacity.value }));
  const backOpacity = useSharedValue(canGoBack ? 1 : 0);
  useEffect(() => {
    backOpacity.value = withTiming(canGoBack ? 1 : 0, flowTiming(FLOW.chromeMs));
  }, [backOpacity, canGoBack]);
  const backStyle = useAnimatedStyle(() => ({ opacity: backOpacity.value }));

  // La CTA sale CON la tastiera (stessa regola dello scheletro del Primo
  // accesso: `keyboardWillShow`, niente KeyboardAvoidingView).
  const restBottom = Math.max(insets.bottom, 16) + 8;
  const lift = useSharedValue(0);
  useEffect(() => {
    if (Platform.OS !== 'ios') return;
    const moveTo = (to: number, duration?: number) => {
      lift.value = withTiming(to, { duration: duration || 250, easing: KEYBOARD_EASING, reduceMotion: ReduceMotion.Never });
    };
    const show = Keyboard.addListener('keyboardWillShow', (e) =>
      moveTo(Math.max(0, e.endCoordinates.height - restBottom + KEYBOARD_GAP), e.duration),
    );
    const hide = Keyboard.addListener('keyboardWillHide', (e) => moveTo(0, e.duration));
    return () => {
      show.remove();
      hide.remove();
    };
  }, [lift, restBottom]);
  const liftStyle = useAnimatedStyle(() => ({ transform: [{ translateY: -lift.value }] }));
  const keyboardSpace = useAnimatedStyle(() => ({ height: lift.value }));

  // Dopo il primo passo lo swipe di iOS non deve chiudere tutto il percorso:
  // lo stesso gesto, dal bordo sinistro, torna al passo di prima.
  useEffect(() => {
    navigation.setOptions({ gestureEnabled: index === 0 });
  }, [navigation, index]);
  const edgeBack = Gesture.Pan()
    .enabled(index > 0 && !inMoment)
    .hitSlop({ left: 0, width: 28 })
    .activeOffsetX(16)
    .failOffsetY([-18, 18])
    .onEnd((e) => {
      if (e.translationX > 48) runOnJS(back)();
    });

  // Android: il tasto indietro fa un passo indietro.
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (inMoment) return true;
      if (index === 0) return false;
      back();
      return true;
    });
    return () => sub.remove();
  }, [back, index, inMoment]);

  // Il momento di pausa sta al centro dello schermo a tastiera chiusa: se la
  // tastiera sta ancora scendendo non deve seguirla.
  const [bottomH, setBottomH] = useState(0);
  const { height: windowH } = useWindowDimensions();
  const momentH = Math.max(windowH - insets.top - BAR_H - bottomH, 0);
  const entering = stageEntering(direction);
  const exiting = stageExiting(direction);
  const loading = Boolean(chrome?.loading);

  return (
    <GestureDetector gesture={edgeBack}>
      <View style={[s.root, { paddingTop: insets.top }]}>
        <StatusBar style="dark" />
        {/* Tiene aperta la tastiera mentre un campo esce e l'altro entra. */}
        <TextInput ref={keyboardHolder} style={s.holder} caretHidden autoCorrect={false} pointerEvents="none" accessible={false} importantForAccessibility="no" />

        {/* Guscio, parte alta. */}
        <View style={s.bar}>
          <Animated.View style={[backStyle, chromeStyle]} pointerEvents={canGoBack && !inMoment ? 'auto' : 'none'}>
            <ClayIconButton
              icon="back"
              accessibilityLabel="Indietro"
              onPress={() => {
                if (!loading) back();
              }}
              testID="flow-back"
            />
          </Animated.View>
          {chrome?.onClose ? (
            <Animated.View style={chromeStyle} pointerEvents={inMoment ? 'none' : 'auto'}>
              <ClayIconButton
                icon="close"
                accessibilityLabel="Chiudi"
                onPress={() => getChrome()?.onClose?.()}
                testID="flow-close"
              />
            </Animated.View>
          ) : null}
        </View>
        {progress !== null ? (
          <View style={s.track}>
            <Animated.View style={[s.fill, fillStyle]} />
          </View>
        ) : (
          <View style={s.trackSpace} />
        )}

        {/* Contenuto: l'unica cosa che si muove. */}
        <View style={s.stage}>
          {moment ? (
            <Animated.View key="moment" entering={entering} exiting={exiting} style={s.layer}>
              <Pressable style={[s.moment, { height: momentH }]} onPress={skipMoment} accessibilityRole="button" testID="flow-moment">
                <Animated.View entering={momentArtEntering}>
                  <Icon3D source={momentArt} size={104} width={128} />
                </Animated.View>
                <Animated.Text entering={momentLineEntering(220)} style={s.momentTitle}>
                  {moment.title}
                </Animated.Text>
                {moment.subtitle ? (
                  <Animated.Text entering={momentLineEntering(300)} style={s.momentSub}>
                    {moment.subtitle}
                  </Animated.Text>
                ) : null}
              </Pressable>
            </Animated.View>
          ) : step ? (
            <Animated.View key={step.key} entering={entering} exiting={exiting} style={s.layer}>
              {render(step)}
            </Animated.View>
          ) : null}
        </View>

        {Platform.OS === 'ios' ? <Animated.View style={keyboardSpace} /> : null}

        {/* Guscio, parte bassa: la CTA resta al suo posto. */}
        <Animated.View
          style={[s.bottom, { paddingBottom: restBottom }, Platform.OS === 'ios' && liftStyle, chromeStyle]}
          pointerEvents={inMoment ? 'none' : 'auto'}
          onLayout={(e) => setBottomH(e.nativeEvent.layout.height)}
        >
          <ClayButton
            title={chrome?.cta ?? 'Continua'}
            onPress={() => getChrome()?.onCta()}
            loading={loading}
            disabled={Boolean(chrome?.ctaDisabled) || loading || !chrome}
            testID="flow-cta"
          />
          {chrome?.below}
        </Animated.View>
      </View>
    </GestureDetector>
  );
}

/**
 * Un passo del percorso: icona 3D, titolo, sottotitolo, contenuto. La CTA non
 * è qui: il passo la dichiara e la disegna il guscio, che resta fermo.
 */
export function FlowStep({
  hero,
  title,
  subtitle,
  children,
  cta = 'Continua',
  ctaDisabled,
  loading,
  onCta,
  onClose,
  below,
  belowKey,
  error,
  revealKey,
}: {
  /** Icona 3D sopra il titolo (64 pt). */
  hero?: React.ReactNode;
  title: string;
  subtitle?: string;
  children?: React.ReactNode;
  /** Predefinito: va al passo dopo. */
  onCta?: () => void;
  error?: string | null;
  /** Quando cambia lo scroll porta il fondo in vista; `'top'` riporta in cima. */
  revealKey?: unknown;
} & Partial<Pick<FlowChrome, 'cta' | 'ctaDisabled' | 'loading' | 'onClose' | 'below' | 'belowKey'>>) {
  const { next, registerChrome } = useFlow();

  // A ogni render: le callback cambiano, il guscio ridisegna solo se cambia quello che mostra.
  useLayoutEffect(() => {
    registerChrome({ cta, ctaDisabled, loading, onCta: onCta ?? (() => next()), onClose, below, belowKey });
  });

  const scrollRef = useRef<ScrollView>(null);
  useEffect(() => {
    if (!revealKey && !error) return;
    const t = setTimeout(
      () =>
        revealKey === 'top' && !error
          ? scrollRef.current?.scrollTo({ y: 0, animated: true })
          : scrollRef.current?.scrollToEnd({ animated: true }),
      60,
    );
    return () => clearTimeout(t);
  }, [revealKey, error]);

  return (
    <ScrollView
      ref={scrollRef}
      style={s.flex}
      contentContainerStyle={[s.content, { paddingBottom: 24 }]}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
      testID="flow-step"
    >
      {hero ? (
        <Animated.View entering={heroEntering} style={s.hero}>
          {hero}
        </Animated.View>
      ) : null}
      <Text style={s.title}>{title}</Text>
      {subtitle ? <Text style={s.subtitle}>{subtitle}</Text> : null}
      <View style={s.body}>{children}</View>
      {error ? (
        <Animated.Text entering={errorIn} exiting={errorOut} style={s.error} testID="flow-error">
          {error}
        </Animated.Text>
      ) : null}
    </ScrollView>
  );
}

/**
 * Il fuoco di un campo quando il suo passo entra. Se la tastiera è già aperta
 * (passo con campo → passo con campo) il fuoco passa subito e la tastiera non
 * scende; altrimenti arriva a transizione finita, così non sale a metà.
 */
export function useFlowFocus(ref: RefObject<TextInput | null>) {
  useLayoutEffect(() => {
    if (Keyboard.isVisible()) {
      ref.current?.focus();
      return;
    }
    const t = setTimeout(() => ref.current?.focus(), FLOW.inDelayMs + FLOW.inMs + 40);
    return () => clearTimeout(t);
    // Solo all'entrata del passo.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#FFFFFF' },
  flex: { flex: 1 },
  holder: { position: 'absolute', top: 0, left: 0, width: 1, height: 1, opacity: 0 },
  bar: { height: 56, paddingHorizontal: 20, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  // Senza linea lo spazio resta, così il titolo non salta.
  trackSpace: { height: 2 },
  track: { height: 2, marginHorizontal: 20, borderRadius: 1, backgroundColor: 'rgba(17,17,17,0.08)', overflow: 'hidden' },
  fill: { height: 2, width: '100%', backgroundColor: CLAY.ink, transformOrigin: 'left' },
  stage: { flex: 1 },
  layer: { ...StyleSheet.absoluteFillObject },
  content: { paddingHorizontal: 24, paddingTop: 28 },
  hero: { marginBottom: 18, alignSelf: 'flex-start' },
  title: { fontSize: 30, lineHeight: 36, fontWeight: '600', color: CLAY.ink, letterSpacing: -0.8 },
  subtitle: { fontSize: 16, lineHeight: 22, color: CLAY.ink3, marginTop: 8 },
  body: { marginTop: 28, gap: 18 },
  error: { fontSize: 14.5, lineHeight: 20, fontWeight: '500', color: '#C13515', marginTop: 16 },
  moment: { alignItems: 'center', justifyContent: 'center', paddingHorizontal: 32, paddingBottom: 60 },
  momentTitle: { fontSize: 30, lineHeight: 36, fontWeight: '600', color: CLAY.ink, letterSpacing: -0.8, marginTop: 22, textAlign: 'center' },
  momentSub: { fontSize: 16, lineHeight: 22, color: CLAY.ink3, marginTop: 8, textAlign: 'center' },
  bottom: { paddingHorizontal: 24, paddingTop: 10, gap: 14, backgroundColor: '#FFFFFF' },
});
