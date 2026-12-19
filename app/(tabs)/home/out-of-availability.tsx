import React, { memo, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, FadeIn, ReduceMotion, runOnJS, useAnimatedStyle, withTiming } from 'react-native-reanimated';
import { useRouter } from 'expo-router';

import { outOfAvailStore } from '../../../src/stores/outOfAvailStore';
import { regloApi } from '../../../src/services/regloApi';
import type { OutOfAvailabilityAppointment } from '../../../src/types/regloApi';
import { groupOutOfAvailability, type OobGroup } from '../../../src/utils/outOfAvailability';
import { Button, FormSheet, PressableScale, useCollapse, type Collapse } from '../../../src/components/v2';
import { V2, V2_PRESS_SCALE, V2_TYPE, ab } from '../../../src/theme/v2';
import * as Haptics from '../../../src/utils/haptics';

const pad2 = (n: number) => String(n).padStart(2, '0');
const fmtDay = (iso: string) => new Date(iso).toLocaleDateString('it-IT', { weekday: 'short', day: '2-digit', month: 'short' });
const fmtTime = (iso: string) => { const d = new Date(iso); return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`; };

const scopeLabel = (scope: ('instructor' | 'vehicle')[]) =>
  scope.length > 1 ? 'Entrambi' : scope.includes('instructor') ? 'Istruttore' : 'Veicolo';

/** Piano 022 D: la riga risolta si chiude in 260 ms (stessa corsa delle notifiche), curva morbida senza rimbalzo. */
const CLOSE = { duration: 260, easing: Easing.inOut(Easing.quad), reduceMotion: ReduceMotion.Never } as const;

type Pending = { key: string; action: 'cancel' | 'approve' } | null;

/**
 * Guide fuori disponibilità — v2 (piano 006, rifatto nel piano 022 D): form sheet v2, niente card. Un blocco per
 * guida (o guida di gruppo) separato da un filo, come i blocchi lunghi di Airbnb (§2.6): nome 16/600, giorno e
 * ora 16 nero, righe grigie 14; «Cancella» grigia piena e «Mantieni» nera, alte 40, raggio 12.
 *
 * Piano 022 D: a scelta fatta (risposta del server, niente optimistic) il blocco si chiude sul thread UI
 * (altezza e opacità a zero, il filo che lo separa se ne va con lui) e solo a spazio chiuso esce dai dati: gli
 * altri salgono insieme, senza salti né rimontaggi. Con l'ultimo il foglio si chiude da sé.
 */
export default function OutOfAvailabilityScreen() {
  const router = useRouter();
  const data = useSyncExternalStore(outOfAvailStore.subscribe, outOfAvailStore.get);

  const [items, setItems] = useState<OutOfAvailabilityAppointment[]>(data?.appointments ?? []);
  // A group lesson's participants are ONE entry, not N separate guide.
  const groups = useMemo(() => groupOutOfAvailability(items), [items]);
  // Track BOTH the group and which action is running, so the dots show on the
  // exact button the user pressed (not the sibling).
  const [pending, setPending] = useState<Pending>(null);
  // Il blocco che si sta chiudendo (risolto): resta nei dati finché lo spazio non è chiuso.
  const [closing, setClosing] = useState<string | null>(null);
  // Le corse dei blocchi, per spegnere il filo del secondo quando si chiude il primo.
  const collapses = useRef(new Map<string, Collapse>());

  useEffect(() => {
    if (data) setItems(data.appointments);
  }, [data]);

  if (!data) return <View style={s.empty} />;

  const remove = (group: OobGroup) => {
    const gone = new Set(group.ids);
    const next = items.filter((a) => !gone.has(a.id));
    setClosing(null);
    setItems(next);
    if (next.length === 0) router.back();
  };

  const runAction = async (group: OobGroup, action: 'cancel' | 'approve') => {
    if (pending || closing) return;
    setPending({ key: group.key, action });
    try {
      if (action === 'cancel' && group.isGroupLesson && group.groupLessonId) {
        // Cancel the whole group lesson in one shot (cancels every seat).
        await regloApi.cancelGroupLesson(group.groupLessonId);
      } else {
        // Apply to every seat (single lesson, or "Mantieni" on a group).
        for (const id of group.ids) {
          if (action === 'cancel') await regloApi.cancelAppointment(id);
          else await regloApi.approveAvailabilityOverride(id);
        }
      }
      data.onChanged();
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
      // L'ultimo blocco non si chiude: si chiude il foglio, con dentro com'era.
      if (groups.length === 1) {
        router.back();
        return;
      }
      setClosing(group.key);
      const c = collapses.current.get(group.key);
      if (!c) {
        remove(group);
        return;
      }
      c.p.value = withTiming(1, CLOSE, (done) => {
        if (done) runOnJS(remove)(group);
      });
    } catch (err) {
      Alert.alert('Errore', err instanceof Error ? err.message : "Errore durante l'operazione.");
    } finally {
      setPending(null);
    }
  };

  return (
    <FormSheet title="Guide fuori disponibilità" testID="out-of-availability-sheet">
      {groups.length === 0 ? (
        <Animated.Text entering={FadeIn.duration(200).reduceMotion(ReduceMotion.Never)} style={s.none}>
          Nessuna guida fuori disponibilità.
        </Animated.Text>
      ) : (
        <View>
          {groups.map((group, index) => (
            <Block
              key={group.key}
              group={group}
              first={index === 0}
              // Il filo del secondo blocco si spegne mentre si chiude il primo (lui non ne ha).
              lineFade={index === 1 && closing === groups[0].key ? collapses.current.get(groups[0].key) ?? null : null}
              register={collapses.current}
              pending={pending}
              locked={pending !== null || closing !== null}
              onOpenGroupLesson={data.onOpenGroupLesson}
              onAction={runAction}
            />
          ))}
        </View>
      )}
    </FormSheet>
  );
}

const Block = memo(function Block({
  group,
  first,
  lineFade,
  register,
  pending,
  locked,
  onOpenGroupLesson,
  onAction,
}: {
  group: OobGroup;
  first: boolean;
  lineFade: Collapse | null;
  register: Map<string, Collapse>;
  pending: Pending;
  locked: boolean;
  onOpenGroupLesson?: (groupLessonId: string) => void;
  onAction: (group: OobGroup, action: 'cancel' | 'approve') => void;
}) {
  const { collapse, style, onLayout } = useCollapse(0);
  register.set(group.key, collapse);
  useEffect(() => () => void register.delete(group.key), [register, group.key]);
  const fade = lineFade?.p;
  const lineStyle = useAnimatedStyle(() => ({ opacity: fade ? 1 - fade.value : 1 }));

  const apt = group.rep;
  const rowPending = pending?.key === group.key;
  const isGroup = group.isGroupLesson;
  const canOpen = isGroup && !!group.groupLessonId && !!onOpenGroupLesson;
  const meta = [apt.instructorName, apt.vehicleName].filter(Boolean).join(' · ');
  const body = (
    <>
      <Text style={s.name} numberOfLines={1}>
        {isGroup ? `Guida di gruppo · ${group.count} alliev${group.count === 1 ? 'o' : 'i'}` : apt.studentName}
      </Text>
      <Text style={s.time}>{fmtDay(apt.startsAt)} {'·'} {fmtTime(apt.startsAt)} – {fmtTime(apt.endsAt)}</Text>
      {meta ? <Text style={s.meta} numberOfLines={1}>{meta}</Text> : null}
      <Text style={s.meta}>Fuori disponibilità: {scopeLabel(apt.outOfAvailabilityFor).toLowerCase()}</Text>
    </>
  );
  return (
    <Animated.View style={style} onLayout={onLayout}>
      {/* Il filo sta in testa al blocco (tranne il primo): si chiude insieme al blocco che separa. */}
      {first ? null : <Animated.View style={[s.line, lineStyle]} />}
      <View style={s.block}>
        {canOpen ? (
          <PressableScale
            scale={V2_PRESS_SCALE.card}
            onPress={() => { if (!locked && group.groupLessonId) onOpenGroupLesson?.(group.groupLessonId); }}
            accessibilityRole="button"
            accessibilityLabel="Apri guida di gruppo"
          >
            {body}
          </PressableScale>
        ) : body}
        <View style={s.actions}>
          <Button
            label="Cancella"
            variant="secondary"
            size="medium"
            style={s.action}
            busy={rowPending && pending?.action === 'cancel'}
            disabled={locked}
            onPress={() => onAction(group, 'cancel')}
          />
          <Button
            label="Mantieni"
            size="medium"
            style={s.action}
            busy={rowPending && pending?.action === 'approve'}
            disabled={locked}
            onPress={() => onAction(group, 'approve')}
          />
        </View>
      </View>
    </Animated.View>
  );
});

const s = StyleSheet.create({
  empty: { backgroundColor: '#FFFFFF', height: 1 },
  none: { ...V2_TYPE.callout, textAlign: 'center', paddingVertical: ab(40) },
  // Blocchi lunghi di Airbnb: filo 1 #EBEBEB fra un blocco e l'altro, aria sopra e sotto.
  block: { paddingVertical: ab(20) },
  line: { height: StyleSheet.hairlineWidth, backgroundColor: V2.line },
  name: { ...V2_TYPE.rowTitle },
  time: { ...V2_TYPE.body, marginTop: ab(4) },
  meta: { ...V2_TYPE.meta, marginTop: ab(2) },
  actions: { flexDirection: 'row', gap: ab(12), marginTop: ab(16) },
  action: { flex: 1 },
});
