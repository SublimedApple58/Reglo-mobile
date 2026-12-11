import React, { createContext, useContext, useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';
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
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useNavigation } from 'expo-router';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  Easing,
  FadeIn,
  FadeOut,
  ReduceMotion,
  cancelAnimation,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ClayButton, ClayIconButton, ClayScrollHint, Icon3D, useScrollMore } from '../components/clay';
import { VITA_ART } from '../theme/vitaArt';
import { CLAY } from '../theme/clay';
import { useFlow, type FlowChrome, type FlowMoment } from './FlowContext';
import {
  FLOW,
  flowTiming,
  heroEntering,
  momentArtEntering,
  momentLineEntering,
  stageEntering,
  stageExiting,
} from './motion';
import type { FlowStep as FlowStepModel, FlowStepKey } from './steps';
import { WARM_BAR_H, WarmArt, WarmPhaseBar, WarmPhaseTitle, useFlowWarm, type WarmArtName } from './warm';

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
/** Il momento di pausa: la stella. L'auto 3D sta solo dove si parla di veicoli (Tiziano, 10/12). */
const MOMENT_ART = VITA_ART.stella;
/** Barra in alto più la linea di avanzamento. */
const BAR_H = 58;
/** Senza fascia in alto il contenuto parte poco sotto la safe area. */
const BARE_TOP = 12;

/** Swipe indietro dal bordo: quanto del dito segue il contenuto, e dove si decide. */
const DRAG_FOLLOW = 0.6;
const DRAG_COMMIT = 90;
const DRAG_FLICK = 700;
/** Punti di trascinamento a cui il contenuto è al minimo di opacità. */
const DRAG_FADE = 150;
const NO_KEYS: readonly FlowStepKey[] = [];

/** Falso per un passo tenuto montato ma non a schermo (vedi `keepMounted`). */
const FlowActive = createContext(true);
/** Vero quando il guscio non ha niente in alto (vedi `bare` in `FlowShell`). */
const FlowBare = createContext(false);
/** 0 = contenuto in cima, 1 = scorso: lo scrive il passo a schermo, lo legge la linea del guscio. */
const FlowScrolled = createContext<SharedValue<number> | null>(null);

/** Il contenuto di un passo segue il dito nello swipe indietro (solo il passo da cui è partito il gesto). */
function Dragged({
  index,
  owner,
  drag,
  children,
}: {
  index: number;
  owner: SharedValue<number>;
  drag: SharedValue<number>;
  children: React.ReactNode;
}) {
  const style = useAnimatedStyle(() => {
    const x = owner.value === index ? drag.value : 0;
    return { opacity: 1 - Math.min(x / DRAG_FADE, 1) * 0.6, transform: [{ translateX: x }] };
  });
  return <Animated.View style={[s.flex, style]}>{children}</Animated.View>;
}

/**
 * Un passo che resta montato per tutto il percorso (la password: se il suo
 * campo sparisse dalla schermata, iOS proporrebbe di salvarla a metà strada).
 * Entra ed esce con gli stessi tempi degli altri, ma senza smontarsi.
 */
function KeptLayer({
  active,
  direction,
  children,
}: {
  active: boolean;
  direction: SharedValue<number>;
  children: React.ReactNode;
}) {
  const shown = useSharedValue(0);
  const x = useSharedValue(0);
  useEffect(() => {
    const dir = direction.value;
    if (active) {
      shown.value = withDelay(FLOW.inDelayMs, withTiming(1, flowTiming(FLOW.inMs)));
      x.value = withSequence(
        withTiming(FLOW.shift * dir, { duration: 0, reduceMotion: ReduceMotion.Never }),
        withDelay(FLOW.inDelayMs, withTiming(0, flowTiming(FLOW.inMs))),
      );
    } else {
      shown.value = withTiming(0, flowTiming(FLOW.outMs));
      x.value = withTiming(-FLOW.shift * dir, flowTiming(FLOW.outMs));
    }
  }, [active, direction, shown, x]);
  const style = useAnimatedStyle(() => ({ opacity: shown.value, transform: [{ translateX: x.value }] }));
  return (
    <Animated.View
      style={[s.layer, style]}
      pointerEvents={active ? 'auto' : 'none'}
      accessibilityElementsHidden={!active}
      importantForAccessibility={active ? 'auto' : 'no-hide-descendants'}
    >
      <FlowActive.Provider value={active}>{children}</FlowActive.Provider>
    </Animated.View>
  );
}

const errorIn = FadeIn.duration(200).reduceMotion(ReduceMotion.Never);
const errorOut = FadeOut.duration(150).reduceMotion(ReduceMotion.Never);

export function FlowShell({
  render,
  momentArt = MOMENT_ART,
  keepMounted = NO_KEYS,
  bleed = NO_KEYS,
  onClose,
  momentStage,
}: {
  /**
   * Flusso unico: il momento («Rieccoti», «Eccoti») con una scena sua, più viva
   * dell'icona da sola. Assente = il momento di sempre (REG-819).
   */
  momentStage?: (moment: FlowMoment) => React.ReactNode;
  /** X in alto a destra su tutti i passi (flusso unico: «Continua dopo» / «Annulla la registrazione»). */
  onClose?: () => void;
  /** La schermata di un passo (un `<FlowStep>`). */
  render: (step: FlowStepModel) => React.ReactNode;
  momentArt?: ImageSourcePropType;
  /** Passi che, una volta visti, restano montati (nascosti) fino alla fine del percorso. */
  keepMounted?: readonly FlowStepKey[];
  /** Passi a tutta altezza: il contenuto arriva fino in cima, sotto «indietro» e la linea. */
  bleed?: readonly FlowStepKey[];
}) {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const flow = useFlow();
  const { steps, step, index, progress, direction, moment, canGoBack, back, chrome, getChrome, skipMoment, keyboardHolder } = flow;
  const inMoment = moment !== null;

  // Piano 008: col percorso caldo la linea diventa la fase «Account» (il primo
  // dei tre tratti) e si riempie sui soli passi della registrazione.
  const warm = useFlowWarm();
  const line = warm && progress !== null ? (index + 1) / Math.max(steps.length, 1) : progress;
  // Linea di avanzamento: una sola per tutto il percorso, non si azzera mai.
  const fill = useSharedValue(line ?? 0);
  useEffect(() => {
    fill.value = withTiming(line ?? 0, flowTiming(FLOW.barMs));
  }, [fill, line]);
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
  // Una opacità sola: due stili animati sullo stesso nodo si sovrascrivono
  // (e «indietro» restava a vista sul primo passo di un percorso bloccante).
  const backStyle = useAnimatedStyle(() => ({ opacity: backOpacity.value * chromeOpacity.value }));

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
  // Il contenuto segue il dito; oltre la soglia (o con uno scatto) si torna
  // indietro, altrimenti torna al suo posto.
  const drag = useSharedValue(0);
  const dragOwner = useSharedValue(-1);
  const busy = Boolean(chrome?.loading) || flow.finishing;
  const edgeBack = Gesture.Pan()
    .enabled(index > 0 && !inMoment && !busy)
    .hitSlop({ left: 0, width: 28 })
    .activeOffsetX(12)
    .failOffsetY([-18, 18])
    .onStart(() => {
      cancelAnimation(drag);
      drag.value = 0;
      dragOwner.value = index;
    })
    .onUpdate((e) => {
      drag.value = Math.max(0, e.translationX) * DRAG_FOLLOW;
    })
    .onEnd((e) => {
      if (e.translationX > DRAG_COMMIT || e.velocityX > DRAG_FLICK) {
        // Il passo esce da dov'è arrivato col dito; a uscita finita si azzera.
        drag.value = withDelay(FLOW.outMs + 60, withTiming(0, { duration: 0, reduceMotion: ReduceMotion.Never }));
        runOnJS(back)();
      } else {
        drag.value = withTiming(0, flowTiming(220));
      }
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
  // Percorso di un passo solo, senza «indietro» e senza X: in alto non c'è
  // niente da mostrare, quindi niente fascia vuota (il contenuto sale e, se
  // scorre, non viene tagliato a metà del bianco).
  const bare = progress === null && !canGoBack && !chrome?.onClose && !onClose;
  const topH = bare ? 0 : warm && progress !== null ? BAR_H - 2 + WARM_BAR_H : BAR_H;
  // Con «indietro» o la X ma senza linea di avanzamento: appena il contenuto
  // scorre compare una linea sottile al posto di quella di avanzamento, così
  // sparisce lì sotto invece di essere tagliato nel bianco. A riposo non c'è.
  const scrolled = useSharedValue(0);
  const stepKey = step?.key;
  useEffect(() => {
    scrolled.value = withTiming(0, flowTiming(FLOW.chromeMs));
  }, [scrolled, stepKey, inMoment]);
  const edgeStyle = useAnimatedStyle(() => ({ opacity: scrolled.value }));
  const momentH = Math.max(windowH - insets.top - topH - bottomH, 0);
  // Passi tenuti montati: dal primo arrivo in poi.
  const visited = useRef(new Set<FlowStepKey>());
  if (step && keepMounted.includes(step.key)) visited.current.add(step.key);
  const onBleed = Boolean(step && bleed.includes(step.key));
  const bleedTop = onBleed ? { top: -(insets.top + topH) } : null;
  // Piano 008, tavola 1: sulla copertina («È la tua autoscuola?») solo indietro e X, senza fase né tratti.
  const phaseOn = useSharedValue(onBleed ? 0 : 1);
  useEffect(() => {
    phaseOn.value = withTiming(onBleed ? 0 : 1, flowTiming(FLOW.chromeMs));
  }, [phaseOn, onBleed]);
  const phaseStyle = useAnimatedStyle(() => ({ opacity: phaseOn.value }));
  const entering = stageEntering(direction);
  const exiting = stageExiting(direction);
  const loading = busy;

  return (
    <GestureDetector gesture={edgeBack}>
      <View style={[s.root, { paddingTop: insets.top }]}>
        <StatusBar style="dark" />
        {/* Tiene aperta la tastiera mentre un campo esce e l'altro entra. */}
        <TextInput ref={keyboardHolder} style={s.holder} caretHidden autoCorrect={false} pointerEvents="none" accessible={false} importantForAccessibility="no" />

        {/* Guscio, parte alta. */}
        {bare ? null : (
          <View style={s.bar}>
            <Animated.View style={backStyle} pointerEvents={canGoBack && !inMoment ? 'auto' : 'none'}>
              <ClayIconButton
                icon="back"
                accessibilityLabel="Indietro"
                onPress={() => {
                  if (!loading) back();
                }}
                testID="flow-back"
              />
            </Animated.View>
            {warm && progress !== null ? (
              <Animated.View style={[StyleSheet.absoluteFill, phaseStyle]} pointerEvents="none">
                <WarmPhaseTitle phase={0} />
              </Animated.View>
            ) : null}
            {chrome?.onClose || onClose ? (
              <Animated.View style={chromeStyle} pointerEvents={inMoment ? 'none' : 'auto'}>
                <ClayIconButton
                  icon="close"
                  accessibilityLabel="Chiudi"
                  onPress={() => (getChrome()?.onClose ?? onClose)?.()}
                  testID="flow-close"
                />
              </Animated.View>
            ) : null}
          </View>
        )}
        {progress !== null && warm ? (
          <Animated.View style={phaseStyle}>
            <WarmPhaseBar phase={0} fill={fill} />
          </Animated.View>
        ) : progress !== null ? (
          <View style={s.track}>
            <Animated.View style={[s.fill, fillStyle]} />
          </View>
        ) : bare ? null : (
          <Animated.View style={[s.trackSpace, s.edge, edgeStyle]} />
        )}

        {/* Contenuto: l'unica cosa che si muove. */}
        <FlowScrolled.Provider value={scrolled}>
          <FlowBare.Provider value={bare}>
            <View style={s.stage}>
              {keepMounted.map((key) => {
                const keptIndex = steps.findIndex((st) => st.key === key);
                if (keptIndex < 0 || !visited.current.has(key)) return null;
                return (
                  <KeptLayer key={`kept-${key}`} active={!inMoment && step?.key === key} direction={direction}>
                    <Dragged index={keptIndex} owner={dragOwner} drag={drag}>
                      {render(steps[keptIndex])}
                    </Dragged>
                  </KeptLayer>
                );
              })}
              {moment ? (
                <Animated.View key="moment" entering={entering} exiting={exiting} style={s.layer}>
                  {momentStage ? (
                    <Pressable style={{ height: momentH }} onPress={skipMoment} accessibilityRole="button" testID="flow-moment">
                      {momentStage(moment)}
                    </Pressable>
                  ) : (
                    <Pressable style={[s.moment, { height: momentH }]} onPress={skipMoment} accessibilityRole="button" testID="flow-moment">
                      <Animated.View entering={momentArtEntering}>
                        <Icon3D source={momentArt} size={104} />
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
                  )}
                </Animated.View>
              ) : step && !keepMounted.includes(step.key) ? (
                <Animated.View key={step.key} entering={entering} exiting={exiting} style={[s.layer, bleedTop]}>
                  <Dragged index={index} owner={dragOwner} drag={drag}>
                    {render(step)}
                  </Dragged>
                </Animated.View>
              ) : null}
            </View>
          </FlowBare.Provider>
        </FlowScrolled.Provider>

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
  art,
  warmTitle,
  warmSubtitle,
  artSize,
  alwaysWarm,
}: {
  /** Icona 3D sopra il titolo (64 pt). */
  hero?: React.ReactNode;
  title: string;
  subtitle?: string;
  /**
   * Piano 008 — col percorso «caldo» acceso (`FlowWarm`, modulo Gestionale)
   * l'oggetto grande con l'alone prende il posto di `hero`, e titolo e
   * sottotitolo possono cambiare (`null` = senza sottotitolo).
   */
  art?: WarmArtName;
  warmTitle?: string;
  warmSubtitle?: string | null;
  /** Lato dell'oggetto caldo, se diverso da `WARM_SIZE`. */
  artSize?: number;
  /** Caldo anche senza modulo: il passo del codice (piano 008, vale per tutte le autoscuole). */
  alwaysWarm?: boolean;
  children?: React.ReactNode;
  /** Predefinito: va al passo dopo. */
  onCta?: () => void;
  error?: string | null;
  /** Quando cambia lo scroll porta il fondo in vista; `'top'` riporta in cima. */
  revealKey?: unknown;
} & Partial<Pick<FlowChrome, 'cta' | 'ctaDisabled' | 'loading' | 'onClose' | 'below' | 'belowKey'>>) {
  useFlowChrome({ cta, ctaDisabled, loading, onCta, onClose, below, belowKey });

  const scrollRef = useRef<ScrollView>(null);
  // «C'è altro sotto»: vale per ogni passo lungo (riepilogo, patenti, settimana).
  const more = useScrollMore();
  const active = useContext(FlowActive);
  const bare = useContext(FlowBare);
  const warm = (useFlowWarm() || !!alwaysWarm) && !!art;
  if (warm) {
    title = warmTitle ?? title;
    subtitle = warmSubtitle === undefined ? subtitle : (warmSubtitle ?? undefined);
  }
  // Dice al guscio se il contenuto è scorso (linea sottile sotto «indietro» e X).
  const scrolled = useContext(FlowScrolled);
  const wasScrolled = useRef(false);
  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    more.scrollProps.onScroll(e);
    const now = e.nativeEvent.contentOffset.y > 1;
    if (!active || !scrolled || now === wasScrolled.current) return;
    wasScrolled.current = now;
    scrolled.value = withTiming(now ? 1 : 0, flowTiming(FLOW.chromeMs));
  };
  // L'errore del salvataggio di fine percorso (`onFinish`) lo mostra il passo che ha salvato.
  const { finishError } = useFlow();
  error = error ?? (active ? finishError : null);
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
    <View style={s.flex}>
      <ScrollView
        ref={scrollRef}
        style={s.flex}
        contentContainerStyle={[s.content, warm && s.contentWarm, bare && s.contentBare, { paddingBottom: 24 }]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        testID="flow-step"
        {...more.scrollProps}
        onScroll={onScroll}
      >
        {warm && art ? (
          <Animated.View entering={heroEntering} style={s.heroWarm}>
            <WarmArt name={art} size={artSize} />
          </Animated.View>
        ) : hero ? (
          <Animated.View entering={heroEntering} style={s.hero}>
            {hero}
          </Animated.View>
        ) : null}
        <Text style={[s.title, warm && s.titleWarm]}>{title}</Text>
        {subtitle ? <Text style={[s.subtitle, warm && s.subtitleWarm]}>{subtitle}</Text> : null}
        <View style={[s.body, warm && s.bodyWarm]}>{children}</View>
        {error ? (
          <Animated.Text entering={errorIn} exiting={errorOut} style={s.error} testID="flow-error">
            {error}
          </Animated.Text>
        ) : null}
      </ScrollView>
      <ClayScrollHint
        visible={active && more.more}
        onPress={() => scrollRef.current?.scrollToEnd({ animated: true })}
        testID="flow-scroll-hint"
      />
    </View>
  );
}

/**
 * Quello che un passo chiede al guscio (CTA, X, cosa c'è sotto). Lo usa
 * `FlowStep`; serve da solo ai passi con una schermata tutta loro.
 */
export function useFlowChrome({
  cta = 'Continua',
  onCta,
  ...rest
}: Partial<FlowChrome>) {
  const { next, registerChrome } = useFlow();
  const active = useContext(FlowActive);
  // A ogni render: le callback cambiano, il guscio ridisegna solo se cambia quello che mostra.
  useLayoutEffect(() => {
    if (active) registerChrome({ cta, onCta: onCta ?? (() => next()), ...rest });
  });
}

/**
 * Il fuoco di un campo quando il suo passo entra. Se la tastiera è già aperta
 * (passo con campo → passo con campo) il fuoco passa subito e la tastiera non
 * scende; altrimenti arriva a transizione finita, così non sale a metà.
 */
export function useFlowFocus(ref: RefObject<TextInput | null>, delayMs = FLOW.inDelayMs + FLOW.inMs + 40) {
  const active = useContext(FlowActive);
  useLayoutEffect(() => {
    if (!active) return;
    if (Keyboard.isVisible()) {
      ref.current?.focus();
      return;
    }
    const t = setTimeout(() => ref.current?.focus(), delayMs);
    return () => clearTimeout(t);
    // Solo all'entrata del passo.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active]);
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#FFFFFF' },
  flex: { flex: 1 },
  holder: { position: 'absolute', top: 0, left: 0, width: 1, height: 1, opacity: 0 },
  // Sopra il contenuto: nei passi a tutta altezza l'immagine ci passa sotto.
  bar: { height: 56, paddingHorizontal: 20, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', zIndex: 2 },
  // Senza linea lo spazio resta, così il titolo non salta (se c'è «indietro» o la X).
  trackSpace: { height: 2 },
  // Stessa linea di fondo dell'avanzamento, visibile solo a contenuto scorso.
  edge: { marginHorizontal: 20, borderRadius: 1, backgroundColor: 'rgba(17,17,17,0.08)', zIndex: 2 },
  track: { height: 2, marginHorizontal: 20, borderRadius: 1, backgroundColor: 'rgba(17,17,17,0.08)', overflow: 'hidden', zIndex: 2 },
  fill: { height: 2, width: '100%', backgroundColor: CLAY.ink, transformOrigin: 'left' },
  stage: { flex: 1 },
  layer: { ...StyleSheet.absoluteFillObject },
  content: { paddingHorizontal: 24, paddingTop: 28 },
  contentBare: { paddingTop: BARE_TOP },
  hero: { marginBottom: 18, alignSelf: 'flex-start' },
  // Piano 008 (anteprime `vivo.py`): oggetto 18 pt sotto la linea, titolo 20 pt sotto l'oggetto.
  contentWarm: { paddingTop: 18 },
  heroWarm: { marginBottom: 20, alignSelf: 'flex-start' },
  titleWarm: { fontSize: 32, lineHeight: 36, letterSpacing: -0.6 },
  subtitleWarm: { fontSize: 17, lineHeight: 24 },
  bodyWarm: { marginTop: 24 },
  title: { fontSize: 30, lineHeight: 36, fontWeight: '600', color: CLAY.ink, letterSpacing: -0.8 },
  subtitle: { fontSize: 16, lineHeight: 22, color: CLAY.ink3, marginTop: 8 },
  body: { marginTop: 28, gap: 18 },
  error: { fontSize: 14.5, lineHeight: 20, fontWeight: '500', color: '#C13515', marginTop: 16 },
  moment: { alignItems: 'center', justifyContent: 'center', paddingHorizontal: 32, paddingBottom: 60 },
  momentTitle: { fontSize: 30, lineHeight: 36, fontWeight: '600', color: CLAY.ink, letterSpacing: -0.8, marginTop: 22, textAlign: 'center' },
  momentSub: { fontSize: 16, lineHeight: 22, color: CLAY.ink3, marginTop: 8, textAlign: 'center' },
  bottom: { paddingHorizontal: 24, paddingTop: 10, gap: 14, backgroundColor: '#FFFFFF' },
});
