import { useCallback, useEffect, useState } from 'react';
import { regloApi } from '../services/regloApi';
import { sessionStorage } from '../services/sessionStorage';
import { instructorSettingsStore, type InstrAvailabilityMode, type OwnerSettingsDraft } from '../stores/instructorSettingsStore';
import { isInstructor, isOwner } from '../utils/roles';

const reminderOptions = [120, 60, 30, 20, 15] as const;
type Reminder = (typeof reminderOptions)[number];

/**
 * Piano 008 fase 4 — le impostazioni di istruttore e titolare lette da «Tu»
 * (prima stavano nella pagina «Impostazioni», tolta). Le righe si mostrano
 * subito; i loro sottotitoli (Disponibilità, Agenda) aspettano `loading`.
 *
 * Pubblica `instructorSettingsStore`, a cui si legano i fogli
 * `more/availability-mode` e `more/agenda-settings`.
 */
export function useStaffSettings(
  autoscuolaRole: string | null | undefined,
  onError: (message: string | null) => void,
  onSaved: (message: string) => void,
) {
  const staff = isInstructor(autoscuolaRole) || isOwner(autoscuolaRole);
  const [loading, setLoading] = useState(true);
  const [availabilityMode, setAvailabilityMode] = useState<InstrAvailabilityMode>('default');
  const [availabilityWeeks, setAvailabilityWeeks] = useState('4');
  const [studentReminderMinutes, setStudentReminderMinutes] = useState('60');
  const [instructorReminderMinutes, setInstructorReminderMinutes] = useState('60');
  const [savingSettings, setSavingSettings] = useState(false);

  const load = useCallback(async () => {
    if (!staff) return;
    // La vista agenda non si sceglie più (solo griglia): via la preferenza salvata.
    void sessionStorage.forgetAgendaViewMode();
    setLoading(true);
    const tasks: Promise<void>[] = [
      regloApi
        .getAutoscuolaSettings()
        .then((settings) => {
          setAvailabilityWeeks(String(settings.availabilityWeeks));
          setStudentReminderMinutes(String(settings.studentReminderMinutes));
          setInstructorReminderMinutes(String(settings.instructorReminderMinutes));
        })
        .catch((err) => {
          if (isOwner(autoscuolaRole)) onError(err instanceof Error ? err.message : 'Errore caricando impostazioni');
        }),
    ];
    if (isInstructor(autoscuolaRole)) {
      tasks.push(
        regloApi
          .getInstructorSettings()
          .then((res) => {
            if (res.settings?.availabilityMode) setAvailabilityMode(res.settings.availabilityMode);
          })
          .catch(() => {}),
      );
    }
    await Promise.all(tasks);
    setLoading(false);
    // onError è stabile per chi lo passa (setState); non serve tra le dipendenze.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [staff, autoscuolaRole]);

  useEffect(() => {
    void load();
  }, [load]);

  // Il foglio «Agenda» lavora su una bozza sua e la passa qui: lo stato della
  // pagina Tu cambia solo a salvataggio riuscito (uscire senza salvare non
  // lascia valori finti sulla riga).
  const saveOwnerSettings = async (draft?: OwnerSettingsDraft) => {
    const next = draft ?? {
      availabilityWeeks,
      studentReminderMinutes,
      instructorReminderMinutes,
    };
    const weeks = Number(next.availabilityWeeks);
    if (Number.isNaN(weeks) || weeks < 1 || weeks > 12) {
      onError('Numero settimane non valido');
      return;
    }
    const studentReminder = Number(next.studentReminderMinutes);
    const instructorReminder = Number(next.instructorReminderMinutes);
    if (!reminderOptions.includes(studentReminder as Reminder)) {
      onError('Preavviso allievo non valido');
      return;
    }
    if (!reminderOptions.includes(instructorReminder as Reminder)) {
      onError('Preavviso istruttore non valido');
      return;
    }
    setSavingSettings(true);
    onError(null);
    try {
      await regloApi.updateAutoscuolaSettings({
        availabilityWeeks: weeks,
        studentReminderMinutes: studentReminder as Reminder,
        instructorReminderMinutes: instructorReminder as Reminder,
      });
      setAvailabilityWeeks(next.availabilityWeeks);
      setStudentReminderMinutes(next.studentReminderMinutes);
      setInstructorReminderMinutes(next.instructorReminderMinutes);
      onSaved('Impostazioni operative aggiornate');
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Errore aggiornando impostazioni');
    } finally {
      setSavingSettings(false);
    }
  };

  useEffect(() => {
    if (!staff) return;
    instructorSettingsStore.set({
      availabilityMode,
      onPickAvailabilityMode: async (m) => {
        const prev = availabilityMode;
        setAvailabilityMode(m);
        try {
          await regloApi.updateInstructorSettings({ availabilityMode: m });
        } catch {
          setAvailabilityMode(prev);
        }
      },
      availabilityWeeks,
      setAvailabilityWeeks,
      studentReminderMinutes,
      setStudentReminderMinutes,
      instructorReminderMinutes,
      setInstructorReminderMinutes,
      savingSettings,
      onSaveOwnerSettings: saveOwnerSettings,
    });
  });

  return { loading, availabilityMode, availabilityWeeks, reload: load };
}
