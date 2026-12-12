import React, { useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  Extrapolation,
  interpolate,
  runOnJS,
  useAnimatedRef,
  useAnimatedStyle,
  useScrollViewOffset,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import { V2, V2_GUTTER, V2_MOTION, V2_RADIUS, V2_SHADOW, V2_TYPE } from '../../../theme/v2';
import { Bone, Button, Card, IconButton, SkeletonPulse } from '../../../components/v2';
import { RouteArt } from './RouteArt';
import { CardText } from './LessonCard';
import { DEMO_META, DemoLessonExtra, extraKey, fetchExtra, lessonById, localStore, useLocal, withLocal } from './data';
import { hiddenId, useZoomGeometry, zoomCards, zoomOrigin } from './zoom';

const clamp = Extrapolation.CLAMP;
/** Oltre questa distanza (o con uno slancio) il trascinamento chiude. */
const DISMISS_DIST = 110;
const DISMISS_VELOCITY = 700;

/**
 * Dettaglio della guida che nasce dalla card (zoom, design system v2).
 *
 * `p` va da 0 (rettangolo della card) a 1 (tutto schermo) sul thread UI:
 * posizione, misura e raggio del contenitore, altezza della copertina e scala
 * dell'illustrazione. Il testo della card sfuma via nella prima metà, il
 * contenuto del dettaglio arriva nella seconda. Si chiude con la X o
 * trascinando giù (dall'inizio dello scroll) o verso destra: il dettaglio
 * segue il dito rimpicciolendo, e lasciato oltre la soglia rientra nella card.
 */
export function UiV2DetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const local = useLocal();
  const base = lessonById(id);
  const lesson = base ? withLocal(base, local) : undefined;
  const { W, H, cardW, imgH, heroH } = useZoomGeometry();
  const start = useMemo(() => zoomOrigin.get() ?? { x: V2_GUTTER, y: H * 0.3, w: cardW, h: imgH + 80 }, [H, cardW, imgH]);
  // Rettangolo della card: quello del tocco, rimisurato alla chiusura.
  const ox = useSharedValue(start.x);
  const oy = useSharedValue(start.y);
  const ow = useSharedValue(start.w);
  const oh = useSharedValue(start.h);
  const fade = useSharedValue(1);

  const p = useSharedValue(0);
  const dx = useSharedValue(0);
  const dy = useSharedValue(0);
  // Offset letto dalla vista nativa (il gestore `onScroll` non arriva quando lo
  // ScrollView sta dentro il gesto `Native` di Gesture Handler).
  const scrollRef = useAnimatedRef<Animated.ScrollView>();
  const scrollY = useScrollViewOffset(scrollRef);
  const dragBase = useSharedValue(0);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    hiddenId.value = id ?? '';
    p.value = withTiming(1, V2_MOTION.zoomOpen, (done) => {
      if (done) runOnJS(setOpen)(true);
    });
    // La card in lista riappare solo quando il dettaglio non c'è più: se
    // riapparisse prima, per qualche frame si vedrebbero due testi.
    return () => {
      hiddenId.value = '';
    };
  }, [id, p]);

  const finish = () => router.back();
  const close = () => {
    setOpen(false);
    zoomCards.measure(id ?? '', (r) => {
      if (!r || r.y > H || r.y + r.h < 0) {
        // La card non è più in vista (spostata a un altro giorno): dissolvenza.
        fade.value = withTiming(0, V2_MOTION.fade, (done) => {
          if (done) runOnJS(finish)();
        });
        return;
      }
      ox.value = r.x;
      oy.value = r.y;
      ow.value = r.w;
      oh.value = r.h;
      dx.value = withTiming(0, V2_MOTION.zoomClose);
      dy.value = withTiming(0, V2_MOTION.zoomClose);
      p.value = withTiming(0, V2_MOTION.zoomClose, (done) => {
        if (done) runOnJS(finish)();
      });
    });
  };

  // ─── Geometria animata ─────────────────────────────────────────────────────
  const frame = useAnimatedStyle(() => {
    const dist = Math.max(dx.value, dy.value, 0);
    const shrink = interpolate(dist, [0, 320], [1, 0.8], clamp);
    return {
      opacity: fade.value,
      left: interpolate(p.value, [0, 1], [ox.value, 0]),
      top: interpolate(p.value, [0, 1], [oy.value, 0]),
      width: interpolate(p.value, [0, 1], [ow.value, W]),
      height: interpolate(p.value, [0, 1], [oh.value, H]),
      borderRadius: Math.max(interpolate(p.value, [0, 1], [V2_RADIUS, 0]), interpolate(dist, [0, 60], [0, 28], clamp)),
      transform: [{ translateX: dx.value * 0.55 }, { translateY: dy.value * 0.55 }, { scale: shrink }],
    };
  });
  // La card in lista è già bianca (mappa in alto, testo dentro): il riquadro
  // parte bianco e i suoi angoli li ritaglia `frame`. L'ombra della card
  // resta sotto il riquadro all'inizio e si spegne mentre si allarga.
  const frameShadow = useAnimatedStyle(() => ({
    opacity: fade.value * interpolate(p.value, [0, 0.5], [1, 0], clamp),
    left: interpolate(p.value, [0, 1], [ox.value, 0]),
    top: interpolate(p.value, [0, 1], [oy.value, 0]),
    width: interpolate(p.value, [0, 1], [ow.value, W]),
    height: interpolate(p.value, [0, 1], [oh.value, H]),
  }));
  const hero = useAnimatedStyle(() => ({
    height: interpolate(p.value, [0, 1], [imgH, heroH]),
  }));
  const art = useAnimatedStyle(() => {
    const w = interpolate(p.value, [0, 1], [ow.value, W]);
    const h = interpolate(p.value, [0, 1], [imgH, heroH]);
    return {
      left: (w - W) / 2,
      top: (h - heroH) / 2,
      transform: [{ scale: w / W }],
    };
  });
  const cardText = useAnimatedStyle(() => ({ opacity: interpolate(p.value, [0, 0.35], [1, 0], clamp) }));
  const body = useAnimatedStyle(() => ({ opacity: interpolate(p.value, [0.45, 1], [0, 1], clamp) }));
  const chrome = useAnimatedStyle(() => ({ opacity: interpolate(p.value, [0.6, 1], [0, 1], clamp) }));
  // Scorrendo, quando la copertina passa sotto la barra di stato compare una
  // fascia bianca con la linea sottile (come una barra nativa): il testo non
  // finisce mai sotto l'orologio.
  const statusBar = useAnimatedStyle(() => ({
    opacity: interpolate(scrollY.value, [heroH - insets.top - 64, heroH - insets.top - 24], [0, 1], clamp),
  }));
  const backdrop = useAnimatedStyle(() => ({
    opacity: fade.value * interpolate(p.value, [0, 1], [0, 1]) * interpolate(Math.max(dx.value, dy.value, 0), [0, 320], [1, 0.4], clamp),
  }));

  // ─── Gesti: scroll nativo + trascinamento per chiudere ───────────────────
  const native = Gesture.Native();
  const haptic = () => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
  const pan = Gesture.Pan()
    .enabled(open)
    .activeOffsetX(14)
    .activeOffsetY(14)
    .failOffsetX(-14)
    .simultaneousWithExternalGesture(native)
    .onStart(() => {
      dragBase.value = 0;
    })
    .onUpdate((e) => {
      const horizontal = e.translationX > Math.abs(e.translationY);
      if (horizontal) {
        dx.value = Math.max(0, e.translationX);
        return;
      }
      // In verticale si chiude solo dall'inizio dello scroll; se il contenuto
      // era scorso, il trascinamento conta da quando arriva in cima.
      if (scrollY.value > 0.5 && dy.value === 0) {
        dragBase.value = e.translationY;
        return;
      }
      dy.value = Math.max(0, e.translationY - dragBase.value);
    })
    .onEnd((e) => {
      const dist = Math.max(dx.value, dy.value);
      const v = Math.max(e.velocityX, dy.value > 0 ? e.velocityY : 0);
      if (dist > DISMISS_DIST || (dist > 30 && v > DISMISS_VELOCITY)) {
        runOnJS(haptic)();
        runOnJS(close)();
      } else {
        dx.value = withTiming(0, V2_MOTION.zoomClose);
        dy.value = withTiming(0, V2_MOTION.zoomClose);
      }
    });

  if (!lesson) return null;

  return (
    <View style={StyleSheet.absoluteFill}>
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, s.backdrop, backdrop]} />
      <Animated.View pointerEvents="none" style={[s.frameShadow, frameShadow]} />
      <GestureDetector gesture={pan}>
        <Animated.View style={[s.frame, frame]}>
          <GestureDetector gesture={native}>
            <Animated.ScrollView
              ref={scrollRef}
              scrollEventThrottle={16}
              scrollEnabled={open}
              bounces={false}
              showsVerticalScrollIndicator={false}
              contentContainerStyle={{ paddingBottom: insets.bottom + 32 }}
            >
              <Animated.View style={[s.hero, hero]}>
                <Animated.View style={[{ position: 'absolute', width: W, height: heroH }, art]}>
                  <RouteArt route={lesson.route} map={lesson.map} width={W} height={heroH} />
                </Animated.View>
              </Animated.View>
              <View style={{ width: W }}>
                <Animated.View pointerEvents="none" style={[s.cardText, { width: cardW }, cardText]}>
                  <CardText lesson={lesson} />
                </Animated.View>
                <Animated.View style={body}>
                  <DetailBody lessonId={lesson.id} onMove={() => router.push({ pathname: '/dev/ui-v2-sposta', params: { id: lesson.id } })} />
                </Animated.View>
              </View>
            </Animated.ScrollView>
          </GestureDetector>
          <Animated.View pointerEvents="none" style={[s.statusBar, { height: insets.top }, statusBar]} />
          <Animated.View style={[s.close, { top: insets.top + 8 }, chrome]}>
            <IconButton icon="close" onImage onPress={close} label="Chiudi" />
          </Animated.View>
        </Animated.View>
      </GestureDetector>
    </View>
  );
}

/**
 * Corpo del dettaglio. Ciò che la card sa (nome, ora, auto, luogo) c'è subito;
 * il resto arriva dalla cache o dal prefetch partito al tocco, e solo se manca
 * ancora si vede lo skeleton con la forma vera.
 */
function DetailBody({ lessonId, onMove }: { lessonId: string; onMove: () => void }) {
  const local = useLocal();
  const base = lessonById(lessonId)!;
  const lesson = withLocal(base, local);
  const extra = useQuery({ queryKey: extraKey(lessonId), queryFn: () => fetchExtra(lessonId), staleTime: 60_000, meta: DEMO_META });
  const dayLabel = lesson.day === 'oggi' ? 'Oggi' : 'Domani';

  return (
    <View style={s.body}>
      <Text style={s.title}>{lesson.student}</Text>
      <Text style={s.when}>
        {dayLabel} · {lesson.start}–{lesson.end}
      </Text>
      <Text style={s.meta}>
        {lesson.vehicle} · {lesson.place}
      </Text>

      {/* Una sola card protagonista: ciò che c'è da fare. */}
      {lesson.due ? (
        <Card style={s.hero2}>
          <Text style={s.heroLabel}>Da pagare</Text>
          <Text style={s.heroValue}>{lesson.due} €</Text>
          <Button label="Segna come pagata" onPress={() => localStore.markPaid(lessonId)} style={{ marginTop: 16 }} />
        </Card>
      ) : null}

      <View style={s.rows}>
        <Row label="Presenza" value="Presente" />
        {lesson.due ? null : <Row label="Pagamento" value="Pagata" />}
        <Row label="Durata" value="1 h" last />
      </View>

      <Text style={s.section}>Percorso dell'allievo</Text>
      {extra.data ? (
        <ExtraBlock extra={extra.data} />
      ) : (
        <SkeletonPulse>
          <Bone w={180} h={20} />
          <Bone w="100%" h={8} r={4} style={{ marginTop: 12 }} />
          <Bone w={220} h={15} style={{ marginTop: 12 }} />
          <View style={{ marginTop: 28, gap: 18 }}>
            {[0, 1].map((i) => (
              <View key={i} style={{ flexDirection: 'row', gap: 14 }}>
                <Bone w={44} h={17} />
                <Bone w={240} h={17} />
              </View>
            ))}
          </View>
        </SkeletonPulse>
      )}

      <Button label="Sposta la guida" variant="secondary" onPress={onMove} style={{ marginTop: 32 }} />
    </View>
  );
}

function ExtraBlock({ extra }: { extra: DemoLessonExtra }) {
  const pct = Math.min(1, extra.hoursDone / extra.hoursTotal);
  const done = `${Math.floor(extra.hoursDone)} h${extra.hoursDone % 1 ? ` ${Math.round((extra.hoursDone % 1) * 60)}` : ''}`;
  return (
    <FadeInView>
        <Text style={s.hours}>
          {done} <Text style={s.hoursOf}>di {extra.hoursTotal} h obbligatorie</Text>
        </Text>
        <View style={s.bar}>
          <View style={[s.barFill, { width: `${pct * 100}%` }]} />
        </View>
        <Text style={s.meta}>Ultima guida: {extra.lastLesson}</Text>
        {extra.notes.length ? (
          <View style={{ marginTop: 22 }}>
            {extra.notes.map((n, i) => (
              <View key={i} style={[s.note, i === extra.notes.length - 1 && { borderBottomWidth: 0 }]}>
                <Text style={s.noteAt}>{n.at}</Text>
                <Text style={s.noteText}>{n.text}</Text>
              </View>
            ))}
          </View>
        ) : null}
    </FadeInView>
  );
}

/** Dati arrivati: dissolvenza di 200 ms, nient'altro. */
function FadeInView({ children }: { children: React.ReactNode }) {
  const o = useSharedValue(0);
  useEffect(() => {
    o.value = withTiming(1, V2_MOTION.fade);
  }, [o]);
  const a = useAnimatedStyle(() => ({ opacity: o.value }));
  return <Animated.View style={a}>{children}</Animated.View>;
}

function Row({ label, value, last }: { label: string; value: string; last?: boolean }) {
  return (
    <View style={[s.row, last && { borderBottomWidth: 0 }]}>
      <Text style={s.rowLabel}>{label}</Text>
      <Text style={s.rowValue}>{value}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  backdrop: { backgroundColor: 'rgba(0,0,0,0.18)' },
  frame: { position: 'absolute', overflow: 'hidden', backgroundColor: V2.bg },
  frameShadow: { position: 'absolute', borderRadius: V2_RADIUS, backgroundColor: V2.bg, ...V2_SHADOW.card },
  hero: { overflow: 'hidden', backgroundColor: V2.fill },
  cardText: { position: 'absolute', top: 0, left: 0 },
  close: { position: 'absolute', right: 16 },
  statusBar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    backgroundColor: V2.bg,
    borderBottomWidth: 0.5,
    borderBottomColor: V2.line,
  },
  body: { paddingHorizontal: V2_GUTTER, paddingTop: 24 },
  title: { ...V2_TYPE.title },
  when: { ...V2_TYPE.body, marginTop: 6, fontVariant: ['tabular-nums'] },
  meta: { ...V2_TYPE.callout, marginTop: 4 },
  hero2: { marginTop: 24 },
  heroLabel: { ...V2_TYPE.footnote },
  heroValue: { fontSize: 34, fontWeight: '600', color: V2.ink, letterSpacing: -0.6, marginTop: 2, fontVariant: ['tabular-nums'] },
  rows: { marginTop: 20 },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    minHeight: 52,
    borderBottomWidth: 0.5,
    borderBottomColor: V2.line,
  },
  rowLabel: { ...V2_TYPE.body },
  rowValue: { ...V2_TYPE.body, color: V2.ink2 },
  section: { ...V2_TYPE.headline, marginTop: 32, marginBottom: 14 },
  hours: { fontSize: 22, fontWeight: '600', color: V2.ink, letterSpacing: -0.3 },
  hoursOf: { fontSize: 15, fontWeight: '400', color: V2.ink2, letterSpacing: 0 },
  bar: { height: 8, borderRadius: 4, backgroundColor: V2.fill, marginTop: 12, marginBottom: 12, overflow: 'hidden' },
  barFill: { height: 8, borderRadius: 4, backgroundColor: V2.lime },
  note: {
    flexDirection: 'row',
    gap: 14,
    paddingVertical: 14,
    borderBottomWidth: 0.5,
    borderBottomColor: V2.line,
  },
  noteAt: { ...V2_TYPE.callout, color: V2.ink3, width: 44, fontVariant: ['tabular-nums'] },
  noteText: { ...V2_TYPE.body, flex: 1, fontSize: 16 },
});
