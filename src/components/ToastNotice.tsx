import React, { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  ReduceMotion,
  cancelAnimation,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, spacing } from '../theme';

export type ToastTone = 'success' | 'info' | 'danger';

type ToastNoticeProps = {
  message: string | null;
  tone?: ToastTone;
  durationMs?: number;
  onHide?: () => void;
};

type ToneConfig = { icon: keyof typeof Ionicons.glyphMap; accent: string };

// Bianco/nero, sobrio (Tiziano 28/10: la barretta verde che si svuotava era
// «orrenda»). Glifo monocromatico nero; rosso solo per l'errore. Il toast sta
// SOLO nelle schermate piene, in alto sotto la status bar: mai dentro un
// foglio, dove il risultato si vede sulla riga e gli errori li dice un Alert.
const toneConfig: Record<ToastTone, ToneConfig> = {
  success: { icon: 'checkmark', accent: '#111111' },
  info: { icon: 'information-circle-outline', accent: '#111111' },
  danger: { icon: 'alert-circle-outline', accent: colors.destructive }, // #C13515
};

const HIDDEN_Y = -160; // off-screen (upward) resting position
const DISMISS_THRESHOLD = -46; // drag up past this → dismiss

export const ToastNotice = ({
  message,
  tone = 'info',
  durationMs = 3600,
  onHide,
}: ToastNoticeProps) => {
  const insets = useSafeAreaInsets();
  const translateY = useSharedValue(HIDDEN_Y);
  const opacity = useSharedValue(0);
  const bar = useSharedValue(1); // 1 → 0: auto-dismiss countdown (not drawn)
  const liveId = useSharedValue(0); // guards stale animation callbacks

  const [visibleMessage, setVisibleMessage] = useState<string | null>(null);
  const [visibleTone, setVisibleTone] = useState<ToastTone>(tone);
  const idRef = useRef(0);

  const finishRemoval = useCallback(
    (id: number) => {
      if (id !== idRef.current) return; // a newer toast took over
      setVisibleMessage(null);
      onHide?.();
    },
    [onHide],
  );

  // Exit animation (slide up + fade), then unmount.
  const playExit = useCallback(
    (id: number) => {
      if (id !== idRef.current) return;
      opacity.value = withTiming(0, { duration: 160, reduceMotion: ReduceMotion.Never });
      translateY.value = withTiming(
        HIDDEN_Y,
        { duration: 200, easing: Easing.in(Easing.cubic), reduceMotion: ReduceMotion.Never },
        (finished) => {
          if (finished) runOnJS(finishRemoval)(id);
        },
      );
    },
    [finishRemoval, opacity, translateY],
  );

  useEffect(() => {
    if (!message) {
      if (visibleMessage) playExit(idRef.current);
      return;
    }

    const id = ++idRef.current;
    liveId.value = id;
    setVisibleMessage(message);
    setVisibleTone(tone);

    // Reset, then animate in.
    cancelAnimation(bar);
    translateY.value = HIDDEN_Y;
    opacity.value = 0;
    bar.value = 1;
    // Clean slide-in, no spring/overshoot (no bounce).
    translateY.value = withTiming(0, { duration: 220, easing: Easing.out(Easing.cubic), reduceMotion: ReduceMotion.Never });
    opacity.value = withTiming(1, { duration: 180, reduceMotion: ReduceMotion.Never });
    // The drain bar drives auto-dismiss: when it reaches 0, play the exit.
    bar.value = withTiming(0, { duration: durationMs, easing: Easing.linear, reduceMotion: ReduceMotion.Never }, (finished) => {
      if (finished && id === liveId.value) runOnJS(playExit)(id);
    });

    return () => {
      cancelAnimation(bar);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [message, tone, durationMs]);

  const pan = Gesture.Pan()
    .onBegin(() => {
      cancelAnimation(bar); // pause the countdown while dragging
    })
    .onUpdate((e) => {
      // Only follow upward drags; fade as it lifts.
      translateY.value = Math.min(0, e.translationY);
      opacity.value = Math.max(0, 1 + translateY.value / 120);
    })
    .onEnd(() => {
      const id = liveId.value;
      if (translateY.value < DISMISS_THRESHOLD) {
        opacity.value = withTiming(0, { duration: 180, reduceMotion: ReduceMotion.Never });
        translateY.value = withTiming(HIDDEN_Y, { duration: 220, reduceMotion: ReduceMotion.Never }, (finished) => {
          if (finished) runOnJS(finishRemoval)(id);
        });
      } else {
        // Settle back (no bounce) and resume the countdown over the remaining time.
        translateY.value = withTiming(0, { duration: 220, easing: Easing.out(Easing.cubic), reduceMotion: ReduceMotion.Never });
        opacity.value = withTiming(1, { duration: 160, reduceMotion: ReduceMotion.Never });
        bar.value = withTiming(0, { duration: bar.value * durationMs, easing: Easing.linear, reduceMotion: ReduceMotion.Never }, (finished) => {
          if (finished && id === liveId.value) runOnJS(playExit)(id);
        });
      }
    });

  const cardStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateY: translateY.value }],
  }));

  if (!visibleMessage) return null;

  const config = toneConfig[visibleTone];

  return (
    <View
      pointerEvents="box-none"
      style={[styles.wrapper, { top: spacing.sm + insets.top }]}
    >
      <GestureDetector gesture={pan}>
        <Animated.View style={[styles.toast, cardStyle]} accessibilityRole="alert" testID="toast-notice">
          <Ionicons name={config.icon} size={20} color={config.accent} />
          <Text style={styles.text} numberOfLines={2}>
            {visibleMessage}
          </Text>
        </Animated.View>
      </GestureDetector>
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    left: spacing.md,
    right: spacing.md,
    zIndex: 50,
    alignItems: 'center',
  },
  toast: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    paddingVertical: 14,
    paddingHorizontal: 18,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    maxWidth: 440,
    width: '100%',
    // Ombra morbida e diffusa + filo sottile: sopra un foglio bianco il
    // toast (bianco anche lui) resta staccato dal fondo.
    boxShadow: '0 0 0 0.5px rgba(17,17,17,0.10), 0 14px 30px -8px rgba(0,0,0,0.22), 0 4px 10px -4px rgba(0,0,0,0.10)',
    elevation: 8,
  },
  text: {
    flex: 1,
    fontSize: 15,
    fontWeight: '500',
    color: '#111111',
    lineHeight: 20,
    letterSpacing: -0.1,
  },
});
