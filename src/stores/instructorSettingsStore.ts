export type InstrAvailabilityMode = 'default' | 'publication';

/** Bozza del foglio «Agenda»: si scrive nello stato di Tu solo a salvataggio riuscito. */
export type OwnerSettingsDraft = {
  availabilityWeeks: string;
  studentReminderMinutes: string;
  instructorReminderMinutes: string;
};

// Pubblicato da «Tu» (MoreScreen → useStaffSettings, piano 008) per istruttore e
// titolare: i fogli more/availability-mode e more/agenda-settings si legano a
// stato e azioni vivi.
export type InstructorSettingsStoreData = {
  // Disponibilità mode (instructor)
  availabilityMode: InstrAvailabilityMode;
  onPickAvailabilityMode: (m: InstrAvailabilityMode) => void;
  // Agenda settings (owner)
  availabilityWeeks: string;
  setAvailabilityWeeks: (v: string) => void;
  studentReminderMinutes: string;
  setStudentReminderMinutes: (v: string) => void;
  instructorReminderMinutes: string;
  setInstructorReminderMinutes: (v: string) => void;
  savingSettings: boolean;
  onSaveOwnerSettings: (draft?: OwnerSettingsDraft) => void;
};

let _data: InstructorSettingsStoreData | null = null;
const _listeners = new Set<() => void>();

export const instructorSettingsStore = {
  set(data: InstructorSettingsStoreData) {
    _data = data;
    _listeners.forEach((fn) => fn());
  },
  get(): InstructorSettingsStoreData | null {
    return _data;
  },
  subscribe(fn: () => void) {
    _listeners.add(fn);
    return () => { _listeners.delete(fn); };
  },
};
