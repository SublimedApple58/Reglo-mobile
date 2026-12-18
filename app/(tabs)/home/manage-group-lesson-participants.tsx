import { LoadingDots } from '../../../src/components/v2/LoadingDots';
import React, { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Alert, InteractionManager, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';

import { groupLessonParticipantsStore } from '../../../src/stores/groupLessonParticipantsStore';
import { groupSeatStore } from '../../../src/stores/groupSeatStore';
import { optionsPickerPath, optionsPickerStore } from '../../../src/stores/optionsPickerStore';
import { regloApi } from '../../../src/services/regloApi';
import type { AppointmentEvaluation, GroupLesson } from '../../../src/types/regloApi';
import { Button, Face, FormSheet, PickRow } from '../../../src/components/v2';
import { V2, V2_TYPE, ab } from '../../../src/theme/v2';
import { seatMetaParts } from '../../../src/utils/groupSeat';
import {
  describeMotoSwap,
  firstStudentName,
  motoChoicesForSeat,
  MOTO_CHANGE_MESSAGES,
  planMotoChange,
  shortStudentName,
  type MotoFleetVehicle,
  type MotoSeat,
} from '../../../src/utils/groupMoto';

// REG-636 — valore del picker per «A rotazione» (nessuna moto fissa).
const ROTATION = '__rotation__';

const initialsOf = (name: string | null) => {
  const parts = (name ?? '').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '–';
  return (parts[0][0] + (parts[1]?.[0] ?? '')).toUpperCase();
};

// Keep the roster in the order it was first shown, so marking a presence never
// reshuffles the list (defensive even if the backend returns a different order).
// New participants (not seen before) go to the end, stably.
function keepOrder(
  prev: GroupLesson['participants'] | undefined,
  next: GroupLesson['participants'],
): GroupLesson['participants'] {
  if (!prev || prev.length === 0) return next;
  const order = new Map(prev.map((p, i) => [p.appointmentId, i]));
  const rank = (id: string) => (order.has(id) ? (order.get(id) as number) : Number.MAX_SAFE_INTEGER);
  return [...next].sort(
    (a, b) => rank(a.appointmentId) - rank(b.appointmentId) || a.appointmentId.localeCompare(b.appointmentId),
  );
}

export default function ManageGroupLessonParticipantsScreen() {
  const router = useRouter();
  const seed = useSyncExternalStore(groupLessonParticipantsStore.subscribe, groupLessonParticipantsStore.get);

  // Local copy so this sheet can re-render after a mutation without depending on
  // the parent reloading first.
  const [lesson, setLesson] = useState<GroupLesson | null>(seed?.lesson ?? null);
  const [removingId, setRemovingId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [inviting, setInviting] = useState(false);
  const [allPresentBusy, setAllPresentBusy] = useState(false);
  // REG-636 — appointmentId of the seat whose moto is being saved.
  const [motoBusyId, setMotoBusyId] = useState<string | null>(null);
  const motoPickerRef = useRef<((p: GroupLesson['participants'][number]) => void) | null>(null);
  const groupLessonId = seed?.groupLessonId ?? null;
  const motoOnly = seed?.motoOnly === true;
  const busy = !!removingId || adding || inviting || allPresentBusy || !!motoBusyId;

  useEffect(() => {
    const next = seed?.lesson;
    if (next) setLesson((prev) => ({ ...next, participants: keepOrder(prev?.participants, next.participants) }));
  }, [seed?.lesson]);

  // Piano 020 fase 2: il pagellino di ogni posto letto in anticipo, a foglio
  // aperto e fermo (niente fetch al tocco): serve al foglio del ragazzo e, finché
  // il server non manda `evaluation` sul posto, anche alla riga del roster.
  const [evals, setEvals] = useState<Record<string, AppointmentEvaluation>>({});
  const [evalVersion, setEvalVersion] = useState(0);
  const lessonStarted = lesson ? Date.now() >= new Date(lesson.startsAt).getTime() : false;
  const seatIds = lesson && lessonStarted && !motoOnly
    ? lesson.participants.filter((p) => p.attendance !== 'absent' && p.appointmentId).map((p) => p.appointmentId).join(',')
    : '';
  useEffect(() => {
    if (!seatIds) return;
    let alive = true;
    const task = InteractionManager.runAfterInteractions(() => {
      for (const id of seatIds.split(',')) {
        regloApi
          .getAppointmentEvaluation(id)
          .then((res) => {
            if (alive && res) setEvals((prev) => ({ ...prev, [id]: res }));
          })
          .catch(() => undefined);
      }
    });
    return () => {
      alive = false;
      task.cancel();
    };
  }, [seatIds, evalVersion]);

  // Il posto aperto nel foglio del ragazzo segue la guida riletta (es. moto cambiata).
  useEffect(() => {
    const open = groupSeatStore.get();
    if (!open || !lesson) return;
    const fresh = lesson.participants.find((p) => p.appointmentId === open.participant.appointmentId);
    if (fresh && fresh !== open.participant) groupSeatStore.patch({ participant: fresh, lesson });
  }, [lesson]);

  const refreshLocal = useCallback(async () => {
    if (!groupLessonId) return;
    try {
      const res = await regloApi.getGroupLesson(groupLessonId);
      if (res) setLesson((prev) => ({ ...res, participants: keepOrder(prev?.participants, res.participants) }));
    } catch {
      // keep current
    }
  }, [groupLessonId]);

  const doRemove = useCallback(
    (studentId: string) => {
      if (!groupLessonId || !lesson || busy) return;
      // Optimistic: drop the row immediately so it feels instant.
      const prev = lesson;
      const nextParticipants = lesson.participants.filter((p) => p.studentId !== studentId);
      setLesson({
        ...lesson,
        participants: nextParticipants,
        filledSeats: nextParticipants.length,
        openSeats: Math.max(0, lesson.capacity - nextParticipants.length),
      });
      setRemovingId(studentId);
      regloApi
        .removeGroupLessonParticipant(groupLessonId, studentId)
        .then(() => {
          seed?.onChanged?.();
          return refreshLocal();
        })
        .catch((e) => {
          setLesson(prev); // rollback
          Alert.alert('Errore', e instanceof Error ? e.message : 'Impossibile rimuovere l’allievo.');
        })
        .finally(() => setRemovingId(null));
    },
    [groupLessonId, lesson, busy, seed, refreshLocal],
  );

  // Piano 016 B3: `{ all: true }` sul server segna presenti anche i posti già
  // «Assente». Qui si segnano solo i posti senza presenza, uno per uno, con
  // lo stesso endpoint del singolo posto.
  const markAllPresent = useCallback(async () => {
    if (!groupLessonId || busy || !lesson) return;
    const pending = lesson.participants.filter((p) => p.attendance === 'pending');
    if (!pending.length) return;
    setAllPresentBusy(true);
    try {
      for (const p of pending) {
        await regloApi.setGroupLessonSeatOutcome(groupLessonId, p.appointmentId, 'present');
      }
    } catch (e) {
      Alert.alert('Errore', e instanceof Error ? e.message : 'Impossibile aggiornare le presenze.');
    } finally {
      seed?.onChanged?.();
      await refreshLocal();
      setAllPresentBusy(false);
    }
  }, [groupLessonId, busy, lesson, seed, refreshLocal]);

  // REG-636 — save a participant's moto (spinner on the chip, then refetch).
  const saveMoto = useCallback(
    (appointmentId: string, vehicleId: string | null, swapWithAppointmentId: string | null) => {
      if (!groupLessonId) return;
      setMotoBusyId(appointmentId);
      regloApi
        .setGroupLessonParticipantMoto(groupLessonId, { appointmentId, vehicleId, swapWithAppointmentId })
        .then(() => {
          seed?.onChanged?.();
          return refreshLocal();
        })
        .catch((e) => Alert.alert('Errore', e instanceof Error ? e.message : 'Impossibile cambiare la moto.'))
        .finally(() => setMotoBusyId(null));
    },
    [groupLessonId, seed, refreshLocal],
  );

  if (!seed || !groupLessonId || !lesson) {
    return <View style={s.empty} />;
  }

  const filled = lesson.filledSeats;
  const capacity = lesson.capacity;
  const openSeats = lesson.openSeats;
  const isMoto = lesson.kind === 'moto';
  const hasPending = lesson.participants.some((p) => p.attendance === 'pending');

  // REG-636 — fleet + seats as the shared planner sees them.
  const motoFleet: MotoFleetVehicle[] = lesson.fleet ?? [];
  const motoSeats: MotoSeat[] = lesson.participants.map((p) => ({
    appointmentId: p.appointmentId,
    vehicleId: p.vehicleId ?? null,
    license: { licenseCategory: p.studentLicenseCategory ?? null, transmission: p.studentTransmission ?? null },
  }));
  const nameOf = (appointmentId: string | null) =>
    lesson.participants.find((p) => p.appointmentId === appointmentId)?.studentName ?? 'Allievo';

  const openMotoPicker = (p: GroupLesson['participants'][number]) => {
    if (busy) return;
    const seat = motoSeats.find((x) => x.appointmentId === p.appointmentId);
    const { choices, incompatibleVehicleIds } = motoChoicesForSeat({
      fleet: motoFleet,
      seats: motoSeats,
      appointmentId: p.appointmentId,
    });
    const studentFirst = firstStudentName(p.studentName);
    const motoLabel = (m: MotoFleetVehicle) => `${m.name}${m.licenseCategory ? ` · ${m.licenseCategory}` : ''}`;
    const incompatible = incompatibleVehicleIds
      .map((id) => motoFleet.find((m) => m.id === id))
      .filter((m): m is MotoFleetVehicle => Boolean(m));
    const footnote = !incompatible.length
      ? null
      : incompatible.length === 1
        ? `La ${incompatible[0].name}${incompatible[0].licenseCategory ? ` (${incompatible[0].licenseCategory})` : ''} non compare: ${studentFirst} non può guidarla.`
        : `${incompatible.length} moto della guida non compaiono: ${studentFirst} non può guidarle.`;

    optionsPickerStore.set({
      title: `Moto di ${studentFirst}`,
      multi: false,
      look: 'v2',
      selected: [p.vehicleId ?? ROTATION],
      options: [
        ...choices.map((c) => {
          const moto = motoFleet.find((m) => m.id === c.vehicleId)!;
          const holder = nameOf(c.holderAppointmentId);
          return {
            value: c.vehicleId,
            label: motoLabel(moto),
            subtitle:
              c.state === 'current'
                ? `Assegnata a ${studentFirst}`
                : c.state === 'free'
                  ? 'Libera'
                  : `Con ${shortStudentName(holder)} · scambio`,
            subtitleTone: c.state === 'free' ? ('success' as const) : c.state === 'taken' ? ('accent' as const) : null,
            trailingInitials: c.state === 'taken' ? initialsOf(holder) : null,
          };
        }),
        { value: ROTATION, label: 'A rotazione', subtitle: 'Nessuna moto fissa' },
      ],
      footnote,
      onConfirm: (values) => {
        const picked = values[0];
        if (!picked) return;
        const vehicleId = picked === ROTATION ? null : picked;
        const plan = planMotoChange({ fleet: motoFleet, seats: motoSeats, appointmentId: p.appointmentId, vehicleId });
        if (!plan.ok) {
          Alert.alert('Errore', MOTO_CHANGE_MESSAGES[plan.reason]);
          return;
        }
        if (plan.kind === 'noop') return;
        if (plan.kind !== 'swap' || !vehicleId) {
          saveMoto(p.appointmentId, vehicleId, null);
          return;
        }
        const other = lesson.participants.find((o) => o.appointmentId === plan.otherAppointmentId);
        const pickedMoto = motoFleet.find((m) => m.id === vehicleId);
        if (!other || !pickedMoto) return;
        const copy = describeMotoSwap({
          plan,
          moverName: studentFirst,
          otherName: firstStudentName(other.studentName),
          pickedMoto,
          fleet: motoFleet,
          otherLicenseCategory: other.studentLicenseCategory ?? null,
        });
        // The picker form sheet is still dismissing: present the native Alert
        // once it's gone, else iOS attaches it to a disappearing controller.
        setTimeout(() => {
          Alert.alert(copy.title, copy.message, [
            { text: 'Annulla', style: 'cancel' },
            {
              text: copy.confirmLabel,
              style: 'default',
              isPreferred: true,
              onPress: () => saveMoto(p.appointmentId, vehicleId, plan.otherAppointmentId),
            },
          ]);
        }, 450);
      },
    });
    router.push(optionsPickerPath());
  };

  const handleRemove = (studentId: string, name: string | null) => {
    Alert.alert(
      'Rimuovi allievo',
      `Rimuovere ${name ?? 'questo allievo'} dalla guida di gruppo? Il posto si libera; se sei oltre il limite di disdetta, la guida resta tra le cancellazioni tardive.`,
      [
        { text: 'Annulla', style: 'cancel' },
        { text: 'Rimuovi', style: 'destructive', onPress: () => doRemove(studentId) },
      ],
    );
  };

  const openAddPicker = async () => {
    if (busy) return;
    try {
      const eligible = await regloApi.getEligibleGroupLessonInvitees(groupLessonId);
      const list = eligible ?? [];
      if (list.length === 0) {
        Alert.alert('Nessun allievo idoneo', 'Non ci sono allievi idonei da aggiungere a questa guida.');
        return;
      }
      optionsPickerStore.set({
        title: 'Aggiungi allievo',
        multi: false,
      look: 'v2',
        selected: [],
        options: list.map((e) => ({ value: e.id, label: e.name ?? 'Allievo', leadingInitials: initialsOf(e.name ?? null), leadingUserId: e.id })),
        // Oltre le 8 voci il foglio mostra da solo la ricerca (REG-617): qui
        // si cercano persone, quindi il vuoto lo dice con le loro parole.
        emptyLabel: 'Nessun allievo trovato',
        onConfirm: (values) => {
          const studentId = values[0];
          if (!studentId) return;
          setAdding(true);
          regloApi
            .addGroupLessonParticipant(groupLessonId, studentId)
            .then(() => {
              seed?.onChanged?.();
              return refreshLocal();
            })
            .catch((e) => Alert.alert('Errore', e instanceof Error ? e.message : 'Impossibile aggiungere l’allievo.'))
            .finally(() => setAdding(false));
        },
      });
      router.push(optionsPickerPath());
    } catch (e) {
      Alert.alert('Errore', e instanceof Error ? e.message : 'Impossibile caricare gli allievi idonei.');
    }
  };

  const handleInvite = () => {
    if (busy) return;
    setInviting(true);
    regloApi
      .inviteToGroupLesson(groupLessonId)
      .then((res) => {
        // REG-617 — dire A QUANTI e' l'unica conferma che si vede: gli invii
        // partono dopo la risposta, quindi qui non c'e' piu' niente da
        // attendere e senza un messaggio il bottone sembrerebbe non aver
        // fatto nulla. Alert e non toast: questo e' un form sheet, e un toast
        // ancorato alla safe area della finestra resterebbe a mezz'aria.
        const n = res?.invitedCount ?? 0;
        Alert.alert(
          'Invito inviato',
          n
            ? `Invito inviato a ${n} ${n === 1 ? 'allievo' : 'allievi'}.`
            : "Invito aperto, ma non c'è nessun allievo idoneo da avvisare.",
        );
        seed?.onChanged?.();
        return refreshLocal();
      })
      .catch((e) => Alert.alert('Errore', e instanceof Error ? e.message : 'Impossibile inviare gli inviti.'))
      .finally(() => setInviting(false));
  };

  const started = Date.now() >= new Date(lesson.startsAt).getTime();
  const pendingCount = lesson.participants.filter((p) => p.attendance === 'pending').length;
  const showMarkAll = !motoOnly && started && hasPending;
  const onlyPending = lesson.participants.find((p) => p.attendance === 'pending');
  const markAllLabel =
    pendingCount === 1 && onlyPending
      ? `Segna presente ${firstStudentName(onlyPending.studentName)}`
      : pendingCount === lesson.participants.length
        ? 'Segna tutti presenti'
        : `Segna presenti gli altri ${pendingCount}`;
  // A guida iniziata non si aggiunge né si invita nessuno: i posti sono chiusi.
  const showAddRow = !motoOnly && !started && openSeats > 0 && !adding;
  const showInvite = !motoOnly && !started && openSeats > 0;

  // La scelta della moto aperta dal foglio del ragazzo usa sempre la guida più recente.
  motoPickerRef.current = openMotoPicker;

  /**
   * Piano 020 fase 2 (variante A): tocco su un allievo = il foglio del ragazzo
   * (`group-seat`), sopra il roster: presenza, pagellino, nota, scheda, moto,
   * rimozione prima della guida; un solo «Salva». Il titolare in sola lettura
   * del gruppo moto sceglie solo la moto, come prima.
   */
  const openSeat = (p: GroupLesson['participants'][number]) => {
    if (busy) return;
    if (motoOnly) {
      openMotoPicker(p);
      return;
    }
    groupSeatStore.set({
      groupLessonId,
      lesson,
      participant: p,
      started,
      evaluation: evals[p.appointmentId] ?? null,
      onChanged: async () => {
        seed?.onChanged?.();
        setEvalVersion((v) => v + 1);
        await refreshLocal();
      },
      onPickMoto: isMoto
        ? () => {
            const current = groupSeatStore.get()?.participant ?? p;
            motoPickerRef.current?.(current);
          }
        : undefined,
      // A guida iniziata il posto non si toglie: si segna «Assente».
      onRemove: !started ? () => handleRemove(p.studentId, p.studentName) : undefined,
    });
    router.push('/(tabs)/home/group-seat');
  };

  // v2 (piano 020 fase 2, variante A approvata il 18/12/2026): titolo
  // centrato, una riga per allievo (volto 48, nome, sotto lo stato in una riga:
  // presenza · pagellino · nota a guida iniziata, patente · nota prima; in nero
  // solo ciò che c'è da fare), il tocco apre il foglio del ragazzo. «Aggiungi
  // allievo» ultima riga, «Invita allievi idonei» nel footer finché ci sono posti.
  return (
    <FormSheet
      title="Allievi"
      testID="group-participants-sheet"
      cta={
        showMarkAll ? (
          // Piano 016 fase 5: a guida finita la cosa da fare è la presenza:
          // CTA nera nel footer, solo per i posti ancora da segnare (B3).
          <Button label={markAllLabel} onPress={() => void markAllPresent()} disabled={busy} busy={allPresentBusy} testID="group-participants-all-present" />
        ) : showInvite ? (
          <Button label="Invita allievi idonei" variant="secondary" onPress={handleInvite} disabled={busy} busy={inviting} testID="group-participants-invite" />
        ) : undefined
      }
    >
      {lesson.participants.length === 0 && !adding ? <Text style={s.none}>Nessun allievo</Text> : null}
      {lesson.participants.map((p) => {
        // Pagellino solo se il server lo dice (campo `evaluation` del posto):
        // `null` = nessun voto; assente (backend vecchio) = la riga non ne parla.
        const evaluation =
          p.evaluation === undefined ? null : p.evaluation ?? { ratedCount: 0, average: null, scaleMax: 5 };
        const parts = seatMetaParts({ p, started, isMoto, evaluation });
        const saving = motoBusyId === p.appointmentId;
        return (
          <View key={p.appointmentId} style={removingId === p.studentId ? s.dim : undefined}>
            <PickRow
              person
              leading={<Face userId={p.studentId} name={p.studentName ?? 'Allievo'} size={ab(48)} />}
              label={p.studentName ?? 'Allievo'}
              subParts={parts}
              trailing={saving ? <LoadingDots color={V2.ink} /> : <View />}
              onPress={() => openSeat(p)}
              testID={`group-participant-${p.appointmentId}`}
            />
          </View>
        );
      })}
      {adding ? (
        <PickRow label="Aggiunta in corso" leading={<View style={s.plus} />} trailing={<LoadingDots color={V2.ink} />} onPress={() => undefined} />
      ) : null}
      {showAddRow ? (
        <PickRow
          label="Aggiungi allievo"
          leading={<View style={s.plus}><Ionicons name="add" size={24} color={V2.ink} /></View>}
          trailing={<View />}
          onPress={() => void openAddPicker()}
          testID="group-participants-add"
        />
      ) : null}
    </FormSheet>
  );
}

const s = StyleSheet.create({
  empty: { backgroundColor: '#FFFFFF', height: 1 },
  none: { ...V2_TYPE.callout, paddingVertical: ab(8) },
  dim: { opacity: 0.4 },
  plus: { width: ab(48), height: ab(48), borderRadius: ab(24), backgroundColor: V2.fill, alignItems: 'center', justifyContent: 'center' },
});
