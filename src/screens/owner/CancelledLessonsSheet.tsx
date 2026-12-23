import React, { useCallback, useMemo, useState } from 'react';
import { ActionSheetIOS, Alert, Platform, StyleSheet, Text, View } from 'react-native';
import { useQueryClient } from '@tanstack/react-query';
import { FormSheet } from '../../components/v2';
import { ToastNotice } from '../../components/ToastNotice';
import { PersonRow } from '../../owner/PersonRow';
import { noticeLabel, type CancelledBlock } from '../../owner/cancelledLessons';
import { errorText } from '../../owner/schoolSettings';
import { useOwnerAgendaExtras } from '../../hooks/queries/useOwnerAgendaExtras';
import { cancelledLessonsStore } from '../../stores/cancelledLessonsStore';
import { regloApi } from '../../services/regloApi';
import { V2_TYPE, ab } from '../../theme/v2';

const DAYS = ['Domenica', 'Lunedì', 'Martedì', 'Mercoledì', 'Giovedì', 'Venerdì', 'Sabato'];
const MONTHS = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];
const pad = (n: number) => String(n).padStart(2, '0');
const dayKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const dayLabel = (d: Date) => `${DAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]}`;
const hhmm = (iso: string) => {
  const d = new Date(iso);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

/** Riga grigia: ora, chi la fa, quanto prima è stata annullata. Il nero resta all'allievo. */
const subOf = (b: CancelledBlock) => {
  const a = b.appointment;
  const notice = noticeLabel(a.startsAt, a.cancelledAt);
  return [hhmm(a.startsAt), a.instructor?.name?.split(' ')[0] ?? null, notice ? `annullata ${notice}` : null].filter(Boolean).join(' · ');
};

const nameOf = (b: CancelledBlock) => {
  const st = b.appointment.student;
  return [st?.firstName, st?.lastName].filter(Boolean).join(' ') || 'Allievo';
};

/**
 * «Guide annullate» (titolare, piano titolare/001 fase 7): le guide annullate delle prossime 4 settimane il cui posto
 * è ancora libero, come i blocchi tratteggiati dell'agenda web (REG-623). Si apre dalla card in cima all'Agenda, come
 * «guide fuori disponibilità». Per giorno, righe calme in sola lettura; il tocco apre il foglio d'azione nativo:
 * «Assegna sostituto» (il foglio «Nuova guida» dell'Agenda già sullo slot e sull'istruttore, sopra questo) e «Togli
 * dall'agenda» (rosso: solo visivo, la guida resta annullata nello storico). Una riga sostituita o tolta esce da sola
 * quando l'Agenda rilegge i dati.
 */
export function CancelledLessonsSheet() {
  const qc = useQueryClient();
  const { blocks, refetch } = useOwnerAgendaExtras(true);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const days = useMemo(() => {
    const out: { key: string; label: string; items: CancelledBlock[] }[] = [];
    for (const b of blocks) {
      const d = new Date(b.appointment.startsAt);
      const k = dayKey(d);
      const last = out[out.length - 1];
      if (last && last.key === k) last.items.push(b);
      else out.push({ key: k, label: dayLabel(d), items: [b] });
    }
    return out;
  }, [blocks]);

  const dismiss = useCallback(
    async (b: CancelledBlock) => {
      setBusy(true);
      try {
        await regloApi.dismissCancelledFromAgenda(b.ids);
        await qc.invalidateQueries({ queryKey: ['agenda-bootstrap'] });
        await refetch();
        cancelledLessonsStore.get()?.onChanged();
        setToast("Tolta dall'agenda");
      } catch (err) {
        Alert.alert('Non tolta', errorText(err));
      } finally {
        setBusy(false);
      }
    },
    [qc, refetch],
  );

  const onOpen = useCallback(
    (id: string) => {
      const b = blocks.find((x) => x.appointment.id === id);
      if (!b || busy) return;
      const assign = () => cancelledLessonsStore.get()?.onAssign(b);
      const title = `${nameOf(b)} · ${dayLabel(new Date(b.appointment.startsAt))}, ${hhmm(b.appointment.startsAt)}`;
      if (Platform.OS === 'ios') {
        ActionSheetIOS.showActionSheetWithOptions(
          {
            title,
            message: "«Togli dall'agenda» libera solo la vista: la guida resta annullata nello storico.",
            options: ['Assegna sostituto', "Togli dall'agenda", 'Annulla'],
            destructiveButtonIndex: 1,
            cancelButtonIndex: 2,
          },
          (i) => {
            if (i === 0) assign();
            if (i === 1) void dismiss(b);
          },
        );
      } else {
        Alert.alert(title, undefined, [
          { text: 'Assegna sostituto', onPress: assign },
          { text: "Togli dall'agenda", style: 'destructive', onPress: () => void dismiss(b) },
          { text: 'Annulla', style: 'cancel' },
        ]);
      }
    },
    [blocks, busy, dismiss],
  );

  return (
    <FormSheet title="Guide annullate" testID="cancelled-lessons" busy={busy}>
      <ToastNotice message={toast} tone="success" onHide={() => setToast(null)} />
      {!days.length ? <Text style={s.empty}>Nessun posto da riempire.</Text> : null}
      {days.map((d, i) => (
        <View key={d.key}>
          <Text style={[s.day, i === 0 && s.dayFirst]}>{d.label}</Text>
          {d.items.map((b) => (
            <PersonRow
              key={b.appointment.id}
              id={b.appointment.id}
              userId={b.appointment.student?.id}
              name={nameOf(b)}
              sub={subOf(b)}
              onOpen={onOpen}
              testID={`cancelled-${b.appointment.id}`}
            />
          ))}
        </View>
      ))}
    </FormSheet>
  );
}

const s = StyleSheet.create({
  day: { ...V2_TYPE.sectionTitle, marginTop: ab(24), marginBottom: ab(4) },
  dayFirst: { marginTop: ab(4) },
  empty: { ...V2_TYPE.callout, marginTop: ab(8), marginBottom: ab(16) },
});
