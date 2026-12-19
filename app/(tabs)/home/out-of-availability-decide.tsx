import React, { useRef, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';

import { oobDecideStore } from '../../../src/stores/outOfAvailStore';
import { rescheduleStore } from '../../../src/stores/rescheduleStore';
import { regloApi } from '../../../src/services/regloApi';
import { oobDayLabel, oobReasonLong, oobTimeRange } from '../../../src/utils/outOfAvailability';
import { BackArrow, Button, FormSheet, LineIcon, type LineIconName } from '../../../src/components/v2';
import { OobFaces } from '../../../src/components/OobFaces';
import { V2, V2_TYPE, ab } from '../../../src/theme/v2';
import { V2_FONT } from '../../../src/theme/fonts';
import * as Haptics from '../../../src/utils/haptics';

/** Durate proposte da «Sposta» per la guida di gruppo: le stesse del foglio della guida di gruppo (piano 022 A). */
const GROUP_DURATIONS = [60, 120, 180, 240];
/** Il foglio «Sposta guida» si chiude da sé dopo `onSuccess`: questo foglio scende a corsa sua finita. */
const AFTER_RESCHEDULE_MS = 350;

type Pending = 'keep' | 'cancel' | null;

/**
 * Guida da decidere — piano 023 L (approvato da Tiziano il 19/12/2026). Aperto sopra l'elenco «Guide fuori
 * disponibilità». In alto chi, quando; un riquadro grigio col motivo (per il titolare e per le guide dei colleghi
 * dice di chi è l'orario); le righe Istruttore, Veicolo e, per la guida di gruppo, Allievi (apre la guida di
 * gruppo, come prima il tocco sulla sua card). In fondo la scelta più probabile prima: «Mantieni la guida» nera e
 * «Sposta» bianca col filo, che apre lo STESSO foglio «Sposta guida» del piano 022 A (per la guida di gruppo con
 * la durata e l'avviso agli iscritti). «Cancella la guida» è un link rosso nel corpo, con conferma nativa.
 *
 * Decisa la guida il foglio si chiude e l'elenco chiude la riga con l'animazione della D; se era l'ultima si
 * chiudono insieme i due fogli.
 */
export default function OutOfAvailabilityDecideSheet() {
  const router = useRouter();
  // Il seme si legge una volta: il foglio mostra la guida con cui si è aperto.
  const seed = useRef(oobDecideStore.get()).current;
  const [pending, setPending] = useState<Pending>(null);

  if (!seed) return <View style={s.empty} />;
  const { group, own } = seed;
  const a = group.rep;
  const name = group.isGroupLesson
    ? `Guida di gruppo · ${group.count} alliev${group.count === 1 ? 'o' : 'i'}`
    : a.studentName;
  const reason = oobReasonLong(a, own);

  const finish = () => {
    if (seed.last) {
      // L'ultima: niente elenco vuoto da guardare, scendono insieme i due fogli.
      router.dismiss(2);
      return;
    }
    seed.onDecided(group.key);
    router.back();
  };

  const fail = (err: unknown) =>
    Alert.alert('Errore', err instanceof Error ? err.message : "Errore durante l'operazione.");

  const keep = async () => {
    if (pending) return;
    setPending('keep');
    try {
      for (const id of group.ids) await regloApi.approveAvailabilityOverride(id);
      seed.onChanged();
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
      finish();
    } catch (e) {
      fail(e);
      setPending(null);
    }
  };

  const doCancel = async () => {
    setPending('cancel');
    try {
      if (group.isGroupLesson && group.groupLessonId) await regloApi.cancelGroupLesson(group.groupLessonId);
      else for (const id of group.ids) await regloApi.cancelAppointment(id);
      seed.onChanged();
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
      finish();
    } catch (e) {
      fail(e);
      setPending(null);
    }
  };
  const cancel = () => {
    if (pending) return;
    Alert.alert(
      group.isGroupLesson ? 'Cancellare la guida di gruppo?' : `Cancellare la guida di ${a.studentName}?`,
      `${oobDayLabel(a.startsAt)} · ${oobTimeRange(a)}`,
      [
        { text: 'No', style: 'cancel' },
        { text: 'Cancella', style: 'destructive', onPress: () => void doCancel() },
      ],
    );
  };

  // «Sposta»: il foglio condiviso del piano 022 A. Spostata, la guida esce dall'elenco come le altre decise.
  const move = () => {
    if (pending) return;
    const done = () => {
      seed.onChanged();
      setTimeout(finish, AFTER_RESCHEDULE_MS);
    };
    if (group.isGroupLesson && group.groupLessonId) {
      const gid = group.groupLessonId;
      const n = group.count;
      rescheduleStore.set({
        lesson: { id: gid, startsAt: a.startsAt, endsAt: a.endsAt },
        durations: GROUP_DURATIONS,
        note: n === 1 ? 'L’allievo iscritto riceverà un avviso.' : `I ${n} allievi iscritti riceveranno un avviso.`,
        submit: (startsAt, endsAt) => regloApi.updateGroupLesson({ groupLessonId: gid, startsAt, endsAt }),
        onSuccess: done,
        onError: () => undefined,
      });
    } else {
      rescheduleStore.set({
        lesson: { id: a.id, startsAt: a.startsAt, endsAt: a.endsAt },
        onSuccess: done,
        onError: () => undefined,
      });
    }
    router.push('/(tabs)/home/reschedule-lesson');
  };

  const students = group.isGroupLesson ? group.seats.map((x) => x.studentName).filter(Boolean).join(', ') : null;
  const openGroup = group.isGroupLesson && group.groupLessonId && seed.onOpenGroupLesson
    ? () => seed.onOpenGroupLesson?.(group.groupLessonId!)
    : undefined;

  return (
    <FormSheet
      title="Guida da decidere"
      testID="oob-decide-sheet"
      busy={pending !== null}
      leading={<BackArrow place="sheet" onPress={() => { if (!pending) router.back(); }} label="Torna all’elenco" />}
      // La X chiude tutto (elenco compreso); la freccia torna all'elenco.
      onClose={() => { if (!pending) router.dismiss(2); }}
      cta={
        <View>
          <Button label="Mantieni la guida" busy={pending === 'keep'} disabled={pending !== null} onPress={() => void keep()} testID="oob-keep" />
          <Button label="Sposta" variant="secondary" disabled={pending !== null} onPress={move} style={s.second} testID="oob-move" />
        </View>
      }
    >
      <View style={s.who}>
        <View style={s.face}>
          <OobFaces group={group} size={ab(72)} />
        </View>
        <Text style={s.name} numberOfLines={2}>{name}</Text>
        <Text style={s.when}>{oobDayLabel(a.startsAt)} · {oobTimeRange(a)}</Text>
      </View>

      <View style={s.why}>
        <Text style={s.whyText}>
          <Text style={s.whyLead}>{reason.lead}</Text>
          {reason.rest ? ` ${reason.rest}` : ''}
        </Text>
      </View>

      <View style={s.rows}>
        {a.instructorName ? <Detail icon="person" label="Istruttore" value={a.instructorName} /> : null}
        {a.vehicleName ? <Detail icon="car" label="Veicolo" value={a.vehicleName} /> : null}
        {students ? <Detail icon="people" label="Allievi" value={students} onPress={openGroup} /> : null}
      </View>

      <Pressable
        onPress={cancel}
        disabled={pending !== null}
        accessibilityRole="button"
        hitSlop={8}
        style={s.cancelWrap}
        testID="oob-cancel"
      >
        <Text style={[s.cancel, pending === 'cancel' && s.cancelBusy]}>
          {group.isGroupLesson ? 'Cancella la guida di gruppo' : 'Cancella la guida'}
        </Text>
      </Pressable>
    </FormSheet>
  );
}

function Detail({ icon, label, value, onPress }: { icon: LineIconName; label: string; value: string; onPress?: () => void }) {
  const body = (
    <>
      <LineIcon name={icon} />
      <View style={s.detailText}>
        <Text style={s.detailLabel}>{label}</Text>
        <Text style={s.detailValue} numberOfLines={2}>{value}</Text>
      </View>
      {onPress ? <Ionicons name="chevron-forward" size={ab(18)} color={V2.ink} /> : null}
    </>
  );
  return onPress ? (
    <Pressable onPress={onPress} style={({ pressed }) => [s.detail, pressed && s.pressed]} accessibilityRole="button">
      {body}
    </Pressable>
  ) : (
    <View style={s.detail}>{body}</View>
  );
}

const s = StyleSheet.create({
  empty: { backgroundColor: '#FFFFFF', height: 1 },
  who: { alignItems: 'center', paddingTop: ab(8), paddingBottom: ab(28), borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: V2.line },
  face: { marginBottom: ab(14) },
  name: { fontFamily: V2_FONT.semibold, fontSize: ab(22), lineHeight: ab(26), letterSpacing: -0.4, color: V2.ink, textAlign: 'center' },
  when: { ...V2_TYPE.callout, marginTop: ab(4), textAlign: 'center' },
  why: { backgroundColor: '#F7F7F7', borderRadius: 12, padding: ab(16), marginTop: ab(24) },
  whyText: { ...V2_TYPE.meta, color: V2.ink, lineHeight: 19 },
  whyLead: { fontFamily: V2_FONT.semibold },
  rows: { marginTop: ab(22) },
  detail: { flexDirection: 'row', alignItems: 'center', gap: ab(16), paddingBottom: ab(22) },
  pressed: { opacity: 0.6 },
  detailText: { flex: 1, minWidth: 0 },
  detailLabel: { ...V2_TYPE.body, lineHeight: 20 },
  detailValue: { ...V2_TYPE.rowDetail, marginTop: 2 },
  cancelWrap: { alignSelf: 'flex-start', paddingVertical: ab(10) },
  cancel: { ...V2_TYPE.body, lineHeight: 20, color: V2.danger, textDecorationLine: 'underline' },
  cancelBusy: { opacity: 0.5 },
  second: { marginTop: ab(12) },
});
