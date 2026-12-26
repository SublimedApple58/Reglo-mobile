import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, ReduceMotion } from 'react-native-reanimated';
import { useLocalSearchParams } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { Button, Checkbox, FormSheet, GrowIn, ListRow, PickRow, Segmented } from '../../components/v2';
import { SheetToggle } from '../../owner/SettingsGroup';
import { useCloseSheet } from '../../components/SheetScaffold';
import { REMINDER_MINUTES, timeSteps, usePickOne, useSaveSchoolSettings, useSchoolSettings, type MessageChannel, type SchoolSettingsPatch } from '../../owner/schoolSettings';
import { ALL_MESSAGES, CHANNEL_ORDER, channelsOf, whenValue } from '../../owner/messages';
import { V2, V2_TYPE, ab } from '../../theme/v2';

const CHANNEL_LABEL: Record<MessageChannel, { label: string; sub?: string }> = {
  push: { label: 'App Reglo', sub: 'Notifica sul telefono.' },
  whatsapp: { label: 'WhatsApp' },
  email: { label: 'Email' },
};

/**
 * Un messaggio (promemoria o avviso) del titolare: acceso/spento, quando parte
 * (solo i promemoria) e su quali canali. Tutto in bozza, un solo «Salva».
 * WhatsApp si propone solo dove il server lo accetta (numero collegato e
 * modello approvato: `whatsappReadyByMessage`).
 */
export function SchoolMessageSheet() {
  const { key } = useLocalSearchParams<{ key?: string }>();
  const msg = ALL_MESSAGES.find((m) => m.key === key) ?? ALL_MESSAGES[0];
  const { settings } = useSchoolSettings();
  const save = useSaveSchoolSettings();
  const pickOne = usePickOne();
  const [initial] = useState(() => {
    const channels = channelsOf(settings, msg.key);
    return { active: channels.length > 0, channels, ...whenValue(settings, msg.when) };
  });
  const [draft, setDraft] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [closing, close] = useCloseSheet();

  const allowed = CHANNEL_ORDER.filter((c) => c !== 'whatsapp' || settings?.whatsappReadyByMessage?.[msg.key]);
  const nextChannels = draft.active ? draft.channels.filter((c) => allowed.includes(c)) : [];
  const sameChannels =
    nextChannels.length === initial.channels.length && nextChannels.every((c) => initial.channels.includes(c));
  const minutesKind = msg.when === 'student-minutes' || msg.when === 'instructor-minutes';
  const whenChanged = draft.active && !!msg.when && (minutesKind ? draft.minutes !== initial.minutes : draft.time !== initial.time);
  const noChannel = draft.active && nextChannels.length === 0;
  const changed = !sameChannels || whenChanged;

  const toggleChannel = (c: MessageChannel) => {
    Haptics.selectionAsync().catch(() => {});
    setDraft((d) => ({ ...d, channels: CHANNEL_ORDER.filter((k) => (k === c ? !d.channels.includes(c) : d.channels.includes(k))) }));
  };

  const onSave = async () => {
    if (noChannel) return;
    setBusy(true);
    const patch: SchoolSettingsPatch = {};
    if (whenChanged) {
      if (msg.when === 'student-minutes') patch.studentReminderMinutes = draft.minutes as SchoolSettingsPatch['studentReminderMinutes'];
      if (msg.when === 'instructor-minutes') patch.instructorReminderMinutes = draft.minutes as SchoolSettingsPatch['instructorReminderMinutes'];
      if (msg.when === 'morning') patch.studentReminderMorningTime = draft.time;
      if (msg.when === 'day-before') patch.studentReminderDayBeforeTime = draft.time;
      if (msg.when === 'two-days-before') patch.studentReminderTwoDaysBeforeTime = draft.time;
    }
    if (!sameChannels) patch.channelsByMessage = { [msg.key]: nextChannels };
    const ok = await save(patch);
    setBusy(false);
    if (ok) close();
  };

  const timeOptions = msg.when === 'morning' ? timeSteps('05:00', '12:00', 15) : timeSteps('12:00', '22:00', 15);

  return (
    <FormSheet
      title={msg.title}
      testID="school-message"
      busy={busy}
      dirty={changed && !closing}
      cta={
        changed || busy ? (
          <Animated.View entering={FadeIn.duration(200).reduceMotion(ReduceMotion.Never)}>
            <Button label="Salva" onPress={() => void onSave()} busy={busy} disabled={noChannel} testID="school-message-save" />
          </Animated.View>
        ) : undefined
      }
    >
      {/* Resta solo QUANDO parte il messaggio: è il contenuto, non una riga di servizio. */}
      <Text style={s.lead}>{msg.lead}</Text>
      <SheetToggle
        title={msg.reminder ? 'Promemoria attivo' : 'Avviso attivo'}
        value={draft.active}
        onChange={(v) => setDraft((d) => (v ? { ...d, active: true, channels: d.channels.length ? d.channels : ['push'] } : { ...d, active: false }))}
      />
      <GrowIn show={draft.active}>
        {msg.when ? (
          <View>
            <Text style={s.section}>Quando</Text>
            {minutesKind ? (
              <Segmented
                options={REMINDER_MINUTES.map((m) => ({ value: String(m), label: m >= 60 ? `${m / 60}h` : `${m}'` }))}
                value={String(draft.minutes)}
                onChange={(v) => setDraft((d) => ({ ...d, minutes: Number(v) }))}
              />
            ) : (
              <ListRow
                label={msg.when === 'morning' ? 'La mattina alle' : msg.when === 'two-days-before' ? 'Due giorni prima alle' : 'Il giorno prima alle'}
                value={draft.time}
                onPress={() =>
                  pickOne({
                    title: 'Orario',
                    options: timeOptions.map((t) => ({ value: t, label: t })),
                    selected: draft.time,
                    onPick: (t) => setDraft((d) => ({ ...d, time: t })),
                  })
                }
              />
            )}
          </View>
        ) : null}
        <Text style={s.section}>Dove arriva</Text>
        {allowed.map((c) => (
          <PickRow
            key={c}
            label={CHANNEL_LABEL[c].label}
            sub={CHANNEL_LABEL[c].sub}
            trailing={<Checkbox on={draft.channels.includes(c)} />}
            onPress={() => toggleChannel(c)}
          />
        ))}
        <Text style={[s.note, noChannel && s.noteTodo]}>
          {noChannel ? 'Scegli almeno un canale, o spegni il messaggio.' : 'Arriva su tutti i canali scelti.'}
        </Text>
      </GrowIn>
    </FormSheet>
  );
}

const s = StyleSheet.create({
  title: { ...V2_TYPE.title },
  lead: { ...V2_TYPE.meta, marginTop: ab(6), marginBottom: ab(8) },
  section: { ...V2_TYPE.sectionTitle, marginTop: ab(24), marginBottom: ab(10) },
  note: { ...V2_TYPE.meta, marginTop: ab(8) },
  noteTodo: { color: V2.ink },
});
