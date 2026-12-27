import React, { memo, useEffect, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  cancelAnimation,
  runOnJS,
  useAnimatedReaction,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  type SharedValue,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import type { TimelinePath } from '../../types/regloApi';
import { V2, V2_GUTTER, ab } from '../../theme/v2';
import { timelineRowText } from '../../utils/timelineText';
import {
  TIMELINE_COL,
  TIMELINE_DASH,
  TIMELINE_ROW_H,
  TIMELINE_SPINE,
  TimelineRowView,
  buildTimelineRows,
  centerOf,
  type TimelineRow,
} from './Timeline';

/**
 * Ruota «Il tuo percorso» della Home (piano allievi/005, fase 8; anteprima approvata da Tiziano il 27/12/2026).
 * Un pezzo del foglio staccato e appoggiato sulla Home: le STESSE righe (`TimelineRowView`), senza mesi e senza
 * cornice. La tappa corrente al centro, la prima e la dopo un po' più piccole e sfumate nel bianco.
 * - Trascinamento verticale solo dentro l'area (altezza fissa), a scatti di una tappa, tutto sul thread UI.
 * - Ai bordi (prima o ultima tappa, verso fuori) il gesto non parte e scorre la Home.
 * - Il tocco apre il foglio del percorso (invariato).
 * Il filo lo disegna la ruota sotto le righe (le righe scalano: i loro pezzi di filo non combacerebbero più).
 */

export const WHEEL_H = ab(168);
const ROW_H = TIMELINE_ROW_H;
const PITCH = TIMELINE_ROW_H;
const C = WHEEL_H / 2;
// Tiziano 27/12: la card corrente protagonista; le vicine più piccole (scala) ma con LO STESSO spazio fra le card del
// foglio (mai attaccate né infilate sotto), solo un accenno dentro una dissolvenza ben visibile sopra e sotto.
const SIDE = 0.84;
const FADE = ab(44);
const SPINE_X = V2_GUTTER + TIMELINE_COL / 2 - 0.75;
const DASHES = Math.ceil((WHEEL_H * 3) / 6);
const SPRING = { damping: 28, stiffness: 280, mass: 1 };

/** Quota (dentro la ruota) del bordo alto della riga `i` quando la ruota sta su `pos`, e la sua scala. */
function place(i: number, pos: number) {
  'worklet';
  const d = i - pos;
  const k = Math.min(Math.abs(d), 1);
  const scale = 1 - (1 - SIDE) * k;
  // Accorcia la distanza solo di quanto si è rimpicciolita la vicina: lo spazio fra i bordi delle card resta quello del foglio.
  const y = C - ROW_H / 2 + d * PITCH - Math.sign(d) * k * ROW_H * (1 - SIDE) * 0.5;
  return { y, scale };
}

/** Quota del tondo/pallino della riga `i` (la scala parte dal centro della riga). */
function markerY(i: number, pos: number, c: number) {
  'worklet';
  const p = place(i, pos);
  return p.y + ROW_H / 2 + (c - ROW_H / 2) * p.scale;
}

const WheelRow = memo(function WheelRow({
  row,
  index,
  pos,
  licenseLabel,
}: {
  row: TimelineRow;
  index: number;
  pos: SharedValue<number>;
  licenseLabel: string;
}) {
  const style = useAnimatedStyle(() => {
    const a = Math.abs(index - pos.value);
    const p = place(index, pos.value);
    return {
      opacity: a <= 1 ? 1 - 0.45 * a : Math.max(0, 0.55 - (a - 1) * 0.55),
      // La corrente sta sopra le vicine (che le passano un filo sotto).
      zIndex: Math.round(100 - a * 10),
      transform: [{ translateY: p.y }, { scale: p.scale }],
    };
  });
  return (
    <Animated.View style={[s.row, style]} pointerEvents="none">
      <TimelineRowView row={row} licenseLabel={licenseLabel} />
    </Animated.View>
  );
});

function Spine({ pos, first, next, last }: { pos: SharedValue<number>; first: [number, number]; next: [number, number] | null; last: [number, number] }) {
  const solid = useAnimatedStyle(() => {
    const top = markerY(first[0], pos.value, first[1]);
    const bottom = next ? markerY(next[0], pos.value, next[1]) : markerY(last[0], pos.value, last[1]);
    const t = Math.max(top, -2);
    return { top: t, height: Math.max(0, Math.min(bottom, WHEEL_H + 2) - t) };
  });
  const dash = useAnimatedStyle(() => {
    if (!next) return { top: 0, height: 0 };
    const top = markerY(next[0], pos.value, next[1]);
    const bottom = markerY(last[0], pos.value, last[1]);
    return { top, height: Math.max(0, Math.min(bottom, WHEEL_H + 2) - top) };
  });
  return (
    <>
      <Animated.View style={[s.solid, solid]} pointerEvents="none" />
      {next ? (
        <Animated.View style={[s.dashWrap, dash]} pointerEvents="none">
          {Array.from({ length: DASHES }, (_, i) => (
            <View key={i} style={s.dash} />
          ))}
        </Animated.View>
      ) : null}
    </>
  );
}

const haptic = () => {
  Haptics.selectionAsync().catch(() => undefined);
};

export const TimelineWheel = memo(function TimelineWheel({
  path,
  now,
  onOpenSheet,
}: {
  path: TimelinePath;
  now: string;
  onOpenSheet: () => void;
}) {
  // Le righe senza i loro pezzi di filo (lo disegna `Spine`); oggetti stabili per il memo delle righe.
  const items = useMemo(
    () =>
      buildTimelineRows(path.items, now, { months: false })
        .filter((r): r is Extract<TimelineRow, { type: 'item' }> => r.type === 'item')
        .map((r) => ({ ...r, above: 'none' as const, below: 'none' as const })),
    [path.items, now],
  );
  const nextIdx = items.findIndex((r) => r.item.state === 'next');
  const firstTodo = items.findIndex((r) => r.item.state !== 'done');
  // La tappa corrente: la prossima; in attesa (nessuna «prossima») l'ultima fatta; patentato l'ultima.
  const start = nextIdx >= 0 ? nextIdx : firstTodo > 0 ? firstTodo - 1 : firstTodo === 0 ? 0 : items.length - 1;
  const max = items.length - 1;

  const pos = useSharedValue(start);
  // Dati nuovi (tappa cambiata): la ruota si rimette sulla corrente senza corsa.
  useEffect(() => {
    cancelAnimation(pos);
    pos.value = start;
  }, [start, max, pos]);

  useAnimatedReaction(
    () => Math.round(pos.value),
    (cur, prev) => {
      if (prev !== null && cur !== prev) runOnJS(haptic)();
    },
  );

  const x0 = useSharedValue(0);
  const y0 = useSharedValue(0);
  const base = useSharedValue(0);
  const t0 = useSharedValue(0);
  const gesture = useMemo(() => {
    const pan = Gesture.Pan()
      .manualActivation(true)
      .onTouchesDown((e) => {
        const t = e.allTouches[0];
        if (!t) return;
        x0.value = t.absoluteX;
        y0.value = t.absoluteY;
      })
      .onTouchesMove((e, m) => {
        const t = e.allTouches[0];
        if (!t) return;
        const dx = t.absoluteX - x0.value;
        const dy = t.absoluteY - y0.value;
        if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
        if (Math.abs(dx) > Math.abs(dy)) {
          m.fail();
          return;
        }
        // Dito in giù = tappe di prima. Già sulla prima (o sull'ultima andando avanti): scorre la Home.
        const back = dy > 0;
        if ((back && pos.value <= 0.01) || (!back && pos.value >= max - 0.01)) {
          m.fail();
          return;
        }
        m.activate();
      })
      .onStart((e) => {
        cancelAnimation(pos);
        base.value = pos.value;
        t0.value = e.translationY;
      })
      .onUpdate((e) => {
        let o = base.value - (e.translationY - t0.value) / PITCH;
        if (o < 0) o *= 0.3;
        if (o > max) o = max + (o - max) * 0.3;
        pos.value = o;
      })
      .onEnd((e) => {
        const v = -e.velocityY / PITCH;
        const from = Math.round(base.value);
        const proj = Math.round(pos.value + v * 0.16);
        const target = Math.max(0, Math.min(max, Math.max(from - 2, Math.min(from + 2, proj))));
        pos.value = withSpring(target, { ...SPRING, velocity: v });
      });
    const tap = Gesture.Tap()
      .maxDistance(10)
      .onEnd((_e, ok) => {
        if (ok) runOnJS(onOpenSheet)();
      });
    return Gesture.Exclusive(pan, tap);
  }, [max, onOpenSheet, pos, x0, y0, base, t0]);

  if (items.length === 0) return null;
  const cur = items[Math.max(0, Math.min(max, start))];
  const label = cur ? timelineRowText(cur.item, path.label).title : '';
  const mk = (i: number): [number, number] => [i, centerOf(items[i].marker)];

  return (
    <GestureDetector gesture={gesture}>
      <View
        style={s.wheel}
        accessible
        accessibilityRole="button"
        accessibilityLabel={`Il tuo percorso, ${label}. Apri tutte le tappe`}
        testID="home-timeline-wheel"
      >
        <Spine pos={pos} first={mk(0)} next={nextIdx >= 0 && nextIdx < max ? mk(nextIdx) : null} last={mk(max)} />
        {items.map((r, i) => (
          <WheelRow key={r.key} row={r} index={i} pos={pos} licenseLabel={path.label} />
        ))}
        <LinearGradient colors={[V2.bg, 'rgba(255,255,255,0)']} style={[s.fade, s.fadeTop]} pointerEvents="none" />
        <LinearGradient colors={['rgba(255,255,255,0)', V2.bg]} style={[s.fade, s.fadeBottom]} pointerEvents="none" />
      </View>
    </GestureDetector>
  );
});

const s = StyleSheet.create({
  wheel: { height: WHEEL_H, overflow: 'hidden' },
  row: {
    position: 'absolute',
    left: V2_GUTTER,
    right: V2_GUTTER,
    top: 0,
    height: ROW_H,
    // La scala parte dal tondo: resta sul filo.
    transformOrigin: [TIMELINE_COL / 2, ROW_H / 2, 0],
  },
  solid: { position: 'absolute', left: SPINE_X, width: 1.5, backgroundColor: TIMELINE_SPINE },
  dashWrap: { position: 'absolute', left: SPINE_X, width: 1.5, overflow: 'hidden', gap: 3 },
  dash: { width: 1.5, height: 3, backgroundColor: TIMELINE_DASH },
  // Sopra le righe (che hanno uno zIndex): sennò la ruota si tronca di netto invece di sfumare nel bianco.
  fade: { position: 'absolute', left: 0, right: 0, height: FADE, zIndex: 1000 },
  fadeTop: { top: 0 },
  fadeBottom: { bottom: 0 },
});
