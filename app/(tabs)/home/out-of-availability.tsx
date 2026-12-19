import React, { memo, useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, ReduceMotion, runOnJS, withDelay, withTiming } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';

import { oobDecideStore, outOfAvailStore } from '../../../src/stores/outOfAvailStore';
import { regloApi } from '../../../src/services/regloApi';
import type { OutOfAvailabilityAppointment } from '../../../src/types/regloApi';
import {
  groupOutOfAvailability,
  oobDayKey,
  oobDayLabel,
  oobReasonShort,
  oobTimeRange,
  type OobGroup,
} from '../../../src/utils/outOfAvailability';
import { Button, FormSheet, PressableScale, useCollapse, type Collapse } from '../../../src/components/v2';
import { OobFaces } from '../../../src/components/OobFaces';
import { V2, V2_STEP_TITLE, V2_TYPE, ab } from '../../../src/theme/v2';
import * as Haptics from '../../../src/utils/haptics';

/** La riga decisa si chiude in 260 ms (come la D del piano 022), curva morbida senza rimbalzo. */
const CLOSE = { duration: 260, easing: Easing.inOut(Easing.quad), reduceMotion: ReduceMotion.Never } as const;
/** «Mantieni tutte»: un giorno dopo l'altro, 60 ms fra uno e il successivo. */
const STAGGER = 60;

type Day = { key: string; label: string; groups: OobGroup[] };

/**
 * Guide fuori disponibilità — piano 023 L (proposta approvata da Tiziano il 19/12/2026, al posto della D del
 * piano 022). Come Airbnb: un titolo grande che dice quante sono, una riga che spiega, poi le guide raggruppate
 * per giorno in righe calme (volto, nome, orario e motivo a parole, istruttore quando non è di chi guarda) con la
 * freccia. La scelta si fa nel foglio della guida (`out-of-availability-decide`): «Mantieni la guida», «Sposta»
 * (lo stesso foglio «Sposta guida» del piano 022 A), «Cancella la guida». In fondo «Mantieni tutte».
 *
 * Fluidità: la riga decisa si chiude sul thread della UI (altezza e opacità, `useCollapse`) quando l'elenco torna a
 * fuoco, e solo a spazio chiuso esce dai dati; se era l'ultima del giorno si chiude il giorno intero (testata
 * compresa). «Mantieni tutte» chiude i giorni a cascata e poi il foglio.
 */
export default function OutOfAvailabilityScreen() {
  const router = useRouter();
  const data = useSyncExternalStore(outOfAvailStore.subscribe, outOfAvailStore.get);
  const [items, setItems] = useState<OutOfAvailabilityAppointment[]>(data?.appointments ?? []);
  useEffect(() => {
    if (data) setItems(data.appointments);
  }, [data]);

  const groups = useMemo(() => groupOutOfAvailability(items), [items]);
  const days = useMemo<Day[]>(() => {
    const out: Day[] = [];
    for (const g of groups) {
      const k = oobDayKey(g.rep.startsAt);
      const last = out[out.length - 1];
      if (last && last.key === k) last.groups.push(g);
      else out.push({ key: k, label: oobDayLabel(g.rep.startsAt), groups: [g] });
    }
    return out;
  }, [groups]);

  const viewer = data?.viewerName ?? null;
  const ownOf = useCallback((g: OobGroup) => viewer != null && g.rep.instructorName === viewer, [viewer]);

  // Le corse: una per riga e una per giorno.
  const rowRuns = useRef(new Map<string, Collapse>()).current;
  const dayRuns = useRef(new Map<string, Collapse>()).current;
  const [locked, setLocked] = useState(false);
  const [keepingAll, setKeepingAll] = useState(false);
  // Decise nel foglio della scelta: si chiudono quando l'elenco torna a fuoco (foglio sopra già andato via).
  const decided = useRef<string[]>([]);

  const remove = useCallback((keys: string[]) => {
    setItems((prev) => {
      const gone = new Set<string>();
      for (const g of groupOutOfAvailability(prev)) if (keys.includes(g.key)) g.ids.forEach((id) => gone.add(id));
      return prev.filter((a) => !gone.has(a.id));
    });
    setLocked(false);
  }, []);

  const collapse = useCallback(
    (key: string) => {
      const day = days.find((d) => d.groups.some((g) => g.key === key));
      // Ultima del giorno: si chiude il giorno, testata compresa (niente testata orfana).
      const run = day && day.groups.length === 1 ? dayRuns.get(day.key) : rowRuns.get(key);
      if (!run) {
        remove([key]);
        return;
      }
      setLocked(true);
      run.p.value = withTiming(1, CLOSE, (done) => {
        if (done) runOnJS(remove)([key]);
      });
    },
    [days, dayRuns, rowRuns, remove],
  );

  useFocusEffect(
    useCallback(() => {
      if (!decided.current.length) return;
      const keys = decided.current;
      decided.current = [];
      // Un attimo perché il foglio della scelta finisca di scendere: la riga si chiude sotto gli occhi.
      const t = setTimeout(() => keys.forEach(collapse), 120);
      return () => clearTimeout(t);
    }, [collapse]),
  );

  if (!data) return <View style={s.empty} />;

  const open = (g: OobGroup) => {
    if (locked || keepingAll) return;
    oobDecideStore.set({
      group: g,
      own: ownOf(g),
      last: groups.length === 1,
      onDecided: (key) => {
        decided.current.push(key);
      },
      onChanged: data.onChanged,
      onOpenGroupLesson: data.onOpenGroupLesson,
    });
    router.push('/(tabs)/home/out-of-availability-decide');
  };

  const keepAll = async () => {
    if (locked || keepingAll) return;
    setKeepingAll(true);
    const ids = items.map((a) => a.id);
    const done = new Set<string>();
    let failure: unknown = null;
    // A blocchi di 5 in parallelo: tante guide di più istruttori senza una fila di richieste una dopo l'altra.
    for (let i = 0; i < ids.length && !failure; i += 5) {
      await Promise.all(
        ids.slice(i, i + 5).map((id) =>
          regloApi
            .approveAvailabilityOverride(id)
            .then(() => done.add(id))
            .catch((e) => {
              failure = failure ?? e;
            }),
        ),
      );
    }
    data.onChanged();
    if (failure) {
      setItems((prev) => prev.filter((a) => !done.has(a.id)));
      setKeepingAll(false);
      Alert.alert('Errore', failure instanceof Error ? failure.message : "Errore durante l'operazione.");
      return;
    }
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
    // I giorni si chiudono a cascata dall'alto; a corsa finita dell'ultimo, il foglio.
    const close = () => router.back();
    days.forEach((d, i) => {
      const run = dayRuns.get(d.key);
      if (!run) return;
      const isLast = i === days.length - 1;
      run.p.value = withDelay(
        i * STAGGER,
        withTiming(1, CLOSE, (fin) => {
          if (fin && isLast) runOnJS(close)();
        }),
      );
    });
    if (!days.length) close();
  };

  const n = groups.length;
  return (
    <FormSheet
      testID="out-of-availability-sheet"
      busy={keepingAll}
      cta={
        n > 1 ? (
          <Button label="Mantieni tutte" busy={keepingAll} disabled={locked} onPress={keepAll} testID="oob-keep-all" />
        ) : undefined
      }
    >
      <Text style={s.big}>{n === 1 ? '1 guida da decidere' : `${n} guide da decidere`}</Text>
      <Text style={s.sub}>
        {groups.every(ownOf)
          ? `${n === 1 ? 'È fuori' : 'Sono fuori'} dal tuo orario o dal veicolo libero. ${n === 1 ? 'Tienila o spostala.' : 'Tienile o spostale.'}`
          : `${n === 1 ? 'È fuori' : 'Sono fuori'} dall’orario di chi la fa o dal veicolo libero. ${n === 1 ? 'Tienila o spostala.' : 'Tienile o spostale.'}`}
      </Text>
      {days.map((d) => (
        <DayBlock
          key={d.key}
          day={d}
          dayRuns={dayRuns}
          rowRuns={rowRuns}
          ownOf={ownOf}
          disabled={locked || keepingAll}
          onOpen={open}
        />
      ))}
    </FormSheet>
  );
}

const DayBlock = memo(function DayBlock({
  day,
  dayRuns,
  rowRuns,
  ownOf,
  disabled,
  onOpen,
}: {
  day: Day;
  dayRuns: Map<string, Collapse>;
  rowRuns: Map<string, Collapse>;
  ownOf: (g: OobGroup) => boolean;
  disabled: boolean;
  onOpen: (g: OobGroup) => void;
}) {
  const { collapse, style, onLayout } = useCollapse(0);
  dayRuns.set(day.key, collapse);
  useEffect(() => () => void dayRuns.delete(day.key), [dayRuns, day.key]);
  return (
    <Animated.View style={style} onLayout={onLayout}>
      <Text style={s.day}>{day.label}</Text>
      {day.groups.map((g) => (
        <Row key={g.key} group={g} own={ownOf(g)} runs={rowRuns} disabled={disabled} onOpen={onOpen} />
      ))}
    </Animated.View>
  );
});

const Row = memo(function Row({
  group,
  own,
  runs,
  disabled,
  onOpen,
}: {
  group: OobGroup;
  own: boolean;
  runs: Map<string, Collapse>;
  disabled: boolean;
  onOpen: (g: OobGroup) => void;
}) {
  const { collapse, style, onLayout } = useCollapse(0);
  runs.set(group.key, collapse);
  useEffect(() => () => void runs.delete(group.key), [runs, group.key]);
  const a = group.rep;
  const name = group.isGroupLesson
    ? `Guida di gruppo · ${group.count} alliev${group.count === 1 ? 'o' : 'i'}`
    : a.studentName;
  return (
    <Animated.View style={style} onLayout={onLayout}>
      <PressableScale
        onPress={() => {
          if (!disabled) onOpen(group);
        }}
        style={s.row}
        accessibilityRole="button"
        accessibilityLabel={`${name}, ${oobTimeRange(a)}, ${oobReasonShort(a, own)}${own || !a.instructorName ? '' : `, ${a.instructorName}`}`}
        testID={`oob-row-${a.id}`}
      >
        <OobFaces group={group} size={ab(48)} />
        <View style={s.rowText}>
          <Text style={s.rowName} numberOfLines={1}>{name}</Text>
          <Text style={s.rowMeta} numberOfLines={1}>{oobTimeRange(a)} · {oobReasonShort(a, own)}</Text>
          {/* Titolare e guide dei colleghi: chi la fa, sempre in vista (tante guide di più istruttori). */}
          {!own && a.instructorName ? <Text style={s.rowMeta} numberOfLines={1}>{a.instructorName}</Text> : null}
        </View>
        <Ionicons name="chevron-forward" size={ab(18)} color={V2.ink} />
      </PressableScale>
    </Animated.View>
  );
});

const s = StyleSheet.create({
  empty: { backgroundColor: '#FFFFFF', height: 1 },
  big: { ...V2_TYPE.title, ...V2_STEP_TITLE, marginTop: ab(4) },
  sub: { ...V2_TYPE.callout, marginTop: ab(8) },
  day: { ...V2_TYPE.sectionTitle, marginTop: ab(32), marginBottom: ab(4) },
  row: { flexDirection: 'row', alignItems: 'center', gap: ab(16), paddingVertical: ab(14) },
  rowText: { flex: 1, minWidth: 0 },
  rowName: { ...V2_TYPE.body, lineHeight: 20 },
  rowMeta: { ...V2_TYPE.meta, marginTop: 2 },
});
