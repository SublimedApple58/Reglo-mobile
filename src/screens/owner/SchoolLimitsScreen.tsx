import React from 'react';
import { Cascade, CascadeItem, ListRow, PushPage, SkListSection } from '../../components/v2';
import { SettingsGroup } from '../../owner/SettingsGroup';
import {
  BUFFER_MINUTES,
  formatDriving,
  plural,
  timeSteps,
  usePickOne,
  useSaveSchoolSettings,
  useSchoolSettings,
} from '../../owner/schoolSettings';

const LESSON_COUNTS = Array.from({ length: 20 }, (_, i) => i + 1);
const MINUTE_STEPS = Array.from({ length: 40 }, (_, i) => (i + 1) * 30); // 30 min … 20 h
const EXAM_DAYS = [1, 2, 3, 5, 7, 10, 14, 21, 30, 45, 60];

/**
 * Limiti (titolare) — Impostazioni › Prenotazioni e allievi › Limiti del web.
 * Ogni regola è un interruttore; acceso, sotto crescono le righe del suo valore
 * (foglio di scelta). Le quantità seguono «Le guide si contano» (guide o ore).
 */
export function SchoolLimitsScreen() {
  const { settings, pending } = useSchoolSettings();
  const save = useSaveSchoolSettings();
  const pickOne = usePickOne();
  const s = settings;
  const minutes = s?.lessonCreditUnit === 'minutes';

  const amountText = (lessons: number | undefined, mins: number | undefined) =>
    minutes ? formatDriving(mins ?? 180) : plural(lessons ?? 3, 'guida', 'guide');

  const pickAmount = (title: string, lessons: number | undefined, mins: number | undefined, onPick: (v: number) => void) =>
    pickOne({
      title,
      options: (minutes ? MINUTE_STEPS : LESSON_COUNTS).map((v) => ({
        value: String(v),
        label: minutes ? formatDriving(v) : plural(v, 'guida', 'guide'),
      })),
      selected: String(minutes ? (mins ?? 180) : (lessons ?? 3)),
      onPick: (v) => onPick(Number(v)),
    });

  const pickTime = (title: string, current: string, options: string[], onPick: (v: string) => void) =>
    pickOne({ title, options: options.map((t) => ({ value: t, label: t })), selected: current, onPick });

  const paused = !!(s?.examPriorityPausedUntil && new Date(s.examPriorityPausedUntil) > new Date());

  return (
    <PushPage title="Limiti" testID="school-limits">
      <Cascade still pending={pending}>
        <CascadeItem index={0} bones={<SkListSection first title={false} rows={[2, 2, 2, 2]} />}>
          <SettingsGroup
            first
            items={[
              {
                key: 'cutoff',
                node: (
                  <ListRow
                    label="Stop alle prenotazioni last-minute"
                    subtitle="Dopo quest'ora non si prenota più la guida del giorno dopo."
                    subtitleLines={2}
                    toggle={{ value: !!s?.bookingCutoffEnabled, onChange: (v) => void save({ bookingCutoffEnabled: v }) }}
                  />
                ),
              },
              {
                key: 'cutoff-time',
                show: !!s?.bookingCutoffEnabled,
                node: (
                  <ListRow
                    label="Chiude alle"
                    value={`${s?.bookingCutoffTime ?? '18:00'} del giorno prima`}
                    onPress={() =>
                      pickTime('Chiude alle', s?.bookingCutoffTime ?? '18:00', timeSteps('12:00', '22:00', 30), (v) =>
                        void save({ bookingCutoffTime: v }),
                      )
                    }
                  />
                ),
              },
              {
                key: 'buffer',
                node: (
                  <ListRow
                    label="Pausa tra una guida e l'altra"
                    subtitle="L'agenda dell'istruttore resta ferma dopo ogni guida."
                    subtitleLines={2}
                    toggle={{ value: !!s?.lessonBufferEnabled, onChange: (v) => void save({ lessonBufferEnabled: v }) }}
                  />
                ),
              },
              {
                key: 'buffer-min',
                show: !!s?.lessonBufferEnabled,
                node: (
                  <ListRow
                    label="Minuti di pausa"
                    value={`${s?.lessonBufferMinutes ?? 15} minuti`}
                    onPress={() =>
                      pickOne({
                        title: 'Minuti di pausa',
                        options: Array.from(new Set([...BUFFER_MINUTES, s?.lessonBufferMinutes ?? 15]))
                          .sort((a, b) => a - b)
                          .map((m) => ({ value: String(m), label: `${m} minuti` })),
                        selected: String(s?.lessonBufferMinutes ?? 15),
                        onPick: (v) => void save({ lessonBufferMinutes: Number(v) }),
                      })
                    }
                  />
                ),
              },
            ]}
          />
        </CascadeItem>

        <CascadeItem index={1} bones={<SkListSection rows={[2, 2]} />}>
          <SettingsGroup
            title="Limite settimanale"
            items={[
              {
                key: 'weekly',
                node: (
                  <ListRow
                    label="Limite settimanale"
                    subtitle="Quanto prenota un allievo da lunedì a domenica. Tu e gli istruttori potete superarlo confermando."
                    subtitleLines={3}
                    toggle={{ value: !!s?.weeklyBookingLimitEnabled, onChange: (v) => void save({ weeklyBookingLimitEnabled: v }) }}
                    testID="school-weekly-limit"
                  />
                ),
              },
              {
                key: 'weekly-value',
                show: !!s?.weeklyBookingLimitEnabled,
                node: (
                  <ListRow
                    label="Per allievo"
                    value={amountText(s?.weeklyBookingLimit, s?.weeklyBookingLimitMinutes)}
                    onPress={() =>
                      pickAmount('Limite per allievo', s?.weeklyBookingLimit, s?.weeklyBookingLimitMinutes, (v) =>
                        void save(minutes ? { weeklyBookingLimitMinutes: v } : { weeklyBookingLimit: v }),
                      )
                    }
                  />
                ),
              },
              {
                key: 'weekly-groups',
                show: !!s?.weeklyBookingLimitEnabled,
                node: (
                  <ListRow
                    label="Le guide di gruppo contano"
                    subtitle="Gli esami non contano mai."
                    toggle={{
                      value: s?.weeklyLimitCountsGroupLessons ?? true,
                      onChange: (v) => void save({ weeklyLimitCountsGroupLessons: v }),
                    }}
                  />
                ),
              },
              {
                key: 'exam',
                show: !!s?.weeklyBookingLimitEnabled,
                node: (
                  <ListRow
                    label="Precedenza a chi ha l'esame vicino"
                    subtitle="Con l'esame in arrivo si prenotano più guide degli altri."
                    subtitleLines={2}
                    toggle={{ value: !!s?.examPriorityEnabled, onChange: (v) => void save({ examPriorityEnabled: v }) }}
                  />
                ),
              },
              {
                key: 'exam-days',
                show: !!s?.weeklyBookingLimitEnabled && !!s?.examPriorityEnabled,
                node: (
                  <ListRow
                    label="Prima dell'esame"
                    value={plural(s?.examPriorityDaysBeforeExam ?? 14, 'giorno', 'giorni')}
                    onPress={() =>
                      pickOne({
                        title: "Giorni prima dell'esame",
                        options: Array.from(new Set([...EXAM_DAYS, s?.examPriorityDaysBeforeExam ?? 14]))
                          .sort((a, b) => a - b)
                          .map((d) => ({ value: String(d), label: plural(d, 'giorno', 'giorni') })),
                        selected: String(s?.examPriorityDaysBeforeExam ?? 14),
                        onPick: (v) => void save({ examPriorityDaysBeforeExam: Number(v) }),
                      })
                    }
                  />
                ),
              },
              {
                key: 'exam-reserve',
                show: !!s?.weeklyBookingLimitEnabled && !!s?.examPriorityEnabled,
                node: (
                  <ListRow
                    label="Riserva i posti a chi ha l'esame"
                    subtitle="Chi non ha l'esame prenota dopo che gli altri hanno scelto."
                    subtitleLines={2}
                    toggle={{ value: !!s?.examPriorityBlockNonExam, onChange: (v) => void save({ examPriorityBlockNonExam: v }) }}
                  />
                ),
              },
              {
                key: 'exam-pause',
                show: !!s?.weeklyBookingLimitEnabled && !!s?.examPriorityEnabled && !!s?.examPriorityBlockNonExam,
                node: (
                  <ListRow
                    label="Sospendi la riserva per oggi"
                    subtitle={
                      paused
                        ? `In pausa fino alle ${new Date(s!.examPriorityPausedUntil!).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })}.`
                        : "Per gestire un'eccezione, fino a stasera."
                    }
                    subtitleLines={2}
                    toggle={{
                      value: paused,
                      onChange: (v) => {
                        if (!v) {
                          void save({ examPriorityPausedUntil: null });
                          return;
                        }
                        const until = new Date();
                        until.setHours(23, 59, 59, 999);
                        void save({ examPriorityPausedUntil: until.toISOString() });
                      },
                    }}
                  />
                ),
              },
            ]}
          />
        </CascadeItem>

        <CascadeItem index={2} bones={<SkListSection rows={[2, 2]} />}>
          <SettingsGroup
            title="Fasce e pagamenti"
            items={[
              {
                key: 'restricted',
                node: (
                  <ListRow
                    label="Riempi le fasce più vuote"
                    subtitle="Chi è libero in quella fascia prenota solo lì, finché non si riempie."
                    subtitleLines={2}
                    toggle={{ value: !!s?.restrictedTimeRangeEnabled, onChange: (v) => void save({ restrictedTimeRangeEnabled: v }) }}
                  />
                ),
              },
              {
                key: 'restricted-from',
                show: !!s?.restrictedTimeRangeEnabled,
                node: (
                  <ListRow
                    label="Dalle"
                    value={s?.restrictedTimeRangeStart ?? '08:00'}
                    onPress={() =>
                      pickTime('Dalle', s?.restrictedTimeRangeStart ?? '08:00', timeSteps('06:00', '14:00', 60), (v) =>
                        void save({ restrictedTimeRangeStart: v }),
                      )
                    }
                  />
                ),
              },
              {
                key: 'restricted-to',
                show: !!s?.restrictedTimeRangeEnabled,
                node: (
                  <ListRow
                    label="Alle"
                    value={s?.restrictedTimeRangeEnd ?? '13:00'}
                    onPress={() =>
                      pickTime('Alle', s?.restrictedTimeRangeEnd ?? '13:00', timeSteps('09:00', '16:00', 60), (v) =>
                        void save({ restrictedTimeRangeEnd: v }),
                      )
                    }
                  />
                ),
              },
              {
                key: 'unpaid',
                node: (
                  <ListRow
                    label="Blocca chi ha troppo da pagare"
                    subtitle="Le prenotazioni si bloccano finché l'allievo non salda; si sblocca da solo sotto soglia."
                    subtitleLines={2}
                    toggle={{ value: !!s?.autoBookingBlockEnabled, onChange: (v) => void save({ autoBookingBlockEnabled: v }) }}
                  />
                ),
              },
              {
                key: 'unpaid-value',
                show: !!s?.autoBookingBlockEnabled,
                node: (
                  <ListRow
                    label="Scatta da"
                    value={`${amountText(s?.autoBookingBlockThreshold, s?.autoBookingBlockThresholdMinutes)} da pagare`}
                    onPress={() =>
                      pickAmount('Il blocco scatta da', s?.autoBookingBlockThreshold, s?.autoBookingBlockThresholdMinutes, (v) =>
                        void save(minutes ? { autoBookingBlockThresholdMinutes: v } : { autoBookingBlockThreshold: v }),
                      )
                    }
                  />
                ),
              },
            ]}
          />
        </CascadeItem>
      </Cascade>
    </PushPage>
  );
}
