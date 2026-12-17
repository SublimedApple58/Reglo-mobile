import { LoadingDots } from '../../../src/components/v2/LoadingDots';
import React, { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';

import { groupLessonParticipantsStore } from '../../../src/stores/groupLessonParticipantsStore';
import { optionsPickerPath, optionsPickerStore } from '../../../src/stores/optionsPickerStore';
import { notesEditorStore } from '../../../src/stores/notesEditorStore';
import { regloApi } from '../../../src/services/regloApi';
import type { GroupLesson } from '../../../src/types/regloApi';
import { Button, Face, FormSheet, PickRow } from '../../../src/components/v2';
import { lessonActionsStore } from '../../../src/stores/guideSheetsStore';
import { lessonPagellinoStore } from '../../../src/stores/lessonDetailsStore';
import type { AutoscuolaAppointmentWithRelations } from '../../../src/types/regloApi';
import { V2, V2_TYPE, ab } from '../../../src/theme/v2';
import { V2_FONT } from '../../../src/theme/fonts';
import { LICENSE_CATEGORY_LABELS } from '../../../src/utils/license';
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

// Patente che l'allievo sta facendo (categoria del veicolo assegnato) + — per i
// gruppi moto — la moto assegnata. Riga meta sotto il nome nel roster.
const participantMeta = (
  isMoto: boolean,
  licenseCategory?: string | null,
  vehicleName?: string | null,
): string | null => {
  const cat = licenseCategory
    ? LICENSE_CATEGORY_LABELS[licenseCategory as keyof typeof LICENSE_CATEGORY_LABELS] ?? licenseCategory
    : null;
  const license = cat ? `Patente ${cat}` : null;
  // Gruppo moto senza moto libera al momento dell'iscrizione → "a rotazione".
  return [license, isMoto ? vehicleName ?? 'Moto a rotazione' : null].filter(Boolean).join(' · ') || null;
};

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
  // `${appointmentId}:${outcome}` of the seat whose presence is being saved.
  const [outcomeBusy, setOutcomeBusy] = useState<string | null>(null);
  const [allPresentBusy, setAllPresentBusy] = useState(false);
  // REG-636 — appointmentId of the seat whose moto is being saved.
  const [motoBusyId, setMotoBusyId] = useState<string | null>(null);
  const groupLessonId = seed?.groupLessonId ?? null;
  const motoOnly = seed?.motoOnly === true;
  const busy = !!removingId || adding || inviting || !!outcomeBusy || allPresentBusy || !!motoBusyId;

  useEffect(() => {
    const next = seed?.lesson;
    if (next) setLesson((prev) => ({ ...next, participants: keepOrder(prev?.participants, next.participants) }));
  }, [seed?.lesson]);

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

  // Presence outcome (present/absent) — no optimistic update: spinner on the
  // tapped pill, then refetch. Correctable any time, incl. after the lesson.
  const setOutcome = useCallback(
    (appointmentId: string, outcome: 'present' | 'absent') => {
      if (!groupLessonId || busy) return;
      setOutcomeBusy(`${appointmentId}:${outcome}`);
      regloApi
        .setGroupLessonSeatOutcome(groupLessonId, appointmentId, outcome)
        .then(() => {
          seed?.onChanged?.();
          return refreshLocal();
        })
        .catch((e) => Alert.alert('Errore', e instanceof Error ? e.message : 'Impossibile aggiornare la presenza.'))
        .finally(() => setOutcomeBusy(null));
    },
    [groupLessonId, busy, seed, refreshLocal],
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

  // Per-student note: the note lives on the participant's seat appointment, so
  // we reuse the standard appointment-details update. The student sees it in
  // their "Le mie note" section.
  const openNote = (p: GroupLesson['participants'][number]) => {
    if (busy) return;
    notesEditorStore.set({
      title: `Nota per ${firstStudentName(p.studentName)}`,
      placeholder: 'La vede anche nella sua app',
      initial: p.notes ?? '',
      onSave: async (text) => {
        try {
          await regloApi.updateAppointmentDetails(p.appointmentId, { notes: text.trim() });
          seed?.onChanged?.();
          await refreshLocal();
          return true;
        } catch (e) {
          Alert.alert('Errore', e instanceof Error ? e.message : 'Impossibile salvare la nota.');
          return false;
        }
      },
    });
    router.push('/(tabs)/home/edit-notes');
  };

  // REG-423 — open the student's detail card, same navigation the instructor
  // already uses from a single lesson (manage-lesson.tsx → student-detail).
  const openStudentDetail = (p: GroupLesson['participants'][number]) => {
    if (busy) return;
    router.push({
      pathname: '/(tabs)/home/student-detail',
      params: { studentId: p.studentId, name: p.studentName ?? 'Allievo' },
    } as never);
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

  // Piano 016 B1: il pagellino del posto fuori da Road. Stesso foglio del
  // pagellino della guida singola (`lesson-pagellino`), salvato con
  // `updateAppointmentDetails(seat, { evaluations })`: MAI `sheet: true` sui
  // posti di gruppo (con una presenza passerebbe dal saldo Stripe).
  const openPagellino = (p: GroupLesson['participants'][number]) => {
    if (busy) return;
    const seat = {
      id: p.appointmentId,
      startsAt: lesson.startsAt,
      endsAt: lesson.endsAt,
      status: p.attendance === 'present' ? 'completed' : 'scheduled',
      type: 'guida',
      types: [],
      notes: null,
      groupLessonId: lesson.id,
      student: null,
      vehicle: null,
    } as unknown as AutoscuolaAppointmentWithRelations;
    lessonPagellinoStore.set({
      lesson: seat,
      isDetailsEditable: true,
      pagellinoOnly: {
        title: p.studentName ? `Pagellino di ${p.studentName.trim().split(/\s+/)[0]}` : 'Pagellino',
        subtitle: `${p.studentName ?? 'Allievo'} · guida di gruppo`,
      },
      onSaveDetails: async ({ evaluations }) => {
        if (evaluations === undefined) return true;
        try {
          await regloApi.updateAppointmentDetails(p.appointmentId, { evaluations });
          seed?.onChanged?.();
          void refreshLocal();
          return true;
        } catch (e) {
          Alert.alert('Pagellino non salvato', e instanceof Error ? e.message : 'Riprova tra poco.');
          return false;
        }
      },
    });
    router.push('/(tabs)/home/lesson-pagellino');
  };

  /**
   * Tocco su un allievo = il foglio d'azione v2 col suo nome (come l'esame):
   * presenza (a guida iniziata), moto, nota, scheda, rimuovi. Il titolare in
   * sola lettura del gruppo moto sceglie solo la moto.
   */
  const openActions = (p: GroupLesson['participants'][number]) => {
    if (busy) return;
    if (motoOnly) { openMotoPicker(p); return; }
    const note = p.notes?.trim() || null;
    lessonActionsStore.set({
      title: p.studentName ?? 'Allievo',
      lead: null,
      actions: [
        ...(started && p.attendance !== 'present' ? [{ key: 'present', label: 'Presente' }] : []),
        ...(started && p.attendance !== 'absent' ? [{ key: 'absent', label: 'Assente' }] : []),
        ...(started && p.attendance !== 'absent' ? [{ key: 'pagellino', label: 'Pagellino' }] : []),
        ...(isMoto ? [{ key: 'moto', label: 'Cambia moto' }] : []),
        { key: 'nota', label: note ? 'Modifica nota' : 'Aggiungi nota' },
        { key: 'scheda', label: 'Apri scheda allievo' },
        // A guida iniziata il posto non si toglie: si segna «Assente».
        ...(!started ? [{ key: 'rimuovi', label: 'Rimuovi dalla guida', danger: true }] : []),
      ],
      onPick: (key) => {
        if (key === 'present' || key === 'absent') setOutcome(p.appointmentId, key);
        else if (key === 'pagellino') openPagellino(p);
        else if (key === 'moto') openMotoPicker(p);
        else if (key === 'nota') openNote(p);
        else if (key === 'scheda') openStudentDetail(p);
        else if (key === 'rimuovi') handleRemove(p.studentId, p.studentName);
      },
    });
    router.push('/(tabs)/home/lesson-actions');
  };

  // v2 (fase I, 13/12/2026): come il foglio «Allievi» dell'esame — titolo
  // centrato, una riga per allievo (volto, nome, patente e moto in grigio, a
  // destra la presenza; «Da segnare» in nero a guida iniziata), il tocco apre
  // il foglio d'azione. «Aggiungi allievo» ultima riga, «Invita allievi
  // idonei» nel footer finché ci sono posti.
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
        const meta = participantMeta(isMoto, p.licenseCategory, p.vehicleName);
        const presence = p.attendance === 'present' ? 'Presente' : p.attendance === 'absent' ? 'Assente' : started ? 'Presenza da segnare' : null;
        const saving = outcomeBusy?.startsWith(`${p.appointmentId}:`) || motoBusyId === p.appointmentId;
        return (
          <View key={p.appointmentId} style={removingId === p.studentId ? s.dim : undefined}>
            <PickRow
              leading={<Face userId={p.studentId} name={p.studentName ?? 'Allievo'} size={ab(48)} />}
              label={p.studentName ?? 'Allievo'}
              sub={[meta, p.notes?.trim() || null].filter(Boolean).join(' · ') || null}
              trailing={
                saving ? <LoadingDots color={V2.ink} /> : presence ? <Text style={[s.presence, presence === 'Presenza da segnare' && s.todo]}>{presence}</Text> : <View />
              }
              onPress={() => openActions(p)}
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
  presence: { ...V2_TYPE.callout },
  todo: { fontFamily: V2_FONT.semibold, color: V2.ink },
  plus: { width: ab(48), height: ab(48), borderRadius: ab(24), backgroundColor: V2.fill, alignItems: 'center', justifyContent: 'center' },
});
