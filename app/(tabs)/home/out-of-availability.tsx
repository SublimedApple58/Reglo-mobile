import React, { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';

import { outOfAvailStore } from '../../../src/stores/outOfAvailStore';
import { regloApi } from '../../../src/services/regloApi';
import type { OutOfAvailabilityAppointment } from '../../../src/types/regloApi';
import { groupOutOfAvailability, type OobGroup } from '../../../src/utils/outOfAvailability';
import { Button, FormSheet, PressableScale } from '../../../src/components/v2';
import { V2, V2_PRESS_SCALE, V2_TYPE, ab } from '../../../src/theme/v2';

const pad2 = (n: number) => String(n).padStart(2, '0');
const fmtDay = (iso: string) => new Date(iso).toLocaleDateString('it-IT', { weekday: 'short', day: '2-digit', month: 'short' });
const fmtTime = (iso: string) => { const d = new Date(iso); return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`; };

const scopeLabel = (scope: ('instructor' | 'vehicle')[]) =>
  scope.length > 1 ? 'Entrambi' : scope.includes('instructor') ? 'Istruttore' : 'Veicolo';

/**
 * Guide fuori disponibilità — v2 (piano 006): form sheet v2, niente card. Un
 * blocco per guida (o guida di gruppo) separato da un filo, come i blocchi
 * lunghi di Airbnb (§2.6): nome 16/600, giorno e ora 16 nero, righe grigie 14;
 * «Cancella» grigia piena e «Mantieni» nera, alte 40, raggio 12.
 */
export default function OutOfAvailabilityScreen() {
  const router = useRouter();
  const data = useSyncExternalStore(outOfAvailStore.subscribe, outOfAvailStore.get);

  const [items, setItems] = useState<OutOfAvailabilityAppointment[]>(data?.appointments ?? []);
  // A group lesson's participants are ONE entry, not N separate guide.
  const groups = useMemo(() => groupOutOfAvailability(items), [items]);
  // Track BOTH the group and which action is running, so the spinner shows on the
  // exact button the user pressed (not the sibling).
  const [pending, setPending] = useState<{ key: string; action: 'cancel' | 'approve' } | null>(null);

  useEffect(() => {
    if (data) setItems(data.appointments);
  }, [data]);

  if (!data) return <View style={s.empty} />;

  const runAction = async (group: OobGroup, action: 'cancel' | 'approve') => {
    if (pending) return;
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
      const removed = new Set(group.ids);
      const next = items.filter((a) => !removed.has(a.id));
      setItems(next);
      data.onChanged();
      if (next.length === 0) router.back();
    } catch (err) {
      Alert.alert('Errore', err instanceof Error ? err.message : "Errore durante l'operazione.");
    } finally {
      setPending(null);
    }
  };

  return (
    <FormSheet title="Guide fuori disponibilità" testID="out-of-availability-sheet">
      {groups.length === 0 ? (
        <Text style={s.none}>Nessuna guida fuori disponibilità.</Text>
      ) : (
        <View>
          {groups.map((group, index) => {
            const apt = group.rep;
            const rowPending = pending?.key === group.key;
            const anyPending = pending !== null;
            const isGroup = group.isGroupLesson;
            const canOpen = isGroup && !!group.groupLessonId && !!data.onOpenGroupLesson;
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
              <View key={group.key} style={[s.block, index > 0 && s.blockLine]}>
                {canOpen ? (
                  <PressableScale
                    scale={V2_PRESS_SCALE.card}
                    onPress={() => { if (!anyPending && group.groupLessonId) data.onOpenGroupLesson?.(group.groupLessonId); }}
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
                    disabled={anyPending}
                    onPress={() => runAction(group, 'cancel')}
                  />
                  <Button
                    label="Mantieni"
                    size="medium"
                    style={s.action}
                    busy={rowPending && pending?.action === 'approve'}
                    disabled={anyPending}
                    onPress={() => runAction(group, 'approve')}
                  />
                </View>
              </View>
            );
          })}
        </View>
      )}
    </FormSheet>
  );
}

const s = StyleSheet.create({
  empty: { backgroundColor: '#FFFFFF', height: 1 },
  none: { ...V2_TYPE.callout, textAlign: 'center', paddingVertical: ab(40) },
  // Blocchi lunghi di Airbnb: filo 1 #EBEBEB fra un blocco e l'altro, aria sopra e sotto.
  block: { paddingVertical: ab(20) },
  blockLine: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: V2.line },
  name: { ...V2_TYPE.rowTitle },
  time: { ...V2_TYPE.body, marginTop: ab(4) },
  meta: { ...V2_TYPE.meta, marginTop: ab(2) },
  actions: { flexDirection: 'row', gap: ab(12), marginTop: ab(16) },
  action: { flex: 1 },
});
