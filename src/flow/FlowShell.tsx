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
import { ClayScrollHint, useScrollMore } from '../components/clay';
import { BackArrow, Button, CloseX, Moment, MomentBody } from '../components/v2';
import { VITA_ART } from '../theme/vitaArt';
import { V2, V2_GUTTER, V2_HEADER_INSET, V2_STEP_SUBTITLE, V2_STEP_TITLE, V2_TYPE, ab } from '../theme/v2';
import { useFlow, type FlowChrome, type FlowMoment } from './FlowContext';
import {
  FLOW,
  FLOW_BAR,
  FLOW_EASE,
  flowTiming,
  heroEntering,
  stageEntering,
  stageExiting,
  STEP_EASE,
  STEP_SLIDE_MS,
  STEP_TIMING,
} from './motion';
import type { FlowStep as FlowStepModel, FlowStepKey } from './steps';

/**
 * REG-819 — il guscio del percorso unico. Resta FERMO da un passo all'altro:
 * «indietro», linea di avanzamento e CTA non entrano e non escono mai. Si
 * muove solo il contenuto (scorre di 24 pt e dissolve, vedi `motion.ts`).
 *
 * Design system v2 (piano 004 fase 7, 14/12/2026), come i passi di Airbnb
 * (registrazione e «Diventa host»): in alto il tondo grigio «indietro» e la X
 * nera senza tondo; in fondo il piede fisso, che ha come filo superiore la
 * barra di avanzamento (binario grigio, riempimento nero), poi la CTA nera a
 * tutta larghezza e sotto il secondario come link sottolineato. La CTA è lime
 * solo dove nasce l'account (`ctaBrand`, §1.1.1). Titolo 25/600 a sinistra.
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
/** Barra di avanzamento di Airbnb sopra il piede (host: binario grigio, riempimento nero). */
/** Filo di avanzamento: 2 pt come Airbnb (video del 16/12/2026), binario `lineStrong`. */
const PROGRESS_H = 2;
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
  const { width } = useWindowDimensions();
  useEffect(() => {
    const dir = direction.value;
    const t = { duration: STEP_SLIDE_MS, easing: STEP_EASE, reduceMotion: ReduceMotion.Never };
    // Come gli altri passi (`stageEntering`): la pagina intera scorre, senza dissolvenza.
    if (active) {
      shown.value = 1;
      x.value = withSequence(withTiming(width * dir, { duration: 0, reduceMotion: ReduceMotion.Never }), withTiming(0, t));
    } else {
      x.value = withTiming(-width * dir, t, (done) => {
        if (done) shown.value = 0;
      });
    }
  }, [active, direction, shown, x, width]);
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
/**
 * La pagina finale (momento con la CTA) entra scorrendo come un passo, con la stessa curva del cambio passo
 * (Tiziano 16/12/2026, come la pagina «Ci fa piacere» di Airbnb): da destra, mentre il passo esce a sinistra
 * da sé (`stageExiting`: con la pagina finale il palco non rende più il passo);
 * dentro, solo icona e titolo in cascata leggera (`Moment enter="light"`).
 */
const momentPageIn = (values: { targetWidth: number }) => {
  'worklet';
  return {
    initialValues: { transform: [{ translateX: values.targetWidth }] },
    animations: { transform: [{ translateX: withTiming(0, STEP_TIMING) }] },
  };
};
/** «Rieccoti» se ne va in dissolvenza e sotto c'è già il passo. */
const momentPageOut = FadeOut.duration(200).reduceMotion(ReduceMotion.Never);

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
  // CTA del momento a tutta pagina: dopo il tocco gira finché la sessione si apre (o il momento se ne va).
  const [momentPressed, setMomentPressed] = useState(false);
  useEffect(() => {
    if (!moment?.cta) setMomentPressed(false);
  }, [moment]);

  const line = progress;
  // Linea di avanzamento: una sola per tutto il percorso, non si azzera mai.
  const fill = useSharedValue(line ?? 0);
  useEffect(() => {
    fill.value = withTiming(line ?? 0, FLOW_BAR);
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
  const restBottom = Math.max(insets.bottom, 16);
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
        drag.value = withDelay(STEP_SLIDE_MS + 60, withTiming(0, { duration: 0, reduceMotion: ReduceMotion.Never }));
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
  const topH = bare ? 0 : BAR_H;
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
              {/* Freccia nuda anche sopra la copertina («È la tua autoscuola?»): lì la copertina sfuma in bianco in alto. */}
              <BackArrow
                onPress={() => {
                  if (!loading) back();
                }}
                testID="flow-back"
              />
            </Animated.View>
            {chrome?.onClose || onClose ? (
              <Animated.View style={chromeStyle} pointerEvents={inMoment ? 'none' : 'auto'}>
                <CloseX onPress={() => (getChrome()?.onClose ?? onClose)?.()} testID="flow-close" />
              </Animated.View>
            ) : null}
          </View>
        )}
        {/* Filo sottile sotto la barra, solo a contenuto scorso (mai a riposo). */}
        {bare ? null : <Animated.View style={[s.edge, edgeStyle]} />}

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
              {moment?.cta ? null : moment ? (
                <Animated.View key="moment" entering={entering} exiting={exiting} style={s.layer}>
                  {momentStage ? (
                    <Pressable style={{ height: momentH }} onPress={skipMoment} accessibilityRole="button" testID="flow-moment">
                      {momentStage(moment)}
                    </Pressable>
                  ) : (
                    <Pressable style={{ height: momentH }} onPress={skipMoment} accessibilityRole="button" testID="flow-moment">
                      {/* Modello unico del momento v2 (§3.4, `MomentBody`): icona 170, titolo 25/600, logo accanto al nome, riga 14 grigia. */}
                      <MomentBody
                        art={moment.art ?? momentArt}
                        title={moment.title}
                        school={moment.school}
                        line={moment.subtitle}
                        style={s.moment}
                      />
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

        {/* Guscio, parte bassa: barra di avanzamento come filo, poi la CTA, che resta al suo posto. */}
        <Animated.View
          style={[s.foot, Platform.OS === 'ios' && liftStyle]}
          onLayout={(e) => setBottomH(e.nativeEvent.layout.height)}
        >
          {progress !== null ? (
            <View style={s.track}>
              <Animated.View style={[s.fill, fillStyle]} />
            </View>
          ) : (
            <View style={s.footLine} />
          )}
          <Animated.View
            style={[s.bottom, { paddingBottom: restBottom }, chromeStyle]}
            pointerEvents={inMoment ? 'none' : 'auto'}
          >
            <Button
              label={chrome?.cta ?? 'Continua'}
              variant={chrome?.ctaBrand ? 'brand' : 'primary'}
              onPress={() => getChrome()?.onCta()}
              busy={loading}
              disabled={Boolean(chrome?.ctaDisabled) || loading || !chrome}
              testID="flow-cta"
            />
            {chrome?.below}
          </Animated.View>
        </Animated.View>

        {/* Il momento a tutta pagina con la sua CTA: «Eccoti, Sara!» a fine percorso, «Rieccoti» al rientro. */}
        {moment?.cta ? (
          <Animated.View entering={momentPageIn} exiting={momentPageOut} style={s.momentPage}>
            <Moment
              enter="light"
              art={moment.art ?? momentArt}
              title={moment.title}
              school={moment.school}
              line={moment.subtitle}
              cta={{
                label: moment.cta.label,
                busy: momentPressed,
                onPress: () => {
                  if (momentPressed) return;
                  setMomentPressed(true);
                  moment.cta?.onPress();
                },
                testID: 'flow-moment-cta',
              }}
              confetti={moment.confetti}
              testID="flow-moment-page"
            />
          </Animated.View>
        ) : null}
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
  ctaBrand,
}: {
  /**
   * Un elemento sopra il titolo. I passi v2 non hanno icone 3D (design system
   * §1.6: il 3D sta nei momenti a tutta pagina): resta per un logo o un volto.
   */
  hero?: React.ReactNode;
  title: string;
  subtitle?: string;
  children?: React.ReactNode;
  /** Predefinito: va al passo dopo. */
  onCta?: () => void;
  error?: string | null;
  /** Quando cambia lo scroll porta il fondo in vista; `'top'` riporta in cima. */
  revealKey?: unknown;
} & Partial<Pick<FlowChrome, 'cta' | 'ctaDisabled' | 'loading' | 'onClose' | 'below' | 'belowKey' | 'ctaBrand'>>) {
  useFlowChrome({ cta, ctaDisabled, loading, onCta, onClose, below, belowKey, ctaBrand });

  const scrollRef = useRef<ScrollView>(null);
  // «C'è altro sotto»: vale per ogni passo lungo (riepilogo, patenti, settimana).
  const more = useScrollMore();
  const active = useContext(FlowActive);
  const bare = useContext(FlowBare);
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
        contentContainerStyle={[s.content, bare && s.contentBare, { paddingBottom: 24 }]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        testID="flow-step"
        {...more.scrollProps}
        onScroll={onScroll}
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
  root: { flex: 1, backgroundColor: V2.bg },
  flex: { flex: 1 },
  holder: { position: 'absolute', top: 0, left: 0, width: 1, height: 1, opacity: 0 },
  // Sopra il contenuto: nei passi a tutta altezza l'immagine ci passa sotto.
  bar: {
    height: BAR_H,
    paddingHorizontal: V2_HEADER_INSET,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    zIndex: 2,
  },
  // Filo sotto la barra, visibile solo a contenuto scorso (come la testata dei fogli v2).
  edge: { height: StyleSheet.hairlineWidth, backgroundColor: V2.line, zIndex: 2 },
  // Piede: la barra di avanzamento È il suo filo superiore (Airbnb «Diventa host»).
  foot: { backgroundColor: V2.bg },
  track: { height: PROGRESS_H, backgroundColor: V2.lineStrong, overflow: 'hidden' },
  fill: { height: PROGRESS_H, width: '100%', backgroundColor: V2.ink, transformOrigin: 'left' },
  footLine: { height: StyleSheet.hairlineWidth, backgroundColor: V2.line },
  stage: { flex: 1, overflow: 'hidden' },
  layer: { ...StyleSheet.absoluteFillObject },
  content: { paddingHorizontal: V2_GUTTER, paddingTop: ab(8) },
  contentBare: { paddingTop: BARE_TOP },
  hero: { marginBottom: ab(16), alignSelf: 'flex-start' },
  // Passi come quelli della recensione di Airbnb (piano 011): titolo 26/31, riga grigia 17/25.
  title: { ...V2_TYPE.title, ...V2_STEP_TITLE },
  subtitle: { ...V2_TYPE.callout, ...V2_STEP_SUBTITLE, marginTop: ab(8) },
  body: { marginTop: ab(24), gap: ab(16) },
  error: { ...V2_TYPE.meta, color: V2.danger, marginTop: ab(16) },
  moment: { paddingBottom: ab(60) },
  momentPage: { ...StyleSheet.absoluteFillObject, zIndex: 20, backgroundColor: V2.bg },
  bottom: { paddingHorizontal: V2_GUTTER, paddingTop: ab(16), gap: ab(4) },
});
